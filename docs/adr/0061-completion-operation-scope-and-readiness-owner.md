# ADR0061：完整SDK补全scope与完整READY owner隔离

- 日期：2026-11-29。
- 状态：Proposed；承接用户授权的补全优化实施，不伪造Accepted审阅。
- 父：518d0c2＋0060工作树；证据 `.bench/completion-scope-routing-20261129`。
- 关联：INPUT-PROJECTION-001、COMPLETION-INPUT-001、ADR0045/0047/0059/0060。

## 证据和适用范围

前片平铺20K夹具没有Harmony build-profile，按原模型为unconfigured。
已有实际queryPlan是operationScoped=false、includeWorkspaceFiles=true；不能将它等同真实Photos分组。
不为获得快数据补造原夹具的模块身份，原回退测量与失败记录保留。

新公开child/framed-LSP控制用例使用同一已配置模块、99源、相同SDK内容，只改变项目SDK目标资格。
SDK不完整时Program3项目源，详情env:number且partial；完整SDK时Program99源、详情正确且READY。
RED来自后者未排除无关源；不是错误结果或SDK启动失败。一次夹具错误要求partial SDK输出完整标志，
已保留原失败并按0045原合同校准，不能称产品修复。

原0045明确将operation scopes限制在SDK refusal路径；本次是有边界的扩展，
不是声称以前已经覆盖全SDK。不得假设全部完整回退都属于缺陷。

## 拟实施决定

1. 复用SemanticGroups/ProjectOperationScopes与coordinator已有模块owner，不增加Worker或通用调度/缓存框架。
   在完整membership、完整项目图、原配置/源码资格都可建立时，为完整SDK建立同一纯语法metadata。
   metadata是否可用与SDK是否完整分开；未配置、弱资格或未知adapter维持原完整回退。
2. 完整SDK扩展的metadata要求模块owner。补全列表、详情和候选批次使用既有模块context；
   根context继续负责完整READY。不得只打开scope开关再在根owner反复缩根/恢复全根。
   未变化的已绑定输入不能仅因局部补全丢失完整READY；真实编辑仍撤销旧证明，不伪造ready。
3. 将metadata的owner约束作为同一SDK基线/配置域内的路由策略，不是valid缓存，也不跨重载沿用。
   完整SDK的查询文件无法归入已声明活动源码根时，planner保持原完整回退；
   SDK-partial原有保守路线与incomplete标志保持。显式配置/SDK切换清除原记录；已通知配置的
   实际重新准备必须退役旧策略、重取真实SDK-only基线；Worker替换必须重建metadata。
4. 模块投影必须保留调用者显式query/batch roots和overlay根；不能在select时只保留当前文件，
   丢失auto-import/discovery候选。原全局/模块augmentation贡献者、依赖闭包和Native包身份守卫保留。
5. SDK-only基线依旧由原SDK owner实际Program产生；metadata懒工厂在项目图资格满足后才运行。
   不从完整项目Program借用一个伪SDK-only基线。未知资格走原fallback，不增加无意义全库初始化。
6. 已取得完整SDK operation metadata的组，初始化只以原metadata证明必需的global/native影响根和
   已投递打开overlay根预热实际LS/Program/checker，不把全组所有成员当作未来查询根。
   根owner仍完成全部项目源的完整READY认证；无metadata资格保留原完整组预热。
   真正的global/native依赖可以使预热闭包增大，不设置新的文件截断阈值。
7. 独立current/final、未通知磁盘变化、配置/路径替换、单一终态、取消/世代隔离均不变。
   full READY与query-inputs仍按0059区分；不恢复0058实验或只凭watch宣布输入有效。
8. 复用原SourceResetAdmissions的已通知配置重载资格。重新准备先移除可用的旧scope记录，
   仅保留原pending draft；依旧通过canResume的options/配置/SDK输入及实际ensure才可复用facts。
   失败后不得被“已有完整SDK”短路永久跳过pending重建；普通源码编辑不退役整份metadata。
9. 完整SDK只有在存在至少两个可能的组根时才建立投影metadata。各组至多一个根时，
   任何该组文件查询都无法省略组根；保留原稳定组Program/checker预热，不执行SDK profile懒工厂。
   该判定是“有无可省略根”的必要条件，不是性能硬门限；partial旧路线不变。
   首次SDK profile的真实Program同样必须进入原withRequestModuleResolution有界作用域，
   不允许metadata创建绕过原负候选复用/最终新鲜度合同。
