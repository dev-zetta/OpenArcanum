import type AuthorityAi from '../dist-types/server/authority/AuthorityAi'
import type {
  AuthorityMap,
  AuthorityEntity,
  AuthorityTile,
  Position,
  AiDoorNavigation,
} from '../dist-types/server/authority/AuthorityTypes'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let Ai: typeof AuthorityAi
let findPath: typeof import('../dist-types/server/authority/AiDoorPath').findAiDoorPath
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents:
        "export {default as Ai} from './server/authority/AuthorityAi'; export {findAiDoorPath as findPath} from './server/authority/AiDoorPath';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  Ai = compiled.exports.Ai
  findPath = compiled.exports.findPath
})
function flags(initial: string[] = []) {
  const set = new Set(initial)
  return {
    has: (flag: string) => set.has(flag),
    hasAny: (names: string[]) => names.some(name => set.has(name)),
    add: (flag: string) => set.add(flag),
    [Symbol.iterator]: () => set.values(),
  }
}
function fixture(changes: object = {}, location: Position = [1, 1]) {
  const entities = new Map<string, AuthorityEntity>(),
    tiles = new Map<string, AuthorityTile>()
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
      if (!getTile(x, y)?.type || getTile(x, y).blocked) return true
      return [...entities.values()].some(
        entity =>
          entity.base.location.x === x &&
          entity.base.location.y === y &&
          !entity.base.flags.hasAny(['Off', 'Destroyed', 'Inventory', 'NoBlock']) &&
          !entity.scriptOff,
      )
    },
    pathFind: {
      findPath(origin, target) {
        return findPath(map, [origin.x, origin.y], [target.x, target.y], () => false).map(point => ({
          x: point[0],
          y: point[1],
        }))
      },
    },
  } as unknown as AuthorityMap
  const profile = {
    id: 'test:patrol',
    objectId: 'npc',
    home: [1, 1] as Position,
    waypoints: [
      [10, 1],
      [10, 10],
      [1, 10],
    ] as Position[],
    stepGameMs: 80,
    waypointWaitGameMs: 0,
    thinkGameMs: 80,
    leash: 32,
    switchMargin: 0.1,
    minCommitGameMs: 0,
    ...changes,
  }
  const entity = {
    id: 'npc',
    sourcePath: 'npc',
    map,
    base: { type: 'Npc', prototype: 1, location: { x: location[0], y: location[1] }, flags: flags() },
    npc: { aiProfile: profile.id },
  } as unknown as AuthorityEntity
  entities.set(entity.id, entity)
  getTile(...location).Npc = { [entity.id]: entity }
  const rules = { format: 'openarcanum-ai-profiles', version: 1, profiles: [profile] }
  let queries = 0
  const navigation: AiDoorNavigation = {
    canPlan: () => false,
    doorAt: () => null,
    ensureOpen: () => {
      throw Error('No door task in this fixture')
    },
    findPath: (_actor, origin, target, _canOpen, radius = 0, allowed) => {
      queries++
      return findPath(map, origin, target, () => false, radius, allowed)
    },
  }
  return {
    map,
    entities,
    tiles,
    entity,
    getTile,
    profile,
    rules,
    navigation,
    queries: () => queries,
    create: (bindings = new Map<string, string>()) => new Ai(map, rules, new Map(), undefined, navigation, bindings),
  }
}
const tick = (ai: AuthorityAi, now: number, allowed = () => true) => ai.tick(now, allowed, null)
const brain = (ai: AuthorityAi) => ai.snapshot().brains[0]
function advance(ai: AuthorityAi, from: number, through: number) {
  for (let now = from; now <= through; now += 80) tick(ai, now)
}

test('waypoint options are exact validated additions while omitted radius/index preserve authored exact patrol', () => {
  const f = fixture(),
    ai = f.create()
  tick(ai, 0)
  assert.equal(brain(ai).waypointIndex, 0)
  assert.equal(brain(ai).selection.targetKey, '10,1')
  advance(ai, 80, 1360)
  assert.deepEqual(brain(ai).location, [10, 1])
  assert.equal(brain(ai).waypointIndex, 1)
  for (const changes of [
    { waypointArrivalRadius: -1 },
    { waypointArrivalRadius: 4 },
    { waypointArrivalRadius: 1.5 },
    { waypointArrivalRadius: undefined },
    { initialWaypointIndex: -1 },
    { initialWaypointIndex: 3 },
    { initialWaypointIndex: undefined },
    { unexpected: 0 },
  ]) {
    const bad = fixture(changes)
    assert.throws(() => bad.create(), /Invalid AI state/)
  }
  const selected = fixture({ initialWaypointIndex: 2 }),
    fromThird = selected.create()
  tick(fromThird, 0)
  assert.equal(brain(fromThird).waypointIndex, 2)
  assert.equal(brain(fromThird).selection.targetKey, '1,10')
})

