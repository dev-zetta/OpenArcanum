// SPDX-License-Identifier: GPL-3.0-or-later
import type AuthorityAi from '../dist-types/server/authority/AuthorityAi'
import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
import type {
  AuthorityEntity,
  AuthorityMap,
  AuthorityTile,
  Position,
  Transaction,
} from '../dist-types/server/authority/AuthorityTypes'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Ai: typeof AuthorityAi
let create: typeof import('../dist-types/server/authority/AuthorityServer')['createAuthorityServer']
let bind: typeof import('../dist-types/server/authority/AuthorityWorldScope')['bindAuthorityWorld']
let prepareWrites: typeof import('../dist-types/server/authority/InventoryOwnership')['prepareOwnWrites']
let Sectors: typeof import('../dist-types/server/authority/AuthoritySectorPlacement')['default']
let Calendar: typeof import('../dist-types/server/authority/OriginalCalendar')['default']
let loadCalendar: typeof import('../dist-types/server/authority/OriginalCalendar')['loadOriginalCalendar']
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export {createAuthorityServer as create} from './server/authority/AuthorityServer'; export {default as Ai} from './server/authority/AuthorityAi'; export {bindAuthorityWorld as bind} from './server/authority/AuthorityWorldScope'; export {prepareOwnWrites as prepareWrites} from './server/authority/InventoryOwnership'; export {default as Sectors} from './server/authority/AuthoritySectorPlacement'; export {default as Calendar, loadOriginalCalendar as loadCalendar} from './server/authority/OriginalCalendar';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'checkpoint-party-placement.ts',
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
  create = compiled.exports.create
  bind = compiled.exports.bind
  prepareWrites = compiled.exports.prepareWrites
  Sectors = compiled.exports.Sectors
  Calendar = compiled.exports.Calendar
  loadCalendar = compiled.exports.loadCalendar
})
type Candidate = Parameters<AuthorityServer['applyCheckpoint']>[0]
interface Sector {
  entities: Map<string, AuthorityEntity>
}
const flags = { has: () => false, hasAny: () => false, [Symbol.iterator]: () => [][Symbol.iterator]() }
type OwnSnapshot = readonly (readonly [PropertyKey, PropertyDescriptor])[]
const ownSnapshot = (object: object): OwnSnapshot =>
  Reflect.ownKeys(object).map(key => [key, Object.getOwnPropertyDescriptor(object, key)!] as const)
