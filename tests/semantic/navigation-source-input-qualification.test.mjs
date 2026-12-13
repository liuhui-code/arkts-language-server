import assert from "node:assert/strict"
import { preparedNavigation } from "../support/prepared-navigation-lsp.mjs"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { createSdkPartialScopeFixture } from "../support/sdk-partial-scope-lsp.mjs"
import { initializeReadinessFixture } from "../support/semantic-readiness-lsp.mjs"
import { positionAt } from "../support/resident-interactive-lsp.mjs"

test("module-private value navigation has a source-bound input domain", { timeout: 30000 }, async t => {
  const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
    NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/source-navigation-guard-audit.cjs"))}`,
  })
  const original = "const TAG = 'picker'; export function run() { return TAG }\n"
  fs.writeFileSync(path.join(sourceRoot, "Main.ets"), original)
  await initializeReadinessFixture(f, 100)
  const uri = f.uri(`${folder}/Main.ets`), marker = path.join(f.directory, "source-reference-audit-on")
  f.session.openDocument({ uri, version: 1, text: original })
  fs.writeFileSync(marker, "actual module-private navigation jobs")
  let version = 1
  for (const text of [original, original, original.replace("return TAG", "return TAG + TAG"), original]) {
    if (version > 1) f.session.changeDocument({ uri, version, text })
    const response = await preparedNavigation(f.session, "textDocument/definition", { textDocument: { uri },
      position: positionAt(text, text.lastIndexOf("TAG") + 1) })
    assert.equal(response.error, undefined, JSON.stringify(response))
    assert.deepEqual(response.result, [{ uri, range: {
      start: positionAt(text, text.indexOf("TAG")), end: positionAt(text, text.indexOf("TAG") + 3),
    } }])
    version++
  }
  fs.unlinkSync(marker)
  const file = path.join(f.directory, "source-reference-guards.ndjson")
  const guards = fs.existsSync(file) ? fs.readFileSync(file, "utf8").trim().split("\n").filter(Boolean) : []
  t.diagnostic(JSON.stringify({ unrelatedGuards: guards.length }))
  assert.equal(guards.length, 0, "an unexported module value must not inspect unrelated project members")
  assert.equal(f.events().filter(row => row.event === "semantic.worker.started").length, 1)
  assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
})

test("parameter value navigation edits and repeats without inspecting unrelated project sources",
  { timeout: 30000 }, async t => {
  const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
    NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/source-navigation-guard-audit.cjs"))}`,
  })
  const original = "export function run(parameter: number) { return parameter + parameter }\n"
  fs.writeFileSync(path.join(sourceRoot, "Main.ets"), original)
  await initializeReadinessFixture(f, 100)
  const uri = f.uri(`${folder}/Main.ets`), marker = path.join(f.directory, "source-reference-audit-on")
  f.session.openDocument({ uri, version: 1, text: original })
  fs.writeFileSync(marker, "only actual navigation jobs")
  let version = 1
  for (const text of [original, original, original.replace("parameter + parameter", "parameter + parameter + 1"), original]) {
    if (version > 1) f.session.changeDocument({ uri, version, text })
    const response = await preparedNavigation(f.session, "textDocument/definition", { textDocument: { uri },
      position: positionAt(text, text.lastIndexOf("parameter") + 1) })
    assert.equal(response.error, undefined, JSON.stringify(response))
    assert.deepEqual(response.result, [{ uri, range: {
      start: positionAt(text, text.indexOf("parameter")), end: positionAt(text, text.indexOf("parameter") + 9),
    } }])
    version++
  }
  fs.unlinkSync(marker)
  const file = path.join(f.directory, "source-reference-guards.ndjson")
  const guards = fs.existsSync(file) ? fs.readFileSync(file, "utf8").trim().split("\n").filter(Boolean) : []
  t.diagnostic(JSON.stringify({ unrelatedGuards: guards.length }))
  assert.equal(guards.length, 0, "a proven parameter value definition must not visit unrelated project members")
  assert.equal(f.events().filter(row => row.event === "semantic.worker.started").length, 1)
  assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
})

