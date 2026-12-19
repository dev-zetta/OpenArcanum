// SPDX-License-Identifier: GPL-3.0-or-later
// Owned world fixtures. These integration tests use real placement, AI, party,
// ScriptEngine and AuthorityServer travel participants; no retail game data.
import type {
  AuthorityEntity,
  AuthorityMap,
  AuthorityTile,
  Position,
} from '../dist-types/server/authority/AuthorityTypes'
import type { PartyOperation, PartySnapshot } from '../dist-types/server/authority/PartyMembership'
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let runtime
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export {createAuthorityServer as create} from './server/authority/AuthorityServer'",
        "export {default as Ai} from './server/authority/AuthorityAi'",
        "export {default as Membership} from './server/authority/PartyMembership'",
        "export {default as Travel} from './server/authority/AuthorityTravel'",
        "export {default as Sectors} from './server/authority/AuthoritySectorPlacement'",
        "export {travellingFollowers,partyArrivalPositions} from './server/authority/AuthorityPartyTravel'",
        "export {bindAuthorityWorld as bind} from './server/authority/AuthorityWorldScope'",
        "export {prepareOwnWrites as writes} from './server/authority/InventoryOwnership'",
        "export {default as Ownership} from './server/authority/InventoryOwnership'",
        "export {default as Engine} from './shared/scripting/ScriptEngine'",
        "export {flow} from './shared/scripting/ScriptApi'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'party-travel-tests.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  runtime = compiled.exports
})
const HOME = 'party-home',
  AWAY = 'party-temple',
  EXIT = 'owned:party-exit'
const FIRST = 'Owned/Sector/0/0/Npc/follower-a.json',
  WAITING = 'Owned/Sector/0/0/Npc/follower-b.json'
const SECOND = 'Owned/Sector/0/0/Npc/follower-c.json',
  UNAFFILIATED = 'Owned/Sector/0/0/Npc/follower-d.json'
const IDS = [FIRST, WAITING, SECOND, UNAFFILIATED]
const SCRIPT = 'owned:party-travel',
  BINDING = 'owned:party-door#1'
