# 补全性能方案的 ADR 反审

日期：2026-11-28。仅设计审查，不修改产品、不部署、不合并、不新建第二套状态机或缓存框架。
父提交518d0c233b7286b56d5d90786e39b8ca3625e465，审查当前未提交M3.1候选；
[耗时证据](2026-11-28-completion-and-resolve-cost-breakdown.md)及其1121输入/4产品身份不变。
采用grill-with-docs的方法，优先通过实际代码/历史反例回答，不把应由工程核验的问题转给用户。

## 结论与对上一建议的纠正

**方向可保留，不能原样实施。** 上一答复的“绑定上下文、增量更新、前后台分离”过于抽象：
这些大部分已经存在；新工作必须是特定消费者的资格迁移及等价验证，而非重新引入架构。
实际缺口是查询后完整readiness刷新与输入准入职责耦合，以及未迁移范围的必要全成员成本。

四个修正：

1. 详情不是缺少item身份或输入版本。现有句柄、文档生命周期、resolver namespace、
   discovery预解析收据及Worker准入都在；普通详情尚未获得同样的复用资格。
   “新增一个版本号/handle”本身不会消除当前准备和核验。
2. 不能简单关闭certifyReadiness。readiness不仅做逐文件诊断和全局报告，还构造并准入
   当前Program输入proof，其校验会加入原独立final union。新路径须先承接这些义务。
3. ADR0047的query-qualified receipt只适用于其已证明的引用域，不自动授权补全缩小范围。
   補全列表的候选覆盖、详情的签名/文档/导入编辑与引用的搜索完整性是不同能力证明。
4. 不能承诺取消667ms最终核验或934ms合法增量构建。先保持原范围/最终围栏，分离重复的全局诊断；
   缩小证明范围是后续须有新生产者/反例的独立阶段。多项耗时不是可直接相加的预计收益。

## 历史决策映射

下表引用的是现存决定及范围；Proposed保持Proposed，验证或本次自审不构成Accepted。

| 既有ADR | 本次约束 | 审查结果 |
|---|---|---|
| [0007](../adr/0007-semantic-readiness-and-500ms-slo.md) | READY绑定能力、完整覆盖及当前输入；500ms为体验目标 | 查询成功不提升全局READY；不得编造新硬门槛 |
| [0019](../adr/0019-stable-programs-and-request-inputs.md) 决定5–9/实施约束 | 稳定Program、连续delta、消费者等价迁移前保留原READY/控制路由；未知/ambient/负解析保守处理 | 这些架构已存在；不能再次以“采用长期Program”冒充本轮修复 |
| [0022](../adr/0022-completion-resolution-lifecycle.md) Decision | 512个有界item记录；票据不是语义有效证明；正常过期返回原item，真实错误保留 | 不新增无界Program handle缓存；不能用通用回退掩盖依赖失败 |
| [0023](../adr/0023-completion-cancellation-and-synchronization.md)、[0031](../adr/0031-cancelled-read-compiler-synchronization.md) | 取消撤销发布资格，不破坏已进入的可变同步提交 | 不通过取消/重建Program或强抢占来压低补全等待 |
| [0027](../adr/0027-completion-details-diagnostic-priority.md)、[0054](../adr/0054-bounded-foreground-diagnostic-yield.md) | 列表/详情已是前台；有限让路、诊断公平、原屏障/监督预算 | 不能再加一层优先队列；后台无限重试/饥饿都不合法 |
| [0030](../adr/0030-completion-scope-and-navigation-liveness.md) 范围与有效性/2026-11-10澄清 | partial与当前范围有效性分开；列表/详情稳定根；不完整列表如实isIncomplete | 可以沿此职责分离，但不能把当前完整列表偷偷改成局部列表 |
| [0032](../adr/0032-completion-item-identity-and-inferred-roots.md) 同输入复用 | 按item独立请求、原root与Host输入一致、无变化promotion不推进Program | 现有修复不应重复设计；不把所有不同item当作latest-wins |
| [0036](../adr/0036-compiler-source-namespace-recovery.md)、[0037](../adr/0037-navigation-work-and-input-validation.md) C | 失效旧请求拒绝；同步准备交接给原租约内独立final | 不把输入证明放到返回后，不跨await保留同步phase |
| [0044](../adr/0044-load-owned-input-proof-lifetime.md)、[0045](../adr/0045-complete-membership-and-source-resource-budgets.md)、[0048](../adr/0048-source-digests-with-fresh-membership.md) | 原始加载、完整成员与强物理事实、未通知修改、独立final；摘要非有效bool | watcher/epoch、旧统计、当前文件版本均不足以免除原观察 |
| [0047](../adr/0047-query-qualified-reference-result-cache.md)、[0050](../adr/0050-query-qualified-retained-references.md) | 查询资格与全局READY分离，但按已实现域逐消费者迁移；保留原新鲜度 | 可借鉴证明结构，不能直接套引用receipt到补全；不恢复跨请求valid=true |
| [0053](../adr/0053-source-bound-parameter-and-private-module-navigation.md) 反例 | private/default类、barrel及增强可使同文件目标受外部影响 | “目标在当前文件”不证明补全/详情输入封闭 |
| [0055](../adr/0055-explicit-final-scope-fact-consumption.md)、[0056](../adr/0056-unique-binding-validation-steps.md)、[0057](../adr/0057-sdk-baseline-query-observations.md) | 纯派生数据可按原事实版本复用，同阶段观察可分享，独立final/raw准入保留 | 不重新发明已撤出的ScopeFactConsumption/DAG义务管理；须证明具体迁移缺口 |
| [0058](../adr/0058-later-member-source-observation-handoff.md) 本轮不纳入 | 后置观察实验Photos热约2.9%改善、首次未改善，状态/RSS代价存在 | 不以“少一次stat”重新推广该实验，不以回调下降代替端到端收益 |

