# 补全完整Program回退：模块路由与预热修复

## 身份与结论

父518d0c233b7286b56d5d90786e39b8ca3625e465＋0060最终工作树，
证据 `S=.bench/completion-scope-routing-20261129`，原候选身份在 `S/parent.json`。
首片 `S/candidate.json`冻结1130输入、5产物、73标准库资产；
后继预热修复冻结于 `S/candidate-warm.json`；生命周期补齐为
`S/candidate-lifecycle.json`；门禁回退修正后的当前冻结为 `S/candidate-sdk-query.json`，各组身份不可混用。
沿用macOS26.6.2/x86_64、Node20.19.5、ohos-typescript4.9.5-r10。
本片只修已配置且可证明的交互scope接入；不声称全部补全/详情长尾解决。
决策 [ADR0061](../adr/0061-completion-operation-scope-and-readiness-owner.md)，Proposed，未独立审阅/合并。

**当前已验证：**相同99源已配置项目，完整SDK补全Program由99项目源降至3；
列表/详情正确，无输入变化的全局READY、semanticGeneration及inputIdentity保留。
后继预热修复仍实际构建稳定模块Program/checker，仅保留必需影响根与打开overlay；
99源对照的模块预热由99项目源降至1，完整根READY仍覆盖99源。
后继又补配置重载及完整SDK Worker恢复；81/81相关整文件回归，零skip/cancel/todo，类型/构建通过。
**当前最终补测：**SDK准备回退修复30/30及多文件负探测RED64→GREEN5；最终候选规模普通计时12场已结束，
完整门禁 `final-check-fast-sdk-query.json` 已结束2911/2922、11失败；修复扩大验证中；真实Photos、Windows/UI/耐久未做。
20K普通pilot仍超过原20s初始化等待，不能记整场通过。
不能把0060的2548→2079ms算成本片的性能结果。

## 三条假设及实际范围

1. 完整SDK没有创建operation metadata。
2. 创建被调用，但图/配置/访问接口未取得资格。
3. metadata已存在，却未进入补全计划。

旧普通20K实际plan来自0060证据：operationScoped=false、includeWorkspaceFiles=true，
实际20004项目源。其夹具只创建Main/Unopened/noise与合成SDK，**没有Harmony build-profile**。
`HarmonyProjectModel.load:166` 对缺省profile返回unconfigured；`semanticGraph:130`因此complete=false，
`SemanticGroups.available`要求ready且complete。这个结论由冻结夹具源码＋模型分支重建，
不是当时已记录具体拒绝原因的runtime事件。旧全量门禁也已通过
“preserves an unconfigured workspace root without inventing a module” characterization。
所以旧夹具的完整回退有合同依据，不能称本次接线bug，更不能补造模块后冒充同负载优化。

另一处独立的代码事实：旧 `prepareInitialSemanticContexts` 仅在SDK不完整且membership完整时
调用 `preparePartialWorkspace`；SDK完整时只warm groups。该方法是唯一metadata创建调用点。
ADR0045“syntax-backed local operation scopes under SDK refusal”正是原设计范围；
不是历史早已承诺覆盖full SDK却完全忘接。新增的已配置对照把这一设计覆盖缺口实际复现。

真实 `/Users/liuhui/Documents/code/applications_photos_30k/build-profile.json5` 只读核对为
compileSdkVersion20、声明7模块。未运行本片SDK选择/graph资格，不能断言Photos也属于full SDK分支。
更不能把合成API24 SDK与实际API20目标混成一个环境。

## 完整调用链与owner陷阱

公开 `textDocument/completion → runCompletionQuery → completionQueryPlan`。
`completionPorts.operationScoped → SemanticTypeEngineRegistry.hasOperationScopes → SemanticGroups`。
旧Map空时，非成员补全无qualified discovery则`completionPreparation`取includeWorkspaceFiles=true，
`prepareInteractiveContext → engines.prepare`使用完整根owner。

不能只把metadata创建移出SDK分支：scoped plan采用current profile，旧
`prepareInteractiveContext`仍把current直接送根owner。根READY也由
`queryWorkspaceReadiness → coordinator.peek(rootPath) → engine.semanticReadiness`读取。
在同一个根owner缩到局部Program，可能使完整证明失去实际Program归属，或反复扩大根集合。
这是静态反例，未把一个未实施的“只改开关”试验伪称为实际失败。

旧 `SemanticGroups.select` 投影仅携query路径/overlay；current discovery原先绕过它，
改走模块owner时必须保留调用者显式batch roots，否则会丢auto-import候选。
本次使用原coordinator里的模块id，不新增LS管理器、Worker或通用proof协议。

## RED→GREEN

新公开测试 `tests/semantic/completion-full-sdk-scope.test.mjs`：99源＝96空模块＋Main/Unopened＋全局声明。
单模块及所有输入固定，仅项目SDK target改为unmapped alias或24；实际SDK内容相同。
打开含全局变量使用的Main，显式prepare绑定当前overlay；补全env、解析详情，再只读READY。
观测器包装**原有**completion消费者的getProgram返回值，不额外调用getProgram、不改返回值；
记录真实source/root数量与owner编号，精确结果仍经真实子进程framed stdio校验。

原首轮错误要求SDK-partial的isIncomplete=false，出现独立夹具失败，保留 `scope-routing-red.log`。
依据0045原incomplete合同校准为true，未改产品；第二轮 `scope-routing-red-r2.log`：

