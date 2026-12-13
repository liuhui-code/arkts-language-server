# 索引 CLI 与问题诊断接口

`arkts-index` 是现有 Rust 索引 sidecar 的一次性命令入口。无需启动 Zed、LSP、
SDK 或语义 compiler Worker；索引、解析、持久化和资格判断仍由现有 sidecar 拥有。
本接口适合脚本和后续 MCP 封装。当前交付为仓库内 CLI，尚未加入可移植安装包。
下一步已记录为[独立后台常驻索引服务](../plans/2026-12-13-standalone-index-service.md)，
状态为待推进；`serve/start/stop` 尚不是当前 CLI 命令。

## 运行与发现

要求 Node.js 20+，并构建本机 sidecar：

```sh
cargo build --locked --package arkts-index-sidecar --release
node scripts/index-cli.mjs schema
```

Unix 也可执行 `./bin/arkts-index schema`。Windows 使用上面的 Node 入口。
`schema` 无需 native 产物，返回命令列表、JSON inputSchema、统一 outputSchema、
副作用提示、语义边界和退出码。所有命令 stdout 仅输出一行 JSON；运行日志去 stderr。

每次调用接受一个 JSON 对象，可通过 `--input JSON` 或关闭后的 stdin 提供。
入口拒绝未知命令、未知字段和非法类型。stdin 上限 1 MiB。
`--sidecar PATH` 覆盖 `ARKTS_INDEX_SIDECAR_PATH`，默认使用仓库的
`target/release/arkts-index-sidecar[.exe]`。不经过 shell 拼接执行。
`--timeout-ms N` 默认为 30000，允许 1..1800000；native 调用共用一个绝对期限，
超时退出码为 3。命令结束等待 shutdown 和物理关闭，必要时终止自己的子进程。

## 索引命令

| 命令 | 必填输入 | 结果 |
| --- | --- | --- |
| `build` | workspaceRoot、cacheDirectory | versioned maintenance 的实际 terminal 和 qualification |
| `search` | 上述字段、query | 符号、URI、零基 UTF-16 range、generation、completeness |
| `exports` | 上述字段、query | 导出符号及其索引元数据 |
| `references` | workspaceRoot、cacheDirectory、declarationUri、declarationPosition | 词法候选文件及完整性元数据 |
| `status` | workspaceRoot、cacheDirectory | data、maintenance task、reader 三种状态 |
| `doctor` | workspaceRoot、cacheDirectory | 上述状态、health、native 路径和 SHA256、Node 版本 |
| `diagnose-log` | logFile、pid | 有界离线日志证据摘要 |

所有 native 命令都要求显式 `cacheDirectory`。建议真实项目反馈使用独立缓存，
避免和日常编辑器的维护 owner 争用；初始化本身可能创建缓存元数据。
CLI 不编辑工程源码，也不删除缓存。`doctor/status` 观察的是它新建的 CLI 会话，
不是正在运行的 Zed worker；`doctor.ideSession` 明确为 `not-observed`。

```sh
node scripts/index-cli.mjs build --timeout-ms 180000 --input \
  '{"workspaceRoot":"/absolute/project","cacheDirectory":"/absolute/feedback-cache"}'

node scripts/index-cli.mjs search --input \
  '{"workspaceRoot":"/absolute/project","cacheDirectory":"/absolute/feedback-cache","query":"Photo","limit":20,"reconcile":true}'

node scripts/index-cli.mjs doctor --input \
  '{"workspaceRoot":"/absolute/project","cacheDirectory":"/absolute/feedback-cache"}'
```

`build.force` 默认为 false。`search/exports/references` 支持 `limit`（1..1000，默认100）
和 `reconcile`（默认 false）；`search` 还支持 `excludedUris`（最多256项）。
`references.declarationPosition` 为 `{ "line":0, "character":13 }`。
更深的 source-resolution/overlay/class-binding 协议暂未作为本版 CLI 参数提供。

重开缓存不会自动获得当前磁盘资格。默认查询可以返回旧存储事实，必须保留其
`completeness: stale` 和空 qualification；需要当前输入核对时显式 `reconcile:true`。
这会先完整维护，再在同一 native 会话查询。维护失败或未取得当前完整资格时返回错误。
一次扫描资格不承诺发现返回后未通知的磁盘变化。

