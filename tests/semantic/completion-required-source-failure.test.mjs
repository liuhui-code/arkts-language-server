import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { createReadinessFixture } from "../support/semantic-readiness-lsp.mjs"
import { positionAt } from "../support/resident-interactive-lsp.mjs"

const loader = "--require=" + JSON.stringify(path.resolve("tests/fixtures/semantic-group-source-read-failure.cjs"))
function writer(workspace) {
  return (name, content) => {
    const file = path.join(workspace, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, content)
  }
}
function completion(f, file, text) {
  return f.session.request("textDocument/completion", { textDocument: { uri: f.uri(file) },
    position: positionAt(text, text.lastIndexOf("recovered.") + "recovered.".length) })
}
function hover(f, file) {
  return f.session.request("textDocument/hover", { textDocument: { uri: f.uri(file) },
    position: { line: 0, character: 14 } })
}

for (const partial of [false, true]) {
  test(`necessary source read failure refuses completion only in its owner and recovers (SDK-partial=${partial})`,
    { timeout: 30_000 }, async t => {
      const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0",
        ARKTS_MEMORY_BUDGET_MB: undefined, NODE_OPTIONS: loader })
      const query = "a/src/main/ets/000Query.ets", other = "b/src/main/ets/Query.ets"
      const text = "declare const recovered: Recovered\nexport const result = recovered.restoredMember\n"
      const write = writer(f.workspace)
      write("build-profile.json5", JSON.stringify({
        app: { products: [{ name: "default", compileSdkVersion: partial ? "unmapped-sdk-alias" : 24 }] },
        modules: ["a", "b"].map(name => ({ name, srcPath: "./" + name,
          targets: [{ name: "default", applyToProducts: ["default"] }] })),
      }))
      for (const name of ["a", "b"]) {
        write(name + "/build-profile.json5", "{targets:[{name:'default'}]}")
        write(name + "/oh-package.json5", JSON.stringify({ name }))
      }
      write(query, text)
      write(other, "export const unused = 1\n")
      write("a/src/main/ets/ZRecovered.ets", "class Recovered { restoredMember: number = 1 }\n")
      for (let i = 0; i < 270; i++) write(`a/src/main/ets/Filler${String(i).padStart(3, "0")}.ets`,
        `export const filler${i} = ${i}\n`)
      await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
      const prepared = await f.session.transport.notification("arkts/semanticPreparation",
        message => message.params.phase === "complete", 20_000)
      assert.equal(prepared.params.report.semanticState, partial ? "partial" : "ready")
      const first = await completion(f, query, text)
      t.diagnostic(JSON.stringify({ partial, firstError: first.error, firstIncomplete: first.result?.isIncomplete }))
      const fault = JSON.parse(fs.readFileSync(path.join(f.directory, "group-source-read-failure.json"), "utf8"))
      assert.equal(fault.pid, f.session.transport.child.pid)
      assert.ok(fault.threadId > 0 && fault.stack.includes("TypeScriptLazySnapshots.load"))
      assert.equal(first.error?.code, -32803, "known missing necessary input cannot publish an empty complete answer")
      assert.equal(first.result, undefined)
      const repeated = await completion(f, query, text)
      assert.equal(repeated.error?.code, -32803)
      assert.equal(repeated.result, undefined)
      const failedHover = await f.session.request("textDocument/hover", {
        textDocument: { uri: f.uri(query) },
        position: positionAt(text, text.lastIndexOf("restoredMember") + 1),
      })
      assert.equal(failedHover.error?.code, -32803, "a missing required source cannot publish an any/empty hover")
      assert.equal(failedHover.result, undefined)
      const healthy = await hover(f, other)
      assert.equal(healthy.error, undefined, JSON.stringify(healthy))
      assert.match(JSON.stringify(healthy.result), /unused: 1/)
      fs.writeFileSync(path.join(f.directory, "release-group-source-read-failure"), "release")
      write(other, "export const unused = 2\n")
      f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
        params: { changes: [{ uri: f.uri(other), type: 2 }] } })
      const recovered = await completion(f, query, text)
      assert.equal(recovered.error, undefined, JSON.stringify(recovered))
      const items = Array.isArray(recovered.result) ? recovered.result : recovered.result.items
      assert.ok(items.some(item => item.label === "restoredMember"), "a witnessed catalog update retries the actual missing source")
      assert.equal(recovered.result.isIncomplete, false, "the now-loaded local type has a complete member list")
      const readiness = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: false })
      assert.equal(readiness.error, undefined, JSON.stringify(readiness))
      if (partial) assert.equal(readiness.result.semanticState, "partial", "local recovery cannot repair SDK qualification")
      else assert.notEqual(readiness.result.semanticState, "ready", "local queries cannot renew the changed complete-root proof")
      const fresh = await hover(f, other)
      assert.equal(fresh.error, undefined, JSON.stringify(fresh))
      assert.match(JSON.stringify(fresh.result), /unused: 2/)
      assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 1)
      assert.equal(f.events().filter(event => event.event === "semantic.worker.recovery.complete").length, 0)
      assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
    })
}

