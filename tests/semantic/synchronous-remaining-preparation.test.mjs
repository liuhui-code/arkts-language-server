import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { createSdkPartialScopeFixture } from "../support/sdk-partial-scope-lsp.mjs"
import { positionAt } from "../support/resident-interactive-lsp.mjs"

test("implementation queries hand synchronous preparation to the actual query's independent final fence",
  { timeout: 30_000 }, async t => {
    const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
      NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/scope-directory-resolution-count.cjs"))}` })
    const main = "export interface Contract { run(): number }\nexport const marker = 1\n"
    fs.writeFileSync(path.join(sourceRoot, "Main.ets"), main)
    fs.writeFileSync(path.join(sourceRoot, "Impl.ets"),
      'import { Contract } from "./Main"\nexport class Concrete implements Contract { run(): number { return 1 } }\n')
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 20_000)
    for (let i = 0; i < 2; i++) {
      const result = await f.session.request("textDocument/implementation", {
        textDocument: { uri: f.uri(`${folder}/Main.ets`) }, position: positionAt(main, main.indexOf("Contract") + 1) })
      assert.equal(result.error, undefined, JSON.stringify(result))
      assert.deepEqual(result.result, [{ uri: f.uri(`${folder}/Impl.ets`), range: {
        start: { line: 1, character: 13 }, end: { line: 1, character: 21 } } }])
    }
    const rows = fs.readFileSync(path.join(f.directory, "directory-resolution-count.jsonl"), "utf8")
      .trim().split("\n").map(JSON.parse).filter(row => row.method === "implementations")
    t.diagnostic(JSON.stringify(rows))
    assert.equal(rows.length, 2)
    for (const row of rows) assert.equal(Object.values(row.membershipRawPassesByPhase).reduce((a, b) => a + b, 0), 2,
      "one original current observation plus one independent final observation; no extra preparation finalization")
    assert.equal((await f.session.close()).exit.code, 0)
  })

for (const consistency of [undefined, "strict-disk"]) test(`quick-fix listing and resolution share synchronous preparation without repeating graph composition (${consistency ?? "snapshot"})`,
  { timeout: 30_000 }, async t => {
    const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, { ARKTS_QUERY_INPUT_CONSISTENCY: consistency,
      NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/scope-directory-resolution-count.cjs"))}` })
    const main = 'export const greeting = "hi"\nexport const value = greting\n'
    fs.writeFileSync(path.join(sourceRoot, "Main.ets"), main)
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 20_000)
    const uri = f.uri(`${folder}/Main.ets`)
    f.session.openDocument({ uri, version: 1, text: main })
    const publication = await f.session.transport.notification("textDocument/publishDiagnostics",
      m => m.params.uri === uri && m.params.version === 1, 10_000)
    const diagnostics = publication.params.diagnostics.filter(d => d.code === 2552)
    assert.equal(diagnostics.length, 1, JSON.stringify(publication))
    const listed = await f.session.request("textDocument/codeAction", { textDocument: { uri },
      range: diagnostics[0].range, context: { diagnostics, only: ["quickfix"] } })
    assert.equal(listed.error, undefined, JSON.stringify(listed))
    assert.equal(listed.result.length, 1)
    assert.equal(listed.result[0].title, "Change spelling to 'greeting'")
    const resolved = await f.session.request("codeAction/resolve", listed.result[0])
    assert.equal(resolved.error, undefined, JSON.stringify(resolved))
    assert.deepEqual(resolved.result.edit.documentChanges, [{ textDocument: { uri, version: 1 },
      edits: [{ range: diagnostics[0].range, newText: "greeting" }] }])
    const rows = fs.readFileSync(path.join(f.directory, "directory-resolution-count.jsonl"), "utf8")
      .trim().split("\n").map(JSON.parse).filter(row => ["codeActions", "resolveCodeAction"].includes(row.method))
    t.diagnostic(JSON.stringify(rows))
    assert.equal(rows.length, 2)
    for (const row of rows) {
      assert.equal(row.graphTraversals, consistency === "strict-disk" ? 1 : 0, "the retained pure step vector avoids expanding the final graph again")
      assert.deepEqual(row.graphStepWalksByPhase, consistency === "strict-disk" ? { final: 1 } : {}, "the actual final proof walk must still execute")
      assert.equal(Object.values(row.membershipRawPassesByPhase).reduce((a, b) => a + b, 0), 2,
        "current preparation and independent final membership observations both remain")
    }
    assert.equal((await f.session.close()).exit.code, 0)
  })

