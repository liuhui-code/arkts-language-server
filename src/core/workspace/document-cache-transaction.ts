import type { OverlayDocumentMap, OverlayRecord } from "./overlay-document-map.js"

export interface DocumentCacheTransaction<Record extends OverlayRecord, Closure> {
  readonly records: Map<string, Record | undefined>
  readonly closures: Map<string, Closure | undefined>
  readonly overlayState: { current(): boolean }
  readonly cachedBytes: number
  readonly accessClock: number
  committed: boolean
}

export function beginCacheTransaction<Record extends OverlayRecord, Closure>(
  cachedBytes: number, accessClock: number, overlayState: { current(): boolean },
): DocumentCacheTransaction<Record, Closure> {
  return { records: new Map(), closures: new Map(), overlayState, cachedBytes, accessClock, committed: false }
}

export function captureCacheRecord<Record extends OverlayRecord, Closure>(
  transaction: DocumentCacheTransaction<Record, Closure>, records: ReadonlyMap<string, Record>, file: string,
): void {
  if (transaction.records.has(file)) return
  const previous = records.get(file)
  transaction.records.set(file, previous ? { ...previous } : undefined)
}

export function captureCacheClosure<Record extends OverlayRecord, Closure>(
  transaction: DocumentCacheTransaction<Record, Closure>, closures: ReadonlyMap<string, Closure>, owner: string,
): void {
  if (!transaction.closures.has(owner)) transaction.closures.set(owner, closures.get(owner))
}

/** Restore cache bookkeeping without inventing a source-map write. This genuine
 * producer receipt proves no overlay mutation occurred during the transaction;
 * equality of final text/version alone is deliberately insufficient (ABA).
 * Source content/version/overlay replace records; only cache metadata mutates
 * in place. A real replacement still takes the original revoking set path. */
export function rollbackCacheTransaction<Record extends OverlayRecord, Closure>(
  transaction: DocumentCacheTransaction<Record, Closure>, records: OverlayDocumentMap<Record>, closures: Map<string, Closure>,
): { cachedBytes: number; accessClock: number } | undefined {
  if (transaction.committed) return undefined
  for (const [file, record] of transaction.records) {
    if (!record) { records.delete(file); continue }
    if (!records.restoreCacheRecord(file, record, transaction.overlayState)) records.set(file, record)
  }
  for (const [owner, closure] of transaction.closures) {
    if (closure !== undefined) closures.set(owner, closure)
    else closures.delete(owner)
  }
  return { cachedBytes: transaction.cachedBytes, accessClock: transaction.accessClock }
}
