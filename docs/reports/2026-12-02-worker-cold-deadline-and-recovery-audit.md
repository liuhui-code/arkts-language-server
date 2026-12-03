# Worker冷启动“30秒后退出”：历史修复与当前入口核对

日期：2026-12-02。范围：只读调查、隔离构建、受控公开LSP验证；不实施产品修复、不部署、不重启用户会话、不改超时/恢复上限。
证据根 `.bench/worker-cold-timeout-audit-20261202/`，下称B。当前本地及GitHub main均为`47cad0881969f447ebca3c0ae58f93e9d1fa630f`（PR122）。Node20.19.5、固定ohos-typescript4.9.5-r10用于本轮隔离验证。

## 结论与证据强度

1. **旧修复存在且没有被撤回，但覆盖的不是所有30秒超时。** PR105/ADR0031解决有限编译同步在取消后被1秒宽限误杀；明确保留普通请求30s、全局查询120s、semanticReadiness180s绝对上限。当前两份历史公开回归18/18通过。
2. **本机Mac日常安装确实落后于main。** launcher指向11月26日旧release，其server/Worker SHA和main不同；含PR105机制及PR118的scopeRoots恢复逻辑，不含PR122的restorableRoots。没有嵌入可验证git commit，不能将目录内容hash当提交SHA。当前未观察到正在运行的Zed/LSP，故这里只证明安装身份，不能证明用户本次报错会话运行了哪个包。
3. **当前main仍有已验证的准备入口遗漏。** 首次初始化抛错后未产生完整准备凭据，后续实际definition会在新Worker直接冷构建，走普通30秒预算，而不是先共享prepare。独立公开LSP控制实验稳定记录该序列；它是机制复现，不代表已定位用户本次现场的实际CPU热点。
4. **“连续次数后退出”需要区分线程与父进程。** 该恢复路径最多自动重建3次，第四次故障停止自动恢复并退休语义Worker线程，未调用LSP父进程exit。受控场中父进程持续处理请求，最后shutdown正常exit0。不能把Worker exit1直接判为OOM。
5. **现场归因仍缺直接日志。** 默认两份server轮转日志没有30K根或unresponsive/stopped事件，主要是11月27–29日测试会话；Zed.log最近ArkTS原30K启动为11月26日。Windows SSH `192.168.31.14:22`连接超时。平台/时间/项目已请求用户补充；不将上述条件强行认作本次唯一根因。

## 安装与构建身份

- 日常launcher：`~/Library/Application Support/Zed/extensions/work/arkts/bin/arkts-language-server`。
- 实际目标：`~/.local/libexec/arkts-language-server/0.1.0-local-beta.1-00f43f01ad03e4a4784f79960cd589a2dabfb3c3a69415ca69b1503660cf4e58/bin/arkts-language-server`。
- 扩展：ArkTS0.1.0-local-beta.1，release `eb6016942ed9b39cc1f6687fc11f5ea4c6c0029a83f8f9ab85edcfa5a18474b7`；WASM SHA `3776f76d011d2e3b2fafc5df67a6361558704107d51c9bbfa284b4889a5da774`。扩展版本名/WASM相同不证明server更新。

| 产物 | 日常安装SHA256 | main隔离构建SHA256 |
| --- | --- | --- |
| server | f030e05a2e6f9bd92c403f17591d79b8589d30795d8000a9a9de32fa5b9e94f4 | 724a862c1e466392505da142b236a35dffbe50bc4c4819b39c02f574f9a81ea6 |
| semantic Worker | 60552a2f3c6a5603bbb70a676a34d9fe097fbf8fecdf1b6cfd0992493521b675 | 1b770add4267623dbfe918d71b04f35b73ecde02035e135cd6c9ba35981f2c22 |

完整verifier/native/扩展/config哈希见B/installed-identity.json、build-identity.json。隔离构建只改构建输出目录，四份JS与现有本地dist逐字节一致；源码输入冻结于source-identity.json，没有覆盖安装或现有dist。日常配置默认RSS预算为null，不是默认4GiB压力退休。

## 历史：首次引入、修复及合入

