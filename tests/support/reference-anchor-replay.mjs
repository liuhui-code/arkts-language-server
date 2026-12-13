import assert from "node:assert/strict"
import { preparedNavigation } from "./prepared-navigation-lsp.mjs"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { LspSession } from "./lsp-session.mjs"
import { projectRoot } from "./lsp-process.mjs"
import { releasePreparedOwner } from "./semantic-preparation-state.mjs"
import { assertAnchorSelection } from "./reference-anchor-evidence.mjs"

export async function replay(t, { reuse = false, edit = false, warm = true,
  interactiveSdkProfile = "full", editDependency = false, warmImport = false,
  reopenDependency = false, editDiskDependency = false, moveDiskDeclaration = false,
  interrupt, trace = true, localExport = false, localSeed = false, shadow = false,
  batchRoots, includeDeclaration = false, unclassifiedOccurrence = false,
  interruptAfterRejection = false, recordMetrics = false } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-anchor-reuse-"))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const workspace = path.join(root, "workspace")
  const logDirectory = path.join(root, "logs")
  fs.mkdirSync(workspace)
  const sources = {
    "Target.ets": "export class Thing {}\n",
    "Barrel.ets": 'export { Thing as PublicThing } from "./Target"\n',
    "Query.ets": 'import { PublicThing } from "./Barrel"\nexport const query = new PublicThing()\n',
    "Use.ets": 'import { PublicThing } from "./Barrel"\nexport const use = new PublicThing()\n',
    "SameName.ets": "export class PublicThing {}\nexport const unrelated = new PublicThing()\n",
  }
  if (localExport) sources["Target.ets"] += "export const seed = new Thing()\n"
  if (shadow) sources["Target.ets"] = "export class Thing {}\nexport function f(Thing: number) { return Thing }\n"
  if (unclassifiedOccurrence) sources["Unclassified.ets"] = "export const unrelated = unknown.Thing\n"
  for (const [file, text] of Object.entries(sources)) {
    fs.writeFileSync(path.join(workspace, file), text)
  }
  const uri = file => pathToFileURL(path.join(workspace, file)).href
  const queryUri = uri(localExport ? "Target.ets" : "Query.ets")
  const queryText = sources[localExport ? "Target.ets" : "Query.ets"]
  const position = { line: 1, character: (shadow ? queryText.split("\n")[1].lastIndexOf("Thing")
    : queryText.split("\n")[1].indexOf(localExport ? "Thing" : "PublicThing")) + 1 }
  const session = new LspSession({
    command: process.execPath,
    args: [path.join(projectRoot, "dist", "server.cjs"), "--stdio"],
    cwd: projectRoot,
    rootUri: pathToFileURL(workspace).href,
    env: { ARKTS_BENCHMARK_CONTROL: "1",
      ARKTS_REFERENCES_RESIDENT_FAST_PATH: "0",
      ARKLINE_HARMONY_SDK_PATH: path.join(root, "missing-sdk"),
      DEVECO_SDK_HOME: path.join(root, "missing-deveco"),
      ARKTS_INDEX_CACHE_DIR: path.join(root, "cache"),
      ARKTS_INDEX_SIDECAR_PATH: localExport
        ? path.join(projectRoot, "target", "release", "arkts-index-sidecar")
        : path.join(projectRoot, "tests", "fixtures", "index", "native-anchor-discovery.mjs"),
      ARKTS_LSP_LOG_DIR: logDirectory,
      ARKTS_MEMORY_METRICS_FILE: recordMetrics ? path.join(root, "memory.jsonl") : undefined,
      ARKTS_REFERENCES_STRATEGY: "indexed-batched",
      ARKTS_REFERENCES_BATCH_ROOTS: batchRoots?.toString(),
      ARKTS_REFERENCES_TRACE: trace ? "1" : undefined,
      ARKTS_REFERENCES_ANCHOR_REUSE: reuse ? "1" : undefined,
      ARKTS_REFERENCES_LOCAL_EXPORT_ANCHOR: localSeed ? "1" : undefined,
      ARKTS_TEST_REFERENCE_VERIFIER_DELAY_MS: interrupt ? "1000" : undefined,
      ARKTS_INTERACTIVE_SDK_AMBIENT_PROFILE: interactiveSdkProfile,
    },
    capabilities: { window: { workDoneProgress: true } },
  })
  t.after(() => session.close().catch(() => {}))
  await session.initialize({ timeoutMs: 10_000 })
  await releasePreparedOwner(session, pathToFileURL(workspace).href)
  const create = await session.transport.serverRequest("window/workDoneProgress/create",
    () => true, 10_000)
  session.transport.send({ jsonrpc: "2.0", id: create.id, result: null })
  await session.transport.progress(create.params.token,
    message => message.params.value.kind === "end", 10_000)
  session.openDocument({ uri: queryUri, version: 1, text: queryText })
  if (reopenDependency) session.openDocument({ uri: uri("Barrel.ets"), version: 1,
    text: sources["Barrel.ets"] })
  if (warm) {
    const definition = await preparedNavigation(session, "textDocument/definition", {
      textDocument: { uri: queryUri },
      position: warmImport ? { line: 0, character: 10 } : position,
    }, { timeoutMs: 20_000 })
    assert.equal(definition.error, undefined, JSON.stringify(definition.error))
    assert.deepEqual(definition.result, [{ uri: uri("Target.ets"), range: {
      start: { line: 0, character: 13 }, end: { line: 0, character: 18 },
    } }])
  }
  if (edit) session.changeDocument({ uri: queryUri, version: 2,
    text: queryText + "// unsaved comment invalidates the anchor snapshot\n" })
  if (editDependency) session.openDocument({ uri: uri("Barrel.ets"), version: 1,
    text: sources["Barrel.ets"] + "// changed open dependency\n" })
  if (editDiskDependency || moveDiskDeclaration) {
    const warmReferences = await session.request("textDocument/references", { textDocument: { uri: queryUri },
      position, context: { includeDeclaration: false } }, { timeoutMs: 30000 })
    assert.equal(warmReferences.error, undefined, JSON.stringify(warmReferences))
    assert.equal(warmReferences.result.length, 6)
  }
  if (editDiskDependency) fs.writeFileSync(path.join(workspace, "Target.ets"),
    sources["Target.ets"] + "// disk dependency changed before watcher delivery\n")
  if (moveDiskDeclaration) fs.writeFileSync(path.join(workspace, "Target.ets"),
    "// declaration moved before watcher delivery\n" + sources["Target.ets"])
  if (reopenDependency) {
    session.transport.send({ jsonrpc: "2.0", method: "textDocument/didClose",
      params: { textDocument: { uri: uri("Barrel.ets") } } })
    session.openDocument({ uri: uri("Barrel.ets"), version: 1,
      text: sources["Barrel.ets"] + "// reopened with different text at version 1\n" })
  }
  const referenceParams = {
    textDocument: { uri: queryUri }, position,
    context: { includeDeclaration: includeDeclaration || moveDiskDeclaration || shadow },
  }
  if (interrupt) {
    const id = 900
    session.transport.send({ jsonrpc: "2.0", id, method: "textDocument/references",
      params: referenceParams })
    await waitForBatch(logDirectory, interruptAfterRejection
      ? "references.anchor.seed.fallback" : "references.batch.start")
    if (interrupt === "edit") session.changeDocument({ uri: queryUri, version: 2,
      text: queryText + `export const fresh = new ${localExport ? "Thing" : "PublicThing"}()\n` })
    else session.transport.send({ jsonrpc: "2.0", method: "$/cancelRequest", params: { id } })
    const interrupted = await session.transport.response(id, 10_000)
    assert.equal(interrupted.error?.code, interrupt === "edit" ? -32801 : -32800)
    assert.equal(interrupted.result, undefined, "interrupted work must never return partial Locations")
  }
  const response = await session.request("textDocument/references", referenceParams,
    { timeoutMs: 30_000 })
  assert.equal(response.error, undefined, JSON.stringify(response.error))
  const expected = (shadow ? [["Target.ets", 1, 18, 23], ["Target.ets", 1, 42, 47]] : [
    ...(localExport ? [["Target.ets", 1, 24, 29]] : []),
    ...(includeDeclaration ? [["Target.ets", 0, 13, 18]] : []),
    ...(moveDiskDeclaration ? [["Target.ets", 1, 13, 18]] : []),
    ...(interrupt === "edit" ? [[localExport ? "Target.ets" : "Query.ets", 2, 25,
      localExport ? 30 : 36]] : []),
    ["Barrel.ets", 0, 9, 14], ["Barrel.ets", 0, 18, 29],
    ["Query.ets", 0, 9, 20], ["Query.ets", 1, 25, 36],
    ["Use.ets", 0, 9, 20], ["Use.ets", 1, 23, 34],
  ]).map(([file, line, start, end]) => ({ uri: uri(file), range: {
    start: { line, character: start }, end: { line, character: end },
  } }))
  const normalize = locations => locations.map(({ uri, range }) => JSON.stringify([
    uri, range.start.line, range.start.character, range.end.line, range.end.character,
  ])).sort()
  assert.deepEqual(normalize(response.result), normalize(expected))
  await session.close({ timeoutMs: 5_000 })
  const events = fs.readFileSync(path.join(logDirectory, "server.log"), "utf8")
    .split("\n").filter(Boolean).map(JSON.parse)
  const anchor = events.find(event => event.event === "references.anchor.complete")
    ?? events.find(event => event.event === "references.anchor.seed.accepted")
  assert.ok(anchor, "usage-site lookup must exercise the compiler anchor path")
  assertAnchorSelection(events, { unclassifiedOccurrence, localSeed, editDiskDependency, moveDiskDeclaration })
  const recoveryAnchor = events.filter(event => event.event === "references.anchor.complete")[1]
  const metrics = recordMetrics ? fs.readFileSync(path.join(root, "memory.jsonl"), "utf8")
    .split("\n").filter(Boolean).map(JSON.parse) : undefined
  return { anchor, recoveryAnchor, events, metrics }
}

async function waitForBatch(logDirectory, eventName = "references.batch.start") {
  const logPath = path.join(logDirectory, "server.log")
  const deadline = Date.now() + 10_000
  while (Date.now() < deadline) {
    if (fs.existsSync(logPath) && fs.readFileSync(logPath, "utf8").split("\n")
      .filter(Boolean).map(JSON.parse).some(event => event.event === eventName)) return
    await new Promise(resolve => setTimeout(resolve, 20))
  }
  throw new Error("Timed out waiting for the transient reference batch")
}
