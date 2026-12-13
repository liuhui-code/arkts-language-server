import { createHash, randomUUID } from "node:crypto"
import path from "node:path"
import { pathToFileURL } from "node:url"
import ts from "typescript"

import { SEMANTIC_READY_CAPABILITIES, semanticSdkPartial, semanticUnprepared,
  type SemanticReadinessReport } from "../../contracts/semantic-readiness.js"
import type { LoadedConfigurationWitness } from "../../project/loaded-configuration-witness.js"
import type { LocalPackageResolver } from "../sdk/local-package-resolver.js"
import { sdkReadinessCoverage } from "./sdk-readiness-coverage.js"
import { isHarmonySdkModuleSpecifier } from "../sdk/module-resolver.js"
import { sdkContains } from "../sdk/environment.js"
import { sdkDeclarationInputCheck } from "../../semantic/backends/ohos-typescript/sdk-declaration-inputs.js"
import type { ProjectSdkSelection } from "../sdk/project-sdk.js"
import type { ProjectMembershipSnapshot, SemanticWorkspaceView } from "../workspace/document-store.js"
import { compilerArtifactIdentity } from "./typescript-compiler-artifact.js"
import { TypeScriptResidentReferenceState } from "./typescript-resident-reference-state.js"
import { initialPreparationActive } from "../../semantic/coordinator/initial-preparation.js"
import { withRequestInputValidation } from "../../project/request-input-validation.js"
import { SemanticInputUnavailableError } from "./typescript-query-inputs.js"
import { sameResolvedPath } from "../../project/path-identity.js"

const programIds = new WeakMap<ts.Program, string>()
const MISSING_INPUT_DIAGNOSTICS = new Set([2307, 2318, 2688, 2792, 6053, 5083])
export type ReadinessMode = boolean | "query" | "query-prepare" | "query-inputs"

type TraceFields = Readonly<Record<string, string | number | boolean | null | undefined>>
export type ReadinessSourceVisitor = (digest: (filePath: string) => string | undefined,
  report: SemanticReadinessReport) => Omit<NonNullable<SemanticReadinessReport["sourceNamespace"]>, "programInputs">
export type ReadinessTrace = (event: string, fields: TraceFields) => void

interface ReadinessPreparation {
  readonly workspace: SemanticWorkspaceView
  readonly generation: number
  readonly roots: readonly string[]
  readonly service: ts.LanguageService
  readonly compilerOptions: ts.CompilerOptions
  readonly sdk: ProjectSdkSelection
  readonly sdkRoots: readonly string[]
  readonly sdkAmbientProfile: string
  readonly witness: LoadedConfigurationWitness | undefined
  readonly resolver: LocalPackageResolver
  readonly readSourceFile: (filePath: string) => string | null
  readonly cancellation: ts.HostCancellationToken | undefined
  readonly residentProofOwner?: object
  readonly inputVersion?: { current(): boolean }
  readonly trace?: ReadinessTrace
  readonly onProgramPrepared?: () => void
}

/** A witness of the owner's existing Program; no LS, source cache or scheduler. */
export interface OfficialReadinessObservation {
  readonly proof: TypeScriptResidentReferenceState
  readonly report: SemanticReadinessReport
}

/** Owner-local proof lifecycle, not a compiler, source cache or readiness scheduler. */
export class OfficialReadinessState {
  private observation: OfficialReadinessObservation | SemanticReadinessReport | undefined
  private queryRefreshEnabled = false
  private programPrepared = false
  private queryProof: TypeScriptResidentReferenceState | undefined
  private inputVersion: { current(): boolean } | undefined

  constructor(private readonly onPreparedProof?: (proof: TypeScriptResidentReferenceState | undefined) => void) {}

  get refreshRequested(): boolean { return this.queryRefreshEnabled }
  get hasPreparedProgram(): boolean { return this.programPrepared }
  /** Program preparation and global report certification have different lifetimes. */
  get preparedGeneration(): number | undefined {
    return this.queryProof?.observedPreparationGeneration
  }

  /** Matching Host generations do not restore a rejected Program observation. */
  hasRefreshIntent(generation: number, onlyStale = false, requireGlobalObservation = false): boolean {
    return this.queryRefreshEnabled && (!onlyStale || this.preparedGeneration !== generation
      || !this.queryProof?.hasObservedProgram
      || requireGlobalObservation && (!this.observation || !("proof" in this.observation) || !this.inputVersion?.current()))
  }

