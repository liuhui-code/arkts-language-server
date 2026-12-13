import { SemanticInputUnavailableError } from "../types/typescript-query-inputs.js"
import { CommittedMembershipInputs } from "./committed-membership-inputs.js"
import { canonicalWorkspaceRoot } from "./physical-path-identity.js"
import { refreshMembershipSnapshot } from "./project-membership-refresh.js"
import { validateCachedMembershipBeforeCapture, captureProjectIdentityProof } from "./project-membership-access.js"
import type { ProjectFileSetCacheEntry } from "./project-membership-catalog.js"
import type { WorkspaceContentChanges } from "./workspace-content-changes.js"
import type { SemanticOperationControl } from "./document-store.js"

interface MembershipPort {
  readonly entries: Map<string, ProjectFileSetCacheEntry>
  overlays(root: string): readonly string[]
  control(): SemanticOperationControl
  scan(root: string): ProjectFileSetCacheEntry
  nextRevision(): number
  invalidate(paths: readonly string[]): Map<string, Map<string, Set<string>>>
  changes(): WorkspaceContentChanges
  publish(root: string, entry: ProjectFileSetCacheEntry): void
  overlayState(): { current(): boolean }
  generation(): number
  resolutionGeneration(): number
  namespaceGeneration(): number
  namespaceChanged(): void
}

/** The Store owns catalog publication and versions; this port owns their access boundaries. */
export class WorkspaceMembershipAccess {
  private readonly inputs: CommittedMembershipInputs
  constructor(private readonly port: MembershipPort) { this.inputs = new CommittedMembershipInputs(port) }

  observe(rootPath: string) { return this.inputs.capture(rootPath, canonicalWorkspaceRoot(rootPath)) }
  version(canonicalRootId: string) { return this.inputs.version(canonicalRootId) }

  refresh(rootPath: string) {
    const p = this.port
    p.control().checkpoint()
    const root = canonicalWorkspaceRoot(rootPath)
    const input = this.inputs.capture(rootPath, root)
    if (input?.current()) {
      const entry = p.entries.get(root)!
      // Register the original producer before graph derivation. Snapshot mode
      // certifies the committed version here, never fabricates physical observations.
      if (!entry.completeProof?.current(entry, p.overlays(root), p.control())) throw new SemanticInputUnavailableError()
      return { changed: false, removedPaths: [],
        catalogStamp: Object.freeze({ canonicalRootId: root, revision: input.revision }) }
    }
    return refreshMembershipSnapshot(root, {
      previous: p.entries.get(root), scan: (scanRoot = rootPath) => p.scan(scanRoot),
      nextRevision: () => p.nextRevision(), checkpoint: () => p.control().checkpoint(), changes: p.changes(),
      invalidate: paths => p.invalidate(paths), publish: current => p.publish(root, current),
      observedNamespaceChange: () => p.namespaceChanged(),
    })
  }

  validate(root: string) {
    const p = this.port
    this.observe(root)
    return validateCachedMembershipBeforeCapture(root, p.entries, value => p.overlays(value), p.control(),
      () => this.refresh(root), () => p.scan(root))
  }

  capture(root: string, revision: number) {
    const p = this.port
    this.observe(root)
    return captureProjectIdentityProof(root, revision, p.entries, value => p.overlays(value), p.control())
  }
}
