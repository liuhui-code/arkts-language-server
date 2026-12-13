# ADR0065：首次组派生复用与按需求准备

2026-12-13：[ADR0068](0068-nonblocking-navigation-preparation.md)经用户授权将冷definition/typeDefinition改为暂不可用响应和原owner后台准备；不修改组资格、lease、单Worker和其他能力的等待合同。已实施并通过本地定向验证，验收边界见该ADR。

- 日期：2026-12-03。
- 状态：Proposed，用户已明确授权更新相关决定并实施P1/P2；不伪造独立审阅或Accepted。
- 问题：NAV-REPEAT-001的首次方法路径，父47cad088叠加本地0062/0063/0064已验证候选。
- 依据：[固定行业源码与方案](../reports/2026-12-03-first-definition-industry-review.md)、
  [同输入首次分段](../reports/2026-12-03-first-method-navigation-cost.md)。
- 本轮证据：`.bench/first-navigation-preparation-20261203/`，原未提交成果已冻结保存。

## 问题

Photos29995源的首次parseWant普通2267ms、重复159ms。独立分段约63%在首次范围/图证明/工作区准备，
29%在Program/checker；不是全部源码进入Program，也不是热查询复用失效。
SDK-partial初始化取得SDK与纯scope元数据，未建立当前组Program；单文件局部LS不能代替项目组LS。

## 决定

1. 规范化路径、组根与范围影响是原成员/图owner的纯派生数据。优先在既有遍历中建立一次，
   按原成员、角色、图/绑定和SDK配置版本维护；不在首次查询重新归一化同一已知节点/边。
   保留文件原始拼写、Windows仅盘符归一与真实路径边界；不靠全路径小写换速度。
2. 组路径选集由已有分类结果派生，保持原顺序、重复/别名处理与未知输入的保守回退。
   相同不可变输入可复用派生表示；可变/相对路径及旧适配器不自动获得同等资格。
   不给未经原producer证明的数据颁发物理有效性，也不把拓扑版本当成结果发布资格。
3. 范围摘要只能替代重复计算，不能扩大或截断合法范围。ambient/合并声明、负解析、SDK域、
   组外影响或配置变化必须使相应派生结果失效；未知边界保留原完整安全路线。
   SDK-partial是能力边界，不能用纯元数据缓存宣称全局READY。
4. SDK/成员已准备后，真实打开文件及近期前台需求可触发其稳定组准备；didOpen只提供打开兴趣，
   不假称标准LSP给出了活跃标签。沿既有近期性和调度背压选择，不为每个标签排重型构建长队列。
5. 按组和实际输入/配置/Worker世代共享一次准备，前台加入原任务，不重复建LS/Program。
   纯组派生属于SemanticGroups/ProjectOperationScopes；语义实例属于原coordinator；
   项目准备/恢复仍由WorkerProjectPreparation及原Supervisor管理，不增第二套恢复器。
   请求取消只取消自己的等待；输入失效/关闭/故障按原owner结清，旧任务不能提交到新代。
6. 取得SDK-partial报告可结束项目准备，随后准备已证明可用的局部组能力；
   全局能力继续自己的完整资格。阶段观测区分组派生、Program返回、checker完成与能力可用，
   不把“任务结束”或“已提交文档”改称完整READY。
7. 保持0062实际prepare1800秒、普通业务30秒、既有队列/恢复窗口与3次预算；
   新的按需执行必须明确归入现有操作，不借“后台预热”扩大业务截止或触发半开。
   保持0029默认无RSS预算、显式预算与正常lease/dispose；不增隐含Program数/TTL/内存停线。
8. 保持0064默认已提交输入和strict-disk边界；异步任务不携带同步查询上下文跨await，
   执行时绑定原owner与当前输入，完成时核验原资格。原始实际读窗口、路径/来源/取消/发布检查保留。
9. 优先减少总工作，再前移剩余准备。不为补SDK-partial缺口而无条件增加全部组Program串行初始化，
   或只延后点击计时起点来达成1秒。初始化、打开到可用、首次和热查询同时报告。
   完整SDK既有初始化组准备路线不在本轮删除，后续若改变需单独记录及验证。

## 对既有决定的明确影响

