import fs from "node:fs"
import path from "node:path"
import { parentPort, workerData } from "node:worker_threads"

import type { SemanticDocumentPosition } from "../../core/protocol.js"
import { LocalPackageResolver } from "../../core/sdk/local-package-resolver.js"
import { TypeScriptLanguageServiceEngine } from "../../core/types/typescript-language-service.js"
import { SemanticInputUnavailableError } from "../../core/types/typescript-query-inputs.js"
import {
  MAX_DISK_SNAPSHOT_BYTES,
  type ProjectFileAccessPort,
  type SemanticWorkspaceView,
} from "../../core/workspace/document-store.js"
import type { ReferenceSdkAmbientProfile } from "./reference-runtime.js"
import { enableVerifierSdkRetention } from "../backends/ohos-typescript/registry-pool.js"
import { constructorModuleExclusions } from "./reference-constructor-scope.js"
import type { ReferenceVerifierTicket } from "./reference-verifier-ticket.js"

interface ReferenceVerifierWorkerData {
  readonly persistent?: boolean
  readonly verifierJob?: ReferenceVerifierTicket
  readonly operation: "references" | "definition"
  readonly workspace: SemanticWorkspaceView
  readonly position: SemanticDocumentPosition
  readonly includeDeclaration?: boolean
  readonly projectConfiguration?: unknown
  readonly sdkConfiguration?: unknown
  readonly sdkAmbientProfile?: ReferenceSdkAmbientProfile
  readonly trace?: boolean
  readonly tolerateUnadmittedProjectDependencies?: boolean
  readonly constructorScope?: boolean
}

const port = parentPort
if (!port) throw new Error("Reference verifier requires a parent port")
if (workerData.persistent) enableVerifierSdkRetention()
if (workerData.persistent) port.on("message", (input: ReferenceVerifierWorkerData) => {
  // Private observations read this same workerData object at each actual job boundary.
  Object.assign(workerData, input)
  runJob(input)
})
runJob(workerData as ReferenceVerifierWorkerData)

function runJob(data: ReferenceVerifierWorkerData): void {
  // Trace-only protocol marker after module loading, before semantic preparation.
  if (data.trace) port!.postMessage({ phase: "runtime-ready", verifierJob: data.verifierJob })
  applyTestDelay()
  const packageResolver = new LocalPackageResolver()
  packageResolver.enableConfigurationWitness()
  packageResolver.configureProject(data.projectConfiguration)
  const projectAccess = data.workspace.projectFileIdentities
    ? snapshotProjectFileAccess(data.workspace)
    : undefined
  const projectFileAccess = projectAccess?.port
  const engine = new TypeScriptLanguageServiceEngine(data.workspace.rootPath, {
    packageResolver,
    projectFileAccess,
    sdkConfiguration: data.sdkConfiguration,
    sdkAmbientProfile: data.sdkAmbientProfile,
    tolerateUnadmittedProjectDependencies: data.tolerateUnadmittedProjectDependencies,
  })

  let response: unknown
  let referenceResult: ReturnType<TypeScriptLanguageServiceEngine["references"]> | undefined
  try {
    response = engine.withRequestModuleResolution(() => {
      const prepareStarted = performance.now()
      engine.prepare(data.workspace)
      const prepareHostMs = performance.now() - prepareStarted
      const programStarted = performance.now()
      const compilerTimings = data.trace ? engine.measureCompilerReadiness() : undefined
      const prepared = {
        stats: engine.programFileStats(),
        memory: process.memoryUsage(),
      }
      const programReadyMs = performance.now() - programStarted
      if (data.operation === "definition") {
        const queryStarted = performance.now()
        const definitions = engine.define(data.position)
        const queryMs = performance.now() - queryStarted
        return {
          ok: true,
          definitions,
          timings: { prepareHostMs, programReadyMs, queryMs, ...compilerTimings },
          prepared,
          stats: engine.programFileStats(),
          memory: process.memoryUsage(),
        }
      } else {
        const queryStarted = performance.now()
        const expected = data.position.expectedReferenceAnchor
        const definitions = expected ? engine.define(data.position) : undefined
        const anchorVerified = expected ? definitions?.length === 1
          && path.resolve(definitions[0].path) === path.resolve(expected.path)
          && definitions[0].range.startLine === expected.line
          && definitions[0].range.startColumn === expected.column : undefined
        const result = anchorVerified === false
          ? { status: "incomplete" as const, reason: "source-unavailable" as const }
          : engine.references(data.position, data.includeDeclaration === true,
              data.tolerateUnadmittedProjectDependencies !== true)
        referenceResult = result
        if (data.constructorScope && result.status === "complete") {
          const exclusions = constructorModuleExclusions(data.workspace, data.position.path, result, projectFileAccess)
          if (exclusions) result.constructorExcludedSources = exclusions
        }
        const queryMs = performance.now() - queryStarted
        return {
          ok: true,
          result,
          anchorVerified,
          timings: { prepareHostMs, programReadyMs, queryMs, ...compilerTimings },
          unavailableProjectPaths: projectAccess?.unavailablePaths,
          prepared,
          stats: engine.programFileStats(),
          memory: process.memoryUsage(),
        }
      }
    })
    if (referenceResult) engine.assertResultInputs(referenceResult)
    else engine.assertCurrentInputs()
  } catch (error) {
    response = {
      ok: false,
      inputUnavailable: error instanceof SemanticInputUnavailableError,
      message: error instanceof Error ? error.message : String(error),
    }
  }
  try {
    // The parent may terminate immediately on receipt. Finish native ownership
    // release before publishing either a result or failure, never after it.
    engine.dispose()
    port!.postMessage({ ...response as Record<string, unknown>, verifierJob: data.verifierJob })
  } finally {
    if (!workerData.persistent) port!.close()
  }

}

