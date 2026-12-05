# Program未覆盖目标时的项目选择、准备与期限：上游源码调研

日期：2026-12-04。本仓库基线 main `bb795db41484d95825c81e2e416ce9cffe8f5672`。
问题以[实际覆盖/全root冷更新复现](2026-12-04-program-coverage-and-original-scope-deadline.md)为准：SDK-only Program不含Target、配置图不完整令稳定组不适用，普通definition内扩张全root并受30秒业务监督。**本轮只调研、隔离对照和建议；无产品修改、部署、30K或日常Zed操作。**

后续按用户重点深入的[逐模块资格、配置发现及全局影响评审](2026-12-04-module-qualification-and-discovery-industry-review.md)，已新增独立A/故障B/依赖C、SDK/ambient反例和配置新建恢复的官方工具对照；不再仅停在准备期限交接。

## 结论与优先级

最有用的共同机制是：**先决定目标文件的真实语义归属和本次所需范围，再取得该模型的当前版本；未取得时按该范围加载/准备、明确降级或报错。** 不把一个SDK Program的存在或LSP初始化完成当作目标已覆盖，也没有证据表明这四者普遍采用“找不到模型就构建整个工作区，30秒后杀Worker”的统一逻辑。

但必须反证过度概括：tsserver仍可能在open或业务请求内同步更新Program；clangd可为请求重建被驱逐的当前TU AST；gopls查文件元数据也可能同步触发加载。**不是所有上游都把所有冷工作移出RPC，或保证首次查询无等待。** 关键差别是范围/owner和失败边界；它们的请求取消/运行模型也与本项目同步JS Worker不同。

本项目推荐顺序：

1. **P0：补齐实际scope准备交接。** 保留未知边界下的完整范围，但不让尚未建立的原root范围在30秒业务里隐式冷建。稳定组用原prepareDocument；无组时显式准备实际合法范围，复用现有项目/世代owner及1800秒实际prepare截止。修正期限归属不等于加速全root构建。
2. **P1：缩小配置故障的资格影响范围。** 在证明独立unit及全局影响边界后，让健康目标仍可使用自己的模型；这是避免无关30K全root成本的实质优化。不能直接复制inferred/detached机制，把ArkTS文件随意当独立TS项目。
3. **完整引用/重命名另保留完整搜索资格。** 局部定义可用、模型含目标、某次结果为空，都不能代替完整范围/版本/覆盖证明。

原建议“共享一次prepare”仍可采用，但需以上收窄；不引入通用引擎重写，不改变普通30秒、恢复窗口/3次预算，不通过延长所有查询或伪造READY掩盖问题。

## 资料来源与固定身份

已先依Context7流程对TypeScript、rust-analyzer、gopls发起三次resolve；全部HTTP传输失败，未取得可用library ID，**没有假称query-docs成功**。随后改读官方页面、官方仓库固定提交。clangd直接使用官方设计/源码，不超过Context7单问题调用上限。

本地证据 E：`.bench/program-coverage-industry-20261204/`。`versions.json`保留本次默认分支的提交/时间；`sources.json`、`extra-sources.json`、`tail-sources.json`保留成功下载与404；`verified-sources.json`核对实际字节SHA256及行数。固定快照不是声称某发行包等于今天主线。

| 对象 | 本轮实际采用的固定源码 | 选择/限制 |
| --- | --- | --- |
| 经典tsserver | **TypeScript v6.0.3，`050880ce59e30b356b686bd3144efe24f875ebc8`**，2026-04-15 | 当前main `e2be4a6d…`及最新release v7.0.2已不是旧目录布局，所请求的src/server旧路径404；不能拿旧路径冒称7.x现行实现。本项目官方编译器适配是4.9.5-r10的JS LS，故以仍可比的经典6.0.3审查，并用其官方包实跑。**未审计7.x新实现**。 |
| clangd | llvm main **`53fd54a98963b76a6bb153e12d4edf1425ce1ec2`**，2026-12-04 | 实际阅读TUScheduler、ClangdServer、GlobalCompilationDatabase、XRefs及Cancellation；未构建/运行此LLVM快照。 |
| rust-analyzer | master **`8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4`**，2026-12-03 | 实际阅读文件/crate关联、detached建图、workspace加载和请求调度；旧dispatch路径404后定位到handlers/dispatch.rs。未运行该快照。 |
| gopls | golang/tools master **`152e83c8bdcacaaf0c4d65b6a544d1550de56a25`**，2026-12-03 | 实际阅读snapshot/load/check、view选择、定义/引用与memoize；未安装Go或运行gopls。 |

