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

test("completes a one-character non-member local with an exact replacement", async (t) => {
  const materialized = await materializeConformanceWorkspace()
  const documentPath = path.join(
    materialized.workspaceRoot,
    "entry",
    "src",
    "main",
    "ets",
    "pages",
    "ShortPrefix.ets",
  )
  const documentUri = pathToFileURL(documentPath).href
  const source = [
    "class Hidden {",
    "  ghostMember: number = 0",
    "}",
    "",
    "function build(): void {",
    "  const genuineLocal = 1",
    "  const selected = g",
    "}",
  ].join("\n")
  await fs.promises.writeFile(documentPath, source, "utf8")
  const prefixEnd = source.lastIndexOf("g") + 1
  const replacementRange = {
    start: positionAt(source, prefixEnd - 1),
    end: positionAt(source, prefixEnd),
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
  const items = Array.isArray(response.result) ? response.result : response.result?.items ?? []
  const locals = items.filter((item) => item.label === "genuineLocal")
  assert.equal(locals.length, 1, `Expected genuineLocal in ${JSON.stringify(items)}`)
  assert.equal(items.some((item) => item.label === "ghostMember"), false)
  assert.equal(items.some((item) => item.label === "Greeter"), false)
  assert.deepEqual(locals[0].textEdit, {
    range: replacementRange,
    newText: "genuineLocal",
  })
})

test("filters a Unicode ArkTS identifier before the provider quota and replaces its exact UTF-16 prefix", async (t) => {
  const materialized = await materializeConformanceWorkspace()
  const documentPath = path.join(
    materialized.workspaceRoot,
    "entry",
    "src",
    "main",
    "ets",
    "pages",
    "UnicodePrefixCompletion.ets",
  )
  const documentUri = pathToFileURL(documentPath).href
  const source = [
    ...Array.from(
      { length: 180 },
      (_, index) => `class filler${String(index).padStart(3, "0")} {}`,
    ),
    "",
    "class 中文组件 {}",
    "",
    "const marker = '😀'; const selected = 中",
    "",
  ].join("\n")
  await fs.promises.writeFile(documentPath, source, "utf8")
  const prefixStart = source.lastIndexOf("中")
  const replacementRange = {
    start: positionAt(source, prefixStart),
    end: positionAt(source, prefixStart + "中".length),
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
    context: { triggerKind: 1 },
  })

  assert.equal(response.error, undefined, JSON.stringify(response.error))
  assert.equal(Array.isArray(response.result), false)
  assert.equal(response.result?.isIncomplete, false)
  const items = response.result?.items ?? []
  assert.deepEqual(items.map(({ label }) => label), ["中文组件"])
  assert.equal(items[0].kind, CompletionItemKind.Class)
  assert.deepEqual(items[0].textEdit, {
    range: replacementRange,
    newText: "中文组件",
  })
  const completed = applyTextEdits(source, [items[0].textEdit])
  assert.equal(completed.slice(prefixStart, prefixStart + "中文组件".length), "中文组件")
  assert.equal(completed.endsWith("中中文组件\n"), false)
})

test("completes contextual object properties without a prefix", async (t) => {
  const materialized = await materializeConformanceWorkspace()
  const documentPath = path.join(
    materialized.workspaceRoot,
    "entry",
    "src",
    "main",
    "ets",
    "pages",
    "ContextualCompletion.ets",
  )
  const documentUri = pathToFileURL(documentPath).href
  const source = [
    "interface Options {",
    "  title: string",
    "  count: number",
    "}",
    "",
    "class Receiver {",
    "  fieldValue: string = 'value'",
    "}",
    "",
    "function options(): Options {",
    "  return {  }",
    "}",
    "",
    "function computed(receiver: Receiver) {",
    "  return { [receiver.fi]: 'value' }",
    "}",
    "",
    "const unfinished: Options = { ti",
  ].join("\n")
  await fs.promises.writeFile(documentPath, source, "utf8")
  const cursorOffset = source.indexOf("{  }") + 2
  const computedPrefixStart = source.indexOf("receiver.fi") + "receiver.".length
  const unfinishedPrefixStart = source.lastIndexOf("ti")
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
    position: positionAt(source, cursorOffset),
    context: { triggerKind: 1 },
  })

  assert.equal(response.error, undefined, JSON.stringify(response.error))
  const items = Array.isArray(response.result) ? response.result : response.result?.items ?? []
  const title = items.filter((item) => item.label === "title")
  const count = items.filter((item) => item.label === "count")
  assert.equal(title.length, 1, `Expected title in ${JSON.stringify(items)}`)
  assert.equal(count.length, 1, `Expected count in ${JSON.stringify(items)}`)
  assert.equal(title[0].kind, CompletionItemKind.Property)
  assert.equal(count[0].kind, CompletionItemKind.Property)
  assert.equal(
    items.some((item) => item.label === "Greeter"),
    false,
    "zero-prefix contextual completion must not enable workspace module exports",
  )

  const computedResponse = await session.request("textDocument/completion", {
    textDocument: { uri: documentUri },
    position: positionAt(source, computedPrefixStart + "fi".length),
    context: { triggerKind: 1 },
  })
  assert.equal(computedResponse.error, undefined, JSON.stringify(computedResponse.error))
  const computedItems = Array.isArray(computedResponse.result)
    ? computedResponse.result
    : computedResponse.result?.items ?? []
  const fieldValue = computedItems.filter((item) => item.label === "fieldValue")
  assert.equal(fieldValue.length, 1, `Expected fieldValue in ${JSON.stringify(computedItems)}`)
  assert.equal(fieldValue[0].kind, CompletionItemKind.Field)

  const unfinishedResponse = await session.request("textDocument/completion", {
    textDocument: { uri: documentUri },
    position: positionAt(source, unfinishedPrefixStart + "ti".length),
    context: { triggerKind: 1 },
  })
  assert.equal(unfinishedResponse.error, undefined, JSON.stringify(unfinishedResponse.error))
  const unfinishedItems = Array.isArray(unfinishedResponse.result)
    ? unfinishedResponse.result
    : unfinishedResponse.result?.items ?? []
  const unfinishedTitle = unfinishedItems.filter((item) => item.label === "title")
  assert.equal(
    unfinishedTitle.length,
    1,
    `Expected unfinished title in ${JSON.stringify(unfinishedItems)}`,
  )
  assert.equal(unfinishedTitle[0].kind, CompletionItemKind.Property)
})

