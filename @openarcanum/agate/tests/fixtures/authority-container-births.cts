// SPDX-License-Identifier: GPL-3.0-or-later
// Real authority services over independently authored PRO/MES/ART/SEC bytes.
// This fixture does not admit any retail Container or source world.
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { native } =
  require('./original-generators.cts') as import('./original-generators.cts').OwnedOriginalGeneratorsFixtures
const { artwork } = require('./original-startup.cts') as import('./original-startup.cts').OwnedOriginalStartupFixtures
const { originalInventoryRecipesFixture } =
  require('./original-inventory-recipes.cts') as import('./original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
const { originalItemBirthTerrainFixture } =
  require('./original-item-birth-terrain.cts') as import('./original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
type Draft = import('../../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

function originalContainerBirthSourceFixture(api: any) {
  const files = new Map<string, Buffer>()
  const put = (name: string, value: unknown) => {
    const bytes = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const inactive = (count: number) => ({
    kind: 'sparse-array',
    elementSize: 4,
    serializedBitsetId: 23,
    mask: [2 ** count - 1],
    entries: Array.from({ length: count }, (_, slot) => ({ slot, bytes: 'ffffffff', value: 'ffffffff' })),
  })
  const source = native('Container', 3043, 'proto/003043 - Owned Container.pro', 'prototype', {
    CURRENT_AID: 0x70000000,
    AID: 0x70000000,
    DESTROYED_AID: -1,
    SHADOW: -1,
    LIGHT_AID: -1,
    LOCATION: null,
    OFFSET_X: 0,
    OFFSET_Y: 0,
    FLAGS: 0x404430,
    SPELL_FLAGS: 0,
    SCRIPTS_IDX: null,
    CONTAINER_FLAGS: 9,
    CONTAINER_INVENTORY_NUM: 0,
    CONTAINER_INVENTORY_LIST_IDX: null,
    CONTAINER_INVENTORY_SOURCE: 0,
    HP_PTS: 117,
    HP_ADJ: -8,
    HP_DAMAGE: 9,
    NAME: 730,
    DESCRIPTION: 42,
    MATERIAL: 2,
    SOUND_EFFECT: 312,
    BLIT_COLOR: 0x123456,
    BLIT_ALPHA: 213,
    BLIT_SCALE: 94,
    LIGHT_COLOR: 0xabcdef,
    OVERLAY_FORE: inactive(3),
    OVERLAY_BACK: inactive(2),
    UNDERLAY: null,
    OVERLAY_LIGHT_AID: inactive(1),
  })
  const art = artwork([{ width: 9, height: 5 }], { rotations: 1, palettes: [0] })
  art.writeInt32LE(3, 132 + 1024 + 12)
  art.writeInt32LE(4, 132 + 1024 + 16)
  const descriptor = {
    format: 'openarcanum-original-container-birth-content',
    version: 1,
    profile: 'original-junk-pile-3023-v1',
    prototype: {
      basicPrototypeId: 3023,
      prototypeId: 3043,
      source: put('source/owned3043.pro', source.bytes),
      facts: put('facts/owned3043.json', source.record),
    },
    visualSources: {
      container: put('source/container.mes', Buffer.from('{0}{owned-junk.ART}\n')),
      arts: [
        { rawId: 0x70000000, sourceEntry: 'art/container/owned-junk.ART', file: put('source/owned-junk.ART', art) },
      ],
    },
  }
  const reader = {
    async readBytes(name: string) {
      const bytes = files.get(name)
      return bytes && Buffer.from(bytes)
    },
    async readJson(name: string) {
      return JSON.parse(files.get(name)!.toString('utf8'))
    },
  }
  return {
    files,
    source,
    descriptor,
    reader,
    async load() {
      const result = await api.loadOriginalContainerBirthContent(descriptor, reader)
      if (!result) throw Error('Expected owned Container content')
      return result
    },
  }
}

interface InitialNpc {
  id: string
  sourcePath: string
  raw: { Base: { prototype: number } } & Record<string, unknown>
}

async function authorityContainerBirthFixture(
  api: any,
  options: { terrainMetadata?: number; prototype?: (raw: any) => void; initialNpc?: InitialNpc } = {},
) {
  const source = originalContainerBirthSourceFixture(api),
    catalog = await source.load(),
    itemSource = originalInventoryRecipesFixture(api),
    itemCatalog = await itemSource.load()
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
  const documents = new Map<string, any>(
    itemCatalog.templates.map((template: any) => [String(template.prototypeId), structuredClone(template.sourceRaw)]),
  )
  const containerRaw = structuredClone(catalog.template.sourceRaw)
  options.prototype?.(containerRaw)
  documents.set('3043', containerRaw)
  documents.set('16086', pcRaw)
  documents.set('3401', stockRaw)
  documents.set('9076', goldRaw)
  const npc = options.initialNpc
  if (npc) documents.set(String(npc.raw.Base.prototype), npc.raw)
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
  if (npc) register(await manager.newEntity(npc.id, structuredClone(npc.raw)), npc.sourcePath)
  const ownership = new api.InventoryOwnership(map, actor, { getCarryCapacity: () => 1000000 }),
    transactions = new api.AuthorityItemTransactions(ownership, manager)
  if (ownership.invalidBaseline) throw Error('Authored Container fixture has invalid reciprocal source owners')
  const terrain = originalItemBirthTerrainFixture(api, options.terrainMetadata ?? 0)
  const births = new api.AuthorityContainerBirths({
    ownership,
    factory: manager,
    catalog,
    transactions,
    terrainAt: terrain.terrainAt,
  })
  const items = new api.AuthorityItemBirths({
    ownership,
    factory: manager,
    catalog: itemCatalog,
    transactions,
    terrainAt: terrain.terrainAt,
  })
  ownership.bindIdentificationProfile((entity: any) => items.sourceMember(entity)?.template.sourceFlags ?? null)
  ownership.bindOriginalItemGrid(
    (entity: any) => items.sourceMember(entity)?.template.sourceRaw.Item.invLocation ?? null,
    () => {},
  )
  ownership.bindNativeItemProfile((entity: any) => items.reviewItem(entity))
  let lifecycle: any
  const gold = new api.AuthorityGold({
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
    reviewItem: (entity: any) => gold.reviewGold(entity) || items.reviewItem(entity),
    invokeHook: () => true,
    stageNpcCheckWield() {},
  })
  const engine = new api.ScriptEngine({
    seed: 123,
    randomProfile: 'original-lcg15-v1',
    resolver: { contentIdentity: 'owned-container-births-v1', resolve: () => undefined },
    host: {
      getObject(id: string, draft?: Draft) {
        const owner = ownership.inventoryOwnerRecord(id, draft)
        if (owner) return { id, type: owner.entity.base.type, prototype: owner.entity.base.prototype }
        if (
          births.isActive(id, draft) === false ||
          items.isActive(id, draft) === false ||
          gold.isActive(id, draft) === false
        )
          return null
        const item = ownership.itemView(id, draft)
        return item ? { id, type: item.entity.base.type, prototype: item.entity.base.prototype } : null
      },
      currency: gold,
      items: lifecycle,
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
  const pools = () =>
    Object.fromEntries(Object.entries(manager.poolStats()).map(([name, value]: [string, any]) => [name, value.used]))
  const save = () => ({
    containers: births.checkpoint(),
    items: items.checkpoint(),
    gold: gold.checkpoint(),
    ownership: ownership.checkpointStates(),
    engine: engine.snapshot(),
  })
  const prepare = (action: (draft: Draft) => void, fault = false) =>
    engine.prepareDraft((draft: Draft) => {
      action(draft)
      if (fault)
        draft.enlist({
          apply() {
            throw Error('last Container participant fault')
          },
          rollback() {},
        })
    })
  const restore = (saved: any, generatedBase = false) => {
    const containerResources = births.stageRestore(saved.containers, saved.ownership),
      itemResources = items.stageRestore(saved.items, saved.ownership),
      goldResources = gold.stageRestore(saved.gold, saved.ownership)
    const placements = new api.AuthoritySectorPlacement()
    let container: any, item: any, currency: any, registration: any, inventory: any, sectorsTx: any, scripts: any
    try {
      registration = manager.prepareStagedEntities([
        ...containerResources.allocations,
        ...itemResources.allocations,
        ...goldResources.allocations,
      ])
      const base = generatedBase ? ownership.prepareGeneratedUniverse([], registration.entityRegistry) : undefined
      container = containerResources.prepare(registration, placements, base)
      item = itemResources.prepare(registration, placements, container.universe)
      currency = goldResources.prepare(placements, item.universe, registration)
      inventory = currency.ownership
      sectorsTx = placements.prepare()
      scripts = engine.prepareRestore(saved.engine, (id: string) => {
        const owner = container.getObject(id)
        if (owner !== undefined) return owner
        const native = item.getObject(id)
        if (native !== undefined) return native
        const money = currency.getObject(id)
        return money === undefined ? engine.host.getObject(id) : money
      })
      const participants = [
        registration,
        inventory,
        sectorsTx,
        container.metadata,
        item.metadata,
        currency.currency,
        { apply: () => scripts.commit(), rollback: () => scripts.rollback() },
      ]
      let applied = 0
      const discard = () => {
        containerResources.discard()
        itemResources.discard()
        goldResources.discard()
      }
      const rollback = () => {
        for (let index = applied - 1; index >= 0; index--) participants[index].preflight?.(true)
        while (applied) participants[--applied].rollback()
        discard()
      }
      return {
        containerResources,
        itemResources,
        goldResources,
        container,
        item,
        currency,
        base,
        registration,
        inventory,
        apply(fault = false) {
          try {
            for (const participant of participants) {
              participant.apply()
              applied++
            }
            births.validateCurrent()
            items.validateCurrent()
            gold.validateCurrent()
            if (fault) throw Error('last Container restore fault')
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
          discard()
        },
      }
    } catch (error) {
      containerResources.discard()
      itemResources.discard()
      goldResources.discard()
      throw error
    }
  }
  return {
    source,
    catalog,
    itemSource,
    itemCatalog,
    manager,
    map,
    actor,
    stock,
    ownership,
    transactions,
    births,
    items,
    gold,
    lifecycle,
    terrain,
    engine,
    notifications,
    tiles,
    sectors,
    documents,
    pools,
    save,
    prepare,
    restore,
    invocation: { scriptId: 'owned:container', playerId: '0', triggererId: '0' },
  }
}
module.exports = { originalContainerBirthSourceFixture, authorityContainerBirthFixture }
export type OwnedAuthorityContainerBirthFixtures = {
  originalContainerBirthSourceFixture: typeof originalContainerBirthSourceFixture
  authorityContainerBirthFixture: typeof authorityContainerBirthFixture
}
