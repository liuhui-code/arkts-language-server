# 参数与模块私有变量重复跳转：实施与验证

状态：候选D的73/73关键回归及12会话576/576普通协议查询通过；完整门禁未通过，
SDK饱和初始化20s观察超时在父版本也复现。最新Photos组件24/24精确，父版本相邻对照触及外部210秒观察上限，保留19次精确响应；
这些结果不能关闭总体性能或替代完整门禁。
下文S1／B／C结果和失败保留，不能冒充候选D的最终完整验证。
总体 NAV-REPEAT-001 未关闭。
父 main `518d0c233b7286b56d5d90786e39b8ca3625e465`，分支 `fix/repeated-navigation-proof-domain-20261127`。
不提交、合并、部署或重启用户日常进程。保留此前三个未提交诊断文档及 ledger 修改。
[ADR0053](../adr/0053-source-bound-parameter-and-private-module-navigation.md)、
[ADR0054](../adr/0054-bounded-foreground-diagnostic-yield.md)，均为 Proposed，未伪造独立评审；
[执行计划](../plans/2026-11-27-repeat-navigation-proof-domain.md)。

## 原因与实现

上一片只有直接函数体 let/const 的限定值跳转取得源输入资格。参数及模块私有 TAG 的定义虽然
由词法作用域决定，仍要进入完整项目准备、图/绑定证明及最终验证；重复时 Program 构建为 0。
此次迁移这些查询的完整 entry/owner/publication 链，而非保留全根义务后删除 final 项。

- `src/semantic/source-local-definition-proof.ts`：独立于引用覆盖的定义资格；实际 checker 唯一声明，
  参数需实现体、简单名且不是参数属性；模块变量需 external module、直接 let/const、实际未导出。
  检查模块 exports 及别名，default/export= 表达式保守回退。最终定义须精确等于原声明范围。
- `src/semantic/source-local-navigation.ts`：参数声明名加入既有正向值语法；用独立定义提示替代
  引用专用let/const提示，避免不相关源探测。是否允许由真实源编译器决定，所有未知仍回原完整路线。
- `src/semantic/references/source-reference-owner.ts`：沿用现有 owned/recoverable LS 与当前源工作集；
  navigation profile v2，引用 profile/coverage/cache 不变；原始输入前后核验、取消/恢复保持。

没有新增答案缓存、Worker/恢复管理器，没有改最终验证、默认 RSS/V8/规模/超时配置。
新增源码、测试及脚本均不超过500行。既有 `semantic-worker-supervisor.ts` 从682降至675行，
抽取25行命令完成句柄职责；仍超500的675行是明确迁移债务，其余本轮改动文件不超过500行。

## TDD 与正确性

证据根 `.bench/repeat-navigation-domain-20261127/`：

| 阶段 | 命令/证据 | 结果 |
|---|---|---|
| 参数 RED，父 518d0c2 | `node --test --test-name-pattern='parameter value navigation edits' tests/semantic/navigation-source-input-qualification.test.mjs`，`parameter-red.log` | 4 次结果精确，但无关叶子检查 768，预期 0 失败；另 2 项仅因名称过滤未执行，不当作全量 |
| 参数 GREEN | `parameter-green.log` | 当时整个文件 3/3 PASS，零跳过；无关叶子 0；类型检查 PASS |
| 模块私有变量 RED | 同文件名称过滤 `module-private value navigation`，`module-red.log` | 4 次精确，768 次无关观察，预期 0 失败；过滤项不计完整回归 |
| 模块 GREEN | `module-green.log` | 当时整个文件 4/4 PASS，零跳过 |
| 绑定 oracle | `binding-oracle-green.log` | 当时 5/5 PASS，22 个新参数/模块位置与实际完整项目 compiler 相等；原 32 个值语法 oracle 继续通过 |
| 扩展正确性/生命周期 | `node --test --test-concurrency=1 tests/semantic/navigation-source-input-qualification.test.mjs tests/semantic/navigation-source-input-lifetime.test.mjs`，`qualification-lifetime.log` | 18/18 PASS，零跳过/取消；同字节 inode 替换拒绝旧结果，后续恢复、未通知磁盘修改、overlay、编辑撤销、close/reopen、真实取消及资源重试 |

Node 固定 20.19.5；所有 LSP 行为测试经真实 child process / Content-Length stdio。
这些协议回归不冒称真实 Zed UI 或耐久验收。最终完整检查另记，不沿用旧 PR121 的全绿。

## 为什么没有顺手将 private 类成员也套用单源路线

`compiler-boundary-probe.cjs/json` 使用实际固定 fork 观察：命名类 private 方法、默认类经
barrel 命名重导出后增强、导出 const 经 interface 增强，完整 compiler 各返回 2 个定义，单源仅 1 个。
这不仅是类型诊断；直接影响公开定义结果是否完整。
新增三个公开 LSP 回归均保存实际 2 目标，并确认没有借单源资格返回不完整成功。
因此不能仅检查 private/default/同文件就省略其他文件。普通成员、导入、类型和导出变量仍为
未迁移的性能事项，不能将上述功能对照 PASS 记成这些路线的性能已解决。

## 规模对照口径

复用原驱动，唯一夹具语义变动是 `export const shared` 改成私有 `const shared`；
**本轮 baseline 与 candidate 同时采用该变动**，不将旧导出变量耗时与新私有变量混成收益。
冻结旧工作树 `/private/tmp/arkts-main-query-recheck-20261127` 是同一 main 518d0c2；
新候选的完整代码/测试及 runtime/Native 哈希在 `comparison-controller.json`，每档 manifest 包含
原文、SDK、编译器、产物、源码数、依赖结构及驱动哈希。

