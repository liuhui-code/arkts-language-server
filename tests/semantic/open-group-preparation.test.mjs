import assert from "node:assert/strict"
import test from "node:test"
import { committedInputFixture } from "../support/committed-input-query-fixture.mjs"
import { createReadinessFixture, initializeReadinessFixture } from "../support/semantic-readiness-lsp.mjs"
import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"

const until = async (read, label) => {
  const deadline = performance.now() + 2500
  while (performance.now() < deadline) {
    const value = read()
    if (value) return value
    await new Promise(resolve => setTimeout(resolve, 10))
  }
  assert.fail(label)
}

test("real didOpen prepares the SDK-partial active group before a method query", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t)
  assert.equal(x.f.initialPreparation.semanticState, "partial")
  const prepared = await until(() => x.f.events().find(e => e.event === "semantic.group.preparation.complete"),
    "didOpen must own and complete real group preparation without a pretend definition request")
  assert.equal(prepared.uri, x.uri)
  for (let i = 0; i < 2; i++) assert.deepEqual((await x.define()).result, x.expected)
  assert.equal(x.f.events().filter(e => e.event === "semantic.group.preparation.started").length, 1)
  const status = await x.f.session.request("arkts/semanticReadiness", { rootUri: x.f.rootUri, prepare: false })
  assert.equal(status.result.semanticState, "partial", "group preparation cannot certify missing SDK coverage")
  assert.deepEqual(status.result.readyCapabilities, [])
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

import fs from "node:fs"
import path from "node:path"
const controlled = (t, mode) => committedInputFixture(t, {
  NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/open-group-preparation.cjs"))}`,
  ARKTS_TEST_GROUP_PREPARATION: mode,
})
const entered = x => fs.existsSync(path.join(x.f.directory, "group-first-entered"))
const release = x => fs.writeFileSync(path.join(x.f.directory, "group-resume"), "released")
const attempts = x => fs.readFileSync(path.join(x.f.directory, "group-attempts.jsonl"), "utf8").trim().split("\n").map(JSON.parse)

test("a cancelled completion waiter leaves the shared opened group usable by navigation", { timeout: 30000 }, async t => {
  const x = await controlled(t, "hold")
  await until(() => entered(x), "opened group must enter")
  const id = x.f.session.nextRequestId++
  x.f.session.transport.send({ jsonrpc: "2.0", id, method: "textDocument/completion", params: x.params })
  const second = x.define()
  x.f.session.transport.send({ jsonrpc: "2.0", method: "$/cancelRequest", params: { id } })
  assert.equal((await x.f.session.transport.response(id, 1500)).error?.code, -32800)
  release(x)
  assert.deepEqual((await second).result, x.expected)
  assert.equal(attempts(x).filter(e => e.event === "entered").length, 1)
  assert.equal(x.f.events().filter(e => e.event === "semantic.group.preparation.started").length, 1)
})

test("all completion waiters cancelling does not revoke the open document's preparation", { timeout: 30000 }, async t => {
  const x = await controlled(t, "hold")
  await until(() => entered(x), "opened group must enter")
  const id = x.f.session.nextRequestId++
  x.f.session.transport.send({ jsonrpc: "2.0", id, method: "textDocument/completion", params: x.params })
  x.f.session.transport.send({ jsonrpc: "2.0", method: "$/cancelRequest", params: { id } })
  assert.equal((await x.f.session.transport.response(id, 1500)).error?.code, -32800)
  release(x)
  await until(() => x.f.events().some(e => e.event === "semantic.group.preparation.complete"), "open interest must complete")
  assert.deepEqual((await x.define()).result, x.expected)
  assert.equal(attempts(x).filter(e => e.event === "entered").length, 1)
})

