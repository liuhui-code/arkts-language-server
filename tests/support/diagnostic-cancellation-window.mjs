import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { setTimeout as delay } from "node:timers/promises"
import { projectRoot } from "./lsp-process.mjs"

/** Keep the real diagnostic active until the pending request's cancellation is observed. */
export function diagnosticCancellationWindow(directory) {
  const release = path.join(directory, "diagnostic-cancellation-release")
  const observed = `${release}.observed`
  return {
    environment: {
      NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --require=${JSON.stringify(path.join(projectRoot,
        "tests/fixtures/diagnostic-cancellation-window.cjs"))}`.trim(),
      ARKTS_TEST_DIAGNOSTIC_CANCELLATION_RELEASE: release,
    },
    async wait() {
      const deadline = performance.now() + 10_000
      while (!fs.existsSync(observed) && performance.now() < deadline) await delay(5)
      assert.ok(fs.existsSync(observed), "the actual Worker diagnostic must enter the controlled window")
      const witness = JSON.parse(fs.readFileSync(observed, "utf8"))
      assert.ok(witness.threadId > 0, "the window belongs to a Worker, not the LSP parent")
      assert.match(witness.caller, /holdTestDiagnosis/)
    },
    release() { fs.writeFileSync(release, "cancel response observed\n") },
  }
}
