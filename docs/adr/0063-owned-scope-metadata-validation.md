# ADR0063：由原完整作用域消费闭合的语法元数据证明

- 日期：2026-12-03（证据目录以UTC任务开始日20261202命名）。
- 状态：Proposed；用户已授权按自审方案推进实现，不伪造独立审阅或Accepted。
- 问题：NAV-REPEAT-001；承接0037/0044/0045/0048/0053/0055–0058/0060。
- 基线：父main47cad0881969f447ebca3c0ae58f93e9d1fa630f加既有冷准备候选工作树。
  不覆盖该候选，不自动合并/部署；原始输入与未提交差异封存在E/preexisting与baseline-identity.json。
- E：`.bench/method-navigation-implementation-20261202/`。

## 证据与范围

当前Photos29995源码，parseWant方法普通热中位2341ms；独立分段中成员845、图/绑定821、
其余最终注册输入833ms，合计约94%。真实Program482文件/87项目源，热构建0。
S0再次确认配置观察15万余命中、32MiB预算零拒绝，不把根因说成没有缓存或预算满。
详见[定位](../reports/2026-12-02-method-definition-cost-breakdown.md)和
[自审](../reports/2026-12-02-method-navigation-proof-design-self-review.md)。

原scope bindings/boundaries的LoadedConfigurationWitness保存的是纯解析/角色推导的原始输入。
已经必需的OperationScopeProof.current在独立final中，会验证相同闭合图的全部元数据与其活owner。
但这些原子witness也先各自参加顶层final union，造成重复。原合并器只明确委托membership，
没有语法元数据的已证实所有权关系。

## 决定

1. **不扩大单源方法资格。** private/default/同文件不能排除外部增强，完整查询结果与原编译器一致。
   SDK-partial局部能力边界、READY、引用完整资格、结果缓存、Program/Worker策略不变。
2. 只给scope bindings/boundaries的闭合语法元数据显式capture-scope资格；实际编译器字节读取、
   配置/SDK原资格、未知调用者保持原默认验证。一个owner混合未标记访问后丧失委托资格。
3. 准备/query可消费原已成功登记的完整membership生产者的纯原始事实。
   必须是实际生产者的directory-provider弱身份，原loaded plan的file/physical parent、普通文件模式及
   dev/ino/size/mtime/ctime token完全匹配。副本、旧失效producer、弱身份/未知/SDK路径回原raw。
   不把这份派生依据放入物理观察memo；它不是一次新的磁盘观察，不能借给实际load guard。
4. **final禁止上述派生捷径。** 保留清空观察、原Native完整叶子与目录检查、源码后侧raw及实际加载前后守卫。
   不重排Native，不借query观察授权final，不增加后置文件条件或回收状态机。
5. 每个已闭合ScopeDependencyGraph发出一个仅表达原元数据集合版本的对象身份。
   图输入/绑定/拓扑版本、重建/dirty状态围栏其闭合事实集合；对象不存valid、文件内容、Stats或回调计划。
   lookup authority刷新和根选择不改变集合所有权；原currentNodes仍独立检查活lookup revision及选择相关输入。
   正在重建、混合版本或未知producer没有可消费域。域随原图/作用域生命周期解除引用。
6. 原OperationScopeProof捕获该精确域，并在**原租约、原位置**执行current。
   只有其已成功登记为mandatory membership-consumer，且所消费的原producer/epoch/revision仍匹配时，
   才从顶层union移除同一域、未混用的元数据子项。其余项、旧域及配置/实际编译器输入不移除。
   独立final仍由该原必需消费者实际遍历全部原闭合witness及活owner/epoch；不是另一个owner的valid替代。
7. 没有增加聚合final owner或请求DAG。图本来就拥有其bindings/boundaries以及最终proof回调；
   只补该关系的纯版本标记和明确消费。失败修复/取消中旧域不与新域匹配，旧原子union保留。
8. 在原current/final的独立观察顺序下，热态原scope消费者本来就位于成功Native之后。
   原metadata consumer现在直接使用已有completed first-side能力，**仍做后侧raw**。
   冷/旧/无能力场景保留前置原子检查及双raw。原Native扫描自身位置/次数不变。

## 与历史决定的差异及不变量

