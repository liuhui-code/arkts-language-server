import { normalizedSourcePaths as normalizedPaths } from "../../project/normalized-source-paths.js"
import { createHash } from "node:crypto"
import path from "node:path"
import type ts from "typescript"

import { WORKSPACE_SOURCE_DIRECTORIES } from "../workspace/semantic-workspace-view.js"
import type { SemanticWorkspaceView } from "../workspace/document-store.js"
import { observedSourceIdentity } from "../../project/validated-source-directory.js"
import { diskIdentity } from "../../project/source-file-identity.js"
import { compilerSourceReadFacts, type CompilerSourceReadFacts, type SourceTextEvidence } from "./compiler-source-snapshots.js"
import { validateRequestInput } from "../../project/request-input-validation.js"
import { sourceIdentityProjection, type SourceIdentityProjection } from "../../project/source-identity-projection.js"

// A pure text digest survives replacement of equivalent read-evidence wrappers.
// Every use still requires this owner's actual read evidence and current/final
// admission. Weak ownership retains no Program, only one record per live SourceFile.
const sourceDigests = new WeakMap<ts.SourceFile, { readonly text: string; readonly digest: string }>()
const identityProjections = new WeakMap<ts.SourceFile, {
  readonly file: string; readonly stamp: string; readonly projection: SourceIdentityProjection | undefined
}>()

interface ResidentInputs {
  readonly directories: SemanticWorkspaceView[typeof WORKSPACE_SOURCE_DIRECTORIES]
  readonly generation: number
  readonly signature: string
  readonly owner: string
  readonly requiredPaths: readonly string[]
  readonly roots: readonly string[]
  readonly aliases: ReadonlyMap<string, string>
  readonly documents: ReadonlyMap<string, { readonly fingerprint: string; readonly overlay: boolean; readonly version?: number }>
}

interface ResidentObservation {
  readonly program: ts.Program
  readonly sourcePaths: ReadonlySet<string>
  readonly signature: string
  /** Metadata only: no second source/AST cache or compiler residency. */
  readonly diskIdentities: readonly (readonly [string, string, SourceIdentityProjection | undefined])[]
  readonly configurationCurrent: () => boolean
}

export interface ResidentReferenceProofFailure {
  readonly stage: "configuration" | "prepare" | "observe" | "admit"
  readonly reason: string
  readonly sourcePath?: string
  readonly retainedPaths?: number
}

/** Admission consumes an already observed Program, never asks the compiler to build one. */
export class TypeScriptResidentReferenceState {
  private prepared: ResidentInputs | undefined
  private observation: ResidentObservation | undefined
  private observationFailure = "program-unobserved"
  private readonly sourceEvidence: WeakMap<ts.SourceFile, SourceTextEvidence>
  private readonly readFacts: CompilerSourceReadFacts

  get hasObservedProgram(): boolean { return this.observation !== undefined }

  /** Preparation hint only; callers must still admit real inputs and perform their final fence. */
  get observedPreparationGeneration(): number | undefined {
    return this.observation && this.observation.signature === this.prepared?.signature ? this.prepared.generation : undefined
  }

  /** One synchronous namespace visit shares only normalized input data, never validity.
   * Every invocation checks the same owner/observation and real current inputs. */
  captureNamespaceAdmission(workspace: SemanticWorkspaceView, generation: number, roots: readonly string[]):
    (() => ts.Program | undefined) | undefined {
    this.checkpoint()
    const observation = this.observation, prepared = this.prepared
    if (workspace.resetTypeEngine || !observation || !prepared) return
    const current = inputsFor(workspace, generation, roots, this.sdkRoots)
    if (!current || current.signature !== observation.signature) return
    return () => {
      this.checkpoint()
      if (this.observation !== observation || this.prepared !== prepared
        || this.currentObservation() !== observation) return
      const program = this.admitInputs(observation, current, fingerprint)
      return this.observation === observation && this.prepared === prepared ? program : undefined
    }
  }

