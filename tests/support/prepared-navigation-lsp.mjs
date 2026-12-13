import assert from "node:assert/strict"

const observations = new WeakMap()

/** Semantic-oracle helper. Each retry is a NEW public request after visible preparation.
 * Cold-response tests must call session.request directly; errors are never retried. */
export async function preparedNavigation(session, method, params, options) {
  let events = observations.get(session)
  if (!events) {
    events = []
    observations.set(session, events)
    const record = session.transport.recordTranscript.bind(session.transport)
    session.transport.recordTranscript = (direction, message, bytes) => {
      if (direction === "receive") {
        if (message.method === "arkts/navigationPreparation") events.push(message.params)
        if (message.method === "window/workDoneProgress/create" && message.id !== undefined) {
          queueMicrotask(() => session.transport.send({ jsonrpc: "2.0", id: message.id, result: null }))
        }
      }
      return record(direction, message, bytes)
    }
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    const first = events.length
    const response = await session.request(method, params, options)
    if (response.error || response.result !== null) return response
    const pending = events.slice(first).find(event => event.phase === "preparing" && event.uri === params.textDocument.uri)
    // A stale/null result without a preparation handoff is not silently retried.
    if (!pending) return response
    const deadline = Date.now() + (options?.timeoutMs ?? 10000)
    let terminal
    while (Date.now() < deadline) {
      terminal = events.slice(first).find(event => event.preparationId === pending.preparationId && event.phase !== "preparing")
      if (terminal) break
      await new Promise(resolve => setTimeout(resolve, 10))
    }
    assert.ok(terminal, "navigation preparation must expose a terminal before a fresh request")
    if (terminal.phase === "failed") return response
  }
  assert.fail("navigation remained unprepared after the original bounded local-to-original handoff")
}

/** Adapter for existing raw framed transcripts: the original ID still ends once;
 * follow-ups after preparation have distinct string IDs. Call immediately after send. */
export function preparedNavigationResponse(transport, id, method, params, timeoutMs = 10000) {
  let requests = 0
  const session = { transport, request(operation, input) {
    const current = requests++ === 0 ? id : `${id}:prepared:${requests}`
    if (requests > 1) transport.send({ jsonrpc: "2.0", id: current, method: operation, params: input })
    return transport.response(current, timeoutMs)
  } }
  return preparedNavigation(session, method, params, { timeoutMs })
}
