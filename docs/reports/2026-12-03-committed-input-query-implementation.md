# 已提交输入查询模型实施与验证

日期：2026-12-03；基线 `47cad0881969f447ebca3c0ae58f93e9d1fa630f`，分支
`fix/cold-worker-preparation-owner`。既有未提交的冷准备/ADR0062及元数据消费/0063工作保留。
本轮由用户明确授权更新ADR并实施，不合并、推送、部署或重启用户Zed。
E = `.bench/committed-input-model-20261203/`，原有证据不删除。

## 解决了什么，改变了什么保证

根因不是编译器每次重建Program。旧热方法本身不足1ms，成员物理扫描、图/绑定回放和最终证明占绝大部分。
已有Program/AST复用没有覆盖这些外围工作，ADR0063只消掉部分重复，仍有约1.7–2.0秒。
[行业与合同重审](2026-12-03-query-freshness-contract-industry-reassessment.md)纠正了
“每个查询必须重新证明全磁盘没变”的前提。

[ADR0064](../adr/0064-committed-input-query-consistency.md)明确修订Accepted0019决定7的默认交互适用范围：
默认查询对服务端已提交且完整同步的输入版本负责；收到并处理的编辑/文件/配置事件必须更新后续答案。
不声称默认每次点击都能同步发现所有没有通知的外部写入。
`ARKTS_QUERY_INPUT_CONSISTENCY=strict-disk`保留旧严格核验，初始化及显式
`arkts/semanticReadiness {rootUri,prepare:true}`仍严格重同步。未知配置启动即拒绝，不广告能力。

这是一项明确的合同调整。不是给旧物理valid值加永久缓存，也不是删除路径/链接守卫或允许不完整成功。
官方Host/快照/VFS实践的适用边界和Context7获取失败后的官方资料补证见重审报告；
不把本项目的混合实现宣称为完整复制rust-analyzer或clangd。

## 实现与所有权

| 所有者/文件 | 行为 |
|---|---|
| `core/workspace/committed-membership-inputs.ts` | DocumentStore的原生完整catalog实例/revision、overlay生命周期、resolver输入及解析generation、托管命名空间generation共同界定提交凭据；不保留源码副本。原producer使用WeakSet品牌，复制对象无资格。 |
| `project/committed-query-inputs.ts` | 同步查询捕获原凭据，结束前检查版本与owner；同一root不能在请求中换成新凭据洗白旧输入。全局作用域不跨await；严格核验临时挂起快照资格。真实输入拒绝后撤销原证明、保留catalog供差异修复；正常取消或已知版本推进不全清。 |
| `core/workspace/workspace-membership-access.ts` | 从超限DocumentStore提取已有成员访问责任；健康完整catalog复用已提交版本，未知/失效/部分catalog继续原扫描与拒绝。先注册原producer，不能在构图后才给它资格。 |
| `complete-membership-proof.ts` | 仅同一真实producer、同成员实例/revision的已提交版本可以免去重复物理成员扫描；严格路径原lstat、目录和最终检查保留。 |
| `scope-dependency-graph.ts` | 只复用同提交凭据、同图输入/绑定/lookup/拓扑版本的成功闭合状态。编辑、解析命名空间、dirty、重建和owner退役取消复用；没有把Program文件数当全部依赖证明。 |
| `scope-module-bindings.ts` / `scope-source-boundaries.ts` / `loaded-configuration-witness.ts` | 构图元数据的待闭合域由其原owner提供，只有原mandatory父消费者成功后才消费子项；opaque、孤立、替换或未闭合子项保留独立核验。 |
| `request-input-validation.ts` / `semantic/project-readiness.ts` | 沿用原租约、取消、结果发布和读集围栏；显式准备使用strict-disk，不改Worker期限/恢复预算。 |

实际目标源码、编译器字节加载与输出读集仍有必要的物理身份/边界检查；本轮不是完整无IO语义内核迁移。
没有新增另一套Worker状态机、请求通用DAG、默认RSS上限或文件数阈值。
`document-store.ts`仍为1492行历史迁移债务（原1495）；此次抽出内聚成员访问职责，未使超限文件增长。

## TDD与中间失败

- 公开子进程RED：`public-red.log`，相同方法三次结果正确，但热请求仍192次无关成员读取，预期0。
  提取前后原成员特征回归各32/32，见`membership-characterization.log`、`extraction-green.log`。
- `resolution-epoch-red.log`证明仅resolver解析generation变化也必须撤销原凭据；已加入实际版本围栏，
  不是只测配置输入generation。复制producer、同数字revision替换、overlay/namespace变化、取消及严格嵌套均覆盖。
