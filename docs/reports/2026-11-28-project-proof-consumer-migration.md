# 原始输入证明：消费者迁移、条目复用及真实对照

2026-11-28；NAV-REPEAT-001。分支fix/repeated-navigation-proof-domain-20261127，父main
518d0c233b7286b56d5d90786e39b8ca3625e465。既有ADR0053/0054和其他工作保留；无提交/合并/部署。
原始证据根`.bench/project-proof-migration-20261128/`，历史D和本轮失败均未删除。

**最新结论：最终工作树L的产品源码/四产物与K完全一致，仅修测试计数器和入口清单。**
9处同步入口迁移及恢复重试保护已实现；152/152扩展回归、12会话576/576协议、Photos24/24精确。
完整K检查UTC20:03:03—21:16:23结束，**2884通过/4失败、0跳过/取消**；4失败均已定位测试工具，
正式修正后受影响文件7/7通过。**未重跑完整L，不宣称canonical全绿；请求合并前仍须完整检查。**
全根证明的规模成本与Photos成员约2.06s仍OPEN。最后一节及`final-verification-L.json`为当前状态。

## 当前选择及边界

采用J简化路线（K补恢复保护，L仅修测试工具）：**原始union/M3保留，补齐9个入口，原加载事实条目按版本复用，具备完成证明才借第一侧元数据**。
不纳入ScopeFactConsumption、scope-fact种类、捕获DAG/消费义务预算框架。
该原型把额外顶层回调降为0却没有真实收益，曾引入明显回退；所有源码/测试封存于
`not-adopted-consumption-prototype/`，不是删去已有正确性检查求绿。
[ADR0055](../adr/0055-explicit-final-scope-fact-consumption.md)保留提案历史及最终取舍，仍Proposed。

入口迁移已实施不代表NAV-REPEAT-001整体关闭。真实成员仍约2秒、完整路线仍有规模成本；
此报告不把“最后必须新鲜”解释成“所有既有遍历都不可优化”，也不承诺未测的500ms。

## 修复与调用链

1. `navigation-query.runNavigationQuery -> withSynchronousInputPreparation -> prepareInteractiveContext -> actual LS lease/final union`：
   implementation接回现有交接。`interactive-workspace.prepareReadinessCatalog`对显式includeWorkspaceFiles
   即使已有投影scope也登记原完整成员证明。旧D实际实现查询后新增源仍成功，现必须拒绝并同Worker恢复。
2. `rename-query`、`code-action-query`将原准备/结果映射收进相同同步范围；call hierarchy三方向也包在原范围，
   保留incoming预检。真实quickfix2552的greting→greeting精确编辑、全部rename edits和调用位置均核验。
3. `references.prepareReferenceAnchor -> type-engine.prepareReferenceAnchor -> dispatch`：常驻LS仍原租约终检，
   无常驻查询时原准备union先成功再启动隔离verifier；await不带同步phase。别名barrel公开查引用核对7位置。
   before-dispatch漂移0派发、after-verifier漂移1派发，均ContentModified(-32801)、无旧结果并同Worker恢复。
4. `LoadedConfigurationWitness.freshness`只复用原Map的条目数组，key为事实revision；原活owner、epoch、revision、
   完整物理比较与末端围栏继续执行。追加/授权源更新换版本，reset/retire清数组；不缓存current、Stats或当前时间。
   96真实依赖环热请求Map展开992→0，未通知Global变化仍检测、随后查询恢复，Worker保持1。
5. `configurationSourceIdentity -> takeCompletedRegularSourceObservation / takeCompletedFinalRegularSourceObservation`：
   只借已完成原owner/epoch/revision、物理父路径和强mode一致的第一侧；后侧raw、实际加载守卫不删。
   保持原查询顺序：初始化合格时96次raw而非192；热路线原Native未完成时保留192，不移动它来凑快路径。

最终函数/行号保存在`call-chain-locations-J.json`，对应本次冻结J源码。

## 全入口审计