function snapshotProjectFileAccess(workspace: SemanticWorkspaceView): {
  readonly port: ProjectFileAccessPort
  readonly unavailablePaths: readonly string[]
} {
  const membership = workspace.projectMembership
  if (!membership || membership.status !== "complete") {
    throw new Error("Reference verifier requires complete project membership")
  }
  const rootId = workspace.canonicalRootId
  const revision = membership.revision
  const identities = new Map(workspace.projectFileIdentities)
  const membershipPaths = new Set(membership.paths.map(filePath => path.resolve(filePath)))
  const unavailablePaths: string[] = []
  const unavailable = new Set<string>()
  const recordUnavailable = (filePath: string) => {
    const resolvedPath = path.resolve(filePath)
    if (identities.has(resolvedPath) || !membershipPaths.has(resolvedPath)
      || unavailable.has(resolvedPath) || unavailablePaths.length >= 16) return
    unavailable.add(resolvedPath)
    unavailablePaths.push(resolvedPath)
  }
  const access: ProjectFileAccessPort = {
    tokenFor(canonicalRootId, catalogRevision, filePath) {
      if (canonicalRootId !== rootId || catalogRevision !== revision) return undefined
      recordUnavailable(filePath)
      return identities.get(path.resolve(filePath))
    },
    read(canonicalRootId, catalogRevision, filePath, token) {
      const resolvedPath = path.resolve(filePath)
      if (canonicalRootId !== rootId || catalogRevision !== revision) return null
      if (identities.get(resolvedPath) !== token) {
        recordUnavailable(resolvedPath)
        return null
      }
      return readAdmittedSource(rootId, resolvedPath, token)
    },
  }
  return { port: access, unavailablePaths }
}

function readAdmittedSource(rootId: string, filePath: string, token: string): string | null {
  let descriptor: number | undefined
  try {
    if (!fs.lstatSync(filePath).isFile()) return null
    const physicalPath = fs.realpathSync.native(filePath)
    const relative = path.relative(rootId, physicalPath)
    if (!relative || relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
      return null
    }
    descriptor = fs.openSync(filePath, fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK ?? 0))
    const before = fs.fstatSync(descriptor)
    if (
      !before.isFile()
      || before.size > MAX_DISK_SNAPSHOT_BYTES
      || sourceStatIdentity(before) !== token
    ) return null
    const bytes = Buffer.allocUnsafe(before.size + 1)
    let offset = 0
    while (offset < bytes.length) {
      const count = fs.readSync(descriptor, bytes, offset, bytes.length - offset, null)
      if (count === 0) break
      offset += count
    }
    const after = fs.fstatSync(descriptor)
    if (offset !== before.size || sourceStatIdentity(after) !== token) return null
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })
      .decode(bytes.subarray(0, offset))
  } catch {
    return null
  } finally {
    if (descriptor !== undefined) {
      try { fs.closeSync(descriptor) } catch { /* best effort */ }
    }
  }
}

function sourceStatIdentity(stat: fs.Stats): string {
  return [stat.dev, stat.ino, stat.size, stat.mtimeMs, stat.ctimeMs].join(":")
}

function applyTestDelay(): void {
  const delayMs = Number.parseInt(
    process.env.ARKTS_TEST_REFERENCE_VERIFIER_DELAY_MS ?? "0",
    10,
  )
  if (!Number.isSafeInteger(delayMs) || delayMs <= 0 || delayMs > 10_000) return
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, delayMs)
}
