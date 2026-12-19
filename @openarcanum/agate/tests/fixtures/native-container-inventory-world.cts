// SPDX-License-Identifier: GPL-3.0-or-later
// Same encoded source fixture composition as original-merchant-inventory-host;
// a genuine native Container catalogue/coordinator is added before Gold. No
// existing test module is imported and no retail Source admission is claimed.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { originalMerchantInventoryFixture } =
  require('./original-merchant-inventory.cts') as import('./original-merchant-inventory.cts').OwnedOriginalMerchantInventoryFixtures
const { originalStartupFixture } =
  require('./original-startup.cts') as import('./original-startup.cts').OwnedOriginalStartupFixtures
const { originalInventoryRecipesFixture } =
  require('./original-inventory-recipes.cts') as import('./original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
const { originalItemBirthTerrainFixture } =
  require('./original-item-birth-terrain.cts') as import('./original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
const { originalContainerBirthSourceFixture } =
  require('./authority-container-births.cts') as import('./authority-container-births.cts').OwnedAuthorityContainerBirthFixtures
async function nativeContainerInventoryFixture(
  api: any,
  t: import('node:test').TestContext,
  options: {
    runtimeInventoryProfile?: boolean
    gold?: boolean
    bindings?: boolean
    nativeItems?: boolean
    stockRecipient?: boolean
    weights?: boolean
    pcCapacity?: () => number | null
    recipeComplexity?: number
    recipeHealth?: readonly [number, number, number]
    recipeItemFlags?: number
    retailDecay?: boolean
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
  const goldId = 'owned:original-starter-gold',
    clothingId = 'owned:original-starter-clothing'
  const actor = attach(
    await manager.newEntity('0', {
      Base: { prototype: 16086 },
      Critter: {
        inventory: [
          { id: goldId, slot: 0 },
          { id: clothingId, slot: 1 },
        ],
        inventoryIndex: 2,
        goldId,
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
  const starterGold = await starterItem(goldId, startup.templates.gold, 0),
    clothing = await starterItem(clothingId, startup.templates.clothing, 2)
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
  let decay: any = null,
    gold: any = null,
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
  const containerSource = originalContainerBirthSourceFixture(api),
    containerCatalog = await containerSource.load()
  prototypeDocuments.set('3043', structuredClone(containerCatalog.template.sourceRaw))
  await manager.loadPrototype('3043', '3043')
  const transactions = new api.AuthorityItemTransactions(ownership, manager)
  const containers = new api.AuthorityContainerBirths({
    ownership,
    factory: manager,
    catalog: containerCatalog,
    transactions,
    terrainAt: originalItemBirthTerrainFixture(api).terrainAt,
  })
  const containerInventory = new api.AuthorityNativeContainerInventory({ ownership, containers, merchant: host })
  const grid = containerInventory.originalGrid(host.originalGrid)
  if (options.bindings !== false) {
    ownership.bindIdentificationProfile((entity: any) => host.identificationSource(entity))
    ownership.bindOriginalItemGrid(
      (entity: any) => host.itemGridSource(entity),
      (snapshot: any, records: any, owners: any) => grid.validateOwnership(snapshot, records, owners),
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
      transactions,
      template: { basicPrototypeId: 9056, prototypeId: 9076, raw: startup.templates.gold.raw },
      existingIds: [goldId, content.initialStockGold.sourceId],
      recipientIds: [actor.sourcePath, ...(options.stockRecipient ? [content.stockId] : [])],
      cacheOwnerIds: [actor.sourcePath],
      insertionProfile: 'original-grid-v1',
      originalGrid: grid,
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
  const scripts: import('../../dist-types/server/authority/AuthorityScripts').default = Reflect.construct(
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
        ...(options.retailDecay
          ? {
              dispatchHostEvent(event: any, draft: any) {
                if (!decay || event.kind !== 'original-item-decay') throw Error('Unexpected owned retail decay event')
                decay.dispatch(event, draft)
              },
            }
          : {}),
        itemObject(id: string, draft?: any) {
          const owner = ownership.inventoryOwnerRecord(id, draft)
          if (owner)
            return {
              id,
              type: owner.entity.base.type,
              prototype: owner.entity.base.prototype,
              mapId: owner.entity.map.id,
              location: [owner.entity.base.location.x, owner.entity.base.location.y],
            }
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
  if (options.retailDecay)
    decay = new api.AuthorityOriginalItemDecay({
      ownership,
      lifecycle,
      merchant: host,
      gold,
      initialProcessCount: 1,
      editor: false,
      clockIdentity: 'owned-native-container-item-decay-zero-origin',
      dateTime(draft: any) {
        const value = draft.gameClockMs()
        return { days: Math.floor(value / 86400000), milliseconds: value % 86400000 }
      },
      assertDraft(draft: any) {
        scripts.engine.assertDraft(draft)
      },
    })
  const nativeTransfers = new api.AuthorityWholeItemTransfer({
    ownership,
    lifecycle,
    insertionHost: (id: string, recipient: string, draft: any) =>
      containerInventory.nativeItemInsertionHost(id, recipient, draft),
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
    cancelDecay: (id: string, draft: any) => {
      if (decay) decay.cancel(id, draft)
      else host.assertHeldNativeItemDecayNoop(id, draft)
    },
    scheduleDecay: (id: string, delay: number, draft: any) => {
      if (decay) decay.schedule(id, delay, draft)
      else host.assertHeldNativeItemDecayNoop(id, draft)
    },
  })
  t.after(() => {
    scripts.dispose()
    decay?.dispose()
    itemBirths?.clear()
    gold?.clear()
    births.dispose()
    containers.clear()
    host.disposeItemSpellSources()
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
    ...(decay ? { decay: decay.snapshot() } : {}),
    ownership: ownership.checkpointStates(),
    currency: gold?.checkpoint(),
    scripts: scripts.engine.snapshot(),
    births: births.snapshot(),
    ...(itemBirths ? { itemBirths: itemBirths.checkpoint() } : {}),
  })
  const item = (slot: number) => sourceEntities.get(content.fixedItems[slot].sourceId)
  return {
    decay,
    containerSource,
    containerCatalog,
    containers,
    containerInventory,
    grid,
    transactions,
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

module.exports = { nativeContainerInventoryFixture }
export type NativeContainerInventoryFixtures = {
  nativeContainerInventoryFixture: typeof nativeContainerInventoryFixture
}
