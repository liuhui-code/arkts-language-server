# 初始化准入与首次导航：实施与验证

状态：实现、定向/30K协议与最终Mac完整检查通过；首查1秒目标未达，真实UI/Windows/耐久仍未验收；2026-12-04。基线main `3996a13582c224a18e976a475a5df3d2b5bf4caf`，本地分支`codex/initialization-admission-and-first-navigation`。
用户授权路线1、2实现，并于12月4日授权提交、通过PR合回main；不引入新增量框架，不部署或重启日常会话。既有无关工作树文档保留。
ADR：[0066](../adr/0066-opportunistic-highlights-and-initial-influence.md)。证据根E=`.bench/initialization-navigation-20261203/`（跨日续用，时间以逐次日志为准）。

## 范围与假说

1. HL-COLD-001：冷高亮有显式恢复权且漏组准备；机会式准入应零派发、不给半开权，热态仍准确。
2. 同位置重叠高亮未合并；复用现有coalescer应保留独立响应/取消，减少实际Worker命令。
3. 首次导航等待已有共享任务；纯影响选集仍在首查生成。初始化前移应减少首查派生，不能宣称全部准备成本消失。

## 已执行RED/GREEN

- 父版本上述main。`node --test --test-concurrency=1 tests/semantic/auxiliary-preparation-admission.test.mjs`：
  `E/route1-red.log`，冷高亮实际返回两项而非null，RED；修复后`E/route1-green.log`一项通过。
- 重复高亮：`E/coalescing-red.log`实际5次派发、期望1次，RED；接入原coalescer后`E/route1-focused.log`4/4通过，包括初始化中响应先于受控准备终态、热结果、取消一个等待者。
- `tests/semantic/first-navigation-derivation.test.mjs`：`E/route2-red.log`确认初始化没有承担影响选集；修复后在`E/focused-1.log`通过。
- `E/focused-1.log`：34/34，零fail/skip/cancel/todo，约62.995s；包括新用例、既有committed-input、first-group、open-group配置变化/取消/失败/旧世代回归。不是最终全量结论。

所有行为回归使用真实子进程与Content-Length stdio。测试专用调度/有限同步控制不证明现场发生频率；探针计数与普通时延分开。Node20.19.5；构建检查中曾发现并修正新模块类型导入名称错误，不将失败前缀称通过。

## 实现边界

- `WorkerProjectPreparation`在高亮入口只借已有root/generation/configuration和稳定组驻留提示；不等待冷任务、不调用generation创建入口、不发起恢复。
- `SemanticWorkerHost.currentSupervisor`只读已有对象；`WorkerGroupPreparation.prepared`只检查驻留提示，不授予新鲜度或完整资格。
- `register-document-highlights.ts`承接独立注册责任、null结果和位置合并，减少原707行注册文件的迁移债；公开类型允许null。
- 初始化通过`ProjectOperationScopes.prepareInfluence`复用`ScopeDependencyGraph.roots`的既有派生缓存；不增加另一套版本或Program。
- 原30秒业务/1800秒prepare/180秒队列与恢复频率/三次恢复、默认无RSS预算保持不变。

## 后续必需验证

- 熔断/半开、真正同步不返回、旧版本结果隔离与配置后高亮拒绝。
- 输入变化后影响缓存正确失效和完整能力拒绝；适用最终完整check:fast。
- 同条件30K冻结基线/候选，普通与探针分列，记录初始化到可用、立即方法定义、热查、编辑与撤销；保护磁盘，不重开两小时测试。
- 真实Zed/Windows/UI与正式耐久未执行；现有日常安装与会话未动。

## 资源与原证据

本轮开始可用约2.8GiB，稍后约4.2GiB；没有删除缓存。30K只考虑复用既有隔离项目和缓存，保留原1GiB磁盘保护；不恢复Node2048MiB或4GiB停线。不能为性能证据放任OOM或磁盘耗尽。

历史S02事实路线仍暂停，本轮无新语义索引生产者。完整引用/重命名、SDK-partial与既有Linux扫描断言问题不会因高亮或首查优化自动关闭。

## 后续实施与失败证据（按候选分账）