每档 2048/30000，baseline/candidate 各 3 个串行独立会话，第二轮倒序，不能并行互扰。
每会话 48 个请求，原文/overlay 编辑/撤销各版本，固定 local/parameter/import/member/type/shared
目标与顺序；每目标版本首次标签并不意味着独立 edit 后的第一条请求，因为前面有其他目标。
2 个有效项目源、1 条 Main→Dep import 边，其余 N−2 是无关空模块；实际 Program、SDK 数不能
当作 N。SDK 为 API24 合成夹具、项目 alias 不可映射，partial，不称为完整 READY 环境。
运行默认无 RSS 预算；未改 V8/产品 deadline；保留原 1GiB 磁盘保护，没有删除用户缓存。
资源采样为进程 RSS，Worker 线程共享 PID，不重复加总，不将采样峰值等同真实瞬时峰值。

复现单会话（output 必须是不存在的新目录）：

```sh
/Users/liuhui/.nvm/versions/node/v20.19.5/bin/node \
  .bench/repeat-navigation-domain-20261127/measure-private-queries.mjs \
  /path/to/frozen-repo /path/to/fresh-output 30000
```

## 实际 Photos 对照口径

使用原只读隔离 Photos（29995 成员）、SDK、PickerUIExtensionAbility__copy_003.ets 的
extensionWindow / parseWant / want / TAG 位置和编辑顺序，driver 只将预期源域成功数从 6 改为 18。
这是语义组件，不含 LSP/Native 队列及真实 UI。包元数据 hash 不扩大解释为整个 SDK 清单 hash。
保留原 SDK24/项目20 partial 限制，源域独立输入资格不伪造全项目 READY。

源域片（S1、尚未含ADR0054）的同条件结果，单位ms，中位数／最大值：

| 输入 | 目标/状态 | 同期旧main | S1候选 |
|---|---|---:|---:|
| 2048，3会话 | 参数，热n15 | 130.94／163.54 | 6.40／199.98 |
| 2048，3会话 | 私有变量，热n15 | 70.56／74.46 | 5.58／6.99 |
| 30000，3会话 | 参数，热n15 | 1451.89／1624.96 | 7.21／839.04 |
| 30000，3会话 | 私有变量，热n15 | 783.25／959.06 | 6.38／7.30 |
| Photos只读组件，单会话 | 参数，重复n3 | 2657.21／2829.19 | 6.59／7.04 |
| Photos只读组件，单会话 | TAG，重复n3 | 2552.29／2582.17 | 5.71／7.86 |
| Photos只读组件，单会话 | 成员，重复n3 | 2513.46／2674.17 | 2896.30／2913.02 |

这12个普通协议会话576/576精确，每会话1Worker、正常退出，磁盘原文未改。
Photos候选与同期旧版各24/24精确，目标原文、SDK包元数据及源码命名空间成员SHA一致；
namespace的每会话resolutionIdentity不同属正常身份，不强行比较整个对象。
该namespace.sha256是根及成员路径的编码摘要，不冒称全项目字节清单；本组件未采集完整SDK清单。
旧版初始化107902ms，候选118847ms，未证明初始化改善；成员未迁移且仍慢。
旧历史Photos24请求也保留，不能与同期对照混算为多轮候选样本。
原始controller、逐次operations/server/resources、manifest、`summary.json`均在源域证据根。
资源采样仅RSS，不含heap；最终调度候选另建证据根，不覆盖上述长尾。

## 后续结果

以下区分源域阶段和最终调度候选；完整检查完成后追加，不沿用旧版本全绿。

## 自动诊断等待的第二个根因与实现

源域初轮对照仍含839–1721ms长尾。独立观测中，参数请求wire8总1835.91ms，
父端准入至send1826.91ms、Worker5.57ms、Worker队列0.527ms；有包含/时钟边界，
不把这些数直接相加。PID6512/epoch1：diagnose7于09:27:47.349Z派发，define8于
47.350Z准入、49.177Z才发出；该源查询无关lstat和Program构建均0。
原始 `diagnostic-30000/` 保留，不能把该窗口推广为所有查询慢的唯一原因。

最终设计沿用唯一调度器与分类表。Supervisor准入后仅观察已派发的实际自动诊断；
Recycle携带父端精确信号owner，Host保护所有root的global屏障，诊断owner核对
signal/URI/root/version/epoch后取消自己的兴趣。每输入最多一次，原75ms debounce重试
受保护；队首已让路记录即使变成active仍带债务，queued诊断不批量撤销。
mutation/global、真实命令终态、有限同步和绝对期限保持；调用Promise结清不冒充Worker可复用。

| 最终/失败证据 | 结果及处理 |
|---|---|
| `diagnostic-yield-red.log` | 原实现自动诊断未让路，公开回归失败；修复后真实取消、精确结果、同输入诊断发布 |
| `expanded-final.log` | 初版过宽让路48/51，破坏3条原公平/global屏障断言；按原断言修正，未放宽合同 |
| `yield-admission-red.log` | callback异常遗留已准入命令、global检查重新遍历队列；结清故障命令并维护O(1)计数 |
| `cancelled-admission-red.log` | 已撤销调用经过异步等待仍消耗机会；实际准入前重查信号 |
| `original-sync-cause/` | 原测试错把最后打开Held视为实际Program任务；trace证明是workspace刷新后的Main诊断。保留失败，补实际job URI/ID/epoch观测 |
| `yield-final-contracts.log` | 15/15公开协议通过，实际工厂1200ms内输入换代，超过原1000ms取消grace仍结清且不换Worker |
| `supervisor-final-green.log` | 42/42组件契约通过，含callback故障、队首债务、global计数生命周期 |
| `expanded-final02.log` | **55/55 PASS，零失败/跳过/取消**；完整文件串行，保留原mutation/global断言 |

补全列表/详情/hover的前台分类、低优先highlight对照、取消后复用、新输入新机会、
close不复活、真实诊断2322及其版本、恢复与同步屏障均有回归。不把受控故障等同现场死循环。
正式完整check:fast另记；上述相互重叠定向测试不可相加。

## 候选B（未含成本提示）：独立串行规模复验

证据 `.bench/repeat-navigation-final-20261127/`，`comparison-controller.json` 为
`PASS_PROTOCOL_ONLY`，输入及全部运行产物前后不变。12会话、576/576精确，单Worker、正常
shutdown、项目磁盘原文未变。第二轮交换新旧顺序；没有与完整检查并行运行。
`summary.json` 可由同目录 `summarize.py` 重新计算，逐次原文/位置/时间/响应不作筛除。
每格中位数／最大值，ms；首次n3、热n15、编辑后该目标首次n3：

