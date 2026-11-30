# ADR0053：参数与模块私有变量跳转的源输入资格

- 日期：2026-11-27。
- 状态：Proposed，用户授权实施；线性候选D关键73/73、串行576/576及独立计数48/48通过，最终完整检查进行中，独立评审未完成。
- 关联：NAV-REPEAT-001；承接 ADR0051/0052，不改变引用覆盖资格。
- 父提交：`518d0c233b7286b56d5d90786e39b8ca3625e465`。
- [实施计划](../plans/2026-11-27-repeat-navigation-proof-domain.md)、
  [历史审计](../reports/2026-11-27-repeat-navigation-adr-audit.md)。

## 问题与反例

现有单源 definition 只准入函数体直接 let/const 的限定值位置。参数和 TAG 仍在完整项目路线，
独立公开 RED 各 4 次定义结果精确，却访问无关源码叶子 768 次。
Program/AST 已复用，继续只优化解析并不解决这一输入域缺口。

固定 ohos-typescript4.9.5-r10 的完整/单源实际对照发现：

- 命名导出类的 private 方法可与另一个文件的模块增强合并，完整定义 2 个而单源只有 1 个。
- 默认导出类可经另一 barrel 的命名重导出被增强，同样 2 对 1；仅检查当前文件 default/private 不够。
- 导出 const 的值/类型符号也可被外部 interface 增强，定义 2 对 1。
- 上述对照中未导出的模块变量与参数值定义相等，但不把有限样本本身当成全部语言资格。

原始脚本及结果：`.bench/repeat-navigation-domain-20261127/compiler-boundary-probe.{cjs,json}`。
普通类成员、导出变量、导入与类型查询继续完整路径；不以同文件目标或 private 修饰符冒充封闭输入。

## 决策

复用既有 SourceReferenceOwner、官方 owned/recoverable LS 工厂和单个当前源 Program。
在现有 definition 值语法资格之后，用实际 checker 查询符号及 compiler 定义，另外允许：

1. **参数**：唯一声明、同一原始 SourceFile、简单 identifier，无参数属性修饰符，
   声明所属实际函数有实现体；定义严格只有一个，并精确等于该参数声明名范围。
2. **模块私有 let/const**：唯一简单声明、直接位于实际 external module 的 SourceFile，
   无导出等声明修饰符；checker 的模块 exports（包括本地别名解引用）没有发布该 symbol。
   出现 export default/export= 表达式保守回原路径，不通过文本位置或“未写 export const”授予资格。

值语法继续拒绝直接/包装 callee、new、tag、属性名、shorthand、type 与未知形态；
参数名声明位置单独允许。解构参数、全局脚本、导出绑定与不满足唯一声明者回原完整路线。
源 owner 原有整文件错误恢复/ambient/namespace/decorator/struct/eval 等拒绝规则不放宽。
名称提示使用独立的 `source-local-navigation-hint.ts`，覆盖普通 let/const、参数前缀及箭头参数，
支持Unicode标识符和词尾光标；不复用仅匹配let/const的引用提示，也不再引入第二个语法解析器。
箭头候选按整名称逐个扫描后检查后缀，不使用无起始边界的“贪婪identifier+箭头”全局正则；
后者在长字符串中会逐字符重新尝试，形成平方级成本。各扫描循环调用既有取消checkpoint，
提示本身也须满足有界活性，不能使Worker在进入编译器前卡住。
提示位于源authority/路径读取之前，只避免明显不适用的冷探测；不是scope/新鲜度证明。
注释、转义等无法廉价识别的形式允许走完整路线，false positive仍须经过真实checker资格。
原完整路线配置观察两次、健康Program取消后保留等断言继续保护不必要探测的回归。
definition 观察 profile 升为 `source-lexical-navigation-v2`；references profile/proof/cache 不变。

目标原始文本、路径、物理祖先、overlay 与磁盘 authority 仍在查询前后分别独立核验。
不继承旧项目已登记义务后删除 final 项；只有源资格整体成功才跳过旧项目准备。
不支持者完整回退；失败/取消/退出、lease 结清、同版本重试和世代屏障全部沿用现有机制。
不新增 definition 答案缓存、Worker、通用状态机、RSS/V8/超时/规模配置。

