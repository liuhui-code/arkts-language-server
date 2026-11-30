# 补全列表与详情耗时拆解（2026-11-28）

本轮只诊断，没有修改产品、构建、部署或合并。结论是：**列表主要耗在增量 Program 同步、编辑后的全范围 readiness 认证和输入证明；详情主要耗在准备与输入证明。** 不能把整个 Worker 耗时称为“补全 API 耗时”。详细 trace 还会增加显著的全 Program 统计及逐文件日志开销。

## 身份与适用范围

- HEAD `518d0c233b7286b56d5d90786e39b8ca3625e465`，分支 `fix/repeated-navigation-proof-domain-20261127`，带已有未提交 M3.1 修改；不是干净 HEAD 的性能结论。
- 冻结输入：`.bench/proof-cost-followup-20261128/final-candidate-M3.1.json`。诊断结束重新核对 **1121 输入、4 产物全部一致**；M4 隔离实验没有迁入。
- 使用封存 `candidate-M3-runtime-archive`，server SHA256 `3cf9afac23afdc2f0cd7cee2f6165223319d06c97a067c9487a8dbeaef39c906`；semantic Worker `4b8dc994864c0f3ecca737b2b17b753f0de07818f3f8622b57db6611cb2637b3`；reference Worker `22459b93491b6feb352be1235eb8470909104f53940a28e46eb2f7e6b39b627e`；native `800e66281afb57afe4c129a17923b7778fbd0fbf4cf817d2f591caa4685bc07c`。
- Mac，Node `v20.19.5`，ohos-typescript `4.9.5-r10`，编译器哈希 `af9e3c4689e3250de1d869b219abb76081c6ea1d3df81bd6b8f6a74c3174b6bc`。SDK 为隔离测试 SDK API24/version=test，**不是 Photos 的真实 SDK**。
- **协议驱动，非 Zed UI**。复用完整项目回归中的 20,004 源夹具：Main.ets、Unopened.ets、ZNeedle.ts，另有 20,001 个 `export {}\n` 的 noise 源。实际进入 Program 为 **20,004 项目源 + 1 SDK + 52 标准库 = 20,057**，不是只计磁盘上的无关文件。
- 这是很多独立根、内容很小的受控拓扑；不能把结果直接外推为真实 Photos/30K/成员补全或复杂 SDK 的数字，也没有据此推断 O(N²)。
- 测量前主机已有约 27,049MiB swap 使用；CPU 限速指标100%。该环境可能影响绝对时间，未测页面换入成本，不以此归因。相邻会话不是多轮分位数实验。

## 操作与计时边界

沿用 `tests/semantic/partial-completion-admission.test.mjs` 中 “comment completion and import details reuse prepared inputs in a complete large project” 的原始前缀；全部在 READY 后进行。

Main.ets 初始内容：

```ts
import { neverQueried } from "./Unopened"
export const result = neverQueried()
```

以下位置为公开 LSP 的零基 UTF-16 坐标。无保存、无 rename、无真实项目修改；编辑只在隔离文档 overlay。

| 顺序/LSP ID | 操作 | 内容、版本和正确性判据 |
|---|---|---|
| 2 | definition | v1，(1,25)，精确到 Unopened.ets/neverQueried |
| 3 | completion | 32 次连续 didChange，追加 `\n// ui30k editable while indexing`，v33，(3,32)，应为空列表 |
| 4 | completion | 替换尾部为 `\nres`，v34，(3,3)，包含 result，isIncomplete=false |
| 5 | resolve | 同 v34、同 item handle；详情必须为 `result: number` |
| 6 | workspace/symbol | 等原 native 索引进度结束，ExactNeedle 可查 |
| 7 | completion | 尾部改为 `\nconst pick = ExactNee`，v35，(3,21)，必须包含 ExactNeedle |
| 8 | resolve | 同 v35；必须给出来自 ZNeedle 的 additionalTextEdits |

原测试请求9为全局引用，已有单独失败证据；本轮明确止于8，**不是该完整回归通过**。保留原始初始化20s、用例60s和各请求等待限制；fixture 如果错过原初始化等待，后续有界观察也仍判失败。保留1GiB磁盘保护；没有添加 RSS 停线。四个有效会话均通过前缀全部断言，包括未重新枚举 noise 目录、未重解析无关 noise、精确物理候选校验。

端到端时间从测试客户端发请求前到收到完整响应，包含排队、Worker、返回映射/传输；不包含初始化和发请求之前的编辑发送。Worker 时间是该 job 开始处理至处理返回。下表分段都为同步嵌套墙钟，不是纯 CPU。

## 普通对照：trace 开关的影响

