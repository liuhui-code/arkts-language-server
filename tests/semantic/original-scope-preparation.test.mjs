import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { originalScopeFixture, until } from "../support/original-scope-lsp.mjs"

for (const empty of [false, true]) test(`SDK-only graph-gap hands the actual original scope to preparation (empty=${empty})`, { timeout: 30000 }, async t => {
  const x = await originalScopeFixture(t, { empty })
  assert.equal(x.f.initialPreparation.semanticState, "partial")
  x.open()
  for (let i = 0; i < 2; i++) assert.deepEqual((await x.define()).result, x.expected)
  assert.equal(x.builds().filter(row => !row.originalPrepared && row.method === "prepareScope").length, 1)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

test("each explicit L3 release permits fresh navigation preparation in the same Worker", { timeout: 30000 }, async t => {
  const x = await originalScopeFixture(t, { env: { ARKTS_BENCHMARK_CONTROL: "1",
    ARKTS_L03_PRESSURE_WORKER_RECYCLE: "0" } })
  x.open()
  assert.deepEqual((await x.define()).result, x.expected)
  for (let round = 1; round <= 2; round++) {
    const before = x.f.events().filter(e => e.event === "semantic.context.evict" && e.reason === "memory-level3").length
    assert.deepEqual((await x.f.session.request("arkts/benchmark/applyMemoryPressure", { level: "level3" })).result,
      { applied: "level3" })
    await until(() => x.f.events().filter(e => e.event === "semantic.context.evict"
      && e.reason === "memory-level3").length > before, "explicit release must evict the real owner")
    assert.deepEqual((await x.define()).result, x.expected, `fresh public query after release ${round}`)
  }
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

test("automatic diagnosis hands a cold SDK-only original model to preparation before compiler work", { timeout: 30000 }, async t => {
  const x = await originalScopeFixture(t, { env: { ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "0" } })
  x.open()
  const notification = await x.f.session.transport.notification("textDocument/publishDiagnostics",
    message => message.params.uri === x.uri && message.params.version === 1, 10000)
  assert.deepEqual(notification.params.diagnostics.map(diagnostic => diagnostic.code), ["arkts.sdk.target"],
    "preparation must retain the fixture's real SDK-target diagnostic")
  const first = x.builds().filter(row => !row.originalPrepared)
  assert.equal(first.length, 1)
  assert.equal(first[0].method, "prepareScope", "diagnosis cannot cold-build original scope on its 30s execution clock")
  assert.equal(x.f.events().some(e => e.event === "semantic.scope.preparation.complete" && e.method === "diagnose"), true)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

test("an explicit low budget releases background scope and refuses repeated unavailable navigation", { timeout: 30000 }, async t => {
  const x = await originalScopeFixture(t, { env: { ARKTS_MEMORY_BUDGET_MB: "1",
    ARKTS_BENCHMARK_CONTROL: "1", ARKTS_L01_PRESSURE_ADMISSION: "1", ARKTS_L03_PRESSURE_WORKER_RECYCLE: "0" } })
  x.open()
  for (let i = 0; i < 2; i++) {
    const response = await x.define()
    assert.equal(response.error?.code, -32803, JSON.stringify(response))
    assert.equal(response.result, undefined)
  }
  assert.equal(x.f.events().filter(e => e.event === "semantic.scope.preparation.complete").length, 1,
    "an evicted scope must not produce an endless background-build/null loop on unchanged inputs")
  const owner = x.f.events().findLast(e => e.event === "semantic.context.create").contextSequence
  assert.deepEqual((await x.f.session.request("arkts/benchmark/applyMemoryPressure", { level: "level3" })).result,
    { applied: "level3" })
  await until(() => x.f.events().find(e => e.event === "semantic.context.evict"
    && e.contextSequence === owner && e.leaseCount === 0), "logical-query completion must release its preparation lease")
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

const marker = x => path.join(x.f.directory, "scope-first-entered")
const release = x => fs.writeFileSync(path.join(x.f.directory, "scope-resume"), "released")
const controlled = (t, mode, extra = {}) => originalScopeFixture(t, { env: {
  ARKTS_TEST_ORIGINAL_PREPARATION: mode, ...extra } })

test("repeated identical scope demand terminates without a retry loop or Worker recovery", { timeout: 30000 }, async t => {
  const x = await controlled(t, "repeat-miss")
  x.open()
  for (let request = 1; request <= 2; request++) {
    const response = await x.define()
    assert.equal(response.error?.code, -32803, JSON.stringify(response))
    assert.equal(response.result, undefined)
    assert.equal(x.f.events().filter(e => e.event === "semantic.scope.preparation.complete").length, 1,
      "a repeated refusal on unchanged inputs cannot schedule more background builds")
  }
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

test("all cancelled waiters release the producer's completed preparation and allow a fresh query", { timeout: 30000 }, async t => {
  const x = await controlled(t, "hold", { ARKTS_BENCHMARK_CONTROL: "1" })
  x.open()
  const id = x.f.session.nextRequestId++
  x.f.session.transport.send({ jsonrpc: "2.0", id, method: "textDocument/completion", params: x.params })
  await until(() => fs.existsSync(marker(x)), "shared producer must enter")
  x.f.session.transport.send({ jsonrpc: "2.0", method: "$/cancelRequest", params: { id } })
  assert.equal((await x.f.session.transport.response(id, 1500)).error?.code, -32800)
  release(x)
  await until(() => x.f.events().some(e => e.event === "semantic.scope.preparation.complete"), "producer must finish independently")
  const owner = x.f.events().findLast(e => e.event === "semantic.context.create").contextSequence
  await x.f.session.request("arkts/benchmark/applyMemoryPressure", { level: "level3" })
  await until(() => x.f.events().some(e => e.event === "semantic.context.evict" && e.contextSequence === owner
    && e.leaseCount === 0), "cancelled consumers must not leave a permanent lease")
  assert.deepEqual((await x.define()).result, x.expected)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

test("original scope completion and navigation share preparation with independent cancellation", { timeout: 30000 }, async t => {
  const x = await controlled(t, "hold")
  x.open()
  const id = x.f.session.nextRequestId++
  x.f.session.transport.send({ jsonrpc: "2.0", id, method: "textDocument/completion", params: x.params })
  await until(() => fs.existsSync(marker(x)), "original scope must enter")
  const second = x.define()
  x.f.session.transport.send({ jsonrpc: "2.0", method: "$/cancelRequest", params: { id } })
  assert.equal((await x.f.session.transport.response(id, 1500)).error?.code, -32800)
  release(x)
  assert.deepEqual((await second).result, x.expected)
  assert.equal(x.builds().filter(row => !row.originalPrepared && row.method === "prepareScope").length, 1)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

for (const mode of ["fail", "exit"]) test(`original scope ${mode} is retryable without a false success receipt`, { timeout: 30000 }, async t => {
  const x = await controlled(t, mode)
  x.open()
  assert.equal((await x.define()).result, null)
  assert.equal(x.f.events().filter(e => e.event === "semantic.scope.preparation.failed").length, 1)
  assert.deepEqual((await x.define()).result, x.expected)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, mode === "exit" ? 2 : 1)
})

test("original scope prepare retains 1800s cap and still retires a truly unresponsive execution", { timeout: 30000 }, async t => {
  const x = await controlled(t, "hold", {
    NODE_OPTIONS: ["original-scope-preparation.cjs", "preparation-parent-clock.cjs"]
      .map(name => "--require=" + JSON.stringify(path.resolve("tests/fixtures", name))).join(" "),
    ARKTS_SEMANTIC_PREPARE_TIMEOUT_MS: undefined, ARKTS_SEMANTIC_REQUEST_TIMEOUT_MS: undefined })
  x.open()
  const first = x.define()
  await until(() => fs.existsSync(marker(x)), "original prepare must execute")
  const clock = offset => fs.writeFileSync(path.join(x.f.directory, "parent-clock.json"), JSON.stringify({ offset }))
  clock(30001)
  await new Promise(resolve => setTimeout(resolve, 80))
  assert.equal(x.f.events().some(e => e.event === "semantic.worker.unresponsive"), false)
  clock(1800001)
  const timeout = await until(() => x.f.events().find(e => e.event === "semantic.worker.unresponsive"), "prepare deadline must retire")
  assert.equal(timeout.method, "prepareScope")
  assert.equal(timeout.preparation, true)
  assert.equal(timeout.limitMs, 1800000)
  clock(0); release(x)
  assert.equal((await first).result, null)
  assert.deepEqual((await x.define()).result, x.expected)
})

import { moduleQualificationFixture } from "../support/module-qualification-lsp.mjs"
import { positionAt } from "../support/resident-interactive-lsp.mjs"

test("a valid empty answer in the prepared group never requests original expansion", { timeout: 30000 }, async t => {
  const x = await moduleQualificationFixture(t, "none")
  x.open()
  assert.deepEqual((await x.define()).result, x.expected)
  const text = x.main.replace("new A().method()", "new A().missing()")
  x.f.session.changeDocument({ uri: x.uri, version: 2, text })
  const response = await x.f.session.request("textDocument/definition", { textDocument: { uri: x.uri }, position: positionAt(text, text.indexOf("missing") + 1) })
  assert.deepEqual(response.result, [], JSON.stringify(response))
  assert.equal(x.f.events().filter(e => e.event === "semantic.scope.preparation.complete" && e.method === "define").length, 0)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})
