import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import os from "node:os"
import test from "node:test"
import { createReadinessFixture, initializeReadinessFixture } from "../support/semantic-readiness-lsp.mjs"
import { positionAt } from "../support/resident-interactive-lsp.mjs"
import { waitForEvent } from "../support/semantic-recycle-lsp.mjs"

for (const sdk of ["unverified", "compatible"]) {
  test(`configured ${sdk} SDK completion keeps globals in a local Program and preserves global readiness`,
    { timeout: 30_000 }, async t => {
      const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
        ARKTS_REFERENCES_RESIDENT_FAST_PATH: undefined, ARKTS_REFERENCES_TRACE: "0",
        NODE_OPTIONS: ["tests/fixtures/completion-scope-owner.cjs", "tests/fixtures/unresponsive-semantic-worker.cjs"]
          .map(file => `--require=${JSON.stringify(path.resolve(file))}`).join(" ") })
      const folder = "app/src/main/ets", sourceRoot = path.join(f.workspace, folder)
      fs.mkdirSync(sourceRoot, { recursive: true })
      for (const name of Object.keys(f.sources)) fs.renameSync(path.join(f.workspace, name), path.join(sourceRoot, name))
      for (let i = 0; i < 96; i++) fs.writeFileSync(path.join(sourceRoot, `Unused${i}.ts`), "export {}\n")
      fs.writeFileSync(path.join(sourceRoot, "Globals.ts"), "declare const fixtureVisible: number\n")
      fs.writeFileSync(path.join(f.workspace, "build-profile.json5"), JSON.stringify({
        app: { products: [{ name: "default", compileSdkVersion: sdk === "compatible" ? 24 : "unmapped-sdk-alias" }] },
        modules: [{ name: "app", srcPath: "./app", targets: [{ name: "default", applyToProducts: ["default"] }] }],
      }))
      fs.writeFileSync(path.join(f.workspace, "app/build-profile.json5"), "{targets:[{name:'default'}]}")
      fs.writeFileSync(path.join(f.workspace, "app/oh-package.json5"), "{name:'app'}")
      await initializeReadinessFixture(f, 99)
      const expectedState = sdk === "compatible" ? "ready" : "partial"
      assert.equal(f.initialPreparation.semanticState, expectedState, JSON.stringify(f.initialPreparation))
      if (sdk === "compatible") assert.equal(f.initialPreparation.coverage.projectSources, 99)
      const uri = f.uri(`${folder}/Main.ets`), text = f.sources["Main.ets"] + "export const env = fixtureVisible\n\nenv"
      f.session.openDocument({ uri, version: 1, text })
      const ready = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: true })
      assert.equal(ready.result?.semanticState, expectedState, JSON.stringify(ready))
      const list = await f.session.request("textDocument/completion", {
        textDocument: { uri }, position: positionAt(text, text.length),
      })
      assert.equal(list.error, undefined, JSON.stringify(list))
      const item = list.result.items.find(item => item.label === "env"); assert.ok(item)
      assert.equal(list.result.isIncomplete, sdk !== "compatible", "preserve actual SDK incomplete coverage")
      const details = await f.session.request("completionItem/resolve", item)
      assert.match(details.result?.detail ?? "", /env: number/, JSON.stringify(details))
      const after = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: false })
      if (sdk === "compatible") {
        assert.equal(after.result?.semanticState, "ready", JSON.stringify(after))
        assert.equal(after.result.semanticGeneration, ready.result.semanticGeneration)
        assert.deepEqual(after.result.inputIdentity, ready.result.inputIdentity)
        assert.equal(after.result.coverage.projectSources, 99)
      }
      const rows = fs.readFileSync(path.join(f.directory, "completion-scope.jsonl"), "utf8").trim().split("\n").map(JSON.parse)
      const job = rows.find(row => row.method === "complete")
      const warm = rows.find(row => row.method === "semanticReadiness" && row.programs?.some(program => program.kind === "warm"))
      assert.ok(warm, "really prewarm the stable context; keep full root READY independently")
      assert.ok(job?.programs?.length, "observe the Program returned by an actual existing completion consumer")
      t.diagnostic(JSON.stringify({ sdk, job, before: ready.result?.semanticState,
        after: after.result?.semanticState, coverage: after.result?.coverage }))
      if (process.env.COMPLETION_SCOPE_EVIDENCE) {
        fs.writeFileSync(`${process.env.COMPLETION_SCOPE_EVIDENCE}-${sdk}.json`, JSON.stringify({
          sdk, text, initial: f.initialPreparation, ready, list, details, after, rows, events: f.events(),
        }, null, 2))
        fs.cpSync(path.join(f.directory, "logs"), `${process.env.COMPLETION_SCOPE_EVIDENCE}-${sdk}-logs`, { recursive: true })
      }
      assert.ok(job.programs.every(program => program.project <= 5),
        `unrelated modules must stay outside the interactive Program: ${JSON.stringify(job)}`)
      assert.ok(warm.programs.filter(program => program.kind === "warm").every(program => program.project <= 5),
        `module warmup must not construct an unused full project before full root certification: ${JSON.stringify(warm)}`)
      if (sdk === "compatible") {
        const updated = text.replace("export const env = fixtureVisible", "export let env: string = 'changed'")
        f.session.changeDocument({ uri, version: 2, text: updated })
        const edited = await f.session.request("textDocument/completion", {
          textDocument: { uri }, position: positionAt(updated, updated.length),
        })
        const fresh = edited.result?.items.find(item => item.label === "env"); assert.ok(fresh, JSON.stringify(edited))
        const resolved = await f.session.request("completionItem/resolve", fresh)
        assert.match(resolved.result?.detail ?? "", /env: string/, JSON.stringify(resolved))
        const stale = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: false })
        assert.equal(stale.error, undefined, JSON.stringify(stale))
        assert.notEqual(stale.result.semanticState, "ready", "local input success cannot renew the changed complete-root proof")
        const rebuilt = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: true })
        assert.equal(rebuilt.result?.semanticState, "ready", JSON.stringify(rebuilt))
        assert.equal(rebuilt.result.coverage.projectSources, 99)

      } else {
        const configPath = path.join(f.workspace, "build-profile.json5")
        const config = JSON.parse(fs.readFileSync(configPath, "utf8")); config.app.products[0].compileSdkVersion = 24
        fs.writeFileSync(configPath, JSON.stringify(config))
        f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
          params: { changes: [{ uri: f.uri("build-profile.json5"), type: 2 }] } })
        const params = { textDocument: { uri }, position: positionAt(text, text.length) }
        let upgraded = await f.session.request("textDocument/completion", params)
        if (upgraded.error?.code === -32803) upgraded = await f.session.request("textDocument/completion", params)
        assert.equal(upgraded.error, undefined, JSON.stringify(upgraded))
        assert.equal(upgraded.result.isIncomplete, false, "SDK repair is independent of the original partial preparation")
        const qualified = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: true })
        assert.equal(qualified.result?.semanticState, "ready", JSON.stringify(qualified))
        assert.equal(qualified.result.coverage.projectSources, 99)
      }
      // A workspace source outside the declared module has no projected owner.
      const outside = f.uri("Outside.ets"), outsideText = "export const outsideValue = fixtureVisible\noutsideV"
      fs.writeFileSync(path.join(f.workspace, "Outside.ets"), outsideText)
      f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
        params: { changes: [{ uri: outside, type: 1 }] } })
      f.session.openDocument({ uri: outside, version: 1, text: outsideText })
      const fallback = await f.session.request("textDocument/completion", {
        textDocument: { uri: outside }, position: positionAt(outsideText, outsideText.length),
      })
      const outsideItem = fallback.result?.items.find(item => item.label === "outsideValue")
      assert.ok(outsideItem, JSON.stringify(fallback))
      const outsideDetails = await f.session.request("completionItem/resolve", outsideItem)
      assert.match(outsideDetails.result?.detail ?? "", /outsideValue: number/, JSON.stringify(outsideDetails))
      const currentRows = fs.readFileSync(path.join(f.directory, "completion-scope.jsonl"), "utf8").trim().split("\n").map(JSON.parse)
      const fallbackJob = currentRows.filter(row => row.method === "complete").at(-1)
      assert.ok(fallbackJob?.programs?.some(program => program.project === 100),
        `unknown module must retain complete fallback: ${JSON.stringify(fallbackJob)}`)
      fs.writeFileSync(path.join(f.directory, "unresponsive-fault.json"), JSON.stringify({ stage: "exit", remaining: 1 }))
      await waitForEvent(path.join(f.directory, "logs"), event => event.event === "semantic.worker.recovery.complete")
      const currentText = sdk === "compatible" ? text.replace("export const env = fixtureVisible", "export let env: string = 'changed'") : text
      const recovered = await f.session.request("textDocument/completion", { textDocument: { uri },
        position: positionAt(currentText, currentText.length) })
      const recoveredItem = recovered.result?.items.find(item => item.label === "env")
      assert.ok(recoveredItem, JSON.stringify(recovered))
      const recoveredDetail = await f.session.request("completionItem/resolve", recoveredItem)
      assert.match(recoveredDetail.result?.detail ?? "", sdk === "compatible" ? /env: string/ : /env: number/, JSON.stringify(recoveredDetail))
      const afterRecovery = fs.readFileSync(path.join(f.directory, "completion-scope.jsonl"), "utf8").trim().split("\n").map(JSON.parse)
      const recoveredJob = afterRecovery.filter(row => row.method === "complete").at(-1)
      assert.ok(recoveredJob?.programs?.every(program => program.project <= 5),
        `replacement must rebuild operation metadata, not silently fall back to the entire project: ${JSON.stringify(recoveredJob)}`)
      t.diagnostic(JSON.stringify({ sdk, recoveredJob }))
      assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 2)
    })
}

