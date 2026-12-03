# 查询核验是否必要：行业对照与新鲜度合同重审

日期2026-12-03本地。用户质疑核验必要性，要求当前30K重复方法跳转进入1秒以内。
本轮先重新评估模型，不把现存ADR当成不可修改的性能下限；没有修改产品、部署或合并。
父main47cad0881969f447ebca3c0ae58f93e9d1fa630f，沿用未提交cold-preparation-owner候选与ADR0063实现。
证据R=`.bench/method-navigation-residual-20261203/`，前轮E=`.bench/method-navigation-implementation-20261202/`。

## 结论

用户质疑成立。把“必须对输入快照给出正确答案”扩展成“每个请求重新核实全部相关磁盘事实”，
再把执行它的全部成本称为必要工作，是此前分析的错误前提。
前者需要保留，后者是本项目更强的新鲜度取舍，不是所查语言服务器的通用查询模型。
现有重复遍历和加严合同的成本要分开处理，不应只把约9万次stat改成更快的9万次stat。

## 一手资料与边界

Context7先解析TypeScript/rust-analyzer/clangd，三次均HTTP传输失败，未取得库ID或正文。
随后实际读取官方网页。它们是此次访问时的设计文档，不冒充固定发布源码：

- [TypeScript Language Service API](https://github.com/microsoft/TypeScript/wiki/Using-the-Language-Service-API)：
  Host管理、监控和维护输入，ScriptSnapshot描述文本和变更范围，分析按需执行。
  此文档不承诺无通知磁盘写入必在下一查询被同步发现。
- [rust-analyzer architecture](https://rust-analyzer.github.io/book/contributing/architecture.html)：
  分析器以驻留输入和项目图为ground state，核心不做IO；apply_change维护输入，Analysis是快照。
  函数体编辑应尽量不使全局派生数据失效。这里是其分层，不说明所有语言服务操作完全没有磁盘访问。
- [clangd threads](https://clangd.llvm.org/design/threads)：
  调度写入更新AST，普通读操作使用相应AST，顺序保证读取先前写入；补全还明确允许使用已有preamble。
  不把其补全陈旧preamble策略直接当成本项目已批准的定义/重命名语义。
- [clangd indexing](https://clangd.llvm.org/design/indexing)：
  编辑文件动态索引与后台全局索引分层。不能据此声称全局索引任何时候都完整或无陈旧窗口。

固定版本补证：沿用此前已取证RA05f8122972869e0e2426bed8cbaa241cc80a7f95架构文档
（R之前的`.bench/worker-cold-industry-review-20261202/upstream/rust-analyzer/`），
以及实际安装ohos-typescript4.9.5-r10，编译器SHA256
af9e3c4689e3250de1d869b219abb76081c6ea1d3df81bd6b8f6a74c3174b6bc。
后者`lib/typescript.js:124351`的synchronizeHostData：host.getProjectVersion未变且无自动类型指令变化时直接return。
版本变化或缺少快路径仍可能检查Program文件/解析状态，不能声称TypeScript任何请求都是O(1)。
官方固定TS/RA源码URL此次web读取失败，不把未取得正文的链接作为新增源码证据。

## 本项目多做了什么

| 工作 | 必要性与执行位置 |
|---|---|
| 文档版本、输入epoch、取消、lease/Worker世代与发布资格 | 查询/发布保留；不能让旧响应冒充新输入结果 |
| 实际读入源码/SDK/配置时的路径、链接、工作区边界及读窗口 | 输入获取和更新时保留；新/失效/不确定路径重新取证 |
| 完整成员发现、全局增强、负解析依赖的维护 | 初始化/变更传播/恢复需要；不等于每次点击都重新扫描全部磁盘成员 |
| 图和绑定约8万回调的逐请求重新登记/遍历 | 不是查符号本身；需审计为何不能由已提交输入版本及派生状态共同维护 |
| 查询前后全成员物理核验、源码最终后侧读取 | 本项目较强的未通知磁盘变更合同，不能只因代码有它便认定是行业必需 |
| 跨输入层给同一事实重复执行证明 | 无一般必要性；本轮0063只消掉了一部分，不能作为整体完成声明 |

当前实际语义查找已复用Program/AST，重复方法没有新建Program。慢的是其外围资格证明。
所谓“已有版本快照＋增量”并未让这些外围证明全部转成按变化维护。

关键代码：complete-membership-proof.ts:100–125每次真实扫描全部tokens；
scope-dependency-graph.ts:205–235重新检查边界与节点/绑定；
loaded-configuration-witness.ts:314–375原事实核验与逐owner登记；
configuration-source-identity.ts:31–44保留原Native第一侧与后侧raw。
这里的Native成员生产者的终检是Node代码，不等于Rust索引进程做这些stat。

## 最新分段与反证实验

同隔离Photos29995生产源码、相同SDK/API24与项目API20 partial、parseWant48:37、Node20.19.5。
R/lite01完成24精确查询后，再对第25次热方法单独CPU采样；不是Zed UI或公开LSP端到端计时。
轻量分段的original/编辑后/撤销后重复分别1967.13/2116.60/1992.06ms，不能套用旧重插桩3530ms占比。

代表original重复的独占分段（不再叠加父包含区间）：

| 工作 | ms | 占比 |
|---|---:|---:|
| 查询同步输入准备中的成员核验 |379.53|19.29%|
| 最终成员核验 |395.77|20.12%|
| 最终源码边界核验 |325.69|16.56%|
| 最终其余图/绑定核验 |310.84|15.80%|
| 查询侧图与边界核验 |329.51|16.75%|
| 编译器定义/Program同步入口合计 |0.56|0.03%|
| 其余准备、Map处理及未单列部分 |225.23|11.45%|

独立CPU样本查询窗口2293.87ms，对应wall2294.10ms；移除查询外Profiler.stop的1792.13ms，
窗口内GC41.45ms保留。self采样：lstat789.24ms/34.41%，realpath143.52/6.26%，
validateRequestInput317.97/13.86%，requestConfigurationIdentity97.43/4.25%，
consumeRegularObservation68.34/2.98%，GC1.81%。这不是另一套可与上表相加的阶段时间。

R/raw-metadata-calibration.json：相同29995生产源，三轮扫描89985次；纯Node lstat三样本中位1007.13ms，
加token比较中位1208.76ms。采集最初误含5个ohosTest文件，断言拒绝；排除项依据默认product目标，
错误证据与最终路径清单SHA保留。该微基准不含目录边界/取消/最终围栏，不能替代产品正确性检查或当数学下限。
单线程Rust同样工作没有显示加速；R/rust-metadata-calibration.ndjson保留反证。
有限并行PoC保持三轮之间join边界与全部文件字段比较：1线程中位1274.30ms，2线程665.68ms，
4线程422.79ms。只证明本机Mac的并行吞吐可能性，不含IPC/产品生命周期，未验证Windows和变更竞态。
**这个PoC不是采用每次全盘证明模型的理由，不能据此承诺产品已低于1秒。**

## 应调整的方向

默认交互契约应重新设计为：对已提交、完整同步的服务端输入版本给出正确答案；
编辑/保存/外部文件事件更新VFS与命名空间版本，沿真实依赖传播失效，稳定派生状态跨请求复用。
查询固定这个版本，发布检查当前版本、取消、owner/世代以及必要结果来源，不再一律重放全盘物理证明。
这不是只缓存valid=true，也不是不维护真实依赖或把完整引用退化成部分成功。

缺事件的处理必须明确：检测到watch溢出、重连、目录替换、配置/SDK不确定等，则标dirty/uncertain，
重扫重同步后推进版本；显式resync/必要的后台对账提供恢复。
没有任何已知事件的外部写入若要求“下一请求立刻发现”，普通版本模型本身不承诺它；
需可靠平台变更序列、受控写入或保留显式严格核验路径，不能声称仅watch就证明了磁盘没变化。
目标文件实际加载、路径身份和链接/工作区边界仍保留，不全路径小写，不吞未知或完整性错误。

这应作为明确的新ADR修订，而不是暗删检查：Accepted ADR0019决定7及其2026-10-21阶段独立核验约束，
以及Proposed0036/0037/0044/0063的下游执行要求需要逐条界定保留/替代。
Rejected0039仅mtime目录捷径不应复活；输入版本维护不是其“目录没变就视作全文件没变”假设。
现有无通知变更测试先保留；新合同必须区分“收到事件/同步已完成后必须新鲜”与
“原始磁盘无事件已变化但模型尚未获知”，不能直接改断言获得GREEN。

本轮不把旧ADR追认为更宽合同。先审清这项取舍，后续再按TDD实现模型变化，
有限并行只作为严格检查/恢复阶段的执行优化备选，避免继续为错误的热查询工作量模型加速。

## 验证状态

上轮23/23定向、54/54规模LSP与Photos配对仍保留。新完整check:fast于用户调整优先级后
主动停止，447通过/0失败前缀不是全量PASS；1148输入/4产品产物未变，单个测试driver重建单列。
E/full-final1/interruption.json记录原因；无Zed进程被停止。此次只有取证脚本/文档变动，产品未改。