| 消费者 | 结论 | 当前实现 |
|---|---|---|
| definition/typeDefinition | 已有交接，保留 | navigation-query；0051–0053源资格不扩成任意成员 |
| implementation | 补齐 | 同navigation-query；显式完整成员原证明也补齐 |
| completion列表/未缓存详情 | 已有交接，保留 | completion-operation；原详情一次准备/一次最终扫描断言不改 |
| 诊断 | 已有交接，保留 | diagnostic-operation；背景调度让路另属0054 |
| hover/signature/highlights/inlay | 已有交接，保留 | legacy同步范围；语义与观察回归覆盖 |
| prepareRename/rename | 补齐 | rename-query，精确全部编辑与版本 |
| prepare/incoming/outgoingCallHierarchy | 补齐 | legacy，原incoming检查保留 |
| codeAction列表/resolve | 补齐 | code-action-query，真实诊断及具体编辑 |
| resident/retained references | 已有交接，保留 | 原lease、准备及搜索后guard |
| owner references同步prepare/异步dispatch | 已有交接，保留 | 原同步union通过后实际await |
| reference anchor | 补齐 | 同步工厂返回dispatch；异步阶段另行取证 |
| documentSymbols/folding/format | 不适用 | 语法/格式路径，不能为了统一强建全语义Program |
| 缓存准入/Native资格/索引发布 | 独立生命周期 | 不能跨await借同步有效bool；不声称已全部迁为有限输入 |
| 初始化与重置前证据胶囊 | 独立终检/捕获 | 无后续查询承诺，不合并成一次热态有效性 |

这里明确了哪些是漏接、哪些早已实现，哪些不能机械套同步范围。全成员命名空间观察、
全局排除证明及真实依赖/SDK构建仍未迁为按读集有界成本；属于未关闭性能工作，不伪装成完成。

## TDD与真实反例

- implementation-handoff-red.log、code-action-handoff-red.log、rename-handoff-red.log、call-handoff-red.log：
  真实结果正确但准备交接重复/缺失；修复后原current+final观察、图遍历断言精确。
- implementation-final-fence-old-D-red.log：旧D真实lookup之后新增源返回旧成功；当前新公开回归要求原Native拒绝和恢复。
- anchor-alias-handoff-red.log：真实别名barrel走define/isolate，旧outside1，修复prepare1+final1。
  先前函数用例未走anchor、重复读取terminal通知等驱动失败保留，不冒充产品RED。
- fact-entry-snapshot-red.log：992次未变Map展开；entry-snapshot-public-green.log **53/53、0skip**，
  热0、物理变化仍拒绝/恢复；原始事实追加、重置和退休也验证。该53含其他重叠测试，不累计为全量数。
- 原型scope-consumption/red、replay-width、compact-obligations、capture-alias及压力测试完整封存。
  其中400文件私有额度测试未重现Photos大幅回退，不能说它稳定复现真实大项目。
- E全量已见1575通过/1失败后主动停止：误把current也当wholeScope导致原详情final2≠1。
  旧D同一回归PASS；修复收窄到显式includeWorkspaceFiles，没有调整该原计数断言。
  `checkfast-E-summary.json`为FAIL_PARTIAL_SUPERSEDED_E，不是完成全量或PASS。

## 性能与选型证据

旧D源码由原parent+封存改动重建，449个source/scripts输入匹配；补齐config后239个原组件输入匹配。
首次D重建漏config导致0查询构建失败，属驱动错误，保留photos-D-adjacent；r2是独立真实控制。

| Photos只读组件（每会话24/24精确） | 准备ms | 成员热中位/最大ms |
|---|---:|---:|
| D相邻控制 | 83856.63 | 2146.92/2207.31 |
| F原型 | 87380.96 | 3725.89/3796.74 |
| G紧凑原型 | 68002.17 | 2222.05/2277.19 |
| H惰性原型 | 66768.08 | 2228.98/2248.97 |
| I原型+条目快照 | 68425.40 | 2136.19/2160.13 |
| J隔离简化对照 | 66228.66 | 2077.50/2097.34 |

每会话热样本为原始/编辑/撤销各1，非3次冷进程；OS页缓存未控制，初始化单次差异不作因果结论。
四符号/文件/位置/输入/顺序完全沿原脚本，初始化仅组件semanticReadiness，不含构建/启动。
Member实际Program482=87项目+282SDK+113其他，热Program构建0；本轮不是反复编译导致约2秒。
局部/参数/私有常量热约4–6ms。此为组件/可控协议证据，非Zed UI/Windows或耐久。