test("editing an external module into an incomplete this member keeps unrelated SDK importers outside its Program",
  { timeout: 30_000 }, async t => {
    const { createSdkPartialScopeFixture } = await import("../support/sdk-partial-scope-lsp.mjs")
    const { f, sourceRoot, folder } = createSdkPartialScopeFixture(t, undefined, {
      ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000", ARKTS_REFERENCES_TRACE: "0",
      NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/completion-scope-owner.cjs"))}`,
    }, { temporaryDirectory: fs.realpathSync(os.tmpdir()) })
    fs.mkdirSync(path.join(f.sdk, "ets/api"))
    fs.writeFileSync(path.join(f.sdk, "ets/api/@ohos.shared.d.ts"), "interface SharedSdk {}\n")
    fs.writeFileSync(path.join(f.sdk, "ets/component/index-full.d.ts"),
      '/// <reference path="../api/@ohos.shared.d.ts" />\n')
    for (let i = 0; i < 96; i++) fs.writeFileSync(path.join(sourceRoot, `Unused${i}.ts`),
      `import "@ohos.shared"\nexport const unused${i}: SharedSdk = {}\n`)
    const original = "export class Page { static enabled: number = 1; value: number = 1; run() { this.value } }\n"
    fs.writeFileSync(path.join(sourceRoot, "Main.ets"), original)
    await initializeReadinessFixture(f, 100)
    const uri = f.uri(`${folder}/Main.ets`), offset = original.indexOf("this.") + 5
    f.session.openDocument({ uri, version: 1, text: original })
    const complete = () => f.session.request("textDocument/completion", {
      textDocument: { uri }, position: positionAt(original, offset), context: { triggerKind: 1 },
    }, { timeoutMs: 10_000 })
    const observe = () => fs.readFileSync(path.join(f.directory, "completion-scope.jsonl"), "utf8")
      .trim().split("\n").map(JSON.parse).filter(row => row.method === "complete").at(-1)
    assert.ok((await complete()).result?.items.some(item => item.label === "value"))
    assert.ok(observe()?.programs?.every(program => program.project <= 5), JSON.stringify(observe()))
    f.session.changeDocument({ uri, version: 2, contentChanges: [{
      range: { start: positionAt(original, offset), end: positionAt(original, offset + 5) }, text: "",
    }] })
    const edited = await complete()
    assert.equal(edited.error, undefined, JSON.stringify(edited))
    assert.ok(edited.result.items.some(item => item.label === "value"), JSON.stringify(edited))
    assert.ok(observe()?.programs?.every(program => program.project <= 5),
      `an unfinished member must not revoke independent SDK globals: ${JSON.stringify(observe())}`)
    for (let version = 3; version <= 8; version++) {
      const member = version % 2 ? "Page." : "this."
      const text = original.replace("this.value", member)
      f.session.changeDocument({ uri, version, text })
      const response = await f.session.request("textDocument/completion", { textDocument: { uri },
        position: positionAt(text, text.indexOf(member) + member.length), context: { triggerKind: 1 } })
      assert.equal(response.error, undefined, JSON.stringify(response))
      const item = response.result.items.find(item => item.label === (version % 2 ? "enabled" : "value"))
      assert.ok(item, JSON.stringify(response))
      assert.ok(observe().programs.every(program => program.project <= 5), JSON.stringify(observe()))
      const details = await f.session.request("completionItem/resolve", item)
      assert.match(details.result?.detail ?? "", /number/, JSON.stringify(details))
    }
    // An explicit global augmentation with recovery errors still has an unknown
    // binding domain. It must retain the conservative SDK importer roots.
    f.session.changeDocument({ uri, version: 9, text: original
      + "declare global { interface SharedSdk { extra: ; } }\n" })
    assert.ok((await complete()).result?.items.some(item => item.label === "value"))
    assert.ok(observe().programs.some(program => program.project === 100), JSON.stringify(observe()))
    f.session.changeDocument({ uri, version: 10, text: original.replace("this.value", "this.") })
    assert.ok((await complete()).result?.items.some(item => item.label === "value"))
    assert.ok(observe().programs.every(program => program.project <= 5), JSON.stringify(observe()))
    assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 1)
  })

