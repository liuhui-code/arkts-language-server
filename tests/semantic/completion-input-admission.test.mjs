import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { createReadinessFixture, initializeReadinessFixture } from "../support/semantic-readiness-lsp.mjs"
import { positionAt } from "../support/resident-interactive-lsp.mjs"

const observer = path.resolve("tests/fixtures/completion-input-admission.cjs")
const read = f => fs.readFileSync(path.join(f.directory, "completion-admission.jsonl"), "utf8")
  .trim().split("\n").map(JSON.parse)

test("completion and reference consumers share loaded source projections without skipping fresh leaves",
  { timeout: 30_000 }, async t => {
    const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
      ARKTS_REFERENCES_RESIDENT_FAST_PATH: undefined, ARKTS_REFERENCES_TRACE: "0",
      NODE_OPTIONS: `--require=${JSON.stringify(observer)}` })
    for (let i = 0; i < 64; i++) fs.writeFileSync(path.join(f.workspace, `Noise${i}.ts`), "export const unused = 1\n")
    await initializeReadinessFixture(f, 66)
    assert.ok(read(f).some(row => row.sourceIdentityParses >= 64), "observe actual loaded source identities")
    const uri = f.uri("Main.ets")
    f.session.openDocument({ uri, version: 1, text: f.sources["Main.ets"] + "\nresult" })
    const list = await f.session.request("textDocument/completion", {
      textDocument: { uri }, position: { line: 3, character: 6 } })
    const item = list.result?.items.find(item => item.label === "result")
    assert.ok(item, JSON.stringify(list))
    const before = read(f).length
    for (let index = 0; index < 2; index++) {
      const details = await f.session.request("completionItem/resolve", item)
      assert.equal(details.error, undefined, JSON.stringify(details))
      assert.match(details.result.detail, /result: number/)
    }
    const references = await f.session.request("textDocument/references", { textDocument: { uri },
      position: { line: 1, character: 25 }, context: { includeDeclaration: true } })
    assert.equal(references.result?.length, 3, JSON.stringify(references))
    const jobs = read(f).slice(before).filter(row => row.method === "resolveCompletion"
      || row.method === "semanticReadiness" && row.captureSourceInputs)
    assert.ok(jobs.filter(row => row.method === "resolveCompletion").length >= 2)
    assert.ok(jobs.some(row => row.captureSourceInputs), "the real reference namespace consumer must execute")
    assert.ok(jobs.every(row => row.sourceLeafObservations >= 128), JSON.stringify(jobs))
    assert.equal(jobs.reduce((sum, row) => sum + (row.sourceIdentityParses ?? 0), 0), 0,
      "unchanged loaded identities must not be decoded again by details or reference namespace consumers")
    assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 1)
  })

test("shared source projections reject same-size restored-mtime changes in the final window and recover",
  { timeout: 30_000 }, async t => {
    const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
      ARKTS_REFERENCES_RESIDENT_FAST_PATH: undefined, ARKTS_REFERENCES_TRACE: "0",
      NODE_OPTIONS: `--require=${JSON.stringify(observer)}` })
    const noise = path.join(f.workspace, "Noise0.ts")
    fs.writeFileSync(noise, "export const unused = 1\n")
    fs.utimesSync(noise, 1_600_000_000, 1_600_000_000)
    await initializeReadinessFixture(f, 3)
    const before = fs.statSync(noise), uri = f.uri("Main.ets")
    f.session.openDocument({ uri, version: 1, text: f.sources["Main.ets"] + "\nresult" })
    const complete = () => f.session.request("textDocument/completion", {
      textDocument: { uri }, position: { line: 3, character: 6 } })
    const list = await complete(), item = list.result?.items.find(item => item.label === "result")
    assert.ok(item, JSON.stringify(list))
    fs.writeFileSync(path.join(f.directory, "arm-completion-input.json"), JSON.stringify({
      method: "final", file: noise, text: "export const unused = 2\n", preserveMtime: true,
    }))
    const stale = await f.session.request("completionItem/resolve", item)
    assert.equal(stale.error?.code, -32803, JSON.stringify(stale))
    const after = fs.statSync(noise)
    assert.equal(after.ino, before.ino); assert.equal(after.size, before.size)
    assert.equal(after.mtimeMs, before.mtimeMs); assert.notEqual(after.ctimeMs, before.ctimeMs)
    assert.equal(read(f).filter(row => row.mutations === 1).length, 1)
    const fresh = await complete(), current = fresh.result?.items.find(item => item.label === "result")
    assert.ok(current, JSON.stringify(fresh))
    const details = await f.session.request("completionItem/resolve", current)
    assert.equal(details.error, undefined, JSON.stringify(details)); assert.match(details.result.detail, /result: number/)
    assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 1)
  })

