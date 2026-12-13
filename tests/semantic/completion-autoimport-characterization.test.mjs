import { preparedNavigation, preparedNavigationResponse } from "../support/prepared-navigation-lsp.mjs"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath, pathToFileURL } from "node:url"

import { CompletionItemKind } from "vscode-languageserver/node.js"

import { applyTextEdits } from "../support/lsp-edits.mjs"
import { LspSession } from "../support/lsp-session.mjs"
import { LspProcess, projectRoot } from "../support/lsp-process.mjs"
import { materializeConformanceWorkspace } from "../support/materialize-conformance-workspace.mjs"

import { midpoint, positionAt, textInRange, withoutOpaqueCompletionData } from "../support/semantic-characterization-ranges.mjs"

test("completes an unopened class from a two-character prefix", async (t) => {
  const materialized = await materializeConformanceWorkspace()
  const completion = materialized.cases["completion.unicode"]
  const home = fs.readFileSync(fileURLToPath(completion.uri), "utf8")
  const shortRange = {
    start: completion.range.start,
    end: {
      line: completion.range.start.line,
      character: completion.range.start.character + 2,
    },
  }
  const homeWithShortPrefix = applyTextEdits(home, [{
    range: completion.range,
    newText: "Gr",
  }])
  const session = new LspSession({
    command: process.execPath,
    args: [path.join(projectRoot, "dist", "server.cjs"), "--stdio"],
    cwd: projectRoot,
    env: {
      HOME: path.join(materialized.root, "missing-home"),
      DEVECO_SDK_HOME: path.join(materialized.root, "missing-deveco"),
      ARKLINE_HARMONY_SDK_PATH: path.join(materialized.corpusRoot, "sdk", "openharmony"),
    },
    rootUri: pathToFileURL(materialized.workspaceRoot).href,
    capabilities: { general: { positionEncodings: ["utf-16"] } },
  })
  t.after(async () => {
    try {
      await session.close()
    } finally {
      await fs.promises.rm(materialized.root, { recursive: true, force: true })
    }
  })

  assert.equal(textInRange(homeWithShortPrefix, shortRange), "Gr")
  await session.initialize()
  session.openDocument({
    uri: completion.uri,
    languageId: "arkts",
    version: 1,
    text: homeWithShortPrefix,
  })
  const response = await session.request("textDocument/completion", {
    textDocument: { uri: completion.uri },
    position: shortRange.end,
  })

  assert.equal(response.error, undefined, JSON.stringify(response.error))
  const items = Array.isArray(response.result) ? response.result : response.result?.items ?? []
  const greeters = items.filter((item) => item.label === "Greeter")
  assert.equal(greeters.length, 1, `Expected one Greeter in ${JSON.stringify(items)}`)
  assert.equal(greeters[0].kind, CompletionItemKind.Class)
  assert.deepEqual(greeters[0].textEdit, {
    range: shortRange,
    newText: "Greeter",
  })
})

