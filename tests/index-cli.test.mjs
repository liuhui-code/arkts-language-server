import assert from "node:assert/strict"
import { spawn, spawnSync } from "node:child_process"
import { once } from "node:events"
import path from "node:path"
import { fileURLToPath } from "node:url"
import test from "node:test"
import fs from "node:fs"
import os from "node:os"
import { pathToFileURL } from "node:url"
import { IndexSession } from "../scripts/index-cli/session.mjs"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const entry = path.join(root, "scripts/index-cli.mjs")
function cli(command, input = {}, flags = []) {
  const run = spawnSync(process.execPath, [entry, command, ...flags], {
    input: JSON.stringify(input), encoding: "utf8", timeout: 15_000,
  })
  assert.ifError(run.error)
  return { ...run, body: JSON.parse(run.stdout) }
}

test("index CLI discovers versioned machine contracts without starting a server", () => {
  const result = cli("schema", {}, ["--sidecar", "/missing/native"])
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.body.schemaVersion, 1)
  assert.equal(result.body.ok, true)
  const commands = result.body.result.commands
  for (const name of ["build", "search", "exports", "references", "status", "doctor", "diagnose-log"]) {
    assert.equal(commands[name].inputSchema.type, "object")
    assert.equal(commands[name].inputSchema.additionalProperties, false)
  }
  assert.equal(commands.references.semantics, "index-candidates")
  assert.equal(commands.build.mutatesIndex, true)
  assert.equal(commands["diagnose-log"].mutatesIndex, false)
  assert.equal(result.body.result.outputSchema.properties.schemaVersion.const, 1)
  assert.equal(commands.search.annotations.readOnlyHint, false)
  assert.equal(commands["diagnose-log"].annotations.readOnlyHint, true)
})

test("index CLI builds a real workspace and preserves qualified symbol locations", t => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-index-cli-"))
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }))
  const workspaceRoot = fs.realpathSync(temporary)
  const cacheDirectory = path.join(temporary, "cache")
  const source = path.join(workspaceRoot, "Example.ets")
  fs.writeFileSync(source, "export class Example {}\n")
  const input = { workspaceRoot, cacheDirectory }
  const build = cli("build", input)
  assert.equal(build.status, 0, JSON.stringify(build.body))
  assert.equal(build.body.result.outcome, "qualified")
  assert.equal(build.body.result.qualification.scanComplete, true)
  const search = cli("search", { ...input, query: "Example", reconcile: true })
  assert.equal(search.status, 0, JSON.stringify(search.body))
  assert.equal(search.body.result.completeness, "ready")
  assert.equal(search.body.result.items[0].name, "Example")
  assert.equal(search.body.result.items[0].uri, pathToFileURL(source).href)
  assert.deepEqual(search.body.result.items[0].range.start, { line: 0, character: 13 })
  assert.ok(search.body.result.qualification)
  const reopened = cli("search", { ...input, query: "Example" })
  assert.equal(reopened.status, 0, JSON.stringify(reopened.body))
  assert.notEqual(reopened.body.result.completeness, "ready")
  assert.equal(reopened.body.result.qualification, null)
  const exported = cli("exports", { ...input, query: "Example", reconcile: true })
  assert.equal(exported.status, 0, JSON.stringify(exported.body))
  assert.equal(exported.body.result.items[0].exportedName, "Example")
  const references = cli("references", { ...input, declarationUri: pathToFileURL(source).href,
    declarationPosition: { line: 0, character: 13 }, reconcile: true })
  assert.equal(references.status, 0, JSON.stringify(references.body))
  assert.equal(references.body.result.supported, true)
  assert.ok(references.body.result.uris.includes(pathToFileURL(source).href))
  const doctor = cli("doctor", input)
  assert.equal(doctor.status, 0, JSON.stringify(doctor.body))
  assert.equal(doctor.body.result.observationScope, "new-cli-session")
  assert.equal(doctor.body.result.ideSession, "not-observed")
  assert.match(doctor.body.result.executable.sha256, /^[0-9a-f]{64}$/)
  assert.equal(doctor.body.result.readers.activeReaderTasks, 0)
  const status = cli("status", input)
  assert.equal(status.status, 0, JSON.stringify(status.body))
  assert.equal(status.body.result.maintenance.activeMaintenanceTasks, 0)
  fs.writeFileSync(source, "export class Changed {}\n")
  const changed = cli("search", { ...input, query: "Example", reconcile: true })
  assert.equal(changed.status, 0, JSON.stringify(changed.body))
  assert.deepEqual(changed.body.result.items, [])
})

test("CLI errors are machine-readable and reject invalid inputs before spawning", () => {
  const invalid = cli("search", { workspaceRoot: "/missing", cacheDirectory: "/missing", query: "x", limit: 0 }, ["--sidecar", "/missing"])
  assert.equal(invalid.status, 2)
  assert.equal(invalid.body.error.code, "invalid_input")
  const missing = cli("status", { workspaceRoot: "/missing", cacheDirectory: "/missing" }, ["--sidecar", "/missing"])
  assert.equal(missing.status, 1)
  assert.equal(missing.body.error.code, "sidecar_spawn")
  assert.equal(cli("unknown").status, 2)
})

