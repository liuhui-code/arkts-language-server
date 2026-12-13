# ADR0069：模块内语法恢复与全局绑定域分离

- 日期：2026-12-13。
- 状态：Proposed；用户报告补全缺陷后授权排查和修复，未独立审阅或合并。
- 父提交：`ebd791a56b85217431d1daf4ffee5ac640d1f342`，叠加当前导航及 references 修复。
- 关联：[0061](0061-completion-operation-scope-and-readiness-owner.md)、
  [0057](0057-sdk-baseline-query-observations.md)、
  [0068](0068-nonblocking-navigation-preparation.md)。
- 证据：[诊断及实施记录](../reports/2026-12-13-zed-completion-after-edits-diagnosis.md)。

## 问题

真实 Photos 30K / SDK26 / Node26 的公开 LSP 回放中，完整的 `this.parseWant(want)` 可补全。
将它增量编辑为 `this.` 后，一次补全尝试建立 21,827 根的 Program，未加诊断保护的回放超过20秒无响应。
Zed 现场在方法体新增一行 `this.` 后，自动诊断的 Program 构建达到原30秒执行截止，主 Worker 被退休并恢复。
两条证据共同说明未完成成员输入会放大编译范围；不将独立回放的请求 ID 等同现场诊断的请求 ID。

`globalDeclarationSummary` 将任何解析诊断都视为全局绑定域未知。
SDK 独立全局证明遍历全部允许源；任一这样的摘要会使证明返回空集。
SDK 全局随其导入者重新进入根集合，常见的正常输入中间态因此放大到整个模块依赖闭包。
这不是等待组加载的空定义问题，也不是 ADR0031 的取消宽限问题。

## 决定

1. 依据本次实际解析的 `ts.isExternalModule(source)` 区分全局绑定域。
   外部模块的局部恢复错误（如类方法内 `this.`）不会为模块顶层声明创建全局名字。
   没有显式全局效果时，其全局名字集合可以完整地为空；这一结论不表示语法合法、类型检查成功或整个项目 READY。
2. `declare global`、`export as namespace` 继续提取实际名字。
   源文件出现解析诊断且具有这些显式全局效果时，摘要继续标为未知。
   非外部模块的解析错误继续走原未知域合同。
3. 原 `projectSourceRole.ambient`、不透明依赖、导出摘要、SDK 基线内容与 namespace、
   原加载和最终输入验证各自保留。模块内错误不授予省略显式全局增强或合并声明的权限。
4. 补全、诊断继续由原 compiler owner 执行，消费者沿用本次文档版本和原证明。
   本次细化全局名字摘要的含义；ADR0068 的方案2执行隔离仍待审视。

## 回归

真实 child / Content-Length LSP，小型已配置项目有100个源，96个源导入同一个已加载 SDK 全局声明。
先证明正常补全的 Program 不超过5个项目源，再增量删除 `this.value` 的成员名。
RED仍返回正确成员，却把 Program 扩大到100个项目源；最小实现后为4个。

随后在同一会话连续切换实例和静态成员，校验当前成员及可解析的 number 详情。
再加入带恢复错误的显式 `declare global`：必须保留100源保守范围；移除后重新恢复小范围。
这组控制防止以忽略全部语法错误或所有全局声明换取较小 Program。
完整命令、原始日志及规模回放结果由关联报告记录；不以小型范围回归宣称完整 UI/耐久门禁已通过。

规模复验另外暴露非成员 `thi` 的自动导入批次长尾；[ADR0070](0070-completion-presentation-bound-and-enrichment.md)
单独记录展示上限之前移，不将其算作本摘要修复已经解决的行为。
