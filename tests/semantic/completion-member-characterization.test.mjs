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

test("completes inherited fields and methods after this dot", async (t) => {
  const server = new LspProcess()
  t.after(() => server.close())
  const fixtureRoot = path.join(projectRoot, "fixtures", "semantic", "inherited-this")
  const documentPath = path.join(fixtureRoot, "Derived.ets")
  const documentUri = pathToFileURL(documentPath).href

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
  await server.response(1)
  server.send({ jsonrpc: "2.0", method: "initialized", params: {} })
  server.send({
    jsonrpc: "2.0",
    method: "textDocument/didOpen",
    params: {
      textDocument: {
        uri: documentUri,
        languageId: "arkts",
        version: 1,
        text: fs.readFileSync(documentPath, "utf8"),
      },
    },
  })
  server.send({
    jsonrpc: "2.0",
    id: 2,
    method: "textDocument/completion",
    params: {
      textDocument: { uri: documentUri },
      position: { line: 4, character: 9 },
    },
  })

  const response = await server.response(2)
  const items = Array.isArray(response.result) ? response.result : response.result?.items ?? []
  const labels = items.map((item) => item.label)
  assert.ok(labels.includes("inheritedTitle"), `Expected inheritedTitle in ${JSON.stringify(labels)}`)
  assert.ok(labels.includes("inheritedRefresh"), `Expected inheritedRefresh in ${JSON.stringify(labels)}`)
})

test("completes imported receiver fields and methods with exact kinds and UTF-16 range", async (t) => {
  const materialized = await materializeConformanceWorkspace()
  const sourceDirectory = path.join(
    materialized.workspaceRoot,
    "entry",
    "src",
    "main",
    "ets",
    "pages",
  )
  const receiverPath = path.join(sourceDirectory, "ImportedReceiver.ets")
  const consumerPath = path.join(sourceDirectory, "ImportedReceiverConsumer.ets")
  const receiverSource = [
    "export class ImportedReceiver {",
    "  memberField: number = 1",
    "  memberMethod(): string { return 'ready' }",
    "}",
    "",
  ].join("\n")
  const prefix = "m"
  const consumerSource = [
    'import { ImportedReceiver } from "./ImportedReceiver.ets"',
    "const receiver = new ImportedReceiver()",
    `const face = '😀'; const selected = receiver.${prefix}`,
    "",
  ].join("\n")
  await fs.promises.writeFile(receiverPath, receiverSource, "utf8")
  await fs.promises.writeFile(consumerPath, consumerSource, "utf8")
  const consumerUri = pathToFileURL(consumerPath).href
  const prefixEnd = consumerSource.lastIndexOf(prefix) + prefix.length
  const replacementRange = {
    start: positionAt(consumerSource, prefixEnd - prefix.length),
    end: positionAt(consumerSource, prefixEnd),
  }
  const linePrefix = consumerSource.split("\n")[replacementRange.start.line]
    .slice(0, replacementRange.start.character)
  assert.equal(
    linePrefix.length - Array.from(linePrefix).length,
    1,
    "the receiver completion must be positioned in UTF-16 after an emoji",
  )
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

  await session.initialize()
  session.openDocument({
    uri: consumerUri,
    languageId: "arkts",
    version: 1,
    text: consumerSource,
  })
  const response = await session.request("textDocument/completion", {
    textDocument: { uri: consumerUri },
    position: replacementRange.end,
  })

  assert.equal(response.error, undefined, JSON.stringify(response.error))
  const items = Array.isArray(response.result) ? response.result : response.result?.items ?? []
  const field = items.filter((item) => item.label === "memberField")
  const method = items.filter((item) => item.label === "memberMethod")
  assert.equal(field.length, 1, `Expected memberField in ${JSON.stringify(items)}`)
  assert.equal(method.length, 1, `Expected memberMethod in ${JSON.stringify(items)}`)
  assert.equal(field[0].kind, CompletionItemKind.Field)
  assert.equal(method[0].kind, CompletionItemKind.Method)
  assert.equal(Object.hasOwn(method[0], "commitCharacters"), false)
  assert.deepEqual(field[0].textEdit, { range: replacementRange, newText: "memberField" })
  assert.deepEqual(method[0].textEdit, { range: replacementRange, newText: "memberMethod" })
  const resolvedMethod = await session.request("completionItem/resolve", method[0])
  assert.equal(resolvedMethod.error, undefined, JSON.stringify(resolvedMethod.error))
  assert.equal(Object.hasOwn(resolvedMethod.result, "commitCharacters"), false)
})

