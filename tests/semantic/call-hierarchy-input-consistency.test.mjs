import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { pathToFileURL } from "node:url"
import { LspProcess } from "../support/lsp-process.mjs"

for (const consistency of [undefined, "strict-disk"]) {
test(`refreshes complete project membership before each incoming request (${consistency ?? "snapshot"})`, async (t) => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-call-hierarchy-membership-refresh-"))
  t.after(() => fs.rmSync(workspace, { recursive: true, force: true }))
  const targetPath = path.join(workspace, "Target.ets")
  const callerPath = path.join(workspace, "Caller.ets")
  const targetText = "export function refreshedTarget(): string { return 'target' }\n"
  const callerText = [
    "import { refreshedTarget } from './Target'",
    "export function lateCaller(): string { return refreshedTarget() }",
    "",
  ].join("\n")
  fs.writeFileSync(targetPath, targetText, "utf8")
  const targetUri = pathToFileURL(targetPath).href
  const callerUri = pathToFileURL(callerPath).href
  const server = new LspProcess({ env: { ARKTS_QUERY_INPUT_CONSISTENCY: consistency } })
  t.after(() => server.close())

  server.send({
    jsonrpc: "2.0",
    id: 124,
    method: "initialize",
    params: {
      processId: process.pid,
      rootUri: pathToFileURL(workspace).href,
      capabilities: { general: { positionEncodings: ["utf-16"] } },
    },
  })
  await server.response(124)
  server.send({ jsonrpc: "2.0", method: "initialized", params: {} })
  server.send({
    jsonrpc: "2.0",
    method: "textDocument/didOpen",
    params: {
      textDocument: { uri: targetUri, languageId: "arkts", version: 1, text: targetText },
    },
  })
  server.send({
    jsonrpc: "2.0",
    id: 125,
    method: "textDocument/prepareCallHierarchy",
    params: {
      textDocument: { uri: targetUri },
      position: midpoint(exactTextRange(targetText, "refreshedTarget")),
    },
  })
  const prepared = await server.response(125)
  assert.equal(prepared.error, undefined, JSON.stringify(prepared.error))
  server.send({
    jsonrpc: "2.0",
    id: 126,
    method: "callHierarchy/incomingCalls",
    params: { item: prepared.result[0] },
  })
  const before = await server.response(126)
  assert.equal(before.error, undefined, JSON.stringify(before.error))
  assert.deepEqual(before.result, [])

  fs.writeFileSync(callerPath, callerText, "utf8")
  if (consistency === undefined) server.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
    params: { changes: [{ uri: callerUri, type: 1 }] } })
  server.send({
    jsonrpc: "2.0",
    id: 127,
    method: "callHierarchy/incomingCalls",
    params: { item: prepared.result[0] },
  })
  const after = await server.response(127)
  assert.equal(after.error, undefined, JSON.stringify(after.error))
  assert.deepEqual(after.result, [{
    from: {
      name: "lateCaller",
      kind: 12,
      uri: callerUri,
      range: {
        start: { line: 1, character: 0 },
        end: { line: 1, character: callerText.split("\n")[1].length },
      },
      selectionRange: exactTextRange(callerText, "lateCaller"),
      data: callHierarchyData(pathToFileURL(workspace).href),
    },
    fromRanges: exactTextRanges(callerText, "refreshedTarget").slice(1),
  }])
})

test(`refreshes unchanged membership source contents before each incoming request (${consistency ?? "snapshot"})`, async (t) => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-call-hierarchy-content-refresh-"))
  t.after(() => fs.rmSync(workspace, { recursive: true, force: true }))
  const targetPath = path.join(workspace, "Target.ets")
  const callerPath = path.join(workspace, "ZCaller.ets")
  const targetText = "export function contentTarget(): string { return 'target' }\n"
  const firstCallerText = "export function changedCaller(): string { return 'none' }\n"
  const secondCallerText = [
    "import { contentTarget } from './Target'",
    "export function changedCaller(): string { return contentTarget() }",
    "",
  ].join("\n")
  fs.writeFileSync(targetPath, targetText, "utf8")
  fs.writeFileSync(callerPath, firstCallerText, "utf8")
  for (let index = 0; index < 256; index += 1) {
    fs.writeFileSync(
      path.join(workspace, `A${String(index).padStart(3, "0")}.ets`),
      "",
      "utf8",
    )
  }
  const targetUri = pathToFileURL(targetPath).href
  const callerUri = pathToFileURL(callerPath).href
  const server = new LspProcess({ env: { ARKTS_QUERY_INPUT_CONSISTENCY: consistency } })
  t.after(() => server.close())

  server.send({
    jsonrpc: "2.0",
    id: 131,
    method: "initialize",
    params: {
      processId: process.pid,
      rootUri: pathToFileURL(workspace).href,
      capabilities: { general: { positionEncodings: ["utf-16"] } },
    },
  })
  await server.response(131)
  server.send({ jsonrpc: "2.0", method: "initialized", params: {} })
  server.send({
    jsonrpc: "2.0",
    method: "textDocument/didOpen",
    params: {
      textDocument: { uri: targetUri, languageId: "arkts", version: 1, text: targetText },
    },
  })
  server.send({
    jsonrpc: "2.0",
    id: 132,
    method: "textDocument/prepareCallHierarchy",
    params: {
      textDocument: { uri: targetUri },
      position: midpoint(exactTextRange(targetText, "contentTarget")),
    },
  })
  const prepared = await server.response(132)
  assert.equal(prepared.error, undefined, JSON.stringify(prepared.error))
  server.send({
    jsonrpc: "2.0",
    id: 133,
    method: "callHierarchy/incomingCalls",
    params: { item: prepared.result[0] },
  })
  const before = await server.response(133)
  assert.equal(before.error, undefined, JSON.stringify(before.error))
  assert.deepEqual(before.result, [])

  fs.writeFileSync(callerPath, secondCallerText, "utf8")
  if (consistency === undefined) server.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
    params: { changes: [{ uri: callerUri, type: 2 }] } })
  server.send({
    jsonrpc: "2.0",
    id: 134,
    method: "callHierarchy/incomingCalls",
    params: { item: prepared.result[0] },
  })
  const after = await server.response(134)
  assert.equal(after.error, undefined, JSON.stringify(after.error))
  assert.equal(after.result.length, 1)
  assert.equal(after.result[0].from.uri, callerUri)
  assert.equal(after.result[0].from.name, "changedCaller")
  assert.deepEqual(
    after.result[0].fromRanges,
    exactTextRanges(secondCallerText, "contentTarget").slice(1),
  )
})

}

function callHierarchyData(rootUri) {
  return {
    arktsCallHierarchy: {
      protocol: 1,
      rootUri,
    },
  }
}
function exactTextRanges(text, needle) {
  const ranges = []
  let offset = 0
  while ((offset = text.indexOf(needle, offset)) >= 0) {
    ranges.push(rangeAt(text, offset, needle.length))
    offset += needle.length
  }
  return ranges
}

function exactTextRange(text, needle) {
  const offset = text.indexOf(needle)
  assert.notEqual(offset, -1, `${JSON.stringify(needle)} must exist in fixture`)
  return rangeAt(text, offset, needle.length)
}

function rangeAt(text, offset, length) {
  return { start: positionAt(text, offset), end: positionAt(text, offset + length) }
}

function positionAt(text, offset) {
  const before = text.slice(0, offset)
  const lines = before.split("\n")
  return { line: lines.length - 1, character: lines.at(-1).length }
}

function midpoint(range) {
  return { line: range.start.line, character: range.start.character + 1 }
}
