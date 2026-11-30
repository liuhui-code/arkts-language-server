# 引用与补全共用输入投影：实施及证据

本轮补齐原始身份派生数据及同步输入构造的共用，**没有消除全范围核验，性能问题未全部关闭**。
决策：[ADR0060](../adr/0060-shared-query-input-projections.md)（Proposed，实施已授权，未伪造审阅/Accepted）；
[计划](../plans/2026-11-29-shared-query-input-projections.md)、
[台账 INPUT-PROJECTION-001](../plans/references-feature-ledger.md)。
保留父 `518d0c233b7286b56d5d90786e39b8ca3625e465` 及已有工作树，不提交、合并或部署。

## 补齐了什么

引用与补全此前已经共用原输入验证作用域。缺口不是“补全没有接入引用验证”，而是不同证明
owner 反复从同一加载 stamp 解析路径/身份字段，以及 prepare/admit 重复构造相同输入范围。
同 owner/epoch/revision 的实际观察复用与跨 owner 的纯派生数据复用是两件事。

- `src/project/source-identity-projection.ts`：只为规范、强普通文件加载身份生成冻结投影。
  包含原编码、物理路径、父目录和 dev/ino/size/mtime/ctime；投影不表示当前有效。
- `src/core/types/typescript-resident-reference-state.ts`：实际 SourceFile 弱拥有一个当前投影；
  stamp/路径变化即替换。Program 输入检查与引用 namespace 摘要借用消费同一投影，
  不保留历史 Program、请求闭包或“有效=true”。
- `src/project/validated-source-directory.ts`：消费投影以免重复解码/编码；仍执行原目录证明、
  叶子实际观察及后侧 raw lstat。弱身份、符号链接、非规范编码走原 fallback。
- `src/core/types/typescript-semantic-readiness.ts` 与原 resident proof：
  `prepareAndAdmit` 在一个同步调用内构造一次输入，仍核对当前配置、实际 Program、覆盖、overlay、
  磁盘输入与 prepared/observation 身份。没有逃逸票据，也没有第二套缓存管理器。

原 query/final 的观察清空、独立最终 union、加载字节 before/read/after、旧请求拒绝、
SDK/配置与路径/别名守卫均保留。最终检查不提前，不把引用结果缓存资格授予补全。
历史 ADR0058 未采用的后置观察方案没有重新引入。

## TDD 与最终候选身份

证据根 `E=.bench/shared-input-projections-20261129`。
`baseline.json` 冻结原1125输入/5产物；`candidate-composed.json` 冻结本片1126输入/5产物。
两者只差4个产品文件、2个测试文件；新产品文件为 source-identity-projection。
server 与 native 未变化，semantic/reference-verifier/diagnostic-verifier 三个 bundle 随共享模块变化。
最终冻结记录含每个输入与产物 SHA256；测量前后逐项核对，不凭分支名判运行身份。

| 验证 | 实际结果 | 原始证据 |
| --- | --- | --- |
| 热详情及引用消费者重复解析加载身份 | RED 384≠0 → GREEN 0；实际叶子观察仍在、答案保持正确 | `identity-projection-{red,green}.log` |
| 同步详情 prepare/admit 输入构造 | RED 2≠1 → GREEN 1；真实 admit=1，独立 final 仍执行 | `prepared-admission-{red,typecheck,build}.log`、整文件 GREEN |
| 未通知同长度编辑并恢复 mtime | 基线1/1；候选拒绝旧答案，ctime变化被发现，同一Worker后继恢复 | `final-window-baseline.log`、`guards-public-green.log` |
| 最终组合方法（无逃逸回调） | 类型检查/构建通过；4个完整文件52/52，零跳过/取消/todo | `composed-admission-{typecheck,build,regression}.log` |

