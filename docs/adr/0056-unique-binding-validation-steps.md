# ADR0056：依赖图按原绑定所有者执行校验，复用纯拓扑步骤

- 日期：2026-11-28。
- 状态：Proposed；用户授权实施，尚无独立审阅/合并记录。
- 关联：NAV-REPEAT-001、ADR0037 C、0044、0045、0048、0055。
- 父main：518d0c233b7286b56d5d90786e39b8ca3625e465，承接未提交L工作树，不覆盖其他工作。

2026-11-28验证续记：与0057组成的冻结M3在24个协议会话1152/1152、Photos24/24精确；
实际热时延无稳定整体改善，Photos成员热L3210.23ms/M33219.37ms。
只有原所有者调用去重已证实，不能把本ADR写成整体性能已达标或独立审阅通过。
完整M3-r2门禁进行中；先前M3前缀主动停止206通过，保留为非PASS。详见本轮证明成本报告。

## 证据

相同29995源Photos热成员查询的独立计数：query/final各一个实际图遍历，分别调用绑定151631次，
只有58662个不同绑定对象；另一次query命中原组合复用而未遍历。final加载证明回调194211次。
插桩操作2659.95ms，不当作普通2058.21ms的拆分或收益。24/24精确、实际Program热构建0。
公开framed-stdio、96个真实共享importer：更严格的原所有者次数断言RED为99≠1。
原始来源/命令在`.bench/proof-cost-followup-20261128/`，父基线全部source/config已还原核对。

## 决定

1. `ScopeDependencyGraph`保留依赖拓扑派生的校验步骤：每个原非opaque绑定对象只在首次消费位置出现。
   外部节点自己的sourceCurrent不按路径或函数名合并。步骤只引用原对象/回调，不含Stats、观察身份或有效bool。
   每次真实遍历都执行每个步骤，包括独立final；不跨请求、阶段或图所有者复用有效性。
2. 正常proof walk仍先执行原`ScopeSourceBoundaries.current`，再执行上述原位步骤。
   Native成员、加载witness、SDK/配置/路径与原始final union的登记、资格、观察和顶层顺序不改。
   本次改变的是同一图遍历内同一闭合binding的重复调用，不是省去一种原始输入的终检。
3. stale-source discovery必须标出所有受影响importer，继续原逐节点遍历，不用去重步骤丢弃失败传播。
   真实依赖/SDK文件范围、结果完整性、闭合binding的overlay/alias/witness/dependency检查均保留。
4. 在`replaceNode`任何可取消写入前撤掉步骤，完整构造后且图/绑定版本未变才保留；重建中的临时步骤不发布。
   取消/异常不留下半份计划。节点退役立即解除步骤对旧绑定的引用，无新Manager、AST/Program缓存或全局历史集合。
5. 每个walk捕获图inputRevision、binding revision及lookup authority revision，末端再次核对。
   中途权威换代拒绝原请求；下一正常准备恢复权威后同Worker可重试。原取消检查和绝对期限保持。
6. 既有非final组合memo保持原范围；本ADR不打开通用final memo，不恢复0055已否定的ScopeFactConsumption框架。
   该纯拓扑向量O(不同绑定+外部节点)，构造随实际图变化，单次仍需所有必要独立事实检查。

## 与既有决定的关系

- 保留0037“同步交接、租约内新final观察”，0044必要read set与owner生命周期、0045资格预算/原raw fallback。
- 不修改M3成员消费者的义务和原始观察顺序；闭合binding的多条边不被定义为多份不同加载事实。
- 0055已采用纯数据版本视图；本片扩展到原依赖图的步骤，不新增消费DAG或捕获/委托管理器。
- 原计数回归曾以`final.calls>96`保护“final没有被取消”。现更严格要求每个原共享owner一次，且
  `freshness==calls`仍保留，另以物理漂移/权威换代和原末端围栏回归证明不减弱新鲜度。

## 备选及边界

- 缓存整图valid=true、watch-only、去掉终检：拒绝，不能证明未通知磁盘/链接变化。
- 每次walk新建结果Map或全请求消费DAG：不采用；前者每次分配，后者已有无收益/回退证据。
- 每条边重复执行同一原binding：保留在失败归因路径；正常proof采用原位唯一步骤。
- 分片/新Worker/RSS/超时调整：不解决这份重复组合，不纳入。
- 完整成员观察、全局排除、其他初始化/SDK成本仍在；不能由此承诺常量时延或500ms。

## 验收

公开原test RED→GREEN、每独立final owner仍实际观察；查询结果精确，first/hot/edit/undo均同scope。
中途lookup权威换代必须拒绝并同会话恢复；用去掉新增围栏的反事实验证不是空跑。
保留依赖边增删、缓存owner退休、无通知修改、物理替换、配置/SDK变化、取消与恢复的原回归。
同条件普通Photos计时及规模对照与插桩分开；无真实收益不据回调数宣布性能闭环。
最终适用完整check:fast；真实Zed UI/Windows/耐久未执行则明确单列。无自动合并或部署。


## 初步收据（非最终验收）

原公开6/6 PASS；新权威替换测试1/1 PASS（定向其余6非选择），同Worker恢复。
反事实仅在隔离preloader将新增lookup版本围栏改true，原测试收到旧成功而RED，说明围栏并非空跑。
普通M1 Photos24/24正确、init153780.36ms，成员热中位3536.54ms；局部等同样约1.5–2倍变慢。
紧邻实测CPU_Speed_Limit=68、swap used29613.25MiB、load10.89；这不证明所有差异都由环境导致。
相邻、逐source/config哈希已核对的L控制正在执行；尚无可用的优化幅度结论，不据调用数闭环。
产品仍须扩展回归、正常计时对照与最终完整检查。原型和所有失败均保留。
