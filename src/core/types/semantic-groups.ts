import { isPotentialSemanticGlobal } from "../../project/semantic-global-source.js"
import { UNPROVEN_GLOBAL_INPUTS, SEMANTIC_GROUP_OWNER } from "./semantic-scope-preparation.js"
import { qualifiedSemanticUnit, qualifiedSourceUnit, hasUnselectedConfiguredTarget } from "../../project/semantic-unit-qualification.js"
import path from "node:path"
import type { LocalPackageResolver } from "../sdk/local-package-resolver.js"
import type { SemanticWorkspaceView, ProjectMembershipSnapshot } from "../workspace/document-store.js"
import type { HarmonySemanticGraph, HarmonySemanticUnit } from "../../project/harmony-project-model.js"
import { initialPreparationActive, initialPreparationCheckpoint } from "../../semantic/coordinator/initial-preparation.js"
import { hasOperationScope } from "./operation-scope-execution.js"
import type { ProjectFileAccessPort } from "../workspace/document-store.js"
import { ProjectOperationScopes, type ProjectSyntaxProfile } from "./project-operation-scopes.js"
import { resolvedPathIdentity, sameResolvedPath } from "../../project/path-identity.js"
import { containsResolvedPath } from "../../project/resolved-path-containment.js"
import { scopePathMetadata } from "./scope-path-metadata.js"

interface GroupRoots {
  readonly id: string
  readonly moduleRoot: string
  readonly paths: readonly string[]
}

export interface SemanticGroup {
  readonly id: string
  readonly moduleRoot: string
  readonly workspace: SemanticWorkspaceView
}

/** Registry configuration is immutable between configure calls, which retire every old group. */
export class SemanticGroups {
  private readonly owners = new Map<string, string>()
  private readonly scanRoots = new Set<string>()
  private readonly operationScopes = new Map<string, {
    readonly scopes: ProjectOperationScopes; readonly rootPath: string; readonly requireGroupOwner: boolean
  }>()
  private readonly pendingScopes = new Map<string, ProjectOperationScopes>()
  private roots = new WeakMap<HarmonySemanticGraph, {
    readonly canonicalRootId: string
    readonly membershipPaths: readonly string[]
    readonly globalPaths: readonly string[] | undefined
    readonly groups: readonly GroupRoots[]
  }>()
  constructor(private readonly resolver: LocalPackageResolver, private readonly access?: ProjectFileAccessPort) {}

  owner(id: string): string { return this.owners.get(id) ?? id }
  hasPendingOperationScopes(rootId: string): boolean { return this.pendingScopes.has(resolvedPathIdentity(rootId)) }
  retireOperationScopes(rootId: string): void {
    const key = resolvedPathIdentity(rootId), previous = this.operationScopes.get(key)
    if (previous && !this.pendingScopes.has(key)) this.pendingScopes.set(key, previous.scopes)
    this.operationScopes.delete(key)
  }
  hasOperationScopes(rootId: string, sourcePath?: string, requireSourceOwner = false): boolean {
    const owner = this.operationScopes.get(resolvedPathIdentity(rootId))
    if (!owner) return false
    if (!sourcePath || !owner.requireGroupOwner && !requireSourceOwner) return true
    const model = this.resolver.projectFor(owner.rootPath), source = model.resolveSourceScope(sourcePath)
    return qualifiedSourceUnit(model, sourcePath) !== undefined && source.physicalPath !== undefined
      && model.physicalSourceRootsFor(source.scope).some(root => containsResolvedPath(root, source.physicalPath!))
  }
  isScan(id: string): boolean { return this.scanRoots.has(id) }
  clear(): void { this.owners.clear(); this.scanRoots.clear(); this.operationScopes.clear(); this.pendingScopes.clear(); this.roots = new WeakMap() }

  prepareOperationWorkspace(workspace: SemanticWorkspaceView, profile: () => ProjectSyntaxProfile, requireGroupOwner: boolean): void {
    if (!this.available(workspace)) return
    const key = resolvedPathIdentity(workspace.canonicalRootId)
    const scopes = ProjectOperationScopes.create(workspace, profile(), this.access, () => this.resolver.generation,
      this.pendingScopes.get(key), draft => this.pendingScopes.set(key, draft))
    if (scopes) {
      // Pure membership classification is useful even with partial SDK coverage.
      // This creates no project Program and grants no additional capabilities.
      this.operationScopes.set(key, { scopes, rootPath: workspace.rootPath, requireGroupOwner })
      const groups = this.all(workspace)
      if (initialPreparationActive()) for (const group of groups) {
        initialPreparationCheckpoint()
        scopes.prepareInfluence(group.workspace.semanticRootPaths!)
      }
      this.operationScopes.set(key, { scopes, rootPath: workspace.rootPath, requireGroupOwner }); this.pendingScopes.delete(key)
    }
  }

