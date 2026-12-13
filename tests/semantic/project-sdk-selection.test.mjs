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

test("Zed initialization SDK configuration overrides local.properties", async (t) => {
  const fixture = await sdkSession(t, { initializationSdk: "sdkB" })
  const response = await preparedNavigation(fixture.session, "textDocument/definition",
    fixture.query("ProjectApi"),
  )
  assert.equal(response.error, undefined)
  assert.deepEqual(response.result, [{
    uri: pathToFileURL(fixture.sdkB.module).href,
    range: rangeOf(fixture.sdkB.moduleText, "ProjectApi"),
  }])
})

test("Zed runtime SDK configuration rebuilds semantics without losing the open overlay", async (t) => {
  const fixture = await sdkSession(t)
  const overlayText = `// unsaved overlay\n${fixture.text}const picked = api.se\n`
  fixture.session.changeDocument({ uri: fixture.uri, version: 2, text: overlayText })
  const refreshedDiagnostics = fixture.session.transport.notification(
    "textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.uri
      && message.params.version === 2
      && message.params.diagnostics.some((diagnostic) => diagnostic.code === EXCESS_PROPERTY_DIAGNOSTIC),
  )
  fixture.session.transport.send({
    jsonrpc: "2.0",
    method: "workspace/didChangeConfiguration",
    params: { settings: { arkts: { sdk: { path: fixture.sdkB.root } } } },
  })

  const response = await preparedNavigation(fixture.session, "textDocument/definition", {
    textDocument: { uri: fixture.uri },
    position: positionAt(overlayText, overlayText.lastIndexOf("ProjectApi") + 1),
  })
  assert.equal(response.error, undefined)
  assert.deepEqual(response.result, [{
    uri: pathToFileURL(fixture.sdkB.module).href,
    range: rangeOf(fixture.sdkB.moduleText, "ProjectApi"),
  }])
  const completion = await fixture.session.request("textDocument/completion", {
    textDocument: { uri: fixture.uri },
    position: positionAt(overlayText, overlayText.lastIndexOf("api.se") + "api.se".length),
  })
  const items = Array.isArray(completion.result) ? completion.result : completion.result?.items ?? []
  assert.ok(items.some((item) => item.label === "secondOnly"))
  assert.ok(!items.some((item) => item.label === "projectOnly"))
  assert.ok((await refreshedDiagnostics).params.diagnostics.some((diagnostic) => (
    diagnostic.code === EXCESS_PROPERTY_DIAGNOSTIC
  )))
})

test("an invalid explicit Zed SDK fails closed with a stable configuration diagnostic", async (t) => {
  const fixture = await sdkSession(t, { initializationSdkPath: "relative/missing-sdk" })
  const diagnostics = await fixture.session.transport.notification(
    "textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.uri && message.params.version === 1,
  )
  assert.ok(diagnostics.params.diagnostics.some((diagnostic) => (
    diagnostic.code === "arkts.sdk.configuration"
  )))
  const response = await preparedNavigation(fixture.session, "textDocument/definition",
    fixture.query("ProjectApi"),
  )
  assert.ok(!response.result?.some((definition) => (
    definition.uri.startsWith(pathToFileURL(fixture.sdkA.root).href)
    || definition.uri.startsWith(pathToFileURL(fixture.fallback.root).href)
  )))
})

test("clearing Zed SDK configuration restores local.properties selection", async (t) => {
  const fixture = await sdkSession(t, { initializationSdk: "sdkB" })
  const overridden = await preparedNavigation(fixture.session, "textDocument/definition",
    fixture.query("ProjectApi"),
  )
  assert.deepEqual(overridden.result, [{
    uri: pathToFileURL(fixture.sdkB.module).href,
    range: rangeOf(fixture.sdkB.moduleText, "ProjectApi"),
  }])

  fixture.session.transport.send({
    jsonrpc: "2.0",
    method: "workspace/didChangeConfiguration",
    params: { settings: { arkts: { sdk: {} } } },
  })
  const restored = await preparedNavigation(fixture.session, "textDocument/definition",
    fixture.query("ProjectApi"),
  )
  assert.deepEqual(restored.result, [{
    uri: pathToFileURL(fixture.sdkA.module).href,
    range: rangeOf(fixture.sdkA.moduleText, "ProjectApi"),
  }])
})

test("project sdk.dir overrides the process fallback for SDK module definitions", async (t) => {
  const fixture = await sdkSession(t)
  const response = await preparedNavigation(fixture.session, "textDocument/definition", fixture.query("ProjectApi"))
  assert.equal(response.error, undefined)
  assert.deepEqual(response.result, [{ uri: pathToFileURL(fixture.sdkA.module).href,
    range: rangeOf(fixture.sdkA.moduleText, "ProjectApi") }])
})

