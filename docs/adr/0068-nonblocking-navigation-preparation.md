# ADR0068：导航空答案与非阻塞准备

- 日期：2026-12-13。
- 状态：Proposed；用户明确授权方案1及ADR记录，已实施并通过本地定向验证。方案2留待审视。
- 父版本：`ebd791a56b85217431d1daf4ffee5ac640d1f342`。
- 证据：[Zed现场及有界复现](../reports/2026-12-13-zed-navigation-original-scope-expansion.md)。

后续实测：[引用取消触发Worker退役](../reports/2026-12-13-zed-references-cancellation-retirement.md)。
方案1已在该现场运行；引用的调度修复单独记录，不把冷导航合同泛化为引用空成功，方案2仍待审。

## 问题

API26/30K现场中，define触发original准备，Node RSS观测到4,168,339,456字节，
随后Worker替换、多个查询失败。底层退出原因未记录，不能认定本次OOM。
独立协议复现中，缺失SDK成员的空定义使编译根从3扩大到29,997。
空答案与范围未准备被混同，延长prepare预算没有消除不必要的全项目构建。

## 决定

1. 已覆盖目标与必要输入的compiler空答案是有效空答案，不因definitions为空启动
   original准备或枚举其他组。实际加载、范围、输入和最终发布围栏保持，索引不是语义权威。
2. definition/typeDefinition在根准备尚未结清、明确相关组未准备，或Worker报告真实的
   group/current/original范围需求时，本次及时返回null，表示暂不可用；不是已证明的空数组。
   不写负结果缓存，请求日志记preparing。真正查空仍返回[]。
3. 准备复用原WorkerProjectPreparation、WorkerGroupPreparation、WorkerScopePreparation和
   项目/世代owner的任务合并。本次请求不等待，一次需求只调度一次准备，不在原请求内重放define。
   下一请求重新绑定当前文档/输入/配置/Worker，再独立查询。驻留提示不授实际覆盖或发布资格。
   同输入/世代的current/original范围已准备却仍被拒绝时明确返回不可用，不反复构建；
   输入、配置或世代变化撤销该准备记录。这不缓存任何符号的负答案。
4. 冷组依据合法文件归属和既有配置/依赖选择，不凭同名符号猜组，不逐组全搜。
   Worker报告的明确合法范围需求仍可交给对应owner；无组不伪造组成功，输入不合法仍拒绝。
   同输入/世代已结清但不适用的组准备只允许Worker继续实际判断，不授组成功或辅助能力资格。
   original准备不能由空答案产生，后台身份也不授权裁剪未知全局或增强声明。
5. 准备保留触发来源：用户导航需求可沿原显式恢复准入启动，自动辅助请求无此权。
   调用者取消只结清本次响应；项目关闭、输入/配置/世代变化和失败沿原owner清算。
   失败不记成功，旧continuation不能提交新输入，准备不重新授予初始化豁免或恢复预算。
6. WorkDone进度展示导航准备。另发arkts/navigationPreparation，携带rootUri、uri、
   documentVersion、preparationId和preparing/settled/failed；settled仅表示任务结清，不授READY。
   进度观察失败不改变准备所有权，进度创建与结束不阻塞导航响应。
7. 原请求只有一次终态；准备结束不补发原响应，不激活目标或抢焦点。
   自动重试/跳转需另审0033客户端导航所有权，本轮用户可在准备结束后再次点击。
8. 补全、引用、rename、implementation和调用层级保持各自合同；不泛化null为完整查询空成功。
   0066的高亮/inlay继续只借已有准备，不主动加载或探测半开。

## 对既有ADR的明确修订

- 落实0067决定4“有效空不自动说明输入不全”，移除无条件definition-fallback。
- 修订0062决定2/4、0065决定5中definition/typeDefinition的前台等待行为：仍共享任务，
  导航响应与准备生命周期分离；其他能力不变。
- 补充0012/0067公开合同：已证明空、暂不可用和真实输入错误分开，null不证明符号不存在。
- 0019/0029的单主Worker、重型串行、稳定组和原SDK/LS所有权保持。
  0064提交输入及strict-disk、0020/0031恢复/取消和原期限保持：prepare1800秒、业务30秒。
  不改V8、默认RSS策略、规模限制和恢复预算，不追改历史Accepted/Proposed状态。

## 方案2留待审视，未授权实施

冷构建仍会占用现有同步Worker；本ADR保证冷导航不等待准备，不能保证其间所有热组持续响应。
0054诊断让路不是任意同步Program的抢占。有界执行隔离需另审0019/0029串行所有权、
跨Worker输入/取消/恢复、SDK/Program重复内存及总资源。本轮不增加Worker或通用状态机。

## 验收与回滚

真实子进程Content-Length stdio逐片RED/GREEN，记录父版本和命令：

- 已准备组中有效空定义返回[]，无original准备，后续合法定义精确。
- 冷导航响应先于受控准备终态，重复需求共享任务，准备后新请求精确。
- 进度结清，不自动补发旧结果；输入/配置/世代变化拒绝旧资格。
- 取消、失败、关闭、压力和恢复的任务/lease清算，其他能力合同保持。
- SDK26缺失成员和普通跨文件复测，空答案不构建全30K。
- 适用pnpm check:fast及真实UI分账，固定位置协议不能替代连续点击验收。

回滚需将导航公开合同、父端准入和进度成组处理，不通过删输入守卫或调高预算掩盖失败。
实施证据见[实施与验证报告](../reports/2026-12-13-nonblocking-navigation-implementation.md)；
类型检查、构建、136项公开协议回归及实际API26/30K协议复测通过。
完整check:fast与Zed连续点击尚未验收；方案2没有实施/验收声明。