| 历史 | 已处理范围 | 当前仍保留/未覆盖 |
| --- | --- | --- |
| 70baf45 → PR96/3add697（10月19日） | 共享初始化Promise；业务等待正在运行的初始化 | finally删除完成/失败任务；没有任务时原逻辑直接业务查询，不是永久准备状态 |
| 8def69d → [PR99](https://github.com/liuhui-code/arkts-language-server/pull/99)/17e923f（10月26日） | 宿主独立watchdog、30/120/180/10/1秒预算、恢复频率/累计围栏及半开 | 首次加入的30s/180s默认值和恢复计数至今未被后续提交改大或移除 |
| [PR105](https://github.com/liuhui-code/arkts-language-server/pull/105)/f78952f（10月30日） | 有限同步遭普通取消时保留编译提交，之后重新计交付宽限 | ADR0031第3点明确保留绝对执行截止；不会让持续活动无限延长30s |
| efb2d3d → [PR118](https://github.com/liuhui-code/arkts-language-server/pull/118)/1e3886d（11月17日） | SDK-partial域在Worker/配置变更后重新准备scope | 仅scopeRoots；完整READY及首次准备失败不是同一覆盖面 |
| b3818f0 → [PR122](https://github.com/liuhui-code/arkts-language-server/pull/122)/47cad08（11月30日） | ADR0061第10/12点：READY与SDK-partial均恢复实际准备，凭据绑定Supervisor/配置 | restorableRoots仍需先收到ready或SDK-partial报告；首次抛错没有该资格，未闭环 |

故目前不能一概称“旧修复又回归”。本机包未部署最新修复是一项事实；首次准备失败分支是另一项历史覆盖缺口。是否二者都参与本次现场，未证。

## 30秒到底计什么

当前源码位置以47cad08为准：

| 计时器/起止 | 默认 | 位置与含义 |
| --- | --- | --- |
| 语义命令执行 | 普通30s；references/rename/incomingCalls120s；semanticReadiness180s；mutation10s | semantic-worker-watchdog.ts:20、96、125；按method分类，semanticReadiness即使prepare:false也选preparation预算 |
| 已发送、未开始执行 | max(该命令预算,180s) | watchdog.ts:126；不同于宿主Supervisor尚未发送的本地排队 |
| 普通取消/终态交付 | 1s | watchdog.ts:100–125；匹配epoch/id的同步提交可清算，仍受原绝对执行预算 |
| Native initialize | 30s | index/sidecar-timeouts.ts:2、sidecar-session.ts:115–150；独立原生进程协议初始化 |
| Native索引进度静默 | 30s | sidecar-workspace-index.ts:53、versioned-maintenance.ts:233、legacy-catalogs.ts:225；独立进度观察，不是语义Program或Worker启动 |

`SemanticWorkerHost.#ensureWorker`（host.ts:223）创建线程和watchdog，但没有一个单独的“30秒线程启动”定时器。
Host.endpoint.send（host.ts:99）在postMessage后记sent；Worker模块加载、registerRoot和串行队列先于runWorkerCommand。后者在progress.ts:25–34发送execution.started，父端watchdog.execution（watchdog.ts:49–60）收到时保存started。执行预算从这个父端收到的单调时间算，至验证终态信封并settled删除记录；不是从窗口打开或日志worker.started算。

普通definition内发生的Workspace/Host同步、模块与SDK解析、真实Program/checker、符号查询、最终输入核验及终态交付，都可能占用这30s。Worker启动/投递前等待不属于同一个30s区间。父端长期阻塞会推迟检查，不会证明编译器已经卡死。

两处重要观测限制：

- unresponsive.elapsedMs是从sent算，不是从started算。日志没有独立executionElapsedMs；不能直接拿它分摊解析或Program CPU时间。
- queue-deadline的日志limitMs仍输出该命令自身limit，普通命令可显示30000，实际排队判断却为180000。必须结合reason，不能只看limitMs把它称为30秒启动超时。该日志口径差异来自当前代码；未做180秒现场重测。

activitySequence只帮助取消清算参考时间；watchdog.ts:125的绝对上限不因progress变化续期。达到预算可在仍有进展时终止，这是现有ADR0031的有界行为；没有当前现场活动轨迹，不能判断该次是有效慢构建还是死循环。

## 当前main遗漏分支的完整因果链

1. 公开initialize → run-language-server/prepareInitialSemantics（lsp/initial-semantic-preparation.ts:16）→ SemanticWorkerEngine.initializeProject → WorkerProjectPreparation.initialize/prepare（worker-project-preparation.ts:42–67）。正常发送semanticReadiness/prepare:true，按180s计。
2. 首次准备抛错：prepare仅重试content-modified，其他错误上抛；initialize.finally删除initializations记录。lsp层发送phase:failed并结束本轮初始化循环，不自动持续重试。
3. prepared凭据只有prepare成功返回且Supervisor/配置相同时才写入（:62–64）；restorableRoots仅在ready或SDK-partial报告后登记（:81–88）。本例从未取得报告，因此两者都没有。
4. watchdog→host.onFailure→SemanticWorkerFailureRecovery.workerFailed→recycle.recover退役并重放根/打开文档。recovery.complete只证明替换/重放，不证明新Program已prepare。
5. 下一次公开definition → navigation-query/workerDocumentRequest → WorkerProjectPreparation.request（:72–80）→ wait（:94–101）。无活动initialization且不在restorableRoots，:96提前return；于是直接发送define。
6. 新Worker的冷编译落在define内部；不论其中调用了多少prepare/Host函数，其外层method仍define，使用30s预算。31秒受控有限Program在约30秒触发退役，后续可能消耗同一恢复围栏。

这不是某个定时器把180误读为30，而是“需要准备的新世代”没有进入准备任务。PR122消除了成功READY域换代的同类入口，首次失败域仍被基于成功报告的条件遗漏。

## 可重复证据（不是用户现场重演）

B/default-deadline-pair-r2.test.mjs使用两个源码文件、合成SDK24、新进程/新隔离缓存。保留所有默认watchdog数值，在真实createProgram观察包装内部注入31秒有限等待。它不测真实解析热点，未清OS页缓存；“冷”仅指该测试进程/缓存生命周期。

| 场景 | main | 日常旧安装包 |
| --- | ---: | ---: |
| 冷prepare，有限31s工作 | 31831.18ms，ready | 31871.28ms，ready |
| 编辑后definition，有限31s工作 | 30125.47ms，-32603 | 30120.12ms，-32603 |
| 换代后定义 | 286.39ms，精确结果 | 233.07ms，精确结果 |
| 热重复定义 | 18.27ms，精确结果 | 19.60ms，精确结果 |

两场timeout均为define/execution-deadline/limitMs30000/phaseprogram，Program starts比returns多1。main换代后队列先semanticReadiness再define；旧包直接define。两场各1次恢复、2个Worker，LSP父进程仍存活，最后shutdown回复且exit0。时间用于验证预算路径，不把新旧差值解释为性能收益。

B/failed-initialization-query.test.mjs独立场：仅将测试首次prepare预算降为1500ms，以有界复现无限Host回调；随后definition保留默认30000ms并注入有限31秒Program。不是声称真实初始化1500ms超时。

- 06:25:23.485Z：semanticReadiness/execution-deadline，limit1500，phase synchronize，Program starts0。
- 06:25:24.856Z：1→2换代完成；随后队列直接define，未先prepare。
- 06:25:55.307Z：define/execution-deadline，limit30000，phase program，Program1次进入/0次返回；客户端耗时30541.99ms、-32603。
- 06:25:56.930Z：2→3换代完成；下一查询精确定义恢复，父进程最后exit0。原始actions、完整日志、LSP transcript、Worker创建/退出记录均保留。

默认对照2/2、失败初始化入口表征1/1通过；这意味着确认当前机制，不是将不可用认作功能成功。首轮默认对照因诊断脚本t.after先清目录、后归档而2条hookFailed，原输出保留，不能记PASS；r2调整私有驱动所有权后重新执行并完整归档。未改产品测试断言。

历史整文件复验：startup-synchronization-liveness及unresponsive-worker-recovery，06:26:30Z–06:28:08Z，18/18通过，零skip/cancel/todo。包含30K合成源码有限同步、连续/间歇失败、首次失败显式重试、mutation、半开及关闭；部分故障用缩短的测试预算/模拟频率时钟加速，不能当成所有默认真实时长测试。其首次失败用例在unresponsive-worker-recovery.test.mjs:119–130调用的是f.readiness(true)，不是新的真实definition，因此旧绿测试没有锁住本次遗漏。

## 恢复次数与退出对象

failure-recovery.ts:79–99维护两个约束：180秒滑动窗最多3次恢复，以及新输入实际成功前累计最多3次自动恢复。初始Worker不计重建次数，通常最多见4个实例，第四次失败停止自动重建；回放中再次失败等分支可能更早终止。

healthy（:48–54）只在inputRevision>failedInputRevision时清automaticRestarts；相同输入成功、recovery.complete、只读状态、时间窗过期不会清累计计数。滑动窗本身不因健康清空。配置深比较、文档/有效文件事件更新输入；相同配置和空rootDirty通知不应补充预算。

预算耗尽设置failure并recover(false)：recycle.ts:132–146调用Host.replaceWorker，退休语义线程，不创建替代。新权威输入+显式请求、且频率窗允许时，admit（failure-recovery.ts:62–76）可进入一次half-open；后台diagnose、相同配置、状态读取不解锁。失败探针不连锁自动重建。普通故障采用250/500/1000ms退避。

实际生命周期收据：regression-lifecycle-summary.json中fixture9C0HcM记录4次创建/4次退出、3次recovery.complete，最终stopped字段restarts=0、automaticRestarts=3。这一用例人为推进频率时钟，证明窗口已过仍因累计预算停止；不能称真实等待了多个180s。修复输入后半开用例另出现第5个实例并正确关闭，不是固定“整个会话永远最多4个线程”。

物理释放链：Host.replaceWorker → SemanticWorkerRetirement.stop → supervisor drain → shutdownSemanticWorker等待嵌套Worker清算（最多原1秒）→ Worker.terminate →等待exit。新实例须在旧实例退出证明确立后创建。语义线程和LSP父进程共享PID/RSS；Native索引是独立进程，此路径没有直接终止它。

Node20官方说明：terminate返回在exit事件完成时兑现的Promise，主动终止的Worker exitCode为1，online只说明JS开始执行，不证明Program可用。Context7 resolve调用因传输不可达失败，改核验[固定Node20.19.5官方文档](https://nodejs.org/download/release/v20.19.5/docs/api/worker_threads.html#workerterminate)。没有fatal堆错误/进程退出证据，不能把exit1当OOM。

## 最小修复建议与回归边界（尚未实施）

优先复用现有WorkerProjectPreparation，不另加恢复管理器：

1. 分开记录“这个root需要准备/本世代已完成一次真实准备尝试”与“报告是否READY/允许结果缓存”。在首次尝试前建立root生命周期；失败后不因Promise清理而丢失待准备状态。
2. 新世代/配置及失败准备后的显式业务请求，先合并到唯一prepare任务，再执行原普通查询；partial/degraded报告不能伪造READY，也不能因此每次查询无穷重做。具体可用能力按原报告与输入资格判断。
3. 保留原180/30秒分工，prepare失败和Worker重建均遵守同一恢复约束；不给每个请求新预算，不让后台诊断夺取half-open，不让单个等待者取消共享任务。真正热查询和真实卡死继续有界终止。
4. 新公开RED必须从“首次prepare抛错/超时→物理替换→直接definition/补全”进入，而不是借显式readiness(true)绕开；还需配置变化、单等待者取消、连续失败、partial返回及同root多请求共享对照。验收要求先观测实际prepare，再有精确当前结果；不能只断言没有退出。
5. 日志另补waiting命令ID、sent/started分段、有效预算种类及值、准备生命周期状态、恢复计数/原因和运行产物指纹。修正queue-deadline的limitMs观测口径；不借日志改动调整截止策略。

这属于ADR0020失败生命周期、ADR0031同步取消边界与ADR0061第10/12点准备owner合同的补齐。若未来要把有进展的普通请求改为动态续期，那是另一个需要明确取舍的ADR修订，不应混入入口修复。

## 缺失现场证据与旁支CI状态

锁定用户本次直接原因仍需：平台/项目/发生时间；同PID从server.started、initialization started/complete/failed到unresponsive及recovery/stopped的原始日志；reason/method/limitMs/epoch/commandId/phase/Program与checker计数；launcher实路径、server/Worker/native SHA、Node及有效环境。若父进程也退出，需要Zed断连原因、进程退出码和stderr/fatal记录。单独截图“99%”或exit1不足以定性。

核对发现PR122合并后main CI [46345338743](https://github.com/liuhui-code/arkts-language-server/actions/runs/46345338743)实际失败：references-membership-recovery四个变体在约472–487ms未取得预期project-membership-incomplete，断言位置:63。不是30秒超时证据，原始main-ci-failed.log已保存。本轮不扩展修复该旁支；不能将PR曾通过或本轮定向18/18写成当前main全量CI通过。

本轮仅新增报告和既有ledger续记，产品源码/配置、安装、真实缓存、用户会话均未修改；未提交、推送或合并。诊断脚本及失败原证据均留在B和原completion-scope-routing证据目录。
