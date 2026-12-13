#!/usr/bin/env node
import { commands, contract, validate } from "./index-cli/contracts.mjs"

let name = process.argv[2]
let exitCode = 0
try {
  if (name === "--help" || name === "--schema") name = "schema"
  if (!Object.hasOwn(commands, name)) throw Object.assign(new Error("Unknown command; use schema"), { code: "invalid_input" })
  const options = {}
  const args = process.argv.slice(3)
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i]
    if (!["--input", "--sidecar", "--timeout-ms"].includes(key) || !args[i + 1] || key in options) {
      throw Object.assign(new Error("Invalid or duplicate CLI option"), { code: "invalid_input" })
    }
    options[key] = args[i + 1]
  }
  let result
  if (name === "schema") result = contract()
  else {
    let text = options["--input"]
    if (text === undefined) {
      if (process.stdin.isTTY) throw Object.assign(new Error("Provide --input JSON or pipe one JSON object"), { code: "invalid_input" })
      process.stdin.setEncoding("utf8")
      text = ""
      for await (const chunk of process.stdin) {
        text += chunk
        if (Buffer.byteLength(text) > 1024 * 1024) throw Object.assign(new Error("Input exceeds 1 MiB"), { code: "invalid_input" })
      }
    }
    let input
    try { input = JSON.parse(text) }
    catch { throw Object.assign(new Error("Input must be one JSON object"), { code: "invalid_input" }) }
    validate(input, commands[name].inputSchema)
    const timeoutMs = Number(options["--timeout-ms"] ?? 30_000)
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 1_800_000) {
      throw Object.assign(new Error("timeout-ms must be 1..1800000"), { code: "invalid_input" })
    }
    const { execute } = await import("./index-cli/commands.mjs")
    result = await execute(name, input, { sidecar: options["--sidecar"], timeoutMs })
  }
  process.stdout.write(`${JSON.stringify({ schemaVersion: 1, command: name, ok: true, result })}\n`)
} catch (error) {
  const code = error.code ?? "internal"
  exitCode = code === "invalid_input" ? 2 : code === "timeout" ? 3 : 1
  process.stdout.write(`${JSON.stringify({ schemaVersion: 1, command: name ?? null, ok: false,
    error: { code, message: error.message, ...(error.evidence ? { evidence: error.evidence } : {}) } })}\n`)
}
process.exitCode = exitCode
