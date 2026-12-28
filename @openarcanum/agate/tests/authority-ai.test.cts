import type AuthorityAi from '../dist-types/server/authority/AuthorityAi'
import type {
  AuthorityMap,
  AuthorityEntity,
  AuthorityTile,
  Position,
  AiDoorNavigation,
  Outcome,
} from '../dist-types/server/authority/AuthorityTypes'
import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const {
  MAP_ID,
  PATROLLER_ID,
  BOX_ID,
  TOKEN_ID,
  DOOR_ID,
  SCRIPTED_DOOR_ID,
} = require('../../../examples/inventory-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let Ai: typeof AuthorityAi
let doorPath: typeof import('../dist-types/server/authority/AiDoorPath').findAiDoorPath
let los: typeof import('../src/shared/ai/LineOfSight').hasTileLineOfSight
let protocolVersion: typeof import('../src/shared/AuthorityProtocol').AUTHORITY_PROTOCOL_VERSION
let rulesVersion: string
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export {default as Ai} from './server/authority/AuthorityAi.ts'; export {createAuthorityServer} from './server/authority/AuthorityServer.ts'; export {findAiDoorPath as doorPath} from './server/authority/AiDoorPath.ts'; export {hasTileLineOfSight as los} from './shared/ai/LineOfSight.ts'; export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol'; export {CHECKPOINT_RULES_VERSION} from './server/authority/ContentIdentity';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'authority-ai-tests.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  protocolVersion = compiled.exports.AUTHORITY_PROTOCOL_VERSION
  rulesVersion = compiled.exports.CHECKPOINT_RULES_VERSION
  Ai = compiled.exports.Ai
  make = compiled.exports.createAuthorityServer
  los = compiled.exports.los
  doorPath = compiled.exports.doorPath
})
function flags(initial: string[] = []) {
  const values = new Set(initial)
  return {
    has: (value: string) => values.has(value),
    hasAny: (list: string[]) => list.some(value => values.has(value)),
    add: (value: string) => values.add(value),
    remove: (value: string) => values.delete(value),
    [Symbol.iterator]: () => values.values(),
  }
}
function profile(objectId = 'npc-a', changes: object = {}) {
  return {
    id: `test:${objectId}`,
    objectId,
    home: [5, 1] as Position,
    waypoints: [
      [4, 1],
      [4, 2],
    ] as Position[],
    stepGameMs: 80,
    waypointWaitGameMs: 160,
    thinkGameMs: 80,
    leash: 2,
    switchMargin: 0.1,
    minCommitGameMs: 80,
    ...changes,
  }
}
function fixture(
  rows: { id: string; location: Position; profile?: ReturnType<typeof profile>; flags?: string[] }[] = [
    { id: 'npc-a', location: [1, 1], profile: profile() },
  ],
) {
  const tiles = new Map<string, AuthorityTile>(),
    entities = new Map<string, AuthorityEntity>()
  const getTile = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= 64 || y >= 64) return undefined
    const key = `${x},${y}`
    if (!tiles.has(key)) tiles.set(key, { type: 'Grass' })
    return tiles.get(key)!
  }
  const map = {
    width: 1,
    height: 1,
    entityManager: { entities },
    getTile,
    isTileBlocked(x, y) {
      if (typeof x === 'object') {
        y = x.y
        x = x.x
      }
      const tile = getTile(x, y)
      if (!tile?.type || tile.blocked) return true
      return [...entities.values()].some(
        entity =>
          entity.base.location.x === x &&
          entity.base.location.y === y &&
          !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'NoBlock']) &&
          !(entity.scriptOff ?? entity.base.flags.has('Off')),
      )
    },
    pathFind: {
      findPath(origin, target) {
        const result = [{ x: origin.x, y: origin.y }]
        let x = origin.x,
          y = origin.y
        while (x !== target.x || y !== target.y) {
          if (x !== target.x) x += Math.sign(target.x - x)
          else y += Math.sign(target.y - y)
          result.push({ x, y })
          if (result.length > 128) break
        }
        return result
      },
    },
  } as unknown as AuthorityMap
  for (const row of rows) {
    const entity = {
      id: row.id,
      sourcePath: row.id,
      map,
      base: {
        type: 'Npc',
        prototype: 1,
        location: { x: row.location[0], y: row.location[1] },
        flags: flags(row.flags),
      },
      npc: row.profile ? { aiProfile: row.profile.id } : {},
    } as unknown as AuthorityEntity
    entities.set(entity.id, entity)
    const tile = getTile(...row.location)!
    if (!tile.Npc) tile.Npc = {}
    ;(tile.Npc as Record<string, AuthorityEntity>)[entity.id] = entity
  }
  const rules = {
    format: 'openarcanum-ai-profiles',
    version: 1,
    profiles: rows.flatMap(row => (row.profile ? [row.profile] : [])),
  }
  return {
    map,
    entities,
    getTile,
    rules,
    create: (arrival?: (entity: AuthorityEntity, point: readonly [number, number]) => boolean) =>
      new Ai(map, rules, new Map(), undefined, undefined, new Map(), undefined, [], undefined, arrival),
  }
}
const allowed = () => true
function at(
  ai: AuthorityAi,
  nowMs: number,
  canRun: (id: string) => boolean = allowed,
  reserved: Position | null = null,
) {
  return ai.tick(nowMs, canRun, reserved)
}

test('tile arrivals run once after committed NPC placement and observe current occupancy', () => {
  const f = fixture(),
    observed: string[] = []
  const ai = f.create((entity, point) => {
    assert.equal(entity === f.entities.get('npc-a'), true)
    assert.equal(entity.base.location.x, point[0])
    assert.equal(entity.base.location.y, point[1])
    assert.equal((f.getTile(...point).Npc as Record<string, AuthorityEntity>)['npc-a'] === entity, true)
    observed.push(point.join(','))
    return true
  })
  at(ai, 0)
  assert.equal(observed.length, 0)
  at(ai, 80)
  assert.equal(observed.join('|'), '2,1')
  at(ai, 80)
  assert.equal(observed.length, 1, 'idle ticks do not repeat tile Use')
  at(ai, 160)
  assert.equal(observed.join('|'), '2,1|3,1')
})

test('a tile callback can cancel its NPC brain without an older movement copy reviving it', () => {
  const f = fixture()
  let ai: AuthorityAi
  ai = f.create(() => {
    ai.cancel('npc-a', 'tile-use')
    return true
  })
  at(ai, 0)
  at(ai, 80)
  const brain = ai.snapshot().brains[0]!
  assert.equal(brain.location.join(','), '2,1')
  assert.equal(brain.movement, null)
  assert.equal(brain.selection, null)
})

test('a failed tile callback preserves completed placement and faults that current brain', () => {
  const f = fixture(),
    errors: string[] = [],
    prior = console.error
  console.error = (...args: unknown[]) => {
    errors.push(args.map(String).join(' '))
  }
  try {
    const ai = f.create(() => {
      throw Error('owned tile fault')
    })
    at(ai, 0)
    at(ai, 80)
    const brain = ai.snapshot().brains[0]!,
      entity = f.entities.get('npc-a')!
    assert.equal(brain.location.join(','), '2,1')
    assert.equal(brain.movement, null)
    assert.equal(brain.selection, null)
    assert.equal(brain.fault, 'owned tile fault')
    assert.equal(entity.base.location.x, 2)
    assert.equal(entity.base.location.y, 1)
    assert.equal(errors.length, 1)
    assert.match(errors[0]!, /AI tile script stopped/)
  } finally {
    console.error = prior
  }
})

test('a tile-induced registry replacement cannot run a later retired agent callback in the same tick', () => {
  const f = fixture([
    { id: 'npc-a', location: [1, 1], profile: profile() },
    { id: 'npc-b', location: [1, 3], profile: profile('npc-b', { home: [5, 3], waypoints: [[4, 3]] }) },
  ])
  let ai: AuthorityAi,
    replaced = false
  ai = f.create(() => {
    if (!replaced) {
      // Model the Agent replacement committed by a party transition. Keep the
      // old Map iterator alive, as tick() does while a tile callback runs.
      const current = Reflect.get(ai, 'agents') as Map<string, { brain: { id: string; location: Position } }>
      const later = current.get('npc-b')!,
        next = new Map(current)
      next.set('npc-b', {
        ...later,
        brain: { ...later.brain, movement: null, selection: null, fault: 'retired by tile' },
      } as typeof later)
      Reflect.set(ai, 'agents', next)
      replaced = true
    }
    return true
  })
  at(ai, 0)
  const callbacks: string[] = []
  at(ai, 80, id => {
    callbacks.push(id)
    return true
  })
  assert.equal(replaced, true)
  assert.equal(callbacks.includes('npc-b'), false)
  const later = ai.snapshot().brains.find(row => row.id === 'npc-b')!
  assert.equal(later.location.join(','), '1,3')
  assert.equal(later.fault, 'retired by tile')
  assert.equal(f.entities.get('npc-b')!.base.location.x, 1)
})

