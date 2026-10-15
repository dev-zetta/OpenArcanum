// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'), Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'), { build } = await import('esbuild')
  const result = await build({ stdin: { contents: `export { default as Manager } from './shared/entity/Manager';
    export * from './server/authority/OriginalNpcCopyEcs';
    export {default as Ai,reviewGeneratedAiRegistry} from './server/authority/AuthorityAi';
    export {default as OriginalGenerator} from './server/authority/OriginalGenerator';`, resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'owned-npc-copy.ts' },
    bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false, external: ['electron', 'workerpool'] })
  const compiled = new Module(__filename + '.bundle.cjs', module); compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename); api = compiled.exports
})

function source() {
  // Independently authored source-shaped documents. No original payloads.
  const seedId = 'Owned/Sector/0/0/Npc/seed.json', types = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo']
  const prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058]
  const children = types.map((type, slot) => ({ sourceId: `Owned/source/${type}/child-${slot}.json`, sourceSha256: String(slot + 1).repeat(64),
    slots: slot === 2 ? { '1': { scriptId: null, flags: 3, counters: [4, 3, 2, 1] } } : {},
    raw: { Base: { type, prototype: prototypes[slot], location: slot === 6 ? [70, 17] : [12 + slot, 18], offset: [slot ? -slot * 2 : 0, slot * 3], flags: ['Inventory', 'Flat', 'NoBlock'] },
      Item: { parent: seedId, invLocation: slot === 0 ? 1006 : slot === 1 ? 1004 : slot - 2, flags: [] },
      Visual: { render: { flags: [] }, classes: { current: { type: 'Item', number: slot, frame: 0 } } },
      [type]: { flags: [], ...(type === 'Ammo' ? { quantity: 12 } : {}) } } }))
  return { profile: 'source-gaylin-generator-copy-v1', npc: { sourceId: seedId, sourceSha256: 'a'.repeat(64),
    slots: { '9': { scriptId: 'arcanum:2816', flags: 7, counters: [1, 2, 3, 4] }, '10': { scriptId: null, flags: 0, counters: [0, 0, 0, 0] } },
    raw: { Base: { type: 'Npc', prototype: 17139, location: [11, 17], offset: [0, 0], flags: ['Off', 'SeeThrough', 'ShootThrough', 'ProvidesCover', 'Invulnerable'] },
      Critter: { inventory: children.map((child, slot) => ({ id: child.sourceId, slot })), inventoryIndex: 7, inventorySource: 0, goldId: null,
        arrowsId: children[6]!.sourceId, bulletsId: null, powerCellsId: null, fuelId: null, flags: [],
        effectIds: [79, 330, 66], effectCauses: [2, 9, 0] },
      Npc: { flags: ['WaypointsDay', 'CheckWield', 'Generator', 'GeneratorRate1', 'GeneratorRate2'], generatorData: -1200603008,
        substituteInventoryId: 'Owned/source/Container/stock.json', standpointDay: [10, 16], standpointNight: [10, 15], waypoints: [] },
      Visual: { render: { flags: [] }, classes: { current: { type: 'Critter', number: 123, frame: 0, weapon: 'Bow' } } } } }, children }
}
async function world() {
  const input = source(), captured = api.captureOriginalNpcCopySource(input), events = new EventEmitter(), documents = new Map<string, any>()
  for (const member of [input.npc, ...input.children]) documents.set(String(member.raw.Base.prototype), member.raw)
  const manager = new api.Manager({ options: { headless: true }, events, assetLoader: { async loadJsonFile(key: string) { return structuredClone(documents.get(key)) } } })
  for (const key of documents.keys()) await manager.loadPrototype(key, key)
  const tiles = new Map<string, any>(), sectors = new Map<string, any>(), entities: any[] = []
  const sectorKey = (x: number, y: number) => `${Math.floor(x / 64)},${Math.floor(y / 64)}`
  const map = { id: 'Owned', world: { events }, entityManager: manager, width: 2, height: 1,
    getTile(x: number, y: number) { return tiles.get(`${x},${y}`) },
    getSectorFromLocation(location: any) { return sectors.get(sectorKey(location.x, location.y)) } }
  for (const [index, member] of [input.npc, ...input.children].entries()) {
    const entity = await manager.newEntity(`source-${index}`, structuredClone(member.raw)); entity.map = map; entity.sourcePath = member.sourceId
    entities.push(entity)
    const [x, y] = member.raw.Base.location, key = `${x},${y}`, tile = tiles.get(key) || { type: 'floor' }
    tiles.set(key, tile); (tile[entity.base.type] ||= {})[entity.id] = entity
    const sk = sectorKey(x, y), sector = sectors.get(sk) || { entities: new Map() }; sectors.set(sk, sector); sector.entities.set(entity.id, entity)
  }
  const notifications: any[] = [], used = () => Object.fromEntries(Object.entries(manager.poolStats()).map(([key, value]: any) => [key, value.used]))
  manager.messenger.listenTo(api.Manager.ENTITY_CREATED, (entity: any) => notifications.push(entity))
  const options = (extra: any = {}) => ({ source: captured, map, manager, npc: entities[0], children: entities.slice(1),
    id: 'authority:generated:owned:1', birthTileWading: false, reviewSource: () => true, ...extra })
  const prepare = (extra: any = {}) => api.prepareOriginalNpcCopyEcs(options(extra))
  const stage = (extra: any = {}) => api.stageOriginalNpcCopyEcs(options(extra))
  return { input, captured, manager, map, entities, tiles, sectors, notifications, prepare, stage, used, documents }
}