## 实际代码审计

### 详情复用已有，但有明确资格

- `src/lsp/completion-resolution-store.ts:25`：现有bounded记录及authenticated item ticket；文档变更/关闭撤销record。
- `src/lsp/register-completion.ts:63`：回查server record；文档版本/record identity终检；原始item字段不从后续响应重建。
- `src/core/types/completion-resolution-inputs.ts:4`：recipe已有engineVersion、documentVersion、resolver namespace、entry identity及discovery roots。
  **engineVersion是固定编译器适配版本字符串，不是某次Program/Host generation。** 不能用其相等证明上下文未变。
- `src/semantic/prepared-completion-receipts.ts:14`只remember带preResolved的item；parent还要求root/config revision、
  同文档、namespace及安全编辑范围，并执行Worker authoritative admission；不是parent直接缓存答案即返回。
- `src/semantic/semantic-worker-proxy.ts:249`仅discovery profile下尝试该收据；disk来源不走parent快路。
- `src/semantic/prepared-completion-inputs.ts:8`刷新resolver代次；namespace更换/repair不能给旧recipe重新签资格。
- `src/core/types/typescript-language-service.ts:549–585`仅完整discovery候选且preResolve时预先算详情。
  本次普通result与workspace fallback的ExactNeedle未走该预解析分支；这不是既有快路意外关闭的证据。

因此不能把所有详情都改成预解析：列表最多256项，逐项预解析会把详情成本及编辑生成前移到每次按键，
并增加无用计算、取消延迟与payload。普通详情actual API仅23ms，本轮主要瓶颈也不在是否缓存这23ms。

### readiness同时做报告和输入资格

`type-engine.ts:211`将semantic work默认送入certification；`type-workspace-entry.ts:83–104`
先run，再certify、source/scope断言，最后由外层moduleResolution/input union结清。
`typescript-semantic-readiness.ts:123`发现当前proof不READY时，afterQuery进入prepareQuery；
`:159–271`构造Program、逐source诊断、manifest以及resident proof，调用admit两次。

`typescript-resident-reference-state.ts:208–255`的admit会检查签名、覆盖、overlay内容，
再把diskInputsCurrent登记到原请求验证范围。`assertCurrentInputs`（typescript-language-service.ts:275）
检查configuration/resolver、verifier SDK、SDK export；`assertCurrentWorkspaceSources`验证workspace所交付的源。
**静态审计不能据此认定它们自动覆盖readiness注册的全部Program磁盘输入。**
仅传certifyReadiness=false可能同时少掉应有proof，必须先建立失败对照；本审查未执行该产品改动。

## 反例与边界

