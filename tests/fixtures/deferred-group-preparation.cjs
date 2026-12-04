// Fix the didOpen-before-automatic-preparation interleaving in an isolated LSP child.
const path = require("node:path"), Module = require("node:module")
if (require("node:worker_threads").isMainThread && process.env.ARKTS_TEST_DEFER_OPEN_PREPARATION === "1") {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR ?? "")
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw Error("isolated preparation fixture required")
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "server.cjs") source += "\nWorkerGroupPreparation.prototype.schedule=function(){};\n"
    return Reflect.apply(compile, this, [source, file])
  }
}