test('source capture owns every array and slot, and recapture retains the same content identity', () => {
  const input = source(), captured = api.captureOriginalNpcCopySource(input)
  input.npc.raw.Critter.effectIds[0] = 999; input.npc.slots[9]!.counters[0] = 200
  assert.deepEqual(captured.npc.raw.Critter.effectIds, [79, 330, 66]); assert.deepEqual(captured.npc.slots[9].counters, [1, 2, 3, 4])
  assert.equal(api.captureOriginalNpcCopySource(captured).identity, captured.identity)
  assert.ok(Object.isFrozen(captured.children[0].raw.Item)); assert.ok(Object.isFrozen(captured.npc.slots[9].counters))
})

test('the actual Manager stages eight independent objects and publishes only the complete graph', async () => {
  const w = await world(), base = w.used(), prepared = w.prepare()
  assert.equal(w.manager.entities.size, 8); assert.equal(w.notifications.length, 0)
  prepared.apply(); prepared.assertApplied()
  assert.equal(w.manager.entities.size, 16); assert.equal(w.notifications.length, 0)
  const npc = prepared.npc
  assert.equal(npc.base.flags.has('Off'), false); assert.equal(npc.base.flags.has('Invulnerable'), false)
  assert.equal(npc.base.flags.has('Dynamic'), true); assert.equal(npc.npc.flags.has('Generator'), false); assert.equal(npc.npc.flags.has('Generated'), true)
  assert.deepEqual(npc.npc.standpointDay.toArray(), [11, 17]); assert.deepEqual(npc.npc.standpointNight.toArray(), [11, 17])
  assert.equal(npc.critter.arrowsId, w.input.children[6]!.sourceId); assert.notEqual(npc.critter.arrowsId, prepared.children[6].sourcePath)
  assert.equal(npc.npc.substituteInventoryId, w.input.npc.raw.Npc.substituteInventoryId)
  assert.deepEqual(npc.critter.effectIds, [79, 330, 66]); assert.notEqual(npc.critter.effectIds, w.entities[0].critter.effectIds)
  for (const [slot, child] of prepared.children.entries()) {
    assert.equal(npc.critter.inventory[slot].id, child.sourcePath); assert.equal(child.item.parent, npc.sourcePath)
    assert.deepEqual(child.base.location.toArray(), w.input.children[slot]!.raw.Base.location)
    assert.deepEqual(child.base.offset.toArray(), w.input.children[slot]!.raw.Base.offset)
    assert.equal(child.item.invLocation, w.input.children[slot]!.raw.Item.invLocation); assert.ok(child.base.flags.has('Dynamic'))
  }
  assert.equal(w.map.getSectorFromLocation(prepared.children[6].base.location).entities.get(prepared.children[6].id), prepared.children[6])
  assert.deepEqual(prepared.attachments[0].slots[9], { scriptId: 'arcanum:2816', flags: 7, counters: [1, 2, 3, 4] })
  assert.deepEqual(prepared.attachments[3].slots[1], { scriptId: null, flags: 3, counters: [4, 3, 2, 1] })
  w.manager.messenger.listenTo(api.Manager.ENTITY_CREATED, () => { assert.equal(w.manager.entities.size, 16); prepared.assertApplied() })
  prepared.publish(); assert.equal(w.notifications.length, 8)
  assert.throws(() => prepared.rollback(), /published/); assert.throws(() => prepared.apply(), /consumed/)
  assert.ok(w.used().entity > base.entity); assert.ok(w.entities[0].base.flags.has('Off')); assert.ok(w.entities[0].npc.flags.has('Generator'))
})

