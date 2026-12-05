import type { HarmonyProjectModel, HarmonyProjectScope, HarmonySemanticGraph, HarmonySemanticUnit } from "./harmony-project-model.js"
import { sameResolvedPath } from "./path-identity.js"
import { containsResolvedPath } from "./resolved-path-containment.js"

/** A physically admitted but unassigned file differs from a broken configuration. */
export function hasSourceConfigurationFailure(scope: HarmonyProjectScope): boolean {
  return scope.status === "unavailable" && scope.reason !== "source-outside-declared-modules"
}

/** A declared module with an invalid target cannot own a whole-workspace answer.
 * This does not reject unconfigured files or a merely incomplete SDK/closure. */
export function hasInvalidConfiguredSource(model: HarmonyProjectModel, file: string): boolean {
  const scope = model.scopeFor(file)
  return scope.status === "unavailable" && scope.moduleRoot !== undefined
}

/** Keep known target identity separate from later source/resource qualification. */
export function hasUnselectedConfiguredTarget(model: HarmonyProjectModel, file: string): boolean {
  const scope = model.scopeFor(file)
  return scope.status === "unavailable" && scope.moduleRoot !== undefined && scope.targetName === undefined
}

/** A module directory alone is not a selected target's source ownership. */
export function isSelectedSemanticSource(model: HarmonyProjectModel, file: string): boolean {
  const { scope, physicalPath } = model.resolveSourceScope(file)
  return scope.status === "ready" && physicalPath !== undefined
    && scope.sourceRoots.some(root => containsResolvedPath(root, file))
    && model.physicalSourceRootsFor(scope).some(root => containsResolvedPath(root, physicalPath))
}

export function qualifiedSourceUnit(model: HarmonyProjectModel, file: string): HarmonySemanticUnit | undefined {
  return isSelectedSemanticSource(model, file)
    ? qualifiedSemanticUnit(model.semanticGraph(), model.scopeFor(file).moduleRoot) : undefined
}

/** Shared parent hint / Worker rule. Completeness is a root property, qualification
 * is a dependency-closure property. Never manufacture identities for failed targets. */
export function qualifiedSemanticUnit(graph: HarmonySemanticGraph, moduleRoot: string | undefined,
  globalOwners: readonly string[] = []): HarmonySemanticUnit | undefined {
  if (graph.status !== "ready" || !moduleRoot) return undefined
  const units = new Map(graph.units.map(unit => [JSON.stringify(unit.identity), unit]))
  const target = graph.units.find(unit => sameResolvedPath(unit.moduleRoot, moduleRoot))
  const seen = new Set<HarmonySemanticUnit>()
  const visit = (unit: HarmonySemanticUnit): boolean => {
    if (seen.has(unit)) return true
    seen.add(unit)
    // The resolver cannot load a physically outside package. Keep that rejected
    // edge/diagnostic; it cannot supply unknown globals to an otherwise valid unit.
    return (unit.unresolvedDependencies ?? []).every(edge => edge.reason === "local-dependency-outside-workspace") && unit.dependencies.every(identity => {
      const dependency = units.get(JSON.stringify(identity))
      return dependency !== undefined && visit(dependency)
    })
  }
  // A source-level global effect in an unqualified module cannot be silently
  // imported with another module's target/options. Preserve full-scope authority.
  return target && visit(target) && globalOwners.every(root => {
    const global = graph.units.find(unit => sameResolvedPath(unit.moduleRoot, root))
    return global !== undefined && visit(global)
  }) ? target : undefined
}
