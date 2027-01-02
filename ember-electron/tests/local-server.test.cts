'use strict'

const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { fork, execFileSync } = require('node:child_process') as typeof import('node:child_process')
const { once } = require('node:events') as typeof import('node:events')
const fs = require('node:fs') as typeof import('node:fs')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { test } = require('node:test') as typeof import('node:test')
const {
  LocalServerHost,
  LOCAL_AUTHORITY_PROTOCOL_VERSION,
  validateInitialScriptFlags,
  validateSourcePcMotionPolicy,
  validateSourceNpcAgendaPolicies,
} = require('../../dist-electron/local-server.cjs')

function fixture(t, mode = 'ready', options = {}) {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'openarcanum-local-host-'))
  const entryPath = path.join(temporary, 'child.cjs')
  fs.writeFileSync(
    entryPath,
    `
    'use strict'
    const fs = require('node:fs')
    const mode = ${JSON.stringify(mode)}
    const keepAlive = setInterval(() => {}, 1000)
    if (mode === 'stubborn') process.on('SIGTERM', () => {})
    process.on('message', message => {
      if (mode === 'profiler' && message.type === 'microprofiler-request') {
        const {version, session, requestId, action} = message.request
        const type = 'microprofiler-reply'
        process.send({type, reply: {version, session: 'stale', requestId, status: 'ok', nowUs: -1}})
        if (action === 'pause') {
          setTimeout(() => process.send({type, reply: {version, session, requestId, status: 'ok', paused: true,
            snapshot: {context: {id: 'authority'}, events: []}}}), 550)
          return
        }
        if (action !== 'snapshot') process.send({type, reply: {version, session, requestId, status: 'ok', nowUs: 30}})
        return
      }
      if (message.type === 'stop') {
        if (mode !== 'stubborn') { clearInterval(keepAlive); process.exit(0) }
        return
      }
      if (message.type !== 'start') return
      const config = message.config
      fs.writeSync(1, 'CONFIG ' + JSON.stringify(config) + '\\n')
      if (mode === 'execution') process.send({ type: 'execution', value: {
        heapMiB: require('node:v8').getHeapStatistics().heap_size_limit / 1024 / 1024,
        temporaryDirectory: require('node:os').tmpdir(),
        temporaryVariables: [process.env.TMPDIR, process.env.TMP, process.env.TEMP],
        nodeOptions: process.env.NODE_OPTIONS || null,
        nodePath: process.env.NODE_PATH || null,
        testContext: process.env.NODE_TEST_CONTEXT || null,
        runAsNode: process.env.ELECTRON_RUN_AS_NODE,
        execArgv: process.execArgv,
        limits: process.platform === 'linux' ? fs.readFileSync('/proc/self/limits', 'utf8') : ''
      } })
      if (mode === 'exit') return process.exit(7)
      if (mode === 'silent') return
      if (mode === 'error') {
        process.send({ type: 'error', message: 'Broken data ' + config.ownerToken })
        return
      }
      if (mode === 'stubborn') return
      const ready = () => {
        process.send({
          type: 'ready',
          url: mode === 'invalid' ? 'http://192.0.2.1:1234' : 'http://127.0.0.1:12345',
          protocolVersion: ${LOCAL_AUTHORITY_PROTOCOL_VERSION},
          mapId: config.mapId
        })
        if (mode === 'later-exit') setTimeout(() => process.exit(9), 80)
      }
      if (mode === 'noisy') {
        fs.writeSync(2, 'x'.repeat(100000) + '\\n')
        fs.writeSync(2, config.ownerToken.slice(0, 32))
        fs.writeSync(2, config.ownerToken.slice(32) + '\\n' + config.observerToken + '\\n')
        ready()
        return
      }
      ready()
    })
  `,
  )
  const host = new LocalServerHost({
    entryPath,
    dataPath: path.join(temporary, 'converted-data'),
    mapId: 'Bates',
    startupTimeoutMs: 2000,
    stopTimeoutMs: 150,
    killTimeoutMs: 150,
    ...options,
  })
  t.after(async () => {
    await host.stop()
    fs.rmSync(temporary, { recursive: true, force: true })
  })
  return { host, entryPath, temporary }
}

function assertGone(pid) {
  assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' })
}

test('profiler controls reject stale replies and bind to the original child generation', async t => {
  const { host } = fixture(t, 'profiler')
  const base = { version: 1, session: 'capture-one', requestId: 1 } as const
  assert.equal((await host.requestProfile({ ...base, action: 'clock' })).status, 'unavailable')
  await host.start()
  assert.equal((await host.requestProfile({ ...base, action: 'clock' })).nowUs, 30)
  assert.equal((await host.requestProfile({ ...base, action: 'start', requestId: 2 })).status, 'ok')
  assert.equal((await host.requestProfile({ ...base, action: 'pause', requestId: 7 })).status, 'unavailable')
  await new Promise(resolve => setTimeout(resolve, 150))
  const recovered = await host.requestProfile({ ...base, action: 'snapshot', requestId: 8 })
  assert.equal(recovered.paused, true)
  assert.equal(recovered.snapshot?.context.id, 'authority')
  await host.requestProfile({ ...base, action: 'resume', requestId: 9 })
  const pending = host.requestProfile({ ...base, action: 'snapshot', requestId: 3 })
  await host.stop()
  assert.equal((await pending).status, 'unavailable')
  await host.start()
  assert.equal((await host.requestProfile({ ...base, action: 'start', requestId: 4 })).status, 'unavailable')
  const fresh = { ...base, session: 'capture-two', requestId: 5 }
  assert.equal((await host.requestProfile({ ...fresh, action: 'clock' })).nowUs, 30)
  assert.equal((await host.requestProfile({ ...fresh, action: 'start', requestId: 6 })).status, 'ok')
})

