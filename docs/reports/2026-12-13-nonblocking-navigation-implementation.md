# 非阻塞导航：方案1实施与验证

2026-12-13。决定见[ADR0068](../adr/0068-nonblocking-navigation-preparation.md)，
问题证据见[现场定位](2026-12-13-zed-navigation-original-scope-expansion.md)。
父版本为`ebd791a56b85217431d1daf4ffee5ac640d1f342`；用户授权方案1，方案2留待审视。

## 实施范围

- 移除`runNavigationQuery`中仅因define为空而启动的`definition-fallback`。
  已覆盖输入的空定义返回`[]`，真正的目标/输入/原范围需求仍由Worker守卫判定。
- definition/typeDefinition在根或实际组准备未结清时及时返回`null`，后台复用现有
  project/group/scope owner。取消响应不取消项目需求，不在旧请求内重放查询。
- 已结清但不适用的组准备只允许进入Worker实际判断，不授组准备成功或辅助能力资格；
  同输入同世代不循环准备。实际原范围准备被再次拒绝时明确报不可用，不无限重建。
- WorkDone及`arkts/navigationPreparation`区分准备中、结清、失败；每个请求只有一次终态。
  准备结束后的新请求重新绑定文档、配置、输入与Worker，错误不伪装成空定义。
- 引用内部的隔离define种子继续服从完整引用合同。补全、引用、rename、implementation
  和调用层级的等待/完整性规则不由这次导航策略替换。

没有新增Worker、符号负缓存或跳转自动重试。重型编译仍在现有同步Worker串行执行；
本次解决冷导航响应等待及无依据的全项目扩张，不能据此承诺冷构建时所有热查询都能响应。

## TDD证据

Node20.19.5，真实子进程、Content-Length framed stdio。
完整命令/父版本记录于`.bench/navigation-nonblocking-20261213/parent-and-red.json`。

```sh
node --test --test-concurrency=1 --test-name-pattern='a covered empty definition' tests/semantic/auxiliary-preparation-admission.test.mjs
node --test --test-concurrency=1 --test-name-pattern='cold definition returns before' tests/semantic/auxiliary-preparation-admission.test.mjs
```

第一项RED观测到1次不应存在的original准备；第二项RED等待受控准备失败，未先返回null。
分别保留`empty-definition-red.log`、`cold-navigation-red.log`，对应GREEN也保留。
追加的owner准入前缀、冷同组兄弟、世代切换、scope预算逐片RED/GREEN均在同一证据目录。
较广回归暴露了“不适用组反复准备”的缺陷，`expanded-contracts2.log`保留该RED，
修复后保留合法全局定义的完整URI/range及非法配置的明确错误断言。

语义答案测试通过显式准备通知等待后发送**新请求**；冷响应测试使用原始请求，
直接证明null先于受控准备结束。测试辅助方法不重试错误、不把null合成语义答案，
已有位置/范围、输入安全、取消、原期限与恢复次数断言保留。
原“空定义触发original handoff”的租约测试改由本就要求完整范围的implementation触发，
继续验证实际foreground lease不被迟到后台准备缩小。

## 最终本地验证

- `pnpm check`、`pnpm build`通过；日志为`final-check.log`、`final-build.log`。
- 最终20个文件的公开协议回归**136/136通过，零失败/skip/cancel/todo**，
  日志为`final-public-regressions.log`；完整文件清单/命令见同目录`final-commands.json`。
- 最终构建的实际工程复测及独立审计通过：`photos-scope-verified/{result.json,audit.json}`。
  12项公开请求无错误，5项正常跳转完整URI/range精确，原缺失成员`(44,15)`为`[]`。
  真实编译根仅`[2,3]`，目标Program含87项目源；无original准备，只有一个Worker，正常退出。
- `git diff --check`通过；27个变更/新增手写源与测试文件均不超过500行，最大495行。

没有把此前失败批次或按名称过滤而跳过的测试计为全量通过。

## 实际工程验证的边界

独立LSP使用实际`applications_photos_30k`和API26/ETS26.0.1.130，
诊断脚本保留1GiB磁盘保护、240秒外部观察截止以及超过5000编译根时停止的探针。
5000根只是外部诊断保护，不是新增产品上限。
使用独立私有索引目录并复用前次诊断缓存，不改工程/SDK/日常缓存；不作冷索引或性能比较。
对正常跳转核对完整URI/range，对原缺失SDK成员核对`[]`，并观察真实compiler入口。

尚未将本候选替换到日常Zed安装目录，也未完成Zed连续点击或跨平台验收。
没有宣称解决所有4GiB增长、确认原Worker为OOM，或完成方案2的执行隔离。
本轮没有Rust改动；完整`pnpm check:fast`仍是后续请求合并前的必需门禁。
