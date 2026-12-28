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
const { MAP_ID, PATROLLER_ID, NPC_ID } = require('../../../examples/inventory-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
let checkpointSchemaVersion: number
before(async () => {
  const { build } = await import('esbuild')
  const bundle = await build({
    stdin: {
      contents:
        "export { createAuthorityServer, CHECKPOINT_SCHEMA_VERSION } from './server/authority/AuthorityServer.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'companion-network-tests.ts',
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
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-companion-network-'))
  await fs.cp(path.join(root, 'examples/inventory-workshop/data'), directory, { recursive: true })
  const server = make({
    dataPath: directory,
    mapId: MAP_ID,
    tickMs: 1000,
    checkpointPath: path.join(directory, 'checkpoint.json'),
  })
  const clients: ReturnType<typeof io>[] = [],
    snapshots: unknown[] = [],
    presentations: unknown[] = []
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
    if (role === 'observer') {
      socket.on('authority:snapshot', value => snapshots.push(value))
      socket.on('authority:presentation', value => presentations.push(value))
    }
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve)
      socket.once('connect_error', reject)
      socket.connect()
    })
    const joined = await socket.timeout(3000).emitWithAck('authority:join', { version: AUTHORITY_PROTOCOL_VERSION })
    assert.equal(joined.ok, true)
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
  const tick = (count: number, elapsed = 250) => {
    for (let index = 0; index < count; index++) server.advanceSimulation(server.scriptTickAt + elapsed)
  }
  return {
    server,
    directory,
    owner,
    observer,
    snapshots,
    presentations,
    command,
    tick,
    order: (order: string, revision = server.revision, fields: object = {}, socket = owner) =>
      command('companion-order', { targetId: PATROLLER_ID, order, expectedRevision: revision, ...fields }, socket),
  }
}
const privateRow = value => value.result.companions.find(row => row.id === PATROLLER_ID)
const distance = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])
function assertPrivate(snapshot: unknown) {
  const text = JSON.stringify(snapshot)
  for (const key of ['ownerId', 'leaderId', 'order', 'actions', 'scores', 'intent', 'memory'])
    assert.equal(text.includes(`"${key}":`), false, key)
}

test('private companion reads and authenticated orders preserve pose views and never disclose ownership or order to observers', async t => {
  const f = await fixture(t),
    before = f.server.revision
  const read = await f.command('companions')
  assert.equal(read.ok, true)
  assert.equal(f.server.revision, before)
  assert.equal(privateRow(read).ownerId, '0')
  assert.equal(privateRow(read).order, 'patrol')
  assert.deepEqual(
    privateRow(read).actions.map(row => row.order),
    ['follow', 'wait', 'patrol'],
  )
  f.tick(2)
  assert.ok(f.server.revision > read.revision)
  const follow = await f.order('follow', read.revision)
  assert.equal(follow.ok, true, follow.message)
  assert.equal(privateRow(follow).order, 'follow')
  assert.equal(f.server.getSnapshot().actors[0].lastCommand.result.kind, 'companion-order')
  assert.equal(Object.hasOwn(f.server.getSnapshot().actors[0].lastCommand, 'targetId'), false)
  const stale = await f.order('wait', read.revision)
  assert.equal(stale.code, 'STALE_REVISION')
  const unchangedRevision = f.server.revision
  assert.equal((await f.order('follow')).ok, true)
  assert.equal(f.server.revision, unchangedRevision, 'same order is an idempotent no-op')
  assert.equal((await f.command('companions', {}, f.observer)).code, 'FORBIDDEN')
  assert.equal((await f.order('wait', f.server.revision, {}, f.observer)).code, 'FORBIDDEN')
  for (
    let index = 0;
    index < 64 && distance(f.server.getSnapshot().npcs[0].location, f.server.getSnapshot().actors[0].location) > 2;
    index++
  )
    f.tick(1)
  const pose = f.server.getSnapshot().npcs.find(row => row.id === PATROLLER_ID)
  assert.ok(distance(pose.location, f.server.getSnapshot().actors[0].location) <= 2)
  assert.equal(pose.movement, null)
  await new Promise(resolve => setImmediate(resolve))
  f.snapshots.forEach(assertPrivate)
  assertPrivate(f.server.getSnapshot())
  assert.deepEqual(f.presentations, [])
})

