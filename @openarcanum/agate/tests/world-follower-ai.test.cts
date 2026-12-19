// SPDX-License-Identifier: GPL-3.0-or-later
import type AuthorityAi from '../dist-types/server/authority/AuthorityAi'
import type AiDoorActions from '../dist-types/server/authority/AiDoorActions'
import type PartyMembership from '../dist-types/server/authority/PartyMembership'
import type {
  AuthorityAiSnapshot,
  DynamicFollowerDefinition,
  PreparedAiRestore,
} from '../dist-types/server/authority/AuthorityAi'
import type { PartyOperation, PartySnapshot } from '../dist-types/server/authority/PartyMembership'
import type {
  AuthorityEntity,
  AuthorityMap,
  AuthorityTile,
  Position,
  Transaction,
  AiDoorNavigation,
} from '../dist-types/server/authority/AuthorityTypes'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
interface Placement {
  readonly id: string
  readonly mapId: string
  readonly location: Position
}
type Mutable<T> = T extends readonly (infer Row)[]
  ? Mutable<Row>[]
  : T extends object
    ? { -readonly [Key in keyof T]: Mutable<T[Key]> }
    : T
interface WorldSnapshot {
  version: 2
  maps: { mapId: string; state: AuthorityAiSnapshot }[]
}
interface PreparedWorld extends Transaction {
  readonly byMap: ReadonlyMap<
    string,
    Pick<PreparedAiRestore, 'positions' | 'reservations' | 'segments' | 'pendingDoors'>
  >
  readonly dynamicPlacements: readonly Placement[]
}
interface StaticWorldAi {
  snapshotWorld(services: ReadonlyMap<string, AuthorityAi>): WorldSnapshot
  managedNpcPlacements(services: ReadonlyMap<string, AuthorityAi>): readonly Placement[]
  prepareWorldRestore(
    services: ReadonlyMap<string, AuthorityAi>,
    value: unknown,
    clockMs: number,
    party?: PartySnapshot,
  ): PreparedWorld
  prepareWorldFollowers(
    services: ReadonlyMap<string, AuthorityAi>,
    party: PartySnapshot,
    clockMs: number,
    moves?: readonly Placement[],
  ): PreparedWorld
}
let Ai: typeof AuthorityAi & StaticWorldAi, Membership: typeof PartyMembership, DoorActions: typeof AiDoorActions
let bindWorld: typeof import('../dist-types/server/authority/AuthorityWorldScope')['bindAuthorityWorld']
let place: (
  rows: readonly { entity: AuthorityEntity; destination: AuthorityMap; position: Position }[],
  policy?: 'distinct' | 'validated-overlap',
) => Transaction
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export {default as Ai} from './server/authority/AuthorityAi'; export {default as Membership} from './server/authority/PartyMembership'; export {default as DoorActions} from './server/authority/AiDoorActions'; export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'; export {preparePartyPlacement as place} from './server/authority/AuthorityPartyPlacement';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'world-follower-ai-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  Ai = compiled.exports.Ai
  Membership = compiled.exports.Membership
  DoorActions = compiled.exports.DoorActions
  bindWorld = compiled.exports.bindAuthorityWorld
  place = compiled.exports.place
})
const FIRST = 'Owned/follower-a',
  SECOND = 'Owned/follower-b',
  THIRD = 'Owned/follower-c'
const HOME_PATROL = 'Owned/patrol-home',
  TEMPLE_PATROL = 'Owned/patrol-temple'
