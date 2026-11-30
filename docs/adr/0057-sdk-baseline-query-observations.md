# ADR0057：SDK 投影基线显式复用查询阶段观察

- 日期：2026-11-28。
- 状态：Proposed；用户已授权实施，独立审阅/合并尚未发生。
- 关联：ADR0036、0037、0044、0045、0055、0056，NAV-REPEAT-001。
- 父版本：518d0c233b7286b56d5d90786e39b8ca3625e465，承接未提交候选，不替换其他工作。

2026-11-28验证续记：公开新接口query原始读取15→0，legacy仍15，独立final仍每原fact读取一次。
raw重建准入/请求外/最终拒绝变化单元通过。组合M3规模1152/1152、Photos24/24精确，
但普通时延没有稳定整体改善；本ADR未关闭成员/边界完整证明成本，也没有因授权而改为Accepted。
SDK4608组合准备等待失败及相邻L/M3独立通过均保留；最终完整检查M3-r2进行中。

## 问题与证据

图的 roots/proof 和独立全局派生调用 SDK baseline capsule 的 raw `current()`。
它是原始配置事实的独立资格检查，不自动参与请求阶段的元数据观察复用。
隔离公开 LSP 的热查询测得 baseline 3 次、其内部 lstat 99 次：prepare/query/final 各 33 次。
计数只覆盖 capsule 内实际调用，不能与其他包含区间相加，也不代表真实 Photos 的收益。
公开回归新增断言 RED 为 query 原始事实读取 15≠0；原最终读取/返回位置不变。
原始证据：`.bench/proof-cost-followup-20261128/` 的 baseline-capsule、projection-baseline 日志。

## 决定

1. 保留 `RetainedConfigurationProof.current()` 的独立 raw 行为，供源码重建准入、缓存/index 等旧消费者使用。
   不全局改写这个方法，不改变原始资格、来源归属或 loaded fact。
2. 证明生产者提供可选 `observeCurrent()`。只由交互图的 SDK 投影消费者选择使用。
   它比较同一份不可变原始 facts，prepare/query 复用现有请求观察缓存；不缓存有效性答案。
   未提供新能力的旧/第三方证明原样调用 `current()`，不得推断其事实闭合。
3. final 调用新方法仍逐项 raw `lookupIdentity`，不借用其他最终观察、不依赖其执行顺序。
   请求外同样 raw。保留边界 checkpoint；原图/绑定/输入版本与 owner 的最终检查不移除。
4. 使用现有请求局部缓存、32MiB 元数据计费和溢出 raw fallback，不新增跨请求缓存、管理器或期限。
   原加载前后 guard 不使用观察复用。路径、模式和原期望身份保持完整，不能删除真实路径校验。
5. capsule 仍仅持有 frozen facts 和原捕获有效性，不持有 Program、AST、resolver、witness 或历史请求。
   请求结束释放观察；不同请求不能继承上次的物理身份。

## 与历史 ADR 的关系及替代方案

- 保留0036重建准入独立验证和原 source/config provenance，0037租约内新 final union。
- 保留0044原始读集及生命周期、0045有界元数据和正确性 fallback；0055没有通用 final memo。
- 0056消除同一原绑定的重复图步骤，本项针对不同的 SDK baseline 调用点，分别验证、不强行归同根因。
- 否决把所有 `current()` 变成缓存入口：会改变重建准入/索引等资格边界。
- 否决跨请求 bool 缓存或仅 watch 失效：不能证明未通知磁盘替换的新鲜度。
- 暂不合并 final：缺少原观察顺序、独立证明消费的额外依据，收益不足以承担合同扩张。

## 验收与风险

- 真实 child/framed-stdio：同输入第一次/热态精确结果；新生产者 query 不重复 raw 读取，legacy 仍 raw。
- 每个原最终事实仍实际读取一次；SDK/配置未通知变化、final 中替换必须拒绝旧结果。
- 单元刻画：请求内 `current()` 仍能看见刚改变的磁盘，`observeCurrent()` 不外泄，最终注册者独立拒绝变化。
- 原 source-reset、owner dispose、SDK相对路径、取消、失败重试回归及最终 check:fast。
- 普通计时与插桩分离；只报告已测收益，不从调用次数推导毫秒数或宣称全项目成本已消失。
- 完整成员和真实依赖仍需原完整性证明；SDK partial、UI/Windows/正式耐久缺口不由本项关闭。

## 回滚边界

可单独撤回新可选能力及4个交互调用点，全部回到原 raw 路径；与0056及源码删除恢复修复独立。
无配置、schema、缓存格式或阈值迁移，无部署/合并授权。
