# ArkTS Language Server — Local Beta

A standalone ArkTS language server for local Zed development. Zed talks only
standard LSP over stdio; the server keeps unsaved documents authoritative and
uses a separate Rust sidecar for a persistent, non-blocking workspace-symbol
index.

## What works

- incremental open/change/close document synchronization;
- completion, including fields and methods after `this.`;
- go to definition across `.ets` files;
- diagnostics, hover, signature help, and document outline;
- references, type definition, implementation, safe workspace rename, quick
  fixes, inlay hints, call hierarchy, highlights, folding, and formatting;
- fuzzy workspace-symbol search with exact names ranked first;
- multi-root workspaces and unsaved-buffer overlays;
- background, cancellable cataloging with truthful progress and persistent
  warm-cache queries;
- bounded sidecar requests, protocol validation, structured logs, and clean
  shutdown.

The public executable contract is:

```text
arkts-language-server --stdio
```

## Project status

Phase 1, the real project and SDK model, is complete. The verified baseline is
OpenHarmony API 24 with ETS 6.1.1.125 plus the tested Stage
product/module/target subset. Local Zed installation is also available through
one command.

Phase 2 is active. The P2.1b candidate covers named cross-module references,
inactive-target exclusion, one authoritative unsaved overlay, watcher/fresh-
process equivalence, and fail-closed lazy reads when a discovered file changes
identity. Relative workspace and SDK imports keep separate physical boundaries,
and call-hierarchy rejection follows the actual call target rather than unrelated
imports. P2.1b is merged through PR #5 with the canonical release gate passing.
The next execution sequence first validates an official ETS-aware semantic backend,
then cuts over only if its correctness and lifecycle gates pass. See the
[current execution plan](docs/plans/2026-09-09-official-arkts-semantic-backend-execution-plan.md),
the [historical P1/P2.1 checklist](docs/plans/2026-09-07-large-project-reuse-execution-plan.md),
and [P2.1b TDD record](docs/tdd/p2-reference-freshness.md).

## Install for Zed

Prerequisites: a Node version manager/Corepack, Rust/rustup, and Zed. The
checked-in `.node-version`, `packageManager`, and `rust-toolchain.toml` pin the
release toolchains, including the `wasm32-wasip2` target. On Windows, run this
from PowerShell after installing Node/Corepack and Rust with their native
Windows toolchains; the default Zed profile is `%LOCALAPPDATA%\Zed`.

```sh
pnpm zed:install
```

That command builds the server, sidecar, and Rust extension; validates the
reviewed grammar artifact; publishes an immutable extension snapshot; installs
the server launcher into Zed's extension work directory; and atomically
registers or refreshes the `arkts` dev extension. A running Zed observes the
installed-directory change and reloads it. A closed Zed loads it on next start.
No Extensions-page action or inherited PATH is required. On Windows, Zed starts
the Node executable selected at install time and installed `server.cjs`
directly; macOS/Linux retain the profile-local shell launcher. The `--bin-dir`
option selects the install
prefix for the immutable server release on all platforms.

Use an isolated/custom profile or install prefix when needed:

```sh
pnpm zed:install -- --zed-user-data-dir "/path/to/Zed profile" --bin-dir "/path/to/bin"
```

The installer does not edit Zed's `index.json`, automate the UI, or restart
Zed. It refuses to overwrite a regular registry extension, an unrelated dev
extension, or an unmanaged launcher. Remove such a collision in Zed first.
Trust the project when Zed asks; Restricted Mode intentionally does not start
language servers. A user-configured
`lsp.arkts-language-server.binary.path` remains the highest-priority server.
For Huawei DevEco CLI, see the [Zed adapter setup](editors/zed/deveco-lsp.md).

The checked-in `grammars/arkts.wasm` is tied to the manifest repository and
revision by `editors/zed/zed-grammar-lock.json` and SHA-256. Grammar upgrades
must regenerate and review both files together. A missing, stale, or modified
grammar fails before activation, leaving the previous plugin and server
launcher intact.

The command installation is transactional and self-contained. It points to an
immutable, content-addressed release under the install prefix's `libexec`, so
moving the source checkout does not break the active server and a failed update
does not replace the last working command. `scripts/install-local.sh` remains
available for server-only installation.

