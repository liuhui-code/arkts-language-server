const fs = require("node:fs")
const path = require("node:path")
const Module = require("node:module")
const { isMainThread, threadId } = require("node:worker_threads")

if (!isMainThread && process.env.ARKTS_LSP_LOG_DIR) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw Error("private SDK fixture required")
  const scopes = new WeakMap(); let nextScope = 0
  globalThis.__sdkCandidateScope = scope => {
    if (!scope) return null
    if (!scopes.has(scope)) scopes.set(scope, ++nextScope)
    return scopes.get(scope)
  }
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "semantic-worker.cjs") {
      const signature = "  sdkCandidate(name, find) {"
      if (source.split(signature).length !== 2) throw Error("unique SDK resolution observer required")
      source = source.replace(signature, signature + "globalThis.__sdkScope = globalThis.__sdkCandidateScope(this.active);")
    }
    return Reflect.apply(compile, this, [source, file])
  }
  const exists = fs.existsSync
  fs.existsSync = function(file, ...args) {
    const result = Reflect.apply(exists, this, [file, ...args])
    if (typeof file === "string" && path.basename(file) === "@ohos.shared.d.ts"
      && file.startsWith(path.join(directory, "sdk") + path.sep)) {
      fs.appendFileSync(path.join(directory, "sdk-module-candidates.jsonl"),
        JSON.stringify({ file, result, threadId, scope: globalThis.__sdkScope }) + "\n")
    }
    return result
  }
}
