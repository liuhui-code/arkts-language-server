import path from "node:path"
import { fileURLToPath } from "node:url"

import type { DocumentSnapshot, TextPosition, WorkspaceDescriptor } from "../contracts/document.js"
import type { SemanticCallHierarchySource } from "../contracts/semantic-engine.js"
import type { ProjectResolverPort } from "../contracts/project-resolver.js"
import type { SemanticTypeEngineRegistry } from "../core/types/type-engine.js"
import type { SemanticDocumentPosition } from "../core/protocol.js"
import type { SemanticDocumentStore, SemanticWorkspaceView, ProjectMembershipRefresh } from "../core/workspace/document-store.js"
import { assertCompleteProjectMembership, prepareCompleteProjectWorkspace } from "./workspace-membership-admission.js"
import { WORKSPACE_CATALOG_STAMP, WORKSPACE_MEMBERSHIP_PROOF } from "../core/workspace/semantic-workspace-view.js"
import { SemanticInputUnavailableError } from "../core/types/typescript-query-inputs.js"
import { retainPreparedSourceDelivery } from "../project/request-input-validation.js"

type ReadinessCatalogPreparation = Pick<ProjectMembershipRefresh, "changed" | "catalogStamp">
  & { readonly membershipCurrent?: () => boolean }

/** Metadata reconciliation precedes the first raw snapshot; it creates no compiler owner. */
export function prepareReadinessCatalog(documents: SemanticDocumentStore, engines: SemanticTypeEngineRegistry,
  rootPath: string, eligible: boolean, wholeScope = false): ReadinessCatalogPreparation | undefined {
  // Whole semantic groups have no projected-scope owner to observe membership.
  // Capture its original current/final proof before reading the query snapshot;
  // a discovered change rejects this request, rather than rebasing old inputs.
  let membership = engines.hasSemanticGroups(rootPath) && (wholeScope || !engines.hasOperationScopes(rootPath))
    ? documents.validateProjectMembership(rootPath) : undefined
  const refreshed = eligible && engines.needsReadinessCatalogRefresh(rootPath)
    ? documents.refreshProjectMembership(rootPath) : undefined
  // Reconciliation owns input authority even when no global report is refreshed.
  // Keep its exact generation through the query/final union, never a later scan.
  if (!membership && refreshed && refreshed.catalogStamp.revision !== null
    && documents.membershipFor(rootPath).status === "complete") {
    const observed = documents.validateProjectMembership(rootPath)
    if (observed.catalogStamp.canonicalRootId !== refreshed.catalogStamp.canonicalRootId
      || observed.catalogStamp.revision !== refreshed.catalogStamp.revision) throw new SemanticInputUnavailableError()
    membership = observed
  }
  if (!membership && !refreshed) return undefined
  return { changed: refreshed?.changed ?? false, catalogStamp: refreshed?.catalogStamp ?? membership!.catalogStamp,
    membershipCurrent: membership?.current }
}

function withPreparedMembership(workspace: SemanticWorkspaceView,
  prepared: ReadinessCatalogPreparation | undefined): SemanticWorkspaceView {
  return prepared?.membershipCurrent ? { ...workspace, [WORKSPACE_MEMBERSHIP_PROOF]: prepared.membershipCurrent } : workspace
}

/** Ordinary queries may refresh an existing explicit session, never create a cold one. */
export function refreshInteractiveReadiness(documents: SemanticDocumentStore,
  engines: SemanticTypeEngineRegistry, workspace: SemanticWorkspaceView, catalogPreparation?: ReadinessCatalogPreparation): void {
  const original = workspace[WORKSPACE_CATALOG_STAMP]
  const admitted = catalogPreparation?.catalogStamp
  // A second prepare may scan again. It cannot replace the first admission receipt.
  if (admitted && admitted.revision !== null && (!original
    || admitted.canonicalRootId !== original.canonicalRootId || admitted.revision !== original.revision)) {
    throw new SemanticInputUnavailableError()
  }
  if (!engines.needsReadinessRootRefresh(workspace)) return
  const originalMembership = catalogPreparation?.membershipCurrent
  if (originalMembership) retainPreparedSourceDelivery(originalMembership, () => {
    if (!originalMembership()) throw new SemanticInputUnavailableError()
  })
  const captured = original !== undefined && original.revision !== null
  // A live compiler can outlive the bounded catalog cache. With no early change,
  // preserve its conservative existing path rather than creating a permanent denial.
  if (!captured && catalogPreparation?.changed) throw new SemanticInputUnavailableError()
  const complete = documents.prepareRoot(workspace.rootPath)
  const refreshed = complete?.[WORKSPACE_CATALOG_STAMP]
  // Only actual pre-capture reconciliation owns this extra fence. Without it,
  // retain the original lazy catch-up path; an unchanged early scan still owns the fence.
  if (catalogPreparation && captured && (!refreshed || original.canonicalRootId !== refreshed.canonicalRootId
    || original.revision !== refreshed.revision)) throw new SemanticInputUnavailableError()
  if (complete?.projectMembership?.status === "complete") engines.semanticReadiness(complete, "query")
}

