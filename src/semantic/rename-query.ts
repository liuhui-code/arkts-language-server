import { pathToFileURL } from "node:url"
import type { SemanticQuery, SemanticRenameQuery, SemanticPrepareRenameOutcome,
  SemanticRenameOutcome, VersionedSemanticResult } from "../contracts/semantic-engine.js"
import type { SemanticDocumentPosition } from "../core/protocol.js"
import type { SemanticTypeQueryContext } from "../core/types/type-engine-contract.js"
import { withSynchronousInputPreparation } from "../project/request-input-validation.js"
import { toPublicRange } from "./legacy-result-mappers.js"

interface Preparation {
  readonly engine: Pick<SemanticTypeQueryContext, "prepareRename" | "rename">
  readonly position: SemanticDocumentPosition
}
interface Ports { sync(): void; prepare(): Preparation }

function prepared<Result>(query: SemanticQuery, ports: Ports,
  run: (context: Preparation) => Result): VersionedSemanticResult<Result> {
  return withSynchronousInputPreparation(() => {
    if (query.signal?.aborted) throw query.signal.reason instanceof Error ? query.signal.reason : new Error("Semantic request cancelled")
    ports.sync()
    return { documentVersion: query.document.version, value: run(ports.prepare()) }
  })
}

export function runPrepareRenameQuery(query: SemanticQuery,
  ports: Ports): VersionedSemanticResult<SemanticPrepareRenameOutcome> {
  return prepared(query, ports, ({ engine, position }) => {
    const result = engine.prepareRename(position)
    return result.status === "ready" ? {
      status: "ready" as const, range: toPublicRange(result.range), placeholder: result.placeholder,
    } : result
  })
}

export function runRenameQuery(query: SemanticRenameQuery, ports: Ports): VersionedSemanticResult<SemanticRenameOutcome> {
  return prepared(query, ports, ({ engine, position }) => {
    const result = engine.rename(position, query.newName)
    return result.status === "complete" ? {
      status: "complete" as const,
      edits: result.edits.map(edit => ({ uri: pathToFileURL(edit.path).href,
        range: toPublicRange(edit.range), newText: edit.newText, expectedVersion: edit.expectedVersion })),
    } : result
  })
}