test('radius patrol uses the original Chebyshev boundary, preserves duplicate points and advances only once before selecting the next goal', () => {
  const f = fixture({
      waypointArrivalRadius: 3,
      initialWaypointIndex: 1,
      waypoints: [
        [20, 1],
        [4, 4],
        [4, 4],
        [15, 1],
      ],
    }),
    ai = f.create()
  tick(ai, 0)
  assert.equal(brain(ai).waypointIndex, 2, 'a diagonal distance 3 is arrived even though Manhattan distance is 6')
  assert.equal(
    brain(ai).movement,
    null,
    'one reconsideration retains the duplicate rather than skipping the whole cluster',
  )
  assert.equal(f.queries(), 0)
  tick(ai, 80)
  assert.equal(brain(ai).waypointIndex, 3)
  assert.equal(brain(ai).selection.targetKey, '15,1')
  assert.notEqual(brain(ai).movement, null)
  assert.equal(f.queries(), 1)
  const gated = fixture({
      waypointArrivalRadius: 3,
      waypoints: [
        [1, 1],
        [15, 1],
      ],
    }),
    waiting = gated.create()
  tick(waiting, 0, () => false)
  assert.equal(brain(waiting).waypointIndex, 0)
  tick(waiting, 80)
  assert.equal(brain(waiting).waypointIndex, 1)
})

test('one multi-goal query reaches a clear radius endpoint when the logical waypoint terrain is blocked', () => {
  const exact = fixture({ waypoints: [[10, 10]] })
  exact.getTile(10, 10).blocked = true
  assert.throws(() => exact.create(), /profile destination/)
  const f = fixture({
      waypointArrivalRadius: 3,
      waypoints: [
        [10, 10],
        [20, 10],
      ],
    }),
    ai = (() => {
      f.getTile(10, 10).blocked = true
      return f.create()
    })()
  const route = findPath(f.map, [1, 1], [10, 10], () => false, 3)
  assert.ok(route.length > 1)
  assert.deepEqual(route.at(-1), [7, 7])
  assert.equal(f.map.isTileBlocked(...route.at(-1)), false)
  tick(ai, 0)
  assert.equal(f.queries(), 1)
  assert.equal(brain(ai).selection.targetKey, '10,10')
  advance(ai, 80, 880)
  assert.deepEqual(brain(ai).location, [7, 7])
  assert.equal(brain(ai).waypointIndex, 0)
  tick(ai, 960)
  assert.equal(brain(ai).waypointIndex, 1)
  assert.equal(brain(ai).selection.targetKey, '20,10')
  assert.notDeepEqual(brain(ai).location, [10, 10])
})

test('multi-goal search finds an alternate reachable region cell, respects leash predicates and retains closed-door corner safety', () => {
  const f = fixture({}, [3, 10])
  for (let y = 0; y < 64; y++) if (y !== 11) f.getTile(6, y).blocked = true
  const route = findPath(f.map, [3, 10], [10, 10], () => false, 3)
  assert.ok(route.length > 1)
  assert.deepEqual(route.at(-1), [7, 11])
  assert.equal(f.map.isTileBlocked(...route.at(-1)), false)
  assert.ok(route.every(point => !f.map.isTileBlocked(...point) || point.join(',') === '3,10'))
  const g = fixture(),
    denied = findPath(
      g.map,
      [1, 1],
      [10, 10],
      () => false,
      3,
      (x, y) => x + y <= 12,
    )
  assert.deepEqual(denied, [])
  const within = findPath(
    g.map,
    [1, 1],
    [10, 10],
    () => false,
    3,
    (x, y) => x + y <= 16,
  )
  assert.ok(within.length > 1)
  assert.ok(within.every(([x, y]) => x + y <= 16))
  const actual = g.map.isTileBlocked.bind(g.map)
  g.map.isTileBlocked = ((x: number, y: number) =>
    actual(x, y) || (x === 2 && y === 1) || (x === 1 && y === 2)) as AuthorityMap['isTileBlocked']
  const corner = findPath(g.map, [1, 1], [5, 5], (x, y) => x === 2 && y === 1, 3)
  assert.ok(corner.length > 1)
  assert.deepEqual(corner[1], [2, 1], 'a potential door is approached cardinally, never crossed as a corner')
  assert.notDeepEqual(corner[1], [2, 2])
})

