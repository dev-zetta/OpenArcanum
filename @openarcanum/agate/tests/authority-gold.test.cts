// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptTransactionDraft, ScriptInvocation } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalItemBirthTerrainFixture } =
  require('./fixtures/original-item-birth-terrain.cts') as import('./fixtures/original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export {default as AuthorityGold} from './server/authority/AuthorityGold';export {default as InventoryOwnership} from './server/authority/InventoryOwnership';export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';export {captureOriginalItemBirthTerrain} from './server/authority/OriginalItemBirthTerrain';export * from './server/trade/OriginalInventoryGrid';export {default as Manager} from './shared/entity/Manager';export {default as ScriptEngine} from './shared/scripting/ScriptEngine';export {flow} from './shared/scripting/ScriptApi';export {default as Location} from './shared/Location';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-authority-gold.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

type OwnedTerrain = ReturnType<typeof originalItemBirthTerrainFixture>
async function fixture(
  options: {
    extraDocuments?: Record<string, unknown>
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
          owner = id === '0' ? actor : id === 'merchant' ? merchant : undefined,
          entity = view?.entity ?? owner
        // Pending items are authenticated by the actual ownership candidate;
        // recipient actors must still be their current registered allocations.
        if (
          !entity ||
          entity.map !== map ||
          entity.map.entityManager !== manager ||
          (!view && (!owner || manager.entities.get(owner.id) !== owner))
        )
          return null
        return {
          id,
          mapId: entity.map.id,
          type: entity.base.type,
          prototype: entity.base.prototype,
          location: view?.location ?? [entity.base.location.x, entity.base.location.y],
        }
      },
      items: lifecycle,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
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

test('an explicit PC cache partition preserves a real unmanaged NPC pile and scopes currency state', async () => {
  const f = await fixture({
    sourceGrid: true,
    merchantType: 'Npc',
    cacheOwnerIds: ['16086.json'],
    approvedPileIds: ['pc-gold'],
    recipients: ['16086.json'],
  })
  const npcPile = f.manager.entities.get('merchant-gold'),
    component = npcPile.gold,
    cache = Object.getOwnPropertyDescriptor(f.merchant.critter, 'goldId'),
    quantity = Object.getOwnPropertyDescriptor(component, 'quantity'),
    inventory = f.merchant.critter.inventory,
    flags = npcPile.base.flags
  assert.equal(f.gold.amount('0'), 10)
  assert.deepEqual(f.gold.checkpoint().caches, [{ id: '16086.json', goldId: 'pc-gold' }])
  assert.deepEqual(f.gold.checkpoint().quantities, [{ id: 'pc-gold', quantity: 10 }])
  assert.equal(f.ownership.items.get('merchant-gold').mutableGold, undefined)
  assert.throws(() => f.gold.amount('merchant'), /cache is unknown/)
  assert.throws(() => f.gold.amount('merchant-gold'), /no reviewed immediate inventory/)
  const transaction = f.prepare(draft => f.gold.adjust('0', 3, draft, f.invocation))
  transaction.commit()
  assert.equal(f.gold.amount('0'), 13)
  assert.equal(f.merchant.critter.goldId, 'merchant-gold')
  assert.equal(component.quantity, 4)
  assert.ok(f.manager.entities.get('merchant-gold') === npcPile, 'unmanaged NPC pile identity')
  assert.ok(npcPile.gold === component, 'unmanaged NPC Gold component identity')
  assert.ok(npcPile.base.flags === flags, 'unmanaged NPC Flags identity')
  assert.deepEqual(f.merchant.critter.inventory, inventory)
  assert.deepEqual(Object.getOwnPropertyDescriptor(f.merchant.critter, 'goldId'), cache)
  assert.deepEqual(Object.getOwnPropertyDescriptor(component, 'quantity'), quantity)
  transaction.rollback()
  assert.equal(f.gold.amount('0'), 10)
  assert.equal(component.quantity, 4)
})

test('unmanaged cache faults discard prior staged PC currency effects, including a caught mutator fault', async () => {
  const f = await fixture({
      merchantType: 'Npc',
      cacheOwnerIds: ['16086.json'],
      approvedPileIds: ['pc-gold'],
      recipients: ['16086.json'],
    }),
    saved = f.save(),
    script = f.engine.snapshot()
  assert.throws(
    () =>
      f.prepare(draft => {
        f.gold.adjust('0', 2, draft, f.invocation)
        f.gold.amount('merchant', draft)
      }),
    /cache is unknown/,
  )
  assert.deepEqual(f.save(), saved)
  assert.deepEqual(f.engine.snapshot(), script)
  assert.throws(
    () =>
      f.prepare(draft => {
        f.gold.adjust('0', 2, draft, f.invocation)
        try {
          f.gold.adjust('merchant', 1, draft, f.invocation)
        } catch {}
      }),
    /cache is unknown/,
  )
  assert.deepEqual(f.save(), saved)
  assert.deepEqual(f.engine.snapshot(), script)
})

test('managed PC births restore on same and fresh worlds without rewriting unmanaged NPC cache or quantity', async () => {
  const options = {
    sourceGrid: true,
    pcGold: null,
    merchantType: 'Npc' as const,
    cacheOwnerIds: ['16086.json'],
    approvedPileIds: [],
    recipients: ['16086.json'],
  }
  const f = await fixture(options),
    initial = f.save(),
    npc = f.manager.entities.get('merchant-gold'),
    npcGold = npc.gold,
    npcFlags = npc.base.flags,
    npcCache = Object.getOwnPropertyDescriptor(f.merchant.critter, 'goldId'),
    npcQuantity = Object.getOwnPropertyDescriptor(npc.gold, 'quantity')
  const grant = f.prepare(draft => f.gold.adjust('0', 5, draft, f.invocation))
  grant.commit()
  const saved = f.save(),
    born = f.actor.critter.goldId
  assert.deepEqual(saved.gold.quantities, [{ id: born, quantity: 5 }])
  assert.deepEqual(saved.gold.caches, [{ id: '16086.json', goldId: born }])
  assert.equal(saved.ownership.items.find((row: any) => row.id === 'merchant-gold').inventoryLocation, undefined)
  const spend = f.prepare(draft => f.gold.adjust('0', -5, draft, f.invocation))
  spend.commit()
  f.restore(saved)
  assert.deepEqual(f.save(), saved)
  assert.ok(f.manager.entities.get('merchant-gold') === npc, 'same-world unmanaged NPC pile identity')
  assert.ok(npc.gold === npcGold, 'same-world unmanaged Gold component identity')
  assert.ok(npc.base.flags === npcFlags, 'same-world unmanaged Flags identity')
  assert.deepEqual(Object.getOwnPropertyDescriptor(f.merchant.critter, 'goldId'), npcCache)
  assert.deepEqual(Object.getOwnPropertyDescriptor(npcGold, 'quantity'), npcQuantity)
  const fresh = await fixture(options),
    freshNpc = fresh.manager.entities.get('merchant-gold'),
    freshGold = freshNpc.gold,
    freshCache = Object.getOwnPropertyDescriptor(fresh.merchant.critter, 'goldId'),
    freshQuantity = Object.getOwnPropertyDescriptor(freshGold, 'quantity')
  fresh.restore(saved)
  assert.deepEqual(fresh.save(), saved)
  assert.ok(fresh.manager.entities.get('merchant-gold') === freshNpc, 'fresh unmanaged NPC pile identity')
  assert.ok(freshNpc.gold === freshGold, 'fresh unmanaged Gold component identity')
  assert.deepEqual(Object.getOwnPropertyDescriptor(fresh.merchant.critter, 'goldId'), freshCache)
  assert.deepEqual(Object.getOwnPropertyDescriptor(freshGold, 'quantity'), freshQuantity)
  f.restore(initial)
  assert.deepEqual(f.save(), initial)
  assert.equal(npc.gold.quantity, 4)
  assert.equal(f.merchant.critter.goldId, 'merchant-gold')
})

test('invalid explicit cache partitions reject before binding or making any initial pile mutable', async t => {
  for (const kind of ['unknown', 'duplicate', 'missing-cache', 'omitted-recipient', 'omitted-initial-holder'] as const)
    await t.test(kind, async () => {
      let input: any
      const cacheOwnerIds =
        kind === 'unknown' ? ['absent'] : kind === 'duplicate' ? ['16086.json', '16086.json'] : ['16086.json']
      await assert.rejects(
        fixture({
          sourceGrid: true,
          merchantType: 'Npc',
          missingPcCache: kind === 'missing-cache',
          cacheOwnerIds,
          recipients: kind === 'omitted-recipient' ? ['16086.json', 'merchant'] : ['16086.json'],
          approvedPileIds: kind === 'omitted-initial-holder' ? ['pc-gold', 'merchant-gold'] : ['pc-gold'],
          beforeGoldBind(value) {
            input = value
          },
        }),
        /cache owner partition|outside the cache partition/,
      )
      assert.ok(input)
      for (const record of input.goldOptions.ownership.items.values())
        assert.equal((record as any).mutableGold, undefined)
      if (kind === 'missing-cache')
        Object.defineProperty(input.actor.critter, 'goldId', {
          value: 'pc-gold',
          writable: true,
          configurable: true,
          enumerable: true,
        })
      const valid = new api.AuthorityGold({
        ...input.goldOptions,
        cacheOwnerIds: ['16086.json'],
        recipientIds: ['16086.json'],
        existingIds: ['pc-gold'],
      })
      assert.equal(
        valid.amount('0'),
        10,
        'a valid retry proves rejected options did not consume the ownership profile binding',
      )
      assert.equal(input.goldOptions.ownership.items.get('merchant-gold').mutableGold, undefined)
    })
})

test('omitting cacheOwnerIds retains the existing owned all-cache behavior', async () => {
  const f = await fixture({ merchantType: 'Npc' })
  assert.equal(f.gold.amount('0'), 10)
  assert.equal(f.gold.amount('merchant'), 4)
  assert.deepEqual(
    f.gold.checkpoint().caches.map((row: any) => row.id),
    ['16086.json', 'merchant'],
  )
  assert.deepEqual(
    f.gold.checkpoint().quantities.map((row: any) => row.id),
    ['merchant-gold', 'pc-gold'],
  )
})

test('original Gold checkpoints keep dense list ordinals independent of grid cells and equipped slots', async () => {
  const options = {
    sourceGrid: true,
    pcGold: null,
    merchantGold: null,
    ballastWeight: 0,
    ballastFootprint: [1, 1] as const,
    denseGridBoundary: true,
  }
  const f = await fixture(options),
    before = f.save()
  const grant = f.prepare(draft => f.gold.adjust('0', 5, draft, f.invocation))
  grant.commit()
  const pile = f.manager.entities.get('authority:gold:1'),
    saved = f.save()
  assert.equal(pile.item.invLocation, 118)
  assert.deepEqual(f.actor.critter.inventory.at(-1), { id: pile.sourcePath, slot: 120 })
  assert.equal(f.actor.critter.inventory.length, 121)
  f.restore(saved)
  assert.deepEqual(f.save(), saved)
  const fresh = await fixture(options)
  fresh.restore(saved)
  assert.deepEqual(fresh.save(), saved)
  assert.equal(fresh.manager.entities.get(pile.sourcePath).item.invLocation, 118)
  f.restore(before)
  assert.deepEqual(f.save(), before)
})

test('superseded Gold rollback preflights the whole group before changing currency, ownership or script state', async t => {
  for (const kind of ['inventory', 'registry', 'sector', 'detached-registry', 'quantity'] as const)
    await t.test(kind, async () => {
      const f = await fixture({ sourceGrid: true, pcGold: null }),
        oldRegistry = f.manager.entities
      let earlierState = 0
      f.definitions.set('owned:gold-shared', {
        id: 'owned:gold-shared',
        name: 'owned:gold-shared',
        realm: 'server',
        entryPoints: {
          0: (ctx: any) => {
            ctx.shared.variable(9).value = 41
            return api.flow.runDefault()
          },
        },
      })
      const tx = f.prepare(draft => {
        draft.invoke({ ...f.invocation, scriptId: 'owned:gold-shared' })
        draft.random(1, 1000)
        draft.enlist({
          apply() {
            earlierState = 1
          },
          rollback() {
            earlierState = 0
          },
        })
        f.gold.adjust('0', 5, draft, f.invocation)
      })
      tx.commit()
      const pile = f.manager.entities.get('authority:gold:1'),
        sector = f.map.getSectorFromLocation(pile.base.location)
      if (kind === 'inventory') f.actor.critter.inventory = f.actor.critter.inventory.map((row: any) => ({ ...row }))
      if (kind === 'registry') f.manager.entities = new Map(f.manager.entities)
      if (kind === 'sector') sector.entities = new Map(sector.entities)
      if (kind === 'detached-registry') oldRegistry.delete(f.actor.id)
      if (kind === 'quantity') pile.gold.quantity = 6
      f.gold.validateCurrent()
      const committed = f.save(),
        script = f.engine.snapshot(),
        inventory = f.actor.critter.inventory,
        registry = f.manager.entities,
        sectorEntries = sector.entities,
        items = f.ownership.items,
        goldComponent = pile.gold,
        descriptor = Object.getOwnPropertyDescriptor(pile.gold, 'quantity')
      assert.throws(() => tx.rollback(), /superseded|changed/)
      assert.deepEqual(f.save(), committed)
      assert.deepEqual(f.engine.snapshot(), script)
      assert.equal(earlierState, 1)
      assert.ok(f.actor.critter.inventory === inventory, 'superseded rollback preserves inventory reference')
      assert.ok(f.manager.entities === registry, 'superseded rollback preserves registry reference')
      assert.ok(sector.entities === sectorEntries, 'superseded rollback preserves sector reference')
      assert.ok(f.ownership.items === items, 'superseded rollback preserves ownership records')
      assert.ok(pile.gold === goldComponent, 'superseded rollback preserves Gold component')
      assert.deepEqual(Object.getOwnPropertyDescriptor(pile.gold, 'quantity'), descriptor)
      assert.equal(f.actor.critter.goldId, pile.sourcePath)
      assert.equal(f.gold.checkpoint().allocator, 2)
    })
})

test('published Gold registration rejects rollback without rewinding any committed participant', async () => {
  const f = await fixture({ pcGold: null }),
    tx = f.prepare(draft => f.gold.adjust('0', 5, draft, f.invocation))
  tx.commit()
  tx.flushEffects()
  const saved = f.save(),
    script = f.engine.snapshot(),
    registry = f.manager.entities,
    inventory = f.actor.critter.inventory
  assert.throws(() => tx.rollback(), /Published/)
  assert.deepEqual(f.save(), saved)
  assert.deepEqual(f.engine.snapshot(), script)
  assert.ok(f.manager.entities === registry, 'published rollback preserves registry')
  assert.ok(f.actor.critter.inventory === inventory, 'published rollback preserves inventory')
  assert.equal(f.gold.amount('0'), 5)
})

test('real proxy-backed Gold uses explicit cached handles, zero weight and private quantity rows without a scalar wallet', async () => {
  const f = await fixture()
  assert.equal(f.gold.amount('0'), 10)
  assert.equal(f.gold.amount('merchant'), 4)
  assert.equal(f.gold.amount('pc-gold'), 10)
  assert.equal(f.ownership.actorInventory().carrying.weight, 0)
  assert.equal(f.ownership.actorInventory().carrying.capacity, 1)
  const saved = f.save()
  assert.deepEqual(Object.keys(saved.gold).sort(), ['allocator', 'births', 'caches', 'quantities', 'version'])
  assert.deepEqual(f.ownership.publicObjects(), [])
  assert.equal(f.manager.entities.get('pc-gold').gold.quantity, 10)
})

test('partial transfer stages captured quantities, leaves prototypes untouched and rolls back exact refs', async () => {
  const f = await fixture(),
    before = f.save(),
    entries = f.actor.critter.inventory,
    payer = f.manager.entities.get('pc-gold'),
    component = payer.gold,
    descriptor = Object.getOwnPropertyDescriptor(component, 'quantity'),
    prototypeQuantity = f.manager.prototypes.get('9076').gold.quantity,
    revision = f.ownership.lifecycleRevision
  const tx = f.prepare(draft => {
    f.gold.transfer('0', 'merchant', 3, draft, f.invocation)
    assert.equal(f.gold.amount('0', draft), 7)
    assert.equal(f.gold.amount('merchant', draft), 7)
  })
  assert.equal(component.quantity, 10)
  assert.equal(f.ownership.lifecycleRevision, revision)
  tx.commit()
  assert.equal(component.quantity, 7)
  assert.equal(f.gold.amount('merchant'), 7)
  assert.equal(f.ownership.lifecycleRevision, revision + 1)
  assert.equal(f.manager.prototypes.get('9076').gold.quantity, prototypeQuantity)
  assert.ok(payer.gold === component, 'partial transfer preserves Gold component')
  tx.rollback()
  assert.ok(f.actor.critter.inventory === entries, 'partial transfer rollback restores inventory')
  assert.deepEqual(Object.getOwnPropertyDescriptor(component, 'quantity'), descriptor)
  assert.deepEqual(f.save(), before)
})

test('full transfer retains spent real Gold identity, clears cache before Remove28 and creates a fresh owned instance', async () => {
  const f = await fixture({ merchantGold: null }),
    old = f.manager.entities.get('pc-gold'),
    registry = f.manager.entities,
    pool = f.poolUsed(),
    sector = f.map.getSectorFromLocation(old.base.location),
    initialSector = sector.entities
  const tx = f.prepare(draft => f.gold.transfer('0', 'merchant', 10, draft, f.invocation))
  assert.ok(f.manager.entities === registry, 'prepare preserves live registry')
  assert.deepEqual(f.notifications, [])
  assert.equal(f.gold.amount('merchant'), 0)
  tx.commit()
  const born = f.manager.entities.get('authority:gold:1')
  assert.ok(born)
  assert.ok(born.manager === f.manager, 'birth belongs to the real Manager')
  assert.ok(born.gold.entity === born, 'Gold component belongs to its birth')
  assert.equal(born.gold.quantity, 10)
  assert.ok(f.manager.entities.get('pc-gold') === old, 'full transfer retains the source handle')
  assert.equal(old.gold.quantity, 10)
  assert.equal(old.base.flags.has('Destroyed'), true)
  assert.equal(f.actor.critter.goldId, null)
  assert.equal(f.gold.amount('pc-gold'), 10, 'native direct Gold query retains quantity even after destruction')
  assert.equal(f.merchant.critter.goldId, born.sourcePath)
  assert.equal(born.item.parent, 'merchant')
  assert.equal(f.gold.amount('merchant'), 10)
  assert.equal(f.hooks.find(row => row.point === 28).amount, 0)
  assert.equal(f.ownership.itemView(born.sourcePath).destroyed, false)
  assert.deepEqual(f.notifications, [])
  assert.deepEqual(f.ownership.publicObjects(), [])
  tx.rollback()
  assert.ok(f.manager.entities === registry, 'full transfer rollback restores registry')
  assert.ok(sector.entities === initialSector, 'full transfer rollback restores sector')
  assert.deepEqual(f.poolUsed(), pool)
  assert.equal(f.gold.amount('0'), 10)
  assert.equal(f.gold.amount('merchant'), 0)
})

test('explicit original grants and debits use real piles, fail insufficient removal silently, and keep zero a no-op', async () => {
  const f = await fixture({ pcGold: null }),
    beforePool = f.poolUsed(),
    zero = f.prepare(draft => f.gold.adjust('0', 0, draft, f.invocation))
  zero.commit()
  assert.deepEqual(f.poolUsed(), beforePool)
  const grant = f.prepare(draft => f.gold.adjust('0', 6, draft, f.invocation))
  grant.commit()
  grant.flushEffects()
  assert.equal(f.gold.amount('0'), 6)
  assert.equal(f.actor.critter.goldId, 'authority:gold:1')
  assert.ok(f.notifications.length > 0)
  const id = f.actor.critter.goldId,
    insufficient = f.prepare(draft => f.gold.adjust('0', -7, draft, f.invocation))
  insufficient.commit()
  assert.equal(f.gold.amount('0'), 6)
  const partial = f.prepare(draft => f.gold.adjust('0', -2, draft, f.invocation))
  partial.commit()
  assert.equal(f.gold.amount('0'), 4)
  const full = f.prepare(draft => f.gold.adjust('0', -4, draft, f.invocation))
  full.commit()
  assert.equal(f.gold.amount('0'), 0)
  assert.equal(f.ownership.isDestroyed(id), true)
  assert.equal(f.manager.entities.get(id).gold.quantity, 4)
})

test('full-debit Destroy2 veto rejects conserving transfer but explicit debit retains native veto result', async () => {
  const f = await fixture(),
    before = f.save()
  f.setHook(point => point !== 2)
  assert.throws(() => f.prepare(draft => f.gold.transfer('0', 'merchant', 10, draft, f.invocation)), /debit was vetoed/)
  assert.deepEqual(f.save(), before)
  const debit = f.prepare(draft => f.gold.adjust('0', -10, draft, f.invocation))
  debit.commit()
  assert.equal(f.gold.amount('0'), 10)
})

test('late apply fault and caught overflow discard staged births with no pool, registry or inventory leakage', async () => {
  const f = await fixture({ merchantGold: null }),
    before = f.save(),
    registry = f.manager.entities,
    pools = f.poolUsed(),
    refs = f.actor.critter.inventory
  const tx = f.prepare(draft => f.gold.transfer('0', 'merchant', 10, draft, f.invocation), true)
  assert.throws(() => tx.commit(), /late Gold integration failure/)
  assert.ok(f.manager.entities === registry, 'failed transfer preserves registry')
  assert.ok(f.actor.critter.inventory === refs, 'failed transfer preserves inventory')
  assert.deepEqual(f.poolUsed(), pools)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.notifications, [])
  const g = await fixture({ merchantGold: 0x7fffffff }),
    saved = g.save()
  assert.throws(
    () =>
      g.prepare(draft => {
        try {
          g.gold.transfer('0', 'merchant', 1, draft, g.invocation)
        } catch {}
      }),
    /overflow/,
  )
  assert.deepEqual(g.save(), saved)
})

test('a preparation fault after real Gold allocation releases staged reservations and all pooled components', async () => {
  const f = await fixture({ pcGold: null }),
    baseline = f.poolUsed()
  assert.throws(
    () =>
      f.prepare(draft => {
        f.gold.adjust('0', 5, draft, f.invocation)
        throw new Error('later source hook fault')
      }),
    /later source hook fault/,
  )
  assert.deepEqual(f.poolUsed(), baseline)
  assert.equal(f.manager.entities.has('authority:gold:1'), false)
  const retry = f.prepare(draft => f.gold.adjust('0', 5, draft, f.invocation))
  retry.commit()
  assert.equal(f.gold.amount('0'), 5)
})

test('live and destroyed birth checkpoint restores on a fresh host with complete sole ownership and cached handle state', async () => {
  const f = await fixture({ merchantGold: null }),
    tx = f.prepare(draft => f.gold.transfer('0', 'merchant', 10, draft, f.invocation))
  tx.commit()
  tx.flushEffects()
  const live = f.save(),
    fresh = await fixture({ merchantGold: null })
  fresh.restore(live)
  assert.deepEqual(fresh.save(), live)
  assert.equal(fresh.gold.amount('merchant'), 10)
  assert.equal(fresh.ownership.isDestroyed('pc-gold'), true)
  const spend = f.prepare(draft => f.gold.adjust('merchant', -10, draft, f.invocation))
  spend.commit()
  const destroyed = f.save(),
    other = await fixture({ merchantGold: null })
  other.restore(destroyed)
  assert.deepEqual(other.save(), destroyed)
  assert.equal(other.gold.amount('merchant'), 0)
  assert.equal(other.manager.entities.get('authority:gold:1').gold.quantity, 10)
})

test('older loads retain inactive born identity off tiles/sectors and later saved loads reuse that same instance', async () => {
  const f = await fixture({ pcGold: null }),
    old = f.save(),
    grant = f.prepare(draft => f.gold.adjust('0', 5, draft, f.invocation))
  grant.commit()
  grant.flushEffects()
  const saved = f.save(),
    born = f.manager.entities.get('authority:gold:1'),
    component = born.gold
  const spend = f.prepare(draft => f.gold.adjust('0', -5, draft, f.invocation))
  spend.commit()
  assert.equal(born.item.invLocation, -1)
  f.restore(old)
  assert.ok(f.manager.entities.get(born.id) === born, 'rewind retains allocated Gold identity')
  assert.equal(born.authorityGoldActive, false)
  assert.equal(f.ownership.items.has(born.id), false)
  assert.equal(f.gold.isActive(born.id), false)
  assert.equal(f.gold.isActive('unrelated'), undefined)
  assert.ok(
    f.map.getTile(born.base.location.x, born.base.location.y).Gold?.[born.id] === undefined,
    'inactive Gold is absent from tile',
  )
  assert.equal(f.map.getSectorFromLocation(born.base.location).entities.has(born.id), false)
  assert.equal(f.gold.amount('0'), 0)
  f.restore(saved)
  assert.ok(f.manager.entities.get(born.id) === born, 'reactivation retains allocated Gold identity')
  assert.ok(born.gold === component, 'reactivation retains Gold component')
  assert.equal(f.gold.amount('0'), 5)
  f.restore(old)
  const replay = f.prepare(draft => f.gold.adjust('0', 3, draft, f.invocation))
  replay.commit()
  assert.equal(f.actor.critter.goldId, born.id)
  assert.ok(f.manager.entities.get(born.id) === born, 'replay retains allocated Gold identity')
})

test('a changed branch uses a new stable identity instead of replacing a retained birth declaration', async () => {
  const f = await fixture({ pcGold: null }),
    old = f.save(),
    grant = f.prepare(draft => f.gold.adjust('0', 5, draft, f.invocation))
  grant.commit()
  grant.flushEffects()
  const first = f.manager.entities.get('authority:gold:1')
  f.restore(old)
  const origin = f.actor.base.location,
    sourceTile = f.map.getTile(origin.x, origin.y),
    sector = f.map.getSectorFromLocation(origin)
  delete sourceTile.Pc[f.actor.id]
  f.actor.base.location = new api.Location([6, 5])
  ;(f.map.getTile(6, 5).Pc ||= {})[f.actor.id] = f.actor
  assert.ok(sector.entities.get(f.actor.id) === f.actor, 'branching preserves the PC sector registration')
  const branch = f.prepare(draft => f.gold.adjust('0', 3, draft, f.invocation))
  branch.commit()
  assert.equal(f.actor.critter.goldId, 'authority:gold:2')
  assert.ok(f.manager.entities.get(first.id) === first, 'new branch retains the earlier Gold handle')
  assert.equal(first.authorityGoldActive, false)
  assert.equal(f.gold.checkpoint().allocator, 3)
  assert.deepEqual(f.gold.checkpoint().births[0].location, [6, 5])
})

test('notification mutations preserve captured debit and deferred recipient quantities, and SkipDefault is ignored', async () => {
  const f = await fixture()
  f.setHook((point, id, draft) => {
    if (point === 21 && id === 'pc-gold') {
      f.gold.adjust('0', 30, draft, f.invocation)
      f.gold.adjust('merchant', 40, draft, f.invocation)
      return false
    }
    return true
  })
  const tx = f.prepare(draft => f.gold.transfer('0', 'merchant', 3, draft, f.invocation))
  tx.commit()
  assert.equal(f.gold.amount('0'), 7)
  assert.equal(f.gold.amount('merchant'), 47)
})

test('Get veto and a later nested callback fault release real created Gold without any publication', async () => {
  for (const mode of ['veto', 'fault']) {
    const f = await fixture({ pcGold: null }),
      original = f.save(),
      pools = f.poolUsed()
    f.setHook(point => {
      if (point === 4) {
        if (mode === 'fault') throw new Error('Get callback failed')
        return false
      }
      return true
    })
    assert.throws(
      () =>
        f.prepare(draft => {
          try {
            f.gold.adjust('0', 5, draft, f.invocation)
          } catch {}
        }),
      /vetoed|Get callback failed/,
    )
    assert.deepEqual(f.poolUsed(), pools)
    assert.deepEqual(f.save(), original)
    assert.deepEqual(f.notifications, [])
  }
})

test('malformed complete currency checkpoints and stale component identities fail before authoritative writes', async () => {
  const f = await fixture(),
    original = f.save(),
    cases: ((save: any) => void)[] = [
      save => {
        save.gold.quantities.pop()
      },
      save => {
        save.gold.quantities.push(save.gold.quantities[0])
      },
      save => {
        save.gold.caches[0].goldId = 'merchant-gold'
      },
      save => {
        save.gold.caches.pop()
      },
      save => {
        save.gold.quantities[0].quantity = -1
      },
      save => {
        save.gold.allocator = 0
      },
      save => {
        save.gold.quantities[0].quantity = 0
      },
      save => {
        save.gold.births.push({
          id: 'authority:gold:1',
          sequence: 1,
          prototypeId: 9076,
          mapId: 'owned-gold',
          location: [5, 5],
        })
      },
    ]
  for (const corrupt of cases) {
    const saved = structuredClone(original)
    corrupt(saved)
    assert.throws(() => f.gold.prepareRestore(saved.gold, saved.ownership, new api.AuthoritySectorPlacement()))
    assert.deepEqual(f.save(), original)
  }
  const tx = f.prepare(draft => f.gold.transfer('0', 'merchant', 2, draft, f.invocation)),
    payer = f.manager.entities.get('pc-gold'),
    component = payer.gold
  payer.gold = { quantity: 10 }
  assert.throws(() => tx.commit(), /identity|metadata|content|Gold/)
  payer.gold = component
  assert.deepEqual(f.save(), original)
})

test('late checkpoint failure restores live birth/cache/quantity and exact ownership/tile/sector refs', async () => {
  const f = await fixture({ pcGold: null }),
    original = f.save(),
    source = await fixture({ pcGold: null }),
    grant = source.prepare(draft => source.gold.adjust('0', 9, draft, source.invocation))
  grant.commit()
  const saved = source.save()
  const entries = f.actor.critter.inventory,
    registry = f.manager.entities,
    pools = f.poolUsed(),
    sector = f.map.getSectorFromLocation(f.actor.base.location),
    sectorEntries = sector.entities
  assert.throws(() => f.restore(saved, true), /late checkpoint failure/)
  assert.ok(f.manager.entities === registry, 'late restore failure preserves registry')
  assert.ok(f.actor.critter.inventory === entries, 'late restore failure preserves inventory')
  assert.ok(sector.entities === sectorEntries, 'late restore failure preserves sector')
  assert.deepEqual(f.poolUsed(), pools)
  assert.deepEqual(f.save(), original)
})

test('an explicit null cache never heals by scanning an owned pile, and absent cache remains unsupported', async () => {
  const f = await fixture()
  f.actor.critter.goldId = null
  assert.equal(f.gold.amount('0'), 0)
  assert.throws(() => f.prepare(draft => f.gold.transfer('0', 'merchant', 1, draft, f.invocation)), /insufficient/)
  const g = await fixture({ missingPcCache: true })
  assert.throws(() => g.gold.amount('0'), /unknown/)
})

test('owned insertion admission is explicit and zero-weight Gold still rejects an already-overweight actor', async () => {
  const f = await fixture({ pcGold: null, recipients: ['merchant'] }),
    saved = f.save(),
    pool = f.poolUsed()
  assert.throws(
    () => f.prepare(draft => f.gold.adjust('0', 4, draft, f.invocation)),
    /declared owned insertion profile/,
  )
  assert.deepEqual(f.save(), saved)
  assert.deepEqual(f.poolUsed(), pool)
  const g = await fixture({ pcGold: null, ballastWeight: 2 }),
    before = g.gold.checkpoint(),
    entries = g.actor.critter.inventory,
    pools = g.poolUsed()
  assert.equal(g.ownership.actorInventory().carrying.weight, 2)
  assert.throws(() => g.prepare(draft => g.gold.adjust('0', 4, draft, g.invocation)), /insertion was vetoed/)
  assert.deepEqual(g.gold.checkpoint(), before)
  assert.ok(g.actor.critter.inventory === entries, 'rejected insertion preserves inventory')
  assert.deepEqual(g.poolUsed(), pools)
})

test('a real born pile may be consumed in the same draft without losing holder provenance or bypassing lifecycle', async () => {
  const f = await fixture({ pcGold: null }),
    tx = f.prepare(draft => {
      f.gold.adjust('0', 4, draft, f.invocation)
      f.gold.adjust('0', -4, draft, f.invocation)
      assert.deepEqual(f.ownership.pendingDestructionHolders(draft), ['0'])
    })
  tx.commit()
  assert.equal(f.gold.amount('0'), 0)
  assert.equal(f.ownership.isDestroyed('authority:gold:1'), true)
  assert.equal(f.manager.entities.get('authority:gold:1').gold.quantity, 4)
})

test('owned policy permits existing NPC balance reads but rejects NPC births and their undeclared saved ownership', async () => {
  const f = await fixture({ merchantType: 'Npc', merchantGold: null }),
    saved = f.save()
  assert.equal(f.gold.amount('merchant'), 0)
  assert.throws(
    () => f.prepare(draft => f.gold.adjust('merchant', 4, draft, f.invocation)),
    /declared owned insertion profile/,
  )
  assert.deepEqual(f.save(), saved)
  await assert.rejects(
    () => fixture({ merchantType: 'Npc', recipients: ['16086.json', 'merchant'] }),
    /template\/profile/,
  )
  const source = await fixture({ pcGold: null }),
    grant = source.prepare(draft => source.gold.adjust('0', 4, draft, source.invocation))
  grant.commit()
  const forged = source.save(),
    id = forged.gold.births[0].id
  forged.ownership.owners.find((row: any) => row.id === '16086.json').items = []
  forged.ownership.owners.find((row: any) => row.id === '16086.json').inventoryIndex = 0
  forged.ownership.owners.find((row: any) => row.id === 'merchant').items.push({ id, slot: 0 })
  forged.ownership.owners.find((row: any) => row.id === 'merchant').inventoryIndex++
  forged.ownership.items.find((row: any) => row.id === id).parent = 'merchant'
  forged.gold.caches.find((row: any) => row.id === '16086.json').goldId = null
  const recipient = await fixture({ pcGold: null, merchantGold: 4, merchantType: 'Npc' }),
    before = recipient.poolUsed()
  assert.throws(
    () => recipient.gold.prepareRestore(forged.gold, forged.ownership, new api.AuthoritySectorPlacement()),
    /reachable declared insertion slot/,
  )
  assert.deepEqual(recipient.poolUsed(), before)
})

test('born saved slots are bounded by owned policy and fixed initial Gold cannot change its original list slot', async () => {
  const f = await fixture({ pcGold: null }),
    grant = f.prepare(draft => f.gold.adjust('0', 4, draft, f.invocation))
  grant.commit()
  const saved = f.save()
  const forged = structuredClone(saved),
    id = forged.gold.births[0].id
  forged.ownership.owners.find((row: any) => row.id === '16086.json').items.find((row: any) => row.id === id).slot = 120
  assert.throws(
    () => f.gold.prepareRestore(forged.gold, forged.ownership, new api.AuthoritySectorPlacement()),
    /reachable declared insertion slot/,
  )
  const fixed = await fixture(),
    initial = fixed.save()
  initial.ownership.owners.find((row: any) => row.id === '16086.json').items[0].slot++
  assert.throws(
    () => fixed.gold.prepareRestore(initial.gold, initial.ownership, new api.AuthoritySectorPlacement()),
    /Initial Gold ownership changed/,
  )
})

test('pending registration introspection distinguishes quantity edits and retained replay from a real new allocation', async () => {
  const f = await fixture({ pcGold: null }),
    old = f.save(),
    grant = f.prepare(draft => {
      assert.equal(f.gold.hasPendingRegistrations(draft), false)
      f.gold.adjust('0', 4, draft, f.invocation)
      assert.equal(f.gold.hasPendingRegistrations(draft), true)
    })
  grant.commit()
  grant.flushEffects()
  f.restore(old)
  const replay = f.prepare(draft => {
    f.gold.adjust('0', 3, draft, f.invocation)
    assert.equal(f.gold.hasPendingRegistrations(draft), false)
  })
  replay.commit()
  const partial = f.prepare(draft => {
    f.gold.adjust('0', -1, draft, f.invocation)
    assert.equal(f.gold.hasPendingRegistrations(draft), false)
  })
  partial.commit()
})

test('original Gold births add native Dynamic while fixed and owned-profile piles keep their captured flags', async () => {
  const f = await fixture({ sourceGrid: true, pcGold: null }),
    fixed = f.manager.entities.get('merchant-gold')
  const fixedFlags = [...fixed.base.flags],
    registry = f.manager.entities,
    dynamic = f.manager.dynamicEntities
  let pending: any, member: any
  const grant = f.prepare(draft => {
    f.gold.adjust('0', 7, draft, f.invocation)
    pending = f.ownership.itemView('authority:gold:1', draft).entity
    member = f.gold.sourceMember(pending)
    assert.equal(pending.base.flags.has('Dynamic'), true)
    assert.equal(member.active, true)
    assert.equal(member.declaration.id, pending.id)
    member.assertCurrent()
    assert.equal(f.manager.entities.has(pending.id), false)
    assert.equal(f.manager.dynamicEntities.has(pending.id), false)
  })
  assert.ok(f.manager.entities === registry, 'prepare preserves the exact live registry')
  assert.ok(f.manager.dynamicEntities === dynamic, 'prepare preserves the exact live dynamic registry')
  grant.commit()
  grant.flushEffects()
  assert.ok(
    f.manager.entities.get(pending.id) === pending,
    'normal creation registers the exact native Dynamic allocation',
  )
  assert.equal(
    f.manager.dynamicEntities.has(pending.id),
    false,
    'native Dynamic does not enable legacy item simulation',
  )
  assert.deepEqual([...pending.base.flags], ['Flat', 'NoBlock', 'Dynamic', 'Inventory'])
  assert.deepEqual([...fixed.base.flags], fixedFlags)
  assert.ok(f.gold.sourceMember(fixed) === null, 'fixed Gold has no birth witness')
  assert.ok(f.gold.retainedBirthObjects()[0] === pending, 'native birth enumeration keeps the original allocation')
  member.assertCurrent()

  const owned = await fixture({ pcGold: null }),
    ownedGrant = owned.prepare(draft => owned.gold.adjust('0', 3, draft, owned.invocation))
  ownedGrant.commit()
  const ownedPile = owned.manager.entities.get('authority:gold:1')
  assert.equal(ownedPile.base.flags.has('Dynamic'), false)
  assert.ok(owned.gold.sourceMember(ownedPile) === null, 'owned-profile Gold has no original birth witness')
  assert.equal(owned.gold.retainedBirthObjects().length, 0, 'owned-profile Gold has no original retained presentations')
  assert.equal(owned.save().gold.version, 2)
  assert.equal(owned.save().gold.births[0].terrainIdentity, null)
})

test('native Gold derives wet/dry Wading and preserves DisallowWading without changing source or fixed flags', async () => {
  // Authored source bytes exercise native metadata bit2. These cases do not
  // claim any actual installed map tile is wet or admit later terrain moves.
  for (const [terrainMetadata, extraFlags, expectedWading] of [
    [2, [], true],
    [0, ['Wading'], false],
    [2, ['DisallowWading'], false],
    [0, ['DisallowWading', 'Wading'], true],
    [2, ['DisallowWading', 'Wading'], true],
  ] as const) {
    const goldSourceFlags = ['Flat', 'NoBlock', ...extraFlags],
      f = await fixture({ sourceGrid: true, pcGold: null, terrainMetadata, goldSourceFlags }),
      prototype = f.manager.prototypes.get('9076'),
      fixed = f.manager.entities.get('merchant-gold'),
      prototypeFlags = [...prototype.base.flags],
      fixedFlags = [...fixed.base.flags]
    let pending: any
    const tx = f.prepare(draft => {
      f.gold.adjust('0', 7, draft, f.invocation)
      pending = f.ownership.itemView('authority:gold:1', draft).entity
      assert.equal(pending.base.flags.has('Dynamic'), true)
      assert.equal(pending.base.flags.has('Wading'), expectedWading)
      assert.equal(
        pending.base.flags.has('DisallowWading'),
        extraFlags.some(flag => flag === 'DisallowWading'),
      )
      const member = f.gold.sourceMember(pending)
      assert.equal(member.declaration.terrainIdentity, f.terrain.terrainAt('owned-gold', [5, 5]).identity)
      assert.equal(member.terrain.identity, member.declaration.terrainIdentity)
      assert.equal(member.terrain.wading, terrainMetadata === 2)
      member.assertCurrent()
      assert.equal(f.manager.entities.has(pending.id), false)
    })
    tx.commit()
    assert.equal(f.manager.entities.get(pending.id) === pending, true, 'registry contains the exact native allocation')
    assert.equal(f.manager.dynamicEntities.has(pending.id), false, 'Base.Dynamic does not grant legacy item simulation')
    assert.equal(pending.base.flags.has('Wading'), expectedWading)
    assert.equal(f.gold.reviewGold(pending), true)
    assert.deepEqual([...prototype.base.flags], prototypeFlags)
    assert.deepEqual([...fixed.base.flags], fixedFlags)
    assert.deepEqual(goldSourceFlags, ['Flat', 'NoBlock', ...extraFlags])
    assert.equal(f.save().gold.version, 2)
  }
})

test('native Gold terrain is captured at the actual recipient birth point rather than donor or prototype pose', async () => {
  const seen: { mapId: string; point: number[] }[] = []
  const f = await fixture({
    sourceGrid: true,
    merchantGold: null,
    terrainAt(mapId, point, terrain) {
      seen.push({ mapId, point: [...point] })
      return terrain.terrainAt(mapId, point)
    },
  })
  f.terrain.setMetadata('owned-gold', [8, 8], 2)
  f.prepare(draft => f.gold.transfer('0', 'merchant', 3, draft, f.invocation)).commit()
  const pile = f.manager.entities.get('authority:gold:1'),
    declaration = f.gold.sourceMember(pile).declaration
  assert.equal(pile.base.flags.has('Wading'), true)
  assert.deepEqual(declaration.location, [8, 8])
  assert.equal(declaration.mapId, 'owned-gold')
  assert.equal(declaration.terrainIdentity, f.terrain.terrainAt('owned-gold', [8, 8]).identity)
  assert.equal(seen.length > 0, true)
  assert.equal(
    seen.every(row => row.mapId === 'owned-gold' && row.point[0] === 8 && row.point[1] === 8),
    true,
  )
  f.terrain.setMetadata('owned-gold', [5, 5], 2)
  f.gold.validateCurrent()
  f.gold.sourceMember(pile).assertCurrent()
  assert.equal(f.gold.amount('0'), 7)
  assert.equal(f.gold.amount('merchant'), 3)
})

test('wet Gold terrain identity and native flags survive fresh restore, retained rewind and exact replay', async () => {
  const options = { sourceGrid: true, pcGold: null, merchantGold: null, terrainMetadata: 2 as const },
    f = await fixture(options),
    before = f.save()
  f.prepare(draft => f.gold.adjust('0', 6, draft, f.invocation)).commit()
  const saved = f.save(),
    pile = f.manager.entities.get('authority:gold:1'),
    declaration = saved.gold.births[0],
    member = f.gold.sourceMember(pile),
    pools = f.poolUsed()
  assert.equal(saved.gold.version, 2)
  assert.equal(declaration.terrainIdentity, f.terrain.terrainAt('owned-gold', [5, 5]).identity)
  assert.equal(pile.base.flags.has('Wading'), true)
  assert.equal(pile.base.flags.has('Dynamic'), true)
  f.restore(before)
  assert.equal(f.manager.entities.get(pile.id) === pile, true, 'rewind retains exact wet allocation')
  assert.equal(f.gold.sourceMember(pile).active, false)
  assert.throws(() => member.assertCurrent(), /superseded/)
  assert.equal(pile.base.flags.has('Wading'), true)
  f.prepare(draft => f.gold.adjust('0', 6, draft, f.invocation)).commit()
  assert.equal(f.manager.entities.get(pile.id) === pile, true, 'exact replay reuses the wet allocation')
  assert.equal(f.gold.sourceMember(pile).declaration.terrainIdentity, declaration.terrainIdentity)
  assert.deepEqual(f.poolUsed(), pools)
  assert.deepEqual(f.save(), saved)
  const fresh = await fixture(options)
  fresh.restore(saved)
  const restored = fresh.manager.entities.get(pile.id)
  assert.equal(restored !== pile, true, 'fresh world allocates independently')
  assert.equal(restored.base.flags.has('Wading'), true)
  assert.equal(restored.base.flags.has('Dynamic'), true)
  assert.equal(fresh.gold.sourceMember(restored).declaration.terrainIdentity, declaration.terrainIdentity)
  assert.deepEqual(fresh.save(), saved)
  const dry = await fixture({ ...options, terrainMetadata: 0 }),
    dryBefore = dry.save(),
    dryPools = dry.poolUsed()
  assert.throws(() => dry.restore(saved), /terrain.*identity/)
  assert.deepEqual(dry.save(), dryBefore)
  assert.deepEqual(dry.poolUsed(), dryPools)
  assert.equal(dry.manager.entities.has(pile.id), false)
})

test('missing, mismatched, unbranded and rejected async Gold terrain roll back debit, allocation and cache state', async () => {
  const callbacks: ((mapId: string, point: [number, number], terrain: OwnedTerrain) => unknown)[] = [
    () => undefined,
    (mapId, point, terrain) => structuredClone(terrain.terrainAt(mapId, point)),
    (_mapId, point, terrain) => terrain.terrainAt('Other', point),
    (mapId, point, terrain) => terrain.terrainAt(mapId, [point[0] + 1, point[1]]),
    () => Promise.reject(new Error('authored async Gold terrain rejection')),
    // The first read is valid; captureBirth's second read fails only AFTER
    // stageEntity has allocated pooled components, which must all be revoked.
    (() => {
      let reads = 0
      return (mapId: string, point: [number, number], terrain: OwnedTerrain) =>
        ++reads === 1 ? terrain.terrainAt(mapId, point) : terrain.terrainAt(mapId, [point[0], point[1] + 1])
    })(),
  ]
  for (const terrainAt of callbacks) {
    const f = await fixture({ sourceGrid: true, merchantGold: null, terrainAt }),
      before = f.save(),
      pools = f.poolUsed(),
      registry = f.manager.entities,
      entries = f.actor.critter.inventory,
      script = f.engine.snapshot()
    assert.throws(
      () =>
        f.prepare(draft => {
          try {
            f.gold.transfer('0', 'merchant', 3, draft, f.invocation)
          } catch {}
        }),
      /uncaptured|terrain.*identity|synchronously/,
    )
    assert.deepEqual(f.save(), before)
    assert.deepEqual(f.poolUsed(), pools)
    assert.deepEqual(f.engine.snapshot(), script)
    assert.equal(f.manager.entities === registry, true, 'rejection preserves registry reference')
    assert.equal(f.actor.critter.inventory === entries, true, 'rejection preserves source inventory reference')
    assert.equal(f.manager.entities.has('authority:gold:1'), false)
    assert.equal(f.notifications.length, 0)
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('late Gold terrain drift rejects preflight and retained source attestation without applying earlier debit', async () => {
  let manager: any,
    drifted = false
  const driftRegistryObservations: boolean[] = []
  const f = await fixture({
      sourceGrid: true,
      merchantGold: null,
      terrainAt(mapId, point, terrain) {
        if (drifted) driftRegistryObservations.push(manager.entities.has('authority:gold:1'))
        return terrain.terrainAt(mapId, point)
      },
    }),
    before = f.save(),
    pools = f.poolUsed(),
    registry = f.manager.entities,
    sourceEntries = f.actor.critter.inventory,
    targetEntries = f.merchant.critter.inventory
  manager = f.manager
  let rejected: any, rejectedMember: any
  const tx = f.prepare(draft => {
    f.gold.transfer('0', 'merchant', 3, draft, f.invocation)
    rejected = f.ownership.itemView('authority:gold:1', draft).entity
    rejectedMember = f.gold.sourceMember(rejected)
    assert.equal(f.gold.amount('0', draft), 7)
  })
  drifted = true
  f.terrain.setMetadata('owned-gold', [8, 8], 2)
  assert.throws(() => tx.commit(), /terrain.*identity/)
  assert.equal(driftRegistryObservations.length > 0, true, 'commit preflight rechecks the terrain witness')
  assert.equal(driftRegistryObservations.some(Boolean), false, 'terrain rejection precedes staged registration apply')
  drifted = false
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.poolUsed(), pools)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.actor.critter.inventory === sourceEntries, true)
  assert.equal(f.merchant.critter.inventory === targetEntries, true)
  assert.equal(f.gold.sourceMember(rejected) === null, true, 'discard revokes the rejected source member')
  assert.equal(f.notifications.length, 0)
  f.terrain.setMetadata('owned-gold', [8, 8], 0)
  assert.throws(() => rejectedMember.assertCurrent(), /superseded/)
  f.prepare(draft => f.gold.transfer('0', 'merchant', 3, draft, f.invocation)).commit()
  const pile = f.manager.entities.get('authority:gold:1'),
    member = f.gold.sourceMember(pile)
  assert.equal(pile.base.flags.has('Wading'), false)
  member.assertCurrent()
  f.terrain.setMetadata('owned-gold', [8, 8], 2)
  assert.throws(() => f.gold.validateCurrent(), /terrain.*identity/)
  assert.throws(() => member.assertCurrent(), /terrain.*identity/)
  assert.throws(() => f.gold.retainedBirthObjects(), /terrain.*identity/)
  f.terrain.setMetadata('owned-gold', [8, 8], 0)
  f.gold.validateCurrent()
  member.assertCurrent()
})

test('Gold checkpointv2 rejects missing, forged and cross-profile terrain lineage before allocation', async () => {
  const f = await fixture({ sourceGrid: true, pcGold: null })
  f.prepare(draft => f.gold.adjust('0', 5, draft, f.invocation)).commit()
  const saved = f.save(),
    fresh = await fixture({ sourceGrid: true, pcGold: null }),
    before = fresh.save(),
    pools = fresh.poolUsed()
  for (const change of [
    (value: any) => {
      value.gold.version = 1
    },
    (value: any) => {
      delete value.gold.births[0].terrainIdentity
    },
    (value: any) => {
      value.gold.births[0].terrainIdentity = null
    },
    (value: any) => {
      value.gold.births[0].terrainIdentity = 'forged'
    },
    (value: any) => {
      value.gold.births[0].terrainIdentity = '0'.repeat(64)
    },
  ]) {
    const bad = structuredClone(saved)
    change(bad)
    assert.throws(() => fresh.restore(bad), /checkpoint|declaration|terrain.*identity/)
    assert.deepEqual(fresh.save(), before)
    assert.deepEqual(fresh.poolUsed(), pools)
    assert.equal(fresh.manager.entities.has('authority:gold:1'), false)
  }
  const owned = await fixture({ pcGold: null })
  owned.prepare(draft => owned.gold.adjust('0', 5, draft, owned.invocation)).commit()
  const ownedSave = owned.save()
  assert.equal(ownedSave.gold.births[0].terrainIdentity, null)
  const ownedFresh = await fixture({ pcGold: null }),
    ownedBefore = ownedFresh.save(),
    ownedPools = ownedFresh.poolUsed(),
    forgedOwned = structuredClone(ownedSave)
  forgedOwned.gold.births[0].terrainIdentity = saved.gold.births[0].terrainIdentity
  assert.throws(() => ownedFresh.restore(forgedOwned), /declaration/)
  assert.deepEqual(ownedFresh.save(), ownedBefore)
  assert.deepEqual(ownedFresh.poolUsed(), ownedPools)
  ownedFresh.restore(ownedSave)
  assert.deepEqual(ownedFresh.save(), ownedSave)
})

test('Gold terrain callback is mandatory for original grid and forbidden for owned insertion', async () => {
  await assert.rejects(
    fixture({
      sourceGrid: true,
      beforeGoldBind({ goldOptions }) {
        delete goldOptions.terrainAt
      },
    }),
    /template\/profile/,
  )
  await assert.rejects(
    fixture({
      beforeGoldBind({ goldOptions }) {
        goldOptions.terrainAt = () => undefined
      },
    }),
    /template\/profile/,
  )
})

test('native Gold Dynamic and source lineage survive rewind, retained replay and a fresh world restore', async () => {
  const options = { sourceGrid: true, pcGold: null, merchantGold: null },
    f = await fixture(options),
    before = f.save()
  const grant = f.prepare(draft => f.gold.adjust('0', 6, draft, f.invocation))
  grant.commit()
  grant.flushEffects()
  const pile = f.manager.entities.get('authority:gold:1'),
    saved = f.save(),
    active = f.gold.sourceMember(pile)
  f.restore(before)
  assert.equal(f.gold.isActive(pile.id), false)
  assert.equal(f.gold.sourceMember(pile).active, false)
  assert.throws(() => active.assertCurrent(), /superseded/)
  assert.ok(f.manager.entities.get(pile.id) === pile, 'rewind retains the exact allocated Gold handle')
  assert.equal(
    f.manager.dynamicEntities.has(pile.id),
    false,
    'inactive retained Gold stays outside legacy item simulation',
  )
  assert.ok(f.gold.retainedBirthObjects()[0] === pile, 'inactive source enumeration retains the exact handle')
  const inactive = f.gold.sourceMember(pile),
    replay = f.prepare(draft => f.gold.adjust('0', 6, draft, f.invocation))
  replay.commit()
  replay.flushEffects()
  assert.ok(f.manager.entities.get(pile.id) === pile, 'matching replay reactivates the retained allocation')
  assert.equal(pile.base.flags.has('Dynamic'), true)
  assert.throws(() => inactive.assertCurrent(), /superseded/)
  assert.deepEqual(f.save(), saved)
  const fresh = await fixture(options)
  fresh.restore(saved)
  const restored = fresh.manager.entities.get(pile.id)
  assert.ok(restored !== pile, 'fresh restore uses its own real Manager allocation')
  assert.equal(
    fresh.manager.dynamicEntities.has(pile.id),
    false,
    'fresh native Dynamic stays outside legacy item simulation',
  )
  assert.equal(restored.base.flags.has('Dynamic'), true)
  assert.equal(fresh.gold.sourceMember(restored).active, true)
  fresh.gold.sourceMember(restored).assertCurrent()
  assert.deepEqual(fresh.save(), saved)
})

test('failed native Gold creation revokes the private source witness before pooled retry', async () => {
  const f = await fixture({ sourceGrid: true, pcGold: null }),
    before = f.save(),
    pools = f.poolUsed()
  let rejected: any, witness: any
  const tx = f.prepare(draft => {
    f.gold.adjust('0', 5, draft, f.invocation)
    rejected = f.ownership.itemView('authority:gold:1', draft).entity
    witness = f.gold.sourceMember(rejected)
  }, true)
  assert.throws(() => tx.commit(), /late Gold integration failure/)
  assert.throws(() => witness.assertCurrent(), /superseded/)
  assert.ok(f.gold.sourceMember(rejected) === null, 'rejected Gold has no retained source witness')
  assert.equal(f.manager.dynamicEntities.has('authority:gold:1'), false)
  assert.deepEqual(f.poolUsed(), pools)
  assert.deepEqual(f.save(), before)
  const retry = f.prepare(draft => f.gold.adjust('0', 5, draft, f.invocation))
  retry.commit()
  const born = f.manager.entities.get('authority:gold:1')
  assert.equal(born.base.flags.has('Dynamic'), true)
  f.gold.sourceMember(born).assertCurrent()
  assert.throws(() => witness.assertCurrent(), /superseded/)
  assert.ok(f.manager.entities.get(born.id) === born, 'retry registers only its accepted allocation')
  assert.equal(
    f.manager.dynamicEntities.has(born.id),
    false,
    'retry leaves native item simulation under authority ownership',
  )
})

test('original Gold insertion keeps a two-cell grid position separate from appended list index', async () => {
  const f = await fixture({ sourceGrid: true, pcGold: null, merchantGold: null, ballastWeight: 0 }),
    before = f.save(),
    entries = f.actor.critter.inventory
  const tx = f.prepare(draft => {
    f.gold.adjust('0', 9, draft, f.invocation)
    assert.equal(
      f.ownership.itemView('authority:gold:1', draft).invLocation,
      2,
      'two-by-two held object occupies the first two columns',
    )
    assert.deepEqual(f.ownership.ownedEntries('16086.json', draft), [
      { id: 'ballast', slot: 0 },
      { id: 'authority:gold:1', slot: 1 },
    ])
  })
  assert.ok(f.actor.critter.inventory === entries, 'preparation preserves inventory reference')
  tx.commit()
  const pile = f.manager.entities.get('authority:gold:1')
  assert.equal(pile.item.invLocation, 2)
  assert.equal(f.actor.critter.inventory[1].slot, 1)
  assert.equal(f.save().ownership.items.find((item: any) => item.id === pile.sourcePath).inventoryLocation, 2)
  tx.rollback()
  assert.ok(f.actor.critter.inventory === entries, 'rollback restores inventory reference')
  assert.deepEqual(f.save(), before)
})

test('original Gold restores validate saved candidate footprints before applying live or fresh state', async () => {
  const f = await fixture({ sourceGrid: true, pcGold: null, merchantGold: null, ballastWeight: 0 })
  const grant = f.prepare(draft => f.gold.adjust('0', 9, draft, f.invocation))
  grant.commit()
  const saved = f.save(),
    forged = structuredClone(saved)
  forged.ownership.items.find((item: any) => item.id === 'authority:gold:1').inventoryLocation = 1
  const before = f.save(),
    registry = f.manager.entities,
    refs = f.actor.critter.inventory,
    pools = f.poolUsed()
  assert.throws(() => f.restore(forged), /footprints overlap/)
  assert.ok(f.manager.entities === registry, 'rejected restore preserves registry')
  assert.ok(f.actor.critter.inventory === refs, 'rejected restore preserves inventory')
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.poolUsed(), pools)
  const fresh = await fixture({ sourceGrid: true, pcGold: null, merchantGold: null, ballastWeight: 0 }),
    freshPools = fresh.poolUsed()
  assert.throws(() => fresh.restore(forged), /footprints overlap/)
  assert.deepEqual(fresh.poolUsed(), freshPools)
  assert.equal(fresh.manager.entities.has('authority:gold:1'), false)
  assert.ok(
    fresh.gridValidations.some(rows =>
      rows
        .find((owner: any) => owner.id === '16086.json')
        ?.items.some((item: any) => item.id === 'authority:gold:1' && item.location === 1),
    ),
    'validator sees the rejected saved position even though the fresh live world has no pile',
  )
  fresh.restore(saved)
  assert.equal(fresh.gold.amount('0'), 9)
  assert.equal(fresh.manager.entities.get('authority:gold:1').item.invLocation, 2)
  assert.deepEqual(fresh.save(), saved)
})

test('native full-pile removal compacts list indices while preserving surviving original grid locations', async () => {
  const f = await fixture({ sourceGrid: true, merchantType: 'Npc', merchantGold: null, ballastWeight: 0 }),
    entries = f.actor.critter.inventory,
    before = f.save()
  f.setHook((point, id, draft) => {
    if (point === 21 && id === 'authority:gold:1') {
      assert.equal(f.ownership.itemView(id, draft).parent, 'merchant')
      assert.equal(f.gold.amount('merchant', draft), 10)
      assert.equal(f.maintenanceCalls.length, 1, 'NPC maintenance is staged before InsertItem21')
      assert.equal(f.npcCheckWield(), false, 'maintenance is not eagerly applied')
    }
    return true
  })
  const tx = f.prepare(draft => f.gold.transfer('0', 'merchant', 10, draft, f.invocation))
  tx.commit()
  assert.deepEqual(f.actor.critter.inventory, [{ id: 'ballast', slot: 0 }])
  assert.equal(f.manager.entities.get('ballast').item.invLocation, 2)
  assert.equal(f.ownership.itemView('pc-gold').invLocation, -1)
  assert.equal(f.manager.entities.get('authority:gold:1').item.invLocation, 0)
  assert.equal(f.merchant.critter.inventory[0].slot, 0)
  assert.equal(f.npcCheckWield(), true)
  assert.equal(f.maintenanceCalls[0].holderId, 'merchant')
  assert.ok(f.maintenanceCalls[0].invocation === f.invocation, 'maintenance receives the original invocation')
  const saved = f.save()
  assert.equal(saved.ownership.items.find((item: any) => item.id === 'pc-gold').inventoryLocation, -1)
  const fresh = await fixture({ sourceGrid: true, merchantType: 'Npc', merchantGold: null, ballastWeight: 0 })
  fresh.restore(saved)
  assert.deepEqual(fresh.save(), saved, 'source NPC births and compacted player ownership survive fresh restore')
  tx.rollback()
  assert.ok(f.actor.critter.inventory === entries, 'NPC transfer rollback restores player inventory')
  assert.equal(f.npcCheckWield(), false)
  assert.deepEqual(f.save(), before)
})

test('original Gold no-room and existing overweight failures discard allocations without owned row fallback', async () => {
  const f = await fixture({
      sourceGrid: true,
      pcGold: null,
      merchantGold: null,
      ballastWeight: 0,
      ballastFootprint: [10, 12],
    }),
    before = f.save(),
    pools = f.poolUsed()
  assert.throws(() => f.prepare(draft => f.gold.adjust('0', 5, draft, f.invocation)), /insertion was vetoed/)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.poolUsed(), pools)
  const heavy = await fixture({ sourceGrid: true, pcGold: null, merchantGold: null, ballastWeight: 2 }),
    initial = heavy.gold.checkpoint(),
    refs = heavy.actor.critter.inventory
  assert.throws(
    () => heavy.prepare(draft => heavy.gold.adjust('0', 5, draft, heavy.invocation)),
    /insertion was vetoed/,
  )
  assert.deepEqual(heavy.gold.checkpoint(), initial)
  assert.ok(heavy.actor.critter.inventory === refs, 'failed heavy insertion preserves inventory reference')
})