test('authority AI opts in only explicitly bound NPC profiles and validates the catalog', () => {
  const empty = fixture([{ id: 'npc-a', location: [1, 1] }])
  assert.deepEqual(new Ai(empty.map, null).snapshots(), [])
  const bound = fixture()
  assert.throws(() => new Ai(bound.map, null), /absent profile catalog/)
  for (const mutate of [
    rules => {
      rules.version = 2
    },
    rules => {
      rules.profiles[0].stepGameMs = 0
    },
    rules => {
      rules.profiles[0].switchMargin = NaN
    },
    rules => {
      rules.profiles[0].waypoints = [[63, 63]]
    },
    rules => {
      rules.profiles[0].objectId = 'missing'
    },
    rules => {
      rules.profiles[0].extra = true
    },
  ]) {
    const rules = structuredClone(bound.rules)
    mutate(rules)
    assert.throws(() => new Ai(bound.map, rules), /Invalid AI state/)
  }
})
test('idle-server updates return an NPC to its post, then patrol with saved tree waits', () => {
  const f = fixture(),
    ai = f.create()
  assert.equal(at(ai, 0), true)
  assert.equal(ai.diagnostics()[0].intent.intentId, 'return-to-post')
  assert.deepEqual(ai.snapshots()[0].movement, { from: [1, 1], to: [2, 1], elapsedMs: 0, durationMs: 10, mode: 'walk' })
  for (const time of [80, 160, 240, 320, 400, 480, 560]) at(ai, time)
  assert.deepEqual(ai.snapshots()[0].location, [5, 1])
  assert.equal(ai.diagnostics()[0].intent, null)
  assert.equal(f.getTile(1, 1).Npc['npc-a'], undefined)
  assert.equal(f.getTile(5, 1).Npc['npc-a'], f.entities.get('npc-a'))
  at(ai, 640)
  assert.equal(ai.diagnostics()[0].intent.intentId, 'patrol')
  at(ai, 720)
  assert.deepEqual(ai.snapshots()[0].location, [4, 1])
  assert.deepEqual(ai.snapshot().brains[0].memory.active['patrol.wait'], { kind: 'wait', startedAtMs: 720 })
  at(ai, 879)
  assert.equal(ai.snapshot().brains[0].waypointIndex, 0)
  at(ai, 880)
  assert.equal(ai.snapshot().brains[0].waypointIndex, 1)
  assert.equal(ai.snapshot().brains[0].memory.active['patrol.wait'], undefined)
  assert.deepEqual(Object.keys(ai.snapshots()[0]).sort(), ['id', 'location', 'movement', 'sourcePose'])
  assert.ok(ai.diagnostics()[0].scores.length > 0)
})
test('script, Off and destroyed hard gates cancel movement immediately and release reservations', () => {
  for (const gate of ['script', 'Off', 'Destroyed', 'DontDraw']) {
    const f = fixture(),
      ai = f.create(),
      entity = f.entities.get('npc-a')!
    at(ai, 0)
    assert.equal(ai.isReserved([2, 1]), true)
    if (gate !== 'script') (entity.base.flags as ReturnType<typeof flags>).add(gate)
    assert.equal(
      at(ai, 1, () => gate !== 'script'),
      true,
    )
    assert.equal(ai.isReserved([2, 1]), false)
    assert.equal(ai.snapshot().brains[0].selection, null)
    assert.deepEqual(ai.snapshot().brains[0].memory.active, {})
    assert.deepEqual(ai.snapshots()[0].location, [1, 1])
    assert.equal(ai.diagnostics()[0].interruption, 'authority-gate')
  }
  const f = fixture([{ id: 'npc-a', location: [1, 1], profile: profile(), flags: ['Off'] }]),
    ai = f.create()
  at(ai, 0)
  assert.equal(ai.snapshots()[0].movement, null)
  f.entities.get('npc-a').scriptOff = false
  at(ai, 1)
  assert.notEqual(ai.snapshots()[0].movement, null)
})
test('new obstacles and player reservations stop pending NPC motion before occupancy changes', () => {
  for (const blockedBy of ['tile', 'player']) {
    const f = fixture(),
      ai = f.create()
    at(ai, 0)
    if (blockedBy === 'tile') f.getTile(2, 1).blocked = true
    at(ai, 80, allowed, blockedBy === 'player' ? [2, 1] : null)
    assert.deepEqual(ai.snapshots()[0].location, [1, 1])
    assert.equal(ai.snapshots()[0].movement, null)
    assert.equal(ai.isReserved([2, 1]), false)
    assert.equal(ai.snapshot().brains[0].blockedUntilMs, 160)
    assert.equal(ai.diagnostics()[0].interruption, 'route-blocked')
    assert.equal(f.getTile(1, 1).Npc['npc-a'], f.entities.get('npc-a'))
    assert.equal(f.getTile(2, 1).Npc?.['npc-a'], undefined)
  }
})
test('stable NPC ordering arbitrates competing tile reservations and protects diagonal corners', () => {
  const shared = { home: [5, 5], waypoints: [[5, 5]], leash: 2 }
  const f = fixture([
      { id: 'npc-b', location: [6, 5], profile: profile('npc-b', shared) },
      { id: 'npc-a', location: [4, 5], profile: profile('npc-a', shared) },
    ]),
    ai = f.create()
  at(ai, 0)
  assert.equal(ai.snapshots()[0].id, 'npc-a')
  assert.deepEqual(ai.snapshots()[0].movement.to, [5, 5])
  assert.equal(ai.snapshots()[1].movement, null)
  assert.equal(ai.isReserved([5, 5], 'npc-a'), false)
  assert.equal(ai.isReserved([5, 5], 'npc-b'), true)
  const diagonal = fixture([
    { id: 'npc-a', location: [1, 1], profile: profile('npc-a', { home: [2, 2], waypoints: [[2, 2]] }) },
  ])
  diagonal.map.pathFind.findPath = (() => [
    { x: 1, y: 1 },
    { x: 2, y: 2 },
  ]) as unknown as AuthorityMap['pathFind']['findPath']
  diagonal.getTile(1, 2).blocked = true
  const other = diagonal.create()
  at(other, 0)
  assert.equal(other.snapshots()[0].movement, null)
  assert.equal(other.diagnostics()[0].interruption, 'no-safe-route')
})
test('checkpoint restoration atomically restores NPC pose, active task, wait, reservations and clock', () => {
  const f = fixture(),
    ai = f.create()
  at(ai, 0)
  at(ai, 40)
  const saved = ai.snapshot()
  assert.equal(ai.snapshots()[0].movement.elapsedMs, 5)
  at(ai, 80)
  assert.deepEqual(ai.snapshots()[0].location, [2, 1])
  const before = ai.snapshot(),
    prepared = ai.prepareRestore(saved, saved.clockMs)
  assert.deepEqual(prepared.positions.get('npc-a'), [1, 1])
  assert.deepEqual(prepared.reservations, [[2, 1]])
  assert.deepEqual(ai.snapshot(), before)
  prepared.apply()
  assert.deepEqual(ai.snapshot(), saved)
  assert.equal(ai.isReserved([2, 1]), true)
  assert.equal(f.getTile(1, 1).Npc['npc-a'], f.entities.get('npc-a'))
  assert.equal(f.getTile(2, 1).Npc['npc-a'], undefined)
  prepared.rollback()
  assert.deepEqual(ai.snapshot(), before)
  assert.equal(f.getTile(2, 1).Npc['npc-a'], f.entities.get('npc-a'))
  const restarted = fixture(),
    second = restarted.create(),
    restored = second.prepareRestore(saved, saved.clockMs)
  restored.apply()
  at(second, 79)
  assert.deepEqual(second.snapshots()[0].location, [1, 1])
  at(second, 80)
  assert.deepEqual(second.snapshots()[0].location, [2, 1])
})
test('hostile saved intent, task, movement and clock records reject before changing live state', () => {
  const f = fixture(),
    ai = f.create()
  at(ai, 0)
  at(ai, 40)
  const before = ai.snapshot()
  for (const mutate of [
    value => {
      value.clockMs++
    },
    value => {
      value.brains[0].id = 'missing'
    },
    value => {
      value.brains[0].selection.intentId = 'attack'
    },
    value => {
      value.brains[0].selection.targetKey = 'wrong'
    },
    value => {
      value.brains[0].selection.selectedAtMs = 41
    },
    value => {
      value.brains[0].waypointIndex = 99
    },
    value => {
      value.brains[0].memory.active['deleted-node'] = { kind: 'action', state: null }
    },
    value => {
      value.brains[0].memory.active['return.move'] = { kind: 'wait', startedAtMs: 0 }
    },
    value => {
      value.brains[0].movement.to = [3, 1]
    },
    value => {
      value.brains[0].movement.startedAtMs = 41
    },
    value => {
      value.brains[0].selection = null
    },
    value => {
      value.brains[0].fault = 'fault with active task'
    },
  ]) {
    const saved = structuredClone(before)
    mutate(saved)
    assert.throws(() => ai.prepareRestore(saved, before.clockMs))
    assert.deepEqual(ai.snapshot(), before)
    assert.equal(f.getTile(1, 1).Npc['npc-a'], f.entities.get('npc-a'))
  }
})
test('unwritable NPC placement faults safely without leaking partial pose or tile occupancy', () => {
  const f = fixture(),
    ai = f.create(),
    entity = f.entities.get('npc-a')!
  at(ai, 0)
  Object.defineProperty(entity.base.location, 'x', { value: 1, writable: false, configurable: true, enumerable: true })
  const errors: unknown[][] = [],
    previous = console.error
  console.error = (...args: unknown[]) => {
    errors.push(args)
  }
  try {
    at(ai, 80)
    at(ai, 160)
  } finally {
    console.error = previous
  }
  assert.equal(errors.length, 1)
  assert.equal(ai.snapshots()[0].movement, null)
  assert.deepEqual(ai.snapshots()[0].location, [1, 1])
  assert.match(ai.diagnostics()[0].fault, /not writable/)
  assert.equal(ai.isReserved([2, 1]), false)
  assert.equal(f.getTile(1, 1).Npc['npc-a'], entity)
  assert.equal(f.getTile(2, 1).Npc?.['npc-a'], undefined)
})
test('NPC brains and progress stay isolated across worlds and disposal cancels future work', () => {
  const first = fixture(),
    second = fixture(),
    a = first.create(),
    b = second.create()
  at(a, 0)
  at(a, 80)
  assert.deepEqual(b.snapshot().brains[0].location, [1, 1])
  assert.equal(b.snapshot().brains[0].selection, null)
  assert.equal(b.snapshot().clockMs, 0)
  assert.equal(b.isReserved([2, 1]), false)
  a.dispose()
  assert.deepEqual(a.snapshots(), [])
  assert.equal(at(a, 160), false)
  assert.equal(at(b, 0), true)
  assert.equal(b.isReserved([2, 1]), true)
})

