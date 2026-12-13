import assert from "node:assert/strict"
import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { createSdkPartialScopeFixture } from "../support/sdk-partial-scope-lsp.mjs"
import { initializeReadinessFixture } from "../support/semantic-readiness-lsp.mjs"
import { positionAt } from "../support/resident-interactive-lsp.mjs"

test("default committed input queries reuse the semantic model without whole-project disk revalidation", { timeout: 30000 }, async t => {
  const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
    ARKTS_QUERY_INPUT_CONSISTENCY: undefined,
    ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000",
    NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/scope-derived-source-counter.cjs"))}`,
  })
  const main = "export class C { private parse(x:number){return x} run(){return this.parse(1)} }\n"
  fs.writeFileSync(path.join(sourceRoot, "Main.ets"), main)
  for (let i = 0; i < 96; i++) fs.writeFileSync(path.join(sourceRoot, `Unused${i}.ts`),
    `import "./Box"\nimport "./Unused${(i + 1) % 96}"\nexport const value${i} = ${i}\n`)
  await initializeReadinessFixture(f, 100)
  const uri = f.uri(`${folder}/Main.ets`)
  f.session.openDocument({ uri, version: 1, text: main })
  for (let i = 0; i < 3; i++) {
    const result = await preparedNavigation(f.session, "textDocument/definition", { textDocument: { uri },
      position: positionAt(main, main.lastIndexOf("parse") + 1) })
    assert.equal(result.error, undefined, JSON.stringify(result))
    assert.deepEqual(result.result, [{ uri, range: {
      start: positionAt(main, main.indexOf("parse")), end: positionAt(main, main.indexOf("parse") + 5),
    } }])
  }
  assert.equal((await f.session.close()).exit.code, 0)
  const rows = fs.readFileSync(path.join(f.directory, "scope-derived-source.jsonl"), "utf8")
    .trim().split("\n").map(JSON.parse).filter(row => row.method === "define")
  assert.equal(rows.length, 3)
  t.diagnostic(JSON.stringify(rows))
  for (const row of rows) assert.equal(Object.values(row.phases).reduce((n, phase) => n + phase.leaves, 0), 0,
    "initial and edited preparation must register committed membership before deriving graph facts")
  const hot = rows.at(-1)
  assert.equal(Object.values(hot.phases).reduce((n, phase) => n + phase.nativeLeaves, 0), 0,
    "a committed model must not re-observe 96 unrelated disk members for each hot request")
  assert.equal(hot.phases.final?.leaves ?? 0, 0, "closed graph facts belong to the same committed input version")
  assert.equal(f.events().filter(row => row.event === "semantic.worker.started").length, 1)
})

for (const ready of [false, true]) test(`a delivered source change updates the committed model before the next definition (ready=${ready})`, { timeout: 30000 }, async t => {
  const { committedInputFixture, addAugmentation, orderedLocations } = await import("../support/committed-input-query-fixture.mjs")
  const x = await committedInputFixture(t, { ready })
  assert.equal(x.f.initialPreparation.semanticState, ready ? "ready" : "partial")
  assert.deepEqual((await x.define()).result, x.expected)
  const edit = addAugmentation(x)
  x.f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
    params: { changes: [{ uri: edit.uri, type: 2 }] } })
  const response = await x.define()
  assert.equal(response.error, undefined, JSON.stringify(response))
  assert.deepEqual(orderedLocations(response.result), orderedLocations([...x.expected, edit.location]))
  assert.deepEqual((await x.f.session.close()).exit, { code: 0, signal: null })
})

test("explicit preparation resynchronizes an unnotified augmentation without certifying the old model as current disk", { timeout: 30000 }, async t => {
  const { committedInputFixture, addAugmentation, orderedLocations } = await import("../support/committed-input-query-fixture.mjs")
  const x = await committedInputFixture(t)
  for (let i = 0; i < 2; i++) assert.deepEqual((await x.define()).result, x.expected)
  const edit = addAugmentation(x)
  const beforeSync = await x.define()
  assert.equal(beforeSync.error, undefined, JSON.stringify(beforeSync))
  assert.deepEqual(beforeSync.result, x.expected, "this request reads the committed model, not an unreported disk epoch")
  const prepared = await x.f.session.request("arkts/semanticReadiness", { rootUri: x.f.rootUri, prepare: true })
  assert.equal(prepared.error, undefined, JSON.stringify(prepared))
  const current = await x.define()
  assert.equal(current.error, undefined, JSON.stringify(current))
  assert.deepEqual(orderedLocations(current.result), orderedLocations([...x.expected, edit.location]))
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
  assert.equal((await x.f.session.close()).exit.code, 0)
})

