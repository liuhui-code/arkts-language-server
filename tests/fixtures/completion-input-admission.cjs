const fs = require("node:fs"), path = require("node:path"), Module = require("node:module")
if (!require("node:worker_threads").isMainThread && process.env.ARKTS_LSP_LOG_DIR) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw Error("isolated readiness fixture required")
  let command
  const open = fs.openSync
  fs.openSync = function(file, ...args) {
    if (command?.method === "semanticReadiness" && command.captureSourceInputs
      && typeof file === "string" && /[\\/]Noise\d+\.ts$/.test(file)) {
      globalThis.__completionAdmissionCount("namespaceSourceOpens")
    }
    return Reflect.apply(open, this, [file, ...args])
  }
  globalThis.__completionAdmissionCount = kind => {
    if (command) command[kind] = (command[kind] ?? 0) + 1
  }
  globalThis.__completionAdmissionCacheState = state => {
    if (command) command.snapshotCacheState = state.lazySnapshots
  }
  const parse = JSON.parse, lstat = fs.lstatSync, resolve = path.resolve
  path.resolve = function(...args) {
    if (globalThis.__completionAdmissionTokenLookup && typeof args[0] === "string"
      && path.isAbsolute(args[0]) && /[\\/]Noise\d+\.ts$/.test(args[0])) {
      globalThis.__completionAdmissionCount("tokenPathResolutions")
    }
    return Reflect.apply(resolve, this, args)
  }
  JSON.parse = function(...args) {
    const value = Reflect.apply(parse, this, args)
    if (command && Array.isArray(value) && value.length === 6 && typeof value[0] === 'string'
      && typeof value[1] === 'number' && /[\\/]Noise\d+\.ts$/.test(value[0])) {
      globalThis.__completionAdmissionCount('sourceIdentityParses')
      if ((command.sourceIdentityParseSites ??= []).length < 2) {
        command.sourceIdentityParseSites.push(new Error().stack.split('\n').slice(2, 6))
      }
    }
    return value
  }
  fs.lstatSync = function(file, ...args) {
    if (typeof file === 'string' && /[\\/]Noise\d+\.ts$/.test(file)) {
      globalThis.__completionAdmissionCount('sourceLeafObservations')
      if (globalThis.__completionAdmissionIsFinal?.()) globalThis.__completionAdmissionCount('finalSourceLeafObservations')
    }
    return Reflect.apply(lstat, this, [file, ...args])
  }
  globalThis.__completionAdmissionMutation = name => {
    const arm = path.join(directory, "arm-completion-input.json")
    if (!fs.existsSync(arm)) return
    const input = JSON.parse(fs.readFileSync(arm, "utf8"))
    if (input.method !== name) return
    fs.unlinkSync(arm)
    const original = input.preserveMtime ? fs.statSync(input.file) : undefined
    fs.writeFileSync(input.file, input.text)
    if (original) fs.utimesSync(input.file, original.atimeMs / 1000, original.mtimeMs / 1000)
    globalThis.__completionAdmissionCount("mutations")
  }
  globalThis.__completionAdmissionHold = () => {
    const arm = path.join(directory, "hold-completion-final")
    if (!fs.existsSync(arm)) return
    fs.unlinkSync(arm)
    fs.writeFileSync(path.join(directory, "completion-final-entered"), "original final boundary")
    const stop = performance.now() + 3000, cell = new Int32Array(new SharedArrayBuffer(4))
    while (!fs.existsSync(path.join(directory, "release-completion-final"))) {
      if (performance.now() >= stop) throw Error("controlled final hold was not released")
      Atomics.wait(cell, 0, 0, 5)
    }
    globalThis.__completionAdmissionCount("finalHolds")
  }
  globalThis.__completionAdmissionJob = async (request, run) => {
    const previous = command
    command = { method: request.method, id: request.id, captureSourceInputs: request.args?.captureSourceInputs, queryProofPurpose: request.args?.queryProofPurpose, retainedOnly: request.args?.retainedOnly, qualifiedOnly: request.args?.qualifiedOnly }
    const arm = path.join(directory, "arm-completion-input.json")
    if (request.method === "complete" && fs.existsSync(arm)) {
      const input = JSON.parse(fs.readFileSync(arm, "utf8"))
      if (input.method === "snapshot-final") command.snapshotMutationTarget = input.file
    }
    try { return await run() }
    finally {
      fs.appendFileSync(path.join(directory, "completion-admission.jsonl"), JSON.stringify(command) + "\n")
      command = previous
    }
  }
  globalThis.__completionAdmissionRetainedPath = file => {
    if (command && typeof file === "string" && /[\\/]Noise\d+\.ts$/.test(file)) {
      command.firstRetainedSource ??= file
    }
  }
  globalThis.__completionAdmissionSnapshotFinal = file => {
    if (command?.snapshotMutationTarget !== file) return
    command.snapshotMutationTarget = undefined
    command.mutatedRetainedSource = file
    globalThis.__completionAdmissionMutation("snapshot-final")
  }
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "semantic-worker.cjs") {
      const entry = "async function answerRequest(request) {"
      if (source.split(entry).length !== 2) throw Error("unique Worker command seam required")
      source = source.replace(entry, entry + "return globalThis.__completionAdmissionJob(request,()=>__admissionAnswer(request));} async function __admissionAnswer(request) {")
      for (const [signature, kind] of [
        ["function prepareOfficialReadiness(input) {", "globalCertifications"],
      ]) {
        if (source.split(signature).length !== 2) throw Error("unique input certification seam required: " + kind)
        source = source.replace(signature, signature + `globalThis.__completionAdmissionCount(${JSON.stringify(kind)});`)
      }
      const check = /function checkInput\(program, source, cancellation\d*, trace\) \{/g
      if ([...source.matchAll(check)].length !== 1) throw Error("unique dependency diagnostic seam required")
      source = source.replace(check, signature => signature + 'globalThis.__completionAdmissionCount("diagnosticSources");')
      const normalize = /function inputsFor\([^)]*\) \{/g
      if ([...source.matchAll(normalize)].length !== 1) throw Error('unique resident input normalization required')
      source = source.replace(normalize, signature => signature
        + 'if(globalThis.__namespaceInputScope)globalThis.__completionAdmissionCount("namespaceNormalizations");'
        + 'if(globalThis.__queryInputScope)globalThis.__completionAdmissionCount("queryInputNormalizations");')
      source += `\n{
        globalThis.__completionAdmissionIsFinal = () => finalizing;
        const tokenFor = WorkspaceSourceAccess.prototype.tokenFor;
        if (typeof tokenFor !== 'function') throw Error('actual source admission owner required');
        WorkspaceSourceAccess.prototype.tokenFor = function(...args) {
          const previous = globalThis.__completionAdmissionTokenLookup;
          globalThis.__completionAdmissionTokenLookup = true;
          globalThis.__completionAdmissionCount('tokenAdmissionChecks');
          try { return Reflect.apply(tokenFor,this,args); }
          finally { globalThis.__completionAdmissionTokenLookup = previous; }
        };
        const retained = TypeScriptLazySnapshots.prototype.compilerOwned;
        if (typeof retained !== 'function') throw Error('actual compiler-retained snapshot path required');
        TypeScriptLazySnapshots.prototype.compilerOwned = function(...args) {
          const result = Reflect.apply(retained,this,args);
          if (result) {
            globalThis.__completionAdmissionCount('compilerSnapshotHits');
            globalThis.__completionAdmissionRetainedPath(args[0]);
          }
          return result;
        };
        const identity = observedSourceIdentity;
        observedSourceIdentity = function(file,...args) {
          if (finalizing) globalThis.__completionAdmissionSnapshotFinal(file);
          return Reflect.apply(identity,this,[file,...args]);
        };
        const inputs = OfficialReadinessState.prototype.queryInputs;
        if (typeof inputs !== 'function') throw Error('actual query input admission required');
        OfficialReadinessState.prototype.queryInputs = function(...args) {
          const previous = globalThis.__queryInputScope; globalThis.__queryInputScope = true;
          try { return Reflect.apply(inputs,this,args); } finally { globalThis.__queryInputScope = previous; }
        };
        const inputAdmission = TypeScriptResidentReferenceState.prototype.admitInputs;
        TypeScriptResidentReferenceState.prototype.admitInputs = function(...args) {
          if(globalThis.__queryInputScope)globalThis.__completionAdmissionCount('queryInputAdmissions');
          return Reflect.apply(inputAdmission,this,args);
        };
        const status = OfficialReadinessState.prototype.status;
        OfficialReadinessState.prototype.status = function(input, mode, visit) {
          const previous = globalThis.__namespaceInputScope;
          const eligible = mode === false && typeof visit === 'function' && this.queryProof?.hasObservedProgram
            && !(this.observation && 'proof' in this.observation);
          if (eligible) { globalThis.__namespaceInputScope = true; globalThis.__completionAdmissionCount('namespaceScopes'); }
          try { return Reflect.apply(status,this,[input,mode,visit]); }
          finally { globalThis.__namespaceInputScope = previous; }
        };
        const admit = TypeScriptResidentReferenceState.prototype.admit;
        TypeScriptResidentReferenceState.prototype.admit = function(...args) {
          if (globalThis.__namespaceInputScope) globalThis.__completionAdmissionCount('namespaceAdmissions');
          return Reflect.apply(admit,this,args);
        };
        const capture = TypeScriptResidentReferenceState.prototype.captureNamespaceAdmission;
        if (typeof capture === 'function') TypeScriptResidentReferenceState.prototype.captureNamespaceAdmission = function(...args) {
          const current = Reflect.apply(capture,this,args);
          return current && (() => {
            if (globalThis.__namespaceInputScope) globalThis.__completionAdmissionCount('namespaceAdmissions');
            globalThis.__completionAdmissionMutation('namespace-admit');
            return current();
          });
        };
        const match = TypeScriptResidentReferenceState.prototype.matchesPreparedScope;
        if (typeof match !== 'function' && typeof capture !== 'function') throw Error('actual namespace admission required');
        if (typeof match === 'function') TypeScriptResidentReferenceState.prototype.matchesPreparedScope = function(...args) {
          const result = Reflect.apply(match,this,args);
          if (result) globalThis.__completionAdmissionMutation('namespace-admit');
          return result;
        };
        const observe = TypeScriptResidentReferenceState.prototype.observe;
        if (typeof observe !== 'function') throw Error('missing actual Program observation');
        TypeScriptResidentReferenceState.prototype.observe = function(...args) {
          globalThis.__completionAdmissionCount('programObservations');
          return Reflect.apply(observe,this,args);
        };
        const current = TypeScriptResidentReferenceState.prototype.diskInputsCurrent;
        if (typeof current !== 'function') throw Error('missing final Program input boundary');
        TypeScriptResidentReferenceState.prototype.diskInputsCurrent = function(...args) {
          if (finalizing) {
            globalThis.__completionAdmissionCount('finalProofs');
            globalThis.__completionAdmissionHold();
            globalThis.__completionAdmissionMutation('final');
          }
          return Reflect.apply(current,this,args);
        };
        for (const name of ['complete','resolveCompletion']) {
          const original = TypeScriptLanguageServiceEngine.prototype[name];
          if (typeof original !== 'function') throw Error('missing query boundary '+name);
          TypeScriptLanguageServiceEngine.prototype[name] = function(...args) {
            const result = Reflect.apply(original,this,args);
            globalThis.__completionAdmissionCacheState(this.cacheState());
            globalThis.__completionAdmissionMutation(name);
            return result;
          };
        }
      }\n`
    }
    return Reflect.apply(compile, this, [source, file])
  }
}
