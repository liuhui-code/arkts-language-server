# 补全最终候选：源码结果准入与取消回滚复用

日期：2026-11-30（本轮原始日志UTC为11月29日）。父提交518d0c233b7286b56d5d90786e39b8ca3625e465，分支fix/repeated-navigation-proof-domain-20261127；工作树含其他既有优化，不能用父SHA代表候选。Mac、Node20.19.5、pnpm8.15.9、ohos-typescript4.9.5-r10。全部为隔离进程/公开framed stdio LSP及单元验证，没有Zed UI、Windows或正式耐久验收；不提交、部署或合并。

证据根：`.bench/completion-scope-routing-20261129/`。保留原失败、控制校准错误及历史候选，不覆盖旧结果。仅删除过用户授权的replay-cache；1GiB磁盘保护保留，无RSS硬停线。500ms为体验目标，未改产品超时、规模或V8参数。

## 完整门禁暴露的两项真实缺陷

`final-check-fast-typed-refusal`于14:32:46Z–16:02:21Z完整执行，2925项中2923通过、2失败，零跳过/取消/todo；1131输入、5运行产物、73资产前后哈希不变。两项不能仅解释为测试探针问题：

| 问题 | 最小原因 | 用户影响 | 当前修复 |
| --- | --- | --- | --- |
| underdeclared模块引用验证失败 | 本应返回source-unavailable让协调器扩展依赖的typed拒绝，被通用current-input守卫提前改成异常 | 合法跨模块引用无法完成 | 保留每次原新鲜度核验，成功载荷另做源码完整性准入；内部typed拒绝保持原合同 |
| 取消后台诊断后未变化overlay失去复用 | 缓存事务为只读记录保存克隆；回滚重新set同内容/版本，真实生产者撤销overlay receipt | 下一次前台查询多轮询1或400份role facts | genuine同生产者、仍有效receipt允许仅恢复原对象缓存元数据；真实写入和ABA仍撤销 |

两者独立：第一项是成功结果与typed拒绝的资格混用；第二项是缓存元数据事务被误当源码生命周期变更。没有统一为一个“缓存全失效”根因。

## 1. 源码完整性与新鲜度分层

公开references-semantic-units原场景可稳定复现。`semantic-units-guard-r2/logs-underdeclared/known-source-guard.jsonl`记录：最终核验前已经产生status=incomplete/reason=source-unavailable，缺失输入shared/src/main/ets/Barrel.ets，sourceHostVersion为4:complete:0，membership完整10源。随后assertCurrentInputs抛错，协调器无法按既有语义单元扩展路径恢复。故障不是SDK不完整，也不证明磁盘身份已经过期。

调用链：公开references → reference-query-router批次 → reference-verifier-worker-runtime.runJob → engine.references → typed拒绝 → job最终输入核验 → 原通用守卫异常。原始RED保留在semantic-units-guard-r1/r2；插桩只观察guard，不作为普通性能计时。

实现：typescript-query-inputs识别内部自有数据字段typed拒绝，不执行getter；typescript-language-service.assertCurrentInputs恢复原配置/SDK新鲜度责任，assertResultInputs始终先做该核验，再对可发布结果检查当前owner/Host版本的已知缺失源码。type-workspace-entry在实际结果边界调用它；verifier以本job局部referenceResult做最终准入，不复用上一个job。prepareRename恢复原新鲜度检查顺序。独立最终物理、成员、配置、operation-scope及世代核验不变。

source-availability-public-characterization在修复前3/3通过；增补必要源码失败后的hover也必须拒绝，禁止any/空结果假成功。修复后result-admission-regression类型检查、构建及四整文件15/15通过。覆盖full/partial源码失败、同版本拒绝、修复与作用域变化、真实语义单元扩展。

## 2. 诊断取消回滚制造假overlay变化

先前计数落盘时机修正后，原无所有权overlay用例仍会实际扫描400源。独立缓冲状态观察r14失败，revision/config/catalog/root不变，唯一变化为sameOverlays=false。r17进一步记录真实调用栈：diagnose id4取消后，SemanticDocumentStore.rollbackDocumentCacheTransaction → OverlayDocumentMap.set；新旧都overlay、text相同、documentVersion均1，仍撤销receipt。下一次typeDefinition id5同requiredRevision1调用真实updateFacts400次。r1提取脚本挑错场景属于校准错误，已单独保留，不计产品证据；r2–13等成功对照也保留。

