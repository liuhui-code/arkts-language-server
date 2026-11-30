# 完整证明成本续修：原绑定步骤、源码恢复与 SDK 基线观察

2026-11-28。工作分支 `fix/repeated-navigation-proof-domain-20261127`，父
`518d0c233b7286b56d5d90786e39b8ca3625e465`。未提交工作树承接 L，不能用父提交代表候选。
当前状态：三项机制/源码恢复修复已实现，**普通时延没有稳定整体改善，NAV-REPEAT-001 未关闭**。
24个协议会话1152/1152精确、Photos L/M3各24/24；当前候选完整门禁M3-r2已结束：2893/2895通过、2失败，0 skip/cancel/todo。
不提交/合并/部署，不把协议或组件测试当UI；不能把校验调用下降写成用户性能目标完成。

## 身份及证据根

`.bench/proof-cost-followup-20261128/`，下称 E。`baseline-identity.json` 固定开始 source/test/script/config，
`baseline.patch` 保留原脏工作树。Node20.19.5、pnpm8.15.9、ohos-typescript4.9.5-r10；编译器 SHA256
`af9e3c4689e3250de1d869b219abb76081c6ea1d3df81bd6b8f6a74c3174b6bc`；各运行 manifest 另记实际产物哈希。
此前 L 与 K 四产品产物完全相同，重建的 baseline 组件源码与开始 L 逐文件一致。
本轮不继承旧全绿；旧 K 完整检查 2884/2888、4 FAIL 的原始状态保留。

## M1：同一闭合绑定被沿多条边重复校验

真实只读 Photos29995 源的独立插桩：每个 query/final 图遍历分别调用 binding151631 次、
只有58662 个不同绑定对象；另一 query 调用命中原组合 memo。final loaded freshness194211 次。
插桩操作2659.95ms，不能把其区间加进旧普通2058.21ms，也不能按调用数推算收益。
公开96 importer 回归 RED99≠1，改动后基础6/6通过。

`ScopeDependencyGraph.validationSteps` 缓存原位纯拓扑步骤，只按同一原绑定对象合并；
每次图遍历仍执行原 `current()`，final 独立执行。external source 回调不按路径合并。
失败发现仍逐节点传播所有受影响 importer。节点替换在可取消写入前清步骤，版本围栏保护构造/消费。
新增 lookup authority revision 围栏；受控首次 final consumer 换代时公开请求 -32803，下一请求同 Worker 恢复。
去掉围栏的 bench 反事实返回旧成功，证明新增断言有效，不是只观察状态字段。

位置：`src/core/types/scope-dependency-graph.ts`、`scope-module-bindings.ts`；
[ADR0056](../adr/0056-unique-binding-validation-steps.md)。
E 的 `shared-binding-walk-{red,green}.log`、`binding-authority-{guard-green,counterfactual-red}.log`。
旧 Map 遍历次数刻画从2变1，同时要求原 final validationSteps 实际执行1次，最终断言没有删除。

## M2：partial 下已知源码消失被误归为全局失败

原公开 `resolution-namespace-lifecycle` partial 场景：Main 引用 nested/Target，打开/编辑 Target 未保存，
磁盘删除 Target 并通知，再查 Main 方法。预期保留 overlay 精确定义，实际永久 -32803。
旧 L 产品与 M1 同条件各3/3失败，因此是原有缺陷，不能归咎本次图步骤去重。

真实调用轨迹：`observePreparedSourceRead → observeChangedSourceRead → markUnprovable`
把 `changed-source-namespace-unproven` 分类为非源码全局失败，令 sourceResetOnlyFailure=false，
`SourceResetAdmissions.begin → assertCurrent` 拒绝；源码恢复准入因此无法工作。
原 SDK/config 不可信与已知源码失效不是同一个恢复范围。

修复将该失败记入已有 `failedSourceReads`，旧源码仍拒绝；原源码重建准入只按真实物理判据和原 namespaceFacts
退役可恢复 source。未分类事实/SDK/config 保留原始拒绝，真实受保护读才更新来源，不 restamp。
[ADR0036 补充](../adr/0036-compiler-source-namespace-recovery.md)。
位置 `src/project/loaded-configuration-witness.ts`，E 的 `lazy-delete-control-runs.json`、
`lazy-delete-diagnostic-bundles/`、`source-namespace-retirement-{red,green}.log`。
定向15/15和补充原归属负例3/3通过。
M2扩展130/131，唯一失败是新增负例把 `freshness()` 立即拒绝的 undefined 写成 false；
修正为原 capture API 后3/3通过。原失败保留，不能把130/131改写成整轮通过。