| 试图采用的捷径 | 必须面对的反例 | 合理处理 |
|---|---|---|
| documentVersion相同就直接返回详情 | 未打开依赖改导出类型、配置/SDK改变；parent没有事件 | 保留当前输入及最终物理核验，不以版本相同认定有效 |
| item ticket/HMAC真实即可复用新编辑 | 票据只认证原列表字段，不能证明当前import目标/路径 | 继续原语义准入；过期只原item，不附新additionalTextEdits |
| 已经readiness partial，跳过全部认证 | partial SDK下仍可能有目标相关未知依赖或失效Program | 逐能力/范围证明，未知则原拒绝/完整回退；不把partial当放行许可 |
| 当前Program加载文件就是完整影响范围 | 原未读文件新增global/module augmentation，缺失路径新建改变解析 | 保留namespace/negative/directory/global影响证明，不能只用正读集 |
| 只改函数体就不影响其他源 | 导出函数推导返回类型、泛型/overload等语义传播 | 摘要变化及反向依赖按固定编译器能力处理，未知保守失效 |
| 只把完整certification挪到后台 | 旧READY仍被缓存/能力消费者使用；连续输入导致后台永不完成 | 报告必须绑定真实输入；旧资格失效，后台有独立终态/公平性，不伪造新READY |
| 列表换小scope、详情回大scope | 根/Host版本抖动、丢ambient/候选、import编辑与原列表不相容 | 列表/详情使用原签发scope，完整覆盖或明确incomplete，未知走原路线 |
| 取消阻挡前台的任何同步 | Registry/AST半提交、引用持有旧job取消cell | 沿0031提交/清算，0049逐job上下文、既有绝对截止与监督预算 |
| 多开Worker查询同一可变Program | checker/Host/lease不支持并发；内存与世代状态重复 | 保持现有owner和串行语义执行，不为23ms实际API新建服务 |
| 把final独立两轮变一次验证bool | 较晚替换、链接改指向、注册consumer不同/失败 | 0055–58已有边界及实验，不无证据合并观察 |

补全不是完整引用搜索，但也不天然是单源语义。0053的定义增强反例不是“已稳定复现补全漏项”的证据；
它足以否定泛化资格，补全仍须自己的实际固定编译器反例/等价对照。

## 收紧后的最小执行顺序

### A. 先证明查询输入资格与全局诊断可以分开

只迁移completion/resolve，原Program根、scope、member/namespace/config/SDK身份、加载守卫和独立final不变。
先刻画当前certification注册的义务与其他既有输入守卫分别保护什么，补一个真正依赖该义务的公开失败反例。
再由原Program owner签出查询输入准入，承接相同原始输入/final义务；将逐文件缺失依赖诊断、全局manifest/报告
与这份准入区分，不能让“缺少全局READY”自动变成查询错误，也不能令未知查询输入自动通过。

这是0047的设计思想在补全消费者上的新迁移，**不是0047实现本身已授权的通用快路**。
如不能在原结构中证明职责可分离，保留原路线，先补证；不直接关闭certification测试性能。
全局报告当前性、原初始化与既有readiness消费者必须单独回归；是否需后台主动刷新由现有准备owner承接，
不在此次审查中凭空增加一套后台服务。状态查询仍不应隐式准备Program。

### B. 详情在原owner中复用已准备上下文

先复用已有item/recipe/receipts，不普遍预解析全部候选，不保留额外Program/AST历史。
有效item仍允许选中项实际getDetails；本轮先省重复准备/全局认证，保留必要当前/final输入证明。
Program替换、owner退役、namespace变更、文档关闭重开即失去对应资格，后续走既有恢复/过期规则。
仅在计数证实原metadata/Host派生视图重复构造时，按原事实revision复用；不缓存磁盘有效bool。

### C. 独立论证缩小输入域及增量资格维护

不能用A/B通过宣称取消全成员成本。此阶段需要补全自己的全局影响/覆盖排除生产者，
覆盖ambient、barrel、SDK、负解析、新成员和未通知变化，并在选定profile下与完整编译器同输入对照。
无法闭合的workspace auto-import/全局候选维持完整范围。只有有证明的范围才减少核验，不把“无watch事件”作为排除。
原图/配置witness的纯派生数据可增量复用；不为此引入Salsa、第二套文档权威、通用proof DAG或新管理器。

