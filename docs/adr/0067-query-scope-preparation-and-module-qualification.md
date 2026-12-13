# ADR0067：实际查询范围准备与逐模块资格

2026-12-13：[ADR0068](0068-nonblocking-navigation-preparation.md)落实有效空不触发original准备，并修订definition/typeDefinition的范围需求交接为非阻塞响应；其他能力保留本页有界后继。方案2执行隔离待审。

- 日期：2026-12-04。
- 状态：Proposed；用户明确授权实施两步，不伪造独立评审或Accepted。
- 基线：bb795db。依据：[覆盖调研](../reports/2026-12-04-program-coverage-industry-review.md)、[模块/发现调研](../reports/2026-12-04-module-qualification-and-discovery-industry-review.md)。

## 决定

1. 根报告结清、owner驻留、实际Program包含目标及合法范围为不同事实。只有原owner实际观察的Program/Host元数据可用于被动准入；不能为检查覆盖先调用会同步构建的getProgram。
2. 保留0065的严格组准备；无适用组不代表original范围已热。明确的original范围准备由0062原项目/世代owner拥有、共享，实际Program/checker覆盖目标并核验输入后才结清。它不得被记为组成功或根READY。
3. 实际范围准备归原1800秒执行预算，业务/队列/恢复/取消期限不变。等待者只取消自己的等待。准备失败、配置/输入/世代变化撤销相应回执，旧continuation不覆盖新任务。原业务只按当前输入产生单一终态。
4. 普通定义及恢复诊断不得隐式承担尚未准备的全root范围。业务内确需扩大范围时，以明确需求结束该命令，原owner共享准备后执行有界后继；有效空结果不自动证明输入不全。冷高亮/inlay仍机会式null、不创建准备、不抢half-open。
5. 配置图保留有效模块、失败候选、来源与未决边；完整图资格与逐模块/操作资格分离。target未知不伪造默认值；C→坏B不能被过滤成没有依赖。稳定unit仍须真实root/product/module/target及合法源归属。
6. A独立且本次依赖/global范围可证明时，不因B局部错误撤组；未知全局影响、共享SDK/ambient/合并声明、根发现冲突仍保守处理。相同资格规则用于父端提示与Worker实际选择，Worker独立核验。
7. 发现与负缓存记录具体读取/匹配原因，配置创建/修复可同会话重新发现。失效跟随实际配置、依赖和全局域及原witness，不给旧证明重盖新版本；热body编辑保持原增量owner。
8. 局部模型可用不授完整引用/rename资格；完整搜索须覆盖或证明排除所有必查域，未知域不能被删掉。原完整安全控制路线、官方编译器权威、0064当前输入/发布围栏保持。

## 关系、取舍及验证

本ADR补充0062的实际scope需求，明确修订0065“无适用组之后”的交接；0066辅助准入和0064输入合同不放宽。
补充0019真实稳定unit与逐查询证明，不以过滤坏模块或缩搜索范围达成性能。根配置/SDK整体未知时，不承诺所有文件都能隔离。

拒绝：全业务延长超时、getProgram被动探测、默选target、无条件inferred语义、忽略global、无限重试和失败清全缓存。
代价：新增明确scope需求/回执与模块错误事实；复用既有owner/调度/生命周期，不另建通用框架。

公开RED/GREEN覆盖SDK-only/graph-gap、精确定义及必要扩范围、A/B/C/global、配置修复、共享/取消/换代、真挂死退役和完整引用安全。
最终适用完整门禁与同Photos30K复测单列；未执行的UI/Windows/耐久不得冒称通过。执行状态见[计划](../plans/2026-12-04-query-scope-and-module-qualification.md)。

## 实施细则与失败隔离

内部 `prepareScope` 只表示合法 original 范围；`prepareDocument` 保持严格组语义。Worker实际观察的Program/当前Host根集合产生被动覆盖需求，类型化的 `scope-preparation-required` / `group-preparation-required` 是内部交接，不能直接作为LSP成功或触发Worker恢复。原命令先结清，父端最多交接一次，再按当前文档版本/输入围栏执行业务；第二次拒绝直接失败，禁止无限重试。

