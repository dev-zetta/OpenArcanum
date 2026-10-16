// SPDX-License-Identifier: GPL-3.0-or-later
// Loader-branded authored native bytes, real ECS allocations, and the actual
// retained birth/currency coordinators. No mocked lineage or source permission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalMerchantInventoryFixture } = require('./fixtures/original-merchant-inventory.cts') as import('./fixtures/original-merchant-inventory.cts').OwnedOriginalMerchantInventoryFixtures
const { originalStartupFixture } = require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
const { originalInventoryRecipesFixture } = require('./fixtures/original-inventory-recipes.cts') as import('./fixtures/original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
let api: any
const sameRef = (actual: unknown, expected: unknown, label: string) => assert.ok(actual === expected, label)
before(async () => {
  const root = path.resolve(__dirname, '../../..'), { build } = await import('esbuild')
  const built = await build({ stdin: { contents: `export {default as OriginalMerchantInventoryHost} from './@openarcanum/agate/src/server/authority/OriginalMerchantInventoryHost';
    export * from './@openarcanum/agate/src/server/authority/OriginalMerchantInventoryContent';
    export * from './@openarcanum/agate/src/server/authority/OriginalGenerators';
    export * from './@openarcanum/agate/src/server/authority/OriginalInventorySources';
    export * from './@openarcanum/agate/src/server/authority/OriginalStartup';
    export * from './@openarcanum/agate/src/server/authority/OriginalInventoryRecipeContent';
    export {default as Manager} from './@openarcanum/agate/src/shared/entity/Manager';
    export {default as InventoryOwnership} from './@openarcanum/agate/src/server/authority/InventoryOwnership';
    export {default as AuthorityGold} from './@openarcanum/agate/src/server/authority/AuthorityGold';
    export {default as AuthorityItemLifecycle} from './@openarcanum/agate/src/server/authority/AuthorityItemLifecycle';
    export {default as AuthorityNpcBirths} from './@openarcanum/agate/src/server/authority/AuthorityNpcBirths';
    export {default as AuthorityItemBirths} from './@openarcanum/agate/src/server/authority/AuthorityItemBirths';
    export {default as AuthorityScripts} from './@openarcanum/agate/src/server/authority/AuthorityScripts';
    export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts';
    export * as social from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts';`, resolveDir: root, sourcefile: 'owned-merchant-inventory-host.ts' }, bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false, external: ['electron', 'workerpool'], loader: { '.glsl': 'text' } })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & { _compile(source: string, file: string): void }
  compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root); compiled._compile(built.outputFiles[0].text, compiled.filename); api = compiled.exports
})