const join = (npcId: string): PartyOperation => ({ kind: 'join', npcId, leaderId: '0', mode: 'force' })
const wait = (npcId: string): PartyOperation => ({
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
const dismiss = (npcId: string): PartyOperation => ({ kind: 'dismiss', npcId, force: true })
const coordinate = (entity: AuthorityEntity) => [entity.base.location.x, entity.base.location.y]
interface Sector {
  entities: Map<string, AuthorityEntity>
}
const noOp = () => ({ apply() {}, rollback() {} })
type OwnSnapshot = readonly (readonly [PropertyKey, PropertyDescriptor])[]
const ownSnapshot = (object: object): OwnSnapshot =>
  Reflect.ownKeys(object).map(key => [key, Object.getOwnPropertyDescriptor(object, key)!] as const)
const sameIdentity = (actual: unknown, expected: unknown, label?: string) =>
  assert.equal(Object.is(actual, expected), true, label)
function sameDescriptor(actual: PropertyDescriptor | undefined, expected: PropertyDescriptor | undefined) {
  assert.equal(actual === undefined, expected === undefined, 'property presence')
  if (!actual || !expected) return
  assert.deepEqual(
    [actual.configurable, actual.enumerable, actual.writable, Object.hasOwn(actual, 'value')],
    [expected.configurable, expected.enumerable, expected.writable, Object.hasOwn(expected, 'value')],
    'descriptor attributes',
  )
  sameIdentity(actual.value, expected.value, 'property value identity')
  sameIdentity(actual.get, expected.get, 'getter identity')
  sameIdentity(actual.set, expected.set, 'setter identity')
}
function sameOwnProperties(actual: object, expected: OwnSnapshot) {
  const keys = Reflect.ownKeys(actual)
  assert.equal(keys.length, expected.length, 'property count')
  expected.forEach(([key, descriptor], index) => {
    assert.equal(keys[index] === key, true, `property order ${index}`)
    sameDescriptor(Object.getOwnPropertyDescriptor(actual, key), descriptor)
  })
}
function sameMembers(
  actual: readonly (readonly [string, unknown])[],
  expected: readonly (readonly [string, unknown])[],
) {
  assert.equal(actual.length, expected.length, 'member count')
  expected.forEach(([key, member], index) => {
    assert.equal(actual[index]?.[0] === key, true, `key order ${index}`)
    sameIdentity(actual[index]?.[1], member, `member identity ${key}`)
  })
}

function fixture(initial: readonly PartyOperation[] = [join(FIRST), join(SECOND), join(WAITING), wait(WAITING)]) {
  const entities = new Map<string, AuthorityEntity>(),
    entityManager = { entities },
    hooks: string[] = [],
    emitted: string[] = []
  const flags = (values: string[] = []) => ({
    has: (id: string) => values.includes(id),
    hasAny: (ids: string[]) => ids.some(id => values.includes(id)),
    [Symbol.iterator]: () => values.values(),
  })
  function makeMap(id: string) {
    const tiles = new Map<string, AuthorityTile>(),
      sectors = new Map<string, Sector>()
    const getTile = (x: number, y: number) => {
      if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y) || x < 0 || y < 0 || x >= 128 || y >= 128)
        return undefined
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'Ground' })
      return tiles.get(key)!
    }
    const sector = (point: { x: number; y: number }) => {
      const key = `${Math.floor(point.x / 64)},${Math.floor(point.y / 64)}`
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)!
    }
    const map = {
      id,
      width: 2,
      height: 2,
      entityManager,
      getTile,
      getSectorFromLocation: sector,
      events: {
        emit() {
          hooks.push('legacy-event')
          throw new Error('No legacy callback during party placement')
        },
      },
      moveEntity() {
        hooks.push('legacy-move')
        throw new Error('No legacy movement during party placement')
      },
      isTileBlocked(x: number, y: number) {
        const tile = getTile(x, y)
        return (
          !tile?.type ||
          !!tile.blocked ||
          [...entities.values()].some(
            entity =>
              entity.map === map &&
              entity.base.location.x === x &&
              entity.base.location.y === y &&
              !entity.base.flags.hasAny(['Inventory', 'Destroyed', 'NoBlock']) &&
              !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
              entity.combatLife !== 'dead',
          )
        )
      },
      pathFind: {
        findPath(from: { x: number; y: number }, to: { x: number; y: number }) {
          const points = [{ ...from }]
          let x = from.x,
            y = from.y
          while (x !== to.x || y !== to.y) {
            if (x !== to.x) x += Math.sign(to.x - x)
            else y += Math.sign(to.y - y)
            points.push({ x, y })
          }
          return points
        },
      },
    } as unknown as AuthorityMap
    return { map, getTile, sector, tiles, sectors }
  }
  const home = makeMap(HOME),
    away = makeMap(AWAY),
    maps = new Map([
      [HOME, home.map],
      [AWAY, away.map],
    ])
  runtime.bind(maps, home.map)
  function add(id: string, sourcePath: string, type: 'Pc' | 'Npc', point: Position, selected = home) {
    const entity = {
      id,
      sourcePath,
      map: selected.map,
      base: { type, prototype: 1, location: { x: point[0], y: point[1] }, flags: flags() },
      ...(type === 'Npc' ? { npc: {}, critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 } } : {}),
    } as unknown as AuthorityEntity
    entities.set(id, entity)
    selected.sector(entity.base.location).entities.set(id, entity)
    const tile = selected.getTile(...point)!
    tile[type] ??= {}
    ;(tile[type] as Record<string, AuthorityEntity>)[id] = entity
    return entity
  }
  const pc = add('0', '16086.json', 'Pc', [63, 5]),
    npcs = IDS.map((id, index) => add(`owned-${index}`, id, 'Npc', [60, 1 + index * 10]))
  const byId = new Map(npcs.map(entity => [entity.sourcePath, entity]))
  const obstacle = add('owned-obstacle', 'Owned/Sector/1/0/Npc/obstacle.json', 'Npc', [70, 19], away)
  const held = {
    id: 'owned-armor',
    sourcePath: 'Owned/Sector/0/0/Armor/held.json',
    map: home.map,
    base: { type: 'Armor', prototype: 2, location: { x: 60, y: 1 }, flags: flags(['Inventory']) },
    item: { parent: FIRST, invLocation: 1006, flags: flags() },
  } as unknown as AuthorityEntity
  entities.set(held.id, held)
  Object.assign(npcs[0]!.critter!, { inventory: [{ id: held.sourcePath, slot: 0 }], inventoryIndex: 1 })
  const party = new runtime.Membership([{ id: '0', type: 'Pc' }, ...IDS.map(id => ({ id, type: 'Npc' }))])
  const definitions = npcs.map(entity => ({
    objectId: entity.sourcePath,
    policy: 'engine-hybrid-follow-v1',
    home: coordinate(entity),
    label: `Owned ${entity.id}`,
    followDistance: 1,
    commandRange: 32,
    stepGameMs: 80,
    thinkGameMs: 80,
    switchMargin: 0.1,
    minCommitGameMs: 80,
  }))
  const leaders = new Map([['0', pc]]),
    ais = new Map(
      [...maps].map(([id, map]) => [
        id,
        new runtime.Ai(map, null, leaders, undefined, undefined, new Map(), undefined, definitions),
      ]),
    )
  const server = runtime.create({ dataPath: '/unused-owned-party-world', mapId: HOME })
  Object.assign(server, {
    map: home.map,
    mapId: HOME,
    player: pc,
    ai: ais.get(HOME),
    aiDoors: { owned: HOME },
    ownership: new runtime.Ownership(home.map, pc),
    originalSocial: { party },
    doors: { states: new Map() },
    combat: {
      has() {
        return false
      },
      isConscious() {
        return false
      },
      canAct() {
        return true
      },
      isBusy() {
        return false
      },
    },
    movement: null,
    lastCommand: null,
    mapEpoch: 1,
    scriptEpoch: 1,
    scriptSequence: 0,
    scriptEffects: [],
  })
  for (const [id, map] of maps) {
    server.maps.set(id, map)
    server.ais.set(id, ais.get(id))
    server.aiDoorServices.set(id, { owned: id })
  }
  const prepared = party.prepareBatch(initial)
  assert.ok('candidate' in prepared)
  const ai = runtime.Ai.prepareWorldFollowers(ais, prepared.candidate, 0)
  prepared.apply()
  ai.apply()
  const rules = {
    format: 'openarcanum-travel',
    version: 1,
    maps: [
      { id: HOME, mapListId: 1 },
      { id: AWAY, mapListId: 2 },
    ],
    exits: [
      {
        id: EXIT,
        mapId: HOME,
        label: 'Owned temple',
        location: [63, 5],
        destinationMapId: AWAY,
        destination: [70, 20],
      },
    ],
  }
  const travel = new runtime.Travel(rules, maps, pc, {
    activeMap: () => server.map,
    canTravel: () => true,
    blocked() {
      assert.fail('Integrated travel must use the party planner')
    },
    activate: map => server.prepareActivation(map),
    preparePartyTravel: (map, point, off, draft) => server.preparePartyTravel(map, point, off, draft),
  })
  server.travel = travel
  let targetMap = AWAY
  const definition = {
    id: SCRIPT,
    name: 'Owned party teleport',
    realm: 'server',
    entryPoints: {
      0(ctx) {
        ctx.shared.variable(0).value++
        ctx.game.random(1, 100)
        ctx.ui.message('Owned party arrived')
        ctx.game.teleport(ctx.playerObject, targetMap, [70, 20])
        return runtime.flow.skipDefault()
      },
    },
  }
  const engine = new runtime.Engine({
    seed: 17,
    resolver: { contentIdentity: 'a'.repeat(64), resolve: id => (id === SCRIPT ? definition : undefined) },
    host: {
      getObject(id) {
        const entity = id === '0' ? pc : [...entities.values()].find(entity => entity.sourcePath === id)
        return entity
          ? {
              id,
              type: entity.base.type,
              prototype: entity.base.prototype,
              mapId: entity.map.id,
              location: coordinate(entity),
            }
          : null
      },
      isOff: id => [...entities.values()].find(entity => entity.sourcePath === id)?.scriptOff === true,
      prepareObjectWrites: writes =>
        runtime.writes(writes.map(write => [entities.get(write.targetId), 'scriptOff', write.off])),
      prepareTeleports: (writes, objects, draft) => travel.prepareTeleports(writes, objects, draft),
      finalizeDraft: draft => server.finalizePartyDraft(draft),
      emitPresentation: effect => emitted.push(effect.text),
    },
  })
  engine.registerAttachment(BINDING, { scriptId: SCRIPT })
  server.scripts = {
    engine,
    get clockMs() {
      return engine.clockMs
    },
    canRunAi() {
      return true
    },
    restore(prepared) {
      prepared.transaction.commit()
    },
    rollbackRestore(prepared) {
      prepared.transaction.rollback()
    },
  }
  const invoke = {
    scriptId: SCRIPT,
    attachmentId: BINDING,
    entryLine: 0,
    playerId: '0',
    triggererId: '0',
    attacheeId: FIRST,
  }
  function change(operations: readonly PartyOperation[]) {
    const membership = party.prepareBatch(operations)
    assert.ok('candidate' in membership)
    const ai = runtime.Ai.prepareWorldFollowers(ais, membership.candidate, engine.clockMs)
    membership.apply()
    ai.apply()
  }
  function script(operations: readonly PartyOperation[] = [], lateFault = false, destination = AWAY) {
    targetMap = destination
    return engine.prepareDraft((draft: ScriptTransactionDraft) => {
      if (operations.length) {
        const membership = party.prepareBatch(operations)
        assert.ok('candidate' in membership)
        draft.enlist(membership)
        for (const participant of server.preparePartyDraft(membership.candidate, draft)) draft.enlist(participant)
      }
      draft.invoke(invoke)
      if (lateFault)
        draft.enlist({
          apply() {
            throw new Error('Owned late party participant failure')
          },
          rollback() {},
        })
    })
  }
  const before = () => ({
    party: party.snapshot(),
    ai: runtime.Ai.snapshotWorld(ais),
    engine: engine.snapshot(),
    map: server.map,
    poses: [...entities.values()].map(entity => ({
      entity,
      map: entity.map,
      base: entity.base,
      location: entity.base.location,
      point: coordinate(entity),
    })),
    sectors: [home, away].flatMap(row =>
      [...row.sectors.values()].map(sector => ({ sector, entities: sector.entities, contents: [...sector.entities] })),
    ),
    buckets: [home, away].flatMap(row =>
      [...row.tiles.values()].flatMap(tile =>
        ['Pc', 'Npc'].map(type => {
          const descriptor = Object.getOwnPropertyDescriptor(tile, type)
          return {
            tile,
            type,
            descriptor,
            entries: descriptor ? Object.entries(descriptor.value as Record<string, AuthorityEntity>) : [],
          }
        }),
      ),
    ),
    epochs: [server.mapEpoch, server.scriptEpoch, server.scriptSequence],
    effects: server.scriptEffects,
    held: ownSnapshot(held),
    inventory: npcs[0]!.critter!.inventory,
  })
  function unchanged(saved: ReturnType<typeof before>) {
    sameIdentity(server.map, saved.map)
    assert.deepEqual(party.snapshot(), saved.party)
    assert.deepEqual(runtime.Ai.snapshotWorld(ais), saved.ai)
    assert.deepEqual(engine.snapshot(), saved.engine)
    for (const row of saved.poses) {
      sameIdentity(row.entity.map, row.map)
      sameIdentity(row.entity.base, row.base)
      sameIdentity(row.entity.base.location, row.location)
      assert.deepEqual(coordinate(row.entity), row.point)
    }
    for (const row of saved.sectors) {
      sameIdentity(row.sector.entities, row.entities)
      sameMembers([...row.sector.entities], row.contents)
    }
    for (const row of saved.buckets) {
      const descriptor = Object.getOwnPropertyDescriptor(row.tile, row.type)
      sameDescriptor(descriptor, row.descriptor)
      if (descriptor) sameMembers(Object.entries(descriptor.value as Record<string, AuthorityEntity>), row.entries)
    }
    assert.deepEqual([server.mapEpoch, server.scriptEpoch, server.scriptSequence], saved.epochs)
    sameIdentity(server.scriptEffects, saved.effects)
    sameOwnProperties(held, saved.held)
    sameIdentity(npcs[0]!.critter!.inventory, saved.inventory)
    assert.deepEqual(hooks, [])
  }
  return {
    server,
    home,
    away,
    maps,
    ais,
    party,
    engine,
    pc,
    npcs,
    byId,
    held,
    obstacle,
    entities,
    hooks,
    emitted,
    travel,
    script,
    change,
    before,
    unchanged,
  }
}

