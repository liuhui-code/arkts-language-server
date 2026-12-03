# 方法跳转原始证明消费：实现与验证

日期2026-12-03本地；父main `47cad0881969f447ebca3c0ae58f93e9d1fa630f`，
分支`fix/cold-worker-preparation-owner`。用户授权实现，不含合并、推送、部署或重启Zed。
E=`.bench/method-navigation-implementation-20261202/`（UTC开始日）。
原未提交冷准备实现与文档保留，1142输入/10CJS及原差异封存在`baseline-identity.json`、
`preexisting.patch`/`preexisting/`；此前2948通过只属于旧冷准备候选，不认证本轮新代码。

## 当前判断

已证明的重复工作可消除，仍须独立最终磁盘核验。不是单独对parseWant设快捷通道，
也不假定private方法只有一个声明；无通知模块增强反例仍返回精确全部定义。
当前没有证据支持把全部全成员检查删除，NAV-REPEAT-001尚未关闭。
[ADR0063](../adr/0063-owned-scope-metadata-validation.md)仍Proposed，未伪造独立审阅。

## 改动边界

S1仅scope bindings/boundaries明确使用capture-scope；从成功登记的**原Native生产者**消费原加载身份。
弱身份、SDK、链接、旧/失效owner、无能力者回原raw。最终阶段拒绝该派生捷径，编译器实际读字节守卫不改。
`scope-source-derivation.ts`弱身份注册由原CompleteMembershipProof创建，
`configuration-source-plan.ts`投影原始membershipToken，不保存current bool。

S2图给出只表达闭合元数据集合版本的domain；原OperationScopeProof必须仍是mandatory member consumer，
精确原生产者/epoch/revision匹配，才消费同域且未混用的顶层子项。
原父回调在原位置实际遍历全部原witness，不新增DAG、聚合final owner或改变Native顺序。
源输入/绑定/拓扑改变换域，重建/dirty无域；lookup authority刷新不改变集合所有权，
活lookup和末端版本围栏仍执行。RIV类型/原membership义务纯提取以保持单文件≤500行。

## RED/GREEN与正确性证据

所有LSP行为由真实child process、Content-Length stdio验证，不以私有单元替代。

| 场景 | 原始RED | 最新公开结果 |
|---|---|---|
| query纯元数据重复叶子 | query96 !=0 | query0；legacy final192/Native96保持 |
| 热同域元数据重复顶层检查 | final扫描384 !=192 | final192；Native96与source后侧raw96保持 |
| 相同lookup刷新 | final384 !=192 | 重建后的r5通过；不撤销活lookup检查 |
| Native最终检查后真实修改无关文件为增强 | 反例守卫 | -32803拒绝；准备后精确两个Location；同Worker恢复 |
| 静默无关文件变增强 | 现有正确性对照 | 拒绝旧结果，prepare后完整两定义，不截断 |
| 原final handoff | 旧计数保护 | 显式legacy0eligible/192raw；owned96eligible/96后侧raw |
| 旧/混合域，无父Native义务，取消/退役 | 独立负例 | 11/11单元通过，保持原raw或拒绝 |

r5：`s2-green-r5.log` **23/23 PASS，零skip/cancel/todo**，含6公开新场景、两种原handoff、
11单元及4清单测试。类型检查`types-s2.log`、显式build r5通过。
原始失败/工具失败保留：counter固定发射字符串不兼容六参数/换行的失败；
首次r4误用旧dist（未重建），不能用它判定最新source；修复后显式build再跑。
测试counter继续要求唯一真实调用点，不放宽正确性/原生次数断言。

## 普通真实Photos组件与独立诊断

