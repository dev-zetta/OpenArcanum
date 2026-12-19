// SPDX-License-Identifier: GPL-3.0-or-later
// Loader-branded authored native bytes, real ECS allocations, and the actual
// retained birth/currency coordinators. No mocked lineage or source permission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalMerchantInventoryFixture } =
  require('./fixtures/original-merchant-inventory.cts') as import('./fixtures/original-merchant-inventory.cts').OwnedOriginalMerchantInventoryFixtures
const { originalStartupFixture } =
  require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
const { originalInventoryRecipesFixture } =
  require('./fixtures/original-inventory-recipes.cts') as import('./fixtures/original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
const { originalItemBirthTerrainFixture } =
  require('./fixtures/original-item-birth-terrain.cts') as import('./fixtures/original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
let api: any
const sameRef = (actual: unknown, expected: unknown, label: string) => assert.ok(actual === expected, label)
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as OriginalMerchantInventoryHost,cloneImmutableSourceDocument as testCloneMerchantSourceDocument,enrollImmutableMerchantSourceDocuments as testEnrollMerchantSourceDocuments,testHasMerchantSourceBytes,readOriginalMerchantSourceCopyDiagnostics} from './@openarcanum/agate/src/server/authority/OriginalMerchantInventoryHost';
    export * from './@openarcanum/agate/src/server/authority/OriginalMerchantInventoryContent';
    export * from './@openarcanum/agate/src/server/authority/OriginalGenerators';
    export * from './@openarcanum/agate/src/server/authority/OriginalInventorySources';
    export * from './@openarcanum/agate/src/server/authority/OriginalStartup';
    export {originalStartingInventoryEcsItemMatches,createOriginalStartingInventoryEcsHost,originalStartingInventoryAllocationMember} from './@openarcanum/agate/src/server/authority/OriginalStartingInventoryEcs';
    export {default as OriginalStartingInventory} from './@openarcanum/agate/src/server/authority/OriginalStartingInventory';
    export * from './@openarcanum/agate/src/server/authority/OriginalInventoryRecipeContent';
    export * from './@openarcanum/agate/src/server/authority/OriginalItemBirthTerrain';
    export * from './@openarcanum/agate/src/server/trade/OriginalInventoryGrid';
    export {default as Manager} from './@openarcanum/agate/src/shared/entity/Manager';
    export {default as InventoryOwnership} from './@openarcanum/agate/src/server/authority/InventoryOwnership';
    export {default as AuthorityGold} from './@openarcanum/agate/src/server/authority/AuthorityGold';
    export {default as AuthorityItemLifecycle} from './@openarcanum/agate/src/server/authority/AuthorityItemLifecycle';
    export {default as AuthorityNpcBirths} from './@openarcanum/agate/src/server/authority/AuthorityNpcBirths';
    export {default as AuthorityItemBirths} from './@openarcanum/agate/src/server/authority/AuthorityItemBirths';
    export {default as AuthorityWholeItemTransfer} from './@openarcanum/agate/src/server/authority/AuthorityWholeItemTransfer';
    export {default as AuthoritySectorPlacement} from './@openarcanum/agate/src/server/authority/AuthoritySectorPlacement';
    export {default as AuthorityScripts} from './@openarcanum/agate/src/server/authority/AuthorityScripts';
    export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts';
    export * as social from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts';`,
      resolveDir: root,
      sourcefile: 'owned-merchant-inventory-host.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
    plugins: [
      {
        name: 'test-only-private-merchant-clone',
        setup(plugin) {
          plugin.onLoad({ filter: /[/\\]OriginalMerchantInventoryHost\.ts$/ }, async args => ({
            loader: 'ts',
            contents:
              (await (await import('node:fs/promises')).readFile(args.path, 'utf8')) +
              `\nexport {cloneImmutableSourceDocument,enrollImmutableMerchantSourceDocuments};\nexport function testHasMerchantSourceBytes(raw:object):boolean{return !!merchantSourceApply(merchantSourceWeakGet,merchantSourceBytes,[raw])}\n`,
          }))
        },
      },
    ],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

async function fixture(
  t: import('node:test').TestContext,
  options: {
    runtimeInventoryProfile?: boolean
    gold?: boolean
    bindings?: boolean
    nativeItems?: boolean
    stockRecipient?: boolean
    weights?: boolean
    genuineStartup?: boolean
    pcCapacity?: () => number | null
    recipeComplexity?: number
    recipeHealth?: readonly [number, number, number]
    recipeItemFlags?: number
  } = {},
) {
  const source = await originalMerchantInventoryFixture(api, {
      runtimeInventoryProfile: options.runtimeInventoryProfile !== false,
    }),
    starter = originalStartupFixture(api),
    startup = await starter.load()
  const json = (filename: string) => JSON.parse(source.files.get(filename)!.toString('utf8'))
  const prototypeDocuments = new Map<string, any>()
  for (const row of [
    ...source.generatorDocument.prototypes,
    ...source.descriptor.prototypes,
    source.stock.prototype,
    ...source.generatorDocument.reviewedUnlistedItems.map((row: any) => row.prototype),
  ])
    prototypeDocuments.set(String(row.prototypeId), json(row.runtime.path))
  prototypeDocuments.set('16086', {
    Base: { type: 'Pc', prototype: 16086, location: [3, 4], offset: [0, 0], flags: [] },
    Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null },
    Pc: { flags: [], background: 0 },
  })
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(prototypeDocuments.get(id))
        },
      },
    })
  for (const id of prototypeDocuments.keys()) await manager.loadPrototype(id, id)
  const tiles = new Map<string, any>(),
    sectors = new Map<string, any>()
  const map: any = {
    id: 'Owned',
    width: 2,
    height: 2,
    entityManager: manager,
    world: { events },
    isTileBlocked: () => false,
    getTile(x: number, y: number) {
      if (x < 0 || y < 0 || x >= 128 || y >= 128) return undefined
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
      return tiles.get(key)
    },
    getSectorFromLocation(location: any) {
      const key = `${location.x >> 6},${location.y >> 6}`
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)
    },
  }
  const attach = (entity: any, sourceId: string) => {
    entity.sourcePath = sourceId
    entity.map = map
    const tile = map.getTile(entity.base.location.x, entity.base.location.y)
    ;(tile[entity.base.type] ||= {})[entity.id] = entity
    map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
    return entity
  }
  const sourceEntities = new Map<string, any>(),
    members = [
      source.generatorDocument.seed,
      ...source.generatorDocument.children,
      ...source.generatorDocument.reviewedUnlistedItems,
      source.stock,
      ...source.descriptor.stockItems,
    ]
  for (const row of members)
    sourceEntities.set(
      row.sourceId,
      attach(await manager.newEntity(row.sourceId, json(row.runtime.path)), row.sourceId),
    )
  // Re-run the native loaders with real Manager registrations. The content
  // brand and every source definition come from verified binary source intake.
  source.reader.entities = sourceEntities
  source.reader.generator = await api.loadOriginalGenerators(source.generatorDocument, source.reader)
  source.reader.inventorySources = await api.loadOriginalInventorySources(source.inventoryDocument, source.reader)
  const content = await source.load(),
    generator = source.reader.generator
  let goldId = 'owned:original-starter-gold',
    clothingId = 'owned:original-starter-clothing'
  const actor = attach(
    await manager.newEntity('0', {
      Base: { prototype: 16086 },
      Critter: {
        inventory: options.genuineStartup
          ? []
          : [
              { id: goldId, slot: 0 },
              { id: clothingId, slot: 1 },
            ],
        inventoryIndex: options.genuineStartup ? 0 : 2,
        goldId: options.genuineStartup ? null : goldId,
      },
    }),
    '16086.json',
  )
  for (const template of Object.values(startup.templates) as any[]) {
    prototypeDocuments.set(String(template.prototypeId), structuredClone(template.raw))
    await manager.loadPrototype(String(template.prototypeId), String(template.prototypeId))
  }
  const starterItem = async (id: string, template: any, location: number) => {
    const raw = structuredClone(template.raw)
    raw.Base.location = [3, 4]
    raw.Base.flags = [...raw.Base.flags, 'Inventory']
    raw.Item.parent = actor.sourcePath
    raw.Item.invLocation = location
    if (raw.Gold) raw.Gold.quantity = startup.content.goldQuantity
    return attach(await manager.newEntity(id, raw), id)
  }
  let starterGold: any, clothing: any
  if (options.genuineStartup) {
    const initializer = new api.OriginalStartingInventory(startup.content),
      prepared = initializer.prepare(
        api.createOriginalStartingInventoryEcsHost({
          actor,
          manager,
          content: startup.content,
          templates: startup.templates,
          carryCapacity: 4000,
        }),
      )
    prepared.apply()
    prepared.publish()
    goldId = prepared.marker.goldId
    clothingId = prepared.marker.clothingId
    starterGold = manager.entities.get(goldId)
    clothing = manager.entities.get(clothingId)
  } else {
    starterGold = await starterItem(goldId, startup.templates.gold, 0)
    clothing = await starterItem(clothingId, startup.templates.clothing, 2)
  }
  const quarantine = generator.reviewedUnlistedItems.map((row: any) => ({
    entity: sourceEntities.get(row.sourceId),
    owner: sourceEntities.get(row.ownerId),
    review: () => api.matchesOriginalGeneratorDocument(sourceEntities.get(row.sourceId), row.raw),
  }))
  const capacity = options.pcCapacity ?? (() => 4000)
  const ownership = new api.InventoryOwnership(map, actor, {
    inventorySources: source.reader.inventorySources,
    reviewedUnlistedItems: quarantine,
    ...(options.weights
      ? {
          getCarryCapacity: capacity,
          reviewedCarriedArmor: [
            {
              id: clothingId,
              source: startup.content.clothing,
              review: (entity: any) =>
                entity === clothing && api.originalStartingInventoryEcsItemMatches(entity, startup.templates.clothing),
            },
          ],
        }
      : {}),
  })
  let gold: any = null,
    births: any = null,
    itemBirths: any = null,
    recipeSource: ReturnType<typeof originalInventoryRecipesFixture> | null = null,
    catalog: any = null
  const maintenance: string[] = [],
    stageMaintenance = (id: string, draft: any) =>
      draft.enlist({
        apply() {
          maintenance.push(id)
        },
        rollback() {
          maintenance.pop()
        },
      })
  const hostOptions = {
    content,
    generator,
    startup,
    ownership,
    gold: () => gold,
    sourceMember: (entity: any, universe?: any) => births?.sourceMember(entity, universe) ?? null,
    itemSourceMember: (entity: any, universe?: any) => itemBirths?.sourceMember(entity, universe) ?? null,
    pcCarryCapacity: capacity,
    npcCarryCapacity: () => 4000,
    stageNpcCheckWield: stageMaintenance,
  }
  const host = new api.OriginalMerchantInventoryHost(hostOptions)
  if (options.bindings !== false) {
    ownership.bindIdentificationProfile((entity: any) => host.identificationSource(entity))
    ownership.bindOriginalItemGrid(
      (entity: any) => host.itemGridSource(entity),
      (snapshot: any, records: any) => host.validateOwnership(snapshot, records),
    )
  }
  const lifecycle = new api.AuthorityItemLifecycle({
    ownership,
    reviewItem: (entity: any) =>
      gold?.reviewGold(entity) === true || (options.nativeItems === true && host.reviewNativeItem(entity)),
    invokeHook: () => true,
    stageNpcCheckWield: stageMaintenance,
  })
  const terrain = originalItemBirthTerrainFixture(api)
  if (options.gold !== false)
    gold = new api.AuthorityGold({
      ownership,
      factory: manager,
      template: { basicPrototypeId: 9056, prototypeId: 9076, raw: startup.templates.gold.raw },
      existingIds: [goldId, content.initialStockGold.sourceId],
      recipientIds: [actor.sourcePath, ...(options.stockRecipient ? [content.stockId] : [])],
      cacheOwnerIds: [actor.sourcePath],
      insertionProfile: 'original-grid-v1',
      originalGrid: host.originalGrid,
      terrainAt: terrain.terrainAt,
      reviewAdditionalRecipient: (entity: any, universe: any) => host.reviewAdditionalRecipient(entity, universe),
      lifecycle: () => lifecycle,
      invokeHook: () => true,
    })
  const resolver = {
    contentIdentity: 'owned-original-merchant-host',
    resolve(id: string) {
      return id === 'arcanum:2816'
        ? {
            id,
            name: 'Owned merchant attachment',
            realm: 'server',
            entryPoints: { 0: () => ({ kind: 'run-default' }) },
          }
        : undefined
    },
  }
  const scripts: import('../dist-types/server/authority/AuthorityScripts').default = Reflect.construct(
    api.AuthorityScripts,
    [
      map,
      actor,
      resolver,
      undefined,
      () => {},
      undefined,
      undefined,
      {
        finalizeDraft(draft: any) {
          gold?.finalizeDraft(draft)
          ownership.finalizeDraft(draft)
        },
        items: lifecycle,
        currency: gold,
        // Match the actual Server's item resolver: pending currency/source5
        // allocations are owned by the same genuine draft, before registration.
        // Nonitems still fall through to AuthorityScripts' NPC/source registry.
        itemObject(id: string, draft?: any) {
          if (itemBirths?.isActive(id, draft) === false) return null
          const view = ownership.itemView(id, draft)
          return view
            ? {
                id,
                type: view.entity.base.type,
                prototype: view.entity.base.prototype,
                ...(view.map.id ? { mapId: view.map.id } : {}),
                location: [...view.location],
              }
            : null
        },
      },
    ],
  )
  for (const [id, slots] of Object.entries(generator.sourceBindings)) {
    const bindings = new Map<number, any>()
    for (const [slot, state] of Object.entries(slots as object) as [string, any][]) {
      bindings.set(Number(slot), structuredClone(state))
      if (state.scriptId !== null) scripts.engine.registerAttachment(`${id}#${slot}`, state)
    }
    scripts.bindings.set(id, bindings)
  }
  births = new api.AuthorityNpcBirths({
    content: generator,
    map,
    manager,
    npc: sourceEntities.get(generator.copySource.npc.sourceId),
    children: generator.copySource.children.map((row: any) => sourceEntities.get(row.sourceId)),
    ownership,
    scripts,
    clockGameMs: 0,
    nearestDistance: 0,
    reviewSource: () =>
      api.matchesOriginalGeneratorDocument(
        sourceEntities.get(generator.copySource.npc.sourceId),
        generator.copySource.npc.raw,
      ),
  })
  if (options.nativeItems) {
    assert.ok(gold, 'the owned native profile shares the actual Gold transaction coordinator')
    recipeSource = originalInventoryRecipesFixture(api)
    // This authored source variant has an exact zero adjustment. Host tests do
    // not invent an actor aptitude result for the fixture's nonzero variant.
    for (const basic of recipeSource.basics)
      recipeSource.replacePrototype(basic, row => {
        row.fields.ITEM_MAGIC_WEIGHT_ADJ = 0
        if (options.recipeComplexity !== undefined) row.fields.ITEM_MAGIC_TECH_COMPLEXITY = options.recipeComplexity
      })
    if (options.recipeHealth || options.recipeItemFlags !== undefined)
      recipeSource.replacePrototype(10057, row => {
        if (options.recipeHealth) [row.fields.HP_PTS, row.fields.HP_ADJ, row.fields.HP_DAMAGE] = options.recipeHealth
        if (options.recipeItemFlags !== undefined) row.fields.ITEM_FLAGS = options.recipeItemFlags
      })
    recipeSource.replacePrototype(10057, row => {
      row.fields.OFFSET_X = 7
      row.fields.OFFSET_Y = -4
    })
    catalog = await recipeSource.load()
    for (const template of catalog.templates) {
      prototypeDocuments.set(String(template.prototypeId), structuredClone(template.sourceRaw))
      await manager.loadPrototype(String(template.prototypeId), String(template.prototypeId))
    }
    itemBirths = new api.AuthorityItemBirths({
      ownership,
      factory: manager,
      catalog,
      transactions: gold.transactions,
      terrainAt: terrain.terrainAt,
    })
    ownership.bindNativeItemProfile(
      (entity: any) => host.reviewNativeItem(entity),
      options.weights ? (entity: any, universe?: any) => host.weight(entity, universe) : undefined,
    )
  }
  const nativeTransfers = new api.AuthorityWholeItemTransfer({
    ownership,
    lifecycle,
    insertionHost: (id: string, recipient: string, draft: any) => host.nativeItemInsertionHost(id, recipient, draft),
    invokeHook: (
      point: number,
      id: string,
      triggererId: string,
      extraId: string | null,
      draft: any,
      invocation: any,
    ) => {
      const attachmentId = `${id}#${point}`,
        binding = draft.attachmentBinding(attachmentId)
      return binding
        ? draft.invoke({
            scriptId: binding.scriptId,
            attachmentId,
            attachmentPoint: point,
            attacheeId: id,
            triggererId,
            extraId,
            playerId: invocation.playerId ?? null,
          })
        : true
    },
    stageNpcCheckWield: stageMaintenance,
    cancelDecay: (id: string, draft: any) => host.assertHeldNativeItemDecayNoop(id, draft),
    scheduleDecay: (id: string, _delay: number, draft: any) => host.assertHeldNativeItemDecayNoop(id, draft),
  })
  t.after(() => {
    scripts.dispose()
    itemBirths?.clear()
    gold?.clear()
    births.dispose()
  })
  const birth = () => {
    const clock = scripts.engine.prepareAdvance(31.25)
    clock.commit()
    clock.flushEffects()
    assert.equal(
      births.tick({
        clockGameMs: 250,
        nearestDistance: 0,
        day: true,
        generatorDisabled: false,
        sourceRect: { x: 50, y: 50, width: 10, height: 20 },
        viewports: [{ x: 100, y: 100, width: 50, height: 50 }],
        visibility: 'original-single-viewport',
      }),
      true,
    )
    const npc = manager.entities.get(births.projection().objects[0].id),
      member = births.sourceMember(npc)
    assert.ok(member?.role === 'npc' && member.active, 'actual coordinator grants the source member')
    return member.graph
  }
  const prepare = (action: (draft: any) => void, late = false) =>
    scripts.engine.prepareDraft((draft: any) => {
      action(draft)
      if (late)
        draft.enlist({
          apply() {
            throw Error('owned late merchant host fault')
          },
          rollback() {},
        })
    })
  const state = () => ({
    ownership: ownership.checkpointStates(),
    currency: gold?.checkpoint(),
    scripts: scripts.engine.snapshot(),
    births: births.snapshot(),
    ...(itemBirths ? { itemBirths: itemBirths.checkpoint() } : {}),
  })
  const item = (slot: number) => sourceEntities.get(content.fixedItems[slot].sourceId)
  return {
    source,
    content,
    generator,
    startup,
    manager,
    map,
    actor,
    starterGold,
    clothing,
    ownership,
    host,
    hostOptions,
    gold,
    lifecycle,
    scripts,
    births,
    birth,
    prepare,
    state,
    item,
    maintenance,
    recipeSource,
    catalog,
    itemBirths,
    nativeTransfers,
    invocation: { scriptId: 'owned:merchant-host', playerId: '0', triggererId: '0' },
  }
}