## Project and SDK selection

The server reads the workspace's `build-profile.json5`, module profiles and
`oh-package.json5` without executing build scripts. It supports in-workspace
local/installed packages, explicit declaration entries, selected target source
sets, self-package source imports and module-scoped string resources.

When no SDK path is configured, the server automatically checks this DevEco
location on macOS (verified on the development Mac):

```text
/Applications/DevEco-Studio.app/Contents/sdk/default/openharmony
```

To select an SDK explicitly, create or edit `local.properties` in the business
project's root directory, alongside its `build-profile.json5`. Set `sdk.dir` to
the selected SDK distribution directory, for example:

```properties
sdk.dir=/Applications/DevEco-Studio.app/Contents/sdk/default
```

Accepted inputs are the OpenHarmony component itself (`.../openharmony`), its
distribution directory (`.../default`), or an SDK home containing that distribution
(`.../sdk`). The server resolves these to the OpenHarmony component, which must
contain both `ets/` and `toolchains/`. Existing paths ending in `openharmony`
remain valid. Select the directory containing the intended SDK version; project
version settings qualify that selection rather than installing or choosing
another SDK version.

For a complete Harmony SDK, keep the supplied component layout:

```text
sdk/default/
  openharmony/
    ets/
    toolchains/
  hms/
    ets/sdkConfig.json
    ets/uni-package.json
```

After selecting `openharmony`, the server discovers its documented sibling
`hms` component and reads its API paths and namespace from that component's
metadata. No separate HMS path setting is required. HMS APIs require an actual
HMS component with a matching API level; an OpenHarmony-only declaration package
provides only its existing declarations. An OpenHarmony runtimeOS view excludes
HMS even when the distribution contains it.

Zed can override that selection per project through `.zed/settings.json`:

```json
{
  "lsp": {
    "arkts-language-server": {
      "initialization_options": {
        "sdk": {
          "path": "/absolute/path/to/sdk/default"
        }
      }
    }
  }
}
```

After changing `initialization_options`, restart the language server so the
editor sends the new initialization settings.

The server also accepts the same value at runtime as
`settings.arkts.sdk.path` in `workspace/didChangeConfiguration`; setting
`arkts.sdk` to `{}` clears the editor override. The selected path must be
absolute. Editor SDK configuration takes precedence over `local.properties`, then
`ARKLINE_HARMONY_SDK_PATH`, then platform discovery.

Java properties escapes are supported. If no project SDK is specified, the
existing `ARKLINE_HARMONY_SDK_PATH`/platform fallback remains available. Invalid explicit
configuration does not silently select another SDK. Imported APIs and ambient
declarations share one selection; `sdk.selected` logs the selected source and
API/component metadata separately.

Windows and Linux currently require an explicit SDK selection; automatic
installation-path discovery is limited to macOS. This server's project selector
reads `sdk.dir`; `hwsdk.dir` and `DEVECO_SDK_HOME` are not selection inputs here.
`ARKTS_REAL_SDK_PATH` configures the separate real-SDK acceptance runner, whereas
the language server's environment fallback is `ARKLINE_HARMONY_SDK_PATH`.

SDK input quality is separate from service availability. An unresolved SDK module
produces its normal source diagnostic and a `partial` semantic-readiness report,
including `inputIssues` and the available local query capabilities. Unrelated
completion, navigation and diagnostics remain usable in the same session.
Complete-project reference/rename certification still requires complete inputs;
`partial` does not claim that certificate or trigger Worker recovery.

Use a complete SDK when available. Runtime globals such as `setTimeout`,
`setInterval` and `console` come from the selected SDK's
`ets/build-tools/ets-loader/declarations/global.d.ts` (or
`ets/component/global.d.ts`). The exported API module
`ets/api/@internal/full/global.d.ts` alone does not provide ambient globals.
For declaration-only SDKs without loader configuration, the server derives
ArkUI component names from that SDK's `ets/component/component_config.json`.

For a missing API, update the selected SDK or add an explicit project `.d.ts`
patch in a selected module/source set, with signatures matching the actual runtime. For example:

