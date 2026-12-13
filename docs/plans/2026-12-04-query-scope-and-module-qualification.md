# 实际范围准备与逐模块资格实施

## 当前收尾状态（2026-12-12）

PR125仍为草稿、尚未合并。候选06392f4的完整Mac full19已3121/3121通过，1452源码输入未变。用户提供的完整API26/26.0.1.130 SDK已在相同产物、Node20.19.5下完成Photos30K三轮普通72/72＋独立探针24/24精确跳转；四轮正常退出、单Worker、零恢复/输入变化，实际准备1个项目入口并覆盖87个项目源文件。此为新SDK环境，不恢复原API24验收身份。首次方法中位2936ms、最大12466ms，冷初始化中位130503ms；首次1秒、性能波动、UI/耐久及完整30K引用/rename仍待，原失败未豁免。详见[API26验证记录](../reports/2026-12-12-api26-sdk-photos-validation.md)及[集成报告](../reports/2026-12-05-query-scope-integration.md)。

## 历史进度（以下旧完成标记只属于对应候选）


Integration status: code556a8ae pushed, [PR125](https://github.com/liuhui-code/arkts-language-server/pull/125) DRAFT, NOT merged. Original6 non-Linux failures fixed31/31 and expanded native-proof boundaries61/61; final Mac full13 interrupted by original1GiB disk guard at773MB after821 PASS records (no assertion failures, no complete result). Windows CI install/reinstall/LSP smoke SUCCESS; remaining Linux job cancelled under user waiver. Current-candidate Photos not started. See [integration report](../reports/2026-12-05-query-scope-integration.md).

Latest integration continuation: original six failures reproduced25/31 then fixed31/31 with unchanged assertions; additional strong/weak/native-proof boundaries61/61 and typecheck PASS. Final complete check and updated-identity Photos are PENDING; old full-final12 remains3096/3105 FAIL. See [integration report](../reports/2026-12-05-query-scope-integration.md).

2026-12-05 最新验收：完整 full-final12 check:fast 已结束，3105 项中 3096 PASS / 9 FAIL，零 skip/cancel/todo，1444 输入未变；不是全绿。随后仅修测试观测迁移，六文件完整复验90项88 PASS / 2 FAIL，原三项探针失败已恢复；另六项计数失败仍未关闭，原断言未放宽。产品三产物未变；未在测试修正后再跑全量。Photos三轮普通72/72＋独立插桩24/24精确答案、每轮一个Worker，无恢复/超时；首次1633ms、重复365ms、编辑后首次1458ms（中位数），首次1秒目标仍未满足。协议验证，不是Zed UI。


Final12 latest identity: Photos ordinary72/72 + probe24/24 exact definitions, unchanged project inputs and normal closes, one Worker each. Median first1633ms / repeat365ms / edited-first1458ms; first<1s remains open. Full-final12 complete check:fast RUNNING since05:20:33Z; no failure waiver or final GREEN. Prior full-final11 is an interrupted historical run, not completion.


2026-12-05 final12 status: full-final11 was stopped BEFORE edits for a confirmed public complete-to-partial regression (operator-stop evidence retained; not a complete gate). Fixed the premature role observation; full related files 61/61 PASS. Latest Worker725ff8d0 is frozen for new Photos and full-final12; old bb94 Photos remain historical. See latest-final12-validation-status.json. No further deletion or Git/deployment action.


2026-12-05 latest: closed-boundaries full files 37/37 PASS; navigation role/delta 28/28 PASS. Frozen Photos 3 ordinary runs 72/72 + independent probe 24/24 exact definitions, normal closes and no Worker replacement. First-method median 1848ms, repeated425ms, edited-first1506ms; first<1s not met. Source/SDK unchanged. Complete full-final11 check:fast is running; old failures are retained, no waiver. Protocol only; no UI/Windows/endurance/full30K-reference acceptance. See implementation report and latest-validation-status.json.


2026-12-05 12:27 CST：授权两处 index 清理完成，保留非 index 34906 文件；full-final10 完整门禁 3103/3079 PASS/24 FAIL，非最终通过。补全资格 22/22 与深层关闭 delta 5/5 已修复；alias 单调范围交接回归执行中，其他失败及最终 Photos 仍待。详见实施报告最新节。

- 用户已授权实现；基线bb795db，分支fix/query-scope-and-module-qualification。
- 保留前序报告、CONTEXT及其他未提交工作；不部署日常Zed、不推送/发布。
- 方法：真实公开stdio RED→最小实现→GREEN，逐片扩展，不以根READY/Program存在替代目标覆盖。
- 原磁盘保护保留；空间不够时保留失败证据，不擅自删除历史缓存。

## 顺序及完成标准

- [x] 公开SDK-only＋graph-gap RED，冻结命令、父版本、实际构建归属。
- [x] 实际original范围准备与目标覆盖：原owner共享、独立等待取消、输入/配置/世代围栏；业务保持原预算。
- [x] 有效空结果/确需扩大范围、恢复诊断和冷高亮边界回归。
- [x] 图保留有效/失败候选及未决边；逐模块资格，父/Worker同一规则。
- [x] A独立/B配置或依赖坏/C→B及global/SDK影响、配置创建/修复的公开回归。
- [x] 完整引用/rename覆盖与安全拒绝；缓存/witness消费者等价迁移。
- [ ] 取消、共享、换代、真挂死和清算扩大回归；适用完整pnpm check:fast。
- [x] 同Photos30K输入三轮普通及独立探针已复测；时延/范围/构建/身份有原始记录，UI未做，首次1秒目标未满足。

## 不变量

prepare真实执行默认1800秒，普通业务30秒、恢复窗口和3次预算不变；不使用getProgram进行被动覆盖检查。
组准备只能授组资格，original范围准备另有明确身份；无目标/输入失效/无组/未准备/有效空结果不混合。
无关模块不按全图complete撤组，但未知全局输入、配置身份和完整搜索证明不得过滤。
不引入第二套Worker状态机、默认内存门槛或假READY。正文/普通热编辑继续原增量路径。

## 当前状态

2026-12-05 10:42 CST：full-final9发现3条失败后在改源码前停止（898 PASS记录，非完整门禁）。独立复现归为target元数据丢失误判、准备通知早于pending终态丢唤醒两类；分别64/64与4/4 GREEN，原压力场景扩大复验43/43零skip/cancel通过，full-final10完整check:fast运行中。需新完整门禁及修复后身份Photos，不复用旧冻结候选。

2026-12-05 10:21 CST：用户追加授权的density/topology两个历史index已精确删除，非index共34906份文件元数据未变、当前Photos缓存未动；可用空间4.16GiB。1443输入/三产物与此前70/70候选一致，full-final9完整check:fast运行中，后续Photos仍待。原1GiB线、失败证据及未验边界保留。

2026-12-05 08:36 CST：69/69之后追加全target无效与自动诊断公开RED。完整查询共享非法target检查已精确GREEN；诊断被动准入与READY认证分离已精确GREEN，坏target配置诊断/修复已在扩大70/70通过；完整full-final8在392条通过、零失败记录时触发原1GiB磁盘保护中断；不是完整通过。当前完整门禁及最终身份Photos未完成，以下轮次均保留为历史证据。见实施报告最新状态。

2026-12-05最新：候选B追加无配置current/trim公开RED→69/69 GREEN，Worker d8a4c345。full-final6真实ENOSPC中断，修正测试保护驱动后；full-final7因确认新RED在改源码前主动停止，两者均不算完整通过。候选A Photos两普通轮48/48＋独立探针24/24；第三普通轮保护中断，不剔除。B的完整check:fast/Photos尚未完成。18:32Z前置实测867176448字节，低于原1GiB，未启动全坏target边界验证；等待空间恢复，未进一步删除。见报告最前“当前最终源码状态”，后续旧轮次不覆盖此状态。

2026-12-05：继续保留所有历史失败。扩大轮`background-handoff-green`116/116（零skip/cancel、1442输入未变），补齐显式分批trim、prepared workspace实际资格、原请求在typed交接前的围栏、准备与后台诊断竞争、真实构建计费。最终`full-final6`正在执行完整`pnpm check:fast`，完成后对冻结`candidate-dec05-dist`运行Photos；当前不宣称最终验收通过。磁盘1GiB线保持，唯一手动删除仍为用户指定scale-index。

2026-12-04后续：指定历史scale-index经只读占用核对后授权删除，空间恢复。已复验ENOENT及最后增补36/36；完整调用关系与扩大回归122/122。全量先发现partial当前文档范围/null版本/opaque workspace id边界，已按公开RED修复；失败轮次保留，未计为完成。

Photos发现本轮新增global误纳模块根构建脚本并扩大Program入口的回归；已按sourceRoots/物理归属修复，不按文件名屏蔽，37/37回归通过。修复后两轮普通Photos24/24、独立诊断24/24，单Worker、输入未变；完全串行普通首次方法1746ms、重复388ms，编辑后首次1462ms，性能仍未达1秒。`full-final3`因实际失败及采样权限问题已中止，最终门禁待新候选重新执行，不提前声称通过。见[实施报告](../reports/2026-12-04-query-scope-and-module-qualification-implementation.md)。


2026-12-05 pre-merge continuation: user-authorized final27/index and final32/index cleanup alone recovered3.41GiB;60891 parent evidence files unchanged, Photos36 preserved. Full14 exposed11 localMac assertion failures and was stopped with1927 completed PASS records, not a complete suite result. Broad-original selection is narrowed to disk-only navigation; strict open-group preparation and pending recertification intent across cold handoff restore local scope and freshness. Existing assertions stay unchanged; expanded full-file regressions and a fresh full gate remain required. PR125 stays draft. See dec05 integration report for failed attempts and final status.


2026-12-05 11:49Z: full15 ended on original1GiB disk protection at972169216bytes,1963PASSrecords/1actualinitializationfailure,1448inputsunchanged; Photos not started. Original group Host contract RED1versus6 repaired without changing assertion; deferring only empty-group SDK-export Program warmup retains6Hosts and native SDK-candidatebound4. Eight full public files37/37,zero skip/cancel,checkPASS. Worker1197e237 latest; final full16/currentPhotos still pending. No further data deleted; PR125 draft, not merged. See integration report.


2026-12-05T12:53Z FINAL checkpoint (not merged):40075a4 pushed,37/37 focused SDK/initialization/typecheck andWindows install smoke passed; all-group6Host assertion passes withinfull16. Full16 has2362completedPASSrecords/2actualMacroot-catalogauthorityfailures, then original1GiBguard963878912B stopped it;1448inputsunchanged, no suite total. Photoscontrollerblockedzero runs. Source proof-binding fix explored ONLY inisolatedcopy: originalRED6/8,genericalone6/8,combinedbinding8/8; binding-onlyablationnotrun(preflight298696704B). Rootcodeunchanged40075; needminimalrepair/broaderregressions/newfullgate/currentPhotos beforemerge. Two authorizedfinal27/index+32/index removalsonly; noextra cleanup. PR125draft. See integration report finalsection andintegration-final16-blocked-summary.json.


**2026-12-12 resumed PR125 verification (OPEN)**: disk about50GiB; the exact two authorized historical index deletions were already complete and were not repeated. Minimal original-catalog binding-only ablation8/8 PASS; generic finalization excluded. Root binding applied, expanded public correctness/count checks and fresh complete Mac/Photos acceptance pending. Main stillbb795db, PRdraft; onlyLinuxwaiver remains. No deployment/extra cleanup. See integration report.


**2026-12-12 final minimal proof correction:** `catalog-observed-root-boundaries` completed108/108 PASS across20 whole public LSP files, zero fail/skip/cancel/todo,1448 inputs unchanged, original1GiB reserve respected. This covers original catalog mutation windows, strict-disk outside-symlink recovery, cancellation/eviction, closed input delivery, background handoff, partial qualification, resident proof and unchanged relative/SDK candidate bounds. Worker58ec2642857dd3db7c3fefee86656d27b458ba308f788e4ae4e60130cd44699c. The additional generic finalization and synthetic fallback proof are excluded; root product diff is only five lines. This is targeted validation, not a complete Mac gate, Photos or real Zed UI acceptance. Fresh full17 and matching Photos remain required before merge.


**2026-12-12 full17 follow-up (OPEN)**: complete Mac3101/3107,6 failure records/four classes, no waiver. Public original catalog binding108/108; narrowing committed certification to unchanged trusted input preserves known-change refresh intent72/72. Actual output source identity/final proof19/19, removal-of-final-binding ablation17/19RED; SDK/overlay/parent controls24/24, ArkUI/resource owner correction28/28. Rejected receipt-only experiment195/201 retained. Expanded regression and fresh full gate pending. Fixed Photos SDK path no longer exists; no substitute/Photos/UI acceptance claimed. PR125 draft, Linux-only waiver; no additional cache deletion or deployment. See integration report.


**2026-12-12 final19 / Photos actual outcome:**06392f4 complete Mac3121/3121 GREEN,1452 unchanged inputs; matching Windows install smoke GREEN, Linux-only waiver. Photos ordinary immediate first-method query fails unchanged30s client deadline after77.3s SDK-partial preparation; driver shutdown precedes group-unavailable. Independent diagnostic selects21934 group roots, cold createProgram does not return before Worker-unavailable at~79s; RSS~4GiB is not proof of OOM without exit cause. SDK1670/Photos30060 unchanged. PR125 stays draft/unmerged; bounded root-selection diagnosis underway. See integration report final section for exact timestamps/hashes and unmeasured cause.


**PR125 2026-12-12 final19 / Photos blocker (OPEN):** exact06392f4 complete Mac3121/3121 PASS,1452 unchanged inputs, matching Windows install smoke SUCCESS; Linux alone waived. Photos ordinary first-query client30s FAIL, independent cold Program/Worker-unavailable failure preserved. Bounded probes: actual owner/projection active,2 explicit roots, dependency-global influence selects21934; incomplete ImageGridItemComponent globals disables SDK-global independence. Previously successful frozen725ff8d selects the identical21934 under the same archived SDK. Selected1670 declaration hashes are equal, but original SDK loader tsconfig/global declarations are absent; archive cannot replace the original installed SDK for same-condition acceptance. Complete SDK restore/location required; no stubs, proof removal, thresholds or non-Linux waiver. IDX-V1-INIT-001 unknown-global scalability remains OPEN. PRdraft/mainbb795db, not merged/deployed. [Full evidence](../reports/2026-12-05-query-scope-integration.md).


**2026-12-12 SDK recovery audit (OPEN):** official fixed-revision API24/.125 ETS+JS SDK objects downloaded and LFS-SHA256 verified, but have290+249 actual declaration differences from the retained original set, not line endings. Do not substitute a different distribution or mix files to obtain Photos GREEN. Same compiler/real ImageGrid source control: actual same-version loader options0 parse diagnostics vs component-only fallback9; this is a compiler-only diagnosis, not 30K/publicLSP acceptance. Original SDK/full loader config/runtime path requested; WindowsSSH times out. Matching docs-headf3b865e Windows install smoke succeeds; Linux alone waived. Source remains06392f4/fullMac3121/3121, no product edits or deployment, PRdraft. [Recovery evidence](../reports/2026-12-05-query-scope-integration.md).