test("local value navigation edits and repeats without inspecting unrelated project sources",
  { timeout: 30000 }, async t => {
  const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
    NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/source-navigation-guard-audit.cjs"))}`,
  })
  const original = "// 🧪 UTF-16\nexport function run() { let local = 1; return local + local }\n"
  fs.writeFileSync(path.join(sourceRoot, "Main.ets"), original)
  await initializeReadinessFixture(f, 100)
  const uri = f.uri(`${folder}/Main.ets`)
  f.session.openDocument({ uri, version: 1, text: original })
  const marker = path.join(f.directory, "source-reference-audit-on")
  fs.writeFileSync(marker, "only actual navigation jobs")
  let version = 1
  for (const text of [original, original, original.replace("local + local", "local + local + local"), original]) {
    if (version > 1) f.session.changeDocument({ uri, version, text })
    const response = await preparedNavigation(f.session, "textDocument/definition", { textDocument: { uri },
      position: positionAt(text, text.lastIndexOf("local") + (version % 2 ? 1 : 5)) })
    assert.equal(response.error, undefined, JSON.stringify(response))
    assert.deepEqual(response.result, [{ uri, range: {
      start: positionAt(text, text.indexOf("local")), end: positionAt(text, text.indexOf("local") + 5),
    } }])
    version++
  }
  fs.unlinkSync(marker)
  const file = path.join(f.directory, "source-reference-guards.ndjson")
  const guards = fs.existsSync(file) ? fs.readFileSync(file, "utf8").trim().split("\n").filter(Boolean) : []
  t.diagnostic(JSON.stringify({ unrelatedGuards: guards.length }))
  assert.equal(guards.length, 0, "a proven lexical navigation must not visit unrelated project members")
  assert.equal(f.events().filter(row => row.event === "semantic.worker.started").length, 1)
  assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
})


test("bounded value navigation equals the same-input full compiler and refuses signature-sensitive contexts",
  { timeout: 60000 }, async t => {
  const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
    NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/source-navigation-oracle.cjs"))}`,
  })
  const dependency = "export function make(...args: any[]) { return 1 }\nexport function tag(...args: any[]) { return 1 }\nexport class Box { method() {return 1} }\n"
  fs.writeFileSync(path.join(sourceRoot, "Dep.ets"), dependency)
  await initializeReadinessFixture(f, 101)
  const uri = f.uri(`${folder}/Main.ets`), marker = path.join(f.directory, "full-navigation-oracle")
  const cases = [
    ["binary read", "let local=1; return local+local", true],
    ["return", "let local=make; return local", true],
    ["void", "let local=1; void local", true],
    ["typeof", "let local=1; return typeof local", true],
    ["await", "let local=make; return await local", true],
    ["parenthesized value", "let local=make; return (local)", true],
    ["non-null value", "let local=make; return local!", true],
    ["cast value", "let local=make; return local as unknown", true],
    ["concise closure", "let local=1; return () => local", true],
    ["conditional", "let local=1; return true ? local : 0", true],
    ["array value", "let local=1; return [local]", true],
    ["spread value", "let local=[1]; return [...local]", true],
    ["template value", "let local=1; return `value ${local}`", true],
    ["wrapped call", "let local=make; return (local)()", false],
    ["asserted call", "let local=make; return (local as any)()", false],
    ["non-null call", "let local=make; return local!()", false],
    ["receiver", "let local=new Box(); return local.method()", true],
    ["element receiver", "let local=[1]; return local[0]", true],
    ["argument", "let local=1; return make(local)", true],
    ["assignment", "let local=1; local=2", true],
    ["prefix", "let local=1; return ++local", true],
    ["postfix", "let local=1; return local++", true],
    ["capture", "let local=1; return () => {return local}", true],
    ["shadowed block", "let local=1; {let local=2; void local} return local", true],
    ["call", "let local=make; return local()", false],
    ["tag", "let local=tag; return local`x`", false],
    ["constructor", "let local=Box; return new local()", false],
    ["shorthand", "let local=1; return {local}", false],
    ["computed key", "let local='x'; return {[local]:1}", false],
    ["type query", "let local=Box; let x: typeof local", false],
    ["destructure", "let {local}={local:1}; return local", false],
    ["eval", "let local=1; eval('local'); return local", false],
  ]
  let version = 0
  for (const [name, body, qualified] of cases) {
    const text = `import {make,tag,Box} from './Dep'\nexport function run(){${body}}\n`
    if (!version) f.session.openDocument({ uri, version: ++version, text })
    else f.session.changeDocument({ uri, version: ++version, text })
    const params = { textDocument: { uri }, position: positionAt(text, text.lastIndexOf("local") + 1) }
    fs.writeFileSync(marker, "same-input full project compiler oracle")
    const full = await preparedNavigation(f.session, "textDocument/definition", params)
    fs.unlinkSync(marker)
    const before = f.events().filter(row => row.event === "navigation.source-owner.complete").length
    const current = await preparedNavigation(f.session, "textDocument/definition", params)
    assert.equal(full.error, undefined, name + JSON.stringify(full))
    assert.equal(current.error, undefined, name + JSON.stringify(current))
    assert.ok(full.result.length, name + " must have actual compiler targets")
    assert.deepEqual(current.result, full.result, name)
    assert.equal(f.events().filter(row => row.event === "navigation.source-owner.complete").length - before,
      Number(qualified), name + " must respect the declared profile")
    if (["call", "tag"].includes(name)) assert.equal(current.result.length, 2,
      name + " must retain the external signature as well as the local declaration")
  }
  assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
})

