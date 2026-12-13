import assert from "node:assert/strict"
import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"
import fs from "node:fs/promises"
import path from "node:path"
import test from "node:test"
import { pathToFileURL } from "node:url"
import { localPackageSession, watched, positionAt, rangeOf } from "../support/local-package-session.mjs"

test("resolves a declared installed package through its unopened oh_modules entry", async (t) => {
  const fixture = await localPackageSession(t, { beforeStart: async ({ workspaceRoot }) => {
    const installed = path.join(workspaceRoot, "entry", "oh_modules", "shared")
    await fs.mkdir(path.dirname(installed), { recursive: true })
    await fs.cp(path.join(workspaceRoot, "shared"), installed, { recursive: true })
    await fs.writeFile(path.join(workspaceRoot, "entry", "oh-package.json5"),
      "{ dependencies: { shared: '^1.0.0' } }")
  } })
  const response = await preparedNavigation(fixture.session, "textDocument/definition", {
    textDocument: { uri: fixture.consumerUri },
    position: positionAt(fixture.consumer, fixture.consumer.indexOf("new LibraryThing") + 5),
  })
  assert.equal(response.error, undefined)
  assert.deepEqual(response.result, [{
    uri: pathToFileURL(path.join(fixture.workspaceRoot, "entry", "oh_modules", "shared", "LibraryThing.ets")).href,
    range: rangeOf(fixture.library, "LibraryThing"),
  }])
})

test("prefers an installed package declaration entry over its JavaScript runtime main", async (t) => {
  const declaration = "// 😀 declaration\nexport declare class LibraryThing { value: number; read(): number }\n"
  const fixture = await localPackageSession(t, { beforeStart: async ({ workspaceRoot }) => {
    const installed = path.join(workspaceRoot, "entry", "oh_modules", "shared")
    await fs.mkdir(installed, { recursive: true })
    await fs.writeFile(path.join(installed, "oh-package.json5"), "{ types: 'Index.d.ets', main: 'Index.js' }")
    await fs.writeFile(path.join(installed, "Index.d.ets"), declaration)
    await fs.writeFile(path.join(installed, "Index.js"), "export class LibraryThing {}\n")
    await fs.writeFile(path.join(workspaceRoot, "entry", "oh-package.json5"),
      "{ dependencies: { shared: '1.0.0' } }")
  } })
  const response = await preparedNavigation(fixture.session, "textDocument/definition", {
    textDocument: { uri: fixture.consumerUri },
    position: positionAt(fixture.consumer, fixture.consumer.indexOf("new LibraryThing") + 5),
  })
  assert.equal(response.error, undefined)
  assert.deepEqual(response.result, [{
    uri: pathToFileURL(path.join(fixture.workspaceRoot, "entry", "oh_modules", "shared", "Index.d.ets")).href,
    range: rangeOf(declaration, "LibraryThing"),
  }])
})

test("prefers typings over types when both declaration entry fields are present", async (t) => {
  const declaration = "export declare class LibraryThing { value: number; read(): number }\n"
  const fixture = await localPackageSession(t, { beforeStart: async ({ workspaceRoot }) => {
    const installed = path.join(workspaceRoot, "entry", "oh_modules", "shared")
    await fs.mkdir(installed, { recursive: true })
    await fs.writeFile(path.join(installed, "oh-package.json5"),
      "{ typings: 'Preferred.d.ts', types: 'Other.d.ts', main: 'Index.ets' }")
    await fs.writeFile(path.join(installed, "Preferred.d.ts"), declaration)
    await fs.writeFile(path.join(installed, "Other.d.ts"), declaration)
    await fs.writeFile(path.join(workspaceRoot, "entry", "oh-package.json5"),
      "{ dependencies: { shared: '1.0.0' } }")
  } })
  const response = await preparedNavigation(fixture.session, "textDocument/definition", {
    textDocument: { uri: fixture.consumerUri },
    position: positionAt(fixture.consumer, fixture.consumer.indexOf("new LibraryThing") + 5),
  })
  assert.equal(response.error, undefined)
  assert.deepEqual(response.result, [{
    uri: pathToFileURL(path.join(fixture.workspaceRoot, "entry", "oh_modules", "shared", "Preferred.d.ts")).href,
    range: rangeOf(declaration, "LibraryThing"),
  }])
})

