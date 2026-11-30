# 补全输入准入实施与验证

状态：最终冻结候选完整 `pnpm check:fast` **2913/2913通过**，零skip/cancel/todo，exit0。两档普通旧/新对照12/12通过；另一次228项扩大回归仍保留1项20K首次引用5s等待失败，详情及全局范围性能目标未闭环。未提交、合并、发布、部署或重启日常Zed。
父518d0c233b7286b56d5d90786e39b8ca3625e465及既有M3.1工作树；保留全部已有修改。
[ADR0059](../adr/0059-completion-input-admission-and-global-readiness.md)、
[执行计划](../plans/2026-11-28-completion-input-admission.md)、
[此前反审](2026-11-28-completion-performance-adr-review.md)。

证据根 `E=.bench/completion-admission-20261128`。本轮为Mac协议测试，不是Zed UI、Windows或耐久验收。

## 实现边界

- 补全列表/详情选择内部query-inputs目的（初名completion-inputs）；
  Root引用、显式legacy及显式准备保留原全局报告职责。indexed实际输入命名空间查询可显式请求原查询缓存证明。
- 原Program scope、roots、SDK选择、member/namespace和结果isIncomplete语义不变。
- 原owner内复用当前Program观察，继续实际覆盖、overlay、配置、磁盘输入及独立final核验。
  同一个已观察Program不重复枚举；实际Program身份不符或输入拒绝不被新签为成功。
- 不生成新的全局READY报告，不对全部item预计算详情、不持有逐item的Program历史、不新建Worker/管理器。
- 共享的namespace字节消费者同样迁移：只借同scope、实际admit成功的原SourceFile字节摘要；
  结构匹配不等于有效；真正拒绝是终态；构造后再次admit并沿用独立final。未知scope原raw fallback。
- 不缩小完整范围，不实施通用精确读集、watch-only、全局细粒度失效或0058后置观察实验。

改动集中于core的readiness/leased query与completion准备入口，源码摘要借用的结构资格位于
typescript-resident-reference-state。TypeScript引擎构造options抽为typescript-engine-options，
原类型出口保留；修改的2851行旧service降至2832行，仍为迁移债务。
type-engine500行、legacy496行、test-layer-manifest500行，无新增手写超限文件。
既有semantic-worker-supervisor675行是此前修改，本片未再修改它。

## TDD与发现的实际缺口

Node20.19.5，固定ohos-typescript4.9.5-r10；隔离测试SDK API24/version=test，原始项目/真实缓存未动。
无新RSS/V8/超时/规模阈值，500ms仍为体验目标。保留原1GiB磁盘保护。

| 证据 | 实际结果 | 后续 |
|---|---|---|
| setup-failure.log | 首次测试钩子未接受构建变量cancellation2，Worker无法启动 | 修正唯一调用点识别，保留准备失败，不算产品RED |
| red.log | 公开列表精确，但全局认证1≠0 | 同owner输入准入，避免重新执行全局诊断/报告 |
| green-1.log / final-and-report-1.log | 1项及后续4项通过 | 保留原最终观察/真实输入拒绝 |
| cancel-reuse-1.log | 5/5通过 | final取消后下一job详情正常、同Worker，无串扰 |
| focused-1.log | 108/109，唯一测试层计数210≠211 | 新增entry要求更新层级刻画，不放松测试分配完整性 |
| focused-correction.log | 清单及5项回归9/9，exit0 | 前轮失败保留，不重标为109/109 |
| observed-program-red.log | 4/5，详情重复Program观察1≠0 | 复用观察仍实际admit，并比较实际Program身份 |
| observed-program-green.log / cross-capability.log | 5/5、6/6 | 追加编辑撤销后3→4→3完整引用，无显式重新准备 |
| namespace-lending-red.log | 6/7，补全后首个完整引用重新打开64个无关源码 | 发现共享消费者未完成迁移，不能把慢转移到引用 |
| namespace-lending-green.log | 7/7，打开64→0 | 字节借用依赖当前proof，不依赖全局READY |
| final-targeted.log | **8/8，0skip/cancel/todo** | 追加结构匹配后真实依赖漂移，旧请求拒绝/下一请求恢复 |

最终8项全部经过真实child process、Content-Length framed stdio；私有preload只观察成本/控制实际文件漂移、
原final暂停和客户端取消，不替代公开结果断言。没有把故障注入说成真实用户自然窗口。
覆盖结果签名/原textEdit/isIncomplete、显式READY恢复、API返回后依赖改写、final中依赖改写、
同Worker取消后复用、编辑撤销后完整引用、namespace字节借用及其准入前漂移。

focused-1的资源采样控制器因ps权限错误退出，子测试继续完成；TAP108/109有效，但子进程退出码未被该控制器取得。
该状态见focused-1.json。后续驱动记录采样错误并继续磁盘保护；未测资源明确未测，不借此宣称进程泄漏。
普通对照和完整检查获得授权的只读ps采样。完整检查等待器曾主动停止以保持分段测量串行，
那时完整检查尚未启动；full-gate-waiter-stop.json不代表中止产品请求或用户Zed。

## 普通20K对照：保留失败和候选差异

沿用前一诊断的20,004实际项目源、合成SDK、精确Main/Unopened/ZNeedle内容及公开请求顺序，
停止在原请求8。使用封存M3.1作为旧版，两种trace均0，无新增阶段probe；保留原解析/身份钩子及每秒资源采样。
冷会话串行顺序old/new/new/old/old/new，各3次。不是零观测开销，也不是三轮热缓存同一会话。

首候选candidate-2.json（尚有重复Program枚举）数据，单位ms，中位数/最大值，n=3：

| 请求 | M3.1 | 首候选 |
|---|---:|---:|
| 注释列表 | 3304/3454 | 2913/3358 |
| result列表 | 3479/3652 | 2506/2523 |
| result详情 | 1227/1495 | 1406/1446 |
| ExactNeedle列表 | 3209/3556 | 2564/2646 |
| ExactNeedle详情 | 1200/1254 | 1581/1626 |

该候选列表改善、详情变慢，不能按“列表变快”宣布通过。六个用例全部错过原初始化20s等待；
有界继续观察到READY及全部交互断言，最后仍FAIL，未提高原等待/用例60s或请求上限。

去掉重复Program枚举后的candidate-final.json第二轮更不稳定：旧版3会话中一会话在第二个有界初始化等待内
也未到终态，未执行补全；新版一会话因初始化耗时挤占原60s用例上限而取消，没有详情8测量。
不能剔除这些会话再把剩余数字称为全体通过或严格三对三统计。

