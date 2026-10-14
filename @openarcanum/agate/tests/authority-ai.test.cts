import type AuthorityAi from '../dist-types/server/authority/AuthorityAi'
import type { AuthorityMap, AuthorityEntity, AuthorityTile, Position } from '../dist-types/server/authority/AuthorityTypes'
import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
const { MAP_ID, PATROLLER_ID, BOX_ID, TOKEN_ID, DOOR_ID, SCRIPTED_DOOR_ID } = require('../../../examples/inventory-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let Ai: typeof AuthorityAi
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({ stdin: { contents: "export {default as Ai} from './server/authority/AuthorityAi.ts'; export {createAuthorityServer} from './server/authority/AuthorityServer.ts';",
    resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'authority-ai-tests.ts' },
    bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false,
    external: ['electron', 'workerpool'], loader: { '.glsl': 'text' } })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename); Ai = compiled.exports.Ai; make = compiled.exports.createAuthorityServer
})
function flags(initial: string[] = []) {
  const values = new Set(initial)
  return { has: (value: string) => values.has(value), hasAny: (list: string[]) => list.some(value => values.has(value)),
    add: (value: string) => values.add(value), remove: (value: string) => values.delete(value), [Symbol.iterator]: () => values.values() }
}
function profile(objectId = 'npc-a', changes: object = {}) {
  return { id: `test:${objectId}`, objectId, home: [5, 1] as Position, waypoints: [[4, 1], [4, 2]] as Position[],
    stepGameMs: 80, waypointWaitGameMs: 160, thinkGameMs: 80, leash: 2, switchMargin: 0.1, minCommitGameMs: 80, ...changes }
}
function fixture(rows: { id: string; location: Position; profile?: ReturnType<typeof profile>; flags?: string[] }[] = [
  { id: 'npc-a', location: [1, 1], profile: profile() },
]) {
  const tiles = new Map<string, AuthorityTile>(), entities = new Map<string, AuthorityEntity>()
  const getTile = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= 64 || y >= 64) return undefined
    const key = `${x},${y}`
    if (!tiles.has(key)) tiles.set(key, { type: 'Grass' })
    return tiles.get(key)!
  }
  const map = { width: 1, height: 1, entityManager: { entities }, getTile,
    isTileBlocked(x, y) {
      if (typeof x === 'object') { y = x.y; x = x.x }
      const tile = getTile(x, y)
      if (!tile?.type || tile.blocked) return true
      return [...entities.values()].some(entity => entity.base.location.x === x && entity.base.location.y === y
        && !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'NoBlock']) && !(entity.scriptOff ?? entity.base.flags.has('Off')))
    },
    pathFind: { findPath(origin, target) {
      const result = [{ x: origin.x, y: origin.y }]
      let x = origin.x, y = origin.y
      while (x !== target.x || y !== target.y) {
        if (x !== target.x) x += Math.sign(target.x - x)
        else y += Math.sign(target.y - y)
        result.push({ x, y })
        if (result.length > 128) break
      }
      return result
    } },
  } as unknown as AuthorityMap
  for (const row of rows) {
    const entity = { id: row.id, sourcePath: row.id, map, base: { type: 'Npc', prototype: 1,
      location: { x: row.location[0], y: row.location[1] }, flags: flags(row.flags) }, npc: row.profile ? { aiProfile: row.profile.id } : {} } as unknown as AuthorityEntity
    entities.set(entity.id, entity); const tile = getTile(...row.location)!
    if (!tile.Npc) tile.Npc = {}
    ;(tile.Npc as Record<string, AuthorityEntity>)[entity.id] = entity
  }
  const rules = { format: 'openarcanum-ai-profiles', version: 1, profiles: rows.flatMap(row => row.profile ? [row.profile] : []) }
  return { map, entities, getTile, rules, create: () => new Ai(map, rules) }
}
const allowed = () => true
function at(ai: AuthorityAi, nowMs: number, canRun = allowed, reserved: Position | null = null) {
  return ai.tick(nowMs, canRun, reserved)
}

