# Photos30K：打开即方法跳转的关键路径诊断

日期：2026-12-03。基线 main `3996a13582c224a18e976a475a5df3d2b5bf4caf`。
本轮只诊断；没有修改产品、重建、跑完整回归、部署或重启日常Zed。
证据根 E=`.bench/open-method-cost-20261203/`；原photos-final5和CI失败证据保留。

## 已取得结论与未完成范围

新独立会话不先查两次局部变量，打开后立即请求`this.parseWant(...)`：
**方法RPC2462.34ms，didOpen至答案2464.07ms，2253.87ms/91.53%在共享组准备owner内**。
不是183ms，也不是前后台各构建一遍的证据。一次组任务结束后才发送实际define。
24/24公开定义Location精确；一语义Worker、零恢复、一次prepareDocument，磁盘项目未改变。

紧接着的重复方法查询317.51ms，其中父端admission至send为180.64ms/56.89%，
与此前已发送的后台diagnose在途重叠。其Worker收到消息后的队列等待只有0.21ms，
不能把父端180.64ms称为Worker消息队列或纯诊断CPU时间。

编辑后的首次方法704.70ms，没有新组准备；不是旧1538.19ms样本的复现。
独立探针取得了**完整组准备子段2234.50ms**：context1447.80ms，实际Program/checker610.82ms；
随后首笔业务答复前触发保护。子段的计时/文件数可分析，但不能将失败会话称作完整RPC通过。
编辑/业务内部毫秒数仍未补测，不能补成零或套用旧63%/29%。
多轮原顺序和自然预热未完成；两次实际磁盘保护均保留，不是产品查询超时。

## 冻结输入、缓存与产物

- 项目：`.bench/index-versioned-maintenance-20261104/final-acceptance-36/harness/project`，既有隔离副本。
  初始化实际语义源29995，Native catalog30000；30060文件基线逐一hash对照无变化。
  编辑只通过didChange内存overlay，不写真实项目。
- 文件：`product/phone/src/main/ets/picker/PickerUIExtensionAbility__copy_003.ets`。
  v1零基查询48:37，声明68:10–68:19；v2在原`session.getUIExtensionHostWindowProxy();`之后
  插入一行`    void extensionWindow;`，查询/声明各下移一行；v3完全撤销。
  原文SHA256：`abde5c958e758df9ae1e8aa248c3353b8517c5eb8ff55bb4f26144aa2d0ab22d`。
  目标虽然同文件，但this成员不能据名字单独颁发词法定义，仍走实际项目语义范围。
- SDK：`/Applications/DevEco-Studio.app/Contents/sdk/default/openharmony`，API24/6.1.1.125，项目API20。
  package SHA256=`6bc758dcc0d60ecc7e8fc0bc1b6e3ab57a14fdff8e87ad544dd2b72807b79d94`。
  本轮核对package，未声称独立全量hash SDK每个文件。仍是SDK-partial，局部六能力可用而非全局READY。
- Node20.19.5；默认snapshot、默认无RSS预算；原30秒业务/1800秒准备等政策不变。
- 同一个既有隔离Native cache：`final-acceptance-36/index`，未清空或另建全冷库。
  新进程/Worker/语义状态冷，持久索引重开；没有清除操作系统页缓存。
  首轮Native ready实际30000/30000；未把同路径等同于逐字节冻结的SQLite文件。
- 五运行产物与photos-final5全部逐字节相同，未重新构建；`analysis.json`保存完整SHA256。
  server=`c42e776bad5e90af153e84c597fb62e15d39758314d6c1113cff5fd6ca5fbe34`；
  Worker=`9b2cb112a9666e88643023d481011b51d0616c9d0a022ccfa084f400687aba6b`。
  合并提交只集成已核验候选，不能把已授权忽略的两项Linux扫描断言写成全绿。

## 三种口径复核与本轮普通样本