test('real source-branded host uses immutable ART/flags/locations and native weights for complete retained stock and startup items', async t => {
  const f = await fixture(t),
    food = f.item(1),
    initial = f.state(),
    source = f.content.fixedItems[1]
  api.assertOriginalMerchantInventoryContent(f.content)
  assert.equal(f.content.fixedItems.length, 28)
  assert.equal(f.content.copiedItems.length, 7)
  assert.equal(Object.isFrozen(source.raw.Item), true)
  assert.deepEqual(f.host.footprint(food), { columns: 2, rows: 2 })
  assert.equal(f.host.itemGridSource(food), 2)
  assert.deepEqual(f.host.identificationSource(food), ['CanUseBox', 'NeedsTarget'])
  assert.equal(f.host.weight(food), 5)
  assert.equal(food.item.magicTechComplexity, -40, 'nonneutral source complexity does not invent a weight adjustment')
  assert.equal(f.host.weight(f.item(0)), 0)
  assert.equal(f.host.weight(f.starterGold), 0)
  assert.equal(f.host.weight(f.clothing), 40)
  assert.deepEqual(f.host.footprint(f.starterGold), { columns: 2, rows: 1 })
  assert.deepEqual(f.host.footprint(f.clothing), { columns: 2, rows: 2 })
  assert.equal(f.host.itemGridSource(f.clothing), null)
  assert.equal(f.host.itemGridSource(f.item(0)), null)
  assert.equal(f.ownership.items.get(food.sourcePath).movable, false)
  assert.equal(f.ownership.canDrop(food.sourcePath), false)
  assert.equal(f.ownership.canDestroy(food.sourcePath), false)
  assert.deepEqual(f.state(), initial)
  assert.throws(
    () => new api.OriginalMerchantInventoryHost({ ...f.hostOptions, content: structuredClone(f.content) }),
    /uncaptured/,
  )
})

test('legacy clothing templates retain carrying weight without gaining native startup placement permission', async t => {
  const f = await fixture(t, { nativeItems: true, weights: true })
  assert.equal(f.host.weight(f.clothing), 40)
  assert.equal(f.ownership.actorInventory().carrying.weight, 40)
  assert.equal(f.host.reviewNativeItem(f.clothing), false)
  assert.equal(f.ownership.isNativeItem(f.clothing.sourcePath), false)
  assert.equal(f.host.nativeInventorySource(f.clothing), null)
  assert.equal(f.host.itemDecaySource(f.clothing), null)
  const lookalike = { sourcePath: f.clothing.sourcePath, base: f.clothing.base, item: f.clothing.item }
  assert.equal(f.host.reviewNativeItem(lookalike), false)
  assert.equal(f.host.nativeInventorySource(lookalike), null)
})

test('genuine initialized unworn clothing supports direct drop, pickup, exact undo and fresh placement restore', async t => {
  const f = await fixture(t, { nativeItems: true, weights: true, genuineStartup: true }),
    id = f.clothing.sourcePath,
    member = api.originalStartingInventoryAllocationMember(f.clothing, f.manager),
    before = f.state(),
    flags = f.clothing.base.flags
  assert.ok(member && !member.rejectedAtStartup)
  assert.equal(member.prototypeId, 8069)
  assert.equal(f.host.reviewNativeItem(f.clothing), true)
  assert.equal(f.ownership.isNativeItem(id), true)
  let foreignReads = 0
  const foreignUniverse = new Proxy(
    {},
    {
      get() {
        foreignReads++
        throw Error('unrelated NPC birth universe')
      },
    },
  )
  assert.equal(f.host.weight(f.clothing, foreignUniverse), 40)
  assert.equal(foreignReads, 0)
  assert.equal(f.host.nativeInventorySource(f.clothing).type, 'Armor')
  assert.deepEqual(f.host.itemDecaySource(f.clothing), { itemFlags: 0 })
  assert.equal(f.ownership.equipmentSupported(f.clothing), false)
  const drop = (draft: any) => {
    const removal = f.lifecycle.forceRemove(id, f.actor.sourcePath, draft, f.invocation)
    f.ownership.finishDrop(id, removal, { mapId: f.map.id, location: [4, 4] }, draft)
  }
  const fault = f.prepare(drop, true)
  assert.throws(() => fault.commit(), /owned late merchant host fault/)
  assert.deepEqual(f.state(), before)
  sameRef(f.clothing.base.flags, flags, 'late failure restores original flags object')
  const dropped = f.prepare(drop)
  dropped.commit()
  assert.equal(f.clothing.item.parent, null)
  assert.equal(f.clothing.item.invLocation, -1)
  assert.equal(f.clothing.base.flags.has('Inventory'), false)
  assert.equal(f.host.weight(f.clothing), 40)
  assert.equal(f.ownership.actorInventory().carrying.weight, 0)
  f.ownership.validateCurrent()
  dropped.rollback()
  assert.deepEqual(f.state(), before)
  sameRef(f.clothing.base.flags, flags, 'drop rollback restores original flags object')
  const retained = f.prepare(drop)
  retained.commit()
  retained.flushEffects()
  const ground = f.state(),
    pickup = f.prepare(draft =>
      assert.equal(f.nativeTransfers.transfer(id, f.actor.sourcePath, draft, f.invocation).ok, true),
    )
  pickup.commit()
  assert.equal(f.clothing.item.parent, f.actor.sourcePath)
  assert.equal(f.clothing.item.invLocation, 2)
  assert.equal(f.ownership.actorInventory().carrying.weight, 40)
  pickup.rollback()
  assert.deepEqual(f.state(), ground)
  const fresh = await fixture(t, { nativeItems: true, weights: true, genuineStartup: true }),
    sectors = new api.AuthoritySectorPlacement(),
    money = fresh.gold.stageRestore(ground.currency, ground.ownership),
    registration = fresh.gold.transactions.prepareRegistration(money.allocations),
    restore = money.prepare(sectors, undefined, registration),
    spatial = sectors.prepare()
  const participants = [registration, restore.ownership, spatial, restore.currency]
  let applied = 0
  try {
    for (const p of participants) {
      p.apply()
      applied++
    }
    fresh.ownership.validateCurrent()
    fresh.gold.validateCurrent()
  } catch (error) {
    while (applied) participants[--applied].rollback()
    money.discard()
    throw error
  }
  registration.publish()
  assert.deepEqual(fresh.ownership.checkpointStates(), ground.ownership)
  assert.equal(fresh.clothing.item.parent, null)
  assert.equal(fresh.clothing.item.invLocation, -1)
  sameRef(
    fresh.manager.entities.get(id),
    fresh.clothing,
    'fresh restore keeps the actual initialized clothing allocation',
  )
  assert.deepEqual(f.state(), ground)
  sameRef(f.manager.entities.get(id), f.clothing, 'pickup undo retains the initialized allocation')
})

test('genuine starting clothing rejects worn/effect drift, foreign worlds and a substituted exposed startup pointer', async t => {
  const f = await fixture(t, { nativeItems: true, weights: true, genuineStartup: true }),
    other = await fixture(t, { nativeItems: true, weights: true, genuineStartup: true }),
    before = f.state()
  assert.equal(f.host.reviewNativeItem(other.clothing), false)
  const slot = Object.getOwnPropertyDescriptor(f.clothing.item, 'invLocation')!
  f.clothing.item.invLocation = 1006
  assert.throws(() => f.host.reviewNativeItem(f.clothing), /unworn native inventory cell/)
  Object.defineProperty(f.clothing.item, 'invLocation', slot)
  const weight = Object.getOwnPropertyDescriptor(f.clothing.item, 'weight')
  f.clothing.item.weight = 999
  assert.throws(() => f.host.reviewNativeItem(f.clothing), /reviewed source footprint/)
  if (weight) Object.defineProperty(f.clothing.item, 'weight', weight)
  else delete f.clothing.item.weight
  const original = Object.getOwnPropertyDescriptor(f.host, 'starterClothing')!
  let touched = 0
  Object.defineProperty(f.host, 'starterClothing', {
    ...original,
    value: new Proxy(
      {},
      {
        get() {
          touched++
          throw Error('foreign startup supplier')
        },
      },
    ),
  })
  assert.throws(() => f.host.reviewNativeItem(f.clothing), /captured allocation was superseded/)
  assert.equal(touched, 0)
  Object.defineProperty(f.host, 'starterClothing', original)
  assert.equal(f.host.reviewNativeItem(f.clothing), true)
  assert.deepEqual(f.state(), before)
})

