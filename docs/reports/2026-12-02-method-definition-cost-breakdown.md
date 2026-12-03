# Photos 方法定义跳转：当前候选耗时定位

2026-12-02。关联既有 **NAV-REPEAT-001**；本轮仅诊断，没有产品修复、部署、提交或合并。

## 结论

当前候选仍复现 `parseWant` 方法跳转慢。两轮普通组件计时：首次4.63/5.06秒，重复6样本中位
2340.91ms、最大2662.29ms。独立分段中约93.92%落在成员身份、依赖绑定及最终注册输入验证。
热查询没有新增Program，真正定义查找约0.50ms，不能把两秒解释成SDK重解析或重新编译。

这是实际Photos隔离副本的生产语义组件，不是Zed UI或完整LSP端到端。
父线程/Worker调度、Native索引并发、传输、Zed显示的额外成本未测，不假定为零。

## 冻结身份、输入与复跑条件

- 父main：`47cad0881969f447ebca3c0ae58f93e9d1fa630f`；本地未提交分支
  `fix/cold-worker-preparation-owner`。包含本轮已验证准备owner修复，不把父SHA伪装为候选完整身份。
- 证据根E：`.bench/method-navigation-cost-20261202/`。
  `summary.json`核对244个实际组件输入逐文件相同；另对照上一完整门禁冻结的1142输入和10个CJS，均未改变。
- Node20.19.5，ohos-typescript4.9.5-r10；编译器SHA256
  `af9e3c4689e3250de1d869b219abb76081c6ea1d3df81bd6b8f6a74c3174b6bc`。
- 隔离Photos：`.bench/index-versioned-maintenance-20261104/final-acceptance-36/harness/project`，
  实测29995源码。没有操作原项目或用户未保存窗口。
- SDK：`/Applications/DevEco-Studio.app/Contents/sdk/default/openharmony`，API24/6.1.1.125；
  原项目目标API20。实际准备报告仍partial/sdk-inputs-incomplete，没有伪造READY。
  三次准备的源码namespace摘要同为`a14ff83609e025644c94bb9946c536f774a3d03de570d07fe5af9eaf3ff33608`。
- 文件：`product/phone/src/main/ets/picker/PickerUIExtensionAbility__copy_003.ets`。
  `this.parseWant(...)`查询位置零基48:37（编辑器49行38列），原文声明零基68:10–68:19。
  文件SHA256 `abde5c958e758df9ae1e8aa248c3353b8517c5eb8ff55bb4f26144aa2d0ab22d`。
- 沿用原24操作序列：原文/overlay编辑/撤销三个版本，各依次局部变量、方法成员、参数、TAG，
  每目标首次和重复各一次。编辑是在`session.getUIExtensionHostWindowProxy();`后加一行
  `void extensionWindow;`，只修改内存overlay，未写回磁盘。
- `engine.sync(document)`在每次计时前；从调用`engine.define(query)`到Promise返回计时，
  不含前面的初始化，也不含保存结果JSON。所有返回URI和完整UTF-16范围严格比对。
  “首次”是该目标在当前文档版本下首次，不是每次重启独立冷进程。
- trace=0；普通组仅保留原轻量LS/Program构造计数，不启用本轮分段/FS探针。
  诊断组额外计时同步span、计数FS与验证对象；不混入普通分布。
- 沿用历史driver的210秒外部观察截止，不是产品截止；本轮未触发。
  工具轮询磁盘，观测最低约5.4GiB，未到既有1GiB保护标准；历史driver没有自动磁盘采样停测逻辑。
  没有恢复2/4GiB RSS停线，没有修改产品阈值、V8或用户进程。

## 普通计时与独立分段

两次普通运行与中间的独立诊断串行执行；各24/24精确，正常exit0。
原始UTC起止和PID在各目录controller.json：ordinary01 14:45:21–14:47:25，
diagnostic02 14:49:33–14:51:38，ordinary02 14:53:31–14:55:30。
初始化分别104714.13、102614.52、99180.06ms；不将这些波动归因于本轮优化。