  constructor(
    private readonly sdkRoots: readonly string[],
    private readonly readSourceFile: (filePath: string) => string | null,
    private readonly checkpoint: () => void,
    private readonly configurationFreshness: () => (() => boolean) | undefined,
    private readonly onFailure?: (failure: ResidentReferenceProofFailure) => void,
    private readonly owner?: object,
  ) {
    this.readFacts = compilerSourceReadFacts(readSourceFile)
    this.sourceEvidence = this.readFacts.text
  }

  prepare(workspace: SemanticWorkspaceView, generation: number, roots: readonly string[]): void {
    this.prepareInputs(workspace, generation, roots)
  }

  /** One synchronous prepare/observe/admit; no ticket or request callback escapes. */
  prepareAndAdmit(workspace: SemanticWorkspaceView, generation: number, roots: readonly string[],
    program: ts.Program | undefined): ts.Program | undefined {
    const prepared = this.prepareInputs(workspace, generation, roots)
    if (!this.hasObservedProgram) this.observe(program)
    this.checkpoint()
    if (!prepared || this.prepared !== prepared) return
    const observation = this.currentObservation()
    if (!observation || observation.program !== program) return
    const admitted = this.admitInputs(observation, prepared, fingerprint)
    return this.prepared === prepared && this.observation === observation ? admitted : undefined
  }

  private prepareInputs(workspace: SemanticWorkspaceView, generation: number, roots: readonly string[]): ResidentInputs | undefined {
    const prepared = inputsFor(workspace, generation, roots, this.sdkRoots)
    if (prepared?.signature !== this.prepared?.signature) {
      this.observation = undefined
      this.observationFailure = "inputs-changed"
    }
    this.prepared = prepared
    if (!prepared) this.reject("prepare", "inputs-incomplete")
    return prepared
  }

  invalidate(): void {
    this.prepared = undefined
    this.observation = undefined
    this.observationFailure = "program-unobserved"
  }

  captureCurrentProgram(service: Pick<ts.LanguageService, "getProgram">, requireAdmission = false): ts.Program | undefined {
    const program = service.getProgram()
    this.observe(program)
    if (this.observation?.program !== program) return undefined
    if (!requireAdmission) return program
    const observation = this.currentObservation()
    return observation && this.prepared ? this.admitInputs(observation, this.prepared, fingerprint) : undefined
  }

  /** Only an enclosing admitted Program lease may borrow these actual disk bytes.
   * Read evidence is required before pure digest reuse; a digest proves no freshness. */
  diskSourceDigest(program: ts.Program, filePath: string): string | undefined {
    if (this.observation?.program !== program || this.observation.signature !== this.prepared?.signature) return undefined
    const source = program.getSourceFile(filePath)
    if (!source) return undefined
    const file = path.resolve(source.fileName)
    if (this.prepared.documents.get(file)?.overlay) return undefined
    const known = this.sourceEvidence.get(source)
    if (!known || known.text !== source.text) return undefined
    const projection = sourceProjection(source, file, known.stamp)
    const identity = projection ? undefined : JSON.parse(known.stamp) as unknown[]
    if (!projection && (!Array.isArray(identity) || identity.length !== 6 || typeof identity[0] !== "string"
      || !Number.isSafeInteger(identity[1]) || (identity[1] as number) < 0
      || !Number.isSafeInteger(identity[2]) || (identity[2] as number) <= 0)) return undefined
    // Any open physical alias owns overlay authority; Native needs disk bytes.
    if (this.prepared.aliases.has(projection?.identity.physicalPath ?? identity![0] as string)) return undefined
    const retained = sourceDigests.get(source)
    if (retained?.text === known.text) return retained.digest
    const digest = createHash("sha256").update(known.text).digest("hex")
    sourceDigests.set(source, { text: known.text, digest })
    return digest
  }

