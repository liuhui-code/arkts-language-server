import type { SemanticQuery } from "../../src/contracts/semantic-engine.js"
import { NavigationPreparationPending } from "../../src/semantic/navigation-preparation-pending.js"

/** Probe-owned follow-ups stay visible and inside the original measured interval. */
export async function followOwnerNavigation<T>(read: () => Promise<T>, query: SemanticQuery,
  mark: (phase: string, details: Record<string, unknown>) => void): Promise<T> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    query.signal?.throwIfAborted()
    mark("navigation-attempt", { attempt })
    try { return await read() }
    catch (error) {
      if (!(error instanceof NavigationPreparationPending) || attempt === 3
        || error.uri !== query.document.uri || error.documentVersion !== query.document.version) throw error
      mark("navigation-preparing", { attempt, uri: error.uri, documentVersion: error.documentVersion })
      try {
        await waitForPreparation(error.task, query.signal)
        mark("navigation-settled", { attempt })
      } catch (failure) {
        mark("navigation-failed", { attempt })
        throw failure
      }
    }
  }
  throw new Error("QUERY_LAYER_NAVIGATION_HANDOFF_EXHAUSTED")
}

async function waitForPreparation(task: Promise<void>, signal?: AbortSignal): Promise<void> {
  if (!signal) return task
  signal.throwIfAborted()
  let abort: () => void = () => {}
  try {
    await Promise.race([task, new Promise<never>((_, reject) => {
      abort = () => reject(signal.reason)
      signal.addEventListener("abort", abort, { once: true })
    })])
  } finally { signal.removeEventListener("abort", abort) }
}
