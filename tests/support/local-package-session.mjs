import assert from "node:assert/strict"
import fs from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { LspSession } from "./lsp-session.mjs"
import { projectRoot } from "./lsp-process.mjs"
import { materializeConformanceWorkspace } from "./materialize-conformance-workspace.mjs"

export function watched(session, filePath, type) {
  session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
    params: { changes: [{ uri: pathToFileURL(filePath).href, type }] } })
}

export async function localPackageSession(t, { beforeStart, dependencyName = "shared" } = {}) {
  const materialized = await materializeConformanceWorkspace()
  const sessions = []
  t.after(async () => {
    try { await Promise.all(sessions.map((session) => session.close())) }
    finally { await fs.rm(materialized.root, { recursive: true, force: true }) }
  })
  const libraryPath = path.join(materialized.workspaceRoot, "shared", "LibraryThing.ets")
  const library = "const banner = '😀'; export struct LibraryThing {\n  value: number = 7\n  read(): number { return this.value }\n}\n"
  const consumerPath = path.join(materialized.workspaceRoot, "entry", "src", "main", "ets", "PackageConsumer.ets")
  const consumer = `import { LibraryThing } from '${dependencyName}'\nconst instance = new LibraryThing()\ninstance.read()\n`
  await fs.writeFile(libraryPath, library)
  await fs.writeFile(path.join(materialized.workspaceRoot, "shared", "Index.ets"), "export { LibraryThing } from './LibraryThing'\n")
  await fs.writeFile(path.join(materialized.workspaceRoot, "shared", "oh-package.json5"), "{ name: 'shared', /* module entry */ main: 'Index.ets', }\n")
  await fs.writeFile(consumerPath, consumer)
  const consumerUri = pathToFileURL(consumerPath).href
  const libraryUri = pathToFileURL(libraryPath).href
  await beforeStart?.({ ...materialized, libraryPath, consumerPath })
  const startSession = async (text = consumer) => {
    const session = new LspSession({
      command: process.execPath,
      args: [path.join(projectRoot, "dist", "server.cjs"), "--stdio"],
      cwd: projectRoot,
      env: {
        ARKLINE_HARMONY_SDK_PATH: path.join(materialized.corpusRoot, "sdk", "openharmony"),
        ARKTS_LSP_LOG_DIR: path.join(materialized.root, "logs"),
        ARKTS_INDEX_CACHE_DIR: path.join(materialized.root, "cache"),
      },
      rootUri: pathToFileURL(materialized.workspaceRoot).href,
    })
    sessions.push(session)
    await session.initialize()
    session.openDocument({ uri: consumerUri, version: 1, text })
    return session
  }
  const session = await startSession()
  return { ...materialized, session, startSession, library, libraryPath, libraryUri, consumer, consumerUri }
}

export function positionAt(source, offset) {
  const before = source.slice(0, offset)
  return { line: before.split("\n").length - 1, character: offset - before.lastIndexOf("\n") - 1 }
}

export function rangeOf(source, name) {
  const offset = source.indexOf(name)
  assert.notEqual(offset, -1)
  return { start: positionAt(source, offset), end: positionAt(source, offset + name.length) }
}