test('same prototype and generated-looking names grant no source metadata or recipient permission', async t => {
  const f = await fixture(t),
    sourceChild = f.manager.entities.get(f.generator.copySource.children[2].sourceId),
    forged = f.manager.stageEntity('authority:generator:forged#child:2', {
      Base: { prototype: 10079, location: [10, 12] },
      Item: { parent: null, invLocation: 0 },
    })
  try {
    forged.entity.sourcePath = forged.entity.id
    forged.entity.map = f.map
    assert.equal(f.births.sourceMember(forged.entity), null)
    assert.equal(f.host.itemGridSource(forged.entity), null)
    assert.equal(f.host.identificationSource(forged.entity), null)
    assert.throws(() => f.host.footprint(forged.entity), /reviewed source footprint/)
    assert.equal(f.host.itemGridSource(sourceChild), null, 'source seed children do not borrow copied-child admission')
    assert.throws(
      () => f.host.reviewAdditionalRecipient(f.manager.entities.get(f.generator.copySource.npc.sourceId)),
      /active reviewed source lineage/,
    )
  } finally {
    forged.dispose()
  }
  const goldCopy = f.manager.stageEntity('authority:gold:forged', structuredClone(f.startup.templates.gold.raw))
  try {
    goldCopy.entity.sourcePath = goldCopy.entity.id
    goldCopy.entity.map = f.map
    assert.equal(f.host.identificationSource(goldCopy.entity), null)
    assert.throws(() => f.host.footprint(goldCopy.entity), /outside the currency ledger/)
  } finally {
    goldCopy.dispose()
  }
})

test('fixed stock metadata pins exact allocations, components, registration and every retained source field', async t => {
  const f = await fixture(t),
    entity = f.item(1),
    item = entity.item,
    base = entity.base,
    prototype = entity.prototype,
    sourcePath = entity.sourcePath,
    id = entity.id
  const changes: [string, () => void, () => void][] = [
    [
      'item component',
      () => {
        entity.item = Object.create(item)
      },
      () => {
        entity.item = item
      },
    ],
    [
      'base component',
      () => {
        entity.base = Object.create(base)
      },
      () => {
        entity.base = base
      },
    ],
    [
      'prototype identity',
      () => {
        entity.prototype = {}
      },
      () => {
        entity.prototype = prototype
      },
    ],
    [
      'runtime registration',
      () => {
        f.manager.entities.set(id, Object.create(entity))
      },
      () => {
        f.manager.entities.set(id, entity)
      },
    ],
    [
      'runtime ID',
      () => {
        entity.id = 'newer-id'
      },
      () => {
        entity.id = id
      },
    ],
    [
      'component closure',
      () => {
        entity.components.push(entity.components[0])
      },
      () => {
        entity.components.pop()
      },
    ],
    [
      'parent',
      () => {
        item.parent = f.actor.sourcePath
      },
      () => {
        item.parent = f.content.stockId
      },
    ],
    [
      'retained scalar',
      () => {
        item.discipline = 99
      },
      () => {
        item.discipline = 7
      },
    ],
    [
      'source grid projection',
      () => {
        item.invLocation = 400
      },
      () => {
        item.invLocation = 2
      },
    ],
  ]
  for (const [label, mutate, undo] of changes) {
    mutate()
    assert.throws(() => f.host.footprint(entity), /changed|differs|projection/, label)
    undo()
  }
  sameRef(entity.item, item, 'Item restored')
  sameRef(entity.base, base, 'Base restored')
  assert.equal(entity.sourcePath, sourcePath)
  f.ownership.validateCurrent()
  const flags = item.flags
  flags.add('WontSell')
  assert.throws(() => f.host.identificationSource(entity), /flag|identif|source/)
  flags.remove('WontSell')
  f.ownership.validateCurrent()
})

test('approved stock identification and arrangement preserve source metadata while stale and late commits remain atomic', async t => {
  const f = await fixture(t),
    entity = f.item(1),
    id = entity.sourcePath,
    item = entity.item,
    inventory = f.manager.entities.get(f.content.stockId).container.inventory,
    before = f.state()
  const tx = f.prepare(draft => {
    draft.random(1, 1000)
    f.ownership.identifyItems([id], draft)
    f.ownership.stageInventoryLocations(f.content.stockId, [{ id, inventoryLocation: 400 }], draft)
    assert.equal(item.invLocation, 2)
    assert.equal(item.flags.has('Identified'), false)
    assert.equal(f.host.itemGridSource(entity), 2)
  })
  tx.commit()
  assert.equal(item.invLocation, 400)
  assert.equal(item.flags.has('Identified'), true)
  assert.equal(f.host.itemGridSource(entity), 2)
  assert.deepEqual(f.host.identificationSource(entity), ['CanUseBox', 'NeedsTarget'])
  assert.equal(f.host.weight(entity), 5)
  f.ownership.validateCurrent()
  tx.rollback()
  assert.deepEqual(f.state(), before)
  sameRef(
    f.manager.entities.get(f.content.stockId).container.inventory,
    inventory,
    'rollback restores native owner array',
  )
  const late = f.prepare(draft => {
    draft.random(1, 1000)
    f.ownership.stageInventoryLocations(f.content.stockId, [{ id, inventoryLocation: 400 }], draft)
  }, true)
  assert.throws(() => late.commit(), /late merchant host fault/)
  assert.deepEqual(f.state(), before)
  const stale = f.prepare(draft =>
    f.ownership.stageInventoryLocations(f.content.stockId, [{ id, inventoryLocation: 400 }], draft),
  )
  item.discipline = 99
  assert.throws(() => stale.commit(), /changed|differ/)
  assert.equal(item.invLocation, 2)
  item.discipline = 7
  assert.deepEqual(f.state(), before)
  const committed = f.prepare(draft => {
    draft.random(1, 1000)
    f.ownership.stageInventoryLocations(f.content.stockId, [{ id, inventoryLocation: 400 }], draft)
  })
  committed.commit()
  const currentInventory = f.manager.entities.get(f.content.stockId).container.inventory,
    rng = f.scripts.engine.snapshot()
  item.discipline = 99
  assert.throws(() => committed.preflightRollback(), /changed|differ/)
  assert.throws(() => committed.rollback(), /changed|differ/)
  assert.equal(item.invLocation, 400)
  sameRef(
    f.manager.entities.get(f.content.stockId).container.inventory,
    currentInventory,
    'stale source rollback preserves owner array',
  )
  assert.deepEqual(f.scripts.engine.snapshot(), rng)
  item.discipline = 7
  committed.rollback()
  assert.deepEqual(f.state(), before)
})

test('actual birth coordinator supplies exact copied-child source metadata and rejects source inventory rearrangement', async t => {
  const f = await fixture(t),
    graph = f.birth(),
    owner = graph.npc,
    child = graph.children[6],
    member = f.births.sourceMember(child)
  assert.ok(
    member?.graph === graph &&
      member.role === 'item' &&
      member.sourceId === f.generator.copySource.children[6].sourceId,
  )
  assert.equal(child.ammo.quantity, 20)
  assert.equal(f.host.weight(child), 20)
  assert.deepEqual(f.host.footprint(child), { columns: 2, rows: 2 })
  assert.equal(f.host.itemGridSource(child), 8)
  assert.deepEqual(f.host.assertCopiedInventory(graph), { inventory: owner.critter.inventory, goldId: null })
  assert.equal(f.gold.recipientPile(owner.sourcePath), undefined)
  f.host.reviewAdditionalRecipient(owner)
  assert.equal(
    f.host.reviewNativeItem(graph.children[2]),
    false,
    'copied source Food retains its separate equipment partition',
  )
  const before = f.state()
  assert.throws(
    () =>
      f.prepare(draft =>
        f.ownership.stageInventoryLocations(owner.sourcePath, [{ id: child.sourcePath, inventoryLocation: 20 }], draft),
      ),
    /copied NPC dense retained source order or location changed/,
  )
  assert.deepEqual(f.state(), before)
  child.item.parent = f.actor.sourcePath
  assert.throws(() => f.host.assertCopiedInventory(graph), /source item|fields differ|ownership/)
  child.item.parent = owner.sourcePath
  f.ownership.validateCurrent()
})

test('actual native Gold enrollment and1143 sweep validate physical and same-draft copied inventories with retained stock exhaustion', async t => {
  const f = await fixture(t),
    graph = f.birth(),
    owner = graph.npc,
    initial = f.state(),
    sourceGold = f.item(0),
    stockInventory = f.manager.entities.get(f.content.stockId).container.inventory
  let pendingId = ''
  const tx = f.prepare(draft => {
    f.gold.stageRecipient(owner.sourcePath, draft)
    f.gold.transfer(f.content.stockId, owner.sourcePath, 1143, draft, f.invocation)
    pendingId = f.gold.recipientPile(owner.sourcePath, draft).id
    assert.equal(
      f.scripts.engine.host.getObject(pendingId, draft)?.prototype,
      9076,
      'real pending currency is visible through its candidate ownership view',
    )
    assert.equal(f.gold.amount(owner.sourcePath, draft), 1143)
    assert.equal(f.gold.amount(f.content.stockId, draft), 0)
    assert.equal(owner.critter.goldId, null)
    assert.equal(owner.critter.inventory.length, 7)
    assert.deepEqual(
      f.host.assertCopiedInventory(graph, draft),
      { inventory: owner.critter.inventory, goldId: null },
      'AI query returns physical state while separately validating the candidate',
    )
  })
  tx.commit()
  const pile = f.manager.entities.get(pendingId)
  assert.equal(f.gold.amount(owner.sourcePath), 1143)
  assert.equal(pile.gold.quantity, 1143)
  assert.equal(pile.item.invLocation, 20)
  assert.equal(owner.critter.goldId, pendingId)
  assert.equal(owner.critter.inventory.length, 8)
  assert.equal(owner.critter.inventory[7].slot, 7)
  assert.equal(f.ownership.isDestroyed(sourceGold.sourcePath), true)
  assert.equal(sourceGold.gold.quantity, 1143)
  assert.equal(f.host.weight(sourceGold), 0)
  assert.deepEqual(f.host.assertCopiedInventory(graph), { inventory: owner.critter.inventory, goldId: pendingId })
  assert.deepEqual(f.maintenance, [owner.sourcePath])
  f.ownership.validateCurrent()
  f.gold.validateCurrent()
  tx.rollback()
  assert.deepEqual(f.state(), initial)
  sameRef(
    f.manager.entities.get(f.content.stockId).container.inventory,
    stockInventory,
    'sweep rollback restores source inventory reference',
  )
  assert.equal(f.manager.entities.has(pendingId), false)
})

test('a late actual Gold sweep fault restores source stock, copied cache, shared RNG and pooled allocations', async t => {
  const f = await fixture(t),
    graph = f.birth(),
    owner = graph.npc,
    before = f.state(),
    pool = Object.fromEntries(Object.entries(f.manager.poolStats()).map(([id, row]: any) => [id, row.used])),
    inventory = owner.critter.inventory
  const tx = f.prepare(draft => {
    draft.random(1, 1000)
    f.gold.stageRecipient(owner.sourcePath, draft)
    f.gold.transfer(f.content.stockId, owner.sourcePath, 1143, draft, f.invocation)
  }, true)
  assert.throws(() => tx.commit(), /late merchant host fault/)
  assert.deepEqual(f.state(), before)
  sameRef(owner.critter.inventory, inventory, 'late failure restores copied inventory')
  assert.equal(owner.critter.goldId, null)
  assert.deepEqual(
    Object.fromEntries(Object.entries(f.manager.poolStats()).map(([id, row]: any) => [id, row.used])),
    pool,
  )
  assert.deepEqual(f.maintenance, [])
})

test('captured fixed Food, Generic and Written retain exact source metadata through native drop, insertion and tombstone rollback', async t => {
  for (const slot of [1, 26, 27]) {
    const f = await fixture(t, { nativeItems: true }),
      entity = f.item(slot),
      id = entity.sourcePath,
      before = f.state(),
      stock = f.manager.entities.get(f.content.stockId),
      inventory = stock.container.inventory,
      originalGrid = f.content.fixedItems[slot].barter.inventoryLocation
    assert.equal(f.host.reviewNativeItem(entity), true)
    assert.equal(f.ownership.items.get(id).nativeItem, true)
    const dropAction = (draft: any) => {
      const token = f.lifecycle.forceRemove(id, f.content.stockId, draft, f.invocation)
      f.ownership.finishDrop(id, token, { mapId: 'Owned', location: [24, 25] }, draft)
      assert.equal(entity.item.parent, f.content.stockId, 'candidate drop leaves the live source untouched')
      assert.equal(f.host.itemGridSource(entity), originalGrid)
    }
    const drop = f.prepare(dropAction)
    drop.commit()
    assert.equal(entity.item.parent, null)
    assert.equal(entity.item.invLocation, -1)
    assert.equal(entity.base.flags.has('Inventory'), false)
    assert.deepEqual(
      [entity.base.location.x, entity.base.location.y, entity.base.offset.x, entity.base.offset.y],
      [24, 25, 0, 0],
    )
    assert.equal(f.host.reviewNativeItem(entity), true)
    assert.equal(f.host.itemGridSource(entity), originalGrid)
    assert.deepEqual(f.host.footprint(entity), { columns: 2, rows: 2 })
    assert.equal(f.host.weight(entity), 5)
    drop.rollback()
    assert.deepEqual(f.state(), before)
    sameRef(stock.container.inventory, inventory, 'drop rollback restores the exact stock inventory array')
    f.prepare(dropAction).commit()
    const dropped = f.state()
    const heldAction = (draft: any) => {
      f.ownership.stageItemInsertion(id, f.actor.sourcePath, 20, draft)
      f.ownership.identifyItems([id], draft)
    }
    const held = f.prepare(heldAction)
    held.commit()
    assert.equal(entity.item.parent, f.actor.sourcePath)
    assert.equal(entity.item.invLocation, 20)
    assert.equal(entity.base.flags.has('Inventory'), true)
    assert.deepEqual(
      [entity.base.location.x, entity.base.location.y],
      [24, 25],
      'normal insertion preserves the captured native held pose',
    )
    assert.equal(entity.item.flags.has('Identified'), true)
    assert.deepEqual(f.host.identificationSource(entity), ['CanUseBox', 'NeedsTarget'])
    assert.equal(f.host.itemGridSource(entity), originalGrid)
    assert.equal(f.host.reviewNativeItem(entity), true)
    held.rollback()
    assert.deepEqual(f.state(), dropped)
    f.prepare(heldAction).commit()
    const carried = f.state()
    const dead = f.prepare(draft => f.lifecycle.destroy(id, draft, f.invocation))
    dead.commit()
    assert.equal(entity.base.flags.has('Destroyed'), true)
    assert.equal(entity.base.flags.has('Inventory'), false)
    assert.equal(entity.item.parent, null)
    assert.deepEqual([entity.base.location.x, entity.base.location.y], [3, 4])
    assert.equal(f.host.reviewNativeItem(entity), true)
    assert.equal(f.host.weight(entity), 5)
    assert.deepEqual(f.host.footprint(entity), { columns: 2, rows: 2 })
    f.ownership.validateCurrent()
    dead.rollback()
    assert.deepEqual(f.state(), carried)
  }
})

