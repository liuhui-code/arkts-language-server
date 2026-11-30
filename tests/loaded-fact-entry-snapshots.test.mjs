import assert from "node:assert/strict"
import fs from "node:fs"
import test from "node:test"
import { membershipValidationFixture } from "./support/membership-validation-fixture.mjs"

test("fact entry snapshots include appended loads and release retired or reset inputs", t => {
  const { api, source } = membershipValidationFixture(t), second = source + ".next.ts"
  fs.writeFileSync(second, "export const next = 1\n")
  const witness = new api.LoadedConfigurationWitness()
  const load = file => witness.observe(file, () => fs.readFileSync(file, "utf8"))
  load(source)
  const current = witness.freshness(() => {}, "capture")
  assert.equal(current(), true)
  assert.equal(current(), true)
  load(second)
  assert.equal(current(), true, "a new fact-set revision must include appended inputs")
  fs.writeFileSync(second, "export const next = 2\n")
  assert.equal(current(), false, "entry reuse cannot hide an unnotified changed input")
  witness.reset()
  assert.equal(current(), false, "old epochs cannot regain validity after reset")
  load(second)
  const replacement = witness.freshness(() => {}, "capture")
  assert.equal(replacement(), true)
  assert.equal(witness.retireNamespaces([second]), true)
  assert.equal(replacement(), false)
  fs.unlinkSync(second)
  assert.equal(witness.freshness(() => {}, "capture")(), true,
    "retired inputs cannot survive in an old declared-entry snapshot")
})

test("a disappeared known source cannot certify old input but may retire only its original source facts", t => {
  const { api, source } = membershipValidationFixture(t)
  const witness = new api.LoadedConfigurationWitness()
  witness.observeSourceNamespace(source, () => fs.readFileSync(source, "utf8"))
  fs.unlinkSync(source)
  witness.observeChangedSourceRead(source, () => null)
  assert.equal(witness.freshness(() => {}), undefined, "the old source is never current")
  const rejected = witness.captureConfigurationBeforeSourceReset(() => {}, () => false)
  assert.equal(rejected.current(() => {}), false, "unknown or non-source ownership cannot authorize retirement")
  const sourceOnly = witness.captureConfigurationBeforeSourceReset(() => {}, file => file === source)
  assert.deepEqual(sourceOnly.facts, [], "the original source namespace can be retired")
  assert.equal(sourceOnly.current(() => {}), true)
  fs.writeFileSync(source, "export const restored = 1\n")
  witness.observeChangedSourceRead(source, () => fs.readFileSync(source, "utf8"))
  assert.equal(witness.freshness(() => {})?.(), true, "an actual guarded read can recover the source")
})

test("a failed source read cannot retire unclassified or configuration-owned facts", t => {
  const { api, source } = membershipValidationFixture(t), config = source + ".json"
  const witness = new api.LoadedConfigurationWitness()
  fs.writeFileSync(config, '{"sdk":24}')
  witness.observe(source, () => fs.readFileSync(source, "utf8"))
  witness.observe(config, () => fs.readFileSync(config, "utf8"))
  fs.unlinkSync(source)
  witness.observeChangedSourceRead(source, () => null)
  const capsule = witness.captureConfigurationBeforeSourceReset(() => {}, file => file === source)
  assert.ok(capsule.facts?.some(fact => fact.filePath === source), "an unclassified original owner cannot be relabeled source")
  assert.ok(capsule.facts?.some(fact => fact.filePath === config), "configuration facts remain original")
  assert.equal(capsule.current(() => {}), false)
  fs.writeFileSync(source, "restored source")
  witness.observeChangedSourceRead(source, () => fs.readFileSync(source, "utf8"))
  fs.writeFileSync(config, '{"sdk":25}')
  assert.equal(witness.freshness(() => {}, "capture")?.(), false, "source recovery cannot authorize changed configuration")
})

test("projection observations never memoize raw reset admission or out-of-request qualification", t => {
  const { api, source } = membershipValidationFixture(t)
  const witness = new api.LoadedConfigurationWitness()
  witness.observe(source, () => fs.readFileSync(source, "utf8"))
  const proof = witness.captureConfigurationBeforeSourceReset(() => {}, () => false)
  api.withRequestInputValidation(() => {
    assert.equal(proof.observeCurrent(() => {}), true)
    fs.writeFileSync(source, "export const replacement = 2\n")
    assert.equal(proof.current(() => {}), false, "reset admission must read again even inside the query")
  }, () => { throw Error("unexpected rejection") })
  assert.equal(proof.observeCurrent(() => {}), false, "request observations cannot escape their owner")
})

test("a registered SDK projection still performs its own raw final qualification", t => {
  const { api, source } = membershipValidationFixture(t)
  const witness = new api.LoadedConfigurationWitness()
  witness.observe(source, () => fs.readFileSync(source, "utf8"))
  const proof = witness.captureConfigurationBeforeSourceReset(() => {}, () => false)
  assert.throws(() => api.withRequestInputValidation(() => {
    assert.equal(api.validateRequestInput(proof, 0, 0, () => proof.observeCurrent(() => {})), true)
    fs.writeFileSync(source, "export const changed = 3\n")
  }, () => { throw Error("original final fact changed") }), /original final fact changed/)
})
