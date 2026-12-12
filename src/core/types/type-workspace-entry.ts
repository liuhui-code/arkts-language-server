import { committedInputsForRoot } from "../../project/committed-query-inputs.js"
import { assertPreparedSemanticScope, UNPROVEN_GLOBAL_INPUTS, SEMANTIC_GROUP_OWNER } from "./semantic-scope-preparation.js"
import { ArkUIResourceLanguageProvider } from "../arkui/resource-language-provider.js"
import type { LocalPackageResolver } from "../sdk/local-package-resolver.js"
import type { ProjectFileAccessPort, SemanticWorkspaceView } from "../workspace/document-store.js"
import type { HarmonyProjectModel } from "../../project/harmony-project-model.js"
import type { SemanticManagedContext } from "../../semantic/coordinator/semantic-coordinator.js"
import { ReferenceAnchorMemo } from "../../semantic/references/reference-anchor.js"
import type { TypeScriptLanguageServiceEngine } from "./typescript-language-service.js"
import { pathToFileURL } from "node:url"
import type { ReadinessTrace, ReadinessSourceVisitor } from "./typescript-semantic-readiness.js"
import type { SemanticReadinessReport } from "../../contracts/semantic-readiness.js"
import { semanticUnprepared } from "../../contracts/semantic-readiness.js"
import path from "node:path"
import type { SemanticCoordinator, SemanticMemoryLevel } from "../../semantic/coordinator/semantic-coordinator.js"
import { runWithSemanticLease } from "./semantic-query-lease.js"
import { assertCurrentWorkspaceSources } from "./typescript-workspace-source-fence.js"
import { SemanticInputUnavailableError } from "./typescript-query-inputs.js"
import { assertCurrentOperationScope, withOperationScope, fullOperationScope, OPERATION_SCOPE, type ScopedWorkspace } from "./operation-scope-execution.js"
import { WORKSPACE_MEMBERSHIP_PROOF } from "../workspace/semantic-workspace-view.js"
import { traceCompilerQuery } from "./compiler-query-timing.js"
import { assertPreparedSourceDeliveries } from "../../project/request-input-validation.js"

export interface WorkspaceEngineEntry extends SemanticManagedContext {
  engine: TypeScriptLanguageServiceEngine
  arkui: ArkUIResourceLanguageProvider
  project: HarmonyProjectModel
  resourceScope: string
  ownerId: string
  resetEpoch: number
  appliedContentRevision: number
  readonly resolutionGeneration: number
  lastAccess: number
  projectFiles: number
  openDocuments: number
  anchorMemo: ReferenceAnchorMemo
}

export type PreparedQueryCertification = boolean | "query-inputs" | "committed-query"

/** Existing-owner query intent is not a READY certificate or permission to ignore pressure. */
export function queryWorkspaceReadiness(coordinator: SemanticCoordinator<WorkspaceEngineEntry>,
  workspace: SemanticWorkspaceView, mode: boolean | "query", hooks: {
    readonly refreshPressure?: () => void
    readonly pressure: () => SemanticMemoryLevel
    readonly prepare: () => void
    readonly trace?: ReadinessTrace
    readonly sourceNamespace?: ReadinessSourceVisitor
  }): SemanticReadinessReport {
  const rootPath = path.resolve(workspace.rootPath)
  const rootUri = pathToFileURL(rootPath).href
  const allowed = () => !["level2", "level3"].includes(hooks.pressure())
  const unavailable = () => semanticUnprepared(rootUri, "resource-budget-exceeded")
  hooks.refreshPressure?.()
  if (!allowed()) return unavailable()
  const query = (prepared: boolean | "query-prepare") => {
    const entry = coordinator.peek(rootPath)
    if (!entry) return semanticUnprepared(rootUri)
    let result: SemanticReadinessReport
    let sourceVisited = false
    const sourceNamespace: ReadinessSourceVisitor | undefined = hooks.sourceNamespace && ((digest, report) => {
      sourceVisited = true
      return hooks.sourceNamespace!(digest, report)
    })
    try {
      result = runWithSemanticLease(coordinator, rootPath,
        current => current.engine.withRequestModuleResolution(() =>
          current.engine.semanticReadiness(workspace, prepared, hooks.trace, sourceNamespace)), false)
    } catch (error) {
      // Namespace construction and its final fence used to fail outside this
      // status catch. Keep that refusal terminal; do not turn it into a cache miss.
      if (sourceVisited || !(error instanceof SemanticInputUnavailableError)) throw error
      entry.engine.invalidateResidentReferences()
      return semanticUnprepared(rootUri, "inputs-changed-during-preparation")
    }
    hooks.refreshPressure?.()
    return coordinator.peek(rootPath) === entry && allowed() ? result : unavailable()
  }
  if (mode === "query") {
    if (!coordinator.peek(rootPath)?.engine.hasReadinessRefreshIntent()) return semanticUnprepared(rootUri)
    const current = query(false)
    if (current.semanticState === "ready" || !allowed()) return current
  }
  if (mode !== false) hooks.prepare()
  return query(mode === "query" ? "query-prepare" : mode)
}

