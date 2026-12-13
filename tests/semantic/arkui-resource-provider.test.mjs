import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"

import {
  fixtureRoot, documentPath, resourcePath, documentText, resourceText,
  suffixRangeOf, positionAt, midpoint,
  toSemanticPosition, resourceJson, resourceCollectionJson, toSemanticRange,
  buildArkUIProviderDriver, buildSourceDocumentDriver,
} from "../support/arkui-language-fixture.mjs"

test("provides deterministic ArkUI resource completion and definition candidates", (t) => {
  const { ArkUIResourceLanguageProvider } = buildArkUIProviderDriver(t)
  const provider = new ArkUIResourceLanguageProvider(fixtureRoot)
  const completionRange = suffixRangeOf(documentText, "app.string.ti", "ti")
  const definitionRange = suffixRangeOf(documentText, "app.string.title", "title")
  const resourceKeyRange = suffixRangeOf(resourceText, '"name": "title', "title")

  assert.deepEqual(
    provider.complete(toSemanticPosition(documentPath, completionRange.end), documentText),
    {
      items: [{
        label: "title",
        detail: "ArkUI string resource app.string.title",
        kind: "property",
        insertText: "title",
        filterText: "title",
        sortText: "0000:title",
        source: "arkui",
        replacementRange: toSemanticRange(completionRange),
        data: { provider: "arkui-resource", reference: "app.string.title" },
      }],
      isIncomplete: false,
    },
  )
  assert.deepEqual(
    provider.define(toSemanticPosition(documentPath, midpoint(definitionRange)), documentText),
    [{ path: resourcePath, range: toSemanticRange(resourceKeyRange) }],
  )
})

test("bounds and caches each workspace resource snapshot without escaping its root", (t) => {
  const { ArkUIResourceLanguageProvider } = buildArkUIProviderDriver(t)
  const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-arkui-index-"))
  const workspaceRoot = path.join(temporaryRoot, "workspace")
  const outsideRoot = path.join(temporaryRoot, "outside")
  t.after(() => fs.rmSync(temporaryRoot, { recursive: true, force: true }))
  const safeResourcePath = path.join(
    workspaceRoot,
    "resources",
    "base",
    "element",
    "string.json",
  )
  const malformedResourcePath = path.join(
    workspaceRoot,
    "resources",
    "malformed",
    "element",
    "string.json",
  )
  const escapedResourcePath = path.join(
    workspaceRoot,
    "resources",
    "escaped",
    "element",
    "string.json",
  )
  const outsideResourcePath = path.join(
    outsideRoot,
    "resources",
    "base",
    "element",
    "string.json",
  )
  const lateResourcePath = path.join(
    workspaceRoot,
    "resources",
    "late",
    "element",
    "string.json",
  )
  for (const resourcePath of [
    safeResourcePath,
    malformedResourcePath,
    escapedResourcePath,
    outsideResourcePath,
    lateResourcePath,
  ]) {
    fs.mkdirSync(path.dirname(resourcePath), { recursive: true })
  }
  fs.writeFileSync(safeResourcePath, resourceJson("safe"), "utf8")
  fs.writeFileSync(malformedResourcePath, '{ "string": [', "utf8")
  fs.writeFileSync(outsideResourcePath, resourceJson("secret"), "utf8")
  fs.symlinkSync(outsideResourcePath, escapedResourcePath, "file")

  const source = 'const value = $r("app.string.")\n'
  const documentPath = path.join(workspaceRoot, "Main.ets")
  const outsideDocumentPath = path.join(outsideRoot, "Outside.ets")
  fs.writeFileSync(documentPath, source, "utf8")
  fs.writeFileSync(outsideDocumentPath, source, "utf8")
  const queryPosition = positionAt(source, source.indexOf('")'))
  const provider = new ArkUIResourceLanguageProvider(workspaceRoot)
  const completion = (filePath = documentPath) => provider.complete(
    toSemanticPosition(filePath, queryPosition, workspaceRoot),
    source,
  )
  const labels = (filePath = documentPath) => completion(filePath).items.map(({ label }) => label)

  assert.deepEqual(labels(), ["safe"])
  assert.equal(completion().isIncomplete, true)
  fs.writeFileSync(lateResourcePath, resourceJson("later"), "utf8")
  assert.deepEqual(labels(), ["safe"], "a request must retain its immutable cached snapshot")
  provider.invalidate()
  assert.deepEqual(labels(), ["later", "safe"])
  assert.deepEqual(completion(outsideDocumentPath), { items: [], isIncomplete: false })

  const bounded = new ArkUIResourceLanguageProvider(workspaceRoot, { maxResourceFiles: 1 })
  assert.deepEqual(
    bounded.complete(toSemanticPosition(documentPath, queryPosition, workspaceRoot), source),
    { items: [], isIncomplete: true },
    "an exceeded resource-file limit must fail closed instead of returning a partial index",
  )

  const noQuery = new ArkUIResourceLanguageProvider(workspaceRoot, {
    readResourceFile() {
      throw new Error("a non-ArkUI context must not load the resource index")
    },
  })
  const plainSource = "const value = 1\n"
  assert.deepEqual(
    noQuery.complete(
      toSemanticPosition(documentPath, positionAt(plainSource, plainSource.length), workspaceRoot),
      plainSource,
    ),
    { items: [], isIncomplete: false },
  )
})

