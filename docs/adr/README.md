# References / semantic architecture decisions

These records separate accepted production invariants, user-confirmed requirements,
and experimental latency work. The [budgeted resident-session plan](../plans/2026-10-06-budgeted-resident-semantic-plan.md)
is the **active** L01–L08 implementation sequence. The preceding
[semantic-ready S-series plan](../plans/2026-09-29-semantic-ready-execution-plan.md)
and [references latency plan](../plans/2026-09-20-references-latency-execution-plan.md)
retain implementation and failed-gate history. Acceptance for experimental
implementation is not production graduation or a passed product benchmark.
2026-10-08 progression update: final product validation is at L08. Final memory,
latency, overall readiness, long-soak, scale and portability targets do not block
L01–L07 implementation; each slice retains public correctness and execution
protection checks. Earlier L01/L02 resource-admission verdicts are historical.

| ADR | Status | Decision |
| --- | --- | --- |
| [0001](0001-reference-search-default.md) | Accepted, release-gated | Indexed batching with closure remains the default |
| [0002](0002-hot-semantic-context-lifecycle.md) | Retention/R-09 implemented default-off; hysteresis implemented; graduation open | Budget-aware retention and resident admission remain opt-in |
| [0003](0003-reference-verifier-worker-lifecycle.md) | Accepted; Worker lifetime superseded by 0016 | Keep serial per-job project verifiers; retain current SDK syntax in one Worker |
| [0004](0004-reference-result-cache-validity.md) | Accepted and implemented | Cache only complete compiler-verified results |
| [0005](0005-index-proof-trust-boundary.md) | Accepted | Index plans; compiler proves |
| [0006](0006-semantic-request-scheduling.md) | Accepted and implemented for references | Separate interactive and global work without weakening freshness |
| [0007](0007-semantic-readiness-and-500ms-slo.md) | Requirement-confirmed; updated2026-10-28 by explicit user instruction | 500ms experience target; evaluate typical use, distribution, frequency and persistence; occasional exceedance alone does not fail functionality or block delivery |
| [0008](0008-compiler-derived-semantic-facts.md) | Research paused after S02 FAIL | Retain v1–v6 evidence; no v7 without a new decision |
| [0009](0009-semantic-generation-and-publication.md) | Proposed; S03 BLOCKED | Facts publication still requires a proven producer |
| [0010](0010-incremental-invalidation-and-overlays.md) | Proposed; scoped S07 gate | Conservative incremental invalidation with authoritative overlays |
| [0011](0011-budgeted-preparation-and-session-reuse.md) | Proposed memory policy; S05 candidate REJECTED | Budget, pressure and eviction; LS lifecycle is owned by 0014 |
| [0012](0012-query-routing-and-fallback.md) | Proposed; L04–L07 stages verified, final promotion at L08 | Reuse existing routing with complete fallback; experiments default-off |
| [0013](0013-evidence-and-release-gates.md) | Proposed; acceptance work remains | Separate evidence tiers and retain all original release gates |
| [0014](0014-budgeted-long-lived-semantic-session.md) | Accepted for experiment; production NOT graduated | L01–L08 budgeted long-lived official LS, with existing exact fallback |
| [0015](0015-default-resident-optimization-policy.md) | Accepted by explicit maintainer decision; L08 gates open | Six optimizations default ON with rollback; merge via PR after full regression |
| [0016](0016-reference-verifier-sdk-cache.md) | Accepted and implemented; full fast 1,869/1,869 PASS | One serial verifier Worker retains current SDK ASTs; each job disposes project LS/Program |
| [0017](0017-reference-shared-inputs-and-search.md) | Accepted and implemented; full fast 1,872/1,872 PASS; 500ms FAIL | Reuse standard-library syntax, witnessed SDK lookups and classified complete reference searches |
| [0018](0018-semantic-groups-and-initial-preparation.md) | Accepted; default RSS budget superseded by 0029 | Explicit runtime pressure; initial preparation exempt; shared SDK initialization, stable semantic groups and delayed release |
| [0019](0019-stable-programs-and-request-inputs.md) | Accepted; default RSS policy superseded by 0029; comparisons historical | Retained Programs, scoped coverage, shared request inputs and 1024-root fallback soft target |
| [0020](0020-failed-semantic-build-recovery.md) | Implemented in working tree; fast 1,969/1,969 and Windows recovery 15/15 PASS; synchronous-hang protection OPEN; not merged | Owner-scoped Registry cleanup, same-version failed-build recovery and bounded fatal Worker recovery |
| [0021](0021-sdk-input-quality-and-service-availability.md) | Implemented in working tree; fast 2,028/2,028, Windows SDK 10/10, actual SDK 11/11 PASS; not merged | Separate partial SDK inputs from service failure; selected-SDK runtime globals and component metadata |
| [0022](0022-completion-resolution-lifecycle.md) | Implemented; fast 2,035/2,035 and targeted Windows UI PASS (243 details); latency/teardown open, not merged | Separate issued completion items from expiring semantic contexts; benign late resolve with edit and forgery guards |
| [0023](0023-completion-cancellation-and-synchronization.md) | Implemented; fast 2,039/2,039, Windows 50/50 and targeted UI correctness PASS; latency open, not merged | Complete in-place Program synchronization despite caller cancellation; bounded completion priority before global barriers |
| [0024](0024-partial-initialization-and-progressing-synchronization.md) | Implemented in working tree; final fast 2,050/2,050 PASS; scale/500ms/UI limits recorded; not merged | Isolate partial initialization from interactive roots, reuse witnessed relative candidates, observe synchronous activity without extending absolute deadlines |
| [0025](0025-namespace-proof-domain-recovery.md) | **Proposed; authorized candidate11 implemented; fast2,085/2,085 and7204.609s protocol soak verified; not independently approved/merged** | Retire resolver proofs and dependent consumers together, including admitted source authority; M001/M004/M005 |
| [0026](0026-cancellation-grace-terminal-handoff.md) | **Proposed; controlled regression and7204.609s protocol soak verified; original natural timing window open** | Keep the accepted cancellation grace reference monotonic through terminal delivery; SOAK-30K-M002 |
| [0027](0027-completion-details-diagnostic-priority.md) | **Proposed; scheduling defect verified; latency distribution tracked against500ms experience target** | Exhaustive foreground classification with bounded priority and diagnostic fairness; SOAK-30K-M003 |
| [0028](0028-index-cache-lifecycle.md) | **Proposed; implemented/validated under explicit authorization, not marked Accepted** | Isolated test caches, use leases, legacy preview and safe collection; full fast2092/2092, native Mac/Windows verified |
| [0029](0029-opt-in-rss-memory-budget.md) | **Proposed; implemented/validated under explicit authorization; fast2096/2096, Windows focused24 + lifetime2; not marked Accepted** | No default fixed RSS budget; explicit positive budget preserves pressure semantics; normal cleanup and fault recovery remain |
| [0030](0030-completion-scope-and-navigation-liveness.md) | **Proposed; candidate verified: fast2103/2103, Windows7/7; UI scope/limits recorded** | Separate partial completion scope from validity; finite navigation priority; reason-scoped compiler synchronization drain under unchanged absolute deadlines |
| [0031](0031-cancelled-read-compiler-synchronization.md) | **Accepted; merged PR105/f78952f; final release gate and fast2107/2107, Windows install, Mac/Windows Photos30K verified** | Cancel obsolete reads while letting an already-entered compiler synchronization finish under its original absolute deadline |
| [0032](0032-completion-item-identity-and-inferred-roots.md) | **Proposed; C4 final fast2136/2136 + Windows91 GREEN; original RED retained; real UI FAILED and external-SDK diagnosis RED0/1** | Independent request ownership, source/byte-bounded read admission, and same-input promotion without changing inferred roots |
| [0033](0033-client-navigation-ownership-and-ui-input-context.md) | **Proposed; observed Windows client navigation/input race, client fix not implemented** | Client navigation generations and input-context ownership; do not globally cancel valid server reads |
| [0034](0034-private-catalog-publication.md) | **Proposed; implementation authorized; tests NOT RUN** | Private bounded catalog builds, atomic publication, safe retirement and truthful storage progress |
| [0035](0035-unchanged-source-authority-transitions.md) | **Proposed; fast2152/2152 + matched Mac30K verified; historical ADRs preserved; extra existing recovery gap OPEN** | Separate document authority transitions and received revisions from unchanged compiler inputs; preserve original freshness and lifecycle fences |
| [0036](0036-compiler-source-namespace-recovery.md) | **Proposed; fast2160/2160 and final matched Mac30K/short mixed sessions verified; real UI blocked** | Recover qualified compiler source namespace proofs while retaining ordinary source delta admission, SDK/configuration rejection and the final input fence |
| [0037](0037-navigation-work-and-input-validation.md) | **Proposed; authorized candidate verified: fast2147/2147, matched Mac30K protocol; Windows/UI open** | Equivalent navigation consumers, witnessed capacity failures and synchronous preparation handed to the leased fresh final fence |
| [0038](0038-sdk-component-environment.md) | Accepted; SDK contracts and canonical release gates verified | Immutable selected SDK components, product constraints and compiler-native SDK export discovery with load-owned proof |
| [0039](0039-validation-directory-observations.md) | Rejected after matched experiments; evidence retained | Directory-content proof prototype gives about 10% and adds compatibility assumptions; original server validation retained |
| [0040](0040-client-context-request-backpressure.md) | Proposed; component/release and six 30K protocol rounds verified, deployment/UI pending | Lazily bound automatic context requests; preserve all answers, source/refresh ownership, foreground independence and terminal outcomes |
| [0041](0041-windows-index-storage-location.md) | Proposed; build/typecheck and targeted83/83 verified; Windows real machine pending | Prefer D-drive index storage on Windows with explicit configuration, visible fallback, workspace isolation and one session-owned root for index/GC |
| [0042](0042-bounded-catalog-streaming.md) | Proposed; authorized plan, implementation/verification pending | Bounded catalog parse/write ownership; force first, proven hash-first reuse next; preserve full private publication and no default RSS budget |
| [0043](0043-versioned-file-index-maintenance.md) | **Proposed; implementation and scoped validation executed; full acceptance incomplete** | Immutable per-file facts, staged publication-group manifests, atomic data qualification, compatible freshness receipts and safe version GC; R-13 |