| 请求 | 旧版已测n / 中位数 / 最大值 | 第二候选已测n / 中位数 / 最大值 |
|---|---:|---:|
| 注释列表 | 2 / 4962 / 5765 | 3 / 3486 / 3909 |
| result列表 | 2 / 3823 / 4254 | 3 / 3145 / 3788 |
| result详情 | 2 / 1532 / 1900 | 3 / 1521 / 2174 |
| ExactNeedle列表 | 2 / 3501 / 3859 | 3 / 2887 / 3121 |
| ExactNeedle详情 | 2 / 1453 / 1495 | 2 / 1744 / 1802 |

这些数据不证明详情稳定改善。主机已有约28GiB swap使用，起始CPU限速指标100%；
尚未归因主机页面换入/系统I/O/调度成本，不把它们当作产品成本的免责解释。
summary.json保留每次状态、缺测标签、原始等待失败和样本数。旧、新两轮失败、原60s取消均保留。

## 分段诊断与共享消费者修复

stage-old/new为额外各1次20K probe，trace0，新增同步span存在观测扰动，不用于替代普通时延。
本地列表Worker区间旧4549.7ms，新3372.0ms；其中认证1457.6→418.6ms。
这证实少做全局认证，但不是纯产品毫秒收益：旧认证会触发更多被包装的checker调用。
新候选本地详情认证294ms、prepare512ms、union body外1289ms；实际详情provider49ms，
详情仍以必要准备/证明和最终观察为主。各包含区间不可重复相加，summary.json给出互斥分区。
两版prepare project lstat约20014、final约40025，说明原全范围身份核验仍在。

上述普通/分段运行均在namespace字节借用修复之前。**最终候选不能冒用这些数据宣称最终性能验收完成**；
它们说明问题和方向，最终8项正确性与完整检查使用candidate-check.json的产品。
后续普通计时需在该最终身份下独立报告。

## 当前最终身份与检查

`E/candidate-check.json`冻结1124输入及5产物（新增diagnostic Worker也记账）。Node20.19.5，
SDK/compiler及原生二进制与之前诊断相同；全部源码变化列表、raw哈希、运行时注入身份可追溯。
server SHA256仍是3cf9afac23afdc2f0cd7cee2f6165223319d06c97a067c9487a8dbeaef39c906；
Worker已是36cf8cc796be0d99cc99230203da72c01d13817ee5930f85d3de30d2172d4d25。
因此不能仅用server hash相同判定Worker未更新或运行产物相同，须核对整套产物及加载路径。
pnpm check与build已通过；full-check-fast.json/log记录最终完整命令和实际退出状态。
此前M3全库2893/2895不覆盖本候选；不拼接定向通过数冒充全绿。

### 完整检查的实际阻塞

`pnpm check:fast`从07:46:31Z运行至08:12:35Z（26分04秒），驱动记录PROTECTED_FAILURE，
原1GiB磁盘保护触发，向本次进程组发送SIGTERM，根进程exit -15；不是完整通过，也不是产品超时/OOM结论。
资源采样08:12:28Z空闲1340.7MiB、30Z为1164.1MiB、35Z为306.8MiB。
此前swap总量29696MiB，同期只读核对为30720MiB，增长1024MiB，与骤降量相符；
没有据此声称所有运行波动均由swap导致，没有修改/删除系统swap。
08:19:45Z只读确认进程组93878已无剩余进程；用户Zed/缓存/项目未动。

中断前出现一项真实测试失败：
`query-layer-input-observer-cli.test.mjs:14` 的owner compiler observation读取
`observed-worker-objects.json`得到ENOENT。该测试先读报告再assert spawnSync结果，底层子进程stderr未进入
全量日志；临时目录已由测试自身清理。**不能仅凭当前日志归因为磁盘、产品逻辑或观测钩子。**
恢复空间后必须单独复跑并捕获child status/signal/error/stdout/stderr，再处理根因；不以此前局部通过替代。
后续全量尾部未执行，无法给出完整通过/失败总数。已完成测试行不是完整门禁分母。

`final-2048.json`记录后续最终产物对照没有启动：因完整门禁受保护停止，gate不满足，runs为空；
没有把准备脚本退出或未执行用例计作通过。当前约305MiB空闲低于原保护线，不继续创建压力夹具。
本轮目录约316MiB，保留全部原始证据；只读占用预览用于后续恢复资源，没有擅自删除历史缓存。
恢复空间后先定位上述观测失败，再完整重跑最终检查和最终身份下的普通对照。

只读占用扫描已结束，`directory-usage.txt`及`maintenance-usage.txt`保留逐目录KiB口径。
历史`.bench/index-versioned-maintenance-20261104`约86.8GiB，其中
`functional-closure-20261111`约19.5GiB；这些目录混有报告、源码、运行产物和缓存，
**不是已批准删除的清单**。尚未逐缓存核实活动使用、完整证据保留和可再生成性，未删除其中任何内容。
最后只读核验`final-readonly-provenance.json`：1124输入、5产物全部未变；diff-check通过。

### 用户授权后的空间恢复

用户随后明确授权清理上述历史测试中的`scale-acceptance-28/scale-index`，没有授权扩大清理范围。
2026-11-28T08:34:05Z先确认路径非symlink、树内无symlink、lsof无打开文件、相关测试进程未运行，
取得64个缓存根`.cache-access.lock`排他锁后，仅删除该精确目录。分配占用5017660KiB，
文件后缀统计包含128个sqlite3、352个lock、128个lease等；不是按单个WAL拆删。
释放前后空闲2478379008→7611559936字节，差5133180928字节（约4.78GiB）；
期间系统自身空闲变化不记作清理成果。兄弟日志/配置/源码夹具/报告、当前轮证据及真实缓存均保留。
`authorized-cleanup-preview.json`、`authorized-cleanup-open-files.txt`、`authorized-cleanup-result.json`
记录边界和实际结果。之后恢复隔离最小复跑，仍沿用原1GiB磁盘保护，不改变产品阈值。

### 恢复后的实际验证

独立复制原owner compiler observation首例，仅增加子进程结果捕获与失败夹具保留，
普通/观察CLI均exit0、signal=null、stderr空、报告存在、精确答案一致，1/1通过。
`owner-observer-replay-provenance.json`记录诊断副本与假设；没有改变产品、测试时限或断言。
随后原`query-layer-input-observer-cli.test.mjs`、补全8项和清单整文件24/24通过，
0skip/cancel/todo（64.19s）；见`recovered-focused.json/log`。前次ENOENT尚未稳定复现，
不能归因磁盘或宣布已修复。该两次焦点驱动的ps受限，资源未测，不冒用后续采样。