原始根：`.bench/first-navigation-preparation-20261203/photos-public-p2-final5/`。
原顺序每版本均为local两次→member两次→parameter两次→TAG两次，三版本共24次。
新immediate每版本将member两次移至首位，其余目标、次数、精确oracle相同。

| 口径 | photos-final5原顺序，单轮 | main打开即方法，单轮 |
|---|---:|---:|
| 启动至语义准备报告，仍partial | 86479.53ms | 84257.45ms |
| didOpen至首个答案 | 2529.73ms，局部变量 | 2464.07ms，方法 |
| didOpen至首次方法答案 | 2723.28ms，会话第3笔查询 | 2464.07ms，会话第1笔查询 |
| 首次方法RPC | 182.84ms，已完成组准备 | 2462.34ms，加入冷组准备 |
| 重复方法RPC | 330.96ms | 317.51ms |
| 编辑后首次方法RPC | 1538.19ms，先查两次local | 704.70ms，编辑后立即方法 |
| 撤销后首次方法RPC | 771.94ms | 727.46ms |

不是同一重复样本集，不计算跨顺序中位数或以705ms宣称修复了1538ms。
系统压力、请求顺序和当次状态均可能影响差异，但未有分段对照证实具体波动归因。
自然预热原计划为真实didOpen后自然停留5000ms，不发额外预热RPC；该队列尚未执行，
不能用上述183ms或318ms冒充其结果，也不能把5000ms读文件停顿从打开到答案口径删除。

## 首次立即方法请求时间线

UTC；client RPC使用本进程monotonic始末。日志UTC仅用于约毫秒级的跨域对齐。
`timeOrigin+now`与当时Date.now观察到有偏移，不能直接当作同一UTC时钟；
Worker日志自身的received→dispatch和父端admission计时使用各自记录的monotonic差。

| 事件 | UTC时间 | 身份/状态 |
|---|---|---|
| didOpen发送 | 12:08:20.413 | v1，原文；首次打开 |
| definition发送 | 12:08:20.415 | LSP id2，48:37 |
| 自动组准备开始 | 12:08:20.453 | foreground=false，同root/URI/v1 |
| prepareDocument发送/Worker进入 | 12:08:20.459 / .460 | Worker id2，epoch1，requiredRevision1，thread1 |
| 组准备完成 | 12:08:22.707 | 唯一任务，2253.87ms |
| 已排队diagnose发送/进入 | 12:08:22.707 / .709 | Worker id3；随后有foreground.yield |
| definition发送/Worker进入 | 12:08:22.710 / .711 | Worker id4，epoch1/revision1/v1/thread1 |
| query资格认证完成 | 12:08:22.824 | 仅此子段0.0827ms，不是全部核验 |
| LSP答复到达 | 12:08:22.877 | id2，精确声明68:10–68:19 |

父进程pid31026，一次semantic.worker.started(thread1)。v2的LSP id10→Worker id13/revision2，
v3的LSP id18→Worker id23/revision3，分别返回移动后及恢复后的精确位置。
真实内部group contextId/Program identity没有日志记录，不能伪造。
父端共享键来自`workerPreparationGroup`的root+moduleRoot；配置表对应product/phone模块。
可证实同URI/v1加入同一任务，不能把静态模块对应关系冒充已采集的内部group id。

### 不重叠的粗分账

| RPC关键路径区间 | ms | 占2462.34ms | 含义/限制 |
|---|---:|---:|---|
| 发送至组owner开始 | 约38.00 | 约1.54% | 传输、打开处理、父端准入等合并区间；内部未拆 |
| 共享组owner任务 | 2253.87 | 91.53% | 包含入队、同步、范围/Program/核验及返回；不是纯compiler |
| 组结束至答案，残差 | 约170.47 | 约6.92% | 业务发送/执行、最终核验、发布/IPC；内部未拆 |