test('rollback restores exact registries, tile buckets and pool counts, then releases every reserved ID', async () => {
  const w = await world(), pools = w.used(), registry = w.manager.entities, tiles = [...w.tiles.values()].map(tile => ({ tile, value: { ...tile } }))
  const prepared = w.prepare(); prepared.apply(); prepared.preflightRollback(); prepared.rollback(); prepared.discard()
  assert.equal(w.manager.entities, registry); assert.deepEqual(w.used(), pools); assert.equal(w.notifications.length, 0)
  for (const row of tiles) for (const key of Object.keys(row.value)) assert.equal(row.tile[key], row.value[key])
  const retry = w.prepare(); retry.discard(); assert.deepEqual(w.used(), pools)
  assert.throws(() => prepared.apply(), /consumed/)
})

test('a stale source parent rejects before registration, consumes the attempt and disposes the whole staged closure', async () => {
  const w = await world(), pools = w.used(), prepared = w.prepare(), parent = w.entities[3].item.parent
  w.entities[3].item.parent = 'wrong'
  assert.throws(() => prepared.apply(), /source closure/); assert.equal(w.manager.entities.size, 8); assert.deepEqual(w.used(), pools)
  w.entities[3].item.parent = parent
  assert.throws(() => prepared.apply(), /consumed/); assert.equal(w.notifications.length, 0)
})

test('late source review cannot replace a component while retaining identical projected values', async () => {
  const w = await world(), pools = w.used(), old = w.entities[0].npc
  assert.throws(() => w.prepare({ reviewSource: () => { w.entities[0].npc = Object.create(old); return true } }), /source closure/)
  w.entities[0].npc = old; assert.deepEqual(w.used(), pools); assert.equal(w.manager.entities.size, 8)
})

test('missing source geometry after partial allocation releases all components and IDs without notifications', async () => {
  const w = await world(), pools = w.used(), old = w.tiles.get('70,17')
  w.tiles.delete('70,17'); assert.throws(() => w.prepare(), /loaded tile/); assert.deepEqual(w.used(), pools); assert.equal(w.manager.entities.size, 8)
  w.tiles.set('70,17', old); const retry = w.prepare(); retry.discard(); assert.deepEqual(w.used(), pools)
})

test('source tile metadata determines Wading explicitly, while source art and child flags remain unchanged', async () => {
  const w = await world(), prepared = w.prepare({ birthTileWading: true })
  assert.ok(prepared.npc.base.flags.has('Wading')); assert.equal(w.entities[0].base.flags.has('Wading'), false)
  assert.equal(prepared.npc.visual.getCurrent().number, 123); assert.equal(prepared.npc.visual.getCurrent().weapon, 'Bow')
  assert.ok(prepared.children.every((child: any) => !child.base.flags.has('Wading'))); prepared.discard()
})

test('mutating the exposed lineage map cannot corrupt the internal graph or rollback', async () => {
  const w = await world(), prepared = w.prepare(), pools = w.used()
  prepared.sourceCopies.clear(); prepared.apply(); prepared.assertApplied(); prepared.rollback(); prepared.discard()
  assert.equal(w.manager.entities.size, 8); assert.ok(w.used().entity < pools.entity)
})

test('publication observer faults remain irreversible after a complete committed graph', async () => {
  const w = await world(), prepared = w.prepare()
  w.manager.messenger.listenTo(api.Manager.ENTITY_CREATED, () => { throw new Error('owned observer fault') })
  prepared.apply(); assert.throws(() => prepared.publish(), /owned observer fault/); prepared.assertApplied()
  assert.equal(w.manager.entities.size, 16); assert.throws(() => prepared.rollback(), /published/); assert.throws(() => prepared.discard(), /registered/)
})

for (const mode of ['replace', 'remove', 'lookup'] as const) test(`late geometry ${mode} rejects before registration and releases the staged closure`, async () => {
  const w = await world(), pools = w.used(), prepared = w.prepare()
  if (mode === 'replace') w.tiles.set('70,17', { type: 'floor' })
  else if (mode === 'remove') w.tiles.delete('70,17')
  else { const old = w.map.getTile; w.map.getTile = (x, y) => old(x, y) }
  assert.throws(() => prepared.apply(), /geometry was superseded/); assert.equal(w.manager.entities.size, 8)
  assert.deepEqual(w.used(), pools); assert.equal(w.notifications.length, 0)
})

test('loaded prototype component injection cannot add a Container capability to a copied NPC', async () => {
  const w = await world(), prototype = w.manager.prototypes.get('17139')
  prototype.loadComponents({ Container: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] } })
  const pools = w.used()
  assert.throws(() => w.prepare(), /source closure/); assert.deepEqual(w.used(), pools); assert.equal(w.manager.entities.size, 8)
})

