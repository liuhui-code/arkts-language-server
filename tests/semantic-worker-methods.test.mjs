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
    ["incomingCalls", { item: callHierarchyItem, sourceFingerprint: "b".repeat(64) }], ["semanticReadiness", { prepare: false }], ["prepareDocument", {}],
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