| SDK目标 | 详情 | Program项目/总source | 根 | READY前/后 | 实际补全owner |
| --- | --- | ---: | ---: | --- | ---: |
| unverified控制组 | env:number | 3 / 56 | 3 | partial / partial | 1（根） |
| compatible RED | env:number | 99 / 152 | 100 | ready / ready | 1（根） |

RED命令 `node --test --test-concurrency=1 tests/semantic/completion-full-sdk-scope.test.mjs`，
父版本/产物hash在parent.json；实际结果1PASS/1FAIL，原因确为未排除无关源码。

实现后 `scope-routing-green.log` 2/2：两种SDK均3项目/56总source/3根，补全owner2（模块）。
完整SDK根仍owner1，后侧READY覆盖99项目/152总source，inputIdentity和semanticGeneration不变。
`observed-green-*.json`保存全部公开响应、SDK状态、原log、Program/owner记录。
随后增强稳定身份断言并登记新测试，`core-regression.log` 57/57整文件通过：
新测试、原partial-project-initialization、completion-candidate-batches、completion-resolution-namespace、
completion-input-admission、semantic-readiness和test-layer-manifest。
最后登记数396、bundle213；保留此前未登记RED，不通过跳过新测试消除失败。

## 最小实现

- `initial-semantic-contexts.ts`：受资格约束的懒profile工厂，完整SDK也建立operation metadata；
  未配置图不调用工厂，不增加无意义SDK Program；SDK基线仍来自原SDK-only owner。
- `semantic-groups.ts`：同一metadata记录包含原rootPath和模块owner要求，非valid缓存；
  完整SDK只为实际归入活动物理source root的文件选择scope，未知路径保留全根fallback。
  根owner不被full-SDK metadata装饰；select保留显式query/batch roots及overlay。
- `interactive-workspace.ts`：已有scope的current查询走原prepareInteractive模块context；
  无资格current、全工作区等保留旧路线。磁盘和打开缓冲区均使用相同规则。
- `type-engine.ts`/`legacy-semantic-engine.ts`：传递原source与context身份，不新增owner管理层。

原配置、源码、目录、Native包身份、独立current/final、取消/终态和结果完整性未删除。
SDK-partial状态不改为ready，默认RSS/规模/截止时间均不变；不恢复0058实验。
没有提交/合并/发布/部署，未删除日常真实缓存或系统swap。
后续仅删除了用户明确授权的单处历史测试缓存，详见下文。
type-engine仍500行，legacy engine496行；未增长为超限文件；原2788行engine迁移债仍在0060报告。

## 首片资源阻塞与后续恢复

磁盘曾回到1.1/2.1GiB，最小RED/GREEN及57回归按原1GiB保护成功执行；
后续只读df又降至约614MiB，停止新的构建和规模会话，不降低保护线。
前片51分钟check:fast因VM新增swap触线的2071条通过记录属于**旧候选**，不能认证本片。
本片最终完整check:fast尚未执行，57/57不是替代品。

`restore-parent-inputs.py`已在隔离目录重建本片改动前的5个TS输入，逐个hash与0060
candidate-final.json完全一致，原工作树未回退。后续可用源覆盖构建基线，再核对parent.json产物hash；
该时点尚未构建基线。后续隔离构建在打包时遗漏observation metadata和server.mjs而失败，
原exit1日志保留；补入原hash资产后，5运行产物和73资产与0060原候选逐项相同。
`parent-runtime-identity.json`记录最终身份，不将打包修复写成原构建exit0。
原工作树未回退、日常安装未改。

2026-11-29T08:20:22Z完成用户明确授权的历史测试缓存清理：
只删除 `.bench/wui003-burst-20261102/replay-cache` 整个受管缓存。
删除前两次无打开句柄、非符号链接、身份指向历史隔离项目；目录外6292个文件元数据未变。
`approved-cache-cleanup.json`记录授权、边界和前后空闲字节，释放约6.09GiB；
未删除其他测试/日常索引，不拆删DB/WAL，不降低原1GiB磁盘保护。

## 初始化重复预热的独立RED→GREEN

首片已把实际补全投影到局部模块，但初始化仍把全模块所有成员送入组Program，
随后查询立即缩到必要依赖。完整根又独立做全项目READY认证，存在可丢弃的重复组预热。
公开观察器只包装原有 `measureOfficialCompilerReadiness` 的 `getProgram` 返回值，
不新增构建。`warmup-red.log`：完整SDK预热99项目源，partial控制0；1PASS/1FAIL。

`SemanticGroups.prepareInitial` 对已取得完整SDK metadata的组，使用原scope的必需
global/native影响根与已投递overlay根预热；不改变初始化组数/文件上限/SDK判断。
`warmup-green.log`：完整SDK预热1项目/54总source，实际补全3/56；
完整根仍99项目/152总source READY，身份与generation不变；partial仍0项目预热、诚实partial。
原0018稳定组Program/checker预建保留，不跳过必要初始化或伪造READY。

`warm-core-regression.log`：57/57整文件通过；`warm-typecheck.log`/`warm-build.log`通过。
冻结最终semantic Worker SHA256 `5efdb65a54977f01804e35fe3ae7f9cd6f1a9ef63583944cb3a2788a623e09e5`。

## 已配置规模对照与失败保留

