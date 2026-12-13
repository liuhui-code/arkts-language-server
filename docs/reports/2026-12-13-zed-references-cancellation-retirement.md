# Zed引用卡住：取消截止、Worker退役和恢复等待

2026-12-13用户报告往返跳转后，内存由约2GB降至几百MB，界面停在Find References。
本次先保留现场日志，再以公开协议RED/GREEN修复一个同类调度缺陷。
独立调查与复放未修改工程、SDK或日常缓存；最终本地安装另列于末尾。

## 已确认的现场链路

当前父LSP PID24483，父进程为Zed PID9326；实际Node来自
`/Users/liuhui/.nvm/versions/node/v26.3.0/bin/node`（lsof只读核对）。
安装目录`0.1.0-local-beta.1-8fc19c7d2604c042d34a472449bb1d1dd7a2564804796d974ccf8787bab71d9a`。
安装产物与方案1受测构建逐字节哈希一致：

- server：`44d4146ed1f56968efeee557c5f8112189246fe924503e285a4912b5e44e0522`。
- Worker：`d9f95c9c0d65d999effbd98e3639b8095b4251d0070b023f6f377074948c531b`。

以下均为本地UTC+8时间：

| 时间 | 实际记录 |
|---|---|
| 11:39:13 | Native目录完成，30000 discovered/indexed，skipped=0 |
| 11:40:25–26 | 项目准备结清为partial，copy003实际组准备完成 |
| 11:50:28.268 | `references.index.fallback`，原因`semantic-input-scope-mismatch` |
| 11:50:51.897 | 两个引用读取以superseded结清；底层命令尚未终结 |
| 11:50:52.921 | watchdog：`references`，epoch1/command130，`cancellation-deadline` |
| 11:50:53.378 | 新主Worker thread3启动，旧主Worker为thread1 |
| 11:50:54.009 | 最新两份文档重放结束，随后开始项目restoration准备 |
| 11:51:33.535 | 请求日志的Node RSS为496771072字节 |
| 11:52:50.802 | restoration准备结清，耗时116789ms，仍为partial |
| 11:52:55–11:53:01 | 三个引用请求在Zed的120秒客户端期限处取消 |

看门狗的实际取消静默1019.94ms，限额1000ms；原命令执行约24.58秒，
未到完整查询120秒执行截止。共享快照为phase=request、terminalState=none，
Program计数6/6、checker7/7、同步111/111；这些是累计计数，不能证明当前阻塞点。
取消原因对应的具体输入事件、未及时结清的代码边界，现有生产日志没有充分记录。

请求日志峰值RSS为2040336384字节，随后记录到496771072字节。
父LSP没有退出，主Worker发生替换；这次不能解释成单纯GC，也没有OOM证据。
RSS属于包含Worker的整个Node进程，不叠加线程内RSS，也不把heapUsed当作整个进程堆。

Zed记录的三个超时位置是零基UTF-16 `(71,34)`、`(80,35)`、`(76,16)`，
日志没有把这些错误与具体buffer URI连在一起；不能断言都是copy003。
恢复后两次引用再次报同一索引范围不匹配；索引总数完成不等于语义范围/源码指纹一致。

## 与ADR0068的关系

方案1已在现场运行，取消后的冷definition仍以preparing及时结清。
本次没有`semantic.scope.preparation.started`，没有证据把它写成空定义再次触发original。
引用需要完整性资格，其范围选择和等待仍走原合同，不能直接当成冷导航返回空数组。
也不能通过删除范围一致性守卫、延长取消宽限、忽略真实挂起或扩大恢复预算宣布修复。

这是引用取消/退役/恢复链的实测缺口。它没有授权实施方案2，也不构成执行隔离已经完成的证据。

## 独立复放

脚本与完整证据位于`.bench/zed-references-stall-20261213/`。
`session-24483.ndjson`和`zed-session.log`保留现场，和独立进程结果分账。

首次复放使用Node20.19.5、相同受测产物/实际工程/API26、独立私有索引缓存。
在copy003的`(76,16)`公开发起references，实际回退计划覆盖29995候选、30批，
首批1025根；验证Worker启动约34ms，在启动边界取消后任务及时结清，未观察到主Worker退役。
shutdown与exit0，源码哈希不变。该复放没有等到Native新目录完成，回退原因为
`direct-candidate-ineligible/stale`，与现场的scope-mismatch不同，不能声称复现或修复现场。

第二项对照匹配现场Node26，在验证Worker开始执行20秒后打开copy007：
旧引用先返回`-32801`，主Worker接着进入兄弟文件Program同步，随后看门狗报旧引用的
`cancellation-deadline`，主Worker从thread1替换为thread3。看门狗当时观察到
**另一条prepareDocument命令**（command9、phase=program），旧引用为command8。
该次公开协议复现了“引用失效→取消未结清→退役”的同类缺陷，正常shutdown/exit0，源码未变。
它不是原现场逐帧重放：原现场快照仍为旧command130/request，不能声称已经证明其全部上游时序。
两个复放都保留1GiB磁盘储备、240秒外部观察、2.5GiB进程RSS保护，
并在主语义Worker的compiler入口保留5000根诊断保护；这不证明验证Worker的根硬上限。
保护触发是诊断终止，不能记为产品OOM、正常失败或修复通过。

