// SPDX-License-Identifier: GPL-3.0-or-later
// Real authority services over independently authored native bytes. The source
// census and setup seams are fixture inputs, never production permissions.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { originalMerchantInventoryFixture } =
  require('./original-merchant-inventory.cts') as import('./original-merchant-inventory.cts').OwnedOriginalMerchantInventoryFixtures
const { originalStartupFixture } =
  require('./original-startup.cts') as import('./original-startup.cts').OwnedOriginalStartupFixtures
const { originalInventoryRecipesFixture } =
  require('./original-inventory-recipes.cts') as import('./original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
const { originalItemBirthTerrainFixture } =
  require('./original-item-birth-terrain.cts') as import('./original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
const { native } =
  require('./original-generators.cts') as import('./original-generators.cts').OwnedOriginalGeneratorsFixtures
async function originalStockAuthorityFixture(
  api: any,
  settings: {
    persistent?: boolean
    destroyVetoSlot?: number
    transferVeto?: boolean
    randomProfile?: string
    prepareSource?(source: any): any
    prepareRecipeSource?(source: ReturnType<typeof originalInventoryRecipesFixture>): void
    installWorld?(world: any): Promise<void>
  } = {},
) {
  const source = await originalMerchantInventoryFixture(api, { runtimeInventoryProfile: true }),
    startup = await originalStartupFixture(api).load()
  const setup = (await settings.prepareSource?.(source)) || {}
  const json = (name: string): any => JSON.parse(source.files.get(name)!.toString('utf8'))
  if (settings.persistent) {
    // Re-encode the mobile/facts/runtime from authored native fields, rather
    // than asserting Persistent on a mutable runtime object or caller flag.
    const row = source.descriptor.stockItems[1],
      facts = json(row.facts.path),
      record = facts.mobile
    const replacement = native(
      record.type,
      record.prototype,
      record.sourceEntry,
      'mobile',
      { ...record.fields, ITEM_FLAGS: 0x180 | 0x2000 },
      record.serializedId.id,
    )
    facts.mobile = replacement.record
    facts.effectiveFields = formats.resolveOriginalEntityFields(replacement.record, facts.prototype)
    const raw = json(row.runtime.path)
    raw.Item.flags.push('Persistent')
    const put = (ref: any, bytes: Buffer) => {
      source.files.set(ref.path, bytes)
      ref.sha256 = createHash('sha256').update(bytes).digest('hex')
    }
    put(row.source, replacement.bytes)
    put(row.facts, Buffer.from(JSON.stringify(facts)))
    put(row.runtime, Buffer.from(JSON.stringify(raw)))
  }
  const documents = new Map<string, any>()
  for (const row of [
    ...source.generatorDocument.prototypes,
    ...source.descriptor.prototypes,
    source.stock.prototype,
    ...source.generatorDocument.reviewedUnlistedItems.map((row: any) => row.prototype),
  ])
    documents.set(String(row.prototypeId), json(row.runtime.path))
  documents.set(
    '16086',
    setup.playerRaw || {
      Base: { type: 'Pc', prototype: 16086, location: [3, 4], offset: [0, 0], flags: [] },
      Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null },
      Pc: { flags: [], background: 0 },
    },
  )
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents.get(id))
        },
      },
    })
  for (const id of documents.keys()) await manager.loadPrototype(id, id)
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
    getSectorFromLocation(point: any) {
      const key = `${point.x >> 6},${point.y >> 6}`
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)
    },
  }
  const attach = (entity: any, sourceId: string) => {
    entity.sourcePath = sourceId
    entity.map = map
    ;(map.getTile(entity.base.location.x, entity.base.location.y)[entity.base.type] ||= {})[entity.id] = entity
    map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
    return entity
  }
  const entities = new Map<string, any>()
  for (const member of [
    source.generatorDocument.seed,
    ...source.generatorDocument.children,
    ...source.generatorDocument.reviewedUnlistedItems,
    source.stock,
    ...source.descriptor.stockItems,
  ])
    entities.set(
      member.sourceId,
      attach(await manager.newEntity(member.sourceId, json(member.runtime.path)), member.sourceId),
    )
  await settings.installWorld?.({ source, documents, manager, map, entities, attach })
  source.reader.entities = entities
  source.reader.generator = await api.loadOriginalGenerators(source.generatorDocument, source.reader)
  source.reader.inventorySources = await api.loadOriginalInventorySources(source.inventoryDocument, source.reader)
  const content = await source.load(),
    generator = source.reader.generator,
    goldId = 'owned-starter-gold',
    clothingId = 'owned-starter-clothing'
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
    documents.set(String(template.prototypeId), structuredClone(template.raw))
    await manager.loadPrototype(String(template.prototypeId), String(template.prototypeId))
  }
  for (const [id, template, cell] of [
    [goldId, startup.templates.gold, 0],
    [clothingId, startup.templates.clothing, 2],
  ] as const) {
    const raw = structuredClone(template.raw)
    raw.Base.location = [3, 4]
    raw.Base.flags.push('Inventory')
    raw.Item.parent = actor.sourcePath
    raw.Item.invLocation = cell
    if (raw.Gold) raw.Gold.quantity = startup.content.goldQuantity
    attach(await manager.newEntity(id, raw), id)
  }
  const quarantine = generator.reviewedUnlistedItems.map((row: any) => ({
    entity: entities.get(row.sourceId),
    owner: entities.get(row.ownerId),
    review: () => api.matchesOriginalGeneratorDocument(entities.get(row.sourceId), row.raw),
  }))
  let gold: any, itemBirths: any, npcBirths: any, social: any, progression: any
  const clothing = manager.entities.get(clothingId)
  const ownership = new api.InventoryOwnership(map, actor, {
    inventorySources: source.reader.inventorySources,
    reviewedUnlistedItems: quarantine,
    getCarryCapacity: () => (progression ? progression.carryCapacity() : null),
    reviewedCarriedArmor: [
      {
        id: clothingId,
        source: startup.content.clothing,
        review(entity: any) {
          const expected = structuredClone(startup.templates.clothing.raw)
          expected.Base.location = [3, 4]
          expected.Base.flags.push('Inventory')
          expected.Item.parent = actor.sourcePath
          expected.Item.invLocation = 2
          return entity === clothing && api.matchesOriginalGeneratorDocument(entity, expected)
        },
      },
    ],
  })
  const checkWield = (id: string, draft: any) => {
    if (!social) throw Error('Generation-only fixture invoked NPC equipment maintenance')
    social.stageNpcCheckWield(id, draft)
  }
  const host = new api.OriginalMerchantInventoryHost({
    content,
    generator,
    startup,
    ownership,
    gold: () => gold ?? null,
    sourceMember: (entity: any, universe: any) => npcBirths?.sourceMember(entity, universe) ?? null,
    itemSourceMember: (entity: any, universe?: any) => itemBirths?.sourceMember(entity, universe) ?? null,
    pcCarryCapacity: () => {
      if (!progression) throw Error('Container generation read PC carry capacity')
      return progression.carryCapacity()
    },
    npcCarryCapacity: (entity: any) => {
      if (!social || !npcBirths?.sourceMember(entity)?.active)
        throw Error('NPC carry capacity requires exact source social profile')
      return 4000
    },
    stageNpcCheckWield: checkWield,
  })
  ownership.bindIdentificationProfile((entity: any) => host.identificationSource(entity))
  ownership.bindOriginalItemGrid(
    (entity: any) => host.itemGridSource(entity),
    (saved: any, records: any) => host.validateOwnership(saved, records),
  )
  const hooks: { point: number; id: string; parent: string | null; location: number[] }[] = [],
    decay: string[] = [],
    notices: string[] = []
  let hookAction: ((point: number, id: string, draft: any) => boolean | void) | null = null
  const recordHook = (point: number, id: string, draft: any) => {
    const view = ownership.itemView(id, draft)
    hooks.push({ point, id, parent: view?.parent ?? null, location: view ? [...view.location] : [] })
  }
  const lifecycle = new api.AuthorityItemLifecycle({
    ownership,
    reviewItem: (entity: any) => gold?.reviewGold(entity) === true || host.reviewNativeItem(entity),
    invokeHook(point: number, id: string, _triggerer: string, draft: any) {
      recordHook(point, id, draft)
      return (
        hookAction?.(point, id, draft) !== false &&
        !(point === 2 && id === content.fixedItems[settings.destroyVetoSlot ?? -1]?.sourceId)
      )
    },
    stageNpcCheckWield: checkWield,
  })
  gold = new api.AuthorityGold({
    ownership,
    factory: manager,
    template: { basicPrototypeId: 9056, prototypeId: 9076, raw: startup.templates.gold.raw },
    existingIds: [goldId, content.initialStockGold.sourceId],
    recipientIds: [actor.sourcePath, content.stockId],
    cacheOwnerIds: [actor.sourcePath],
    insertionProfile: 'original-grid-v1',
    originalGrid: host.originalGrid,
    terrainAt: (mapId: string, point: [number, number]) => terrain.terrainAt(mapId, point),
    reviewAdditionalRecipient: (entity: any, universe: any) => host.reviewAdditionalRecipient(entity, universe),
    lifecycle: () => lifecycle,
    invokeHook(point: number, id: string, _triggerer: string, _extra: any, draft: any) {
      recordHook(point, id, draft)
      return hookAction?.(point, id, draft) !== false
    },
  })
  const recipeSource = originalInventoryRecipesFixture(api)
  for (const basic of recipeSource.basics)
    recipeSource.replacePrototype(basic, record => {
      record.fields.ITEM_MAGIC_WEIGHT_ADJ = 0
    })
  settings.prepareRecipeSource?.(recipeSource)
  const catalog = await recipeSource.load()
  for (const template of catalog.templates) {
    documents.set(String(template.prototypeId), structuredClone(template.sourceRaw))
    await manager.loadPrototype(String(template.prototypeId), String(template.prototypeId))
  }
  const terrain = originalItemBirthTerrainFixture(api)
  itemBirths = new api.AuthorityItemBirths({
    ownership,
    factory: manager,
    catalog,
    transactions: gold.transactions,
    terrainAt: terrain.terrainAt,
  })
  ownership.bindNativeItemProfile(
    (entity: any) => host.reviewNativeItem(entity),
    (entity: any, universe?: any) => host.weight(entity, universe),
  )
  const pendingDecay = new WeakMap<object, string[]>()
  const nativeTransfers = new api.AuthorityWholeItemTransfer({
    ownership,
    lifecycle,
    insertionHost: (id: string, holder: string, draft: any) => host.nativeItemInsertionHost(id, holder, draft),
    invokeHook(point: number, id: string, _triggerer: string, _extra: any, draft: any) {
      recordHook(point, id, draft)
      return hookAction?.(point, id, draft) !== false && !(settings.transferVeto && point === 4)
    },
    stageNpcCheckWield: checkWield,
    cancelDecay(id: string, draft: any) {
      host.assertHeldNativeItemDecayNoop(id, draft)
      let staged = pendingDecay.get(draft)
      if (!staged) {
        staged = []
        pendingDecay.set(draft, staged)
        const candidate = staged,
          before = decay.length
        draft.enlist({
          apply() {
            decay.push(...candidate)
          },
          rollback() {
            decay.splice(before)
          },
        })
      }
      staged.push(id)
    },
    scheduleDecay(id: string, _delay: number, draft: any) {
      host.assertHeldNativeItemDecayNoop(id, draft)
    },
  })
  const options = {
    content,
    catalog,
    host,
    ownership,
    gold,
    itemBirths,
    lifecycle,
    nativeTransfers,
    terrainAt: terrain.terrainAt,
  }
  const service = new api.AuthorityOriginalStockGeneration(options),
    invocation = { scriptId: 'owned:stock-generation', playerId: '0', triggererId: '0' }
  let due: any
  const resolver = {
    contentIdentity: 'owned-stock-refresh-scripts',
    resolve: (id: string) =>
      id === 'arcanum:2816'
        ? api.defineScript({ id, name: 'Owned source attachment', realm: 'server', entryPoints: { 0() {} } })
        : id === 'owned:off'
          ? api.defineScript({
              id,
              name: 'Owned same-draft Off',
              realm: 'server',
              entryPoints: {
                0(ctx: any) {
                  ctx.game.toggleOff(ctx.attachee, true)
                },
              },
            })
          : undefined,
  }
  const scripts: any = Reflect.construct(api.AuthorityScripts, [
    map,
    actor,
    resolver,
    undefined,
    () => {},
    undefined,
    undefined,
    {
      randomProfile: settings.randomProfile ?? 'original-lcg15-v1',
      currency: gold,
      items: lifecycle,
      critterConditions: {
        isDead: (id: string, draft: any) => due.readTalkConditions(id, draft).dead,
        hasSurrendered: (id: string, draft: any) => due.readTalkConditions(id, draft).surrendered,
      },
      itemObject(id: string, draft?: any) {
        const view = ownership.itemView(id, draft)
        return view ? { id, type: view.entity.base.type, mapId: view.map.id, location: view.location } : null
      },
      finalizeDraft(draft: any) {
        gold.transactions.finalizeDraft(draft)
        ownership.finalizeDraft(draft)
        social?.finalizeDraft(draft)
      },
      dispatchHostEvent(event: any, draft: any) {
        due.dispatch(event, draft, invocation)
      },
    },
  ])
  const engine = scripts.engine
  engine
    .prepareDraft((draft: any) => {
      draft.seedOriginalRandom(123)
    })
    .commit()
  for (const member of [generator.copySource.npc, ...generator.copySource.children]) {
    const slots = new Map<number, any>()
    for (const [slot, state] of Object.entries(member.slots) as [string, any][]) {
      slots.set(Number(slot), structuredClone(state))
      if (state.scriptId !== null) engine.registerAttachment(`${member.sourceId}#${slot}`, state)
    }
    scripts.bindings.set(member.sourceId, slots)
  }
  for (const event of [api.Manager.ENTITY_CREATED, api.Manager.COMPONENT_ADDED, api.Manager.ENTITY_REMOVE])
    manager.messenger.listenTo(event, () => notices.push(event))
  const state = () => ({
    items: itemBirths.checkpoint(),
    gold: gold.checkpoint(),
    ownership: ownership.checkpointStates(),
    scripts: engine.snapshot(),
  })
  const used = (): Record<string, number> =>
    Object.fromEntries(Object.entries(manager.poolStats()).map(([name, value]: any) => [name, value.used]))
  const assertUsed = (expected: Record<string, number>) => {
    const actual = used()
    for (const name of new Set([...Object.keys(expected), ...Object.keys(actual)]))
      assert.equal(actual[name] ?? 0, expected[name] ?? 0, `bounded pool ${name}`)
  }
  const prepare = (action = (draft: any) => service.generate(draft, invocation), late = false) =>
    engine.prepareDraft((draft: any) => {
      action(draft)
      if (late)
        draft.enlist({
          apply() {
            throw Error('owned late stock fault')
          },
          rollback() {},
        })
    })
  const restore = (saved: any) => {
    const items = itemBirths.stageRestore(saved.items, saved.ownership),
      money = gold.stageRestore(saved.gold, saved.ownership),
      sectors = new api.AuthoritySectorPlacement()
    const registration = gold.transactions.prepareRegistration([...items.allocations, ...money.allocations]),
      item = items.prepare(registration, sectors),
      currency = money.prepare(sectors, item.universe, registration),
      sector = sectors.prepare()
    const scripts = engine.prepareRestore(saved.scripts, (id: string) => {
      const born = item.getObject(id)
      if (born !== undefined) return born
      const pile = currency.getObject(id)
      return pile === undefined ? engine.host.getObject(id) : pile
    })
    const participants = [
      registration,
      currency.ownership,
      sector,
      item.metadata,
      currency.currency,
      { apply: () => scripts.commit(), rollback: () => scripts.rollback() },
    ]
    let applied = 0
    return {
      apply() {
        try {
          for (const participant of participants) {
            participant.apply()
            applied++
          }
          itemBirths.validateCurrent()
          gold.validateCurrent()
        } catch (error) {
          while (applied) participants[--applied].rollback()
          items.discard()
          money.discard()
          throw error
        }
      },
      publish() {
        registration.publish()
        scripts.flushEffects()
      },
    }
  }
  return {
    source,
    content,
    generator,
    catalog,
    recipeSource,
    manager,
    map,
    actor,
    ownership,
    host,
    gold,
    lifecycle,
    nativeTransfers,
    itemBirths,
    terrain,
    service,
    options,
    invocation,
    engine,
    scripts,
    entities,
    hooks,
    decay,
    notices,
    state,
    used,
    assertUsed,
    prepare,
    restore,
    setNpcBirths(value: any) {
      npcBirths = value
    },
    setDue(value: any) {
      due = value
    },
    setSocial(value: any, character: any) {
      social = value
      progression = character
    },
    setHook(value: typeof hookAction) {
      hookAction = value
    },
  }
}