### D. 单独处理调度残余与观测成本

复用0027/0054，测量活动诊断安全同步剩余时间与受保护重试；不解除公平/屏障、不要反复取消造成饥饿。
trace-only的Program统计与逐文件日志不混入默认验收；如优化trace自身，作为独立切片，不能冒充业务收益。
934mscreateProgram来自真实编辑，不能删除恢复preflight；后续仅针对被证明多余的版本访问或派生数据维护优化。

## 验证矩阵及停止条件

每个行为切片先最近公开接口RED，再最小GREEN；使用真实child/framed stdio。
先复用现有回归，不能用mock-only快路证明真实编译器输入有效：
`prepared-completion-receipts.test.mjs`、`lsp-completion-resolution.test.mjs`、
`semantic/completion-resolution-namespace.test.mjs`、`semantic/partial-completion-admission.test.mjs`、
`semantic/typescript-completion-resolve-cancellation.test.mjs`及原0031/0049/0054恢复/公平用例。

新增/扩展必须覆盖：

- first/hot/edit/undo、本地/member/import/注释列表、不同item及同item并发，原字段、签名、导入编辑和isIncomplete均正确。
- 未通知的依赖/SDK/配置变化、同尺寸恢复mtime的内容修改、路径/父目录/符号链接替换、负解析新建后恢复。
- 原未读文件新增ambient/增强/导出；声明摘要未变/变化分别观察真实失效范围，未知不错误排除。
- close/reopen同数字版本、namespace修复、同SDK重建、owner dispose、取消A后B复用、迟到回调和真实单终态。
- 取消在API返回后/映射中/final中，旧结果不得附新编辑；实际输入错误保持显式，不泛化成良性原item。
- 认证完成后再次编辑、报告未完成、partial SDK、全局READY消费者及完整引用缓存资格，不能出现假READY或永不恢复。

普通计时固定候选/SDK与根profile；无关文件数递增和有效闭包递增分别测，至少多轮串行，
记录初始化/首次/热/编辑后列表和详情、Program/解析/版本访问/认证/文件观察、队列、公平性与内存。
新增探针与普通运行分开；256个列表item不能变成256个预解析详情。完整fast按最终候选独立执行；
本次没有运行测试，既有M3全库失败及M3.1未重跑状态保持，不伪称全绿。

本次20,004源是扁平小文件协议夹具，不是Photos/Zed或完整30K复杂依赖；真实Mac/Windows UI、
SDK差异、连续输入/空闲恢复与单会话耐久仍需后验。只有函数计数减少、局部GREEN或约3%波动，不能通过性能验收。

## 决策/回滚边界

本报告不新建或批准ADR，不改历史状态。若进入实现，应记录“补全消费者输入资格与全局报告解耦”的
明确迁移决策，逐项关联0019/0030/0037/0044/0047；根/资格改变须写明替代范围，不能以通用最佳实践隐含覆盖。
A/B应各自可回退到原完整准入；C为后续独立资格，不绑定A/B交付；D沿现有调度owner，无第二套队列。
不改RSS/V8/截止/规模/正确性标准，不扩展无关缓存TODO，不自动发布或合并。

## 第二轮反审：仍须补齐的设计缺口

本轮继续只读调用链与审查，没有实施或运行产品对照；以下是代码约束和待证设计，不能计为修复完成。

### 1. “查询准入”不能只是原O(N)认证的重命名

第一轮A只规定职责拆分，尚未证明热路径工作量会减少。若新的准入仍逐源诊断、重建完整manifest、
准备一份重复resident proof，再保留所有旧final，功能可能正确但时延不会改善，还会增加状态。
每种原步骤必须列出原producer、原消费者、新执行位置、失效条件、最终义务、复用数据及实际次数，
不能只以新receipt存在作为验收。

现有无trace探针本地列表certification986.11ms，其中resident.observe240.51ms是输入证明的一部分。
957.16ms的readiness.prepare其余部分尚未逐项独占分账；不能把整段认证或其self时间称为可删诊断成本。
先补这份分账与职责表，再决定切片；不以插桩开关给产品偷偷提供“跳过认证”路线。