test('travelling selection follows the active recursive party graph and excludes waiting subtrees', () => {
  const party = new runtime.Membership([
    { id: '0', type: 'Pc' },
    ...['a', 'b', 'c', 'd'].map(id => ({ id, type: 'Npc' })),
  ])
  const pending = party.prepareBatch([
    join('a'),
    join('b'),
    { kind: 'join', npcId: 'c', leaderId: 'a', mode: 'force' },
    { kind: 'join', npcId: 'd', leaderId: 'b', mode: 'force' },
    wait('b'),
  ])
  assert.ok('candidate' in pending)
  assert.deepEqual(runtime.travellingFollowers(pending.candidate, '0'), ['a', 'c'])
  assert.deepEqual(party.activeFollowers('0'), [])
})

test('arrival search stays in the connected component, orders slots deterministically and rejects an incomplete party', () => {
  const blocked = (point: Position) =>
    point[0] < 0 || point[1] < 0 || point[0] > 4 || point[1] > 4 || (point[0] === 1 && point[1] !== 3)
  const arrivals = runtime.partyArrivalPositions([0, 0], ['a', 'c'], blocked)
  assert.deepEqual(
    [...arrivals],
    [
      ['a', [0, 1]],
      ['c', [0, 2]],
    ],
  )
  assert.throws(
    () => runtime.partyArrivalPositions([0, 0], ['a', 'c'], point => point[0] !== 0 || point[1] !== 0),
    /whole party/,
  )
})

