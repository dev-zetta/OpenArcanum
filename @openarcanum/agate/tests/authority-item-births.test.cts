// SPDX-License-Identifier: GPL-3.0-or-later
// Real Manager/ownership/coordinator and loader-branded independently authored
// PRO/MES/ART fixtures. These tests grant no original source-world admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalInventoryRecipesFixture } =
  require('./fixtures/original-inventory-recipes.cts') as import('./fixtures/original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
const { originalItemBirthTerrainFixture } =
  require('./fixtures/original-item-birth-terrain.cts') as import('./fixtures/original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as AuthorityItemBirths,readOmittedFutureItemTerrain} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityObjectTerrainState} from './server/authority/AuthorityCritterTerrainState';
    export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions';
    export {default as AuthorityGold} from './server/authority/AuthorityGold';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export * from './server/authority/OriginalInventoryRecipeContent';
    export * from './server/authority/OriginalItemBirthTerrain';
    export {default as Manager} from './shared/entity/Manager';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export {defineScript} from './shared/scripting/ScriptApi';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-retained-item-births.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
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
  changeSource?: (source: ReturnType<typeof originalInventoryRecipesFixture>) => void,
  terrainMetadata = 0,
) {
  const source = originalInventoryRecipesFixture(api)
  changeSource?.(source)
  const catalog = await source.load()
  const pcRaw = {
    Base: { type: 'Pc', prototype: 16086, location: [5, 6], offset: [0, 0], flags: [] },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null, flags: [] },
  }
  const stockRaw = {
    Base: { type: 'Container', prototype: 3401, location: [9, 10], offset: [0, 0], flags: [] },
    Container: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [], keyId: 0 },
  }
  const goldRaw = {
    Base: { type: 'Gold', prototype: 9076, location: [0, 0], offset: [0, 0], flags: ['Flat', 'NoBlock'] },
    Item: { parent: null, invLocation: 0, weight: 0, magicWeightAdj: 0, magicTechComplexity: 0, flags: [] },
    Gold: { quantity: 1 },
  }
  const documents = new Map<string, unknown>(
    catalog.templates.map((template: any) => [String(template.prototypeId), template.sourceRaw]),
  )
  documents.set('16086', pcRaw)
  documents.set('3401', stockRaw)
  documents.set('9076', goldRaw)
  const events = new EventEmitter(),
    notifications: string[] = [],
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
    getSectorFromLocation(location: any) {
      const key = `${location.x >> 6},${location.y >> 6}`
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)
    },
  }
  const register = (entity: any, id: string) => {
    entity.sourcePath = id
    entity.map = map
    const tile = map.getTile(entity.base.location.x, entity.base.location.y)
    ;(tile[entity.base.type] ||= {})[entity.id] = entity
    map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
    return entity
  }
  const actor = register(
    await manager.newEntity('0', {
      Base: { prototype: 16086 },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null },
    }),
    '16086.json',
  )
  const stock = register(
    await manager.newEntity('stock', {
      Base: { prototype: 3401 },
      Container: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
    }),
    'stock',
  )
  const ownership = new api.InventoryOwnership(map, actor, { getCarryCapacity: () => 1000000 }),
    transactions = new api.AuthorityItemTransactions(ownership, manager)
  assert.ok(
    ownership.invalidBaseline === false,
    'authored owners have explicit empty reciprocal inventories and source zero',
  )
  const terrain = originalItemBirthTerrainFixture(api, terrainMetadata),
    births = new api.AuthorityItemBirths({
      ownership,
      factory: manager,
      catalog,
      transactions,
      terrainAt: terrain.terrainAt,
    })
  ownership.bindIdentificationProfile((entity: any) => births.sourceMember(entity)?.template.sourceFlags ?? null)
  ownership.bindOriginalItemGrid(
    (entity: any) => births.sourceMember(entity)?.template.sourceRaw.Item.invLocation ?? null,
    () => {},
  )
  ownership.bindNativeItemProfile((entity: any) => births.reviewItem(entity))
  let gold: any, lifecycle: any
  gold = new api.AuthorityGold({
    ownership,
    factory: manager,
    transactions,
    existingIds: [],
    recipientIds: ['16086.json', 'stock'],
    cacheOwnerIds: ['16086.json'],
    insertionProfile: 'owned-single-cell-v1',
    template: { basicPrototypeId: 9056, prototypeId: 9076, raw: goldRaw },
    lifecycle: () => lifecycle,
    invokeHook: () => true,
  })
  lifecycle = new api.AuthorityItemLifecycle({
    ownership,
    reviewItem: (entity: any) => gold.reviewGold(entity) || births.reviewItem(entity),
    invokeHook: () => true,
    stageNpcCheckWield() {},
  })
  let slotRestoreUniverse: any
  const readDefinition = api.defineScript({
    id: 'birth:read',
    name: 'Owned newspaper hook',
    realm: 'server',
    entryPoints: {
      0(ctx: any) {
        ctx.shared.variable(2).value++
        return { kind: 'skip-default' }
      },
    },
  })
  const paperDefinition = api.defineScript({
    id: 'birth:paper',
    name: 'Owned newspaper creator',
    realm: 'server',
    entryPoints: {
      0(ctx: any) {
        const paper = ctx.game.createNewspaper(1030, 'Owned', [12, 13])
        ctx.game.changeScript(paper, 1, 'birth:read')
      },
    },
  })
  const nativeDefinition = api.defineScript({
    id: 'arcanum:77',
    name: 'Independently authored source hook',
    realm: 'server',
    entryPoints: {
      0(ctx: any) {
        ctx.attachment.counter(0).value++
        ctx.attachment.flag(1).value = 1
        ctx.shared.variable(7).value++
        return { kind: 'run-default' }
      },
      1(ctx: any) {
        ctx.attachment.remove()
        return { kind: 'run-default' }
      },
    },
  })
  const definition = api.defineScript({
    id: 'birth:draw',
    name: 'Authored shared draft',
    realm: 'server',
    entryPoints: {
      0(ctx: any) {
        ctx.shared.variable(1).value = ctx.game.random(1, 100)
        ctx.ui.message('owned item transaction')
      },
    },
  })
  const engine = new api.ScriptEngine({
    seed: 123,
    randomProfile: 'original-lcg15-v1',
    resolver: {
      contentIdentity: 'owned-retained-items-v1',
      resolve: (id: string) =>
        id === definition.id
          ? definition
          : id === readDefinition.id
            ? readDefinition
            : id === paperDefinition.id
              ? paperDefinition
              : id === nativeDefinition.id
                ? nativeDefinition
                : undefined,
    },
    host: {
      getObject(id: string, draft?: Draft) {
        if (id === '0' || id === actor.sourcePath) return { id, type: 'Pc' }
        if (id === 'stock') return { id, type: 'Container' }
        if (births.isActive(id, draft) === false || gold.isActive(id, draft) === false) return null
        const view = ownership.itemView(id, draft)
        return view
          ? {
              id,
              type: view.entity.base.type,
              prototype: view.entity.base.prototype,
              mapId: 'Owned',
              location: view.location,
            }
          : null
      },
      newspapers: {
        create: (article: number, mapId: string, location: [number, number], draft: Draft) =>
          births.createNewspaper(article, mapId, location, draft),
      },
      attachmentSlot: (object: any, point: number, draft?: Draft) =>
        births.attachmentSlot(object, point, draft, slotRestoreUniverse),
      items: lifecycle,
      currency: gold,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft(draft: Draft) {
        transactions.finalizeDraft(draft)
        ownership.finalizeDraft(draft)
      },
      emitPresentation() {
        notifications.push('presentation')
      },
    },
  })
  for (const kind of [api.Manager.COMPONENT_ADDED, api.Manager.ENTITY_CREATED, api.Manager.ENTITY_REMOVE])
    manager.messenger.listenTo(kind, () => notifications.push(kind))
  const invocation = { scriptId: 'birth:draw', playerId: '0', triggererId: '0' }
  const save = () => ({
    births: births.checkpoint(),
    gold: gold.checkpoint(),
    ownership: ownership.checkpointStates(),
    engine: engine.snapshot(),
  })
  const pools = () =>
    Object.fromEntries(Object.entries(manager.poolStats()).map(([name, value]: [string, any]) => [name, value.used]))
  const prepare = (action: (draft: Draft) => void, fault = false) =>
    engine.prepareDraft((draft: Draft) => {
      action(draft)
      if (fault)
        draft.enlist({
          apply() {
            throw Error('last item participant fault')
          },
          rollback() {},
        })
    })
  const restore = (saved: any, useGeneratedBase = false) => {
    const itemResources = births.stageRestore(saved.births, saved.ownership, saved.engine.attachments),
      goldResources = gold.stageRestore(saved.gold, saved.ownership),
      placements = new api.AuthoritySectorPlacement()
    let item: any, currency: any, registration: any, inventory: any, sector: any, scripts: any
    try {
      registration = manager.prepareStagedEntities([...itemResources.allocations, ...goldResources.allocations])
      const base = useGeneratedBase ? ownership.prepareGeneratedUniverse([], registration.entityRegistry) : undefined
      item = itemResources.prepare(registration, placements, base)
      currency = goldResources.prepare(placements, item.universe, registration)
      inventory = currency.ownership
      sector = placements.prepare()
      slotRestoreUniverse = item.universe
      try {
        scripts = engine.prepareRestore(saved.engine, (id: string) => {
          const born = item.getObject(id)
          if (born !== undefined) return born
          const pile = currency.getObject(id)
          return pile === undefined ? engine.host.getObject(id) : pile
        })
      } finally {
        slotRestoreUniverse = undefined
      }
      const participants = [
        registration,
        inventory,
        sector,
        item.metadata,
        currency.currency,
        { apply: () => scripts.commit(), rollback: () => scripts.rollback() },
      ]
      let applied = 0
      const rollback = () => {
        while (applied) participants[--applied].rollback()
        itemResources.discard()
        goldResources.discard()
      }
      return {
        itemResources,
        item,
        currency,
        registration,
        inventory,
        base,
        apply(fault = false) {
          try {
            for (const participant of participants) {
              participant.apply()
              applied++
            }
            births.validateCurrent()
            gold.validateCurrent()
            if (fault) throw Error('last item restore fault')
          } catch (error) {
            rollback()
            throw error
          }
        },
        rollback,
        publish() {
          registration.publish()
          scripts.flushEffects()
        },
        discard() {
          scripts.rollback()
          itemResources.discard()
          goldResources.discard()
        },
      }
    } catch (error) {
      itemResources.discard()
      goldResources.discard()
      throw error
    }
  }
  return {
    source,
    catalog,
    documents,
    manager,
    map,
    actor,
    stock,
    ownership,
    transactions,
    births,
    gold,
    lifecycle,
    engine,
    notifications,
    sectors,
    tiles,
    terrain,
    prepare,
    save,
    pools,
    restore,
    invocation,
  }
}

