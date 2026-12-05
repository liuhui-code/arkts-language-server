# 单模块失败是否级联到整个语义服务：bb795db 实证审计

日期：2026-12-04。仅诊断、隔离公开 LSP 验证和文档记录；没有产品修改、部署、合并或推送。

后续补证：[实际Program覆盖与original范围期限](2026-12-04-program-coverage-and-original-scope-deadline.md)。
用户所说partial特指SourceFiles不含目标，不是根readiness；已复现初始化SDK-only Program在无稳定组时由define扩成全root，
并以有界工厂挂起确认落在30秒业务时钟、触发Worker退役。此具体路径成立；本页的普通import/其他能力反例不能否定它。

## 结论

用户提出的整条链**不普遍成立，但其中有真实的粗粒度耦合和准备准入缺口**。不能用“一个 import 未决导致所有文件每次重建并最终退出”概括当前实现。

1. 普通源码 import 未决：配置语义图仍完整；根报告 degraded，健康组依然被实际选中，定义/补全/引用精确，重复定义不重建 Program。
2. 单模块配置不可解析或清单本地依赖未决：配置图的完整资格按根收紧，确实会让同根全部稳定组不可选；查询改用长期共享根或引用 verifier，**并非所有方法每次新建 Program**。另一个根的图不受污染。
3. 确认两个不同缺口：
   - **非 SDK degraded 的组准备准入缺口**：父端不给健康组发准备，Worker 却仍能选择它；换代后新组冷 Program 可进入普通 definition 的 30 秒执行预算。热高亮也可能持续被父端返回 null。
   - **首次完整 SDK 的全组预热异常耦合**：某组预热持续抛错，会让整个根的 prepare 失败，健康模块的前台请求等待同一失败准备而报错。移除异常后，同会话、同文档版本可恢复；没有永久卡死，也没有自动消耗 Worker 恢复预算。
4. **真正不返回/Worker 致命退出**才进入监督退役与恢复。恢复熔断停止语义恢复，**不是执行整个 LSP 的 process.exit**；同物理 Worker 的其他根会连带不可用。输入改变、频率窗口允许且显式需求到来时可半开恢复。

以上是小夹具/受控故障结论，不是已证明用户 Zed 现场的同一根因，更不是 30K OOM 修复结论。

## 固定身份、证据与测量边界

- 源码：本地 main `bb795db41484d95825c81e2e416ce9cffe8f5672`；本轮起点 origin/main 同提交。
- Node：v20.19.5。冻结运行目录：`.bench/initialization-navigation-20261203/candidate-f-dist/`，与当前 main 的本地产物逐项哈希相同。
- server SHA256：`80fc1530818b3e47085c64fe12bc0cb10a11ecfe441054c0ca59993ce224f6ab`。
- semantic Worker：`649a12a3290f539d147b4b02768a5ac8de7d2df65be864331e62f827f4e594b5`。
- native：`800e66281afb57afe4c129a17923b7778fbd0fbf4cf817d2f591caa4685bc07c`。
- 实际编译器：ohos-typescript 4.9.5-r10，安装的 `typescript.js` SHA256 `af9e3c4689e3250de1d869b219abb76081c6ea1d3df81bd6b8f6a74c3174b6bc`。
- SDK：隔离合成 API24 SDK，1 个 `common.d.ts`，运行产物附带标准库；编译器还实际加载仓库可见的 `@types/node`。**不是 Photos 的真实 SDK**，不能据此证明缺失 ArkUI/API 可用。
- 统一证据目录 E：`.bench/semantic-failure-chain-20261204/`。身份见 `identity.json`；逐操作归约见 `operations.json`、`operations.csv`；会话/时钟核对见 `analysis.json`。
- 没有操作日常 Zed、没有重开 30K、没有重新运行完整门禁。上轮 3066/3066 是合入候选历史证据，不算本轮新增检查。

每个 LSP 会话是实际子进程、Content-Length stdio；`wire.ndjson` 保留完整公开 ID/参数/响应，`probe.ndjson` 观察真正经过的 parent/Worker/编译器入口。探针通过隔离 preload 包裹冻结产物的唯一签名，不改磁盘产品产物；普通时延另有无探针对照。

