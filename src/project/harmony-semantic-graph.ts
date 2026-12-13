import fs from "node:fs"
import path from "node:path"

import type {
  HarmonyProjectScope, HarmonySemanticGraph, HarmonySemanticUnit, HarmonySemanticUnitIdentity, HarmonyUnresolvedDependency,
} from "./harmony-project-model.js"

const MAX_MODULES = 256
interface SemanticModuleScope {
  readonly name: string
  readonly rootPath: string
  readonly physicalRoot: string
  readonly scope: HarmonyProjectScope
}

export function buildSemanticGraph(
  workspace: string,
  product: string,
  modules: readonly SemanticModuleScope[],
  readProfile: (filePath: string) => Record<string, unknown> | null | undefined,
  observePath: <T>(file: string, load: () => T) => T = (_file, load) => load(),
): HarmonySemanticGraph {
  const resolvePhysical = (file: string) => observePath(file, () => physicalPath(file))
  const failures = modules.filter(module => module.scope.status !== "ready" || !module.scope.targetName)
    .map(module => Object.freeze({ module: module.name, moduleRoot: module.rootPath,
      configurationSource: path.join(module.rootPath, "build-profile.json5"),
      reason: module.scope.reason ?? "semantic-unit-unavailable" }))
  let complete = failures.length === 0
  const unresolved = new Map<string, HarmonyUnresolvedDependency[]>()
  const fail = (module: SemanticModuleScope, source: string, reason: string, name?: string, specifier?: string) => {
    complete = false
    const edges = unresolved.get(module.name) ?? []
    edges.push(Object.freeze({ source, reason, ...(name ? { name } : {}), ...(specifier ? { specifier } : {}) }))
    unresolved.set(module.name, edges)
  }
  const identities = new Map<string, HarmonySemanticUnitIdentity>()
  const manifests = new Map<SemanticModuleScope, Record<string, unknown> | null | undefined>()
  for (const module of modules) {
    if (module.scope.status === "ready" && module.scope.targetName) {
      const identity = Object.freeze({
        workspace,
        product,
        module: module.name,
        target: module.scope.targetName!,
      })
      identities.set(module.name, identity)
    }
    const manifest = readProfile(path.join(module.rootPath, "oh-package.json5"))
    manifests.set(module, manifest)
    if (!manifest) {
      fail(module, path.join(module.rootPath, "oh-package.json5"), manifest === undefined ? "manifest-missing" : "manifest-invalid")
      continue
    }
    if (manifest.dynamicDependencies !== undefined && (
      !plainRecord(manifest.dynamicDependencies)
      || Reflect.ownKeys(manifest.dynamicDependencies).length > 0
    )) fail(module, path.join(module.rootPath, "oh-package.json5"), "dynamic-dependencies-unknown")
  }
  const dependencies = new Map<string, Set<string>>()
  const reverseDependencies = new Map<string, Set<string>>()
  const packageRoots = new Map<string, Set<string>>()
  for (const module of modules) {
    dependencies.set(module.name, new Set())
    reverseDependencies.set(module.name, new Set())
    packageRoots.set(module.name, new Set())
  }
  for (const module of modules) {
    const manifest = manifests.get(module)
    if (!manifest) continue
    const pending = [{ rootPath: module.rootPath, manifest }]
    const visited = new Set<string>()
    while (pending.length > 0) {
      const current = pending.pop()!
      const physicalRoot = resolvePhysical(current.rootPath)
      if (!physicalRoot) { fail(module, current.rootPath, "dependency-root-unavailable"); continue }
      if (visited.has(physicalRoot)) continue
      if (visited.size >= MAX_MODULES) { fail(module, current.rootPath, "dependency-limit"); break }
      visited.add(physicalRoot)
      if (current.manifest.dynamicDependencies !== undefined && (
        !plainRecord(current.manifest.dynamicDependencies)
        || Reflect.ownKeys(current.manifest.dynamicDependencies).length > 0
      )) fail(module, current.rootPath, "dynamic-dependencies-unknown")
      const declared = current.manifest.dependencies
      if (declared === undefined) continue
      if (!plainRecord(declared) || Reflect.ownKeys(declared).length > MAX_MODULES) {
        fail(module, current.rootPath, "invalid-dependencies")
        continue
      }
      for (const dependencyName of Reflect.ownKeys(declared)) {
        if (typeof dependencyName !== "string") {
          fail(module, current.rootPath, "invalid-dependency-name")
          continue
        }
        const version = declared[dependencyName]
        if (typeof version !== "string" || !version) {
          fail(module, current.rootPath, "invalid-dependency-specifier", dependencyName)
          continue
        }
        const relative = version.startsWith("file:")
          ? version.slice(5)
          : version.startsWith("./") || version.startsWith("../") ? version : undefined
        let target: SemanticModuleScope | undefined
        if (relative !== undefined) {
          if (!relative || path.isAbsolute(relative)) {
            fail(module, current.rootPath, "invalid-local-dependency", dependencyName, version)
            continue
          }
          const dependencyPath = path.resolve(current.rootPath, relative)
          const dependencyRoot = resolvePhysical(dependencyPath)
          const physicalWorkspace = resolvePhysical(workspace)
          if (dependencyRoot && physicalWorkspace && !inside(physicalWorkspace, dependencyRoot)) {
            fail(module, dependencyPath, "local-dependency-outside-workspace", dependencyName, version)
            continue
          }
          if (dependencyRoot && inside(module.physicalRoot, dependencyRoot)) continue
          target = dependencyRoot
            ? modules.find(candidate => candidate.physicalRoot === dependencyRoot)
            : undefined
          if (!target) {
            const local = dependencyRoot && physicalWorkspace
              && inside(workspace, dependencyPath) && inside(physicalWorkspace, dependencyRoot)
              ? readProfile(path.join(dependencyPath, "oh-package.json5")) : undefined
            if (!local || local.name !== dependencyName || typeof local.main !== "string"
              || path.isAbsolute(local.main) || !/\.(?:ets|ts)$/.test(local.main)) {
              fail(module, dependencyPath, "local-dependency-unresolved", dependencyName, version)
              continue
            }
            const entry = path.resolve(dependencyPath, local.main)
            const physicalEntry = resolvePhysical(entry)
            try {
              const stat = physicalEntry ? fs.statSync(physicalEntry) : undefined
              if (!inside(dependencyPath, entry) || !physicalEntry
                || !inside(dependencyRoot!, physicalEntry) || !stat?.isFile()
                || stat.size > 4 * 1024 * 1024) { fail(module, entry, "dependency-entry-unavailable", dependencyName, version); continue }
            } catch { fail(module, entry, "dependency-entry-unavailable", dependencyName, version); continue }
            packageRoots.get(module.name)!.add(dependencyPath)
            pending.push({ rootPath: dependencyPath, manifest: local })
            continue
          }
        }
        // Versioned packages resolve through oh_modules and are not project-module edges.
        if (!target || target.name === module.name) continue
        if (!identities.has(target.name)) {
          fail(module, target.rootPath, "dependency-module-unavailable", dependencyName, version)
          continue
        }
        dependencies.get(module.name)!.add(target.name)
        reverseDependencies.get(target.name)!.add(module.name)
      }
    }
  }
  const units = modules.filter(module => identities.has(module.name)).map((module): HarmonySemanticUnit => Object.freeze({
    identity: identities.get(module.name)!,
    moduleRoot: module.rootPath,
    configurationSource: path.join(module.rootPath, "build-profile.json5"),
    unresolvedDependencies: Object.freeze(unresolved.get(module.name) ?? []),
    sourceRoots: module.scope.sourceRoots,
    ...(packageRoots.get(module.name)!.size > 0 ? {
      packageRoots: Object.freeze([...packageRoots.get(module.name)!].sort(ordinalCompare)),
    } : {}),
    dependencies: Object.freeze([...dependencies.get(module.name)!]
      .sort(ordinalCompare)
      .map(name => identities.get(name)!)),
    reverseDependencies: Object.freeze([...reverseDependencies.get(module.name)!].filter(name => identities.has(name))
      .sort(ordinalCompare)
      .map(name => identities.get(name)!)),
  })).sort((left, right) => ordinalCompare(left.identity.module, right.identity.module))
  return Object.freeze({
    status: units.length === 0 && failures.length > 0 ? "unavailable" : "ready",
    ...(units.length === 0 && failures.length > 0 ? { reason: "semantic-unit-unavailable" } : {}),
    complete,
    units: Object.freeze(units),
    failures: Object.freeze(failures.map(failure => Object.freeze({ ...failure,
      dependencies: Object.freeze([...dependencies.get(failure.module)!].filter(name => identities.has(name)).sort(ordinalCompare).map(name => identities.get(name)!)),
      unresolvedDependencies: Object.freeze(unresolved.get(failure.module) ?? []) }))),
  })
}

function physicalPath(filePath: string): string | undefined {
  try { return fs.realpathSync.native(filePath) } catch { return undefined }
}
function inside(rootPath: string, candidate: string): boolean {
  const relative = path.relative(rootPath, candidate)
  return relative === "" || (!path.isAbsolute(relative) && relative !== ".."
    && !relative.startsWith(`..${path.sep}`))
}
function plainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
}
function ordinalCompare(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0
}