| 状态 | ordinary01 ms | ordinary02 ms | 独立diagnostic02 ms |
|---|---:|---:|---:|
| 原文方法首次 | 4632.43 | 5063.69 | 5265.80 |
| 原文重复 | 2353.85 | 2300.64 | 2660.52 |
| 编辑后方法首次 | 2597.89 | 2459.88 | 2992.93 |
| 编辑后重复 | 2327.98 | 2662.29 | 2660.60 |
| 撤销后方法首次 | 2867.86 | 2606.00 | 3015.42 |
| 撤销后重复 | 2432.04 | 2200.61 | 2611.69 |

分段使用diagnostic02的版本1重复请求，UTC14:51:23.717开始。
观察边界2660.467ms，外层driver2660.521ms；差约0.054ms属于观察调用外壳。
下表只加每个同步span的self（inclusive扣除已计时子调用）及剩余未覆盖区间，无重叠相加：

| 独占类别 | ms | 占观察边界 | 实际工作 |
|---|---:|---:|---|
| 全成员及路径身份核验 | 845.12 | 31.77% | membership.current核对成员、文件token/资格及目录边界 |
| 依赖图/绑定有效性 | 820.86 | 30.85% | currentNodes、collectStaleSources、bindings.current，检查保留的源与解析见证 |
| 其余最终注册输入验证 | 832.85 | 31.30% | finalOwners循环及直接input.validate；已扣除上两类嵌套工作 |
| 编译器入口合计 | 0.53 | 0.02% | getProgram/synchronizeHostData/getDefinitionAtPosition的独占总和 |
| 其他 | 161.11 | 6.06% | 上下文适配、scope/roots组合、目录复核、结果及未细分开销 |

其中真正getDefinitionAtPosition inclusive0.498ms；getProgram inclusive0.032ms含sync0.018ms，
这三个包含区间不可再次相加。未覆盖同步span的边界约0.205ms；“其他”不是全部未测，
也不能称为GC或纯磁盘时间。没有分别量出内核等待/GC/CPU的完整占比。

另一套外层切分：查询上下文准备1286.86ms，验证scope内实际回调29.44ms，
该scope回调外设置/独立终检/收尾1342.98ms，其余约1.19ms。
这是与类别表交叉的视角，不能再加到类别表。回调29.44ms含准备资格/适配，不能全部叫符号查找。
这里的“查询上下文准备”也不是WorkerProjectPreparation的初始化任务，不意味着每次重跑initialize。

## 首次与编辑后为什么额外慢

分段首次5265.80ms内，compiler.sync803.25ms包含在getProgram803.28ms中，不能相加；
graph.roots798.92ms self反映首次依赖作用域推导/物化，热态该项约4.90ms。
首次还包含额外文档/作用域准备等成本，不能仅凭首次减去热态把所有差额叫Program构建。

编辑后首次2992.93ms内，Program同步178.22ms；撤销后首次3015.42ms内为163.79ms。
两次后续热请求该项均约0.02ms。增量Program更新在工作，反复执行的大范围证明仍在。
普通组不含这些细span，不能把分段毫秒直接塞回ordinary01的4632.43ms或2597.89ms。

## 工作量与计数口径

选定重复请求实际Program **482文件＝87项目源码＋282 SDK＋113其他**，新增Program0。
构造计数从前一查询到本查询未增加；getProgram3次、sync4次是调用，不是3/4次重建。

| 实际调用/对象 | 准备 | query观察 | final观察 |
|---|---:|---:|---:|
| lstatSync | 30999 | 28991 | 87754 |
| 其中项目路径 | 30770 | 28289 | 86825 |
| 其中SDK路径 | 156 | 473 | 629 |
| Node realpathSync.native | 732 | 811 | 1430 |
| 加载见证scan回调 | 2 | 79057 | 158247 |

lstat总147744次、其中项目145884次；它们是含重复/目录检查的调用数，不是唯一文件数或读源码次数。
realpath总2973次，这里的native是Node文件系统API，不是启动了原生索引进程。
openSync86、fstatSync172次；未按读写/路径细分，读取字节、AST解析文件数、递归枚举次数未测。
不能把这些计数直接称为15万次源码读取或重新解析SDK。

