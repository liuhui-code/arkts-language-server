# Zed 中统一使用 ArkTS 处理 .ts 与 .ets

维护者于2026-12-13明确要求：`.ts`、`.ets` 都使用 ArkTS 扩展。
扩展的 ArkTS 语言注册这两个后缀，统一使用 `arkts-language-server` 和 ArkTS SDK 配置。

Zed 内置 TypeScript 也注册 `.ts`。要明确选择 ArkTS，在 Zed 设置中合并：

```json
{
  "file_types": {
    "ArkTS": ["ts", "ets"]
  }
}
```

保留现有的其他设置和文件类型关联。SDK 配置仍属于同一个服务：

```json
{
  "lsp": {
    "arkts-language-server": {
      "initialization_options": {
        "sdk": { "path": "/absolute/openharmony" }
      }
    }
  }
}
```

运行 `pnpm zed:install` 更新受管理扩展后，在 Zed 中检查 `.ts`、`.ets` 的语言标识都为
ArkTS、附加服务为 ArkTS Language Server。扩展注册测试只证明发布了两个后缀，
公开 LSP 测试只证明服务处理两种输入；真实编辑器选择仍需检查文件关联与实际会话。

`AppStorage.setOrCreate('placeholderIndex', -1);` 应加载 SDK 中的 AppStorage 声明。
若名称仍无法解析，记录具体 buffer URI、语言、诊断来源与 SDK 身份，再沿
[问题诊断记录](reports/2026-12-13-appstorage-typescript-routing.md)的对照继续定位。

参考：[Zed 文件类型设置](https://zed.dev/docs/reference/all-settings#file-types)。

华为工具链可按工程接入。见 [Zed DevEco CLI 配置](../editors/zed/deveco-lsp.md)。
