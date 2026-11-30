const fs = require("node:fs")
const path = require("node:path")
const Module = require("node:module")
const { isMainThread, threadId, parentPort } = require("node:worker_threads")

if (!isMainThread && process.env.ARKTS_LSP_LOG_DIR) {
  const directory = path.dirname(process.env.ARKTS_LSP_LOG_DIR)
  if (!path.basename(directory).startsWith("arkts-semantic-ready-")) throw Error("private fixture required")
  const output = path.join(directory, "partial-initialization.jsonl")
  let pending = [], pendingBytes = 0
  const flush = () => {
    if (!pending.length) return
    const batch = pending.join("")
    pending = []; pendingBytes = 0
    fs.appendFileSync(output, batch)
  }
  globalThis.__partialInitialObservation = (kind, value, detail = {}) => {
    const record = JSON.stringify({ kind, value, threadId, ...detail }) + "\n", bytes = Buffer.byteLength(record)
    if (pendingBytes + bytes > 64 * 1024) flush()
    pending.push(record); pendingBytes += bytes
    if (pendingBytes >= 64 * 1024) flush()
  }
  // Preserve every logical record before a result/control message, including
  // degraded/error terminals. Trace-only log messages do not force tiny writes.
  const post = parentPort.postMessage
  parentPort.postMessage = function(message, ...args) {
    if (message?.workerEvent !== "log") flush()
    return Reflect.apply(post, this, [message, ...args])
  }
  process.on("exit", flush)
  if (process.env.ARKTS_TEST_WEAK_DIRECTORY_IDS === "1") {
    for (const method of ["statSync", "lstatSync"]) {
      const original = fs[method]
      fs[method] = function(file, ...args) {
        const stat = Reflect.apply(original, this, [file, ...args])
        if (typeof file === "string" && args[0]?.bigint && stat?.isDirectory()
          && (file === path.join(directory, "workspace") || file.startsWith(path.join(directory, "workspace") + path.sep))) {
          const weak = Object.create(stat)
          Object.defineProperty(weak, "ino", { value: 0n })
          return weak
        }
        return stat
      }
    }
  }
  const open = fs.openSync
  const openDirectory = fs.opendirSync
  fs.opendirSync = function(file, ...args) {
    if (typeof file === "string" && /[\\/]workspace[\\/]noise$/.test(file)) {
      globalThis.__partialInitialObservation("noise-directory-open", file)
    }
    const directory = Reflect.apply(openDirectory, this, [file, ...args])
    const first = process.env.ARKTS_TEST_MEMBERSHIP_FIRST_SOURCE
    if (first && typeof file === "string" && path.basename(file) === "workspace") {
      // Directory order is unspecified: exercise both an available and an unavailable first member.
      const entries = []
      for (let entry; (entry = directory.readSync()) !== null;) entries.push(entry)
      if (!entries.some(entry => entry.name === first)) throw Error("required membership-order fixture missing")
      entries.sort((a, b) => Number(b.name === first) - Number(a.name === first))
      directory.readSync = () => entries.shift() ?? null
      globalThis.__partialInitialObservation("forced-first-source", first)
    }
    return directory
  }
  fs.openSync = function(file, ...args) {
    if (typeof file === "string" && /[\\/]workspace[\\/]noise[\\/]Unused\d+\.ts$/.test(file)) {
      const caller = process.env.ARKTS_TEST_READ_STACKS === "1"
        ? new Error().stack.split("\n").slice(2, 14) : []
      globalThis.__partialInitialObservation("noise-read", file, {
        scope: caller.some(line => line.includes("assertCurrentWorkspaceSources")) ? "publication-fence"
          : caller.some(line => line.includes("projectSourceNamespace")) ? "source-namespace" : "other", caller })
    }
    return Reflect.apply(open, this, [file, ...args])
  }
  const compile = Module.prototype._compile
  Module.prototype._compile = function(source, file) {
    if (path.basename(file) === "semantic-worker.cjs") {
      for (const [signature, body] of [
        ["function createProgram(rootNamesOrOptions, _options, _host, _oldProgram, _configFileParsingDiagnostics) {",
          'globalThis.__partialInitialObservation("roots", Array.isArray(rootNamesOrOptions) ? rootNamesOrOptions : rootNamesOrOptions.rootNames);'],
        ["function createLanguageServiceSourceFile(fileName, scriptSnapshot, scriptTargetOrOptions, version2, setNodeParents, scriptKind, option) {",
          'globalThis.__partialInitialObservation("parse", fileName);'],
      ]) {
        if (source.split(signature).length !== 2) throw Error("unique compiler observation required")
        source = source.replace(signature, signature + body)
      }
    }
    return Reflect.apply(compile, this, [source, file])
  }
}