test('starts one owned child, sends private configuration over IPC and stops it before resolving', async t => {
  let spawned
  const { host } = fixture(t, 'ready', {
    fork(entry, args, options) {
      spawned = { entry, args, options, child: fork(entry, args, options) }
      return spawned.child
    },
  })
  const first = host.start()
  assert.deepEqual(host.getState(), { state: 'starting', pid: spawned.child.pid, mapId: 'Bates' })
  assert.equal(host.start(), first)
  const session = await first
  assert.equal(session.url, 'http://127.0.0.1:12345')
  assert.equal(session.mapId, 'Bates')
  assert.equal(session.protocolVersion, LOCAL_AUTHORITY_PROTOCOL_VERSION)
  assert.match(session.token, /^[a-f\d]{64}$/)
  assert.match(session.observerToken, /^[a-f\d]{64}$/)
  assert.notEqual(session.token, session.observerToken)
  assert.equal(session.pid, spawned.child.pid)
  assert.deepEqual(host.getState(), { state: 'running', pid: session.pid, mapId: 'Bates' })
  assert.equal(spawned.options.env.ELECTRON_RUN_AS_NODE, '1')
  assert.equal(spawned.options.env.NODE_OPTIONS, undefined)
  assert.equal(spawned.options.env.NODE_PATH, undefined)
  assert.equal(spawned.options.execArgv.length, 3)
  assert.match(spawned.options.execArgv[0], /^--max-old-space-size=\d+$/)
  assert.ok(Number(spawned.options.execArgv[0].split('=')[1]) <= 2048)
  assert.match(spawned.options.execArgv[1], /^--max-semi-space-size=\d+$/)
  assert.ok(
    Number(spawned.options.execArgv[1].split('=')[1]) > 0 && Number(spawned.options.execArgv[1].split('=')[1]) <= 8,
  )
  assert.equal(spawned.options.execArgv[2], '--v8-pool-size=1')
  assert.equal(JSON.stringify(spawned.options).includes(session.token), false)
  assert.deepEqual(await host.start(), session)
  const stopping = host.stop()
  assert.equal(host.stop(), stopping)
  await stopping
  assertGone(session.pid)
  assert.deepEqual(host.getState(), { state: 'stopped', pid: null, mapId: 'Bates' })
  await host.stop()
  const restarted = await host.start()
  assert.notEqual(restarted.pid, session.pid)
  assert.notEqual(restarted.token, session.token)
})

