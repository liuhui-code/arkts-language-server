import assert from "node:assert/strict"
import test from "node:test"
import { buildDriver } from "./support/semantic-worker-protocol-driver.mjs"

test("accepts only the current semantic method allowlist with exact argument families", (t) => {
  const protocol = buildDriver(t)
  const position = { position: { line: 1, character: 2 } }
  const range = {
    range: {
      start: { line: 1, character: 2 },
      end: { line: 3, character: 4 },
    },
  }
  const callHierarchyItem = {
    uri: "file:///workspace/Main.ets",
    name: "build",
    kind: "method",
    range: range.range,
    selectionRange: {
      start: { line: 1, character: 2 },
      end: { line: 1, character: 4 },
    },
  }
  const cases = [
    ["complete", position],
    ["resolveCompletion", { ...position, completion: { label: "value", data: { source: "sdk" } } }],
    ["define", position],
    ["typeDefinitions", position],
    ["implementations", position],
    ["references", { ...position, includeDeclaration: false }],
    ["prepareRename", position],
    ["rename", { ...position, newName: "nextName" }],
    ["documentHighlights", position],
    ["inlayHints", range],
    ["foldingRanges", { lineFoldingOnly: true, rangeLimit: 50 }],
    ["formatDocument", {
      options: {
        tabSize: 2,
        insertSpaces: true,
        trimTrailingWhitespace: true,
        insertFinalNewline: true,
        trimFinalNewlines: false,
      },
    }],
    ["documentSymbols", {}],
    ["diagnose", {}],
    ["codeActions", range],
    ["resolveCodeAction", { action: { title: "Fix", fingerprint: "sha256:fixed" } }],
    ["hover", position],
    ["signatureHelp", {
      ...position,
      triggerReason: { kind: "characterTyped", triggerCharacter: "(" },
    }],
    ["prepareCallHierarchy", position],
    ["outgoingCalls", { item: callHierarchyItem, sourceFingerprint: "a".repeat(64) }],
    ["incomingCalls", { item: callHierarchyItem, sourceFingerprint: "b".repeat(64) }], ["semanticReadiness", { prepare: false }], ["prepareDocument", {}], ["prepareScope", {}],
  ]

  assert.deepEqual(protocol.SEMANTIC_WORKER_METHODS, cases.map(([method]) => method))
  assert.equal(Object.isFrozen(protocol.SEMANTIC_WORKER_METHODS), true)
  for (const [index, [method, args]] of cases.entries()) {
    const decoded = protocol.decodeSemanticWorkerRequest(requestEnvelope(protocol, {
      id: index + 1,
      method,
      args, ...(method === "semanticReadiness" ? { uri: "file:///workspace", expectedDocumentVersion: null } : {}),
    }))
    assert.equal(decoded.method, method)
    assert.deepEqual(decoded.args, args)
  }
})

function requestEnvelope(protocol, overrides = {}) {
  return {
    protocol: protocol.SEMANTIC_WORKER_PROTOCOL_VERSION,
    epoch: 1,
    id: 1,
    requiredRevision: 1,
    method: "complete",
    uri: "file:///workspace/Main.ets",
    expectedDocumentVersion: 1,
    args: { position: { line: 0, character: 0 } },
    cancelCell: protocol.createSemanticWorkerCancellationCell(),
    ...overrides,
  }
}

test("foreground scope handoffs use a closed marker without granting document preparation or arbitrary roots", t => {
  const p = buildDriver(t), lifetime = p.createSemanticWorkerCancellationCell()
  const args = { scope: "current", lifetime, foreground: true }
  assert.deepEqual(p.decodeSemanticWorkerRequest(requestEnvelope(p, { method: "prepareScope", args })).args, args)
  for (const invalid of [{ ...args, foreground: false }, { ...args, roots: [] },
    { ...args, get foreground() { throw Error("must not invoke accessor") } }])
    assert.throws(() => p.decodeSemanticWorkerRequest(requestEnvelope(p, { method: "prepareScope", args: invalid })))
  assert.throws(() => p.decodeSemanticWorkerRequest(requestEnvelope(p, { method: "prepareDocument", args: { lifetime, foreground: true } })))
})

test("permits only canonical safe worker errors and strips no arbitrary failure detail", (t) => {
  const protocol = buildDriver(t)
  const base = {
    protocol: protocol.SEMANTIC_WORKER_PROTOCOL_VERSION,
    epoch: 3,
    id: 11,
    appliedRevision: 17,
    documentVersion: 8,
    ok: false,
  }
  const expected = [
    ["preparation-pending", "Semantic preparation handoff is pending"],
    ["document-preparation-required", "Semantic document scope preparation required"],
    ["group-preparation-required", "Semantic group preparation required"],
    ["scope-preparation-required", "Semantic scope preparation required"],
    ["client-cancelled", "Semantic request cancelled"],
    ["content-modified", "Semantic document changed"],
    ["invalid-request", "Invalid semantic worker request"],
    ["workspace-incomplete", "Semantic workspace is incomplete"],
    ["queue-overflow", "Semantic worker queue is full"],
    ["worker-unavailable", "Semantic worker unavailable"],
    ["restart-required", "Semantic worker restart required"],
    ["internal-error", "Semantic worker request failed"],
  ]

  assert.deepEqual(protocol.SEMANTIC_WORKER_ERROR_CODES, expected.map(([code]) => code))
  for (const [code, message] of expected) {
    const error = protocol.createSemanticWorkerError(code)
    const response = protocol.decodeSemanticWorkerResponse({ ...base, error })
    assert.deepEqual(response.error, { code, message })
    assert.equal(Object.isFrozen(error), true)
    assert.equal(Object.isFrozen(response.error), true)
  }

  for (const error of [
    { code: "internal-error", message: "ENOENT /Users/private/project/Main.ets" },
    { code: "internal-error", message: "Semantic worker request failed", stack: "secret" },
    { code: "arbitrary", message: "Semantic worker request failed" },
  ]) {
    assert.throws(
      () => protocol.decodeSemanticWorkerResponse({ ...base, error }),
      /Invalid semantic worker response/,
    )
  }
})

test("preparation accepts a bounded shared lifetime without opening the JSON argument vocabulary", t => {
  const protocol = buildDriver(t)
  for (const method of ["prepareDocument", "prepareScope"]) {
    const lifetime = protocol.createSemanticWorkerCancellationCell()
    const args = { lifetime, ...(method === "prepareScope" ? { scope: "current" } : {}) }
    const request = protocol.decodeSemanticWorkerRequest(requestEnvelope(protocol, { method, args }))
    assert.equal(request.args.lifetime, lifetime)
    assert.equal(Object.isFrozen(request.args), true)
    for (const invalid of [new ArrayBuffer(4), new SharedArrayBuffer(8), null, {}]) {
      assert.throws(() => protocol.decodeSemanticWorkerRequest(requestEnvelope(protocol,
        { method, args: { ...args, lifetime: invalid } })), /Invalid semantic worker request/)
    }
    assert.throws(() => protocol.decodeSemanticWorkerRequest(requestEnvelope(protocol,
      { method, args: { ...args, roots: ["file:///private"] } })), /Invalid semantic worker request/)
    if (method === "prepareDocument") assert.throws(() => protocol.decodeSemanticWorkerRequest(requestEnvelope(protocol,
      { method, args: { ...args, scope: "current" } })), /Invalid semantic worker request/)
  }
})