test("resolves a root-installed scoped package through its existing store link", async (t) => {
  const dependencyName = "@example/shared"
  const fixture = await localPackageSession(t, { dependencyName, beforeStart: async ({ workspaceRoot }) => {
    const store = path.join(workspaceRoot, "oh_modules", ".ohpm", "opaque-install-id", "oh_modules", "@example", "shared")
    const installed = path.join(workspaceRoot, "oh_modules", "@example", "shared")
    await fs.mkdir(path.dirname(store), { recursive: true })
    await fs.cp(path.join(workspaceRoot, "shared"), store, { recursive: true })
    await fs.mkdir(path.dirname(installed), { recursive: true })
    await fs.symlink(store, installed, "dir")
    await fs.writeFile(path.join(workspaceRoot, "entry", "oh-package.json5"),
      "{ dependencies: { '@example/shared': '^1.0.0' } }")
  } })
  const response = await preparedNavigation(fixture.session, "textDocument/definition", {
    textDocument: { uri: fixture.consumerUri },
    position: positionAt(fixture.consumer, fixture.consumer.indexOf("new LibraryThing") + 5),
  })
  assert.equal(response.error, undefined)
  assert.deepEqual(response.result, [{
    uri: pathToFileURL(path.join(fixture.workspaceRoot, "oh_modules", ".ohpm", "opaque-install-id", "oh_modules", "@example", "shared", "LibraryThing.ets")).href,
    range: rangeOf(fixture.library, "LibraryThing"),
  }])
})

test("a lockfile change refreshes a retargeted installation while retaining the unsaved consumer", async (t) => {
  const fixture = await localPackageSession(t, { beforeStart: async ({ workspaceRoot }) => {
    const store = path.join(workspaceRoot, "oh_modules", ".ohpm", "first")
    const installed = path.join(workspaceRoot, "entry", "oh_modules", "shared")
    await fs.mkdir(path.dirname(store), { recursive: true })
    await fs.cp(path.join(workspaceRoot, "shared"), store, { recursive: true })
    await fs.mkdir(path.dirname(installed), { recursive: true })
    await fs.symlink(store, installed, "dir")
    await fs.writeFile(path.join(workspaceRoot, "entry", "oh-package.json5"), "{ dependencies: { shared: '^1.0.0' } }")
    await fs.writeFile(path.join(workspaceRoot, "oh-package-lock.json5"), "{}")
  } })
  const overlay = `// unsaved consumer\n${fixture.consumer}`
  fixture.session.changeDocument({ uri: fixture.consumerUri, version: 2, text: overlay })
  const query = { textDocument: { uri: fixture.consumerUri }, position: positionAt(overlay, overlay.indexOf("new LibraryThing") + 5) }
  const installed = path.join(fixture.workspaceRoot, "entry", "oh_modules", "shared")
  assert.deepEqual((await preparedNavigation(fixture.session, "textDocument/definition", query)).result,
    [{ uri: pathToFileURL(path.join(fixture.workspaceRoot, "oh_modules", ".ohpm", "first", "LibraryThing.ets")).href, range: rangeOf(fixture.library, "LibraryThing") }])
  const replacement = "\nexport struct LibraryThing { read(): number { return 42 } }\n"
  const store = path.join(fixture.workspaceRoot, "oh_modules", ".ohpm", "second")
  await fs.mkdir(store)
  await fs.writeFile(path.join(store, "oh-package.json5"), "{ main: 'Replacement.ets' }")
  await fs.writeFile(path.join(store, "Replacement.ets"), replacement)
  await fs.unlink(installed)
  await fs.symlink(store, installed, "dir")
  const lockfile = path.join(fixture.workspaceRoot, "oh-package-lock.json5")
  await fs.writeFile(lockfile, "{ lockfileVersion: 3 }")
  watched(fixture.session, lockfile, 2)
  const response = await preparedNavigation(fixture.session, "textDocument/definition", query)
  assert.equal(response.error, undefined)
  assert.deepEqual(response.result, [{
    uri: pathToFileURL(path.join(store, "Replacement.ets")).href,
    range: rangeOf(replacement, "LibraryThing"),
  }])
  const fresh = await fixture.startSession(overlay)
  assert.deepEqual((await preparedNavigation(fresh, "textDocument/definition", query)).result, response.result)
})

