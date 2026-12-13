import { tryRetainedLexicalReference } from "./retained-lexical-reference.js"
import { referencePressureAdmission } from "../../semantic/references/reference-pressure-admission.js"
import path from "node:path"
import { hasSourceConfigurationFailure } from "../../project/semantic-unit-qualification.js"
import { trimPreparedCompletion } from "./semantic-scope-preparation.js"
import { preparedOriginalWorkspace } from "./prepared-original-owner.js"
import type { SemanticDefinitionCandidate, SemanticDocumentPosition } from "../protocol.js"
import { SemanticGroups, requireSemanticPreparationGroup } from "./semantic-groups.js"
import { hasOperationScope } from "./operation-scope-execution.js"
import { prepareInitialSemanticContexts } from "./initial-semantic-contexts.js"
import { createTypeScriptEngine } from "./type-engine-factory.js"
import { LocalPackageResolver } from "../sdk/local-package-resolver.js"
import type { ProjectFileAccessPort, SemanticWorkspaceView } from "../workspace/document-store.js"
import { arbitrateCompletionLists } from "./completion-arbitrator.js"
import { mergeDefinitions, mergeDiagnostics } from "./type-result-merge.js"
import { withProjectFileIdentities } from "./type-project-file-identities.js"
import { retainedReferenceOwnerAllowed, withResidentReferenceContext, queryRetainedReferenceContext, completeReferenceScope } from "./resident-context-lease.js"
import { queryResidentReferences, guardResidentReferenceResult } from "./resident-reference-query.js"
import { canonicalTypeEngineOwner, typeContextResetReason } from "./type-context-reset.js"
import { SemanticInputUnavailableError } from "./typescript-query-inputs.js"
import { traceCompilerQuery, traceImplementationQuery, traceReferenceQuery, traceSemanticQuery } from "./compiler-query-timing.js"
import { runWithSemanticLease } from "./semantic-query-lease.js"
import { createWorkspaceEngineEntry, updateWorkspaceEngineEntry, runPreparedSemanticQuery, queryWorkspaceReadiness, prepareCompilerQueries, type WorkspaceEngineEntry, type PreparedQueryCertification } from "./type-workspace-entry.js"
import {
  TypeScriptLanguageServiceEngine,
  type TypeScriptLanguageServiceEngineOptions,
  type TypeScriptSdkAmbientProfile,
} from "./typescript-language-service.js"
import {
  SemanticCoordinator,
  type SemanticMemoryLevel,
} from "../../semantic/coordinator/semantic-coordinator.js"
import { ReferenceSearchExecutor } from "../../semantic/references/reference-search-executor.js"
import type { ReferenceSearchRuntimeConfig } from "../../semantic/references/reference-runtime.js"
import { applyReferenceContextRetention, referenceCheckpoint } from "../../semantic/references/reference-context-retention.js"
import { ReferenceVerifierClient } from "../../semantic/references/reference-verifier-client.js"
import { referenceWorkerOptions, verifyReferenceBatchInWorker, type ReferenceBatchWorkerOptions } from "../../semantic/references/reference-batch-worker.js"
import { resolveReferenceAnchorFallback } from "../../semantic/references/reference-anchor.js"
import { isConstructorModuleCurrent } from "../../semantic/references/reference-constructor-scope.js"
import type { TransientSemanticWorkerObserver } from "../../semantic/transient-worker-lifecycle.js"
import { SourceResetAdmissions } from "./source-reset-admission.js"
import { admitContextResolution, prepareContextEntry } from "./prepare-context-entry.js"
export type {
  SemanticTypeStatus,
  SemanticTypeEngineState,
  SemanticCodeFixCandidate,
  SemanticResolvedCodeFix,
  SemanticGlobalQueryFailureReason,
  SemanticReferenceQueryResult,
  SemanticPrepareRenameQueryResult,
  SemanticRenameQueryResult,
  SemanticSignatureHelpTriggerReason,
  SemanticCompletionTraceContext,
  SemanticTypeQueryContext,
} from "./type-engine-contract.js"
import type {
  SemanticTypeEngineState,
  SemanticReferenceQueryResult,
  SemanticTypeQueryContext,
} from "./type-engine-contract.js"

