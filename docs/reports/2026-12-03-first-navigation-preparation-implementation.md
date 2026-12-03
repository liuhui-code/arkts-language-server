# 首次方法跳转：P1/P2实施与验证

日期2026-12-03。父提交`47cad0881969f447ebca3c0ae58f93e9d1fa630f`，分支
`fix/cold-worker-preparation-owner`，叠加本地0062/0063/0064候选及本轮修改，**不是已部署main产物**。
证据根目录：`.bench/first-navigation-preparation-20261203/`（以下记E）。
原工作区差异保存在`E/preexisting.patch`、`preexisting-status.txt`、`before.json`，未回滚其他工作。
本轮不提交、push、合并或部署到日常Zed。

最终候选B：`pnpm check:fast` **3052/3052通过，零失败/跳过/取消**；08:42:02–10:00:46 UTC，exit0。
1165源码/测试/脚本/配置输入及全部CJS前后零漂移；Photos到完整检查全程同输入，五个实际运行产物一致，
见`E/final-result.json`、`E/final-pipeline-b.json`及`E/full-final7/`。候选A的3051全绿单独归档，
随后公开生产路由RED确认文件级false被扩散到模块、有效兄弟漏prepare；B仅缓存成功回执并重新完整验证。
普通协议24/24精确；冷打开到首次方法2723ms、编辑方法1538ms。
真实Zed点击及1秒完整目标尚未验收，不把协议快测称UI或耐久通过。

## 决定与实现

依据[固定行业源码调研](2026-12-03-first-definition-industry-review.md)，新增
[ADR0065](../adr/0065-first-group-derivation-and-demand-preparation.md)，状态Proposed，用户已授权实施，
没有伪造Accepted或审阅记录。0019决定4、0029、0062、0064及ADR索引交叉引用已经更新。
0062明确将新增的**实际组准备**归入既有准备执行预算；普通业务方法没有改成prepare。
0019决定4原本要求初始化准备所有已确定组Program；SDK-partial实际未兑现，不能只解释为已满足历史决定。
本轮在原决定旁明确标注Proposed修订：**SDK-partial**改为SDK/全组纯派生初始化＋真实打开组按需准备，保留原历史，
不再承诺此场景初始化后每组已热。完整SDK的原`prepareInitialSemanticContexts`→`groups.prepareInitial`保持，
没有在本轮删除，也不把局部例外泛称所有初始化都只建元数据。这是明确取舍，不是假称旧统一保证已落实。

### P1：复用原owner的派生数据

- `scope-path-metadata.ts`：不可变绝对路径数组派生规范化ID一次；选集继承这些ID、原拼写、顺序、
  重复与别名规则，WeakMap跟随原数组生命周期。可变/相对路径不借此获得旧cwd或物理资格。
- `semantic-groups.ts`：初始化已有成员分类生成组根，同时建立可复用元数据，首次选择不再重新逐成员规范化。
- `scope-dependency-graph.ts`：边在原节点建立时就采用一致的路径身份；根选择复用已知节点ID、
  组元数据和原有按图版本缓存的影响结果。
- `scope-independent-globals.ts`：已知图节点直接使用自己的规范化键；保留未知边界和合并声明的完整保守路线。

没有删除路径/符号链接、实际源读取、binding、成员或最终证明。没有缓存`valid=true`，也没有让同步
输入上下文跨await。全局影响/范围结果的生命周期仍属于原图owner；当前首次图/绑定证明还有成本，未宣称全部消除。

### P2：打开需求拥有准备，前台共享

- `worker-group-preparation.ts`由原`WorkerProjectPreparation`拥有。根/模块路由提示、输入身份、配置与
  Worker世代控制任务共享；真实Program、Host、Registry与lease仍由原coordinator管理。
- 只保留每root最近打开兴趣，自动任务含等待阶段每root一个，后继合并；没有为每个标签排一长串Program。
  父端模块键是合并提示，实际组范围和资格由Worker原交互准备决定。
- 内部`prepareDocument`只接受空args及当前打开文档版本，禁止disk-source，回执严格为boolean。
  true只表示实际稳定组Program/checker与最终围栏通过；false表示不适用且未预热，不是根READY。
  真实`prepareOpenGroup`调用原交互组准备和`measureCompilerReadiness`，没有伪造definition/hover请求。