- **明确收窄0019决定4对SDK-partial也统一适用的“初始化准备所有已确定组Program”保证**，
  此场景改为共享SDK/全组纯派生初始化＋实际打开组按需准备；“打开组优先”仍保留。
  原文及Accepted历史不追改，0019在决定4旁标记本Proposed修订及用户授权实施状态。
  SDK-partial既有实现未完成所有组Program，是原保证的实际缺口，不能靠改名宣布已经落实。
  完整SDK的既有`prepareInitialSemanticContexts`→`groups.prepareInitial`路线保持，不宣称本轮移除它。
  当前未建组独立标识；不等全局READY才准备局部能力，也不承诺SDK-partial初始化结束所有组已热。
  代价是立即打开/点击仍可能等待冷组；初始化/打开到答案必须同时验收，不消费第二次首次豁免。
- 0029未改预算决定；0062项目/世代任务、取消、失败与半开约束不放宽。
- 0064只复用已建立状态，本ADR补首次派生/组建立，不撤回它的输入合同或严格模式。
- 0031取消清算、0020资源/恢复、0026/0027前后台调度及0035权威/语义版本分层保持。

## 实施与拒绝条件

P1从公开Content-Length stdio定义请求RED开始：首次相关路径归一/无关成员访问下降，
目标位置、ambient/继承与完整范围不变；正常、strict及可变/别名输入有对照。
每片最小GREEN后再继续，不用单个时间阈值测试替代可重复的成本断言。

P2验证真正didOpen/请求共享、SDK-partial、输入/配置改变、独立与全员取消、失败后重试、
旧世代迟到、关闭与资源结清；复用原恢复预算，后台不抢半开，单一请求终态。
若新增操作改变deadline/恢复语义，必须先明确修订，不以实现细节绕过。

P1复测后推进P2，再用profile决定P3；不先启动新的持久语义数据库。
最终执行适用完整pnpm check:fast，同Photos/SDK/顺序普通与插桩分列。
真实Zed只在隔离、身份核验和获准控制下测试；协议/组件不冒充UI，失败/未覆盖保留。

## 代价及回滚

派生表示增加元数据，常驻组准备提前支付CPU/内存；生命周期跟随原owner，不保留无限历史。
异步预热并不保证立即点击低于1秒；保持正确结果优先，真实冷依赖成本仍需测量。
回滚按P1纯派生与P2调度片分开，不撤销0062/0064已验证合同或其他工作树成果。

## P2执行边界（实施细化）

内部`prepareDocument(uri,documentVersion,{})`表示真实打开文档所在组的Program/checker准备；
它使用既有实际prepare的1800秒执行截止和原队列/恢复预算，不是新的业务查询或绕过监督的control任务。
目标必须是该root当前已打开、同版本文档；只接受空参数，公共LSP不暴露此私有操作。
回执严格为boolean：true须实际组Program/checker及版本/世代/输入围栏通过，false仅表示不适用且未执行预热。
不借root readiness作组回执，也不额外扫描全项目取得无关报告；只有项目prepare能给项目owner提交完成资格，
组任务完成本身不给root全局READY或完整引用资格。组执行复用交互组、lease与query-inputs最终核验。

父端在已存在的项目准备owner下维护组需求：同root/module及已提交输入/配置/Worker身份共享任务；
仅保留最近打开兴趣，自动准备每root至多一个活动任务，后继合并，不把每个标签变成长队列。
后台不获得显式恢复权；前台可以加入，只有自己的等待取消。输入变更撤销旧任务，关闭不再保留打开兴趣；
失败不记成功，下一次显式需求可重试。不同root分别归属，但同一物理Worker仍按既有队列串行执行。
同步prepare执行已开始后仍可能短暂占据Worker；不承诺立即点击没有冷成本，单列打开到答案。

实现审查拒绝了复用root-readiness响应作为组回执：读取报告本身会重新走strict-disk根准备，
而复用旧READY又会错误颁发新输入资格。因而使用单独的内部prepare操作，复用同一监督器实际准备预算；
不改变任何普通业务方法截止。该分类是本ADR的明确边界，不是以新字段伪装普通查询。

### P2测量后收窄