module.exports = { originalStockAuthorityFixture }
export type OwnedStockAuthorityFixture = { originalStockAuthorityFixture: typeof originalStockAuthorityFixture }

/** Complete authored72-NPC source census with real State/NPC retained births.
 * These native bytes are owned test inputs, not the retail source admission. */
async function originalStockRefreshFixture(
  api: any,
  settings: {
    born?: boolean
    near?: boolean
    prepareRecipeSource?(source: ReturnType<typeof originalInventoryRecipesFixture>): void
  } = {},
) {
  const { originalMerchantFixture } = require('./original-merchant.cts') as {
    originalMerchantFixture: import('./original-merchant.cts').OwnedOriginalMerchantFixture
  }
  const { oid, sparse } =
    require('./original-generators.cts') as import('./original-generators.cts').OwnedOriginalGeneratorsFixtures
  const owned = originalMerchantFixture({ objects: api.objects, converter: api.social, runtime: api.socialRuntime }),
    merchant = owned.fixture()
  const extra: { sourceId: string; mapId: string; record: any; prototype: any; raw: any; prototypeRaw: any }[] = []
  const seedFields = merchant.prototype.fields
  const visual = (rawId: number) =>
    formats.resolveOriginalVisualArt(rawId, { missingArt: Buffer.alloc(44), mes: new Map() }).visual
  let seedFacts: any,
    playerRaw: any,
    sourceNpcId = '',
    soggId = ''
  const f = await originalStockAuthorityFixture(api, {
    prepareRecipeSource: settings.prepareRecipeSource,
    prepareSource(source) {
      const json = (name: string) => JSON.parse(source.files.get(name)!.toString()),
        put = (ref: any, value: unknown) => {
          const bytes = Buffer.isBuffer(value) ? value : Buffer.from(JSON.stringify(value))
          source.files.set(ref.path, bytes)
          ref.sha256 = createHash('sha256').update(bytes).digest('hex')
        }
      const rewriteMember = (row: any, changes: Record<string, unknown>) => {
        const facts = json(row.facts.path),
          mobile = facts.mobile,
          oldRaw = json(row.runtime.path),
          priorFields = facts.effectiveFields,
          priorArt = priorFields.CURRENT_AID >>> 0
        const replacement = native(
          mobile.type,
          mobile.prototype,
          mobile.sourceEntry,
          'mobile',
          { ...mobile.fields, ...changes },
          mobile.serializedId.id,
        )
        facts.mobile = replacement.record
        facts.effectiveFields = formats.resolveOriginalEntityFields(replacement.record, facts.prototype)
        // Dynamic critter descriptors need not retain rawId. Reuse only the
        // existing exact CURRENT_AID descriptor while proving this rewrite
        // changed none of its native selectors.
        assert.equal(facts.effectiveFields.CURRENT_AID >>> 0, priorArt)
        const resolveArt = (rawId: number) => {
          assert.equal(rawId >>> 0, priorArt)
          return oldRaw.Visual.classes.current
        }
        const raw = formats.projectOriginalEntity(replacement.record, facts.prototype, {
          mapName: 'Owned',
          resolveArt,
        }).document
        if (raw.Critter) {
          raw.Critter.inventory = oldRaw.Critter.inventory
          raw.Critter.arrowsId = oldRaw.Critter.arrowsId
        }
        if (raw.Npc) raw.Npc.substituteInventoryId = oldRaw.Npc.substituteInventoryId
        if (raw.Container) raw.Container.inventory = oldRaw.Container.inventory
        if (raw.Item) {
          assert.equal(
            JSON.stringify(facts.effectiveFields.ITEM_PARENT),
            JSON.stringify(priorFields.ITEM_PARENT),
            'native parent reference is unchanged',
          )
          assert.equal(
            facts.effectiveFields.ITEM_INV_LOCATION,
            priorFields.ITEM_INV_LOCATION,
            'native held inventory cell is unchanged',
          )
          raw.Item.parent = oldRaw.Item.parent
          raw.Item.invLocation = oldRaw.Item.invLocation
        }
        put(row.source, replacement.bytes)
        put(row.facts, facts)
        put(row.runtime, raw)
        return facts
      }
      sourceNpcId = source.generatorDocument.seed.sourceId
      seedFacts = rewriteMember(source.generatorDocument.seed, {
        LOCATION: { kind: 'int64', low: 10, high: 10 },
        NAME: 6623,
        NPC_AI_DATA: 4,
        NPC_RETAIL_PRICE_MULTIPLIER: 90,
        NPC_REACTION_BASE: 50,
        NPC_SOCIAL_CLASS: 4,
        NPC_WAIT: 2,
        HP_PTS: 0,
        HP_ADJ: 5,
        HP_DAMAGE: 0,
        CRITTER_FATIGUE_DAMAGE: 2,
        CRITTER_STAT_BASE_IDX: seedFields.CRITTER_STAT_BASE_IDX,
        CRITTER_EFFECTS_IDX: seedFields.CRITTER_EFFECTS_IDX,
        CRITTER_EFFECT_CAUSE_IDX: seedFields.CRITTER_EFFECT_CAUSE_IDX,
      })
      for (const child of source.generatorDocument.children)
        rewriteMember(child, { LOCATION: { kind: 'int64', low: 10, high: 10 } })
      const birthTile = source.generatorDocument.birthTile,
        sector = formats.parseOriginalSector(source.files.get(birthTile.sector.path)!, birthTile.sourceEntry),
        ground = [...sector.groundAids]
      // Move the authored native location and its SEC witness together. The
      // same decoded AID/MES metadata and absent tile callback remain proved.
      ground[10 * 64 + 10] = birthTile.rawId
      put(birthTile.sector, formats.encodeOriginalSector({ ...sector, groundAids: ground }))
      birthTile.location = [10, 10]
      rewriteMember(source.stock, { BLIT_SCALE: 100, BLIT_ALPHA: 255, BLIT_COLOR: 0xffffff, OFFSET_X: 9, OFFSET_Y: -3 })
      put(source.descriptor.generators, source.generatorDocument)
      put(source.descriptor.inventorySources, source.inventoryDocument)
      playerRaw = formats.projectOriginalEntity(merchant.player, merchant.player, {
        mapName: 'Owned',
        prototype: true,
        resolveArt: visual,
      }).document
      playerRaw.Base.location = settings.near ? [10, 11] : [100, 100]
      playerRaw.Critter.inventory = []
      playerRaw.Critter.inventoryIndex = 0
      playerRaw.Critter.inventorySource = 0
      playerRaw.Critter.progressionSupported = true
      playerRaw.Visual.classes.current.armor = 'Underwear'
      source.reader.world.push({
        sourcePath: '16086.json',
        mapId: 'Owned',
        type: 'Pc',
        prototype: 16086,
        role: 'controlled-prototype',
      })
      const integers = (values: number[]) =>
        sparse(
          4,
          values.map((value, slot) => {
            const bytes = Buffer.alloc(4)
            bytes.writeInt32LE(value)
            return { slot, bytes }
          }),
        )
      for (let index = 0; index < 71; index++) {
        const mapId = index < 62 ? 'Owned' : 'Other',
          guid = `B1000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
          prototypeId = index === 0 ? 17256 : 17102
        const sourceId = `${mapId}/Sector/1/1/Npc/${guid}.json`,
          stats = [10, 10, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2100, 100, 0, 0, 3, 3, 0, 60, 1, 7]
        const prototype = native('Npc', prototypeId, `owned/${prototypeId}.pro`, 'prototype', {
          CURRENT_AID: 0x28002000,
          FLAGS: 16432,
          HP_ADJ: 4,
          CRITTER_INVENTORY_LIST_IDX: sparse(24, []),
          ...(index === 0
            ? {
                NAME: 300,
                DESCRIPTION: 400,
                CRITTER_FLAGS: 0x08000000,
                NPC_FLAGS: 2,
                NPC_AI_DATA: 31,
                NPC_REACTION_BASE: 50,
                NPC_SOCIAL_CLASS: 7,
                NPC_WAIT: 2,
                CRITTER_STAT_BASE_IDX: integers(stats),
                CRITTER_EFFECTS_IDX: integers([82, 71]),
                CRITTER_EFFECT_CAUSE_IDX: integers([2, 0]),
              }
            : {}),
        }).record
        const record = native(
          'Npc',
          prototypeId,
          `owned/${guid}.mob`,
          'mobile',
          { LOCATION: { kind: 'int64', low: 70 + Math.floor(index / 6), high: 70 + (index % 6) } },
          guid,
        ).record
        const raw = formats.projectOriginalEntity(record, prototype, { mapName: mapId, resolveArt: visual }).document,
          prototypeRaw = formats.projectOriginalEntity(prototype, prototype, {
            mapName: mapId,
            prototype: true,
            resolveArt: visual,
          }).document
        extra.push({ sourceId, mapId, record, prototype, raw, prototypeRaw })
        source.reader.world.push({ sourcePath: sourceId, mapId, type: 'Npc', prototype: prototypeId, role: 'source' })
        if (index === 0) soggId = sourceId
      }
      return { playerRaw }
    },
    async installWorld({ manager, map, entities, documents }: any) {
      // Each source map owns its tile and sector registries. Sharing Owned's
      // lookup closures would alias independent placement/ownership writes.
      const tiles = new Map<string, any>(),
        sectors = new Map<string, any>()
      const other = {
        ...map,
        id: 'Other',
        getTile(x: number, y: number) {
          if (x < 0 || y < 0 || x >= 128 || y >= 128) return undefined
          const key = `${x},${y}`
          if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
          return tiles.get(key)
        },
        getSectorFromLocation(point: any) {
          const key = `${point.x >> 6},${point.y >> 6}`
          if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
          return sectors.get(key)
        },
      }
      api.bindAuthorityWorld(
        new Map([
          ['Owned', map],
          ['Other', other],
        ]),
        map,
      )
      for (const row of extra) {
        if (!manager.prototypes.has(String(row.prototype.prototype))) {
          documents.set(String(row.prototype.prototype), structuredClone(row.prototypeRaw))
          await manager.loadPrototype(String(row.prototype.prototype), String(row.prototype.prototype))
        }
        const entity = await manager.newEntity(row.sourceId, structuredClone(row.raw))
        entity.sourcePath = row.sourceId
        entity.map = row.mapId === 'Owned' ? map : other
        ;(entity.map.getTile(entity.base.location.x, entity.base.location.y).Npc ||= {})[entity.id] = entity
        entity.map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
        entities.set(row.sourceId, entity)
      }
    },
  })
  const registry = f.source.reader.world.map((row: any) => ({
    ...row,
    originalId:
      row.role === 'controlled-prototype'
        ? merchant.player.serializedId
        : oid(2, row.sourcePath.match(/([A-F0-9-]{36})\.json$/)![1]),
  }))
  const effectText =
    merchant.input.effectRules.bytes.toString() +
    '\n{71}{st +4, resistdamage +10, be -1, in -4, prowling -2}\n{82}{st +1, in -1}\n'
  const socialSource = api.social.prepareOriginalSocialCatalog({
    sourceProfile: 'owned-stock-due-census-v1',
    registry,
    actors: [
      { sourcePath: '16086.json', mapId: 'Owned', record: merchant.player, prototype: merchant.player },
      { sourcePath: sourceNpcId, mapId: 'Owned', record: seedFacts.mobile, prototype: seedFacts.prototype },
      ...extra.map(row => ({
        sourcePath: row.sourceId,
        mapId: row.mapId,
        record: row.record,
        prototype: row.prototype,
      })),
    ],
    aiPackets: {
      sourceEntry: 'owned/ai.mes',
      bytes: Buffer.concat([
        merchant.input.aiPackets.bytes,
        Buffer.from(
          '\n{0}{0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0}\n{31}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n',
        ),
      ]),
    },
    effectRules: { sourceEntry: 'owned/effect.mes', bytes: Buffer.from(effectText) },
  })
  const socialCatalog = api.socialRuntime.readOriginalSocialCatalog(
    socialSource.bytes,
    socialSource.descriptor,
    f.source.reader.world,
  )
  const attributes = Object.fromEntries(
    ['strength', 'dexterity', 'constitution', 'beauty', 'intelligence', 'perception', 'willpower', 'charisma'].map(
      name => [name, 8],
    ),
  )
  const progression = new api.CharacterProgression(f.actor, {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes },
  })
  progression.bindQuests(new Map())
  progression.bindEncounters({}, () => [])
  const social = new api.OriginalConversationState({
    map: f.map,
    player: f.actor,
    catalog: socialCatalog,
    progression,
    targetIds: [soggId],
    clockMs: () => f.engine.clockMs,
    areaId: () => 1,
    npcName: (id: string) => id,
    inventoryNames: () => [],
    prepareFollowers: () => [],
    merchantDifficulty: 1,
    originalLocalPc: true,
    originalMagicTechAptitude: () => 0,
  })
  f.setSocial(social, progression)
  const npcBirths = new api.AuthorityNpcBirths({
    content: f.generator,
    map: f.map,
    manager: f.manager,
    npc: f.entities.get(sourceNpcId),
    children: f.generator.copySource.children.map((row: any) => f.entities.get(row.sourceId)),
    ownership: f.ownership,
    scripts: f.scripts,
    social,
    clockGameMs: 0,
    nearestDistance: 0,
    reviewSource: () =>
      api.matchesOriginalGeneratorDocument(f.entities.get(sourceNpcId), f.generator.copySource.npc.raw),
  })
  f.setNpcBirths(npcBirths)
  if (settings.born !== false) {
    f.engine.prepareAdvance(250).commit()
    npcBirths.tick({
      clockGameMs: f.engine.clockMs,
      nearestDistance: 0,
      day: true,
      generatorDisabled: false,
      sourceRect: { x: 0, y: 0, width: 3, height: 4 },
      viewports: [],
      visibility: 'approved-interest-regions-v1',
    })
  }
  const bornId = npcBirths.projection().objects[0]?.id ?? null
  const options = {
    content: f.content,
    socialCatalog,
    generatorContent: f.generator,
    map: f.map,
    player: f.actor,
    ownership: f.ownership,
    npcBirths,
    social,
    host: f.host,
    generation: f.service,
    pose(entity: any, draft: any) {
      const at = draft.stationaryObjectPose(entity === f.actor ? entity.id : entity.sourcePath)
      assert.ok(
        at &&
          at.mapId === entity.map.id &&
          at.location[0] === entity.base.location.x &&
          at.location[1] === entity.base.location.y,
        'stationary pose is the exact real allocation',
      )
      return at
    },
    leaderId: (id: string) => social.leaderId(id),
    pcLeaderId: (id: string) => social.pcLeaderId(id),
  }
  const due = new api.AuthorityOriginalStockRefresh(options)
  f.setDue(due)
  return {
    ...f,
    generation: f.service,
    socialCatalog,
    socialSource,
    social,
    progression,
    npcBirths,
    bornId,
    due,
    dueOptions: options,
    soggId,
  }
}
module.exports.originalStockRefreshFixture = originalStockRefreshFixture
export type OwnedStockRefreshFixture = { originalStockRefreshFixture: typeof originalStockRefreshFixture }