- 该操作使用原1800秒准备执行预算，posted队列仍180秒。普通业务30秒、全局120秒、只读readiness180秒、
  mutation10秒、取消grace1秒、恢复窗口180秒及累计3次未改。新操作被明确列入低于前台的interactive队列类别，
  不以后台来源抢半开，仍受原公平性和mutation屏障约束。
- 前台可以加入同一任务；单个或全部查询等待者取消，不撤销真实打开兴趣。输入替换/配置/关闭会撤销旧任务；
  失败不记成功，显式需求可重试；世代不匹配的完成不能提交。
- 已成功建立过的同世代owner只是**非权威的常驻提示**。普通编辑走原增量查询和最终核验，不为每次编辑
  强制再做prepare；旧输入成功记录不能发布新结果、不能跳过任何核验。配置重置清空提示，Worker更换不能复用。
- SDK-partial局部能力与全局READY分开。组完成不给根完整引用/重命名资格。

拒绝复用根readiness响应当组回执：读根报告本身会走strict-disk根准备，额外扫描；重用旧READY又会
错误颁发新输入资格。因此采用独立内部操作，保留现有共享owner和监督器，没有新增第二套恢复器。

## 公开RED/GREEN与回归

所有LSP行为都经真实子进程及Content-Length stdio。

| 证据 | 真实结果 |
|---|---|
| `p1-red.log` | 首次精确定义成功，但96个无关成员在roots中再规范化384次，成本断言失败 |
| `p1-green.log`、`p1-related.log` | 同范围0次，56/56通过；ready/partial、snapshot/strict、别名/可变路径及原依赖回归 |
| `p2-red.log` | 真实didOpen后没有组准备，公开行为断言失败 |
| `p2-green.log` | didOpen独立完成实际组准备，随后定义精确、根仍partial |
| `p2-related4.log` | 66/66通过，零fail/skip/cancel；协议、严格原始args、路径、manifest及SDK/取消/换代/配置/兄弟文件共享 |
| `p2-incremental-red.log` | 编辑后的局部查询被强制再prepare，计数2而非1；仅选中此用例的10个过滤skip不算全量结果 |
| `p2-related5.log` | 修正后29/29通过，零fail/skip/cancel；新增增量局部回归及原冷准备、恢复与独立截止 |
| `full-final/` | 04:22:07–04:29:08 UTC，发现资源隔离回归后主动中止，exit -15；1162输入/所有CJS未变，原失败与中止原因保留，并非完整通过 |
| `resource-witness-red.log`→`resource-witness-green.log` | 配置证明污染的独立RED 5/6→含相关组回归21/21 GREEN；不改Native任务数断言 |
| `p2-watched-config-red.log`、`p2-late-generation-red.log` | 分别确认监听配置未撤销准备、旧世代在途continuation被加入；新实现公开GREEN |
| `p2-no-program-red2.log`→`p2-no-program-green.log` | 实际getProgram空返回却发1次组完成→不得发完成且可重试、根仍partial；名称过滤skip不算全量 |
| `p2-related7.log`、`p2-related8.log` | 89/89与76/76通过（重叠范围，不相加），零fail/skip/cancel |
| `full-final2/` | 04:50:49–05:12:01 UTC，引用owner回归确认后主动中止，exit -15；1162输入/4个主CJS不变，未完整通过 |
| `observer-root-scope-red`→`observer-root-scope-green` | 原CLI观测断言必须无额外验证Worker；修复后重复引用917→47ms、缓存15ms，无验证Worker，精确结果及原缓存断言保留；过滤skip不算全量 |
| `p2-source-owner-red`、`p2-no-root-fallback-red` | 分别证实父端错误路由与实际selector失去组；Worker须独立拒绝源目录外预热、禁止回退根Program，失败可同版本重试 |
| `p2-related11.log` | 最终相关69/69通过，零fail/skip/cancel；包含17个公开打开组场景及4个P1成本场景、协议/资源矩阵 |
| `full-final3/` | 05:45:41–05:50:52 UTC的1163输入完整检查，因测试职责提取中止，无已确认失败，不是完整通过 |
| `method-vocabulary-characterization.log`、`method-vocabulary-green2.log` | 原封闭方法词表回归先通过，再提取到独立测试；46/46通过、零skip。原974行测试减少，词表独立归unit-contract；总测试入口410（只移动用例） |
| `full-final3/interruption.json`、`full-final4/` | 前轮为测试职责提取中止；后轮05:51:44–06:18:36 UTC在旧冷准备夹具前置等待失败后中止。冻结1164输入/产物零漂移，非完整通过 |
| `unconfigured-cold-red.log`→`unconfigured-cold-green.log` | 无稳定组夹具错等group complete，真实日志明确inapplicable；修正为显式负路由且零投机构建后，原根准备失败/同Worker重试/次数断言通过。名称过滤7skip不算完整回归 |
| `p2-navigation-wide.log` | 204项中199通过/5失败、零skip；5条记录归于跨ID域比较、冷成本已移到组准备及取消注入被提前准备消费/观测到旁路取消，不能称全绿 |
| `derived-source-red-diagnostic.log`、`reopen-role-red-diagnostic.log` | 独立完整轨迹：prepareDocument仍有384 final scans/192 raw leaves/96 Native leaves，后续各定义192/96/96；重开真实准备的角色lookups为owned1/unowned400，后续查询0，不是跳过生命周期更新 |
| `p2-proof-lifecycle-green.log`、`role-cancel-target-green.log` | 前者27/28，剩余观测器错读其他任务的取消；收窄到显式客户端取消调用的获胜状态后独立1通过（过滤21skip不作全量） |
| `p2-navigation-wide-green.log` | 同一完整扩大范围204/204通过，零fail/skip/cancel；包括原冷准备、纯派生、严格终核验、角色取消/重开、补全详情、重命名/调用关系及17个打开组用例 |
| `full-final5/` | 06:32:58–07:01:20 UTC，在SDK故障证据JSON部分写入竞态确认后中止，exit -15；产物未变。终止后修夹具的3个测试输入变化被原after快照如实记录，不是完整通过 |
| `sdk-witness-publication-red2.log`→`sdk-witness-publication-green.log` | 受控暂停实际写入，RED证明已创建标记暴露不完整JSON；同目录临时文件完成后rename发布，完整25/25通过，零fail/skip/cancel；原SDK失效、构造失败及配置恢复断言保留 |
| `full-final6/` | 候选A：07:02:38–08:23:02 UTC，3051/3051通过，零fail/skip/cancel，exit0；1165输入和全部CJS零漂移，5产物与Photos一致；candidate-a-final-result.json独立后验 |
| `negative-group-real-routing-red.log`→`negative-group-scope-green.log` | 原生产module路由、首有效准备受控取消后，非源根文件false被扩散到模块，有效兄弟漏prepare（计数1而非2）；只缓存成功回执修正，18/18打开组GREEN |
| `p2-final-related.log` | 候选B扩大230/230通过，零fail/skip/cancel，包含原204范围＋SDK证据25＋新负回执范围反例 |
| `final-pipeline-b.json`、`full-final7/` | 候选B：同Photos/SDK普通公开LSP24/24及新完整门禁3052/3052串行通过；1165输入、全部CJS零漂移、5运行产物一致；不冒用A的3051结论 |