| 总成员 | 目标 | 旧main首次 | 候选首次 | 旧main热 | 候选热 | 旧main编辑后 | 候选编辑后 |
|---|---|---:|---:|---:|---:|---:|---:|
| 2048 | 参数 | 162.64／162.73 | 6.76／6.81 | 119.98／149.63 | 6.24／9.50 | 73.98／74.85 | 5.63／5.74 |
| 2048 | 模块私有变量 | 63.31／64.73 | 5.50／5.94 | 63.44／66.95 | 5.45／6.27 | 63.51／66.32 | 6.00／6.27 |
| 30000 | 参数 | 1533.06／1539.49 | 6.57／7.24 | 1379.06／1576.20 | 6.16／7.60 | 711.08／720.82 | 6.20／6.32 |
| 30000 | 模块私有变量 | 697.90／705.60 | 6.05／6.85 | 694.77／736.51 | 5.64／6.94 | 707.52／721.55 | 5.27／5.53 |

已有局部变量在30K候选热中位7.03ms、最大41.22ms；撤销后参数5.38／5.83、私有变量
5.34／5.52ms。这里是无答案缓存的源Program/AST复用，不是“结果缓存命中”。在此固定闭包、
只增加无关空模块的范围内，限定查询没有随成员数增长的实测趋势；不推导任意复杂度或承诺500ms。

**保留未改善项及权衡**：完整路线仍随总成员增长。30K候选导入热713.53／1449.42ms、
成员707.31／751.54、类型712.02／766.42；同期旧版分别704.42／784.71、709.93／771.77、
697.07／744.68。候选导入首次1547.67／1568.90、成员编辑后1395.98／1423.99、撤销后
1544.75／1638.47，比旧版相应719.92／720.02、706.91／722.68、733.36／740.12更慢。
这是真实保留的尾部，不以限定查询成功盖过；普通计时本身不能精确归因，独立队列取证另记。
有界让路将同输入诊断进展保留，不能将它解释为全部工作消失。
候选序列的导入首次也是第一个不合格源域的完整查询；前面的参数查询已移到源域。
因此各目标“首次”不是各自预热同一完整Program后的独立对照，不能将首次差值全归为调度回归。
这些前置状态随完整序列一起保留；热查询及整体分布也分别列出。

初始化累计semantic complete中位：2048旧2042.17ms／候选1993.82ms，30K旧16514.49ms／
候选16329.21ms。Native ready累计分别1456.72／1428.34及14267.21／14326.39ms。
这些是相同起点的累计区间，不相加，不宣称初始化优化。合成SDK的规模成本不是Photos拓扑成本。
30K各会话Node+Worker采样RSS峰值：旧612.7–617.6MiB、候选598.7–617.6；Native各自
61.3–63.2及61.4–61.9MiB；同时进程树旧673.8–679.1、候选659.9–679.2MiB。
Worker线程与Node同PID，未重复计数；heap未测，短会话不能证明无泄漏。

整个固定混合序列（每档每版本144请求）也保留，不只统计快路线。
`mixed-distribution.json` 的p95/p99使用nearest-rank，500ms仅计频率，不作为功能失败线：

| 成员/版本 | 中位 | p95 | p99 | 最大 | >500ms次数 |
|---|---:|---:|---:|---:|---:|
| 2048旧 | 62.71 | 124.45 | 162.64 | 162.73 | 0/144 |
| 2048候选 | 59.38 | 142.91 | 167.78 | 173.35 | 0/144 |
| 30000旧 | 701.38 | 1443.99 | 1539.49 | 1576.20 | 120/144 |
| 30000候选 | 349.08 | 1444.08 | 1568.90 | 1638.47 | 72/144 |

快慢两类各占一半，中位数取中间两项平均，不代表某个操作通常耗时349ms。
这是指定六目标驱动分布，不假装是真实用户流量分布；**整体尾延迟未改善**。

## 候选B：独立计数及剩余长尾

`diagnostic-30000/` 另起会话，48/48精确、单Worker；`joined.json` 以实际wire ID将
operations、Worker阶段计数与父端/Worker队列事件关联，可用 `summarize-diagnostic.py` 重算。
未与普通计时并发，插桩耗时不能当作产品普通成本：

文件/Program计数作用域是具体 define/typeDefinitions 的 Worker 请求span；父线程、Native、
前置或交错自动诊断的文件访问不在此表。0不代表整个进程在该时间窗口没有其他扫描。

| 路线 | 每请求无关lstat | 热Program构建 | 该目标所有请求最大父端等待 |
|---|---:|---:|---:|
| 既有局部 | 0 | 0 | 1.04ms |
| 参数 | 0 | 0 | 1.83ms |
| 模块私有变量 | 0 | 0 | 0.71ms |
| 导入 | 59996 | 0 | 761.39ms |
| 成员 | 59996 | 0 | 734.39ms |
| 类型 | 59996 | 0 | 0.41ms |

三个输入版本各有一次实际自动诊断让路（11:08:32.002Z／44.628Z／50.414Z），随后有
受保护的同输入重试12／35／49，分别从33.672Z／45.442Z／51.303Z派发。其后：

| 查询wire | 目标/状态 | 总计 | 父端准入至send | Worker |
|---|---|---:|---:|---:|
| 13 | 导入initial重复1 | 1571.15 | 761.39 | 807.35 |
| 36 | 成员edited首次 | 1543.66 | 734.39 | 806.94 |
| 50 | 成员undo首次 | 1560.09 | 727.93 | 829.86 |

上述是不同计时端的包含区间，不以相加求精确剩余值；原trace支持前一个受保护diagnosis挡住
下一次派发，不靠“Worker外占比”猜归因。公平性让路一次不会消除诊断本身的全根核验。
因此后续应治理完整查询/诊断输入证明域和重复组合，不能通过无限取消、删除终检或改超时解决。