test('authority AI opts in only explicitly bound NPC profiles and validates the catalog', () => {
  const empty = fixture([{ id: 'npc-a', location: [1, 1] }])
  assert.deepEqual(new Ai(empty.map, null).snapshots(), [])
  const bound = fixture()
  assert.throws(() => new Ai(bound.map, null), /absent profile catalog/)
  for (const mutate of [
    rules => { rules.version = 2 }, rules => { rules.profiles[0].stepGameMs = 0 },
    rules => { rules.profiles[0].switchMargin = NaN }, rules => { rules.profiles[0].waypoints = [[63, 63]] },
    rules => { rules.profiles[0].objectId = 'missing' }, rules => { rules.profiles[0].extra = true },
  ]) {
    const rules = structuredClone(bound.rules); mutate(rules)
    assert.throws(() => new Ai(bound.map, rules), /Invalid AI state/)
  }
})
test('idle-server updates return an NPC to its post, then patrol with saved tree waits', () => {
  const f = fixture(), ai = f.create()
  assert.equal(at(ai, 0), true); assert.equal(ai.diagnostics()[0].intent.intentId, 'return-to-post')
  assert.deepEqual(ai.snapshots()[0].movement, { from: [1, 1], to: [2, 1], elapsedMs: 0, durationMs: 10 })
  for (const time of [80, 160, 240, 320, 400, 480, 560]) at(ai, time)
  assert.deepEqual(ai.snapshots()[0].location, [5, 1]); assert.equal(ai.diagnostics()[0].intent, null)
  assert.equal(f.getTile(1, 1).Npc['npc-a'], undefined); assert.equal(f.getTile(5, 1).Npc['npc-a'], f.entities.get('npc-a'))
  at(ai, 640); assert.equal(ai.diagnostics()[0].intent.intentId, 'patrol')
  at(ai, 720); assert.deepEqual(ai.snapshots()[0].location, [4, 1])
  assert.deepEqual(ai.snapshot().brains[0].memory.active['patrol.wait'], { kind: 'wait', startedAtMs: 720 })
  at(ai, 879); assert.equal(ai.snapshot().brains[0].waypointIndex, 0)
  at(ai, 880); assert.equal(ai.snapshot().brains[0].waypointIndex, 1)
  assert.equal(ai.snapshot().brains[0].memory.active['patrol.wait'], undefined)
  assert.deepEqual(Object.keys(ai.snapshots()[0]).sort(), ['id', 'location', 'movement'])
  assert.ok(ai.diagnostics()[0].scores.length > 0)
})
test('script, Off and destroyed hard gates cancel movement immediately and release reservations', () => {
  for (const gate of ['script', 'Off', 'Destroyed']) {
    const f = fixture(), ai = f.create(), entity = f.entities.get('npc-a')!
    at(ai, 0); assert.equal(ai.isReserved([2, 1]), true)
    if (gate !== 'script') (entity.base.flags as ReturnType<typeof flags>).add(gate)
    assert.equal(at(ai, 1, () => gate !== 'script'), true)
    assert.equal(ai.isReserved([2, 1]), false); assert.equal(ai.snapshot().brains[0].selection, null)
    assert.deepEqual(ai.snapshot().brains[0].memory.active, {}); assert.deepEqual(ai.snapshots()[0].location, [1, 1])
    assert.equal(ai.diagnostics()[0].interruption, 'authority-gate')
  }
  const f = fixture([{ id: 'npc-a', location: [1, 1], profile: profile(), flags: ['Off'] }]), ai = f.create()
  at(ai, 0); assert.equal(ai.snapshots()[0].movement, null)
  f.entities.get('npc-a').scriptOff = false
  at(ai, 1); assert.notEqual(ai.snapshots()[0].movement, null)
})
test('new obstacles and player reservations stop pending NPC motion before occupancy changes', () => {
  for (const blockedBy of ['tile', 'player']) {
    const f = fixture(), ai = f.create(); at(ai, 0)
    if (blockedBy === 'tile') f.getTile(2, 1).blocked = true
    at(ai, 80, allowed, blockedBy === 'player' ? [2, 1] : null)
    assert.deepEqual(ai.snapshots()[0].location, [1, 1]); assert.equal(ai.snapshots()[0].movement, null)
    assert.equal(ai.isReserved([2, 1]), false); assert.equal(ai.snapshot().brains[0].blockedUntilMs, 160)
    assert.equal(ai.diagnostics()[0].interruption, 'route-blocked')
    assert.equal(f.getTile(1, 1).Npc['npc-a'], f.entities.get('npc-a'))
    assert.equal(f.getTile(2, 1).Npc?.['npc-a'], undefined)
  }
})
test('stable NPC ordering arbitrates competing tile reservations and protects diagonal corners', () => {
  const shared = { home: [5, 5], waypoints: [[5, 5]], leash: 2 }
  const f = fixture([{ id: 'npc-b', location: [6, 5], profile: profile('npc-b', shared) },
    { id: 'npc-a', location: [4, 5], profile: profile('npc-a', shared) }]), ai = f.create()
  at(ai, 0)
  assert.equal(ai.snapshots()[0].id, 'npc-a'); assert.deepEqual(ai.snapshots()[0].movement.to, [5, 5])
  assert.equal(ai.snapshots()[1].movement, null); assert.equal(ai.isReserved([5, 5], 'npc-a'), false)
  assert.equal(ai.isReserved([5, 5], 'npc-b'), true)
  const diagonal = fixture([{ id: 'npc-a', location: [1, 1], profile: profile('npc-a', { home: [2, 2], waypoints: [[2, 2]] }) }])
  diagonal.map.pathFind.findPath = (() => [{ x: 1, y: 1 }, { x: 2, y: 2 }]) as unknown as AuthorityMap['pathFind']['findPath']
  diagonal.getTile(1, 2).blocked = true
  const other = diagonal.create(); at(other, 0)
  assert.equal(other.snapshots()[0].movement, null); assert.equal(other.diagnostics()[0].interruption, 'no-safe-route')
})
test('checkpoint restoration atomically restores NPC pose, active task, wait, reservations and clock', () => {
  const f = fixture(), ai = f.create(); at(ai, 0); at(ai, 40)
  const saved = ai.snapshot(); assert.equal(ai.snapshots()[0].movement.elapsedMs, 5)
  at(ai, 80); assert.deepEqual(ai.snapshots()[0].location, [2, 1])
  const before = ai.snapshot(), prepared = ai.prepareRestore(saved, saved.clockMs)
  assert.deepEqual(prepared.positions.get('npc-a'), [1, 1]); assert.deepEqual(prepared.reservations, [[2, 1]])
  assert.deepEqual(ai.snapshot(), before)
  prepared.apply(); assert.deepEqual(ai.snapshot(), saved); assert.equal(ai.isReserved([2, 1]), true)
  assert.equal(f.getTile(1, 1).Npc['npc-a'], f.entities.get('npc-a')); assert.equal(f.getTile(2, 1).Npc['npc-a'], undefined)
  prepared.rollback(); assert.deepEqual(ai.snapshot(), before); assert.equal(f.getTile(2, 1).Npc['npc-a'], f.entities.get('npc-a'))
  const restarted = fixture(), second = restarted.create(), restored = second.prepareRestore(saved, saved.clockMs)
  restored.apply(); at(second, 79); assert.deepEqual(second.snapshots()[0].location, [1, 1])
  at(second, 80); assert.deepEqual(second.snapshots()[0].location, [2, 1])
})
test('hostile saved intent, task, movement and clock records reject before changing live state', () => {
  const f = fixture(), ai = f.create(); at(ai, 0); at(ai, 40)
  const before = ai.snapshot()
  for (const mutate of [
    value => { value.clockMs++ }, value => { value.brains[0].id = 'missing' },
    value => { value.brains[0].selection.intentId = 'attack' }, value => { value.brains[0].selection.targetKey = 'wrong' },
    value => { value.brains[0].selection.selectedAtMs = 41 }, value => { value.brains[0].waypointIndex = 99 },
    value => { value.brains[0].memory.active['deleted-node'] = { kind: 'action', state: null } },
    value => { value.brains[0].memory.active['return.move'] = { kind: 'wait', startedAtMs: 0 } },
    value => { value.brains[0].movement.to = [3, 1] }, value => { value.brains[0].movement.startedAtMs = 41 },
    value => { value.brains[0].selection = null }, value => { value.brains[0].fault = 'fault with active task' },
  ]) {
    const saved = structuredClone(before); mutate(saved)
    assert.throws(() => ai.prepareRestore(saved, before.clockMs)); assert.deepEqual(ai.snapshot(), before)
    assert.equal(f.getTile(1, 1).Npc['npc-a'], f.entities.get('npc-a'))
  }
})
test('unwritable NPC placement faults safely without leaking partial pose or tile occupancy', () => {
  const f = fixture(), ai = f.create(), entity = f.entities.get('npc-a')!
  at(ai, 0)
  Object.defineProperty(entity.base.location, 'x', { value: 1, writable: false, configurable: true, enumerable: true })
  const errors: unknown[][] = [], previous = console.error
  console.error = (...args: unknown[]) => { errors.push(args) }
  try { at(ai, 80); at(ai, 160) } finally { console.error = previous }
  assert.equal(errors.length, 1); assert.equal(ai.snapshots()[0].movement, null); assert.deepEqual(ai.snapshots()[0].location, [1, 1])
  assert.match(ai.diagnostics()[0].fault, /not writable/); assert.equal(ai.isReserved([2, 1]), false)
  assert.equal(f.getTile(1, 1).Npc['npc-a'], entity); assert.equal(f.getTile(2, 1).Npc?.['npc-a'], undefined)
})
test('NPC brains and progress stay isolated across worlds and disposal cancels future work', () => {
  const first = fixture(), second = fixture(), a = first.create(), b = second.create()
  at(a, 0); at(a, 80)
  assert.deepEqual(b.snapshot().brains[0].location, [1, 1]); assert.equal(b.snapshot().brains[0].selection, null)
  assert.equal(b.snapshot().clockMs, 0); assert.equal(b.isReserved([2, 1]), false)
  a.dispose(); assert.deepEqual(a.snapshots(), []); assert.equal(at(a, 160), false)
  assert.equal(at(b, 0), true); assert.equal(b.isReserved([2, 1]), true)
})

