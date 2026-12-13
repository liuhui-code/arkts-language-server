# 初始化 Program 不覆盖目标 → 全范围冷更新 → 业务30秒退役

日期：2026-12-04。基线 main `bb795db41484d95825c81e2e416ce9cffe8f5672`。仅诊断、公开stdio复现与建议，没有产品修改/部署/推送，没有30K或日常Zed操作。

后续[固定官方源码调研与最小方案评审](2026-12-04-program-coverage-industry-review.md)已对照经典tsserver、clangd、rust-analyzer、gopls，并补官方tsserver隔离归属/坏配置控制；没有将本报告的建议直接实施或更新ADR状态。

## 结论：存在可复现的这条路径

用户这里的 partial 是 **实际 Program.SourceFiles 不覆盖查询输入**。按这个口径，已经复现：

**初始化Program仅114个非项目输入、目标不在其中 → 稳定组不适用但根准备任务已结清 → 普通define选择共享根original范围 → 同一LS将旧SDK Program扩展到117个输入，首次载入全部3个项目源 → 构建期间仍使用30秒业务期限 → 受控挂起时Worker被退役并替换。**

这是上份[失败级联审计](2026-12-04-readiness-failure-cascade-audit.md)没有以实际Program覆盖充分展开的具体路径，**不能用根readiness或普通import反例否定**。但还不能断言用户现场一定是本次夹具中的配置图缺口：现场缺少版本、原scope和目标Program成员证据。

两个精确修正：

- 复现的共享根路径并不是先检测 `!Program.has(target)` 再决定全局回退；当前路由**没有这个覆盖准入判断**。它因稳定组不适用选择root，Host的原成员范围让下一次编译器同步自然扩张到全根。
- 本次不是全新LS，而是同一个root LS将 `oldProgram=2` 更新成117。仍然首次解析/建立三个项目源的语义状态。**复用LS/旧Program不等于目标范围已热。**

## 身份和隔离

证据 E：`.bench/program-coverage-fallback-20261204/`；归约 `analysis.json`，原始 `run-1/run-2/*/arkts-semantic-ready-coverage/{wire.ndjson,probe.ndjson,logs/server.log,stderr.log,inputs/}`。

运行冻结 `candidate-f-dist` 与bb795db本地产物相同：server SHA256 `80fc1530818b3e47085c64fe12bc0cb10a11ecfe441054c0ca59993ce224f6ab`，Worker `649a12a3290f539d147b4b02768a5ac8de7d2df65be864331e62f827f4e594b5`。其余native/编译器哈希沿前审计 `identity.json`，本轮末再次核验；Node20.19.5，ohos-typescript4.9.5-r10。合成API24 SDK，**不是用户Photos SDK**。

固定3个实际存在的项目源：

- `E/fixed/workspace/healthy/src/main/ets/Target.ets`：Target.method、run调用、instance.method，另有用于空结果控制的instance.unknown。
- `healthy/src/main/ets/Unrelated.ets`：无关类。
- `broken/src/main/ets/Other.ets`：另一模块的无关类。

各场景 Target 同文件、同字节、version1；精确定义请求为零基 `(line=2, character=10)`，答案必须是同文件 `(0,22)–(0,28)`。目标文件从未被物理删除；“缺失目标”只指它不在某个实际Program中。root成员目录一直完整、含3个源，**不是catalog partial**。SDK含common.d.ts，52个附带标准库和实际可见的61个其他声明输入构成114个非项目文件，原始文件清单全部保存。

两个配置变量分别对照：full使用API24映射，partial使用未映射SDK target但仍真实加载SDK文本；graph-gap仅给broken清单加不存在的 `file:../absent`。健康模块、目标代码与查询不变，不伪造Program或删减输入。

隔离preload只观察真实project/select/prepare/createProgram/SourceFiles；只有run-2注入一次工厂入口挂起和父端时钟偏移。所有普通时延有探针，不能当生产p50、不能与30K普通计时直接比较。

## 初始化实际留下了什么

