# 冷Worker准备、请求取消与恢复：固定上游源码调研及方案评审

日期：2026-12-02。结论：**可采用“显式查询共享现有prepare”的方向，但必须补齐准备尝试生命周期、能力准入和独立等待者；仅把失败root加入某个Set不构成完整修复。** 保留现有180s准备/30s普通执行与恢复围栏，暂不调整数值；这些是本项目策略，不是上游统一标准。

本轮只调研、评审和记录。基线main `47cad0881969f447ebca3c0ae58f93e9d1fa630f`；前置[实测核对](2026-12-02-worker-cold-deadline-and-recovery-audit.md)及其既有失败证据保持原样。没有改产品、部署、重启、重新跑压测或执行合并。当前main独立CI四项membership恢复断言失败不作为30秒超时证据。

后续授权说明：本页“保留180秒准备”的建议是调研时策略；用户随后明确决定实际prepare执行默认1800秒，见[ADR0062](../adr/0062-cold-worker-preparation-admission-and-deadlines.md)与[实施记录](2026-12-02-cold-worker-preparation-implementation.md)。原计时与研究证据不改写，其他期限/恢复窗口不随之扩大。

## 1. 固定来源与调研边界

Context7先对TypeScript、Visual Studio Code、rust-analyzer各执行resolve-library-id，三次均因HTTP传输不可达失败，没有取得可用于query-docs的ID。本轮转官方仓库，不把未取得的Context7内容列为依据。29份实际取得的一手源码/规范保存于`.bench/worker-cold-industry-review-20261202/upstream/`，完整URL、SHA256、失败路径与版本收据见verified-source-index.json。

| 对象 | 固定版本/提交 | 选择原因 |
| --- | --- | --- |
| clangd | LLVM20.1.8，`87f0227cb60147a26a1eeb4fb06e3b505e9c7261` | 可复查的稳定调度/AST/preamble接口 |
| rust-analyzer | 2025-09-15 main快照，`05f8122972869e0e2426bed8cbaa241cc80a7f95` | 周标签查询不可用，按日期解析后固定完整SHA；不是伪造release版本 |
| VS Code TS扩展 | 1.104.0，`f220831ea2d946c0dcb0f3eaa480eb435a2c1260` | 固定projectLoading路由及客户端崩溃恢复实现 |
| TypeScript | 4.9.5，`ccf3d3c5f9b4bc2883d700870ed2dac454050f1f` | 与本项目ohos4.9代际对应；不假定fork与上游逐行相同 |
| vscode-languageclient | 9.0.1，`4f782ceac1b4444d335a32561bda0ded305c401e` | RA锁文件确认为9.0.1，沿客户端依赖核验断连恢复 |
| LSP规范 | 3.17目录，规范仓库快照`78d0093f452920febabb3d50b89c00ce693f8c48` | 明确补全isIncomplete和独立进度取消语义 |