test('loaded prototype-only fields cannot silently opt a copied NPC into an unreviewed capability', async () => {
  const w = await world(), prototype = w.manager.prototypes.get('17139')
  prototype.npc._originalData.conversationSupported = true
  const pools = w.used()
  assert.throws(() => w.prepare(), /source closure/); assert.deepEqual(w.used(), pools); assert.equal(w.manager.entities.size, 8)
})

test('direct prototype capability injection is rejected even without serialized prototype metadata', async () => {
  const w = await world(), prototype = w.manager.prototypes.get('17139')
  prototype.npc.conversationSupported = true
  const pools = w.used()
  assert.throws(() => w.prepare(), /source closure/); assert.deepEqual(w.used(), pools); assert.equal(w.manager.entities.size, 8)
})

test('an opaque prototype-named copy ID becomes an own tile member without changing the bucket prototype', async () => {
  const w = await world(), pools = w.used(), prepared = w.prepare({ id: '__proto__' })
  prepared.apply(); prepared.assertApplied()
  const bucket = w.map.getTile(11, 17).Npc
  assert.equal(Object.getPrototypeOf(bucket), Object.prototype); assert.equal(Object.hasOwn(bucket, '__proto__'), true)
  assert.equal(bucket.__proto__, prepared.npc)
  prepared.rollback(); prepared.discard(); assert.deepEqual(w.used(), pools)
  assert.equal(Object.hasOwn(w.map.getTile(11, 17).Npc, '__proto__'), false)
})

for (const [label, change] of [
  ['missing child', (f: any) => f.children.pop()],
  ['wrong cached arrows', (f: any) => f.npc.raw.Critter.arrowsId = f.children[0].sourceId],
  ['wrong parent', (f: any) => f.children[2].raw.Item.parent = 'wrong'],
  ['bad attachment counter', (f: any) => f.npc.slots[9].counters[0] = 256],
  ['source inventory regeneration', (f: any) => f.npc.raw.Critter.inventorySource = 5],
] as const) test(`unreviewed source closure rejects: ${label}`, () => {
  const f = source(); change(f); assert.throws(() => api.captureOriginalNpcCopySource(f), /Original NPC copy/)
})

function generator(w: Awaited<ReturnType<typeof world>>) {
  return new api.OriginalGenerator({ contentIdentity: w.captured.identity, sourceId: w.input.npc.sourceId, mapId: 'Owned', location: [11, 17],
    packedData: -1200603008, npcFlags: 0x680042 }, { clockGameMs: 0, nearestDistance: 30, concurrent: 0 })
}
function generatorContext(clockGameMs: number, visible = false) {
  return { clockGameMs, nearestDistance: 30, day: true, generatorDisabled: false,
    sourceRect: { x: 10, y: 10, width: 10, height: 20 }, viewports: [{ x: visible ? 0 : 100, y: visible ? 0 : 100, width: 50, height: 50 }],
    visibility: 'original-single-viewport' }
}

test('the native generator deadline and visibility gate compose with the actual eight-object ECS transaction', async () => {
  const w = await world(), service = generator(w), baseline = service.snapshot(), copies: any[] = []
  const host = { prepareBirth(birth: any, state: any) {
    const copy = w.prepare({ id: birth.id }); copies.push(copy)
    return { apply: () => copy.apply(), rollback: () => copy.rollback(), discard: () => copy.discard(), publish: () => copy.publish(),
      preflightRollback: () => copy.preflightRollback(), assertApplied(candidate: any) {
        copy.assertApplied(); assert.equal(w.manager.entities.size, 16); assert.equal(candidate.concurrent, 1)
        assert.equal(candidate.packedData, -1200603008, 'IgnoreTotal leaves source total zero')
        assert.equal(state.births[0].id, copy.npc.sourcePath)
      } }
  } }
  assert.equal(service.prepare(generatorContext(4999), host), null); assert.equal(copies.length, 0)
  const visible = service.prepare(generatorContext(5000, true), host)
  assert.equal(visible.gate.reason, 'visible'); visible.apply(); visible.publish(); assert.equal(copies.length, 0)
  assert.equal(service.snapshot().nextCheckGameMs, 3605000)
  const birth = service.prepare(generatorContext(3605000), host)
  assert.equal(w.manager.entities.size, 8); assert.equal(birth.birth.initialAiDueGameMs, 3610000)
  birth.apply(); assert.equal(service.snapshot().concurrent, 1); assert.equal(w.notifications.length, 0)
  birth.publish(); assert.equal(w.notifications.length, 8)
  const saturated = service.prepare(generatorContext(7205000), host)
  assert.equal(saturated.gate.reason, 'concurrent-limit'); saturated.apply(); saturated.publish(); assert.equal(copies.length, 1)
  const saved = service.snapshot(), fresh = await world(), restored = generator(fresh)
  const replay = fresh.prepare({ id: saved.births[0].id }); replay.apply(); replay.assertApplied()
  assert.equal(fresh.manager.entities.size - 8, saved.concurrent * 8, 'restore host validates the retained live closure before state restore')
  const restore = restored.prepareRestore(saved, 7205000); restore.apply(); replay.publish(); restore.publish()
  assert.deepEqual(restored.snapshot(), saved); assert.deepEqual(replay.children.map((child: any) => child.sourcePath), copies[0].children.map((child: any) => child.sourcePath))
  assert.equal(baseline.births.length, 0); assert.equal(w.entities[0].npc.generatorData, -1200603008)
})

