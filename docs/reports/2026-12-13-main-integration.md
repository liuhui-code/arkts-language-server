# 2026-12-13 main integration

Integration starts from `ebd791a56b85217431d1daf4ffee5ac640d1f342` against
`bb795db41484d95825c81e2e416ce9cffe8f5672` (`origin/main`), through PR #125.
Implementation and initial public regression evidence are committed in `a8e7789`;
legacy navigation oracles were aligned in `51c4d55`.

The positive semantic oracles now wait only after an observed correlated preparation
handoff, then issue a new public request. Exact locations, physical source boundaries,
SDK mutation refusal and cancellation checks remain enforced. Cold-response contract
tests still use raw requests. The focused cache/resource/watch/freshness suite passed
27/27 on pinned Node 20.19.5. Sandboxed process sampling failed with `spawn EPERM`;
the unsandboxed sampler controls passed without changing their assertions.

## Integration defect: repeated explicit L3 release

Parent revision: `51c4d5551fc213cb71b0811ecca915176a674dc7`.

The unsandboxed `pnpm check:fast` run exposed two failures in
`tests/query-layer-probe-cli.test.mjs`: the owner probe treated the new navigation
preparation handoff as an error. After recording and awaiting that handoff, its
repeated pressure scenario exposed a real stale completed-scope hint.

RED, before the residency fix:

```sh
PATH=/Users/liuhui/.nvm/versions/node/v20.19.5/bin:$PATH node --test \
  --test-name-pattern='each explicit L3 release' \
  tests/semantic/original-scope-preparation.test.mjs
```

The real framed LSP test failed on the second explicit release: the definition had
no result instead of the exact expected location. Evidence is in
`.bench/zed-completion-edits-20261213/integration-explicit-l3-red.log`.

An explicit L3 control now forgets completed scope hints without revoking active
tasks or leases. Automatic budget eviction retains its bounded refusal policy.
The owner probe records each preparation and follow-up in its timeline; its
elapsed interval includes every attempt and wait. Ordinary failures are not retried.

GREEN after the fix: `pnpm check`, `pnpm build`, then the complete
`tests/semantic/original-scope-preparation.test.mjs` and
`tests/query-layer-probe-cli.test.mjs` files through `node --test --test-concurrency=1`:
24/24 pass, zero skipped/todo/cancelled. This includes the repeated L3 regression,
low-budget refusal, cancellation and exact recovery/lifecycle oracles. Evidence:
`.bench/zed-completion-edits-20261213/integration-l3-and-owner-green.log`.

The original full run continues collecting remaining failures; its already observed
failures prevent a full-gate success claim. A clean full gate on the corrected head
is required before integration is reported as validated.

## Remaining legacy positive oracles

The continuing run also exposed four project-snapshot seed definitions and two
ArkUI resource definitions that still expected a blocking cold query. The snapshot
fixture now uses the same bounded, observable semantic-port handoff as the owner
probe; the resource transcript waits for the correlated public preparation and
issues a new request. Configuration mutation, unsaved targets, symlink retargeting,
UTF-16 edits and exact resource locations retain their original assertions.

The ArkUI file was 776 lines. Its complete ten-test characterization was GREEN
after the contract correction, before extraction. Provider unit oracles and framed
LSP oracles now have separate files, sharing fixture/position helpers. After
extraction, those tests plus the four project-snapshot cases passed 14/14, with zero
skips/todo/cancelled. The explicit layer inventory passed 4/4 with the new file
assigned and counted. Evidence: `integration-arkui-characterization-green.log`,
`integration-legacy-oracles-green.log` and `integration-manifest-green.log` under
the same `.bench/zed-completion-edits-20261213` directory.

Three further committed-input positive queries needed the public preparation
handoff after edit/save/close and file-move transitions. All seven tests in
`tests/semantic/committed-input-query.test.mjs` passed after that alignment, with
zero skips/todo/cancelled. Existing assertions still require exact ranges, three
successful compiler calls, no unrelated disk-leaf revalidation, and one Worker.
Evidence: `integration-committed-oracles-green.log`.

The diagnostic rollback, dependency disk-freshness and highlight seed oracles were
aligned next: 8/8 pass. Deliberate in-flight disk mutations still use raw public
requests and must produce `-32803` with no result; recovery uses a new request
after visible preparation. Rollback still requires the real cancelled cell,
unchanged parse/read counters, exact output, and a single healthy Worker.
Duplicate disk notification scenarios also pass 5/5 while preserving exact
rebuild counts, physical identity/byte checks, and colliding-stat guards. Evidence:
`integration-safety-oracles-green.log` and `integration-disk-notification-green.log`.