  decorate(workspace: SemanticWorkspaceView, contextId: string): SemanticWorkspaceView {
    // Legacy/core adapters without a canonical membership receipt retain their
    // full compiler scope; they cannot authorize a projected operation scope.
    if (!workspace.canonicalRootId) return workspace
    const owner = this.operationScopes.get(resolvedPathIdentity(workspace.canonicalRootId))
    const scopes = owner?.scopes
    const model = this.resolver.projectFor(workspace.rootPath), graph = model.semanticGraph()
    // A known module with no selected target has no legal original model. Its
    // namespace candidates must not become mutually exclusive global inputs.
    // Explicit document-local models and SDK-only preparation keep their scope.
    if (!graph.complete && workspace.semanticRootPaths === undefined) {
      if (hasUnselectedConfiguredTarget(model, workspace.state.path))
        return { ...workspace, [UNPROVEN_GLOBAL_INPUTS]: true } as SemanticWorkspaceView
    }
    if (scopes && !graph.complete) {
      const globals = scopes.globalSourcePaths(workspace).filter(file => isPotentialSemanticGlobal(model, file)).map(file => model.scopeFor(file))
      // Closure qualification gates projection, not the legal original model.
      // Retain its actual global inputs when their selected target is known;
      // unresolved imports still keep graph/global-search qualification partial.
      if (globals.some(scope => scope.status !== "ready" || !graph.units.some(unit => scope.moduleRoot
        && sameResolvedPath(unit.moduleRoot, scope.moduleRoot) && unit.identity.target === scope.targetName)))
        return { ...workspace, [UNPROVEN_GLOBAL_INPUTS]: true } as SemanticWorkspaceView
    }
    if (owner?.requireGroupOwner && !this.owners.has(contextId)) return workspace
    if (!scopes || !workspace.semanticRootPaths?.length || hasOperationScope(workspace)) return workspace
    const membership = workspace.projectMembership ?? this.access?.membershipFor?.(workspace.rootPath)
    if (!membership) return workspace
    const unit = qualifiedSourceUnit(this.resolver.projectFor(workspace.rootPath), workspace.state.path)
    if (!unit) return workspace
    const group = this.all({ ...workspace, projectMembership: membership }).find(candidate => candidate.moduleRoot === unit.moduleRoot)
    return group ? scopes.project({ ...workspace, projectMembership: membership }, group.workspace.semanticRootPaths!, workspace.semanticRootPaths, group.id) : workspace
  }

  completionRoots(workspace: SemanticWorkspaceView, prefix: string) {
    if (!workspace.canonicalRootId) return undefined
    const key = resolvedPathIdentity(workspace.canonicalRootId), owner = this.operationScopes.get(key)
    const snapshot = owner?.scopes.completionRoots(workspace, prefix)
    return snapshot && { roots: snapshot.roots, current: () => this.operationScopes.get(key) === owner && snapshot.current() }
  }

  root(workspace: SemanticWorkspaceView): string {
    const root = path.resolve(workspace.rootPath)
    const graph = this.resolver.projectFor(root).semanticGraph()
    if (graph.status === "ready" && graph.complete) this.scanRoots.add(root)
    return root
  }

  available(workspace: Pick<SemanticWorkspaceView, "rootPath">): boolean {
    const graph = this.resolver.projectFor(workspace.rootPath).semanticGraph()
    return graph.status === "ready" && graph.units.length > 0
  }

  select(workspace: SemanticWorkspaceView, membership: ProjectMembershipSnapshot): SemanticGroup | undefined {
    const unit = qualifiedSourceUnit(this.resolver.projectFor(workspace.rootPath), workspace.state.path)
    if (!unit) return undefined
    const scopes = this.operationScopes.get(resolvedPathIdentity(workspace.canonicalRootId))?.scopes
    const view = { ...workspace, projectMembership: membership }
    // A formerly complete owner cannot qualify a partial catalog. Leave the
    // existing local-model path available instead of observing a forbidden group.
    const observation = membership.status === "complete" ? scopes?.observe(view) : undefined
    const group = this.all(view, observation?.globals).find(group => group.moduleRoot === unit.moduleRoot)
    if (!group || !observation) return group
    return { ...group, workspace: observation.project(group.workspace, group.workspace.semanticRootPaths!,
      [workspace.state.path, ...(workspace.semanticRootPaths ?? []),
        ...workspace.documents.filter(document => document.overlay).map(document => document.path)], group.id) }
  }