test("input replacement cannot publish the previous group receipt", { timeout: 30000 }, async t => {
  const x = await controlled(t, "hold")
  await until(() => entered(x), "opened group must enter")
  x.f.session.changeDocument({ uri: x.uri, version: 2, text: "\n" + x.main })
  const response = preparedNavigation(x.f.session, "textDocument/definition", {
    ...x.params, position: { ...x.params.position, line: 1 },
  })
  release(x)
  const expected = x.expected.map(e => ({ ...e, range: { start: { ...e.range.start, line: 1 }, end: { ...e.range.end, line: 1 } } }))
  assert.deepEqual((await response).result, expected)
  const complete = x.f.events().filter(e => e.event === "semantic.group.preparation.complete")
  assert.ok(complete.some(e => e.version === 2))
  assert.equal(complete.some(e => e.version === 1), false)
})

for (const mode of ["fail", "exit", "no-program", "missing-group"]) test(`group ${mode} remains retryable under the existing recovery owner`, { timeout: 30000 }, async t => {
  const x = await controlled(t, mode)
  await until(() => entered(x), "controlled attempt must enter")
  await until(() => x.f.events().some(e => ["semantic.group.preparation.deferred", "semantic.group.preparation.complete", "semantic.group.preparation.inapplicable"].includes(e.event)), "automatic attempt must settle")
  assert.equal(x.f.events().filter(e => e.event === "semantic.group.preparation.complete").length, 0,
    "a missing Program or failed execution cannot become successful group preparation")
  if (mode === "no-program" || mode === "missing-group") {
    const report = await x.f.session.request("arkts/semanticReadiness", { rootUri: x.f.rootUri, prepare: false })
    assert.equal(report.result.semanticState, "partial", "one unavailable group cannot downgrade the SDK/root report")
    assert.deepEqual(report.result.readyCapabilities, [])
  }
  assert.deepEqual((await x.define()).result, x.expected)
  assert.equal(attempts(x).filter(e => e.event === "returned" && e.prepared === true).length, 1)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, mode === "exit" ? 2 : 1)
})

test("closing the document cancels its stale attempt and session resources settle", { timeout: 30000 }, async t => {
  const x = await controlled(t, "hold")
  await until(() => entered(x), "opened group must enter")
  x.f.session.transport.send({ jsonrpc: "2.0", method: "textDocument/didClose", params: { textDocument: { uri: x.uri } } })
  release(x)
  assert.deepEqual((await x.f.session.close()).exit, { code: 0, signal: null })
  assert.equal(x.f.events().filter(e => e.event === "semantic.group.preparation.complete").length, 0)
})


test("configuration replacement retires an in-flight group without publishing old success", { timeout: 30000 }, async t => {
  const x = await controlled(t, "hold")
  await until(() => entered(x), "opened group must enter")
  const sdk = path.join(x.f.directory, "replacement-sdk")
  fs.cpSync(x.f.sdk, sdk, { recursive: true })
  x.f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeConfiguration",
    params: { settings: { arkts: { sdk: { path: sdk } } } } })
  const answer = x.define()
  release(x)
  assert.deepEqual((await answer).result, x.expected)
  assert.equal(x.f.events().filter(e => e.event === "semantic.group.preparation.complete").length, 1)
  assert.ok(x.f.events().filter(e => e.event === "semantic.group.preparation.started").length >= 2)
})

test("group preparation uses the existing 1800s execution cap, not the 30s business cap", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, {
    NODE_OPTIONS: ["open-group-preparation.cjs", "preparation-parent-clock.cjs"]
      .map(name => "--require=" + JSON.stringify(path.resolve("tests/fixtures", name))).join(" "),
    ARKTS_TEST_GROUP_PREPARATION: "hold",
    ARKTS_SEMANTIC_PREPARE_TIMEOUT_MS: undefined, ARKTS_SEMANTIC_REQUEST_TIMEOUT_MS: undefined,
  })
  await until(() => entered(x), "opened group must enter")
  const clock = offset => fs.writeFileSync(path.join(x.f.directory, "parent-clock.json"), JSON.stringify({ offset }))
  clock(30001)
  await new Promise(resolve => setTimeout(resolve, 70))
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.unresponsive").length, 0)
  clock(1800001)
  const timeout = await until(() => x.f.events().find(e => e.event === "semantic.worker.unresponsive"), "real prepare cap")
  assert.equal(timeout.method, "prepareDocument")
  assert.equal(timeout.preparation, true)
  assert.equal(timeout.limitMs, 1800000)
  assert.equal(timeout.reason, "execution-deadline")
  clock(0)
  release(x)
  assert.deepEqual((await x.define()).result, x.expected)
})