function sameDescriptor(
  actual: PropertyDescriptor | undefined,
  expected: PropertyDescriptor | undefined,
  label: string,
) {
  assert.equal(actual === undefined, expected === undefined, `${label}: property presence`)
  if (!actual || !expected) return
  assert.deepEqual(
    [actual.configurable, actual.enumerable, actual.writable, Object.hasOwn(actual, 'value')],
    [expected.configurable, expected.enumerable, expected.writable, Object.hasOwn(expected, 'value')],
    `${label}: descriptor attributes`,
  )
  assert.equal(Object.is(actual.value, expected.value), true, `${label}: value identity`)
  assert.equal(actual.get === expected.get, true, `${label}: getter identity`)
  assert.equal(actual.set === expected.set, true, `${label}: setter identity`)
}
function sameOwnProperties(object: object, expected: OwnSnapshot, label: string) {
  const keys = Reflect.ownKeys(object)
  assert.equal(keys.length, expected.length, `${label}: property count`)
  expected.forEach(([key, descriptor], index) => {
    assert.equal(keys[index] === key, true, `${label}: property order ${index}`)
    sameDescriptor(Object.getOwnPropertyDescriptor(object, key), descriptor, `${label}.${String(key)}`)
  })
}
function sameMembers(
  actual: readonly (readonly [string, unknown])[],
  expected: readonly (readonly [string, unknown])[],
  label: string,
) {
  assert.equal(actual.length, expected.length, `${label}: member count`)
  expected.forEach(([key, member], index) => {
    assert.equal(actual[index]?.[0] === key, true, `${label}: key order ${index}`)
    assert.equal(actual[index]?.[1] === member, true, `${label}: member identity ${key}`)
  })
}
function fixture(world: boolean, scriptFault = false) {
  const entities = new Map<string, AuthorityEntity>(),
    entityManager = { entities },
    hooks: string[] = [],
    lifecycle: string[] = []
  function makeMap(id: string) {
    const tiles = new Map<string, AuthorityTile>(),
      sectors: Sector[] = [{ entities: new Map() }, { entities: new Map() }]
    const getTile = (x: number, y: number) => {
      if (x < 0 || x >= 128 || y < 0 || y >= 64) return undefined
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'Ground' })
      return tiles.get(key)!
    }
    const map = {
      id,
      width: 2,
      height: 1,
      entityManager,
      getTile,
      getSectorFromLocation(point: { x: number; y: number }) {
        return sectors[Math.floor(point.x / 64)]
      },
      isTileBlocked(x: number, y: number) {
        const tile = getTile(x, y)
        return (
          !tile?.type ||
          !!tile.blocked ||
          Object.keys(tile.Npc ?? {}).length > 0 ||
          Object.keys(tile.Pc ?? {}).length > 0
        )
      },
      pathFind: {
        findPath(from: { x: number; y: number }, to: { x: number; y: number }) {
          const points = [{ x: from.x, y: from.y }]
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
      moveEntity() {
        hooks.push('moveEntity')
        throw new Error('Checkpoint must not invoke legacy movement')
      },
      events: {
        emit() {
          hooks.push('event')
          throw new Error('Checkpoint must not invoke legacy event hooks')
        },
      },
    } as unknown as AuthorityMap
    return { map, tiles, sectors, getTile }
  }
  const home = makeMap('owned-home'),
    away = world ? makeMap('owned-away') : null,
    geometries = away ? [home, away] : [home]
  if (away) bind(new Map(geometries.map(row => [row.map.id!, row.map])), home.map)
  function add(selected: typeof home, id: string, type: 'Pc' | 'Npc', point: Position, aiProfile?: string) {
    const entity = {
      id,
      sourcePath: `owned/${id}.json`,
      map: selected.map,
      base: { type, prototype: 1, location: { x: point[0], y: point[1] }, flags },
      ...(type === 'Npc' ? { npc: aiProfile ? { aiProfile } : {}, critter: {} } : {}),
    } as unknown as AuthorityEntity
    entities.set(id, entity)
    selected.sectors[Math.floor(point[0] / 64)]!.entities.set(id, entity)
    const tile = selected.getTile(...point)!
    tile[type] ??= {}
    ;(tile[type] as Record<string, AuthorityEntity>)[id] = entity
    return entity
  }
  const pc = add(home, '0', 'Pc', [63, 5])
  const npcs = geometries.map((selected, index) =>
    add(selected, `npc-${index}`, 'Npc', [63, 1 + index * 8], `owned:checkpoint-${index}`),
  )
  const sentinels = geometries.flatMap((selected, index) => [
    add(selected, `source-sentinel-${index}`, 'Npc', [2, 20]),
    add(selected, `target-sentinel-${index}`, 'Npc', [70, 20]),
  ])
  const held = {
    id: 'held-item',
    sourcePath: 'owned/held-item.json',
    map: home.map,
    base: {
      type: 'Generic',
      prototype: 2,
      location: { x: 63, y: 1 },
      flags: { ...flags, has: (id: string) => id === 'Inventory' },
    },
    item: { parent: npcs[0]!.sourcePath, invLocation: 1006, flags },
  } as unknown as AuthorityEntity
  entities.set(held.id, held)
  const inventory = [{ id: held.sourcePath, slot: 0 }]
  Object.assign(npcs[0]!.critter!, { inventory, inventoryIndex: 1, inventorySource: 1 })
  const ais = geometries.map(
    (selected, index) =>
      new Ai(selected.map, {
        format: 'openarcanum-ai-profiles',
        version: 1,
        profiles: [
          {
            id: `owned:checkpoint-${index}`,
            objectId: npcs[index]!.sourcePath,
            home: [63, 1 + index * 8],
            waypoints: [[64, 1 + index * 8]],
            stepGameMs: 80,
            waypointWaitGameMs: 160,
            thinkGameMs: 80,
            leash: 2,
            switchMargin: 0.1,
            minCommitGameMs: 80,
          },
        ],
      }),
  )
  const saved = ais.map(ai => {
    const initial = ai.snapshot()
    ai.tick(0, () => true, null)
    ai.tick(80, () => true, null)
    const target = ai.snapshot()
    ai.prepareRestore(initial, initial.clockMs).apply()
    return target
  })
  const server = create({ dataPath: '/unused-checkpoint-fixture', mapId: home.map.id! })
  const oldEffects = [{ type: 'message', text: 'Owned pending message' }],
    movement = {
      commandId: 17,
      path: [
        [63, 5],
        [64, 5],
      ],
      index: 0,
    }
  const oldCompanions = { owned: 'previous companion service' },
    doorServices = geometries.map(row => ({ owned: `${row.map.id} doors` }))
  const ledger: Record<string, object> = Object.fromEntries(
    [
      'ownership',
      'quests',
      'progression',
      'resources',
      'combat',
      'equipment',
      'social',
      'critterTerrain',
      'scripts',
      'objectReferences',
    ].map(key => [key, { key, state: 'live' }]),
  )
  const scriptWrites = prepareWrites([[ledger, 'scripts', { state: 'restored' }]])
  let scriptCommits = 0,
    scriptRollbacks = 0
  const scriptTransaction = {
    candidate: { clockMs: 80 },
    commit() {
      // Like the other controlled ledgers, this participant checks coordinator
      // ordering/rollback. Actual terrain admission has its real-Manager suite.
      assert.equal((ledger.critterTerrain as { state: string }).state, 'restored')
      lifecycle.push('scripts:commit')
      scriptCommits++
      scriptWrites.apply()
      if (scriptFault) throw new Error('Owned late script participant fault')
    },
    rollback() {
      lifecycle.push('scripts:rollback')
      scriptRollbacks++
      scriptWrites.rollback()
    },
  }
  Object.assign(server, {
    map: home.map,
    player: pc,
    ai: ais[0],
    aiDoors: doorServices[0],
    companions: oldCompanions,
    travel: world ? {} : null,
    doors: { states: new Map() },
    scriptEpoch: 4,
    scriptSequence: 9,
    scriptEffects: oldEffects,
    mapEpoch: 3,
    scriptTickAt: 123,
    movement,
    lastCommand: { id: 17, type: 'move', status: 'accepted' },
    // This controlled facade isolates checkpoint coordination. Fatal engine
    // behavior is exercised by the real Server/ScriptEngine integration suite.
    scripts: {
      engine: { failure: null },
      restore(prepared: Candidate['scripts']) {
        prepared.transaction.commit()
      },
      rollbackRestore(prepared: Candidate['scripts']) {
        prepared.transaction.rollback()
      },
    },
  })
  for (const [index, selected] of geometries.entries()) {
    server.maps.set(selected.map.id!, selected.map)
    server.ais.set(selected.map.id!, ais[index]!)
    server.aiDoorServices.set(selected.map.id!, doorServices[index] as unknown as AuthorityServer['aiDoors'])
  }
  const preparedWorldAi = Ai.prepareWorldRestore(
    server.ais,
    { version: 2, maps: geometries.map((selected, index) => ({ mapId: selected.map.id!, state: saved[index]! })) },
    80,
  )
  const worldAi = {
    ...preparedWorldAi,
    apply() {
      lifecycle.push('worldAi:apply')
      preparedWorldAi.apply()
    },
    rollback() {
      lifecycle.push('worldAi:rollback')
      preparedWorldAi.rollback()
    },
  }
  const destination = away ?? home
  const transaction = (key: string): Transaction => {
    const writes = prepareWrites([[ledger, key, { key, state: 'restored' }]])
    return {
      apply() {
        lifecycle.push(`${key}:apply`)
        writes.apply()
      },
      rollback() {
        lifecycle.push(`${key}:rollback`)
        writes.rollback()
      },
    }
  }
  // These controlled ledgers exercise the coordinator's mandatory phased
  // resource/combat contract; they do not claim genuine life-state admission.
  const resourceBefore = ledger.resources,
    resourceWrites = prepareWrites([[ledger, 'resources', { key: 'resources', state: 'restored' }]])
  let resourcePhase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded' = 'prepared',
    resourcesPreflighted = false
  const resources = {
    preflightApply() {
      lifecycle.push('resources:preflight')
      assert.equal(resourcePhase, 'prepared')
      assert.equal(ledger.resources === resourceBefore, true)
      resourcesPreflighted = true
    },
    apply() {
      lifecycle.push('resources:apply')
      assert.equal(resourcesPreflighted, true)
      assert.equal(resourcePhase, 'prepared')
      resourceWrites.apply()
      resourcePhase = 'applied'
    },
    preflightRollback() {
      lifecycle.push('resources:preflightRollback')
      assert.equal(resourcePhase, 'applied')
    },
    rollback() {
      lifecycle.push('resources:rollback')
      assert.equal(resourcePhase, 'applied')
      resourceWrites.rollback()
      resourcePhase = 'undone'
    },
    publish() {
      lifecycle.push('resources:publish')
      assert.equal(resourcePhase, 'applied')
      resourcePhase = 'published'
    },
    discard() {
      lifecycle.push('resources:discard')
      assert.equal(['prepared', 'undone', 'published'].includes(resourcePhase), true)
      resourcePhase = 'discarded'
    },
  }
  const combat = {
    ...transaction('combat'),
    preflightRollback() {
      lifecycle.push('combat:preflightRollback')
      assert.equal((ledger.combat as { state: string }).state, 'restored')
    },
  }
  const referenceWrites = prepareWrites([[ledger, 'objectReferences', { key: 'objectReferences', state: 'restored' }]])
  let referencesApplied = false,
    referencesDiscarded = false
  const objectReferences = {
    preflightApply() {
      lifecycle.push('references:preflight')
      assert.equal(referencesApplied || referencesDiscarded, false)
      assert.deepEqual(
        [pc.base.location.x, pc.base.location.y],
        [63, 5],
        'reference preflight precedes physical restore',
      )
      for (const value of Object.values(ledger)) assert.equal((value as { state: string }).state, 'live')
    },
    apply() {
      lifecycle.push('references:apply')
      assert.equal(referencesApplied || referencesDiscarded, false)
      assert.equal(pc.map === destination.map, true, 'references install after destination activation')
      assert.deepEqual([pc.base.location.x, pc.base.location.y], [64, 5])
      for (const [index, ai] of ais.entries())
        assert.deepEqual(ai.snapshot(), saved[index], 'references install after AI restore')
      for (const [key, value] of Object.entries(ledger))
        if (key !== 'objectReferences') assert.equal((value as { state: string }).state, 'restored', key)
      referenceWrites.apply()
      referencesApplied = true
    },
    preflightRollback() {
      lifecycle.push('references:preflightRollback')
      assert.equal(referencesApplied && !referencesDiscarded, true)
    },
    rollback() {
      lifecycle.push('references:rollback')
      referenceWrites.rollback()
      referencesApplied = false
    },
    publish() {
      lifecycle.push('references:publish')
      assert.equal(referencesApplied && !referencesDiscarded, true)
    },
    discard() {
      lifecycle.push('references:discard')
      assert.equal(referencesDiscarded, false)
      referencesDiscarded = true
    },
  }
  const candidate = {
    sectors: new Sectors(),
    map: destination.map,
    worldAi,
    location: { x: 64, y: 5 },
    doors: new Map(),
    ownership: transaction('ownership'),
    quests: transaction('quests'),
    progression: transaction('progression'),
    resources,
    combat,
    equipment: transaction('equipment'),
    social: [transaction('social')],
    critterTerrain: transaction('critterTerrain'),
    scripts: { transaction: scriptTransaction },
    objectReferences,
  } as unknown as Candidate
  // Capture every occupancy property the restore may replace, including absent
  // target buckets. This checks references as well as contents after rollback.
  const sites = [
    { selected: home, point: [63, 5] as Position, type: 'Pc' },
    { selected: destination, point: [64, 5] as Position, type: 'Pc' },
    ...geometries.flatMap((selected, index) => [
      { selected, point: [63, 1 + index * 8] as Position, type: 'Npc' },
      { selected, point: [64, 1 + index * 8] as Position, type: 'Npc' },
    ]),
  ]
  const buckets = sites.map(row => {
    const tile = row.selected.getTile(...row.point)!,
      descriptor = Object.getOwnPropertyDescriptor(tile, row.type)
    return {
      tile,
      type: row.type,
      descriptor,
      entries: descriptor ? Object.entries(descriptor.value as Record<string, AuthorityEntity>) : [],
    }
  })
  const sectorRefs = geometries.flatMap(row =>
    row.sectors.map(sector => ({ sector, registry: sector.entities, entries: [...sector.entities] })),
  )
  const before = {
    ledger: { ...ledger },
    ais: ais.map(ai => ai.snapshot()),
    entities: [...entities],
    held: ownSnapshot(held),
    heldBase: ownSnapshot(held.base),
    heldItem: ownSnapshot(held.item!),
    inventory,
    heldLocation: [held.base.location.x, held.base.location.y],
    server: Object.fromEntries(
      [
        'map',
        'mapId',
        'ai',
        'aiDoors',
        'companions',
        'mapEpoch',
        'scriptEpoch',
        'scriptSequence',
        'scriptEffects',
        'movement',
        'lastCommand',
        'scriptTickAt',
      ].map(key => [key, (server as unknown as Record<string, unknown>)[key]]),
    ),
  }
  function unchangedHeldItem() {
    assert.equal(entities.get(held.id) === held, true)
    sameOwnProperties(held, before.held, 'held entity')
    sameOwnProperties(held.base, before.heldBase, 'held Base')
    sameOwnProperties(held.item!, before.heldItem, 'held Item')
    assert.deepEqual([held.base.location.x, held.base.location.y], before.heldLocation)
    assert.equal(npcs[0]!.critter!.inventory === inventory, true)
    assert.deepEqual(
      inventory.map(row => [
        typeof row.id === 'string' ? row.id : '<invalid>',
        typeof row.slot === 'number' ? row.slot : '<invalid>',
      ]),
      [[held.sourcePath, 0]],
    )
  }
  return {
    server,
    candidate,
    home,
    away,
    geometries,
    destination,
    npcs,
    pc,
    sentinels,
    held,
    entities,
    ais,
    saved,
    hooks,
    lifecycle,
    ledger,
    before,
    buckets,
    sectorRefs,
    unchangedHeldItem,
    scriptCounts: () => [scriptCommits, scriptRollbacks],
  }
}

