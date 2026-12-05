import type { DocumentSnapshot } from "../contracts/document.js"
import type { SemanticCallHierarchySource } from "../contracts/semantic-engine.js"
import type { ProjectResolverPort } from "../contracts/project-resolver.js"
import type { LocalPackageResolver } from "../core/sdk/local-package-resolver.js"
import { SemanticInputUnavailableError } from "../core/types/typescript-query-inputs.js"
import { hasInvalidConfiguredSource } from "../project/semantic-unit-qualification.js"
import { toFilePath } from "./semantic-worker-file-identity.js"

/** Candidate/source-only verification does not manufacture a configured target.
 * Apply the same admission before all complete-workspace query strategies. */
export function assertGlobalSourceModel(resolver: LocalPackageResolver, projects: ProjectResolverPort,
  source: DocumentSnapshot | SemanticCallHierarchySource): void {
  if (invalidSource(resolver, projects, source)) throw new SemanticInputUnavailableError()
}

/** A failed configured target still owns document diagnostics, not global facts. */
export function diagnosticRootProfile(resolver: LocalPackageResolver, projects: ProjectResolverPort,
  source: DocumentSnapshot, fallback: "closure" | "current"): "closure" | "current" {
  return invalidSource(resolver, projects, source) ? "current" : fallback
}

function invalidSource(resolver: LocalPackageResolver, projects: ProjectResolverPort,
  source: DocumentSnapshot | SemanticCallHierarchySource): boolean {
  const uri = "workspaceRootUri" in source ? source.kind === "open" ? source.document.uri : source.uri : source.uri
  const rootUri = "workspaceRootUri" in source ? source.workspaceRootUri
    : source.source?.kind === "disk" ? source.source.rootUri : projects.projectFor(uri).rootUri
  const root = toFilePath(rootUri), file = toFilePath(uri)
  return !!root && !!file && hasInvalidConfiguredSource(resolver.projectFor(root), file)
}
