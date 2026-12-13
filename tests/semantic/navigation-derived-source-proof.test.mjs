import assert from "node:assert/strict"
import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { createSdkPartialScopeFixture } from "../support/sdk-partial-scope-lsp.mjs"
import { initializeReadinessFixture } from "../support/semantic-readiness-lsp.mjs"
import { positionAt } from "../support/resident-interactive-lsp.mjs"
import { completeLogEvents } from "../support/complete-log-events.mjs"

test("method navigation derives query syntax facts from original membership while retaining independent final leaves",
  { timeout: 30000 }, async t => {
    const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
      ARKTS_QUERY_INPUT_CONSISTENCY: "strict-disk",
      ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000",
      ARKTS_TEST_SCOPE_INPUT_OWNER: "legacy",
      NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/scope-derived-source-counter.cjs"))}`,
    })
    const main = "export class C { private parse(x:number){return x} run(){return this.parse(1)} }\n"
    fs.writeFileSync(path.join(sourceRoot, "Main.ets"), main)
    for (let i = 0; i < 96; i++) fs.writeFileSync(path.join(sourceRoot, `Unused${i}.ts`),
      `import "./Box"\nimport "./Unused${(i + 1) % 96}"\nexport const value${i} = ${i}\n`)
    await initializeReadinessFixture(f, 100)
    const uri = f.uri(`${folder}/Main.ets`)
    f.session.openDocument({ uri, version: 1, text: main })
    for (let i = 0; i < 2; i++) {
      const response = await preparedNavigation(f.session, "textDocument/definition", { textDocument: { uri },
        position: positionAt(main, main.lastIndexOf("parse") + 1) })
      assert.equal(response.error, undefined, JSON.stringify(response))
      assert.deepEqual(response.result, [{ uri, range: {
        start: positionAt(main, main.indexOf("parse")), end: positionAt(main, main.indexOf("parse") + 5),
      } }])
    }
    const rows = fs.readFileSync(path.join(f.directory, "scope-derived-source.jsonl"), "utf8")
      .trim().split("\n").map(JSON.parse).filter(row => row.method === "define")
    t.diagnostic(JSON.stringify(rows))
    assert.equal(rows.length, 2)
    for (const row of rows) {
      assert.ok(row.phases.final.scans >= 96, "the original containing-source facts are exercised")
      assert.equal(row.phases.query.leaves, 0, "pure scope metadata must consume the exact successful original membership proof")
      assert.equal(row.phases.final.leaves, 192, "independent final source windows retain both raw sides")
      assert.equal(row.phases.final.nativeLeaves, 96, "every original native final leaf still runs independently")
    }
    assert.equal(f.events().filter(row => row.event === "semantic.worker.started").length, 1)
    assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
  })

test("refreshing identical lookup authority does not change ownership of a closed syntax-metadata set",
  { timeout: 30000 }, async t => {
    const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
      ARKTS_QUERY_INPUT_CONSISTENCY: "strict-disk",
      ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000", ARKTS_TEST_SCOPE_REFRESH_LOOKUP: "1",
      NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/scope-derived-source-counter.cjs"))}`,
    })
    const main = "export class C { parse(){return 1} run(){return this.parse()} }\n"
    fs.writeFileSync(path.join(sourceRoot, "Main.ets"), main)
    for (let i = 0; i < 96; i++) fs.writeFileSync(path.join(sourceRoot, `Unused${i}.ts`),
      `import "./Box"\nimport "./Unused${(i + 1) % 96}"\nexport {}\n`)
    await initializeReadinessFixture(f, 100)
    const uri = f.uri(`${folder}/Main.ets`)
    f.session.openDocument({ uri, version: 1, text: main })
    for (let i = 0; i < 3; i++) {
      const response = await preparedNavigation(f.session, "textDocument/definition", { textDocument: { uri },
        position: positionAt(main, main.lastIndexOf("parse") + 1) })
      assert.equal(response.error, undefined, JSON.stringify(response))
      assert.deepEqual(response.result, [{ uri, range: {
        start: positionAt(main, main.indexOf("parse")), end: positionAt(main, main.indexOf("parse") + 5),
      } }])
    }
    const rows = fs.readFileSync(path.join(f.directory, "scope-derived-source.jsonl"), "utf8")
      .trim().split("\n").map(JSON.parse).filter(row => row.method === "define")
    assert.equal(rows.length, 3)
    assert.equal(rows.at(-1).phases.final.scans, 192)
    assert.equal(rows.at(-1).phases.final.nativeLeaves, 96)
    assert.equal(rows.at(-1).phases.final.leaves, 96)
    assert.ok(rows.at(-1).scopes.some(scope => scope.before > scope.after))
    assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
  })

