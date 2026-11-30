# Photos 重复跳转约2秒的耗时组成

日期：2026-11-27。关联 NAV-REPEAT-001、ADR0048/0050/0051/0052。
承接[当前main复测](2026-11-27-main-project-query-recheck.md)，本轮只诊断，无产品修改或合并部署。

## 结论

同一Photos中的局部变量源域已快，但成员、参数和模块顶层变量仍回到项目范围证明链。
慢点是校验整个成员集合、依赖图和已注册输入证明，Program和AST复用正常。
重复查询本体只有数毫秒；清理验证Map也很快，不能把约2秒称为重新编译或资源回收。

## 固定输入与测量范围

- main `518d0c233b7286b56d5d90786e39b8ca3625e465`；Node20.19.5、ohos-typescript4.9.5-r10。
- 隔离工作树`/private/tmp/arkts-main-query-recheck-20261127`，与上轮相同生产源输入。
- 原隔离Photos29995源码；SDK为DevEco默认openharmony、包API24/6.1.1.125，项目API20，仍partial。
- 固定文件`product/phone/src/main/ets/picker/PickerUIExtensionAbility__copy_003.ets`。
  TAG查询为第0基27行14列，版本3恢复原文后的第二次同目标查询。
- 三版本：原文、仅overlay增加`void extensionWindow;`、撤销。每版本local/member/parameter/TAG
  各查询两次，24个精确URI/范围校验，三次独立诊断均24/24，正常结束，未触发210秒外部保护。
- 语义组件直接执行，无LSP父线程/Worker调度队列、Native索引或Zed UI，不能将本轮算成UI验收。
  SDK包元数据、目标字节、实现源输入和初始化源码namespace摘要与普通对照相同；
  本轮没有单独生成整个SDK目录的内容清单，不能扩大SDK包哈希的覆盖含义。

## 先看未增加本轮分段探针的原始样本

上轮普通Photos组件的TAG重复请求2442.868661ms，使用同次请求开始时间、
`semantic.prepare.complete`和`semantic.definition.complete`的时间戳/区间切分。
这些墙钟标记有约1ms精度边界；不是CPU占用或系统调用纯耗时。

| 互不重叠区间 | ms | 占该次请求 |
|---|---:|---:|
| 进入已记录的引擎准备前 | 1094.51 | 44.80% |
| 已记录引擎准备 | 43.49 | 1.78% |
| 准备完成至定义查询回调 | 7.55 | 0.31% |
| 编译器定义查询回调 | 2.45 | 0.10% |
| 定义查询回调返回至结果完成 | 1294.87 | 53.01% |

这一步只确定边界，不能仅凭“前/后”就把2390ms全部叫作扫描。
该次Program创建0，实际Program482文件：87项目、282SDK、113其他。
重复时SDK和项目SourceFile都有实际复用记录，不是把29995文件重新装进Program。

## 独立分段验证

证据根`.bench/photos-query-cost-20261127/`，三轮不与普通样本混算：

1. `diagnostic01`：粗边界及逐见证计时，24/24；高频回调计时会带来扰动，保留原数据。
2. `diagnostic02-coarse`：仅上层计时、见证回调只计数，24/24。
3. `diagnostic03-final-loop`：再将最终验证循环、义务整理与Map重置/清理分开，24/24。

初始化分别102.35/97.18/87.17秒，普通98.15秒；没有产品修改，不把独立运行差异解释为优化收益。
降低探针粒度不等于已精确量化净探针开销，OS缓存/GC/运行波动未单独控制。
后两轮相同TAG重复样本分别2692.71/2034.44ms，不据此宣布产品回退或改善。

### 最终分段样本2034.44ms

每个同步调用记录inclusive和self。下面只汇总self（父时间扣除已计时子调用），
并将2.13ms左右未覆盖边界留在“其他”；不将包含关系相加。

| 独占墙钟类别 | ms | 占该次诊断 | 实际工作 |
|---|---:|---:|---|
| 依赖图/模块绑定证明 | 691.95 | 34.01% | currentNodes、collectStaleSources、bindings.current检查源和解析绑定的有效性 |
| 成员与文件/目录身份 | 580.05 | 28.51% | CompleteMembershipProof.current核对成员、文件资格/身份和目录边界 |
| 其余注册输入验证循环 | 632.13 | 31.07% | 最终遍历已注册验证项，执行原epoch/revision绑定的validate；已扣除前两行嵌套耗时 |
| 范围选择、适配/统计、目录复核、编译器调用和未测边界 | 130.32 | 6.41% | 其余独占时间，未将其全部归给某一个内部函数 |