test('a failed composed birth validation rolls back both generator state and actual ECS/pool reservations', async () => {
  const w = await world(), service = generator(w), state = service.snapshot(), pools = w.used()
  const prepared = service.prepare(generatorContext(5000), { prepareBirth(birth: any) {
    const copy = w.prepare({ id: birth.id })
    return { apply: () => copy.apply(), rollback: () => copy.rollback(), discard: () => copy.discard(),
      assertApplied() { copy.assertApplied(); throw new Error('owned late authority participant fault') } }
  } })
  assert.throws(() => prepared.apply(), /owned late authority participant fault/)
  assert.deepEqual(service.snapshot(), state); assert.deepEqual(w.used(), pools); assert.equal(w.manager.entities.size, 8); assert.equal(w.notifications.length, 0)
  const retry = service.prepare(generatorContext(5000), { prepareBirth(birth: any) {
    const copy = w.prepare({ id: birth.id })
    return { apply: () => copy.apply(), rollback: () => copy.rollback(), discard: () => copy.discard(), assertApplied: () => copy.assertApplied() }
  } })
  retry.apply(); retry.rollback(); assert.deepEqual(service.snapshot(), state); assert.deepEqual(w.used(), pools)
})

test('copy staging neither reads spatial services nor prepares a Manager registration', async () => {
  const w = await world(), registry = w.manager.entities, pools = w.used(), groups = w.manager.groups, dynamic = w.manager.dynamicEntities
  const groupMembers = [...groups].map(([id, group]: any) => [id, group.entities.map((entity: any) => entity.id)]), dirty = [...w.manager.dirtyEntities]
  w.map.getTile = () => { throw new Error('staging read geometry') }
  w.map.getSectorFromLocation = () => { throw new Error('staging read sector') }
  w.manager.prepareStagedEntities = () => { throw new Error('staging prepared registration') }
  const graph = w.stage(); graph.assertSource(); graph.assertInitial()
  assert.equal(graph.allocations.length, 8); assert.equal(graph.objects[0], graph.npc); assert.equal(graph.objects[7], graph.children[6])
  assert.equal(w.manager.entities, registry); assert.equal(w.manager.groups, groups); assert.equal(w.manager.dynamicEntities, dynamic); assert.equal(w.notifications.length, 0)
  assert.deepEqual([...groups].map(([id, group]: any) => [id, group.entities.map((entity: any) => entity.id)]), groupMembers); assert.deepEqual([...w.manager.dirtyEntities], dirty)
  assert.ok(Object.isFrozen(graph)); assert.ok(Object.isFrozen(graph.objects)); assert.ok(Object.isFrozen(graph.allocations)); assert.ok(Object.isFrozen(graph.attachments))
  assert.throws(() => graph.assertLineage(), /lineage/)
  const candidate = new Map([...registry, ...graph.objects.map((entity: any) => [entity.id, entity])]); graph.assertLineage(candidate)
  graph.discard(); graph.discard(); assert.deepEqual(w.used(), pools); assert.throws(() => graph.assertInitial(), /disposed/)
})

