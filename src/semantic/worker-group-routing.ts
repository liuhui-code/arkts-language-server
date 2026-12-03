import type { DocumentSnapshot } from "../contracts/document.js"
import type { LocalPackageResolver } from "../core/sdk/local-package-resolver.js"
import { toFilePath } from "./semantic-worker-file-identity.js"

/** Advisory coalescing only; the Worker independently admits its actual group owner. */
export function workerPreparationGroup(resolver: LocalPackageResolver, document: DocumentSnapshot): string | undefined {
  const root = toFilePath(document.workspaceId), file = toFilePath(document.uri)
  if (!root || !file) return undefined
  const model = resolver.projectFor(root), graph = model.semanticGraph()
  if (graph.status !== "ready" || !graph.complete) return undefined
  const scope = model.scopeFor(file)
  return scope.status === "ready" ? scope.moduleRoot : undefined
}
