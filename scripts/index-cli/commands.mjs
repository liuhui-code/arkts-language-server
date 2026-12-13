import { randomUUID, createHash } from "node:crypto"
import fs from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { IndexSession, fault } from "./session.mjs"
import { diagnoseLog } from "./diagnostics.mjs"

const repository = fileURLToPath(new URL("../../", import.meta.url))

export async function execute(command, input, options) {
  if (command === "diagnose-log") return diagnoseLog(input)
  const executable = path.resolve(options.sidecar ?? process.env.ARKTS_INDEX_SIDECAR_PATH
    ?? path.join(repository, "target", "release", process.platform === "win32" ? "arkts-index-sidecar.exe" : "arkts-index-sidecar"))
  const session = new IndexSession(executable, options.timeoutMs)
  let result, primaryError
  try {
    const initialized = await session.request("initialize", {
      workspaceRoot: path.resolve(input.workspaceRoot), cacheDirectory: path.resolve(input.cacheDirectory),
      capabilities: ["versioned-file-maintenance-v1"],
    })
    if (!initialized.capabilities?.includes("versioned-file-maintenance-v1")) {
      throw fault("incompatible", "Sidecar does not support versioned file maintenance")
    }
    if (command === "build" || input.reconcile) {
      const attemptId = randomUUID()
      const revision = { issuer: `cli-${randomUUID()}`, revision: 1 }
      // Register before sending: a tiny workspace can finish before its start ACK.
      const terminal = session.event(event => event.event === "maintenance/terminal" && event.attemptId === attemptId)
      terminal.catch(() => {})
      const start = await session.request("maintenance/start", {
        attemptId, input: revision, reason: "reconcile", force: input.force ?? false,
      })
      if (start.accepted !== true) throw fault("busy", "Index maintenance was not accepted")
      const completed = await terminal
      if (completed.outcome !== "qualified" || completed.currentInput !== true || !completed.qualification?.scanComplete) {
        throw fault(completed.error?.code ?? "unqualified", "Index reconciliation did not produce current complete qualification")
      }
      result = completed
    }
    if (command === "search" || command === "exports") {
      result = await session.request(command === "search" ? "search" : "exports/search", {
        query: input.query, limit: input.limit ?? 100,
        ...(command === "search" ? { excludedUris: input.excludedUris ?? [] } : {}),
      })
      if (!Array.isArray(result.items) || !Number.isSafeInteger(result.servedGeneration)) {
        throw fault("sidecar_protocol", "Malformed index search result")
      }
    } else if (command === "references") {
      result = await session.request("references/candidates", { declarationUri: input.declarationUri,
        declarationPosition: input.declarationPosition, limit: input.limit ?? 100 })
    } else if (command === "status" || command === "doctor") {
      result = {
        observationScope: "new-cli-session", workspaceIdentity: initialized.workspaceIdentity,
        index: await session.request("index/status"),
        maintenance: await session.request("maintenance/status"),
        readers: await session.request("index/reader-status"),
      }
      if (command === "doctor") {
        result.health = await session.request("health")
        result.executable = { path: executable,
          sha256: createHash("sha256").update(await fs.readFile(executable)).digest("hex") }
        result.nodeVersion = process.version
        result.ideSession = "not-observed"
      }
    }
  } catch (error) { primaryError = error; primaryError.evidence = session.diagnosticSnapshot() }
  try { await session.close() }
  catch (error) { if (!primaryError) { primaryError = error; primaryError.evidence = session.diagnosticSnapshot() } }
  if (primaryError) throw primaryError
  return result
}