以上是固定研究基线，不声称是2026年最新发布。用户给定的[clangd设计页](https://clangd.llvm.org/design/threads)、[RA架构页](https://rust-analyzer.github.io/book/contributing/architecture.html)、[tsserver文档](https://github.com/microsoft/TypeScript/wiki/Standalone-Server-%28tsserver%29)用作导读；行为判断以下列固定SHA源码为准。未完整审计各上游所有插件、第三方客户端及系统故障路径，不能由所读范围推断“绝无任何超时”。

### 1.1 clangd：读任务等所需AST，不把准备等同用户请求执行

- [TUScheduler.h:289–335](https://github.com/llvm/llvm-project/blob/87f0227cb60147a26a1eeb4fb06e3b505e9c7261/clang-tools-extra/clangd/TUScheduler.h#L289)将runWithAST异步读与update分开。读取对应调度时文件版本；支持显式取消及InvalidateOnUpdate，失败通过callback返回。ASTWorker是C++对象/调度单元，不等同本项目Node Worker或独立LSP进程。
- [TUScheduler.cpp:1481起](https://github.com/llvm/llvm-project/blob/87f0227cb60147a26a1eeb4fb06e3b505e9c7261/clang-tools-extra/clangd/TUScheduler.cpp#L1481)优先结清已取消读并省略可合并更新。取消读不要求杀掉维护可变AST的所有工作。
- 补全是明确的不同一致性取舍：[ClangdServer.cpp:477–484](https://github.com/llvm/llvm-project/blob/87f0227cb60147a26a1eeb4fb06e3b505e9c7261/clang-tools-extra/clangd/ClangdServer.cpp#L477)选择Stale或StaleOrAbsent。Stale仍可能在[waitForFirstPreamble:1279](https://github.com/llvm/llvm-project/blob/87f0227cb60147a26a1eeb4fb06e3b505e9c7261/clang-tools-extra/clangd/TUScheduler.cpp#L1279)等待首次preamble；不能概括成“补全永远不等准备”。
- [ClangdLSPServer.cpp:399–441](https://github.com/llvm/llvm-project/blob/87f0227cb60147a26a1eeb4fb06e3b505e9c7261/clang-tools-extra/clangd/ClangdLSPServer.cpp#L399)按请求ID建立取消Context，以cookie保护清理，防止迟到清理删掉复用ID的新请求。

可借鉴：准备任务与读任务独立所有权、相同输入准备复用、失效读不发布。不能照搬：旧preamble答案、每文件ASTWorker拓扑或补全线程结构；本项目现有磁盘权威/最终新鲜度及固定TS可变Program不同。在所读调度/取消实现中，没有“单次普通请求超过30秒便终止clangd进程”的对应机制；这不是对所有clangd客户端行为的断言。

### 1.2 rust-analyzer：快照取消、加载状态和任务重试分开

- [ide/lib.rs:182–220](https://github.com/rust-lang/rust-analyzer/blob/05f8122972869e0e2426bed8cbaa241cc80a7f95/crates/ide/src/lib.rs#L182)给Analysis快照提供查询接口，apply_change取消已有快照；这是逻辑快照，不是每请求复制全部源码/AST。固定架构文档位于[docs/book/src/contributing/architecture.md](https://github.com/rust-lang/rust-analyzer/blob/05f8122972869e0e2426bed8cbaa241cc80a7f95/docs/book/src/contributing/architecture.md#cancellation)。不能把Salsa取消/unwind直接用来中断ohos编译器正在修改的Program。RA语义层基于VFS提供的内存世界；稳定快照不证明未通知磁盘变化不存在，不能借此删除本项目原始磁盘/路径身份终检。
- [handlers/dispatch.rs:237–274](https://github.com/rust-lang/rust-analyzer/blob/05f8122972869e0e2426bed8cbaa241cc80a7f95/crates/rust-analyzer/src/handlers/dispatch.rs#L237)在取得GlobalStateSnapshot后派发；取消后按方法允许重试或返回ContentModified。[main_loop.rs:1153–1186](https://github.com/rust-lang/rust-analyzer/blob/05f8122972869e0e2426bed8cbaa241cc80a7f95/crates/rust-analyzer/src/main_loop.rs#L1153)中补全/详情允许重试，definition标NO_RETRY；不能照搬为所有旧请求自动重放。[main_loop.rs:728](https://github.com/rust-lang/rust-analyzer/blob/05f8122972869e0e2426bed8cbaa241cc80a7f95/crates/rust-analyzer/src/main_loop.rs#L728)也不重试已经终结的请求。
- 加载与健康独立：[reload.rs:68–86及129起](https://github.com/rust-lang/rust-analyzer/blob/05f8122972869e0e2426bed8cbaa241cc80a7f95/crates/rust-analyzer/src/reload.rs#L68)区分quiescent、缓存预热及health/message；部分构建数据失败可成为warning，而非全服务器重启。
- 必须指出不适用的行为：[dispatch.rs:104–126、179–202](https://github.com/rust-lang/rust-analyzer/blob/05f8122972869e0e2426bed8cbaa241cc80a7f95/crates/rust-analyzer/src/handlers/dispatch.rs#L104)在VFS未完成时可返回Result默认值，包括空/None。它证明上游接受加载期部分体验，不证明该结果满足我们的完整性合同；不采用空成功掩盖未就绪。
- RA的VS Code扩展没有在所读clientOptions重写errorHandler；锁定languageclient9.0.1的[DefaultErrorHandler:430–458](https://github.com/microsoft/vscode-languageserver-node/blob/4f782ceac1b4444d335a32561bda0ded305c401e/client/src/common/client.ts#L430)默认允许4次断连恢复，在3分钟内第五次关闭停止恢复；[handleConnectionClosed:1595](https://github.com/microsoft/vscode-languageserver-node/blob/4f782ceac1b4444d335a32561bda0ded305c401e/client/src/common/client.ts#L1595)触发重启。它是连接/服务进程层，不是取消某个Salsa查询后杀Worker，也不是30秒请求watchdog。其他编辑器有各自策略。

### 1.3 VS Code TypeScript/tsserver：加载期路由不等于完整语义就绪

- [server.ts:574–653](https://github.com/microsoft/vscode/blob/f220831ea2d946c0dcb0f3eaa480eb435a2c1260/extensions/typescript-language-features/src/tsServer/server.ts#L574)按projectLoading和命令集动态选择syntax/semantic server，调用者可显式指定Semantic目标。loading由事件更新，不是单纯一个计时器。
- 名字容易误导：[spawner.ts:199–205](https://github.com/microsoft/vscode/blob/f220831ea2d946c0dcb0f3eaa480eb435a2c1260/extensions/typescript-language-features/src/tsServer/spawner.ts#L199)对TS≥4.0.1的syntax进程传partialSemantic。不是对完整语义请求简单做文本匹配，也不是给我们嵌入式LS加一个CLI开关就能取得同样能力。
- 请求取消分两层：[server.ts:186–207](https://github.com/microsoft/vscode/blob/f220831ea2d946c0dcb0f3eaa480eb435a2c1260/extensions/typescript-language-features/src/tsServer/server.ts#L186)先删除未投递请求，否则发请求级取消；客户端回调终结后迟到响应不会再次交付。TS4.9.5 [cancellationToken.ts:43–63](https://github.com/microsoft/TypeScript/blob/ccf3d3c5f9b4bc2883d700870ed2dac454050f1f/src/cancellationToken/cancellationToken.ts#L43)以当前requestId派生取消pipe并核验reset身份；[session.ts:3335及3409](https://github.com/microsoft/TypeScript/blob/ccf3d3c5f9b4bc2883d700870ed2dac454050f1f/src/server/session.ts#L3335)用finally重置并处理OperationCanceledException。这是合作取消，不能保证同步不返回时可中断。
- 实际存在进程恢复：[typescriptServiceClient.ts:479、629–680](https://github.com/microsoft/vscode/blob/f220831ea2d946c0dcb0f3eaa480eb435a2c1260/extensions/typescript-language-features/src/typescriptServiceClient.ts#L629)在进程exit后判断重启，numberRestarts>5时按距离lastStart的10秒/5分钟条件停止或告警。代码阈值/重置条件不同于提示文案，不能概括为精确固定“5次/5分钟滑动窗”。所读请求路由/执行链没有普遍30秒慢请求杀tsserver的定时器；fatal error、用户操作和配置切换等另有kill入口。

### 1.4 协议边界

固定LSP3.17 [completion.md:316–333](https://github.com/microsoft/language-server-protocol/blob/78d0093f452920febabb3d50b89c00ce693f8c48/_specifications/lsp/3.17/language/completion.md#L316)中，直接CompletionItem数组被解释成完整列表，isIncomplete允许后续重新计算候选，不表示可以发过期类型或错误textEdit。定义空Location/null也不能在我们的合同中冒充“找不到”，来代替尚未完成分析。

[workDoneProgressCancel](https://github.com/microsoft/language-server-protocol/blob/78d0093f452920febabb3d50b89c00ce693f8c48/_specifications/lsp/3.17/window/workDoneProgressCancel.md)属于服务端创建的进度任务取消；与单个definition等待者取消不是同一事件。准备进度不能复用Native索引99%的任务终态。协议进度不自动延长Zed自身的请求截止。

## 2. 映射本项目：应保留什么、缺什么

已证实的本项目实测来自前置报告，不是本轮新测试：main31秒受控prepare成功，普通define约30.1秒退役；首次prepare失败→换代后直接define仍约30.54秒失败；旧包与main恢复路由不同；历史回归18/18。31秒是受控等待，不是项目解析CPU归因。

| 层 | 现有所有者 | 本次边界 |
| --- | --- | --- |
| LSP初始化握手 | run-language-server | 不等待完整项目prepare再回复initialize |
| 语义准备 | WorkerProjectPreparation | root首次失败后仍须记住需要准备；不能以是否曾READY来决定是否应prepare |
| 排队 | Supervisor/Worker串行队列 | mutation顺序和有限前台优先保留；排队不等于编译运行 |
| 可变编译/查询 | Worker及现有LS/Program owner | 复用热态；查询最终证明不从准备报告借用 |
| 单请求取消 | 原请求signal/ticket | 取消等待/旧结果，不把一个等待者的signal变成共享准备owner |
| 物理退休/恢复 | Host/FailureRecovery/Recycle | 仍用原预算、输入重放与旧世代隔离；不另建恢复器 |
| LSP/客户端重启 | 编辑器/进程层 | 不是Worker准备失败后的默认修复动作；安装身份另核对 |

当前缺口在worker-project-preparation.ts:94–101：initialize失败finally删除任务，restorableRoots未登记，后继wait直接返回。准备任务与准备需求被混成“曾成功取得特定报告”。修复应补状态归属，而非把普通define偷偷标成180s，或让所有查询重新全局prepare。

## 3. 方案比较与明确选择

| 方案 | 收益 | 风险/成本 | 评审 |
| --- | --- | --- | --- |
| 下一显式查询共享现有prepare | 正确归属冷构建；单任务、复用既有恢复/等待机制 | 首次仍会等真实构建，客户端可能先超时 | **推荐作为最小主线**，必须有独立取消与诚实状态 |
| 按能力先答/明确未就绪 | 保持部分功能及可见性，避免静默错误 | 需要可证明的能力边界；失败响应不会保证编辑器自动重试 | **与主线组合**；只复用已有证明，不新增猜测语义 |
| 所有请求都先等全局READY | 容易实现“单门闩” | SDK局部未知级联阻塞；30K完整认证拖累已可答局部请求，违背0059/0061 | 不采用 |
| clangd式旧preamble或RA式默认空结果 | 首屏可能更快 | 改变新鲜度/完整性合同，可能错跳/漏引用 | 本次不采用 |
| 活动/进度驱动无限续期 | 降低有限慢计算的误退休 | 有活动不证明能结束，忙循环也可持续跳计数；改变ADR0031 | 本次不采用；若另设静默+硬上限，需独立ADR和证据 |
| 调大30/180秒或恢复上限 | 减少表面超时 | 不修丢失准备需求、可延长不可用/重启风暴 | 不采用作为本案修复 |
| 后台提前prepare | 避免正常首请求付冷成本 | 本来已有，首次失败/换代后仍可能丢失；会争用CPU | 保留并补生命周期，不作为唯一修复 |
| 另建syntax进程或每文件Worker | 加强并行/加载期能力 | 新SDK/AST所有权、内存和路由合同；不是局部开关 | 不属于本轮最小方案 |

## 4. 推荐的最小完整设计

### 4.1 一份准备记录，三种不同事实

扩展现有WorkerProjectPreparation，复用initializations/prepared的职责，收敛restorableRoots条件；不增加通用状态机框架。记录绑定已获授权的逻辑root URI、Supervisor弱身份/世代、配置epoch及attemptId。这里不新做realpath归一化或合并路径别名。

- **需要/进行/完成/失败的准备尝试**：生命周期事实。
- **实际报告及可用能力**：ready、SDK-partial或其他已知拒绝；完成一次尝试不等于READY。
- **本次查询输入和最终资格**：仍由既有source/operation scope/成员/配置/SDK/final围栏证明，不从上两项直接推导。

在首次准备开始前登记需求。Promise finally只清理该attempt的活动句柄，失败不能抹掉需求，也不能重新发布旧成功凭据。普通body edit仍走Host/增量同步，不把所有源码revision变化都升级为全局prepare。项目/SDK配置和Worker世代变化按既有域失效；已有partial报告不意味着每次查询重复准备。

completedRoots原本保存的初始化压力豁免已消费状态必须保持独立，不能拿它充当准备成功状态，也不能因换代恢复首次压力豁免。

### 4.2 共享任务与等待者

- 自动启动prepare和同域多个definition/补全共同等待一个任务，不能每方法各造一次准备。首次失败后的下一显式业务调用也必须经过这里，而非仅允许自定义readiness(true)修复。
- 活动任务归项目/会话所有。每个等待者只持自己的取消、文档版本、请求ticket；复用waitForTask的监听器结清。A取消不取消B，也不终止已开始的共享Program同步。
- 等待前取消不启动多余业务；所有等待者取消后，已开始且项目仍存在的准备可供后续使用。项目关闭/移除、会话dispose或Worker退休才按owner清算，不让悬空Promise/监听器留存。
- Worker更换或配置替换令旧attempt不能提交。原任务终态与后继任务归属要明确；迟到回调只能结清自己的attempt。输入变化继续触发原旧请求取消和最终核验，不自动重放已终结请求。
- 普通失败不在finally自动递归重启。下一次显式需求最多加入/创建一个受现有恢复准入约束的尝试；一批并发等待者共享同次失败。真实超时/致命故障才走物理恢复，不把合法SDK不足等同Worker故障。
- 记录任务来自startup、前台重试或正常换代，不单凭prepare:true就推导“显式修复需求”。熔断期间后台任务不能自行半开；需要真实显式需求通过原admit约束，避免借共享准备绕过预算。

### 4.3 用户能看到什么、哪些结果能返回

默认复用现有“等待共享prepare后再执行业务”的路由；其适用性必须和真实编辑器取消/截止一起验证，不假定等待时间为零。prepare仍在进行时，可以使用**已有且独立证明当前输入**的能力；本轮不新造语法退化路径。不能证明则等待原请求signal或明确失败，不用空成功骗过验收。

- 定义：只有目标/范围/当前输入已证明才返回；加载未完成不能返回null/空数组冒充确实无定义。
- 补全：已有安全候选可沿原isIncomplete合同；候选的范围、textEdit、来源与版本仍须正确。isIncomplete不是过期类型或无数据的豁免。
- 详情：必须匹配原completion recipe/版本/世代，不借prepare成功沿用旧句柄；不能在无语义信息时填虚假详情。
- 完整引用/重命名：保留既有完整性拒绝，不因局部可用变成“部分成功”。

准备明确失败、预算熔断或当前能力无资格时，沿现有RequestFailed/typed unavailable通道解释原因；ContentModified仅用于输入已变，RequestCancelled仅用于实际取消，不滥用错误码诱发无限重试。不要新造post-initialize的ServerNotInitialized含义。

准备进度由项目任务统一开始/终结。现有arkts/semanticPreparation并非所有Zed版本都展示；标准workDoneProgress支持时应独立显示语义准备，不能冒用索引token。进度创建不成功/不受支持不得阻塞实际准备和查询；进度不是READY证书，也不会自动延长客户端时限。

**若真实Zed在prepare完成前先超时，本方案只解决错误退役，不能宣称该首请求体验已通过。** 应使用可证明的已有能力或明确“仍在准备”、等待下一次真实交互；若要新增有限等待后主动未就绪策略，必须依据实际客户端截止/取消或明确产品策略，不能凭空增加某个新硬秒数。RPC失败不保证Zed会自动重发，本轮不设计伪重放。

### 4.4 预算、重试与健康

本次保留数值以避免掩盖入口错误；不是认定它们对所有大项目最优：

- prepare180s保障独立冷构建机会；普通执行30s保留有界性。调用内部碰到createProgram不自动变成prepare，避免每次慢查询借180s绕保护。
- 3次/180s频率与新输入有效成功前累计3次自动恢复继续共享到请求、mutation、回放故障；半开准入、退避、旧Worker退出证明均不变。
- recovery.complete、准备ACK、活动计数、prepare:false、同输入偶尔成功不能补充累计预算。prepare失败/typed拒绝不能冒充业务成功。新权威输入上的有效局部结果可以证明可用性，不必强求全局READY。
- 当前watchdog.settled对非semanticReadiness主要检查response.ok和同步状态。这**不等于已经证明所有typed incomplete拒绝都不会触发healthy**。新输入+拒绝响应的预算对照是实施前必须补的回归项；本轮未额外复现，不先断言独立缺陷。
- 同版本瞬态构建失败仍应可显式重试（ADR0020）；不以一份永久失败Promise锁死。受控物理恢复次数不由每个等待者重置。
- 现有熔断后半开要求输入变化。若需求包含“环境恢复但输入未变，仍自动解锁”，当前合同未覆盖；本轮不偷改，后续需独立明确修复信号/人工重试和预算，不能简单清零。

## 5. 时间账及首请求/热态影响

客户端一次请求的互不重叠墙钟分段应为：

`请求到达→恢复准入等待结束→共享准备等待结束→业务发送→执行started→最终终态接收/交付`。

共享准备等待内部可另切`已有工作剩余等待/退役退避/Worker启动与排队/prepare执行/终态`，但不能再把这些包含区间叠加到客户端总时长。多等待者都可能等同一31秒任务，不能把它算成N次实际构建。

| 层 | 当前计时与推荐观测 |
| --- | --- |
| 共享等待 | 发生在业务Worker命令发送前；记录joined attempt、等待时长、退出原因和等待者取消；不把它写进query CPU |
| Worker投递前排队 | Supervisor父端排队单列；当前watchdog还没开始sent计时，不伪称已有端到端上限 |
| 已发未started | 原max(命令预算,180s)；记录effective queue limit和实际等待，不把日志30000当实际queue上限 |
| prepare执行 | 对应semanticReadiness真实任务的180s；从其started计，不因进度/重复取消修改起点 |
| 普通业务执行 | 原30s，完整查询原120s；包括其自身必要同步、查询及终检，未测部分不能都称“符号查找” |
| 终态 | produced、sent、parent validated/received和client delivered分别观察；只有最后一方完成自己的交付责任才结清 |

**180+30不是端到端210s保证**：此前准备已运行多久、父端排队、启动、恢复及客户端自身截止不在同一个起点。必须测完整首请求，不用计时归属修复冒称时延下降。

预期收益是避免把必需冷准备塞入普通30s并浪费下一代Worker/热缓存，减少重复工作和不可用概率；真实冷构建时间没有证据会消失。热查询仅比较当前root/世代/配置凭据并走原查询输入核验，不能每次重新prepare、读全量报告或清全部缓存。未实测优化后数值，不承诺500ms或首请求固定耗时。

## 6. ADR兼容与实施边界

- ADR0020：同版本可重试、失败不借成功证明、Registry清算与共享恢复预算继续成立。
- ADR0031：共享准备不由单个读取取消；原绝对执行截止不续期。进度驱动延长需要另改Accepted决定，本方案没有这样做。
- ADR0059：查询输入准入与全局READY分开，不能建立“prepare=READY=缓存有效”的新合一门闩。
- ADR0061第10/12点：在已有世代/配置准备owner上补首次失败域，保留SDK-partial可用范围；其Proposed状态不由调研追认Accepted。

建议实施顺序：先锁住真实definition/补全遗漏入口RED；再在现有owner中补生命周期/取消/能力边界；最后核对日志口径与默认预算对照、热态成本及真实大工程。不是先调阈值或新建syntax服务。若实现为了过测试必须删除最终核验、返回默认空值或重置恢复预算，应判方案不成立。

## 7. 可测回归与大工程验收（计划，尚未执行）

| 场景 | 必须观察的结果 |
| --- | --- |
| 首次prepare失败换代→直接definition | 新世代先真正共享prepare，后业务；精确当前Location，不能靠显式readiness(true)预热 |
| 同上直接补全→详情 | 当前成员/类型/edit精确，recipe身份有效；合法partial诚实标注，不能静默缺项 |
| A定义+B补全并发加入准备 | 单root/世代/配置仅1份prepare和1个语义Worker；分别单终态 |
| A取消、B继续；全部等待者取消 | A及时结束且不执行其已取消业务；B结果正确；共享owner不被误杀，无监听器残留 |
| prepare抛错/超时、连续失败与回放故障 | 预算/退避未重置；不递归重启；新输入半开可恢复，同输入状态不能解锁 |
| 同版本瞬态失败解除 | 后续显式尝试可成功，不必人为增加文档版本；不沿用旧失败LS/租约 |
| 新输入但prepare/引用返回typed拒绝 | 不作为虚假健康补充预算；真实局部有效成功与完整READY分别对照 |
| 等待期间SDK/config/文件移动替换 | 旧凭据/旧响应不能发布；一份合并后继使用新输入，路径/磁盘权威不变 |
| 已准备热查询及普通局部编辑 | 无新增prepare/Worker构建；现有增量同步与最终核验保留，未通知修改仍拒绝旧证明 |
| 有进展/无进展、同步取消、丢终态 | 原绝对上限和清算宽限不续期；真实父端接收才结清；不能仅凭activity判健康 |
| prepare:false、SDK-partial及全局完整请求 | 状态读取不触发冷构建；局部能力不级联降级；全量引用/重命名仍拒绝不完整覆盖 |
| 项目关闭/移除及会话dispose | 所有等待者结束，旧世代无法回写，Worker/租约/任务/监听器有关闭证据 |

默认180/30对照应采用“首次可控异常/退出→下一次真实prepare内31秒有限工作”，避免把首次测试prepare预算永久设1500ms后，错误期望后继31秒prepare成功。短预算故障测试和默认预算对照分别统计，保留原失败。原18/18不代替这些新增RED。

大工程沿同SDK/Node/候选与隔离输入，比较2048/20004/真实Photos30K：冷启动、暖重开、首次失败后直接定义/补全、热重复及编辑/撤销后查询。分别控制无关文件数与实际依赖闭包；逐请求记录端到端及共享等待/执行分段、错误、精确结果、Program次数、Worker世代/退休原因和Node/native资源。500ms仍为体验目标，无默认2/4GiB测试停线恢复；保留必要磁盘/整机保护。

真实Windows/Zed需核对安装/运行SHA，实测首次等待、客户端超时/取消、可见语义准备和后续再次操作能否成功；协议数据不能替代UI。全量引用/重命名及SDK问题独立统计。当前main四项独立CI失败应另行定位，未来最终全量门禁也必须如实通过，不能把它们算入本案30秒失败后忽略。

## 8. 本轮产出与未证实事项

新增本评审与source index，延续原ledger；未改旧ADR决定或产品。源文件404及RA周标签不可用记录保留，后续按实际路径/完整SHA取得成功，不隐藏研究校准失败。没有本轮新产品测试或收益实测。

尚未证实：用户本次现场的平台/运行版本与具体超时方法、冷构建热点；修复后真实Zed首请求能否在客户端预算内完成；typed拒绝是否在某实际恢复序列中错误补充健康预算。以上不能用上游类比代替实测。

## 9. 自审收窄（2026-12-02，未实施）

[逐问自审](2026-12-02-worker-preparation-design-self-review.md)补充了原方案的阻塞性反例：直接把read(prepare:true)接回initialize会自等待；扩大wait会让diagnose经内部admit(true)触发准备，现有诊断让路不覆盖semanticReadiness；多root共享物理Worker仍会串行阻塞，B未开始初始化的路径须独立RED。共享键沿用逻辑root URI，任务owner与等待者signal分开。第4节应按该自审收窄理解，不是所有请求等全局READY，也不承诺可并行返回现有能力。

结论为“收窄后可实施”，不是无条件批准原方案；0061仍Proposed，原始实测及未解决CI失败保留。本轮只补文档，无新产品验证或性能收益数据。