test('only branded captured catalogs and one exact factory/coordinator can create native items', async () => {
  const f = await fixture(),
    before = f.save(),
    pools = f.pools(),
    options = {
      ownership: f.ownership,
      factory: f.manager,
      catalog: f.catalog,
      transactions: f.transactions,
      terrainAt: f.terrain.terrainAt,
    }
  assert.throws(
    () => new api.AuthorityItemBirths({ ...options, catalog: structuredClone(f.catalog) }),
    /captured|catalog|uncaptured/i,
  )
  assert.throws(
    () =>
      new api.AuthorityItemBirths({
        ...options,
        factory: {
          stageEntity: f.manager.stageEntity.bind(f.manager),
          prepareStagedEntities: f.manager.prepareStagedEntities.bind(f.manager),
        },
      }),
    /mismatched/,
  )
  for (const basic of [9056, 1, 1000000])
    assert.throws(
      () =>
        f.prepare(draft => {
          try {
            f.births.create(basic, 'Owned', [12, 13], draft)
          } catch {}
        }),
      /prototype|template|admitted/i,
    )
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
})

test('4BF210 newspaper construction retains per-instance article identities and the untouched prototype seed', async () => {
  const f = await fixture(source => source.addNewspaper())
  let ids: string[] = []
  const tx = f.prepare(draft => {
    ids = [1070, 1030].map(article => f.births.createNewspaper(article, 'Owned', [12, 13], draft))
  })
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(
    ids.map(id => f.ownership.itemView(id).entity.written.textStartLine),
    [1070, 1030],
  )
  const template = api.originalInventoryRecipeTemplate(f.catalog, 14064)
  assert.equal(template.fields.WRITTEN_TEXT_START_LINE, 0)
  assert.equal(template.sourceRaw.Written.textStartLine, 0)
  assert.deepEqual(
    f.save().births.births.map((row: any) => [row.basicPrototypeId, row.prototypeId, row.newspaperArticleId]),
    [
      [14064, 14084, 1070],
      [14064, 14084, 1030],
    ],
  )
  for (const id of ids) assert.equal(f.births.reviewItem(f.ownership.itemView(id).entity), true)
})

test('newspaper construction joins applied undo and a late transactional fault', async () => {
  const f = await fixture(source => source.addNewspaper()),
    before = f.save()
  const tx = f.prepare(draft => {
    f.births.createNewspaper(1190, 'Owned', [12, 13], draft)
    draft.invoke({ scriptId: 'birth:draw' })
  })
  tx.commit()
  tx.rollback()
  assert.deepEqual(f.save(), before)
  const late = f.prepare(draft => {
    f.births.createNewspaper(1230, 'Owned', [12, 13], draft)
  }, true)
  assert.throws(() => late.commit(), /last item participant fault/)
  late.rollback()
  assert.deepEqual(f.save(), before)
})

test('newspaper save/load preserves its constructor and refuses same-world article identity replacement', async () => {
  const f = await fixture(source => source.addNewspaper())
  let id = ''
  const tx = f.prepare(draft => {
    id = f.births.createNewspaper(1030, 'Owned', [12, 13], draft)
  })
  tx.commit()
  tx.flushEffects()
  const saved = f.save(),
    restore = f.restore(saved)
  restore.apply()
  restore.publish()
  assert.equal(f.ownership.itemView(id).entity.written.textStartLine, 1030)
  const bad = structuredClone(saved)
  bad.births.births[0].newspaperArticleId = 1070
  assert.throws(() => f.births.stageRestore(bad.births, bad.ownership), /retained.*identity/)
  assert.deepEqual(f.save(), saved)
})

test('newspaper constructors reject unsupported templates, non-signed IDs and non-newspaper save fields', async () => {
  const plain = await fixture()
  assert.throws(
    () => plain.prepare(draft => plain.births.createNewspaper(1070, 'Owned', [12, 13], draft)),
    /prototype|template|admitted/,
  )
  const f = await fixture(source => source.addNewspaper()),
    before = f.save()
  for (const article of [NaN, Infinity, 1.5, -2147483649, 2147483648])
    assert.throws(() => f.prepare(draft => f.births.createNewspaper(article, 'Owned', [12, 13], draft)), /signed/)
  assert.deepEqual(f.save(), before)
  const tx = f.prepare(draft => {
    f.births.create(10057, 'Owned', [12, 13], draft)
  })
  tx.commit()
  tx.flushEffects()
  const saved = structuredClone(f.save())
  saved.births.births[0].newspaperArticleId = 1070
  assert.throws(() => f.births.stageRestore(saved.births, saved.ownership), /newspaper/)
})

test('real source-complete Food, Written and Generic allocations remain hidden until the shared commit', async () => {
  const f = await fixture(),
    registry = f.manager.entities,
    baseline = f.save()
  let ids: string[] = [],
    witnesses: any[] = []
  const tx = f.prepare(draft => {
    ids = [10057, 14062, 15065].map((basic, index) => f.births.create(basic, 'Owned', [12 + index, 13], draft))
    witnesses = ids.map(id => {
      const entity = f.ownership.itemView(id, draft).entity
      const member = f.births.sourceMember(entity)
      member.assertCurrent()
      assert.equal(f.manager.entities.has(id), false)
      return member
    })
    draft.invoke({ scriptId: 'birth:draw' })
  })
  assert.ok(f.manager.entities === registry, 'preparation retains the live Manager registry')
  assert.deepEqual(f.save(), baseline)
  assert.equal(f.notifications.length, 0)
  tx.commit()
  assert.deepEqual(ids, ['authority:item:1', 'authority:item:2', 'authority:item:3'])
  assert.deepEqual(
    ids.map(id => f.manager.entities.get(id).base.type),
    ['Food', 'Written', 'Generic'],
  )
  assert.equal(f.manager.entities.get(ids[1]!).written.textStartLine, 61)
  assert.equal(f.manager.entities.get(ids[2]!).generic.usageCountRemaining, 8)
  for (const [index, id] of ids.entries()) {
    const entity = f.manager.entities.get(id),
      record = f.ownership.items.get(id)
    assert.equal(f.births.reviewItem(entity), true)
    assert.equal(record.dynamicItem, true)
    assert.equal(entity.base.flags.has('Dynamic'), true)
    assert.equal(entity.item.parent, null)
    assert.equal(entity.item.invLocation, 0)
    assert.ok(
      f.map.getTile(12 + index, 13)[entity.base.type][id] === entity,
      'ground tile contains the exact born instance',
    )
    assert.equal(witnesses[index].declaration.contentIdentity, f.catalog.identity)
    witnesses[index].assertCurrent()
  }
  assert.equal(f.notifications.length, 0)
  tx.flushEffects()
  assert.equal(f.notifications.filter(value => value === api.Manager.ENTITY_CREATED).length, 3)
  assert.equal(f.notifications.filter(value => value === 'presentation').length, 1)
})