查询期间实际Program：源路线每输入版本一个1源/0SDK Program，编辑与撤销均传oldProgram；
完整路线每输入版本一个2根/55总文件（2项目源、1SDK及52标准库）的Program。
热查询均0次构建，不能称30K重新解析。这里30K是catalog成员，不是Program文件数。

## 候选B：完整检查中的失败与定位历史

Node20.19.5，最终重跑 `pnpm check:fast` 的确切起止在controller中，冻结1106个
src/tests/scripts及配置输入；包含本轮未提交的新文件。完整server/worker/verifier/native SHA
记录在 `.bench/repeat-navigation-domain-20261127/checkfast-final-controller.json`。
三次被停止的候选B门禁分别保存在 `checkfast-candidate01/02/03-failed.partial*`，均不当作PASS。
先前源域片门禁主动停止的partial记录保留，不能当作通过；旧main CI也不代替本次结果。
本轮无Rust改动。只在现有1GiB磁盘保护触线时停止自己的测试进程组，不动用户进程/缓存。

首轮最终门禁在11:08:59.787Z开始，观察到 `query-layer-probe-cli.test.mjs:52` 失败后停止
自己的进程组以定位；未执行尾段不记PASS，也不声称全轮仅一项失败。证据改名保存在
`checkfast-candidate01-failed.partial{.log,-controller.json,-disk.ndjson}`；旧源域片partial另存。
隔离 `disposal-red.log` 与 `disposal-red/*/report.json` 复现同一断言：测试要求**每个**LS释放
都包含全项目helper名，实际新增源owner走自己的dispose。真实4次serviceStarts/4次成功dispose，
两次定义均精确；项目L3、源L3、源shutdown、项目shutdown各一条真实调用栈，未见遗留服务。
私有源Registry两份各acquire1/release1/outstanding0；共享SDK Registry保留53不据此判泄漏。
仅修改该测试：分别要求实际项目L3和源L3/关闭调用链、所有释放都有已知owner、
serviceStarts=成功dispose=事件数，原终态/时间/输入不变/精确恢复断言保留。
整个公开CLI文件 `disposal-owner-green.log` **11/11 PASS**零跳过后重新启动完整门禁。
这是修正单owner的观测假设并加强配平，不是删除失败断言或修改产品释放语义。
第二轮又观察到 `failed-build-recovery.test.mjs` 的post-build取消断言2≠1，原失败保留为
`checkfast-candidate02-failed.partial*`。独立诊断副本的原断言同样失败；
`cancel-program-observations.ndjson` 证明实际工厂顺序为SDK53文件、完整项目56文件、
首次源探测1文件，没有第二次完整项目构建。READY只预热完整项目，不预热所有按需源owner。
该轮已停止；测试修改与controller尾部身份采集重叠，`inputsUnchanged=false`，不能作为冻结
最终门禁；四运行产物仍相同。原日志/断言/实际Program列表不覆盖。

修正post-build测试的前置状态：先精确跳转预热实际查询链，再保留取消后构建数不变的原断言，
并增加后续正常查询构建数不变、Worker数不变。整个 `failed-build-owners-green.log`
**21/21 PASS**、零跳过/取消；随后从头执行第三轮完整门禁。没有把计数改成“允许+1”。
截至候选B时，仅上述两个测试修订；当时src与四产物保持同一候选，普通测量未覆盖。

## 候选C：在成本提示处消除不必要源探测

第三轮继续发现完整路线root身份观察6次而非原2次，以及64请求的旧等待前提不成立。
前者把问题推进到产品根因：直接移除引用提示后，明显不适用的函数／导入callee也先读取源
路径、建立1文件Program才回退。它没有重建健康项目Program或泄漏服务，却是新加的重复开销。
不能只让测试接受这些工作；前两项临时测试修订已保存为 `.superseded.patch` 并撤回。

- 新增定义专用成本提示，只做绑定名称候选过滤，位于源authority和路径读取之前。
  普通参数、箭头、let/const、Unicode及词尾光标保留；注释/转义不明确者完整回退。
  不增解析器、不授予任何proof、不改引用提示或最终核验，不删除真实身份检查。
- 原函数case的所有dispose须为项目helper的断言保留，原取消后构建数不变的测试完整恢复，
  原初始/最终各一次配置观察断言不变。新增真正module-private查询的L3资源对照，
  分别验证源owner与项目owner实际调用栈，并配平所有已启动/成功释放的服务。
- 队列夹具先用真实hover触发一次让路，再等实际protected诊断重试进入；不再把可被撤销的
  首次自动诊断当成固定队列屏障。64请求的60取消／4存活、精确结果及单终态要求不变。
  新增已完成后取消不影响后继查询的公开协议对照，不要求产品撤销已经发送的成功终态。

TDD：`negative-probe-original-red.log` 使用未重新构建的候选B产物，原三项断言均RED；
名称过滤的39项未执行不计完整测试。`positive-source-disposal-red.log` 中原函数case GREEN，
新增module-private case对单owner假设RED。构建／类型检查后完整四文件
`hint-contracts-green.log` **54/54 PASS**、零跳过，保留原断言并验证正向/负向来源。
相同完整compiler oracle增加Unicode、$标识符、词尾及注释/转义/属性反例，不因成本提示丢正确结果。
`hint-lifetime-barriers-green.log` **45/45 PASS**零跳过，含真实同步取消/终态、mutation/global、
源owner恢复与寿命、30K合成源码4轮同步（最终v37、1Worker、0恢复，明确非实际Photos/UI）。
两组不同文件定向回归不替代完整门禁。最终候选C证据根为
`.bench/repeat-navigation-final04-20261127/`，随后重跑相同串行规模对照、独立计数和完整门禁。
产品已新增成本提示，不能继续将候选B的产物身份或55项结果称作最终候选C；原证据全部保留。

## 候选C：冻结后的新规模结果