图30414节点/29995源role，currentNodes入口query2次、final1次，存在原同阶段组合memo，
不能将入口次数视作3次完整遍历。membership.current入口prepare2次/query1次/final1次也有观察复用。
最终Map **79061个对象**：79059普通输入、1 membership、1 membership-consumer，另1份成员义务。
对象数不等于唯一文件数；finalOwners inclusive1331.99ms已包含membership等子工作，
不是表中832.85ms之外还能再加的成本。显式身份reset/clear不到0.1ms量级，不能把此慢点称清理Map。

## 代码因果链与ADR关系

公开路径静态核对（本次未测父端区间）：
`register-navigation.ts:6` → SemanticRequestRunner → `semantic-worker-proxy.ts:266`
→ WorkerProjectPreparation.request → Host/监督队列 → `semantic-worker-runtime.ts:309`。
本次实际测量从其后同一生产语义引擎开始：

1. `legacy-semantic-engine.ts:179 define`：方法成员不满足source-local绑定资格，进入
   `navigation-query.ts:15 runNavigationQuery`，在同一同步输入准备中调用prepare/define。
2. `interactive-workspace.ts:71 prepareInteractiveContext` → `ProjectOperationScopes.project:85/ensure:120`：
   投影实际Program roots，却继续携带membership、graphCurrent、configuration.current的scope证明。
   所以“Program只有87项目源”不等于“证明只检查87源”。
3. `complete-membership-proof.ts:95 current`：遍历原tokens，逐叶lstat，核对目录/身份/资格；
   准备可复用同阶段观察，独立final仍重新观察。
4. `scope-dependency-graph.ts:190 currentNodes`：失效发现调用collectStaleSources，正常证明执行
   validationSteps；`scope-source-boundaries.ts:57/63`仍遍历保留源。
   `scope-module-bindings.ts:132`的闭合binding验证自身freshness及依赖。
5. `loaded-configuration-witness.ts:313 freshness`：固定事实保存的是来源，不是valid=true；
   scan比较当前文件/路径身份、原owner/reset/revision并登记原最终义务。
6. `type-engine.ts:265`定义回调及`type-workspace-entry.ts:83`租约内资格/源码/结果scope核验；
   `request-input-validation.ts:388 withRequestInputValidation`在新身份阶段逐个执行最终input.validate，
   这正是832.85ms桶的主要调用来源。该桶包含验证函数执行，不是单纯Map迭代或资源释放。

根因是**方法查询仍消费全项目级排除/输入证明，Program缓存没有消除这份证明的遍历和独立终检**。
同一partial项目的局部/参数/TAG控制走已证明的单源资格，没有同等两秒成本；不能把SDK partial本身
或“缓存全未启用”当根因。跨请求结果有效性/未通知磁盘变化仍必须有证据，不能直接缓存valid=true。

- ADR0051/0052：局部源域快路径，不承诺任意方法成员；本方法确实走其外的路径。
- ADR0055/0056：复用原拓扑/按绑定所有者去重，不把全项目证明缩成请求必要读集；相关优化存在，剩余规模成本也真实存在。
- ADR0057：同阶段SDK baseline观察复用，独立final/raw边界有意保留；不能解释成已消除全部大图/成员成本。
- ADR0037/0044/0045：独立终检、原输入读集和有界复用约束；优化应改变生产者/消费者证明范围并保持等价正确性，不能删终检。
- ADR0062：修首次失败后漏准备及期限归属，不是本两秒核验链的优化；1800秒不导致本例慢，也不使其变快。

最小后续方向按证据排序：收窄方法查询实际消费的成员/绑定/配置证明；审计prepare和final的观察与委托顺序；
治理79061对象逐请求登记/终检的必要范围。保留未通知修改、链接/目录替换、overlay、取消/配置/世代变化对照。
本轮没有实施这些优化，也不把约2499ms诊断桶直接宣称全部可省。

后继[设计自审](2026-12-02-method-navigation-proof-design-self-review.md)已撤回“先调整final顺序”作为
默认首步的建议：现有观察复用和后侧raw不可忽略，ADR0058类似实验仅约2.9%热态改善且未纳入。
原优化方向不等于已批准实现；以该自审的收窄顺序、公开无通知增强反例及拒绝条件为准。

