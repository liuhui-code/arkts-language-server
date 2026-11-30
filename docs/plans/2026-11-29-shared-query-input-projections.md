# 公共输入投影复用执行计划

父518d0c2＋原工作树；决策 [ADR0060](../adr/0060-shared-query-input-projections.md)。
证据根 `.bench/shared-input-projections-20261129`；baseline.json冻结1125输入/5产物，
baseline-runtime从已验证archive提取并逐项核hash，其他工作与历史失败保留。

1. 公开LSP热列表/详情/引用：解码成本RED，精确答案和实际叶子检查同时存在。
2. 原SourceFile/加载身份拥有纯投影，Program与namespace消费者共享；最小实现GREEN。
3. 同步scope准备与admit一次构造，独立RED→GREEN；末端/取消/恢复原断言不变。
4. 针对性完整文件、类型/构建；有实际收益后才做最终完整门禁。
5. 2048/20004默认与受控普通串行旧/新、缓存资格分层；原失败不可重标。
6. 记录阶段/资源/错误和剩余成本，不把未做的Photos/Windows/UI/耐久算通过。

不新建通用DAG，不启用0058、不放宽guard/结果/截止时间。
保留1GiB磁盘保护，无测试RSS停线；不另删缓存，不提交/合并/部署。


首片公开RED384≠0→原身份纯投影共享，14/14 GREEN，真实叶子观察不删。
第二片详情prepare/admit归一化RED2≠1→局部票据共享，实际admit1次、final保留；
4个整文件51/51。后侧同长度/恢复mtime但ctime变化的原行为基线1/1、候选整15/15，均拒绝旧请求且恢复。
当前源码1126/5冻结于candidate-input-guards.json。两次RED均含筛选skip，不能当整套回归；GREEN零skip。
初始基线归档提取缺标准库6053，校准在初始化就失败，无性能通过；补齐原归档73资产并记录hash后独立校准。
受控/默认resident配置、valid/ineligible输入、首次/重复/edit/undo请求分别计数，不默认将重复都标为cache hit。


GREEN后再以已有15项公开characterization将可逃逸局部票据收拢为prepareAndAdmit同步方法；
旧prepare API保持void，不保存job回调，显式核对实际Program与prepared/observation身份。
最终52/52相关整文件通过，类型/构建通过；candidate-composed.json冻结，较前校准产物不同。
首个20K默认resident基线pilot于引用id6触及原5s等待（5002.37ms），保留FAIL；
之前列表3282.96ms、详情1664.76/1429.55ms。后继重复/edit/undo未执行，不能记通过。
候选同条件首引用4892.18ms，两个命中1102.83/1126.96ms；编辑后首次5003.46ms等待失败。
这两次完整序列均FAIL，保留原始日志，未执行项不记通过。

随后冻结同一组合候选，普通20K补全场景串行交替每版3轮、共6会话通过；
详情中位1494→1302ms，重复1539→1300ms；列表3021→3006ms基本不变。
这不是完整引用序列通过，不据此关闭所有性能问题。
报告 [实施与证据](../reports/2026-11-29-shared-query-input-projections.md)。
本片未执行最终check:fast，不把2048前候选校准或先前2913通过冒充当前最终验证。
2048完整序列默认resident/强制0各每版3轮，12/12会话通过，编辑3→4条/撤销4→3条精确校验。
加20K补全独立场景，共18会话、156前台请求；不是单会话耐久或UI。
两次20K完整序列失败仍保留；当前20K强制0/无缓存资格多轮及最终门禁待补，不宣称全计划验收完成。

后续审视确认compilerOwned快照消费者遗漏，2048源编辑列表1664次重复身份解码；原64源详情断言不覆盖。
修订顺序：该消费者公开RED/生命周期回归→最小投影补齐→前置拆915ms构建及真实scope路由，
再按资格/实际收益选择观察数据交接、已有路径视图复用；final聚合仅在测出额外消费成本后考虑。
不反向调用会先清状态的adoptValidatedProof，不按signature缓存整个输入对象，不恢复0058条件框架。
[反审/反例/验收](../reports/2026-11-29-completion-pipeline-industry-review.md)已记录，后续设计仍未实现。

第二轮聚合诊断进一步收敛：snapshot解码/最终编码约38/59ms，只作最小补漏，不以次数主导排期。
当前inputsFor内路径归一化约0.04ms，已有memo命中，撤出“先修复制导致miss”的当前主因假设。
默认/controlled均保持1构建、20057快照、20111版本及相同noise叶子计数，而observe2→1；
先审计唯一必需观察与resident预热的职责，复用原单向消费，暂不预选反向共享协议。
Host快照343ms/版本106ms为本组实测包含区间，需在构建内部继续归因；不能与构建1046ms叠加。
后续验收须包含补全之后的详情/跳转/首次引用，防止仅转移准备成本；原默认能力/SDK partial行为保留。