`.bench/repeat-navigation-final04-20261127/comparison-controller.json` 为
`PASS_PROTOCOL_ONLY`：12串行会话、576/576精确、每会话1Worker、正常退出、原文未改，
源码/测试/脚本及运行产物在该比较期间未变。沿用前述同文本/拓扑/SDK/查询顺序，第二轮反序。
同目录 `summary.json`、逐次 `operations.ndjson`、`manifest.json`、`resources.ndjson` 和复现脚本保留。
每格中位数／最大ms，首次/编辑后各n3、热n15；不把按目标首次当成独立冷启动：

| 成员 | 目标 | 旧首次 | C首次 | 旧热 | C热 | 旧编辑后 | C编辑后 |
|---|---|---:|---:|---:|---:|---:|---:|
| 2048 | 参数 | 162.04／163.87 | 6.97／8.53 | 115.42／151.48 | 6.35／9.99 | 77.07／77.59 | 5.43／5.82 |
| 2048 | 私有变量 | 61.96／67.86 | 6.27／6.28 | 63.58／72.36 | 5.41／6.78 | 63.31／65.66 | 5.84／5.93 |
| 30000 | 参数 | 1713.85／2769.88 | 8.36／26.92 | 1367.32／1858.81 | 7.48／69.19 | 845.16／892.04 | 6.39／6.46 |
| 30000 | 私有变量 | 780.42／988.39 | 6.95／7.31 | 760.57／924.75 | 6.79／52.40 | 745.99／919.92 | 7.56／8.15 |

30K撤销后参数6.50／7.93、私有变量6.32／8.98ms。普通计时是客户端往返，包含每秒RSS采样；
采样器调用ps可能扰动客户端事件循环，未单独测其耗时，不能把69ms/52ms归因产品CPU、GC或队列。
插桩与普通数据分开，不用独立观测解释某个普通样本；所有长尾均保留。

完整路线未迁移：30K候选导入热820.83／1754.28、成员865.37／1203.97、类型830.77／1261.63；
同期旧版781.63／1049.18、786.95／1032.88、782.46／1016.95。整体144请求的nearest-rank分布：

| 成员/版本 | 中位 | p95 | p99 | 最大 | >500ms |
|---|---:|---:|---:|---:|---:|
| 2048旧 | 62.55 | 121.70 | 163.87 | 171.47 | 0/144 |
| 2048 C | 45.97 | 140.28 | 197.05 | 219.33 | 0/144 |
| 30000旧 | 762.86 | 1532.16 | 1858.81 | 2769.88 | 120/144 |
| 30000 C | 419.65 | 1622.39 | 1794.18 | 1890.65 | 72/144 |

依然不能关闭整体尾延迟问题；两类各占一半，混合中位取两项平均，不是某种操作的典型时延。
只证明封闭源域已移除按无关成员逐个核验的路径和计数，不承诺所有延迟完全与规模无关。

Native ready累计观察中位：2048旧1418.44／C1441.15ms、30K旧18090.05／C21995.15ms。
同时观察到Native及semantic complete的累计值：2048旧1987.93／C2046.38、30K旧19427.45／
C21995.71ms。**驱动先等Native再读取semantic通知，后者可能早已收到；这个字段是双终态join的
观察时间，不是独立语义阶段耗时。**不相加，也不凭差值归因初始化回归/改善。
此限制同样适用于候选B驱动的semantic-prepared字段；Photos组件直接等待semanticReadiness，另计。

30K各会话采样RSS峰值：旧Node+Worker592.2–612.3MiB、C530.5–598.6；单Native旧62.0–62.2、
C61.5–62.4；同时进程树旧653.2–673.9、C592.0–660.5MiB。不重复加线程，heap未测，
短样本不证明无泄漏或内存优化；没有默认RSS预算/堆/超时变更。

独立诊断 `diagnostic-30000/` 48/48精确、单Worker，参数/私有变量查询无关lstat均0、热Program构建0；
导入/成员/类型仍各59996次无关lstat。参数最大父端等待7.42ms、私有变量0.53ms；
完整导入/成员最大845.52／819.07ms，保留protected重试造成的等待。
源Program每输入版本1源/0SDK，完整Program每输入版本2根/55文件（2项目、1SDK、52标准库），
编辑/撤销均传oldProgram，热构建均0；这些是具体查询span，非整个初始化/诊断总计数。

候选C完整 `pnpm check:fast` 于2026-11-27T13:10:30.514Z开始，冻结1107个输入；
自审确认下述平方扫描后主动停止，保存在 `checkfast-candidate04-superseded.partial*`。
没有观察到全量失败，不称它为全量通过；源码/产物前后相同，停止原因及独立证据保留。

## 当前候选D：成本提示必须线性且可取消

对本轮新增提示的自审发现箭头正则无起始边界，长嵌入文本会反复从每个字符尝试。
`final04/arrow-cost-hint-probe.json`：2K/4K/8K文本分别10.27/37.69/143.21ms，近似四倍增长；
这是特定模式的代码与实验依据，不推广为整个语言服务器复杂度。
`arrow-large-source-red.log` 在公开stdio中用200KB字符串及裸箭头参数复现10秒等响应超时，
整个失败场景12.21秒。此缺陷由本轮成本提示引入，不伪称此前真实30K现场的共同根因。

最终实现按完整名称token扫描、仅对同名项检查箭头后缀，避免从长token内部重试；
循环使用原取消checkpoint，没有改V8/取消grace/请求deadline，也没有添加第二个解析器。
`linear-hint-contracts-green.log` **73/73 PASS**零跳过，包含原断言、正向/负向资格、
真实取消/复用、source owner寿命、L3资源配平、protected等待队列及迟到取消。
200KB回归完整场景1.11秒（包含初始化，不当作单次查询耗时），精确目标、1Worker、无unresponsive。
类型检查与构建通过；未按想象减少输入或改变正确性要求。

最终冻结执行链 `.bench/repeat-navigation-final05-20261127/`：相同12会话规模对照→
独立计数→完整check:fast→相同Photos只读组件。候选C结果保留，不以旧产物身份冒充最终D。

## 候选D：最终冻结测量

