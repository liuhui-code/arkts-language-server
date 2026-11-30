# 补全消费者补齐与重复生产收敛

后继候选已另补完整SDK的模块scope接入，见
[路由定位与首片修复](2026-11-29-completion-scope-routing.md)。本报告的时延和磁盘中止门禁
属于此前0060三片候选，不认证后继0061；后继57相关回归通过，已补规模计时及初始化等待失败，
完整门禁以其独立报告为准，不将后继数据回填为本片证据。

## 身份与范围

落实 [ADR0060](../adr/0060-shared-query-input-projections.md) 和
[执行计划](../plans/2026-11-29-shared-query-input-projections.md) 的第二轮反审。
父提交 `518d0c233b7286b56d5d90786e39b8ca3625e465` 加已有工作树，不覆盖其他改动。
证据根 `B=.bench/completion-consumer-fixes-20261129`。
本轮基线是前片组合候选 `shared-input-projections-20261129/candidate-composed.json`，
不是父提交的干净构建，也不是优化前所有历史版本。

基线1126输入/5产物已核验，完整dist及73个标准库资产复制到 `B/baseline-runtime`。
macOS26.6.2/build25G83、x86_64；Node20.19.5、pnpm8.15.9、ohos-typescript4.9.5-r10，编译器SHA256
`af9e3c4689e3250de1d869b219abb76081c6ea1d3df81bd6b8f6a74c3174b6bc`。
Native未改，SHA256 `800e66281afb57afe4c129a17923b7778fbd0fbf4cf817d2f591caa4685bc07c`。
冻结清单逐项记录源码、四个JS运行产物和Native哈希，不仅依赖commit判断脏工作树身份。
没有提交/合并、部署、重启日常Zed、删除用户项目或真实/历史缓存。

## 三个实现片

| 片段 | 实际缺口与最小处理 | RED与安全边界 |
| --- | --- | --- |
| compilerOwned消费者 | `typescript-lazy-snapshots.ts` 原始成功读取时生成纯身份投影，随原snapshot弱拥有；最终回调传给已有observedSourceIdentity；Registry实际snapshot交接保留投影 | 2048源编辑列表1664次重复原stamp解码→0；真实磁盘叶子与实际快照命中仍有断言 |
| Program观察职责 | 删除 `TypeScriptLanguageServiceEngine.complete` 的可选resident提前捕获，保留必需query lease准入，沿已有query→resident回调单向交接 | 实际Program观察2→1；未反向调用会先清状态的adoptValidatedProof，也未缓存整份Inputs或valid |
| Host token查找 | `readProjectAdmissionToken` 先对现有catalog Map精确查找，未命中才沿原path.resolve词法fallback | 2048源3584次重复解析→0；root/revision/checkpoint、缺失拒绝与原相对路径规则不变 |

原source/overlay/alias/SDK/config资格、取消、raw最终叶子、独立final union、旧请求失效均保留。
没有改任何产品/驱动截止时间、规模/内存阈值或结果完整性断言，没有新增缓存管理器或证明协议。
engine原2832行，在既有公开struct补全characterization通过后，提取原函数到
`typescript-struct-completion.ts`，目前2788行；仍属超过500行的迁移债，不宣称已达标。

证据 `snapshot-red.log`、`single-producer-red.log`、`token-lookup-red.log` 均保留。
最后一项RED实测3584≠0，其余两个测试通过，非初始化/环境失败。
`token-lookup-green.log` 13/13，零skip/cancel/todo；涵盖相对/dot路径、错误root/revision和缺失文件。
原始同长度、恢复mtime但ctime变化的源码在实际compiler-retained路径最终检查内变更，
请求-32803、无结果；随后同Worker重新查询/详情恢复。没有只测仍在strong LRU的文件。