test('original Gold validates callback identity and requires synchronous staged NPC maintenance', async () => {
  const f = await fixture({ sourceGrid: true, pcGold: null, merchantGold: null }),
    before = f.save(),
    original = f.originalGrid.insertionHost
  f.originalGrid.insertionHost = (id, recipient, draft) => ({
    ...original(id, recipient, draft),
    itemId: 'wrong-object',
  })
  assert.throws(() => f.prepare(draft => f.gold.adjust('0', 5, draft, f.invocation)), /source identity changed/)
  assert.deepEqual(f.save(), before)
  const npc = await fixture({ sourceGrid: true, merchantType: 'Npc', merchantGold: null }),
    npcBefore = npc.save(),
    pools = npc.poolUsed()
  npc.originalGrid.stageNpcCheckWield = (() =>
    Promise.resolve()) as unknown as typeof npc.originalGrid.stageNpcCheckWield
  assert.throws(
    () =>
      npc.prepare(draft => {
        try {
          npc.gold.transfer('0', 'merchant', 10, draft, npc.invocation)
        } catch {}
      }),
    /maintenance must finish synchronously/,
  )
  assert.deepEqual(npc.save(), npcBefore)
  assert.deepEqual(npc.poolUsed(), pools)
})

test('a null source cache with an existing matching pile rejects unsupported merge without duplicating funds', async () => {
  const f = await fixture({ sourceGrid: true, pcGold: 10, nullPcCache: true, merchantGold: null }),
    before = f.save(),
    pools = f.poolUsed()
  assert.equal(f.gold.amount('0'), 0)
  assert.equal(f.gold.amount('pc-gold'), 10)
  assert.throws(
    () =>
      f.prepare(draft => {
        try {
          f.gold.adjust('0', 5, draft, f.invocation)
        } catch {}
      }),
    /matching Gold stack requires reviewed native merge/,
  )
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.poolUsed(), pools)
  assert.equal(f.actor.critter.goldId, null)
  assert.equal(f.manager.entities.has('authority:gold:1'), false)
  const heavy = await fixture({ sourceGrid: true, pcGold: 10, nullPcCache: true, merchantGold: null, ballastWeight: 2 })
  const source = heavy.originalGrid.insertionHost,
    calls: string[] = []
  heavy.originalGrid.insertionHost = (id, recipient, draft) => ({
    ...source(id, recipient, draft),
    findMatchingStack() {
      calls.push('stack')
      throw new Error('weight must reject first')
    },
  })
  assert.throws(
    () => heavy.prepare(draft => heavy.gold.adjust('0', 5, draft, heavy.invocation)),
    /insertion was vetoed/,
  )
  assert.deepEqual(calls, [], 'source stack rejection cannot replace the preceding native carry check')
})