  /** Copy immutable proof metadata only; admission and invalidation stay independent. */
  adoptValidatedProof(proof: TypeScriptResidentReferenceState | undefined): void {
    this.observation = undefined
    this.observationFailure = "program-unobserved"
    if (!proof || !this.owner || proof.owner !== this.owner || proof.sdkRoots !== this.sdkRoots
      || !this.prepared || !proof.prepared || this.prepared.owner !== proof.prepared.owner
      || !proof.observation || proof.observation.signature !== proof.prepared.signature) return
    this.prepared = proof.prepared
    this.observation = proof.observation
  }

  /** An optimization opportunity, never a proof that the edited Program is current. */
  canSynchronizeOverlay(workspace: SemanticWorkspaceView, generation: number, roots: readonly string[],
    fingerprintText: (content: string) => string = fingerprint): boolean {
    this.checkpoint()
    const prepared = this.prepared
    const observation = this.observation
    if (!prepared || !observation || observation.signature !== prepared.signature || workspace.resetTypeEngine) return false
    const rejected = (reason: string): false => { this.reject("admit", `overlay-sync-${reason}`); return false }
    const current = inputsFor(workspace, generation, roots, this.sdkRoots, fingerprintText)
    if (!current) return rejected("inputs-incomplete")
    if (current.signature === prepared.signature) return false
    if (current.owner !== prepared.owner) return rejected("owner-changed")
    if (!samePaths(current.requiredPaths, prepared.requiredPaths)) return rejected("required-paths-changed")
    if (!samePaths(current.roots, prepared.roots)) return rejected("roots-changed")
    if (current.aliases.size !== prepared.aliases.size
      || [...current.aliases].some(([physical, lexical]) => prepared.aliases.get(physical) !== lexical)) return rejected("aliases-changed")
    const overlayCount = (documents: ResidentInputs["documents"]) => [...documents.values()].filter(document => document.overlay).length
    if (overlayCount(current.documents) !== overlayCount(prepared.documents)) return rejected("overlays-changed")
    let changed = false
    for (const [filePath, document] of current.documents) {
      this.checkpoint()
      const previous = prepared.documents.get(filePath)
      if (!document.overlay) {
        const source = observation.program.getSourceFile(filePath)
        if (previous?.overlay || !source || fingerprintText(source.text) !== document.fingerprint) return rejected("disk-document-changed")
        continue
      }
      if (!previous?.overlay) return rejected("authority-changed")
      if (previous.fingerprint !== document.fingerprint) {
        if (!document.overlay || !Number.isSafeInteger(previous.version) || previous.version! < 0
          || document.version !== previous.version! + 1) return rejected("version-unproven")
        changed = true
      } else if (previous.version !== document.version) return rejected("promotion-changed")
    }
    return changed && observation.configurationCurrent()
  }