新夹具为一个声明模块，Main→Unopened、一个未import的全局声明，其余源均 `export {}`；
2048/20004是项目源数，不是实际查询Program大小。API24合成SDK，两版相同输入/顺序/默认resident；
新进程/索引冷启动，未清OS页缓存。真实Photos7模块/API20及UI不在本组覆盖。
父运行产物为逐hash恢复的0060候选；所有会话串行、普通和Program观察插桩分开。

首片（非后继预热候选）2048源3轮中位/最大，单位ms：

| 操作 | 父 | 首片 |
| --- | ---: | ---: |
| 初始化至READY | 4492/4816 | 5261/5833 |
| 首定义 | 175/178 | 174/208 |
| 编辑后补全 | 514/520 | 236/242 |
| 首详情 | 217/253 | 118/129 |
| 重复详情 | 459/467 | 175/186 |

`configured-2048-summary.json`保留每次原始值。初始化回退约0.77s不能被补全收益掩盖。
首片20004源父/新各一次均超过原20s初始化等待，整场FAIL；延迟READY约32.2/33.2s。
之后四个精确查询结果正确，仅作诊断：父/新补全3122/743ms、首详情1304/535ms、重复3833/1183ms。
后继预热候选单次pilot延迟READY约23.5s，补全702ms、首详情528ms、重复1019ms；
仍保留原等待失败，不将晚到READY后的正确请求改记整场通过。

后继串行系列首次在受限沙箱中 `ps EPERM`，产生独立驱动失败，非产品初始化失败；
`warm-series.json`原始失败保留。使用获准的进程采样环境另开 `warm-series-r2.json`，
所有原始等待/正确性断言不变；已知初始化等待失败只允许有界后续观测，未知错误立即停止。
不能以“诊断继续完成”或重新分组把失败变成通过。

预热候选（生命周期补齐前）普通3轮/版本/规模的中位数/最大值（ms）：

| 项目源数 | 操作 | 原0060父 | 最终0061候选 |
| ---: | --- | ---: | ---: |
| 2048 | 初始化至READY | 3670/3720 | 3666/3673 |
| 2048 | 首定义 | 134/140 | 141/145 |
| 2048 | 编辑后补全 | 412/417 | 184/187 |
| 2048 | 首详情 | 185/190 | 92/92 |
| 2048 | 重复详情 | 384/391 | 132/139 |
| 20004 | 初始化至READY（原等待FAIL） | 24922/25307 | 23764/24498 |
| 20004 | 首定义（延迟READY后） | 1419/1430 | 1039/1121 |
| 20004 | 编辑后补全（同上） | 2446/2521 | 697/809 |
| 20004 | 首详情（同上） | 1004/1040 | 521/1059 |
| 20004 | 重复详情（同上） | 3145/3167 | 969/988 |

2048共6/6会话PASS。20004共6/6整场仍FAIL：唯一可观察失败均为原20s初始化等待，
随后READY覆盖20004项目源且24个精确查询响应正确，不能称6/6整场通过。
12个普通会话共48个前台请求（每次定义、编辑后列表、两次详情），不是持续混合耐久。
原始值在 `warm-final-{2048,20004}-summary.json` 及每轮 actions/transport/logs。
两组均按old/new、new/old、old/new顺序串行；不能把此前不同机器资源状态的32/33s
与本组23.8s直接相减当作最终收益。此组初始化只改善约1.16s，20K仍慢。

20K Node进程采样RSS峰值父759–782MiB、候选629–647MiB；native38–52MiB范围。
Worker为同进程线程，未将其RSS与Node重复相加。1s采样不是精确峰值，heap未测，
普通会话各1次root Worker started，未见退役/重建；这不是泄漏或耐久稳定性结论。
重复详情未自动认定结果缓存命中；真实依赖/全局成本与全成员新鲜度成本仍在，
2048与20K不能据两个点推断线性/平方复杂度或已达到规模无关。

独立20K观察 `warm-program-counts.json`：父预热20004项目/20057总source，候选1/54；
实际列表父20004/20057、候选3/56，root仍完成全部20004源的READY认证。
`program-probe-parse-calls.json`还揭示一个重要边界：整场createProgram进入次数父6/候选7，
实际createLanguageServiceSourceFile调用两者均20058次，其中项目20005次/不同路径20004个。
因此收益是避免大Program参与局部交互及不必要的全模块预热，**未证明全场AST解析总量或Program次数减少**；
原Registry已经复用LS AST，完整根仍须处理全部成员。纯语法role建模不经该LS入口，
本探针未计数，不能推断全部解析次数相等。各返回Program计数不能当成构建次数。
`program-build-root-sizes.json`逐次记录真实createProgram入口根规模：
含20004项目根的大构建父4次/候选1次；候选其余为SDK-only、1必需项目根或2局部项目根。
这支持“大范围Program参与减少”，而非“所有构建次数减少”或“整个初始化不再依赖总成员”。
以上普通组仍保留原partial-initialization观察器（parse/root计数），未启用额外Program/成本剖析；
两版同配置，但根列表日志大小随真实根数不同，不能假定观测扰动为零。
将补不带该编译器计数观察器的独立计时对照，不能拿插桩时间直接当无插桩产品时间。

