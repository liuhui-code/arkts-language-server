const fs = require("node:fs"), path = require("node:path"), Module = require("node:module")
if (!require("node:worker_threads").isMainThread && process.env.ARKTS_LSP_LOG_DIR) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw Error("private scope fixture required")
  let request, active, native = false
  const sources = new WeakSet()
  const selected = file => typeof file === "string" && /[\\/]Unused\d+\.ts$/u.test(file)
  globalThis.__scopeSourceOrigin = (owner, origin) => { if (selected(origin.file)) sources.add(owner) }
  globalThis.__scopeSourceScan = (owner, run) => {
    if (!request || !sources.has(owner)) return run()
    const previous = active
    active = request.phases[globalThis.__scopeSourcePhase()] ||= { scans: 0, leaves: 0, nativeLeaves: 0 }
    active.scans++
    try { return run() } finally { active = previous }
  }
  globalThis.__scopeSourceNative = run => {
    const previous = native; native = true
    try {
      const result = run()
      const marker = path.join(directory, "scope-source-late-write.json")
      if (result && request?.method === "define" && globalThis.__scopeSourcePhase() === "final" && fs.existsSync(marker)) {
        const edit = JSON.parse(fs.readFileSync(marker, "utf8"))
        fs.unlinkSync(marker); fs.writeFileSync(edit.file, edit.text)
        fs.writeFileSync(path.join(directory, "scope-source-late-write-done.json"), JSON.stringify({ id: request.id, ...edit }))
      }
      return result
    } finally { native = previous }
  }
  globalThis.__scopeSourceRequest = async (input, run) => {
    request = { id: input.id, method: input.method, phases: {}, scopes: [] }
    try { return await run() } finally {
      fs.appendFileSync(path.join(directory, "scope-derived-source.jsonl"), JSON.stringify(request) + "\n")
      request = undefined
    }
  }
  const lstat = fs.lstatSync
  fs.lstatSync = function(file, ...args) {
    if (request && selected(file)) {
      const row = request.phases[globalThis.__scopeSourcePhase()] ||= { scans: 0, leaves: 0, nativeLeaves: 0 }
      if (native) row.nativeLeaves++
      else if (active) active.leaves++
    }
    return Reflect.apply(lstat, this, [file, ...args])
  }
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "semantic-worker.cjs") {
      const replace = (from, to) => {
        if (source.split(from).length !== 2) throw Error("unique scope seam required: " + from)
        source = source.replace(from, to)
      }
      replace("async function answerRequest(request) {", "async function answerRequest(request) {return globalThis.__scopeSourceRequest(request,()=>scopeSourceAnswer(request))} async function scopeSourceAnswer(request) {")
      const scan = /return validateRequestInput\(\s*this,\s*resetEpoch,\s*this\.revision,\s*scan(?=\s*[,])/g
      if ([...source.matchAll(scan)].length !== 1) throw Error("unique original witness scan required")
      source = source.replace(scan, "return validateRequestInput(this, resetEpoch, this.revision, ()=>globalThis.__scopeSourceScan(this,scan)")
      source += `\n{
        if(process.env.ARKTS_TEST_SCOPE_INPUT_OWNER==='legacy' && typeof consumeScopeValidationInputs==='function') consumeScopeValidationInputs=()=>{};
        if(process.env.ARKTS_TEST_SCOPE_SOURCE_PRODUCER==='legacy') registerScopeSourceDerivation=()=>{};
        const consume=consumeScopeValidationInputs;
        consumeScopeValidationInputs=function(owner,domain){const before=active?.size??0;const result=consume(owner,domain);if(requestScopeObserver())globalThis.__scopeSourceConsumption(domain!==undefined,before,active?.size??0);return result};
        globalThis.__scopeSourcePhase=()=>finalizing?'final':active?'query':preparation?'prepare':'outside';
        if(process.env.ARKTS_TEST_SCOPE_REFRESH_LOOKUP==='1') {
          const roots=ScopeDependencyGraph.prototype.roots;
          ScopeDependencyGraph.prototype.roots=function(...args){this.bindings.observeOverlayInputs(this.bindings.overlayPaths,this.bindings.overlay);return Reflect.apply(roots,this,args)};
        }
        const retain=LoadedConfigurationWitness.prototype.retainSourceRead;
        LoadedConfigurationWitness.prototype.retainSourceRead=function(origin){globalThis.__scopeSourceOrigin(this,origin);return Reflect.apply(retain,this,[origin])};
        proofFromEvidence=((original)=>(...args)=>{const proof=original(...args),current=proof.current;proof.current=function(...values){return globalThis.__scopeSourceNative(()=>Reflect.apply(current,this,values))};return proof})(proofFromEvidence);
      }\n`
      source = source.replace("requestScopeObserver()", "globalThis.__scopeSourceHasRequest()")
    }
    return Reflect.apply(compile, this, [source, file])
  }
  globalThis.__scopeSourceHasRequest = () => request !== undefined
  globalThis.__scopeSourceConsumption = (domain, before, after) => request.scopes.push({ domain, before, after })
}
