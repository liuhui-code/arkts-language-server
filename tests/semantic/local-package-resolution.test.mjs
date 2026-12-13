import assert from "node:assert/strict"
import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"
import fs from "node:fs/promises"
import path from "node:path"
import test from "node:test"
import { pathToFileURL } from "node:url"
import { localPackageSession, watched, positionAt, rangeOf } from "../support/local-package-session.mjs"

test("resolves a local Harmony dependency name through its unopened main and ArkTS source", async (t) => {
  const fixture = await localPackageSession(t)
  const response = await preparedNavigation(fixture.session, "textDocument/definition", {
    textDocument: { uri: fixture.consumerUri },
    position: positionAt(fixture.consumer, fixture.consumer.indexOf("new LibraryThing") + 5),
  })
  assert.equal(response.error, undefined)
  assert.deepEqual(response.result, [{
    uri: fixture.libraryUri,
    range: rangeOf(fixture.library, "LibraryThing"),
  }])
})

test("resolves a local Harmony dependency declared by a bare relative path", async (t) => {
  const fixture = await localPackageSession(t, { beforeStart: async ({ workspaceRoot }) => {
    await fs.writeFile(
      path.join(workspaceRoot, "entry", "oh-package.json5"),
      "{ dependencies: { shared: '../shared' } }",
    )
  } })
  const response = await preparedNavigation(fixture.session, "textDocument/definition", {
    textDocument: { uri: fixture.consumerUri },
    position: positionAt(fixture.consumer, fixture.consumer.indexOf("new LibraryThing") + 5),
  })
  assert.equal(response.error, undefined)
  assert.deepEqual(response.result, [{
    uri: fixture.libraryUri,
    range: rangeOf(fixture.library, "LibraryThing"),
  }])
})