interface Sector {
  entities: Map<string, AuthorityEntity>
}
function flags() {
  const values = new Set<string>()
  return {
    has: (key: string) => values.has(key),
    hasAny: (keys: string[]) => keys.some(key => values.has(key)),
    add: (key: string) => values.add(key),
    [Symbol.iterator]: () => values.values(),
  }
}
function fixture(withDoor = false, onlyOneMap = false) {
  const entities = new Map<string, AuthorityEntity>(),
    manager = { entities },
    bySource = new Map<string, AuthorityEntity>()
  const hooks: string[] = [],
    leaders = new Map<string, AuthorityEntity>()
  function makeMap(id: string) {
    const tiles = new Map<string, AuthorityTile>(),
      sectors = new Map<string, Sector>(),
      unloaded = new Set<string>()
    const getTile = (x: number, y: number) => {
      if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y) || x < 0 || y < 0 || x >= 128 || y >= 128)
        return undefined
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'Ground' })
      return tiles.get(key)!
    }
    const sector = (point: { x: number; y: number }) => {
      const key = `${Math.floor(point.x / 64)},${Math.floor(point.y / 64)}`
      if (unloaded.has(key)) return undefined
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)!
    }
    const map = {
      id,
      width: 2,
      height: 2,
      entityManager: manager,
      getTile,
      getSectorFromLocation: sector,
      moveEntity() {
        hooks.push('legacy-move')
        throw new Error('No legacy movement')
      },
      isTileBlocked(x: number, y: number) {
        const tile = getTile(x, y)
        if (!tile?.type || tile.blocked) return true
        return [...entities.values()].some(
          entity =>
            entity.map === map &&
            entity.base.location.x === x &&
            entity.base.location.y === y &&
            !entity.base.flags.hasAny(['Inventory', 'Destroyed', 'NoBlock']) &&
            !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
            entity.combatLife !== 'dead' &&
            (entity.base.type !== 'Portal' || !entity.portalOpen),
        )
      },
      pathFind: {
        findPath(from: { x: number; y: number }, to: { x: number; y: number }) {
          const result = [{ x: from.x, y: from.y }]
          let x = from.x,
            y = from.y
          while (x !== to.x || y !== to.y) {
            if (x !== to.x) x += Math.sign(to.x - x)
            else y += Math.sign(to.y - y)
            result.push({ x, y })
            if (result.length > 128) break
          }
          return result
        },
      },
      getStartLocation() {
        return { x: 30, y: 30 }
      },
    } as unknown as AuthorityMap
    return { map, tiles, sectors, unloaded, getTile, sector }
  }
  const home = makeMap('home'),
    temple = onlyOneMap ? home : makeMap('temple'),
    camp = onlyOneMap ? home : makeMap('camp')
  const maps = new Map([
    [home.map.id!, home.map],
    [temple.map.id!, temple.map],
    [camp.map.id!, camp.map],
  ])
  bindWorld(maps, home.map)
  function add(
    id: string,
    sourcePath: string,
    type: 'Pc' | 'Npc' | 'Portal',
    point: Position,
    selected = home,
    profile?: string,
  ) {
    const entity = {
      id,
      sourcePath,
      map: selected.map,
      base: { type, prototype: 1, location: { x: point[0], y: point[1] }, flags: flags() },
      ...(type === 'Npc'
        ? {
            npc: profile ? { aiProfile: profile } : {},
            critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
          }
        : {}),
      ...(type === 'Portal' ? { portalOpen: false } : {}),
    } as unknown as AuthorityEntity
    entities.set(id, entity)
    bySource.set(sourcePath, entity)
    const tile = selected.getTile(...point)!
    tile[type] ??= {}
    ;(tile[type] as Record<string, AuthorityEntity>)[id] = entity
    selected.sector(entity.base.location)!.entities.set(id, entity)
    return entity
  }
  const pc = add('0', 'Owned/pc', 'Pc', [10, 2]),
    npc = add('guid-a', FIRST, 'Npc', [2, 2]),
    other = add('guid-b', SECOND, 'Npc', [2, 6])
  const third = add('guid-c', THIRD, 'Npc', [10, 12], temple),
    patrol = add('guid-patrol-home', HOME_PATROL, 'Npc', [12, 12], home, 'test:home')
  add('guid-patrol-temple', TEMPLE_PATROL, 'Npc', [20, 20], temple, 'test:temple')
  const door = withDoor ? add('guid-door', 'Owned/door', 'Portal', [13, 12]) : null
  leaders.set('0', pc)
  const definitions: DynamicFollowerDefinition[] = [npc, other, third].map(entity => ({
    objectId: entity.sourcePath,
    policy: 'engine-hybrid-follow-v1',
    home: [entity.base.location.x, entity.base.location.y],
    label: entity.id,
    followDistance: 2,
    commandRange: 32,
    stepGameMs: 80,
    thinkGameMs: 80,
    switchMargin: 0.1,
    minCommitGameMs: 80,
  }))
  const profiles = [patrol, bySource.get(TEMPLE_PATROL)!].map(entity => ({
    id: entity.npc!.aiProfile!,
    objectId: entity.sourcePath,
    home: [entity.base.location.x, entity.base.location.y],
    waypoints: [[entity.base.location.x + 1, entity.base.location.y]],
    stepGameMs: 80,
    waypointWaitGameMs: 80,
    thinkGameMs: 80,
    leash: 4,
    switchMargin: 0.1,
    minCommitGameMs: 80,
  }))
  const rules = { format: 'openarcanum-ai-profiles', version: 1, profiles }
  const services = new Map<string, AuthorityAi>()
  for (const [id, map] of maps) {
    const navigation: AiDoorNavigation | undefined = withDoor
      ? {
          canPlan(_actor, x, y) {
            return (
              map.getTile(x, y)?.type !== undefined &&
              (!map.isTileBlocked(x, y) ||
                (door?.map === map && door.base.location.x === x && door.base.location.y === y))
            )
          },
          findPath(_actor, from, to) {
            return map.pathFind
              .findPath({ x: from[0], y: from[1] } as any, { x: to[0], y: to[1] } as any)
              .map(point => [point.x, point.y] as Position)
          },
          doorAt(_actor, x, y) {
            return door?.map === map && door.base.location.x === x && door.base.location.y === y
              ? { id: door.sourcePath, location: [x, y] }
              : null
          },
          ensureOpen() {
            hooks.push('door-action')
            return { opened: false }
          },
        }
      : undefined
    services.set(id, new Ai(map, rules, leaders, undefined, navigation, new Map(), undefined, definitions))
  }
  const party = new Membership([
    { id: '0', type: 'Pc' },
    ...[npc, other, third].map(entity => ({ id: entity.sourcePath, type: 'Npc' as const })),
  ])
  function placement(prepared: PreparedWorld, pcTarget?: { map: AuthorityMap; position: Position }) {
    const rows = [...prepared.byMap].flatMap(([mapId, metadata]) =>
      [...metadata.positions].map(([id, point]) => ({
        entity: bySource.get(id)!,
        destination: maps.get(mapId)!,
        position: [...point] as Position,
      })),
    )
    if (pcTarget) rows.push({ entity: pc, destination: pcTarget.map, position: [...pcTarget.position] })
    return place(rows, 'validated-overlap')
  }
  function snapshotRefs() {
    return [...services].map(([id, service]) => ({
      id,
      service,
      agents: (service as any).agents,
      bindings: (service as any).dynamicBindings,
      clock: service.snapshot().clockMs,
      agentsRows: [...(service as any).agents].map(([id, agent]) => ({
        id,
        agent,
        brain: agent.brain,
        profile: agent.profile,
        trees: agent.trees,
        evaluations: agent.evaluations,
        interruption: agent.interruption,
      })),
    }))
  }
  function exactRefs(saved: ReturnType<typeof snapshotRefs>) {
    for (const row of saved) {
      assert.strictEqual((row.service as any).agents, row.agents)
      assert.strictEqual((row.service as any).dynamicBindings, row.bindings)
      assert.equal(row.service.snapshot().clockMs, row.clock)
      for (const old of row.agentsRows) {
        const agent = (row.service as any).agents.get(old.id)
        assert.strictEqual(agent, old.agent)
        for (const key of ['brain', 'profile', 'trees', 'evaluations', 'interruption'] as const)
          assert.strictEqual(agent[key], old[key])
      }
    }
  }
  function change(
    operations: readonly PartyOperation[],
    moves: readonly Placement[] = [],
    pcTarget?: { map: AuthorityMap; position: Position },
    clock = 0,
  ) {
    const membership = party.prepareBatch(operations)
    assert.ok('candidate' in membership)
    const prepared = Ai.prepareWorldFollowers(services, membership.candidate, clock, moves),
      positioned = placement(prepared, pcTarget)
    membership.apply()
    positioned.apply()
    prepared.apply()
    return { membership, prepared, positioned }
  }
  return {
    services,
    maps,
    home,
    temple,
    camp,
    entities,
    bySource,
    pc,
    npc,
    other,
    third,
    patrol,
    door,
    hooks,
    definitions,
    party,
    placement,
    snapshotRefs,
    exactRefs,
    change,
  }
}
const join = (npcId = FIRST): PartyOperation => ({ kind: 'join', npcId, leaderId: '0', mode: 'force' })
const wait = (npcId = FIRST): PartyOperation => ({
  kind: 'wait',
  npcId,
  facts: {
    nowGameMs: 0,
    npcWaitIndex: 1,
    leaderExtraordinaryCharisma: false,
    persuasionTraining: 0,
    mindControlled: false,
  },
})
const detach = (npcId = FIRST): PartyOperation => ({ kind: 'dismiss', npcId, force: true })
function brain(f: ReturnType<typeof fixture>, id: string) {
  return [...f.services.values()].flatMap(service => service.snapshot().brains).find(row => row.id === id)!
}
function tick(f: ReturnType<typeof fixture>, time: number) {
  for (const service of f.services.values()) service.tick(time, () => true, null)
}

