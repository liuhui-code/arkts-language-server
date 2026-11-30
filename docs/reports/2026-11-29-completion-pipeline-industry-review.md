# 补全链路：业界机制与本项目冗余审视

结论：**先补齐同一原观察产物及输入投影的消费，再处理真实Program同步与物理核验成本。**
本项目已有长期Program、版本快照、增量解析、阶段内观察复用及独立final；
不能再以“引入增量/加缓存”作为新方案。本轮只研究、必要小型诊断和记录，没有实施产品修复。

## 基线和本轮新证据

父提交518d0c233b7286b56d5d90786e39b8ca3625e465＋既有工作树，
`E=.bench/shared-input-projections-20261129/candidate-composed.json` 固定1126输入/5产物。
Node20.19.5，ohos-typescript4.9.5-r10，编译器SHA256
`af9e3c4689e3250de1d869b219abb76081c6ea1d3df81bd6b8f6a74c3174b6bc`。
20K样本为实际进入Program的20004项目源、独立空模块为主的隔离拓扑及合成SDK；非Photos/UI/Windows。
这里的default只表示resident项未配置，其他夹具策略不等于完整生产默认环境。

[此前实测](2026-11-29-shared-query-input-projections.md)普通三轮列表中位3006ms；
独立同候选插桩2678ms中，Program同步942ms、提供者的输入观察250ms、查询准入307ms、
最终核验687ms、准备259ms，实际两路补全API合计97ms。
准入内另有一次输入观察234ms；这是嵌套区间，不能重复相加到307ms。
这些成本不是全部冗余，也不是普通三轮的精确阶段百分比。

本轮新增两个2048源、真实child/framed-LSP隔离对照，仅记录对象身份，不替换答案：

- `current-owner-control2048-new`：两次观察，proof6/7不同；语义owner2、SDK roots3、Program8、
  generation260、完整prepared signature及owner完全相同。
- `current-owner-control2048-r2-new`：独立会话再次成立；另三次`inputsFor`返回的完整签名、
  owner、generation、roots及requiredPaths数量一致。两轮列表/详情原断言均通过。
- 离线断言 `industry-review-owner-evidence.json`；原始全部span/输入/响应在各轮子目录。
  编号只在本会话内比较，不能拿不同进程的Program8当成同一对象。
- 诊断后再次核对1126输入/5产物零差异。这不是新性能收益、真实UI或耐久验收。

这已证明两个可优先优化的数据构造重复。**同一Program不等于两个owner的全部检查都可删**：
配置回调、取消上下文、加载来源和接收owner当前准入还需各自正确绑定。

## 官方参考及适用边界

按Context7流程先resolve TypeScript、Salsa、clangd，均因到mcp.context7.com的传输失败；
没有取得library ID或成功query-docs，不伪造Context7结果。以下改用官方资料。

