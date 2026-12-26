# dsh-proxy-pro

> [!IMPORTANT]
> **本 fork 已冻结，不再新增功能或发版（2026-12-27）。** 上游 [yanglaofish/dsh-proxy-pro](https://github.com/yanglaofish/dsh-proxy-pro) 已恢复维护，DSH 0.3 用户请改用上游 npm 包 `@yanglaofish/dsh-proxy-pro@3`；安装与更新见[上游 README](https://github.com/yanglaofish/dsh-proxy-pro#readme)。上游 3.x 已包含对应的面板鉴权与路由诊断修复，并新增简单规则代理等能力。
>
> 现有源码 `link:` 安装仍可继续使用，但不再跟随上游更新；新问题与 PR 请提到[上游 issue](https://github.com/yanglaofish/dsh-proxy-pro/issues)。

`@reroll24/dsh-proxy-pro` 曾是 [yanglaofish/dsh-proxy-pro](https://github.com/yanglaofish/dsh-proxy-pro) 2.0.4 的个人维护 fork，面向 DeepSeek Harness（DSH）0.3 线，同时保留 0.2 线的兼容路径；最后一个版本为 `v2.0.5-reroll24.3`。

它是一个 DSH 代理管理器：启用后把运行时出站流量统一路由到 Windows 系统代理或自定义 HTTP 代理，覆盖模型请求、`web_search` / `web_fetch`，以及通过环境变量跟随的子进程；同时提供会话头部一键开关、设置页「代理配置」、按 URL 的路由诊断和四个 agent 工具。

已验证运行时：DSH `0.3.0-rc.5`。本 fork 未发布到 npm；包名与上游不同，适合以源码 `link:` 方式安装与维护。

## 功能

- **会话头部胶囊**：显示「代理 · ON system」「代理 · ON custom」或「代理 · OFF」，点击切换总开关；状态来自宿主配置，不依赖定时轮询。
- **设置 → 代理配置**：查看生效地址、模式、直连名单，编辑自定义代理地址与 `NO_PROXY`，并对单个 URL 做代理/直连双通道诊断。
- **模型侧工具**：
  - `proxy_status`：查看当前代理状态、生效地址、直连名单与来源。
  - `proxy_set`：开启或关闭整个运行时的代理。
  - `proxy_test`：诊断单个 URL 的路由与连通性，给出代理/直连结论及修复建议。
  - `proxy_config`：读取或修改 `enabled`、`mode`、`customUrl`、`noProxy`，支持只传子集。

## 安装与更新（从源码）

在 DSH profile 中使用 `link:` 依赖指向本仓库即可安装。例如在 profile 的 `package.json` 中声明：

```json
"@reroll24/dsh-proxy-pro": "link:<指向本仓库的绝对路径>"
```

profile 的 `dsh.profile.bundles` 需要包含 `@reroll24/dsh-proxy-pro`，`cordis.patch.yml` 中对应插件行的 `name` 也使用该包名。`desktop` profile 由 DSH Desktop 管理，普通终端执行 `dsh plugin --profile desktop add ...` 会被拒绝；请通过桌面端插件管理操作，或按上述结构维护 profile 清单。

更新源码后，在 DSH 中触发插件重载或重启 DSH Desktop 即可。该 fork 在 DSH `0.3.0-rc.4` 上验证过宿主热加载。若从上游包切换过来，**必须保留相同的插件行 id `dsh-proxy-pro` 和原有 `config`**，否则可能回到默认的关闭状态，导致模型请求无法走代理。

## 配置

配置位于 profile 的 `cordis.patch.yml` 里 `id: dsh-proxy-pro` 的插件行，而不是 `settings.yaml`：

```yaml
- id: dsh-proxy-pro
  name: "@reroll24/dsh-proxy-pro"
  config:
    enabled: true
    mode: custom          # system | custom（none 仅用于解析旧配置残留）
    customUrl: http://127.0.0.1:7897
    noProxy: localhost,127.0.0.1,::1
    systemPollMs: 30000
```

`enabled`、`mode`、`customUrl`、`noProxy` 可在运行中修改并立即生效；`systemPollMs` 仅在插件初始化时读取，修改后需要重载。`system` 模式会跟随 Windows 注册表中的系统代理并合入其 `ProxyOverride`，`custom` 模式只使用自己的地址与直连名单。状态输出会隐藏代理地址里的认证信息，但配置本身保留完整值。

## 技术要点

- **单一传输通道**：环境变量、全局 dispatcher 与 `dsh-http-proxy` 策略统一由 `installProxyFromEnvironment()` 安装，代理策略本身不直接操作 undici；路由诊断使用宿主同一份 undici 副本，避免实例错版。
- **宿主 undici 通过 peer 依赖获取**：`undici` 声明在 `peerDependencies`（`>=7.0.0 <9.0.0`），DSH 对 `link:` 插件才会把 `import('undici')` 路由到宿主安装的同一份副本（当前已验证 `8.12.4`）。不要另装一份 undici；profile 里的 `undici@7.30.3` 与宿主副本不同，混用会导致 dispatcher 不匹配或诊断通道不可用。
- **幂等同步**：`sync()` 比较生效状态键，状态未变只刷新快照，不重装 dispatcher；`/status` 拉取会触发一次幂等刷新，`system` 模式另有 30 秒轮询跟随系统代理变化。
- **DSH 0.3 面板准入**：`webServer` 路由在框架完成鉴权后会传入已认证的 `peer`，插件直接信任该结果；仅在旧版宿主没有 `peer` 时回退到旧的手工围栏。
- 更详细的模块划分、数据流与 API 边界见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 开发与测试

需要 Node.js 24（推荐使用 DSH 自带的 Node 24 运行时）。

```sh
# 语法检查
node --check lib/index.js lib/client.js lib/proxy-core.js

# 基础测试（找不到真实 dsh-tools 时跳过 2 项运行时校验）
npm test

# 用 DSH Desktop 自带运行时跑完整 81 项
npm run test:dsh
```

`test:dsh` 默认查找 `%LOCALAPPDATA%\Programs\DeepSeek Harness\DeepSeek Harness.exe`，也可以用 `DSH_DESKTOP_EXE`（或 `DSH_NODE_EXECUTABLE`）与 `DSH_TOOLS_MODULE` 指定路径；它只把 Electron 当作 Node 运行测试，不启动或修改 profile。找不到真实 `dsh-tools` 运行时的时候，`npm test` 会跳过依赖它的真实编译器/严格输出校验用例，其余单元测试照常执行。

在装有 DSH Desktop 的 Windows 上，还可以运行真实内核冒烟（隔离进程，不修改当前 profile）：

```powershell
node scripts/verify-desktop-runtime.mjs "$env:LOCALAPPDATA\Programs\DeepSeek Harness"
```

该脚本通过真实 `HostConnectionService.admit()` 把已认证的 `peer` 交给面板路由，验证 DSH 0.3 的面板准入，同时覆盖启动首请求经认证代理、回环地址直连、双进程共用代理、关闭一方不影响另一方以及状态脱敏。

现行说明以本 README 与 `docs/ARCHITECTURE.md` 为准。

## 目录

- `lib/index.js`：宿主侧 Cordis 插件。
- `lib/client.js`：浏览器侧模块，提供头部胶囊与设置页。
- `lib/proxy-core.js`：不依赖 DSH 的纯逻辑层。
- `lib/tool-schemas.js`：四个工具的参数与输出 Schema。
- `cordis.patch.yml`：bundle 的插件行声明。
- `test/`：逻辑层、宿主生命周期、清单兼容与工具输出合同测试。

## 许可与来源

MIT。基于 `yanglaofish/dsh-proxy-pro` 2.0.4（MIT）修改，上游版权与许可保留在 [LICENSE](LICENSE)。