test("offline diagnosis isolates one PID and reports evidence without inferring worker liveness", t => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-index-log-"))
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }))
  const logFile = path.join(temporary, "server.log")
  const record = (pid, event, fields = {}) => JSON.stringify({ schema: 1, pid, event,
    level: "info", ts: "2026-12-13T05:30:00.000Z", ...fields })
  const text = [record(8, "semantic.worker.unresponsive", { level: "error" }),
    record(7, "server.started"), record(7, "semantic.worker.started", { threadId: 1 }),
    record(7, "request.completed", { method: "textDocument/definition", rssBytes: 2_000_000_000,
      message: "PRIVATE_SOURCE", text: "PRIVATE_TOKEN" }),
    record(7, "request.completed", { method: "textDocument/definition", rssBytes: 100_000_000 }),
    "corrupt-complete-record", '{"pid":7,"event":"par'].join("\n")
  fs.writeFileSync(logFile, text)
  const diagnosed = cli("diagnose-log", { logFile, pid: 7 }, ["--sidecar", "/missing"])
  assert.equal(diagnosed.status, 0, JSON.stringify(diagnosed.body))
  const result = diagnosed.body.result
  assert.equal(result.pid, 7)
  assert.equal(result.workerLiveness, "unknown")
  assert.equal(result.workerStarts, 1)
  assert.equal(result.watchdogFailures, 0)
  assert.equal(result.latestRssBytes, 100_000_000)
  assert.equal(result.malformedLines, 1)
  assert.equal(result.trailingPartialLine, true)
  assert.equal(result.sessionStartObserved, true)
  assert.doesNotMatch(diagnosed.stdout, /PRIVATE_SOURCE|PRIVATE_TOKEN/)
  assert.equal(fs.readFileSync(logFile, "utf8"), text)
})

test("CLI enforces an absolute native deadline and returns after child cleanup", () => {
  // Node with piped stdin waits for EOF, providing a real silent child on all platforms.
  const result = cli("status", { workspaceRoot: root, cacheDirectory: root },
    ["--sidecar", process.execPath, "--timeout-ms", "100"])
  assert.equal(result.status, 3)
  assert.equal(result.body.error.code, "timeout")
  assert.equal(result.body.error.evidence.observationScope, "cli-invocation")
  assert.equal(result.body.error.evidence.lastRequestMethod, "initialize")
  assert.equal(result.body.error.evidence.lastProgress, null)
})

test("bounded log diagnosis exposes truncation and the latest observed PID session", t => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-bounded-log-"))
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }))
  const logFile = path.join(temporary, "server.log")
  const line = event => `${JSON.stringify({ pid: 4, event, ts: "2026-12-13T05:30:00Z" })}\n`
  fs.writeFileSync(logFile, line("semantic.worker.unresponsive") + " ".repeat(2048) + "\n"
    + line("server.started") + line("semantic.worker.started"))
  const result = cli("diagnose-log", { logFile, pid: 4, maxBytes: 1024 }).body.result
  assert.equal(result.watchdogFailures, 0)
  assert.equal(result.workerStarts, 1)
  assert.equal(result.bytesRead, 1024)
  assert.ok(result.omittedBytes > 0)
  assert.equal(result.evidenceComplete, false)
  const absent = cli("diagnose-log", { logFile, pid: 99 }).body.result
  assert.equal(absent.conclusion, "no-matching-records")
  assert.equal(absent.workerLiveness, "unknown")
  const missing = cli("diagnose-log", { logFile: path.join(temporary, "missing"), pid: 4 })
  assert.equal(missing.status, 1)
  assert.equal(missing.body.error.code, "ENOENT")
})

test("malformed native replies reject their caller and still clean up the real child", { timeout: 3000 }, async t => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-bad-native-"))
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }))
  const preload = path.join(temporary, "reply.cjs")
  fs.writeFileSync(preload, 'process.stdout.write(JSON.stringify({protocol:1,event:"maintenance/progress",discovered:3,indexed:1,uri:"PRIVATE_URI",validation:{stage:"Fts",vmSteps:42,message:"PRIVATE_MESSAGE"}})+"\\n");process.stdout.write(JSON.stringify({protocol:1,id:1,ok:true,result:null})+"\\n");setInterval(()=>{},1000)\n')
  const previous = process.env.NODE_OPTIONS
  let session
  try {
    process.env.NODE_OPTIONS = `--require ${JSON.stringify(preload)}`
    session = new IndexSession(process.execPath, 500)
  } finally {
    if (previous === undefined) delete process.env.NODE_OPTIONS
    else process.env.NODE_OPTIONS = previous
  }
  try {
    await assert.rejects(session.request("initialize"), { code: "sidecar_protocol" })
    assert.deepEqual(session.diagnosticSnapshot().lastProgress,
      { discovered: 3, indexed: 1, validation: { stage: "Fts", vmSteps: 42 } })
    assert.doesNotMatch(JSON.stringify(session.diagnosticSnapshot()), /PRIVATE_URI|PRIVATE_MESSAGE/)
  } finally { await session.close().catch(() => {}) }
})

test("CLI stdin preserves Unicode paths across byte chunk boundaries", { timeout: 5000 }, async t => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-cli-unicode-"))
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }))
  const logFile = path.join(temporary, "诊断.log")
  fs.writeFileSync(logFile, "")
  const input = Buffer.from(JSON.stringify({ logFile, pid: 7 }))
  const boundary = input.indexOf(Buffer.from("诊")) + 1
  const child = spawn(process.execPath, [entry, "diagnose-log"], { stdio: ["pipe", "pipe", "pipe"] })
  t.after(() => { if (child.exitCode === null) child.kill() })
  let stdout = ""
  child.stdout.on("data", chunk => { stdout += chunk })
  child.stderr.resume()
  const closed = once(child, "close")
  child.stdin.write(input.subarray(0, boundary))
  await new Promise(resolve => setTimeout(resolve, 300))
  child.stdin.end(input.subarray(boundary))
  const [code] = await closed
  assert.equal(code, 0, stdout)
  assert.equal(JSON.parse(stdout).result.conclusion, "no-matching-records")
})
