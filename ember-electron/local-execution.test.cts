// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { spawnSync } = require('node:child_process') as typeof import('node:child_process')
const root = path.resolve(__dirname, '..')
const scratch = path.join(root, 'local-tmp/scratch')
const launcher = path.join(root, 'scripts/with-local-tmp.mts')

function run(args: string[], overrides: NodeJS.ProcessEnv = {}): string {
  const result = spawnSync(process.execPath, args, {
    cwd: root, env: { ...process.env, ...overrides }, encoding: 'utf8', timeout: 8000, maxBuffer: 64 * 1024
  })
  assert.ifError(result.error)
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}

const probe = `JSON.stringify({
  temp: require('node:os').tmpdir(),
  createdTemporaryPath: (() => {
    const file = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'execution-check-'))
    require('node:fs').rmSync(file, { recursive: true })
    return file
  })(),
  env: [process.env.TMPDIR, process.env.TMP, process.env.TEMP],
  heapMiB: require('node:v8').getHeapStatistics().heap_size_limit / 1024 / 1024,
  options: process.env.NODE_OPTIONS,
  limits: process.platform === 'linux' ? require('node:fs').readFileSync('/proc/self/limits', 'utf8') : ''
})`

function verify(value: { temp: string, createdTemporaryPath: string, env: string[], heapMiB: number, options: string, limits: string }): void {
  assert.equal(value.temp, scratch)
  assert.equal(path.dirname(value.createdTemporaryPath), scratch)
  assert.deepEqual(value.env, [scratch, scratch, scratch])
  assert.ok(value.heapMiB <= 2304, `unexpected heap limit ${value.heapMiB} MiB`)
  assert.equal(value.options.match(/--max-old-space-size=2048/g)?.length, 1)
  if (process.platform === 'linux') {
    assert.match(value.limits, /Max data size\s+8589934592\s+8589934592/)
    assert.match(value.limits, /Max core file size\s+0\s+0/)
  }
}

test('nested launchers replace foreign temp paths and retain one bounded heap setting', () => {
  const output = run([launcher, 'node', launcher, 'node', '-e', `console.log(${probe})`], {
    TMPDIR: os.homedir(), TMP: os.homedir(), TEMP: os.homedir(),
    NODE_OPTIONS: '--max-old-space-size=6144 --max_old_space_size=4096'
  })
  verify(JSON.parse(output))
})

test('every npm command selects local execution, including workspace commands', () => {
  for (const [file, relativeLauncher] of [
    ['package.json', 'scripts/with-local-tmp.mts'],
    ['@openarcanum/asset-converter/package.json', '../../scripts/with-local-tmp.mts'],
    ['@openarcanum/original-formats/package.json', '../../scripts/with-local-tmp.mts']
  ]) {
    const manifest = JSON.parse(fs.readFileSync(path.join(root, file!), 'utf8')) as { scripts: Record<string, string> }
    for (const [name, command] of Object.entries(manifest.scripts)) {
      if (file === 'package.json' && name === 'local') continue
      for (const part of command.split(' && ')) {
        assert.ok(part.startsWith(`node ${relativeLauncher} `), `${file}:${name} bypasses local execution`)
      }
    }
  }
})

test('direct Electron launch re-enters local execution before spawning the app', t => {
  const directory = fs.mkdtempSync(path.join(scratch, 'local-execution-probe-'))
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  const preload = path.join(directory, 'probe.cjs')
  // Intercept only the final Electron spawn. The real launcher, prlimit and
  // direct-entry re-execution run normally; no graphical application starts.
  fs.writeFileSync(preload, `
if (process.argv[1]?.endsWith('electron-launch.cts') &&
    process.env.OPENARCANUM_LOCAL_TMP_ROOT === ${JSON.stringify(path.join(root, 'local-tmp'))}) {
  const Module = require('node:module')
  const originalLoad = Module._load
  Module._load = function(id, ...args) {
    return id === 'electron' ? 'electron-probe-only' : originalLoad.call(this, id, ...args)
  }
  require('node:child_process').spawn = function(command, args, options) {
    if (command !== 'electron-probe-only') throw new Error('Unexpected app spawn')
    if (options.env.TMPDIR !== ${JSON.stringify(scratch)}) throw new Error('App has wrong scratch')
    console.log('LOCAL_EXECUTION_PROBE=' + ${probe})
    const child = new (require('node:events').EventEmitter)()
    child.stdout = new (require('node:events').EventEmitter)()
    child.kill = () => true
    process.nextTick(() => child.emit('close', 0, null))
    return child
  }
}
`)
  const output = run(['scripts/electron-launch.cts'], {
    OPENARCANUM_LOCAL_TMP_ROOT: '', TMPDIR: os.homedir(), TMP: os.homedir(), TEMP: os.homedir(),
    NODE_OPTIONS: `--require ${JSON.stringify(preload)}`
  })
  const line = output.split('\n').find(line => line.startsWith('LOCAL_EXECUTION_PROBE='))
  assert.ok(line, 'the direct entry must reach the intercepted app spawn')
  verify(JSON.parse(line.slice('LOCAL_EXECUTION_PROBE='.length)))
})