- A：只前移影响选集的冻结候选，server=`05188b70dc8a3365336b7a09d54b4e459388e11bbe348a1b3b12ca2a7ce7436c`，Worker=`8a1b7af714f0d106b54d90ed0e1f42a5d436872e64a611bd5791c5bc3792cff4`。
  冻结main重新构建的server/Worker与既有main哈希完全相同（`c42e776…`/`9b2cb112…`）。
  普通串行基线/A分别`photos-baseline-1`、`photos-candidate-1`，均24/24定位精确、1个Worker、零unresponsive，全部Photos输入后验未变。
  初始化109357/107571ms；打开即查方法3788/4026ms；该单对照**未证明首查加速**，不以偶发延迟或跨轮差值宣称回归/收益。
- A独立探针`photos-candidate-probe-1`：24/24精确。完整prepareDocument约3007ms，graph.currentNodes1027ms、graph.roots5.6ms、Program/checker约822ms。
  全局影响选集不再在首查重新派生，但原图当前性热点仍存在；包含区间不得累加。探针不作为普通时延样本。
- `photos-handoff-probe-1/handoff.ndjson`记录真实首查：sameCatalog=true、sameAliases=true、sameOverlays=false、reset=false，原/当前contentRevision均0，changedCount=1且sameBytes=true；rolesSame=true、图不脏，currentInput有效但previousInput缺失。
  这把缺口定位到严格初始化事实向默认已提交输入的交接，不是文本或依赖真的变化。
- 早期100/404文件夹具通过并未证明该路径修复。Mac默认临时目录`/var`与物理`/private/var`使别名变化进入另一条图重建分支，避开了实际热点；`physical-root-red.log`改用同一物理路径后4/4 RED，均出现一次全范围stale-source扫描。
  新夹具提供显式physicalTemp，保留别名适配器原行为，不改变全局TMPDIR或产品路径策略。
- 一个只凭同字节直接交接的早期实验在未取得有效RED时即被撤回；没有保留绕过初始化联合终检的实现。`authority-handoff-green.log`属于该中间实验的通过记录，**不充当最终候选证明**。
- B：增加实际初始化图联合终检/domain交接，`qualified-handoff-green.log`21/21、`qualification-fences.log`6/6，明确覆盖实际变化字节与strict-disk不取得快捷资格。
  `photos-candidate-b-1`24/24功能正确、零输入改动，但初始化与针对回归/构建有重叠，作为开发运行保留，不能计入正式串行性能对照；其约6324ms首查没有被剔除或改称通过性能验收。
- 额外入口：`inlay-admission-red.log`7项中1项RED，冷inlay实际进入Worker并返回hint；将其与高亮统一为机会式策略，保留显式导航/补全的准备归属。
- Host重复表示：`host-membership-red.log`公开首查仍规范化96个无关成员，期望复用初始化表示为0。共享不可变成员Set、移除时写时复制后，最终针对组`functional-final-focused.log`48/48，零fail/skip/cancel/todo，约86.346s。
  原707行注册文件降为693行；原2803行语言服务文件降为2782行，提取高亮注册和compiler membership admission两项责任。两者仍是超过500行的迁移债，未宣称已完全拆分。
- C：加入Host表示复用及inlay策略的冻结候选，`photos-candidate-c-1`正式串行普通运行24/24精确，Photos输入全部未变；初始化94761ms，打开即方法1918ms，重复467ms，编辑后1312/186ms，撤销后955/325ms。一个Worker、零unresponsive；仍未达到打开即方法1秒，不以这一组样本宣称统计稳定收益。
- SDK事实：`sdk-snapshot-red.log`公开冷组依然打开已在初始化加载的SDK声明一次（期望0）；增加实际描述符/路径守卫的弱快照事实后，`sdk-snapshot-green.log`32/32。随后收紧新提供事实的适用域，保留strict/verifier原行为；最终`pnpm check`、`pnpm build`及`sdk-lifetime-and-strict.log`40/40通过，零skip/cancel/todo，约90.740s。覆盖保留源证据、SDK缓存、未通知依赖/SDK声明/metadata、依赖生命周期；不借用收紧前的32项称最终通过。
- D：加入上述SDK字节事实，server=`ab2d68faaf3e9a5e1ca083aa6b3376061971a4f6fb9080270dd4acf8cf34f22b`，Worker=`649a12a3290f539d147b4b02768a5ac8de7d2df65be864331e62f827f4e594b5`。`photos-candidate-d-1`**FAIL_PRESERVE：磁盘保护终止**，不能称完整通过。初始化85980ms；完成的版本1八次定义全部精确，首方法2637ms、重复690ms。版本2首请求未完成，无该阶段时延结论。
  `resources.ndjson`：16:56:18.508Z可用3057328128字节，下一秒1982685184，再下一秒905007104，触发原1GiB磁盘保护，由测试驱动SIGTERM；不是业务30秒、Worker崩溃或OOM结论。相同窗口Node RSS约1.65–1.76GiB（含线程一次），Native约22MiB。停测后空间回到约4.8GiB；只读系统查询显示swap已用30776.75MiB，尚未证明瞬时空间增长归属，不能推定为本次索引写入。当前隔离索引约1.7GiB，本轮证据目录约334MiB；未删除真实/历史缓存。
  因此后续阶段探针明确只覆盖版本1打开/首次/重复查询，保留原编辑阶段保护失败，不把缩小后的诊断覆盖冒充24步普通完整验收。