10. 复用原WorkerProjectPreparation的单任务、Supervisor弱身份/配置凭据和重试通道。
   成功准备过的READY与SDK-partial域均在Worker替换后重新实际准备，不仅恢复SDK拒绝分支。
   该凭据只说明准备生命周期，不是READY/缓存有效性证明；真实报告可仍partial。
   不恢复首次初始化压力豁免，不改监督器预算、截止时间、单一终态或旧世代隔离。

11. 已知项目源码读取失败不能发布“完整空补全”。区分原current-input新鲜度守卫与成功结果准入，
   按现有compiler owner拒绝结果，不把SDK资格、根READY或单个失败混成整个语言服务降级。
   失败事实绑定原Host.getProjectVersion；同版本仍拒绝，新输入版本只允许实际重新构建。
   必需文件继续失败必须再次拒绝；切换到不依赖该文件的scope、或编辑移除依赖可重新取得证明。
   版本变化本身不是valid/READY证书，原current/final核验和读取守卫继续执行。
   既有typed API的失败终态保持原合同：例如prepareRename仍返回incomplete/source-unavailable；
   结构化拒绝也必须经过原新鲜度与最终物理核验；只有不携带成功载荷的内部typed incomplete
   结果可免于“成功所需源码完整性”检查，以便既有协调器扩展依赖后重试。不能将拒绝变成异常，
   也不能因返回拒绝而省略新鲜度核验。验证Worker的引用结果必须绑定本次job局部变量。
12. READY恢复凭据同时约束配置epoch与Worker世代；配置变化后的首次业务请求可能先等待
   共享真实准备。取消单个等待者不取消共享任务，准备与业务执行沿用各自原截止时间。
   故障回归必须标明真实job方法/阶段，不能把共享准备卡住按前台define的截止时间解释。

## 备选和取舍

- 仅创建scope：current路线仍写根owner，可能使局部查询与全局证明互相污染；不采用。
- 任意workspace一律推断模块：改变未配置项目合同；不在本次范围。
- 新建一套LS/Worker管理器：已有模块context足够，增加生命周期风险；不采用。
- 完整根认证＋模块查询投影和必要预热：保留完整就绪成本，新增一次受资格约束的metadata准备，
  消除随后立刻缩根的全组预热；仍预建原稳定组Program，承接0018而非删除SDK/语义初始化。
  metadata不保留AST；初始化额外解析/内存及查询实际收益必须测量，不能先承诺常量时间/500ms。

## 历史兼容与验证

0045：扩展SDK适用范围，保留complete namespace、包身份与whole-group freshness；不把partial标为ready。
0047：只使用原缓存资格；0059：不让局部补全触发全局重新认证。
0060：纯投影复用保留，不把本ADR的scope选择伪装为前片已经完成的工作。
0018/0029：已有稳定模块context、显式预算、故障回收不变，无默认RSS门限恢复。

后继预热片的公开RED：完整SDK99源初始化实际另暖99源Program；partial控制暖0项目源，
两者查询已为3源。新的断言同时要求真正预热Program存在、完整根READY仍覆盖99源。
原0018前两个稳定模块预建仍在；修改的是已证明scope的预热根，不将省略必要初始化伪装为快。

先最小公开RED，再实现；验证scope实际进入Program的数量、精确列表/详情和无输入变化时完整READY。
继续覆盖多个批次候选、全局/augmentation、局部编辑、配置/SDK切换、未知路径fallback及恢复。
规模比较分别保留unconfigured旧夹具与configured新夹具，不更换负载后冒充旧新对照。
相关回归与完整check:fast都以最终候选为准；前片磁盘保护中止不算通过。
真实Photos/Windows/UI及正式耐久独立，未经执行不得宣称完成。

## 实施证据（不代替Accepted审阅）

`completion-full-sdk-scope.test.mjs`公开child/framed LSP 2/2通过：
完整SDK99源根READY不变，局部Program3源；必需预热1源；partial控制保持原incomplete状态。
追加同会话编辑后新类型、只读READY撤销、显式完整重建，以及声明模块之外100源完整回退，均GREEN。
57/57相关整文件回归、类型/构建通过；最终完整check:fast独立记录，不能沿用旧门禁。