function generatedRestoreDocuments() {
  const documents: Record<string, unknown> = {
    '17139': {
      Base: { type: 'Npc', prototype: 17139, location: [11, 7], offset: [0, 0], flags: ['Dynamic'] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [], goldId: null },
      Npc: { flags: ['Generated', 'CheckWield'] },
    },
  }
  for (const [index, type] of ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo'].entries()) {
    const prototype = [8159, 6117, 10079, 10079, 11079, 11106, 7058][index]!
    documents[String(prototype)] = {
      Base: { type, prototype, location: [11 + index, 7], offset: [0, 0], flags: ['Dynamic', 'Inventory', 'NoBlock'] },
      Item: { parent: null, invLocation: [1006, 1004, 0, 1, 2, 4, 6][index], flags: [], weight: 0 },
      [type]: { ...(type === 'Ammo' ? { quantity: 20 } : {}), flags: [] },
    }
  }
  return documents
}
function stageGeneratedRestoreGraph(f: any, id = 'authority:generator:owned:1') {
  const prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058],
    slots = [1006, 1004, 0, 1, 2, 4, 6]
  const entries = prototypes.map((_, slot) => ({ id: `${id}#child:${slot}`, slot }))
  const npc = f.manager.stageEntity(id, {
    Base: { prototype: 17139 },
    Critter: { inventory: entries, inventoryIndex: 7 },
  })
  const children = prototypes.map((prototype, slot) =>
    f.manager.stageEntity(entries[slot]!.id, { Base: { prototype }, Item: { parent: id, invLocation: slots[slot] } }),
  )
  const allocations = [npc, ...children]
  for (const allocation of allocations) {
    allocation.entity.sourcePath = allocation.entity.id
    allocation.entity.map = f.map
  }
  const input = {
    owner: npc.entity,
    items: children.map(allocation => allocation.entity),
    active: true,
    review: () => true,
  }
  return { input, allocations, entries }
}