## 消费者实施进度

1. snapshot原投影消费者已RED1664→0，保持实际compilerOwned命中和fresh叶子。
2. 可选resident预捕获已RED观察2→1；原query→resident交接保留，无反向adopt/整份Inputs缓存。
3. Host细分显示token查找重复路径计算；公开RED3584→0，原root/revision和词法fallback保留。
4. 三片产品候选类型/构建、85/85整文件相关回归已通过；追加合法字节淘汰后最终86/86通过。
5. 两片中间候选20K普通交替三轮列表中位2541→2132ms，重复详情无稳定改善；不得作为最终候选的全部验收。
6. 最终25普通会话/191请求、2独立诊断/8请求均通过；20K完整序列仅1轮通过，编辑后4857ms长尾仍OPEN。
7. 最终20K默认列表中位2548→2079ms，受控2184→2000ms；定义/详情没有实质稳定改善。
8. `pnpm check:fast` 于05:51:00Z开始，06:42:27Z被原1GiB磁盘保护中止：约2071条通过记录、未见断言失败，但无最终总计，尾部未完成，不记全量通过。
9. VM卷同期新增swap文件2.75GiB，当前盘约371MiB；直接分配证据已保存，逐进程内存压力归属未测，不推为产品OOM/泄漏。恢复资源余量后须完整重跑，不删除真实/历史缓存或系统swap。

原20K完整序列失败保留；本轮完整门禁PROTECTED_FAILURE/未完成，不冒用历史2913/2913。

## 完整SDK scope后继片（ADR0061）

原平铺夹具无Harmony profile，合法unconfigured回退不能当Photos的scope结论。
新增已配置99源控制：partial SDK3源，compatible SDK99源，公开RED1PASS/1FAIL。
现已复用原模块owner接入完整SDK metadata，两个控制均3源且完整根READY/身份保持；
类型/构建、57/57相关整文件GREEN。没有新增Worker/有效性缓存或放宽原guard。
[后继报告](../reports/2026-11-29-completion-scope-routing.md)记录原因、实现、静态反例和剩余矩阵。
新片的20K净收益/真实Photos/完整门禁尚未测，盘又低于1GiB保护线，不能用计数改善替代耗时验收。
旧5个产品输入已按原hash在隔离目录重建，未回退工作树；资源恢复后补同条件旧新规模计时。

### 0061后续执行（保留上面的历史状态）

用户授权的单处旧WUI003 replay-cache已整目录安全清理，释放约6.09GiB，原1GiB磁盘保护不变。
旧5产物/73资产已逐hash恢复，不回退工作树；首片2048收益但初始化回退的证据保留。
继续以公开RED确认全模块重复预热，按原scope必要根暖实际Program/checker，根完整READY不变。
模块预热99→1、实际补全99→3；57/57相关整文件、类型/构建通过。
追加完整SDK编辑/READY撤销及重建、模块外100源完整回退公开characterization，2/2 GREEN。

最终普通3轮/版本/规模：2048共6/6会话PASS；20004共6/6超原20s初始化等待，失败不改标，
延迟READY后的24个查询精确正确。20K补全中位2446→697ms、首详情1004→521ms、重复3145→969ms；
初始化24922→23764ms，仍OPEN。独立插桩实际预热20004→1、补全20004→3；
普通/插桩、等待失败/后续诊断分别统计。并未宣称规模无关、500ms、真实Photos/API20/UI或耐久通过。
候选candidate-warm.json→candidate-final.json仅追加公开边界测试，运行产物相同；
当前最终完整check:fast已启动，结果以 `.bench/completion-scope-routing-20261129/final-check-fast.json` 为准。

### 0061生命周期补齐与重新认证

上轮门禁在1440条通过记录、0断言失败时为检查SDK/换代边界主动中断，exit-15，不算全量通过。
最初串读模块内/外isIncomplete字段的错误已纠正并保留证据；模块外实际true。
真实READY后仍沿用首次partial路由的公开RED1失败/1通过→SDK重载策略退役、真实基线重建→2/2 GREEN。
完整SDK替换Worker后退回99源的RED2失败→按原准备凭据重建READY/SDK-partial域→2/2 GREEN，恢复均3源。
不新增调度器、不恢复压力豁免、不改变截止/预算；81/81扩大整文件回归GREEN。

candidate-lifecycle.json再次冻结1130输入/5产物/73资产。无编译器计数钩子三轮普通对照：
2048补全中位433→194ms、详情202→85ms；20K补全2392→700ms、首详情1028→507ms、重复3102→995ms。
2048六场PASS；20K六场仍原20s初始化等待FAIL，晚到READY23.6s及后续精确请求单列，不改标。
独立最终20K probe确认模块预热1源、列表3源、完整根20004源，插桩时间不混普通统计。

