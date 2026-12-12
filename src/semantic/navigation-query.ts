import { pathToFileURL } from "node:url"
import type { SemanticDefinition, SemanticQuery, VersionedSemanticResult } from "../contracts/semantic-engine.js"
import type { SemanticDocumentPosition } from "../core/protocol.js"
import type { SemanticTypeQueryContext } from "../core/types/type-engine-contract.js"
import type { ProjectFileAccessPort } from "../core/workspace/document-store.js"
import { SemanticInputUnavailableError } from "../core/types/typescript-query-inputs.js"
import { withSynchronousInputPreparation, retainPreparedSourceDelivery } from "../project/request-input-validation.js"
import { toPublicRange } from "./legacy-result-mappers.js"

interface NavigationPreparation {
  readonly engine: Pick<SemanticTypeQueryContext, "define" | "typeDefinitions" | "implementations" | "isLibrarySource">
  readonly position: SemanticDocumentPosition
}

/** Preparation shares observations, while the existing engine lease owns the fresh final fence. */
export function runNavigationQuery(method: "define" | "typeDefinitions" | "implementations", query: SemanticQuery, ports: {
  sync(): void
  prepare(scope: boolean | "definition-fallback"): NavigationPreparation
  readonly fileAccess?: ProjectFileAccessPort
}): VersionedSemanticResult<SemanticDefinition[]> {
  return withSynchronousInputPreparation(() => {
    checkpoint(query.signal)
    ports.sync()
    let prepared = ports.prepare(method === "implementations")
    let definitions = prepared.engine[method](prepared.position)
    if (method === "define" && definitions.length === 0) {
      checkpoint(query.signal)
      const complete = ports.prepare("definition-fallback")
      definitions = complete.engine.define(complete.position)
      prepared = complete
    }
    const root = prepared.position.workspaceRoot
    if (root) for (const file of new Set(definitions.map(target => target.path))) {
      if (prepared.engine.isLibrarySource?.(file)) continue
      const proof = ports.fileAccess?.captureResultSourceProof?.(root, file)
      if (!proof) continue // Strict/legacy and resource sources retain their existing input guards.
      const validate = () => {
        checkpoint(query.signal)
        if (!proof()) throw new SemanticInputUnavailableError()
      }
      validate()
      retainPreparedSourceDelivery(proof, validate)
    }
    return { documentVersion: query.document.version, value: definitions.map(target => ({
      uri: pathToFileURL(target.path).href, range: toPublicRange(target.range),
    })) }
  })
}

function checkpoint(signal?: AbortSignal): void {
  if (signal?.aborted) throw signal.reason instanceof Error ? signal.reason : new Error("Semantic request cancelled")
}
