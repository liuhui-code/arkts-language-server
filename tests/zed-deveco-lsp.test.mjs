import assert from "node:assert/strict"
import { once } from "node:events"
import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"
import { LspProcess } from "./support/lsp-process.mjs"

const adapter = fileURLToPath(new URL("../editors/zed/deveco-lsp.mjs", import.meta.url))
const fakeCli = fileURLToPath(new URL("./fixtures/deveco-lsp-cli.mjs", import.meta.url))

async function session(t, options = []) {
  const project = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "DevEco project ")))
  const entry = path.join(project, "DevEco CLI entry.mjs")
  await fs.copyFile(fakeCli, entry)
  const lsp = new LspProcess({
    args: [adapter, ...options, entry, "--project-path", project],
    cwd: project,
  })
  t.after(async () => {
    await lsp.close()
    await fs.rm(project, { recursive: true, force: true })
  })
  return lsp
}

function request(lsp, id, method, params) {
  lsp.send({ jsonrpc: "2.0", id, method, params })
  return lsp.waitFor(message => message.id === id && !message.method, method, 5_000)
}

test("Zed can discover DevEco symbols and call hierarchy over stdio", { timeout: 15_000 }, async t => {
  const lsp = await session(t)
  const initialized = await request(lsp, 7, "initialize", { profile: "测试" })
  assert.deepEqual(initialized.result, {
    capabilities: {
      definitionProvider: true,
      diagnosticProvider: { interFileDependencies: true, workspaceDiagnostics: true },
      documentSymbolProvider: true,
      callHierarchyProvider: true,
    },
    serverInfo: { name: "测试" },
  })
  const symbols = await request(lsp, 1, "textDocument/documentSymbol", {})
  assert.deepEqual(symbols.result, [{ name: "节点" }])
  const hierarchy = await request(lsp, 2, "textDocument/prepareCallHierarchy", {})
  assert.deepEqual(hierarchy.result, [{ name: "调用者" }])
  const shutdown = await request(lsp, 3, "shutdown", null)
  assert.equal(shutdown.result, null)
  const exited = once(lsp.child, "close")
  lsp.send({ jsonrpc: "2.0", method: "exit" })
  assert.deepEqual(await exited, [0, null], lsp.stderr)
})

test("the optional diagnostics setting preserves explicit capabilities and normal replies", { timeout: 15_000 }, async t => {
  const lsp = await session(t, ["--no-workspace-diagnostics"])
  const initialized = await request(lsp, "init", "initialize", { profile: "测试", explicit: true })
  assert.deepEqual(initialized.result.capabilities, {
    definitionProvider: true,
    diagnosticProvider: { interFileDependencies: true, workspaceDiagnostics: false },
    documentSymbolProvider: false,
    callHierarchyProvider: { workDoneProgress: true },
  })
  const later = await request(lsp, "init", "probe/result", {})
  assert.deepEqual(later.result, { capabilities: { definitionProvider: true } })
  const shutdown = await request(lsp, 3, "shutdown", null)
  assert.equal(shutdown.result, null)
  const exited = once(lsp.child, "close")
  lsp.send({ jsonrpc: "2.0", method: "exit" })
  assert.deepEqual(await exited, [0, null], lsp.stderr)
})

test("an upstream failure remains on stderr and preserves the exit status", { timeout: 15_000 }, async t => {
  const lsp = await session(t)
  const exited = once(lsp.child, "close")
  lsp.send({ jsonrpc: "2.0", method: "probe/exitWithError" })
  assert.deepEqual(await exited, [42, null], lsp.stderr)
  assert.match(lsp.stderr, /DevEco process failed/)
  assert.deepEqual(lsp.messages, [])
})