export class SemanticTypeEngineRegistry {
  private readonly coordinator: SemanticCoordinator<WorkspaceEngineEntry>
  private readonly referenceSearch: ReferenceSearchExecutor | undefined
  private readonly sourceResets = new SourceResetAdmissions()
  private readonly referenceVerifier = new ReferenceVerifierClient()
  private readonly groups: SemanticGroups
  private accessClock = 0
  private sdkConfiguration: unknown
  private projectConfiguration: unknown
  private memoryLevel: SemanticMemoryLevel = "level0"
  private referencePressureEpoch = 0
  prepareReferenceAnchor(
    workspace: SemanticWorkspaceView,
    position: SemanticDocumentPosition,
  ): () => Promise<readonly SemanticDefinitionCandidate[]> {
    const resident = this.withResidentReferenceContext(workspace, engine => (
      engine.residentDefinition(workspace, position)
    ))
    if (resident?.length === 1) {
      this.referenceTrace("references.anchor.complete", {
        verifierIsolation: "resident-program", definitions: 1,
        anchorWorkerStarts: 0, anchorProgramBuilds: 0,
      })
      return () => Promise.resolve(resident)
    }
    if (retainedReferenceOwnerAllowed(this.options, this.memoryLevel)
      && this.coordinator.peek(path.resolve(workspace.rootPath))?.engine.hasPreparedCompilerState()) {
      const result = this.prepare(workspace).define(position, true)
      return () => Promise.resolve(result)
    }
    return () => resolveReferenceAnchorFallback(workspace, position, () => this.referenceWorkerOptions(), {
      fileAccess: this.projectFileAccess, trace: this.options.onReferenceTrace,
      memo: () => this.canReuseAnchor() ? this.coordinator.peek(path.resolve(workspace.rootPath))?.anchorMemo : undefined,
      pressure: this.options.references?.l01PressureAdmission ? () => {
        referenceCheckpoint(this.options.hostCancellationToken)?.()
        this.options.refreshMemoryPressure?.()
        return this.memoryLevel
      } : undefined,
      pressureTrace: (event, fields) => this.referenceTrace(event, fields),
    })
  }
  private referenceWorkerOptions(): ReferenceBatchWorkerOptions {
    return referenceWorkerOptions(this.referenceVerifier, this.projectConfiguration, this.sdkConfiguration, this.options)
  }
  constructor(
    private readonly packageResolver = new LocalPackageResolver(),
    private readonly onSdkSelected?: TypeScriptLanguageServiceEngineOptions["onSdkSelected"],
    private readonly projectFileAccess?: ProjectFileAccessPort,
    private readonly options: {
      maxResidentContexts?: number | null
      hostCancellationToken?: TypeScriptLanguageServiceEngineOptions["hostCancellationToken"]
      references?: ReferenceSearchRuntimeConfig
      refreshMemoryPressure?: () => void
      readMemoryPressure?: () => SemanticMemoryLevel
      onTransientWorker?: TransientSemanticWorkerObserver
      interactiveSdkAmbientProfile?: TypeScriptSdkAmbientProfile
      onReferenceTrace?: (
        event: string,
        fields: Readonly<Record<string, string | number | boolean | null | undefined>>,
      ) => void
    } = {},
  ) {
    this.groups = new SemanticGroups(this.packageResolver, this.projectFileAccess)
    this.packageResolver.enableConfigurationWitness()
    this.coordinator = new SemanticCoordinator({
      maxResidentContexts: options.maxResidentContexts,
      costAwareEviction: false,
      isScanContext: id => this.groups.isScan(id),
      readMemoryPressure: options.readMemoryPressure,
      createContext: rootPath => this.createContext(rootPath),
      onLifecycle: options.references?.trace ? (event, fields) => this.referenceTrace(
        `semantic.context.${event}`, { ...fields, monotonicNs: process.hrtime.bigint().toString() },
      ) : undefined,
    })
    if (options.references && (options.references.strategy !== "legacy" || options.references.l01PressureAdmission)) {
      this.referenceSearch = new ReferenceSearchExecutor({
        batchRootLimit: options.references.batchRootLimit,
        dependencyProfile: options.references.dependencyProfile,
        verifyBatch: (workspace, position, includeDeclaration, dependencyProfile) => (
          verifyReferenceBatchInWorker(workspace, position, includeDeclaration, {
            ...this.referenceWorkerOptions(),
            tolerateUnadmittedProjectDependencies: dependencyProfile === "identity",
            constructorScope: options.references?.constructorScope,
          })
        ),
        disposeResidentContext: rootPath => applyReferenceContextRetention(
          options.references!.contextRetentionProfile,
          this.coordinator,
          rootPath,
          options.onReferenceTrace,
        ),
        validateConstructorExclusion: (workspace, exclusion) => isConstructorModuleCurrent(
          workspace, exclusion, this.projectFileAccess,
        ),
        checkpoint: referenceCheckpoint(options.hostCancellationToken),
        trace: options.references.trace ? options.onReferenceTrace : undefined,
      })
    }
  }
  configureSdk(selection: unknown): void {
    this.sourceResets.clear()
    this.referenceVerifier.dispose()
    this.groups.clear()
    this.sdkConfiguration = selection
    this.coordinator.dispose("sdk-configuration")
  }

