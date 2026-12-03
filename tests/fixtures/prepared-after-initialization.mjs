import fs from "node:fs"
import path from "node:path"
import { LspSession } from "../support/lsp-session.mjs"

// This pressure scenario observes runtime admission, after the one-time initial
// exemption. Await the real public terminal instead of relying on two concurrent
// prepare calls accidentally executing twice. No product code/timer is patched.
if (path.basename(process.argv[1] ?? "") === "replay-references.mjs") {
  const request = LspSession.prototype.request
  const observed = new WeakSet()
  LspSession.prototype.request = async function(method, params, options) {
    if (method === "arkts/semanticReadiness" && params.prepare === true && !observed.has(this)) {
      observed.add(this)
      const terminal = await this.transport.notification("arkts/semanticPreparation",
        message => message.params.rootUri === params.rootUri && message.params.phase !== "started", 5000)
      if (terminal.params.phase !== "complete") throw Error("Runtime pressure control requires completed initialization")
      fs.writeFileSync(process.env.ARKTS_TEST_POST_INIT_RECEIPT,
        JSON.stringify({ phase: terminal.params.phase, rootUri: params.rootUri, at: Date.now() }))
    }
    return request.call(this, method, params, options)
  }
}
