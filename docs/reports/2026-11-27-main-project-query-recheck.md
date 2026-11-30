# main 项目范围查询慢路径复测

日期：2026-11-27。关联 NAV-REPEAT-001 / NAV-HOT-DIGEST-001、ADR0050–0052。
结论：当前main仍存在；局部值优化有效，但项目范围输入证明成本没有随之消失。
本轮仅诊断，无产品修改、提交、推送或日常Zed部署；不宣称完成UI/耐久验收。

## 身份与隔离

- 固定已合入main：`518d0c233b7286b56d5d90786e39b8ca3625e465`（PR121）。
- 独立工作树：`/private/tmp/arkts-main-query-recheck-20261127`，重新执行既有build-runtime脚本。
  不覆盖主工作区或日常launcher产物。
- Node20.19.5、锁定ohos-typescript4.9.5-r10；compiler与server/Worker/native SHA见逐轮manifest。
  Native复用上一最终候选release二进制，Rust输入相同，记录实际哈希，不声称重新编译Rust。
- 普通LSP测试使用隔离生成项目、独立SDK/缓存，Native真实索引；无UI点击。
  移除夹具resident/pressure/recycle/same-content-promotion策略覆盖，默认无RSS预算。
  夹具仍显式选择indexed-batched/full ambient及trace；并非完全无测试配置的真实Photos环境。
- 既有1GiB磁盘保护和210秒单轮外部观察保护保留，未触发；产品V8/超时/成员阈值未改。

证据根：`.bench/main-project-query-recheck-20261127/`。
`normal-controller.json`记录三轮30K串行会话UTC07:55:24.182–07:58:08.751；
2048另一个独立校准会话。不是一次持续耐久，更不是ZedUI时长。

## 控制变量与结果校验

Main.ets和Dep.ets为两份有效项目源码，Main导入Dep，其余N−2是独立空模块。
总源码分别2048和30000；不是以实际依赖闭包增大代替无关文件增大。
所有目标共享相同Main文本、配置和依赖；每轮先等索引ready与语义准备终态，后打开Main。
合成SDK是partial/sdk-inputs-incomplete；不把准备complete误报为全局READY。

每个版本按固定顺序查询：局部local、parameter参数、导入make、Box.value成员、
box类型跳转、顶层shared。初始版本每项首次+重复3次；增加一个local使用后每项首次+重复1次；
撤销后同样首次+重复1次。编辑只发didChange，不保存，最终磁盘源码不变。
各目标“编辑后首次”是其在新版本下首次，未给每个目标单独重启/编辑；不能当成六个独立冷Program样本。
每次严格比对定义URI和完整UTF-16范围，不能将空结果、错误或仅无崩溃算作通过。

普通计时：2048为48/48准确；30K三轮共144/144准确，4个会话均单Worker、正常退出0。
逐操作输入/顺序/版本/位置/响应见各轮`operations.ndjson`；完整服务日志与协议摘要另存。

## 普通协议计时

重复列合并同一会话初始/编辑/撤销三个已完成首查之后的重复请求；2048每目标n=5、30K n=15。
首次和编辑后首次30K每目标n=3，2048只有n=1，不伪装为三轮规模对照。
中位数/最大值单位ms；500ms仅体验目标，不据此把准确结果改记为功能失败。

| 查询目标 | 2048重复中位/最大 | 30K重复中位/最大 | 30K目标首次中位/最大 | 30K编辑后目标首次中位/最大 |
|---|---:|---:|---:|---:|
| 局部local定义 | 5.93 / 29.51 | 6.37 / 7.79 | 28.20 / 29.14 | 8.08 / 8.26 |
| parameter参数定义 | 79.90 / 120.90 | 1303.57 / 1460.18 | 1514.25 / 1559.18 | 665.79 / 684.58 |
| 导入make定义 | 61.20 / 65.19 | 670.77 / 718.98 | 680.63 / 725.76 | 710.04 / 762.34 |
| Box.value成员定义 | 61.34 / 62.27 | 686.29 / 771.41 | 748.98 / 775.29 | 648.25 / 700.84 |
| box类型跳转 | 58.87 / 61.00 | 653.50 / 703.86 | 654.81 / 669.77 | 643.32 / 662.77 |
| 顶层shared定义 | 63.06 / 103.43 | 656.86 / 747.46 | 656.84 / 670.26 | 660.93 / 669.78 |

参数重复有阶段差异：初始重复n=9中位697.17ms，编辑后重复n=3为1381.55ms、
撤销后重复n=3为1303.57ms。不能把汇总1303.57解释成所有参数请求都固定1.3秒。
分组数据在`normal-summary.json`，保留全部波动，不只挑快样本。
这里没有引用结果缓存统计资格；definition不使用新增结果缓存，重复不等于结果缓存命中。

## 独立计数诊断：仍在做什么

普通三轮结束后，另跑`diagnostic-30000/`，48/48准确。
仅在测试进程内包装真实FS/Worker/compiler调用，不改磁盘产物和实际返回值。
时间被插桩放大：例如导入重复诊断中位807.36ms，对应普通670.77ms；不混入普通分布。