  /** Transfers intent only; replacement owners still have no prepared observation. */
  restoreQueryRefresh(): void { this.queryRefreshEnabled = true }

  clear(): void {
    this.observation = undefined
    this.queryRefreshEnabled = false
    this.programPrepared = false
    this.queryProof = undefined
    this.inputVersion = undefined
    this.onPreparedProof?.(undefined)
  }

  prepare(input: ReadinessPreparation): SemanticReadinessReport {
    this.clear()
    let observed = false
    this.observation = prepareOfficialReadiness({ ...input, onProgramPrepared: () => { observed = true } })
    this.programPrepared = observed
    this.queryRefreshEnabled = "proof" in this.observation
    if ("proof" in this.observation) {
      this.queryProof = this.observation.proof
      this.inputVersion = input.inputVersion
      this.onPreparedProof?.(this.observation.proof)
    }
    return "proof" in this.observation ? this.observation.report : this.observation
  }

  current(input: ReadinessPreparation, prepared = false): SemanticReadinessReport {
    return currentOfficialReadiness(this.observation,
      prepared ? { ...input.workspace, resetTypeEngine: false } : input.workspace, input.generation, input.roots)
  }

  status(input: ReadinessPreparation, mode: ReadinessMode, sourceNamespace?: ReadinessSourceVisitor): SemanticReadinessReport {
    const report = this.report(input, mode)
    if (!sourceNamespace) return report
    const observation = this.observation && "proof" in this.observation ? this.observation : undefined
    const workspace = { ...input.workspace, resetTypeEngine: false }
    const candidate = report.semanticState === "ready" ? observation?.proof : this.queryProof
    const admission = candidate?.captureNamespaceAdmission(report.semanticState === "ready" ? workspace : input.workspace,
      input.generation, input.roots)
    const proof = report.semanticState === "ready" ? candidate : admission ? candidate : undefined
    const program = admission?.()
    // Actual refusal is terminal, not permission to rebase a namespace from newer bytes.
    if (proof && !program) throw new SemanticInputUnavailableError()
    const namespace = sourceNamespace(file => program && proof?.diskSourceDigest(program, file), report)
    if (program && admission?.() !== program) throw new SemanticInputUnavailableError()
    const membership = workspace.projectMembership
    // Input provenance authorizes no result on its own: the parent still needs
    // the exact query completeness receipt and independent before/after fences.
    const programInputs = program && proof === this.queryProof && report.semanticState !== "ready"
      && membership?.status === "complete" && namespace.diskSha256 && namespace.overlayOnly === false && namespace.resolutionIdentity
      ? { schemaVersion: 1 as const, engineGeneration: input.generation, membershipRevision: membership.revision } : undefined
    return { ...report, sourceNamespace: programInputs ? { ...namespace, programInputs } : namespace }
  }

  private report(input: ReadinessPreparation, mode: ReadinessMode): SemanticReadinessReport {
    if (mode === "query-inputs") return this.queryInputs(input)
    if (mode === true) return this.prepare(input)
    if (mode === "query-prepare") return this.prepareQuery(input)
    if (mode === "query") {
      const refreshed = this.afterQuery(input)
      if (refreshed) return refreshed
    }
    return this.current(input, mode !== false)
  }

  /** Runs only inside an ordinary semantic query, never in status or background diagnostics. */
  afterQuery(input: ReadinessPreparation): SemanticReadinessReport | undefined {
    if (!this.queryRefreshEnabled) return
    const applied = { ...input, workspace: { ...input.workspace, resetTypeEngine: false } }
    if (this.current(applied).semanticState !== "ready") {
      return this.prepareQuery(applied)
    }
  }

  private prepareQuery(input: ReadinessPreparation): SemanticReadinessReport {
    const refreshed = this.prepare(input)
    // Only an already authorized query session uses this mode, including a
    // replacement context. A thrown/cancelled preparation retains no intent.
    this.queryRefreshEnabled = true
    return refreshed
  }

