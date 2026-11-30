require("./scope-directory-resolution-count.cjs")
const fs = require("node:fs"), path = require("node:path"), Module = require("node:module")
if (!require("node:worker_threads").isMainThread && globalThis.__directoryResolutionCount) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  const output = path.join(directory, "directory-resolution-count.jsonl")
  let currentRequest, held = false
  const write = value => fs.appendFileSync(output, JSON.stringify(value) + "\n")
  const observe = globalThis.__directoryResolutionCount
  globalThis.__directoryResolutionCount = async (request, run) => {
    currentRequest = request
    try { return await observe(request, run) }
    finally {
      write({ kind: "scope-job-revision", id: request.id, methodName: request.method,
        revision: request.requiredRevision })
      currentRequest = undefined
    }
  }
  globalThis.__pauseReadOnlyDiagnostic = file => {
    const request = currentRequest
    if (held || request?.method !== "diagnose" || !/Unused350\.ts$/.test(file)) return false
    const minimum = Number(fs.readFileSync(path.join(directory, "scope-rollback-arm"), "utf8"))
    if (!(minimum > 0) || request.requiredRevision < minimum) return false
    if (!(request.cancelCell instanceof SharedArrayBuffer)) throw Error("actual diagnostic cancellation cell required")
    held = true
    const cell = new Int32Array(request.cancelCell), started = performance.now()
    write({ kind: "scope-rollback-held", id: request.id, revision: request.requiredRevision, file })
    while (Atomics.load(cell, 0) === 0 && performance.now() - started < 2000) Atomics.wait(cell, 0, 0, 10)
    const cancelled = Atomics.load(cell, 0) !== 0
    write({ kind: "scope-rollback-cancelled", id: request.id, cancelled })
    if (!cancelled) throw Error("public foreground request did not cancel the diagnostic")
    return true
  }
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "semantic-worker.cjs") source += `\n{
      const capture = SemanticDocumentStore.prototype.captureDocumentRecord;
      SemanticDocumentStore.prototype.captureDocumentRecord = function(transaction, file) {
        const result = Reflect.apply(capture, this, [transaction, file]);
        if (this.documents.get(file)?.overlay && globalThis.__pauseReadOnlyDiagnostic(file)) this.operationControl.checkpoint();
        return result;
      };
    }\n`
    return Reflect.apply(compile, this, [source, file])
  }
}