for (const sameMap of [false, true])
  test(`${sameMap ? 'same-map teleport' : 'advertised exit'} batches two following NPCs with the PC while waiting and unaffiliated instances stay behind`, () => {
    const f = fixture(),
      destination = sameMap ? f.home : f.away,
      saved = f.before(),
      first = f.byId.get(FIRST)!,
      second = f.byId.get(SECOND)!
    const transaction = sameMap
      ? f.travel.prepareTeleports([{ targetId: '0', mapId: HOME, location: [70, 20], coordinates: 'runtime' }], [])
      : f.travel.prepareExit(f.travel.target(EXIT))
    f.unchanged(saved)
    transaction.apply()
    sameIdentity(f.server.map, destination.map)
    sameIdentity(f.pc.map, destination.map)
    assert.deepEqual(coordinate(f.pc), [70, 20])
    sameIdentity(first.map, destination.map)
    sameIdentity(second.map, destination.map)
    assert.deepEqual(coordinate(first), sameMap ? [70, 19] : [69, 20])
    assert.deepEqual(coordinate(second), sameMap ? [69, 20] : [71, 20])
    for (const id of [WAITING, UNAFFILIATED]) sameIdentity(f.byId.get(id)!.map, f.home.map)
    for (const entity of [f.pc, first, second])
      sameIdentity(destination.sector(entity.base.location).entities.get(entity.id), entity)
    assert.equal(f.home.sector({ x: 60, y: 1 }).entities.has(first.id), false)
    sameIdentity(f.server.ai, f.ais.get(destination.map.id!))
    sameIdentity(f.held.map, f.home.map)
    assert.equal(f.held.item!.parent, FIRST)
    assert.deepEqual(coordinate(f.held), [60, 1])
    sameIdentity(first.critter!.inventory, saved.inventory)
    assert.deepEqual(f.hooks, [])
    transaction.rollback()
    f.unchanged(saved)
  })