同一项目原owner中的范围任务以root、输入revision和真实Worker身份合并；实际构建的Program与checker成功、目标与Host根覆盖、query-inputs/final成功后才能返回。单等待者取消不取消owner任务，输入/配置变更和dispose撤销任务，continuation不得覆盖新owner。旧/无上下文的核心与验证Worker保留原调用合同，不借全局可变标志传递请求状态。

图保留合法units及失败候选（moduleRoot、配置来源、原因）、逐边未决source/name/specifier/reason。缺target不创建伪identity。语义目录枚举保留失败模块的物理受管候选，**目录发现不等于target准入**；否则global或完整引用候选会在证明前消失。初始化既有源码role事实识别共享global/ambient/opaque输入；这些输入归属不合格模块或根配置整体未知时明确拒绝语义答案，保持根报告partial，不发布空成功。修复配置后由既有witness/namespace/config mutation重新发现、撤旧路由并准备当前组。

逐模块隔离并不表示本轮已经实现最细粒度的配置缓存失效：配置更改仍可撤销根级派生和准备回执；这是保守代价，禁止在没有新的输入证明时保留旧回执。完整引用/rename仍沿原候选全集与最终证明，只允许完整结果或明确拒绝，不把局部组赋予全局资格。


## 完整门禁发现的边界修订（2026-12-04）

`full-resumed1`的真实公开调用关系回归说明：成员目录partial时，局部prepareCallHierarchy仍可合法成功，而incoming必须维持原`project-membership-incomplete`拒绝。不能把所有“target未覆盖”都强制送完整original准备。因此内部需求还区分受限current-document范围：它只准备当前文档/已打开覆盖及实际依赖，不授完整成员资格，也不使完整引用、rename或incoming成功。合法original范围仍要求完整目录；严格组准备仍不能假冒文档准备。

`prepareScope`的闭合selector只允许默认original或`scope: current`，不接收客户端随意指定的根数组。任务key区分root、范围类别及current目标URI，再附原输入revision/世代；两类任务不能互借成功。调用关系follow-up的`documentVersion=null`不直接传入准备RPC：打开文件绑定实际版本，磁盘快照绑定0，原follow-up的指纹、新鲜度和单一终态合同保持。

目录不完整下交互范围显式选current模型，避免热查询又被历史推断入口扩大。实际Host是否要求complete scope由原Host元数据判断，不能凭一次视图缺少membership字段误判完整/partial。此修订来自既有公开RED，非延长期限或放宽完整性断言。

失败模块仍可有已知依赖；这些依赖保留在失败候选事实中。合法unit的反向身份列表禁止出现undefined或伪造target，整个图仍complete=false。公开模型RED/GREEN与LSP A/B/C对照共同验收。


## 应用全局域与目录候选的边界（Photos回归）

目录中存在、词法上像global，并不证明该文件是应用的隐式根。Photos里的模块根构建脚本是CommonJS风格，保守语法role可标ambient，但未被选中应用target的sourceRoots包含；把它们直接加入allowed会使SDK全局独立性证明失败，扩大到21832个编译入口。

`isPotentialSemanticGlobal`按已选target的词法**及物理**源码根判断隐式应用global，保留既有`.d.ts/.d.ets`声明域。target未知时，保留`module/src`内可能的global；依据现有moduleScope对所有合法sourceRoots的约束，可排除src之外的未引用普通源码作为隐式全局根。无法定位归属的潜在全局仍保留未知，不凭文件名猜测。

该判断不删除目录成员/索引facts，不阻止显式import、package entry或原完整搜索；它只区分隐式应用根和可被加载的目录候选。不是hvigorfile文件名黑名单：公开RED/GREEN同时覆盖同位置任意命名脚本，源码根内真实global反例必须保持有效。缺target/坏依赖不得因排除构建脚本而被伪造为完整图。


## 三种状态不得混同

没有任何合法unit身份、但保留失败候选时，配置图可标unavailable；有健康unit与坏unit并存时图仍保留健康unit，完整性单列。这个配置图状态不同于SDK部分能力报告：prepare的SDK-partial早退出没有颁完整项目身份/覆盖，目录候选保留后仍可报告SDK partial；不能为了维持旧测试中的degraded标签重新丢弃候选或禁止已可证明的局部TypeScript查询。

