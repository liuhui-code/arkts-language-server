import type { DocumentSnapshot } from "../contracts/document.js"
import type { StructuredLogger } from "../observability/logger.js"
import { WorkerPreparationLifetime, type WorkerPreparationConsumer } from "./worker-preparation-lifetime.js"

interface GroupPort {
  readonly logger?: StructuredLogger
  currentGeneration?(root: string): object | undefined
  document(uri: string): DocumentSnapshot | undefined
  group(document: DocumentSnapshot): string | undefined
  admit(root: string, foreground: boolean, signal?: AbortSignal): Promise<void>
  generation(root: string, signal?: AbortSignal): Promise<object | undefined>
  prepare(document: DocumentSnapshot, signal: AbortSignal, foreground: boolean, lifetime: SharedArrayBuffer): Promise<boolean>
}
interface Attempt {
  settled: boolean
  readonly root: string
  readonly revision: object
  readonly generation: object | undefined
  readonly controller: AbortController
  readonly task: Promise<void>
  readonly lifetime: WorkerPreparationLifetime
}

/** Demand metadata only: the existing coordinator owns all Programs and leases. */
export class WorkerGroupPreparation {
  private readonly interests = new Map<string, string>()
  private readonly revisions = new Map<string, object>()
  private readonly tasks = new Map<string, Attempt>()
  private readonly lifetimes = new Map<WorkerPreparationLifetime, string>()
  private readonly completed = new Map<string, { revision: object; generation: WeakRef<object>; prepared: boolean }>()
  private readonly automatic = new Map<string, Promise<void>>()
  private readonly automaticGenerations = new Map<string, object | undefined>()
  private readonly scheduled = new Map<string, ReturnType<typeof setImmediate>>()
  private disposed = false
  constructor(private readonly port: GroupPort) {}
  get active(): boolean { return this.tasks.size > 0 || this.lifetimes.size > 0 || this.automatic.size > 0 }

  /** Residency only. Input freshness and compiler synchronization still belong to the query. */
  prepared(uri: string, version: number, generation: object, source?: DocumentSnapshot): boolean {
    const hint = this.residentKey(uri, version, generation, source)
    return !!hint && !this.scheduled.has(hint.root) && !this.automatic.has(hint.root) && !this.tasks.has(hint.key)
  }
  /** A settled inapplicable attempt permits actual Worker admission, not a group
   * success. An old continuation cannot hide a new generation's prepared owner. */
  navigationAdmitted(uri: string, version: number, generation: object, source?: DocumentSnapshot): boolean {
    const hint = this.residentKey(uri, version, generation, source, false)
    if (!hint || this.scheduled.has(hint.root)) return false
    const task = this.tasks.get(hint.key)
    if (task?.generation === generation && !task.settled) return false
    return !this.automatic.has(hint.root) || this.automaticGenerations.get(hint.root) !== undefined
      && this.automaticGenerations.get(hint.root) !== generation
  }
  private residentKey(uri: string, version: number, generation: object, source?: DocumentSnapshot, preparedOnly = true) {
    const document = this.port.document(uri) ?? source
    if (!document || document.version !== version) return undefined
    const group = this.port.group(document)
    if (!group) return undefined
    const key = document.workspaceId + "\n" + group
    const receipt = this.completed.get(key)
    return receipt?.generation.deref() === generation && (receipt.prepared || !preparedOnly
      && receipt.revision === this.revision(document.workspaceId)) ? { root: document.workspaceId, key } : undefined
  }