  /** Called only after an existing compiler query has successfully built/synchronized its Program. */
  observe(program: ts.Program | undefined): void {
    const prepared = this.prepared
    if (!program) return this.rejectObservation("program-unavailable")
    if (!prepared) return this.rejectObservation("inputs-incomplete")
    const sourcePaths = new Set(program.getSourceFiles().map(source => path.resolve(source.fileName)))
    if (!covers(sourcePaths, prepared.requiredPaths)) return this.rejectObservation("program-coverage-incomplete")
    if (!samePaths(program.getRootFileNames(), prepared.roots)) return this.rejectObservation("program-roots-mismatch")
    if (this.observation?.program === program && this.observation.signature === prepared.signature) {
      if (!this.observation.configurationCurrent()) this.rejectObservation("configuration-changed")
      return
    }
    const configurationCurrent = this.configurationFreshness()
    if (!configurationCurrent) return this.rejectObservation("configuration-unproven")
    const identities: Array<readonly [string, string, SourceIdentityProjection | undefined]> = []
    for (const source of program.getSourceFiles()) {
      this.checkpoint()
      const filePath = path.resolve(source.fileName)
      const document = prepared.documents.get(filePath)
      if (document && document.fingerprint !== fingerprint(source.text)) {
        return this.rejectObservation("overlay-content-mismatch", filePath)
      }
      if (document?.overlay) continue
      const known = this.sourceEvidence.get(source)
      const before = observedSourceIdentity(filePath, known?.stamp, this.checkpoint, prepared.directories,
        known ? sourceProjection(source, filePath, known.stamp) : undefined)
      if (!before) return this.rejectObservation("disk-source-unavailable", filePath)
      if (prepared.aliases.has(before.physicalPath)
        && prepared.aliases.get(before.physicalPath) !== filePath) {
        return this.rejectObservation("source-alias-conflict", filePath)
      }
      // Only the exact SourceFile/text previously read between matching disk
      // identities can reuse that evidence. A current stat alone proves nothing.
      if (!known || known.stamp !== before.stamp || known.text !== source.text) {
        const currentText = this.readSourceFile(filePath)
        this.checkpoint()
        if (currentText !== source.text) return this.rejectObservation("disk-content-mismatch", filePath)
        if (diskIdentity(filePath)?.stamp !== before.stamp) return this.rejectObservation("disk-source-changed", filePath)
      }
      // A reused read fact has no intervening read to bracket. Current admission
      // and the independent final union still recheck every observed disk input.
      this.readFacts.remember(source, before)
      identities.push([filePath, before.stamp, sourceProjection(source, filePath, before.stamp)])
    }
    this.checkpoint()
    if (!configurationCurrent()) return this.rejectObservation("configuration-changed")
    this.observation = { program, sourcePaths, signature: prepared.signature, diskIdentities: identities, configurationCurrent }
  }

  admit(workspace: SemanticWorkspaceView, generation: number, roots: readonly string[],
    fingerprintText: (content: string) => string = fingerprint): ts.Program | undefined {
    this.checkpoint()
    const observation = this.observation
    if (!observation) { this.reject("admit", this.observationFailure); return undefined }
    if (workspace.resetTypeEngine) { this.reject("admit", "reset-required"); return undefined }
    if (!this.currentObservation()) return undefined
    const current = inputsFor(workspace, generation, roots, this.sdkRoots, fingerprintText)
    if (!current) { this.reject("admit", "inputs-incomplete"); return undefined }
    return this.admitInputs(observation, current, fingerprintText)
  }

  private currentObservation(): ResidentObservation | undefined {
    const observation = this.observation
    if (!observation) { this.reject("admit", this.observationFailure); return undefined }
    if (!observation.configurationCurrent()) {
      this.observation = undefined
      this.reject("admit", "configuration-changed")
      return undefined
    }
    return observation
  }

  private admitInputs(observation: ResidentObservation, current: ResidentInputs,
    fingerprintText: (content: string) => string): ts.Program | undefined {
    if (current.signature !== observation.signature) {
      this.reject("admit", "inputs-changed")
      // A disproved observation cannot certify this input again on the fallback RPC.
      // A later successful compiler query must observe the current Program afresh.
      this.observation = undefined
      this.observationFailure = "inputs-changed"
      return undefined
    }
    if (!covers(observation.sourcePaths, current.requiredPaths)) {
      this.reject("admit", "program-coverage-incomplete")
      return undefined
    }
    for (const [filePath, document] of current.documents) {
      this.checkpoint()
      const source = observation.program.getSourceFile(filePath)
      if (!source || fingerprintText(source.text) !== document.fingerprint) {
        this.reject("admit", "overlay-content-mismatch", filePath)
        return undefined
      }
    }
    if (!validateRequestInput(observation, 0, 0, () => this.diskInputsCurrent(observation))) return undefined
    this.checkpoint()
    return observation.program
  }

