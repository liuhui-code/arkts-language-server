import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { completeLogEvents } from "./complete-log-events.mjs"

export function observationRows(fixture, name) {
  const file = path.join(fixture.directory, name)
  return fs.existsSync(file) ? completeLogEvents(file) : []
}

/** A public operation may include refused prefixes, preparation and background
 * work. Join its successful terminal, then count the whole original window. */
export async function observationWindow(fixture, name, offset, method) {
  const deadline = performance.now() + 5000
  while (performance.now() < deadline) {
    const rows = observationRows(fixture, name).slice(offset)
    if (rows.some(row => row.method === method && row.ok === true)) return summarize(rows)
    await new Promise(resolve => setTimeout(resolve, 5))
  }
  assert.fail(`missing successful ${method} observation after offset ${offset}`)
}

function summarize(rows) {
  const result = { parts: rows.map(({ id, method, ok, errorCode }) => ({ id, method, ok, errorCode })) }
  for (const key of ["roleTokenLookups", "membershipEnumerations", "sourceReads", "leafStats",
    "topologyScans", "inputInfluenceBuilds", "ownerRetentionVisits"]) {
    result[key] = rows.reduce((sum, row) => sum + (row[key] ?? 0), 0)
  }
  for (const key of ["factPasses", "enumerations", "roleDirectoryInputs"]) result[key] = rows.flatMap(row => row[key] ?? [])
  return result
}