  forget(uri: string, source?: DocumentSnapshot): void {
    const document = this.port.document(uri) ?? source, group = document && this.port.group(document)
    if (document && group) {
      const key = document.workspaceId + "\n" + group
      this.completed.delete(key)
      // A held lease protects the context, not the current Program's target
      // projection. A typed coverage miss must not rejoin that settled producer.
      if (this.tasks.get(key)?.settled) this.tasks.delete(key)
    }
  }
  changed(root: string, forgetOwner = false): void {
    for (const [lifetime, owner] of this.lifetimes) if (owner === root) lifetime.revoke()
    if (forgetOwner) for (const key of this.completed.keys()) if (key.startsWith(root + "\n")) this.completed.delete(key)
    this.revisions.set(root, {})
    for (const [key, entry] of this.tasks) if (entry.root === root) {
      entry.controller.abort(stale()); entry.lifetime.revoke(); this.tasks.delete(key)
    }
  }
  opened(document: DocumentSnapshot): void {
    this.interests.set(document.workspaceId, document.uri)
    this.schedule(document.workspaceId)
  }
  closed(root: string, uri: string): void {
    if (this.interests.get(root) === uri) this.interests.delete(root)
  }
  configurationChanged(): void { this.completed.clear(); for (const root of this.revisions.keys()) this.changed(root) }
  private revision(root: string): object {
    let value = this.revisions.get(root)
    if (!value) { value = {}; this.revisions.set(root, value) }
    return value
  }
  private schedule(root: string): void {
    if (this.disposed || this.scheduled.has(root)) return
    this.scheduled.set(root, setImmediate(() => {
      this.scheduled.delete(root)
      const document = this.port.document(this.interests.get(root) ?? "")
      if (!document || this.automatic.has(root) || [...this.tasks.values()].some(task => task.root === root)) return
      const revision = this.revision(root)
      const automatic = this.join(document.uri, document.version, false).catch(error => {
        this.port.logger?.info("semantic.group.preparation.deferred", { rootUri: root, uri: document.uri,
          message: error instanceof Error ? error.message : String(error) })
      }).finally(() => {
        if (this.automatic.get(root) === automatic) { this.automatic.delete(root); this.automaticGenerations.delete(root) }
        if (!this.disposed && (revision !== this.revision(root) || this.interests.get(root) !== document.uri)) this.schedule(root)
      })
      this.automatic.set(root, automatic)
      this.automaticGenerations.set(root, this.port.currentGeneration?.(root))
    }))
  }
  /** The navigation response is already terminal. Its background handoff must
   * await the admission barrier it observed, rather than immediately settle a no-op join. */
  async joinNavigation(uri: string, version: number, signal?: AbortSignal, source?: DocumentSnapshot): Promise<void> {
    const document = this.port.document(uri) ?? source
    if (!document) return
    const root = document.workspaceId
    for (;;) {
      if (this.scheduled.has(root)) await wait(new Promise<void>(resolve => setImmediate(resolve)), signal)
      const automatic = this.automatic.get(root), generation = this.automaticGenerations.get(root)
      if (!automatic || generation !== undefined && generation !== this.port.currentGeneration?.(root)) break
      await wait(automatic, signal)
    }
    await this.join(uri, version, true, signal, undefined, source)
  }
  async join(uri: string, version: number, foreground: boolean, signal?: AbortSignal, consumer?: WorkerPreparationConsumer,
    source?: DocumentSnapshot): Promise<void> {
    checkpoint(signal)
    const document = this.port.document(uri) ?? source
    if (!document) return
    if (document.version !== version) throw stale()
    const root = document.workspaceId, revision = this.revision(root), interest = this.interests.get(root)
    await this.port.admit(root, foreground, signal)
    const generation = await this.port.generation(root, signal)
    checkpoint(signal)
    if (this.disposed || revision !== this.revision(root)) throw stale()
    const group = this.port.group(document)
    if (!group) {
      this.port.logger?.info("semantic.group.preparation.inapplicable", { rootUri: root, uri, version, reason: "stable-group-unavailable" })
      return
    }
    const key = root + "\n" + group
    const receipt = this.completed.get(key)
    let attempt = this.tasks.get(key)
    if (!attempt && generation && receipt?.revision === revision && receipt.generation.deref() === generation) return
    // A former success is only a residency hint, never fresh-input authority.
    // Body edits use the ordinary incremental query/final proof. Do not turn
    // every local lookup into another mandatory compiler preparation.
    if (!attempt && foreground && generation && receipt?.prepared && receipt.generation.deref() === generation) return
    if (attempt && attempt.generation !== generation) { attempt.controller.abort(stale()); attempt.lifetime.revoke() }
    if (!attempt || attempt.revision !== revision || attempt.generation !== generation) {
      const controller = new AbortController(), started = performance.now()
      const lifetime = new WorkerPreparationLifetime(() => {
        this.lifetimes.delete(lifetime)
        if (this.tasks.get(key)?.lifetime === lifetime) this.tasks.delete(key)
      })
      this.lifetimes.set(lifetime, root)
      this.port.logger?.info("semantic.group.preparation.started", { rootUri: root, uri, version, foreground })
      const task = this.port.prepare(document, controller.signal, foreground, lifetime.cell).then(async prepared => {
        const current = await this.port.generation(root, controller.signal)
        if (this.disposed || revision !== this.revision(root) || current !== generation) throw stale()
        if (current) this.completed.set(key, { revision, generation: new WeakRef(current), prepared })
        this.port.logger?.info(prepared ? "semantic.group.preparation.complete" : "semantic.group.preparation.inapplicable", { rootUri: root, uri, version,
          durationMs: performance.now() - started })
      }, error => {
        this.port.logger?.info("semantic.group.preparation.failed", { rootUri: root, uri, version,
          durationMs: performance.now() - started, message: error instanceof Error ? error.message : String(error) })
        throw error
      }).finally(() => {
        const current = this.tasks.get(key)
        if (current?.task === task) current.settled = true
        lifetime.release()
        if (!this.disposed && (revision !== this.revision(root) || this.interests.get(root) !== interest)) this.schedule(root)
      })
      attempt = { root, revision, generation, controller, task, lifetime, settled: false }
      this.tasks.set(key, attempt)
      // The owner observes failures even after every request waiter cancels.
      void task.catch(() => {})
    }
    consumer?.retain(attempt.lifetime)
    await wait(attempt.task, signal)
  }
  dispose(): void {
    this.disposed = true
    for (const lifetime of this.lifetimes.keys()) lifetime.revoke()
    for (const timer of this.scheduled.values()) clearImmediate(timer)
    for (const attempt of this.tasks.values()) { attempt.controller.abort(Object.assign(new Error("Group owner disposed"), { kind: "shutdown" })); attempt.lifetime.revoke() }
    this.automatic.clear(); this.automaticGenerations.clear(); this.tasks.clear(); this.completed.clear(); this.interests.clear(); this.revisions.clear(); this.scheduled.clear()
  }
}
function stale(): Error { return Object.assign(new Error("Group preparation input changed"), { code: "content-modified", kind: "content-modified" }) }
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
