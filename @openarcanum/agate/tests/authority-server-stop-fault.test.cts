// SPDX-License-Identifier: GPL-3.0-or-later
// Real public Server/Socket.IO teardown after an actual scheduler rejection and
// at the join boundary. No stop/transport callback is replaced. These bounded
// cases do not identify which await stalled the old private load3 probe.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & {
  _nodeModulePaths(directory: string): string[]
}
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const root = path.resolve(__dirname, '../../..')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export {createAuthorityServer} from './server/authority/AuthorityServer';",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'authority-server-stop-fault-tests.ts',
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
async function bounded<T>(promise: Promise<T>, milliseconds: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error(label)), milliseconds)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}
async function until(test: () => boolean, milliseconds: number, label: string) {
  const end = performance.now() + milliseconds
  while (!test()) {
    assert.ok(performance.now() < end, label)
    await new Promise<void>(resolve => setTimeout(resolve, 10))
  }
}
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-real-server-stop-fault-')),
    sockets: ReturnType<typeof io>[] = []
  const server = api.createAuthorityServer({ dataPath: directory, mapId: 'Combat workshop', tickMs: 25 })
  t.after(async () => {
    for (const socket of sockets) socket.disconnect()
    try {
      await bounded(server.stop(), 1500, 'real server teardown remained pending after socket retirement')
    } finally {
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  await fs.cp(path.join(root, 'examples/combat-workshop/data'), directory, { recursive: true })
  const connection = await server.start()
  const connect = async (role: 'owner' | 'observer', join = true) => {
    const socket = io(connection.url, {
      auth: {
        version: AUTHORITY_PROTOCOL_VERSION,
        token: role === 'owner' ? connection.ownerToken : connection.observerToken,
      },
      autoConnect: false,
      reconnection: false,
      forceNew: true,
      transports: ['websocket'],
      timeout: 1000,
    })
    sockets.push(socket)
    await bounded(
      new Promise<void>((resolve, reject) => {
        socket.once('connect', () => resolve())
        socket.once('connect_error', reject)
        socket.connect()
      }),
      1500,
      'real transport connection exceeded bound',
    )
    if (join) {
      const ack = await socket.timeout(1000).emitWithAck('authority:join', { version: AUTHORITY_PROTOCOL_VERSION })
      assert.equal(ack.ok, true)
      assert.equal(ack.role, role)
      assert.equal(ack.snapshot.version, AUTHORITY_PROTOCOL_VERSION)
    }
    return socket
  }
  return { server, connection, connect, sockets }
}
function retired(server: any) {
  assert.equal(server.stopped, true)
  assert.equal(server.timer, null)
  assert.equal(server.httpServer.listening, false)
  assert.equal(server.world.entityManager.entities.size, 0)
  assert.equal(server.world.entityManager.dynamicEntities.size, 0)
}

test('real socket server stop completes after a genuine idle scheduler finalizer fault', { timeout: 8000 }, async t => {
  const f = await fixture(t),
    owner = await f.connect('owner'),
    observer = await f.connect('observer'),
    host = f.server.scripts.engine.host,
    original = host.prepareFinalizedWorld
  let reached = 0
  const diagnostics: string[] = [],
    originalError = console.error
  // Only the real ScriptHost finalizer receives a controlled rejection. The
  // actual engine/timer records the fault and actual Socket.IO closes clients.
  host.prepareFinalizedWorld = () => {
    reached++
    throw Error('owned idle finalizer rejected before world publication')
  }
  console.error = (...args: unknown[]) => {
    const message = args.map(value => (typeof value === 'string' ? value : '<object>')).join(' ')
    if (message.includes('Script scheduler stopped:')) diagnostics.push(message)
    else originalError(...args)
  }
  try {
    await until(
      () => f.server.scripts.fault !== null,
      1500,
      'ordinary25ms scheduler did not reach controlled finalizer',
    )
    assert.ok(reached >= 1)
    assert.match(f.server.scripts.fault.message, /owned idle finalizer rejected/)
    assert.equal(diagnostics.length, 1)
  } finally {
    host.prepareFinalizedWorld = original
    console.error = originalError
  }
  const stopping = f.server.stop()
  assert.equal(f.server.stop() === stopping, true)
  await bounded(stopping, 1500, 'real stop remained pending after scheduler fault')
  retired(f.server)
  await until(() => !owner.connected && !observer.connected, 1000, 'real clients did not receive shutdown')
})

test('real stop at an owner join boundary resolves without waiting for another gameplay tick', {
  timeout: 8000,
}, async t => {
  const f = await fixture(t),
    owner = await f.connect('owner', false),
    transport = [...f.server.io.sockets.sockets.values()][0] as any
  assert.ok(transport?.connected)
  let stopping: Promise<void> | undefined
  transport.once('authority:join', () => {
    stopping = f.server.stop()
  })
  const acknowledgement = owner
    .timeout(1000)
    .emitWithAck('authority:join', { version: AUTHORITY_PROTOCOL_VERSION })
    .then(
      value => value,
      () => null,
    )
  await until(() => stopping !== undefined, 1000, 'actual join packet did not reach the real server')
  await bounded(stopping!, 1500, 'real join-boundary teardown remained pending')
  await acknowledgement
  retired(f.server)
  await until(() => !owner.connected, 1000, 'real owner socket remained connected after shutdown')
})
