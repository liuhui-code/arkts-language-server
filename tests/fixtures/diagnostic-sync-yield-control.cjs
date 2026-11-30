// Block inside the actual compiler Program factory beyond ordinary cancel
// grace. The matching finite synchronization must settle without Worker loss.
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module')
const {AsyncLocalStorage}=require('node:async_hooks'), {threadId}=require('node:worker_threads')
const context=new AsyncLocalStorage(), dir=path.dirname(process.env.ARKTS_LSP_LOG_DIR||'')
if(!path.basename(dir).startsWith('arkts-semantic-ready-'))throw Error('private fixture required')
const arm=path.join(dir,'diagnostic-sync-arm'), entered=path.join(dir,'diagnostic-sync-entered')
globalThis.__diagnosticSyncRun=(request,task)=>context.run({method:request.method,uri:request.uri,id:request.id,epoch:request.epoch},task)
globalThis.__diagnosticSyncHold=()=>{
  if(context.getStore()?.method!=='diagnose'||!fs.existsSync(arm))return
  fs.unlinkSync(arm)
  fs.writeFileSync(entered,JSON.stringify({...context.getStore(),threadId,startedAt:new Date().toISOString(),phase:'actual-observed-createProgram',holdMs:1200}))
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1200)
  fs.writeFileSync(entered+'.finished',new Date().toISOString())
}
globalThis.__diagnosticRootEligibility=fields=>{
  if(fs.existsSync(entered))fs.appendFileSync(entered+'.eligibility',JSON.stringify(fields)+'\n')
}
globalThis.__diagnosticManagerEligibility=fields=>{
  if(fs.existsSync(entered))fs.appendFileSync(entered+'.manager',JSON.stringify(fields)+'\n')
}
const compile=Module.prototype._compile
Module.prototype._compile=function(source,file){
  if(path.basename(file)==='server.cjs'){
    const match=source.match(/this\.#queueTrace\?\.enqueued\((\w+)\);/)
    if(!match)throw Error('actual supervisor admission seam changed')
    const before=match[0],input=match[1]
    source=source.replace(before,`${before}\n globalThis.__diagnosticRootEligibility({method:${input}.method,active:this.#active?.kind==='request'?this.#active.input.method:this.#active?.kind,pendingMutations:this.#pendingMutations.length,global:this.hasGlobalBarrier(),protected:this.#active?.diagnosticYieldProtected??false,owned:!!this.#active?.demandOwner,cancellation:this.#active?.kind==='request'?readCancellationWithoutThrowing(this.#active.cancelCell):null});`)
    const manager='if (task.phase !== "semantic" || task.controller.signal !== diagnosis.owner'
    if(source.split(manager).length!==2)throw Error('actual diagnostic owner seam changed')
    source=source.replace(manager,`globalThis.__diagnosticManagerEligibility({phase:task.phase,ownerMatches:task.controller.signal===diagnosis.owner,aborted:task.controller.signal.aborted,input:task.input,currentEpoch:workspaceEpochs.get(task.input.workspaceId)??0,previous,versionMatches:task.input.version===diagnosis.version,workspaceMatches:task.input.workspaceId===diagnosis.workspaceId});\n ${manager}`)
  }
  if(path.basename(file)==='semantic-worker.cjs'){
    const answer='async function answerRequest(request) {'
    const program='function __arktsObserved_createProgram(rootNamesOrOptions, _options, _host, _oldProgram, _configFileParsingDiagnostics) {'
    if(source.split(answer).length!==2||source.split(program).length!==2)throw Error('actual compiler job seam changed')
    source=source.replace(answer,'function answerRequest(request) {return globalThis.__diagnosticSyncRun(request,()=>__diagnosticSyncRequest(request));} async function __diagnosticSyncRequest(request) {')
    source=source.replace(program,program+'globalThis.__diagnosticSyncHold();')
  }
  return compile.call(this,source,file)
}