async function fixture(t: import('node:test').TestContext, options: { runtimeInventoryProfile?: boolean; gold?: boolean; bindings?: boolean; nativeItems?: boolean } = {}) {
  const source = await originalMerchantInventoryFixture(api, { runtimeInventoryProfile: options.runtimeInventoryProfile !== false }), starter = originalStartupFixture(api), startup = await starter.load()
  const json = (filename: string) => JSON.parse(source.files.get(filename)!.toString('utf8'))
  const prototypeDocuments = new Map<string, any>()
  for (const row of [...source.generatorDocument.prototypes, ...source.descriptor.prototypes, source.stock.prototype,
    ...source.generatorDocument.reviewedUnlistedItems.map((row: any) => row.prototype)]) prototypeDocuments.set(String(row.prototypeId), json(row.runtime.path))
  prototypeDocuments.set('16086', { Base: { type: 'Pc', prototype: 16086, location: [3, 4], offset: [0, 0], flags: [] }, Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null }, Pc: { flags: [] } })
  const events = new EventEmitter(), manager = new api.Manager({ options: { headless: true }, events, assetLoader: { async loadJsonFile(id: string) { return structuredClone(prototypeDocuments.get(id)) } } })
  for (const id of prototypeDocuments.keys()) await manager.loadPrototype(id, id)
  const tiles = new Map<string, any>(), sectors = new Map<string, any>()
  const map: any = { id: 'Owned', width: 2, height: 2, entityManager: manager, world: { events }, isTileBlocked: () => false,
    getTile(x: number, y: number) { if (x < 0 || y < 0 || x >= 128 || y >= 128) return undefined; const key = `${x},${y}`; if (!tiles.has(key)) tiles.set(key, { type: 'floor' }); return tiles.get(key) },
    getSectorFromLocation(location: any) { const key = `${location.x >> 6},${location.y >> 6}`; if (!sectors.has(key)) sectors.set(key, { entities: new Map() }); return sectors.get(key) } }
  const attach = (entity: any, sourceId: string) => { entity.sourcePath = sourceId; entity.map = map; const tile = map.getTile(entity.base.location.x, entity.base.location.y); (tile[entity.base.type] ||= {})[entity.id] = entity; map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity); return entity }
  const sourceEntities = new Map<string, any>(), members = [source.generatorDocument.seed, ...source.generatorDocument.children,
    ...source.generatorDocument.reviewedUnlistedItems, source.stock, ...source.descriptor.stockItems]
  for (const row of members) sourceEntities.set(row.sourceId, attach(await manager.newEntity(row.sourceId, json(row.runtime.path)), row.sourceId))
  // Re-run the native loaders with real Manager registrations. The content
  // brand and every source definition come from verified binary source intake.
  source.reader.entities = sourceEntities
  source.reader.generator = await api.loadOriginalGenerators(source.generatorDocument, source.reader)
  source.reader.inventorySources = await api.loadOriginalInventorySources(source.inventoryDocument, source.reader)
  const content = await source.load(), generator = source.reader.generator
  const goldId = 'owned:original-starter-gold', clothingId = 'owned:original-starter-clothing'
  const actor = attach(await manager.newEntity('0', { Base: { prototype: 16086 }, Critter: { inventory: [{ id: goldId, slot: 0 }, { id: clothingId, slot: 1 }], inventoryIndex: 2, goldId } }), '16086.json')
  for (const template of Object.values(startup.templates) as any[]) { prototypeDocuments.set(String(template.prototypeId), structuredClone(template.raw)); await manager.loadPrototype(String(template.prototypeId), String(template.prototypeId)) }
  const starterItem = async (id: string, template: any, location: number) => {
    const raw = structuredClone(template.raw); raw.Base.location = [3, 4]; raw.Base.flags = [...raw.Base.flags, 'Inventory']; raw.Item.parent = actor.sourcePath; raw.Item.invLocation = location
    if (raw.Gold) raw.Gold.quantity = startup.content.goldQuantity
    return attach(await manager.newEntity(id, raw), id)
  }
  const starterGold = await starterItem(goldId, startup.templates.gold, 0), clothing = await starterItem(clothingId, startup.templates.clothing, 2)
  const quarantine = generator.reviewedUnlistedItems.map((row: any) => ({ entity: sourceEntities.get(row.sourceId), owner: sourceEntities.get(row.ownerId), review: () => api.matchesOriginalGeneratorDocument(sourceEntities.get(row.sourceId), row.raw) }))
  const ownership = new api.InventoryOwnership(map, actor, { inventorySources: source.reader.inventorySources, reviewedUnlistedItems: quarantine })
  let gold: any = null, births: any = null, itemBirths: any = null, recipeSource: ReturnType<typeof originalInventoryRecipesFixture> | null = null, catalog: any = null
  const maintenance: string[] = [], stageMaintenance = (id: string, draft: any) => draft.enlist({ apply() { maintenance.push(id) }, rollback() { maintenance.pop() } })
  const hostOptions = { content, generator, startup, ownership, gold: () => gold, sourceMember: (entity: any, universe?: any) => births?.sourceMember(entity, universe) ?? null,
    itemSourceMember: (entity: any, universe?: any) => itemBirths?.sourceMember(entity, universe) ?? null,
    pcCarryCapacity: () => 4000, npcCarryCapacity: () => 4000, stageNpcCheckWield: stageMaintenance }
  const host = new api.OriginalMerchantInventoryHost(hostOptions)
  if (options.bindings !== false) {
    ownership.bindIdentificationProfile((entity: any) => host.identificationSource(entity))
    ownership.bindOriginalItemGrid((entity: any) => host.itemGridSource(entity), (snapshot: any, records: any) => host.validateOwnership(snapshot, records))
  }
  const lifecycle = new api.AuthorityItemLifecycle({ ownership, reviewItem: (entity: any) => gold?.reviewGold(entity) === true || options.nativeItems === true && host.reviewNativeItem(entity), invokeHook: () => true, stageNpcCheckWield: stageMaintenance })
  if (options.gold !== false) gold = new api.AuthorityGold({ ownership, factory: manager, template: { basicPrototypeId: 9056, prototypeId: 9076, raw: startup.templates.gold.raw },
    existingIds: [goldId, content.initialStockGold.sourceId], recipientIds: [actor.sourcePath], cacheOwnerIds: [actor.sourcePath], insertionProfile: 'original-grid-v1', originalGrid: host.originalGrid,
    reviewAdditionalRecipient: (entity: any, universe: any) => host.reviewAdditionalRecipient(entity, universe), lifecycle: () => lifecycle, invokeHook: () => true })
  const resolver = { contentIdentity: 'owned-original-merchant-host', resolve(id: string) { return id === 'arcanum:2816' ? { id, name: 'Owned merchant attachment', realm: 'server', entryPoints: { 0: () => ({ kind: 'run-default' }) } } : undefined } }
  const scripts: import('../dist-types/server/authority/AuthorityScripts').default = Reflect.construct(api.AuthorityScripts, [map, actor, resolver, undefined, () => {}, undefined, undefined,
    { finalizeDraft(draft: any) { gold?.finalizeDraft(draft); ownership.finalizeDraft(draft) }, items: lifecycle, currency: gold }])
  for (const [id, slots] of Object.entries(generator.sourceBindings)) {
    const bindings = new Map<number, any>()
    for (const [slot, state] of Object.entries(slots as object) as [string, any][]) { bindings.set(Number(slot), structuredClone(state)); if (state.scriptId !== null) scripts.engine.registerAttachment(`${id}#${slot}`, state) }
    scripts.bindings.set(id, bindings)
  }
  births = new api.AuthorityNpcBirths({ content: generator, map, manager, npc: sourceEntities.get(generator.copySource.npc.sourceId), children: generator.copySource.children.map((row: any) => sourceEntities.get(row.sourceId)),
    ownership, scripts, clockGameMs: 0, nearestDistance: 0, reviewSource: () => api.matchesOriginalGeneratorDocument(sourceEntities.get(generator.copySource.npc.sourceId), generator.copySource.npc.raw) })
  if (options.nativeItems) {
    assert.ok(gold, 'the owned native profile shares the actual Gold transaction coordinator')
    recipeSource = originalInventoryRecipesFixture(api)
    // This authored source variant has an exact zero adjustment. Host tests do
    // not invent an actor aptitude result for the fixture's nonzero variant.
    for (const basic of recipeSource.basics) recipeSource.replacePrototype(basic, row => { row.fields.ITEM_MAGIC_WEIGHT_ADJ = 0 })
    recipeSource.replacePrototype(10057, row => { row.fields.OFFSET_X = 7; row.fields.OFFSET_Y = -4 })
    catalog = await recipeSource.load()
    for (const template of catalog.templates) {
      prototypeDocuments.set(String(template.prototypeId), structuredClone(template.sourceRaw))
      await manager.loadPrototype(String(template.prototypeId), String(template.prototypeId))
    }
    itemBirths = new api.AuthorityItemBirths({ ownership, factory: manager, catalog, transactions: gold.transactions })
    ownership.bindNativeItemProfile((entity: any) => host.reviewNativeItem(entity))
  }
  t.after(() => { scripts.dispose(); itemBirths?.clear(); gold?.clear(); births.dispose() })
  const birth = () => {
    const clock = scripts.engine.prepareAdvance(31.25); clock.commit(); clock.flushEffects()
    assert.equal(births.tick({ clockGameMs: 250, nearestDistance: 0, day: true, generatorDisabled: false, sourceRect: { x: 50, y: 50, width: 10, height: 20 }, viewports: [{ x: 100, y: 100, width: 50, height: 50 }], visibility: 'original-single-viewport' }), true)
    const npc = manager.entities.get(births.projection().objects[0].id), member = births.sourceMember(npc)
    assert.ok(member?.role === 'npc' && member.active, 'actual coordinator grants the source member')
    return member.graph
  }
  const prepare = (action: (draft: any) => void, late = false) => scripts.engine.prepareDraft((draft: any) => { action(draft); if (late) draft.enlist({ apply() { throw Error('owned late merchant host fault') }, rollback() {} }) })
  const state = () => ({ ownership: ownership.checkpointStates(), currency: gold?.checkpoint(), scripts: scripts.engine.snapshot(), births: births.snapshot(), ...(itemBirths ? { itemBirths: itemBirths.checkpoint() } : {}) })
  const item = (slot: number) => sourceEntities.get(content.fixedItems[slot].sourceId)
  return { source, content, generator, startup, manager, map, actor, starterGold, clothing, ownership, host, hostOptions, gold, lifecycle, scripts, births, birth, prepare, state, item, maintenance, recipeSource, catalog, itemBirths,
    invocation: { scriptId: 'owned:merchant-host', playerId: '0', triggererId: '0' } }
}