以上计时是本机当轮结果，不混用历史约2.46秒、当前普通样本和探针样本。系统曾记录约34GiB已用swap，保留资源轨迹；未据此推定某个产品阶段的具体耗时归因。

## D的独立阶段验证及最终父端边界修复

`photos-candidate-d-probe`：版本1共8/8定位精确，初始化92155ms，首方法1993ms、重复404ms；一Worker、无恢复，30060个输入清单后验未变，无保护触发。仅协议驱动，不是UI；该独立探针不混入普通时延样本，也没有覆盖编辑/撤销。

首次`prepareDocument`1732ms（与父端join重叠），随后真正`define`215ms；相对1993ms端到端，约86.9%在组准备、10.8%在业务，余约2.3%为边界间隔。组内**互不重复相加**的主要区间：context634ms/36.6%、Program/checker同步978ms/56.4%、最终owners58ms/3.4%，剩余约62ms/3.6%为其他区间。context内含documents.prepare350ms、scopes.project124ms（再内含ensure45ms）、engine.prepare132ms；Program873ms包含87次项目parse共73ms，checker104ms包含482次bind约100ms。这些包含区间不能再叠加到顶层占比。

- 图已借用初始化原domain与当前同一收据：`graph.update`0.14ms，`graph.currentNodes`两次合计0.039ms，无collectStaleSources、无重新独立全局派生。A探针1027ms的全图当前性热点在该路径消失；这不是对所有编辑/未知输入承诺O(1)。
- Program仍482文件：项目87、SDK282、其他113，根3；建1次，真正definition复用相同Program id=1。SDK AST不重新解析，项目87文件仍在冷组首次解析。
- prepareDocument仍realpath7220次/698路径、lstat11297次/1680路径、stat7014次/1573路径、open342次/318路径（项目110、SDK229、其他3）。A探针opens509、SDK283；快照复用减少部分重复读取，**没有解决所有Host/module-resolution/路径证明成本**，realpath调用总数也未下降，不能声称路径热点已闭环。
- 实际definition本体`getDefinitionAtPosition`24.56ms，context108ms，最终owners46ms；仍有1483次realpath、1918次lstat、86次项目文件打开，属于后续可继续核实的热点。初始化仍约92秒，未宣称消除。

最终扩大兼容回归`auxiliary-existing-contracts.log`47项中45通过、2失败。原冷高亮立即期待完整结果的旧断言需要按新机会式合同分离冷/热口径；但进一步`highlight-depth-prepared.log`与`highlight-depth-navigation-warm.log`证明：**已完成初始化且已真实定义的普通目录，SDK-partial、无稳定组，热高亮也永久null**，这是候选的实际准入缺口，不以改标签忽略。

最终修复借用原项目准备凭据的`rootWarmed`驻留提示：六类显式查询成功、仍为原凭据/世代、当前版本且确实无组才记录；配置、根结构与Worker换代撤销，旧成功不能覆盖替换凭据。公开UTF-16/读写kind精确oracle不变，并额外核对真实定义目标；独立消费者测试明确先做真实定义再检查热高亮，不放宽结果断言。`pnpm check`、`pnpm build`及`auxiliary-flat-root-green.log`25/25通过，零skip/cancel/todo，39.005s。此前最终SDK候选`final-functional.log`48/48、94.391s，明确是在rootWarmed边界修复前，不充当修复后的全量。

该最后一项只改变父端，最终server=`860e5d14e1beb2f00523c2cdab6014e217ada128cf3b2037ed5d56cfb48ad302`，Worker仍为D的`649a12a3…`。D的30K数据属于D身份，不冒称最后父端版本已完整30K验收。

## 完整检查与复现