test("keeps a camel-subsequence member beyond the raw provider quota", async (t) => {
  const materialized = await materializeConformanceWorkspace()
  const documentPath = path.join(
    materialized.workspaceRoot,
    "entry",
    "src",
    "main",
    "ets",
    "pages",
    "FuzzyMemberCompletion.ets",
  )
  const documentUri = pathToFileURL(documentPath).href
  const source = [
    "class FuzzyReceiver {",
    ...Array.from(
      { length: 129 },
      (_, index) => `  alpha${String(index).padStart(3, "0")}(): void {}`,
    ),
    ...Array.from(
      { length: 129 },
      (_, index) => `  alphaMethod${String(index).padStart(3, "0")}(): void {}`,
    ),
    "  memberTarget(): void {}",
    "  zebraZoneQuery(): void {}",
    "}",
    "",
    "function use(receiver: FuzzyReceiver): void {",
    "  const marker = '😀'; receiver.zzq",
    "  receiver.me",
    "}",
    "",
  ].join("\n")
  await fs.promises.writeFile(documentPath, source, "utf8")
  const prefixStart = source.lastIndexOf("zzq")
  const replacementRange = {
    start: positionAt(source, prefixStart),
    end: positionAt(source, prefixStart + "zzq".length),
  }
  const strongPrefixStart = source.lastIndexOf("receiver.me") + "receiver.".length
  const strongReplacementRange = {
    start: positionAt(source, strongPrefixStart),
    end: positionAt(source, strongPrefixStart + "me".length),
  }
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

  await session.initialize()
  session.openDocument({
    uri: documentUri,
    languageId: "arkts",
    version: 1,
    text: source,
  })
  const response = await session.request("textDocument/completion", {
    textDocument: { uri: documentUri },
    position: replacementRange.end,
  })

  assert.equal(response.error, undefined, JSON.stringify(response.error))
  assert.equal(Array.isArray(response.result), false)
  assert.equal(response.result?.isIncomplete, false)
  const items = response.result?.items ?? []
  assert.deepEqual(items.map(({ label }) => label), ["zebraZoneQuery"])
  assert.equal(items[0].kind, CompletionItemKind.Method)
  assert.equal(typeof items[0].sortText, "string")
  assert.deepEqual(items[0].textEdit, {
    range: replacementRange,
    newText: "zebraZoneQuery",
  })
  const completed = applyTextEdits(source, [items[0].textEdit])
  assert.match(completed, /receiver\.zebraZoneQuery\n/)

  const strongResponse = await session.request("textDocument/completion", {
    textDocument: { uri: documentUri },
    position: strongReplacementRange.end,
  })
  assert.equal(strongResponse.error, undefined, JSON.stringify(strongResponse.error))
  assert.equal(strongResponse.result?.isIncomplete, true)
  const strongItems = strongResponse.result?.items ?? []
  assert.equal(strongItems.length, 128)
  assert.deepEqual(
    strongItems.slice(0, 127).map(({ label }) => label),
    Array.from(
      { length: 127 },
      (_, index) => `alphaMethod${String(index).padStart(3, "0")}`,
    ),
  )
  assert.equal(strongItems.at(-1).label, "memberTarget")
  assert.deepEqual(strongItems.at(-1).textEdit, {
    range: strongReplacementRange,
    newText: "memberTarget",
  })
})

test("reports an incomplete ordered completion list when TypeScript has more than 128 members", async (t) => {
  const materialized = await materializeConformanceWorkspace()
  const sourceDirectory = path.join(
    materialized.workspaceRoot,
    "entry",
    "src",
    "main",
    "ets",
    "pages",
  )
  const documentPath = path.join(sourceDirectory, "ManyMemberCompletions.ets")
  const expectedLabels = Array.from(
    { length: 128 },
    (_, index) => `member${String(index).padStart(3, "0")}`,
  )
  const source = [
    "class ManyMemberCompletions {",
    ...Array.from(
      { length: 129 },
      (_, index) => `  member${String(index).padStart(3, "0")}(): void {}`,
    ),
    "",
    "  complete(): void {",
    "    this.mem",
    "  }",
    "}",
    "",
  ].join("\n")
  await fs.promises.writeFile(documentPath, source, "utf8")
  const documentUri = pathToFileURL(documentPath).href
  const completionOffset = source.lastIndexOf("this.mem") + "this.mem".length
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

  await session.initialize()
  session.openDocument({
    uri: documentUri,
    languageId: "arkts",
    version: 1,
    text: source,
  })
  const response = await session.request("textDocument/completion", {
    textDocument: { uri: documentUri },
    position: positionAt(source, completionOffset),
  })

  assert.equal(response.error, undefined, JSON.stringify(response.error))
  assert.equal(Array.isArray(response.result), false)
  assert.equal(response.result.items.length, 128)
  assert.deepEqual(
    response.result.items.map(({ label }) => label),
    expectedLabels,
    "the bounded LSP response must preserve TypeScript provider order",
  )
  assert.equal(response.result.isIncomplete, true)
})
