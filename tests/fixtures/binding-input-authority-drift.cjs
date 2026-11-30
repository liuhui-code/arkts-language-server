const fs = require('node:fs'), path = require('node:path'), Module = require('node:module')
if (!require('node:worker_threads').isMainThread && process.env.ARKTS_LSP_LOG_DIR) {
  const dir = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(dir).startsWith('arkts-semantic-ready-')) throw Error('isolated authority fixture required')
  const arm = path.join(dir, 'arm-binding-authority-drift')
  globalThis.__bindingAuthorityDrift = owner => {
    if (!fs.existsSync(arm)) return
    fs.unlinkSync(arm)
    const overlay = owner.overlay, target = path.join(dir, 'workspace/app/src/main/ets/Box.ets')
    const before = owner.inputRevision
    owner.observeOverlayInputs(owner.overlayPaths, file => file === target ? true : overlay?.(file) === true)
    fs.appendFileSync(path.join(dir, 'binding-authority-drift.ndjson'), JSON.stringify({ before, after: owner.inputRevision, target }) + '\n')
  }
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === 'semantic-worker.cjs') source += `\n{
      const resolve=ScopeModuleBindings.prototype.resolve, seen=new WeakSet();
      ScopeModuleBindings.prototype.resolve=function(...args){
        const entry=Reflect.apply(resolve,this,args),owner=this;
        if(entry.file?.endsWith('/Box.ets')&&!seen.has(entry)){
          seen.add(entry);const current=entry.current;
          entry.current=function(...args){const valid=Reflect.apply(current,this,args);
            if(valid&&finalizing)globalThis.__bindingAuthorityDrift(owner);return valid};
        }
        return entry;
      };
    }\n`
    return Reflect.apply(compile, this, [source, file])
  }
}
