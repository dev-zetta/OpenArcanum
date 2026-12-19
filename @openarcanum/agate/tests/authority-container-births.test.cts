// SPDX-License-Identifier: GPL-3.0-or-later
// Real Manager/ScriptEngine/ownership/coordinator with independently authored
// byte-backed source. No retail junk-pile lifecycle admission is claimed.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { authorityContainerBirthFixture } =
  require('./fixtures/authority-container-births.cts') as import('./fixtures/authority-container-births.cts').OwnedAuthorityContainerBirthFixtures
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as AuthorityContainerBirths, assertAuthorityContainerBirths} from './server/authority/AuthorityContainerBirths';
    export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions';
    export {default as AuthorityGold} from './server/authority/AuthorityGold';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export * from './server/authority/OriginalContainerBirthContent';
    export * from './server/authority/OriginalInventoryRecipeContent';
    export * from './server/authority/OriginalItemBirthTerrain';
    export {default as Manager} from './shared/entity/Manager';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-retained-container-births.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const fixture = (options?: Parameters<typeof authorityContainerBirthFixture>[1]) =>
  authorityContainerBirthFixture(api, options)
const owned = (f: any, id: string, draft?: Draft) => f.ownership.inventoryOwnerRecord(id, draft)!.entity

test('Container births require branded source, one exact factory/coordinator and private world-bound service identity', async () => {
  const f = await fixture(),
    foreign = await fixture(),
    options = {
      ownership: f.ownership,
      factory: f.manager,
      catalog: f.catalog,
      transactions: f.transactions,
      terrainAt: f.terrain.terrainAt,
    }
  assert.throws(
    () => new api.AuthorityContainerBirths({ ...options, catalog: structuredClone(f.catalog) }),
    /uncaptured/,
  )
  assert.throws(
    () =>
      new api.AuthorityContainerBirths({
        ...options,
        factory: {
          stageEntity: f.manager.stageEntity.bind(f.manager),
          prepareStagedEntities: f.manager.prepareStagedEntities.bind(f.manager),
        },
      }),
    /mismatched/,
  )
  const structuralFactory = {
    stageEntity: f.manager.stageEntity.bind(f.manager),
    prepareStagedEntities: f.manager.prepareStagedEntities.bind(f.manager),
  }
  assert.throws(
    () =>
      new api.AuthorityContainerBirths({
        ...options,
        factory: structuralFactory,
        transactions: new api.AuthorityItemTransactions(f.ownership, structuralFactory),
      }),
    /mismatched/,
  )
  assert.throws(
    () =>
      new api.AuthorityContainerBirths({
        ...options,
        factory: foreign.manager,
        transactions: new api.AuthorityItemTransactions(f.ownership, foreign.manager),
      }),
    /mismatched/,
  )
  assert.throws(() => api.assertAuthorityContainerBirths({ ...f.births }, f.ownership), /uncaptured|foreign/)
  assert.throws(() => api.assertAuthorityContainerBirths(f.births, foreign.ownership), /uncaptured|foreign/)
  api.assertAuthorityContainerBirths(f.births, f.ownership)
  f.births.assertBindings(f.ownership, f.transactions, f.catalog)
  assert.throws(() => f.births.assertBindings(f.ownership, f.transactions, foreign.catalog), /bindings/)
  const original = f.births.reviewContainer
  f.births.reviewContainer = () => true
  assert.throws(() => api.assertAuthorityContainerBirths(f.births, f.ownership), /uncaptured|foreign/)
  delete f.births.reviewContainer
  assert.ok(f.births.reviewContainer === original, 'restoring prototype method restores exact service identity')
  assert.equal(f.births.reviewContainer(f.stock), false)
  assert.ok(f.births.sourceMember(f.stock) === null, 'fixed stock receives no birth witness')
})

