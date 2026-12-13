import fs from "node:fs"
import path from "node:path"
import { createReadinessFixture, initializeReadinessFixture } from "./semantic-readiness-lsp.mjs"
import { positionAt } from "./resident-interactive-lsp.mjs"
import { preparedNavigation } from "./prepared-navigation-lsp.mjs"

export async function originalScopeFixture(t, { empty = false, env = {} } = {}) {
  const f = createReadinessFixture(t, { ARKTS_BENCHMARK_CONTROL: "0", ARKTS_MEMORY_BUDGET_MB: undefined,
    ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000",
    NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/original-scope-preparation.cjs"))}`, ...env })
  for (const name of Object.keys(f.sources)) fs.unlinkSync(path.join(f.workspace, name))
  const main = "export class A { method(): number { return 1 } }\nnew A()." + (empty ? "missing" : "method") + "()\n"
  const files = { "b/src/main/ets/Main.ets": main,
    "a/src/main/ets/Unused.ets": "export class Unused {}\n", "a/src/main/ets/B.ets": "export class B {}\n" }
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(f.workspace, name)), { recursive: true })
    fs.writeFileSync(path.join(f.workspace, name), text)
  }
  fs.writeFileSync(path.join(f.workspace, "build-profile.json5"), JSON.stringify({
    app: { products: [{ name: "default", compileSdkVersion: "unmapped-sdk-alias" }] },
    modules: ["a", "b"].map(name => ({ name, srcPath: "./" + name,
      targets: [{ name: "default", applyToProducts: ["default"] }] })) }))
  for (const name of ["a", "b"]) {
    fs.writeFileSync(path.join(f.workspace, name, "build-profile.json5"), "{targets:[{name:'default'}]}")
    fs.writeFileSync(path.join(f.workspace, name, "oh-package.json5"), JSON.stringify({ name,
      ...(name === "b" ? { dependencies: { missing: "file:../absent" } } : {}) }))
  }
  await initializeReadinessFixture(f, 3)
  const uri = f.uri("b/src/main/ets/Main.ets")
  const params = { textDocument: { uri }, position: positionAt(main, main.lastIndexOf(empty ? "missing" : "method") + 1) }
  const expected = empty ? [] : [{ uri, range: { start: positionAt(main, main.indexOf("method")), end: positionAt(main, main.indexOf("method") + 6) } }]
  return { f, uri, main, params, expected,
    open: () => f.session.openDocument({ uri, version: 1, text: main }),
    define: () => preparedNavigation(f.session, "textDocument/definition", params),
    builds: () => fs.readFileSync(path.join(f.directory, "original-scope-builds.ndjson"), "utf8").trim().split("\n").map(JSON.parse) }
}
export async function until(read, label) {
  const deadline = performance.now() + 4000
  while (performance.now() < deadline) {
    const value = read()
    if (value) return value
    await new Promise(resolve => setTimeout(resolve, 10))
  }
  throw Error(label)
}