test('pending JO and teleport share the final sealed AI draft, while WA and LV omit their NPCs from that same arrival', () => {
  for (const kind of ['join', 'wait', 'dismiss'] as const) {
    const f = fixture(),
      selected = kind === 'join' ? UNAFFILIATED : FIRST,
      member = f.byId.get(selected)!
    const operations = kind === 'join' ? [join(selected)] : kind === 'wait' ? [wait(selected)] : [dismiss(selected)]
    const saved = f.before(),
      transaction = f.script(operations)
    f.unchanged(saved)
    transaction.commit()
    transaction.flushEffects()
    sameIdentity(f.pc.map, f.away.map)
    sameIdentity(f.byId.get(SECOND)!.map, f.away.map)
    sameIdentity(member.map, kind === 'join' ? f.away.map : f.home.map)
    assert.equal(
      f.party.member(selected).state,
      kind === 'join' ? 'following' : kind === 'wait' ? 'waiting' : 'unaffiliated',
    )
    const owner = f.ais
      .get(member.map.id!)!
      .snapshot()
      .brains.find(row => row.id === selected)
    assert.equal(owner.order.kind, kind === 'join' ? 'follow' : kind === 'wait' ? 'wait' : 'patrol')
    assert.notEqual(f.engine.snapshot().rng, saved.engine.rng)
    assert.equal(f.engine.snapshot().shared.variables['owned:0'], 1)
    assert.deepEqual(f.emitted, ['Owned party arrived'])
    sameIdentity(f.held.map, f.home.map)
    assert.deepEqual(f.hooks, [])
  }
})