test('pending empty Container owners are usable only inside the actual draft and publish one full allocation', async () => {
  const f = await fixture(),
    before = f.save(),
    registry = f.manager.entities
  let id = '',
    entity: any,
    member: any
  const tx = f.prepare(draft => {
    id = f.births.create(3023, 'Owned', [12, 13], draft)
    entity = owned(f, id, draft)
    member = f.births.sourceMember(entity)
    assert.equal(id, 'authority:container:1')
    assert.ok(f.ownership.inventoryOwnerRecord(id) === undefined, 'pending owner stays outside live owner map')
    assert.deepEqual(f.ownership.inventoryOwnerView(id, draft).entries, [])
    assert.deepEqual(f.ownership.nativeContainerState(id, draft), { id, destroyed: false })
    assert.equal(f.births.isActive(id, draft), true)
    assert.equal(f.manager.entities.has(id), false)
    member.assertCurrent()
  })
  assert.ok(f.manager.entities === registry, 'preparation keeps exact live registry')
  assert.deepEqual(f.save(), before)
  assert.equal(f.notifications.length, 0)
  tx.commit()
  assert.ok(f.manager.entities.get(id) === entity, 'registered exact staged owner')
  assert.ok(f.ownership.inventoryOwnerRecord(id).entity === entity, 'ownership adopts the exact private owner')
  assert.equal(entity.base.prototype, 3043)
  assert.equal(entity.base.type, 'Container')
  assert.ok(entity.item === undefined, 'Container never receives an Item component')
  assert.deepEqual(entity.components.map((token: any) => token.componentName || token.name).sort(), [
    'Base',
    'Container',
    'Spell',
    'Visual',
  ])
  assert.equal(entity.base.health.points, 117)
  assert.equal(entity.base.health.adjustment, -8)
  assert.equal(entity.base.health.damage, 9)
  assert.equal(entity.base.flags.has('Dynamic'), true)
  assert.equal(entity.base.flags.has('Wading'), false)
  assert.equal(entity.container.flags.has('NeverLocked'), true)
  assert.equal(
    f.manager.dynamicEntities.has(id),
    false,
    'Container native Dynamic flag does not enroll it in the critter/projectile scheduler',
  )
  assert.ok(f.map.getTile(12, 13).Container[id] === entity, 'ground tile receives exact owner')
  assert.equal(f.births.reviewContainer(entity), true)
  member.assertCurrent()
  assert.equal(f.notifications.length, 0)
  tx.flushEffects()
  assert.equal(f.notifications.filter(value => value === api.Manager.ENTITY_CREATED).length, 1)
  const sector = f.map.getSectorFromLocation(entity.base.location)
  sector.entities.delete(id)
  assert.equal(
    f.births.reviewContainer(entity),
    true,
    'source-only review does not demand final sector participant state',
  )
  assert.throws(() => f.births.validateCurrent(), /sector membership/)
  sector.entities.set(id, entity)
  f.births.validateCurrent()
})

test('normal Container birth derives Wading from the branded terrain without changing source flags', async () => {
  const f = await fixture({ terrainMetadata: 2 })
  f.prepare(draft => {
    f.births.create(3023, 'Owned', [12, 13], draft)
  }).commit()
  const entity = owned(f, 'authority:container:1')
  assert.equal(entity.base.flags.has('Wading'), true)
  assert.equal(entity.base.flags.has('Dynamic'), true)
  assert.equal(f.catalog.template.sourceFlags.includes('Wading'), false)
  assert.equal(f.catalog.template.sourceFlags.includes('Dynamic'), false)
  assert.equal(
    f.births.sourceMember(entity).declaration.terrainIdentity,
    f.terrain.terrainAt('Owned', [12, 13]).identity,
  )
})

test('native owner, ordinary item and Gold births share one actual registration and candidate owner inventory', async () => {
  const f = await fixture(),
    prepare = f.manager.prepareStagedEntities.bind(f.manager)
  let batches = 0,
    allocationCount = 0,
    ownerId = '',
    itemId = ''
  f.manager.prepareStagedEntities = (allocations: any[]) => {
    batches++
    allocationCount = allocations.length
    return prepare(allocations)
  }
  const tx = f.prepare(draft => {
    ownerId = f.births.create(3023, 'Owned', [12, 13], draft)
    itemId = f.items.create(10057, 'Owned', [14, 13], draft)
    f.ownership.stageItemInsertion(itemId, ownerId, 17, draft)
    f.gold.adjust('stock', 19, draft, f.invocation)
    assert.equal(f.ownership.itemView(itemId, draft).parent, ownerId)
    assert.deepEqual(f.ownership.inventoryOwnerView(ownerId, draft).entries, [{ id: itemId, slot: 0 }])
    assert.equal(
      f.ownership.findNamedOwnedItem(ownerId, f.ownership.itemView(itemId, draft).entity.base.nameIndex, draft),
      itemId,
    )
    assert.equal(owned(f, ownerId, draft).container.inventory.length, 0)
  })
  assert.equal(batches, 1)
  assert.equal(allocationCount, 3)
  assert.equal(f.manager.entities.size, 2)
  tx.commit()
  assert.deepEqual(owned(f, ownerId).container.inventory, [{ id: itemId, slot: 0 }])
  assert.equal(f.ownership.itemView(itemId).parent, ownerId)
  assert.equal(f.gold.amount('stock'), 19)
  assert.equal(f.ownership.items.has(ownerId), false)
  assert.equal(f.ownership.activeItemRecords().has(ownerId), false)
  assert.deepEqual(f.ownership.checkpointStates().nativeOwners, [{ id: ownerId, destroyed: false }])
})

