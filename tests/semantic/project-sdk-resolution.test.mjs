import assert from "node:assert/strict"
import { preparedNavigation, preparedNavigationResponse } from "../support/prepared-navigation-lsp.mjs"
import { once } from "node:events"
import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { pathToFileURL } from "node:url"

import { LspSession } from "../support/lsp-session.mjs"
import { LspProcess, projectRoot, withTimeout } from "../support/lsp-process.mjs"
import { sdkSession, writeSdk, positionAt, rangeOf, sdkProperty, EXCESS_PROPERTY_DIAGNOSTIC } from "../support/project-sdk-lsp.mjs"

test("the project SDK supplies ambient declarations as well as imported modules", async (t) => {
  const fixture = await sdkSession(t)
  const response = await preparedNavigation(fixture.session, "textDocument/definition", fixture.query("ProjectAmbient"))
  assert.deepEqual(response.result, [{ uri: pathToFileURL(fixture.sdkA.ambient).href,
    range: rangeOf(fixture.sdkA.ambientText, "ProjectAmbient") }])
  const diagnostics = await fixture.session.transport.notification("textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.uri && message.params.version === 1)
  assert.deepEqual(diagnostics.params.diagnostics, [])
})

test("the SDK aggregate entry exposes declarations split across component files", async (t) => {
  const fixture = await sdkSession(t, { beforeStart: async ({ sdkA }) => {
    const componentDirectory = path.dirname(sdkA.ambient)
    const splitDeclaration = path.join(componentDirectory, "project-component.d.ts")
    await fs.writeFile(sdkA.ambient, "interface CommonOnly { value: number }\n")
    await fs.writeFile(splitDeclaration, sdkA.ambientText)
    await fs.writeFile(
      path.join(componentDirectory, "index-full.d.ts"),
      '/// <reference path="./common.d.ts" />\n'
        + '/// <reference path="./project-component.d.ts" />\n',
    )
    sdkA.ambient = splitDeclaration
  } })
  const response = await preparedNavigation(fixture.session, "textDocument/definition",
    fixture.query("ProjectAmbient"),
  )
  assert.deepEqual(response.result, [{
    uri: pathToFileURL(fixture.sdkA.ambient).href,
    range: rangeOf(fixture.sdkA.ambientText, "ProjectAmbient"),
  }])
  const diagnostics = await fixture.session.transport.notification(
    "textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.uri && message.params.version === 1,
  )
  assert.deepEqual(diagnostics.params.diagnostics, [])
})

test("SDK ambient globals do not crowd out an unopened workspace auto-import", async (t) => {
  const source = "const candidate = Sta\n"
  const fixture = await sdkSession(t, { source, beforeStart: async ({ workspaceRoot, sdkA }) => {
    await fs.writeFile(
      path.join(workspaceRoot, "entry", "src", "main", "ets", "Stale.ets"),
      "export class StaleType {}\n",
    )
    await fs.writeFile(
      path.join(sdkA.root, "ets", "component", "index-full.d.ts"),
      '/// <reference path="./common.d.ts" />\n'
        + Array.from({ length: 160 }, (_, index) => (
          `declare const SdkThingAlpha${String(index).padStart(3, "0")}: number\n`
        )).join(""),
    )
  } })

  const prefixStart = source.lastIndexOf("Sta")
  const replacementRange = {
    start: positionAt(source, prefixStart),
    end: positionAt(source, prefixStart + "Sta".length),
  }
  const response = await fixture.session.request("textDocument/completion", {
    textDocument: { uri: fixture.uri },
    position: replacementRange.end,
  })
  assert.equal(response.error, undefined, JSON.stringify(response.error))
  const items = Array.isArray(response.result) ? response.result : response.result?.items ?? []
  const staleTypes = items.filter((item) => item.label === "StaleType")
  assert.equal(
    staleTypes.length,
    1,
    `Expected one workspace auto-import StaleType in ${JSON.stringify(
      items.map(({ label, detail }) => ({ label, detail })),
    )}`,
  )
  assert.equal(staleTypes[0].detail, "./Stale")
  assert.deepEqual(staleTypes[0].textEdit, { range: replacementRange, newText: "StaleType" })
  assert.equal(items[0]?.label, "StaleType", "the strongest match must lead server result order")
  const firstWeakMatch = items.find(({ label }) => label.startsWith("SdkThingAlpha"))
  assert.ok(firstWeakMatch, "the fixture must retain at least one weak SDK match")
  assert.ok(
    staleTypes[0].sortText.localeCompare(firstWeakMatch.sortText) < 0,
    "LSP client sorting must keep the exact workspace class above weak SDK matches",
  )
  assert.ok(items.length <= 128, `Expected a bounded completion list, received ${items.length}`)
  assert.equal(response.result?.isIncomplete, true)
})

test("a project SDK kit re-export resolves through its transitive @ohos declaration", async (t) => {
  const source = "import { ProjectApi } from '@kit.ProjectKit'\nconst api = new ProjectApi()\nconst value = api.projectOnly\n"
  const fixture = await sdkSession(t, { source, beforeStart: async ({ sdkA }) => {
    const kitDeclaration = path.join(sdkA.root, "ets", "kits", "@kit.ProjectKit.d.ts")
    await fs.mkdir(path.dirname(kitDeclaration), { recursive: true })
    await fs.writeFile(kitDeclaration, "export { ProjectApi } from '@ohos.projectApi'\n")
  } })
  const response = await preparedNavigation(fixture.session, "textDocument/definition", {
    textDocument: { uri: fixture.uri },
    position: positionAt(source, source.lastIndexOf("projectOnly") + 1),
  })
  assert.deepEqual(response.result, [{
    uri: pathToFileURL(fixture.sdkA.module).href,
    range: rangeOf(fixture.sdkA.moduleText, "projectOnly"),
  }])
  const diagnostics = await fixture.session.transport.notification(
    "textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.uri && message.params.version === 1,
  )
  assert.deepEqual(diagnostics.params.diagnostics, [])
})

test("project SDK @system and @arkts namespaces resolve from their ETS roots", async (t) => {
  const source = [
    "import { ProjectSystem } from '@system.projectSystem'",
    "import ProjectArkts from '@arkts.projectArkts'",
    "const system = new ProjectSystem()",
    "const arkts = new ProjectArkts()",
    "const systemValue = system.systemOnly",
    "const arktsValue = arkts.arktsOnly",
    "",
  ].join("\n")
  let systemDeclaration
  let arktsDeclaration
  const systemText = "export declare class ProjectSystem { systemOnly: number }\n"
  const arktsText = "export default class ProjectArkts { arktsOnly: number }\n"
  const fixture = await sdkSession(t, { source, beforeStart: async ({ sdkA }) => {
    systemDeclaration = path.join(sdkA.root, "ets", "api", "@system.projectSystem.d.ts")
    arktsDeclaration = path.join(sdkA.root, "ets", "arkts", "@arkts.projectArkts.d.ets")
    await fs.mkdir(path.dirname(systemDeclaration), { recursive: true })
    await fs.mkdir(path.dirname(arktsDeclaration), { recursive: true })
    await fs.writeFile(systemDeclaration, systemText)
    await fs.writeFile(arktsDeclaration, arktsText)
  } })
  for (const [name, declaration, declarationText] of [
    ["systemOnly", systemDeclaration, systemText],
    ["arktsOnly", arktsDeclaration, arktsText],
  ]) {
    const response = await preparedNavigation(fixture.session, "textDocument/definition", {
      textDocument: { uri: fixture.uri },
      position: positionAt(source, source.lastIndexOf(name) + 1),
    })
    assert.deepEqual(response.result, [{
      uri: pathToFileURL(declaration).href,
      range: rangeOf(declarationText, name),
    }])
  }
  const diagnostics = await fixture.session.transport.notification(
    "textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.uri && message.params.version === 1,
  )
  assert.deepEqual(diagnostics.params.diagnostics, [])
})

test("a dotted relative SDK import resolves its declaration suffix", async (t) => {
  const source = "import { ProjectApi } from '@ohos.projectApi'\nconst api = new ProjectApi()\nconst value = api.projectOnly\n"
  let baseDeclaration
  const baseText = "export declare class ProjectBase { projectOnly: number }\n"
  const fixture = await sdkSession(t, { source, beforeStart: async ({ sdkA }) => {
    baseDeclaration = path.join(sdkA.root, "ets", "api", "@ohos.projectBase.d.ts")
    await fs.writeFile(baseDeclaration, baseText)
    await fs.writeFile(
      sdkA.module,
      "import { ProjectBase } from './@ohos.projectBase'\n"
        + "export declare class ProjectApi extends ProjectBase {}\n",
    )
  } })
  const response = await preparedNavigation(fixture.session, "textDocument/definition", {
    textDocument: { uri: fixture.uri },
    position: positionAt(source, source.lastIndexOf("projectOnly") + 1),
  })
  assert.deepEqual(response.result, [{
    uri: pathToFileURL(baseDeclaration).href,
    range: rangeOf(baseText, "projectOnly"),
  }])
  const diagnostics = await fixture.session.transport.notification(
    "textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.uri && message.params.version === 1,
  )
  assert.deepEqual(diagnostics.params.diagnostics, [])
})

test("a selected SDK ancestor does not widen relative imports beyond the workspace", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "arkts-project-sdk-boundary-"))
  const sdkRoot = path.join(root, "sdk")
  const workspaceRoot = path.join(sdkRoot, "workspace")
  const documentPath = path.join(workspaceRoot, "Page.ets")
  const outsidePath = path.join(sdkRoot, "Secret.ets")
  const source = [
    "import { Secret } from '../Secret'",
    "const secret = new Secret()",
    "const value = secret.outsideOnly",
    "",
  ].join("\n")
  const outsideSource = "export class Secret { outsideOnly: number = 1 }\n"
  await fs.mkdir(path.join(sdkRoot, "ets"), { recursive: true })
  await fs.mkdir(path.join(sdkRoot, "toolchains"), { recursive: true })
  await fs.mkdir(workspaceRoot, { recursive: true })
  await fs.writeFile(path.join(workspaceRoot, "local.properties"), sdkProperty(sdkRoot))
  await fs.writeFile(documentPath, source)
  await fs.writeFile(outsidePath, outsideSource)
  const uri = pathToFileURL(documentPath).href
  const session = new LspSession({
    command: process.execPath,
    args: [path.join(projectRoot, "dist", "server.cjs"), "--stdio"],
    env: {
      ARKTS_LSP_LOG_DIR: path.join(root, "logs"),
      ARKTS_INDEX_CACHE_DIR: path.join(root, "cache"),
    },
    rootUri: pathToFileURL(workspaceRoot).href,
  })
  t.after(async () => {
    try { await session.close() }
    finally { await fs.rm(root, { recursive: true, force: true }) }
  })
  await session.initialize()
  session.openDocument({ uri, version: 1, text: source })

  const response = await preparedNavigation(session, "textDocument/definition", {
    textDocument: { uri },
    position: positionAt(source, source.lastIndexOf("outsideOnly") + 1),
  })

  assert.equal(response.error, undefined, JSON.stringify(response.error))
  assert.deepEqual(
    response.result,
    [],
    "the selected SDK root must not become the source boundary for a workspace importer",
  )
})

