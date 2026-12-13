# 2026-12-13：连续编辑后 this / static 补全失效

状态：已完成公开 RED/GREEN 修复，最终30K回放及本地安装结果见文末。
父提交：`ebd791a56b85217431d1daf4ffee5ac640d1f342`，叠加当前导航准备及 references 取消修复。
决定：[ADR0069](../adr/0069-module-local-recovery-and-global-binding-domain.md)、
[ADR0070](../adr/0070-completion-presentation-bound-and-enrichment.md)，均为 Proposed。

## 已确认的三条路径

1. **未完成成员输入扩大了 compiler 根。** 实际 Photos 30K / SDK26 / Node26 的独立公开 LSP：
   完整 `this.parseWant(want)` 可正常补全；增量删除成员和调用后，`this.` 试图构建21,827根的 Program。
   原始未注入回放超过20秒无响应；加入仅用于诊断的5000根保护后，在实际构造边界捕获21,827并主动终止。
   后者的 -32603 是诊断注入结果，不冒充产品原始故障或新增产品限制。
2. **宽前缀的自动导入候选连续扩展。** 修复第一条后，`this.` 已恢复小范围，`thi` 仍在多批候选中达到原30秒截止。
   仅把已填满的256项展示上限前移也不足以处理稀疏结果。最终将 metadata 自动导入限制为每次256个额外候选根，
   超出时明确未完；具体前缀重新规划，当前/open、SDK、必要依赖及全局输入仍由原 owner 证明。
   单靠这个预算，宽前缀实际仍有13–17秒长尾；最终再由当前scope的 compiler先证明本地关键词，
   有匹配的实际keyword时立即返回未完列表，避免等待可选自动导入。
3. **Constants.ts 使用的 vtsls 还有独立异常。** 安装版本0.3.0的模糊匹配在空候选且有单词范围时执行空数组 reduce。
   独立真实 vtsls 进程公开复现 `Reduce of empty array with no initial value`，关闭实验模糊匹配后消失；
   同一进程热更新配置也通过，正常实例/静态成员继续返回。此修正不能代替 ArkTS 的前两条修复。

## Zed 现场

用户确认自动和手动都失效，`.ets` 和 `Constants.ts` 都受影响。
PID31966原会话从本地12:19:58启动。第一次抓取的504条日志截至12:28:27，只有一个主 Worker，
20个补全请求分别为7次 superseded、12次客户端取消、1次 ok；当时未捕获持续失效。

用户再次触发后，本地12:43:53.667记录 `diagnose` 的 `execution-deadline`：执行30,017ms、原上限30,000ms，
阶段program、15次开始/14次返回，仍处于 finish-sync。Worker1随后被替换为2，开始恢复准备。
这是本次新增捕获，不支持把先前的“没有 Worker 重建”延伸到整个会话。
该事件与前一轮 references 的 cancellation-deadline 不同。现场截图显示在 parseWant 方法体中新增了 `this.`。
另有未保存的 Constants.ts，未修改、保存或关闭用户源码。

原始材料均在 `.bench/zed-completion-edits-20261213/`：
`session-31966.ndjson`、`live-manual-trigger.ndjson`；独立回放 `photos-incremental/`、
`photos-incremental-traced/`、`photos-incremental-candidate/`、`photos-incremental-final/`、`photos-incremental-bounded/`。
只读 CUA 可以查看窗口，但键盘投递不能确认成功；只把用户触发及独立 stdio 回放当作有效操作证据。

## 最小修复与回归

`globalDeclarationSummary` 根据本次实际解析的外部模块身份，区分局部语法恢复与未知全局名字。
显式 declare global / export as namespace 及非模块的解析错误继续保守处理。
小型已配置100源控制，96源导入已加载 SDK 全局：删除 this.value 成员后，修复前 Program100源，修复后4源。
同会话切换实例/静态成员、解析 number 详情、引入带错误的全局增强（仍需100源）、移除增强恢复小范围均校验。

语义合并和 LSP 共用原256项展示上限。达到上限不再执行额外候选批次，Worker协议输出也在此上限内；
metadata 路线另有256可选候选根预算，结果稀疏同样不会无限遍历。
宽前缀先查询实际当前scope，有对应keyword时返回本地已验证列表，后续具体前缀仍可查询自动导入。所有这类截断均标记 isIncomplete。
600个独立导出控制验证展示边界项详情及收窄前缀召回后部导出；600个重复 re-export barrel 控制
在列表未填满时，由5个实际批次降为最多2个默认批次。
原140项 metadata 跨批、ready候选、默认导出/别名/循环星导出、超过4096导出具体召回均保留。
这仍不保证慢首批或必要大闭包达到500ms；ADR0068方案2没有实施。