test('one fresh restore registry admits a generated owner/seven items and a new Gold birth before any ownership publishes', async () => {
  const source = await fixture({ pcGold: null, merchantGold: null })
  source.prepare(draft => source.gold.adjust('0', 5, draft, source.invocation)).commit()
  const saved = source.save(),
    f = await fixture({ pcGold: null, merchantGold: null, extraDocuments: generatedRestoreDocuments() })
  const pools = f.poolUsed(),
    registry = f.manager.entities,
    original = f.save(),
    graph = stageGeneratedRestoreGraph(f)
  const ownership = structuredClone(saved.ownership)
  ownership.owners.push({ id: graph.input.owner.id, inventoryIndex: 7, items: graph.entries })
  ownership.items.push(
    ...graph.input.items.map((item: any) => ({ id: item.id, parent: graph.input.owner.id, groundLocation: null })),
  )
  const resources = f.gold.stageRestore(saved.gold, ownership)
  assert.equal(resources.allocations.length, 1)
  assert.ok(f.manager.entities === registry, 'resource staging preserves registry')
  assert.deepEqual(f.save(), original)
  const registration = f.manager.prepareStagedEntities([...graph.allocations, ...resources.allocations])
  const universe = f.ownership.prepareGeneratedUniverse([graph.input], registration.entityRegistry)
  const sectors = new api.AuthoritySectorPlacement()
  for (const allocation of graph.allocations) {
    const entity = allocation.entity
    sectors.at(f.map, [entity.base.location.x, entity.base.location.y]).next.set(entity.id, entity)
  }
  const prepared = resources.prepare(sectors, universe, registration),
    sector = sectors.prepare()
  assert.ok(prepared.universe.owners === universe.owners, 'currency preserves owner universe')
  assert.ok(prepared.universe.generated === universe.generated, 'currency preserves generated universe')
  assert.equal(f.notifications.length, 0)
  assert.ok(f.manager.entities === registry, 'restore preparation preserves registry')
  registration.apply()
  prepared.ownership.apply()
  sector.apply()
  prepared.currency.apply()
  f.gold.validateCurrent()
  f.ownership.validateCurrent()
  assert.equal(f.gold.amount('0'), 5)
  assert.ok(
    f.ownership.owners.get(graph.input.owner.id).entity === graph.input.owner,
    'restore uses the exact generated owner',
  )
  assert.equal(f.ownership.items.size, 8)
  assert.equal(f.notifications.length, 0)
  assert.ok(
    f.map.getSectorFromLocation(graph.input.owner.base.location).entities.get(graph.input.owner.id) ===
      graph.input.owner,
    'restore sector retains the exact generated owner',
  )
  assert.throws(() => resources.prepare(new api.AuthoritySectorPlacement()), /already consumed/)
  prepared.currency.preflight(true)
  sector.preflight(true)
  prepared.ownership.preflight(true)
  registration.preflight()
  prepared.currency.rollback()
  sector.rollback()
  prepared.ownership.rollback()
  registration.rollback()
  prepared.discard()
  for (const allocation of [...graph.allocations].reverse()) allocation.dispose()
  assert.ok(f.manager.entities === registry, 'currency rollback restores registry')
  assert.deepEqual(f.save(), original)
  assert.deepEqual(f.poolUsed(), pools)
  assert.equal(f.notifications.length, 0)
})