test('a late participant fault restores maps, exact placement registries, party, AI, saved RNG and held instances together', () => {
  for (const operation of [join(UNAFFILIATED), wait(FIRST), dismiss(FIRST)]) {
    const f = fixture(),
      saved = f.before(),
      transaction = f.script([operation], true)
    assert.throws(() => transaction.commit(), /Owned late party participant failure/)
    f.unchanged(saved)
    assert.deepEqual(f.emitted, [])
    sameIdentity(f.home.map.authorityWorld!.activeMap, f.home.map)
  }
})

test('an unavailable last AI service rolls back common PC/NPC placement and activation before any map is published', () => {
  const f = fixture(),
    saved = f.before(),
    transaction = f.travel.prepareExit(f.travel.target(EXIT))
  const target = f.ais.get(AWAY) as any
  Object.defineProperty(target, 'agents', { value: target.agents, writable: false, configurable: true })
  assert.throws(() => transaction.apply(), /writable|descriptor/)
  f.unchanged(saved)
  sameIdentity(f.home.map.authorityWorld!.activeMap, f.home.map)
})

test('blocked connected formation rejects the entire pending JO/teleport and consumes neither party nor script RNG', () => {
  const f = fixture(),
    saved = f.before()
  for (const point of [
    [70, 19],
    [69, 20],
    [71, 20],
    [70, 21],
  ] as Position[])
    f.away.getTile(...point)!.blocked = true
  assert.throws(() => f.script([join(UNAFFILIATED)]), /whole party/)
  f.unchanged(saved)
  assert.deepEqual(f.emitted, [])
})