```typescript
// SdkCompatibility.d.ts: replace this example API with the actual SDK contract.
declare module "@ohos.example" {
  const example: { read(): number };
  export default example;
}
```

Project declaration changes follow ordinary file notifications. After replacing
SDK files, send `workspace/didChangeConfiguration` with the selected SDK path to
refresh its input domain, even when the path stays the same. The public
`arkts/semanticReadiness` request with `{ rootUri, prepare: true }` explicitly
re-evaluates qualification; repair does not require a new LSP session. In Zed,
restarting the language server also reloads the SDK.

The currently verified SDK baseline is OpenHarmony API 24 with the ETS
`6.1.1.125` component. Its named real-SDK acceptance covers ArkUI `Text`,
`@ohos`, `@kit`, `@arkts` and shipped `@system` declarations, diagnostics,
member completion/definition, transitive dotted-relative types, and workspace
auto-import completion under the full ambient declaration set. It also checks
official timer globals while an unrelated SDK module is missing. Run it explicitly
on a machine with that SDK:

```sh
ARKTS_REAL_SDK_PATH=/absolute/path/to/openharmony pnpm test:e2e:real-sdk
```

Maintainers pin the semantic-backend revision and SDK declaration identity with:

```sh
node scripts/semantic/lock-toolchain.mjs \
  --sdk /absolute/path/to/openharmony \
  --api-level 24 \
  --repo https://github.com/openharmony/third_party_typescript.git
```

The first run resolves upstream `HEAD` once; later runs reuse the exact revision
already stored in `docs/toolchains/arkts-toolchain.lock.json`. Pass
`--revision <40-character-sha>` to select a reviewed commit explicitly.

This certifies those workflows, not the complete ArkTS dialect or official
compiler. The current language backend consumes a TypeScript-compatible `.ets`
subset; version metadata by itself is never treated as compatibility evidence.

The server defaults to product `default`; it does not infer the IDE's active
Build Target. When multiple targets match, pass an explicit LSP
`initializationOptions` value, using module names from the project profile:

```json
{"project":{"product":"default","targets":{"entry":"tablet"}}}
```

Runtime changes use standard `workspace/didChangeConfiguration` with
`settings.arkts.project` in the same shape. Empty `{}` restores service defaults.
Configuration changes refresh open-document diagnostics while keeping unsaved
source authoritative. Unknown or ambiguous selection reports
`arkts.project.configuration` instead of pretending that resource results are
complete. Projects without a build profile retain legacy single-root behavior.

See the [execution checklist](docs/plans/2026-09-07-large-project-reuse-execution-plan.md)
and [tested configuration contract](docs/tdd/p1-module-target-resource-workflows.md)
for evidence and boundaries, including external module roots, resource merging
and ArkTS/compiler conformance beyond the named API 24 workflows that remains
uncertified.

## Logs and cache

Print the active platform log path without starting LSP:

```sh
arkts-language-server --print-log-path
```

On macOS the defaults are:

- log: `~/Library/Logs/arkts-language-server/server.log`
- index: `~/Library/Caches/arkts-language-server/index`

`ARKTS_LSP_LOG_DIR` and `ARKTS_INDEX_CACHE_DIR` override those directories.
On Windows the index now prefers `D:\arkts-language-server\index`. If D is
missing or unwritable, LSP warns and uses the previous `%LOCALAPPDATA%` cache.
An explicitly configured directory never silently falls back. Set
`lsp.arkts-language-server.binary.env.ARKTS_INDEX_CACHE_DIR` in Zed (using nested
JSON objects), then restart the language server. See [index storage configuration](docs/configuration/index-storage.md)
for examples, workspace isolation, failure behavior and read-only cache administration.
Logs are NDJSON, rotate at 5 MiB, never use stdout, and include lifecycle,
request timing, and aggregate catalog terminal counters. Each
`request.completed` event includes `rssBytes` (whole Node process, including
workers) and `heapUsedBytes` (main-thread V8 heap) at completion; neither is a
peak-memory measurement.

Index-cache maintenance is separate from installed server/Worker releases. A
workspace keeps its existing cache key across server updates. After an index
opens successfully, a separate low-priority process performs bounded maintenance;
it protects active connections across windows and stops when the server closes.
The default policies retain registered caches for 30 idle days and require two
unchanged observations at least 24 hours apart for abandoned local temporary
projects. These periods are retention policies, not query deadlines.