三个RED的公共命令均为 `node --test --test-concurrency=1 tests/semantic/completion-retained-snapshot.test.mjs`，
父HEAD均518d0c2＋对应前片工作树，不能称为干净HEAD的失败。分别在snapshot投影补漏、
观察职责收敛、token查找改动**之前**执行，保留各日志；不是先改产品后用计数倒推失败。
`snapshot-characterization.log`及`struct-extraction-green.log`保护纯提取，不凭新私有测试代替LSP。

字节边界扩展的两个失败也保留：首份2.25MiB文件超过Native catalog既有2MiB单源上限，
index terminal实际degraded，未伪造ready；第二份4个1.25MiB合法源由普通scripts接收，
没有命中compilerOwned，断言如实失败。4MiB是语义读取上限，不能替代Native资格边界。
第三份以256个小前置源占满原始文档投递，将4个1.25MiB源送入lazy路径；
原文＋生成文合计跨8MiB，实际缓存文件数低于128仍有compilerOwned命中，4/4通过。
仅调整夹具来进入要验证的原路线，未修改任何产品/驱动预算或断言；这些是夹具覆盖校准失败，
不算产品修复收益，也不从原始证据删除。

## 两片候选普通对照（中间结果，非最终候选）

2026-11-29 05:24:32Z–05:27:08Z，原SDK API24/component=test夹具、20,004项目源，
每版3轮，串行顺序old/new、new/old、old/new，6/6会话成功。
这里只将resident选项取消显式覆盖；其余L03合成环境固定，不能叫真实Photos全默认。
逐次日志 `ordinary20004-r{1,2,3}-{old,new}`；复算 `summarize-runs.py`，
`two-slices-ordinary-summary.json`。trace和细分探针均关闭，保留轻量产物身份/请求派发记录。

| 操作 | 基线中位/最大ms | 两片候选中位/最大ms |
| --- | ---: | ---: |
| 编辑后补全列表 | 2541.22 / 2636.82 | 2132.17 / 2202.77 |
| 首次详情 | 1007.75 / 1014.53 | 952.60 / 997.87 |
| 同item重复详情 | 1301.94 / 1327.50 | 1325.17 / 1429.91 |

列表中位约下降16.1%，重复详情没有稳定改善，不能算整个性能问题解决。
新候选重复详情前两轮进入Worker前边界约503/408ms，Worker派发到返回约927/917ms；
边界含父线程/proxy/调度，尚未证明全部是后台诊断排队。
本组仅列表/详情前缀；没有后继引用成功的结论，也不是单会话耐久/UI。

## Host细分与剩余成本

独立插桩会话 `host-detail-{2048,20004}-two-slices` 2/2通过，不能混入普通中位数。
20K编辑列表Worker2383.99ms，createProgram一次1090ms；Host快照20057次363.57ms、
版本20111次145.75ms。snapshot.load19801次310.22ms，compilerOwned19620次206.54ms，
adoptCompilerSourceFile20057次105.36ms；tokenFor39496次115.44ms，内部admissionLookup89.74ms。
这些是**嵌套包含区间**，不能求和或视作纯CPU/全部可删除成本。
“self”只排除已包裹子调用，仍含未包裹代码及探针成本。
正是此证据而非调用次数，支持上述小片token查找优化；普通净收益仍需最终对照。

实际完整Program fallback仍包含大范围版本/快照回调、成员证明与最终磁盘核验。
不能因createProgram调用一次断言所有AST重解析，也不能用单个源码创建API未触发断言完全没解析。
不能从平铺合成20K的scope路线推断Photos/Windows同一路线。

## 验证状态与复现

三片候选原85/85整文件回归通过；字节边界新增后，最终86/86及下述27个串行会话通过。
`candidate-final.json`冻结1128输入/5产物/73资产，
字节扩展只改测试与观察器，三片产品产物与此前85/85一致。
前片2913/2913只认证前片候选；本轮最终 `pnpm check:fast` 于05:51:00Z启动、06:42:27Z
被原磁盘保护中止，**最终全量门禁未通过/未完成**，不作全量通过声明。
真实Photos/Windows/Zed UI、正式耐久及原20K完整序列5s等待失败仍不得用局部通过替代。
500ms是体验目标；本轮保留1GiB空闲磁盘保护，无测试RSS停线，进程峰值按PID采样，
Worker线程与server共进程的RSS只算一次，不以采样RSS等同heap。

