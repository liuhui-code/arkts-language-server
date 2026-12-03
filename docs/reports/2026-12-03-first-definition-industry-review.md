# 首次方法定义跳转：行业证据、Photos适配与验收方案

日期2026-12-03。本轮调研与方案分析，不修改产品、不部署、不合并。
证据根E=`.bench/first-definition-industry-20261203/`；当前产品候选仍为父47cad088叠加本地0062/0063/0064。

## 结论

主流方案是把项目/文件的可复用语义准备与点击查询分开：打开文件和后台任务建立输入图、AST、
定义映射或类型包，驻留状态和部分持久摘要减少重做；点击只补当前目标缺少的语义工作。
**不能证实“主流服务全冷首次方法都无延迟”**。准备可能耗时数秒甚至更久；
编辑器异步打开、后台诊断、长期会话和重开缓存使用户常在点击前已经付过这笔成本。
这是机制上的解释，不是用户感知的统计调查，也不是通用延迟SLA。

我们的2.27秒并非查名字慢。已有分段约63.15%在首次组范围/图证明/工作区准备，
29.05%在Program/checker，定义查找独占0.67%。推荐先消除/复用首次派生工作，再按近期文件需求
准备实际项目组；不把所有Program提前创建，不把额外工作藏进约103秒初始化后宣布查询优化完成。

## 资料身份与方法

Context7已对四个名称先调用resolve-library-id，均HTTP传输失败，未取得library ID/正文；
`context7-status.json`记录限制。随后读取官方文档及GitHub官方仓库固定源码。
以下是有意选择的可复核版本，不冒称2026最新发行版；TypeScript5.9.3是经典JS tsserver对照，
不把TypeScript7/native预览等不同实现的宣传速度套进本项目ohos-typescript4.9.5。

