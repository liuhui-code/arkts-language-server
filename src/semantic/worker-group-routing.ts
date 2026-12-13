import { qualifiedSourceUnit } from "../project/semantic-unit-qualification.js"
import type { DocumentSnapshot } from "../contracts/document.js"
import type { LocalPackageResolver } from "../core/sdk/local-package-resolver.js"
import { toFilePath } from "./semantic-worker-file-identity.js"

/** Advisory coalescing only; the Worker independently admits its actual group owner. */
export function workerPreparationGroup(resolver: LocalPackageResolver, document: DocumentSnapshot): string | undefined {
  const root = toFilePath(document.workspaceId), file = toFilePath(document.uri)
  if (!root || !file) return undefined
  return qualifiedSourceUnit(resolver.projectFor(root), file)?.moduleRoot
}