test("a real module augmentation after the native final pass is rejected by the owned scope's later source guard",
  { timeout: 30000 }, async t => {
    const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
      ARKTS_QUERY_INPUT_CONSISTENCY: "strict-disk",
      ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000",
      NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/scope-derived-source-counter.cjs"))}`,
    })
    const main = "export class C { private parse(x:number){return x} run(){return this.parse(1)} }\n"
    fs.writeFileSync(path.join(sourceRoot, "Main.ets"), main)
    fs.writeFileSync(path.join(sourceRoot, "Augment.ets"), "export {}\n")
    for (let i = 0; i < 96; i++) fs.writeFileSync(path.join(sourceRoot, `Unused${i}.ts`),
      `import "./Box"\nimport "./Unused${(i + 1) % 96}"\nexport {}\n`)
    await initializeReadinessFixture(f, 100)
    const uri = f.uri(`${folder}/Main.ets`), params = { textDocument: { uri },
      position: positionAt(main, main.lastIndexOf("parse") + 1) }
    f.session.openDocument({ uri, version: 1, text: main })
    for (let i = 0; i < 2; i++) assert.equal((await preparedNavigation(f.session, "textDocument/definition", params)).result.length, 1)
    const changed = path.join(sourceRoot, "Unused0.ts")
    fs.writeFileSync(path.join(f.directory, "scope-source-late-write.json"), JSON.stringify({ file: changed,
      text: fs.readFileSync(changed, "utf8")
        + 'import {C} from "./Main"; declare module "./Main" { interface C { parse(x:string):string } }\n' }))
    const stale = await preparedNavigation(f.session, "textDocument/definition", params)
    assert.equal(stale.error?.code, -32803, JSON.stringify(stale))
    assert.equal(stale.result, undefined)
    const receipt = JSON.parse(fs.readFileSync(path.join(f.directory, "scope-source-late-write-done.json"), "utf8"))
    const observed = () => completeLogEvents(path.join(f.directory, "scope-derived-source.jsonl")).filter(row => row.method === "define")
    const deadline = performance.now() + 5000
    while (observed().length < 3) { assert.ok(performance.now() < deadline, "the current Worker observation must settle"); await new Promise(resolve => setTimeout(resolve, 5)) }
    assert.equal(observed().length, 3)
    // Public LSP and private Worker IDs have independent namespaces.
    assert.equal(receipt.id, observed()[2].id, "the write is inside this third definition's native final pass")
    await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: true })
    const current = await preparedNavigation(f.session, "textDocument/definition", params)
    assert.equal(current.error, undefined, JSON.stringify(current))
    assert.deepEqual([...current.result].sort((a, b) => a.uri.localeCompare(b.uri)), [
      { uri, range: { start: positionAt(main, main.indexOf("parse")), end: positionAt(main, main.indexOf("parse") + 5) } },
      { uri: f.uri(`${folder}/Unused0.ts`), range: {
        start: positionAt(receipt.text, receipt.text.indexOf("parse")), end: positionAt(receipt.text, receipt.text.indexOf("parse") + 5),
      } },
    ].sort((a, b) => a.uri.localeCompare(b.uri)))
    assert.equal(f.events().filter(row => row.event === "semantic.worker.started").length, 1)
    assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
  })

test("a legacy member producer keeps the original scope source guards and exact method result",
  { timeout: 30000 }, async t => {
    const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
      ARKTS_QUERY_INPUT_CONSISTENCY: "strict-disk",
      ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000", ARKTS_TEST_SCOPE_SOURCE_PRODUCER: "legacy",
      ARKTS_TEST_SCOPE_INPUT_OWNER: "legacy",
      NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/scope-derived-source-counter.cjs"))}`,
    })
    const main = "export class C { parse(){return 1} run(){return this.parse()} }\n"
    fs.writeFileSync(path.join(sourceRoot, "Main.ets"), main)
    for (let i = 0; i < 96; i++) fs.writeFileSync(path.join(sourceRoot, `Unused${i}.ts`),
      `import "./Box"\nimport "./Unused${(i + 1) % 96}"\nexport {}\n`)
    await initializeReadinessFixture(f, 100)
    const uri = f.uri(`${folder}/Main.ets`)
    f.session.openDocument({ uri, version: 1, text: main })
    const response = await preparedNavigation(f.session, "textDocument/definition", { textDocument: { uri },
      position: positionAt(main, main.lastIndexOf("parse") + 1) })
    assert.equal(response.error, undefined, JSON.stringify(response))
    assert.deepEqual(response.result, [{ uri, range: {
      start: positionAt(main, main.indexOf("parse")), end: positionAt(main, main.indexOf("parse") + 5),
    } }])
    const rows = fs.readFileSync(path.join(f.directory, "scope-derived-source.jsonl"), "utf8")
      .trim().split("\n").map(JSON.parse).filter(row => row.method === "define")
    assert.equal(rows.length, 1)
    assert.equal(rows[0].phases.query.leaves, 96)
    assert.equal(rows[0].phases.final.leaves, 192)
    assert.equal(rows[0].phases.final.nativeLeaves, 96)
    assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
  })

