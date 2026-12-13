const fs = require("node:fs")
const { threadId } = require("node:worker_threads")
const release = process.env.ARKTS_TEST_DIAGNOSTIC_CANCELLATION_RELEASE
const holdMs = Number(process.env.ARKTS_TEST_WORKER_DIAGNOSE_HOLD_MS)

if (threadId > 0 && release && Number.isFinite(holdMs) && holdMs > 0) {
  const original = global.setTimeout
  let gated = false
  global.setTimeout = function (callback, milliseconds, ...args) {
    const caller = !gated && new Error().stack
    if (gated || !caller?.includes("holdTestDiagnosis")) {
      return original(callback, milliseconds, ...args)
    }
    gated = true
    // Only the test's first cooperative checkpoint window is controlled.
    // Missing release remains bounded by the original diagnostic hold budget.
    const deadline = performance.now() + holdMs
    const observed = `${release}.observed`
    fs.writeFileSync(`${observed}.pending`, JSON.stringify({ pid: process.pid, threadId, holdMs, caller }))
    fs.renameSync(`${observed}.pending`, observed)
    const poll = () => {
      if (fs.existsSync(release) || performance.now() >= deadline) return callback(...args)
      original(poll, 5)
    }
    return original(poll, Math.min(5, milliseconds))
  }
}