2026-10-27 [三项根因与ADR审计](../reports/2026-10-27-30k-issues-root-causes-and-adrs.md#adr逐项映射与设计缺口)：
上表0020–0023的“not merged”及检查数是各切片当时的历史收据，不能作为当前版本判定。
其文件已经存在于父HEAD `17e923f`（最近相关提交 `8def69d`），工作树又含未提交修订；
0024仍在工作树，后续取消修复的fast为2052/2052，原2050收据不覆盖该修复。
当次仅诊断未重新执行全量fast，两个7200s耐久目标仍FAIL；这些原始历史不追认通过。
0025–0027是独立评审草案，不追认Accepted，不修改0020–0024的既有历史/预算/新鲜度合同。

2026-10-28[最终验证](../reports/2026-10-28-three-soak-defects-final-verification.md)：candidate11完整fast2085/2085，
新的7204.609s单会话协议混合完成，1Worker/0恢复，三项机制及M004/M005有公开回归；并非真实Zed UI/Windows验收。
37次完整范围不可用、1981份成功操作>500ms、SDK层11pass/2原180s控制取消、原生高内存及M002自然窗口限制仍在。
授权豁免仅本轮驱动Node2048MiB提前停止，产品/V8/其他保护不变；三份ADR依旧Proposed，不借实现收据伪造审批。

2026-10-28后续用户确认[时延体验口径](../benchmarks/interactive-latency-assessment.md)：500ms不是严格限制，
偶发超过不独立判功能失败或阻塞交付；无新增550ms/P95/比例替代硬线。上表旧切片“500ms FAIL”是原始历史收据，
不改测量也不据此自动阻塞当前交付；反复严重慢响应、超时、不可用及其他功能/资源限制继续记录。

Invariant for every decision: **global semantic scope remains complete while
compiler residency is bounded**. Reducing a compiler working set must never
silently reduce the legal reference scope.

## Relationships and adoption

ADR 0001–0006 retain their decisions and dated evidence. New records do not
supersede them by implication:

| Existing decision | Relation to semantic-ready proposals |
| --- | --- |
| 0001 default strategy | 0014/0012 may change only graduated capability routes through explicit supersession; current `indexed-batched + closure + full SDK` and per-job project disposal remain; 0016 owns verifier Worker retention |
| 0002 retention and R-09 | 0011 owns memory pressure; R-09 remains implemented default-off, and Settings L3 admission failed |
| 0003 transient verifier | 0016 explicitly supersedes per-batch physical Worker termination and SDK AST disposal; all other guards remain. |
| 0003 historical integration | 0014 L01–L03 do not change its default; L04–L07 retain exact fallback during default-off integration; final resource/latency acceptance is at L08 |
| 0004 complete-result cache | Keep bounded complete-answer cache/coalescing and conservative invalidation; paused S02 facts are not a substitute |
| 0005 compiler proof/index recovery | 0014 keeps official compiler authority; lexical candidates and candidate-ready generations remain insufficient for final semantics |
| 0006 references lanes | 0012 reuses lanes, cancellation and revision fences; extend only through a second real capability transcript; 0022 supersedes only the stale completion-resolve error mapping |

S02 v1–v6 non-equivalence blocks production facts/schema and S03 publication;
that research is paused, not silently converted to L01. S05's compatible-disk
candidate was REJECTED after its own 100-operation Settings gates. ADR 0014
authorizes a **different** falsifiable L01 mechanism while preserving those
decisions. Neither L01 implementation nor ADR adoption graduates 500 ms or the
original >3 GB, 50% memory and DevEco/PSS gates.

Scope and implementation boundaries are in the [product contract](../plans/semantic-ready/product-contract.md)
and [design contracts](../plans/semantic-ready/design-contracts.md); evidence is
governed by [semantic-ready acceptance](../benchmarks/semantic-ready-acceptance.md).
The [Ledger](../plans/references-feature-ledger.md) and [MoSCoW](../plans/references-moscow.md)
hold current feature status and priority. Stage IDs refer to the local execution
plan, not existing GitHub issue numbers.

## 2026-11-01 corrective review evidence

The [recursive IDE correctness review](../reports/2026-11-01-recursive-ide-review.md)
completed group 1's four local implementation/review rounds on `b57ad075`.
Integrated focused validation is 263/263 PASS across 34 complete files, not a
fresh full-suite pass; original full 2134/2222 FAIL remains, and fresh full CI
is pending on the authorized draft PR. Completion insertion,
call-hierarchy freshness, dependent diagnostics and UNC URI handling are being
checked against existing contracts. No new ADR or Accepted status is inferred;
all historical failures and approval states above remain unchanged. Current
latency interpretation follows ADR0007's 2026-10-28 revision and default RSS
policy follows ADR0029. The existing [Ledger](../plans/references-feature-ledger.md)
links the current per-feature status; focused and full verification remain distinct.

- [0044](0044-load-owned-input-proof-lifetime.md) — Proposed: complete load-owned evidence and owner lifecycle, explicitly revising0036 healthy-fact quota.

- [0045](0045-complete-membership-and-source-resource-budgets.md) — Proposed: Complete membership versus source resource budgets; repeated navigation remains OPEN.

- [0046](0046-bounded-worker-observation-delivery.md) — Proposed: Bounded Worker log delivery with lifecycle terminal drains.

## 2026-11-22 proposal

| ADR | Status | Scope |
|---|---|---|
| [0047](0047-query-qualified-reference-result-cache.md) | Proposed; lexical/workspace/index-qualified implementation validated, independent review pending | Per-query complete-reference receipts decouple result-cache admission from global READY; root invalidation and final disk authority retained |

- [0048](0048-source-digests-with-fresh-membership.md) — Proposed: original guarded source digests, fresh membership/leaf observations and independent final union; performance validation in progress.

## 2026-11-24 verifier ownership proposal

| ADR | Status | Scope |
|---|---|---|
| [0049](0049-verifier-job-context-and-lifetime.md) | **Proposed; implemented, local final check:fast 2807/2807, independent review and platform CI pending** | Per-job context and ticket ownership across reused verifier callbacks; explicit terminal/drain/reset/close; reuse existing supervision and recovery, no second manager |

## 2026-11-26 query-qualified retained references

| ADR | Status | Scope |
|---|---|---|
| [0050](0050-query-qualified-retained-references.md) | Proposed; local public TDD and Photos AST reuse verified; final02 gate regressions repaired in final03; final fast2816/2817, one initialization progress timeout, review pending | Consume compiler-proven lexical references in existing retained semantic groups; preserve full freshness fences and isolated complete fallback; no global READY promotion |

## 2026-11-26 scoped reference input migration

| ADR | Status | Scope |
|---|---|---|
| [0051](0051-source-bound-lexical-reference-inputs.md) | Proposed; implementation verified, final check:fast 2834/2834 zero skips; independent review pending | Fixed-compiler source-bound declaration profile with target/path before/final proof; old/global namespace contract preserved for unsupported queries |
| [0052](0052-source-bound-local-value-navigation.md) | Proposed; final59 targeted PASS, three30K sessions and Photos component verified; full gate/UI review pending | Compiler-proven local value definitions share the owned source domain; signature-sensitive and unsupported queries keep full input fences |
| [0053](0053-source-bound-parameter-and-private-module-navigation.md) | Proposed; linear hint73/73 targeted, serial576/576 and48 observed verified; final full gate ongoing, independent review pending | Source-bound parameter/private-module definitions with a linear/cancellable definition-only cost hint; augmentation/signature counterexamples retain complete fallback |
| [0054](0054-bounded-foreground-diagnostic-yield.md) | Proposed; linear-candidate public/lifetime and serial protocol verified; final full gate ongoing, independent review pending | Automatic diagnosis may yield once per input to foreground demand; protected retry, original compiler commit and recovery ownership remain |

- [0055：同步证明消费者迁移与原始事实条目快照](0055-explicit-final-scope-fact-consumption.md) — Proposed，开发/回归中，承接0037/0045，未审阅合并。

- [0056：依赖图原绑定所有者的唯一校验步骤](0056-unique-binding-validation-steps.md) — Proposed；纯拓扑步骤复用，独立final/权威围栏保留，正在验证。

- [0057：SDK投影基线的显式查询观察](0057-sdk-baseline-query-observations.md) — Proposed；仅交互消费者选择复用准备/查询观察，最终/重建准入维持raw，正在验证。

- [0058：后置原成员观察结清源码最终窗口](0058-later-member-source-observation-handoff.md) — Proposed、隔离实验；不重排、不提前发布，真实后置叶子和生产者成功缺一不可。

- [0059：补全输入准入与全局READY认证分离](0059-completion-input-admission-and-global-readiness.md) — Proposed；用户授权实现，原完整范围/最终核验保持，验证进行中，不追认Accepted。

- [0060：引用与补全共用原始输入身份投影](0060-shared-query-input-projections.md) — Proposed；用户授权实施，复用纯元数据并保留原阶段、owner与独立final，不恢复0058实验。

- [0061：完整SDK补全scope与完整READY owner隔离](0061-completion-operation-scope-and-readiness-owner.md) — Proposed；模块路由及必需根预热已实施，根完整READY保留；规模计时与失败分账已记录，最终验证中。

- [0062：冷Worker准备归属与独立执行期限](0062-cold-worker-preparation-admission-and-deadlines.md) — Proposed，用户授权实现；实际prepare默认1800秒为用户明确决定，普通业务30秒、posted队列180秒及恢复窗口/次数保持独立。

- [0063：原完整作用域消费闭合语法元数据证明](0063-owned-scope-metadata-validation.md) — Proposed，用户授权实现；原最终核验与磁盘权威不变，真实收益及完整候选验证中。

- [0065：首次组派生复用与按需求准备](0065-first-group-derivation-and-demand-preparation.md) — Proposed，用户授权P1/P2；保留SDK-partial能力、原取消/恢复与预算，首次成本/UI验收分列。
- [0066：辅助高亮准入与首次导航的初始化派生复用](0066-opportunistic-highlights-and-initial-influence.md) — Proposed，用户授权路线1/2；冷高亮null且无恢复权，在途合并；初始化生成纯影响选集，正确性与实际收益分列。
- [0064：默认交互的已提交输入一致性](0064-committed-input-query-consistency.md) — Proposed，用户明确授权实施；
  修订0019默认逐请求全盘物理复验，保留严格模式、初始化/重同步及路径安全，回归和规模验收进行中。

## 2026-11-30 integration candidate validation

ADR0053–0057及0059–0061对应当前集成候选已完成本地最终`pnpm check:fast`2933/2933，零skip/cancel/todo；1135输入、5产物、73资产前后未变。各ADR仍为Proposed，独立审阅/平台CI状态由实际PR记录，不追认Accepted。ADR0058仅保留未采纳实验的历史文档，本轮没有将该实验实现纳入产品。合成20K补全规模对照不代替Photos/API20、Windows/Zed UI或正式耐久验收；详情与全局资格长尾仍未关闭。见[最终验证](../reports/2026-11-30-completion-admission-and-rollback.md)。

- [0067：实际查询范围准备与逐模块资格](0067-query-scope-preparation-and-module-qualification.md) — Proposed、用户授权实施；补0062/0065实际目标与范围覆盖，分离根完整性和逐模块资格，保留0064输入及0066机会式高亮合同。

- [0068：导航空答案与非阻塞准备](0068-nonblocking-navigation-preparation.md) — Proposed、用户授权方案1；空定义不触发全项目构建，冷导航返回暂不可用并共享后台准备。方案2执行隔离留待审视。

- [0069：模块内语法恢复与全局绑定域分离](0069-module-local-recovery-and-global-binding-domain.md) — Proposed、缺陷修复；未完成的成员输入保持模块全局名字域，显式全局效果仍保守验证，避免 SDK 导入者范围膨胀。

- [0070：补全展示上限与候选扩展](0070-completion-presentation-bound-and-enrichment.md) — Proposed、缺陷修复；共用原256项上限，列表填满后停止额外批次并返回未完列表，具体前缀保持后续导出召回。