首轮`pnpm check:fast`：`full-final.log`完成203条通过、当时无失败，随后因观察到磁盘357/756MiB而保护终止；exit143，**不是全量通过**。实际发出终止时空间已反弹至1877766144字节，`full-final-protection.json`保留采样与终止事实，不伪称两者同一瞬时。1426输入在该轮无漂移。只停止本轮已核实PID58806的进程树，未停止日常进程。

最终父端修复后的独立完整检查`full-final2.log`从17:37:45UTC开始，冻结1426输入、每秒监测原1GiB磁盘保护。发现实际失败：测试标题增加prepared前缀后，`tests/lsp-feature-matrix.test.mjs`的精确测试名称绑定不再匹配；约500条已通过时停止自己的检查进程组，保留RED。恢复原稳定标题（精确结果oracle和显式预热先决条件保留），`feature-matrix-green.log`3/3通过，零skip/cancel/todo。

随后`run-guarded-check.mjs full-final3`于17:43:35.620UTC重新执行，暴露4项旧辅助合同断言：过期高亮期待`[]`，三个冷inlay用例立即期待完整数组。保留该RED后停止自己的检查组，按ADR0066同步：可靠性矩阵严格期待null；inlay先发送真实公开definition并核对精确声明，再保留原参数名、UTF-16结束边界和最新overlay的全部精确断言。不是用null/空数组允许任意结果。原517行可靠性测试提取32行请求矩阵后降至487行，transcript保持494行，功能矩阵精确标题不变。

`auxiliary-transcript-green.log`23/23、零skip/cancel/todo，18.741s。最终`run-guarded-check.mjs full-final4`于17:51:17.652UTC启动，源码/测试/脚本等1427输入独立冻结，原1GiB保护保留，结果完成后更新。不沿用历史main3052全绿，也不使用用户仅针对两项旧Linux扫描断言的授权豁免新失败。各中止与失败日志均保留。

full-final4进入Mac外部资源采样时，`macos-workflow-module-visits-cli`和`ohos-typescript-spike`实际报`spawn EPERM`；prepared RSS/ready观测也失败。该轮在未改变1427输入的条件下停止；**尚不能仅凭相似错误认定所有下游失败同源**。full-final5在获准的外部资源采样权限下重跑同一完整命令（保留原磁盘保护），不改产品、驱动断言或系统/UI权限，以对照验证环境原因并继续暴露实际回归。结果另记。

full-final5的同条件对照已逐项通过full-final4受影响的全部10项用例，见`sampling-permission-control.json`；两轮执行输入清单相同，期间没有产品改动。这支持本轮这些观测失败来自受限采样环境的判定；最终全量结果仍以full-final5终态为准。新快照复用仅适用于可靠文件身份，弱/不可用身份保留实际读取；未宣称Windows实机已有同等收益。

在不改变full-final5冻结输入的独立`.bench`公开协议复现中，又确认HL-COLD-001的打开准入间隙：先准备Main所在组，再打开同组Unused0；受控暂停父端automatic.join，使其尚未进入实际tasks。此时高亮凭旧completed generation进入Worker并返回两项，违反未准备null的目标。`pending-group-admission-red.log`1/1 RED，1636ms；完全真实stdio请求，暂停仅固定时序，不改变结果/期限。需要复用原scheduled/automatic状态堵住该间隙；它与SDK字节/图复用是独立的准入缺口。该额外RED不能因原冻结候选全量暂时无失败而被忽略。最终源修复及重验另记，原冻结输入不在检查中途修改。

full-final5最终19:28:56.996UTC结束：3064/3065 PASS、1 FAIL、0skip/cancel/todo，89.034分钟，1427已记录输入无漂移。唯一失败是测试注册清单总数仍期待410，新增两文件后实际412；不是前述采样失败，也不能写作全绿。随后同步精确总数412、protocol文件数17及两个新文件归属断言，不改发现/校验规则。

F补修`WorkerGroupPreparation.prepared`：除tasks外，还检查**同root**的scheduled/automatic原状态；不新增管理器、不影响其他root、body编辑不新建准备任务。公开新增回归进入原auxiliary测试文件；`pending-group-admission-green.log`34项功能用例全通过，包括新增间隙、首次失败换代、取消与打开组恢复。该日志37/38是另一个protocol计数旧断言未同步；修正为17后`layer-registration-green.log`4/4通过，不将37/38改写成38/38。`pnpm check`与`pnpm build`通过。F server=`80fc1530818b3e47085c64fe12bc0cb10a11ecfe441054c0ca59993ce224f6ab`，Worker仍`649a12a3…`；最终全部产物身份在`final-candidate-identity.json`，E身份保留为`candidate-e-identity.json`。

