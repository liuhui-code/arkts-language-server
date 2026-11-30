const fs=require('node:fs'),path=require('node:path')
const {isMainThread,threadId,parentPort}=require('node:worker_threads')
if(!isMainThread&&process.env.ARKTS_LSP_LOG_DIR){
 const directory=path.dirname(process.env.ARKTS_LSP_LOG_DIR)
 if(!path.basename(directory).startsWith('arkts-semantic-ready-'))throw Error('isolated fixture required')
 const target=path.join(directory,'partial-initialization.jsonl'),append=fs.appendFileSync
 const stat={pid:process.pid,threadId,appendCalls:0,rows:0,bytes:0,appendWallMs:0}
 fs.appendFileSync=function(file,data,...args){
  if(String(file)!==target)return Reflect.apply(append,this,[file,data,...args])
  const started=performance.now()
  try{return Reflect.apply(append,this,[file,data,...args])}
  finally{stat.appendWallMs+=performance.now()-started;stat.appendCalls++;stat.rows+=String(data).split('\n').length-1;stat.bytes+=Buffer.byteLength(data)}
 }
 const post=parentPort.postMessage
 parentPort.postMessage=function(message,...args){
  if(Number.isSafeInteger(message?.id)&&typeof message.ok==='boolean'){
   fs.writeFileSync(path.join(directory,`partial-observation-write-${threadId}-${message.id}.json`),JSON.stringify({...stat,requestId:message.id,ok:message.ok,at:new Date().toISOString()}))
  }
  return Reflect.apply(post,this,[message,...args])
 }
}
