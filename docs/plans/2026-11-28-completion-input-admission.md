# 补全认证职责迁移执行计划

父518d0c2＋已有M3.1工作树；产品基线四hash和1121输入见原proof-cost报告。
用户在三轮反审后授权实现；本任务不合并/发布/部署，不覆盖其他修改。
决策：[ADR0059](../adr/0059-completion-input-admission-and-global-readiness.md)。

1. 真实子进程LSP：编辑后精确列表/详情与全局诊断成本RED。
2. 原owner内分离completion输入准入，保持原scope与所有必要final义务，目标GREEN。
3. 每次仅增加一个实际漂移/生命周期回归，定位缺口并最小修复；保留旧请求拒绝与下次恢复。
4. 原partial/namespace/取消/READY/常驻跨能力回归；类型检查、构建与完整fast。
5. 与冻结M3.1相邻串行普通对照、分段诊断分开；报告性能/剩余全成员成本及平台边界。

当前证据根 `.bench/completion-admission-20261128`。setup-failure为fixture变量名错误，非产品RED。
修正后的red.log为公开补全精确但globalCertifications=1、预期0；1954ms用例失败。
源实现未运行前无GREEN结论。相关源码变更与原工作树分开记载，旧完整失败保留。
测试运行使用Node20.19.5；隔离临时project/cache；磁盘至少1GiB保护，未启RSS测试停线。

## 首轮收据与磁盘阻塞（空间已恢复，保留历史）

- 全局认证成本RED1≠0→GREEN；详情重复观察RED1≠0→GREEN；引用共享字节消费者RED64源码打开≠0→GREEN。
- 最终8/8公开回归、类型及构建通过；第一焦点108/109层计数失败后受影响9/9通过，原失败保留。
- 20K两轮旧新版各3会话全部保留原初始化20s失败；第二轮还含旧版无后续查询、新版60s取消缺测。
  列表有改善、详情无稳定改善；普通/插桩均非最终字节借用修复后的性能认证。
- 最终1124输入/5产物冻结；完整check:fast运行26:04，在08:12:35Z触发原1GiB磁盘保护，exit -15。
  期间owner compiler observation报告ENOENT，根因未确定，恢复空间后须捕获子进程结果单独定位。
- 当前约305MiB空闲；系统swap总量同期增加1GiB。停止测试负载，已确认测试进程组退出。
  最终2048控制未启动，不记通过；没有删除用户真实缓存/旧证据，也没有调整磁盘保护。
- [实施报告](../reports/2026-11-28-completion-input-admission-implementation.md)给出证据、版本和恢复顺序。

## 授权清理后的续跑

用户明确授权后仅清理`scale-acceptance-28/scale-index`，释放约4.78GiB；64缓存根排他锁、
lsof及路径检查记录在`authorized-cleanup-result.json`等文件。其余证据/项目/缓存保留。
原失败首例诊断1/1、原整文件加补全/清单24/24通过，ENOENT未再现但根因未证实。
最终产物2048源旧新各3串行会话6/6通过，含完整引用结果；列表改善、详情基本不变，
首次完整引用1166→1316ms中位数的反向变化必须继续定位，不将其改标签或遗漏。
原final-2048未启动/20K失败/完整受保护失败保留，不能被新小规模结果替换。
新的完整check:fast于08:38:51Z启动，`recovered-full-check-fast.json/log`是独立收据。
完成后用有界阶段探针拆解首引用反向变化；普通与插桩数据分开，测试负载保持串行。

## 跨能力续修（原始记录均保留）

08:38:51Z完整门禁为串行验证反向变化于08:55:48Z主动SIGTERM，exit -15，不是全量PASS。
测试server残留于专属组32170，08:56:37Z仅终止该组；首个cross-old探针有短暂重叠，计时不采纳。
新串行cross-old-clean/cross-new均正确，确认根刷新把“全局报告未认证”误作“Program未准备”：
旧引用global-certification0，新1/111.42ms，Worker区间差约146ms。准备代次改由真实观察proof提供，
不替代实际准入；公开RED1≠0后整组8/8 GREEN。

继续迁移缓存消费者时，最初res未解析却要求命中缓存的断言不符合原合同，保留其失败为驱动问题，
并保留res不缓存负例、增加result语义有效对照。进一步实际trace证明完整SDK的旧生产者只服务legacy
READY、不生成partial域查询证明。新鲜Program命名空间provenance与逐job证明用途须一起迁移，
不能只放宽父端degraded判断。worker wire、用途codec均先RED，旧final围栏单元刻画10/10保持。
显式用途走原SDK/完整性/诊断/加载事实/final，READY查询不增加资格诊断；用途不存入长期Host配置。
当前input-only内部目的命名为query-inputs，限补全/详情；原Root引用认证保留，indexed查询证明按逐job用途生产。

39/39焦点通过后补缓存命中漂移拒绝/下一操作恢复、READY原路径和下一job用途不继承，
11/11公开用例通过；8个相关完整文件最终72/72通过，零skip/cancel/todo。
最终产物/普通规模对照、有界阶段复验与完整check:fast仍须按最终身份独立完成。

## 最终路由边界修正

