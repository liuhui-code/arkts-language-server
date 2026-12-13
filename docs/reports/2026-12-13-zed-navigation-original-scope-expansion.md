# Zed 连续跳转失效：空定义触发全项目准备

2026-12-13，只读现场调查与独立有界协议复现。没有产品修改、部署、Zed 重启、项目修改或 SDK 修改。

后续：用户授权的方案1已实施，决定与修订见[ADR0068](../adr/0068-nonblocking-navigation-preparation.md)，
候选验证见[实施报告](2026-12-13-nonblocking-navigation-implementation.md)。下文保留修复前的调查事实。

## 已确认的现场事实

Zed 父 LSP PID12223，安装 server SHA256
`98084c8a1bf38368beec61d4b653dd537703112639d1d5434d600dd7b098124d`，Worker
`5b07280716916a4108586bbcfae1de3714905fe84131576bd3ef043c7c94bd85`。
实际工程 `/Users/liuhui/Documents/code/applications_photos_30k`。
配置已选择完整 API26/ETS26.0.1.130，工程 API20，报告仍诚实为 SDK-partial。

以下为本地 UTC+8 时间：

- 10:19:37，首次项目准备结束；随后 copy003 目标组准备成功，普通跳转可用。
- 10:20:10.681，copy003 的 define 请求进入 `scope=original` 准备。
- 10:20:26.743，copy007 打开组准备排入。因此切换到第二个文件不是首次 original 准备的前提。
- 10:20:27.743，original 准备报告 `Semantic document changed`，总计约17.061秒。
- 10:21:20.831–834，组准备和多个 definition/codeAction 报 `Semantic worker unavailable`。
  请求完成事件中 Node RSS 最大4,168,339,456字节，包含 Worker，不再叠加 Worker RSS。
- 10:21:21.087，新 thread2 创建；.565恢复完成，同一父 LSP仍存活。

**Worker替换已经证实。原Worker的底层error/code/exit原因没有被现有日志保留，
不能仅凭接近4GiB认定这次OOM。** 同期没有该PID的watchdog unresponsive事件，
因此也不能写成已证实普通30秒执行截止。

现场948事件、时间线及请求分类保留于
`.bench/zed-live-navigation-20261213/session-12223.ndjson`和`timeline.json`。
用户确认跨文件/SDK跳转，不记得具体最后点击符号。

## 独立有界复现

命令：Node20.19.5运行
`node .bench/zed-live-navigation-20261213/replay.mjs`。
实际安装产物、同一工程/目标原文/SDK配置，通过真实Content-Length stdio子进程。
使用全新私有Native索引目录，不改日常缓存；保留原1GiB磁盘保护及外部观察截止。

五项先行查询的完整URI和range在独立`audit.json`生成时逐一精确核对：

| 查询 | 结果 |
|---|---|
| `this.parseWant` | 当前文件方法声明 |
| `ScreenManager.getInstance` | ScreenManager.ts方法声明 |
| `getAvoidArea` | ScreenManager.ts方法声明 |
| `setMainWindow` | ScreenManager.ts方法声明 |
| `session.loadContent` | SDK UIExtensionContentSession.d.ts声明 |

随后在copy003的零基UTF-16 `(44,15)`查询
`session.getUIExtensionHostWindowProxy`：

1. 查询前目标组Program由3个根生成，425 SourceFiles/87项目源。初始化SDK Program为312源/0项目源。
   这些是本次实际工程路径的计数，不与历史隔离副本486/87混算。
2. 当前所选SDK26的声明中没有该成员，局部define为空。
3. `runNavigationQuery`进入`definition-fallback`；父端接收original scope demand。
4. 后续`prepareScope`的真实compiler入口收到**29,997根**，包含全项目29,995源码及2 SDK根，oldProgram存在。
5. 诊断在超过5000根的真实compiler调用前主动抛出`DIAGNOSTIC_ROOT_BOUND`，
   因此没有执行这次巨大Program。公开请求错误是诊断停止的后果，**不是修复通过**。
6. 子进程正常shutdown/exit0，目标文件SHA未变。

证据：`bounded-replay-1/{result.json,wire.ndjson,probe.ndjson,audit.json,stderr.log}`。
探针只包装当前安装Worker的真实请求、空结果分支和compiler入口；没有修改SDK、
语义成员、产品预算、恢复次数或实际返回的五个健康答案。

这证明一次找不到定义的点击即可触发全项目构建需求，不需要持续切文件或引用请求。
不能据此断言用户现场点的必然就是这个符号，也不能把有界停止说成实际OOM复现。

## 定位与修复边界

源码入口：`src/semantic/navigation-query.ts`，define空结果后无条件调用
`ports.prepare("definition-fallback")`；`src/semantic/interactive-workspace.ts`
将该意图转成includeWorkspaceFiles，选择原共享根。
现有ADR0067把冷工作正确交给prepare预算，但没有消除这条巨大范围需求。

当前结论是**空结果后的范围扩大缺少足够细的判定**，不是SDK路径没生效、
Native索引总数未知，或已经证明的结果缓存泄漏。
不能仅删除所有fallback、截断项目成员、缓存任意空结果或调高内存/超时来宣布修复。
后续应以公开回归分别保护已证明范围内的合法空答案和确实需要扩大范围的查询，
保留输入/增强声明/模块身份的正确性；本轮尚未实施该修复。

此前API26的72/72只覆盖固定同文件位置序列，不包含本次缺失SDK成员的空结果路径，
不能替代实际UI连续跨文件验收。
