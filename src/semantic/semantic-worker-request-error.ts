import { SemanticScopePreparationRequired } from "../core/types/semantic-scope-preparation.js"
import { PreparedScopeHandoffPending } from "../core/types/prepared-scope-residency.js"
import { SemanticGroupPreparationUnavailableError } from "../core/types/semantic-groups.js"
import { IncompleteImplementationError } from "../core/types/typescript-implementation-query.js"
import { SemanticInputUnavailableError, SemanticResultInvalidatedError } from "../core/types/typescript-query-inputs.js"
import { readSemanticWorkerCancellationState, SemanticWorkerCancelState,
  type SemanticWorkerErrorCode } from "./worker-protocol.js"

/** Compiler-aware classification stays in the semantic isolate, never its Host. */
export function workerRequestErrorCode(cell: SharedArrayBuffer, error: unknown): SemanticWorkerErrorCode {
  const state = readSemanticWorkerCancellationState(cell)
  return state === SemanticWorkerCancelState.clientCancelled ? "client-cancelled"
    : state === SemanticWorkerCancelState.contentModified ? "content-modified"
      : state === SemanticWorkerCancelState.supervisorDisposing ? "worker-unavailable"
        : error instanceof PreparedScopeHandoffPending ? "preparation-pending"
        : error instanceof SemanticScopePreparationRequired ? error.scope === "group" ? "group-preparation-required" : error.scope === "current" ? "document-preparation-required" : "scope-preparation-required"
        : error instanceof SemanticResultInvalidatedError ? "content-modified"
          : error instanceof IncompleteImplementationError || error instanceof SemanticInputUnavailableError || error instanceof SemanticGroupPreparationUnavailableError
          ? "workspace-incomplete" : "internal-error"
}