  /** Immutable observed inputs join the same uncached final fence as configuration witnesses. */
  private diskInputsCurrent(observation: ResidentObservation): boolean {
    for (const [filePath, stamp, projection] of observation.diskIdentities) {
      this.checkpoint()
      if (observedSourceIdentity(filePath, stamp, this.checkpoint, this.prepared?.directories, projection)?.stamp !== stamp) {
        this.observation = undefined
        this.reject("admit", "disk-source-changed", filePath)
        return false
      }
    }
    this.checkpoint()
    return true
  }

  private rejectObservation(reason: string, sourcePath?: string): void {
    this.observation = undefined
    this.reject("observe", reason, sourcePath)
  }

  private reject(stage: ResidentReferenceProofFailure["stage"], reason: string, sourcePath?: string): void {
    if (stage !== "admit") this.observationFailure = reason
    try { this.onFailure?.({ stage, reason, ...(sourcePath ? { sourcePath } : {}) }) }
    catch { /* Optional evidence cannot change complete fallback or admission. */ }
  }
}

/** One current original-stamp projection per live SourceFile, never a validity answer. */
function sourceProjection(source: ts.SourceFile, file: string, stamp: string): SourceIdentityProjection | undefined {
  const known = identityProjections.get(source)
  if (known?.file === file && known.stamp === stamp) return known.projection
  const projection = sourceIdentityProjection(file, stamp)
  identityProjections.set(source, { file, stamp, projection })
  return projection
}

function inputsFor(
  workspace: SemanticWorkspaceView,
  generation: number,
  roots: readonly string[],
  sdkRoots: readonly string[],
  fingerprintText: (content: string) => string = fingerprint,
): ResidentInputs | undefined {
  const membership = workspace.projectMembership
  if (!membership || membership.status !== "complete") return undefined
  const memberPaths = normalizedPaths(membership.paths)
  const rootPaths = normalizedPaths(roots)
  const sdkPaths = normalizedPaths(sdkRoots)
  const documents = new Map(workspace.documents.map(document => [path.resolve(document.path), {
    fingerprint: fingerprintText(document.content), overlay: document.overlay, version: document.documentVersion,
  }]))
  const overlays = workspace.documents.filter(document => document.overlay).map(document => [
    path.resolve(document.path), document.documentVersion ?? null, fingerprintText(document.content),
  ]).sort((left, right) => String(left[0]).localeCompare(String(right[0])))
  const aliases = new Map([...(workspace.overlayPaths ?? [])].map(([physical, lexical]) => (
    [path.resolve(physical), path.resolve(lexical)] as const
  )))
  const signature = fingerprintText(JSON.stringify([
    path.resolve(workspace.rootPath), workspace.canonicalRootId, workspace.typeEngineResetEpoch,
    workspace.contentRevision, generation, membership.revision, memberPaths, overlays,
    [...aliases].sort((left, right) => left[0].localeCompare(right[0])), rootPaths, sdkPaths,
  ]))
  return {
    generation,
    directories: workspace[WORKSPACE_SOURCE_DIRECTORIES],
    signature, owner: JSON.stringify([path.resolve(workspace.rootPath), workspace.canonicalRootId,
      workspace.typeEngineResetEpoch, workspace.contentRevision]), roots: rootPaths, aliases, documents,
    requiredPaths: [...new Set([...memberPaths, ...overlays.map(overlay => String(overlay[0])),
      path.resolve(workspace.state.path), ...sdkPaths])].sort(),
  }
}

function covers(observedSources: ReadonlySet<string>, requiredPaths: readonly string[]): boolean {
  // The observed Program owns its source list. New inputs still require this
  // exact coverage test, and never inherit another Program's observed names.
  return requiredPaths.every(filePath => observedSources.has(filePath))
}

function samePaths(left: readonly string[], right: readonly string[]): boolean {
  const normalized = normalizedPaths(left)
  return normalized.length === right.length && normalized.every((filePath, index) => filePath === right[index])
}

function fingerprint(content: string): string {
  return createHash("sha256").update(content).digest("hex")
}