同一插桩样本即使将整段certification假定为0，列表预算仍约2098ms、详情约1114ms。
这是独立区间的预算算术，不是预测（实际调度/GC会变化）；足以否定“只把认证挪后台就解决全部慢”的承诺。

### 2. proof有共享消费者，拆报告须保持原owner及失效传播

`typescript-language-service.ts:178`的OfficialReadinessState回调调用
`residentReferencesState.adoptValidatedProof(proof)`。`typescript-resident-reference-state.ts:116`
先撤销旧observation，再按相同owner/sdkRoots/prepared owner及签名复制不可变元数据。
`residentReferences`与`residentDefinition`（typescript-language-service.ts:1330–1344）实际消费这份状态。

因此不能把新补全准入实现为另一个Program/第二份缓存管理器，也不能让后台报表清理随意撤销新查询的有效证明。
既有global readiness clear/prepare会调用onPreparedProof；取消或错误也可能清掉观察。
最小设计需要清楚规定：同一既有Program owner产生输入观察，哪些消费者借用；报告撤销与输入失效的区别；
后来的报告任务只能发布自己所观察的Program/input generation，不能覆盖新代或“复活”已失效证明。
具体提取边界尚未通过回归，不能以此静态审查宣称现有代码有串扰缺陷。

### 3. 刷新不只在certifyPreparedQuery一个入口

`interactive-workspace.ts:18–58`在查询前有catalog reconciliation及refreshInteractiveReadiness；
`type-engine.ts:445–452`通过刷新意图、成员状态、reset原因和resolver generation决定root刷新。
`type-workspace-entry.ts:37–79`的queryWorkspaceReadiness可在既有owner上prepare；
reference-anchor-preparation也消费同一root-refresh资格。

仅把查询后的certify改成轻量检查，可能把相同完整工作留在查询前；仅关refresh意图则可能让合法恢复路径消失。
新策略须显式区分初始化/显式准备、查询输入准入、全局报告读取三种目的，沿原入口传递，不新增全局布尔绕开检查。
先记录本次实际走过哪些入口；不能把“存在多个入口”静态等同于本样本重复构建。
原status读取不构建Program的约束保留，查询有真实输入变化时合法同步仍保留。

### 4. 输入失败与资格缺失不能合并

`assertCertifiedInputs`（type-workspace-entry.ts:141）只对两种特定输入失效原因抛错，
并不是只允许READY。`SemanticReadinessReport`已有availableCapabilities与完整readyCapabilities的区别。
第一轮“未知走原拒绝/回退”必须理解为原能力合同：证据不够授予新优化资格时走原路线，
不是将所有SDK partial补全都新改为错误。

同样，旧输入已证伪是原请求终态，不能把它统一映射cache miss后在同一请求内重建并重新成功。
有真实输入错误的详情不泛化为“正常过期返回原item”；0022对这两者已经有不同合同。
新准入结果必须至少区分支持且有效、优化不适用、原输入失效/取消/故障；复用现有错误类型，
不堆叠一套重复状态机，也不缓存“已失败所以永久拒绝”。

### 5. 后台执行不能自动带来前台改善

当前是单Worker可变Program/checker；挪到后台的完整认证若先开始同步，下一次详情仍可能等待它。
把每次按键的同样O(N)成本搬到后台，既可能造成持续CPU/尾延迟，也可能让取消后的认证反复重来。
首个实现应优先减少请求不需要的工作和重复派生，不默认新增“每次编辑立即全量认证”后台任务。
如确需主动刷新，必须由现有准备/调度owner合并输入，遵守0031/0054的不可中断提交和有限公平，
并测总认证次数、后台忙时、输入停止后的进展及下一前台等待；不只测第一条先返回了多快。

### 6. 详情不能跨异步持有活跃lease，Program身份也不等于有效输入

列表返回后到详情请求可能间隔很久。不能把原同步lease、取消cell、Host回调或原请求闭包留下，
再把它叫“复用上下文”；沿0022有界item和0049逐job归属，在详情请求中重新取得当前owner租约。
同一个Program对象可因磁盘/namespace变化失去准入；不同Program也可能是合法同步更新。
所以身份匹配只是防止错用域的必要条件，不能替代实际输入校验，也不能把任何换代都转成永久不可用。
只允许从原owner取得当前可用域；捕获旧对象后强行续租、清除取消状态或在dispose后借用proof均不合法。