  configureProject(selection: unknown): void {
    this.sourceResets.clear()
    this.referenceVerifier.dispose()
    this.groups.clear()
    this.coordinator.dispose("project-configuration")
    this.projectConfiguration = selection
  }
  private canReuseAnchor(): boolean {
    return this.options.references?.anchorReuse === true
      && (this.options.interactiveSdkAmbientProfile ?? "full") === this.options.references.sdkAmbientProfile
  }
  hasSemanticGroups(rootPath: string | undefined): boolean { return rootPath !== undefined && this.groups.available({ rootPath }) }
  hasOperationScopes(root: string | undefined, source?: string, requireSourceOwner = false): boolean { return root !== undefined && this.groups.hasOperationScopes(canonicalTypeEngineOwner(root), source, requireSourceOwner) }
  prepareInteractive(workspace: SemanticWorkspaceView,
    membership: () => NonNullable<SemanticWorkspaceView["projectMembership"]>, interactive = true, requireGroup = false): SemanticTypeQueryContext {
    const original = !requireGroup && !workspace.documents.some(document => document.overlay)
      && preparedOriginalWorkspace(workspace, this.coordinator, this.packageResolver, this.projectFileAccess, membership)
    if (original) return this.prepare(original, undefined, interactive)
    const selected = this.groups.available(workspace) ? this.groups.select(workspace, membership()) : undefined
    const group = requireGroup ? requireSemanticPreparationGroup(selected) : selected
    return group && (interactive || requireGroup || this.coordinator.peek(group.id))
      ? this.prepare(group.workspace, group.id, interactive) : this.prepare(group && hasOperationScope(group.workspace) ? group.workspace : workspace, undefined, interactive)
  }
  prepareInitialGroups(workspace: SemanticWorkspaceView): void {
    prepareInitialSemanticContexts(workspace, this.groups, this.options.maxResidentContexts ?? Number.POSITIVE_INFINITY,
      this.coordinator, (view, id) => { this.prepare(view, id) }, id => this.sourceResets.allowsConfigurationReload(this.coordinator.peek(id)))
  }
  prepare(workspace: SemanticWorkspaceView, contextId = this.groups.root(workspace), promoteRecency = true): SemanticTypeQueryContext {
    workspace = this.groups.decorate(workspace, contextId)
    const rootPath = contextId
    const prepared = prepareContextEntry(workspace, contextId, promoteRecency, {
      resolver: this.packageResolver, coordinator: this.coordinator, admissions: this.sourceResets, access: this.projectFileAccess,
      reuse: this.options.references?.residentFastPath === true || this.options.references?.sessionReuse === "experimental",
      checkpoint: referenceCheckpoint(this.options.hostCancellationToken) ?? (() => {}),
      trace: this.options.references?.trace ? (event, fields) => this.referenceTrace(event, fields) : undefined,
    })
    workspace = prepared.workspace
    const { lease, entry, state } = prepared
    const scope = updateWorkspaceEngineEntry(entry, workspace, ++this.accessClock)
    const sourceContent = workspace.documents.find(document => document.path === workspace.state.path)?.content
    lease.release()
    const withLease = <Result>(run: (current: WorkspaceEngineEntry) => Result, semanticWork = true, certifyReadiness: PreparedQueryCertification = semanticWork, allowFullScopeFallback = true): Result => (
      runWithSemanticLease(this.coordinator, rootPath, current => runPreparedSemanticQuery(current, workspace, run, certifyReadiness,
        this.options.references?.trace || process.env.ARKTS_SEMANTIC_QUEUE_TRACE === "1" ? this.options.onReferenceTrace : undefined, referenceCheckpoint(this.options.hostCancellationToken), this.projectFileAccess, allowFullScopeFallback, semanticWork), semanticWork && this.options.references?.l01RearmTrim === true,
        semanticWork && this.options.references?.l03CostAwareEviction === true, promoteRecency, current => ({ owner: current.engine, target: workspace.state.path, root: workspace.rootPath }))
    )
    const traced = <Result extends { readonly status: string }>(current: WorkspaceEngineEntry, kind: string, query: () => Result): Result =>
      traceSemanticQuery(kind, query, () => current.engine.programFileStats(), this.options.references?.trace ? this.options.onReferenceTrace : undefined)
    return { isLibrarySource: entry.engine.projectSyntaxProfile().isLibrarySource,
      prepareForQueries: () => withLease(current => prepareCompilerQueries(current.engine, workspace.state.path, this.options.references?.trace ? this.options.onReferenceTrace : undefined), true, "query-inputs"),
      state, operationScoped: hasOperationScope(workspace), completionRootSnapshot: prefix => this.groups.completionRoots(workspace, prefix),
      complete: (position, traceContext) => withLease((current) => {
        const arkui = sourceContent && scope.status !== "unavailable"
          ? current.arkui.complete(position, sourceContent)
          : { items: [], isIncomplete: scope.status === "unavailable" }
        const typescript = current.engine.complete(position)
        const completion = arbitrateCompletionLists(arkui, typescript)
        if (this.options.references?.trace) {
          const memory = process.memoryUsage()
          this.options.onReferenceTrace?.("completion.program.complete", {
            ...traceContext,
            ...current.engine.programFileStats(),
            completions: completion.items.length,
            incomplete: completion.isIncomplete,
            preResolvedCompletions: completion.items.filter((item) => item.preResolved).length,
            rss: memory.rss,
            heapUsed: memory.heapUsed,
          })
        }
        return completion
      }, true, "query-inputs"),
      trimCompletion: (traceContext) => withLease((current) => {
        trimPreparedCompletion(current.engine)
        if (this.options.references?.trace) {
          const memory = process.memoryUsage()
          this.options.onReferenceTrace?.("completion.batch.trim", {
            ...traceContext,
            rss: memory.rss,
            heapUsed: memory.heapUsed,
          })
        }
      }, false),
      resolveCompletion: (position, item) => item.data?.provider === "arkui-resource"
        ? item
        : withLease((current) => {
            const completion = current.engine.resolveCompletion(position, item)
            if (this.options.references?.trace) {
              const memory = process.memoryUsage()
              this.options.onReferenceTrace?.("completion.resolve.program.complete", {
                ...current.engine.programFileStats(),
                rss: memory.rss,
                heapUsed: memory.heapUsed,
              })
            }
            return completion
      }, true, "query-inputs"),
      define: (position, requireCurrentProgram) => withLease(current => {
        const { result: definitions, timing } = traceCompilerQuery(
          () => current.engine.define(position, requireCurrentProgram ? workspace : undefined), this.options.references?.trace === true)
        if (timing) this.referenceTrace("semantic.definition.complete", {
          ...timing, ...current.engine.programFileStats(),
        })
        if (this.canReuseAnchor()) current.anchorMemo.capture(workspace, position, definitions)
        return mergeDefinitions(sourceContent && scope.status !== "unavailable"
          ? current.arkui.define(position, sourceContent) : [], definitions)
      }, true, "committed-query"),
      typeDefinitions: (position) => withLease(current => current.engine.typeDefinitions(position), true, "committed-query"),
      implementations: (position) => withLease(current => traceImplementationQuery(
        () => current.engine.implementations(position), () => current.engine.programFileStats(),
        this.options.references?.trace ? this.options.onReferenceTrace : undefined)),
      references: (position, includeDeclaration, requireResidentProof, acceptQueryCoverage) => guardResidentReferenceResult(run => run(), started => withLease(current => traceReferenceQuery(
        () => {
          current.engine.assertCurrentInputs(); started(); const result = current.engine.references(position, includeDeclaration, true, requireResidentProof, acceptQueryCoverage)
          current.engine.assertCurrentInputs()
          return result
        }, () => current.engine.programFileStats(),
        this.options.references?.trace ? this.options.onReferenceTrace : undefined), true, true, !acceptQueryCoverage)),
      prepareRename: (position) => withLease(current => traced(current, "prepareRename", () => current.engine.prepareRename(position))),
      usages: (position) => withLease(current => current.engine.usages(position)),
      diagnostics: (position) => withLease((current) => {
        const diagnostics = mergeDiagnostics(
          hasSourceConfigurationFailure(scope) ? [] : current.engine.diagnostics(position),
          scope.status === "unavailable"
            ? [{
                source: "language", severity: "error", code: "arkts.project.configuration",
                path: position.path,
                range: { startLine: 1, startColumn: 1, endLine: 1, endColumn: 1 },
                message: `Project configuration is unavailable: ${scope.reason ?? "unknown"}. Check build-profile.json5 and the product/target selection.`,
              }]
            : sourceContent ? current.arkui.diagnostics(position, sourceContent) : [],
        )
        if (this.options.references?.trace) {
          const memory = process.memoryUsage()
          this.options.onReferenceTrace?.("diagnostics.program.complete", {
            ...(!hasSourceConfigurationFailure(scope) ? current.engine.programFileStats() : {}), diagnostics: diagnostics.length,
            documentVersion: position.documentVersion, memoryLevel: this.memoryLevel,
            rss: memory.rss,
            heapUsed: memory.heapUsed,
          })
        }
        return diagnostics
      }, !hasSourceConfigurationFailure(scope), false),
      codeActions: (position, range) => withLease(current => current.engine.codeActions(position, range)),
      resolveCodeAction: (position, range, fingerprint) => (
        withLease(current => current.engine.resolveCodeAction(position, range, fingerprint))
      ),
      documentHighlights: (position) => withLease(current => current.engine.documentHighlights(position)),
      inlayHints: (position, range) => withLease(current => current.engine.inlayHints(position, range)),
      prepareCallHierarchy: (position) => withLease(current => traced(current, "prepareCallHierarchy", () => current.engine.prepareCallHierarchy(position))),
      outgoingCalls: (position, item) => withLease(current => traced(current, "outgoingCalls", () => current.engine.outgoingCalls(position, item))),
      incomingCalls: (position, item) => withLease(current => traced(current, "incomingCalls", () => current.engine.incomingCalls(position, item))),
      documentSymbols: (position) => withLease(current => current.engine.documentSymbols(position)),
      hover: (position) => withLease(current => current.engine.hover(position), true, "committed-query"),
      rename: (position, newName) => withLease(current => traced(current, "rename", () => current.engine.rename(position, newName))),
      signatureHelp: (position, triggerReason) => (
        withLease(current => current.engine.signatureHelp(position, triggerReason))
      ),
    }
  }

