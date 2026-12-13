# 坏模块不应默认撤销健康模块资格：粒度、发现与全局影响

日期：2026-12-04。源码基线 main `bb795db41484d95825c81e2e416ce9cffe8f5672`。本轮仅调研、官方工具隔离对照和方案；**不改产品、不部署、不跑30K、不讨论上一轮的30秒准备交接**。

## 明确结论

**不应仅因B的模块配置/target错误或某条清单依赖未解析，就无条件撤销独立健康A的稳定组资格。** 当前实现是把“不能证明整图完整”同时用作“不能使用任何局部组”，粒度过粗。

但不能直接删掉全根`complete`判断、过滤B或默认忽略所有未知边。正确方向是：

1. 保留每个已发现模块的身份、配置结果及错误，保留解析失败的依赖边；
2. 分开**目标所属模块、该模块合法依赖范围、共享全局环境、完整搜索资格**；
3. A的范围及全局排除证明成立时继续用A组；C依赖坏B时保留C/B元数据，按具体能力判断，不伪装B有效；
4. 若失败实际位于根product/SDK、模块边界发现或A可见的未知全局输入，则扩大到真正受影响的域，必要时根级保守拒绝。

上游也不是“一切错误都完全局部化”：TypeScript有容错配置和多project，gopls区分包诊断与顶层加载失败，RA有workspace级导入失败。**没有共同的“一个布尔控制全部模块”保证，也没有坏根配置永远不影响任何文件的保证。**

## 当前代码为何连坐

