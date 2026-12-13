import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"
import assert from "node:assert/strict"
import path from "node:path"
import fs from "node:fs"
import test from "node:test"
import { pathToFileURL } from "node:url"
import { coldPreparationFixture, until } from "../support/cold-preparation-fixture.mjs"

function fixture(t) {
  return coldPreparationFixture(t, {
    ARKTS_SEMANTIC_PREPARE_TIMEOUT_MS: undefined,
    ARKTS_SEMANTIC_REQUEST_TIMEOUT_MS: undefined,
    NODE_OPTIONS: ["unresponsive-semantic-worker.cjs", "save-during-synchronization.cjs", "preparation-parent-clock.cjs"]
      .map(name => "--require=" + JSON.stringify(path.resolve("tests/fixtures", name))).join(" "),
  })
}

test("a 1800-second preparation budget leaves the three-recovery limit and 180-second half-open frequency window unchanged",
  { timeout: 25_000 }, async t => {
    const f = fixture(t)
    f.hold(2500) // Preparation duration must not shift the recovery-rate clock.
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete")
    for (let i = 1; i <= 4; i++) {
      f.fault("exit")
      await until(() => i < 4 ? f.events().filter(e => e.event === "semantic.worker.recovery.complete").length === i
        : f.events().some(e => e.event === "semantic.worker.recovery.stopped"), "failure " + i)
    }
    assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 4)
    const lifetime = fs.readFileSync(path.join(f.directory, "worker-lifetime.ndjson"), "utf8").trim().split("\n").map(JSON.parse)
    const first = lifetime.find(event => event.event === "exited").at
    t.diagnostic(JSON.stringify({ firstCreatedAt: lifetime[0].at, firstFailureAt: first }))
    f.session.openDocument({ uri: f.uri("Main.ets"), version: 1, text: "// corrected\n" + f.sources["Main.ets"] })
    f.fault("none", { remaining: 0, clockOffset: first + 179_000 - Date.now() })
    const query = { ...f.definition(), position: { line: 2, character: 23 } }
    assert.equal((await preparedNavigation(f.session, "textDocument/definition", query)).result, null)
    await f.session.transport.notification("arkts/navigationPreparation", m => m.params.phase === "failed")
    assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 4)
    f.fault("none", { remaining: 0, clockOffset: first + 181_000 - Date.now() })
    const recovered = await preparedNavigation(f.session, "textDocument/definition", query)
    assert.equal(recovered.result?.[0]?.uri, f.uri("Unopened.ets"), JSON.stringify({ recovered,
      lifecycle: f.events().filter(e => /recovery|unresponsive|failed/.test(e.event)).slice(-12) }))
    assert.equal(f.events().filter(e => e.event === "semantic.worker.recovery.half-open").length, 1)
    assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 5)
  })

test("an ordinary definition retains its absolute 30-second execution deadline",
  { timeout: 10_000 }, async t => {
    const f = fixture(t)
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete")
    assert.equal((await preparedNavigation(f.session, "textDocument/definition", f.definition())).result?.[0]?.uri, f.uri("Unopened.ets"))
    f.fault("checker", { method: "define", forceChecker: true })
    const response = preparedNavigation(f.session, "textDocument/definition", f.definition())
    await until(() => fs.existsSync(path.join(f.directory, "unresponsive-entered.json")), "ordinary checker execution")
    f.write("parent-clock.json", { offset: 30_001 })
    assert.ok((await response).error)
    const timeout = f.events().find(e => e.event === "semantic.worker.unresponsive")
    assert.equal(timeout.method, "define")
    assert.equal(timeout.reason, "execution-deadline")
    assert.equal(timeout.limitMs, 30_000)
    assert.equal(timeout.preparation, false)
  })