索引 ready/qualification 只表示索引事实的资格，不表示项目语义全局 READY。
`references` 不是经过 compiler 验证的最终引用 Locations，不能据此修改或重命名源码。
边界沿用 [索引证明合同](../adr/0005-index-proof-trust-boundary.md) 和
[版本化维护合同](../adr/0043-versioned-file-index-maintenance.md)。

## 离线问题诊断

```sh
node scripts/index-cli.mjs diagnose-log --input \
  '{"logFile":"/absolute/server.log","pid":42057,"maxBytes":1048576}'
```

只读指定日志文件的有界尾部（默认1 MiB，最大16 MiB），只汇总指定 PID。
同一 PID 的后续 `server.started` 开始新的观测会话。输出包括 worker 启动数、watchdog
失败数、恢复完成数、错误数、末次/峰值观测 RSS、最多100条生命周期事件。
事件只输出允许的结构字段，不输出源码、自由文本 message、整个请求或原始日志行。

输出另列遗漏字节、损坏完整行、尾部未完成行、读取期间文件变化、是否观察到会话启动，
以及 evidenceComplete。单个文件完整不代表完整现场；轮转文件不自动拼接。
无匹配 PID 时结论为 `no-matching-records`；任何情况下 workerLiveness 都为 `unknown`。
内存下降、没有新日志和离线记录都不足以证明 worker 已退出或仍然存活。

## 稳定输出与 MCP 封装

```json
{"schemaVersion":1,"command":"search","ok":true,"result":{"items":[],"servedGeneration":1,"completeness":"stale","qualification":null}}
```

示例省略了原生结果中额外的 snapshot/format 字段；实现保留 native 返回的资格和元数据。
错误格式为 `{"schemaVersion":1,"command":"search","ok":false,"error":{"code":"invalid_input","message":"..."}}`。
退出码：0成功、1运行/协议/索引错误、2输入错误、3超时；取消返回 `cancelled` 错误及退出码1。
native 错误另带有界 `error.evidence`：本次 CLI 子进程 PID、最后请求方法以及最后一份
维护进度计数/验证阶段。它不输出原始事件、文件 URI 或自由文本消息；没有观测时为 null。
业务错误保留 native code，不将 unsupported/incomplete 词法结果改写成 compiler 成功。

MCP 封装读取 `schema`，将每个命令的 inputSchema 用于工具输入；固定命令名，
通过 stdin 传 JSON，解析唯一 stdout envelope，并将 stderr 留作本地运行日志。
`annotations.readOnlyHint` 对 native 操作保守为 false（初始化可写元数据，查询也可要求 reconcile），
对 schema/离线日志摘要为 true。封装应同时检查退出码和 ok，保留索引完整性与诊断限制。
本版不实现 MCP server，不改变现有 sidecar NDJSON v1，也不增加第二套索引引擎。

## AI 反馈闭环

1. 记录用户动作、预期、实际现象、发生时间/时区和 PID；先保留原始证据，再考虑重启。
2. 运行离线诊断，记录文件是否截断/轮转。根据症状选择独立缓存构建、查询或 doctor。
   doctor 身份属于复放进程，不能冒充原 Zed 进程身份；原产物身份仍需另外保存。
3. 将证据关联到 [架构边界](../architecture.md)：符号/候选查询归索引层，
   compiler、overlay、取消和恢复归语义/LSP owner，客户端行为归 Zed 适配边界。
4. 下一 AI 先提出可证伪的原因，用真实公开协议最小复现，再写 RED、最小修复和 GREEN。
   缺少证据写 unknown，不靠提高期限、丢文件或放宽答案断言闭环。
5. 用相同源码、SDK、Node、受测产物和动作序列重跑真实项目；分别记录功能、时延、资源、
   协议与真实 UI 结果。失败、保护中止和未执行保持可见。
6. 请求合并前执行 `pnpm check:fast`，适用 Rust 检查照旧。安装后核对实际运行产物，
   复验原用户动作，再将用例纳入长期回归；测试通过不等于日常安装和 UI 已通过。

每个问题的接手记录至少含：症状与时间、PID、源码/SDK/产物身份、原始证据路径、
摘要及其限制、相关 owner/ADR、最小复放命令、RED 父版本、精确 GREEN 命令与结果、
同身份真实项目复验、实际安装/UI 状态、尚未确认的问题。
仓库代码可依 AGENTS.md 发给 DeepSeek；真实项目源码和未脱敏日志不随本授权自动外发。