/** Existing query preparation, with complete root certification only for an explicit session. */
export function prepareInteractiveContext(documents: SemanticDocumentStore, engines: SemanticTypeEngineRegistry,
  projects: ProjectResolverPort, document: DocumentSnapshot, position: TextPosition, options: {
    readonly includeWorkspaceFiles: boolean | "definition-fallback"
    readonly projectRootProfile: "closure" | "current"
    readonly additionalSemanticRoots: readonly string[]
    readonly certifyReadiness: boolean | "query-inputs"
    readonly requireGroup?: boolean
  }) {
  let { projectRootProfile } = options
  const { additionalSemanticRoots } = options
  const certifyReadiness = options.certifyReadiness !== false, refreshReadiness = options.certifyReadiness === true
  const includeWorkspaceFiles = options.includeWorkspaceFiles !== false
  const project = document.source?.kind === "disk" ? undefined : projects.projectFor(document.uri)
  // An incomplete catalog cannot authorize original/full scope, but must not
  // revoke an already legal document-local model (e.g. prepareCallHierarchy).
  if (!includeWorkspaceFiles && documents.membershipFor(fileURLToPath(document.source?.kind === "disk" ? document.source.rootUri : project!.rootUri)).status === "partial") projectRootProfile = "current"
  if (options.includeWorkspaceFiles === "definition-fallback") {
    const rootUri = document.source?.kind === "disk" ? document.source.rootUri : projects.projectFor(document.uri).rootUri
    if (documents.hasCurrentCapacityFailure(fileURLToPath(rootUri))) throw new SemanticInputUnavailableError()
  }
  if (document.source?.kind === "disk") {
    const prepared = prepareSourceWorkspace(documents, { kind: "disk", uri: document.uri,
      text: document.text, workspaceId: document.workspaceId, workspaceRootUri: document.source.rootUri }, position, includeWorkspaceFiles,
      root => prepareReadinessCatalog(documents, engines, root, certifyReadiness
        && (includeWorkspaceFiles || projectRootProfile === "current" || !engines.hasSemanticGroups(root)),
        includeWorkspaceFiles))
    const workspace = interactiveWorkspace(prepared.workspace, prepared.position.path,
      includeWorkspaceFiles, projectRootProfile, additionalSemanticRoots)
    if (refreshReadiness && (includeWorkspaceFiles || projectRootProfile === "current"
      || !engines.hasSemanticGroups(workspace.rootPath))) refreshInteractiveReadiness(documents, engines, workspace, prepared.catalogPreparation)
    return { engine: options.requireGroup ? engines.prepareInteractive(workspace, () => documents.membershipFor(workspace.rootPath), certifyReadiness, true)
      : includeWorkspaceFiles || projectRootProfile === "current" && !engines.hasOperationScopes(workspace.rootPath, prepared.position.path) ? engines.prepare(workspace)
      : engines.prepareInteractive(workspace, () => documents.membershipFor(workspace.rootPath), certifyReadiness), position: prepared.position }
  }
  const workspace = project!
  const legacyPosition = toLegacyPosition(document, position, workspace)
  const catalogPreparation = prepareReadinessCatalog(documents, engines, legacyPosition.workspaceRoot!,
    certifyReadiness && (includeWorkspaceFiles || projectRootProfile === "current"
      || !engines.hasSemanticGroups(legacyPosition.workspaceRoot!)), includeWorkspaceFiles)
  const prepared = withPreparedMembership(prepareInteractiveWorkspace(documents, legacyPosition,
    includeWorkspaceFiles, projectRootProfile, additionalSemanticRoots), catalogPreparation)
  if (refreshReadiness && (includeWorkspaceFiles || projectRootProfile === "current"
    || !engines.hasSemanticGroups(prepared.rootPath))) refreshInteractiveReadiness(documents, engines, prepared, catalogPreparation)
  const engine = options.requireGroup ? engines.prepareInteractive(prepared, () => documents.membershipFor(prepared.rootPath), certifyReadiness, true)
    : includeWorkspaceFiles || projectRootProfile === "current" && !engines.hasOperationScopes(prepared.rootPath, legacyPosition.path) ? engines.prepare(prepared)
    : engines.prepareInteractive(prepared, () => documents.membershipFor(prepared.rootPath), certifyReadiness)
  return { engine, position: legacyPosition }
}

