# 重复跳转成本：历史 ADR 与当前实现审计

日期：2026-11-27。事项：既有 NAV-REPEAT-001，不重复建档。
审计 main `518d0c233b7286b56d5d90786e39b8ca3625e465`；本轮不改产品、不合并或部署。
承接[当前 main 复测](2026-11-27-main-project-query-recheck.md)和
[Photos 成本分段](2026-11-27-photos-definition-cost-breakdown.md)。

## 判断

历史确实修过同类开销，但解决的是不同层次，不能合并解释成“所有重复跳转已经规模无关”。
当前 Program/AST 保留及部分阶段内复用仍然有效；尚未完成的是其他查询域的输入资格迁移，
以及全项目路径的证明组合成本。没有发现最近 PR121 撤回这三份核心证明代码的证据。
这不证明所有路径从未回退，也不说明当前约 2 秒都是正确性所必需。

最终新鲜度是正确性目标；每次遍历整个项目及反复消费同一证明，是当前实现选择，不能混为一谈。
既不能直接删掉当前消费者依赖的原始证明，也不能以保留终检为由拒绝改变消费者及证明组合。
以“已有增量更新/输入复用”概括整体性能已解决是不准确的；原 ledger 的总目标一直 OPEN。

## 历史决定实际覆盖什么

| 历史决定 | 已解决/要求复用的层次 | 明确保留的边界 | 本轮证据 |
|---|---|---|---|
| [ADR0019](../adr/0019-stable-programs-and-request-inputs.md)，决定 2/5/7、10-21 实施约束 | 长期 LS/Program、合法 SourceFile、文本与路径事实的请求内复用 | 每个消费者完成等价迁移前保留旧完整控制路径；查询与最终观察分开 | Photos 重复 Program 构建 0，仍慢，故不能再以重新编译解释本例 |
| [ADR0037](../adr/0037-navigation-work-and-input-validation.md)，A/C、11-20 独立 lookup authority | 同时在途等价请求合并、准备事实交接、同阶段不可变绑定组合共享 | 不新增完成的 definition 结果缓存；不跨请求保存有效布尔值；保留独立 final union | 串行重复不是在途合并命中；图/绑定阶段内 memo 仍存在 |
| [ADR0045](../adr/0045-complete-membership-and-source-resource-budgets.md)，Reuse composition traversal | 同一同步查询的重复图组合不产生新事实，应复用；纯路径/角色派生数据复用 | final 不消费先前阶段 memo，子 owner 与原 scope 仍核验；不得因 memo 再添 aggregate final owner | 当前 `memoizeRequestInputComposition` 明确在 finalizing 时执行原验证 |
| [ADR0047](../adr/0047-query-qualified-reference-result-cache.md)，Snapshot/final validation、兼容关系 | 引用答案缓存资格与全局 READY 解耦 | 初版保留 full namespace；只涉及 references，不是 definition 答案缓存 | 引用缓存存在，不能因此称本轮重复 definition 命中结果缓存 |
| [ADR0048](../adr/0048-source-digests-with-fresh-membership.md)，Decision、Acceptance and limits | 未变关闭源的内容摘要、原始加载派生元数据复用，减少重读/重哈希 | 明确保留 all-member/config/SDK 观察与独立 final；明确 metadata 成本仍随 N 增长 | 内容复用不等于成员证明免检，当前大量 lstat 与其边界一致 |
| [ADR0051](../adr/0051-source-bound-lexical-reference-inputs.md)、[ADR0052](../adr/0052-source-bound-local-value-navigation.md) | 首次把严格函数体直接 let/const 的部分引用/跳转整个消费者链迁到单源输入域 | 参数、成员、顶层、导入、类型、未知语法等回原路径；call/tag 有实际外部签名反例 | 同 Photos 局部重复中位 4.74ms，而成员/参数/TAG 仍约 2.2–2.5 秒 |

ADR0019 的 Accepted 不等于所有实现/性能已验收，原文仍写 IN_PROGRESS。
0037、0048、0051、0052 的 Proposed/授权实施状态不追认为独立评审通过。
本次不修改旧决策历史，也不为未完成部分新增一套相互冲突的缓存决策。

