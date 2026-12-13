import { WorkerScopePreparation } from "./worker-scope-preparation.js"
import { WorkerPreparationConsumer } from "./worker-preparation-lifetime.js"
import type { DocumentSnapshot } from "../contracts/document.js"
import { WorkerGroupPreparation } from "./worker-group-preparation.js"
import { semanticUnprepared, type SemanticReadinessQuery, type SemanticReadinessReport } from "../contracts/semantic-readiness.js"
import type { RootSemanticWorkerMutationInput, RootSemanticWorkerRequestInput } from "./semantic-worker-command-input.js"
import { workerRequestDocument, type SemanticWorkerDiskSource } from "./semantic-worker-disk-source.js"
import type { SemanticWorkerJsonValue, SemanticWorkerMethod, SemanticWorkerRequestArgsByMethod } from "./worker-protocol.js"
import type { StructuredLogger } from "../observability/logger.js"
import { isOpportunisticSemanticWorkerMethod } from "./semantic-request-lanes.js"
import { NavigationPreparationPending, isNavigationRead } from "./navigation-preparation-pending.js"

interface PreparationPort {
  readonly document?: (uri: string) => DocumentSnapshot | undefined
  readonly group?: (document: DocumentSnapshot) => string | undefined
  readonly logger?: StructuredLogger
  assertAvailable(explicit?: boolean): void
  admitRecovery?(explicit: boolean): Promise<void>
  generation?(rootUri: string, signal?: AbortSignal): Promise<object>
  currentGeneration?(rootUri: string): object | undefined
  hasRoot(rootUri: string): boolean
  readonly queriedRoots: Set<string>
  request(rootUri: string, input: RootSemanticWorkerRequestInput, signal?: AbortSignal, explicitRecovery?: boolean): Promise<SemanticWorkerJsonValue>
}

/** Project-owned attempts; callers own only their independently cancellable wait. */
export class WorkerProjectPreparation {
  private readonly scopes = new WorkerScopePreparation(root => { for (const listener of this.listeners) listener(root) })
  private readonly initializations = new Map<string, Promise<SemanticReadinessReport>>()
  private readonly prepared = new Map<string, { readonly generation: WeakRef<object>; readonly configuration: number; readonly rootConfiguration: object | undefined; readonly complete: boolean; readonly rootWarmed?: boolean }>()
  private readonly preparationRoots = new Set<string>()
  private readonly completedRoots = new Set<string>()
  private readonly listeners = new Set<(rootUri: string) => void>()
  private readonly navigationTasks = new Set<Promise<void>>()
  private readonly lifetime = new AbortController()
  private readonly rootConfigurations = new Map<string, object>()
  private configuration = 0
  private nextAttempt = 0

  private readonly groups: WorkerGroupPreparation
  constructor(private readonly port: PreparationPort) {
    this.groups = new WorkerGroupPreparation({ logger: port.logger,
      currentGeneration: root => port.currentGeneration?.(root),
      document: uri => port.document?.(uri), group: document => port.group?.(document),
      admit: async (root, foreground, signal) => {
        await waitForTask(port.admitRecovery?.(foreground), signal)
        await this.wait(root, foreground, signal)
        // Actual group/target/configuration admission is independently proved in the Worker.
      },
      generation: async (root, signal) => port.generation?.(root, signal),
      prepare: async (document, signal, foreground, lifetime) => {
        return await this.send("prepareDocument", document.workspaceId, document.uri, document.version, { lifetime }, signal,
          document.source?.kind === "disk" ? { text: document.text } : undefined, foreground) as boolean
      },
    })
  }
  opened(document: DocumentSnapshot): void { this.groups.opened(document) }
  closed(root: string, uri: string): void { this.groups.closed(root, uri) }
  inputChanged(root: string, mutation: RootSemanticWorkerMutationInput): void {
    if (mutation.kind === "workspaceFilesChanged" && !mutation.rootDirty && !mutation.configurationChanged
      && !mutation.resourceDirty && !mutation.resourceChanged && !mutation.changes.length
      && mutation.managedSourceNamespaces === undefined) return
    this.scopes.changed(root)
    if (mutation.kind === "workspaceFilesChanged") {
      if (mutation.configurationChanged) this.rootConfigurations.set(root, {})
      if (mutation.rootDirty) {
        const receipt = this.prepared.get(root)
        if (receipt) this.prepared.set(root, { ...receipt, complete: false, rootWarmed: false })
      }
      this.groups.changed(root, mutation.rootDirty || mutation.configurationChanged === true)
    } else this.groups.changed(root)
  }