test("a full completion presentation stops optional metadata batches and a narrower prefix recalls a later export",
  { timeout: 40_000 }, async t => {
    const { createSdkPartialScopeFixture } = await import("../support/sdk-partial-scope-lsp.mjs")
    const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
      ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000", ARKTS_REFERENCES_TRACE: "0",
      NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/completion-scope-owner.cjs"))}`,
    })
    for (let i = 0; i < 600; i++) fs.writeFileSync(path.join(sourceRoot, `Bounded${i}.ts`),
      `export class Bounded${i} {}\n`)
    const text = "export const chosen = Bounded\n", uri = f.uri(`${folder}/Main.ets`)
    fs.writeFileSync(path.join(sourceRoot, "Main.ets"), text)
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 15_000)
    f.session.openDocument({ uri, version: 1, text })
    const complete = source => f.session.request("textDocument/completion", { textDocument: { uri },
      position: positionAt(source, source.trimEnd().length) }, { timeoutMs: 15_000 })
    const response = await complete(text)
    if (process.env.COMPLETION_BATCH_EVIDENCE) fs.writeFileSync(process.env.COMPLETION_BATCH_EVIDENCE,
      JSON.stringify({ response, events: f.events() }, null, 2))
    assert.equal(response.error, undefined, JSON.stringify(response))
    assert.equal(response.result.items.length, 256)
    assert.equal(response.result.isIncomplete, true)
    const jobs = fs.readFileSync(path.join(f.directory, "completion-scope.jsonl"), "utf8")
      .trim().split("\n").map(JSON.parse).filter(row => row.method === "complete")
    assert.ok(jobs.at(-1).programs.length <= 3,
      `filled presentation must stop before irrelevant later batches: ${JSON.stringify(jobs.at(-1))}`)
    for (const item of [response.result.items[0], response.result.items.at(-1)]) {
      const resolved = await f.session.request("completionItem/resolve", item)
      assert.equal(resolved.error, undefined, JSON.stringify(resolved))
      assert.match(resolved.result.additionalTextEdits?.map(edit => edit.newText).join("\n") ?? "", /import.*Bounded/)
    }
    const narrower = text.replace("Bounded", "Bounded599")
    f.session.changeDocument({ uri, version: 2, text: narrower })
    const last = await complete(narrower)
    assert.ok(last.result?.items.some(item => item.label === "Bounded599"), JSON.stringify(last))
    const details = await f.session.request("completionItem/resolve", last.result.items.find(item => item.label === "Bounded599"))
    assert.match(details.result.additionalTextEdits?.map(edit => edit.newText).join("\n") ?? "", /import.*Bounded599/)
  })

