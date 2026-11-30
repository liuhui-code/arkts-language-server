# ADR0055：同步证明消费者迁移与原始事实条目快照

- 日期：2026-11-28。
- 状态：Proposed；用户授权实施，独立审阅/合并/部署未执行。
- 父main：518d0c233b7286b56d5d90786e39b8ca3625e465。
- 关联：NAV-REPEAT-001，承接0019、0037 C、0044、0045及0048；不改它们的磁盘/原始加载/最终核验合同。
- 本ADR原消费委托提案及实现演进完整封存在`.bench/project-proof-migration-20261128/not-adopted-consumption-prototype/adr0055-prototype-history.md`。

## 原因与选择

历史Program/AST、原始内容摘要、阶段内组合及最终事实比较复用真实存在，不能再当作没有实现。
审计发现同步准备没有接入全部实际消费者，且LoadedConfigurationWitness每次scan重新展开
未变原始事实Map。96个真实依赖环的公开热查询每次仍展开992次；后者是未完成的派生数据复用。

另试过显式追踪封闭scope依赖、委托最终消费：80k输入的额外顶层回调降为0，但最终计划自身
占约14.5MB，排挤原观察缓存；F Photos热成员由相邻D2146.92ms恶化至3725.89ms。
紧凑、惰性版本纠正回退，I仍2136.19ms。撤去新追踪框架、保留条目快照与入口修复的隔离J
为2077.50ms，均24/24精确。样本不足以断言小差异显著，但足以否定新框架有明确真实性能收益。

**不采用新的ScopeFactConsumption、scope-fact种类、DAG捕获/义务预算管理。** 原完整union、
原始producer和已有M3消费机制保留。回调次数不是原始IO次数；不能用248→0的私有计数标准
迫使产品承担没有实测收益的复杂度。原型、其测试和所有失败保留，未以它们宣称最终验收通过。

## 决定

1. 复用原withSynchronousInputPreparation与实际LS lease，补齐implementation、prepareRename/rename、
   prepare/incoming/outgoingCallHierarchy、codeAction列表/resolve八个入口，不新建第二套上下文。
   code action、rename结果映射分别抽出内聚模块，legacy从575降至496行。
2. 引用anchor也补迁移：同步prepareReferenceAnchor返回dispatch；常驻查询仍在原lease内核验，
   隔离verifier等原同步准备union成功后才开始。await不存活于同步phase。前后漂移分别保证
   0次/1次实际派发、拒绝旧结果并同Worker恢复。公开别名barrel核验全部7个引用。
3. 显式includeWorkspaceFiles即使已有projected scope，也登记完整成员原始证明。current是当前入口
   投影，不等同wholeScope，保留其原证明路线。初版误将current也扩大，原补全详情回归检出重复
   final扫描2而非1；修复没有改该断言。完整implementation之后新增源，旧D返回旧成功，候选拒绝并恢复。
4. LoadedConfigurationWitness只缓存**原加载事实条目**的数组视图，键为本witness事实revision。
   新加载/授权更新改变版本后重建；reset、retire清引用。每次scan仍检查全部当前物理事实、活owner、
   epoch/revision、失败及原末端围栏；未通知变化不能借缓存通过。无失败时不分配空stale数组。
   不缓存current或Stats，不跨请求借有效bool，不重新给旧事实盖当前时间戳。
5. 配置身份第一侧可以使用同阶段已完成原Native观察：原owner/epoch/revision、physical parent及
   强mode都须匹配；查询/最终阶段分别取证，凭据一次消费。后侧lstat和实际加载前后守卫不删。
   Native尚未完成的原查询顺序不移动，保持两侧raw读取；独立初始化有资格时才分享第一侧。
6. 私有新消费框架撤出后，原有group-membership、final-member及factory观察回归原样保留；
   新增事实条目、完整入口、anchor及已完成观察的正/负资格测试进入正常fast层。

## 约束与取舍

- 全面final memo、watch-only或删除终检：不采用，不能证明未通知变化、符号链接及较晚输入修改。
- 每次新建大依赖捕获框架：实测收益不足、观察缓存竞争，不采用；不是永远禁止未来Typed read-set设计。
- 版本化纯数据视图：采用，沿现有witness生命周期，无新RSS阈值或独立缓存管理器。
- documentSymbols/format/folding走语法路径；缓存准入、Native完整资格、索引发布和初始化独立终检
  有各自生命周期，不为形式统一跨await共享。它们不是本同步迁移的完成声明。
- 全成员观察、真实依赖闭包和全局排除证明仍有成本；不由此断言所有剩余遍历不可优化。

## 验证标准与当前证据

公开LSP必须精确结果、单一终态、原末端拒绝/同会话恢复；完整implementation反例不能回归。
原补全/诊断/hover/signature/highlight/inlay及新八入口/anchor都有同步交接观察。
原始声明Map热展开992→0；追加事实、未通知修改、reset/retire不能漏查或永久拒绝。
首侧借用必须有真实完成凭据，未完成仍两侧raw；inode/mode/size/mtime/ctime漂移拒绝。

I定向149/149、原SDK压力3/3通过，饱和整项13399.58ms；原20s等待、夹具和断言未改。
这些不是选定J的全量结果。J须独立类型/构建、针对性、完整pnpm check:fast及同条件规模/Photos复验。
E被主动停止的1575通过/1失败前缀不是完整通过；完整证据和当前状态见本轮报告。
真实UI/Windows/正式耐久、SDK API20/24不匹配与全量引用/重命名验收限制单列。
500ms仍为体验目标，455冷目录3s/测试Node2GiB沿既有用户豁免，其他阈值不变。不合并/部署。


2026-11-28最终验收续记：J实际规模576/576、Photos24/24精确，但完整检查801通过/1失败前缀停止；
失败为独立的ADR0054恢复后诊断让路竞态，具体时序、受控注入边界与修复见该ADR补充。
选定K保持本ADR同步证明实现不变，仅在已有诊断owner保护恢复输入的重试；扩展152/152、类型/构建通过。
不以J或I的通过数替代K完整门禁；最终状态和全部原始对照见实施报告。


测试插桩也属于迁移审计范围：K完整门禁发现3项SDK复用测试在preloader失败，原因是合法esbuild局部变量
重命名使旧计数器固定字符串不再匹配，并非产品SDK加载退化。独立真实Worker捕获异常定位后，
修订fixture只接受相同调用结构中的合法局部名、继续要求唯一真实调用点；计数文件改为同目录完整原子发布，
避免并发reader看到半份JSON。3原公开用例独立三轮9/9，原计数/正确性/期限不改。K原失败及首次2/3保留。
最终须以纳入正式fixture的L检查为准；产品四产物与K完全一致，后续不改产品/重跑性能来偷换已测身份。


2026-11-28最终核验：K完整check:fast2884/2888通过，4失败为计数器插桩/旧测试清单（0skip/cancel），
恢复压力原用例已GREEN。正式L只修这两测试文件，受影响7/7通过，产品四产物同K。
完整L未重跑，不宣称全量PASS，合并前仍须canonical检查。规模576/576、Photos24/24与152定向证据有效；
完整成员/依赖证明成本、SDK partial及UI/Windows/耐久限制保持OPEN。细节见Nov28实施报告及final-verification-L.json。