test("read-only readiness retains its previous 180-second execution budget without receiving the 1800-second prepare budget",
  { timeout: 10_000 }, async t => {
    const f = fixture(t)
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "complete")
    f.fault("terminal", { method: "semanticReadiness" })
    const response = f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: false })
    await until(() => fs.existsSync(path.join(f.directory, "unresponsive-entered.json")), "read-only terminal withheld")
    f.write("parent-clock.json", { offset: 30_001 })
    // Give the unchanged 25ms parent watchdog two real sampling turns.
    await new Promise(resolve => setTimeout(resolve, 60))
    assert.equal(f.events().filter(e => e.event === "semantic.worker.unresponsive").length, 0,
      "this task historically has 180s, not the ordinary 30s budget")
    f.write("parent-clock.json", { offset: 180_001 })
    assert.ok((await response).error)
    const timeout = f.events().find(e => e.event === "semantic.worker.unresponsive")
    assert.equal(timeout.preparation, false)
    assert.equal(timeout.reason, "execution-deadline")
    assert.equal(timeout.limitMs, 180_000)
  })

test("a second root's posted preparation retains the 180-second queue deadline while the first is executing",
  { timeout: 10_000 }, async t => {
    const f = fixture(t)
    const second = path.join(f.directory, "second")
    fs.mkdirSync(second)
    for (const [file, text] of Object.entries(f.sources)) fs.writeFileSync(path.join(second, file), text)
    const secondUri = pathToFileURL(second).href
    f.hold(1200)
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } }, workspaceFolders: [
      { uri: f.rootUri, name: "first" }, { uri: secondUri, name: "second" },
    ] })
    await until(f.entered, "first root preparation")
    const response = preparedNavigation(f.session, "textDocument/definition", {
      ...f.definition(), textDocument: { uri: secondUri + "/Main.ets" },
    })
    await until(() => f.events().some(e => e.event === "semantic.queue.send.returned"
      && e.rootUri === secondUri && e.method === "semanticReadiness"), "second root posted preparation")
    f.write("parent-clock.json", { offset: 181_000 })
    assert.equal((await response).result, null)
    const timeout = f.events().find(e => e.event === "semantic.worker.unresponsive")
    assert.equal(timeout.reason, "queue-deadline")
    assert.equal(timeout.preparation, true)
    assert.equal(timeout.limitMs, 180_000)
    assert.equal(timeout.executionLimitMs, 1_800_000)
    assert.equal(timeout.executionMs, 0)
  })

test("the default real preparation may execute beyond 180 seconds without extending ordinary deadlines",
  { timeout: 10_000 }, async t => {
    const f = fixture(t)
    f.hold(1200)
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await until(f.entered, "prepare execution")
    f.write("parent-clock.json", { offset: 181_000 })
    const terminal = await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase !== "started", 5000)
    assert.equal(terminal.params.phase, "complete", JSON.stringify(terminal))
    assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 1)
    const response = await preparedNavigation(f.session, "textDocument/definition", f.definition())
    assert.equal(response.result?.[0]?.uri, f.uri("Unopened.ets"))
  })

test("the default real preparation still retires its Worker at the absolute 1800-second execution limit",
  { timeout: 10_000 }, async t => {
    const f = fixture(t)
    f.write("finite-save-sync.json", { remaining: 1, endless: true })
    await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
    await until(f.entered, "nonreturning prepare execution")
    f.write("parent-clock.json", { offset: 1_800_001 })
    await until(() => f.events().some(e => e.event === "semantic.worker.unresponsive"), "absolute preparation deadline")
    const timeout = f.events().find(e => e.event === "semantic.worker.unresponsive")
    assert.equal(timeout.method, "semanticReadiness")
    assert.equal(timeout.reason, "execution-deadline")
    assert.equal(timeout.limitMs, 1_800_000)
    await until(() => f.events().some(e => e.event === "semantic.worker.recovery.complete"), "bounded recovery")
    assert.equal((await preparedNavigation(f.session, "textDocument/definition", f.definition())).result?.[0]?.uri, f.uri("Unopened.ets"))
    assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 2)
  })
