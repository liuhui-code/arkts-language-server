import path from "node:path"
import type { LocalPackageResolver } from "../sdk/local-package-resolver.js"
import type { SemanticCoordinator } from "../../semantic/coordinator/semantic-coordinator.js"
import { qualifiedSourceUnit } from "../../project/semantic-unit-qualification.js"
import type { WorkspaceEngineEntry } from "./type-workspace-entry.js"
import type { ProjectFileAccessPort, ProjectMembershipSnapshot, SemanticWorkspaceView } from "../workspace/document-store.js"
import { WORKSPACE_MEMBERSHIP_PROOF, WORKSPACE_CATALOG_STAMP } from "../workspace/semantic-workspace-view.js"
import { SemanticInputUnavailableError } from "./typescript-query-inputs.js"
import { sameResolvedPath } from "../../project/path-identity.js"

/** A single legal module may use its already observed broader model. This is
 * advisory routing only; normal prepare and current/final fences remain raw. */
export function hasPreparedOriginalOwner(root: string | undefined, file: string | undefined,
  coordinator: SemanticCoordinator<WorkspaceEngineEntry>, resolver: LocalPackageResolver, access?: ProjectFileAccessPort): boolean {
  if (!root || !file) return false
  const engine = coordinator.peek(path.resolve(root))?.engine
  if (!engine?.hasCompleteSdkCoverage() || !engine.coversOriginalScope(file)) return false
  const membership = access?.membershipFor?.(root)
  if (membership?.status !== "complete" || !access?.captureSourceIdentityProof?.(root, membership.revision)) return false
  const model = resolver.projectFor(root), graph = model.semanticGraph()
  return graph.complete && graph.units.length === 1 && qualifiedSourceUnit(model, file) !== undefined
}

/** Choosing the broader model also chooses its complete original membership
 * proof. A projected owner's existence must not suppress this current/final pair. */
export function preparedOriginalWorkspace(workspace: SemanticWorkspaceView,
  coordinator: SemanticCoordinator<WorkspaceEngineEntry>, resolver: LocalPackageResolver,
  access?: ProjectFileAccessPort, readMembership?: () => ProjectMembershipSnapshot): SemanticWorkspaceView | undefined {
  if (!hasPreparedOriginalOwner(workspace.rootPath, workspace.state.path, coordinator, resolver, access)) return undefined
  const engine = coordinator.peek(path.resolve(workspace.rootPath))!.engine
  if (workspace.semanticRootPaths?.some(file => !engine.coversOriginalScope(file))) return undefined
  const membership = workspace.projectMembership ?? readMembership?.()
  const proof = membership?.status === "complete" && access?.captureSourceIdentityProof?.(workspace.rootPath, membership.revision)
  if (!proof) return undefined
  const captured = workspace[WORKSPACE_CATALOG_STAMP]
  if (!sameResolvedPath(proof.catalogStamp.canonicalRootId, workspace.canonicalRootId)
    || captured?.revision != null && captured.revision !== membership.revision) throw new SemanticInputUnavailableError()
  if (!proof.current()) throw new SemanticInputUnavailableError()
  return { ...workspace, semanticRootPaths: undefined, projectMembership: membership, [WORKSPACE_MEMBERSHIP_PROOF]: () => proof.current() }
}