test('real source-branded host uses immutable ART/flags/locations and native weights for complete retained stock and startup items', async t => {
  const f = await fixture(t), food = f.item(1), initial = f.state(), source = f.content.fixedItems[1]
  api.assertOriginalMerchantInventoryContent(f.content)
  assert.equal(f.content.fixedItems.length, 28); assert.equal(f.content.copiedItems.length, 7); assert.equal(Object.isFrozen(source.raw.Item), true)
  assert.deepEqual(f.host.footprint(food), { columns: 2, rows: 2 }); assert.equal(f.host.itemGridSource(food), 2)
  assert.deepEqual(f.host.identificationSource(food), ['CanUseBox', 'NeedsTarget']); assert.equal(f.host.weight(food), 5)
  assert.equal(food.item.magicTechComplexity, -40, 'nonneutral source complexity does not invent a weight adjustment')
  assert.equal(f.host.weight(f.item(0)), 0); assert.equal(f.host.weight(f.starterGold), 0); assert.equal(f.host.weight(f.clothing), 40)
  assert.deepEqual(f.host.footprint(f.starterGold), { columns: 2, rows: 1 }); assert.deepEqual(f.host.footprint(f.clothing), { columns: 2, rows: 2 })
  assert.equal(f.host.itemGridSource(f.clothing), null); assert.equal(f.host.itemGridSource(f.item(0)), null)
  assert.equal(f.ownership.items.get(food.sourcePath).movable, false); assert.equal(f.ownership.canDrop(food.sourcePath), false); assert.equal(f.ownership.canDestroy(food.sourcePath), false)
  assert.deepEqual(f.state(), initial)
  assert.throws(() => new api.OriginalMerchantInventoryHost({ ...f.hostOptions, content: structuredClone(f.content) }), /uncaptured/)
})

