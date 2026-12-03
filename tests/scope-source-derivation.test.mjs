import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { membershipValidationFixture } from "./support/membership-validation-fixture.mjs"
const control = { checkpoint() {} }

function fixture(t) {
  const f = membershipValidationFixture(t), root = path.dirname(f.source)
  const snapshot = f.api.readAdmittedProjectSourceSnapshot({ filePath: f.source,
    canonicalRootId: fs.realpathSync.native(root), token: f.token, operationControl: control })
  assert.ok(snapshot)
  const origin = f.api.SourceReadOrigin.fromSnapshot(f.source, root, fs.realpathSync.native(root), snapshot)
  assert.ok(origin)
  const plan = f.api.configurationSourcePlan(origin.configurationIdentity)
  assert.ok(plan)
  return { ...f, plan }
}

test("derived scope facts require an original registered member and never borrow across final or request boundaries", t => {
  const { api, source, catalog, proof, plan } = fixture(t), observed = []
  assert.equal(api.scopeSourceDerivationCurrent(plan), false)
  api.withRequestInputValidation(() => {
    assert.equal(api.scopeSourceDerivationCurrent(plan), false)
    assert.equal(proof.current(catalog, [], control), true)
    api.validateRequestInput({}, 0, 0, () => {
      observed.push(api.scopeSourceDerivationCurrent(plan))
      return true
    })
    assert.equal(api.takeCompletedFinalRegularSourceObservation(source, path.dirname(source)), undefined)
  }, () => { throw Error("unavailable") })
  assert.deepEqual(observed, [true, false])
  assert.equal(api.scopeSourceDerivationCurrent(plan), false)
})

for (const change of ["token", "parent", "mode"]) test(`a scope derivation cannot borrow mismatching original ${change}`, t => {
  const { api, catalog, proof, plan } = fixture(t)
  const changed = change === "token" ? { ...plan, membershipToken: "foreign" }
    : change === "parent" ? { ...plan, physicalParent: path.join(plan.physicalParent, "foreign") }
      : { ...plan, stamp: [plan.stamp[0], plan.stamp[1], fs.constants.S_IFLNK, ...plan.stamp.slice(3)] }
  api.withRequestInputValidation(() => {
    assert.equal(proof.current(catalog, [], control), true)
    assert.equal(api.scopeSourceDerivationCurrent(changed), false)
  }, () => { throw Error("unavailable") })
})

test("same-shaped legacy directory providers cannot issue original scope-source authority", t => {
  const { api, proof, plan } = fixture(t), owner = {}
  api.withRequestInputValidation(() => {
    api.validateRequestInput(owner, 0, 1, () => true, "membership")
    api.retainValidationSourceDirectories(owner, directory => proof.directory(directory))
    assert.equal(api.scopeSourceDerivationCurrent(plan), false)
  }, () => { throw Error("unavailable") })
})

test("retiring a registered original member revokes its derived scope authority immediately", t => {
  const { api, catalog, proof, plan } = fixture(t)
  assert.throws(() => api.withRequestInputValidation(() => {
    assert.equal(proof.current(catalog, [], control), true)
    assert.equal(api.scopeSourceDerivationCurrent(plan), true)
    proof.invalidate()
    assert.equal(api.scopeSourceDerivationCurrent(plan), false)
  }, () => { throw Error("original member retired") }), /original member retired/u)
})

test("a mandatory original scope consumes same-domain metadata once and still validates it at its own final boundary", t => {
  const { api, catalog, proof } = fixture(t), child = {}, parent = {}, domain = {}
  let calls = 0, finals = 0
  const current = () => api.validateRequestInput(child, 0, 1, () => { calls++; return true }, undefined, domain)
  api.withRequestInputValidation(() => {
    assert.equal(proof.current(catalog, [], control), true)
    assert.equal(current(), true)
    assert.equal(api.validateRequestInput(parent, 0, 0, () => {
      finals++
      return proof.current(catalog, [], control) && current()
    }, "membership-consumer"), true)
    api.consumeScopeValidationInputs(parent, domain)
  }, () => { throw Error("unavailable") })
  assert.equal(calls, 2, "one actual query and one actual final child validation")
  assert.equal(finals, 2, "the original mandatory parent actually runs again at final")
})