复跑普通单会话（要求产物与冻结清单一致、输出label未存在）：

```sh
export PATH=/Users/liuhui/.nvm/versions/node/v20.19.5/bin:$PATH
python3 .bench/completion-consumer-fixes-20261129/run-benchmark.py fresh-label new 20004 default
CONSUMER_SCENARIO=interactive python3 .bench/completion-consumer-fixes-20261129/run-benchmark.py fresh-interactive new 2048 default
```

`run-checked.py`只管理其创建的隔离进程树；原请求/初始化等待保留，失败样本不重标为通过。

## 最终候选结果（逐阶段更新）

最终整文件相关回归 `final-related-regression-r2.log` **86/86 PASS**，零skip/cancel/todo，
2026-11-29 05:39:49Z–05:42:06Z。包含合法总字节淘汰、实际retained快照最终竞态、
同会话恢复、相对路径及版本、配置/源码/目录变化、partial列表/详情与20K完整项目。
没有Rust变更；此前类型/构建通过，后续冻结期间没有再改产品。

最终20K默认resident三轮old/new串行交替6/6通过；受控与后继对照结果分列下文。
这些是新的一组测量，不与前表中间候选混合：

| 操作 | 起始候选中位/最大ms | 最终候选中位/最大ms |
| --- | ---: | ---: |
| 初始化后首次定义 | 1960.48 / 1987.55 | 1943.33 / 2003.49 |
| 编辑后补全列表 | 2547.73 / 2623.66 | 2078.58 / 2103.47 |
| 首次详情 | 934.96 / 960.89 | 959.99 / 967.54 |
| 同item重复详情 | 1347.35 / 1389.82 | 1307.00 / 1324.51 |

列表中位约下降18.4%；详情和定义没有足够证据宣称稳定实质改善，首次详情本组略慢。
每组仅3次，不作统计显著性或500ms承诺。逐次记录 `final-20004-default-r{1,2,3}-{old,new}`。

20K受控resident=0的另6个会话也已通过（不能替代默认配置），中位/最大ms：

| 操作 | 起始候选 | 最终候选 |
| --- | ---: | ---: |
| initialize至语义ready | 11969.50 / 12110.93 | 10088.89 / 11544.06 |
| 初始化后首次定义 | 1653.77 / 1668.65 | 1620.18 / 1776.77 |
| 编辑后列表 | 2184.49 / 2191.12 | 2000.42 / 2044.39 |
| 首次详情 | 870.68 / 870.93 | 869.12 / 887.84 |
| 重复详情 | 842.00 / 876.66 | 839.84 / 1000.87 |

受控列表中位约下降8.4%；默认配置仍保留原resident引用能力，不能建议关闭它来省时间。
初始化数据包含独立会话/GC/调度波动，本片没有改初始化流程，不把这组差异宣称为已定位收益。
两种配置12个会话的根Worker均只启动一次。
20K默认候选采样Node峰值720–741MiB，基线758–775MiB；Native41–49MiB，基线约41MiB。
受控候选Node685–716MiB，基线700–716MiB；Native47–48MiB，基线41–48MiB。
这只是短会话采样范围，不证明消除了泄漏或确定归因于投影；完整逐次资源在摘要与原始ndjson中。

2048默认resident完整序列6/6会话通过（每版3轮），不是只测补全前缀。
每轮定义、列表、详情、首次/两次重复引用、编辑后两次、撤销后两次引用，共11个前台请求；
精确校验3→4→3个位置，根Worker每会话只创建一次。
复算 `final-2048-default-summary.json`，逐操作原始响应和cache日志保留：