原型F独立诊断：79056/79061输入获委托，额外顶层closed回调0；plan14526464bytes/148.33ms，
最终project lstat107049、native realpath15237。H紧凑惰性plan2999352bytes/44.13ms，
最终project lstat58975/realpath587。证明可选元数据曾妨碍原观察缓存，但纠正不等于优于原D。
这些为JS API调用，不是所有OS系统调用或物理磁盘读；不把累计计数误称物理放大。

H CPU诊断操作2470.05ms、普通H热约2229ms，单独保存；另1516.009ms Inspector命令在操作计时外，
按node:inspector祖先剔除，剩2469.679ms采样。V8内联将Native原始验证归入finalConsumer/validateRequestInput
包装帧，按文件汇总不能全叫框架开销，也不把包含区间相加。

D/F12会话固定闭包协议576/576精确，两端交互Program55=2项目+1SDK+52其他；N−2独立空模块。
三轮交错、每目标无修改重复9样本。2048成员中位约55ms，30000约600ms，两端基本相同；
本原型未消除无关成员增长成本。普通夹具trace=1、无额外计数插桩；非声称产品默认关闭trace。
逐操作/资源与中位/最大在comparison-summary.json、comparison-summary.txt和各会话目录。
摘要首次展示round变量遮盖内置函数，修复仅重读原JSON，无丢样本或改产品。

I原SDK压力文件3/3通过，饱和整项13399.58ms，原20s等待/夹具/显式4096预算/正确性不改；
不是把原24.08s独立初始化与新整项时长当同一计时区间算百分比。J仍须最终完整检查确认。

## 环境、复跑及当前检查状态

Node20.19.5、pnpm8.15.9；ohos-typescript4.9.5-r10，compiler SHA256
 af9e3c4689e3250de1d869b219abb76081c6ea1d3df81bd6b8f6a74c3174b6bc。
实际隔离Photos29995源码；SDK API24/6.1.1.125、原项目API20，partial/sdk-inputs-incomplete保留。
测试未改V8/产品超时/RSS策略；原Node2GiB停测豁免、455冷目录3s用户豁免及1GiB磁盘保护保持。

```sh
export PATH=/Users/liuhui/.nvm/versions/node/v20.19.5/bin:$PATH
pnpm check
pnpm build
node --test --test-concurrency=1 tests/loaded-fact-entry-snapshots.test.mjs tests/semantic/navigation-loaded-fact-snapshots.test.mjs tests/semantic/synchronous-remaining-preparation.test.mjs tests/semantic/resident-reference-preparation.test.mjs tests/semantic/navigation-final-configuration-handoff.test.mjs
pnpm check:fast
```

选定J类型/构建通过，J-targeted-complete.log **118/118通过，零skip/cancel**；已冻结1119输入与4产物，正在串行执行最终规模/Photos/完整检查。
I的149/149包含已弃原型测试，不冒充J的计数。原型测试已归档而非运行时skip；原现有正确性测试恢复。
来源/产物哈希、工作树差异、SDK/Node及各次逐操作原始结果均在证据根，按候选区分，不混用历史绿。
真实UI/Windows/正式耐久未执行；SDK不匹配及原完整引用/重命名验收缺口仍未关闭。
legacy496/type-engine499，新手写文件均≤500；既有supervisor682→675为剩余迁移债，不机械拆文件。


## 最终J独立验收（2026-11-28，完整门禁进行中）

冻结`frozen-candidate-J.json`的1119输入、4产物；`final-sequence-J.json`串行执行，未并跑性能负载。
12协议会话UTC2026-11-27 19:35:11—19:39:27完成，**576/576结果精确**，2048/30000各三轮D/J交错。
每端有效交互Program55文件（2项目、1 SDK、52其他）；N−2为未引用独立模块，不把它们称为编译闭包。
下面每格是无修改重复查询中位/最大ms，9样本（3次重复×3会话）；各目标首次和编辑/撤销样本另存原JSON。

| 规模 | 版本 | 导入定义 | 成员定义 | 类型跳转 |
|---|---|---:|---:|---:|
| 2048 | D | 58.98/144.71 | 53.83/56.86 | 51.28/53.97 |
| 2048 | J | 57.19/161.16 | 54.62/59.33 | 54.96/57.96 |
| 30000 | D | 609.98/1247.69 | 607.36/667.87 | 636.74/723.36 |
| 30000 | J | 617.61/1236.03 | 605.48/614.82 | 642.19/705.37 |