test("reports exact and truncated ArkUI completion quota boundaries", (t) => {
  const { ArkUIResourceLanguageProvider } = buildArkUIProviderDriver(t)
  const workspaceRoot = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-arkui-completion-bound-"))
  t.after(() => fs.rmSync(workspaceRoot, { recursive: true, force: true }))
  const resourcePath = path.join(
    workspaceRoot,
    "resources",
    "base",
    "element",
    "string.json",
  )
  const localizedResourcePath = path.join(
    workspaceRoot,
    "resources",
    "en_US",
    "element",
    "string.json",
  )
  fs.mkdirSync(path.dirname(resourcePath), { recursive: true })
  fs.mkdirSync(path.dirname(localizedResourcePath), { recursive: true })
  const names = Array.from(
    { length: 129 },
    (_, index) => `item${String(index).padStart(3, "0")}`,
  )
  fs.writeFileSync(resourcePath, resourceCollectionJson(names.slice(0, 128)), "utf8")
  const source = 'const value = $r("app.string.item")\n'
  const documentPath = path.join(workspaceRoot, "Page.ets")
  fs.writeFileSync(documentPath, source, "utf8")
  const queryPosition = positionAt(source, source.indexOf('")'))
  const provider = new ArkUIResourceLanguageProvider(workspaceRoot)
  t.after(() => provider.dispose())
  const position = toSemanticPosition(documentPath, queryPosition, workspaceRoot)

  const exact = provider.complete(position, source)
  assert.equal(exact.isIncomplete, false)
  assert.deepEqual(exact.items.map(({ label }) => label), names.slice(0, 128))
  const missingSource = 'const value = $r("app.string.zzz")\n'
  assert.deepEqual(provider.complete(
    toSemanticPosition(
      documentPath,
      positionAt(missingSource, missingSource.indexOf('")')),
      workspaceRoot,
    ),
    missingSource,
  ), { items: [], isIncomplete: false })

  fs.writeFileSync(resourcePath, resourceCollectionJson(names), "utf8")
  fs.writeFileSync(localizedResourcePath, resourceCollectionJson([names.at(-1)]), "utf8")
  provider.invalidate()
  const truncated = provider.complete(position, source)
  assert.equal(truncated.isIncomplete, true)
  assert.deepEqual(truncated.items.map(({ label }) => label), names.slice(0, 128))

  const definitionSource = `const value = $r("app.string.${names.at(-1)}")\n`
  const definitionOffset = definitionSource.indexOf(names.at(-1))
  assert.deepEqual(
    provider.define(
      toSemanticPosition(
        documentPath,
        positionAt(definitionSource, definitionOffset + 1),
        workspaceRoot,
      ),
      definitionSource,
    ).map(({ path: definitionPath }) => definitionPath),
    [resourcePath, localizedResourcePath],
    "bounded prefix completion must not truncate the exact-definition index",
  )
  assert.deepEqual(
    provider.diagnostics(
      toSemanticPosition(documentPath, { line: 0, character: 0 }, workspaceRoot),
      definitionSource,
    ).filter(({ code }) => code === "arkui.resource.not-found"),
    [],
    "a resource beyond the completion quota must remain known to diagnostics",
  )
})

test("defines the name property inside the ArkUI string array, not unrelated JSON metadata", (t) => {
  const { ArkUIResourceLanguageProvider } = buildArkUIProviderDriver(t)
  const workspaceRoot = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-arkui-json-range-"))
  t.after(() => fs.rmSync(workspaceRoot, { recursive: true, force: true }))
  const resourcePath = path.join(workspaceRoot, "resources", "base", "element", "string.json")
  fs.mkdirSync(path.dirname(resourcePath), { recursive: true })
  const content = [
    "{",
    '  "metadata": { "name": "title" },',
    '  "string": [{ "name": "title", "value": "Ready" }]',
    "}",
    "",
  ].join("\n")
  fs.writeFileSync(resourcePath, content, "utf8")
  const source = 'const title = $r("app.string.title")\n'
  const documentPath = path.join(workspaceRoot, "Page.ets")
  fs.writeFileSync(documentPath, source, "utf8")
  const sourceNameRange = suffixRangeOf(source, "app.string.title", "title")
  const expectedKeyOffset = content.lastIndexOf('"title"') + 1
  const provider = new ArkUIResourceLanguageProvider(workspaceRoot)

  assert.deepEqual(
    provider.define(
      toSemanticPosition(documentPath, midpoint(sourceNameRange), workspaceRoot),
      source,
    ),
    [{
      path: resourcePath,
      range: {
        startLine: positionAt(content, expectedKeyOffset).line + 1,
        startColumn: positionAt(content, expectedKeyOffset).character + 1,
        endLine: positionAt(content, expectedKeyOffset + "title".length).line + 1,
        endColumn: positionAt(content, expectedKeyOffset + "title".length).character + 1,
      },
    }],
  )
})

test("keeps official ArkUI builder source direct while preserving exact offsets", (t) => {
  const { createSourceDocument } = buildSourceDocumentDriver(t)
  const source = [
    "struct Page {",
    "  build() {",
    "    if (this.ready) { this.refresh() }",
    "    lowercase() { this.bad() }",
    "    Column() {",
    "      Row() { Text(\"Ready\") }",
    "    }",
    "    const face = \"😀\"; const values = [1 2]",
    "  }",
    "}",
    "function helper() { return 1 }",
    "",
  ].join("\n")
  const direct = createSourceDocument(source)
  const numericErrorOffset = source.indexOf("[1 2]") + 3
  const generatedNumericErrorOffset = direct.toGeneratedOffset(numericErrorOffset)

  assert.equal(direct.generatedContent, source)
  assert.equal(generatedNumericErrorOffset, numericErrorOffset)
  assert.equal(direct.toSourceOffset(generatedNumericErrorOffset), numericErrorOffset)
  assert.deepEqual(
    direct.generatedSpanToSourceRange(generatedNumericErrorOffset, 1),
    toSemanticRange(suffixRangeOf(source, "values = [1 2", "2")),
  )
})