- 最终定向`expanded-default2.log` **60/60 PASS**，零跳过，`types8.log`及`build8.log`通过。
  真实stdio覆盖编辑/撤销/保存/关闭重开、依赖移动恢复、配置通知、未通知增强与显式重同步的合同对照。
  原强磁盘测试显式strict-disk，原断言保留；默认测试明确不设置策略参数。
- `unit-manifest-green.log` **31/31 PASS**，覆盖待闭合域归属及测试清单完整性。
- 旧`expanded-default1.log`保留109/113。四项失败没有删除：一项读取尾部计数日志早于退出落盘，
  改为正常关闭后读；两项是旧物理模型断言，改为默认实际事件与严格无通知两种精确对照。
  另一次半开恢复响应失败原因未确定，独立原序列六次及新60项整轮均通过，不能据此声称已找到原因。
  原测试增加完整响应/生命周期错误信息，未改预算、断言、重试或增加等待。

## 规模控制：公开LSP

`scale-final/results.json`及对应`counts.jsonl`、`programs.jsonl`、日志保存每次参数、结果与实际Program文件列表。
各规模打开、编辑、撤销各三次，共54次，**54/54精确结果，6会话均一个Worker、无退役**。
不是UI，不把原生索引与Worker线程RSS重复求和。

| 实际生产源数 | 场景 | 六次热请求中位/max ms |
|---:|---|---:|
|100|无关模块环，目标不import它们|15.76 / 17.07|
|516|同上|16.12 / 16.94|
|2052|同上|18.07 / 21.64|
|100|目标实际import整个环|36.04 / 37.14|
|516|同上|70.95 / 81.03|
|2052|同上|148.59 / 178.40|

无关文件对重复查询的全盘叶子证明已消除，但目录/必要配置、真实Program闭包与读集成本仍存在。
本实验不能证明任意操作O(1)，也不能用六组数据断言严格线性或平方复杂度。

## 真实Photos30K：普通组件对照

只读复用隔离项目`.bench/index-versioned-maintenance-20261104/final-acceptance-36/harness/project`，
29995生产源码（另5个ohosTest不属于当前production目标）；真实模块拓扑与SDK不变。
SDK为DevEco内API24/6.1.1.125，项目API20，准备报告维持`partial/sdk-inputs-incomplete`，不能写成READY。
Node20.19.5，ohos-typescript4.9.5-r10，编译器SHA
`af9e3c4689e3250de1d869b219abb76081c6ea1d3df81bd6b8f6a74c3174b6bc`。

目标`product/phone/src/main/ets/picker/PickerUIExtensionAbility__copy_003.ets`，
`parseWant`零基48:37，声明68:10–68:19。原输入SHA
`abde5c958e758df9ae1e8aa248c3353b8517c5eb8ff55bb4f26144aa2d0ab22d`。
每轮原文/overlay插入`void extensionWindow;`/撤销，分别local/member/parameter/TAG首查和重复，共24精确查询。
不写项目/SDK磁盘。计时是semantic component调用前后wall clock；有构建计数探针，不含LSP队列/Worker/native/Zed。

| 同源source7轮次/策略 | 初始化ms | 首次方法ms | 原文/编辑后/撤销后重复ms | 编辑后/撤销后首次ms | 单组件进程RSS采样峰值MiB |
|---|---:|---:|---|---|---:|
|snapshot02|92574.50|2790.82|186.70 / 187.89 / 169.75|877.19 / 818.04|1967.0|
|strict03|110326.26|4333.56|2038.10 / 1969.83 / 2152.73|2876.46 / 2269.74|1994.8|
|snapshot04|109899.00|3035.82|200.60 / 194.91 / 195.30|944.18 / 885.58|1925.6|
|snapshot05|112533.42|2748.24|199.78 / 189.42 / 180.74|910.16 / 879.11|2270.5|

每轮均24/24正确；snapshot9个重复样本均低于1秒，同源严格对照仍约2秒。
source8额外加入resolver解析代次围栏，最终同身份轮次与完整检查见下续记；不把source7数字冒充source8认证。
峰值为ps每秒采样、单组件进程含线程RSS一次计数，不是堆峰值或语言服务器全进程树，未测部分不归因。
首次约2.75–3.04秒、初始化约93–113秒、SDK完整性与完整引用/重命名仍未由此解决。

## 最终候选与复现

