import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { pathToFileURL } from "node:url"

import { LspProcess } from "../support/lsp-process.mjs"
import { preparedNavigationResponse } from "../support/prepared-navigation-lsp.mjs"
import {
  fixtureRoot, documentUri, resourceUri, documentText, resourceText, sdkRoot,
  suffixRangeOf, positionAt, completionItems, definitionLocations, resourceLabels, midpoint,
  resourceJson, resourceCollectionJson,
} from "../support/arkui-language-fixture.mjs"

test("publishes a bounded incomplete ArkUI completion list through stdio", async (t) => {
  const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-arkui-completion-lsp-"))
  const resourcePath = path.join(
    temporaryRoot,
    "resources",
    "base",
    "element",
    "string.json",
  )
  fs.mkdirSync(path.dirname(resourcePath), { recursive: true })
  const names = Array.from(
    { length: 129 },
    (_, index) => `item${String(index).padStart(3, "0")}`,
  )
  fs.writeFileSync(resourcePath, resourceCollectionJson(names), "utf8")
  const source = 'const value = $r("app.string.item")\n'
  const temporaryDocumentPath = path.join(temporaryRoot, "Page.ets")
  fs.writeFileSync(temporaryDocumentPath, source, "utf8")
  const temporaryDocumentUri = pathToFileURL(temporaryDocumentPath).href
  const server = new LspProcess({ env: { ARKLINE_HARMONY_SDK_PATH: sdkRoot } })
  t.after(async () => {
    try {
      await server.close()
    } finally {
      fs.rmSync(temporaryRoot, { recursive: true, force: true })
    }
  })
  server.send({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      processId: process.pid,
      rootUri: pathToFileURL(temporaryRoot).href,
      capabilities: { general: { positionEncodings: ["utf-16"] } },
    },
  })
  await server.response(1)
  server.send({ jsonrpc: "2.0", method: "initialized", params: {} })
  server.send({
    jsonrpc: "2.0",
    method: "textDocument/didOpen",
    params: {
      textDocument: {
        uri: temporaryDocumentUri,
        languageId: "arkts",
        version: 1,
        text: source,
      },
    },
  })
  server.send({
    jsonrpc: "2.0",
    id: 2,
    method: "textDocument/completion",
    params: {
      textDocument: { uri: temporaryDocumentUri },
      position: positionAt(source, source.indexOf('")')),
      context: { triggerKind: 1 },
    },
  })

  const response = await server.response(2)
  assert.equal(response.error, undefined, JSON.stringify(response.error))
  assert.equal(Array.isArray(response.result), false)
  assert.equal(response.result.isIncomplete, true)
  assert.deepEqual(response.result.items.map(({ label }) => label), names.slice(0, 128))
})

