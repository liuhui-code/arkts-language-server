import assert from "node:assert/strict"
import path from "node:path"
import fs from "node:fs"
import test from "node:test"
import { committedInputFixture } from "../support/committed-input-query-fixture.mjs"
import { createSdkPartialScopeFixture } from "../support/sdk-partial-scope-lsp.mjs"
import { until } from "../support/cold-preparation-fixture.mjs"
import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"

const coldOptions = {
  ARKTS_TEST_DEFER_OPEN_PREPARATION: "1", ARKTS_SEMANTIC_QUEUE_TRACE: "1",
  NODE_OPTIONS: "--require=" + JSON.stringify(path.resolve("tests/fixtures/deferred-group-preparation.cjs")),
}

test("a covered empty definition does not prepare the original workspace", { timeout: 30000 }, async t => {
  const main = "export class C { parse(){return 1} run(){return this.missing()} }\n"
  const x = await committedInputFixture(t, { ...coldOptions, mainText: main })
  const warm = await x.f.session.request("textDocument/completion", x.params)
  assert.equal(warm.error, undefined, JSON.stringify(warm))
  await until(() => x.f.events().some(e => e.event === "semantic.group.preparation.complete"), "real group preparation")
  for (let repeat = 0; repeat < 2; repeat++) {
    const response = await x.f.session.request("textDocument/definition", {
      textDocument: { uri: x.uri }, position: { line: 0, character: main.indexOf("missing") + 1 },
    })
    assert.equal(response.error, undefined, JSON.stringify(response))
    assert.deepEqual(response.result, [])
  }
  assert.equal(x.f.events().filter(e => e.event === "semantic.scope.preparation.started").length, 0,
    "an empty compiler answer is not evidence that the query requires original scope")
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

test("cold definition returns before group preparation and a later request gets the definition", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, {
    NODE_OPTIONS: "--require=" + JSON.stringify(path.resolve("tests/fixtures/open-group-preparation.cjs")),
    ARKTS_TEST_GROUP_PREPARATION: "hold",
  })
  const marker = name => path.join(x.f.directory, name)
  t.after(() => { if (fs.existsSync(x.f.directory)) fs.writeFileSync(marker("group-resume"), "released") })
  await until(() => fs.existsSync(marker("group-first-entered")), "actual group preparation must begin")
  const replies = await Promise.all(Array.from({ length: 3 }, () => x.f.session.request("textDocument/definition", x.params)))
  assert.ok(replies.every(reply => reply.error === undefined && reply.result === null), JSON.stringify(replies))
  assert.equal(x.f.events().some(e => e.event === "semantic.group.preparation.complete"), false,
    "a cold navigation response cannot wait for the controlled preparation")
  assert.equal(x.f.events().filter(e => e.event === "semantic.queue.worker.dispatch.started" && e.method === "define").length, 0)
  fs.writeFileSync(marker("group-resume"), "released")
  await until(() => x.f.events().some(e => e.event === "semantic.group.preparation.complete"), "shared preparation settles")
  assert.deepEqual((await x.define()).result, x.expected)
  assert.equal(x.f.events().filter(e => e.event === "semantic.group.preparation.started").length, 1)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

test("a returned cold navigation keeps preparation admission owned until it settles", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, { ...coldOptions, ARKTS_BENCHMARK_CONTROL: "1", ARKTS_L01_SEMANTIC_WORKER_RECYCLE: "1",
    NODE_OPTIONS: coldOptions.NODE_OPTIONS + " --require=" + JSON.stringify(path.resolve("tests/fixtures/navigation-preparation-admission.cjs")),
  })
  try {
    assert.equal((await x.f.session.request("textDocument/definition", x.params)).result, null)
    await until(() => fs.existsSync(path.join(x.f.directory, "navigation-admission-entered")), "navigation admission held")
    const recycle = await x.f.session.request("arkts/benchmark/recycleSemanticWorker", {})
    assert.ok(recycle.error, "the preparation owner must prevent recycling before actual task creation")
    assert.match(recycle.error.message, /quiescen/i)
  } finally { fs.writeFileSync(path.join(x.f.directory, "navigation-admission-release"), "released") }
  await until(() => x.f.events().some(e => e.event === "semantic.group.preparation.complete"), "background task settles")
  assert.deepEqual((await x.f.session.request("textDocument/definition", x.params)).result, x.expected)
})