test("legacy references after completion retain their original global certification and cache recovery",
  { timeout: 30_000 }, async t => {
    const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "1", ARKTS_MEMORY_BUDGET_MB: undefined,
      ARKTS_REFERENCES_STRATEGY: "legacy", ARKTS_REFERENCES_TRACE: "0", NODE_OPTIONS: `--require=${JSON.stringify(observer)}` })
    await initializeReadinessFixture(f)
    const uri = f.uri("Main.ets")
    f.session.openDocument({ uri, version: 1, text: f.sources["Main.ets"] + "\nresult" })
    const list = await f.session.request("textDocument/completion", { textDocument: { uri }, position: { line: 3, character: 3 } })
    assert.ok(list.result?.items.some(item => item.label === "result"), JSON.stringify(list))
    const params = { textDocument: { uri }, position: { line: 1, character: 25 }, context: { includeDeclaration: true } }
    const first = await f.session.request("textDocument/references", params)
    assert.equal(first.result?.length, 3, JSON.stringify(first))
    const status = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: false })
    assert.equal(status.result?.semanticState, "ready", "the unmigrated legacy route still needs its real global certificate")
    for (let i = 0; i < 2; i++) assert.deepEqual((await f.session.request("textDocument/references", params)).result, first.result)
    assert.ok(f.events().some(event => event.event === "references.cache.hit"))
    assert.equal(f.events().filter(event => event.event === "references.cache.store").at(-1)?.proofKind, "global-ready")
    assert.ok(read(f).filter(row => row.method === "references").every(row => row.queryProofPurpose === undefined))
  })

test("a warm full Program does not strand deferred-report references outside the qualified result cache",
  { timeout: 30_000 }, async t => {
    const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "1", ARKTS_MEMORY_BUDGET_MB: undefined,
      ARKTS_REFERENCES_RESIDENT_FAST_PATH: "1", ARKTS_REFERENCES_TRACE: "1", NODE_OPTIONS: `--require=${JSON.stringify(observer)}` })
    await initializeReadinessFixture(f)
    const uri = f.uri("Main.ets"), params = { textDocument: { uri }, position: { line: 1, character: 25 }, context: { includeDeclaration: true } }
    assert.equal((await f.session.request("textDocument/references", params)).result?.length, 3)
    f.session.openDocument({ uri, version: 1, text: f.sources["Main.ets"] + "\nresult" })
    const list = await f.session.request("textDocument/completion", { textDocument: { uri }, position: { line: 3, character: 3 } })
    assert.ok(list.result?.items.some(item => item.label === "result"), JSON.stringify(list))
    const status = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: false })
    assert.notEqual(status.result?.semanticState, "ready")
    const before = f.events().length, jobsBefore = read(f).length
    const first = await f.session.request("textDocument/references", params)
    const repeat = await f.session.request("textDocument/references", params)
    assert.equal(first.result?.length, 3, JSON.stringify(first))
    assert.deepEqual(repeat.result, first.result)
    assert.ok(f.events().slice(before).some(event => event.event === "references.cache.hit"), JSON.stringify({
      events: f.events().slice(before).filter(event => event.event.startsWith("references.cache.")), jobs: read(f).slice(jobsBefore),
    }))
    assert.equal(f.events().slice(before).find(event => event.event === "references.cache.store")?.proofKind, "query-qualified")
    assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 1)
  })

