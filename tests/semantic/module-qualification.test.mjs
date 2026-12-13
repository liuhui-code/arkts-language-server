import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"
import assert from "node:assert/strict"
import test from "node:test"
import { createReadinessFixture } from "../support/semantic-readiness-lsp.mjs"
import { moduleQualificationFixture } from "../support/module-qualification-lsp.mjs"

test("invalid module target remains diagnosable and config repair restores its model in the same session", { timeout: 30000 }, async t => {
  const x = await moduleQualificationFixture(t, "target", { env: { ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "0" } })
  const name = "b/src/main/ets/B.ets", uri = x.f.uri(name), text = x.sources[name]
  x.f.session.openDocument({ uri, version: 1, text })
  const diagnostic = await x.f.session.transport.notification("textDocument/publishDiagnostics", message =>
    message.params.uri === uri && message.params.version === 1
      && message.params.diagnostics.some(item => item.code === "arkts.project.configuration"), 10000)
  assert.match(diagnostic.params.diagnostics.find(item => item.code === "arkts.project.configuration").message, /target/i)
  fs.writeFileSync(path.join(x.f.workspace, "b/build-profile.json5"), '{targets:[{name:"default"}]}')
  x.f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
    params: { changes: [{ uri: x.f.uri("b/build-profile.json5"), type: 2 }] } })
  await x.f.session.transport.notification("textDocument/publishDiagnostics", message =>
    message.params.uri === uri && message.params.version === 1
      && !message.params.diagnostics.some(item => item.code === "arkts.project.configuration"), 10000)
  const response = await preparedNavigation(x.f.session, "textDocument/definition", { textDocument: { uri },
    position: positionAt(text, text.indexOf("method") + 1) })
  assert.deepEqual(response.result, [{ uri, range: {
    start: positionAt(text, text.indexOf("method")), end: positionAt(text, text.indexOf("method") + 6) } }])
  assert.equal(x.f.events().filter(event => event.event === "semantic.worker.started").length, 1)
})