test("the latest opened sibling and concurrent queries share one current stable group", { timeout: 30000 }, async t => {
  const x = await controlled(t, "hold")
  await until(() => entered(x), "first open must enter")
  const uri = x.f.uri(`${x.folder}/Unused0.ts`)
  const text = "export class D { private parse(x:number){return x} run(){return this.parse(1)} }\n"
  x.f.session.openDocument({ uri, version: 1, text })
  const first = x.define()
  const second = preparedNavigation(x.f.session, "textDocument/definition", {
    textDocument: { uri }, position: { line: 0, character: text.lastIndexOf("parse") + 1 },
  })
  release(x)
  assert.deepEqual((await first).result, x.expected)
  assert.deepEqual((await second).result, [{ uri, range: {
    start: { line: 0, character: text.indexOf("parse") }, end: { line: 0, character: text.indexOf("parse") + 5 },
  } }])
  assert.equal(x.f.events().filter(e => e.event === "semantic.group.preparation.complete").length, 1)
  assert.equal(attempts(x).filter(e => e.event === "returned").length, 1)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

test("a completed owner lets edited local definitions use their normal incremental path", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t)
  await until(() => x.f.events().some(e => e.event === "semantic.group.preparation.complete"), "initial opened owner")
  const text = "\n" + x.main
  x.f.session.changeDocument({ uri: x.uri, version: 2, text })
  const response = await x.f.session.request("textDocument/definition", {
    textDocument: { uri: x.uri }, position: { line: 1, character: x.main.indexOf("return x") + 7 },
  })
  const offset = x.main.indexOf("x:number")
  assert.deepEqual(response.result, [{ uri: x.uri, range: {
    start: { line: 1, character: offset }, end: { line: 1, character: offset + 1 },
  } }])
  assert.equal(x.f.events().filter(e => e.event === "semantic.group.preparation.started").length, 1,
    "ordinary incremental edits must not become mandatory preparation before a proven local query")
})

test("a concrete watched project configuration revokes the preparation owner", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t)
  await until(() => x.f.events().some(e => e.event === "semantic.group.preparation.complete"), "initial opened owner")
  const count = x.f.events().filter(e => e.event === "semantic.preparation.started").length
  const file = path.join(x.f.workspace, "app/build-profile.json5")
  fs.writeFileSync(file, "{targets:[{name:'default',source:{sourceRoots:['./src/main/ets']}}]}")
  const { pathToFileURL } = await import("node:url")
  x.f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
    params: { changes: [{ uri: pathToFileURL(file).href, type: 2 }] } })
  assert.deepEqual((await x.define()).result, x.expected)
  assert.equal(x.f.events().filter(e => e.event === "semantic.preparation.started").length, count + 1,
    "watched configuration rebuild belongs to preparation, not the next 30s business request")
})

test("a new Worker never joins a delayed preparation continuation from the retired generation", { timeout: 30000 }, async t => {
  const x = await controlled(t, "late-parent")
  await until(() => fs.existsSync(path.join(x.f.directory, "group-parent-held")), "old terminal continuation held")
  await until(() => x.f.events().some(e => e.event === "semantic.worker.recovery.complete"), "controlled generation replacement")
  const answer = x.define()
  try {
    await until(() => x.f.events().filter(e => e.event === "semantic.group.preparation.started").length === 2,
      "new generation must prepare without waiting for the retired continuation")
    assert.deepEqual((await answer).result, x.expected)
  } finally {
    fs.writeFileSync(path.join(x.f.directory, "group-parent-release"), "released")
    await answer.catch(() => {})
  }
  assert.equal(x.f.events().filter(e => e.event === "semantic.group.preparation.complete").length, 1)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 2)
})