2048后继定义/引用/声明处全局rename旧新各一场PASS。首份rename驱动误把import别名重命名
当成声明全局改名，按已有公开合同校准，原失败保留。20K普通旧版首次引用原5sFAIL；
有界诊断旧/新实际5365/6088ms、重复4343/3888ms、全局rename4868/3334ms，结果精确但整场仍FAIL。
不能称无成本转移或缓存命中：两版均无hit，候选第二次才store；全局引用资格/长尾OPEN。
八个串行查询累计23.4→17.3s，首次引用增加约723ms的内部归属未测，不作单轮稳定性推断。
最终全量重新运行于 `final-check-fast-lifecycle.json`，不是旧final-check-fast.json。
真实Photos/API20、Windows/UI、正式耐久及20K Worker冷恢复时延仍未覆盖；无合并/部署。

### 门禁回退修复中

生命周期全量在2330通过/7失败后中断，exit-15，不能认证。5条为旧整组预热前置假定，
真实LSP建立owner/overlay的校准在冻结父/候选各5/5通过；保留原深链与Registry完整断言。
另2条首次SDK profile绕过已有候选复用及无可省略根时新增metadata开销，属于本片实际回退。
已补原查询作用域与零收益投影的懒工厂短路，原20s/候选数/最终新鲜度断言不变。
当前定向sdk-query-regression-r2执行中，后续重新冻结、规模计时及最终完整门禁，未合并部署。

0061最新冻结candidate-sdk-query：30/30定向及新增多文件SDK负探测RED64→GREEN5，
原三个场景界限不变。最终3轮/版2048六场PASS；20K六场原20s初始化FAIL，晚到21.8s后24请求精确正确。
20K列表2257→657ms、首详情928→473ms、重复2912→915ms；2048列表397→190ms。
Node按PID峰值20K父769–776/新620–628MiB，heap未测、非耐久结论。
完整门禁final-check-fast-sdk-query于11:11:13Z启动，尚未最终通过；保留全部原失败和未实测范围。

0061完整门禁2922项2911PASS/11FAIL，零skip/cancel/todo，1130输入/5产物/73资产前后未变，
11:11:13Z–12:36:37Z。按原因去重后包含观测落盘、三项旧SDK探针、三项根/依赖计数、
一次性故障提前恢复、两项故障打错共享准备阶段、共享Registry健康owner未实际加载。
控制证据及校准失败全部保留，具体清单见completion-scope-routing报告。
又发现真实必要源码EIO能发布完整空补全，已公开RED并修复：原输入守卫按owner及Host版本拒绝，
新版本只允许实际重试；3/3公开验证覆盖full/partial、同版本拒绝、其他模块、同owner切scope/移除依赖和恢复。
不把SDK-partial等同成员列表不完整；不新增全局降级、cache clear或Worker重启。
当前扩大final-repair-focused执行中，最终规模和完整门禁须重认，不沿用旧全绿；无合并部署。

最终source-fence：1131输入/5产物/73资产冻结；95/95受影响整文件＋测试整理后22/22通过。
普通三轮20K列表2352→672ms、首详情987→515ms、重复3019→997ms；20K六场仍原20s初始化FAIL，
晚到READY22.7s后24请求精确正确，2048六场PASS；独立Program观察预热1、补全3、根全20004，非构建/AST总数。
final-check-fast-source-fence发现typed prepareRename拒绝回退及原大项目引用5s超时后主动中断，exit-15。
前者最小顺序修复，12/12成员资格/源码失败回归通过；原补全三文件9/10，剩余仍是引用5s。
父/候选独立诊断均超5s且晚到精确3处，不免除候选失败、不延时或跳过原断言。
最终typed-refusal已冻结重新全量，状态及证据见[收尾记录](../reports/2026-11-29-completion-final-validation.md)；无合并部署。

2026-11-30后继：typed-refusal完整门禁2923/2925，两个真实缺陷已通过公开RED/GREEN修复：typed拒绝与成功结果准入混用、取消诊断只读回滚制造overlay新代。扩大回归及最终候选重新认证中；旧门禁和性能证据不移作新版本全绿。详见[根因与验证记录](../reports/2026-11-30-completion-admission-and-rollback.md)。

2026-11-30最终候选admission-rollback：完整pnpm check:fast 2933/2933通过，零skip/cancel/todo，16:50:20Z–18:10:36Z，1135输入/5产物/73资产不变。公开修复、普通三轮2048/20004对照及未完成边界见[最终报告](../reports/2026-11-30-completion-admission-and-rollback.md)。前文各门禁与性能数字保留为各自冻结候选历史，不能混用身份；无提交、合并或部署。