资源/源码别名公开回归精确要求该SDK-partial分支readyCapabilities为空、inputIdentity/coverage为空、无original Program输入证明，目录源数真实保留；原物理别名变化必须触发源码维护、查询正确性和单Worker断言不变。图不可用、SDK部分可用、单次操作可证明是三个不同层次，不授予坏target稳定组身份。

## 目标不在选中源码根时的归属

模块目录包含关系不能代替选中target的源码归属。父端组提示、Worker选组及范围装饰共用词法与物理源码根判断；不能在选组拒绝后又由装饰阶段把目标投影掉。已配置模块中的源码根外文档不获稳定组资格；保留原合法范围及overlay推断根，由original准备交接覆盖实际Program/checker。没有局部作用域证明时不能主动缩为仅含文档的模型。已有operation proof不得被丢弃以绕过完整性要求。

公开RED先返回group-preparation-required，修正选组后仍被装饰成SDK-only，准备最终覆盖检查拒绝。修复同时覆盖路由与装饰，不删除覆盖或新鲜度检查。

追加ambient/有效空结果RED否定了中间候选的current-document回退：它遗漏项目ambient，且与同一root original模型来回切换，触发第二次准备需求。已撤销该投影，公开回归必须一次准备即可精确定位ambient声明，并在连续空结果时不循环。既有目录partial下合法current范围仅用于原有局部能力，不能推广为所有无组文件的语义资格。保持单次有界后继，不以增加重试次数掩盖范围错误。

## 全量回归后的交接收窄（2026-12-05，仍为Proposed）

补全不能以根上的operation metadata存在代替目标的已选源码/合法依赖闭包归属。目标在selected sourceRoots之外时继续合法original回退，所选target未知时仅允许已有局部能力、明确incomplete，不合并互斥target全局。发现目录成员和编译器目标准入仍分开；完整引用/rename不能因此缩候选。

补全显式启用分批trim时，同一业务命令内已实际覆盖目标的projected owner可在trim后按原有有界批次重建。许可绑定该命令的ALS、engine和组，仅由真正trim产生并由下一批消费；不得跨命令、owner或原完整范围使用，不绕过最终输入围栏。初始SDK-only、缺目标和全局冷范围仍需父端准备交接。

无适用组与选中组却无法构建不同：前者prepareDocument明确返回false/inapplicable且不得暖其他owner；后者保持失败可重试。两者均不能产生prepared成功回执。

追加无配置公开RED后明确：目录complete只证明发现范围，不决定编译模型类别。调用方显式选择current且视图有current根、无group/operation proof时，缺目标交接current准备；目标已实际覆盖后的根增量及同命令显式trim仍按current处理，不能误归original。完整original及operation proof的full fallback保持严格完整根门槛；不能自动把所有无组文件变为current。没有operation全局证明的Native候选分批仍须完整返回本批所有候选/详情，同时用CompletionList.isIncomplete明确全局边界，不能以Native候选ready冒充工作区全局补全完整。完整引用/rename不借此缩范围。

准备交接不能重置原业务的输入权威：发出类型化冷需求前，先完成原workspace源码、配置、operation和membership围栏；已变化的输入直接拒绝，不能借准备后继重盖证明。

原范围准备成功到前台后继结清之间，同根后台诊断不得改写该owner的Program输入。以既有producer/consumer生命周期cell标识这段窗口，prepareScope的封闭foreground标记才可授予此调度保护；诊断自身的准备不授予。Worker在实际执行点先遵循取消winner，再向后台产生明确preparation-pending终态；父端复用现有诊断deferred机制，在cell结清的现有准备通知上恢复最新文档。没有新deadline、固定sleep或恢复预算消费，正常输入失效/关闭/取消仍结清资源；不同root不因该保护互相阻塞。此限制仅保护交接，不赋予READY或输入新鲜度。

编译器PerformanceDotting.getEventData会消费记录；实际prepare读到的构建事件须在该处保存正证据，交给原coordinator计费/可选L2 rearm。业务后继零构建保持零，不以准备总时长或文件数推算编译成本，不重复累计包含区间。