test('Gold and non-Gold births share one Manager registry registration and one ownership candidate', async () => {
  const f = await fixture(),
    original = f.manager.prepareStagedEntities.bind(f.manager)
  let batches = 0,
    count = 0
  f.manager.prepareStagedEntities = (allocations: any[]) => {
    batches++
    count = allocations.length
    return original(allocations)
  }
  const tx = f.prepare(draft => {
    f.gold.adjust('stock', 12, draft, f.invocation)
    f.births.create(10057, 'Owned', [14, 15], draft)
    f.births.create(14062, 'Owned', [15, 15], draft)
  })
  assert.equal(batches, 1)
  assert.equal(count, 3)
  assert.equal(f.manager.entities.size, 2)
  tx.commit()
  assert.equal(f.manager.entities.size, 5)
  assert.equal(f.gold.amount('stock'), 12)
  assert.equal(f.ownership.activeItemRecords().size, 2)
  assert.deepEqual(
    f.ownership.ownedEntries('stock').map((row: any) => row.id),
    ['authority:gold:1'],
  )
  assert.equal(f.notifications.length, 0)
  tx.flushEffects()
  assert.equal(f.notifications.filter(value => value === api.Manager.ENTITY_CREATED).length, 3)
})

test('normal prototype creation preserves byte-proved nonzero offsets while replacing only the native tile location', async () => {
  const f = await fixture(source => {
    source.replacePrototype(10057, record => {
      record.fields.OFFSET_X = 7
      record.fields.OFFSET_Y = -4
    })
  })
  f.prepare(draft => {
    const id = f.births.create(10057, 'Owned', [12, 13], draft),
      entity = f.ownership.itemView(id, draft).entity
    assert.equal(entity.base.location.x, 12)
    assert.equal(entity.base.location.y, 13)
    assert.equal(entity.base.offset.x, 7)
    assert.equal(entity.base.offset.y, -4)
  }).commit()
  const entity = f.manager.entities.get('authority:item:1')
  assert.equal(entity.base.offset.x, 7)
  assert.equal(entity.base.offset.y, -4)
  assert.equal(f.births.reviewItem(entity), true)
})

test('a final apply fault restores exact registries, ownership, pools, allocator and RNG and revokes saved source witnesses', async () => {
  const f = await fixture(),
    before = f.save(),
    registry = f.manager.entities,
    items = f.ownership.items,
    pools = f.pools(),
    sector = f.map.getSectorFromLocation({ x: 12, y: 13 }).entities
  let entity: any, member: any
  const tx = f.prepare(draft => {
    const id = f.births.create(10057, 'Owned', [12, 13], draft)
    entity = f.ownership.itemView(id, draft).entity
    member = f.births.sourceMember(entity)
    f.gold.adjust('stock', 10, draft, f.invocation)
    draft.invoke({ scriptId: 'birth:draw' })
  }, true)
  assert.throws(() => tx.commit(), /last item participant fault/)
  assert.ok(f.manager.entities === registry, 'failed commit restores the exact Manager registry')
  assert.ok(f.ownership.items === items, 'failed commit restores the exact ownership registry')
  assert.ok(
    f.map.getSectorFromLocation({ x: 12, y: 13 }).entities === sector,
    'failed commit restores the exact sector registry',
  )
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
  assert.equal(f.births.reviewItem(entity), false)
  assert.throws(() => member.assertCurrent(), /witness|allocation|superseded/i)
  let reused: any
  const retry = f.prepare(draft => {
    const id = f.births.create(10057, 'Owned', [12, 13], draft)
    assert.equal(id, 'authority:item:1')
    reused = f.ownership.itemView(id, draft).entity
  })
  retry.commit()
  assert.equal(f.births.reviewItem(reused), true)
  assert.throws(() => member.assertCurrent(), /witness|allocation|superseded/i)
})

test('discarded non-Gold source profiles cannot survive exact pooled Entity reuse as Gold', async () => {
  const f = await fixture(),
    before = f.save(),
    pools = f.pools()
  let rejected: any, oldMember: any
  const failed = f.prepare(draft => {
    const id = f.births.create(10057, 'Owned', [12, 13], draft)
    rejected = f.ownership.itemView(id, draft).entity
    oldMember = f.births.sourceMember(rejected)
  }, true)
  assert.throws(() => failed.commit(), /last item participant fault/)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.births.reviewItem(rejected), false)
  assert.throws(() => oldMember.assertCurrent(), /witness|superseded/)
  const retry = f.prepare(draft => f.gold.adjust('stock', 17, draft, f.invocation))
  retry.commit()
  const pile = f.manager.entities.get('authority:gold:1')
  assert.ok(pile === rejected, 'regression exercises the exact released non-Gold Entity slot')
  assert.equal(pile.base.type, 'Gold')
  assert.equal(f.gold.amount('stock'), 17)
  assert.equal(f.gold.reviewGold(pile), true)
  assert.equal(f.births.reviewItem(pile), false)
  assert.throws(() => oldMember.assertCurrent(), /witness|superseded/)
  assert.equal(f.births.checkpoint().births.length, 0)
})

test('changed allocated components and extra loaded prototype fields cannot pass source preflight', async () => {
  const f = await fixture(),
    before = f.save(),
    pools = f.pools()
  let entity: any
  const tx = f.prepare(draft => {
    const id = f.births.create(14062, 'Owned', [12, 13], draft)
    entity = f.ownership.itemView(id, draft).entity
  })
  entity.written.textEndLine = 777
  assert.equal(f.births.reviewItem(entity), false)
  assert.throws(() => tx.commit(), /source|fields|identity|prototype/i)
  tx.rollback()
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.pools(), pools)
  const prototype = f.manager.prototypes.get(
    String(f.catalog.templates.find((template: any) => template.basicPrototypeId === 10057).prototypeId),
  )
  prototype.item.unreviewedInheritedValue = 17
  assert.throws(
    () =>
      f.prepare(draft => {
        f.births.create(10057, 'Owned', [12, 13], draft)
      }),
    /prototype|serialized|source/i,
  )
  delete prototype.item.unreviewedInheritedValue
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
})

test('rewind keeps the exact instance inactive and matching replay reactivates it without another pooled allocation', async () => {
  const f = await fixture(),
    prebirth = f.save()
  let id = ''
  const born = f.prepare(draft => {
    id = f.births.create(15065, 'Owned', [12, 13], draft)
  })
  born.commit()
  born.flushEffects()
  const saved = f.save(),
    entity = f.manager.entities.get(id),
    record = f.ownership.items.get(id),
    member = f.births.sourceMember(entity),
    pools = f.pools(),
    notifications = f.notifications.length
  const rewind = f.restore(prebirth)
  rewind.apply()
  rewind.publish()
  assert.ok(f.manager.entities.get(id) === entity, 'rewind retains the exact allocated instance')
  assert.equal(f.births.isActive(id), false)
  assert.equal(f.births.sourceMember(entity).active, false)
  assert.equal(f.ownership.items.has(id), false)
  assert.equal(entity.authorityItemActive, false)
  assert.ok(
    f.map.getTile(12, 13).Generic?.[id] === undefined,
    'inactive retained instance is absent from the ground tile',
  )
  assert.throws(() => member.assertCurrent(), /superseded/)
  const replay = f.prepare(draft => {
    assert.equal(f.births.create(15065, 'Owned', [12, 13], draft), id)
  })
  replay.commit()
  replay.flushEffects()
  assert.ok(f.manager.entities.get(id) === entity, 'matching replay reuses the exact allocated instance')
  assert.ok(f.ownership.items.get(id) === record, 'matching replay reuses the exact private ownership record')
  assert.equal(f.births.isActive(id), true)
  assert.deepEqual(f.pools(), pools)
  assert.deepEqual(f.births.checkpoint(), saved.births)
  assert.equal(f.notifications.length, notifications)
})