test('real local children retain bounded heaps and local scratch without inherited preload or debug options', async t => {
  const expectedTemporaryVariables = [process.env.TMPDIR, process.env.TMP, process.env.TEMP]
  const parentLimits = process.platform === 'linux' ? fs.readFileSync('/proc/self/limits', 'utf8') : ''
  const limitLine = (limits: string, name: string) => limits.split('\n').find(line => line.startsWith(name))
  for (const [inheritedOptions, expectedHeapMiB, inheritedArguments, expectedSemiMiB] of [
    ['', 2048, [], 8],
    ['--v8-pool-size=16', 2048, ['--v8-pool-size=12'], 8],
    ['--single-threaded-gc --max-old-space-size=1024', 1024, ['--single-threaded-gc'], 8],
    ['--require=/missing-openarcanum-preload.cjs --inspect=127.0.0.1:0 --max-old-space-size=6144', 2048, [], 8],
    ['--require=/missing-openarcanum-preload.cjs --single-threaded-gc --max-old-space-size=512', 512, [], 8],
    ['--max_old_space_size 384 --max-old-space-size=1024', 384, [], 8],
    ['"--max-old-space-size=640"', 640, [], 8],
    [
      '--max-old-space-size=1536',
      448,
      ['--max_old_space_size', '448', '--inspect=127.0.0.1:0', '--require=/missing-openarcanum-preload.cjs'],
      8,
    ],
    ['--max-semi-space-size=4', 2048, [], 4],
    ['--max_semi_space_size 2 --max-semi-space-size=6', 2048, [], 2],
    ['"--max-semi-space-size=1"', 2048, [], 1],
    ['--max-semi-space-size=128', 2048, [], 8],
    [
      '--max-semi-space-size=0 --max-semi-space-size=-1 --max-semi-space-size=NaN --max-semi-space-size=4.5 --max-semi-space-size=Infinity --max-semi-space-size=9007199254740992',
      2048,
      [],
      8,
    ],
    [
      '--max-semi-space-size=6',
      2048,
      ['--max_semi_space_size', '3', '--inspect=127.0.0.1:0', '--require=/missing-openarcanum-preload.cjs'],
      3,
    ],
    [
      '--max-old-space-size=384 --max-semi-space-size=2 --require=/missing-openarcanum-preload.cjs',
      384,
      ['--max-old-space-size=768', '--max-semi-space-size=4'],
      2,
    ],
  ] as const) {
    let execution
    const { host } = fixture(t, 'execution', {
      fork(entry, args, options) {
        const child = fork(entry, args, options)
        child.on('message', message => {
          if (
            message &&
            typeof message === 'object' &&
            'type' in message &&
            message.type === 'execution' &&
            'value' in message
          )
            execution = message.value
        })
        return child
      },
    })
    const inheritedEnvironment = Object.fromEntries(
      ['NODE_OPTIONS', 'NODE_PATH', 'NODE_TEST_CONTEXT'].map(name => [name, process.env[name]]),
    )
    const originalArguments = process.execArgv.slice()
    let started
    try {
      process.env.NODE_OPTIONS = inheritedOptions
      process.env.NODE_PATH = '/missing-openarcanum-module-path'
      process.env.NODE_TEST_CONTEXT = 'child-v8'
      // Each row supplies the complete simulated parent arguments. Preserve
      // the real runner's diagnostic heap flags only outside this simulation.
      process.execArgv.splice(0, process.execArgv.length, ...inheritedArguments)
      started = host.start()
    } finally {
      process.execArgv.splice(0, process.execArgv.length, ...originalArguments)
      for (const [name, value] of Object.entries(inheritedEnvironment)) {
        if (value === undefined) delete process.env[name]
        else process.env[name] = value
      }
    }
    await started
    assert.ok(execution, 'the real child must report its runtime settings')
    assert.deepEqual(execution.execArgv, [
      `--max-old-space-size=${expectedHeapMiB}`,
      `--max-semi-space-size=${expectedSemiMiB}`,
      '--v8-pool-size=1',
    ])
    // V8 reports old + young generations here. Compare with this executable's
    // independently selected ceiling rather than guessing generation overhead.
    const controlEnvironment: NodeJS.ProcessEnv = { ...process.env, ELECTRON_RUN_AS_NODE: '1' }
    delete controlEnvironment.NODE_OPTIONS
    delete controlEnvironment.NODE_PATH
    delete controlEnvironment.NODE_TEST_CONTEXT
    const expectedRuntimeHeapMiB = Number(
      execFileSync(
        process.execPath,
        [
          `--max-old-space-size=${expectedHeapMiB}`,
          `--max-semi-space-size=${expectedSemiMiB}`,
          '-e',
          "process.stdout.write(String(require('node:v8').getHeapStatistics().heap_size_limit / 1024 / 1024))",
        ],
        { env: controlEnvironment, encoding: 'utf8', timeout: 3000, maxBuffer: 1024 },
      ),
    )
    assert.ok(Number.isFinite(expectedRuntimeHeapMiB), 'the independent runtime heap ceiling must be numeric')
    assert.equal(execution.heapMiB, expectedRuntimeHeapMiB)
    assert.equal(execution.temporaryDirectory, os.tmpdir())
    assert.deepEqual(execution.temporaryVariables, expectedTemporaryVariables)
    assert.equal(execution.nodeOptions, null)
    assert.equal(execution.nodePath, null)
    assert.equal(execution.testContext, null)
    assert.equal(execution.runAsNode, '1')
    if (process.platform === 'linux') {
      assert.equal(limitLine(execution.limits, 'Max data size'), limitLine(parentLimits, 'Max data size'))
      assert.equal(limitLine(execution.limits, 'Max core file size'), limitLine(parentLimits, 'Max core file size'))
    }
    await host.stop()
  }
})

test('keeps a bounded diagnostic ring and redacts credentials split across log chunks', async t => {
  const { host } = fixture(t, 'noisy')
  const session = await host.start()
  await host.stop()
  assert.ok(host.diagnostics.length <= 16 * 1024)
  assert.ok(host.diagnostics.includes('[redacted]'))
  assert.equal(host.diagnostics.includes(session.token), false)
  assert.equal(host.diagnostics.includes(session.observerToken), false)
})

test('passes an optional checkpoint path through private IPC without exposing it in the session', async t => {
  const checkpointPath = path.join(os.tmpdir(), 'openarcanum-private-checkpoint-test.json')
  let startMessage
  const { host } = fixture(t, 'ready', {
    checkpointPath,
    fork(...args: [modulePath: string, args?: readonly string[], options?: import('node:child_process').ForkOptions]) {
      const child = fork(...args)
      const send = child.send.bind(child)
      child.send = (message, ...rest) => {
        if (message.type === 'start') startMessage = message
        return send(message, ...rest)
      }
      return child
    },
  })
  const session = await host.start()
  assert.equal(startMessage.config.checkpointPath, checkpointPath)
  assert.equal(Object.hasOwn(session, 'checkpointPath'), false)
  assert.equal(Object.hasOwn(host.getState(), 'checkpointPath'), false)
})