test("forced full-scope implementation in a partial SDK session rejects a new source after the compiler lookup",
  { timeout: 30_000 }, async t => {
    const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, { ARKTS_QUERY_INPUT_CONSISTENCY: "strict-disk",
      ARKTS_TEST_MEMBER_RACE_AFTER_IMPLEMENTATION: "1",
      NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/final-member-input-race.cjs"))}` })
    const main = "export interface Contract { run(): number }\n"
    fs.writeFileSync(path.join(sourceRoot, "Main.ets"), main)
    fs.writeFileSync(path.join(sourceRoot, "Impl.ets"),
      'import { Contract } from "./Main"\nexport class Concrete implements Contract { run(): number { return 1 } }\n')
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    const prepared = await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 20_000)
    assert.equal(prepared.params.report.semanticState, "partial")
    fs.writeFileSync(path.join(f.directory, "arm-final-member.json"), JSON.stringify({
      kind: "created", stage: "entry", file: path.join(sourceRoot, "CreatedLate.ts") }))
    const params = { textDocument: { uri: f.uri(`${folder}/Main.ets`) }, position: positionAt(main, main.indexOf("Contract") + 1) }
    const stale = await f.session.request("textDocument/implementation", params)
    const events = fs.readFileSync(path.join(f.directory, "final-member-events.jsonl"), "utf8")
      .trim().split("\n").map(JSON.parse)
    t.diagnostic(JSON.stringify({ stale, events }))
    assert.equal(events.filter(e => e.event === "mutated").length, 1)
    assert.ok(events.some(e => e.event === "member-return" && !e.valid), "the original full-scope member proof must actually reject")
    assert.equal(stale.error?.code, -32803, JSON.stringify(stale))
    assert.equal(stale.result, undefined)
    const recovered = await f.session.request("textDocument/implementation", params)
    assert.equal(recovered.error, undefined, JSON.stringify(recovered))
    assert.deepEqual(recovered.result, [{ uri: f.uri(`${folder}/Impl.ets`), range: {
      start: { line: 1, character: 13 }, end: { line: 1, character: 21 } } }])
    assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 1)
    assert.equal((await f.session.close()).exit.code, 0)
  })

