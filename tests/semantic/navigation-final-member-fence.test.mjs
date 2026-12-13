import assert from "node:assert/strict"
import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import test from "node:test"
import { createSdkPartialScopeFixture } from "../support/sdk-partial-scope-lsp.mjs"
import { positionAt } from "../support/resident-interactive-lsp.mjs"

for (const completeSdk of [false, true]) test(`navigation retains an actual SDK owner reached through a project alias (${completeSdk})`,
  { timeout: 30_000 }, async t => {
    const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t)
    const sdk = path.join(f.workspace, "sdk-link")
    fs.symlinkSync(f.sdk, sdk, process.platform === "win32" ? "junction" : "dir")
    fs.writeFileSync(path.join(f.sdk, "ets/component/common.d.ts"), "declare class SdkGlobalThing { sdkField: number }\n")
    const main = "export const selected = new SdkGlobalThing()\n"
    fs.writeFileSync(path.join(sourceRoot, "Main.ets"), main)
    if (completeSdk) {
      const file = path.join(f.workspace, "build-profile.json5"), profile = JSON.parse(fs.readFileSync(file, "utf8"))
      profile.app.products[0].compileSdkVersion = 24
      fs.writeFileSync(file, JSON.stringify(profile))
    }
    await f.session.initialize({ initializationOptions: { sdk: { path: sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 15_000)
    const response = await preparedNavigation(f.session, "textDocument/typeDefinition", { textDocument: { uri: f.uri(`${folder}/Main.ets`) },
      position: positionAt(main, main.indexOf("SdkGlobalThing") + 1) })
    assert.equal(response.error, undefined, JSON.stringify(response))
    assert.equal(response.result.length, 1)
    assert.deepEqual(response.result[0].range, { start: { line: 0, character: 14 }, end: { line: 0, character: 28 } })
    assert.equal(fs.realpathSync(fileURLToPath(response.result[0].uri)), fs.realpathSync(path.join(f.sdk, "ets/component/common.d.ts")))
  })

for (const completeSdk of [false, true]) test(`a live result overlay remains authoritative without a disk leaf (${completeSdk})`,
  { timeout: 30_000 }, async t => {
    const { f, folder, sourceRoot, main, global } = createSdkPartialScopeFixture(t, undefined,
      { ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000" })
    if (completeSdk) {
      const file = path.join(f.workspace, "build-profile.json5"), profile = JSON.parse(fs.readFileSync(file, "utf8"))
      profile.app.products[0].compileSdkVersion = 24
      fs.writeFileSync(file, JSON.stringify(profile))
    }
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 15_000)
    const uri = f.uri(`${folder}/Global.ets`)
    fs.unlinkSync(path.join(sourceRoot, "Global.ets"))
    f.session.openDocument({ uri, version: 1, text: global })
    const params = { textDocument: { uri: f.uri(`${folder}/Main.ets`) }, position: positionAt(main, main.indexOf("GlobalThing") + 1) }
    const answer = await preparedNavigation(f.session, "textDocument/typeDefinition", params).catch(error => {
      t.diagnostic(JSON.stringify(f.events().filter(e => /navigation|semantic\.(group|scope)\.preparation/.test(e.event)).slice(-30)))
      throw error
    })
    assert.equal(answer.error, undefined, JSON.stringify(answer))
    assert.deepEqual(answer.result, [{ uri, range: { start: { line: 0, character: 6 }, end: { line: 0, character: 17 } } }])
    f.session.transport.send({ jsonrpc: "2.0", method: "textDocument/didClose", params: { textDocument: { uri } } })
    const closed = await preparedNavigation(f.session, "textDocument/typeDefinition", params)
    if (closed.error) assert.equal(closed.error.code, -32803, JSON.stringify(closed))
    else assert.deepEqual(closed.result, [])
    assert.deepEqual((await preparedNavigation(f.session, "textDocument/typeDefinition", params)).result, [])
    assert.equal(f.events().filter(row => row.event === "semantic.worker.started").length, 1)
  })

for (const completeSdk of [false, true]) test(`result namespace retains its independent final fence (${completeSdk})`,
  { timeout: 30_000 }, async t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-result-namespace-"))
    t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
    const arm = path.join(directory, "arm.json"), observed = path.join(directory, "observed.json")
    const { f, folder, sourceRoot, main } = createSdkPartialScopeFixture(t, undefined, {
      NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --require=${JSON.stringify(path.resolve("tests/fixtures/navigation-result-namespace-race.cjs"))}`,
      ARKTS_TEST_RESULT_NAMESPACE_RACE: arm,
    })
    if (completeSdk) {
      const file = path.join(f.workspace, "build-profile.json5"), profile = JSON.parse(fs.readFileSync(file, "utf8"))
      profile.app.products[0].compileSdkVersion = 24
      fs.writeFileSync(file, JSON.stringify(profile))
    }
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 15_000)
    const params = { textDocument: { uri: f.uri(`${folder}/Main.ets`) }, position: positionAt(main, main.indexOf("GlobalThing") + 1) }
    assert.equal((await preparedNavigation(f.session, "textDocument/typeDefinition", params)).result.length, 1)
    fs.writeFileSync(arm, JSON.stringify({ target: path.join(sourceRoot, "Global.ets"),
      outside: path.join(f.directory, "moved-global.ets"), observed }))
    const response = await f.session.request("textDocument/typeDefinition", params)
    assert.equal(response.error?.code, -32803, JSON.stringify(response))
    assert.equal(response.result, undefined)
    const witness = JSON.parse(fs.readFileSync(observed, "utf8"))
    assert.ok(witness.threadId > 0)
    assert.deepEqual(witness.beforeIdentity, witness.afterIdentity, "a stat-only fence cannot discover this physical retarget")
    assert.notEqual(witness.beforePhysical, witness.afterPhysical)
    assert.ok(witness.namespaceChecks >= 2, "publication must repeat the original result-name proof")
    assert.equal(f.events().filter(row => row.event === "semantic.worker.started").length, 1)
    assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
    t.diagnostic(JSON.stringify({ completeSdk, response, witness }))
  })

for (const completeSdk of [false, true]) for (const mutation of ["delete", "outside-link"]) {
  test(`committed navigation refuses a missing or escaped result source (${completeSdk}, ${mutation})`,
    { timeout: 30_000 }, async t => {
      const { f, folder, sourceRoot, main, global } = createSdkPartialScopeFixture(t)
      if (completeSdk) {
        const file = path.join(f.workspace, "build-profile.json5"), profile = JSON.parse(fs.readFileSync(file, "utf8"))
        profile.app.products[0].compileSdkVersion = 24
        fs.writeFileSync(file, JSON.stringify(profile))
      }
      await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
      await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 15_000)
      const params = { textDocument: { uri: f.uri(`${folder}/Main.ets`) },
        position: positionAt(main, main.indexOf("GlobalThing") + 1) }
      const expected = [{ uri: f.uri(`${folder}/Global.ets`), range: {
        start: { line: 0, character: 6 }, end: { line: 0, character: 17 } } }]
      assert.deepEqual((await preparedNavigation(f.session, "textDocument/typeDefinition", params)).result, expected)
      const target = path.join(sourceRoot, "Global.ets")
      fs.unlinkSync(target)
      if (mutation === "outside-link") {
        const outside = path.join(f.directory, "external.ets")
        fs.writeFileSync(outside, global)
        fs.symlinkSync(outside, target)
      }
      const refused = await f.session.request("textDocument/typeDefinition", params)
      if (refused.error) assert.equal(refused.error.code, -32803, JSON.stringify(refused))
      else assert.deepEqual(refused.result, [], "a committed Program cannot authorize a missing or escaped output URI")
      if (mutation === "outside-link") fs.unlinkSync(target)
      fs.writeFileSync(target, global)
      f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
        params: { changes: [{ uri: f.uri(`${folder}/Global.ets`), type: 1 }] } })
      assert.deepEqual((await preparedNavigation(f.session, "textDocument/typeDefinition", params)).result, expected)
      assert.equal(f.events().filter(row => row.event === "semantic.worker.started").length, 1)
      t.diagnostic(JSON.stringify({ completeSdk, mutation, refused }))
    })
}

for (const kind of ["source", "directory-cycle", "created", "sdk"]) {
  test(`public navigation refuses an unnotified ${kind} race at its required final member fence`,
    { timeout: 40_000 }, async t => {
      const { f, folder, sourceRoot, main } = createSdkPartialScopeFixture(t, undefined, { ARKTS_QUERY_INPUT_CONSISTENCY: "strict-disk",
        NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/final-member-input-race.cjs"))}` })
      for (let i = 0; i < 400; i++) fs.writeFileSync(path.join(sourceRoot, `Unused${i}.ts`),
        `import "./Box"\nimport "./Unused${(i + 1) % 400}"\nexport const value${i} = ${i}\n`)
      await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
      await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 20_000)
      const params = { textDocument: { uri: f.uri(`${folder}/Main.ets`) },
        position: positionAt(main, main.indexOf("GlobalThing") + 1) }
      const warm = await preparedNavigation(f.session, "textDocument/typeDefinition", params)
      assert.equal(warm.error, undefined, JSON.stringify(warm))
      const file = kind === "sdk" ? path.join(f.sdk, "ets/oh-uni-package.json")
        : path.join(sourceRoot, kind === "source" ? "Unused350.ts" : kind === "directory-cycle" ? "transient-empty" : "CreatedLate.ts")
      const stage = kind === "created" ? "after" : kind === "sdk" ? "during" : "before"
      fs.writeFileSync(path.join(f.directory, "arm-final-member.json"), JSON.stringify({ kind, stage, file,
        trigger: path.join(sourceRoot, "Unused0.ts") }))
      const stale = await f.session.request("textDocument/typeDefinition", params)
      const events = fs.readFileSync(path.join(f.directory, "final-member-events.jsonl"), "utf8").trim().split("\n").map(JSON.parse)
      t.diagnostic(JSON.stringify({ kind, stale, events }))
      assert.equal(events.filter(event => event.event === "mutated").length, 1)
      assert.equal(stale.error?.code, -32803, JSON.stringify(stale))
      assert.equal(stale.result, undefined)
      const scopes = events.filter(event => event.event === "scope-return")
      if (kind === "directory-cycle") {
        assert.ok(events.some(event => event.event === "member-return" && !event.valid && event.invalidated))
        assert.ok(events.some(event => event.event === "created-proof"))
        assert.ok(scopes.some(event => !event.valid && event.obligations > 0),
          "the replaced member cannot discharge its original owner; the owned source scope also refuses")
      } else if (kind === "created") assert.ok(scopes.some(event => !event.valid && event.obligations === 0),
        "the owned source boundary refuses the new namespace after the required member observation succeeded")
      else if (kind === "sdk") {
        assert.ok(events.some(event => event.event === "member-return" && event.valid))
        assert.ok(scopes.some(event => !event.valid && event.obligations === 0),
          "post-member SDK checks still execute after original membership is consumed")
      }
      if (kind === "sdk") {
        assert.equal((await f.session.request("textDocument/typeDefinition", params)).error?.code, -32803,
          "a source recovery cannot silently renew changed SDK inputs")
        f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeConfiguration",
          params: { settings: { arkts: { sdk: { path: f.sdk } } } } })
      } else if (kind !== "directory-cycle") f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
        params: { changes: [{ uri: f.uri(`${folder}/${path.basename(file)}`), type: kind === "source" ? 2 : 1 }] } })
      const fresh = await preparedNavigation(f.session, "textDocument/typeDefinition", params)
      assert.equal(fresh.error, undefined, JSON.stringify(fresh))
      assert.deepEqual(fresh.result, warm.result)
      if (kind === "source" || kind === "created") {
        const symbol = kind === "source" ? "LateFinalGlobal" : "LateCreatedGlobal"
        const text = main + `\nexport const discovered = new ${symbol}()\n`
        f.session.openDocument({ uri: params.textDocument.uri, version: 1, text })
        const found = await preparedNavigation(f.session, "textDocument/typeDefinition", {
          textDocument: params.textDocument, position: positionAt(text, text.indexOf(symbol) + 1) })
        assert.equal(found.error, undefined, JSON.stringify(found))
        assert.deepEqual(found.result, [{ uri: f.uri(`${folder}/${path.basename(file)}`), range: {
          start: { line: 0, character: 6 }, end: { line: 0, character: 6 + symbol.length } } }])
      }
      assert.equal(f.events().filter(row => row.event === "semantic.worker.started").length, 1)
      assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
    })
}

