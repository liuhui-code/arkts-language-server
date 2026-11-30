import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { createRequire } from "node:module"
import { pathToFileURL } from "node:url"
import test from "node:test"

import { buildSync } from "esbuild"

import { projectRoot } from "./support/lsp-process.mjs"

const workspaceUri = pathToFileURL(path.join(os.tmpdir(), "arkts-supervisor-lanes-workspace")).href
const mainUri = `${workspaceUri}/Main.ets`

test("routes an interactive response while references remain detached", async (t) => {
  const protocol = buildDriver(t)
  const endpoint = new FakeEndpoint()
  const supervisor = new protocol.RootSemanticWorkerSupervisor({
    rootUri: workspaceUri,
    epoch: 7,
    endpoint,
    waitForDisposeDeadline: () => new Promise(() => {}),
  })
  const references = supervisor.request({
    method: "references",
    uri: mainUri,
    expectedDocumentVersion: 1,
    args: { position: { line: 0, character: 0 }, includeDeclaration: true },
  })
  const hover = supervisor.request({
    method: "hover",
    uri: mainUri,
    expectedDocumentVersion: 1,
    args: { position: { line: 0, character: 0 } },
  })
  assert.deepEqual(endpoint.sent.map(message => message.method), ["references", "hover"])

  endpoint.message(success(protocol, endpoint.sent[1], { contents: "interactive" }))
  assert.deepEqual(await hover.result, { contents: "interactive" })
  let referencesSettled = false
  void references.result.then(
    () => { referencesSettled = true },
    () => { referencesSettled = true },
  )
  await Promise.resolve()
  assert.equal(referencesSettled, false)

  const mutation = supervisor.mutate({
    kind: "change",
    uri: mainUri,
    documentVersion: 2,
    text: "const current = 2\n",
  })
  assert.equal(endpoint.sent[2].kind, "change")
  assert.equal(
    Atomics.load(new Int32Array(endpoint.sent[0].cancelCell), 0),
    protocol.SemanticWorkerCancelState.contentModified,
  )
  endpoint.message({
    protocol: protocol.SEMANTIC_WORKER_PROTOCOL_VERSION,
    epoch: 7,
    appliedRevision: 1,
  })
  await mutation
  endpoint.message(success(protocol, endpoint.sent[0], { status: "complete", references: [] }))
  await assert.rejects(references.result, error => error.code === "content-modified")
  await supervisor.dispose()
})

test("completion priority is bounded for queued highlights and definition prefetch too", async t => {
  const protocol = buildDriver(t), endpoint = new FakeEndpoint()
  const supervisor = new protocol.RootSemanticWorkerSupervisor({ rootUri: workspaceUri, epoch: 7,
    endpoint, waitForDisposeDeadline: () => new Promise(() => {}) })
  const request = method => supervisor.request({ method, uri: mainUri,
    expectedDocumentVersion: 1, args: { position: { line: 0, character: 0 } } })
  const held = request("hover"), highlight = request("documentHighlights"), definition = request("define")
  const first = request("complete"), second = request("complete")
  const finish = value => endpoint.message(success(protocol, endpoint.sent.at(-1), value))
  finish(null); await held.result
  assert.equal(endpoint.sent.at(-1).method, "complete")
  finish({ items: [], isIncomplete: false }); await first.result
  assert.equal(endpoint.sent.at(-1).method, "documentHighlights", "oldest read runs after one bypass")
  finish([]); await highlight.result
  assert.equal(endpoint.sent.at(-1).method, "complete")
  finish({ items: [], isIncomplete: false }); await second.result
  assert.equal(endpoint.sent.at(-1).method, "define", "prefetch still makes forward progress")
  finish([]); await definition.result
  await supervisor.dispose()
})

class FakeEndpoint {
  sent = []
  handlers

  listen(handlers) {
    this.handlers = handlers
    return () => { this.handlers = undefined }
  }

  send(message) {
    this.sent.push(message)
  }

  message(message) {
    this.handlers?.message(message)
  }

  terminate() {}
}

function success(protocol, request, value) {
  return {
    protocol: protocol.SEMANTIC_WORKER_PROTOCOL_VERSION,
    epoch: request.epoch,
    id: request.id,
    appliedRevision: request.requiredRevision,
    documentVersion: request.expectedDocumentVersion,
    ok: true,
    value,
  }
}

function buildDriver(t, entry = "semantic-worker-supervisor") {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-supervisor-lanes-"))
  const outfile = path.join(directory, "driver.cjs")
  buildSync({
    entryPoints: [path.join(projectRoot, "src", "semantic", `${entry}.ts`)],
    bundle: true,
    platform: "node",
    target: "node20",
    format: "cjs",
    outfile,
    logLevel: "silent",
  })
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  return createRequire(import.meta.url)(outfile)
}