test('targeted interaction cancellation releases only its reservation without ticking another NPC or advancing time', () => {
  const f = fixture([
    { id: 'npc-a', location: [1, 1], profile: profile('npc-a') },
    { id: 'npc-b', location: [1, 10], profile: profile('npc-b', { home: [5, 10], waypoints: [[4, 10], [4, 11]] }) },
  ]), ai = f.create()
  const idle = ai.snapshot(), diagnostics = ai.diagnostics()
  assert.equal(ai.cancel(undefined, 'conversation'), false)
  assert.equal(ai.cancel('unknown-npc', 'conversation'), false)
  assert.deepEqual(ai.snapshot(), idle); assert.deepEqual(ai.diagnostics(), diagnostics)
  at(ai, 0); at(ai, 40)
  const before = ai.snapshot(), other = before.brains.find(brain => brain.id === 'npc-b')
  assert.equal(ai.isReserved([2, 1]), true); assert.equal(ai.isReserved([2, 10]), true)
  assert.equal(ai.cancel('npc-a', 'conversation'), true)
  const after = ai.snapshot(), target = after.brains.find(brain => brain.id === 'npc-a')
  assert.equal(after.clockMs, before.clockMs); assert.deepEqual(target.location, [1, 1])
  assert.equal(target.movement, null); assert.equal(target.selection, null); assert.deepEqual(target.memory.active, {})
  assert.equal(ai.isReserved([2, 1]), false); assert.equal(ai.isReserved([2, 10]), true)
  assert.deepEqual(after.brains.find(brain => brain.id === 'npc-b'), other)
  assert.equal(ai.diagnostics().find(row => row.id === 'npc-a').interruption, 'conversation')
  assert.equal(f.getTile(1, 1).Npc['npc-a'], f.entities.get('npc-a'))
  assert.equal(f.getTile(1, 10).Npc['npc-b'], f.entities.get('npc-b'))
})