  lexicalReferences(workspace: SemanticWorkspaceView, position: SemanticDocumentPosition, includeDeclaration: boolean) {
    if (!retainedReferenceOwnerAllowed(this.options, this.memoryLevel)
      || this.sourceResets.hasPending(path.resolve(workspace.rootPath))) return undefined
    return tryRetainedLexicalReference(workspace, position, includeDeclaration, this.groups,
      (view, id) => this.prepare(view, id), referenceCheckpoint(this.options.hostCancellationToken),
      (event, fields) => this.referenceTrace(event, fields))
  }

  residentReferences(workspace: SemanticWorkspaceView, position: SemanticDocumentPosition,
    includeDeclaration: boolean): SemanticReferenceQueryResult | undefined {
    if (!this.referenceSearch) return undefined
    if (this.options.references?.l01PressureAdmission) {
      referenceCheckpoint(this.options.hostCancellationToken)?.()
      this.options.refreshMemoryPressure?.()
    }
    return queryResidentReferences(() => this.withResidentReferenceContext(workspace,
      engine => engine.residentReferences(workspace, position, includeDeclaration)),
    this.options.references?.residentFastPath === true, this.memoryLevel,
    (event, fields) => this.referenceTrace(event, fields))
  }

  retainedReferences(root: string, workspace: () => SemanticWorkspaceView, position: SemanticDocumentPosition,
    includeDeclaration: boolean): SemanticReferenceQueryResult | undefined {
    this.options.refreshMemoryPressure?.()
    return queryRetainedReferenceContext(root, workspace, this.coordinator,
      retainedReferenceOwnerAllowed(this.options, this.memoryLevel), view => this.residentReferences(view, position, includeDeclaration)
        ?? (retainedReferenceOwnerAllowed(this.options, this.memoryLevel)
          ? this.prepare(view).references({ ...position, expectedReferenceAnchor: undefined }, includeDeclaration, true) : undefined))
  }
  references(...args: Parameters<SemanticTypeEngineRegistry["prepareReferenceQuery"]>): Promise<SemanticReferenceQueryResult> {
    return this.prepareReferenceQuery(...args)()
  }
  prepareReferenceQuery(
    workspace: SemanticWorkspaceView,
    position: SemanticDocumentPosition,
    includeDeclaration: boolean,
    candidatePaths?: readonly string[],
    candidateIdentityComplete = false,
    candidateAnchorPath?: string,
    candidateSupportPaths?: readonly string[],
    forceLegacy = false,
  ): () => Promise<SemanticReferenceQueryResult> {
    if (this.options.references?.l01PressureAdmission) {
      referenceCheckpoint(this.options.hostCancellationToken)?.()
      this.options.refreshMemoryPressure?.()
    }
    const indexedRoute = this.options.references?.strategy !== "legacy" && !forceLegacy
    const tryGenericResident = position.queryProofPurpose !== "query-cache"
    const pressureAdmission = this.memoryLevel === "level3" && this.options.references?.l01PressureAdmission === true
    const pressureFallback = !indexedRoute && pressureAdmission
    if (this.referenceSearch && indexedRoute && tryGenericResident) {
      const resident = this.residentReferences(workspace, position, includeDeclaration)
      if (resident) return () => Promise.resolve(resident)
    }
    if (this.referenceSearch && indexedRoute && tryGenericResident
      && !this.sourceResets.hasPending(path.resolve(workspace.rootPath))
      && retainedReferenceOwnerAllowed(this.options, this.memoryLevel)
      && (!this.coordinator.peek(path.resolve(workspace.rootPath))
        || this.coordinator.peek(path.resolve(workspace.rootPath))?.engine.hasPreparedCompilerState())) {
      const result = this.prepare(workspace).references({ ...position, expectedReferenceAnchor: undefined }, includeDeclaration, true)
      if (completeReferenceScope(result, workspace)) return () => Promise.resolve(result)
    }
    if (this.referenceSearch && (indexedRoute || pressureFallback)) {
      const isolatedWorkspace = withProjectFileIdentities(workspace, this.projectFileAccess)
      if (!isolatedWorkspace) return () => Promise.resolve({ status: "incomplete", reason: "source-unavailable" })
      const admitVerifier = referencePressureAdmission(this.options.references?.l01PressureAdmission,
        this.referencePressureEpoch, () => { this.options.refreshMemoryPressure?.()
          return { level: this.memoryLevel, epoch: this.referencePressureEpoch } })
      const selectedPaths = pressureFallback ? undefined : candidatePaths
      if (pressureFallback) this.referenceTrace("references.pressure.fallback", { memoryLevel: this.memoryLevel })
      return this.referenceSearch.prepare(
        isolatedWorkspace,
        pressureFallback ? { ...position, expectedReferenceAnchor: undefined } : position,
        includeDeclaration,
        selectedPaths,
        pressureFallback ? false : candidateIdentityComplete,
        pressureFallback ? undefined : candidateAnchorPath,
        pressureFallback ? undefined : candidateSupportPaths,
        !pressureFallback && (selectedPaths || this.options.references?.conservativeSemanticUnits)
          ? this.packageResolver.projectFor(workspace.rootPath).semanticGraph()
          : undefined,
        true, pressureAdmission ? 1 : undefined, admitVerifier,
      )
    }
    const rootPath = path.resolve(workspace.rootPath)
    const hadGlobalScope = this.coordinator.peek(rootPath)
      ?.engine.cacheState().projectMembership.status === "complete"
    try {
      const result = this.prepare(workspace).references(position, includeDeclaration)
      return () => Promise.resolve(result)
    } finally {
      if (this.options.references?.sessionReuse === "experimental"
        && workspace.projectMembership?.status === "complete" && !hadGlobalScope) {
        this.coordinator.remove(rootPath, "reference-global-scope")
      }
    }
  }

