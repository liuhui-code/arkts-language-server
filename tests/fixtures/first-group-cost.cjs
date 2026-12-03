const fs = require("node:fs"), path = require("node:path"), Module = require("node:module")
if (!require("node:worker_threads").isMainThread && process.env.ARKTS_LSP_LOG_DIR) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw Error("isolated group fixture required")
  let request, selecting = false
  const noise = file => typeof file === "string" && /[\\/]Unused\d+\.ts$/u.test(file)
  const lstat = fs.lstatSync
  fs.lstatSync = function(file, ...args) {
    if (request && noise(file)) request.unrelatedLstat++
    return Reflect.apply(lstat, this, [file, ...args])
  }
  globalThis.__firstGroupNormalize = file => {
    if (request && selecting && noise(file)) request.unrelatedNormalization++
  }
  globalThis.__firstGroupRequest = async (input, run) => {
    request = { id: input.id, method: input.method, unrelatedNormalization: 0, unrelatedLstat: 0, selections: [] }
    try { return await run() }
    finally {
      fs.appendFileSync(path.join(directory, "first-group-cost.jsonl"), JSON.stringify(request) + "\n")
      request = undefined
    }
  }
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "semantic-worker.cjs") {
      const replace = (from, to) => {
        if (source.split(from).length !== 2) throw Error("unique first group seam required: " + from)
        source = source.replace(from, to)
      }
      replace("function resolvedPathIdentity(filePath) {", "function resolvedPathIdentity(filePath) {globalThis.__firstGroupNormalize(filePath);")
      replace("async function answerRequest(request) {", "async function answerRequest(request) {return globalThis.__firstGroupRequest(request,()=>firstGroupAnswer(request))} async function firstGroupAnswer(request) {")
      source += `\n{
        const roots=ScopeDependencyGraph.prototype.roots;
        ScopeDependencyGraph.prototype.roots=function(allowed){
          return globalThis.__firstGroupSelection(allowed.length,this.nodes.size,()=>Reflect.apply(roots,this,[allowed]));
        };
      }\n`
    }
    return Reflect.apply(compile, this, [source, file])
  }
  globalThis.__firstGroupSelection = (allowed, nodes, run) => {
    const previous = selecting
    selecting = true
    if (request) request.selections.push({ allowed, nodes })
    try { return run() } finally { selecting = previous }
  }
}
