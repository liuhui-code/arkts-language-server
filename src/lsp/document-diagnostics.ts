import type { Connection, TextDocuments } from "vscode-languageserver/node.js"
import type { TextDocument } from "vscode-languageserver-textdocument"

import type { DocumentSnapshot } from "../contracts/document.js"
import type { SemanticEnginePort } from "../contracts/semantic-engine.js"
import { toLspDiagnostic } from "./diagnostic-mapper.js"

const DIAGNOSTIC_DELAY_MS = 75
const TEST_DIAGNOSTIC_DELAY_MS = Number(process.env.ARKTS_TEST_DIAGNOSTIC_DELAY_MS ?? 0)

interface DiagnosticDependencies {
  connection: Connection
  documents: TextDocuments<TextDocument>
  semantic: SemanticEnginePort
  snapshot(document: TextDocument): DocumentSnapshot
  onWorkspaceRefresh?(workspaceCount: number, documentCount: number): void
  onForegroundYield?(uri: string, workspaceId: string, documentVersion: number): void
}

interface DiagnosticInput { readonly workspaceId: string; readonly epoch: number; readonly version: number }

interface PendingDiagnostics {
  readonly input: DiagnosticInput
  controller: AbortController
  timer: NodeJS.Timeout
  phase: "scheduled" | "preparing" | "semantic"
  settled: Promise<void>
  settle(): void
}

export interface DocumentDiagnostics {
  update(document: TextDocument): void
  refreshWorkspace(workspaceId: string): void
  close(documentUri: string): void
  suspend(): Promise<() => void>
  dispose(): void
}

