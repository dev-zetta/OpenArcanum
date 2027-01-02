// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { spawnSync } = require('node:child_process') as typeof import('node:child_process')
const root = path.resolve(__dirname, '../..')
const scratch = path.join(root, 'local-tmp/scratch')
const launcher = path.join(root, 'scripts/with-local-tmp.mts')

function run(args: string[], overrides: NodeJS.ProcessEnv = {}): string {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    env: { ...process.env, ...overrides },
    encoding: 'utf8',
    timeout: 8000,
    maxBuffer: 64 * 1024,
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

function inheritedDataBounds(): readonly [bigint, bigint] {
  if (process.platform !== 'linux') return [8589934592n, 8589934592n]
  const match = /^Max data size\s+(\d+|unlimited)\s+(\d+|unlimited)\s+bytes\s*$/m.exec(
    fs.readFileSync('/proc/self/limits', 'utf8'),
  )
  assert.ok(match, 'the actual runner must expose its inherited data limits')
  return match.slice(1).map(value => (value === 'unlimited' ? 8589934592n : BigInt(value))) as [bigint, bigint]
}
function inheritedDataCeiling(): bigint {
  return inheritedDataBounds().reduce((ceiling, value) => (value < ceiling ? value : ceiling), 8589934592n)
}
function verify(
  value: {
    temp: string
    createdTemporaryPath: string
    env: string[]
    heapMiB: number
    options: string
    limits: string
  },
  expectedOldSpaceMiB = 2048,
  expectedDataBytes = inheritedDataCeiling(),
): void {
  assert.equal(value.temp, scratch)
  assert.equal(path.dirname(value.createdTemporaryPath), scratch)
  assert.deepEqual(value.env, [scratch, scratch, scratch])
  assert.ok(
    value.heapMiB > 0 && value.heapMiB <= expectedOldSpaceMiB + 256,
    `unexpected heap limit ${value.heapMiB} MiB`,
  )
  assert.equal(
    value.options.match(new RegExp(`(?:^|\\s)--max-old-space-size=${expectedOldSpaceMiB}(?=\\s|$)`, 'g'))?.length,
    1,
  )
  if (process.platform === 'linux') {
    assert.deepEqual(/^Max data size\s+(\d+)\s+(\d+)\s+bytes\s*$/m.exec(value.limits)?.slice(1), [
      String(expectedDataBytes),
      String(expectedDataBytes),
    ])
    assert.match(value.limits, /Max core file size\s+0\s+0/)
  }
}

test('nested launchers replace foreign temp paths and retain one bounded heap setting', () => {
  const output = run([launcher, 'node', launcher, 'node', '-e', `console.log(${probe})`], {
    TMPDIR: os.homedir(),
    TMP: os.homedir(),
    TEMP: os.homedir(),
    NODE_OPTIONS: '--max-old-space-size=6144 --max_old_space_size=4096',
  })
  verify(JSON.parse(output))
})

test('every npm command selects local execution, including workspace commands', () => {
  for (const [file, relativeLauncher] of [
    ['package.json', 'scripts/with-local-tmp.mts'],
    ['@openarcanum/asset-converter/package.json', '../../scripts/with-local-tmp.mts'],
    ['@openarcanum/original-formats/package.json', '../../scripts/with-local-tmp.mts'],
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
  fs.writeFileSync(
    preload,
    `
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
`,
  )
  const output = run(['scripts/launch/electron-launch.cts'], {
    OPENARCANUM_LOCAL_TMP_ROOT: '',
    TMPDIR: os.homedir(),
    TMP: os.homedir(),
    TEMP: os.homedir(),
    NODE_OPTIONS: `--require ${JSON.stringify(preload)}`,
  })
  const line = output.split('\n').find(line => line.startsWith('LOCAL_EXECUTION_PROBE='))
  assert.ok(line, 'the direct entry must reach the intercepted app spawn')
  verify(JSON.parse(line.slice('LOCAL_EXECUTION_PROBE='.length)))
})

test('standalone source-PC Walk smoke reports a missing renderer as automated game-smoke failure', t => {
  const directory = fs.mkdtempSync(path.join(scratch, 'source-pc-launch-probe-'))
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  const preload = path.join(directory, 'probe.cjs'),
    report = path.join(directory, 'report.json')
  // Exercise the actual launcher/report fallback. Only the final graphical
  // child is replaced; no Electron window or gameplay process is started.
  fs.writeFileSync(
    preload,
    `
if(process.argv[1]?.endsWith('electron-launch.cts')){
  const Module=require('node:module'),load=Module._load
  Module._load=function(id,...args){return id==='electron'?'source-pc-launch-probe':Reflect.apply(load,this,[id,...args])}
  require('node:child_process').spawn=function(command){
    if(command!=='source-pc-launch-probe')throw new Error('Unexpected graphical process')
    const child=new(require('node:events').EventEmitter)();child.stdout=new(require('node:events').EventEmitter)();child.kill=()=>true
    process.nextTick(()=>child.emit('close',0,null));return child
  }
}
`,
  )
  const result = spawnSync(
    process.execPath,
    [launcher, 'node', 'scripts/launch/electron-launch.cts', '--smoke-source-pc-walk', '--game-smoke-report=' + report],
    {
      cwd: root,
      env: { ...process.env, NODE_OPTIONS: '--require ' + JSON.stringify(preload) },
      encoding: 'utf8',
      timeout: 8000,
      maxBuffer: 64 * 1024,
    },
  )
  assert.ifError(result.error)
  assert.equal(result.status, 1)
  assert.equal(result.signal, null)
  const line = result.stdout.split('\n').find(value => value.startsWith('OPENARCANUM_GAME_SMOKE '))
  assert.ok(line, 'standalone Walk flag must choose the game result prefix')
  const value = JSON.parse(line.slice('OPENARCANUM_GAME_SMOKE '.length))
  assert.deepEqual(
    [value.ok, value.mode, value.renderer, value.exitCode, value.signal],
    [false, 'game-smoke', null, 0, null],
  )
  assert.equal(value.reason, 'Electron exited before producing its renderer report')
  assert.deepEqual(value.errors, [{ kind: 'electron-launch', message: value.reason }])
  assert.deepEqual(JSON.parse(fs.readFileSync(report, 'utf8')), value)
})

// These probes only inspect runtime metadata and create/remove a tiny temporary
// directory. They do not allocate a large buffer or start Electron/gameplay.
function runtimeHeapMiB(oldSpace: number, semiSpace: number): number {
  return Number(
    run(
      [
        `--max-old-space-size=${oldSpace}`,
        `--max-semi-space-size=${semiSpace}`,
        '-e',
        "process.stdout.write(String(require('node:v8').getHeapStatistics().heap_size_limit/1024/1024))",
      ],
      { NODE_OPTIONS: '' },
    ),
  )
}

test('nested launchers preserve inherited DATA ceilings including a smaller soft limit', {
  skip: process.platform !== 'linux',
}, t => {
  const limiter = ['/usr/bin/prlimit', '/bin/prlimit'].find(filename => fs.existsSync(filename))
  assert.ok(limiter, 'the actual Linux limit owner is required')
  const [parentSoft, parentHard] = inheritedDataBounds(),
    mib = 1024n * 1024n
  for (const [requestedSoft, requestedHard] of [
    [1536n * mib, 1536n * mib],
    [768n * mib, 1536n * mib],
  ]) {
    const soft = requestedSoft < parentSoft ? requestedSoft : parentSoft,
      hard = requestedHard < parentHard ? requestedHard : parentHard
    const ceiling = [soft, hard, 8589934592n].reduce((current, value) => (value < current ? value : current))
    const result = spawnSync(
      limiter,
      [
        `--data=${soft}:${hard}`,
        '--core=0:0',
        '--',
        process.execPath,
        '--max-old-space-size=64',
        '--max-semi-space-size=1',
        launcher,
        'node',
        launcher,
        'node',
        '-e',
        `console.log(${probe})`,
      ],
      {
        cwd: root,
        env: {
          ...process.env,
          TMPDIR: os.homedir(),
          TMP: os.homedir(),
          TEMP: os.homedir(),
          NODE_OPTIONS: '--max-old-space-size=96 --max-semi-space-size=2',
        },
        encoding: 'utf8',
        timeout: 8000,
        maxBuffer: 64 * 1024,
      },
    )
    assert.ifError(result.error)
    assert.equal(result.status, 0, result.stderr)
    const value = JSON.parse(result.stdout)
    verify(value, 96, ceiling)
    assert.equal(value.heapMiB, runtimeHeapMiB(96, 2))
    t.diagnostic(`actual inherited DATA soft=${soft} hard=${hard}; nested result=${ceiling}:${ceiling}`)
  }
})

test('nested launchers preserve smaller numeric heaps and literal unrelated preload options', t => {
  const directory = fs.mkdtempSync(path.join(scratch, 'local-heap-probe-'))
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  const preload = path.join(directory, 'literal --max-old-space-size=777.cjs')
  fs.writeFileSync(preload, 'globalThis.__localExecutionPreload = (globalThis.__localExecutionPreload || 0) + 1\n')
  for (const [selection, oldSpace, semiSpace] of [
    [
      '--max-old-space-size=0 --max-old-space-size=96 --max_old_space_size=64 --max-semi-space-size=0 --max_semi_space_size=4 --max-semi-space-size=2',
      64,
      2,
    ],
    ['"--max-old-space-size=96" --max_old_space_size=64 --max_semi_space_size=1', 64, 1],
    ['--max-old-space-size=0 --max-semi-space-size=0', 2048, 8],
  ] as const) {
    const unrelated = `--no-warnings --require ${JSON.stringify(preload)}`
    const output = run(
      [
        '--max-old-space-size=64',
        '--max-semi-space-size=1',
        launcher,
        'node',
        launcher,
        'node',
        '-e',
        `console.log(JSON.stringify({...JSON.parse(${probe}), preloaded: globalThis.__localExecutionPreload}))`,
      ],
      { NODE_OPTIONS: `${unrelated} ${selection}` },
    )
    const value = JSON.parse(output)
    verify(value, oldSpace)
    assert.equal(value.heapMiB, runtimeHeapMiB(oldSpace, semiSpace))
    assert.equal(value.options, `${unrelated} --max-old-space-size=${oldSpace} --max-semi-space-size=${semiSpace}`)
    assert.equal(value.preloaded, 1, 'the real preserved preload executes once in the measured child')
  }
})

test('nested launchers leave explicit smaller Node command heap selections intact', () => {
  const output = run(
    [
      '--max-old-space-size=64',
      '--max-semi-space-size=1',
      launcher,
      'node',
      launcher,
      'node',
      '--max-old-space-size=48',
      '--max-semi-space-size=1',
      '-e',
      `console.log(${probe})`,
    ],
    {
      NODE_OPTIONS: '--max-old-space-size=128 --max-semi-space-size=4',
    },
  )
  const value = JSON.parse(output)
  verify(value, 128)
  assert.equal(value.options, '--max-old-space-size=128 --max-semi-space-size=4')
  assert.equal(
    value.heapMiB,
    runtimeHeapMiB(48, 1),
    'the actual smaller command-line ceiling overrides the inherited environment normally',
  )
})
