# 架构说明

本文描述 `@reroll24/dsh-proxy-pro` 当前实现（基于上游 2.0.4 加 0.3 兼容改动），面向维护者。

## 组成

- **宿主侧** [`lib/index.js`](../lib/index.js)：原生 ESM 的 Cordis 插件，随 DSH 主进程运行。注入 `tools`、`systemPrompt`、`settings`，负责代理策略、配置持久化、工具、系统提示与 HTTP 面板接口。
- **客户端侧** [`lib/client.js`](../lib/client.js)：手写的 `__ModuleLoader__` 模块，用 `react.createElement`，无构建步骤。模块 id 必须等于包名 `@reroll24/dsh-proxy-pro`。它注册两个插槽：
  - `conversation.session.header.utilities`：头部代理胶囊；
  - `settings.section`：设置页「代理配置」。
- **纯逻辑层** [`lib/proxy-core.js`](../lib/proxy-core.js)：零 DSH 依赖，包含配置解析、代理状态推导、`NO_PROXY` 合并、Windows 注册表读取解析、探测结果分类与状态摘要。
- **工具 Schema** [`lib/tool-schemas.js`](../lib/tool-schemas.js)：四个工具的参数与输出声明。
- **组合声明** [`cordis.patch.yml`](../cordis.patch.yml)：插入 `id: dsh-proxy-pro`、`name: @reroll24/dsh-proxy-pro` 的插件行。用户配置覆盖来自 profile 的 `cordis.patch.yml`，修改时应保留行 id 与 `config`。

## 配置与生命周期

`Config` 的 `enabled`、`mode`（`system` / `custom`，`none` 仅兼容旧配置）、`customUrl`、`noProxy` 标记为 `volatile()`，可在运行中读写；`systemPollMs` 只在初始化时读取。宿主兼容两代设置接口：旧版 `settings.register()` 命名空间；DSH 0.2+ 的 `settings.update(entryId, patch)` + volatile 值读取，并监听 `settings/document-updated` 与 `loader/volatile-update` 触发 `requestSync()`。

`apply()` 的主要步骤：

1. 建立配置读取与 `sync()` 内核。
2. 注册四个工具与系统提示状态段。
3. 通过 `ctx.inject(['webServer'], …)` 晚绑定注册 `/dsh-proxy-pro/api` 前缀路由。
4. `system` 模式且启用时启动 30 秒轮询，只有注册表事实变化才触发同步。
5. 登记清理逻辑：停止轮询，恢复策略（disposer 后台排空连接池，不阻塞卸载），最后 `await requestSync()` 应用首次配置。

## 代理传输内核

`sync()` 先由 `resolveProxyState(config, systemProxy)` 推导生效状态：`system` 模式读取 Windows `reg.exe` 的 `ProxyEnable` / `ProxyServer` / `ProxyOverride`，`custom` 模式使用用户地址与自己的直连名单。回环地址 `localhost`、`127.0.0.1`、`::1` 始终在 `NO_PROXY` 前部；系统 `ProxyOverride` 只在 `system` 模式并入。

同步以 `effKey`（active / URL / http / https / noProxy / reason）幂等：键未变只刷新快照并发出状态；键变化才移除旧策略并调用 `installProxyFromEnvironment(envLike)`。该调用统一管理进程环境变量（`HTTP_PROXY`、`HTTPS_PROXY`、`ALL_PROXY`、`NO_PROXY` 及小写形式）、全局 undici dispatcher 以及 `dsh-http-proxy` 的模块级策略，因此模型请求、`web_search` / `web_fetch` 与 spawned 工具走同一出口。代理策略本身不直接操作 undici；路由诊断使用同一份宿主 undici 副本。从未启用过的初始 OFF 状态不触碰现有传输。

## 面板 API 与准入

宿主在 `webServer.register({ kind: 'prefix', path: '/dsh-proxy-pro/api' })` 上提供：

- `GET /status`：幂等 `requestSync()` 后返回状态摘要；
- `GET /route?url=…`：代理 / 直连双通道诊断；
- `POST /toggle`：切换 `enabled`；
- `GET /config`、`POST /config`：读取或校验并保存可编辑字段。