`warm-phase-boundaries.json`按客户端request.start与Worker实际command入口对齐，20K三轮：
列表进入Worker前中位父29/新30ms、进入后至响应2417/669ms；
首详情进入前4/5ms、进入后1000/517ms；重复详情进入前2166/486ms、进入后979/500ms。
各列是独立中位数，不相加成中位总耗时。该前置边界包含父/监督器/消息投递/Worker等待，
不是已测得“纯父线程CPU”或全部归因于后台诊断。
两版r1实际command序列均 define→diagnose→complete→diagnose→resolve→diagnose→resolve；
最后diagnose入口至重复resolve入口父2116ms、新485ms，说明请求前确有后台工作交错。
未插入该diagnose的终态/内部阶段探针，不能将整段精确分摊或声明只有某一队列是根因。
剩余约500ms的Worker区间内部扫描/证明/编译器占比本组未测，不复用旧候选剖析凑数。

## 生命周期反例及正式补齐

预热候选的首次完整门禁于08:40:57Z开始，09:12:58Z主动中断，exit=-15：
1440条spec通过记录、未见门禁断言失败，无最终统计，不能记全量通过。
不是OOM/Worker崩溃；`final-check-fast-interruption*.json`保留中断原因及后续解释纠正。
其间另跑的两个99源轻量功能对照不采纳时延，不与串行性能组混算。

最初将模块内的isIncomplete=false与随后模块外的响应串读，错误称模块外“冒称完整”。
原始actions证实模块外始终isIncomplete=true；旧0060产物也复现any。
`sdk-upgrade-public-red.log`两个false标志断言是夹具失败，已保留，不能算产品修复或删除日志。
不放松SDK未知时诚实partial的合同；未知源码作用域仍可能SDK-unqualified。

**SCOPE-SDK-RELOAD（已修复、待最终门禁）：**修正前置条件后，先实际SDK修复并通过
`arkts/semanticReadiness prepare=true`取得99源READY，再打开模块外文件。
`sdk-upgrade-public-red-r2.log`：完整启动控制正常，partial启动路径仍给outsideValue:any、只取局部源。
根因是`prepareInitialSemanticContexts`先按旧hasOperationScopes早退，SDK-only基线和
requireGroupOwner仍属于首次partial准备；全局READY重建不等于路由策略已重建。

现在以原SourceResetAdmissions已通知配置重载资格打断该早退；先退役旧可用scope记录，
重取实际SDK-only基线，再登记新策略。旧facts只作为pending draft，canResume仍核验原
options/配置/SDK输入和实际ensure；pending存在时“SDK已完整”不能再次短路恢复。
普通源码编辑不清metadata，未通知配置变化仍拒绝，不借全项目Program伪造SDK基线。
公开2/2 GREEN，模块外再次全量100源，outsideValue:number；isIncomplete仍可因该文件
SDK目标无资格而true，不改成虚假完整。此处使用了显式实际重新准备，不宣称SDK目录无通知修改可自动恢复。

**SCOPE-WORKER-RESTORE（已修复、待最终门禁）：**配置恢复后用既有私有fault fixture令
Worker以17退出；等实际recovery.complete，再做首个补全和详情，不手动prepare。
`full-sdk-recovery-red.log`两个场景都退回99项目源。WorkerProjectPreparation原来只把
SDK-partial报告加入scopeRoots；完整SDK初始READY随后被排除，新世代没有metadata却进入查询。
现在复用原同任务/配置/弱Supervisor凭据，将真实READY与SDK-partial准备域均列为可恢复。
新世代真正重新准备，不复制旧READY/Program，不恢复首次压力豁免，不改恢复预算/截止时间。
`full-sdk-recovery-green.log`2/2；`lifecycle-final-public.log`确认两种启动前态恢复后均3项目/56总source，
精确env:string/number，整场各2次Worker started（首次＋受控替换）。
这是受控exit17机制回归，不是现场OOM或Windows真实UI复现。

`lifecycle-core-regression.log`81/81：原7个相关完整文件，加Worker readiness、project snapshot、
reference-mode协议文件；零skip/cancel/todo。最后仅添加恢复观测diagnostic，公开2/2再通过。
最终1130输入/5产物/73资产冻结于candidate-lifecycle.json；server SHA256
`0406f410cdbedf5beef397bbe0ae816bf56366345abb925bddbc8db9ddc12df1`，semantic Worker
`50b8aa00b964a5e954a7994cec98b0fc32143e0d7bbbfcefed3f3db37df07785`。
Native未变。前一表时延不直接认证本候选，重新做无编译器计数preload的串行对照及后继操作。
完整SDK Worker恢复可能承担真实全项目重新准备成本，20K恢复时延未测，不能只凭99源机制回归称恢复无长尾。

## 生命周期最终候选：无编译器计数钩子的规模计时

`clean-series.json`，candidate-lifecycle.json，完整3轮/版本/规模串行；
删除原parse/root计数preload，仍有每job派发记录、一次产物身份记录和每秒ps采样，非零观测生产运行。
API24合成SDK、1个配置模块、相同默认resident、同输入/顺序，原等待/磁盘保护不变。