稳定公开复现：400源，打开Unused350；等待真实v1诊断，热查询；未修改磁盘的didSave触发新诊断，在其真实缓存快照点有界暂停；前台typeDefinition通过实际共享取消单元取消诊断并触发checkpoint。不是注入合成异常，也不声称复现了自然UI竞态窗口。

`diagnostic-rollback-public-red`2/2失败：genuine receipt仍轮询1源，未知/克隆producer回退400源。修复后两个分支均0额外role token/解析/读源码，仍至少800次独立磁盘叶核验，精确结果、磁盘原文、单Worker及零恢复断言均保留。

实现：document-cache-transaction抽取原缓存事务；OverlayDocumentMap.restoreCacheRecord核验内部WeakMap生产者归属、原receipt仍current、当前/快照均overlay且内容/版本一致，只恢复原记录元数据。任何真实set/delete/clear、net-equal ABA、外来/克隆receipt仍走原revoking set。磁盘记录恢复和新增缓存删除保持原路径；committed事务不回滚。每事务只持有原已有记录/closure快照与一份receipt，无全局历史日志或新增AST缓存。

单元对照6项覆盖只读恢复、真实替换、ABA、外来/克隆receipt、磁盘/新增记录、commit；原OverlayMap边界保留。diagnostic-rollback-public-green类型/构建及26/26通过；producer归属加强后35/36通过，唯一失败为测试注册数未更新；修正清单后4/4通过。不能将重叠检查相加称独立65项。

## 最终验证与剩余范围

扩大回归`admission-rollback-expanded-regression`72/72通过，零skip/cancel/todo，16:41:25Z–16:45:08Z；覆盖诊断输入/取消、引用语义单元、SDK范围、源码失败、保留Program、相对候选、监督恢复和Worker资源所有权。最终`candidate-admission-rollback.json`冻结1135输入/5产物/73资产；普通串行规模比较已完成12场，最终完整pnpm check:fast于16:50:20Z–18:10:36Z完成，2933/2933通过，零失败/跳过/取消/todo。1135输入、5产物、73资产前后哈希全部一致。旧2923/2925不是当前候选通过证明。

此前source-fence普通三轮20K编辑后列表中位672ms、首详情515ms、重复详情997ms；这是旧产物数据，不能冒充本次最终候选。其6场原20s初始化等待全部失败，随后READY约22.7s。大项目引用原5s等待曾失败，父/候选单次诊断分别6001/6547ms，最近完整检查同用例4545ms通过；波动尚未归因，不能宣称全局引用长尾已解决。

ADR0045补充无源码写入的元数据回滚合同；ADR0061第11条区分typed拒绝与成功准入，均保持Proposed，不伪造审阅。长期方案复用既有Store、receipt、scope owner与逐job上下文，不引入第二套状态机或通用缓存框架。

typescript-language-service当前2803行（HEAD2851），document-store1495行（HEAD1515），仍有超500行迁移债；本片抽取完整缓存事务责任及前片struct补全责任，未使旧大文件增长。新增手写文件均不超过500行。

## 最终候选普通规模对照

`admission-final-series.json`及`admission-final-timing-summary.json`保留12场独立串行运行；各规模旧/新各3轮，交替顺序。原等待和精确断言不变，OS页缓存未清。初始化数值包含生成夹具，不是纯初始化CPU。

| 项目源数 | 操作 | 父中位/最大ms | 最终候选中位/最大ms |
| --- | --- | ---: | ---: |
| 2048 | 从夹具生成开始至READY | 3479/3504 | 3324/3560 |
| 2048 | 打开后定义 | 120/121 | 115/116 |
| 2048 | 编辑后补全 | 369/369 | 172/173 |
| 2048 | 首详情 | 176/177 | 83/83 |
| 2048 | 重复详情 | 333/336 | 119/149 |
| 20004 | 从夹具生成开始至READY | 23588/23820 | 22741/23007 |
| 20004 | 打开后定义 | 1306/1320 | 985/987 |
| 20004 | 编辑后补全 | 2182/2223 | 637/640 |
| 20004 | 首详情 | 890/919 | 459/468 |
| 20004 | 重复详情 | 2746/2759 | 915/932 |

