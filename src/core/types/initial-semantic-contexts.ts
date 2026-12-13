import type { SemanticWorkspaceView } from "../workspace/document-store.js"
import type { SemanticCoordinator } from "../../semantic/coordinator/semantic-coordinator.js"
import { initialPreparationActive, withDeferredInitialSdkExports } from "../../semantic/coordinator/initial-preparation.js"
import type { SemanticGroups } from "./semantic-groups.js"
import type { WorkspaceEngineEntry } from "./type-workspace-entry.js"
import { runWithSemanticLease } from "./semantic-query-lease.js"

/** SDK syntax is shared; initialization project texts are never implicit query roots. */
export function prepareInitialSemanticContexts(workspace: SemanticWorkspaceView, groups: SemanticGroups,
  limit: number, coordinator: SemanticCoordinator<WorkspaceEngineEntry>,
  prepare: (workspace: SemanticWorkspaceView, id: string) => void,
  configurationReloadAllowed: (id: string) => boolean): void {
  const initial = initialPreparationActive()
  const sdkId = groups.root(workspace), reconfigure = configurationReloadAllowed(sdkId)
  if (!initial && !reconfigure && groups.hasOperationScopes(workspace.canonicalRootId)) return
  const synchronize = (id: string) => runWithSemanticLease(coordinator, id, entry =>
      entry.engine.withRequestModuleResolution(() => entry.engine.measureCompilerReadiness()), true)
  // SDK/standard-library syntax is prepared in its own original root owner.
  // An already known SDK refusal cannot require a doomed full-project warmup.
  // The real catalog remains complete; the later report remains honestly partial.
  if (!initial && !reconfigure && !groups.hasPendingOperationScopes(workspace.canonicalRootId)
    && coordinator.peek(sdkId)?.engine.hasCompleteSdkCoverage()) return
  // A witnessed configuration reload retires routing policy as well as compiler
  // state. Keep only a resumable facts draft; never leave the old policy usable.
  if (reconfigure) groups.retireOperationScopes(workspace.canonicalRootId)
  prepare({ ...workspace, documents: [], semanticRootPaths: [] }, sdkId)
  const completeSdk = runWithSemanticLease(coordinator, sdkId, entry => entry.engine.hasCompleteSdkCoverage(), false)
  const profile = () => runWithSemanticLease(coordinator, sdkId, entry => entry.engine.withRequestModuleResolution(() => ({
    ...entry.engine.projectSyntaxProfile(true), configuration: entry.engine.captureConfigurationBeforeSourceReset() })), true)
  if (workspace.projectMembership?.status !== "complete" || !completeSdk) {
    synchronize(sdkId)
    if (workspace.projectMembership?.status === "complete") groups.prepareOperationWorkspace(workspace, profile, false)
    return
  }
  groups.prepareOperationWorkspace(workspace, profile, true)
  if (initial) groups.prepareInitial(workspace, limit, group => {
    if (group.workspace.semanticRootPaths?.length) {
      prepare(group.workspace, group.id); synchronize(group.id)
    } else withDeferredInitialSdkExports(() => prepare(group.workspace, group.id))
  })
}
