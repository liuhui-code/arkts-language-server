const fs = require("node:fs"), path = require("node:path"), Module = require("node:module")
if (!require("node:worker_threads").isMainThread && process.env.ARKTS_LSP_LOG_DIR) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw Error("isolated fixture required")
  const prefix = path.join(directory, "workspace") + path.sep
  const physical = fs.realpathSync.native(path.join(directory, "workspace")) + path.sep
  const owners = new WeakMap(); let nextOwner = 0, job
  globalThis.__scopeOwner = (kind, owner) => {
    if (!owners.has(owner)) owners.set(owner, ++nextOwner)
    if (job) (job.owners ??= []).push({ kind, owner: owners.get(owner) })
  }
  globalThis.__scopeProgram = (program, kind = "completion") => {
    if (job && program) {
      const files = program.getSourceFiles()
      ;(job.programs ??= []).push({ kind, total: files.length,
        project: files.filter(file => file.fileName.startsWith(prefix) || file.fileName.startsWith(physical)).length,
        roots: program.getRootFileNames().length })
    }
    return program
  }
  globalThis.__scopeJob = async (request, run) => {
    const previous = job
    job = { id: request.id, method: request.method }
    try { return await run() }
    finally {
      fs.appendFileSync(path.join(directory, "completion-scope.jsonl"), JSON.stringify(job) + "\n")
      job = previous
    }
  }
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "semantic-worker.cjs") {
      const entry = "async function answerRequest(request) {"
      if (source.split(entry).length !== 2) throw Error("unique actual command required")
      source = source.replace(entry, entry + "return globalThis.__scopeJob(request,()=>__scopeAnswer(request));} async function __scopeAnswer(request) {")
      const helper = "function arktsStructThisCompletionEntries("
      if (source.split(helper).length !== 2) throw Error("unique actual completion consumer required")
      const at = source.indexOf(helper), before = source.slice(0, at), body = source.slice(at)
      const read = "service.getProgram()?.getSourceFile(filePath)"
      if (body.indexOf(read) < 0 || body.indexOf(read) > 400) throw Error("existing Program return seam required")
      source = before + body.replace(read, "globalThis.__scopeProgram(service.getProgram())?.getSourceFile(filePath)")
      const warm = "function measureOfficialCompilerReadiness(service) {"
      if (source.split(warm).length !== 2) throw Error("unique real warmup required")
      const start = source.indexOf(warm), head = source.slice(0, start), tail = source.slice(start)
      const actual = "program = service.getProgram();"
      if (tail.indexOf(actual) < 0 || tail.indexOf(actual) > 800) throw Error("existing warm Program return required")
      source = head + tail.replace(actual, 'program = globalThis.__scopeProgram(service.getProgram(), "warm");')
      source += `\n{
        for (const method of ['complete','semanticReadiness']) {
          const actual=TypeScriptLanguageServiceEngine.prototype[method];
          if(typeof actual!=='function')throw Error('actual engine method required');
          TypeScriptLanguageServiceEngine.prototype[method]=function(...args){
            globalThis.__scopeOwner(method,this); return Reflect.apply(actual,this,args);
          };
        }
      }\n`
    }
    return Reflect.apply(compile, this, [source, file])
  }
}
