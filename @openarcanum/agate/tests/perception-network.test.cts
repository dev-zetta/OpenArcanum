import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const Module = require('node:module') as typeof import('node:module')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const root = path.resolve(__dirname, '../../..')
const { MAP_ID, SENTINEL_ID, DOOR_ID } = require('../../../examples/perception-workshop/generate.cts')
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
let checkpointSchemaVersion: number
before(async () => {
  const { build } = await import('esbuild')
  const bundle = await build({
    stdin: {
      contents:
        "export { createAuthorityServer, CHECKPOINT_SCHEMA_VERSION } from './server/authority/AuthorityServer.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'perception-network-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(bundle.outputFiles[0].text, compiled.filename)
  make = compiled.exports.createAuthorityServer
  checkpointSchemaVersion = compiled.exports.CHECKPOINT_SCHEMA_VERSION
})
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-perception-network-'))
  await fs.cp(path.join(root, 'examples/perception-workshop/data'), directory, { recursive: true })
  const server = make({
    dataPath: directory,
    mapId: MAP_ID,
    tickMs: 1000,
    checkpointPath: path.join(directory, 'checkpoint.json'),
  })
  const clients: ReturnType<typeof io>[] = [],
    snapshots: ReturnType<AuthorityServer['getSnapshot']>[] = []
  t.after(async () => {
    clients.forEach(socket => socket.disconnect())
    await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const session = await server.start()
  clearInterval(server.timer)
  server.timer = null
  let id = 0
  async function connect(role: 'owner' | 'observer') {
    const socket = io(session.url, {
      auth: {
        version: AUTHORITY_PROTOCOL_VERSION,
        token: role === 'owner' ? session.ownerToken : session.observerToken,
      },
      transports: ['websocket'],
      autoConnect: false,
      reconnection: false,
      forceNew: true,
    })
    clients.push(socket)
    if (role === 'observer') socket.on('authority:snapshot', value => snapshots.push(value))
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve)
      socket.once('connect_error', reject)
      socket.connect()
    })
    assert.equal(
      (await socket.timeout(3000).emitWithAck('authority:join', { version: AUTHORITY_PROTOCOL_VERSION })).ok,
      true,
    )
    return socket
  }
  const owner = await connect('owner'),
    observer = await connect('observer')
  const command = (type: string, fields: object = {}, socket = owner) =>
    socket.timeout(3000).emitWithAck('authority:command', {
      version: AUTHORITY_PROTOCOL_VERSION,
      id: ++id,
      actorId: '0',
      type,
      ...fields,
    })
  const tick = (count = 1) => {
    for (let i = 0; i < count; i++) server.advanceSimulation(server.scriptTickAt + 250)
  }
  async function action(type: string, fields: object = {}) {
    const result = await command(type, fields)
    assert.equal(result.ok, true, result.message)
    if (server.movement) server.advanceMovement(server.movement.startedAt + 120000)
    assert.equal(server.movement, null)
    return result
  }
  return {
    server,
    directory,
    observer,
    snapshots,
    command,
    tick,
    action,
    brain: () => server.ai.snapshot().brains.find(row => row.id === SENTINEL_ID)!,
  }
}
function assertPrivate(snapshot: unknown) {
  const encoded = JSON.stringify(snapshot)
  for (const key of [
    'lastSeen',
    'visible',
    'nextSenseMs',
    'sightingGeneration',
    'consumedGeneration',
    'selection',
    'memory',
    'scores',
  ]) {
    assert.equal(encoded.includes(`"${key}":`), false, key)
  }
}
test('loopback perception uses closed-door/wall LOS and remembered points while publishing only NPC poses', async t => {
  const f = await fixture(t)
  f.tick(4)
  assert.equal(f.brain().lastSeen, null)
  await f.action('move', { target: [4, 3] })
  f.tick(2)
  assert.equal(f.brain().lastSeen, null, 'solid wall blocks sight')
  await f.action('use', { targetId: DOOR_ID })
  f.tick()
  assert.equal(f.server.doors.states.get(DOOR_ID)!.open, true)
  const acquired = structuredClone(f.brain().lastSeen)
  assert.ok(acquired)
  assert.equal(acquired.targetId, '0')
  assert.equal(f.brain().visible, true)
  assert.deepEqual(acquired.position, f.server.getSnapshot().actors[0].location)
  await f.action('use', { targetId: DOOR_ID })
  f.tick()
  assert.equal(f.brain().visible, false)
  assert.equal(f.brain().selection?.intentId, 'investigate')
  await f.action('move', { target: [2, 8] })
  f.tick(2)
  assert.deepEqual(f.brain().lastSeen, acquired, 'hidden relocation cannot refresh NPC knowledge')
  assert.notDeepEqual(f.server.getSnapshot().actors[0].location, acquired.position)
  assert.equal((await f.command('save', {}, f.observer)).code, 'FORBIDDEN')
  for (let i = 0; i < 50; i++) f.tick()
  assert.equal(f.brain().lastSeen, null, 'memory expires on the server clock while the player is idle')
  assert.notEqual(f.brain().selection?.intentId, 'investigate')
  f.tick(140)
  assert.deepEqual(f.brain().location, [9, 5])
  assert.equal(f.brain().fault, null)
  await new Promise(resolve => setImmediate(resolve))
  assert.ok(f.snapshots.length > 0)
  f.snapshots.forEach(assertPrivate)
  assertPrivate(f.server.getSnapshot())
  assert.deepEqual(Object.keys(f.server.getSnapshot().npcs[0]).sort(), ['id', 'location', 'movement', 'sourcePose'])
})
test('schema11 restores private perception without sensing through live state; pause and checkpoint IO freeze it', async t => {
  const f = await fixture(t)
  await f.action('use', { targetId: DOOR_ID })
  f.tick()
  await f.action('use', { targetId: DOOR_ID })
  f.tick(2)
  const checkpoint = f.server.createCheckpoint()
  assert.ok('maps' in checkpoint.ai)
  assert.equal(checkpoint.version, checkpointSchemaVersion)
  assert.equal(checkpoint.ai.version, 2)
  assert.equal(checkpoint.ai.maps[0].state.version, 4)
  assert.equal(checkpoint.ai.maps[0].state.clockMs, checkpoint.scripts.engine.clockMs)
  assert.ok(checkpoint.ai.maps[0].state.brains[0].lastSeen)
  assert.notEqual(checkpoint.ai.maps[0].state.brains[0].movement, null)
  await f.command('pause')
  const frozen = f.server.ai.snapshot()
  f.tick(80)
  assert.deepEqual(f.server.ai.snapshot(), frozen)
  await f.command('resume')
  f.server.checkpointBusy = true
  f.tick(80)
  assert.deepEqual(f.server.ai.snapshot(), frozen)
  f.server.checkpointBusy = false
  await f.action('use', { targetId: DOOR_ID })
  f.tick(3)
  assert.equal(f.brain().visible, true)
  f.server.applyCheckpoint(f.server.validateCheckpoint(checkpoint))
  assert.deepEqual(f.server.ai.snapshot(), checkpoint.ai.maps[0].state)
  assert.equal(f.server.doors.states.get(DOOR_ID)!.open, false, 'restored closed door controls the next sample')
  const before = f.server.ai.snapshot()
  for (const change of [
    value => {
      value.ai.maps[0].state.brains[0].lastSeen.targetId = 'unregistered-player'
    },
    value => {
      value.ai.maps[0].state.brains[0].lastSeen.position = [999, 999]
    },
    value => {
      value.ai.maps[0].state.brains[0].lastSeen.expiresAtMs++
    },
    value => {
      value.ai.maps[0].state.brains[0].visible = true
    },
    value => {
      value.ai.maps[0].state.brains[0].sightingGeneration = -1
    },
    value => {
      value.ai.maps[0].state.brains[0].nextSenseMs = -1
    },
  ]) {
    const invalid = structuredClone(checkpoint)
    change(invalid)
    assert.throws(() => f.server.validateCheckpoint(invalid), { code: 'CHECKPOINT_INVALID' })
    assert.deepEqual(f.server.ai.snapshot(), before)
  }
  assert.throws(() => f.server.validateCheckpoint({ ...checkpoint, version: 15 }), { code: 'CHECKPOINT_INCOMPATIBLE' })
  f.tick()
  assert.equal(f.brain().visible, false)
  assert.deepEqual(f.brain().lastSeen, checkpoint.ai.maps[0].state.brains[0].lastSeen)
})