test('a staged NPC graph and Gold share one real Manager batch without ancestor-map replacement', async () => {
  const w = await world(), goldRaw = { Base: { type: 'Gold', prototype: 9076, location: [11, 17], offset: [0, 0], flags: ['Inventory', 'Dynamic'] },
    Item: { parent: null, invLocation: 0, flags: [] }, Gold: { quantity: 25 } }
  w.documents.set('9076', goldRaw); await w.manager.loadPrototype('9076', '9076')
  const pools = w.used(), original = w.manager.entities, graph = w.stage(), gold = w.manager.stageEntity('authority:gold:owned:1', goldRaw)
  gold.entity.sourcePath = gold.entity.id; gold.entity.map = w.map
  const batch = w.manager.prepareStagedEntities([...graph.allocations, gold]); graph.assertInitial(); graph.assertLineage(batch.entityRegistry)
  assert.equal(w.manager.entities, original); assert.equal(w.notifications.length, 0); batch.apply(); graph.assertLineage()
  assert.equal(w.manager.entities, batch.entityRegistry); assert.equal(w.manager.entities.size, 17)
  assert.equal(w.map.getTile(11, 17).Npc[graph.npc.id], undefined, 'the common host owns spatial placement')
  assert.throws(() => graph.discard(), /roll back/); assert.equal(graph.npc.components.length > 0, true)
  batch.preflight(); batch.rollback(); graph.discard(); gold.dispose()
  assert.equal(w.manager.entities, original); assert.deepEqual(w.used(), pools); assert.equal(w.notifications.length, 0)
  const again = w.stage(), nextGold = w.manager.stageEntity('authority:gold:owned:1', goldRaw); nextGold.entity.map = w.map; nextGold.entity.sourcePath = nextGold.entity.id
  const committed = w.manager.prepareStagedEntities([...again.allocations, nextGold])
  w.manager.messenger.listenTo(api.Manager.ENTITY_CREATED, () => { assert.equal(w.manager.entities, committed.entityRegistry); assert.equal(w.manager.entities.size, 17); again.assertLineage() })
  committed.apply(); committed.publish(); assert.equal(w.notifications.length, 9); assert.throws(() => again.discard(), /roll back/)
})

test('stable staged lineage allows authoritative mutable state while initial checks remain exact', async () => {
  const w = await world(), graph = w.stage(), batch = w.manager.prepareStagedEntities(graph.allocations)
  batch.apply(); graph.assertInitial(); graph.assertSource()
  graph.npc.base.flags.add('Off'); graph.npc.base.location.set([9, 13]); graph.npc.scriptOff = true
  graph.npc.critter.inventory = graph.npc.critter.inventory.slice(1); graph.npc.critter.inventoryIndex = 6
  graph.children[0].item.parent = null; graph.children[0].item.invLocation = 17; graph.children[6].ammo.quantity = 3
  graph.assertLineage(); graph.assertSource(); assert.throws(() => graph.assertInitial(), /copy graph/)
  assert.equal(graph.npc.critter.arrowsId, w.input.children[6].sourceId, 'lineage does not repair the original copied cache')
  batch.rollback(); graph.discard()
})

for (const [label, change] of [
  ['component identity', (graph: any) => { graph.children[2].item = Object.create(graph.children[2].item) }],
  ['canonical source identity', (graph: any) => { graph.children[0].sourcePath = 'private-other-item' }],
  ['prototype identity', (graph: any) => { graph.npc.base.prototype = 17140 }],
  ['runtime capability', (graph: any) => { graph.npc.npc.conversationSupported = true }],
] as const) test(`staged lineage rejects a replaced ${label}`, async () => {
  const w = await world(), graph = w.stage(), candidate = new Map([...w.manager.entities, ...graph.objects.map((entity: any) => [entity.id, entity])])
  change(graph); assert.throws(() => graph.assertLineage(candidate), /lineage/); graph.discard(); assert.equal(w.notifications.length, 0)
})

test('staged lineage rejects omitted or substituted members before a common registry applies', async () => {
  const w = await world(), graph = w.stage(), candidate = new Map([...w.manager.entities, ...graph.objects.map((entity: any) => [entity.id, entity])])
  const child = graph.children[4]; candidate.delete(child.id); assert.throws(() => graph.assertLineage(candidate), /lineage/)
  candidate.set(child.id, w.entities[5]); assert.throws(() => graph.assertLineage(candidate), /lineage/)
  candidate.set(child.id, child); graph.assertLineage(candidate); graph.discard()
})

test('partially registered graph disposal rejects before releasing any remaining reserved child', async () => {
  const w = await world(), pools = w.used(), graph = w.stage(), batch = w.manager.prepareStagedEntities([graph.allocations[0]])
  batch.apply(); const occupied = w.used(); assert.throws(() => graph.discard(), /roll back/); assert.deepEqual(w.used(), occupied)
  assert.equal(graph.children.every((child: any) => child.components.length > 0), true)
  batch.rollback(); graph.discard(); assert.deepEqual(w.used(), pools); assert.equal(w.notifications.length, 0)
})

test('late staged source validation faults and partial allocation collisions release every uncommitted object', async () => {
  const w = await world(), pools = w.used(), graph = w.stage()
  const parent = w.entities[3].item.parent; w.entities[3].item.parent = 'wrong'
  assert.throws(() => graph.assertSource(), /source closure/); assert.throws(() => graph.assertInitial(), /source closure/)
  graph.discard(); w.entities[3].item.parent = parent; assert.deepEqual(w.used(), pools)
  const occupiedId = 'authority:generated:owned:1#child:3'; w.manager.entities.set(occupiedId, w.entities[4])
  assert.throws(() => w.stage(), /already exists|duplicate|already reserved/i); w.manager.entities.delete(occupiedId)
  assert.deepEqual(w.used(), pools); assert.equal(w.notifications.length, 0)
})

