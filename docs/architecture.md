# Architecture and ownership

[ADR0068](adr/0068-nonblocking-navigation-preparation.md) separates an actual empty definition
from navigation inputs that still need preparation. Empty compiler answers do not trigger an
original-workspace search. Cold definition/type-definition requests return unavailable/null while
the existing project/group/scope owner prepares; a later request binds current inputs and queries
again. Progress is observational and cannot replay an old navigation. The single semantic Worker
and serial compiler ownership remain: isolating cold builds from hot queries is deferred for review.
Implementation passed type checking, build, 136 focused public regressions and an actual API26/30K
protocol smoke test. Full check:fast, daily deployment and continuous Zed UI acceptance remain open;
see the [implementation evidence](reports/2026-12-13-nonblocking-navigation-implementation.md).

The user-authorized [committed-input decision](adr/0064-committed-input-query-consistency.md)
changes default synchronous interactive queries to read the Store's committed input version.
Membership, overlay and resolver versions invalidate derived scope state; publication still checks
the original input/owner/cancellation generation. Full physical validation is retained for explicit
preparation and `ARKTS_QUERY_INPUT_CONSISTENCY=strict-disk`. Actual source loads and result-source
boundaries remain guarded. Snapshot mode does not promise immediate discovery of unreported disk
changes: delivered events update inputs, uncertain roots resynchronize, and explicit preparation
performs a strict reconciliation. Watch-registration failure is logged but does not yet trigger
automatic reconciliation. Local automated validation passed; real Zed/Windows and endurance
acceptance remain open. See ADR0064 for the precise amendment of ADR0019 and the retained strict contracts.

[ADR0065](adr/0065-first-group-derivation-and-demand-preparation.md) adds first-group derived metadata
reuse and demand-owned opened-group preparation. SDK-partial project preparation is distinct from an
actual group Program/checker and from global READY. The existing project owner supervises the private
`prepareDocument` operation under the preparation budget; foreground waiters share it independently.
Both parent routing and Worker execution must admit an actual stable group. An inapplicable
warm-up cannot fall back to preparing a shared root or invalidate its complete reference proof.
Body edits retain the normal incremental query path and final proofs. Root configuration delivery and
Worker generation revoke the corresponding task; even pending continuations carry their original
generation. Parent routing hints enter the original configuration witness before reading a model and
never grant physical freshness. Immediate open-to-answer still includes cold work; UI acceptance is open.

[ADR0066](adr/0066-opportunistic-highlights-and-initial-influence.md) records the current proposed
implementation of opportunistic highlights/inlay hints: they use existing preparation only and
cannot initiate cold preparation or half-open recovery. Identical in-flight requests share the
existing coalescer with independent cancellation. Initialization derives stable influence metadata;
an actually validated unchanged graph can lend its derived state to the Store's committed input.
Immutable membership and guarded SDK snapshots share data, not semantic authority or READY.
Strict-disk/verifier contracts remain; performance and real UI acceptance are recorded separately.

[ADR0067](adr/0067-query-scope-preparation-and-module-qualification.md) separates project preparation settlement
from actual query target/scope coverage. Passive admission reads the owner's observed Program/Host metadata;
it does not synchronize the compiler to discover whether a scope is cold. Internal scope demand settles the
business command and joins the existing project's bounded preparation owner before a single successor query.
Original/current-document scope preparation (`prepareScope`, with a closed selector) and strict group preparation (`prepareDocument`) remain distinct;
neither grants global READY or complete references. Per-unit dependency qualification preserves healthy modules,
failed configuration candidates and unresolved edges. Namespace discovery retains failed-module source candidates;
unknown shared global effects require an explicit refusal rather than an empty answer. Configuration delivery,
input witnesses and Worker generations still revoke stale routing/preparation. This is an authorized Proposed
implementation; final validation and real editor coverage are recorded separately.

The 2026-10-29 [opt-in RSS budget decision](adr/0029-opt-in-rss-memory-budget.md)
removes the default fixed RSS budget and its automatic pressure actions in the current candidate.
An explicit positive `ARKTS_MEMORY_BUDGET_MB` retains pressure protection and the first-initialization exemption.
Normal ownership cleanup, bounded caches and fault recovery remain independent of this setting.
This supersedes the default 4GiB portion of the 2026-10-18
[initial preparation and semantic-group decision](adr/0018-semantic-groups-and-initial-preparation.md).
Shared SDK prewarming and stable retained groups are being implemented in TDD slices; migration and validation status remain in that ADR's evidence record.

The 2026-10-11 [maintainer default-policy decision](adr/0015-default-resident-optimization-policy.md)
enables six selected resident optimizations with explicit opt-out. Earlier
default-off stage statements below are historical; normal ownership, explicit budgets,
exact fallback and unfinished L08 gates are unchanged.

The 2026-10-18 [SDK cache decision](adr/0016-reference-verifier-sdk-cache.md)
retains current SDK syntax in one serial reference verifier Worker. Each job
still disposes its project LS before publication; full scope and freshness
guards remain required. [Implementation evidence](tdd/op00-reference-sdk-cache.md)
records public correctness, the original 403-file deadline and retained memory.