  prepareInitial(workspace: SemanticWorkspaceView, limit: number, prepare: (group: SemanticGroup) => void): void {
    if (!initialPreparationActive()) return
    for (const group of this.all(workspace).slice(0, limit)) {
      initialPreparationCheckpoint()
      const owner = this.operationScopes.get(resolvedPathIdentity(workspace.canonicalRootId))
      // The root still certifies the whole project. Prewarm this stable query
      // context for mandatory influence and open roots, not every future query.
      const prepared = owner?.requireGroupOwner ? owner.scopes.project(group.workspace,
        group.workspace.semanticRootPaths!, group.workspace.documents.filter(document => document.overlay)
          .map(document => document.path), group.id) : group.workspace
      if (prepared.semanticRootPaths?.length === 0) continue
      prepare({ ...group, workspace: prepared })
    }
  }

  all(workspace: SemanticWorkspaceView, observedGlobals?: readonly string[]): SemanticGroup[] {
    const root = this.root(workspace)
    const graph = this.resolver.projectFor(root).semanticGraph()
    const membership = workspace.projectMembership
    if (!membership || membership.status !== "complete" || graph.status !== "ready") return []
    const globalPaths = observedGlobals ?? this.operationScopes.get(resolvedPathIdentity(workspace.canonicalRootId))?.scopes.globalSourcePaths(workspace)
    const cached = this.roots.get(graph)
    const unchanged = cached?.globalPaths === globalPaths && cached?.canonicalRootId === workspace.canonicalRootId
      && cached.membershipPaths.length === membership.paths.length
      && cached.membershipPaths.every((file, index) => file === membership.paths[index])
    const groups = unchanged ? cached.groups : this.discover(workspace, graph, globalPaths)
    if (!unchanged) this.roots.set(graph, {
      canonicalRootId: workspace.canonicalRootId, membershipPaths: membership.paths, groups, globalPaths,
    })
    return groups.map(group => ({ id: group.id, moduleRoot: group.moduleRoot,
      workspace: { ...workspace, semanticRootPaths: group.paths, [SEMANTIC_GROUP_OWNER]: group.id } as SemanticWorkspaceView }))
  }

  private discover(workspace: SemanticWorkspaceView, graph: HarmonySemanticGraph, globalCandidates: readonly string[] = []): readonly GroupRoots[] {
    const root = path.resolve(workspace.rootPath)
    const membership = workspace.projectMembership!
    // Lexical classification only. Normalize each captured member/root once;
    // physical admission and all current/final input proofs remain unchanged.
    const members = scopePathMetadata(membership.paths)
    const normalizedRoots = new Map<string, { identity: string; prefix: string }>()
    const normalizeRoot = (source: string) => {
      let known = normalizedRoots.get(source)
      if (!known) {
        const identity = resolvedPathIdentity(source)
        known = { identity, prefix: identity.endsWith(path.sep) ? identity : identity + path.sep }
        normalizedRoots.set(source, known)
      }
      return known
    }
    const key = (unit: HarmonySemanticUnit) => JSON.stringify(unit.identity)
    const units = new Map(graph.units.map(unit => [key(unit), unit]))
    const model = this.resolver.projectFor(root)
    const globalPaths = globalCandidates.filter(file => isPotentialSemanticGlobal(model, file))
    const globalScopes = globalPaths.map(file => model.scopeFor(file))
    if (!graph.complete && globalScopes.some(scope => scope.moduleRoot === undefined)) return []
    const globalOwners = [...new Set(globalScopes.map(scope => scope.moduleRoot).filter((root): root is string => root !== undefined))]
    return graph.units.filter(unit => qualifiedSemanticUnit(graph, unit.moduleRoot, globalOwners)).map(unit => {
      const closure = new Set<HarmonySemanticUnit>()
      const visit = (current: HarmonySemanticUnit) => {
        if (closure.has(current)) return
        closure.add(current)
        for (const dependency of current.dependencies) {
          const target = units.get(JSON.stringify(dependency))
          if (target) visit(target)
        }
      }
      visit(unit)
      const roots = [...closure].flatMap(current => [...current.sourceRoots, ...(current.packageRoots ?? [])]).map(normalizeRoot)
      const globals = new Set(globalPaths)
      const paths = members.select((file, identity) => globals.has(file) || /\.d\.(?:ets|ts)$/.test(file)
        || roots.some(source => identity === source.identity || identity.startsWith(source.prefix)))
      const id = JSON.stringify(["module", workspace.canonicalRootId, unit.identity])
      this.owners.set(id, root)
      return { id, moduleRoot: unit.moduleRoot, paths }
    })
  }
}


/** A demanded group may disappear, but must never be replaced by the shared scan/root owner. */
export class SemanticGroupPreparationUnavailableError extends Error {
  constructor(message: string, readonly reason: "inapplicable" | "unavailable" = "unavailable") { super(message) }
}
export function requireSemanticPreparationGroup(group: SemanticGroup | undefined): SemanticGroup {
  if (!group) throw new SemanticGroupPreparationUnavailableError("Semantic preparation group unavailable", "inapplicable")
  if (!hasOperationScope(group.workspace)) throw new SemanticGroupPreparationUnavailableError("Semantic preparation group unavailable")
  return group
}