test("opening a cold sibling cannot borrow the group's older residency to block navigation", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, {
    NODE_OPTIONS: "--require=" + JSON.stringify(path.resolve("tests/fixtures/save-during-synchronization.cjs")),
  })
  assert.deepEqual((await x.define()).result, x.expected)
  fs.writeFileSync(path.join(x.f.directory, "finite-save-sync.json"), JSON.stringify({ remaining: 1, holdMs: 1200 }))
  const uri = x.f.uri(`${x.folder}/Unused0.ts`), text = "export class D { method(){return 1} }\nnew D().method()\n"
  x.f.session.openDocument({ uri, version: 1, text })
  await until(() => fs.existsSync(path.join(x.f.directory, "finite-save-entered.json")), "sibling preparation inside compiler")
  const params = { textDocument: { uri }, position: { line: 1, character: 9 } }
  const response = await x.f.session.request("textDocument/definition", params)
  assert.equal(response.error, undefined, JSON.stringify(response))
  assert.equal(response.result, null)
  assert.equal(fs.existsSync(path.join(x.f.directory, "finite-save-returned.json")), false)
  await until(() => x.f.events().some(e => e.event === "semantic.group.preparation.complete" && e.uri === uri), "sibling prepared")
  assert.deepEqual((await preparedNavigation(x.f.session, "textDocument/definition", params)).result,
    [{ uri, range: { start: { line: 0, character: 17 }, end: { line: 0, character: 23 } } }])
})

test("cold SDK-partial highlights return null without starting semantic work; explicit definition still prepares", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, coldOptions)
  const response = await x.f.session.request("textDocument/documentHighlight", x.params)
  assert.equal(response.error, undefined, JSON.stringify(response))
  assert.equal(response.result, null)
  assert.equal(x.f.events().filter(e => e.event === "semantic.queue.worker.dispatch.started" && e.method === "documentHighlights").length, 0)
  assert.equal(x.f.events().filter(e => e.event === "semantic.group.preparation.started").length, 0)
  assert.deepEqual((await x.define()).result, x.expected)
  const warm = await x.f.session.request("textDocument/documentHighlight", x.params)
  assert.equal(warm.error, undefined, JSON.stringify(warm))
  assert.equal(warm.result.length, 2)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

test("automatic inlay hints follow the same existing-preparation admission as highlights", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, coldOptions)
  const params = { textDocument: { uri: x.uri }, range: {
    start: { line: 0, character: 0 }, end: { line: 0, character: x.main.length - 1 },
  } }
  const cold = await x.f.session.request("textDocument/inlayHint", params)
  assert.equal(cold.error, undefined, JSON.stringify(cold))
  assert.equal(cold.result, null)
  assert.equal(x.f.events().filter(e => e.event === "semantic.queue.worker.dispatch.started" && e.method === "inlayHints").length, 0)
  assert.deepEqual((await x.define()).result, x.expected)
  const warm = await x.f.session.request("textDocument/inlayHint", params)
  assert.equal(warm.error, undefined, JSON.stringify(warm))
  assert.ok(Array.isArray(warm.result))
})

