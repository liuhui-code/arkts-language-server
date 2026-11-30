# ADR0058：用后置的原成员观察结清源码最终窗口

- 日期：2026-11-28。
- 状态：Proposed，隔离实验已评估，本轮不纳入候选；无独立审阅/Accepted/合并记录。
- 关联：NAV-REPEAT-001、ADR0037、0044、0045、0048、0055–0057。
- 基线：冻结M3，父518d0c2及1121输入清单；主工作树完整检查独立运行，实验不修改其输入。

## 为什么继续

M1/M3协议1152/1152、Photos24/24正确，但Photos热成员约3210→3219ms，无稳定整体收益。
新公开framed-LSP成本RED：96个真实importer的最终source观察192次，之后原必经成员观察另96次。
初始化原Native观察已完成时source只读96次；交互原顺序相反，不能借尚未完成的观察。
独立时序观察证明每个目标目录对应一个已登记、尚未完成的membership原owner；不是缺失query复用。
证据 `.bench/proof-cost-followup-20261128/M4-late-source-red.log`、`future-metadata-handoff-probe.log`。

## 拟采用的最小协议

不改变原最终观察顺序。对已经有原始正源码plan、受原完整目录证明覆盖的文件：

1. source先独立raw lstat并严格匹配原plan的全部字段、类型和物理父目录。
2. 仅当该目录的原membership生产者在本final union中已登记、版本相同、尚未开始观察时，
   登记一个有界的待结清条件：原owner/epoch/revision、file、physicalParent、精确token和mode。
   source校验只是有条件成立，不能授权公开响应。未注册成功继续原双raw路径。
3. 原membership后续仍按原顺序、原代码独立raw检查所有叶子、目录和scope。只在这个原生产者
   正在观察、且真实叶子相符时记录条件已观察；仅生产者成功结束才可结清。
4. 最终union同时要求所有原membership消费者义务及上述条件结清，再核验原目录窗口后返回。
   只有“生产者完成”的bool、缓存身份、缺失叶子回调、部分失败、取消、错误版本不能结清。

因此原先source两次相邻raw + 后置成员一次raw的三次观察，变为source一次raw + 后置成员一次raw。
这两次之间没有加载新字节；原实际字节加载的before/read/after guard完整保留。
后置真实观察仍是独立第二侧，且比原source第二侧更晚。并非单次metadata就发布，也不复用query观察。

## 所有权、状态和回收

- 只在原withRequestInputValidation最终阶段存在的局部证明窗口，不新增Worker/请求生命周期管理器。
- 旧目录提供者不自动获得能力。只有显式升级的原生产者签发局部不透明producer，并以原file/token/parent
  数据确认资格；不从同名字段、membership标签或旧适配器的成功bool推断支持。旧对象/回调receiver保持。
- 原生产者状态：WAITING→OBSERVING→COMMITTED或FAILED。已开始/完成、未知生产者不能接收新条件，避免环。
- 条件：REGISTERED→OBSERVED→SETTLED；观察值必须全部相符，不能用另一个owner/版本/文件替换。
- 相同条件可共享同一后置叶子；不同期望不合并。每个原source owner仍执行其自身epoch/取消/事实集检查。
- 使用原32MiB元数据计费；容量不足立即走原路径，不能把可选缓存满转成用户错误。
  后置真实叶子直接更新已预留条件，不依赖可被驱逐的pending metadata收据。
- 不保留Stats/文本/AST/Program/Promise/任务/句柄；全部条件随原finally清空，取消与Worker退出不能外泄到下一请求。
- 真实匹配叶子到达即释放该条件条目/退还元数据计费，但保留生产者必须成功commit的义务；
  “条目已空”不能代替commit。叶子错误/缺失、生产者后置目录或scope失败仍拒绝发布。

## 与历史决定及备选方案

- 保留0037租约内独立final union、0044实际加载来源、0045完整成员/资格和0048元数据信任边界。
- 精确细化0055“缺少已完成生产者时双raw fallback”：新增的后置条件必须在发布前实际结清。
  不恢复0055已否定的通用ScopeFactConsumption框架；不重排Native到前面、不缓存final validity。