| 操作 | 起始候选中位/最大ms | 最终候选中位/最大ms |
| --- | ---: | ---: |
| initialize至语义ready | 2211.02 / 2214.46 | 2225.44 / 2232.49 |
| 初始化后首次定义 | 221.99 / 223.16 | 222.41 / 224.11 |
| 编辑后列表 | 412.89 / 413.52 | 373.92 / 374.10 |
| 首次详情 | 165.59 / 174.59 | 170.05 / 173.05 |
| 重复详情 | 156.71 / 160.95 | 154.94 / 157.56 |
| 首次完整引用 | 1187.38 / 1280.02 | 1169.87 / 1176.37 |
| 引用命中1 | 126.46 / 131.51 | 124.51 / 127.85 |
| 引用命中2 | 131.20 / 195.64 | 119.58 / 120.31 |
| 再编辑后首次引用 | 690.71 / 703.38 | 667.13 / 667.42 |
| 再编辑后重复引用 | 387.09 / 392.25 | 365.66 / 365.74 |
| 撤销后首次引用 | 603.51 / 616.46 | 582.85 / 583.32 |
| 撤销后重复引用 | 370.74 / 388.31 | 360.30 / 361.17 |

日志确认首次引用miss/store，随后两次hit；编辑与撤销后的两次均miss，其中后一次才store，
因此后两组重复不标为cache hit。没有观察到取消completion预捕获后把成本转移给首次引用，
但此结论只适用于该夹具/规模/三轮范围；不是所有SDK和30K的证明。

2048受控resident=0完整序列另6/6会话通过（每版3轮）；最终列表中位368.92/max379.64ms，
基线388.20/392.08；首次引用1174.14/1178.51，基线1188.05/1195.19。
余下每次操作及两种profile的原始三轮、缓存事件见 `final-all-ordinary-summary.json`，
不能将不同profile混为同一批样本。

## 最终20K完整序列与路由诊断

`final-full-20004-default-new` 单会话通过原5s引用等待，准确结果3→4→3，逐次ms：
定义1930.64、编辑列表2084.73、首次/重复详情950.76/1315.23；
首次引用4461.06、两次命中968.94/963.29；再编辑后4857.07/2930.90；撤销后4377.70/3171.92。
重复是否命中以保存的cache日志为准；本序列不是3轮稳定通过，4857ms接近原驱动5s条件，
长尾仍OPEN。此前两次20K原始失败不删除、不重标，不能据一次成功宣称已关闭。
该会话Node采样峰值834.57MiB、Native54.48MiB、进程树889.04MiB；heap未测。

最终普通对照25个独立会话、191个前台请求，全部精确答案通过；
另2个独立诊断会话、8个前台请求通过，合计27会话/199请求。
普通会话05:42:07Z–05:50:28Z，中间穿插独立Host诊断；不是一段连续耐久。
统计脚本 `summarize-runs.py`、原始控制器 `final-series.json`、27份identity/日志均保留。

`host-final-{2048,20004}` 直接记录编译器返回Program的source/root数量和实际queryPlan：
两者均operationScoped=false、includeWorkspaceFiles=true、closure、scopeIncomplete=false。
2048时实际2048项目/2101总source/2049根；20K实际20004项目/20057总source/20005根。
没有靠缩小Program换时间。本次操作未采用operation scope，走原完整fallback；
该布尔量不能单独证明具体是哪一项graph/配置资格拒绝，未对每项拒绝原因插桩。
调用点 `completionQueryPlan → completionPreparation`，初始化侧
`prepareInitialSemanticContexts → SemanticGroups.preparePartialWorkspace/available` 决定是否有受证明scope；
完整SDK分支只做原group warmup，不能假定所有项目都已构造ProjectOperationScopes。
本片没有绕过fallback、SDK和全局/auto-import完整性；不据此断言Photos一定同路由或已有scope设计无效。