TDD命令、父修订、原始日志见 `scope-tdd.json`、`batches-tdd.json`、`sparse-red.log`、`keyword-red.log` / `keyword-green.log`。
关键公开命令：

```sh
node --test --test-name-pattern='editing an external module' tests/semantic/completion-full-sdk-scope.test.mjs
node --test --test-name-pattern='full completion presentation' tests/semantic/completion-full-sdk-scope.test.mjs
node --test --test-name-pattern='sparse metadata' tests/semantic/completion-full-sdk-scope.test.mjs
```

最初小项目60次补全及30K尾部注释48次编辑/52次补全均通过，但没有修改实际表达式，不能当作本问题复现。
初次小型简化用相对SDK导入，未进入真正 SDK 依赖图，错误地保持 GREEN；改用 SDK API import 后得到100源的真实 RED。
这些尝试保留原日志，不将其算作产品失败或修复成功。

## 其他验证与本地配置

最终补全核心集和安全集单列最终日志：公开取消、256/257、解析、真实输入失败控制、保留快照、ready候选和4096后召回等。
另有输入/调度/命名空间安全集单列最终日志；类型检查通过。未执行整个 `pnpm check:fast`，不宣称整条分支已过合并门禁。
宽回归发现 scope-dependency-lifecycle 和 semantic-global-scope-restoration 仍有非阻塞导航之前的冷响应假设，
在旧安装的 e00f0780 Worker 对照也复现 strict-disk/SDK故障两项失败。
尝试迁移后仍有未完成/失效响应的旧 oracle 不匹配，未将这些临时测试改动留入补全修复或放宽输入拒绝语义。

Context7 查询了 `/zed-industries/zed` 和 `/yioneko/vtsls`；后者无0.3.0索引，返回当前文档，
0.3.0故障另以实际安装源码和公开进程复现确认。
参考 [vtsls补全设置](https://github.com/yioneko/vtsls/blob/main/README.md#bad-performance-of-completion)。

已应用 Zed 本地配置：`lsp.vtsls.settings.vtsls.experimental.completion.enableServerSideFuzzyMatch=false`。
经 JSON5 前后比较，其余设置完全一致，SDK26路径保留。
备份：`~/.config/zed/settings.json.before-completion-20261213-0501`。
热配置对照 `vtsls-hot-config-loop.json`：同一进程修正前1次确切 reduce 异常，修正后空结果无异常，实例/静态正例均正常。

最终规模结果、安装 runtime SHA-256 和是否已观察到新 Zed 进程由后续 audit 文件记录；不以“安装成功”等同 UI 验收。

## 最终验收记录

最终代码核心25/25、安全24/24，共49个不重复用例通过，见 `focused-keyword-final-audit.json`。
类型检查、构建及 diff检查通过；完整 check:fast 未运行，前述旧导航测试债务未冒充GREEN。

`photos-keywords-verified/` 最终48次真实30K请求通过：0协议错误、1个主Worker、0退休，
补全实际 compiler 根最多3个；源码SHA-256不变，正常 shutdown/exit0，外部观察保护未触发。
包括实例和静态成员、thi、sta、增量编辑/退格/快速切换；21个旧版本请求被编辑撤销为空，
每轮最新和停止输入后的显式请求均返回预期成员。关键词实测thi为1342/1549ms，sta为1966ms。
耗时记录有并发测试/初始化负载，不据此宣称严格基准或500ms达标。独立审计 `real30k-keyword-final-audit.json`。

先前 `photos-incremental-bounded/` 的宽 Constants. 查询实际返回128个静态项且明确未完；
控制器错误地要求超出原128项provider窗口的PHOTO项，因此原始FAIL保留。
最终控制改为宽查询精确验证ACTION_BUTTON_HEIGHT，另以Constants.PHO验证PHOTO_PICKER_PARAMS_KEY；
没有通过放宽非空断言跳过静态语义检查。

第一版e01aa90d运行时安装后，用户重启且已确认PID38591使用新路径并完成SDK-partial准备；
其后的关键词本地优先补充经上述完整回放再安装。最终immutable路径、SHA-256和进程是否已切换
以 `installation-keyword-audit.json` 为准；不会将安装成功冒充已完成最终版UI验收。