test("edited completion and ordinary details preserve exact answers without whole-project certification",
  { timeout: 30_000 }, async t => {
    const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
      ARKTS_REFERENCES_TRACE: "0", NODE_OPTIONS: `--require=${JSON.stringify(observer)}` })
    for (let i = 0; i < 64; i++) fs.writeFileSync(path.join(f.workspace, `Noise${i}.ts`), "export {}\n")
    await initializeReadinessFixture(f, 66)
    assert.equal(f.initialPreparation.semanticState, "ready")
    const uri = f.uri("Main.ets"), text = f.sources["Main.ets"] + "\nres"
    f.session.openDocument({ uri, version: 1, text: f.sources["Main.ets"] })
    f.session.changeDocument({ uri, version: 2, text })
    const completion = await f.session.request("textDocument/completion", {
      textDocument: { uri }, position: { line: 3, character: 3 } })
    assert.equal(completion.error, undefined, JSON.stringify(completion))
    assert.equal(completion.result.isIncomplete, false)
    const item = completion.result.items.find(item => item.label === "result")
    assert.ok(item, JSON.stringify(completion))
    const counts = read(f).filter(row => row.method === "complete")
    assert.ok(counts.length > 0, "the real Worker must execute the public request")
    assert.equal(counts.reduce((n, row) => n + (row.globalCertifications ?? 0), 0), 0,
      "a completion query must prove its inputs without regenerating the global readiness report")
    assert.equal(counts.reduce((n, row) => n + (row.diagnosticSources ?? 0), 0), 0)
    const details = await f.session.request("completionItem/resolve", item)
    assert.equal(details.error, undefined, JSON.stringify(details))
    assert.match(details.result.detail, /result: number/)
    assert.deepEqual(details.result.textEdit, item.textEdit)
    for (const row of read(f).filter(row => row.method === "resolveCompletion")) {
      assert.equal(row.globalCertifications ?? 0, 0)
      assert.equal(row.diagnosticSources ?? 0, 0)
      assert.equal(row.programObservations ?? 0, 0, "details must admit the observed Program without enumerating it again")
      assert.equal(row.queryInputAdmissions, 1, "the actual Program admission must still run")
      assert.equal(row.queryInputNormalizations, 1, "prepare and admission share one synchronous input projection")
      assert.ok(row.finalProofs > 0, "ordinary details must retain the independent Program input final fence")
    }
    const restored = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: true })
    assert.equal(restored.result?.semanticState, "ready", JSON.stringify(restored))
    assert.equal(restored.result.coverage.projectSources, 66)

  })

test("ordinary details retain a fresh final Program input observation after query admission",
  { timeout: 30_000 }, async t => {
    const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
      ARKTS_REFERENCES_TRACE: "0", NODE_OPTIONS: `--require=${JSON.stringify(observer)}` })
    await initializeReadinessFixture(f)
    const uri = f.uri("Main.ets")
    f.session.openDocument({ uri, version: 1, text: f.sources["Main.ets"] + "\nres" })
    const list = await f.session.request("textDocument/completion", {
      textDocument: { uri }, position: { line: 3, character: 3 } })
    const item = list.result?.items.find(item => item.label === "result")
    assert.ok(item, JSON.stringify(list))
    fs.writeFileSync(path.join(f.directory, "arm-completion-input.json"), JSON.stringify({
      method: "final", file: path.join(f.workspace, "Unopened.ets"),
      text: 'export function neverQueried(): string { return "final-change" }\n',
    }))
    const response = await f.session.request("completionItem/resolve", item)
    assert.equal(response.error?.code, -32803, JSON.stringify(response))
    assert.equal(response.result, undefined)
    const row = read(f).filter(row => row.method === "resolveCompletion").at(-1)
    assert.equal(row.mutations, 1, "the real dependency changed inside final, after query admission")
    assert.ok(row.finalProofs > 0)
  })