20K独立插桩列表Worker2547.53ms，createProgram1次1039.41ms，observe1次246.79ms。
Host快照20057次333.36ms、版本20111次110.71ms；tokenFor39496次45.59ms，
内部lookup18.00ms（两片中间诊断89.74ms）。这是机制计数和独立包含计时，
不能将约72ms差额当普通净收益、把Host加到createProgram或把probe2548与普通2079相减当纯探针开销。
该样本engine列表提供者1250.01ms，包含同步1084.81ms；两个编译器补全API合计157.61ms，
其中还包含少量同步，不能再相加成另一个独立列表总耗时。必需prepareAndAdmit288.58ms
包含observe246.79ms和输入构造。两个详情提供者24.45/5.65ms，prepareAndAdmit178.98/171.81ms。
因此“重复观察已消除”不等于必需准入或详情核验变成零成本。
两个详情无createProgram、无重新observe；准备期仍各20002次noise lstat，最终40004次，
分别约143–154/302–313ms。列表最终也40004次/313.97ms；原stamp解码/编码为0。
这证明减少的是重复派生数据，不是删除真实leaf检查；scope fallback、增量同步内部回调、
大范围current/final及父线程边界仍有成本，详情没有稳定实质改善。

后继工作按证据拆开：先区分真实项目scope资格与完整fallback；再细分必要Program同步中的
Host/Registry与编译器剩余、current/final消费者和前后台等待。不能直接开启较窄根列表、
复用旧valid、恢复0058或删第二侧，也不把未归因边界全称为诊断队列。
保留Photos/Windows/Zed/UI/长时间资源验收与多轮20K完整序列缺口。

## 最终完整门禁的磁盘阻塞

`B/final-check-fast.json` = **PROTECTED_FAILURE**；05:51:00Z–06:42:27Z，约51分27秒。
原命令 `python3 B/run-checked.py final-check-fast pnpm check:fast`，类型检查/构建已完成，
截至中止约2071条spec通过记录、0条已记录的失败标记；这不是最终runtime总计，
不能把未执行/未完成尾部补成通过。守护器对自己创建的进程组发送SIGTERM，子进程exit=-15，
外层241；不是语言服务器报告OOM、产品截止时间或断言失败。
最后完成用例是 `tests/semantic/references-depth.test.mjs:350` 的新声明source root引用刷新；
不把“最后完成”当“失败用例”或磁盘增长根因。

`final-check-fast-resources.ndjson` 显示空闲盘：06:42:21Z 3.124GiB，23Z 2.341，
25Z 1.311，27Z 0.621；随后df约371MiB。保留原1GiB保护，没有降低标准继续跑。
`gate-disk-vm-evidence.json` 从系统VM卷取得真实UTC birth/mtime与st_blocks：
06:42:22.487Z–27.990Z新建swapfile29/30/31/32，分别1/1/0.5/0.25GiB，
实际分配合计2.75GiB，与骤降吻合。采样时系统swap总量32512MiB，
没有触线前的同口径swap总量或逐进程swap归属，不能把该分配进一步归为产品泄漏/某个Worker。
原进程树RSS采样、CPU、进程身份保留；没有观察到产品OOM终态。

只读临时目录排查 `gate-disk-suspects.json`：按arkts前缀与门禁时段mtime筛出的6个候选目录
合计不足2MiB；这只是筛查，不是完整峰值或创建归属证明。B目录约322MiB。
不得据此把所有临时峰值排除，也不能把新swap说成SQLite写放大。
门禁进程组已退出；只读ps/lsof检查时没有活动LSP/Native索引，未停止无关应用。
未删除系统swap、真实缓存、历史缓存或当前基线证据，未部署/提交/合并。

当前磁盘低于保护线，停止新的大规模验证。需先恢复足够磁盘及整机资源余量，再以同一冻结候选
**完整重跑**canonical门禁；仅跑尾部可以补定位，不能冒充一次完整check:fast通过。
不存在“先前2913/2913可以替代”的豁免。本轮86/86及27串行会话仍是各自已完成的独立证据。
