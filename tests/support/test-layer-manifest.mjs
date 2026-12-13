import { inputProofUnitTests } from "./input-proof-test-entries.mjs"
import { navigationInputBundleTests } from "./navigation-input-test-entries.mjs"
import { workspaceCacheUnitTests } from "./workspace-cache-test-entries.mjs"
import { queryCacheUnitTests, queryCacheBundleTests } from "./query-cache-test-entries.mjs"
import { verifierJobBundleTests } from "./verifier-job-test-entries.mjs"
import fs from "node:fs"
import path from "node:path"
export const TEST_LAYER_MANIFEST = Object.freeze({
  schema: "arkts-language-server.test-layers",
  schemaVersion: 1,
  layers: Object.freeze([
    layer("unit-contract", true, [
      "tests/workspace-catalog-stamp.test.mjs",
      "tests/observed-source-directory.test.mjs",
      "tests/normalized-source-paths.test.mjs",
      "tests/worker-log-delivery.test.mjs",
      "tests/semantic-worker-request-error.test.mjs",
      ...inputProofUnitTests,
      ...queryCacheUnitTests,
      "tests/arkts-document-formatter.test.mjs",
      "tests/artifact-manifest.test.mjs",
      "tests/build-test-server.test.mjs",
      "tests/code-action-resolution-store.test.mjs",
      "tests/conformance-corpus.test.mjs",
      "tests/document-store-cancellation.test.mjs",
      "tests/project-membership-alias-identity.test.mjs",
      "tests/project-membership-read-proof.test.mjs",
      "tests/discover-semantic-oracle-cli.test.mjs",
      "tests/folding-range-provider.test.mjs",
      "tests/harmony-project-model-budget.test.mjs",
      "tests/harmony-project-model.test.mjs",
      "tests/project-sdk-target.test.mjs",
      "tests/index-adapter.test.mjs",
      "tests/native-wire-audit.test.mjs",
      "tests/index-search-protocol-lifecycle.test.mjs",
      "tests/index-cache-directory.test.mjs",
      "tests/index-catalog-adapter.test.mjs",
      "tests/index-versioned-proof.test.mjs",
      "tests/index-maintenance-negotiation.test.mjs",
      "tests/index-maintenance-lifecycle.test.mjs",
      "tests/index-maintenance-inputs.test.mjs",
      "tests/index-managed-cache-scope.test.mjs",
      "tests/semantic-worker-recovery-events.test.mjs",
      "tests/index-class-binding-discovery.test.mjs",
      "tests/class-binding-input-snapshot.test.mjs",
      "tests/l01-soak-suite-generator-cli.test.mjs",
      "tests/local-delivery-config.test.mjs",
      "tests/release-pipeline.test.mjs",
      "tests/logging.test.mjs",
      "tests/lsp-process-write-error.test.mjs",
      "tests/lsp-cache-isolation.test.mjs",
      "tests/lsp-call-hierarchy-preflight.test.mjs",
      "tests/lsp-feature-matrix.test.mjs",
      "tests/lsp-feature-matrix-validation.test.mjs",
      "tests/lsp-edits.test.mjs",
      "tests/ohos-typescript-spike.test.mjs",
      "tests/performance-evidence.test.mjs",
      "tests/path-identity.test.mjs",
      "tests/portable-artifact-builder.test.mjs",
      "tests/process-resource-probe.test.mjs",
      "tests/process-resource-probe-portability.test.mjs",
      "tests/process-resource-probe-race.test.mjs",
      "tests/prepared-suite-cli.test.mjs",
      "tests/prepared-resource-artifact-cli.test.mjs",
      "tests/prepared-suite-interactive-cli.test.mjs",
      "tests/prepared-suite-diagnostic-worker-pin-cli.test.mjs",
      "tests/prepared-suite-gc-probe-pin.test.mjs",
      "tests/prepared-suite-diagnostic-barrier-cli.test.mjs",
      "tests/prepared-suite-l3-cli.test.mjs",
      "tests/prepared-suite-worker-recycle-cli.test.mjs",
      "tests/product-gate.test.mjs",
      "tests/macos-workflow-module-visits-cli.test.mjs",
      "tests/query-layer-probe-cli.test.mjs",
      "tests/query-layer-input-observer-cli.test.mjs",
      "tests/query-layer-resource-cli.test.mjs",
      "tests/semantic-release-resource-cli.test.mjs",
      "tests/semantic-release-resource-artifact-cli.test.mjs",
      "tests/semantic-release-product-memory-cli.test.mjs",
      "tests/semantic-release-pss-statistics-cli.test.mjs",
      "tests/semantic-release-pss-workflow-cli.test.mjs",
      "tests/semantic-release-pss-sampling-cli.test.mjs",
      ...workspaceCacheUnitTests,
      "tests/project-resolution-domain-lifetime.test.mjs",
      "tests/prepared-completion-receipts.test.mjs",
      "tests/partial-project-source-delivery.test.mjs",
      "tests/project-resolver.test.mjs",
      "tests/reference-index-rejection-observer.test.mjs",
      "tests/references-replay-cli.test.mjs",
      "tests/references-replay-catalog-state.test.mjs",
      "tests/replay-settings-cancel-control-cli.test.mjs",
      "tests/replay-settings-disk-edit-cli.test.mjs",
      "tests/replay-settings-mixed-ops-cli.test.mjs",
      "tests/release-artifact-topology.test.mjs",
      "tests/resource-sampler.test.mjs",
      "tests/sampler-shutdown.test.mjs",
      "tests/resource-sampler-boundary-cli.test.mjs",
      "tests/sdk-discovery.test.mjs",
      "tests/semantic-cancellation-scope.test.mjs",
      "tests/semantic-capability-matrix.test.mjs",
      "tests/semantic-contract-manifest.test.mjs",
      "tests/semantic-release-matrix-cli.test.mjs",
      "tests/semantic-release-regression-cli.test.mjs",
      "tests/retained-regression-collector-cli.test.mjs",
      "tests/semantic-facts-bulk-hook-builder.test.mjs",
      "tests/semantic-facts-compiler-bulk-hook-spike.test.mjs",
      "tests/semantic-facts-disk-oracle.test.mjs",
      "tests/semantic-facts-installed-package-scope.test.mjs",
      "tests/semantic-facts-installed-production-pin.test.mjs",
      "tests/semantic-facts-origin-hook-builder.test.mjs",
      "tests/semantic-facts-resolved-signature-spike.test.mjs",
      "tests/semantic-facts-spike.test.mjs",
      "tests/semantic-facts-worklist-hook-spike.test.mjs",
      "tests/semantic/completion-arbitrator.test.mjs",
      "tests/semantic/semantic-coordinator.test.mjs",
      "tests/semantic/type-engine-context-runtime.test.mjs",
      "tests/semantic-worker-call-hierarchy-protocol.test.mjs",
      "tests/semantic-worker-call-hierarchy-results-protocol.test.mjs",
      "tests/semantic-worker-protocol.test.mjs",
      "tests/semantic-worker-methods.test.mjs",
      "tests/semantic-worker-reference-mode-protocol.test.mjs",
      "tests/semantic-worker-disk-source-protocol.test.mjs",
      "tests/semantic-worker-readiness-protocol.test.mjs",
      "tests/semantic-worker-reference-mode.test.mjs",
      "tests/semantic-worker-anchor-seed.test.mjs",
      "tests/semantic-worker-reference-snapshot.test.mjs",
      "tests/semantic-worker-project-snapshot.test.mjs",
      "tests/semantic-worker-supervisor-lanes.test.mjs",
      "tests/semantic-request-lanes-policy.test.mjs",
      "tests/semantic-worker-supervisor.test.mjs",
      "tests/semantic-worker-read-admission.test.mjs",
      "tests/semantic/typescript-cancellation-bridge.test.mjs",
      "tests/semantic/typescript-completion-resolve-cancellation.test.mjs",
      "tests/semantic/typescript-cooperative-cancellation.test.mjs",
      "tests/semantic/typescript-synchronization-cancellation.test.mjs",
      "tests/semantic/typescript-diagnostics-symbol-cancellation.test.mjs",
      "tests/semantic/typescript-inlay-highlight-cancellation.test.mjs",
      "tests/semantic/typescript-rename-cancellation.test.mjs",
      "tests/test-evidence.test.mjs",
      "tests/test-layer-failure-diagnostics.test.mjs",
      "tests/test-layer-manifest.test.mjs",
      "tests/test-resource-scope.test.mjs",
      "tests/test-layer-native-prerequisite.test.mjs",
      "tests/test-layer-runner.test.mjs",
      "tests/toolchain-lock.test.mjs",
      "tests/upstream-identity.test.mjs",
      "tests/workspace-file-change-coordinator.test.mjs",
      "tests/workspace-file-event-routing.test.mjs",
      "tests/workspace-watch-path-lifetime.test.mjs",
    "tests/workspace-configuration-authority.test.mjs",
      "tests/workspace-path-consistency.test.mjs",
      "tests/workspace-symbol-service.test.mjs",
      "tests/windows-zed-local-install.test.mjs",
      "tests/zed-adapter.test.mjs",
      "tests/zed-query-gate.test.mjs",
      "tests/semantic/document-highlight-core.test.mjs",
    ], true),
    layer("protocol", true, [
      "tests/semantic/auxiliary-preparation-admission.test.mjs",
      "tests/semantic/first-navigation-derivation.test.mjs",
      "tests/lsp-diagnostic-invalidation-errors.test.mjs",
      "tests/lsp-completion-text.test.mjs",
      "tests/lsp-completion-reliability.test.mjs",
      "tests/lsp-completion-resolution.test.mjs",
      "tests/lsp-call-hierarchy-reliability.test.mjs",
      "tests/lsp-call-hierarchy-publication.test.mjs",
      "tests/lsp-process.test.mjs",
      "tests/lsp-test-environment.test.mjs",
      "tests/lsp-reliability.test.mjs",
      "tests/lsp-semantic-request-reliability.test.mjs",
      "tests/lsp-session.test.mjs",
      "tests/lsp-workspace-global-freshness.test.mjs",
      "tests/lsp-workspace-symbol-freshness.test.mjs",
      "tests/lsp-workspace-symbol.test.mjs",
      "tests/semantic-worker-test-harness.test.mjs",
    ]),
    layer("bundle-e2e", true, [
      "tests/semantic/readiness-catalog-ordering.test.mjs",
      "tests/semantic/readiness-catalog-input-windows.test.mjs",
      "tests/semantic/readiness-catalog-cancellation.test.mjs",
      "tests/semantic/readiness-catalog-dirty-namespace.test.mjs",
      "tests/semantic/readiness-catalog-eviction.test.mjs",
      "tests/semantic/readiness-catalog-call-hierarchy.test.mjs",
      "tests/index-cache-cli.test.mjs",
      "tests/conformance-scenario.test.mjs",
      "tests/lsp-capability-contract.test.mjs",
      "tests/lsp-call-hierarchy.test.mjs",
      "tests/lsp-call-hierarchy-partial-membership.test.mjs",
      "tests/lsp-diagnostics.test.mjs",
      "tests/lsp-dependent-diagnostics.test.mjs",
      "tests/lsp-document-lifecycle.test.mjs",
      "tests/lsp-production-index.test.mjs",
      "tests/semantic/original-scope-preparation.test.mjs",
      "tests/semantic/background-scope-handoff.test.mjs",
      "tests/semantic/module-qualification.test.mjs",
      "tests/lsp-index-storage.test.mjs",
      "tests/lsp-index-versioned-maintenance.test.mjs",
      "tests/lsp-readiness-native-identity.test.mjs",
      "tests/lsp-directory-namespace-lifetime.test.mjs",
      "tests/lsp-directory-kind-transition.test.mjs",
      "tests/lsp-resource-source-namespace.test.mjs",
      "tests/lsp-path-identity.test.mjs",
      "tests/lsp-production-semantic-worker.test.mjs",
      "tests/lsp-transcript.test.mjs",
      "tests/lsp-workspace-file-changes.test.mjs",
      "tests/semantic/arkui-builder-tail.test.mjs",
      "tests/semantic/arkui-diagnostics-depth.test.mjs",
      "tests/semantic/arkui-language-features.test.mjs",
      "tests/semantic/arkui-resource-provider.test.mjs",
      "tests/semantic/arkui-resource-watch-diagnostics.test.mjs",
      "tests/semantic/arkui-sdk-symbols.test.mjs",
      "tests/semantic/diagnostic-code-characterization.test.mjs",
      "tests/semantic/default-pressure-diagnostics.test.mjs",
      "tests/semantic/definition-alias-barrel.test.mjs",
      "tests/semantic/document-formatting.test.mjs",
      "tests/semantic/document-highlight-depth.test.mjs",
      "tests/semantic/document-symbol-depth.test.mjs",
      "tests/semantic/editor-capabilities.test.mjs",
      "tests/semantic/completion-resolve-lifecycle.test.mjs",
      "tests/semantic/independent-semantic-reads.test.mjs",
      "tests/semantic/semantic-read-burst-admission.test.mjs",
      "tests/semantic/folding-range.test.mjs",
      "tests/semantic/index-catalog-phase-trace.test.mjs",
      "tests/semantic/catalog-storage-progress.test.mjs",
      "tests/semantic/index-noop-qualification.test.mjs",
      "tests/semantic/local-file-dependency-alias.test.mjs",
      "tests/semantic/local-package-resolution.test.mjs",
      "tests/semantic/resolution-namespace-lifecycle.test.mjs",
      "tests/semantic/installed-package-workflows.test.mjs",
      "tests/semantic/installed-package-resolution.test.mjs",
      "tests/semantic/import-specifier-work-bound.test.mjs",
      "tests/semantic/project-membership-language-service.test.mjs",
      "tests/semantic/project-module-resources.test.mjs",
      "tests/semantic/project-sdk-selection.test.mjs",
      "tests/semantic/project-sdk-resolution.test.mjs",
      "tests/semantic/hms-kit-resolution.test.mjs",
      "tests/semantic/sdk-runtime-globals.test.mjs",
      "tests/semantic/project-initialization.test.mjs",
      "tests/semantic/startup-synchronization-liveness.test.mjs",
      "tests/semantic/partial-project-initialization.test.mjs",
      "tests/semantic/scope-dependency-lifecycle.test.mjs",
      ...navigationInputBundleTests,
      "tests/semantic/resident-final-source-observation.test.mjs",
      "tests/semantic/resident-reference-preparation.test.mjs",
      "tests/semantic/resident-source-digest-reuse.test.mjs",
      "tests/semantic/navigation-dependency-node-retention.test.mjs",
      "tests/semantic/navigation-saved-input-delta.test.mjs",
      "tests/semantic/diagnostic-preparation-inputs.test.mjs",
      "tests/semantic/watch-registration-input-lifetime.test.mjs",
      "tests/semantic/syntax-document-symbol-inputs.test.mjs",
      "tests/semantic/initial-scope-retry.test.mjs",
      "tests/semantic/reference-disk-byte-evidence.test.mjs",
      "tests/semantic/readiness-trace-delivery.test.mjs",
      "tests/semantic/sdk-target-mismatch-observability.test.mjs",
      "tests/semantic/scope-input-identity-retention.test.mjs",
      "tests/semantic/partial-completion-admission.test.mjs",
      "tests/semantic/completion-input-admission.test.mjs",
      "tests/semantic/relative-candidate-reuse.test.mjs",
      "tests/semantic/sdk-module-candidate-reuse.test.mjs",
      "tests/semantic/progressing-synchronization.test.mjs",
      "tests/semantic/overlay-save-synchronization.test.mjs",
      "tests/semantic/synchronization-terminal-handoff.test.mjs",
      "tests/semantic/edit-undo-definition.test.mjs",
      "tests/semantic/failed-build-recovery.test.mjs",
      "tests/semantic/completion-foreground-scheduling.test.mjs",
      "tests/semantic/navigation-foreground-scheduling.test.mjs",
      "tests/semantic/navigation-coalescing.test.mjs",
      "tests/semantic/navigation-partial-membership.test.mjs",
      "tests/semantic/navigation-close-reopen.test.mjs",
      "tests/semantic/unnotified-import-type-recovery.test.mjs",
      "tests/semantic/interactive-diagnostic-fairness.test.mjs",
      "tests/semantic/completion-resolution-namespace.test.mjs",
      "tests/semantic/unresponsive-worker-recovery.test.mjs",
      "tests/semantic/diagnostics-after-worker-recovery.test.mjs",
      "tests/semantic/worker-recovery-replay.test.mjs",
      "tests/semantic/worker-recovery-replay-model.test.mjs",
      "tests/semantic/worker-recovery-configuration.test.mjs",
      "tests/semantic/worker-registry-cleanup.test.mjs",
      "tests/semantic/worker-ownership-fault-boundaries.test.mjs",
      "tests/semantic/worker-parent-compiler-isolation.test.mjs",
      "tests/semantic/editor-fixture-readiness.test.mjs",
      "tests/semantic/worker-retirement.test.mjs",
      "tests/semantic/worker-retirement-boundaries.test.mjs",
      "tests/semantic/semantic-group-retention.test.mjs",
      "tests/semantic/group-late-dependency-version.test.mjs",
      "tests/semantic/request-input-validation.test.mjs",
      "tests/semantic/reference-fallback-sizing.test.mjs",
      "tests/semantic/semantic-group-planning.test.mjs",
      "tests/semantic/project-target-membership.test.mjs",
      "tests/semantic/references-completeness.test.mjs",
      "tests/semantic/references-sdk-cache.test.mjs",
      "tests/semantic/references-batching.test.mjs",
      "tests/semantic/references-semantic-units.test.mjs",
      "tests/semantic/references-batch-transcript.test.mjs",
      "tests/semantic/references-batch-search-coverage.test.mjs",
      "tests/semantic/resident-session-references.test.mjs",
      "tests/semantic/resident-first-miss.test.mjs",
      "tests/semantic/resident-first-edit-admission.test.mjs",
      "tests/semantic/resident-input-proof-reuse.test.mjs",
      "tests/semantic/resident-input-proof-boundaries.test.mjs",
      "tests/semantic/request-directory-proof-reuse.test.mjs",
      "tests/semantic/retained-source-evidence.test.mjs",
      "tests/semantic/retained-lazy-source-evidence.test.mjs",
      "tests/semantic/changed-source-read-witness.test.mjs",
      "tests/semantic/group-closed-input-delivery.test.mjs",
      "tests/semantic/sdk-relative-input-guard.test.mjs",
      "tests/semantic/package-json-presence-guard.test.mjs",
      "tests/semantic/transient-verifier-release-order.test.mjs",
      "tests/semantic/versioned-overlay-snapshot.test.mjs",
      "tests/semantic/versioned-overlay-disk.test.mjs",
      "tests/semantic/duplicate-disk-notification.test.mjs",
      "tests/semantic/resident-session-implementations.test.mjs",
      "tests/semantic/resident-session-interactive.test.mjs",
      "tests/semantic/resident-session-interactive-inputs.test.mjs",
      "tests/semantic/resident-session-rename.test.mjs",
      "tests/semantic/resident-session-call-hierarchy.test.mjs",
      "tests/semantic/resident-session-edit-call-inputs.test.mjs",
      "tests/semantic/references-constructor-scope-exclusion.test.mjs",
      "tests/semantic/references-membership-recovery.test.mjs",
      "tests/semantic/large-dependency-input-proof.test.mjs",
      "tests/semantic/large-sdk-source-reset.test.mjs",
      "tests/semantic/cold-cache-multi-root-initialization.test.mjs",
      "tests/semantic/references-candidate-snapshot.test.mjs",
      "tests/semantic/references-direct-proof-trace.test.mjs",
      ...verifierJobBundleTests,
      "tests/semantic/references-conservative-semantic-units.test.mjs",
      "tests/semantic/references-coalescing.test.mjs",
      "tests/semantic/references-diagnostic-cache.test.mjs",
      "tests/semantic/references-diagnostic-scheduling.test.mjs",
      "tests/semantic/semantic-queue-trace.test.mjs",
      "tests/semantic/references-depth.test.mjs",
      "tests/semantic/references-index-resync.test.mjs",
      "tests/semantic/references-current-index-qualification.test.mjs",
      ...queryCacheBundleTests,
      "tests/semantic/references-index-generation-race.test.mjs",
      "tests/semantic/references-initial-catalog.test.mjs",
      "tests/semantic/references-native-preopen-index-recovery.test.mjs",
      "tests/semantic/references-silent-source-lifecycle.test.mjs",
      "tests/semantic/managed-cache-owner-lifetime.test.mjs",
      "tests/semantic/managed-cache-multi-root.test.mjs",
      "tests/semantic/references-preopen-index-recovery.test.mjs",
      "tests/semantic/references-index-state-race.test.mjs",
      "tests/semantic/references-result-cache.test.mjs",
      "tests/semantic/references-first-qualification.test.mjs",
      "tests/semantic/references-scheduling.test.mjs",
      "tests/semantic/rename-depth.test.mjs",
      "tests/semantic/rename-completeness.test.mjs",
      "tests/semantic/semantic-characterization.test.mjs",
      "tests/semantic/completion-list-characterization.test.mjs",
      "tests/semantic/completion-member-characterization.test.mjs",
      "tests/semantic/completion-autoimport-characterization.test.mjs",
      "tests/semantic/completion-edit-characterization.test.mjs",
      "tests/semantic/completion-candidate-batches.test.mjs",
      "tests/semantic/auto-import-completeness.test.mjs",
      "tests/semantic/semantic-context-lifecycle.test.mjs",
      "tests/semantic/semantic-l2-rearm-witness.test.mjs",
      "tests/semantic/semantic-l3-reference-admission.test.mjs",
      "tests/semantic/semantic-reference-pressure-sampling.test.mjs",
      "tests/semantic/semantic-post-eviction-gc-probe.test.mjs",
      "tests/semantic/semantic-worker-recycle.test.mjs",
      "tests/semantic/semantic-worker-recycle-gates.test.mjs",
      "tests/semantic/semantic-registry-trim.test.mjs",
      "tests/semantic/semantic-readiness.test.mjs",
      "tests/semantic/semantic-readiness-admission.test.mjs",
      "tests/semantic/disk-dependency-freshness.test.mjs",
      "tests/semantic/unopened-source-query.test.mjs",
      "tests/semantic/unopened-workspace-query.test.mjs",
      "tests/semantic/semantic-readiness-lifecycle.test.mjs",
      "tests/prepared-suite-semantic-readiness.test.mjs",
      "tests/prepared-suite-restart-cli.test.mjs",
      "tests/prepared-suite-restart-followup-cli.test.mjs",
      "tests/semantic/semantic-script-admission-trace.test.mjs",
      "tests/semantic/semantic-same-content-promotion.test.mjs",
      "tests/semantic/semantic-global-scope-restoration.test.mjs",
      "tests/semantic/semantic-global-warm-reference.test.mjs",
      "tests/semantic/semantic-session-reuse.test.mjs",
      "tests/semantic/standard-library-diagnostics.test.mjs",
      "tests/semantic/workspace-symbol-production.test.mjs",
      "tests/version-identity.test.mjs",
    ], true),
    layer("artifact-e2e", false, [
      "tests/release/index-cache-install.acceptance.mjs",
      "tests/release/index-sidecar.acceptance.mjs",
      "tests/release/local-delivery.acceptance.mjs",
      "tests/release/portable-install.acceptance.mjs",
    ]),
    layer("sealed-artifact-e2e", false, [
      "tests/release/sealed-portable-artifact.acceptance.mjs",
    ]),
    layer("large", false, [
      "tests/release/large-workspace.acceptance.mjs",
    ]),
    layer("real-sdk", false, [
      "tests/release/real-sdk.acceptance.mjs",
      "tests/release/resident-semantic-latency.acceptance.mjs",
    ]),
  ]),
})
export function validateTestLayerManifest({ root, manifest }) {
  const discovered = discoverTestEntries(root)
  const discoveredSet = new Set(discovered)
  const assignedLayers = new Map()
  const issues = []
  const layerCounts = {}

  for (const currentLayer of manifest.layers) {
    layerCounts[currentLayer.id] = currentLayer.entries.length
    for (const entry of currentLayer.entries) {
      const absolutePath = path.resolve(root, ...entry.split("/"))
      const previousLayer = assignedLayers.get(entry)
      if (previousLayer) {
        issues.push(`${entry}: assigned to both ${previousLayer} and ${currentLayer.id}`)
      } else {
        assignedLayers.set(entry, currentLayer.id)
      }

      if (!fs.existsSync(absolutePath)) {
        issues.push(`${entry}: manifest path does not exist`)
      } else if (!discoveredSet.has(entry)) {
        issues.push(`${entry}: manifest path is not an executable test entry`)
      } else if (currentLayer.fast) {
        for (const skip of explicitNodeTestSkips(absolutePath)) {
          issues.push(
            `${entry}:${skip.line}: fast layer ${currentLayer.id} contains ${skip.syntax}`,
          )
        }
      }

      if (currentLayer.fast && isReleaseAcceptance(entry)) {
        issues.push(`${entry}: release acceptance must not be in fast layer ${currentLayer.id}`)
      }
    }
  }

  for (const entry of discovered) {
    if (!assignedLayers.has(entry)) issues.push(`${entry}: discovered test has no layer`)
  }

  if (issues.length > 0) {
    throw new Error(["Invalid test layer manifest:", ...issues.map((issue) => `- ${issue}`)].join("\n"))
  }

  return {
    entryCount: discovered.length,
    assignments: Object.fromEntries([...assignedLayers].sort(([left], [right]) => (
      ordinalCompare(left, right)
    ))),
    layerCounts,
  }
}

