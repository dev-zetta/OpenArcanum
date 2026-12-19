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
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents:
        "export {default as AuthorityGold} from './server/authority/AuthorityGold';export {default as InventoryOwnership} from './server/authority/InventoryOwnership';export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';export {captureOriginalItemBirthTerrain} from './server/authority/OriginalItemBirthTerrain';export * from './server/trade/OriginalInventoryGrid';export {default as Manager} from './shared/entity/Manager';export {default as ScriptEngine} from './shared/scripting/ScriptEngine';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-lazy-gold-recipients.ts',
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
const npcId = 'authority:generator:owned:1',
  kinds = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo'],
  prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058],
  locations = [1006, 1004, 0, 1, 2, 4, 6]
async function fixture(
  options: {
    active?: boolean
    review?: boolean
    missingCache?: boolean
    initialCache?: string
    asyncReview?: boolean
    pending?: boolean
  } = {},
) {
  const documents: Record<string, any> = {
    9076: {
      Base: { type: 'Gold', prototype: 9076, location: [1, 1], offset: [0, 0], flags: ['Flat', 'NoBlock'] },
      Item: { parent: null, invLocation: 0, weight: 1, worth: 1, magicWeightAdj: 0, magicTechComplexity: 0, flags: [] },
      Gold: { quantity: 1, flags: [] },
      Spell: { flags: [] },
    },
    16086: {
      Base: { type: 'Pc', prototype: 16086, location: [3, 4], offset: [0, 0], flags: [] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
    },
    3045: {
      Base: { type: 'Container', prototype: 3045, location: [8, 9], offset: [0, 0], flags: [] },
      Container: { inventory: [], inventoryIndex: 0, inventorySource: 0, keyId: 0, flags: [] },
    },
    17139: {
      Base: { type: 'Npc', prototype: 17139, location: [11, 7], offset: [0, 0], flags: ['Dynamic'] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
      Npc: { flags: ['Generated', 'CheckWield'] },
    },
  }
  kinds.forEach((type, index) => {
    documents[prototypes[index]!] = {
      Base: {
        type,
        prototype: prototypes[index],
        location: [12 + index, 8 + index],
        offset: [0, 0],
        flags: ['Dynamic', 'Inventory', 'NoBlock'],
      },
      Item: { parent: npcId, invLocation: locations[index], flags: [], weight: 1, magicWeightAdj: 0 },
      ...(type === 'Ammo' ? { Ammo: { quantity: 20 } } : {}),
    }
  })
  const events = new EventEmitter(),
    manager = new api.Manager({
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
    id: 'Owned lazy Gold',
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
  const actor = register(
    await manager.newEntity('0', { Base: { prototype: 16086 }, Critter: { goldId: null } }),
    '16086.json',
  )
  const stock = register(
    await manager.newEntity('stock', {
      Base: { prototype: 3045 },
      Container: { inventory: [{ id: 'stock-gold', slot: 0 }], inventoryIndex: 1 },
    }),
    'stock',
  )
  const stockGold = register(
    await manager.newEntity('stock-gold', {
      Base: { prototype: 9076, flags: ['Flat', 'NoBlock', 'Inventory'] },
      Item: { parent: 'stock' },
      Gold: { quantity: 1143 },
    }),
    'stock-gold',
  )
  const ownership = new api.InventoryOwnership(map, actor)
  let npc: any,
    children: any[] = [],
    lifecycle: any,
    gold: any,
    reviewAllowed = true,
    hook: (point: number, draft: ScriptTransactionDraft) => boolean = () => true
  const hooks: any[] = [],
    maintenance: string[] = [],
    invocation: ScriptInvocation = { scriptId: 'owned:merchant-open', playerId: '0', triggererId: '0' }
  const grid = {
    insertionHost(itemId: string, recipientId: string, draft: ScriptTransactionDraft) {
      return {
        itemId,
        itemType: 'Gold',
        holderType: ownership.owners.get(recipientId).entity.base.type,
        keyRingPresent() {
          throw Error('Gold keyring query')
        },
        readCurrentWeight: () => 0,
        readIncomingWeight: () => 0,
        readCarryCapacity: () => 100,
        readMagicTechComplexity: () => 0,
        readBackgroundId() {
          throw Error('Gold background query')
        },
        findMatchingStack: () =>
          ownership
            .ownedEntries(recipientId, draft)
            .find((row: any) => row.id !== itemId && ownership.itemView(row.id, draft).entity.base.type === 'Gold')
            ?.id ?? null,
        readEntries: () =>
          ownership.ownedEntries(recipientId, draft).map((row: any) => ({
            id: row.id,
            inventoryLocation: ownership.itemView(row.id, draft).invLocation,
            footprint: () => ({ columns: 1, rows: 1 }),
          })),
        readIncomingFootprint: () => ({ columns: 2, rows: 1 }),
      }
    },
    validateOwnership(snapshot: any, records: ReadonlyMap<string, any>) {
      for (const owner of snapshot.owners)
        api.buildOriginalInventoryOccupancy(
          owner.id === 'stock' ? 'Container' : owner.id === '16086.json' ? 'Pc' : 'Npc',
          owner.items.map((row: any) => {
            const record = records.get(row.id)
            return {
              id: row.id,
              inventoryLocation: record.mutableGold
                ? snapshot.items.find((item: any) => item.id === row.id).inventoryLocation
                : record.invLocation,
              footprint: () => ({ columns: record.type === 'Gold' ? 2 : 1, rows: 1 }),
            }
          }),
        )
    },
    stageNpcCheckWield(id: string, draft: ScriptTransactionDraft) {
      draft.enlist({
        apply() {
          maintenance.push(id)
        },
        rollback() {
          maintenance.pop()
        },
      })
    },
  }
  gold = new api.AuthorityGold({
    ownership,
    factory: manager,
    existingIds: ['stock-gold'],
    recipientIds: ['16086.json', 'stock'],
    cacheOwnerIds: ['16086.json'],
    insertionProfile: 'original-grid-v1',
    originalGrid: grid,
    terrainAt: originalItemBirthTerrainFixture(api).terrainAt,
    template: { basicPrototypeId: 9056, prototypeId: 9076, raw: { Base: { prototype: 9076 } } },
    lifecycle: () => lifecycle,
    ...(options.review === false
      ? {}
      : {
          reviewAdditionalRecipient(entity: any, universe: any) {
            if (options.asyncReview) return Promise.reject(Error('async source review'))
            if (
              !reviewAllowed ||
              entity !== npc ||
              entity.base.prototype !== 17139 ||
              !(universe?.owners ?? ownership.owners).has(npcId)
            )
              throw Error('unreviewed merchant lineage')
          },
        }),
    invokeHook(point: number, id: string, triggerer: string, extra: string | null, draft: ScriptTransactionDraft) {
      hooks.push({ point, id, triggerer, extra })
      return hook(point, draft)
    },
  })
  lifecycle = new api.AuthorityItemLifecycle({
    ownership,
    reviewItem: (entity: any) => gold.reviewGold(entity),
    invokeHook(point: number, id: string, triggerer: string, draft: ScriptTransactionDraft) {
      hooks.push({ point, id, triggerer })
      return hook(point, draft)
    },
    stageNpcCheckWield() {},
  })
  const npcAllocation = manager.stageEntity(npcId, {
    Base: { prototype: 17139 },
    Critter: {
      inventory: prototypes.map((_, slot) => ({ id: `${npcId}#child:${slot}`, slot })),
      inventoryIndex: 7,
      ...(!options.missingCache ? { goldId: options.initialCache ?? null } : {}),
    },
  })
  const childAllocations = prototypes.map((prototype, slot) =>
    manager.stageEntity(`${npcId}#child:${slot}`, {
      Base: { prototype, location: [12 + slot, 8 + slot] },
      Item: { invLocation: locations[slot], parent: npcId },
    }),
  )
  npc = npcAllocation.entity
  children = childAllocations.map((row: any) => row.entity)
  for (const entity of [npc, ...children]) {
    entity.sourcePath = entity.id
    entity.map = map
  }
  const group = { owner: npc, items: children, active: options.active !== false, review: () => true }
  const universe = () => ownership.prepareGeneratedUniverse([group], manager.entities)
  let pendingAllocations = options.pending ? [npcAllocation, ...childAllocations] : []
  if (!options.pending) {
    const registration = manager.prepareStagedEntities([npcAllocation, ...childAllocations]),
      initialUniverse = ownership.prepareGeneratedUniverse([group], registration.entityRegistry),
      admission = ownership.validateCheckpoint(initialUniverse.initialSnapshot, undefined, initialUniverse)
    registration.apply()
    admission.apply()
    registration.publish()
  }
  const engine = new api.ScriptEngine({
    resolver: {
      contentIdentity: 'owned-lazy-recipient',
      resolve() {
        return undefined
      },
    },
    host: {
      getObject(id: string, draft?: ScriptTransactionDraft) {
        const view = ownership.itemView(id, draft),
          owner = ownership.inventoryOwnerRecord(id, draft)
        const entity = view?.entity ?? owner?.entity ?? (id === actor.id ? actor : null)
        // Destroyed currency remains a retained allocation; candidate ownership
        // supplies its captured pose instead of hiding it after the debit.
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
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      finalizeDraft(draft: ScriptTransactionDraft) {
        gold.finalizeDraft(draft)
        ownership.finalizeDraft(draft)
      },
    },
  })
  const prepare = (action: (draft: ScriptTransactionDraft) => void, late = false) =>
    engine.prepareDraft((draft: ScriptTransactionDraft) => {
      action(draft)
      if (late)
        draft.enlist({
          apply() {
            throw Error('late merchant fault')
          },
          rollback() {},
        })
    })
  const save = () => ({ gold: gold.checkpoint(), ownership: ownership.checkpointStates() })
  const restore = (saved: any, active = true, late = false) => {
    const resources = gold.stageRestore(saved.gold, saved.ownership),
      registration =
        pendingAllocations.length + resources.allocations.length
          ? manager.prepareStagedEntities([...pendingAllocations, ...resources.allocations])
          : { apply() {}, rollback() {}, publish() {}, preflight() {} }
    group.active = active
    const base = ownership.prepareGeneratedUniverse([group], registration.entityRegistry ?? manager.entities),
      sectors = new api.AuthoritySectorPlacement(),
      p = resources.prepare(sectors, base, registration),
      sector = sectors.prepare()
    let registered = false,
      owned = false,
      placed = false,
      currency = false
    try {
      p.registration.apply()
      registered = true
      p.ownership.apply()
      owned = true
      sector.apply()
      placed = true
      p.currency.apply()
      currency = true
      if (late) throw Error('late restored merchant fault')
      p.registration.publish()
      pendingAllocations = []
      p.discard()
    } catch (error) {
      if (currency) p.currency.rollback()
      if (placed) sector.rollback()
      if (owned) p.ownership.rollback()
      if (registered) p.registration.rollback()
      p.discard()
      throw error
    }
    return p
  }
  return {
    manager,
    map,
    actor,
    stock,
    stockGold,
    npc,
    children,
    group,
    ownership,
    gold,
    lifecycle,
    engine,
    prepare,
    save,
    restore,
    universe,
    hooks,
    maintenance,
    invocation,
    setReview(value: boolean) {
      reviewAllowed = value
    },
    setHook(value: typeof hook) {
      hook = value
    },
    pool: () => Object.fromEntries(Object.entries(manager.poolStats()).map(([id, row]) => [id, (row as any).used])),
  }
}

test('lazy enrollment stages no live cache metadata, then exact stock1143 sweep creates a real native-grid NPC pile', async () => {
  const f = await fixture(),
    before = f.save(),
    inventory = f.npc.critter.inventory
  assert.throws(() => f.gold.amount(npcId), /cache is unknown/)
  const tx = f.prepare(draft => {
    f.gold.stageRecipient(npcId, draft)
    f.gold.stageRecipient(npcId, draft)
    assert.equal(f.gold.amount(npcId, draft), 0)
    assert.deepEqual(f.gold.checkpoint(), before.gold)
    f.gold.transfer('stock', npcId, 1143, draft, f.invocation)
    assert.equal(f.gold.amount(npcId, draft), 1143)
    assert.equal(f.gold.amount('stock', draft), 0)
    assert.equal(f.ownership.itemView('stock-gold', draft).destroyed, true)
    assert.equal(
      f.engine.host.getObject('stock-gold', draft)?.id,
      'stock-gold',
      'spent retained Gold remains available to candidate object reads',
    )
    assert.equal(draft.objectIsOff('stock-gold'), false)
  })
  assert.equal(f.npc.critter.goldId, null)
  assert.equal(f.npc.critter.inventory, inventory)
  tx.commit()
  const id = f.npc.critter.goldId,
    pile = f.manager.entities.get(id)
  assert.equal(pile.gold.quantity, 1143)
  assert.equal(pile.item.parent, npcId)
  assert.equal(pile.item.invLocation, 7)
  assert.equal(f.npc.critter.inventory.at(-1).slot, 7)
  assert.equal(f.ownership.isDestroyed('stock-gold'), true)
  assert.equal(f.stockGold.gold.quantity, 1143, 'spent retained pile keeps its native captured positive quantity')
  assert.equal(f.gold.amount(npcId), 1143)
  assert.deepEqual(f.maintenance, [npcId])
  assert.deepEqual(
    f.hooks.map(row => row.point),
    [21, 2, 28, 4, 21],
  )
  assert.deepEqual(
    f.gold.checkpoint().caches.map((row: any) => row.id),
    ['16086.json', npcId],
  )
})

test('native insertion preserves a fixed original physical Gold pile across admitted holders and fresh restore', async () => {
  const f = await fixture(),
    before = f.save(),
    pile = f.stockGold
  const tx = f.prepare(draft => {
    const result = f.gold.transferNativeGold('stock-gold', '16086.json', draft, f.invocation, {
      cancelDecay() {},
      scheduleDecay() {},
    })
    assert.equal(result.ok, true)
    assert.equal(result.gold.heldId, 'stock-gold')
  })
  tx.commit()
  assert.equal(f.manager.entities.get('stock-gold') === pile, true)
  assert.equal(pile.item.parent, '16086.json')
  assert.equal(pile.gold.quantity, 1143)
  assert.equal(f.gold.amount('0'), 1143)
  assert.equal(f.gold.amount('stock'), 0)
  assert.equal(f.gold.checkpoint().births.length, 0)
  const saved = f.save(),
    g = await fixture()
  g.restore(saved)
  assert.deepEqual(g.save(), saved)
  assert.equal(g.stockGold.item.parent, '16086.json')
  assert.equal(g.manager.entities.get('stock-gold') === g.stockGold, true)
  tx.rollback()
  assert.deepEqual(f.save(), before)
  assert.equal(pile.item.parent, 'stock')
})

test('fixed original Gold requires actual lazy recipient enrollment and undoes a late native transfer fault', async () => {
  const f = await fixture(),
    before = f.save(),
    pile = f.stockGold
  const move = (draft: ScriptTransactionDraft) =>
    f.gold.transferNativeGold('stock-gold', npcId, draft, f.invocation, { cancelDecay() {}, scheduleDecay() {} })
  // Native recipient resolution must actually attest this generated NPC before
  // the fixed physical pile can join its dense inventory partition.
  assert.throws(() => f.prepare(move), /native Gold recipient is not enrolled/)
  assert.deepEqual(f.save(), before)
  f.setReview(false)
  assert.throws(
    () =>
      f.prepare(draft => {
        f.gold.stageRecipient(npcId, draft)
        move(draft)
      }),
    /unreviewed merchant lineage/,
  )
  assert.deepEqual(f.save(), before)
  f.setReview(true)
  const tx = f.prepare(draft => {
    f.gold.stageRecipient(npcId, draft)
    assert.equal(move(draft).ok, true)
  }, true)
  assert.throws(() => tx.commit(), /late merchant fault/)
  assert.deepEqual(f.save(), before)
  assert.equal(f.manager.entities.get('stock-gold') === pile, true)
  assert.equal(pile.item.parent, 'stock')
  const accepted = f.prepare(draft => {
    f.gold.stageRecipient(npcId, draft)
    assert.equal(move(draft).ok, true)
  })
  accepted.commit()
  assert.equal(pile.item.parent, npcId)
  assert.equal(f.npc.critter.goldId, 'stock-gold')
  assert.equal(f.gold.amount(npcId), 1143)
  assert.equal(f.gold.checkpoint().births.length, 0)
  const g = await fixture()
  g.restore(f.save())
  assert.deepEqual(g.save(), f.save())
  assert.equal(g.stockGold.item.parent, npcId)
  assert.equal(g.stockGold.item.invLocation, pile.item.invLocation)
})

test('enrollment-only commits and rollback restores exact cache descriptor and recipient partitions', async () => {
  const f = await fixture(),
    saved = f.save(),
    cache = Object.getOwnPropertyDescriptor(f.npc.critter, 'goldId'),
    inventory = f.npc.critter.inventory
  const tx = f.prepare(draft => f.gold.stageRecipient(npcId, draft))
  tx.commit()
  assert.equal(f.gold.amount(npcId), 0)
  assert.deepEqual(f.npc.critter.inventory, inventory)
  assert.equal(f.gold.checkpoint().caches.length, 2)
  tx.rollback()
  assert.deepEqual(f.save(), saved)
  assert.equal(f.npc.critter.inventory, inventory)
  assert.deepEqual(Object.getOwnPropertyDescriptor(f.npc.critter, 'goldId'), cache)
  assert.throws(() => f.gold.amount(npcId), /cache is unknown/)
})

test('missing source review, missing cache, forged existing cache and inactive owners cannot enroll, including caught faults', async t => {
  for (const options of [
    { review: false },
    { missingCache: true },
    { initialCache: 'invented' },
    { active: false },
    { asyncReview: true },
  ])
    await t.test(JSON.stringify(options), async () => {
      const f = await fixture(options),
        saved = f.save(),
        pools = f.pool()
      assert.throws(
        () =>
          f.prepare(draft => {
            try {
              f.gold.stageRecipient(npcId, draft)
            } catch {}
          }),
        /recipient|merchant|cache|synchronously/,
      )
      assert.deepEqual(f.save(), saved)
      assert.deepEqual(f.pool(), pools)
    })
})

test('late callback faults release new pooled Gold and roll back enrollment with all source lists untouched', async () => {
  const f = await fixture(),
    saved = f.save(),
    pools = f.pool(),
    registry = f.manager.entities,
    inventory = f.npc.critter.inventory
  const tx = f.prepare(draft => {
    f.gold.stageRecipient(npcId, draft)
    f.gold.transfer('stock', npcId, 1143, draft, f.invocation)
  }, true)
  assert.throws(() => tx.commit(), /late merchant fault/)
  assert.deepEqual(f.save(), saved)
  assert.deepEqual(f.pool(), pools)
  assert.equal(f.manager.entities, registry)
  assert.equal(f.npc.critter.inventory, inventory)
  assert.throws(() => f.gold.amount(npcId), /cache is unknown/)
})

test('enrolled NPC currency restores on same and fresh candidate ownership, and older inactive loads reset only its cache partition', async () => {
  const f = await fixture(),
    initial = f.save()
  f.prepare(draft => {
    f.gold.stageRecipient(npcId, draft)
    f.gold.transfer('stock', npcId, 1143, draft, f.invocation)
  }).commit()
  const saved = f.save(),
    id = f.npc.critter.goldId,
    pile = f.manager.entities.get(id)
  f.restore(saved)
  assert.deepEqual(f.save(), saved)
  const fresh = await fixture({ active: false, pending: true })
  fresh.restore(saved)
  assert.deepEqual(fresh.save(), saved)
  assert.equal(fresh.gold.amount(npcId), 1143)
  assert.notEqual(fresh.npc, f.npc)
  const inactive = structuredClone(initial)
  inactive.ownership.owners = inactive.ownership.owners.filter((row: any) => row.id !== npcId)
  inactive.ownership.items = inactive.ownership.items.filter((row: any) => !row.id.startsWith(npcId + '#'))
  f.restore(inactive, false)
  assert.equal(f.ownership.owners.has(npcId), false)
  assert.equal(f.npc.critter.goldId, null)
  assert.deepEqual(
    f.gold.checkpoint().caches.map((row: any) => row.id),
    ['16086.json'],
  )
  assert.equal(f.manager.entities.get(id), pile)
  f.restore(saved)
  assert.deepEqual(f.save(), saved)
  assert.equal(f.manager.entities.get(id), pile)
  f.restore(initial)
  assert.deepEqual(f.save(), initial)
  assert.equal(f.npc.critter.goldId, null)
  assert.equal(f.manager.entities.get(id), pile)
  assert.throws(() => f.gold.amount(npcId), /cache is unknown/)
})

test('late source review, cache, component, prototype and registry changes reject before enrollment applies', async t => {
  for (const change of ['review', 'cache', 'component', 'prototype', 'registry'] as const)
    await t.test(change, async () => {
      const f = await fixture(),
        saved = f.save(),
        component = f.npc.critter,
        registry = f.manager.entities
      const tx = f.prepare(draft => f.gold.stageRecipient(npcId, draft))
      if (change === 'review') f.setReview(false)
      if (change === 'cache') f.npc.critter.goldId = 'forged'
      if (change === 'component') f.npc.critter = { ...component }
      if (change === 'prototype') f.npc.base.prototype = 17140
      if (change === 'registry') f.manager.entities.set(npcId, { ...f.npc })
      assert.throws(() => tx.commit(), /changed|superseded|lineage|identity/)
      if (change === 'review') f.setReview(true)
      if (change === 'cache') f.npc.critter.goldId = null
      if (change === 'component') f.npc.critter = component
      if (change === 'prototype') f.npc.base.prototype = 17139
      if (change === 'registry') registry.set(npcId, f.npc)
      assert.deepEqual(f.save(), saved)
      assert.throws(() => f.gold.amount(npcId), /cache is unknown/)
    })
})

test('saved enrollment rejects unreviewed owners, omitted fixed cache and missing reciprocal NPC cache before any allocation escapes', async t => {
  const first = await fixture()
  first
    .prepare(draft => {
      first.gold.stageRecipient(npcId, draft)
      first.gold.transfer('stock', npcId, 1143, draft, first.invocation)
    })
    .commit()
  const saved = first.save()
  for (const kind of ['unknown', 'container', 'omitted-fixed', 'omitted-enrolled', 'unreviewed', 'cache-pile'] as const)
    await t.test(kind, async () => {
      const f = await fixture(),
        candidate = structuredClone(saved),
        pools = f.pool(),
        before = f.save()
      if (kind === 'unknown') candidate.gold.caches.push({ id: 'invented-owner', goldId: null })
      if (kind === 'container') candidate.gold.caches.push({ id: 'stock', goldId: null })
      if (kind === 'omitted-fixed')
        candidate.gold.caches = candidate.gold.caches.filter((row: any) => row.id !== '16086.json')
      if (kind === 'omitted-enrolled')
        candidate.gold.caches = candidate.gold.caches.filter((row: any) => row.id !== npcId)
      if (kind === 'unreviewed') f.setReview(false)
      if (kind === 'cache-pile') candidate.gold.caches.find((row: any) => row.id === npcId).goldId = 'stock-gold'
      assert.throws(() => f.restore(candidate), /recipient|cache|lineage|insertion|reciprocally/)
      f.setReview(true)
      assert.deepEqual(f.save(), before)
      assert.deepEqual(f.pool(), pools)
    })
})

test('late checkpoint failure restores exact active and withdrawn NPC cache descriptors and metadata', async () => {
  const f = await fixture(),
    before = f.save(),
    cache = Object.getOwnPropertyDescriptor(f.npc.critter, 'goldId'),
    inventory = f.npc.critter.inventory
  f.prepare(draft => {
    f.gold.stageRecipient(npcId, draft)
    f.gold.transfer('stock', npcId, 1143, draft, f.invocation)
  }).commit()
  const saved = f.save(),
    activeCache = Object.getOwnPropertyDescriptor(f.npc.critter, 'goldId'),
    activeInventory = f.npc.critter.inventory
  assert.throws(() => f.restore(before, true, true), /late restored merchant fault/)
  assert.deepEqual(f.save(), saved)
  assert.equal(f.npc.critter.inventory, activeInventory)
  assert.deepEqual(Object.getOwnPropertyDescriptor(f.npc.critter, 'goldId'), activeCache)
  f.restore(before)
  assert.deepEqual(Object.getOwnPropertyDescriptor(f.npc.critter, 'goldId'), cache)
  assert.throws(() => f.restore(saved, true, true), /late restored merchant fault/)
  assert.deepEqual(f.save(), before)
  assert.throws(() => f.gold.amount(npcId), /cache is unknown/)
  assert.deepEqual(f.npc.critter.inventory, inventory)
})

test('a superseded enrollment rollback rejects before restoring any unrelated quantities or ownership references', async () => {
  const f = await fixture(),
    tx = f.prepare(draft => f.gold.stageRecipient(npcId, draft))
  tx.commit()
  const saved = f.save(),
    inventory = f.npc.critter.inventory
  f.npc.critter.goldId = 'newer-owner-edit'
  assert.throws(() => tx.rollback(), /cache|superseded/)
  assert.equal(f.npc.critter.goldId, 'newer-owner-edit')
  assert.equal(f.npc.critter.inventory, inventory)
  f.npc.critter.goldId = null
  assert.deepEqual(f.save(), saved)
})

test('new enrollment pins runtime recipient map, coordinates, offset and exact registry before any writes', async t => {
  for (const kind of ['map', 'coordinates', 'location-ref', 'offset', 'registry'] as const)
    await t.test(kind, async () => {
      const f = await fixture(),
        saved = f.save(),
        map = f.npc.map,
        location = f.npc.base.location,
        at = [location.x, location.y],
        offset = f.npc.base.offset,
        registry = f.manager.entities
      const tx = f.prepare(draft => f.gold.stageRecipient(npcId, draft))
      if (kind === 'map') f.npc.map = { ...map }
      if (kind === 'coordinates') location.x++
      if (kind === 'location-ref') f.npc.base.location = location.clone()
      if (kind === 'offset') offset.x++
      if (kind === 'registry') f.manager.entities = new Map(registry)
      assert.throws(() => tx.commit(), /pose\/registry changed/)
      f.npc.map = map
      f.npc.base.location = location
      location.x = at[0]
      location.y = at[1]
      offset.x = 0
      f.manager.entities = registry
      assert.deepEqual(f.save(), saved)
      assert.equal(f.npc.critter.goldId, null)
      assert.throws(() => f.gold.amount(npcId), /cache is unknown/)
    })
})
