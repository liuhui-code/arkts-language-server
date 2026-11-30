const fs=require('node:fs'),path=require('node:path'),Module=require('node:module')
if(!require('node:worker_threads').isMainThread&&process.env.ARKTS_LSP_LOG_DIR){
 const dir=path.dirname(process.env.ARKTS_LSP_LOG_DIR)
 if(!path.basename(dir).startsWith('arkts-semantic-ready-'))throw Error('isolated baseline fixture required')
 let row,inside=false
 globalThis.__projectionRequest=async(input,run)=>{
  row={method:input.method,id:input.id,baselineCalls:{},reads:{},facts:[]}
  try{return await run()}finally{fs.appendFileSync(path.join(dir,'projection-baseline.ndjson'),JSON.stringify(row)+'\n');row=undefined}
 }
 globalThis.__projectionCall=run=>{
  const p=globalThis.__projectionPhase();if(row)row.baselineCalls[p]=(row.baselineCalls[p]??0)+1
  const before=inside;inside=true;try{return run()}finally{inside=before}
 }
 globalThis.__projectionFact=(file,mode)=>{
  if(!inside||!row)return
  const p=globalThis.__projectionPhase(),key=JSON.stringify([file,mode]),reads=row.reads[p]??={}
  reads[key]=(reads[key]??0)+1
 }
 globalThis.__projectionFacts=facts=>{if(row)row.facts=facts?.map(f=>JSON.stringify([f.filePath,f.directoryOnly]))??[]}
 const compile=Module.prototype._compile
 Module.prototype._compile=function(source,file){
  if(path.basename(file)==='semantic-worker.cjs'){
   const answer='async function answerRequest(request) {',lookup='function lookupIdentity(filePath, directoryIdentityOnly = false) {'
   if(source.split(answer).length!==2||source.split(lookup).length!==2)throw Error('unique public worker/fact observer required')
   source=source.replace(answer,'async function answerRequest(request) {return globalThis.__projectionRequest(request,()=>observeProjectionRequest(request))} async function observeProjectionRequest(request) {')
   source=source.replace(lookup,lookup+'globalThis.__projectionFact(filePath,directoryIdentityOnly);')
   source+=`\n{globalThis.__projectionPhase=()=>finalizing?'final':active?'query':preparation?'prepare':'outside';
    const seen=new WeakSet(),roots=ScopeDependencyGraph.prototype.roots;
    ScopeDependencyGraph.prototype.roots=function(...args){const proof=this.env.baselineInputs;
      if(proof&&!seen.has(this.env)){seen.add(this.env);const wrapped={...proof,current:cp=>globalThis.__projectionCall(()=>proof.current(cp))};
        if(proof.observeCurrent&&process.env.ARKTS_TEST_BASELINE_RAW_ONLY!=='1')wrapped.observeCurrent=cp=>globalThis.__projectionCall(()=>proof.observeCurrent(cp));
        else delete wrapped.observeCurrent;this.env.baselineInputs=wrapped;}
      globalThis.__projectionFacts(this.env.baselineInputs?.facts);return Reflect.apply(roots,this,args)};
   }\n`
  }
  return Reflect.apply(compile,this,[source,file])
 }
}
