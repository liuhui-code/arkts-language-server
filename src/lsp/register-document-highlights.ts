import type { Connection } from "vscode-languageserver/node.js"
import type { SemanticEnginePort, SemanticDocumentHighlight } from "../contracts/semantic-engine.js"
import type { SemanticRequestRunner } from "./semantic-request-runner.js"

/** Optional visual feedback: unavailable preparation is a valid null result. */
export function registerDocumentHighlights(connection: Connection, semantic: Pick<SemanticEnginePort, "documentHighlights">,
  requests: SemanticRequestRunner,
  validate: (params: unknown) => void,
  kind: (value: SemanticDocumentHighlight["kind"]) => 1 | 2 | 3) {
  connection.onDocumentHighlight(async (params, token) => {
    validate(params)
    const result = await requests.run({
      method: "textDocument/documentHighlight", documentUri: params.textDocument.uri, token,
      identityKey: `${params.position.line}:${params.position.character}`,
      coalesceKey: `${params.position.line}:${params.position.character}`,
      fallback: null as SemanticDocumentHighlight[] | null,
      execute: (document, signal) => semantic.documentHighlights({ document, position: params.position, signal }),
    })
    return result?.map(highlight => ({ range: highlight.range, kind: kind(highlight.kind) })) ?? null
  })
}