  async settled(rootUri: string): Promise<void> {
    await this.initializations.get(rootUri)?.then(() => {}, () => {})
  }
  get active(): boolean { return this.initializations.size > 0 || this.groups.active || this.scopes.active || this.navigationTasks.size > 0 }
  hasCompleted(rootUri: string): boolean { return this.completedRoots.has(rootUri) }
  forgetReleasedScopes(): void { this.scopes.forgetCompleted() }
  configurationChanged(): void { this.configuration++; this.groups.configurationChanged(); for (const root of this.preparationRoots) this.scopes.changed(root) }
  onDidPrepare(listener: (rootUri: string) => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  dispose(): void {
    this.scopes.dispose(); this.groups.dispose(); this.rootConfigurations.clear()
    this.lifetime.abort(new Error("Semantic preparation owner disposed"))
    this.listeners.clear(); this.initializations.clear(); this.prepared.clear()
    this.navigationTasks.clear()
    this.preparationRoots.clear(); this.completedRoots.clear()
  }

  async read(query: SemanticReadinessQuery): Promise<SemanticReadinessReport> {
    checkpoint(query.signal)
    if (query.prepare) {
      const report = await waitForTask(this.start(query.rootUri, "explicit"), query.signal)
      if (!query.captureSourceInputs) return report
    }
    // Input witnesses belong to this reader, not to a shared preparation report.
    await waitForTask(this.port.admitRecovery?.(query.captureSourceInputs !== undefined), query.signal)
    this.port.assertAvailable()
    if (!query.captureSourceInputs && !this.port.hasRoot(query.rootUri)) return semanticUnprepared(query.rootUri)
    return await this.send("semanticReadiness", query.rootUri, query.rootUri, null,
      { prepare: false, ...(query.captureSourceInputs ? { captureSourceInputs: query.captureSourceInputs } : {}) },
      query.signal) as unknown as SemanticReadinessReport
  }

  initialize(query: Omit<SemanticReadinessQuery, "prepare">): Promise<SemanticReadinessReport> {
    checkpoint(query.signal)
    return waitForTask(this.start(query.rootUri, "startup"), query.signal)
  }

  private start(rootUri: string, origin: "startup" | "explicit" | "foreground" | "restoration"): Promise<SemanticReadinessReport> {
    checkpoint(this.lifetime.signal)
    this.preparationRoots.add(rootUri)
    const existing = this.initializations.get(rootUri)
    if (existing) return existing
    this.prepared.delete(rootUri) // A failed new attempt must not borrow an older success.
    const attemptId = ++this.nextAttempt, started = performance.now()
    let completed = false
    this.port.logger?.info("semantic.preparation.started", { rootUri, attemptId, origin })
    const task = this.prepare(rootUri, origin !== "restoration").then(report => {
      completed = true
      this.port.logger?.info("semantic.preparation.complete", {
        rootUri, attemptId, origin, semanticState: report.semanticState, durationMs: performance.now() - started,
      })
      return report
    }, error => {
      this.port.logger?.info("semantic.preparation.failed", { rootUri, attemptId, origin,
        durationMs: performance.now() - started, message: error instanceof Error ? error.message : String(error) })
      throw error
    }).finally(() => {
      if (this.initializations.get(rootUri) !== task) return
      this.initializations.delete(rootUri)
      if (completed) for (const listener of this.listeners) listener(rootUri)
    })
    this.initializations.set(rootUri, task)
    return task
  }

  private async prepare(rootUri: string, explicit: boolean): Promise<SemanticReadinessReport> {
    const signal = this.lifetime.signal
    for (;;) {
      checkpoint(signal)
      const configuration = this.configuration, rootConfiguration = this.rootConfigurations.get(rootUri)
      try {
        await waitForTask(this.port.admitRecovery?.(explicit), signal)
        this.port.assertAvailable(explicit)
        const generation = await this.port.generation?.(rootUri, signal)
        // Raw execution never re-enters preparation admission.
        const report = await this.send("semanticReadiness", rootUri, rootUri, null,
          { prepare: true }, signal, undefined, explicit) as unknown as SemanticReadinessReport
        const current = await this.port.generation?.(rootUri, signal)
        checkpoint(signal)
        if (configuration === this.configuration && rootConfiguration === this.rootConfigurations.get(rootUri) && generation === current) {
          if (current) this.prepared.set(rootUri, { generation: new WeakRef(current), configuration, rootConfiguration, complete: report.semanticState === "ready" })
          this.completedRoots.add(rootUri)
          return report
        }
      } catch (error) {
        if ((error as { code?: unknown } | null)?.code !== "content-modified") throw error
      }
    }
  }

  async request<Method extends SemanticWorkerMethod>(method: Method, rootUri: string, uri: string,
    expectedDocumentVersion: number | null, args: SemanticWorkerRequestArgsByMethod[Method],
    signal?: AbortSignal, diskSource?: SemanticWorkerDiskSource): Promise<SemanticWorkerJsonValue> {
    const consumer = new WorkerPreparationConsumer()
    try { return await this.requestPrepared(method, rootUri, uri, expectedDocumentVersion, args, consumer, signal, diskSource) }
    finally { consumer.dispose() }
  }

  private async requestPrepared<Method extends SemanticWorkerMethod>(method: Method, rootUri: string, uri: string,
    expectedDocumentVersion: number | null, args: SemanticWorkerRequestArgsByMethod[Method], consumer: WorkerPreparationConsumer,
    signal?: AbortSignal, diskSource?: SemanticWorkerDiskSource): Promise<SemanticWorkerJsonValue> {
    checkpoint(signal)
    const diskDocument = diskSource ? workerRequestDocument({ uri, diskSource }, rootUri, this.port.document?.(uri)) : undefined
    // An isolated definition seed belongs to a complete references operation,
    // whose existing bounded preparation/answer contract is unchanged.
    const navigation = isNavigationRead(method) && !("isolate" in args && args.isolate === true)
    if (navigation && expectedDocumentVersion !== null) {
      const generation = this.port.currentGeneration?.(rootUri), receipt = this.prepared.get(rootUri)
      const document = this.port.document?.(uri) ?? diskDocument
      const current = generation && !this.initializations.has(rootUri) && receipt?.generation.deref() === generation
        && receipt.configuration === this.configuration && receipt.rootConfiguration === this.rootConfigurations.get(rootUri)
      if (!current || document && this.port.group?.(document)
        && !this.groups.navigationAdmitted(uri, expectedDocumentVersion, generation!, diskDocument)) {
        const task = (async () => {
          await waitForTask(this.port.admitRecovery?.(true), this.lifetime.signal)
          await this.wait(rootUri, true, this.lifetime.signal)
          if (document && this.port.group?.(document)) {
            await this.groups.join(uri, expectedDocumentVersion, true, this.lifetime.signal, undefined, diskDocument)
          }
        })()
        this.port.logger?.info("navigation.preparation.pending", { rootUri, uri, method, version: expectedDocumentVersion })
        throw this.navigationPending(rootUri, uri, expectedDocumentVersion, task)
      }
    }
    if (isOpportunisticSemanticWorkerMethod(method)) {
      // Opportunistic interest never joins cold preparation, creates a generation,
      // or obtains permission to probe an open recovery circuit.
      const generation = this.port.currentGeneration?.(rootUri), receipt = this.prepared.get(rootUri)
      if (!generation || this.initializations.has(rootUri) || receipt?.generation.deref() !== generation
        || receipt.configuration !== this.configuration || receipt.rootConfiguration !== this.rootConfigurations.get(rootUri)
        || (!receipt.complete && !this.warmRootDocument(rootUri, uri, expectedDocumentVersion, receipt.rootWarmed)
          && (expectedDocumentVersion === null || !this.groups.prepared(uri, expectedDocumentVersion, generation)))) {
        this.port.logger?.info("semantic.auxiliary.deferred", { rootUri, uri, method, reason: "preparation-unavailable" })
        return null
      }
      try { return await this.send(method, rootUri, uri, expectedDocumentVersion, args, signal, diskSource, false) }
      catch (error) { if (["scope-preparation-required", "group-preparation-required", "document-preparation-required"].includes((error as { code?: string })?.code ?? "")) return null; throw error }
    }
    if (method !== "semanticReadiness" && !navigation) {
      const foreground = method !== "diagnose"
      await waitForTask(this.port.admitRecovery?.(foreground), signal)
      await this.wait(rootUri, foreground, signal)
      // Closed-file navigation may already be covered by the prepared root.
      // This hint skips eager work only; actual Worker coverage can still demand preparation.
      const closedNavigation = diskDocument && this.prepared.get(rootUri)?.complete === true
        && ["define", "typeDefinitions", "hover", "signatureHelp"].includes(method)
      if (foreground && !closedNavigation && expectedDocumentVersion !== null
        && ["define", "typeDefinitions", "complete", "resolveCompletion", "hover", "signatureHelp"].includes(method)) {
        await this.groups.join(uri, expectedDocumentVersion, true, signal, consumer, diskDocument)
      }
    }
    const original = this.prepared.get(rootUri), generation = this.port.currentGeneration?.(rootUri)
    let value: SemanticWorkerJsonValue
    let preparedScope: "current" | "group" | "original" | undefined
    const version = diskSource ? 0 : expectedDocumentVersion ?? this.port.document?.(uri)?.version
    // Implementations already require the complete original domain. Prepare a
    // known cold model before dispatch instead of paying a doomed business RPC.
    // This hint only avoids redundant eager work; the Worker still checks coverage.
    if (method === "implementations" && original && !original.complete && version !== undefined
      && !this.scopes.originalPrepared(rootUri, generation)) {
      await this.prepareScopeRequest(method, rootUri, uri, version, "original", generation, consumer, signal, diskSource)
      preparedScope = "original"
    }
    for (;;) {
      try { value = await this.send(method, rootUri, uri, expectedDocumentVersion, args, signal, diskSource); break }
      catch (error) {
        const code = (error as { code?: string })?.code
        if (code !== "scope-preparation-required" && code !== "group-preparation-required" && code !== "document-preparation-required") throw error
        if (navigation) {
          const version = diskSource ? 0 : expectedDocumentVersion ?? this.port.document?.(uri)?.version
          if (version === undefined) throw error
          const scopeKey = code === "document-preparation-required" ? "current\n" + uri : "original"
          if (code !== "group-preparation-required" && this.scopes.prepared(rootUri, generation, scopeKey)) {
            throw Object.assign(new Error("Prepared navigation scope is unavailable for the current inputs"), { code: "workspace-incomplete" })
          }
          const backgroundConsumer = new WorkerPreparationConsumer()
          const task = (async () => {
            if (code === "group-preparation-required") {
              this.groups.forget(uri, diskDocument)
              await this.groups.join(uri, version, true, this.lifetime.signal, backgroundConsumer, diskDocument)
            } else {
              await this.prepareScopeRequest(method, rootUri, uri, version,
                code === "document-preparation-required" ? "current" : "original", generation,
                backgroundConsumer, this.lifetime.signal, diskSource)
            }
          })().finally(() => backgroundConsumer.dispose())
          this.port.logger?.info("navigation.preparation.pending", { rootUri, uri, method, version, reason: code })
          throw this.navigationPending(rootUri, uri, version, task)
        }
        const requestedScope = code === "group-preparation-required" ? "group" : code === "document-preparation-required" ? "current" : "original"
        // Only a genuinely wider original scope may follow an admitted local scope.
        // Repeated/smaller demands are terminal, never an unbounded retry policy.
        if (preparedScope && (requestedScope !== "original" || preparedScope === "original")) {
          throw Object.assign(new Error("Semantic workspace scope is unavailable after preparation"), { code: "workspace-incomplete" })
        }
        preparedScope = requestedScope
        checkpoint(signal)
        const version = diskSource ? 0 : expectedDocumentVersion ?? this.port.document?.(uri)?.version
        if (code === "group-preparation-required" && version !== undefined) {
          this.groups.forget(uri, diskDocument)
          await this.groups.join(uri, version, method !== "diagnose", signal, consumer, diskDocument)
        } else {
          const scope = code === "document-preparation-required" ? "current" : "original"
          if (version === undefined) throw error
          await this.prepareScopeRequest(method, rootUri, uri, version, scope, generation, consumer, signal, diskSource)
        }
        checkpoint(signal)
        // At most local -> original: each admission uses the same owner and consumer.
      }
    }
    if (["define", "typeDefinitions", "complete", "resolveCompletion", "hover", "signatureHelp"].includes(method)
      && original && original === this.prepared.get(rootUri) && generation === original.generation.deref()
      && generation === this.port.currentGeneration?.(rootUri)
      && this.warmRootDocument(rootUri, uri, expectedDocumentVersion, true)) {
      this.prepared.set(rootUri, { ...original, rootWarmed: true })
    }
    return value
  }

  private navigationPending(rootUri: string, uri: string, version: number, task: Promise<void>): NavigationPreparationPending {
    // Include the async admission prefix in quiescence, before a group task exists.
    this.navigationTasks.add(task)
    void task.finally(() => this.navigationTasks.delete(task)).catch(() => {})
    return new NavigationPreparationPending(rootUri, uri, version, task)
  }

  private prepareScopeRequest(method: SemanticWorkerMethod, rootUri: string, uri: string, version: number,
    scope: "current" | "original", generation: object | undefined, consumer: WorkerPreparationConsumer,
    signal?: AbortSignal, diskSource?: SemanticWorkerDiskSource): Promise<void> {
    return this.scopes.join(rootUri, generation, scope === "current" ? scope + "\n" + uri : scope, async (preparationSignal, lifetime) => {
      const started = performance.now()
      this.port.logger?.info("semantic.scope.preparation.started", { rootUri, uri, method, version, scope })
      try {
        await this.send("prepareScope", rootUri, uri, version, { ...(scope === "current" ? { scope } : {}), lifetime, ...(method !== "diagnose" ? { foreground: true } : {}) }, preparationSignal, diskSource, method !== "diagnose")
        this.port.logger?.info("semantic.scope.preparation.complete", { rootUri, uri, method, version, scope, durationMs: performance.now() - started })
      } catch (error) {
        this.port.logger?.info("semantic.scope.preparation.failed", { rootUri, uri, method, version, scope, durationMs: performance.now() - started,
          message: error instanceof Error ? error.message : String(error) })
        throw error
      }
    }, () => this.port.currentGeneration?.(rootUri), signal, consumer)
  }

  /** Flat/unknown-SDK projects use the existing shared root, not a pretend group.
   * A successful explicit read lends residency only; all input proofs still run. */
  private warmRootDocument(root: string, uri: string, version: number | null, warm?: boolean): boolean {
    if (!warm || version === null) return false
    const document = this.port.document?.(uri)
    return document?.workspaceId === root && document.version === version && this.port.group?.(document) === undefined
  }

  private async send<Method extends SemanticWorkerMethod>(method: Method, rootUri: string, uri: string,
    expectedDocumentVersion: number | null, args: SemanticWorkerRequestArgsByMethod[Method],
    signal?: AbortSignal, diskSource?: SemanticWorkerDiskSource, explicitRecovery?: boolean): Promise<SemanticWorkerJsonValue> {
    checkpoint(signal)
    const value = await this.port.request(rootUri, { method, uri, expectedDocumentVersion, args,
      ...(diskSource ? { diskSource } : {}) } as RootSemanticWorkerRequestInput, signal, explicitRecovery)
    if (method !== "semanticReadiness" || ("prepare" in args && args.prepare === true)) this.port.queriedRoots.add(rootUri)
    return value
  }

  private async wait(rootUri: string, foreground: boolean, signal?: AbortSignal): Promise<void> {
    const started = performance.now()
    await waitForTask(this.initializations.get(rootUri), signal)
    if (!this.port.generation) return
    if (!foreground && !this.preparationRoots.has(rootUri)) throw preparationPending()
    const current = await this.port.generation(rootUri, signal), receipt = this.prepared.get(rootUri)
    if (receipt?.configuration !== this.configuration || receipt.rootConfiguration !== this.rootConfigurations.get(rootUri) || receipt.generation.deref() !== current) {
      // An already completed root may resume diagnostics after normal replay.
      // Restoration retains background admission even inside the raw prepare.
      if (!foreground && !this.completedRoots.has(rootUri)) throw preparationPending()
      await waitForTask(this.start(rootUri, foreground ? "foreground" : "restoration"), signal)
    }
    this.port.logger?.info("semantic.preparation.wait", { rootUri, durationMs: performance.now() - started })
  }
}

function preparationPending(): Error {
  return Object.assign(new Error("Project semantic preparation requires explicit demand"), { code: "preparation-pending" })
}

function waitForTask<T>(pending: Promise<T>, signal?: AbortSignal): Promise<T>
function waitForTask(pending: Promise<unknown> | undefined, signal?: AbortSignal): Promise<unknown>
async function waitForTask(pending: Promise<unknown> | undefined, signal?: AbortSignal): Promise<unknown> {
  checkpoint(signal)
  if (!pending) return
  if (!signal) return pending
  let abort: (() => void) | undefined
  try {
    const value = await Promise.race([pending, new Promise<never>((_resolve, reject) => {
      abort = () => reject(signal.reason instanceof Error ? signal.reason : new Error("Semantic request cancelled"))
      signal.addEventListener("abort", abort, { once: true })
      if (signal.aborted) abort()
    })])
    checkpoint(signal)
    return value
  } finally { if (abort) signal.removeEventListener("abort", abort) }
}
function checkpoint(signal?: AbortSignal): void {
  if (signal?.aborted) throw signal.reason instanceof Error ? signal.reason : new Error("Semantic request cancelled")
}