test('world snapshots are version two even with one map, and the public roster contains only canonical poses', () => {
  for (const single of [false, true]) {
    const f = fixture(false, single),
      world = Ai.snapshotWorld(f.services),
      roster = Ai.managedNpcPlacements(f.services)
    assert.equal(world.version, 2)
    assert.equal(world.maps.length, single ? 1 : 3)
    assert.deepEqual(
      roster.map(row => row.id),
      [FIRST, SECOND, THIRD],
    )
    for (const row of roster) {
      assert.deepEqual(Object.keys(row), ['id', 'mapId', 'location'])
      assert.equal(Object.isFrozen(row), true)
      assert.equal(Object.isFrozen(row.location), true)
    }
    assert.equal(world.maps.flatMap(row => row.state.brains).length, 5)
    const restored = Ai.prepareWorldRestore(f.services, world, 0, f.party.snapshot()),
      positioned = f.placement(restored)
    positioned.apply()
    restored.apply()
    assert.deepEqual(Ai.snapshotWorld(f.services), world)
  }
})

test('pending JO plus cross-map relocation moves two followers atomically and rollback restores exact services/tasks/clocks', () => {
  const f = fixture(),
    before = Ai.snapshotWorld(f.services),
    refs = f.snapshotRefs(),
    membership = f.party.prepareBatch([join(), join(SECOND)])
  assert.ok('candidate' in membership)
  const prepared = Ai.prepareWorldFollowers(f.services, membership.candidate, 40, [
    { id: FIRST, mapId: 'temple', location: [65, 3] },
    { id: SECOND, mapId: 'temple', location: [65, 4] },
  ])
  assert.deepEqual(Ai.snapshotWorld(f.services), before)
  f.exactRefs(refs)
  assert.deepEqual(prepared.dynamicPlacements, [
    { id: FIRST, mapId: 'temple', location: [65, 3] },
    { id: SECOND, mapId: 'temple', location: [65, 4] },
    { id: THIRD, mapId: 'temple', location: [10, 12] },
  ])
  assert.throws(() => prepared.apply(), /unplaced/)
  f.exactRefs(refs)
  const positioned = f.placement(prepared, { map: f.temple.map, position: [65, 5] })
  membership.apply()
  positioned.apply()
  prepared.apply()
  assert.equal(
    f.services
      .get('home')!
      .snapshot()
      .brains.some(row => row.id === FIRST || row.id === SECOND),
    false,
  )
  assert.deepEqual(
    f.services
      .get('temple')!
      .snapshot()
      .dynamicFollowers?.map(row => [row.objectId, row.state]),
    [
      [FIRST, 'following'],
      [SECOND, 'following'],
      [THIRD, 'unaffiliated'],
    ],
  )
  assert.deepEqual(brain(f, FIRST).location, [65, 3])
  assert.equal(brain(f, FIRST).nextThinkMs, 40)
  assert.equal(f.npc.map, f.temple.map)
  assert.equal(f.other.map, f.temple.map)
  assert.deepEqual(
    [...f.services.values()].map(service => service.snapshot().clockMs),
    [0, 0, 0],
  )
  assert.deepEqual(f.hooks, [])
  prepared.rollback()
  positioned.rollback()
  membership.rollback()
  f.exactRefs(refs)
  assert.deepEqual(Ai.snapshotWorld(f.services), before)
  assert.throws(() => prepared.apply(), /stale|replayed/)
})