test('a changed replay branch skips the retained identity rather than stealing its native object', async () => {
  const f = await fixture(),
    prebirth = f.save()
  f.prepare(draft => {
    f.births.create(10057, 'Owned', [12, 13], draft)
  }).commit()
  const retained = f.manager.entities.get('authority:item:1')
  const rewind = f.restore(prebirth)
  rewind.apply()
  rewind.publish()
  f.prepare(draft => {
    assert.equal(f.births.create(10057, 'Owned', [13, 13], draft), 'authority:item:2')
  }).commit()
  assert.ok(
    f.manager.entities.get('authority:item:1') === retained,
    'changed replay preserves the prior retained instance',
  )
  assert.equal(f.births.isActive('authority:item:1'), false)
  assert.equal(f.births.isActive('authority:item:2'), true)
  assert.equal(f.births.checkpoint().allocator, 3)
  assert.deepEqual(
    f.births.checkpoint().births.map((birth: any) => birth.id),
    ['authority:item:2'],
  )
})

test('fresh restore composes item, Gold and privately minted generated universes under one final registry', async () => {
  const f = await fixture()
  f.prepare(draft => {
    f.births.create(10057, 'Owned', [12, 13], draft)
    f.births.create(14062, 'Owned', [13, 13], draft)
    f.gold.adjust('stock', 14, draft, f.invocation)
  }).commit()
  const saved = f.save(),
    fresh = await fixture(),
    registry = fresh.manager.entities,
    tx = fresh.restore(saved, true)
  assert.equal(tx.itemResources.allocations.length, 2)
  assert.equal(tx.registration.entities.length, 3)
  assert.ok(fresh.manager.entities === registry, 'fresh restore preparation leaves the live registry untouched')
  assert.ok(tx.item.universe.generated === tx.base.generated, 'item universe preserves the private generated token')
  assert.ok(tx.currency.universe.generated === tx.base.generated, 'Gold universe preserves the private generated token')
  assert.ok(
    tx.currency.universe.nativeItems === tx.item.universe.nativeItems,
    'Gold universe preserves the private native item token',
  )
  tx.apply()
  tx.publish()
  assert.deepEqual(fresh.save(), saved)
  assert.ok(
    fresh.manager.entities.get('authority:item:1') !== f.manager.entities.get('authority:item:1'),
    'fresh worlds allocate distinct instances with the same stable identity',
  )
  assert.equal(fresh.gold.amount('stock'), 14)
  assert.equal(fresh.notifications.filter(value => value === api.Manager.ENTITY_CREATED).length, 3)
})

test('late restore rejection releases only new allocations and malformed birth declarations cannot mint capabilities', async () => {
  const f = await fixture()
  f.prepare(draft => {
    f.births.create(10057, 'Owned', [12, 13], draft)
    f.gold.adjust('stock', 14, draft, f.invocation)
  }).commit()
  const saved = f.save()
  const fresh = await fixture(),
    baseline = fresh.save(),
    registry = fresh.manager.entities,
    pools = fresh.pools(),
    tx = fresh.restore(saved)
  assert.throws(() => tx.apply(true), /last item restore fault/)
  assert.ok(fresh.manager.entities === registry, 'failed restore retains the prior Manager registry')
  assert.deepEqual(fresh.save(), baseline)
  assert.deepEqual(fresh.pools(), pools)
  assert.equal(fresh.notifications.length, 0)
  for (const mutate of [
    (value: any) => {
      value.births.contentIdentity = '0'.repeat(64)
    },
    (value: any) => {
      value.births.births[0].prototypeId++
    },
    (value: any) => {
      value.births.births[0].type = 'Gold'
    },
    (value: any) => {
      value.births.births[0].location = [128, 13]
    },
    (value: any) => {
      value.births.births.push(structuredClone(value.births.births[0]))
    },
    (value: any) => {
      value.births.births[0].permission = true
    },
    (value: any) => {
      value.ownership.items = []
    },
  ]) {
    const bad = structuredClone(saved)
    mutate(bad)
    assert.throws(() => fresh.births.stageRestore(bad.births, bad.ownership))
    assert.ok(fresh.manager.entities === registry, 'malformed restore retains the prior Manager registry')
    assert.deepEqual(fresh.pools(), pools)
    assert.deepEqual(fresh.save(), baseline)
  }
})

test('discarded pending restore source witnesses expire before a pooled entity can be reused', async () => {
  const f = await fixture()
  f.prepare(draft => {
    f.births.create(10057, 'Owned', [12, 13], draft)
  }).commit()
  const saved = f.save(),
    fresh = await fixture()
  const resources = fresh.births.stageRestore(saved.births, saved.ownership),
    entity = resources.allocations[0].entity,
    member = fresh.births.sourceMember(entity)
  member.assertCurrent()
  resources.discard()
  assert.equal(fresh.births.reviewItem(entity), false)
  assert.throws(() => member.assertCurrent(), /witness|allocation|superseded/i)
  const next = fresh.births.stageRestore(saved.births, saved.ownership)
  assert.equal(next.allocations.length, 1)
  const nextEntity = next.allocations[0].entity
  assert.equal(fresh.births.reviewItem(nextEntity), true)
  assert.throws(() => member.assertCurrent(), /witness|allocation|superseded/i)
  next.discard()
  assert.equal(fresh.notifications.length, 0)
})

test('restore source universes expire when another restore supersedes their active partition', async () => {
  const f = await fixture(),
    prebirth = f.save()
  f.prepare(draft => {
    f.births.create(10057, 'Owned', [12, 13], draft)
  }).commit()
  const saved = f.save(),
    entity = f.manager.entities.get('authority:item:1'),
    restored = f.restore(saved)
  const pendingMember = f.births.sourceMember(entity, restored.item.universe)
  assert.equal(pendingMember.active, true)
  pendingMember.assertCurrent()
  restored.apply()
  restored.publish()
  pendingMember.assertCurrent()
  const rewind = f.restore(prebirth)
  rewind.apply()
  rewind.publish()
  assert.equal(f.births.sourceMember(entity).active, false)
  assert.throws(() => f.births.sourceMember(entity, restored.item.universe), /expired|superseded|unreviewed/)
  assert.throws(() => pendingMember.assertCurrent(), /expired|superseded|unreviewed/)
  // An expired active token cannot be revived by replaying the same birth.
  f.prepare(draft => {
    assert.equal(f.births.create(10057, 'Owned', [12, 13], draft), 'authority:item:1')
  }).commit()
  assert.ok(f.manager.entities.get('authority:item:1') === entity, 'replay keeps the exact retained instance')
  assert.throws(() => pendingMember.assertCurrent(), /expired|superseded|unreviewed/)
})