### 历史ADR审计：不是新建的单独场景

用户追问“同类核验不是已经由ADR解决，是否又是一个场景”。结论：这是既有NAV-REPEAT-001
完整查询证明范围未闭环，本次把它在当前候选和方法成员上重新量化，不应再建一个parseWant专属性能问题。
目前证据指向原有剩余成本，不是已证明旧优化被撤回的新回归。

| 既有决定 | 实际完成的事 | 此次为什么还慢 |
|---|---|---|
| ADR0048 | 未变源码内容摘要复用，避免反复内容读取/哈希 | 决定明确保留每请求成员/路径新鲜度检查，不承诺规模无关 |
| ADR0051/0052/0053 | 局部声明引用、局部值/参数/模块私有变量定义使用有界源资格 | 0053明确普通类成员/导入/类型仍完整回退；本方法不在限定域 |
| ADR0055 | 补齐同步交接消费者、复用加载事实条目数组 | 不是将完整查询证明收窄成必要读集；无收益的新消费框架已撤出 |
| ADR0056/0057 | 同一原绑定步骤去重、query阶段SDK观察复用 | 仍检查必要原owner及独立final，未承诺消除全成员/图遍历 |

尤其0053记录实际fork的模块增强反例：导出类private方法完整定义有2个，单源只得1个；
正式回归`tests/semantic/navigation-source-input-qualification.test.mjs:331`仍要求
不能凭same-file/private/default排除外部增强。这解释了为何没有把任意方法硬塞入局部快路径，
不证明每次方法查询必须执行当前147744次lstat。

“所有入口已接入共享观察”“局部源域摆脱总成员扫描”和“所有查询证明范围已优化”是三种不同结论。
前两项有代码和回归，第三项尚未完成。ADR0044要求保存消费者必要读集，不能将其解释成必须在每个方法
查询上重新消费整个已登记根图。应在同一既有问题下治理普通成员/导入/类型的证明范围及终检组合，
保留真实依赖、负查找、增强/全局排除与最终独立新鲜度；不为每个符号增加特判或重复的缓存管理器。

## 复跑、校准失败与边界

```sh
env COMPONENT_REPO="$PWD" COMPONENT_OUTPUT="$PWD/.bench/method-navigation-cost-20261202/new-ordinary" \
  /Users/liuhui/.nvm/versions/node/v20.19.5/bin/node \
  .bench/method-navigation-cost-20261202/photos-ordinary.mjs

env COMPONENT_REPO="$PWD" COMPONENT_OUTPUT="$PWD/.bench/method-navigation-cost-20261202/new-diagnostic" \
  /Users/liuhui/.nvm/versions/node/v20.19.5/bin/node \
  .bench/method-navigation-cost-20261202/photos-diagnostic-v2.mjs

python3 .bench/method-navigation-cost-20261202/analyze.py
```

输出目录必须不存在，避免覆盖。原脚本/observer、内存bundle、逐请求结果、事件、进程采样、控制器、
输入哈希和精确oracle均保留。分析脚本核对三运行同输入、所有span独占和非负、分类和等于总边界、
原文/SDK包摘要未变、最终1142输入/10产物未变。三运行合计72/72精确，不是72个独立用户场景。

旧observer引用已迁走的preparePartialWorkspace，diagnostic01在引擎初始化/查询前失败，原console保留；
改为当前prepareOperationWorkspace并做零查询安装校准后才执行diagnostic02，未放宽测量断言。
第一条独立安装校准命令错误给Module._compile传undefined文件名，Node20自身断言exit134，零项目查询；
显式传文件名的后继校准通过。该工具错误不是产品Worker崩溃，见calibration.json。
诊断和普通时延差同时含探针与环境波动，没有量出纯探针开销；不据此宣称性能改善或退步。

本轮未执行完整LSP/UI/Windows/耐久；SDK/API覆盖和完整引用/重命名缺口仍独立OPEN。
没有把本次组件通过算作2948项门禁重新执行；上一门禁的产品输入/产物仅作身份不变核对。