async function aiWorld(w: Awaited<ReturnType<typeof world>>) {
  const raw = { Base: { type: 'Npc', prototype: 19000, location: [5, 5], offset: [0, 0], flags: [] },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] }, Npc: { flags: [], aiProfile: 'owned:patrol' } }
  w.documents.set('19000', raw); await w.manager.loadPrototype('19000', '19000')
  const actor = await w.manager.newEntity('owned-patrol', raw); actor.sourcePath = 'Owned/patrol'; actor.map = w.map
  const tile = { type: 'floor', Npc: { [actor.id]: actor } }; w.tiles.set('5,5', tile); w.sectors.get('0,0').entities.set(actor.id, actor)
  const ai = new api.Ai(w.map, { format: 'openarcanum-ai-profiles', version: 1, profiles: [{ id: 'owned:patrol', objectId: actor.sourcePath,
    home: [5, 5], waypoints: [[5, 5]], stepGameMs: 80, waypointWaitGameMs: 80, thinkGameMs: 80, leash: 4, switchMargin: 0.1, minCommitGameMs: 80 }] })
  const services = new Map([['Owned', ai]]), saved = api.Ai.snapshotWorld(services)
  w.notifications.length = 0 // The owned patrol is fixture setup, before birth observation.
  return { ai, services, saved, actor }
}
async function stageGold(w: Awaited<ReturnType<typeof world>>) {
  const raw = { Base: { type: 'Gold', prototype: 9076, location: [11, 17], offset: [0, 0], flags: ['Inventory', 'Dynamic'] },
    Item: { parent: null, invLocation: 0, flags: [] }, Gold: { quantity: 25 } }
  w.documents.set('9076', raw); await w.manager.loadPrototype('9076', '9076')
  const gold = w.manager.stageEntity('authority:gold:owned:1', raw); gold.entity.sourcePath = gold.entity.id; gold.entity.map = w.map; return gold
}

test('AI reviewed combined-registry capability accepts a real staged NPC/Gold batch without inventing brains', async () => {
  const w = await world(), f = await aiWorld(w), graph = w.stage(), gold = await stageGold(w)
  const batch = w.manager.prepareStagedEntities([...graph.allocations, gold]), registry = batch.entityRegistry
  const capability = api.reviewGeneratedAiRegistry(registry, [graph]), plan = api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, undefined, capability)
  assert.equal(capability.entityRegistry, registry); assert.ok(Object.isFrozen(capability)); assert.equal(plan.byMap.get('Owned').positions.size, 1)
  batch.apply(); plan.apply(); assert.deepEqual(api.Ai.snapshotWorld(f.services), f.saved); assert.deepEqual(api.Ai.managedNpcPlacements(f.services), [])
  assert.equal(f.ai.snapshots().some((row: any) => row.id === graph.npc.id), false)
  plan.rollback(); batch.rollback(); graph.discard(); gold.dispose(); assert.equal(w.notifications.length, 0)
})

test('AI retains strict legacy Gold-only registry checks without a generated capability', async () => {
  const w = await world(), f = await aiWorld(w), gold = await stageGold(w), graph = w.stage(), combined = w.manager.prepareStagedEntities(graph.allocations)
  assert.throws(() => api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, combined.entityRegistry), /pending Gold registry/)
  combined.rollback(); graph.discard()
  const goldBatch = w.manager.prepareStagedEntities([gold]), plan = api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, goldBatch.entityRegistry)
  goldBatch.apply(); plan.apply(); plan.rollback(); goldBatch.rollback(); gold.dispose(); assert.equal(w.notifications.length, 0)
})

test('AI rejects forged or alternate-Map generated capabilities before changing service state', async () => {
  const w = await world(), f = await aiWorld(w), graph = w.stage(), batch = w.manager.prepareStagedEntities(graph.allocations), registry = batch.entityRegistry
  const capability = api.reviewGeneratedAiRegistry(registry, [graph]), before = api.Ai.snapshotWorld(f.services)
  assert.throws(() => api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, undefined, { entityRegistry: registry }), /unreviewed/)
  assert.throws(() => api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, new Map(registry), capability), /mismatched/)
  assert.deepEqual(api.Ai.snapshotWorld(f.services), before); graph.discard()
})
test('AI registry capability pins complete Map contents at capture before checkpoint preparation', async () => {
  const w = await world(), f = await aiWorld(w), graph = w.stage(), batch = w.manager.prepareStagedEntities(graph.allocations)
  const capability = api.reviewGeneratedAiRegistry(batch.entityRegistry, [graph]), gold = await stageGold(w)
  batch.entityRegistry.set(gold.entity.id, gold.entity)
  assert.throws(() => api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, undefined, capability), /capability registry changed/)
  batch.entityRegistry.delete(gold.entity.id); graph.discard(); gold.dispose()
})