test('native insertion preserves held pose, offsets and identification through same-world and fresh restores', async () => {
  const nonzeroOffsets = (source: ReturnType<typeof originalInventoryRecipesFixture>) =>
    source.replacePrototype(10057, record => {
      record.fields.OFFSET_X = 7
      record.fields.OFFSET_Y = -4
    })
  const f = await fixture(nonzeroOffsets)
  // Exercise the ownership insertion boundary after source admission. These
  // authored tests do not grant normal Get4/Transfer32 hook permission.
  f.prepare(draft => {
    const id = f.births.create(10057, 'Owned', [70, 71], draft)
    f.ownership.stageItemInsertion(id, 'stock', 17, draft)
    f.ownership.identifyItems([id], draft)
  }).commit()
  const id = 'authority:item:1',
    entity = f.manager.entities.get(id),
    held = f.save()
  const expectedHeld = {
    id,
    parent: 'stock',
    groundLocation: null,
    inventoryLocation: 17,
    identified: true,
    nativePose: { mapId: 'Owned', location: [70, 71], offset: [7, -4] },
  }
  assert.deepEqual(
    held.ownership.items.find((row: any) => row.id === id),
    expectedHeld,
  )
  const detachedPose = f.save().ownership.items.find((row: any) => row.id === id).nativePose
  detachedPose.location[0] = 1
  detachedPose.offset[1] = 1
  assert.deepEqual(f.save(), held, 'mutating exported pose coordinates does not change the live ledger')
  assert.deepEqual(f.stock.container.inventory, [{ id, slot: 0 }])
  assert.deepEqual(
    [entity.base.location.x, entity.base.location.y, entity.base.offset.x, entity.base.offset.y],
    [70, 71, 7, -4],
  )
  assert.equal(entity.base.flags.has('Inventory'), true)
  assert.equal(entity.item.flags.has('Identified'), true)
  assert.equal(f.births.reviewItem(entity), true)
  f.births.sourceMember(entity).assertCurrent()
  f.prepare(draft => {
    f.lifecycle.destroy(id, draft, f.invocation)
  }).commit()
  const dead = f.save()
  assert.deepEqual(dead.ownership.destroyed, [{ id, location: [9, 10] }])
  assert.deepEqual(
    dead.ownership.items.find((row: any) => row.id === id),
    {
      ...expectedHeld,
      parent: null,
      inventoryLocation: -1,
      nativePose: { mapId: 'Owned', location: [9, 10], offset: [0, 0] },
    },
  )
  assert.equal(entity.base.flags.has('Destroyed'), true)
  assert.equal(entity.base.flags.has('Inventory'), false)
  assert.equal(entity.item.parent, null)
  assert.deepEqual(f.stock.container.inventory, [])
  assert.equal(f.births.reviewItem(entity), true)
  const revive = f.restore(held)
  revive.apply()
  revive.publish()
  assert.ok(f.manager.entities.get(id) === entity, 'held restore keeps the exact native allocation')
  assert.deepEqual(f.save(), held)
  assert.deepEqual(
    [entity.base.location.x, entity.base.location.y, entity.base.offset.x, entity.base.offset.y],
    [70, 71, 7, -4],
  )
  assert.equal(entity.base.flags.has('Destroyed'), false)
  assert.equal(entity.base.flags.has('Inventory'), true)
  for (const snapshot of [held, dead]) {
    const fresh = await fixture(nonzeroOffsets),
      tx = fresh.restore(snapshot)
    tx.apply()
    tx.publish()
    assert.deepEqual(fresh.save(), snapshot)
    const allocated = fresh.manager.entities.get(id)
    assert.ok(allocated !== entity, 'fresh restore owns a distinct native allocation')
    assert.equal(fresh.births.reviewItem(allocated), true)
    fresh.births.sourceMember(allocated).assertCurrent()
  }
})

test('drop and destruction rewind to the exact inactive birth baseline before matching replay', async () => {
  const nonzeroOffsets = (source: ReturnType<typeof originalInventoryRecipesFixture>) =>
    source.replacePrototype(10057, record => {
      record.fields.OFFSET_X = 7
      record.fields.OFFSET_Y = -4
    })
  const f = await fixture(nonzeroOffsets),
    prebirth = f.save()
  f.prepare(draft => {
    const id = f.births.create(10057, 'Owned', [70, 71], draft)
    f.ownership.stageItemInsertion(id, 'stock', 17, draft)
    f.ownership.identifyItems([id], draft)
  }).commit()
  const id = 'authority:item:1',
    entity = f.manager.entities.get(id),
    record = f.ownership.items.get(id),
    member = f.births.sourceMember(entity),
    pools = f.pools()
  f.prepare(draft => {
    const token = f.lifecycle.forceRemove(id, 'stock', draft, f.invocation)
    assert.deepEqual(f.ownership.itemView(id, draft).location, [70, 71])
    f.ownership.finishDrop(id, token, { mapId: 'Owned', location: [9, 10] }, draft)
  }).commit()
  const dropped = f.save()
  assert.deepEqual(
    dropped.ownership.items.find((row: any) => row.id === id),
    {
      id,
      parent: null,
      groundLocation: [9, 10],
      inventoryLocation: -1,
      identified: true,
      nativePose: { mapId: 'Owned', location: [9, 10], offset: [0, 0] },
    },
  )
  assert.equal(entity.ground, true)
  assert.equal(entity.base.flags.has('Inventory'), false)
  assert.equal(f.births.reviewItem(entity), true)
  assert.deepEqual(
    [entity.base.location.x, entity.base.location.y, entity.base.offset.x, entity.base.offset.y],
    [9, 10, 0, 0],
  )
  const freshDrop = await fixture(nonzeroOffsets),
    restoreDrop = freshDrop.restore(dropped)
  restoreDrop.apply()
  restoreDrop.publish()
  assert.deepEqual(freshDrop.save(), dropped)
  f.prepare(draft => {
    f.lifecycle.destroy(id, draft, f.invocation)
  }).commit()
  assert.equal(f.ownership.isDestroyed(id), true)
  const restoreDropped = f.restore(dropped)
  restoreDropped.apply()
  restoreDropped.publish()
  assert.ok(f.manager.entities.get(id) === entity, 'same-world drop restore keeps the exact allocation')
  assert.deepEqual(f.save(), dropped)
  assert.equal(entity.base.flags.has('Destroyed'), false)
  f.prepare(draft => {
    f.lifecycle.destroy(id, draft, f.invocation)
  }).commit()
  const rewind = f.restore(prebirth)
  rewind.apply()
  rewind.publish()
  assert.deepEqual(f.save(), prebirth)
  assert.deepEqual(f.pools(), pools)
  assert.ok(f.manager.entities.get(id) === entity, 'rewind retains the exact future allocation')
  assert.equal(entity.authorityItemActive, false)
  assert.equal(entity.item.parent, null)
  assert.equal(entity.item.invLocation, 0)
  assert.equal(entity.base.flags.has('Inventory'), false)
  assert.equal(entity.base.flags.has('Destroyed'), false)
  assert.equal(entity.item.flags.has('Identified'), false)
  assert.deepEqual(
    [entity.base.location.x, entity.base.location.y, entity.base.offset.x, entity.base.offset.y],
    [70, 71, 7, -4],
  )
  assert.ok(f.map.getTile(70, 71).Food?.[id] === undefined, 'inactive future is absent from its birth tile')
  assert.ok(f.map.getTile(9, 10).Food?.[id] === undefined, 'inactive future is absent from its former drop tile')
  assert.equal(f.map.getSectorFromLocation({ x: 70, y: 71 }).entities.has(id), false)
  assert.equal(f.map.getSectorFromLocation({ x: 9, y: 10 }).entities.has(id), false)
  assert.equal(f.births.sourceMember(entity).active, false)
  assert.throws(() => member.assertCurrent(), /superseded/)
  f.prepare(draft => {
    assert.equal(f.births.create(10057, 'Owned', [70, 71], draft), id)
  }).commit()
  assert.ok(f.manager.entities.get(id) === entity, 'replay reactivates the exact future allocation')
  assert.ok(f.ownership.items.get(id) === record, 'replay reuses the exact privately minted record')
  assert.equal(entity.authorityItemActive, true)
  assert.equal(entity.ground, true)
  assert.equal(entity.item.invLocation, 0)
  assert.equal(entity.item.flags.has('Identified'), false)
  assert.deepEqual(f.pools(), pools)
  assert.deepEqual(
    f.ownership.checkpointStates().items.find((row: any) => row.id === id),
    {
      id,
      parent: null,
      groundLocation: [70, 71],
      inventoryLocation: 0,
      identified: false,
      nativePose: { mapId: 'Owned', location: [70, 71], offset: [7, -4] },
    },
  )
  assert.equal(f.births.reviewItem(entity), true)
})

test('unledgered native pose, offset, grid and base flag edits cannot obtain source approval', async () => {
  for (const mutate of [
    (entity: any) => {
      entity.base.location.x = 14
    },
    (entity: any) => {
      entity.base.offset.x = 9
    },
    (entity: any) => {
      entity.item.invLocation = 11
    },
    (entity: any) => {
      entity.base.flags.add('Destroyed')
    },
    (entity: any) => {
      entity.item.flags.add('Identified')
    },
  ]) {
    const f = await fixture()
    f.prepare(draft => {
      f.births.create(10057, 'Owned', [12, 13], draft)
    }).commit()
    const entity = f.manager.entities.get('authority:item:1')
    mutate(entity)
    assert.equal(f.births.reviewItem(entity), false)
    assert.throws(() => f.births.sourceMember(entity), /source|fields|projection|identification/i)
  }
})

