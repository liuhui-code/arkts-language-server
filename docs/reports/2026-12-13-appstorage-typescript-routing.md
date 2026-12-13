# AppStorage 找不到名称：TypeScript 文件的 SDK 接入边界

状态：已完成独立公开协议对照；未修改编辑器配置或真实项目源码。
用户提供的完整调用为 `AppStorage.setOrCreate('placeholderIndex', -1);`。

后续决定：维护者明确要求 `.ts` 与 `.ets` 均由 ArkTS 扩展处理，当前配置与验证跟踪见
[统一语言路由](../zed-language-routing.md)及[实施记录](../tdd/zed-ts-ets-routing.md)。
下文限定业务路径的建议属于该决定之前的调查，不限制维护者的新要求。

## 证据

当前 Photos30K 磁盘源码中，该完整调用出现于108个 `.ts` 文件，均属 MainAbility 系列，
未发现匹配的 `.ets` 文件。调用参数合法：本地 SDK26 的
`ets/component/common_ts_ets_api.d.ts` 第40行声明 AppStorage，第363行声明
`static setOrCreate<T>(propName: string, newValue: T): void`。

仓库 Zed 扩展的 `languages/arkts/config.toml` 仅关联 `path_suffixes = ["ets"]`；
`extension.toml` 的服务只绑定 ArkTS 语言。用户设置将 SDK 路径配置在
`lsp.arkts-language-server.initialization_options.sdk.path`，没有 `file_types` 覆盖。
Zed 日志确认 Photos 工程启动了已安装的 vtsls；官方文档确认 TypeScript 默认使用 vtsls。

## 公开进程对照

三个独立 Content-Length stdio 会话使用同一条原始调用，完整结果与关闭状态保存在
`.bench/appstorage-20261213/`。驱动为 `probe.mjs` 和 `vtsls-probe.mjs`，
`comparison.json` 独立断言以下结果以及三次正常退出0：

| 输入与服务 | 实际结果 |
| --- | --- |
| Probe.ets → 当前 ArkTS 服务，显式 SDK26 | 诊断为空；AppStorage 定义精确到 SDK 零基39:14–39:24 |
| Probe.ts → 当前 ArkTS 服务，显式 SDK26 | 同样无诊断，定义位置相同 |
| Probe.ts → 当前安装的 vtsls，普通 TypeScript 配置 | `ts(2552)`：Cannot find name 'AppStorage'. Did you mean 'Storage'? |

vtsls 指向的备选 Storage 来自其 TypeScript 的 `lib.dom.d.ts`，不是 ArkUI AppStorage。
普通 TypeScript 上下文没有加载 ArkUI 全局声明；只把 SDK path 配给 ArkTS 服务不会配置 vtsls。
先前的当前构建和已安装 ArkTS launcher 最小复放也均成功，见根目录及 installed/result.json。
这些控制证明服务分流/SDK 环境差异，不声称已经抓取到用户当前 Zed buffer 的诊断报文。
用户尚未给出具体报错文件路径；108个匹配文件不能替代当前 buffer URI/语言/诊断来源的确认。

保留的无效/未完成观察：最初两个 vtsls 驱动只等待诊断、未先触发语义请求，30秒未取得
目标通知，均正常关闭；它们不是产品诊断失败或通过。后续 hover 激活后收到2552，
初版驱动仍只把2304记为 reproduced，故 vtsls-hover/result.json 的布尔值为 false。
最终驱动按明确的2304/2552及 AppStorage 消息分类，重新执行成功，原记录未改写。

## 结论与修复方向

这行代码无需修改。对默认仍由 vtsls 接管的 MainAbility.ts，首先需要解决 ArkTS 工程
业务 `.ts` 的语言/SDK归属，或为 TypeScript 服务完整接入相应 SDK 环境。
当前 ArkTS 服务已经能处理这个 `.ts` 的最小控制，因此可先在 Zed 的语言选择器中
把目标文件设为 ArkTS 验证；长期应提供项目范围的路径关联及交付/回归合同。

候选项目设置为：

```json
{
  "file_types": {
    "ArkTS": ["**/src/main/ets/**/*.ts"]
  }
}
```

该候选尚未写入用户项目或做真实 Zed UI 验证。它只表达项目业务路径归属；
不要把所有项目的 `.ts` 全局交给 ArkTS，也不要用伪造 AppStorage 声明或屏蔽诊断代替 SDK。
只添加某一份 SDK .d.ts 能做局部对照，不能据此宣称完整 ArkTS SDK 接入。
索引 ready 不会给 vtsls 注入声明，本问题也不归 Rust 索引构建成功与否决定。

参考：[Zed TypeScript 服务](https://zed.dev/docs/languages/typescript)、
[文件关联](https://zed.dev/docs/configuring-languages)、
[项目级 file_types 示例](https://zed.dev/docs/languages/ansible#file-detection)。
Context7 查阅了 ArkUI AppStorage 与 Zed 文件关联/服务配置；仓库只读 DeepSeek 调查连接失败，
以上复放和核验由 Codex 本地执行。未改产品代码、SDK、用户工程或 Zed 配置。
