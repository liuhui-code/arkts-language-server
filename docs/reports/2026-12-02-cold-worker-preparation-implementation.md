# 冷Worker准备入口与1800秒独立执行预算：实施记录

日期：2026-12-02。父版本main `47cad0881969f447ebca3c0ae58f93e9d1fa630f`；本地分支`fix/cold-worker-preparation-owner`。

本轮实施[自审收窄方案](2026-12-02-worker-preparation-design-self-review.md)，并执行用户明确决定：**只有实际prepare执行默认1800秒**。不部署、不推送、不重启用户Zed。此前已有调研/自审/ledger文档保留。

## 1. 已修复的机制

- [WorkerProjectPreparation](../../src/semantic/worker-project-preparation.ts)：准备需求不因第一次失败消失；startup、显式prepare、前台业务共享活动attempt。加入与实际发送分开，不递归进入共享准入。
- 成功凭据绑定逻辑root、当前Supervisor弱身份及配置epoch；报告结清、全局READY和本次查询资格分开。partial/degraded不循环等READY，局部查询仍走原输入与最终证明。
- 新attempt开始撤销旧成功凭据，补同世代“曾成功→后续prepare异常→真实查询”的公开RED/GREEN；不只依赖Worker换代改变弱身份。该情形最终1个Worker、3次准备、无watchdog误退役。
- 任务使用项目/会话owner signal；各等待者独立取消，取消全部业务等待者也不杀共享有限准备。dispose撤销owner并清理记录/监听器；没有自动重放已终结业务。
- [诊断owner](../../src/lsp/document-diagnostics.ts)：首次失败域后台不发起准备，保存最新兴趣，实际准备结清后按当前文档恢复，不推进输入epoch。已成功准备项目在正常换代后的诊断恢复保留；restoration的后台身份一路传到底层准入，不能抢半开。
- [watchdog](../../src/semantic/semantic-worker-watchdog.ts)：实际prepare、只读readiness与posted队列预算拆开；日志明确等待/执行上限及区间。未改恢复频率/累计次数、普通业务与取消清算规则。

| 阶段 | 当前默认 | 本轮处理 |
| --- | --- | --- |
| 实际semanticReadiness.prepare=true执行 | 1,800,000ms | 用户明确从180秒调整；既有PREPARE_TIMEOUT覆盖只作用此项 |
| 普通业务执行 | 30,000ms | 不变 |
| 只读semanticReadiness执行 | 180,000ms | 保留原默认，不借prepare的新预算 |
| references/rename/incomingCalls执行 | 120,000ms | 不变 |
| 已发未执行队列 | 180,000ms基准 | 与prepare执行拆开；其他方法原执行配置更长时保留max关系 |
| mutation执行 / 取消grace | 10,000ms / 1000ms | 不变 |
| 恢复频率 / 自动恢复累计上限 | 180秒3次 / 新权威输入上有效成功前3次 | 不变 |

1800秒不是性能目标、不是Zed客户端超时，不是端到端保证，也不按活动无限续期。不同root仍共用一个物理Worker；跨rootposted请求可以先达到其180秒队列截止，此时仍按原策略退役，不能声称所有长准备都不会被其他故障路径终止。

计数口径：日志attemptId是父端共享准备任务编号，不是Program构建数。已证实的输入/配置失效可使同一任务重发实际准备命令，实际命令另按epoch/id统计。共享回归中的send.returned只计prepare命令；不把两条命令直接称为两次Program构建，也不把重叠等待相加为CPU成本。

## 2. TDD与失败证据

E = `.bench/cold-preparation-implementation-20261202/`。最初RED基于上述父版本及原匹配dist；最初本机Node26.3.0，最终采用Node20.19.5重验。除第一个RED外，其余切片使用当时未提交的前一GREEN，不能伪称每次都在原main。