Inspect the cache without starting LSP or changing the inspected directory:

```sh
arkts-language-server --index-cache preview --include-legacy --limit 20000
```

From a built checkout, use `node dist/server.cjs --index-cache ...` instead of
the installed command.

The JSON report lists each workspace, logical file bytes, protection/defer
reasons, any continuation cursor, and cleanup issues. `--cache-dir DIRECTORY`
selects another cache root. Preview does not authorize deletion. To explicitly
enroll abandoned legacy temporary caches and begin their observation period:

```sh
arkts-language-server --index-cache clean --include-legacy --limit 20000
```

The first clean records observations; a later clean or automatic pass may reclaim
the same unchanged, still-missing temporary cache after its grace period. Existing
legacy caches are otherwise protected by default. Ordinary legacy projects with
unknown last-use time are protected. Opening a legacy cache with the new server
records its current use and enrolls it without discarding or rebuilding it for GC.
Offline/inaccessible roots, unsupported
paths or file identities, unknown layouts, and occupied databases remain protected
or deferred. DB/WAL/SHM are retired as one workspace group; active WAL is never
deleted separately. Source files and installed releases are outside this command.

Automatic maintenance can be disabled with `ARKTS_INDEX_CACHE_GC=off` (default:
`auto`). Optional nonnegative integer settings are:

| Variable | Default | Meaning |
| --- | --- | --- |
| `ARKTS_INDEX_CACHE_GC_INTERVAL_MS` | `3600000` | Minimum interval after a complete scan cycle |
| `ARKTS_INDEX_CACHE_GC_LIMIT` | `128` | Entries per background pass, from 1 through 4096 |
| `ARKTS_INDEX_CACHE_GC_IDLE_MS` | `2592000000` | Idle retention for registered caches |
| `ARKTS_INDEX_CACHE_GC_ORPHAN_GRACE_MS` | `86400000` | Minimum missing-project observation period |
| `ARKTS_INDEX_CACHE_GC_MAX_BYTES` | unset | Optional logical-byte LRU budget for idle eligible caches |
| `ARKTS_INDEX_CACHE_GC_IDENTITY_COPY_BYTES` | `16777216` | Maximum private DB/WAL copy for WAL-only identity inspection |

Equivalent CLI options include `--idle-ms`, `--orphan-grace-ms`, `--max-bytes`,
`--identity-copy-max-bytes`, `--limit`, and `--after-key`. Global capacity eviction
requires a complete inventory: a partial/paginated scan reports `budgetUnmet`
instead of guessing which protected data to delete. Increase the explicit CLI
scan limit to inventory the full cache. No default hard disk quota is imposed.
The byte budget covers inventoried workspace files; management records, private
inspection scratch and deferred trash are outside it. Trash retry results are reported separately.
Cleanup failures are reported and retried; clearing a cache does not accelerate
the known slow full-index replacement in the 30K project. See
[ADR 0028](docs/adr/0028-index-cache-lifecycle.md) and the
[validation report](docs/reports/2026-10-29-index-cache-lifecycle.md).

References default to `indexed-batched` with conservative `closure` dependencies
and the full SDK. Set `ARKTS_REFERENCES_STRATEGY=legacy` to use the original
full-Program path; `ARKTS_REFERENCES_DEPENDENCY_PROFILE=identity` remains an
experimental opt-in.

There is **no default product RSS budget**. Leaving `ARKTS_MEMORY_BUDGET_MB`
unset preserves valid warm Programs and complete results without RSS-triggered
trimming, eviction, admission errors or pressure Worker recycling. RSS/heap
observations, normal owner/session cleanup and bounded fault recovery remain.
This does not disable V8's heap limits or the operating system's OOM handling,
and does not promise that any project size fits in available memory.