准备任务父端admission4.323ms、Worker收到至执行0.465ms都是2253.87ms的子段，不另相加。
方法父端admission2.770ms、Worker收到至执行0.363ms都在末尾约170ms区间内。
Worker define dispatch至client答复约166ms只是包含执行与发布的外包络，不等于实际符号查找166ms。
后台diagnose在父端等了2204.80ms，这和前台等待同一个组准备重叠，不能再加到前台2462ms上。

## 调用链、触发原因与重复工作判定

1. `run-language-server.ts:209`的didOpen更新文档并`semantic.sync`；
   `worker-project-preparation.ts:49`记录打开兴趣，`worker-group-preparation.ts:45`用setImmediate安排自动需求。
2. 真实definition经`register-navigation.ts:18`、`semantic-request-runner.ts:98`，
   `WorkerProjectPreparation.request:152–165`在具备局部能力时调用`groups.join`。
   `WorkerGroupPreparation.join:82–115`按当前root/revision/generation/group复用在途task。
   在此await结束以前，业务本身还没有入RootSemanticWorker的define队列。
3. 原准备任务经`WorkerProjectPreparation.send`发送prepareDocument；
   `semantic-worker-runtime.ts:294`→`legacy-semantic-engine.ts:120`→`prepareOpenedGroup`，
   准备真实交互组，不以SDK-partial报告代替Program可用。
4. `interactive-workspace.ts:71`及type-engine准备路径进入`SemanticGroups.prepareOperationWorkspace`，
   `semantic-groups.ts:88–90`选择组并调用`ProjectOperationScopes.project:85`；
   后者有scope当前性、graph roots、绑定与排除证明。
   `scope-dependency-graph.ts:138–159`首次选集未命中仍需independentMandatoryGlobals/effects，
   命中可复用原revision/allowed身份；本轮未测哪支花多少时间。
5. `type-engine.ts:218`的prepareForQueries→`measureOfficialCompilerReadiness`，
   `typescript-program-stats.ts:24/32`实际getProgram/getTypeChecker，之后仍有query-inputs围栏。
   现有函数计算的Program/checker时间未从该prepare路径输出，普通日志无法还原这些数字。
6. 后续业务`navigation-query.ts:17`→`TypeScriptLanguageServiceEngine.define:719`→
   service.getDefinitionAtPosition；`type-workspace-entry.ts:87–105`保留输入/结果/范围核验与合法回退。
   已有准备成功提示不是当前结果证明，方法仍须走这些检查。

普通成功会话实际32笔Worker请求：24 define、6 diagnose、1 semanticReadiness、1 prepareDocument。
v2/v3没有新增prepareDocument，未见前台重复发组构建或Worker换代。
普通日志中“一次prepareDocument”不等于“一次内部createProgram”；独立探针完成子段另有实际计数如下。
runtimeStats.projectFiles=59990是两个resident context的项目成员元数据合计，不能当成实际Program文件数。

## 独立探针：已完成的组准备子段

`probe-immediate-1`为独立进程，同五产物/项目/SDK/持久cache，NODE_OPTIONS只变换内存中的副本，
没有改写dist。原始接缝唯一匹配，探针源码SHA另存`probe-source-identity.json`。
初始化取得partial报告76277.25ms；普通84257.45ms与此不是同轮，不据此计算“探针加速”。
该会话随后由磁盘保护中止，零完整公开查询；但Worker id2/epoch1/revision1/v1的prepareDocument
已正常返回，父端有唯一group.preparation.complete，故只分析此**完整子段**。

父端join直接记录：automatic id1开始时tasks=0；foreground id2开始时tasks=1；
两者等待同一任务并相继结束，Worker仅收到一个prepareDocument。
这比仅看时长更直接地证明是共享等待，而不是两个独立准备竞争。
mutation:open实测1.465ms；它不等于父线程完整didOpen处理，也不移植到普通样本的38ms中。

### 含子段的函数计时（不可整表累加）

分母均为该Worker准备2234.50ms；父owner2684.82ms不是同一边界。