| 切片/命令 | 原始RED | GREEN/含义 |
| --- | --- | --- |
| `node --test tests/semantic/cold-worker-preparation.test.mjs`，首个测试 | `red-definition`：首次prepare执行4000ms受控失败，换代后定义在1000ms业务预算内承担2000ms有限冷构建，返回-32603 | `green-definition`：同条件精确Location，只有原失败引发的2个Worker；不是延长普通业务预算 |
| 同文件`--test-name-pattern='explicit preparation'` | `red-shared`：显式prepare与定义发送2次准备，断言2≠1 | `green-shared`：1次共享准备；显式等待者取消-32800，定义成功且单终态 |
| 同文件`--test-name-pattern='diagnosis deferred'` | `red-diagnostic`：前台成功后无当前版本诊断发布 | 暂缓兴趣与结清通知后恢复当前2304诊断；未假造输入变更 |
| `node --test tests/semantic/prepare-execution-deadline.test.mjs` | `red-deadline`：181秒虚拟偏移即误退役；1800秒断言实际仍180000 | 181秒仍成功，1800秒实际退役；无需等待30分钟 |
| 同文件`--test-name-pattern='read-only readiness retains'` | `red-readonly-contract`：中间实现误把原只读180秒缩成普通30秒 | 恢复独立180秒；31秒不退役、180秒强制退役。未放宽断言 |
| `failed-repreparation-receipt.test.mjs`→仓库用例`failed later preparation` | `failed-receipt-red`：旧成功凭据留在相同Supervisor/配置中，后续异常后定义误入普通期限 | `failed-receipt-green`：新attempt先撤销旧凭据，下一业务重新实际准备；精确结果、1个Worker |

证据目录同时存fixture控制、完整服务日志、Worker创建/退出、请求元数据；最终`final-new-suite`进一步保存逐条完整`wire.json`、`run.json`及Node版本。早期transcript.json仅摘要，不称完整LSP载荷。

保留的校准/中断：

1. 两个新增时序测试一度错误写入fixture函数体，名称筛选并未执行它们；`arkts-cold-frequency.log`不是频率验证。已修正注册位置，整文件5/5及最终6/6实际执行。
2. SDK-partial最初用缺少模块结构的build-profile得到degraded，`final-cold-coverage`为5/6，不能当SDK-partial通过。改用实际缺失SDK三斜线声明产生partial，断言不变，最终整组重验。
3. 首轮checkfast因复核只读期限主动中断；r2因上述夹具问题主动停止，exit-15且当时输入/产物未变。`checkfast.log`、`checkfast-r2.log`、原始progress保留，不算全量PASS。
4. 中间一次TypeScript签名修改打到错误方法，typecheck失败；纠正后重新check/build。对应早期日志仍保留。没有产品临时开关、睡眠绕过或阈值放宽。
5. r3在受限环境遇6项CLI/资源采样失败，首个明确错误为spawn EPERM，随后主动中断。输入/10个CJS未变。解除该测试环境限制后prepared-suite-cli整文件26/26通过；以同一冻结候选开展r4完整检查，未据此修改产品或断言。
6. 额外SDK-partial探针错误预设“完整引用必须拒绝”，实际返回3个正确引用；第二探针又错误预设该结果必然补充父端健康预算。两次失败分别保留在typed-refusal-probe和partial-valid-proof-control，不认定产品缺陷。加入真实局部定义后partial-synchronized-health-control为1/1，能按原规则恢复预算。未构造出typed拒绝误补健康的公开反例，不宣称排除所有typed结果路径。
7. r4出现自然L3用例初始报告PARTIAL≠DEGRADED。固定2秒有限Program交错，旧main通过、候选失败，证明旧测试依赖重复排第二次prepare；新的共享首次准备仍有初始化豁免，PARTIAL报告诚实。用公开初始化终态建立运行期前提后，原DEGRADED/resource-budget-exceeded及真实L3/精确恢复全部断言保留，整文件4/4。控制脚本与报告在l3-overlap-*、l3-ordered-control；规范fixture为prepared-after-initialization.mjs，没有插sleep或改变产品策略。
8. r5为补新确认的同世代旧凭据缺陷主动中断，输入/CJS未变；r4中断后立即修测试，退出采样记录一个测试文件变化，无产品产物变化，不宣称其冻结全绿。压力扩大50/51的唯一失败是旧取消测试把等待者取消ACK等同提交完成；增加公开只读观察屏障，原completed/租约/同版本不重建断言保留，failed-build整文件21/21。原50/51保留，不计最终PASS。
9. registry-cancel-red和preparation-waiter-contract-red进一步确认旧测试把prepare订阅者取消等同项目任务取消。前者等待实际清算收据后保留原零余额/错误恢复断言；后者按用户批准的owner合同要求实际READY/3源码及完整check、禁止订阅者取消触发interrupted。普通定义/引用的真实compilerCancelled/interrupted断言原样保留，五整文件46/46。r6为完成该迁移主动中断，1142输入/10 CJS均未变，不计全量PASS。
10. cold-resolve-probe原先错误期待旧世代recipe返回新语义详情；实际已先共享准备，但按历史合同安全返回原item。仓库新增回归明确断言旧item不复活，并重新取列表验证当前详情精确；cold-resolve-final单项通过，旧探针失败保留。不是把旧item降级当作当前item详情成功。
11. r7完成整轮：2947/2948，零skip/cancel/todo，唯一失败是新增3个测试文件后清单仍固定399/215。规范清单已实际完整发现402个文件，bundle为218。更正预期并额外断言三个新文件的bundle归属，清单整文件4/4、pnpm check通过；未移除唯一归属/完整发现检查。原manifest-final的第二处旧分层计数失败亦保留。产品CJS未变，仍启动r8重新整轮，不以局部复验称完整门禁PASS。