| 条件 | bb795db的实际行为 | 丢失的信息 / 影响 |
| --- | --- | --- |
| 单B模块scope不可用或target未确定 | [`buildSemanticGraph:22–28`](../../src/project/harmony-semantic-graph.ts#L22)发现任一模块失败，直接`unavailable, units=[]` | A/C即使已有有效scope也从图中消失；无法按模块保留身份和定位B的局部原因 |
| B清单缺失、动态依赖未知、局部file依赖/entry不成立等 | [`harmony-semantic-graph.ts:41–50,78–127`](../../src/project/harmony-semantic-graph.ts#L41)保留units，置一个共享`complete=false` | 结果不携带“哪条边未决、属于谁、未知影响范围”；不能区别A不依赖B与C依赖B |
| 父端选准备组 | [`workerPreparationGroup:9–12`](../../src/semantic/worker-group-routing.ts#L9)要求整图ready且complete | A也没有组hint |
| Worker实际选择组 | [`SemanticGroups.available:111–114 / all:140–144`](../../src/core/types/semantic-groups.ts#L111)同样要求全根complete | 即使units仍有A，仍返回无组；只改父端会造成父/Worker不一致 |
| 真实根配置失败 | [`HarmonyProjectModel.load:165–227`](../../src/project/harmony-project-model.ts#L165)在product、模块列表、模块物理根等失败时直接根unavailable | 这是更上游的发现/边界问题，不能归为普通“B依赖未解析” |

**现有全根门槛的合理动机**：[`discover:174–199`](../../src/core/types/semantic-groups.ts#L174)沿模块依赖闭包选根，并把目录内全部`.d.ts/.d.ets`作为潜在全局输入。丢失一条边后直接当作“没有依赖”，或删掉坏模块目录，会漏跨组声明、候选或绑定。ADR0019要求未知边界保守，当前选择了最粗的根级保守路线。

**问题不是保守本身，而是错误和资格只有根级摘要**。全局完整证书不能和局部分组共用一个门闩；本项目已有每文件`scopeFor`和错误原因，尚未把它们保留为可独立消费的图资格。

还要区别：普通versioned package在此图中不是project-module边（源码:130）；图complete不证明所有源码import、SDK或安装包均解析成功。源码import缺失、local清单边缺失、SDK不完整、target不明是不同事实，不能改造后又混成一个`moduleReady`。

前序本仓库真实stdio矩阵已证明：A=healthy、B=broken、C=consumer；坏B profile时图unavailable/0 units，坏清单file依赖时ready/complete=false/3 units，A均失去稳定组、改共享根但仍能精确定位。见[原审计](2026-12-04-readiness-failure-cascade-audit.md)及`.bench/semantic-failure-chain-20261204/formal-1`。本轮不把旧矩阵算作新运行。

## 资料获取和固定版本

先对TypeScript、gopls、rust-analyzer调用Context7 resolve，三次均HTTP传输失败，没有伪称query-docs成功；随后查当前官方资料并复用、重新校验前轮下载的39份固定源码。

- 经典tsserver：**TypeScript6.0.3，`050880ce59e30b356b686bd3144efe24f875ebc8`**。官方npm包SHA512及gitHead均匹配，实际运行此包。当前TS7主线目录已迁移，本轮不审计7.x、不冒称6.x就是最新实现；它与本项目4.9.5-r10 JS LS的project service更可比。
- gopls：golang/tools **`152e83c8bdcacaaf0c4d65b6a544d1550de56a25`**，2026-12-03固定master。
- rust-analyzer：**`8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4`**，2026-12-03固定master。
- clangd仅用作对照边界，LLVM **`53fd54a98963b76a6bb153e12d4edf1425ce1ec2`**；不硬称它实现了Harmony式多模块完整图。

官方资料：[TS项目引用](https://www.typescriptlang.org/docs/handbook/project-references.html)、[tsserver项目系统](https://github.com/microsoft/TypeScript-wiki/blob/main/Standalone-Server-%28tsserver%29.md)、[gopls工作区](https://go.dev/gopls/workspace)、[gopls故障排查](https://go.dev/gopls/troubleshooting)、[RA架构](https://rust-analyzer.github.io/book/contributing/architecture.html)。本轮目录E为`.bench/module-qualification-industry-20261204/`；`analysis.json`关联源码SHA与完整原始协议。

## 实际隔离粒度：上游怎么做

### tsserver：配置诊断附在project上，不是全部project的失败位

1. [解析配置:2978–2994](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/server/editorServices.ts#L2978)保留parseDiagnostics和配置选项错误，同时构造可用的parsedCommandLine；坏JSON可能容错继续，不一定整个project都不存在。
2. [findCreateOrReloadConfiguredProject:4382](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/server/editorServices.ts#L4382)按配置文件管理项目；[默认project选择:4640](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/server/editorServices.ts#L4640)检查该project是否包含目标ScriptInfo。独立A配置不因B诊断而自动失去项目身份。
3. 文件未被配置包含与配置无法解析不同。未归属打开文件可经[assignOrphanScriptInfoToInferredProject:2241](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/server/editorServices.ts#L2241)取得inferred模型；C导入B时也可能在C配置下加载B的源码。这是TS的工程语义，**不证明ArkTS可忽略B的target/资源/SDK配置**。
4. [项目引用](https://www.typescriptlang.org/docs/handbook/project-references.html)区分子project及其依赖，声明输出/源码重定向也有边界；它不是任意目录的全部文件搜索。引用/rename在[Session.getPerProjectReferences:712](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/server/session.ts#L712)走相关project，未纳入任何project的磁盘文件可能不被找到，下面实测保留此负面事实。

### gopls：包/依赖错误是元数据，不等于元数据加载器彻底失败

固定[source load.go:208–246](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/cache/load.go#L208)分别记录无法加载模块的错误，并处理仍有源码的包；[buildMetadata:435–451](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/cache/load.go#L435)将`Errors/DepsErrors`放在Package metadata中，保留包ID、CompiledGoFiles及依赖。

[getPackage:366–408](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/cache/check.go#L366)对import失败记录类型诊断，除取消等情形外不一律中断所有包。查询经[MetadataForFile](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/cache/snapshot.go#L700)和[selectPackageForFile](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/golang/snapshot.go#L87)选择**实际含目标的包**，而非要求全部工作区包无错误。

反例边界：[packages.Load顶层error:154–158](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/cache/load.go#L154)会终止这次加载。共同go.mod/go.work/driver坏可能影响整个View/build；不能说“任意坏包都完全隔离”。[Session.SnapshotOf:364起](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/cache/session.go#L364)可在多个View中找目标，仍不是某个View下所有包都可用的保证。Go包/可见性与ArkTS ambient机制不同。

配置修复时[Snapshot.clone:1699–1710](https://github.com/golang/tools/blob/152e83c8bdcacaaf0c4d65b6a544d1550de56a25/gopls/internal/cache/snapshot.go#L1699)清理需要重初始化的unloadable状态；包/导入变化另失效相关metadata和依赖。负结果有输入代次，不能永久记为“这个目录无包”。本轮未安装/实跑gopls，以上是源码证据。

### rust-analyzer：有确证的是workspace结果粒度，不夸大成任意crate都隔离

[reload.rs:336–376](https://github.com/rust-lang/rust-analyzer/blob/8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4/crates/rust-analyzer/src/reload.rs#L336)按linked project分别取得Result；初始workspace切换可[保留成功的结果:475–486](https://github.com/rust-lang/rust-analyzer/blob/8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4/crates/rust-analyzer/src/reload.rs#L475)。这支持独立导入源不必共用一个all-or-nothing位。

但[ProjectWorkspace::load:441–450](https://github.com/rust-lang/rust-analyzer/blob/8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4/crates/project-model/src/workspace.rs#L441)需要Cargo workspace元数据；同一个Cargo workspace的根错误可以让多个crate无法导入。已有workspace加载新配置失败时，还可能保留旧图而不切换；**这个可用性取舍不能替代本项目对新配置的最终有效性证明**。

detached文件通过[显式建crate图](https://github.com/rust-lang/rust-analyzer/blob/8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4/crates/project-model/src/workspace.rs#L1477)接入，不是“未配置就假装属于某个现成crate”。引用的[SearchScope:147–201](https://github.com/rust-lang/rust-analyzer/blob/8331f2ce9a3b914946c6ae16befe4d13b4c2cfc4/crates/ide-db/src/search.rs#L147)依据crate/可见性/反向依赖，而非把失败导入的crate当作不存在后宣称全局完整。未实跑RA。

clangd只提供另一种粒度参照：[按文件实际编译命令准备](https://github.com/llvm/llvm-project/blob/53fd54a98963b76a6bb153e12d4edf1425ce1ec2/clang-tools-extra/clangd/TUScheduler.cpp#L864)。坏命令通常影响相应TU；如果其他头文件借用了该命令，也可能被影响。不能把它当成Harmony模块图的完整实现，不重复前轮TU/期限调研。

## 本轮官方工具实测：A/B/C及共享全局反例

使用前轮已校验的**官方tsserver6.0.3**包、Node20.19.5；真实tsserver公开JSON行输入/Content-Length输出，非LSP、非Zed。E中保存输入快照、完整wire、verbose日志、响应、源码SHA。没有替换ArkTS编译器或安装到日常环境。

此处SDK是合成的`shared/sdk.d.ts`，用于观察共享类型输入传播，**不是Harmony实际SDK**。根/target格式也是TS工程格式；结论按以下明确粒度使用。

### 独立A主对照：`E/ts-independent-2`

- A：有自己的tsconfig，AApi.method及SDK调用；**无B业务依赖、不包含B/Global.d.ts**。
- B：BApi.method、未打开的B/Caller.ts；变更只作用于B配置或B的Missing导入。
- C：有自己的tsconfig和对B的project reference，真实调用BApi.method。
- 每场景新进程；A文件/字节固定。依次打开A、B、C并精确定义，C打开后再查A；记录实际默认project和文件集合。修复B后显式reloadProjects，再查A/B/C与B引用；没有把自动watch交付当成同步承诺。

| 故障 | A实际模型及精确定义 | B/C实际表现 | 修复观察 |
| --- | --- | --- | --- |
| baseline | 始终A/tsconfig；不含BApi/BGlobal | B有自己project，C可定位B | 正常 |
| B配置JSON非法 | A模型和答案保持 | B容错继续自己的project；1005/1328配置诊断，C报告引用配置问题6306，方法定义仍精确 | 写回合法配置+reload后B/C配置诊断消失 |
| B的TS compilerOptions.target非法 | A模型和答案保持 | B记录6046并继续模型；C方法定义精确 | 合法target后诊断消失 |
| B导入Missing未解析 | A模型和答案保持 | B实际semanticDiagnosticsSync有2307；C可定位已声明的B方法 | 创建Missing并更新配置后2307消失，同会话无需重启 |
| B配置不包含Api/Caller | A模型和答案保持 | B打开时进入inferred；C导入Api可定位；B的引用只含Api+C，**漏掉未纳入的Caller** | 配置补入后B回configured、引用增加Caller |
| B配置文件物理不存在 | A模型和答案保持 | B最初inferred；C诊断6053，仍可定位B；引用不含Caller | 立即reload仍可能用C模型；创建事件实际交付后才恢复B模型和Caller，见下一段 |
| solution根JSON非法，A/B/C自己的配置均有效 | A模型和答案保持 | solution诊断1137/1327，叶project继续 | 修复solution后诊断清理；**这不等同于ArkTS唯一product根配置失效** |

**不要把两个target等同**：TS的target是ECMAScript编译选项，容错默认行为不证明Harmony多个product/target可以任选。此例证明错误附在B项目、A仍可有自己的模型；不能据此默认替ArkTS B选一个target。

`projectInfo.fileNames`来源于Program并可能附加配置文件；本轮用它检查实际归属，不拿总条数当纯SourceFiles数。各独立A模型均未包含BApi/BGlobal/Caller，证明不是靠把所有模块放进A Program来“隔离”。

### 共享全局反例：`E/ts-abc-1`

这是**另一组输入**：A/C显式纳入`B/Global.d.ts`，BGlobal与shared/sdk.d.ts合并SharedApi声明。此时A不依赖B的业务类，但确实依赖其全局声明，不能再称完全语义独立。

在B配置JSON仍非法时：

- A调用fromB精确定位B/Global.d.ts；修改该文件overlay，前置一行并将返回number改为string，A返回新行2位置，quickinfo变为`SharedApi.fromB(): string`。
- 修改共享SDK的resolve声明，A也返回新行2位置及`SharedApi.resolve(): string`。
- 对fromB请求rename，坏配置前后、overlay变化后均返回**BGlobal声明+A调用+C调用**三处位置，没有把坏B目录排除。

这支持“独立模型仍须交付真实共享输入”，反对按module错误直接不看其目录、或只沿显式import推断无影响。SDK/global的修改是明确overlay事件，不是未通知磁盘修改；不以此宣称验证了所有watch恢复场景。

### 配置新建与负缓存恢复：`E/ts-discovery-3`

补充仅重跑missing-config，按实际模型变化作有界观察，不靠固定sleep冒称成功：

| UTC | 证据 |
| --- | --- |
| 09:20:57.725 | 创建B配置、reload之后的projectInfo仍返回C/tsconfig，未包含Caller |
| 09:20:58.883 | verbose记录B/tsconfig的**文件创建**watch事件实际触发 |
| 09:20:59.062 | 第一次观察B实际默认模型为B/tsconfig且包含Caller |
| 09:20:59.110 | B方法引用从2处恢复为Api+Caller+C三处 |

200ms间隔、最多6秒是诊断观察上限，不是产品新门槛。第一轮“立即修复后仍少Caller”的原始响应保留，没有换标签或删除失败窗口。源码[reloadProjects:4067–4093](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/server/editorServices.ts#L4067)重载缓存配置和打开文件项目；[配置存在性watch:2543起](https://github.com/microsoft/TypeScript/blob/050880ce59e30b356b686bd3144efe24f875ebc8/src/server/editorServices.ts#L2543)负责失效负发现。**文件刚写入不等于发现事件已消费**。

合计14个独立会话、224个公开响应，101个定义精确（其中3个共享声明定义）、29次引用和13次rename记录，全部正常exit0。不能称29次引用全部满足“全物理项目完整”：excluded/missing的Caller遗漏就是明确反例。自动watch仅补证上述单一新建配置恢复，Windows/真实UI未测。

## 适合ArkTS的具体设计（建议，未实施）

### 1. 图保留失败节点和未决边，资格按消费者计算

把当前返回模型扩充为三个相互独立的事实，不增加另一套请求/Worker状态机：

- **根发现事实**：授权root、product选择、已声明模块候选、物理边界/冲突、发现是否完整及其输入revision。
- **模块配置事实**：不含伪造target的ModuleKey（root/product/name/实际路径）、已解析target或明确missing/ambiguous/invalid、合法source/resource roots、读取原因/证明、已解析依赖边与**保留owner/specifier/reason的未决边**。
- **共享全局事实**：当前SDK/标准库及原合法范围内ambient/声明合并/全局脚本的来源、可见范围、输入revision，未知影响域另记。不能把未知写成“没有影响”。

完整`HarmonySemanticUnitIdentity`仍须有真实target。B target未决时保留B候选和C→B依赖，不给B假default、不把C→B边过滤成“C没有依赖”。根`complete`可以继续作为全图聚合摘要，但**不再是局部分组唯一准入条件**。

### 2. 稳定owner身份、合法编译范围和操作资格分开

- A自身配置/目标/边界有效，依赖闭包和共享全局输入可证明时，选A稳定组，不要求独立B也有效。
- B自身配置无效：不给B完整组资格，但保留错误和源文件归属，能证明的语法/局部能力单列；不要静默丢掉文件或谎称全部可用。
- C自身配置有效但依赖B未决：保留C身份；其合法依赖域、跨B查询和完整搜索资格明确受限。某个C局部声明若可独立证明仍可用，不能把TS在C配置下容错加载B的行为直接当ArkTS跨target正确性的依据。
- B配置有效、只有某条清单边未解析：保留B/其他有效unit及该边的负解析证明。对与此边无关的查询，不因一个全根位丢掉owner；真正依赖它的能力仍必须证明或诚实不可用。

单位资格至少表达：`configuration/ownership`、`dependency scope`、`global influence`及相应可用能力/失败原因，不创造一个新的万能`ready`。分组边界选择和最终真实Program/输入证明仍由现有owner与官方编译器负责。

### 3. 未知全局影响必须有边界，不能只说“不依赖B”

优先复用当前完整成员/源角色/operation-scope派生。A的合法范围由：**A已知根 + 其合法依赖闭包 + 经证明A可见的共享全局输入**组成。当前所有`.d.*`入组的保守行为不能在迁移中被删掉。

坏B可能影响A的情况包括：BGlobal/declare global、合并接口/命名空间、global脚本、root产品SDK/编译选项、共享配置继承、包身份、反向引用候选或未知动态输入。即使没有import B，也可能要更新A或撤销A此次查询资格。

若root产品/SDK和已知模块物理边界有效，坏B的潜在输入可以被限定在已证明的命名空间内，并已证明没有A可见全局影响，才允许隔离它。若JSON坏到无法确定source/global引入，必须保留unknown域；可检查该候选域及现有完整catalog/角色证明，**不能凭目录名、没有import或尚未观察到声明就判无影响**。仍无法证明时保持相应保守范围/拒绝，并显示具体原因。根发现本身不可信时，不承诺A总能隔离。

### 4. 父端和Worker消费同一套资格规则

替换`workerPreparationGroup`与`SemanticGroups.available/all`各自的全根布尔门槛，使用同一模块资格查询语义，返回group/owner提示或具体原因；**父端仍是提示，Worker独立验证当前输入、目标source-owner、operation-scope及世代**。

`WorkerProjectPreparation`当前root报告推导localCapabilities也必须一起迁移到目标unit能力，否则图虽保住A，父端仍可能拒绝A。不得只改一端，或把unknown B过滤后将整个根重新标READY。完整SDK根证书继续其现有完整性合同，局部组回执不充当全根证书。

### 5. 缓存失效必须从producer到consumer迁完

建议维护root发现、模块配置/依赖、共享global/SDK三个实际输入域的revision/证明：

| 事件 | 应更新/撤销 | 不应无依据丢弃 |
| --- | --- | --- |
| B私有body，角色/导出/全局影响未变 | B及真实读它的上下文；按已有delta更新 | 独立A的Host/LS与合法派生 |
| B配置/target修复，C→B闭包变化 | B新资格、C及反向依赖资格/候选；全局搜索覆盖 | 能证明配置和global不变的A owner |
| 缺清单/缺依赖路径被创建 | 相关负发现/负解析、所属unit与依赖者；必要的global域 | 其他无关正解析全部缓存 |
| BGlobal或SDK改变 | 所有实际依赖该全局域的组、结果/覆盖证明 | 不相干输入域的纯表示缓存 |
| root产品、模块列表/别名边界不明 | root发现及无法证明独立的派生 | 不借旧资格发布；保留诊断/可重试事实而非永久失败 |

不是只给图加moduleVersion：当前[`LocalPackageResolutionOwner.invalidate:104–123`](../../src/core/sdk/local-package-resolution-owner.ts#L104)共享证明/epoch，`HarmonyProjectModel`整snapshot/graph缓存，`SemanticGroups`用全graph对象作缓存键，operation-scope消费resolver generation；父端[`WorkerProjectPreparation.inputChanged:47–57`](../../src/semantic/worker-project-preparation.ts#L47)配置变化也按root撤销。**这些owner、witness及消费者必须识别相同作用域**，否则仍会全部失效，或更危险地将旧证明重盖新版本。

保留原知情事件/strict重同步与独立发布围栏；不能承诺未交付文件事件已被消费，也不能靠心跳或长TTL延续错误target。被判missing/invalid的模块要能在输入修正后重试，负缓存必须关联读过的配置及缺路径，不能永久不发现。

### 6. 目标自己的配置不被发现：定位并修正发现，不默认inferred

增加可核对的“配置解释”轨迹（日志/诊断；本轮未实现）：

1. 请求URI/原路径/物理路径、授权root，查到的根build-profile实际路径和读取结果；`undefined=ENOENT`与`null=解析/权限/类型/大小等失败`要拆原因。当前[`readHarmonyProfile:37起`](../../src/project/harmony-profile-reader.ts#L37)会把多类失败合并为null，不能据此说都是缺文件。
2. 根product、声明module name/srcPath、是否匹配文件及物理边界；模块未列入根、根列表无效、重复物理根、source-outside-project/declared-modules分别报告。
3. 实际读取的模块build-profile、selection.targets、applyToProducts、候选target数；[`moduleScope:239–276`](../../src/project/harmony-project-model.ts#L239)的module-profile-unavailable、ambiguous-product-target、module-target-unavailable不是同一错误。不擅自任选target。
4. target.source.sourceRoots与默认src/main、额外根是否满足当前schema/物理边界；“文件在module目录”不等于在合法target源根。Windows保持原文件名大小写和真实路径校验，不全路径小写。
5. 缓存命中的原配置witness/负存在事实、失效事件、已提交输入revision、父端/Worker解释是否一致；修复后必须看到**新发现→新资格→实际模型含目标**，而不是只看rootDirty或进度完成。

内容确实有错时，修正对应product/target/源根或清单；文件存在但解析/路由没发现时，修复发现producer、事件交付或负证明失效。若根product/模块边界整体未知，明确配置能力受限，不创建一个忽略ArkUI/SDK/资源的假inferred项目。显式无工程文件编辑模式若将来需要，应另立语义边界，不混入本轮模块隔离。

## 完整引用与rename如何防漏

现有[`referenceAdmissionRoots:17–18`](../../src/semantic/references/reference-admission-roots.ts#L17)对不完整图不使用缩窄根，是需要保留的安全控制点。局部A组可用不等于全局搜索可缩成A，更不能把失败B从搜索宇宙删掉。

- 保留所有已声明候选、未决边/未知域及潜在反向依赖；覆盖证明须说明每个必查域已搜索或可安全排除。
- 若既有完整控制路线能对当前合法范围给出完整答案，仍可成功；不规定“有一个错误就所有引用永久不可用”。若某未知域无法排除或验证，明确workspace-incomplete，不能用局部并集或空结果冒充成功。
- rename仍经官方编译器、统一符号身份和合法编辑验证；不把每组字符串位置拼接成重命名。模块修复、Caller新纳入、global/候选集合变化须使旧完整结果缓存失效，即使A本地LS可以保留。
- 公开TS对照的2→3条引用是警示：其已知project范围下的成功，不满足本仓库“原合法必查范围完整”的更强合同；不能照搬这种遗漏来换速度。

## 与ADR的关系、实施依赖和验收

这不是新Worker状态机或替换官方ArkTS解析器。落实/补充[ADR0019](../adr/0019-stable-programs-and-request-inputs.md)决定1/5/6的真实unit、长期owner、查询独立资格；保留[0064](../adr/0064-committed-input-query-consistency.md)提交输入/终检，[0065](../adr/0065-first-group-derivation-and-demand-preparation.md)实际source-owner/组回执，[0066](../adr/0066-opportunistic-highlights-and-initial-influence.md)辅助能力界限。root全图门槛的资格含义、unknown全局域和跨unit完整搜索需要明确补充决策；本轮未改变Accepted历史或Proposed状态。

建议实施依赖：**保留节点/边/原因与发现证据 → 单一资格规则及父/Worker接入 → 作用域witness/派生失效和owner复用 → 完整搜索等价验证**。每片真实公开LSP RED/GREEN，不以先过滤坏unit、以后再补global/完整性取得假绿。

| 验收场景 | 可测要求 |
| --- | --- |
| A独立、B scope/target坏、C→B | A实际选原有效组且精确定义；不靠共享全root冒充隔离；B/C保留具体错误/受限能力，不假授资格 |
| B清单local边未决 / versioned包未装 / 源码import缺失 | 分别保留原因和边；A不被无依据撤组；跨未决依赖的结果不伪造 |
| BGlobal、SDK、合并声明、global脚本确实影响A | A看到新位置/类型；必要失效真实发生，不能只断言A版本不变 |
| B修复/配置新建/target切换/源根移动 | 同会话重新发现并进入实际模型；负缓存失效；A/C失效范围与真实依赖一致，不靠重启 |
| 根product/SDK/模块边界冲突/目录不可访问 | 不伪造独立资格；错误归根或真实受影响域，文件仍有可解释归属 |
| 全局引用/rename含B及未打开Caller | 声明/调用/跨组同名/全局合并精确且完整；未知域不被过滤；缓存修复后不能返回旧少结果 |
| 父/Worker交错、配置在途变化、旧世代回执 | 两端同规则但独立核验，旧资格不污染新输入；原取消/单终态/清算合同保持 |

## 证据与复跑

E：`analysis.json`按14个会话归约，逐操作仍保留command/参数/响应/时间/inputHash；`ts-independent-2`是主独立对照，`ts-abc-1`是显式共享全局反例，`ts-discovery-3`是负发现恢复。源码复用前轮`program-coverage-industry-20261204/verified-sources.json`及官方运行包身份；分析脚本重新逐项验证源码哈希。

```sh
NODE=/Users/liuhui/.nvm/versions/node/v20.19.5/bin/node
MODULE_RUN=review-independent-new MODULE_INDEPENDENT=1 MODULE_MODES=baseline,bad-config,bad-target,unresolved-import,excluded-file,missing-config,bad-solution "$NODE" .bench/module-qualification-industry-20261204/abc.mjs
MODULE_RUN=review-global-new "$NODE" .bench/module-qualification-industry-20261204/abc.mjs
MODULE_RUN=review-discovery-new MODULE_INDEPENDENT=1 MODULE_MODES=missing-config MODULE_AWAIT_DISCOVERY=1 "$NODE" .bench/module-qualification-industry-20261204/abc.mjs
python3 .bench/module-qualification-industry-20261204/analyse.py
```

驱动拒绝覆盖原结果，保留磁盘保护，不清真实缓存/不改产品参数。正式分析脚本归约固定原轮次；新轮次需明确加到分析输入，不能静默混算。未执行ArkTS新修复、gopls/RA/clangd二进制测试或完整门禁，不把官方TS对照当ArkTS/30K/UI验收。