| 服务 | 固定版本/提交 |
|---|---|
| TypeScript | [v5.9.3 / c63de15](https://github.com/microsoft/TypeScript/commit/c63de15a992d37f0d6cec03ac7631872838602cb) |
| clangd | [LLVM20.1.8 / 87f0227](https://github.com/llvm/llvm-project/commit/87f0227cb60147a26a1eeb4fb06e3b505e9c7261) |
| rust-analyzer | [2025-09-15 / 05f8122](https://github.com/rust-lang/rust-analyzer/commit/05f8122972869e0e2426bed8cbaa241cc80a7f95) |
| gopls | [v0.20.0 / 2e31135](https://github.com/golang/tools/commit/2e31135b736b96cd609904370c71563ce5447826) |

`versions.json`及`verified-source-index.json`保存路径、URL、提交与内容SHA256。
当前官方设计网页是访问时文档，和上述固定源码分别标注；没有把失效路径/下载失败的正文当作已读。

## 一、各服务如何处理类似receiver.method的定义查询

### TypeScript：项目建立通常发生在open，定义查询仍负责补齐脏项目/缺失语义

固定源码调用链：`Session.getDefinitionAndBoundSpan` → 确定项目 →
`Project.getLanguageService` → `updateProjectIfDirty/updateGraphWorker` →
LanguageService `synchronizeHostData` → `GoToDefinition.getDefinitionAtPosition/getSymbol`。
后者用checker解析属性/方法符号，支持跨文件、别名和继承，不能降成字符串索引匹配。
见[session.ts:1634](https://github.com/microsoft/TypeScript/blob/c63de15a992d37f0d6cec03ac7631872838602cb/src/server/session.ts#L1634)、
[goToDefinition.ts:118](https://github.com/microsoft/TypeScript/blob/c63de15a992d37f0d6cec03ac7631872838602cb/src/services/goToDefinition.ts#L118)。

`openClientFileWithNormalizedPath`在open时分配配置项目、建立ScriptInfo并加载相关项目；
`updateGraphWorker`取得Program。LanguageService同步末尾调用getTypeChecker确保绑定；
相同host project version可直接返回。后台geterr继续计算打开文件的语义诊断，可能进一步暖化按需类型结果。
这些工作不保证全部完成在首次点击前，后续watch导致dirty时请求仍会同步。
见[editorServices.ts:4861](https://github.com/microsoft/TypeScript/blob/c63de15a992d37f0d6cec03ac7631872838602cb/src/server/editorServices.ts#L4861)、
[project.ts:1640](https://github.com/microsoft/TypeScript/blob/c63de15a992d37f0d6cec03ac7631872838602cb/src/server/project.ts#L1640)、
[services.ts:1702](https://github.com/microsoft/TypeScript/blob/c63de15a992d37f0d6cec03ac7631872838602cb/src/services/services.ts#L1702)。

本路径没有从.tsbuildinfo恢复可直接查询的驻留LanguageService Program；构建缓存、声明产物与
进程内Program不可混同。重启后仍需按Host输入建立语义对象。这里不声称任何TS项目引用/构建元数据都不复用。

### clangd：打开文件构建AST/preamble，定义使用AST，再以SymbolID补跨TU位置

`addDocument`调用TUScheduler.update；`locateSymbolAt`经runWithAST取得文件AST，
XRefs解析声明/方法，再用索引lookup补定义位置。方法分发及索引都已有官方回归。
见[ClangdServer.cpp:297/789](https://github.com/llvm/llvm-project/blob/87f0227cb60147a26a1eeb4fb06e3b505e9c7261/clang-tools-extra/clangd/ClangdServer.cpp#L789)、
[XRefs.cpp:332](https://github.com/llvm/llvm-project/blob/87f0227cb60147a26a1eeb4fb06e3b505e9c7261/clang-tools-extra/clangd/XRefs.cpp#L332)、
[方法调用与跨文件索引测试](https://github.com/llvm/llvm-project/blob/87f0227cb60147a26a1eeb4fb06e3b505e9c7261/clang-tools-extra/clangd/unittests/XRefsTests.cpp#L320)。

当前AST未建立时定义必须等待其更新，或返回相应失败；不能用补全允许旧preamble的策略推导定义也可读旧AST。
背景索引缓存.idx分片，重开先载入并检查失效，再索引需要更新的TU；FileIndex覆盖已编辑内容。
索引尚无其他TU定义时可能只能提供当前可知声明，不能将这种能力边界照搬为本项目完整结果成功。
见[调度设计](https://clangd.llvm.org/design/threads)、[索引设计](https://clangd.llvm.org/design/indexing)、
[Background.cpp:358](https://github.com/llvm/llvm-project/blob/87f0227cb60147a26a1eeb4fb06e3b505e9c7261/clang-tools-extra/clangd/index/Background.cpp#L358)。

**磁盘上的preamble不等于跨会话持久缓存。**此版本buildPreamble传空StoragePath构建，
底层默认生成临时PCH并拥有清理生命周期；不能声称重启加载.idx就已有当前TU的AST/preamble。
见[Preamble.cpp:663](https://github.com/llvm/llvm-project/blob/87f0227cb60147a26a1eeb4fb06e3b505e9c7261/clang-tools-extra/clangd/Preamble.cpp#L663)、
[PrecompiledPreamble.cpp:199](https://github.com/llvm/llvm-project/blob/87f0227cb60147a26a1eeb4fb06e3b505e9c7261/clang/lib/Frontend/PrecompiledPreamble.cpp#L199)。
特定编译参数下的modules/PCH缓存另算，不概括成所有clangd都无其他缓存。

### rust-analyzer：预热全局派生数据，方法体推断仍可能首次按需计算

请求从GlobalStateSnapshot的Analysis进入goto_definition，分类方法名后调用
resolve_method_call_fallback；Semantics分析所属函数体，SourceAnalyzer.new_for_body取db.infer(def)。
这与this.parseWant同属必须解析接收者类型/方法候选的场景，不能仅查同名文本。
见[request.rs:807](https://github.com/rust-lang/rust-analyzer/blob/05f8122972869e0e2426bed8cbaa241cc80a7f95/crates/rust-analyzer/src/handlers/request.rs#L807)、
[defs.rs:778](https://github.com/rust-lang/rust-analyzer/blob/05f8122972869e0e2426bed8cbaa241cc80a7f95/crates/ide-db/src/defs.rs#L778)、
[source_analyzer.rs:92](https://github.com/rust-lang/rust-analyzer/blob/05f8122972869e0e2426bed8cbaa241cc80a7f95/crates/hir/src/source_analyzer.rs#L92)。

固定版本默认cachePriming.enable=true；项目趋于静止时由后台任务计算crate DefMap、import map、
module symbols，并依依赖顺序调度。它不是预先推断全部函数体，所以预热后首个复杂方法仍可能慢。
Salsa维护依赖派生与快照；不能把后台prime_caches误称为已持久化完整语义数据库。
见[main_loop.rs:437/539](https://github.com/rust-lang/rust-analyzer/blob/05f8122972869e0e2426bed8cbaa241cc80a7f95/crates/rust-analyzer/src/main_loop.rs#L539)、
[prime_caches.rs:29](https://github.com/rust-lang/rust-analyzer/blob/05f8122972869e0e2426bed8cbaa241cc80a7f95/crates/ide-db/src/prime_caches.rs#L29)、
[架构说明](https://rust-analyzer.github.io/book/contributing/architecture.html)。
Cargo产物/宏服务可有各自缓存，本次没有实证一个重开后直接恢复所有Salsa推断的保证。

### gopls：打开文件触发后台诊断，包快照/导出数据复用，目标包仍按需type-check

Definition → NarrowestPackageForFile → MetadataForFile/TypeCheck → types.Info.ObjectOf → ObjectLocation。
选最小有效包变体；跨包方法所需的依赖类型可从导出数据载入，缓存缺失再检查依赖。
见[definition.go:30](https://github.com/golang/tools/blob/2e31135b736b96cd609904370c71563ce5447826/gopls/internal/golang/definition.go#L30)、
[snapshot.go:32](https://github.com/golang/tools/blob/2e31135b736b96cd609904370c71563ce5447826/gopls/internal/golang/snapshot.go#L32)、
[check.go:293](https://github.com/golang/tools/blob/2e31135b736b96cd609904370c71563ce5447826/gopls/internal/cache/check.go#L293)。

didOpen进入DidModifyFiles产生新快照，并启动诊断；请求仍会等待必要的初始metadata加载。
filecache按输入recipe摘要存导出类型、xrefs、methodsets等，不是永久保留所有包AST；
开文件诊断和后续相同快照可复用Package。磁盘命中不代表目标包语法/类型检查必然全免。
见[text_synchronization.go:217](https://github.com/golang/tools/blob/2e31135b736b96cd609904370c71563ce5447826/gopls/internal/server/text_synchronization.go#L217)、
[cache/snapshot.go:1179](https://github.com/golang/tools/blob/2e31135b736b96cd609904370c71563ce5447826/gopls/internal/cache/snapshot.go#L1179)、
[filecache](https://github.com/golang/tools/blob/2e31135b736b96cd609904370c71563ce5447826/gopls/internal/filecache/filecache.go)、
[实现文档](https://go.dev/gopls/design/implementation)。

## 二、四种冷暖条件不能混称首次

| 条件 | tsserver | clangd | rust-analyzer | gopls |
|---|---|---|---|---|
| 进程与业务缓存全冷 | open加载配置/Program/绑定，后续补类型工作 | 当前TU需preamble/AST，后台另建索引 | workspace/VFS/宏与派生数据加载，目标体推断可能冷 | metadata/go list、依赖与目标包类型准备 |
| 已有持久索引重开 | 无通用LS Program恢复；构建/声明产物另算 | .idx可恢复；当前TU AST仍需建立 | 不将Cargo产物等同全Salsa恢复 | 复用exports/xrefs/methodsets；验证key并加载metadata/目标语法 |
| 项目初始化后首方法 | 项目已建不等于未dirty/全部按需类型已计算 | LSP initialize不等于该TU已有AST | crate图/DefMap就绪不等于目标函数体已infer | metadata已加载不等于目标Package已TypeCheck |
| 文件打开/后台预热后 | 已有Program及诊断结果通常减少关键路径 | 读已建立AST，索引补位置；依赖变更可能重建 | 复用全局图和已有目标体推断，仍可能cache miss | 复用当前快照Package与依赖导出数据 |

各工具初始化事件含义不同，不能拿initialize响应对齐Photos严格semanticReadiness完成；
也不能把geterr之后的查询与Photos未准备组的首方法比较成语言/实现优劣。

## 三、有口径的延迟证据

没有找到四家在相同Photos拓扑/SDK/方法复杂度下的首次定义毫秒数，不给跨工具排名。
官方clangd文档称首次preamble可达数十秒、已有preamble的增量AST可亚秒；这是构建阶段描述，
不是go-to-definition的端到端承诺。
[gopls官方启动数据](https://go.dev/blog/gopls-scalability)明确测第二次打开、并等状态加载完成，
不能当成全冷首次点击。[固定gopls BenchmarkDefinition](https://github.com/golang/tools/blob/2e31135b736b96cd609904370c71563ce5447826/gopls/internal/test/integration/bench/definition_test.go#L29)
先等DoneWithOpen、再FirstDefinition预热、之后ResetTimer，测的是热查询。

本机低成本实测官方npm TypeScript5.9.3，gitHead与固定提交一致，tar包SHA512经registry元数据核验，
未执行安装脚本。Node20.19.5，真实独立子进程/tsserver协议，非LSP/Zed。
普通运行不开server详细日志；CLI禁用AutomaticTypingAcquisition，配置strict/ES2022/CommonJS/noEmit/types=[]，
避免研究夹具自动安装类型包。这是明确配置的机制对照，不冒称某个真实编辑器的全默认产品测试。
每个规模三个条件、每条件三轮，共18个普通会话、36次精确定义验证。
目标是跨文件继承方法：main.ts的Picker extends Base调用this.parseWant，定义在base.ts；
其余是无关外部模块，tsconfig将它们全部纳入项目。projectInfo中2048/30000项目文件，
另63个标准库源码及1个配置条目；不能与Photos实际Program只有87项目文件混为一谈。

| 项目源码 | 首次查询条件 | 首查RTT中位/最大ms | 点击前已付的准备时间，中位ms |
|---:|---|---:|---|
|2048|新进程立即发送open与definition|1480.46 / 1548.56|请求自身包含尚未完成的启动/open等待|
|2048|open后status屏障，再首次definition|185.01 / 236.00|open→status 1368.45|
|2048|open后geterr完成，再首次definition|8.96 / 9.24|open→status 1353.67；geterr 205.98|
|30000|新进程立即发送open与definition|6740.24 / 7066.37|请求自身包含尚未完成的启动/open等待|
|30000|open后status屏障，再首次definition|1834.23 / 1898.47|open→status 6728.37|
|30000|open后geterr完成，再首次definition|7.57 / 8.28|open→status 6797.02；geterr 1851.24|

最后一行从open发送到首个答案中位8647.33ms；7.57ms不能称整个首次使用只需7.57ms。
三个中位数不是同一轮，不能把列中位数相加伪造总中位数；总量直接取逐次原始记录。
OS页缓存未清，所有进程新建但不是机器物理全冷。只有三个样本，不报P95/P99。
status只返回版本，作为open已处理屏障；不是另一次语义预热。
geterr完成意味着诊断处理已发生，其成本可能包含图同步，不全部命名为checker暖化。

普通结果来自`ts-ordinary01`，服务器未开详细日志。辅助详细日志对照单列：
最初仓库内夹具混入父目录依赖；随后隔离到临时目录，并增加复用既有夹具的无写入对照。
详细日志仍观测到wildcard目录通知、projectStateVersion推进和图同步，影响首查/紧随重复的排队；
底层通知成因未定，不能说全部源于真正内容变化，也不能断言普通运行的每次慢点都同源。
原有45个辅助会话/90个正确查询保留，不以它们的较高日志开销取代普通计时。
所有生成源码经结束后逐文件核验。不得关闭watch或改掉正确性合同来制造快数字。

本机无Go/gopls；rust-analyzer只有缺组件的rustup代理；Apple clangd21与固定LLVM20源码身份不同。
本轮未运行它们的同版本基准，不填未经测量的毫秒数。

## 四、本项目的优先方案（建议，未实施）

### P1：先补齐首次派生状态的所有权和复用

沿用SemanticGroups、ProjectOperationScopes、ScopeDependencyGraph及ADR0064的输入版本；
在初始化已有成员/角色/依赖遍历中维护规范化路径ID、全局名称影响摘要、组根与反向影响关系，
将纯派生选集挂在原图/配置/成员owner上。按组根版本、图/角色/绑定版本、SDK配置身份消费，
使首次活跃组尽量组合已有摘要，而非再次把大范围路径归一化、收集全局域、建立临时Set/Map。

不能只缓存valid=true或把一次strict初始化直接变成永久物理有效；要分清可复用的数据与本次发布资格。
复用已有闭合域/输入凭据，已知变化沿delta传播，opaque/未知边界保留安全回退。
同字节打开/重开按ADR0035保持可复用语义输入；旧请求、overlay权威及已发handle仍应失效。
不新增一套全局缓存epoch把现有增量重做一遍。

实测支持：首次范围769ms、图/绑定378ms、其余准备572ms是优先审计范围；
不是声称这些都能完全免除，更不能把诊断占比乘普通2267ms承诺具体收益。

### P2：为近期文件需求准备项目组，独立于全局READY

didOpen/近期前台需求记录原稳定组的准备意图；LSP didOpen不等于真实活跃标签，
只能结合已有近期性启发式，不能假称协议给出了活动编辑器信息。
目录/配置/SDK与成员输入已同步后，通过现有worker调度和coordinator准备这个组的真实Program/checker。
SDK-partial但已证明可用的局部能力可以准备，保留真实partial报告，不等全局READY也不伪造READY。

同一组、同一输入及Worker世代只执行一次，foreground加入相同任务而非再建LS；
准备数据归SemanticGroups/coordinator，WorkerProjectPreparation继续管理原项目/世代准备，
不再复制一套Supervisor、恢复预算或通用状态机。等待者独立取消，过期输入/旧世代不能提交。
后台预热遵守原前后台优先级、mutation屏障、背压及半开恢复规则，不用诊断取消域驱逐健康前台。
同步编译不能被调度器抢占的限制仍在；预热另一个组可能阻塞新前台，所以不为每个didOpen排长构建队列。
沿用prepare1800秒、业务30秒与原恢复窗口/次数，不借预热重设期限、无限续期或补充恢复预算。

这借鉴clangd按打开TU准备、tsserver open建项目、RA预热派生数据和gopls打开后诊断，
不复制其允许旧补全preamble、部分索引声明回退等与本项目合同不同的细节。

### P3：拆Host首次输入获取，复用已取得的输入与路径事实

Program686.6ms/checker104ms中，源码创建只有57.7ms；不能把全部都叫重复解析。
审计新组Host获取已有SDK/标准库快照、相同解析namespace内的路径规范化与绑定数据时的重复工作，
复用原输入owner，保持实际新读窗口、路径边界、SDK/配置/命名空间变化和最终发布检查。
仍未取得合法快照的依赖正文不能凭空免读；本轮未逐文件确认87个项目文件的读入/解析归属，
不能假设其中另外86个都尚未读过，也不能预先把它们称冗余SDK解析。
不共享不同组的可变Program/checker，不序列化私有AST来制造持久缓存。

### P4：持久摘要作为后续方向，当前不启动新存储路线

gopls能持久化Go类型导出摘要，是其编译器接口和包模型支持的结果。
本项目现有native索引不是TypeScript接收者/重载/合并声明的完整语义数据库，
不能直接按名称返回位置替换编译器。新持久语义资格需要版本、SDK/编译选项、内容/解析依赖、
schema/producer及崩溃恢复设计；不是本次2秒首查的最小优先解。

## 五、是否只是把成本挪到103秒初始化

如果把约1.72秒范围准备与0.79秒Program/checker直接串行塞到初始化末尾，
就可能多出对应工作；诊断区间也不提供当前普通初始化会增加多少的精确预测。
为全部组预建成本与常驻内存还会继续增长，因此不推荐这条做法。

P1优先融合/复用已有初始化遍历，减少总工作，但额外索引维护、内存和失效复杂度不为零，必须实测。
P2放在近期文件打开后的可取消任务，不把它变为全局准备终态的硬门闩；
它可能改善点击时延，却未必缩短open→首个可用答案。若点击没有任何预热提前量，仍要等剩余构建，
不能承诺已经低于1秒。只有P1/P3的实质减工及实测才支持立即点击也达标。

内存提前支付、CPU竞争与旧任务结清都要记录；共享SDK AST不等于Program零内存。
沿用正常lease/dispose与用户显式预算，不恢复默认4GiB/2GiB停线，也不新增隐含组数量上限。

## 六、ADR与实施顺序

1. [0019](../adr/0019-stable-programs-and-request-inputs.md)决定1/2/4的稳定组、长期LS、打开组优先
   是基础；当前SDK-partial分支只建scope元数据，确实未完成那个组的Program。
   不能说“有ADR所以首次已经预热”。若改初始化完成/全组准备口径，必须明确修订决定4，不能默改。
2. [0029](../adr/0029-opt-in-rss-memory-budget.md)取消默认RSS预算，不能沿用0019历史4096MiB值。
3. [0062](../adr/0062-cold-worker-preparation-admission-and-deadlines.md)与0020/0031约束准备、
   取消及恢复；预热不能再导致业务冷构建误入30秒、后台抢半开或旧回调污染下一请求。
4. [0064](../adr/0064-committed-input-query-consistency.md)允许按已提交输入复用，不能跨await保留
   同步验证上下文；异步准备每次进入真实执行时重新绑定当前owner/输入，结束时核验原资格。
5. 先对P1建立公开RED/GREEN：首次同组准备次数/无关成员路径操作下降而结果不变；
   再接P2单任务共享与事件竞态；最后基于剩余profile做P3，不先开P4大重构。
   本文是建议，没有改变ADR状态或伪造Accepted记录。

## 七、真实Zed小于1秒的验收口径

- 固定真实隔离Photos29995生产源码、原文件parseWant48:37→68:10–68:19、SDK24/项目20partial、
  Node、server/Worker/native/launcher/扩展哈希；不换小项目、不换SDK、不先做一次相同定义暖缓存。
- 分四类独立会话：C0新进程+全新产品索引；C1已有完整索引重开新进程；
  C2严格项目准备结束后打开文件并立即首方法；C3打开/自然后台准备后首方法。
  C0/C1不清系统页缓存，记录该限制；不得把C3的好成绩替代C2或把C0等待排除。
- 每类先5个独立会话校准，逐次报告中位/最大及超过1秒的次数，不以小样本报P99。
  后续样本量预先固定；1秒是本次首次方法目标，500ms不是新的硬门禁。
- 同时记录启动→项目准备、didOpen→该组能力可用、**实际点击→正确目标应用**、
  LSP请求发出→响应、首次与紧接重复。等待预热、排队、业务执行和UI应用都算对应端到端时间，
  不靠延后计时起点、静默空结果或更长超时换绿色。
- 通过request ID、输入版本、组/Worker世代对齐时间线；记录组选择/Program/checker构建次数、
  文件访问和最终核验，以及Node/原生索引/Zed的资源与恢复原因。Worker线程不重复累计进程RSS。
- 如Zed没有点击意图与响应应用时间戳，先提供获准的测试构建/观测点；仅服务日志只能证明LSP阶段，
  不能把它叫真实UI低于1秒。工具权限不足如实未覆盖，不用协议重放替代点击。
- 正确性覆盖跨文件继承/别名/重载、ambient变化、编辑撤销/重开、SDK/config变化、未知边界、
  准备期间输入变化/单等待者取消/旧世代迟到及失败重试；原始current版本必须精确、单一终态。
  完整引用/重命名现有限制单列，不当作定义成功或预热成功。
- 同条件串行A/B比较初始化与open→首个可用答案，报告是否只是成本前移；
  不能仅展示点击快而隐藏初始化变慢。原约103秒仍为独立性能债，不因首查达标而关闭。

## 复现与保留证据

`typescript-package-identity.json`记录npm gitHead、SHA512及两个server文件哈希；
`ts-ordinary01/results.json`、各会话wire.ndjson与`ts-summary.json`保存普通逐次结果。
`ts-mechanism01`、`ts-isolated01`、`ts-stable01`保存全部辅助详细日志和原有环境干扰。
`ts-fixture-postflight.json`核对所有生成源码；脚本均只操作隔离证据/临时项目，不运行安装脚本。

```sh
python3 .bench/first-definition-industry-20261203/fetch-typescript-package.py
node .bench/first-definition-industry-20261203/tsserver-first-definition-isolated.mjs
node .bench/first-definition-industry-20261203/tsserver-ordinary.mjs
python3 .bench/first-definition-industry-20261203/analyze-ts.py
```

使用Node20；包和默认输出目录需尚未存在，已有证据不覆盖。当前环境可用TS_FIRST_OUTPUT选择新输出名；
ordinary脚本复用已建立ts-isolated01/fixtures.ndjson中的临时项目。三个条件按round交错串行，
每会话60秒仅是研究驱动保护，不是本产品超时策略。当前所有研究进程正常退出，未触发保护。
`postflight.json`记录1155个既有候选输入及全部10个CJS未变；没有重跑或冒认新的完整仓库回归。