## 3. 验证范围与当前状态

环境见E/environment.json：Mac26.6.2 x86_64、Node20.19.5、ohos-typescript4.9.5-r10。新增夹具为隔离2源码/API24 SDK；SDK-partial用缺失声明。原startup套件另生成30K源码，属于公开协议回归，不是真实Photos/Zed UI。

| 运行 | 结果 | 适用边界 |
| --- | --- | --- |
| 首轮扩大原启动/监督与新增入口 | 24/24 | 中间候选，含30K有限同步、取消、原连续/间歇故障、mutation、关闭 |
| Node20扩大：新入口/期限、SDK配置重放、Worker退役、补全生命周期 | 31/31 | 中间候选；不冒充后来只读期限修订的最终全量 |
| 收敛前新增三整文件，`final-new-suite` | **13/13，零skip/cancel/todo**，92535.7ms | 尚未补同世代旧凭据的候选；不替代后续最终检查 |
| 新增三整文件，`final-receipt-suite` | **14/14，零skip/cancel/todo**，97959.9ms | 当前产品代码；后续另增冷resolve回归，不以该14项冒称覆盖新增第15项 |
| 冷resolve新增项`cold-resolve-final` | 1/1，其他7项名称筛选skip | 先共享准备、旧recipe安全fallback、新列表详情精确；最终全量将整文件执行 |
| 准备/普通取消/生命周期/清算五整文件 | **46/46，零skip/cancel/todo** | final-readiness-ownership.log；普通业务真正合作取消与项目prepare等待者取消分开 |
| 完整`pnpm check:fast` r7 | **2947/2948，1 FAIL**，零skip/cancel/todo | 唯一清单数量断言；1142输入/10 CJS前后未变，完整失败保留 |
| 最终`pnpm check:fast` r8 | **2948/2948 PASS，零fail/skip/cancel/todo** | 2026-12-02 10:58:13–12:15:18 UTC；exit0；1142输入及10个CJS产物前后未变，含15项新增整文件 |

最终新增套件命令：

```sh
env PATH=/Users/liuhui/.nvm/versions/node/v20.19.5/bin:$PATH \
  ARKTS_COLD_PREPARATION_EVIDENCE=.bench/cold-preparation-implementation-20261202/final-new-suite \
  node --test --test-concurrency=1 \
  tests/semantic/cold-worker-preparation.test.mjs \
  tests/semantic/prepare-execution-deadline.test.mjs \
  tests/semantic/cold-worker-default-budget.test.mjs
```

若复跑应改证据目录，避免覆盖原运行。原始RED命令的名称筛选会skip其他测试，只表示该切片，不是整文件零skip。最终完整套件不使用名称筛选。

