import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { coldPreparationFixture, until } from "../support/cold-preparation-fixture.mjs"

test("a direct definition after the first preparation fails shares a real preparation in its replacement Worker",
  { timeout: 20_000 }, async t => {
    const f = coldPreparationFixture(t)
    await f.failedInitialization()
    f.hold()
    const response = await preparedNavigation(f.session, "textDocument/definition", f.definition(), { timeoutMs: 8000 })
    assert.deepEqual(response.result, [{ uri: f.uri("Unopened.ets"), range: {
      start: { line: 0, character: 16 }, end: { line: 0, character: 28 },
    } }], JSON.stringify(response))
    assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 2)
    const unresponsive = f.events().filter(e => e.event === "semantic.worker.unresponsive")
    assert.deepEqual(unresponsive.map(e => [e.method, e.reason]), [["semanticReadiness", "execution-deadline"]])
  })

test("direct completion and details after first preparation failure use current members and a shared preparation",
  { timeout: 20_000 }, async t => {
    const f = coldPreparationFixture(t)
    const text = 'import { Alpha } from "./Unopened"\nconst object = new Alpha()\nobject.title\n'
    fs.writeFileSync(path.join(f.workspace, "Main.ets"), text)
    fs.writeFileSync(path.join(f.workspace, "Unopened.ets"), 'export class Alpha { /** current member */ title = "current" }\n')
    await f.failedInitialization()
    f.session.openDocument({ uri: f.uri("Main.ets"), version: 1, text })
    f.hold()
    const response = await f.session.request("textDocument/completion", {
      textDocument: { uri: f.uri("Main.ets") }, position: { line: 2, character: 7 },
    }, { timeoutMs: 8000 })
    assert.equal(response.error, undefined, JSON.stringify(response))
    const item = response.result.items.find(item => item.label === "title")
    assert.ok(item, JSON.stringify(response))
    const detail = await f.session.request("completionItem/resolve", item)
    assert.match(detail.result?.detail, /Alpha\.title: string/u)
    assert.equal(f.events().filter(e => e.event === "semantic.preparation.started").length, 2)
    assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 2)
  })

test("cancelling every completion waiter preserves project preparation for a later navigation and drains on close",
  { timeout: 20_000 }, async t => {
    const f = coldPreparationFixture(t)
    await f.failedInitialization()
    f.hold()
    const ids = [f.session.nextRequestId++, f.session.nextRequestId++]
    for (const id of ids) f.session.transport.send({ jsonrpc: "2.0", id,
      method: "textDocument/completion", params: f.definition() })
    await until(f.entered, "shared Program")
    for (const id of ids) f.session.transport.send({ jsonrpc: "2.0", method: "$/cancelRequest", params: { id } })
    for (const id of ids) assert.equal((await f.session.transport.response(id, 2000)).error?.code, -32800)
    const response = await preparedNavigation(f.session, "textDocument/definition", f.definition(), { timeoutMs: 8000 })
    assert.equal(response.result?.[0]?.uri, f.uri("Unopened.ets"))
    assert.equal(f.events().filter(e => e.event === "semantic.preparation.started").length, 2)
    for (const id of ids) assert.equal(f.session.transport.transcriptEntries.filter(({ entry }) =>
      entry.direction === "receive" && entry.id === id && entry.method === null).length, 1)
  })

test("a diagnosis deferred after failed initialization resumes with current inputs when foreground preparation completes",
  { timeout: 20_000 }, async t => {
    const f = coldPreparationFixture(t)
    await f.failedInitialization()
    const uri = f.uri("Main.ets")
    f.session.openDocument({ uri, version: 1, text: f.sources["Main.ets"] + "\nmissingWhilePreparing\n" })
    await f.session.transport.notification("window/logMessage",
      m => m.params.message.includes("Project semantic preparation requires explicit demand"), 4000)
    assert.equal(f.events().filter(e => e.event === "semantic.preparation.started").length, 1,
      "background demand cannot initiate a second preparation")
    assert.equal((await preparedNavigation(f.session, "textDocument/definition", f.definition())).result?.[0]?.uri, f.uri("Unopened.ets"))
    const diagnosis = await f.session.transport.notification("textDocument/publishDiagnostics",
      m => m.params.uri === uri && m.params.version === 1, 4000)
    assert.ok(diagnosis.params.diagnostics.some(d => d.code === 2304 && d.message.includes("missingWhilePreparing")))
    assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 2)
  })

test("explicit preparation and direct definition share one owner while the explicit waiter cancels",
  { timeout: 20_000 }, async t => {
    const f = coldPreparationFixture(t)
    await f.failedInitialization()
    f.hold()
    const before = f.events().filter(e => e.event === "semantic.queue.send.returned" && e.method === "semanticReadiness").length
    const id = f.session.nextRequestId++
    f.session.transport.send({ jsonrpc: "2.0", id, method: "arkts/semanticReadiness",
      params: { rootUri: f.rootUri, prepare: true } })
    await until(f.entered, "explicit preparation Program")
    const definition = preparedNavigation(f.session, "textDocument/definition", f.definition(), { timeoutMs: 8000 })
    f.session.transport.send({ jsonrpc: "2.0", method: "$/cancelRequest", params: { id } })
    assert.equal((await f.session.transport.response(id, 2000)).error?.code, -32800)
    assert.equal((await definition).result?.[0]?.uri, f.uri("Unopened.ets"))
    const sent = f.events().filter(e => e.event === "semantic.queue.send.returned" && e.method === "semanticReadiness").length - before
    assert.equal(sent, 1, "explicit preparation and business demand must not build twice")
    const terminals = f.session.transport.transcriptEntries.filter(({ entry }) =>
      entry.direction === "receive" && entry.id === id && entry.method === null)
    assert.equal(terminals.length, 1)
    assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 2)
  })