输入29995源码，真实SDK API24/6.1.1.125，项目API20，partial/sdk-inputs-incomplete。
目标`product/phone/src/main/ets/picker/PickerUIExtensionAbility__copy_003.ets` parseWant，
零基48:37；原源SHA256 `abde5c958e758df9ae1e8aa248c3353b8517c5eb8ff55bb4f26144aa2d0ab22d`。
Node20.19.5，编译器ohos-typescript4.9.5-r10；逐轮sourceInputs/组件/SDK哈希在result.json。
同24精确查询：4符号×first/repeat×original/overlay-edit/undo。无原项目磁盘写入。

| 普通组件轮次 | 初始化ms | 首次方法ms | original/edit/undo的重复方法ms |
|---|---:|---:|---|
| 原ordinary01/02（E0） |104733/99199|4632/5064|合计6样本中位2340.91/max2662.29|
| S1ordinary01 |94531|4164.72|1969.79 /1806.35 /1810.82|
| S2ordinary01（早期域） |99218.79|4258.65|2092.22 /1909.51 /1966.78|

这些是语义组件，不含LSP父线程/Worker/native索引/Zed/UI，不宣称UI体验通过。
早期S2没有稳定额外收益，未单凭消费数量选定。收窄domain为闭合事实集合后，
最新普通02与紧接S1的配对02均24/24精确：

| 串行普通对照 | 初始化ms | 首方法ms | original/edit/undo重复ms | 重复中位/max ms | 整段采样RSS峰MiB |
|---|---:|---:|---|---|---:|
| S1 paired01 |92021.69|3984.69|2070.98 /2023.79 /2030.29|2030.29 /2070.98|2202.14|
| 最终S2 ordinary02 |106868.94|3407.56|1645.29 /1652.59 /1402.11|1645.29 /1652.59|2517.25|
| 最终S2 paired02 |94763.99|3822.82|1780.15 /1769.41 /1718.04|1769.41 /1780.15|2167.29|

相邻S1到S2重复中位减少12.85%；最终S2两轮6样本中位1685.32/max1780.15ms，
比原两轮2340.91ms约降28.0%。只是本机串行小样本，不证明普遍百分比；初始化没有稳定改善。
RSS统计是一个组件进程含线程的1秒采样峰，不含父驱动/LSP/原生索引；没有heap或空闲回落数据，
不据此判泄漏。完整身份、24次原始答案与比较见`ordinary-comparison.json`。
没有仅凭该优化断言500ms或规模无关，NAV-REPEAT-001整体仍OPEN。

独立`s2-domain01`24精确，5个热/编辑/撤销方法回调实际79061→588个顶层owner，
78473同域子项被原父消费；不是漏迁移，也不是所有scope仍走legacy。
独立`s2-diagnostic01`24精确；代表热查询**3529.86ms（插桩扰动）**的独占桶：
prepare Native823.74、final Native725.14、final boundaries620.57、final graph其余520.25、
query graph其余426.71、query boundary stale80.26ms。包含区间不再相加。
真正compiler definition0.91ms；热新Program0。Program仍482文件/87项目源，图30414节点。
总lstat91856次（prepare30999/query953/final59904），比原147744少55888（37.8%）；
nativeRealpath2879，比原2973少94。物理元数据调用不等于源码字节读取或原生索引工作。
final父完整图核验仍有约7.98万witness调用；剩余CPU/真实叶子不能从owner减少直接归零。
完整独占统计见`s2-diagnostic-summary.json`。初始化前缀与两次短测试重叠，
仅后续query无本任务其他套件；不把该初始化拿作无干扰普通对照。

`s2-cpu01`在初始化未结束时触及原210秒**外部诊断保护**，SIGTERM；未到热查询，
没有CPU热样本，也没有产品30秒/1800秒超时或OOM证据。普通无采样同条件复核两轮各24精确，
初始化106.9/94.8秒，未复现该保护停止。
失败现场、资源及OS sample保留，不提高保护时长补成成功。单次sample主要为未符号化V8解释器栈，
不能据此断言具体TS/解析函数卡死。初始化明显波动仍需对照，不先归因探针或代码。

