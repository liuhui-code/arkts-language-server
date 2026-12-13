import fs from "node:fs"
import path from "node:path"
import { createReadinessFixture, initializeReadinessFixture } from "./semantic-readiness-lsp.mjs"
import { positionAt } from "./resident-interactive-lsp.mjs"
import { preparedNavigation } from "./prepared-navigation-lsp.mjs"

export async function moduleQualificationFixture(t, fault = "target", { global = false, buildScripts = false, outside = false, env = {} } = {}) {
  const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
    ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000",
    ...(buildScripts ? { NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/group-source-inputs.cjs"))}` } : {}),
    ...(global ? { NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/original-scope-preparation.cjs"))}` } : {}), ...env })
  for (const name of Object.keys(f.sources)) fs.unlinkSync(path.join(f.workspace, name))
  const main = global ? 'export const value: SharedGlobal = undefined as any\nvalue.method()\n' : "export class A { method(): number { return 1 } }\nnew A().method()\n"
  const sources = {
    "a/src/main/ets/Main.ets": main,
    "a/src/main/ets/Unused.ets": "export class UnusedA {}\n",
    "b/src/main/ets/B.ets": "export class B { method(): number { return 2 } }\n",
    "b/src/main/ets/Unused.ets": "export class UnusedB {}\n",
    "c/src/main/ets/C.ets": 'import { B } from "../../../../b/src/main/ets/B"\nexport const value = new B().method()\n',
    "c/src/main/ets/Unused.ets": "export class UnusedC {}\n",
    ...(outside ? { "a/outside/Outside.ets": "export class Outside { method(){return 1} }\nnew Outside().method()\n" } : {}),
    ...(buildScripts ? { "b/hvigorfile.ts": 'module.exports = require("build-tool").tasks\n', "b/arbitrary-tool.ts": 'module.exports = require("other-tool").tasks\n' } : {}),
    ...(global ? { "b/src/main/ets/Global.d.ts": 'interface SharedGlobal { method(): number }\n' } : {}),
  }
  for (const [name, text] of Object.entries(sources)) {
    fs.mkdirSync(path.dirname(path.join(f.workspace, name)), { recursive: true })
    fs.writeFileSync(path.join(f.workspace, name), text)
  }
  fs.writeFileSync(path.join(f.workspace, "build-profile.json5"), JSON.stringify({
    app: { products: [{ name: "default", compileSdkVersion: "unmapped-sdk-alias" }] },
    modules: ["a", "b", "c"].map(name => ({ name, srcPath: "./" + name,
      targets: [{ name: "default", applyToProducts: ["default"] }] })) }))
  for (const name of ["a", "b", "c"]) {
    if (!(name === "b" && fault === "missing-profile")) fs.writeFileSync(path.join(f.workspace, name, "build-profile.json5"),
      name === "b" && fault === "target" ? "{targets:[{name:'other'}]}" : "{targets:[{name:'default'}]}")
    fs.writeFileSync(path.join(f.workspace, name, "oh-package.json5"), JSON.stringify({ name,
      ...(name === "b" && fault === "dependency" ? { dependencies: { absent: "file:../absent" } } : {}),
      ...(name === "c" ? { dependencies: { b: "file:../b" } } : {}) }))
  }
  await initializeReadinessFixture(f, Object.keys(sources).length)
  const uri = f.uri("a/src/main/ets/Main.ets")
  const params = { textDocument: { uri }, position: positionAt(main, main.lastIndexOf("method") + 1) }
  const expected = [{ uri, range: { start: positionAt(main, main.indexOf("method")), end: positionAt(main, main.indexOf("method") + 6) } }]
  return { f, main, uri, params, expected, sources,
    open: () => f.session.openDocument({ uri, version: 1, text: main }),
    define: () => preparedNavigation(f.session, "textDocument/definition", params) }
}
