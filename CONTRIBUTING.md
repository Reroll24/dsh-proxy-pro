# Contributing

本仓库是上游 [yanglaofish/dsh-proxy-pro](https://github.com/yanglaofish/dsh-proxy-pro) 的公开 fork。`main` 已冻结为 `@reroll24/dsh-proxy-pro` `v2.0.5-reroll24.3` 的历史快照；本仓库现在只用于给上游提交 PR 的中转，新功能和修复请贡献到上游。

## 开发流程

1. 更新上游引用，并从最新上游活跃分支开短生命周期分支（不要基于本仓库 `main`）：

   ```sh
   git fetch upstream --prune
   git worktree add <path> -b <type>/<topic> upstream/dsh3.x
   ```

   若上游以后新开 `dsh4.x` 等活跃分支，以原作者指定的分支为准。分支命名使用 `fix/...`、`feat/...`、`chore/...`、`docs/...`。

2. 在分支/worktree 内修改，按上游的测试入口在 Node.js 24 下验证：
   - 纯文档：检查链接、拼写、隐私和 diff，不必运行测试；
   - 代码、配置、行为或测试入口：运行上游测试 `npm test`（`node --test test/*.mjs`）；需要真实 `dsh-tools` 时用 `DSH_TOOLS_MODULE` 指向本机 DSH 安装；
   - 面板准入、代理传输或 `scripts/`：再运行 `scripts/verify-desktop-runtime.mjs` 并确认 `PASS`。

3. 提交（使用 GitHub noreply 身份）并推送到本 fork，然后向上游开跨仓库 PR：

   ```sh
   git push -u origin <type>/<topic>
   gh pr create --repo yanglaofish/dsh-proxy-pro --base dsh3.x --head Reroll24:<type>/<topic>
   ```

   PR 标题、正文和上游回帖在发布前先让维护者审阅原文。一个 PR 只处理一个关注点，说明改了什么、为什么改、如何验证，并关联上游 issue。

4. 上游合并或关闭后：删除 fork 上的远端分支，移除 worktree 并删除本地分支。

## 关于本仓库的 main

- `main` 已冻结，不再接受新功能或修复，也不再发版或发布 npm；不要对它执行 Sync fork，也不要把上游分支合入 `main`。
- 如需澄清本仓库角色或修正公告，从 `main` 新建 `docs/...` 分支并在本 fork 开 PR 到 `main`，不要夹带代码改动。
- 已发布的 tags/releases 保持原样，不移动或删除。

## 文档与隐私

- 行为、配置、API 或测试入口变化时，在同一个 PR 更新上游对应的 `README.md` 或 docs。
- 不要提交本机绝对路径、真实用户名、个人邮箱、内网 IP、token 或密码；示例请使用占位符。提交请使用 GitHub noreply 邮箱。
- 不要 force push 上游或 `main`；如需重写本 fork 的 PR 分支，使用 `--force-with-lease` 并确保只影响自己未合并的 PR 分支。
- 本 fork 不启用上游的发布 workflow。

## 许可

贡献内容按本仓库的 MIT 许可发布；上游版权与许可声明保留在 `LICENSE`。