test('waiting and dismissed migrants remain in the destination partition and restore into a fresh host without eager instance moves', () => {
  const live = fixture()
  live.change(
    [join(), join(SECOND)],
    [
      { id: FIRST, mapId: 'temple', location: [65, 3] },
      { id: SECOND, mapId: 'temple', location: [65, 4] },
    ],
    { map: live.temple.map, position: [65, 5] },
  )
  live.change([wait(), detach(SECOND)])
  const saved = Ai.snapshotWorld(live.services),
    party = live.party.snapshot(),
    fresh = fixture(),
    old = Ai.snapshotWorld(fresh.services),
    refs = fresh.snapshotRefs()
  const prepared = Ai.prepareWorldRestore(fresh.services, saved, 0, party)
  assert.strictEqual(fresh.npc.map, fresh.home.map)
  assert.strictEqual(fresh.other.map, fresh.home.map)
  assert.deepEqual(Ai.snapshotWorld(fresh.services), old)
  fresh.exactRefs(refs)
  const positioned = fresh.placement(prepared, { map: fresh.temple.map, position: [65, 5] }),
    membership = fresh.party.prepareRestore(party)
  positioned.apply()
  membership.apply()
  prepared.apply()
  assert.deepEqual(Ai.snapshotWorld(fresh.services), saved)
  assert.deepEqual(
    fresh.services
      .get('temple')!
      .snapshot()
      .dynamicFollowers?.map(row => [row.objectId, row.state]),
    [
      [FIRST, 'waiting'],
      [SECOND, 'unaffiliated'],
      [THIRD, 'unaffiliated'],
    ],
  )
  assert.strictEqual(fresh.npc, fresh.entities.get('guid-a'))
  assert.strictEqual(fresh.npc.map, fresh.temple.map)
  assert.equal(fresh.home.sector({ x: 2, y: 2 })!.entities.has(fresh.npc.id), false)
  assert.strictEqual(fresh.temple.sector({ x: 65, y: 3 })!.entities.get(fresh.npc.id), fresh.npc)
  prepared.rollback()
  membership.rollback()
  positioned.rollback()
  fresh.exactRefs(refs)
  assert.deepEqual(Ai.snapshotWorld(fresh.services), old)
})