### 7. 最小回归须跨能力验证副作用

除第一轮矩阵外，增加以下交错，不允许只测completion→resolve：

| 序列 | 必须观察的性质 |
|---|---|
| READY→编辑→列表/详情→引用/定义→status | 查询正确；global报告不伪造；常驻proof继续可准入或正确回退，不新增无内容Program构建 |
| 列表成功→依赖无通知变更→详情 | 原请求拒绝/失效规则不被改为快路成功；下一显式请求可恢复 |
| 认证观察A→输入B→A迟到/取消→B查询 | A不能发布B的READY，也不能覆盖或清掉不属于它的新代输入证明 |
| 冷owner/SDK partial→局部列表/详情 | 不因查询资格与全局报告分离而丢失已有可用能力；不额外隐式全局准备 |
| 连续输入→多个前台→空闲→显式准备 | 后台任务数量有界、旧输入不反复重算；停止编辑后有实际终态，原deadline/公平性不变 |
| 列表256项→只resolve一项 | 无普遍预解析；列表服务成本不按全部详情计算放大；item各自取消/终态独立 |

跨能力对照和物理漂移必须通过公开LSP真实编译器；静态检查以及私有counter本身不能证明正确性。

## 第二轮收敛

当前设计仍缺“认证内部独占耗时/职责表”及“输入proof与全局报告消费者迁移”的可执行定义。
下一步应先补齐这两项及最小失败回归，再做窄范围职责提取；不能直接大改缓存/调度或宣布方案完备。
先迁移保持同等新鲜度的输入资格，后论证范围缩小；若第一阶段实测收益不足，保留证据、停止推广新机制。
本次没有重新批准ADR、修改历史合同、解除任何已存在的正确性围栏或声称500ms达标。

## 第三轮反审：现有证明模型的限制与收敛边界

继续只读审计，没有新增运行、产品实验、阈值或Accepted决定。本节收紧前两轮尚可被误用的设计措辞。

### 当前resident proof本身不支持“无关文件变化不失效”的泛化承诺

`typescript-resident-reference-state.ts:284–323`的inputsFor将contentRevision、engine generation、
membership revision、全部memberPaths、overlay指纹/版本、alias、root及SDK集合写入签名；requiredPaths
还包含完整memberPaths，而非当前请求按需读集。admit先比较该签名并检查Program覆盖requiredPaths。
因此只把它从readiness移到新名为query-admission的函数，仍会因单文件编辑丢失观察并执行大范围构造/比较。
它是已有完整覆盖合同的实现，不由本审查直接判定为缺陷；它也不是已经存在的精确细粒度依赖资格。

原Overlay同步机会canSynchronizeOverlay也是受控的准备机会，注释已明确不是Program当前性的证明。
它不能用来直接保留旧signature、跳过版本消费或只将expected generation改成新值。
第一阶段继续承接完整输入义务；若要改变signature/requiredPaths的语义，必须有明确消费者范围和等价反例，
不能作为“重构纯数据”悄悄混入。0019的迁移约束与0044/0045/0048依旧有效。

### compilerInputPaths不是可直接使用的精确query read set

`typescript-language-service.ts:354`观察SourceFile时追加到TypeScriptCompilerInputs；该集合是原Registry
加载过的路径保守超集，靠clear/dispose/recycle等生命周期清理，不逐请求回收退出当前闭包的路径。
`typescript-compiler-inputs.ts:5–27`有32,768路径/8MiB元数据保护，溢出knownPaths返回undefined、撤销排除资格。
这些数值是内部已存在的metadata边界，不是本轮新增产品阈值；没有证据证明本次样本触发溢出。

集合可用于连续delta的保守相关性筛选，不能证明当前某个completion仅受其中一小部分影响；
它也没有提供所有negative lookup、ambient namespace和候选排除义务。不能把undefined变成空集合，
不能把历史超集中的“没看到路径”解释成不存在语义影响。
如未来要建立精确范围，应从实际查询/编译器语义资格产生，复用原owner；不能用这个Set改名即宣称迁移。

### “完整结果、无通知磁盘变更、常量热请求”之间必须有实际依据