test("an ArkTS project prefers its ETS API declaration over a JS SDK twin", async (t) => {
  const fixture = await sdkSession(t, { beforeStart: async ({ sdkA }) => {
    const jsTwin = path.join(sdkA.root, "js", "api", "@ohos.projectApi.d.ts")
    await fs.mkdir(path.dirname(jsTwin), { recursive: true })
    await fs.writeFile(jsTwin, "export declare class ProjectApi { jsOnly: number }\n")
  } })
  const response = await preparedNavigation(fixture.session, "textDocument/definition", fixture.query("ProjectApi"))
  assert.deepEqual(response.result, [{
    uri: pathToFileURL(fixture.sdkA.module).href,
    range: rangeOf(fixture.sdkA.moduleText, "ProjectApi"),
  }])
  const diagnostics = await fixture.session.transport.notification(
    "textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.uri && message.params.version === 1,
  )
  assert.deepEqual(diagnostics.params.diagnostics, [])
})

test("SDK selection logs its API identity and unverified dialect boundary through the production logger", async (t) => {
  const fixture = await sdkSession(t, { beforeStart: async ({ sdkA }) => {
    await fs.writeFile(path.join(sdkA.root, "ets", "oh-uni-package.json"), JSON.stringify({
      path: "ets", apiVersion: "24", version: "6.1.1.125",
    }))
  } })
  await preparedNavigation(fixture.session, "textDocument/definition", fixture.query("ProjectApi"))
  const logs = (await fs.readFile(path.join(fixture.root, "logs-0", "server.log"), "utf8"))
    .trim().split("\n").map((line) => JSON.parse(line))
  const selected = logs.filter((entry) => entry.event === "sdk.selected")
  assert.equal(selected.length, 1)
  assert.equal(selected[0].source, "project")
  assert.equal(selected[0].sdkPath, fixture.sdkA.root)
  assert.equal(selected[0].metadataStatus, "identified")
  assert.equal(selected[0].apiVersion, "24")
  assert.equal(selected[0].componentVersion, "6.1.1.125")
  assert.equal(selected[0].dialectCompatibility, "unverified")
  assert.equal(selected[0].declarationSupport, "typescript-compatible-only")
})

test("changing project sdk.dir refreshes module and ambient diagnostics to the same result as a fresh process", async (t) => {
  const fixture = await sdkSession(t)
  const initial = await fixture.session.transport.notification("textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.uri && message.params.version === 1)
  assert.deepEqual(initial.params.diagnostics, [])
  await preparedNavigation(fixture.session, "textDocument/definition", fixture.query("ProjectApi"))
  const refreshed = fixture.session.transport.notification("textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.uri && message.params.version === 1
      && message.params.diagnostics.some((diagnostic) => diagnostic.code === EXCESS_PROPERTY_DIAGNOSTIC))
  await fs.writeFile(fixture.configPath, sdkProperty(fixture.sdkB.root))
  fixture.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles", params: {
    changes: [{ uri: pathToFileURL(fixture.configPath).href, type: 2 }],
  } })
  const warmDiagnostics = (await refreshed).params.diagnostics
  const fresh = await fixture.startSession()
  const freshDiagnostics = await fresh.transport.notification("textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.uri && message.params.version === 1)
  assert.deepEqual(warmDiagnostics, freshDiagnostics.params.diagnostics)
  for (const [name, declaration, content] of [["ProjectApi", fixture.sdkB.module, fixture.sdkB.moduleText],
    ["ProjectAmbient", fixture.sdkB.ambient, fixture.sdkB.ambientText]]) {
    const warm = await preparedNavigation(fixture.session, "textDocument/definition", fixture.query(name))
    const cold = await preparedNavigation(fresh, "textDocument/definition", fixture.query(name))
    assert.deepEqual(warm.result, cold.result)
    assert.deepEqual(warm.result, [{ uri: pathToFileURL(declaration).href, range: rangeOf(content, name) }])
  }
})

test("an invalid explicit project SDK reports unresolved declarations instead of silently using fallback", async (t) => {
  const fixture = await sdkSession(t, { beforeStart: async ({ configPath }) => {
    await fs.writeFile(configPath, "sdk.dir=/missing-explicit-project-sdk\n")
  } })
  const diagnostics = await fixture.session.transport.notification("textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.uri && message.params.version === 1)
  assert.ok(diagnostics.params.diagnostics.some((diagnostic) => diagnostic.code === 2307))
  assert.ok(diagnostics.params.diagnostics.some((diagnostic) => diagnostic.code === 2304))
  for (const name of ["ProjectApi", "ProjectAmbient"]) {
    const response = await preparedNavigation(fixture.session, "textDocument/definition", fixture.query(name))
    assert.ok(!response.result?.some((definition) => definition.uri.startsWith(pathToFileURL(fixture.fallback.root).href)))
  }
})

test("removing local.properties restores process fallback for both module and ambient declarations", async (t) => {
  const fixture = await sdkSession(t)
  const initial = await fixture.session.transport.notification("textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.uri && message.params.version === 1)
  assert.deepEqual(initial.params.diagnostics, [])
  const refreshed = fixture.session.transport.notification("textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.uri && message.params.diagnostics.some((diagnostic) => diagnostic.code === EXCESS_PROPERTY_DIAGNOSTIC))
  await fs.rm(fixture.configPath)
  fixture.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles", params: {
    changes: [{ uri: pathToFileURL(fixture.configPath).href, type: 3 }],
  } })
  await refreshed
  for (const [name, declaration, content] of [["ProjectApi", fixture.fallback.module, fixture.fallback.moduleText],
    ["ProjectAmbient", fixture.fallback.ambient, fixture.fallback.ambientText]]) {
    const response = await preparedNavigation(fixture.session, "textDocument/definition", fixture.query(name))
    assert.deepEqual(response.result, [{ uri: pathToFileURL(declaration).href, range: rangeOf(content, name) }])
  }
})

