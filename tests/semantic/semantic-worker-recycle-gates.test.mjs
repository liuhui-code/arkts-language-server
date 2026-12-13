import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { pathToFileURL } from "node:url"
import { LspSession } from "../support/lsp-session.mjs"
import { projectRoot } from "../support/lsp-process.mjs"

for (const [name, benchmarkControl, recycleFlag] of [
  ["benchmark control", "0", "1"],
  ["recycle opt-in", "1", "0"],
]) {
  test(`semantic Worker recycle stays unavailable without ${name}`,
    { timeout: 20_000 }, async t => {
      const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-worker-recycle-gate-"))
      t.after(() => fs.rmSync(workspace, { recursive: true, force: true }))
      const session = new LspSession({
        command: process.execPath,
        args: [path.join(projectRoot, "dist/server.cjs"), "--stdio"],
        cwd: projectRoot,
        rootUri: pathToFileURL(workspace).href,
        env: {
          ARKTS_INDEX_CACHE_DIR: path.join(workspace, "cache"),
          ARKTS_BENCHMARK_CONTROL: benchmarkControl,
          ARKTS_L01_SEMANTIC_WORKER_RECYCLE: recycleFlag,
        },
      })
      t.after(() => session.close().catch(() => {}))
      await session.initialize({ timeoutMs: 10_000 })
      const response = await session.request("arkts/benchmark/recycleSemanticWorker", {})
      assert.equal(response.result, undefined)
      assert.equal(response.error?.code, -32601)
      await session.close({ timeoutMs: 5_000 })
    })
}