52项含输入准入、最终源观察资格、成员/目录/SDK最终竞态、目录身份弱化、配置及缓存输入窗口。
RED 使用名称筛选，筛选跳过不能写成整套测试；GREEN为完整文件。
全部 LSP 行为均通过真实子进程、Content-Length framed stdio；测试观察器记录实际操作，不替换答案。

复跑最终相关回归：

```sh
export PATH=/Users/liuhui/.nvm/versions/node/v20.19.5/bin:$PATH
pnpm check
pnpm build
node --test --test-concurrency=1 tests/final-source-observation.test.mjs \
  tests/semantic/completion-input-admission.test.mjs \
  tests/semantic/navigation-final-member-fence.test.mjs \
  tests/semantic/readiness-catalog-input-windows.test.mjs
```

之前的2913/2913 `pnpm check:fast` 只证明 ADR0059 前候选，**不是本片最终全量检查**。
本片未请求合并，尚未运行最终完整 check:fast；合并前仍需运行，不得沿用旧结论。
本片所改手写文件均不超过500行；既有 service2832行、supervisor675行的迁移债务未在本片扩大。
最终 `final-verification.json` 再核1126输入、5产物及两侧73资产零差异，
本轮成功对照会话的自有Node/native PID均已退出；该只读核验不替代未运行的完整门禁。

## 普通计时：环境及失败不能排除

Mac协议测试，Node v20.19.5、pnpm8.15.9、ohos-typescript4.9.5-r10。
编译器 SHA256 `af9e3c4689e3250de1d869b219abb76081c6ea1d3df81bd6b8f6a74c3174b6bc`。
隔离合成 SDK API24/component=test、标准库和原 L03 配置固定；**不是 Photos 真项目、真实SDK、Zed UI或Windows**。
2048/20004为实际进入 Program 的项目源文件数，除 Main/Unopened 外为独立 `export {}` 模块；
引用目标闭包没有随 Noise 数增长，全部 Noise 仍在完整输入范围。不能推广为复杂依赖拓扑结论。

本轮 `default` 只表示 resident fast-path 环境项未配置（产品默认1），并非所有夹具设置皆产品默认。
旧受控测试强制为0；二者分开，不用默认快路数据覆盖旧完整路线失败。
普通对照关闭 trace 与阶段探针，两版共用相同运行身份/请求分发记录器和资源采样；
不是零观察开销，也不能与此前开启 trace 的1282ms诊断直接相减计算收益。

初次旧运行6053/degraded是抽取基线bundle遗漏标准库的驱动准备错误，保留
`calibration-default2048-old*`；从此前M3归档补齐73个非bundle资产并逐一固定hash后另开运行。
73项也与本轮当前dist逐一比较，零差异；来源/哈希在 `baseline-assets.json`。
不能将该次初始化失败归给产品，也不计入有效耗时统计。

### 20K 完整序列 pilot（每版一次，不是多轮结论）

| 操作（顺序/请求id） | 旧版 ms | 候选 ms |
| --- | ---: | ---: |
| 初始化 semantic ready（服务计时） | 16977.29 | 17222.82 |
| definition /2 | 2772.60 | 2332.25 |
| 编辑后 completion /3 | 3282.96 | 2877.36 |
| 首次 details /4 | 1664.76 | 1263.36 |
| 无修改 details /5 | 1429.55 | 1337.31 |
| 首次 references /6 | 5002.37 时驱动等待失败 | 4892.18，精确3条 |
| references /7、8 | 未执行 | 1102.83、1126.96，日志证实两次cache hit |
| 再编辑后的首次 references /9 | 未执行 | 5003.46 时驱动等待失败 |
| 编辑后重复/撤销后查询 | 未执行 | 未执行 |

两次完整序列进程退出均为1：旧版停在/6，候选停在/9；不是“整个序列通过”。
5000ms是原测试驱动等待，不是产品监督器deadline；关闭失败测试产生后续 superseded，
不能反过来称产品先超时/取消，也没有证据在这里发生OOM。
不能为删失的旧首次引用计算精确加速百分比，不能把未执行的后续项写为通过。

