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
async function fixture(held = false) {
  const source = originalPotionsFixture(api, { held }),
    content = await source.load(),
    f = await source.instantiate(content),
    id = content.items[0]!.id,
    entity = f.entities.get(id),
    events: any[] = []
  f.enroll()
  const lifecycle = new api.AuthorityItemLifecycle({
    ownership: f.ownership,
    reviewItem: (item: any) => f.profile.reviewNativeItem(item),
    invokeHook(point: number, itemId: string, holderId: string, draft: Draft) {
      events.push({ point, itemId, holderId, parent: f.ownership.itemView(itemId, draft)?.parent })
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
      getObject(objectId: string, draft?: Draft) {
        const view = f.ownership.itemView(objectId, draft),
          actual =
            view?.entity ?? (objectId === '0' || objectId === source.actorId ? f.player : f.entities.get(objectId))
        return actual
          ? {
              id: objectId,
              type: actual.base.type,
              prototype: actual.base.prototype,
              location: view?.location ?? [actual.base.location.x, actual.base.location.y],
            }
          : null
      },
      isOff: () => false,
      prepareObjectWrites(writes: readonly unknown[]) {
        assert.equal(writes.length, 0)
        return { apply() {}, rollback() {} }
      },
      finalizeDraft(draft: Draft) {
        f.transactions.finalizeDraft(draft)
        f.ownership.prepareNativeItemDraft(draft, f.manager.entities)
        f.ownership.finalizeDraft(draft)
      },
      emitPresentation() {},
    },
  })
  const transfer = new api.AuthorityWholeItemTransfer({
    ownership: f.ownership,
    lifecycle,
    insertionHost: (itemId: string, recipientId: string, draft: Draft) =>
      f.profile.nativeItemInsertionHost(itemId, recipientId, draft),
    invokeHook(point: number, itemId: string, triggererId: string, extraId: string | null, draft: Draft) {
      events.push({ point, itemId, triggererId, extraId, parent: f.ownership.itemView(itemId, draft)?.parent })
      return true
    },
    stageNpcCheckWield() {
      throw Error('Owned fixture has no NPC recipient')
    },
    cancelDecay(itemId: string, draft: Draft) {
      f.profile.assertHeldNativeItemDecayNoop(itemId, draft)
      events.push({ cancel: itemId })
    },
    scheduleDecay() {
      throw Error('Ground decay needs a genuine event service')
    },
  })
  const invocation = { scriptId: content.script.id, attacheeId: id, triggererId: '0', extraObjectId: '0', point: 1 },
    close = f.close
  return {
    ...f,
    source,
    content,
    id,
    entity,
    events,
    lifecycle,
    transfer,
    engine,
    invocation,
    close() {
      engine.dispose()
      close()
    },
  }
}
test('real Manager fixed Food profile admits all four genuine initial ground allocations before native enrollment', async t => {
  const source = originalPotionsFixture(api),
    content = await source.load(),
    f = await source.instantiate(content)
  t.after(() => f.close())
  assert.equal(f.ownership.items.has(content.items[0]!.id), false)
  assert.equal(f.profile.source(f.entities.get(content.items[0]!.id))?.complexity, 50)
  f.enroll()
  assert.equal(f.ownership.items.size, 4)
  for (const item of content.items) {
    assert.equal(f.ownership.isNativeItem(item.id), true)
    assert.equal(f.profile.source(f.entities.get(item.id))?.type, 'Food')
  }
  api.assertOriginalPotionInventoryProfile(f.profile, f.ownership)
  assert.throws(
    () => api.assertOriginalPotionInventoryProfile(Object.create(api.OriginalPotionInventoryProfile.prototype)),
    /genuine/,
  )
})
test('native ground pickup retains source pose, runs Get4 before insertion and supports ordinary drop', async t => {
  const f = await fixture()
  t.after(() => f.close())
  let result: any
  const pickup = f.engine.prepareDraft((draft: Draft) => {
    result = f.transfer.transfer(f.id, '16086.json', draft, f.invocation)
  })
  assert.deepEqual(result, { ok: true, source: 'ground', inventoryLocation: 0 })
  pickup.commit()
  pickup.flushEffects()
  assert.equal(f.entity.base.type, 'Food')
  assert.equal(f.entity.item.parent, '16086.json')
  assert.deepEqual([f.entity.base.location.x, f.entity.base.location.y], [12, 10])
  assert.deepEqual([f.entity.base.offset.x, f.entity.base.offset.y], [7, -3])
  assert.deepEqual(
    f.events.filter(row => row.point).map(row => row.point),
    [4, 21],
  )
  assert.equal(f.profile.source(f.entity)?.complexity, 50)
  const beforeDrop = f.ownership.checkpointStates(),
    drop = f.engine.prepareDraft((draft: Draft) => {
      const token = f.lifecycle.forceRemove(f.id, '16086.json', draft, f.invocation)
      f.ownership.finishDrop(f.id, token, { mapId: f.map.id, location: [15, 16] }, draft)
    })
  drop.commit()
  assert.equal(f.entity.item.parent, null)
  assert.deepEqual([f.entity.base.location.x, f.entity.base.location.y], [15, 16])
  assert.deepEqual([f.entity.base.offset.x, f.entity.base.offset.y], [0, 0])
  assert.equal(f.profile.source(f.entity)?.type, 'Food')
  drop.rollback()
  f.profile.assertCurrent(f.id)
  assert.deepEqual(f.ownership.checkpointStates(), beforeDrop)
  // An independent latest transaction proves pickup undo. A newer commit's
  // generation never grants permission to rewind an older published pickup.
  const separate = await fixture()
  t.after(() => separate.close())
  const baseline = separate.ownership.checkpointStates()
  const undo = separate.engine.prepareDraft((draft: Draft) => {
    separate.transfer.transfer(separate.id, '16086.json', draft, separate.invocation)
  })
  undo.commit()
  undo.rollback()
  separate.profile.assertCurrent(separate.id)
  assert.deepEqual(separate.ownership.checkpointStates(), baseline)
})
test('held transfer to an actual Container uses the original ART grid and Remove28 old parent prefix', async t => {
  const f = await fixture(true)
  t.after(() => f.close())
  let result: any
  const tx = f.engine.prepareDraft((draft: Draft) => {
    const host = f.profile.nativeItemInsertionHost(f.id, f.container.sourcePath, draft)
    assert.deepEqual(api.checkOriginalInventoryInsertion(host), { code: 0, inventoryLocation: 0 })
    const removed = f.lifecycle.forceRemove(f.id, '16086.json', draft, f.invocation)
    f.ownership.stageItemInsertion(f.id, f.container.sourcePath, 0, draft, removed)
    result = f.ownership.itemView(f.id, draft)?.parent
  })
  assert.equal(result, f.container.sourcePath)
  tx.commit()
  assert.equal(f.entity.item.parent, f.container.sourcePath)
  assert.equal(f.events[0].point, 28)
  assert.equal(f.events[0].parent, '16086.json')
  f.profile.assertCurrent(f.id)
})
test('held Destroy preserves the captured immutable complexity and Use facts after the item is consumed', async t => {
  const f = await fixture(true)
  t.after(() => f.close())
  const immutable = f.profile.source(f.entity),
    baseline = f.ownership.checkpointStates()
  const tx = f.engine.prepareDraft((draft: Draft) => {
    f.lifecycle.destroy(f.id, draft, f.invocation)
    assert.equal(f.ownership.itemView(f.id, draft)?.destroyed, true)
    assert.equal(f.profile.source(f.entity) === immutable, true)
    assert.equal(f.profile.source(f.entity)?.complexity, 50)
    assert.deepEqual(f.profile.source(f.entity)?.use.counters, [20, 35, 0, 50])
  })
  tx.commit()
  assert.equal(f.ownership.isDestroyed(f.id), true)
  assert.equal(f.entity.item.parent, null)
  assert.equal(f.profile.source(f.entity) === immutable, true)
  assert.deepEqual([f.entity.base.location.x, f.entity.base.location.y], [10, 10])
  assert.deepEqual([f.entity.base.offset.x, f.entity.base.offset.y], [0, 0])
  tx.rollback()
  f.profile.assertCurrent(f.id)
  assert.deepEqual(f.ownership.checkpointStates(), baseline)
})
test('a later participant fault atomically rewinds Food destruction and leaves no source-fact escape', async t => {
  const f = await fixture(true)
  t.after(() => f.close())
  const baseline = f.ownership.checkpointStates(),
    script = f.engine.snapshot()
  const tx = f.engine.prepareDraft((draft: Draft) => {
    f.lifecycle.destroy(f.id, draft, f.invocation)
    draft.enlist({
      apply() {
        throw Error('late owned failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /late owned failure/)
  f.profile.assertCurrent(f.id)
  assert.deepEqual(f.ownership.checkpointStates(), baseline)
  assert.deepEqual(f.engine.snapshot(), script)
  assert.equal(f.ownership.isDestroyed(f.id), false)
})
test('unrelated same-type Food never gains fixed source permission by prototype/path resemblance', async t => {
  const f = await fixture()
  t.after(() => f.close())
  assert.equal(
    f.profile.source({ sourcePath: 'Owned/unadmitted.json', base: { type: 'Food', prototype: 10094 } }),
    null,
  )
  assert.throws(() => f.profile.source({ ...f.entity }), /substituted/)
  assert.throws(
    () =>
      new api.OriginalPotionInventoryProfile(f.content, {
        manager: f.manager,
        entities: f.entities,
        ownership: f.ownership,
        actorId: 'foreign',
        transactions: f.transactions,
      }),
    /same-world/,
  )
})
test('canonical PRO field drift and forged runtime pose/flags/grid fail source review', async t => {
  for (const kind of [
    'complexity',
    'source-prototype',
    'pose',
    'offset',
    'parent',
    'flags',
    'grid',
    'map',
    'canonical-map',
  ] as const) {
    const f = await fixture(true)
    t.after(() => f.close())
    if (kind === 'complexity') f.entity.item.magicTechComplexity++
    if (kind === 'source-prototype') f.manager.prototypes.get('10094').item.weight++
    if (kind === 'pose') f.entity.base.location.x++
    if (kind === 'offset') f.entity.base.offset.y++
    if (kind === 'parent') f.entity.item.parent = f.container.sourcePath
    if (kind === 'flags') f.entity.base.flags.add('Off')
    if (kind === 'grid') f.entity.item.invLocation++
    if (kind === 'map') f.entity.map = { ...f.map }
    if (kind === 'canonical-map') {
      const annex = { ...f.map, id: 'Annex' }
      api.bindAuthorityWorld(
        new Map([
          [f.map.id, f.map],
          ['Annex', annex],
        ]),
        f.map,
      )
      // This is an admitted map of the same genuine world. Only the private
      // ownership pose proves that the allocation has not actually moved.
      f.entity.map = annex
    }
    assert.throws(() => f.profile.assertCurrent(f.id), /Food|projection|prototype|grid|flags|source|allocation/i, kind)
  }
})
test('exact loader document identity rejects an otherwise matching current-value replacement at capture', async t => {
  const f = originalPotionsFixture(api),
    content = await f.load(),
    world = await f.instantiate(content)
  t.after(() => world.close())
  const id = content.items[0]!.id,
    entity = world.entities.get(id),
    file = content.items[0]!.document as Record<string, Record<string, unknown>>
  const source = structuredClone(file)
  source.Item!.weight = 999
  world.manager.removeEntity(entity)
  const replacement = await world.manager.newEntity('potion:0', source)
  replacement.sourcePath = id
  replacement.map = world.map
  replacement.item.weight = 10
  world.entities.set(id, replacement)
  assert.throws(() => new api.OriginalPotionInventoryProfile(content, { ...world, actorId: f.actorId }), /loader-time/)
})
test('held decay proof rejects ground eligibility and junk-pile parents without inventing a timer', async t => {
  const f = await fixture()
  t.after(() => f.close())
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: Draft) => {
        f.profile.prepareHeldDecay(f.id, draft)
      }),
    /candidate Food parent/,
  )
  f.container.base.prototype = 3043
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: Draft) => {
        f.ownership.stageItemPickup(f.id, f.container.sourcePath, draft)
        f.ownership.stageItemInsertion(f.id, f.container.sourcePath, 0, draft)
        f.profile.prepareHeldDecay(f.id, draft)
      }),
    /junk-pile/,
  )
})
test('disposal revokes a retained profile, while source data stays detached and harmless', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const immutable = f.profile.source(f.entity)
  f.profile.dispose()
  assert.throws(() => f.profile.source(f.entity), /retired/)
  assert.equal(immutable?.complexity, 50)
  assert.deepEqual(immutable?.use.counters, [20, 35, 0, 50])
})
test('source instance icon slots remain distinct from PRO default and forged overlapping saved grids reject', async t => {
  const f = await fixture(true)
  t.after(() => f.close())
  const snapshot = f.ownership.checkpointStates()
  assert.deepEqual(
    f.content.items.map((row: any) => f.profile.inventoryLocation(f.entities.get(row.id))),
    [0, 2, 4, 6],
  )
  assert.deepEqual(
    f.content.templates.map((row: any) => row.fields.ITEM_INV_LOCATION),
    [0, 0, 0, 0],
  )
  f.profile.validateOwnership(snapshot, f.ownership.items, f.ownership.owners)
  const changed = structuredClone(snapshot)
  changed.items.find((row: any) => row.id === f.content.items[1].id).inventoryLocation = 0
  assert.throws(() => f.ownership.validateCheckpoint(changed), /overlap/)
})
test('saved Food parent/list reciprocity and complete source rows cannot be omitted', async t => {
  const f = await fixture(true)
  t.after(() => f.close())
  const snapshot = f.ownership.checkpointStates()
  const omitted = structuredClone(snapshot)
  omitted.items.pop()
  assert.throws(() => f.profile.validateOwnership(omitted, f.ownership.items, f.ownership.owners), /omitted/)
  const mismatched = structuredClone(snapshot)
  mismatched.items.find((row: any) => row.id === f.id).parent = f.container.sourcePath
  assert.throws(() => f.profile.validateOwnership(mismatched, f.ownership.items, f.ownership.owners), /reciprocal/)
})
test('same and fresh ownership restore retain source geometry and held native pose', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const pickup = f.engine.prepareDraft((draft: Draft) => {
    f.transfer.transfer(f.id, '16086.json', draft, f.invocation)
  })
  pickup.commit()
  pickup.flushEffects()
  const snapshot = f.ownership.checkpointStates()
  const restored = f.ownership.validateCheckpoint(snapshot)
  restored.apply()
  f.profile.assertCurrent(f.id)
  const fresh = await fixture()
  t.after(() => fresh.close())
  fresh.ownership.validateCheckpoint(snapshot).apply()
  fresh.profile.assertCurrent(fresh.id)
  assert.equal(fresh.entity.item.parent, '16086.json')
  assert.deepEqual([fresh.entity.base.location.x, fresh.entity.base.location.y], [12, 10])
  assert.deepEqual([fresh.entity.base.offset.x, fresh.entity.base.offset.y], [7, -3])
  assert.deepEqual(fresh.ownership.checkpointStates(), snapshot)
})