test("a never-opened healthy target shares strict group preparation using its disk authority", { timeout: 30000 }, async t => {
  const x = await moduleQualificationFixture(t, "target")
  for (let i = 0; i < 2; i++) {
    const response = await x.define()
    assert.equal(response.error, undefined, JSON.stringify(response))
    assert.deepEqual(response.result, x.expected)
  }
  assert.equal(x.f.events().filter(e => e.event === "semantic.group.preparation.complete" && e.uri === x.uri).length, 1)
  assert.equal(x.f.events().some(e => e.event === "semantic.scope.preparation.started" && e.uri === x.uri), false)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

test("concurrent disk targets in one group retain their own prepared coverage", { timeout: 30000 }, async t => {
  const x = await moduleQualificationFixture(t, "target")
  const file = "a/src/main/ets/Unused.ets", uri = x.f.uri(file), text = x.sources[file]
  const expected = [{ uri, range: { start: { line: 0, character: 13 }, end: { line: 0, character: 20 } } }]
  const pending = Array.from({ length: 4 }, () => [x.define(), preparedNavigation(x.f.session, "textDocument/typeDefinition",
    { textDocument: { uri }, position: positionAt(text, text.indexOf("UnusedA") + 1) })]).flat()
  const responses = await Promise.all(pending)
  for (const [index, response] of responses.entries()) {
    assert.equal(response.error, undefined, JSON.stringify(response))
    assert.deepEqual(response.result, index % 2 ? expected : x.expected)
  }
  assert.equal(x.f.events().filter(e => e.event === "semantic.group.preparation.complete").length, 2,
    "one shared preparation per actual target projection; no rebuild loop")
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

for (const fault of ["target", "dependency", "missing-profile"]) test(`independent A retains its actual prepared group when B has ${fault} failure`, { timeout: 30000 }, async t => {
  const x = await moduleQualificationFixture(t, fault)
  x.open()
  for (let i = 0; i < 2; i++) assert.deepEqual((await x.define()).result, x.expected)
  const groups = x.f.events().filter(e => e.event === "semantic.group.preparation.complete")
  assert.ok(groups.some(e => e.uri === x.uri), JSON.stringify(x.f.events().filter(e => e.event.startsWith("semantic.group."))))
  assert.equal(x.f.events().some(e => e.event === "semantic.scope.preparation.started" && e.uri === x.uri), false)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

import fs from "node:fs"
import path from "node:path"
import { positionAt } from "../support/resident-interactive-lsp.mjs"

for (const fault of ["target", "dependency"]) test(`C depending on bad B (${fault}) never borrows A's healthy group`, { timeout: 30000 }, async t => {
  const x = await moduleQualificationFixture(t, fault)
  const name = "c/src/main/ets/C.ets", text = x.sources[name], uri = x.f.uri(name)
  x.f.session.openDocument({ uri, version: 1, text })
  const response = await preparedNavigation(x.f.session, "textDocument/definition", { textDocument: { uri }, position: positionAt(text, text.indexOf("method") + 1) })
  assert.equal(response.error, undefined, JSON.stringify(response))
  assert.equal(response.result?.[0]?.uri, x.f.uri("b/src/main/ets/B.ets"))
  assert.equal(x.f.events().some(e => e.event === "semantic.group.preparation.complete" && e.uri === uri), false)
  assert.equal(x.f.events().some(e => e.event === "semantic.scope.preparation.complete" && e.uri === uri), true)
})

test("global input owned by failed B prevents an unsupported isolated model for A", { timeout: 30000 }, async t => {
  const x = await moduleQualificationFixture(t, "target", { global: true })
  const text = 'export const value: SharedGlobal = undefined as any\nvalue.method()\n'
  x.f.session.openDocument({ uri: x.uri, version: 1, text })
  const response = await preparedNavigation(x.f.session, "textDocument/definition", { textDocument: { uri: x.uri }, position: positionAt(text, text.indexOf("method") + 1) })
  assert.equal(response.error?.code, -32803, JSON.stringify(response))
  assert.equal(response.result, undefined, "unproven globals cannot masquerade as an empty answer")
  assert.equal(x.f.events().some(e => e.event === "semantic.group.preparation.complete" && e.uri === x.uri), false)
  assert.equal(x.f.events().some(e => e.event === "semantic.worker.unresponsive"), false)
  fs.writeFileSync(path.join(x.f.workspace, "b/build-profile.json5"), '{targets:[{name:"default"}]}')
  x.f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
    params: { changes: [{ uri: x.f.uri("b/build-profile.json5"), type: 2 }] } })
  const restored = await preparedNavigation(x.f.session, "textDocument/definition", { textDocument: { uri: x.uri }, position: positionAt(text, text.indexOf("method") + 1) })
  assert.equal(restored.error, undefined, JSON.stringify(restored))
  assert.equal(restored.result?.[0]?.uri, x.f.uri("b/src/main/ets/Global.d.ts"))
})

test("a valid target with unresolved dependencies retains legal original-scope globals without group qualification", { timeout: 30000 }, async t => {
  const x = await moduleQualificationFixture(t, "dependency", { global: true })
  const file = "b/src/main/ets/Global.d.ts", source = x.sources[file], offset = source.indexOf("method")
  const response = await x.define()
  assert.equal(response.error, undefined, JSON.stringify(response))
  assert.deepEqual(response.result, [{ uri: x.f.uri(file), range: {
    start: positionAt(source, offset), end: positionAt(source, offset + 6) } }])
  assert.equal(x.f.events().some(e => e.event === "semantic.group.preparation.complete" && e.uri === x.uri), false)
  assert.equal(x.f.events().some(e => e.event === "semantic.scope.preparation.complete" && e.uri === x.uri), true)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

test("completion retains legal global inputs when their dependency closure cannot qualify a group", { timeout: 30000 }, async t => {
  const x = await moduleQualificationFixture(t, "dependency", { global: true })
  const text = x.main + "\nconst probe: SharedGlo"
  x.f.session.openDocument({ uri: x.uri, version: 1, text })
  const response = await x.f.session.request("textDocument/completion", {
    textDocument: { uri: x.uri }, position: positionAt(text, text.length), context: { triggerKind: 1 } })
  assert.equal(response.error, undefined, JSON.stringify(response))
  assert.equal(response.result.items.filter(item => item.label === "SharedGlobal").length, 1,
    "root metadata alone cannot authorize a current-only completion scope")
  assert.equal(x.f.events().some(e => e.event === "semantic.group.preparation.complete" && e.uri === x.uri), false)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

test("invalid target configurations cannot merge unknown globals into original fallback and repair restores A independently of C", { timeout: 30000 }, async t => {
  const x = await moduleQualificationFixture(t, "target", { global: true })
  const change = names => x.f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
    params: { changes: names.map(name => ({ uri: x.f.uri(name + "/build-profile.json5"), type: 2 })) } })
  for (const name of ["a", "c"]) fs.writeFileSync(path.join(x.f.workspace, name, "build-profile.json5"), "{targets:[{name:'other'}]}")
  change(["a", "c"])
  for (const [method, extra] of [["definition", {}], ["references", { context: { includeDeclaration: true } }],
    ["rename", { newName: "renamedMethod" }]]) {
    const response = method === "definition"
      ? await preparedNavigation(x.f.session, "textDocument/definition", x.params)
      : await x.f.session.request("textDocument/" + method, { ...x.params, ...extra })
    assert.equal(response.error?.code, -32803, JSON.stringify(response))
    assert.equal(response.result, undefined, "an invalid target cannot publish a complete global answer")
  }
  assert.equal(x.f.events().filter(e => e.event === "semantic.scope.preparation.complete").length, 0,
    "no illegal original model may be certified")
  for (const name of ["a", "b"]) fs.writeFileSync(path.join(x.f.workspace, name, "build-profile.json5"), "{targets:[{name:'default'}]}")
  change(["a", "b"])
  const response = await x.define(), file = "b/src/main/ets/Global.d.ts", source = x.sources[file], offset = source.indexOf("method")
  assert.equal(response.error, undefined, JSON.stringify(response))
  assert.deepEqual(response.result, [{ uri: x.f.uri(file), range: {
    start: positionAt(source, offset), end: positionAt(source, offset + 6) } }])
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})

for (const fault of ["target", "dependency", "missing-profile"]) test(`repairing B ${fault} rediscoveres B and C without restarting the session`, { timeout: 30000 }, async t => {
  const x = await moduleQualificationFixture(t, fault)
  x.open()
  assert.deepEqual((await x.define()).result, x.expected)
  const config = fault === "dependency" ? "oh-package.json5" : "build-profile.json5"
  fs.writeFileSync(path.join(x.f.workspace, "b", config), fault === "dependency" ? '{name:"b"}' : '{targets:[{name:"default"}]}')
  x.f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
    params: { changes: [{ uri: x.f.uri("b/" + config), type: fault === "missing-profile" ? 1 : 2 }] } })
  const name = "c/src/main/ets/C.ets", text = x.sources[name], uri = x.f.uri(name)
  x.f.session.openDocument({ uri, version: 1, text })
  const response = await preparedNavigation(x.f.session, "textDocument/definition", { textDocument: { uri }, position: positionAt(text, text.indexOf("method") + 1) })
  assert.equal(response.error, undefined, JSON.stringify(response))
  assert.equal(response.result?.[0]?.uri, x.f.uri("b/src/main/ets/B.ets"))
  assert.ok(x.f.events().some(e => e.event === "semantic.group.preparation.complete" && e.uri === uri), JSON.stringify(x.f.events().filter(e => e.event.startsWith("semantic.group."))))
})

test("a broken module is not silently excluded from complete references or rename", { timeout: 30000 }, async t => {
  const x = await moduleQualificationFixture(t, "target")
  const name = "b/src/main/ets/Caller.ets", text = 'import {A} from "../../../../a/src/main/ets/Main"\nnew A().method()\n'
  fs.writeFileSync(path.join(x.f.workspace, name), text)
  x.f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
    params: { changes: [{ uri: x.f.uri(name), type: 1 }] } })
  x.open()
  assert.deepEqual((await x.define()).result, x.expected)
  const refs = await x.f.session.request("textDocument/references", { ...x.params, context: { includeDeclaration: true } }, { timeoutMs: 10000 })
  if (refs.error) assert.equal(refs.error.code, -32803, JSON.stringify(refs))
  else {
    assert.equal(refs.result?.length, 3, JSON.stringify(refs))
    assert.ok(refs.result.some(row => row.uri === x.f.uri(name)))
  }
  const rename = await x.f.session.request("textDocument/rename", { ...x.params, newName: "renamed" }, { timeoutMs: 10000 })
  if (rename.error) assert.equal(rename.error.code, -32803, JSON.stringify(rename))
  else {
    const edits = rename.result.documentChanges?.flatMap(change => change.edits.map(edit => ({ uri: change.textDocument.uri, edit })))
      ?? Object.entries(rename.result.changes ?? {}).flatMap(([uri, edits]) => edits.map(edit => ({ uri, edit })))
    assert.equal(edits.length, 3, JSON.stringify(rename))
    assert.ok(edits.some(row => row.uri === x.f.uri(name)))
  }
})

test("a newly edited global in failed B revokes A's formerly isolated group before answering", { timeout: 30000 }, async t => {
  const x = await moduleQualificationFixture(t, "target")
  x.open()
  assert.deepEqual((await x.define()).result, x.expected)
  const name = "b/src/main/ets/B.ets", uri = x.f.uri(name)
  const text = x.sources[name] + '\ndeclare global { interface UnknownEffect { value: number } }\n'
  x.f.session.openDocument({ uri, version: 1, text })
  x.f.session.changeDocument({ uri, version: 2, text })
  const response = await x.define()
  assert.equal(response.error?.code, -32803, JSON.stringify(response))
  assert.equal(response.result, undefined)
})


test("unreferenced files outside configured source roots are not implicit application globals", { timeout: 30000 }, async t => {
  const x = await moduleQualificationFixture(t, "none", { buildScripts: true })
  x.open()
  assert.deepEqual((await x.define()).result, x.expected)
  const inputs = fs.readFileSync(path.join(x.f.directory, "group-source-inputs.ndjson"), "utf8").trim().split("\n").map(JSON.parse)
  assert.ok(inputs.length > 0)
  assert.equal(inputs.some(row => row.roots.some(file => file.endsWith("/hvigorfile.ts") || file.endsWith("/arbitrary-tool.ts"))), false,
    JSON.stringify(inputs))
})


test("a target outside selected source roots prepares its legal original model, never a false group", { timeout: 30000 }, async t => {
  const x = await moduleQualificationFixture(t, "none", { outside: true })
  const name = "a/outside/Outside.ets", uri = x.f.uri(name), text = x.sources[name]
  x.f.session.openDocument({ uri, version: 1, text })
  const response = await preparedNavigation(x.f.session, "textDocument/definition", { textDocument: { uri }, position: positionAt(text, text.lastIndexOf("method") + 1) })
  assert.deepEqual(response.result, [{ uri, range: { start: positionAt(text, text.indexOf("method")), end: positionAt(text, text.indexOf("method") + 6) } }], JSON.stringify(response))
  assert.equal(x.f.events().some(e => e.event === "semantic.group.preparation.complete" && e.uri === uri), false)
  assert.ok(x.f.events().some(e => e.event === "semantic.scope.preparation.complete" && e.uri === uri && e.scope === "original"))
})

test("a target outside selected roots preserves ambient definitions and valid empty answers", { timeout: 30000 }, async t => {
  const x = await moduleQualificationFixture(t, "none", { outside: true, global: true })
  const uri = x.f.uri("a/outside/Outside.ets")
  const text = 'const value: SharedGlobal = undefined as any\nvalue.method()\n'
  x.f.session.openDocument({ uri, version: 1, text })
  const params = { textDocument: { uri }, position: positionAt(text, text.lastIndexOf("method") + 1) }
  const response = await preparedNavigation(x.f.session, "textDocument/definition", params)
  const global = x.sources["b/src/main/ets/Global.d.ts"], offset = global.indexOf("method")
  assert.deepEqual(response.result, [{ uri: x.f.uri("b/src/main/ets/Global.d.ts"),
    range: { start: positionAt(global, offset), end: positionAt(global, offset + 6) } }], JSON.stringify(response))
  const edited = text.replace("method", "missing")
  x.f.session.changeDocument({ uri, version: 2, text: edited })
  for (let i = 0; i < 2; i++) {
    const empty = await preparedNavigation(x.f.session, "textDocument/definition", {
      textDocument: { uri }, position: positionAt(edited, edited.indexOf("missing") + 1) })
    assert.deepEqual(empty.result, [], JSON.stringify(empty))
  }
  assert.equal(x.f.events().filter(e => e.event === "semantic.scope.preparation.complete").length, 1)
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})


test("a complete group becoming partial retains local dependency navigation and recovers after repair", { timeout: 30000 }, async t => {
  const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined })
  for (const name of Object.keys(f.sources)) fs.unlinkSync(path.join(f.workspace, name))
  const folder = "app/src/main/ets", main = 'import { Box } from "./Box"\nexport const selected = new Box().method()\n'
  const box = "export class Box { method(): number { return 1 } }\n"
  fs.mkdirSync(path.join(f.workspace, folder), { recursive: true })
  fs.writeFileSync(path.join(f.workspace, folder, "Main.ets"), main)
  fs.writeFileSync(path.join(f.workspace, folder, "Box.ets"), box)
  fs.writeFileSync(path.join(f.workspace, "build-profile.json5"), JSON.stringify({ app: { products: [{ name: "default" }] },
    modules: [{ name: "app", srcPath: "./app", targets: [{ name: "default", applyToProducts: ["default"] }] }] }))
  fs.writeFileSync(path.join(f.workspace, "app/build-profile.json5"), "{targets:[{name:'default'}]}")
  fs.writeFileSync(path.join(f.workspace, "app/oh-package.json5"), "{name:'app'}")
  await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
  const prepared = await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 10000)
  assert.equal(prepared.params.report.semanticState, "ready")
  const uri = f.uri(folder + "/Main.ets"), params = { textDocument: { uri }, position: positionAt(main, main.indexOf("method") + 1) }
  f.session.openDocument({ uri, version: 1, text: main })
  const expected = [{ uri: f.uri(folder + "/Box.ets"), range: {
    start: positionAt(box, box.indexOf("method")), end: positionAt(box, box.indexOf("method") + 6) } }]
  const define = () => preparedNavigation(f.session, "textDocument/definition", params)
  const fresh = async () => {
    const first = await define()
    if (!first.error) return first
    assert.equal(first.error.code, -32803, JSON.stringify(first))
    const next = await define()
    assert.notEqual(next.id, first.id, "an invalid original capture may only recover in a new public request")
    return next
  }
  assert.deepEqual((await define()).result, expected)
  const file = path.join(f.workspace, folder, "TooLarge.ts"), changedUri = f.uri(folder + "/TooLarge.ts")
  const watched = () => f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
    params: { changes: [{ uri: changedUri, type: 2 }] } })
  fs.writeFileSync(file, " ".repeat(4 * 1024 * 1024 + 1)); watched()
  for (let i = 0; i < 2; i++) {
    const result = await fresh()
    assert.equal(result.error, undefined, JSON.stringify(result)); assert.deepEqual(result.result, expected)
  }
  const limited = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: false })
  assert.equal(limited.error, undefined, JSON.stringify(limited))
  assert.notEqual(limited.result.semanticState, "ready", "local recovery must not renew the obsolete whole-root proof")
  for (const [method, extra] of [["textDocument/references", { context: { includeDeclaration: true } }],
    ["textDocument/rename", { newName: "renamed" }]]) {
    const result = await f.session.request(method, { ...params, ...extra })
    assert.equal(result.error?.code, -32803, JSON.stringify(result))
    assert.equal(result.result, undefined, "local coverage cannot certify a complete search or edit")
  }
  assert.deepEqual((await fresh()).result, expected)
  fs.writeFileSync(file, "export {}\n"); watched()
  assert.deepEqual((await fresh()).result, expected)
  const repaired = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: true })
  assert.equal(repaired.result?.semanticState, "ready", JSON.stringify(repaired))
  assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 1)
})
