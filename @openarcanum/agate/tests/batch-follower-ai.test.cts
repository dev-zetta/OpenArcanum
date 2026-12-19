// SPDX-License-Identifier: GPL-3.0-or-later
import type AuthorityAi from '../dist-types/server/authority/AuthorityAi'
import type PartyMembership from '../dist-types/server/authority/PartyMembership'
import type { DynamicFollowerDefinition } from '../dist-types/server/authority/AuthorityAi'
import type { PartyOperation, PartySnapshot } from '../dist-types/server/authority/PartyMembership'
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
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
interface TransferRequest {
  readonly source: AuthorityAi
  readonly target: AuthorityAi
  readonly objectId: string
  readonly destination: Readonly<Position>
}
interface TransferBatch {
  readonly transfers: readonly {
    readonly objectId: string
    readonly entityId: string
    readonly sourceHome: Readonly<Position>
    readonly sourceLocation: Readonly<Position>
    readonly destination: Readonly<Position>
  }[]
  apply(): void
  rollback(): void
}
let Ai: typeof AuthorityAi & {
    prepareFollowerTransfers(rows: readonly TransferRequest[], party: PartySnapshot, clockMs: number): TransferBatch
  },
  Membership: typeof PartyMembership
let bindWorld: typeof import('../dist-types/server/authority/AuthorityWorldScope')['bindAuthorityWorld']
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export {default as Ai} from './server/authority/AuthorityAi'; export {default as Membership} from './server/authority/PartyMembership'; export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'dynamic-followers.ts',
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
  bindWorld = compiled.exports.bindAuthorityWorld
})
const NPC = 'Original/npc-a',
  OTHER = 'Original/npc-b'