实际输入：先打开 Main 原文，定义 `neverQueried`；v2追加 `\nresult` 后列表/两次详情/引用；
v3再追加 `\nconst picked = neverQueried()` 后应返回4条引用；v4撤销恢复3条。
确切文本、位置、发送/响应与时刻在每轮 `actions.ndjson`，引用缓存事件在 `logs/server.log`。
首轮引用是miss，后两个是明确hit，不把“重复请求”一律叫cache hit。

pilot采样峰值：旧Node725.74MiB/native42.27MiB；候选Node742.09MiB/native48.48MiB。
两轮执行长度/操作数不同，不能用于内存增减收益结论。Node RSS是父进程与Worker线程共享进程口径，
没有再加一份Worker RSS；原生进程单列。1秒采样可能遗漏瞬时峰值，Worker独立heap峰值本组未测。

### 三轮补全/详情独立对照

2026-11-29 03:15:01Z–03:18:27Z，6个独立会话，依次旧/新、新/旧、旧/新；
每版3轮全部通过精确答案/READY及20004源覆盖断言，未触磁盘保护。
初始化为服务自身计时，其余为客户端请求发送至收到响应的区间，不含建夹具时间。

| 操作 | 旧中位/最大 ms | 候选中位/最大 ms | 样本中位变化 |
| --- | ---: | ---: | ---: |
| 冷初始化 | 15042.78 / 15256.82 | 15029.27 / 15791.83 | -0.09% |
| 初始化后首次定义 | 2725.75 / 2749.87 | 2281.08 / 2335.26 | -16.31% |
| 编辑后补全列表 | 3020.79 / 3140.16 | 3006.35 / 3051.14 | -0.48% |
| 首次详情 | 1494.26 / 1698.24 | 1301.74 / 1435.62 | -12.88% |
| 无修改重复详情 | 1538.90 / 1673.19 | 1300.39 / 1387.87 | -15.50% |

列表和初始化基本没有改善；详情及同层定义有样本收益，仍远非500ms体验目标。
只有3轮且区间有重叠，不能将这些比值当作所有项目上的稳定收益，更不能用单轮pilot的较大降幅代替。
此独立场景到详情结束，不含引用。不能覆盖完整序列失败或冒称编辑后引用已解决。
逐轮数据与资源在 `completion-default20004-r{1,2,3}-{old,new}/`，
聚合 `completion-three-round-summary.json`；`summarize-completion.py` 可复算，包含失败校验与候选完整性检查。

```sh
# fresh-label 换成未使用名称，既有证据禁止覆盖；old/new 分别运行
PROJECTION_SCENARIO=completion python3 .bench/shared-input-projections-20261129/run-benchmark.py \
  fresh-label new 20004 default valid
```

同场景采样Node RSS峰值每版3轮的中位/最大：旧753.98/763.36MiB，新748.19/752.15MiB；
native旧48.15/49.13MiB，新46.16/47.82MiB。变化很小且包含GC/调度波动，不宣称降低内存。
原始数据逐进程保存，未重复计算Worker线程共享RSS。

### 2048源：完整编辑/撤销序列

2026-11-29 03:18:59Z–03:21:14Z，两种resident配置分别每版3轮，12个独立会话全部通过。
这12轮共84个引用请求均校验完整精确位置：原始3条、编辑后4条、撤销后3条。
输入为未保存overlay变更；磁盘变化/路径竞态由前述公开回归另外覆盖，不能混称已经做过真实编辑器保存。

