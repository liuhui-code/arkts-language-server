# ADR0060：引用与补全共用原始输入身份投影

- 日期：2026-11-29。
- 状态：Proposed；用户授权实施，独立审阅及合并未执行。
- 父提交：518d0c233b7286b56d5d90786e39b8ca3625e465，保留已有工作树。
- 问题：INPUT-PROJECTION-001；关联 COMPLETION-INPUT-001、NAV-REPEAT-001。

## 已确认问题

引用与补全均已进入原 `withSynchronousInputPreparation`、LS 租约和输入 union。
同 owner/epoch/revision 的检查已复用，不能再说补全没有接入口。
成员证明和 Program 观察是不同 owner，仍各自承担原始资格；它们处理同一文件时，
却重复解析已加载身份字符串、计算路径、编码等价 stamp。引用 namespace 摘要借用也再次解析 stamp。

最终候选20,004源无trace诊断中，详情1282ms：成员 current/final约283/207ms，
Program current/final约135/477ms，合计约86%；实际详情提供者31ms。
这些不是全部可删除的检查。另有同scope归一化两次62ms，引用namespace已局部迁为一次。
证据在 `.bench/completion-admission-20261128/detail-trace-partition-summary.json`。

受控规模夹具显式 `ARKTS_REFERENCES_RESIDENT_FAST_PATH=0`，产品未配置时为1。
原4.46/4.77s只能说明编辑后完整候选路线，不代表默认快路/缓存命中。
必须分别补默认、受控和命中/不命中对照，不能改开关替换旧失败样本。

## 决策与边界

1. 复用原 owner 与阶段上下文，不新增缓存管理器、Worker或通用证明DAG。
   不用一个 owner 的 `valid=true`替代另一 owner 的断言。
2. 原加载身份可以保留一个纯投影：词法文件、原物理路径、父目录、文件名、
   dev/ino/size/mtime/ctime及原规范编码。投影本身不表示磁盘当前有效。
   键须绑定实际 SourceFile/载入身份，stamp或路径变化就换投影；弱所有权不保留历史Program。
   仅规范、强、普通文件身份进入投影；未知/弱身份和符号链接保留原fallback。
3. Program输入校验和namespace字节借用消费同一原投影。每次仍核对实际owner/Program、
   输入代次、overlay/alias、目录证明、实际叶子与原期望；不能只因命中投影就成功。
   源码改变后仍可沿原权威读取恢复，不把旧投影重新签成新身份。
4. 叶子实际观察维持原顺序：首侧仅在原阶段、原生产者成功、原owner/epoch/revision、
   physical parent及强mode匹配时借用；后侧raw lstat和实际字节读取before/read/after保留。
   原query/final观察清空与独立最终union保留，跨请求只留纯派生数据。
5. 同一proof的同步prepare/observe/admit用一个组合方法，scope只构造一次。
   每次真正admit仍检查prepared/observation身份、实际Program、当前配置、完整范围、overlay及磁盘输入，
   并参加原final；无票据、回调或有效性布尔值存入Host/Worker或后续job。
   旧全局报告的独立current判定不冒充已被本片消除，首次编辑列表可能仍多一次旧报告判定。
6. 如优化Native原token的重复解码，只能把同一规范原token的纯字段投影用于比较。
   真实观察的生产者、代次、完成状态和消费资格不变；token不匹配走原解码/拒绝路径。
   没有实测收益则不为该分片增加接口。

## 备选与代价

- 维持逐次解码：没有新元数据，但保留已复现的重复构造；本片不采用。
- 缓存上次valid、跳过独立final或只靠watch：改变未通知变化/路径替换合同，不采用。
- 新建统一证明DAG/所有权管理器：超出本片需要，并重叠原owner/phase，不采用。
- 选择纯投影与同步组合准入：增加O(仍存活SourceFile数)的派生元数据；弱拥有、不持有历史Program。
  初始化需要首次构造，后续不再重复；仍有O(完整核验范围)的实际观察，不能承诺常量时间。
  不为未测收益增加Program源码名字索引，保留编译器原别名/重定向查找语义。

## 历史ADR兼容审计

- 0037、0044：保留原加载期望、独立末端检查与旧请求拒绝；不降低新鲜度合同。
- 0045：不截断成员/依赖、结果或SDK覆盖，不调整规模/超时/RSS阈值。
- 0047/0048：结果缓存资格、原内容摘要及物理输入守卫不变；投影不颁发READY。
- 0049：逐job取消/上下文、世代及资源回收不变；派生元数据不捕获旧job闭包。
- 0055：沿原纯事实视图和阶段观察机制补消费，不恢复已否决的通用ScopeFactConsumption。
- 0057：SDK原始加载/重建准入保持raw；普通程序输入投影不自动取得SDK capsule资格。
- 0058：保留“不纳入当前候选”的历史结论；本ADR不实施后置条件、改final顺序或删第二侧。
- 0059：补齐当前输入准入中的纯构造复用，不恢复每次补全的全局逐源诊断/报告构造。

