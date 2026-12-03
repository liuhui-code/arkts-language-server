# 冷Worker准备方案自审：共享prepare的必要性与边界

日期：2026-12-02。基线main `47cad0881969f447ebca3c0ae58f93e9d1fa630f`（PR #122）。

**结论：原方向需要收窄后实施。** 修复首次准备失败后丢失准备需求，并复用现有准备owner、取消与恢复机制；不建立“所有方法等待全局READY”的门闩，不承诺跨root执行隔离或冷构建变快。统一prepare入口之前，必须解决递归等待、背景任务来源和独立取消三项反例。

本轮按grill-with-docs自问自答，仅检查代码、ADR和既有证据，未改产品、部署、重启或运行新产品测试。[术语](../../CONTEXT.md)只记录语义区别；实现所有权在本文说明。

后续用户已授权实施并明确实际prepare默认1800秒；本文180秒讨论保留原审查时点，当前修订见[ADR0062](../adr/0062-cold-worker-preparation-admission-and-deadlines.md)。已准备域正常恢复诊断的后台来源边界亦由该ADR第7点澄清，不一律禁掉既有恢复诊断。

源码与原回归行号链接固定到上述main提交，避免后续实现改变工作树行号后混读。

## 证据与判定标准

- **已证实**：当前源码直接可见，或已有公开LSP子进程复现；两种证据分别注明。
- **静态风险**：调用链允许该路径，但未取得该交错序列的公开失败，不称为新确认缺陷。
- **待实验**：必须新增公开RED/GREEN或实际Zed观测，不能靠设计推断验收通过。
- B = `.bench/worker-cold-timeout-audit-20261202/`；S = `.bench/worker-cold-industry-review-20261202/`。原始失败、归档驱动校准失败均保留。
- 前置：[实测审计](2026-12-02-worker-cold-deadline-and-recovery-audit.md)、[固定上游调研](2026-12-02-worker-preparation-industry-design-review.md)。本文收窄后者第4节，未将其建议当成现有行为。

## 1. 最难的问题与回答

### Q1：历史已修复，为何还有失败？是否只是部署旧包？

**回答：不是一个可混为一谈的结论。** PR #105/ADR0031修正取消宽限误杀有限同步；绝对30/120/180s保留。PR #122恢复“曾成功准备的READY或SDK-partial域”，并不覆盖首次准备抛错、从未取得恢复资格的root。