- 被动冷门槛不同于普通增量同步。实际operation proof仍为projected、且同一owner已观察Program包含目标时，新派生根按既有增量及最终围栏处理；不得用全Host根已在旧Program中作为每次增量更新的前提。无投影的original扩范围、缺目标、实际prepare成功回执仍严格检查覆盖。
- 单根组也需要有效operation owner。原0065按根数跳过元数据的捷径在SDK修复后造成“选到了冷组，但准备入口不承认它”的循环；撤销该捷径，保留实际暖回执避免重复准备。代价是单根full-SDK场景同样承担一次元数据准备，不能伪称无成本。
- prepare命令返回与逻辑查询结束是不同的资源边界。每个共享任务有独立的固定四字节生命周期单元，producer及每个逻辑查询各有引用；它与命令取消单元分开，不传输入资格或恢复权限。成功准备在原coordinator上保留租约，直至所有实际消费者终态；单等待者取消只释放自己的引用，所有人取消后producer结清也能释放。输入/配置/世代变更及dispose撤销相应生命周期。
- Worker在命令、控制/压力边界及一个unref的短轮询中清算已结束单元；轮询只读取单调所有权状态，不是TTL、超时续期或新的压力策略。失败不保留成功租约，正常dispose先清算保留租约，真正阻塞仍由原监督器执行截止并物理终止。测试必须证明取消后可驱逐、查询后lease归零，不能只验证查询变快。
- 原references/rename/incoming的120秒全局执行及既有prepare/verifier/压力准入保持，不把普通30秒业务的冷交接套入这些内部完整搜索路径。执行类别和监督器共用同一判定，队列优先级与执行期限仍是不同概念。完整候选和最终证明不变。

### 未打开文件、在途投影与已知排除边的补充

1. 磁盘查询没有didOpen记录；现有组owner必须接受服务器持有的version0/rootUri/text快照，并用原diskSource协议送达严格prepareDocument。不得向打开表插入伪文档。打开/磁盘等待者使用同一组owner、输入revision及世代；Worker仍拒绝与已打开overlay冲突的磁盘输入。
2. 租约既要保护context不被压力驱逐，也要防止排队诊断在业务后继前把目标从Program投影中移除。实际成功prepare的owner/目标可在生命周期有效期间保留为该同一engine的根；只允许原operation proof已准入的fallbackRoots，不引入外模块、任意客户端根或新资格。无活动预约时原数组直接复用；不为热查询全量复制组成员。结束、失效和dispose撤销预约，不永久积累历史查询入口。
3. 已结清但仍被消费者持有的producer不再等于当前Program覆盖证明。收到实际typed coverage miss时，从任务复用表撤下已结清producer，旧租约仍由原消费者结清；独立生命周期集合确保已撤下任务也能在输入/配置变化时撤销。不得反复join一个已明确不能覆盖目标的旧成功。
4. 物理工作区边界已证明拒绝的包依赖与未知依赖分开。保留`local-dependency-outside-workspace`边与根complete=false，不让它伪造依赖成功；它不能向有效模块注入未知全局。图构建的实际realpath决策由现有LoadedConfigurationWitness.observePath拥有、前后核验及最终检查；链接替换必须撤销原排除证明。没有物理证据的缺失/坏清单、未知target/ambient仍保守处理。完整refs/rename资格不因局部放行自动获得。
5. 监督端使用的生命周期模块只含纯资源/路径元数据，不得导入compiler-query-timing或编译器。编译计时仍在Worker内；公开parent-compiler-isolation必须GREEN。新增迁移反例及范围复验见实施报告，不以局部通过代替最终门禁。

### 诊断能力与完整模型资格的边界

- 执行语义工作所需的被动范围准入不依赖READY认证开关。配置诊断可以不认证全根READY，但不能因此在30秒diagnose里冷建original；仍走原owner的1800秒范围准备，输入围栏和后台/前台调度约束不变。纯trim等非语义操作不申请准备。
- 已声明模块却没有合法target时，不得把其全局声明当作完整original/source-candidate模型；统一检查所有完整查询策略，不能只挡普通定义。这不等于拒绝未配置文件、有效target的坏依赖或SDK-partial；它们仍按真实能力和范围证明处理。
- 无效target自身保留当前文档配置诊断，显式报告配置错误，不赋予完整引用/rename资格。修复配置后按原witness/版本失效重新选择合法模型，不能永久绑定错误局部模型。新增公开回归和状态见实施报告。