前三类合计93.59%。具体位置：

- `scope-dependency-graph.ts:189`的currentNodes遍历保留的nodes；
  `:201`调用源current与每条binding.current。`scope-module-bindings.ts:126`之后的闭包
  保留解析时获得的配置/路径/源码见证，SDK依赖也有自己的current。
- `complete-membership-proof.ts:97`按保留成员逐叶子lstat、比较原始身份/资格，末尾再次检查目录。
- `request-input-validation.ts:381`的withRequestInputValidation运行实际查询后，
  清除阶段观察，整理mandatory membership义务，再逐个执行注册的input.validate。
  证明复用已有一些去重，但没有消除这里的全范围遍历和最终独立检查。

### 为什么“最终核验”大，不是“清理”大

本次注册输入Map为79061项：79059个普通验证对象、1个membership、1个membership-consumer，
mandatory membership义务1份。它们是证明对象，不是79061份唯一文件。

- 最终验证循环inclusive1067.18ms，其中632.13ms是扣除成员/图等子span后的循环/直接验证时间。
  **1067.18不能再与表里的580.05、691.95整项相加。**
- 整理最终义务1.26ms。
- clearIdentityPhase和resetIdentityObservations的独占时间合计约0.015ms。
  这仅指这些显式操作，不表示GC为零或RSS立即下降。
- leased查询回调32.73ms，含编译器调用、统计、适配等；同次日志的更窄编译器定义回调1.90ms，
  不能把32.73ms全部说成真实符号查找（普通对照的这个窄边界为2.45ms）。
- context准备925.12ms，查询回调32.73ms，验证作用域的回调外设置/最终核验/收尾1073.57ms，
  其余约3.02ms。这是另一套外层切分，与独占类别表交叉，不再相加。

## 实际工作量

最终TAG重复样本：

- 依赖图30414节点、源码roles29995；图的currentNodes被调用3次，部分命中同阶段组合复用，
  不能据调用次数直接断言完整遍历3遍。实际Program仍482文件。
- LoadedConfigurationWitness内部scan回调352329次：输入收集阶段79059、最终阶段273270。
  多数调用可复用同阶段事实；这个计数**不等于35万次读取或35万次完整文件扫描**。
- lstatSync148189次：项目路径145904、SDK路径1562、其他723；是调用数，不是唯一文件数。
  成员证明之外，源/解析见证也进行身份复核，不能把全部次数都归给同一个成员循环。
- native realpath3360、statSync2648、openSync87、fstatSync174。
  open计数包含组件日志写入等，未按路径/读写拆分；本轮未量读取字节或纯内核耗时。
- 重复请求Program创建0；不能把身份/配置核验称为SDK重复解析。

`prepare/query/final`探针字段表示输入验证内部状态。尤其`query`是active证明收集状态，
会出现在上下文准备中，不等于只执行编译器符号查询。

## 直接原因与边界

该小查询被绑定在项目范围证明上。图和AST缓存保存了计算结果，但请求仍遍历大图、
检查大量绑定见证，返回前再验证已注册输入，故重复查询仍需约2秒。
ADR0051/0052只让已证明的局部let/const任务避开这条链；当前成员、参数和TAG不在该资格域。
这不是证明每个检查都能删除，更不是证明2秒不可避免；需要改变消费者依赖的证明范围，
并明确合并哪些重复验证，保留独立最终新鲜度/路径身份合同。

本轮不能量化GC、CPU与I/O等待各占多少，也不把该组件结果套成真实LSP队列耗时。
前轮合成协议参数的Worker外差额仍未被本组件分段关闭。初始化、SDK匹配、UI/Windows/耐久仍另列。

## 证据与复跑

- 普通基线：`.bench/main-project-query-recheck-20261127/photos-component/{result.json,events.ndjson}`。
- `ordinary-timeline.json`：原样本18个非局部请求的边界切分。
- `diagnostic03-final-loop/result.json`：24次输入、目标、精确结果、阶段/独占时间、计数。
- `final-loop-breakdown.json`、`phase-summary-final.json`：选定样本与汇总；
  `verification-complete.json`记录三轮实现输入、namespace、目标字节和SDK包元数据一致性。
- 三份observer与driver均保留，观察仅修改内存中的诊断组件，不改SDK/产物文件。
  复跑设COMPONENT_REPO为上述隔离main工作树，COMPONENT_OUTPUT为全新目录，执行
  `node .bench/photos-query-cost-20261127/photos-cost-final-loop.mjs`；固定Node20.19.5。

原日志、前两轮与最终轮都保留；不把不同运行的中位数相减当作同一请求阶段，也不做未测收益承诺。