F真实30K协议验证先覆盖原初始化兴趣场景：`photos-availability.mjs`等待Native catalog ready，但必须确认项目语义准备尚未终结，随后真实didOpen目标文件并并发10个高亮；只读隔离副本，最后执行定义校验及全输入后验。它与打开即查普通计时分开，不能把已在初始化期间打开的文件当作纯冷didOpen样本。完整结果及F最终检查另记；未修改用户安装或现有会话。

## F最终30K结果与当前验收边界

`photos-final-availability` PASS_PUBLIC_LSP_ONLY：根语义准备89296ms；原生catalog已ready、语义prepare尚未终结时打开同一目标，10/10高亮在12.30–16.61ms返回null，零高亮Worker派发，先于语义准备终态。随后8/8定义精确，一Worker、零恢复/失败，30060输入后验未变。打开至首个方法答案74719ms包含余下初始化；根prepare完成后的首方法RPC2655ms，不能误写为打开即答案2655ms或UI点击通过。初始化中没有触发普通30秒高亮执行计时。

`photos-final-ordinary-1/2/3`三次独立会话串行执行、各24/24精确，共72/72；均一Worker、零恢复/失败、输入后验未变、无保护触发。冷server/Worker、保留隔离Native索引；OS cache未清空/不受控。每轮在语义准备结束后才didOpen并立即先查方法，不先用局部变量预热。SDK仍API24/项目API20，partial且不授予全局READY。

| 场景 | 三轮原始ms | 中位ms | 最大ms |
|---|---|---:|---:|
| 启动至项目语义准备终态 | 88405 / 85912 / 87029 | 87029 | 88405 |
| 打开即方法首查RPC | 2207 / 1613 / 1700 | 1700 | 2207 |
| 同版本方法重复RPC | 431 / 389 / 403 | 403 | 431 |
| 编辑后首次方法RPC | 1148 / 1319 / 1268 | 1268 | 1319 |
| 编辑后重复方法RPC | 223 / 172 / 175 | 175 | 223 |
| 撤销后首次方法RPC | 1039 / 847 / 842 | 847 | 1039 |
| 撤销后重复方法RPC | 178 / 322 / 384 | 322 | 384 |

原始单次基线首方法3788ms，未补齐其三轮同条件分布，不以单次基线对三轮中位数给统计收益保证。D独立探针的图当前性0.039ms说明对应重复全图证明已移除；F普通运行没有插入阶段探针，不能把D的毫秒占比直接改称F三轮的组成。F的1秒首查目标仍OPEN；编辑首查也仍超过1秒，不能以重复查询的403/175ms替代。

采样Node进程RSS峰值分别1876.21/2202.81/2201.24MiB，已包含其Worker线程一次；Native独立峰值135.96/140.00/139.20MiB。不是将各自不同时刻峰值相加的进程树峰值，也不把Worker heap再加到Node RSS。采样1秒间隔，是已观察峰值而非真实连续峰值保证；原始资源与Worker heap记录分别在resources.ndjson、worker-metrics.ndjson，汇总`final-photos-summary.json`。超过2GiB未停测，未修改产品预算/V8/期限；磁盘原1GiB保护保留，历史D保护失败未排除。

最后整理fixture可读性并把热高亮断言加强为完整两处range后，`final-admission-green.log`12/12、零skip/cancel/todo，19.740s。最终完整检查是`full-final6`，与F相同产品源码、加入正式间隙回归和修正注册清单，获准资源采样下执行；冻结清单同时检查已有输入变化与新增输入。该轮于19:53:19.699UTC开始，20:09:04.658UTC可用空间降至1016672256字节（约970MiB），触发原1GiB磁盘保护；20:09:04.733UTC以SIGTERM结束。905条spec通过、截至中断未观察到测试失败，1428个输入无变化/无新增；这不是完整全绿。只终止本轮检查进程组60016，后验无残留进程/日志句柄。完整终态见`full-final6-execution.json`；F产物及编译器哈希复核全部一致，见`final-artifact-recheck.json`。本轮不部署、不提交/push/合并，UI/Windows/正式耐久及已有完整引用/重命名缺口不因上述协议通过关闭。

可复现（Node20.19.5在PATH；输出目录必须不存在）：