- 0037/0044/0045：保留原始加载事实、必要read set、租约内独立final、旧请求失效。
  这里精化的是“哪些闭合元数据已由原必需scope消费者完整复验”，不是删除最终义务。
- 0055：不恢复ScopeFactConsumption、捕获DAG或约14.5MB消费计划。
  新字段共享原版本对象，不复制每个witness的事实/依赖表；原子输入Map本就存在，消费后立即减小。
  未证明覆盖或同域关系时不委托，不仅凭函数名/文件路径判断。
- 0056/0057：原绑定唯一拓扑步骤、SDK独立raw资格继续。没有通用final composition memo。
- 0058：不复活其后置条件协议，不把仅约2.9%热收益宣传为本轮依据。
  原Native不重排，不为每文件登记未来清算状态。闭合父消费者原本就会实际观察所有子输入。
- 0060：原身份纯投影和源码后侧raw保持；加membershipToken是原plan的纯字段投影，不颁发当前有效性。
- 0049/0062：不捕获旧job取消上下文，不改变准备/普通/恢复期限、恢复预算或Worker生命周期。

这仍可能包含全成员物理扫描。没有可靠变更完整性证据时，不把watch-only或旧依赖闭包当新鲜度依据；
不承诺任意查询常量时间/500ms。不削减增强、全局、负解析及路径边界来换结果。

## TDD、验收及候选选择

1. 公开实际子进程stdio：query元数据96次叶子读取RED→0，独立final source192及Native96保持。
   旧producer、跨阶段、不同原token/physical parent/mode、退役仍fallback/拒绝。
2. 公开热方法：顶层加parent重复扫描384 RED→由原mandatory scope执行192；Native最终叶子96保持，
   随后的source raw96仍执行。冷态不具域时仍384/192，不借新状态强行跳过初始化事实。
3. 无通知无关文件变成模块增强：旧请求拒绝，实际准备后精确2个定义；同会话/单Worker恢复。
   成员终检后真实写入/替换，后侧guard必须拒绝；不能只测在Native之前编辑。
4. 同域/混合域/旧域、父消费者无Native义务、取消/异常、epoch/revision/图变更、SDK/config/链接等保留回归。
   原始语义结果、Locations及单终态不放宽。原计数测试分别覆盖新owner与显式legacy路径。
5. 同条件普通Photos与控制规模、后继引用/补全等性能，和插桩分开；记录内存/初始化/首查及热态。
   无稳定真实收益或成本转移，不把机制GREEN直接选为最终候选。
6. 最终候选完成pnpm check:fast及相关检查，身份冻结、失败证据保留；UI/Windows未做则单列。

当前阶段和原始RED/GREEN见E/PROGRESS.md及逐轮日志。S1普通Photos24/24，热约1.81–1.97秒；
S2公开机制4/4通过，真实性能与扩大回归尚未完成，不能据此关闭NAV-REPEAT-001。

2026-12-03续记：最新重建定向23/23、规模公开LSP54/54、最终Photos两轮各24精确，重复中位1685ms；
用户明确此优化不足，当前场景须继续向1秒以内推进。完整check:fast在447通过/0失败前缀后为新诊断主动停止，
不是全量通过。用户进一步质疑每次物理终检的必要性，现进入[新鲜度合同重审](../reports/2026-12-03-query-freshness-contract-industry-reassessment.md)：
本ADR消掉部分重复，不证明全量核验都是必要，也不等同业界默认查询模型。
主流输入快照一致性与本项目更强的未通知磁盘即时新鲜度须区分；Accepted0019及下游约束若调整，
另立明确修订，不在此偷偷删除检查或追认更宽合同。本文仍Proposed，性能问题OPEN。

## 回滚

S1可撤回显式capture-scope入口，回到原raw；S2可撤回同域消费与域字段，保留原子union。
不得删掉Native/源码后侧guard来使回滚测试通过；不回退既有冷准备1800秒用户决定或恢复保护。
两个切片均不修改索引schema、客户端协议或持久缓存格式。

2026-12-03后继合同：[ADR0064](0064-committed-input-query-consistency.md)记录用户批准的默认已提交输入模型。
本文的逐请求物理检查要求继续适用于strict-disk；snapshot只复用原Store/图的明确输入版本，
实际加载和输出读集仍保留必要物理守卫。本文历史证据不移作0064的最终验证。