test("highlights return during the original project preparation without waiting for its terminal", { timeout: 30000 }, async t => {
  const x = createSdkPartialScopeFixture(t, undefined, {
    ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000",
    NODE_OPTIONS: "--require=" + JSON.stringify(path.resolve("tests/fixtures/save-during-synchronization.cjs")),
  })
  fs.writeFileSync(path.join(x.f.directory, "finite-save-sync.json"), JSON.stringify({ remaining: 1, holdMs: 1200 }))
  await x.f.session.initialize({ initializationOptions: { sdk: { path: x.f.sdk } } })
  await until(() => fs.existsSync(path.join(x.f.directory, "finite-save-entered.json")), "initial Program")
  const uri = x.f.uri(`${x.folder}/Main.ets`)
  x.f.session.openDocument({ uri, version: 1, text: x.main })
  const reply = await x.f.session.request("textDocument/documentHighlight", {
    textDocument: { uri }, position: { line: 1, character: 28 },
  })
  assert.equal(reply.result, null)
  assert.equal(fs.existsSync(path.join(x.f.directory, "finite-save-returned.json")), false,
    "the auxiliary response must precede the controlled preparation terminal")
  await x.f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 6000)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

test("one cancelled highlight waiter does not cancel the shared current-version result", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, { ...coldOptions,
    NODE_OPTIONS: coldOptions.NODE_OPTIONS + " --require=" + JSON.stringify(path.resolve("tests/fixtures/save-during-synchronization.cjs")),
  })
  assert.deepEqual((await x.define()).result, x.expected)
  const text = "\n" + x.main
  x.f.session.changeDocument({ uri: x.uri, version: 2, text })
  fs.writeFileSync(path.join(x.f.directory, "finite-save-sync.json"), JSON.stringify({ remaining: 1, holdMs: 250 }))
  const params = { ...x.params, position: { ...x.params.position, line: 1 } }, id = x.f.session.nextRequestId++
  x.f.session.transport.send({ jsonrpc: "2.0", id, method: "textDocument/documentHighlight", params })
  const survivor = x.f.session.request("textDocument/documentHighlight", params)
  await until(() => fs.existsSync(path.join(x.f.directory, "finite-save-entered.json")), "incremental synchronization")
  x.f.session.transport.send({ jsonrpc: "2.0", method: "$/cancelRequest", params: { id } })
  assert.equal((await x.f.session.transport.response(id, 2000)).error?.code, -32800)
  const reply = await survivor
  assert.equal(reply.error, undefined, JSON.stringify(reply))
  assert.equal(reply.result.length, 2)
  assert.ok(reply.result.every(item => item.range.start.line === 1))
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
  assert.equal(x.f.events().filter(e => e.event === "semantic.queue.worker.dispatch.started" && e.method === "documentHighlights").length, 1)
})

test("identical hot highlights share one execution while retaining independent public responses", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, coldOptions)
  assert.deepEqual((await x.define()).result, x.expected)
  const replies = await Promise.all(Array.from({ length: 5 }, () => x.f.session.request("textDocument/documentHighlight", x.params)))
  for (const reply of replies) {
    assert.equal(reply.error, undefined, JSON.stringify(reply))
    assert.equal(reply.result.length, 2)
  }
  assert.equal(x.f.events().filter(e => e.event === "semantic.queue.worker.dispatch.started" && e.method === "documentHighlights").length, 1)
})

test("auxiliary demand cannot half-open a stopped Worker; changed input plus definition can", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, { ...coldOptions,
    NODE_OPTIONS: coldOptions.NODE_OPTIONS + " --require=" + JSON.stringify(path.resolve("tests/fixtures/unresponsive-semantic-worker.cjs")),
  })
  assert.deepEqual((await x.define()).result, x.expected)
  const arm = value => fs.writeFileSync(path.join(x.f.directory, "unresponsive-fault.json"), JSON.stringify(value))
  for (let index = 1; index <= 4; index++) {
    arm({ stage: "exit", remaining: 1 })
    await until(() => x.f.events().filter(e => e.event === (index < 4
      ? "semantic.worker.recovery.complete" : "semantic.worker.recovery.stopped")).length >= (index < 4 ? index : 1), "bounded recovery " + index)
  }
  const text = "\n" + x.main
  x.f.session.changeDocument({ uri: x.uri, version: 2, text })
  arm({ stage: "none", remaining: 0, clockOffset: 181000 })
  const params = { ...x.params, position: { ...x.params.position, line: 1 } }
  for (let index = 0; index < 5; index++) {
    const reply = await x.f.session.request("textDocument/documentHighlight", params)
    assert.equal(reply.error, undefined, JSON.stringify(reply))
    assert.equal(reply.result, null)
  }
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.recovery.half-open").length, 0)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 4)
  const definition = await preparedNavigation(x.f.session, "textDocument/definition", params)
  assert.equal(definition.error, undefined, JSON.stringify(definition))
  assert.deepEqual(definition.result, x.expected.map(item => ({ ...item, range: {
    start: { ...item.range.start, line: 1 }, end: { ...item.range.end, line: 1 },
  } })))
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.recovery.half-open").length, 1)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 5)
})

