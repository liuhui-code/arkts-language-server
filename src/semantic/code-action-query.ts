import { pathToFileURL } from "node:url"
import type { DocumentSnapshot, TextPosition } from "../contracts/document.js"
import type { SemanticCodeAction, SemanticCodeActionQuery, SemanticCodeActionResolveQuery,
  SemanticResolvedCodeAction, VersionedSemanticResult } from "../contracts/semantic-engine.js"
import type { SemanticDocumentPosition } from "../core/protocol.js"
import type { SemanticTypeQueryContext } from "../core/types/type-engine-contract.js"
import { withSynchronousInputPreparation } from "../project/request-input-validation.js"
import { toLegacyRange, toPublicRange } from "./legacy-result-mappers.js"

interface Preparation {
  readonly engine: Pick<SemanticTypeQueryContext, "codeActions" | "resolveCodeAction">
  readonly position: SemanticDocumentPosition
}
interface Ports { sync(): void; prepare(position: TextPosition): Preparation }

function prepared<Result>(query: { readonly document: DocumentSnapshot; readonly signal?: AbortSignal },
  position: TextPosition, ports: Ports, run: (context: Preparation) => Result): VersionedSemanticResult<Result> {
  return withSynchronousInputPreparation(() => {
    if (query.signal?.aborted) throw query.signal.reason instanceof Error ? query.signal.reason : new Error("Semantic request cancelled")
    ports.sync()
    return { documentVersion: query.document.version, value: run(ports.prepare(position)) }
  })
}

/** List and resolve share original preparation observations; their query leases
 * still execute independent final validation. No asynchronous work enters this scope. */
export function runCodeActions(query: SemanticCodeActionQuery, ports: Ports): VersionedSemanticResult<SemanticCodeAction[]> {
  return prepared(query, query.range.start, ports, ({ engine, position }) => engine
    .codeActions(position, toLegacyRange(query.range)).map(action => ({
      title: action.title, kind: action.kind, fingerprint: action.fingerprint,
      diagnostic: { range: toPublicRange(action.diagnostic.range), severity: action.diagnostic.severity,
        code: action.diagnostic.code, message: action.diagnostic.message, source: "arkts" as const },
    })))
}

export function runCodeActionResolve(query: SemanticCodeActionResolveQuery,
  ports: Ports): VersionedSemanticResult<SemanticResolvedCodeAction | null> {
  return prepared(query, query.action.diagnostic.range.start, ports, ({ engine, position }) => {
    const action = engine.resolveCodeAction(position, toLegacyRange(query.action.diagnostic.range), query.action.fingerprint)
    return action ? {
      title: action.title, kind: action.kind, fingerprint: action.fingerprint,
      diagnostic: { range: toPublicRange(action.diagnostic.range), severity: action.diagnostic.severity,
        code: action.diagnostic.code, message: action.diagnostic.message, source: "arkts" as const },
      edits: action.edits.map(edit => ({ uri: pathToFileURL(edit.path).href, range: toPublicRange(edit.range),
        newText: edit.newText, expectedVersion: edit.expectedVersion })),
    } : null
  })
}
