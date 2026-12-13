const fs = require("node:fs"), path = require("node:path"), Module = require("node:module")
if (require("node:worker_threads").isMainThread) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR ?? "")
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw Error("isolated navigation fixture required")
  globalThis.__holdNavigationAdmission = async run => {
    fs.writeFileSync(path.join(directory, "navigation-admission-entered"), "entered")
    const deadline = Date.now() + 5000
    while (!fs.existsSync(path.join(directory, "navigation-admission-release"))) {
      if (Date.now() > deadline) throw Error("navigation admission not released")
      await new Promise(resolve => setTimeout(resolve, 5))
    }
    return run()
  }
  const compile = Module.prototype._compile
  Module.prototype._compile = function (source, file) {
    if (path.basename(file) === "server.cjs") source += `\n{
      const join=WorkerGroupPreparation.prototype.join;
      WorkerGroupPreparation.prototype.join=function(...args){
        return args[2] ? globalThis.__holdNavigationAdmission(()=>Reflect.apply(join,this,args))
          : Reflect.apply(join,this,args);
      };
    }\n`
    return Reflect.apply(compile, this, [source, file])
  }
}