test('same prototype and generated-looking names grant no source metadata or recipient permission', async t => {
  const f = await fixture(t), sourceChild = f.manager.entities.get(f.generator.copySource.children[2].sourceId), forged = f.manager.stageEntity('authority:generator:forged#child:2', { Base: { prototype: 10079, location: [10, 12] }, Item: { parent: null, invLocation: 0 } })
  try {
    forged.entity.sourcePath = forged.entity.id; forged.entity.map = f.map
    assert.equal(f.births.sourceMember(forged.entity), null); assert.equal(f.host.itemGridSource(forged.entity), null); assert.equal(f.host.identificationSource(forged.entity), null)
    assert.throws(() => f.host.footprint(forged.entity), /reviewed source footprint/)
    assert.equal(f.host.itemGridSource(sourceChild), null, 'source seed children do not borrow copied-child admission')
    assert.throws(() => f.host.reviewAdditionalRecipient(f.manager.entities.get(f.generator.copySource.npc.sourceId)), /active reviewed source lineage/)
  } finally { forged.dispose() }
  const goldCopy = f.manager.stageEntity('authority:gold:forged', structuredClone(f.startup.templates.gold.raw))
  try { goldCopy.entity.sourcePath = goldCopy.entity.id; goldCopy.entity.map = f.map; assert.equal(f.host.identificationSource(goldCopy.entity), null); assert.throws(() => f.host.footprint(goldCopy.entity), /outside the currency ledger/) }
  finally { goldCopy.dispose() }
})

test('fixed stock metadata pins exact allocations, components, registration and every retained source field', async t => {
  const f = await fixture(t), entity = f.item(1), item = entity.item, base = entity.base, prototype = entity.prototype, sourcePath = entity.sourcePath, id = entity.id
  const changes: [string, () => void, () => void][] = [
    ['item component', () => { entity.item = Object.create(item) }, () => { entity.item = item }],
    ['base component', () => { entity.base = Object.create(base) }, () => { entity.base = base }],
    ['prototype identity', () => { entity.prototype = {} }, () => { entity.prototype = prototype }],
    ['runtime registration', () => { f.manager.entities.set(id, Object.create(entity)) }, () => { f.manager.entities.set(id, entity) }],
    ['runtime ID', () => { entity.id = 'newer-id' }, () => { entity.id = id }],
    ['component closure', () => { entity.components.push(entity.components[0]) }, () => { entity.components.pop() }],
    ['parent', () => { item.parent = f.actor.sourcePath }, () => { item.parent = f.content.stockId }],
    ['retained scalar', () => { item.discipline = 99 }, () => { item.discipline = 7 }],
    ['source grid projection', () => { item.invLocation = 400 }, () => { item.invLocation = 2 }],
  ]
  for (const [label, mutate, undo] of changes) {
    mutate(); assert.throws(() => f.host.footprint(entity), /changed|differs|projection/, label); undo()
  }
  sameRef(entity.item, item, 'Item restored'); sameRef(entity.base, base, 'Base restored'); assert.equal(entity.sourcePath, sourcePath); f.ownership.validateCurrent()
  const flags = item.flags; flags.add('WontSell'); assert.throws(() => f.host.identificationSource(entity), /flag|identif|source/); flags.remove('WontSell')
  f.ownership.validateCurrent()
})

