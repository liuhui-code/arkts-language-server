import fs from "node:fs"
import path from "node:path"
import os from "node:os"
import { createSdkPartialScopeFixture } from "./sdk-partial-scope-lsp.mjs"
import { initializeReadinessFixture } from "./semantic-readiness-lsp.mjs"
import { positionAt } from "./resident-interactive-lsp.mjs"
import { preparedNavigation } from "./prepared-navigation-lsp.mjs"

export async function committedInputFixture(t, { ready = false, setup, physicalTemp = false, mainText, mainFile = "Main.ets", expectedIndexedFiles = 100, ...env } = {}) {
  const fixture = createSdkPartialScopeFixture(t, undefined, {
    ARKTS_QUERY_INPUT_CONSISTENCY: undefined, ARKTS_TEST_DIAGNOSTIC_DELAY_MS: "5000", ...env,
  }, { temporaryDirectory: physicalTemp ? fs.realpathSync(os.tmpdir()) : undefined })
  const { f, folder, sourceRoot } = fixture
  if (ready) {
    const file = path.join(f.workspace, "build-profile.json5"), profile = JSON.parse(fs.readFileSync(file, "utf8"))
    profile.app.products[0].compileSdkVersion = 24
    fs.writeFileSync(file, JSON.stringify(profile))
  }
  const main = mainText ?? "export class C { private parse(x:number){return x} run(){return this.parse(1)} }\n"
  if (mainFile !== "Main.ets") fs.rmSync(path.join(sourceRoot, "Main.ets"))
  fs.writeFileSync(path.join(sourceRoot, mainFile), main)
  for (let i = 0; i < 96; i++) fs.writeFileSync(path.join(sourceRoot, `Unused${i}.ts`),
    `import "./Box"\nimport "./Unused${(i + 1) % 96}"\nexport const value${i} = ${i}\n`)
  setup?.({ f, folder, sourceRoot })
  await initializeReadinessFixture(f, expectedIndexedFiles)
  const uri = f.uri(`${folder}/${mainFile}`)
  f.session.openDocument({ uri, version: 1, text: main })
  const params = { textDocument: { uri }, position: positionAt(main, main.lastIndexOf("parse") + 1) }
  return { ...fixture, main, uri, params,
    // Semantic oracle queries wait by issuing a fresh public request after preparation.
    define: () => preparedNavigation(f.session, "textDocument/definition", params),
    expected: [{ uri, range: { start: positionAt(main, main.indexOf("parse")),
      end: positionAt(main, main.indexOf("parse") + 5) } }],
  }
}

export function addAugmentation(fixture) {
  const { sourceRoot, f, folder } = fixture
  const file = path.join(sourceRoot, "Unused0.ts")
  const text = fs.readFileSync(file, "utf8")
    + 'import {C} from "./Main"; declare module "./Main" { interface C { parse(x:string):string } }\n'
  fs.writeFileSync(file, text)
  const start = text.indexOf("parse(x:string)")
  return { file, uri: f.uri(`${folder}/Unused0.ts`), text,
    location: { uri: f.uri(`${folder}/Unused0.ts`), range: { start: positionAt(text, start), end: positionAt(text, start + 5) } } }
}
export const orderedLocations = rows => [...rows].sort((a, b) => a.uri.localeCompare(b.uri))