P2覆盖同root并发、单等待者/全查询等待者取消、输入替换、SDK配置替换、真实Worker退出换代、
异常后显式重试、关闭回收、同组兄弟输入共享。虚拟父时钟证明prepareDocument经过30秒不退役，
到1800秒仍按execution-deadline退役；原30秒业务、180秒只读/队列及恢复窗口/3次预算回归通过。
受控异常/退出/同步gate不是用户现场卡死复现，未据此宣称所有平台故障已解决。

早期候选失败均保留：`p2-related.log`、`p2-related2.log`、`p2-related3.log`。
包括严格空args解码遗漏、封闭RPC词表断言未更新，以及原根级故障被新增真实打开准备先消费。
分别修正解码、明确词表及先完成打开需求再向后续root输入注入故障；未放宽预期错误或精确结果。

## 相同Photos/SDK的实测口径

隔离项目：`E/../index-versioned-maintenance-20261104/final-acceptance-36/harness/project`，
原文件未写入。目标`product/phone/src/main/ets/picker/PickerUIExtensionAbility__copy_003.ets`，
`this.parseWant(...)`零基48:37，声明68:10–68:19；编辑增加一行后相应移动，撤销恢复。
源SHA256=`abde5c958e758df9ae1e8aa248c3353b8517c5eb8ff55bb4f26144aa2d0ab22d`。
SDK=`/Applications/DevEco-Studio.app/Contents/sdk/default/openharmony`，API24/6.1.1.125，项目API20。
SDK package SHA256=`6bc758dcc0d60ecc7e8fc0bc1b6e3ab57a14fdff8e87ad544dd2b72807b79d94`。
编译器ohos-typescript4.9.5-r10，SHA256=`af9e3c4689e3250de1d869b219abb76081c6ea1d3df81bd6b8f6a74c3174b6bc`。
Node20.19.5；默认snapshot，无默认RSS预算，未改V8、内存/产品截止。
每轮Node进程/语义状态冷启；磁盘页缓存不宣称全冷。