  /** Same Program input/final obligations, without issuing a global READY report. */
  private queryInputs(input: ReadinessPreparation): SemanticReadinessReport {
    const applied = { ...input, workspace: { ...input.workspace, resetTypeEngine: false } }
    const report = this.current(applied, true)
    if (!this.queryRefreshEnabled || report.semanticState === "ready") return report
    // Release the obsolete global Program proof; only the current query proof is retained.
    if (this.observation && "proof" in this.observation) this.observation = report
    if (applied.workspace.projectMembership?.status !== "complete"
      || !sdkReadinessCoverage(input.sdk, input.sdkAmbientProfile, input.sdkRoots)) return report
    const token = input.cancellation
    const checkpoint = () => { if (token?.isCancellationRequested()) throw new ts.OperationCanceledException() }
    checkpoint()
    const program = input.service.getProgram()
    const { proof, admittedProgram } = observePreparedInputs(applied, program, checkpoint, this.queryProof, true)
    if (!program || admittedProgram !== program) {
      this.queryProof = undefined
      this.onPreparedProof?.(undefined)
      return semanticUnprepared(report.rootUri, "current-program-inputs-unproven")
    }
    this.queryProof = proof
    this.onPreparedProof?.(proof)
    return report
  }
}

/** Retire both observations owned by one compiler context, never either in isolation. */
export function invalidateReadinessOwner(state: Pick<OfficialReadinessState, "clear">,
  resident?: Pick<TypeScriptResidentReferenceState, "invalidate">): void {
  state.clear()
  resident?.invalidate()
}

/** Normalize the owner's loaded scope in one place; optional source borrowing
 * remains inside the existing leased module query and its independent final union. */
export function queryOfficialReadiness(state: OfficialReadinessState, input: ReadinessPreparation,
  membership: { status: ProjectMembershipSnapshot["status"] | "none"; revision: number; paths: ReadonlySet<string> },
  mode: ReadinessMode, sourceNamespace?: ReadinessSourceVisitor): SemanticReadinessReport {
  const prepared = { ...input, workspace: withLoadedReadinessMembership(input.workspace,
    membership.status, membership.revision, membership.paths) }
  return sourceNamespace ? withRequestInputValidation(() => state.status(prepared, mode, sourceNamespace),
    () => { throw new SemanticInputUnavailableError() }) : state.status(prepared, mode)
}

/** Reuse loaded membership facts; status still admits against the Store's fresh complete scope. */
export function withLoadedReadinessMembership(workspace: SemanticWorkspaceView,
  status: ProjectMembershipSnapshot["status"] | "none", revision: number,
  paths: ReadonlySet<string>): SemanticWorkspaceView {
  return !workspace.projectMembership && status === "complete"
    ? { ...workspace, projectMembership: { status, revision, paths: [...paths] } } : workspace
}