test("an installed package uses its private transitive dependency rather than the application's other version", async (t) => {
  const fixture = await localPackageSession(t, { beforeStart: async ({ workspaceRoot }) => {
    const storeModules = path.join(workspaceRoot, "oh_modules", ".ohpm", "private-tree", "oh_modules")
    const packageRoot = path.join(storeModules, "shared")
    const privateDependency = path.join(storeModules, "dep")
    const appModules = path.join(workspaceRoot, "entry", "oh_modules")
    await fs.mkdir(packageRoot, { recursive: true })
    await fs.mkdir(privateDependency)
    await fs.mkdir(path.join(appModules, "dep"), { recursive: true })
    await fs.writeFile(path.join(packageRoot, "oh-package.json5"), "{ main: 'Index.ets', dependencies: { dep: '1.0.0' } }")
    await fs.writeFile(path.join(packageRoot, "Index.ets"), "export { LibraryThing } from 'dep'\n")
    await fs.writeFile(path.join(privateDependency, "oh-package.json5"), "{ main: 'PrivateV1.ets' }")
    await fs.cp(path.join(workspaceRoot, "shared", "LibraryThing.ets"), path.join(privateDependency, "PrivateV1.ets"))
    await fs.writeFile(path.join(appModules, "dep", "oh-package.json5"), "{ main: 'PublicV2.ets' }")
    await fs.writeFile(path.join(appModules, "dep", "PublicV2.ets"), "export class LibraryThing { read(): string { return 'wrong version' } }\n")
    await fs.symlink(packageRoot, path.join(appModules, "shared"), "dir")
    await fs.writeFile(path.join(workspaceRoot, "entry", "oh-package.json5"), "{ dependencies: { shared: '1.0.0', dep: '2.0.0' } }")
  } })
  const response = await preparedNavigation(fixture.session, "textDocument/definition", {
    textDocument: { uri: fixture.consumerUri },
    position: positionAt(fixture.consumer, fixture.consumer.indexOf("new LibraryThing") + 5),
  })
  assert.equal(response.error, undefined)
  assert.deepEqual(response.result, [{
    uri: pathToFileURL(path.join(fixture.workspaceRoot, "oh_modules", ".ohpm", "private-tree", "oh_modules", "dep", "PrivateV1.ets")).href,
    range: rangeOf(fixture.library, "LibraryThing"),
  }])
})