## 当前代码与提交沿革

- `src/semantic/legacy-semantic-engine.ts:177`：define 先尝试源域，未取得资格走原 `runNavigationQuery`。
- `src/semantic/source-local-navigation.ts:63`：源 owner 的真实定义及输入前后核验；没有资格返回 undefined。
  当前 profile 的正向语法/声明限制见 ADR0052，不能仅因目标看似在同文件就扩大授权。
- `src/core/types/project-operation-scopes.ts:96`：项目范围证明捕获 graph.proof；current 同时核验
  membership、graph、overlay 与配置。Program 入口变小，并未自动缩小这份排除/完整性证明。
- `src/core/types/scope-dependency-graph.ts:180`：proof.current 仍进入 currentNodes；`:189` 的
  currentNodes 遍历节点并检查 sourceCurrent 与 binding.current。
- `src/project/request-input-validation.ts:127`：memo 以 owner/epoch/revision 在本观察阶段共享成功组合；
  `:130` 明确排除 finalizing；`:381–408` 在查询后重置观察并遍历已登记 final 输入。
- `src/project/request-input-validation.ts:103` 已有 final 阶段不可变配置事实比较复用。
  因而“最终阶段所有东西都完全没有缓存”也不准确；当前禁止的是通用组合有效性 memo。

本轮 `git log`、`git diff c869ade..HEAD -- <三文件>` 及 `git rev-parse <revision>:<path>` 对照：

| 文件 | c869ade 与当前 HEAD 相同的 Git blob |
|---|---|
| `src/project/request-input-validation.ts` | `3b05801db96f26b596ed50781a29659626104e4f` |
| `src/core/types/scope-dependency-graph.ts` | `6a04efdc9a9deaf6352ea884fe413ea0e7a1c668` |
| `src/core/types/scope-module-bindings.ts` | `76b505971ef29e892b4a968274ed6fa0cfdfcc86` |

沿革：`f42ab76`（10-31）交接准备输入，`efb2d3d`（11-17）阶段内组合复用，
`c869ade`（11-23）后续输入复用/覆盖；本轮 PR121 的 `8edf6e` 增加限定源域路线，
没有改动上述三个文件。可确认的是这些文件没有最近被撤回，不能据此断言整个历史无性能回退。

## 为何以前的回归未阻止当前慢路径

`tests/semantic/navigation-source-origin.test.mjs:115` 的真实公开 LSP 回归，检查共享 binding
在准备阶段每 owner 组合一次，同时明确要求 final.freshness === final.calls。
`:142` 后的 interleaved lookup 测试防止无关缓存插入导致相同组合反复失效。
`tests/membership-validation-union.test.mjs:258` 检查 memo 不增加另一个 final owner，
但原 child 和 parent 的终检继续存在。

这些是所选切片的正确性/计数回归，保护了历史优化，**没有证明所有消费者都摆脱全根成本**。
不能为追求绿色而直接反转旧终检断言；应先建立等价的新证明路径，再迁移对应的测试合同。
以前用“复用已完成”代替描述切片边界，会掩盖此缺口；后续必须分开报告 Program、派生数据、
物理观察、证明组合和最终结果缓存各自是否命中，以及实际请求域。

## 与当前耗时对应

详细数据、时间边界及插桩扰动限制见成本分段报告，本审计不重跑昂贵初始化。
普通 Photos TAG 重复样本 2442.87ms，定义回调 2.45ms；独立插桩样本 2034.44ms：
依赖/绑定证明 34.01%，成员与文件身份 28.51%，其余最终输入验证 31.07%。
这三类为独占时间分类，不能与包含它们的 scope/final 总区间再相加。
Program 实际 482 文件，而依赖图 30414 节点、注册验证项 79061，说明语义工作集与证明范围脱节。
本次是只读语义组件，不包含 LSP 队列、原生索引或真实 Zed UI；不能用其解释所有端到端长尾。

## 需要延续的修复边界

