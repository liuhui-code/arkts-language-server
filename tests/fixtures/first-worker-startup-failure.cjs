// One real Worker bootstrap failure, independent of every product deadline.
const fs = require("node:fs"), path = require("node:path")
if (!require("node:worker_threads").isMainThread && process.env.ARKTS_LSP_LOG_DIR) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw Error("private startup failure fixture required")
  const marker = path.join(directory, "first-startup-failure.json")
  if (!fs.existsSync(marker)) {
    fs.writeFileSync(marker, JSON.stringify({ at: Date.now(), injected: true }))
    throw Error("Controlled first Worker bootstrap failure")
  }
}
