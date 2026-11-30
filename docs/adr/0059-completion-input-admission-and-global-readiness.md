# ADR0059：补全输入准入与全局 READY 认证分离

- 日期：2026-11-28；状态：Proposed，用户已授权实现；没有独立审阅或Accepted记录。
- 父提交：518d0c233b7286b56d5d90786e39b8ca3625e465，承接现有M3.1工作树，不覆盖已有修改。
- [诊断](../reports/2026-11-28-completion-and-resolve-cost-breakdown.md)、
  [三轮反审](../reports/2026-11-28-completion-performance-adr-review.md)。
- 执行证据：`.bench/completion-admission-20261128/`。

## 问题和最小范围

同一20,004项目源诊断中，本地列表3084ms的readiness认证986ms；详情1300ms中认证186ms。
该认证还生成全局报告/逐源缺失依赖诊断，但实际查询已经由原官方编译器完成。
这些墙钟不是全部可删成本；当前Program输入proof及独立final仍须实际执行。

本片保持原补全root/profile、覆盖、isIncomplete、SDK选择、物理身份及完整回退，
只迁移completion/resolve消费者。不是引入精确query read set或关闭全项目输入证明。
范围缩小、细粒度失效、通用缓存、Native/SDK优化均不混入。

## 决定

1. 在既有OfficialReadinessState中提供内部`query-inputs`准入目的（初始实现名为`completion-inputs`）。
   原全局proof仍有效时继续用原proof；编辑后按原完整scope准备/观察当前Program，
   执行原覆盖、根集合、overlay内容、配置/SDK及disk输入准入，登记原独立final union。
   不调用全项目逐source诊断或生成新的全局manifest/READY报告。
2. 状态只保留一个当前query proof。旧全局Program资格失效后撤销其强引用，
   不保留逐编辑或逐item的Program历史。原resident reference owner可按既有同owner规则借用元数据，
   它自己的admit/失效及final规则不改变。
3. 此准入不颁发全局READY；原显式准备/其他已迁移消费者仍可生成完整报告。
   只读状态不能偷偷准备Program。普通partial SDK补全保留原可用性，未授予新的完整能力。
   真正输入失效保持原请求拒绝，下次显式操作按既有恢复；不在旧请求内重签输入。
4. completion准备仍执行原catalog/成员reconciliation和原stamp约束，
   但不为刷新全局报告隐式prepareRoot。原查询lease、source/scope断言与模块输入final不变。
5. Host稳定根、Registry、取消cell、进程世代、截止与恢复预算不变。owner绑定的host token
   动态检查当前job；不得在proof中保留某个旧job的取消快照或终态有效bool。
6. item身份、discovery预解析收据、512记录界限及过期行为沿用0022/0032，
   不给普通列表批量预计算详情，不增加第二套状态机、Worker或后台认证服务。
7. 命名空间源码摘要消费者也必须完成迁移：真实公开回归发现，补全后首次完整引用
   因全局报告未刷新而失去compiler字节借用，重新打开64个无关源。
   只在原query proof的结构scope与当前请求相符（且无待处理reset）时尝试原admit；
   真正准入失败保持终态，不变为cache miss并重签输入。成功只借原SourceFile的实际字节摘要，
   namespace构造后再admit且保留原final union，报告仍如实非READY。
   projected/未知/已过期scope保留原raw路径，不把query proof提升为全局覆盖或结果缓存权威。
8. 根/目录准备提示也从实际观察过的Program证明获取准备代次，不能再由全局报告有无判断。
   2048源对照发现，输入证明已观察而报告未认证时，原hasRefreshIntent(onlyStale)仍返回true，
   下一引用额外执行全局认证。resident proof只暴露与其观察signature匹配的准备代次，
   该值仅控制原准备机会，不颁发有效性/READY或跳过实际admit、成员/配置/路径及独立final。
   证明观察失效、代次推进或新owner没有观察时仍走原准备/恢复；不迁移其他查询的认证政策。
9. 新鲜命名空间可携带版本化`programInputs`（schemaVersion、实际engineGeneration、membershipRevision），
   只由原owner在真实原范围Program准入、命名空间构造及再次准入成功后生成，要求完整disk/解析域身份，
   不允许overlay-only。Worker wire严格校验字段、版本、安全整数、无accessor和完整命名空间。
   此信息不是`cacheable`、READY或结果完整性证明，仅允许既有namespace准入消费者识别这份实际输入观察。
   原global-READY缓存路径不变，查询路径仍须ADR0047的精确ReferenceQueryProof、实际搜索/排除覆盖、
   原加载事实及独立before/after/final；没有programInputs的未知degraded不能因本决策进入缓存。