test('radius progress and authored dwell restore without resetting the original initial index', () => {
  const f = fixture({ waypointArrivalRadius: 3, initialWaypointIndex: 1, waypointWaitGameMs: 160 }),
    ai = f.create()
  tick(ai, 0)
  const moving = ai.snapshot()
  assert.equal(moving.brains[0].waypointIndex, 1)
  const fresh = fixture(f.profile),
    restored = fresh.create()
  restored.prepareRestore(moving, moving.clockMs).apply()
  assert.deepEqual(restored.snapshot(), moving)
  advance(ai, 80, 880)
  assert.deepEqual(brain(ai).location, [7, 7])
  assert.equal(brain(ai).waypointIndex, 1)
  assert.equal(brain(ai).memory.active['patrol.wait'].kind, 'wait')
  const waiting = ai.snapshot()
  fresh.create().prepareRestore(waiting, waiting.clockMs).apply()
  tick(ai, 960)
  assert.equal(brain(ai).waypointIndex, 1, 'reconsideration cannot interrupt the configured wait')
  tick(ai, 1040)
  assert.equal(brain(ai).waypointIndex, 1, 'the completed wait leaves advancement to the next reconsideration')
  tick(ai, 1120)
  assert.equal(brain(ai).waypointIndex, 2)
  const current = ai.snapshot(),
    other = fixture(f.profile).create()
  other.prepareRestore(current, current.clockMs).apply()
  assert.equal(brain(other).waypointIndex, 2, 'saved progress replaces initialWaypointIndex')
  const invalid = structuredClone(waiting)
  invalid.brains[0].location = [1, 1]
  assert.throws(() => ai.prepareRestore(invalid, waiting.clockMs), /checkpoint waypoint wait/)
})

test('reviewed original bindings are copied, preserve NPC data, and reject conflict, absence and rebound identities', () => {
  const f = fixture(),
    original = { ...f.entity.npc }
  delete f.entity.npc.aiProfile
  const bindings = new Map([['npc', f.profile.id]]),
    ai = f.create(bindings)
  assert.equal(f.entity.npc.aiProfile, undefined)
  tick(ai, 0)
  assert.notEqual(brain(ai).movement, null)
  bindings.clear()
  tick(ai, 80)
  assert.deepEqual(brain(ai).location, [2, 1], 'caller mutation cannot revoke an immutable reviewed binding')
  f.entity.npc.aiProfile = 'other:profile'
  tick(ai, 81)
  assert.equal(brain(ai).movement, null)
  assert.equal(brain(ai).selection, null)
  assert.throws(() => ai.prepareRestore(ai.snapshot(), 81), /checkpoint NPC identity/)
  for (const entries of [[['unknown', f.profile.id]], [['npc', 'other:profile']], [['npc', '']]] as [
    string,
    string,
  ][][]) {
    const bad = fixture()
    delete bad.entity.npc.aiProfile
    assert.throws(() => bad.create(new Map(entries)), /Invalid AI state/)
  }
  const conflict = fixture()
  assert.throws(() => conflict.create(new Map([['npc', 'other:profile']])), /profile object/)
  const absent = fixture()
  assert.throws(
    () => new Ai(absent.map, null, new Map(), undefined, undefined, new Map([['npc', absent.profile.id]])),
    /absent profile catalog/,
  )
  assert.equal(original.aiProfile, 'test:patrol')
})