function flags() {
  const values = new Set<string>()
  return {
    has: (id: string) => values.has(id),
    hasAny: (ids: string[]) => ids.some(id => values.has(id)),
    add: (id: string) => values.add(id),
    remove: (id: string) => values.delete(id),
    [Symbol.iterator]: () => values.values(),
  }
}
function fixture(twoMaps = false, navigation?: AiDoorNavigation) {
  const entities = new Map<string, AuthorityEntity>(),
    leaders = new Map<string, AuthorityEntity>()
  const entityManager = { entities }
  function makeMap(id: string) {
    const tiles = new Map<string, AuthorityTile>()
    const getTile = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= 64 || y >= 64) return undefined
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'Ground' })
      return tiles.get(key)!
    }
    const map = {
      id,
      width: 1,
      height: 1,
      entityManager,
      getTile,
      isTileBlocked(x: number, y: number) {
        if (!getTile(x, y)?.type || getTile(x, y)!.blocked) return true
        return [...entities.values()].some(
          entity =>
            entity.map === map &&
            entity.base.location.x === x &&
            entity.base.location.y === y &&
            !entity.base.flags.hasAny(['Inventory', 'Destroyed', 'NoBlock']) &&
            !(entity.scriptOff ?? entity.base.flags.has('Off')),
        )
      },
      pathFind: {
        findPath(from: any, to: any) {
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
    } as unknown as AuthorityMap
    return map
  }
  const map = makeMap('home'),
    destination = twoMaps ? makeMap('away') : null
  if (destination)
    bindWorld(
      new Map([
        ['home', map],
        ['away', destination],
      ]),
      map,
    )
  function add(id: string, sourcePath: string, type: 'Npc' | 'Pc', point: Position) {
    const entity = {
      id,
      sourcePath,
      map,
      base: { type, prototype: 1, location: { x: point[0], y: point[1] }, flags: flags() },
      ...(type === 'Npc' ? { npc: {} } : {}),
    } as unknown as AuthorityEntity
    entities.set(id, entity)
    const tile = map.getTile(...point)!
    if (!tile[type]) tile[type] = {}
    ;(tile[type] as Record<string, AuthorityEntity>)[id] = entity
    return entity
  }
  const pc = add('0', '16086.json', 'Pc', [10, 1]),
    pc2 = add('1', 'pc-2.json', 'Pc', [10, 10])
  leaders.set('0', pc)
  leaders.set('1', pc2)
  const npc = add('original-guid-a', NPC, 'Npc', [1, 1]),
    other = add('original-guid-b', OTHER, 'Npc', [1, 10])
  const definitions: DynamicFollowerDefinition[] = [npc, other].map(entity => ({
    objectId: entity.sourcePath,
    policy: 'engine-hybrid-follow-v1',
    home: [entity.base.location.x, entity.base.location.y],
    label: `Owned ${entity.id}`,
    followDistance: 2,
    commandRange: 32,
    stepGameMs: 80,
    thinkGameMs: 80,
    switchMargin: 0.1,
    minCommitGameMs: 80,
  }))
  const party = new Membership([
    { id: '0', type: 'Pc' },
    { id: '1', type: 'Pc' },
    { id: NPC, type: 'Npc' },
    { id: OTHER, type: 'Npc' },
  ])
  const create = (geometry = map) =>
    new Ai(geometry, null, leaders, undefined, navigation, new Map(), undefined, definitions)
  return { map, destination, entities, leaders, pc, pc2, npc, other, definitions, party, create }
}
const brain = (ai: AuthorityAi, id = NPC) => ai.snapshot().brains.find(row => row.id === id)!
const occupants = (tile: AuthorityTile) => tile.Npc as Record<string, AuthorityEntity>
function partyChange(f: ReturnType<typeof fixture>, ai: AuthorityAi, operations: readonly PartyOperation[]) {
  const membership = f.party.prepareBatch(operations)
  assert.ok('candidate' in membership)
  const prepared = ai.prepareFollowers(membership.candidate)
  membership.apply()
  prepared.apply()
  return { membership, prepared }
}
const join = (npcId = NPC, leaderId = '0'): PartyOperation => ({ kind: 'join', npcId, leaderId, mode: 'force' })
const wait = (npcId = NPC): PartyOperation => ({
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
const detach = (npcId = NPC): PartyOperation => ({ kind: 'dismiss', npcId, force: true })
function advance(ai: AuthorityAi, through: number, from = 0) {
  for (let now = from; now <= through; now += 80) ai.tick(now, () => true, null)
}

interface TestSector {
  entities: Map<string, AuthorityEntity>
}
type SectorMap = AuthorityMap & { getSectorFromLocation?(location: { x: number; y: number }): TestSector | undefined }
function addSectorRegistries(f: ReturnType<typeof fixture>) {
  const source = { entities: new Map([...f.entities].filter(([, entity]) => entity.map === f.map)) }
  const target = { entities: new Map<string, AuthorityEntity>() }
  ;(f.map as SectorMap).getSectorFromLocation = () => source
  ;(f.destination! as SectorMap).getSectorFromLocation = () => target
  return { source, target }
}
/** Owned placement stand-in only; the production world planner is a separate
 * participant. Stage all buckets together to permit same-map swaps. */
function placement(rows: readonly TransferRequest[]) {
  const entities = rows.map(row => ({
    npc: [...(row.source as unknown as { map: AuthorityMap }).map.entityManager.entities.values()].find(
      entity => entity.sourcePath === row.objectId,
    )!,
    row,
  }))
  const buckets = new Map<AuthorityTile, { before: AuthorityTile['Npc']; after: Record<string, AuthorityEntity> }>()
  const sectors = new Map<TestSector, { before: Map<string, AuthorityEntity>; after: Map<string, AuthorityEntity> }>()
  const poses = entities.map(({ npc }) => ({
    entity: npc,
    map: npc.map,
    x: npc.base.location.x,
    y: npc.base.location.y,
  }))
  function bucket(tile: AuthorityTile) {
    if (!buckets.has(tile))
      buckets.set(tile, { before: tile.Npc, after: { ...(tile.Npc as Record<string, AuthorityEntity>) } })
    return buckets.get(tile)!.after
  }
  function registry(sector: TestSector) {
    if (!sectors.has(sector)) sectors.set(sector, { before: sector.entities, after: new Map(sector.entities) })
    return sectors.get(sector)!.after
  }
  for (const { npc, row } of entities) {
    const targetMap = (row.target as unknown as { map: AuthorityMap }).map
    delete bucket(npc.map.getTile(npc.base.location.x, npc.base.location.y)!)[npc.id]
    const oldSector = (npc.map as SectorMap).getSectorFromLocation?.(npc.base.location)
    if (oldSector) registry(oldSector).delete(npc.id)
    const nextSector = (targetMap as SectorMap).getSectorFromLocation?.({
      x: row.destination[0],
      y: row.destination[1],
    })
    if (nextSector) registry(nextSector).set(npc.id, npc)
  }
  for (const { npc, row } of entities) {
    const targetMap = (row.target as unknown as { map: AuthorityMap }).map
    bucket(targetMap.getTile(...row.destination)!)[npc.id] = npc
  }
  return {
    apply() {
      for (const [tile, value] of buckets) tile.Npc = value.after
      for (const [sector, value] of sectors) sector.entities = value.after
      for (const { npc, row } of entities) {
        npc.map = (row.target as unknown as { map: AuthorityMap }).map
        npc.base.location.x = row.destination[0]
        npc.base.location.y = row.destination[1]
      }
    },
    rollback() {
      for (const [tile, value] of buckets) {
        if (value.before === undefined) delete tile.Npc
        else tile.Npc = value.before
      }
      for (const [sector, value] of sectors) sector.entities = value.before
      for (const pose of poses) {
        pose.entity.map = pose.map
        pose.entity.base.location.x = pose.x
        pose.entity.base.location.y = pose.y
      }
    },
  }
}
function joinedBatch() {
  const f = fixture(true),
    sectors = addSectorRegistries(f),
    source = f.create(),
    target = f.create(f.destination!)
  partyChange(f, source, [join(), join(OTHER)])
  source.tick(0, () => true, null)
  const rows: TransferRequest[] = [
    { source, target, objectId: NPC, destination: [5, 5] },
    { source, target, objectId: OTHER, destination: [6, 5] },
  ]
  return { ...f, sectors, source, target, rows }
}

test('one batch transfers two followers sharing source/target and rolls back exact registries, tasks and clocks', () => {
  const f = joinedBatch(),
    before = f.source.snapshot(),
    empty = f.target.snapshot(),
    diagnostics = f.source.diagnostics()
  const sourceRegistry = (f.source as any).agents,
    targetRegistry = (f.target as any).agents
  const batch = Ai.prepareFollowerTransfers(f.rows, f.party.snapshot(), 40),
    placed = placement(f.rows)
  assert.deepEqual(f.source.snapshot(), before)
  assert.deepEqual(f.target.snapshot(), empty)
  assert.throws(() => batch.apply(), /unplaced/)
  placed.apply()
  batch.apply()
  assert.equal(f.source.snapshot().brains.length, 0)
  assert.equal(f.target.snapshot().brains.length, 2)
  assert.equal(f.source.snapshot().clockMs, before.clockMs)
  assert.equal(f.target.snapshot().clockMs, empty.clockMs)
  for (const row of f.rows) {
    const moved = brain(f.target, row.objectId)
    assert.deepEqual(moved.location, row.destination)
    assert.equal(moved.movement, null)
    assert.equal(moved.nextThinkMs, 40)
  }
  assert.deepEqual(
    batch.transfers.map(row => row.entityId),
    ['original-guid-a', 'original-guid-b'],
  )
  assert.strictEqual(f.entities.get(f.npc.id), f.npc)
  assert.strictEqual(f.sectors.target.entities.get(f.npc.id), f.npc)
  batch.rollback()
  placed.rollback()
  assert.deepEqual(f.source.snapshot(), before)
  assert.deepEqual(f.target.snapshot(), empty)
  assert.deepEqual(f.source.diagnostics(), diagnostics)
  assert.strictEqual((f.source as any).agents, sourceRegistry)
  assert.strictEqual((f.target as any).agents, targetRegistry)
  assert.throws(() => batch.apply(), /stale/)
})

test('same-map relocation swaps two followers after staged placement and releases old tasks without changing clocks', () => {
  const f = joinedBatch(),
    before = f.source.snapshot(),
    rows: TransferRequest[] = [
      { source: f.source, target: f.source, objectId: NPC, destination: [1, 10] },
      { source: f.source, target: f.source, objectId: OTHER, destination: [1, 1] },
    ]
  const batch = Ai.prepareFollowerTransfers(rows, f.party.snapshot(), 40),
    placed = placement(rows)
  assert.throws(() => batch.apply(), /unplaced/)
  placed.apply()
  batch.apply()
  assert.deepEqual(brain(f.source).location, [1, 10])
  assert.deepEqual(brain(f.source, OTHER).location, [1, 1])
  assert.equal(f.source.snapshot().clockMs, before.clockMs)
  assert.equal(f.source.isReserved(before.brains[0]!.movement!.to), false)
  assert.deepEqual(
    batch.transfers.map(row => row.sourceHome),
    [
      [1, 1],
      [1, 10],
    ],
  )
  assert.equal(f.sectors.source.entities.size, 4)
  assert.equal(f.sectors.target.entities.size, 0)
  batch.rollback()
  placed.rollback()
  assert.deepEqual(f.source.snapshot(), before)
})

test('a bad last placement leaves every service unchanged and can be corrected before applying the batch', () => {
  const f = joinedBatch(),
    before = f.source.snapshot(),
    empty = f.target.snapshot()
  const batch = Ai.prepareFollowerTransfers(f.rows, f.party.snapshot(), 40),
    placed = placement(f.rows.slice(0, 1))
  placed.apply()
  assert.throws(() => batch.apply(), /unplaced/)
  assert.deepEqual(f.source.snapshot(), before)
  assert.deepEqual(f.target.snapshot(), empty)
  placed.rollback()
  const all = placement(f.rows)
  all.apply()
  batch.apply()
  assert.equal(f.target.snapshot().brains.length, 2)
})

test('immutable request copies and normalized definition keys do not depend on property insertion order', () => {
  const f = fixture(true),
    source = f.create()
  partyChange(f, source, [join(), join(OTHER)])
  const reordered = f.definitions.map(row =>
    Object.fromEntries(Object.entries(row).reverse()),
  ) as unknown as DynamicFollowerDefinition[]
  const target = new Ai(f.destination!, null, f.leaders, undefined, undefined, new Map(), undefined, reordered)
  const point: Position = [5, 5],
    rows: TransferRequest[] = [{ source, target, objectId: NPC, destination: point }],
    party = f.party.snapshot()
  const batch = Ai.prepareFollowerTransfers(rows, party, 40)
  point[0] = 55
  rows.length = 0
  ;(party as unknown as { members: unknown[] }).members.length = 0
  assert.deepEqual(batch.transfers[0]!.destination, [5, 5])
  assert.equal(Object.isFrozen(batch.transfers), true)
  assert.equal(Object.isFrozen(batch.transfers[0]!.sourceHome), true)
  const placed = placement([{ source, target, objectId: NPC, destination: [5, 5] }])
  placed.apply()
  batch.apply()
  assert.deepEqual(brain(target).location, [5, 5])
})

test('batch rejects duplicate identities/destinations, invalid membership, wrong worlds, unavailable geometry and foreign reservations before mutation', () => {
  for (const corruption of [
    'duplicate-id',
    'duplicate-position',
    'waiting',
    'world',
    'blocked',
    'reservation',
  ] as const) {
    const f = joinedBatch(),
      rows = f.rows.map(row => ({ ...row, destination: [...row.destination] as Position }))
    if (corruption === 'duplicate-id') rows[1]!.objectId = NPC
    if (corruption === 'duplicate-position') rows[1]!.destination = [5, 5]
    if (corruption === 'waiting') partyChange(f, f.source, [wait()])
    if (corruption === 'world') rows[1]!.target = fixture(true).create()
    if (corruption === 'blocked') f.destination!.getTile(5, 5)!.blocked = true
    if (corruption === 'reservation')
      (f.target as any).agents.set('foreign', {
        entity: { sourcePath: 'foreign' },
        brain: { movement: { to: [5, 5] } },
      })
    const before = JSON.stringify(f.source.snapshot()),
      targetAgents = (f.target as any).agents
    assert.throws(() => Ai.prepareFollowerTransfers(rows, f.party.snapshot(), 40), /follower|dynamic/)
    assert.equal(JSON.stringify(f.source.snapshot()), before)
    assert.strictEqual((f.target as any).agents, targetAgents)
    assert.deepEqual(f.npc.base.location, { x: 1, y: 1 })
  }
})

test('apply rejects changed GUID/components/prototype, old source ghosts, corrupt sectors and changed geometry before touching any service', () => {
  for (const corruption of [
    'guid',
    'base',
    'npc',
    'critter',
    'prototype',
    'profile',
    'global',
    'source-ghost',
    'source-sector',
    'target-sector',
    'geometry',
  ] as const) {
    const f = joinedBatch(),
      before = f.source.snapshot(),
      empty = f.target.snapshot()
    const batch = Ai.prepareFollowerTransfers(f.rows, f.party.snapshot(), 40),
      placed = placement(f.rows)
    placed.apply()
    if (corruption === 'guid') f.npc.id = 'changed-guid'
    if (corruption === 'base') f.npc.base = { ...f.npc.base }
    if (corruption === 'npc') f.npc.npc = { ...f.npc.npc }
    if (corruption === 'critter') f.npc.critter = {} as any
    if (corruption === 'prototype') f.npc.base.prototype++
    if (corruption === 'profile') f.npc.npc!.aiProfile = 'test:foreign'
    if (corruption === 'global') f.entities.set(f.npc.id, { ...f.npc })
    if (corruption === 'source-ghost') occupants(f.map.getTile(1, 1)!)[f.npc.id] = f.npc
    if (corruption === 'source-sector') f.sectors.source.entities.set(f.npc.id, f.npc)
    if (corruption === 'target-sector') f.sectors.target.entities.delete(f.npc.id)
    if (corruption === 'geometry') f.destination!.getTile(5, 5)!.blocked = true
    assert.throws(() => batch.apply(), /unplaced|stale/, corruption)
    assert.deepEqual(f.source.snapshot(), before, corruption)
    assert.deepEqual(f.target.snapshot(), empty, corruption)
  }
})

test('stale source or target and disposal revoke the whole batch; superseded rollback never partially restores another service', () => {
  for (const changed of ['source', 'target', 'disposed'] as const) {
    const f = joinedBatch(),
      batch = Ai.prepareFollowerTransfers(f.rows, f.party.snapshot(), 40)
    if (changed === 'source') f.source.tick(1, () => true, null)
    if (changed === 'target') f.target.tick(1, () => true, null)
    if (changed === 'disposed') f.target.dispose()
    const before = f.source.snapshot(),
      target = f.target.snapshot()
    assert.throws(() => batch.apply(), /stale/)
    assert.deepEqual(f.source.snapshot(), before)
    assert.deepEqual(f.target.snapshot(), target)
  }
  const f = joinedBatch(),
    batch = Ai.prepareFollowerTransfers(f.rows, f.party.snapshot(), 40),
    placed = placement(f.rows)
  placed.apply()
  batch.apply()
  f.target.tick(1, () => false, null)
  const before = f.source.snapshot(),
    target = f.target.snapshot()
  assert.throws(() => batch.rollback(), /superseded/)
  assert.deepEqual(f.source.snapshot(), before)
  assert.deepEqual(f.target.snapshot(), target)
})

test('unrelated pending door work and service clocks survive a migration until the normal advancing tick', () => {
  const f = fixture(true)
  let opens = 0
  const navigation: AiDoorNavigation = {
    canPlan: () => true,
    findPath: (_actor, from, to) => [[...from], [2, 10], [...to]],
    doorAt: () => ({ id: 'owned-door', location: [2, 10] }),
    ensureOpen: () => {
      opens++
      f.map.getTile(2, 10)!.blocked = false
      return { opened: true }
    },
  }
  f.map.getTile(2, 10)!.blocked = true
  const source = new Ai(f.map, null, f.leaders, undefined, navigation, new Map(), undefined, f.definitions),
    target = f.create(f.destination!)
  partyChange(f, source, [join(), join(OTHER, '1')])
  source.tick(0, () => true, null)
  assert.ok(brain(source, OTHER).pendingDoor)
  const untouched = structuredClone(brain(source, OTHER))
  const rows = [{ source, target, objectId: NPC, destination: [5, 5] as Position }],
    batch = Ai.prepareFollowerTransfers(rows, f.party.snapshot(), 40)
  placement(rows).apply()
  batch.apply()
  assert.equal(source.snapshot().clockMs, 0)
  assert.equal(target.snapshot().clockMs, 0)
  assert.deepEqual(brain(source, OTHER), untouched)
  source.tick(40, () => true, null)
  assert.equal(opens, 1)
  assert.equal(source.snapshot().clockMs, 40)
})

test('nonwritable last service fails the complete preflight without mutating earlier services', () => {
  const f = joinedBatch(),
    batch = Ai.prepareFollowerTransfers(f.rows, f.party.snapshot(), 40),
    placed = placement(f.rows)
  const before = f.source.snapshot(),
    target = f.target.snapshot()
  placed.apply()
  Object.defineProperty(f.target, 'agents', { value: (f.target as any).agents, writable: false, configurable: true })
  assert.throws(() => batch.apply(), /not writable/)
  assert.deepEqual(f.source.snapshot(), before)
  assert.deepEqual(f.target.snapshot(), target)
})

test('a batch owns three map services once and keeps mixed same-map/cross-map rows independent', () => {
  const f = joinedBatch(),
    owned = fixture(),
    third = { ...owned.map, id: 'third', entityManager: f.map.entityManager } as AuthorityMap
  ;(f.map.authorityWorld!.maps as Map<string, AuthorityMap>).set('third', third)
  Object.defineProperty(third, 'authorityWorld', { value: f.map.authorityWorld })
  const thirdAi = f.create(third),
    thirdSector: TestSector = { entities: new Map() }
  ;(third as SectorMap).getSectorFromLocation = () => thirdSector
  const rows: TransferRequest[] = [{ ...f.rows[0]! }, { ...f.rows[1]!, target: thirdAi }]
  const batch = Ai.prepareFollowerTransfers(rows, f.party.snapshot(), 40),
    placed = placement(rows)
  placed.apply()
  batch.apply()
  assert.deepEqual(
    f.target.snapshot().brains.map(row => row.id),
    [NPC],
  )
  assert.deepEqual(
    thirdAi.snapshot().brains.map(row => row.id),
    [OTHER],
  )
  assert.equal(f.source.snapshot().brains.length, 0)
  batch.rollback()
  placed.rollback()
  const mixed = [{ ...f.rows[0]!, target: f.source, destination: [4, 4] as Position }, f.rows[1]!]
  const relocation = Ai.prepareFollowerTransfers(mixed, f.party.snapshot(), 40),
    mixedPlacement = placement(mixed)
  mixedPlacement.apply()
  relocation.apply()
  assert.deepEqual(
    f.source.snapshot().brains.map(row => row.id),
    [NPC],
  )
  assert.deepEqual(
    f.target.snapshot().brains.map(row => row.id),
    [OTHER],
  )
})

test('faulted follower state remains faulted through relocation while unrelated movement stays unchanged', () => {
  const f = joinedBatch(),
    candidate = f.source.snapshot(),
    saved = candidate.brains.find(row => row.id === NPC)!
  saved.selection = null
  saved.memory = { version: 1, active: {} }
  saved.movement = null
  saved.pendingDoor = null
  saved.fault = 'Owned existing fault'
  f.source.prepareRestore(candidate, candidate.clockMs, f.party.snapshot()).apply()
  const other = structuredClone(brain(f.source, OTHER)),
    rows = f.rows.slice(0, 1)
  const batch = Ai.prepareFollowerTransfers(rows, f.party.snapshot(), 40)
  placement(rows).apply()
  batch.apply()
  assert.equal(brain(f.target).fault, 'Owned existing fault')
  assert.equal(brain(f.target).movement, null)
  assert.deepEqual(brain(f.source, OTHER), other)
  assert.equal(f.source.snapshot().clockMs, candidate.clockMs)
})

test('rollback preflights the last nonwritable service before restoring any earlier registry', () => {
  const f = joinedBatch(),
    batch = Ai.prepareFollowerTransfers(f.rows, f.party.snapshot(), 40)
  placement(f.rows).apply()
  batch.apply()
  const source = f.source.snapshot(),
    target = f.target.snapshot()
  Object.defineProperty(f.target, 'agents', { value: (f.target as any).agents, writable: false, configurable: true })
  assert.throws(() => batch.rollback(), /not writable/)
  assert.deepEqual(f.source.snapshot(), source)
  assert.deepEqual(f.target.snapshot(), target)
})

test('migration reset times must remain valid against every retained service clock', () => {
  const f = joinedBatch(),
    before = f.source.snapshot(),
    target = f.target.snapshot()
  for (const time of [-1, 0.5, 600001])
    assert.throws(() => Ai.prepareFollowerTransfers(f.rows, f.party.snapshot(), time), /clock|batch/)
  assert.deepEqual(f.source.snapshot(), before)
  assert.deepEqual(f.target.snapshot(), target)
  f.source.tick(80, () => true, null)
  assert.throws(() => Ai.prepareFollowerTransfers(f.rows, f.party.snapshot(), 40), /clock/)
})

test('migration requires loaded source geometry and matching source/target sector capabilities', () => {
  for (const corruption of ['source-geometry', 'source-only-sector', 'target-only-sector'] as const) {
    const f = joinedBatch(),
      source = f.source.snapshot(),
      target = f.target.snapshot()
    const sourceRegistry = f.sectors.source.entities,
      targetRegistry = f.sectors.target.entities
    if (corruption === 'source-geometry') delete f.map.getTile(1, 1)!.type
    if (corruption === 'source-only-sector') delete (f.destination as SectorMap).getSectorFromLocation
    if (corruption === 'target-only-sector') delete (f.map as SectorMap).getSectorFromLocation
    assert.throws(
      () => Ai.prepareFollowerTransfers(f.rows, f.party.snapshot(), 40),
      /source occupancy|sector membership/,
      corruption,
    )
    assert.deepEqual(f.source.snapshot(), source)
    assert.deepEqual(f.target.snapshot(), target)
    assert.strictEqual(f.sectors.source.entities, sourceRegistry)
    assert.strictEqual(f.sectors.target.entities, targetRegistry)
    assert.deepEqual(f.npc.base.location, { x: 1, y: 1 })
  }
})

type ExternalRestoreAi = AuthorityAi & {
  prepareRestore(
    value: unknown,
    clockMs: number,
    candidateParty: PartySnapshot | undefined,
    mode: 'local' | 'external',
  ): ReturnType<AuthorityAi['prepareRestore']>
}
function externalCandidate(f: ReturnType<typeof joinedBatch>) {
  const candidate = f.source.snapshot(),
    rows: TransferRequest[] = []
  candidate.brains.forEach((row, index) => {
    row.location = [3 + index, 3]
    row.selection = null
    row.memory = { version: 1, active: {} }
    row.movement = null
    row.pendingDoor = null
    row.followSearchOffset = 0
    rows.push({ source: f.source, target: f.source, objectId: row.id, destination: [...row.location] as Position })
  })
  return { candidate, rows }
}
test('external AI restore waits for all exact placements and owns no tile/sector/pose writes or rollback', () => {
  const f = joinedBatch(),
    before = f.source.snapshot(),
    { candidate, rows } = externalCandidate(f)
  const prepared = (f.source as ExternalRestoreAi).prepareRestore(
    candidate,
    candidate.clockMs,
    f.party.snapshot(),
    'external',
  )
  assert.deepEqual(f.source.snapshot(), before)
  assert.throws(() => prepared.apply(), /unplaced external/)
  const first = placement(rows.slice(0, 1))
  first.apply()
  assert.throws(() => prepared.apply(), /unplaced external/)
  assert.deepEqual(f.source.snapshot(), before)
  first.rollback()
  const all = placement(rows)
  all.apply()
  const sectorRegistry = f.sectors.source.entities,
    bucket = f.map.getTile(3, 3)!.Npc
  prepared.apply()
  assert.deepEqual(f.source.snapshot(), candidate)
  assert.strictEqual(f.sectors.source.entities, sectorRegistry)
  assert.strictEqual(f.map.getTile(3, 3)!.Npc, bucket)
  prepared.rollback()
  assert.deepEqual(f.source.snapshot(), before)
  assert.deepEqual([f.npc.base.location.x, f.npc.base.location.y], [3, 3])
  assert.strictEqual(f.sectors.source.entities, sectorRegistry)
  all.rollback()
  assert.deepEqual(f.npc.base.location, { x: 1, y: 1 })
})

test('external restore rejects missing/replaced occupancy or sector membership and global/instance substitution before brain writes', () => {
  for (const corruption of [
    'missing-tile',
    'replaced-tile',
    'missing-sector',
    'replaced-sector',
    'unloaded-sector',
    'global',
    'component',
  ] as const) {
    const f = joinedBatch(),
      before = f.source.snapshot(),
      { candidate, rows } = externalCandidate(f)
    const prepared = (f.source as ExternalRestoreAi).prepareRestore(
      candidate,
      candidate.clockMs,
      f.party.snapshot(),
      'external',
    )
    placement(rows).apply()
    if (corruption === 'missing-tile') delete occupants(f.map.getTile(3, 3)!)[f.npc.id]
    if (corruption === 'replaced-tile') occupants(f.map.getTile(3, 3)!)[f.npc.id] = { ...f.npc }
    if (corruption === 'missing-sector') f.sectors.source.entities.delete(f.npc.id)
    if (corruption === 'replaced-sector') f.sectors.source.entities.set(f.npc.id, { ...f.npc })
    if (corruption === 'unloaded-sector') (f.map as SectorMap).getSectorFromLocation = () => undefined
    if (corruption === 'global') f.entities.delete(f.npc.id)
    if (corruption === 'component') f.npc.npc = {}
    assert.throws(() => prepared.apply(), /external AI restore/)
    assert.deepEqual(f.source.snapshot(), before, corruption)
  }
})