test('approved stock identification and arrangement preserve source metadata while stale and late commits remain atomic', async t => {
  const f = await fixture(t), entity = f.item(1), id = entity.sourcePath, item = entity.item, inventory = f.manager.entities.get(f.content.stockId).container.inventory, before = f.state()
  const tx = f.prepare(draft => {
    draft.random(1, 1000); f.ownership.identifyItems([id], draft); f.ownership.stageInventoryLocations(f.content.stockId, [{ id, inventoryLocation: 400 }], draft)
    assert.equal(item.invLocation, 2); assert.equal(item.flags.has('Identified'), false); assert.equal(f.host.itemGridSource(entity), 2)
  })
  tx.commit(); assert.equal(item.invLocation, 400); assert.equal(item.flags.has('Identified'), true)
  assert.equal(f.host.itemGridSource(entity), 2); assert.deepEqual(f.host.identificationSource(entity), ['CanUseBox', 'NeedsTarget']); assert.equal(f.host.weight(entity), 5)
  f.ownership.validateCurrent(); tx.rollback(); assert.deepEqual(f.state(), before); sameRef(f.manager.entities.get(f.content.stockId).container.inventory, inventory, 'rollback restores native owner array')
  const late = f.prepare(draft => { draft.random(1, 1000); f.ownership.stageInventoryLocations(f.content.stockId, [{ id, inventoryLocation: 400 }], draft) }, true)
  assert.throws(() => late.commit(), /late merchant host fault/); assert.deepEqual(f.state(), before)
  const stale = f.prepare(draft => f.ownership.stageInventoryLocations(f.content.stockId, [{ id, inventoryLocation: 400 }], draft)); item.discipline = 99
  assert.throws(() => stale.commit(), /changed|differ/); assert.equal(item.invLocation, 2); item.discipline = 7; assert.deepEqual(f.state(), before)
  const committed = f.prepare(draft => { draft.random(1, 1000); f.ownership.stageInventoryLocations(f.content.stockId, [{ id, inventoryLocation: 400 }], draft) }); committed.commit()
  const currentInventory = f.manager.entities.get(f.content.stockId).container.inventory, rng = f.scripts.engine.snapshot()
  item.discipline = 99
  assert.throws(() => committed.preflightRollback(), /changed|differ/); assert.throws(() => committed.rollback(), /changed|differ/)
  assert.equal(item.invLocation, 400); sameRef(f.manager.entities.get(f.content.stockId).container.inventory, currentInventory, 'stale source rollback preserves owner array'); assert.deepEqual(f.scripts.engine.snapshot(), rng)
  item.discipline = 7; committed.rollback(); assert.deepEqual(f.state(), before)
})

test('actual birth coordinator supplies exact copied-child source metadata and rejects source inventory rearrangement', async t => {
  const f = await fixture(t), graph = f.birth(), owner = graph.npc, child = graph.children[6], member = f.births.sourceMember(child)
  assert.ok(member?.graph === graph && member.role === 'item' && member.sourceId === f.generator.copySource.children[6].sourceId)
  assert.equal(child.ammo.quantity, 20); assert.equal(f.host.weight(child), 20); assert.deepEqual(f.host.footprint(child), { columns: 2, rows: 2 })
  assert.equal(f.host.itemGridSource(child), 8); assert.deepEqual(f.host.assertCopiedInventory(graph), { inventory: owner.critter.inventory, goldId: null })
  assert.equal(f.gold.recipientPile(owner.sourcePath), undefined); f.host.reviewAdditionalRecipient(owner)
  assert.equal(f.host.reviewNativeItem(graph.children[2]), false, 'copied source Food retains its separate equipment partition')
  const before = f.state()
  assert.throws(() => f.prepare(draft => f.ownership.stageInventoryLocations(owner.sourcePath, [{ id: child.sourcePath, inventoryLocation: 20 }], draft)), /selected source item, order or location changed/)
  assert.deepEqual(f.state(), before)
  child.item.parent = f.actor.sourcePath; assert.throws(() => f.host.assertCopiedInventory(graph), /source item|fields differ|ownership/); child.item.parent = owner.sourcePath
  f.ownership.validateCurrent()
})