test('repeated source reads still reject later instance and prototype field mutations', async () => {
  for (const mutate of [
    (entity: any, _prototype: any) => {
      entity.item.weight++
    },
    (entity: any, _prototype: any) => {
      entity.item.unreviewedSourceField = 1
    },
    (_entity: any, prototype: any) => {
      prototype.item.weight++
    },
    (_entity: any, prototype: any) => {
      prototype.item.unreviewedSourceField = 1
    },
  ]) {
    const f = await fixture()
    f.prepare(draft => {
      f.births.create(10057, 'Owned', [12, 13], draft)
    }).commit()
    const entity = f.manager.entities.get('authority:item:1'),
      prototype = f.manager.prototypes.get('10077')
    for (let read = 0; read < 3; read++) f.births.sourceMember(entity).assertCurrent()
    mutate(entity, prototype)
    assert.equal(f.births.reviewItem(entity), false)
    assert.throws(() => f.births.sourceMember(entity), /source|fields|projection/i)
  }
})

test('terrain witnesses reparse authored SEC/MES bytes and bind exact native axes, spans and metadata', async () => {
  const source = originalItemBirthTerrainFixture(api, 2),
    descriptor = source.descriptor('Owned', [
      [12, 13],
      [70, 71],
    ]),
    content = await api.loadOriginalItemBirthTerrains(descriptor, source.reader)
  api.assertOriginalItemBirthTerrains(content)
  const terrain = content.terrainAt('Owned', [12, 13])
  api.assertOriginalItemBirthTerrain(terrain)
  assert.equal(terrain.tileIndex, 12 * 64 + 13)
  assert.equal(terrain.groundSpan.offset, 4 + (12 * 64 + 13) * 4)
  assert.equal(terrain.rawId, 0x80)
  assert.equal(terrain.mesId, 200)
  assert.equal(terrain.metadata, 2)
  assert.equal(terrain.wading, true)
  assert.equal(Object.isFrozen(terrain), true)
  assert.equal(Object.isFrozen(terrain.location), true)
  assert.throws(() => api.assertOriginalItemBirthTerrain(structuredClone(terrain)), /uncaptured/)
  assert.throws(() => content.terrainAt('Other', [12, 13]), /no captured/)
  assert.throws(() => content.terrainAt('Owned', [13, 12]), /no captured/)
  const duplicate = structuredClone(descriptor)
  duplicate.tiles.push(structuredClone(duplicate.tiles[0]!))
  await assert.rejects(api.loadOriginalItemBirthTerrains(duplicate, source.reader), /duplicate/)
  const badHash = structuredClone(descriptor)
  badHash.tiles[0]!.sector.sha256 = '0'.repeat(64)
  await assert.rejects(api.loadOriginalItemBirthTerrains(badHash, source.reader), /hash/)
  const wrongSector = source.inputAt('Owned', [70, 71])
  assert.throws(
    () =>
      api.captureOriginalItemBirthTerrain({
        ...wrongSector,
        sector: { ...wrongSector.sector, sourceEntry: 'owned/0.sec' },
      }),
    /SEC.*location/,
  )
  const forged = source.inputAt('Owned', [12, 13])
  ;(forged as any).wading = false
  assert.equal(
    api.captureOriginalItemBirthTerrain(forged).wading,
    true,
    'an unrelated caller boolean cannot override native metadata',
  )
})

test('native birth flags derive Dynamic and Wading from source terrain while DisallowWading preserves source state', async () => {
  for (const [metadata, sourceFlags, expectedWading] of [
    [2, 0x434, true],
    [0, 0x434 | 0x20000, false],
    [2, 0x434 | 0x4000000, false],
    [0, 0x434 | 0x4000000 | 0x20000, true],
    [2, 0x434 | 0x4000000 | 0x20000, true],
  ] as const) {
    const f = await fixture(
      source =>
        source.replacePrototype(10057, record => {
          record.fields.FLAGS = sourceFlags
        }),
      metadata,
    )
    let pending: any
    const tx = f.prepare(draft => {
      const id = f.births.create(10057, 'Owned', [12, 13], draft)
      pending = f.ownership.itemView(id, draft).entity
      assert.equal(pending.base.flags.has('Dynamic'), true)
      assert.equal(pending.base.flags.has('Wading'), expectedWading)
      assert.equal(
        f.births.sourceMember(pending).declaration.terrainIdentity,
        f.terrain.terrainAt('Owned', [12, 13]).identity,
      )
    })
    tx.commit()
    assert.equal(f.births.reviewItem(pending), true)
    assert.equal(pending.base.flags.has('Wading'), expectedWading)
    assert.ok(f.manager.entities.get(pending.id) === pending, 'committed registry contains the exact born allocation')
    assert.equal(
      f.manager.dynamicEntities.has(pending.id),
      false,
      'native Dynamic does not enable legacy item simulation',
    )
    assert.equal(f.save().births.version, 3)
  }
})

test('wet birth terrain identity survives fresh restore, retained rewind and exact matching replay', async () => {
  const f = await fixture(undefined, 2),
    prebirth = f.save()
  f.prepare(draft => {
    f.births.create(10057, 'Owned', [70, 71], draft)
  }).commit()
  const saved = f.save(),
    entity = f.manager.entities.get('authority:item:1'),
    terrainIdentity = saved.births.births[0].terrainIdentity
  assert.equal(entity.base.flags.has('Wading'), true)
  assert.equal(terrainIdentity, f.terrain.terrainAt('Owned', [70, 71]).identity)
  assert.ok(f.births.retainedBirthObjects()[0] === entity, 'retained source iterable returns the exact allocation')
  assert.equal(Object.isFrozen(f.births.retainedBirthObjects()), true)
  const rewind = f.restore(prebirth)
  rewind.apply()
  rewind.publish()
  assert.equal(f.births.sourceMember(entity).active, false)
  assert.ok(f.births.retainedBirthObjects()[0] === entity, 'rewind retains the exact allocation')
  assert.equal(entity.base.flags.has('Wading'), true, 'inactive allocation returns to its proved wet birth state')
  f.prepare(draft => {
    assert.equal(f.births.create(10057, 'Owned', [70, 71], draft), entity.id)
  }).commit()
  assert.ok(f.manager.entities.get(entity.id) === entity, 'matching replay preserves the exact allocation')
  assert.equal(f.births.sourceMember(entity).declaration.terrainIdentity, terrainIdentity)
  const fresh = await fixture(undefined, 2),
    restore = fresh.restore(saved)
  restore.apply()
  restore.publish()
  assert.deepEqual(fresh.save(), saved)
  assert.equal(fresh.manager.entities.get(entity.id).base.flags.has('Wading'), true)
  const dry = await fixture(),
    pools = dry.pools(),
    before = dry.save()
  assert.throws(() => dry.births.stageRestore(saved.births, saved.ownership), /terrain.*identity/)
  assert.deepEqual(dry.pools(), pools)
  assert.deepEqual(dry.save(), before)
  for (const change of [
    (value: any) => {
      value.version = 1
    },
    (value: any) => {
      value.births[0].terrainIdentity = '0'.repeat(64)
    },
  ]) {
    const bad = structuredClone(saved.births)
    change(bad)
    assert.throws(() => dry.births.stageRestore(bad, saved.ownership), /checkpoint|terrain.*identity/)
    assert.deepEqual(dry.pools(), pools)
  }
})