test("the original complete operation scope owns its closed metadata final validation without a duplicate top-level walk",
  { timeout: 30000 }, async t => {
    const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
      ARKTS_QUERY_INPUT_CONSISTENCY: "strict-disk",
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
      const response = await preparedNavigation(f.session, "textDocument/definition", { textDocument: { uri },
        position: positionAt(main, main.lastIndexOf("parse") + 1) })
      assert.equal(response.error, undefined, JSON.stringify(response))
      assert.deepEqual(response.result, [{ uri, range: {
        start: positionAt(main, main.indexOf("parse")), end: positionAt(main, main.indexOf("parse") + 5),
      } }])
    }
    const all = completeLogEvents(path.join(f.directory, "scope-derived-source.jsonl"))
    const rows = all.filter(row => row.method === "define"), opening = all.filter(row => row.method === "prepareDocument")
    t.diagnostic(JSON.stringify(all))
    assert.equal(rows.length, 3)
    assert.equal(opening.length, 1)
    assert.equal(opening[0].phases.final.scans, 384, "cold metadata keeps its full final union during actual opening preparation")
    assert.equal(opening[0].phases.final.leaves, 192)
    assert.equal(opening[0].phases.final.nativeLeaves, 96)
    for (const row of rows) {
      assert.ok(row.scopes.some(scope => scope.before > scope.after), "an exact proved owner actually consumes closed metadata")
      assert.equal(row.phases.final.scans, 192, "each original closed metadata witness runs once in the mandatory scope")
      assert.equal(row.phases.final.nativeLeaves, 96, "the original independent native final pass is unchanged")
      assert.equal(row.phases.final.leaves, 96, "completed native first-side observations still require the later raw source side")
    }
    assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
  })

test("a silent unrelated source becoming a module augmentation rejects old method results and recovers exactly",
  { timeout: 30000 }, async t => {
    const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
      ARKTS_QUERY_INPUT_CONSISTENCY: "strict-disk",
      ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000",
    })
    const main = "export class C { private parse(x:number){return x} run(){return this.parse(1)} }\n"
    const augmentation = 'import {C} from "./Main"; declare module "./Main" { interface C { parse(x:string):string } }\n'
    fs.writeFileSync(path.join(sourceRoot, "Main.ets"), main)
    fs.writeFileSync(path.join(sourceRoot, "Augment.ets"), "export {}\n")
    await initializeReadinessFixture(f, 100)
    const uri = f.uri(`${folder}/Main.ets`)
    f.session.openDocument({ uri, version: 1, text: main })
    const params = { textDocument: { uri }, position: positionAt(main, main.lastIndexOf("parse") + 1) }
    const first = await preparedNavigation(f.session, "textDocument/definition", params)
    assert.equal(first.error, undefined, JSON.stringify(first))
    assert.equal(first.result.length, 1)
    fs.writeFileSync(path.join(sourceRoot, "Unused0.ts"), augmentation)
    assert.equal((await f.session.request("textDocument/definition", params)).error?.code, -32803)
    assert.equal((await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: true })).error, undefined)
    const current = await preparedNavigation(f.session, "textDocument/definition", params)
    assert.equal(current.error, undefined, JSON.stringify(current))
    assert.deepEqual([...current.result].sort((a, b) => a.uri.localeCompare(b.uri)), [
      { uri, range: { start: positionAt(main, main.indexOf("parse")), end: positionAt(main, main.indexOf("parse") + 5) } },
      { uri: f.uri(`${folder}/Unused0.ts`), range: {
        start: positionAt(augmentation, augmentation.indexOf("parse")), end: positionAt(augmentation, augmentation.indexOf("parse") + 5),
      } },
    ].sort((a, b) => a.uri.localeCompare(b.uri)))
    assert.equal(f.events().filter(row => row.event === "semantic.worker.started").length, 1)
    assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
  })