test('discarded staged Gold restore resources cannot register a later birth or consume its retained allocator', async () => {
  const source = await fixture({ pcGold: null, merchantGold: null })
  source.prepare(draft => source.gold.adjust('0', 5, draft, source.invocation)).commit()
  const saved = source.save(),
    fresh = await fixture({ pcGold: null, merchantGold: null }),
    pools = fresh.poolUsed(),
    baseline = fresh.save()
  const resources = fresh.gold.stageRestore(saved.gold, saved.ownership)
  resources.discard()
  assert.deepEqual(fresh.poolUsed(), pools)
  assert.deepEqual(fresh.save(), baseline)
  assert.throws(() => resources.prepare(new api.AuthoritySectorPlacement()), /already consumed/)
  fresh.restore(saved)
  assert.equal(fresh.gold.amount('0'), 5)
})

// Script464830 is distinct from conserving purchase settlement. These use the
// actual existing Manager/Ownership/Gold/lifecycle/common ScriptEngine fixture;
// they do not claim retail DLG invocation or native campaign acquisition.
test('script Gold null-payer credit shares the current PC pile and following script state', async t => {
  const f = await fixture({ sourceGrid: true })
  t.after(() => {
    f.engine.dispose()
    f.gold.clear()
  })
  const id = f.actor.critter.goldId,
    original = f.manager.entities.get(id)
  const tx = f.prepare(draft => {
    assert.equal(f.gold.scriptTransfer(null, '0', 200, draft, f.invocation), true)
    draft.setSharedFlag('owned', 91, 1)
  })
  assert.equal(f.gold.amount('0'), 10, 'preparation does not publish the credit')
  tx.commit()
  tx.flushEffects()
  assert.equal(f.gold.amount('0'), 210)
  assert.equal(f.gold.amount('merchant'), 4)
  assert.equal(f.actor.critter.goldId, id)
  assert.ok(f.manager.entities.get(id) === original, 'credit preserves the current real pile')
  assert.equal(f.engine.snapshot().shared.flags['owned:91'], 1)
  assert.deepEqual(f.hooks, [])
})