新12会话576/576精确，源码/测试/脚本及四产物前后未变，每会话1Worker、原文不变、正常退出。
同条件、相同顺序与SDK；每格中位／最大ms，首次/编辑后n3、热n15：

| 成员 | 目标 | 旧首次 | D首次 | 旧热 | D热 | 旧编辑后 | D编辑后 |
|---|---|---:|---:|---:|---:|---:|---:|
| 2048 | 参数 | 147.21／149.25 | 5.99／6.27 | 108.56／137.00 | 5.64／6.14 | 68.42／71.17 | 5.12／5.19 |
| 2048 | 私有变量 | 57.47／57.98 | 5.26／5.41 | 58.28／59.49 | 4.96／5.96 | 57.58／59.72 | 4.89／4.97 |
| 30000 | 参数 | 1375.18／1380.93 | 6.09／6.18 | 1249.75／1305.85 | 5.59／43.77 | 648.71／679.31 | 5.52／6.29 |
| 30000 | 私有变量 | 635.24／640.54 | 6.27／6.82 | 633.18／642.21 | 5.04／5.88 | 641.16／645.33 | 5.20／5.47 |

30K撤销后参数4.89／4.91、私有变量5.16／5.21ms。43.77ms样本保留且未归因；
仍是带每秒RSS采样的客户端往返，前述采样扰动限制同样适用。单独观测不能解释该普通样本。
完整路线仍有长尾：导入热638.10／1316.99、成员641.32／747.86、类型660.37／751.23ms；
导入首次1378.87／1401.64，成员编辑后1261.39／1285.22、撤销后1251.92／1277.45ms。
整个固定混合144请求nearest-rank分布，500ms只计观察频率：

| 成员/版本 | 中位 | p95 | p99 | 最大 | >500ms |
|---|---:|---:|---:|---:|---:|
| 2048旧 | 57.03 | 112.77 | 147.21 | 149.25 | 0/144 |
| 2048 D | 39.98 | 111.15 | 155.66 | 156.53 | 0/144 |
| 30000旧 | 635.07 | 1264.11 | 1375.18 | 1380.93 | 120/144 |
| 30000 D | 332.33 | 1277.45 | 1378.87 | 1401.64 | 72/144 |

整体尾延迟仍未解决；不能将前代C与D的不同时段数值直接算作线性提示的收益。
独立计数48/48精确，参数/私有变量无关lstat0、热Program构建0，最大父端等待0.37／0.36ms；
完整路线仍59996无关lstat，导入/成员最大等待709.58／737.92ms。
程序规模仍是源1文件/0SDK与完整55文件（2项目、1SDK、52标准库）；编辑/撤销传oldProgram，
热构建0。所有计数仅对应查询Worker span，未测阶段不归因。

双终态join累计中位：2048旧1706.52／D1710.36ms、30K旧13994.11／D13931.26ms；
Native ready累计1186.07／1180.29、11962.29／11804.11ms。join字段不可当独立语义耗时，
没有证明初始化优化。30K各会话采样峰值旧Node+Worker624.5–645.8MiB／D627.1–643.6，
单Native61.7–63.1／62.1–63.1，同时进程树686.3–706.7／688.8–706.1MiB；heap未测。

最终D完整 `pnpm check:fast` 于2026-11-27T13:37:25.749Z开始，冻结1107个输入；
该轮发现下述夹具清理失败后停止封存，不能当作通过。仍不合并、部署或关闭总体NAV-REPEAT-001。

## 门禁夹具释放顺序：独立修复与最后重跑

`checkfast-candidate05-fixture-failed.partial*` 保存工作区符号cancel-change场景的
`ENOTEMPTY`：栈在 `tests/lsp-workspace-symbol-freshness.test.mjs` 的目录删除hook，
遗留目录仅有 `resolved-StaleSymbol`，内容yes；`fixture-teardown-leftover.json` 保存原始位置与文件。
该文件由模拟服务 `documentSymbols` 的gate恢复后写入。fixture先注册rm再注册session.close，
响应取消后底层生产者仍可能运行，目录已被删除。没有据此声称产品查询/Worker失败。

新增真实进程关闭边界回归，原次序确定性RED：进入session.close时`exists:false,running:true`。
一个hook先await真实session.close，再删除目录；关闭失败则保留目录，不加重试、不吞异常。
`fixture-close-order-green.log`整个文件 **10/10 PASS**，确认关闭时目录存在、子进程正常退出、
随后目录已删除，原所有符号新鲜度/取消断言保留。

此后仅该测试文件修改，产品源码及四运行产物与final05的576普通/48观测请求完全相同。
`verification-final-controller.json` 记录复用的证据与唯一testOnlyChanges；不重复编造测量。
从头重跑完整check:fast，最新仍使用 `checkfast-final.log`／`checkfast-final-controller.json`；
通过才执行最终Photos组件。UI/Windows/耐久及完整引用重命名限制继续保留。

## 最后门禁：SDK饱和初始化失败，父版本对照与范围

最新 `verification-final-controller.json` 状态为FAIL_PRESERVE，原始门禁已冻结为
`.bench/repeat-navigation-domain-20261127/candidate06-saturated-failed.partial-*`。
2132行可见PASS、1行FAIL只是被停止前缀的spec记录，**不是完整测试总数或门禁通过**。
停止仅针对本轮PID48609的pnpm进程组，封存其身份/原因于`candidate06-stop.json`；
产品/测试1107输入与4产物在该轮前后均相同。未停止用户Zed/Worker。

失败是 `tests/semantic/relative-candidate-reuse.test.mjs:8` 的configured=saturated场景：
1000个不同真实SDK相对解析先填满1MiB候选元数据，然后60个包装模块访问同一Shared。
该场景在initialize握手后等待原`arkts/semanticPreparation phase=complete` 20秒超时，
**还没有执行该测试的定义查询**，不是收到LSP定义错误或证明了Worker崩溃。
保持1000个解析、原30s测试/20s观察/5s查询、4/2次探测断言及新建`.ets`拒绝旧结果断言不变。

