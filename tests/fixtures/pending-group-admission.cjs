const fs = require("node:fs")
const path = require("node:path")
const Module = require("node:module")

if (require("node:worker_threads").isMainThread && process.env.ARKTS_LSP_LOG_DIR) {
  const root = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(root).startsWith("arkts-semantic-ready-")) throw Error("isolated fixture required")
  globalThis.__pendingOpenAdmission = async function() {
    if (!fs.existsSync(path.join(root, "hold-group-admission"))
      || fs.existsSync(path.join(root, "release-group-admission"))) return
    fs.writeFileSync(path.join(root, "entered-group-admission"), "entered")
    while (!fs.existsSync(path.join(root, "release-group-admission"))) {
      await new Promise(resolve => setTimeout(resolve, 5))
    }
  }
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "server.cjs") source += `\n{
      const join = WorkerGroupPreparation.prototype.join;
      WorkerGroupPreparation.prototype.join = async function(uri, version, foreground, ...args) {
        if (!foreground) await globalThis.__pendingOpenAdmission();
        return Reflect.apply(join, this, [uri, version, foreground, ...args]);
      };
    }\n`
    return Reflect.apply(compile, this, [source, file])
  }
}
