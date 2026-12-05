const fs=require('node:fs'),path=require('node:path'),Module=require('node:module')
if(!require('node:worker_threads').isMainThread&&process.env.ARKTS_LSP_LOG_DIR){
 const directory=path.dirname(process.env.ARKTS_LSP_LOG_DIR)
 if(!path.basename(directory).startsWith('arkts-semantic-ready-'))throw Error('isolated group observation required')
 globalThis.__groupSourceInputs=workspace=>{
  if(workspace.semanticRootPaths?.length)fs.appendFileSync(path.join(directory,'group-source-inputs.ndjson'),JSON.stringify({target:workspace.state.path,roots:workspace.semanticRootPaths})+'\n')
 }
 const compile=Module.prototype._compile
 Module.prototype._compile=function(source,file){
  if(path.basename(file)==='semantic-worker.cjs')source+='\n{const prepare=TypeScriptLanguageServiceEngine.prototype.prepare;TypeScriptLanguageServiceEngine.prototype.prepare=function(workspace,...args){globalThis.__groupSourceInputs(workspace);return Reflect.apply(prepare,this,[workspace,...args])};}\n'
  return Reflect.apply(compile,this,[source,file])
 }
}