证据根目录 `E=.bench/completion-cost-20261128`。`control-*` 没有新增阶段探针，但保留原测试的解析/目录计数钩子、身份记录和每秒 ps 采样，故也不是零观测开销的生产运行。

| 操作 | control-off 两个 trace 均0 | control-on 两个 trace 均1 |
|---|---:|---:|
| 注释尾部列表 id3 | 2888.79ms | 4144.75ms |
| 本地 result 列表 id4 | 3338.14ms | 3588.94ms |
| result 详情 id5 | 1066.91ms | 2015.15ms |
| ExactNeedle 列表 id7 | 2816.22ms | 3695.96ms |
| ExactNeedle 详情 id8 | 1087.77ms | 1561.97ms |

`ARKTS_REFERENCES_TRACE` 和 `ARKTS_SEMANTIC_QUEUE_TRACE` 同时控制；仅关闭前者，后者仍可能传入 readiness 逐文件 trace，不能当作全部关闭。相邻会话的差值还包括诊断排队/运行波动，**不能把整个差值固定称为日志开销**。旧报告中的列表3.76–4.50s、详情1.53–2.54s来自 trace 开启的诊断会话，不能不加说明地充当默认体验。

## 无 trace 的阶段探针：不重叠分账

`E/r2/probe-off` 使用同一产物，以私有 Node preload 在内存中包裹函数，没有修改落盘产品。端到端本地列表 **3084.02ms**、本地详情 **1299.50ms**。下表百分比以各自端到端请求为分母，各行互斥，合计100%；其余嵌套耗时另列，不能再相加。

| 不重叠区间 | 本地列表 ms / 占比 | 本地详情 ms / 占比 | 实际内容 |
|---|---:|---:|---|
| prepareInteractiveContext | 253.77 / 8.23% | 253.18 / 19.48% | 成员/目录证明、workspace 视图、Host 准备；其中 refreshProjectMembership 227.19/226.37ms |
| engine.complete / resolveCompletion | 1081.55 / 35.07% | 28.39 / 2.18% | 编译器预同步、实际补全 API、候选转换与输入断言；嵌套细分见下 |
| readiness certification | 986.11 / 31.97% | 185.76 / 14.29% | 列表会重新认证；详情沿用当前 Program 但仍准入证明 |
| body 内后置 source/scope 检查 | 43.28 / 1.40% | 50.93 / 3.92% | assertCurrentWorkspaceSources、assertCurrentInputs、scope/membership 消费 |
| 输入 union 在 body 外的区间 | 666.61 / 21.61% | 671.86 / 51.70% | 独立 final 输入 union、前后目录核验及清理；**未进一步逐函数分账，不能全称单个 final 函数的纯耗时** |
| 其他 | 52.70 / 1.71% | 109.39 / 8.42% | Worker 未归属胶水 + Worker 外边界差，未细分为纯排队/传输/映射 |

嵌套解释：

- 列表 `synchronizeHostData` 合计954.85ms（6次，绝大多数时间在首个），其中 **createProgram 1次933.84ms**；预同步在适配层 `recoverableLanguageService.synchronize()` 调 `service.getProgram()` 时先发生。之后实际补全 API 的内部同步在同版本快速返回。因此不能看到实际 API 很快就说整个编译器更新只有几毫秒。
- 列表实际 `compiler.getCompletions` 两个非嵌套调用合计 **118.42ms**，包含 native SDK/Kit 补全两路查询；这包含在1081.55ms中，不再加。注释列表实际 API仅2.27ms，import列表99.77ms。不能把注释场景的2ms套给所有补全。
- 每次列表编辑后 **仅1个新解析源**，20003个项目 AST 复用；但仍有 **20164次 compilerScriptVersion / 20057个不同路径** 的版本访问。增量 AST 复用不等于免除全 Program 同步和全范围认证。
- 列表 certification 内 `readiness.prepare`957.16ms，其中新 resident 观察240.51ms；这些是986.11ms的子区间。其余包含逐源缺失依赖诊断检查、manifest/digest/配置身份/证明构造；本轮没有把这些剩余项逐个独立计时，不能将957ms全部归为真正重新类型检查。
- 详情 **createProgram=0、parse=0、scriptVersion探针访问=0**，实际 `getDetails`22.65ms，包含在28.39ms中。certification 未进入 readiness.prepare，仅 current/admit。resident.diskInputsCurrent 在 query123.65ms、final433.61ms，分别包含在对应 certification/final区间，不能重复累加。
- import详情同样无构建/解析：端到端1366.09ms，Worker1250.53ms；prepare272.39、provider61.57、cert189.45、后置49.27、union外676.08ms。实际 getDetails54.52ms。结论与本地详情一致。

## 文件访问与“全量”的准确含义

以无 trace 探针本地列表 / 本地详情为例：

