// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalPotionsFixture } =
  require('./fixtures/original-potions.cts') as import('./fixtures/original-potions.cts').OwnedOriginalPotionsFixtures
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalPotionContent';
    export {default as OriginalPotionInventoryProfile,assertOriginalPotionInventoryProfile} from './server/authority/OriginalPotionInventoryProfile';
    export {default as Manager} from './shared/entity/Manager'; export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthorityWholeItemTransfer} from './server/authority/AuthorityWholeItemTransfer';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export {checkOriginalInventoryInsertion} from './server/trade/OriginalInventoryGrid';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-potion-profile.ts',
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
/** Mixed list fixture: real source-reviewed Food plus independently authored
 * Generic allocations. The 1x1 geometry is explicit owned fixture policy. */
async function mixed(held = false, immutableFirst = false) {
  const source = originalPotionsFixture(api, { held }),
    content = await source.load(),
    raw = await source.instantiate(content)
  raw.profile.dispose()
  raw.ownership.clear()
  const gear = new Map<string, any>(),
    cells = new Map<string, number>()
  raw.prototypeDocuments.set('900003', {
    Base: { type: 'Generic', prototype: 900003, location: [10, 11], offset: [0, 0], flags: ['Inventory'] },
    Item: {
      flags: [],
      weight: 1,
      magicWeightAdj: 0,
      magicTechComplexity: 0,
      invLocation: 20,
      parent: raw.container.sourcePath,
    },
  })
  await raw.manager.loadPrototype('900003', '900003')
  if (immutableFirst) {
    raw.prototypeDocuments.set('900004', {
      Base: { type: 'Ammo', prototype: 900004, location: [10, 11], offset: [0, 0], flags: ['Inventory'] },
      Item: {
        flags: [],
        weight: 1,
        magicWeightAdj: 0,
        magicTechComplexity: 0,
        invLocation: 20,
        parent: raw.container.sourcePath,
      },
      Ammo: { quantity: 1, flags: [] },
    })
    await raw.manager.loadPrototype('900004', '900004')
  }
  for (let index = 0; index < 4; index++) {
    const id = `Owned/gear-${index}.json`,
      cell = 20 + index
    const entity = await raw.manager.newEntity(`gear:${index}`, {
      Base: { prototype: immutableFirst && index === 0 ? 900004 : 900003 },
      Item: { parent: raw.container.sourcePath, invLocation: cell },
    })
    entity.sourcePath = id
    entity.map = raw.map
    raw.entities.set(id, entity)
    gear.set(id, entity)
    cells.set(id, cell)
  }
  raw.container.container.inventory = [...gear.keys()].map((id, index) => ({ id, slot: index * 2 + 1 }))
  raw.container.container.inventoryIndex = gear.size
  const ownership = new api.InventoryOwnership(raw.map, raw.player, {
    getCarryCapacity: () => 1000,
    canTakeFrom: () => true,
  })
  const transactions = new api.AuthorityItemTransactions(ownership, raw.manager)
  const own = (entity: any) => {
    assert.equal(gear.get(entity.sourcePath) === entity, true)
    return cells.get(entity.sourcePath)!
  }
  const profile = new api.OriginalPotionInventoryProfile(content, {
    manager: raw.manager,
    entities: raw.entities,
    ownership,
    actorId: source.actorId,
    transactions,
    carryCapacity: () => 1000,
    backgroundId: () => 0,
    fallbackWeight(entity: any) {
      own(entity)
      return 1
    },
    fallbackFootprint(entity: any) {
      own(entity)
      return { columns: 1, rows: 1 }
    },
  })
  ownership.bindNativeItemProfile(
    (entity: any) => profile.reviewNativeItem(entity),
    (entity: any) => profile.weight(entity),
  )
  ownership.bindIdentificationProfile((entity: any) => profile.source(entity)?.sourceFlags ?? null)
  ownership.bindOriginalItemGrid(
    (entity: any) => profile.inventoryLocation(entity) ?? own(entity),
    (saved: any, records: any, owners: any) => profile.validateOwnership(saved, records, owners),
  )
  const lifecycle = new api.AuthorityItemLifecycle({
    ownership,
    reviewItem: (entity: any) => profile.reviewNativeItem(entity),
    invokeHook() {
      return true
    },
  })
  const engine = new api.ScriptEngine({
    resolver: {
      contentIdentity: content.identity,
      resolve() {
        return undefined
      },
    },
    host: {
      getObject(id: string, draft?: Draft) {
        const view = ownership.itemView(id, draft),
          entity = view?.entity ?? (id === '0' || id === source.actorId ? raw.player : raw.entities.get(id))
        return entity
          ? {
              id,
              type: entity.base.type,
              prototype: entity.base.prototype,
              location: view?.location ?? [entity.base.location.x, entity.base.location.y],
            }
          : null
      },
      isOff: () => false,
      prepareObjectWrites(writes: readonly unknown[]) {
        assert.equal(writes.length, 0)
        return { apply() {}, rollback() {} }
      },
      finalizeDraft(draft: Draft) {
        transactions.finalizeDraft(draft)
        ownership.prepareNativeItemDraft(draft, raw.manager.entities)
        ownership.finalizeDraft(draft)
      },
      emitPresentation() {},
    },
  })
  const transfer = new api.AuthorityWholeItemTransfer({
    ownership,
    lifecycle,
    insertionHost: (id: string, recipient: string, draft: Draft) =>
      profile.nativeItemInsertionHost(id, recipient, draft),
    invokeHook() {
      return true
    },
    stageNpcCheckWield() {
      throw Error('No NPC fixture recipient')
    },
    cancelDecay(id: string, draft: Draft) {
      profile.assertHeldNativeItemDecayNoop(id, draft)
    },
    scheduleDecay(id: string, _delayMs: number, draft: Draft) {
      profile.assertHeldNativeItemDecayNoop(id, draft)
    },
  })
  const moveFood = (index: number, recipient = source.actorId, publish = true) => {
    let result: any
    const id = content.items[index]!.id
    const tx = engine.prepareDraft((draft: Draft) => {
      result = transfer.transfer(id, recipient, draft, {
        scriptId: content.script.id,
        attacheeId: id,
        triggererId: '0',
        extraObjectId: '0',
        point: 1,
      })
    })
    assert.equal(result.ok, true)
    tx.commit()
    if (publish) tx.flushEffects()
    return tx
  }
  const pickup = (index: number) => moveFood(index)
  return {
    source,
    content,
    raw,
    ownership,
    profile,
    engine,
    gear,
    pickup,
    moveFood,
    close() {
      engine.dispose()
      profile.dispose()
      ownership.clear()
      gear.clear()
      cells.clear()
      raw.close()
    },
  }
}