test("different cursors keep separate highlight answers and edited versions never reuse an old response", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, { ...coldOptions,
    NODE_OPTIONS: coldOptions.NODE_OPTIONS + " --require=" + JSON.stringify(path.resolve("tests/fixtures/save-during-synchronization.cjs")),
  })
  assert.deepEqual((await x.define()).result, x.expected)
  const parameter = { ...x.params, position: { line: 0, character: x.main.indexOf("return x") + 7 } }
  const [method, local] = await Promise.all([x.params, parameter].map(params => x.f.session.request("textDocument/documentHighlight", params)))
  assert.equal(method.result.length, 2)
  assert.equal(local.result.length, 2)
  assert.notDeepEqual(method.result, local.result)
  x.f.session.changeDocument({ uri: x.uri, version: 2, text: "\n" + x.main })
  fs.writeFileSync(path.join(x.f.directory, "finite-save-sync.json"), JSON.stringify({ remaining: 1, holdMs: 250 }))
  const old = x.f.session.request("textDocument/documentHighlight", { ...x.params, position: { ...x.params.position, line: 1 } })
  await until(() => fs.existsSync(path.join(x.f.directory, "finite-save-entered.json")), "old version synchronization")
  x.f.session.changeDocument({ uri: x.uri, version: 3, text: "\n\n" + x.main })
  const current = x.f.session.request("textDocument/documentHighlight", { ...x.params, position: { ...x.params.position, line: 2 } })
  assert.equal((await old).result, null, "the old version cannot publish after the edit")
  const reply = await current
  assert.equal(reply.error, undefined, JSON.stringify(reply))
  assert.equal(reply.result.length, 2)
  assert.ok(reply.result.every(item => item.range.start.line === 2))
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

test("a pending opened-group admission does not lend an older warm group to automatic highlights", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, {
    ARKTS_SEMANTIC_QUEUE_TRACE: "1",
    NODE_OPTIONS: "--require=" + JSON.stringify(path.resolve("tests/fixtures/pending-group-admission.cjs")),
  })
  assert.deepEqual((await x.define()).result, x.expected)
  fs.writeFileSync(path.join(x.f.directory, "hold-group-admission"), "hold")
  const uri = x.f.uri(`${x.folder}/Unused0.ts`)
  const text = "export class D { private parse(x:number){return x} run(){return this.parse(1)} }\n"
  x.f.session.openDocument({ uri, version: 1, text })
  await until(() => fs.existsSync(path.join(x.f.directory, "entered-group-admission")), "new open admission must enter")
  const params = { textDocument: { uri }, position: { line: 0, character: text.lastIndexOf("parse") + 1 } }
  try {
    const response = await x.f.session.request("textDocument/documentHighlight", params)
    assert.equal(response.error, undefined, JSON.stringify(response))
    assert.equal(response.result, null, "older residency cannot bypass the current open preparation intention")
    assert.equal(x.f.events().filter(e => e.event === "semantic.queue.worker.dispatch.started"
      && e.method === "documentHighlights").length, 0)
  } finally { fs.writeFileSync(path.join(x.f.directory, "release-group-admission"), "release") }
  await until(() => x.f.events().some(e => e.event === "semantic.group.preparation.complete" && e.uri === uri),
    "new open preparation completes")
  const warm = await x.f.session.request("textDocument/documentHighlight", params)
  assert.equal(warm.error, undefined, JSON.stringify(warm))
  assert.deepEqual(warm.result.map(item => item.range), [text.indexOf("parse"), text.lastIndexOf("parse")]
    .map(character => ({ start: { line: 0, character }, end: { line: 0, character: character + 5 } })))
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})