  workspaceCount(): number {
    return this.coordinator.stats().residentContextCount
  }

  assertReadinessInputAdmission(workspace: SemanticWorkspaceView): void {
    admitContextResolution(workspace, path.resolve(workspace.rootPath), {
      resolver: this.packageResolver, coordinator: this.coordinator, admissions: this.sourceResets,
      checkpoint: referenceCheckpoint(this.options.hostCancellationToken) ?? (() => {}),
    })
  }

  semanticReadiness(workspace: SemanticWorkspaceView, prepare: boolean | "query", sourceNamespace?: Parameters<WorkspaceEngineEntry["engine"]["semanticReadiness"]>[3]) {
    return queryWorkspaceReadiness(this.coordinator, workspace, prepare, {
      refreshPressure: this.options.refreshMemoryPressure, pressure: () => this.memoryLevel,
      prepare: () => { referenceCheckpoint(this.options.hostCancellationToken)?.(); this.prepare(workspace) },
      trace: this.options.references?.trace ? this.options.onReferenceTrace : undefined, sourceNamespace,
    })
  }

  needsReadinessCatalogRefresh(rootPath: string): boolean {
    return this.coordinator.peek(path.resolve(rootPath))?.engine.hasReadinessRefreshIntent(true) === true
  }

  needsReadinessRootRefresh(workspace: SemanticWorkspaceView): boolean {
    const entry = this.coordinator.peek(path.resolve(workspace.rootPath))
    return entry?.engine.hasReadinessRefreshIntent() === true && (entry.engine.hasReadinessRefreshIntent(true) || entry.engine.cacheState().projectMembership.status !== "complete"
      || typeContextResetReason(workspace, entry, this.options.references?.sessionReuse === "experimental") !== undefined || entry.resolutionGeneration !== this.packageResolver.generation)
  }