test('actual native Gold enrollment and1143 sweep validate physical and same-draft copied inventories with retained stock exhaustion', async t => {
  const f = await fixture(t), graph = f.birth(), owner = graph.npc, initial = f.state(), sourceGold = f.item(0), stockInventory = f.manager.entities.get(f.content.stockId).container.inventory
  let pendingId = ''
  const tx = f.prepare(draft => {
    f.gold.stageRecipient(owner.sourcePath, draft); f.gold.transfer(f.content.stockId, owner.sourcePath, 1143, draft, f.invocation)
    pendingId = f.gold.recipientPile(owner.sourcePath, draft).id
    assert.equal(f.gold.amount(owner.sourcePath, draft), 1143); assert.equal(f.gold.amount(f.content.stockId, draft), 0)
    assert.equal(owner.critter.goldId, null); assert.equal(owner.critter.inventory.length, 7)
    assert.deepEqual(f.host.assertCopiedInventory(graph, draft), { inventory: owner.critter.inventory, goldId: null }, 'AI query returns physical state while separately validating the candidate')
  })
  tx.commit(); const pile = f.manager.entities.get(pendingId)
  assert.equal(f.gold.amount(owner.sourcePath), 1143); assert.equal(pile.gold.quantity, 1143); assert.equal(pile.item.invLocation, 20)
  assert.equal(owner.critter.goldId, pendingId); assert.equal(owner.critter.inventory.length, 8); assert.equal(owner.critter.inventory[7].slot, 7)
  assert.equal(f.ownership.isDestroyed(sourceGold.sourcePath), true); assert.equal(sourceGold.gold.quantity, 1143); assert.equal(f.host.weight(sourceGold), 0)
  assert.deepEqual(f.host.assertCopiedInventory(graph), { inventory: owner.critter.inventory, goldId: pendingId }); assert.deepEqual(f.maintenance, [owner.sourcePath])
  f.ownership.validateCurrent(); f.gold.validateCurrent(); tx.rollback(); assert.deepEqual(f.state(), initial)
  sameRef(f.manager.entities.get(f.content.stockId).container.inventory, stockInventory, 'sweep rollback restores source inventory reference'); assert.equal(f.manager.entities.has(pendingId), false)
})

test('a late actual Gold sweep fault restores source stock, copied cache, shared RNG and pooled allocations', async t => {
  const f = await fixture(t), graph = f.birth(), owner = graph.npc, before = f.state(), pool = Object.fromEntries(Object.entries(f.manager.poolStats()).map(([id, row]: any) => [id, row.used])), inventory = owner.critter.inventory
  const tx = f.prepare(draft => { draft.random(1, 1000); f.gold.stageRecipient(owner.sourcePath, draft); f.gold.transfer(f.content.stockId, owner.sourcePath, 1143, draft, f.invocation) }, true)
  assert.throws(() => tx.commit(), /late merchant host fault/); assert.deepEqual(f.state(), before); sameRef(owner.critter.inventory, inventory, 'late failure restores copied inventory')
  assert.equal(owner.critter.goldId, null); assert.deepEqual(Object.fromEntries(Object.entries(f.manager.poolStats()).map(([id, row]: any) => [id, row.used])), pool); assert.deepEqual(f.maintenance, [])
})