test("completes and defines an ArkUI string resource through $r", async (t) => {
  const completionRange = suffixRangeOf(documentText, "app.string.ti", "ti")
  const definitionRange = suffixRangeOf(documentText, "app.string.title", "title")
  const resourceKeyRange = suffixRangeOf(resourceText, '"name": "title', "title")
  const completionLine = documentText.split("\n")[completionRange.start.line]
  const completionPrefix = completionLine.slice(0, completionRange.start.character)
  assert.match(completionPrefix, /😀/)
  assert.equal(
    completionPrefix.length - Array.from(completionPrefix).length,
    1,
    "the resource completion must use an emoji-derived UTF-16 position",
  )

  const server = new LspProcess({
    env: { ARKLINE_HARMONY_SDK_PATH: sdkRoot },
  })
  t.after(async () => server.close())
  server.send({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      processId: process.pid,
      rootUri: pathToFileURL(fixtureRoot).href,
      capabilities: { general: { positionEncodings: ["utf-16"] } },
    },
  })
  const initialized = await server.response(1)
  assert.equal(initialized.error, undefined, JSON.stringify(initialized.error))
  server.send({ jsonrpc: "2.0", method: "initialized", params: {} })
  server.send({
    jsonrpc: "2.0",
    method: "textDocument/didOpen",
    params: {
      textDocument: {
        uri: documentUri,
        languageId: "arkts",
        version: 1,
        text: documentText,
      },
    },
  })

  server.send({
    jsonrpc: "2.0",
    id: 2,
    method: "textDocument/completion",
    params: {
      textDocument: { uri: documentUri },
      position: completionRange.end,
      context: { triggerKind: 1 },
    },
  })
  server.send({
    jsonrpc: "2.0",
    id: 3,
    method: "textDocument/definition",
    params: {
      textDocument: { uri: documentUri },
      position: midpoint(definitionRange),
    },
  })

  const definitionPromise = preparedNavigationResponse(server, 3, "textDocument/definition", {
    textDocument: { uri: documentUri }, position: midpoint(definitionRange),
  })
  const completion = await server.response(2)
  const definition = await definitionPromise
  const completionItems = Array.isArray(completion.result)
    ? completion.result
    : completion.result?.items ?? []
  const definitionLocations = definition.result === null || definition.result === undefined
    ? []
    : Array.isArray(definition.result)
      ? definition.result
      : [definition.result]

  assert.deepEqual({
    completionError: completion.error ?? null,
    titleItems: completionItems
      .filter(({ label }) => label === "title")
      .map(({ label, textEdit }) => ({ label, textEdit })),
    definitionError: definition.error ?? null,
    definitionLocations,
  }, {
    completionError: null,
    titleItems: [{
      label: "title",
      textEdit: { range: completionRange, newText: "title" },
    }],
    definitionError: null,
    definitionLocations: [{ uri: resourceUri, range: resourceKeyRange }],
  })
})

test("refreshes a cached ArkUI resource before the next request after a watched change", async (t) => {
  const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-arkui-watch-"))
  const workspaceRoot = path.join(temporaryRoot, "workspace")
  const temporarySdkRoot = path.join(workspaceRoot, "sdk", "openharmony")
  const temporaryResourcePath = path.join(
    workspaceRoot,
    "resources",
    "base",
    "element",
    "string.json",
  )
  fs.cpSync(sdkRoot, temporarySdkRoot, { recursive: true })
  fs.mkdirSync(path.dirname(temporaryResourcePath), { recursive: true })
  fs.writeFileSync(temporaryResourcePath, resourceJson("title"), "utf8")
  const text = [
    "struct WatchedResourcePage {",
    "  build() {",
    '    const choice = $r("app.string.")',
    '    const oldValue = $r("app.string.title")',
    '    const newValue = $r("app.string.subtitle")',
    "  }",
    "}",
    "",
  ].join("\n")
  const temporaryDocumentPath = path.join(workspaceRoot, "WatchedResourcePage.ets")
  fs.writeFileSync(temporaryDocumentPath, text, "utf8")
  const temporaryDocumentUri = pathToFileURL(temporaryDocumentPath).href
  const temporaryResourceUri = pathToFileURL(temporaryResourcePath).href
  const rootUri = pathToFileURL(workspaceRoot).href
  const completionPosition = positionAt(text, text.indexOf('")', text.indexOf("app.string.")))
  const oldRange = suffixRangeOf(text, "app.string.title", "title")
  const newRange = suffixRangeOf(text, "app.string.subtitle", "subtitle")
  const server = new LspProcess({
    env: { ARKLINE_HARMONY_SDK_PATH: temporarySdkRoot },
  })
  t.after(async () => {
    try {
      await server.close()
    } finally {
      fs.rmSync(temporaryRoot, { recursive: true, force: true })
    }
  })

  server.send({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      processId: process.pid,
      rootUri,
      capabilities: { general: { positionEncodings: ["utf-16"] } },
    },
  })
  const initialized = await server.response(1)
  assert.equal(initialized.error, undefined, JSON.stringify(initialized.error))
  server.send({ jsonrpc: "2.0", method: "initialized", params: {} })
  server.send({
    jsonrpc: "2.0",
    method: "textDocument/didOpen",
    params: {
      textDocument: {
        uri: temporaryDocumentUri,
        languageId: "arkts",
        version: 1,
        text,
      },
    },
  })

  const initialItems = await completionItems(server, 2, temporaryDocumentUri, completionPosition)
  const initialDefinition = await definitionLocations(
    server,
    3,
    temporaryDocumentUri,
    midpoint(oldRange),
  )
  assert.deepEqual(resourceLabels(initialItems), ["title"])
  assert.equal(initialDefinition[0]?.uri, temporaryResourceUri)

  const changedResourceText = resourceJson("subtitle")
  fs.writeFileSync(temporaryResourcePath, changedResourceText, "utf8")
  server.send({
    jsonrpc: "2.0",
    method: "workspace/didChangeWatchedFiles",
    params: { changes: [{ uri: temporaryResourceUri, type: 2 }] },
  })
  const changedItemsPromise = completionItems(
    server,
    4,
    temporaryDocumentUri,
    completionPosition,
  )
  const oldDefinitionPromise = definitionLocations(
    server,
    5,
    temporaryDocumentUri,
    midpoint(oldRange),
  )
  const newDefinitionPromise = definitionLocations(
    server,
    6,
    temporaryDocumentUri,
    midpoint(newRange),
  )
  const [changedItems, oldDefinition, newDefinition] = await Promise.all([
    changedItemsPromise,
    oldDefinitionPromise,
    newDefinitionPromise,
  ])
  const changedKeyRange = suffixRangeOf(
    changedResourceText,
    '"name": "subtitle',
    "subtitle",
  )

  assert.deepEqual(resourceLabels(changedItems), ["subtitle"])
  assert.deepEqual(oldDefinition, [])
  assert.deepEqual(newDefinition, [{ uri: temporaryResourceUri, range: changedKeyRange }])
})