test('item terrain proofs bind exact candidate allocations and restore omitted wet futures without publishing them', async () => {
  const f = await fixture(undefined, 2),
    prebirth = f.save(),
    terrain = new api.AuthorityObjectTerrainState({
      manager: f.manager,
      maps: new Map([['Owned', f.map]]),
      player: f.actor,
    }),
    beforeTerrain = terrain.snapshot()
  f.prepare(draft => {
    f.births.create(10057, 'Owned', [12, 13], draft)
  }).commit()
  const id = 'authority:item:1',
    entity = f.manager.entities.get(id),
    activeSave = f.save()
  assert.equal(entity.base.flags.has('Wading'), true)
  entity.terrainWading = false
  const activeProof = f.births.omittedFutureTerrain()
  assert.equal(Object.isFrozen(activeProof), true)
  assert.equal(
    api.readOmittedFutureItemTerrain(activeProof, f.manager, f.manager.entities).length,
    0,
    'active births may not be omitted',
  )
  assert.equal(
    terrain.snapshot({ omittedFutureItems: activeProof }).objects.find((row: any) => row.id === id)?.wading,
    false,
  )

  const rewind = f.restore(prebirth),
    proof = rewind.item.omittedFutureTerrain,
    registry = rewind.registration.entityRegistry
  const rows = api.readOmittedFutureItemTerrain(proof, f.manager, registry)
  assert.equal(Object.isFrozen(proof), true)
  assert.equal(Object.isFrozen(rows), true)
  assert.equal(Object.isFrozen(rows[0]), true)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].id, id)
  assert.equal(rows[0].entity === entity, true, 'candidate proof uses the retained allocation')
  assert.equal(rows[0].wading, true, 'creation bit comes from captured wet terrain, not the mutable override')
  assert.throws(() => api.readOmittedFutureItemTerrain({ ...proof }, f.manager, registry), /unreviewed/)
  assert.throws(() => api.readOmittedFutureItemTerrain(proof, f.manager, new Map(registry)), /unreviewed/)
  const foreign = await fixture(undefined, 2)
  assert.throws(() => api.readOmittedFutureItemTerrain(proof, foreign.manager, foreign.manager.entities), /unreviewed/)
  assert.throws(() => terrain.prepareRestore(beforeTerrain, rewind.registration), /universe/)
  const injected = structuredClone(beforeTerrain)
  injected.objects.push({ id, wading: false })
  injected.objects.sort((a: any, b: any) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  assert.throws(
    () =>
      terrain.prepareRestore(injected, rewind.registration, {
        omittedFutureItems: proof,
        ownershipFlags: rewind.inventory.terrainFlags,
      }),
    /absent from saved/,
  )
  const state = terrain.prepareRestore(beforeTerrain, rewind.registration, {
    omittedFutureItems: proof,
    ownershipFlags: rewind.inventory.terrainFlags,
  })
  assert.equal(entity.terrainWading, false, 'preparation does not rewrite the future')
  state.preflightApply?.()
  rewind.apply()
  state.apply()
  assert.equal(f.births.isActive(id), false)
  assert.equal(entity.terrainWading, true)
  const live = f.births.omittedFutureTerrain()
  assert.deepEqual(
    terrain.snapshot({ omittedFutureItems: live }),
    beforeTerrain,
    'inactive future is absent from the saved terrain universe',
  )
  state.preflightRollback()
  state.rollback()
  assert.equal(entity.terrainWading, false, 'terrain rollback preserves the prior runtime override')
  rewind.rollback()
  assert.equal(f.births.isActive(id), true)
  assert.equal(f.manager.entities.get(id) === entity, true)
  assert.throws(() => api.readOmittedFutureItemTerrain(proof, f.manager, registry), /revoked|expired|superseded/)
  assert.throws(() => api.readOmittedFutureItemTerrain(live, f.manager, f.manager.entities), /unreviewed|superseded/)
  assert.deepEqual(f.save(), activeSave, 'world rollback restores the previously captured active checkpoint')
  terrain.dispose()
  foreign.births.clear()
})

test('live item terrain partitions expire on registry changes and matching replay even when the retained object is identical', async () => {
  const f = await fixture(undefined, 2),
    prebirth = f.save(),
    terrain = new api.AuthorityObjectTerrainState({
      manager: f.manager,
      maps: new Map([['Owned', f.map]]),
      player: f.actor,
    }),
    beforeTerrain = terrain.snapshot()
  f.prepare(draft => {
    f.births.create(10057, 'Owned', [12, 13], draft)
  }).commit()
  const id = 'authority:item:1',
    entity = f.manager.entities.get(id),
    rewind = f.restore(prebirth)
  rewind.apply()
  rewind.publish()
  entity.terrainWading = false
  const proof = f.births.omittedFutureTerrain(),
    registry = f.manager.entities
  assert.equal(api.readOmittedFutureItemTerrain(proof, f.manager, registry)[0].wading, true)
  f.manager.entities = new Map(registry)
  assert.throws(() => api.readOmittedFutureItemTerrain(proof, f.manager, registry), /superseded/)
  f.manager.entities = registry
  // Actual checkpoint restoration authenticates the omitted creation bit and
  // reinstates it before a normal-create replay may emit its native prefix.
  // The deliberately tampered override is never used as creation provenance.
  const restoredTerrain = terrain.prepareRestore(beforeTerrain, undefined, { omittedFutureItems: proof })
  assert.equal(entity.terrainWading, false, 'terrain preparation leaves the tampered current bit unchanged')
  restoredTerrain.preflightApply?.()
  restoredTerrain.apply()
  assert.equal(entity.terrainWading, true, 'genuine terrain restoration reinstates the captured wet creation baseline')
  const replay = f.prepare(draft => {
    assert.equal(f.births.create(10057, 'Owned', [12, 13], draft), id)
  })
  replay.commit()
  assert.equal(f.manager.entities.get(id) === entity, true, 'reactivation preserves physical allocation')
  assert.equal(f.births.isActive(id), true)
  assert.throws(() => api.readOmittedFutureItemTerrain(proof, f.manager, f.manager.entities), /unreviewed|superseded/)
  const active = f.births.omittedFutureTerrain()
  assert.equal(api.readOmittedFutureItemTerrain(active, f.manager, f.manager.entities).length, 0)
  f.births.clear()
  assert.throws(() => api.readOmittedFutureItemTerrain(active, f.manager, f.manager.entities), /expired|closed/)
  terrain.dispose()
})

test('an omitted-item terrain token cannot approve a removed or identically reused pooled allocation', async () => {
  const f = await fixture(undefined, 2),
    prebirth = f.save()
  const creation = f.prepare(draft => {
    f.births.create(10057, 'Owned', [12, 13], draft)
  })
  creation.commit()
  creation.flushEffects()
  const rewind = f.restore(prebirth)
  rewind.apply()
  rewind.publish()
  const id = 'authority:item:1',
    entity = f.manager.entities.get(id),
    lease = f.manager.captureEntityAllocation(entity),
    proof = f.births.omittedFutureTerrain(),
    registry = f.manager.entities
  assert.equal(api.readOmittedFutureItemTerrain(proof, f.manager, registry)[0].entity === entity, true)
  const template = f.catalog.templates.find((row: any) => row.basicPrototypeId === 10057),
    raw = structuredClone(template.sourceRaw)
  raw.Base.flags = [...entity.base.flags]
  raw.Base.location = [12, 13]
  raw.Base.offset = [entity.base.offset.x, entity.base.offset.y]
  f.manager.removeEntity(entity)
  assert.equal(lease.isCurrent(), false)
  assert.throws(() => api.readOmittedFutureItemTerrain(proof, f.manager, registry))
  const replacement = await f.manager.newEntity(id, raw)
  replacement.sourcePath = id
  replacement.map = f.map
  replacement.authorityItemActive = false
  assert.equal(replacement === entity, true, 'the regression reuses the exact Entity pool slot')
  assert.equal(lease.isCurrent(), false, 'same ID, fields and pooled address do not revive the old lease')
  assert.throws(() => api.readOmittedFutureItemTerrain(proof, f.manager, registry))
  f.births.clear()
})

test('missing, forged, mismatched and asynchronous terrain sources cannot allocate native births', async () => {
  const f = await fixture(),
    before = f.save(),
    pools = f.pools(),
    options = { ownership: f.ownership, factory: f.manager, catalog: f.catalog, transactions: f.transactions }
  assert.throws(() => new api.AuthorityItemBirths(options), /terrain source/)
  const witness = f.terrain.terrainAt('Owned', [12, 13])
  for (const terrainAt of [
    () => structuredClone(witness),
    () => f.terrain.terrainAt('Other', [12, 13]),
    () => f.terrain.terrainAt('Owned', [13, 12]),
    () => Promise.reject(Error('owned rejected terrain')),
  ]) {
    const births = new api.AuthorityItemBirths({ ...options, terrainAt })
    assert.throws(
      () =>
        f.prepare(draft => {
          births.create(10057, 'Owned', [12, 13], draft)
        }),
      /uncaptured|terrain.*identity|synchronously/,
    )
    births.clear()
    await Promise.resolve()
    assert.deepEqual(f.save(), before)
    assert.deepEqual(f.pools(), pools)
  }
  assert.equal(f.notifications.length, 0)
})