for (const variant of ["unproved-parent", "different-domain", "mixed-input"]) {
  test(`scope delegation keeps required raw fallback for ${variant}`, t => {
    const { api, catalog, proof } = fixture(t), child = {}, parent = {}, domain = {}
    let valid = true
    assert.throws(() => api.withRequestInputValidation(() => {
      assert.equal(proof.current(catalog, [], control), true)
      assert.equal(api.validateRequestInput(child, 0, 0, () => valid, undefined, domain), true)
      if (variant === "mixed-input") api.validateRequestInput(child, 0, 0, () => valid)
      api.validateRequestInput(parent, 0, 0, () => variant === "unproved-parent" || proof.current(catalog, [], control),
        "membership-consumer")
      api.consumeScopeValidationInputs(parent, variant === "different-domain" ? {} : domain)
      valid = false
    }, () => { throw Error("required original child") }), /required original child/u)
  })
}

test("a retired scope or cancelled query cannot leave a delegated child valid for a later request", t => {
  const { api, catalog, proof } = fixture(t), child = {}, parent = {}, domain = {}
  let parentCurrent = true, valid = true
  const run = cancel => api.withRequestInputValidation(() => {
    assert.equal(proof.current(catalog, [], control), true)
    if (!api.validateRequestInput(child, 0, 0, () => valid, undefined, domain)) throw Error("old child refused")
    api.validateRequestInput(parent, 0, 0, () => parentCurrent && proof.current(catalog, [], control)
      && api.validateRequestInput(child, 0, 0, () => valid, undefined, domain), "membership-consumer")
    api.consumeScopeValidationInputs(parent, domain)
    if (cancel) throw Error("cancelled query")
    parentCurrent = false
  }, () => { throw Error("old scope refused") })
  assert.throws(() => run(true), /cancelled query/u)
  valid = false
  assert.throws(() => run(false), /old child refused/u)
  valid = true
  assert.throws(() => run(false), /old scope refused/u)
})

for (const owned of [false, true]) test(`pending graph metadata only delegates after actual closed ownership (${owned})`, t => {
  const { api, catalog, proof } = fixture(t), child = {}, parent = {}, domain = {}
  let retained = false, valid = true, calls = 0
  const provider = () => retained && owned ? domain : undefined
  const current = () => api.validateRequestInput(child, 0, 0, () => { calls++; return valid }, undefined, provider)
  const run = () => api.withRequestInputValidation(() => {
    proof.current(catalog, [], control)
    current()
    retained = true
    api.validateRequestInput(parent, 0, 0, () => proof.current(catalog, [], control) && (!owned || current()), "membership-consumer")
    api.consumeScopeValidationInputs(parent, domain)
    if (!owned) valid = false
  }, () => { throw Error("unowned child remains mandatory") })
  if (owned) { run(); assert.equal(calls, 2) }
  else assert.throws(run, /unowned child remains mandatory/u)
})

test("retiring a graph after consuming its pending metadata still rejects the original parent", t => {
  const { api, catalog, proof } = fixture(t), child = {}, parent = {}, domain = {}
  let retained = true
  const current = () => api.validateRequestInput(child, 0, 0, () => true, undefined, () => retained ? domain : undefined)
  assert.throws(() => api.withRequestInputValidation(() => {
    proof.current(catalog, [], control)
    current()
    api.validateRequestInput(parent, 0, 0, () => retained && proof.current(catalog, [], control) && current(), "membership-consumer")
    api.consumeScopeValidationInputs(parent, domain)
    retained = false
  }, () => { throw Error("retired original graph") }), /retired original graph/u)
})