test('fresh-host checkpoint application restores waiting and dismissed migrants on inactive maps without moving their held inventory', () => {
  const old = fixture()
  old.travel.prepareExit(old.travel.target(EXIT)).apply()
  old.change([wait(FIRST), dismiss(SECOND)])
  old.travel.prepareTeleports([{ targetId: '0', mapId: HOME, location: [70, 20], coordinates: 'runtime' }], []).apply()
  const savedParty: PartySnapshot = old.party.snapshot(),
    savedAi = runtime.Ai.snapshotWorld(old.ais),
    savedEngine = old.engine.snapshot()
  sameIdentity(old.byId.get(FIRST)!.map, old.away.map)
  sameIdentity(old.byId.get(SECOND)!.map, old.away.map)
  const fresh = fixture(),
    social = fresh.party.prepareRestore(savedParty)
  const worldAi = runtime.Ai.prepareWorldRestore(fresh.ais, savedAi, savedEngine.clockMs, savedParty)
  const scriptTransaction = fresh.engine.prepareRestore(savedEngine)
  // This coordinator fixture uses real party/AI/script restoration and a
  // controlled reference participant, as it does for the unused terrain and
  // ownership ledgers. Genuine registry admission has its own Manager suite.
  const referenceCalls: string[] = []
  let referencePhase = 'prepared'
  const objectReferences = {
    preflightApply() {
      referenceCalls.push('preflightApply')
      assert.equal(referencePhase, 'prepared')
      assert.deepEqual(coordinate(fresh.pc), [63, 5], 'references preflight before physical placement')
    },
    apply() {
      referenceCalls.push('apply')
      assert.equal(referencePhase, 'prepared')
      assert.deepEqual(coordinate(fresh.pc), [70, 20])
      assert.deepEqual(fresh.party.snapshot(), savedParty, 'references install after restored party')
      assert.deepEqual(runtime.Ai.snapshotWorld(fresh.ais), savedAi, 'references install after restored AI')
      assert.deepEqual(fresh.engine.snapshot(), savedEngine, 'references install after restored scripts')
      referencePhase = 'applied'
    },
    preflightRollback() {
      referenceCalls.push('preflightRollback')
      assert.equal(referencePhase, 'applied')
    },
    rollback() {
      referenceCalls.push('rollback')
      assert.equal(referencePhase, 'applied')
      referencePhase = 'prepared'
    },
    publish() {
      referenceCalls.push('publish')
      assert.equal(referencePhase, 'applied')
      referencePhase = 'published'
    },
    discard() {
      referenceCalls.push('discard')
      assert.equal(referencePhase === 'discarded', false)
      referencePhase = 'discarded'
    },
  }
  fresh.server.applyCheckpoint({
    sectors: new runtime.Sectors(),
    map: fresh.home.map,
    worldAi,
    location: { x: 70, y: 20 },
    doors: new Map(),
    ownership: noOp(),
    quests: noOp(),
    progression: noOp(),
    combat: noOp(),
    equipment: noOp(),
    resources: { ...noOp(), preflightApply() {}, preflightRollback() {}, publish() {}, discard() {} },
    // This fixture isolates party/placement/AI; the independent terrain state
    // participant has the same controlled boundary as the other unused ledgers.
    critterTerrain: noOp(),
    social: [social],
    scripts: { transaction: scriptTransaction },
    objectReferences,
  })
  sameIdentity(fresh.pc.map, fresh.home.map)
  assert.deepEqual(coordinate(fresh.pc), [70, 20])
  for (const id of [FIRST, SECOND]) {
    const entity = fresh.byId.get(id)!
    sameIdentity(entity.map, fresh.away.map)
    assert.equal(fresh.home.sector({ x: 60, y: id === FIRST ? 1 : 21 }).entities.has(entity.id), false)
    sameIdentity(fresh.away.sector(entity.base.location).entities.get(entity.id), entity)
  }
  assert.equal(fresh.party.member(FIRST).state, 'waiting')
  assert.equal(fresh.party.member(SECOND).state, 'unaffiliated')
  assert.deepEqual(runtime.Ai.snapshotWorld(fresh.ais), savedAi)
  assert.deepEqual(fresh.engine.snapshot(), savedEngine)
  sameIdentity(fresh.held.map, fresh.home.map)
  assert.equal(fresh.held.item!.parent, FIRST)
  assert.deepEqual(coordinate(fresh.held), [60, 1])
  assert.deepEqual(referenceCalls, ['preflightApply', 'apply', 'publish', 'discard'])
  assert.equal(new Set(runtime.Ai.managedNpcPlacements(fresh.ais).map(row => row.id)).size, 4)
  assert.deepEqual(fresh.hooks, [])
})

