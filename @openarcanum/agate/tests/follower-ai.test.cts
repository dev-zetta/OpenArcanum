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
before(async () => {
  const { build } = await import('esbuild')
  const root = path.resolve(__dirname, '../../..')
  const result = await build({
    entryPoints: [path.join(root, '@openarcanum/agate/src/server/authority/AuthorityAi.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  Ai = compiled.exports.default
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
interface FixtureOptions {
  secondLeader?: boolean
  distance?: number
  leaderLocation?: Position
  companion?: boolean
}
function fixture(options: FixtureOptions = {}) {
  const entities = new Map<string, AuthorityEntity>(),
    leaders = new Map<string, AuthorityEntity>(),
    tiles = new Map<string, AuthorityTile>()
  let paths = 0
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
          !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'NoBlock']) &&
          !(entity.scriptOff ?? entity.base.flags.has('Off')),
      )
    },
    pathFind: {
      findPath(origin, target) {
        paths++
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
  function add(id: string, type: 'Pc' | 'Npc', location: Position, aiProfile?: string) {
    const entity = {
      id,
      sourcePath: id,
      map,
      base: { type, prototype: 1, location: { x: location[0], y: location[1] }, flags: flags() },
      ...(type === 'Npc' ? { npc: { aiProfile } } : {}),
    } as unknown as AuthorityEntity
    entities.set(id, entity)
    const tile = getTile(...location)!
    if (!tile[type]) tile[type] = {}
    ;(tile[type] as Record<string, AuthorityEntity>)[id] = entity
    return entity
  }
  function profile(id: string, ownerId: string, home: Position) {
    return {
      id: `test:${id}`,
      objectId: id,
      home,
      waypoints: [
        [home[0] - 1, home[1]],
        [home[0] - 1, home[1] + 1],
      ],
      stepGameMs: 80,
      waypointWaitGameMs: 160,
      thinkGameMs: 80,
      leash: 2,
      switchMargin: 0.1,
      minCommitGameMs: 80,
      ...(options.companion === false
        ? {}
        : {
            companion: { ownerId, label: `Companion ${id}`, followDistance: options.distance ?? 2, commandRange: 32 },
          }),
    }
  }
  const owner = add('leader-a', 'Pc', options.leaderLocation ?? [10, 1])
  leaders.set(owner.id, owner)
  add('npc-a', 'Npc', [1, 1], 'test:npc-a')
  const profiles = [profile('npc-a', owner.id, [5, 1])]
  if (options.secondLeader) {
    const other = add('leader-b', 'Pc', [10, 10])
    leaders.set(other.id, other)
    add('npc-b', 'Npc', [1, 10], 'test:npc-b')
    profiles.push(profile('npc-b', other.id, [5, 10]))
  }
  const rules = { format: 'openarcanum-ai-profiles', version: 1, profiles }
  function moveLeader(id: string, target: Position) {
    const entity = leaders.get(id)!,
      old = getTile(entity.base.location.x, entity.base.location.y)!
    delete old.Pc[id]
    entity.base.location.x = target[0]
    entity.base.location.y = target[1]
    const next = getTile(...target)!
    if (!next.Pc) next.Pc = {}
    next.Pc[id] = entity
  }
  return {
    map,
    entities,
    leaders,
    rules,
    getTile,
    moveLeader,
    paths: () => paths,
    create: () => new Ai(map, rules, leaders),
  }
}
const allowed = () => true
const tick = (ai: AuthorityAi, now: number, canRun = allowed, reservation: Position | null = null) =>
  ai.tick(now, canRun, reservation)
function brain(ai: AuthorityAi, id = 'npc-a') {
  return ai.snapshot().brains.find(row => row.id === id)!
}

test("companion profiles bind a validated immutable leader and expose only that leader's candidates", () => {
  const f = fixture({ secondLeader: true }),
    ai = f.create()
  assert.deepEqual(
    ai.companionCandidates('leader-a').map(row => [row.id, row.ownerId, row.order, row.available]),
    [['npc-a', 'leader-a', 'patrol', true]],
  )
  assert.deepEqual(
    ai.companionCandidates('leader-b').map(row => row.id),
    ['npc-b'],
  )
  assert.deepEqual(ai.companionCandidates('unknown'), [])
  const before = ai.snapshot()
  assert.equal(ai.issueOrder('npc-b', 'leader-a', 'follow').code, 'FORBIDDEN')
  assert.equal(ai.issueOrder('missing', 'leader-a', 'follow').code, 'UNKNOWN_COMPANION')
  assert.deepEqual(ai.snapshot(), before)
  for (const mutate of [
    value => {
      value.profiles[0].companion.ownerId = 'unknown'
    },
    value => {
      value.profiles[0].companion.ownerId = 'npc-a'
    },
    value => {
      value.profiles[0].companion.followDistance = 0
    },
    value => {
      value.profiles[0].companion.followDistance = 4
    },
    value => {
      value.profiles[0].companion.commandRange = 33
    },
    value => {
      value.profiles[0].companion.label = ''
    },
    value => {
      value.profiles[0].companion.label = 'Invalid\x7fLabel'
    },
    value => {
      value.profiles[0].companion.extra = true
    },
  ]) {
    const invalid = structuredClone(f.rules)
    mutate(invalid)
    assert.throws(() => new Ai(f.map, invalid, f.leaders), /companion definition/)
  }
  const ordinary = fixture({ companion: false }),
    autonomous = ordinary.create()
  assert.deepEqual(autonomous.companionCandidates('leader-a'), [])
  assert.equal(autonomous.issueOrder('npc-a', 'leader-a', 'follow').code, 'UNKNOWN_COMPANION')
})
test('follow tracks a moving committed leader with stable intent identity and retains a safe current segment', () => {
  const f = fixture(),
    ai = f.create()
  assert.deepEqual(ai.issueOrder('npc-a', 'leader-a', 'follow'), { changed: true })
  tick(ai, 0)
  assert.deepEqual(brain(ai).movement.to, [2, 1])
  const selectedAt = brain(ai).selection.selectedAtMs
  f.moveLeader('leader-a', [2, 8])
  tick(ai, 40)
  assert.deepEqual(brain(ai).movement.to, [2, 1])
  assert.equal(brain(ai).selection.targetKey, 'leader:leader-a')
  tick(ai, 80)
  assert.deepEqual(brain(ai).location, [2, 1])
  tick(ai, 160)
  assert.deepEqual(brain(ai).movement.to, [2, 2])
  assert.equal(brain(ai).selection.selectedAtMs, selectedAt)
  assert.equal(brain(ai).selection.targetKey, 'leader:leader-a')
  assert.deepEqual(brain(ai).order, { kind: 'follow', leaderId: 'leader-a' })
  assert.equal(ai.companionCandidates('leader-a')[0].order, 'follow')
})
test('follow stops at its configured spacing without entering the occupied leader tile', () => {
  const f = fixture({ leaderLocation: [5, 1] }),
    ai = f.create()
  ai.issueOrder('npc-a', 'leader-a', 'follow')
  for (const now of [0, 80, 160, 240, 320, 400, 480]) tick(ai, now)
  assert.deepEqual(brain(ai).location, [3, 1])
  assert.equal(brain(ai).movement, null)
  assert.equal(ai.isReserved([5, 1]), false)
  assert.equal(f.getTile(3, 1).Npc['npc-a'], f.entities.get('npc-a'))
  assert.equal(f.getTile(5, 1).Npc?.['npc-a'], undefined)
  assert.deepEqual(brain(ai).order, { kind: 'follow', leaderId: 'leader-a' })
})
test('a leader approaching or disappearing cancels follow before the next utility cadence', () => {
  const f = fixture(),
    ai = f.create()
  ai.issueOrder('npc-a', 'leader-a', 'follow')
  tick(ai, 0)
  f.moveLeader('leader-a', [3, 1])
  tick(ai, 1)
  assert.deepEqual(brain(ai).location, [1, 1])
  assert.equal(brain(ai).movement, null)
  assert.equal(ai.isReserved([2, 1]), false)
  f.moveLeader('leader-a', [10, 1])
  tick(ai, 81)
  assert.notEqual(brain(ai).movement, null)
  ;(f.leaders.get('leader-a').base.flags as ReturnType<typeof flags>).add('Off')
  tick(ai, 82)
  assert.equal(brain(ai).movement, null)
  assert.deepEqual(brain(ai).order, { kind: 'follow', leaderId: 'leader-a' })
  assert.equal(ai.companionCandidates('leader-a')[0].available, false)
  assert.equal(ai.issueOrder('npc-a', 'leader-a', 'wait').code, 'COMPANION_UNAVAILABLE')
})
test('removed or replaced leaders cannot leave a ghost follower attached to a stale registered object', () => {
  for (const replacement of [false, true]) {
    const f = fixture(),
      ai = f.create()
    ai.issueOrder('npc-a', 'leader-a', 'follow')
    tick(ai, 0)
    assert.equal(ai.isReserved([2, 1]), true)
    const stale = f.leaders.get('leader-a')!
    if (replacement) f.entities.set('leader-a', { ...stale, base: { ...stale.base } })
    else f.entities.delete('leader-a')
    assert.equal(stale.map, f.map, 'stale objects may still retain their old world pointer')
    tick(ai, 1)
    assert.equal(brain(ai).movement, null)
    assert.equal(ai.isReserved([2, 1]), false)
    assert.deepEqual(brain(ai).location, [1, 1])
    assert.deepEqual(brain(ai).order, { kind: 'follow', leaderId: 'leader-a' })
    assert.equal(ai.companionCandidates('leader-a')[0].available, false)
    assert.equal(ai.issueOrder('npc-a', 'leader-a', 'wait').code, 'COMPANION_UNAVAILABLE')
    assert.throws(() => ai.prepareRestore(ai.snapshot(), ai.snapshot().clockMs), /companion order/)
  }
})
test('deleted, replaced or rebound NPC instances stop without mutating stale occupancy or a replacement instance', () => {
  for (const mode of ['deleted', 'replaced', 'source-rebound', 'profile-rebound', 'pooled-rebound']) {
    const f = fixture(),
      ai = f.create()
    ai.issueOrder('npc-a', 'leader-a', 'follow')
    tick(ai, 0)
    const stale = f.entities.get('npc-a')!,
      bucket = f.getTile(1, 1).Npc
    const replacement = { ...stale, base: { ...stale.base, location: { x: 8, y: 8 } } } as unknown as AuthorityEntity
    if (mode === 'deleted') f.entities.delete('npc-a')
    else if (mode === 'replaced') f.entities.set('npc-a', replacement)
    else if (mode === 'source-rebound') stale.sourcePath = 'other-npc'
    else if (mode === 'profile-rebound') stale.npc.aiProfile = 'test:other-profile'
    else {
      delete f.getTile(1, 1).Npc['npc-a']
      stale.sourcePath = 'other-npc'
      stale.npc.aiProfile = 'test:other-profile'
      stale.base.location.x = 8
      stale.base.location.y = 8
      f.getTile(8, 8).Npc = { 'npc-a': stale }
    }
    const pooledBucket = f.getTile(8, 8).Npc
    tick(ai, 80)
    assert.equal(brain(ai).movement, null)
    assert.equal(ai.isReserved([2, 1]), false)
    assert.deepEqual(brain(ai).location, [1, 1])
    assert.deepEqual(brain(ai).order, { kind: 'follow', leaderId: 'leader-a' })
    assert.equal(f.getTile(1, 1).Npc, bucket)
    assert.equal(f.getTile(1, 1).Npc['npc-a'], mode === 'pooled-rebound' ? undefined : stale)
    assert.equal(f.getTile(2, 1).Npc?.['npc-a'], undefined)
    assert.deepEqual([replacement.base.location.x, replacement.base.location.y], [8, 8])
    if (mode === 'pooled-rebound') {
      assert.deepEqual([stale.base.location.x, stale.base.location.y], [8, 8])
      assert.equal(f.getTile(8, 8).Npc, pooledBucket)
      assert.equal(f.getTile(8, 8).Npc['npc-a'], stale)
    }
    assert.equal(ai.companionCandidates('leader-a')[0].available, false)
    assert.equal(ai.issueOrder('npc-a', 'leader-a', 'wait').code, 'COMPANION_UNAVAILABLE')
    assert.throws(() => ai.prepareRestore(ai.snapshot(), ai.snapshot().clockMs), /checkpoint NPC identity/)
  }
})
test('wait cancels only its follower, is idempotent and resume patrol returns toward the owned home', () => {
  const f = fixture({ secondLeader: true }),
    ai = f.create()
  const seed = ai.snapshot()
  seed.brains[0].waypointIndex = 1
  ai.prepareRestore(seed, 0).apply()
  ai.issueOrder('npc-a', 'leader-a', 'follow')
  ai.issueOrder('npc-b', 'leader-b', 'follow')
  tick(ai, 0)
  const other = brain(ai, 'npc-b'),
    clock = ai.snapshot().clockMs
  assert.deepEqual(ai.issueOrder('npc-a', 'leader-a', 'wait'), { changed: true })
  assert.equal(ai.isReserved([2, 1]), false)
  assert.deepEqual(brain(ai, 'npc-b'), other)
  assert.equal(ai.snapshot().clockMs, clock)
  assert.deepEqual(ai.issueOrder('npc-a', 'leader-a', 'wait'), { changed: false })
  for (const now of [80, 160, 240]) tick(ai, now)
  assert.deepEqual(brain(ai).location, [1, 1])
  assert.equal(brain(ai).movement, null)
  ai.issueOrder('npc-a', 'leader-a', 'patrol')
  tick(ai, 240)
  assert.equal(brain(ai).selection.intentId, 'return-to-post')
  assert.deepEqual(brain(ai).movement.to, [2, 1])
  assert.equal(brain(ai).waypointIndex, 1)
  assert.deepEqual(brain(ai).order, { kind: 'patrol' })
})
test('blocked followers bound path attempts and never step through obstacles, reservations or diagonal corners', () => {
  const f = fixture({ distance: 3, leaderLocation: [10, 10] }),
    ai = f.create()
  let attempts = 0
  f.map.pathFind.findPath = () => {
    attempts++
    return []
  }
  ai.issueOrder('npc-a', 'leader-a', 'follow')
  tick(ai, 0)
  assert.equal(attempts, 8)
  assert.deepEqual(brain(ai).location, [1, 1])
  assert.equal(brain(ai).movement, null)
  tick(ai, 40)
  assert.equal(attempts, 8)
  const reserved = fixture(),
    b = reserved.create()
  b.issueOrder('npc-a', 'leader-a', 'follow')
  tick(b, 0, allowed, [2, 1])
  assert.equal(brain(b).movement, null)
  const corner = fixture({ leaderLocation: [10, 10] }),
    c = corner.create()
  corner.map.pathFind.findPath = (() => [
    { x: 1, y: 1 },
    { x: 2, y: 2 },
  ]) as unknown as AuthorityMap['pathFind']['findPath']
  corner.getTile(1, 2).blocked = true
  c.issueOrder('npc-a', 'leader-a', 'follow')
  tick(c, 0)
  assert.equal(brain(c).movement, null)
  assert.deepEqual(brain(c).location, [1, 1])
})
test('failed bounded follow searches rotate to omitted goals and save their continuation deterministically', () => {
  const f = fixture({ distance: 3, leaderLocation: [10, 10] }),
    ai = f.create(),
    firstBatch: string[] = []
  f.map.pathFind.findPath = (_origin, target) => {
    firstBatch.push(`${target.x},${target.y}`)
    return []
  }
  ai.issueOrder('npc-a', 'leader-a', 'follow')
  tick(ai, 0)
  assert.equal(firstBatch.length, 8)
  assert.equal(new Set(firstBatch).size, 8)
  assert.equal(brain(ai).followSearchOffset, 8)
  const saved = ai.snapshot(),
    successfulGoals: string[] = []
  function allowOmitted(calls: string[]): AuthorityMap['pathFind']['findPath'] {
    return ((origin, target) => {
      const goal = `${target.x},${target.y}`
      calls.push(goal)
      return firstBatch.includes(goal)
        ? []
        : [
            { x: origin.x, y: origin.y },
            { x: origin.x + 1, y: origin.y },
            { x: target.x, y: target.y },
          ]
    }) as unknown as AuthorityMap['pathFind']['findPath']
  }
  f.map.pathFind.findPath = allowOmitted(successfulGoals)
  tick(ai, 80)
  assert.equal(successfulGoals.length, 1)
  assert.equal(firstBatch.includes(successfulGoals[0]), false)
  assert.deepEqual(brain(ai).movement.to, [2, 1])
  assert.equal(brain(ai).followSearchOffset, 0)
  const next = fixture({ distance: 3, leaderLocation: [10, 10] }),
    restarted = next.create(),
    restoredGoals: string[] = []
  next.map.pathFind.findPath = allowOmitted(restoredGoals)
  restarted.prepareRestore(saved, saved.clockMs).apply()
  assert.equal(brain(restarted).followSearchOffset, 8)
  tick(restarted, 80)
  assert.deepEqual(restoredGoals, successfulGoals)
  assert.deepEqual(restarted.snapshot(), ai.snapshot())
  ai.issueOrder('npc-a', 'leader-a', 'wait')
  assert.equal(brain(ai).followSearchOffset, 0)
  for (const value of [-1, 12, 1.5, NaN, '8']) {
    const invalid = structuredClone(saved)
    invalid.brains[0].followSearchOffset = value as number
    assert.throws(() => restarted.prepareRestore(invalid, saved.clockMs), /brain data/)
  }
})
test('script, dialogue and Off gates suspend execution while preserving an owned follow order', () => {
  for (const gate of ['script', 'dialogue', 'Off']) {
    const f = fixture(),
      ai = f.create()
    ai.issueOrder('npc-a', 'leader-a', 'follow')
    tick(ai, 0)
    if (gate === 'Off') f.entities.get('npc-a').scriptOff = true
    tick(ai, 1, () => gate === 'Off')
    assert.equal(brain(ai).movement, null)
    assert.deepEqual(brain(ai).order, { kind: 'follow', leaderId: 'leader-a' })
    if (gate === 'Off') f.entities.get('npc-a').scriptOff = false
    tick(ai, 2)
    assert.notEqual(brain(ai).movement, null)
    assert.equal(brain(ai).selection.targetKey, 'leader:leader-a')
  }
})
test('saved follow and wait orders restore transactionally and validate the registered leader without consulting its live pose', () => {
  const f = fixture(),
    ai = f.create()
  ai.issueOrder('npc-a', 'leader-a', 'follow')
  tick(ai, 0)
  tick(ai, 40)
  const saved = ai.snapshot()
  assert.equal(saved.version, 4)
  f.moveLeader('leader-a', [2, 1])
  assert.doesNotThrow(
    () => ai.prepareRestore(saved, saved.clockMs),
    'the root validates saved player pose, not this live pose',
  )
  ai.issueOrder('npc-a', 'leader-a', 'wait')
  const waiting = ai.snapshot(),
    prepared = ai.prepareRestore(saved, saved.clockMs)
  prepared.apply()
  assert.deepEqual(ai.snapshot(), saved)
  assert.equal(ai.isReserved([2, 1]), true)
  prepared.rollback()
  assert.deepEqual(ai.snapshot(), waiting)
  assert.equal(ai.isReserved([2, 1]), false)
  const second = fixture(),
    restarted = second.create()
  restarted.prepareRestore(waiting, waiting.clockMs).apply()
  tick(restarted, 120)
  assert.deepEqual(brain(restarted).order, { kind: 'wait', leaderId: 'leader-a' })
  assert.equal(brain(restarted).movement, null)
})
test('hostile saved ownership, order, follow target and task identities reject before any state changes', () => {
  const f = fixture({ secondLeader: true }),
    ai = f.create()
  ai.issueOrder('npc-a', 'leader-a', 'follow')
  tick(ai, 0)
  tick(ai, 40)
  const before = ai.snapshot()
  for (const mutate of [
    value => {
      value.version = 1
    },
    value => {
      delete value.brains[0].order
    },
    value => {
      value.brains[0].order = { kind: 'follow', leaderId: 'leader-b' }
    },
    value => {
      value.brains[0].order = { kind: 'follow', leaderId: 'unknown' }
    },
    value => {
      value.brains[0].order = { kind: 'patrol', leaderId: 'leader-a' }
    },
    value => {
      value.brains[0].order = { kind: 'wait', leaderId: 'leader-a' }
    },
    value => {
      value.brains[0].selection.targetKey = '10,1'
    },
    value => {
      value.brains[0].selection.targetKey = 'leader:leader-b'
    },
    value => {
      value.brains[0].memory.active['follow.move'] = { kind: 'wait', startedAtMs: 0 }
    },
  ]) {
    const invalid = structuredClone(before)
    mutate(invalid)
    assert.throws(() => ai.prepareRestore(invalid, before.clockMs))
    assert.deepEqual(ai.snapshot(), before)
  }
  const ordinary = fixture({ companion: false }),
    autonomy = ordinary.create(),
    invalid = autonomy.snapshot()
  invalid.brains[0].order = { kind: 'follow', leaderId: 'leader-a' }
  assert.throws(() => autonomy.prepareRestore(invalid, 0), /companion order/)
})

test('follow revalidates a pending door against a moving leader and wait cancels only its own opening task', () => {
  for (const change of ['retarget', 'spacing', 'wait', 'permission']) {
    const f = fixture({ secondLeader: true }),
      actual = f.map.isTileBlocked.bind(f.map)
    let closed = true,
      permitted = true,
      calls = 0
    f.map.isTileBlocked = ((x: number, y: number) =>
      actual(x, y) || (closed && x === 2 && y === 1)) as AuthorityMap['isTileBlocked']
    const navigation: AiDoorNavigation = {
      canPlan: (_actor, x, y) => permitted && x === 2 && y === 1,
      findPath: (_actor, origin, target) => {
        const result: Position[] = [[...origin]]
        let [x, y] = origin
        while (x !== target[0] || y !== target[1]) {
          if (x !== target[0]) x += Math.sign(target[0] - x)
          else y += Math.sign(target[1] - y)
          result.push([x, y])
          if (result.length > 128) break
        }
        return result
      },
      doorAt: (_actor, x, y) => (x === 2 && y === 1 ? { id: 'owned-door', location: [2, 1] } : null),
      ensureOpen: () => {
        calls++
        closed = false
        return { opened: true }
      },
    }
    const ai = new Ai(f.map, f.rules, f.leaders, undefined, navigation)
    ai.issueOrder('npc-a', 'leader-a', 'follow')
    ai.issueOrder('npc-b', 'leader-b', 'follow')
    tick(ai, 0)
    assert.equal(brain(ai).pendingDoor.id, 'owned-door')
    const other = structuredClone(brain(ai, 'npc-b'))
    if (change === 'retarget') f.moveLeader('leader-a', [1, 10])
    if (change === 'spacing') f.moveLeader('leader-a', [3, 1])
    if (change === 'wait') {
      ai.issueOrder('npc-a', 'leader-a', 'wait')
      assert.deepEqual(brain(ai, 'npc-b'), other)
    }
    if (change === 'permission') permitted = false
    tick(ai, 1)
    assert.equal(calls, 0, change)
    assert.equal(brain(ai).pendingDoor, null, change)
    assert.deepEqual(brain(ai).location, [1, 1])
    assert.equal(brain(ai).movement, null)
    assert.equal(ai.isReserved([2, 1]), false)
    assert.equal(closed, true)
    assert.equal(brain(ai, 'npc-b').order.kind, 'follow')
  }
})