| 来源/版本依据 | 可借鉴机制 | 不能直接移植的部分 |
| --- | --- | --- |
| [TypeScript v5.9.3 services.ts](https://github.com/microsoft/TypeScript/blob/v5.9.3/src/services/services.ts#L1675) | projectVersion不变时快速返回；变化时用oldProgram和已有文档状态同步 | 编辑后仍可能遍历大Program；不是严格单文件O(1)，也不是本项目实际安装的fork |
| [tsserver v5.9.3 project.ts](https://github.com/microsoft/TypeScript/blob/v5.9.3/src/server/project.ts#L681) | 项目版本、ScriptInfo版本/快照、脏文件集及独立auto-import provider由Project管理 | 不能据此推导其每次请求都检测全部任意未通知磁盘修改 |
| [TypeScript LS设计](https://github.com/microsoft/TypeScript/wiki/Using-the-Language-Service-API) | 长期LS、按需完成语义工作、ScriptSnapshot提供change range | 本项目已存在这些能力；采用相同名称不解决额外适配层遍历 |
| [rust-analyzer架构](https://rust-analyzer.github.io/book/contributing/architecture.html)、[VFS源码 efc6ca7](https://github.com/rust-lang/rust-analyzer/blob/efc6ca74690b36e0b13961537ce043db912363f9/crates/vfs/src/lib.rs#L235) | IO/变更采集与语义数据库分层，合并文件变化，向数据库提交delta；语义分析消费其输入 | VFS的变更日志由loader/客户端喂入，不天然知道任意未通知外部修改 |
| [Salsa算法 429aa6c](https://github.com/salsa-rs/salsa/blob/429aa6c052b686d5710bbec0a12f6ba802beadf1/book/src/reference/algorithm.md) | 记录查询依赖、changed/verified revision及durability，派生结果未变时阻止无谓向下传播 | 数据库revision的保证覆盖已提交输入；HIGH durability不是SDK永不变化或免身份核验 |
| [clangd llvmorg-21.1.0 ClangdServer.cpp](https://github.com/llvm/llvm-project/blob/llvmorg-21.1.0/clang-tools-extra/clangd/ClangdServer.cpp#L455)、[请求调度设计](https://clangd.llvm.org/design/threads) | 按文件排序读写、合并过期编辑、复用preamble、索引辅助补全 | 补全明确允许潜在陈旧/缺失preamble，并专门解析当前文件；不能冒充本项目严格完整/新鲜结果合同 |

TS/LLVM使用上述固定tag，不宣称它们是当前最新版本；rust-analyzer/Salsa在线说明按2026-11-29检索。
上游HEAD获取记录另存 `industry-upstream-heads.json`；上述固定提交的VFS与算法原文及哈希在
`industry-sources/manifest.json`，已实际读取。在线说明与具体已安装fork不混为同一实现。
本地fork `node_modules/typescript/lib/typescript.js:124351` 也有projectVersion快返回，
`:124447`在必要时使用oldProgram；上游源码只作机制对照，不按上游行号修改fork。

## 本项目逐项审视

### 最先补的迁移缺口：编译器保留的源码snapshot仍反复解码

`typescript-lazy-snapshots.ts:133`的compilerOwned闭包调用observedSourceIdentity时，
没有传ADR0060新增的第五个投影参数；OwnedSnapshot也未保留该派生投影。
Program proof接入了新投影，这个实际snapshot消费者却没有迁移。

新增 `current-snapshot-consumer2048-r2-new` 公开LSP诊断，2048个项目源，
编辑后首次列表在最终核验中仍有**1664次**未变化noise加载身份解码。
前三份实际栈均为 `withRequestInputValidation → snapshot validate → observedSourceIdentity → JSON.parse`。
原始计数/栈与候选一致性断言汇总在 `industry-review-snapshot-evidence.json`。
这是已确认的重复派生工作，不是推测；但未单独计时，不能称它占满20K回调的423ms。
首个计数器正则转义错误未捕捉有效样本，原记录保留为探针问题；r2先做正负匹配检查再运行，
不能将首个无计数当作产品零解码证据。

上一轮“共用机制已补齐”的表述过宽：只覆盖Program证明及namespace，**没有覆盖该snapshot路线**。
原新增64噪声文件回归小于默认128份lazy强缓存，且解码零断言测的是列表之后的详情/namespace，
未保护大规模编辑列表进入compilerOwned后的最终回调；52/52不能证明此处已迁移。

建议先沿OwnedSnapshot原始加载身份生命周期保留同一纯投影，在真实snapshot接管/身份替换时配对，
将其传给既有observedSourceIdentity；原强/弱身份fallback、目录、后侧raw lstat与final保持不变。
这落实ADR0060原意，不增加新缓存框架。新增超过缓存窗口的公开列表回归，同时断言精确答案、
旧输入拒绝、实际叶子观察以及不重复解码；不能只把小规模零解码再次测绿。

### A. 同一Program输入被两份proof重新观察——已确认可共享的工作

入口 `typescript-language-service.ts:379`：实际补全后，residentReferencesState调用
`captureCurrentProgram → observe`，构造源路径集合、覆盖及输入身份视图。
之后 `type-workspace-entry.ts:89` 执行query-inputs准入，
`typescript-semantic-readiness.ts:159` 的queryInputs又让queryProof观察同一Program。

现有 `OfficialReadinessState.onPreparedProof → residentReferencesState.adoptValidatedProof`
在query proof完成后才把观察交回resident侧；同次请求出现两次生产，不能直接据此认定必须增加反向交接。
新对照已证实该次两侧的Program/semantic owner/SDK roots/输入签名全部相同，
不是两个实际不同依赖Program，也不是两次编译构建。

先审计provider提前观察是否只是未来引用复用的预热，是否能由实际query-inputs唯一生产者
完成必需准入，再沿已有单向回调交给resident消费。若成立，优先消除重复生产职责；
partial/legacy或其他原路径仍依赖捕获时须保留其义务，不无条件删调用。
只有证明两个生产者都不能省后，才考虑把原观察中的不可变source-view/原始身份数据供query proof消费，
以完整scope、实际Program、owner、SDK域及原加载身份配对。各自配置/epoch/取消及最终准入仍执行。
只复用既有proof归属与交接职责，不直接反向调用`adoptValidatedProof`：该方法先清空接收方，
失配甚至自我接管都会丢失观察，原one-way调用语义应保留。借用资格检查不得改变任一方状态，
匹配后只消费不可变输入数据，不新建全局缓存或证明DAG。
该结构含`configurationCurrent`回调，不能将整份对象不加审计地当纯数据转移；
原job/取消上下文归属遵守ADR0049，未知/失配/失效保留原重新观察或拒绝。

20K第二观察窗口约234ms；不是保证全部可省，更不能把250+234都删掉后声称等额收益。

### B. 同一完整范围构造三次——已确认的纯派生重复

`typescript-resident-reference-state.ts:343` 的inputsFor重复做路径归一化、排序、Map/集合及签名。
三处为：引擎prepare；旧全局proof的current尝试；新query proof的prepare。
20K分别约25/27/29ms，新2048对照确认三份结果签名完全相同。
ADR0060消除了单次query proof prepare/admit内部重复；没有消除这三条消费者之间的重复。

建议：先沿现有不可变生产者共享规范路径、overlay指纹、root/成员向量等纯输入投影；
目录证明生产者/配置回调仍归原owner，不凭signature缓存valid。
旧全局报告若已有明确版本/scope不符，可先拒绝旧资格，再避免为必败分支重建全范围；
版本相符仍要实际准入，不能仅比较generation就接受全局READY。
实际准备改变scope/overlay/roots或嵌套操作更换owner时重建或走原路。

可优化窗口约50–60ms的额外构造；实际收益需新候选普通对照。
这是候选窗口上限。`normalizedSourcePaths`已按冻结数组弱缓存，Host的metadataNames也已缓存；
不能把三次inputsFor全部称作重复排序。`withLoadedReadinessMembership`的`[...paths]`会创建新数组，
应先核实是否因此丢失现有视图复用，再决定额外共享的最小部分，不另造整请求缓存。
次轮聚合补证发现：本次inputsFor内归一化总计仅约0.04ms，这个复制/丢memo假设不解释当前主要耗时，
不据此修改该入口；其余scope构造成本仍需按集合/序列化/指纹分清。

### C. 19620次snapshot最终回调——有聚合空间，尚不能全部认定冗余

`typescript-lazy-snapshots.ts:133`的compilerOwned以实际snapshot为owner登记验证；
`request-input-validation.ts:388`的最终union逐owner回调。
本次源码snapshot回调423ms、成员194ms、其他Program/config回调及派发组成最终687ms。
423ms是包含真实身份读取/匹配的总窗口，不是单纯JS回调开销。

**现有requestFileIdentity已经共用同阶段物理观察**，validateRequestInput也按owner/epoch/revision去重；
不能建议“再加一个文件身份memo”并称为新方案。
下一步只测：首次实际OS观察、自有owner断言、已有观察命中、注册/Map遍历各占多少。
再判断是否将同一编译器输入域的快照消费者登记/遍历聚合，或在保留全部叶子/目录/前后侧观察的前提下批量执行。
不同加载期望、别名、负探测与特殊路径不能合并丢弃；一项拒绝仍拒绝原请求。

只改变循环次数未必改善延迟。ADR0058此前实验减少调用但实际收益约2–3%、增加状态成本，
已选择不纳入；不能恢复其后置条件框架或只凭计数下降重走该路线。
需要实测证明Node逐调用成本支配时，才评估窄接口native批量观察；当前不主张先重写Rust或FS层。

### D. 942ms Program同步——真实成本，不能整体叫冗余

`recoverable-language-service.ts:65`的preflight将同步失败与实际查询分离，保护重试/Registry租约；
后续同版本同步约0.01ms。删除这个保护无法消除首次942ms，反而可能恢复失败后卡死。
本次只有一次createProgram约915ms；getCompletions两路只约97ms，保留普通/Kit路由正确性。

本地已有`getProjectVersion`、逐文件内容版本、VersionedSnapshot的change range和Registry共享。
无需再实现一套所谓增量Program。尚缺该915ms中版本比较/取快照/结构复用/模块解析/绑定的独占分账；
没有这些数据前不换编译器、调用builder替代LS或承诺该区间可全部删除。

流程层的较大机会是避免无须完整语义范围的补全进入全Program。
本项目已有completionQueryPlan、ProjectOperationScopes、SemanticGroups和completionRootSnapshot，
应核对该真实项目为何选择fallback、哪些索引资格未满足，**而不是重新设计一套分组系统**。
`completion-batch-planning.ts:15`在非scoped且成员完整时显式includeWorkspaceFiles；
这个分支足以形成所测的全Program路径；本轮未记录所有计划分支标签，不能据此断言真实Photos走相同入口。
复用现有作用域与全局导出候选索引，须覆盖ambient/global augmentation、自动导入、SDK/配置及负解析输入；
完整候选不足仍保持原fallback/真实incomplete语义，不能截断roots或删候选冒充完整成功。

## 一致性边界与推荐顺序

主流实现把“语义输入快照一致”与“磁盘变化进入输入系统”分层。
我们的ADR0037/0044/0045/0048还要求既定current/final窗口覆盖未通知修改及物理替换。
这是当前性能成本的一部分，不应把每一项重复实现都升格为不可改变的合同。

推论：没有可靠变更记录/文件系统一致快照，却要求发现所有可能影响答案的任意未通知变更时，
单一项目版本号不能证明未观察文件没变。只搬成“watch＋epoch”会改变合同。
逐叶子全扫描本身也不是跨文件原子快照；任何合并方案都须保留原读窗口与真实后侧检查。

| 次序 | 建议 | 历史ADR关系/验收 |
| --- | --- | --- |
| 1a | 补齐compilerOwned快照的原身份投影消费 | 落实0060；超过强缓存窗口的公开编辑列表RED→GREEN，原未通知变化/后侧raw不变 |
| 2 | 前置拆解915ms构建内部及实际scope/fallback分支，同时核实20K共享资格 | 不把包含Host回调的创建墙钟当作编译器纯CPU；复用0019/0030，不以夹具full scope推断Photos |
| 3a | 优先消除同次输入观察的重复生产职责；确有必要才共享数据 | 实际query-inputs生产必需证明，现有单向resident消费不反向扩张；partial/legacy原义务不漏。只有无法收敛生产者时再审受限共享 |
| 3b | 同scope纯输入投影共用 | 先复用现有冻结视图，不按signature缓存整个inputsFor返回值；允许多批次/不同scope各自构造 |
| 4 | 最终核验分离实际IO与重复消费，测后做窄范围聚合 | 保持0037/0044/0048原final、0055原所有权，不恢复0058实验；完整原输入集合与全部竞态拒绝不变 |
| 5 | 若仍需跨请求近常量验证，单独评审权威输入变化协议 | 必须明确修订磁盘权威/无通知合同，不能藏进0060；现阶段不采用watch-only、陈旧preamble或后台补验后返回旧成功 |

重复观察/范围构造对应约0.29s的候选窗口，**不是实测收益或3秒→500ms承诺**；
它将20K阶段计时与2048资格证据联系起来，尚未证明20K全路径均可共享。
快照投影遗漏尚未测独占毫秒，不能把最终423ms全算可省。大头归因已前置，避免微优化后继续遗漏主成本。
不承诺收益可相加：合并观察后，snapshot登记/后续final工作也可能改变，须以完整请求普通耗时为准。
不为每个didChange立即后台构建全Program；本轮已有连续编辑合并后的单次构建证据，
机械增加异步预热/防抖可能多建一次或延迟前台。详情约355ms的Worker外边界也不能未经队列证据归给诊断。

## 后续最小验证矩阵

1. 无修改重复列表/详情；局部单文件编辑、短暂语法错误、连续编辑/撤销；列表及详情语义一致。
2. import/导出/global augmentation、无关文件编辑、SDK/配置变化；不把语法声明集合不变当类型结果必不变。
3. 未通知同长度/恢复mtime、父目录/符号链接替换、新增负探测目标；旧请求拒绝、后继恢复。
4. 不同Program/owner/SDK/成员revision/roots与相同签名表象的负例；转交不重签来源、不交叉取消。
5. 最终窗口注入变化、取消、迟到响应、后继job复用；单一终态及原final输入集合完整。
6. 2048/20004及真实Photos：无关成员增长与真实依赖增长分开；记录Program大小/构建/解析/观察/实际OS调用，
   串行普通三轮中位/最大及资源，不以插桩差额当收益。Windows/Zed实际体验另验，协议不替代UI。

本轮对象身份诊断与新增计数诊断不替代修复回归或完整check:fast；未合并、发布、部署或清理缓存。
本报告是建议，不改变现有ADR状态或伪造新的架构审阅结论。

## 反审：原建议不能原样整批实施

本节为源码和既有证据复查，没有新增产品修改或测试运行；以下反例是新设计必须防住的场景，
不是宣称它们已在当前产品公开LSP稳定复现。

### 1. 同Program/同signature足以转交整份证明吗？不够

`ResidentObservation`混有Program输入数据和configurationCurrent回调；后者捕获生产者/检查上下文。
新方向只能共享前者，接收方仍建立自己的配置/取消/epoch资格；不转移旧job闭包，不复制valid布尔值。
`adoptValidatedProof`先写observation=undefined，再检查来源；若直接alias两个proof并调用它，
来源也同时被清空。这是拟议简化的反例，不是当前one-way路径已有的自我接管故障。
同样不能将query proof与旧global READY报告的可变证明直接合并，避免旧报告借新输入观察重新通过。

本地fork还暴露setProgramSourceFiles/deleteProgramSourceFiles（typescript.js:108174/108178）；
本轮未证明目标链会调用它们，但不能未经核实就假设任意同一Program对象的source集合永久不变。
共享资格须绑定本次受控编译同步后的原输入视图与真实scope；不通过跨请求只比较对象指针取巧。

### 2. “完整signature”是否就是完整输入键？这个说法也过宽

inputsFor的signature包含成员、roots、overlay及版本等信息，却没有逐项编码所有非overlay文档指纹，
也不包含目录证明生产者。documents Map与directories字段仍被实际准入使用。
因此同signature只证明已编码部分相同，不能拿它缓存整个inputsFor返回对象。
若依赖“非overlay内容一变就必推进generation/revision”的生产者合同，必须先核对并做公开回归。
结构上可构造相同签名/不同documents或目录生产者；尚未证明这是合法公开输入中的现有漏洞。

优先共用原生产者发行的不可变路径向量等纯数据，当前文档指纹、目录归属与接收方准入仍保留。
不能每次为判断是否复用又完整序列化/排序一次，否则只是将重复成本搬到新key上。
冻结新副本也不会自动复用旧副本；readonly Set或Object.freeze(Set)不证明集合内容不会变化。

### 3. 每请求只构造一次范围是否正确？只能限定为同一实际scope

completion-operation本来支持多组/自动导入批次，同一LSP请求可以切换roots和Program。
目标应是同一不可变输入视图只做一次纯派生；不能强制整个请求inputsFor调用数为1。
保留SDK/组/alias/overlay不同的分支；缺少可借数据走原路，已发现原输入失效则拒绝原请求。
不可把共享失配、实际失效都抹成cache miss，再清状态重签来源。

### 4. 加投影会不会破坏snapshot生命周期？需要覆盖完整链路

OwnedSnapshot的投影只能来自原加载stamp，不从当前stat给旧text重新盖章。
同版本Registry可能保留另一snapshot；adoptCompilerSourceFile转交时必须继续配对实际文本/原stamp。
strong LRU驱逐、compiler弱保有、forget/token变化、clear/reset/dispose都要覆盖。
弱inode、symlink及非规范stamp仍走原fallback，不为“零解码”硬改资格或路径大小写。
不增加按路径永久保留的Map；派生元数据随原snapshot/SourceFile生命期解除引用，并测新增内存。

### 5. 最终回调聚合只是实现细节吗？可能改变观察顺序

validateRequestInput保留首次注册的validate闭包。按路径保留“最新一次”会丢掉原加载期望，
同路径不同身份/别名/producer不能覆盖；聚合不能漏掉较晚追加的输入。
原final还有membership producer/consumer义务，不能把批量观察移到生产者之前并提前标成功。
因此先分清423ms的真实OS观察/guard/重复派发，再决定是否值得聚合，不预先开发通用批量框架。
ADR0058的低收益/额外状态反例仍有效。

### 6. 915ms能当作编译器固有成本放到最后吗？不能

安装的fork在getOrCreateSourceFileByPath（typescript.js:124507）内调用Host getScriptSnapshot、
getScriptVersion及Registry更新；915ms包含这些适配回调，不是已归因的纯解析/绑定CPU。
应前置测量Host各回调、版本/路径/token、旧源复用、新解析、模块解析/绑定及未覆盖部分。
嵌套区间只算一次，不能把Host时间再加到915ms外。
仅接上投影、得到零重复解码或完整回归全绿，都不能关闭列表仍约3秒的问题。

缩小Program也不能只用“噪声目前是export {}”作证明：无通知编辑可新增declare global，
普通导出变更会影响自动导入候选。先记录真实路由、现有作用域/索引资格与失败原因，
再验证完整候选、ambient/global augmentation及原final输入，不能把正常完整结果改成incomplete换快。

### 修订后的验收重点

| 必测反例 | 判据 |
| --- | --- |
| 小范围与超出实际强缓存窗口的编辑列表 | 观测确认compilerOwned实际执行；精确答案、原final仍在；未变化且合格输入不重复解码 |
| Registry用另一snapshot、token失效、驱逐后重访、reset/clear | 只转交原加载来源；不持有旧Program/历史文本；失效恢复与生命周期正常 |
| 同signature但documents/目录生产者变化、同generation不同roots | 不共享整个proof资格；保留当前真实输入检查，不洗白原失败 |
| 多批次、换组、同物理文件多别名、Windows大小写/弱身份 | 各scope独立；资格不符走原fallback；结果与拒绝语义保持 |
| 首次观察后依赖/SDK变化、取消、后继job复用 | 旧结果拒绝且单一终态；无旧取消闭包，不无谓重建 |
| declared-global/自动导入候选变化及partial SDK | 不丢完整候选，不将局部未知级联为全服务不可用 |
| 普通20K首次/热/编辑/撤销与实际项目路由 | 比较端到端及阶段/内存/转移成本；原超时样本保留，UI/耐久单列 |

第一片仅补已确认消费者遗漏，第二步即拆主成本；其他共享片逐一以资格反例和普通收益决定是否纳入。
若计数下降而耗时没有稳定改善，继续找原因，不以新抽象或完整门禁时长代替性能闭环。
不新增性能硬阈值，500ms仍是允许波动的目标，不通过改超时/内存线或缩结果范围获得绿色。

## 第二轮反审：按实际费用调整方案，不继续按调用次数排序

### 轻量聚合补测

冻结候选不变，先2048校准，再20004源default/controlled各一次串行诊断，三个会话原列表/详情断言通过。
20K正式诊断2026-11-29 04:57:16Z–04:58:09Z，协议驱动、合成SDK，不是UI或耐久。
私有 `lean-host-proof-counters.cjs` 只聚合计数和墙钟，不逐文件打印/取调用栈，不替换真实操作；
默认与controlled唯一目标配置差异为resident快路未设置/显式0，不能作为关闭产品能力的建议。

| 指标 | 默认resident | controlled resident=0 |
| --- | ---: | ---: |
| 列表客户端 / Worker ms | 3039.37 / 2872.71 | 2655.60 / 2612.43 |
| createProgram 次数 / 包含ms | 1 / 1045.52 | 1 / 1046.22 |
| Host getScriptSnapshot 次数 / 包含ms | 20057 / 342.83 | 20057 / 334.03 |
| Host getScriptVersion 次数 / 包含ms | 20111 / 105.82 | 20111 / 99.73 |
| Program observe 次数 / 包含ms | 2 / 498.62 | 1 / 273.77 |
| prepare期noise lstat 次数 / ms | 20002 / 170.53 | 20002 / 204.05 |
| query期noise lstat 次数 / ms | 254 / 2.54 | 254 / 2.48 |
| final期noise lstat 次数 / ms | 40004 / 327.77 | 40004 / 309.50 |
| final期noise stamp解码次数 / ms | 19620 / 37.52 | 19620 / 32.23 |
| final期noise stamp编码次数 / ms | 39240 / 58.73 | 39240 / 56.23 |

每配置只有一次、初始/后台与外部边界也有波动，不把383.77ms客户端差全部归给某函数或宣称稳定收益。
Host、observe等包含嵌套调用，表格不能求和；fs计数只覆盖noise路径，不冒充全进程IO。
createProgram默认样本约449.20ms落在已包裹子调用，剩余596.32ms尚未细分；
剩余仍含Registry/未包裹适配及观察开销，不得命名为“编译器纯CPU”。
Host两行是全job指标，不能不经父区间归属就宣称它们之和精确等于构建内Host时间。

原始 `lean-cost-{default,controlled}20004-new/`，聚合/冻结复核在 `lean-self-review-summary.json`。
该探针仍有每调用计时、分组和包装成本；不把诊断与普通三轮的差额当收益或纯探针开销。

### 被新证据纠正的判断

1. **“遗漏解码应主导优化排期”不成立。** 实测解码约38ms，相关final编码约59ms，
   不能用19620次将它扩大成423ms或3秒主因。补漏仍有价值，但应是一个小片；
   编码能省多少、路径计算和新增投影内存均需候选验证，不能先把96ms当净收益。
2. **“inputsFor重复排序很多次”在本例不成立。** 准备期三次normalizedSourcePaths共0.015ms；
   两次query inputsFor内部的归一化合计约0.029ms。
   query所有归一化约108.26ms，主要位于两次observe的Program根列表比较中，已包含在observe时间。
   因此先修“数组复制导致miss”不是当前主因方案，不另加路径memo。
3. **“两个proof对象就必须双向共享”不成立。** 关闭原可选resident机制后，observe由2变1，
   构建/快照/版本及各阶段noise叶子检查数保持相同，公开列表/详情正确。
   这支持先审计前置捕获的预热职责；它不证明能无条件删除所有路径的捕获，也不证明后续引用成本不变。
   优先让必需query-inputs观察一次生产，复用已有query→resident交接，避免新增反向借用协议。
4. **“915ms是vendor固有成本”不成立。** 新探针直接给出了较大的Host窗口。
   下一个细分点应是现有snapshot/token/版本/Registry交互及实际scope，而不是换编译器或再实现增量。

初步派生计数还记录20002个noise各只有一次createLanguageServiceSourceFile；
该计数器不覆盖全部增量更新/解析入口，不能把它升级成“所有AST肯定未重解析”的结论。
SourceFile身份/版本、Registry更新与增量解析仍需各自证据，不能仅凭无create事件断言。

### 更小的实施方向及必要对照

- 先分清唯一必需输入观察、可选resident预热、全局READY认证和独立final四种职责。
  全局READY证据不能被可变query proof覆盖，最终阶段不能借query的valid替代。
  暂不把双向共享列为预选实现；先证明收敛生产职责的可行性，保留所有原输入义务及默认引用能力。
- snapshot投影补漏保留为独立最小片，不为它引入更大缓存系统，也不因此拖延主成本定位。
- Host进一步只分snapshot获取/token/版本指纹/Registry路径等已测窗口。
  已有offeredFingerprint、弱snapshot和路径缓存先盘点，避免再做一套；不能缓存磁盘有效布尔值。
- 补全变快后必须接着测详情、跳转和首次引用，检验是否只是延迟预热、转移代价。
  SDK partial、无完整成员、旧报告仍READY/已失效、API异常/取消、后继job复用必须保持原行为。
- 缓存边界测试既要验证实际compilerOwned分支，也要区分文件数与字节驱逐。
  合法源码单文件读上限为4MiB，不能造一个超过8MiB文件来测试8MiB缓存驱逐并把拒绝当缺陷；
  应用多个合法文件跨总字节预算，或明确标注受控预算夹具。

本轮只增加诊断和修订建议，1126输入/5产物核对不变；没有实施产品修复、改阈值、合并或部署。