test('enrolled stock source validation rejects physical parent, pose, flag and inherited-field edits rather than normalizing them', async t => {
  const f = await fixture(t, { nativeItems: true }),
    entity = f.item(1),
    before = f.state(),
    item = entity.item,
    base = entity.base,
    inheritedItem = Reflect.get(item, '_prototype'),
    inheritedData = Reflect.get(inheritedItem, '_originalData'),
    parent = item.parent,
    locationX = base.location.x,
    offsetX = base.offset.x,
    grid = item.invLocation
  const preserve = (object: object, key: string) => {
    const descriptor = Object.getOwnPropertyDescriptor(object, key)
    return () => {
      if (descriptor) Object.defineProperty(object, key, descriptor)
      else Reflect.deleteProperty(object, key)
    }
  }
  const ownTransfer = preserve(item, 'groundTransferSupported'),
    inheritedTransfer = preserve(inheritedItem, 'groundTransferSupported'),
    inheritedTransferData = preserve(inheritedData, 'groundTransferSupported')
  const changes: [string, () => void, () => void][] = [
    [
      'parent',
      () => {
        item.parent = f.actor.sourcePath
      },
      () => {
        item.parent = parent
      },
    ],
    [
      'pose',
      () => {
        base.location.x = locationX + 1
      },
      () => {
        base.location.x = locationX
      },
    ],
    [
      'offset',
      () => {
        base.offset.x = offsetX + 1
      },
      () => {
        base.offset.x = offsetX
      },
    ],
    [
      'grid',
      () => {
        item.invLocation = grid + 20
      },
      () => {
        item.invLocation = grid
      },
    ],
    [
      'base flag',
      () => {
        base.flags.add('Destroyed')
      },
      () => {
        base.flags.remove('Destroyed')
      },
    ],
    [
      'unproved serialized key',
      () => {
        item.groundTransferSupported = true
      },
      ownTransfer,
    ],
    [
      'unproved inherited serialized key',
      () => {
        inheritedData.groundTransferSupported = true
        inheritedItem.groundTransferSupported = true
      },
      () => {
        inheritedTransferData()
        inheritedTransfer()
      },
    ],
  ]
  for (const [label, change, restore] of changes) {
    change()
    assert.throws(() => f.host.reviewNativeItem(entity), /changed|differ|projection|source/i, label)
    assert.throws(() => f.ownership.validateCurrent(), /changed|differ|projection|source|parent|identity/i, label)
    restore()
    assert.equal(f.host.reviewNativeItem(entity), true)
    f.ownership.validateCurrent()
  }
  assert.deepEqual(f.state(), before)
  assert.equal(
    f.host.reviewNativeItem(f.clothing),
    false,
    'starting armor has no native ordinary-item source permission',
  )
})

test('source5 Food, Written and Generic births provide exact metadata while pending, held and destroyed', async t => {
  const f = await fixture(t, { nativeItems: true }),
    ids: string[] = []
  const born = f.prepare(draft => {
    for (const [index, basic] of [10057, 14062, 15065].entries()) {
      const id = f.itemBirths.create(basic, 'Owned', [70 + index, 71], draft),
        entity = f.ownership.itemView(id, draft).entity
      ids.push(id)
      assert.equal(f.host.reviewNativeItem(entity), true)
      assert.deepEqual(
        f.scripts.engine.host.getObject(id, draft)?.location,
        [70 + index, 71],
        'real pending item pose comes from the same ownership draft',
      )
      assert.deepEqual(f.host.footprint(entity), { columns: 2, rows: 2 })
      assert.equal(f.host.weight(entity), 9)
      assert.equal(f.host.itemGridSource(entity), 0)
      assert.deepEqual(f.host.identificationSource(entity), ['CanUseBox', 'NeedsTarget'])
      assert.equal(f.manager.entities.has(id), false, 'pending source metadata does not publish an allocation')
      f.ownership.stageItemInsertion(id, f.actor.sourcePath, 20 + index * 2, draft)
      f.ownership.identifyItems([id], draft)
    }
  })
  born.commit()
  const entities = ids.map(id => f.manager.entities.get(id)),
    [food, written, generic] = entities
  assert.deepEqual(
    entities.map(entity => entity.base.type),
    ['Food', 'Written', 'Generic'],
  )
  assert.deepEqual([food.base.offset.x, food.base.offset.y], [7, -4])
  assert.equal(written.written.textStartLine, 61)
  assert.equal(generic.generic.usageCountRemaining, 8)
  for (const entity of entities) {
    assert.equal(entity.item.parent, f.actor.sourcePath)
    assert.equal(entity.base.flags.has('Inventory'), true)
    assert.equal(entity.item.flags.has('Identified'), true)
    assert.equal(f.host.reviewNativeItem(entity), true)
    assert.equal(f.host.itemGridSource(entity), 0)
    assert.equal(f.host.weight(entity), 9)
    f.itemBirths.sourceMember(entity).assertCurrent()
  }
  const held = f.state()
  const dead = f.prepare(draft => {
    for (const id of ids) f.lifecycle.destroy(id, draft, f.invocation)
  })
  dead.commit()
  for (const entity of entities) {
    assert.equal(entity.item.parent, null)
    assert.equal(entity.base.flags.has('Destroyed'), true)
    assert.equal(f.host.reviewNativeItem(entity), true)
    assert.equal(f.host.itemGridSource(entity), 0)
    assert.equal(f.host.weight(entity), 9)
  }
  f.ownership.validateCurrent()
  dead.rollback()
  assert.deepEqual(f.state(), held)
})

test('rejected actual source5 birth revokes its witness and same-prototype allocations receive no native permission', async t => {
  const f = await fixture(t, { nativeItems: true }),
    before = f.state()
  let rejected: any, witness: any
  const failed = f.prepare(draft => {
    const id = f.itemBirths.create(10057, 'Owned', [70, 71], draft)
    rejected = f.ownership.itemView(id, draft).entity
    witness = f.itemBirths.sourceMember(rejected)
    assert.equal(f.host.reviewNativeItem(rejected), true)
  }, true)
  assert.throws(() => failed.commit(), /late merchant host fault/)
  assert.deepEqual(f.state(), before)
  assert.throws(() => witness.assertCurrent(), /revoked|superseded|witness|allocation/i)
  assert.equal(f.host.reviewNativeItem(rejected), false)
  const retry = f.prepare(draft => {
    const id = f.itemBirths.create(10057, 'Owned', [70, 71], draft),
      entity = f.ownership.itemView(id, draft).entity
    assert.equal(f.host.reviewNativeItem(entity), true)
    assert.equal(f.host.weight(entity), 9)
    assert.throws(() => witness.assertCurrent(), /revoked|superseded|witness|allocation/i)
  })
  retry.commit()
  const live = f.manager.entities.get('authority:item:1')
  const forged = f.manager.stageEntity('authority:item:forged', structuredClone(f.catalog.templates[0].sourceRaw))
  try {
    forged.entity.sourcePath = forged.entity.id
    forged.entity.map = f.map
    assert.equal(f.host.reviewNativeItem(forged.entity), false)
    assert.equal(f.host.itemGridSource(forged.entity), null)
    assert.equal(f.host.identificationSource(forged.entity), null)
    assert.throws(() => f.host.footprint(forged.entity), /reviewed source footprint/)
  } finally {
    forged.dispose()
  }
  const parent = live.item.parent
  live.item.parent = f.actor.sourcePath
  assert.throws(() => f.host.reviewNativeItem(live), /fields|source|projection/i)
  live.item.parent = parent
  const discipline = live.item.discipline
  live.item.discipline = 123
  assert.throws(() => f.host.weight(live), /fields|source|projection/i)
  live.item.discipline = discipline
  f.ownership.validateCurrent()
  retry.rollback()
  assert.deepEqual(f.state(), before)
})

test('only the exact stock Container supplies a native owner projection and source-backed insertion host', async t => {
  const f = await fixture(t, { nativeItems: true, stockRecipient: true }),
    stock = f.manager.entities.get(f.content.stockId),
    container = stock.container,
    base = stock.base,
    original = {
      id: stock.id,
      sourcePath: stock.sourcePath,
      prototype: stock.prototype,
      mapId: stock.map.id,
      manager: stock.map.entityManager,
      locationX: base.location.x,
      inventory: container.inventory,
      inventoryIndex: container.inventoryIndex,
      inventorySource: container.inventorySource,
      lockDifficulty: container.lockDifficulty,
    },
    inventoryDescriptor = Object.getOwnPropertyDescriptor(container, 'inventory')!,
    before = f.state()
  assert.equal(f.host.reviewStockContainer(stock), true)
  f.host.reviewAdditionalRecipient(stock)
  const unreviewed = f.manager.stageEntity('owned:unreviewed-stock', structuredClone(f.content.stockRaw))
  try {
    unreviewed.entity.sourcePath = unreviewed.entity.id
    unreviewed.entity.map = f.map
    assert.equal(f.host.reviewStockContainer(unreviewed.entity), false)
    assert.throws(() => f.host.reviewAdditionalRecipient(unreviewed.entity), /source lineage/)
    assert.throws(
      () =>
        f.prepare(draft => f.host.nativeItemInsertionHost(f.item(1).sourcePath, unreviewed.entity.sourcePath, draft)),
      /captured stock Container/,
    )
  } finally {
    unreviewed.dispose()
  }
  const changes: [string, () => void, () => void][] = [
    [
      'runtime registration',
      () => {
        f.manager.entities.set(stock.id, Object.create(stock))
      },
      () => {
        f.manager.entities.set(stock.id, stock)
      },
    ],
    [
      'runtime ID',
      () => {
        stock.id = 'owned:renamed-stock'
      },
      () => {
        stock.id = original.id
      },
    ],
    [
      'source ID',
      () => {
        stock.sourcePath = 'owned:renamed-stock'
      },
      () => {
        stock.sourcePath = original.sourcePath
      },
    ],
    [
      'prototype identity',
      () => {
        stock.prototype = {}
      },
      () => {
        stock.prototype = original.prototype
      },
    ],
    [
      'source map ID',
      () => {
        stock.map.id = 'Other'
      },
      () => {
        stock.map.id = original.mapId
      },
    ],
    [
      'source manager',
      () => {
        stock.map.entityManager = { entities: new Map(original.manager.entities) }
      },
      () => {
        stock.map.entityManager = original.manager
      },
    ],
    [
      'component identity',
      () => {
        stock.container = Object.create(container)
      },
      () => {
        stock.container = container
      },
    ],
    [
      'component closure',
      () => {
        stock.components.push(stock.components[0])
      },
      () => {
        stock.components.pop()
      },
    ],
    [
      'native pose',
      () => {
        base.location.x = original.locationX + 1
      },
      () => {
        base.location.x = original.locationX
      },
    ],
    [
      'source field',
      () => {
        container.lockDifficulty = original.lockDifficulty + 1
      },
      () => {
        container.lockDifficulty = original.lockDifficulty
      },
    ],
    [
      'source recipe',
      () => {
        container.inventorySource = 6
      },
      () => {
        container.inventorySource = original.inventorySource
      },
    ],
    [
      'list identity',
      () => {
        container.inventory = original.inventory.map((entry: any) => ({ ...entry }))
      },
      () => {
        Object.defineProperty(container, 'inventory', inventoryDescriptor)
      },
    ],
    [
      'list count',
      () => {
        container.inventoryIndex++
      },
      () => {
        container.inventoryIndex = original.inventoryIndex
      },
    ],
    [
      'list order',
      () => {
        ;[container.inventory[0], container.inventory[1]] = [container.inventory[1], container.inventory[0]]
      },
      () => {
        ;[container.inventory[0], container.inventory[1]] = [container.inventory[1], container.inventory[0]]
      },
    ],
  ]
  for (const [label, mutate, restore] of changes) {
    mutate()
    assert.throws(
      () => f.host.reviewStockContainer(stock),
      /source|owner|Container|allocation|projection|inventory|fields/i,
      label,
    )
    restore()
    assert.equal(f.host.reviewStockContainer(stock), true)
    f.ownership.validateCurrent()
  }
  assert.deepEqual(f.state(), before)
})

test('native stock insertion uses real source footprints beyond the120-cell critter grid and restores exact ownership', async t => {
  const f = await fixture(t, { nativeItems: true, stockRecipient: true }),
    stock = f.manager.entities.get(f.content.stockId),
    inventory = stock.container.inventory,
    before = f.state(),
    ids: string[] = [],
    locations: number[] = []
  const tx = f.prepare(draft => {
    for (const [index, basic] of [10057, 14062, 15065].entries()) {
      const id = f.itemBirths.create(basic, 'Owned', [70 + index, 71], draft),
        host = f.host.nativeItemInsertionHost(id, f.content.stockId, draft)
      assert.equal(host.holderType, 'Container')
      assert.equal(host.itemId, id)
      assert.throws(() => host.readCarryCapacity(), /Container insertion does not read/)
      const result = api.checkOriginalInventoryInsertion(host)
      assert.equal(result.code, 0)
      ids.push(id)
      locations.push(result.inventoryLocation)
      f.ownership.stageItemInsertion(id, f.content.stockId, result.inventoryLocation, draft)
      assert.equal(f.host.reviewStockContainer(stock), true, 'staged writes retain the current physical owner proof')
    }
    assert.deepEqual(locations, [106, 108, 120])
    assert.equal(stock.container.inventory.length, 28)
  })
  tx.commit()
  assert.equal(stock.container.inventoryIndex, 31)
  assert.equal(stock.container.inventory.length, 31)
  assert.deepEqual(
    stock.container.inventory.slice(-3),
    ids.map((id, index) => ({ id, slot: 28 + index })),
  )
  for (const [index, id] of ids.entries()) {
    const entity = f.manager.entities.get(id)
    assert.equal(entity.item.parent, f.content.stockId)
    assert.equal(entity.item.invLocation, locations[index])
    assert.equal(f.host.reviewNativeItem(entity), true)
    assert.equal(f.host.itemGridSource(entity), 0)
    assert.deepEqual(f.host.footprint(entity), { columns: 2, rows: 2 })
  }
  assert.equal(f.host.reviewStockContainer(stock), true)
  f.ownership.validateCurrent()
  tx.rollback()
  assert.deepEqual(f.state(), before)
  sameRef(stock.container.inventory, inventory, 'native stock insertion rollback restores the original inventory array')
  assert.deepEqual(f.maintenance, [], 'Container insertion does not schedule NPC wield maintenance')
})

