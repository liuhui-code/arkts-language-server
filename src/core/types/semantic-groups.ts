import path from "node:path"
import type { LocalPackageResolver } from "../sdk/local-package-resolver.js"
import type { SemanticWorkspaceView, ProjectMembershipSnapshot } from "../workspace/document-store.js"
import type { HarmonySemanticGraph, HarmonySemanticUnit } from "../../project/harmony-project-model.js"
import { initialPreparationActive, initialPreparationCheckpoint } from "../../semantic/coordinator/initial-preparation.js"
import { hasOperationScope } from "./operation-scope-execution.js"
import type { ProjectFileAccessPort } from "../workspace/document-store.js"
import { ProjectOperationScopes, type ProjectSyntaxProfile } from "./project-operation-scopes.js"
import { resolvedPathIdentity } from "../../project/path-identity.js"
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
    return source.scope.status === "ready" && source.physicalPath !== undefined
      && model.physicalSourceRootsFor(source.scope).some(root => containsResolvedPath(root, source.physicalPath!))
  }
  isScan(id: string): boolean { return this.scanRoots.has(id) }
  clear(): void { this.owners.clear(); this.scanRoots.clear(); this.operationScopes.clear(); this.pendingScopes.clear(); this.roots = new WeakMap() }

  prepareOperationWorkspace(workspace: SemanticWorkspaceView, profile: () => ProjectSyntaxProfile, requireGroupOwner: boolean): void {
    if (!this.available(workspace)) return
    const key = resolvedPathIdentity(workspace.canonicalRootId)
    // A full-SDK group with at most one root cannot omit anything from a
    // query rooted there. Keep its ordinary warm owner instead of constructing
    // an SDK Program and dependency catalog solely to reproduce that scope.
    if (requireGroupOwner && !this.all(workspace).some(group => group.workspace.semanticRootPaths!.length > 1)) {
      this.pendingScopes.delete(key)
      return
    }
    const scopes = ProjectOperationScopes.create(workspace, profile(), this.access, () => this.resolver.generation,
      this.pendingScopes.get(key), draft => this.pendingScopes.set(key, draft))
    if (scopes) {
      // Pure membership classification is useful even with partial SDK coverage.
      // This creates no project Program and grants no additional capabilities.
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
    if (owner?.requireGroupOwner && !this.owners.has(contextId)) return workspace
    const scopes = owner?.scopes
    if (!scopes || !workspace.semanticRootPaths?.length || hasOperationScope(workspace)) return workspace
    const membership = workspace.projectMembership ?? this.access?.membershipFor?.(workspace.rootPath)
    if (!membership) return workspace
    const scope = this.resolver.projectFor(workspace.rootPath).scopeFor(workspace.state.path)
    const group = this.all({ ...workspace, projectMembership: membership }).find(candidate => candidate.moduleRoot === scope.moduleRoot)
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
    return graph.status === "ready" && graph.complete
  }

  select(workspace: SemanticWorkspaceView, membership: ProjectMembershipSnapshot): SemanticGroup | undefined {
    const scope = this.resolver.projectFor(workspace.rootPath).scopeFor(workspace.state.path)
    const group = this.all({ ...workspace, projectMembership: membership }).find(group => group.moduleRoot === scope.moduleRoot)
    const scopes = this.operationScopes.get(resolvedPathIdentity(workspace.canonicalRootId))?.scopes
    if (!group || !scopes) return group
    return { ...group, workspace: scopes.project(group.workspace, group.workspace.semanticRootPaths!,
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
      prepare({ ...group, workspace: prepared })
    }
  }

  all(workspace: SemanticWorkspaceView): SemanticGroup[] {
    const root = this.root(workspace)
    const graph = this.resolver.projectFor(root).semanticGraph()
    const membership = workspace.projectMembership
    if (!membership || membership.status !== "complete" || !graph.complete || graph.status !== "ready") return []
    const cached = this.roots.get(graph)
    const unchanged = cached?.canonicalRootId === workspace.canonicalRootId
      && cached.membershipPaths.length === membership.paths.length
      && cached.membershipPaths.every((file, index) => file === membership.paths[index])
    const groups = unchanged ? cached.groups : this.discover(workspace, graph)
    if (!unchanged) this.roots.set(graph, {
      canonicalRootId: workspace.canonicalRootId, membershipPaths: membership.paths, groups,
    })
    return groups.map(group => ({ id: group.id, moduleRoot: group.moduleRoot,
      workspace: { ...workspace, semanticRootPaths: group.paths } }))
  }

  private discover(workspace: SemanticWorkspaceView, graph: HarmonySemanticGraph): readonly GroupRoots[] {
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
    return graph.units.map(unit => {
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
      const paths = members.select((file, identity) => /\.d\.(?:ets|ts)$/.test(file)
        || roots.some(source => identity === source.identity || identity.startsWith(source.prefix)))
      const id = JSON.stringify(["module", workspace.canonicalRootId, unit.identity])
      this.owners.set(id, root)
      return { id, moduleRoot: unit.moduleRoot, paths }
    })
  }
}


/** A demanded group may disappear, but must never be replaced by the shared scan/root owner. */
export class SemanticGroupPreparationUnavailableError extends Error {}
export function requireSemanticPreparationGroup(group: SemanticGroup | undefined): SemanticGroup {
  if (!group || !hasOperationScope(group.workspace)) throw new SemanticGroupPreparationUnavailableError("Semantic preparation group unavailable")
  return group
}
