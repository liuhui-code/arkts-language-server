import type { Connection } from "vscode-languageserver/node.js"
import type { NavigationPreparationPending } from "../semantic/navigation-preparation-pending.js"

/** UI observation only. The existing preparation owner, not the progress token, owns work. */
export function navigationPreparationProgress(connection: Connection) {
  let nextPreparation = 1
  const start = () => {
    const progress = connection.window.createWorkDoneProgress()
    void progress.then(reporter => reporter.begin("Preparing ArkTS navigation", undefined,
      "Loading the required semantic scope; retry navigation when preparation finishes", false)).catch(() => {})
    return { progress, tasks: new Set<Promise<void>>(), failed: false }
  }
  const roots = new Map<string, ReturnType<typeof start>>()
  return (pending: NavigationPreparationPending): void => {
    let entry = roots.get(pending.rootUri)
    if (!entry) { entry = start(); roots.set(pending.rootUri, entry) }
    const owned = entry
    if (owned.tasks.has(pending.task)) return
    owned.tasks.add(pending.task)
    const preparationId = nextPreparation++
    const notify = (phase: "preparing" | "settled" | "failed") => {
      void connection.sendNotification("arkts/navigationPreparation", {
        rootUri: pending.rootUri, uri: pending.uri, documentVersion: pending.documentVersion, preparationId, phase,
      }).catch(() => {})
    }
    notify("preparing")
    void pending.task.then(() => notify("settled"), () => { owned.failed = true; notify("failed") }).finally(() => {
      owned.tasks.delete(pending.task)
      if (!owned.tasks.size) {
        if (roots.get(pending.rootUri) === owned) roots.delete(pending.rootUri)
        void owned.progress.then(reporter => {
          reporter.report(owned.failed ? "Navigation preparation failed; retry when the service is available"
            : "Navigation preparation finished; retry navigation")
          reporter.done()
        }).catch(() => {})
      }
    })
  }
}