test("completion input success does not promote a changed root to READY and explicit preparation still recovers",
  { timeout: 30_000 }, async t => {
    // Existing finite parent diagnostic hold isolates the report consumer; no product deadline changes.
    const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
      ARKTS_REFERENCES_TRACE: "0", ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000" })
    await initializeReadinessFixture(f)
    const uri = f.uri("Main.ets")
    f.session.openDocument({ uri, version: 1, text: f.sources["Main.ets"] })
    f.session.changeDocument({ uri, version: 2, text: f.sources["Main.ets"] + "\nres" })
    const list = await f.session.request("textDocument/completion", {
      textDocument: { uri }, position: { line: 3, character: 3 } })
    assert.ok(list.result?.items.some(item => item.label === "result"), JSON.stringify(list))
    const current = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: false })
    assert.equal(current.error, undefined, JSON.stringify(current))
    assert.notEqual(current.result.semanticState, "ready")
    assert.equal(current.result.inputIdentity, null)
    const prepared = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: true })
    assert.equal(prepared.result?.semanticState, "ready", JSON.stringify(prepared))
    const definition = await f.session.request("textDocument/definition", {
      textDocument: { uri }, position: { line: 1, character: 25 } })
    assert.equal(definition.result?.[0]?.uri, f.uri("Unopened.ets"), JSON.stringify(definition))
  })

test("completion input admission rejects a dependency changed after details and recovers in the same session",
  { timeout: 30_000 }, async t => {
    const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
      ARKTS_REFERENCES_TRACE: "0", NODE_OPTIONS: `--require=${JSON.stringify(observer)}` })
    await initializeReadinessFixture(f)
    const uri = f.uri("Main.ets"), text = f.sources["Main.ets"] + "\nres"
    f.session.openDocument({ uri, version: 1, text })
    const complete = () => f.session.request("textDocument/completion", {
      textDocument: { uri }, position: { line: 3, character: 3 } })
    const first = await complete()
    const item = first.result?.items.find(item => item.label === "result")
    assert.ok(item, JSON.stringify(first))
    fs.writeFileSync(path.join(f.directory, "arm-completion-input.json"), JSON.stringify({
      method: "resolveCompletion", file: path.join(f.workspace, "Unopened.ets"),
      text: 'export function neverQueried(): string { return "changed" }\n',
    }))
    const stale = await f.session.request("completionItem/resolve", item)
    assert.equal(stale.error?.code, -32803, JSON.stringify(stale))
    assert.equal(stale.result, undefined)
    assert.equal(read(f).filter(row => row.mutations === 1).length, 1)
    const fresh = await complete()
    assert.equal(fresh.error, undefined, JSON.stringify(fresh))
    const current = fresh.result.items.find(item => item.label === "result")
    assert.ok(current, JSON.stringify(fresh))
    const details = await f.session.request("completionItem/resolve", current)
    assert.equal(details.error, undefined, JSON.stringify(details))
    assert.match(details.result.detail, /result: string/)
    const definition = await f.session.request("textDocument/definition", {
      textDocument: { uri }, position: { line: 1, character: 25 } })
    assert.equal(definition.error, undefined, JSON.stringify(definition))
    assert.equal(definition.result[0]?.uri, f.uri("Unopened.ets"))
    assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 1)
  })

