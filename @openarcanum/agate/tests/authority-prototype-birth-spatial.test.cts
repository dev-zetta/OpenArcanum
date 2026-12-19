// SPDX-License-Identifier: GPL-3.0-or-later
// Real creation producers and common drafts over independently authored bytes.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { authorityContainerBirthFixture } =
  require('./fixtures/authority-container-births.cts') as import('./fixtures/authority-container-births.cts').OwnedAuthorityContainerBirthFixtures
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents: `export {default as AuthorityContainerBirths} from './server/authority/AuthorityContainerBirths';
    export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths'; export {default as AuthorityGold} from './server/authority/AuthorityGold';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership'; export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement'; export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export * from './server/authority/OriginalContainerBirthContent'; export * from './server/authority/OriginalInventoryRecipeContent';
    export * from './server/authority/OriginalItemBirthTerrain'; export {default as Manager} from './shared/entity/Manager';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-prototype-birth-spatial.ts',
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
  compiled.filename = __filename
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
function cleanup(cell: { current: any }) {
  return () => {
    const f = cell.current
    cell.current = null
    if (!f) return
    try {
      f.engine.dispose()
      f.gold.clear()
      f.items.clear()
      f.births.clear()
      f.ownership.clear()
      for (const entity of [...f.manager.entities.values()]) f.manager.removeEntity(entity)
    } finally {
      f.source.files.clear()
      f.itemSource.files.clear()
      f.documents.clear()
      f.tiles.clear()
      f.sectors.clear()
      for (const key of Object.keys(f)) delete f[key]
    }
  }
}
async function fixture(t: import('node:test').TestContext) {
  const f = await authorityContainerBirthFixture(api, { terrainMetadata: 2 })
  t.after(cleanup({ current: f }))
  return f
}
const kinds = (plan: any) => plan.operations.map((row: any) => row.kind)
const bits = (row: any) => ({
  dynamic: !!(row.facts.baseFlags & 0x2000),
  wet: !!(row.facts.baseFlags & 0x20000),
  inventory: !!(row.facts.baseFlags & 0x1000),
})
const prefix = ['admit', 'find-attach', 'world-entry', 'facts']
function prepare(f: any, action: (draft: any) => void, fault = false) {
  let captured: any
  const transaction = f.prepare((draft: any) => {
    captured = draft
    action(draft)
  }, fault)
  return { transaction, plan: f.ownership.itemSpatialPlan(captured) }
}

test('normal Item creation emits source Find then Dynamic entry before terrain Wading facts', async t => {
  const f = await fixture(t),
    location: [number, number] = [12, 13],
    source = f.itemCatalog.templates.find((row: any) => row.basicPrototypeId === 10057)
  assert.ok(source)
  const sourceFlags = source.sourceRaw.Base.flags,
    sourceWord = source.fields.FLAGS
  assert.ok(Array.isArray(sourceFlags) && sourceFlags.every(flag => typeof flag === 'string'))
  assert.ok(typeof sourceWord === 'number' && Number.isInteger(sourceWord))
  const originalFlags = [...sourceFlags],
    { transaction, plan } = prepare(f, draft => f.items.create(10057, 'Owned', location, draft))
  assert.deepEqual(kinds(plan), prefix)
  assert.deepEqual(
    plan.operations.map((row: any) => bits(row.to)),
    [
      { dynamic: false, wet: false, inventory: false },
      { dynamic: false, wet: false, inventory: false },
      { dynamic: true, wet: false, inventory: false },
      { dynamic: true, wet: true, inventory: false },
    ],
  )
  assert.equal(
    plan.operations[0].to.facts.baseFlags,
    sourceWord >>> 0,
    'Base source word is used independently of ITEM_FLAGS',
  )
  assert.equal(plan.operations[0].to.parent, null)
  assert.equal(plan.operations[0].actor.base.flags.has('Wading'), true)
  location[0] = 77
  assert.deepEqual(plan.operations[2].loadedAt.location, [12, 13])
  assert.deepEqual(plan.operations[0].to.location, [12, 13])
  assert.deepEqual(source.sourceRaw.Base.flags, originalFlags)
  assert.equal(plan.unavailable.length, 0)
  assert.equal(
    Object.isFrozen(plan.operations[2].loadedAt.location) && Object.isFrozen(plan.operations[0].to.facts),
    true,
  )
  transaction.commit()
  transaction.flushEffects()
  f.items.validateCurrent()
  assert.equal(f.ownership.itemView('authority:item:1').entity === plan.operations[0].actor, true)
})

test('Item and Container producers preserve actual interleaved creation call order in one common draft', async t => {
  const f = await fixture(t),
    { transaction, plan } = prepare(f, draft => {
      f.items.create(10057, 'Owned', [12, 13], draft)
      f.births.create(3023, 'Owned', [12, 13], draft)
      f.items.create(14062, 'Owned', [12, 13], draft)
    })
  assert.deepEqual(kinds(plan), [...prefix, ...prefix, ...prefix])
  assert.deepEqual(
    plan.operations.map((row: any) => row.actor.sourcePath),
    [
      ...Array(4).fill('authority:item:1'),
      ...Array(4).fill('authority:container:1'),
      ...Array(4).fill('authority:item:2'),
    ],
  )
  assert.equal(plan.unavailable.length, 0)
  transaction.commit()
  transaction.flushEffects()
  assert.equal(f.items.checkpoint().births.length, 2)
  assert.equal(f.births.checkpoint().births.length, 1)
})

test('same-draft pickup and drop follow the Item world-entry prefix without changing its captured birth pose', async t => {
  const f = await fixture(t),
    { transaction, plan } = prepare(f, draft => {
      const id = f.items.create(10057, 'Owned', [12, 13], draft)
      f.ownership.stageItemPickup(id, 'stock', draft)
      f.ownership.stageItemInsertion(id, 'stock', 17, draft)
      const removed = f.lifecycle.forceRemove(id, 'stock', draft, f.invocation)
      f.ownership.finishDrop(id, removed, { mapId: 'Owned', location: [9, 10] }, draft)
    })
  assert.deepEqual(kinds(plan), [...prefix, 'pickup', 'held-insert', 'drop'])
  assert.deepEqual(plan.operations[2].loadedAt.location, [12, 13])
  assert.deepEqual(plan.operations[4].from.location, [12, 13])
  assert.deepEqual(plan.operations[4].to.location, [12, 13])
  assert.equal(plan.operations[4].to.parent, 'stock')
  assert.deepEqual(plan.operations[6].to.location, [9, 10])
  assert.equal(plan.operations[6].to.parent, null)
  transaction.commit()
  transaction.flushEffects()
  const actor = f.ownership.itemView('authority:item:1').entity
  assert.deepEqual([actor.base.location.x, actor.base.location.y], [9, 10])
  assert.equal(actor.base.flags.has('Inventory'), false)
})

test('late apply failure retires genuine unpublished resources while the detached prefix remains readable', async t => {
  const f = await fixture(t),
    before = JSON.stringify(f.save()),
    used = f.pools(),
    { transaction, plan } = prepare(f, draft => f.items.create(10057, 'Owned', [12, 13], draft), true),
    actor = plan.operations[0].actor
  assert.throws(() => transaction.commit(), /last Container participant fault/)
  assert.equal(f.manager.entities.has(actor.id), false)
  assert.equal(f.items.reviewItem(actor), false)
  assert.equal(JSON.stringify(f.save()), before)
  assert.deepEqual(f.pools(), used)
  assert.deepEqual(kinds(plan), prefix)
  assert.deepEqual(plan.operations[0].to.location, [12, 13])
})

test('checkpoint rewind restores the creation baseline before a retained Item emits a fresh prefix', async t => {
  const f = await fixture(t),
    baseline = f.save(),
    first = prepare(f, draft => {
      const id = f.items.create(10057, 'Owned', [12, 13], draft)
      f.ownership.stageItemPickup(id, 'stock', draft)
      f.ownership.stageItemInsertion(id, 'stock', 17, draft)
      const token = f.lifecycle.forceRemove(id, 'stock', draft, f.invocation)
      f.ownership.finishDrop(id, token, { mapId: 'Owned', location: [9, 10] }, draft)
    })
  first.transaction.commit()
  first.transaction.flushEffects()
  const actor = f.manager.entities.get('authority:item:1')
  const restore = f.restore(baseline)
  restore.apply()
  restore.publish()
  assert.equal(f.items.sourceMember(actor).active, false)
  assert.deepEqual([actor.base.location.x, actor.base.location.y], [12, 13])
  const second = prepare(f, draft => f.items.create(10057, 'Owned', [12, 13], draft))
  assert.deepEqual(kinds(second.plan), prefix)
  assert.equal(second.plan.operations[0].actor === actor, true)
  assert.equal(second.plan.nonce === first.plan.nonce, false)
  assert.deepEqual(second.plan.operations[2].loadedAt.location, [12, 13])
  second.transaction.commit()
  second.transaction.flushEffects()
  assert.equal(f.items.sourceMember(actor).active, true)
})

test('retained Item replay rejects an unreviewed creation terrain override before publishing any prefix', async t => {
  const f = await fixture(t),
    baseline = f.save(),
    first = prepare(f, draft => f.items.create(10057, 'Owned', [12, 13], draft))
  first.transaction.commit()
  first.transaction.flushEffects()
  const actor = f.manager.entities.get('authority:item:1')
  const restore = f.restore(baseline)
  restore.apply()
  restore.publish()
  actor.terrainWading = false
  let captured: any
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        captured = draft
        f.items.create(10057, 'Owned', [12, 13], draft)
      }),
    /creation spatial baseline/,
  )
  assert.equal(f.items.sourceMember(actor).active, false)
  assert.deepEqual(kinds(f.ownership.itemSpatialPlan(captured)), [])
  assert.equal(f.manager.entities.get(actor.id) === actor, true)
  delete actor.terrainWading
})

test('retained Container replay has the same explicit source-to-world prefix and rejects a changed terrain baseline', async t => {
  const f = await fixture(t),
    baseline = f.save(),
    first = prepare(f, draft => f.births.create(3023, 'Owned', [12, 13], draft))
  first.transaction.commit()
  first.transaction.flushEffects()
  const actor = f.manager.entities.get('authority:container:1')
  const restore = f.restore(baseline)
  restore.apply()
  restore.publish()
  actor.terrainWading = false
  assert.throws(
    () => f.prepare((draft: any) => f.births.create(3023, 'Owned', [12, 13], draft)),
    /creation spatial baseline/,
  )
  delete actor.terrainWading
  const next = prepare(f, draft => f.births.create(3023, 'Owned', [12, 13], draft))
  assert.deepEqual(kinds(next.plan), prefix)
  assert.equal(next.plan.operations[0].actor === actor, true)
  next.transaction.commit()
  next.transaction.flushEffects()
  f.births.validateCurrent()
})