## 受控回归与最小修复

父版本仍为`ebd791a56b85217431d1daf4ffee5ac640d1f342`，叠加用户授权、未提交的ADR0068候选；
RED基线产物哈希见上文及`drain-tdd.json`。

```sh
node --test --test-concurrency=1 tests/semantic/references-cancellation-drain.test.mjs
```

测试通过真实子进程stdio启动SDK-partial项目、实际引用验证Worker；打开兄弟文件时，
在真实createProgram边界放入有限1800ms工作。RED稳定触发旧引用1000ms取消截止。
记录为`cancellation-drain-red.log`；现有supervisor和词法引用生命周期表征43/43为GREEN。

修复在现有Worker dispatch入口：派发下一条命令前，先等待已收到取消的异步引用命令结清。
健康引用继续允许交互读取穿过；关闭继续走原有有界清理，不等待新入口。
没有扩大取消宽限、执行期限、恢复预算，没有增加Worker，也没有削弱输入/索引资格。
提取`WorkerReferenceDispatch`集中保有异步引用命令和原追踪上下文，runtime从499缩为486行。

这里等待的是主Worker中引用命令的结清，不是把验证Worker的物理退出冒充命令终态。
验证Worker实际终止、失败处理和后续job串行排队仍由原ReferenceVerifierClient拥有。
第一版GREEN验证的附加断言误把物理job settled当作此边界而失败，保留于
`cancellation-drain-green.log`；修正为验证取消已被观察后再派发同步后继，GREEN **44/44**，
日志`cancellation-drain-green2.log`。无退役、旧引用不发布、后继定义完整URI/range精确断言不变。

## 最终验证与保留范围

- 类型检查、构建和`git diff --check`通过；变更源/测试均不超过500行，最大495行。
- 92个相关测试在最终批次中全部通过，无skip/cancel/todo；逐项审计为`focused-final-audit.json`。
  新回归在Node20和现场Node26均通过。旧取消期限、永久同步、丢终态、所有权失败、
  独立消费者及导航/组准备回归保留。
- 较广首批的6项失败保留于`drain-regressions.log`：5项旧导航答案断言仍假定冷请求等待，
  另1项是新增测试导致清单415→416、bundle条目226→227。只迁移正答案查询为可见准备后的
  新公开请求，精确位置、真实错误、原截止和恢复次数断言保留；清单审计同步更新。
  后续`drain-compatibility-green.log`和`drain-manifest-green.log`闭环这些失败，不冒充首批全绿。
- 实际工程候选初次观察在2.5GiB外部RSS界限处停止，保存于`candidate-replay/`，**未计通过**。
  后续`candidate-replay-2/`维持相同Node26、SDK26、位置及执行20秒后开copy007的动作，
  外部观察界限为3GiB，产品预算没有变化。此次未触发保护，旧引用正常`-32801`、
  主Worker始终thread1、0 watchdog/0恢复、后继Program正常返回、源码未变、shutdown/exit0。
  取消被观察在后继prepareDocument派发之前；独立审计为`candidate-replay-2/audit.json`。
  不以外部界限不同的两次观察宣称内存/性能改善。

**保留问题**：Native与语义源码范围不匹配导致完整引用回退仍存在，内存增长和引用总耗时
未在本修复闭环。该修复解决“取消已到达、后继同步尚未进入”的已复现调度窗口；
不能据此承诺所有取消交错、整个引用能力或Zed连续点击耐久验收。
完整`pnpm check:fast`仍须在请求合并前运行；没有Rust改动，没有UI耐久通过声明。

## 本地安装与启动状态

最终执行`pnpm zed:install`成功，沿现有受管理安装流程更新本地运行时及Zed扩展。
旧不可变版本保留，SDK26配置未改。安装日志为`zed-install.log`；安装过程的相关Rust release构建通过。
新运行时为`0.1.0-local-beta.1-123ee3e4e9083d79dd3982d04e5cd29fdc77c5cce729c8bd414828e250fd0e39`。
server哈希仍为`44d4146ed1f56968efeee557c5f8112189246fe924503e285a4912b5e44e0522`，
Worker为`e00f0780a4d68cc430fbbc9d0a238af81b2203e38d33ba8dc35bce611f6198d0`；
逐项核对与最终受测构建一致。

本地12:11:45扩展watcher重载并停止旧ArkTS LSP；之后未观察到新ArkTS进程启动。
Zed窗口仍存在，LSP Logs显示unknown server。自动化坐标操作报`noWindowsAvailable`，
菜单Command Palette操作未显示面板，未能通过UI完成语言服务重启。
没有强制终止Zed或改动其打开的源码。当前是**新版本已安装、尚待重新启动Zed生效**，
不能把安装成功说成新Zed会话/连续跳转已经验收。