test("a relative ArkTS import prefers its source over same-name declaration files for definitions, members and diagnostics", async (t) => {
  const source = "// 😀 source implementation\nexport class Foo {\n  sourceOnly(): number { return 1 }\n  common(): number { return 7 }\n}\n"
  let sourcePath
  const fixture = await localPackageSession(t, { beforeStart: async ({ consumerPath }) => {
    sourcePath = path.join(path.dirname(consumerPath), "Foo.ets")
    await fs.writeFile(sourcePath, source)
    await fs.writeFile(path.join(path.dirname(consumerPath), "Foo.d.ets"),
      "export declare class Foo { declarationOnly(): string; common(): string }\n")
    await fs.writeFile(path.join(path.dirname(consumerPath), "Foo.d.ts"),
      "export declare class Foo { typescriptOnly(): boolean; common(): boolean }\n")
  } })
  // Relative source imports follow the ArkTS source-first extension order;
  // this does not change package typings/types/main entry selection.
  const consumer = "import { Foo } from './Foo'\nconst item = new Foo()\nconst value: number = item.common()\nitem.sourceOnly()\n"
  const diagnostics = fixture.session.transport.notification("textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.consumerUri && message.params.version === 2)
  fixture.session.changeDocument({ uri: fixture.consumerUri, version: 2, text: consumer })
  const actualDiagnostics = (await diagnostics).params.diagnostics
  const query = (offset) => ({
    textDocument: { uri: fixture.consumerUri }, position: positionAt(consumer, offset),
  })
  const definition = await preparedNavigation(fixture.session, "textDocument/definition",
    query(consumer.indexOf("new Foo") + 5),
  )
  const [methodDefinition, completion] = await Promise.all([
    preparedNavigation(fixture.session, "textDocument/definition", query(consumer.indexOf("item.common") + "item.".length + 1)),
    fixture.session.request("textDocument/completion", query(consumer.indexOf("item.sourceOnly") + "item.".length)),
  ])
  for (const response of [definition, methodDefinition, completion]) assert.equal(response.error, undefined)
  const items = Array.isArray(completion.result) ? completion.result : completion.result?.items ?? []
  assert.deepEqual({
    definition: definition.result,
    methodDefinition: methodDefinition.result,
    members: items.filter((item) => ["sourceOnly", "declarationOnly", "typescriptOnly", "common"].includes(item.label))
      .map(({ label, kind }) => ({ label, kind })).sort((a, b) => a.label.localeCompare(b.label)),
    diagnostics: actualDiagnostics,
  }, {
    definition: [{ uri: pathToFileURL(sourcePath).href, range: rangeOf(source, "Foo") }],
    methodDefinition: [{ uri: pathToFileURL(sourcePath).href, range: rangeOf(source, "common") }],
    members: [{ label: "common", kind: 2 }, { label: "sourceOnly", kind: 2 }],
    diagnostics: [],
  })
})

test("an open workspace alias owns a relative import until the overlay closes", async (t) => {
  const diskSource = [
    "export class Canonical {",
    "  diskOnly(): number { return 1 }",
    "}",
    "",
  ].join("\n")
  const overlaySource = [
    "// unsaved alias overlay",
    "export class Canonical {",
    "  overlayOnly(): string { return 'live' }",
    "}",
    "",
  ].join("\n")
  let canonicalPath
  let aliasPath
  const fixture = await localPackageSession(t, { beforeStart: async ({ consumerPath }) => {
    const sourceRoot = path.dirname(consumerPath)
    canonicalPath = path.join(sourceRoot, "Canonical.ets")
    aliasPath = path.join(sourceRoot, "Alias.ets")
    await fs.writeFile(canonicalPath, diskSource)
    await fs.symlink(path.basename(canonicalPath), aliasPath, "file")
  } })
  const canonicalUri = pathToFileURL(canonicalPath).href
  const aliasUri = pathToFileURL(aliasPath).href
  const diskConsumer = [
    "import { Canonical } from './Canonical'",
    "const item = new Canonical()",
    "item.diskOnly()",
    "",
  ].join("\n")
  const overlayConsumer = diskConsumer.replace("diskOnly", "overlayOnly")
  const diagnosticsFor = (version) => fixture.session.transport.notification(
    "textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.consumerUri && message.params.version === version,
  )
  const definitionAt = (source) => preparedNavigation(fixture.session, "textDocument/definition", {
    textDocument: { uri: fixture.consumerUri },
    position: positionAt(source, source.indexOf("new Canonical") + "new ".length + 1),
  })
  const completionAt = (source, member) => fixture.session.request("textDocument/completion", {
    textDocument: { uri: fixture.consumerUri },
    position: positionAt(source, source.indexOf(`item.${member}`) + "item.".length),
  })
  const selectedMembers = (response) => {
    const items = Array.isArray(response.result) ? response.result : response.result?.items ?? []
    return items.filter(({ label }) => ["diskOnly", "overlayOnly"].includes(label))
      .map(({ label, kind }) => ({ label, kind }))
      .sort((left, right) => left.label.localeCompare(right.label))
  }

  const diskDiagnostics = diagnosticsFor(2)
  fixture.session.changeDocument({ uri: fixture.consumerUri, version: 2, text: diskConsumer })
  assert.deepEqual((await diskDiagnostics).params.diagnostics, [])
  assert.deepEqual((await definitionAt(diskConsumer)).result, [{
    uri: canonicalUri,
    range: rangeOf(diskSource, "Canonical"),
  }])

  fixture.session.openDocument({ uri: aliasUri, version: 1, text: overlaySource })
  const overlayDiagnostics = diagnosticsFor(3)
  fixture.session.changeDocument({ uri: fixture.consumerUri, version: 3, text: overlayConsumer })
  const [overlayDefinition, overlayCompletion] = await Promise.all([
    definitionAt(overlayConsumer),
    completionAt(overlayConsumer, "overlayOnly"),
  ])
  assert.deepEqual({
    definition: overlayDefinition.result,
    members: selectedMembers(overlayCompletion),
    diagnostics: (await overlayDiagnostics).params.diagnostics,
  }, {
    definition: [{ uri: aliasUri, range: rangeOf(overlaySource, "Canonical") }],
    members: [{ label: "overlayOnly", kind: 2 }],
    diagnostics: [],
  })

  fixture.session.transport.send({
    jsonrpc: "2.0",
    method: "textDocument/didClose",
    params: { textDocument: { uri: aliasUri } },
  })
  const restoredDiagnostics = diagnosticsFor(4)
  fixture.session.changeDocument({ uri: fixture.consumerUri, version: 4, text: diskConsumer })
  const [restoredDefinition, restoredCompletion] = await Promise.all([
    definitionAt(diskConsumer),
    completionAt(diskConsumer, "diskOnly"),
  ])
  assert.deepEqual({
    definition: restoredDefinition.result,
    members: selectedMembers(restoredCompletion),
    diagnostics: (await restoredDiagnostics).params.diagnostics,
  }, {
    definition: [{ uri: canonicalUri, range: rangeOf(diskSource, "Canonical") }],
    members: [{ label: "diskOnly", kind: 2 }],
    diagnostics: [],
  })
})

test("two open diskless overlays resolve a relative import through the real LSP", async (t) => {
  const fixture = await localPackageSession(t)
  const directory = path.join(fixture.workspaceRoot, "entry", "src", "main", "ets")
  const targetPath = path.join(directory, "DisklessTarget.ets")
  const consumerPath = path.join(directory, "DisklessConsumer.ets")
  const targetUri = pathToFileURL(targetPath).href
  const consumerUri = pathToFileURL(consumerPath).href
  const target = "export class DisklessTarget { value: number = 42 }\n"
  const consumer = [
    "import { DisklessTarget } from './DisklessTarget'",
    "const value = new DisklessTarget()",
    "",
  ].join("\n")
  await assert.rejects(fs.stat(targetPath), { code: "ENOENT" })
  await assert.rejects(fs.stat(consumerPath), { code: "ENOENT" })

  fixture.session.openDocument({ uri: targetUri, version: 1, text: target })
  fixture.session.openDocument({ uri: consumerUri, version: 1, text: consumer })
  const response = await preparedNavigation(fixture.session, "textDocument/definition", {
    textDocument: { uri: consumerUri },
    position: positionAt(consumer, consumer.lastIndexOf("DisklessTarget") + 1),
  })

  assert.equal(response.error, undefined)
  assert.deepEqual(response.result, [{
    uri: targetUri,
    range: rangeOf(target, "DisklessTarget"),
  }])
})

test("completes fields and methods from a named dependency and diagnoses the edited consumer", async (t) => {
  const fixture = await localPackageSession(t)
  const response = await fixture.session.request("textDocument/completion", {
    textDocument: { uri: fixture.consumerUri },
    position: positionAt(fixture.consumer, fixture.consumer.lastIndexOf("instance.") + "instance.".length),
  })
  assert.equal(response.error, undefined)
  const items = Array.isArray(response.result) ? response.result : response.result.items
  assert.equal(items.find((item) => item.label === "value")?.kind, 5)
  assert.equal(items.find((item) => item.label === "read")?.kind, 2)
  const diagnostics = fixture.session.transport.notification("textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.consumerUri && message.params.version === 2)
  fixture.session.changeDocument({ uri: fixture.consumerUri, version: 2, text: `${fixture.consumer}\n` })
  assert.deepEqual((await diagnostics).params.diagnostics, [])
})

test("a watched package main change refreshes warm definitions while retaining the unsaved consumer", async (t) => {
  const fixture = await localPackageSession(t)
  const overlay = `// unsaved consumer\n${fixture.consumer}`
  fixture.session.changeDocument({ uri: fixture.consumerUri, version: 2, text: overlay })
  const query = { textDocument: { uri: fixture.consumerUri }, position: positionAt(overlay, overlay.indexOf("new LibraryThing") + 5) }
  assert.equal((await preparedNavigation(fixture.session, "textDocument/definition", query)).result[0].uri, fixture.libraryUri)
  const replacementPath = path.join(fixture.workspaceRoot, "shared", "Replacement.ets")
  const replacement = "\nexport struct LibraryThing { read(): number { return 42 } }\n"
  await fs.writeFile(replacementPath, replacement)
  const manifestPath = path.join(fixture.workspaceRoot, "shared", "oh-package.json5")
  await fs.writeFile(manifestPath, "{ main: 'Replacement.ets' }")
  watched(fixture.session, manifestPath, 2)
  const response = await preparedNavigation(fixture.session, "textDocument/definition", query)
  assert.equal(response.error, undefined)
  assert.deepEqual(response.result, [{ uri: pathToFileURL(replacementPath).href, range: rangeOf(replacement, "LibraryThing") }])
  const fresh = await fixture.startSession(overlay)
  assert.deepEqual((await preparedNavigation(fresh, "textDocument/definition", query)).result, response.result)
})

test("creating and deleting the nearest package manifest changes a warm named import", async (t) => {
  const fixture = await localPackageSession(t, { beforeStart: async ({ workspaceRoot }) => {
    await fs.rm(path.join(workspaceRoot, "entry", "oh-package.json5"))
  } })
  const query = { textDocument: { uri: fixture.consumerUri }, position: positionAt(fixture.consumer, fixture.consumer.indexOf("new LibraryThing") + 5) }
  assert.notEqual((await preparedNavigation(fixture.session, "textDocument/definition", query)).result?.[0]?.uri, fixture.libraryUri)
  const manifestPath = path.join(fixture.workspaceRoot, "entry", "oh-package.json5")
  await fs.writeFile(manifestPath, "{ dependencies: { shared: 'file:../shared' } }")
  watched(fixture.session, manifestPath, 1)
  assert.equal((await preparedNavigation(fixture.session, "textDocument/definition", query)).result[0].uri, fixture.libraryUri)
  await fs.rm(manifestPath)
  watched(fixture.session, manifestPath, 3)
  assert.notEqual((await preparedNavigation(fixture.session, "textDocument/definition", query)).result?.[0]?.uri, fixture.libraryUri)
})

for (const [label, manifest] of [
  ["undeclared dependency", "{ dependencies: {} }"],
  ["malformed manifest", "{ dependencies: { shared: 'file:../shared' }"],
  ["oversized manifest", `${" ".repeat(64 * 1024)}{ dependencies: { shared: 'file:../shared' } }`],
]) {
  test(`does not bind ${label} to an unrelated workspace symbol`, async (t) => {
    const fixture = await localPackageSession(t, { beforeStart: async ({ workspaceRoot }) => {
      await fs.writeFile(path.join(workspaceRoot, "entry", "oh-package.json5"), manifest)
    } })
    const diagnostics = fixture.session.transport.notification("textDocument/publishDiagnostics",
      (message) => message.params.uri === fixture.consumerUri && message.params.version === 2)
    fixture.session.changeDocument({ uri: fixture.consumerUri, version: 2, text: `${fixture.consumer}\n` })
    assert.ok((await diagnostics).params.diagnostics.some((diagnostic) => diagnostic.code === 2307))
  })
}

test("uses an unsaved package main without requiring that entry on disk", async (t) => {
  const fixture = await localPackageSession(t, { beforeStart: async ({ workspaceRoot }) => {
    await fs.rm(path.join(workspaceRoot, "shared", "Index.ets"))
  } })
  const entryUri = pathToFileURL(path.join(fixture.workspaceRoot, "shared", "Index.ets")).href
  const entry = "\nexport struct LibraryThing { read(): number { return 7 } }\n"
  fixture.session.openDocument({ uri: entryUri, version: 1, text: entry })
  const response = await preparedNavigation(fixture.session, "textDocument/definition", {
    textDocument: { uri: fixture.consumerUri },
    position: positionAt(fixture.consumer, fixture.consumer.indexOf("new LibraryThing") + 5),
  })
  assert.equal(response.error, undefined)
  assert.deepEqual(response.result, [{ uri: entryUri, range: rangeOf(entry, "LibraryThing") }])
})

test("a package manifest change republishes diagnostics without another source edit", async (t) => {
  const fixture = await localPackageSession(t)
  const initial = await fixture.session.transport.notification("textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.consumerUri && message.params.version === 1)
  assert.deepEqual(initial.params.diagnostics, [])
  const next = fixture.session.transport.notification("textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.consumerUri && message.params.version === 1
      && message.params.diagnostics.some((diagnostic) => diagnostic.code === 2307))
  const manifestPath = path.join(fixture.workspaceRoot, "entry", "oh-package.json5")
  await fs.writeFile(manifestPath, "{ dependencies: {} }")
  watched(fixture.session, manifestPath, 2)
  await next
})

for (const escape of ["main-parent", "main-symlink", "main-symlink-overlay", "dependency-outside-workspace"]) {
  test(`rejects a package source escape (${escape})`, async (t) => {
    const fixture = await localPackageSession(t, { beforeStart: async ({ workspaceRoot, corpusRoot }) => {
      const source = "export class LibraryThing { read(): number { return 99 } }\n"
      if (escape === "dependency-outside-workspace") {
        const outside = path.join(corpusRoot, "outside")
        await fs.mkdir(outside)
        await fs.writeFile(path.join(outside, "oh-package.json5"), "{main:'Index.ets'}")
        await fs.writeFile(path.join(outside, "Index.ets"), source)
        await fs.writeFile(path.join(workspaceRoot, "entry", "oh-package.json5"), "{dependencies:{shared:'file:../../outside'}}")
      } else {
        const outside = path.join(workspaceRoot, "entry", "Outside.ets")
        await fs.writeFile(outside, source)
        if (escape === "main-parent") {
          await fs.writeFile(path.join(workspaceRoot, "shared", "oh-package.json5"), "{main:'../entry/Outside.ets'}")
        } else {
          const entry = path.join(workspaceRoot, "shared", "Index.ets")
          await fs.rm(entry)
          await fs.symlink(outside, entry)
        }
      }
    } })
    if (escape === "main-symlink-overlay") {
      fixture.session.openDocument({
        uri: pathToFileURL(path.join(fixture.workspaceRoot, "shared", "Index.ets")).href,
        version: 1,
        text: "export class LibraryThing { read(): number { return 99 } }\n",
      })
    }
    const response = await preparedNavigation(fixture.session, "textDocument/definition", {
      textDocument: { uri: fixture.consumerUri },
      position: positionAt(fixture.consumer, fixture.consumer.indexOf("new LibraryThing") + 5),
    })
    assert.equal(response.error, undefined)
    assert.ok(response.result === null || response.result.every((location) => location.uri === fixture.consumerUri))
  })
}