### 全量回归发现的边界修正（2026-12-05，仍为Proposed）

1. target已验证成功后，附加source/resource校验失败的scope仍须保留真实`targetName`，但status、空source/resource roots和graph失败保持不变。未知target与已知target的后续范围失败不是同一资格。普通既有合法定义路径不得按后者制造“target不存在”；完整workspace查询仍检查整个配置失败，不能以保留target身份授完整引用或稳定组。公开物理alias用例须同时验证精确定义恢复和完整引用安全拒绝。
2. 准备通知与诊断pending终态可能反序。诊断owner按workspace保留最新准备事件的对象代次，在实际dispatch前捕获；pending处理要么登记尚未到达的事件，要么发现代次已推进并通过原debounce重试最新文档，不能等待已经发送的事件。检查和登记在父端同一同步段完成，不设sleep、轮询续期、无限业务重试或新deadline；取消/输入epoch/版本/控制器身份及最终发布条件保持。事件代次不是输入新鲜度、READY或Program资格，只解决调度唤醒，dispose清空。
3. 这是落实既有通知/恢复与资格分层合同，不改变Accepted ADR0062的1800/30秒、恢复预算或0031取消规则。全量失败及独立公开RED/GREEN必须保留，不能因新增实现授权把本ADR状态改为Accepted。

### 全量回归确认的同请求多次 prepare 与单调范围交接（仍为 Proposed）

- 一次逻辑操作可能先准备 current 元数据，再准备实际 closure/批次。前者交付的磁盘 delta 即使已推进 appliedContentRevision，也必须保留原始 canonical path、token、SHA，直到本次操作最终 raw fence 后；用既有 synchronous input preparation owner 保存有限读集，不创建跨请求缓存。失败/取消清理，不借后续 prepare 重盖旧证明；typed handoff 前也必须结清这些原始事实。
- “一次 handoff”不足以处理新冷 current→合法空结果→确需 original 的公开别名反例。允许每次逻辑请求从未准备到 current 或 group，再严格扩大至 original；也允许直接 original。禁止重复相同范围、original 后缩小/再次需求及 current/group 之间来回；最多两次显式范围准备、三次业务派发，仍共享原 project owner、世代/输入围栏和 consumer 租约。反复拒绝明确返回 workspace-incomplete，不能伪造空成功或无限重试。准备仍 1800 秒、普通业务 30 秒、恢复窗口和累计三次上限不变。

### Post-handoff observation and configuration diagnostics (Proposed)

A logical operation includes refused prefixes, preparation and its business successor. Regression observers must count the complete input-event-to-success window, not just its final job. Group discovery and projection may share one synchronous role observation; adapters without owned receipts retain their cross-request polling fallback.

An invalid configuration can publish its explicit configuration diagnostic without building an invalid semantic Program. Original source/configuration/membership fences still apply; no READY is manufactured. A physically admitted file outside declared modules is a distinct case and retains legal original-scope ambient semantics.

### Complete-to-partial transition after a previously qualified group (Proposed)

Synchronous role observation must remain behind the existing complete-membership qualification gate. A historical complete owner does not authorize observing or projecting a later partial catalog. Pass the explicitly admitted membership view to the observation, preserving its original catalog stamp and freshness guards. If qualification is unavailable, keep the existing legal current-file/dependency model rather than reject every local query; this does not permit complete references/rename or renew root READY. A stale original request may be rejected, but a fresh public request must not stay permanently unavailable. Repair must restore ordinary qualification in the same Worker. Regression covers a newly oversized unrelated source, repeated cross-file method definitions, root not READY, complete-result refusal, repair and one Worker. No file-size/read/deadline threshold changes.

### 2026-12-05 implementation verification boundary

Status remains Proposed. Full final12 check:fast is3096/3105 with9 failures, zero skip/cancel; not approved by a green gate. After migrating the actual projection proof observation and adding a positive witness, six complete consumer files are88/90; two existing job-count failures remain. Three observer failures are closed by those public transcripts, six other operation-wide count cases remain unresolved without threshold changes. Product hashes match Photos72 ordinary＋24 probe exact definitions, one Worker/session, no recovery; first-method median1.63s and edited-first1.46s do not certify the1s target. See the implementation report and dec05-current-verification-summary.json; UI/Windows/full30K-reference/endurance boundaries unchanged.