第一轮真实LSP暴露回归：所有编辑后的前台查询都要求新组准备，将源局部查询从十余毫秒推至1485ms。
新增公开RED证明同一成功owner一次编辑后额外prepare（2次而非1次）。因此将当前输入的共享任务与
非权威的“该世代曾成功建立过此组”分开：任务仍按当前输入加入/撤销；已成功owner的普通编辑走原增量
查询及最终核验，不为每次编辑另设强制prepare。旧成功记录不证明新输入、不能发布任何结果或跳核验，
配置重置清空该提示，Worker世代改变不能复用，重新打开的后台需求仍准备当前输入。
同步组准备已经执行时，本Worker不能并行运行局部查询；立刻打开就点击仍可能等待冷工作，
要明确报告这一成本而不承诺零阻塞。此单Worker边界不能靠给局部查询伪造ready消除。

### 完整检查发现的owner边界及回归补齐

1. 路由提示也属于配置数据consumer，必须在原Load-owned配置witness开启后读取模型；不能先填充模型，再在
   资源/源码分类时启用一个空证明。否则模型正确地标记旧缓存unprovable，导致无关资源事件触发额外源码维护。
   能力检查应在路由读取前执行；未取得局部能力不做投机路由。物理alias/hardlink判定与最终检查保留。
2. 文件监听的`configurationChanged`也是准备输入，不只有显式settings setter。项目owner按root配置身份撤销
   完成回执及在途成功，配置变化仍通过真实prepare处理，不能偷放到下一次30秒业务执行。
   此身份不扩散到其他root；纯body编辑不触发根重准备，结构/配置变化撤销相应组的非权威常驻提示。
   这不把任意rootDirty通知当成“修正了输入”来重置恢复/熔断预算，原恢复政策保持。
3. **在途任务**也必须存Worker generation，不能只在成功时比较。受控旧terminal已接收而父端continuation迟到、
   Worker退出、前台B进入新代的公开RED已证明：只存输入版本会让B加入A。现在不同代不加入，旧continuation
   不得完成/删除新任务；取消仍只作用于原任务的独立controller。
4. `measureCompilerReadiness`原本是可容忍无Program的测量，不是成功证明。新增测量结果中的实际Program/checker
   存在性，只有组准备消费其正面结果，随后仍走原最终围栏。SDK-partial早退不能代替这个检查；
   无Program必须是组失败且可重试，不能发组完成，也不把根partial伪装成全局degraded/READY。

以上分别有公开RED/GREEN：资源隔离计数3→1但物理alias仍触发维护、配置文件监听触发新项目准备、
新代在旧父端continuation放行前完成精确定义、无Program不能发组完成且下一请求同版本恢复。
原失败门禁封存，新冻结候选必须重新完整检查，不能用先前局部绿覆盖。

### 禁止以组预热改变共享根/扫描Program的范围

第二轮完整检查发现：无稳定Harmony组的owner驱动额外创建了引用验证Worker，原缓存命中与精确结果虽保持，
但投机prepare提供的局部文档视图没有完整projectMembership，使初始化共享根失去常驻全局引用资格。
对照中Program仍包含两个项目文件，不能据此声称Program的sourceFiles被缩窄。不能改断言接受额外Worker。
P2只适用于已知稳定组：父端无完整语义组图不提交投机任务，Worker还须独立确认实际组/operation-scope owner，
不能把root/scan fallback当成group。未知/单根已暖/无适用owner保留既有正常查询路线，不给假“组完成”。
因此私有prepareDocument从最初null回执收窄为严格布尔回执：true仅表示实际Program/checker及最终围栏通过，
false表示本文件无适用稳定组且未执行预热，**不缓存为整个模块的不适用结论**。
父端模块键只是合并提示，不证明同模块所有文件的source-owner资格相同；只保存实际成功准备的正回执。
普通增量/前台最终核验仍执行。这个内部操作尚未发布，没有客户端API变更。
备选是按文件/资格身份维护负回执，但本次false无需构建Program，尚无证据需要为此增加第二套缓存失效键。
选择不缓存不适用结论；它不会自发重试成循环，只有新需求才重新准入，不影响原解析正负路径缓存。

