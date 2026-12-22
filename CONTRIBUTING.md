# Contributing

本仓库是 `@reroll24/dsh-proxy-pro`，基于上游 `yanglaofish/dsh-proxy-pro` 的公开 fork，采用 GitHub Flow。

## 开发流程

- `main` 是唯一长期分支，始终保持可运行、可发布。
- 行为、代理传输、面板准入、配置、测试入口、发布，以及其他需要验证或留痕的改动，从最新 `main` 开短生命周期分支：`fix/...`、`feat/...`、`chore/...`、`docs/...`，完成后开 PR 到 `main`。
- 纯文档错字、注释或不改变行为的单行杂项可直接提交 `main`；提交前完成隐私扫描与必要检查，如果推送保护拦截，则改走短分支和 PR。
- 一个 PR 只处理一个关注点；PR 内允许有多个连贯提交，不要求一提交一 PR，也不要把不相关关注点混进同一个 PR。PR 说明改了什么、为什么改、如何验证。
- 合并前按改动类型验证：
  - 纯文档：检查链接、拼写、隐私和 diff，不必运行测试；
  - 代码、配置、行为或测试入口：在仓库根目录运行 `npm run test:dsh` 并确保全部通过；
  - 面板准入、代理传输或 `scripts/`：再运行：

    ```powershell
    node scripts/verify-desktop-runtime.mjs "$env:LOCALAPPDATA\Programs\DeepSeek Harness"
    ```

    并确认输出 `PASS`。
- PR 合并后删除分支并同步 `main`；发布使用 annotated tag，不移动或删除已发布 tag。

## 文档与隐私

- 行为、配置、API 或测试入口变化时，在同一个 PR 更新 `README.md` 或 `docs/ARCHITECTURE.md`。
- 不要提交本机绝对路径、真实用户名、个人邮箱、内网 IP、token 或密码；示例请使用占位符。提交请使用 GitHub noreply 邮箱。
- 上游 `v2.0.4` 及更早的提交和 tag 不改写；不要 force push 到 `main`。
- 本 fork 不发布 npm，也不启用上游的发布 workflow。

## 许可

贡献内容按本仓库的 MIT 许可发布；上游版权与许可声明保留在 `LICENSE`。
