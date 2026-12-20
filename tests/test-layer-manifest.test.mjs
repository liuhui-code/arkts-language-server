import assert from "node:assert/strict"
import { EventEmitter } from "node:events"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

import { runNodeTestLayer } from "../scripts/run-node-test-layer.mjs"
import {
  TEST_LAYER_MANIFEST,
  validateTestLayerManifest,
} from "./support/test-layer-manifest.mjs"

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

test("classifies every executable test entry exactly once in an explicit layer", () => {
  const audit = validateTestLayerManifest({ root: projectRoot, manifest: TEST_LAYER_MANIFEST })

  assert.equal(audit.entryCount, 426)
  assert.equal(audit.assignments["tests/zed-deveco-lsp.test.mjs"], "protocol")
  assert.equal(audit.assignments["tests/semantic/project-sdk-resolution.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/installed-package-resolution.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/arkui-resource-provider.test.mjs"], "bundle-e2e")
  for (const name of ["auxiliary-preparation-admission", "first-navigation-derivation"])
    assert.equal(audit.assignments[`tests/semantic/${name}.test.mjs`], "protocol")
  assert.equal(audit.assignments["tests/loaded-fact-entry-snapshots.test.mjs"], "unit-contract")
  for (const name of ["foreground-diagnostic-yield", "navigation-loaded-fact-snapshots",
    "navigation-final-configuration-handoff", "synchronous-remaining-preparation", "completion-input-admission",
    "completion-retained-snapshot", "completion-full-sdk-scope", "completion-required-source-failure",
    "cold-worker-preparation", "cold-worker-default-budget", "prepare-execution-deadline", "committed-input-query", "first-group-derivation", "open-group-preparation", "module-qualification", "original-scope-preparation", "background-scope-handoff"]) {
    assert.equal(audit.assignments[`tests/semantic/${name}.test.mjs`], "bundle-e2e")
  }
  assert.equal(audit.assignments["tests/semantic/references-source-input-qualification.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/references-source-input-lifetime.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/references-partial-retained-owner.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/watched-source-batching.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/references-verifier-ownership.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/references-verifier-faults.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/references-cancellation-drain.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/references-lexical-probe-lifetime.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/resident-reference-preparation.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/final-source-observation.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/resident-final-source-observation.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/diagnostic-preparation-inputs.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/configuration-source-plan.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/repeated-navigation-input-formatting.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/navigation-group-membership-reuse.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/diagnostic-rollback-overlay-reuse.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/document-cache-transaction.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/initial-scope-retry.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/sdk-module-candidate-reuse.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/native-wire-audit.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/lsp-readiness-native-identity.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/project-membership-read-proof.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-worker-recovery-events.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/diagnostics-after-worker-recovery.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/index-versioned-proof.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/index-maintenance-negotiation.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/index-maintenance-lifecycle.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/index-maintenance-inputs.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/workspace-watch-path-lifetime.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/index-noop-qualification.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/lsp-index-versioned-maintenance.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/references-membership-recovery.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/references-silent-source-lifecycle.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/index-cache-directory.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/lsp-index-storage.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/sampler-shutdown.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/references-semantic-units.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/workspace-catalog-stamp.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/readiness-catalog-ordering.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/readiness-catalog-input-windows.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/readiness-catalog-cancellation.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/readiness-catalog-dirty-namespace.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/readiness-catalog-eviction.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/readiness-catalog-call-hierarchy.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/index-search-protocol-lifecycle.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/process-resource-probe-portability.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/lsp-diagnostic-invalidation-errors.test.mjs"], "protocol")
  assert.equal(audit.assignments["tests/lsp-workspace-symbol-freshness.test.mjs"], "protocol")
  assert.equal(audit.assignments["tests/lsp-completion-text.test.mjs"], "protocol")
  assert.equal(audit.assignments["tests/lsp-call-hierarchy-publication.test.mjs"], "protocol")
  assert.equal(audit.assignments["tests/lsp-dependent-diagnostics.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/project-sdk-target.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/hms-kit-resolution.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/catalog-storage-progress.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/startup-synchronization-liveness.test.mjs"], "bundle-e2e")
  for (const name of ["partial-completion-admission", "navigation-foreground-scheduling", "overlay-save-synchronization", "independent-semantic-reads",
    "navigation-coalescing", "navigation-partial-membership", "navigation-close-reopen", "unnotified-import-type-recovery"]) {
    assert.equal(audit.assignments[`tests/semantic/${name}.test.mjs`], "bundle-e2e")
  }
  assert.equal(audit.assignments["tests/lsp-cache-isolation.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/index-cache-cli.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/release/index-cache-install.acceptance.mjs"], "artifact-e2e")
  for (const entry of ["partial-project-initialization", "relative-candidate-reuse", "progressing-synchronization", "edit-undo-definition",
    "resolution-namespace-lifecycle", "synchronization-terminal-handoff", "interactive-diagnostic-fairness"]) {
    assert.equal(audit.assignments[`tests/semantic/${entry}.test.mjs`], "bundle-e2e")
  }
  assert.equal(audit.assignments["tests/semantic-request-lanes-policy.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/completion-foreground-scheduling.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/lsp-feature-matrix-validation.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/completion-resolve-lifecycle.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/lsp-completion-resolution.test.mjs"], "protocol")
  assert.equal(audit.assignments["tests/lsp-completion-reliability.test.mjs"], "protocol")
  assert.equal(audit.assignments["tests/semantic/sdk-runtime-globals.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/editor-fixture-readiness.test.mjs"], "bundle-e2e")
  for (const entry of ["worker-recovery-replay", "worker-recovery-replay-model", "worker-recovery-configuration",
    "worker-registry-cleanup", "worker-ownership-fault-boundaries", "worker-parent-compiler-isolation", "worker-retirement", "worker-retirement-boundaries"]) {
    assert.equal(audit.assignments[`tests/semantic/${entry}.test.mjs`], "bundle-e2e")
  }
  assert.equal(audit.assignments["tests/path-identity.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/lsp-path-identity.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/import-specifier-work-bound.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/group-late-dependency-version.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/retained-lazy-source-evidence.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/changed-source-read-witness.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic-worker-disk-source-protocol.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/semantic-readiness-admission.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/disk-dependency-freshness.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/unopened-source-query.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/unopened-workspace-query.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/semantic-queue-trace.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/package-json-presence-guard.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/transient-verifier-release-order.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/sdk-relative-input-guard.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/request-directory-proof-reuse.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic-release-product-memory-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-release-pss-statistics-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-release-pss-workflow-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-release-pss-sampling-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/macos-workflow-module-visits-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/prepared-resource-artifact-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-release-resource-artifact-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/retained-regression-collector-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/resource-sampler-boundary-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/test-layer-failure-diagnostics.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-release-regression-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/auto-import-completeness.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/query-layer-probe-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/query-layer-input-observer-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/query-layer-resource-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/default-pressure-diagnostics.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/prepared-suite-semantic-readiness.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/prepared-suite-restart-cli.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/prepared-suite-restart-followup-cli.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/semantic-readiness-lifecycle.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic-worker-readiness-protocol.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-worker-reference-mode.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/resident-first-miss.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/resident-first-edit-admission.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/resident-input-proof-reuse.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/resident-input-proof-boundaries.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/versioned-overlay-snapshot.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/versioned-overlay-disk.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/duplicate-disk-notification.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/semantic-readiness.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic-release-matrix-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-release-resource-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/l01-soak-suite-generator-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/prepared-suite-diagnostic-worker-pin-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/prepared-suite-gc-probe-pin.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/local-file-dependency-alias.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/definition-alias-barrel.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/references-direct-proof-trace.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/references-batch-transcript.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/semantic-context-lifecycle.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/semantic-l3-reference-admission.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/semantic-reference-pressure-sampling.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/semantic-post-eviction-gc-probe.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/semantic-worker-recycle.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/semantic-l2-rearm-witness.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/semantic-script-admission-trace.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/semantic-same-content-promotion.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/semantic-session-reuse.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic-facts-spike.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-facts-resolved-signature-spike.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-facts-bulk-hook-builder.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-facts-compiler-bulk-hook-spike.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-facts-disk-oracle.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-facts-installed-package-scope.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-facts-installed-production-pin.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-facts-origin-hook-builder.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-facts-worklist-hook-spike.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/prepared-suite-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/prepared-suite-interactive-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/prepared-suite-diagnostic-barrier-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/prepared-suite-l3-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/prepared-suite-worker-recycle-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/discover-semantic-oracle-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/replay-settings-cancel-control-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/replay-settings-disk-edit-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/replay-settings-mixed-ops-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/reference-index-rejection-observer.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/semantic-global-scope-restoration.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/semantic-global-warm-reference.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic-worker-project-snapshot.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-worker-reference-snapshot.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/references-candidate-snapshot.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/index-class-binding-discovery.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/class-binding-input-snapshot.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/references-batch-search-coverage.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/resident-session-references.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/resident-session-implementations.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/resident-session-interactive.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/resident-session-interactive-inputs.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/resident-session-rename.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/resident-session-call-hierarchy.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/resident-session-edit-call-inputs.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/references-constructor-scope-exclusion.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic-worker-anchor-seed.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/references-anchor-reuse.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/references-conservative-semantic-units.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/arkts-document-formatter.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/build-test-server.test.mjs"], "unit-contract")
  assert.equal(
    audit.assignments["tests/code-action-resolution-store.test.mjs"],
    "unit-contract",
  )
  assert.equal(audit.assignments["tests/document-store-cancellation.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic/references-index-state-race.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/references-preopen-index-recovery.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/references-native-preopen-index-recovery.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/references-initial-catalog.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/semantic/index-catalog-phase-trace.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/index-adapter.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/folding-range-provider.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/performance-evidence.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/ohos-typescript-spike.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/portable-artifact-builder.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/process-resource-probe.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/process-resource-probe-race.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/product-gate.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/references-replay-cli.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/references-replay-catalog-state.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-cancellation-scope.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-capability-matrix.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/semantic-contract-manifest.test.mjs"], "unit-contract")
  assert.equal(
    audit.assignments["tests/semantic/completion-arbitrator.test.mjs"],
    "unit-contract",
  )
  assert.equal(
    audit.assignments["tests/semantic/semantic-coordinator.test.mjs"],
    "unit-contract",
  )
  assert.equal(
    audit.assignments["tests/semantic/type-engine-context-runtime.test.mjs"],
    "unit-contract",
  )
  assert.equal(
    audit.assignments["tests/semantic/typescript-inlay-highlight-cancellation.test.mjs"],
    "unit-contract",
  )
  assert.equal(
    audit.assignments["tests/semantic-worker-call-hierarchy-protocol.test.mjs"],
    "unit-contract",
  )
  assert.equal(audit.assignments["tests/semantic-worker-protocol.test.mjs"], "unit-contract")
  assert.equal(
    audit.assignments["tests/semantic-worker-supervisor-lanes.test.mjs"],
    "unit-contract",
  )
  assert.equal(audit.assignments["tests/semantic-worker-supervisor.test.mjs"], "unit-contract")
  assert.equal(
    audit.assignments["tests/semantic/typescript-cancellation-bridge.test.mjs"],
    "unit-contract",
  )
  assert.equal(
    audit.assignments["tests/semantic/typescript-completion-resolve-cancellation.test.mjs"],
    "unit-contract",
  )
  assert.equal(
    audit.assignments["tests/semantic/typescript-cooperative-cancellation.test.mjs"],
    "unit-contract",
  )
  assert.equal(
    audit.assignments["tests/semantic/typescript-diagnostics-symbol-cancellation.test.mjs"],
    "unit-contract",
  )
  assert.equal(
    audit.assignments["tests/semantic/typescript-rename-cancellation.test.mjs"],
    "unit-contract",
  )
  assert.equal(
    audit.assignments["tests/semantic/references-batching.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/references-coalescing.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/release/index-sidecar.acceptance.mjs"],
    "artifact-e2e",
  )
  assert.equal(
    audit.assignments["tests/release/sealed-portable-artifact.acceptance.mjs"],
    "sealed-artifact-e2e",
  )
  assert.equal(audit.assignments["tests/lsp-workspace-global-freshness.test.mjs"], "protocol")
  assert.equal(audit.assignments["tests/lsp-call-hierarchy-reliability.test.mjs"], "protocol")
  assert.equal(audit.assignments["tests/semantic-worker-test-harness.test.mjs"], "protocol")
  assert.equal(audit.assignments["tests/test-layer-manifest.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/toolchain-lock.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/upstream-identity.test.mjs"], "unit-contract")
  assert.equal(audit.assignments["tests/workspace-path-consistency.test.mjs"], "unit-contract")
  assert.equal(
    audit.assignments["tests/semantic/document-formatting.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(audit.assignments["tests/lsp-call-hierarchy.test.mjs"], "bundle-e2e")
  assert.equal(
    audit.assignments["tests/lsp-production-semantic-worker.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/document-highlight-core.test.mjs"],
    "unit-contract",
  )
  assert.equal(
    audit.assignments["tests/semantic/document-highlight-depth.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/document-symbol-depth.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(audit.assignments["tests/semantic/folding-range.test.mjs"], "bundle-e2e")
  assert.equal(
    audit.assignments["tests/semantic/arkui-language-features.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/arkui-builder-tail.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/arkui-diagnostics-depth.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/arkui-resource-watch-diagnostics.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/arkui-sdk-symbols.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/project-membership-language-service.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/references-completeness.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(audit.assignments["tests/semantic/references-depth.test.mjs"], "bundle-e2e")
  assert.equal(
    audit.assignments["tests/semantic/references-compiler-query-trace.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/references-diagnostic-cache.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/references-diagnostic-scheduling.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/references-result-cache.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/references-context-retention.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/references-index-resync.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/references-index-generation-race.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/references-scheduling.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(audit.assignments["tests/semantic/rename-depth.test.mjs"], "bundle-e2e")
  assert.equal(audit.assignments["tests/release/real-sdk.acceptance.mjs"], "real-sdk")
  assert.equal(audit.assignments["tests/release/resident-semantic-latency.acceptance.mjs"], "real-sdk")
  assert.equal(
    audit.assignments["tests/semantic/rename-completeness.test.mjs"],
    "bundle-e2e",
  )
  assert.equal(
    audit.assignments["tests/semantic/workspace-symbol-production.test.mjs"],
    "bundle-e2e",
  )
  assert.deepEqual(audit.layerCounts, {
    "unit-contract": 164,
    protocol: 18,
    "bundle-e2e": 236,
    "artifact-e2e": 4,
    "sealed-artifact-e2e": 1,
    large: 1,
    "real-sdk": 2,
  })
})

test("real SDK acceptance has an explicit command and is excluded from fast execution", async () => {
  const entries = ["tests/release/real-sdk.acceptance.mjs",
    "tests/release/resident-semantic-latency.acceptance.mjs"]
  const sdkLayer = TEST_LAYER_MANIFEST.layers.find(({ id }) => id === "real-sdk")
  assert.equal(sdkLayer?.fast, false)
  assert.deepEqual(sdkLayer.entries, entries)
  const output = { value: "", write(value) { this.value += value } }
  const fast = await runNodeTestLayer({ argv: ["--fast", "--list"], stdout: output })
  assert.ok(entries.every(entry => !fast.entries.includes(entry)))
  output.value = ""
  const sdk = await runNodeTestLayer({ argv: ["--layer", "real-sdk", "--list"], stdout: output })
  assert.deepEqual(sdk.entries, entries)
  assert.equal(output.value, `${entries.join("\n")}\n`)
  const packageJson = JSON.parse(fs.readFileSync(path.join(projectRoot, "package.json"), "utf8"))
  assert.equal(packageJson.scripts["test:e2e:real-sdk"],
    "pnpm build && node scripts/run-node-test-layer.mjs --layer real-sdk")
})

test("real SDK layer failures retain their explicit evidence identity", async (t) => {
  const evidenceRoot = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-real-sdk-layer-evidence-"))
  t.after(() => fs.rmSync(evidenceRoot, { recursive: true, force: true }))
  const result = await runNodeTestLayer({
    argv: ["--layer", "real-sdk"],
    evidenceRoot,
    spawn: () => {
      const child = new EventEmitter()
      queueMicrotask(() => child.emit("close", 23, null))
      return child
    },
  })
  assert.equal(result.code, 23)
  const evidenceDirectories = fs.readdirSync(evidenceRoot)
  assert.equal(evidenceDirectories.length, 1)
  const failure = JSON.parse(fs.readFileSync(path.join(evidenceRoot, evidenceDirectories[0], "failure.json"), "utf8"))
  assert.equal(failure.caseId, "node-test-layer/real-sdk")
  assert.deepEqual(failure.metadata, { target: "real-sdk" })
})

test("rejects explicit node:test skip calls in fast layers", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "arkts-test-layer-skips-"))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  fs.mkdirSync(path.join(root, "tests"), { recursive: true })
  fs.writeFileSync(path.join(root, "tests", "conditional.test.mjs"), [
    'import test from "node:test"',
    "test.skip(\"disabled fast test\", () => {})",
    "test(\"requires a built artifact\", (t) => {",
    "  t.skip(\"artifact is missing\")",
    "})",
    "",
  ].join("\n"))

  assert.throws(
    () => validateTestLayerManifest({
      root,
      manifest: {
        layers: [{
          id: "unit-contract",
          fast: true,
          entries: ["tests/conditional.test.mjs"],
        }],
      },
    }),
    (error) => {
      assert.match(
        error.message,
        /tests\/conditional\.test\.mjs:2: fast layer unit-contract contains test\.skip\(\.\.\.\)/,
      )
      assert.match(
        error.message,
        /tests\/conditional\.test\.mjs:4: fast layer unit-contract contains t\.skip\(\.\.\.\)/,
      )
      return true
    },
  )
})