| 项目源数 | 操作 | 原0060父 中位/最大ms | 当前0061 中位/最大ms |
| ---: | --- | ---: | ---: |
| 2048 | 初始化至READY | 3700/3787 | 3525/3697 |
| 2048 | 首定义 | 146/229 | 135/167 |
| 2048 | 编辑后补全 | 433/445 | 194/296 |
| 2048 | 首详情 | 202/284 | 85/111 |
| 2048 | 重复详情 | 361/406 | 129/141 |
| 20004 | 初始化至READY（原等待FAIL） | 24625/25347 | 23554/24104 |
| 20004 | 首定义（延迟READY后） | 1308/1380 | 1054/1109 |
| 20004 | 编辑后补全（同上） | 2392/2494 | 700/728 |
| 20004 | 首详情（同上） | 1028/1050 | 507/530 |
| 20004 | 重复详情（同上） | 3102/3223 | 995/1022 |

2048六场PASS；20004六场原20s初始化等待FAIL，随后真实READY覆盖20004源、24个精确查询正确。
不得改记六场PASS；目录及逐次actions/resources/transport/logs全部保留，
`clean-{2048,20004}-summary.json`可重算。20K补全中位下降约71%、首详情51%、重复详情68%；
初始化仅下降约1.07s，20K仍有约1秒重复详情，性能问题未全关。
这些是相同配置拓扑旧新对照，未更换夹具冒充旧unconfigured或真实Photos的优化。

后继对照首次从import使用位置请求rename却期望跨文件全局改名，旧版实际正确返回
`neverQueried as renamedNeverQueried`本地别名，属于驱动误解已有合同。
`followup-final-2048-r1-old`原失败及原脚本hash/副本保留；依据现有公开
`unopened-workspace-query.test.mjs`改为未打开声明位置(0,17)请求全局rename，
精确核对三个范围、newText和Main v2/Unopened null版本；不改产品或放宽正确性。
后继定义、两次引用及全局rename另列，不混入本表中位数。

### 后继操作与成本转移边界

`followup-results-summary.json`：2048父/新各一次完整8请求序列PASS，精确三条跨文件引用，
声明位置rename三处编辑、Main文档版本2、未打开Unopened版本null均正确。
20K普通旧版首次引用错过5s后中止；保留原FAIL及未执行的后继请求。

为取得两版可对照的后继结果，另开 `followup-late-20004-{old,new}` 两个独立有界诊断。
原20s初始化/5s引用等待仍记录FAIL，最多额外4s只观察同一ID晚到响应；诊断继续后也整场FAIL。
该驱动超时未发送LSP取消，故它不能替代真实Zed取消/交互验收。
两版均取得8个精确结果；不是普通序列PASS。单轮实际客户端耗时（ms）：

| 操作 | 父 | 当前候选 |
| --- | ---: | ---: |
| 首次引用（原5sFAIL、实际晚到） | 5365 | 6088 |
| 重复引用 | 4343 | 3888 |
| 声明处全局rename | 4868 | 3334 |
| 8个串行查询累计，不含初始化 | 23407 | 17334 |

首次引用候选本次增加约723ms，**不能声称没有成本转移**。scope缩小后首次全局操作
可能要再扩大语义根；本组未插入内部阶段探针，无法精确把增加值归给Program同步或其他步骤。
八请求累计只取每ID真实响应终态一次，不把5s失败与包含它的晚到总时长重复相加；
此单轮不推断稳定增长率、p95或所有全局查询均已加速。

原始cache事件：父两次miss/ineligible(query-coverage-unproven)；候选首次同样ineligible，
第二次miss后store。两版这里都没有cache-hit，不能把重复查询误称命中缓存慢。
完整引用资格及首个全局操作长尾继续OPEN，不通过预先后台全量重建来隐藏成本。

最终产物另开 `lifecycle-final-probe20004` 独立观察，仍错过原初始化等待（整场FAIL），
但四个查询结果正确：真实模块预热1项目/54总source，列表3/56，根READY仍覆盖20004。
探针耗时不合入上述无parse/root计数组；候选源码、5产物、73资产端点hash未变。

## 最终验收顺序

恢复资源余量后依次执行：

1. 追加完整SDK未知/未保存路径fallback、多批次不同候选、SDK/配置切换、Worker恢复对照；
   当前57包含原partial恢复/augmentation/批次回归，不冒充全部full-SDK组合已测。
2. 同一配置的2048/20004源，固定真实依赖闭包、全局/augmentation与SDK，旧新各多轮串行，
   分别统计冷初始化、首次/热/编辑后列表与详情及后继引用；记录实际Program、构建/owner次数和资源。
3. 保留旧unconfigured夹具独立测量，合法全根回退不能被新configured数据掩盖。
4. 实际Photos/API20目标和所选SDK，协议与真实UI/Windows分别记账。
5. 最终相关回归与完整canonical gate，原失败记录保留；无净收益不以source计数关闭性能问题。

生命周期门禁 `final-check-fast-lifecycle.json` 在2330条通过记录及7条失败时主动中断，
`lifecycle-gate-interruption.json`保留原因和原始失败，exit-15，不是全量通过；
前次1440条中断记录和原2071条磁盘保护记录不认证它。不承诺20K或Photos已降到500ms。

## 复跑入口

保留当前工作树及冻结清单，不用干净518d0c2冒充候选；Node20.19.5 PATH、编译器版本及
两套已核hash的运行资产都须一致。每次输出label必须新建，不覆盖失败记录。

```sh
export PATH=/Users/liuhui/.nvm/versions/node/v20.19.5/bin:$PATH
S=.bench/completion-scope-routing-20261129
# 固定夹具、默认resident；不带编译器parse/root计数preload。
python3 "$S/run-clean-benchmark.py" replay-20004-parent old 20004 default
python3 "$S/run-clean-benchmark.py" replay-20004-candidate new 20004 default
# 公开功能与最终全量验证；不要与性能计时并发。
node --test --test-concurrency=1 tests/semantic/completion-full-sdk-scope.test.mjs
python3 "$S/run-checked.py" replay-final-check pnpm check:fast
```