test("prepareRename and rename carry one current/final membership proof through synchronous preparation",
  { timeout: 30_000 }, async t => {
    const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
      NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/scope-directory-resolution-count.cjs"))}` })
    const profilePath = path.join(f.workspace, "build-profile.json5")
    const profile = JSON.parse(fs.readFileSync(profilePath, "utf8")); profile.app.products[0].compileSdkVersion = 24
    fs.writeFileSync(profilePath, JSON.stringify(profile))
    const main = "export const selected = 1\nexport const result = selected\n"
    fs.writeFileSync(path.join(sourceRoot, "Main.ets"), main)
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    const ready = await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 20_000)
    assert.equal(ready.params.report.semanticState, "ready")
    const uri = f.uri(`${folder}/Main.ets`), offsets = [main.indexOf("selected"), main.lastIndexOf("selected")]
    const range = offset => ({ start: positionAt(main, offset), end: positionAt(main, offset + 8) })
    const params = { textDocument: { uri }, position: positionAt(main, offsets[0] + 1) }
    const prepared = await f.session.request("textDocument/prepareRename", params)
    assert.equal(prepared.error, undefined, JSON.stringify(prepared))
    assert.deepEqual(prepared.result, { range: range(offsets[0]), placeholder: "selected" })
    const renamed = await f.session.request("textDocument/rename", { ...params, newName: "changed" })
    assert.equal(renamed.error, undefined, JSON.stringify(renamed))
    const changes = renamed.result.documentChanges
    assert.equal(changes.length, 1)
    assert.equal(changes[0].textDocument.uri, uri)
    assert.deepEqual(changes[0].edits.map(edit => ({ range: edit.range, newText: edit.newText }))
      .sort((a, b) => a.range.start.line - b.range.start.line), offsets.map(offset => ({ range: range(offset), newText: "changed" })))
    const rows = fs.readFileSync(path.join(f.directory, "directory-resolution-count.jsonl"), "utf8")
      .trim().split("\n").map(JSON.parse).filter(row => ["prepareRename", "rename"].includes(row.method))
    t.diagnostic(JSON.stringify(rows))
    assert.equal(rows.length, 2)
    for (const row of rows) assert.equal(Object.values(row.membershipRawPassesByPhase).reduce((a, b) => a + b, 0), 2)
    assert.equal((await f.session.close()).exit.code, 0)
  })

test("all call hierarchy directions carry synchronous preparation into their independent final fence",
  { timeout: 30_000 }, async t => {
    const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
      NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/scope-directory-resolution-count.cjs"))}` })
    const profilePath = path.join(f.workspace, "build-profile.json5")
    const profile = JSON.parse(fs.readFileSync(profilePath, "utf8")); profile.app.products[0].compileSdkVersion = 24
    fs.writeFileSync(profilePath, JSON.stringify(profile))
    const main = "export function callee(): number { return 1 }\nexport function caller(): number { return callee() }\n"
    fs.writeFileSync(path.join(sourceRoot, "Main.ets"), main)
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 20_000)
    const uri = f.uri(`${folder}/Main.ets`)
    const prepare = async name => {
      const result = await f.session.request("textDocument/prepareCallHierarchy", {
        textDocument: { uri }, position: positionAt(main, main.indexOf(name) + 1) })
      assert.equal(result.error, undefined, JSON.stringify(result))
      assert.equal(result.result.length, 1)
      assert.equal(result.result[0].name, name)
      return result.result[0]
    }
    const caller = await prepare("caller")
    const outgoing = await f.session.request("callHierarchy/outgoingCalls", { item: caller })
    assert.equal(outgoing.error, undefined, JSON.stringify(outgoing))
    assert.equal(outgoing.result.length, 1)
    assert.equal(outgoing.result[0].to.name, "callee")
    assert.equal(outgoing.result[0].to.uri, uri)
    const callOffset = main.lastIndexOf("callee")
    const range = { start: positionAt(main, callOffset), end: positionAt(main, callOffset + 6) }
    assert.deepEqual(outgoing.result[0].fromRanges, [range])
    const callee = await prepare("callee")
    const incoming = await f.session.request("callHierarchy/incomingCalls", { item: callee })
    assert.equal(incoming.error, undefined, JSON.stringify(incoming))
    assert.equal(incoming.result.length, 1)
    assert.equal(incoming.result[0].from.name, "caller")
    assert.equal(incoming.result[0].from.uri, uri)
    assert.deepEqual(incoming.result[0].fromRanges, [range])
    const rows = fs.readFileSync(path.join(f.directory, "directory-resolution-count.jsonl"), "utf8")
      .trim().split("\n").map(JSON.parse).filter(row => ["prepareCallHierarchy", "outgoingCalls", "incomingCalls"].includes(row.method))
    t.diagnostic(JSON.stringify(rows))
    assert.equal(rows.length, 4)
    for (const row of rows) assert.equal(Object.values(row.membershipRawPassesByPhase).reduce((a, b) => a + b, 0), 2)
    assert.equal((await f.session.close()).exit.code, 0)
  })