| Worker 内调用计数 | 列表 | 详情 |
|---|---:|---:|
| project lstat，prepare阶段 | 20014 | 20014 |
| project lstat，query阶段 | 278 | 259 |
| project lstat，final阶段 | 40025 | 40025 |
| project openSync，query阶段 | 255 | 255 |
| createProgram | 1 | 0 |
| createLanguageServiceSourceFile | 1 | 0 |

这些是 API 调用数，**不是不同文件数、实际盘读次数或每个文件重解析**。本探针没有逐 open 路径和实际字节量，不能把255个open都叫源码读取；readFile/open等嵌套 API 也不能累计为物理 I/O。prepare及final是身份/成员证明范围，不是重跑目录递归枚举：保留的原公开断言证明本轮 noise namespace 未重新枚举。

metadata 的三轮全范围成本与此前完整范围导航共享输入证明机制；列表还额外承担编辑后全局 readiness 再认证。这里没有证据表明32MiB阶段观察预算耗尽或 AST 缓存未命中；不能把所有慢统称为“缓存坏了”。

## 旧诊断记录的排队：一条活动诊断，不是八条抢跑

复用 `.bench/proof-cost-followup-20261128/complete-project-reference-diagnosis-r3/M3`：

- id4列表响应/自动 diagnose Worker请求7送出：`04:08:10.124Z`；诊断 dispatch `10.127Z`。
- id5详情开始 `10.128Z`，supervisor enqueue traceId8 `10.131Z`；`diagnostics.foreground.yield` `10.132Z`。
- 详情 send/dispatch `10.857Z`，**同一父线程 enqueue→send 725.664ms**；epoch始终1。
- 列表 id4/id7及import详情id8对应 enqueue→send 0.851/0.546/1.837ms。注释列表在连续编辑后308.898ms。

证实局部详情有一个已经运行的后台诊断阻挡前台，yield 已请求，但同步编译安全边界不能立即抢占。尚未将这725ms按诊断内部函数继续分解。不能将“Worker开始前的全部边界差”称为纯队列时间，也不能把历史M003的8个诊断抢跑当作本轮已复发。

## trace 自身成本

`E/r2/probe-on` 五个请求的 `engine.programFileStats()` 分别466.53/476.08/478.15/471.86/466.62ms。该函数 `service.getProgram()` 后遍历全部 source/roots，做路径分类、AST身份与文字量统计；源码入口在 `type-engine.ts` 的 `references.trace` 分支，默认关闭时这段为0。

readiness逐源 start/complete trace 则增加大量日志。整个 probe-on 会话各有100285条 start/complete（含初始化及其他认证，不全属于单个补全）。不把这100285当作单请求文件数。两种 trace 要和业务成本分开；本轮没有修改日志默认配置。

新增探针自身也有成本：包装 getter/计数、构建 span、结束后序列化日志，可能影响后续任务，不能从普通时间直接减一个常数。probe-off本地列表3084.02 vs control-off3338.14、详情1299.50 vs1066.91ms说明波动/调度不同；上表比例只描述该次插桩运行。

## 调用链与原因

