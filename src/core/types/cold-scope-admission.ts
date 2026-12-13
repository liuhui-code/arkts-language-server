import type { LocalPackageResolver } from "../sdk/local-package-resolver.js"
import type { ProjectFileAccessPort, SemanticWorkspaceView } from "../workspace/document-store.js"
import { WORKSPACE_MEMBERSHIP_PROOF } from "../workspace/semantic-workspace-view.js"
import { hasSourceConfigurationFailure } from "../../project/semantic-unit-qualification.js"
import { assertPreparedSourceDeliveries } from "../../project/request-input-validation.js"
import { assertCurrentOperationScope, OPERATION_SCOPE, type ScopedWorkspace } from "./operation-scope-execution.js"
import { assertPreparedSemanticScope, semanticScopeAdmissionActive, SEMANTIC_GROUP_OWNER, UNPROVEN_GLOBAL_INPUTS } from "./semantic-scope-preparation.js"
import { assertCurrentWorkspaceSources } from "./typescript-workspace-source-fence.js"
import { SemanticInputUnavailableError } from "./typescript-query-inputs.js"

/** No compiler owner exists: validate the offered input before demanding one.
 * A refusal must not construct a disposable empty language service first. */
export function admitColdScope(workspace: SemanticWorkspaceView, resolver: LocalPackageResolver,
  checkpoint: () => void, access?: ProjectFileAccessPort): void {
  if (!semanticScopeAdmissionActive()) return
  const view = workspace as ScopedWorkspace & { [SEMANTIC_GROUP_OWNER]?: string; [UNPROVEN_GLOBAL_INPUTS]?: boolean }
  // Configuration-only diagnostics still use their existing non-semantic path.
  if (view[UNPROVEN_GLOBAL_INPUTS] || hasSourceConfigurationFailure(resolver.projectFor(workspace.rootPath).scopeFor(workspace.state.path))) return
  const proof = view[OPERATION_SCOPE], group = view[SEMANTIC_GROUP_OWNER]
  const current = !proof && !group && workspace.semanticRootPaths !== undefined
  assertPreparedSemanticScope(() => false, group ? "group" : current ? "current"
    : workspace.projectMembership?.status === "complete" ? "original" : "current", undefined, undefined, () => {
    assertCurrentWorkspaceSources(workspace, checkpoint, access)
    // There is no new engine/options to compare yet. Admit this original proof;
    // actual preparation still checks its compiler profile before any answer.
    if (proof) assertCurrentOperationScope(view, JSON.parse(proof.options))
    if (workspace[WORKSPACE_MEMBERSHIP_PROOF]?.() === false) throw new SemanticInputUnavailableError()
    assertPreparedSourceDeliveries()
  })
}
