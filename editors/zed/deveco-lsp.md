# Use DevEco CLI with Zed

The ArkTS extension can run Huawei's DevEco CLI for a project using its existing
language-server override. This is an opt-in configuration for ArkTS `.ets`
files. DevEco CLI owns project indexing, diagnostics, and navigation.

## Prerequisites

- Install this repository's ArkTS extension in Zed.
- Install [DevEco CLI][deveco-cli] and the DevEco Studio SDK or Command Line
  Tools that support `serve lsp --arkts` on your platform.
- Use the Node version required by your installed DevEco CLI. The stable
  CLI used for the initial integration was `1.3.1-stable`.
- Keep a local copy of [deveco-lsp.mjs](deveco-lsp.mjs). It uses only Node
  built-ins.

Run `npm root -g` to find the installation directory if you installed DevEco
CLI globally. Inside `@deveco/deveco-cli`, read the `bin.devecocli` field in
`package.json` for the JavaScript entry. For example, `1.3.1-stable` uses
`dist/cli.js`. Pass the full path to that file on every platform. On Windows,
Zed starts `node.exe` and Node starts this entry directly, so the npm
`devecocli.cmd` launcher is unnecessary.

## Project settings

Merge this into the ArkTS project's `.zed/settings.json`. Replace the example
paths with absolute paths on your own machine. The `ArkTS` language name is
the name registered by this repository's extension.

```json
{
  "languages": {
    "ArkTS": {
      "document_symbols": "on"
    }
  },
  "lsp": {
    "arkts-language-server": {
      "binary": {
        "path": "/absolute/path/to/node",
        "arguments": [
          "/absolute/path/to/arkts-language-server/editors/zed/deveco-lsp.mjs",
          "/absolute/npm/root/@deveco/deveco-cli/dist/cli.js",
          "--project-path",
          "/absolute/path/to/arkts-project"
        ],
        "env": {
          "DEVECO_CLI_CLT_PATH": "/absolute/path/to/command-line-tools"
        }
      },
      "initialization_options": {
        "sdk": "/absolute/path/to/command-line-tools/sdk/default",
        "sdkPath": "/absolute/path/to/command-line-tools/sdk/default",
        "ohosSdkPath": "/absolute/path/to/command-line-tools/sdk/default/openharmony",
        "hmsSdkPath": "/absolute/path/to/command-line-tools/sdk/default/hms"
      }
    }
  }
}
```

On Windows, use paths such as `C:/Program Files/nodejs/node.exe` and
`C:/DevEco Tools/command-line-tools` in the same fields. A path goes in a
single JSON string even when it contains spaces. If using DevEco Studio
instead of Command Line Tools, point `DEVECO_CLI_STUDIO_PATH` at the
installation and adjust the SDK paths accordingly.

Open an `.ets` file in the project. Use Go to Definition on a known call
site, open the file Outline, then open Call Hierarchy on a method for which
you know one caller. If necessary, run **editor: restart language server**
from Zed's command palette after changing settings.

## Compatibility behavior

The adapter forwards framed LSP messages to `devecocli serve lsp --arkts`.
Its only default adjustment is to add missing `documentSymbolProvider` and
`callHierarchyProvider` fields to a successful initialization response.
DevEco CLI `1.3.1-stable` answered those requests in a local integration
test but omitted those capability fields. Any explicit capability values
remain authoritative.

For a large workspace, you can add `"--no-workspace-diagnostics"` immediately
after the script path in `arguments`. It suppresses editor polling for
workspace-wide diagnostics when DevEco advertises diagnostic options.
Per-document diagnostics remain available. Adjust
`NODE_MAX_OLD_SPACE_SIZE` in the inherited DevEco CLI environment only if
the workspace needs a different heap budget.

The Windows and Linux CI jobs exercise the adapter through a real child
process with a synthetic DevEco peer. They verify launch, protocol behavior,
and clean shutdown. Testing the installed Huawei SDK and navigating a real
project on those hosts is a separate check.

[deveco-cli]: https://developer.huawei.com/consumer/cn/doc/doccenter-deveco-studio/ide-deveco-cli-options/