`final-validation.json`顺序执行scale-final、photos-final、full-final1，避免并行负载污染普通计时。
当前最终完整检查结果必须从`full-final1/progress.json`及日志核对，进行中不等于PASS。
初始输入/产物见`before.json`与`preexisting.patch`；完整检查前后哈希分别落盘，不把旧2948通过或447前缀移作本轮结果。

```sh
export PATH=/Users/liuhui/.nvm/versions/node/v20.19.5/bin:$PATH
pnpm check
pnpm build
SCALE_OUTPUT="$PWD/.bench/committed-input-model-20261203/scale-new" node .bench/method-navigation-implementation-20261202/scale-public.mjs
COMPONENT_REPO="$PWD" COMPONENT_OUTPUT="$PWD/.bench/committed-input-model-20261203/photos-new" node .bench/committed-input-model-20261203/photos-ordinary-policy.mjs
pnpm check:fast
```

各输出目录必须新建，不覆盖旧失败。Node需20；同版本、相同SDK/根与默认snapshot比较。
原210秒外部组件观察截止和1GiB磁盘保护不变，2GiB仅测试RSS停止线继续按用户豁免，不改产品内存/V8策略。
真实Windows/Zed UI、长耐久、初始化/首查尾延迟、完整引用/重命名能力与上述半开偶发失败仍须独立说明。

## 最终source8组件结果

`photos-final/result.json`：24/24精确，初始化106902.31ms；原文方法首次2824.38ms，
原文/编辑后/撤销后重复214.95/218.60/204.87ms，中位214.95ms、最大218.60ms。
编辑后首次1116.37ms、撤销后首次983.56ms：不能因重复低于1秒便声称所有编辑后首查都达标。
局部值/参数/TAG的相应请求逐次记录仍保存，不与完整方法范围混算。组件SHA256
`804db134576959fe3eb6f98120e5227c4a8c22d45ea9b68525682ed596905861`。
构建观察共7次Program进入，时序见work；热重复不重建。

**本轮最终RSS/heap未测**：控制器吞掉了资源采样命令的失败，未生成resources.ndjson；
随后单独`/bin/ps`复核明确为当前sandbox禁止执行（operation not permitted）。
`resource-sampling-status.json`记录缺口，不把旧source7资源峰值移作source8结果，也不把采样缺失写成低内存。
不为补采样重启用户进程或干扰正在进行的全量检查。

规模Program观察是每次getProgram返回的不同对象文件列表，**不是createProgram构建次数**。
无关组均57文件；有效依赖组153/569/2105文件，包含53个共享非项目输入。
按生产成员路径精确交集为4 vs100/516/2052项目源；若仅按fixture根字符串过滤会把额外SDK桩误计为项目源，
原始完整路径留存供复核。本轮不以观察计数冒充Program构建计数。

`photos-summary.json`再次核对source7严格/默认控制的全部组件源哈希，差异为空；
最终source8仅在committed-membership-inputs、workspace-membership-access、document-store三个位置
补齐解析generation的捕获、端口和实际值。该变化的RED/GREEN、最终Photos及完整候选身份独立保留。

## 完整检查第一轮及测试时钟根因

`full-final1`在发现两项旧call-hierarchy无通知即时扫描断言失败后停止，exit-15；
1154输入未变，4个产品CJS未变，单个harmony项目测试driver重建单列，不是产品变更。
原始失败保留，不是全量通过。两项原测试在严格模式提取前字符化2/2通过；
从3587行历史大文件提取成员/内容同步责任后，原文件缩为3421行，仍为待迁移债务。
新`call-hierarchy-input-consistency.test.mjs`分别覆盖默认实际created/changed事件与原严格无通知行为，
四项保持原精确结果，连同manifest共8/8通过。没有移动既有能力广告所依赖的证据测试。

此前半开偶发失败现有独立因果复现：`rate-window-anchor-red.test.mjs`只将初始准备保持2500ms，
原测试仍按第一次Worker **创建** 时间推进到+181秒，结果返回`Semantic worker unavailable`，0/1 RED。
实际恢复策略`semantic-worker-failure-recovery.ts:workerFailed`在首次**故障**记录Date.now，
因此创建到首次失败之间的准备时间不属于180秒恢复窗口。较快独立重试通过不证明原锚点正确。
修正测试读取首条exited生命周期事件，保留原179秒拒绝/181秒允许、3次预算和25秒测试期限；
并固定保留2500ms准备延迟以保护该反例。未改产品恢复逻辑、未重试洗白、未提高任何阈值。
GREEN诊断记录创建至首次故障约3584ms，足以解释原先约1秒裕量在慢初始化下失效。