export function prepareOfficialReadiness(input: ReadinessPreparation): OfficialReadinessObservation | SemanticReadinessReport {
  const { workspace } = input
  const rootUri = pathToFileURL(workspace.rootPath).href
  const diagnosticInput = (diagnostic?: ts.Diagnostic): SemanticReadinessReport["unavailableInput"] => diagnostic ? {
      uri: diagnostic.file ? pathToFileURL(path.resolve(diagnostic.file.fileName)).href : null,
      code: diagnostic.code, message: ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"),
      position: diagnostic.file && diagnostic.start !== undefined
        ? diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start) : null,
    } : null
  const unavailable = (reason: string, diagnostic?: ts.Diagnostic): SemanticReadinessReport => ({
    ...semanticUnprepared(rootUri, reason), unavailableInput: diagnosticInput(diagnostic),
  })
  const hostCancellation = input.cancellation
  const checkpoint = () => {
    if (hostCancellation?.isCancellationRequested()) throw new ts.OperationCanceledException()
  }
  const cancellation: ts.CancellationToken | undefined = input.cancellation ? {
    isCancellationRequested: () => input.cancellation!.isCancellationRequested(),
    throwIfCancellationRequested: checkpoint,
  } : undefined
  checkpoint()
  if (workspace.projectMembership?.status !== "complete") return unavailable("project-membership-incomplete")
  // SDK qualification may be unknown before a complete-root Program exists.
  // Keep ordinary queries available without introducing new global build work.
  if (!sdkReadinessCoverage(input.sdk, input.sdkAmbientProfile, input.sdkRoots)) {
    return semanticSdkPartial(rootUri, { layer: "sdk", reason: "coverage-unproven" })
  }
  if (!compilerArtifactIdentity) return unavailable("backend-artifact-unproven")
  const graph = input.resolver.projectFor(workspace.rootPath).semanticGraph()
  if (graph.status === "unavailable" || (graph.status === "ready" && !graph.complete)) {
    return unavailable("project-graph-incomplete")
  }
  const program = input.service.getProgram()
  checkpoint()
  if (!program) return unavailable("program-unavailable")
  program.getTypeChecker()
  input.onProgramPrepared?.()
  // Initial preparation owns loaded-byte validation even if a missing input
  // later prevents READY. This seeds facts only, never a readiness certificate.
  if (initialPreparationActive()) observePreparedInputs(input, program, checkpoint)
  const sources = program.getSourceFiles()
  const declarationInputsComplete = sdkDeclarationInputCheck(program, checkpoint)
  for (const source of sources) {
    checkpoint()
    if (sdkContains(input.sdk, source.fileName) && !declarationInputsComplete(source)) {
      return semanticSdkPartial(rootUri, { layer: "sdk", reason: "declaration-not-found" })
    }
  }
  const firstMissingInput = (diagnostics: readonly ts.Diagnostic[]) =>
    diagnostics.find(diagnostic => MISSING_INPUT_DIAGNOSTICS.has(diagnostic.code))
  const missingCompilerInput = firstMissingInput(program.getOptionsDiagnostics(cancellation))
    ?? firstMissingInput(program.getGlobalDiagnostics(cancellation))
  if (missingCompilerInput) {
    if (missingCompilerInput.file && input.sdk.path
      && sdkContains(input.sdk, missingCompilerInput.file.fileName)) {
      return semanticSdkPartial(rootUri, { layer: "sdk", reason: "declaration-not-found" },
        diagnosticInput(missingCompilerInput))
    }
    return unavailable("compiler-inputs-incomplete", missingCompilerInput)
  }
  // Complete dependency checking, not position/symbol queries or benchmark answers.
  for (const source of sources) {
    checkpoint()
    const missing = firstMissingInput(checkInput(program, source, cancellation, input.trace))
    if (missing) {
      const specifier = missingSdkSpecifier(missing, input.sdk)
      return specifier ? semanticSdkPartial(rootUri, specifier.length <= 4096 && !specifier.includes("\0")
        ? { layer: "sdk", reason: "module-not-found", specifier }
        : { layer: "sdk", reason: "coverage-unproven" }, diagnosticInput(missing))
        : unavailable("dependency-inputs-incomplete", missing)
    }
  }
  const { proof } = observePreparedInputs(input, program, checkpoint)
  if (proof.admit({ ...workspace, resetTypeEngine: false }, input.generation, input.roots) !== program) {
    return unavailable("current-program-inputs-unproven")
  }
  const standardLibraryRoot = path.dirname(ts.getDefaultLibFilePath(input.compilerOptions))
  const standardLibrary = sources.filter(source => sameResolvedPath(path.dirname(path.resolve(source.fileName)), standardLibraryRoot)
    && /^lib(?:\.[a-z0-9]+)*\.d\.ts$/.test(path.basename(source.fileName)))
  if (standardLibrary.length === 0) return unavailable("standard-library-unavailable")
  const manifest = (files: readonly ts.SourceFile[]) => files.map(source =>
    [path.resolve(source.fileName), sha256(source.text)]).sort((left, right) => left[0].localeCompare(right[0]))
  const identity = {
    canonicalRoot: workspace.canonicalRootId,
    engineGeneration: input.generation,
    membershipRevision: workspace.projectMembership.revision,
    sourcesSha256: digest(manifest(sources)),
    overlaysSha256: digest(workspace.documents.filter(document => document.overlay).map(document =>
      [path.resolve(document.path), document.documentVersion ?? null, sha256(document.content)])
      .sort((left, right) => String(left[0]).localeCompare(String(right[0])))),
    optionsSha256: digest(input.compilerOptions), projectGraphSha256: digest(graph),
    sdkSha256: digest([input.sdk, manifest(sources.filter(source => sdkContains(input.sdk, source.fileName)))]),
    standardLibrarySha256: digest(manifest(standardLibrary)), backend: compilerArtifactIdentity,
  }
  const programId = programIds.get(program) ?? randomUUID()
  const report: SemanticReadinessReport = {
    rootUri, semanticState: "ready", semanticGeneration: programId,
    readyCapabilities: SEMANTIC_READY_CAPABILITIES, unavailableReasons: [], unavailableInput: null,
    inputIdentity: { ...identity, sha256: digest(identity) },
    coverage: { projectSources: workspace.projectMembership.paths.length,
      sdkSources: sources.filter(source => sdkContains(input.sdk, source.fileName)).length,
      standardLibrarySources: standardLibrary.length, programSources: sources.length, dependenciesComplete: true },
  }
  // Construct every returned field first; this is the real final input fence,
  // not a cached validity answer or a check moved before identity construction.
  checkpoint()
  if (proof.admit({ ...workspace, resetTypeEngine: false }, input.generation, input.roots) !== program) {
    return unavailable("inputs-changed-during-preparation")
  }
  programIds.set(program, programId)
  return { proof, report }
}