  runtimeStats() { return this.coordinator.stats() }

  applyMemoryPressure(level: SemanticMemoryLevel): void {
    if (this.options.references?.l01PressureAdmission && level === "level3" && this.memoryLevel !== "level3") {
      this.referencePressureEpoch += 1
    }
    if (level === "level3") this.referenceVerifier.releaseWhenIdle()
    this.memoryLevel = this.coordinator.applyMemoryPressure(level)
  }

  configurationFilesChanged(rootPath: string): void { this.sourceResets.configurationChanged(rootPath, this.coordinator) }

  invalidateArkUIResources(rootPath: string): void {
    const lexicalRoot = path.resolve(rootPath)
    const ownerId = canonicalTypeEngineOwner(rootPath)
    this.coordinator.forEachContext((entry, entryRoot) => {
      if (entryRoot === lexicalRoot || entry.ownerId === ownerId) entry.arkui.invalidate()
    })
  }

  dispose(): void {
    this.groups.clear()
    this.sourceResets.clear()
    void this.referenceVerifier.close().catch(() => {}) // The existing async shutdown owns the drain/fault channel.
    this.coordinator.dispose()
  }
  private createContext(rootPath: string): WorkspaceEngineEntry {
    rootPath = this.groups.owner(rootPath)
    return createWorkspaceEngineEntry(rootPath, createTypeScriptEngine(rootPath, this.packageResolver,
      this.onSdkSelected, this.projectFileAccess, this.sdkConfiguration, this.options,
      (event, fields) => this.referenceTrace(event, fields)), this.packageResolver)
  }
  private withResidentReferenceContext<Result>(workspace: SemanticWorkspaceView,
    query: (engine: TypeScriptLanguageServiceEngine) => Result | undefined): Result | undefined {
    return withResidentReferenceContext(workspace, this.coordinator,
      retainedReferenceOwnerAllowed(this.options, this.memoryLevel), referenceCheckpoint(this.options.hostCancellationToken),
      query, entry => { entry.lastAccess = ++this.accessClock })
  }
  private referenceTrace(event: string,
    fields: Readonly<Record<string, string | number | boolean | null | undefined>>): void {
    if (!this.options.references?.trace) return
    const memory = process.memoryUsage()
    this.options.onReferenceTrace?.(event, { ...fields, rss: memory.rss, heapUsed: memory.heapUsed })
  }
}
