const fs = require("node:fs"), path = require("node:path"), Module = require("node:module")
if (!require("node:worker_threads").isMainThread && process.env.ARKTS_LSP_LOG_DIR) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw Error("private fixture required")
  const maps = new WeakSet(), iterator = Map.prototype[Symbol.iterator]
  let active = false, enumerations = 0
  Map.prototype[Symbol.iterator] = function(...args) {
    if (active && maps.has(this)) enumerations++
    return Reflect.apply(iterator, this, args)
  }
  globalThis.__closedFactMaps = witness => { maps.add(witness.identities); maps.add(witness.pathIdentities) }
  globalThis.__closedFactRequest = async (request, run) => {
    active = request.method === "typeDefinitions"; enumerations = 0
    try { return await run() }
    finally {
      fs.appendFileSync(path.join(directory, "closed-fact-entries.ndjson"),
        JSON.stringify({ method: request.method, id: request.id, enumerations }) + "\n")
      active = false
    }
  }
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "semantic-worker.cjs") {
      const marker = "async function answerRequest(request) {"
      if (source.split(marker).length !== 2) throw Error("unique request observer required")
      source = source.replace(marker, "async function answerRequest(request) { return globalThis.__closedFactRequest(request,()=>observeClosedFacts(request)) } async function observeClosedFacts(request) {")
      source += `\n{
        const freshness=LoadedConfigurationWitness.prototype.freshness;
        LoadedConfigurationWitness.prototype.freshness=function(...args){
          if(/ScopeModuleBindings|ScopeSourceBoundaries|ScopeDependencyGraph/.test(new Error().stack))globalThis.__closedFactMaps(this);
          return Reflect.apply(freshness,this,args)
        };
      }\n`
    }
    return Reflect.apply(compile, this, [source, file])
  }
}