## Non-Linux pre-merge gate repairs (2026-12-05; still Proposed)

The user waived Linux tests only. Original full-final12 3096/3105 and post-migration88/90 evidence remains unchanged; no Mac/Windows failure, assertion or threshold is waived.

1. A missing coordinator context emits a typed cold demand BEFORE constructing an empty language service. It first checks the original reset capsule, source delivery, operation/membership proof and retained delta. Configuration-only diagnostics and unproven global inputs retain their existing path. Actual preparation and business publication still perform their independent checks.
2. Do not create/prewarm another SDK-only group Program when that group's actual projected project roots are empty. Nonempty mandatory influence/open roots still prepare normally. The original SDK/baseline Program remains available. This does not skip preparation of real query inputs.
3. An already observed broader original model may be reused only for complete SDK/configuration, a single qualified unit, actual original Host/Program coverage of the target AND every requested entry, and a Store-owned same-version native full-membership proof. Carry that proof through current/final observations; retain source/config/SDK/result fences. Unknown adapters retain the old route. This does not construct a broader model, lend group qualification or use root READY/group count as coverage. Multi-module, bad configuration, SDK-only missing target and unknown global cases remain excluded. The cost is full-scope validation of that already existing model, not a claim that projection proof or all scaling costs disappeared.
4. This narrows the earlier ban on a blind single-group shortcut: root count/READY alone remain insufficient. prepareDocument may return false/inapplicable when the actual broader model already suffices; it must never publish fictitious group success. Business routing must use the same actual model, including already-covered current roots, otherwise false followed by repeated typed group demand is a bug. New public current-profile definition, edited member completion/details and later SDK priority-change coverage is mandatory.
5. Implementations already requires original scope. For a reported partial root without a same-input/generation original preparation hint, join the existing scope owner before dispatching the business RPC. The hint avoids repeated eager work only; it proves neither freshness nor residency/coverage. Worker admission remains authoritative. Keep one weak-generation hint per root; invalidate on input/configuration changes, failed replacement or disposal. No new AST owner/state machine/deadline or recovery permission. Existing1800/30/120s,180s recovery window and3-recovery budget stay unchanged.

Validation: the original six cases reproduced25/31 then passed31/31 across four complete public files without changing old bounds/counts. A new current-profile public RED/GREEN catches the false/inapplicable handoff loop. Full related/final checks and new-candidate Photos must be recorded separately. First-under1s, full30K references/rename, UI/Windows and endurance are not closed by integration.


### Full-final14 counterexamples and narrowed routing (2026-12-05; Proposed)

This section supersedes pre-merge repair item4 above: `prepareDocument` cannot return inapplicable merely because a broader original owner covers the file. Explicit group preparation must prepare that legal group, or report a genuine lack of one. Open-document interactive work keeps its projected group, including completion after SDK/configuration repair. Only a disk-only request with no overlays may take the existing broader-model reuse path, subject to all item3 constraints and independent current/final checks. For a closed-file navigation request with an already complete same-owner preparation receipt, the parent may omit advisory eager group joining; this is only a scheduling hint. Worker target/current/final admission remains authoritative and any cold miss uses the original shared preparation path. Completion/list detail and open-document navigation retain strict group joining. This preserves original SDK-candidate bounds without diverting open-file queries to a full project Program. Root READY remains neither target coverage nor permission to skip group preparation.

Moving cold refusal before owner construction exposes another lifecycle boundary: a source-reset replacement can retire the old owner, emit a typed preparation demand, then acquire the replacement in a later preparation command. Preserve only the old owner's **intent to recertify** across that handoff, in the existing reset admission owner. This is not a READY receipt, AST/Program reference, input proof or authorization to accept changed inputs. A successfully prepared replacement consumes the intent and must still obtain fresh current/final proofs; canonical-owner changes, configuration lifecycle and disposal clear inappropriate pending intent. Failure retains the minimal retry intent with the existing reset capsule. Do not let an unprepared status silently suppress source certification and publish stale locations.