## 公开LSP规模与真实依赖对照

`scale-public02/results.json`：六个隔离进程会话，**54/54精确方法定义**、各1Worker、正常关闭。
100/516/2052是真实项目源码数，初始化终态sourceNamespace与Native indexedFiles均核对。
SDK为生成夹具，不与真实Photos的SDK/毫秒数混比；固定目标类/位置，配置、Node与四产物相同。
每会话original/overlay edit/undo各3次，表中重复为各版本repeat1/2，共6样本；无结果缓存命中声明。
first是语义准备partial终态之后的显式业务首查，不等同Worker冷创建或端到端Zed首查。

| 源码数 | 目标依赖 | 实际Program总数/项目数 | 初始化ms | 首查ms | 编辑后/撤销后首查ms | 重复中位/max ms |
|---:|---|---|---:|---:|---|---|
|100|无关环|57 /4|1235.34|103.22|49.06 /40.55|26.65 /30.70|
|516|无关环|57 /4|1840.11|151.55|62.03 /58.19|47.65 /53.20|
|2052|无关环|57 /4|4017.64|281.75|126.13 /118.76|109.10 /117.48|
|100|目标进入全环|153 /100|1202.70|259.68|117.51 /106.54|50.76 /53.33|
|516|目标进入全环|569 /516|1710.70|817.59|214.00 /220.69|90.14 /98.07|
|2052|目标进入全环|2105 /2052|3549.54|2819.20|439.85 /429.83|182.02 /193.64|

全部填充文件有相同两个import（后继环与Box），非空“无关文件”能实际覆盖scope元数据。
只切换Main是否import环入口；Program清单由真实languageService.getProgram观察，去重后逐文件保存。
共有53个非项目文件；是否新构建Program的次数未在此脚本测量，不能把观察到一个Program当只构建一次。
Photos独立观测的热新增Program0不外推到所有夹具。计数探针开启，表是公开协议诊断计时，非纯无探针性能。

**未消除总成员规模成本**：即使实际Program固定4个项目源，无关源码100到2052仍使重复中位26.65到109.10ms。
图/成员的排除证明仍随成员增长；实际闭包增长另加Program解析/更新成本。此规模/拓扑不能证明线性或平方复杂度，
不外推任意大项目；源码依据与物理调用计数支持剩余全成员遍历存在，而不是仅凭相关性归因。
脚本第一次导入层级错误在启动LSP前失败（scale-public01-console.log），修正后独立02运行；工具失败不算产品失败。

## 复现与未完成验收

在Node20.19.5、依赖与原SDK已存在的本机：`pnpm build`后运行
`node --test tests/semantic/navigation-derived-source-proof.test.mjs tests/semantic/navigation-final-configuration-handoff.test.mjs tests/scope-source-derivation.test.mjs`。
公开规模：`SCALE_OUTPUT=/绝对路径/新证据目录 node .bench/method-navigation-implementation-20261202/scale-public.mjs`。
普通真实Photos：`COMPONENT_REPO=$PWD COMPONENT_OUTPUT=/绝对路径/新证据目录 node .bench/method-navigation-cost-20261202/photos-ordinary.mjs`。
目录须不存在；原210秒观察保护与隔离项目路径保留，trace0，不能把CPU探针轮替换普通轮。
源码/产物固定哈希以各result.json及最终检查identity-before/after为准，不只看Git父SHA。

最新普通配对与规模结果如上；最终完整check:fast正在`E/full-final1`运行，1148输入冻结，四个产品CJS核验，
保留原1GiB磁盘保护。测试生成的其他driver产物单独记账，不与运行产品混淆；本报告不是最终全绿声明。
500ms仍为体验目标；完整成员严格磁盘权威的规模成本、SDK partial、全量引用/重命名及
Windows/Zed UI/正式耐久没有因本轮组件结果关闭。未操作用户Zed/缓存，无合并发布。
