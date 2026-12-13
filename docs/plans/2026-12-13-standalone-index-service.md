# 下一步：独立后台常驻索引服务

状态：**待推进，尚未实现**。用户于2026-12-13要求先记录为下一步任务。
跟踪任务：[GitHub #126](https://github.com/liuhui-code/arkts-language-server/issues/126)。

## 目标

在不启动 Zed、LSP 或语义 compiler Worker 的情况下，独立启动索引服务。
一次启动后保留 native sidecar 和工作区会话，让 CLI、未来 MCP 和其他 AI
持续调用索引及诊断接口，减少每次命令重新启动和打开缓存的成本。

## 当前基础

- [仓库内索引 CLI](../tools/index-cli.md)已有 schema、build、search、exports、references、
  status、doctor、diagnose-log，输出版本化 JSON；每次调用结束会关闭自己的 sidecar。
- native sidecar 已有持续 NDJSON 请求、版本化维护、查询、取消和 shutdown 能力。
- 当前 doctor/status 观察新建的 CLI 会话；离线日志摘要不能证明正在运行的 Worker 状态。
- [当前验证记录](../tdd/index-cli-and-diagnostics.md)包含24项定向通过，以及 Photos30K
  构建180秒超时。后者仍为未闭环问题，不能写成真实项目验收通过。

## 推进顺序

1. 常驻入口：增加候选 `serve` 模式，真实子进程公开协议验证初始化、构建、连续查询和关闭；
   查询复用同一 native 进程和原工作区 owner。保留现有一次性命令与 JSON 合同。
2. 后台生命周期：提供启动、连接、状态和停止的稳定入口；候选命令为
   `start/status/stop`，最终命名、连接方式和平台实现需在该切片确定。
   明确服务实例、workspace/cache 身份、重复启动、陈旧实例记录和异常退出的处理。
3. 常驻诊断：返回实际连接实例的进程/产物身份、维护进度、reader/task 状态、
   最后错误和证据范围；与新建 CLI 会话、离线日志摘要明确区分。
4. 增量与并发：明确磁盘变更交付、重同步、独立请求取消、读取快照和资格失效；
   验证多客户端访问同一服务时不会产生重复 producer 或旧结果发布。
5. MCP 接入：复用稳定契约封装工具调用，验证连接、错误和取消透传；
   直接使用 CLI 的 AI 和 MCP 客户端访问同一索引能力。

## 验收条件

- [ ] 无 Zed/LSP 进程依赖，能独立启动、连接和停止服务。
- [ ] 多次调用复用同一个 native 进程；多个客户端共享明确的 workspace owner。
- [ ] 现有一次性 CLI 的公开回归继续通过，不改变索引事实与 compiler 语义边界。
- [ ] 状态/诊断对应实际连接实例，有稳定版本、错误码、能力发现和进度信息。
- [ ] 输入变更、断线、取消、并发请求、重启及 shutdown 均有公开子进程 RED/GREEN；
  停止后确认实际子进程退出，无遗留任务或伪造成功。
- [ ] 默认限于本机访问；确定连接方式、实例隔离、资源界限和跨平台交付方案。
- [ ] 同身份真实项目记录冷启动、重复查询、编辑后查询、资源和异常恢复；
  保留 Photos30K 超时基线，先诊断瓶颈，不以延长期限代替闭环。
- [ ] 实测 AI 排查任务的耗时、读取文件/内容量和定位正确性，确认索引带来的收益。
- [ ] 合并前通过完整 `pnpm check:fast`；涉及 Rust 时执行 focused cargo test 与 release build。

## 约束与接手

复用已有索引与维护生命周期，不引入第二套索引引擎或绕过 SQLite 私有边界。
索引资格不等于项目语义全局 READY；引用候选不能冒充最终 compiler Locations。
沿用 [ADR0005](../adr/0005-index-proof-trust-boundary.md) 和
[ADR0043](../adr/0043-versioned-file-index-maintenance.md)。
本任务先记录推进范围；传输、命令命名和多客户端调度仍需设计，不能直接标成实现完成。
符号详情、关系查询、故障事件到架构入口的关联可后续另立切片，不混入首个常驻入口验收。