## 实施顺序与验收

先公开child/framed-LSP RED：保持精确列表/详情/3条引用，证明热输入仍重复解码；
同时记录实际fresh叶子观察，避免靠删除核验取得计数下降。
最小投影共享GREEN后，再单独处理scope构造RED→GREEN，不横向堆积未通过实现。

回归覆盖未通知同长度编辑/恢复mtime、原路径替换/目录/符号链接、SDK/配置变化、overlay别名、
取消及后继job、旧item、弱身份fallback、失败后同会话恢复；保留现有断言和原始失败证据。

固定父候选/SDK/输入，串行比较普通与插桩计时。分别测默认resident设置与原受控设置，
首次/无修改重复/有效缓存/不具缓存资格的引用不能混算。不得用trace统计收益代替默认路径收益。
先用针对性测试与真实普通耗时判断候选，再运行必要完整检查；无收益不加入最终候选。
不承诺常量时间/500ms，不宣称本ADR消除了全成员检查；剩余范围成本继续列明。

实施及测量见 [本轮报告](../reports/2026-11-29-shared-query-input-projections.md)。
最终组合候选相关回归52/52；20K三轮详情样本中位下降约13%/15.5%，列表基本不变。
20K完整序列仍有原驱动5s等待失败，未关闭编辑后引用/全范围成本问题。
这些实施证据不代表独立审阅或最终完整门禁已完成，也不自动变更ADR状态。

后续消费者审视发现：compilerOwned的snapshot最终回调尚未传入投影，2048源编辑列表仍1664次
解码；原64源详情/namespace回归没有覆盖此路径。实施范围不能表述为所有消费者均已补齐。
这属于本ADR原共享意图的迁移缺口，未新增或放宽决定；补测及建议见
[业界与链路审视](../reports/2026-11-29-completion-pipeline-industry-review.md)，本轮审视未修产品。

同日反审补充（实施资格澄清，非新Accepted决策）：同Program/signature不自动授权整份proof转移；
configurationCurrent、目录生产者与job取消归属独立。现有adoptValidatedProof会先清接收状态，
不能直接反向调用或alias两份可变证明；未知借用资格不得清除原拒绝状态。
inputsFor的signature不单独编码全部documents/目录资格，不可作为整个返回对象的缓存键。
优先复用已有冻结路径视图，每个实际scope独立，不将多批次LSP请求强制归为一个scope。
最小消费者补漏后前置拆解含Host回调的915ms构建；不以零解码、计数下降或旧门禁通过关闭性能问题。
详细反例/验收在上述审视报告“反审”节，本轮没有实施这些后续共享设计。

第二轮反审的聚合证据修正优先级：20K最终身份解码约38ms、相关编码约59ms，
不是423ms回调或3秒列表的全部成本。现有路径缓存本组基本命中，不增设同类memo。
先审计query-inputs必需证明与resident预热是否重复生产，优先沿现有单向交接收敛职责，
不预选双向proof共享；受控resident=0仅为机制对照，不能当产品修复或关闭默认能力。
Host快照/版本回调已测，主成本归因及完整后继操作对照前置；原新鲜度/partial可用性不改。

## 回滚

撤去纯投影和同步准入构造共享，恢复原解析及原admit入口；所有原始观察、最终检查与错误保留。
不合并/发布/部署，不清理其他缓存，不修改用户项目或未保存内容。

## 2026-11-29 消费者实施补充

上述“后续未实现”描述保留为反审时点的历史状态。现已沿本ADR原范围补齐
compilerOwned原snapshot投影，并将completion的可选resident提前观察收敛到必需query proof生产；
成功后仍走已有query→resident单向交接，不新增双向证明协议，不改变全局READY认证。
原stamp/实际snapshot为归属，最终raw观察、配置/目录生产者及独立union保留。

Host查token先命中现有Map的精确原路径，再走原path.resolve fallback；根与catalog revision仍先核对。
这是原权威数据的纯查找复用，不是新的有效性缓存，也不引入大小写折叠或新路径身份规则。
少量合法大文件的字节淘汰须与128文件淘汰分别验证，不能用SourceFile仍在普通scripts里的情况冒充weak snapshot覆盖。

实现、RED/GREEN及逐轮对照见 [消费者实施报告](../reports/2026-11-29-completion-consumer-implementation.md)。
本补充不变更Proposed状态；没有独立审阅、合并或最终完整门禁通过的隐含声明。

当前实施验证：86/86相关回归、25普通串行会话/191请求及2独立诊断/8请求通过。
20K默认列表中位2548→2079ms，受控2184→2000ms；定义/详情未证明实质稳定改善。
最终check:fast在原1GiB磁盘保护下中止（约2071条spec通过记录，无最终总计），
同期系统VM新分配2.75GiB swap；不降低保护、不声明全量门禁通过，恢复资源后仍需完整重跑。
本ADR没有凭局部性能收益取消任何正确性要求；整体长尾、真实项目/UI/Windows验证仍OPEN。