async function integrated(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-authority-ai-'))
  await fs.cp(path.join(root, 'examples/inventory-workshop/data'), directory, { recursive: true })
  const server = make({ dataPath: directory, mapId: MAP_ID, checkpointPath: path.join(directory, 'checkpoint.json') })
  await server.loadWorld()
  const snapshots: ReturnType<AuthorityServer['getSnapshot']>[] = []
  server.io = { close(callback: () => void) { callback() }, to() { return { emit(event: string, payload) {
    if (event === 'authority:snapshot') snapshots.push(payload)
  } } } } as unknown as AuthorityServer['io']
  t.after(async () => { await server.stop(); await fs.rm(directory, { recursive: true, force: true }) })
  const owner = { data: { joined: true, role: 'owner' } }
  return { server, snapshots, directory, command(type: string, fields: object = {}) {
    return server.command(owner, { version: 3, id: server.lastCommandId + 1, actorId: '0', type, ...fields })
  }, ticks(count: number, elapsedMs = 250) {
    for (let index = 0; index < count; index++) server.advanceSimulation(server.scriptTickAt + elapsedMs)
  } }
}
test('integrated authority publishes autonomous NPC poses while the player remains idle and hides brain diagnostics', async t => {
  const f = await integrated(t), actor = f.server.getSnapshot().actors[0]
  const before = [...actor.location]
  assert.equal(f.server.movement, null)
  f.ticks(3)
  const snapshot = f.server.getSnapshot(), patroller = snapshot.npcs.find(row => row.id === PATROLLER_ID)
  assert.deepEqual(snapshot.actors[0].location, before); assert.deepEqual(patroller.location, [9, 10])
  assert.ok(f.snapshots.length > 0); assert.equal(f.server.movement, null)
  assert.deepEqual(Object.keys(patroller).sort(), ['id', 'location', 'movement'])
  for (const field of ['selection', 'scores', 'considerations', 'memory', 'waypointIndex', 'fault', 'nextThinkMs']) assert.equal(Object.hasOwn(patroller, field), false)
})
test('integrated pause/resume and checkpoint IO freeze NPC task time without catching up', async t => {
  const f = await integrated(t); f.ticks(1)
  assert.notEqual(f.server.getSnapshot().npcs[0].movement, null)
  assert.equal((await f.command('pause')).ok, true)
  const frozen = f.server.ai.snapshot(); f.ticks(1, 10000)
  assert.deepEqual(f.server.ai.snapshot(), frozen)
  assert.equal((await f.command('resume')).ok, true)
  f.ticks(1, 10); assert.equal(f.server.ai.snapshot().clockMs, frozen.clockMs + 80)
  const checkpointFrozen = f.server.ai.snapshot()
  f.server.checkpointBusy = true; f.ticks(1, 10000)
  assert.deepEqual(f.server.ai.snapshot(), checkpointFrozen)
  f.server.checkpointBusy = false; f.ticks(1, 10)
  assert.equal(f.server.ai.snapshot().clockMs, checkpointFrozen.clockMs + 80)
  assert.deepEqual(f.server.getSnapshot().npcs[0].location, [8, 10])
})
test('integrated schema9 checkpoints restore mid-step NPCs and reject collisions against restored poses', async t => {
  const f = await integrated(t); f.ticks(2)
  const saved = f.server.createCheckpoint()
  assert.equal(saved.version, 9); assert.equal(saved.scripts.version, 2)
  assert.equal(saved.rulesVersion, 'movement-doors-ownership-attributes-weight-scripts-ai-companions-v13')
  assert.equal(saved.ai.clockMs, saved.scripts.engine.clockMs); assert.notEqual(saved.ai.brains[0].movement, null)
  f.ticks(8); assert.notDeepEqual(f.server.ai.snapshot(), saved.ai)
  f.server.applyCheckpoint(f.server.validateCheckpoint(saved))
  assert.deepEqual(f.server.ai.snapshot(), saved.ai); assert.equal(f.server.ai.isReserved([9, 10]), true)
  const before = f.server.createCheckpoint()
  for (const mutate of [
    document => { document.actor.location = [...document.ai.brains[0].location] },
    document => { document.actor.location = [...document.ai.brains[0].movement.to] },
    document => { document.ai.brains[0].movement.to = [9, 9]; document.actor.location = [9, 10] },
    document => { document.ai.brains[0].movement.to = [9, 9]; document.actor.location = [8, 9] },
    document => { document.ai.brains[0].location = [6, 5]; document.ai.brains[0].movement.from = [6, 5]; document.ai.brains[0].movement.to = [7, 4] },
    document => { document.ai.brains[0].location = [6, 4]; document.ai.brains[0].movement = null; document.ai.brains[0].selection = null; document.ai.brains[0].memory.active = {} },
    document => { document.ai.clockMs++ },
    document => { document.ai.brains[0].memory.active.deleted = { kind: 'action', state: null } },
  ]) {
    const invalid = structuredClone(before); mutate(invalid)
    assert.throws(() => f.server.validateCheckpoint(invalid), { code: 'CHECKPOINT_INVALID' })
    assert.deepEqual(f.server.ai.snapshot(), before.ai)
    assert.deepEqual(f.server.getSnapshot().actors[0].location, before.actor.location)
  }
  f.ticks(1)
  assert.deepEqual(f.server.getSnapshot().npcs[0].location, [9, 10])
})

