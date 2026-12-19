// SPDX-License-Identifier: GPL-3.0-or-later
// Real source loaders, pooled allocations, ownership, Gold, native transfer and
// lifecycle services. Authored source bytes confer no retail runtime admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { originalMerchantInventoryFixture } =
  require('./fixtures/original-merchant-inventory.cts') as import('./fixtures/original-merchant-inventory.cts').OwnedOriginalMerchantInventoryFixtures
const { originalStartupFixture } =
  require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
const { originalInventoryRecipesFixture } =
  require('./fixtures/original-inventory-recipes.cts') as import('./fixtures/original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
const { originalItemBirthTerrainFixture } =
  require('./fixtures/original-item-birth-terrain.cts') as import('./fixtures/original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
const { native } =
  require('./fixtures/original-generators.cts') as import('./fixtures/original-generators.cts').OwnedOriginalGeneratorsFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as AuthorityOriginalStockGeneration} from './server/authority/AuthorityOriginalStockGeneration';
    export {default as OriginalMerchantInventoryHost} from './server/authority/OriginalMerchantInventoryHost';
    export * from './server/authority/OriginalMerchantInventoryContent'; export * from './server/authority/OriginalGenerators';
    export * from './server/authority/OriginalInventorySources'; export * from './server/authority/OriginalStartup';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export {default as Manager} from './shared/entity/Manager'; export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityGold} from './server/authority/AuthorityGold'; export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthorityWholeItemTransfer} from './server/authority/AuthorityWholeItemTransfer';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export * as objects from '@openarcanum/original-formats/maps/OriginalObject';
    export * as social from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-original-stock-generation.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