每版本固定顺序：局部extensionWindow两次→方法parseWant两次→参数want两次→TAG两次；
原文v1→插入`void extensionWindow;`的v2→原文v3，共24次。没有通过更换符号/请求顺序规避冷成本。
原方法是会话第3笔查询；首次局部查询不是方法查询。普通组件计时在`sync`后开始，LSP计时从客户端发请求到响应。

### 可比组件：P1前后

| 单轮普通组件 | 初始化/准备ms | 首方法ms | 重复方法ms | 编辑首方法ms | 撤销首方法ms |
|---|---:|---:|---:|---:|---:|
| P1前 `first-method-cost-20261203/ordinary01` | 102541 | 2266.72 | 158.77 | 741.71 | 721.81 |
| P1 `photos-p1` | 89609 | 1819.62 | 159.86 | 732.91 | 706.30 |

两轮各24/24精确。这是单轮配对，不是多轮中位/最大，不把初始化差值全部归于P1。
P1首次方法时自打开累计约1864ms；首个局部答案约36ms。组件不含父线程、Worker、Native、Zed。

### 真实公开LSP：P2成本转移及修正

复用同一隔离Native缓存，不删库、不用日常缓存。Native catalog30000总源，语义生产成员29995（5个测试源排除）；
不能将两者混成“都进入Program”。组件实际方法Program482文件：87项目、282 SDK、113其他；公开LSP本轮未插桩逐Program计数。
完整运行产物SHA在各`result.json`，原始消息`wire.ndjson`、服务日志`logs/server.log`。
公开LSP保留内置queue trace、Worker指标及1Hz进程采样，没有inspector/CPU剖析或编译器monkey patch；
这部分采集开销未单独测量，不把它与组件/插桩分段直接相减归因。

| 普通LSP单会话 | 启动至项目准备ms | 打开至首个局部答案ms | 首方法ms | 重复方法ms | 编辑首局部ms | 编辑首方法ms | 撤销首方法ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| `photos-public-p2`（保留的回归候选） | 79632.70 | 2392.74 | 201.99 | 377.55 | 1485.27 | 167.99 | 455.36 |
| `photos-public-p2-final`（增量修正候选） | 95880.10 | 2026.79 | 191.64 | 359.81 | 17.76 | 1392.76 | 826.28 |
| `photos-public-p2-final2`（中间owner修正候选） | 70654.45 | 2112.76 | 186.96 | 340.26 | 13.38 | 1470.56 | 767.08 |
| `photos-public-p2-final3`（稳定组准入候选） | 86692.37 | 2651.22 | 181.69 | 364.66 | 18.30 | 1419.50 | 799.28 |
| `photos-public-p2-final4`（候选A：禁止根回退，负回执缺口尚在） | 73908.33 | 2036.42 | 191.99 | 364.48 | 26.29 | 1262.39 | 800.94 |
| `photos-public-p2-final5`（候选B：仅成功回执缓存） | 86479.53 | 2529.73 | 182.84 | 330.96 | 15.00 | 1538.19 | 771.94 |