## M3：SDK 投影基线准备/查询重复 raw 观察

隔离公开 LSP 实际 SDK capsule 15 facts；热查询3个 baseline 调用、99次 lstat，prepare/query/final 各33。
范围只是 capsule 内查身份，不是全请求 lstat，也不代表 Photos 的 SDK 规模或可节省的毫秒数。
新增公开 RED：query 原始 fact 读取15≠0。

显式可选 `RetainedConfigurationProof.observeCurrent()` 只供 graph roots/proof 和独立 globals 选择；
prepare/query 用原请求观察，final/请求外 raw。原 `current()`、重建准入、index/cache 等未迁移。
旧生产者无此能力继续 raw。沿原32MiB请求元数据计费/溢出路径，无跨请求 bool、有界期之外观察或新管理框架。
位置 `request-input-validation.ts`、`loaded-configuration-witness.ts`、`scope-dependency-environment.ts`、
`scope-dependency-graph.ts`、`scope-independent-globals.ts`；[ADR0057](../adr/0057-sdk-baseline-query-observations.md)。
类型/构建通过。M3定向27/28、0skip/cancel，唯一失败是4608 SDK准备30s等待；新/legacy公开观察、
原final/raw/生命周期保护均GREEN。相邻同条件独立4608复跑：L31116.66ms、M333484.66ms整项均通过；
这些包含准备/恢复/查询/关闭，不能当准备耗时，也不能掩盖组合失败。最终完整检查另记。

### 原 raw 调用的迁移审计

| 消费者 | 当前处理 | 边界 |
|---|---|---|
| graph roots/proof、independentMandatoryGlobals | M3选择observeCurrent | 同步准备/查询共用观察，final仍raw |
| ProjectOperationScopes.canResume | 保留raw | 新profile复用旧派生对象的准入，不是同一个query观察的重复投影 |
| ProjectOperationScopes.project 的 profile.configuration | 保留raw | 原操作作用域最终资格，尚未证明可转交其他observer |
| SourceResetAdmissions / 初始contexts | 保留raw | 与新配置/源码epoch配对的独立重建边界 |
| resolver/project-model/reference-program/verifier SDK | 保留raw | 不同读集/租约/发布资格，不机械使用交互投影能力 |

最后几项是有意保留的正确性边界；并不意味着其成本已优化。不得仅按相同方法名批量迁移。

## 普通性能证据与限制

| 运行 | 结果 | 初始化 | 成员热查询中位数 | 解释 |
|---|---|---:|---:|---|
| 原 L 产品历史 Photos | 24/24 | 85.226s | 2058.21ms | 旧运行，不能直接当同条件控制 |
| M1 Photos ordinary r1 | 24/24 | 153.780s | 3536.54ms | local/parameter/TAG 同时变慢，未得可靠收益结论 |
| 重建 L 相邻 ordinary r1 | 外部保护退出 | 210s内未准备完成 | 未测 | 0查询；不是产品超时/OOM，也不能排除后宣称通过 |

M1后主机观测 CPU speed limit68%、swap约29GiB；只能说明存在争用，不能据此全量归因或忽略慢样本。
E 的 `photos-M1-ordinary-r1`、`photos-L-adjacent-r1`、`host-after-M1-r1.json` 均保留。
实际 Photos SDK API24/6.1.1.125 与项目20不匹配，仍 partial/sdk-inputs-incomplete；完整引用/重命名未闭环。

## 冻结 M3 的最终普通对照

2026-11-28 UTC01:52:30开始，UTC02:16:38前完成；`comparison-M3/comparison-controller.json` 为PASS。
同原始最小SDK、2048/30000成员、独立空模块/同目录共享Dep两拓扑，3轮交替L/M3、每会话48精确查询，
**24会话1152/1152，全部1 Worker，实际遥测Program均2个项目源/55总文件**，Native目录计数为2048/30000。
两个目标文件/SDK/驱动/查询位置相同；共享组多出N−2条入Dep的边，但目标实际Program闭包不扩大。
这不是依赖闭包增长实验，也不是完整引用/重命名或Zed验收。无结果缓存命中断言；Program事件是真实遥测。
逐次查询及输入原文在每会话 `operations.ndjson/manifest.json/transport.json/server.log`，主机/资源单独保留。
普通计时不注入额外计数，继承原trace=1。初次目标查询之前存在既定前序目标，不称独立冷进程请求。

以下为3轮热样本汇总的中位数/最大值（ms，每格9次）；不能仅凭汇总中位数认定收益。