test('radius routes retain logical waypoint identity across saved pending doors and never open after arriving nearby', () => {
  const f = fixture({
      waypointArrivalRadius: 3,
      waypoints: [
        [10, 1],
        [20, 1],
      ],
    }),
    actual = f.map.isTileBlocked.bind(f.map)
  for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) if (y !== 1) f.getTile(x, y).blocked = true
  let closed = true,
    opened = 0
  f.map.isTileBlocked = ((x: number, y: number) =>
    actual(x, y) || (closed && x === 4 && y === 1)) as AuthorityMap['isTileBlocked']
  f.navigation.canPlan = (_actor, x, y) => x === 4 && y === 1
  f.navigation.findPath = (_actor, origin, target, _canOpen, radius, allowed) =>
    findPath(f.map, origin, target, (x, y) => x === 4 && y === 1, radius, allowed)
  f.navigation.doorAt = (_actor, x, y) => (x === 4 && y === 1 ? { id: 'door', location: [4, 1] } : null)
  f.navigation.ensureOpen = () => {
    opened++
    closed = false
    return { opened: true }
  }
  const ai = f.create()
  advance(ai, 0, 320)
  const pending = ai.snapshot()
  assert.deepEqual(pending.brains[0].location, [3, 1])
  assert.equal(pending.brains[0].pendingDoor.targetKey, '10,1')
  assert.equal(opened, 0)
  ai.prepareRestore(pending, pending.clockMs).apply()
  tick(ai, 400)
  assert.equal(opened, 1)
  assert.equal(brain(ai).movement, null)
  assert.equal(brain(ai).pendingDoor, null)
  advance(ai, 480, 1040)
  assert.deepEqual(brain(ai).location, [7, 1])
  assert.equal(brain(ai).waypointIndex, 0)
  assert.equal(opened, 1)
  assert.equal(f.map.isTileBlocked(4, 1), false)
  tick(ai, 1120)
  assert.equal(brain(ai).waypointIndex, 1)
  assert.equal(brain(ai).selection.targetKey, '20,1')
})

test('radius patrol planning and committed steps remain inside the Manhattan home leash', () => {
  const f = fixture({ waypointArrivalRadius: 3, waypoints: [[10, 1]], leash: 9 }, [1, 10]),
    ai = f.create()
  for (let now = 0; now <= 1600; now += 80) {
    tick(ai, now)
    const state = brain(ai)
    assert.ok(Math.abs(state.location[0] - 1) + Math.abs(state.location[1] - 1) <= 9)
    if (state.movement) assert.ok(Math.abs(state.movement.to[0] - 1) + Math.abs(state.movement.to[1] - 1) <= 9)
  }
  assert.ok(Math.max(Math.abs(brain(ai).location[0] - 10), Math.abs(brain(ai).location[1] - 1)) <= 3)
  const bad = fixture({ waypointArrivalRadius: 3, waypoints: [[10, 1]], leash: 9 }, [1, 10])
  bad.navigation.findPath = () => [
    [1, 10],
    [2, 10],
    [7, 4],
  ]
  const denied = bad.create()
  tick(denied, 0)
  assert.equal(brain(denied).movement, null)
  assert.deepEqual(brain(denied).location, [1, 10])
  assert.equal(brain(denied).fault, null)
  assert.equal(brain(denied).blockedUntilMs, 80)
})

test('saved pre-wait composite cursors require arrival and preserve dwell when reconsideration is due', () => {
  const f = fixture({
      waypointArrivalRadius: 3,
      waypoints: [
        [10, 10],
        [20, 10],
      ],
      waypointWaitGameMs: 160,
    }),
    ai = f.create()
  tick(ai, 0)
  const before = ai.snapshot(),
    candidate = structuredClone(before)
  candidate.brains[0].movement = null
  candidate.brains[0].memory.active = {
    patrol: { kind: 'selector', cursor: 0 },
    'patrol.visit': { kind: 'sequence', cursor: 1 },
  }
  assert.throws(() => ai.prepareRestore(candidate, candidate.clockMs), /checkpoint waypoint wait/)
  assert.deepEqual(ai.snapshot(), before, 'a distant pre-wait stage rejects before changing placement or brain state')
  candidate.brains[0].location = [7, 7]
  ai.prepareRestore(candidate, candidate.clockMs).apply()
  tick(ai, 80)
  assert.equal(brain(ai).waypointIndex, 0, 'a due think cannot skip the restored wait stage')
  assert.deepEqual(brain(ai).memory.active['patrol.wait'], { kind: 'wait', startedAtMs: 80 })
  tick(ai, 239)
  assert.equal(brain(ai).waypointIndex, 0)
  tick(ai, 240)
  assert.equal(brain(ai).waypointIndex, 0)
  assert.equal(brain(ai).memory.active['patrol.wait'], undefined)
  tick(ai, 320)
  assert.equal(brain(ai).waypointIndex, 1)
  assert.equal(brain(ai).selection.targetKey, '20,10')
})