test("cancelling details inside the input final fence does not poison the next job on the same Worker",
  { timeout: 30_000 }, async t => {
    const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
      ARKTS_REFERENCES_TRACE: "0", NODE_OPTIONS: `--require=${JSON.stringify(observer)}` })
    await initializeReadinessFixture(f)
    const uri = f.uri("Main.ets")
    f.session.openDocument({ uri, version: 1, text: f.sources["Main.ets"] + "\nres" })
    const list = await f.session.request("textDocument/completion", {
      textDocument: { uri }, position: { line: 3, character: 3 } })
    const item = list.result?.items.find(item => item.label === "result")
    assert.ok(item, JSON.stringify(list))
    fs.writeFileSync(path.join(f.directory, "hold-completion-final"), "hold one original final")
    const id = f.session.nextRequestId
    const pending = f.session.request("completionItem/resolve", item)
    const deadline = performance.now() + 2000
    while (!fs.existsSync(path.join(f.directory, "completion-final-entered"))) {
      assert.ok(performance.now() < deadline, "the real request must reach final input validation")
      await new Promise(resolve => setTimeout(resolve, 5))
    }
    f.session.transport.send({ jsonrpc: "2.0", method: "$/cancelRequest", params: { id } })
    fs.writeFileSync(path.join(f.directory, "release-completion-final"), "resume original validation")
    const cancelled = await pending
    assert.equal(cancelled.error?.code, -32800, JSON.stringify(cancelled))
    const next = await f.session.request("completionItem/resolve", item)
    assert.equal(next.error, undefined, JSON.stringify(next))
    assert.match(next.result.detail, /result: number/)
    assert.equal(read(f).filter(row => row.finalHolds === 1).length, 1)
    assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 1)
  })

test("completion admission retains complete references after edit and undo without explicit re-preparation",
  { timeout: 30_000 }, async t => {
    const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
      ARKTS_REFERENCES_TRACE: "0" })
    await initializeReadinessFixture(f)
    const uri = f.uri("Main.ets"), original = f.sources["Main.ets"]
    f.session.openDocument({ uri, version: 1, text: original })
    const location = (uri, line, start, end) => ({ uri, range: {
      start: { line, character: start }, end: { line, character: end } } })
    const base = [location(f.uri("Unopened.ets"), 0, 16, 28), location(uri, 0, 9, 21), location(uri, 1, 22, 34)]
    const ordered = rows => [...rows].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
    for (const [index, extra] of ["\nconst picked = neverQueried()", ""].entries()) {
      const text = original + extra + "\nres"
      f.session.changeDocument({ uri, version: index + 2, text })
      const list = await f.session.request("textDocument/completion", {
        textDocument: { uri }, position: positionAt(text, text.length) })
      const item = list.result?.items.find(item => item.label === "result")
      assert.ok(item, JSON.stringify(list))
      const details = await f.session.request("completionItem/resolve", item)
      assert.match(details.result?.detail ?? "", /result: number/)
      const references = await f.session.request("textDocument/references", {
        textDocument: { uri }, position: { line: 1, character: 25 }, context: { includeDeclaration: true } })
      assert.equal(references.error, undefined, JSON.stringify(references))
      const offset = text.lastIndexOf("neverQueried")
      const expected = extra ? [...base, { uri, range: {
        start: positionAt(text, offset), end: positionAt(text, offset + "neverQueried".length) } }] : base
      assert.deepEqual(ordered(references.result), ordered(expected))
    }
    assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 1)
  })