| 成员/拓扑 | 操作 | L | M3 |
|---|---|---:|---:|
| 2048独立 | import定义 | 125.36 / 302.25 | 117.89 / 188.73 |
| 2048独立 | member定义 | 103.20 / 222.78 | 87.42 / 431.88 |
| 2048独立 | 类型跳转 | 124.90 / 199.09 | 115.57 / 201.04 |
| 2048共享 | import定义 | 274.90 / 398.89 | 300.59 / 357.08 |
| 2048共享 | member定义 | 231.76 / 357.90 | 272.40 / 366.44 |
| 2048共享 | 类型跳转 | 244.71 / 360.61 | 296.24 / 438.17 |
| 30000独立 | import定义 | 1706.71 / 1948.47 | 1558.28 / 2172.26 |
| 30000独立 | member定义 | 1131.91 / 2243.30 | 1261.80 / 1426.12 |
| 30000独立 | 类型跳转 | 1011.16 / 1932.33 | 1286.33 / 1731.76 |
| 30000共享 | import定义 | 3371.16 / 4614.32 | 3068.58 / 6569.89 |
| 30000共享 | member定义 | 2335.82 / 3291.30 | 2281.78 / 3388.94 |
| 30000共享 | 类型跳转 | 2624.61 / 3210.39 | 2331.31 / 3437.33 |

局部/参数/私有模块中位多数约7–21ms；仍有等待型长尾，例如L参数最大7028.89ms、M3导入最大6569.89ms。
不能因结果正确、500ms不是硬线就把这些长尾当已解决。

| 30K member 热中位 | r1 L→M3 | r2 L→M3 | r3 L→M3 |
|---|---:|---:|---:|
| 独立 | 2128.02→1311.15 | 874.93→890.99 | 1131.91→1261.80 |
| 共享 | 2335.82→2281.78 | 1865.48→2025.68 | 2968.37→3322.97 |

CPU speed limit在37–100%之间变化，原始swap/thermal逐会话保留；它是限制，不是足以解释全部差异的归因。
后两轮多数相同目标未变快，因此**没有稳定收益结论，也不排除小幅回退；不能只挑r1或汇总有利值**。
成员数扩大14.65倍时，固定2项目文件的完整路线明显增加；代码仍遍历全部成员/必要边界，未推断时延严格线性或平方。

| 成员/拓扑 | L语义准备中位/最大ms | M3中位/最大ms | Node RSS峰值 L/M3 MiB |
|---|---:|---:|---:|
| 2048独立 | 3382.10/4472.38 | 2731.88/5180.08 | 219.43/220.14 |
| 2048共享 | 3908.95/6221.16 | 5167.32/6198.84 | 247.79/240.97 |
| 30000独立 | 27781.91/73259.71 | 27700.81/42694.19 | 589.72/583.30 |
| 30000共享 | 43639.64/46543.23 | 33238.31/35166.61 | 652.47/698.46 |

准备为initialize起算到semanticPreparation complete（包括前序握手/index等待），不是单独Program构建区间。
1s ps采样，Node含所有Worker线程只计一次，Native分列：2048约12.6–13MiB、30K约61.4–62.8MiB。
上表是已采样峰值，非所有瞬间峰值；heap/CPU/逐时资源和编辑/撤销/首次各分布见 `summary.json`，未测稳定空闲回收。
所有样本保留，没有OOM/超时/换代；保护未触发。默认无RSS预算，V8/超时/正确性/1GiB磁盘保护不改。

### 真实 Photos 相邻对照（组件，未运行Native/LSP/UI）

| 版本 | 精确结果 | 初始化 | member首次/热中位/热最大 |
|---|---:|---:|---:|
| 重建L | 24/24 | 157811.24ms | 6665.05 / 3210.23 / 3394.66ms |
| M3 | 24/24 | 145619.33ms | 6545.86 / 3219.37 / 3229.85ms |

相同29995源、SDK API24/6.1.1.125与项目20不匹配、同4目标及编辑/撤销顺序，磁盘原文hash不变。
两版均partial/sdk-inputs-incomplete；没有全量READY/完整引用资格。结果在 `photos-{L,M3}-final/`，
主机与外部保护在 `photos-pair-controller.json`。只有轻量LS/Program观测钩子，非普通未观测LSP成本。
初始化单轮差异不能作为稳定收益，成员热查询基本持平。此前L210s失败仍保留，不把本次成功覆盖旧失败。
实际M3成员Program为87项目源/482总文件，根3个（项目根1个），不是把29995成员全部放进该Program。
三次热成员的定义trace分别2.84/2.49/4.09ms，Program序列分别1/2/3随真实编辑推进；其外部证明成本仍在。
这些trace是请求内包含区间，不能再与外层约3.2s相加，亦不能把整个差额全部归为某一个未测阶段。
M3成员在编辑/撤销后的首次分别3581.18/3595.09ms，后续热查询仍约3.2s；局部/参数/私有模块热中位
6.88/6.56/6.11ms。局部快路径保持，不能用它们代表完整范围查询已快。

