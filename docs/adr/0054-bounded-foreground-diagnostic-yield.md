# ADR0054：自动诊断有界让路，保护同输入重试的进展

2026-12-02：[ADR0062](0062-cold-worker-preparation-admission-and-deadlines.md)补充准备前的
后台来源约束。首次失败域的诊断可暂缓并在实际准备结清后恢复；已准备域的正常恢复诊断
保留，但其restoration准备不能借prepare:true触发半开。真实diagnose的有限让路规则不变。

- 日期：2026-11-27。
- 状态：Proposed；用户授权实施，线性候选D关键73/73及串行/独立协议通过，最终完整检查进行中，独立评审未完成。
- 关联：NAV-REPEAT-001，ADR0006/0023/0026/0027/0037/0049/0053。

## 证据与范围

ADR0053 消除参数和模块私有变量的全根输入后，实际三轮普通 30K 仍观察到偶发 839–1721ms。
独立观测运行中的一个参数请求总耗时 1835.91ms，父端准入至 send 1826.91ms，Worker 5.57ms，
进入 Worker 后无关 lstat/Program 构建均 0。该会话 PID6512、epoch1，diagnose7 在
09:27:47.349Z 开始；define8 在47.350Z准入，49.177Z才发送。不是旧Worker结果或重复建Program。
原始资料 `.bench/repeat-navigation-domain-20261127/diagnostic-30000/`。

队列优先级仅在已有请求结清后选择下一个，不能使已开始的自动诊断让路。
这符合旧ADR0006的整体非抢占范围，但成为源查询变快后的明显长尾来源。
本片明确修订自动诊断的兴趣生命周期，不宣称所有全局查询/初始化变快。

## 主流机制与本项目取舍

