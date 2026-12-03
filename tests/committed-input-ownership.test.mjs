import { spawnSync } from "node:child_process"
import assert from "node:assert/strict"
import path from "node:path"
import test from "node:test"
import { membershipValidationFixture } from "./support/membership-validation-fixture.mjs"

function fixture(t) {
  const f = membershipValidationFixture(t), root = path.dirname(f.source)
  f.catalog.completeProof = f.proof
  const entries = new Map([[root, f.catalog]])
  let overlay = {}, generation = 0, resolution = 0, namespace = 0, uncertain = 0
  const invalidate = f.proof.invalidate
  f.proof.invalidate = () => { uncertain++; invalidate() }
  const manager = new f.api.CommittedMembershipInputs({ entries,
    overlayState: () => { const before = overlay; return { current: () => before === overlay } },
    generation: () => generation, resolutionGeneration: () => resolution, namespaceGeneration: () => namespace,
  })
  return { ...f, root, entries, manager, uncertain: () => uncertain,
    change: kind => {
      if (kind === "overlay") overlay = {}
      if (kind === "resolver") generation++
      if (kind === "resolution") resolution++
      if (kind === "namespace") namespace++
      if (kind === "membership") f.catalog.revision++
      if (kind === "dispose") entries.clear()
    } }
}

test("a copied producer cannot authorize committed input state", t => {
  const f = fixture(t)
  f.catalog.completeProof = { ...f.proof }
  f.api.withQueryInputConsistency(() => {
    assert.equal(f.manager.capture(f.root, f.root), undefined)
  }, "snapshot")
})

test("identical committed inputs reuse one original receipt across queries, without cross-query active context", t => {
  const f = fixture(t)
  let first
  f.api.withQueryInputConsistency(() => {
    first = f.manager.capture(f.root, f.root)
    assert.equal(f.manager.capture(f.root, f.root), first)
    assert.equal(f.api.committedInputsForProducer(f.proof), first)
  }, "snapshot")
  assert.equal(f.api.committedInputsForRoot(f.root), undefined)
  f.api.withQueryInputConsistency(() => assert.equal(f.manager.capture(f.root, f.root), first), "snapshot")
})

for (const change of ["overlay", "resolver", "resolution", "namespace", "membership", "dispose"]) {
  test(`a committed ${change} change rejects the original query and cannot be washed by recapture`, t => {
    const f = fixture(t)
    let old
    assert.throws(() => f.api.withQueryInputConsistency(() => {
      old = f.manager.capture(f.root, f.root)
      f.change(change)
      assert.equal(old.current(), false)
      f.manager.capture(f.root, f.root)
    }, "snapshot"), f.api.SemanticInputUnavailableError)
    assert.equal(f.uncertain(), 0, "known input progression is not an unobserved filesystem failure")
    assert.equal(f.api.committedInputsForRoot(f.root), undefined)
  })
}

test("a replacement catalog with the same numeric revision cannot revive an original receipt", t => {
  const f = fixture(t)
  let original
  f.api.withQueryInputConsistency(() => { original = f.manager.capture(f.root, f.root) }, "snapshot")
  f.entries.set(f.root, { ...f.catalog })
  assert.equal(original.current(), false)
  f.api.withQueryInputConsistency(() => assert.notEqual(f.manager.capture(f.root, f.root), original), "snapshot")
})

test("strict audit temporarily suspends snapshot authority and cannot leak it after return", t => {
  const f = fixture(t)
  f.api.withQueryInputConsistency(() => {
    const input = f.manager.capture(f.root, f.root)
    f.api.withQueryInputConsistency(() => {
      assert.equal(f.manager.capture(f.root, f.root), undefined)
      assert.equal(f.api.committedInputsForRoot(f.root), undefined)
    }, "strict-disk")
    assert.equal(f.api.committedInputsForRoot(f.root), input)
  }, "snapshot")
  assert.equal(f.api.isCommittedQuery(), false)
})

test("cancellation cleans the read scope without full resynchronization; a real unproven input requests recovery", t => {
  const f = fixture(t)
  assert.throws(() => f.api.withQueryInputConsistency(() => {
    f.manager.capture(f.root, f.root)
    throw Error("client-cancelled")
  }, "snapshot"), /client-cancelled/u)
  assert.equal(f.uncertain(), 0)
  assert.equal(f.api.isCommittedQuery(), false)
  assert.throws(() => f.api.withQueryInputConsistency(() => {
    f.manager.capture(f.root, f.root)
    throw new f.api.SemanticInputUnavailableError()
  }, "snapshot"), f.api.SemanticInputUnavailableError)
  assert.equal(f.uncertain(), 1)
  assert.equal(f.proof.invalidated, true, "retire the original proof, preserve the catalog for a delta refresh")
})

test("untrusted cloned receipts and async callbacks cannot publish committed authority", t => {
  const f = fixture(t)
  f.api.withQueryInputConsistency(() => {
    const input = f.manager.capture(f.root, f.root), other = path.join(f.root, "foreign")
    f.api.registerCommittedInputs(other, other, {}, { ...input })
    assert.equal(f.api.committedInputsForRoot(other), undefined)
  }, "snapshot")
  assert.throws(() => f.api.withQueryInputConsistency(() => Promise.resolve(1), "snapshot"), /must not cross await/u)
  assert.equal(f.api.isCommittedQuery(), false)
})


test("an invalid public consistency configuration fails before advertising LSP capabilities", () => {
  const result = spawnSync(process.execPath, ["dist/server.cjs", "--stdio"], {
    env: { ...process.env, ARKTS_QUERY_INPUT_CONSISTENCY: "unsupported" }, input: "", encoding: "utf8", timeout: 5000,
  })
  assert.equal(result.error, undefined)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /ARKTS_QUERY_INPUT_CONSISTENCY must be snapshot or strict-disk/u)
  assert.equal(result.stdout, "")
})
