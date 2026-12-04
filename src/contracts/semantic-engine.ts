import type { ReferenceQueryProof } from "./reference-query-proof.js"
import type { ManagedSourceDirectory } from "./managed-source-namespace.js"
import type {
  DocumentSnapshot,
  DocumentUri,
  TextPosition,
  TextRange,
} from "./document.js"
import type { SemanticReadinessQuery, SemanticReadinessReport } from "./semantic-readiness.js"

export type SemanticCompletionKind =
  | "method"
  | "field"
  | "function"
  | "class"
  | "enum"
  | "enumMember"
  | "interface"
  | "keyword"
  | "module"
  | "variable"
  | "property"

export interface SemanticCompletion {
  label: string
  detail: string
  kind: SemanticCompletionKind
  documentation?: string
  insertText?: string
  filterText?: string
  sortText?: string
  commitCharacters?: string[]
  isSnippet?: true
  replacementRange?: TextRange
  additionalTextEdits?: SemanticCompletionTextEdit[]
  /** Server-owned payload; the LSP adapter never exposes this to the client. */
  preResolved?: SemanticCompletionResolution
  data?: Record<string, unknown>
}

export interface SemanticCompletionResolution {
  documentVersion: number
  detail: string
  documentation?: string
  additionalTextEdits?: SemanticCompletionTextEdit[]
}

export interface SemanticCompletionList {
  items: SemanticCompletion[]
  isIncomplete: boolean
}

export interface SemanticCompletionDiscoveryCandidate {
  exportedName: string
  kind: string
  uri: DocumentUri
  ordinal: number
  declarationIdentity?: string
  importSpecifier?: string
  moduleId?: string
  targetScope?: string
}

export interface SemanticCompletionDiscovery {
  candidates: readonly SemanticCompletionDiscoveryCandidate[]
  incomplete: boolean
}

export interface SemanticCompletionTextEdit {
  uri: DocumentUri
  range: TextRange
  newText: string
  expectedVersion: number
}

export interface SemanticDefinition {
  uri: DocumentUri
  range: TextRange
}

export interface SemanticReference {
  uri: DocumentUri
  range: TextRange
}

export type SemanticGlobalQueryFailureReason =
  | "project-membership-incomplete"
  | "resource-budget-exceeded"
  | "source-outside-workspace"
  | "source-unavailable"
  | "source-unmappable"

export type SemanticReferencesOutcome =
  | { status: "complete"; references: SemanticReference[]; queryProof?: ReferenceQueryProof;
      /** Internal search reuse metadata; LSP publishes only references. */
      otherReferences?: SemanticReference[] }
  | { status: "incomplete"; reason: SemanticGlobalQueryFailureReason }

export type SemanticPrepareRenameOutcome =
  | { status: "ready"; range: TextRange; placeholder: string }
  | { status: "unavailable" }
  | { status: "incomplete"; reason: SemanticGlobalQueryFailureReason }

export interface SemanticRenameTextEdit {
  uri: DocumentUri
  range: TextRange
  newText: string
  expectedVersion: number | null
}

export type SemanticRenameOutcome =
  | { status: "complete"; edits: SemanticRenameTextEdit[] }
  | { status: "invalid-name" }
  | { status: "unavailable" }
  | { status: "incomplete"; reason: SemanticGlobalQueryFailureReason }

export interface SemanticSignatureParameter {
  label: string
  documentation?: string
}

export interface SemanticSignature {
  label: string
  documentation?: string
  parameters: SemanticSignatureParameter[]
}

export interface SemanticSignatureHelp {
  signatures: SemanticSignature[]
  activeSignature: number
  activeParameter: number
}

export type SemanticSignatureHelpTriggerReason =
  | { kind: "invoked" }
  | { kind: "characterTyped"; triggerCharacter: "(" | "," | "<" }
  | { kind: "retrigger"; triggerCharacter?: "(" | "," | "<" | ")" }

export interface SemanticHover {
  signature: string
  documentation?: string
  range: TextRange
}

export type SemanticDocumentHighlightKind = "text" | "read" | "write"

export interface SemanticDocumentHighlight {
  range: TextRange
  kind: SemanticDocumentHighlightKind
}

export type SemanticInlayHintKind = "type" | "parameter"

export interface SemanticInlayHint {
  position: TextPosition
  label: string
  kind: SemanticInlayHintKind
  paddingLeft?: boolean
  paddingRight?: boolean
}

export type SemanticCallHierarchyItemKind =
  | "file"
  | "module"
  | "struct"
  | "class"
  | "interface"
  | "function"
  | "method"
  | "property"
  | "constructor"
  | "variable"
  | "constant"

export interface SemanticCallHierarchyItem {
  uri: DocumentUri
  name: string
  kind: SemanticCallHierarchyItemKind
  /** Internal proof of the exact source bytes used to produce this item. Never serialized to LSP. */
  sourceFingerprint?: string
  detail?: string
  range: TextRange
  selectionRange: TextRange
}

export interface SemanticCallHierarchyOutgoingCall {
  to: SemanticCallHierarchyItem
  fromRanges: TextRange[]
}