test("maps enum and module completion families to their LSP kinds", async (t) => {
  const materialized = await materializeConformanceWorkspace()
  const documentPath = path.join(
    materialized.workspaceRoot,
    "entry",
    "src",
    "main",
    "ets",
    "pages",
    "CompletionKinds.ets",
  )
  const ambientModulePath = path.join(path.dirname(documentPath), "AmbientModules.d.ts")
  const documentUri = pathToFileURL(documentPath).href
  const source = [
    "enum RenderingMode { Compact, Expanded }",
    "namespace LayoutTools { export const width = 1 }",
    "const selected = RenderingMo",
    "const member = RenderingMode.Com",
    "const tools = LayoutTo",
    "import { value } from 'lay'",
    "",
  ].join("\n")
  await fs.promises.writeFile(
    ambientModulePath,
    "declare module 'layout-tools' { export const value: number }\n",
    "utf8",
  )
  await fs.promises.writeFile(documentPath, source, "utf8")
  const prefixStart = source.indexOf("RenderingMo", source.indexOf("const selected"))
  const memberPrefixStart = source.lastIndexOf("Com")
  const modulePrefixStart = source.lastIndexOf("LayoutTo")
  const externalModulePrefixStart = source.lastIndexOf("lay")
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
    position: positionAt(source, prefixStart + "RenderingMo".length),
  })

  assert.equal(response.error, undefined, JSON.stringify(response.error))
  const items = Array.isArray(response.result) ? response.result : response.result?.items ?? []
  const renderingMode = items.filter((item) => item.label === "RenderingMode")
  assert.equal(renderingMode.length, 1, `Expected RenderingMode in ${JSON.stringify(items)}`)
  assert.equal(renderingMode[0].kind, CompletionItemKind.Enum)

  const memberResponse = await session.request("textDocument/completion", {
    textDocument: { uri: documentUri },
    position: positionAt(source, memberPrefixStart + "Com".length),
  })
  assert.equal(memberResponse.error, undefined, JSON.stringify(memberResponse.error))
  const memberItems = Array.isArray(memberResponse.result)
    ? memberResponse.result
    : memberResponse.result?.items ?? []
  const compact = memberItems.filter((item) => item.label === "Compact")
  assert.equal(compact.length, 1, `Expected Compact in ${JSON.stringify(memberItems)}`)
  assert.equal(compact[0].kind, CompletionItemKind.EnumMember)

  const moduleResponse = await session.request("textDocument/completion", {
    textDocument: { uri: documentUri },
    position: positionAt(source, modulePrefixStart + "LayoutTo".length),
  })
  assert.equal(moduleResponse.error, undefined, JSON.stringify(moduleResponse.error))
  const moduleItems = Array.isArray(moduleResponse.result)
    ? moduleResponse.result
    : moduleResponse.result?.items ?? []
  const layoutTools = moduleItems.filter((item) => item.label === "LayoutTools")
  assert.equal(layoutTools.length, 1, `Expected LayoutTools in ${JSON.stringify(moduleItems)}`)
  assert.equal(layoutTools[0].kind, CompletionItemKind.Module)

  const externalModuleResponse = await session.request("textDocument/completion", {
    textDocument: { uri: documentUri },
    position: positionAt(source, externalModulePrefixStart + "lay".length),
  })
  assert.equal(
    externalModuleResponse.error,
    undefined,
    JSON.stringify(externalModuleResponse.error),
  )
  const externalModuleItems = Array.isArray(externalModuleResponse.result)
    ? externalModuleResponse.result
    : externalModuleResponse.result?.items ?? []
  const layoutModule = externalModuleItems.filter((item) => item.label === "layout-tools")
  assert.equal(
    layoutModule.length,
    1,
    `Expected layout-tools in ${JSON.stringify(externalModuleItems)}`,
  )
  assert.equal(layoutModule[0].kind, CompletionItemKind.Module)
})