进程采样需正常获准的ps；EPERM是驱动环境失败，不忽略错误继续宣称采样成功。
20K若错过原20s通知等待，保留exit1，只允许原有有界后继诊断，不修改产品或驱动截止时间。
预热候选candidate-final.json只增加边界characterization，曾与计时产物相同；其后生命周期
产品修复已改变产物，当前使用candidate-lifecycle.json，不能沿用前者认证。
原始计数观察组与随后无该观察器组独立汇总，不混合中位数。

## 完整门禁发现的后续回退（11:04Z更新，复验中）

生命周期门禁原7失败按机制为三类，不能记七个独立产品缺陷：

- 四个深依赖用例假定初始化已把整组项目根送入Program；新预热只含必需根，
  它们在真正建立查询owner之前读取的观测行不存在。改为公开hover建立A，
  preloaded对照显式打开/关闭C；强制真实owner淘汰、273源深链、当前声明位置和碰撞观测断言均保留。
- 一个Registry故障用例同样假定整组初始化已加载项目源码。现在先真实查询Alpha取得正租约，
  同步新增Beta的namespace，再注入Beta异常，精确检查Alpha租约/结果及不重建、Beta仅重试一次、最终释放。
  两类校准控制在冻结父及生命周期候选均5/5通过；原失败及旧用例副本保留。
- 两个SDK相对候选复用用例是真实准备路径回退：配置场景首次SDK Program由metadata profile产生，
  原先未进入已有withRequestModuleResolution，导致相同Shared.ets负探测64次。
  加上原有有界查询作用域后降到5次，但仍未通过原最多4次约束，饱和用例仍超原20s等待。

`relative-candidate-parent.json`冻结父同条件3/3通过，饱和总用例约16.9s；
`relative-candidate-stacks-deep.json`确认候选5次来自不同Program/依赖图，不是同一60-import循环。
`saturated-stage-control`保留失败：投影metadata包含区间约4485ms，其中SDK profile约1977ms；
二者不相加。后续真实组预热包含区间约4895ms，其中compiler测量约1624ms，不能全部称解析CPU。

修正仍在ADR0061范围：首次SDK Program沿用原查询缓存；完整SDK各模块根集合均至多一个时，
查询无法省略任何组根，因此不调用昂贵的profile懒工厂，保留原稳定组实际Program/checker预热。
这不是增加规模/内存门限；没有省略必要语义根，也未改SDK-partial旧路线或最终核验。
多文件组仍必须建立完整metadata。`sdk-query-regression-r2`沿原3个相对候选用例、
深依赖4场、失败恢复全部场及full-SDK两个公开控制串行复验，结果尚待最终统计。
前述candidate-lifecycle计时是中间候选，新增修正后必须重新冻结及认证；不沿用旧全绿结论。

## SDK准备最终候选重新认证

`candidate-sdk-query.json`冻结1130输入、5产物、73标准库资产。相对生命周期候选仅两产品文件、
三个公开回归及两个Worker产物改变，server/reference-verifier/native和资产不变。
`sdk-query-regression-r2`30/30通过；原相对候选1/2/4次及饱和等待均保留。
新增projected多文件控制对已封存初始scope产物RED64次、首scope为空；当前GREEN5次、首scope有界。
这五次分属新增SDK-only owner、组/根/查询Program及图等阶段；它是新增控制，不提高原三个场景的1/2/4观测与最多2/4/4断言。
所有场景仍验证无通知创建Shared.ets后拒绝旧结果（-32803），不以复用隐藏磁盘变化。

三轮交替old/new/new/old/old/new、默认无RSS预算，真实固定依赖Main→Unopened＋全局声明，
其余export{}，fresh Node/独立index、OS页缓存未清；未带parse/root计数器，仍有轻量dispatch/hash及1s资源采样。
原20s初始化/请求等待、1GiB磁盘保护不变，零新增RSS停线。`sdk-final-series.json`全部12场执行结束。

| 项目源数 | 操作 | 原0060父 中位/最大ms | 最终SDK-query 中位/最大ms |
| --- | --- | ---: | ---: |
| 2048 | 初始化READY | 3292/3307 | 3326/3367 |
| 2048 | 首定义 | 130/131 | 122/124 |
| 2048 | 编辑后补全 | 397/410 | 190/262 |
| 2048 | 首详情 | 171/214 | 90/95 |
| 2048 | 重复详情 | 352/509 | 127/129 |
| 20004 | 初始化READY（原等待FAIL） | 22885/22908 | 21792/21809 |
| 20004 | 首定义（晚到READY后） | 1326/1443 | 1045/1053 |
| 20004 | 编辑后补全（同上） | 2257/2290 | 657/672 |
| 20004 | 首详情（同上） | 928/931 | 473/474 |
| 20004 | 重复详情（同上） | 2912/2990 | 915/942 |