使用同一未修改测试和Node20.19.5，对冻结父518d0c2 dist及当前D串行复验，
仅由独立preload在fixture删除前复制完整server.log，不改变服务执行：

| 实际版本 | 普通运行总时长（含启动/清理） | 结果 |
|---|---:|---|
| 当前D | 22715.06ms | 原20s语义终态观察超时 |
| 父518d0c2 | 22731.64ms | 原20s语义终态观察超时 |

名称过滤的另外2项未执行，不将其称为通过；不因基线同样失败而将当前失败改标签。
证据`.bench/repeat-navigation-final05-20261127/saturated-diagnosis/`包含普通与诊断独立日志、
`candidate/server.log`、`baseline/server.log`、`summary.json`及保留/插桩脚本。
复现普通运行：

```sh
PATH=/Users/liuhui/.nvm/versions/node/v20.19.5/bin:$PATH node --test --test-name-pattern='configured=saturated' tests/semantic/relative-candidate-reuse.test.mjs
# 父版本控制只增加：
# ARKTS_TEST_SERVER_PATH=/private/tmp/arkts-main-query-recheck-20261127/dist/server.cjs
```

独立文件API诊断仍遵守20s观察，snapshot是**未完成初始化的累计窗口**，不是完整阶段总量。
当前最后窗口观测SDK lstat118047次/1984.33ms、native realpath99026次/8118.14ms、
stat95366次/1644.10ms；父版本另轮窗口realpath112722次/9010.44ms。
两个窗口所处进度不同、带插桩，**不能用其比值计算回归/优化收益**，不相加包含区间。
未测唯一SDK路径数、完整Program/SDK阶段、剩余CPU归因、最终终态时间，不能推断复杂度。

父版本每1000个SDK native realpath采一实际栈，共112个样本，直接经过：
`typescript-module-resolution.ts:58` → `verifier-sdk-lookups.ts:27` fallback →
`typescript-resolution-witness.ts` → `LoadedConfigurationWitness.observeSourceNamespace/:60 observe` →
`configuration-lookup-identity.ts:23`，以及` sdk-export-index.ts:38 admitted`的`observePath`前后守卫、
`requestConfigurationIdentity`最终身份路径。样本只能确认这些成本实际存在，不能当作精确CPU占比。
初始化日志中几个1–7ms的semantic.prepare.complete不包含上述所有间隔，不能用它们代替全阶段计时。
本轮source-local成本提示在查询前未执行；尚无证据将此既有SDK压力失败归因于该提示。

该失败作为**NAV-REPEAT-001的SDK饱和初始化子项保持OPEN**，不是另建重复总问题。
最小后续方向是为真实SDK解析/导出索引/最终证明分别计数，再评估同阶段受证明的复用；
不能删掉before/after字节读取守卫、符号链接/身份校验或提高20s窗口换绿。
当前未改SDK产品代码或该回归，不扩大成本提示/诊断让路修复的权限域。
本轮完整门禁因此未通过；不请求合并，不把已有73/73、576/576等拼接为完整check:fast通过。

## 最终真实Photos组件与相邻父版本：不冒充UI/完整门禁

最后门禁失败后，按同一final05驱动**独立执行**只读组件；不是自动门禁链PASS后的产物。
`verification-final-controller.json`仍为FAIL_PRESERVE。
`photos-component-final/controller.json`：2026-11-27T15:07:43.700Z–15:11:12.823Z，
209.123秒，24/24精确，正常exit0，未触及原210s外部观察上限。
这是最终源码bundle组件（并非安装的server/Worker，也没有Native/真实Zed UI）。
原/overlay编辑/撤销各8次，文件和目标与前述驱动完全相同。最终测量：

| 目标 | 原文首次/重复 ms | 编辑首次/重复 ms | 撤销首次/重复 ms |
|---|---:|---:|---:|
| extensionWindow（既有局部资格） | 35.51 / 7.48 | 15.65 / 7.10 | 11.78 / 7.36 |
| want（新参数资格） | 9.97 / 6.94 | 7.14 / 16.74 | 9.56 / 6.17 |
| TAG（新模块私有资格） | 7.69 / 6.93 | 6.79 / 6.95 | 6.17 / 5.65 |
| parseWant（完整成员路线） | 7110.61 / 3494.59 | 3951.57 / 3976.27 | 4753.46 / 3698.01 |

实际准备177834.46ms，SDK24/项目20仍partial sdk-inputs-incomplete；不伪造READY。
29995成员namespace names SHA与旧控制相同，查询源文件及SDK包前后字节哈希未变；
不是所有依赖文件字节都已做跨时段manifest，不能扩大身份核验口径。
整个组件共3个实际LS创建、7次Program调用，其中4次提供oldProgram；不把它们当作热查询构建次数。
每秒ps采样单Node峰值2175.62MiB（约2.12GiB），无Worker线程/Native进程可相加；
heap不是连续采样，不据RSS判断泄漏。沿用测试2GiB豁免，没有产品默认预算/V8/超时更改。

鉴于本轮比早先S1/父控制慢，紧接着串行运行原518d0c2同驱动、同输入、同210s保护：
`photos-component-baseline-adjacent`于15:12:22.124Z开始，15:15:52.482Z被外部保护SIGTERM，
**整轮FAIL_PRESERVE**；19条已完成均精确，下一个操作未完成，不能称24/24或产品OOM。
初始化151887.49ms，单Node采样峰值2242.57MiB。
原文/编辑的成员热3714.19/3393.33ms，当前3494.59/3976.27ms；
没有证据说本轮源优化引入一致的成员退化，也不能用这两个点证明改善。
相邻父版本参数热原文3952.29、编辑3747.80ms；当前6.94、16.74ms。
TAG父3594.31、4055.28ms；当前6.93、6.95ms。
原控制3轮热值与最新相邻未完成控制不混成同一组中位数；完整576普通协议对照另有三轮统计。

