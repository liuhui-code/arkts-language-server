import path from "node:path"
import type { HarmonyProjectModel } from "./harmony-project-model.js"
import { containsResolvedPath } from "./resolved-path-containment.js"

/** Namespace candidates are not automatically application roots. In particular,
 * module-level build tooling/exports outside selected source roots stay available
 * to explicit imports, but cannot seed the application's implicit global domain. */
export function isPotentialSemanticGlobal(project: HarmonyProjectModel, file: string): boolean {
  if (/\.d\.(?:ets|ts)$/.test(file)) return true // Retain the existing declaration-domain contract.
  const { scope, physicalPath } = project.resolveSourceScope(file)
  if (scope.status === "ready") return physicalPath !== undefined
    && scope.sourceRoots.some(root => containsResolvedPath(root, file))
    && project.physicalSourceRootsFor(scope).some(root => containsResolvedPath(root, physicalPath))
  // Every valid target's configured source roots are constrained to module/src
  // (moduleScope), even when today's target is unknown. Inside that namespace
  // retain uncertainty; never guess a target or discard a possible global.
  return !scope.moduleRoot || containsResolvedPath(path.join(scope.moduleRoot, "src"), file)
}