test('script Gold full debit ignores Insert21 and Destroy2 veto while crediting the fresh recipient pile', async t => {
  const f = await fixture({ sourceGrid: true })
  t.after(() => {
    f.engine.dispose()
    f.gold.clear()
  })
  f.setHook(point => point !== 21 && point !== 2)
  const tx = f.prepare(draft => assert.equal(f.gold.scriptTransfer('0', 'merchant', 10, draft, f.invocation), true))
  assert.deepEqual(
    f.hooks.map(({ point, id, triggerer }) => ({ point, id, triggerer })),
    [
      { point: 21, id: 'pc-gold', triggerer: 'merchant' },
      { point: 2, id: 'pc-gold', triggerer: 'pc-gold' },
    ],
  )
  tx.commit()
  tx.flushEffects()
  assert.equal(f.gold.amount('0'), 10, 'Destroy2 veto retains the payer pile')
  assert.equal(f.gold.amount('merchant'), 14, 'native script credit is not a conserving purchase restriction')
  assert.equal(f.ownership.isDestroyed('pc-gold'), false)
  assert.equal(f.actor.critter.goldId, 'pc-gold')
})

test('script Gold partial debit uses its prehook quantity and rereads recipient credit after nested hook effects', async t => {
  const f = await fixture({ sourceGrid: true })
  t.after(() => {
    f.engine.dispose()
    f.gold.clear()
  })
  f.setHook((point, id, draft) => {
    assert.equal(point, 21)
    assert.equal(id, 'pc-gold')
    f.gold.adjust('0', 9, draft, f.invocation)
    f.gold.adjust('merchant', 100, draft, f.invocation)
    return false
  })
  const tx = f.prepare(draft => assert.equal(f.gold.scriptTransfer('0', 'merchant', 7, draft, f.invocation), true))
  tx.commit()
  tx.flushEffects()
  assert.equal(f.gold.amount('0'), 3, 'native debit writes captured10 minus7, after the nested +9')
  assert.equal(f.gold.amount('merchant'), 111, 'fresh104 plus7 is credited after the hook')
  assert.deepEqual(
    f.hooks.map(row => row.point),
    [21],
  )
  assert.equal(f.ownership.isDestroyed('pc-gold'), false)
})

