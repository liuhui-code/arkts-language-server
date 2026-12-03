import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { committedInputFixture } from "../support/committed-input-query-fixture.mjs"

for (const ready of [false, true]) for (const consistency of [undefined, "strict-disk"])
test(`first method definition reuses classified identities (ready=${ready}, ${consistency ?? "snapshot"})`, { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, { ready, ARKTS_QUERY_INPUT_CONSISTENCY: consistency,
    NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/first-group-cost.cjs"))}`,
  })
  assert.equal(x.f.initialPreparation.semanticState, ready ? "ready" : "partial")
  for (let i = 0; i < 2; i++) {
    const start = performance.now(), response = await x.define()
    assert.equal(response.error, undefined, JSON.stringify(response))
    assert.deepEqual(response.result, x.expected)
    t.diagnostic(JSON.stringify({ method: "definition", attempt: i, durationMs: performance.now() - start }))
  }
  assert.deepEqual((await x.f.session.close()).exit, { code: 0, signal: null })
  const rows = fs.readFileSync(path.join(x.f.directory, "first-group-cost.jsonl"), "utf8")
    .trim().split("\n").map(JSON.parse).filter(row => row.method === "define" || row.method === "prepareDocument")
  assert.equal(rows.filter(row => row.method === "define").length, 2)
  t.diagnostic(JSON.stringify(rows))
  assert.ok(rows[0].selections.some(row => row.allowed >= 100), "the first query really uses the project group")
  if (consistency === undefined) assert.equal(rows[0].unrelatedLstat, 0, "unrelated disk members remain committed inputs")
  else assert.ok(rows[0].unrelatedLstat > 0, "strict physical validation remains active")
  assert.equal(rows.reduce((sum, row) => sum + row.unrelatedNormalization, 0), 0,
    "first scope selection must reuse the existing normalized node/group identities")
  assert.equal(x.f.events().filter(row => row.event === "semantic.worker.started").length, 1)
})