Evidence: full-final14 was stopped after1927 completed PASS records and11 failure records, with1446 unchanged source inputs; it is not a complete gate. Two completion failures independently reproduced0/2 on3884882: full99 project sources rather than projected3. Other failures covered readiness after watched/in-flight disk edits, opened group selection, outside symlink dependencies and unnotified global-source changes. Original assertions and input fences remain unchanged. Fresh final verification must cover these complete public transcripts plus the original six operation-count regressions before integration.


### Already queued background scope preparation

Expanded `scope-reset-boundaries-final` completed105/106 with one source-repair failure; do not call this a complete green gate. Two diagnostic-only natural public LSP series reproduced3/10 and7/10 first-repair errors, while a following fresh request recovered. Worker job trace shows foreground original prepare9 followed by an earlier queued background current prepare10, which shrank the same root before foreground define11. Guarding only `diagnose` was insufficient: its derived background `prepareScope` must obey the same active foreground handoff lease at the real Worker invocation point. Cancellation classification, preparation-pending terminal, parent deferred diagnostic owner and lifetime settlement notification remain the existing mechanisms. No deadline, retry budget or completeness check changes.

`background-scope-execution-red` deterministically witnessed changed-model during a controlled Worker execution interleaving through the public LSP test. The final fixture replays an actual scope invocation inside the protected interval; it is a bounded interleaving, not a claimed real editor transcript. Two earlier transport fixture attempts had their own timeout/invalid-envelope/absent-witness failures and remain bench-only evidence, not product RED/GREEN. Runtime guard repair plus correct registration gives `background-scope-registered-green`13/13, zero skip/cancel, across four complete files. Manifest entry415/bundle226 are exactly one new public regression, with no previous entry removed. Ten natural post-fix sessions (`repaired-member-job-green`, repair-member-green1) yield20/20 precise first/repeated locations and no first-repair failure; diagnostic instrumentation timings are not performance samples. Full check:fast and current-candidate Photos remain required.


### Preserve initialized group Hosts without duplicate empty SDK Programs (Proposed)

The pre-merge item2 applies to **Program warmup**, not creation of configured group Hosts. Removing those Hosts violates the existing all-selected-groups initialization contract (public project-initialization:1 versus6 contexts; first random last-module query must reuse its initialized owner). Keep all qualified group Hosts under the existing initialization/pressure exemption and cancellation scope. When the projected group has no project roots, initialize that Host with only SDK auto-import index prewarm deferred; do not build its empty project Program. Real mandatory/global/open roots still synchronize. Root SDK initialization remains eager; normal later SDK completion access remains lazy/current-fenced. The scoped deferral is synchronous and restores on exceptions; it does not alter initialPreparationActive, pressure lifetime, SDK qualification or deadlines.

This distinction is necessary because sdkExportLanguageService separately calls index.getProgram during initial service construction: merely omitting measureCompilerReadiness still duplicated SDK resolution (the unchanged SDK candidate tests measured5 versus bound4). Keep original context-count, SDK-candidate, exact SDK completion/ArkUI/global assertions; no test threshold is waived. Pending final candidate validation is recorded in the integration report.


### Root recapture proof ownership: proposed clarification, not implemented acceptance

A logical query may request complete-root readiness after capturing its local view. Any original full-catalog proof observed before that root recapture must remain owned by the existing synchronous preparation lifetime, including when a readiness check returns an unavailable status and a later typed scope demand retires the compiler owner. Neither status conversion nor cold preparation may rebase the original request onto a later source/physical namespace. Reuse the existing original-delivery/identity owner and current/final fences; do not introduce another cache, READY flag or per-hot-query full scan.

Full16 exposed the missing binding with public Macroot/source androot/namespace refusals. Generic extra handoff finalization alone did not close them (6/8); original-proof binding plus that proposal passed8/8 in an isolated copy. The smaller binding-only ablation has not run because the original1GiB disk preflight blocked it. It remains a proposed repair boundary; no acceptance or root implementation is claimed. See final integration report, original failing transcripts and isolated source/hashes. The existing decisions/history and this ADR'sProposed status stay unchanged.


### 2026-12-12 original catalog proof binding (still Proposed)