test('script Gold missing payer pile reaches credit but an insufficient existing pile returns false without hooks', async t => {
  const missing = await fixture({ sourceGrid: true, pcGold: null })
  t.after(() => {
    missing.engine.dispose()
    missing.gold.clear()
  })
  const tx = missing.prepare(draft =>
    assert.equal(missing.gold.scriptTransfer('0', 'merchant', 7, draft, missing.invocation), true),
  )
  tx.commit()
  tx.flushEffects()
  assert.equal(missing.gold.amount('0'), 0)
  assert.equal(missing.gold.amount('merchant'), 11)
  assert.equal(missing.actor.critter.goldId, null)
  assert.deepEqual(missing.hooks, [])
  const existing = await fixture({ sourceGrid: true })
  t.after(() => {
    existing.engine.dispose()
    existing.gold.clear()
  })
  const before = existing.save(),
    refused = existing.prepare(draft => {
      assert.equal(existing.gold.scriptTransfer('0', 'merchant', 11, draft, existing.invocation), false)
      draft.setSharedFlag('owned', 92, 1)
    })
  refused.commit()
  refused.flushEffects()
  assert.deepEqual(existing.save(), before)
  assert.deepEqual(existing.hooks, [])
  assert.equal(existing.engine.snapshot().shared.flags['owned:92'], 1, 'native false is not a script fault')
})

