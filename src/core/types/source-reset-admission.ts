import path from "node:path"
import type { RetainedConfigurationProof } from "../../project/loaded-configuration-witness.js"
import type { SemanticCoordinator } from "../../semantic/coordinator/semantic-coordinator.js"
import type { WorkspaceEngineEntry } from "./type-workspace-entry.js"
import { canonicalTypeEngineOwner } from "./type-context-reset.js"
import { SemanticInputUnavailableError } from "./typescript-query-inputs.js"

// Successful replacements release their capsule immediately. Failed replacements
// retain complete input evidence, never an old LS/Program, until configuration reload.

export class SourceResetAdmissions {
  private readonly pending = new Map<string, { root: string; proof: RetainedConfigurationProof }>()
  private configured = new WeakSet<WorkspaceEngineEntry>()
  private readonly refreshIntent = new Map<string, string>()

  begin(contextId: string, root: string, previous: WorkspaceEngineEntry | undefined,
    reason: string | undefined, checkpoint: () => void): RetainedConfigurationProof | undefined {
    if (reason === "canonical-owner-change") this.refreshIntent.delete(contextId)
    else if (reason && previous?.engine.hasReadinessRefreshIntent()) this.refreshIntent.set(contextId, root)
    let retained = this.pending.get(contextId)
    if (previous && this.configured.has(previous)) {
      this.complete(contextId, retained?.proof)
      return undefined
    }
    if (!retained && previous && (reason === "content-revision-change"
      || reason === "document-store-reset" || reason === "reset-epoch-change"
      || reason === "resolution-generation-change" || reason === "unnotified-resolution-change")) {
      const proof = previous.engine.captureConfigurationBeforeSourceReset(checkpoint)
      if (proof) {
        retained = { root, proof }
        this.pending.set(contextId, retained)
      }
    }
    this.assertCurrent(retained?.proof, checkpoint)
    return retained?.proof
  }

  hasPending(contextId: string): boolean { return this.pending.has(contextId) }
  hasRefreshIntent(contextId: string): boolean { return this.refreshIntent.has(contextId) }
  consumeRefreshIntent(contextId: string): void { this.refreshIntent.delete(contextId) }

  assertCurrent(proof: RetainedConfigurationProof | undefined, checkpoint: () => void): void {
    if (proof && !proof.current(checkpoint)) throw new SemanticInputUnavailableError()
  }

  complete(contextId: string, proof: RetainedConfigurationProof | undefined): void {
    const retained = this.pending.get(contextId)
    if (!retained || retained.proof !== proof) return
    this.pending.delete(contextId)
  }

  /** A real configuration watcher event, not a source reset reason, authorizes new input loads. */
  configurationChanged(rootPath: string, coordinator: SemanticCoordinator<WorkspaceEngineEntry>): void {
    const root = canonicalTypeEngineOwner(rootPath), lexical = path.resolve(rootPath)
    coordinator.forEachContext((entry, id) => {
      if (entry.ownerId === root || id === lexical) this.configured.add(entry)
    })
    for (const [id, owner] of this.refreshIntent) if (owner === root || owner === lexical) this.refreshIntent.delete(id)
    for (const [id, retained] of this.pending) {
      if (retained.root === root || retained.root === lexical) this.complete(id, retained.proof)
    }
  }

  allowsConfigurationReload(entry: WorkspaceEngineEntry | undefined): boolean { return entry !== undefined && this.configured.has(entry) }

  consumeConfiguration(entry: WorkspaceEngineEntry | undefined): void { if (entry) this.configured.delete(entry) }

  clear(): void { this.pending.clear(); this.refreshIntent.clear(); this.configured = new WeakSet() }
}