1. [`register-completion.ts:32`](../../src/lsp/register-completion.ts#L32) / [:63](../../src/lsp/register-completion.ts#L63)：公开请求、版本/handle、新鲜度、详情串行队列及返回转换。
2. [`completion-operation.ts:28`](../../src/semantic/completion-operation.ts#L28)：sync、scope/query plan、prepare、列表或详情；已有 reusablePreparedCompletion 快路有资格边界，本例走实际 Worker 详情。
3. [`interactive-workspace.ts:62`](../../src/semantic/interactive-workspace.ts#L62)：prepareInteractiveContext；成员证明和当前 workspace/Host 准备。
4. [`type-engine.ts:211`](../../src/core/types/type-engine.ts#L211) → [`type-workspace-entry.ts:83`](../../src/core/types/type-workspace-entry.ts#L83)：同一租约中执行查询、certify、source/scope断言与外层模块输入 union。
5. [`recoverable-language-service.ts:65`](../../src/semantic/backends/ohos-typescript/recoverable-language-service.ts#L65)、[:97](../../src/semantic/backends/ohos-typescript/recoverable-language-service.ts#L97)：将可能失败的 Program 同步与语义API分开，保护 Registry owner 结清/重试；不是可以机械删除的“第二次重建”。同版本后续同步本轮很快。
6. [`typescript-language-service.ts:358`](../../src/core/types/typescript-language-service.ts#L358)、[:367](../../src/core/types/typescript-language-service.ts#L367)：Host版本访问、实际补全和转换；SDK两路在 `sdk-export-language-service.ts:41`。
7. [`typescript-semantic-readiness.ts:123`](../../src/core/types/typescript-semantic-readiness.ts#L123)：afterQuery发现当前 proof 不再READY→prepareQuery；[:159](../../src/core/types/typescript-semantic-readiness.ts#L159)、[:219](../../src/core/types/typescript-semantic-readiness.ts#L219) 遍历实际Program source做依赖完整性诊断、构造manifest和resident proof。**单文件变化触发全局资格重建，是编辑后列表的重要放大点**。
8. [`typescript-resident-reference-state.ts:259`](../../src/core/types/typescript-resident-reference-state.ts#L259)：当前与final逐项核验已观察的磁盘源；[`request-input-validation.ts:388`](../../src/project/request-input-validation.ts#L388) 保留独立final、目录前后验证及清理。

这些工作各有完整性或生命周期目的，但不代表当前每次全范围重做都不可优化。优先级建议：先收敛详情对已准备句柄所需的实际读集/证明，避免没有Program更新仍付全范围成本；再把编辑后的 readiness 派生资格按变更及依赖维护；并继续减少同阶段重复事实遍历/版本准备。必须保留独立最终核验、未通知磁盘变更、路径替换/依赖/配置变化对照，不能通过无条件复用READY或删检查换速度。调度方面单独测量活动同步诊断的残余阻塞；不能只改优先级期待解决Worker内的两三秒。**本轮未实施这些优化，也未承诺收益或500ms。**

相关既有边界：[ADR0027](../adr/0027-completion-details-diagnostic-priority.md) 的交互类别/公平性，[ADR0054](../adr/0054-bounded-foreground-diagnostic-yield.md) 的有限诊断让步；ADR0037/0045/0055–0057输入证明及同阶段事实复用。此次是取证，不改变这些决策，不新建冲突ADR。

## 证据、复跑与未覆盖

- `E/summary.json`、`E/analyze.py`：纯离线汇总，检查互斥分区合计、1121输入/4产品身份。
- `E/control-off`、`E/control-on`：原始请求/编辑/返回、资源/日志/运行时注入身份。
- `E/r2/probe-off`、`E/r2/probe-on`：`completion-cost.ndjson` 含父子span/phase/文件API计数；`actions.ndjson`含完整输入版本和返回。
- `E/controller.json`保留初版探针两次初始化失败。探针误用不存在的 `scriptVersion` 方法（实际为 `compilerScriptVersion`），没有进入补全；更正为r2后两个前缀均通过。旧失败保留，不能算产品初始化失败或删去后宣称所有诊断运行都通过。另一个 `probe-load-error.json` 是直接加载Worker缺workerData的诊断准备失败，和产品/该方法名错误分别记录。
- `E/r2/controller.json`记录两个成功前缀的独立会话起止，06:07:15–06:07:59Z及06:07:59–06:08:39Z。不是连续耐久测试。
- 1秒采样Node进程RSS峰值：control-off/on 692.14/695.79MiB；probe-off/on 754.04/768.91MiB。**Worker是线程，包含在Node进程内，没有另加一份RSS**；native独立进程峰值43.63–49.39MiB（不同会话），不含主机其他进程，也不是V8 heap峰值。无RSS停测。磁盘保护未触发。

复跑使用新输出目录，避免覆盖证据（先确保上述冻结身份一致）：

```sh
PATH=/Users/liuhui/.nvm/versions/node/v20.19.5/bin:$PATH \
COMPLETION_TRACE=0 COMPLETION_COST_PROBE=1 \
PROOF_REPLAY_SERVER="$PWD/.bench/proof-cost-followup-20261128/candidate-M3-runtime-archive/dist/server.cjs" \
PROOF_REPLAY_OUTPUT="$PWD/.bench/completion-cost-20261128/replay-NEW" \
node --test --test-concurrency=1 .bench/completion-cost-20261128/prefix-r2.test.mjs
python3 .bench/completion-cost-20261128/analyze.py
```

`COMPLETION_COST_PROBE=0`为control；`COMPLETION_TRACE=1`同时开两种trace。分析脚本默认读取本次四个固定目录；新会话应单独比较，不能覆盖旧结果。

本轮未测真实Photos/30K补全、Windows/Zed UI、成员/资源补全、多窗口/取消负载和长时尾延迟，未做规模回归或多轮中位数。本轮四个前缀通过不能替代完整门禁；此前M3全库2893/2895仍保留失败，M3.1没有新全库绿色结论。产品代码/阈值/缓存策略与日常Zed均未动。

后续方案以[结合历史ADR的反审](2026-11-28-completion-performance-adr-review.md)为准：
详情身份/预解析准入已存在；先证明查询输入资格承接原final义务，再分离全局认证。
不能直接关闭certifyReadiness、仅凭版本复用、缩小默认scope或重新引入已评估无收益的proof框架。