### 对 Native 叶子观察丢失假设的证伪

为查清热请求为何仍慢，独立公开framed-LSP观察原生产者/消费顺序：同96个真实importer，
每次类型跳转query的96个configuration source检查均有合格原pending叶子，实际只96次lstat；
final仍96检查/192次lstat，eligible=0，因为原最终成员观察尚未完成。
因此这个路径不是query丢失Native收据，不为该假设增加新保留状态/改产品。
初始化原位最终交接仍96/96一次读取，不能机械搬到原顺序不同的交互final。
证据 `query-metadata-handoff-probe-r2.log`；首轮preloader引号错误是驱动失败，非产品失败，原日志保留。
该最小对照未证明所有入口均无丢失；也没有把component的Node lstat直接计作Rust/native调用数。

### 6569.89ms 长尾的已测边界

`r3-30000-shared-M3`，版本1、导入make、请求id11、repeat1。
发送UTC02:15:08.039，响应14.610；Node请求计时6567.65ms。冻结证据 `slow-import-request-11.json`。
09.563首次context acquire，09.635后台diagnostics.program.complete；12.920另一context acquire，
12.981定义trace完成，14.607公开request.completed。所有事件同pid87223、一个Worker。
编译器define计时1.66585ms、createProgram0次、Program2/55源复用。
09.563–09.635包含40.24ms prepare，12.920–12.981包含55.97ms prepare，不能再加到外层耗时。
12.981–14.607约1626ms在define trace之后，但尚不能精确全归为final输入核验；
08.039–09.563、09.635–12.920也没有完整队列/证明阶段边界，标为未分解。
实际看到了后台诊断交错，不把全部进入define前时间等同父线程排队、SDK构建或Native耗时。

## 完整检查与复现

冻结 `frozen-candidate-M3.json` 为1121输入与4产品哈希；相对开始L的12文件见 `M3-changed-inputs-from-L.json`。
M3完整检查首次主动停止以验证上述假设：206个通过前缀、exit -15、输入未变；
`checkfast-M3-superseded.json` 记录理由，**不是完整通过，也不是把取消当绿色**。
假设证伪、产品未改后独立重启 `checkfast-M3-r2`；UTC02:27:50–04:03:30结束，
Node最终汇总2895 tests / 2893 pass / 2 fail，cancelled/skipped/todo均0；exit1。
1121原输入及4产品哈希全部未变，1GiB保护未触发。该轮不是全绿，不能请求合并。

### M3完整r2的引用失败

`tests/semantic/partial-completion-admission.test.mjs` 的完整项目场景，20,001个noise+Main/Unopened/ZNeedle，
共20,004项目源码。初始semanticState=ready，测试记录initialization-ready23163.63ms、
interactive-checks-complete42793.51ms；补全为空/本地列表完整/详情/导入编辑、无重扫重解析断言均已完成。
最后请求id9为 `textDocument/references`，Main第1行character25的neverQueried，预期3个完整位置。
测试原默认5s响应等待超时，整项51581.72ms；这是外部测试等待超限，不直接等于产品截止/OOM/崩溃。
stderr保留首尾但截断中段，尾部实际见semanticReadiness/workerRequest17、epoch1/thread1，
没有足够边界将这段自动归为references排队或其内部核验。RSS677MiB也不能证明OOM。
原始摘录 `M3-partial-completion-failure.txt`，完整门禁log未覆盖；必要复现应完整保留server/transport再分解。
本轮M4隔离功能测试与该次canonical有部分重叠，不能把这次超限精确归因代码或环境；后续普通计时必须串行。

### M3-r2另一个计数刻画失败（尚未更改冻结候选）

完整检查的 `synchronous-remaining-preparation` quick-fix 用例返回了正确列表和精确版本化编辑，
但仍要求原 `nodes.values()` 组合遍历2次，实际1次，触发 `1 !== 2`。同期真实计数：
`graphStepWalksByPhase={final:1}`，原成员观察 `prepare:1/final:1`，96源码叶子仍各观察一轮。
M1将final的纯步骤向量保留，原最终回调仍执行；因此旧Map遍历数不能单独代表最终核验次数。
现有 `scope-dependency-lifecycle` 已使用“Map1 + final实际步骤1”的相同刻画。
原始记录 `E/M3-quick-fix-failure.txt`。准备了隔离刻画复验，要求Map1、final实际步骤1、
成员prepare/final合计2；未删除最终保护断言，也未将原失败改标签。冻结候选尚不改，独立复验后再收敛测试。