test("sparse metadata suggestions return before exhausting optional barrel roots",
  { timeout: 30_000 }, async t => {
    const { createSdkPartialScopeFixture } = await import("../support/sdk-partial-scope-lsp.mjs")
    const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
      ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000", ARKTS_REFERENCES_TRACE: "0",
      NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/completion-scope-owner.cjs"))}`,
    })
    fs.writeFileSync(path.join(sourceRoot, "Shared.ts"), "export class BoundedOnly {}\n")
    for (let i = 0; i < 600; i++) fs.writeFileSync(path.join(sourceRoot, `Barrel${i}.ts`),
      'export { BoundedOnly } from "./Shared"\n')
    const text = "export const chosen = Bounded\n", uri = f.uri(`${folder}/Main.ets`)
    fs.writeFileSync(path.join(sourceRoot, "Main.ets"), text)
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 15_000)
    f.session.openDocument({ uri, version: 1, text })
    const response = await f.session.request("textDocument/completion", { textDocument: { uri },
      position: positionAt(text, text.trimEnd().length) }, { timeoutMs: 15_000 })
    assert.equal(response.error, undefined, JSON.stringify(response))
    assert.ok(response.result.items.some(item => item.label === "BoundedOnly"), JSON.stringify(response))
    assert.equal(response.result.isIncomplete, true)
    const jobs = fs.readFileSync(path.join(f.directory, "completion-scope.jsonl"), "utf8")
      .trim().split("\n").map(JSON.parse).filter(row => row.method === "complete")
    assert.ok(jobs.at(-1).programs.filter(program => program.project > 5).length <= 2, JSON.stringify(jobs.at(-1)))
  })

