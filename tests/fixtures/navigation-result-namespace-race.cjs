const fs = require("node:fs")
const path = require("node:path")
const { threadId } = require("node:worker_threads")
const arm = process.env.ARKTS_TEST_RESULT_NAMESPACE_RACE
if (threadId > 0 && arm) {
  const original = fs.realpathSync.native
  let control, count = 0, witness
  fs.realpathSync.native = function (file, ...args) {
    const physical = original.call(this, file, ...args)
    if (!control && fs.existsSync(arm)) control = JSON.parse(fs.readFileSync(arm, "utf8"))
    if (!control || typeof file !== "string" || path.resolve(file) !== control.target) return physical
    const caller = new Error().stack
    if (!caller?.includes("sourceNamespaceCurrent")) return physical
    count++
    if (count === 1) {
      const before = fs.statSync(file)
      fs.renameSync(file, control.outside)
      fs.symlinkSync(control.outside, file)
      const after = fs.statSync(file)
      witness = { pid: process.pid, threadId, caller, beforePhysical: physical,
        afterPhysical: original.call(this, file), beforeIdentity: [before.dev, before.ino],
        afterIdentity: [after.dev, after.ino] }
    }
    fs.writeFileSync(control.observed, JSON.stringify({ ...witness, namespaceChecks: count }))
    return physical
  }
}