test('stock original-grid placement accepts the final2x2 rectangle and rejects an out-of-grid footprint atomically', async t => {
  const f = await fixture(t, { nativeItems: true, stockRecipient: true }),
    before = f.state()
  const last = f.prepare(draft => {
    const id = f.itemBirths.create(10057, 'Owned', [70, 71], draft)
    f.ownership.stageItemInsertion(id, f.content.stockId, 948, draft)
  })
  last.commit()
  const entity = f.manager.entities.get('authority:item:1')
  assert.equal(entity.item.invLocation, 948)
  assert.equal(f.host.reviewStockContainer(f.manager.entities.get(f.content.stockId)), true)
  f.ownership.validateCurrent()
  last.rollback()
  assert.deepEqual(f.state(), before)
  assert.throws(
    () =>
      f.prepare(draft => {
        const id = f.itemBirths.create(10057, 'Owned', [70, 71], draft)
        f.ownership.stageItemInsertion(id, f.content.stockId, 958, draft)
      }),
    /footprint.*outside|source grid/i,
  )
  assert.deepEqual(f.state(), before)
  assert.equal(f.manager.entities.has('authority:item:1'), false)
})

test('actual Gold inserts into exhausted captured stock without a critter cache or NPC maintenance', async t => {
  const f = await fixture(t, { nativeItems: true, stockRecipient: true }),
    stock = f.manager.entities.get(f.content.stockId),
    inventory = stock.container.inventory,
    before = f.state(),
    actorGold = f.gold.amount(f.actor.sourcePath)
  let id = ''
  const tx = f.prepare(draft => {
    f.lifecycle.destroy(f.item(0).sourcePath, draft, f.invocation)
    f.gold.transfer(f.actor.sourcePath, f.content.stockId, 7, draft, f.invocation)
    id = f.ownership.ownedEntries(f.content.stockId, draft).at(-1).id
    assert.equal(f.gold.amount(f.content.stockId, draft), 7)
    assert.equal(f.gold.recipientPile(f.content.stockId, draft), undefined)
    assert.equal(f.ownership.itemView(id, draft).invLocation, 0)
    assert.equal(f.host.reviewStockContainer(stock), true)
    assert.equal(stock.container.inventory[0].id, f.item(0).sourcePath)
  })
  tx.commit()
  const pile = f.manager.entities.get(id)
  assert.equal(pile.base.type, 'Gold')
  assert.equal(pile.item.parent, f.content.stockId)
  assert.equal(pile.item.invLocation, 0)
  assert.equal(stock.container.inventory.at(-1).id, id)
  assert.equal(stock.container.inventory.at(-1).slot, 27)
  assert.equal(f.gold.amount(f.content.stockId), 7)
  assert.equal(f.gold.amount(f.actor.sourcePath), actorGold - 7)
  assert.equal(Object.hasOwn(stock.container, 'goldId'), false)
  assert.equal(f.host.reviewStockContainer(stock), true)
  assert.deepEqual(f.maintenance, [])
  f.ownership.validateCurrent()
  f.gold.validateCurrent()
  tx.rollback()
  assert.deepEqual(f.state(), before)
  sameRef(stock.container.inventory, inventory, 'Gold stock insertion rollback restores the original source list')
})

test('a stale stock Container field blocks prepared native item and Gold insertion before publication', async t => {
  for (const currency of [false, true]) {
    const f = await fixture(t, { nativeItems: true, stockRecipient: true }),
      stock = f.manager.entities.get(f.content.stockId),
      before = f.state(),
      difficulty = stock.container.lockDifficulty
    const tx = f.prepare(draft => {
      if (currency) {
        f.lifecycle.destroy(f.item(0).sourcePath, draft, f.invocation)
        f.gold.transfer(f.actor.sourcePath, f.content.stockId, 7, draft, f.invocation)
      } else {
        const id = f.itemBirths.create(10057, 'Owned', [70, 71], draft),
          result = api.checkOriginalInventoryInsertion(f.host.nativeItemInsertionHost(id, f.content.stockId, draft))
        f.ownership.stageItemInsertion(id, f.content.stockId, result.inventoryLocation, draft)
      }
    })
    stock.container.lockDifficulty++
    assert.throws(() => tx.commit(), /Container.*fields|captured source|source.*projection|Selected/i)
    stock.container.lockDifficulty = difficulty
    assert.deepEqual(f.state(), before)
    assert.equal(
      [...f.manager.entities.keys()].some(id => id.startsWith('authority:item:') || id.startsWith('authority:gold:')),
      false,
    )
  }
})

test('source repair no-op admits only the exact current PC and stock with independent counts and selector1 ART', async t => {
  const f = await fixture(t),
    before = f.state(),
    stock = f.manager.entities.get(f.content.stockId),
    stockInventory = stock.container.inventory,
    pcInventory = f.actor.critter.inventory
  const tx = f.prepare(draft => {
    const pc = f.ownership.inventoryOwnerView(f.actor.id, draft),
      owner = f.ownership.inventoryOwnerView(f.content.stockId, draft)
    sameRef(pc.entity, f.actor, 'PC alias resolves the captured actor')
    sameRef(owner.entity, stock, 'stock owner resolves exact Container')
    assert.equal(pc.inventoryIndex, 2)
    assert.equal(owner.inventoryIndex, 28)
    assert.equal(Object.isFrozen(owner.entries), true)
    assert.equal(Object.isFrozen(owner.entries[0]), true)
    for (const id of [...pc.entries, ...owner.entries].map((entry: any) => entry.id))
      assert.equal(f.ownership.itemView(id, draft).projectedInventory, true)
    assert.equal(f.host.assertInventoryRepairNoop(f.actor.id, draft), undefined)
    assert.equal(f.host.assertInventoryRepairNoop(f.content.stockId, draft), undefined)
    assert.equal((f.startup.templates.gold.inventoryArt.rawId >>> 12) & 3, 1)
    assert.equal((f.startup.templates.clothing.inventoryArt.rawId >>> 12) & 3, 1)
    assert.equal(
      f.content.fixedItems.every(
        (item: any) => item.inventoryArt.rawId >>> 28 === 6 && ((item.inventoryArt.rawId >>> 12) & 3) === 1,
      ),
      true,
    )
  })
  tx.commit()
  assert.deepEqual(f.state(), before)
  tx.rollback()
  assert.deepEqual(f.state(), before)
  sameRef(stock.container.inventory, stockInventory, 'repair no-op preserves stock array')
  sameRef(f.actor.critter.inventory, pcInventory, 'repair no-op preserves PC array')
  assert.throws(
    () => f.prepare(draft => f.host.assertInventoryRepairNoop(f.generator.copySource.npc.sourceId, draft)),
    /outside the current PC and captured stock/,
  )
  assert.deepEqual(f.state(), before)
})

test('repair admission rejects duplicate/count, parent, Inventory and ART changes without repairing physical source', async t => {
  const f = await fixture(t),
    stock = f.manager.entities.get(f.content.stockId),
    container = stock.container,
    item = f.item(1),
    count = container.inventoryIndex,
    first = container.inventory[0],
    parent = item.item.parent,
    art = item.visual.classes.current.rawId,
    before = f.state()
  const changes: [string, () => void, () => void][] = [
    [
      'independent count',
      () => {
        container.inventoryIndex = count - 1
      },
      () => {
        container.inventoryIndex = count
      },
    ],
    [
      'duplicate list entry',
      () => {
        container.inventory[0] = { id: item.sourcePath, slot: 0 }
      },
      () => {
        container.inventory[0] = first
      },
    ],
    [
      'parent',
      () => {
        item.item.parent = f.actor.sourcePath
      },
      () => {
        item.item.parent = parent
      },
    ],
    [
      'Inventory',
      () => {
        item.base.flags.remove('Inventory')
      },
      () => {
        item.base.flags.add('Inventory')
      },
    ],
    [
      'ART source projection',
      () => {
        item.visual.classes.current.rawId = art + 1
      },
      () => {
        item.visual.classes.current.rawId = art
      },
    ],
  ]
  for (const [label, mutate, restore] of changes) {
    mutate()
    assert.throws(
      () => f.prepare(draft => f.host.assertInventoryRepairNoop(f.content.stockId, draft)),
      /inventory|source|fields|parent|flag|projection|reciprocal/i,
      label,
    )
    restore()
    f.ownership.validateCurrent()
    assert.deepEqual(f.state(), before)
  }
  const pcCount = f.actor.critter.inventoryIndex
  f.actor.critter.inventoryIndex = pcCount + 1
  assert.throws(
    () => f.prepare(draft => f.host.assertInventoryRepairNoop(f.actor.sourcePath, draft)),
    /count|inventory/i,
  )
  assert.equal(f.actor.critter.inventoryIndex, pcCount + 1, 'rejection does not normalize the native count')
  f.actor.critter.inventoryIndex = pcCount
  assert.deepEqual(f.state(), before)
})

test('same-draft recreated PC Gold proves projected Inventory before physical flags or registration change', async t => {
  const f = await fixture(t),
    before = f.state(),
    originalInventory = f.actor.critter.inventory
  let id = '',
    pending: any
  const tx = f.prepare(draft => {
    f.gold.adjust(f.actor.sourcePath, -400, draft, f.invocation)
    f.gold.adjust(f.actor.sourcePath, 7, draft, f.invocation)
    id = f.gold.recipientPile(f.actor.sourcePath, draft).id
    pending = f.ownership.itemView(id, draft).entity
    assert.equal(pending.base.flags.has('Inventory'), false)
    assert.equal(f.manager.entities.has(id), false)
    assert.equal(f.ownership.itemView(id, draft).projectedInventory, true)
    assert.deepEqual(
      f.ownership.inventoryOwnerView(f.actor.sourcePath, draft).entries.map((row: any) => row.id),
      [f.clothing.sourcePath, id],
    )
    f.host.assertInventoryRepairNoop(f.actor.sourcePath, draft)
  })
  tx.commit()
  sameRef(f.manager.entities.get(id), pending, 'shared registration installs exact pending Gold')
  assert.equal(pending.base.flags.has('Inventory'), true)
  assert.equal(f.gold.amount(f.actor.sourcePath), 7)
  f.ownership.validateCurrent()
  f.gold.validateCurrent()
  tx.rollback()
  assert.deepEqual(f.state(), before)
  sameRef(f.actor.critter.inventory, originalInventory, 'Gold repair proof preserves rewind array')
  assert.equal(f.manager.entities.has(id), false)
})

test('private stock browse preserves source order and exact existing ART proofs with only intrinsic Gold quantity', async t => {
  const f = await fixture(t),
    before = f.state()
  let rows: any
  const tx = f.prepare(draft => {
    rows = f.host.browseStock(f.content.stockId, draft)
  })
  assert.equal(Object.isFrozen(rows), true)
  assert.equal(rows.length, 28)
  assert.deepEqual(
    rows.map((row: any) => row.id),
    f.content.fixedItems.map((row: any) => row.sourceId),
  )
  rows.forEach((row: any, index: number) => {
    const source = f.content.fixedItems[index]
    assert.equal(Object.isFrozen(row), true)
    assert.equal(Object.isFrozen(row.footprint), true)
    assert.equal(Object.isFrozen(row.inventoryArt), true)
    assert.equal(row.type, source.type)
    assert.equal(row.prototypeId, source.prototypeId)
    assert.equal(row.inventoryLocation, source.barter.inventoryLocation)
    assert.deepEqual(row.footprint, source.footprint)
    sameRef(row.inventoryArt, source.inventoryArt, 'browse retains the bound source ART proof')
    assert.equal(row.identified, false)
    assert.deepEqual(
      Object.keys(row).sort(),
      [
        'footprint',
        'id',
        'identified',
        'inventoryArt',
        'inventoryLocation',
        'prototypeId',
        'type',
        ...(index === 0 ? ['quantity'] : []),
      ].sort(),
    )
  })
  assert.equal(rows[0].quantity, 1143)
  assert.equal(
    rows.slice(1).every((row: any) => !Object.hasOwn(row, 'quantity')),
    true,
  )
  tx.commit()
  tx.rollback()
  assert.deepEqual(f.state(), before)
  assert.throws(() => f.prepare(draft => f.host.browseStock(f.actor.sourcePath, draft)), /captured stock Container/)
})

