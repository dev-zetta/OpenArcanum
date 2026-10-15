// SPDX-License-Identifier: GPL-3.0-or-later
import type AuthorityAi from '../dist-types/server/authority/AuthorityAi'
import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
import type { AuthorityEntity, AuthorityMap, AuthorityTile, Position, Transaction } from '../dist-types/server/authority/AuthorityTypes'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Ai: typeof AuthorityAi
let create: typeof import('../dist-types/server/authority/AuthorityServer')['createAuthorityServer']
let bind: typeof import('../dist-types/server/authority/AuthorityWorldScope')['bindAuthorityWorld']
let prepareWrites: typeof import('../dist-types/server/authority/InventoryOwnership')['prepareOwnWrites']
let Sectors: typeof import('../dist-types/server/authority/AuthoritySectorPlacement')['default']
before(async () => {
  const root = path.resolve(__dirname, '../../..'), { build } = await import('esbuild')
  const result = await build({ stdin: { contents: "export {createAuthorityServer as create} from './server/authority/AuthorityServer'; export {default as Ai} from './server/authority/AuthorityAi'; export {bindAuthorityWorld as bind} from './server/authority/AuthorityWorldScope'; export {prepareOwnWrites as prepareWrites} from './server/authority/InventoryOwnership'; export {default as Sectors} from './server/authority/AuthoritySectorPlacement';",
    resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'checkpoint-party-placement.ts' },
    bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & { _compile(source: string, file: string): void }
  compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  Ai = compiled.exports.Ai; create = compiled.exports.create; bind = compiled.exports.bind; prepareWrites = compiled.exports.prepareWrites; Sectors = compiled.exports.Sectors
})
type Candidate = Parameters<AuthorityServer['applyCheckpoint']>[0]
interface Sector { entities: Map<string, AuthorityEntity> }
const flags = { has: () => false, hasAny: () => false, [Symbol.iterator]: () => [][Symbol.iterator]() }
function fixture(world: boolean, scriptFault = false) {
  const entities = new Map<string, AuthorityEntity>(), entityManager = { entities }, hooks: string[] = []
  function makeMap(id: string) {
    const tiles = new Map<string, AuthorityTile>(), sectors: Sector[] = [{ entities: new Map() }, { entities: new Map() }]
    const getTile = (x: number, y: number) => {
      if (x < 0 || x >= 128 || y < 0 || y >= 64) return undefined
      const key = `${x},${y}`; if (!tiles.has(key)) tiles.set(key, { type: 'Ground' }); return tiles.get(key)!
    }
    const map = { id, width: 2, height: 1, entityManager, getTile,
      getSectorFromLocation(point: { x: number; y: number }) { return sectors[Math.floor(point.x / 64)] },
      isTileBlocked(x: number, y: number) {
        const tile = getTile(x, y)
        return !tile?.type || !!tile.blocked || Object.keys(tile.Npc ?? {}).length > 0 || Object.keys(tile.Pc ?? {}).length > 0
      }, pathFind: { findPath(from: { x: number; y: number }, to: { x: number; y: number }) {
        const points = [{ x: from.x, y: from.y }]; let x = from.x, y = from.y
        while (x !== to.x || y !== to.y) { if (x !== to.x) x += Math.sign(to.x - x); else y += Math.sign(to.y - y); points.push({ x, y }) }
        return points
      } }, moveEntity() { hooks.push('moveEntity'); throw new Error('Checkpoint must not invoke legacy movement') },
      events: { emit() { hooks.push('event'); throw new Error('Checkpoint must not invoke legacy event hooks') } },
    } as unknown as AuthorityMap
    return { map, tiles, sectors, getTile }
  }
  const home = makeMap('owned-home'), away = world ? makeMap('owned-away') : null, geometries = away ? [home, away] : [home]
  if (away) bind(new Map(geometries.map(row => [row.map.id!, row.map])), home.map)
  function add(selected: typeof home, id: string, type: 'Pc' | 'Npc', point: Position, aiProfile?: string) {
    const entity = { id, sourcePath: `owned/${id}.json`, map: selected.map,
      base: { type, prototype: 1, location: { x: point[0], y: point[1] }, flags },
      ...(type === 'Npc' ? { npc: aiProfile ? { aiProfile } : {}, critter: {} } : {}) } as unknown as AuthorityEntity
    entities.set(id, entity); selected.sectors[Math.floor(point[0] / 64)]!.entities.set(id, entity)
    const tile = selected.getTile(...point)!; tile[type] ??= {}; (tile[type] as Record<string, AuthorityEntity>)[id] = entity
    return entity
  }
  const pc = add(home, '0', 'Pc', [63, 5])
  const npcs = geometries.map((selected, index) => add(selected, `npc-${index}`, 'Npc', [63, 1 + index * 8], `owned:checkpoint-${index}`))
  const sentinels = geometries.flatMap((selected, index) => [add(selected, `source-sentinel-${index}`, 'Npc', [2, 20]), add(selected, `target-sentinel-${index}`, 'Npc', [70, 20])])
  const held = { id: 'held-item', sourcePath: 'owned/held-item.json', map: home.map,
    base: { type: 'Generic', prototype: 2, location: { x: 63, y: 1 }, flags: { ...flags, has: (id: string) => id === 'Inventory' } },
    item: { parent: npcs[0]!.sourcePath, invLocation: 1006, flags },
  } as unknown as AuthorityEntity
  entities.set(held.id, held)
  const inventory = [{ id: held.sourcePath, slot: 0 }]
  Object.assign(npcs[0]!.critter!, { inventory, inventoryIndex: 1, inventorySource: 1 })
  const ais = geometries.map((selected, index) => new Ai(selected.map, { format: 'openarcanum-ai-profiles', version: 1, profiles: [{
    id: `owned:checkpoint-${index}`, objectId: npcs[index]!.sourcePath, home: [63, 1 + index * 8], waypoints: [[64, 1 + index * 8]],
    stepGameMs: 80, waypointWaitGameMs: 160, thinkGameMs: 80, leash: 2, switchMargin: 0.1, minCommitGameMs: 80,
  }] }))
  const saved = ais.map(ai => {
    const initial = ai.snapshot(); ai.tick(0, () => true, null); ai.tick(80, () => true, null)
    const target = ai.snapshot(); ai.prepareRestore(initial, initial.clockMs).apply(); return target
  })
  const server = create({ dataPath: '/unused-checkpoint-fixture', mapId: home.map.id! })
  const oldEffects = [{ type: 'message', text: 'Owned pending message' }], movement = { commandId: 17, path: [[63, 5], [64, 5]], index: 0 }
  const oldCompanions = { owned: 'previous companion service' }, doorServices = geometries.map(row => ({ owned: `${row.map.id} doors` }))
  const ledger: Record<string, object> = Object.fromEntries(['ownership', 'quests', 'progression', 'combat', 'equipment', 'social', 'scripts'].map(key => [key, { key, state: 'live' }]))
  const scriptWrites = prepareWrites([[ledger, 'scripts', { state: 'restored' }]])
  let scriptCommits = 0, scriptRollbacks = 0
  const scriptTransaction = { candidate: { clockMs: 80 }, commit() { scriptCommits++; scriptWrites.apply(); if (scriptFault) throw new Error('Owned late script participant fault') },
    rollback() { scriptRollbacks++; scriptWrites.rollback() } }
  Object.assign(server, { map: home.map, player: pc, ai: ais[0], aiDoors: doorServices[0], companions: oldCompanions,
    travel: world ? {} : null, doors: { states: new Map() }, scriptEpoch: 4, scriptSequence: 9, scriptEffects: oldEffects,
    mapEpoch: 3, scriptTickAt: 123, movement, lastCommand: { id: 17, type: 'move', status: 'accepted' },
    scripts: { restore(prepared: Candidate['scripts']) { prepared.transaction.commit() }, rollbackRestore(prepared: Candidate['scripts']) { prepared.transaction.rollback() } },
  })
  for (const [index, selected] of geometries.entries()) {
    server.maps.set(selected.map.id!, selected.map); server.ais.set(selected.map.id!, ais[index]!)
    server.aiDoorServices.set(selected.map.id!, doorServices[index] as unknown as AuthorityServer['aiDoors'])
  }
  const worldAi = Ai.prepareWorldRestore(server.ais, { version: 2,
    maps: geometries.map((selected, index) => ({ mapId: selected.map.id!, state: saved[index]! })),
  }, 80)
  const destination = away ?? home
  const transaction = (key: string): Transaction => prepareWrites([[ledger, key, { key, state: 'restored' }]])
  const candidate = { sectors: new Sectors(), map: destination.map, worldAi, location: { x: 64, y: 5 }, doors: new Map(),
    ownership: transaction('ownership'), quests: transaction('quests'), progression: transaction('progression'), combat: transaction('combat'),
    equipment: transaction('equipment'), social: [transaction('social')], scripts: { transaction: scriptTransaction },
  } as unknown as Candidate
  // Capture every occupancy property the restore may replace, including absent
  // target buckets. This checks references as well as contents after rollback.
  const sites = [{ selected: home, point: [63, 5] as Position, type: 'Pc' }, { selected: destination, point: [64, 5] as Position, type: 'Pc' },
    ...geometries.flatMap((selected, index) => [{ selected, point: [63, 1 + index * 8] as Position, type: 'Npc' }, { selected, point: [64, 1 + index * 8] as Position, type: 'Npc' }])]
  const buckets = sites.map(row => { const tile = row.selected.getTile(...row.point)!; return { tile, type: row.type, descriptor: Object.getOwnPropertyDescriptor(tile, row.type) } })
  const sectorRefs = geometries.flatMap(row => row.sectors.map(sector => ({ sector, registry: sector.entities, entries: [...sector.entities] })))
  const before = { ledger: { ...ledger }, ais: ais.map(ai => ai.snapshot()), entities: [...entities], held: Object.getOwnPropertyDescriptors(held),
    heldBase: Object.getOwnPropertyDescriptors(held.base), heldItem: Object.getOwnPropertyDescriptors(held.item!), inventory,
    heldLocation: [held.base.location.x, held.base.location.y],
    server: Object.fromEntries(['map', 'mapId', 'ai', 'aiDoors', 'companions', 'mapEpoch', 'scriptEpoch', 'scriptSequence', 'scriptEffects', 'movement', 'lastCommand', 'scriptTickAt'].map(key => [key, (server as unknown as Record<string, unknown>)[key]])),
  }
  function unchangedHeldItem() {
    assert.strictEqual(entities.get(held.id), held); assert.deepEqual(Object.getOwnPropertyDescriptors(held), before.held)
    assert.deepEqual(Object.getOwnPropertyDescriptors(held.base), before.heldBase); assert.deepEqual(Object.getOwnPropertyDescriptors(held.item!), before.heldItem)
    assert.deepEqual([held.base.location.x, held.base.location.y], before.heldLocation)
    assert.strictEqual(npcs[0]!.critter!.inventory, inventory); assert.deepEqual(inventory, [{ id: held.sourcePath, slot: 0 }])
  }
  return { server, candidate, home, away, geometries, destination, npcs, pc, sentinels, held, entities, ais, saved, hooks, ledger, before, buckets, sectorRefs,
    unchangedHeldItem, scriptCounts: () => [scriptCommits, scriptRollbacks] }
}

for (const world of [false, true]) {
  const kind = world ? 'world-map' : 'single-map'
  test(`${kind} checkpoint batches PC and AI placement without losing either sector member or touching held instances`, () => {
    const f = fixture(world)
    f.server.applyCheckpoint(f.candidate)
    assert.strictEqual(f.pc.map, f.destination.map); assert.deepEqual([f.pc.base.location.x, f.pc.base.location.y], [64, 5])
    assert.strictEqual((f.destination.getTile(64, 5)!.Pc as Record<string, AuthorityEntity>)[f.pc.id], f.pc)
    assert.strictEqual(f.destination.sectors[1]!.entities.get(f.pc.id), f.pc); assert.equal(f.home.sectors[0]!.entities.has(f.pc.id), false)
    for (const [index, selected] of f.geometries.entries()) {
      const npc = f.npcs[index]!
      assert.strictEqual(npc.map, selected.map); assert.deepEqual([npc.base.location.x, npc.base.location.y], [64, 1 + index * 8])
      assert.strictEqual((selected.getTile(64, 1 + index * 8)!.Npc as Record<string, AuthorityEntity>)[npc.id], npc)
      assert.strictEqual(selected.sectors[1]!.entities.get(npc.id), npc); assert.equal(selected.sectors[0]!.entities.has(npc.id), false)
      assert.strictEqual(selected.sectors[0]!.entities.get(f.sentinels[index * 2]!.id), f.sentinels[index * 2])
      assert.strictEqual(selected.sectors[1]!.entities.get(f.sentinels[index * 2 + 1]!.id), f.sentinels[index * 2 + 1])
      assert.deepEqual(f.ais[index]!.snapshot(), f.saved[index])
    }
    assert.deepEqual([...f.entities], f.before.entities); assert.strictEqual(f.server.map, f.destination.map)
    assert.equal(f.server.scriptEpoch, 5); assert.equal(f.server.mapEpoch, world ? 4 : 3); assert.equal(f.server.movement, null)
    for (const state of Object.values(f.ledger)) assert.equal((state as { state: string }).state, 'restored')
    assert.deepEqual(f.scriptCounts(), [1, 0]); assert.deepEqual(f.hooks, []); f.unchangedHeldItem()
  })

  test(`${kind} late checkpoint script fault restores exact placement registries, brains, epochs and ownership`, () => {
    const f = fixture(world, true)
    assert.throws(() => f.server.applyCheckpoint(f.candidate), { code: 'CHECKPOINT_INVALID' })
    for (const row of f.sectorRefs) { assert.strictEqual(row.sector.entities, row.registry); assert.deepEqual([...row.sector.entities], row.entries) }
    for (const row of f.buckets) {
      const descriptor = Object.getOwnPropertyDescriptor(row.tile, row.type)
      assert.deepEqual(descriptor, row.descriptor); assert.strictEqual(descriptor?.value, row.descriptor?.value)
    }
    assert.deepEqual([f.pc.base.location.x, f.pc.base.location.y], [63, 5]); assert.strictEqual(f.pc.map, f.home.map)
    for (const [index, npc] of f.npcs.entries()) {
      assert.deepEqual([npc.base.location.x, npc.base.location.y], [63, 1 + index * 8]); assert.strictEqual(npc.map, f.geometries[index]!.map)
      assert.deepEqual(f.ais[index]!.snapshot(), f.before.ais[index])
    }
    for (const [key, value] of Object.entries(f.before.server)) assert.strictEqual((f.server as unknown as Record<string, unknown>)[key], value, key)
    for (const [key, value] of Object.entries(f.before.ledger)) assert.strictEqual(f.ledger[key], value, key)
    assert.deepEqual([...f.entities], f.before.entities); assert.deepEqual(f.scriptCounts(), [1, 1]); assert.deepEqual(f.hooks, [])
    if (world) assert.strictEqual(f.home.map.authorityWorld!.activeMap, f.home.map)
    f.unchangedHeldItem()
  })
}