test("locally proven keywords do not wait for broad optional metadata exports",
  { timeout: 30_000 }, async t => {
    const { createSdkPartialScopeFixture } = await import("../support/sdk-partial-scope-lsp.mjs")
    const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
      ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000", ARKTS_REFERENCES_TRACE: "0",
      NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/completion-scope-owner.cjs"))}`,
    })
    for (let i = 0; i < 600; i++) fs.writeFileSync(path.join(sourceRoot, `Optional${i}.ts`),
      `export class ThirdThing${i} {}\nexport class StaticThing${i} {}\n`)
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 15_000)
    const uri = f.uri(`${folder}/Main.ets`)
    for (const [index, text, prefix, keyword] of [[0, "export class Page { run() { thi } }\n", "thi", "this"],
      [1, "export class Page {\n sta\n}\n", "sta", "static"]]) {
      if (index === 0) f.session.openDocument({ uri, version: 1, text })
      else f.session.changeDocument({ uri, version: 2, text })
      const result = await f.session.request("textDocument/completion", { textDocument: { uri },
        position: positionAt(text, text.indexOf(prefix) + prefix.length) })
      assert.equal(result.error, undefined, JSON.stringify(result))
      assert.ok(result.result.items.some(item => item.label === keyword && item.kind === 14), JSON.stringify(result))
      assert.equal(result.result.isIncomplete, true)
      const job = fs.readFileSync(path.join(f.directory, "completion-scope.jsonl"), "utf8")
        .trim().split("\n").map(JSON.parse).filter(row => row.method === "complete").at(-1)
      assert.ok(job.programs.every(program => program.project <= 5), JSON.stringify(job))
    }
  })