test("resolves and applies an unopened class auto-import through the production server", async (t) => {
  const materialized = await materializeConformanceWorkspace()
  const completion = materialized.cases["completion.unicode"]
  const definition = materialized.cases["greeter.definition"]
  const home = fs.readFileSync(fileURLToPath(completion.uri), "utf8")
  const greeterSource = fs.readFileSync(fileURLToPath(definition.uri), "utf8")
  const session = new LspSession({
    command: process.execPath,
    args: [path.join(projectRoot, "dist", "server.cjs"), "--stdio"],
    cwd: projectRoot,
    env: {
      HOME: path.join(materialized.root, "missing-home"),
      DEVECO_SDK_HOME: path.join(materialized.root, "missing-deveco"),
      ARKLINE_HARMONY_SDK_PATH: path.join(materialized.corpusRoot, "sdk", "openharmony"),
    },
    rootUri: pathToFileURL(materialized.workspaceRoot).href,
    capabilities: { general: { positionEncodings: ["utf-16"] } },
  })
  t.after(async () => {
    try {
      await session.close()
    } finally {
      await fs.promises.rm(materialized.root, { recursive: true, force: true })
    }
  })

  assert.equal(textInRange(home, completion.range), "Gree")
  const initialized = await session.initialize()
  assert.equal(initialized.result.capabilities.completionProvider.resolveProvider, true)
  session.openDocument({
    uri: completion.uri,
    languageId: "arkts",
    version: 1,
    text: home,
  })
  const response = await session.request("textDocument/completion", {
    textDocument: { uri: completion.uri },
    position: completion.position,
  })

  assert.equal(response.error, undefined, JSON.stringify(response.error))
  const items = Array.isArray(response.result) ? response.result : response.result?.items ?? []
  const greeters = items.filter((item) => item.label === "Greeter")
  assert.equal(greeters.length, 1, `Expected one Greeter in ${JSON.stringify(items)}`)
  const [greeter] = greeters
  assert.equal(greeter.kind, CompletionItemKind.Class)
  assert.deepEqual(greeter.textEdit, {
    range: completion.range,
    newText: "Greeter",
  })
  assert.deepEqual(Object.keys(greeter.data ?? {}), ["arktsCompletionId"])
  assert.match(greeter.data.arktsCompletionId, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/)

  const resolvedResponse = await session.request("completionItem/resolve", greeter)
  assert.equal(resolvedResponse.error, undefined, JSON.stringify(resolvedResponse.error))
  const resolved = resolvedResponse.result
  assert.deepEqual(resolved.data, greeter.data)
  assert.match(resolved.detail, /class Greeter/)
  assert.equal(
    resolved.documentation,
    "Builds a deterministic greeting for the supplied name.",
  )
  assert.deepEqual(resolved.textEdit, greeter.textEdit)
  assert.equal(resolved.additionalTextEdits.length, 1)
  assert.deepEqual(resolved.additionalTextEdits[0].range, {
    start: { line: 0, character: 0 },
    end: { line: 0, character: 0 },
  })
  assert.equal(
    resolved.additionalTextEdits[0].newText,
    'import { Greeter } from "../services/Greeter.ets";\n\n',
  )

  const updatedHome = applyTextEdits(home, [
    resolved.textEdit,
    ...resolved.additionalTextEdits,
  ])
  assert.match(updatedHome, /^import \{ Greeter \} from "\.\.\/services\/Greeter\.ets";\n\n/)
  assert.match(updatedHome, /const face = '😀'; const value = Greeter/)

  const diagnosticsV2 = session.transport.notification(
    "textDocument/publishDiagnostics",
    (message) => message.params.uri === completion.uri && message.params.version === 2,
    5_000,
  )
  session.changeDocument({
    uri: completion.uri,
    version: 2,
    text: updatedHome,
  })
  const diagnostics = await diagnosticsV2
  assert.deepEqual(diagnostics.params.diagnostics, [])

  const usageOffset = updatedHome.lastIndexOf("Greeter")
  assert.notEqual(usageOffset, -1)
  const definitionResponse = await preparedNavigation(session, "textDocument/definition", {
    textDocument: { uri: completion.uri },
    position: positionAt(updatedHome, usageOffset + 1),
  })
  assert.equal(definitionResponse.error, undefined, JSON.stringify(definitionResponse.error))
  const locations = Array.isArray(definitionResponse.result)
    ? definitionResponse.result
    : [definitionResponse.result]
  assert.equal(locations.length, 1)
  assert.deepEqual(locations[0], { uri: definition.uri, range: definition.range })
  assert.equal(textInRange(greeterSource, locations[0].range), "Greeter")
})



test("restores an unopened auto-import after call-hierarchy traversal and overlay close", async (t) => {
  const materialized = await materializeConformanceWorkspace()
  const completion = materialized.cases["completion.unicode"]
  const definition = materialized.cases["greeter.definition"]
  const callHierarchyCaller = materialized.cases["call-hierarchy.caller-selection"]
  const home = fs.readFileSync(fileURLToPath(completion.uri), "utf8")
  const greeter = fs.readFileSync(fileURLToPath(definition.uri), "utf8")
  const callHierarchySource = fs.readFileSync(fileURLToPath(callHierarchyCaller.uri), "utf8")
  const session = new LspSession({
    command: process.execPath,
    args: [path.join(projectRoot, "dist", "server.cjs"), "--stdio"],
    cwd: projectRoot,
    env: {
      HOME: path.join(materialized.root, "missing-home"),
      DEVECO_SDK_HOME: path.join(materialized.root, "missing-deveco"),
      ARKLINE_HARMONY_SDK_PATH: path.join(materialized.corpusRoot, "sdk", "openharmony"),
    },
    rootUri: pathToFileURL(materialized.workspaceRoot).href,
    capabilities: {
      general: { positionEncodings: ["utf-16"] },
      window: { workDoneProgress: true },
    },
  })
  t.after(async () => {
    try {
      await session.close()
    } finally {
      await fs.promises.rm(materialized.root, { recursive: true, force: true })
    }
  })

  await session.initialize()
  const create = await session.transport.serverRequest(
    "window/workDoneProgress/create",
    () => true,
    5_000,
  )
  session.transport.send({ jsonrpc: "2.0", id: create.id, result: null })
  await session.transport.progress(
    create.params.token,
    (message) => message.params.value.kind === "end",
    5_000,
  )
  session.openDocument({
    uri: callHierarchyCaller.uri,
    languageId: "arkts",
    version: 1,
    text: callHierarchySource,
  })
  const preparedCallHierarchy = await session.request("textDocument/prepareCallHierarchy", {
    textDocument: { uri: callHierarchyCaller.uri },
    position: midpoint(callHierarchyCaller.range),
  })
  const outgoingCallHierarchy = await session.request("callHierarchy/outgoingCalls", {
    item: preparedCallHierarchy.result[0],
  })
  session.transport.send({
    jsonrpc: "2.0",
    method: "textDocument/didClose",
    params: { textDocument: { uri: callHierarchyCaller.uri } },
  })
  await session.request("callHierarchy/incomingCalls", {
    item: outgoingCallHierarchy.result[0].to,
  })
  session.openDocument({ uri: definition.uri, languageId: "arkts", version: 1, text: greeter })
  session.changeDocument({
    uri: definition.uri,
    version: 2,
    text: greeter.replace("Greeter", "InstalledOverlayGreeter"),
  })
  session.transport.send({
    jsonrpc: "2.0",
    method: "textDocument/didClose",
    params: { textDocument: { uri: definition.uri } },
  })
  session.openDocument({ uri: completion.uri, languageId: "arkts", version: 1, text: home })
  const response = await session.request("textDocument/completion", {
    textDocument: { uri: completion.uri },
    position: completion.position,
  })

  assert.equal(response.error, undefined, JSON.stringify(response.error))
  const items = Array.isArray(response.result) ? response.result : response.result?.items ?? []
  assert.equal(items.filter((item) => item.label === "Greeter").length, 1, JSON.stringify(items))
})