10. 既有查询证明生产者最初只覆盖SDK mismatch/unverified，以免给legacy READY加全Program诊断。
    当父端本次新鲜准入没有global proof、但有合格programInputs namespace时，既有admission返回明确的
    `queryProofPurpose: query-cache`及finalize回调。用途通过原请求/position/验证Worker job显式传递，
    不存在Host/Worker构造配置或全局开关中，不可在后继job继承。
    只有这个用途或原partial域才启用既有完整查询证明生产；SDK必须ready、identified、full且组件无issue，
    保留全部原diagnostics、类型输入、加载事实、覆盖及最终围栏；未完成输入/未知环境仍返回普通结果但不缓存。
    此用途只作用于已迁移的indexed查询证明生产路径；原Root/显式legacy及forceLegacy引用保留原认证政策。
    同一用途在父端及Root内部都避开只能返回通用Program receipt的resident快捷返回，
    走现有源局部/语义组/候选验证路径生成合格覆盖；不驱逐常驻Program或增加新Worker类别。
    显式legacy不发送用途；SDK partial保留原自动证明政策；legacy READY不增加全Program诊断。
    旧协议报告无新字段仍按原规则处理；
    新可选字段/用途要求同套server/Workers产物，旧严格decoder会拒绝未知字段而非静默信任，不支持混装绕过。
11. 完整检查发现的catalog消费者缺口须一并修复：早期reconciliation已经观察的完整成员身份，
    不能因补全跳过prepareRoot而失去其原始current/final消费者。无论是否有语义组，须把该原代次
    交给既有最终联合核验，发现观察后的变化仍拒绝原请求，不能由后续扫描重签。
    仅复用原成员证明/弱证明fallback，不恢复全局逐源诊断，不把partial成员强制升级或拒绝普通partial能力。
    root阶段旧回归应由仍实际调用该路径的公开消费者保护；补全另直接覆盖其真实输入准入阶段。
    现有入口8项独立复现5失败；root改用仍经过该阶段的公开hover后7/8通过，
    剩余真实pre-after/source RED由原成员证明交接修正，8/8 GREEN，并验证下一请求恢复且无Worker换代。
    完整检查及跨能力扩大验证仍须最终候选独立完成。
12. 独立20K阶段诊断确认，前/后命名空间访问各重复3次构造同一scope的路径向量、Map与签名，
    共约159ms（包含于原请求，不能另加到总耗时）。在同一同步status访问内只构造一次纯输入数据，
    使用原proof owner、prepared与observation身份约束的局部准入回调；回调不存储、不跨请求保留。
    每次调用仍执行checkpoint、实际配置/源码准入，访问前后返回同一Program且原独立final不变。
    任一prepared/observation更换即拒绝；未知scope仍原raw fallback，真实拒绝不得重签输入。
    这不是缓存valid=true、精确读集或重启0058后置观察路线，普通admit的其他消费者不改变。
    公开计数RED3≠1后13/13 GREEN，确认构造1次/真实准入2次及原漂移、取消、缓存恢复。
    20K整体5s超时仍需新身份复验；不能把159ms都当可删除或预先宣称响应改善。

## 与历史ADR的关系

- 0019允许已验证消费者迁移；本片只迁移补全的报告职责，不改变长期Program/完整输入要求。
- 0021/0022/0030保留partial可用性、item生命周期、范围与有效性分离及明确incomplete语义。
- 0037/0044/0045/0048保留原加载事实、完整成员、未通知变化、物理路径与独立final。
- 0047仅提供职责分离的设计参考，不把引用receipt自动用作补全资格。
- 0049、0031、0027/0054继续负责job/取消/有限同步/公平；没有第二套管理。
- 0055–0058的原纯派生复用和未采用实验不变；不恢复已撤出的proof DAG。

## 备选与风险

- 直接关闭certifyReadiness：会丢失Program磁盘输入final义务，拒绝。
- 每次重建全局proof/报告：保留为未迁移能力及显式准备路径，补全热路径避免其全局诊断部分。
- 所有item预解析或持有Program：放大列表服务成本/多代保留，拒绝。
- watcher/epoch或历史compilerInputPaths作为精确读集：不覆盖无通知修改/负解析/全局影响，拒绝。
- 每次编辑立即后台完整认证：可能在单Worker再次阻挡前台，本片不增加这种调度。

风险是共享proof消费者、冷owner/partial、输入失效恢复及查询前刷新入口；必须跨能力公开验证。
原完整metadata观察及真实增量Program构建仍有规模成本，不能承诺500ms或常量查询。