| 函数/阶段 | ms | % | 次数/触发证据 |
|---|---:|---:|---|
| context.prepare | 1447.80 | 64.79 | 1次，工作区、组选择、范围与Host准备 |
| └ documents.prepare | 254.84 | 11.40 | 1次，内部self117.70ms，其余含输入访问 |
| └ scopes.ensure | 789.72 | 35.34 | 1次，主要包含graph.update |
| 　 └ graph.currentNodes | 753.34 | 33.71 | 3次合计，首个约753.32ms，后两次约0.014ms合计 |
| 　 　 └ bindings.collectStaleSources | 257.36 | 11.52 | 1次，包含于currentNodes |
| └ graph.roots | 169.58 | 7.59 | 1次，allowed28902，nodes30414，roles29995 |
| 　 └ independentMandatoryGlobals | 158.72 | 7.10 | 1次，第一次选集的全局冲突/可达性判断 |
| └ engine.prepare | 204.66 | 9.16 | 1次，Host成员/根/内容/脚本状态准备 |
| query.prepared | 781.75 | 34.99 | 1次，context之后，包含compiler和最终核验 |
| └ engine.measureCompilerReadiness | 610.82 | 27.34 | 实际getProgram/getTypeChecker |
| 　 └ compiler.createProgram | 532.67 | 23.84 | 1次；包含Host读取/模块解析/解析等 |
| 　 └ compiler.checker | 76.93 | 3.44 | 1次；其中bindSourceFile482调用，73.45ms |
| └ validation.finalOwners | 62.33 | 2.79 | 1次，保留独立终核验；不含所有其他检查 |

context与query.prepared在Worker本次时间线上先后发生，二者可作为主要区间对照；
其子函数均是包含关系。currentNodes后两次是快路，不是三次753ms全遍历。
updateFacts仅0.289ms、graph.effects仅0.231ms，说明不是重做所有源角色解析/图影响计算。

### self分桶与文件数

每个同步观测帧扣去其直接子帧，按函数归属合并，以下表不重叠，合计2234.50ms：

| self归属 | ms | % |
|---|---:|---:|
| 图/绑定 | 883.44 | 39.54 |
| 文件系统接口 | 498.56 | 22.31 |
| compiler/LS接口 | 387.22 | 17.33 |
| Host/工作区 | 322.82 | 14.45 |
| 显式validation/engine assert | 81.76 | 3.66 |
| scope/groups | 46.99 | 2.10 |
| 其他已观测 | 8.91 | 0.40 |
| 未覆盖残差 | 4.80 | 0.21 |

这是**探针函数归属**，不是语义目的分类：图/绑定中的currentNodes和collectStaleSources也是核验，
不能据“显式validation3.66%”宣称全部核验仅此比例。fs成本已从调用方self扣除，
不能将此表再加到上面compiler532.67ms/context1447.80ms。
大量细粒度计时/计数仍会扰动执行，本表不充当普通2462ms的精确占比。

实际Program482源文件：项目87、SDK路径下282、其他113；入口rootFileNames只有3个。
实际createProgram1次、checker1次、createLanguageServiceSourceFile87次/49.22ms；
后者只证明该编译器入口的构造次数，没有逐路径parse记录，不能因87恰好等于项目数就断言其余全未解析。
既非28902候选全进Program，也非29995源码全部读/parse。

| 文件访问接口 | 调用数 | 不同路径数 | 额外口径 |
|---|---:|---:|---|
| native realpath | 6767 | 727 | 约9.3次/不同路径；调用点及每阶段分布本轮未记录 |
| lstat | 11313 | 1739 | project2245、SDK5628、other3440，均为调用次数 |
| stat | 6561 | 1602 | project1607、SDK3650、other1304 |
| open | 509 | 485 | project110、SDK283、other116 |
| fstat | 1015 | 485 | fd按本探针实际open路径关联 |
| readSync | 1018 | 485 | 实际15986703字节，约15.25MiB；不是累计DB写入 |
| readFileSync | 2 | 2 | SDK调用，26892字节；与底层readSync可能包含，字节不相加 |