test('native merchant sweep, source repair, horizontal arrangement and private browse share one reversible candidate', async t => {
  const f = await fixture(t),
    graph = f.birth(),
    before = f.state(),
    stock = f.manager.entities.get(f.content.stockId),
    stockInventory = stock.container.inventory,
    expectedIds = f.content.fixedItems.slice(1).map((row: any) => row.sourceId),
    expected = expectedIds.map((id: string, index: number) => ({
      id,
      inventoryLocation: Math.floor(index / 5) * 20 + (index % 5) * 2,
    }))
  let rows: any, plan: any
  const tx = f.prepare(draft => {
    draft.random(1, 1000)
    f.gold.stageRecipient(graph.npc.sourcePath, draft)
    f.gold.transfer(f.content.stockId, graph.npc.sourcePath, 1143, draft, f.invocation)
    const candidate = f.ownership.inventoryOwnerView(f.content.stockId, draft)
    assert.equal(candidate.inventoryIndex, 27)
    assert.equal(stock.container.inventoryIndex, 28)
    assert.deepEqual(
      candidate.entries.map((row: any) => row.id),
      expectedIds,
    )
    f.ownership.identifyItems(expectedIds, draft)
    f.host.assertInventoryRepairNoop(f.actor.sourcePath, draft)
    f.host.assertInventoryRepairNoop(f.content.stockId, draft)
    plan = f.host.stageStockArrangement(f.content.stockId, draft)
    rows = f.host.browseStock(f.content.stockId, draft)
    assert.deepEqual(plan, { kind: 'arranged', locations: expected })
    assert.deepEqual(
      rows.map((row: any) => ({ id: row.id, inventoryLocation: row.inventoryLocation })),
      expected,
    )
    assert.equal(
      rows.every((row: any) => row.identified && !Object.hasOwn(row, 'quantity')),
      true,
    )
    assert.equal(f.item(1).item.invLocation, 2)
    assert.equal(f.item(1).item.flags.has('Identified'), false)
    assert.equal(stock.container.inventory.length, 28, 'staging keeps captured physical stock intact')
  })
  tx.commit()
  assert.equal(stock.container.inventoryIndex, 27)
  assert.equal(f.gold.amount(f.content.stockId), 0)
  assert.deepEqual(
    stock.container.inventory.map((entry: any) => entry.id),
    expectedIds,
  )
  assert.deepEqual(
    expectedIds.map((id: string) => ({ id, inventoryLocation: f.ownership.itemView(id).invLocation })),
    expected,
  )
  assert.equal(
    expectedIds.every((id: string) => f.ownership.isIdentified(id)),
    true,
  )
  f.ownership.validateCurrent()
  f.gold.validateCurrent()
  tx.rollback()
  assert.deepEqual(f.state(), before)
  sameRef(stock.container.inventory, stockInventory, 'merchant rollback restores exact original stock array')
  assert.deepEqual(
    rows.map((row: any) => ({ id: row.id, inventoryLocation: row.inventoryLocation })),
    expected,
    'private DTOs remain immutable snapshots after rewind',
  )
})

test('stock arrangement rejects unswept Gold and foreign owners rather than falling back to NPC placement', async t => {
  const f = await fixture(t),
    before = f.state()
  assert.throws(() => f.prepare(draft => f.host.stageStockArrangement(f.content.stockId, draft)), /Gold must be swept/)
  assert.throws(
    () => f.prepare(draft => f.host.stageStockArrangement(f.actor.sourcePath, draft)),
    /captured stock Container/,
  )
  assert.throws(
    () => f.prepare(draft => f.host.stageStockArrangement(f.generator.copySource.npc.sourceId, draft)),
    /captured stock Container/,
  )
  assert.deepEqual(f.state(), before)
})

test('private stock rows include real pending Food, Written and Generic source5 births without exposing stale fields', async t => {
  const f = await fixture(t, { nativeItems: true, stockRecipient: true }),
    before = f.state(),
    ids: string[] = []
  let rows: any
  const tx = f.prepare(draft => {
    for (const [index, basic] of [10057, 14062, 15065].entries()) {
      const id = f.itemBirths.create(basic, 'Owned', [70 + index, 71], draft),
        result = api.checkOriginalInventoryInsertion(f.host.nativeItemInsertionHost(id, f.content.stockId, draft))
      assert.equal(result.code, 0)
      f.ownership.stageItemInsertion(id, f.content.stockId, result.inventoryLocation, draft)
      ids.push(id)
    }
    f.ownership.identifyItems(ids, draft)
    f.host.assertInventoryRepairNoop(f.content.stockId, draft)
    rows = f.host.browseStock(f.content.stockId, draft)
    assert.deepEqual(
      rows.slice(-3).map((row: any) => [row.id, row.type, row.inventoryLocation, row.identified]),
      [
        [ids[0], 'Food', 106, true],
        [ids[1], 'Written', 108, true],
        [ids[2], 'Generic', 120, true],
      ],
    )
    for (const id of ids) {
      const item = f.ownership.itemView(id, draft).entity,
        row = rows.find((row: any) => row.id === id),
        template = f.itemBirths.sourceMember(item).template
      sameRef(row.inventoryArt, template.inventoryArt, 'pending browse retains the exact branded recipe ART proof')
      assert.equal(f.manager.entities.has(id), false)
      assert.equal(item.item.flags.has('Identified'), false)
      assert.equal(Object.hasOwn(row, 'quantity'), false)
    }
  })
  tx.commit()
  assert.equal(f.ownership.inventoryOwnerView(f.content.stockId).inventoryIndex, 31)
  for (const id of ids) {
    assert.equal(f.manager.entities.has(id), true)
    assert.equal(f.ownership.isIdentified(id), true)
  }
  tx.rollback()
  assert.deepEqual(f.state(), before)
  assert.equal(
    ids.some(id => f.manager.entities.has(id)),
    false,
  )
})

test('same-draft stock Gold browse uses its currency quantity and startup ART proof before physical enrollment', async t => {
  const f = await fixture(t, { nativeItems: true, stockRecipient: true }),
    before = f.state()
  let id = '',
    row: any,
    pending: any
  const tx = f.prepare(draft => {
    f.lifecycle.destroy(f.item(0).sourcePath, draft, f.invocation)
    f.gold.transfer(f.actor.sourcePath, f.content.stockId, 7, draft, f.invocation)
    id = f.ownership.ownedEntries(f.content.stockId, draft).at(-1).id
    pending = f.ownership.itemView(id, draft).entity
    assert.equal(f.ownership.itemView(id, draft).projectedInventory, true)
    assert.equal(pending.base.flags.has('Inventory'), false)
    f.ownership.identifyItems([id], draft)
    f.host.assertInventoryRepairNoop(f.content.stockId, draft)
    row = f.host.browseStock(f.content.stockId, draft).at(-1)
    assert.equal(row.id, id)
    assert.equal(row.type, 'Gold')
    assert.equal(row.quantity, 7)
    assert.equal(row.identified, true)
    sameRef(
      row.inventoryArt,
      f.startup.templates.gold.inventoryArt,
      'born Gold uses its actual smaller startup ART proof',
    )
    const capturedGold = f.content.fixedItems.find(
      (source: any) => source.sourceId === f.content.initialStockGold.sourceId,
    )
    assert.ok(capturedGold, 'initial Gold source facts exist in the complete captured item partition')
    assert.equal(Object.hasOwn(row.inventoryArt, 'sourceEntry'), false)
    assert.equal(row.inventoryArt.rawId === capturedGold.inventoryArt.rawId, false)
    assert.equal(f.manager.entities.has(id), false)
  })
  tx.commit()
  sameRef(f.manager.entities.get(id), pending, 'Gold browse does not replace the allocated instance')
  assert.equal(pending.gold.quantity, row.quantity)
  assert.equal(f.ownership.isIdentified(id), true)
  tx.rollback()
  assert.deepEqual(f.state(), before)
})

test('stale private browse facts or late source drift reject before shared registration and preserve rollback', async t => {
  const f = await fixture(t, { nativeItems: true }),
    before = f.state(),
    item = f.item(1),
    discipline = item.item.discipline,
    pools = () => Object.fromEntries(Object.entries(f.manager.poolStats()).map(([id, row]: any) => [id, row.used])),
    baselinePools = pools()
  assert.throws(
    () =>
      f.prepare(draft => {
        f.host.browseStock(f.content.stockId, draft)
        f.ownership.identifyItems([item.sourcePath], draft)
      }),
    /candidate facts changed/,
  )
  assert.deepEqual(f.state(), before)
  let id = '',
    pending: any
  const tx = f.prepare(draft => {
    draft.random(1, 1000)
    id = f.itemBirths.create(10057, 'Owned', [70, 71], draft)
    pending = f.ownership.itemView(id, draft).entity
    f.host.browseStock(f.content.stockId, draft)
  })
  item.item.discipline = discipline + 1
  assert.throws(() => tx.commit(), /source|fields|changed|Selected/i)
  assert.equal(f.manager.entities.has(id), false, 'stale source guard prevents shared registration')
  item.item.discipline = discipline
  assert.deepEqual(f.state(), before)
  assert.deepEqual(pools(), baselinePools)
  assert.equal(f.itemBirths.sourceMember(pending), null, 'discard revokes the rejected allocation witness')
  const late = f.prepare(draft => {
    f.gold.adjust(f.actor.sourcePath, -400, draft, f.invocation)
    f.gold.adjust(f.actor.sourcePath, 7, draft, f.invocation)
    f.host.assertInventoryRepairNoop(f.actor.sourcePath, draft)
    f.host.browseStock(f.content.stockId, draft)
  }, true)
  assert.throws(() => late.commit(), /late merchant host fault/)
  assert.deepEqual(f.state(), before)
  assert.deepEqual(pools(), baselinePools)
})

test('source inventory capabilities retain constructor bindings and reject retained draft use', async t => {
  const f = await fixture(t),
    before = f.state()
  Object.assign(f.hostOptions, {
    gold: () => null,
    content: structuredClone(f.content),
    ownership: Object.create(f.ownership),
  })
  let retained: any
  const tx = f.prepare(draft => {
    retained = draft
    f.host.assertInventoryRepairNoop(f.actor.id, draft)
    f.host.browseStock(f.content.stockId, draft)
  })
  assert.throws(() => f.host.browseStock(f.content.stockId, retained), /sealed|revoked|active|draft|prepar/i)
  assert.throws(() => f.host.assertInventoryRepairNoop(f.actor.id, retained), /sealed|revoked|active|draft|prepar/i)
  assert.throws(() => f.host.stageStockArrangement(f.content.stockId, retained), /sealed|revoked|active|draft|prepar/i)
  tx.commit()
  tx.rollback()
  assert.deepEqual(f.state(), before)
})

test('fixed Food, Generic and Written purchases keep exact source quotes, PC repair and candidate carrying reciprocal', async t => {
  const f = await fixture(t, { nativeItems: true, weights: true }),
    before = f.state(),
    pcInventory = f.actor.critter.inventory,
    stock = f.manager.entities.get(f.content.stockId),
    stockInventory = stock.container.inventory,
    ids = [1, 26, 27].map(slot => f.item(slot).sourcePath)
  let privateInventory: any
  const tx = f.prepare(draft => {
    f.gold.adjust(f.actor.sourcePath, -7, draft, f.invocation)
    for (const [index, id] of ids.entries()) {
      const item = f.ownership.itemView(id, draft).entity,
        source = f.content.fixedItems.find((row: any) => row.sourceId === id)
      assert.ok(source, 'transferred fixed source exists')
      const original = f.host.barterItemFacts(id, draft),
        insertion = f.host.nativeItemInsertionHost(id, index % 2 ? f.actor.sourcePath : f.actor.id, draft)
      assert.equal(insertion.holderType, 'Pc')
      assert.equal(insertion.readMagicTechComplexity(), -40)
      assert.equal(insertion.readCurrentWeight(), 40 + index * 5)
      assert.equal(insertion.readIncomingWeight(), 5)
      assert.equal(insertion.readCarryCapacity(), 4000)
      assert.deepEqual(original, { ...source.barter, itemFlags: source.barter.itemFlags & ~1 })
      f.ownership.identifyItems([id], draft)
      const result = f.nativeTransfers.transfer(id, index % 2 ? f.actor.sourcePath : f.actor.id, draft, f.invocation)
      assert.deepEqual(result, { ok: true, source: 'held', inventoryLocation: 4 + index * 2 })
      const current = f.host.barterItemFacts(id, draft)
      assert.equal(current.itemFlags, source.barter.itemFlags | 1)
      assert.equal(current.inventoryLocation, 4 + index * 2)
      assert.equal(current.magicTechComplexity, -40)
      assert.equal(current.worth, source.barter.worth)
      f.host.assertHeldNativeItemDecayNoop(id, draft)
      assert.equal(item.item.parent, f.content.stockId, 'same-draft quote does not mutate the real source item')
    }
    f.host.assertInventoryRepairNoop(f.actor.id, draft)
    f.host.assertInventoryRepairNoop(f.content.stockId, draft)
    privateInventory = f.ownership.actorInventory(draft)
    assert.equal(privateInventory.code, undefined)
    assert.equal(privateInventory.items.length, 5)
    assert.deepEqual(
      privateInventory.items.filter((row: any) => ids.includes(row.id)).map((row: any) => [row.type, row.weight]),
      [
        ['Food', 5],
        ['Generic', 5],
        ['Written', 5],
      ],
    )
    assert.equal(privateInventory.items.find((row: any) => row.type === 'Gold').quantity, 393)
    assert.equal(privateInventory.carrying.weight, 55)
    assert.equal(privateInventory.carrying.capacity, 4000)
    assert.equal(f.starterGold.gold.quantity, 400)
    assert.equal(f.actor.critter.inventory.length, 2)
  })
  tx.commit()
  f.ownership.validateCurrent()
  f.gold.validateCurrent()
  assert.equal(f.ownership.actorInventory().carrying.weight, 55)
  assert.equal(f.gold.amount(f.actor.sourcePath), 393)
  for (const id of ids) {
    assert.equal(f.ownership.itemView(id).parent, f.actor.sourcePath)
    assert.equal(f.host.reviewNativeItem(f.ownership.itemView(id).entity), true)
  }
  f.ownership.validateCheckpointWeight(f.ownership.checkpointStates(), 55)
  assert.throws(() => f.ownership.validateCheckpointWeight(f.ownership.checkpointStates(), 54), /carrying capacity/)
  tx.rollback()
  assert.deepEqual(f.state(), before)
  sameRef(f.actor.critter.inventory, pcInventory, 'purchase rollback restores exact PC array')
  sameRef(stock.container.inventory, stockInventory, 'purchase rollback restores exact stock array')
  assert.equal(
    privateInventory.items.find((row: any) => row.type === 'Gold').quantity,
    393,
    'detached private candidate DTO retains its staged quantity',
  )
})

