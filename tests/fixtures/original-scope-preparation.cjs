// Observe real compiler Host root calls, and reject only a first cold original
// project build performed by a business command. No product flag imports this.
const fs = require("node:fs"), path = require("node:path"), Module = require("node:module")
const { isMainThread, threadId } = require("node:worker_threads")
if (!isMainThread && process.env.ARKTS_LSP_LOG_DIR) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw Error("isolated scope fixture required")
  const jobs = new (require("node:async_hooks").AsyncLocalStorage)()
  globalThis.__originalScopeTest = {
    run: (message, run) => jobs.run(message, run),
    service(host, run) {
      const roots = host.getScriptFileNames
      let originalPrepared = false
      host.getScriptFileNames = function(...args) {
        const names = Reflect.apply(roots, this, args)
        const sources = names.filter(file => file.startsWith(path.join(directory, "workspace")) && /\.(ets|ts)$/.test(file))
        const job = jobs.getStore()
        if (sources.length > 1) {
          fs.appendFileSync(path.join(directory, "original-scope-builds.ndjson"), JSON.stringify({
            threadId, method: job?.method, id: job?.id, epoch: job?.epoch, sources, originalPrepared,
          }) + "\n")
          if (!originalPrepared && ["define", "diagnose"].includes(job?.method)) {
            throw Error("First original scope build belongs to preparation, not " + job.method)
          }
          originalPrepared = true
        }
        return names
      }
      return run()
    },
  }
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "semantic-worker.cjs") {
      const replace = (needle, value) => {
        if (source.split(needle).length !== 2) throw Error("unique original scope observation required")
        source = source.replace(needle, value)
      }
      source += `\n{const prepare=LegacySemanticEngine.prototype.prepareOpenGroup;
        LegacySemanticEngine.prototype.prepareOpenGroup=async function(document,signal,original){
          if(original && process.env.ARKTS_TEST_ORIGINAL_PREPARATION){
            const fs=require('node:fs'),path=require('node:path');
            const directory=path.dirname(process.env.ARKTS_LSP_LOG_DIR),marker=path.join(directory,'scope-first-entered');
            if(!fs.existsSync(marker)){
              fs.writeFileSync(marker,'entered');const mode=process.env.ARKTS_TEST_ORIGINAL_PREPARATION;
              if(mode==='fail')throw Error('controlled original scope failure');if(mode==='exit')process.exit(72);
              if(mode==='hold'){const end=Date.now()+6000,cell=new Int32Array(new SharedArrayBuffer(4));
                while(!fs.existsSync(path.join(directory,'scope-resume'))){
                  if(Date.now()>end)throw Error('original gate not released');Atomics.wait(cell,0,0,5);
                }
              }
            }
          }
          return Reflect.apply(prepare,this,[document,signal,original]);
        };}\n`;
      source += `\n{if(process.env.ARKTS_TEST_ORIGINAL_PREPARATION==='repeat-miss'){
        LegacySemanticEngine.prototype.define=async function(){throw new SemanticScopePreparationRequired('original')};
      }}\n`;
      const dispatch = "async function dispatch(message, receivedAt) {"
      replace(dispatch, dispatch + "return globalThis.__originalScopeTest.run(message,()=>__scopeDispatch(message,receivedAt));}async function __scopeDispatch(message,receivedAt){")
      const service = "function createLanguageService(host, documentRegistry = createDocumentRegistry(host.useCaseSensitiveFileNames && host.useCaseSensitiveFileNames(), host.getCurrentDirectory()), syntaxOnlyOrLanguageServiceMode) {"
      replace(service, service + "return globalThis.__originalScopeTest.service(host,()=>__scopeService(...arguments));}function __scopeService(host, documentRegistry, syntaxOnlyOrLanguageServiceMode){")
    }
    return Reflect.apply(compile, this, [source, file])
  }
}