test('cleans up a startup error and removes credentials from propagated errors', async t => {
  let child
  const { host } = fixture(t, 'error', {
    fork(...args: [modulePath: string, args?: readonly string[], options?: import('node:child_process').ForkOptions]) {
      child = fork(...args)
      return child
    },
  })
  await assert.rejects(host.start(), (error: Error) => {
    assert.match(error.message, /Broken data \[redacted\]/)
    assert.doesNotMatch(error.message, /[a-f\d]{64}/)
    return true
  })
  assertGone(child.pid)
})

test('rejects early child exit and unexpected readiness without leaking a process', async t => {
  for (const mode of ['exit', 'invalid']) {
    let child
    const { host } = fixture(t, mode, {
      fork(
        ...args: [modulePath: string, args?: readonly string[], options?: import('node:child_process').ForkOptions]
      ) {
        child = fork(...args)
        return child
      },
    })
    await assert.rejects(host.start(), mode === 'exit' ? /before becoming ready/ : /invalid readiness/)
    assertGone(child.pid)
  }
})

test('times out and forcibly reaps a child that ignores both IPC stop and SIGTERM', async t => {
  let child
  const { host } = fixture(t, 'stubborn', {
    startupTimeoutMs: 150,
    fork(...args: [modulePath: string, args?: readonly string[], options?: import('node:child_process').ForkOptions]) {
      child = fork(...args)
      return child
    },
  })
  await assert.rejects(host.start(), /startup timed out/)
  assert.equal(child.signalCode, 'SIGKILL')
  assertGone(child.pid)
})

test('stop during startup rejects the pending start only after the child is reaped', async t => {
  let child
  const { host } = fixture(t, 'silent', {
    fork(...args: [modulePath: string, args?: readonly string[], options?: import('node:child_process').ForkOptions]) {
      child = fork(...args)
      return child
    },
  })
  const pending = host.start()
  const rejected = assert.rejects(pending, /startup was cancelled/)
  await host.stop()
  await rejected
  assertGone(child.pid)
})

test('a new start waits for a prior running session to finish stopping', async t => {
  const { host } = fixture(t)
  const old = await host.start()
  const stopping = host.stop()
  const pending = host.start()
  await stopping
  const fresh = await pending
  assertGone(old.pid)
  assert.notEqual(fresh.pid, old.pid)
})

