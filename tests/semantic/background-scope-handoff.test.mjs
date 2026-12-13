import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { createReadinessFixture } from "../support/semantic-readiness-lsp.mjs"

test("a late background scope preparation cannot shrink the foreground original handoff", { timeout: 30000 }, async t => {
  const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
    ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "0", ARKTS_TEST_MEMBERSHIP_FIRST_SOURCE: "Repair.ts",
    ARKTS_TEST_BACKGROUND_SCOPE_HANDOFF: "1",
    NODE_OPTIONS: ["background-scope-handoff.cjs", "partial-initialization-observation.cjs"]
      .map(name => "--require=" + JSON.stringify(path.resolve("tests/fixtures", name))).join(" ") })
  const source = f.sources["Main.ets"] + "unknownMember()\n", file = path.join(f.workspace, "Repair.ts")
  fs.writeFileSync(path.join(f.workspace, "Main.ets"), source)
  fs.writeFileSync(file, " ".repeat(4 * 1024 * 1024 + 1))
  await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
  await f.session.transport.notification("arkts/semanticPreparation", message => message.params.phase === "complete", 10000)
  f.session.openDocument({ uri: f.uri("Main.ets"), version: 1, text: source })
  await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: true })
  const params = { textDocument: { uri: f.uri("Main.ets") }, position: { line: 2, character: 3 } }
  // Implementations explicitly owns the original domain. A missing definition
  // alone must no longer cause the original-scope handoff under test here.
  const unavailable = await f.session.request("textDocument/implementation", params)
  assert.ok(unavailable.error, JSON.stringify(unavailable))
  fs.writeFileSync(file, "declare function unknownMember(): number\n")
  const prepared = await f.session.request("textDocument/implementation", params)
  assert.equal(prepared.error, undefined, JSON.stringify(prepared))
  const result = await preparedNavigation(f.session, "textDocument/definition", params)
  const witness = JSON.parse(fs.readFileSync(path.join(f.directory, "background-scope-handoff.json"), "utf8"))
  assert.equal(witness.controlledReplay, true)
  assert.equal(witness.outcome, "preparation-pending", "background execution must defer while the foreground scope lease is active")
  assert.equal(result.error, undefined, JSON.stringify(result))
  const expected = [{ uri: f.uri("Repair.ts"), range: {
    start: { line: 0, character: 17 }, end: { line: 0, character: 30 } } }]
  assert.deepEqual(result.result, expected)
  assert.deepEqual((await preparedNavigation(f.session, "textDocument/definition", params)).result, expected)
  f.session.changeDocument({ uri: f.uri("Main.ets"), version: 2, text: source })
  const diagnostics = await f.session.transport.notification("textDocument/publishDiagnostics",
    message => message.params.uri === f.uri("Main.ets") && message.params.version === 2, 10000)
  assert.deepEqual(diagnostics.params.diagnostics, [], "normal diagnostics remain usable after the foreground consumer settles")
  assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 1)
})