当前官方说明：[tsserver项目系统](https://github.com/microsoft/TypeScript-wiki/blob/main/Standalone-Server-%28tsserver%29.md)、[clangd编译命令](https://clangd.llvm.org/design/compile-commands)、[clangd线程与请求](https://clangd.llvm.org/design/threads)、[rust-analyzer架构](https://rust-analyzer.github.io/book/contributing/architecture.html)、[gopls工作区](https://go.dev/gopls/workspace)、[gopls实现](https://go.dev/gopls/design/implementation)。其中gopls实现概览标注2024年主要更新，本轮具体机制以固定源码为准，不把页面抓取日期当设计发布日期。

## 四者对照：不是相同形式的“完整回退”

| 问题 | tsserver 6.0.3 | clangd固定快照 | rust-analyzer固定快照 | gopls固定快照 |
| --- | --- | --- | --- | --- |
| 模型归属 | 配置/外部/inferred project及ScriptInfo的containingProjects；dirty时先更新选中project | 当前打开文件的ASTWorker、文件版本与实际compile command | VFS FileId、file→module→crate关系；CrateGraph是输入，HIR按需派生 | URI→View/Snapshot→metadata所属package→所选包的CompiledGoFiles及types |
| 不含目标/无归属 | 检查configured project/references/ancestor；orphan可加入inferred project并updateGraph | 未addDocument直接InvalidParams；已打开但无CDB可构造文件级fallback命令；无有效AST则报错 | 已登记detached文件可建单文件crate+sysroot；普通未归属文件不保证自动有crate/完整语义，可能无导航 | 缺包元数据时fileLoadScope(uri)加载；仍无包则明确no package metadata，不自动类型检查全工作区 |
| 一个错误的影响 | 单独记录配置诊断，尽量继续project；独立project不共享一个全局ready位 | 通常影响使用该命令/TU的AST；错误命令可通过借用命令影响其他文件，不能保证绝对隔离 | 多linked project结果可分开；但同Cargo workspace根失败可影响多个crate，reload还可能保留旧图 | 可保留已加载包和错误诊断；go.mod/view加载失败可能影响该build范围，非绝对单包隔离 |
| 首次定义 | 取得目标project的LS，必要时同步构建/更新Program | 等当前文件排队操作，取得/重建其AST，再用AST+index导航 | 在Analysis快照上按需解析/推导，缺crate不能凭空补完整语义 | 先选含该文件的最窄非ITV包、类型检查，再查对象定义 |
| 全局范围 | 跨项目引用/重命名另遍历相关project；定义不自动全盘扫描 | 引用/重命名依赖索引；索引可能不完整，非本仓库“完整结果证明”合同 | SearchScope按可见性、crate及反向依赖扩展，前提是实际crate图 | 引用另取workspace metadata/反向依赖，在该文件的default build里搜索，不覆盖所有GOOS/GOARCH |

## 1. tsserver：Project Service是本项目最直接的参照

固定源码位置：

- [Session.getFileAndProjectWorker:2327](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/server/session.ts#L2327)先使用指定project或ensureDefaultProjectForFile；[getDefinition:1612](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/server/session.ts#L1612)调用该project的LS。
- [Project.containsScriptInfo:1291](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/server/project.ts#L1291)检查显式root或实际Program中对应resolvedPath；单纯同目录不等于属于该Program。
- [configured归属检查:4640](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/server/editorServices.ts#L4640)使用containsScriptInfo；[orphan分配:2241](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/server/editorServices.ts#L2241)把文件加为inferred root，随后updateGraph。inferred project可按目录/root或配置合并，**不等于永远一个文件一个Program**。
- [getLanguageService:959](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/server/project.ts#L959)同步dirty project；[updateGraphWorker:1661](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/server/project.ts#L1661)取得新Program并比较oldProgram/结构复用、维护缺文件watch和resolution cache。

因此“已有一个SDK Program”不是导航资格。目标可加入正确configured/inferred模型，编译器仍可能冷建它，但不会因为另一个模型不含目标就必然把整个磁盘工作区变成同一个Program。

**准备/取消/期限**：Project Service可以在open和请求内更新图，不是本仓库那样统一独立prepare操作。Session [3822–3831](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/server/session.ts#L3822)绑定/重置请求取消ID；实际Node入口的[cancellation pipe实现](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/tsserver/nodeServer.ts)和已校验发布包`lib/_tsserver.js:577–612`支持每请求pipe。同步长任务仍可能等待协作检查，冷更新仍可能慢。所读路径没有本项目“30秒后杀语义Worker/累计3次”的策略；编辑器自身的取消、进程重启是另一层，未由此排除。

**失效**：project dirty、Host版本、配置/缺文件/目录watch及resolution cache决定更新/重分配；LS自己的[synchronizeHostDataWorker:1701](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/services/services.ts#L1701)维护当前Program。不能把含目标的旧Program视作当前字节/配置仍有效。引用在[Session.getPerProjectReferences:712](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/server/session.ts#L712)按相关项目查询，不使用一个全局READY许可代替搜索范围。

### 官方包的低成本同输入对照：已执行

仅下载官方npm TypeScript6.0.3到E隔离目录，校验tarball SHA512；package gitHead与上面源码一致。无npm install/postinstall、无日常安装变更。每场景新tsserver进程，真实**tsserver公开JSON行输入/Content-Length输出**，不是LSP或Zed。Node20.19.5，完整wire、stdout、verbose log、输入快照及源码hash保存。

固定Target.ts、version对应的同字节文本、同位置method定义；先openExternalProject建立仅1个SDK声明的模型，公开projectInfo确认不含Target；再open Target，立即definition、重复definition、最后projectInfo。没有先拿目标projectInfo预热。四场景均同时保留broken目录的坏配置。

| 配置对照 | 目标实际归属 | 紧随open的定义往返 / 重复ms（单样本） | 结果 |
| --- | --- | --- | --- |
| 正常files包含Target | healthy/tsconfig.json | 869.17 / 6.18 | 精确method；broken源码未进入目标project |
| healthy配置仅包含SDK、排除Target | `/dev/null/inferredProject1*` | 937.83 / 7.41 | 精确method；SDK-only external模型仍只有1文件，verbose log:1293–1295 |
| healthy配置引用坏项目 | healthy/tsconfig.json | 745.76 / 10.08 | 精确method；独立configFileDiag报告引用project缺composite，不能假称本例验证所有依赖故障 |
| healthy配置本身语法非法 | healthy/tsconfig.json | 748.19 / 10.58 | 容错配置继续建模型，精确method；同时报告1005/1328配置诊断 |

8/8定义精确；4进程最后正常exit0。时延包括open尚在处理时的排队/模型准备，不是孤立checker时延、不是中位数或与ArkTS同SDK可比的性能指标。projectInfo的fileNames来自实际Program并可能附加config文件，**其总条数不是纯SourceFiles计数**；这里用它证明Target的归属，且通过源码排除“目录里有就算覆盖”。坏配置仍保留configured project的事实也反证“任何坏配置都自动转inferred”的错误说法。

证据：`E/tsserver-comparison-1/execution.json`、每场景`wire.ndjson/tsserver.log/inputs`；`typescript-runtime-identity.json`保存134项文件哈希和官方tarball完整性。

补充owner边界对照`E/tsserver-owner-boundary-1`：排除Target时自动选择inferred仍正确；若客户端**显式指定不含Target的SDK-only project**，该请求返回`Could not find source file`错误，不自动把SDK项目扩成全工作区。随后不指定错误project的定义又正确返回，进程exit0。此控制的首查1057.86ms、重复6.16ms，仍是含open准备的单样本，保留超过1秒事实；不能从前四例挑数承诺行业首查总低于1秒。指定project是一种客户端/适配层责任边界，不能声称tsserver所有入口都预先校验并修复归属。

## 2. clangd：当前TU的模型，不能照搬成ArkTS单文件语义

- [ClangdServer.locateSymbolAt:809–818](https://github.com/llvm/llvm-project/blob/53fd54a98963b76a6bb153e12d4edf1425ce1ec2/clang-tools-extra/clangd/ClangdServer.cpp#L809)经runWithAST处理当前文件；[TUScheduler:1742–1754](https://github.com/llvm/llvm-project/blob/53fd54a98963b76a6bb153e12d4edf1425ce1ec2/clang-tools-extra/clangd/TUScheduler.cpp#L1742)对未addDocument的文件直接InvalidParams，而不是创建整个项目AST。
- [ASTWorker.update:864–910](https://github.com/llvm/llvm-project/blob/53fd54a98963b76a6bb153e12d4edf1425ce1ec2/clang-tools-extra/clangd/TUScheduler.cpp#L864)取得此文件compile command，可借已包含它的文件命令，否则用fallback。命令/文本变化使缓存AST失效。
- [runWithAST:974–1014](https://github.com/llvm/llvm-project/blob/53fd54a98963b76a6bb153e12d4edf1425ce1ec2/clang-tools-extra/clangd/TUScheduler.cpp#L974)先检查取消，取AST缓存；没有则尝试用当前FileInputs/preamble重建该TU；仍无AST则明确invalid AST。它并未保证“所有准备都不在读请求里发生”。
- [preamble兼容/重建:1060–1090](https://github.com/llvm/llvm-project/blob/53fd54a98963b76a6bb153e12d4edf1425ce1ec2/clang-tools-extra/clangd/TUScheduler.cpp#L1060)检查兼容性后复用；[GlobalCompilationDatabase](https://github.com/llvm/llvm-project/blob/53fd54a98963b76a6bb153e12d4edf1425ce1ec2/clang-tools-extra/clangd/GlobalCompilationDatabase.cpp#L786)缓存、查找/广播命令变化。

无CDB通常能用简单fallback command处理玩具文件；**已有但完全非法的命令并不保证自动降级成功**，可没有有效AST。错误/借用的头文件命令还可能影响多个TU。并非坏配置永不牵连他人。

**调度/取消/期限**：per-file队列保留写读顺序，弃取消读、合并部分过期写；线程池/并发资源仍共享，不等于进程级隔离。源码的scheduleLocked deadline是更新debounce/何时运行，不是“编译30秒就杀进程”；isCancelled是任务Context上的标志检查。completion可使用现有preamble而不等最新AST，其一致性取舍不能直接套用到本仓库的精确定义/新鲜度合同。

**全局能力边界**：定义用当前TU+index，引用可借全局索引；索引完整性、位置限制等不是本项目完整引用的形式证明。不能因为TU导航可用，就宣布整个工程引用/rename完整。本轮无clangd二进制对照时延，官方文档对慢冷preamble的描述也未当作本项目测量。

## 3. rust-analyzer：crate归属先于HIR推导，detached有明确语义

- [handle_goto_definition:837–853](https://github.com/rust-lang/rust-analyzer/blob/8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4/crates/rust-analyzer/src/handlers/request.rs#L837)先把URI转FileId/位置，再向Analysis快照查询；[from_proto.file_position:75](https://github.com/rust-lang/rust-analyzer/blob/8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4/crates/rust-analyzer/src/lsp/from_proto.rs#L75)排除文件可返回None。**VFS存在不等于属于某crate**。
- [Semantics.file_to_module_defs:2130](https://github.com/rust-lang/rust-analyzer/blob/8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4/crates/hir/src/semantics.rs#L2130)查实际模块归属；[goto_definition:63起](https://github.com/rust-lang/rust-analyzer/blob/8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4/crates/ide/src/goto_definition.rs#L63)按需解析、附edition、语义分类，不把全局ready作为查询门闩。没有归属可能缺少导航结果，不保证任意孤立文件都能解析跨crate符号。
- [ProjectWorkspace.load_detached_file:557–640](https://github.com/rust-lang/rust-analyzer/blob/8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4/crates/project-model/src/workspace.rs#L557)区分Cargo脚本与detached文件；[detached_file_to_crate_graph:1477](https://github.com/rust-lang/rust-analyzer/blob/8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4/crates/project-model/src/workspace.rs#L1477)显式把文件登记为crate root并接入sysroot。它是有语言定义的模型，不是“任意未知文件当完整项目”。

**失败隔离有边界**：reload按linked project分别保存Result，部分失败时可使用成功项目；但[reload:475–486](https://github.com/rust-lang/rust-analyzer/blob/8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4/crates/rust-analyzer/src/reload.rs#L475)在已有workspace且新加载失败时，可能保留原workspace/图，不切入新坏图。这个可用性取舍**不能照抄为本仓库在配置变化后继续发布旧资格**。一个Cargo workspace根加载失败也不等于能逐crate全部隔离。

**调度/取消/缓存**：[AnalysisHost.analysis/apply_change:193–202](https://github.com/rust-lang/rust-analyzer/blob/8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4/crates/ide/src/lib.rs#L193)获得快照、变更触发取消；[handlers/dispatch:255–273](https://github.com/rust-lang/rust-analyzer/blob/8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4/crates/rust-analyzer/src/handlers/dispatch.rs#L255)在任务池执行快照查询，取消后按方法决定重试/返回；当前[main_loop:1409起](https://github.com/rust-lang/rust-analyzer/blob/8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4/crates/rust-analyzer/src/main_loop.rs#L1409)定义/引用等标为NO_RETRY，不能统称自动重放。Salsa按实际输入依赖维护派生；不是数据库里有FileId就有预建的全工程HIR。所读定义路径没有30秒退出Worker策略，查询取消/构建脚本/宏进程故障不是同一层。

**全局查询**：[SearchScope:147–201](https://github.com/rust-lang/rust-analyzer/blob/8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4/crates/ide-db/src/search.rs#L147)依据可见性、crate和反向依赖扩范围；detached模型只能在其已知图里回答，不能承诺找出未加载外部crate全部引用。未实跑RA，不报数字。

## 4. gopls：文件归属和按包加载最接近“无模型”的对照

- [Session.SnapshotOf:364–428](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/cache/session.go#L364)按文件找相关View；必要时等待加载并查所属包，最后可选一个View供后续command-line-arguments包处理。**这个最后选择View不等于对该View所有源码类型检查**。
- [Snapshot.MetadataForFile:700–786](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/cache/snapshot.go#L700)先查元数据中该URI所属包；无包或被标需加载且非unloadable时，执行`fileLoadScope(uri)`，取消不能登记为成功加载。ad-hoc view为避免加载次序不一致，先awaitLoaded。
- [NarrowestPackageForFile/selectPackageForFile:35,87–107](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/golang/snapshot.go#L35)选择含该文件的最窄非ITV包，TypeCheck该PackageID，再确认pkg.File(uri)。仍无元数据则明确错误，不永久伪造成功；[Definition:29–35](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/golang/definition.go#L29)走该路径。
- [check.go:366–408](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/cache/check.go#L366)依赖import失败通常记录类型诊断，取消才中断整次操作；这支持坏包下的部分语义，但不承诺任何坏包都能回答所有跨包问题。

**共享/期限**：[acquireTypeChecking:233–259](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/cache/check.go#L233)同snapshot共享活动type-check batch并引用计数释放，按PackageID合并工作；不是以“同root”合并所有不同目标需求。[load.go:126–138](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/cache/load.go#L126)对可能挂住的外部packages.Load/go命令设置**10分钟加载兜底**，返回context错误，非杀整个LSP，也不是所有查询都给10分钟。本仓库不复制这个数值，继续用户已定1800秒prepare/30秒业务。

[memoize.Promise.Get:141–166](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/util/memoize/memoize.go#L141)允许等待者独立取消，**全员取消会取消底层计算，后来可再试**。这与ADR0062项目拥有的有限prepare在全员等待取消后继续执行不同，不能机械替换本项目owner策略；共享结果也必须有正确snapshot/包键。

**失效/恢复**：[Snapshot.clone:1559起](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/cache/snapshot.go#L1559)复用未变状态，配置/包变化失效相关metadata/依赖；[1699–1710](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/cache/snapshot.go#L1699)重初始化清unloadable，使修正后的文件可重新加载，而非一次无包就永久失败。普通body编辑不必清全部负状态。大workspace配置变化仍可能广泛失效，不能宣传绝对局部。

**全局查询**：[references.go:274–325](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/golang/references.go#L274)另算workspace包及reverse dependencies。官方说明搜索文件的default build，不穷举全部平台build；这与本项目完整输入/覆盖证明不是同一承诺。没有gopls实测时延，不把源码结构当性能数字。

## 与本项目ADR的取舍：保留什么、必须补什么

| 决策 | 本轮建议 |
| --- | --- |
| 0062 项目/世代owner、独立等待取消、实际prepare1800、业务30、恢复预算 | **保留。** 扩充它拥有的需求为“实际查询scope未准备”，不只root报告结清；源/配置/Worker变化撤销相应任务。不得全员取消就危险中断原地编译同步，也不照搬gopls Promise的所有生命周期。 |
| 0064 默认提交输入、strict-disk、最终发布围栏 | **保留。** 模型/覆盖收据只借用驻留状态，不赋予永久新鲜度；不能照搬RA的失败配置保留旧模型并直接发布。 |
| 0065 真实group prepare、false=无适用组且不缓存为模块失败 | **需补决定。** false不代表根模型已热；增加清楚的no-group → scope需求交接。禁止私下将现有prepareDocument变成全root回退并返回组成功；新scope准备在同owner中有独立明确的范围/成功回执。 |
| 0066 辅助高亮/inlay冷态null、热态有实际驻留提示、不抢半开 | **保留。** 冷辅助兴趣不创建scope任务；显式导航或既有后台恢复准备完成再正常提供热结果，不以空/null冒充完整定义/引用。 |
| 0019 长期Program、未知边界完整安全范围 | **保留。** 避免把全root冷工作归到30秒不意味着删除全root合法fallback。逐unit资格要证明ambient、barrel、全局声明、包身份及未知边界的影响后再收窄。 |

上述0062/0064/0065/0066仍为Proposed/授权实施，不伪造Accepted或独立审阅。本轮没有更新其决定文本；后续实施需先明确补充0065及交叉引用，而非借调研宣称已批准新增合同。

## 最小可行方案（建议，未实施）

### P0：先闭合已证实的计时/交接漏洞

1. 保留既有成员目录/组派生，在当前输入上确定`root/组/原scope + 目标URI + 所需能力`。父端hint不作权威，Worker须确认真实owner。必须区分合法缺文件、无归属、只未构建、已覆盖但输入失效、原范围需扩大，不能全部回成一个no-ready。
2. 真实组沿原prepareDocument；无组而合法查询只能依赖原完整范围时，转交给**同项目/世代owner**的一次实际scope准备。成功须实际Program/checker存在、包含目标且采用计划的合法范围，随后当前输入/排除/发布核验仍执行。不能只取SDK-partial报告或只检查hasProgram。**覆盖准入应读取原owner已经观察的Program/范围元数据，不能为检查覆盖先调用会同步编译的service.getProgram()，否则冷工作仍被偷偷做进业务时钟。** 记录随Program/owner释放，不保留无限历史；热查询不重新复制全成员Set。
3. 范围准备使用既有1800秒实际执行监督，普通业务仍30秒。posted排队/父端共享等待/客户端取消分别计账。准备并不静默延长Zed等待期限，也不按活动无限续期。
4. 合并键至少限定当前root、实际owner/范围需求、配置/SDK/Worker身份及相容输入。不同目标可在**同一范围实际覆盖并可证明相容**时共享，不能仅因同root就把A的SDK-only成功交给B。按原0065保留热owner提示，普通body编辑不强迫另做全范围prepare。
5. Worker业务中途发现真正必要的扩大范围时，显式返回“需要该scope准备”并结清本业务；父端共享准备后对当前输入执行一个明确后继。过期/已取消请求不得复活，旧上下文不得跨await，禁止同版本无界global fallback循环。有效的空定义与覆盖不足必须分开。
6. 后台diagnose也不能在30秒内隐式接管同一冷全scope：共享已有准备或保留最新兴趣后延，始终保留后台来源、不抢half-open。高亮继续及时null。真正无响应仍可退役、清算租约/任务，恢复预算不因一次短成功随意清零。

这是适配本项目已有监督架构的方案，**不是声称上游一律提供同样的两段deadline**。收益是避免错误期限导致的退役和重复冷准备；尚无本项目新实现后的性能收益测量。

### P1：减少原root冷准备的真实工作量

将配置图的“全根完整资格”与逐unit的“局部owner可证明资格”拆开表达：坏模块不能自动让独立健康模块的路由资格全部消失，但配置未知、ambient/合并声明、SDK和包身份影响必须进入不确定范围。可复用既有SemanticGroups/ProjectOperationScopes及版本化输入，不新建另一个索引管理器。

这里借鉴tsserver的project归属/gopls包资格和clangd按真实编译上下文的思想，**不直接把ArkTS文件建成无配置inferred项目**。ArkUI装饰器、SDK ambient、资源和工程目标都影响绑定；简单单文件模型可能快但错。无法证明局部安全时仍执行P0的明确完整scope准备或诚实报告能力不可用，不能截结果。

P1需要独立unit错误/跨unit依赖/全局影响的回归和ADR边界。它才可能减少无关成员导致的全root成本；减少多少须后续同30K快照复测，不能承诺1秒。

## 验证矩阵与拒绝条件

| 场景 | 必须观察的结果 |
| --- | --- |
| SDK-only Program、不含实际存在Target；图完整 / 不完整 | 保存每owner的SourceFiles、原根、Program/Host版本；前者共享组准备，后者共享所需scope准备；define实际执行阶段无首次全root冷建。不能由root报告推覆盖。 |
| 同文件/版本首查与重复；A/B同范围及不同范围 | 精确位置一致；同需求只一份准备；B不借未包含自身的A回执；重复不新增冷Program/全扫描。新LS与oldProgram更新分列。 |
| 健康模块、坏配置模块、依赖坏模块、global/ambient跨界 | 合法局部能力保持；无法证明的范围明确待准备/拒绝；未解析依赖不伪造完整答案，坏unit不得无依据污染独立unit。 |
| 准备中单等待取消 / 全员取消 / 输入与配置变化 | 保持0062项目owner取消合同、每请求单终态；过期请求不回包；当前新需求可重新准备，无永久no-model、无无限同版重试。 |
| Worker换代/迟到消息/失败后同版本重试 | 凭据绑定真实世代和owner，旧成功不能授予新代，旧失败不能删除新任务；可清算失败重试，不留下租约/Promise永久引用。 |
| 受控scope冷构建>30秒、真实prepare超限、业务真正卡死 | 前者实际prepare不被30秒业务误杀；后两者按原对应上限退役。用虚拟时钟/有限注入，不改产品阈值；日志区分queue/prepare/execution/cancel原因。 |
| 首次引用/重复/编辑后引用/rename、同名符号与缺失SDK/配置 | 借同scope驻留不等于完整引用资格；范围、候选/批次、输入和索引覆盖证明不减；无法完整时明确错误，不空成功。 |
| 后台诊断与前台导航交错、冷辅助请求 | 同范围准备合并，无重复全root冷建；后台不占半开，高亮不发冷业务；UI后续独立验证，不以协议通过冒充。 |

拒绝：全程只看rootReady/线程没崩、只延长definition超时、把inapplicable当永久失败、清全缓存、忽略不可证明输入、用索引猜测替代编译器完整结果、用重启掩盖累计失败。也不能因为P0暂时避免30秒换代，就声称全root冷构建/30K初始化慢已解决。

## 本轮实际完成及复跑

- 读取当前官方文档，固定和校验官方源码；保留Context7/路径404/首次sandbox网络失败，不将失败伪装成成功。
- 官方tsserver6.0.3四进程、8次精确定义、SDK-only和目标project归属及配置诊断对照完成；另一个进程验证显式错误owner的预期请求失败/自动owner恢复，原样保留错误。它们不代表6.0.3可直接处理.ets/ArkUI，也不与4.9.5-r10二进制结果混标。
- 其他三者仅固定源码/官方设计核对；无RA/gopls/clangd时延、无真实Zed/30K/UI/Windows验收。无产品全量回归或新修复效果数据。

复跑只需要已校验的隔离包，使用新输出名，禁止覆盖原证据：

```sh
TS_COMPARE_RUN=review-new /Users/liuhui/.nvm/versions/node/v20.19.5/bin/node .bench/program-coverage-industry-20261204/tsserver-compare.mjs
TS_COMPARE_RUN=owner-review-new TS_COMPARE_MODES=excluded TS_COMPARE_WRONG_OWNER=1 /Users/liuhui/.nvm/versions/node/v20.19.5/bin/node .bench/program-coverage-industry-20261204/tsserver-compare.mjs
```

驱动在固定输出已存在时拒绝覆盖，日志保留完整输入、公开请求、响应及exit。脚本原1GiB磁盘保护保留；测试没有2GiB RSS停线，不修改产品/V8策略、不删除真实缓存。源文件行数、SHA和包完整性见E；原复现和待办继续OPEN，本轮只提出设计建议。