test('last apply fault revokes owner proofs and restores exact registry, inventories, pools, RNG and saved queue', async () => {
  const f = await fixture(),
    before = f.save(),
    registry = f.manager.entities,
    owners = f.ownership.owners,
    pools = f.pools()
  let entity: any, member: any
  const tx = f.prepare(draft => {
    const id = f.births.create(3023, 'Owned', [12, 13], draft)
    entity = owned(f, id, draft)
    member = f.births.sourceMember(entity)
    const item = f.items.create(10057, 'Owned', [14, 13], draft)
    f.ownership.stageItemInsertion(item, id, 17, draft)
    f.gold.adjust('stock', 13, draft, f.invocation)
    draft.random(1, 100)
    draft.enqueueHostEvent({ kind: 'original-stock-refresh', nativeType: 22, holderId: id }, 1000)
  }, true)
  assert.throws(() => tx.commit(), /last Container participant fault/)
  assert.ok(f.manager.entities === registry, 'fault restores exact Manager registry')
  assert.ok(f.ownership.owners === owners, 'fault restores exact owner map')
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
  assert.equal(f.births.reviewContainer(entity), false)
  assert.throws(() => member.assertCurrent(), /witness|superseded|revoked/)
  f.prepare(draft => {
    assert.equal(f.births.create(3023, 'Owned', [12, 13], draft), 'authority:container:1')
  }).commit()
  assert.throws(() => member.assertCurrent(), /witness|superseded|revoked/)
})

test('loaded prototype extras and source field drift reject creation without mutating the authored source', async () => {
  for (const mutate of [
    (raw: any) => {
      raw.Spell.extraSource = 1
    },
    (raw: any) => {
      raw.Visual.render.color = 123
    },
    (raw: any) => {
      delete raw.Base.blockingMask
    },
  ]) {
    const f = await fixture({ prototype: mutate }),
      before = f.save(),
      pools = f.pools()
    assert.throws(
      () =>
        f.prepare(draft => {
          try {
            f.births.create(3023, 'Owned', [12, 13], draft)
          } catch {}
        }),
      /prototype|source|fields|closure/,
    )
    assert.deepEqual(f.save(), before)
    assert.deepEqual(f.pools(), pools)
    assert.equal(f.notifications.length, 0)
  }
})

test('late inherited source-data and physical Container mutations cannot pass source preflight', async () => {
  for (const kind of [
    'prototype-extra',
    'prototype-value',
    'physical-key',
    'physical-pose',
    'foreign-map-facade',
  ] as const) {
    const f = await fixture(),
      before = f.save(),
      pools = f.pools()
    let entity: any
    const tx = f.prepare(draft => {
      const id = f.births.create(3023, 'Owned', [12, 13], draft)
      entity = owned(f, id, draft)
    })
    const prototype = f.manager.prototypes.get('3043')
    if (kind === 'prototype-extra') prototype.container._originalData.extraInherited = 1
    if (kind === 'prototype-value') prototype.base.health.points = 118
    if (kind === 'physical-key') entity.container.keyId = 91
    if (kind === 'physical-pose') entity.base.location.x = 15
    if (kind === 'foreign-map-facade') entity.map = { ...f.map }
    assert.equal(f.births.reviewContainer(entity), false)
    assert.throws(() => tx.commit(), /source|prototype|fields|identity|baseline/)
    tx.rollback()
    assert.deepEqual(f.pools(), pools)
    assert.deepEqual(f.save(), before)
    assert.equal(f.notifications.length, 0)
  }
})

test('equal-content registry aliases and candidate shadows cannot satisfy source registration proof', async () => {
  const f = await fixture(),
    original = f.manager.prepareStagedEntities.bind(f.manager),
    before = f.save(),
    pools = f.pools()
  f.manager.prepareStagedEntities = (allocations: any[]) => {
    const registration = original(allocations)
    return { ...registration, entityRegistry: new Map(registration.entityRegistry) }
  }
  const tx = f.prepare(draft => {
    f.births.create(3023, 'Owned', [12, 13], draft)
  })
  assert.throws(() => tx.commit(), /registry|superseded|candidate/)
  tx.rollback()
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.pools(), pools)
})

