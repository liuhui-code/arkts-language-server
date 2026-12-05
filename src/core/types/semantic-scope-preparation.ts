import { AsyncLocalStorage } from "node:async_hooks"

export const UNPROVEN_GLOBAL_INPUTS = Symbol("unprovenGlobalInputs")
export const SEMANTIC_GROUP_OWNER = Symbol("semanticGroupOwner")
const execution = new AsyncLocalStorage<{ readonly business: boolean; readonly batches: WeakMap<object, { group: string; trimmed: boolean }> }>()
/** Internal handoff, never a semantic answer or a reason to recover a Worker. */
export class SemanticScopePreparationRequired extends Error {
  constructor(readonly scope: "original" | "group" | "current") { super("Query scope requires preparation") }
}
export function withSemanticScopeAdmission<T>(business: boolean, run: () => T): T {
  return execution.run({ business, batches: new WeakMap() }, run)
}
export function semanticScopeAdmissionActive(): boolean { return execution.getStore()?.business === true }
export function assertPreparedSemanticScope(covered: () => boolean, scope: "original" | "group" | "current",
  owner?: object, boundedScope?: string, beforeHandoff?: () => void): void {
  const command = execution.getStore()
  if (!command?.business) return
  const previous = owner && command.batches.get(owner)
  // An explicit bounded-batch trim may rebuild only the already admitted
  // bounded owner in this command. It grants no original/global preparation.
  if (!covered() && !(boundedScope && previous?.group === boundedScope && previous.trimmed)) {
    beforeHandoff?.()
    throw new SemanticScopePreparationRequired(scope)
  }
  if (owner && boundedScope) command.batches.set(owner, { group: boundedScope, trimmed: false })
}
export function trimPreparedCompletion(owner: { trim(): void }): void {
  owner.trim()
  const batch = execution.getStore()?.batches.get(owner)
  if (batch) batch.trimmed = true
}
