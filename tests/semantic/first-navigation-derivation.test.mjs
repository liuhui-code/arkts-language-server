import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { committedInputFixture } from "../support/committed-input-query-fixture.mjs"

test("initialization derives stable-group influence once; the first public method query reuses it", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, {
    physicalTemp: true,
    ARKTS_TEST_DEFER_OPEN_PREPARATION: "1",
    NODE_OPTIONS: ["deferred-group-preparation.cjs", "first-navigation-derivation.cjs"]
      .map(name => "--require=" + JSON.stringify(path.resolve("tests/fixtures", name))).join(" "),
  })
  const rows = () => fs.readFileSync(path.join(x.f.directory, "navigation-derivation.jsonl"), "utf8")
    .trim().split("\n").map(JSON.parse)
  assert.deepEqual((await x.define()).result, x.expected)
  assert.deepEqual((await x.define()).result, x.expected)
  const observed = rows()
  t.diagnostic(JSON.stringify(observed))
  assert.ok(observed.filter(row => row.method === "semanticReadiness").some(row => row.globals > 0),
    "the already-running initialization must own stable influence derivation")
  assert.equal(observed.filter(row => row.method === "prepareDocument" || row.method === "define")
    .reduce((sum, row) => sum + row.globals, 0), 0,
  "opening and querying an unchanged group must not defer its first global traversal to the user")
  assert.equal(observed.filter(row => row.method === "prepareDocument" || row.method === "define")
    .reduce((sum, row) => sum + row.bindingScans, 0), 0,
  "a byte-identical authority transition must not rediscover stale sources across the whole graph")
  assert.equal(observed.filter(row => row.method === "prepareDocument")
    .reduce((sum, row) => sum + row.memberNormalizations, 0), 0,
  "the cold group must reuse initialized immutable membership metadata")
  assert.equal(observed.filter(row => row.method === "prepareDocument")
    .reduce((sum, row) => sum + row.sdkOpens, 0), 0,
  "SDK-partial initialization already loaded the same SDK bytes; a cold group must reuse their guarded snapshot")
})

test("opening identical importing source reuses the closed graph instead of rechecking every source", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, {
    physicalTemp: true,
    mainText: 'import "./Box"; export class C { private parse(x:number){return x} run(){return this.parse(1)} }\n',
    ARKTS_TEST_DEFER_OPEN_PREPARATION: "1",
    NODE_OPTIONS: ["deferred-group-preparation.cjs", "first-navigation-derivation.cjs"]
      .map(name => "--require=" + JSON.stringify(path.resolve("tests/fixtures", name))).join(" "),
  })
  assert.ok(x.main.startsWith("import"))
  assert.deepEqual((await x.define()).result, x.expected)
  const rows = fs.readFileSync(path.join(x.f.directory, "navigation-derivation.jsonl"), "utf8").trim().split("\n").map(JSON.parse)
  t.diagnostic(JSON.stringify(rows))
  assert.equal(rows.filter(row => row.method === "prepareDocument").reduce((sum, row) => sum + row.bindingScans, 0), 0)
})

test("first navigation beyond the bounded raw-source delivery retains initialized graph inputs", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, {
    physicalTemp: true,
    mainFile: "ZLast.ets", expectedIndexedFiles: 404,
    mainText: 'import "./Box"; export class C { private parse(x:number){return x} run(){return this.parse(1)} }\n',
    setup({ sourceRoot }) { for (let i = 96; i < 400; i++) fs.writeFileSync(path.join(sourceRoot, `Unused${i}.ts`), 'import "./Box"; export {}\n') },
    ARKTS_TEST_DEFER_OPEN_PREPARATION: "1",
    NODE_OPTIONS: ["deferred-group-preparation.cjs", "first-navigation-derivation.cjs"]
      .map(name => "--require=" + JSON.stringify(path.resolve("tests/fixtures", name))).join(" "),
  })
  assert.deepEqual((await x.define()).result, x.expected)
  const rows = fs.readFileSync(path.join(x.f.directory, "navigation-derivation.jsonl"), "utf8").trim().split("\n").map(JSON.parse)
  t.diagnostic(JSON.stringify(rows))
  assert.equal(rows.filter(row => row.method === "prepareDocument").reduce((sum, row) => sum + row.bindingScans, 0), 0)
})

test("a strict project reconciliation lends its unchanged closed graph to the next committed query", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, {
    physicalTemp: true,
    mainText: 'import "./Box"; export class C { private parse(x:number){return x} run(){return this.parse(1)} }\n',
    ARKTS_TEST_DEFER_OPEN_PREPARATION: "1",
    NODE_OPTIONS: ["deferred-group-preparation.cjs", "first-navigation-derivation.cjs"]
      .map(name => "--require=" + JSON.stringify(path.resolve("tests/fixtures", name))).join(" "),
  })
  const reconciled = await x.f.session.request("arkts/semanticReadiness", { rootUri: x.f.rootUri, prepare: true })
  assert.equal(reconciled.error, undefined, JSON.stringify(reconciled))
  assert.deepEqual((await x.define()).result, x.expected)
  const rows = fs.readFileSync(path.join(x.f.directory, "navigation-derivation.jsonl"), "utf8").trim().split("\n").map(JSON.parse)
  t.diagnostic(JSON.stringify(rows))
  assert.equal(rows.filter(row => row.method === "prepareDocument").reduce((sum, row) => sum + row.bindingScans, 0), 0)
})

for (const consistency of [undefined, "strict-disk"])
test(`changed bytes never borrow an initialized graph solely because syntax roles match (${consistency ?? "snapshot"})`, { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, {
    physicalTemp: true,
    mainText: 'import "./Box"; export class C { private parse(x:number){return x} run(){return this.parse(1)} }\n',
    ARKTS_QUERY_INPUT_CONSISTENCY: consistency, ARKTS_TEST_DEFER_OPEN_PREPARATION: "1",
    NODE_OPTIONS: ["deferred-group-preparation.cjs", "first-navigation-derivation.cjs"]
      .map(name => "--require=" + JSON.stringify(path.resolve("tests/fixtures", name))).join(" "),
  })
  x.f.session.changeDocument({ uri: x.uri, version: 2, text: "\n" + x.main })
  const response = await preparedNavigation(x.f.session, "textDocument/definition", { ...x.params,
    position: { ...x.params.position, line: 1 } })
  assert.equal(response.error, undefined, JSON.stringify(response))
  assert.deepEqual(response.result, x.expected.map(item => ({ ...item, range: {
    start: { ...item.range.start, line: 1 }, end: { ...item.range.end, line: 1 },
  } })))
  const rows = fs.readFileSync(path.join(x.f.directory, "navigation-derivation.jsonl"), "utf8").trim().split("\n").map(JSON.parse)
  assert.ok(rows.filter(row => row.method === "prepareDocument").some(row => row.bindingScans > 0),
    "changed source bytes retain actual graph validation even with identical dependencies")
})