固定相同documentVersion、项目事件epoch及目录成员集合，另一个已存在源可在没有watch通知的情况下
改写global/module augmentation或导出。若消费者的合法语义范围包含该源，其答案可能改变。
该反例无需改变目录成员，也不能由当前文档版本或仅目录mtime排除。

所以，在没有证明该文件不影响本次能力、没有可信输入变更来源、且仍保留现有未通知变更合同的条件下，
无法仅凭epoch相同授权省掉其当前观察。这不是声明每个请求永远必须检查所有文件：可证明封闭的能力
可以缩域，Native/原事实也可减少重复操作；但未迁移完整范围仍有必要规模成本。
本轮不建议改变为watch-only，也不把“主流如此”作为覆盖本仓库合同的理由。

对workspace auto-import列表，候选的完整性还包含未返回/无匹配的文件；详情语义可能依赖别的声明，
不能仅检查最终import目标。列表与详情应分别证明合法范围，不能以两者共用handle推导相同最小依赖集合。

### 取消、暂停、报表失效不是可以合并的一个bool

共享owner中至少保留已有的三个不同事实：

| 事实 | 含义 | 不能推导的结论 |
|---|---|---|
| Program已完成同步 | 当前构建/可变提交正常返回 | 不能推出完整全局READY、磁盘仍当前或请求未取消 |
| 本请求输入准入及final通过 | 在该scope/owner/输入与最终窗口下可发布本次结果 | 不能永久续期item、索引完整性或下一请求资格 |
| 全局READY报告有效 | 对应能力/完整输入资格仍有效 | 不替代其他owner或局部recipe的具体准入 |

这是澄清既有状态的权限边界，不增加三套状态机。新轻量路径若只设prepared=true或把partial改ready，
不构成实现；若检测到输入变化，应沿旧请求终态与下次显式操作恢复，不在同一旧请求内重签当前输入。

### 长期生命周期必须以原owner而非每个item持有Program

ResidentObservation实际含Program强引用。把它塞进512个可保留的completion记录，可能在多次编辑后
同时保留多代完整Program；“条目数量有界”不等于内存代价合理。不能为降低23ms API成本引入这种保留。
如果有新receipt，只记录最小不可变身份/recipe和必要证据，按原item/owner生命周期清理；详情在当前请求
重新取原owner租约，实际证明不能脱离其producer。owner不存在或换代时按既有合法重新计算/过期规则处理，
不能为满足旧item恢复一份旧Program，也不能续用原请求的取消cell或同步phase。
何时可以重新计算、何时旧recipe必须失效由0022/0032及namespace合同决定，不泛化为自动重放。

### 测试必须检查方案是否转移成本，而非只检查首条请求变快

第一阶段前后固定scope和输出对照，还须记录总服务成本及状态：每编辑触发的认证次数/扫描数、
后续5类能力是否新增准备、下一条前台等待、空闲后是否完成、失败后是否能够恢复、dispose后是否解除引用。
必要证明少一次就失败的故障对照与真正删除重复工作产生的成本RED必须同时存在。
新范围资格没有这些反例不能放行；纯计数GREEN但普通时延无稳定改善，不升级成已完成性能优化。

## 第三轮的最小完整范围

本次推荐缩为两类可独立交付的工作，不把长期依赖系统重做夹进第一片：

1. **保持原覆盖与新鲜度的职责提取**：先完成认证独占分账及义务/消费者表，沿原owner区分Program输入观察
   与全局报告构造；补全/详情不重复承担只服务全局报告的工作。保留所有原必要current/final及跨能力借用。
   成功依据是精确结果、旧请求失效/新请求恢复、无隐式根变化/多代保留，且普通总服务成本实际下降。
2. **单独提出有资格的输入域迁移**：只选有固定编译器正向证明的补全/详情范围；未知workspace/global路线
   保持原完整性。改变签名/覆盖语义时明确补充ADR、生产者、排除证明与回滚，不全局改resident proof。

这两类都不引入Salsa或新通用管理器。第一类可能只改善部分认证成本；第二类才可能消除对应请求的
全成员负担。当前尚未证明普通详情可普遍缩域，也未证明依赖关系复杂时有稳定收益，均不得预先写成完成。
本轮到此完成设计反审，未实施方案、未跑新测试，原始证据、输入身份及历史失败保留。
