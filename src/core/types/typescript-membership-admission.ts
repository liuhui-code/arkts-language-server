import { normalizedSourcePathSet } from "../../project/normalized-source-paths.js"
import type { SemanticWorkspaceView, ProjectMembershipSnapshot } from "../workspace/document-store.js"
import { membershipUpdate } from "./typescript-compiler-inputs.js"

interface MembershipPort {
  catalog(revision: number): void
  begin(membership: ProjectMembershipSnapshot): void
  replace(paths: ReadonlySet<string>): void
  reset(): void
  scripts(): Iterable<string>
  snapshots(): Iterable<string>
  owns(file: string): boolean
  removeScript(file: string): void
  removeSnapshot(file: string): void
  removeContent(file: string): void
}

/** Input admission owns mutations; the immutable path set is shared lexical data only. */
export function admitCompilerMembership(workspace: SemanticWorkspaceView,
  previous: Parameters<typeof membershipUpdate>[1], port: MembershipPort): boolean {
  const membership = workspace.projectMembership
  if (!membership) return false
  const update = membershipUpdate(workspace, previous)
  if (update === "none") return false
  if (update === "catalog") { port.catalog(membership.revision); return false }
  port.begin(membership)
  if (membership.status === "partial") {
    for (const file of previous.paths) port.removeScript(file)
    port.replace(new Set())
    port.reset()
    return true
  }
  const next = normalizedSourcePathSet(membership.paths)
  for (const file of port.scripts()) if (port.owns(file) && !next.has(file)) port.removeScript(file)
  for (const file of previous.paths) if (!next.has(file)) {
    port.removeSnapshot(file)
    port.removeContent(file)
  }
  for (const file of port.snapshots()) if (!next.has(file)) port.removeSnapshot(file)
  port.replace(next)
  return true
}