test('unchanged membership preserves task/brain identities and clocks, while WA cancels only its changed follower', () => {
  const f = fixture()
  f.change([join(), join(SECOND)])
  tick(f, 0)
  const saved = Ai.snapshotWorld(f.services),
    refs = f.snapshotRefs(),
    second = brain(f, SECOND)
  assert.ok(second.movement)
  const noop = Ai.prepareWorldFollowers(f.services, f.party.snapshot(), 40)
  f.placement(noop).apply()
  noop.apply()
  f.exactRefs(refs)
  assert.deepEqual(Ai.snapshotWorld(f.services), saved)
  const changed = f.change([wait()], [], undefined, 40)
  assert.equal(brain(f, FIRST).movement, null)
  assert.equal(brain(f, FIRST).order.kind, 'wait')
  assert.deepEqual(brain(f, SECOND), second)
  const untouched = refs.find(row => row.id === 'home')!.agentsRows.find(row => row.id === SECOND)!
  assert.strictEqual((f.services.get('home') as any).agents.get(SECOND).brain, untouched.brain)
  changed.prepared.rollback()
  changed.positioned.rollback()
  changed.membership.rollback()
  f.exactRefs(refs)
})

test('saved movement and pending doors retain strict kernel validation and expose complete collision metadata', () => {
  const f = fixture(true)
  f.change([join(), join(SECOND)])
  tick(f, 0)
  const world = Ai.snapshotWorld(f.services),
    state = world.maps.find(row => row.mapId === 'home')!.state
  assert.ok(state.brains.find(row => row.id === HOME_PATROL)!.pendingDoor)
  assert.ok(state.brains.find(row => row.id === SECOND)!.movement)
  const prepared = Ai.prepareWorldRestore(f.services, world, 0, f.party.snapshot()),
    metadata = prepared.byMap.get('home')!
  assert.equal(metadata.positions.size, 3)
  assert.ok(
    metadata.pendingDoors.some(row => row.actorId === HOME_PATROL && row.id === 'Owned/door' && row.location[0] === 13),
  )
  assert.ok(metadata.segments.some(row => row.id === SECOND))
  assert.deepEqual(
    metadata.reservations,
    metadata.segments.map(row => row.to),
  )
  const positioned = f.placement(prepared)
  positioned.apply()
  prepared.apply()
  assert.deepEqual(Ai.snapshotWorld(f.services), world)
  assert.deepEqual(f.hooks, [])
  const reservation = brain(f, SECOND).movement!.to
  const reserving = f.services.get('home') as AuthorityAi & {
    isReserved(point: Position, exceptId?: string, exceptIds?: ReadonlySet<string>): boolean
  }
  assert.equal(reserving.isReserved(reservation), true)
  assert.equal(reserving.isReserved(reservation, undefined, new Set([SECOND])), false)
  for (const kind of ['movement-distance', 'movement-expired', 'door-task', 'orphan-task', 'unknown-intent'] as const) {
    const altered = structuredClone(world),
      home = altered.maps.find(row => row.mapId === 'home')!.state
    const moving = home.brains.find(row => row.id === SECOND)!,
      pending = home.brains.find(row => row.id === HOME_PATROL)!
    if (kind === 'movement-distance') moving.movement!.to[0] += 2
    if (kind === 'movement-expired') moving.movement!.startedAtMs = -80
    if (kind === 'door-task') pending.pendingDoor!.targetKey = 'bad'
    if (kind === 'orphan-task') pending.selection = null
    if (kind === 'unknown-intent') (pending.selection as any).intentId = 'unknown'
    assert.throws(
      () => Ai.prepareWorldRestore(f.services, altered, 0, f.party.snapshot()),
      /checkpoint|task|selection|intent|Saved/,
      kind,
    )
  }
})