test("parameter and module-private definitions equal the full project across binding and export boundaries",
  { timeout: 60000 }, async t => {
  const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
    NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/source-navigation-oracle.cjs"))}`,
  })
  fs.writeFileSync(path.join(sourceRoot, "Dep.ets"),
    "export function apply(f:(external:number)=>number){return f(1)}\nexport function make(){return 1}\n")
  await initializeReadinessFixture(f, 101)
  const uri = f.uri(`${folder}/Main.ets`), marker = path.join(f.directory, "full-navigation-oracle")
  const cases = [
    ["parameter", "export function run(parameter:number){return parameter}", true],
    ["parameter end cursor", "export function run(parameter:number){return parameter}", true, 9],
    ["parameter declaration", "export function run(parameter:number){}", true],
    ["optional parameter", "export function run(parameter?:number){return parameter}", true],
    ["rest parameter", "export function run(...parameter:number[]){return parameter}", true],
    ["default parameter", "export function run(parameter=make()){return parameter}", true],
    ["arrow parameter", "export const run=(parameter:number)=>parameter", true],
    ["contextual parameter", "export const result=apply(parameter=>parameter)", true],
    ["method parameter", "export class C{run(parameter:number){return parameter}}", true],
    ["object method parameter", "export const obj={run(parameter:number){return parameter}}", true],
    ["closure", "export function run(parameter:number){return ()=>parameter}", true],
    ["shadowed parameter", "export function run(parameter:number){return ((parameter:number)=>parameter)(2)}", true],
    ["callee", "export function run(parameter:typeof make){return parameter()}", false],
    ["wrapped callee", "export function run(parameter:typeof make){return (parameter as any)()}", false],
    ["type query", "export function run(parameter:number){let x:typeof parameter}", false],
    ["shorthand", "export function run(parameter:number){return {parameter}}", false],
    ["parameter property", "export class C{constructor(public parameter:number){void parameter}}", false],
    ["destructured parameter", "export function run({parameter}:{parameter:number}){return parameter}", false],
    ["private module", "const parameter=1; export function run(){return parameter}", true],
    ["module shadowed by parameter", "const parameter=1; export function run(parameter:number){return parameter}", true],
    ["direct export", "export const parameter=1; export function run(){return parameter}", false],
    ["named export alias", "const parameter=1; export {parameter as other}; function run(){return parameter}", false],
    ["default export expression", "const parameter=1; export default parameter; function run(){return parameter}", false],
  ]
  let version = 0
  for (const [name, body, qualified, cursor = 1] of cases) {
    const text = `import {apply,make} from './Dep'\n${body}\n`
    if (!version) f.session.openDocument({ uri, version: ++version, text })
    else f.session.changeDocument({ uri, version: ++version, text })
    const params = { textDocument: { uri }, position: positionAt(text, text.lastIndexOf("parameter") + cursor) }
    fs.writeFileSync(marker, "same-input actual full project oracle")
    const full = await preparedNavigation(f.session, "textDocument/definition", params)
    fs.unlinkSync(marker)
    const before = f.events().filter(row => row.event === "navigation.source-owner.complete").length
    const bounded = await preparedNavigation(f.session, "textDocument/definition", params)
    assert.equal(full.error, undefined, name + JSON.stringify(full))
    assert.equal(bounded.error, undefined, name + JSON.stringify(bounded))
    assert.ok(full.result.length, name + " must have real full-project targets")
    assert.deepEqual(bounded.result, full.result, name)
    assert.equal(f.events().filter(row => row.event === "navigation.source-owner.complete").length - before,
      Number(qualified), name + " must respect the input domain")
  }
  assert.equal(f.events().filter(row => row.event === "semantic.worker.started").length, 1)
  assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
})

