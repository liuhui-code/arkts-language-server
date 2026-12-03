const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
if(!require('node:worker_threads').isMainThread&&process.env.ARKTS_LSP_LOG_DIR){
 const out=path.dirname(process.env.ARKTS_LSP_LOG_DIR);if(!path.basename(out).startsWith('arkts-semantic-ready-'))throw Error('isolated fixture required');
 let row,active;
 globalThis.__handoffRequest=async(r,run)=>{row={id:r.id,method:r.method,finalCalls:0,eligible:0,leafReads:0};try{return await run()}finally{fs.appendFileSync(path.join(out,'final-configuration-handoff.jsonl'),JSON.stringify(row)+'\n');row=undefined}};
 globalThis.__handoffCall=(file,run)=>{const prev=active;active=Boolean(row&&/Unused\d+\.ts$/.test(file)&&globalThis.__handoffFinal());if(active){row.finalCalls++;if(globalThis.__handoffEligible(file))row.eligible++;}try{return run()}finally{active=prev}};
 const stat=fs.lstatSync;fs.lstatSync=function(...a){if(active)row.leafReads++;return Reflect.apply(stat,this,a)};
 const compile=Module.prototype._compile;Module.prototype._compile=function(s,file){if(path.basename(file)==='semantic-worker.cjs'){
 const matches=[...s.matchAll(/function configurationSourceIdentity\(file, raw, (\w+), original\) \{/g)];if(matches.length!==1)throw Error('identity seam');const sig=matches[0][0],cp=matches[0][1];s=s.replace(sig,`function configurationSourceIdentity(file, raw, ${cp}, original) { return globalThis.__handoffCall(file,()=>handoffIdentity(file,raw,${cp},original)); }\n`+sig.replace('configurationSourceIdentity(','handoffIdentity('));
 const ans='async function answerRequest(request) {';if(s.split(ans).length!==2)throw Error('answer seam');s=s.replace(ans,'async function answerRequest(request) {return globalThis.__handoffRequest(request,()=>handoffAnswer(request))} async function handoffAnswer(request) {');
 s+='\n if(process.env.ARKTS_TEST_SCOPE_INPUT_OWNER==="legacy")consumeScopeValidationInputs=()=>{}; globalThis.__handoffFinal=()=>finalizing;globalThis.__handoffEligible=file=>{const p=fileIdentities?.pending.get(file),v=p&&completedFinalMemberships?.get(p.owner);return !!(p?.regular&&v&&v.epoch===p.epoch&&v.revision===p.revision)};';
 }return Reflect.apply(compile,this,[s,file])};
}