test('pending-door restoration validates the destination candidate map while its exact fresh-host NPC remains on the source map', () => {
  const f = fixture(),
    actor = f.npc,
    source = actor.map,
    originalPoint = [actor.base.location.x, actor.base.location.y]
  actor.npc!.aiData = 31
  const door = {
    id: 'guid-destination-door',
    sourcePath: 'Owned/temple-door',
    map: f.temple.map,
    base: { type: 'Portal', prototype: 2, location: { x: 65, y: 4 }, flags: flags() },
  } as unknown as AuthorityEntity
  f.entities.set(door.id, door)
  const state = { id: door.sourcePath, entity: door },
    target = { id: door.sourcePath, location: [65, 4] as Position }
  const doors = {
    states: new Map([[state.id, state]]),
    present: (value: unknown) => value === state && f.entities.get(door.id) === door,
    policy: () => ({ locked: false }),
  }
  const navigation = new DoorActions(
    f.temple.map,
    doors as any,
    {} as any,
    new Map([[31, true]]),
    () => {},
  ) as AiDoorActions & {
    canRestorePending(
      actor: AuthorityEntity,
      target: { id: string; location: Position },
      candidateMap?: AuthorityMap,
    ): boolean
  }
  assert.equal(navigation.canRestorePending(actor, target), false)
  assert.equal(navigation.canRestorePending(actor, target, f.temple.map), true)
  assert.equal(navigation.canRestorePending(actor, target, f.home.map), false)
  assert.equal(navigation.canRestorePending(actor, target, fixture().temple.map), false)
  assert.equal(navigation.canRestorePending({ ...actor }, target, f.temple.map), false)
  assert.equal(navigation.canRestorePending(actor, { ...target, location: [66, 4] }, f.temple.map), false)
  actor.scriptOff = true // Candidate Off admission is validated by the host.
  assert.equal(navigation.canRestorePending(actor, target, f.temple.map), true)
  const previousMap = door.map
  door.map = f.home.map
  assert.equal(navigation.canRestorePending(actor, target, f.temple.map), false)
  door.map = previousMap
  assert.strictEqual(actor.map, source)
  assert.deepEqual([actor.base.location.x, actor.base.location.y], originalPoint)
  assert.deepEqual(f.hooks, [])
})

