const fs=require("node:fs"),path=require("node:path")
if(!require("node:worker_threads").isMainThread&&process.env.ARKTS_LSP_LOG_DIR){
 const directory=path.dirname(process.env.ARKTS_LSP_LOG_DIR),write=fs.writeFileSync
 if(!path.basename(directory).startsWith("arkts-semantic-ready-"))throw Error("isolated witness gate required")
 let held=false
 fs.writeFileSync=function(file,data,options){
  if(!held&&typeof file==="string"&&path.basename(file).startsWith("sdk-mutated.json")){
   held=true;Reflect.apply(write,this,[file,"",options])
   Reflect.apply(write,this,[path.join(directory,"sdk-witness-write-entered"),"opened incomplete output"])
   const deadline=Date.now()+8000,cell=new Int32Array(new SharedArrayBuffer(4))
   while(!fs.existsSync(path.join(directory,"sdk-witness-write-resume"))){if(Date.now()>deadline)throw Error("witness gate not released");Atomics.wait(cell,0,0,5)}
   return Reflect.apply(write,this,[file,data,{...options,flag:"r+"}])
  }
  return Reflect.apply(write,this,[file,data,options])
 }
}