相同configured夹具普通串行3轮/版本/规模：2048补全中位412→184ms、首详情185→92ms；
20004补全2446→697ms、首详情1004→521ms、重复详情3145→969ms。
20004所有6场仍超出原20s初始化等待，READY约24.9→23.8s，随后精确查询仅作诊断成功，
不将整场FAIL改记PASS。独立Program观察为预热20004→1、补全20004→3，
这些getProgram返回数量不是新建次数；未测的构建内部阶段/heap不推测。
完整根仍覆盖全部20004源，不截断依赖，也未消除全部规模相关成本。
详见[报告](../reports/2026-11-29-completion-scope-routing.md)及冻结身份与逐次原始结果。

后续生命周期审查又发现两个缺口：partial SDK修复并真正全局READY后仍沿用旧路由策略；
完整SDK的Worker替换后不恢复scope，实际Program退回99源。
前者公开RED1失败/1通过→2/2 GREEN；后者RED2/2失败→2/2 GREEN，保留所有原始日志。
模块外文件的SDK目标仍可能unqualified而诚实isIncomplete=true，不能把模块内false响应串成
“模块外冒称完整”；首轮相关错误断言已单独保留并纠正，不计为产品修复。
这些补齐属于本ADR覆盖面的配置/世代生命周期，不改0020故障恢复或0029显式预算合同。
修复后的规模净计时及完整门禁必须重新认证；前述20K数字属于生命周期补齐前的候选。

## 回滚

撤回完整SDK metadata扩展及模块路由，恢复旧全根回退；保留既有SDK-partial scopes与0060纯投影。
不删除索引、不变更SDK判定、规模/超时/内存阈值，不自动提交、合并、部署。

后继验证：必要项目源码失败守卫及Host版本归属公开3/3GREEN；受影响95/95整文件、
测试可读性/故障job绑定整理后22/22GREEN。最终source-fence20K普通三轮列表2352→672ms，
首详情987→515ms、重复3019→997ms；原初始化等待六场FAIL仍保留，不能记完整20K验收通过。
独立实际Program观察预热1源、列表3源、全局READY20004源；最终canonical独立运行中。
前一全量2922项/11失败及原因、控制校准与产品缺口RED详见报告；不更改本ADR的Proposed状态。

后继source-fence全量发现prepareRename结构化拒绝回退及大项目末尾全局引用5s越线后主动中断，
不算通过。前者调整失败返回与成功核验顺序，成员资格/源码失败整文件12/12通过；后者父版本
同条件诊断亦超时，不能据此免除候选失败或把单次差值归因。最终typed-refusal候选、完整门禁
及不重叠阶段证据见[收尾记录](../reports/2026-11-29-completion-final-validation.md)。

2026-11-30：typed-refusal完整门禁2923/2925通过，两条失败经独立复现确认：通用输入守卫
将验证Worker的source-unavailable拒绝提前变成异常；取消诊断的只读缓存回滚产生虚假overlay写入。
前者按第11条区分新鲜度与结果准入，后者补充ADR0045生产者receipt合同；不删除任何磁盘核验。
公开RED/GREEN、根因与最终候选检查状态见[后继记录](../reports/2026-11-30-completion-admission-and-rollback.md)。

最终admission-rollback：扩大72/72及完整check:fast2933/2933PASS，零skip/cancel/todo，1135输入/5产物/73资产未变。普通串行各3轮20K父列表2182ms→候选637ms、首详情890→459ms、重复2746→915ms；候选3/3原初始化等待通过，父3/3失败仍保留。合成模块/API24结果不等同Photos、Windows/UI或耐久，性能长尾仍OPEN。详见11月30日报告；仍为Proposed。

2026-12-02第10/12点后续：[ADR0062](0062-cold-worker-preparation-admission-and-deadlines.md)
补首次准备失败/待准备域的真实查询入口，统一项目owner与独立等待者，分离加入/实际发送，
保留后台恢复来源及SDK-partial局部能力。用户明确将实际prepare默认执行预算调整为1800秒，
不扩大业务30秒、posted队列或180秒恢复频率窗口。本文保持Proposed，不追认独立审阅。

2026-12-13 补充：[ADR0069](0069-module-local-recovery-and-global-binding-domain.md)
细化语法恢复下的全局名字摘要：外部模块内未完成成员不撤销独立 SDK 全局证明，显式全局增强和未知脚本仍保守处理。