### 完整项目引用的独立诊断（不是普通性能或UI）

`E/complete-project-reference-diagnosis{,-r2,-r3}` 保留全部尝试。r1的M3/M4均先超过原初始化20s等待，
未到引用请求，不能充作原5s引用失败复现。r2的诊断副本因绝对import仍指向旧wrapper，未实际启用
追加观察，属于诊断驱动错误；r2文件/日志不覆盖。修正新r3后，M3在原20s失败后又观察612ms得到终态，
该原失败保留、最终仍FAIL；M4这次在原20s内完成。正式产品与测试的20s/5s/60s均未修改。

r3沿原20,004源、同SDK/输入顺序继续：逐字追加comment，再改为res做本地补全/详情，再追加
`const pick = ExactNee`做导入补全/详情；Main未保存版本35。引用请求id9位于Main第1行character25，
符号neverQueried，includeDeclaration=true，**没有重命名**。两版都在原5s等待失败，诊断限定再观察4s，
分别于5708.42/5673.47ms获得正确3位置（2个Main使用、1个Unopened声明），不将迟到成功改成测试通过。

`E/analyze-reference-diagnosis.py` / r3的`analysis.json`依据实际时间戳分割不重叠墙钟窗口：

| 相邻边界窗口 | M3 ms / 占比 | M4 ms / 占比 |
|---|---:|---:|
| 请求进入至第一次readiness入队（含诊断等待） | 227 / 3.98% | 222 / 3.91% |
| before-readiness入队至cache miss | 1291 / 22.62% | 1374 / 24.22% |
| 候选选择 | 968 / 16.96% | 704 / 12.41% |
| 原owner准备/原final证明至batch start | 637 / 11.16% | 585 / 10.31% |
| 单批验证 | 942 / 16.50% | 887 / 15.63% |
| batch complete至after-readiness入队 | 219 / 3.84% | 193 / 3.40% |
| after-readiness至cache store | 1423 / 24.93% | 1596 / 28.13% |
| cache store至公开响应 | 1 / 0.02% | 112 / 1.97% |

这些是包含glue/消息传输的**窗口**，不是排他的CPU函数时间；sum约5708/5673ms与逐请求计时的
亚毫秒差来自日志精度。M3确切诊断等待224.27ms；两个readiness送达后Worker分派约0.13/0.17ms，
references分派约1.87ms，不能称大部分父线程排队。两个readiness窗口合计约47.54%，内部尚未细分。

M3候选direct-query924.49ms包含于968ms，不能另加，也不能等同SQLite纯执行；结果仅2个候选。
owner document preparation262.42ms、plan53.93ms均包含于637ms。真实batch count1，
验证器实际Program为2项目源/55总文件，主驻留Program20,004项目源/20,057总文件。
验证器startup475.24ms、getProgram279.87ms（含createProgram221.83ms）、query36.07ms均包含于942ms，
不是要相加的独立成本；merge0.15ms。没有观察到OOM或主语义Worker恢复；新建的引用验证线程不是主Worker换代。

调用链：`SemanticRequestRunner.waitForReferenceDiagnostics` → proxy.references →
`runWorkerReferenceQuery` → `referenceCacheAdmission/readDiskAdmission`（before与after）→
`ProjectReadinessLifecycle/prepareProjectReadiness` → `queryWorkspaceReadiness` →
`OfficialReadinessState.status`/`TypeScriptResidentReferenceState.admit`、`projectSourceNamespace`。
候选走原Native direct-proof与完整资格；`runOwnerReferenceQuery`准备后才分派独立验证器。
代码明确仍对全成员构造namespace/digest，并在resident admission构造inputsFor及覆盖集合；这部分**尚未迁移完**。
现有无变更Program/源码digest复用不等于这些遍历、组合与独立最终证明已消失。
此请求区间没有新的`readiness.input-check`事件；该事件仅证明此前初始化有20,057个输入检查，
不能将其搬进本请求，也不能将事件数直接当lstat/磁盘读取次数。

M4相邻引用仍约5.7s，未解决该完整路线。r3含原parse计数器/trace、编译身份观测和1s ps采样；
普通计时与此分开，不能把插桩扰动当产品成本。observer的compiled hash包含既有注入，raw产物身份以冻结清单为准。
完整引用功能断言/原失败保留；后续应先测两个readiness窗口内部及Native资格，不能删除缓存新鲜度fence换绿。
quick-fix隔离修订刻画1/1目标通过（选名排除4项，不冒称完整5/5）；主冻结源码/测试尚未更改。