test('source insertion enforces real PC capacity, native120-cell geometry and nonzero complexity without guessed backgrounds', async t => {
  let capacity = 44
  const f = await fixture(t, { nativeItems: true, weights: true, pcCapacity: () => capacity }),
    id = f.item(1).sourcePath,
    before = f.state()
  const rejected = f.prepare(draft => {
    assert.deepEqual(api.checkOriginalInventoryInsertion(f.host.nativeItemInsertionHost(id, f.actor.id, draft)), {
      code: 1,
    })
    assert.deepEqual(f.nativeTransfers.transfer(id, f.actor.id, draft, f.invocation), {
      ok: false,
      reason: 'cannot-insert',
      code: 1,
    })
  })
  rejected.commit()
  rejected.rollback()
  assert.deepEqual(f.state(), before)
  capacity = 45
  const accepted = f.prepare(draft => {
    const host = f.host.nativeItemInsertionHost(id, f.actor.sourcePath, draft)
    assert.equal(host.readBackgroundId(), 0)
    assert.deepEqual(api.checkOriginalInventoryInsertion(host), { code: 0, inventoryLocation: 4 })
    assert.deepEqual(f.nativeTransfers.transfer(id, f.actor.sourcePath, draft, f.invocation), {
      ok: true,
      source: 'held',
      inventoryLocation: 4,
    })
    assert.equal(f.ownership.actorInventory(draft).carrying.weight, 45)
  })
  accepted.commit()
  accepted.rollback()
  assert.deepEqual(f.state(), before)
  f.actor.pc.background = 72
  assert.throws(
    () =>
      f.prepare(draft => api.checkOriginalInventoryInsertion(f.host.nativeItemInsertionHost(id, f.actor.id, draft))),
    /background.*source/,
  )
  f.actor.pc.background = 0
  const changed = f.prepare(draft => f.nativeTransfers.transfer(id, f.actor.id, draft, f.invocation))
  f.actor.pc.background = 72
  assert.throws(() => changed.commit(), /background.*source/)
  f.actor.pc.background = 0
  assert.deepEqual(f.state(), before)
  const positive = await fixture(t, { nativeItems: true, weights: true, recipeComplexity: 17 }),
    positiveBefore = positive.state()
  const tx = positive.prepare(draft => {
    const born = positive.itemBirths.create(10057, 'Owned', [70, 71], draft),
      host = positive.host.nativeItemInsertionHost(born, positive.actor.id, draft)
    assert.equal(host.readMagicTechComplexity(), 17)
    assert.equal(host.readIncomingWeight(), 9)
    assert.deepEqual(api.checkOriginalInventoryInsertion(host), { code: 0, inventoryLocation: 4 })
    assert.throws(
      () =>
        api.buildOriginalInventoryOccupancy('Pc', [
          { id: born, inventoryLocation: 120, footprint: () => ({ columns: 2, rows: 2 }) },
        ]),
      /outside/,
    )
  })
  tx.commit()
  tx.rollback()
  positive.actor.pc.background = 72
  assert.throws(
    () =>
      positive.prepare(draft => {
        const born = positive.itemBirths.create(10057, 'Owned', [70, 71], draft)
        api.checkOriginalInventoryInsertion(positive.host.nativeItemInsertionHost(born, positive.actor.id, draft))
      }),
    /background.*source/,
  )
  assert.throws(
    () => positive.prepare(draft => positive.host.assertInventoryRepairNoop(positive.actor.id, draft)),
    /background.*source/,
  )
  positive.actor.pc.background = 0
  assert.deepEqual(positive.state(), positiveBefore)
  let pendingId = ''
  const profileDrift = positive.prepare(draft => {
    pendingId = positive.itemBirths.create(10057, 'Owned', [70, 71], draft)
    assert.equal(positive.nativeTransfers.transfer(pendingId, positive.actor.id, draft, positive.invocation).ok, true)
  })
  positive.actor.pc.background = 72
  assert.throws(() => profileDrift.commit(), /background.*source/)
  positive.actor.pc.background = 0
  assert.deepEqual(positive.state(), positiveBefore)
  assert.equal(
    positive.manager.entities.has(pendingId),
    false,
    'profile preflight rejects before the pending native allocation registers',
  )
})

test('source quotes and held no-decay policy reject graph lookalikes, ground items and source drift without partial transfer', async t => {
  const f = await fixture(t, { nativeItems: true, weights: true }),
    item = f.item(1),
    id = item.sourcePath,
    before = f.state(),
    discipline = item.item.discipline
  const nonordinary = f.prepare(draft => {
    assert.equal(f.host.barterItemFacts(f.item(0).sourcePath, draft), null)
    assert.equal(f.host.barterItemFacts(f.clothing.sourcePath, draft), null)
  })
  nonordinary.commit()
  nonordinary.rollback()
  const fake = f.manager.stageEntity('owned:source5-lookalike', structuredClone(f.catalog.templates[0].sourceRaw))
  fake.entity.sourcePath = fake.entity.id
  fake.entity.map = f.map
  try {
    assert.equal(f.host.reviewNativeItem(fake.entity), false)
    assert.throws(() => f.prepare(draft => f.host.barterItemFacts(fake.entity.sourcePath, draft)), /missing|destroyed/)
    assert.throws(
      () => f.prepare(draft => f.host.assertHeldNativeItemDecayNoop(fake.entity.sourcePath, draft)),
      /reviewed ordinary/,
    )
  } finally {
    fake.dispose()
  }
  assert.throws(
    () =>
      f.prepare(draft => {
        const removal = f.lifecycle.forceRemove(id, f.content.stockId, draft, f.invocation)
        f.ownership.finishDrop(id, removal, { mapId: 'Owned', location: [24, 25] }, draft)
        f.host.assertHeldNativeItemDecayNoop(id, draft)
      }),
    /held PC or stock/,
  )
  assert.deepEqual(f.state(), before)
  const stale = f.prepare(draft => {
    f.host.barterItemFacts(id, draft)
    f.gold.adjust(f.actor.sourcePath, -7, draft, f.invocation)
    assert.equal(f.nativeTransfers.transfer(id, f.actor.id, draft, f.invocation).ok, true)
    f.ownership.actorInventory(draft)
  })
  item.item.discipline = discipline + 1
  assert.throws(() => stale.commit(), /source|changed|differ/i)
  item.item.discipline = discipline
  assert.deepEqual(f.state(), before)
  const late = f.prepare(draft => {
    f.host.barterItemFacts(id, draft)
    f.gold.adjust(f.actor.sourcePath, -7, draft, f.invocation)
    assert.equal(f.nativeTransfers.transfer(id, f.actor.id, draft, f.invocation).ok, true)
    f.host.assertInventoryRepairNoop(f.actor.id, draft)
  }, true)
  assert.throws(() => late.commit(), /late merchant host fault/)
  assert.deepEqual(f.state(), before)
})

test('purchased source5 Food, Written and Generic retain private carrying lineage through rewind and fresh restore', async t => {
  const f = await fixture(t, { nativeItems: true, weights: true }),
    baseline = f.state(),
    ids: string[] = []
  const tx = f.prepare(draft => {
    f.gold.adjust(f.actor.sourcePath, -9, draft, f.invocation)
    for (const basic of [10057, 14062, 15065]) {
      const id = f.itemBirths.create(basic, 'Owned', [70, 71], draft)
      assert.equal(f.nativeTransfers.transfer(id, f.content.stockId, draft, f.invocation).ok, true)
      const original = f.host.barterItemFacts(id, draft)
      assert.equal(original.magicTechComplexity, -16)
      assert.equal(f.host.weight(f.ownership.itemView(id, draft).entity), 9)
      f.ownership.identifyItems([id], draft)
      assert.equal(f.nativeTransfers.transfer(id, f.actor.sourcePath, draft, f.invocation).ok, true)
      assert.equal(f.host.barterItemFacts(id, draft).itemFlags & 1, 1)
      ids.push(id)
    }
    f.host.assertInventoryRepairNoop(f.actor.id, draft)
    f.host.assertInventoryRepairNoop(f.content.stockId, draft)
    const inventory = f.ownership.actorInventory(draft)
    assert.equal(inventory.code, undefined)
    assert.equal(inventory.carrying.weight, 67)
    assert.equal(inventory.items.find((row: any) => row.type === 'Gold').quantity, 391)
  })
  tx.commit()
  f.ownership.validateCurrent()
  f.gold.validateCurrent()
  f.itemBirths.validateCurrent()
  const saved = f.state(),
    live = ids.map(id => f.manager.entities.get(id))
  assert.deepEqual(
    ids.map(id => [
      f.ownership.itemView(id).entity.base.type,
      f.ownership.itemView(id).parent,
      f.ownership.itemView(id).invLocation,
    ]),
    [
      ['Food', f.actor.sourcePath, 4],
      ['Written', f.actor.sourcePath, 6],
      ['Generic', f.actor.sourcePath, 8],
    ],
  )
  const restore = (target: any, state: any, expectedWeight: number) => {
    const items = target.itemBirths.stageRestore(state.itemBirths, state.ownership),
      money = target.gold.stageRestore(state.currency, state.ownership),
      sectors = new api.AuthoritySectorPlacement()
    const registration = target.gold.transactions.prepareRegistration([...items.allocations, ...money.allocations]),
      born = items.prepare(registration, sectors),
      currency = money.prepare(sectors, born.universe, registration)
    target.ownership.validateCheckpointWeight(state.ownership, expectedWeight, currency.universe)
    assert.throws(
      () => target.ownership.validateCheckpointWeight(state.ownership, expectedWeight - 1, currency.universe),
      /carrying capacity/,
    )
    const sector = sectors.prepare(),
      scripts = target.scripts.engine.prepareRestore(state.scripts, (id: string) => {
        const item = born.getObject(id)
        if (item !== undefined) return item
        const pile = currency.getObject(id)
        return pile === undefined ? target.scripts.engine.host.getObject(id) : pile
      })
    const participants = [
      registration,
      currency.ownership,
      sector,
      born.metadata,
      currency.currency,
      { apply: () => scripts.commit(), rollback: () => scripts.rollback() },
    ]
    let applied = 0
    try {
      for (const participant of participants) {
        participant.apply()
        applied++
      }
      target.ownership.validateCurrent()
      target.gold.validateCurrent()
      target.itemBirths.validateCurrent()
    } catch (error) {
      while (applied) participants[--applied].rollback()
      items.discard()
      money.discard()
      throw error
    }
    registration.publish()
    scripts.flushEffects()
  }
  restore(f, baseline, 40)
  assert.deepEqual(f.state(), baseline)
  ids.forEach((id, index) => {
    sameRef(f.manager.entities.get(id), live[index], 'checkpoint rewind retains the future allocation')
    assert.equal(f.itemBirths.isActive(id), false)
    assert.equal(f.ownership.items.has(id), false)
  })
  restore(f, saved, 67)
  assert.deepEqual(f.state(), saved)
  ids.forEach((id, index) =>
    sameRef(f.manager.entities.get(id), live[index], 'same-world restore retains exact native allocation'),
  )
  const fresh = await fixture(t, { nativeItems: true, weights: true })
  restore(fresh, saved, 67)
  assert.deepEqual(fresh.state(), saved)
  for (const [index, id] of ids.entries()) {
    const entity = fresh.manager.entities.get(id)
    assert.ok(entity !== live[index], 'fresh restore uses a different exact allocation')
    assert.equal(fresh.host.reviewNativeItem(entity), true)
    assert.equal(fresh.host.weight(entity), 9)
    assert.equal(fresh.ownership.isIdentified(id), true)
  }
  assert.equal(fresh.ownership.actorInventory().carrying.weight, 67)
  const repaired = fresh.prepare(draft => {
    fresh.host.assertInventoryRepairNoop(fresh.actor.id, draft)
    for (const id of ids) {
      fresh.host.assertHeldNativeItemDecayNoop(id, draft)
      assert.equal(fresh.host.barterItemFacts(id, draft).itemFlags & 1, 1)
    }
  })
  repaired.commit()
  repaired.rollback()
})

test('PC sale rows and source condition follow exact purchased fixed items and permit a same-draft return to stock', async t => {
  const f = await fixture(t, { nativeItems: true, weights: true }),
    item = f.item(1),
    id = item.sourcePath,
    source = f.content.fixedItems[1]
  const empty = f.prepare(draft => {
    assert.deepEqual(f.host.pcSaleRows(draft), [])
    assert.equal(f.host.saleItemFacts(f.starterGold.sourcePath, draft), null)
    assert.equal(f.host.saleItemFacts(f.clothing.sourcePath, draft), null)
  })
  empty.commit()
  empty.rollback()
  assert.throws(() => f.prepare(draft => f.host.saleItemFacts(id, draft)), /held by.*PC/)
  let row: any, facts: any
  const purchase = f.prepare(draft => {
    assert.equal(f.nativeTransfers.transfer(id, f.actor.id, draft, f.invocation).ok, true)
    f.ownership.identifyItems([id], draft)
    facts = f.host.saleItemFacts(id, draft)
    row = f.host.pcSaleRows(draft)[0]
    assert.deepEqual(facts, {
      ...source.barter,
      itemFlags: source.barter.itemFlags | 1,
      inventoryLocation: 4,
      basicPrototypeId: source.prototypeId - 20,
      currentAid: source.sale.currentAid,
      hpMaximum: source.sale.hpMaximum,
      hpCurrent: source.sale.hpCurrent,
    })
    assert.equal(row.id, id)
    assert.equal(row.type, 'Food')
    assert.equal(row.inventoryLocation, 4)
    assert.equal(row.identified, true)
    sameRef(row.inventoryArt, source.inventoryArt, 'sale page retains the exact native inventory ART proof')
    assert.equal(Object.isFrozen(row), true)
    assert.equal(Object.isFrozen(facts), true)
    assert.equal(Object.hasOwn(row, 'quantity'), false)
    assert.equal(item.item.parent, f.content.stockId, 'sale projection does not eagerly write the purchased item')
  })
  purchase.commit()
  assert.equal(f.ownership.itemView(id).entity === item, true)
  const beforeSale = f.state(),
    late = f.prepare(draft => {
      assert.equal(f.host.saleItemFacts(id, draft).basicPrototypeId, source.prototypeId - 20)
      assert.equal(f.nativeTransfers.transfer(id, f.content.stockId, draft, f.invocation).ok, true)
      assert.deepEqual(f.host.pcSaleRows(draft), [])
      f.host.assertInventoryRepairNoop(f.actor.id, draft)
      f.host.assertInventoryRepairNoop(f.content.stockId, draft)
    }, true)
  assert.throws(() => late.commit(), /late merchant host fault/)
  assert.deepEqual(f.state(), beforeSale)
  const returned = f.prepare(draft => {
    f.host.saleItemFacts(id, draft)
    assert.equal(f.nativeTransfers.transfer(id, f.content.stockId, draft, f.invocation).ok, true)
    assert.deepEqual(f.host.pcSaleRows(draft), [])
    f.host.assertHeldNativeItemDecayNoop(id, draft)
  })
  returned.commit()
  f.ownership.validateCurrent()
  assert.equal(f.ownership.itemView(id).entity === item, true)
  assert.equal(f.ownership.itemView(id).parent, f.content.stockId)
  assert.equal(f.ownership.actorInventory().carrying.weight, 40)
  assert.throws(() => f.prepare(draft => f.host.saleItemFacts(id, draft)), /held by.*PC/)
  assert.equal(row.inventoryLocation, 4, 'prior private sale row is a detached scalar snapshot')
})

