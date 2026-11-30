# 补全范围优化：最终验证与引用尾延迟

日期：2026-11-29。均为Mac隔离child/stdin协议验证；不等同Photos真实SDK、Windows、Zed UI或耐久验收。
本记录承接[范围优化报告](2026-11-29-completion-scope-routing.md)、[ADR0061](../adr/0061-completion-operation-scope-and-readiness-owner.md)。
没有提交、推送、合并、部署或重启日常Zed。500ms为体验目标；没有更改产品预算、V8、超时或规模阈值。

## 身份与本轮范围

- 分支`fix/repeated-navigation-proof-domain-20261127`，父提交`518d0c233b7286b56d5d90786e39b8ca3625e465`。
- Node v20.19.5、pnpm 8.15.9、ohos-typescript 4.9.5-r10。
- 隔离合成SDK元数据API24；配置规模夹具为一个Harmony模块、Main→Unopened、一个未导入global，其余export{}。
- `.bench/completion-scope-routing-20261129/candidate-source-fence.json`冻结1131输入、5运行产物、73资产。
- 后继`candidate-typed-refusal.json`同数量；只调整`prepareRename`的失败返回顺序及三个Worker构建产物，
  server/native/标准库资产不变。精确SHA均在manifest，不把父HEAD当成整个脏工作树身份。
- 获授权删除的唯一历史缓存为`.bench/wui003-burst-20261102/replay-cache`，约6.09GiB；
  `approved-cache-cleanup.json`保留范围与结果，其他历史报告、日志、源码及日常缓存未删除。
- 所有新运行保留1GiB磁盘保护，无测试RSS硬停线；按PID采样，不重复相加Worker线程共享RSS。

## 本轮检查结果

1. source-fence此前相关95/95、测试整理后22/22通过，二者覆盖有交集，不相加成独立117项。
2. `final-check-fast-source-fence`13:33:40Z–14:26:41Z，在两条确定失败后主动停止，exit -15。
   冻结身份停止前仍未变，`final-check-fast-source-fence-interruption.json`说明原因；不属于完整通过。
3. 两条失败分别为：核心typed prepareRename提前抛错；大项目补全回归末尾引用请求ID9超过5s。
4. 修复prepareRename之后，类型检查、构建通过；`typed-refusal-fix-regression`成员资格及公开源码失败
   两整文件12/12通过，零skip/cancel/todo。
5. `typed-refusal-and-original-large-regression`原三整文件9/10通过；仍失败的唯一项为大项目末尾引用5s。
   原补全、详情、精确auto-import、无重复扫描/无关解析断言已完成，但整条用例不能记PASS。
6. `final-check-fast-typed-refusal`14:32:46Z–16:02:21Z完整结束，2925项：2923通过、2失败，零skip/cancel/todo。
   1131输入/5产物/73资产前后未变。失败为无变化overlay回滚破坏复用，以及typed source-unavailable
   在验证Worker被通用守卫改成异常。两项后继修复与重新验证见[11月30日记录](2026-11-30-completion-admission-and-rollback.md)。

原完整2922项/2911PASS/11FAIL等历史失败均保留；这不是本轮最终版本的检查结果。
复现命令均先使用上述Node路径；完整命令见各`.json`的command，禁止覆盖已有输出标签。

## prepareRename回退与修复

公开补全RED证明：必要源码读失败可得到缺成员的完整空列表，因此新增owner/Host版本绑定的已知失败守卫。
该守卫也被`prepareRename`调用，但此typed API原本约定返回`incomplete/source-unavailable`。
原顺序先`assertCurrentInputs()`抛错，导致`project-membership-language-service.test.mjs`失败。

该历史候选在`getRenameInfo`后先检查既有`projectMembershipFailure()`；有失败则返回原结构化拒绝，
没有失败才继续`assertCurrentInputs()`，再发布ready/unavailable。成功核验、路径身份与最终新鲜度均未删除。
原先方法入口也有同样的失败返回；这不是新增绕过有效结果核验的分支。
公开必要源码失败3项仍GREEN；正常成员、rename及不可读/越界路径的12项整文件对照GREEN。

上述顺序调整已被11月30日更完整的结果准入分层替代：恢复原新鲜度检查顺序，typed拒绝仍须新鲜；
成功结果另需源码完整性。以下性能数字仍只代表原冻结候选。

代码：`src/core/types/typescript-language-service.ts`的`prepareRename`与`assertCurrentInputs`。
此文件2799行仍为迁移债，较本片父文件净减少52行，不因本次改动宣称债已清。

## 全局引用独立补证

原大项目用例是unconfigured工作区，共20004源；末尾文档version35，内容为原Main后追加
`const pick = ExactNee`。查询Main第1行character25处`neverQueried`，includeDeclaration=true。
它不是已配置模块中局部补全耗时的对照，不能与下表配置夹具混合。

`unconfigured-reference-tail.test.mjs`保留原20s初始化、5s引用等待及精确断言。
包装器在5s失败后仅额外观察同一请求至多4s，仍抛原错误；不延长产品截止时间，不把晚到结果改标通过。
普通原三整文件同样失败，故额外探针不是唯一可观察触发条件。
诊断运行增加身份观察及1s自有进程采样，其绝对时间不混入普通三轮性能统计。

