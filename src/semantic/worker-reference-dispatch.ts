import { AsyncLocalStorage } from "node:async_hooks"
import type { StructuredLogger } from "../observability/logger.js"
import { readSemanticWorkerCancellationState, SemanticWorkerCancelState } from "./worker-protocol.js"

/** Detached references may await a verifier while interactive commands run.
 * Once cancelled, let their existing callbacks drain before another synchronous
 * command can starve that drain. The parent's original deadlines still apply. */
export class WorkerReferenceDispatch {
  private readonly traces = new AsyncLocalStorage<string | undefined>()
  private readonly pending = new Map<Promise<void>, SharedArrayBuffer>()
  activeTrace: string | undefined

  trace<T>(traceId: string | undefined, run: () => T): T { return this.traces.run(traceId, run) }

  fields(event: string, fields: Parameters<StructuredLogger["info"]>[1]) {
    const traceId = this.traces.getStore()
    return traceId && event.startsWith("references.") ? { ...fields, traceId } : fields
  }

  start(cell: SharedArrayBuffer, traceId: string | undefined, run: () => Promise<void>): Promise<void> {
    this.activeTrace = traceId
    const task = run()
    this.pending.set(task, cell)
    void task.finally(() => {
      this.pending.delete(task)
      if (this.activeTrace === traceId) this.activeTrace = undefined
    }).catch(() => {})
    return task
  }

  async drainCancelled(): Promise<void> {
    await Promise.all([...this.pending].filter(([, cell]) =>
      readSemanticWorkerCancellationState(cell) !== SemanticWorkerCancelState.active).map(([task]) => task))
  }
}
