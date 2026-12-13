import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { committedInputFixture } from "../support/committed-input-query-fixture.mjs"
import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"
import { until } from "../support/cold-preparation-fixture.mjs"

test("an invalidated reference drains before a cold sibling enters finite compiler work", { timeout: 30000 }, async t => {
  const x = await committedInputFixture(t, {
    ARKTS_REFERENCES_STRATEGY: "batched", ARKTS_REFERENCES_RESIDENT_FAST_PATH: "0",
    ARKTS_REFERENCES_TRACE: "1", ARKTS_SEMANTIC_QUEUE_TRACE: "1",
    ARKTS_TEST_REFERENCE_VERIFIER_DELAY_MS: "5000",
    NODE_OPTIONS: "--require=" + JSON.stringify(path.resolve("tests/fixtures/save-during-synchronization.cjs")),
  })
  assert.deepEqual((await x.define()).result, x.expected)
  const references = x.f.session.request("textDocument/references", {
    ...x.params, context: { includeDeclaration: true },
  })
  await until(() => x.f.events().some(e => e.event === "references.verifier.job" && e.phase === "running"),
    "actual reference verifier runs")
  fs.writeFileSync(path.join(x.f.directory, "finite-save-sync.json"), JSON.stringify({ remaining: 1, holdMs: 1800 }))
  const uri = x.f.uri(`${x.folder}/Unused0.ts`), text = "export class D { method(){return 1} }\nnew D().method()\n"
  x.f.session.openDocument({ uri, version: 1, text })
  assert.equal((await references).error?.code, -32801, "old input cannot publish references")
  await until(() => fs.existsSync(path.join(x.f.directory, "finite-save-returned.json"))
    || x.f.events().some(e => e.event === "semantic.worker.unresponsive"), "finite sibling preparation settles")
  assert.deepEqual(x.f.events().filter(e => e.event === "semantic.worker.unresponsive"), [],
    "a successor compiler commit cannot starve the cancelled verifier's drain and retire the primary Worker")
  const response = await preparedNavigation(x.f.session, "textDocument/definition", {
    textDocument: { uri }, position: { line: 1, character: 9 },
  })
  assert.deepEqual(response.result, [{ uri, range: {
    start: { line: 0, character: 17 }, end: { line: 0, character: 23 },
  } }], JSON.stringify(response))
  assert.equal(x.f.events().filter(e => e.event === "semantic.worker.started").length, 1)
  const events = x.f.events()
  const observed = events.find(e => e.event === "references.verifier.job" && e.phase === "cancel-pending")
  const successor = events.find(e => e.event === "semantic.queue.worker.dispatch.started"
    && e.method === "prepareDocument" && e.uri === uri)
  assert.ok(observed && successor && observed.ts <= successor.ts,
    "the verifier observes cancellation before successor dispatch; physical retirement stays with its serial owner")
})