| 对照 | 初始化末root Program及目标 | 同时留下的组实例 | 打开即查结果 |
| --- | --- | --- | --- |
| full，SDK映射完整、图完整 | root实际Program124，117 SourceFiles/3项目源，**含Target** | Healthy组Program123仍仅114输入、0项目源；没有打开兴趣时投影为空 | prepareDocument更新**组**123→128，115输入/1项目源，然后定义；没有借用root124冒称组已热 |
| partial，图完整 | root实际Program2，114输入/0项目源，**不含Target** | 未建目标组Program，有纯scope/组元数据 | prepareDocument建新组Program118，115输入/1项目源，然后定义 |
| graph-gap，SDK映射受限、broken清单依赖未决 | root实际Program2，114输入/0项目源，**不含Target** | 根图不完整，父/Worker均不给稳定组资格 | group准备返回inapplicable，普通define将root2→117，117输入/3项目源 |

这里的scope是Program根输入/依赖覆盖，与root报告的ready/partial两回事；root报告仅用于解释当前父端分支。full甚至同时存在“root覆盖目标、组不覆盖目标”的两个Program，不能只取一个进程级 `built=true`。

**来源**：[`prepareInitialSemanticContexts`](../../src/core/types/initial-semantic-contexts.ts#L26)先给root owner `documents:[], semanticRootPaths:[]`，然后同步SDK。映射不完整时:30–33只做SDK同步和纯派生，不建项目组。之后root报告构造会在[`queryWorkspaceReadiness`](../../src/core/types/type-workspace-entry.ts#L78)的hooks.prepare更新Host为全成员，但[`prepareOfficialReadiness`](../../src/core/types/typescript-semantic-readiness.ts#L226)可以在 `getProgram` 之前返回SDK-partial。因此：

1. 完整成员表里有Target；
2. Host已经收到项目文本/成员及原根范围；
3. **实际旧Program仍只含SDK输入**；
4. 父端root准备收到报告、合法结清，但没有得到“目标Program实际覆盖”的收据。

这解释了为什么“初始化任务已完成”和“查询范围已热”不能互换。没有要求把所有Program提前建好，也没有把正确的SDK语法预载判为产品故障。

## 查询为何选original范围，而非目标组准备

真实链路和行号均属bb795db：

1. [`WorkerProjectPreparation.prepare:146–150`](../../src/semantic/worker-project-preparation.ts#L146)记录当前世代根报告；SDK-partial带definition局部能力，允许尝试组准备。这里**没有检查Target是否在实际Program中**。
2. [`request:175–185`](../../src/semantic/worker-project-preparation.ts#L175)等待root后，定义尝试group.join。graph-gap的[`workerPreparationGroup:9–12`](../../src/semantic/worker-group-routing.ts#L9)因整根配置图complete=false返回undefined。
3. [`WorkerGroupPreparation.join:88–93`](../../src/semantic/worker-group-preparation.ts#L88)记录 `stable-group-unavailable` 然后正常返回；**inapplicable只表示没稳定组，但此时没有转交“共享根仍冷、还需实际准备”的需求**。
4. Worker [`runNavigationQuery`](../../src/semantic/navigation-query.ts#L20)第一次 `ports.prepare(false)`；默认 `interactiveProjectRootProfile="closure"`（[`LegacySemanticEngine:109`](../../src/semantic/legacy-semantic-engine.ts#L109)）。[`prepareInteractiveContext:110–112`](../../src/semantic/interactive-workspace.ts#L110)进入registry路由。
5. [`SemanticTypeEngineRegistry.prepareInteractive:185–200`](../../src/core/types/type-engine.ts#L185)因groups.available=false选择**原共享root owner**，没有更换全新LS。普通workspace未提供semanticRootPaths，entry还保留初始化的完整3成员。
6. [`TypeScriptHostRoots.updateSemantic / membershipHostFileNames`](../../src/core/types/typescript-host-file-names.ts#L51)中，`semanticRoots === undefined`且membershipComplete=true意味着**全部合法成员+SDK**。这里的original范围实际是全root，不是只含Target的局部Program。原范围恢复不是删除任何正确性约束。
7. [`define → definitionCandidates`](../../src/core/types/typescript-language-service.ts#L720)经[`recoverableLanguageService.synchronize`](../../src/semantic/backends/ohos-typescript/recoverable-language-service.ts#L65)，实际编译器 `synchronizeHostData`（安装源码`typescript.js:124351`）发现Host版本/根变化，执行createProgram，传入旧SDK Program。
8. 查询成功仍走 [`runPreparedSemanticQuery:83–105`](../../src/core/types/type-workspace-entry.ts#L83) 的实际输入、范围、结果与最终版本核验。此次没有 FullOperationScopeRequired，也没有定义空结果引发的第二轮回退；不能把“走原root”误称为命中了这两个特殊分支。

所以缺口是**准备收据粒度和实际查询范围不一致**，不是“官方编译器忽然丢掉已经解析好的目标AST”。图完整对照真正准备Target组后，没有上述全root更新。

## 普通时序、构建与重复对照

独立会话、同请求输入，普通样本未注入卡住，均正确定位Target.method。以下是单次观测，不是多轮中位数；Program工厂区间包含于Worker请求，后者又包含于公开请求，**不可相加**：

| 场景 | 初始化到终态ms | 打开即定义/重复ms | 首个请求窗口中的实际Program工作 |
| --- | --- | --- | --- |
| full | 3751.02 | 373.66 / 27.88 | 组prepareDocument：old123→128，291.37ms；prepare任务327.24ms；随后define26.96ms |
| partial、完整图 | 2514.09 | 182.82 / 29.76 | 组prepareDocument：new118，79.63ms；prepare任务121.37ms；随后define40.16ms |
| graph-gap | 1713.54 | 408.34 / 27.97 | **define内**共享root old2→117，315.44ms；define任务385.80ms；无prepareDocument |

重复三种均0新增Program factory。graph-gap首次实际载入3项目源；这足以证明全root冷扩张路径，不证明30K自然耗时，也不把3文件小项目的408ms外推成现场30秒。

## 30秒退役的有界证据

`run-2/graph-gap-stall`沿与普通graph-gap相同的真实入口，仅在已经匹配**define、原root范围、旧Program存在、原完整成员多于1**的createProgram入口挂起一次。控制条件只读诊断先前观察到的成员，不向产品提供新成员或新证明。

| UTC / 身份 | 实际事件 |
| --- | --- |
| 07:48:55.694，LSP PID30522 / thread1 | 创建物理语义Worker |
| 初始化终态约1549.79ms | root Program2/114输入/0项目源；Target缺席 |
| 07:48:57.134–.136 | 父端组准备inapplicable，reason=stable-group-unavailable |
| 07:48:57.147，epoch1 / 内部command2 / define | 同root engine1进入Program更新入口，oldProgram存在，原全范围；受控挂起 |
| 07:48:57.175 | watchdog：**execution-deadline、define、preparation=false、limit30000、execution31036.62ms、posted queue0.85ms** |
| 公开请求id2 | -32603 / `Request textDocument/definition failed with message: Semantic worker unavailable` |
| 07:48:58.548 / .983 | thread2创建 / recovery.complete，1份文档重放 |
| 下一公开定义id3 | 同version1恢复精确结果，3070.82ms；不是永久失败 |

测试父端performance.now在**精确(epoch1,command2) execution.started已收到**后推进31000ms；原始parent-started及control文件保留。墙钟只过去约28ms，**不是自然30秒慢构建或现场死循环证据**。产品默认值、SDK、源内容、V8、恢复窗口/次数均没改。本次只1次故障/1次恢复，不重演无界循环；之前审计的3次自动恢复/半开实验仍是独立证据。

挂起发生在包装后的工厂入口、实际编译器函数体之前，故共享progress当时是 `phase=synchronize`，Program starts/returns=1/1是先前SDK构建的累计数，不能据此说本次更新已返回或卡在具体binder。没有OOM、异常分配或自然长时间CPU栈证据。

恢复后还有重要观察：root准备再次只建SDK Program；恢复的**后台diagnose先将它扩展为全3项目源**，随后define复用。故不能仅把definition单点搬到准备域而让诊断继续承担同样冷成本，也不能把这次重试的成功解读成root prepare已经构建了全范围。

### 每段计时的归属

- 父端等待root/group共享任务、恢复、未发送的supervisor排队：不是业务执行30秒；仍可能受客户端取消/等待限制。不能保证Zed等30分钟。
- postMessage后的未执行队列：默认180秒，从sent计；不是本次触发源。
- root prepare(true) / prepareDocument **实际执行**：默认1800秒，从execution.started计；根任务完成不自动将后续冷范围扩张算作prepare。
- 普通define/diagnose/complete/高亮等已执行业务：默认30秒；references等另120秒。内部碰到新的范围/Program更新**不会重新分类或暂停这条业务时钟**。
- 取消清算、真正Worker退出/ownership故障各有独立路径。本次无客户端取消，未将排队、准备或取消超时冒充业务超时。

依据：[`semantic-worker-watchdog.ts:20–30,42–65,97–145`](../../src/semantic/semantic-worker-watchdog.ts#L20)。

## 另一个必须区别的original范围入口

`run-1/empty-answer`保持同文本及完整图，查询刻意不存在的`instance.unknown`（零基3:10，**不是用户有效方法的复现**）：

1. 目标文件已经由prepareDocument进入正确组Program118。
2. `getDefinitionAtPosition`空结果触发 [`navigation-query.ts:23–26`](../../src/semantic/navigation-query.ts#L23) 无条件definition-fallback。
3. 第二次prepare显式includeWorkspaceFiles，改用root；旧SDK Program2→120，全部3项目源，333.46ms仍在define内部；公开602.01ms、返回空集合。
4. 重复仍进入该分支，但root已热、不再构建，71.53ms。

因此“目标不在Program”不是所有original scope入口的必要条件，**空结果也不等于覆盖不足**。需要分别保存路由理由，不能通过删掉正确的全范围fallback或直接缓存空结果修复。native package身份触发的FullOperationScopeRequired是第三条独立入口，本夹具没有触发，不强行合并。

## ADR对应的实际缺口与最小建议

| ADR（状态均保持历史） | 当前保障 | 本路径未覆盖之处 |
| --- | --- | --- |
| [0062](../adr/0062-cold-worker-preparation-admission-and-deadlines.md)，Proposed/授权实施，决定1/4/5/9–11 | 当前世代root准备可共享；partial/degraded可合法结清；实际prepare1800、普通30分开 | 只结清root报告不说明下一个查询计划范围已建。不能只重跑semanticReadiness(true)：SDK-partial仍可能在getProgram前返回。新增再prepare专项因磁盘保护未实测，后半句为代码依据，非实验结果。 |
| [0065](../adr/0065-first-group-derivation-and-demand-preparation.md)，Proposed/授权实施，决定4–8及“禁止改变共享根范围” | 有稳定组时prepareDocument真实建组；不能将root/scan fallback当作组成功；返回false不缓存模块级不适用 | 目前false/inapplicable之后没有共享根的**真实范围准备**交接，业务直接接管冷工作。仅修非SDKdegraded的localCapabilities不足以覆盖本例SDKpartial+无稳定组。 |
| [0066](../adr/0066-opportunistic-highlights-and-initial-influence.md)，Proposed/授权实施，决定1/2/10/11 | 冷辅助请求null、不启动Worker/半开；平根实际显式成功后才能借驻留提示 | 辅助准入不解决显式导航/恢复诊断先建全root的问题。不得用“root任务已完成”或伪造rootWarmed/READY宣称范围覆盖。 |
| [0019](../adr/0019-stable-programs-and-request-inputs.md)，Accepted，决定1/5/6/9；[0064](../adr/0064-committed-input-query-consistency.md)，Proposed | 同owner长期LS、未知边界保守完整范围、提交输入和最终证明 | 本例保守全root范围可能为正确性必要；需要改变**工作归属和准备粒度**，不是直接取消范围/身份/新鲜度检查。 |

**推荐最小完整方向（本轮不实施）**：

1. 在现有owner内明确一个查询的**实际范围需求**：目标URI、root/组/原scope、配置/输入/Worker代次、请求能力与范围资格。区分“根报告结清”“owner已存在”“Program/checker实际覆盖该需求”。不新增第二套恢复器或使用单个全局coverage布尔。
2. 有已证明稳定组时继续现有prepareDocument。无组时先判断是否有可证明的局部owner/范围；不能从“文件存在/无import”直接推出局部安全。若只能使用原完整范围，就在原项目/世代owner中**共享一次有界的真实scope准备**，实际建立Program/checker、确认目标覆盖并走最终证明，再派发普通业务。
3. 这必须明确修订0065的“不适用后交接”边界；**不能把现有false改名成true、偷偷让group prepare回退全root**。也不能仅再发一次根readiness拿partial回执。具体可新增明确scope需求的内部prepare操作，复用0062的owner/1800秒执行监督和独立等待者取消；它是已证明缺失的实际准备，不把普通查询整体改成1800秒。
4. 对业务中途发现的必要扩范围，返回结构化的“需要准备当前范围”需求并结束当前业务命令，再由原owner合并准备后按当前输入重新执行；**不携带同步查询上下文跨await**，输入已变就重规划/拒绝过期答案。限制到一个明确后继，不做同版本无界global fallback循环。
5. 缺文件、无合法source owner、当前范围证明失败、真实Program构建异常分别处理。no-ready/覆盖未准备不设永久拒绝；输入/配置/世代修正后可重试。真正不返回仍按prepare绝对截止退役，恢复预算不变。
6. 后台诊断如遇同一冷范围，加入同一准备需求或延后兴趣，不能另在30秒诊断内重建；保持0062的后台来源与half-open约束。机会式高亮在此期间仍及时null，不加入冷准备。
7. 定义空结果只有在已有覆盖/排除证明支持时才能当作最终空结果；未知边界仍可请求完整scope准备。不能简单删除第二次fallback、忽略未加载的ambient/包身份或截断正确结果。

这样可以保留完整范围和最终正确性，同时避免本次已确认的全局冷工作混在普通30秒内。**不能承诺冷准备更快、Zed首请求一定不先取消、或真正卡住不再退役。** 全scope准备需求的参数/成功回执、失败清算和输入一致性须有公开RED/GREEN，不能只改方法分类或期限。

## 下一步可证伪验收与现场缺口

- 同Target，完整图/无适用组、root覆盖/组覆盖不足四种组合；记录每个owner实际SourceFiles。合法完整答案保持，未准备范围在真实prepare内构建，define仍30秒。
- 同root多等待者/不同URI和不同scope、单等待者取消/全员取消、准备中输入/配置变化、旧世代迟到；每次正确性证明属于当前job，准备不能永久挂起或污染新代。
- root报告partial但实际范围已建可复用；重复定义0冷构建。合法空结果与必须扩范围分开测试。准备仍不包含目标时不给成功，不靠循环查询重试蒙混。
- 后台diagnose与显式定义同时需要冷原scope，只做一份准备，辅助HL不抢半开；真正prepare超限仍退役、连续故障仍受预算约束。
- 需要真实现场：安装/运行提交与产物哈希，初始化root/组Program owner和实际目标成员，原scope合法根数量/配置图资格，具体fallback理由，Host/Program版本、oldProgram、sent/started/phase/terminal及watchdog和退出证据。仅日志写partial、RSS高或30秒不能定位到本例分支。

## 复现与未完成项

```sh
NODE=/Users/liuhui/.nvm/versions/node/v20.19.5/bin/node
COVERAGE_RUN=review-new COVERAGE_MODES=full,partial,graph-gap,graph-gap-stall,empty-answer "$NODE" .bench/program-coverage-fallback-20261204/run.mjs
python3 .bench/program-coverage-fallback-20261204/analyse.py
```

脚本拒绝覆盖旧证据，保留原1GiB磁盘保护；无2048MiB测试RSS停线，不改产品内存/超时。首次run-1的stall选择器错误地要求查询workspace重复附带完整membership，实际Host已经持有原列表，未命中注入、驱动超时；此原始driver-error保留，不算产品失败或超限复现。run-2用此前真实观察到的同engine成员记录定位，成功匹配确切epoch/id，未改变产品成员。分析脚本对构造期context=null的归约错误也已修正，不重跑产品掩盖历史。

额外`run-3 graph-gap-reprepare`在会话开始前触磁盘661MiB/1GiB保护，0查询，见resource-stop.json；没有因此扩展清理或修改保护。已有核心对照/受控截止证据完成，不需要以未测的再prepare实验代替它们。本次E仅约4.2MiB，不能把系统余量变化归因于本夹具。

所有会话最后显式正常shutdown，未终止无关进程。无自然30秒/OOM/恢复预算耗尽新复现；无真实Zed/UI、无30K或Windows数据，无新全量门禁结论。源码、日常安装和既有失败证据未改；当前建议未实施。