for (const stableDirectoryIds of [true, false])
for (const method of ["textDocument/typeDefinition", "textDocument/hover"])
for (const kind of ["source", "created"]) {
  test(`complete SDK ${method} rejects an unnotified ${kind} change after compiler query and recovers (stableDirs=${stableDirectoryIds})`,
    { timeout: 40_000 }, async t => {
      const { f, folder, sourceRoot, main } = createSdkPartialScopeFixture(t, undefined, { ARKTS_QUERY_INPUT_CONSISTENCY: "strict-disk",
        ARKTS_TEST_WEAK_DIRECTORY_IDS: stableDirectoryIds ? "0" : "1",
        NODE_OPTIONS: ["final-member-input-race.cjs", "partial-initialization-observation.cjs"]
          .map(file => `--require=${JSON.stringify(path.resolve("tests/fixtures", file))}`).join(" ") })
      const profilePath = path.join(f.workspace, "build-profile.json5")
      const profile = JSON.parse(fs.readFileSync(profilePath, "utf8"))
      profile.app.products[0].compileSdkVersion = 24
      fs.writeFileSync(profilePath, JSON.stringify(profile))
      await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
      const terminal = await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 20_000)
      assert.equal(terminal.params.report.semanticState, "ready")
      const params = { textDocument: { uri: f.uri(`${folder}/Main.ets`) },
        position: positionAt(main, main.indexOf("GlobalThing") + 1) }
      const warm = await (method === "textDocument/typeDefinition"
        ? preparedNavigation(f.session, method, params) : f.session.request(method, params))
      assert.equal(warm.error, undefined, JSON.stringify(warm))
      const file = path.join(sourceRoot, kind === "source" ? "Unused80.ts" : "CreatedLate.ts")
      fs.writeFileSync(path.join(f.directory, "arm-final-member.json"), JSON.stringify({ kind, stage: "entry", file }))
      const stale = await f.session.request(method, params)
      const events = fs.readFileSync(path.join(f.directory, "final-member-events.jsonl"), "utf8").trim().split("\n").map(JSON.parse)
      assert.equal(events.filter(event => event.event === "mutated").length, 1, JSON.stringify(events))
      assert.equal(stale.error?.code, -32803, JSON.stringify(stale))
      assert.equal(stale.result, undefined, "a final-fence change cannot publish the computed answer")
      const fresh = await (method === "textDocument/typeDefinition"
        ? preparedNavigation(f.session, method, params) : f.session.request(method, params))
      assert.equal(fresh.error, undefined, JSON.stringify(fresh))
      assert.deepEqual(fresh.result, warm.result)
      const symbol = kind === "source" ? "LateFinalGlobal" : "LateCreatedGlobal"
      const text = main + `\nexport const discovered = new ${symbol}()\n`
      f.session.openDocument({ uri: params.textDocument.uri, version: 1, text })
      const found = await preparedNavigation(f.session, "textDocument/typeDefinition", { textDocument: params.textDocument,
        position: positionAt(text, text.indexOf(symbol) + 1) })
      assert.equal(found.error, undefined, JSON.stringify(found))
      assert.deepEqual(found.result, [{ uri: f.uri(`${folder}/${path.basename(file)}`), range: {
        start: { line: 0, character: 6 }, end: { line: 0, character: 6 + symbol.length } } }])
      assert.equal(f.events().filter(row => row.event === "semantic.worker.started").length, 1)
      assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
    })
}