function draw(seed: number, low: number, high: number) {
  if (low === high) return { seed, value: low }
  const next = Number((BigInt(seed) * 1664525n + 1013904223n) & 0xffffffffn)
  return { seed: next, value: Math.min(low, high) + (((next >>> 8) & 0x7fff) % (Math.abs(high - low) + 1)) }
}
async function fixture(
  settings: { persistent?: boolean; destroyVetoSlot?: number; transferVeto?: boolean; randomProfile?: string } = {},
) {
  const source = await originalMerchantInventoryFixture(api, { runtimeInventoryProfile: true }),
    startup = await originalStartupFixture(api).load()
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
  documents.set('16086', {
    Base: { type: 'Pc', prototype: 16086, location: [3, 4], offset: [0, 0], flags: [] },
    Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null },
    Pc: { flags: [] },
  })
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
  const ownership = new api.InventoryOwnership(map, actor, {
    inventorySources: source.reader.inventorySources,
    reviewedUnlistedItems: quarantine,
  })
  let gold: any, itemBirths: any
  const host = new api.OriginalMerchantInventoryHost({
    content,
    generator,
    startup,
    ownership,
    gold: () => gold ?? null,
    sourceMember: () => null,
    itemSourceMember: (entity: any, universe?: any) => itemBirths?.sourceMember(entity, universe) ?? null,
    pcCarryCapacity: () => {
      throw Error('Container generation read PC carry capacity')
    },
    npcCarryCapacity: () => {
      throw Error('Container generation read NPC carry capacity')
    },
    stageNpcCheckWield() {
      throw Error('Container generation invoked NPC equipment maintenance')
    },
  })
  ownership.bindIdentificationProfile((entity: any) => host.identificationSource(entity))
  ownership.bindOriginalItemGrid(
    (entity: any) => host.itemGridSource(entity),
    (saved: any, records: any) => host.validateOwnership(saved, records),
  )
  const hooks: { point: number; id: string; parent: string | null; location: number[] }[] = [],
    decay: string[] = [],
    notices: string[] = []
  const recordHook = (point: number, id: string, draft: any) => {
    const view = ownership.itemView(id, draft)
    hooks.push({ point, id, parent: view?.parent ?? null, location: view ? [...view.location] : [] })
  }
  const lifecycle = new api.AuthorityItemLifecycle({
    ownership,
    reviewItem: (entity: any) => gold?.reviewGold(entity) === true || host.reviewNativeItem(entity),
    invokeHook(point: number, id: string, _triggerer: string, draft: any) {
      recordHook(point, id, draft)
      return !(point === 2 && id === content.fixedItems[settings.destroyVetoSlot ?? -1]?.sourceId)
    },
    stageNpcCheckWield() {
      throw Error('Container reset invoked NPC equipment maintenance')
    },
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
      return true
    },
  })
  const recipeSource = originalInventoryRecipesFixture(api)
  for (const basic of recipeSource.basics)
    recipeSource.replacePrototype(basic, record => {
      record.fields.ITEM_MAGIC_WEIGHT_ADJ = 0
    })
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
  ownership.bindNativeItemProfile((entity: any) => host.reviewNativeItem(entity))
  const pendingDecay = new WeakMap<object, string[]>()
  const nativeTransfers = new api.AuthorityWholeItemTransfer({
    ownership,
    lifecycle,
    insertionHost: (id: string, holder: string, draft: any) => host.nativeItemInsertionHost(id, holder, draft),
    invokeHook(point: number, id: string, _triggerer: string, _extra: any, draft: any) {
      recordHook(point, id, draft)
      return !(settings.transferVeto && point === 4)
    },
    stageNpcCheckWield() {
      throw Error('Container insertion invoked NPC equipment maintenance')
    },
    cancelDecay(id: string, draft: any) {
      const view = ownership.itemView(id, draft)
      assert.ok(
        view?.parent === content.stockId && !view.destroyed,
        'source-held decay policy observes the actual post-insert owner',
      )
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
    scheduleDecay() {
      throw Error('Reviewed held stock unexpectedly scheduled decay')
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
  const engine = new api.ScriptEngine({
    seed: 123,
    randomProfile: settings.randomProfile ?? 'original-lcg15-v1',
    resolver: { contentIdentity: 'owned-original-stock-generation-v1', resolve: () => undefined },
    host: {
      getObject(id: string, draft?: any) {
        const view = ownership.itemView(id, draft)
        return view
          ? { id, type: view.entity.base.type }
          : id === content.stockId
            ? { id, type: 'Container' }
            : id === '0'
              ? { id, type: 'Pc' }
              : null
      },
      currency: gold,
      items: lifecycle,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft(draft: any) {
        gold.transactions.finalizeDraft(draft)
        ownership.finalizeDraft(draft)
      },
      emitPresentation() {},
    },
  })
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
    entities,
    hooks,
    decay,
    notices,
    state,
    used,
    assertUsed,
    prepare,
    restore,
  }
}

test('exact branded content and private service bindings are required before direct generation', async () => {
  const f = await fixture(),
    before = f.state(),
    pools = f.used()
  for (const change of [
    { content: structuredClone(f.content) },
    { catalog: structuredClone(f.catalog) },
    { host: Object.create(f.host) },
    { itemBirths: Object.create(f.itemBirths) },
    { terrainAt: () => ({ ...f.terrain.terrainAt('Owned', [10, 12]) }) },
    { terrainAt: originalItemBirthTerrainFixture(api, 2).terrainAt },
  ])
    assert.throws(
      () => new api.AuthorityOriginalStockGeneration({ ...f.options, ...change }),
      /uncaptured|exact bound|bindings|dry terrain/,
    )
  assert.throws(
    () =>
      api.AuthorityItemBirths.prototype.assertBindings.call(
        Object.create(f.itemBirths),
        f.ownership,
        f.gold.transactions,
        f.catalog,
      ),
    /bindings differ/,
  )
  const foreign = await originalInventoryRecipesFixture(api).load()
  assert.throws(() => f.itemBirths.assertBindings(f.ownership, f.gold.transactions, foreign), /bindings differ/)
  assert.deepEqual(f.state(), before)
  f.assertUsed(pools)
})

test('real source generation preserves all46 ordered rolls, duplicates, Gold and one common unpublished registration', async () => {
  const f = await fixture(),
    before = f.state(),
    registry = f.manager.entities,
    original = f.manager.prepareStagedEntities.bind(f.manager)
  let batches = 0,
    count = 0
  f.manager.prepareStagedEntities = (allocations: any[]) => {
    batches++
    count = allocations.length
    return original(allocations)
  }
  const recipe = api.originalInventoryRecipe(f.catalog, 5),
    goldDraw = draw(123, recipe.gold.minimum, recipe.gold.maximum),
    expected: number[] = []
  let rng = goldDraw.seed
  for (const entry of recipe.entries) {
    const roll = draw(rng, 1, 100)
    rng = roll.seed
    if (roll.value <= entry.chance) expected.push(entry.prototype)
  }
  assert.equal(recipe.entries.length, 46)
  const tx = f.prepare()
  assert.equal(batches, 1)
  assert.equal(count, expected.length + 1)
  assert.ok(f.manager.entities === registry, 'preparation retains the exact Manager registry')
  assert.deepEqual(f.state(), before)
  assert.equal(f.notices.length, 0)
  tx.commit()
  assert.deepEqual(
    f.itemBirths.checkpoint().births.map((birth: any) => birth.basicPrototypeId),
    expected,
  )
  assert.equal(f.gold.amount(f.content.stockId), goldDraw.value)
  assert.equal(f.engine.snapshot().rng, rng)
  const entries = f.ownership.ownedEntries(f.content.stockId)
  assert.deepEqual(
    entries.map((entry: any) => entry.slot),
    entries.map((_entry: any, index: number) => index),
  )
  assert.equal(entries[0].id, 'authority:gold:1')
  assert.deepEqual(
    entries.slice(1).map((entry: any) => f.ownership.itemView(entry.id).entity.base.prototype),
    expected.map(basic => basic + 20),
  )
  for (const source of f.content.fixedItems) assert.equal(f.ownership.isDestroyed(source.sourceId), true)
  assert.deepEqual(
    f.hooks.slice(0, 56).map(entry => [entry.point, entry.id]),
    f.content.fixedItems.flatMap((source: any) => [
      [28, source.sourceId],
      [2, source.sourceId],
    ]),
  )
  const resetHooks = f.hooks.slice(0, 56)
  // Native467860 notifies Remove28 with the old effective parent; the reset's
  // subsequent4415C0 drop clears Inventory/parent before high-level Destroy2.
  assert.ok(
    resetHooks.every(
      entry =>
        entry.parent === (entry.point === 28 ? f.content.stockId : null) &&
        entry.location[0] === 10 &&
        entry.location[1] === 12,
    ),
    'reset notifications preserve native parent order at the captured stock pose: ' +
      JSON.stringify({
        stockId: f.content.stockId,
        stockLocation: [
          f.entities.get(f.content.stockId).base.location.x,
          f.entities.get(f.content.stockId).base.location.y,
        ],
        count: resetHooks.length,
        firstHooks: resetHooks
          .slice(0, 8)
          .map(entry => ({ point: entry.point, id: entry.id, parent: entry.parent, location: [...entry.location] })),
      }),
  )
  assert.equal(f.notices.length, 0)
  tx.flushEffects()
  assert.equal(f.notices.filter(event => event === api.Manager.ENTITY_CREATED).length, expected.length + 1)
})

test('constructor options mutation cannot redirect frozen source capabilities or substitute gameplay results', async () => {
  const f = await fixture(),
    expectedGold = draw(123, 27, 93)
  for (const key of ['gold', 'lifecycle', 'nativeTransfers', 'itemBirths', 'ownership', 'host'])
    (f.options as Record<string, unknown>)[key] = {
      adjust() {
        throw Error('mutable caller options were used')
      },
      destroy() {
        throw Error('mutable caller options were used')
      },
    }
  f.options.terrainAt = () => {
    throw Error('mutable caller terrain option was used')
  }
  f.prepare().commit()
  assert.equal(f.gold.amount(f.content.stockId), expectedGold.value)
  assert.ok(f.itemBirths.checkpoint().births.length > 0)
  assert.ok(
    f.content.fixedItems.every((item: any) => f.ownership.isDestroyed(item.sourceId)),
    'real frozen lifecycle still resets every source entry',
  )
})

test('byte-backed Persistent survives preserve-reset while ordinary reset removes it without drawing RNG', async () => {
  const f = await fixture({ persistent: true }),
    id = f.content.fixedItems[1].sourceId
  assert.equal(f.entities.get(id).item.flags.has('Persistent'), true)
  f.prepare(draft => f.service.reset(true, draft, f.invocation)).commit()
  assert.deepEqual(f.ownership.ownedEntries(f.content.stockId), [{ id, slot: 0 }])
  assert.equal(f.ownership.isDestroyed(id), false)
  assert.equal(f.engine.snapshot().rng, 123)
  assert.equal(
    f.hooks.some(entry => entry.id === id),
    false,
  )
  f.prepare(draft => f.service.reset(false, draft, f.invocation)).commit()
  assert.equal(f.ownership.ownedEntries(f.content.stockId).length, 0)
  assert.equal(f.ownership.isDestroyed(id), true)
  assert.equal(f.engine.snapshot().rng, 123)
  assert.deepEqual(
    f.hooks.slice(-2).map(entry => [entry.point, entry.id]),
    [
      [28, id],
      [2, id],
    ],
  )
})

test('Destroy2 veto after forced removal keeps a real source ground allocation while generation continues', async () => {
  const f = await fixture({ destroyVetoSlot: 1 }),
    id = f.content.fixedItems[1].sourceId,
    entity = f.entities.get(id)
  f.prepare().commit()
  assert.equal(f.ownership.isDestroyed(id), false)
  assert.equal(entity.item.parent, null)
  assert.equal(entity.item.invLocation, -1)
  assert.deepEqual(
    [entity.base.location.x, entity.base.location.y, entity.base.offset.x, entity.base.offset.y],
    [10, 12, 0, 0],
  )
  assert.equal(entity.base.flags.has('Inventory'), false)
  assert.ok(
    f.map.getTile(10, 12).Food[entity.id] === entity,
    'veto keeps the exact dropped source object on the ground',
  )
  assert.equal(
    f.ownership.ownedEntries(f.content.stockId).some((entry: any) => entry.id === id),
    false,
  )
  assert.ok(f.itemBirths.checkpoint().births.length > 0)
})

test('native Get veto destroys failed-transfer births and preserves every later source roll', async () => {
  const f = await fixture({ transferVeto: true }),
    recipe = api.originalInventoryRecipe(f.catalog, 5),
    expectedGold = draw(123, recipe.gold.minimum, recipe.gold.maximum)
  let rng = expectedGold.seed,
    selected = 0
  for (const entry of recipe.entries) {
    const value = draw(rng, 1, 100)
    rng = value.seed
    if (value.value <= entry.chance) selected++
  }
  f.prepare().commit()
  assert.equal(f.itemBirths.checkpoint().births.length, selected)
  assert.equal(f.engine.snapshot().rng, rng)
  assert.deepEqual(
    f.ownership.ownedEntries(f.content.stockId).map((entry: any) => entry.id),
    ['authority:gold:1'],
  )
  for (const birth of f.itemBirths.checkpoint().births) assert.equal(f.ownership.isDestroyed(birth.id), true)
  assert.equal(f.gold.amount(f.content.stockId), expectedGold.value)
})

test('late fault restores exact source queues, Gold, allocations, tombstones, RNG and private pools', async () => {
  const f = await fixture(),
    before = f.state(),
    pools = f.used(),
    registry = f.manager.entities,
    owner = f.ownership.owners.get(f.content.stockId).component,
    inventory = owner.inventory
  const tx = f.prepare(undefined, true)
  assert.throws(() => tx.commit(), /owned late stock fault/)
  assert.deepEqual(f.state(), before)
  f.assertUsed(pools)
  assert.ok(
    f.manager.entities === registry && owner.inventory === inventory,
    'failure restores exact registry and stock array references',
  )
  assert.equal(f.notices.length, 0)
  assert.equal(f.decay.length, 0)
  assert.equal(f.itemBirths.retainedBirthObjects().length, 0)
  f.prepare().commit()
  assert.ok(f.itemBirths.checkpoint().births.length > 0, 'same source retry is concrete and valid')
})

test('source/terrain/service tampering and the wrong random profile reject before admission', async () => {
  for (const fault of ['terrain', 'flags', 'location', 'service'] as const) {
    const f = await fixture(),
      before = f.state(),
      pools = f.used(),
      stock = f.ownership.owners.get(f.content.stockId).entity
    const tx = f.prepare()
    let undo: () => void
    if (fault === 'terrain') {
      f.terrain.setMetadata('Owned', [10, 12], 2)
      undo = () => f.terrain.setMetadata('Owned', [10, 12], 0)
    } else if (fault === 'flags') {
      stock.container.flags.add('InvenSpawnOnce')
      undo = () => stock.container.flags.remove('InvenSpawnOnce')
    } else if (fault === 'location') {
      stock.base.location.x++
      undo = () => {
        stock.base.location.x--
      }
    } else {
      const original = f.nativeTransfers.transfer
      f.nativeTransfers.transfer = () => ({ ok: true })
      undo = () => {
        f.nativeTransfers.transfer = original
      }
    }
    assert.throws(() => tx.commit(), /terrain|dry|source|fields|superseded|Container/i)
    undo()
    assert.deepEqual(f.state(), before)
    f.assertUsed(pools)
    assert.equal(f.notices.length, 0)
  }
  const f = await fixture({ randomProfile: 'xorshift32-v1' }),
    before = f.state(),
    pools = f.used()
  assert.throws(() => f.prepare(), /original saved RNG/)
  assert.deepEqual(f.state(), before)
  f.assertUsed(pools)
})

test('direct source generation survives same-world rewind/replay and fresh restored real service bindings', async () => {
  const f = await fixture(),
    before = f.state()
  f.prepare().commit()
  const saved = f.state(),
    born = f.itemBirths.retainedBirthObjects(),
    oldRegistry = f.manager.entities
  const rewind = f.restore(before)
  rewind.apply()
  rewind.publish()
  assert.deepEqual(f.state(), before)
  assert.equal(f.itemBirths.retainedBirthObjects().length, born.length)
  assert.equal(f.itemBirths.checkpoint().births.length, 0)
  f.prepare().commit()
  assert.deepEqual(f.state(), saved)
  assert.ok(
    f.itemBirths.retainedBirthObjects().every((entity: any, index: number) => entity === born[index]),
    'matching replay retains each exact source allocation',
  )
  assert.equal(f.manager.entities.size, oldRegistry.size)
  const fresh = await fixture(),
    restored = fresh.restore(saved)
  restored.apply()
  restored.publish()
  assert.deepEqual(fresh.state(), saved)
  assert.equal(fresh.host.reviewStockContainer(fresh.ownership.owners.get(fresh.content.stockId).entity), true)
  fresh.prepare().commit()
  assert.ok(
    fresh.itemBirths.checkpoint().births.length > born.length,
    'restored binding supports a concrete subsequent generation',
  )
})
