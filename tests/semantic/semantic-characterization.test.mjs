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

test("returns the exact unopened definition range after an emoji prefix", async (t) => {
  const materialized = await materializeConformanceWorkspace()
  const reference = materialized.cases["profile.reference"]
  const target = materialized.cases["profile.definition"]
  const consumer = fs.readFileSync(fileURLToPath(reference.uri), "utf8")
  const profile = fs.readFileSync(fileURLToPath(target.uri), "utf8")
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

  const referenceLine = consumer.split("\n")[reference.range.start.line]
  const prefix = referenceLine.slice(0, reference.range.start.character)
  assert.match(prefix, /😀/)
  assert.equal(
    prefix.length - Array.from(prefix).length,
    1,
    "the emoji before the reference must occupy two UTF-16 code units",
  )
  assert.equal(textInRange(consumer, reference.range), "Profile")

  await session.initialize()
  session.openDocument({
    uri: reference.uri,
    languageId: "arkts",
    version: 1,
    text: consumer,
  })
  const response = await preparedNavigation(session, "textDocument/definition", {
    textDocument: { uri: reference.uri },
    position: midpoint(reference.range),
  })

  assert.equal(response.error, undefined, JSON.stringify(response.error))
  const locations = response.result === null
    ? []
    : Array.isArray(response.result)
      ? response.result
      : [response.result]
  assert.equal(locations.length, 1)
  assert.equal(locations[0].uri, target.uri)
  assert.deepEqual(locations[0].range, target.range)
  assert.notDeepEqual(locations[0].range.start, locations[0].range.end)
  assert.equal(textInRange(profile, locations[0].range), "Profile")

  const overlayPrefix = "const overlayMarker = '😀'\n\nstruct OverlayPadding {}\n\n"
  const profileOverlay = `${overlayPrefix}${profile}`
  const overlayNameOffset = profileOverlay.indexOf("Profile", overlayPrefix.length)
  assert.notEqual(overlayNameOffset, -1)
  const overlayRange = {
    start: positionAt(profileOverlay, overlayNameOffset),
    end: positionAt(profileOverlay, overlayNameOffset + "Profile".length),
  }
  assert.equal(
    overlayPrefix.length - Array.from(overlayPrefix).length,
    1,
    "the target overlay prefix must contain a non-BMP UTF-16 character",
  )
  session.openDocument({
    uri: target.uri,
    languageId: "arkts",
    version: 1,
    text: profileOverlay,
  })
  const overlayResponse = await preparedNavigation(session, "textDocument/definition", {
    textDocument: { uri: reference.uri },
    position: midpoint(reference.range),
  })

  assert.equal(overlayResponse.error, undefined, JSON.stringify(overlayResponse.error))
  const overlayLocations = overlayResponse.result === null
    ? []
    : Array.isArray(overlayResponse.result)
      ? overlayResponse.result
      : [overlayResponse.result]
  assert.deepEqual(overlayLocations, [{ uri: target.uri, range: overlayRange }])
  assert.notDeepEqual(overlayLocations[0].range.start, overlayLocations[0].range.end)
  assert.equal(textInRange(profileOverlay, overlayLocations[0].range), "Profile")
})

test("maps a definition in a rewritten ArkTS struct back to source coordinates", async (t) => {
  const server = new LspProcess()
  t.after(() => server.close())
  const fixtureRoot = path.join(projectRoot, "fixtures", "semantic", "struct-source-map")
  const documentPath = path.join(fixtureRoot, "Panel.ets")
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
    id: 3,
    method: "textDocument/definition",
    params: {
      textDocument: { uri: documentUri },
      position: { line: 6, character: 11 },
    },
  })

  const response = await preparedNavigationResponse(server, 3, "textDocument/definition", {
    textDocument: { uri: documentUri }, position: { line: 6, character: 11 },
  })
  const locations = Array.isArray(response.result) ? response.result : [response.result]
  assert.equal(locations.length, 1)
  assert.equal(locations[0].uri, documentUri)
  assert.deepEqual(locations[0].range.start, { line: 3, character: 2 })
})

test("resolves an exact unopened definition across Harmony modules", async (t) => {
  const materialized = await materializeConformanceWorkspace()
  const reference = materialized.cases["cross-module.reference"]
  const target = materialized.cases["cross-module.definition"]
  const consumer = fs.readFileSync(fileURLToPath(reference.uri), "utf8")
  const targetSource = fs.readFileSync(fileURLToPath(target.uri), "utf8")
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

  assert.equal(textInRange(consumer, reference.range), "SharedProfile")
  assert.equal(textInRange(targetSource, target.range), "SharedProfile")
  for (const [source, range] of [
    [consumer, reference.range],
    [targetSource, target.range],
  ]) {
    const line = source.split("\n")[range.start.line]
    const prefix = line.slice(0, range.start.character)
    assert.match(prefix, /😀/)
    assert.equal(
      prefix.length - Array.from(prefix).length,
      1,
      "the cross-module marker prefix must use JavaScript UTF-16 code units",
    )
  }
  await session.initialize()
  session.openDocument({
    uri: reference.uri,
    languageId: "arkts",
    version: 1,
    text: consumer,
  })
  const response = await preparedNavigation(session, "textDocument/definition", {
    textDocument: { uri: reference.uri },
    position: midpoint(reference.range),
  })

  assert.equal(response.error, undefined, JSON.stringify(response.error))
  const locations = response.result === null
    ? []
    : Array.isArray(response.result)
      ? response.result
      : [response.result]
  assert.deepEqual(locations, [{ uri: target.uri, range: target.range }])
  assert.notDeepEqual(locations[0].range.start, locations[0].range.end)
})