2048旧/新各3/3场通过。20004父版3/3超原20s初始化等待，保留FAIL，晚到后精确请求仅作诊断；候选3/3场在原等待内完成，所有结果正确。上述时间起点包含约3.1–3.3s的20K夹具生成；不能将22.7s直接写成20s等待超时。此前source-fence六场失败是原证据，不能因当前三场通过而抹除，亦不能据三场认定真实Photos/30K初始化闭环。

20K候选补全中位相对父版减少约71%，首详情约48%，重复详情约67%；这是本组合成模块负载总优化收益，不将其全部归因于最后两个缺陷修复。重复详情仍915ms，已知独立current/final全成员资格成本未消失。

`admission-final-memory-summary.json`按唯一PID、1s采样：2048 Node父266–274/候选236–252MiB，20K父752–774/候选628–652MiB；20K Native父43–48/候选42–50MiB。Node包含其Worker线程，不加线程RSS；独立峰不能相加成同一时刻总峰值，heap未测，非泄漏/耐久判断。最低磁盘可用约5.99GiB，未触发1GiB保护。

## 最终检查结论与复现

- `final-check-fast-admission-rollback.json/.log`：`pnpm check:fast` exit0，2933/2933通过，suite1，零skip/cancel/todo；80分16秒完整运行，没有中途停止或只取通过前缀。
- `final-check-fast-admission-rollback-identity.json`：冻结输入/产物/资产全部未变。旧两条失败原用例、公开新取消回滚两分支、必要源码full/partial拒绝与恢复，均在完整套件通过。
- 原大项目补全/详情用例（包含末尾精确引用及原5s等待）本轮通过，整条32819.9ms；未单独剖析本轮末尾引用时间，不能据整条时长推测其归因，也不抹除此前5s失败及全局资格成本。
- `admission-final-postflight.json`：最终资源样本的8个自有PID均已退出；不外推所有历史进程或heap泄漏结论。完整检查最低磁盘可用2.75GiB，未触发原1GiB保护。未停止用户Zed或其他进程。
- `git diff --check`通过；保持其他已有工作，不提交/push/合并/部署。本轮无需新增Rust源改动，标准构建包含现有Native产物。

复现使用PATH中的Node20.19.5；控制器拒绝覆盖既有证据标签，重复执行须另取唯一label并生成新的冻结manifest：

```sh
export PATH=/Users/liuhui/.nvm/versions/node/v20.19.5/bin:$PATH
pnpm check:fast
node --test --test-concurrency=1 tests/semantic/diagnostic-rollback-overlay-reuse.test.mjs
node --test --test-concurrency=1 tests/semantic/references-semantic-units.test.mjs
node --test --test-concurrency=1 tests/semantic/completion-required-source-failure.test.mjs
node --test --test-concurrency=1 tests/document-cache-transaction.test.mjs
```

规模复跑参数与完整逐请求记录见run-admission-final-series.py、run-clean-benchmark.py、configured-timing.test.mjs、fixture-observations.mjs及每场identity/actions/transport/logs/resources；普通计时无Program/parse/root数量探针。Program1/3/20004数量是此前独立诊断观察，不冒充本次普通场的构建数。

本轮已完成补全范围及正确性修复与最终验证；仍有20004源重复详情约915ms、全局引用资格长尾、真实Photos/API20输入差异、30K/UI/Windows及正式耐久未验收。不能从合成20K三轮PASS推断所有大项目或长时运行已解决。

## PR122集成收尾

2026-11-30：提交b3818f0后检查发现测试注册表501行。将新增document-cache-transaction测试登记移至已有workspace-cache-test-entries模块，主清单回到500行；399条登记、161个unit及全部层归属/断言不变。此项仅整理测试归属，产品源码和运行产物未变。改前特征回归10/10、改后同10/10通过；此前2933全量证明原冻结输入，新测试清单版本由PR CI重新执行，不能声称哈希仍与旧清单完全相同。

超500行迁移债完整列为typescript-language-service2803（父2851）、document-store1495（父1515）、semantic-worker-supervisor675（父682），均净减少且已抽取职责；此前只列前两项不代表第三项已清零。其他改动手写源码/测试均不超过500行。PR与合并结果以GitHub实际记录为准；未部署日常Zed。