test('rewind empties future owner physical inventory and matching replay reactivates the exact allocation', async () => {
  const f = await fixture()
  let itemId = '',
    ownerId = ''
  f.prepare(draft => {
    itemId = f.items.create(10057, 'Owned', [14, 13], draft)
    f.ownership.stageItemInsertion(itemId, 'stock', 17, draft)
  }).commit()
  const prebirth = f.save()
  f.prepare(draft => {
    ownerId = f.births.create(3023, 'Owned', [12, 13], draft)
    const removal = f.ownership.stageForcedRemoval(itemId, 'stock', draft)
    f.ownership.stageItemInsertion(itemId, ownerId, 17, draft, removal)
  }).commit()
  const entity = owned(f, ownerId),
    record = f.ownership.inventoryOwnerRecord(ownerId),
    pools = f.pools(),
    saved = f.save(),
    member = f.births.sourceMember(entity)
  const rewind = f.restore(prebirth)
  rewind.apply()
  rewind.publish()
  assert.ok(f.manager.entities.get(ownerId) === entity, 'rewind retains exact owner allocation')
  assert.equal(f.births.isActive(ownerId), false)
  assert.ok(
    f.ownership.inventoryOwnerRecord(ownerId) === undefined,
    'inactive future owner leaves active ownership map',
  )
  assert.deepEqual(entity.container.inventory, [])
  assert.equal(entity.container.inventoryIndex, 0)
  assert.deepEqual(f.ownership.nativeOwnerSourceProjection(entity).inventory, [])
  assert.equal(f.ownership.itemView(itemId).parent, 'stock')
  assert.ok(f.map.getTile(12, 13).Container?.[ownerId] === undefined, 'inactive future owner leaves ground tile')
  assert.throws(() => member.assertCurrent(), /superseded/)
  f.prepare(draft => {
    assert.equal(f.births.create(3023, 'Owned', [12, 13], draft), ownerId)
    const removal = f.ownership.stageForcedRemoval(itemId, 'stock', draft)
    f.ownership.stageItemInsertion(itemId, ownerId, 17, draft, removal)
  }).commit()
  assert.ok(owned(f, ownerId) === entity, 'replay restores exact owner allocation')
  assert.ok(f.ownership.inventoryOwnerRecord(ownerId) === record, 'replay restores exact private record')
  assert.deepEqual(f.save(), saved)
  assert.deepEqual(f.pools(), pools)
})

test('a changed replay location leaves the earlier retained owner inactive', async () => {
  const f = await fixture(),
    before = f.save()
  f.prepare(draft => {
    f.births.create(3023, 'Owned', [12, 13], draft)
  }).commit()
  const first = owned(f, 'authority:container:1'),
    rewind = f.restore(before)
  rewind.apply()
  rewind.publish()
  f.prepare(draft => {
    assert.equal(f.births.create(3023, 'Owned', [13, 13], draft), 'authority:container:2')
  }).commit()
  assert.ok(f.manager.entities.get('authority:container:1') === first, 'changed branch retains prior allocation')
  assert.equal(f.births.isActive('authority:container:1'), false)
  assert.deepEqual(
    f.births.checkpoint().births.map((birth: any) => birth.id),
    ['authority:container:2'],
  )
})

test('destroyed empty owners retain exact tombstone allocations through same and fresh restore', async () => {
  const f = await fixture()
  let id = ''
  f.prepare(draft => {
    id = f.births.create(3023, 'Owned', [12, 13], draft)
    f.ownership.stageOwnerDestruction(id, draft)
  }).commit()
  const entity = owned(f, id),
    saved = f.save()
  assert.equal(entity.base.flags.has('Destroyed'), true)
  assert.equal(f.births.sourceMember(entity).active, true)
  assert.deepEqual(f.ownership.nativeContainerState(id), { id, destroyed: true })
  assert.deepEqual(f.ownership.inventoryOwnerView(id).entries, [])
  // This is the retained authority tombstone model. Native normal-query/UI
  // filtering is a separate integration capability, not witnessed here.
  assert.ok(f.map.getTile(12, 13).Container?.[id] === entity, 'active tombstone retains exact raw tile allocation')
  assert.ok(
    f.map.getSectorFromLocation(entity.base.location).entities.get(id) === entity,
    'active tombstone retains exact raw sector allocation',
  )
  const same = f.restore(saved)
  same.apply()
  same.publish()
  assert.ok(owned(f, id) === entity, 'same restore keeps destroyed owner identity')
  assert.deepEqual(f.save(), saved)
  const fresh = await fixture(),
    restored = fresh.restore(saved, true)
  assert.equal(restored.containerResources.allocations.length, 1)
  restored.apply()
  restored.publish()
  assert.deepEqual(fresh.save(), saved)
  assert.ok(owned(fresh, id) !== entity, 'fresh restore uses a distinct allocation')
  assert.equal(owned(fresh, id).base.flags.has('Destroyed'), true)
  assert.deepEqual(fresh.ownership.inventoryOwnerView(id).entries, [])
  assert.ok(
    fresh.map.getTile(12, 13).Container?.[id] === owned(fresh, id),
    'fresh restore retains its exact active tombstone tile allocation',
  )
})