/** Certification remains inside the caller's query lease and response interval. */
export function runPreparedSemanticQuery<Result>(entry: WorkspaceEngineEntry,
  workspace: SemanticWorkspaceView, run: (entry: WorkspaceEngineEntry) => Result,
  certifyReadiness: PreparedQueryCertification, trace?: ReadinessTrace, checkpoint: () => void = () => {}, access?: ProjectFileAccessPort,
  allowFullScopeFallback = true, semanticWork = certifyReadiness !== false): Result {
  const execute = (view: SemanticWorkspaceView): Result => withOperationScope(view, () => {
    const qualification = view as SemanticWorkspaceView & { [UNPROVEN_GLOBAL_INPUTS]?: boolean; [SEMANTIC_GROUP_OWNER]?: string }
    const proof = (view as ScopedWorkspace)[OPERATION_SCOPE], group = qualification[SEMANTIC_GROUP_OWNER]
    // Complete discovery is not a full compiler scope: explicit current-root
    // models retain their existing incremental semantics without a group owner.
    const current = !proof && !group && view.semanticRootPaths !== undefined
    if (certifyReadiness && qualification[UNPROVEN_GLOBAL_INPUTS]) throw new SemanticInputUnavailableError()
    if (semanticWork) assertPreparedSemanticScope(() => entry.engine.coversPreparedScope(view.state.path, proof?.projected === true || current), group ? "group" : current ? "current" : entry.engine.requiresCompleteScope() ? "original" : "current", entry.engine, proof?.projected ? group : current ? "current" : undefined, () => { assertPreparedInputFence(entry, view, checkpoint, access); assertPreparedSourceDeliveries() })
    const result = run(entry)
    // The original committed Store receipt and the fences below authorize this reply.
    // Known changes and a restored global session still require their own certification.
    if (certifyReadiness && (certifyReadiness !== "committed-query" || !committedInputsForRoot(view.rootPath) || entry.engine.hasReadinessRefreshIntent(true, true))) certifyPreparedQuery(entry, view, trace, certifyReadiness === "query-inputs" ? certifyReadiness : "query")
    assertPreparedInputFence(entry, view, checkpoint, access, result)
    return result
  })
  return entry.engine.withRequestModuleResolution(() => {
    try { return execute(workspace) }
    catch (error) {
      const full = fullOperationScope(workspace, error)
      if (!full || !allowFullScopeFallback) throw error
      assertCurrentOperationScope(workspace, entry.engine.projectSyntaxProfile().options)
      entry.engine.assertCurrentInputs(checkpoint)
      entry.engine.prepare(full)
      return execute(full)
    }
  })
}

/** A typed miss is a continuation of the original request, not an input reset. */
function assertPreparedInputFence(entry: WorkspaceEngineEntry, view: SemanticWorkspaceView,
  checkpoint: () => void, access?: ProjectFileAccessPort, result?: unknown): void {
  assertCurrentWorkspaceSources(view, checkpoint, access)
  entry.engine.assertResultInputs(result, checkpoint)
  assertCurrentOperationScope(view, entry.engine.projectSyntaxProfile().options)
  if (view[WORKSPACE_MEMBERSHIP_PROOF]?.() === false) throw new SemanticInputUnavailableError()
}

/** Observe the actual build before later certification can clear compiler events. */
export function prepareCompilerQueries(engine: TypeScriptLanguageServiceEngine, target: string, trace?: ReadinessTrace): void {
  const { result, timing } = traceCompilerQuery(() => engine.measureCompilerReadiness(), true)
  if (!result.compilerAvailable || !engine.coversPreparedScope(target)) throw new SemanticInputUnavailableError()
  try { trace?.("semantic.preparation.compiler.complete", { ...timing!, createProgramMs: result.createProgramMs,
    createProgramEvents: result.createProgramEvents, otherDefinitionMs: Math.max(0, (timing?.durationMs ?? 0) - result.createProgramMs), target }) }
  catch { /* Optional attribution cannot alter preparation. */ }
}

