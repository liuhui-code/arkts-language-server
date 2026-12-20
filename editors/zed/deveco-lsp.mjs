import { spawn } from "node:child_process"
import { isAbsolute } from "node:path"
import { pipeline, Transform } from "node:stream"

const headerEnd = Buffer.from("\r\n\r\n")
const maximumHeaderBytes = 8 * 1024

// Preserve frames verbatim unless their JSON-RPC message needs a change.
function frames(mapMessage) {
  let header = Buffer.alloc(0)
  let remaining = 0
  let parts = []

  return new Transform({
    transform(chunk, _encoding, callback) {
      try {
        while (chunk.length > 0) {
          if (remaining === 0) {
            const head = chunk.subarray(0, maximumHeaderBytes - header.length)
            const search = Buffer.concat([header, head])
            const split = search.indexOf(headerEnd)
            if (split < 0) {
              if (search.length === maximumHeaderBytes) throw new Error("LSP header is too large")
              header = search
              break
            }
            const boundary = split + headerEnd.length
            chunk = chunk.subarray(boundary - header.length)
            header = search.subarray(0, boundary)
            const fields = header.toString("ascii").match(/^Content-Length:[ \t]*(\d+)[ \t]*\r$/gmi)
            const length = fields?.length === 1 ? Number(fields[0].split(":")[1]) : NaN
            if (!Number.isSafeInteger(length) || length <= 0) {
              throw new Error("Missing or invalid LSP Content-Length")
            }
            remaining = length
          }

          const size = Math.min(remaining, chunk.length)
          if (size === 0) break
          parts.push(chunk.subarray(0, size))
          chunk = chunk.subarray(size)
          remaining -= size
          if (remaining > 0) break

          const body = Buffer.concat(parts)
          const message = JSON.parse(body.toString("utf8"))
          if (mapMessage(message)) {
            const updated = Buffer.from(JSON.stringify(message))
            const newHeader = header.toString("ascii")
              .replace(/^Content-Length:[^\r\n]*/im, `Content-Length: ${updated.length}`)
            this.push(Buffer.concat([Buffer.from(newHeader, "ascii"), updated]))
          } else {
            this.push(Buffer.concat([header, body]))
          }
          parts = []
          header = Buffer.alloc(0)
        }
        callback()
      } catch (error) {
        callback(error)
      }
    },
    flush(callback) {
      callback(header.length ? new Error("Incomplete LSP frame") : undefined)
    },
  })
}

function run(argv) {
  const skipWorkspaceDiagnostics = argv[0] === "--no-workspace-diagnostics"
  const [entry, ...args] = skipWorkspaceDiagnostics ? argv.slice(1) : argv
  if (!entry || !isAbsolute(entry) || !/\.(?:[mc]?js)$/i.test(entry)) {
    throw new Error("Usage: node deveco-lsp.mjs [--no-workspace-diagnostics] <absolute DevEco CLI JavaScript entry> [DevEco LSP options]")
  }

  const upstream = spawn(process.execPath, [entry, "serve", "lsp", "--arkts", ...args], {
    stdio: ["pipe", "pipe", "inherit"],
    windowsHide: true,
  })
  let initializeId
  let failed = false

  function fail(error) {
    if (failed) return
    failed = true
    process.stderr.write(`DevEco LSP adapter: ${error.message}\n`)
    process.exitCode = 1
    upstream.kill()
    process.stdin.destroy()
  }

  const toUpstream = frames(message => {
    if (message?.method === "initialize" && Object.hasOwn(message, "id")) {
      initializeId = message.id
    }
    return false
  })

  const fromUpstream = frames(message => {
    if (initializeId === undefined || message?.id !== initializeId || message.method !== undefined) {
      return false
    }
    initializeId = undefined
    const capabilities = message.result?.capabilities
    if (!capabilities || typeof capabilities !== "object" || Array.isArray(capabilities)) return false

    let changed = false
    for (const name of ["documentSymbolProvider", "callHierarchyProvider"]) {
      if (!Object.hasOwn(capabilities, name)) {
        capabilities[name] = true
        changed = true
      }
    }
    const diagnostics = capabilities.diagnosticProvider
    if (skipWorkspaceDiagnostics && diagnostics && typeof diagnostics === "object"
        && !Array.isArray(diagnostics) && diagnostics.workspaceDiagnostics !== false) {
      diagnostics.workspaceDiagnostics = false
      changed = true
    }
    return changed
  })

  upstream.once("error", fail)
  upstream.once("close", (code, signal) => {
    process.stdin.destroy()
    if (!failed) process.exitCode = code ?? (signal ? 1 : 0)
  })
  process.once("SIGINT", () => upstream.kill("SIGINT"))
  process.once("SIGTERM", () => upstream.kill())
  pipeline(process.stdin, toUpstream, upstream.stdin, error => {
    if (error && upstream.exitCode === null && upstream.signalCode === null) fail(error)
  })
  pipeline(upstream.stdout, fromUpstream, process.stdout, error => {
    if (error) fail(error)
  })
}

try {
  run(process.argv.slice(2))
} catch (error) {
  process.stderr.write(`DevEco LSP adapter: ${error.message}\n`)
  process.exitCode = 1
}