test('source Food competes with legacy sparse transfers before later pickup and same/fresh restore', async t => {
  const f = await mixed()
  t.after(() => f.close())
  f.pickup(0)
  f.pickup(1)
  assert.equal(f.ownership.movableCount, 4, 'native Food does not gain legacy transfer permission')
  const taken = f.ownership.takeAll(f.raw.container)
  assert.equal(taken.code, undefined)
  assert.deepEqual(
    taken.result.inventory.items.filter((row: any) => f.gear.has(row.id)).map((row: any) => row.slot),
    [2, 3, 4, 5],
  )
  assert.doesNotThrow(() => f.ownership.checkpointStates(), 'gear slot5 is reachable after two native Food rows')
  f.pickup(2)
  f.pickup(3)
  const saved = f.ownership.checkpointStates(),
    player = saved.owners.find((row: any) => row.id === f.source.actorId)!
  assert.deepEqual(
    player.items.map((row: any) => row.slot),
    [0, 1, 2, 3, 4, 5, 6, 7],
  )
  const forged = structuredClone(saved)
  forged.owners.find((row: any) => row.id === f.source.actorId)!.items.find((row: any) => f.gear.has(row.id))!.slot = 8
  assert.throws(() => f.ownership.validateCheckpoint(forged), /Transferred sparse slot is unreachable/)
  const dense = structuredClone(saved)
  dense.owners.find((row: any) => row.id === f.source.actorId)!.items[0]!.slot = 9
  assert.throws(() => f.ownership.validateCheckpoint(dense), /Native item inventory list is not dense/)
  const same = f.ownership.validateCheckpoint(saved)
  same.apply()
  same.rollback()
  const fresh = await mixed()
  t.after(() => fresh.close())
  fresh.ownership.validateCheckpoint(saved).apply()
  assert.deepEqual(fresh.ownership.checkpointStates(), saved)
  for (const item of fresh.content.items)
    assert.equal(fresh.raw.entities.get(item.id).item.parent, fresh.source.actorId)
})

test('initial native allocations do not reserve immutable slots or enlarge the bound twice', async t => {
  const f = await mixed(true)
  t.after(() => f.close())
  assert.equal(f.ownership.takeAll(f.raw.container).code, undefined)
  const saved = f.ownership.checkpointStates(),
    entries = saved.owners.find((row: any) => row.id === f.source.actorId)!.items
  assert.deepEqual(
    entries.filter((row: any) => f.gear.has(row.id)).map((row: any) => row.slot),
    [4, 5, 6, 7],
  )
  const forged = structuredClone(saved)
  forged.owners.find((row: any) => row.id === f.source.actorId)!.items.find((row: any) => f.gear.has(row.id))!.slot = 8
  assert.throws(() => f.ownership.validateCheckpoint(forged), /Transferred sparse slot is unreachable/)
  const omitted = structuredClone(saved)
  omitted.items.pop()
  assert.throws(() => f.ownership.validateCheckpoint(omitted), /Invalid ownership set/)
})