test('a changed native terrain witness blocks pending commit and current retained source approval', async () => {
  const f = await fixture(),
    before = f.save(),
    pools = f.pools()
  const tx = f.prepare(draft => {
    f.births.create(10057, 'Owned', [12, 13], draft)
  })
  f.terrain.setMetadata('Owned', [12, 13], 2)
  assert.throws(() => tx.commit(), /terrain.*identity/)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.pools(), pools)
  f.terrain.setMetadata('Owned', [12, 13], 0)
  f.prepare(draft => {
    f.births.create(10057, 'Owned', [12, 13], draft)
  }).commit()
  const entity = f.manager.entities.get('authority:item:1')
  f.terrain.setMetadata('Owned', [12, 13], 2)
  assert.equal(f.births.reviewItem(entity), false)
  assert.throws(() => f.births.sourceMember(entity), /terrain.*identity/)
  assert.throws(() => f.births.retainedBirthObjects(), /terrain.*identity|source|content/i)
  f.terrain.setMetadata('Owned', [12, 13], 0)
  assert.equal(f.births.reviewItem(entity), true)
})

test('native checkpoint offsets obey the original signed32 fields before any restored state changes', async () => {
  const f = await fixture()
  f.prepare(draft => {
    f.births.create(10057, 'Owned', [12, 13], draft)
  }).commit()
  const saved = f.save(),
    registry = f.manager.entities,
    pools = f.pools()
  for (const offset of [
    [0.5, 0],
    [0, Infinity],
    [0, 0x80000000],
    [-0x80000001, 0],
  ]) {
    const invalid = structuredClone(saved)
    invalid.ownership.items.find((row: any) => row.id === 'authority:item:1').nativePose.offset = offset
    assert.throws(() => f.restore(invalid), /native item pose/)
    assert.ok(f.manager.entities === registry, 'invalid native offsets preserve the live registry')
    assert.deepEqual(f.save(), saved)
    assert.deepEqual(f.pools(), pools)
  }
})

test('editable SDK newspaper creation and Use binding survive atomic restore with a genuine null-header proof', async () => {
  const f = await fixture(source => source.addNewspaper())
  const tx = f.engine.prepareDraft((draft: Draft) => draft.invoke({ scriptId: 'birth:paper' }))
  tx.commit()
  tx.flushEffects()
  const id = f.births.checkpoint().births[0].id,
    object = f.engine.host.getObject(id)
  assert.equal(f.engine.snapshot().attachments[id + '#1'].scriptId, 'birth:read')
  assert.equal(f.births.attachmentSlot({ ...object, prototype: 1 }, 1), null)
  assert.equal(f.births.attachmentSlot(object, 36), null)
  const hook = f.engine.prepareDraft((draft: Draft) => {
    assert.equal(draft.invoke({ scriptId: 'birth:read', attachmentId: id + '#1', attacheeId: id }), false)
  })
  hook.commit()
  hook.flushEffects()
  assert.equal(f.engine.snapshot().shared.variables['birth:2'], 1)
  const saved = f.save(),
    fresh = await fixture(source => source.addNewspaper()),
    restored = fresh.restore(saved, true)
  restored.apply()
  restored.publish()
  assert.deepEqual(fresh.save(), saved)
  const proof = fresh.births.attachmentSlot(fresh.engine.host.getObject(id), 1)
  assert.ok(proof)
  proof.validate()
  let pendingProof: any
  const abandoned = f.prepare((draft: Draft) => {
    const born = f.births.createNewspaper(1070, 'Owned', [12, 13], draft)
    pendingProof = f.births.attachmentSlot(f.engine.host.getObject(born, draft), 1, draft)
  })
  abandoned.rollback()
  assert.throws(() => pendingProof.validate(), /revoked|expired|changed|source|scope/i)
})

function addOwnedNativeHeaders(source: ReturnType<typeof originalInventoryRecipesFixture>, scriptId = 77) {
  source.addNewspaper()
  source.descriptor.version = 3
  source.replacePrototype(14064, record => {
    const active = Buffer.alloc(12),
      empty = Buffer.alloc(12)
    active.writeUInt32LE(0x80000001)
    active.set([2, 3, 4, 5], 4)
    active.writeInt32LE(scriptId, 8)
    empty.writeUInt32LE(7)
    empty.set([9, 8, 7, 6], 4)
    record.fields.SCRIPTS_IDX = {
      kind: 'sparse-array',
      elementSize: 12,
      serializedBitsetId: 1,
      mask: [(1 << 1) | (1 << 19), 0],
      entries: [
        { slot: 1, bytes: active.toString('hex'), value: active.toString('hex') },
        { slot: 19, bytes: empty.toString('hex'), value: empty.toString('hex') },
      ],
    }
  })
}
test('native birth headers execute in their creation draft and preserve instance counters through fresh restore', async () => {
  const f = await fixture(addOwnedNativeHeaders)
  let id = '',
    use: any
  const created = f.prepare((draft: Draft) => {
    id = f.births.create(14064, 'Owned', [12, 13], draft)
    use = draft.attachmentBinding(id + '#1')
    assert.ok(use)
    assert.equal(draft.attachmentCounter(use, 0), 2)
    assert.equal(draft.attachmentFlag(use, 31), 1)
    assert.equal(draft.invoke({ scriptId: use.scriptId, attachmentId: use.id, attacheeId: id }), true)
    draft.initializeSourceAttachment(id + '#1')
    assert.equal(draft.attachmentCounter(use, 0), 3)
  })
  assert.equal(f.engine.snapshot().attachments[id + '#1'], undefined, 'no live enrollment before commit')
  created.commit()
  created.flushEffects()
  const saved = f.save()
  assert.deepEqual(saved.engine.attachments[id + '#1'], {
    scriptId: 'arcanum:77',
    flags: 0x80000003,
    counters: [3, 3, 4, 5],
    data: {},
  })
  assert.deepEqual(saved.engine.attachments[id + '#19'], { scriptId: '', flags: 7, counters: [9, 8, 7, 6], data: {} })
  assert.equal(saved.engine.shared.variables['arcanum:7'], 1)
  f.births.validateSourceAttachments(saved.engine.attachments)
  const fresh = await fixture(addOwnedNativeHeaders),
    restored = fresh.restore(saved, true)
  restored.apply()
  restored.publish()
  assert.deepEqual(fresh.save(), saved)
  for (const point of [1, 19]) {
    const malformed = structuredClone(saved)
    delete malformed.engine.attachments[id + '#' + point]
    assert.throws(() => fresh.restore(malformed), /source attachment omitted/)
    assert.deepEqual(fresh.save(), saved)
  }
  assert.throws(
    () =>
      fresh.engine.prepareDraft((draft: Draft) => {
        draft.invoke({ scriptId: 'birth:read', attachmentId: id + '#1', attacheeId: id })
      }),
    /attachment|binding|script/i,
  )
  const removed = fresh.engine.prepareDraft((draft: Draft) => {
    draft.invoke({ scriptId: 'arcanum:77', entryLine: 1, attachmentId: id + '#1', attacheeId: id })
    draft.initializeSourceAttachment(id + '#1')
    assert.equal(draft.attachmentBinding(id + '#1'), null)
  })
  removed.commit()
  removed.flushEffects()
  const removedSave = fresh.save(),
    again = await fixture(addOwnedNativeHeaders),
    rewound = again.restore(removedSave, true)
  rewound.apply()
  rewound.publish()
  assert.deepEqual(again.save(), removedSave)
  assert.equal(again.engine.snapshot().attachments[id + '#1'].scriptId, '')
})
test('native birth attachment enrollment rolls back on missing code and late transaction faults', async () => {
  const f = await fixture(addOwnedNativeHeaders),
    before = f.save(),
    pools = f.pools()
  const failed = f.prepare((draft: Draft) => {
    const id = f.births.create(14064, 'Owned', [12, 13], draft),
      use = draft.attachmentBinding(id + '#1')!
    draft.invoke({ scriptId: use.scriptId, attachmentId: use.id, attacheeId: id })
  }, true)
  assert.throws(() => failed.commit(), /last item participant fault/)
  failed.rollback()
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.pools(), pools)
  const missing = await fixture(source => addOwnedNativeHeaders(source, 78)),
    missingBefore = missing.save()
  assert.throws(
    () => missing.prepare((draft: Draft) => missing.births.create(14064, 'Owned', [12, 13], draft)),
    /unavailable|not found/,
  )
  assert.deepEqual(missing.save(), missingBefore)
})