最终1124输入/5产物保持原冻结身份，2048源对照按old/new/new/old/old/new串行各3会话，
2026-11-28T08:37:35Z–08:38:29Z，6/6 PASS，均在原初始化20s、用例60s和请求时限内完成。
含定义、补全、详情、workspace symbol、首次完整引用3个精确位置；不是结果缓存命中或UI/耐久验收。
每轮2045无关源确实由编译器解析，加Main/Unopened/ZNeedle共2048项目源；SDK API24/version=test。
普通trace=0、额外阶段probe=0，保留原解析/身份计数与1秒ps采样。

| 操作 | M3.1中位数/最大ms（n=3） | 最终候选中位数/最大ms（n=3） |
|---|---:|---:|
| 冷握手到READY（扣除夹具生成） | 2704/2728 | 2748/2760 |
| 初始化后首次定义 | 216/225 | 214/217 |
| 编辑后注释补全 | 415/424 | 330/334 |
| result列表 | 429/436 | 413/415 |
| result详情 | 197/208 | 192/196 |
| 导入列表 | 388/393 | 313/391 |
| 导入详情 | 189/190 | 185/186 |
| 紧随补全的首次完整引用 | 1166/1231 | 1316/1333 |

该组列表改善、详情几乎无变化、首次完整引用约慢150ms：这是必须保留的跨能力性能反向变化，
尚未通过互斥阶段测量归因，不能仅因全局报告延后就断言全部由认证转移造成。
每轮观察到1个语义Worker及1个引用验证Worker加载；不是重建计数或逐线程RSS。
1秒采样Node进程（含Worker）峰值旧383.0–392.3MiB、新383.0–389.7MiB，
native峰值约13.2–13.9MiB；同一时刻Node+native峰值旧396.7–406.0、新396.4–403.6MiB。
heap、瞬时未采样峰值及空闲长期斜率未测，不用上述RSS推断无泄漏。

`recovered-2048.json`及`recovered-2048-summary.json`保留全部6轮、逐次时延和哈希；
`recovered-2048.py`与`summarize-recovered-2048.py`为复现/汇总入口，输出需改新目录以保留历史。
原fixture manifest沿用前缀脚本的“no references suffix”描述不准确；原manifest保留，
此处及summary明确更正：实际执行`full-2048.test.mjs`，actions请求9含完整引用。
这组不能替代20K失败，也不能证明最终20K性能或规模无关。

新的完整`pnpm check:fast`于08:38:51Z启动，见`recovered-full-check-fast.json/log`，
前次受保护停止和ENOENT证据均保留，不以24/24或6/6代替完整结果。

主要实现：`src/core/types/typescript-semantic-readiness.ts`、`type-workspace-entry.ts`、
`typescript-resident-reference-state.ts`、`type-engine.ts`、`typescript-language-service.ts`、
`src/semantic/interactive-workspace.ts`、`legacy-semantic-engine.ts`。
新公开回归：`tests/semantic/completion-input-admission.test.mjs`及私有fixture。

## 复现及剩余验收

```sh
PATH=/Users/liuhui/.nvm/versions/node/v20.19.5/bin:$PATH pnpm check
PATH=/Users/liuhui/.nvm/versions/node/v20.19.5/bin:$PATH pnpm build
PATH=/Users/liuhui/.nvm/versions/node/v20.19.5/bin:$PATH \
  node --test --test-concurrency=1 tests/semantic/completion-input-admission.test.mjs
PATH=/Users/liuhui/.nvm/versions/node/v20.19.5/bin:$PATH pnpm check:fast
python3 .bench/completion-admission-20261128/summarize.py
```

compare-before-manifest-fix.py/compare.py/compare-final.py、prefix-r2.test.mjs及原fixture记录本轮确切命令；
它们使用新输出目录、原阈值和封存runtime，不应覆盖已有证据再复跑。普通与插桩结果分开。
最初comparison.json的focused gate失败发生在实际测量前，后续comparison-2/final是独立运行。

仍未关闭：详情稳定时延、全成员/实际依赖成本、真实SDK与Photos/30K初始化、完整全局查询尾延迟、
Mac/Windows真实Zed UI及正式单会话耐久。没有新证据支持普遍缩小补全/详情作用域，第二阶段尚未实施。
本片主要减少已建立全局READY会话在编辑后的重复认证。SDK-partial、从未获得该全局观察的域
沿原可用性/输入路径，不能从合成完整SDK对照推导它们或真实Photos会有相同收益。
运行资源采用Node进程RSS（含Worker线程，不另加一次）、独立native进程RSS；heap及线程独立RSS未测。
磁盘/RSS/CPU原始采样保留，不能用RSS未下降直接认定泄漏；任何保护停止都是失败结果。

## 跨能力续修与最终候选

前一重跑为串行定位新测得的引用反向变化，于08:55:48Z主动中止，exit -15，不是完整通过。
`recovered-full-stop-reason.json`保留原因；默认sandbox发信号EPERM并未发出，获准执行后才实际停止。
退出时仍有同组测试server，08:56:37Z只终止本次专属组32170残留；首个cross-old与残留有重叠，
其计时不采纳。新的cross-old-clean/cross-new串行正确：旧引用Worker738.87ms、认证0次；
新885.08ms、认证1次111.42ms，另有6.72ms根prepare。认证是semanticReadiness111.48ms的子区间，
不能相加；其他约28ms差异没有独占归因。真实query proof已观察，但旧onlyStale仍因global报告缺失返回true。

修复从原proof暴露与观察signature相符的准备代次，准备机会不再依赖报告存在；它不是当前有效性bool。
实际admit/原范围覆盖/最终围栏保持；公开计数RED1≠0后8项GREEN，引用后仍非READY，显式准备恢复。
继续检查缓存发现另一迁移边界：原namespace准入只接受READY/SDK partial，完整SDK证明生产者也只覆盖
partial域。单改根提示或单放宽父端都不完整。最终迁移为：

- 真实原范围Program准入、namespace构造及再次准入成功后，才可发版本化programInputs输入来源；
  要有完整disk/解析域身份、非overlay-only，不是结果完整性或cacheable标志，不提升global状态。
- 父端本次准入没有global proof、有合格namespace时，返回逐请求queryProofPurpose与finalize回调；
  用途经原Worker请求/position/Verifier job传递，只要求生产既有精确查询证明，不存进长期Host配置。
- 原SDK ready/identified/full/组件、全部诊断、类型输入、原始读事实及完整覆盖检查保留。
  purpose请求的引用沿input-only准入，避免额外颁发READY；legacy READY无用途，不加全Program诊断。
- 查询缓存仍要精确ReferenceQueryProof、候选/排除资格、当前/final原始输入证明；未知degraded没有这个
  实际输入来源不能因状态放宽而缓存，缺证明仍是普通正确结果且cache-ineligible。

