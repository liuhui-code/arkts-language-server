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

## Existing file-size debt

The branch still contains four handwritten files above 500 lines:

- `src/core/types/typescript-language-service.ts`: 2769 lines.
- `src/core/workspace/document-store.ts`: 1483 lines.
- `src/semantic/worker-protocol.ts`: 1760 lines.
- `tests/semantic-worker-protocol.test.mjs`: 866 lines.

This integration correction does not change those files. Its modified semantic
proxy stays at 500 lines; all other newly changed source and test files stay below
the limit. The two pre-existing untracked documents are excluded from the commits.