To opt into the existing pressure policy, set a positive MiB budget, for example
`ARKTS_MEMORY_BUDGET_MB=4096`. Despite its name, the unit is MiB: 4096 means
4 GiB. Pressure uses the whole Node process RSS once, including its Worker
threads; it excludes the separate native index process and is not a hard cap.
Explicit budgets retain L1/L2/L3 hysteresis, active-lease protection and the
first-initialization exemption. Empty values, zero, negative/nonfinite values,
`off` and values that cannot represent a safe positive byte count are rejected.
Remove the variable to disable a configured budget; configuration is read when
a new language-service session starts, not changed in an already running one.
Disk cache retention and the test driver's RSS stop condition are separate.
See [ADR 0029](docs/adr/0029-opt-in-rss-memory-budget.md) and its
[validation report](docs/reports/2026-10-29-default-unbudgeted-memory.md).

The selected resident optimization switches remain enabled by default: budget-aware
retention, complete resident references, same-content promotion, pressure
admission, cost-aware eviction, and transient diagnosis under L3. These six
options do not require benchmark controls. Reuse still requires an unchanged
Program and complete scope; stale inputs, missing coverage or explicitly
configured pressure retain complete fallback or an explicit resource error.
The pressure switches produce no automatic RSS action without a budget. Pressure-triggered Worker
recycling, old session reuse, scope narrowing, GC and tracing remain off.
Set `ARKTS_REFERENCES_RESIDENT_FAST_PATH=0` to disable resident reference reuse;
the [default policy and full rollback](docs/adr/0015-default-resident-optimization-policy.md)
list all six settings. This is a maintainer decision, not a completed L08
gate; the [comparison](docs/reports/2026-10-11-resident-effective-combo-comparison.md)
retains slower edit and warmup results.

Interactive latency has a [500ms experience target](docs/benchmarks/interactive-latency-assessment.md).
Occasional slower responses alone do not fail functionality or block delivery;
assess typical operations, latency distributions, frequency and persistence.
Persistent severe delays, timeouts and unavailable features remain recorded issues.

Worker failure recovery is enabled by default. The parent supervises stalled
requests and mutations, waits for the old Worker to exit, then restores current
configuration and unsaved documents into one replacement. It permits at most
three recoveries per 180 seconds and three automatic recoveries until a changed
input generation completes a successful semantic operation. Successful queries
on unchanged input cannot replenish this budget. A failed replacement stops the recovery cycle.
After the circuit stops, correcting a document, a concrete workspace file or
configuration permits one foreground retry within the same frequency budget;
status polling and identical settings do not reset it. No client restart is
required for that retry. See [ADR 0020](docs/adr/0020-failed-semantic-build-recovery.md)
for the lifecycle and remaining isolation limits.

Default liveness deadlines are 30 seconds for ordinary semantic requests,
120 seconds for global reference/rename/incoming-call requests, 1800 seconds for
actual preparation execution, 180 seconds as the separate posted-but-not-executing
queue baseline, 10 seconds for mutations,
and a one-second cancellation grace period. Optional positive integer
millisecond overrides are `ARKTS_SEMANTIC_REQUEST_TIMEOUT_MS`,
`ARKTS_SEMANTIC_GLOBAL_TIMEOUT_MS`, `ARKTS_SEMANTIC_PREPARE_TIMEOUT_MS`,
`ARKTS_SEMANTIC_MUTATION_TIMEOUT_MS`, and `ARKTS_SEMANTIC_CANCEL_GRACE_MS`.
These bound liveness failures; they are not performance targets.
Callers can cancel while waiting for shared preparation or recovery without
cancelling that shared operation for other requests.
Actual project `semanticReadiness` with `prepare: true` and internal opened-group
`prepareDocument` execution receive the preparation budget; read-only readiness retains its previous 180-second execution budget. Increasing
`ARKTS_SEMANTIC_PREPARE_TIMEOUT_MS` does not extend posted queue waits, the
180-second recovery frequency window, recovery counts, or the editor's own timeout.
First-failed or replaced Worker domains prepare through the shared project owner
before the next foreground query; a completed SDK-partial attempt does not require
global READY for locally proven operations. See [ADR 0062](docs/adr/0062-cold-worker-preparation-admission-and-deadlines.md).

Opened documents can prepare their stable semantic group after project preparation.
Foreground definition/completion readers share that work; cancelling one reader does
not cancel preparation owned by the open document. This can move cold compiler work
before a click, but immediate open-to-answer time still includes it. SDK-partial group
preparation does not grant global READY or complete reference/rename qualification.
See [ADR 0065](docs/adr/0065-first-group-derivation-and-demand-preparation.md).