各24/24精确、1Worker、无退役/恢复、正常shutdown，原项目与SDK字节不变。
前轮每次编辑额外prepare，确实拖慢局部查询，不能称通过；修正后只为初次打开完成一次组准备，
编辑回原增量路径。各会话代码不同，不能合并统计中位/最大，初始化波动不能全部归于优化。
候选A打开至首方法累计2238.63ms，候选B为2723.28ms；B组准备2464.98ms，不能将单请求182.84ms称总就绪时间。
普通LSP伴随真实后台诊断；不能与没有后台诊断的组件ms直接相减归因。
候选B编辑后1538ms仍未达到1秒，单次尾部不能当功能失败，也不能隐去。B仅改变父端负回执的缓存准入，
Photos执行路径没有出现该负回执；组Worker和其他4产物未变。不同会话初始化/冷组波动未归因，
不凭这一单轮声称该布尔条件导致CPU/GC/磁盘慢，也不删去比A慢的结果。

1Hz ps样本：候选ANode峰值2241540KiB，Native142464KiB；同一时刻直接进程树和峰值2383952KiB。
Worker-isolate heap观测峰值2115714560B，coordinator事件Node RSS观测峰值2313887744B。
候选B相应Node1969712KiB、Native141320KiB、对齐进程树峰值1995172KiB，
Worker heap2121049792B、事件Node RSS1980547072B，原始值见photos-final5-summary.json。
heap是逻辑堆口径，RSS是驻留口径，不能相减推算泄漏；不同会话的差异没有控制变量归因。
Node RSS已含Worker线程，**不能再加Worker RSS**；Worker heap为独立口径。事件采样与1Hz可能错过绝对峰值，
这些短会话不能据此判断泄漏或稳态斜率，无新耐久结论；超过2GiB不触发本轮测试停线。
原1GiB磁盘保护和300秒外部观察终点保留，未触发；外部观察期限不是产品超时。

## 剩余冷成本与P3决定

`photos-p1-coarse`为P1/早期P2候选的独立插桩组件，24/24精确，首方法1860.80ms；不是普通LSP的分段。后续owner/监听/空Program修正另有产物哈希，不能把本分段冒充最终候选逐阶段计时。
`stage-summary.json`仅相加互斥self区间，不叠加getProgram/createProgram/LS解析包含区间。

| 独占阶段 | ms | 占比 |
|---|---:|---:|
| 首次范围/影响选集 | 137.50 | 7.39% |
| 首次图/绑定证明 | 453.90 | 24.39% |
| 其他工作区/范围/上下文准备 | 418.44 | 22.49% |
| 新Program（包含87个LS源创建） | 570.24 | 30.65% |
| checker/绑定 | 86.51 | 4.65% |
| 实际定义查找 | 17.03 | 0.91% |
| 回调其他及最终核验 | 167.32 | 8.99% |
| 其他边界/映射/未细分 | 9.85 | 0.53% |

原插桩roots769.11ms→137.50ms；总体2721.70→1860.80ms。原/新插桩与普通计时严格分列，不将差值当精确产品收益。
实际LS源创建只有62.80ms，包含在Program570.24ms内；不能把全部Program成本称SDK重复解析。
图证明`currentNodes`453.90ms包含`collectStaleSources`81.97ms。初始化strict图尚未有随后snapshot查询的
同一个committed receipt，首个图读取仍会建立此证明；图构造事实与物理/输入当前资格不是同一个东西。

**本轮不直接实施原P3的Host/持久AST方案**：证据先指向首次图证明承接与工作区准备约872ms，
并非AST解析主导；Program剩余内部模块/Host细分尚未测，不能承诺序列化SDK就达标。
下一片应以公开RED验证：原初始化producer的已证明图状态能否在同owner/相同已提交输入下被承接，
输入/配置/命名空间/符号链接变更能否撤销，strict-disk仍实查。不能复制一个跨阶段`valid=true`，
也不能凭图版本相同就跳过实际读集和最终围栏。该剩余项未实现，首次冷答案<1秒尚未闭环。

## 真实Zed边界

