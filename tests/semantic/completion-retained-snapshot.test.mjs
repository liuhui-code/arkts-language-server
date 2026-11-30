import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { createReadinessFixture, initializeReadinessFixture } from "../support/semantic-readiness-lsp.mjs"
import { positionAt } from "../support/resident-interactive-lsp.mjs"

const observer = path.resolve("tests/fixtures/completion-input-admission.cjs")
const records = f => fs.readFileSync(path.join(f.directory, "completion-admission.jsonl"), "utf8")
  .trim().split("\n").map(JSON.parse)
const ordered = locations => [...locations].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))

for (const [boundary, count, text] of [
  ["file count", 2046, "export {}\n"],
  ["total bytes", 4, `/*${"x".repeat(1280 * 1024)}*/\nexport {}\n`],
]) test(`edited completion reuses original identities beyond the strong snapshot ${boundary} window without losing final checks`,
  { timeout: 30_000 }, async t => {
    const f = createReadinessFixture(t, {
      ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
      ARKTS_REFERENCES_RESIDENT_FAST_PATH: undefined, ARKTS_REFERENCES_TRACE: "0",
      NODE_OPTIONS: `--require=${JSON.stringify(observer)}`,
    })
    const directory = path.join(f.workspace, "noise")
    fs.mkdirSync(directory)
    // Fill the bounded raw-document delivery before the large lazy sources;
    // otherwise a small project keeps them as ordinary resident scripts.
    const padding = boundary === "total bytes" ? 256 : 0
    for (let i = 0; i < padding; i++) fs.writeFileSync(path.join(f.workspace, `Ahead${i}.ts`), "export {}\n")
    for (let i = 0; i < count; i++) fs.writeFileSync(path.join(directory, `Noise${i}.ts`), text)
    await initializeReadinessFixture(f, count + padding + 2)
    const uri = f.uri("Main.ets"), original = f.sources["Main.ets"]
    f.session.openDocument({ uri, version: 1, text: original })
    const definition = await f.session.request("textDocument/definition", {
      textDocument: { uri }, position: { line: 1, character: 25 } })
    assert.equal(definition.result?.[0]?.uri, f.uri("Unopened.ets"), JSON.stringify(definition))
    const before = records(f).length
    f.session.changeDocument({ uri, version: 2, text: original + "\nresult" })
    const list = await f.session.request("textDocument/completion", {
      textDocument: { uri }, position: { line: 3, character: 6 } })
    const item = list.result?.items.find(item => item.label === "result")
    assert.ok(item, JSON.stringify(list)); assert.equal(list.result.isIncomplete, false)
    const job = records(f).slice(before).find(row => row.method === "complete")
    assert.ok(job?.compilerSnapshotHits > 0, "really consume snapshots kept by the compiler after strong eviction")
    if (boundary === "total bytes") {
      assert.equal(job.snapshotCacheState.maxBytes, 8 * 1024 * 1024)
      assert.ok(job.snapshotCacheState.files < job.snapshotCacheState.maxFiles,
        "byte eviction happens below the file-count bound")
    }
    assert.ok(job.finalSourceLeafObservations >= count, JSON.stringify(job))
    const details = await f.session.request("completionItem/resolve", item)
    assert.equal(details.error, undefined, JSON.stringify(details)); assert.match(details.result.detail, /result: number/)
    const references = await f.session.request("textDocument/references", {
      textDocument: { uri }, position: { line: 1, character: 25 }, context: { includeDeclaration: true } })
    const location = (uri, line, start, end) => ({ uri, range: {
      start: { line, character: start }, end: { line, character: end } } })
    assert.deepEqual(ordered(references.result), ordered([
      location(f.uri("Unopened.ets"), 0, 16, 28), location(uri, 0, 9, 21), location(uri, 1, 22, 34),
    ]))
    assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 1)
    assert.equal(job.sourceIdentityParses ?? 0, 0,
      "unchanged compiler-retained source identities must not be decoded again for the edited list")
    assert.equal(job.programObservations, 1,
      "the edited list must produce its required Program inputs once before handing them to resident reuse")
    assert.ok(job.tokenAdmissionChecks >= count, "retain actual catalog-revision token admission")
    assert.equal(job.tokenPathResolutions ?? 0, 0,
      "an exact issued catalog path must not be resolved again on every Host token lookup")
  })

test("struct this completion retains its declared members through the public compiler path", async t => {
  const f = createReadinessFixture(t, { ARKTS_MEMORY_BUDGET_MB: undefined, ARKTS_REFERENCES_TRACE: "0" })
  await initializeReadinessFixture(f)
  const text = "struct Page {\n  count: number = 1\n  next() {}\n  probe() { this. }\n}\n"
  const uri = f.uri("Main.ets")
  f.session.openDocument({ uri, version: 1, text })
  const result = await f.session.request("textDocument/completion", {
    textDocument: { uri }, position: positionAt(text, text.indexOf("this.") + 5),
  })
  assert.equal(result.error, undefined, JSON.stringify(result))
  for (const label of ["count", "next", "probe"]) {
    assert.equal(result.result.items.filter(item => item.label === label).length, 1, JSON.stringify(result))
  }
})

test("a compiler-retained snapshot rejects same-size restored-mtime drift at its final leaf and recovers",
  { timeout: 30_000 }, async t => {
    const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
      ARKTS_REFERENCES_RESIDENT_FAST_PATH: undefined, ARKTS_REFERENCES_TRACE: "0",
      NODE_OPTIONS: `--require=${JSON.stringify(observer)}` })
    const directory = path.join(f.workspace, "noise"); fs.mkdirSync(directory)
    for (let i = 0; i < 2046; i++) {
      const file = path.join(directory, `Noise${i}.ts`)
      fs.writeFileSync(file, "export {}\n"); fs.utimesSync(file, 1_600_000_000, 1_600_000_000)
    }
    await initializeReadinessFixture(f, 2048)
    const uri = f.uri("Main.ets"), base = f.sources["Main.ets"] + "\nresult"
    const complete = () => f.session.request("textDocument/completion", {
      textDocument: { uri }, position: { line: 3, character: 6 } })
    f.session.openDocument({ uri, version: 1, text: base })
    assert.ok((await complete()).result?.items.some(item => item.label === "result"))
    const target = records(f).filter(row => row.method === "complete").at(-1)?.firstRetainedSource
    assert.ok(target, "inject into the actually exercised compiler-retained snapshot, not a strong-cache file")
    const original = fs.statSync(target)
    fs.writeFileSync(path.join(f.directory, "arm-completion-input.json"), JSON.stringify({
      method: "snapshot-final", file: target, text: "export{} \n", preserveMtime: true,
    }))
    f.session.changeDocument({ uri, version: 2, text: base + "\nconst another = result" })
    const stale = await complete()
    assert.equal(stale.error?.code, -32803, JSON.stringify(stale)); assert.equal(stale.result, undefined)
    const after = fs.statSync(target)
    assert.equal(after.ino, original.ino); assert.equal(after.size, original.size)
    assert.equal(after.mtimeMs, original.mtimeMs); assert.notEqual(after.ctimeMs, original.ctimeMs)
    const mutation = records(f).find(row => row.mutatedRetainedSource === target)
    assert.equal(mutation?.mutations, 1)
    const fresh = await complete()
    assert.equal(fresh.error, undefined, JSON.stringify(fresh))
    const item = fresh.result.items.find(item => item.label === "result"); assert.ok(item)
    assert.match((await f.session.request("completionItem/resolve", item)).result?.detail ?? "", /result: number/)
    assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 1)
  })
