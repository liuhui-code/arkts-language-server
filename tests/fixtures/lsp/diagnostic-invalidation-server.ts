import { pathToFileURL } from "node:url"
import type { DocumentSnapshot } from "../../../src/contracts/document.js"
import type { SemanticDocumentQuery, SemanticEnginePort, SemanticQuery } from "../../../src/contracts/semantic-engine.js"
import { runLanguageServer } from "../../../src/lsp/run-language-server.js"
import { SingleRootProjectResolver } from "../../../src/project/single-root-project-resolver.js"

let rejectDiagnosis: ((error: Error) => void) | undefined
let first = true
const preparationListeners = new Set<(rootUri: string) => void>()
const semantic = {
  onDidPrepareProject(listener: (rootUri: string) => void) {
    preparationListeners.add(listener)
    return () => { preparationListeners.delete(listener) }
  },
  async complete(query: SemanticQuery) {
    const emit = () => { for (const listener of preparationListeners) listener(query.document.workspaceId) }
    const before = process.env.ARKTS_TEST_DIAGNOSTIC_ERROR === "preparation-before"
    if (before) emit()
    rejectDiagnosis?.(Object.assign(new Error("fixture preparation handoff"), { code: "preparation-pending" }))
    if (!before) setImmediate(emit)
    return { documentVersion: query.document.version, value: { items: [], isIncomplete: false } }
  },
  sync(document: DocumentSnapshot) {
    if (document.uri.endsWith("/B.ets") && document.version === 2) {
      const error = Object.assign(new Error("fixture dependency changed"), {
        code: process.env.ARKTS_TEST_DIAGNOSTIC_ERROR ?? "content-modified",
      })
      rejectDiagnosis?.(error)
    }
  },
  close() {}, dispose() { preparationListeners.clear() },
  async diagnose(query: SemanticDocumentQuery) {
    if (first && query.document.uri.endsWith("/A.ets")) {
      first = false
      const result = new Promise<never>((_resolve, reject) => { rejectDiagnosis = reject })
      const body = JSON.stringify({ jsonrpc: "2.0", method: "window/logMessage",
        params: { type: 3, message: "fixture diagnosis entered" } })
      process.stdout.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`)
      return result
    }
    return { documentVersion: query.document.version, value: [] }
  },
}
runLanguageServer({ semantic: semantic as unknown as SemanticEnginePort,
  projects: new SingleRootProjectResolver(pathToFileURL(process.cwd()).href) })