test('native source5 sale facts expose raw condition and Stolen bit without granting merchant acceptance or trusting live drift', async t => {
  const f = await fixture(t, { nativeItems: true, weights: true, recipeHealth: [7, -2, 3], recipeItemFlags: 0x8180 }),
    before = f.state()
  let id = '',
    entity: any
  const tx = f.prepare(draft => {
    id = f.itemBirths.create(10057, 'Owned', [70, 71], draft)
    entity = f.ownership.itemView(id, draft).entity
    assert.equal(f.nativeTransfers.transfer(id, f.actor.id, draft, f.invocation).ok, true)
    const facts = f.host.saleItemFacts(id, draft)
    assert.equal(facts.basicPrototypeId, 10057)
    assert.equal(facts.currentAid, f.recipeSource!.groundId)
    assert.equal(facts.hpMaximum, 5)
    assert.equal(facts.hpCurrent, 2)
    assert.equal(facts.itemFlags & 0x8000, 0x8000)
    assert.equal(facts.itemFlags & 1, 0)
    assert.equal(f.host.pcSaleRows(draft).length, 1)
  })
  tx.commit()
  f.ownership.validateCurrent()
  const held = f.state()
  const health = entity.base.health,
    oldDamage = health.damage
  health.damage = oldDamage + 1
  assert.throws(() => f.prepare(draft => f.host.saleItemFacts(id, draft)), /source|fields|changed/i)
  assert.throws(() => f.prepare(draft => f.host.pcSaleRows(draft)), /source|fields|changed/i)
  health.damage = oldDamage
  assert.deepEqual(f.state(), held)
  const stale = f.prepare(draft => {
    f.host.saleItemFacts(id, draft)
    assert.equal(f.nativeTransfers.transfer(id, f.content.stockId, draft, f.invocation).ok, true)
  })
  health.damage = oldDamage + 1
  assert.throws(() => stale.commit(), /source|fields|changed/i)
  health.damage = oldDamage
  assert.deepEqual(f.state(), held)
  const fake = f.manager.stageEntity('owned:forged-sale', structuredClone(f.catalog.templates[0].sourceRaw))
  fake.entity.sourcePath = fake.entity.id
  fake.entity.map = f.map
  fake.entity.item.parent = f.actor.sourcePath
  fake.entity.base.flags.add('Inventory')
  try {
    assert.throws(() => f.prepare(draft => f.host.saleItemFacts(fake.entity.sourcePath, draft)), /held by.*PC/)
  } finally {
    fake.dispose()
  }
  assert.notEqual(
    JSON.stringify(held),
    JSON.stringify(before),
    'the real retained birth remains independently owned after rejected sale proofs',
  )
})

test('immutable merchant JSON clone cache returns fresh detached mutable fixed copied Gold and stock expectations', async t => {
  const f = await fixture(t),
    publicBefore = api.readOriginalMerchantSourceCopyDiagnostics(),
    goldSource = f.content.fixedItems.find((row: any) => row.type === 'Gold')
  assert.ok(goldSource, 'fixed Gold source exists')
  const raws: Record<string, any>[] = [
    f.content.fixedItems[1].raw,
    f.content.copiedItems[0].raw,
    goldSource.raw,
    f.content.stockRaw,
  ]
  assert.deepEqual(f.host.footprint(f.item(1)), { columns: 2, rows: 2 })
  assert.equal(f.host.reviewStockContainer(f.manager.entities.get(f.content.stockId)), true)
  const publicAfter = api.readOriginalMerchantSourceCopyDiagnostics()
  assert.ok(publicAfter.registered > 0)
  assert.ok(
    publicAfter.nativeCopies - publicBefore.nativeCopies >= 2,
    'the real Host item and stock methods consume cached detached copies',
  )
  assert.equal(publicAfter.fallbacks, publicBefore.fallbacks)
  assert.equal(Object.isFrozen(publicAfter), true)
  const clone = structuredClone
  for (const raw of raws) {
    assert.equal(
      api.testHasMerchantSourceBytes(raw),
      true,
      'actual branded ordinary JSON source must reach the cached path',
    )
    const before = JSON.stringify(raw),
      expected = clone(raw),
      first = api.testCloneMerchantSourceDocument(clone, raw),
      second = api.testCloneMerchantSourceDocument(clone, raw)
    assert.deepEqual(first, expected)
    assert.deepEqual(second, expected)
    const pairs: [any, any][] = [[first, raw]]
    while (pairs.length) {
      const [actual, source] = pairs.pop()!
      if (!source || typeof source !== 'object') continue
      assert.notEqual(actual, source)
      assert.equal(Object.isFrozen(actual), false)
      assert.equal(Object.getPrototypeOf(actual), Array.isArray(source) ? Array.prototype : Object.prototype)
      assert.deepEqual(Reflect.ownKeys(actual), Reflect.ownKeys(source))
      for (const key of Object.keys(source)) {
        const descriptor = Object.getOwnPropertyDescriptor(actual, key)!
        assert.equal(Object.hasOwn(descriptor, 'value'), true)
        assert.equal(descriptor.writable, true)
        assert.equal(descriptor.configurable, true)
        assert.equal(descriptor.enumerable, true)
        if (source[key] && typeof source[key] === 'object') pairs.push([actual[key], source[key]])
      }
    }
    if (first.Item) {
      first.Item.parent = 'owned:held'
      first.Item.invLocation = 1000
      first.Item.flags = ['Identified']
      first.Base.flags = ['Inventory']
      first.Base.location = [31, 32]
      first.Base.offset = [2, -1]
      expected.Item.parent = 'owned:held'
      expected.Item.invLocation = 1000
      expected.Item.flags = ['Identified']
      expected.Base.flags = ['Inventory']
      expected.Base.location = [31, 32]
      expected.Base.offset = [2, -1]
    }
    if (first.Gold) {
      first.Gold.quantity = 200
      expected.Gold.quantity = 200
    }
    if (first.Container) {
      first.Container.inventory = [{ id: 'owned:held', slot: 0 }]
      first.Container.inventoryIndex = 1
      expected.Container.inventory = [{ id: 'owned:held', slot: 0 }]
      expected.Container.inventoryIndex = 1
    }
    assert.deepEqual(first, expected)
    assert.equal(JSON.stringify(raw), before)
    assert.deepEqual(
      api.testCloneMerchantSourceDocument(clone, raw),
      second,
      'no earlier mutable result can poison private bytes',
    )
  }
})

test('merchant clone cache keeps unbranded mutable sources and changed selected clone suppliers on the legacy call', async t => {
  const f = await fixture(t),
    raw = f.content.fixedItems[1].raw,
    clone = structuredClone,
    mutable = clone(raw)
  assert.equal(api.testHasMerchantSourceBytes(mutable), false)
  const mutableBefore = api.readOriginalMerchantSourceCopyDiagnostics()
  assert.deepEqual(api.testCloneMerchantSourceDocument(clone, mutable), mutable)
  const mutableAfter = api.readOriginalMerchantSourceCopyDiagnostics()
  assert.equal(mutableAfter.nativeCopies, mutableBefore.nativeCopies)
  assert.equal(mutableAfter.fallbacks, mutableBefore.fallbacks + 1)
  assert.throws(
    () => api.testEnrollMerchantSourceDocuments({ ...f.content, stockRaw: mutable }),
    /uncaptured merchant definition/,
  )
  const original = Object.getOwnPropertyDescriptor(globalThis, 'structuredClone')!
  let selections = 0,
    calls = 0,
    last: unknown
  const selected = function (this: unknown, value: any) {
    'use strict'
    assert.equal(this, undefined)
    calls++
    last = value
    return clone(value)
  }
  Object.defineProperty(globalThis, 'structuredClone', {
    configurable: true,
    enumerable: original.enumerable,
    get() {
      selections++
      return selected
    },
  })
  try {
    const result = api.testCloneMerchantSourceDocument(structuredClone, mutable)
    assert.deepEqual(result, mutable)
    assert.notEqual(result, mutable)
    assert.equal(selections, 1)
    assert.equal(calls, 1)
    assert.equal(last, mutable)
    calls = 0
    selections = 0
    last = undefined
    assert.deepEqual(f.host.footprint(f.item(1)), { columns: 2, rows: 2 })
    assert.equal(selections, 1, 'the real call site selects its callee once')
    assert.equal(calls, 1)
    assert.equal(last, raw)
  } finally {
    Object.defineProperty(globalThis, 'structuredClone', original)
  }
  assert.equal(f.host.reviewStockContainer(f.manager.entities.get(f.content.stockId)), true)
})

test('later live projection observers see detached mutable expected fields and cannot poison cached merchant Source', async t => {
  const f = await fixture(t),
    entity = f.item(1),
    raw = f.content.fixedItems[1].raw,
    point = entity.base.location,
    pointDescriptor = Object.getOwnPropertyDescriptor(point, 'toPlainObject'),
    pointRead = point.toPlainObject,
    entriesDescriptor = Object.getOwnPropertyDescriptor(Object, 'entries')!,
    entries = Object.entries,
    before = JSON.stringify(raw)
  let armed = true,
    observed = 0
  Object.defineProperty(point, 'toPlainObject', {
    configurable: true,
    value: function () {
      const value = Reflect.apply(pointRead, this, [])
      if (armed) {
        armed = false
        Object.defineProperty(Object, 'entries', {
          ...entriesDescriptor,
          value: function (value: unknown) {
            if (
              value &&
              typeof value === 'object' &&
              Object.hasOwn(value, 'weight') &&
              Object.hasOwn(value, 'invLocation')
            ) {
              observed++
              assert.notEqual(value, raw.Item)
              assert.equal(Object.isFrozen(value), false)
              ;(value as any).weight = (raw.Item as { weight: number }).weight + 1
            }
            return Reflect.apply(entries, Object, [value])
          },
        })
      }
      return value
    },
  })
  try {
    assert.throws(() => f.host.footprint(entity), /component fields differ/)
    assert.ok(observed > 0)
    assert.equal(JSON.stringify(raw), before)
  } finally {
    Object.defineProperty(Object, 'entries', entriesDescriptor)
    if (pointDescriptor) Object.defineProperty(point, 'toPlainObject', pointDescriptor)
    else Reflect.deleteProperty(point, 'toPlainObject')
  }
  assert.deepEqual(f.host.footprint(entity), { columns: 2, rows: 2 })
  f.ownership.validateCurrent()
  const weight = entity.item.weight
  try {
    entity.item.weight = weight + 1
    assert.throws(() => f.host.footprint(entity), /component fields differ/)
  } finally {
    entity.item.weight = weight
  }
  assert.deepEqual(f.host.footprint(entity), { columns: 2, rows: 2 })
  assert.equal(JSON.stringify(raw), before)
})

test('publication footprints avoid a deep copy but still reject changed merchant source fields', async t => {
  const f = await fixture(t),
    entity = f.item(1),
    raw = f.content.fixedItems[1].raw
  const expected = JSON.stringify(raw),
    copies = api.readOriginalMerchantSourceCopyDiagnostics()
  assert.deepEqual(f.host.footprint(entity, true), { columns: 2, rows: 2 })
  assert.deepEqual(api.readOriginalMerchantSourceCopyDiagnostics(), copies)

  const weight = entity.item.weight
  try {
    entity.item.weight = weight + 1
    assert.throws(() => f.host.footprint(entity, true), /component fields differ/)
  } finally {
    entity.item.weight = weight
  }
  assert.deepEqual(f.host.footprint(entity, true), { columns: 2, rows: 2 })
  assert.equal(JSON.stringify(raw), expected)
})

test('inherited native Deserializer buffer setters cannot observe merchant bytes and repair restores native copies', async t => {
  const f = await fixture(t),
    raw = f.content.fixedItems[1].raw,
    clone = structuredClone,
    Deserializer = (await import('node:v8')).Deserializer,
    prototype = Deserializer.prototype,
    parent = Object.getPrototypeOf(prototype),
    buffer = Object.getOwnPropertyDescriptor(prototype, 'buffer'),
    objectBuffer = Object.getOwnPropertyDescriptor(Object.prototype, 'buffer')
  assert.equal(parent, Object.prototype)
  assert.equal(buffer, undefined)
  assert.equal(objectBuffer, undefined)
  let calls = 0
  for (const target of [prototype, Object.prototype]) {
    const before = api.readOriginalMerchantSourceCopyDiagnostics()
    Object.defineProperty(target, 'buffer', {
      configurable: true,
      set() {
        calls++
        throw Error('private serialized bytes must not reach this setter')
      },
    })
    try {
      assert.deepEqual(api.testCloneMerchantSourceDocument(clone, raw), clone(raw))
      const after = api.readOriginalMerchantSourceCopyDiagnostics()
      assert.equal(calls, 0)
      assert.equal(after.nativeCopies, before.nativeCopies)
      assert.equal(after.fallbacks, before.fallbacks + 1)
    } finally {
      Reflect.deleteProperty(target, 'buffer')
    }
  }
  const before = api.readOriginalMerchantSourceCopyDiagnostics()
  assert.deepEqual(api.testCloneMerchantSourceDocument(clone, raw), clone(raw))
  assert.equal(api.readOriginalMerchantSourceCopyDiagnostics().nativeCopies, before.nativeCopies + 1)
  assert.equal(calls, 0)
})