test('malformed, duplicate, omitted, unknown and authored-migrated world partitions reject without any live changes', () => {
  for (const kind of [
    'old-version',
    'extra-envelope',
    'missing-map',
    'duplicate-map',
    'unknown-map',
    'unknown-brain',
    'duplicate-brain',
    'omitted-brain',
    'authored-move',
    'missing-binding',
    'extra-binding',
    'wrong-local-version',
    'wrong-clock',
    'bad-order',
    'extra-brain-field',
  ] as const) {
    const f = fixture(),
      before = Ai.snapshotWorld(f.services),
      refs = f.snapshotRefs(),
      value = structuredClone(before)
    const home = value.maps.find(row => row.mapId === 'home')!.state,
      temple = value.maps.find(row => row.mapId === 'temple')!.state
    if (kind === 'old-version') (value as any).version = 1
    if (kind === 'extra-envelope') (value as any).extra = true
    if (kind === 'missing-map') value.maps.pop()
    if (kind === 'duplicate-map') value.maps[1] = structuredClone(value.maps[0]!)
    if (kind === 'unknown-map') value.maps[1]!.mapId = 'unknown'
    if (kind === 'unknown-brain') home.brains[0]!.id = 'Unknown/object'
    if (kind === 'duplicate-brain') temple.brains.push(structuredClone(home.brains[0]!))
    if (kind === 'omitted-brain') home.brains.shift()
    if (kind === 'authored-move') {
      const index = home.brains.findIndex(row => row.id === HOME_PATROL)
      temple.brains.push(home.brains.splice(index, 1)[0]!)
    }
    if (kind === 'missing-binding') (home.dynamicFollowers as unknown[]).pop()
    if (kind === 'extra-binding')
      (home.dynamicFollowers as unknown[]).push({ objectId: THIRD, leaderId: null, state: 'unaffiliated' })
    if (kind === 'wrong-local-version') home.version = 4
    if (kind === 'wrong-clock') home.clockMs = 1
    if (kind === 'bad-order') home.brains.find(row => row.id === FIRST)!.order = { kind: 'follow', leaderId: '0' }
    if (kind === 'extra-brain-field') (home.brains[0] as any).extra = 1
    assert.throws(() => Ai.prepareWorldRestore(f.services, value, 0, f.party.snapshot()), /world|checkpoint/, kind)
    f.exactRefs(refs)
    assert.deepEqual(Ai.snapshotWorld(f.services), before, kind)
  }
})

test('candidate membership must match saved bindings and reciprocal party lists; inactive relocations are rejected', () => {
  const f = fixture()
  f.change([join()])
  const saved = Ai.snapshotWorld(f.services),
    party = f.party.snapshot(),
    before = structuredClone(saved)
  for (const kind of ['state', 'leader', 'reciprocal', 'duplicate-member', 'missing-member'] as const) {
    const altered = structuredClone(party) as Mutable<PartySnapshot>,
      member = altered.members.find(row => row.id === FIRST)!
    if (kind === 'state') member.state = 'waiting'
    if (kind === 'leader') member.leaderId = 'unknown'
    if (kind === 'reciprocal') altered.leaders[0]!.followers.length = 0
    if (kind === 'duplicate-member') altered.members.push(structuredClone(member))
    if (kind === 'missing-member') altered.members.splice(altered.members.indexOf(member), 1)
    assert.throws(() => Ai.prepareWorldRestore(f.services, saved, 0, altered), /dynamic|party|membership/, kind)
  }
  assert.throws(
    () => Ai.prepareWorldFollowers(f.services, party, 0, [{ id: SECOND, mapId: 'temple', location: [65, 3] }]),
    /following/,
  )
  const waiting = f.party.prepareBatch([wait()])
  assert.ok('candidate' in waiting)
  assert.throws(
    () =>
      Ai.prepareWorldFollowers(f.services, waiting.candidate, 0, [{ id: FIRST, mapId: 'temple', location: [65, 3] }]),
    /following/,
  )
  assert.deepEqual(Ai.snapshotWorld(f.services), before)
})

test('world restore copies editable input documents and late failure rolls every service back to exact original references', () => {
  const source = fixture()
  source.change([join()], [{ id: FIRST, mapId: 'temple', location: [65, 3] }])
  const value = Ai.snapshotWorld(source.services),
    party = source.party.snapshot(),
    f = fixture(),
    refs = f.snapshotRefs(),
    before = Ai.snapshotWorld(f.services)
  const prepared = Ai.prepareWorldRestore(f.services, value, 0, party),
    positioned = f.placement(prepared)
  value.maps.length = 0
  ;(party.members as unknown as unknown[]).length = 0
  positioned.apply()
  assert.throws(() => {
    try {
      prepared.apply()
      throw new Error('Owned later participant failed')
    } catch (error) {
      prepared.rollback()
      positioned.rollback()
      throw error
    }
  }, /later participant/)
  f.exactRefs(refs)
  assert.deepEqual(Ai.snapshotWorld(f.services), before)
  assert.throws(() => prepared.apply(), /stale|replayed/)
})