[VS Code 1.106.0 TypeScript 客户端](https://github.com/microsoft/vscode/blob/1.106.0/extensions/typescript-language-features/src/typescriptServiceClient.ts)
的 `interruptGetErr` 委托 BufferSyncSupport，客户端命令路径使用诊断中断契约；
本轮核对的是该固定版本客户端委托与接口，不声称已读取其 BufferSyncSupport 全部实现。
[tsserver取消设计](https://github.com/microsoft/TypeScript/wiki/Standalone-Server-%28tsserver%29)
指出 geterr 的分步执行与重叠请求需要独立取消身份。
[clangd调度](https://clangd.llvm.org/design/threads)取消失效读取、合并更新并保护 AST 所有权。
Context7 的 TypeScript resolve 传输失败，未声称读到它的资料；采用上述官方机制及本项目固定 fork。
不照搬双server/per-file线程，也不取消每个前台请求都重新开始诊断：本项目另加同输入进展保证。

## 决策

1. 沿用 `semantic-request-lanes.ts` 唯一分类表，只有 completion/foreground（优先级>=2）
   消费机会。Recycle 在异步恢复等待后再查信号，已取消调用不得准入。Supervisor 完成有效输入
   与容量准入后，只观察自己实际派发的 diagnosis：有 wire、cell 仍 active、无 pending mutation，
   且不带“队首已让路”债务，才发前台需求。未派发的诊断不被批量取消。
2. `DocumentDiagnostics` 是唯一自动诊断兴趣 owner。Recycle 将本次 AbortSignal 作为父端
   不透明身份交给 Supervisor；Host 确认同一物理 Worker 且所有逻辑根均无 global 屏障后，
   发出实际 diagnosis 的 URI/root/version/owner；身份不进入 Worker 协议。诊断 owner 只取消
   精确相同 signal、输入版本/工作区代次匹配的 semantic 任务，沿原 cell 与单一终态结清。
   不取消其他消费者、未派发任务或其他根的全部诊断，不新建第二套调度器。
3. 每个 URI 的 `(workspaceId, workspaceEpoch, documentVersion)` **最多让路一次**。
   这是与既有有限绕过同方向的逻辑机会，不引入毫秒阈值。输入不变的重试受保护，后续前台不再
   撤销它；既有队首最多一次绕过、mutation优先、global屏障均不变。
   队首诊断被绕过时，债务保存在 request record，进入 active 后仍保留，不能先绕过再撤销。
   PendingReads 增减 global 计数，以 O(1) 判断屏障，避免逐前台遍历队列形成 O(Q²)。
4. 已取消任务从当前 pending 移除，但加入现有 quiescence 追踪；调用结清后仅当当前文档/输入
   仍匹配且没有后继任务时，以原75ms debounce重排。悬挂的全局suspend转为现有deferred集合，
   不在完整引用的暂停区间擅自启动诊断；编辑、配置/依赖变化、关闭、dispose和已有后继均禁止旧任务复活。
5. 消费者Promise结清不冒充Worker真实终态。原cancellableResponse可能在取消grace后停止等待，
   `SemanticWorkerRecycle`仍按真实handle.result追踪在途；Supervisor串行屏障保持到真实终态/退役。
   只有原有监督/恢复预算能处理无响应，不因自动让路绕过预算或宣告ready。
6. 现有阶段感知监督器仍保护匹配命令的 synchronize/program/checker 原地提交；
   取消撤销答案，不强行解开原地commit。有限同步在原绝对执行上限内结清，随后检查原取消cell。
   不加Worker、不修改取消grace/执行deadline/V8/RSS，不重用旧job的token或清除取消状态。
7. 让路票据仅保留每个打开URI的一份小型输入身份；关闭/dispose清除，输入换代覆盖。
   前台监听在诊断dispose时解绑，backend dispose也清除，不持有旧文本、Program或SDK。
8. 事件回调异常走已有 Supervisor 故障路径，结清已准入命令，不能遗留孤儿；仅日志 observer
   的异常不改变诊断生命周期。取消 grace、有限同步和绝对 deadline 均未修改。

## 状态与所有权

| 事件 | 当前任务 | 后续兴趣 | 终态/资源 |
|---|---|---|---|
| 正常debounce | scheduled→preparing→semantic | 无 | 当前版本诊断发布 |
| 首次前台需求 | semantic→取消/结清中 | 输入仍当前才重排protected任务 | 原cell及真实命令终态不伪造 |
| protected同输入再遇前台 | 原semantic继续 | 前台正常排队 | 必须能完成并发布，不无限取消 |
| 输入变化 | 原任务按旧合同取消/失效 | 最新版本独立一次机会 | 旧结果不能发布 |
| Worker恢复重放完成 | 刷新当前快照并登记protected身份 | 恢复输入的诊断获一次完成机会 | 真实新输入换代后仍按原规则让路 |
| close/dispose | 清掉兴趣及票据 | 不重排 | 旧Promise/Worker依原生命周期结清 |
| 不可中断同步/真卡死 | 取消仍保持 | 等原监督结果 | 同步提交/绝对deadline/恢复预算不变 |

## 历史关系及替代方案

- 修订0006“已开始的诊断整体不让路”的自动任务策略；保留不可中断原地同步、串行编译及单请求终态。
- 0027分类表、有限优先、公平及global屏障仍是唯一队列策略；这里撤销的是自动消费者兴趣，
  protected重试保证同输入进展，不新建第二个调度器。
- 0023/0026的同步与单调时间、0049逐job上下文、0037/0044/0045的新鲜度/终检均不放宽。
- 拒绝无限取消、扩大超时、强制并行编译、让全部方法抢占、删除诊断或发布不完整成功。
- protected重试正在运行或有限同步未完成时仍可能有尾延迟，不能据本片承诺所有请求恒定几毫秒。

## 验收

公开stdio RED→GREEN：第一次前台使实际自动诊断取消，精确跳转；同输入重试不可再次取消，
最终发布当前版本的真实错误且Worker不换代。覆盖补全/详情/hover等分类、低优先对照，
输入换代、已撤销调用等待后准入、关闭重开、dispose、有限同步、全局suspend及恢复相关回归。
保留历史 mutation/global/fairness 断言。实际 Program 工厂持有1200ms超过原1000ms取消grace，
输入换代后仍必须结清、发布当前版本诊断且不退役；不冒称现场卡死或真实UI。
补充组件契约证明 callback 异常无孤儿、队首债务延续及 global 判定不重新遍历队列。
测试“等待中的请求取消”前，先观察一次真实让路及受保护诊断重试，不能继续假定原自动诊断
绝不让路。64请求仍须保留60取消、4精确存活及单终态断言；已经完成后才到达的取消另测为no-op。
普通30K混合序列和独立队列/文件计数分开，保留所有长尾/取消/错误；最终候选完整check:fast。
500ms是体验目标；真实UI、Windows、长测及未迁移全局/成员/初始化成本单列。

## 当前实施验证状态（2026-11-27）

73/73关键回归、12会话576/576普通协议、独立48/48计数与最终Photos组件24/24精确；
完整check:fast未通过（SDK饱和初始化20s观察在父版本也失败，独立24.08s后READY，原失败保留）。
相邻Photos父控制触及外部210s观察保护，未完成全序列。此ADR仍Proposed，未伪造独立审阅。
[最新证据与未关闭范围](../reports/2026-11-27-source-binding-navigation-follow-up.md)。


## 2026-11-28：恢复重放也承担一次中断债务

最终J完整检查的801通过/1失败前缀检出既有L3压力恢复回归；在冻结输入不变时停止并保留，
不是完整PASS。原1500ms非协作诊断注入在每个Worker第一次诊断生效。恢复后前台到来恰逢新诊断开始时，
原让路逻辑再次取消，1000ms原取消期限真实触发退役，排队补全返回-32603不可用。
独立原用例两次成功后第三次失败；补“实际恢复完成→新诊断已开始”屏障可稳定RED。
这证明受控非协作/恢复组合的缺口，不将它说成真实Photos已有卡死现场。

决定沿用本ADR唯一诊断所有者的`yielded`输入身份记录：Worker重放完成后，所有实际恢复的打开文档
在刷新后的工作区epoch/文档version上登记**protected重试**。替换已经中断它们一次，不再允许相同恢复输入
仅因前台需求立即被取消。原发布前文档/epoch/任务身份检查、close/dispose、global暂停和原Worker期限继续生效。
后续真实编辑/工作区刷新改变version/epoch，按原规则重新有一次让路机会。不保留旧文本/Worker/Program。

没有给queued前台添加隐式重发、恢复次数、期限或第二套状态机；它可能等待一次protected诊断完成，
这是诊断进展与有界前台优先的既有取舍。非协作工作仍受原绝对执行上限监督，不能无限保留。
公开原用例不放宽任何正确性/超时断言，增加真实时序屏障、精确1次恢复及恢复后0次无响应退役断言；
RED→GREEN已通过，后续以K完整候选为准。证据`.bench/project-proof-migration-20261128/pressure-*`。

K扩展针对性152/152 PASS、零跳过/取消，含完整原生产Worker压力/取消、前后台及本轮证明回归；K最终独立门禁仍待完成。


2026-11-28最终核验：K完整check:fast2884/2888通过，4失败为计数器插桩/旧测试清单（0skip/cancel），
恢复压力原用例已GREEN。正式L只修这两测试文件，受影响7/7通过，产品四产物同K。
完整L未重跑，不宣称全量PASS，合并前仍须canonical检查。规模576/576、Photos24/24与152定向证据有效；
完整成员/依赖证明成本、SDK partial及UI/Windows/耐久限制保持OPEN。细节见Nov28实施报告及final-verification-L.json。