**DSH 0.2.3+ / 0.3 准入**：`webServer.register` 的 handler 接收 `(req, res, peer)`。框架默认鉴权后才会调用 handler 并传入已认证的 `peer`；有 `peer` 时插件信任框架结果。没有 `peer` 时才回退 `denyIfUntrusted()`：有旧版 `connection.requestRejection()` 就调用它；完全没有 `connection` 时使用 loopback + Origin + `sec-fetch-site` 的同源围栏；其余情况 fail-closed 返回 403。这个边界是本 fork 修复「代理实际工作但头部显示 OFF」的位置。

客户端模块持有单例 store：挂载时请求 `/config`，写入走 `POST /config`，状态与诊断分别读 `/status`、`/route`。头部胶囊与设置页共享同一份快照；胶囊状态由配置驱动，点击时先做乐观更新再以宿主返回为准。

## 工具与诊断

`proxy_status`、`proxy_set`、`proxy_test`、`proxy_config` 均注册在宿主 `ctx.tools`，执行前调用幂等 `requestSync()`。诊断区分按当前策略探测与强制代理 / 强制直连探测，`HEAD` 返回 404/405 或任一 5xx 时回退 `GET`，以 `GET` 结果为最终判定；每次探测都会取消未读取的响应体。5xx 保留各状态码的常见原因，但不把错误来源归给目标或代理：仅凭状态码时标为「来源待确认」，并对 407/NTLM、网关错误、DNS/连接失败等给出分类与可行动提示。`dsh-http-proxy` 的策略与探测使用应用内同一份 undici，避免多实例 dispatcher 冲突。

## 兼容边界

- 包 `peerDependencies` 对 `dsh-http-proxy`、`dsh-settings`、`dsh-system-prompt`、`dsh-tools` 声明 `>=0.2.0-rc.2 <0.4.0-0`；已验证 `0.2.0-rc.2`、`0.3.0-rc.4` 与 `0.3.0-rc.5`。`@deepseek-ai/cordis` 为 `^4.0.0`，`@deepseek-ai/schemastery` 为 `^3.18.0`。
- `undici` 必须声明在 `peerDependencies`（`>=7.0.0 <9.0.0`）：DSH 0.3 的链接插件解析器只把 peer 清单里声明的包路由到宿主安装副本，否则 `import('undici')` 会 `ERR_MODULE_NOT_FOUND`，路由诊断两条强制通道都会报「undici 未能加载」。DSH 0.3.0-rc.5 提供 `undici@8.12.4`，不要使用 profile 里的 `undici@7.30.3`。
- 客户端清单 `dsh.client.inject` 为 `ui-slots`、`ui-settings`、`ui-conversation` 三个界面模块；浏览器插件自身 `inject` 只要 `slots`。
- 重命名包时必须同时改 `package.json`、`cordis.patch.yml`、`lib/client.js` 的模块 id，以及 profile 里的依赖名与插件行 `name`；行 id 与配置保持不变。

## 测试布局

| 文件 | 覆盖 |
| --- | --- |
| `test/proxy-core.test.mjs` | 配置读取、URL 规范化、注册表解析、`NO_PROXY`、状态推导、探测分类与合并 |
| `test/host-lifecycle.test.mjs` | `apply()` 启动、模式、状态脱敏、路由准入（含 0.3 `peer` 路径）、写入与清理 |
| `test/manifest-compat.test.mjs` | peer 版本覆盖、客户端注入面、volatile 字段、fork 标识一致性 |
| `test/tool-schema.test.mjs` | 工具 Schema 结构及真实 `dsh-tools` 编译器校验 |
| `test/tool-output.test.mjs` | 四个工具真实返回值通过严格输出校验 |

后两类中依赖真实 DSH `dsh-tools` 的用例在普通 `npm test` 找不到运行时环境时会跳过。`npm run test:dsh` 通过 `scripts/run-dsh-tests.mjs` 使用 DSH Desktop 自带的 Electron 运行时并指向 app.asar 内的 `dsh-tools`，在 DSH 0.3.0-rc.5 下当前全量 81 项通过。