## 验收与回滚

公开child/framed LSP先RED：编辑后列表答案精确/isIncomplete正确，却执行1次全局认证。
GREEN要求列表/普通详情全局认证与逐源诊断计数0，仍执行真实查询及必要输入/final；
显式准备可恢复真实全局READY。首次探针变量名准备失败与后续产品RED分别保留。

继续覆盖API返回后实际依赖改写、namespace/config/SDK/目录替换、旧item/关闭重开、取消、
跨能力引用/定义、失败后同会话恢复、Program与lease结清。计数下降不代替正确性和普通性能对照。
最终候选类型/构建、针对性及完整check:fast独立记录；原M3完整失败不重标。
真实Photos/Windows/Zed UI/耐久未执行则明确单列。

回滚将completion目的恢复原query认证，同时恢复其原准备刷新；不撤销共享新鲜度围栏。
默认无RSS预算及用户已有500ms/455冷目录门槛口径不变，不自动提交/合并/发布/部署。

## 实施续记（不是最终验收）

第一RED为全局认证1≠0；第二RED为详情重复Program观察1≠0；第三RED为后续引用源码打开64≠0。
前两片只保留当前query proof，不重复枚举同一已观察Program；admit返回值须严格等于实际Program，
失败撤销本地观察/借用，后续可恢复。第三片沿原租约借实际字节，不借全局READY。
最终8项公开回归通过，包括final中取消后同Worker恢复、编辑撤销后3→4→3完整引用、
结构scope匹配后实际依赖漂移的旧请求拒绝/后续恢复。类型/构建通过，完整检查结果见下。
20K普通对照的初始化原20s等待失败均保留；列表部分改善、详情无稳定收益，性能目标未关闭。

最终完整检查运行26:04后被原1GiB磁盘保护停止（exit -15），不是全量通过。
已出现一项owner compiler observation报告ENOENT，原子进程错误未被该测试展示，根因需恢复磁盘后单独定位。
最终输入/产物哈希未变，8项公开回归有效；实际UI/Windows/耐久及范围缩小仍未完成。
详见[实施报告](../reports/2026-11-28-completion-input-admission-implementation.md)，本状态不改为Accepted。

用户随后授权清理一批历史测试索引，空间恢复后原整文件/补全/清单24/24与最终2048源6会话通过。
列表有所改善，详情基本不变，紧随补全的首次完整引用中位数1166→1316ms；该反向变化仍待阶段取证。
不能因补全认证职责分离就将转移成本或整体收益视为已证明，原20K失败不改标。
新的完整检查独立重跑中；状态仍Proposed，不将局部GREEN作为Accepted审阅记录。

后续有界探针确认反向变化：旧引用Worker内global-certification为0，新为1次/111.42ms，
同时存在约6.72ms显式根prepare；Worker区间738.87→885.08ms，其他差值不能强行归因。
新公开断言RED1≠0后，决定8实现、8/8整组GREEN；引用后仍非READY，显式完整准备恢复。
为串行定位主动中止08:38:51Z开始的门禁（exit -15，原日志保留，非PASS），最终修正版须重新全量。

跨消费者边界继续验证：新增显式legacy及默认residentFastPath公开对照，先出现两项实际RED。
Root引用认证政策恢复原行为；query-cache用途限实际programInputs命名空间且非legacy/forceLegacy。
父端与Root内部两层通用resident入口均尊重该用途，避免正确结果因receipt范围不符持续不能入缓存。
09:49:06Z门禁为验证这两个实际缺口于10:11:52Z主动停止，exit -15，非全量通过；原证据保留。
新候选`candidate-final-route.json`的相关完整文件74/74及类型检查通过；完整门禁尚待完成。
状态继续Proposed，不伪造审阅或Accepted记录。


最终续记：`candidate-observer-final.json`1125输入/5产物冻结，`observer-final-check-fast`
完整2913/2913通过，零skip/cancel/todo，13:42:36–15:06:48Z、exit0，终态哈希未变。
两档普通旧/新各3会话共12/12通过，20K列表中位数降低约22–25%；详情约1s、完整引用约4.46s仍OPEN。
独立trace1扩大回归228/227的20K5s等待失败保留，不以完整GREEN抹除波动/未覆盖平台。
观察器批量写入只降低测试记录开销，相同逻辑流，不作为产品初始化收益。
实际UI/Windows/Photos及正式耐久未完成；状态仍Proposed，实施授权不伪装成架构审阅Accepted。