/** Adapt public UTF-16 positions while keeping disk snapshots out of overlay version checks. */
export function toLegacyPosition(document: DocumentSnapshot, position: TextPosition,
  workspace: WorkspaceDescriptor): SemanticDocumentPosition {
  return {
    path: fileURLToPath(document.uri),
    line: position.line + 1,
    column: position.character + 1,
    ...(document.source?.kind === "disk" ? {} : { documentVersion: document.version }),
    workspaceRoot: fileURLToPath(workspace.rootUri),
  }
}

/** Existing open/disk source ownership, independent of any compiler context. */
export function prepareSourceWorkspace(documents: SemanticDocumentStore, source: SemanticCallHierarchySource,
  position: TextPosition, includeWorkspaceFiles: boolean, beforeCapture?: (rootPath: string) => ReadinessCatalogPreparation | undefined) {
  const documentUri = source.kind === "open" ? source.document.uri : source.uri
  const workspaceRoot = fileURLToPath(source.workspaceRootUri)
  const legacyPosition: SemanticDocumentPosition = {
    path: fileURLToPath(documentUri), line: position.line + 1, column: position.character + 1,
    workspaceRoot, ...(source.kind === "open" ? { documentVersion: source.document.version } : {}),
  }
  if (source.kind === "open") documents.sync({ path: legacyPosition.path, content: source.document.text,
    documentVersion: source.document.version, workspaceRoot })
  const catalogPreparation = beforeCapture?.(workspaceRoot)
  const capture = () => source.kind === "open" ? documents.prepare(legacyPosition, includeWorkspaceFiles)
    : documents.prepareDiskSnapshot(legacyPosition, source.text, includeWorkspaceFiles)
  const workspace = withPreparedMembership(includeWorkspaceFiles ? prepareCompleteProjectWorkspace(documents, capture) : capture(), catalogPreparation)
  return { workspace, position: legacyPosition, catalogPreparation }
}

/** Retry unknown full scope through its existing owner before projecting interactive roots. */
export function prepareInteractiveWorkspace(
  documents: SemanticDocumentStore,
  position: SemanticDocumentPosition,
  includeWorkspaceFiles: boolean,
  projectRootProfile: "closure" | "current",
  additionalSemanticRoots: readonly string[] = [],
): SemanticWorkspaceView {
  const capture = () => documents.prepare(position, includeWorkspaceFiles)
  const workspace = includeWorkspaceFiles ? prepareCompleteProjectWorkspace(documents, capture) : capture()
  return interactiveWorkspace(workspace, position.path, includeWorkspaceFiles,
    projectRootProfile, additionalSemanticRoots)
}

/** Project-root projection only; source and overlay authority remain with the document store. */
export function interactiveWorkspace(
  workspace: SemanticWorkspaceView,
  currentPath: string,
  includeWorkspaceFiles: boolean,
  projectRootProfile: "closure" | "current",
  additionalSemanticRoots: readonly string[] = [],
): SemanticWorkspaceView {
  if (includeWorkspaceFiles) { assertCompleteProjectMembership(workspace); return workspace }
  if (projectRootProfile !== "current") return workspace
  const roots = new Set([path.resolve(currentPath)])
  for (const document of workspace.documents) {
    if (document.overlay) roots.add(path.resolve(document.path))
  }
  for (const root of additionalSemanticRoots) roots.add(path.resolve(root))
  return { ...workspace, semanticRootPaths: [...roots].sort() }
}

/** Call hierarchy retains its existing unconditional readiness-refresh eligibility. */
export function prepareCallHierarchyContext(documents: SemanticDocumentStore, engines: SemanticTypeEngineRegistry,
  source: SemanticCallHierarchySource, position: TextPosition, includeWorkspaceFiles: boolean,
  projectRootProfile: "closure" | "current") {
  const prepared = prepareSourceWorkspace(documents, source, position, includeWorkspaceFiles,
    root => prepareReadinessCatalog(documents, engines, root, true,
      includeWorkspaceFiles))
  refreshInteractiveReadiness(documents, engines, prepared.workspace, prepared.catalogPreparation)
  if (!includeWorkspaceFiles && documents.membershipFor(prepared.workspace.rootPath).status === "partial") projectRootProfile = "current"
  return {
    engine: includeWorkspaceFiles || projectRootProfile === "current" ? engines.prepare(interactiveWorkspace(
      prepared.workspace, prepared.position.path, includeWorkspaceFiles, projectRootProfile))
      : engines.prepareInteractive(prepared.workspace, () => documents.membershipFor(prepared.workspace.rootPath)),
    position: prepared.position,
  }
}