test('targeted interaction cancellation releases only its reservation without ticking another NPC or advancing time', () => {
  const f = fixture([
      { id: 'npc-a', location: [1, 1], profile: profile('npc-a') },
      {
        id: 'npc-b',
        location: [1, 10],
        profile: profile('npc-b', {
          home: [5, 10],
          waypoints: [
            [4, 10],
            [4, 11],
          ],
        }),
      },
    ]),
    ai = f.create()
  const idle = ai.snapshot(),
    diagnostics = ai.diagnostics()
  assert.equal(ai.cancel(undefined, 'conversation'), false)
  assert.equal(ai.cancel('unknown-npc', 'conversation'), false)
  assert.deepEqual(ai.snapshot(), idle)
  assert.deepEqual(ai.diagnostics(), diagnostics)
  at(ai, 0)
  at(ai, 40)
  const before = ai.snapshot(),
    other = before.brains.find(brain => brain.id === 'npc-b')
  assert.equal(ai.isReserved([2, 1]), true)
  assert.equal(ai.isReserved([2, 10]), true)
  assert.equal(ai.cancel('npc-a', 'conversation'), true)
  const after = ai.snapshot(),
    target = after.brains.find(brain => brain.id === 'npc-a')
  assert.equal(after.clockMs, before.clockMs)
  assert.deepEqual(target.location, [1, 1])
  assert.equal(target.movement, null)
  assert.equal(target.selection, null)
  assert.deepEqual(target.memory.active, {})
  assert.equal(ai.isReserved([2, 1]), false)
  assert.equal(ai.isReserved([2, 10]), true)
  assert.deepEqual(
    after.brains.find(brain => brain.id === 'npc-b'),
    other,
  )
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
  const owner = {
    data: { joined: true, role: 'owner' },
    emit(event: string, payload) {
      if (event === 'authority:snapshot') snapshots.push(payload)
    },
  }
  server.io = {
    close(callback: () => void) {
      callback()
    },
    sockets: { sockets: new Map([['integrated-owner', owner]]) },
    to() {
      return { emit() {} }
    },
  } as unknown as AuthorityServer['io']
  t.after(async () => {
    await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  return {
    server,
    snapshots,
    directory,
    command(type: string, fields: object = {}) {
      return server.command(owner, {
        version: protocolVersion,
        id: server.lastCommandId + 1,
        actorId: '0',
        type,
        ...fields,
      })
    },
    ticks(count: number, elapsedMs = 250) {
      for (let index = 0; index < count; index++) server.advanceSimulation(server.scriptTickAt + elapsedMs)
    },
  }
}
test('integrated authority publishes autonomous NPC poses while the player remains idle and hides brain diagnostics', async t => {
  const f = await integrated(t),
    actor = f.server.getSnapshot().actors[0]
  const before = [...actor.location]
  assert.equal(f.server.movement, null)
  f.ticks(3)
  const snapshot = f.server.getSnapshot(),
    patroller = snapshot.npcs.find(row => row.id === PATROLLER_ID)
  assert.deepEqual(snapshot.actors[0].location, before)
  assert.deepEqual(patroller.location, [9, 10])
  assert.ok(f.snapshots.length > 0)
  assert.equal(f.server.movement, null)
  assert.deepEqual(Object.keys(patroller).sort(), ['id', 'location', 'movement', 'sourcePose'])
  for (const field of ['selection', 'scores', 'considerations', 'memory', 'waypointIndex', 'fault', 'nextThinkMs'])
    assert.equal(Object.hasOwn(patroller, field), false)
})
test('integrated pause/resume and checkpoint IO freeze NPC task time without catching up', async t => {
  const f = await integrated(t)
  f.ticks(1)
  assert.notEqual(f.server.getSnapshot().npcs[0].movement, null)
  assert.equal((await f.command('pause')).ok, true)
  const frozen = f.server.ai.snapshot()
  f.ticks(1, 10000)
  assert.deepEqual(f.server.ai.snapshot(), frozen)
  assert.equal((await f.command('resume')).ok, true)
  f.ticks(1, 10)
  assert.equal(f.server.ai.snapshot().clockMs, frozen.clockMs + 80)
  const checkpointFrozen = f.server.ai.snapshot()
  f.server.checkpointBusy = true
  f.ticks(1, 10000)
  assert.deepEqual(f.server.ai.snapshot(), checkpointFrozen)
  f.server.checkpointBusy = false
  f.ticks(1, 10)
  assert.equal(f.server.ai.snapshot().clockMs, checkpointFrozen.clockMs + 80)
  assert.deepEqual(f.server.getSnapshot().npcs[0].location, [8, 10])
})
test('integrated checkpoints restore mid-step NPCs and reject collisions against restored poses', async t => {
  const f = await integrated(t)
  f.ticks(2)
  const saved = f.server.createCheckpoint()
  assert.ok('maps' in saved.ai)
  assert.equal(saved.version, 91)
  assert.equal(saved.ai.version, 2)
  assert.equal(saved.scripts.version, 2)
  assert.equal(saved.rulesVersion, rulesVersion)
  assert.equal(saved.ai.maps[0].state.clockMs, saved.scripts.engine.clockMs)
  assert.notEqual(saved.ai.maps[0].state.brains[0].movement, null)
  f.ticks(8)
  assert.notDeepEqual(f.server.ai.snapshot(), saved.ai.maps[0].state)
  f.server.applyCheckpoint(f.server.validateCheckpoint(saved))
  assert.deepEqual(f.server.ai.snapshot(), saved.ai.maps[0].state)
  assert.equal(f.server.ai.isReserved([9, 10]), true)
  const before = f.server.createCheckpoint()
  for (const mutate of [
    document => {
      document.actor.location = [...document.ai.maps[0].state.brains[0].location]
    },
    document => {
      document.actor.location = [...document.ai.maps[0].state.brains[0].movement.to]
    },
    document => {
      document.ai.maps[0].state.brains[0].movement.to = [9, 9]
      document.actor.location = [9, 10]
    },
    document => {
      document.ai.maps[0].state.brains[0].movement.to = [9, 9]
      document.actor.location = [8, 9]
    },
    document => {
      document.ai.maps[0].state.brains[0].location = [6, 5]
      document.ai.maps[0].state.brains[0].movement.from = [6, 5]
      document.ai.maps[0].state.brains[0].movement.to = [7, 4]
    },
    document => {
      document.ai.maps[0].state.brains[0].location = [6, 4]
      document.ai.maps[0].state.brains[0].movement = null
      document.ai.maps[0].state.brains[0].selection = null
      document.ai.maps[0].state.brains[0].memory.active = {}
    },
    document => {
      document.ai.maps[0].state.clockMs++
    },
    document => {
      document.ai.maps[0].state.brains[0].memory.active.deleted = { kind: 'action', state: null }
    },
  ]) {
    const invalid = structuredClone(before)
    mutate(invalid)
    assert.throws(() => f.server.validateCheckpoint(invalid), { code: 'CHECKPOINT_INVALID' })
    assert.deepEqual(f.server.ai.snapshot(), before.ai.maps[0].state)
    assert.deepEqual(f.server.getSnapshot().actors[0].location, before.actor.location)
  }
  f.ticks(1)
  assert.deepEqual(f.server.getSnapshot().npcs[0].location, [9, 10])
})

test('loopback NPC pose revisions preserve a prior item view while inventory, door, script and pause mutations invalidate it', {
  timeout: 12000,
}, async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-ai-revision-network-'))
  await fs.cp(path.join(root, 'examples/inventory-workshop/data'), directory, { recursive: true })
  const server = make({ dataPath: directory, mapId: MAP_ID, tickMs: 1000 })
  const sockets: ReturnType<typeof io>[] = []
  t.after(async () => {
    sockets.forEach(socket => socket.disconnect())
    await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const session = await server.start()
  // Keep real sockets, but drive the authority clock explicitly for this race regression.
  clearInterval(server.timer)
  server.timer = null
  let id = 0
  async function connect(role: 'owner' | 'observer') {
    const socket = io(session.url, {
      transports: ['websocket'],
      reconnection: false,
      autoConnect: false,
      forceNew: true,
      auth: { version: protocolVersion, token: role === 'owner' ? session.ownerToken : session.observerToken },
    })
    sockets.push(socket)
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve)
      socket.once('connect_error', reject)
      socket.connect()
    })
    assert.equal((await socket.timeout(3000).emitWithAck('authority:join', { version: protocolVersion })).ok, true)
    return socket
  }
  const owner = await connect('owner'),
    observer = await connect('observer')
  const request = (type: string, fields: object = {}) =>
    owner
      .timeout(3000)
      .emitWithAck('authority:command', { version: protocolVersion, id: ++id, actorId: '0', type, ...fields })
  async function use(targetId: string) {
    const result = await request('use', { targetId })
    assert.equal(result.ok, true, result.message)
    if (server.movement) server.advanceMovement(server.movement.startedAt + 120000)
    assert.equal(server.movement, null)
  }
  await use(BOX_ID)
  const inspected = await request('inspect', { targetId: BOX_ID })
  assert.equal(inspected.ok, true)
  const itemViewRevision = inspected.revision
  const motionSnapshot = new Promise<ReturnType<AuthorityServer['getSnapshot']>>((resolve, reject) => {
    const timer = setTimeout(() => {
      observer.off('authority:snapshot', receive)
      reject(new Error('Missing motion-only NPC snapshot'))
    }, 3000)
    function receive(snapshot) {
      if (snapshot.revision <= itemViewRevision || !snapshot.npcs.find(row => row.id === PATROLLER_ID)?.movement) return
      clearTimeout(timer)
      observer.off('authority:snapshot', receive)
      resolve(snapshot)
    }
    observer.on('authority:snapshot', receive)
  })
  server.advanceSimulation(server.scriptTickAt + 250)
  const motion = await motionSnapshot
  assert.ok(motion.revision > itemViewRevision)
  assert.equal(JSON.stringify(motion).includes('considerations'), false)
  const taken = await request('take', { targetId: BOX_ID, itemId: TOKEN_ID, expectedRevision: itemViewRevision })
  assert.equal(taken.ok, true, taken.message)
  const staleInventory = await request('put', {
    targetId: BOX_ID,
    itemId: TOKEN_ID,
    expectedRevision: itemViewRevision,
  })
  assert.equal(staleInventory.code, 'STALE_REVISION')
  const beforeDoor = await request('character')
  await use(DOOR_ID)
  assert.equal(server.doors.states.get(DOOR_ID).open, true)
  assert.equal(
    (await request('buy-attribute', { statId: 'strength', expectedRevision: beforeDoor.revision })).code,
    'STALE_REVISION',
  )
  const beforeScript = await request('character')
  await use(SCRIPTED_DOOR_ID)
  assert.equal(server.scripts.engine.binding(`${SCRIPTED_DOOR_ID}#1`).counters[0], 1)
  assert.equal(server.doors.states.get(SCRIPTED_DOOR_ID).open, false)
  assert.equal(
    (await request('buy-attribute', { statId: 'strength', expectedRevision: beforeScript.revision })).code,
    'STALE_REVISION',
  )
  const beforePause = await request('character')
  assert.equal((await request('pause')).ok, true)
  assert.equal((await request('resume')).ok, true)
  assert.equal(
    (await request('buy-attribute', { statId: 'strength', expectedRevision: beforePause.revision })).code,
    'STALE_REVISION',
  )
})

test('tile-center supercover LOS includes endpoints, blocks either diagonal corner and is symmetric', () => {
  const clear = () => false
  for (const end of [
    [4, 0],
    [0, 4],
    [4, 4],
    [4, 2],
    [-4, -2],
    [0, 0],
  ] as Position[])
    assert.equal(los([0, 0], end, clear), true)
  for (const blocked of ['1,0', '0,1', '1,1', '2,2']) {
    const opaque = (x: number, y: number) => `${x},${y}` === blocked
    assert.equal(los([0, 0], [2, 2], opaque), false, blocked)
    assert.equal(los([2, 2], [0, 0], opaque), false, blocked)
  }
  assert.equal(
    los([0, 0], [3, 0], (x, y) => x === 0 && y === 0),
    false,
    'opaque origin',
  )
  assert.equal(
    los([0, 0], [3, 0], (x, y) => x === 3 && y === 0),
    false,
    'opaque target or void endpoint',
  )
  assert.equal(
    los([0, 0], [3, 0], (x, y) => x === 1 && y === 1),
    true,
    'unrelated cells do not occlude a straight ray',
  )
  for (const end of [
    [4, 1],
    [4, 2],
    [4, 3],
    [-3, 4],
  ] as Position[]) {
    const cells: string[] = [],
      reverse: string[] = []
    los([0, 0], end, (x, y) => {
      cells.push(`${x},${y}`)
      return false
    })
    los(end, [0, 0], (x, y) => {
      reverse.push(`${x},${y}`)
      return false
    })
    assert.deepEqual([...new Set(cells)].sort(), [...new Set(reverse)].sort())
  }
  assert.throws(() => los([0.5, 0], [1, 1], clear), /integer tile/)
  assert.throws(() => los([0, 0], [4097, 0], clear), /tile budget/)
  assert.throws(() => los([0, 0], [1, 1], () => undefined as unknown as boolean), /boolean/)
})

interface PerceptionFixtureOptions {
  targetIds?: string[]
  lastSeenGameMs?: number
  senseGameMs?: number
  investigateWaitGameMs?: number
  thinkGameMs?: number
  companion?: boolean
  leash?: number
  targetPosition?: Position
}
function perceptionFixture(options: PerceptionFixtureOptions = {}) {
  const perception = {
    targetIds: options.targetIds ?? ['pc-a'],
    range: 16,
    senseGameMs: options.senseGameMs ?? 80,
    lastSeenGameMs: options.lastSeenGameMs ?? 2000,
    investigateWaitGameMs: options.investigateWaitGameMs ?? 160,
  }
  const authored = {
    ...profile('npc-a', {
      home: [5, 5],
      waypoints: [[5, 5]],
      waypointWaitGameMs: 0,
      thinkGameMs: options.thinkGameMs ?? 80,
      minCommitGameMs: 0,
      leash: options.leash ?? 8,
    }),
    perception,
    ...(options.companion
      ? { companion: { ownerId: 'pc-a', label: 'Owned observer', followDistance: 2, commandRange: 32 } }
      : {}),
  }
  const f = fixture([{ id: 'npc-a', location: [5, 5], profile: authored }]),
    leaders = new Map<string, AuthorityEntity>()
  const rules = { format: 'openarcanum-ai-profiles', version: 1, profiles: [authored] }
  function addTarget(id: string, coordinates: Position) {
    const entity = {
      id,
      sourcePath: id,
      map: f.map,
      base: { type: 'Pc', prototype: 2, location: { x: coordinates[0], y: coordinates[1] }, flags: flags() },
    } as unknown as AuthorityEntity
    f.entities.set(id, entity)
    leaders.set(id, entity)
    const tile = f.getTile(...coordinates)!
    if (!tile.Pc) tile.Pc = {}
    tile.Pc[id] = entity
    return entity
  }
  const target = addTarget('pc-a', options.targetPosition ?? [8, 5])
  if (perception.targetIds.includes('pc-b')) addTarget('pc-b', [8, 6])
  let hidden = false
  const opacity = (x: number, y: number) => hidden || !f.getTile(x, y)?.type || f.getTile(x, y)?.opaque === true
  const ai = new Ai(f.map, rules, leaders, opacity)
  function moveTarget(coordinates: Position, id = 'pc-a') {
    const entity = leaders.get(id)!,
      origin = f.getTile(entity.base.location.x, entity.base.location.y)!
    delete origin.Pc[id]
    entity.base.location.x = coordinates[0]
    entity.base.location.y = coordinates[1]
    const tile = f.getTile(...coordinates)!
    if (!tile.Pc) tile.Pc = {}
    tile.Pc[id] = entity
  }
  return {
    ...f,
    rules,
    leaders,
    target,
    ai,
    opacity,
    hide(value = true) {
      hidden = value
    },
    moveTarget,
    brain() {
      return ai.snapshot().brains[0]
    },
  }
}

test('perception profiles validate trusted target identities, exact fields and explicit opacity services', () => {
  const f = perceptionFixture()
  assert.throws(() => new Ai(f.map, f.rules, f.leaders), /opacity provider/)
  for (const mutate of [
    value => {
      value.profiles[0].perception.targetIds = []
    },
    value => {
      value.profiles[0].perception.targetIds = ['pc-a', 'pc-a']
    },
    value => {
      value.profiles[0].perception.targetIds = ['unknown']
    },
    value => {
      value.profiles[0].perception.targetIds = ['npc-a']
    },
    value => {
      value.profiles[0].perception.range = 17
    },
    value => {
      value.profiles[0].perception.senseGameMs = 79
    },
    value => {
      value.profiles[0].perception.lastSeenGameMs = 600001
    },
    value => {
      value.profiles[0].perception.investigateWaitGameMs = -1
    },
    value => {
      value.profiles[0].perception.extra = true
    },
  ]) {
    const bad = structuredClone(f.rules)
    mutate(bad)
    assert.throws(() => new Ai(f.map, bad, f.leaders, f.opacity), /perception definition/)
  }
})

test('combat utility pursues sampled sightings, strikes only after committed placement and stops at life gates', () => {
  const f = perceptionFixture({ targetPosition: [8, 5] }),
    rules = structuredClone(f.rules) as typeof f.rules & { profiles: { combat?: { targetId: string } }[] }
  rules.profiles[0].combat = { targetId: 'pc-a' }
  let busy = false,
    conscious = true
  const strikes: { actor: string; target: string; position: Position }[] = []
  const combat = {
    available: () => conscious,
    busy: () => busy,
    strike: (actor: string, target: string) => {
      const entity = f.entities.get(actor)!
      strikes.push({ actor, target, position: [entity.base.location.x, entity.base.location.y] })
      busy = true
      return true
    },
  }
  assert.throws(() => new Ai(f.map, rules, f.leaders, f.opacity), /combat capability/)
  const ai = new Ai(f.map, rules, f.leaders, f.opacity, undefined, new Map(), combat)
  at(ai, 0)
  assert.equal(ai.diagnostics()[0].intent.intentId, 'fight')
  for (const now of [80, 160, 240, 320]) at(ai, now)
  assert.deepEqual(strikes, [{ actor: 'npc-a', target: 'pc-a', position: [7, 5] }])
  assert.equal(ai.isReserved([8, 5]), false, 'enemy tile is never reserved')
  at(ai, 400)
  at(ai, 480)
  assert.equal(strikes.length, 1, 'pending strike is not duplicated')
  const saved = ai.snapshot()
  ai.prepareRestore(saved, saved.clockMs).apply()
  assert.equal(ai.snapshot().brains[0].selection?.intentId, 'fight')
  f.hide()
  f.moveTarget([12, 12])
  at(ai, 560)
  assert.equal(ai.snapshots()[0].movement, null, 'changing intent cannot move an NPC during an unresolved attack')
  busy = false
  at(ai, 640)
  assert.equal(strikes.length, 1, 'hidden current position cannot create a strike')
  assert.equal(ai.diagnostics()[0].intent?.intentId, 'investigate')
  conscious = false
  at(ai, 720)
  assert.equal(ai.snapshot().brains[0].selection, null)
  assert.equal(ai.snapshots()[0].movement, null)
})

test('wounded combat AI interrupts pursuit, restores a pending return, and defends its post in melee', () => {
  const f = perceptionFixture()
  const rules = structuredClone(f.rules) as typeof f.rules & {
    profiles: { combat?: { targetId: string; retreatAtHealthPercent: number } }[]
  }
  rules.profiles[0].combat = { targetId: 'pc-a', retreatAtHealthPercent: 35 }
  let healthPercent = 100,
    strikes = 0
  const actions = {
    available: () => true,
    busy: () => false,
    strike: () => {
      strikes++
      return true
    },
  }
  assert.throws(() => new Ai(f.map, rules, f.leaders, f.opacity, undefined, new Map(), actions), /health provider/)
  const ai = new Ai(f.map, rules, f.leaders, f.opacity, undefined, new Map(), {
    ...actions,
    healthPercent: () => healthPercent,
  })
  const brain = () => ai.snapshot().brains[0]

  at(ai, 0)
  at(ai, 80)
  at(ai, 160)
  assert.deepEqual(brain().location, [6, 5])
  assert.deepEqual(brain().movement?.to, [7, 5])
  healthPercent = 35
  at(ai, 161)
  assert.equal(ai.isReserved([7, 5]), false)
  assert.equal(brain().selection?.intentId, 'return-to-post')
  assert.deepEqual(brain().movement?.to, [5, 5])
  const saved = ai.snapshot()
  at(ai, 241)
  assert.deepEqual(brain().location, [5, 5])
  ai.prepareRestore(saved, saved.clockMs).apply()
  assert.deepEqual(ai.snapshot(), saved)
  at(ai, 241)
  at(ai, 321)
  assert.deepEqual(brain().location, [5, 5])
  assert.equal(brain().movement, null)
  assert.equal(strikes, 0)

  f.moveTarget([6, 5])
  at(ai, 401)
  assert.equal(strikes, 1)
  f.moveTarget([8, 5])
  at(ai, 481)
  assert.equal(brain().movement, null)
  healthPercent = 36
  at(ai, 561)
  assert.equal(brain().selection?.intentId, 'fight')
  assert.deepEqual(brain().movement?.to, [6, 5])
})

test('retaliation expires before a due pursuit step can commit', () => {
  const f = perceptionFixture()
  const rules = structuredClone(f.rules) as typeof f.rules & {
    profiles: { combat?: { targetId: string; retaliateForGameMs: number } }[]
  }
  rules.profiles[0].combat = { targetId: 'pc-a', retaliateForGameMs: 160 }
  const actions = { available: () => true, busy: () => false, strike: () => assert.fail('out of melee reach') }
  assert.throws(
    () => new Ai(f.map, rules, f.leaders, f.opacity, undefined, new Map(), actions),
    /hostile impact provider/,
  )
  let impact: number | null = null
  const ai = new Ai(f.map, rules, f.leaders, f.opacity, undefined, new Map(), {
    ...actions,
    lastHostileHitAtMs: (victimId, attackerId) => {
      assert.equal(victimId, 'npc-a')
      assert.equal(attackerId, 'pc-a')
      return impact
    },
  })
  at(ai, 0)
  at(ai, 80)
  assert.equal(ai.isReserved([6, 5]), false)
  impact = 80
  at(ai, 160)
  assert.equal(ai.snapshot().brains[0].selection?.intentId, 'fight')
  assert.equal(ai.isReserved([6, 5]), true)
  at(ai, 240)
  assert.equal(ai.isReserved([6, 5]), false)
  assert.deepEqual(ai.snapshot().brains[0].location, [5, 5])
})

test('samples retain hidden last-seen coordinates and refresh same-position TTL without changing generation', () => {
  const f = perceptionFixture()
  at(f.ai, 0)
  assert.deepEqual(f.brain().lastSeen, {
    targetId: 'pc-a',
    position: [8, 5],
    seenAtMs: 0,
    expiresAtMs: 2000,
    generation: 1,
  })
  assert.equal(f.brain().visible, true)
  assert.equal(f.brain().selection, null, 'seeing a player does not start pursuit')
  at(f.ai, 80)
  assert.equal(f.brain().lastSeen.generation, 1)
  assert.equal(f.brain().lastSeen.seenAtMs, 80)
  assert.equal(f.brain().lastSeen.expiresAtMs, 2080)
  f.hide()
  f.moveTarget([12, 12])
  at(f.ai, 160)
  assert.equal(f.brain().visible, false)
  assert.deepEqual(f.brain().lastSeen.position, [8, 5])
  assert.equal(f.brain().lastSeen.seenAtMs, 80)
  assert.equal(f.brain().selection.intentId, 'investigate')
  assert.deepEqual(f.brain().movement.to, [6, 5])
  f.moveTarget([1, 14])
  at(f.ai, 240)
  assert.deepEqual(f.brain().lastSeen.position, [8, 5])
  assert.equal(f.brain().lastSeen.generation, 1)
  assert.deepEqual(Object.keys(f.ai.snapshots()[0]).sort(), ['id', 'location', 'movement', 'sourcePose'])
  assert.deepEqual(f.ai.diagnostics()[0].lastSeen, f.brain().lastSeen)
})

test('declared target order is deterministic and perception knowledge stays private to its world', () => {
  const a = perceptionFixture({ targetIds: ['pc-b', 'pc-a'] }),
    b = perceptionFixture({ targetIds: ['pc-b', 'pc-a'] })
  at(a.ai, 0)
  assert.equal(a.brain().lastSeen.targetId, 'pc-b')
  assert.equal(b.brain().lastSeen, null)
  assert.equal(b.brain().sightingGeneration, 0)
  a.ai.dispose()
  assert.equal(at(a.ai, 80), false)
  at(b.ai, 0)
  assert.equal(b.brain().lastSeen.targetId, 'pc-b')
})

test('a completed inspection consumes its sighting once and leaves a stable wait continuation until completion', () => {
  const f = perceptionFixture()
  at(f.ai, 0)
  f.hide()
  f.moveTarget([12, 12])
  for (const now of [80, 160, 240, 320]) at(f.ai, now)
  assert.deepEqual(f.brain().location, [7, 5])
  assert.deepEqual(f.brain().memory.active['investigate.inspect'], { kind: 'wait', startedAtMs: 320 })
  at(f.ai, 399)
  assert.equal(f.brain().consumedGeneration, 0)
  assert.deepEqual(f.brain().memory.active['investigate.inspect'], { kind: 'wait', startedAtMs: 320 })
  at(f.ai, 480)
  assert.equal(f.brain().consumedGeneration, 1)
  assert.equal(f.brain().selection, null)
  at(f.ai, 560)
  assert.notEqual(f.brain().selection?.intentId, 'investigate')
  assert.equal(f.brain().lastSeen.generation, 1)
  assert.equal(f.brain().consumedGeneration, 1)
})

test('a fresh observed point cancels an old inspection and the next loss replans using its new generation', () => {
  const f = perceptionFixture()
  at(f.ai, 0)
  f.hide()
  f.moveTarget([12, 12])
  for (const now of [80, 160, 240, 320]) at(f.ai, now)
  const oldKey = f.brain().selection.targetKey
  f.hide(false)
  f.moveTarget([8, 6])
  at(f.ai, 400)
  assert.equal(f.brain().lastSeen.generation, 2)
  assert.equal(f.brain().visible, true)
  assert.equal(f.brain().memory.active['investigate.inspect'], undefined)
  assert.equal(f.brain().consumedGeneration, 0)
  assert.notEqual(f.brain().selection?.intentId, 'investigate')
  f.hide()
  f.moveTarget([12, 12])
  at(f.ai, 480)
  assert.equal(f.brain().selection.intentId, 'investigate')
  assert.notEqual(f.brain().selection.targetKey, oldKey)
  assert.deepEqual(f.brain().lastSeen.position, [8, 6])
})

test('expiry and target removal cancel investigation independently of slow think cadence and a stationary clock pauses TTL', () => {
  const f = perceptionFixture({
    lastSeenGameMs: 160,
    thinkGameMs: 60000,
    investigateWaitGameMs: 600000,
    targetPosition: [6, 5],
  })
  at(f.ai, 0)
  f.hide()
  at(f.ai, 80)
  assert.equal(f.brain().selection.intentId, 'investigate')
  assert.deepEqual(f.brain().memory.active['investigate.inspect'], { kind: 'wait', startedAtMs: 80 })
  at(f.ai, 159)
  const paused = f.ai.snapshot()
  at(f.ai, 159)
  assert.deepEqual(f.ai.snapshot(), paused)
  at(f.ai, 160)
  assert.equal(f.brain().lastSeen, null)
  assert.notEqual(f.brain().selection?.intentId, 'investigate')
  assert.equal(f.brain().memory.active['investigate.inspect'], undefined)
  assert.equal(f.brain().consumedGeneration, 0)
  const invalidated = perceptionFixture()
  at(invalidated.ai, 0)
  invalidated.hide()
  at(invalidated.ai, 80)
  invalidated.entities.delete('pc-a')
  at(invalidated.ai, 81)
  assert.equal(invalidated.brain().lastSeen, null)
  assert.equal(invalidated.brain().movement, null)
  assert.equal(invalidated.ai.isReserved([6, 5]), false)
})

test('blocked investigation routes respect cooldown and home leash without resetting knowledge or teleporting', () => {
  const f = perceptionFixture()
  at(f.ai, 0)
  f.hide()
  f.moveTarget([12, 12])
  let attempts = 0
  f.map.pathFind.findPath = () => {
    attempts++
    return []
  }
  at(f.ai, 80)
  assert.ok(attempts > 0 && attempts <= 5)
  const firstAttempts = attempts
  assert.equal(f.brain().movement, null)
  assert.deepEqual(f.brain().location, [5, 5])
  assert.equal(f.brain().blockedUntilMs, 160)
  at(f.ai, 81)
  assert.equal(attempts, firstAttempts)
  assert.equal(f.brain().lastSeen.generation, 1)
  at(f.ai, 160)
  assert.equal(attempts, firstAttempts, 'the running idle backoff completes at 161')
  at(f.ai, 161)
  assert.ok(attempts > firstAttempts && attempts <= firstAttempts + 5)
  const leashed = perceptionFixture({ leash: 2 })
  at(leashed.ai, 0)
  leashed.hide()
  at(leashed.ai, 80)
  assert.deepEqual(leashed.brain().lastSeen.position, [8, 5])
  assert.notEqual(leashed.brain().selection?.intentId, 'investigate')
  assert.deepEqual(leashed.brain().location, [5, 5])
})

test('script and dialogue gates suppress sensing and investigation while Follow/Wait preserve knowledge until world-time expiry', () => {
  const f = perceptionFixture({ companion: true })
  at(f.ai, 0, () => false)
  assert.equal(f.brain().lastSeen, null)
  assert.equal(f.brain().nextSenseMs, 0)
  at(f.ai, 1)
  assert.equal(f.brain().lastSeen.seenAtMs, 1)
  f.hide()
  f.moveTarget([12, 12])
  at(f.ai, 81)
  assert.equal(f.brain().selection.intentId, 'investigate')
  at(f.ai, 82, () => false)
  assert.equal(f.brain().movement, null)
  assert.notEqual(f.brain().selection?.intentId, 'investigate')
  assert.deepEqual(f.brain().lastSeen.position, [8, 5])
  assert.equal(f.ai.issueOrder('npc-a', 'pc-a', 'follow').code, undefined)
  at(f.ai, 83)
  assert.equal(f.brain().selection.intentId, 'follow')
  assert.equal(f.brain().lastSeen.seenAtMs, 1)
  assert.equal(f.ai.issueOrder('npc-a', 'pc-a', 'wait').code, undefined)
  at(f.ai, 2001)
  assert.equal(f.brain().lastSeen, null)
  assert.deepEqual(f.brain().order, { kind: 'wait', leaderId: 'pc-a' })
  assert.equal(f.brain().movement, null)
})

test('perception and inspection checkpoints preserve deadlines and reject hostile knowledge before mutation', () => {
  const f = perceptionFixture()
  at(f.ai, 0)
  f.hide()
  f.moveTarget([12, 12])
  at(f.ai, 80)
  const saved = f.ai.snapshot()
  assert.equal(saved.version, 4)
  at(f.ai, 160)
  const later = f.ai.snapshot(),
    prepared = f.ai.prepareRestore(saved, saved.clockMs)
  prepared.apply()
  assert.deepEqual(f.ai.snapshot(), saved)
  prepared.rollback()
  assert.deepEqual(f.ai.snapshot(), later)
  const restored = perceptionFixture()
  restored.hide()
  restored.moveTarget([1, 14])
  restored.ai.prepareRestore(saved, saved.clockMs).apply()
  at(restored.ai, 160)
  assert.deepEqual(restored.brain().lastSeen, later.brains[0].lastSeen)
  assert.deepEqual(restored.brain().location, [6, 5])
  for (const mutate of [
    value => {
      value.version = 2
    },
    value => {
      value.brains[0].visible = true
    },
    value => {
      value.brains[0].visible = 'true'
    },
    value => {
      value.brains[0].lastSeen.targetId = 'unknown'
    },
    value => {
      value.brains[0].lastSeen.position = [64, 5]
    },
    value => {
      value.brains[0].lastSeen.seenAtMs = 81
    },
    value => {
      value.brains[0].lastSeen.expiresAtMs++
    },
    value => {
      value.brains[0].lastSeen.generation++
    },
    value => {
      value.brains[0].sightingGeneration = 0
    },
    value => {
      value.brains[0].consumedGeneration = 1
    },
    value => {
      value.brains[0].nextSenseMs = 161
    },
    value => {
      value.brains[0].memory.active['investigate.inspect'] = { kind: 'wait', startedAtMs: 81 }
    },
  ]) {
    const invalid = structuredClone(saved)
    mutate(invalid)
    assert.throws(() => f.ai.prepareRestore(invalid, saved.clockMs))
    assert.deepEqual(f.ai.snapshot(), later)
  }
  for (const now of [240, 320]) at(restored.ai, now)
  const waiting = restored.ai.snapshot(),
    second = perceptionFixture()
  second.hide()
  second.moveTarget([1, 14])
  second.ai.prepareRestore(waiting, waiting.clockMs).apply()
  at(second.ai, 479)
  assert.equal(second.ai.snapshot().brains[0].consumedGeneration, 0)
  at(second.ai, 480)
  assert.equal(second.ai.snapshot().brains[0].consumedGeneration, 1)
})

/** Closed-door collision is deliberately separate from terrain and from the
 * host's current permission. The adapter cannot mutate either while planning. */
function navigationFixture(two = false) {
  const f = fixture([
    { id: 'npc-a', location: [1, 1], profile: profile('npc-a', { waypoints: [[4, 1]] }) },
    ...(two
      ? [
          {
            id: 'npc-b',
            location: [2, 2] as Position,
            profile: profile('npc-b', { home: [2, 0], waypoints: [[2, 0]], leash: 1 }),
          },
        ]
      : []),
  ])
  const originalBlocked = f.map.isTileBlocked.bind(f.map)
  let closed = true,
    permitted = true,
    exists = true,
    calls = 0,
    result: Outcome<{ opened: boolean }> | null = null
  let onOpen = () => {}
  f.map.isTileBlocked = ((x: number, y: number) =>
    originalBlocked(x, y) || (closed && x === 2 && y === 1)) as AuthorityMap['isTileBlocked']
  for (let x = 0; x < 64; x++)
    for (let y = 0; y < 64; y++) if (y !== 1 && !(two && x === 2 && y <= 2)) f.getTile(x, y).blocked = true
  const navigation: AiDoorNavigation = {
    canPlan: (_actor, x, y) => exists && permitted && x === 2 && y === 1,
    findPath: (actor, origin, target, canOpen) =>
      doorPath(f.map, origin, target, (x, y) => canOpen && navigation.canPlan(actor, x, y)),
    doorAt: (_actor, x, y) => (exists && x === 2 && y === 1 ? { id: 'door-a', location: [2, 1] } : null),
    ensureOpen: () => {
      calls++
      onOpen()
      if (result) return result
      const opened = closed
      closed = false
      return { opened }
    },
  }
  return {
    ...f,
    navigation,
    create: () => new Ai(f.map, f.rules, new Map(), undefined, navigation),
    calls: () => calls,
    isClosed: () => closed,
    open: () => {
      closed = false
    },
    allow: (value: boolean) => {
      permitted = value
    },
    removeDoor: () => {
      exists = false
    },
    outcome: (value: typeof result) => {
      result = value
    },
    onOpen: (callback: () => void) => {
      onOpen = callback
    },
  }
}

test('bounded door planning preserves collision and requires cardinal entry without cutting potential-door corners', () => {
  const f = navigationFixture(),
    before = f.entities.get('npc-a').base.location
  const path = doorPath(f.map, [1, 1], [5, 1], (x, y) => x === 2 && y === 1)
  assert.deepEqual(path, [
    [1, 1],
    [2, 1],
    [3, 1],
    [4, 1],
    [5, 1],
  ])
  assert.deepEqual(
    doorPath(f.map, [1, 1], [5, 1], () => false),
    [],
  )
  assert.equal(f.isClosed(), true)
  assert.equal(f.calls(), 0)
  assert.equal(f.map.isTileBlocked(2, 1), true)
  assert.equal(f.entities.get('npc-a').base.location, before)
  const g = fixture([]),
    opaque = new Set(['2,1', '1,2'])
  const actual = g.map.isTileBlocked.bind(g.map)
  g.map.isTileBlocked = ((x: number, y: number) =>
    actual(x, y) || opaque.has(`${x},${y}`)) as AuthorityMap['isTileBlocked']
  const corner = doorPath(g.map, [1, 1], [2, 2], (x, y) => opaque.has(`${x},${y}`))
  assert.equal(corner.length, 3)
  assert.equal(Math.abs(corner[1][0] - 1) + Math.abs(corner[1][1] - 1), 1)
  assert.equal(Math.abs(corner[2][0] - corner[1][0]) + Math.abs(corner[2][1] - corner[1][1]), 1)
  g.getTile(2, 2).blocked = true
  assert.deepEqual(
    doorPath(g.map, [1, 1], [2, 2], () => true),
    [],
    'permission cannot erase explicitly blocked terrain',
  )
  assert.deepEqual(
    doorPath(g.map, [1, 1], [64, 2], () => true),
    [],
  )
  const huge = {
    width: 100,
    height: 100,
    getTile: () => {
      throw Error('must reject bounds before allocation/query')
    },
  } as unknown as AuthorityMap
  assert.deepEqual(
    doorPath(huge, [1, 1], [500, 500], () => true),
    [],
  )
})

test('closed-door traversal stages a saved action, opens on a later tick, then moves through real collision', () => {
  const f = navigationFixture(),
    ai = f.create()
  at(ai, 0)
  const pending = ai.snapshot().brains[0].pendingDoor
  assert.deepEqual(pending, { id: 'door-a', location: [2, 1], intentId: 'return-to-post', targetKey: '5,1' })
  assert.equal(ai.snapshots()[0].movement, null)
  assert.equal(ai.isReserved([2, 1]), false)
  assert.equal(f.calls(), 0)
  at(ai, 0)
  assert.equal(f.calls(), 0, 'same-clock synchronization is not a new action tick')
  at(ai, 1)
  assert.equal(f.calls(), 1)
  assert.equal(f.isClosed(), false)
  assert.deepEqual(ai.snapshots()[0].location, [1, 1])
  assert.equal(ai.snapshot().brains[0].pendingDoor, null)
  assert.equal(ai.snapshots()[0].movement, null, 'opening and locomotion do not share a tick')
  at(ai, 2)
  assert.deepEqual(ai.snapshots()[0].movement.to, [2, 1])
  at(ai, 82)
  assert.deepEqual(ai.snapshots()[0].location, [2, 1])
  assert.equal(f.calls(), 1)
  assert.equal(f.isClosed(), false)
  assert.equal(f.getTile(2, 1).Npc['npc-a'], f.entities.get('npc-a'))
  assert.deepEqual(Object.keys(ai.snapshots()[0]).sort(), ['id', 'location', 'movement', 'sourcePose'])
})

test('pending door actions cancel on packet, script, instance and reservation changes before any hook', () => {
  for (const gate of ['packet', 'script', 'Off', 'door', 'player-reservation']) {
    const f = navigationFixture(),
      ai = f.create()
    at(ai, 0)
    if (gate === 'packet') f.allow(false)
    if (gate === 'Off') (f.entities.get('npc-a').base.flags as ReturnType<typeof flags>).add('Off')
    if (gate === 'door') f.removeDoor()
    at(ai, 1, () => gate !== 'script', gate === 'player-reservation' ? [2, 1] : null)
    assert.equal(f.calls(), 0, gate)
    assert.equal(ai.snapshot().brains[0].pendingDoor, null, gate)
    assert.deepEqual(ai.snapshots()[0].location, [1, 1])
    assert.equal(ai.snapshots()[0].movement, null)
  }
})

test('door veto/fault backs off and hook disabling the actor never starts or commits movement', () => {
  for (const code of ['SCRIPT_VETO', 'SCRIPT_FAULT']) {
    const f = navigationFixture(),
      ai = f.create()
    f.outcome({ code, message: 'Owned hook rejected opening' })
    at(ai, 0)
    at(ai, 1)
    assert.equal(f.calls(), 1)
    assert.equal(f.isClosed(), true)
    assert.equal(ai.snapshot().brains[0].pendingDoor, null)
    assert.equal(ai.snapshot().brains[0].blockedUntilMs, 81)
    assert.equal(ai.diagnostics()[0].fault, null)
    at(ai, 2)
    assert.equal(f.calls(), 1)
    assert.equal(ai.snapshots()[0].movement, null)
  }
  const f = navigationFixture(),
    ai = f.create()
  f.onOpen(() => {
    f.entities.get('npc-a').scriptOff = true
  })
  at(ai, 0)
  at(ai, 1)
  assert.equal(f.isClosed(), false)
  assert.equal(ai.snapshots()[0].movement, null)
  assert.equal(ai.snapshot().brains[0].pendingDoor, null)
  assert.deepEqual(ai.snapshots()[0].location, [1, 1])
  assert.equal(ai.diagnostics()[0].interruption, 'authority-gate')
  // Successful script/door effects remain committed even if occupancy has become
  // unwritable. The action tick performs no unrelated placement transaction.
  const safe = navigationFixture(),
    safeAi = safe.create()
  at(safeAi, 0)
  safe.onOpen(() => {
    Object.freeze(safe.getTile(1, 1))
  })
  at(safeAi, 1)
  assert.equal(safe.isClosed(), false)
  assert.equal(safeAi.diagnostics()[0].fault, null)
})

test('pending-door checkpoints validate task identity without querying live actor or portal poses', () => {
  const f = navigationFixture(),
    ai = f.create()
  at(ai, 0)
  const saved = ai.snapshot()
  assert.equal(saved.version, 4)
  const restored = navigationFixture(),
    other = restored.create()
  // The host owns candidate-world validation. A currently missing door cannot
  // make this shape-only preparation inspect the wrong live world.
  restored.removeDoor()
  const prepared = other.prepareRestore(saved, saved.clockMs)
  assert.deepEqual(prepared.pendingDoors, [{ id: 'door-a', location: [2, 1], actorId: 'npc-a' }])
  prepared.apply()
  assert.deepEqual(other.snapshot(), saved)
  prepared.rollback()
  assert.equal(other.snapshot().brains[0].pendingDoor, null)
  for (const mutate of [
    value => {
      value.brains[0].pendingDoor.id = ''
    },
    value => {
      value.brains[0].pendingDoor.location = [2, 2]
    },
    value => {
      value.brains[0].pendingDoor.intentId = 'follow'
    },
    value => {
      value.brains[0].pendingDoor.targetKey = 'other'
    },
    value => {
      value.brains[0].pendingDoor.extra = true
    },
    value => {
      value.brains[0].memory.active = {}
    },
    value => {
      value.brains[0].movement = { from: [1, 1], to: [2, 1], startedAtMs: 0 }
    },
  ]) {
    const bad = structuredClone(saved)
    mutate(bad)
    assert.throws(() => ai.prepareRestore(bad, saved.clockMs), /pending door/)
    assert.deepEqual(ai.snapshot(), saved)
  }
  const reopened = navigationFixture(),
    resumed = reopened.create()
  reopened.open()
  resumed.prepareRestore(saved, saved.clockMs).apply()
  at(resumed, 1)
  assert.equal(reopened.calls(), 1)
  assert.equal(reopened.isClosed(), false)
  assert.equal(resumed.snapshot().brains[0].pendingDoor, null)
  assert.equal(resumed.snapshots()[0].movement, null)
  at(resumed, 2)
  assert.deepEqual(resumed.snapshots()[0].movement.to, [2, 1])
})

test('two NPCs approaching the same door never close it or claim one occupied crossing', () => {
  const f = navigationFixture(true),
    ai = f.create()
  at(ai, 0)
  assert.ok(ai.snapshot().brains.every(brain => brain.pendingDoor?.id === 'door-a'))
  at(ai, 1)
  assert.equal(f.calls(), 2)
  assert.equal(f.isClosed(), false)
  at(ai, 2)
  assert.equal(ai.isReserved([2, 1]), true)
  assert.deepEqual(ai.snapshots().find(row => row.id === 'npc-a').movement.to, [2, 1])
  assert.equal(ai.snapshots().find(row => row.id === 'npc-b').movement, null)
  at(ai, 82)
  assert.deepEqual(ai.snapshots().find(row => row.id === 'npc-a').location, [2, 1])
  assert.equal(ai.snapshots().find(row => row.id === 'npc-b').movement, null)
  assert.equal(f.calls(), 2)
  assert.equal(f.isClosed(), false)
})

test('investigation uses the same staged door task toward remembered coordinates and expiry cancels it before opening', () => {
  for (const expire of [false, true]) {
    const f = perceptionFixture({ lastSeenGameMs: expire ? 160 : 2000 }),
      actual = f.map.isTileBlocked.bind(f.map)
    let closed = true,
      calls = 0
    f.map.isTileBlocked = ((x: number, y: number) =>
      actual(x, y) || (closed && x === 6 && y === 5)) as AuthorityMap['isTileBlocked']
    const navigation: AiDoorNavigation = {
      canPlan: (_actor, x, y) => x === 6 && y === 5,
      findPath: (_actor, origin, target) =>
        f.map.pathFind
          .findPath({ x: origin[0], y: origin[1] } as never, { x: target[0], y: target[1] } as never)
          .map(point => [point.x, point.y]),
      doorAt: (_actor, x, y) => (x === 6 && y === 5 ? { id: 'observed-door', location: [6, 5] } : null),
      ensureOpen: () => {
        calls++
        closed = false
        return { opened: true }
      },
    }
    const ai = new Ai(f.map, f.rules, f.leaders, f.opacity, navigation)
    at(ai, 0)
    f.hide()
    f.moveTarget([12, 12])
    at(ai, 80)
    assert.equal(ai.snapshot().brains[0].pendingDoor.intentId, 'investigate')
    assert.deepEqual(ai.snapshot().brains[0].lastSeen.position, [8, 5])
    at(ai, expire ? 160 : 81)
    assert.equal(calls, expire ? 0 : 1)
    assert.equal(ai.snapshot().brains[0].pendingDoor, null)
    assert.equal(ai.snapshots()[0].movement, null)
    assert.deepEqual(ai.snapshots()[0].location, [5, 5])
    if (expire) assert.equal(ai.snapshot().brains[0].lastSeen, null)
  }
})