for (const valid of [false, true]) test(`the first complete references after completion preserves input and cache qualification (valid=${valid})`,
  { timeout: 30_000 }, async t => {
    const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
      ARKTS_REFERENCES_TRACE: "1", NODE_OPTIONS: `--require=${JSON.stringify(observer)}` })
    for (let i = 0; i < 64; i++) fs.writeFileSync(path.join(f.workspace, `Noise${i}.ts`), "export {}\n")
    await initializeReadinessFixture(f, 66)
    const uri = f.uri("Main.ets")
    f.session.openDocument({ uri, version: 1, text: f.sources["Main.ets"] + (valid ? "\nresult" : "\nres") })
    const list = await f.session.request("textDocument/completion", {
      textDocument: { uri }, position: { line: 3, character: 3 } })
    assert.ok(list.result?.items.some(item => item.label === "result"), JSON.stringify(list))
    const result = await f.session.request("textDocument/references", {
      textDocument: { uri }, position: { line: 1, character: 25 }, context: { includeDeclaration: true } })
    assert.equal(result.error, undefined, JSON.stringify(result))
    assert.equal(result.result.length, 3)
    const captures = read(f).filter(row => row.method === "semanticReadiness" && row.captureSourceInputs)
    assert.ok(captures.length > 0, "the real parent cache admission must capture the source namespace")
    assert.equal(captures.reduce((n, row) => n + (row.namespaceSourceOpens ?? 0), 0), 0,
      "query-proven input bytes must not become raw whole-project rereads when global certification is deferred")
    const scoped = captures.filter(row => row.namespaceScopes > 0)
    assert.ok(scoped.length > 0, "the deferred report must consume an actual observed Program namespace")
    for (const row of scoped) {
      assert.equal(row.namespaceNormalizations, row.namespaceScopes, "normalize each synchronous original scope only once")
      assert.equal(row.namespaceAdmissions, row.namespaceScopes * 2, "both actual input admissions must still execute")
    }
    assert.equal(read(f).filter(row => row.method === "references")
      .reduce((n, row) => n + (row.globalCertifications ?? 0), 0), 0,
      "an observed current query Program must not require a global report merely to avoid root re-preparation")
    const referenceJobs = read(f).filter(row => row.method === "references").length
    const repeated = await f.session.request("textDocument/references", {
      textDocument: { uri }, position: { line: 1, character: 25 }, context: { includeDeclaration: true } })
    assert.deepEqual(repeated.result, result.result, JSON.stringify(repeated))
    const hit = f.events().some(event => event.event === "references.cache.hit")
    if (valid) {
      assert.ok(hit, JSON.stringify(f.events().filter(event => event.event.startsWith("references.cache.") || event.event === "references.proof.refused")))
      assert.ok(read(f).some(row => row.method === "references" && row.queryProofPurpose === "query-cache"))
      assert.equal(read(f).filter(row => row.method === "references").length, referenceJobs,
        "fresh namespace admission may reuse the result without another reference search")
    } else {
      assert.equal(hit, false, "unfinished res must not gain a complete query proof")
      assert.ok(f.events().some(event => event.event === "references.cache.ineligible" && event.reason === "query-coverage-unproven"))
    }
    const status = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: false })
    assert.notEqual(status.result?.semanticState, "ready", "input reuse must not publish global READY")
    const restored = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: true })
    assert.equal(restored.result?.semanticState, "ready", JSON.stringify(restored))
    assert.equal(restored.result.coverage.projectSources, 66)
    if (valid) {
      const before = read(f).length, eventsBefore = f.events().length
      const ordinary = await f.session.request("textDocument/references", {
        textDocument: { uri }, position: { line: 1, character: 25 }, context: { includeDeclaration: false } })
      assert.equal(ordinary.result?.length, 2, JSON.stringify(ordinary))
      const jobs = read(f).slice(before).filter(row => row.method === "references")
      assert.ok(jobs.length > 0)
      assert.ok(jobs.every(row => row.queryProofPurpose === undefined), "a later job must not inherit the previous cache purpose")
      assert.ok(f.events().slice(eventsBefore).some(event => event.event === "references.proof.refused" && event.reason === "sdk-environment-unqualified"))
      assert.equal(f.events().filter(event => event.event === "references.cache.store").at(-1)?.proofKind, "global-ready")
    }
  })