驱动修正也保留：最初要求未完成res命中缓存不符合既有保守合同，其失败不能当产品缺陷。
res不缓存负例保留，新增语义有效result对照；实际trace还确认旧完整SDK生产者以sdk-environment-unqualified
拒绝查询证明，所以逐请求生产意图必须一起迁移。wire新字段、用途codec均先RED→GREEN。
`query-cache-final-focus.json/log`为最终8个完整相关文件72/72，0skip/cancel/todo；包含11项公开LSP：
有效/未完成对照、命中后无通知漂移拒绝/下一操作恢复、READY原路径、后继job不继承用途、旧取消及输入竞态。
`program-input-cache-green`的52/53和更早错误驱动结果保留，不改标；过滤RED的7条未执行不是全量跳过。

最终冻结为`candidate-final-query-proof.json`，1124输入、5产物：
server144be27348261edf0a59925a8f54389dac6d24c5b8dfba720da020545b23a8fa；
semantic Worker cdac05c4339a300b496c991bcd1c033590084139705b9a10f458123a8b6880c5；
reference Worker8979eed38525d234943ee0f9e03655ea010f671b41c628b6ffdf4d5e595852c7；
diagnostic Worker3929cb09b977406b57b4b7b0096041835b1c6f84f2bec0043ad7f06e7df6be42；native保持800e6628…。
SDK/Node/compiler与前述合成夹具相同；相邻M3.1基线仍用原封存整套产物。

### 最终普通规模对照

两档各old/new/new/old/old/new串行、每版3次，合计12/12 PASS，原时限及完整位置断言保持。
2048源09:32:53Z–09:33:34Z；20004源09:35:13Z–09:38:41Z。都包含首次定义、编辑、列表/详情、
workspace symbol及完整引用3个位置；没有把早先20K初始化20s失败或60s取消剔除/重标。
本轮两版均在初始化20s内达到READY，不将共有变化归功于本补全改动，主机I/O/swap差异未归因。
trace=0、额外阶段probe=0，但保留原解析/打开计数、产物身份钩子和1秒进程采样，不是零观测开销。

| 操作 | 2048旧中位/最大ms | 2048新中位/最大ms | 20004旧中位/最大ms | 20004新中位/最大ms |
|---|---:|---:|---:|---:|
| 冷初始化（扣夹具） | 2391/2452 | 2342/2366 | 13236/13290 | 13155/13242 |
| 首次定义 | 193/196 | 188/191 | 1705/1785 | 1705/1716 |
| 注释列表 | 372/377 | 303/307 | 2527/2655 | 1929/1950 |
| result列表 | 378/380 | 310/314 | 2716/2717 | 1959/2138 |
| result详情 | 177/185 | 178/180 | 941/975 | 1010/1024 |
| 导入列表 | 363/373 | 312/408 | 2447/2527 | 1968/2037 |
| 导入详情 | 168/180 | 163/175 | 948/964 | 945/960 |
| 首次完整引用 | 1049/1050 | 1037/1045 | 4345/4359 | 4284/4288 |

列表改善约0.5–0.8秒（20K），首引用此前约150ms新增认证机制已消除；没有证明详情稳定改善。
20K普通result详情本轮慢约70ms，另轮插桩方向相反；不掩去这个结果，也不据单轮百分比推断稳定回归原因。
首次定义/引用仍有明显规模成本，500ms只是体验目标；没有以偶发超标判功能失败，也没有宣布整体性能达标。

这里20004=20001个无导入空模块+Main/Unopened/ZNeedle。无关空模块虽然不在目标的两个文件导入闭包中，
**仍作为真实Program根进入分析**，不是未进入Program的磁盘文件。两档导入目标与共享SDK规模固定。
`final-program-observation-summary.json`记录Root Worker唯一解析：项目2048/20004、SDK1、标准库52；
createProgram均5次，根数分别[1,2049,2049,2049,2049]与[1,20005,20005,20005,20005]，
单根是SDK common声明准备。总parse调用2105/20061，仅Main重复5次，未改noise在交互阶段零重解析。
这是根构建调用/唯一解析计数，不是5次全量重解析或逐次getSourceFiles返回数组计数（后者未直接采样）。
noise openSync计数两版均3563/21519，包含相同1518次额外尝试；未采调用栈，不归因特定消费者，
不把文件打开数等同物理磁盘读字节。最终lstat逐调用分账未补测，旧候选20014/40025不能冒充最终计数。

20K采样Node进程（含线程）峰值旧701.0–771.8MiB、新732.9–786.2MiB；
native各轮峰值旧46.0–55.9、新44.2–53.0MiB。同一采样时刻Node+native峰值旧752.0–823.0、
新785.9–830.5MiB；不相加不同时刻峰值，不叠加共享进程的Worker RSS。每轮实际加载1语义Worker、
1引用Verifier，未见换代；不是长空闲趋势/heap或瞬时峰值证明。
两个规模点不能拟合线性/平方复杂度。全成员Map/规范化/当前与final身份循环的代码依据仍在，
当前全范围路径随实际根成员明显增长；没有完成“总文件增长但Program根/有效依赖不变”的独立新实验，
不能宣称规模无关。这些平坦小文件/合成SDK也不等于真实Photos/复杂30K拓扑。

原始逐操作、runtime哈希、SDK元数据、资源、log/transport均在finalqp2048-*与finalqp20004-*；
final-query-proof-2048/20004.json及同名summary保留所有轮次和样本数。raw manifest沿用前缀文字的
no-references描述不准确，实际full测试及actions请求9含完整引用，此处与summary明确更正而不覆写原文件。

### 最终有界阶段复验与详情剩余部分

cross-final-*中Root计数可用，但首Verifier执行发生在追加方法钩子前，不能声称有子阶段观测。
v2因匹配源码runJob(workerData)而非esbuild导入别名，唯一入口保护主动抛错，造成受控Worker unavailable；
`v2-probe-setup-failure.json`以两套实际源码匹配数0证明插桩原因，不计作产品缺陷或排除其原始失败。
修正安装时机/别名后detail-stage-old/new 20K各一轮完整正确，且自动检查首Verifier证明阶段存在。
它们额外带阶段钩子，只作包含关系/机制证据，不替代上述普通计时。

新本地详情Worker947.53ms的互斥分区：engine prepare6.07（0.64%）、实际provider21.87（2.31%）、
输入准入159.03（16.78%）、独立Program磁盘final344.56（36.36%）、其余415.99（43.90%，未归因）。
新导入详情959.56ms：6.34/38.35/150.17/340.17/424.54ms，分别0.66/4.00/15.65/35.45/44.24%。
这里输入准入内部的getProgram仅0.035/0.036ms，包含在150–159ms中，不能重复相加；
prepare约23ms、admit约127–136ms也为其子区间。最终磁盘final单列，不混同current准入中的约101–107ms磁盘子区间。
剩余约416–425ms尚不能归为排队、配置、统计或编译器回调；需要后续最小测量，未按函数名猜测。