### readiness 内部的第二次独立插桩

`E/complete-project-readiness-cost/M3/readiness-cost.ndjson`，同原20,004源/SDK/顺序，
仅追加调用边界计时及fs API计数。引用6071.93ms，原5s仍FAIL，迟到结果精确；
这不是普通时延，不能把与上一5708ms之差直接当固定插桩开销。
原前后readiness为Worker请求15/17，仍同主Worker；内部如下，均为**包含计时，不能彼此相加**：

| 内部观察 | before ms / 次数 | after ms / 次数 |
|---|---:|---:|
| 整个Worker readiness命令 | 1573.45 / 1 | 1640.52 / 1 |
| prepareRoot（含refresh） | 278.95 / 1 | 316.12 / 1 |
| prepare内refreshProjectMembership | 261.14 / 1 | 293.05 / 1 |
| status（含admit与namespace） | 532.30 / 1 | 496.71 / 1 |
| admit（含inputsFor/admitInputs） | 201.87 / 3 | 230.93 / 3 |
| inputsFor | 76.11 / 3 | 92.32 / 3 |
| currentObservation | 2.00 / 3 | 2.34 / 3 |
| query diskInputsCurrent | 113.01 / 1 | 125.94 / 1 |
| projectSourceNamespace | 330.26 / 1 | 265.70 / 1 |
| final diskInputsCurrent | 494.69 / 1 | 534.36 / 1 |

每个命令均实测项目 `lstatSync`：prepare20,021、query9、final40,034，合计60,064；
前后两命令合计120,128次。对应项目stat prepare266/query4/final17，query openSync1。
这是API调用计数，不是读取源码数/物理IO次数；readFile/open亦不相加成读取次数。
Native原成员final与resident原源码final仍各有其观察；没有用producer bool删除任一独立final。
`observedSourceIdentity`已能借完成的同阶段原叶子，但最终后侧raw检查仍在；
`projectSourceNamespace`已借真实Program字节摘要，不能说每次重新读20K源码或重新构建Program。

“3次inputsFor是主要慢因”被本次测量否定：它们总和只有约76/92ms，仍值得迁移但不够解释秒级耗时。
还存在status之外/最终Native等未独立计时，不用总数减去重叠包含项来虚构排他分解。
后续纯原stamp解码/构造、borrowed digest转换等可审计，但此处未直接改产品，更未删检查或放宽超时。

### M3/M4 三轮普通规模对照

`E/comparison-M4/controller.json` / `summary.json`：24/24会话、1152/1152精确，单会话48次，
2048/30000、独立/共享Dep、轮次交替顺序，实际Program均2项目源/55总文件，1主Worker，无恢复。
无额外计数器；主机条件与更早L/M3不同，因此不能把绝对值降低归为M4，也不跨轮次拼接连续会话。

| 规模/拓扑 | 热import M3→M4 中位/最大ms | 热member M3→M4 中位/最大ms | 热type M3→M4 中位/最大ms |
|---|---|---|---|
| 2048独立 | 70.90/164.60→69.56/161.55 | 67.67/96.20→64.14/71.62 | 66.60/69.97→59.13/98.23 |
| 2048共享 | 168.14/317.70→120.19/341.31 | 127.06/146.24→116.83/130.42 | 132.17/150.40→116.61/160.91 |
| 30000独立 | 724.86/1518.84→695.18/1451.27 | 738.27/843.64→695.03/809.16 | 804.60/934.02→794.92/892.44 |
| 30000共享 | 1986.25/3690.95→1834.18/3640.18 | 1841.39/1918.72→1791.16/1946.84 | 1871.70/2105.95→1793.48/1909.68 |

各格9热样本。30K独立member逐轮738.27→680.97、702.16→679.37、739.27→769.58ms，第三轮未改善。
共享逐轮1841.39→1791.16、1841.34→1763.41、1910.73→1793.24ms，幅度小，尾部仍在。
Node RSS采样峰值：30K独立625.38→625.71MiB、共享633.48→722.59MiB；
这是每组3会话最大采样值，不能凭RSS认定泄漏，也不能忽略M4更高的峰值。
编辑/撤销、首次、初始化、heap/native及逐次资源见summary与各会话原始文件。
当前仍不足以证明M4是整体更优候选，真实只读Photos对照继续；不把计数下降或小幅中位下降当闭环。

### M4隔离实验（未纳入本工作树产品）

