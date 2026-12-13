const fs = require("node:fs"), path = require("node:path"), Module = require("node:module")
if (!require("node:worker_threads").isMainThread && process.env.ARKTS_TEST_BACKGROUND_SCOPE_HANDOFF === "1") {
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "semantic-worker.cjs") {
      const signature = "function invoke(request, document, rootUri) {"
      if (source.split(signature).length !== 2) throw Error("unique actual invocation seam required")
      source = source.replace(signature, `async function invoke(request,document,rootUri){
        const value=await handoffInvoke(request,document,rootUri);
        if(request.method==='prepareScope'&&request.args.foreground===true&&!request.args.scope){
          const fs=require('node:fs'),path=require('node:path');
          const marker=path.join(path.dirname(process.env.ARKTS_LSP_LOG_DIR),'background-scope-handoff.json');
          if(!fs.existsSync(marker)){
            const background={...request,args:{scope:'current'},cancelCell:new SharedArrayBuffer(4)};
            let outcome='changed-model';
            try{await handoffInvoke(background,document,rootUri)}catch(error){
              if(!(error instanceof PreparedScopeHandoffPending))throw error;outcome='preparation-pending';
            }
            fs.writeFileSync(marker,JSON.stringify({foreground:request.id,controlledReplay:true,outcome}));
          }
        }
        return value;
      }function handoffInvoke(request, document, rootUri) {`)
    }
    return Reflect.apply(compile, this, [source, file])
  }
}
