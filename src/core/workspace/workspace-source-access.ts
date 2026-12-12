import fs from "node:fs"
import path from "node:path"
import type { SemanticOperationControl } from "./document-store.js"
import type { ProjectFileSetCacheEntry } from "./project-membership-catalog.js"
import { readProjectAdmissionToken } from "./project-membership-access.js"
import { readAdmittedProjectSourceSnapshot } from "./admitted-project-source-read.js"
import { canonicalWorkspaceRoot, isInside } from "./physical-path-identity.js"
import { committedInputsForRoot } from "../../project/committed-query-inputs.js"
import { relativePathWithinRoot, sameResolvedPath } from "../../project/path-identity.js"
import { sourceStatIdentity } from "./workspace-disk-source.js"
import { SOURCE_EXTENSIONS } from "./workspace-source-enumerator.js"

interface SourceAccess {
  readonly entries: ReadonlyMap<string, ProjectFileSetCacheEntry>
  control(): SemanticOperationControl
  native(): boolean
  loaded(file: string): { readonly available: boolean; readonly physicalPath: string; readonly diskFingerprint: string | null } | undefined
  overlay(file: string): { readonly content: string; readonly documentVersion?: number } | undefined
}

/** Store-owned access to existing catalog/read facts; no additional source cache. */
export class WorkspaceSourceAccess {
  constructor(private readonly port: SourceAccess) {}

  tokenFor(root: string, revision: number, file: string): string | undefined {
    this.port.control().checkpoint()
    return readProjectAdmissionToken(this.port.entries, root, revision, file)
  }

  readSnapshot(root: string, revision: number, file: string, token: string) {
    const p = this.port
    p.control().checkpoint()
    const resolved = path.resolve(file)
    if (this.tokenFor(root, revision, resolved) !== token) return null
    return readAdmittedProjectSourceSnapshot({ filePath: resolved, canonicalRootId: root, token,
      operationControl: p.control(), nativeCatalog: p.native() ? p.entries.get(root) : undefined })
  }

  /** A committed body version does not authorize a missing or retargeted output name. */
  captureResultSourceProof(rootPath: string, source: string): (() => boolean) | undefined {
    const input = committedInputsForRoot(rootPath), file = path.resolve(source)
    if (!input || !SOURCE_EXTENSIONS.some(extension => file.endsWith(extension))
      || relativePathWithinRoot(rootPath, file) === undefined) return undefined
    const p = this.port, root = canonicalWorkspaceRoot(rootPath), entry = p.entries.get(root)
    if (input.member !== entry) return () => false
    const overlay = p.overlay(file)
    if (overlay) return () => {
      p.control().checkpoint()
      const current = p.overlay(file)
      return input.current() && current?.content === overlay.content && current?.documentVersion === overlay.documentVersion
    }
    const token = entry?.diskIdentities.get(file)
    const relative = entry?.scanRoot && relativePathWithinRoot(entry.scanRoot, file)
    const loaded = p.loaded(file)
    const original = token && p.native() && relative !== undefined
      ? { token, physical: path.resolve(root, relative) }
      : loaded?.available && loaded.diskFingerprint
        ? { token: loaded.diskFingerprint, physical: loaded.physicalPath } : undefined
    // Unknown catalog/loaded facts belong to the original dependency/SDK owner.
    if (!original) return undefined
    if (!isInside(root, original.physical)) return () => false
    const fields = original.token.split(":").map(Number)
    if (fields.length !== 5) return () => false
    return () => {
      p.control().checkpoint()
      if (!input.current() || p.entries.get(root) !== entry || p.overlay(file)) return false
      const current = sourceNamespaceCurrent(file, original.physical, original.token, fields)
      p.control().checkpoint()
      return current
    }
  }
}

function sourceNamespaceCurrent(file: string, physical: string, token: string, fields: readonly number[]): boolean {
  try {
    const before = fs.statSync(file), resolved = fs.realpathSync.native(file), after = fs.statSync(file)
    if (!before.isFile() || !after.isFile() || !sameResolvedPath(resolved, physical)) return false
    if (Number.isSafeInteger(fields[0]) && fields[0] >= 0 && Number.isSafeInteger(fields[1]) && fields[1] > 0) {
      return before.dev === fields[0] && before.ino === fields[1] && after.dev === fields[0] && after.ino === fields[1]
    }
    // Weak identities retain the conservative full observation comparison.
    return sourceStatIdentity(before) === token && sourceStatIdentity(after) === token
  } catch { return false }
}