最终引用两版Root额外global-certification均0，query proof已观察且preparedGenerationHint正确返回当前代次。
Verifier旧SDK环境在0.05ms判断false，证明在0.15ms以内以sdk-environment-unqualified提前拒绝；
新逐job用途进入相同已识别SDK环境，约8.14ms以program-diagnostics拒绝不完整ExactN输入，未生成缓存证明，
因此该普通序列未将结果缓存命中作为成功条件。有效缓存域由上述独立公开对照证明。
Verifier总区间328.60/332.21ms包含这些子阶段，不能再相加。新查询不因用途绕过诊断、SDK或完整性。

最终完整check:fast于09:49:06Z独立启动，见final-query-proof-check-fast.json/log；
结束前不以72/72或12会话替代全量。旧失败、受保护中止和主动定位中止均继续保留。

## 最终路由边界补正

`query-cache-route-boundaries-red`公开整组11/13：显式legacy在补全后未恢复原READY，
开启residentFastPath时正确引用反复返回通用Program receipt而不能发布缓存。
只修父端入口后`query-cache-route-boundaries-green`12/13，第二层Root内部仍提前返回通用resident结果。
实际源码/日志证明是两个入口，不能只加父端特判。修正保留原Root引用认证；用途只由实际programInputs
新鲜命名空间提供、排除legacy/forceLegacy，父端与Root内共同选择原合格验证路径。
未清缓存、未驱逐Program、未改变SDK partial/READY旧生产者政策或放松结果证明。

09:49:06Z开始的`final-query-proof-check-fast`于10:11:52Z主动终止以验证这两项实际缺口，
exit -15；不记全量通过。组68349在10:14Z已确认无残留。其候选哈希和两档普通结果是
**修正前历史身份**，不是后续最终身份；新完整门禁须独立完成。

`query-cache-route-final-focus`：10:22:49–10:24:09Z，相关8完整文件**74/74，零失败/跳过/取消/todo**。
`query-route-typecheck`类型检查exit0。最终冻结`candidate-final-route.json`1124输入、5产物，
精确差异`final-route-delta.json`包含3源码、2测试/fixture及3构建产物；其余既有输入未变。
server SHA256 `e5d49925f7ea355a646513535ad278cc4498a87d4c688b6c2bdcc1e84fc5cc65`，
semantic Worker `2df935e849ebaef6ad0ac240db090114159e5fdbb82e1db8a1c30b07eee9293e`。
新规模运行标签`finalroute2048-*`/`finalroute20004-*`，不覆写前候选原始日志。

### 最终路由修正版普通对照

2048源10:24:43–10:25:33Z、20004源10:25:52–10:29:38Z；两档旧/新各3会话，
原相同内容、目标、SDK、顺序及限制，12/12 PASS，无排除失败。trace/probe均0，
保留原解析/身份观察及1秒资源采样；`final-route-{2048,20004}[-summary].json`保留逐次数据。
以下ms，中位数/最大值，n=3；独立冷会话内列表为编辑后、详情紧跟列表，引用为编辑后首个完整请求，
不是同一请求的三次结果缓存命中。旧候选为封存M3.1，不混用先前候选身份。

| 操作 | 2048旧 | 2048新 | 20004旧 | 20004新 |
|---|---:|---:|---:|---:|
| 初始化至READY | 2492/2517 | 2512/2586 | 14412/14459 | 14254/14304 |
| 首次定义 | 251/252 | 216/228 | 1850/1862 | 1848/1854 |
| 注释补全列表 | 391/394 | 323/342 | 2653/2656 | 2044/2070 |
| result列表 | 413/426 | 322/339 | 2859/2932 | 2277/2306 |
| result详情 | 206/209 | 191/254 | 1007/1011 | 997/1008 |
| 导入列表 | 376/378 | 317/323 | 2624/2638 | 2028/2091 |
| 导入详情 | 175/186 | 173/173 | 1091/1095 | 991/1010 |
| 首次完整引用 | 1121/1145 | 1088/1092 | 4824/4855 | 4669/4792 |

20K三种列表分别节省约609/582/596ms（23%/20%/23%）。本地详情几乎不变，导入详情本轮改善约100ms；
其他轮方向/幅度并不一致，不宣称详情已稳定显著改善。首次完整引用仍约4.67秒，范围证明成本未闭环。
此前早期20K初始化超时仍是失败，不以本轮通过反改；本轮两版共同更快也不能全部归因本次代码。

`final-route-program-observation-summary.json`确认两版两档均5次createProgram，根数与前候选相同；
唯一解析项目2048/20004、SDK1、外部标准库52，总parse2105/20061，仅Main重复5次。
每轮noises openSync3563/21519及目录扫描2均相同；重复打开额外1518次来源仍未分账，
不能视为物理磁盘读字节或全量重解析。完整Program根随规模增长，目标两文件导入闭包不变。

2048采样Node RSS旧288.4–289.8MiB、新342.3–361.9MiB；20K旧701.3–704.9、新652.7–785.7MiB。
20K Native旧45.8–52.4、新46.4–52.2MiB；同一时刻Node+Native峰值旧744.6–752.5、新696.9–829.8MiB。
所有12会话均观察到1个Root Worker与1个Verifier，未见换代；线程RSS不重复相加。
单会话短测峰值和2K升高尚不能证明泄漏或回收趋势，heap/长空闲生命周期未测。

最终完整`pnpm check:fast`于10:29:53Z启动，见`final-route-check-fast.json`，
使用冻结最终身份、原1GiB磁盘保护及无RSS测试停线；结果待完整收据，不以局部通过替代。

### 完整检查发现的恢复测试合同迁移