### Query input consistency

`ARKTS_QUERY_INPUT_CONSISTENCY=snapshot` is the default. Interactive queries use
the server's committed document, membership and resolver input versions, and
reuse the derived semantic model while those versions remain current. Delivered
edits and file/configuration changes invalidate the relevant input state; old
requests cannot publish against a replacement generation. Actual source reads,
path boundaries and cancellation remain guarded.

This does not promise that an external disk edit with no delivered event is
discovered by the very next query. Delivered uncertain-input events trigger reconciliation;
`arkts/semanticReadiness` with `{ "rootUri": "file:///your/project", "prepare": true }`
performs explicit strict reconciliation. Initial preparation also remains strict.
Watch-registration failure is logged, but automatic reconciliation after a failed
registration and periodic background reconciliation are not implemented. If the
client cannot deliver file events, use explicit preparation or `strict-disk`.
For auditing or compatibility with the previous per-query physical checks, set
`ARKTS_QUERY_INPUT_CONSISTENCY=strict-disk` in the server environment (in Zed,
`lsp.arkts-language-server.binary.env`). Other values are rejected. See
[ADR0064](docs/adr/0064-committed-input-query-consistency.md) for the contract and
validation status; snapshot mode does not grant incomplete indexes full-result eligibility.

`ARKTS_REFERENCES_CONSTRUCTOR_SCOPE=1` is also default-off. After an exact
constructor search, it may omit proven-safe pending disk roots: exactly empty
external modules or closed export-const modules with scalar literal values.
Both owners read current text under the original token, and publication
rechecks consumed exclusions. Original membership/dependencies, unknown sources
and all open overlays retain complete verification. This is not general
constructor narrowing or a demonstrated Settings speedup; see the
[R-07 evidence](docs/tdd/references-constructor-literal-roots.md).

## Verify

Fast deterministic Node gate:

```sh
pnpm install --frozen-lockfile
pnpm check:fast
```

The canonical release gate runs the Node gate, Rust format/lint/tests, the
explicit 455-file catalog test, both release builds, every Zed query check,
and the serialized install/runtime acceptances. It needs the pinned
`netease-kit/nim-uikit-harmony` checkout at commit
`585feb45114a128a0d2a23947c83faf338e758f7`:

```sh
ARKTS_INDEX_REAL_FIXTURE=/path/to/nim-uikit-harmony \
ARKTS_LARGE_FIXTURE=/path/to/nim-uikit-harmony \
pnpm check:release
```

CI checks out that revision explicitly and invokes this same command. Its
acceptance requires a `ready`
455/455 catalog, zero rejected files, deterministic class/method locations, a
warm first query under 400 ms, and repeated-query P95 under 100 ms.

## Architecture

```text
Zed dev extension
  -> arkts-language-server --stdio
     -> LSP lifecycle + request freshness
     -> ArkTS semantic engine (open-document authority)
     -> workspace-symbol coordinator
        -> protocol-v1 Rust sidecar
           -> streamed discovery + parser + SQLite/WAL generations
```

See [docs/architecture.md](docs/architecture.md) for module contracts and
[docs/zed-local-beta-smoke.md](docs/zed-local-beta-smoke.md) for the isolated
real-Zed acceptance record.

## Local Beta boundaries

- Local workspaces only; SSH/remote delivery is intentionally out of scope.
- Named references across the selected Stage-project subset have P2.1 focused
  coverage; P2.1b's unified and canonical release gates pass and PR #5 is merged.
  Rename and code actions are advertised only when the client declares the
  required safe-edit capabilities, and the complete P2.2 cross-module rename
  workflow is not yet certified.
- There is no automatic binary updater; rerun the installer for a new local
  build.
- The copied semantic core's upstream source is currently marked
  `UNLICENSED`. This GitHub repository is publicly visible, but public access
  does not grant redistribution rights; do not redistribute source or artifacts
  until the rights holder makes an explicit licensing decision.

See [PROVENANCE.md](PROVENANCE.md) for exact copied-code provenance and
third-party notices.