test('loopback NPC pose revisions preserve a prior item view while inventory, door, script and pause mutations invalidate it', { timeout: 12000 }, async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-ai-revision-network-'))
  await fs.cp(path.join(root, 'examples/inventory-workshop/data'), directory, { recursive: true })
  const server = make({ dataPath: directory, mapId: MAP_ID, tickMs: 1000 })
  const sockets: ReturnType<typeof io>[] = []
  t.after(async () => { sockets.forEach(socket => socket.disconnect()); await server.stop(); await fs.rm(directory, { recursive: true, force: true }) })
  const session = await server.start()
  // Keep real sockets, but drive the authority clock explicitly for this race regression.
  clearInterval(server.timer); server.timer = null
  let id = 0
  async function connect(role: 'owner' | 'observer') {
    const socket = io(session.url, { transports: ['websocket'], reconnection: false, autoConnect: false, forceNew: true,
      auth: { version: 3, token: role === 'owner' ? session.ownerToken : session.observerToken } })
    sockets.push(socket)
    await new Promise<void>((resolve, reject) => { socket.once('connect', resolve); socket.once('connect_error', reject); socket.connect() })
    assert.equal((await socket.timeout(3000).emitWithAck('authority:join', { version: 3 })).ok, true)
    return socket
  }
  const owner = await connect('owner'), observer = await connect('observer')
  const request = (type: string, fields: object = {}) => owner.timeout(3000).emitWithAck('authority:command',
    { version: 3, id: ++id, actorId: '0', type, ...fields })
  async function use(targetId: string) {
    const result = await request('use', { targetId }); assert.equal(result.ok, true, result.message)
    if (server.movement) server.advanceMovement(server.movement.startedAt + 120000)
    assert.equal(server.movement, null)
  }
  await use(BOX_ID)
  const inspected = await request('inspect', { targetId: BOX_ID })
  assert.equal(inspected.ok, true); const itemViewRevision = inspected.revision
  const motionSnapshot = new Promise<ReturnType<AuthorityServer['getSnapshot']>>((resolve, reject) => {
    const timer = setTimeout(() => { observer.off('authority:snapshot', receive); reject(new Error('Missing motion-only NPC snapshot')) }, 3000)
    function receive(snapshot) {
      if (snapshot.revision <= itemViewRevision || !snapshot.npcs.find(row => row.id === PATROLLER_ID)?.movement) return
      clearTimeout(timer); observer.off('authority:snapshot', receive); resolve(snapshot)
    }
    observer.on('authority:snapshot', receive)
  })
  server.advanceSimulation(server.scriptTickAt + 250)
  const motion = await motionSnapshot
  assert.ok(motion.revision > itemViewRevision)
  assert.equal(JSON.stringify(motion).includes('considerations'), false)
  const taken = await request('take', { targetId: BOX_ID, itemId: TOKEN_ID, expectedRevision: itemViewRevision })
  assert.equal(taken.ok, true, taken.message)
  const staleInventory = await request('put', { targetId: BOX_ID, itemId: TOKEN_ID, expectedRevision: itemViewRevision })
  assert.equal(staleInventory.code, 'STALE_REVISION')
  const beforeDoor = await request('character')
  await use(DOOR_ID); assert.equal(server.doors.states.get(DOOR_ID).open, true)
  assert.equal((await request('buy-attribute', { statId: 'strength', expectedRevision: beforeDoor.revision })).code, 'STALE_REVISION')
  const beforeScript = await request('character')
  await use(SCRIPTED_DOOR_ID)
  assert.equal(server.scripts.engine.binding(`${SCRIPTED_DOOR_ID}#1`).counters[0], 1)
  assert.equal(server.doors.states.get(SCRIPTED_DOOR_ID).open, false)
  assert.equal((await request('buy-attribute', { statId: 'strength', expectedRevision: beforeScript.revision })).code, 'STALE_REVISION')
  const beforePause = await request('character')
  assert.equal((await request('pause')).ok, true); assert.equal((await request('resume')).ok, true)
  assert.equal((await request('buy-attribute', { statId: 'strength', expectedRevision: beforePause.revision })).code, 'STALE_REVISION')
})