完整计数在`probe-stage-analysis.json`，只存路径Top8避免输出无限增长；
nativeRealpath的SDK/项目全量分类没有采到，不能由Top8推导比例。

### 为什么热证明没有挡住首次打开

已证实：首个currentNodes进入了collectStaleSources和逐节点路线；后两次恢复快路。
`ScopeDependencyGraph.currentNodes:214/252`要求同一个committed Store输入owner，以及相同的
input/binding/lookup/topology版本，不能只凭原初始化“已经遍历过”就返回true。
`ScopeModuleBindings.begin:59–69`每次begin推进lookupRevision，并在脚本集合/alias变化时推进binding版本；
`ScopeSourceBoundaries.collectStaleSources:61`仍遍历已有源boundary，随后graph:233遍历nodes并检查binding。
这是实测753ms所在的实际路线；此次未在每个guard上记录旧/新值，
**未进一步证明是哪一个版本/owner条件最先使快路失配**。不能将其全部归因“仅lookup++”或“取消”。
打开磁盘同内容的overlay仍改变权威来源/输入owner；需更新来源证明，但不等于必须重算全部语义拓扑。
下一步应取该处输入/alias/版本差异，再复用已有changedOverlayPaths/changedMembershipFactSources
传播至相应证明consumer，不能缓存一个跨输入的成功boolean或删除路径边界。

父owner2684.82ms减去Worker命令2234.50ms，另有450.32ms在该命令外。
父admission4.245ms、Worker收到至执行0.445ms只解释其很小一部分。
剩余终态发送/接收、探针同步写出、父端采样/事件调度边界未测，不能全算排队或普通产品开销。
普通owner2253.87ms、探针owner2684.82ms、探针Worker2234.50ms必须分列，不能相减宣布探针开销或收益。

## 重复/编辑成本的证据边界

重复LSP id3：12:08:22.880–23.197，317.51ms；Worker id6。
先前diagnose id5于22.877进入Worker，define父端admission至send180.64ms，之后进入Worker仅等0.208ms。
这证实等待主要发生在发送前，结合原串行调度与在途diagnose可定位到同一执行owner的释放路径；
没有诊断terminal探针，尚不能进一步把这180.64ms全数算为诊断执行或取消处理。

编辑LSP id10：704.70ms，父端admission0.449ms，Worker收到至执行0.105ms；
dispatch至答复约702ms，几乎全部在执行/核验/发布外包络。
query资格认证子段0.0498ms不覆盖之前的Program/Host工作和之后的scope/source final union。
此时没有新prepareDocument，故再优化共享prepare等待不会直接消除这约702ms。
此编辑业务的扫描数、读取数、Program构建及AST复用数、checker和实际定义占比明确**未测**；
不将上述v1打开组的统计移植到编辑后的业务。

## 磁盘保护、未测队列和下一步

普通首轮12:06:55.881–12:08:35.957 UTC完成。
第二个原顺序独立会话12:08:35.960–12:08:57.894 UTC在初始化中以FAIL_PRESERVE结束，零查询。
磁盘采样从3278106624字节跌至1072226304字节，触发既有1073741824字节保护；
随后只读df约540MiB。没有OOM或产品30秒超时证据，不将保护停测计作功能通过。
测试记录约9MiB、原隔离index只读du仍约1.7GiB；系统快照swap约35GiB，
这些不足以定位全盘空间变化来源，不能直接归因索引重复写入或本次进程。
没有删除缓存、清swap、强停用户进程或降低磁盘保护。
后来df自然恢复约1.8GiB，于12:17:44.244 UTC另开resumption-1，优先细分探针；
其初始化完成、组准备正常完成后，12:19:03.545采到868548608字节，原保护终止测试Node，
首个业务id2未返回。12:19:19.655封存退出，随后df约233MiB。
这是诊断驱动SIGTERM，不是产品Worker超时/恢复/OOM；不再循环重启去碰保护线。
两份progress和每轮原始证据均保留，未合并成成功样本。
12:25:59最终只读采样空间又自然升至约1.5GiB，swap used约33GiB；
余量反复波动，不能将短暂回升当作30K加载风险已经解除，需要先稳定释放更多磁盘余量再补剩余队列。
已确认本轮测试server/Native均退出；用户原窗口、安装和缓存未动。

