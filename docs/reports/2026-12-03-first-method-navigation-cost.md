# 30K首次方法跳转耗时：ADR0064候选

日期2026-12-03；本轮只诊断，不修改产品、部署、提交或合并。
证据根E=`.bench/first-method-cost-20261203/`。

## 结论与计时口径纠正

上一轮2543.86ms是**首次方法跳转**，不是会话第一笔定义请求。
原顺序是局部变量`extensionWindow`两次，然后方法`this.parseWant(...)`两次，
再参数`want`、顶层`TAG`各两次；原文、编辑、撤销三个版本，共24次。
原会话第一笔局部变量定义为27.53ms。

此次同条件普通对照复现首次方法2266.72ms、重复158.77ms，24/24结果精确。
分段样本2721.70ms、CPU采样样本2723.67ms，均另列，不能套用占比虚构普通样本的阶段毫秒数。
主要成本是**首次项目组范围准备及Program/绑定建立**，不是方法名字查找本身。

计时在`currentDocument=document; engine.sync(document)`之后开始，
从调用`engine.define(query)`前到`await`返回后；包含define内部再次sync、局部路径尝试、
项目准备、编译器、结果核验。之前的严格初始化、第一次外部sync、探针序列化落盘均不包含。
没有LSP父线程/Worker调度、IPC、Zed或原生索引进程；排队与UI时延在本组件场景未测，不能填成零。

## 冻结输入和运行身份

- 父提交`47cad0881969f447ebca3c0ae58f93e9d1fa630f`，分支`fix/cold-worker-preparation-owner`，
  叠加现有未提交ADR0062/0063/0064候选。`before.json`保存组件源码和全部10个CJS身份。
- 原隔离Photos：`.bench/index-versioned-maintenance-20261104/final-acceptance-36/harness/project`，
  29995个生产源码，不改用户原项目；编辑仅为内存overlay，最后校验磁盘原文未变。
- 文件`product/phone/src/main/ets/picker/PickerUIExtensionAbility__copy_003.ets`，
  查询零基48:37，`parseWant`声明68:10–68:19，完整精确Location逐次保留。
- 原文SHA256 `abde5c958e758df9ae1e8aa248c3353b8517c5eb8ff55bb4f26144aa2d0ab22d`。
- Node20.19.5，默认snapshot环境未配置，TRACE=0、closure profile。
- SDK `/Applications/DevEco-Studio.app/Contents/sdk/default/openharmony`，API24/6.1.1.125；
  项目API20，实际准备报告partial，不能当READY场景。
- ohos-typescript4.9.5-r10，编译器SHA256
  `af9e3c4689e3250de1d869b219abb76081c6ea1d3df81bd6b8f6a74c3174b6bc`。
- 普通与独立CPU运行组件SHA256均为
  `7ba467eb4788456082ec487302c5e3414885449f5ae183e3a06a6636f1dbffb4`，与上一轮最终候选一致。
  分段产物`17613a47a9630654b81cc0bab4402f1736014ea6ef880852e79e2e253417399e`有诊断探针，单列。

## 串行复现结果

| 运行 | 严格初始化ms | 首次方法ms | 原文重复ms | 编辑后首次ms | 撤销后首次ms |
|---|---:|---:|---:|---:|---:|
| ordinary01普通 |102541.08|2266.72|158.77|741.71|721.81|
| coarse01分段/计数 |103127.27|2721.70|206.93|919.24|847.41|
| cpu01独立采样 |107745.21|2723.67|180.74|820.93|801.93|

各24/24精确，总72次组件查询；这不是三轮普通基准，也不是UI/耐久验收。
分段比普通首方法慢约20.1%，采样约20.2%；单组串行不能区分全部探针扰动、JIT/GC与自然波动，
不将454.98ms差额直接归为产品成本或全部归为探针成本。
外部210秒组件观察期限、1GiB磁盘保护保持；没有引入Node RSS停线或改产品/V8/恢复参数。

## 首次方法的互不重叠分段

来自coarse01内部测量窗口2721.586ms。`stage-summary.json`记录每行所用独占self标签，
集合互斥；不把Program内解析、checker内绑定或图核验内binding回调再次相加。

| 工作 | ms | 占比 |
|---|---:|---:|
| 首次依赖范围选择 |769.11|28.26%|
| 首次图/绑定核验 |377.65|13.88%|
| 其他工作区/作用域/上下文准备 |571.91|21.01%|
| 新Program构建，含LS源码创建 |686.60|25.23%|
| checker创建与绑定 |103.96|3.82%|
| 编译器定义查找独占 |18.19|0.67%|
| 查询回调其余工作及最终核验 |183.01|6.72%|
| 其余边界/映射及未细分 |11.15|0.41%|

前三行约63.15%是项目组前置准备，Program/checker约29.05%；最后独立owner循环含约64.56ms，
其中独占59.79ms，其余为嵌套scope/membership核验。查询回调的其他117.55ms仍未进一步细分，
不能把它全部命名为磁盘校验。剩余11.15ms也不猜测归因。