test("a workspace-local symlink to shared SDK configuration refreshes through its lexical watched URI", async (t) => {
  let sharedConfiguration
  const fixture = await sdkSession(t, { beforeStart: async ({ root, configPath, sdkA }) => {
    sharedConfiguration = path.join(root, "shared.properties")
    await fs.writeFile(sharedConfiguration, sdkProperty(sdkA.root))
    await fs.rm(configPath)
    await fs.symlink(sharedConfiguration, configPath, "file")
  } })
  const initial = await fixture.session.transport.notification("textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.uri && message.params.version === 1)
  assert.deepEqual(initial.params.diagnostics, [])
  const refreshed = fixture.session.transport.notification("textDocument/publishDiagnostics",
    (message) => message.params.uri === fixture.uri && message.params.diagnostics.some((diagnostic) => diagnostic.code === EXCESS_PROPERTY_DIAGNOSTIC))
  await fs.writeFile(sharedConfiguration, sdkProperty(fixture.sdkB.root))
  fixture.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles", params: {
    changes: [{ uri: pathToFileURL(fixture.configPath).href, type: 2 }],
  } })
  await refreshed
  for (const [name, declaration, content] of [["ProjectApi", fixture.sdkB.module, fixture.sdkB.moduleText],
    ["ProjectAmbient", fixture.sdkB.ambient, fixture.sdkB.ambientText]]) {
    const response = await preparedNavigation(fixture.session, "textDocument/definition", fixture.query(name))
    assert.deepEqual(response.result, [{ uri: pathToFileURL(declaration).href, range: rangeOf(content, name) }])
  }
})

test("two workspace SDK selections remain isolated in one language-server process", async (t) => {
  const fixture = await sdkSession(t)
  const secondRoot = path.join(fixture.root, "second-workspace")
  await fs.mkdir(secondRoot)
  await fs.writeFile(path.join(secondRoot, "local.properties"), sdkProperty(fixture.sdkB.root))
  const secondSource = path.join(secondRoot, "Second.ets")
  await fs.writeFile(secondSource, fixture.text)
  const secondUri = pathToFileURL(secondSource).href
  const transport = new LspProcess({ env: {
    ARKLINE_HARMONY_SDK_PATH: fixture.fallback.root,
    ARKTS_LSP_LOG_DIR: path.join(fixture.root, "multi-logs"),
    ARKTS_INDEX_CACHE_DIR: path.join(fixture.root, "multi-cache"),
  } })
  let nextId = 1
  const request = async (method, params) => {
    const id = nextId++
    transport.send({ jsonrpc: "2.0", id, method, params })
    return method === "textDocument/definition"
      ? preparedNavigationResponse(transport, id, method, params) : transport.response(id)
  }
  fixture.trackSession({ close: async () => {
    const shutdown = await request("shutdown", null)
    assert.equal(shutdown.error, undefined)
    const exited = once(transport.child, "exit")
    transport.send({ jsonrpc: "2.0", method: "exit", params: null })
    await withTimeout(exited, 5000, "multi-root SDK server did not exit")
  } })
  await request("initialize", { processId: process.pid, rootUri: pathToFileURL(fixture.workspaceRoot).href, capabilities: {},
    workspaceFolders: [fixture.workspaceRoot, secondRoot].map((root) => ({ name: path.basename(root), uri: pathToFileURL(root).href })) })
  transport.send({ jsonrpc: "2.0", method: "initialized", params: {} })
  for (const uri of [fixture.uri, secondUri]) transport.send({ jsonrpc: "2.0", method: "textDocument/didOpen",
    params: { textDocument: { uri, languageId: "arkts", version: 1, text: fixture.text } } })
  for (const [uri, sdk] of [[fixture.uri, fixture.sdkA], [secondUri, fixture.sdkB], [fixture.uri, fixture.sdkA]]) {
    for (const [name, declaration, content] of [["ProjectApi", sdk.module, sdk.moduleText], ["ProjectAmbient", sdk.ambient, sdk.ambientText]]) {
      const response = await request("textDocument/definition", { ...fixture.query(name), textDocument: { uri } })
      assert.deepEqual(response.result, [{ uri: pathToFileURL(declaration).href, range: rangeOf(content, name) }])
    }
  }
})
