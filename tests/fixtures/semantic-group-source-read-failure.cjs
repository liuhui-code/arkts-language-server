const fs = require("node:fs")
const path = require("node:path")
const { isMainThread, threadId } = require("node:worker_threads")

if (!isMainThread && process.env.ARKTS_LSP_LOG_DIR) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw new Error("private group recovery fixture required")
  const open = fs.openSync
  let failedOwner
  const Module = require("node:module"), compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "semantic-worker.cjs") source += `\n{
      const load = TypeScriptLazySnapshots.prototype.load;
      TypeScriptLazySnapshots.prototype.load = function(...args) {
        const previous = globalThis.__faultLazyOwner; globalThis.__faultLazyOwner=this;
        try { return Reflect.apply(load,this,args) } finally { globalThis.__faultLazyOwner=previous }
      }
    }`
    return Reflect.apply(compile,this,[source,file])
  }
  fs.openSync = function (file, ...args) {
    const stack = new Error().stack ?? ""
    if (!fs.existsSync(path.join(directory, "release-group-source-read-failure"))
      && (!failedOwner || failedOwner === globalThis.__faultLazyOwner) && String(file).endsWith("/a/src/main/ets/ZRecovered.ets")
      && stack.includes("TypeScriptLazySnapshots.load")) {
      failedOwner = globalThis.__faultLazyOwner
      if (!failedOwner) throw Error("actual failing snapshot owner required")
      fs.writeFileSync(path.join(directory, "group-source-read-failure.json"), JSON.stringify({
        file: String(file), pid: process.pid, threadId, stack }))
      throw Object.assign(new Error("private fixture transient source read failure"), { code: "EIO" })
    }
    return open.call(this, file, ...args)
  }
}