function missingSdkSpecifier(diagnostic: ts.Diagnostic, sdk: ProjectSdkSelection): string | undefined {
  if ((diagnostic.code !== 2307 && diagnostic.code !== 2792) || !diagnostic.file
    || diagnostic.start === undefined || diagnostic.length === undefined) return
  const token = diagnostic.file.text.slice(diagnostic.start, diagnostic.start + diagnostic.length)
  const specifier = /^["'](@[^"'\r\n]+)["']$/.exec(token)?.[1]
  return specifier && isHarmonySdkModuleSpecifier(specifier, sdk) ? specifier : undefined
}

function observePreparedInputs(input: ReadinessPreparation, program: ts.Program | undefined, checkpoint: () => void,
  existing?: TypeScriptResidentReferenceState, admit = false) {
  const { sdkRoots, readSourceFile, witness, resolver, residentProofOwner, workspace: { rootPath } } = input
  const proof = existing ?? new TypeScriptResidentReferenceState(sdkRoots, readSourceFile, checkpoint, () => {
    const compiler = witness?.freshness(checkpoint, "capture")
    const packages = resolver.configurationFreshness(rootPath, checkpoint, "capture")
    return compiler && packages ? () => compiler() && packages() : undefined
  }, undefined, residentProofOwner)
  if (admit) return { proof, admittedProgram: proof.prepareAndAdmit(input.workspace, input.generation, input.roots, program) }
  proof.prepare(input.workspace, input.generation, input.roots)
  if (!proof.hasObservedProgram) proof.observe(program)
  return { proof, admittedProgram: undefined }
}

/** Observe actual dependency checking, never position/symbol answer prequeries. */
function checkInput(program: ts.Program, source: ts.SourceFile, cancellation: ts.CancellationToken | undefined,
  trace?: ReadinessTrace): readonly ts.Diagnostic[] {
  if (!trace) return program.getSemanticDiagnostics(source, cancellation)
  const startedAt = performance.now()
  const emit = (suffix: string, fields: TraceFields = {}) => {
    try { trace(`semantic.readiness.input-check.${suffix}`, {
      sourcePath: path.resolve(source.fileName), monotonicNs: process.hrtime.bigint().toString(), ...fields,
    }) } catch { /* Optional attribution must not change preparation or cancellation. */ }
  }
  emit("start")
  try {
    const diagnostics = program.getSemanticDiagnostics(source, cancellation)
    emit("complete", { elapsedMs: performance.now() - startedAt })
    return diagnostics
  } catch (error) {
    if (error instanceof ts.OperationCanceledException) {
      emit("interrupted", { elapsedMs: performance.now() - startedAt, compilerCancelled: true })
    }
    throw error
  }
}

/** Status admission does not ask the compiler for a Program or a checker. */
export function currentOfficialReadiness(observation: OfficialReadinessObservation | SemanticReadinessReport | undefined,
  workspace: SemanticWorkspaceView, generation: number, roots: readonly string[]): SemanticReadinessReport {
  if (!observation) return semanticUnprepared(pathToFileURL(workspace.rootPath).href)
  if (!("proof" in observation)) return observation
  return observation.proof.admit(workspace, generation, roots)
    ? observation.report : semanticUnprepared(observation.report.rootUri, "prepared-inputs-no-longer-current")
}

function sha256(content: string): string { return createHash("sha256").update(content).digest("hex") }
function digest(value: unknown): string { return sha256(JSON.stringify(value)) }
function inside(root: string, source: string): boolean {
  const relative = path.relative(path.resolve(root), path.resolve(source))
  return relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}