test("a cached reference answer after completion rejects silent input drift and the next query recovers",
  { timeout: 30_000 }, async t => {
    const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
      ARKTS_REFERENCES_TRACE: "0", NODE_OPTIONS: `--require=${JSON.stringify(observer)}` })
    await initializeReadinessFixture(f)
    const uri = f.uri("Main.ets"), params = { textDocument: { uri }, position: { line: 3, character: 3 } }
    f.session.openDocument({ uri, version: 1, text: f.sources["Main.ets"] + "\nresult" })
    assert.ok((await f.session.request("textDocument/completion", params)).result?.items.some(item => item.label === "result"))
    const references = { textDocument: { uri }, position: { line: 1, character: 25 }, context: { includeDeclaration: true } }
    const first = await f.session.request("textDocument/references", references)
    const repeated = await f.session.request("textDocument/references", references)
    assert.equal(first.result?.length, 3, JSON.stringify(first))
    assert.deepEqual(repeated.result, first.result)
    assert.equal(f.events().filter(event => event.event === "references.cache.hit").length, 1)
    fs.writeFileSync(path.join(f.directory, "arm-completion-input.json"), JSON.stringify({
      method: "namespace-admit", file: path.join(f.workspace, "Unopened.ets"),
      text: 'export function neverQueried(): string { return "changed" }\n',
    }))
    const stale = await f.session.request("textDocument/references", references)
    assert.equal(stale.error?.code, -32803, JSON.stringify(stale))
    assert.equal(stale.result, undefined)
    assert.equal(f.events().filter(event => event.event === "references.cache.hit").length, 1)
    assert.equal(read(f).filter(row => row.mutations === 1).length, 1)
    const next = await f.session.request("textDocument/completion", params)
    const item = next.result?.items.find(item => item.label === "result")
    assert.ok(item, JSON.stringify(next))
    assert.match((await f.session.request("completionItem/resolve", item)).result?.detail ?? "", /result: string/)
    const fresh = await f.session.request("textDocument/references", references)
    assert.equal(fresh.result?.length, 3, JSON.stringify(fresh))
    assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 1)
  })

test("an ordinary READY reference query keeps legacy cache admission without an extra qualification pass",
  { timeout: 30_000 }, async t => {
    const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
      ARKTS_REFERENCES_TRACE: "1", NODE_OPTIONS: `--require=${JSON.stringify(observer)}` })
    await initializeReadinessFixture(f)
    const params = { textDocument: { uri: f.uri("Main.ets") }, position: { line: 1, character: 25 }, context: { includeDeclaration: true } }
    const first = await f.session.request("textDocument/references", params)
    assert.equal(first.result?.length, 3, JSON.stringify(first))
    assert.deepEqual((await f.session.request("textDocument/references", params)).result, first.result)
    assert.equal(f.events().find(event => event.event === "references.cache.store")?.proofKind, "global-ready")
    assert.equal(f.events().filter(event => event.event === "references.cache.hit").length, 1)
    assert.ok(f.events().some(event => event.event === "references.proof.refused" && event.reason === "sdk-environment-unqualified"),
      "the original READY route must retain its early proof refusal before all-Program diagnostics")
    assert.ok(read(f).filter(row => row.method === "references").every(row => row.queryProofPurpose === undefined))
  })

test("namespace byte lending rejects drift after structural eligibility rather than rebasing the old request",
  { timeout: 30_000 }, async t => {
    const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
      ARKTS_REFERENCES_TRACE: "0", NODE_OPTIONS: `--require=${JSON.stringify(observer)}` })
    await initializeReadinessFixture(f)
    const uri = f.uri("Main.ets"), params = { textDocument: { uri }, position: { line: 3, character: 3 } }
    f.session.openDocument({ uri, version: 1, text: f.sources["Main.ets"] + "\nres" })
    const list = await f.session.request("textDocument/completion", params)
    assert.ok(list.result?.items.some(item => item.label === "result"), JSON.stringify(list))
    fs.writeFileSync(path.join(f.directory, "arm-completion-input.json"), JSON.stringify({
      method: "namespace-admit", file: path.join(f.workspace, "Unopened.ets"),
      text: 'export function neverQueried(): string { return "namespace-change" }\n',
    }))
    const references = { textDocument: { uri }, position: { line: 1, character: 25 }, context: { includeDeclaration: true } }
    const stale = await f.session.request("textDocument/references", references)
    assert.equal(stale.error?.code, -32803, JSON.stringify(stale))
    assert.equal(stale.result, undefined)
    assert.equal(read(f).filter(row => row.mutations === 1).length, 1)
    const next = await f.session.request("textDocument/completion", params)
    const item = next.result?.items.find(item => item.label === "result")
    assert.ok(item, JSON.stringify(next))
    const details = await f.session.request("completionItem/resolve", item)
    assert.match(details.result?.detail ?? "", /result: string/)
    const fresh = await f.session.request("textDocument/references", references)
    assert.equal(fresh.result?.length, 3, JSON.stringify(fresh))
    assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 1)
  })
