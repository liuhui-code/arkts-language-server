import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { createRequire } from "node:module"
import test from "node:test"
import { buildSync } from "esbuild"

const directory = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-cache-transaction-"))
const bundle = path.join(directory, "transaction.cjs")
buildSync({ stdin: { contents: [
  'export * from "./src/core/workspace/document-cache-transaction.ts"',
  'export * from "./src/core/workspace/overlay-document-map.ts"',
].join("\n"), resolveDir: process.cwd(), loader: "ts" },
  bundle: true, platform: "node", target: "node20", format: "cjs", outfile: bundle })
const { OverlayDocumentMap, beginCacheTransaction, captureCacheRecord,
  captureCacheClosure, rollbackCacheTransaction } = createRequire(import.meta.url)(bundle)
test.after(() => fs.rmSync(directory, { recursive: true, force: true }))
const file = path.resolve("source", "File.ts")
const overlay = (content, documentVersion = 1) => ({ overlay: true, content, documentVersion, lastAccess: 1 })

function fixture() {
  const records = new OverlayDocumentMap(), closures = new Map([[file, { paths: ["original"] }]])
  records.set(file, overlay("original"))
  const receipt = records.overlayState(), transaction = beginCacheTransaction(123, 7, receipt)
  captureCacheRecord(transaction, records, file)
  captureCacheClosure(transaction, closures, file)
  return { records, closures, receipt, transaction }
}

test("read-only rollback restores cache metadata without replacing the live overlay", () => {
  const f = fixture(), original = f.records.get(file)
  original.lastAccess = 99
  f.closures.set(file, { paths: ["draft"] })
  const restored = rollbackCacheTransaction(f.transaction, f.records, f.closures)
  assert.deepEqual(restored, { cachedBytes: 123, accessClock: 7 })
  assert.equal(f.records.get(file), original)
  assert.equal(original.lastAccess, 1)
  assert.deepEqual(f.closures.get(file), { paths: ["original"] })
  assert.equal(f.receipt.current(), true)
  assert.equal(f.records.overlayState(), f.receipt)
})

test("rollback after a real source replacement revokes both original and draft receipts", () => {
  const f = fixture()
  f.records.set(file, overlay("draft", 2))
  const draft = f.records.overlayState()
  rollbackCacheTransaction(f.transaction, f.records, f.closures)
  assert.deepEqual(f.records.get(file), overlay("original"))
  assert.equal(f.receipt.current(), false)
  assert.equal(draft.current(), false)
  assert.equal(f.records.overlayState().current(), true)
})

test("net-equal ABA rollback still revokes the current replacement receipt", () => {
  const f = fixture()
  f.records.set(file, overlay("draft", 2))
  f.records.set(file, overlay("original"))
  const replacement = f.records.overlayState()
  rollbackCacheTransaction(f.transaction, f.records, f.closures)
  assert.equal(f.receipt.current(), false)
  assert.equal(replacement.current(), false, "equal text/version is not authority to preserve an aborted write")
  assert.deepEqual(f.records.get(file), overlay("original"))
})

test("foreign and cloned overlay receipts cannot authorize metadata-only restoration", () => {
  for (const receiptFor of [receipt => ({ ...receipt }), () => new OverlayDocumentMap().overlayState()]) {
    const f = fixture()
    const transaction = beginCacheTransaction(123, 7, receiptFor(f.receipt))
    captureCacheRecord(transaction, f.records, file)
    rollbackCacheTransaction(transaction, f.records, f.closures)
    assert.equal(f.receipt.current(), false, "unknown ownership keeps the original revoking restoration")
  }
})

test("disk cache restoration preserves overlay authority and removes uncommitted new entries", () => {
  const f = fixture(), disk = path.resolve("source", "Cached.ts"), added = path.resolve("source", "Added.ts")
  f.records.set(disk, { overlay: false, content: "before" })
  captureCacheRecord(f.transaction, f.records, disk)
  captureCacheRecord(f.transaction, f.records, added)
  f.records.set(disk, { overlay: false, content: "after" })
  f.records.set(added, { overlay: false, content: "new" })
  rollbackCacheTransaction(f.transaction, f.records, f.closures)
  assert.deepEqual(f.records.get(disk), { overlay: false, content: "before" })
  assert.equal(f.records.has(added), false)
  assert.equal(f.receipt.current(), true)
})

test("a committed transaction cannot roll back later cache or source state", () => {
  const f = fixture()
  f.records.set(file, overlay("committed", 2))
  const current = f.records.overlayState()
  f.transaction.committed = true
  assert.equal(rollbackCacheTransaction(f.transaction, f.records, f.closures), undefined)
  assert.deepEqual(f.records.get(file), overlay("committed", 2))
  assert.equal(current.current(), true)
})