The binding-only ablation `catalog-copy-binding-only-green2` now completes 8/8 public LSP tests, zero failures/cancellations/skips. The generic extra handoff-finalization proposal is excluded: it was insufficient alone and is not necessary for these cases. `refreshInteractiveReadiness` retains the original complete membership validator in the existing synchronous preparation delivery owner before `prepareRoot`. A later source/path observation cannot replace that proof when readiness status is unavailable or a typed cold-scope handoff follows. Existing finalization, cancellation cleanup and strict-disk assertions remain unchanged; no new cache or deadline is added. The seven-line binding is now applied to the root candidate. Expanded public boundary checks, a fresh complete Mac gate and same-candidate Photos remain required; this is not an Accepted/merged/real-UI claim.


The first root ablation additionally called validateProjectMembership when no original receipt existed. Expanded public verification107/108 exposed that this fresh fallback conflated pre-request strict-disk resynchronization with an in-flight mutation, rejecting an outside-symlink unresolved control. Remove that fallback: retain only catalogPreparation.membershipCurrent, an actual original observation. Isolated two-file14/14 proves both rejection and recovery with unchanged assertions. Final root-wide verification is pending; the failed intermediate binding and its107/108 result are retained. This narrows the preceding seven-line implementation to five lines and does not authorize skipping physical proof.


**2026-12-12 final minimal proof correction:** `catalog-observed-root-boundaries` completed108/108 PASS across20 whole public LSP files, zero fail/skip/cancel/todo,1448 inputs unchanged, original1GiB reserve respected. This covers original catalog mutation windows, strict-disk outside-symlink recovery, cancellation/eviction, closed input delivery, background handoff, partial qualification, resident proof and unchanged relative/SDK candidate bounds. Worker58ec2642857dd3db7c3fefee86656d27b458ba308f788e4ae4e60130cd44699c. The additional generic finalization and synthetic fallback proof are excluded; root product diff is only five lines. This is targeted validation, not a complete Mac gate, Photos or real Zed UI acceptance. Fresh full17 and matching Photos remain required before merge.


### 2026-12-12 committed query certification boundary (still Proposed)

Apply ADR0064's existing contract only to a trusted committed root with no stale readiness-refresh intent. Known input changes, failed observation/preparation intent and strict/weak/unknown inputs retain certification. A caller requiring restoration of its explicit global session also requires an actual global observation; a query-inputs Program proof alone cannot suppress that certification. The broader receipt-only experiment failed six regressions and is rejected. No READY or coverage is inferred from this optimization.

Project source output names retain their original Store/catalog identity through immediate and independent final delivery validation. Overlay, SDK/compiler-library and resource results keep their own authority; neither a raw global recertification nor a newly stamped path substitutes for the original proof. Scope coverage, SDK/configuration, unknown-global and full-result obligations remain. Pending/accepted/rejected watcher registration cannot commit source bytes. Mandatory query-inputs admission/final validation is not global certification and must execute independently (ADR0059/0060/0061); full18 exposed the condition conflation as a real regression, not an authorized relaxation. This is independent of original-catalog delivery binding; the pre-binding candidate reproduces the refusal. See ADR0064 and the integration report for RED/GREEN, rejected experiments and final acceptance limits.


### Full18 counterexamples: explicit certification purpose and original Store generation (Proposed)

The generic prepared-query skip is rejected (full18:3107/3121). Keep existing true/global producer behavior and unconditional query-inputs admission. Explicit bounded committed-query consumers are definition/typeDefinition/hover; other consumers are not silently migrated. Qualification still requires actual scope/inputs and final provenance, never root READY alone.

Bind an existing successful global observation to the original Store inputVersion, including same-text overlay lifecycle and catalog/resolution/namespace generations. Reuse the existing CommittedMembershipInputs weak owner; strict preparation captures metadata without registering snapshot authority. Known changes invalidate the original receipt even if compiler generation is unchanged. Clear it through the existing readiness owner; do not add a cache, source body, Program owner or recovery permission. It cannot replace raw SDK/path/final guards.

Store output proofs cover only genuine original catalog/loaded facts. No such fact means the existing dependency/SDK owner remains responsible, not permission to suppress its checks and not a permanent project-source refusal. The beyond-delivery cyclic dependency must reject physical retarget and recover; exact token observers must follow the extracted actual owner. Final public and full-gate results, including failed candidates, belong in the integration report; Proposed is not Accepted.