test('two native Food insertions normalize a sparse four-gear Container before each append and rewind exactly', async t => {
  const f = await mixed()
  t.after(() => f.close())
  f.pickup(0)
  f.pickup(1)
  const before = f.ownership.checkpointStates(),
    grids = [...f.gear.values()].map(entity => entity.item.invLocation)
  f.moveFood(0, f.raw.container.sourcePath)
  assert.deepEqual(
    f.raw.container.container.inventory.map((entry: any) => entry.slot),
    [0, 1, 2, 3, 4],
  )
  const first = f.ownership.checkpointStates()
  f.moveFood(1, f.raw.container.sourcePath)
  assert.deepEqual(
    f.raw.container.container.inventory.map((entry: any) => entry.slot),
    [0, 1, 2, 3, 4, 5],
  )
  assert.deepEqual(
    f.raw.container.container.inventory.slice(-2).map((entry: any) => entry.id),
    f.content.items.slice(0, 2).map((entry: any) => entry.id),
  )
  assert.deepEqual(
    [...f.gear.values()].map(entity => entity.item.invLocation),
    grids,
    'list normalization never rewrites icon cells',
  )
  const saved = f.ownership.checkpointStates(),
    restore = f.ownership.validateCheckpoint(first)
  restore.apply()
  assert.deepEqual(f.ownership.checkpointStates(), first)
  restore.rollback()
  assert.deepEqual(f.ownership.checkpointStates(), saved)
  // Rewind the latest genuine transfer in its own independent fixture, since
  // restoring another snapshot deliberately supersedes the earlier participant.
  const undo = await mixed()
  t.after(() => undo.close())
  undo.pickup(0)
  undo.pickup(1)
  undo.moveFood(0, undo.raw.container.sourcePath)
  const baseline = undo.ownership.checkpointStates(),
    last = undo.moveFood(1, undo.raw.container.sourcePath, false)
  last.rollback()
  assert.deepEqual(undo.ownership.checkpointStates(), baseline)
  assert.equal(before.owners.find((row: any) => row.id === f.raw.container.sourcePath)!.items[0]!.slot, 1)
})

test('Generic Put compacts native Food behind it, and a late validation fault restores both raw lists', async t => {
  const f = await mixed()
  t.after(() => f.close())
  f.pickup(0)
  assert.equal(f.ownership.takeAll(f.raw.container).code, undefined)
  f.pickup(1)
  const id = [...f.gear.keys()][0]!,
    before = f.ownership.checkpointStates(),
    actualInventory = f.ownership.actorInventory.bind(f.ownership)
  let reads = 0
  f.ownership.actorInventory = () =>
    ++reads === 2
      ? { code: 'INVENTORY_UNAVAILABLE', message: 'controlled late inventory validation failure' }
      : actualInventory()
  const failed = f.ownership.put(f.raw.container, id)
  f.ownership.actorInventory = actualInventory
  assert.equal(failed.code, 'INVENTORY_UNAVAILABLE')
  assert.equal(reads, 2)
  assert.deepEqual(f.ownership.checkpointStates(), before)
  const result = f.ownership.put(f.raw.container, id)
  assert.equal(result.code, undefined)
  assert.deepEqual(
    f.raw.player.critter.inventory.map((entry: any) => entry.slot),
    [0, 1, 2, 3, 4],
  )
  assert.equal(f.raw.player.critter.inventory.at(-1).id, f.content.items[1]!.id)
  const after = f.ownership.checkpointStates(),
    restore = f.ownership.validateCheckpoint(before)
  restore.apply()
  assert.deepEqual(f.ownership.checkpointStates(), before)
  restore.rollback()
  assert.deepEqual(f.ownership.checkpointStates(), after)
  assert.equal(f.gear.get(id).item.invLocation, 20)
})

test('native insertion rejects renumbering an unadmitted immutable row without changing either holder', async t => {
  const f = await mixed(false, true)
  t.after(() => f.close())
  f.pickup(0)
  const before = f.ownership.checkpointStates(),
    immutable = [...f.gear.values()][0]!
  assert.equal(f.ownership.items.get(immutable.sourcePath).movable, false)
  assert.throws(
    () => f.moveFood(0, f.raw.container.sourcePath),
    /Native list normalization would move an immutable item/,
  )
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.equal(immutable.item.parent, f.raw.container.sourcePath)
  assert.equal(immutable.item.invLocation, 20)
  assert.deepEqual(
    f.raw.container.container.inventory.map((row: any) => row.slot),
    [1, 3, 5, 7],
  )
})