/** Includes readiness input construction, afterQuery and final current-proof admission. */
function certifyPreparedQuery(entry: WorkspaceEngineEntry, workspace: SemanticWorkspaceView, trace?: ReadinessTrace,
  mode: "query" | "query-inputs" = "query"): void {
  if (process.env.ARKTS_SEMANTIC_QUEUE_TRACE !== "1" || !trace) {
    assertCertifiedInputs(entry.engine.semanticReadiness(workspace, mode, trace))
    return
  }
  const startedMonotonicMs = performance.now()
  let outcome = "error"
  let queryScopeReport: SemanticReadinessReport | undefined
  const record: ReadinessTrace = (event, fields) => {
    try { trace(event, fields) } catch { /* Unavailable observation cannot alter the real query. */ }
  }
  try {
    queryScopeReport = entry.engine.semanticReadiness(workspace, mode, record)
    assertCertifiedInputs(queryScopeReport)
    outcome = "complete"
  } finally {
    const finishedMonotonicMs = performance.now()
    record("semantic.readiness.query.certification.complete", {
      rootUri: pathToFileURL(workspace.rootPath).href, uri: pathToFileURL(workspace.state.path).href,
      documentVersion: workspace.state.documentVersion, contentRevision: workspace.contentRevision,
      typeGeneration: workspace.state.typeGeneration, outcome, readinessPurpose: mode,
      queryScopeSemanticState: queryScopeReport?.semanticState,
      queryScopeMembershipRevision: queryScopeReport?.inputIdentity?.membershipRevision,
      queryScopeProjectSources: queryScopeReport?.coverage?.projectSources,
      startedMonotonicMs, finishedMonotonicMs,
      certificationDurationMs: finishedMonotonicMs - startedMonotonicMs,
    })
  }
}

function assertCertifiedInputs(report: SemanticReadinessReport): void {
  if (report.unavailableReasons.some(reason => reason === "current-program-inputs-unproven"
    || reason === "inputs-changed-during-preparation")) throw new SemanticInputUnavailableError()
}

/** Updates provider ownership and resource scope after the existing engine prepare. */
export function updateWorkspaceEngineEntry(entry: WorkspaceEngineEntry,
  workspace: SemanticWorkspaceView, lastAccess: number) {
  const rootPath = workspace.rootPath
  entry.ownerId = workspace.canonicalRootId ?? rootPath
  entry.resetEpoch = workspace.typeEngineResetEpoch ?? 0
  entry.appliedContentRevision = workspace.contentRevision ?? 0
  entry.lastAccess = lastAccess
  entry.projectFiles = workspace.projectMembership?.paths.length ?? workspace.documents.length
  entry.openDocuments = workspace.documents.filter(document => document.overlay).length
  const scope = entry.project.scopeFor(workspace.state.path)
  const resourceScope = JSON.stringify([scope.moduleRoot ?? rootPath, scope.resourceRoots])
  if (resourceScope !== entry.resourceScope) {
    entry.arkui.dispose()
    entry.arkui = new ArkUIResourceLanguageProvider(scope.moduleRoot ?? rootPath, {
      ...(scope.status === "unconfigured" ? {} : { resourceRoots: scope.resourceRoots }),
    })
    entry.resourceScope = resourceScope
  }
  return scope
}

/** Creates one coordinator-owned entry with the existing provider lifecycle. */
export function createWorkspaceEngineEntry(rootPath: string, engine: TypeScriptLanguageServiceEngine,
  packageResolver: Pick<LocalPackageResolver, "projectFor" | "generation">): WorkspaceEngineEntry {
  return {
    engine,
    arkui: new ArkUIResourceLanguageProvider(rootPath),
    project: packageResolver.projectFor(rootPath),
    resourceScope: "",
    ownerId: rootPath,
    resetEpoch: -1,
    appliedContentRevision: -1,
    resolutionGeneration: packageResolver.generation,
    lastAccess: 0,
    projectFiles: 0,
    openDocuments: 0,
    anchorMemo: new ReferenceAnchorMemo(),
    trim() {
      this.engine.trim()
      this.anchorMemo.clear()
    },
    dispose() {
      this.engine.dispose()
      this.arkui.dispose()
    },
    stats() {
      return { projectFiles: this.projectFiles, openDocuments: this.openDocuments }
    },
  }
}