test('captured fixed Food, Generic and Written retain exact source metadata through native drop, insertion and tombstone rollback', async t => {
  for (const slot of [1, 26, 27]) {
    const f = await fixture(t, { nativeItems: true }), entity = f.item(slot), id = entity.sourcePath, before = f.state(), stock = f.manager.entities.get(f.content.stockId), inventory = stock.container.inventory,
      originalGrid = f.content.fixedItems[slot].barter.inventoryLocation
    assert.equal(f.host.reviewNativeItem(entity), true); assert.equal(f.ownership.items.get(id).nativeItem, true)
    const dropAction = (draft: any) => {
      const token = f.lifecycle.forceRemove(id, f.content.stockId, draft, f.invocation)
      f.ownership.finishDrop(id, token, { mapId: 'Owned', location: [24, 25] }, draft)
      assert.equal(entity.item.parent, f.content.stockId, 'candidate drop leaves the live source untouched')
      assert.equal(f.host.itemGridSource(entity), originalGrid)
    }
    const drop = f.prepare(dropAction)
    drop.commit()
    assert.equal(entity.item.parent, null); assert.equal(entity.item.invLocation, -1); assert.equal(entity.base.flags.has('Inventory'), false)
    assert.deepEqual([entity.base.location.x, entity.base.location.y, entity.base.offset.x, entity.base.offset.y], [24, 25, 0, 0])
    assert.equal(f.host.reviewNativeItem(entity), true); assert.equal(f.host.itemGridSource(entity), originalGrid)
    assert.deepEqual(f.host.footprint(entity), { columns: 2, rows: 2 }); assert.equal(f.host.weight(entity), 5)
    drop.rollback(); assert.deepEqual(f.state(), before)
    sameRef(stock.container.inventory, inventory, 'drop rollback restores the exact stock inventory array')
    f.prepare(dropAction).commit(); const dropped = f.state()
    const heldAction = (draft: any) => { f.ownership.stageItemInsertion(id, f.actor.sourcePath, 20, draft); f.ownership.identifyItems([id], draft) }
    const held = f.prepare(heldAction)
    held.commit()
    assert.equal(entity.item.parent, f.actor.sourcePath); assert.equal(entity.item.invLocation, 20); assert.equal(entity.base.flags.has('Inventory'), true)
    assert.deepEqual([entity.base.location.x, entity.base.location.y], [24, 25], 'normal insertion preserves the captured native held pose')
    assert.equal(entity.item.flags.has('Identified'), true); assert.deepEqual(f.host.identificationSource(entity), ['CanUseBox', 'NeedsTarget'])
    assert.equal(f.host.itemGridSource(entity), originalGrid); assert.equal(f.host.reviewNativeItem(entity), true)
    held.rollback(); assert.deepEqual(f.state(), dropped)
    f.prepare(heldAction).commit(); const carried = f.state()
    const dead = f.prepare(draft => f.lifecycle.destroy(id, draft, f.invocation)); dead.commit()
    assert.equal(entity.base.flags.has('Destroyed'), true); assert.equal(entity.base.flags.has('Inventory'), false); assert.equal(entity.item.parent, null)
    assert.deepEqual([entity.base.location.x, entity.base.location.y], [3, 4]); assert.equal(f.host.reviewNativeItem(entity), true)
    assert.equal(f.host.weight(entity), 5); assert.deepEqual(f.host.footprint(entity), { columns: 2, rows: 2 }); f.ownership.validateCurrent()
    dead.rollback(); assert.deepEqual(f.state(), carried)
  }
})

test('enrolled stock source validation rejects physical parent, pose, flag and inherited-field edits rather than normalizing them', async t => {
  const f = await fixture(t, { nativeItems: true }), entity = f.item(1), before = f.state(), item = entity.item, base = entity.base,
    inheritedItem = Reflect.get(item, '_prototype'), inheritedData = Reflect.get(inheritedItem, '_originalData'),
    parent = item.parent, locationX = base.location.x, offsetX = base.offset.x, grid = item.invLocation
  const preserve = (object: object, key: string) => { const descriptor = Object.getOwnPropertyDescriptor(object, key); return () => { if (descriptor) Object.defineProperty(object, key, descriptor); else Reflect.deleteProperty(object, key) } }
  const ownTransfer = preserve(item, 'groundTransferSupported'), inheritedTransfer = preserve(inheritedItem, 'groundTransferSupported'), inheritedTransferData = preserve(inheritedData, 'groundTransferSupported')
  const changes: [string, () => void, () => void][] = [
    ['parent', () => { item.parent = f.actor.sourcePath }, () => { item.parent = parent }],
    ['pose', () => { base.location.x = locationX + 1 }, () => { base.location.x = locationX }],
    ['offset', () => { base.offset.x = offsetX + 1 }, () => { base.offset.x = offsetX }],
    ['grid', () => { item.invLocation = grid + 20 }, () => { item.invLocation = grid }],
    ['base flag', () => { base.flags.add('Destroyed') }, () => { base.flags.remove('Destroyed') }],
    ['unproved serialized key', () => { item.groundTransferSupported = true }, ownTransfer],
    ['unproved inherited serialized key', () => { inheritedData.groundTransferSupported = true; inheritedItem.groundTransferSupported = true }, () => { inheritedTransferData(); inheritedTransfer() }],
  ]
  for (const [label, change, restore] of changes) {
    change(); assert.throws(() => f.host.reviewNativeItem(entity), /changed|differ|projection|source/i, label)
    assert.throws(() => f.ownership.validateCurrent(), /changed|differ|projection|source|parent|identity/i, label)
    restore(); assert.equal(f.host.reviewNativeItem(entity), true); f.ownership.validateCurrent()
  }
  assert.deepEqual(f.state(), before)
  assert.equal(f.host.reviewNativeItem(f.clothing), false, 'starting armor has no native ordinary-item source permission')
})