test("navigation cost hints preserve Unicode and cursor boundaries without granting ambiguous syntax authority",
  { timeout: 30000 }, async t => {
  const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
    NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/source-navigation-oracle.cjs"))}`,
  })
  await initializeReadinessFixture(f, 100)
  const uri = f.uri(`${folder}/Main.ets`), marker = path.join(f.directory, "full-navigation-oracle")
  const cases = [
    ["$value", "export function run($value:number){return $value}", true],
    ["参数", "export function run(参数:number){return 参数}", true],
    ["parameter", "export function run(/*before*/parameter/*after*/:number){return parameter}", false],
    ["\\u0070arameter", "export function run(\\u0070arameter:number){return \\u0070arameter}", false],
    ["parameter", "const object={first:1,parameter:2}; export const selected=object.parameter", false],
  ]
  let version = 0
  for (const [name, body, qualified] of cases) {
    const text = `${body}\n`
    if (!version) f.session.openDocument({ uri, version: ++version, text })
    else f.session.changeDocument({ uri, version: ++version, text })
    const offset = text.lastIndexOf(name) + (qualified ? name.length : 1)
    const params = { textDocument: { uri }, position: positionAt(text, offset) }
    fs.writeFileSync(marker, "actual full compiler oracle before cost hint")
    const full = await preparedNavigation(f.session, "textDocument/definition", params)
    fs.unlinkSync(marker)
    const count = () => f.events().filter(e => e.event === "navigation.source-owner.complete").length
    const before = count(), bounded = await preparedNavigation(f.session, "textDocument/definition", params)
    assert.equal(full.error, undefined, body + JSON.stringify(full))
    assert.equal(bounded.error, undefined, body + JSON.stringify(bounded))
    assert.ok(full.result.length, body)
    assert.deepEqual(bounded.result, full.result, body)
    assert.equal(count() - before, Number(qualified), body)
  }
  assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
})

test("an arrow parameter after a large embedded literal does not stall before its source query",
  { timeout: 30000 }, async t => {
  const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t)
  const text = `const payload="${"a".repeat(200000)}"\nexport const run=parameter=>parameter\n`
  fs.writeFileSync(path.join(sourceRoot, "Main.ets"), text)
  await initializeReadinessFixture(f, 100)
  const uri = f.uri(`${folder}/Main.ets`)
  f.session.openDocument({ uri, version: 1, text })
  const response = await preparedNavigation(f.session, "textDocument/definition", {
    textDocument: { uri }, position: positionAt(text, text.lastIndexOf("parameter") + 1),
  }, { timeoutMs: 10000 }) // Existing protocol observation bound, not a 500ms SLA.
  assert.equal(response.error, undefined, JSON.stringify(response))
  assert.deepEqual(response.result, [{ uri, range: {
    start: positionAt(text, text.indexOf("parameter")), end: positionAt(text, text.indexOf("parameter") + 9),
  } }])
  assert.equal(f.events().filter(e => e.event === "navigation.source-owner.complete").length, 1)
  assert.equal(f.events().filter(e => e.event === "semantic.worker.started").length, 1)
  assert.equal(f.events().filter(e => e.event === "semantic.worker.unresponsive").length, 0)
  assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
})

