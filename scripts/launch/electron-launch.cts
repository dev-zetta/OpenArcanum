#!/usr/bin/env node

const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs') as typeof import('node:fs')
const { spawn, spawnSync } = require('node:child_process') as typeof import('node:child_process')
const projectRoot = path.resolve(__dirname, '../..')
const args = process.argv.slice(2)
// Also protect direct `node scripts/launch/electron-launch.cts` launches, including
// specialized launchers that require this entry after selecting a module.
const localTmpRoot = path.join(projectRoot, 'local-tmp')
const localScratch = path.join(localTmpRoot, 'scratch')
if (
  process.env.OPENARCANUM_LOCAL_TMP_ROOT !== localTmpRoot ||
  process.env.TMPDIR !== localScratch ||
  process.env.TMP !== localScratch ||
  process.env.TEMP !== localScratch
) {
  const result = spawnSync(
    process.execPath,
    [path.join(projectRoot, 'scripts/with-local-tmp.mts'), 'node', __filename, ...args],
    { stdio: 'inherit' },
  )
  if (result.error) console.error(`Local execution could not start: ${result.error.message}`)
  process.exit(result.status ?? 1)
}
const uiTest = args.includes('--ui-test')
const gameSmoke =
  args.includes('--smoke-source-schematics') ||
  args.includes('--smoke-game') ||
  args.includes('--smoke-source-pc-walk') ||
  args.includes('--smoke-source-pc-gold') ||
  args.includes('--smoke-source-npc-healing') ||
  args.includes('--smoke-source-native-combat') ||
  args.includes('--smoke-source-player-combat')
const automated = uiTest || gameSmoke || args.includes('--smoke')
if (!automated && !process.env.OPENARCANUM_DATA_PATH && !process.env.OPENARCANUM_MODULE) {
  const retailOamodDir = path.join(projectRoot, 'local-data', 'modules', 'arcanum-1074')
  if (fs.existsSync(path.join(retailOamodDir, 'module.json'))) {
    process.env.OPENARCANUM_DATA_PATH = retailOamodDir
  }
}
const resultPrefix = uiTest ? 'OPENARCANUM_UI_TEST' : gameSmoke ? 'OPENARCANUM_GAME_SMOKE' : 'OPENARCANUM_SMOKE'
let receivedReport = false
let outputTail = ''

function reportLaunchFailure(message: string, code: number | null = null, signal: NodeJS.Signals | null = null) {
  if (!automated || receivedReport) return
  receivedReport = true
  const report = {
    ok: false,
    mode: uiTest ? 'ui-test' : gameSmoke ? 'game-smoke' : 'smoke',
    reason: message,
    renderer: null,
    exitCode: code,
    signal,
    errors: [{ kind: 'electron-launch', message }],
    console: [],
    failedRequests: [],
  }
  const reportArg =
    args.find(value => value.startsWith('--ui-test-report=')) ||
    args.find(value => value.startsWith('--game-smoke-report=')) ||
    args.find(value => value.startsWith('--smoke-report='))
  if (reportArg) {
    try {
      const file = path.resolve(reportArg.slice(reportArg.indexOf('=') + 1))
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`)
    } catch (error) {
      report.errors.push({ kind: 'report-file', message: error instanceof Error ? error.message : String(error) })
    }
  }
  process.stdout.write(`${resultPrefix} ${JSON.stringify(report)}\n`)
}

let executable: string
try {
  executable = require('electron')
} catch (error) {
  console.error('Electron is unavailable. Run npm ci and npm run build before launching.')
  console.error(error instanceof Error ? error.message : String(error))
  reportLaunchFailure(error instanceof Error ? error.message : String(error))
  process.exit(1)
}

const env = { ...process.env }
// Desktop terminals can inherit this flag from their own Electron host.
delete env.ELECTRON_RUN_AS_NODE
// Chromium startup switches must precede the application entry. Keep this
// presentation-only scale confined to the explicit own-window recording run.
const hasOzoneArg = args.some(arg => arg === '--ozone-platform' || arg.startsWith('--ozone-platform='))
const softwareGlArg =
  args.includes('--enable-unsafe-swiftshader') ||
  args.includes('--use-angle=swiftshader') ||
  args.includes('--disable-webgpu')
const linuxVulkanStartup =
  process.platform === 'linux' && !softwareGlArg && env.DISPLAY && !hasOzoneArg ? ['--ozone-platform=x11'] : []
const captureStartup =
  gameSmoke && args.includes('--show') && args.includes('--devlog-presentation')
    ? [...(linuxVulkanStartup.length ? [] : ['--ozone-platform=x11']), '--force-device-scale-factor=1']
    : []
const backgroundFreeStartup =
  args.includes('--uncapped') ||
  env.OPENARCANUM_UNCAPPED === '1' ||
  args.some(arg => arg.startsWith('--playtest-session='))
    ? [
        '--disable-renderer-backgrounding',
        '--disable-background-timer-throttling',
        '--disable-backgrounding-occluded-windows',
      ]
    : []
const uncappedStartup =
  args.includes('--uncapped') || env.OPENARCANUM_UNCAPPED === '1'
    ? ['--disable-frame-rate-limit', '--disable-gpu-vsync']
    : []
const child = spawn(
  executable,
  [
    ...linuxVulkanStartup,
    ...captureStartup,
    ...backgroundFreeStartup,
    ...uncappedStartup,
    path.join(projectRoot, 'dist-electron', 'main.cjs'),
    ...args,
  ],
  {
    cwd: projectRoot,
    stdio: ['inherit', 'pipe', 'inherit'],
    env,
  },
)
child.stdout.on('data', (chunk: Buffer) => {
  const output = outputTail + chunk.toString()
  if (output.includes(`${resultPrefix} `)) receivedReport = true
  outputTail = output.slice(-resultPrefix.length)
  process.stdout.write(chunk)
})
child.on('error', (error: Error) => {
  console.error(`Electron could not start: ${error instanceof Error ? error.message : String(error)}`)
  reportLaunchFailure(`Electron could not start: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
})
child.on('close', (code: number | null, signal: NodeJS.Signals | null) => {
  if (signal) console.error(`Electron exited after ${signal}`)
  const missingReport = automated && !receivedReport
  if (missingReport) reportLaunchFailure('Electron exited before producing its renderer report', code, signal)
  process.exitCode = missingReport || code === null || code < 0 ? 1 : code
})
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    if (!child.killed) child.kill(signal)
  })
}
