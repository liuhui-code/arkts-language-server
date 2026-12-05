import type { DocumentSnapshot } from "../contracts/document.js"
import type { SemanticTypeEngineRegistry } from "../core/types/type-engine.js"
import { toFilePath } from "./semantic-worker-file-identity.js"
import type { SemanticTypeQueryContext } from "../core/types/type-engine-contract.js"
import { withSynchronousInputPreparation } from "../project/request-input-validation.js"
import { SemanticGroupPreparationUnavailableError } from "../core/types/semantic-groups.js"

/** The same synchronous admission/final proof window as an interactive query. */
export function prepareOpenedGroup(document: DocumentSnapshot, signal: AbortSignal | undefined,
  engines: Pick<SemanticTypeEngineRegistry, "hasSemanticGroups" | "hasOperationScopes"> & Partial<Pick<SemanticTypeEngineRegistry, "hasPreparedOriginalScope">>,
  prepare: () => Pick<SemanticTypeQueryContext, "prepareForQueries">, original = false): boolean {
  return withSynchronousInputPreparation(() => {
    checkpoint(signal)
    const root = toFilePath(document.workspaceId), file = toFilePath(document.uri)
    if (!root || !file || !original && (!engines.hasSemanticGroups(root) || !engines.hasOperationScopes(root, file, true))) return false
    if (!original && engines.hasPreparedOriginalScope?.(root, file)) return false
    try { prepare().prepareForQueries() }
    catch (error) {
      if (!(error instanceof SemanticGroupPreparationUnavailableError) || error.reason !== "inapplicable") throw error
      return false // The Worker found no legal group; it did not warm another owner.
    }
    checkpoint(signal)
    return true
  })
}
function checkpoint(signal?: AbortSignal): void {
  if (signal?.aborted) throw signal.reason ?? new Error("Group preparation cancelled")
}
