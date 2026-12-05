const fs = require("node:fs"), path = require("node:path"), Module = require("node:module")
if (!require("node:worker_threads").isMainThread && process.env.ARKTS_LSP_LOG_DIR) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw Error("isolated group fixture required")
  const record = row => fs.appendFileSync(path.join(directory, "group-attempts.jsonl"), JSON.stringify(row) + "\n")
  globalThis.__openedGroupPrepare = async (document, run) => {
    record({ event: "entered", uri: document.uri, version: document.version })
    let missing = false, missingGroup = false
    const once = path.join(directory, "group-first-entered")
    if (!fs.existsSync(once)) {
      fs.writeFileSync(once, "entered")
      const mode = process.env.ARKTS_TEST_GROUP_PREPARATION
      missing = mode === "no-program"; missingGroup = mode === "missing-group"
      if (mode === "fail") throw Error("controlled group preparation failure")
      if (mode === "exit") process.exit(72)
      if (mode === "hold" || mode === "hold-shared-route") {
        const end = Date.now() + 6000, cell = new Int32Array(new SharedArrayBuffer(4))
        while (!fs.existsSync(path.join(directory, "group-resume"))) {
          if (Date.now() > end) throw Error("controlled group gate not released")
          Atomics.wait(cell, 0, 0, 5)
        }
      }
    }
    globalThis.__groupMissingProgram = missing
    globalThis.__groupMissingSelection = missingGroup
    try {
      const result = await run()
      record({ event: "returned", uri: document.uri, version: document.version, prepared: result })
      return result
    } finally { globalThis.__groupMissingProgram = false; globalThis.__groupMissingSelection = false }
  }
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "semantic-worker.cjs") {
      source += `\n{const prepare=LegacySemanticEngine.prototype.prepareOpenGroup;
        LegacySemanticEngine.prototype.prepareOpenGroup=function(document,...args){
          return globalThis.__openedGroupPrepare(document,()=>Reflect.apply(prepare,this,[document,...args]));
        }
        const select=SemanticGroups.prototype.select;
        SemanticGroups.prototype.select=function(...args){return globalThis.__groupMissingSelection?undefined:Reflect.apply(select,this,args)};
        const measure=TypeScriptLanguageServiceEngine.prototype.measureCompilerReadiness;
        TypeScriptLanguageServiceEngine.prototype.measureCompilerReadiness=function(...args){
          if(!globalThis.__groupMissingProgram)return Reflect.apply(measure,this,args);
          const get=this.service.getProgram;this.service.getProgram=()=>undefined;
          try{return Reflect.apply(measure,this,args)}finally{this.service.getProgram=get}
        };
        }\n`
    }
    return Reflect.apply(compile, this, [source, file])
  }
}

if (require("node:worker_threads").isMainThread && process.env.ARKTS_LSP_LOG_DIR
  && process.env.ARKTS_TEST_GROUP_PREPARATION === "late-parent") {
  const threads = require("node:worker_threads"), NativeWorker = threads.Worker
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw Error("isolated parent fixture required")
  let firstWorker
  threads.Worker = class extends NativeWorker {
    constructor(file, ...args) {
      super(file, ...args)
      if (String(file).endsWith("semantic-worker.cjs") && !firstWorker) firstWorker = this
    }
  }
  globalThis.__lateGroupReply = async (input, task) => {
    const value = await task
    const marker = path.join(directory, "group-parent-held")
    if (input.method !== "prepareDocument" || fs.existsSync(marker)) return value
    fs.writeFileSync(marker, "terminal received, owner continuation delayed")
    void firstWorker.terminate()
    const end = Date.now() + 6000
    while (!fs.existsSync(path.join(directory, "group-parent-release"))) {
      if (Date.now() > end) throw Error("late parent continuation not released")
      await new Promise(resolve => setTimeout(resolve, 10))
    }
    return value
  }
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "server.cjs") source += `\n{
      const request=SemanticWorkerRecycle.prototype.request;
      SemanticWorkerRecycle.prototype.request=function(root,input,...args){
        return globalThis.__lateGroupReply(input,Reflect.apply(request,this,[root,input,...args]));
      };
    }\n`
    return Reflect.apply(compile, this, [source, file])
  }
}

if (require("node:worker_threads").isMainThread && process.env.ARKTS_LSP_LOG_DIR
  && ["force-route", "hold-shared-route"].includes(process.env.ARKTS_TEST_GROUP_PREPARATION)) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw Error("isolated routing fixture required")
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "server.cjs") source += process.env.ARKTS_TEST_GROUP_PREPARATION === "force-route"
      ? "\nworkerPreparationGroup=(_resolver,document)=>document.uri;\n"
      : `\n{const opened=WorkerGroupPreparation.prototype.opened;
        WorkerGroupPreparation.prototype.opened=function(document){const result=Reflect.apply(opened,this,[document]);
          if(document.uri.endsWith('/Outside.ets'))require('node:fs').writeFileSync(${JSON.stringify(path.join(directory, "group-outside-opened"))},'opened');return result};}\n`
    return Reflect.apply(compile, this, [source, file])
  }
}