export interface SemanticCallHierarchyIncomingCall {
  from: SemanticCallHierarchyItem
  fromRanges: TextRange[]
}

export type SemanticCallHierarchyFailureReason =
  | "project-membership-incomplete"
  | "source-outside-workspace"
  | "source-unavailable"
  | "source-unmappable"
  | "result-limit-exceeded"

export type SemanticCallHierarchyPrepareOutcome =
  | { status: "complete"; items: SemanticCallHierarchyItem[] }
  | { status: "incomplete"; reason: SemanticCallHierarchyFailureReason }

export type SemanticCallHierarchyOutgoingOutcome =
  | { status: "complete"; calls: SemanticCallHierarchyOutgoingCall[] }
  | { status: "stale-item" }
  | { status: "incomplete"; reason: SemanticCallHierarchyFailureReason }

export type SemanticCallHierarchyIncomingOutcome =
  | { status: "complete"; calls: SemanticCallHierarchyIncomingCall[] }
  | { status: "stale-item" }
  | { status: "incomplete"; reason: SemanticCallHierarchyFailureReason }

export type SemanticCallHierarchySource =
  | {
      kind: "open"
      document: DocumentSnapshot
      workspaceRootUri: DocumentUri
    }
  | {
      kind: "disk"
      uri: DocumentUri
      text: string
      workspaceId: string
      workspaceRootUri: DocumentUri
    }

export type SemanticFoldingRangeKind = "comment" | "imports" | "region"

export interface SemanticFoldingRange {
  startLine: number
  startCharacter?: number
  endLine: number
  endCharacter?: number
  kind?: SemanticFoldingRangeKind
}

export interface SemanticFoldingRangeQuery extends SemanticDocumentQuery {
  lineFoldingOnly?: boolean
  rangeLimit?: number
}

export interface SemanticDocumentFormattingOptions {
  tabSize: number
  insertSpaces: boolean
  trimTrailingWhitespace?: boolean
  insertFinalNewline?: boolean
  trimFinalNewlines?: boolean
}

export interface SemanticDocumentFormattingQuery extends SemanticDocumentQuery {
  options: SemanticDocumentFormattingOptions
}

export interface SemanticDocumentTextEdit {
  range: TextRange
  newText: string
}

export type SemanticDocumentSymbolKind =
  | "struct"
  | "class"
  | "interface"
  | "enum"
  | "enumMember"
  | "function"
  | "method"
  | "property"
  | "constructor"
  | "module"
  | "type"
  | "variable"

export interface SemanticDocumentSymbol {
  name: string
  detail?: string
  kind: SemanticDocumentSymbolKind
  range: TextRange
  selectionRange: TextRange
  children?: SemanticDocumentSymbol[]
}

export interface SemanticDiagnostic {
  range: TextRange
  severity: "error" | "warning"
  code: number | string
  message: string
  source: "arkts"
}

export interface SemanticNumericDiagnostic extends SemanticDiagnostic {
  code: number
}

export interface SemanticCodeAction {
  title: string
  kind: "quickfix"
  diagnostic: SemanticNumericDiagnostic
  fingerprint: string
}

export interface SemanticCodeActionTextEdit {
  uri: DocumentUri
  range: TextRange
  newText: string
  expectedVersion: number
}

export interface SemanticResolvedCodeAction extends SemanticCodeAction {
  edits: SemanticCodeActionTextEdit[]
}

export interface SemanticDocumentQuery {
  document: DocumentSnapshot
  signal?: AbortSignal
}

export interface SemanticQuery {
  document: DocumentSnapshot
  position: TextPosition
  completionOptions?: { snippets?: boolean }
  completionDiscovery?: SemanticCompletionDiscovery
  signal?: AbortSignal
}

export interface SemanticCompletionResolveQuery extends SemanticQuery {
  completion: SemanticCompletion
}

export interface SemanticReferencesQuery extends SemanticQuery {
  includeDeclaration: boolean
  /** Internal production purpose; never a completeness or cache-validity claim. */
  readonly queryProofPurpose?: "query-cache"
}

export interface SemanticRenameQuery extends SemanticQuery {
  newName: string
}

export interface SemanticSignatureHelpQuery extends SemanticQuery {
  triggerReason: SemanticSignatureHelpTriggerReason
}

export interface SemanticCodeActionQuery extends SemanticDocumentQuery {
  range: TextRange
}

export interface SemanticInlayHintQuery extends SemanticDocumentQuery {
  range: TextRange
}

export interface SemanticCallHierarchyItemQuery {
  source: SemanticCallHierarchySource
  item: SemanticCallHierarchyItem
  signal?: AbortSignal
}

export interface SemanticCodeActionResolveQuery extends SemanticDocumentQuery {
  action: SemanticCodeAction
}

export interface VersionedSemanticResult<T> {
  documentVersion: number
  value: T
}

export interface SemanticWorkspaceFileChangeBatch {
  managedSourceNamespaces?: readonly ManagedSourceDirectory[]
  /** Native admission rules changed; not a compiler/SDK configuration mutation. */
  catalogRulesChanged?: boolean
  namespaceUncertain?: boolean
  rootUri: DocumentUri
  rootDirty: boolean
  configurationChanged?: boolean
  resourceDirty?: boolean
  resourceChanged?: boolean
  changes: Array<{
    uri: DocumentUri
    kind: "created" | "changed" | "deleted"
  }>
}

