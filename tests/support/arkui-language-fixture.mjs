import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { createRequire } from "node:module"
import { pathToFileURL } from "node:url"
import { buildSync } from "esbuild"
import { projectRoot } from "./lsp-process.mjs"
import { preparedNavigationResponse } from "./prepared-navigation-lsp.mjs"

export const fixtureRoot = path.join(projectRoot, "fixtures", "semantic", "arkui-language-features")
export const documentPath = path.join(fixtureRoot, "ResourcePage.ets")
export const resourcePath = path.join(fixtureRoot, "resources", "base", "element", "string.json")
export const documentUri = pathToFileURL(documentPath).href
export const resourceUri = pathToFileURL(resourcePath).href
export const documentText = fs.readFileSync(documentPath, "utf8")
export const resourceText = fs.readFileSync(resourcePath, "utf8")
export const sdkRoot = path.join(fixtureRoot, "sdk", "openharmony")

export function suffixRangeOf(source, container, suffix) {
  const containerOffset = source.indexOf(container)
  assert.notEqual(containerOffset, -1, `missing ${container}`)
  assert.ok(container.endsWith(suffix), `${suffix} must be a suffix of ${container}`)
  const startOffset = containerOffset + container.length - suffix.length
  return {
    start: positionAt(source, startOffset),
    end: positionAt(source, startOffset + suffix.length),
  }
}

export function positionAt(source, offset) {
  const prefix = source.slice(0, offset)
  const line = prefix.split("\n").length - 1
  const lineStart = prefix.lastIndexOf("\n") + 1
  return { line, character: offset - lineStart }
}

export async function completionItems(server, id, uri, position) {
  server.send({
    jsonrpc: "2.0",
    id,
    method: "textDocument/completion",
    params: { textDocument: { uri }, position, context: { triggerKind: 1 } },
  })
  const response = await server.response(id)
  assert.equal(response.error, undefined, JSON.stringify(response.error))
  return Array.isArray(response.result) ? response.result : response.result?.items ?? []
}

export async function definitionLocations(server, id, uri, position) {
  server.send({
    jsonrpc: "2.0",
    id,
    method: "textDocument/definition",
    params: { textDocument: { uri }, position },
  })
  const response = await preparedNavigationResponse(server, id, "textDocument/definition", {
    textDocument: { uri }, position,
  })
  assert.equal(response.error, undefined, JSON.stringify(response.error))
  if (response.result === null || response.result === undefined) return []
  return Array.isArray(response.result) ? response.result : [response.result]
}

export function resourceLabels(items) {
  return items.map(({ label }) => label).filter((label) => label === "title" || label === "subtitle")
}

export function midpoint(range) {
  assert.equal(range.start.line, range.end.line)
  return {
    line: range.start.line,
    character: range.start.character
      + Math.floor((range.end.character - range.start.character) / 2),
  }
}

export function toSemanticPosition(filePath, position, workspaceRoot = fixtureRoot) {
  return {
    path: filePath,
    line: position.line + 1,
    column: position.character + 1,
    documentVersion: 1,
    workspaceRoot,
  }
}

export function resourceJson(name) {
  return `${JSON.stringify({ string: [{ name, value: name }] }, null, 2)}\n`
}

export function resourceCollectionJson(names) {
  return `${JSON.stringify({
    string: names.map((name) => ({ name, value: name })),
  }, null, 2)}\n`
}

export function toSemanticRange(range) {
  return {
    startLine: range.start.line + 1,
    startColumn: range.start.character + 1,
    endLine: range.end.line + 1,
    endColumn: range.end.character + 1,
  }
}

export function buildArkUIProviderDriver(t) {
  const outputDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-arkui-provider-"))
  t.after(() => fs.rmSync(outputDirectory, { recursive: true, force: true }))
  const driverPath = path.join(outputDirectory, "arkui-resource-language-provider.cjs")
  buildSync({
    entryPoints: [path.join(
      projectRoot,
      "src",
      "core",
      "arkui",
      "resource-language-provider.ts",
    )],
    bundle: true,
    platform: "node",
    target: "node20",
    format: "cjs",
    outfile: driverPath,
  })
  return createRequire(import.meta.url)(driverPath)
}

export function buildSourceDocumentDriver(t) {
  const outputDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-source-document-"))
  t.after(() => fs.rmSync(outputDirectory, { recursive: true, force: true }))
  const driverPath = path.join(outputDirectory, "source-document.cjs")
  buildSync({
    entryPoints: [path.join(
      projectRoot,
      "src",
      "core",
      "types",
      "source-document.ts",
    )],
    bundle: true,
    platform: "node",
    target: "node20",
    format: "cjs",
    outfile: driverPath,
  })
  return createRequire(import.meta.url)(driverPath)
}