test('reports unexpected running exit with a failure event and permits a fresh session', async t => {
  const { host } = fixture(t, 'later-exit')
  const failure = once(host, 'failure')
  const original = await host.start()
  const [error] = await failure
  assert.match(error.message, /exited unexpectedly \(code 9/)
  assertGone(original.pid)
  const fresh = await host.start()
  assert.notEqual(fresh.pid, original.pid)
})

test('a synchronous fork failure leaves the host reusable', async t => {
  let fail = true
  const { host } = fixture(t, 'ready', {
    fork(...args: [modulePath: string, args?: readonly string[], options?: import('node:child_process').ForkOptions]) {
      if (fail) {
        fail = false
        throw new Error('Synthetic fork failure')
      }
      return fork(...args)
    },
  })
  await assert.rejects(host.start(), /Synthetic fork failure/)
  assert.ok((await host.start()).pid)
})

test('an asynchronous spawn failure leaves no active session', async t => {
  const { host } = fixture(t, 'ready', {
    fork(entry, args, options) {
      return fork(entry, args, { ...options, execPath: path.join(os.tmpdir(), 'openarcanum-missing-node-executable') })
    },
  })
  await assert.rejects(host.start(), /Local server process failed:.*ENOENT/)
  assert.deepEqual(host.getState(), { state: 'stopped', pid: null, mapId: 'Bates' })
})

test('trusted initial script flags are validated, copied and only sent over private server IPC', async t => {
  const supplied = { arcanum: { 2676: 1 } }
  let startMessage
  const { host } = fixture(t, 'ready', {
    initialScriptFlags: supplied,
    fork(...args: [modulePath: string, args?: readonly string[], options?: import('node:child_process').ForkOptions]) {
      const child = fork(...args)
      const send = child.send.bind(child)
      child.send = (message, ...rest) => {
        if (message.type === 'start') startMessage = message
        return send(message, ...rest)
      }
      return child
    },
  })
  supplied.arcanum[2676] = 0
  const descriptor = await host.start()
  assert.deepEqual(startMessage.config.initialScriptFlags, { arcanum: { 2676: 1 } })
  assert.equal(Object.hasOwn(descriptor, 'initialScriptFlags'), false)
  assert.equal(Object.hasOwn(host.getState(), 'initialScriptFlags'), false)
  assert.equal(Object.isFrozen(host.initialScriptFlags), true)
  assert.equal(Object.isFrozen(host.initialScriptFlags.arcanum), true)
})

test('invalid initial script flag fixtures fail before starting any local process', () => {
  for (const value of [
    null,
    [],
    { arcanum: [] },
    { Arcanum: { 2676: 1 } },
    { arcanum: { '01': 1 } },
    { arcanum: { 65536: 1 } },
    { arcanum: { 2676: true } },
    { arcanum: { 2676: 2 } },
    { arcanum: { 2676: '1' } },
  ])
    assert.throws(() => validateInitialScriptFlags(value), /Invalid initial script flag/)
  assert.deepEqual(validateInitialScriptFlags({ arcanum: { 0: 0, 65535: 1 } }), { arcanum: { 0: 0, 65535: 1 } })
})

test('experimental source Walk policy is copied into private host IPC without entering renderer descriptors', async t => {
  const supplied = { profile: 'selected-source-pc16086-private-walk-v1' }
  let startMessage
  const { host } = fixture(t, 'ready', {
    pcMotion: supplied,
    fork(...args: [modulePath: string, args?: readonly string[], options?: import('node:child_process').ForkOptions]) {
      const child = fork(...args),
        send = child.send.bind(child)
      child.send = (message, ...rest) => {
        if (message.type === 'start') startMessage = message
        return send(message, ...rest)
      }
      return child
    },
  })
  supplied.profile = 'changed-after-construction'
  const session = await host.start()
  assert.deepEqual(startMessage.config.pcMotion, { profile: 'selected-source-pc16086-private-walk-v1' })
  assert.equal(Object.isFrozen(host.pcMotion), true)
  assert.equal(Object.hasOwn(session, 'pcMotion'), false)
  assert.equal(Object.hasOwn(host.getState(), 'pcMotion'), false)
})

test('source Walk host policy rejects unknown profiles and extra fields before process startup', () => {
  for (const value of [
    null,
    [],
    {},
    { profile: 'run' },
    { profile: 'selected-source-pc16086-private-walk-v1', save: true },
    Object.create({ profile: 'selected-source-pc16086-private-walk-v1' }),
    Object.defineProperty({}, 'profile', {
      get() {
        throw Error('policy getter must not run')
      },
    }),
  ]) {
    assert.throws(() => validateSourcePcMotionPolicy(value), /Invalid source PC motion policy/)
  }
  const policy = validateSourcePcMotionPolicy({ profile: 'selected-source-pc16086-private-walk-v1' })
  assert.equal(Object.isFrozen(policy), true)
})

// Deterministic lifecycle/pipe-order tests. No child or Electron process is
// launched: only the existing LocalServerHost fork boundary is controlled.
const { EventEmitter: DiagnosticEmitter } = require('node:events') as typeof import('node:events')
class DiagnosticChild extends DiagnosticEmitter {
  readonly stdout = new DiagnosticEmitter()
  readonly stderr = new DiagnosticEmitter()
  readonly messages: any[] = []
  readonly signals: string[] = []
  connected = true
  readonly pid: number
  constructor(pid: number) {
    super()
    this.pid = pid
  }
  send(message: unknown, callback?: (error: Error | null) => void): boolean {
    this.messages.push(message)
    callback?.(null)
    return true
  }
  kill(signal: NodeJS.Signals = 'SIGTERM'): boolean {
    this.signals.push(signal)
    return true
  }
}
function diagnosticHost(t: import('node:test').TestContext) {
  const children: DiagnosticChild[] = [],
    failures: Error[] = []
  const host = new LocalServerHost({
    entryPath: path.resolve('dist-electron/local-server-entry.cjs'),
    dataPath: path.resolve('local-tmp/unused-diagnostic-data'),
    mapId: 'Bates',
    startupTimeoutMs: 1000,
    stopTimeoutMs: 1000,
    killTimeoutMs: 1000,
    fork() {
      const child = new DiagnosticChild(810000 + children.length)
      children.push(child)
      return child as unknown as import('node:child_process').ChildProcess
    },
  })
  host.on('failure', (error: Error) => failures.push(error))
  const ready = (child: DiagnosticChild) => {
    child.emit('spawn')
    child.emit('message', {
      type: 'ready',
      url: 'http://127.0.0.1:12345',
      protocolVersion: LOCAL_AUTHORITY_PROTOCOL_VERSION,
      mapId: 'Bates',
    })
  }
  // Always close a fake pipe on failure too, so a failed assertion cannot
  // strand a configured real timeout or synthesize a signal escalation.
  t.after(async () => {
    for (const child of children)
      if (child.listenerCount('close')) {
        child.emit('exit', 0, null)
        child.emit('close', 0, null)
      }
    await host.stop()
  })
  return { host, children, failures, ready }
}
function lifecycleTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

test('lifecycle records UI stop before abnormal exit and waits for close without rewriting the first request', async t => {
  const f = diagnosticHost(t),
    starting = f.host.start(),
    child = f.children[0]!
  f.ready(child)
  await starting
  const initial = f.host.lifecycle!
  assert.equal(initial.pid, child.pid)
  assert.equal(
    lifecycleTime(initial.startedAtMs) && lifecycleTime(initial.spawnedAtMs) && lifecycleTime(initial.readyAtMs),
    true,
  )
  const stopping = f.host.stop()
  assert.equal(f.host.stop() === stopping, true, 'the same pending stop promise is retained')
  const requested = f.host.lifecycle!.firstStopRequest!
  assert.equal(requested.stateAtEvent, 'running')
  assert.equal(f.host.lifecycle!.exit, null)
  let settled = false
  void stopping.then(() => {
    settled = true
  })
  child.emit('exit', 137, 'SIGKILL')
  await Promise.resolve()
  assert.equal(settled, false, 'exit alone does not settle pipe shutdown')
  assert.equal(child.stderr.listenerCount('data'), 1, 'stderr remains attached between exit and close')
  const exited = f.host.lifecycle!
  assert.deepEqual([exited.exit!.code, exited.exit!.signal, exited.exit!.stateAtEvent], [137, 'SIGKILL', 'stopping'])
  assert.equal(exited.close, null)
  assert.equal(f.host.getState().pid, null)
  child.stderr.emit('data', 'tail after UI stop and abnormal exit\n')
  child.emit('close', 137, 'SIGKILL')
  await stopping
  const completed = f.host.lifecycle!
  assert.equal(completed.firstStopRequest!.atMs, requested.atMs)
  assert.equal(completed.firstStopRequest!.stateAtEvent, 'running')
  assert.deepEqual(
    [completed.close!.code, completed.close!.signal, completed.close!.stateAtEvent],
    [137, 'SIGKILL', 'stopping'],
  )
  assert.equal(
    completed.startedAtMs <= completed.spawnedAtMs! &&
      completed.spawnedAtMs! <= completed.readyAtMs! &&
      completed.readyAtMs! <= requested.atMs &&
      requested.atMs <= completed.exit!.atMs &&
      completed.exit!.atMs <= completed.close!.atMs,
    true,
  )
  assert.deepEqual(child.signals, [], 'an exited child is never signalled while its pipes close')
  assert.equal(f.failures.length, 0, 'administrative stop preserves cause without inventing an unexpected-exit failure')
  assert.equal(f.host.diagnostics.includes('tail after UI stop and abnormal exit'), true)
  for (const event of ['error', 'exit', 'close', 'message', 'spawn'])
    assert.equal(child.listenerCount(event), 0, event + ' listener was released')
  assert.equal(child.stdout.listenerCount('data'), 0)
  assert.equal(child.stderr.listenerCount('data'), 0)
  completed.firstStopRequest!.stateAtEvent = 'stopped'
  completed.exit!.code = 0
  assert.equal(f.host.lifecycle!.firstStopRequest!.stateAtEvent, 'running', 'nested DTO fields are detached')
  assert.equal(f.host.lifecycle!.exit!.code, 137)
  await f.host.stop()
  assert.equal(
    f.host.lifecycle!.firstStopRequest!.atMs,
    requested.atMs,
    'later no-op stops cannot rewrite the first request',
  )
})

test('unexpected exit retains late redacted stderr until close in the bounded current-run ring', async t => {
  const f = diagnosticHost(t),
    starting = f.host.start(),
    child = f.children[0]!
  f.ready(child)
  const session = await starting
  child.stderr.emit('data', 'x'.repeat(100000))
  child.emit('exit', 17, 'SIGTERM')
  assert.equal(f.failures.length, 1)
  assert.match(f.failures[0]!.message, /exited unexpectedly \(code 17, signal SIGTERM\)/)
  assert.equal(f.host.lifecycle!.firstStopRequest, null)
  assert.deepEqual(
    [f.host.lifecycle!.exit!.code, f.host.lifecycle!.exit!.signal, f.host.lifecycle!.exit!.stateAtEvent],
    [17, 'SIGTERM', 'running'],
  )
  child.stderr.emit('data', 'AFTER_EXIT ' + session.token.slice(0, 32))
  child.stderr.emit('data', session.token.slice(32) + ' ' + session.observerToken + '\n')
  assert.equal(child.stderr.listenerCount('data'), 1)
  child.emit('close', 17, 'SIGTERM')
  const log = f.host.diagnostics,
    lifecycle = f.host.lifecycle!
  assert.equal(log.length <= 16 * 1024, true)
  assert.equal(
    log.includes('AFTER_EXIT [redacted] [redacted]'),
    true,
    'both credentials are redacted across retained pipe chunks',
  )
  assert.equal(log.includes(session.token), false)
  assert.equal(log.includes(session.observerToken), false)
  assert.deepEqual(
    [lifecycle.close!.code, lifecycle.close!.signal, lifecycle.close!.stateAtEvent],
    [17, 'SIGTERM', 'failed'],
  )
  assert.equal(lifecycle.firstStopRequest, null)
  assert.equal(f.host.getState().state, 'stopped')
  assert.deepEqual(child.signals, [])
})

test('restart waits for old close and stale old callbacks cannot contaminate the latest lifecycle or credentials', async t => {
  const f = diagnosticHost(t),
    starting = f.host.start(),
    old = f.children[0]!
  f.ready(old)
  const oldSession = await starting
  const oldData = old.stderr.listeners('data')[0] as (chunk: string) => void,
    oldClose = old.listeners('close')[0] as (code: number | null, signal: NodeJS.Signals | null) => void
  old.stderr.emit('data', 'OLD_RUN\n')
  old.emit('exit', 9, null)
  const restarting = f.host.start()
  let restarted = false
  void restarting.then(() => {
    restarted = true
  })
  await Promise.resolve()
  assert.equal(f.children.length, 1, 'no replacement is forked while old pipes remain open')
  assert.equal(restarted, false)
  old.stderr.emit('data', 'OLD_LATE_TAIL\n')
  assert.equal(f.host.diagnostics.includes('OLD_LATE_TAIL'), true)
  old.emit('close', 9, null)
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(f.children.length, 2)
  const current = f.children[1]!
  f.ready(current)
  const session = await restarting
  assert.equal(session.pid !== oldSession.pid && session.token !== oldSession.token, true)
  current.stderr.emit('data', 'NEW_RUN ' + session.token + '\n')
  const lifecycle = JSON.stringify(f.host.lifecycle),
    diagnostics = f.host.diagnostics
  oldData('STALE_OLD_CALLBACK ' + oldSession.token + ' ' + oldSession.observerToken)
  oldClose(23, 'SIGABRT')
  assert.equal(
    JSON.stringify(f.host.lifecycle),
    lifecycle,
    'late old-run events cannot overwrite the latest scalar DTO',
  )
  assert.equal(
    f.host.diagnostics === diagnostics,
    true,
    'the old pipe cannot add data or old credentials to the new ring',
  )
  assert.equal(f.host.diagnostics.includes('NEW_RUN [redacted]'), true)
  assert.equal(f.host.diagnostics.includes('OLD_'), false)
  assert.equal(
    f.host.diagnostics.includes(oldSession.token) ||
      f.host.diagnostics.includes(oldSession.observerToken) ||
      f.host.diagnostics.includes(session.token),
    false,
  )
  assert.equal(f.host.getState().state, 'running')
  assert.equal(f.host.lifecycle!.exit, null)
  assert.equal(f.host.lifecycle!.close, null)
  assert.equal(f.host.lifecycle!.firstStopRequest, null)
  assert.deepEqual(old.signals, [], 'an already exited prior child is not signalled')
})

test('failed execution close without an exit event does not fabricate an exit lifecycle moment', async t => {
  const f = diagnosticHost(t),
    starting = f.host.start(),
    child = f.children[0]!
  const rejected = assert.rejects(starting, /Synthetic failed exec/)
  child.emit('error', new Error('Synthetic failed exec'))
  child.emit('close', null, null)
  await rejected
  const lifecycle = f.host.lifecycle!
  assert.equal(lifecycle.spawnedAtMs, null)
  assert.equal(lifecycle.readyAtMs, null)
  assert.equal(lifecycle.exit, null, 'only the actual close event is reported')
  assert.deepEqual(
    [lifecycle.close!.code, lifecycle.close!.signal, lifecycle.close!.stateAtEvent],
    [null, null, 'stopping'],
  )
  assert.equal(lifecycle.firstStopRequest!.stateAtEvent, 'failed')
  assert.equal(f.host.getState().state, 'stopped')
  assert.deepEqual(child.signals, [])
})

test('desktop host refuses earlier protocol readiness before publishing a session', async t => {
  for (const previousProtocol of [15, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 49]) {
    const f = diagnosticHost(t),
      starting = f.host.start(),
      rejected = assert.rejects(starting, /invalid readiness information/),
      child = f.children[0]!
    child.emit('spawn')
    child.emit('message', {
      type: 'ready',
      url: 'http://127.0.0.1:12345',
      protocolVersion: previousProtocol,
      mapId: 'Bates',
    })
    child.emit('exit', 0, null)
    child.emit('close', 0, null)
    await rejected
    assert.equal(f.host.lifecycle!.readyAtMs, null)
    assert.deepEqual(f.host.getState(), { state: 'stopped', pid: null, mapId: 'Bates' })
  }
})

test('explicit Source Agenda tuple is copied into private IPC and never enters renderer descriptors', async t => {
  const supplied = {
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    npcMotion: { profile: 'source-critter-motion-v1' },
    npcRun: { profile: 'source-critter-scripted-movement-v1' },
    npcAgenda: { profile: 'source-critter-recurring-agenda-v1' },
  }
  let startMessage
  const { host } = fixture(t, 'ready', {
    ...supplied,
    fork(...args: [modulePath: string, args?: readonly string[], options?: import('node:child_process').ForkOptions]) {
      const child = fork(...args),
        send = child.send.bind(child)
      child.send = (message, ...rest) => {
        if (message.type === 'start') startMessage = message
        return send(message, ...rest)
      }
      return child
    },
  })
  for (const key of ['pcMotion', 'npcMotion', 'npcRun', 'npcAgenda'] as const)
    supplied[key].profile = 'changed-after-construction'
  const session = await host.start()
  assert.deepEqual(
    {
      npcMotion: startMessage.config.npcMotion,
      npcRun: startMessage.config.npcRun,
      npcAgenda: startMessage.config.npcAgenda,
    },
    {
      npcMotion: { profile: 'source-critter-motion-v1' },
      npcRun: { profile: 'source-critter-scripted-movement-v1' },
      npcAgenda: { profile: 'source-critter-recurring-agenda-v1' },
    },
  )
  assert.deepEqual(startMessage.config.pcMotion, { profile: 'selected-source-pc16086-private-walk-v1' })
  for (const key of ['npcMotion', 'npcRun', 'npcAgenda'] as const) {
    assert.equal(Object.isFrozen(host[key]), true)
    assert.equal(Object.hasOwn(session, key), false)
    assert.equal(Object.hasOwn(host.getState(), key), false)
  }
})

test('Source Agenda host policies require selected PC Walk and reject partial invalid or accessor tuples before fork', () => {
  const pc = { profile: 'selected-source-pc16086-private-walk-v1' },
    valid = {
      npcMotion: { profile: 'source-critter-motion-v1' },
      npcRun: { profile: 'source-critter-scripted-movement-v1' },
      npcAgenda: { profile: 'source-critter-recurring-agenda-v1' },
    }
  assert.throws(() => validateSourceNpcAgendaPolicies(undefined, valid), /requires --source-pc-walk/)
  assert.throws(() => validateSourceNpcAgendaPolicies({ profile: 'other' }, valid), /Invalid source PC motion policy/)
  let getters = 0,
    forks = 0
  const getter = () => {
      getters++
      throw Error('policy accessor must not run')
    },
    invalid = [
      null,
      [],
      {},
      { ...valid, extra: true },
      { npcMotion: valid.npcMotion, npcRun: valid.npcRun },
      { ...valid, npcMotion: { profile: 'selected-source-npc17106-private-walk-run-v1' } },
      { ...valid, npcRun: { profile: 'selected-source-lukan-scripted-run-v1' } },
      { ...valid, npcAgenda: { profile: 'other' } },
      { ...valid, npcAgenda: { profile: 'source-critter-recurring-agenda-v1', extra: true } },
      Object.create(valid),
      Object.defineProperty({ ...valid }, 'npcAgenda', { get: getter }),
      { ...valid, npcAgenda: Object.defineProperty({}, 'profile', { get: getter }) },
    ]
  for (const value of invalid)
    assert.throws(() => validateSourceNpcAgendaPolicies(pc, value), /Invalid Source NPC agenda policies/)
  const base = {
    entryPath: __filename,
    dataPath: path.dirname(__filename),
    mapId: 'Bates',
    fork() {
      forks++
      throw Error('invalid Source tuple must refuse before fork')
    },
  }
  for (const options of [
    { ...valid },
    { pcMotion: pc, npcAgenda: valid.npcAgenda },
    { pcMotion: pc, ...valid, npcRun: { profile: 'other' } },
  ])
    assert.throws(
      () => new LocalServerHost({ ...base, ...options }),
      /requires --source-pc-walk|Invalid Source NPC agenda policies/,
    )
  assert.equal(getters, 0)
  assert.equal(forks, 0)
  const copied = validateSourceNpcAgendaPolicies(pc, valid)
  assert.equal(Object.isFrozen(copied), true)
  assert.equal(copied !== valid, true, 'host copies the explicit policy tuple')
})

test('ordinary desktop host startup sends no Source Agenda tuple without explicit opt in', async t => {
  let startMessage
  const { host } = fixture(t, 'ready', {
    fork(...args: [modulePath: string, args?: readonly string[], options?: import('node:child_process').ForkOptions]) {
      const child = fork(...args),
        send = child.send.bind(child)
      child.send = (message, ...rest) => {
        if (message.type === 'start') startMessage = message
        return send(message, ...rest)
      }
      return child
    },
  })
  const session = await host.start()
  for (const key of ['npcMotion', 'npcRun', 'npcAgenda'] as const) {
    assert.equal(host[key], undefined)
    assert.equal(Object.hasOwn(startMessage.config, key), false)
    assert.equal(Object.hasOwn(session, key), false)
    assert.equal(Object.hasOwn(host.getState(), key), false)
  }
})

test('desktop session protocol scalar matches canonical shared authority wire version', () => {
  // Read the tiny canonical source rather than requiring a full Core bundle in
  // Electron's CommonJS parent or importing outside its desktop rootDir.
  const source = fs.readFileSync(
    path.resolve(__dirname, '../../@openarcanum/agate/src/shared/AuthorityProtocol.ts'),
    'utf8',
  )
  const declaration = /^export const AUTHORITY_PROTOCOL_VERSION = ([0-9]+) as const$/m.exec(source)
  assert.ok(declaration, 'canonical authority protocol must retain its explicit literal contract')
  assert.equal(LOCAL_AUTHORITY_PROTOCOL_VERSION, Number(declaration[1]))
})
