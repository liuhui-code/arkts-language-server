import type { ConfigurationSourcePlan } from "./configuration-source-plan.js"
import { consumeScopeSourceDerivation, type ValidationDirectoryProof } from "./request-input-validation.js"

type DirectoryProvider = (directory: string) => ValidationDirectoryProof | undefined
const producers = new WeakMap<DirectoryProvider, (plan: ConfigurationSourcePlan) => boolean>()

/** Only the original complete member producer may supply its immutable source facts. */
export function registerScopeSourceDerivation(directory: DirectoryProvider,
  matches: (plan: ConfigurationSourcePlan) => boolean): void {
  producers.set(directory, matches)
}

function accepts(directory: DirectoryProvider, plan: ConfigurationSourcePlan): boolean {
  return producers.get(directory)?.(plan) === true
}

/** No validity is cached: every consumer matches its own original loaded identity.
 * Missing/legacy producers, final observations and actual loads keep their raw path. */
export function scopeSourceDerivationCurrent(plan: ConfigurationSourcePlan | undefined): boolean {
  return plan !== undefined && consumeScopeSourceDerivation(plan, accepts)
}
