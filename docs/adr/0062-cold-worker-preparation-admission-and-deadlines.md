# ADR0062：冷Worker准备归属与独立执行期限

2026-12-13：[ADR0068](0068-nonblocking-navigation-preparation.md)经用户授权修订definition/typeDefinition的前台等待合同；响应与原准备owner生命周期分离，期限和恢复政策保持。已实施并通过本地定向验证，验收边界见该ADR。

- 日期：2026-12-02。
- 状态：Proposed，用户已明确授权实现；**实际prepare默认1800秒是本日用户明确决定**。不将其余设计或未完成验收追认为Accepted。
- 父版本：`47cad0881969f447ebca3c0ae58f93e9d1fa630f`（PR #122）。
- 依据：[实测审计](../reports/2026-12-02-worker-cold-deadline-and-recovery-audit.md)、[固定上游调研](../reports/2026-12-02-worker-preparation-industry-design-review.md)、[自审](../reports/2026-12-02-worker-preparation-design-self-review.md)。

## 问题与决策边界

首次初始化失败移除活动Promise，没有成功报告便没有restorableRoots；换代后的直接定义可以绕过准备，在普通30秒命令内冷构建。旧回归通过显式readiness(true)重试，未覆盖真实查询。PR #122已覆盖曾成功的READY/SDK-partial域，不是该旧修复整体回归。

用户本轮决定将实际准备执行期限180秒改为1800秒。本ADR明确修订ADR0031决定3中**实际prepare执行的默认值**，不改其取消/单调清算及绝对上限规则；ADR0020的180秒恢复频率窗口、累计3次自动恢复、退避、输入重放、旧世代隔离、半开条件不变。

## 决定

2026-12-03补充：[ADR0065](0065-first-group-derivation-and-demand-preparation.md)的组准备不改变本页项目/世代owner。
SDK-partial任务已结清不等于目标组Program已建立；局部能力按需准备仍须复用原取消、恢复与期限归属。
不允许通过新预热来源抢半开、重新消费初始化豁免或使普通业务隐式变为1800秒。

1. 沿用WorkerProjectPreparation，不引入第二套Worker状态机/恢复器。授权逻辑root URI是共享范围；配置epoch和真实Supervisor弱身份是准备凭据。保留待准备意图、活动attempt和成功结清凭据三个不同事实。新attempt开始即撤销旧凭据；同世代后续准备失败也不能借旧成功跳过准备。失败不能抹掉意图或颁发成功凭据，已消费的初始化豁免历史不重置。
2. startup、显式prepare和前台查询加入同一活动任务。公开加入与私有实际发送分离，避免initialize→read→initialize自等待。只读prepare:false不主动构建；内部captureSourceInputs仍获取该读者自己的当前证明，不共享别人的读集。
3. 准备归项目/会话owner；调用者signal只结束自己的等待。所有等待者取消也不自动杀掉项目有限准备。dispose撤销owner、清监听器和记录，沿原有界Host关闭回收。关闭标签页不是关闭项目。原业务请求不会自动重放或二次回包。
4. 首次失败后，下一真实definition/补全/详情等前台请求，先按原恢复准入加入/创建当前世代准备，再进入业务。尚未轮到串行startup的其他授权root也使用该入口；不同root仍共用物理Worker，不宣称同步编译执行隔离。
5. 取得实际partial/degraded报告可结清准备，不能循环等全局READY。局部能力继续既有query/source/scope/final证明，完整查询保留完整拒绝，准备凭据不是结果缓存或全局资格。
6. 首次失败且从未结清准备的域，诊断不发起修复：DocumentDiagnostics保留最新兴趣，在实际准备结清后恢复当前版本，不制造输入epoch变化。悬挂兴趣不占有永久quiescence，取消可结清其等待。
7. 保留已准备项目在正常物理恢复后自动恢复诊断的既有可用性合同。其共享恢复准备标为restoration，**后台身份一直传到admit/assert/raw request**；不能因内部prepare:true变成显式需求、触发半开或抢占探测。半开只有原显式证明成功后才唤醒后台。此处比自审“一律不由后台启动恢复”的措辞更精确：不能破坏0020既有的恢复后诊断发布。
8. 配置/SDK或Worker世代变化撤销旧凭据；旧attempt只能结清自己。原content-modified合并重试保留，已取消业务不被重新创建。普通body edit不成为全局prepare键，不新增热查询全局认证。
9. **实际prepare**使用默认1,800,000ms执行截止，可由既有ARKTS_SEMANTIC_PREPARE_TIMEOUT_MS显式覆盖。从原started计，不按活动续期。最初仅`semanticReadiness {prepare:true}`；[ADR0065](0065-first-group-derivation-and-demand-preparation.md)明确加入内部`prepareDocument`实际组准备。它不返回根级资格、不绕过共享owner，也不扩大普通业务方法的执行预算。普通业务仍30,000ms；只读readiness保留原默认180,000ms；references/rename/incomingCalls仍120,000ms；mutation仍10,000ms；取消grace仍1000ms。只读readiness与posted队列均不再借用PREPARE_TIMEOUT覆盖，避免新准备值扩散到其他阶段。
10. 已发送未执行的队列期限与准备执行预算拆开：原默认180,000ms队列基准保留；普通/全局/mutation显式执行配置更长时沿原max关系。实际prepare的1800秒以及其覆盖值不再扩散到队列。父端尚未发送的共享等待不是这条posted队列期限。
11. 日志区分准备attempt/origin/结清状态、准备等待、posted排队与执行。unresponsive.limitMs显示实际触发阶段的上限，另记queueLimitMs/executionLimitMs、queueMs/executionMs和preparation。elapsedMs仍是自sent的总区间，不能与包含区间重复相加。