test('AI structural admission rejects duplicate/malformed graph members without invoking a callback', async () => {
  const w = await world(), f = await aiWorld(w), graph = w.stage(), registry = new Map([...w.manager.entities, ...graph.objects.map((entity: any) => [entity.id, entity])])
  let callbacks = 0
  const proof = { objects: graph.objects, assertLineage() { callbacks++; graph.assertLineage(registry) } }
  assert.throws(() => api.reviewGeneratedAiRegistry(registry, [proof, proof]), /member identity/); assert.equal(callbacks, 0)
  const malformed = { objects: [...graph.objects], assertLineage: proof.assertLineage }; [malformed.objects[1], malformed.objects[2]] = [malformed.objects[2], malformed.objects[1]]
  assert.throws(() => api.reviewGeneratedAiRegistry(registry, [malformed]), /member identity/); assert.equal(callbacks, 0)
  registry.set('unreviewed-item', { id: 'unreviewed-item', sourcePath: 'unreviewed-item', map: w.map, base: { type: 'Food', prototype: 10079 } })
  const capability = api.reviewGeneratedAiRegistry(registry, [proof])
  assert.throws(() => api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, undefined, capability), /pending generated registry/); assert.equal(callbacks, 0)
  registry.delete('unreviewed-item'); graph.discard()
})

test('AI reviewed registry captures lineage callbacks and supports already retained mutable graphs', async () => {
  const w = await world(), f = await aiWorld(w), graph = w.stage(), batch = w.manager.prepareStagedEntities(graph.allocations)
  batch.apply(); batch.publish(); graph.npc.base.flags.add('Off'); graph.npc.scriptOff = true; graph.children[6].ammo.quantity = 3
  let checked = 0
  const proof = { objects: graph.objects, assertLineage(registry: any) { checked++; graph.assertLineage(registry) } }
  const capability = api.reviewGeneratedAiRegistry(w.manager.entities, [proof]); proof.assertLineage = () => { throw new Error('replaced callback ran') }
  const plan = api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, undefined, capability)
  plan.apply(); plan.rollback(); assert.ok(checked >= 3); assert.deepEqual(api.Ai.snapshotWorld(f.services), f.saved)
})

test('AI generated lineage failure during apply leaves every preexisting brain untouched', async () => {
  const w = await world(), f = await aiWorld(w), graph = w.stage(), batch = w.manager.prepareStagedEntities(graph.allocations); let fail = false
  const capability = api.reviewGeneratedAiRegistry(batch.entityRegistry, [{ objects: graph.objects, assertLineage(registry: any) { graph.assertLineage(registry); if (fail) throw new Error('late source lineage fault') } }])
  const plan = api.Ai.prepareWorldRestore(f.services, f.saved, 0, undefined, undefined, capability), before = api.Ai.snapshotWorld(f.services)
  batch.apply(); fail = true; assert.throws(() => plan.apply(), /late source lineage/); assert.deepEqual(api.Ai.snapshotWorld(f.services), before)
  batch.rollback(); graph.discard()
})

for (const mutation of ['detached-original', 'final-map', 'generated-component'] as const) test(`AI rollback rejects ${mutation} supersession before brain restoration`, async () => {
  const w = await world(), f = await aiWorld(w), oldRegistry = w.manager.entities, graph = w.stage(), batch = w.manager.prepareStagedEntities(graph.allocations)
  const capability = api.reviewGeneratedAiRegistry(batch.entityRegistry, [graph]), saved = structuredClone(f.saved); saved.maps[0].state.clockMs = 8
  const plan = api.Ai.prepareWorldRestore(f.services, saved, 8, undefined, undefined, capability); batch.apply(); plan.apply(); const after = api.Ai.snapshotWorld(f.services)
  if (mutation === 'detached-original') oldRegistry.set('newer', f.actor)
  if (mutation === 'final-map') batch.entityRegistry.set('newer', f.actor)
  if (mutation === 'generated-component') graph.children[0].item = Object.create(graph.children[0].item)
  assert.throws(() => plan.rollback(), /registry|lineage/); assert.deepEqual(api.Ai.snapshotWorld(f.services), after)
})