子区间只解释父区间：LS源码创建87次、57.70ms包含于Program的686.60ms；
绑定482次、98.18ms包含于checker的103.96ms；collectStaleSources一次93.96ms包含于图核验。
本轮没有记录87次源码创建的逐文件参数，不能只因数量等于项目文件数就断言它们全部是项目/SDK解析为零。
重复方法没有新LS/Program；其编译器定义查询独占约0.43ms，余下主要是准备和证明维护。

## 为什么初始化后还有首次构建

调用链及当前源码位置：

1. `legacy-semantic-engine.ts:179`的define先尝试`source-local-navigation.ts`的局部路径。
   `localNavigationToken`/`invokesValue`不允许把被调用的方法/属性名当作仅靠局部词法即可回答的目标。
   `extensionWindow`可用单源路径，`parseWant`进入`navigation-query.ts:14`的项目导航。
2. `interactive-workspace.ts:71`准备当前工作区，`type-engine.ts:186`选择语义组；
   `semantic-groups.ts`的select/decorate调用`ProjectOperationScopes.project`。
3. `project-operation-scopes.ts:85`组合allowed、roots与范围证明；
   `scope-dependency-graph.ts:138`首次没有选集缓存，需要`independentMandatoryGlobals`、影响传播、
   路径身份与选集构造。`scope-independent-globals.ts:9`检查全局绑定冲突与闭包，不能只看目标文件。
   观测图30414节点、29995个项目角色；本轮未记录allowed参数长度，不能将其直接等同图节点数。
4. 初始化`initial-semantic-contexts.ts:26–36`的SDK-partial分支同步SDK owner并建立纯元数据scope，
   随后return，未执行完整SDK分支的prepareInitial项目组预热。
   `semantic-groups.ts:70`也明确元数据分类不创建项目Program。
   因此SDK已准备不等于此次项目组Program已存在，局部LS也不等于项目组LS。
5. 当前方法入口新增一份LS、一份oldProgram=false的Program；
   实际Program482文件：87项目、282在所选SDK路径下、113其他输入（完整路径已保存）。
   不是将29995项目源码全部送进Program。
6. `typescript-language-service.ts:719/1208`先取得实际Program再查定义、映射结果；
   `type-workspace-entry.ts:83`及`request-input-validation.ts:402`结清结果/范围/owner核验。

安装编译器相关源码：synchronizeHostData124351、createProgram107890、
createTypeChecker45964、bindSourceFile42257。程序版本/哈希如上，不套用上游其他版本行号。
Program构建区间包含Host、输入读取、模块解析及路径处理，不是全部时间都在编译器纯算法。

`currentNodes`观测进入2次、collectStaleSources一次，final再进入一次仅约0.024ms。
进入次数不等于完整扫描次数；已有committedCurrent快路在后续已建立状态上仍生效。
ADR0064消除的是健康热查询的重复证明，不会凭空建立尚不存在的组选择/Program。

## 文件访问与CPU交叉证据

coarse01首次方法：lstat11313次、nativeRealpath6769次、stat6561次、open509次、fstat1015次。
其中query验证域open482、fstat964；这些是调用次数，不是独立源码数。
阶段标记prepare/query/final描述验证域状态，不是严格的时间顺序；同步准备内部也可能进入query验证域。
未采readSync次数，不能凭readFileSync仅2次推导没有读取其他源码。

独立CPU采样原始窗口4389.00ms；inspector/post调用栈中的dispatch1664.95ms位于计时外，
从采样统计剔除后剩2723.24ms，与实际query2723.67ms一致。Profiler.stop另为36.84ms，
也未计入query。原始cpuprofile、未剔除与剔除后的分析均保留，不把这些探针开销算产品成本。

采样窗口内self：node:path.resolve379.34ms/13.93%，native realpath237.71ms/8.73%，
GC231.70ms/8.51%，independentMandatoryGlobals221.73ms/8.14%，native read216.60ms/7.95%，
resolvedPathIdentity119.87ms/4.40%。它们支持路径归一化、范围选择和输入IO占用明显，
不能与上面的wall阶段表相加，也不能用这一轮GC解释普通对照的波动。

## 下一步边界

优先审视已初始化元数据到首次组选择/证明之间的派生状态复用，以及对实际活跃组的安全准备；
再拆Program中的Host/读入/路径成本。不要通过把全项目全部Program预建、隐藏partial、跳过边界或
删除最终64.56ms核验冒称解决2秒；仅优化最终核验不是本次主要收益来源。
当前没有实施上述优化，未承诺可测之前的收益或低于1秒。

复现命令（Node20，输出目录需未存在）：

```sh
python3 .bench/first-method-cost-20261203/run-stages.py
python3 .bench/first-method-cost-20261203/run-cpu.py
python3 .bench/first-method-cost-20261203/analyze.py
python3 .bench/first-method-cost-20261203/summarize-stages.py
python3 .bench/first-method-cost-20261203/analyze-cpu.py
```

`analysis.json`、`stage-summary.json`、`cpu-analysis.json`与各目录result/events/resources是原始证据入口。
首次观测器dry-run拒绝esbuild参数options改名，已记录为诊断工具问题，唯一匹配断言保留。
产品及全部CJS前后未变；本轮没有产品修改，无需把此前3024/3024完整检查宣称为新跑了一次。