export type ForegroundDiagnosticDemand = Pick<DocumentSnapshot, "uri" | "workspaceId" | "version"> & {
  /** Exact parent-side invocation identity; never serialized or reused by URI. */
  readonly owner: object
}

export interface SemanticEnginePort {
  /** Parent-side demand; automatic diagnostics may yield interest, not compiler ownership. */
  onWillRunForegroundQuery?(listener: (diagnosis: ForegroundDiagnosticDemand) => void): () => void
  /** Successful physical replacement and input replay; not proof of semantic readiness. */
  onDidRecover?(listener: () => void): () => void
  onDidPrepareProject?(listener: (rootUri: string) => void): () => void
  initializeProject?(query: Omit<SemanticReadinessQuery, "prepare">): Promise<SemanticReadinessReport>
  semanticReadiness?(query: SemanticReadinessQuery): Promise<SemanticReadinessReport>
  configureProject?(selection: unknown): void
  configureSdk?(selection: unknown): void
  applyMemoryPressure?(level: "level2" | "level3"): void
  recycleSemanticWorker?(): Promise<{ recycled: true; oldThreadId: number; newThreadId: number }>
  isResourceFile?(rootUri: string, fileUri: string): boolean
  isSourceNamespace?(rootUri: string, fileUri: string): boolean
  isManagedCachePath?(rootUri: string, fileUri: string): boolean
  setManagedSourceNamespace?(rootUri: string, directories: readonly ManagedSourceDirectory[] | null): Promise<void>
  sync(document: DocumentSnapshot): void
  close(documentUri: DocumentUri): void
  workspaceFilesChanged?(batches: readonly SemanticWorkspaceFileChangeBatch[]): void
  indexCatalog?(workspaceId: string, phase: "starting" | "ready"): Promise<void> | void
  complete(query: SemanticQuery): Promise<VersionedSemanticResult<SemanticCompletionList>>
  resolveCompletion(
    query: SemanticCompletionResolveQuery,
  ): Promise<VersionedSemanticResult<SemanticCompletion>>
  define(query: SemanticQuery): Promise<VersionedSemanticResult<SemanticDefinition[]>>
  typeDefinitions(query: SemanticQuery): Promise<VersionedSemanticResult<SemanticDefinition[]>>
  implementations(query: SemanticQuery): Promise<VersionedSemanticResult<SemanticDefinition[]>>
  cachedReferences?(
    query: SemanticReferencesQuery,
  ): VersionedSemanticResult<SemanticReferencesOutcome> | undefined
    | Promise<VersionedSemanticResult<SemanticReferencesOutcome> | undefined>
  references(
    query: SemanticReferencesQuery,
  ): Promise<VersionedSemanticResult<SemanticReferencesOutcome>>
  prepareRename(
    query: SemanticQuery,
  ): Promise<VersionedSemanticResult<SemanticPrepareRenameOutcome>>
  rename(query: SemanticRenameQuery): Promise<VersionedSemanticResult<SemanticRenameOutcome>>
  documentHighlights(
    query: SemanticQuery,
  ): Promise<VersionedSemanticResult<SemanticDocumentHighlight[] | null>>
  inlayHints(
    query: SemanticInlayHintQuery,
  ): Promise<VersionedSemanticResult<SemanticInlayHint[] | null>>
  prepareCallHierarchy(
    query: SemanticQuery,
  ): Promise<VersionedSemanticResult<SemanticCallHierarchyPrepareOutcome>>
  outgoingCalls(
    query: SemanticCallHierarchyItemQuery,
  ): Promise<SemanticCallHierarchyOutgoingOutcome>
  incomingCalls(
    query: SemanticCallHierarchyItemQuery,
  ): Promise<SemanticCallHierarchyIncomingOutcome>
  foldingRanges(
    query: SemanticFoldingRangeQuery,
  ): Promise<VersionedSemanticResult<SemanticFoldingRange[]>>
  formatDocument(
    query: SemanticDocumentFormattingQuery,
  ): Promise<VersionedSemanticResult<SemanticDocumentTextEdit[]>>
  documentSymbols(query: SemanticDocumentQuery): Promise<VersionedSemanticResult<SemanticDocumentSymbol[]>>
  diagnose(query: SemanticDocumentQuery): Promise<VersionedSemanticResult<SemanticDiagnostic[]>>
  codeActions(query: SemanticCodeActionQuery): Promise<VersionedSemanticResult<SemanticCodeAction[]>>
  resolveCodeAction(
    query: SemanticCodeActionResolveQuery,
  ): Promise<VersionedSemanticResult<SemanticResolvedCodeAction | null>>
  hover(query: SemanticQuery): Promise<VersionedSemanticResult<SemanticHover | null>>
  signatureHelp(
    query: SemanticSignatureHelpQuery,
  ): Promise<VersionedSemanticResult<SemanticSignatureHelp | null>>
  dispose(): void | Promise<void>
}