## Integration defect: background admission and obsolete open interest

Parent: `97016f7`. The complete public group-retention transcript was RED (9/10),
with the cross-root overlay case exhausting its three visible handoffs. Actual
events showed an A navigation repeatedly settling while B's automatic preparation
was still active. Its no-op join had not awaited the admission barrier. A completed
foreground A preparation could also reschedule an older opened B interest solely
because its URI differed, projecting the model back before the next client query.

The background navigation producer now waits for the observed same-generation
automatic preparation barrier. Group tasks compare the interest captured at their
start with the current interest before rescheduling. Existing tasks, input revisions,
generation checks, independent cancellation and the single Worker remain in place.
The original navigation response still ends immediately; no business query is replayed.

Evidence accumulated on the correction:

- Deep-dependency and HMS SDK files: 35/35 pass.
- Source lifetime/origin and complete group-retention files: 41/41 pass.
- Node retention, actual cancellation and navigation sharing/scheduling files: 26/26 pass.
- Navigation input, role-fact, final-member and saved-delta files: 59/59 pass.
- Partial project, split SDK selection/resolution and layer inventory: 42/42 pass.
- Reference byte evidence and anchor-reuse characterization: 33/33 pass.

All these complete-file runs have zero skips/todo/cancelled. The SDK test's twenty
cases were GREEN before extracting selection vs declaration-resolution tests;
the split is covered by the 42-test run. The earlier local/installed package split
passed 30/30 after extraction, including inventory. The anchor-replay fixture was
extracted only after its complete characterization was GREEN; its final regression
passed with the final group, independent-consumer, installed-package and navigation
scheduling/coalescing files: 77/77 pass, zero skips/todo/cancelled. Latest
`pnpm check` and runtime build pass.

Additional reference invalidation files pass 6/6, and both legacy/L04 interactive
lane policies pass 2/2. They retain the old original-request `null` terminal, the
new successful definition request, the exact success log sequence, and rejection
of edited reference snapshots. The optional SDK core/full interactive-capture
control passes both selected tests (10 unrelated name-pattern skips); this focused
control is not represented as an entire-file or full-gate pass.

Pure input-count fixtures delay unrelated automatic diagnostics; dedicated
diagnostic interaction tests remain unchanged. The old empty-result fallback's
96 extra body reads and weak-directory rescans are no longer expected. Those cases
now require one real definition per empty query, no implicit fallback, refusal of
unnotified changed old results, and explicit complete READY certification before
recovered exact locations. Incomplete original membership still does not qualify
complete references or rename. The paced-open fixture uses a blocking foreground
hover to drain mutations, while the final navigation keeps its exact overlay oracle.

Logs for these runs are retained under the same local `.bench` directory. The
initial full run is discovery evidence, including obsolete contract failures; it is
not a clean full-gate pass. Final integration status must state that distinction.

Further discovery controls: the complete scope lifecycle file passes 17/17,
including the original complete-Program READY assertion. Relative candidate,
identity formatting and request-directory proof files pass 11/11. The saturated
candidate observer recorded actual scope IDs `[1,2,3,3,4,4]`: the fresh client
handoff owns new evidence. Its oracle now bounds both the four independent scopes
and at most two negative probes per scope across sixty imports, while the later
SDK-file creation still must reject the old result. Other candidate bounds remain.
Resident interactive input files pass 10/10 with exact SDK/package results and
observable failed preparation for transient directory refusal. All these complete
files have zero skips/todo/cancelled; their logs are `integration-final-scope-lifecycle.log`,
`integration-resolution-oracles-confirmed.log` and `integration-resident-input-oracles-green.log`.

The Windows install/reinstall/installed-LSP job for production head `119fd24` is GREEN. The Linux
canonical release gate is still running. No Rust source is changed by this branch.

## Further pressure and completion integration

Parent revision: `e818f1653d4cdd2b4556241b89c454e298f6a599`.
The original fast run also found stale completed-scope hints after explicit L2
trimming. The public `semantic-l2-rearm-witness` transcript was RED at its post-trim
navigation, then GREEN 9/9 after clearing completed hints for both explicit L2 and
L3. Active preparation leases are preserved. Build succeeded with pinned Node 20.
The focused command was `node --test tests/semantic/semantic-l2-rearm-witness.test.mjs`;
log: `integration-l2-scope-reset-green.log`.