- 0057 SDK capsule raw资格、源码重建准入、未知/SDK/符号链接路径不迁移。仅受完整原目录证明覆盖的正源码。
- 否决直接删第二次stat、先标valid稍后后台核验、全局epoch/watch替代原始事实、提高预算/超时来换绿。
- 否决只看生产者COMMITTED：可能没有该文件的强叶子观察或版本已变。
- Native扫描量保持，总代价仍O(必要成员/依赖)；预计减少的是重复source raw观察，不承诺500ms或规模无关。

## 实施前后验证

- 公开正常成本RED192≠96；GREEN要求source raw96、原后置Native raw96与精确结果，而非只检查内部标志。
- legacy/未知producer、容量拒绝、producer已开始/已完成均保留原raw fallback及正确结果。
- 真实编辑/同路径替换/父目录替换发生在source raw之后，后置Native必须拒绝旧请求；同会话可恢复。
- 跳过真实叶子确认但返回生产者成功、版本/parent/token/mode不符、取消/失败必须拒绝，下一请求不受残留条件影响。
- 原已完成Native first-side handoff、SDK/config/链接/未通知变化、最终新鲜度、请求单终态与恢复回归不放宽。
- 普通计时和插桩分离，实际收益不足则不提升为合入候选；隔离实验后才选择最终产品并重跑完整门禁。
- 保留M3全套原始证据；不合并/部署。不伪造性能完成、独立审阅或UI验收。

## 风险及适用边界

必须核验所有暂定source结论确实由同一final union封闭，不能由嵌套调用提前对外使用。
生产者进度跟踪不可因可选预算溢出丢失；条件预留失败只能fallback，不能悬挂。
现有正则文件类型和ctime/ino元数据合同保持，不增加对特权时间戳伪造或跨文件原子FS快照的承诺。
Windows保持文件名大小写与原路径规则；原Native/fs占用及SDKpartial不由本项解决。真实Windows/UI另验。

## 隔离实验续记

首组17/17通过，真实后置Native叶子仍96次，source自身192→96；其后36/36安全回归包含
真实取消、缺失确认拒绝/下一请求恢复、真实编辑/替换、legacy/版本/预算fallback。
新增加的旧适配器回归先发现receiver/prototype两项RED，修正为旧API原对象透传及显式升级能力，复验中。
实验仍位于 `/private/tmp/arkts-final-source-handoff-20261128`，主工作树未纳入这些产品改动。
尚无M4普通时延/Photos收益或最终完整验收结论，不能拿M3的完整检查进度认证M4。

续记：显式不透明能力、原token/parent资格、旧适配器修正后38/38；条件释放先RED后安全39/39，
状态交错进一步36/36（不同统计集，不能相加成去重通过数）。扩展135/136唯一失败为隔离副本缺Rust清单，
未启动SDK场景；补只读路径后原SDK相对探测/创建拒绝/配置恢复用例1/1，两种复用模式均验证。
以上仍为隔离功能/机制验证，不是M4性能、UI或正式全量认证。

## 本轮选择：不纳入当前候选

普通24会话1152/1152精确；30K共享member热中位1841.39→1791.16ms，约2.7%，
独立第三轮739.27→769.58ms未改善。真实只读Photos相邻两版24/24精确，
热member2086.21→2024.73ms，约2.9%；首次3951.29→4083.76ms未改善。
初始化单轮88771.58→78563.02ms，尚不能区分稳定收益与运行波动，不据此推广初始化已优化。
Node RSS采样峰值30K共享633.48→722.59MiB；不是泄漏结论，但新状态成本不能忽略。
20,004源引用仍约5708→5673ms，原5s等待均失败；未修好完整引用路线。

功能/机制成立不等于这套后置条件值得承担额外生命周期、预算竞争和平台验证成本。
本轮不将M4产品/测试迁入主工作树，不以小幅中位改善宣称完成；原实验/RED/GREEN/普通失败全部保留。
这是实施候选选择，不伪造独立Rejected/Accepted评审历史。以后有更强证据再评估。
源差异与冻结清单在 `.bench/proof-cost-followup-20261128/M4-prototype-archive/`、
`frozen-prototype-M4.json`，基底M3完整输入在 `candidate-M3-source-archive/`；可重建实验。
