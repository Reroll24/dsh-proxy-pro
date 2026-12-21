/**
 * 用 DSH Desktop 自带的 Electron 运行时跑完整测试。
 *
 * 不修改任何 profile；只把 Electron 当作 Node 启动 tester，并把
 * app.asar 内的真实 @deepseek-ai/dsh-tools 路径交给测试 helper，
 * 让真实编译器与严格输出校验用例不再被跳过。
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const localAppData = process.env.LOCALAPPDATA
const candidates = [
  process.env.DSH_DESKTOP_EXE,
  process.env.DSH_NODE_EXECUTABLE,
  process.platform === 'win32' && localAppData
    ? path.join(localAppData, 'Programs', 'DeepSeek Harness', 'DeepSeek Harness.exe')
    : undefined,
  process.platform === 'darwin'
    ? '/Applications/DeepSeek Harness.app/Contents/MacOS/DeepSeek Harness'
    : undefined,
].filter(Boolean)

const executable = candidates.find((candidate) => existsSync(candidate))
if (executable === undefined) {
  console.error('找不到 DSH Desktop 可执行文件。请设置 DSH_DESKTOP_EXE（或 DSH_NODE_EXECUTABLE）后重试。')
  process.exit(1)
}

const configuredToolsModule = (process.env.DSH_TOOLS_MODULE ?? '').trim()
const toolsModule = configuredToolsModule !== ''
  ? configuredToolsModule
  : (process.env.DSH_INSTALL_DIR
    ? path.resolve(process.env.DSH_INSTALL_DIR, '..', 'dsh-tools', 'lib', 'index.js')
    : path.join(path.dirname(executable), 'resources', 'app.asar', 'dsh', 'node_modules', '@deepseek-ai', 'dsh-tools', 'lib', 'index.js'))

const testDir = path.join(repo, 'test')
const testFiles = readdirSync(testDir)
  .filter((name) => name.endsWith('.test.mjs'))
  .sort()
  .map((name) => path.join(testDir, name))

const result = spawnSync(executable, ['--test', ...testFiles], {
  cwd: repo,
  env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', DSH_TOOLS_MODULE: toolsModule },
  stdio: 'inherit',
  windowsHide: true,
})

if (result.error !== undefined) {
  console.error(`无法启动 DSH Desktop 运行时：${result.error.message}`)
  process.exit(1)
}
if (result.signal !== null) {
  console.error(`测试被信号中断：${result.signal}`)
  process.exit(1)
}
process.exit(result.status ?? 1)
