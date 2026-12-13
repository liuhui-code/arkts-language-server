import fs from "node:fs/promises"
import { fault } from "./session.mjs"

const lifecycle = new Set(["server.started", "server.stopped", "semantic.worker.started",
  "semantic.worker.unresponsive", "semantic.worker.recovery.complete", "semantic.worker.recovery.retired",
  "semantic.worker.recovery.half-open", "semantic.worker.recovery.stopped", "semantic.worker.retirement.failed",
  "semantic.worker.recovery.buffer-overflow", "semantic.worker.pressure-recycle.complete",
  "semantic.worker.pressure-recycle.skipped"])
const reasons = new Set(["cancellation-deadline", "execution-deadline", "queue-deadline", "invalid-cancellation-state"])
const methods = new Set(["references", "define", "prepareDocument", "prepareScope", "semanticReadiness", "mutation"])

function empty(pid) {
  return { pid, observationScope: "offline-log", workerLiveness: "unknown", sessionStartObserved: false,
    matchedRecords: 0, errorRecords: 0, workerStarts: 0, watchdogFailures: 0, recoveryCompletions: 0,
    serverStopObserved: false, firstTimestamp: null, lastTimestamp: null,
    latestRssBytes: null, peakObservedRssBytes: null, timeline: [] }
}

/** Reads a bounded suffix, emits allowlisted observations, and never touches the running IDE. */
export async function diagnoseLog({ logFile, pid, maxBytes = 1024 * 1024 }) {
  const metadata = await fs.stat(logFile)
  if (!metadata.isFile()) throw fault("invalid_input", "logFile must be a regular file")
  const handle = await fs.open(logFile, "r")
  let snapshot, after, offset, bytesRead = 0
  try {
    const before = await handle.stat()
    offset = Math.max(0, before.size - maxBytes)
    const buffer = Buffer.alloc(Math.min(before.size, maxBytes))
    while (bytesRead < buffer.length) {
      const read = await handle.read(buffer, bytesRead, buffer.length - bytesRead, offset + bytesRead)
      if (!read.bytesRead) break
      bytesRead += read.bytesRead
    }
    snapshot = buffer.subarray(0, bytesRead).toString("utf8")
    after = await handle.stat()
    after.changed = before.size !== after.size || before.mtimeMs !== after.mtimeMs
  } finally { await handle.close() }
  const lines = snapshot.split("\n")
  const trailingPartialLine = lines.pop() !== ""
  if (offset > 0) lines.shift() // Unknown leading boundary cannot be a complete record.
  let result = empty(pid)
  let malformedLines = 0
  for (const line of lines) {
    if (!line.trim()) continue
    let record
    try { record = JSON.parse(line) }
    catch { malformedLines += 1; continue }
    if (record?.pid !== pid) continue
    if (record.event === "server.started") { result = empty(pid); result.sessionStartObserved = true }
    result.matchedRecords += 1
    if (record.level === "error") result.errorRecords += 1
    if (record.event === "semantic.worker.started") result.workerStarts += 1
    if (record.event === "semantic.worker.unresponsive") result.watchdogFailures += 1
    if (record.event === "semantic.worker.recovery.complete") result.recoveryCompletions += 1
    if (record.event === "server.stopped") result.serverStopObserved = true
    const ts = typeof record.ts === "string" && Number.isFinite(Date.parse(record.ts))
      ? new Date(record.ts).toISOString() : null
    result.firstTimestamp ??= ts
    result.lastTimestamp = ts ?? result.lastTimestamp
    if (Number.isSafeInteger(record.rssBytes) && record.rssBytes >= 0) {
      result.latestRssBytes = record.rssBytes
      result.peakObservedRssBytes = Math.max(result.peakObservedRssBytes ?? 0, record.rssBytes)
    }
    if (lifecycle.has(record.event)) {
      const observation = { ts, event: record.event }
      if (reasons.has(record.reason)) observation.reason = record.reason
      if (methods.has(record.method)) observation.method = record.method
      for (const key of ["threadId", "oldThreadId", "newThreadId", "elapsedMs", "limitMs"])
        if (Number.isFinite(record[key])) observation[key] = record[key]
      result.timeline.push(observation)
      if (result.timeline.length > 100) result.timeline.shift()
    }
  }
  return { ...result, bytesRead, omittedBytes: offset, malformedLines, trailingPartialLine,
    fileChangedDuringRead: after.changed,
    evidenceComplete: offset === 0 && malformedLines === 0 && !trailingPartialLine && !after.changed && result.sessionStartObserved,
    conclusion: result.matchedRecords === 0 ? "no-matching-records" : "observations-only",
    limitations: ["No live worker/process inspection", "No inferred cause from RSS changes",
      "Only the latest observed session for this PID in one bounded log file; rotated logs are not included"] }
}