```sh
pnpm check
pnpm build
node --test --test-concurrency=1 tests/semantic/auxiliary-preparation-admission.test.mjs tests/semantic/first-navigation-derivation.test.mjs tests/semantic/document-highlight-depth.test.mjs tests/semantic/independent-semantic-reads.test.mjs
pnpm check:fast
PHOTOS_DIST=.bench/initialization-navigation-20261203/candidate-f-dist PHOTOS_MODE=immediate PHOTOS_OUTPUT=.bench/initialization-navigation-20261203/new-ordinary node .bench/initialization-navigation-20261203/photos.mjs
```

完整24步版本不要设置`PHOTOS_FIRST_ONLY`；探针额外设置`PHOTOS_PROBE=1 PHOTOS_PROBE_PATH=.bench/initialization-navigation-20261203/combined-probe.cjs`，必须单独会话、独立输出、与普通运行串行。上述F目录是最终冻结产物；复测工作树时应先构建并使用`PHOTOS_DIST=dist`、记录新哈希，不把历史D改称最新。不要在余量不稳定时无限重试30K；原始保护失败必须计入报告。

目前未关闭：打开即方法<1秒、自然预热时延分布、真实Zed/Windows点击、正式耐久、SDK完整性及完整全局引用/重命名。F三轮30K协议验证已实际完成，与上述未覆盖项分开。未修改任何期限/内存/规模阈值，无日常安装/重启、无提交/合并/部署。

磁盘阻塞后的只读清理预览：`.bench/index-versioned-maintenance-20261104/scale-acceptance-33/scale-index`含64个独立测试缓存根、约4.8GiB，`cache-use.json`关联该轮生成fixtures；只读lsof未发现打开句柄。它不同于当前使用的final-acceptance-36/index约1.7GiB，未删除任何一者。未凭年龄或源路径缺失自动认定可删除；已请求用户授权仅清理前者以继续全量检查，原源码夹具/日志/结果/报告保留。尚未获授权前不执行删除、不在余量不稳时无限重跑。

## 最新授权、清理及合入准备（2026-12-04）

用户明确授权「授权删除，然后回合main。测试跳过linux cli」，覆盖先前本轮不提交/合入限制。
仅删除先前列明的`scale-acceptance-33/scale-index`，删除前再次核对lsof无打开句柄、实际路径和无符号链接；
保存1096文件清单、64工作区元数据与授权记录。实际已分配5105778688字节（约4.76GiB），
可用空间由1887453184升至6993752064字节。原夹具/日志/报告、当前final-acceptance-36/index及日常缓存均保留。
证据`E/authorized-cache-cleanup.json`与`E/historical-cache-readonly-preview.json`；不将已删除数据库说成仍可直接查询的证据。

远端main只读核对仍为3996a13，与父版本一致；无需合并产品冲突。main无required status check，仍采用正常分支与PR流程，不强推。
Linux CLI门禁按用户授权豁免，不修改测试断言、工作流或状态结果，也不把豁免项写成通过；GitHub若自动执行，保留其实际状态。
Mac本地完整`pnpm check:fast`重新执行为`full-final7`，00:22:06.788UTC开始，1428输入冻结、原1GiB磁盘保护不变；实际最终终态见下节。
本次不部署或重启用户Zed，真实UI/Windows/正式耐久及首方法1秒目标仍未闭合。

## 最终Mac完整门禁（合入候选）

`full-final7`于2026-12-04T00:22:06.788Z开始、01:51:17.053Z结束，`pnpm check:fast` exit0。
Node报告**3066/3066通过、1 suite、0fail/skip/cancel/todo**，测试5337987.678ms（88.97分钟），整条命令约89.17分钟。
不使用spec行数冒充测试总数。1428冻结输入无变化/无新增；终态后再次逐文件核对无漂移，8项产物/编译器哈希全部匹配F。
证据`E/full-final7.log`、`E/full-final7-execution.json`、`E/full-final7-summary.json`及输入清单。
本次没有修改原磁盘保护，未触发保护；full-final5的真实失败和full-final6的保护中断仍保留，不回写成通过。
与full-final5相比只有group准入源码、其回归、manifest数量断言和新受控夹具的差异，见`full7-vs-full5-input-delta.json`。

用户授权的Linux CLI豁免独立记录，不计为绿色检查；没有改测试断言或工作流来实现豁免。
按正常PR合入当前候选，不部署/重启日常Zed。首次方法1秒目标、初始化约87秒、真实UI/Windows、正式耐久、SDK完整性及完整全局引用/重命名仍开放。
无关`CONTEXT.md`与index-first架构自审文档不纳入；原始.bench证据留本地。
