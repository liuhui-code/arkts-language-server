import path from "node:path"
import { resolvedPathIdentity } from "../../project/path-identity.js"

interface ScopePathMetadata {
  readonly entries: readonly (readonly [identity: string, file: string])[]
  readonly byIdentity: ReadonlyMap<string, string>
  select(accepts: (file: string, identity: string) => boolean): readonly string[]
}

// Derived lexical metadata only. Weak ownership follows the immutable group
// list; no content, filesystem observations, Program or validity is retained.
const immutable = new WeakMap<readonly string[], ScopePathMetadata>()

export function scopePathMetadata(paths: readonly string[]): ScopePathMetadata {
  const frozen = Object.isFrozen(paths)
  const retained = frozen ? immutable.get(paths) : undefined
  if (retained) return retained
  const entries = Object.freeze(paths.map(file => Object.freeze([resolvedPathIdentity(file), file] as const)))
  const metadata = fromEntries(entries)
  // A relative spelling depends on cwd. Mutable callers retain fresh derivation,
  // including duplicate aliases and the original Map's last-spelling rule.
  if (frozen && paths.every(file => path.isAbsolute(file))) immutable.set(paths, metadata)
  return metadata
}

/** Group classification already owns these identities; keep the same spelling
 * and order without normalizing them again in the first query. */
function fromEntries(entries: ScopePathMetadata["entries"]): ScopePathMetadata {
  return Object.freeze({ entries: Object.freeze(entries), byIdentity: new Map(entries),
    select(accepts: (file: string, identity: string) => boolean) {
      const selected = entries.filter(([identity, file]) => accepts(file, identity))
      const paths = Object.freeze(selected.map(([, file]) => file))
      if (paths.every(file => path.isAbsolute(file))) immutable.set(paths, fromEntries(selected))
      return paths
    } })
}