## 扩大审计与实际恢复缺陷

`full-final2`有两项`spawn EPERM`，分别为真实macOS工作流采样及独立RSS曲线脚本。
与单独`/bin/ps`被sandbox拒绝一致，本轮停止并保留原失败；不将其判成产品功能成功或直接改测试跳过。
后续隔离验证使用获准的本地进程采样环境；最终完整检查需在同环境重新执行。

`physical-contract-audit-red.log`对10个相关完整文件串行验证，61/94通过、33条失败，
不是33个独立产品缺陷。`physical-contract-failures.json`列出稳定原名/位置，原始TAP保留。
其中物理成员中途无通知变更、旧重复stat计数及拒绝阶段断言需要按0064/0063明确迁移；
未将整个SDK fixture或测试环境默认改成strict-disk。作用域元数据计数的严格模式现在精确为
400准备+400原final成员+400后侧源码=1200，原2000含已去重的原子/前侧重复工作。
目录创建在原成员观察之后仍被原scope边界拒绝，scope事件从valid转为invalid是更早拒绝，
最终公开错误仍-32803、无结果、同会话恢复精确；不能继续要求作用域必须先通过。
严格模式旧无通知发现/拒绝语义、实际字节读取/链接边界没有因此取消。

发现并修复一项真实新恢复缺口：snapshot的最终源码拒绝被通用处理标成rootDirty，
使下次已通知单文件修复多建语义上下文。8250源场景原断言2!=1；
缩成320源READY和SDK-partial两个公开用例，`source-retirement-red.log`同样0/2。
最小修复仅撤销原CompleteMembershipProof，保留catalog及原delta更新机制，
不推进配置重置或销毁全部Program/Host。旧请求仍拒绝，后继查询才恢复，不能原地重试洗白。
`source-retirement-green.log`两个公开用例加所有权回归15/15；扩大重验中8250文件用例也通过。
这项修复属于最终source9，需重新测量并重新冻结完整检查，不能用source8产物身份替代。

第一次迁移后113项重验107通过、6失败，均为以上0063精确次数或更早拒绝阶段的剩余旧断言；
后继测试保留原公开结果/错误码、原producer独立final和后侧raw，并新增默认/严格模式对照。
额外三项旧物理计数RED保存在`remaining-physical-counters-red.log`，取消后的overlay复用及
身份解码复用仍需在默认和严格两种模式均成立，不以只跑严格模式替代默认验收。

## 最终source9：重新测量与检查

类型/构建再次通过，`physical-contract-corrections-green.log`44/44，涵盖六项剩余迁移、
默认/严格取消回滚及身份解码对照、真实源码字节取证。此前113项的107/6历史仍保留。
本轮没有放宽公开语义结果/取消/拒绝完整性；变动的内部物理次数与阶段断言均按0063/0064明确解释。

`photos-final2`真实同隔离输入24/24正确，组件SHA256
`7ba467eb4788456082ec487302c5e3414885449f5ae183e3a06a6636f1dbffb4`，
源码、SDK包前后哈希未变，采用原默认closure profile，TRACE=0，snapshot为未配置时默认值。

| 操作 | ms |
|---|---:|
| 初始化/严格准备 |93647.91|
| 原文方法首次 |2543.86|
| 原文重复 |183.30|
| 编辑后首次/重复 |824.58 / 165.28|
| 撤销后首次/重复 |814.41 / 170.71|
| 三个重复中位/最大 |170.71 / 183.30|

最后候选的重复低于1秒，两个编辑后首次样本也低于1秒；source8曾测到1116ms，不能宣布编辑后首查永远达标。
原文首查与初始化仍慢，不因重复结果好就关闭。以上仍为组件计时，不是公开LSP/真实Zed UI。

本轮获准进程采样，`resources.ndjson`101个一秒采样：单组件进程RSS峰值2000.43MiB、末次1804.08MiB。
不包含LSP父进程/语义Worker/原生索引/Zed；heap及空闲回落未测，不能据此判定泄漏或长期内存稳定。
前source8资源缺失仍保留，未补写伪造采样。

最终`scale-final2`54/54精确、6会话各一个Worker/零退役。实际Program构成与前轮一致，
100/516/2052生产源中，无关组热中位/max为13.72/14.69、12.58/14.12、14.05/14.69ms；
实际依赖组为27.57/29.07、58.39/60.65、100.79/103.53ms。逐次参数、结果、计数及完整路径均保留。
默认只解除总成员物理复验成本，不能把实际依赖分析/读集/初始化说成规模无关。