局部、参数、私有顶层目标热态约4–6ms。J对完整路线未见显著整体收益，仍随无关成员数增长；
这证明本次同步交接迁移与Map展开优化不是消除全根核验的替代。不能将三轮单一闭包对照推断为任意项目复杂度定理。
资源1秒采样，Node含同进程Worker线程，Native另算；同一时刻求进程树和再取峰值，非累加各进程独立峰值。
30K J三会话树RSS峰值698.21–717.34MiB、Node634.43–657.68MiB、Native60.51–64.60MiB；
heap未连续测量，详见`comparison-J/comparison-summary.json`和每会话`resources.ndjson`。

最终只读Photos组件UTC19:39:27—19:41:06，**24/24精确**，原29995源及目标/SDK摘要前后未变。
准备81696.71ms，partial/sdk-inputs-incomplete；API20/24覆盖限制不改。该会话第一/编辑/撤销各目标一次重复，
不是三次冷进程，不将OS缓存未受控的初始化差异视为优化收益。

| 目标 | 版本1首次ms | 编辑后首次ms | 撤销后首次ms | 热中位/最大ms（3样本） |
|---|---:|---:|---:|---:|
| extensionWindow局部 | 18.43 | 8.67 | 7.23 | 4.40/4.81 |
| parseWant成员 | 3751.71 | 2273.96 | 2321.69 | 2054.48/2054.99 |
| want参数 | 4.88 | 4.53 | 4.20 | 4.06/4.38 |
| TAG私有常量 | 5.10 | 4.04 | 4.07 | 4.05/4.25 |

热请求Program新增0；编辑/撤销分别更新Program，不把累积计数当作每次热重建。
`photos-J-final/result.json`保留位置、精确答案、版本、逐次时长、Program计数与组件来源哈希。
这些是**协议及只读组件**结果，均非Zed UI、Windows或耐久验收。完整`pnpm check:fast`从UTC19:41:06开始，
状态以`checkfast-J-controller.json`与原始log为准，运行中不宣称全量通过。


## 仍未完成的性能迁移（与入口漏接分开）

| 位置 | 保留的实际成本/未完成事项 | 为什么本轮不宣称已解决 |
|---|---|---|
| `scope-dependency-graph.ts:189 currentNodes` | 原依赖节点、源与绑定证明组合仍需遍历 | 条目视图复用没有建立有限查询读集，试验消费DAG未产生收益 |
| `scope-module-bindings.ts:131 current`、`scope-source-boundaries.ts:63 current` | 当前派生条目的完整性与命名空间事实仍需证明 | 不能凭拓扑版本没变认定磁盘未变；需要独立证明传播设计及反例 |
| `document-store.ts:747 validateProjectMembership`及原Native成员证明 | 完整结果/全局排除路线仍观察所有成员 | 固定2文件闭包时N增长仍约55→605ms，直接证实无关成员成本未消除 |
| 缓存准入、索引发布、初始化完整资格 | 各自最终读集/版本围栏，不属于同步准备交接 | 未进行新的有限读集改造；跨await复用同步观察不安全 |

这些事项仍属NAV-REPEAT-001的剩余工作，不能将“同类同步入口已接齐”写成“所有证明消费者已摆脱全根成本”。
当前结果也不证明上述每个原始物理检查永久必要；下一步需按真实读集、排除依据及未通知变化合同逐项减少工作，
不再单以回调个数下降作为验收。不新增第二套manager，也不以watch-only替换磁盘权威。


## J完整检查发现并续修：恢复后诊断再次让路

**J不是最终全量通过版本**：UTC19:41:06—19:50:12的check:fast有801通过/1失败后停止，
全部1119输入未变；原log/控制器/归属进程停止清单保留。问题为原L3压力恢复用例的首次补全-32603。
原用例独立2次成功、第3次失败；用实际恢复完成及新诊断开始屏障后，公开原用例稳定RED。
新增等待不改故障1500ms、原1000ms grace/30s用例/15s请求期限，也不改结果断言。

失败实例PID80941、epoch3：19:47:42.675Z恢复完成；43.081Z新诊断开始；43.083Z旧等待的outgoingCalls正确完成；
43.084Z前台补全使诊断让路；44.108Z取消期限1027.50ms触发unresponsive，phase=request、Program/checker均已返回；
44.109Z排队补全-32603。不能归因OOM、Program未返回或漏掉路径证明。注入的诊断明确非协作，
这支持恢复/取消组合缺陷，不证明真实Photos在相同窗口卡死。