test("publishes no diagnostics for declared ArkUI component and resource DSL", async (t) => {
  const { server, documentUri, text } = await openDiagnosticFixture(t, "ValidPage.ets", 5)
  const published = await server.notification(
    "textDocument/publishDiagnostics",
    ({ params }) => params.uri === documentUri && params.version === 5,
  )

  assert.deepEqual(published.params, {
    uri: documentUri,
    version: 5,
    diagnostics: [],
  }, text)
})

test("publishes a numeric syntax diagnostic at its exact UTF-16 token range", async (t) => {
  const { server, documentUri, text } = await openDiagnosticFixture(t, "SyntaxBroken.ets", 9)
  const expectedRange = suffixRangeOf(text, "values = [1 2", "2")
  const diagnosticLine = text.split("\n")[expectedRange.start.line]
  const diagnosticPrefix = diagnosticLine.slice(0, expectedRange.start.character)
  assert.match(diagnosticPrefix, /😀/)
  assert.equal(
    diagnosticPrefix.length - Array.from(diagnosticPrefix).length,
    1,
    "the syntax diagnostic must use an emoji-derived UTF-16 range",
  )

  const published = await server.notification(
    "textDocument/publishDiagnostics",
    ({ params }) => params.uri === documentUri && params.version === 9,
  )
  const syntaxDiagnostics = published.params.diagnostics
    .filter(({ code }) => code === 1005)
    .map(({ code, severity, source, range }) => ({ code, severity, source, range }))

  assert.deepEqual(syntaxDiagnostics, [{
    code: 1005,
    severity: 1,
    source: "arkts",
    range: expectedRange,
  }])
})

async function openDiagnosticFixture(t, fileName, version) {
  const documentPath = path.join(fixtureRoot, fileName)
  const documentUri = pathToFileURL(documentPath).href
  const text = fs.readFileSync(documentPath, "utf8")
  const server = new LspProcess({
    env: { ARKLINE_HARMONY_SDK_PATH: sdkRoot },
  })
  t.after(async () => server.close())
  server.send({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      processId: process.pid,
      rootUri: pathToFileURL(fixtureRoot).href,
      capabilities: {
        general: { positionEncodings: ["utf-16"] },
        textDocument: { publishDiagnostics: { versionSupport: true } },
      },
    },
  })
  const initialized = await server.response(1)
  assert.equal(initialized.error, undefined, JSON.stringify(initialized.error))
  server.send({ jsonrpc: "2.0", method: "initialized", params: {} })
  server.send({
    jsonrpc: "2.0",
    method: "textDocument/didOpen",
    params: {
      textDocument: { uri: documentUri, languageId: "arkts", version, text },
    },
  })
  return { server, documentUri, text }
}
