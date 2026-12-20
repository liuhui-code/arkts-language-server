import assert from "node:assert/strict"
import { setImmediate } from "node:timers/promises"

const [serve, lsp, language, projectOption, project] = process.argv.slice(2)
assert.deepEqual([serve, lsp, language, projectOption, project], [
  "serve", "lsp", "--arkts", "--project-path", process.cwd(),
])

async function reply(id, result) {
  const body = Buffer.from(JSON.stringify({ jsonrpc: "2.0", id, result }))
  const header = Buffer.from(`Content-Length: ${body.length}\r\n\r\n`)
  process.stdout.write(header.subarray(0, 10))
  await setImmediate()
  process.stdout.write(header.subarray(10))
  process.stdout.write(body.subarray(0, body.length - 3))
  await setImmediate()
  process.stdout.write(body.subarray(body.length - 3))
}

let bytes = Buffer.alloc(0)
messages: for await (const chunk of process.stdin) {
  bytes = Buffer.concat([bytes, chunk])
  while (true) {
    const split = bytes.indexOf("\r\n\r\n")
    if (split < 0) break
    const offset = split + 4
    const size = Number(/^Content-Length: (\d+)$/m.exec(bytes.subarray(0, split).toString("ascii"))?.[1])
    assert.ok(size > 0)
    if (bytes.length < offset + size) break
    const message = JSON.parse(bytes.subarray(offset, offset + size).toString("utf8"))
    bytes = bytes.subarray(offset + size)
    switch (message.method) {
      case "initialize":
        await reply(message.id, {
          capabilities: {
            definitionProvider: true,
            ...(message.params.explicit ? { documentSymbolProvider: false, callHierarchyProvider: { workDoneProgress: true } } : {}),
            diagnosticProvider: { interFileDependencies: true, workspaceDiagnostics: true },
          },
          serverInfo: { name: message.params.profile },
        })
        break
      case "textDocument/documentSymbol":
        await reply(message.id, [{ name: "节点" }])
        break
      case "textDocument/prepareCallHierarchy":
        await reply(message.id, [{ name: "调用者" }])
        break
      case "probe/result":
        await reply(message.id, { capabilities: { definitionProvider: true } })
        break
      case "shutdown":
        await reply(message.id, null)
        break
      case "exit":
        break messages
      case "probe/exitWithError":
        process.stderr.write("DevEco process failed\n")
        process.exitCode = 42
        break messages
      default:
        throw new Error(`Unexpected request: ${message.method}`)
    }
  }
}