test('owner destruction rejects nonempty owners and leaves the whole real draft poisoned', async () => {
  const f = await fixture(),
    before = f.save(),
    pools = f.pools()
  assert.throws(
    () =>
      f.prepare(draft => {
        const owner = f.births.create(3023, 'Owned', [12, 13], draft),
          item = f.items.create(10057, 'Owned', [14, 13], draft)
        f.ownership.stageItemInsertion(item, owner, 17, draft)
        try {
          f.ownership.stageOwnerDestruction(owner, draft)
        } catch {}
      }),
    /empty|destruction|source/,
  )
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
})

test('fresh mixed restore preserves native owner, native item and generated tokens under one exact final registry', async () => {
  const f = await fixture()
  let id = '',
    item = ''
  f.prepare(draft => {
    id = f.births.create(3023, 'Owned', [12, 13], draft)
    item = f.items.create(10057, 'Owned', [14, 13], draft)
    f.ownership.stageItemInsertion(item, id, 17, draft)
    f.gold.adjust('stock', 23, draft, f.invocation)
  }).commit()
  const saved = f.save(),
    fresh = await fixture(),
    original = fresh.manager.entities,
    restored = fresh.restore(saved, true)
  assert.equal(restored.registration.entities.length, 3)
  assert.ok(fresh.manager.entities === original, 'fresh restore preparation keeps original registry')
  assert.ok(
    restored.item.universe.nativeOwners === restored.container.universe.nativeOwners,
    'item merge preserves native owner token',
  )
  assert.ok(
    restored.currency.universe.nativeOwners === restored.container.universe.nativeOwners,
    'Gold merge preserves native owner token',
  )
  assert.ok(
    restored.currency.universe.nativeItems === restored.item.universe.nativeItems,
    'Gold merge preserves native item token',
  )
  assert.ok(restored.currency.universe.generated === restored.base.generated, 'all merges preserve generated token')
  fresh.births.assertSourceRegistry(restored.currency.universe, restored.registration.entityRegistry)
  assert.throws(
    () => fresh.births.assertSourceRegistry(restored.currency.universe, new Map(restored.registration.entityRegistry)),
    /registry/,
  )
  restored.apply()
  restored.publish()
  assert.deepEqual(fresh.save(), saved)
  assert.equal(fresh.ownership.itemView(item).parent, id)
})

test('malformed owner census, stale terrain and late restore faults cannot publish or retain new allocations', async () => {
  const f = await fixture()
  f.prepare(draft => {
    f.births.create(3023, 'Owned', [12, 13], draft)
  }).commit()
  const saved = f.save()
  const fresh = await fixture(),
    before = fresh.save(),
    registry = fresh.manager.entities,
    pools = fresh.pools(),
    restored = fresh.restore(saved)
  assert.throws(() => restored.apply(true), /last Container restore fault/)
  assert.ok(fresh.manager.entities === registry, 'restore fault returns exact registry')
  assert.deepEqual(fresh.save(), before)
  assert.deepEqual(fresh.pools(), pools)
  assert.equal(fresh.notifications.length, 0)
  for (const mutate of [
    (value: any) => {
      value.containers.births[0].prototypeId++
    },
    (value: any) => {
      value.containers.births[0].permission = true
    },
    (value: any) => {
      value.ownership.nativeOwners = []
    },
    (value: any) => {
      value.ownership.nativeOwners.push({ ...value.ownership.nativeOwners[0] })
    },
    (value: any) => {
      delete value.ownership.nativeOwners
    },
    (value: any) => {
      value.containers.births[0].terrainIdentity = '0'.repeat(64)
    },
  ]) {
    const bad = structuredClone(saved)
    mutate(bad)
    assert.throws(
      () => fresh.births.stageRestore(bad.containers, bad.ownership),
      /checkpoint|declaration|ownership|terrain|census/,
    )
    assert.deepEqual(fresh.save(), before)
    assert.deepEqual(fresh.pools(), pools)
  }
})
