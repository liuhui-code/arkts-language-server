// Test-only monotonic offset in the real parent; no product timers are replaced.
const fs = require("node:fs"), path = require("node:path")
const { isMainThread } = require("node:worker_threads")
if (isMainThread && process.env.ARKTS_LSP_LOG_DIR) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw Error("private clock fixture required")
  const performance = require("node:perf_hooks").performance
  const now = performance.now.bind(performance)
  Object.defineProperty(performance, "now", { configurable: true, value() {
    let offset = 0
    try { offset = JSON.parse(fs.readFileSync(path.join(directory, "parent-clock.json"), "utf8")).offset ?? 0 }
    catch (error) { if (error.code !== "ENOENT") throw error }
    return now() + offset
  } })
}