for (const world of [false, true]) {
  const kind = world ? 'world-map' : 'single-map'
  test(`${kind} checkpoint batches PC and AI placement without losing either sector member or touching held instances`, () => {
    const f = fixture(world)
    f.server.applyCheckpoint(f.candidate)
    assert.equal(f.pc.map === f.destination.map, true)
    assert.deepEqual([f.pc.base.location.x, f.pc.base.location.y], [64, 5])
    assert.equal((f.destination.getTile(64, 5)!.Pc as Record<string, AuthorityEntity>)[f.pc.id] === f.pc, true)
    assert.equal(f.destination.sectors[1]!.entities.get(f.pc.id) === f.pc, true)
    assert.equal(f.home.sectors[0]!.entities.has(f.pc.id), false)
    for (const [index, selected] of f.geometries.entries()) {
      const npc = f.npcs[index]!
      assert.equal(npc.map === selected.map, true)
      assert.deepEqual([npc.base.location.x, npc.base.location.y], [64, 1 + index * 8])
      assert.equal((selected.getTile(64, 1 + index * 8)!.Npc as Record<string, AuthorityEntity>)[npc.id] === npc, true)
      assert.equal(selected.sectors[1]!.entities.get(npc.id) === npc, true)
      assert.equal(selected.sectors[0]!.entities.has(npc.id), false)
      assert.equal(selected.sectors[0]!.entities.get(f.sentinels[index * 2]!.id) === f.sentinels[index * 2], true)
      assert.equal(
        selected.sectors[1]!.entities.get(f.sentinels[index * 2 + 1]!.id) === f.sentinels[index * 2 + 1],
        true,
      )
      assert.deepEqual(f.ais[index]!.snapshot(), f.saved[index])
    }
    sameMembers([...f.entities], f.before.entities, 'entity registry')
    assert.equal(f.server.map === f.destination.map, true)
    assert.equal(f.server.scriptEpoch, 5)
    assert.equal(f.server.mapEpoch, world ? 4 : 3)
    assert.equal(f.server.movement, null)
    for (const state of Object.values(f.ledger)) assert.equal((state as { state: string }).state, 'restored')
    assert.deepEqual(f.lifecycle, [
      'references:preflight',
      'resources:preflight',
      'ownership:apply',
      'quests:apply',
      'progression:apply',
      'resources:apply',
      'combat:apply',
      'equipment:apply',
      'social:apply',
      'worldAi:apply',
      'critterTerrain:apply',
      'scripts:commit',
      'references:apply',
      'resources:publish',
      'references:publish',
      'resources:discard',
      'references:discard',
    ])
    assert.deepEqual(f.scriptCounts(), [1, 0])
    assert.deepEqual(f.hooks, [])
    f.unchangedHeldItem()
  })

  test(`${kind} late checkpoint script fault restores exact placement registries, brains, epochs and ownership`, () => {
    const f = fixture(world, true)
    assert.throws(() => f.server.applyCheckpoint(f.candidate), { code: 'CHECKPOINT_INVALID' })
    for (const row of f.sectorRefs) {
      assert.equal(row.sector.entities === row.registry, true, 'sector registry identity')
      sameMembers([...row.sector.entities], row.entries, 'sector registry')
    }
    for (const row of f.buckets) {
      const descriptor = Object.getOwnPropertyDescriptor(row.tile, row.type)
      sameDescriptor(descriptor, row.descriptor, `${row.type} occupancy`)
      if (descriptor)
        sameMembers(
          Object.entries(descriptor.value as Record<string, AuthorityEntity>),
          row.entries,
          `${row.type} occupancy`,
        )
    }
    assert.deepEqual([f.pc.base.location.x, f.pc.base.location.y], [63, 5])
    assert.equal(f.pc.map === f.home.map, true)
    for (const [index, npc] of f.npcs.entries()) {
      assert.deepEqual([npc.base.location.x, npc.base.location.y], [63, 1 + index * 8])
      assert.equal(npc.map === f.geometries[index]!.map, true)
      assert.deepEqual(f.ais[index]!.snapshot(), f.before.ais[index])
    }
    for (const [key, value] of Object.entries(f.before.server))
      assert.equal(Object.is((f.server as unknown as Record<string, unknown>)[key], value), true, key)
    for (const [key, value] of Object.entries(f.before.ledger)) assert.equal(f.ledger[key] === value, true, key)
    sameMembers([...f.entities], f.before.entities, 'entity registry')
    assert.deepEqual(f.lifecycle, [
      'references:preflight',
      'resources:preflight',
      'ownership:apply',
      'quests:apply',
      'progression:apply',
      'resources:apply',
      'combat:apply',
      'equipment:apply',
      'social:apply',
      'worldAi:apply',
      'critterTerrain:apply',
      'scripts:commit',
      'resources:preflightRollback',
      'combat:preflightRollback',
      'scripts:rollback',
      'critterTerrain:rollback',
      'worldAi:rollback',
      'social:rollback',
      'equipment:rollback',
      'combat:rollback',
      'resources:rollback',
      'resources:discard',
      'progression:rollback',
      'quests:rollback',
      'ownership:rollback',
      'references:discard',
    ])
    assert.deepEqual(f.scriptCounts(), [1, 1])
    assert.deepEqual(f.hooks, [])
    if (world) assert.equal(f.home.map.authorityWorld!.activeMap === f.home.map, true)
    f.unchangedHeldItem()
  })
}