for (const fallback of [false, true])
  test(`${fallback ? 'solo fallback' : 'integrated party'} travel replay cannot undo its first commit and rollback consumes the transaction once`, () => {
    for (const cancelBeforeApply of [false, true]) {
      const f = fixture(fallback ? [] : undefined),
        initial = f.before()
      const travel = fallback
        ? new runtime.Travel(f.travel.rules, f.maps, f.pc, {
            activeMap: () => f.server.map,
            canTravel: () => true,
            blocked: () => false,
            activate: map => f.server.prepareActivation(map),
          })
        : f.travel
      const transaction = travel.prepareExit(travel.target(EXIT))
      if (cancelBeforeApply) {
        transaction.rollback()
        assert.throws(() => transaction.apply(), /used|current|stale|replay/)
        f.unchanged(initial)
        continue
      }
      transaction.apply()
      const committed = f.before()
      sameIdentity(f.pc.map, f.away.map)
      sameIdentity(f.server.map, f.away.map)
      assert.throws(() => transaction.apply(), /used|current|stale|replay/)
      f.unchanged(committed)
      sameIdentity(f.home.map.authorityWorld!.activeMap, f.away.map)
      transaction.rollback()
      f.unchanged(initial)
      sameIdentity(f.home.map.authorityWorld!.activeMap, f.home.map)
      transaction.rollback()
      f.unchanged(initial)
      assert.throws(() => transaction.apply(), /used|current|stale|replay/)
      f.unchanged(initial)
    }
  })

test('failed integrated party travel cannot retry after the original late service defect is repaired', () => {
  const f = fixture(),
    initial = f.before(),
    transaction = f.travel.prepareExit(f.travel.target(EXIT)),
    target = f.ais.get(AWAY) as any
  const descriptor = Object.getOwnPropertyDescriptor(target, 'agents')!
  Object.defineProperty(target, 'agents', { ...descriptor, writable: false })
  assert.throws(() => transaction.apply(), /writable|descriptor/)
  f.unchanged(initial)
  Object.defineProperty(target, 'agents', descriptor)
  assert.throws(() => transaction.apply(), /used|current|stale|replay/)
  f.unchanged(initial)
  transaction.rollback()
  f.unchanged(initial)
})

test('failed solo fallback travel cannot reenter activation or repeat placement after its late failure', () => {
  const f = fixture([]),
    initial = f.before()
  let activationAttempts = 0
  const travel = new runtime.Travel(f.travel.rules, f.maps, f.pc, {
    activeMap: () => f.server.map,
    canTravel: () => true,
    blocked: () => false,
    activate(map) {
      const activation = f.server.prepareActivation(map)
      return {
        apply() {
          activationAttempts++
          activation.apply()
          throw new Error('Owned fallback late activation failure')
        },
        rollback() {
          activation.rollback()
        },
      }
    },
  })
  const transaction = travel.prepareExit(travel.target(EXIT))
  assert.throws(() => transaction.apply(), /Owned fallback late activation failure/)
  f.unchanged(initial)
  assert.equal(activationAttempts, 1)
  assert.throws(() => transaction.apply(), /used|current|stale|replay/)
  f.unchanged(initial)
  transaction.rollback()
  assert.equal(activationAttempts, 1)
  f.unchanged(initial)
})