K修复：`DocumentDiagnostics.onDidRecover`沿现有yielded Map把恢复后的当前epoch/version标为protected重试。
Worker替换已中断工作一次，相同恢复输入不再被前台立即取消；新输入照常换代、可让路。未加重发、
恢复预算或新管理器。新公开屏障与精确1次恢复/恢复后0次unresponsive断言GREEN，类型/构建通过。
所有J性能结果保留为J；K须完成自己的针对性、串行规模/Photos/完整检查，不能偷换候选。
对应[ADR0054补充](../adr/0054-bounded-foreground-diagnostic-yield.md#2026-11-28恢复重放也承担一次中断债务)。


K扩展针对性**152/152通过，0失败/跳过/取消**，原生产Worker7项及前后台/突发/取消、
本轮9入口/事实条目/最终校验/SDK压力一起串行执行，194674.33ms。`K-targeted-complete.log`为原始记录。
冻结`frozen-candidate-K.json`1119输入与四产物：server SHA256
`5c2541c15a634c2d00bd71b01ba7638df09285e8829397c9be486fd397166117`；
semantic Worker/verifier/Native与冻结J相同。原J只变`document-diagnostics.ts`及增强公开回归，
ADR/报告另行更新；没有顺带改输入证明或超时。K最终独立序列已启动。


K最终序列的首次启动在系统资源前置采样因沙箱拒绝`sysctl vm.swapusage`退出，握手/查询0次，
属驱动权限失败。完整封存`comparison-K-setup-failure/`及`final-sequence-K-setup-failure.json`，
获准只读资源采样后用相同冻结输入/产物重启独立序列；未删除失败、改参数或修改产品。


## K最新独立性能验收（完整门禁另记）

串行规模12会话**576/576精确**；同一2项目文件依赖闭包/55总Program，2048/30000各3轮D/K交错。
同目标无修改重复9样本，中位/最大ms：

| 规模 | 版本 | 导入定义 | 成员定义 | 类型跳转 |
|---|---|---:|---:|---:|
| 2048 | D | 59.79/174.78 | 54.41/56.87 | 52.36/56.37 |
| 2048 | K | 56.25/114.68 | 53.30/55.38 | 52.62/54.87 |
| 30000 | D | 601.78/1223.85 | 597.37/605.64 | 615.37/754.33 |
| 30000 | K | 615.01/1258.75 | 597.17/621.76 | 627.98/705.25 |

源局部、参数及私有常量仍约4–6ms；完整路线无显著整体收益，约55→600ms的无关成员成本仍在。
K完整输入范围/证明未缩减；这里不把微小差异当显著优化。

真实只读Photos组件**24/24精确**，原文件和SDK摘要前后相同，准备85226.27ms、partial/sdk-inputs-incomplete。
热样本各3，来自原始/编辑/撤销同一会话，非3次冷启动：

| 目标 | 原始首次ms | 编辑后首次ms | 撤销后首次ms | 热中位/最大ms |
|---|---:|---:|---:|---:|
| extensionWindow | 18.08 | 8.81 | 7.31 | 4.14/4.48 |
| parseWant | 3909.94 | 2276.09 | 2308.97 | 2058.21/2080.47 |
| want | 5.51 | 4.49 | 4.13 | 4.37/4.42 |
| TAG | 4.73 | 4.09 | 3.97 | 4.00/4.05 |

所有热请求Program新增0；真实成员依赖Program482文件，非30K都进入Program。
J/K源输入之外的组件构建输入hash一致，K仍独立重测而不复用J数据。OS缓存未控制，不归因初始化变动。
原始逐次答案/版本/位置/阶段、进程树采样和复跑脚本在`comparison-K/`、`photos-K-final/`。
完整门禁正在运行，最终状态另记；本节不宣称UI、Windows或正式耐久。


K环境补记：macOS26.6.2（25G83）、x86_64；Node20.19.5及SDK/编译器身份如上。
30K K三会话同一时刻进程树和的1秒采样峰值712.80–721.37MiB；
Node含Worker线程650.36–659.81MiB，Native60.41–65.34MiB（各进程单独峰值，不能相加冒充树峰）。
非连续heap测量，也非采样间所有瞬时峰值的证明；资源原始轨迹完整保留。


## K完整检查补出的测试插桩迁移遗漏（非SDK构建瓶颈）

三项`retained-source-evidence`在初始化100ms左右失去Worker，随后等待10s通知超时。
真实独立Worker错误捕获`retained-sdk-hook-worker-error.json`明确为
`resident-source-read-counter.cjs:87 one actual before identity site required`，并非OOM/SDK解析缓慢。
本轮抽取模块后esbuild合法把局部变量`prepared`改成`prepared3`；旧插桩仅接受固定`prepared.directories`文本。
当前唯一真实`observedSourceIdentity(filePath, known?.stamp, this.checkpoint, prepared3.directories)`仍存在。
其抛错发生于Worker源码加载前置插桩，恢复3次后熔断属于既有预算按设计工作，不能归成产品无限重建。

保留原fixture/frozenK不变，先复制隔离fixture，只把该局部标识符匹配改为合法JS identifier，
其余调用结构及恰好1个真实before调用点断言不改。首轮2/3通过，另一项暴露计数器文件写读竞态：
`Unterminated string in JSON at position 40960`，原始`retained-sdk-hook-corrected-green.log`保留，文件名不代表结果PASS。
Worker直接truncate/write、父线程同时read产生半份JSON。隔离fixture改为同目录`.pending`写完后rename发布，
不在reader吞错/重试坏JSON，不调整任何计数或期限。独立三轮**9/9 PASS，0skip**，每轮3原公开LSP测试。
96 SDK输入、SDK/Host文本重读0、查询/最终每输入身份计数2的原断言均成立。

`retained-sdk-hook-atomic-runs.json`、三份完整log及更正fixture保留；产品四产物仍是冻结K。
当前K完整轮次继续到末尾以审计其他遗漏，再纳入正式fixture并执行最终必要检查；不把K的3失败改标PASS。


## 最终状态与复现（L：产品产物等同K）

完整K实际运行73分20秒，报告2888项：2884 PASS、4 FAIL、0skip/cancel/todo，1119输入全程不变。
四失败是三项同一SDK计数器加载失败及一项测试清单旧数量；不是四个独立产品缺陷。
Worker的真实preloader异常、原解析竞态和旧数量失败全部保留。入口总数388→393是实际新增5文件，
逐一注册检查保留并补显式断言；unit159→160、bundle206→210，其余层不变，不改成宽松比较。
首次正式复测6/7暴露该同一旧每层数量断言，修正后正式**7/7 PASS、0skip/cancel**，5476.22ms。
文件`L-migration-tooling-regression.log`和`-r2.log`均保留。

已核对只有`tests/semantic/retained-source-evidence.test.mjs`加载该计数器。
相对冻结K，最终L只改`tests/fixtures/resident-source-read-counter.cjs`与`tests/test-layer-manifest.test.mjs`；
全部产品源码和四运行产物SHA256未变。因此复用已完成K的产品/规模/Photos证据，补受影响正式用例；
**没有再跑整套L，不把分次复测改写成一次完整canonical PASS。** 合并前仍须完整`pnpm check:fast`，本轮未请求合并。
最终来源/变更范围/状态在`frozen-candidate-L.json`、`frozen-working-tree-L.patch`、`final-verification-L.json`。

```sh
export PATH=/Users/liuhui/.nvm/versions/node/v20.19.5/bin:$PATH
node --test --test-concurrency=1 tests/test-layer-manifest.test.mjs tests/semantic/retained-source-evidence.test.mjs
# 以下会重新执行整套；本次最后的正式复测仅为上面的受影响文件
pnpm check:fast
```

迁移审计结果：本轮9处同步入口已补齐；独立语法/异步生命周期不机械套用。
仍未完成的是依赖图/绑定/源码边界的全局证明消费、完整成员观察与独立完整资格读集收敛，具体位置见上表。
这决定NAV-REPEAT-001仍OPEN；“入口已接齐”不代表全量性能迁移完成。
500ms仍为软体验目标；真实UI/Windows/耐久、SDK覆盖与完整30K引用/重命名限制未关闭。
`git diff --check`通过；新手写文件≤500，legacy496/type-engine499/清单测试476；supervisor682→675为剩余债。
无提交、push、合并、部署或用户真实缓存删除；既有其他工作保留。