test('Wait immediately cancels a moving follower, checkpoints restore its owned order, and patrol resumes the original route', async t => {
  const f = await fixture(t)
  assert.equal((await f.order('follow')).ok, true)
  f.tick(2)
  const moving = f.server.ai.snapshot()
  assert.notEqual(moving.brains[0].movement, null)
  const stoppedAt = [...moving.brains[0].location],
    reserved: [number, number] = [...moving.brains[0].movement.to]
  assert.equal((await f.order('wait')).ok, true)
  assert.equal(f.server.ai.isReserved(reserved), false)
  assert.deepEqual(f.server.getSnapshot().npcs[0].location, stoppedAt)
  assert.equal(f.server.getSnapshot().npcs[0].movement, null)
  f.tick(12)
  assert.deepEqual(f.server.getSnapshot().npcs[0].location, stoppedAt)
  assert.equal((await f.command('save')).ok, true)
  const saved = JSON.parse(await fs.readFile(path.join(f.directory, 'checkpoint.json'), 'utf8'))
  assert.equal(saved.version, checkpointSchemaVersion)
  assert.equal(saved.ai.version, 2)
  assert.equal(saved.ai.maps[0].state.version, 4)
  assert.deepEqual(saved.ai.maps[0].state.brains[0].order, { kind: 'wait', leaderId: '0' })
  assert.equal((await f.order('patrol')).ok, true)
  f.tick(8)
  assert.notDeepEqual(f.server.getSnapshot().npcs[0].location, stoppedAt)
  assert.equal((await f.command('load')).ok, true)
  assert.equal(privateRow(await f.command('companions')).order, 'wait')
  assert.deepEqual(f.server.getSnapshot().npcs[0].location, stoppedAt)
  f.tick(6)
  assert.deepEqual(f.server.getSnapshot().npcs[0].location, stoppedAt)
  assert.equal((await f.order('patrol')).ok, true)
  f.tick(24)
  assert.ok(distance(f.server.getSnapshot().npcs[0].location, [12, 10]) <= 3)
})

test('a faster companion cannot occupy the remaining route of an accepted player move', async t => {
  const f = await fixture(t)
  assert.equal((await f.order('follow')).ok, true)
  const moving = await f.command('move', { target: [12, 4] })
  assert.equal(moving.ok, true, moving.message)
  for (let index = 0; f.server.movement && index < 60; index++) {
    const movement = f.server.movement!,
      remaining = movement.path.slice(movement.index + 1)
    f.tick(1, 250)
    const follower = f.server.ai.snapshot().brains[0]!
    assert.ok(!follower.movement || !remaining.some(point => point.join(',') === follower.movement!.to.join(',')))
  }
  assert.equal(f.server.movement, null)
  assert.equal(f.server.lastCommand?.status, 'completed', f.server.lastCommand?.message)
  assert.deepEqual(f.server.getSnapshot().actors[0].location, [12, 4])
  f.tick(24)
  assert.ok(distance(f.server.getSnapshot().npcs[0].location, [12, 4]) <= 2)
})