test("ranks local completion first and distinguishes stable same-name auto-import sources", async (t) => {
  const materialized = await materializeConformanceWorkspace()
  const sourceDirectory = path.join(
    materialized.workspaceRoot,
    "entry",
    "src",
    "main",
    "ets",
    "pages",
  )
  await Promise.all([
    fs.promises.writeFile(
      path.join(sourceDirectory, "RankedAlpha.ets"),
      "export class RankedChoice { readonly origin: string = 'alpha' }\n",
      "utf8",
    ),
    fs.promises.writeFile(
      path.join(sourceDirectory, "RankedBeta.ets"),
      "export class RankedChoice { readonly origin: string = 'beta' }\n",
      "utf8",
    ),
  ])
  const consumerPath = path.join(sourceDirectory, "RankedConsumer.ets")
  const prefix = "Rank"
  const source = [
    "const RankLocal = 1",
    `const selected = ${prefix}`,
    "",
  ].join("\n")
  await fs.promises.writeFile(consumerPath, source, "utf8")
  const uri = pathToFileURL(consumerPath).href
  const prefixEnd = source.lastIndexOf(prefix) + prefix.length
  const position = positionAt(source, prefixEnd)
  const session = new LspSession({
    command: process.execPath,
    args: [path.join(projectRoot, "dist", "server.cjs"), "--stdio"],
    cwd: projectRoot,
    env: {
      HOME: path.join(materialized.root, "missing-home"),
      DEVECO_SDK_HOME: path.join(materialized.root, "missing-deveco"),
      ARKLINE_HARMONY_SDK_PATH: path.join(materialized.corpusRoot, "sdk", "openharmony"),
    },
    rootUri: pathToFileURL(materialized.workspaceRoot).href,
  })
  t.after(async () => {
    try {
      await session.close()
    } finally {
      await fs.promises.rm(materialized.root, { recursive: true, force: true })
    }
  })

  await session.initialize()
  session.openDocument({ uri, languageId: "arkts", version: 1, text: source })
  const complete = async () => {
    const response = await session.request("textDocument/completion", {
      textDocument: { uri },
      position,
    })
    assert.equal(response.error, undefined, JSON.stringify(response.error))
    const items = Array.isArray(response.result) ? response.result : response.result?.items ?? []
    return items.filter((item) => item.label.startsWith(prefix))
  }
  const first = await complete()
  const second = await complete()
  const localIndex = first.findIndex((item) => item.label === "RankLocal")
  const choices = first.filter((item) => item.label === "RankedChoice")

  assert.notEqual(localIndex, -1, JSON.stringify(first))
  assert.equal(choices.length, 2, JSON.stringify(first))
  assert.ok(localIndex < first.indexOf(choices[0]), "local completion must rank before auto-imports")
  assert.deepEqual(
    choices.map((item) => item.detail).sort(),
    ["./RankedAlpha", "./RankedBeta"],
    "same-name auto-imports must identify their distinct module sources",
  )
  assert.deepEqual(
    first.map(withoutOpaqueCompletionData),
    second.map(withoutOpaqueCompletionData),
    "repeated completion requests must preserve stable order and sort metadata",
  )
})