2048六场PASS；20K六场均原初始化等待FAIL，晚到完整READY覆盖20004源后24个精确请求结果正确，
不能写六场PASS。20K列表/首详情/重复详情中位下降约71%/49%/69%，重复详情仍约0.9s，初始化仍未闭环。
2048初始化约增加34ms，本轮样本不支持“初始化一律改善”。3轮不推断p99、复杂度或真实Photos收益。
`S/sdk-final-{2048,20004}-summary.json`保留每轮值、请求/响应与资格；原生命周期数字独立保留不混中位。

按PID每秒RSS采样，不把Worker线程重复相加：20K Node观察峰值父769–776MiB、当前620–628MiB；
native父47–51MiB、当前43–48MiB（分别为各场观察峰值范围，非同一时刻总和）。
2048 Node父259–264MiB、当前254–256MiB，native约13–14MiB。heap未测，不能推断AST大小或无泄漏。
本组每场独立短进程，不是耐久/回收验收；后继全局引用约6.1s仍属前一候选诊断，未由本片优化关闭。

最终完整 `pnpm check:fast` 11:11:13Z重新开始；保持全部断言、零skip策略和资源保护。
记录以 `final-check-fast-sdk-query.json/.log` 及最终输入/产物复核为准，旧两次主动中断不算通过。

### 最终门禁新增观测竞态（运行中，尚非全量通过）

`final-check-fast-sdk-query.log` 约1739通过阶段出现一条失败：
`navigation-group-membership-reuse.test.mjs:389` owned=false热查询预期roleTokenLookups0、实际400。
公开精确跳转断言已通过；这不等于发现错误位置，但目前整套检查已不能记PASS。
冻结输入/产物保持不动，让其余检查继续，以免丢失剩余失败覆盖。

静态可证：`answerRequest`在Worker内publishWorkerTerminal/postMessage之后返回；
`scope-directory-resolution-count.cjs`外层await run()的finally才append观测。
因此收到公开LSP响应不构成文件日志已落本请求行的屏障。原用例直接取at(-1)存在跨进程竞态。
一次无延迟独立复跑4/4通过，不足以推翻原失败，也不证明产品不存在间歇回退。

可控最小实验证据：`scope-observer-lag-red`只把第三个typeDefinitions观测append延迟80ms，
保持公开请求、输入、产品产物完全不变，稳定复现同一400!==0。
`scope-observer-lag-green`按本会话串行typeDefinitions的序号等待本次完整JSONL行，
限制每次恰好一个真实语义job，再检查原全部0/400/401、精确跳转/hover、磁盘未变与Worker数量，1/1通过。
该延迟仅属诊断探针，不改产品超时，不进入性能统计。

原全量失败没有保留具体被读取的观测行ID，故不能把受控机制复现说成已证明现场唯一根因。
后续只修驱动的观测屏障、保留确定性迟写回归，不通过允许400或重试业务查询来变绿；
修正后重新冻结测试输入并运行必要整文件及最终完整检查，产品性能数据沿用同一产物身份。

## 完整门禁结果与后续修复（13:20Z更新）

`final-check-fast-sdk-query`11:11:13Z–12:36:37Z结束：2922项、2911PASS/11FAIL，
0skip/cancel/todo，exit1；1130输入/5产物/73资产前后不变。不得引用早期pass markers当最终总数。
原日志与identity全部保留。11条不是11个独立产品缺陷：

| 条数 | 原失败机制 | 后续实际控制与修正 |
| ---: | --- | --- |
| 1 | 公开响应先于探针finally落盘，at(-1)可能取前次行 | 延迟第三行80ms的RED400→等待本请求完整行GREEN；新增每次恰好一个真实job断言，未放宽0/400/401 |
| 3 | SDK读探针只认四参数单行调用，加载时主动抛错 | 捕获实际`one actual before identity site required`；匹配原五参数投影调用，私有原完整用例3/3通过，仍96输入/0重复文本/每输入两次identity |
| 3 | 将完整组的显式根数等同实际依赖闭包 | 新控制A/B根1但实际源3、C实际源2，Program序号A1→B2→A1→C4→A1→B2；深链根1/实际272；列表3根/实际4源含两ambient。精确结果/完整引用及owner复用断言保留 |
| 1 | 一次性读故障在投影切根后已提前恢复，原first-missing前提不成立 | 将受控故障绑定实际失败LazySnapshots owner并保持到显式解除，才能验证拒绝和下个catalog更新恢复；不声称物理Windows EIO已复现 |
| 2 | 配置epoch恢复先执行共享semanticReadiness，故障误打准备job | 原控制日志实际未发送define；先真实准备再针对define强制真实checker重建/故障，原1500ms业务deadline/100ms取消宽限/7s观测不变，2/2控制通过；不是自然现场死循环复现 |
| 1 | 假定初始化整组已加载Alpha，再令Beta快照/释放失败 | 先公开hover取得Alpha正租约，退役完整scan owner，同步Beta成员新增后才注入；实际Beta释放前Alpha refs1，单次换代/物理Worker峰值1/最终零租约原断言保留，控制1/1通过 |

Registry控制的首轮夹具误填4源（实际3）与随后误判hover错误码(-32803，实际沿原InternalError -32603)
均作为控制校准失败保留，不计产品修复。实际释放异常样本确认Beta物理路径及Alpha仍有1租约。
受控取消fixture使用AsyncLocalStorage绑定真实dispatch job；仅特定测试主动使已缓存checker重新构建，
再在真实binary binder中阻塞。其余fault默认行为及产品不注入此代码，不能作为真实UI卡死已修的证据。