`final-route-check-fast`于10:54:47Z附近出现一项已观察失败：
`changed-source-read-witness`的read-window-namespace恢复断言仍要求第二请求持续-32803，
实际返回当前markerEnd精确补全。先前发现窗口内的请求已正确拒绝，不是旧请求偷换输入。
已有本轮[ADR0036修订](../adr/0036-compiler-source-namespace-recovery.md#2026-11-28已知源码的命名空间读取失败沿源码退役协议处理)
明确允许后续稳定权威源码读取解除该源失败；原直接markUnprovable被改为failedSourceReads后，
这个旧测试仍依赖旧全局报告失败产生的持续拒绝副作用。query-inputs消费者迁移暴露了断言未迁移，
不能为凑GREEN恢复全局poison，也不能仅凭当前输出就删断言。

10:57:44Z主动停止已失败完整轮次（27:51、exit -15，无完整汇总，不记PASS），
`final-route-check-fast-stop-reason.json`与`final-route-retirement.json`保留专属组23185及无残留证据。
独立原公开断言`namespace-read-original-red`稳定复现同一失败；filtered运行23个非目标skip明确保留，非完整验收。
先新增目录恢复同时静默修改SDK的对照：连续请求-32803，显式配置通知后恢复，`namespace-read-sdk-control`通过。
然后健康断言按已有合同要求真实目录替换/旧请求拒绝/同LS/精确当前markerEnd列表、isIncomplete=false，
无产品代码修改、无额外放行。三个完整文件`namespace-recovery-contract-green` **47/47，零skip/cancel/todo**，85.22秒。

`namespace-test-only-delta.json`确认只改既有测试1文件；产品源码和5产物全部未变，
因此上述12会话普通性能证据仍绑定同一实际运行产物，不重写失败或无谓重跑。
最终冻结`candidate-final-contract.json`1124输入/5产物；新的完整`final-contract-check-fast`独立从头执行。
前轮已观察的其余通过前缀不冒称新轮全量通过，恢复对照不代替完整门禁。

11:38Z新轮次已观察5个catalog-window失败，完整运行继续收集其余结果，产品冻结不改。
其中4个root场景在`native catalog mutation must execute`失败：fixture只在prepareRoot入口注入，
completion职责迁移已主动移除这一隐式入口；仍须以保留该入口的公开能力验证原root围栏。
另1个`pre-after/source`确实在枚举lstat返回后改写，原预期-32803却收到markerEnd，
不能因答案新就认定安全。静态链条显示prepareReadinessCatalog无语义组时只返回catalogStamp，
此前第二次prepareRoot比较曾保护它；新路径跳过后缺少同一原始成员证明的final消费者。
这是待最小验证的实际保护缺口，与4项未执行注入分开处理。ADR0059决定11记录约束；
不删除原断言、不放宽目录/物理身份/SDK或最终核验，不恢复昂贵的全局诊断来遮蔽缺口。

### 完整轮次终态及独立修正

`final-contract-check-fast`11:00:42–12:20:12Z完整结束，exit1；Node汇总**2911 tests、2905 PASS、6 FAIL，
0skip/cancel/todo**，Node耗时4758.846秒。1124输入/5产物终态复核零变化，原日志不改标。
6项不是6个产品缺陷：4项root注入未执行、1项trace仍要求补全全局READY、1项实际catalog证明交接遗漏。

`catalog-window-original-red`原8项3/8，5项稳定复现；只把root注入的公开动作改为仍经过该路径的hover，
严格保留实际Native观察、请求ID、root阶段、物理身份变化与旧请求-32803断言后，
`catalog-window-public-stage-red`7/8，剩余真正pre-after/source失败，不能归作未执行注入。

实际缺口在prepareReadinessCatalog：无语义组的早期完整reconciliation只返回stamp，
补全不再经过原第二次prepareRoot后，没有保留该原代次current/final消费者。
修正用既有validateProjectMembership捕获原完整成员证明，要求canonicalRootId/revision与早期stamp精确相同，
沿既有WORKSPACE_MEMBERSHIP_PROOF进入query/final union；已有更早证明不替换，partial分支不升级。
没有新扫描器/状态机或恢复全局诊断。8/8 GREEN；新增同Worker下一请求精确恢复markerEnd、排除旧markerNew。
原/修正Native窗口收据、请求/世代与响应在catalog-public-stage-*、catalog-fence-green-*等文件。

trace原测试要求每次completion的queryScopeSemanticState为ready；实际两条均degraded，完整载荷/诊断已正确。
按职责分离新增每调用的readinessPurpose字段，保留既有事件名兼容；它说明目的，不颁发输入有效性或READY。
先以明确query-inputs用途断言RED（字段不存在），再添加实际mode字段，`completion-trace-purpose-green`2/2。
2条认证收据、6个队列边界、epoch/request ID、无额外LS及trace0/1完整payload/diagnostics相等断言均保留。
`catalog-final-typecheck`通过；23个相关完整文件扩大回归中，后续必须新冻结/普通对照/最终完整检查。
上一轮12会话是修正前产物，不能冒称这两处产品修正后的性能认证。


### 同步输入归一化与测试观察开销（后续候选，非全量通过）

`catalog-final-focus`23个完整文件205项，204通过/1失败；失败为20K首次全局引用原5s等待。
后续有界阶段探针`catalog-stage-{old,new}`保持原失败判定，并另行观察最多4s迟到结果：
旧版4895.87ms通过，新版5002.62ms原等待失败，5231.59ms才返回精确3条引用。
Verifier395.97/419.24ms已包含于Root引用1569.48/1661.01ms，不能重复相加。
新版前后命名空间两job的输入归一化共158.78ms，各3次；仅可减少纯归一化，不能删除实际准入/final。

`captureNamespaceAdmission`将单次同步namespace访问的规范化scope保留于局部闭包，
调用前后仍各做实际admitInputs，并核对同prepared/observation/Program、配置和磁盘输入。
该闭包不跨请求保存，也不存有效性布尔值。公开计数RED3≠1后，13/13完整文件GREEN，
含两次真实准入、窗口漂移拒绝、取消后恢复、legacy及缓存跨能力对照。
`namespace-normalization-final-focus`仍204/205，唯一失败变为原初始化20s等待；不能把它算作通过。
当前`normalization-final-typecheck.log`类型检查通过；未改任何等待时限。

另外定位到观察器本身的显著写入成本：同一产品产物的独立诊断中，
初始40317条逻辑记录、8800625编码字节，原40317次appendFileSync内累计3981.22ms；
测试观察器按64KiB批量写入后103次/71.43ms。这不是产品初始化收益，也不是物理磁盘字节计量。
按临时根路径规范化后的有序记录哈希完全相同，见`observer-stream-equivalence.json`。
在所有非log Worker终态/控制消息发送前flush，保留正常READY、退化和后续编译记录；
异常强杀/OOM仍可能丢失不足64KiB末批，不声称验证了不可恢复退出下的完整日志。
两个真实child-LSP READY/缺失输入退化对照先RED155次写/155行，再GREEN，且后续编辑记录在响应前可见。

缓冲后的单次诊断原5s等待仍失败5002.69ms，迟到5268.41ms返回精确3条引用，
说明观察器改进没有解决全局证明长尾；原失败、普通/插桩运行分别保留。
25个完整相关文件（含三个观察器消费者）`observer-final-focus`独立串行运行中；
前轮局部GREEN、历史性能表均不替代当前候选的最终完整检查和普通对照。


`observer-final-focus`于13:32:04–13:36:51Z完整结束：25文件228项、227PASS/1FAIL，
零skip/cancel/todo；唯一失败为20K初次全局引用原5s等待，初始化及之前补全/详情断言通过。
未延长或删除等待，未用迟到诊断替代失败。`candidate-observer-final.json`冻结1125输入/5产物，
包含新观察器写计数fixture；普通旧/新2048与20004对照沿同一批量观察器串行重测，
该观察方法与历史单条同步写测量不同，不能将历史与当前跨轮差全部归因产品。


### 当前冻结候选的相邻普通对照（缓冲观察器，同方法）
`observer-final-{2048,20004}.json`及同名summary.json：两档各旧/新3个独立冷会话，
共12/12通过，原初始化20s/默认引用5s等待不变。冻结1125输入/5产物在完整门禁重建后仍零变化。
旧/新均使用相同缓冲观察器、trace0/额外分段probe0，串行old/new/new/old/old/new。
这不是25文件trace1扩大回归；其20K5s失败继续保留，不能被普通对照通过覆盖。

| 操作 | 2048旧中位/最大ms | 2048新 | 20004旧 | 20004新 |
| --- | ---: | ---: | ---: | ---: |
| 初始化 | 2042.1/2074.3 | 2053.3/2064.9 | 11076.6/11084.0 | 10870.2/11077.7 |
| 首次定义 | 212.3/212.5 | 211.1/216.9 | 1855.9/1864.9 | 1825.2/1829.7 |
| 注释后列表 | 377.4/389.8 | 301.8/303.5 | 2658.2/2659.2 | 2083.5/2102.1 |
| res列表 | 392.3/400.0 | 318.8/321.4 | 2828.7/2837.7 | 2160.5/2219.1 |
| result详情 | 166.4/168.8 | 167.5/170.3 | 989.6/1139.9 | 995.4/1055.3 |
| 导入列表 | 409.3/429.6 | 282.3/286.1 | 2630.8/2671.9 | 1977.8/2014.9 |
| 导入详情 | 170.8/181.1 | 158.9/163.1 | 997.6/1000.2 | 996.0/999.2 |
| 首次完整引用 | 1144.5/1180.4 | 1102.2/1161.8 | 4497.1/4654.5 | 4461.0/4485.5 |

20K列表节省约575–668ms（22–25%），两类详情仍约1s，未见稳定收益；
完整引用仍约4.46s，性能目标未关闭。初始化约11s相对历史约14–17s的跨轮差含观察器变动，
不能将其称为产品初始化收益。目标两文件导入闭包不变，但全部2048/20004项目根实际进入Program，
不代表只增加Program外无关文件，也不证明常量复杂度、真实Photos30K或UI体验。

1s采样：2048 Node RSS旧360.7–378.9MiB/新283.0–394.9MiB，Native13.2–13.9MiB；
20K Node旧692.2–809.7MiB/新728.3–756.3MiB，Native45.1–53.2MiB；
同期Node+Native峰值20K旧742.1–858.1MiB/新773.9–809.5MiB。Worker线程不重复相加。
无heap/未采样瞬间峰值/长空闲趋势，不能据短测RSS判定泄漏或回收。

`observer-final-check-fast`于13:42Z独立开始，保留原磁盘保护，最终终态尚待完成。
协议、UI和正式耐久仍分别记录；未提交、合并或部署。


### 最终完整门禁终态

`observer-final-check-fast`13:42:36–15:06:48Z完整结束（84分12秒），exit0：
**2913 tests /2913 PASS /0 FAIL /0 skipped /0 cancelled /0 todo**；Node测试时间5041301.044ms。
此前自动进度统计2926个通过标记包含层级标记，不作为正式测试总数。
这轮包括类型检查、运行时构建、fast层要求的release sidecar构建及全部fast测试，
不是完整release/UI/真实SDK/正式耐久验收；没有额外运行无源码变化的Rust全工作区检查。

`observer-final-terminal-audit.json`核对1125输入/5产物全部哈希不变，授权清理目标仍不存在；
`observer-final-process-retirement.json`只读核验专属组58100及末次7个测试PID均已退出，未发送信号。
该完整GREEN不改标历史失败：原完整2905/2911六失败、后续205/204及228/227的20K等待失败，
以及早先磁盘保护/主动停止轮次全部保留。20K普通trace0的3次新会话引用4461/4486ms，
与trace1扩大回归5s失败分别记录，未证明长尾波动已消除，也不承诺常量或500ms。

原1GiB磁盘保护始终保留，未触发；完整运行末尾空闲约1.13GiB，无RSS停线。
系统交换空间单点读数另见`system-swap-observation-1430.json`，缺同条件系统前值，不能据此归因。
没有再次清理任何用户缓存、调整产品/V8/超时阈值、修改候选代码、提交、合并或部署。
遗留：详情约1s/完整引用约4.46s的全范围证明成本、此前5s等待失败的重复性、
实际Photos/Windows/Zed UI及正式长时资源趋势，仍为OPEN；不把局部及本轮fast通过代替这些验收。


### 用户纠偏后的剩余详情分账（未实施新产品修复）

此前将大部分工作放在回归与84分钟门禁，未优先闭环详情/全局范围主成本，执行优先级有误。
新隔离探针detail-current-boundaries、detail-final-callbacks-r2及detail-query-body均保留原始输出，
仅诊断原20K前缀的详情，不运行引用后缀、不冒充完整验收；产品1125输入/5产物未变。
首个detail-final-callbacks因编译后拒绝闭包名unavailable4而被严格seam守卫拒绝，
初始化未开始语义构建，不作为产品失败，原记录及分类保留；修正绑定后单独通过。

必须纠正中间口头归因：withRequestInputValidation包着run()，其约700ms独占时间
**不是全属最终核验循环**。直接回调计时确认最终membership约197–202ms，
配置四回调合计约4.5–6ms；Program final约403–481ms已包含在diskInputsCurrent，不能再相加。
最后一次body切分中，本地/导入详情Worker1628/2126ms（trace1插桩，不能直接称普通耗时），
queryBody未进一步覆盖的独占481/595ms；真实详情约30/59ms，loadedConfigurationIsCurrent仅约1.5/2.9ms。
源码显示queryBody还执行trace-only programFileStats的完整source/root遍历，
这是剩余body成本的具体待测候选，尚未直接计时，不能全部归因它或当作默认产品耗时。

正常trace0普通对照详情约995ms的事实仍成立；全成员与Program输入独立最终核验的成本尚未消除。
下一修复应优先处理原证明的重复消费/输入派生，保留实际未通知变化与末端拒绝，
不得再用记录器优化、trace-only优化或完整门禁通过代替正常路径实际收益。


### 最新无trace互斥分账：统计观察成本已直接定位

同一冻结候选，20,004项目源码，隔离目录；detail-trace-partition-{1,0}相邻串行各1个诊断会话，均通过原前缀精确断言。
本轮不含引用后缀、不改产品，不替代既有完整门禁或普通3轮测量。1125输入/5产物哈希未变。
开启trace时直接包裹实际programFileStats方法：本地/导入详情分别462.81/463.25ms；trace0两次均0调用。
这解决前一节queryBody大块未归因中的主要候选，但不把两会话端到端差全部称为日志开销，
也不将trace统计算作默认产品路径成本。

| 非重叠区间 | 本地列表ms/占比 | 本地详情ms/占比 |
| --- | ---: | ---: |
| 准备成员、workspace与Host | 225.80/9.80% | 320.64/25.01% |
| 编译器同步/查询及结果组装 | 1058.87/45.95% | 31.16/2.43% |
| 查询输入准入 | 313.47/13.60% | 201.58/15.72% |
| body后置源码/scope检查 | 21.53/0.93% | 22.41/1.75% |
| 独立最终输入核验 | 663.44/28.79% | 689.80/53.80% |
| 其他及Worker边界 | 21.26/0.92% | 16.52/1.29% |
| 合计 | 2304.37/100% | 1282.10/100% |

详情嵌套细项（不得再加到上表）：准备中完整成员current 282.91ms；
输入准入中Program current 135.03ms、两次纯scope归一化62.26ms；
最终union中Program final 477.44ms、成员final 206.55ms、
四个配置final合计5.54ms。readiness.getProgram仅0.044ms，
不是数百毫秒构建的证据；本探针未为详情逐次打解析计数标签，不能冒充新的逐job解析计数。
两类完整成员/Program current+final合计约86%（同一无trace详情样本）。
名为native-membership.current的探针包裹TS CompleteMembershipProof.current，
实作是Node同步lstat并使用Native枚举证据，不是Native进程RPC/SQLite写耗时。

这些是单次有插桩分账，不能硬套到另3轮普通中位995ms。
列表1059ms提供者区间包含同步/补全及组装，本轮没有继续细分compiler内部，不能全部叫符号查找。
当前引用普通中位4461ms尚无同候选trace0完整分账；此前catalog-stage旧候选数据不冒作当前占比。
原始动作/请求、实际载入哈希、资源及所有span/回调在detail-trace-partition-0/1子目录；
汇总detail-trace-partition-summary.json与completion-trace-off-partition-summary.json。


### 当前候选引用无trace分账（2026-11-29续记）

reference-current-partition独立协议诊断，37秒单会话原完整前缀及精确3条引用断言通过，
原5s等待未改变，未使用迟到观察。20004源码、同SDK/最终五产物；1125输入/5产物再核对未变。
单次引用端到端4774.54ms，不与3轮普通中位4461ms拼接：

| 非重叠阶段 | ms | 占比 |
| --- | ---: | ---: |
| 查询前输入证明及命名空间 | 1282.00 | 26.85% |
| Root引用执行（含验证Worker） | 1637.92 | 34.31% |
| 查询后输入证明及命名空间 | 1210.04 | 25.34% |
| 父线程与边界未进一步分账 | 644.57 | 13.50% |

前后两阶段2492.05ms（52.19%）内部互斥细项合计：Program输入current/final1024.18ms，
projectSourceNamespace自身552.97ms，成员current405.21ms、成员final390.73ms，
纯scope归一化54.51ms，余64.43ms。命名空间自身仍包含摘要/资格/构造，不能全称纯Map分配。

验证Worker417.62ms已包含于Root1637.92ms，不能另加。实际验证Program仅2个项目文件，
总55源含库、3个显式根；references提供者23.90ms（含其内部约10ms查询完整性证明）。
programFileStats方法两次分别245.02/0.72ms；重要边界：该方法包含service.getProgram()，
本轮尚未将getProgram与计数函数分开，因此不能把245ms全部称作统计开销、
也不能断言删统计可净省245ms。它在trace0验证Worker仍被调用；Root详情的trace1观察方法
约463ms同样包含getProgram，前一节“Program统计”应按整个观察方法理解，不等同已测纯统计CPU。
Root引用1638ms其余区间及父线程645ms仍缺更细阶段归因，不猜为纯启动/排队/传输。

主要确定成本是两侧全范围证明和命名空间，而非在2万个文件中逐个做引用语义搜索。
本轮只诊断，未实施产品修复、变更时限、重跑全量或改变既有性能失败记录。
原始证据reference-current-partition/与reference-current-partition-summary.json。


### 引用与补全复用边界核对（用户追问，2026-11-29）

completion-operation.ts的列表和普通详情已经进入withSynchronousInputPreparation，
与引用anchor/执行共用request-input-validation及原LS租约；不是补全漏了整个共享入口。
validateRequestInput按原owner/epoch/revision复用同阶段检查，requestFileIdentity共享有资格的同阶段观察。
完整成员proof和resident Program observation是不同owner；两者断言不同，当前框架不会自动等价合并。
query到final调用resetIdentityObservations，最终union独立执行；finally清请求观察，Program/原始加载事实/摘要另有生命周期。
ADR0048明确保留全成员元数据核验随N增长，历史“摘要复用”不等于所有核验已消除。

可明确指出的一处局部未收敛：引用namespace访问用captureNamespaceAdmission把纯inputsFor归一化3次减为1；
补全queryInputs内observePreparedInputs.prepare和随后admit仍各构造一次。本次详情两次合计62.26ms，
占1282ms样本约4.9%；即便去掉其中一次也不能宣称解决占86%的范围核验成本。
普通详情已有preResolved/namespace专用快路；原引用结果缓存也有覆盖/资格限制，不宜把它直接充作补全缓存。

必须补齐测量条件：上述20K规模/分段都沿用semantic-readiness-lsp夹具的selectedL03Policy，
其ARKTS_REFERENCES_RESIDENT_FAST_PATH=0；产品未配置该项默认1。测的是编辑后首次完整候选路径，
不是默认快路或结果缓存命中；trace0只说明关闭trace，不代表全部配置都是产品默认。
不能将4.46/4.77s泛化为所有默认引用体验，也不能反过来断言打开flag就会消失：
快路还受符号范围与覆盖资格约束，query-cache用途会按ADR0059避开不满足缓存receipt的通用resident返回。
当前全范围路线的重复消费仍须修，默认条件的同输入性能对照另属缺少的证据，不由静态配置推算。
