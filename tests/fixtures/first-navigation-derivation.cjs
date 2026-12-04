const fs = require("node:fs"), path = require("node:path"), Module = require("node:module")
if (!require("node:worker_threads").isMainThread && process.env.ARKTS_LSP_LOG_DIR) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw Error("isolated derivation fixture required")
  const jobs = new (require("node:async_hooks").AsyncLocalStorage)()
  const open = fs.openSync
  fs.openSync = function(file, ...args) {
    const row = jobs.getStore()
    if (row && file === path.join(directory, "sdk", "ets", "component", "common.d.ts")) row.sdkOpens++
    return Reflect.apply(open, this, [file, ...args])
  }
  let membership = false
  const resolve = path.resolve
  path.resolve = function(...args) {
    const row = jobs.getStore()
    if (row && membership && typeof args[0] === "string" && /[\\/]Unused\d+\.ts$/.test(args[0])) row.memberNormalizations++
    return Reflect.apply(resolve, this, args)
  }
  globalThis.__navigationDerivation = {
    async request(input, run) {
      const row = { method: input.method, id: input.id, globals: 0, bindingScans: 0, sdkOpens: 0, memberNormalizations: 0, graphChecks: 0, graphMs: 0 }
      try { return await jobs.run(row, run) }
      finally { fs.appendFileSync(path.join(directory, "navigation-derivation.jsonl"), JSON.stringify(row) + "\n") }
    },
    globals() { const row = jobs.getStore(); if (row) row.globals++ },
    bindings() { const row = jobs.getStore(); if (row) row.bindingScans++ },
    membership(run) { const before = membership; membership = true; try { return run() } finally { membership = before } },
    graph(run) {
      const row = jobs.getStore(), started = performance.now()
      try { return run() } finally { if (row) { row.graphChecks++; row.graphMs += performance.now() - started } }
    },
  }
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "semantic-worker.cjs") {
      const signature = "async function answerRequest(request) {"
      if (source.split(signature).length !== 2) throw Error("unique public Worker answer seam required")
      source = source.replace(signature, signature + "return globalThis.__navigationDerivation.request(request,()=>__navigationAnswer(request));}async function __navigationAnswer(request){")
      source += `\n{const globals=independentMandatoryGlobals;
        independentMandatoryGlobals=function(...args){globalThis.__navigationDerivation.globals();return globals(...args)};
        const bindings=ScopeModuleBindings.prototype.collectStaleSources;
        ScopeModuleBindings.prototype.collectStaleSources=function(...args){globalThis.__navigationDerivation.bindings();return Reflect.apply(bindings,this,args)};
        const membership=TypeScriptLanguageServiceEngine.prototype.updateProjectMembership;
        TypeScriptLanguageServiceEngine.prototype.updateProjectMembership=function(...args){return globalThis.__navigationDerivation.membership(()=>Reflect.apply(membership,this,args))};
        const current=ScopeDependencyGraph.prototype.currentNodes;
        ScopeDependencyGraph.prototype.currentNodes=function(...args){return globalThis.__navigationDerivation.graph(()=>Reflect.apply(current,this,args))};}\n`
    }
    return Reflect.apply(compile, this, [source, file])
  }
}