| 操作 | 默认resident旧中位/最大 ms | 默认resident新中位/最大 ms | 强制0旧中位/最大 ms | 强制0新中位/最大 ms |
| --- | ---: | ---: | ---: | ---: |
| definition /2 | 272.29 / 313.81 | 258.48 / 261.09 | 263.94 / 267.58 | 227.03 / 237.55 |
| completion /3 | 462.19 / 511.85 | 442.66 / 494.17 | 481.86 / 484.61 | 446.50 / 467.07 |
| details /4 | 206.52 / 223.34 | 185.05 / 199.57 | 219.35 / 281.99 | 200.16 / 299.83 |
| 重复details /5 | 226.08 / 290.07 | 170.24 / 187.83 | 187.03 / 198.02 | 158.78 / 162.55 |
| 首次references /6 | 1357.95 / 1402.19 | 1341.88 / 1405.11 | 1588.88 / 2037.65 | 1384.96 / 1385.67 |
| 重复references /7，hit | 166.31 / 175.28 | 137.06 / 155.02 | 183.31 / 282.07 | 150.72 / 157.83 |
| 重复references /8，hit | 157.32 / 171.57 | 132.56 / 149.22 | 189.81 / 206.19 | 146.76 / 149.10 |
| 编辑后首次 /9 | 792.32 / 873.49 | 755.80 / 770.84 | 586.18 / 615.32 | 520.96 / 525.66 |
| 编辑后重复 /10 | 490.00 / 510.98 | 399.78 / 440.05 | 461.60 / 813.81 | 425.90 / 620.33 |
| 撤销后首次 /11 | 720.73 / 736.25 | 664.49 / 708.68 | 474.26 / 842.75 | 431.10 / 475.20 |
| 撤销后重复 /12 | 467.01 / 512.46 | 412.79 / 415.96 | 473.90 / 585.31 | 413.39 / 425.36 |

每版每组的/7、8均3/3有真实 `references.cache.hit`；/6、9、10、11、12均0/3命中。
显式resident=0不等于关闭全部结果缓存，表中命中来自实际日志而非按开关推定。
所以编辑/撤销后的“重复”仍不能记作结果缓存命中，更不能把它的耗时归给结果数组读取。
两组有不同实际路径，不能跨组比较后声称开关的单独因果收益。
12会话及前述6会话各只有一次Root语义Worker启动，未观察到Root重建；不是单会话耐久结论。
两档合计18次独立成功会话、156次前台请求；不把两次20K失败pilot算进成功会话。

原始数据 `interactive-{default,controlled}2048-r{1,2,3}-{old,new}/`，聚合
`interactive-three-round-summary.json`，由 `summarize-interactive.py` 复算；
每请求起止之间的cache事件单列，完整请求/响应、文档版本、Worker命令均保留。

```sh
# 不设置PROJECTION_SCENARIO，运行原完整序列；default可换controlled
python3 .bench/shared-input-projections-20261129/run-benchmark.py \
  another-fresh-label new 2048 default valid
```

## 剩余成本及停止边界

本片消除重复解码、路径字段计算和同次准入的重复构造，没有删除实际成员/Program全范围观察。
引用命中仍承担原完整命名空间/最终资格；详情仍有 Program/current/final 实际核验。
此前诊断的成本分区与包含关系见 [耗时拆分](2026-11-28-completion-and-resolve-cost-breakdown.md)
和 [追踪补证](2026-11-28-proof-cost-followup.md)，不能把它们当本片候选的阶段计时。
`programFileStats`含getProgram构建，不把其全区间称为纯计数/可删除开销。

磁盘曾降至约414MiB，暂停新重测；随后读数回升约1.41GiB才恢复受保护串行测量。
保留原1GiB保护，不新增内存停线，不改产品策略/截止时间；未删除用户或历史缓存。
后续若再触线应保留失败并停测，不能为绿标降低保护。
Mac真实30K/UI、Windows、正式耐久及最终完整门禁均未在本片重新验收。
20K强制0、多轮无缓存资格输入、20K编辑/撤销完整序列亦未取得当前候选完整通过证据；
不将2048通过或前候选受控数据外推替代。后续优化仍需针对实际全范围观察/准入成本，
不是再加一层“已经验证过”的布尔缓存。