## 时间账及用户体验

1800秒是监督端给真实prepare的执行机会，不是目标耗时，不延长Zed客户端自身等待，不承诺端到端1830秒；父端等待、启动、恢复、其他root排队和客户端取消各有起点。查询首请求仍可能先在Zed被取消。日志/协议通过不等于真实Zed UI验收。

真实准备超过1800秒、业务超过原上限或真正不返回仍应退役；连续故障仍应熔断。该方案只消除准备入口与计时归属缺口，不宣称冷构建热点、OOM、SDK或所有用户现场已解决。500ms继续是允许波动的体验目标；不恢复默认RSS硬预算。

## 替代方案及不采用原因

- 只扩大restorableRoots：不能解决显式prepare重复发送、首等待者取消和后台半开来源丢失。
- 普通查询一律改1800秒：掩盖错误入口，改变业务保护，不采用。
- 所有能力等READY：违反0021及0059/0061能力边界，不采用。
- 一律禁用换代后后台准备：会使已准备项目的中断诊断永久等下一用户动作，违反既有恢复可用性，不采用。
- 活动无限续期/清零恢复预算/空结果成功：破坏有界性或正确性，不采用。
- 新增多Worker或语法服务：本轮不需要，且不能由共享Promise获得同等隔离，不采用。

## 验证与回滚

公开真实子进程、Content-Length stdio RED/GREEN：首次失败→换代→直接精确定义、补全/详情；显式prepare与业务共享/独立取消、全员取消后继续使用；暂缓诊断恢复；配置/输入/世代变更；正常恢复诊断、真实不返回、mutation、连续/间歇失败及关闭。

反证验收同时要求：准备等待者取消后，项目任务可实际完成READY/正确覆盖，不能中断它；普通定义/引用自己的输入check仍必须真正合作取消，不能借共享任务屏蔽。取消ACK不等于项目提交或清算完成，资源断言应跟随实际公开终态/清算收据。旧世代补全recipe保留原item的安全fallback，新列表的当前item必须能精确resolve，不能混称详情成功。

测试专用父线程performance.now偏移验证181秒prepare仍可完成、1800秒仍强制退役、普通30秒及跨rootposted队列180秒未扩大；独立Date.now偏移验证179秒拒绝/181秒允许半开。两种时钟不互相冒充，产品无虚拟时钟开关，不实际等30分钟。记录测试失误与原始RED，不以筛选后的计数冒称全绿。

当前候选结果、命令、源码/产物身份及未闭环项见[实施记录](../reports/2026-12-02-cold-worker-preparation-implementation.md)。0061及0054仍Proposed；本ADR不会改写历史验收状态。

回滚须成组恢复owner/诊断来源与结清通知及相关回归，不能只移除等待者围栏。执行预算和posted队列/恢复窗口必须继续语义分离；若回退1800秒这一用户决定，需明确授权，不由失败测试静默退回。


2026-12-03实现补充：[ADR0065](0065-first-group-derivation-and-demand-preparation.md)将文件监听的明确配置变化
纳入同一项目准备owner的按root配置身份。它撤销准备资格，不将任意watch/rootDirty当作恢复预算重置；
共享任务的Worker世代、等待者独立取消与原半开/频率上限继续生效。普通body编辑仍走已建立owner的原增量路线。

## 2026-12-04 实际范围与模块资格补充

见 [ADR0067](0067-query-scope-preparation-and-module-qualification.md)（Proposed、用户授权实施）。根准备结清不证明目标实际覆盖；内部范围需求回到原项目/世代 owner，在既有1800秒准备执行预算内共享，不延长普通30秒业务期限。根图完整性与逐模块/依赖闭包资格分开，失败候选、未知全局输入及完整搜索域不得过滤。本文原始取消/恢复、输入身份和最终围栏不变；不追认 Proposed 为 Accepted。