[ADR0058](../adr/0058-later-member-source-observation-handoff.md)：source先raw比较原始plan，
只有显式升级、原file/token/parent匹配且尚未观察的原membership生产者才能接收待结清条件。
原生产者后面真实raw观察相符并成功close、最终所有条件结清才发布，不移动原顺序或跨阶段复制观察。
公开成本RED192≠96，首组17/17；后续36/36涵盖真实修改/同路径替换、缺失确认失败后同会话恢复、
真实SharedArrayBuffer取消/单一终态/同Worker重试、legacy/version/预算fallback；新版显式能力及旧适配器
receiver/prototype两项先RED后总38/38；元数据释放/commit边界先RED后安全39/39，另36/36状态交错（统计集重叠，不相加）。
源/产物在 `/private/tmp/arkts-final-source-handoff-20261128`，与主树M3的1121输入隔离。
M3完整门禁不认证M4；没有M4普通收益/Photos/Windows/UI验收，收益不明确就不提升为合入候选。

逐会话复现（从仓库根，使用Node20；输出必须新目录，保护原证据）：

```sh
PROOF_TOPOLOGY=shared node .bench/proof-cost-followup-20261128/measure-shared-bindings.mjs \
  .bench/proof-cost-followup-20261128/candidate-M3-runtime-archive /private/tmp/arkts-proof-replay-NEW 30000
```

L对照换为 `.bench/project-proof-migration-20261128/candidate-K-runtime-archive`（与L产品同hash）。
完整检查命令 `pnpm check:fast`，本轮用 `run-verification.py gate r2` 增加外部1GiB保护及输入/产物核对。
受控时序/成本回归为前述正式test文件，普通性能、计数插桩与组件结果三类独立标注。

## 仍开放

- 完整成员、源码边界、真实依赖闭包证明仍随有效读集/项目成员增长，未承诺复杂度全部改变。
- M1/M3调用次数减少不等同于已经证明用户端耗时下降；无修改/编辑/撤销要实际普通对照。
- 最终实际候选完整 check:fast、真实 Photos 可比控制、UI/Windows及正式耐久均须各自记录。
- 保留原455冷目录3s/测试Node2GiB豁免；500ms为体验目标，其他正确性、期限和磁盘保护不变。
- 既有超限手写文件 `src/semantic/semantic-worker-supervisor.ts` 从HEAD682降至675；本轮M1/M2/M3未继续增加。

## M4本轮不采纳，继续直接拆主热点

真实只读Photos r1：M3/M4均24/24、SDK仍partial、磁盘原文/SDK包hash前后一致。
准备88771.58/78563.02ms；成员first3951.29/4083.76ms，热中位2086.21/2024.73ms，
编辑first2354.00/2281.29ms，撤销first2325.69/2255.36ms。样本和候选选择见ADR0058续记。
收益较小且首次无改善，不以单轮初始化下降作为稳定结论，**M4本轮不纳入**；不是宣称其功能机制错误。
根M3及四产物保持原样，1121个原输入已完整封存在 `E/candidate-M3-source-archive/`。
后续用只在单次热成员查询启用的inspector CPU采样，减少此前逐调用插桩对归因的干扰；采样与普通计时分别记录。

## 热成员剩余成本与迁移核对的结论

单次热成员CPU采样r2：组件全部24/24精确，目标查询2738.56ms，profile窗口4472.77ms。
原 `profile-window.json` 中clockOrderValid=false保留：Node hrtime与V8 profile是不同OS单调时钟起点，
不能直接比较绝对值。同机独立stop前后夹逼两次校准，时钟差区间
[73788496761,73788497565]微秒，宽0.804ms；与本次query-stop边界一致。
`analyze-clipped-cpu.py`按该区间裁剪，排除query计时之外的约1.73s profiler启动。
不把原始profile的dispatch大样本当产品成本；同机无中途挂起为校准适用条件。

裁剪窗口的self采样估计：native lstat44.50%，validateRequestInput8.32%，
requestConfigurationIdentity5.49%，native realpath5.10%，compareRetainedConfigurationFacts3.04%，
consumeRegularObservation2.62%，GC2.22%。lstatSync包含计时49.08%已包含native lstat，不能相加；
configurationSourceIdentity包含37.59%、currentNodes包含29.11%也互有重叠。
这些是采样归因，不能以百分比直接保证某次普通查询能节约相同毫秒数。
证据 `E/photos-M3-member-profile-r2/{member-hot.cpuprofile,profile-window.json,cpu-window-summary.json}`；
首次profile及所有未裁剪数据保留，普通Photos约2086ms不被插桩2739ms替换。