| 重复请求 | 无关文件lstat次数 | 全部lstat次数 | 请求期间Program创建 |
|---|---:|---:|---:|
| 局部local | 0 | 32 | 0 |
| 参数/导入/成员/类型 | 59996 | 60440 | 0 |
| 顶层shared | 59996 | 60456 | 0 |

原路线每次prepare和final分别检查29998个无关成员；局部路线只做目标/路径权威检查。
项目Program实际返回2个项目源文件、1个SDK文件、52个其他标准库文件，共55个、2个root。
源owner为1个项目源文件/0 SDK。初始化SDK准备另有一个53文件Program，不能混算为项目重编译。
整场7次Program创建含初始化、首次源/项目创建及编辑/撤销；编辑项目Program约9ms，
重复请求没有createProgram调用。getProgram/AST复用在工作，全成员证明仍按N做工作。
计数只证明Program创建/返回，不等于checker阶段耗时已完整拆分。

调用链：

- `legacy-semantic-engine.ts:177`先trySourceLocalNavigation；资格不足进入runNavigationQuery。
- `navigation-query.ts:20`准备/查询；`complete-membership-proof.ts:97`逐成员身份检查。
- `request-input-validation.ts`独立最终义务执行，仍会形成第二轮成员观察。
- ADR0052明确只迁移已证明局部值域；参数、成员、导入、类型等保留原路线。

参数诊断客户端中位1563.20ms、define Worker区间中位796.75ms，客户端区间与Worker区间有明显差额，尚未归因。
这些是分布摘要，不能相减冒充某一次请求分段；逐请求差值在`joined-queries.json`可核对。
没有完整队列/父线程分段证据，不称其为后台诊断、排队或磁盘核验的已证实耗时。
两档与计数/代码共同证明原路径存在随无关成员增长的工作，不据此判所有查询端到端为O(N)或O(N²)。

## 实际Photos只读组件复验

随后独立执行生产语义组件，使用已有隔离Photos：
`.bench/index-versioned-maintenance-20261104/final-acceptance-36/harness/project`。
29995源码，真实SDK `/Applications/DevEco-Studio.app/Contents/sdk/default/openharmony`，
包API24/6.1.1.125而项目目标API20；仍partial。初始化98154.12ms。

固定文件`product/phone/src/main/ets/picker/PickerUIExtensionAbility__copy_003.ets`。
版本1原文，版本2在getUIExtensionHostWindowProxy后插入`void extensionWindow;`，版本3撤销；
每版本依次local/member/parameter/top-level各首查+重复一次。24/24精确位置校验通过。
UTC08:00:08.557–08:02:34.602正常完成，原源码与SDK包前后SHA一致。

| 目标 | 原文目标首查ms | 三版本重复中位/最大ms（n=3） |
|---|---:|---:|
| extensionWindow局部变量 | 19.01 | 4.74 / 5.61 |
| parseWant成员方法 | 3761.68 | 2229.07 / 2526.51 |
| want参数 | 2318.35 | 2505.95 / 2692.92 |
| TAG顶层变量 | 2176.16 | 2475.77 / 2509.56 |

这是带轻量编译创建计数的只读生产语义组件，没有LSP父线程、Native并发或UI，
不能将2秒组件结果当作真实Zed端到端；也不能直接与不同目标的历史3.6/8.46秒作回退比较。
没有对Photos各阶段再做FS插桩，不把合成夹具的59996次数直接套成Photos逐请求计数。

## 可复现与后续边界

证据根内保留`measure-project-queries.mjs`、诊断副本、`query-counts.cjs`、
`photos-project-queries.mjs`，及逐轮manifest、请求、资源、服务日志和摘要。
普通命令（输出目录必须未存在，使用固定Node与对应隔离main构建）：

```sh
node .bench/main-project-query-recheck-20261127/measure-project-queries.mjs /private/tmp/arkts-main-query-recheck-20261127 /private/tmp/main-query-new-30000 30000
```

诊断设`QUERY_PHASE_AUDIT`为证据根`query-counts.cjs`绝对路径，执行诊断副本。
Photos设`COMPONENT_REPO`为隔离工作树、`COMPONENT_OUTPUT`为全新证据目录，执行Photos脚本。
FS/Program诊断与普通时延不混合统计。各脚本和产物hash/调用记录在原始manifest/result中。
资源口径：LSP进程RSS已经包含Worker线程；进程树RSS求和不是去重物理内存。
Photos组件是单进程；本轮无连续heap峰值或长期泄漏判断，不据短测关闭OOM问题。
完整引用/重命名、真实UI/Windows和正式耐久未覆盖，初始化慢和参数Worker外区间仍需单独诊断。
下一修复应继续收缩可证明的请求输入域与减少重复派生；不能删除身份/final检查或伪造READY。

## Photos后续分段（同日）

[实际耗时组成](2026-11-27-photos-definition-cost-breakdown.md)已用真实Photos补证，
不套用本报告生成夹具的59996次计数。TAG重复原样本2442.87ms中编译器回调2.45ms；
新独立分段2034.44ms中，依赖/绑定证明691.95ms、成员身份580.05ms、其余注册验证632.13ms，
三者93.59%。图30414节点、79061注册验证对象、352329见证回调、148189次lstat；
重复Program创建0。显式清理/重置约0.015ms。三轮各24/24准确，仅诊断、没有产品修改或UI验收。
