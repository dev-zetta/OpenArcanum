// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { nativeContainerInventoryFixture } =
  require('./fixtures/native-container-inventory-world.cts') as import('./fixtures/native-container-inventory-world.cts').NativeContainerInventoryFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as AuthorityNativeContainerInventory} from './@openarcanum/agate/src/server/authority/AuthorityNativeContainerInventory';
    export {default as AuthorityContainerBirths} from './@openarcanum/agate/src/server/authority/AuthorityContainerBirths';
    export {default as AuthorityItemTransactions} from './@openarcanum/agate/src/server/authority/AuthorityItemTransactions';
    export * from './@openarcanum/agate/src/server/authority/OriginalContainerBirthContent';
    export {default as OriginalMerchantInventoryHost} from './@openarcanum/agate/src/server/authority/OriginalMerchantInventoryHost';
    export * from './@openarcanum/agate/src/server/authority/OriginalMerchantInventoryContent';
    export * from './@openarcanum/agate/src/server/authority/OriginalGenerators';
    export * from './@openarcanum/agate/src/server/authority/OriginalInventorySources';
    export * from './@openarcanum/agate/src/server/authority/OriginalStartup';
    export {originalStartingInventoryEcsItemMatches} from './@openarcanum/agate/src/server/authority/OriginalStartingInventoryEcs';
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
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

const fixture = (t: import('node:test').TestContext) =>
  nativeContainerInventoryFixture(api, t, { nativeItems: true, stockRecipient: true })
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
function createContainer(f: any): string {
  let id = ''
  commit(
    f.prepare((draft: any) => {
      id = f.containers.create(3023, 'Owned', [12, 13], draft)
    }),
  )
  return id
}

test('native Container inventory requires genuine same-world services and captured source readers', async t => {
  const f = await fixture(t),
    foreign = await fixture(t)
  assert.throws(
    () =>
      new api.AuthorityNativeContainerInventory({
        ownership: f.ownership,
        containers: foreign.containers,
        merchant: f.host,
      }),
    /foreign|uncaptured/,
  )
  assert.throws(
    () =>
      new api.AuthorityNativeContainerInventory({
        ownership: f.ownership,
        containers: f.containers,
        merchant: Object.create(api.OriginalMerchantInventoryHost.prototype),
      }),
    /expired|world/,
  )
  const current = api.OriginalMerchantInventoryHost.prototype.nativeInventorySource.call(f.host, f.item(1))
  assert.deepEqual(current.footprint, { columns: 2, rows: 2 })
  const itemFlags = f.content.fixedItems[1].fields.ITEM_FLAGS
  assert(typeof itemFlags === 'number')
  assert.deepEqual(api.OriginalMerchantInventoryHost.prototype.itemDecaySource.call(f.host, f.item(1)), {
    itemFlags: itemFlags >>> 0,
  })
  const tx = f.prepare((draft: any) => {
    const owner = f.containers.create(3023, 'Owned', [12, 13], draft),
      item = f.itemBirths.create(10057, 'Owned', [70, 71], draft)
    const host = f.containerInventory.nativeItemInsertionHost(item, owner, draft)
    const saved = {
      barterSource: f.host.barterSource,
      commonSource: f.host.commonSource,
      nativeInventorySource: f.host.nativeInventorySource,
      footprint: f.host.footprint,
    }
    f.host.barterSource =
      f.host.commonSource =
      f.host.nativeInventorySource =
        () => ({ type: 'Food', prototypeId: 10077, footprint: { columns: 1, rows: 1 }, fields: { ITEM_FLAGS: 0 } })
    f.host.footprint = () => ({ columns: 1, rows: 1 })
    try {
      assert.deepEqual(
        host.readIncomingFootprint(),
        { columns: 2, rows: 2 },
        'captured source intake bypasses public and TS-private method shadows',
      )
    } finally {
      for (const key of Object.keys(saved)) f.host[key] = saved[key as keyof typeof saved]
    }
  })
  tx.rollback()
  f.host.disposeItemSpellSources()
  assert.throws(() => f.containerInventory.originalGrid(f.host.originalGrid), /expired/)
})

