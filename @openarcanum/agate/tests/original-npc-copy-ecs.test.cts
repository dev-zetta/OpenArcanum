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
  const prepare = (extra: any = {}) => api.prepareOriginalNpcCopyEcs({ source: captured, map, manager, npc: entities[0], children: entities.slice(1),
    id: 'authority:generated:owned:1', birthTileWading: false, reviewSource: () => true, ...extra })
  return { input, captured, manager, map, entities, tiles, sectors, notifications, prepare, used }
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
