# 初始化高亮、30秒执行截止与恢复：定位和行业方案

2026-12-03；main `3996a13582c224a18e976a475a5df3d2b5bf4caf`。
问题标识 **HL-COLD-001**；本轮仅只读调查、隔离特征验证和方案，不改产品、部署、重启或合并。
证据根 E=`.bench/highlight-preparation-audit-20261203/`。

## 结论与证据强度

用户观察：Zed初始化期间大量documentHighlight，约30秒无响应后Worker重建，数次后退出/停止服务。
**现有日志不能把本次现场完整归因于main，也不能断言父LSP进程退出、OOM或编译死循环。**
但当前main有可公开复现的缺口：高亮等待项目准备，却不加入目标组准备，且被当作有显式恢复权的请求。
因此项目报告完成、目标组仍冷时，高亮可能首先执行冷Program，落入普通30秒执行截止。
重复高亮还没有在途合并；熔断后它也能在权威输入变化和频率窗口允许时发起半开。
不是只差一个更大的timeout，也不能只给六方法清单加一个字符串就视为长期方案完成。

六项隔离特征验证均符合预期，**包括预期超时/熔断错误**，不是修复GREEN：
真实Content-Length stdio子进程、实际main产物、100个catalog源码、实际安装编译器；
受控有限/不返回同步、自动准备调度窗口、父端虚拟时钟。没有重开30K或操作用户Zed。
500ms有限同步加父时钟前移30001ms验证默认30秒门槛及归属，
不是说生产500ms工作会被30秒截止误杀，也不是实测现场工作必然超过30秒。

## 版本与现场日志

- 仓库main3996a13；dist与上一轮五产物身份一致，未重建。
  server SHA256=`c42e776bad5e90af153e84c597fb62e15d39758314d6c1113cff5fd6ca5fbe34`；
  Worker=`9b2cb112a9666e88643023d481011b51d0616c9d0a022ccfa084f400687aba6b`。
- Mac `/Applications/Zed.app`：1.30.2，build20261125.161328。
  源码审查固定对应发行tag的commit `610ea4b8de1c6e887f03563f067278002f41256e`；
  版本相符不等于本轮重建并证明Mach-O逐字节等价。
- 日常ArkTS扩展0.1.0-local-beta.1，dev=true，lib API0.7.0；
  installed软链指向`zed-extension-releases/eb601694…`；wasm SHA256=
  `3776f76d011d2e3b2fafc5df67a6361558704107d51c9bbfa284b4889a5da774`。
- Zed work/arkts/bin launcher实际指向`.local/libexec/arkts-language-server/0.1.0-local-beta.1-00f43f01…`。
  该安装server=`f030e05a2e6f9bd92c403f17591d79b8589d30795d8000a9a9de32fa5b9e94f4`；
  Worker=`60552a2f3c6a5603bbb70a676a34d9fe097fbf8fecdf1b6cfd0992493521b675`，**与main不匹配**。
  没有足够来源manifest从内容地址反推出其git提交。
  用户settings中未查到global request_timeout或arkts binary覆盖；未穷尽项目/profile覆盖，
  未绑定本次现场的活动PID，因此不能反过来断言该现场一定在跑此旧安装。
- 已读正确的扩展LSP输出位置：`~/Library/Logs/arkts-language-server/server.log`及`.1`，
  另读`~/Library/Logs/Zed/Zed.log`及`.old`。当前两份server日志中有27条高亮相关记录，
  可见取消、stale及短错误，未取得本次高亮30秒→恢复停止的完整串联证据。
  Zed.log本轮检索无对应匹配；.old有217条相关历史行，末尾为10月27日worker-unavailable，不能当作本次现场。

完整安装路径/哈希见`identity.json`；日志匹配及范围见`existing-evidence.json`和`rotated-server-hits.txt`。

## 当前真实链路：为什么prepare1800秒没覆盖高亮

以下均为固定main源码；文件行号为本基线，不表示后续分支恒定。