function explicitNodeTestSkips(absolutePath) {
  return fs.readFileSync(absolutePath, "utf8")
    .split(/\r?\n/)
    .flatMap((sourceLine, index) => {
      if (/^\s*t\.skip\s*\(/.test(sourceLine)) {
        return [{ line: index + 1, syntax: "t.skip(...)" }]
      }
      const directSkip = /^\s*(test|it|describe|suite)\.skip\s*\(/.exec(sourceLine)
      return directSkip
        ? [{ line: index + 1, syntax: `${directSkip[1]}.skip(...)` }]
        : []
    })
}

function discoverTestEntries(root) {
  const testsRoot = path.join(root, "tests")
  const discovered = []
  walk(testsRoot, (absolutePath) => {
    const relativePath = path.relative(root, absolutePath).split(path.sep).join("/")
    if (relativePath.endsWith(".test.mjs") || isReleaseAcceptance(relativePath)) {
      discovered.push(relativePath)
    }
  })
  return discovered.sort(ordinalCompare)
}

function walk(directory, visitFile) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name)
    if (entry.isDirectory()) walk(entryPath, visitFile)
    else if (entry.isFile()) visitFile(entryPath)
  }
}

function isReleaseAcceptance(entry) {
  return /^tests\/release\/[^/]+\.acceptance\.mjs$/.test(entry)
}

function layer(id, fast, entries, requiresReleaseSidecar = false) {
  return Object.freeze({
    id, fast, entries: Object.freeze(entries),
    ...(requiresReleaseSidecar ? { requiresReleaseSidecar: true } : {}),
  })
}

function ordinalCompare(left, right) {
  if (left < right) return -1
  if (left > right) return 1
  return 0
}