资格有两层围栏：入口检查实际source-owner，随后实际选择还必须得到带operation-scope的组；
若配置/输入改变导致选择不再成立，抛出专用不可用错误并允许下次重试，禁止进入共享root的prepare回退。
公开受控反例分别覆盖父端错误接受源目录外文件、Worker入口后实际selector失去组；不以入口一次成功替代最终选择。
无配置或无稳定组的项目保留原根查询/引用复用路线，不为投机准备降级原有完整性。

### 验证必须包括前移的实际工作

组准备新增私有请求后，公开LSP与Worker请求ID不能跨编号域直接比较。故障注入应绑定实际方法/执行序列
及其内部ID，同时验证公开请求的单一终态与精确结果；不能靠过去偶然相等的数字做因果证明。
冷范围核验、打开/重开后的角色增量可能移到prepareDocument；成本回归须同时观察准备与后续查询，
保留冷态完整核验和热态复用的独立断言，不能仅改小查询阶段的期望次数。
取消实验应明确是在取消查询执行还是取消共享等待；观测显式客户端取消的实际获胜状态，不能让其他
后台任务的content-modified取消记录冒充该请求。输入/恢复正确性与原预算断言继续独立验证。

### 本地实施验证（不改变ADR状态）

2026-12-03候选A完成公开RED/GREEN、204项扩大导航回归、25项SDK证据/新鲜度回归，
`pnpm check:fast`3051/3051通过，零失败/跳过/取消。1165输入及CJS无漂移，五个运行产物与
同Photos/SDK的24次精确公开定义测试一致，见[实施报告](../reports/2026-12-03-first-navigation-preparation-implementation.md)。
无关成员重复归一化384→0；冷组准备仍约1.99s，打开至首次方法约2.24s、编辑首方法约1.26s。
P3未盲目实施，真实UI/Windows/耐久与冷答案1s目标未关闭。Proposed及原Accepted决策历史不追改，未发布/合并/部署。

收尾新增公开反例已确认：先取消有效文件的在途准备，最近打开的同模块外源文件返回false，
接着查询仍打开的有效文件；缓存模块级false使有效文件漏prepare，虽实际定义正确，准备归属已错。
原生产路由（没有伪造module hint）可受控复现；仅保留成功回执修正，不能借用A全绿。
候选B公开打开组18/18、扩大230/230、同Photos/SDK普通协议24/24精确，最终新完整
`pnpm check:fast`3052/3052通过、零fail/skip/cancel；1165输入/全部CJS无漂移，5产物与Photos一致。
实际组准备2465ms、打开至首次方法2723ms、编辑首方法1538ms；上述1s/UI等开放项没有因回归绿而关闭。

## 2026-12-04 实际范围与模块资格补充

见 [ADR0067](0067-query-scope-preparation-and-module-qualification.md)（Proposed、用户授权实施）。根准备结清不证明目标实际覆盖；内部范围需求回到原项目/世代 owner，在既有1800秒准备执行预算内共享，不延长普通30秒业务期限。根图完整性与逐模块/依赖闭包资格分开，失败候选、未知全局输入及完整搜索域不得过滤。本文原始取消/恢复、输入身份和最终围栏不变；不追认 Proposed 为 Accepted。

2026-12-05回归修订见ADR0067（仍Proposed）：单根且**已暖**可以复用，不等于按根数即可跳过operation owner元数据。SDK修复后同世代的冷单根组也必须有可进入的严格准备路径；本轮撤销根数捷径，保留实际暖回执。prepare命令完成到前台逻辑查询结束之间的有界资源租约不能提前清空，否则显式预算会在后继前驱逐刚准备的owner。此修订不改变1800/30秒、恢复预算、输入/全局域及完整搜索约束，也不把本轮实施授权当独立Accepted评审。

### ADR0067 pre-merge clarification (2026-12-05)

An empty projection does not create a duplicate SDK-only group Program. A single group alone still grants no reuse: the already existing original owner must cover all requested entries and retain complete SDK/configuration, the single qualified unit and native current/final full-membership proofs. This path grants no group success and builds no broader Program. SDK-only/multi-module/unknown-impact cases keep strict preparation. See [ADR0067](0067-query-scope-preparation-and-module-qualification.md).
