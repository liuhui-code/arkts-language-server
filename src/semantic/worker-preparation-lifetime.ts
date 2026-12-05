import { createSemanticWorkerCancellationCell, cancelSemanticWorkerRequest, SemanticWorkerCancelState } from "./worker-protocol.js"

/** The producer and each logical query own independent references. No TTL,
 * fresh-input authority or recovery permission is carried by this cell. */
export class WorkerPreparationLifetime {
  readonly cell = createSemanticWorkerCancellationCell()
  private users = 1
  private ended = false
  constructor(private readonly onEnd: () => void) {}
  retain(): () => void {
    if (this.ended) return () => {}
    this.users++
    let released = false
    return () => { if (!released) { released = true; this.release() } }
  }
  release(): void { if (!this.ended && --this.users === 0) this.revoke() }
  revoke(): void {
    if (this.ended) return
    this.ended = true
    cancelSemanticWorkerRequest(this.cell, SemanticWorkerCancelState.supervisorDisposing)
    this.onEnd()
  }
}

/** Released on every logical-query terminal, including independent cancellation. */
export class WorkerPreparationConsumer {
  private readonly releases = new Map<WorkerPreparationLifetime, () => void>()
  retain(lifetime: WorkerPreparationLifetime): void {
    if (!this.releases.has(lifetime)) this.releases.set(lifetime, lifetime.retain())
  }
  dispose(): void { for (const release of this.releases.values()) release(); this.releases.clear() }
}
