# 冷Worker与首次跳转：集成候选核验

用户于2026-12-03授权将已验证的本轮修复提交、通过PR合入GitHub main；不包含部署到日常Zed、
重启用户进程、清理真实缓存或继续尚未开展的性能优化。各先前报告中的“不合并”描述保留其当时阶段含义。

## 范围

- ADR0062：项目/世代准备owner、独立等待者取消、失败及换代后前台补准备；实际prepare1800秒，普通业务30秒，
  posted基线/恢复频率窗口180秒、累计3次恢复等独立约束保持。
- ADR0063/0064：原作用域输入消费及默认已提交输入查询；strict-disk保留物理审计，实际加载/路径/发布守卫保持。
  这些是当前已完成且相互依赖的候选代码，不是等待未来性能工作的占位实现。
- ADR0065：初始化纯派生复用、打开组按需准备及共享；SDK-partial能力边界、当前输入/配置/世代围栏，
  禁止投机准备退回共享根，文件级不适用回执不能缓存到整个模块。
- 对应公开stdio回归、README/架构说明和逐阶段调研/验证报告。各Proposed ADR不因集成自动追认为Accepted。

不提交`.bench`原始证据、构建产物或本地无关`CONTEXT.md`；源工作区已有内容均保留。

## 已完成验证与候选身份

基线`47cad0881969f447ebca3c0ae58f93e9d1fa630f`叠加本轮工作树。
最终`pnpm check:fast`：2026-12-03 08:42:02–10:00:46 UTC，**3052/3052通过，零失败/跳过/取消，exit0**。
1165个源码/测试/脚本/配置输入及全部CJS在完整检查前后无漂移；同Photos到快检的冻结输入完全一致。
输入摘要为`4c8b11eb359d2564a66edb6231a75913752ec794248c30d84efba9e0085d8cf7`：
SHA256(UTF-8 JSON的`{repoPath: fileSha256}`映射，键排序、无空格、默认ASCII转义)。

暂存格式审查另清理两处新增文件的多余EOF空行：`src/semantic/semantic-worker-methods.ts`和
`tests/semantic-worker-methods.test.mjs`各仅删一个空行，没有其他源码差异。
集成输入摘要为`27ac49cb95995e5b59fa6da3c1893deee20dd5949faf7f278838a435e2f33343`，算法同上。
清理后重新构建及对应协议/清单46/46回归通过，零失败/跳过；下列五产物与全量快检/Photos仍逐字节相同。
没有将旧指纹冒称清理后的源码指纹，也没有重跑或覆盖原完整检查。

本批超限迁移债仍明确保留但均未增行：document-store1495→1492、worker-protocol1783→1762、
lsp-call-hierarchy测试3587→3421、worker-protocol测试974→907；已分别提取成员访问、闭合方法词表和独立调用关系职责。

Node20.19.5；OpenHarmony SDK API24/6.1.1.125，项目API20，实际报告仍SDK-partial。
同一隔离Photos：29995生产语义源、Native catalog30000源、30060文件事后清单零差异，24次定义精确，
一语义Worker、零换代/恢复。扩大相关回归230/230通过。不同范围重叠，不相加声称更多用例。

产物SHA256：

| 产物 | SHA256 |
|---|---|
| server | `c42e776bad5e90af153e84c597fb62e15d39758314d6c1113cff5fd6ca5fbe34` |
| semantic Worker | `9b2cb112a9666e88643023d481011b51d0616c9d0a022ccfa084f400687aba6b` |
| reference verifier | `58a313342fcdd0ffd7f109c0aabfa2c7eb990eec101c52bf7b5d9beab788cb61` |
| diagnostic verifier | `83684b56b8b7e023e8c3422acf1446a5b759794d775f8088ca8ccf942aaa4726` |
| Native | `800e66281afb57afe4c129a17923b7778fbd0fbf4cf817d2f591caa4685bc07c` |

原始证据根`.bench/first-navigation-preparation-20261203/`：`full-final7/`、`final-pipeline-b.json`、
`final-result.json`、`photos-public-p2-final5/`。所提`full-final2`实际早已结束且失败/中止，
其证据保留；不能把它写成正在运行或通过。使用后续最终修正版的完整结果，不重跑或覆盖它。

## 保留的限制

最新单轮：项目准备86.48秒，打开至首个答案2.53秒、至首次方法2.72秒；组准备后的方法请求183/331ms，
编辑后首次方法1538ms、撤销772ms。不得把单请求183ms称为完整冷首跳，1秒目标仍OPEN。
500ms继续只是体验目标，不添加新的合并硬门禁。SDK补齐、完整全局引用/重命名及watch失效自动对账等限制未关闭。

真实Zed点击未验收：获准专用profile探针实际启动，但控制接口返回cgWindowNotFound，未部署候选完成30K点击。
协议/组件和完整快检不等于Windows实机、真实UI或正式单会话耐久通过。
本地未执行整套release门禁；PR自动CI独立核对其结果，不拿本地Mac结果替代Linux/Windows CI。
455文件冷目录3秒性能门槛沿用此前用户授权豁免，未豁免其余完整性/正确性检查；快检本身零skip。

详见[首次组实施报告](2026-12-03-first-navigation-preparation-implementation.md)、
[冷准备实施报告](2026-12-02-cold-worker-preparation-implementation.md)及[ADR0065](../adr/0065-first-group-derivation-and-demand-preparation.md)。
