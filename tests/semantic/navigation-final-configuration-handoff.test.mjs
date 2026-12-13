import assert from "node:assert/strict"
import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { createSdkPartialScopeFixture } from "../support/sdk-partial-scope-lsp.mjs"
import { positionAt } from "../support/resident-interactive-lsp.mjs"

for (const owned of [false, true]) test(`final configuration ${owned ? "owned scope" : "legacy"} borrows only completed original observations and retains raw fallback`,
  { timeout: 30_000 }, async t => {
    const { f, folder, main, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
      ARKTS_QUERY_INPUT_CONSISTENCY: "strict-disk",
      ARKTS_TEST_SCOPE_INPUT_OWNER: owned ? "owned" : "legacy",
      NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/final-configuration-handoff.cjs"))}` })
    for (let i = 0; i < 96; i++) fs.writeFileSync(path.join(sourceRoot, `Unused${i}.ts`),
      `import "./Box"\nimport "./Unused${(i + 1) % 96}"\nexport const value${i} = ${i}\n`)
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 20_000)
    for (let i = 0; i < 2; i++) {
      const result = await preparedNavigation(f.session, "textDocument/typeDefinition", {
        textDocument: { uri: f.uri(`${folder}/Main.ets`) }, position: positionAt(main, main.indexOf("GlobalThing") + 1) })
      assert.equal(result.error, undefined, JSON.stringify(result))
      assert.deepEqual(result.result, [{ uri: f.uri(`${folder}/Global.ets`), range: {
        start: { line: 0, character: 6 }, end: { line: 0, character: 17 } } }])
    }
    const rows = fs.readFileSync(path.join(f.directory, "final-configuration-handoff.jsonl"), "utf8")
      .trim().split("\n").map(JSON.parse)
    t.diagnostic(JSON.stringify(rows))
    const initialization = rows.filter(row => row.method === "semanticReadiness" && row.finalCalls === 96)
    assert.ok(initialization.length > 0, "standalone preparation must actually exercise the qualified handoff")
    for (const row of initialization) {
      assert.equal(row.eligible, 96)
      assert.equal(row.leafReads, 96, "the original completed first side is shared, the later raw side remains")
    }
    const groupPreparation = rows.filter(row => row.method === "prepareDocument" && row.finalCalls === 96)
    assert.equal(groupPreparation.length, 1, "the actual group handoff remains separately observable")
    for (const row of groupPreparation) {
      assert.equal(row.eligible, owned ? 96 : 0)
      assert.equal(row.leafReads, owned ? 96 : 192)
    }
    const queries = rows.filter(row => row.method === "typeDefinitions")
    assert.equal(queries.length, 2)
    for (const row of queries) {
      assert.equal(row.finalCalls, 96)
      assert.equal(row.eligible, owned ? 96 : 0, "only an already-completed original member proof can supply the first side")
      assert.equal(row.leafReads, owned ? 96 : 192, "the owned consumer retains the later raw side; the legacy observer retains both")
    }
    assert.equal((await f.session.close()).exit.code, 0)
  })
