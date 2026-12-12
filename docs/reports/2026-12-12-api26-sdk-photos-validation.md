# Photos30K with the supplied API 26 SDK

Status: the new API 26 public definition cohort passed, with performance goals
still open. This is not restoration of the original API 24 acceptance environment.
Previous failed archive runs remain
in the [integration record](2026-12-05-query-scope-integration.md).

## Inputs and scope

- Product code: `06392f49a08892f194a7fd0770ee9e3415afc91e`; documentation head at
  launch: `b477c3cf4bb9b033db07fd6fd4734fcf829c123c`. No product changes.
- SDK: `/Users/liuhui/Downloads/command-line-tools/sdk/default/openharmony`,
  API 26, ETS `26.0.1.130`. The supplied loader `tsconfig.json` and
  `declarations/global.d.ts` are present. The sibling HMS component is retained.
- SDK manifest: 13,784 OpenHarmony/HMS ETS files,
  SHA-256 `e659d5a684d5493374cb144ea93727db3d79710bc27c69f73c965ec6866bbf10`.
  This is a scoped ETS manifest, not a hash of the entire toolchain distribution.
- Unchanged Photos36 project, target and isolated Native cache. Each ordinary
  run uses a fresh Node process and Worker; SDK bytes are preflight-hashed and
  OS caches are uncontrolled. No code-only timing comparison with API 24.
- Node `20.19.5`; real Content-Length framed stdio; immediate member-first
  definitions for member/local/parameter/top-level names, repeated before edit,
  after edit and after undo. Original exact locations and deadlines retained.
- Three ordinary sessions and one independent compiler probe completed,
  serially. Postflight checks all 30,060 preserved Photos inputs and SDK files.
  Original 1 GiB disk reserve remains enabled; process RSS is sampled each second.

The exploratory Node `21.6.2` session returned 24/24 exact answers, but sandbox
restrictions blocked its process sampler. It is excluded from the formal cohort.
The formal controller runs with process sampling available.

## Verification state

The unchanged product already passed complete Mac `pnpm check:fast` full19:
3,121/3,121, zero failures/skips/cancellations, 1,452 source inputs unchanged.
Its server/Worker/Native hashes are checked against each formal Photos run.
Documentation head `b477c3c` also has successful Windows install/reinstall/LSP
smoke; Linux alone was cancelled under the existing waiver. No CI policy changed.

All three ordinary sessions passed **72/72 exact answers**; the independent
probe passed **24/24**. Every session exited normally with code 0, one Worker,
no recovery, no input drift and no sampling error. Each guarded run also verified
all 1,452 source inputs unchanged, matching full19 runtime hashes and no disk
protection termination. No failed or slow ordinary session was excluded.

| Ordinary metric | Median ms | Maximum ms |
| --- | ---: | ---: |
| Cold initialization | 130,502.89 | 161,399.33 |
| First method | 2,936.16 | 12,465.92 |
| Repeat method | 495.47 | 4,487.50 |
| Edited first method | 1,694.71 | 2,561.13 |
| Edited repeat method | 282.11 | 1,410.16 |
| Undo first method | 1,051.19 | 4,452.87 |
| Undo repeat method | 535.17 | 1,094.77 |

The slow third ordinary session is retained. Its cause is unassigned; neither
OOM nor environmental contention is established. These three-session medians
are not a release P95 or a controlled comparison against the old SDK.

The probe observes initialization Program 373 SDK sources / zero project
sources / target absent. Actual `prepareDocument` selects one project entry;
the compiler receives three roots and returns 486 SourceFiles, including 87
project sources and the target. Later observed compiler calls have at most three
roots. The archived-SDK failure's 21,934-project-entry expansion is absent in
this cohort. Incremental builds during edited/undo queries remain recorded;
the probe does not claim every business query avoids all compiler work.

Maximum ordinary sampled Node RSS is 2,006,847,488 bytes, including its Worker;
Native maximum is 148,926,464 bytes. Do not double-count Worker RSS or infer leak
freedom from these short sessions. The minimum guarded available disk across
the four sessions is 19,868,590,080 bytes, above the original 1 GiB reserve.

Raw evidence: `.bench/query-scope-implementation-20261204/`,
`api26-final19-photos-series-status.json`, `api26-sdk-input-manifest.json`,
`photos-api26-sdk.mjs`, `run-api26-photos-series.mjs`, and
`photos-api26-node20-06392f4-*` run folders and execution manifests.
`api26-final19-photos-summary.json` checks all four terminal executions, exact
answers, input audits, runtime identities, closes and resource samples before
producing these totals.

## Remaining boundaries

The API 20 project/API 26 SDK mismatch remains explicit, and preparation reports
SDK-partial. Correct definitions do not certify global READY, complete 30K
references/rename, real editor UI, endurance or product graduation. The first
method under 1 second goal remains unmet; cold initialization and latency
variability also remain open. The original API 24 environment remains absent.
PR #125 remains draft and unmerged;
daily Zed, project files and SDK files are unchanged.

DeepSeek performed a read-only comparison of the new diagnostic driver and
original driver after explicit user permission to share this open-source
repository. Codex reviewed its findings and verifies the actual results locally;
no delegated patch was applied.