随后只观察同一个热查询的缓存/回退，`E/photos-M3-phase-budget/phase-budget-counts.json`，24/24精确：

| 阶段 | lstat项目/SDK/其他 | realpath项目/SDK/其他 | 配置身份命中合计 | 配置身份raw读取合计 | 已记账峰值 |
|---|---|---|---:|---:|---:|
| prepare | 30773/159/67 | 538/159/35 | 184 | 105 | 18.09MiB |
| query | 28290/474/227 | 174/474/163 | 152486 | 28378 | 18.09MiB |
| final | 86830/633/291 | 600/633/197 | 152307 | 28482 | 26.09MiB |

**全部reserve成功、零容量拒绝**；没有证据支持“32MiB已满，所以缓存全部失效”。
原source/config事实共28,481条不同raw路径；大多数路径在query/final分别观察一次，不能把跨阶段独立观察
算作同阶段缓存漏命中。方法调用数不是物理盘读取量，也不是Program文件数。
本插桩查询3697.33ms显著扰动，不能代替普通2086ms；它只用于计数/归属。

SDK正source plan有query321/final326条仍raw fallback；它们不在原project Native目录证明覆盖内。
这是 `configurationSourceIdentity` 原物理父目录资格的有意回退，见ADR0055/0057，不能当作没有解析plan，
也不能以路径相似就借project目录证明。SDK/配置独立边界若再迁移，需要明确自己的原生产者和等价保护；
它在本次总lstat中的比例很小，不是当前首要根因。总lstat147,744、realpath2,973说明整体成本仍在。

已有同步消费者八入口与anchor已接入；原SDK projection的三处显式query观察、原绑定去重及加载事实条目视图
已迁移。global readiness/cache admission、source-reset准入、SDK原raw资格、Native完整排除证明有不同边界，
不能仅因函数名相同机械套同一缓存。尚可优化的纯派生数据/观察组合不等于允许删除新鲜度核验。

完整/单源方法资格也不能放宽为“private/default类都本地”：ADR0053已有固定编译器反例，
默认类可经barrel命名重导出被增强，完整定义2个、单源只有1个。Photos的private parseWant仍需原完整路线，
不为通过性能测试截断定义。这一反例和历史ADR继续有效，未另造冲突决策。

## 旧L完整引用对照与当前失败边界

`E/complete-project-reference-L-control`使用与开始L相同的已封存K四产物，启动前逐哈希核对。
同20,004源/SDK/编辑/查询顺序，id9在原5s等待FAIL，5911.78ms诊断迟到3位置正确。
因此该长尾在原基线也存在，不由M1–M3引入；**仍是未解决项，不能因基线同样失败而忽略**。
M3完整2893/2895依旧是FAIL，未重标绿色。quick-fix只修计数刻画并保留独立final/成员观察断言，
目标修订在隔离版通过后纳入正式文件；最后针对性完整文件结果另记，不拿它冒充全库通过。

## 当前候选与检查收尾

`E/final-candidate-M3.1.json`：1121输入，相对原M3仅正式quick-fix测试文件变化；src/script/config及四产品无变化。
原M3完整2893/2895、2FAIL，不覆盖历史失败；正式修订后的`synchronous-remaining-preparation`整文件
5/5、0skip/cancel/todo（9922.76ms），`pnpm check`、`git diff --check`通过。
没有再跑M3.1全库，不能把目标5/5加到2893当作全量通过；完整引用性能失败仍OPEN。
M4未迁入root，保留隔离实验/ADR；没有提交、push、合并、部署、重启日常Zed或删除真实缓存。
手写超限债务仍只有已修改的`semantic-worker-supervisor.ts`675行（HEAD682），本轮未增加。

## 补全/详情的独立耗时诊断

详见[补全与详情耗时拆解](2026-11-28-completion-and-resolve-cost-breakdown.md)。同一M3.1冻结输入与产品，
20,004实际项目源的公开LSP前缀，trace关闭普通对照：列表2816–3338ms、详情1067–1088ms。
无trace分段运行本地列表3084ms中，prepare254、compiler/provider1082、readiness986、后置43、
union body外667ms；详情1300ms中对应253/28/186/51/672ms，另有边界未归属部分。
各项互斥，内部createProgram/实际API不再次相加。列表仅解析1源/复用20003项目AST；详情无构建。
详细trace额外Program统计约467–478ms，不能将旧trace开启诊断数值直接称默认体验。
四个有效前缀的正确性断言通过，初版探针错误失败保留；不是Photos/Zed/多轮耐久或全库通过。
本次只有取证脚本及报告，没有产品修改、重建、部署或合并。