test("a lexical workspace symlink cannot inherit its SDK target boundary", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "arkts-project-sdk-symlink-boundary-"))
  const sdkRoot = path.join(root, "sdk")
  const workspaceRoot = path.join(root, "workspace")
  const physicalDocumentPath = path.join(sdkRoot, "Api.ets")
  const documentPath = path.join(workspaceRoot, "Link.ets")
  const outsidePath = path.join(sdkRoot, "Secret.ets")
  const source = [
    "import { Secret } from '../sdk/Secret'",
    "const secret = new Secret()",
    "const value = secret.outsideOnly",
    "",
  ].join("\n")
  const outsideSource = "export class Secret { outsideOnly: number = 1 }\n"
  await fs.mkdir(path.join(sdkRoot, "ets"), { recursive: true })
  await fs.mkdir(path.join(sdkRoot, "toolchains"), { recursive: true })
  await fs.mkdir(workspaceRoot, { recursive: true })
  await fs.writeFile(path.join(workspaceRoot, "local.properties"), sdkProperty(sdkRoot))
  await fs.writeFile(physicalDocumentPath, source)
  await fs.writeFile(outsidePath, outsideSource)
  await fs.symlink(physicalDocumentPath, documentPath, "file")
  const uri = pathToFileURL(documentPath).href
  const session = new LspSession({
    command: process.execPath,
    args: [path.join(projectRoot, "dist", "server.cjs"), "--stdio"],
    env: {
      ARKTS_LSP_LOG_DIR: path.join(root, "logs"),
      ARKTS_INDEX_CACHE_DIR: path.join(root, "cache"),
    },
    rootUri: pathToFileURL(workspaceRoot).href,
  })
  t.after(async () => {
    try { await session.close() }
    finally { await fs.rm(root, { recursive: true, force: true }) }
  })
  await session.initialize()
  session.openDocument({ uri, version: 1, text: source })

  const response = await preparedNavigation(session, "textDocument/definition", {
    textDocument: { uri },
    position: positionAt(source, source.lastIndexOf("outsideOnly") + 1),
  })

  assert.equal(response.error, undefined, JSON.stringify(response.error))
  assert.deepEqual(
    response.result,
    [],
    "lexical workspace ownership must not fall through to the selected SDK boundary",
  )
})