1. **沿用输入资格迁移，先解决常见查询的过宽消费者。** 对参数、成员、模块内变量分别建立实际
   编译器的正反例与完整项目 oracle；能够证明有限域才迁移 entry/owner/scope/publication。
   不能仅把旧 Program 已加载文件作为完整读集，负解析、ambient、新增未通知引用仍可能影响答案。
2. **全局路线拆清“事实观察”和“组合遍历”。** 保留本阶段最终原始观察；检查同一不可变子事实
   在同一 final 里是否由多个父证明重复消费，按原 owner/epoch/revision 与执行位置提出共享方案。
   不能直接开启通用 final memo：较晚 owner 可能改变输入，原始加载守卫与观察顺序必须有反例保护。
   79k 对象/35 万回调只是重复组合调查入口，尚未逐对象证明哪些可合并，不宣称全能删除。
3. **真正全局且依赖未通知外部变更的查询另行治理。** 现行合同要求发现无通知磁盘变化，
   没有可靠变更证明时不能只凭版本未变返回旧答案。要消除其全成员成本，须论证更窄依赖证明或
   新的变化发现保证；若改变正确性承诺，必须明确修订 ADR，而非在实现里暗中 watch-only。

验收须同时比较无关文件增长与实际依赖增长；分别记录首次、重复、编辑/撤销、外部无通知修改、
路径替换、取消/并发和关闭重开。保留精确结果 oracle、Program 构建数、实际依赖数、全根观察数及
阶段内重复组合数。500ms 仍只是体验目标，不把未知收益写成已测收益。
本轮只做审计和文档记录，没有新增回归执行，不改产品合同，也没有声称上述修复已完成。

## 2026-11-28用户复核：历史确实优化过，不能重新当成没有复用

用户指出“我记得优化过，ADR”。核对ADR0019决定2/5/7、0037决定A/C及11-19细化、
0045的Reuse composition traversal和M2-b/M3、0048后，结论是：历史复用已存在，
剩余性能问题不能再以“首次引入Program/AST/摘要缓存”作为方案，也不能靠新增ADR绕过旧约束。

- 0019：长期LS/Program与未变SourceFile复用；请求输入共享，发布前联合核验。
- 0037 A/C：相同在途需求合并、同步准备事实交接；不提供串行完成definition结果缓存。
- 0045：已注册不可变子输入的查询阶段图组合复用，公开反例实际Map遍历3→2；
  M2/M3已允许同final保留原始观察后的事实比较复用，及受证明消费者结清成员义务、
  省掉重复顶层callback。独立最终观察的要求不等于要求每个父对象重跑同样组合。
- 0048：已交付内容摘要和未变关闭文件的派生数据复用；明确仍有全成员身份观察成本。
- 0051/0052与当前未提交0053：逐消费者迁移到经过真实编译器证明的有限输入域；
  局部声明、限定值及本轮参数/私有模块绑定已有证据，普通成员/导入/类型仍回原项目证明链。

本次git hash-object再次核验：request-input-validation、scope-dependency-graph、
scope-module-bindings这三份文件在c869ade、当前HEAD518d0c2和实际工作树均逐blob相同，
详单`.bench/repeat-navigation-final05-20261127/adr-recheck-20261128.json`。
目前没有证据说PR121撤回这些复用；不能据三文件相同证明整个系统从未回退。

当前成员路线的实际缺口是：Program可已缩为482文件并热复用，但排除/完整性证明仍关联
全项目成员与大图，final仍逐消费者结清原证明。该未迁移状态与历史ADR明示边界一致，
然而不等于整体性能已经验收，亦不等于所有全量/重复组合都是正确性所必需。
79k对象中每类是否必要、是否可复用尚须逐owner/read-set/观察位置取证，
不能仅凭数量认定全部违约或全部可删。

后续应沿原决策完成消费者范围迁移及剩余组合去重，明确原始事实、当前观察与最终观察，
用完整结果和未通知变化/路径替换/较晚输入修改等反例保护；不新增第二套缓存/状态机，
不把“保留独立终检”解释成“只能接受每次全项目扫描”。本次只核对并补审计，无产品改动。