test('source5 Food, Written and Generic births provide exact metadata while pending, held and destroyed', async t => {
  const f = await fixture(t, { nativeItems: true }), ids: string[] = []
  const born = f.prepare(draft => {
    for (const [index, basic] of [10057, 14062, 15065].entries()) {
      const id = f.itemBirths.create(basic, 'Owned', [70 + index, 71], draft), entity = f.ownership.itemView(id, draft).entity
      ids.push(id); assert.equal(f.host.reviewNativeItem(entity), true)
      assert.deepEqual(f.host.footprint(entity), { columns: 2, rows: 2 }); assert.equal(f.host.weight(entity), 9)
      assert.equal(f.host.itemGridSource(entity), 0); assert.deepEqual(f.host.identificationSource(entity), ['CanUseBox', 'NeedsTarget'])
      assert.equal(f.manager.entities.has(id), false, 'pending source metadata does not publish an allocation')
      f.ownership.stageItemInsertion(id, f.actor.sourcePath, 20 + index * 2, draft)
      f.ownership.identifyItems([id], draft)
    }
  })
  born.commit()
  const entities = ids.map(id => f.manager.entities.get(id)), [food, written, generic] = entities
  assert.deepEqual(entities.map(entity => entity.base.type), ['Food', 'Written', 'Generic'])
  assert.deepEqual([food.base.offset.x, food.base.offset.y], [7, -4]); assert.equal(written.written.textStartLine, 61); assert.equal(generic.generic.usageCountRemaining, 8)
  for (const entity of entities) {
    assert.equal(entity.item.parent, f.actor.sourcePath); assert.equal(entity.base.flags.has('Inventory'), true); assert.equal(entity.item.flags.has('Identified'), true)
    assert.equal(f.host.reviewNativeItem(entity), true); assert.equal(f.host.itemGridSource(entity), 0); assert.equal(f.host.weight(entity), 9)
    f.itemBirths.sourceMember(entity).assertCurrent()
  }
  const held = f.state()
  const dead = f.prepare(draft => { for (const id of ids) f.lifecycle.destroy(id, draft, f.invocation) }); dead.commit()
  for (const entity of entities) {
    assert.equal(entity.item.parent, null); assert.equal(entity.base.flags.has('Destroyed'), true)
    assert.equal(f.host.reviewNativeItem(entity), true); assert.equal(f.host.itemGridSource(entity), 0); assert.equal(f.host.weight(entity), 9)
  }
  f.ownership.validateCurrent(); dead.rollback(); assert.deepEqual(f.state(), held)
})

test('rejected actual source5 birth revokes its witness and same-prototype allocations receive no native permission', async t => {
  const f = await fixture(t, { nativeItems: true }), before = f.state()
  let rejected: any, witness: any
  const failed = f.prepare(draft => {
    const id = f.itemBirths.create(10057, 'Owned', [70, 71], draft)
    rejected = f.ownership.itemView(id, draft).entity; witness = f.itemBirths.sourceMember(rejected)
    assert.equal(f.host.reviewNativeItem(rejected), true)
  }, true)
  assert.throws(() => failed.commit(), /late merchant host fault/); assert.deepEqual(f.state(), before)
  assert.throws(() => witness.assertCurrent(), /revoked|superseded|witness|allocation/i); assert.equal(f.host.reviewNativeItem(rejected), false)
  const retry = f.prepare(draft => {
    const id = f.itemBirths.create(10057, 'Owned', [70, 71], draft), entity = f.ownership.itemView(id, draft).entity
    assert.equal(f.host.reviewNativeItem(entity), true); assert.equal(f.host.weight(entity), 9)
    assert.throws(() => witness.assertCurrent(), /revoked|superseded|witness|allocation/i)
  })
  retry.commit(); const live = f.manager.entities.get('authority:item:1')
  const forged = f.manager.stageEntity('authority:item:forged', structuredClone(f.catalog.templates[0].sourceRaw))
  try {
    forged.entity.sourcePath = forged.entity.id; forged.entity.map = f.map
    assert.equal(f.host.reviewNativeItem(forged.entity), false); assert.equal(f.host.itemGridSource(forged.entity), null); assert.equal(f.host.identificationSource(forged.entity), null)
    assert.throws(() => f.host.footprint(forged.entity), /reviewed source footprint/)
  } finally { forged.dispose() }
  const parent = live.item.parent; live.item.parent = f.actor.sourcePath
  assert.throws(() => f.host.reviewNativeItem(live), /fields|source|projection/i); live.item.parent = parent
  const discipline = live.item.discipline; live.item.discipline = 123
  assert.throws(() => f.host.weight(live), /fields|source|projection/i); live.item.discipline = discipline
  f.ownership.validateCurrent(); retry.rollback(); assert.deepEqual(f.state(), before)
})
