import assert from "node:assert/strict"
import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { createSdkPartialScopeFixture } from "../support/sdk-partial-scope-lsp.mjs"
import { positionAt } from "../support/resident-interactive-lsp.mjs"

for (const consistency of [undefined, "strict-disk"]) test(`hot navigation reuses original versioned fact entries with current inputs (${consistency ?? "snapshot"})`,
  { timeout: 40_000 }, async t => {
    const { f, folder, sourceRoot, main } = createSdkPartialScopeFixture(t, undefined, { ARKTS_QUERY_INPUT_CONSISTENCY: consistency,
      NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/closed-fact-entry-iteration.cjs"))}` })
    for (let i = 0; i < 96; i++) fs.writeFileSync(path.join(sourceRoot, `Unused${i}.ts`),
      `import "./Box"\nimport "./Unused${(i + 1) % 96}"\nexport const value${i} = ${i}\n`)
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 20_000)
    const params = { textDocument: { uri: f.uri(`${folder}/Main.ets`) },
      position: positionAt(main, main.indexOf("GlobalThing") + 1) }
    for (let i = 0; i < 3; i++) {
      const answer = await preparedNavigation(f.session, "textDocument/typeDefinition", params)
      assert.equal(answer.error, undefined, JSON.stringify(answer))
      assert.deepEqual(answer.result, [{ uri: f.uri(`${folder}/Global.ets`), range: {
        start: { line: 0, character: 6 }, end: { line: 0, character: 17 } } }])
    }
    const rows = fs.readFileSync(path.join(f.directory, "closed-fact-entries.ndjson"), "utf8")
      .trim().split("\n").map(JSON.parse).filter(row => row.method === "typeDefinitions")
    t.diagnostic(JSON.stringify(rows))
    assert.equal(rows.length, 3)
    assert.equal(rows.at(-1).enumerations, 0, "unchanged declared load facts must not be copied into new arrays on every query/final scan")
    fs.writeFileSync(path.join(sourceRoot, "Global.ets"), "class ChangedThing { selected: number = 1 }\n")
    if (consistency === undefined) f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
      params: { changes: [{ uri: f.uri(`${folder}/Global.ets`), type: 2 }] } })
    const fresh = await f.session.request("textDocument/typeDefinition", params)
    if (fresh.error) assert.equal(fresh.error.code, -32803, JSON.stringify(fresh))
    else assert.deepEqual(fresh.result, [])
    const recovered = await preparedNavigation(f.session, "textDocument/typeDefinition", params)
    assert.equal(recovered.error, undefined, JSON.stringify(recovered))
    assert.deepEqual(recovered.result, [])
    assert.equal(f.events().filter(row => row.event === "semantic.worker.started").length, 1)
    assert.equal((await f.session.close()).exit.code, 0)
  })
