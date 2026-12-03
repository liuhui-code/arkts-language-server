import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { createReadinessFixture } from "./semantic-readiness-lsp.mjs"

export function coldPreparationFixture(t, env = {}) {
  const cleanup = []
  const f = createReadinessFixture({ after: fn => cleanup.push(fn) }, {
    ARKTS_MEMORY_BUDGET_MB: undefined,
    ARKTS_SEMANTIC_REQUEST_TIMEOUT_MS: "1000",
    ARKTS_SEMANTIC_PREPARE_TIMEOUT_MS: "4000",
    ARKTS_SEMANTIC_QUEUE_TRACE: "1",
    NODE_OPTIONS: ["unresponsive-semantic-worker.cjs", "save-during-synchronization.cjs"]
      .map(name => "--require=" + JSON.stringify(path.resolve("tests/fixtures", name))).join(" "),
    ...env,
  })
  const wire = [], record = f.session.transport.recordTranscript.bind(f.session.transport)
  f.session.transport.recordTranscript = (direction, message, bytes) => {
    if (process.env.ARKTS_COLD_PREPARATION_EVIDENCE) wire.push({ at: Date.now(), monotonicMs: performance.now(), direction, message })
    return record(direction, message, bytes)
  }
  t.after(async () => {
    let closed, closeError
    try {
      try { closed = await f.session.close({ timeoutMs: 5000 }) }
      catch (error) { closeError = error }
      if (process.env.ARKTS_COLD_PREPARATION_EVIDENCE) {
        const output = path.join(process.env.ARKTS_COLD_PREPARATION_EVIDENCE, path.basename(f.directory))
        fs.mkdirSync(output, { recursive: true })
        for (const name of fs.readdirSync(f.directory)) {
          if (name === "logs" || /\.(json|ndjson)$/.test(name)) {
            fs.cpSync(path.join(f.directory, name), path.join(output, name), { recursive: true })
          }
        }
        fs.writeFileSync(path.join(output, "transcript.json"), JSON.stringify(f.session.transport.transcriptEntries))
        fs.writeFileSync(path.join(output, "wire.json"), JSON.stringify(wire))
        fs.writeFileSync(path.join(output, "run.json"), JSON.stringify({ test: t.name, node: process.version,
          closed, closeError: closeError?.message }))
      }
    } finally { for (const fn of cleanup.reverse()) await fn() }
    if (closeError) throw closeError
    assert.deepEqual(closed.exit, { code: 0, signal: null })
  })
  return {
    ...f,
    write(name, value) { fs.writeFileSync(path.join(f.directory, name), JSON.stringify(value)) },
    fault(stage, extra = {}) {
      fs.writeFileSync(path.join(f.directory, "unresponsive-fault.json"), JSON.stringify({ stage, remaining: 1, ...extra }))
    },
    definition: () => ({ textDocument: { uri: f.uri("Main.ets") }, position: { line: 1, character: 23 } }),
    async failedInitialization() {
      fs.writeFileSync(path.join(f.directory, "unresponsive-fault.json"), JSON.stringify({ stage: "roots", remaining: 1 }))
      await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
      await f.session.transport.notification("arkts/semanticPreparation", m => m.params.phase === "failed", 8000)
      await until(() => f.events().some(e => e.event === "semantic.worker.recovery.complete"), "initial recovery")
    },
    hold(holdMs = 2000) {
      fs.rmSync(path.join(f.directory, "finite-save-entered.json"), { force: true })
      fs.writeFileSync(path.join(f.directory, "finite-save-sync.json"), JSON.stringify({ remaining: 1, holdMs }))
    },
    entered: () => fs.existsSync(path.join(f.directory, "finite-save-entered.json")),
  }
}

export async function until(check, description, timeoutMs = 7000) {
  const end = performance.now() + timeoutMs
  while (!check()) {
    assert.ok(performance.now() < end, "missing " + description)
    await new Promise(resolve => setTimeout(resolve, 10))
  }
}
