import { WorkerPreparationLifetime, type WorkerPreparationConsumer } from "./worker-preparation-lifetime.js"
/** Original-scope demand is owned by the existing project preparation owner.
 * Waiter cancellation never cancels a task another waiter can still need. */
export class WorkerScopePreparation {
  private readonly revisions = new Map<string, object>()
  private readonly completed = new Map<string, { revision: object; generation: WeakRef<object> }>()
  private readonly tasks = new Map<string, { root: string; revision: object; generation: object | undefined;
    controller: AbortController; task: Promise<void>; lifetime: WorkerPreparationLifetime }>()
  private disposed = false
  constructor(private readonly onSettled: (root: string) => void = () => {}) {}
  get active(): boolean { return this.tasks.size > 0 }
  /** Explicit residency release permits a new demand without revoking active leases. */
  forgetCompleted(): void { this.completed.clear() }
  originalPrepared(root: string, generation: object | undefined): boolean {
    return this.prepared(root, generation, "original")
  }
  prepared(root: string, generation: object | undefined, scope: string): boolean {
    const hint = this.completed.get(root + "\n" + scope)
    return !!generation && hint?.generation.deref() === generation && hint.revision === this.revisions.get(root)
  }
  changed(root: string): void {
    for (const key of this.completed.keys()) if (key.startsWith(root + "\n")) this.completed.delete(key)
    this.revisions.set(root, {})
    for (const [key, task] of this.tasks) if (task.root === root) { task.controller.abort(stale()); task.lifetime.revoke(); this.tasks.delete(key) }
  }
  async join(root: string, generation: object | undefined, scope: string, prepare: (signal: AbortSignal, lifetime: SharedArrayBuffer) => Promise<void>,
    current: () => object | undefined, signal?: AbortSignal, consumer?: WorkerPreparationConsumer): Promise<void> {
    checkpoint(signal)
    if (this.disposed) throw stale()
    let revision = this.revisions.get(root)
    if (!revision) { revision = {}; this.revisions.set(root, revision) }
    const key = root + "\n" + scope
    let attempt = this.tasks.get(key)
    if (attempt && attempt.generation !== generation) { this.changed(root); revision = this.revisions.get(root)!; attempt = undefined }
    if (!attempt) {
      this.completed.delete(key)
      const controller = new AbortController(), input = revision
      const lifetime = new WorkerPreparationLifetime(() => {
        if (this.tasks.get(key)?.lifetime === lifetime) this.tasks.delete(key)
        this.onSettled(root)
      })
      const task = prepare(controller.signal, lifetime.cell).then(() => {
        if (this.disposed || this.revisions.get(root) !== input || current() !== generation) throw stale()
        if (generation) this.completed.set(key, { revision: input, generation: new WeakRef(generation) })
      }).finally(() => lifetime.release())
      attempt = { root, revision, generation, controller, task, lifetime }
      this.tasks.set(key, attempt)
      void task.catch(() => {})
    }
    consumer?.retain(attempt.lifetime)
    await wait(attempt.task, signal)
  }
  dispose(): void {
    this.disposed = true
    for (const task of this.tasks.values()) { task.controller.abort(Object.assign(new Error("Scope owner disposed"), { kind: "shutdown" })); task.lifetime.revoke() }
    this.tasks.clear(); this.revisions.clear(); this.completed.clear()
  }
}
function stale(): Error { return Object.assign(new Error("Scope preparation input changed"), { code: "content-modified", kind: "content-modified" }) }
function checkpoint(signal?: AbortSignal): void { if (signal?.aborted) throw signal.reason ?? stale() }
async function wait(task: Promise<void>, signal?: AbortSignal): Promise<void> {
  checkpoint(signal)
  if (!signal) return task
  let cancel: (() => void) | undefined
  try {
    await Promise.race([task, new Promise<never>((_, reject) => {
      cancel = () => reject(signal.reason ?? stale())
      signal.addEventListener("abort", cancel, { once: true })
      if (signal.aborted) cancel()
    })])
    checkpoint(signal)
  } finally { if (cancel) signal.removeEventListener("abort", cancel) }
}