新增legacy及residentFastPath边界整组先11/13 RED，父端修正后12/13；Root内部第二个resident
入口也须避开不合格缓存receipt快捷返回。query-cache用途限实际programInputs namespace，
legacy/forceLegacy保留原路径，SDK partial旧政策不变。09:49Z门禁为此主动停止，非PASS。
`query-cache-route-final-focus`最终74/74通过，零skip/cancel/todo；`query-route-typecheck`通过。
新冻结身份`candidate-final-route.json`：1124输入/5产物，和前候选差异见`final-route-delta.json`。
最终两档对照使用新标签`final-route-*`，不覆盖先前结果；之后独立运行完整检查。

最终路由两档12/12会话通过；完整轮次在namespace恢复旧断言发现实际失败后于10:57:44Z主动停止，
不是PASS。已有ADR0036允许后继稳定源码读取恢复，旧断言仍要求健康目录恢复后持续拒绝。
先独立复现原RED、补静默SDK仍拒绝/显式配置恢复负例，再迁移健康精确结果断言；
三个整文件47/47，零skip/cancel/todo。仅1测试文件变化，全部产品源码/5产物未变，规模结果可按产物复用。
新冻结candidate-final-contract.json；final-contract-check-fast从头完整重跑，等待独立终态。

11:38Z该完整轮次又观察5项catalog-window失败，继续跑到底以收集剩余迁移遗漏，冻结产品不改。
4项root注入仍等补全已移除的prepareRoot，未实际执行；须将原root阶段保护迁移到仍走该路径的公开消费者。
1项pre-after/source在实际枚举观察后改写源却返回新答案，检查原早期catalog证明未传入最终消费者的缺口；
不能一概作为过期测试处理。候选修复是完整reconciliation后持有原成员current/final证明，保留partial语义，
沿既有WORKSPACE_MEMBERSHIP_PROOF与final union传递。实际最小复现和阶段计数GREEN之前不宣布修复。

12:04Z另观察semantic-queue-trace旧预期失败：每次补全trace仍被要求queryScopeSemanticState=ready，
与本次已授权的报告职责分离相冲突。精确完整载荷/最新版本诊断已经通过，后续须明确记录并校验
实际输入准入用途，保留2条收据、全部队列边界、trace开关前后完整payload/diagnostics相等及LS生命周期断言。
不能伪造READY来满足旧trace预期。完整轮次继续，产品仍冻结。

完整终态2911/2905PASS/6FAIL、零skip/cancel/todo，12:20:12Z exit1；1124/5哈希不变。
原catalog整8项独立3/8；root公开动作迁移hover后7/8，保留全部真实注入断言。
原完整reconciliation证明交给既有成员current/final，且核对精确root/revision后8/8，下一请求同Worker恢复。
trace明确用途先RED，记录实际readinessPurpose:mode后2/2；完整载荷、诊断、队列/生命周期断言不变。
类型检查通过；catalog-final-focus覆盖23个完整相关文件，等待收据；最终候选及普通对照/完整门禁须新身份。


## 同步归一化及观察器复核

catalog-final-focus204/205，唯一20K引用5s等待失败；原失败不放宽。
同步namespace仅归一化一次、前后仍各实际准入，公开RED3≠1→13/13 GREEN。
namespace-normalization-final-focus仍204/205，唯一原20K初始化20s等待失败。
normalization-final-typecheck通过。测试观察器40317条记录原40317同步写/3981ms，
64KiB批量后103次/71ms，有序逻辑记录规范化哈希一致；这不是产品收益。
真实READY/退化及后继编辑可见性2项先RED后GREEN；强杀尾批完整性未证明。
buffered诊断原5s失败，5268ms迟到精确结果保留。当前25个完整相关文件
observer-final-focus串行运行中；不据此宣称首次完整引用长尾或最终全量门禁已通过。


`observer-final-focus`于13:32:04–13:36:51Z完整结束：25文件228项、227PASS/1FAIL，
零skip/cancel/todo；唯一失败为20K初次全局引用原5s等待，初始化及之前补全/详情断言通过。
未延长或删除等待，未用迟到诊断替代失败。`candidate-observer-final.json`冻结1125输入/5产物，
包含新观察器写计数fixture；普通旧/新2048与20004对照沿同一批量观察器串行重测，
该观察方法与历史单条同步写测量不同，不能将历史与当前跨轮差全部归因产品。

Frozen observer-final candidate ordinary comparisons complete:2048/20004 each old/new3 sessions,12/12PASS.
20K lists medians2658→2084/2829→2161/2631→1978ms; details remain~996ms; first full references4497→4461ms.
Both variants use identical buffered observer; earlier cross-method initialization differences are not product gains.
Trace1 focused228/227PASS/1 original5s failure remains. Final complete observer-final-check-fast started13:42Z;
no final-PASS claim while running;1125 inputs/5 artifacts unchanged after canonical rebuild.


## 最终候选收据

observer-final-check-fast完整13:42:36–15:06:48Z（84:12），exit0，2913/2913、零skip/cancel/todo。
1125输入/5产物终态哈希未变，专属组58100及末次测试PID只读核验无残留；授权目标仍不存在。
两档普通对照12/12通过；trace1扩大回归228/227的20K5s失败保留，不声称长尾波动解决。
实现及当前fast门禁完成；详情/全局范围成本、真实UI/Windows/Photos及正式耐久保持OPEN。
磁盘保护1GiB未改且未触发；末尾约1.13GiB。不再额外删除或运行重负载，无提交/合并/部署。
