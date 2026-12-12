# ADR0064：默认交互读取已提交输入，严格磁盘核验独立

- 日期：2026-12-03。
- 状态：Proposed，用户明确批准更新ADR并按主流输入模型实施；未伪造独立审阅或Accepted。
- 问题：NAV-REPEAT-001；30K重复方法跳转目标1秒以内，当前约1.7–2.0秒未达标。
- 基线：47cad0881969f447ebca3c0ae58f93e9d1fa630f叠加本地0062/0063候选；不覆盖已有工作、不部署合并。
- 证据：`.bench/committed-input-model-20261203/`；原输入/产物身份与差异已封存。

## 原因及行业依据

[合同重审](../reports/2026-12-03-query-freshness-contract-industry-reassessment.md)区分两种保证：
对已同步输入给出正确答案，与每个查询同步发现所有无通知磁盘改变，不是同一个合同。
TypeScript Host/ScriptSnapshot、RA输入数据库/Analysis快照及clangd读写调度均支持前者，
不能把当前约9万次物理核验说成其通用要求。原编译器方法查找不足1ms，外围取证占绝大部分。

资料：[TypeScript](https://github.com/microsoft/TypeScript/wiki/Using-the-Language-Service-API)、
[RA](https://rust-analyzer.github.io/book/contributing/architecture.html)、
[clangd](https://clangd.llvm.org/design/threads)。固定版本/实际安装源码和访问失败边界见重审报告。
先行公开LSP RED：相同方法三次均精确，热请求仍192次无关成员读取，预期0；父版本与命令存public-red.log。

## 决定与明确修订

1. 默认交互一致性是**已提交输入版本**。收到且处理完成的文档/文件/配置变更必须反映在后续请求；
   当前查询固定该版本，发布验证版本、owner、取消、Worker世代及必要结果来源。
   不是无事件时保证整个原始磁盘的瞬时新鲜，也不是不完整成功。
2. 明确修订Accepted0019决定7及2026-10-21阶段独立物理复验要求在默认交互路径的适用性；
   其长期Program、稳定组、lease、完整搜索范围、overlay优先与官方编译器权威保持。
   0036/0037/0044/0063的全磁盘终检保留为严格核验策略；保留原历史和测试，不暗删守卫。
3. `ARKTS_QUERY_INPUT_CONSISTENCY`支持`snapshot`（默认）与`strict-disk`（审计/兼容）。
   未知值明确拒绝。初始化/显式arkts/semanticReadiness使用严格取证，不随默认查询策略省略。
   该参数不改变准备1800秒、业务30秒、恢复180秒窗口/3次预算及产品内存策略。
4. 复用DocumentStore既有成员catalog实例/revision、overlay生命周期、resolver输入及解析generation、托管命名空间generation。
   Store独占创建不可伪造的提交凭据；不把路径/客户端版本号当资格，也不保存物理valid=true。
   相同输入复用同一个凭据，已知变更/不确定状态/关闭/退役使旧凭据失效，ABA不能复活旧请求。
5. 同步查询范围捕获凭据并在结束前验证，跨await不保留全局上下文；异步验证/独立Worker不继承资格。
   沿用既有mutation顺序屏障与单终态。不增加第二套Worker/通用状态机或默认后台重启。
6. 健康完整成员在snapshot查询中验证Store版本，不再每次重扫全部文件。
   弱/不完整/未知producer、失效catalog仍走完整扫描/拒绝，不能把partial升级成完整。
   不给没有实际读到的文件提供Stats/物理观察；实际字节加载前后守卫保持raw。
7. 作用域图只对同一个提交凭据、同闭合输入/绑定/拓扑版本复用已建立的派生关系。
   输入变化仍沿原roles/delta和解析缓存路径更新；未建立、重建/dirty、未知所有权保留原检查。
   构图时的元数据子项只登记原owner的待闭合域提供者；final在原mandatory父消费者成功后才消费，
   尚未闭合、opaque、孤立或已替换子项继续原始核验，不能由一个后来任意域接管。
   SDK选择/配置改变通过原owner退役/版本传播，不用旧域替新输入背书。
8. 实际加载、查询目标及输出读集保留必要路径、物理包含关系、符号链接、读窗口与来源验证。
   不全路径小写，不绕过官方编译器，不因更快而截断定义/引用/重命名。
9. 已交付的rootDirty、配置/目录不确定输入沿现有失效和重扫路径；原显式prepare作为重同步入口。
   查询若发现实际输入不可读取或不兼容，则拒绝当前请求，在lease结束后撤销已知失配输入，
   具体执行为撤销原成员证明、保留原catalog，让下一请求沿既有scan/delta修复；
   不把这种拒绝伪装成配置rootDirty、清除全部Host/派生状态。真实配置/根不确定仍沿原rootDirty入口。
   不在原请求内洗白重试；取消与已处理的新输入不引起无意义全清。
10. 未观测的外部写入不承诺固定发现期限；普通snapshot不等于磁盘原子快照。
    需要实时外部变更时依赖文件事件输入，必要时显式重同步；严格模式仍覆盖原无通知即时拒绝。
    仅watch注册ACK不能证明当前已提交输入完整，初始扫描/已交付事件屏障仍必须完成。
    当前注册失败仅记录`workspace.watch.registration.failed`/`disabled`，不自动产生rootDirty，
    注册成功或失败ACK也不等于一个磁盘输入提交。缺少自动watch失效对账/周期重扫是明确限制，
    不能宣称已实现；该环境需客户端实际文件事件、显式prepare，或选择strict-disk。
    初始化扫描期间的真实变更仍须严格核验，不以ACK状态免除。

## 备选和取舍

- 只并行约9万次stat：不作为默认交互模型；可作为严格扫描执行优化，PoC不等于产品收益。
- 只缓存current=true或取消所有终检：拒绝，未建立输入版本/所有权/恢复机制。
- 每次编辑全清Program/SDK/Worker：拒绝；沿原增量输入与正常生命周期。
- 依赖可靠OS变更日志作磁盘同步证明：未来可选，平台能力与恢复尚无完整实现，不能假定已存在。
- 删除全部路径/文件读取检查：拒绝；snapshot相对一致性不授予未知磁盘内容进入模型资格。

## 实施与验收

1. 从公开Content-Length子进程建立RED，原成员访问192到0，保持精确方法结果。
2. Store凭据、查询上下文、成员与图的版本消费；真实输入变更/关闭/异常/取消解除旧资格。
3. 默认公开LSP覆盖重复、编辑撤销、已通知依赖/成员增删、rootDirty/配置/SDK、显式重同步、
   无通知变化的合同对照、旧请求取消/换代、实际路径边界拒绝和恢复。
   原强磁盘测试显式strict-disk并保留原断言；默认新用例必须不设置策略环境变量。
4. 同输入真实Photos30K普通多轮，初始化/首查/重复/编辑后分列，目标重复1秒以内；
   控制实际Program闭包与无关文件数，保存原始数据；协议/组件不冒充Zed UI或Windows验收。
5. 最终候选类型/构建/相关检查及完整pnpm check:fast。当前旧完整检查447通过的主动中止前缀不算PASS。
   历史失败、完整引用/重命名及SDK环境限制保持OPEN；不自动发布/合并/部署。

## 回滚

严格模式可保留原磁盘语义作为兼容/审计；回滚默认选择应明确记录性能退化，不改变原守卫。
提交凭据随Store/图解除引用，不复制原始源码/AST、无历史目录无限集合和新RSS阈值。
不改索引schema、旧缓存清理或暂停的无关优化。

## 当前实施证据

2026-12-03后继：[ADR0065](0065-first-group-derivation-and-demand-preparation.md)补齐首次组派生和按需准备。
已提交输入资格与已建立可复用数据不是同一事实；本ADR不意味着尚未建立的组Program/范围选集已经存在。
首次派生复用继续绑定原producer/版本，不把strict初始化的物理观察升级为永久有效，也不跨await保留同步上下文。

[实施记录](../reports/2026-12-03-committed-input-query-implementation.md)区分中间候选与最终身份，
包括公开RED、两种策略的精确结果、版本失效/目录生命周期、规模对照与最终检查。
已实现不等于独立审阅完成；本文仍Proposed。

最终本地完整`pnpm check:fast`：2026-12-02 20:09:54–21:33:18 UTC，3024/3024通过，
零失败/跳过/取消/todo，exit0；1155输入及全部CJS前后哈希未变，默认策略环境未配置。
30K组件24/24精确，原文/编辑后/撤销后重复183.30/165.28/170.71ms；初始化93647.91ms、
原文首查2543.86ms仍未达目标。公开规模54/54通过，不等同于30K真实Zed/Windows/UI/耐久验收。
原失败和严格模式对照均保留，未部署、提交或合并。

## 2026-12-04 实际范围与模块资格补充

见 [ADR0067](0067-query-scope-preparation-and-module-qualification.md)（Proposed、用户授权实施）。根准备结清不证明目标实际覆盖；内部范围需求回到原项目/世代 owner，在既有1800秒准备执行预算内共享，不延长普通30秒业务期限。根图完整性与逐模块/依赖闭包资格分开，失败候选、未知全局输入及完整搜索域不得过滤。本文原始取消/恢复、输入身份和最终围栏不变；不追认 Proposed 为 Accepted。


## 2026-12-12 PR125：已提交查询认证与输出来源边界（仍 Proposed）

完整 Mac 门禁暴露了决定1/3/6/10的遗漏消费者：`runPreparedSemanticQuery` 在生成已提交版本的结果后，仍通过 `certifyPreparedQuery -> semanticReadiness(query)` 重新认证全局磁盘输入。完整SDK根的未通知全局源文件编辑因此把合法 snapshot 回复变成-32803。绑定前产物同样复现；pending/accepted/rejected 注册对照失败，拒绝栈实际位于 `assertCertifiedInputs`，不能归因为 watcher ACK 或本轮目录证明绑定。

本轮显式 `committed-query`（definition/typeDefinition/hover）仅在同步查询捕获了 Store 生产的可信 `committedInputsForRoot`，且原 engine 没有 stale readiness refresh intent、已有真实全局 observation 与其原 Store inputVersion 仍有效时，省去重复的全局原始磁盘 READY 认证。已观察的输入变化、失效/失败准备意图、弱或未知提交、strict-disk 仍保留原认证。初始化和显式 readiness/prepare 继续严格路径。最初仅检查可信凭据的过宽实验造成六项回归，已撤销；不能把“拥有提交凭据”当作已处理新输入的证明。

实际 Program/目标/组覆盖、未知全局影响、源字节读窗口、配置/SDK、membership、取消/owner/世代和最终核验不变。导航的实际项目输出读集额外沿原 Store/catalog 或已加载文档元数据捕获原名称/物理身份，立即及最终发布各核验一次：已提交正文允许未通知原位修改，不能授权已删除或被重定向的名称；弱身份保留保守比较。overlay 由原文档版本所有者授权。实际 SDK/编译器库由原 SDK/配置输入守卫负责；ArkUI JSON/XML/媒体等由原资源所有者负责，不伪装成项目源码 catalog 成员。不建立全项目扫描、新缓存或第二套 READY。 此优化仅针对全局报告认证；ADR0059/0060/0061的 `query-inputs` 实际 Program 准入与独立最终观察仍必须执行，不能因为拥有提交凭据而省去。

公开证据与完整门禁结果见 [集成报告](../reports/2026-12-05-query-scope-integration.md)。旧强磁盘路径用例按决定中的迁移要求显式 strict-disk，原断言保留，默认 snapshot 有独立对照。SDK别名、无磁盘overlay、输出删除/物理替换与独立最终围栏均须公开回归；移除最终绑定的消融须重新暴露迟到替换。不把局部通过或 Proposed 实施追认为 Accepted/合并/UI验收。

完整门禁反证了通用短路：原 `true` 完整认证及其证明生产副作用保持，`query-inputs` 始终执行。本轮不是所有消费者迁移完成。Store 原 inputVersion 包括 same-text overlay 版本/权威、成员及解析/命名空间代次，初始严格认证可捕获元数据，但不能注册 snapshot 权限；只有原查询上下文才可注册。它不是磁盘或 SDK 新鲜度证明，实际路径/源字节/SDK当前及最终围栏仍独立。未知生产者不能借这些元数据获准。
