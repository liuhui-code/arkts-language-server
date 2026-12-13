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

test("publishes method snippets only to snippet-capable clients", async (t) => {
  const materialized = await materializeConformanceWorkspace()
  const documentPath = path.join(
    materialized.workspaceRoot,
    "entry",
    "src",
    "main",
    "ets",
    "pages",
    "SnippetCompletion.ets",
  )
  const documentUri = pathToFileURL(documentPath).href
  const source = [
    "interface Shape { area(value: number): string }",
    "class Circle implements Shape {",
    "  ar",
    "}",
  ].join("\n")
  await fs.promises.writeFile(documentPath, source, "utf8")
  const cursorOffset = source.lastIndexOf("ar") + 2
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
      textDocument: { completion: { completionItem: { snippetSupport: true } } },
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
  session.openDocument({ uri: documentUri, languageId: "arkts", version: 1, text: source })
  const response = await session.request("textDocument/completion", {
    textDocument: { uri: documentUri },
    position: positionAt(source, cursorOffset),
  })
  assert.equal(response.error, undefined, JSON.stringify(response.error))
  const items = Array.isArray(response.result) ? response.result : response.result?.items ?? []
  const area = items.find((item) => item.label === "area")
  assert.ok(area, `Expected area in ${JSON.stringify(items)}`)
  assert.equal(area.insertTextFormat, 2)
  assert.match(area.insertText, /\$0/)
  const resolved = await session.request("completionItem/resolve", area)
  assert.equal(resolved.error, undefined, JSON.stringify(resolved.error))
  assert.equal(resolved.result.insertTextFormat, 2)
  assert.match(resolved.result.insertText, /\$0/)
})

test("replaces the complete identifier when completion is accepted mid-token", async (t) => {
  const materialized = await materializeConformanceWorkspace()
  const documentPath = path.join(
    materialized.workspaceRoot,
    "entry",
    "src",
    "main",
    "ets",
    "pages",
    "MidTokenCompletion.ets",
  )
  const documentUri = pathToFileURL(documentPath).href
  const source = [
    "class MidTokenCompletion {",
    "  method(): void {}",
    "",
    "  use(): void {",
    "    const face = '😀'; this.method",
    "  }",
    "}",
    "",
  ].join("\n")
  await fs.promises.writeFile(documentPath, source, "utf8")
  const identifierStart = source.lastIndexOf("method")
  const identifierEnd = identifierStart + "method".length
  const cursorOffset = identifierStart + "meth".length
  const replacementRange = {
    start: positionAt(source, identifierStart),
    end: positionAt(source, identifierEnd),
  }
  const insertRange = {
    start: replacementRange.start,
    end: positionAt(source, cursorOffset),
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
    capabilities: {
      general: { positionEncodings: ["utf-16"] },
      textDocument: {
        completion: {
          completionItem: {
            commitCharactersSupport: true,
            insertReplaceSupport: true,
          },
        },
      },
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
  const methods = items.filter((item) => item.label === "method")
  assert.equal(methods.length, 1, `Expected method in ${JSON.stringify(items)}`)
  assert.equal(methods[0].kind, CompletionItemKind.Method)
  assert.deepEqual(methods[0].commitCharacters, [".", ",", ";"])
  assert.deepEqual(methods[0].textEdit, {
    insert: insertRange,
    replace: replacementRange,
    newText: "method",
  })
  assert.equal(applyTextEdits(source, [methods[0].textEdit]), source)

  const resolved = await session.request("completionItem/resolve", methods[0])
  assert.equal(resolved.error, undefined, JSON.stringify(resolved.error))
  assert.deepEqual(resolved.result.commitCharacters, methods[0].commitCharacters)
  assert.deepEqual(resolved.result.textEdit, methods[0].textEdit)
})