test("an unconfigured project keeps its initialized shared root instead of pretending it is a semantic group", { timeout: 30000 }, async t => {
  const f = createReadinessFixture(t, { ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000" })
  await initializeReadinessFixture(f)
  assert.equal(f.initialPreparation.semanticState, "ready")
  f.session.openDocument({ uri: f.uri("Unopened.ets"), version: 1, text: f.sources["Unopened.ets"] })
  await until(() => f.events().some(e => e.event === "semantic.group.preparation.inapplicable"), "no stable group must remain an explicit routing outcome")
  assert.equal(f.events().filter(e => e.event === "semantic.group.preparation.started").length, 0)
  const answer = await f.session.request("textDocument/definition", { textDocument: { uri: f.uri("Main.ets") },
    position: { line: 1, character: 23 } })
  assert.equal(answer.error, undefined)
  assert.equal(answer.result.length, 1)
  assert.equal(answer.result[0].uri, f.uri("Unopened.ets"))
  assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

test("the Worker independently refuses an affirmative routing hint outside actual source roots", { timeout: 30000 }, async t => {
  let uri, text = "export const outside = 1\n"
  const x = await committedInputFixture(t, {
    NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/open-group-preparation.cjs"))}`,
    ARKTS_TEST_GROUP_PREPARATION: "force-route", expectedIndexedFiles: 101,
    setup: ({ f }) => {
      const file = path.join(f.workspace, "app/outside/Outside.ets")
      fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text)
      uri = f.uri("app/outside/Outside.ets")
    },
  })
  await until(() => x.f.events().some(e => e.event === "semantic.group.preparation.complete"), "valid active group")
  x.f.session.openDocument({ uri, version: 1, text })
  await until(() => x.f.events().some(e => e.event === "semantic.group.preparation.inapplicable" && e.uri === uri),
    "a parent route cannot authorize a compiler owner outside source roots")
  assert.equal(x.f.events().filter(e => e.event === "semantic.group.preparation.started" && e.uri === uri).length, 1)
  assert.equal(x.f.events().filter(e => e.event === "semantic.group.preparation.complete" && e.uri === uri).length, 0)
  assert.deepEqual((await x.define()).result, x.expected)
})

test("one inapplicable document cannot suppress preparation for its valid shared-group sibling", { timeout: 30000 }, async t => {
  let outside
  const text = "export const outside = 1\n"
  const x = await committedInputFixture(t, {
    NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/open-group-preparation.cjs"))}`,
    ARKTS_TEST_GROUP_PREPARATION: "hold-shared-route", expectedIndexedFiles: 101,
    setup: ({ f }) => {
      const file = path.join(f.workspace, "app/outside/Outside.ets")
      fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text)
      outside = f.uri("app/outside/Outside.ets")
    },
  })
  await until(() => entered(x), "first valid preparation must enter the controlled gate")
  x.f.session.openDocument({ uri: outside, version: 1, text })
  try { await until(() => fs.existsSync(path.join(x.f.directory, "group-outside-opened")), "new open must revoke the older attempt") }
  finally { release(x) }
  await until(() => x.f.events().some(e => e.event === "semantic.group.preparation.inapplicable" && e.uri === outside),
    "the latest open is independently inapplicable")
  assert.equal(x.f.events().filter(e => e.event === "semantic.group.preparation.complete").length, 0)
  assert.deepEqual((await x.define()).result, x.expected)
  assert.equal(attempts(x).filter(e => e.event === "entered" && e.uri === x.uri).length, 2,
    "a document-specific negative receipt must not be cached for the whole advisory module key")
  assert.equal(x.f.events().filter(e => e.event === "semantic.group.preparation.complete" && e.uri === x.uri).length, 1)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})