test('companion commands reject forged leaders, stale schemas, unknown NPCs, pause, movement, IO, range and script ownership without mutating orders', async t => {
  const f = await fixture(t),
    baseline = f.server.ai.snapshot()
  for (const fields of [{ leaderId: 'other' }, { location: [1, 1] }, { order: 'attack' }, { targetId: NPC_ID }]) {
    const result = await f.order('follow', f.server.revision, fields)
    assert.equal(result.ok, false)
    assert.deepEqual(f.server.ai.snapshot(), baseline)
  }
  assert.equal((await f.command('pause')).ok, true)
  const read = await f.command('companions')
  assert.equal(read.ok, true)
  assert.ok(privateRow(read).actions.every(action => !action.available))
  assert.equal((await f.order('follow')).code, 'PAUSED')
  assert.equal((await f.command('resume')).ok, true)
  f.server.checkpointBusy = true
  assert.equal((await f.command('companions')).code, 'BUSY')
  assert.equal((await f.order('follow')).code, 'BUSY')
  f.server.checkpointBusy = false
  const original = f.server.scripts.canRunAi.bind(f.server.scripts)
  f.server.scripts.canRunAi = () => false
  assert.equal((await f.order('follow')).code, 'COMPANION_UNAVAILABLE')
  f.server.scripts.canRunAi = original
  const npc = [...f.server.map.entityManager.entities.values()].find(entity => entity.sourcePath === PATROLLER_ID)!
  npc.scriptOff = true
  assert.equal((await f.order('follow')).code, 'COMPANION_UNAVAILABLE')
  npc.scriptOff = false
  const location = f.server.player.base.location,
    point: [number, number] = [location.x, location.y]
  location.set([63, 63])
  assert.equal((await f.order('follow')).code, 'OUT_OF_RANGE')
  location.set(point)
  assert.equal((await f.command('move', { target: [5, 4] })).ok, true)
  assert.equal((await f.command('companions')).code, 'BUSY')
  assert.equal((await f.order('follow')).code, 'BUSY')
})

test('schema11 rejects forged companion owners/orders and older schema10 without changing the player or NPC state', async t => {
  const f = await fixture(t)
  await f.order('follow')
  f.tick(2)
  const saved = f.server.createCheckpoint(),
    before = f.server.ai.snapshot()
  for (const change of [
    value => {
      value.ai.maps[0].state.brains[0].order.leaderId = 'other-player'
    },
    value => {
      value.ai.maps[0].state.brains[0].order.kind = 'attack'
    },
    value => {
      value.ai.maps[0].state.brains[0].order.location = [12, 10]
    },
    value => {
      value.ai.version = 1
    },
  ]) {
    const document = structuredClone(saved)
    change(document)
    assert.throws(() => f.server.validateCheckpoint(document), { code: 'CHECKPOINT_INVALID' })
    assert.deepEqual(f.server.ai.snapshot(), before)
  }
  assert.throws(() => f.server.validateCheckpoint({ ...saved, version: 15 }), { code: 'CHECKPOINT_INCOMPATIBLE' })
})

test('a fresh authority restores a saved Follow order and mid-segment pose before resolving the restored leader', async t => {
  const f = await fixture(t)
  await f.order('follow')
  f.tick(2)
  assert.equal((await f.command('save')).ok, true)
  const saved = f.server.ai.snapshot(),
    actor = [...f.server.getSnapshot().actors[0].location]
  assert.notEqual(saved.brains[0].movement, null)
  await f.server.stop()
  const fresh = make({
    dataPath: f.directory,
    mapId: MAP_ID,
    checkpointPath: path.join(f.directory, 'checkpoint.json'),
  })
  try {
    await fresh.loadWorld()
    assert.equal(fresh.ai.snapshot().brains[0].order.kind, 'patrol', 'fresh startup does not silently load a save')
    const owner = { data: { joined: true, role: 'owner' } }
    const restored = await fresh.command(owner, {
      version: AUTHORITY_PROTOCOL_VERSION,
      id: 1,
      actorId: '0',
      type: 'load',
    })
    assert.equal(restored.ok, true)
    assert.deepEqual(fresh.ai.snapshot(), saved)
    assert.deepEqual(fresh.getSnapshot().actors[0].location, actor)
    const view = await fresh.command(owner, {
      version: AUTHORITY_PROTOCOL_VERSION,
      id: 2,
      actorId: '0',
      type: 'companions',
    })
    assert.equal(view.ok, true)
    assert.equal(privateRow(view).order, 'follow')
    for (
      let index = 0;
      index < 64 && distance(fresh.getSnapshot().npcs[0].location, fresh.getSnapshot().actors[0].location) > 2;
      index++
    )
      fresh.advanceSimulation(fresh.scriptTickAt + 250)
    assert.ok(distance(fresh.getSnapshot().npcs[0].location, fresh.getSnapshot().actors[0].location) <= 2)
  } finally {
    await fresh.stop()
  }
})