`Program factory` 指真实 `createProgram` 调用：有 oldProgram 是更新，不等于重读/重解析所有输入；`createLanguageServiceSourceFile` 计数只覆盖该工厂，不能冒称所有增量 parser 工作。主 Worker 和引用 verifier 分开统计。每个公开请求窗口可能包含后台诊断/准备，`operations.json` 的 job 字段区分归属，不能将窗口内全部工作归给业务方法。

## 先区分四层状态和两个“图”

| 对象 | 当前实现中的含义 | 不能推出什么 |
| --- | --- | --- |
| Harmony 配置语义图 | 模块、target、清单依赖和组边界；`status/complete/units` | 不读取每个源码 import 的解析成败，不等于 Program/checker 或根 READY |
| 源码 operation-scope 图/派生 | 当前 owner 的源角色、影响范围、组查询选集及排除证明 | 有此图不等于所有组已有 Program，不自动授予完整引用资格 |
| 根 readiness 报告 | 完整成员、SDK/后端、配置图、Program 及依赖输入的全局资格 | degraded 不是“所有局部查询禁止”；READY 不是“没有语法/类型错误” |
| 组/文件 | 稳定 group owner、实际 Program/checker 驻留与本次文件版本/输入证明 | 父端 group hint 或“曾准备”不是当前结果新鲜度/完整性证明 |

根报告的 SDK 检查在配置图和依赖检查之前：`typescript-semantic-readiness.ts:223–271`。因此同一未决源码在 SDK 未证明时可能先显示 partial，而不是 dependency degraded；这不是故障消失。文件级最终证明仍在 `type-workspace-entry.ts:83–143` 执行，拒绝 current-program-inputs-unproven / inputs-changed-during-preparation，不要求所有根报告必须 READY。

### 当前源码调用链索引

下列行号均属于固定 bb795db，不是测试 preload 的行号：

