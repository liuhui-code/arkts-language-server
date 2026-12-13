# Zed：.ts 与 .ets 统一交给 ArkTS 扩展

父提交：`076a68230a2c4c1faded744da32312824527ec44`，保留当前 CLI 等未提交工作。
用户明确要求两种后缀都使用 ArkTS 扩展，授权范围包含现有 `.ts` 的语言归属。
背景为 [AppStorage 诊断对照](../reports/2026-12-13-appstorage-typescript-routing.md)。

## RED / GREEN

本地证据目录：`.bench/ts-ets-routing-20261213/`。

1. 原 `node --test tests/zed-adapter.test.mjs` 为6/6，保存在 characterization.log。
2. 将公开扩展注册断言改为同时包含 ts/ets，suffix-red.log 实际失败：只有 ets，缺少 ts。
3. config.toml 注册 `["ets", "ts"]`，suffix-green.log 为6/6；扩展描述同步说明两个后缀。
4. 增加真实 child/Content-Length stdio 表征：同一会话分别打开 `.ets` 和 `.ts`，
   使用用户原始 AppStorage 调用，断言诊断为空、定义精确落到所选 SDK 的 AppStorage 声明。
   protocol-green.log、最终 protocol-final.log 均为7/7。
5. 本机 file_types 原先无显式 ArkTS 覆盖，local-settings-red.log 记录缺口。
   添加 `file_types.ArkTS = ["ts", "ets"]` 后重新解析验证，local-settings-green.log 通过。
   写入前对原设置做 SHA256 比较，并比较移除新增键后的所有配置值与原设置一致。
   本地备份保留在同一被忽略的证据目录，不提交或外发用户设置。

## 变更范围

扩展继续只有一个 ArkTS 语言与原 `arkts-language-server`，没有附加第二个语义服务。
双后缀注册表明支持范围；显式 file_types 解决与 Zed 内置 TypeScript 对 `.ts` 的选择冲突。
本机 SDK 选择保持原值。使用方式见 [统一语言路由](../zed-language-routing.md)。

## 验证

```sh
node --test --test-concurrency=1 tests/zed-adapter.test.mjs tests/zed-query-gate.test.mjs tests/local-delivery-config.test.mjs tests/windows-zed-local-install.test.mjs
```

focused.log：**21/21 PASS**，零 fail/skip/cancel/todo；`pnpm check` 和 `git diff --check` 通过。
没有 Rust 源码改动。`pnpm zed:install` 成功，期间 native sidecar 与 WASM 扩展的 release 构建通过。
完整 `pnpm check:fast` 未执行，本记录不是合并门禁或完整 Photos30K 功能/性能验收。
变更手写源码/测试均低于500行；原有超限文件未修改。

## 本地交付与实际会话

已核对受管理安装产物与受测 dist 哈希一致，installed-identity.json 保存身份：

- runtime：`0.1.0-local-beta.1-63ef9c256417e563fc25df53116669d85c6611b83f05cdd45bde9359586eccf0`。
- extension：`694b3a1d6043ab32e30212f37566feda72e932c36dc0fe5fe424568a0c7301e2`。
- server SHA256：`3e027cea5cac693ba5c240b931db31e827d583895cb434679c8ff6bea8aec2b5`。
- Worker SHA256：`e142b636d5417fa159d2340199b6aa0ef9f254b67aa971be7f39f98f5c6e6396`。

真实 Zed 中已查看 MainAbility__copy_006.ts 与 PickerUIExtensionAbility__copy_009.ets，
两者状态栏均实际显示 **ArkTS**。未保存、关闭或修改用户源码；只切换已有标签页和命令面板。
扩展重载在本地17:06:06停止旧服务及 vtsls 等关联服务；当时的 No problems 不是诊断通过证明。
通过 Zed 的 `editor: restart language server` 启动新 ArkTS 会话：17:08:52启动，
新父进程 PID72736、Zed server id13；日志确认重放 `.ets` 及 Constants.ts 等输入。
初始项目准备随该新会话重新执行；其最终状态需另看现场日志，不把路由成功等同全局 READY。

## 委派与审阅

DeepSeek v4-pro 完成只读配置/测试审阅，确认只加后缀不足以证明 Zed 的语言选择，
且未修改文件、未运行测试。Codex 审阅后实施显式关联、公开协议回归、本地安装与 UI 核对。
没有提交、推送或合并。