test('all services are preflighted before any write when the final service becomes stale, locked or disposed', () => {
  for (const kind of [
    'clock',
    'registry',
    'descriptor',
    'disposed',
    'component',
    'prototype',
    'global-instance',
    'unplaced-last',
    'target-sector',
  ] as const) {
    const f = fixture(),
      member = f.party.prepareBatch([join(), join(SECOND)])
    assert.ok('candidate' in member)
    const prepared = Ai.prepareWorldFollowers(f.services, member.candidate, 40, [
      { id: FIRST, mapId: 'temple', location: [65, 3] },
      { id: SECOND, mapId: 'temple', location: [65, 4] },
    ])
    const positioned = f.placement(prepared)
    positioned.apply()
    const final = f.services.get('temple')!
    if (kind === 'clock') final.tick(1, () => false, null)
    if (kind === 'registry') (final as any).agents = new Map((final as any).agents)
    if (kind === 'descriptor')
      Object.defineProperty(final, 'agents', { value: (final as any).agents, writable: false, configurable: true })
    if (kind === 'disposed') final.dispose()
    if (kind === 'component') f.other.npc = { ...f.other.npc }
    if (kind === 'prototype') f.other.base.prototype++
    if (kind === 'global-instance') f.entities.set(f.other.id, { ...f.other })
    if (kind === 'unplaced-last') f.other.base.location.y++
    if (kind === 'target-sector') f.temple.sector({ x: 65, y: 4 })!.entities.delete(f.other.id)
    const snapshots = [...f.services.values()].map(service => service.snapshot()),
      registries = [...f.services.values()].map(service => (service as any).agents)
    assert.throws(() => prepared.apply(), /stale|unplaced|writable/, kind)
    assert.deepEqual(
      [...f.services.values()].map(service => service.snapshot()),
      snapshots,
      kind,
    )
    assert.deepEqual(
      [...f.services.values()].map(service => (service as any).agents),
      registries,
      kind,
    )
  }
})

test('superseded rollback checks every service and exact instance before restoring any earlier map', () => {
  for (const kind of ['clock', 'locked-last', 'component', 'brain', 'partition'] as const) {
    const f = fixture(),
      changed = f.change([join()], [{ id: FIRST, mapId: 'temple', location: [65, 3] }]),
      target = f.services.get('temple')!
    if (kind === 'clock') target.tick(1, () => false, null)
    if (kind === 'locked-last')
      Object.defineProperty(target, 'agents', { value: (target as any).agents, writable: false, configurable: true })
    if (kind === 'component') f.npc.npc = { ...f.npc.npc }
    if (kind === 'brain') (target as any).agents.get(FIRST).brain.nextThinkMs++
    if (kind === 'partition') (target as any).agents.delete(FIRST)
    const snapshots = [...f.services.values()].map(service => service.snapshot()),
      registries = [...f.services.values()].map(service => (service as any).agents)
    assert.throws(() => changed.prepared.rollback(), /stale|superseded|writable/, kind)
    assert.deepEqual(
      [...f.services.values()].map(service => service.snapshot()),
      snapshots,
      kind,
    )
    registries.forEach((registry, index) =>
      assert.strictEqual([...f.services.values()][index] && ([...f.services.values()][index] as any).agents, registry),
    )
  }
})

test('incomplete services, wrong catalogs, duplicate live ownership and orphaned bindings cannot emit a world snapshot or public roster', () => {
  for (const kind of [
    'missing-map',
    'wrong-map-key',
    'catalog',
    'duplicate-owner',
    'orphan-binding',
    'wrong-world',
  ] as const) {
    const f = fixture()
    if (kind === 'missing-map') f.services.delete('camp')
    if (kind === 'wrong-map-key') {
      const service = f.services.get('camp')!
      f.services.delete('camp')
      f.services.set('wrong', service)
    }
    if (kind === 'catalog') (f.services.get('camp') as any).dynamicCatalog.delete(FIRST)
    if (kind === 'duplicate-owner')
      (f.services.get('temple') as any).agents.set(FIRST, (f.services.get('home') as any).agents.get(FIRST))
    if (kind === 'orphan-binding')
      (f.services.get('camp') as any).dynamicBindings.set(FIRST, {
        objectId: FIRST,
        leaderId: null,
        state: 'unaffiliated',
      })
    if (kind === 'wrong-world') f.services.set('camp', fixture().services.get('camp')!)
    assert.throws(() => Ai.snapshotWorld(f.services), /world/, kind)
    assert.throws(() => Ai.managedNpcPlacements(f.services), /world/, kind)
  }
})