源LS与完整项目LS保持各自既有owner：源服务通过 `SourceReferenceOwner.dispose` 释放，
项目服务通过 `disposeOfficialSemanticService` 及协调器释放；不能用同一个helper栈名代替
所有服务的释放证明。L3/关闭回归须同时观察两类实际调用链、正常终态与启动/释放数量配平。
完整项目READY不表示每个按需源owner已建立Program。首次源资格探测可能建立独立1文件Program，
即使最终回退完整路线；不得把该冷探测计数误判为健康项目Program被取消后重建。
但明显不相关的函数名/导入callee应在成本提示处回退，不应先建立源Program再否定资格。
热复用回归须预热实际查询链，或按具体owner观察；取消后及后续普通查询的构建数仍须不变。

## 历史关系与取舍

- 0019：继续按消费者迁移；本片是定义查询输入范围迁移，不宣称所有全根消费者已迁移。
- 0037/0044/0045/0048：未迁移完整路线的原始加载及独立最终核验保持；不打开通用 final memo，
  不跨请求缓存“磁盘有效”。有限源域也保留自己的独立最终观察。
- 0051：引用的声明覆盖和结果缓存资格不扩大；参数值定义可有单源资格，不代表可完整搜索参数引用。
- 0052：扩展 definition 的正向声明集合，原 call/tag 反例与未知语法回退保持。
- 不选全源文件同名命中、private/default 类直接准入：上述真实增强反例会漏定义。
- 不选只做结果缓存：旧全根准入/终检仍占多数时间，且无通知磁盘变化不能只看文档版本。

## 验收

公开 child stdio RED→GREEN，结果精确且限定查询的无关成员观察为 0；
参数、模块绑定与原局部域都做同输入实际完整编译器 oracle 对照。
覆盖命名/别名导出、默认导出表达式、增强与 barrel、同名遮蔽、上下文参数、参数属性/解构、
调用和类型位置、编辑撤销、未通知变化、关闭重开、替换/取消/同版本恢复。
包含200KB嵌入文本后的裸箭头参数公开stdio回归，沿用10秒协议观察界限，不设500ms硬断言；
必须精确返回、单Worker且无unresponsive，不能靠提高deadline掩盖成本提示的非线性扫描。
固定输入做 2048/30000 普通协议与 Photos 目标对照；诊断观察和普通计时分开。
最终必要回归与 check:fast 记录本候选身份；部分通过不能写成整体闭环。
500ms 是体验目标；初始化、未迁移成员/导入/全局路线、Windows/UI/耐久仍单列。

## 来源及适用边界

Context7 resolve TypeScript 传输失败，未声称读取其文档。
[官方 Language Service 设计](https://github.com/microsoft/TypeScript/wiki/Using-the-Language-Service-API)
的长期上下文、按需计算用于架构参考；
[Declaration Merging](https://www.typescriptlang.org/docs/handbook/declaration-merging.html#module-augmentation)
用于检查增强边界。不能把当前上游 API 当作 fork 行为证据。
实际固定编译器 SHA256 `af9e3c4689e3250de1d869b219abb76081c6ea1d3df81bd6b8f6a74c3174b6bc`，
本地 `typescript.js:142067–142175` 定义主流程、`:142324–142349` 符号/签名定义、
`:125474–125493` 对象字面量特殊语义，是本片实际生产者的审计依据。

## 当前实施验证状态（2026-11-27）

73/73关键回归、12会话576/576普通协议、独立48/48计数与最终Photos组件24/24精确；
完整check:fast未通过（SDK饱和初始化20s观察在父版本也失败，独立24.08s后READY，原失败保留）。
相邻Photos父控制触及外部210s观察保护，未完成全序列。此ADR仍Proposed，未伪造独立审阅。
[最新证据与未关闭范围](../reports/2026-11-27-source-binding-navigation-follow-up.md)。
