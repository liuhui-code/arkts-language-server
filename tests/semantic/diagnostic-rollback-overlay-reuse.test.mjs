import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"
import { completeLogEvents } from "../support/complete-log-events.mjs"
import { createSdkPartialScopeFixture } from "../support/sdk-partial-scope-lsp.mjs"
import { positionAt } from "../support/resident-interactive-lsp.mjs"

for (const consistency of [undefined, "strict-disk"])
for (const owned of [true, false]) test(`cancelled read-only diagnostic retains overlay facts (owned=${owned}, ${consistency ?? "snapshot"})`,
  { timeout: 30_000 }, async t => {
    const { f, folder, sourceRoot, main } = createSdkPartialScopeFixture(t, undefined, { ARKTS_QUERY_INPUT_CONSISTENCY: consistency,
      NODE_OPTIONS: "--require=" + JSON.stringify(path.resolve("tests/fixtures/scope-diagnostic-rollback-gate.cjs")),
      ARKTS_TEST_UNOWNED_OVERLAY_STATE: owned ? "0" : "1",
    })
    for (let i = 0; i < 400; i++) fs.writeFileSync(path.join(sourceRoot, `Unused${i}.ts`),
      `export const value${i} = ${i}\n`)
    const arm = path.join(f.directory, "scope-rollback-arm"), file = path.join(f.directory, "directory-resolution-count.jsonl")
    fs.writeFileSync(arm, "0")
    const rows = () => fs.existsSync(file) ? completeLogEvents(file) : []
    const wait = async (observe, message) => {
      const deadline = performance.now() + 5000
      while (true) {
        const found = observe()
        if (found) return found
        assert.ok(performance.now() < deadline, message)
        await new Promise(resolve => setTimeout(resolve, 5))
      }
    }
    let queries = 0
    const query = async () => {
      const expected = ++queries
      const before = rows().filter(row => row.method === "typeDefinitions").length
      const response = await preparedNavigation(f.session, "textDocument/typeDefinition", {
        textDocument: { uri: f.uri(`${folder}/Main.ets`) }, position: positionAt(main, main.indexOf("GlobalThing") + 1),
      })
      assert.equal(response.error, undefined, JSON.stringify(response))
      assert.deepEqual(response.result, [{ uri: f.uri(`${folder}/Global.ets`), range: {
        start: { line: 0, character: 6 }, end: { line: 0, character: 17 } } }])
      return wait(() => {
        const attempts = rows().filter(row => row.method === "typeDefinitions")
        const latest = attempts.slice(before)
        assert.ok(latest.length <= 2, "at most one typed preparation handoff per public query")
        assert.ok(latest.every(row => row.ok === true || row.errorCode === "group-preparation-required"),
          "a refused cold attempt cannot be counted as successful semantic work")
        if (expected === 3) assert.ok(latest.every(row => row.ok === true),
          "a cancelled read-only diagnostic cannot revoke the target's prepared model")
        const observed = attempts.filter(row => row.ok === true)
        assert.ok(observed.length <= expected, "one successful semantic job per exact public query")
        return observed.length === expected ? observed[expected - 1] : undefined
      }, "the exact public query must finish its observation")
    }
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete", 20_000)
    await query()
    const uri = f.uri(`${folder}/Unused350.ts`), original = fs.readFileSync(path.join(sourceRoot, "Unused350.ts"), "utf8")
    f.session.openDocument({ uri, version: 1, text: original })
    await f.session.transport.notification("textDocument/publishDiagnostics", m => m.params.uri === uri && m.params.version === 1, 5000)
    const warm = await query()
    const revision = await wait(() => rows().find(row => row.kind === "scope-job-revision" && row.id === warm.id),
      "the warm query must expose its actual applied revision")
    fs.writeFileSync(arm, String(revision.revision + 1))
    f.session.transport.send({ jsonrpc: "2.0", method: "textDocument/didSave", params: { textDocument: { uri } } })
    const held = await wait(() => rows().find(row => row.kind === "scope-rollback-held"), "save must schedule a real diagnostic preparation")
    assert.equal(rows().some(row => row.kind === "scope-rollback-cancelled" && row.id === held.id), false,
      "the diagnostic must still be held before the foreground request cancels it")
    const after = await query()
    const cancelled = await wait(() => rows().find(row => row.kind === "scope-rollback-cancelled" && row.id === held.id),
      "the actual shared cancellation cell must be observed")
    assert.equal(cancelled.cancelled, true)
    assert.equal(after.roleTokenLookups, 0, "read-only cache rollback cannot invent an overlay mutation")
    assert.equal(after.roleParses, 0)
    assert.equal(after.sourceReads, 0)
    if (consistency === "strict-disk") assert.ok(after.leafStats >= 800, "physical current/final proofs remain independent")
    else assert.equal(after.leafStats, 0, "diagnostic rollback must preserve the original committed input state")
    assert.equal(fs.readFileSync(path.join(sourceRoot, "Unused350.ts"), "utf8"), original)
    assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 1)
    assert.equal(f.events().filter(event => event.event === "semantic.worker.recovery.complete").length, 0)
    assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
  })