test("foreground demand identifies only the dispatched owner and preserves queued diagnostic debt", async t => {
  const protocol = buildDriver(t), endpoint = new FakeEndpoint(), demands = []
  const supervisor = new protocol.RootSemanticWorkerSupervisor({ rootUri: workspaceUri, epoch: 7,
    endpoint, waitForDisposeDeadline: () => Promise.resolve(), onForegroundDemand: (wire, owner) => demands.push({ wire, owner }) })
  const input = { method: "diagnose", uri: mainUri, expectedDocumentVersion: 1, args: {} }
  const firstOwner = {}, queuedOwner = {}
  const first = supervisor.request(input, firstOwner), queued = supervisor.request(input, queuedOwner)
  const foreground = () => supervisor.request({ method: "define", uri: mainUri, expectedDocumentVersion: 1,
    args: { position: { line: 0, character: 0 } } })
  const read = foreground()
  assert.equal(demands.length, 1)
  assert.equal(demands[0].owner, firstOwner)
  assert.equal(demands[0].wire.id, endpoint.sent[0].id)
  const cancelled = assert.rejects(first.result, error => error.code === "client-cancelled")
  first.cancel(protocol.SemanticWorkerCancelState.clientCancelled)
  endpoint.message(success(protocol, endpoint.sent[0], []))
  assert.equal(endpoint.sent[1].method, "define")
  endpoint.message(success(protocol, endpoint.sent[1], [])); await read.result
  assert.equal(endpoint.sent[2].method, "diagnose")
  const following = foreground()
  assert.equal(demands.length, 1, "queued bypass debt must survive dispatch instead of becoming another yield")
  endpoint.message(success(protocol, endpoint.sent[2], [])); await queued.result
  endpoint.message(success(protocol, endpoint.sent[3], [])); await following.result
  await cancelled
  await supervisor.dispose()
})

test("a failed foreground-demand callback settles admitted requests rather than orphaning them", async t => {
  const protocol = buildDriver(t), endpoint = new FakeEndpoint()
  const supervisor = new protocol.RootSemanticWorkerSupervisor({ rootUri: workspaceUri, epoch: 7,
    endpoint, waitForDisposeDeadline: () => Promise.resolve(), onForegroundDemand: () => { throw Error("policy fault") } })
  t.after(() => supervisor.dispose())
  const diagnosis = supervisor.request({ method: "diagnose", uri: mainUri, expectedDocumentVersion: 1, args: {} }, {})
  const failedDiagnosis = assert.rejects(diagnosis.result, error => error.code === "worker-unavailable")
  let read
  assert.doesNotThrow(() => { read = supervisor.request({ method: "define", uri: mainUri, expectedDocumentVersion: 1,
    args: { position: { line: 0, character: 0 } } }) })
  await Promise.all([failedDiagnosis, assert.rejects(read.result, error => error.code === "worker-unavailable")])
})

test("queued global classification is retained without rescanning canonical request inputs", t => {
  const { SemanticWorkerPendingReads } = buildDriver(t, "semantic-worker-pending-reads")
  const pending = new SemanticWorkerPendingReads()
  let reads = 0
  for (let i = 0; i < 100; i++) {
    const input = { get method() { reads++; return "hover" }, uri: mainUri }
    assert.equal(pending.add({ input }), true)
  }
  const before = reads
  for (let i = 0; i < 100; i++) assert.equal(pending.hasGlobal(), false)
  assert.equal(reads, before, "an immutable method class must not be walked again on every foreground admission")
  pending.drain()
  const global = { input: { method: "references", uri: mainUri } }
  assert.equal(pending.add(global), true); assert.equal(pending.hasGlobal(), true)
  assert.equal(pending.remove(global), true); assert.equal(pending.hasGlobal(), false)
  assert.equal(pending.remove(global), false)
  pending.add(global); assert.equal(pending.take(false).request, global); assert.equal(pending.hasGlobal(), false)
  pending.add(global); pending.drain(); assert.equal(pending.hasGlobal(), false)
})

for (const remove of [false, true]) {
  test(`workspace mutation coalescing ${remove ? "removes" : "preserves"} the latest owned namespace policy`, async t => {
    const protocol = buildDriver(t)
    const endpoint = new FakeEndpoint()
    const supervisor = new protocol.RootSemanticWorkerSupervisor({ rootUri: workspaceUri, epoch: 7,
      endpoint, waitForDisposeDeadline: () => Promise.resolve() })
    const first = supervisor.mutate({ kind: "open", uri: mainUri, documentVersion: 1, text: "struct Main {}" })
    const directory = { directory: path.join(os.tmpdir(), "arkts-supervisor-lanes-workspace/Cache/workspaces", "a".repeat(64)),
      dev: "1", ino: "2", birthtimeNs: "3" }
    const base = { kind: "workspaceFilesChanged", rootUri: workspaceUri, rootDirty: true,
      resourceDirty: false, resourceChanged: false, changes: [] }
    const added = supervisor.mutate({ ...base, managedSourceNamespaces: [directory] })
    directory.ino = "9"
    const changed = supervisor.mutate({ ...base, rootDirty: false, changes: [{ uri: mainUri, kind: "changed" }] })
    const removed = remove ? supervisor.mutate({ ...base, managedSourceNamespaces: [] }) : undefined
    assert.equal(endpoint.sent.length, 1, "the first unacknowledged mutation is the ordering barrier")
    endpoint.message({ protocol: endpoint.sent[0].protocol, epoch: 7, appliedRevision: 1 })
    await first
    assert.equal(endpoint.sent.length, 2)
    const wire = endpoint.sent[1]
    assert.equal(wire.revision, 2)
    assert.equal(wire.rootDirty, true)
    assert.deepEqual(wire.changes, [{ uri: mainUri, kind: "changed" }])
    assert.deepEqual(wire.managedSourceNamespaces, remove ? [] : [{ ...directory, ino: "2" }])
    endpoint.message({ protocol: endpoint.sent[1].protocol, epoch: 7, appliedRevision: 2 })
    await Promise.all([added, changed, removed])
    await supervisor.dispose()
  })
}