1. [`register-semantic-capabilities.ts:84/228`](https://github.com/liuhui-code/arkts-language-server/blob/3996a13582c224a18e976a475a5df3d2b5bf4caf/src/lsp/register-semantic-capabilities.ts#L228)
   在initialize声明documentHighlightProvider=true，注册handler，直接requests.run，fallback=[]。
   **没有coalesceKey/position identityKey**；声明能力支持不表示当前Program已热。
2. [`SemanticRequestRunner.run:98–138`](https://github.com/liuhui-code/arkts-language-server/blob/3996a13582c224a18e976a475a5df3d2b5bf4caf/src/lsp/semantic-request-runner.ts#L98)
   使用startConcurrent。同URI/文档版本不会自动取消所有先前消费者；只有显式coalesceKey才共用任务。
   所以当前同位置重复高亮也会分别执行。已知文档/配置变化和客户端取消仍各有独立围栏。
3. [`semantic-worker-proxy.ts:334/460`](https://github.com/liuhui-code/arkts-language-server/blob/3996a13582c224a18e976a475a5df3d2b5bf4caf/src/semantic/semantic-worker-proxy.ts#L460)
   →`WorkerProjectPreparation.request`。这不是扩展WASM主动发出的高亮请求。
4. [`worker-project-preparation.ts:152–165`](https://github.com/liuhui-code/arkts-language-server/blob/3996a13582c224a18e976a475a5df3d2b5bf4caf/src/semantic/worker-project-preparation.ts#L152)
   将foreground定义为method!=diagnose：高亮因此能admitRecovery(true)，也能发起根准备/半开。
   wait(root)确实等待现有initializations，并在当前配置/世代缺凭据时取得根准备。
   **并非所有高亮都绕过项目prepare**。
5. 同函数只让define/typeDefinitions/complete/resolveCompletion/hover/signatureHelp加入groups.join。
   SDK-partial的根任务完成后，目标组Program可能未建；高亮不在清单中。
   didOpen的自动组任务由setImmediate调度，不保证已经先发到Worker。
   高亮若先被发送，后来的自动prepare不会追认正在运行的高亮为prepare。
6. [`legacy-semantic-engine.ts:274`](https://github.com/liuhui-code/arkts-language-server/blob/3996a13582c224a18e976a475a5df3d2b5bf4caf/src/semantic/legacy-semantic-engine.ts#L274)
   →sync→prepare(document,position)→真实组/Host准备→
   [`typescript-language-service.ts:1479`](https://github.com/liuhui-code/arkts-language-server/blob/3996a13582c224a18e976a475a5df3d2b5bf4caf/src/core/types/typescript-language-service.ts#L1479)
   的service.getDocumentHighlights(file,offset,[file])。
   查找范围限制本文件，**不等于编译器无需建立其Program/checker**；并非纯Tree-sitter颜色高亮。
7. [`semantic-worker-watchdog.ts:94`](https://github.com/liuhui-code/arkts-language-server/blob/3996a13582c224a18e976a475a5df3d2b5bf4caf/src/semantic/semantic-worker-watchdog.ts#L94)
   仅prepareDocument及semanticReadiness.prepare=true使用1800000ms。
   documentHighlights是普通请求，仍30000ms；进度活动不延长绝对期限。

```text
initialize答复/initialized ─→ 项目prepare ─→ 可能SDK-partial完成
didOpen ─→ 自动组准备兴趣（尚可能未调度/发送）
高亮 ─→ 等待项目任务 ─→ 不加入组任务 ─→ 普通30s内冷Program
定义 ─→ 等待项目任务 ─→ 加入/建立同一组任务1800s ─→ 普通业务30s
```

初始化UI的99%、Native索引ready、项目准备报告complete、局部组Program可用是不同事实。
若现场根prepare真的还在执行，main有共同等待，不能据“UI仍初始化”就判为它没有等待。
本轮没有证明自然调度必然让高亮抢先，也没有证明用户现场的Program卡点；只证明该窗口存在时的行为。

## 谁在计时、谁退出、如何恢复

| 层/区间 | 当前main边界 | 不能混同 |
|---|---|---|
| Zed刷新 | 默认75ms防抖；逐editor兴趣 | 不是服务端准备预算 |
| Zed端到端LSP | 1.30.2默认120秒，可配置 | 不是本仓库30秒；尚缺现场生效设置 |
| 等共享root/group Promise | 业务还没发送；不启动该业务watchdog | 仍受客户端取消/截止 |
| Supervisor父端未发送队列 | 等活动命令/mutation/优先级；有队列边界 | 不等于Worker实际执行30秒 |
| 已post但未execution.started | posted队列180秒基线 | 从sent计；不是高亮30秒执行计时 |
| documentHighlights已执行 | 父端记录execution.started后绝对30秒 | 包括冷构建、核验、符号工作；不只查找 |
| 实际prepare执行 | 1800秒 | 不借给任意方法，也不自动扩大Zed截止 |
| 客户端取消 | 一般按1秒清算；匹配的原地同步可在原执行上限内完成 | 仍不允许迟到成功污染当前输入 |

watchdog每25ms采样；reason分别是execution-deadline/queue-deadline/cancellation-deadline等。
commit中的正常clientCancelled/contentModified按ADR0031清算；离开同步后仍须结清终态，
activity不是无限续期。高亮同步真正超30秒仍按其普通执行上限退役，这是分类缺口的后果。

故障经Host→FailureRecovery→Recycle/Retirement终止**语义Worker线程**并结清旧世代，重放当前输入。
参考[`FailureRecovery:78–129`](https://github.com/liuhui-code/arkts-language-server/blob/3996a13582c224a18e976a475a5df3d2b5bf4caf/src/semantic/semantic-worker-failure-recovery.ts#L78)：
180秒内最多3次，另有新权威输入上健康同步成功前最多3次自动恢复；250/500/1000ms退避。
第4次同类失败可退休当前Worker并熔断。只过时间/ACK/同输入成功/等待者增加均不清累计预算。
根SDK-partial任务结束不能假冒完整READY或足以清预算的业务健康成功。
输入变化+显式工作+频率窗口允许时才半开；失败再次熔断，成功须通过实际同步/终态守卫。

当前高亮被视为显式工作，已受控证明它能进入半开，这与它的调度类interactive（低于foreground）不一致。
调度优先级和恢复权不应继续使用两个含义不同的foreground判断。
控制中父LSP仍能回复错误并正常shutdown；没有“预算用尽便主动退出整个Node/Zed”的证据。
真实用户若观察到EOF、父PID消失或Zed重启服务，还须单独核对进程退出/客户端重启/OOM。

## 隔离公开特征验证

命令：Node20.19.5，`node --test --test-concurrency=1 --test-reporter=spec E/repro.test.mjs`。
实际结果6/6、0fail/skip，22.09秒；每条都经过真实子进程和公开LSP，产品期限env未覆盖。
这表示特征断言成立，**并非本缺陷已修复**。

| 场景 | 实际证据 |
|---|---|
| 冷高亮先于自动组任务 | LSP id2→Worker id2/epoch1/revision1；Program中前移父时钟；execution-deadline30000、preparation=false，换代一次 |
| 同窗口直接定义 | 同样前移30001ms，组准备不退休；定义精确，一Worker、一次组准备 |
| 5个相同URI/version/position高亮 | 5次Worker派发，0coalesced；原始wire事后严格核对，五份均恰为声明/调用两处正确range；缺少合并已证实 |
| 高亮真实客户端取消 | 有限同步清算，-32800，一Worker零退休；后继定义精确 |
| 原项目prepare仍活动 | 高亮未进入Worker；前移30秒不误触业务截止，项目结束后正常回答 |
| 四次真正不返回checker | 三次自动恢复，第4次stopped；父LSP仍活，后续高亮错误；新输入+模拟窗口过期后高亮自己触发一次half-open并恢复 |

冷高亮公开错误：`-32603`，message=`Request textDocument/documentHighlight failed with message: Semantic worker unavailable`。
watchdog：queueMs0.629、executionMs30047.601（虚拟单调时钟）、phase=program，
programStarts2/returns1、checkerStarts1/returns1、terminalState=none。
不能从此推断用户现场卡在createProgram之前；本控制明确暂停实际createProgram入口，非随机死循环。

`defer-auto.cjs`仅延后已有自动schedule以固定“尚未发出的组任务”窗口；
没有替换实际group路由、删除校验或改变产品超时。该调度控制**不证明真实Zed窗口的发生频率**。
四次checker停滞属于独立故障注入，证明恢复预算/半开归属，不用于证明四次自然冷构建都会失败。
各case保留wire、worker-lifetime、控制输入、server日志及正常关闭结果；停止点、输入版本及thread均可查。

## Zed真实接入与三种上游机制

Context7按顺序resolve Zed/LSP/rust-analyzer均HTTP传输失败，未得到可用query-docs；
不是未调用或把其他库文档冒充结果。改用官方文档和固定源码，来源/哈希见E/upstream各manifest。
以下上游版本是明确固定的比较基线，不声称它们就是用户已安装的服务二进制，也不报未实测时延。

### 共同的Zed时序

固定Zed1.30.2/610ea4b8：

- [`lsp.rs:1173`](https://github.com/zed-industries/zed/blob/610ea4b8de1c6e887f03563f067278002f41256e/crates/lsp/src/lsp.rs#L1173)：initialize答复后保存capabilities、发送initialized；未等待某语言的索引百分比。
- [`lsp_store.rs:3346/13813`](https://github.com/zed-industries/zed/blob/610ea4b8de1c6e887f03563f067278002f41256e/crates/project/src/lsp_store.rs#L3346)
  注册buffer→[`LanguageServer.register_buffer:1804`](https://github.com/zed-industries/zed/blob/610ea4b8de1c6e887f03563f067278002f41256e/crates/lsp/src/lsp.rs#L1804)发送真实didOpen/内容/版本。
- [`editor.rs:2176/3763`](https://github.com/zed-industries/zed/blob/610ea4b8de1c6e887f03563f067278002f41256e/crates/editor/src/editor.rs#L2176)：LanguageServerBufferRegistered就刷新高亮，光标/选择变化还会刷新；
  surrounding_word检查及默认75ms防抖后调用provider.document_highlights。
  每个editor替换自身Task；多个editor/多次停顿不能据此视为全局只有一笔请求。
- [`project.rs:4643`](https://github.com/zed-industries/zed/blob/610ea4b8de1c6e887f03563f067278002f41256e/crates/project/src/project.rs#L4643)
  →FirstCapable GetDocumentHighlights；[`lsp_command.rs:2443`](https://github.com/zed-industries/zed/blob/610ea4b8de1c6e887f03563f067278002f41256e/crates/project/src/lsp_command.rs#L2443)
  只查document_highlight_provider，没查ArkTS准备/索引ready。
- [`lsp_store.rs:6343`](https://github.com/zed-industries/zed/blob/610ea4b8de1c6e887f03563f067278002f41256e/crates/project/src/lsp_store.rs#L6343)
  传入全局request_timeout，默认120秒；[`lsp.rs:1587`](https://github.com/zed-industries/zed/blob/610ea4b8de1c6e887f03563f067278002f41256e/crates/lsp/src/lsp.rs#L1587)
  请求future进入后建立cancel-on-drop，超时/drop发送$/cancelRequest，正常响应撤销该取消guard。
  不保证每个尚未poll的请求都已成功取消，也不据该路径断言Zed会因普通高亮超时重启整个服务。
- [`GetDocumentHighlights.response_from_lsp`](https://github.com/zed-industries/zed/blob/610ea4b8de1c6e887f03563f067278002f41256e/crates/project/src/lsp_command.rs#L2475)
  将null转空显示集合。协议明确允许`DocumentHighlight[] | null`，见
  [固定LSP3.17章节](https://github.com/microsoft/language-server-protocol/blob/78d0093f452920febabb3d50b89c00ce693f8c48/_specifications/lsp/3.17/language/documentHighlight.md#L56)。

以上是Zed源码证据，不是拿VS Code行为代替Zed。高亮由编辑器发起；ArkTS扩展负责适配启动和语言注册，
server能力声明让Zed知道可以请求，不是让Zed知道Program已经建立。

### 上游逐项对照

| 服务/固定版本 | Zed接入核验 | 加载期及首次高亮真实行为 | 边界 |
|---|---|---|---|
| rust-analyzer 2025-11-24 `4a2b38f4` | Zed builtin rust adapter，官方Rust文档确认 | initialize声明高亮；didOpen写mem_docs/VFS；VFS未done时DocumentHighlight的on返回默认None；之后在GlobalStateSnapshot线程池中调用highlight_related，NO_RETRY取消返回ContentModified | 不是所有标识符都纯语法；Salsa语义/宏/加载范围仍影响能力，不把局部可用称全局完整 |
| clangd LLVM20.1.8 `87f0227c` | Zed builtin C/C++ CLspAdapter，官方C文档确认 | didOpen更新文件AST；Highlights调用runWithAST，使用文件AST/共享preamble队列；Transient在启用ImplicitCancellation时随内容更新失效；取消先检查，缺AST可重建，仍失败给错误 | 冷preamble可能很慢，不能承诺加载期总是立即null；线程池/每文件owner也不等同本仓库单Worker |
| typescript-language-server4.3.4 `0a034dae`＋tsserver5.6.3 `d48a5cf8` | Zed注册TypeScriptLspAdapter，可通过settings选择；当前默认是vtsls，不能混称 | initialize声明高亮并启动tsserver；didOpen建立打开文档；高亮仅filesToSearch=[当前文件]并传token；Auto且TS>=4时可双服务动态路由，projectLoading下DocumentHighlights发到syntax侧，TS>=4.1启动为partialSemantic | 不是Zed专门路由，也不是全部高亮无checker；Never/single模式不同，不直接照搬其partial结果合同到完整引用/重命名 |

rust-analyzer原文：
[Zed Rust接入](https://zed.dev/docs/languages/rust)、
[能力声明](https://github.com/rust-lang/rust-analyzer/blob/4a2b38f49f2c15f4302502027b6ac09914679a8f/crates/rust-analyzer/src/lsp/capabilities.rs#L69)、
[VFS默认返回/快照派发](https://github.com/rust-lang/rust-analyzer/blob/4a2b38f49f2c15f4302502027b6ac09914679a8f/crates/rust-analyzer/src/handlers/dispatch.rs#L105)、
[高亮NO_RETRY](https://github.com/rust-lang/rust-analyzer/blob/4a2b38f49f2c15f4302502027b6ac09914679a8f/crates/rust-analyzer/src/main_loop.rs#L1271)、
[实际handler](https://github.com/rust-lang/rust-analyzer/blob/4a2b38f49f2c15f4302502027b6ac09914679a8f/crates/rust-analyzer/src/handlers/request.rs#L1703)。

clangd原文：
[Zed C接入](https://zed.dev/docs/languages/c)、
[真实高亮入口](https://github.com/llvm/llvm-project/blob/87f0227cb60147a26a1eeb4fb06e3b505e9c7261/clang-tools-extra/clangd/ClangdServer.cpp#L821)、
[AST复用/构建/取消](https://github.com/llvm/llvm-project/blob/87f0227cb60147a26a1eeb4fb06e3b505e9c7261/clang-tools-extra/clangd/TUScheduler.cpp#L974)、
[更新取消瞬态任务](https://github.com/llvm/llvm-project/blob/87f0227cb60147a26a1eeb4fb06e3b505e9c7261/clang-tools-extra/clangd/TUScheduler.cpp#L1344)、
[线程设计](https://clangd.llvm.org/design/threads)。

TypeScript原文：
[Zed默认/可选服务](https://zed.dev/docs/languages/typescript)、
[Zed实际注册两种adapter](https://github.com/zed-industries/zed/blob/610ea4b8de1c6e887f03563f067278002f41256e/crates/languages/src/lib.rs#L270)、
[TLS高亮](https://github.com/typescript-language-server/typescript-language-server/blob/0a034dae6c777733f4c2f6d5b151c5ef781fb662/src/lsp-server.ts#L1029)、
[动态加载路由](https://github.com/typescript-language-server/typescript-language-server/blob/0a034dae6c777733f4c2f6d5b151c5ef781fb662/src/tsServer/server.ts#L434)、
[partialSemantic进程参数](https://github.com/typescript-language-server/typescript-language-server/blob/0a034dae6c777733f4c2f6d5b151c5ef781fb662/src/tsServer/spawner.ts#L162)、
[tsserver实际语义调用](https://github.com/microsoft/TypeScript/blob/d48a5cf89a62a62d6c6ed53ffa18f070d9458b85/src/server/session.ts#L1964)。

没有运行三套上游真实Zed压测，不报告它们的延迟或用户无感保证。
所读正常高亮/取消分支不将等待直接等同进程故障；不据此声称上游全系统没有超时或重启监督。

## 推荐方案：机会型高亮＋现有准备owner，不扩大期限

**建议采用，但本轮不实施**。核心不是第二套状态机，而是补齐现有方法策略与能力准入的归属。

1. 在现有唯一方法分类旁明确“请求调度类、是否可主动准备、是否有显式恢复权、所需能力”。
   documentHighlight属于瞬态观察：不能因光标移动自己开启冷项目/组构建、半开或新恢复世代。
   不是简单把method!=diagnose改名。其他自动读取应逐个审计实际路径，不能声称本轮已验证它们都相同。
2. root/group仍冷、准备中、当前版本尚不可回答时，适配层快速返回**null**，记录deferred原因及现有准备进度。
   它表示本次没有可用高亮，不宣称完整语义无引用，不给READY、不占业务执行队列、不清恢复预算。
   不反复抛-32603制造Zed error风暴；不把完整引用/重命名也改成空成功。
3. didOpen的原共享组任务继续准备；显式definition/补全按现有owner加入或依法恢复。
   高亮恢复可用的触发是已有owner实际完成、当前输入可证明或后续合法同步，不能永远返回null。
   SDK-partial按实际局部能力；没有稳定组的文件须明确原root/本文件能力路径，不能强退共享30K根Program。
4. 已有当前Program/本文件语义owner可快速回答时复用它并保留最终新鲜度、来源和版本围栏。
   父端“曾prepared”仅为兴趣/常驻提示，不是当前版本资格；peek不得偷偷build。
   现有port.generation会ensure supervisor，不能冒充无副作用peek；只读检查须从原owner取得已有身份。
   父端busy/输入检查与Worker的existing-only检查均须存在：Host版本不匹配、Program被回收或owner变更时，
   不允许getProgram隐式重建后才发现“观察请求不该准备”。返回typed unavailable，由高亮适配层映射null；
   不用普通空数组掩盖Worker内的真实构建异常。派发前再检查观察资格，避免peek后排入重型命令后方长等。
   后续若加语法/本文件fallback，必须证明同名、遮蔽、成员/继承等正确性，不做文本匹配冒充语义高亮。
   暂不为了高亮新增第二个大Program/Worker；先利用现有局部owner与安全null。
5. 相同URI+权威版本+位置+输入/配置/世代的在途工作复用现有coalescer，等待者独立取消。
   已取消/失效任务在派发前丢弃；输入变化、关闭、世代更替使旧答案无权发布。
   **不能按URI粗暴latest-wins**：标准LSP没有pane/consumer id，同文档多个editor/独立消费者的不同位置请求仍合法。
   用相同读集合并、明确取消和有限观察准入控制负载；繁忙时未执行的观察可null，不抢mutation/global屏障。
6. 保留现有导航有限优先与低优先公平性，不让高亮消耗ADR0054的诊断让路权。
   已接受执行的高亮若真的卡死，仍由父端watchdog按既有执行/清算上限终止和结清。
   活着但正常准备中的Worker不因高亮“尚未可用”被重建；OS存活也不等于同步永远可等待。
7. 以shared preparation阶段与业务阶段的独立日志解释时间账；不增加活动无限续期、重置预算或修改30秒。
   熔断仍保留输入，真正的用户工作/修复可依法半开，自动观察不能偷用恢复权。

null在LSP及固定Zed中可兼容，且有RA加载期机制参考；但这是本仓库新的**加载期高亮可用性政策建议**，
不是宣称旧ADR早已允许任意功能空成功。需要正式决定并明确用户可见行为后才实施。
只把HL加入六方法清单是较小补丁，但会让大量光标请求等待长准备、仍能开启恢复和占队列，故不作为完整方案。
只关能力、只调大超时、让Zed不再发任何高亮、每超时重建，均不推荐。

## ADR映射、回归与现场最小证据

| 既有决定 | 此问题关系/需要补足 |
|---|---|
| [0020失败构建恢复](../adr/0020-failed-semantic-build-recovery.md) | Accepted；原预算/退避/租约/重放保留；明确自动高亮不属于可抢半开的显式需求 |
| [0031取消同步](../adr/0031-cancelled-read-compiler-synchronization.md)、[0026终态交接](../adr/0026-cancellation-grace-terminal-handoff.md) | 取消不得破坏Program提交、迟到不复活；既有取消修复仍有效，不能拿它解释所有execution-deadline |
| [0027统一调度](../adr/0027-completion-details-diagnostic-priority.md)、[0030导航优先](../adr/0030-completion-scope-and-navigation-liveness.md)、[0054有界诊断让路](../adr/0054-bounded-foreground-diagnostic-yield.md) | 调度已把HL当自动interactive；恢复层却method!=diagnose，补统一策略而非新增第二套调度器 |
| [0062共享项目prepare](../adr/0062-cold-worker-preparation-admission-and-deadlines.md) | Proposed但授权已实现；根活动等待已覆盖HL，不是旧修复丢失；1800秒仅真实准备 |
| [0065打开组prepare](../adr/0065-first-group-derivation-and-demand-preparation.md) | Proposed但授权已实现；六能力与高亮冷入口覆盖缺口；复用owner，新增观察准入须明示修订/后继决定 |

后续RED/GREEN至少覆盖：根加载/组加载/null、准备成功后恢复精确高亮、同版本相同位置合并与不同消费者，
取消单等待者/全等待者、连续输入/撤销、关闭重开、配置/SDK/Worker换代、过期terminal、队列/导航公平性，
以及自动高亮不得半开、真正显式需求可半开、真实不返回仍退休且仅单终态。
保留本轮故障对照，另加**不强制延后automatic schedule**的自然时序压力，统计窗口频率而非只靠一次控制。
真实Zed验收待稳定磁盘与明确运行身份后：初始化移动光标/标签切换，同时显式定义与补全；
测高亮请求/取消数、deferred/null/正确数组、导航排队、Worker代次与恢复原因，不把协议特征验证算UI通过。

本次现场还缺：对应启动的server/Worker哈希、PID/thread/epoch、输入URI/版本、LSP request id和完整error，
项目/组准备start/end、父队列admission/send、Worker started/phase/terminal、cancel来源/时间、
watchdog reason/limit/queueMs/executionMs、每次恢复计数及旧线程退出、新线程启动、父进程EOF/exit code。
最小取证为同一复现窗口的Zed原始LSP消息与server.log(.1)，加运行路径/配置白名单身份；
只有request.completed的method+duration无法在并发高亮中可靠绑定全部请求，不能补猜缺失request id。

本轮没有重开30K；磁盘仍波动，现有1GiB磁盘保护/默认无RSS预算/产品截止均未改。
产物、原失败CI和其他本地文档均保留；本报告与HL-COLD-001登记只保存本地，不部署或合并。