Context7解析Zed文档失败（HTTP传输不可达）；只读核对安装CLI的`--help`，明确支持独立`--user-data-dir`。
先原生inventory，两个已有应用探针均`cgWindowNotFound`；随后实际以专用profile启动空项目，
Zed PID77684、CLI77682及crash-handler77686可见，profile产生hang_traces，控制`dev.zed.Zed`仍
返回`cgWindowNotFound`。这只证明当前通道拿不到窗口，**不是已证明用户缺辅助功能权限或产品30K卡死**。
未执行30K UI动作，未把协议结果冒充点击验收，也未在该空探针安装候选扩展。
核对PID命令行含专用profile后，仅SIGTERM关闭自建空探针；未重启/关闭日常窗口或丢编辑。
证据`ui-control-evidence.json`、`ui-launch.log`及`ui-user-data/hang_traces/`保留。
真实点击到正确定位<1秒、Windows、长期混合UI均**未验收**。

## 复跑与检查

```sh
# Node20；先正常构建，单独串行运行，避免和完整检查并发混淆时延
pnpm build
node --test --test-concurrency=1 tests/semantic/first-group-derivation.test.mjs tests/semantic/open-group-preparation.test.mjs
PHOTOS_OUTPUT="$PWD/.bench/first-navigation-preparation-20261203/photos-public-new" node .bench/first-navigation-preparation-20261203/photos-public.mjs
pnpm check:fast
```

复跑输出目录必须不存在，`full-check.py`、`full-check2.py`、`full-check3.py`、`full-check4.py`分别固定相应轮次目录，
新轮次须改成新目录，不能覆盖失败或旧证据。
组件复跑命令及输入/artifact哈希在E脚本、各result.json与full-final/identity-before/after.json。
源码/测试/脚本边界：新增模块均<500行；proxy499、runtime497、type-engine500、legacy500。
原超限worker-protocol1783→1762，提取闭合方法词表到`semantic-worker-methods.ts`；
原超限semantic-worker-protocol.test.mjs的封闭方法词表用例提取到`semantic-worker-methods.test.mjs`，保留原断言。
二者仍超500行，是可见迁移债；此前document-store1492及其他巨型既有测试未在本轮清零。
完整引用/重命名资格、SDK补齐、初始化长耗时、首次冷答案/编辑方法尾部、watch自动对账、真实UI/Windows/耐久仍OPEN。


## 最终owner修正与证据补充

完整检查的资源隔离用例并非计数口径变了：Native原始记录为基线1个maintenance/start，资源通知后
额外1个maintenance/changes（空changes、namespace uncertainty）和1个maintenance/start；不是“三次全库物理写”。
实际组尚无能力也调用了父端scopeFor，创建无witness模型；HarmonyProjectModel.enableConfigurationWitness
对已有snapshot/graph明确markUnprovable，随后源码命名空间分类保守返回相关。
修正为先检查能力、父端resolver从构造开始启用原witness。新增有/无有效package图的资源、symlink、hardlink
矩阵6例，保持所有原断言。详见resource-*-before/after.json及各RED/GREEN日志。

额外公开RED还证实：configurationChanged:true/changes:[]过去被“只有具体源码变化才通知恢复器”的条件
一起漏掉了准备owner；现将两种用途分开，按root配置身份撤销准备，恢复器仍沿原预算规则。
在途group attempt现在也捕获generation；受控延迟已收到的旧terminal continuation、再终止旧Worker，
新Worker定义可在旧continuation放行前独立完成，旧结果不能给新代提交成功。
SDK-partial下query-inputs会合理地提前返回partial，不能因此替无Program的测量担保；组完成另检查实际Program/checker。
这些修正是P2生命周期边界，不改变新鲜度/完整性或内存/截止数值。

两候选`photos-public-p2-final4/5`在计时结束后核对旧冻结项目清单，30060个.ets/.ts/.json/.json5/.xml文件零差异，
其中29995生产语义源，Native30000源；目标及SDK package哈希未变。未宣称整个SDK所有字节做了前后差异检查。
候选A哈希/检查由photos-final4-summary.json、full-final6、candidate-a-final-result.json记录；
候选B最终由photos-final5-summary.json、full-final7、final-pipeline-b.json及final-result.json记录。
各24/24精确、1Worker零恢复、正常关闭；候选B约86.48秒初始化仍partial，打开首答2.53秒、
首方法累计2.72秒、编辑方法1.54秒仍未达1秒目标。

