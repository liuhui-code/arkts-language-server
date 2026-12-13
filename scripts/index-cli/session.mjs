import { spawn } from "node:child_process"

export const fault = (code, message) => Object.assign(new Error(message), { code })

/** One invocation owns one native process and its absolute deadline. */
export class IndexSession {
  constructor(executable, timeoutMs) {
    this.nextId = 0
    this.pending = new Map()
    this.waiters = new Set()
    this.buffer = Buffer.alloc(0)
    this.lastProgress = null
    this.lastRequestMethod = null
    this.failure = undefined
    this.exited = false
    this.child = spawn(executable, [], { stdio: ["pipe", "pipe", "pipe"], shell: false })
    this.closed = new Promise(resolve => {
      this.child.once("close", (code, signal) => {
        this.exited = true
        clearTimeout(this.deadline)
        this.fail(fault("sidecar_exit", `Sidecar closed (code=${code}, signal=${signal})`))
        resolve({ code, signal })
      })
    })
    this.child.once("error", () => this.fail(fault("sidecar_spawn", "Cannot start index sidecar; build it or supply --sidecar")))
    this.child.stdin.on("error", () => this.fail(fault("sidecar_io", "Cannot write sidecar input")))
    this.child.stdout.on("error", () => this.fail(fault("sidecar_io", "Cannot read sidecar output")))
    this.child.stderr.on("data", chunk => process.stderr.write(chunk))
    this.child.stdout.on("data", chunk => this.accept(chunk))
    this.deadline = setTimeout(() => this.fail(fault("timeout", `Index command exceeded ${timeoutMs}ms`)), timeoutMs)
    this.interrupt = () => this.fail(fault("cancelled", "Index command interrupted"))
    process.on("SIGINT", this.interrupt)
    process.on("SIGTERM", this.interrupt)
  }

  fail(error) {
    this.failure ??= error
    for (const waiter of this.pending.values()) waiter.reject(this.failure)
    this.pending.clear()
    for (const waiter of this.waiters) waiter.reject(this.failure)
    this.waiters.clear()
    if (!this.exited) this.child.kill("SIGTERM")
  }

  accept(chunk) {
    if (this.failure) return
    this.buffer = Buffer.concat([this.buffer, chunk])
    if (this.buffer.length > 16 * 1024 * 1024) {
      this.fail(fault("sidecar_protocol", "Sidecar frame exceeds 16 MiB")); return
    }
    let boundary
    while ((boundary = this.buffer.indexOf(10)) >= 0) {
      const line = this.buffer.subarray(0, boundary).toString("utf8")
      this.buffer = this.buffer.subarray(boundary + 1)
      try {
        const message = JSON.parse(line)
        if (message?.protocol !== 1) throw new Error("Invalid protocol")
        if (typeof message.event === "string") {
          if (message.event === "maintenance/progress") this.observeProgress(message)
          for (const waiter of this.waiters) {
            if (waiter.matches(message)) { this.waiters.delete(waiter); waiter.resolve(message) }
          }
        } else {
          const pending = this.pending.get(message.id)
          if (!pending || typeof message.ok !== "boolean") throw new Error("Invalid response envelope")
          if (message.ok && message.result && typeof message.result === "object" && !Array.isArray(message.result)) {
            this.pending.delete(message.id)
            pending.resolve(message.result)
          }
          else if (!message.ok && typeof message.error?.code === "string" && typeof message.error?.message === "string") {
            this.pending.delete(message.id)
            pending.reject(fault(message.error.code, message.error.message))
          } else throw new Error("Invalid response payload")
        }
      } catch { this.fail(fault("sidecar_protocol", "Malformed sidecar response")); return }
    }
  }

  request(method, params = {}) {
    if (this.failure) return Promise.reject(this.failure)
    this.lastRequestMethod = method
    const id = ++this.nextId
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.child.stdin.write(`${JSON.stringify({ protocol: 1, id, method, params })}\n`)
    })
  }

  event(matches) {
    if (this.failure) return Promise.reject(this.failure)
    return new Promise((resolve, reject) => this.waiters.add({ matches, resolve, reject }))
  }

  observeProgress(message) {
    const progress = {}
    for (const key of ["discovered", "indexed", "rejected"])
      if (Number.isSafeInteger(message[key]) && message[key] >= 0) progress[key] = message[key]
    if (["QuickCheck", "ForeignKeys", "Fts"].includes(message.validation?.stage)) {
      progress.validation = { stage: message.validation.stage }
      for (const key of ["vmSteps", "activitySequence", "stageElapsedMs"])
        if (Number.isFinite(message.validation[key])) progress.validation[key] = message.validation[key]
    }
    this.lastProgress = progress
  }

  diagnosticSnapshot() {
    return { observationScope: "cli-invocation", sidecarPid: this.child.pid ?? null,
      lastRequestMethod: this.lastRequestMethod, lastProgress: this.lastProgress }
  }

  async close() {
    let shutdownError
    try {
      if (!this.failure) {
        const stopTimer = setTimeout(() => this.fail(fault("sidecar_shutdown", "Sidecar shutdown did not settle")), 1000)
        try { await this.request("shutdown") }
        catch (error) { shutdownError = error }
        finally { clearTimeout(stopTimer) }
        this.child.stdin.end()
      }
      const killTimer = setTimeout(() => { if (!this.exited) this.child.kill("SIGKILL") }, 1000)
      let closed
      try { closed = await this.closed }
      finally { clearTimeout(killTimer) }
      if (shutdownError) throw shutdownError
      if (closed.code !== 0) throw fault("sidecar_shutdown", "Sidecar did not exit normally")
    } finally {
      clearTimeout(this.deadline)
      process.off("SIGINT", this.interrupt)
      process.off("SIGTERM", this.interrupt)
    }
  }
}