test("a script-global variable retains external declaration merging", { timeout: 30000 }, async t => {
  const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t)
  const main = "const TAG=1; function run(){return TAG}\n"
  const global = "interface TAG { external:number }\n"
  fs.writeFileSync(path.join(sourceRoot, "Main.ets"), main)
  fs.writeFileSync(path.join(sourceRoot, "Global.ets"), global)
  await initializeReadinessFixture(f, 100)
  const uri = f.uri(`${folder}/Main.ets`)
  f.session.openDocument({ uri, version: 1, text: main })
  const response = await preparedNavigation(f.session, "textDocument/definition", { textDocument: { uri },
    position: positionAt(main, main.lastIndexOf("TAG") + 1) })
  assert.equal(response.error, undefined, JSON.stringify(response))
  assert.equal(response.result.length, 2, "global interface and value share the actual compiler symbol")
  assert.deepEqual(new Set(response.result.map(result => result.uri)), new Set([uri, f.uri(`${folder}/Global.ets`)]))
  assert.equal(f.events().filter(row => row.event === "navigation.source-owner.complete").length, 0)
  assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
})

for (const [name, main, barrel, augmentation, symbol] of [
  ["private member", "export class C { private parse(x:number){return x} run(){return this.parse(1)} }\n",
    "export {}\n", 'import {C} from "./Main"; declare module "./Main" { interface C { parse(x:string):string } }\n', "parse"],
  ["default class via barrel", "export default class C { private parse(x:number){return x} run(){return this.parse(1)} }\n",
    'export {default as C} from "./Main"\n', 'import {C} from "./Barrel"; declare module "./Barrel" { interface C { parse(x:string):string } }\n', "parse"],
  ["exported variable", "export const TAG=1; export function run(){return TAG}\n",
    "export {}\n", 'import {TAG} from "./Main"; declare module "./Main" { interface TAG { x:number } }\n', "TAG"],
]) test(`external augmentation remains authoritative for ${name}`, { timeout: 30000 }, async t => {
  const { f, folder, sourceRoot } = createSdkPartialScopeFixture(t, undefined, {
    NODE_OPTIONS: `--require=${JSON.stringify(path.resolve("tests/fixtures/source-navigation-oracle.cjs"))}`,
  })
  for (const [file, text] of [["Main.ets", main], ["Barrel.ets", barrel], ["Augment.ets", augmentation]]) {
    fs.writeFileSync(path.join(sourceRoot, file), text)
  }
  await initializeReadinessFixture(f, 101)
  const uri = f.uri(`${folder}/Main.ets`), marker = path.join(f.directory, "full-navigation-oracle")
  f.session.openDocument({ uri, version: 1, text: main })
  const params = { textDocument: { uri }, position: positionAt(main, main.lastIndexOf(symbol) + 1) }
  fs.writeFileSync(marker, "full project augmentation oracle")
  const full = await preparedNavigation(f.session, "textDocument/definition", params)
  fs.unlinkSync(marker)
  const before = f.events().filter(row => row.event === "navigation.source-owner.complete").length
  for (let i = 0; i < 2; i++) {
    const response = await preparedNavigation(f.session, "textDocument/definition", params)
    assert.equal(response.error, undefined, JSON.stringify(response))
    assert.equal(full.error, undefined, JSON.stringify(full))
    assert.deepEqual(response.result, full.result)
    assert.equal(response.result.length, 2, "must preserve the actual compiler's merged declarations")
    assert.deepEqual(new Set(response.result.map(result => result.uri)),
      new Set([uri, f.uri(`${folder}/Augment.ets`)]))
  }
  assert.equal(f.events().filter(row => row.event === "navigation.source-owner.complete").length, before,
    "same-file/private/default is not proof against external augmentation")
  assert.deepEqual((await f.session.close()).exit, { code: 0, signal: null })
})
