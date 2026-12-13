# Standalone index CLI and diagnostic contracts

Parent revision: `076a68230a2c4c1faded744da32312824527ec44`.
The maintainer requested a standalone standard index interface for future MCP wrapping,
followed by diagnostic interfaces, and explicitly permitted DeepSeek to receive the
open-source repository's code/docs. The sharing rule is recorded in AGENTS.md.

## Public surfaces and ownership

`node scripts/index-cli.mjs <command>` / `bin/arkts-index` emits one versioned JSON envelope.
`schema` describes inputs, outputs, side effects and error/exit handling.
Native operations reuse the existing versioned maintenance/read protocol. No compiler,
new native protocol, persistence schema, editor integration or migration logic is added.
`diagnose-log` is a separate bounded offline PID observation, never a live Worker claim.
See [the complete contract and feedback workflow](../tools/index-cli.md).

## RED / GREEN

Evidence directory: `.bench/index-cli-20261213/` (local, ignored).

| Slice | Failing public command | Evidence |
| --- | --- | --- |
| Discovery | `node --test tests/index-cli.test.mjs` | schema-red.log: entry absent; schema-green.log: 1/1 |
| Real index build/search | same | build-red.log: command absent; build-green.log: 2/2 |
| Offline log diagnosis | same | diagnose-red.log: offline command routed as native; diagnose-green.log: 4/4 |
| Malformed successful reply | `node --test --test-name-pattern='malformed native' tests/index-cli.test.mjs` | malformed-red.log: caller never settled, test deadline; malformed-green.log: 11/11 with manifest |
| Output schema/side effects | `node --test --test-name-pattern='discovers versioned' tests/index-cli.test.mjs` | schema-envelope-red.log: missing contract; schema-envelope-green.log: 11/11 |
| Timeout evidence | `node --test --test-name-pattern='absolute native deadline' tests/index-cli.test.mjs` | timeout-evidence-red.log: missing observation; timeout-evidence-green.log: bounded last-request/progress evidence |
| Chunked Unicode input | `node --test --test-name-pattern='Unicode paths' tests/index-cli.test.mjs` | unicode-red.log: split character corrupts a real filename; focused-final.log: UTF-8 stream decoder preserves it |

Real child native transcripts cover qualified build, exact symbol URI/UTF-16 location,
stale reopening with no qualification, export discovery, reference candidates,
explicit disk reconciliation after an edit, status/doctor, invalid input, absent executable,
absolute timeout and child cleanup. The malformed-reply case uses a real controlled Node
child at the exported transport boundary; it does not test private server internals.
Offline synthetic records cover PID isolation, memory changes, latest observed session,
partial/corrupt records, byte bounds, absent logs, no matching PID and omission of free text.

Before extracting the native catalog/tooling test group, the existing manifest
characterization passed 4/4 (`manifest-characterization.log`). The manifest remains below
500 physical lines (500 → 495), keeps existing order and adds one executable test entry.
Its exact totals become 425 entries, including 236 bundle entries; all other counts remain.

## Verification

The final focused command is:

```sh
node --test --test-concurrency=1 tests/index-cli.test.mjs tests/test-layer-manifest.test.mjs tests/index-cache-cli.test.mjs tests/index-maintenance-negotiation.test.mjs tests/index-search-protocol-lifecycle.test.mjs
```

`focused-final.log`: **24/24 PASS**, zero fail/skip/cancel/todo.
`pnpm check`, `pnpm build`, `cargo build --locked --package arkts-index-sidecar --release`,
script syntax checks, executable wrapper discovery and `git diff --check` pass.
No Rust source changes. Full `pnpm check:fast`, Windows execution, portable packaging,
MCP server and actual Zed UI acceptance are not established by these focused checks.

## Delegation and review

DeepSeek v4-pro returned a bounded protocol investigation with `needs_codex` for gaps
in its supplied context; Codex checked the missing terminal, reference and shutdown paths.
The diagnostic design request was retained by the CodexSaver router, and the later read-only
CLI review timed out. No worker patch was applied. Codex owns integration and final review;
worker suggestions are not counted as executed tests.

## Real-project and field observation

A Photos workspace build used a new private cache under this evidence directory,
an explicit 180000ms native deadline and no source edits. `photos-build.json` records
**timeout**, not acceptance; the invocation exits with code3 after child cleanup.
The timeout exposed missing progress evidence in the first CLI version. The additional
RED/GREEN slice now retains bounded progress counters/stage on errors. A separate 30s
diagnostic replay uses another private cache; it is not a new 180s acceptance or a
performance comparison. `photos-progress.json` also records timeout, with last observed
counts discovered30000/indexed2432/rejected0; no validation stage was observed. These
counters do not establish the reason for the earlier180s timeout or an indexing completion.
This does not reuse or modify the editor's daily cache and is not a semantic or UI gate.
`actual-log-summary.json` is a local read-only smoke observation of PID42057; raw logs
and real project sources were not sent to DeepSeek.

The CLI currently ships from the checkout, not the portable artifact. A future MCP wrapper
can consume discovery and command envelopes without depending on private SQLite tables.
Queries can deliberately serve stale data; callers must inspect qualification/completeness
or request reconciliation. Read-only MCP hints are conservative because native initialization
can write cache metadata. Executable SHA describes the observed path, not the installed IDE.
