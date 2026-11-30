import type ts from "typescript"
import type { LocalPackageResolver } from "../sdk/local-package-resolver.js"
import type { ProjectSdkSelection } from "../sdk/project-sdk.js"
import type { ProjectFileAccessPort } from "../workspace/document-store.js"
import type { ResidentReferenceProofFailure } from "./typescript-resident-reference-state.js"

export type TypeScriptSdkAmbientProfile = "full" | "common" | "core"

/** Construction contract of the existing owned language service. */
export interface TypeScriptLanguageServiceEngineOptions {
  onSdkSelected?: (workspaceRoot: string, selection: ProjectSdkSelection) => void
  onScriptAdmission?: (fields: Readonly<Record<string, number>>) => void
  onResidentReferenceProofFailure?: (failure: ResidentReferenceProofFailure) => void
  packageResolver?: LocalPackageResolver
  checkpoint?: () => void
  hostCancellationToken?: ts.HostCancellationToken
  readSourceFile?: (filePath: string) => string | null
  projectFileAccess?: ProjectFileAccessPort
  lazySnapshotLimits?: { maxFiles?: number; maxBytes?: number }
  sdkConfiguration?: unknown
  sdkAmbientProfile?: TypeScriptSdkAmbientProfile
  residentReferenceReuse?: boolean
  tolerateUnadmittedProjectDependencies?: boolean
}