test('pending Containers use real96-row ART occupancy and preserve source records through publication', async t => {
  const f = await fixture(t),
    initial = f.state(),
    ids: string[] = [],
    locations: number[] = []
  let owner = ''
  const tx = f.prepare((draft: any) => {
    owner = f.containers.create(3023, 'Owned', [12, 13], draft)
    assert.equal(
      f.ownership.inventoryOwnerRecord(owner),
      undefined,
      'unpublished owner is available only in its genuine draft',
    )
    for (let i = 0; i < 31; i++) {
      const id = f.itemBirths.create(10057, 'Owned', [70, 71], draft),
        host = f.containerInventory.nativeItemInsertionHost(id, owner, draft)
      const free = f.containerInventory.freeSlot(id, owner, draft),
        result = api.checkOriginalInventoryInsertion(host)
      assert.equal(result.code, 0)
      assert.equal(result.inventoryLocation, free)
      assert.equal(host.holderType, 'Container')
      assert.throws(() => host.readCurrentWeight(), /does not read/)
      assert.throws(() => host.readCarryCapacity(), /does not read/)
      f.ownership.stageItemPickup(id, owner, draft)
      f.ownership.stageItemInsertion(id, owner, free, draft)
      ids.push(id)
      locations.push(free)
    }
    assert.equal(locations[30], 120, 'the thirty-first2x2 source icon enters row12, beyond a critter grid')
    assert.equal(f.ownership.inventoryOwnerView(owner, draft).entries.length, 31)
  })
  assert.deepEqual(f.state(), initial)
  commit(tx)
  assert.equal(f.ownership.inventoryOwnerView(owner).inventoryIndex, 31)
  assert.equal(f.ownership.itemView(ids[30]).invLocation, 120)
  f.grid.validateOwnership(f.ownership.checkpointStates(), f.ownership.items, f.ownership.owners)
})

test('native Gold matching remains fresh and freeSlot does not use the matching-stack shortcut', async t => {
  const f = await fixture(t),
    owner = createContainer(f),
    incoming = f.content.initialStockGold.sourceId
  let first = ''
  commit(
    f.prepare((draft: any) => {
      // Preserve the existing fixed initial-Gold owner restriction. These are
      // actual currency operations, not a fabricated source/cache or quantity.
      f.gold.adjust(f.actor.sourcePath, -f.gold.amount(f.actor.sourcePath, draft), draft, f.invocation)
      f.gold.adjust(f.actor.sourcePath, 23, draft, f.invocation)
      first = f.gold.recipientPile(f.actor.sourcePath, draft).id
    }),
  )
  assert.notEqual(first, f.starterGold.sourcePath)
  commit(
    f.prepare((draft: any) => {
      const removal = f.lifecycle.forceRemove(first, f.actor.sourcePath, draft, f.invocation)
      f.gold.insertNativeGold(first, owner, 0, draft, f.invocation, removal)
    }),
  )
  assert.equal(f.ownership.ownedEntries(owner)[0].id, first)
  assert.equal(f.gold.amount(owner), 23)
  const tx = f.prepare((draft: any) => {
    const host = f.grid.insertionHost(incoming, owner, draft)
    assert.equal(host.findMatchingStack(), first)
    assert.equal(
      api.checkOriginalInventoryInsertion(host).inventoryLocation,
      0,
      '66510 permission may use its native matching-stack shortcut',
    )
    assert.equal(
      f.containerInventory.freeSlot(incoming, owner, draft),
      2,
      '664C0 instead searches actual ART occupancy',
    )
    const removal = f.lifecycle.forceRemove(first, owner, draft, f.invocation)
    const target = f.gold.insertNativeGold(first, f.content.stockId, 0, draft, f.invocation, removal)
    assert.equal(target.merged, true)
    assert.equal(
      host.findMatchingStack(),
      null,
      'the retained host rereads the changed same-draft ordered Container list',
    )
  })
  tx.rollback()
  assert.equal(f.ownership.itemView(first).parent, owner)
  assert.equal(f.gold.amount(owner), 23)
})

test('saved native Container inventory requires actual owners, reciprocal records and source ART geometry', async t => {
  const f = await fixture(t),
    owner = createContainer(f)
  let first = '',
    second = ''
  commit(
    f.prepare((draft: any) => {
      for (let i = 0; i < 2; i++) {
        const id = f.itemBirths.create(10057, 'Owned', [70, 71], draft),
          free = f.containerInventory.freeSlot(id, owner, draft)
        f.ownership.stageItemPickup(id, owner, draft)
        f.ownership.stageItemInsertion(id, owner, free, draft)
        if (i === 0) first = id
        else second = id
      }
    }),
  )
  const saved = f.ownership.checkpointStates(),
    ownerMap = new Map(f.ownership.owners)
  f.grid.validateOwnership(saved, f.ownership.items, ownerMap)
  assert.throws(() => f.grid.validateOwnership(saved, f.ownership.items), /owner records/)
  const bad = structuredClone(saved)
  bad.items.find((row: any) => row.id === second).inventoryLocation = bad.items.find(
    (row: any) => row.id === first,
  ).inventoryLocation
  assert.throws(() => f.grid.validateOwnership(bad, f.ownership.items, ownerMap), /overlap/)
  const omitted = structuredClone(saved),
    row = omitted.owners.find((row: any) => row.id === owner)
  row.items.splice(0, 1)
  row.items[0].slot = 0
  row.inventoryIndex--
  assert.throws(() => f.grid.validateOwnership(omitted, f.ownership.items, ownerMap), /parent omitted/)
  const record: any = ownerMap.get(owner)
  ownerMap.set(owner, { ...record, component: {} })
  assert.throws(() => f.grid.validateOwnership(saved, f.ownership.items, ownerMap), /source allocation/)
  f.containers.clear()
  assert.throws(() => f.grid.validateOwnership(saved, f.ownership.items, f.ownership.owners), /uncaptured|foreign/)
})

export type {}