export function createDocumentDiagnostics({
  connection,
  documents,
  semantic,
  snapshot,
  onWorkspaceRefresh,
  onForegroundYield,
}: DiagnosticDependencies): DocumentDiagnostics {
  const pending = new Map<string, PendingDiagnostics>()
  const deferredUris = new Set<string>()
  const preparationDeferred = new Set<string>()
  const preparationRevisions = new Map<string, object>()
  const workspaceEpochs = new Map<string, number>()
  const dirtyWorkspaces = new Map<string, number>()
  let refreshTimer: NodeJS.Timeout | undefined
  let suspensionCount = 0
  let disposed = false
  let quiescence = Promise.resolve()
  let testDelaySequence = 0
  const yielded = new Map<string, DiagnosticInput>()

  const cancel = (documentUri: string, reason = new Error("Diagnostics superseded")) => {
    const task = pending.get(documentUri)
    if (!task) return
    clearTimeout(task.timer)
    task.controller.abort(reason)
    pending.delete(documentUri)
    if (task.phase === "scheduled") task.settle()
  }

  const update = (document: TextDocument, delay = DIAGNOSTIC_DELAY_MS) => {
    cancel(document.uri)
    if (disposed) return
    if (suspensionCount > 0) {
      deferredUris.add(document.uri)
      return
    }
    const controller = new AbortController()
    const documentSnapshot = snapshot(document)
    const epoch = workspaceEpochs.get(documentSnapshot.workspaceId) ?? 0
    const isCurrentWorkspace = () => epoch === (workspaceEpochs.get(documentSnapshot.workspaceId) ?? 0)
    let settle = () => {}
    const settled = new Promise<void>((resolve) => {
      settle = resolve
    })
    const timer = setTimeout(async () => {
      const task = pending.get(document.uri)
      if (task?.controller === controller) task.phase = "preparing"
      let preparationRevision: object | undefined
      try {
        if (!isCurrentWorkspace()) return
        if (Number.isSafeInteger(TEST_DIAGNOSTIC_DELAY_MS)
          && TEST_DIAGNOSTIC_DELAY_MS > 0 && TEST_DIAGNOSTIC_DELAY_MS <= 5_000) {
          const sequence = ++testDelaySequence
          connection.console.log(`diagnostics test delay entered ${document.uri} ${sequence}`)
          await new Promise(resolve => setTimeout(resolve, TEST_DIAGNOSTIC_DELAY_MS))
          connection.console.log(`diagnostics test delay settled ${document.uri} ${sequence}`)
        }
        // Cancellation before semantic handoff owns no Worker scope to drain.
        if (!task || controller.signal.aborted || !isCurrentWorkspace()
          || pending.get(document.uri)?.controller !== controller) return
        task.phase = "semantic"
        preparationRevision = preparationRevisions.get(documentSnapshot.workspaceId)
        const result = await semantic.diagnose({
          document: documentSnapshot,
          signal: controller.signal,
        })
        const current = documents.get(document.uri)
        if (
          controller.signal.aborted
          || !isCurrentWorkspace()
          || pending.get(document.uri)?.controller !== controller
          || current?.version !== documentSnapshot.version
          || result.documentVersion !== documentSnapshot.version
        ) return
        await connection.sendDiagnostics({
          uri: document.uri,
          version: documentSnapshot.version,
          diagnostics: result.value.map(toLspDiagnostic),
        })
      } catch (error) {
        if (error instanceof Error && "code" in error && error.code === "preparation-pending") {
          if (!controller.signal.aborted && !disposed && isCurrentWorkspace()
            && pending.get(document.uri)?.controller === controller) {
            // Completion can arrive before this pending terminal. Subscribe to
            // that original revision or retry; never wait for an already sent event.
            const current = documents.get(document.uri)
            if (current && preparationRevisions.get(documentSnapshot.workspaceId) !== preparationRevision) update(current)
            else {
              preparationDeferred.add(document.uri)
              connection.console.log(`ArkTS diagnostics deferred: ${error.message}`)
            }
          }
          return
        }
        const contentModified = error instanceof Error && "code" in error && error.code === "content-modified"
        // A queued workspace refresh already owns this expected invalidation.
        if (contentModified && !isCurrentWorkspace()) return
        const current = documents.get(document.uri)
        if (!controller.signal.aborted && !disposed && isCurrentWorkspace() && current
          && pending.get(document.uri)?.controller === controller
          && contentModified) {
          // Workspace mutations can invalidate a diagnosis without changing this document.
          // Keep the snapshot fence, then schedule a fresh diagnosis through the normal debounce.
          update(current)
        } else if (!controller.signal.aborted) {
          connection.console.error(`ArkTS diagnostics failed: ${errorMessage(error)}`)
        }
      } finally {
        if (pending.get(document.uri)?.controller === controller) pending.delete(document.uri)
        settle()
      }
    }, delay)
    pending.set(document.uri, {
      input: { workspaceId: documentSnapshot.workspaceId, epoch, version: documentSnapshot.version },
      controller,
      timer,
      phase: "scheduled",
      settled,
      settle,
    })
  }

  // Coalesce bursts before traversing open documents. This is not a filesystem scan:
  // without compiler dependency facts, the existing workspace is the safe scope.
  const scheduleRefresh = () => {
    if (disposed || suspensionCount > 0 || dirtyWorkspaces.size === 0) return
    clearTimeout(refreshTimer)
    const nextDue = Math.min(...dirtyWorkspaces.values())
    refreshTimer = setTimeout(() => {
      refreshTimer = undefined
      const now = performance.now()
      const workspaces = new Set<string>()
      for (const [workspaceId, due] of dirtyWorkspaces) {
        if (due > now) continue
        workspaces.add(workspaceId)
        dirtyWorkspaces.delete(workspaceId)
      }
      let documentCount = 0
      for (const document of documents.all()) {
        if (!workspaces.has(snapshot(document).workspaceId)) continue
        documentCount += 1
        update(document, 0)
      }
      if (workspaces.size > 0) onWorkspaceRefresh?.(workspaces.size, documentCount)
      scheduleRefresh()
    }, Math.max(0, nextDue - performance.now()))
  }

  const refreshWorkspace = (workspaceId: string) => {
    if (disposed) return
    // Fence already-running work immediately, not only after the debounce fires.
    workspaceEpochs.set(workspaceId, (workspaceEpochs.get(workspaceId) ?? 0) + 1)
    // Each workspace owns its debounce deadline: edits elsewhere cannot postpone it.
    dirtyWorkspaces.set(workspaceId, performance.now() + DIAGNOSTIC_DELAY_MS)
    scheduleRefresh()
  }

  // Retirement invalidates pending work across all logical roots in the physical Worker.
  // Replay completion only requeues fresh snapshots; normal publication fences still apply.
  const unsubscribeRecovery = semantic.onDidRecover?.(() => {
    const restored = documents.all().map(snapshot)
    for (const workspaceId of new Set(restored.map(document => document.workspaceId))) {
      refreshWorkspace(workspaceId)
    }
    // A replacement already interrupted this work. Give the restored input its
    // protected retry, instead of inviting another cancellation-driven retirement.
    // A real later edit/refresh has a different version/epoch and can yield again.
    for (const document of restored) yielded.set(document.uri, {
      workspaceId: document.workspaceId, epoch: workspaceEpochs.get(document.workspaceId)!, version: document.version,
    })
  })

  // Preparation is not an input mutation: retain epoch/yield accounting and
  // resume only the deferred interests, using the latest open document.
  const unsubscribePreparation = semantic.onDidPrepareProject?.(rootUri => {
    if (disposed) return
    preparationRevisions.set(rootUri, {})
    for (const uri of preparationDeferred) {
      const document = documents.get(uri)
      if (!document) { preparationDeferred.delete(uri); continue }
      if (snapshot(document).workspaceId !== rootUri) continue
      preparationDeferred.delete(uri)
      update(document)
    }
  })

  // The existing diagnostic owner cancels its own interest. The Worker still
  // drains the real cancellation terminal; a retry of this input is protected.
  const unsubscribeForeground = semantic.onWillRunForegroundQuery?.(diagnosis => {
    if (disposed) return
    const uri = diagnosis.uri, task = pending.get(uri)
    if (!task) return
    const previous = yielded.get(uri), input = task.input
    if (task.phase !== "semantic" || task.controller.signal !== diagnosis.owner || task.controller.signal.aborted
      || input.workspaceId !== diagnosis.workspaceId || input.version !== diagnosis.version
      || (workspaceEpochs.get(input.workspaceId) ?? 0) !== input.epoch
      || previous?.workspaceId === input.workspaceId && previous.epoch === input.epoch && previous.version === input.version) return
    yielded.set(uri, input)
    cancel(uri, new Error("Automatic diagnostics yielding to foreground"))
    quiescence = Promise.all([quiescence, task.settled]).then(() => {})
    try { onForegroundYield?.(uri, input.workspaceId, input.version) } catch { /* Observation only. */ }
    void task.settled.then(() => {
      const document = documents.get(uri)
      if (disposed || !document || pending.has(uri) || document.version !== input.version
        || (workspaceEpochs.get(input.workspaceId) ?? 0) !== input.epoch
        || snapshot(document).workspaceId !== input.workspaceId) return
      update(document)
    })
  })

  const close = (documentUri: string) => {
    preparationDeferred.delete(documentUri)
    cancel(documentUri)
    yielded.delete(documentUri)
    deferredUris.delete(documentUri)
    void connection.sendDiagnostics({ uri: documentUri, diagnostics: [] })
  }

  const suspend = async () => {
    suspensionCount += 1
    clearTimeout(refreshTimer)
    refreshTimer = undefined
    const settling: Promise<void>[] = []
    for (const [documentUri, task] of pending) {
      deferredUris.add(documentUri)
      if (task.phase === "semantic") settling.push(task.settled)
      cancel(documentUri)
    }
    quiescence = Promise.all([quiescence, ...settling]).then(() => {})
    await quiescence
    let released = false
    return () => {
      if (released) return
      released = true
      suspensionCount -= 1
      if (disposed || suspensionCount > 0) return
      const uris = [...deferredUris]
      deferredUris.clear()
      for (const uri of uris) {
        const document = documents.get(uri)
        if (document && !dirtyWorkspaces.has(snapshot(document).workspaceId)) update(document)
      }
      scheduleRefresh()
    }
  }

  return {
    update,
    refreshWorkspace,
    close,
    suspend,
    dispose: () => {
      disposed = true
      unsubscribeRecovery?.()
      unsubscribePreparation?.()
      unsubscribeForeground?.()
      yielded.clear()
      deferredUris.clear()
      preparationDeferred.clear()
      preparationRevisions.clear()
      dirtyWorkspaces.clear()
      workspaceEpochs.clear()
      clearTimeout(refreshTimer)
      for (const uri of [...pending.keys()]) cancel(uri)
    },
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
