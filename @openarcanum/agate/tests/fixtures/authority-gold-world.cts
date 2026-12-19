// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptTransactionDraft, ScriptInvocation } from '../../dist-types/shared/scripting/ScriptApi'
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { originalItemBirthTerrainFixture } =
  require('./original-item-birth-terrain.cts') as import('./original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures

type OwnedTerrain = ReturnType<typeof originalItemBirthTerrainFixture>
async function createAuthorityGoldWorld(
  api: any,
  options: {
    extraDocuments?: Record<string, unknown>
    prepareTeleports?: (...args: any[]) => unknown
    pcGold?: number | null
    merchantGold?: number | null
    missingPcCache?: boolean
    nullPcCache?: boolean
    recipients?: string[]
    ballastWeight?: number
    merchantType?: 'Pc' | 'Npc'
    sourceGrid?: boolean
    ballastFootprint?: readonly [number, number]
    denseGridBoundary?: boolean
    cacheOwnerIds?: readonly string[]
    approvedPileIds?: readonly string[]
    beforeGoldBind?: (input: any) => void
    terrainMetadata?: 0 | 2
    goldSourceFlags?: readonly string[]
    terrainAt?: (mapId: string, point: [number, number], terrain: OwnedTerrain) => unknown
  } = {},
) {
  const pcQuantity = options.pcGold === undefined ? 10 : options.pcGold,
    merchantQuantity = options.merchantGold === undefined ? 4 : options.merchantGold
  const documents: Record<string, unknown> = {
    '9076': {
      Base: {
        type: 'Gold',
        prototype: 9076,
        nameIndex: 3200,
        location: [1, 1],
        offset: [0, 0],
        flags: [...(options.goldSourceFlags ?? ['Flat', 'NoBlock'])],
      },
      Item: { parent: null, invLocation: 0, weight: 1, worth: 1, magicWeightAdj: 0, magicTechComplexity: 0, flags: [] },
      Gold: { quantity: 1, flags: [] },
      Spell: { flags: [] },
    },
    '16086': {
      Base: { type: 'Pc', prototype: 16086, location: [5, 5], offset: [0, 0], flags: [] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
    },
    '17000': {
      Base: { type: options.merchantType ?? 'Pc', prototype: 17000, location: [8, 8], offset: [0, 0], flags: [] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
    },
    '900001': {
      Base: { type: 'Generic', prototype: 900001, location: [2, 3], offset: [0, 0], flags: ['Inventory'] },
      Item: { parent: '16086.json', invLocation: 0, flags: [], weight: options.ballastWeight ?? 0, magicWeightAdj: 0 },
    },
  }
  Object.assign(documents, options.extraDocuments)
  const events = new EventEmitter(),
    notifications: string[] = []
  const manager = new api.Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile(id: string) {
        return structuredClone(documents[id])
      },
    },
  })
  for (const id of Object.keys(documents)) await manager.loadPrototype(id, id)
  const tiles = new Map<string, any>(),
    sectors = new Map<string, any>()
  const map: any = {
    id: 'owned-gold',
    width: 4,
    height: 4,
    entityManager: manager,
    world: { events },
    getTile(x: number, y: number) {
      if (x < 0 || y < 0 || x >= 256 || y >= 256) return undefined
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
      return tiles.get(key)
    },
    getSectorFromLocation(location: any) {
      const key = `${location.x >> 6},${location.y >> 6}`
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)
    },
    isTileBlocked() {
      return false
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
  const pcEntries = pcQuantity === null ? [] : [{ id: 'pc-gold', slot: options.sourceGrid ? 0 : 2 }],
    merchantEntries = merchantQuantity === null ? [] : [{ id: 'merchant-gold', slot: options.sourceGrid ? 0 : 3 }]
  if (options.ballastWeight !== undefined)
    pcEntries.push({ id: 'ballast', slot: options.sourceGrid ? pcEntries.length : 0 })
  if (options.denseGridBoundary)
    for (let index = 1; index < 120; index++) pcEntries.push({ id: `ballast-${index}`, slot: index })
  const actor = register(
    await manager.newEntity('0', {
      Base: { prototype: 16086 },
      Critter: {
        inventory: pcEntries,
        inventoryIndex: pcEntries.length,
        inventorySource: 0,
        ...(!options.missingPcCache ? { goldId: pcQuantity === null || options.nullPcCache ? null : 'pc-gold' } : {}),
      },
    }),
    '16086.json',
  )
  const merchant = register(
    await manager.newEntity('merchant', {
      Base: { prototype: 17000 },
      Critter: {
        inventory: merchantEntries,
        inventoryIndex: merchantEntries.length,
        inventorySource: 0,
        goldId: merchantQuantity === null ? null : 'merchant-gold',
      },
    }),
    'merchant',
  )
  const existingIds: string[] = []
  if (options.denseGridBoundary)
    for (let index = 1; index < 120; index++)
      register(
        await manager.newEntity(`ballast-${index}`, {
          Base: { prototype: 900001 },
          Item: { parent: '16086.json', invLocation: index < 118 ? index : 1000 + index - 118 },
        }),
        `ballast-${index}`,
      )
  if (options.ballastWeight !== undefined)
    register(
      await manager.newEntity('ballast', {
        Base: { prototype: 900001 },
        Item: { parent: '16086.json', ...(options.sourceGrid ? { invLocation: pcQuantity === null ? 0 : 2 } : {}) },
      }),
      'ballast',
    )
  for (const [id, owner, amount] of [
    ['pc-gold', '16086.json', pcQuantity],
    ['merchant-gold', 'merchant', merchantQuantity],
  ] as const)
    if (amount !== null) {
      register(
        await manager.newEntity(id, {
          Base: { prototype: 9076, flags: ['Flat', 'NoBlock', 'Inventory'], location: [2, 2] },
          Item: { parent: owner, invLocation: 0 },
          Gold: { quantity: amount },
        }),
        id,
      )
      existingIds.push(id)
    }
  const ownership = new api.InventoryOwnership(map, actor, { getCarryCapacity: () => 1 })
  const hooks: any[] = [],
    definitions = new Map<string, any>(),
    gridValidations: any[] = [],
    maintenanceCalls: any[] = []
  let npcCheckWield = false
  let lifecycle: any, gold: any, engine: any
  let onHook: (point: number, id: string, draft: ScriptTransactionDraft) => boolean = () => true
  const invocation: ScriptInvocation = { scriptId: 'owned:gold', playerId: '0', triggererId: '0' }
  const invoke = (
    point: number,
    id: string,
    triggerer: string,
    extra: string | null,
    draft: ScriptTransactionDraft,
  ) => {
    hooks.push({ point, id, triggerer, extra, amount: point === 28 ? gold.amount(triggerer, draft) : undefined })
    return onHook(point, id, draft)
  }
  const shape = (record: any) => {
    if (record.type === 'Gold') return { columns: 2, rows: 1 }
    if (
      record.entity.sourcePath === 'ballast' ||
      (options.denseGridBoundary && record.entity.sourcePath.startsWith('ballast-'))
    )
      return { columns: options.ballastFootprint?.[0] ?? 2, rows: options.ballastFootprint?.[1] ?? 2 }
    throw new Error('Unreviewed synthetic inventory icon')
  }
  const originalGrid = {
    insertionHost(itemId: string, recipientId: string, draft: ScriptTransactionDraft) {
      const entries = () => ownership.ownedEntries(recipientId, draft)
      return {
        itemId,
        itemType: 'Gold',
        holderType: ownership.owners.get(recipientId).entity.base.type,
        keyRingPresent() {
          throw new Error('Gold must not query a key ring')
        },
        readCurrentWeight: () =>
          entries().reduce((sum: number, entry: any) => {
            const view = ownership.itemView(entry.id, draft)
            return sum + (view.entity.base.type === 'Gold' ? 0 : view.entity.item.weight)
          }, 0),
        readIncomingWeight: () => 0,
        readCarryCapacity: () => 1,
        readMagicTechComplexity: () => ownership.itemView(itemId, draft).entity.item.magicTechComplexity,
        readBackgroundId() {
          throw new Error('Ordinary Gold must not query a background')
        },
        findMatchingStack: () =>
          entries().find(
            (entry: any) => entry.id !== itemId && ownership.itemView(entry.id, draft).entity.base.type === 'Gold',
          )?.id ?? null,
        readEntries: () =>
          entries().map((entry: any) => ({
            id: entry.id,
            inventoryLocation: ownership.itemView(entry.id, draft).invLocation,
            footprint: () =>
              shape({
                entity: ownership.itemView(entry.id, draft).entity,
                type: ownership.itemView(entry.id, draft).entity.base.type,
              }),
          })),
        readIncomingFootprint: () => ({ columns: 2, rows: 1 }),
      }
    },
    validateOwnership(snapshot: any, records: ReadonlyMap<string, any>) {
      gridValidations.push(
        snapshot.owners.map((owner: any) => ({
          id: owner.id,
          items: owner.items.map((entry: any) => ({
            id: entry.id,
            location: records.get(entry.id).mutableGold
              ? snapshot.items.find((item: any) => item.id === entry.id).inventoryLocation
              : records.get(entry.id).invLocation,
          })),
        })),
      )
      for (const owner of snapshot.owners)
        api.buildOriginalInventoryOccupancy(
          ownership.owners.get(owner.id).entity.base.type,
          owner.items.map((entry: any) => ({
            id: entry.id,
            inventoryLocation: records.get(entry.id).mutableGold
              ? snapshot.items.find((item: any) => item.id === entry.id).inventoryLocation
              : records.get(entry.id).invLocation,
            footprint: () => shape(records.get(entry.id)),
          })),
        )
    },
    stageNpcCheckWield(holderId: string, draft: ScriptTransactionDraft, call: Readonly<ScriptInvocation>) {
      maintenanceCalls.push({ holderId, draft, invocation: call })
      const previous = npcCheckWield
      draft.enlist({
        apply() {
          npcCheckWield = true
        },
        rollback() {
          npcCheckWield = previous
        },
      })
    },
  }
  // These proofs reparse authored SEC/MES bytes. No fixture asserts retail
  // terrain admission from tile facade type, collision, or rendered appearance.
  const terrain = originalItemBirthTerrainFixture(api, options.terrainMetadata ?? 0)
  const goldOptions = {
    ownership,
    factory: manager,
    existingIds: options.approvedPileIds ?? existingIds,
    insertionProfile: options.sourceGrid ? 'original-grid-v1' : 'owned-single-cell-v1',
    ...(options.sourceGrid
      ? {
          originalGrid,
          terrainAt: (mapId: string, point: [number, number]) =>
            options.terrainAt ? options.terrainAt(mapId, point, terrain) : terrain.terrainAt(mapId, point),
        }
      : {}),
    ...(options.cacheOwnerIds === undefined ? {} : { cacheOwnerIds: options.cacheOwnerIds }),
    recipientIds: options.recipients ?? [
      '16086.json',
      ...(options.merchantType === 'Npc' && !options.sourceGrid ? [] : ['merchant']),
    ],
    template: { basicPrototypeId: 9056, prototypeId: 9076, raw: { Base: { prototype: 9076 } } },
    lifecycle: () => lifecycle,
    invokeHook: (point: number, id: string, triggerer: string, extra: string | null, draft: ScriptTransactionDraft) =>
      invoke(point, id, triggerer, extra, draft),
  }
  options.beforeGoldBind?.({ goldOptions, actor, merchant })
  gold = new api.AuthorityGold(goldOptions)
  lifecycle = new api.AuthorityItemLifecycle({
    ownership,
    reviewItem: (entity: any) => gold.reviewGold(entity),
    invokeHook: (point: number, id: string, triggerer: string, draft: ScriptTransactionDraft) =>
      invoke(point, id, triggerer, null, draft),
    stageNpcCheckWield() {},
  })
  engine = new api.ScriptEngine({
    resolver: { contentIdentity: 'owned-gold-v1', resolve: (id: string) => definitions.get(id) },
    host: {
      getObject(id: string, draft?: ScriptTransactionDraft) {
        const view = ownership.itemView(id, draft),
          entity = view?.entity ?? (id === '0' ? actor : id === 'merchant' ? merchant : undefined)
        return entity
          ? {
              id,
              type: entity.base.type,
              prototype: entity.base.prototype,
              mapId: (view?.map ?? entity.map).id,
              location: view?.location ?? [entity.base.location.x, entity.base.location.y],
            }
          : null
      },
      items: lifecycle,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      ...(options.prepareTeleports ? { prepareTeleports: options.prepareTeleports } : {}),
      finalizeDraft(draft: ScriptTransactionDraft) {
        gold.finalizeDraft(draft)
        ownership.finalizeDraft(draft)
      },
    },
  })
  for (const kind of [api.Manager.COMPONENT_ADDED, api.Manager.ENTITY_CREATED, api.Manager.ENTITY_REMOVE])
    manager.messenger.listenTo(kind, () => notifications.push(kind))
  const prepare = (action: (draft: ScriptTransactionDraft) => void, lateFault = false) =>
    engine.prepareDraft((draft: ScriptTransactionDraft) => {
      action(draft)
      if (lateFault)
        draft.enlist({
          apply() {
            throw new Error('late Gold integration failure')
          },
          rollback() {},
        })
    })
  const save = () => ({ ownership: ownership.checkpointStates(), gold: gold.checkpoint() })
  const restore = (saved: any, failAfter = false) => {
    const sectors = new api.AuthoritySectorPlacement(),
      prepared = gold.prepareRestore(saved.gold, saved.ownership, sectors)
    ownership.validateCheckpointWeight(saved.ownership, 1, prepared.universe)
    const sector = sectors.prepare()
    try {
      prepared.registration.apply()
      prepared.ownership.apply()
      sector.apply()
      prepared.currency.apply()
      gold.validateCurrent()
      if (failAfter) throw new Error('late checkpoint failure')
      prepared.registration.publish()
    } catch (error) {
      prepared.currency.rollback()
      sector.rollback()
      prepared.ownership.rollback()
      prepared.registration.rollback()
      prepared.discard()
      throw error
    }
    return prepared
  }
  return {
    manager,
    map,
    actor,
    merchant,
    ownership,
    gold,
    lifecycle,
    engine,
    definitions,
    hooks,
    invocation,
    notifications,
    prepare,
    save,
    restore,
    originalGrid,
    gridValidations,
    maintenanceCalls,
    terrain,
    npcCheckWield: () => npcCheckWield,
    setHook(value: typeof onHook) {
      onHook = value
    },
    poolUsed: () =>
      Object.fromEntries(Object.entries(manager.poolStats()).map(([id, stat]) => [id, (stat as any).used])),
  }
}
module.exports = { createAuthorityGoldWorld }
export type AuthorityGoldWorldFixtures = { createAuthorityGoldWorld: typeof createAuthorityGoldWorld }