## 当前候选补全阶段补测（本轮诊断）

2026-11-29 03:47:53Z–03:48:20Z，冻结候选不变、default resident、20004源、同SDK及原操作前缀。
仅增加私有preload墙钟探针，trace仍0；不改产品/阈值。1个诊断会话通过原精确列表/详情断言，
不计入前述18个普通会话，也不把它冒充三轮中位数。
本地列表2678.39ms；对照普通三轮中位3006.35ms。观察扰动/调度波动未单独量化，
不能直接相减当优化收益；下面占比只属于这一次2678.39ms。

| 列表互斥区间 | ms | 占比 |
| --- | ---: | ---: |
| 成员/workspace/Host准备 | 258.74 | 9.66% |
| 编译器提供者（包含同步、API、输入观察） | 1297.31 | 48.44% |
| 查询输入准入 | 306.84 | 11.46% |
| body后置源码/scope检查 | 21.57 | 0.81% |
| 独立最终输入union | 687.31 | 25.66% |
| 其余/请求边界未细分 | 106.63 | 3.98% |

1297.31ms内部（已包含在上表，不能再加）：

- 直接Program同步942.40ms；其中一次createProgram914.79ms。增量同步仍发生，
  不是所有源码重解析的证据；构建内部枚举/版本比较/绑定/模块解析各自时间本片未分清。
- 两次getCompletions调用72.01/24.85ms，合计96.86ms（端到端3.62%）。
  两路来自SDK导出适配的普通/Kit候选组合，不能把它们重复相加到外层同步。
- 当前Program输入观察249.99ms；其余转换/守卫约8.06ms。

306.84ms输入准入内部还观察一次Program输入233.99ms；是另一个原proof owner的实际观察，
不能称为第二次createProgram。整个列表3次scope归一化24.96/27.24/29.11ms，
分别位于准备、旧全局证明尝试、新query proof准备；本片只消除了同次query proof prepare/admit的重复构造，
没有宣称整个请求只有一次归一化。

最终union687.31ms内，成员回调194.02ms、19620次普通源码snapshot回调合计423.44ms、
另53次snapshot回调2.59ms、Program current回调13.94ms、四个配置回调4.28ms。
剩余为派发/迭代及未细分开销。回调数不是实际磁盘读取次数；Program回调这次很小，
也不能据此认为所有Program源码未核验——前面的snapshot回调已向同阶段观察提供实际结果。

因此列表的大头是**编辑后Program同步与全范围输入观察/核验**，实际补全API约97ms。
前片省了解码/构造，并没有去掉这些遍历，这与三轮列表基本不变一致。

同会话首次详情1316.94ms：准备258.01、详情提供者26.23、准入148.53、后置21.32、
最终505.31、其余/边界357.55ms。约355ms位于Worker计时外，尚未证明都为后台诊断排队。
紧接着重复详情880.22ms：准备248.41、详情提供者5.73、准入146.31、后置21.25、
最终453.50、其他5.01ms。两次详情均0次createProgram；重复详情的实际getDetails只有1.38ms。
重复详情的最终成员198.78ms、Program249.93ms均包含在453.50ms最终union内，不能重复相加。

原始 `E/current-stage-default20004-new/`；分账 `current-stage-partition-summary.json`，
复算 `summarize-current-stages.py`。`current-stage-spans.cjs` 明确包装实际同步/创建/补全方法，
无逐文件详细trace，不修改落盘bundle；driver复核1126输入/5产物一致。

后续[消费者审视](2026-11-29-completion-pipeline-industry-review.md)发现compilerOwned快照路径未迁移，
2048源编辑列表最终仍1664次身份解码；原64源详情/namespace回归不覆盖此路线。
因此原“共用机制已补齐”表述应限于Program proof/namespace及同次prepare/admit，不能称全部消费端完成。
迁移缺口继续列于INPUT-PROJECTION-001；本轮仅取证，未修改产品或重标历史测试。
