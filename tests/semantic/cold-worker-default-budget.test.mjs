import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"
import assert from "node:assert/strict"
import path from "node:path"
import test from "node:test"
import { coldPreparationFixture, until } from "../support/cold-preparation-fixture.mjs"

test("first Worker bootstrap failure followed by direct definition permits finite 31-second preparation under original business defaults",
  { timeout: 45_000 }, async t => {
    const f = coldPreparationFixture(t, {
      ARKTS_SEMANTIC_REQUEST_TIMEOUT_MS: undefined,
      ARKTS_SEMANTIC_PREPARE_TIMEOUT_MS: undefined,
      NODE_OPTIONS: ["unresponsive-semantic-worker.cjs", "save-during-synchronization.cjs", "first-worker-startup-failure.cjs"]
        .map(name => "--require=" + JSON.stringify(path.resolve("tests/fixtures", name))).join(" "),
    })
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "failed", 5000)
    await until(() => f.events().some(e => e.event === "semantic.worker.recovery.complete"), "bootstrap recovery")
    f.hold(31_000)
    const response = await preparedNavigation(f.session, "textDocument/definition", f.definition(), { timeoutMs: 40_000 })
    assert.equal(response.result?.[0]?.uri, f.uri("Unopened.ets"), JSON.stringify(response))
    assert.equal(f.events().filter(e => e.event === "semantic.worker.unresponsive").length, 0)
    assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 2)
    const preparation = f.events().find(e => e.event === "semantic.preparation.complete" && e.origin === "foreground")
    assert.ok(preparation?.durationMs >= 31_000)
  })
