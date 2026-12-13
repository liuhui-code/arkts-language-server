import { isNativeCompleteMembershipProof } from "./complete-membership-proof.js"
import type { ProjectFileSetCacheEntry } from "./project-membership-catalog.js"
import { committedQueryInputs, isCommittedQuery, registerCommittedInputs,
  type CommittedQueryInputs } from "../../project/committed-query-inputs.js"

interface InputsPort {
  readonly entries: ReadonlyMap<string, ProjectFileSetCacheEntry>
  overlayState(): { current(): boolean }
  generation(): number
  resolutionGeneration(): number
  namespaceGeneration(): number
}

/** Reuses Store/overlay/resolver versions. No second mutation log or retained source bodies. */
export class CommittedMembershipInputs {
  private readonly values = new WeakMap<ProjectFileSetCacheEntry, CommittedQueryInputs>()
  constructor(private readonly port: InputsPort) {}

  capture(lexical: string, root: string): CommittedQueryInputs | undefined {
    if (!isCommittedQuery()) return undefined
    const input = this.version(root)
    if (input) registerCommittedInputs(lexical, root, this.port.entries.get(root)!.completeProof!, input)
    return input
  }

  /** Producer metadata only; strict preparation cannot register snapshot authority. */
  version(root: string): CommittedQueryInputs | undefined {
    const p = this.port, entry = p.entries.get(root), proof = entry?.completeProof
    if (entry?.status !== "complete" || !proof || !isNativeCompleteMembershipProof(proof) || proof.invalidated) return undefined
    let input = this.values.get(entry)
    if (!input?.current()) {
      const revision = entry.revision, overlay = p.overlayState()
      const generation = p.generation(), resolution = p.resolutionGeneration(), namespaces = p.namespaceGeneration()
      input = committedQueryInputs(entry, revision, () => p.entries.get(root) === entry
        && entry.revision === revision && entry.completeProof === proof && !proof.invalidated
        && overlay.current() && p.generation() === generation && p.resolutionGeneration() === resolution
        && p.namespaceGeneration() === namespaces,
      () => proof.invalidate())
      this.values.set(entry, input)
    }
    return input
  }
}