test("source failure is bound to the compiler input version across scope and overlay changes", { timeout: 30_000 }, async t => {
  const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0",
    ARKTS_MEMORY_BUDGET_MB: undefined, NODE_OPTIONS: loader })
  const base = "a/src/main/ets/", query = base + "000Query.ets", clean = base + "001Clean.ets"
  const text = 'import { Recovered } from "./Filler000"\nconst recovered = new Recovered()\nexport const result = recovered.restoredMember\n'
  const safe = "const recovered = { safe: 1 }\nexport const result = recovered.safe\n"
  const write = writer(f.workspace)
  write("build-profile.json5", JSON.stringify({
    app: { products: [{ name: "default", compileSdkVersion: "unmapped-sdk-alias" }] },
    modules: [{ name: "a", srcPath: "./a", targets: [{ name: "default", applyToProducts: ["default"] }] }],
  }))
  write("a/build-profile.json5", "{targets:[{name:'default'}]}")
  write("a/oh-package.json5", "{name:'a'}")
  write(query, text)
  write(clean, safe)
  write(base + "ZRecovered.ets", "export class Recovered { restoredMember: number = 1 }\n")
  for (let i = 0; i < 270; i++) write(base + `Filler${String(i).padStart(3, "0")}.ets`,
    `export { Recovered } from "./${i === 269 ? "ZRecovered" : `Filler${String(i + 1).padStart(3, "0")}`}"\n`)
  const release = path.join(f.directory, "release-group-source-read-failure")
  fs.writeFileSync(release, "initially disarmed")
  await f.session.initialize({ initializationOptions: { sdk: { path: f.sdk } } })
  const prepared = await f.session.transport.notification("arkts/semanticPreparation",
    message => message.params.phase === "complete", 20_000)
  assert.equal(prepared.params.report.semanticState, "partial")
  fs.rmSync(release)
  const bad = await completion(f, query, text)
  assert.ok(fs.existsSync(path.join(f.directory, "group-source-read-failure.json")), "the actual lazy read fault must have executed")
  assert.equal(bad.error?.code, -32803)
  assert.equal(bad.result, undefined)
  const unaffected = await completion(f, clean, safe)
  assert.equal(unaffected.error, undefined, JSON.stringify(unaffected))
  assert.ok(unaffected.result.items.some(item => item.label === "safe"), "a new scope omits the failed dependency")
  const stillBad = await completion(f, query, text)
  assert.equal(stillBad.error?.code, -32803)
  assert.equal(stillBad.result, undefined)
  f.session.openDocument({ uri: f.uri(query), version: 1, text })
  f.session.changeDocument({ uri: f.uri(query), version: 2, text: safe })
  const edited = await completion(f, query, safe)
  assert.equal(edited.error, undefined, JSON.stringify(edited))
  assert.ok(edited.result.items.some(item => item.label === "safe"), "a body edit removes the dependency without changing the root path")
  assert.equal(edited.result.isIncomplete, false)
  assert.equal(fs.readFileSync(path.join(f.workspace, query), "utf8"), text, "the unsaved edit remains isolated")
  assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 1)
  assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
})