| 诊断运行 | 原5s等待 | 实际客户端终态ms | 结果 |
| --- | --- | ---: | --- |
| source-fence后继typed-refusal | FAIL | 6546.60 | 精确3处引用 |
| 冻结0060父产物 | FAIL | 6001.18 | 精确3处引用 |

两次单场不能估计中位/最大或证明回退/复杂度；候选仍有失败，父版失败不免除它。
同一原大项目用例此前普通全量约4536ms、定向约4827ms，本轮普通已越5s，波动原因尚未完成内部归因。

以下是候选一次运行按已观测时间点切开的**互不重叠墙钟区间**，不是纯CPU或全部阶段内部耗时：

| 起止边界 | ms | 客户端6546.6ms占比约 |
| --- | ---: | ---: |
| 请求开始→诊断等待完成 | 244 | 3.7% |
| 等待完成→查询前资格完成/cache miss | 1316 | 20.1% |
| cache miss→候选选择完成 | 796 | 12.2% |
| 候选完成→批次开始 | 553 | 8.4% |
| 批次开始→合并完成 | 973 | 14.9% |
| 合并完成→最终readiness入队 | 207 | 3.2% |
| 最终readiness入队→缓存资格完成 | 2372 | 36.2% |
| 缓存资格完成→server请求完成 | 1 | <0.1% |
| server完成→客户端观察终态 | 84 | 1.3% |

日志毫秒精度舍入与performance计时相差约0.6ms。前/后资格区间还包括RPC、主线程/Worker工作，
不能把它们全部命名成某个函数的CPU；未测的GC、读取、解析和内部核验细分不推测。
批次内部另有1017ms的session包含区间，与上表重叠，不能再相加。
实际候选2文件、单批、验证Program55总源/2项目源；membership仍20004。Program构建/读取次数未单独测。
`program-diagnostics`拒绝查询证明，最终`query-coverage-unproven`，没有结果缓存命中；原引用结果仍精确。

调用边界：`reference-query-entry`→`reference-cache-admission.readDiskAdmission`→Worker semanticReadiness
→`project-readiness`→`project-source-namespace`；候选及验证由`reference-query-router`派发；
合并后`publishReferenceResult`→`cacheAdmission.finalize`再次取得真实磁盘资格。
没有删除该独立最终fence，也没有为局部补全优化擅自改全局引用缓存合同。

原始证据均位于`.bench/completion-scope-routing-20261129/`：
`global-tail-current-r1/`、`global-tail-parent-r1/`各含actions、完整logs、transport、resources、runtime身份；
`global-tail-comparison.json`与`summarize-global-tail.py`校验晚到结果并生成上述区间；
`typed-refusal-and-original-large-regression.log`是没有额外诊断包装的原用例失败。

## 已实测补全收益及边界

下列是**source-fence冻结产物**的三轮普通串行旧/新对照（非上述诊断，后继typed-refusal未重做该三轮）；
后继仅调整失败返回顺序，不能把旧产物哈希写成新产物哈希。

| 项目源数 | 操作 | 父中位/最大ms | source-fence中位/最大ms |
| --- | --- | ---: | ---: |
| 2048 | 编辑后列表 | 398/402 | 180/196 |
| 2048 | 首详情 | 182/183 | 88/92 |
| 2048 | 重复详情 | 404/411 | 130/131 |
| 20004 | 编辑后列表 | 2352/2362 | 672/679 |
| 20004 | 首详情 | 987/995 | 515/516 |
| 20004 | 重复详情 | 3019/3127 | 997/1003 |

20K六场仍原20s初始化等待FAIL，完整READY中位22.7s后查询精确；这些是失败场次的后续诊断数据，
不是完整验收通过。2048六场PASS。实际Program独立观察为模块预热1项目源、补全3项目源，
全局READY覆盖20004源，未截断结果；不是AST解析或createProgram次数。
此次没有关闭20K初始化、全局引用资格成本与详情尾延迟、Photos/UI/Windows/耐久等剩余项。

同一普通三轮的按PID采样Node RSS峰值：2048父251–283/新249–252MiB；
20004父764–780/新625–645MiB。Native峰值20K父42–49/新49–51MiB。
两个独立峰值不能相加成同时进程树峰值；1s采样可能遗漏短峰，heap未测，不推断泄漏或长期稳定。
`fence-final-memory-summary.json`及`summarize-fence-memory.py`保留逐轮口径，未使用旧SDK-query的内存数冒充当前组。

2026-11-30最终候选admission-rollback：完整pnpm check:fast 2933/2933通过，零skip/cancel/todo，16:50:20Z–18:10:36Z，1135输入/5产物/73资产不变。公开修复、普通三轮2048/20004对照及未完成边界见[最终报告](2026-11-30-completion-admission-and-rollback.md)。前文各门禁与性能数字保留为各自冻结候选历史，不能混用身份；无提交、合并或部署。