完整检查复跑脚本为`python3 -u .bench/cold-preparation-implementation-20261202/run-checkfast.py r8`，输出checkfast-r8.log、final-candidate-before-r8.json及final-progress-r8.json，结束后逐项比较输入/产物；复跑时改轮次名，不覆盖已有证据。需允许隔离测试的ps等资源采样，不能把sandbox spawn EPERM归因产品。保留既有1GiB磁盘保护；没有2/4GiB Node RSS停测线，也没有更改产品内存/V8限制。Rust产品未改。

最终独立清单核对见E/final-integrity-r8.json：1142输入无增加、删除或内容变化；10个CJS完全相同。输入集合摘要SHA256为`7873b0bbe8536e8429e397002645bd13b44c873c74a70485972719e41ee35304`，产物集合摘要为`542bec3922f4e9520667b9ee04c800b93843a0f00e1ccd32c5097e66dc78373e`（各路径→SHA256映射按键排序JSON后取SHA256；逐项原值在冻结清单）。修改的手写源码、测试及脚本均不超过500行；git diff --check通过。该记录只认证本地分支`fix/cold-worker-preparation-owner`的工作树候选，不伪装成新提交或已安装版本。

## 4. 准备等待与业务：真实默认值控制

checkfast-r7/arkts-semantic-ready-RaE9fz：最终冻结候选中，首个真实Worker由测试预加载器抛启动异常，替代Worker的真实createProgram增加31秒有限等待；**没有改任何默认执行截止**。此前final-new-suite/arkts-semantic-ready-KjFnD2的原计时保留，不覆盖。
此新用例使用40秒协议观察窗口、45秒测试总限来观察31秒服务端工作，并断言准备/业务路由及无额外退役；没有把普通业务执行截止从30秒调大。这不是Zed自身等待预算的证据。

| 观测 | 毫秒/事件 | 解释 |
| --- | --- | --- |
| initialize响应 | 127.25ms | 不等完整准备；之后启动失败独立终结 |
| 前台prepare owner结清 | 31853.11ms | 包含31秒注入、真实构建及该任务开销；不是Photos真实解析CPU |
| 业务请求内准备等待 | 31853.48ms | 与上一行重叠，不能相加 |
| 定义收集器区间 | 10.03ms | 位于准备之后，只是内部已测区间 |
| LSP服务端定义请求 | 31887.82ms | 包含等待；不能拿它当纯业务执行 |
| 客户端发出到响应 | 31889.66ms | 真实协议端到端，不是Zed客户端 |
| Worker创建/恢复 | 2个Worker、一次恢复、无watchdog unresponsive | 第一次注入启动异常仍正确恢复；后继没有错误30秒退役 |

服务端总区间减去准备等待约34.3ms还包含前后开销，未作为独立精确业务阶段测量。普通业务仍受30秒保护。虚拟时钟用例的elapsed/duration含偏移，不能混入真实性能分布。旧审计30.54秒失败和本例首次故障阶段不同，不作为严格同输入性能A/B对照。

## 5. ADR与未关闭项

[ADR0062](../adr/0062-cold-worker-preparation-admission-and-deadlines.md)记录本次决定；0031明确追加实际prepare默认值修订，0061第10/12点追加覆盖，0054说明后台准备来源。0061/0054/0062均不伪造Accepted；1800秒单项有用户明确决定。

真实Zed首次定义/补全是否先被客户端取消仍待实机；没有更新扩展、部署或重启用户会话。用户原现场是否来自旧包、真正卡住、准备超限或其他退出原因仍须现场版本/请求/退出日志对应。原main独立CI的4项membership恢复失败不能当作30秒原因；本轮Mac完整门禁未重现，不据此宣称该CI平台问题已修复。

1800秒准备超限、普通业务真正慢、posted队列超限和预算耗尽仍会按合同退役/熔断；这不是承诺所有换代消失。完整Photos、Windows/Zed UI、正式耐久、冷构建CPU热点及其他性能遗留未由本轮关闭。未增加固定性能验收硬门槛。