`photos-comparison.json`保留全部19个共同已完成位置、输入身份范围和失败/限制。
最新初始化177.8与151.9秒均比早先同脚本118.8与107.9秒慢；单次、不同时间、带组件插桩，
**波动根因未测，不能归因GC/磁盘/系统压力或算作某产品优化的回归量**。
候选已有成功的实际语义结果不掩盖慢初始化、完整成员长尾和父版本外部保护失败。

## SDK失败补证：可最终完成，原回归仍失败

`saturated-diagnosis/observe-completion.mjs`仅独立观察终态：保留原20秒超时marker，
另加60秒诊断观察上限（非更改原测试或产品超时，不计入GREEN门禁）。
`extended-observation.log`记录20秒未完成、**24081.48ms后实际complete READY**：
Program2115文件=1项目+2062SDK+52标准库，完整依赖可证明。
其后原查询目标精确、负候选探测4次、饱和条目仍可复用；新建更高优先`.ets`后仍正确-32803，
正常关闭。该独立样本排除了“这个样本永远没有终态”的解释，但不证明所有慢初始化均可恢复。
所以当前证据是既有SDK压力场景的初始化长尾超出20秒回归观察，**不是已证明功能永远不可用**。
普通原20秒测试失败/完整门禁未通过状态不变，不用诊断更长观察替代验收。

## 最终可审查快照

`final-state.json`状态明确为PARTIAL_REPAIR_VALIDATED_FULL_GATE_NOT_PASSED。
`candidate-runtime-archive/`保存四运行产物及其SHA、tracked-source-tests.patch和新增源/测试原文，
可复核最终D身份；测量后仅修改了已独立10/10验证的工作区符号测试释放顺序。
源码仍与576/48普通/观测及最终Photos24条证据一致，未将测试文档修改冒充产品新候选。
本轮未提交、push、合并、部署或重启用户日常Zed；既有未提交报告/ledger内容保留。
该快照不表示完整门禁、全部长尾、真实UI/Windows或耐久已通过。

## “完整范围跳转”的准确含义及最新成员耗时

用户追问：完整范围跳转仍慢是什么意思、时间占用在哪儿。
更准确叫**仍绑定全项目输入证明的跳转**。这不是枚举整个项目查同名符号，也不是重建30K文件Program。
当前未取得有限源域资格的成员/导入/类型路线仍使用项目范围成员、依赖/解析绑定、配置/SDK证明，
并在原最终边界核验这些证据。实际Program与证明覆盖范围是两种口径。

复用最终D同文件parseWant原始结果，第0基48:37，原文/编辑/撤销后的重复均精确；
选撤销后重复2026-11-27T15:11:08.291Z，**3698.013704ms**。
计时为engine.define调用前到await完成，不包括初始化和之前engine.sync；
是语义组件，没有LSP排队、Worker调度、Native或真实UI，因此不能归因后台诊断排队。

| 互不重叠的实际日志边界 | ms | 占比 |
|---|---:|---:|
| define入口→semantic.prepare.complete日志 | 1753.00 | 47.40% |
| prepare.complete日志→definition.complete日志 | 21.00 | 0.57% |
| definition.complete日志→define返回 | 1924.01 | 52.03% |

第一项内的已记录引擎局部准备96.313374ms；第二项内的定义回调5.111221ms（0.1382%总时长）。
这两项是嵌套子区间，不再相加。实际Program创建0，Program482=87项目+282SDK+113其他。
所以能确定99.86%不在该定义回调，而不能把全部差额无证据称作纯磁盘或重新编译。

日志时间戳只有约1ms精度，且type-engine.ts:267计算programFileStats之后才输出定义完成日志。
**不能直接用该日志时间戳减durationMs推断精确回调开始/结束**；统计/日志尾部间隙未独立量化。
本次summarize-member-cost.py改用真实日志边界，保留旧推算JSON为
`member-current-timeline-inferred.superseded.json`（非原始数据，不能作为精确回调区间）。
新的`member-current-timeline.json`覆盖全部6个成员请求，并明确嵌套计时。

首次成员7110.61ms中，定义回调1345.03ms包含Program构建1138.03ms（全请求16.00%）；
编辑后首次3951.57ms中回调422.61ms包含Program更新405.06ms（10.25%）。
这些Program成本有必要单列，但与热请求不同，不能将它们复制到重复3.698秒的解释里。

为解释上述准备/返回核验的具体工作，复用同符号、同位置、同源字节、SDK包与namespace名称的
独立旧518d诊断03：该次**2270.151122ms**，不是当前3698ms的细分。
五个主要producer文件与当前源码逐一SHA一致，但仍不能把旧比例套在新样本。
只汇总互斥self，其他行含其余已测span与最外层未测余额：

| 历史同符号独立诊断的独占类别 | ms | 占该次2270ms |
|---|---:|---:|
| 依赖图/模块绑定证明 | 856.64 | 37.73% |
| 成员及文件/目录身份核验 | 643.45 | 28.34% |
| 最终输入验证循环其余部分（已扣除上两行） | 645.64 | 28.44% |
| 其余准备、查询、适配及未测余额 | 124.42 | 5.48% |

前三类约94.52%。该旧样本实际图30414节点、角色29995、最终输入Map79061项（证明对象数，
不是不同文件数）、lstat148169次（调用数，不是不同文件数）；当前3.698秒的同口径计数未测。
具体调用是ScopeDependencyGraph.currentNodes/ScopeModuleBindings.current/collectStaleSources，
CompleteMembershipProof.current的逐叶身份核验，以及withRequestInputValidation最终union。
`member-historical-exclusive.json`记录exclusive数与五个producer源码SHA一致性，不能冒充最新全程CPU剖析。

保留这些核验的正确性目标不意味着每次消费全图/全成员/全部证明都是不可改变的要求。
当前有限源域只覆盖已证明的绑定；成员跨文件增强等有实际反例，不能简单改为只看当前文件。
接下来应治理成员消费者的证明范围与重复组合，保留路径/未通知变化/最终新鲜度的等价回归，
而不是继续优化已经只花几毫秒的getDefinition回调或取消必要终检。
本次仅重读日志、执行可复现汇总并补报告，没有新跑性能场景或修改产品。