Full pressure-admission, current READY intent, cancellation and 80 independent
consumer transcripts pass 53/53 (`integration-pressure-current-inputs-green.log`).
Persistent artificial 1/64 MiB controls cannot retain a model between a cold
navigation response and its fresh client query. Their secondary health oracle now
uses a blocking public hover while their exact references, admission rejection,
no-partial-results, batch counts, cancellation and versioned diagnostics remain.
Normal-budget navigation and post-replacement definition locations remain exact.
The explicit interactive replacement test controls a finite budget window, records
actual RSS/thread identities and restores normal budget before the fresh queries;
all nine interactive transcripts pass (`integration-resident-interactive-window-green.log`).
The automatic references retirement control still verifies real replacement and
exact references, without first requiring a persistent navigation lease at 64 MiB.

SDK candidate observations identify four independent synchronous scopes after the
client handoff. Sixty imports yield five positive and five negative real probes,
with at most two of each per scope; the higher-priority SDK creation refusal is
unchanged. SDK candidate and namespace lifecycle files pass 18/18
(`integration-sdk-namespace-green.log`). Unnotified package manifest changes still
refuse the old result; explicit public preparation recertifies exact resolutions.
The unopened-source file passes all its public transcripts, including root/symlink
escapes, cancellations and final disk return fences (`integration-unopened-source-green.log`).

The original 17-case semantic characterization file is GREEN before extraction
(`integration-lifecycle-confirmed.log`, cases 27–43). Completion list, member,
auto-import and edit transcripts now have separate files, with their same names
and assertions. The advertised completion-resolve evidence points to its moved
public transcript. Context lifecycle characterization passes 18/18 after fencing
SDK preparation before testing unleased explicit eviction; its UTF-16 range helpers
are extracted. Recycle permission gates have a separate public transcript file.
These are cohesive extractions from existing 500+ line files; inventory records
424 executable files, including 235 bundle entries. Final extraction, inventory,
feature-evidence and Worker transcript rerun passes 71/71
(`integration-final-extraction-green.log`). Further complete files pass 15/15 for
versioned overlay/disk snapshots, 15/15 for unresponsive recovery, 16/16 for watch
registration gaps, 21/21 for replay/ownership/SDK configuration, 6/6 for physical
retirement, and 6/6 for native directory/input-hash proof reuse. Logs are
`integration-versioned-overlay-green.log`, `integration-unresponsive-final-green.log`,
`integration-watch-gap-green.log`, `integration-worker-replay-model-green.log`,
`integration-worker-retirement-green.log` and `integration-resident-proof-final-green.log`.
Every listed complete-file rerun has zero skips, todo and cancellations.

The recovered-answer audit exposes an explicit `preparedDefinition` helper while
its raw `definition` and generic requests retain their original behavior. It
records each fresh framed request and never retries a real error. The corrupt-cell
control warms its navigation first, then forces the actual checker bind to corrupt
that job's real cancellation cell; the expected fatal error/recovery remains.
The physical-retirement cancellation test now cancels a genuinely waiting public
hover; the cold-navigation test separately verifies its already completed null
response and later exact fresh definition.

The initial discovery `pnpm check:fast` has now exited 1: 3133 cases, 2740 passes,
393 failures. This is an old-contract discovery run whose inputs changed during
execution, **not a clean full-gate result**. Follow-up focused runs above are GREEN.
A name cross-check finds passing follow-up evidence for 391 original failure names;
two tests were renamed to state explicit manifest recertification and completed
cold-navigation cancellation. This cross-check is triage evidence, not a substitute
for running the final whole suite. Two already failed, outdated test processes
hung in teardown; only those proven runner-owned subtrees were stopped, with fresh
full-file GREEN replacements. Their records are
`integration-discovery-cleanup-stop.json` and `integration-versioned-discovery-cleanup-stop.json`.
The final-source build and type check pass. The clean canonical CI remains pending;
no complete green full-gate result is claimed.

## Existing file-size debt

Among files changed by this branch, four pre-existing handwritten files remain above 500 lines:

- `src/core/types/typescript-language-service.ts`: 2769 lines.
- `src/core/workspace/document-store.ts`: 1483 lines.
- `src/semantic/worker-protocol.ts`: 1760 lines.
- `tests/semantic-worker-protocol.test.mjs`: 866 lines.

This integration correction does not change those files. Its modified semantic
proxy stays at 500 lines; all other newly changed source and test files stay below
the limit. The two pre-existing untracked documents are excluded from the commits.