test("SDK-partial preparation survives replacement without requiring global READY or repeatedly preparing hot queries",
  { timeout: 15_000 }, async t => {
    const f = coldPreparationFixture(t, { ARKTS_SEMANTIC_REQUEST_TIMEOUT_MS: "4000" })
    fs.writeFileSync(path.join(f.sdk, "ets/component/common.d.ts"),
      '/// <reference path="./missing-sdk.d.ts" />\ninterface FixtureAmbient {}\n')
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    const report = await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete")
    assert.equal(report.params.report.semanticState, "partial", JSON.stringify(report))
    f.fault("exit")
    await until(() => f.events().some(e => e.event === "semantic.worker.recovery.complete"), "SDK-partial recovery")
    for (let i = 0; i < 2; i++) {
      const response = await preparedNavigation(f.session, "textDocument/definition", f.definition())
      assert.equal(response.result?.[0]?.uri, f.uri("Unopened.ets"), JSON.stringify(response))
    }
    assert.equal(f.events().filter(e => e.event === "semantic.preparation.started").length, 2)
    assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 2)
    const current = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: false })
    assert.equal(current.result?.semanticState, "partial", "local queries cannot manufacture global completeness")
  })

test("a failed later preparation revokes its older successful receipt without replacing the Worker",
  { timeout: 15_000 }, async t => {
    const f = coldPreparationFixture(t, {
      ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000",
      NODE_OPTIONS: ["unresponsive-semantic-worker.cjs", "save-during-synchronization.cjs", "failed-semantic-build.cjs"]
        .map(name => "--require=" + JSON.stringify(path.resolve("tests/fixtures", name))).join(" "),
    })
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    const initialized = await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete")
    assert.equal(initialized.params.report.semanticState, "ready")
    // This unconfigured fixture has no stable group: opening must explicitly
    // decline speculative preparation before the later root fault is armed.
    f.session.openDocument({ uri: f.uri("Main.ets"), version: 1, text: f.sources["Main.ets"] })
    await until(() => f.events().some(e => e.event === "semantic.group.preparation.inapplicable"), "inapplicable open group")
    assert.equal(f.events().filter(e => e.event === "semantic.group.preparation.started").length, 0)
    f.write("build-fault.json", { stage: "before", remaining: 1, target: "project" })
    f.session.changeDocument({ uri: f.uri("Main.ets"), version: 2, text: f.sources["Main.ets"] + "\n// new input\n" })
    assert.ok((await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: true })).error)
    assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 1)
    f.hold()
    const response = await preparedNavigation(f.session, "textDocument/definition", f.definition(), { timeoutMs: 7000 })
    assert.equal(response.result?.[0]?.uri, f.uri("Unopened.ets"), JSON.stringify(response))
    assert.equal(f.events().filter(e => e.event === "semantic.preparation.started").length, 3)
    assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 1)
    assert.equal(f.events().filter(e => e.event === "semantic.worker.unresponsive").length, 0)
  })

test("resolve after replacement shares preparation without reviving an old recipe, and a fresh item resolves exactly",
  { timeout: 12_000 }, async t => {
    const f = coldPreparationFixture(t, { ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000" })
    const text = 'import { Alpha } from "./Unopened"\nconst object = new Alpha()\nobject.title\n'
    fs.writeFileSync(path.join(f.workspace, "Main.ets"), text)
    fs.writeFileSync(path.join(f.workspace, "Unopened.ets"), 'export class Alpha { title = "current" }\n')
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete")
    f.session.openDocument({ uri: f.uri("Main.ets"), version: 1, text })
    const list = () => f.session.request("textDocument/completion", {
      textDocument: { uri: f.uri("Main.ets") }, position: { line: 2, character: 7 },
    })
    const old = (await list()).result.items.find(item => item.label === "title")
    assert.ok(old)
    f.fault("exit")
    await until(() => f.events().some(e => e.event === "semantic.worker.recovery.complete"), "replacement")
    f.hold()
    const late = await f.session.request("completionItem/resolve", old, { timeoutMs: 7000 })
    assert.deepEqual(late.result, old, "old generation recipes keep their safe original-item fallback")
    assert.equal(f.events().filter(e => e.event === "semantic.preparation.started").length, 2)
    const current = (await list()).result.items.find(item => item.label === "title")
    const detail = await f.session.request("completionItem/resolve", current)
    assert.match(detail.result?.detail, /Alpha\.title: string/u)
    assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 2)
  })