源码：[initialize/prepare/request/wait](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/semantic/worker-project-preparation.ts#L42)。失败finally移除活动Promise；request未成功返回便不会设置restorableRoots；wait:96因此直接返回。后继define的冷Program落入普通30s。这是**公开受控复现已证实**的本地缺陷，不仅是静态推断。

B/failed-initialization-query.test.mjs先用测试专用1500ms准备截止制造第一次失败，换代后下一definition使用原默认30000ms，在有限31s构建中约30542ms失败。默认对照pair-r2中prepare约31.8s成功、define约30.1s失败。受控等待不是实际解析热点，也不证明用户现场原因。

本机旧安装缺PR #122是另一项事实；用户现场方法/版本/日志尚未锁定。不能用旧包解释已经在当前main复现的缺口。

### Q2：为什么原回归没有抓住？

**回答：重试入口不同。** [原用例119–130行](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/tests/semantic/unresponsive-worker-recovery.test.mjs#L119)在失败恢复后调用自定义readiness(true)，显式给了准备预算，没有直接definition/补全。已有18/18说明旧覆盖通过，不说明遗漏入口通过。

**公开RED**：初始化首次真实失败→等待物理恢复→不调用readiness(true)直接definition；另建同条件completion/resolve用例。**GREEN**：日志先出现真实共享semanticReadiness，再执行业务，当前目标/类型/textEdit精确，Worker不因该有限冷准备吃普通30s而再退役。不得靠预热或改大业务截止通过。

### Q3：最窄入口在哪？把read(prepare:true)转initialize是否足够？

**回答：会有自等待反例。** 当前[read:32、initialize:42、prepare:52](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/semantic/worker-project-preparation.ts#L32)是initialize→prepare→read(prepare:true)。直接把read转回initialize会加入自己。公开显式readiness当前又直接走read，不保证和startup的initialize单任务。

推荐只在现有WorkerProjectPreparation中拆清“公开准备准入/加入”和“私有实际发送prepare”。显式prepare与startup复用同一owner，业务入口等待它；底层执行不得再进入共享准入。prepare:false继续只读；captureSourceInputs属于本次证明读取，不能把另一个调用的报告/读集作为共享结果。

**拒绝条件**：自定义prepare与startup并发产生两次构建；只读查询启动构建；或prepare递归卡住。统一生命周期不要求另建调度框架。

### Q4：“同一root”究竟指什么？共享键是否该加所有revision？

**回答：沿用授权的逻辑root URI，不改路径身份。** [resolver:14–28](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/project/single-root-project-resolver.ts#L14)按URI去重并以URI为workspace id，并不是物理realpath归一化。前一评审“canonical root”用词不准确，不能借修复合并路径别名或全路径转小写。

共享范围是backend实例内的授权root；凭据还绑定root Supervisor身份、配置epoch、attempt身份。[现有凭据](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/semantic/worker-project-preparation.ts#L16)已经区分配置与Supervisor，继续复用。Map可仍按root索引，凭据不是一个仅含root字符串的成功标记。

普通body edit不得把每个document revision加入准备键，否则持续输入会反复全局准备。查询本身仍保留文档版本与磁盘/依赖终检。root内Program回收或局部增量更新也不自动等于整个Worker需重新bootstrap。

### Q5：同root并发真的共享吗？不同root是否互不阻塞？

**回答：只能承诺单任务归属，不能承诺物理并行。** 同root同有效尝试的A定义/B补全共享一次准备；新输入后的旧业务请求仍分别失效。不同root不共享报告/凭据，但[Worker runtime:98–104](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/semantic/semantic-worker-runtime.ts#L98)只有一个消息执行队列，同步编译会挡住另一root。

另一个**静态遗漏候选**：[initial-semantic-preparation:9–29](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/lsp/initial-semantic-preparation.ts#L9)串行准备roots。A进行时B可能尚无初始化记录，B直接查询仍可能进入冷业务；原跨root取消用例[154行起](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/tests/semantic/unresponsive-worker-recovery.test.mjs#L154)证明的是取消不杀别人的工作，不是跨root响应隔离。

必须补“B尚未开始准备时直接查询”的公开RED。若成立，在既有初始化owner登记授权root的待准备意图，让前台可加入/发起该root准备；不能直接Promise.all并发全量准备，也不能宣称本轮增加了Worker隔离。

### Q6：是否只需扩大restorableRoots？

**回答：不够。** 需要分别保留“该root有准备需求”“当前有哪次尝试”“当前世代准备凭据”。失败不抹掉需求，也不能登记成功；完成但不具备完整能力的报告不是永远失败。下一显式需求可启动一个受预算约束的尝试，不在finally自动无限重试。

最小状态语义为：待准备→准备中→已结清报告或失败；世代/配置变化撤销旧凭据。不是再套一层Worker运行状态机。失败记录不持有旧Program或旧请求signal；旧attempt的finally只能清自己的句柄。

| 事件 | 合法处理 | 非法处理 |
| --- | --- | --- |
| 前台需求遇待准备/失败 | 通过原恢复准入后创建一个attempt；并发者加入 | 每个等待者各建prepare，或自动清零恢复次数 |
| 单个等待者取消 | 仅结束其等待/业务资格 | 取消项目owner或发布其迟到结果 |
| 当前attempt结清partial/degraded报告 | 保存真实生命周期事实；查询另验资格 | 当READY，或永远循环prepare直到READY |
| 配置/世代变化 | 撤销旧凭据，合并当前合法需求的后继 | 旧成功/失败改写后继，或复用旧Program证明 |
| 超时/致命退出 | 进入原物理恢复；等待旧Worker退出 | 准备owner自行另建Worker绕过预算 |
| 后台诊断遇失败域/熔断 | 保留最新兴趣，等待获准的恢复 | 经内部prepare:true冒充显式需求半开 |
| 会话dispose | 撤销owner并沿原有界清算结清 | 新finally继续安排后继任务 |

### Q7：后台诊断会不会先抢走prepare，甚至绕过熔断？

**回答：这是扩大wait条件的阻塞性反例。** [request:76–77](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/semantic/worker-project-preparation.ts#L72)所有非readiness方法包括diagnose均进入wait；外层admit(false)之后，内部initialize→prepare却调用admit(true)。不能用prepare:true推断其来源是用户显式需求。

[supervisor:260–266](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/semantic/semantic-worker-supervisor.ts#L260)只对活动diagnose触发前台让路；[请求分类:28](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/semantic/semantic-request-lanes.ts#L28)把semanticReadiness归为global。诊断若先创建prepare，现有让路并不能取消它。这是**代码证实的机制差异，新增交错后果仍待公开实验**。

推荐保留来源：startup/前台/显式prepare/后台。后台可加入已获准任务，不能发起失败域修复或半开。暂缓的诊断由现有DocumentDiagnostics持有最新兴趣，在实际prepare结清后唤醒，不伪造recovery.complete或输入变化。

当前[诊断owner接口](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/lsp/document-diagnostics.ts#L31)没有准备结清事件，可能需要最小可退订hook；这不是已经存在的能力。不能让一个“等前台才会启动prepare”的诊断Promise永久占着quiescence，同时references.suspend等待它结束，形成互等。补公开“先诊断→references/定义”“准备失败→后台不重启”“准备完成→最新诊断恢复”对照。

### Q8：取消一个/全部等待者，谁拥有任务？关闭标签页呢？

**回答：共享任务归项目/会话，不归第一个等待者。** [waitForTask:105](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/semantic/worker-project-preparation.ts#L105)支持独立停止等待；但initialize直接把首个query.signal带入prepare，不能假定所有入口天然安全。

需拆开owner取消与每个等待者signal。A取消只结清A；B继续；所有等待者取消后，项目仍存在的有限准备可继续供后续请求使用。不能发送已取消A的业务或自动重放A。项目/会话终止需撤销任务，解除监听器并等待原有有界关闭。

[proxy.close:212](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/semantic/semantic-worker-proxy.ts#L212)只关闭文档，不是移除项目；[dispose:450](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/semantic/semantic-worker-proxy.ts#L450)才结清恢复与Host。当前没有可据此宣称完整动态root移除的API。关闭重开文档不能无谓清掉共享准备，真正会话关闭必须测试待办/Worker均结清。

### Q9：SDK partial是否导致不断prepare？能否直接按capabilities跳过校验？

**回答：两者都不能。** [ADR0021决定3/4](../adr/0021-sdk-input-quality-and-service-availability.md)明确SDK不足不等于Worker故障。取得真实SDK-partial报告就结清一次尝试，不循环等全局READY；已证明的局部能力继续原路执行，完整引用/重命名保留完整资格。

“按能力准入”仅复用已有Worker内部query-input/source/scope/final证明；不是父线程看到字符串数组便允许当前查询，也不是prepare凭据当缓存证明。已有安全能力若位于被同步prepare阻塞的同一Worker，不代表现在就能并行返回。未实现的新语法降级不在本次承诺中。

**拒绝条件**：因SDK partial重建Worker；让局部定义等待完整READY；完整查询静默少返回；用空补全/null冒充未准备。

### Q10：配置/SDK/世代变更，迟到成功或失败能污染后继吗？

**回答：现有guard有用，但不应仅据此宣称全部安全。** [prepare:55–64](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/semantic/worker-project-preparation.ts#L55)比对配置和Supervisor身份；request:81–88更新completed/restorable在该外层检查之前。新增记录必须按attempt和当前域提交，旧finally/迟到异常只能结清自己的任务。

Worker物理退休后Host清掉root Supervisors；恢复重放最新输入不恢复旧Program。新世代不能借旧WeakRef/成功报告。配置变化允许合并后继准备，旧输入上的LSP请求沿[RequestFreshness](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/lsp/request-freshness.ts)失效，不绕成后台重放。

**公开交错**：A准备中改SDK/配置→B加入；A迟到成功/失败；同root下一代成功→旧finally；文档移动/替换与取消并发。GREEN必须观察到当前精确结果、单终态且旧凭据不再准入。普通编辑不增加全局prepare次数；最终核验不删。

### Q11：恢复预算耗尽、half-open、部分成功如何处理？

**回答：共享prepare不产生新恢复预算。** [FailureRecovery:50、62–98](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/semantic/semantic-worker-failure-recovery.ts#L50)保留累计3次、180s频率3次、新权威输入+显式需求半开；等待者数量、准备ACK、同输入偶发成功都不能清零。后台不能借内层prepare:true取得显式资格。

SDK-partial prepare本身不按READY关闭探测，但后续真实有效局部查询应能按原合同证明健康，不得先要求全局READY才能发查询。[watchdog:80–82](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/semantic/semantic-worker-watchdog.ts#L80)对非readiness主要看协议ok、同步与取消状态；typed拒绝是否在实际序列中误判健康是**待实验**，尚未确认新缺陷。

同版本正常构建异常可显式重试，区别于耗尽物理恢复预算后的熔断。环境恢复但输入未变不会自行半开，这是Accepted0020现有边界；若要增加人工/环境修复解锁信号，需另决策，不能暗中清零。

### Q12：等prepare会不会让Zed首请求超时？为什么不立即拒绝？

**回答：可能，但当前没有真实Zed该轮截止证据。** 已测30s来自本项目父端watchdog，不能称Zed固定30s。等待共享prepare避免业务期限被错误消耗，不会消除冷构建；进度不会自动续客户端期限。

保留默认共享等待及调用者独立取消；实际准备失败/熔断/资格不足时用现有明确拒绝。把所有冷请求立即拒绝会改变首次点击行为，而且Zed不保证重发。不要凭空加一个“等待X秒”的新阈值；若真实Zed证明等待无法满足交互，再单独评审有限等待/可证明能力路由。

只有在已有当前能力证明且执行资源可用时才能先答；不能把陈旧、默认空结果包装成成功。尚无必须由用户当下决定的UX分叉，此项不应阻塞窄修复的RED/GREEN，但阻止宣称真实首点击验收通过。

### Q13：180s准备+30s业务是否可承诺210s完成？热查询会变慢吗？

**回答：不能承诺210s。** 父端未发送等待、Worker启动/registerRoot、共享prepare已运行多久、排队、恢复、业务执行和客户端截止有不同起点。不同请求的重叠等待也不能相加成CPU成本。

[watchdog:96–126](https://github.com/liuhui-code/arkts-language-server/blob/47cad0881969f447ebca3c0ae58f93e9d1fa630f/src/semantic/semantic-worker-watchdog.ts#L96)已发送未执行使用max(方法预算,180s)，执行从started计。现有unresponsive.elapsedMs从sent计，queue失败的limitMs却显示方法预算；应补日志口径，不能由30000字段直接判已执行30s。不要借观测修正改变计时基准。

收益只能先称“减少错误退役与重复冷构建”，不是冷构建变快。热态应仅命中现有有效凭据后走原查询；不能多发readiness报告、全成员扫描或prepare。须以Program/prepare次数及同条件时延分布证明没有成本转移。500ms仍只是体验目标。

## 2. ADR逐项对照：落实、扩展与需要另决策

| ADR/状态 | 具体约束 | 本次判断 |
| --- | --- | --- |
| [0020 Accepted，决定1/3/4](../adr/0020-failed-semantic-build-recovery.md) | 失败不借成功证明；同版本重试；租约清算；取消单终态 | 保留并落实。没有字面决定“每次直接查询均先自动prepare”，不能把新路由包装成旧文已全覆盖 |
| 0020决定5/6 | 共享物理恢复预算、输入重放、半开及热态复用 | 保留。后台绕过半开、同输入清零或新增恢复器均拒绝 |
| [0031 Accepted，决定2/3/4/6](../adr/0031-cancelled-read-compiler-synchronization.md) | 有限同步清算、绝对截止、单调终态、取消不证明健康 | 本次落实，不改30/120/180s；按进度续期或修改取消边界须单独修订Accepted合同 |
| [0021 Accepted，决定3/4](../adr/0021-sdk-input-quality-and-service-availability.md) | SDK-partial可用与全局完整资格分离 | 全局READY门闩与之冲突，不采用 |
| [0061 Proposed，第10点](../adr/0061-completion-operation-scope-and-readiness-owner.md) | 成功READY/SDK-partial域跨Worker实际恢复 | 首次失败域是覆盖扩展，不是第10点原文已保证；应在Proposed补充原因/验收，不能追认Accepted |
| 0061 Proposed，第12点 | 配置/世代凭据、独立取消、准备与业务各自期限 | 复用并补齐全入口归属；不借本轮自审伪造独立审阅记录 |
| [0059 Proposed，决定3/8](../adr/0059-completion-input-admission-and-global-readiness.md) | 查询准入不是全局READY；准备提示不颁发有效性 | 原query proof保持；共享准备不替代本次证明 |
| [0054 Proposed，决定/状态表](../adr/0054-bounded-foreground-diagnostic-yield.md) | 对真实diagnose有限让路、公平性与旧请求取消 | 不能假定它已覆盖等待前的semanticReadiness；准备来源与诊断恢复需补明确合同 |

0020标题中的“尚未合并”是当时阶段说明，不能覆盖后来代码事实；0061虽已有实现，文档状态仍Proposed。无需新通用状态机ADR，后续实施可在0061/0054注明扩展及证据；改变Accepted边界才单独决策。

## 3. 修订后的最小实施顺序与端到端验收

| 顺序 | 公开可证伪的RED/对照 | 最小实现与GREEN/拒绝条件 |
| --- | --- | --- |
| 1 首次失败入口 | 先可控首次构建异常或退出，下一次prepare内31s有限工作；直接definition及completion→详情；不调用预热API | 保留原默认180/30；共享准备真实发生，精确结果且无该路径第二次错误换代。另保留原1500ms表征，不拿它做31s成功预算 |
| 2 owner与共享入口 | startup+显式prepare+两业务并发；只读prepare:false/capture各自证明；首等待者取消、全部取消后新请求 | 一有效尝试/域，无递归、自等待、取消串扰或错用读集；失败下一显式需求可重试，无finally重启循环 |
| 3 前后台与多root | 诊断先到→前台/全局请求、B未开始准备时查询、A同步中B取消 | 来源不绕预算；暂缓诊断可结清并按当前版本恢复；无互等。不同root执行阻塞如实记录，不新增Worker掩盖 |
| 4 过期/恢复/关闭 | SDK-partial、配置/SDK/输入变更、迟到终态、连续/间歇失败、typed拒绝、半开、mutation、dispose | 原预算、物理退出、未保存输入、单终态、旧世代隔离成立；无假健康、无静默不完整、无监听器/悬挂任务残留 |
| 5 默认及大工程 | 同SDK/Node/候选，2048/20004/Photos30K冷暖、首次失败后定义/补全、热重复/编辑撤销 | 分列等待/队列/执行/终检和端到端，记录prepare/Program/Worker次数、退出原因、资源及精确结果；不能只凭不崩溃验收 |
| 6 真实Zed | 安装与运行身份一致；首次定义/补全的等待/取消、后继交互恢复、后台诊断交错 | UI与协议分别记录；实际客户端先超时或首次点击不可用就保留失败，不用协议成功替代。无默认2/4GiB停线回归 |

完成候选仍需适用完整检查；当前main独立CI的4项membership恢复失败另行定位，不称已全绿，也不归因30s。恢复后同条件正常有限构建可以复用，真实不返回仍按原绝对截止退役；两组必须同时成立。

**拒绝整套方案的条件**：只有通过延长阈值、清空所有缓存、删最终核验、回空成功、自动重放旧请求或绕过恢复预算才能GREEN；或热路径每次重新prepare。出现任一项需回到设计，不批准局部绿色掩盖合同破坏。

## 4. 用户决定与剩余不确定性

窄修复无需新增必须由用户决定的事项；本轮也不启动实施。共享任务归属与首次失败域覆盖可以按上述RED/GREEN推进评审。

若进一步选择进度续期、调整30/180s或恢复次数、输入未变解锁熔断、所有冷请求立即拒绝、陈旧/部分答案或多Worker架构，则需要独立产品/ADR决定，不能由本次方案顺带批准。

尚未证实：本次用户现场的部署/方法/退出原因；多root未开始准备的公开失败；诊断暂缓互等的实际可达性；typed拒绝误补健康预算；修复后的真实Zed首次请求是否来得及完成。这些都不能从已确认的首次失败入口缺陷推导为同一根因。

文档校验：git diff --check通过；本文及术语/调研文档的本地链接目标存在；B/source-identity.json中1135项源码/脚本/测试/配置输入逐项SHA256核对未变。没有本轮新RED/GREEN、完整门禁或UI通过声明。