References and semantic latency decisions are indexed in
[the ADR collection](adr/README.md); stage ownership remains in
[the L01–L08 budgeted resident-session plan](plans/2026-10-06-budgeted-resident-semantic-plan.md).
The [research-reviewed OP-00–OP-06 follow-up](plans/2026-10-11-query-performance-follow-up-plan.md)
owns the remaining optimization slices and final validation inside L08, while
OP-04 carries the remaining L02 incremental contracts.
The [preceding semantic-ready S-series plan](plans/2026-09-29-semantic-ready-execution-plan.md)
and [references latency plan](plans/2026-09-20-references-latency-execution-plan.md)
retain implementation and failed-gate history. S02 compiler-derived facts
research is paused after FAIL and S03 remains BLOCKED. [ADR 0014](adr/0014-budgeted-long-lived-semantic-session.md)
records the original long-lived official-LS experiment; current selected
defaults are governed by ADR 0015. The [product contract](plans/semantic-ready/product-contract.md)
does not equate candidate-ready with semantic-ready.
Final product validation belongs to L08. L01–L07 continue through slice-level
functionality, public LSP regressions and execution protection; final memory,
latency, overall readiness and soak/portability targets guide later implementation
without blocking its sequence. The six selected defaults follow ADR 0015;
product graduation and release wait for L08.

The 2026-10-10 [L06 stage audit](reports/2026-10-10-resident-l06-completion-audit.md)
passes A–E: 19 public interactive cases, focused252, real62 and fresh whole1492,
with matching terminal input identities. Actual loaded compiler/resolver witnesses
protect current inputs; realpath/presence/content observations retain distinct
meaning and original bounds. Existing semantic owners, lanes and defaults remain;
L07 also completed its own contracts; final product gates remain at L08.

The current [L07 audit](reports/2026-10-10-resident-l07-completion-audit.md)
passes A–E:25 public edit/call cases, current real62 full payloads
and latest diagnostics equal, with actual lazy-promotion Program reuse and an
OFF rebuild counterfactual. Fresh frozen full check:fast1511/1511, root exit0,
and every terminal input identity match; L07 stage DONE. Normal budgets,
diagnostics, owners and default-off experiments remain; no product graduation.

The public process contract is `arkts-language-server --stdio`. Zed knows only
that contract; it does not depend on server internals.

## Invariants

- Contract positions are zero-based UTF-16. The extracted ArkLine core's
  one-based positions are confined to the semantic adapter and its source-position helper.
- An open `DocumentSnapshot` is authoritative over disk and persisted index
  content.
- Current-document semantic queries never wait for workspace indexing.
- stdout contains protocol frames only. Operational logs use stderr.
- An LSP capability is advertised only after its child-process transcript is
  GREEN.
- Workspace index state is one of `warming`, `ready`, or `degraded`; status is
  never rendered as a search result.

### Unopened source authority

The OP03a disk-source path admits the core definition, typeDefinition, hover,
signatureHelp, completion/resolve, references (both declaration policies),
implementation, prepareRename/rename and call-hierarchy preparation without a
preceding `didOpen`. The existing source authority resolves
canonical/physical workspace ownership and bounded current disk bytes inside the
request interval; freshness, cancellation and physical source identity are checked
again before publication. An actual open buffer remains authoritative. A
server-owned `DocumentSnapshot.source` discriminator and explicit bounded Worker
query payload carry disk text, not a synthetic open/close mutation, overlay-map
entry or input-revision advance. Client document version zero is an ordinary
open version, never a disk discriminator. Incoming/outgoing follow-ups use the
same explicit transport and retain complete source/result validation. Disk
completion handles retain one exact source SHA per bounded record, not source
text; one source hash per list is computed inside the response. Resolve rereads
the source and rejects changed bytes, even at the same size/mtime, or competing
open authority. Client-supplied item fields never replace the server-owned item.
Compiler preparation remains in the original
semantic owner with the original budgets; no second LS or retained batch owner.
Disk reference result-cache hits require the existing owner's current complete
READY generation/input proof, including the requested declaration policy. Storage
requires the same proof before and after the query; readonly status never prepares
an owner. No proof or a changed proof falls back to the original complete query,
not an empty result. Proof metadata counts toward the original128-entry/8MiB cache
bounds; no compiler objects cross the Worker boundary. The original open-buffer
cache path still avoids diagnostic quiescence without extra owner requests.
Identical overlapping disk references share the existing coalescer's bounded
operation, including source resolution. Each client retains its own cancellation
and freshness scope; the shared operation is not owned by the first client token.
A workspace mutation revokes every old participant, and physical source identity
is still checked before publication. Rename returns transactional edits with null
closed-file versions, preserves local-import aliases, and never writes the files.
Each additional direct capability requires its own complete public transcript;
basic core entry transcripts do not qualify every workload bucket or L08.
Evidence: [OP03a RED/GREEN and current related regression](tdd/op03a-completion-diagnostic-priority.md).