第二轮完整检查的失败另有独立复现：无稳定组时投机prepare传入缺少完整projectMembership的文档视图，
使共享根丢失全局引用资格；对照中Program仍包含两个项目文件，不能称sourceFiles被缩窄。首次引用成功、
既有缓存命中正确，并不代表后续重复能复用原完整owner；原断言精确要求无额外验证Worker，保持不变。
现在父端只路由完整已知稳定组，Worker独立核实实际source-owner和operation-scope；实际selector失去组则
专用不可用错误/后续重试，禁止转去根Program。无适用组返回false，日志inapplicable，不发组完成。
原observer-root-scope-red/green报告、p2-source-owner-red、p2-no-root-fallback-red与最终69项GREEN保留。

候选A server SHA256：`8ee6c41cbbde88eccfb890bf3160a6639faa082d0a68c709e20924ff24675dbb`；
semantic Worker `9b2cb112a9666e88643023d481011b51d0616c9d0a022ccfa084f400687aba6b`。
其他3个产物（含Native）在photos-final4-summary.json。final-pipeline的1163输入轮次因测试职责提取中止；
final4-photos-reuse-proof.json核对随后只改变4个测试/manifest文件，全部5个产物与该Photos运行一致。
之后又修正一个冷准备测试的过时前置等待：P2早期无组时允许root fallback，该夹具曾合理地等组完成；
现在明确禁止此fallback，必须等inapplicable且无投机构建，然后再测试根准备失败/同Worker重试。
原产品故障断言保持，RED保留真实服务日志；扩大导航回归后重新冻结，不能把修正夹具冒称原完整门禁通过。
之后SDK证据文件原子发布的25项回归及最终1165输入完整门禁通过；最终与Photos之间仅11个测试/manifest/
证据夹具变化，产品源码和五个运行产物不变，详见final6-photos-reuse-proof.json与candidate-a-final-result.json。

候选B修正文件级false被缓存到模块的边界：原生产scopeFor只找到所属模块，不保证文件属于sourceRoots，
因此该hint不能代表全部文件具有同样的准备资格。公开受控取消首次有效准备→打开同模块外源文件→
再查询有效兄弟，旧实现少一次实际prepare（结果仍正确，未据此声称实测30秒超时）。
现在Map仅接受prepared:true；false仍明确inapplicable，但不污染整个模块。生产路由RED与18项GREEN、
230项扩大GREEN保留。B server SHA256为`c42e776bad5e90af153e84c597fb62e15d39758314d6c1113cff5fd6ca5fbe34`，
其余4产物与A一致；新公开Photos结果在photos-public-p2-final5，完整full-final7于10:00:46UTC结束，
3052/3052通过、零fail/skip/cancel，1165输入/全部CJS零漂移，final-pipeline-b独立核验5运行产物一致。

最终候选B的`pnpm check:fast`没有跳过任何用例；此前授权的455文件冷目录3秒额外性能门槛未另加作本轮阻塞项。
本轮未执行完整release发布门禁、Windows实机或真实Zed点击/长期UI验收，也没有提交、push、合并或部署。

## 关键调用链（当前候选）

| 边界 | 源码位置 | 约束 |
|---|---|---|
| 真实打开事件 | `semantic-worker-proxy.ts:206`→`WorkerProjectPreparation.opened` | mutation先提交，didOpen兴趣不假称活跃标签 |
| 父端组路由 | `worker-group-routing.ts:6` | 已加载且完整语义图提示，不能颁发编译范围资格 |
| 前台加入 | `worker-project-preparation.ts:162`→`WorkerGroupPreparation.join` | 原项目准备/恢复准入后按root/group/revision/generation共享 |
| Worker独立准入 | `prepare-opened-group.ts:14`→`legacy-semantic-engine.ts:120` | 实际source-owner与operation-scope，false不可伪装complete |
| 最终选组 | `type-engine.ts:188`→`semantic-groups.ts:195` | 必须实际选到组，禁止root fallback；失去组则失败重试 |
| 实际准备/发布 | `type-engine.ts:218` | 实际Program/checker后沿原lease/query-inputs最终围栏 |

实际组构建仍是同步不可并行区间；P2改变工作归属/共享与提前机会，不能把等待隐去或保证立即点击零冷成本。
