import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { LspSession } from "./lsp-session.mjs"
import { projectRoot } from "./lsp-process.mjs"

export const EXCESS_PROPERTY_DIAGNOSTIC = 2322

export async function sdkSession(t, {
  beforeStart,
  initializationSdk,
  initializationSdkPath,
  source,
} = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "arkts-project-sdk-"))
  const workspaceRoot = path.join(root, "workspace")
  const documentPath = path.join(workspaceRoot, "entry", "src", "main", "ets", "Page.ets")
  const text = source
    ?? "import { ProjectApi } from '@ohos.projectApi'\nconst api = new ProjectApi()\nconst ambient: ProjectAmbient = { projectOnly: 1 }\n"
  const sdkA = await writeSdk(root, "sdk-a", "projectOnly")
  const sdkB = await writeSdk(root, "sdk-b", "secondOnly")
  const fallback = await writeSdk(root, "sdk-fallback", "fallbackOnly")
  await fs.mkdir(path.dirname(documentPath), { recursive: true })
  await fs.writeFile(documentPath, text)
  const configPath = path.join(workspaceRoot, "local.properties")
  await fs.writeFile(configPath, sdkProperty(sdkA.root))
  const sessions = []
  t.after(async () => {
    await Promise.all(sessions.map((session) => session.close()))
    await fs.rm(root, { recursive: true, force: true })
  })
  const uri = pathToFileURL(documentPath).href
  const fixture = { root, workspaceRoot, documentPath, uri, text, sdkA, sdkB, fallback, configPath }
  await beforeStart?.(fixture)
  async function startSession() {
    const session = new LspSession({
      command: process.execPath,
      args: [path.join(projectRoot, "dist", "server.cjs"), "--stdio"],
      env: {
        ARKLINE_HARMONY_SDK_PATH: fallback.root,
        ARKTS_LSP_LOG_DIR: path.join(root, `logs-${sessions.length}`),
        ARKTS_INDEX_CACHE_DIR: path.join(root, `cache-${sessions.length}`),
      },
      rootUri: pathToFileURL(workspaceRoot).href,
      capabilities: { textDocument: { publishDiagnostics: { versionSupport: true } } },
    })
    sessions.push(session)
    await session.initialize({
      initializationOptions: initializationSdk || initializationSdkPath
        ? { sdk: { path: initializationSdkPath ?? fixture[initializationSdk].root } }
        : undefined,
    })
    session.openDocument({ uri, version: 1, text })
    return session
  }
  return { ...fixture, startSession, trackSession: (session) => sessions.push(session), session: await startSession(), query: (name) => ({
    textDocument: { uri }, position: positionAt(text, text.lastIndexOf(name) + 1),
  }) }
}

export async function writeSdk(parent, name, field) {
  const root = path.join(parent, name)
  const module = path.join(root, "ets", "api", "@ohos.projectApi.d.ts")
  const moduleText = `export declare class ProjectApi { ${field}: number }\n`
  const ambient = path.join(root, "ets", "component", "common.d.ts")
  const ambientText = `interface ProjectAmbient { ${field}: number }\n`
  await fs.mkdir(path.dirname(module), { recursive: true })
  await fs.mkdir(path.dirname(ambient), { recursive: true })
  await fs.mkdir(path.join(root, "toolchains"), { recursive: true })
  await fs.writeFile(module, moduleText)
  await fs.writeFile(ambient, ambientText)
  return { root, module, moduleText, ambient, ambientText }
}

export function positionAt(source, offset) {
  const prefix = source.slice(0, offset)
  return { line: prefix.split("\n").length - 1, character: offset - prefix.lastIndexOf("\n") - 1 }
}

export function rangeOf(source, token) {
  const start = source.indexOf(token)
  return { start: positionAt(source, start), end: positionAt(source, start + token.length) }
}

export function sdkProperty(sdkRoot) {
  return `sdk.dir=${sdkRoot.replaceAll("\\", "\\\\")}\n`
}