// The coordinator facade above owns the placement/resource/social ledgers.
// Calendar content and its restore receipt are genuine, loaded from this
// independently authored MES. This is not a retail-world admission test.
test('post-commit observer faults do not skip genuine Calendar or later social publication and cleanup', async t => {
  const { createHash } = require('node:crypto') as typeof import('node:crypto')
  const bytes = Buffer.from('// Owned checkpoint publication origin\n{4}{1885}\n{5}{15}\n'),
    reads: string[] = []
  const content = await loadCalendar(
    {
      format: 'openarcanum-original-calendar',
      version: 1,
      profile: 'source-arcanum-calendar-v1',
      sourceEntry: 'rules/gameinit.mes',
      source: {
        path: 'source/owned-publication-calendar.mes',
        sha256: createHash('sha256').update(bytes).digest('hex'),
      },
    },
    {
      async readBytes(file) {
        reads.push(file)
        return file === 'source/owned-publication-calendar.mes' ? bytes : undefined
      },
    },
  )
  assert.ok(content)
  assert.deepEqual(reads, ['source/owned-publication-calendar.mes'])
  const calendar = new Calendar(content)
  t.after(() => calendar.dispose())
  const planned = calendar.prepareAdvance(80),
    saved = { ...planned.candidate }
  planned.discard()
  const f = fixture(false),
    preparedCalendar = calendar.prepareRestore(saved, 80),
    resources = f.candidate.resources,
    social = f.candidate.social[0]!,
    diagnostics: string[] = [],
    originalError = console.error
  f.candidate.calendar = {
    ...preparedCalendar,
    apply() {
      preparedCalendar.apply()
      f.lifecycle.push('calendar:apply')
    },
    publish() {
      preparedCalendar.publish()
      f.lifecycle.push('calendar:publish')
    },
    discard() {
      preparedCalendar.discard()
      f.lifecycle.push('calendar:discard')
    },
  }
  f.candidate.resources = {
    ...resources,
    publish() {
      resources.publish()
      throw Error('Owned resource observer failure')
    },
  }
  f.candidate.social = [
    {
      ...social,
      publish() {
        social.publish?.()
        f.lifecycle.push('social:publish')
        throw Error('Owned social observer failure')
      },
    },
    {
      apply() {
        f.lifecycle.push('social-later:apply')
      },
      rollback() {
        f.lifecycle.push('social-later:rollback')
      },
      publish() {
        f.lifecycle.push('social-later:publish')
      },
    },
  ]
  console.error = (...values: unknown[]) => {
    diagnostics.push(values.map(value => (typeof value === 'string' ? value : '<nontext>')).join(' '))
  }
  try {
    assert.doesNotThrow(() => f.server.applyCheckpoint(f.candidate))
  } finally {
    console.error = originalError
  }
  assert.deepEqual(diagnostics, [
    'World restore publication failed: Owned resource observer failure',
    'World restore publication failed: Owned social observer failure',
  ])
  assert.deepEqual(
    f.lifecycle.filter(value => value.endsWith(':publish') || value.endsWith(':discard')),
    [
      'resources:publish',
      'calendar:publish',
      'social:publish',
      'social-later:publish',
      'references:publish',
      'resources:discard',
      'references:discard',
      'calendar:discard',
    ],
  )
  assert.equal(
    f.lifecycle.some(value => value.includes('rollback')),
    false,
  )
  assert.deepEqual(f.scriptCounts(), [1, 0])
  assert.equal(f.pc.map === f.destination.map, true)
  assert.deepEqual([f.pc.base.location.x, f.pc.base.location.y], [64, 5])
  assert.equal(f.destination.sectors[1]!.entities.get(f.pc.id) === f.pc, true)
  for (const state of Object.values(f.ledger)) assert.equal((state as { state: string }).state, 'restored')
  f.unchangedHeldItem()
  assert.deepEqual(calendar.snapshot(), saved)
  assert.throws(() => preparedCalendar.preflightRollback(), /calendar is not reversible/)
  const next = calendar.prepareRestore(saved, 80)
  assert.doesNotThrow(() => {
    next.apply()
    next.publish()
    next.discard()
  })
  assert.deepEqual(calendar.snapshot(), saved)
})