test("two installation links to the same dependency preserve one private class identity", async (t) => {
  const fixture = await localPackageSession(t, { beforeStart: async ({ workspaceRoot }) => {
    const packageRoot = path.join(workspaceRoot, "oh_modules", ".ohpm", "shared-store", "oh_modules", "shared")
    const dependencyRoot = path.join(workspaceRoot, "oh_modules", ".ohpm", "dep-store", "oh_modules", "dep")
    const appModules = path.join(workspaceRoot, "entry", "oh_modules")
    await fs.mkdir(path.join(packageRoot, "oh_modules"), { recursive: true })
    await fs.mkdir(dependencyRoot, { recursive: true })
    await fs.mkdir(appModules, { recursive: true })
    await fs.writeFile(path.join(packageRoot, "oh-package.json5"), "{ main: 'Index.ets', dependencies: { dep: '1.0.0' } }")
    await fs.writeFile(path.join(packageRoot, "Index.ets"), "import { Base } from 'dep'; export class LibraryThing extends Base { read(): number { return 1 } }\n")
    await fs.writeFile(path.join(dependencyRoot, "oh-package.json5"), "{ main: 'Index.ets' }")
    await fs.writeFile(path.join(dependencyRoot, "Index.ets"), "export class Base { private marker: number = 1 }\n")
    await fs.symlink(packageRoot, path.join(appModules, "shared"), "dir")
    await fs.symlink(dependencyRoot, path.join(appModules, "dep"), "dir")
    await fs.symlink(dependencyRoot, path.join(packageRoot, "oh_modules", "dep"), "dir")
    await fs.writeFile(path.join(workspaceRoot, "entry", "oh-package.json5"), "{ dependencies: { shared: '1.0.0', dep: '1.0.0' } }")
  } })
  const consumer = "import { LibraryThing } from 'shared'\nimport { Base } from 'dep'\nconst value: Base = new LibraryThing()\n"
  const diagnostics = fixture.session.transport.notification("textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.consumerUri && message.params.version === 2)
  fixture.session.changeDocument({ uri: fixture.consumerUri, version: 2, text: consumer })
  assert.deepEqual((await diagnostics).params.diagnostics, [])
})

test("an opened installation alias supplies its unsaved entry and closing restores the store source", async (t) => {
  const diskSource = "export class LibraryThing { read(): number { return 1 } }\n"
  const fixture = await localPackageSession(t, { beforeStart: async ({ workspaceRoot }) => {
    const store = path.join(workspaceRoot, "oh_modules", ".ohpm", "overlay-store", "oh_modules", "shared")
    const installed = path.join(workspaceRoot, "entry", "oh_modules", "shared")
    await fs.mkdir(store, { recursive: true })
    await fs.mkdir(path.dirname(installed), { recursive: true })
    await fs.writeFile(path.join(store, "oh-package.json5"), "{ main: 'Index.ets' }")
    await fs.writeFile(path.join(store, "Index.ets"), diskSource)
    await fs.symlink(store, installed, "dir")
    await fs.writeFile(path.join(workspaceRoot, "entry", "oh-package.json5"), "{ dependencies: { shared: '1.0.0' } }")
  } })
  const query = { textDocument: { uri: fixture.consumerUri }, position: positionAt(fixture.consumer, fixture.consumer.indexOf("new LibraryThing") + 5) }
  const storeUri = pathToFileURL(path.join(fixture.workspaceRoot, "oh_modules", ".ohpm", "overlay-store", "oh_modules", "shared", "Index.ets")).href
  assert.deepEqual((await preparedNavigation(fixture.session, "textDocument/definition", query)).result,
    [{ uri: storeUri, range: rangeOf(diskSource, "LibraryThing") }])
  const aliasUri = pathToFileURL(path.join(fixture.workspaceRoot, "entry", "oh_modules", "shared", "Index.ets")).href
  const overlaySource = `// unsaved declaration\n\n${diskSource}`
  fixture.session.openDocument({ uri: aliasUri, version: 1, text: overlaySource })
  assert.deepEqual((await preparedNavigation(fixture.session, "textDocument/definition", query)).result,
    [{ uri: aliasUri, range: rangeOf(overlaySource, "LibraryThing") }])
  fixture.session.transport.send({ jsonrpc: "2.0", method: "textDocument/didClose", params: { textDocument: { uri: aliasUri } } })
  assert.deepEqual((await preparedNavigation(fixture.session, "textDocument/definition", query)).result,
    [{ uri: storeUri, range: rangeOf(diskSource, "LibraryThing") }])
})

test("an installation barrel retains the unsaved overlay of its relative implementation", async (t) => {
  const fixture = await localPackageSession(t, { beforeStart: async ({ workspaceRoot }) => {
    const store = path.join(workspaceRoot, "oh_modules", ".ohpm", "barrel-store", "oh_modules", "shared")
    const installed = path.join(workspaceRoot, "entry", "oh_modules", "shared")
    await fs.mkdir(path.dirname(store), { recursive: true })
    await fs.cp(path.join(workspaceRoot, "shared"), store, { recursive: true })
    await fs.mkdir(path.dirname(installed), { recursive: true })
    await fs.symlink(store, installed, "dir")
    await fs.writeFile(path.join(workspaceRoot, "entry", "oh-package.json5"), "{ dependencies: { shared: '1.0.0' } }")
  } })
  const query = { textDocument: { uri: fixture.consumerUri }, position: positionAt(fixture.consumer, fixture.consumer.indexOf("new LibraryThing") + 5) }
  const storeUri = pathToFileURL(path.join(fixture.workspaceRoot, "oh_modules", ".ohpm", "barrel-store", "oh_modules", "shared", "LibraryThing.ets")).href
  assert.deepEqual((await preparedNavigation(fixture.session, "textDocument/definition", query)).result,
    [{ uri: storeUri, range: rangeOf(fixture.library, "LibraryThing") }])
  const aliasUri = pathToFileURL(path.join(fixture.workspaceRoot, "entry", "oh_modules", "shared", "LibraryThing.ets")).href
  const overlay = `// unsaved implementation\n\n${fixture.library}`
  fixture.session.openDocument({ uri: aliasUri, version: 1, text: overlay })
  assert.deepEqual((await preparedNavigation(fixture.session, "textDocument/definition", query)).result,
    [{ uri: aliasUri, range: rangeOf(overlay, "LibraryThing") }])
  fixture.session.transport.send({ jsonrpc: "2.0", method: "textDocument/didClose", params: { textDocument: { uri: aliasUri } } })
  assert.deepEqual((await preparedNavigation(fixture.session, "textDocument/definition", query)).result,
    [{ uri: storeUri, range: rangeOf(fixture.library, "LibraryThing") }])
})
