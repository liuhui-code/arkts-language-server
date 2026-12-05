import type { SemanticCoordinator, SemanticManagedContext } from "../../semantic/coordinator/semantic-coordinator.js"
import { AsyncLocalStorage } from "node:async_hooks"
import { readSemanticWorkerCancellationState, SemanticWorkerCancelState } from "../../semantic/worker-protocol.js"
import { scopePathMetadata } from "./scope-path-metadata.js"
import { resolvedPathIdentity } from "../../project/path-identity.js"
import { fileURLToPath } from "node:url"

const preparation = new AsyncLocalStorage<{ cell: SharedArrayBuffer; exclusive: boolean } | undefined>()
export interface PreparedScope { readonly owner: object; readonly target: string; readonly root: string }
const retained = new Map<SharedArrayBuffer, Map<object, PreparedScope & { exclusive: boolean; release(): void }>>()
let reaper: ReturnType<typeof setInterval> | undefined
export function withPreparationLifetime<T>(cell: SharedArrayBuffer | undefined, run: () => T, exclusive = false): T {
  releaseEndedPreparations()
  return preparation.run(cell ? { cell, exclusive } : undefined, run)
}
/** A foreground original/current-scope handoff owns a short exclusivity window.
 * A diagnostic must defer, not change this owner's Program before its successor. */
export function preparedScopeBlocksBackground(rootUri: string): boolean {
  const root = resolvedPathIdentity(fileURLToPath(rootUri))
  for (const [cell, leases] of retained) if (active(cell)) for (const lease of leases.values())
    if (lease.exclusive && resolvedPathIdentity(lease.root) === root) return true
  return false
}
export class PreparedScopeHandoffPending extends Error {}
export function assertBackgroundPreparationAvailable(rootUri: string): void {
  if (preparedScopeBlocksBackground(rootUri)) throw new PreparedScopeHandoffPending("Foreground scope handoff is pending")
}
export function releasePreparedContexts(): void {
  for (const leases of retained.values()) for (const lease of leases.values()) lease.release()
  retained.clear(); if (reaper) clearInterval(reaper); reaper = undefined
}
function active(cell: SharedArrayBuffer): boolean {
  try { return readSemanticWorkerCancellationState(cell) === SemanticWorkerCancelState.active }
  catch { return false } // A malformed lifetime cannot keep an owner pinned.
}
export function releaseEndedPreparations(): void {
  for (const [cell, leases] of retained) if (!active(cell)) {
    for (const lease of leases.values()) lease.release()
    retained.delete(cell)
  }
  if (!retained.size && reaper) { clearInterval(reaper); reaper = undefined }
}
/** An active preparation lease reserves its admitted target as well as its
 * context. Background projection cannot remove it before the successor runs.
 * Only the operation proof's existing allowed domain may be retained. */
export function preparedScopeRoots(owner: object, roots: readonly string[] | undefined, allowedRoots?: readonly string[]): readonly string[] | undefined {
  if (!roots || !allowedRoots || !retained.size) return roots
  const missing = new Set<string>()
  for (const [cell, leases] of retained) if (active(cell)) for (const lease of leases.values()) {
    if (lease.owner === owner && !roots.includes(lease.target)) missing.add(lease.target)
  }
  if (!missing.size) return roots
  const allowed = scopePathMetadata(allowedRoots).byIdentity
  const extra = [...missing].filter(file => allowed.has(resolvedPathIdentity(file)))
  return extra.length ? [...roots, ...extra] : roots
}
export function retainPreparationContext<Context extends SemanticManagedContext>(coordinator: SemanticCoordinator<Context>, contextId: string,
  scope?: (context: Context) => PreparedScope): void {
  const command = preparation.getStore(), cell = command?.cell
  if (!cell || !scope || !active(cell)) return
  let leases = retained.get(cell)
  if (!leases) { leases = new Map(); retained.set(cell, leases) }
  const lease = coordinator.acquire(contextId, false)
  if (leases.has(lease.context)) lease.release()
  else leases.set(lease.context, { ...scope(lease.context), exclusive: command!.exclusive, release: lease.release })
  // Poll a monotonic ownership cell, not elapsed time or a new eviction policy.
  reaper ??= setInterval(releaseEndedPreparations, 25).unref()
}