test("complete SDK groups preserve their final member fence after public multi-root catalog eviction",
  { timeout: 60_000 }, async t => {
    const { f, folder, sourceRoot, main } = createSdkPartialScopeFixture(t, undefined, { ARKTS_QUERY_INPUT_CONSISTENCY: "strict-disk",
      NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/final-member-input-race.cjs"))}` })
    const profilePath = path.join(f.workspace, "build-profile.json5")
    const profile = JSON.parse(fs.readFileSync(profilePath, "utf8"))
    profile.app.products[0].compileSdkVersion = 24
    fs.writeFileSync(profilePath, JSON.stringify(profile))
    const folders = [{ uri: f.rootUri, name: "primary" }]
    for (let i = 1; i <= 4; i++) {
      const root = path.join(f.directory, `workspace${i}`)
      fs.mkdirSync(root)
      fs.writeFileSync(path.join(root, "Main.ets"), "export const other = 1\n")
      folders.push({ uri: pathToFileURL(root).href, name: `other${i}` })
    }
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } }, workspaceFolders: folders })
    const terminal = await f.session.transport.notification("arkts/semanticPreparation",
      m => m.params.rootUri === f.rootUri && m.params.phase === "complete", 20_000)
    assert.equal(terminal.params.report.semanticState, "ready")
    const params = { textDocument: { uri: f.uri(`${folder}/Main.ets`) },
      position: positionAt(main, main.indexOf("GlobalThing") + 1) }
    const warm = await preparedNavigation(f.session, "textDocument/typeDefinition", params)
    assert.equal(warm.error, undefined, JSON.stringify(warm))
    // The actual Store cache holds four roots. Public preparations displace the
    // primary catalog while its semantic group and Program remain alive.
    for (const folder of folders.slice(1)) {
      const ready = await f.session.request("arkts/semanticReadiness", { rootUri: folder.uri, prepare: true }, { timeoutMs: 20_000 })
      assert.equal(ready.error, undefined, JSON.stringify(ready))
      assert.equal(ready.result.semanticState, "ready")
    }
    const file = path.join(sourceRoot, "Unused80.ts")
    fs.writeFileSync(path.join(f.directory, "arm-final-member.json"), JSON.stringify({ kind: "source", stage: "entry", file }))
    const stale = await f.session.request("textDocument/typeDefinition", params)
    const events = fs.readFileSync(path.join(f.directory, "final-member-events.jsonl"), "utf8").trim().split("\n").map(JSON.parse)
    assert.equal(events.filter(event => event.event === "mutated").length, 1, JSON.stringify(events))
    t.diagnostic(JSON.stringify({ stale, events }))
    assert.equal(stale.error?.code, -32803, "recreated catalog must contribute its original final proof")
    const fresh = await preparedNavigation(f.session, "textDocument/typeDefinition", params)
    assert.equal(fresh.error, undefined, JSON.stringify(fresh))
    assert.deepEqual(fresh.result, warm.result)
    assert.equal(f.events().filter(row => row.event === "semantic.worker.started").length, 1)
    assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
  })