test("default input versions follow edit, undo, save and close/reopen authority transitions", { timeout: 30000 }, async t => {
  const { committedInputFixture } = await import("../support/committed-input-query-fixture.mjs")
  const x = await committedInputFixture(t)
  assert.deepEqual((await x.define()).result, x.expected)
  async function check(text) {
    const result = await preparedNavigation(x.f.session, "textDocument/definition", { textDocument: { uri: x.uri },
      position: positionAt(text, text.lastIndexOf("parse") + 1) })
    assert.equal(result.error, undefined, JSON.stringify(result))
    assert.deepEqual(result.result, [{ uri: x.uri, range: {
      start: positionAt(text, text.indexOf("parse")), end: positionAt(text, text.indexOf("parse") + 5) } }])
  }
  const edited = "\n\n" + x.main
  x.f.session.changeDocument({ uri: x.uri, version: 2, text: edited })
  await check(edited)
  x.f.session.changeDocument({ uri: x.uri, version: 3, text: x.main })
  await check(x.main)
  x.f.session.changeDocument({ uri: x.uri, version: 4, text: edited })
  fs.writeFileSync(path.join(x.sourceRoot, "Main.ets"), edited)
  x.f.session.transport.send({ jsonrpc: "2.0", method: "textDocument/didSave", params: { textDocument: { uri: x.uri } } })
  await check(edited)
  x.f.session.transport.send({ jsonrpc: "2.0", method: "textDocument/didClose", params: { textDocument: { uri: x.uri } } })
  await check(edited)
  x.f.session.openDocument({ uri: x.uri, version: 5, text: edited })
  await check(edited)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
  assert.equal((await x.f.session.close()).exit.code, 0)
})

test("default input versions recover file moves and restoration with exact dependency definitions", { timeout: 30000 }, async t => {
  const { committedInputFixture } = await import("../support/committed-input-query-fixture.mjs")
  const x = await committedInputFixture(t)
  const box = path.join(x.sourceRoot, "Box.ets"), moved = path.join(x.sourceRoot, "Moved.ets")
  const boxUri = x.f.uri(`${x.folder}/Box.ets`), movedUri = x.f.uri(`${x.folder}/Moved.ets`)
  const helper = "export class Box {}\nexport function helper(){return 1}\n"
  fs.writeFileSync(box, helper)
  x.f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
    params: { changes: [{ uri: boxUri, type: 2 }] } })
  for (const [version, target] of [[2, "Box"], [3, "Moved"], [4, "Box"]]) {
    if (version > 2) {
      fs.renameSync(target === "Moved" ? box : moved, target === "Moved" ? moved : box)
      x.f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles", params: {
        changes: [{ uri: target === "Moved" ? boxUri : movedUri, type: 3 },
          { uri: target === "Moved" ? movedUri : boxUri, type: 1 }] } })
    }
    const text = `import {helper} from "./${target}"; export const result=helper();\n`
    x.f.session.changeDocument({ uri: x.uri, version, text })
    const response = await preparedNavigation(x.f.session, "textDocument/definition", { textDocument: { uri: x.uri },
      position: positionAt(text, text.lastIndexOf("helper") + 1) })
    assert.equal(response.error, undefined, JSON.stringify(response))
    const start = helper.indexOf("helper")
    assert.deepEqual(response.result, [{ uri: target === "Moved" ? movedUri : boxUri, range: {
      start: positionAt(helper, start), end: positionAt(helper, start + 6) } }])
  }
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
  assert.equal((await x.f.session.close()).exit.code, 0)
})

test("a configuration event resynchronizes the default model without replacing the Worker", { timeout: 30000 }, async t => {
  const { committedInputFixture } = await import("../support/committed-input-query-fixture.mjs")
  const x = await committedInputFixture(t)
  assert.deepEqual((await x.define()).result, x.expected)
  const profile = path.join(x.f.workspace, "build-profile.json5")
  fs.appendFileSync(profile, "\n// updated project configuration\n")
  x.f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
    params: { changes: [{ uri: x.f.uri("build-profile.json5"), type: 2 }] } })
  const result = await x.define()
  assert.equal(result.error, undefined, JSON.stringify(result))
  assert.deepEqual(result.result, x.expected)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
  assert.equal((await x.f.session.close()).exit.code, 0)
})