## Module boundaries

The standalone [index CLI and diagnostic contract](tools/index-cli.md) exposes existing
versioned native maintenance and read queries without starting the semantic compiler.
Its status/doctor observe a new CLI session; offline PID log summaries carry evidence
limits and never assert live Worker state. The same document defines the user-incident
to architecture-owner, public regression, real-project replay and installation feedback loop.

```text
src/lsp              LSP lifecycle, capability mapping, request freshness
src/contracts        editor-neutral snapshots and ports
src/project          workspace/project resolution
src/semantic         adapters around the extracted semantic core
src/core             extracted ArkLine implementation; no LSP imports
src/index            sidecar adapter, protocol validation, URI rebasing
src/composition      production dependency assembly and platform paths
crates/index-core    headless ArkTS symbol parser and in-memory ranking
crates/index-sqlite  private persistent schema, WAL and atomic generations
crates/index-sidecar protocol-v1 NDJSON process and streamed cataloging
editors/zed           thin local Zed adapter; stable CLI only
```

`src/server.ts` delegates production assembly to `src/composition`; tests may
inject the same editor-neutral ports. Semantic and index modules must not import
`vscode-languageserver`. Only the Rust persistence crate knows the SQLite
schema. The Zed extension must not import or encode server implementation
details beyond the stable executable name and `--stdio`.

## Runtime sequencing

The user-authorized [ADR0031 candidate](adr/0031-cancelled-read-compiler-synchronization.md)
separates cancellation of obsolete reads from an already-entered mutable compiler synchronization.
The parent still enforces the original absolute deadlines, terminal delivery and physical exit;
current input fences and the shared recovery budget remain authoritative.

The authorized [ADR0032 candidate](adr/0032-completion-item-identity-and-inferred-roots.md)
separates per-request ownership from document invalidation. Independent semantic reads,
call-hierarchy requests and workspace-symbol queries do not supersede one another.
Completion details share
work only for the same authenticated item, with bounded admission before the serial
Worker. Inferred semantic roots are owned independently of text-cache residency;
same-input promotion needs a returned Program, exact snapshot and current disk proof.

The authorized [ADR0037 navigation candidate](adr/0037-navigation-work-and-input-validation.md)
shares equivalent in-flight navigation with independent consumers. Synchronous preparation hands its original
input proofs to the existing leased query's fresh final validation; no validity survives between requests.
Only directory-witnessed capacity failures avoid repeated full-scope preparation. Namespace/configuration changes
revoke that proof; unavailable-source and enumeration failures still retry. Zed client intent remains ADR0033's boundary.

[ADR0035](adr/0035-unchanged-source-authority-transitions.md) keeps received document revisions separate from compiler
input clocks: a delivered same-byte resident input in a retained legal root can keep its snapshot and Program.
Close still revokes overlay authority, old requests and issued semantic handles. Unknown, removed or changed inputs,
configuration owners, physical boundaries and the per-request fresh publication fence retain their existing behavior.

[ADR0036](adr/0036-compiler-source-namespace-recovery.md) extends namespace recovery to the compiler's own
load-owned source probes. Only source-origin failures whose other facts and physical workspace/SDK boundaries
remain valid may retire the existing resolver generation. The failed request still rejects; a later command
rebuilds its dependent views and unleased LS through the existing lifecycle. SDK/selection-configuration proofs
retain their original admission rules; healthy edits and hot queries do not invoke this recovery path.

1. LSP `initialize` configures all workspace roots and advertises only tested
   capabilities.
2. `initialized` opens one sidecar session per root and starts cataloging in the
   background. Existing committed generations remain searchable.
3. Open buffers shadow persisted rows; close returns authority to the index.
4. Full catalogs build in private SQLite files with bounded commits and checkpoints;
   a small control database publishes the sealed generation atomically
   ([ADR0034 candidate](adr/0034-private-catalog-publication.md)). Queries pin one
   published connection, ordinary edits retain their incremental transaction, and
   leased old files retire after readers close. Storage stages and elapsed time
   reach the LSP progress stream; no percentage is advertised before publication.
   A timeout, malformed protocol, or
   child exit degrades only that session and preserves the last committed
   generation.
5. Shutdown rejects new work, cancels cataloging, disposes semantic state, and
   bounds child termination.

## Parallel ownership

| Track | Owned paths |
| --- | --- |
| LSP runtime | `src/lsp/**`, final `src/server.ts` assembly |
| ArkTS semantic | `src/semantic/**`, `src/core/types/**`, `src/core/virtual/**`, `src/core/sdk/**` |
| Persistent index | `crates/index-*/**`, `src/index/**` |
| Zed and delivery | `editors/zed/**`, `scripts/**`, CI and delivery docs |

Changes to `src/contracts/**`, root manifests, lockfiles, or shared fixtures are
owned by the integration branch and land before dependent track changes.
