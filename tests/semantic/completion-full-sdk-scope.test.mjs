import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { createReadinessFixture, initializeReadinessFixture } from "../support/semantic-readiness-lsp.mjs"
import { positionAt } from "../support/resident-interactive-lsp.mjs"
import { waitForEvent } from "../support/semantic-recycle-lsp.mjs"

for (const sdk of ["unverified", "compatible"]) {
  test(`configured ${sdk} SDK completion keeps globals in a local Program and preserves global readiness`,
    { timeout: 30_000 }, async t => {
      const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
        ARKTS_REFERENCES_RESIDENT_FAST_PATH: undefined, ARKTS_REFERENCES_TRACE: "0",
        NODE_OPTIONS: ["tests/fixtures/completion-scope-owner.cjs", "tests/fixtures/unresponsive-semantic-worker.cjs"]
          .map(file => `--require=${JSON.stringify(path.resolve(file))}`).join(" ") })
      const folder = "app/src/main/ets", sourceRoot = path.join(f.workspace, folder)
      fs.mkdirSync(sourceRoot, { recursive: true })
      for (const name of Object.keys(f.sources)) fs.renameSync(path.join(f.workspace, name), path.join(sourceRoot, name))
      for (let i = 0; i < 96; i++) fs.writeFileSync(path.join(sourceRoot, `Unused${i}.ts`), "export {}\n")
      fs.writeFileSync(path.join(sourceRoot, "Globals.ts"), "declare const fixtureVisible: number\n")
      fs.writeFileSync(path.join(f.workspace, "build-profile.json5"), JSON.stringify({
        app: { products: [{ name: "default", compileSdkVersion: sdk === "compatible" ? 24 : "unmapped-sdk-alias" }] },
        modules: [{ name: "app", srcPath: "./app", targets: [{ name: "default", applyToProducts: ["default"] }] }],
      }))
      fs.writeFileSync(path.join(f.workspace, "app/build-profile.json5"), "{targets:[{name:'default'}]}")
      fs.writeFileSync(path.join(f.workspace, "app/oh-package.json5"), "{name:'app'}")
      await initializeReadinessFixture(f, 99)
      const expectedState = sdk === "compatible" ? "ready" : "partial"
      assert.equal(f.initialPreparation.semanticState, expectedState, JSON.stringify(f.initialPreparation))
      if (sdk === "compatible") assert.equal(f.initialPreparation.coverage.projectSources, 99)
      const uri = f.uri(`${folder}/Main.ets`), text = f.sources["Main.ets"] + "export const env = fixtureVisible\n\nenv"
      f.session.openDocument({ uri, version: 1, text })
      const ready = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: true })
      assert.equal(ready.result?.semanticState, expectedState, JSON.stringify(ready))
      const list = await f.session.request("textDocument/completion", {
        textDocument: { uri }, position: positionAt(text, text.length),
      })
      assert.equal(list.error, undefined, JSON.stringify(list))
      const item = list.result.items.find(item => item.label === "env"); assert.ok(item)
      assert.equal(list.result.isIncomplete, sdk !== "compatible", "preserve actual SDK incomplete coverage")
      const details = await f.session.request("completionItem/resolve", item)
      assert.match(details.result?.detail ?? "", /env: number/, JSON.stringify(details))
      const after = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: false })
      if (sdk === "compatible") {
        assert.equal(after.result?.semanticState, "ready", JSON.stringify(after))
        assert.equal(after.result.semanticGeneration, ready.result.semanticGeneration)
        assert.deepEqual(after.result.inputIdentity, ready.result.inputIdentity)
        assert.equal(after.result.coverage.projectSources, 99)
      }
      const rows = fs.readFileSync(path.join(f.directory, "completion-scope.jsonl"), "utf8").trim().split("\n").map(JSON.parse)
      const job = rows.find(row => row.method === "complete")
      const warm = rows.find(row => row.method === "semanticReadiness" && row.programs?.some(program => program.kind === "warm"))
      assert.ok(warm, "really prewarm the stable context; keep full root READY independently")
      assert.ok(job?.programs?.length, "observe the Program returned by an actual existing completion consumer")
      t.diagnostic(JSON.stringify({ sdk, job, before: ready.result?.semanticState,
        after: after.result?.semanticState, coverage: after.result?.coverage }))
      if (process.env.COMPLETION_SCOPE_EVIDENCE) {
        fs.writeFileSync(`${process.env.COMPLETION_SCOPE_EVIDENCE}-${sdk}.json`, JSON.stringify({
          sdk, text, initial: f.initialPreparation, ready, list, details, after, rows, events: f.events(),
        }, null, 2))
        fs.cpSync(path.join(f.directory, "logs"), `${process.env.COMPLETION_SCOPE_EVIDENCE}-${sdk}-logs`, { recursive: true })
      }
      assert.ok(job.programs.every(program => program.project <= 5),
        `unrelated modules must stay outside the interactive Program: ${JSON.stringify(job)}`)
      assert.ok(warm.programs.filter(program => program.kind === "warm").every(program => program.project <= 5),
        `module warmup must not construct an unused full project before full root certification: ${JSON.stringify(warm)}`)
      if (sdk === "compatible") {
        const updated = text.replace("export const env = fixtureVisible", "export let env: string = 'changed'")
        f.session.changeDocument({ uri, version: 2, text: updated })
        const edited = await f.session.request("textDocument/completion", {
          textDocument: { uri }, position: positionAt(updated, updated.length),
        })
        const fresh = edited.result?.items.find(item => item.label === "env"); assert.ok(fresh, JSON.stringify(edited))
        const resolved = await f.session.request("completionItem/resolve", fresh)
        assert.match(resolved.result?.detail ?? "", /env: string/, JSON.stringify(resolved))
        const stale = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: false })
        assert.equal(stale.error, undefined, JSON.stringify(stale))
        assert.notEqual(stale.result.semanticState, "ready", "local input success cannot renew the changed complete-root proof")
        const rebuilt = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: true })
        assert.equal(rebuilt.result?.semanticState, "ready", JSON.stringify(rebuilt))
        assert.equal(rebuilt.result.coverage.projectSources, 99)

      } else {
        const configPath = path.join(f.workspace, "build-profile.json5")
        const config = JSON.parse(fs.readFileSync(configPath, "utf8")); config.app.products[0].compileSdkVersion = 24
        fs.writeFileSync(configPath, JSON.stringify(config))
        f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
          params: { changes: [{ uri: f.uri("build-profile.json5"), type: 2 }] } })
        const params = { textDocument: { uri }, position: positionAt(text, text.length) }
        let upgraded = await f.session.request("textDocument/completion", params)
        if (upgraded.error?.code === -32803) upgraded = await f.session.request("textDocument/completion", params)
        assert.equal(upgraded.error, undefined, JSON.stringify(upgraded))
        assert.equal(upgraded.result.isIncomplete, false, "SDK repair is independent of the original partial preparation")
        const qualified = await f.session.request("arkts/semanticReadiness", { rootUri: f.rootUri, prepare: true })
        assert.equal(qualified.result?.semanticState, "ready", JSON.stringify(qualified))
        assert.equal(qualified.result.coverage.projectSources, 99)
      }
      // A workspace source outside the declared module has no projected owner.
      const outside = f.uri("Outside.ets"), outsideText = "export const outsideValue = fixtureVisible\noutsideV"
      fs.writeFileSync(path.join(f.workspace, "Outside.ets"), outsideText)
      f.session.transport.send({ jsonrpc: "2.0", method: "workspace/didChangeWatchedFiles",
        params: { changes: [{ uri: outside, type: 1 }] } })
      f.session.openDocument({ uri: outside, version: 1, text: outsideText })
      const fallback = await f.session.request("textDocument/completion", {
        textDocument: { uri: outside }, position: positionAt(outsideText, outsideText.length),
      })
      const outsideItem = fallback.result?.items.find(item => item.label === "outsideValue")
      assert.ok(outsideItem, JSON.stringify(fallback))
      const outsideDetails = await f.session.request("completionItem/resolve", outsideItem)
      assert.match(outsideDetails.result?.detail ?? "", /outsideValue: number/, JSON.stringify(outsideDetails))
      const currentRows = fs.readFileSync(path.join(f.directory, "completion-scope.jsonl"), "utf8").trim().split("\n").map(JSON.parse)
      const fallbackJob = currentRows.filter(row => row.method === "complete").at(-1)
      assert.ok(fallbackJob?.programs?.some(program => program.project === 100),
        `unknown module must retain complete fallback: ${JSON.stringify(fallbackJob)}`)
      fs.writeFileSync(path.join(f.directory, "unresponsive-fault.json"), JSON.stringify({ stage: "exit", remaining: 1 }))
      await waitForEvent(path.join(f.directory, "logs"), event => event.event === "semantic.worker.recovery.complete")
      const currentText = sdk === "compatible" ? text.replace("export const env = fixtureVisible", "export let env: string = 'changed'") : text
      const recovered = await f.session.request("textDocument/completion", { textDocument: { uri },
        position: positionAt(currentText, currentText.length) })
      const recoveredItem = recovered.result?.items.find(item => item.label === "env")
      assert.ok(recoveredItem, JSON.stringify(recovered))
      const recoveredDetail = await f.session.request("completionItem/resolve", recoveredItem)
      assert.match(recoveredDetail.result?.detail ?? "", sdk === "compatible" ? /env: string/ : /env: number/, JSON.stringify(recoveredDetail))
      const afterRecovery = fs.readFileSync(path.join(f.directory, "completion-scope.jsonl"), "utf8").trim().split("\n").map(JSON.parse)
      const recoveredJob = afterRecovery.filter(row => row.method === "complete").at(-1)
      assert.ok(recoveredJob?.programs?.every(program => program.project <= 5),
        `replacement must rebuild operation metadata, not silently fall back to the entire project: ${JSON.stringify(recoveredJob)}`)
      t.diagnostic(JSON.stringify({ sdk, recoveredJob }))
      assert.equal(f.events().filter(event => event.event === "semantic.worker.started").length, 2)
    })
}