### 实际发现的必要源码读取缺口

进一步检查读取失败返回内容，发现必要项目源码未加载时，SDK-full/partial均可返回缺成员的空列表且
isIncomplete=false。`required-source-public-red`2/2失败，不是更改测试期望即可修复。
现于现有`assertCurrentInputs`加owner-local已知失败守卫，明确-32803且无result。
不凭全局READY继续发布局部失败结果，也不因SDK不完整把其他模块关闭。

初版标志未区分Host版本：独立scope已不依赖坏文件时仍被旧失败拒绝。
`required-source-version-public-red-r2`确认真正冷Lazy依赖EIO已执行后，独立Clean请求被错误拒绝。
失败事实现绑定Host输入版本，prepare只在真实版本变化时让新Program重新尝试；相同失败版本仍拒绝。
`required-source-version-public-green`公开3/3通过：两个SDK域同版本重复拒绝、其他模块正常、
故障解除＋通知后恢复；第三例270层冷依赖失败→同owner独立scope成功→切回坏依赖再拒绝→
同根overlay移除依赖后成功；一Worker、无恢复重启，原磁盘源码未变。

SDK-partial不自动等于每份成员列表incomplete：恢复后的已知本地class可返回完整成员列表false，
而根只读状态仍partial；full SDK编辑后局部查询不续签根READY。首份补充测试混淆两层状态的失败保留，
现分别断言成员结果与根状态，依ADR0045/0059，不把SDK未知变成语言服务全局不可用。
新增`completion-required-source-failure.test.mjs`已进入canonical bundle层，条目397、bundle214。
TS主引擎仍是超500行迁移债，当前2799行，较父文件净减少52行；不宣称迁移债已清。

受影响12整文件`final-repair-focused`重新执行中。源码/测试已变化，前述2922失败结果只认证旧冻结输入；
随后须重新冻结、复测最终规模及完整check:fast。当前未提交、合并、部署，未更改默认预算、V8、超时或规模阈值。

## 最终source-fence冻结与复验

当前冻结`candidate-source-fence.json`：1131输入/5产物/73标准库资产。
相对SDK-query新增一个公开测试文件；产品只新增owner/Host版本读取失败守卫，
三个Worker产物变化，server/native与标准库资产未变。95/95受影响整文件通过；
再整理测试可读性、故障AsyncLocalStorage取消cell绑定与manifest显式归类，22/22通过，零skip/cancel/todo。

同条件最终普通三轮，`fence-final-series.json`12场结束；3轮不估p95/p99。

| 源数 | 操作 | 父中位/最大ms | source-fence中位/最大ms |
| --- | --- | ---: | ---: |
| 2048 | 初始化READY | 3478/3523 | 3461/3694 |
| 2048 | 首定义 | 150/212 | 126/126 |
| 2048 | 编辑后补全 | 398/402 | 180/196 |
| 2048 | 首详情 | 182/183 | 88/92 |
| 2048 | 重复详情 | 404/411 | 130/131 |
| 20004 | 初始化READY（原等待FAIL） | 23816/24241 | 22717/23338 |
| 20004 | 首定义（晚到READY后） | 1305/1378 | 1073/1089 |
| 20004 | 编辑后补全（同上） | 2352/2362 | 672/679 |
| 20004 | 首详情（同上） | 987/995 | 515/516 |
| 20004 | 重复详情（同上） | 3019/3127 | 997/1003 |

2048六场PASS；20K六场保留原20s初始化等待FAIL，晚到完整READY后的24个精确查询正确。
不将普通SDK-query和source-fence组混合中位，不把代码改动后的先前计时伪装本候选认证。
表中收益是此合成拓扑下的端到端实测；未逐阶段重剖，不能把版本间差值直接归给某一CPU段。
仍非Photos/API20、Windows、真实UI/耐久；20K初始化与约1s重复详情、首个全局引用长尾未闭环。

`fence-final-probe20004`独立插桩（整场原等待FAIL）实际模块预热1项目/54总源、补全3/56，
根完整READY覆盖20004源；四个精确结果。仅包裹既有getProgram返回，不额外构造Program；
它不是新建次数/AST解析总数，探针时延不计入普通统计。
`fence-final-program-observation-summary.json`及原始逐次数据、产物身份可复核。

最终全量独立运行`final-check-fast-source-fence.json/.log`，不能沿用上一轮2911/2922。
该轮在两项确定失败后14:26:41Z主动中断，exit-15，不是完整通过。
后继typed-refusal冻结及重新全量结果见[最终验证记录](2026-11-29-completion-final-validation.md)。

2026-11-30后继：typed-refusal完整门禁2923/2925，两个真实缺陷已通过公开RED/GREEN修复：typed拒绝与成功结果准入混用、取消诊断只读回滚制造overlay新代。扩大回归及最终候选重新认证中；旧门禁和性能证据不移作新版本全绿。详见[根因与验证记录](2026-11-30-completion-admission-and-rollback.md)。

2026-11-30最终候选admission-rollback：完整pnpm check:fast 2933/2933通过，零skip/cancel/todo，16:50:20Z–18:10:36Z，1135输入/5产物/73资产不变。公开修复、普通三轮2048/20004对照及未完成边界见[最终报告](2026-11-30-completion-admission-and-rollback.md)。前文各门禁与性能数字保留为各自冻结候选历史，不能混用身份；无提交、合并或部署。