test('script Gold empty-recipient birth uses the genuine grid and leaves a Get4-vetoed new pile unheld', async t => {
  for (const veto of [false, true])
    await t.test(veto ? 'Get4 veto' : 'normal insertion', async t => {
      const f = await fixture({ sourceGrid: true, pcGold: null })
      t.after(() => {
        f.engine.dispose()
        f.gold.clear()
      })
      f.setHook(point => !(veto && point === 4))
      const tx = f.prepare(draft => assert.equal(f.gold.scriptTransfer(null, '0', 5, draft, f.invocation), true))
      tx.commit()
      tx.flushEffects()
      const id = 'authority:gold:1',
        view = f.ownership.itemView(id)
      assert.ok(view && view.entity.base.type === 'Gold' && view.entity.base.prototype === 9076)
      assert.equal(f.gold.amount(id), 5)
      assert.deepEqual(view.location, [5, 5])
      assert.equal(view.parent, veto ? null : '16086.json')
      assert.equal(view.projectedInventory, !veto)
      assert.equal(f.gold.amount('0'), veto ? 0 : 5)
      assert.equal(f.actor.critter.goldId, veto ? null : id)
      assert.deepEqual(
        f.hooks.map(row => row.point),
        veto ? [4] : [4, 21],
      )
    })
})

test('script Gold late common fault rolls back fresh birth allocator ownership currency flags and RNG', async t => {
  const f = await fixture({ sourceGrid: true, pcGold: null })
  t.after(() => {
    f.engine.dispose()
    f.gold.clear()
  })
  const before = f.save(),
    script = f.engine.snapshot(),
    pools = f.poolUsed(),
    count = f.manager.entities.size
  const tx = f.prepare(draft => {
    draft.random(1, 100)
    draft.setSharedFlag('owned', 93, 1)
    assert.equal(f.gold.scriptTransfer(null, '0', 5, draft, f.invocation), true)
  }, true)
  assert.throws(() => tx.commit(), /late Gold integration failure/)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.engine.snapshot(), script)
  assert.equal(f.manager.entities.has('authority:gold:1'), false)
  assert.equal(f.manager.entities.size, count)
  const after = f.poolUsed()
  for (const key of new Set([...Object.keys(pools), ...Object.keys(after)]))
    assert.equal(after[key] ?? 0, pools[key] ?? 0, `bounded pool ${key}`)
})

test('external restore quantity dirtiness joins the single Gold Ownership revision and rolls back exactly', async () => {
  // One pile keeps Gold's ordered saved/current quantity partitions identical;
  // this case isolates external dirtiness from currency or layout changes.
  const f = await fixture({ sourceGrid: true, merchantGold: null }),
    saved = f.save(),
    revision = f.ownership.lifecycleRevision,
    registry = f.manager.entities,
    entries = f.actor.critter.inventory
  for (const changed of [false, true]) {
    const sectors = new api.AuthoritySectorPlacement(),
      resources = f.gold.stageRestore(saved.gold, saved.ownership),
      prepared = resources.prepare(sectors, undefined, undefined, undefined, undefined, changed),
      spatial = sectors.prepare()
    assert.equal(f.ownership.lifecycleRevision, revision)
    assert.deepEqual(f.save(), saved)
    prepared.registration.apply()
    prepared.ownership.apply()
    spatial.apply()
    prepared.currency.apply()
    f.gold.validateCurrent()
    assert.equal(f.ownership.lifecycleRevision, revision + (changed ? 1 : 0))
    prepared.currency.rollback()
    spatial.rollback()
    prepared.ownership.rollback()
    prepared.registration.rollback()
    prepared.discard()
    assert.equal(f.ownership.lifecycleRevision, revision)
    assert.equal(f.manager.entities === registry, true)
    assert.equal(f.actor.critter.inventory === entries, true)
    assert.deepEqual(f.save(), saved)
  }
})

test('combined Gold and external quantity restore changes increment Ownership once and preserve undo', async () => {
  const f = await fixture({ sourceGrid: true, merchantGold: null }),
    before = f.save(),
    saved = structuredClone(before),
    revision = f.ownership.lifecycleRevision
  saved.gold.quantities.find((row: any) => row.id === 'pc-gold').quantity = 7
  const sectors = new api.AuthoritySectorPlacement(),
    resources = f.gold.stageRestore(saved.gold, saved.ownership),
    prepared = resources.prepare(sectors, undefined, undefined, undefined, undefined, true),
    spatial = sectors.prepare()
  assert.equal(f.gold.amount('0'), 10)
  assert.equal(f.ownership.lifecycleRevision, revision)
  prepared.registration.apply()
  prepared.ownership.apply()
  spatial.apply()
  prepared.currency.apply()
  f.gold.validateCurrent()
  assert.equal(f.gold.amount('0'), 7)
  assert.equal(f.ownership.lifecycleRevision, revision + 1)
  prepared.currency.rollback()
  spatial.rollback()
  prepared.ownership.rollback()
  prepared.registration.rollback()
  prepared.discard()
  assert.equal(f.ownership.lifecycleRevision, revision)
  assert.deepEqual(f.save(), before)
})