`final-validation2.json`串行安排类型、构建、规模、Photos，再执行`full-final3`。
后者1155输入冻结，默认策略环境未配置，使用可访问进程采样的本地环境。
完整`pnpm check:fast`结果以最终progress/identity-before/after为准；进行中不记PASS。

## 最终完整检查与合同测试迁移

`full-final3`正常完整执行，3008项中2979通过、29失败，零取消/跳过；不是全量通过。
1155个源码/测试/配置输入及4个产品CJS前后不变；两个项目/SDK测试driver重建单列。
29条失败保留原始堆栈，去重后涉及13个语义测试文件，不能把最终reporter重复打印计为额外缺陷。
这些失败分别是旧无通知磁盘合同、已消除的物理回调次数、依赖该旧扫描入口的故障注入；
原始强磁盘语义在strict-disk保持，默认模式补真实文件事件及独立显式重同步对照。

迁移文件先在隔离副本串行验证：85/85、9/9、2/2、2/2、watch注册生命周期12/12，
合计110/110，零取消/跳过。每份待写入测试的哈希和原始GREEN日志登记于`pending-verified.json`；
控制器核对原文件与冻结版本一致后才写入，不覆盖新出现的其他工作。
没有在套件里整体设置strict-disk来掩盖默认模式；实际字节、边界、错误码和精确位置断言保留。

watch对照进一步明确范围：准备完成后发生无通知外部修改，延迟的注册成功/失败ACK不提交新输入，
snapshot两次查询仍相对原版本，显式prepare后才反映新位置；strict-disk保留原即时核验。
初始化强扫描尚未结束时的内容/移动间隙变更，在两种ACK结果下仍必须严格纳入并给出新位置。
当前注册失败只有disabled日志，**没有自动watch失效对账或周期重扫**，不宣称已有此恢复能力。
需要无事件即时磁盘发现的用户必须选严格模式或主动重同步。

写入后启动全新`full-final4`完整检查；进行中不记PASS，结果以其progress及前后身份为准。

静态差异检查`git diff --check`通过。本轮新增/提取源、脚本和测试均不超过500行；
两个既有超限文件已缩减但仍是迁移债务：`document-store.ts`1495→1492行，
`lsp-call-hierarchy.test.mjs`3587→3421行。未借性能修改机械切分所有历史大文件。
当前工作仍在`fix/cold-worker-preparation-owner`本地未提交分支；没有GitHub、安装或用户会话操作。

## 最终结论：本地自动化验证完成

`full-final4`于2026-12-02 **20:09:54–21:33:18 UTC**完整执行`pnpm check:fast`，
**3024/3024 PASS，零失败/跳过/取消/todo，exit0**。1155输入及**全部CJS**哈希前后完全一致，
不是只检查4个主要产物；默认策略环境未设置。最终汇总取日志尾部Node报告，
不把监视器2948条顶层通过记录误当作包括嵌套用例在内的3024项。
`identity-before.json`、`identity-after.json`、`progress.json`及完整`checkfast.log`可独立复核。
`migration-final.json`记录原29项失败及14份哈希匹配后的迁移，结尾状态PASS；历史失败未删除。
最终`git diff --check`通过，未为绿色改产品期限、恢复预算、RSS/V8策略或结果完整性断言。

本轮解除的是健康同步查询对已提交成员及闭合图的重复物理证明成本；
真实依赖增长、实际源码读集、异步独立验证器、严格准备及首次Program/作用域工作不因此消失。
Photos三个输入状态的重复样本165.28–183.30ms低于1秒；它们不是独立多轮Zed/UI延迟分布。
初始化93.65秒、原文首查2.54秒、SDK-partial、完整引用/重命名资格限制、
watch注册失败后的自动对账、Windows/Zed实际交互及长期资源稳定均未在本轮关闭。

成果保存在本地工作树；没有提交、推送、合并、部署、重启用户Zed或清理真实缓存。
当前日常安装不会自动获得本轮变更。

## 后继首次方法诊断的口径补充

[首次方法耗时报告](2026-12-03-first-method-navigation-cost.md)明确：本页2543.86ms是原序列
第3笔、首次`parseWant`方法查询；此前局部变量定义两次27.53/4.92ms，不是整个会话第一笔跳转。
同产品身份新普通对照2266.72ms/重复158.77ms，单列分段2721.70ms及CPU2723.67ms，
不把诊断额外成本移作普通时延。首次成本主要是组范围/证明及新Program，不是健康热查询仍全项目物理核验。