按关键路径优先级：

1. **优先处理已测753ms图当前性及159ms全局影响选集**：先补owner/版本miss原因，
   按原输入owner传播打开/局部变更的证明依赖，初始化的全局摘要在同域内承接到组选择。
   保持来源/别名/范围排除/最终围栏；不是把first-open当成热缓存强行放行。
   现有prepared RPC约183ms说明等待具有前移/复用价值，但不证明2254ms全可省；
   冷首跳要降至1秒，本样本至少须省1462ms，约等于该组准备成本的65%，只是预算算术，非收益承诺。
   仅消除753ms还不足达1秒，不为前移而增加全组Program串行初始化。
2. **复用工作区/Host表示并收敛真实加载的重复路径观察**：documents.prepare254.84ms、engine.prepare204.66ms；
   后者源码包含成员/根/内容和脚本维护，但内部具体循环尚未再拆，不把全部204ms说成Map分配。
   Program/checker610.82ms中实际parse入口49.22ms、bind73.45ms，且realpath6767次/727不同路径；
   优先在原输入/SDK域内消除重复观察，保留替换/符号链接边界，不靠删核验或一律lowercase。
   fs498ms与Program/context重叠，不能把它再当额外498ms收益。
3. **再细分编辑约702ms外包络**，区分合法增量重建与重复图/身份/来源核验。
   不能用历史首次方法63%/29%（更早候选、组件计时）替代本轮main数据，也不建议删除必要围栏。
4. **后台诊断发送前交接**作为独立次级项：重复请求的180.64ms等待可见，
   先补terminal/取消交接时间，而不是再发第二个prepare或盲目改业务/恢复期限。
5. 稳定恢复磁盘余量后，仍按既有1GiB保护线串行补足普通轮次、5000ms自然停留及完整probe RPC；
   不混合普通与探针样本计算分位，不通过剔除受保护停测样本声称全通过。

`probe.cjs`只变换内存模块、每个源码接缝唯一匹配并拒绝漂移；有transform/语法验证和上述受保护运行。
**只有组准备子段完成，未取得完整probe RPC**，不能称整轮通过或开销已校准。真实UI没有启动或点击验收；
磁盘保护未解除，不为取得UI数据新增Zed窗口或影响日常安装。

复现与证据：

```sh
# 新输出目录必须不存在；现有失败/成功目录不可覆盖。使用Node20.19.5。
PHOTOS_MODE=immediate PHOTOS_OUTPUT="$PWD/.bench/open-method-cost-20261203/ordinary-immediate-new" \
  /Users/liuhui/.nvm/versions/node/v20.19.5/bin/node .bench/open-method-cost-20261203/run.mjs
# original/natural使用相同命令改变MODE，另选输出目录；探针另加PHOTOS_PROBE=1。
python3 .bench/open-method-cost-20261203/analyze.py
```

E内`plan.json`、`controller.py`、`run.mjs`、`progress.json`、`resumption-1-progress.json`、
`analysis.json`、`method-timelines.json`、`analyze-probe.py`和`probe-stage-analysis.json`；
各运行目录保留result、wire、stderr、完整server日志、Worker内存和进程/磁盘采样、30K事后清单。
原始photos-final5三种口径与本轮样本分开，进一步诊断仍OPEN。
相关约束：[ADR0065](../adr/0065-first-group-derivation-and-demand-preparation.md)、
[ADR0064](../adr/0064-committed-input-query-consistency.md)、
[ADR0062](../adr/0062-cold-worker-preparation-admission-and-deadlines.md)。