| 层次 | 文件 / 函数 / 起始行 |
| --- | --- |
| 公开定义 / 高亮 | [`src/lsp/register-navigation.ts:6`](../../src/lsp/register-navigation.ts#L6) `registerNavigationCapabilities`；[`register-document-highlights.ts:7`](../../src/lsp/register-document-highlights.ts#L7) `registerDocumentHighlights`；[`semantic-request-runner.ts:98`](../../src/lsp/semantic-request-runner.ts#L98) 请求runner |
| 父端准备和路由 | [`src/semantic/worker-project-preparation.ts:131`](../../src/semantic/worker-project-preparation.ts#L131) `prepare`、`:158 request`、`:213 wait`；[`worker-group-routing.ts:6`](../../src/semantic/worker-group-routing.ts#L6) `workerPreparationGroup` |
| 物理Worker / 队列监督 | [`src/semantic/semantic-worker-host.ts:89`](../../src/semantic/semantic-worker-host.ts#L89) `supervisor`；[`semantic-worker-supervisor.ts:644`](../../src/semantic/semantic-worker-supervisor.ts#L644) `#settleRequest`；[`semantic-worker-watchdog.ts:97`](../../src/semantic/semantic-worker-watchdog.ts#L97) `check` |
| Worker实际命令 | [`src/semantic/semantic-worker-runtime.ts:252`](../../src/semantic/semantic-worker-runtime.ts#L252) `answerRequest`；[`navigation-query.ts:14`](../../src/semantic/navigation-query.ts#L14) `runNavigationQuery`；[`interactive-workspace.ts:71`](../../src/semantic/interactive-workspace.ts#L71) `prepareInteractiveContext` |
| 图 / 稳定组 / 长期owner | [`src/project/harmony-semantic-graph.ts:16`](../../src/project/harmony-semantic-graph.ts#L16) 配置图构造；[`src/core/types/semantic-groups.ts:111`](../../src/core/types/semantic-groups.ts#L111) `available/select/prepareInitial/all`；[`type-engine.ts:185`](../../src/core/types/type-engine.ts#L185) `prepareInteractive/prepare` |
| 初始化 | [`src/semantic/project-readiness.ts:24`](../../src/semantic/project-readiness.ts#L24) `prepareProjectReadiness`；[`src/core/types/initial-semantic-contexts.ts:9`](../../src/core/types/initial-semantic-contexts.ts#L9) `prepareInitialSemanticContexts`；[`src/semantic/coordinator/initial-preparation.ts:15`](../../src/semantic/coordinator/initial-preparation.ts#L15) `InitialProjectPreparation.run` |
| 官方LS / 最终证明 | [`src/core/types/typescript-language-service.ts:280`](../../src/core/types/typescript-language-service.ts#L280) `prepare`、`:720 define`；[`typescript-semantic-readiness.ts:223`](../../src/core/types/typescript-semantic-readiness.ts#L223)；[`type-workspace-entry.ts:83`](../../src/core/types/type-workspace-entry.ts#L83) `runPreparedSemanticQuery` |
| 编译器同步/异常结清 | [`src/semantic/backends/ohos-typescript/recoverable-language-service.ts:35`](../../src/semantic/backends/ohos-typescript/recoverable-language-service.ts#L35) retire与同步；实际安装编译器 `node_modules/typescript/lib/typescript.js:124351 synchronizeHostData`，版本/哈希见上 |
| 引用控制路线 | [`src/semantic/references/reference-search-planner.ts:31`](../../src/semantic/references/reference-search-planner.ts#L31) planner；[`reference-verifier-worker-runtime.ts:55`](../../src/semantic/references/reference-verifier-worker-runtime.ts#L55) `runJob`新LS；[`reference-query-cache-proof.ts:17`](../../src/semantic/references/reference-query-cache-proof.ts#L17) `referenceNamespaceKey` |
| 故障恢复/半开 | [`src/semantic/semantic-worker-failure-recovery.ts:48`](../../src/semantic/semantic-worker-failure-recovery.ts#L48) `healthy/admit/workerFailed`；[`semantic-worker-recycle.ts:129`](../../src/semantic/semantic-worker-recycle.ts#L129) `recover` |

## 每个箭头的判定

| 用户链条 | 成立条件与当前代码 | 反例和实际证据 |
| --- | --- | --- |
| 单模块失败/未决 → 整图 degraded/不 READY | 根完整依赖检查会因源码 2307 返回 dependency-inputs-incomplete；配置图在一个模块 scope 不可用时直接 unavailable/0 units，或缺 manifest/local dependency 时 complete=false。见 `harmony-semantic-graph.ts:22–50,92–155`、`typescript-semantic-readiness.ts:230–271`。 | **源码图/配置图/根报告不是同一状态**。缺 `./Dependency`：图 ready/complete/3 units，根 degraded。辅助文件普通语法错误：根 READY。无 Harmony 配置：图 unconfigured，根仍可 READY。普通解析恢复不等于编译器抛异常。见 formal/environment。 |
| 图/根不 READY → 所有文件无稳定组 | **配置图**不完整时同根父端 hint 和 Worker group 都全局拒绝：`worker-group-routing.ts:6–13`、`semantic-groups.ts:111–144`。 | **根 degraded/SDK partial 本身不撤销配置图稳定组**。source-unresolved 三模块仍选择带 operation-scope 的 group；SDK partial 也可按组准备。配置异常只影响对应 root，two-root-graph-1 的另一根保持稳定组。 |
| 无组 → 所有查询 fallback 并重建 Program | 无组会在 `type-engine.ts:185–200` 选共享根；引用还可能走 planner/verifier，后者每 job 新 LS/Program。 | 共享根经过原 coordinator/lease，不是每次新建。坏配置/清单的健康定义首次构建、重复 0 factory；无配置根首查也可 0 factory。source-local 能力另有快速路径；本实验的 `.method` 是真实成员查询，未用局部变量快捷结果。引用 verifier 是成立的局部反例：某些重复引用仍每次构建。 |
| fallback/构建 → 30 秒 → 替换 Worker | **实际业务已开始执行且 30 秒仍不结清**时成立；引用等为 120 秒；真实 prepare 为 1800 秒；另有 posted queue 180 秒、取消清算等独立触发。见 watchdog。 | fallback、degraded、返回错误本身不触发恢复。普通矩阵全部无 watchdog/恢复；一组 prepareDocument 抛错只返回请求错误，下一次可成功。高亮准入 null 不派发，自然也无业务 30 秒计时。 |
| 次数达阈值 → 退出 | 180 秒频率窗口及累计 3 次自动恢复约束耗尽，会 retire 当前物理 Worker，停止自动语义恢复。 | **不等于整个 LSP 退出**。有界实验 1 次 exit17 + 3 次执行挂起后，4 个物理 Worker、3 次自动恢复，父 LSP PID24362仍存活；新输入+窗口允许+显式查询半开创建第5个 Worker，两个根重新精确返回。最后人为正常 shutdown/exit0。 |

## 小型隔离公开 LSP 矩阵

固定物理路径：`E/fixed/workspace/`。三个查询文件始终同字节、文档 version=1：

- `healthy/src/main/ets/Main.ets`：独立 Healthy.method。
- `consumer/src/main/ets/Main.ets`：依赖 Broken，并执行 `new Broken().method(value)`。
- `broken/src/main/ets/Main.ets`：自身 method 使用 `./Dependency` 导入的 depValue。
- 辅助 `broken/src/main/ets/Dependency.ets`：存在时共4个项目源，不存在时3个；改的是辅助输入或配置，不改上述3个查询文件。

三个查询文件 SHA256（依序）：`be0de8b8…fd1d4`、`8b2f24b4…69549`、`a2a43249…cfe6`；完整值见 analysis.json。固定调用 `instance.method(1)`：Healthy 在零基行2，其余行3；定义/引用/高亮字符10，补全字符9。预期返回自身方法声明；Broken 引用还必须包括 Consumer 的跨模块调用。另有 Consumer→Broken 定义单独核验。

每种场景四个独立会话，以不同方法作为 didOpen 后第一请求；该方法重复一次，再测其余三种各两次。初始化终态后打开，第一请求不先做其他跳转；完整 SDK 初始化本来就可能已预热组，不能称这些全是进程/Program 全冷。顺序、ID、位置、输入快照保存在各会话 wire/inputs。HL 冷 null 单列，不计精确语义答案。

| 场景 | 根 / 配置图 | 健康、依赖故障组的 Consumer、故障所在 Broken 的成员查询 | 高亮 / 路由 |
| --- | --- | --- | --- |
| 正常 | ready / ready,true,3 | 三者定义、补全、引用精确 | 稳定组；热高亮精确 |
| 源码依赖缺失 | degraded dependency-inputs-incomplete / ready,true,3 | 三者成员结果仍精确，跨模块定义精确；不是保证丢失依赖符号完整 | 稳定组；**三模块热高亮仍 null**，不是全部 fallback |
| 辅助源码语法错误 | ready / ready,true,3 | 三者成员结果精确，Program 可返回 | 稳定组；不将语法错误当真正 compiler exception |
| 清单本地依赖缺失 / 缺模块清单 | degraded project-graph-incomplete / ready,false,3 | 三者成员结果仍精确 | 共享根/保守引用；冷 HL null，前台成功后可精确 |
| 单模块 build-profile 语法非法 | degraded project-graph-incomplete / unavailable,false,0 | 已完成会话三者成员结果精确 | 全根无稳定组，持久共享根；部分 HL-first 会话因磁盘保护只保留前缀 |
| SDK target 未映射 / SDK 路径缺失 | partial sdk-inputs-incomplete / ready,true,3 | 三者局部成员结果精确；不证明不存在的 SDK API 可解析 | 稳定组可 prepareDocument；冷 HL null、热 HL 精确 |
| 无根配置 | ready / unconfigured,false,0 | 三者成员结果精确 | 共享根复用；不能由“图 unconfigured”推根不 READY |
| Broken 按需构建受控抛错一次 | SDK partial / 完整图 | 定义-first、补全-first 两会话在 Broken 当次报 -32603；重试及其他模块可用 | 没有 Worker 换代；异常可能被后台 prepare 先遇到，不能把每会话等同前台报错 |

覆盖归约：formal/supplement/verifier/environment/ordinary 共 **56个会话条目、1276个查询响应**。1187个有精确位置/范围或模块专属补全标签断言；65个 null 单列；2个受控构建错误；依赖符号专项22条分别记录实际解析/局部别名与结果，不冒称全部外部完整。没有 mismatch。formal 的9个磁盘保护会话（含零查询和一个部分会话）保留，**不宣称56会话全绿**；后续独立补测不覆盖或删改原失败。校准旧文本未混入此统计。

缺失依赖专项无探针样本：depValue 定义返回本文件 import alias，不是不存在的 Dependency 导出；引用仅本文件 import+使用。依赖存在对照定义指向 Dependency，引用含导出+import+使用。不存在的导出没有被伪造成成功解析。额外 publishDiagnostics 专项因运行前磁盘保护未执行，不能声称实测某条语法诊断。

### 有/无探针时延与实际构建

下表为 definition-first 的健康模块，**单样本非中位数，也不外推30K**：

| 样本 | 首次 / 重复 ms | 请求窗口的主 Program factory 首次 / 重复 | 解释 |
| --- | --- | --- | --- |
| 正常，带探针 | 469.48 / 34.65 | 1 / 0 | 首次为 oldProgram 更新；SourceFile 工厂0 |
| 缺源码依赖，带探针 | 422.63 / 35.34 | 1 / 0 | 同样选稳定组，增量更新；没有全面重解析 |
| 缺清单依赖，带探针 | 985.46 / 19.93 | 1 / 0 | 首次共享根新 Program；重复复用 |
| 坏模块配置，带探针 | 999.87 / 18.05 | 1 / 0 | 同上；不能说每次 fallback 都重建 |
| SDK partial，带探针 | 160.72 / 24.86 | 1 / 0 | 新组 Program 位于 prepareDocument |
| 正常，无探针 | 357.34 / 19.04 | 未测 | 同文件/输入；不能用较快的普通样本反推探针各阶段成本 |
| 缺源码依赖，无探针 | 339.88 / 20.18 | 未测 | 局部可用和性能与全根状态分离 |
| 缺清单依赖，无探针 | 777.45 / 14.94 | 未测 | 同上 |

引用有独立、真实的重复 Program 成本。`verifier-supplement-1` 的 healthy references-first 对照如下，均精确返回完整夹具引用：

| 状态 | 首次 / 重复 ms（探针） | 主 Program factory | verifier Program factory（首次 / 重复） |
| --- | --- | --- | --- |
| ready | 494.03 / 121.04 | 1 / 0 | 0 / 0 |
| 缺源码依赖 degraded | 169.23 / 84.13 | 0 / 0 | 0 / 0 |
| 缺清单依赖 degraded | 1938.83 / 1169.35 | 0 / 0 | 2 / 2 |
| 坏模块配置 degraded | 1369.26 / 644.08 | 0 / 0 | 1 / 1 |
| SDK partial | 2042.05 / 1167.02 | 1 / 0 | 2 / 2 |

两个 verifier job 分别为 definition anchor 与 references 验证。线程可复用，但 `reference-verifier-worker-runtime.ts:48–71,130–139` 每 job 创建/释放 LS，Program 不跨 job 留用。planner 在完整图上按语义单元，否则保守切分（`reference-search-planner.ts:31–81`）。这条安全控制路径确实可能慢，**不消耗语义 Worker 自动恢复计数**。

结果缓存与 Program 复用不同：此 SDK-partial 样本 trace 为 `references.cache.ineligible: query-coverage-unproven`，还出现 candidate-ineligible；不是“只要非 READY 就关闭所有缓存”。`reference-query-cache-proof.ts:17–25` 允许 READY、合资格 SDK-partial或独立 programInputs 证明，但仍要求覆盖、命名空间与当前输入证明。没有覆盖证明不可硬缓存完整结果。

## 确认的两个耦合缺口

### A. 非 SDK degraded：实际组存在，但父端拒绝组准备

完整链：`register-navigation` → `SemanticRequestRunner` → proxy.documentRequest → `WorkerProjectPreparation.request` → root wait → group join/admission → Supervisor → Worker navigation-query → prepareInteractive → group/root coordinator → 官方 LS/Program/checker → 输入/范围终检 → 公开响应。

关键位置：`worker-project-preparation.ts:39–43,146–149,179–181` 仅在 root READY 或 availableCapabilities 含 definition 时给组准备准入。普通 source-unresolved degraded 没有该列表。`worker-group-routing.ts` 和 Worker `SemanticGroups` 却仍可给出真实健康组。

`generation-1` 保持同 root、URI、文本、version1，先正常查询，再受控 Worker exit17，比较 SDK API24 与 unmapped alias：

| 状态 | 换代后实际事件 | 重复定义 / 热高亮 |
| --- | --- | --- |
| 非SDK degraded | 当前世代 root semanticReadiness 实际执行；随后健康组 engine121，**define 内 oldProgram=null → Program122**；prepareDocument=0 | 重复0 Program factory、精确；HL null且无Worker派发 |
| SDK partial | 当前世代 root 准备完成；健康组 engine119，**prepareDocument 内 oldProgram=null → Program120**，随后 define | 重复0 Program factory、精确；HL精确3范围 |

因此不是 ADR0062 的“首次失败意图丢失”原路径重新出现：根准备没有被漏掉，**局部组准备被 root 报告的能力门槛挡住**。真实冷组若超过30秒，才可能继续走用户链的监督后半段；本小夹具没有自然超过30秒。

高亮的持续 null 同源于此准入错配：根 incomplete、稳定组存在但没有父端组成功回执；`rootWarmed` 又只允许无 group hint 的共享根（:195–200）。即使完整 SDK 初始化确已建过该组，父端也没有可消费的组收据。null 是安全退让，却损失已可用的热高亮。不能用 fake READY 或放行冷高亮修复。

### B. 首次全组预热：一个真正异常阻断根 prepare

`initial-semantic-contexts.ts:25–36`：SDK不完整只准备SDK/派生；SDK完整则走 all groups。`semantic-groups.ts:126–137` 串行准备，没有每组隔离；`project-readiness.ts:35` 在根报告构造前调用它。任何抛错都会打断整次根准备。`InitialProjectPreparation.run:18–27` 仅在返回报告后消费初始完成；异常没有完成凭据，下一前台真实请求会重试，而不是永久记为已准备。

`initial-exception-2` 在**实际 createProgram 工厂执行前**，仅对 Broken组 semanticReadiness 注入普通 Error，持续到人工撤销；不是声称真实 `.ets` 语法错误会这样抛。公开结果：

- startup `arkts/semanticPreparation phase=failed`，不是带 degraded 报告的 complete。
- Healthy version1 的定义两次：793.35/782.60ms，补全759.83/755.03ms，引用1610.99/1531.00ms，均 -32603 / Semantic worker request failed；未走到 Healthy 实际业务。
- 高亮两次1.59/1.10ms，null、无业务派发。
- 期间10次 root preparation started、9 failed；引用包含额外准备读，不能把次数直接当六个独立用户操作或六次Worker重启。
- 撤销注入，**不编辑查询文件、不推进文档版本、不重启 Worker**：下一定义1651.30ms精确返回；prepare:false 实际读回 READY。
- 全程1个物理Worker、0 recovery/0 watchdog；父端存活，最后主动关闭exit0。

这证明初始化聚合的故障隔离不足，**不证明未修复的Registry租约泄漏**：本次故障在工厂前，不能涵盖半构建后释放。任意 ownership/不可恢复异常也不能直接 catch-and-continue。

## 期限、次数与跨根传播的实证

`semantic-worker-watchdog.ts:20–30,42–65,97–145`：

| 区间/事件 | 默认与起点 | 本轮核对 |
| --- | --- | --- |
| 父端等待共享根/组prepare、恢复、未派发排队 | 不属于普通业务执行30秒；客户端可能自行先取消 | 分别记录 preparation.wait 和实际发送/started；不承诺端到端只等30秒 |
| 已post但未started | 默认180秒队列，按原非prepare执行上限max | sent在host.send；从execution.started之前计 |
| 实际root prepare(true)/prepareDocument | 1800秒，从父端接收started计，不活动无限续期 | 与ADR0062一致；本轮不改默认、不等待30分钟 |
| define/complete/HL等实际业务 | 30秒，从started计 | references/rename/incomingCalls另为120秒；HL准入null没有此命令 |
| 取消/异常 | 独立取消清算及普通错误终态 | 合法错误在supervisor:644–665结清；不直接触发workerFailed |

`generation-1/two-root-budget`：保留产品所有默认阈值；采用既有 unresponsive-semantic-worker fixture 制造 checker 同步不返回，**仅测试父端 performance.now 每轮+31000ms**，Date.now恢复窗口另控。不是自然30秒用户样本。事后按**epoch+内部commandId**核对真实 started，而非公开请求ID：

| epoch / command | UTC真实started → watchdog | 执行ms / posted队列ms | 当时Program / checker计数 |
| --- | --- | --- | --- |
| 3 / 5 | 06:37:16.529 → 16.566 | 31036.05 / 0.46 | Program7/7，checker8/7 |
| 5 / 2 | 06:37:21.798 → 21.935 | 31136.39 / 1168.38 | Program5/5，checker5/4 |
| 7 / 2 | 06:37:27.649 → 27.753 | 31103.98 / 1167.38 | Program5/5，checker5/4 |

均 `reason=execution-deadline, preparation=false, executionLimitMs=30000, queueLimitMs=180000, phase=checker`。计数是**Worker累计值**，第一轮挂起公开请求窗口 Program factory=0，不能把7/7当本次重建7次。Program均返回也不能推断checker完成，反之 observed=false不能指定某个卡点。

本次驱动等待started曾仅匹配内部ID，存在跨epoch误匹配风险；事后 analysis.py 已对三个实际(epoch,id)及开始时offset=0/31000/62000逐项断言通过，实际触发均是目标执行期限，不以驱动意图代替事实。原日志与驱动缺陷保留。

完整恢复序列：exit17 → 自动恢复1；checker超限 → 自动恢复2；再次超限 → 自动恢复3；再次超限 → `recovery.stopped automaticRestarts=3`、退役不再替换。物理线程数先后1→4；另一个READY根此时也返回 -32603 / Semantic worker unavailable。辅助高亮null且不创建线程。同输入即使Date.now越过181秒仍不恢复；version2的真实didChange +显式定义才 half-open，创建第5线程，两个根均精确返回。父LSP始终存活，最后shutdown由驱动发起。

源码依据：`semantic-worker-failure-recovery.ts:48–106` 的healthy仅在权威inputRevision超过失败revision时清累计自动数，普通一次成功不清零；半开需要显式、输入已变及窗口可用；`semantic-worker-recycle.ts:126–165` 退役/重放，不退出父LSP。OS/V8真实进程致命OOM可能有不同后果，本轮没有复现，不混称熔断。

同根/跨根：`two-root-graph-1` 的A根配置图不完整、B根READY/完整图；A共享根、B稳定组，查询都精确。配置资格按root隔离。但 `semantic-worker-host.ts:89–125,224–286` 多个root supervisor共享一个物理Worker，所以真实物理失败和当前恢复预算影响多个root；独立root不等于独立同步编译进程。

## 与ADR逐条对照及最小修复边界（未实施）

| ADR与状态 | 已兑现的约束 | 当前缺口 / 允许的最小下一步 |
| --- | --- | --- |
| [0019](../adr/0019-stable-programs-and-request-inputs.md)，Accepted，实施/性能IN_PROGRESS；决定1/4/5/6/9 | 稳定owner、长期Program、完整安全回退；degraded不必重建；verifier安全控制路径保留 | 不完整配置图统一回退是保守设计边界，不可简单删complete门槛。单组首次预热异常的根级耦合需补隔离决策及清算证明，不吞任意异常。 |
| [0062](../adr/0062-cold-worker-preparation-admission-and-deadlines.md)，Proposed/授权实施；决定1/4/5/8–11 | 首次失败保留意图；当前世代根准备共享；partial/degraded可结清；准备1800与业务30/恢复窗口分离 | 根准备已执行，冷**组**仍可漏prepare。修复应复用原owner而非新增全局READY门闩或把业务改1800。 |
| [0064](../adr/0064-committed-input-query-consistency.md)，Proposed/授权实施；决定1–6/10 | 默认提交输入、strict-disk边界、已知变化失效、最终证明保持 | 本轮没有发现“degraded令每次磁盘全扫”的普遍因果。准备/驻留资格不能替代当前输入/覆盖证明，不能为局部可用跳核验。 |
| [0065](../adr/0065-first-group-derivation-and-demand-preparation.md)，Proposed/授权实施；决定4–9及P2边界 | SDK-partial局部组按需准备、共享任务、true实际Program/checker回执、false不缓存 | 六类前台局部业务的组准备不应仅由全根READY/SDKpartial授权；由当前目标真实owner/能力和实际prepareForQueries证明准入，失败保留局部原因及可重试状态。引用须独立保证全范围，不能照搬局部definition资格。 |
| [0066](../adr/0066-opportunistic-highlights-and-initial-influence.md)，Proposed/授权实施；决定1–4/10/11 | 冷HL及时null、不建Worker不抢半开、实际热结果仍最终核验 | 非SDKdegraded且稳定组已驻留时缺父端收据，热HL永久null。应交接真实组准备/驻留事实，受root/配置/世代/文档/任务围栏；不能直接给冷高亮权限或伪造READY。 |

优先建议：

1. 修正**局部组准入和成功收据**：非SDK根degraded不自动拒绝独立健康组；Worker实际owner、Program/checker与输入终检仍是权威。公开RED要求换代后冷组在prepareDocument内建立、普通业务仍30秒、热HL精确、无关模块不被假授全局完整资格。
2. 明确首次**root基础准备 / 单组预热 / 全根完整证书**三个结果的边界：可安全清算的局部预热失败记录在组，不应阻止已证明健康组使用；root不齐仍诚实partial/degraded/未完成全局资格。真实共享SDK/配置/owner故障继续根级或Worker级失败；半构建异常必须先证明lease清算，不能大catch后继续。
3. 配置图需要局部故障隔离时，单独设计逐unit资格和未知边/全局影响的保守域；不能丢掉坏模块就声称全图complete或引用完整。最小本轮诊断不实施这项架构改变。
4. verifier重复Program/覆盖缺失另按原引用迁移路径解决，保持最终完整性；它解释某些引用慢，不解释普通健康定义重启。保留真正挂死的监督和恢复预算，不增大阈值、不重置故障计数掩盖问题。

## 复现命令与证据索引

以下命令仅在隔离目录中运行；每轮用新的CHAIN_RUN，脚本拒绝覆盖旧证据。先保留1GiB磁盘余量；不删除日常缓存。诊断NODE_OPTIONS会写同步日志，时延不要与普通样本混算。

```sh
NODE=/Users/liuhui/.nvm/versions/node/v20.19.5/bin/node
CHAIN_RUN=review-normal-new CHAIN_SCENARIOS=baseline,source-unresolved,manifest-unresolved "$NODE" .bench/semantic-failure-chain-20261204/matrix.mjs
CHAIN_RUN=review-plain-new CHAIN_OBSERVE=0 CHAIN_LANES=definition CHAIN_SCENARIOS=baseline,source-unresolved,manifest-unresolved CHAIN_DEPENDENCY_QUERIES=1 "$NODE" .bench/semantic-failure-chain-20261204/matrix.mjs
CHAIN_RUN=review-initial-new CHAIN_ALL_METHODS=1 "$NODE" .bench/semantic-failure-chain-20261204/initial-exception.mjs
CHAIN_RUN=review-generation-new "$NODE" .bench/semantic-failure-chain-20261204/generation.mjs
CHAIN_RUN=review-two-roots-new CHAIN_MODES=two-root-graph "$NODE" .bench/semantic-failure-chain-20261204/generation.mjs
python3 .bench/semantic-failure-chain-20261204/analyse.py
```

- `formal-1`、`supplement-1`、`environment-supplement-1`：状态/四方法/故障组/消费者/独立组；原保护失败不删。
- `verifier-supplement-1`：main与verifier实际Program及job分开。
- `ordinary-1`：无探针34查询×3场景、未决符号真实返回；构建计数未测。
- `generation-1`：换代前后同版本组、2roots、业务超限、预算/半开；`execution.json`及每mode的wire/probe/stderr/parent-started。
- `two-root-graph-1`：只影响本root配置资格的对照。
- `initial-exception-1/2`：首次全组预热异常/同版本恢复；2含四方法。
- `syntax-diagnostic-1`：磁盘保护前置终止、零查询，明确未测。
- `analysis.json` / `operations.json` / `operations.csv`：逐次原始证据的可追踪归约，包含请求参数、输入版本、路径、工厂次数/oldProgram、job/线程与路由；旧探针未覆盖verifier处为null，不能当0。

必要的现场补证字段：Zed扩展/launcher/server/Worker哈希；物理Worker threadId + root supervisor epoch；公开请求ID到内部method/id的关联；root报告state/reason/capabilities；当前配置图status/complete与目标group；准备origin/attempt/receipt/等待时长；sent/started/terminal/取消的单调时间；实际owner、Program/checker starts/returns；watchdog reason/queue/execution/preparation；恢复inputRevision/blockedRevision/累计与窗口计数；退出code/signal/ERR_WORKER_OUT_OF_MEMORY。没有这些不能把现场“30秒后不工作”直接归为图降级、OOM或同一故障。

原30K/Windows/UI/耐久、SDK输入及全局引用/重命名遗留不由此关闭。没有修改ADR状态；本报告提出的下一步尚未实施。新增结果补记既有HL-COLD-001/IDX-V1-INIT-001，不新建远端issue。
