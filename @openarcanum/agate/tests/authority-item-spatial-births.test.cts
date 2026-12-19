// SPDX-License-Identifier: GPL-3.0-or-later
// Owned byte-backed creation sources, real Manager/ownership/ScriptEngine.
// The rows are data; execution admission belongs to the final-world consumer.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { authorityContainerBirthFixture } =
  require('./fixtures/authority-container-births.cts') as import('./fixtures/authority-container-births.cts').OwnedAuthorityContainerBirthFixtures
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents: `export {default as AuthorityContainerBirths} from './server/authority/AuthorityContainerBirths';
    export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityGold} from './server/authority/AuthorityGold';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export * from './server/authority/AuthorityItemSpatialOperations';
    export * from './server/authority/OriginalContainerBirthContent';
    export * from './server/authority/OriginalInventoryRecipeContent';
    export * from './server/authority/OriginalItemBirthTerrain';
    export {default as Manager} from './shared/entity/Manager';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-spatial-births.ts',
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
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))

function cleanup(t: import('node:test').TestContext, f: any) {
  const cell = { current: f }
  t.after(() => {
    const value = cell.current
    cell.current = null
    if (!value) return
    value.gold.clear()
    value.items.clear()
    value.births.clear()
    value.ownership.clear()
    for (const entity of [...value.manager.entities.values()] as any[]) value.manager.removeEntity(entity)
  })
}
async function fixture(t: import('node:test').TestContext) {
  const f = await authorityContainerBirthFixture(api, { terrainMetadata: 2 })
  cleanup(t, f)
  return f
}
async function nativeGoldFixture(
  t: import('node:test').TestContext,
  hook?: (point: number, item: string, draft: Draft, f: any) => boolean,
) {
  const base = await fixture(t),
    ownership = new api.InventoryOwnership(base.map, base.actor, { getCarryCapacity: () => 1000000 }),
    transactions = new api.AuthorityItemTransactions(ownership, base.manager)
  const births = new api.AuthorityContainerBirths({
    ownership,
    factory: base.manager,
    catalog: base.catalog,
    transactions,
    terrainAt: base.terrain.terrainAt,
  })
  let lifecycle: any, f: any
  const gold = new api.AuthorityGold({
    ownership,
    factory: base.manager,
    transactions,
    existingIds: [],
    recipientIds: [base.actor.sourcePath, 'stock'],
    cacheOwnerIds: [base.actor.sourcePath],
    template: { basicPrototypeId: 9056, prototypeId: 9076, raw: { Base: { prototype: 9076 } } },
    insertionProfile: 'original-grid-v1',
    terrainAt: base.terrain.terrainAt,
    originalGrid: {
      insertionHost(item: string, recipient: string, draft: Draft) {
        const owner = ownership.inventoryOwnerRecord(recipient, draft).entity
        return {
          itemId: item,
          itemType: 'Gold',
          holderType: owner.base.type,
          keyRingPresent: () => false,
          readCurrentWeight: () => 0,
          readIncomingWeight: () => 0,
          readCarryCapacity: () => 1000000,
          readMagicTechComplexity: () => 0,
          readBackgroundId: () => 0,
          findMatchingStack: () => null,
          readEntries: () =>
            ownership.ownedEntries(recipient, draft).map((row: any) => ({
              id: row.id,
              inventoryLocation: ownership.itemView(row.id, draft).invLocation,
              footprint: () => ({ columns: 1, rows: 1 }),
            })),
          readIncomingFootprint: () => ({ columns: 1, rows: 1 }),
        }
      },
      validateOwnership() {},
      stageNpcCheckWield() {},
    },
    lifecycle: () => lifecycle,
    invokeHook(point: number, item: string, _triggerer: string, _extra: string | null, draft: Draft) {
      return hook?.(point, item, draft, f) ?? true
    },
  })
  lifecycle = new api.AuthorityItemLifecycle({
    ownership,
    reviewItem: (entity: any) => gold.reviewGold(entity),
    invokeHook: () => true,
    stageNpcCheckWield() {},
  })
  const engine = new api.ScriptEngine({
    resolver: { contentIdentity: 'owned-spatial-gold', resolve() {} },
    host: {
      getObject(id: string, draft?: Draft) {
        const view = ownership.itemView(id, draft),
          owner = ownership.inventoryOwnerRecord(id, draft)
        const entity = view?.entity ?? owner?.entity ?? (id === '0' ? base.actor : null)
        return entity
          ? {
              id,
              type: entity.base.type,
              prototype: entity.base.prototype,
              location: view?.location ?? [entity.base.location.x, entity.base.location.y],
            }
          : null
      },
      currency: gold,
      items: lifecycle,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      finalizeDraft(draft: Draft) {
        transactions.finalizeDraft(draft)
        ownership.finalizeDraft(draft)
      },
    },
  })
  f = {
    ...base,
    ownership,
    transactions,
    births,
    gold,
    lifecycle,
    engine,
    prepare(action: (draft: Draft) => void) {
      return engine.prepareDraft(action)
    },
  }
  t.after(() => {
    gold.clear()
    births.clear()
    ownership.clear()
  })
  return f
}
const kinds = (plan: any) => plan.operations.map((row: any) => row.kind)
const flags = (row: any) => ({
  dynamic: !!(row.facts.baseFlags & 0x2000),
  wet: !!(row.facts.baseFlags & 0x20000),
  inventory: !!(row.facts.baseFlags & 0x1000),
})

test('Container creation separates source Find, Dynamic entry and later wet facts with copied requested coordinates', async t => {
  const f = await fixture(t),
    sourceFlags = [...f.catalog.template.sourceFlags],
    point: [number, number] = [12, 13]
  let draft!: Draft
  const tx = f.prepare((value: Draft) => {
    draft = value
    f.births.create(3023, 'Owned', point, value)
  })
  const plan = f.ownership.itemSpatialPlan(draft)
  assert.deepEqual(kinds(plan), ['admit', 'find-attach', 'world-entry', 'facts'])
  assert.deepEqual(
    plan.operations.map((row: any) => flags(row.to)),
    [
      { dynamic: false, wet: false, inventory: false },
      { dynamic: false, wet: false, inventory: false },
      { dynamic: true, wet: false, inventory: false },
      { dynamic: true, wet: true, inventory: false },
    ],
  )
  point[0] = 77
  assert.deepEqual(plan.operations[2].loadedAt.location, [12, 13])
  assert.deepEqual(plan.operations[0].to.location, [12, 13])
  assert.equal(
    plan.operations.every((row: any) => row.actor === plan.operations[0].actor),
    true,
  )
  assert.equal(
    Object.isFrozen(plan.operations[2].loadedAt) && Object.isFrozen(plan.operations[2].loadedAt.location),
    true,
  )
  assert.equal(Object.isFrozen(plan.operations[0].actor), false)
  assert.deepEqual([...f.catalog.template.sourceFlags], sourceFlags)
  tx.commit()
  tx.flushEffects()
  assert.equal(f.ownership.inventoryOwnerRecord('authority:container:1').entity.base.flags.has('Wading'), true)
})

test('native Gold birth and pickup share the sequence with a Container and nested drop inside Insert21', async t => {
  const f = await nativeGoldFixture(t, (point, id, draft, current) => {
    if (point === 21) {
      current.births.create(3023, 'Owned', [12, 13], draft)
      const removal = current.lifecycle.forceRemove(id, current.actor.sourcePath, draft, current.invocation)
      current.ownership.finishDrop(
        id,
        removal,
        { mapId: 'Owned', location: [current.actor.base.location.x, current.actor.base.location.y] },
        draft,
      )
    }
    return true
  })
  let draft!: Draft
  const tx = f.prepare((value: Draft) => {
    draft = value
    f.gold.adjust(f.actor.sourcePath, 7, value, f.invocation)
  })
  const plan = f.ownership.itemSpatialPlan(draft)
  assert.deepEqual(kinds(plan), [
    'admit',
    'find-attach',
    'world-entry',
    'facts',
    'pickup',
    'held-insert',
    'admit',
    'find-attach',
    'world-entry',
    'facts',
    'drop',
  ])
  assert.deepEqual(
    plan.operations.map((row: any) => row.actor.sourcePath),
    [...Array(6).fill('authority:gold:1'), ...Array(4).fill('authority:container:1'), 'authority:gold:1'],
  )
  assert.equal(plan.operations[4].from.parent, null)
  assert.equal(plan.operations[4].to.parent, f.actor.sourcePath)
  assert.equal(plan.operations[5].from.parent, f.actor.sourcePath)
  assert.equal(plan.operations[10].from.parent, f.actor.sourcePath)
  assert.deepEqual(plan.operations[4].from.location, plan.operations[4].to.location)
  assert.deepEqual(plan.operations[4].from.offset, plan.operations[4].to.offset)
  assert.equal(plan.unavailable.length, 0)
  tx.commit()
  tx.flushEffects()
  f.gold.validateCurrent()
  assert.equal(f.ownership.itemView('authority:gold:1').parent, null)
})

test('a vetoed native Gold Get4 has no fabricated pickup or held insertion and publishes no allocation', async t => {
  const f = await nativeGoldFixture(t, point => point !== 4),
    before = f.manager.entities.size
  let draft!: Draft
  assert.throws(
    () =>
      f.prepare((value: Draft) => {
        draft = value
        f.gold.adjust(f.actor.sourcePath, 7, value, f.invocation)
      }),
    /vetoed/,
  )
  assert.deepEqual(kinds(f.ownership.itemSpatialPlan(draft)), ['admit', 'find-attach', 'world-entry', 'facts'])
  assert.equal(f.manager.entities.size, before)
  assert.equal(f.gold.checkpoint().births.length, 0)
})

test('a late native Gold apply fault rolls back real allocation and ownership without changing captured prefix data', async t => {
  const f = await nativeGoldFixture(t),
    before = f.manager.entities.size
  let draft!: Draft
  const tx = f.prepare((value: Draft) => {
    draft = value
    f.gold.adjust(f.actor.sourcePath, 7, value, f.invocation)
    value.enlist({
      apply() {
        throw Error('owned late spatial fault')
      },
      rollback() {},
    })
  })
  const plan = f.ownership.itemSpatialPlan(draft),
    expected = kinds(plan)
  assert.throws(() => tx.commit(), /owned late spatial fault/)
  assert.equal(f.manager.entities.size, before)
  assert.equal(f.gold.checkpoint().births.length, 0)
  assert.deepEqual(kinds(plan), expected)
  assert.deepEqual(expected, ['admit', 'find-attach', 'world-entry', 'facts', 'pickup', 'held-insert'])
})

test('a genuine retained Container replay emits a new ordered admission of the same allocation', async t => {
  const f = await fixture(t),
    initial = f.save()
  let firstDraft!: Draft, secondDraft!: Draft
  const firstTx = f.prepare((draft: Draft) => {
    firstDraft = draft
    f.births.create(3023, 'Owned', [12, 13], draft)
  })
  firstTx.commit()
  firstTx.flushEffects()
  const first = f.ownership.itemSpatialPlan(firstDraft),
    actor = first.operations[0].actor
  const rewind = f.restore(initial)
  rewind.apply()
  rewind.publish()
  const tx = f.prepare((draft: Draft) => {
    secondDraft = draft
    f.births.create(3023, 'Owned', [12, 13], draft)
  })
  const second = f.ownership.itemSpatialPlan(secondDraft)
  assert.deepEqual(kinds(second), ['admit', 'find-attach', 'world-entry', 'facts'])
  assert.equal(second.operations[0].actor === actor, true)
  assert.equal(second.nonce === first.nonce, false)
  tx.commit()
  tx.flushEffects()
  f.births.validateCurrent()
})

async function groundFixture(t: import('node:test').TestContext, callback?: (plan: any, entity: any) => any) {
  const f = await fixture(t),
    raw = {
      Base: { type: 'Generic', prototype: 910001, location: [6, 6], offset: [7, -4], flags: ['NoBlock'] },
      Item: {
        parent: null,
        invLocation: 0,
        groundTransferSupported: true,
        flags: [],
        weight: 1,
        magicWeightAdj: 0,
        magicTechComplexity: 0,
      },
      Generic: { flags: [] },
      Visual: {
        classes: {
          current: {
            type: 'Item',
            category: 'Generic',
            subcat: 'Base',
            number: 1,
            display: 'Ground',
            stage: 'North',
            frame: 0,
          },
        },
      },
    }
  f.documents.set('910001', raw)
  await f.manager.loadPrototype('910001', '910001')
  const entity = await f.manager.newEntity('loose', { Base: { prototype: 910001 }, Item: { parent: null } })
  entity.sourcePath = 'loose'
  entity.map = f.map
  f.map.getTile(6, 6).Generic = { [entity.id]: entity }
  f.map.getSectorFromLocation(entity.base.location).entities.set(entity.id, entity)
  const plans: any[] = [],
    ownership = new api.InventoryOwnership(f.map, f.actor, {
      getCarryCapacity: () => 1000000,
      prepareGroundReferences(plan: any) {
        plans.push(plan)
        return callback?.(plan, entity) ?? { apply() {}, rollback() {} }
      },
    })
  const movePc = (x: number, y: number) => {
    delete f.map.getTile(f.actor.base.location.x, f.actor.base.location.y).Pc[f.actor.id]
    f.actor.base.location.x = x
    f.actor.base.location.y = y
    ;(f.map.getTile(x, y).Pc ||= {})[f.actor.id] = f.actor
  }
  t.after(() => ownership.clear())
  return { ...f, ownership, entity, plans, movePc }
}

test('direct pickup preserves current LOCATION/map/offset and a later held pose survives same and fresh restore', async t => {
  const f = await groundFixture(t),
    sourceFlags = [...f.entity.base.flags]
  assert.equal(f.ownership.pickup('loose').code, undefined)
  assert.deepEqual(kinds(f.plans[0]), ['pickup', 'held-insert'])
  assert.deepEqual(f.plans[0].operations[0].to.location, [6, 6])
  assert.deepEqual(
    [f.entity.base.location.x, f.entity.base.location.y, f.entity.base.offset.x, f.entity.base.offset.y],
    [6, 6, 7, -4],
  )
  f.movePc(12, 13)
  assert.equal(f.ownership.drop('loose').code, undefined)
  assert.deepEqual(kinds(f.plans[1]), ['drop'])
  assert.deepEqual(f.plans[1].operations[0].to.offset, [0, 0])
  assert.equal(f.ownership.pickup('loose').code, undefined)
  assert.deepEqual(f.plans[2].operations[0].from.location, [12, 13])
  assert.deepEqual(f.plans[2].operations[0].to.location, [12, 13])
  const saved = f.ownership.checkpointStates(),
    row = saved.items.find((item: any) => item.id === 'loose')
  assert.deepEqual(row.nativePose, { mapId: 'Owned', location: [12, 13], offset: [0, 0] })
  assert.equal(row.parent, f.actor.sourcePath)
  assert.equal(row.groundLocation, null)
  const same = f.ownership.validateCheckpoint(saved)
  same.apply()
  same.rollback()
  const fresh = await groundFixture(t),
    restore = fresh.ownership.validateCheckpoint(saved)
  restore.apply()
  fresh.ownership.validateCurrent()
  assert.deepEqual(
    [
      fresh.entity.base.location.x,
      fresh.entity.base.location.y,
      fresh.entity.base.offset.x,
      fresh.entity.base.offset.y,
    ],
    [12, 13, 0, 0],
  )
  assert.deepEqual([...f.entity.base.flags], sourceFlags)
  assert.deepEqual([...fresh.entity.base.flags], sourceFlags)
  const forged = structuredClone(saved)
  forged.items[0].nativePose.location = [10, 11]
  forged.items[0].groundLocation = [12, 13]
  forged.items[0].parent = null
  forged.owners.find((owner: any) => owner.id === f.actor.sourcePath).items = []
  forged.owners.find((owner: any) => owner.id === f.actor.sourcePath).inventoryIndex = 0
  assert.throws(() => fresh.ownership.validateCheckpoint(forged), /pose differs/)
})

test('direct reference rollback precedes physical undo and its captured plan is independent of later commands', async t => {
  const steps: string[] = []
  let fail = true
  const f = await groundFixture(t, (plan, entity) => ({
    preflightApply() {
      steps.push('preflight')
      assert.equal(entity.ground, true)
    },
    apply() {
      steps.push('apply')
      assert.equal(entity.ground, false)
    },
    preflightRollback() {
      steps.push('undo-preflight')
      assert.equal(entity.ground, false)
    },
    rollback() {
      steps.push('undo')
      assert.equal(entity.ground, false)
    },
    publish() {
      steps.push('publish')
    },
    discard() {
      steps.push('discard')
      assert.equal(Object.isFrozen(plan), true)
    },
  }))
  const validate = f.ownership.validateCurrent.bind(f.ownership)
  f.ownership.validateCurrent = () => {
    if (fail && steps.includes('apply')) {
      fail = false
      throw Error('owned late validation')
    }
    return validate()
  }
  assert.equal(f.ownership.pickup('loose').code, 'INVENTORY_UNAVAILABLE')
  assert.equal(f.entity.ground, true)
  assert.equal(f.entity.item.parent, null)
  assert.deepEqual(steps, ['preflight', 'apply', 'undo-preflight', 'undo', 'discard'])
  const retained = f.plans[0]
  f.ownership.validateCurrent = validate
  assert.equal(f.ownership.pickup('loose').code, undefined)
  assert.deepEqual(kinds(retained), ['pickup', 'held-insert'])
  assert.equal(retained.nonce === f.plans[1].nonce, false)
})

test('a partially applied reference composition is rolled back before physical pickup is undone', async t => {
  let installed = false
  const steps: string[] = []
  const f = await groundFixture(t, (_plan, entity) => ({
    apply() {
      installed = true
      steps.push('reference-installed')
      assert.equal(entity.ground, false)
      throw Error('later link apply fault')
    },
    preflightRollback() {
      throw Error('completed-apply preflight is not a partial rollback')
    },
    rollback() {
      assert.equal(entity.ground, false)
      steps.push('reference-undone')
      installed = false
    },
    discard() {
      assert.equal(installed, false)
      steps.push('discard')
    },
  }))
  assert.equal(f.ownership.pickup('loose').code, 'INVENTORY_UNAVAILABLE')
  assert.deepEqual(steps, ['reference-installed', 'reference-undone', 'discard'])
  assert.equal(f.entity.ground, true)
  assert.equal(f.entity.item.parent, null)
  assert.deepEqual(
    [f.entity.base.location.x, f.entity.base.location.y, f.entity.base.offset.x, f.entity.base.offset.y],
    [6, 6, 7, -4],
  )
  f.ownership.validateCurrent()
})

test('a sticky partial reference cleanup fault blocks physical undo and retains all failure causes', async t => {
  let installed = false
  const f = await groundFixture(t, (_plan, entity) => ({
    apply() {
      installed = true
      throw Error('later links failed')
    },
    rollback() {
      assert.equal(entity.ground, false)
      throw Error('sticky reference cleanup')
    },
    discard() {
      if (installed) throw Error('cannot discard installed reference')
    },
  }))
  let failure: any
  try {
    f.ownership.pickup('loose')
  } catch (error) {
    failure = error
  }
  assert.equal(failure instanceof AggregateError, true)
  const messages = (error: any): string[] => [
    error.message,
    ...(error instanceof AggregateError ? error.errors.flatMap(messages) : []),
  ]
  assert.deepEqual(
    messages(failure).filter((message: string) =>
      ['later links failed', 'sticky reference cleanup', 'cannot discard installed reference'].includes(message),
    ),
    ['later links failed', 'sticky reference cleanup', 'cannot discard installed reference'],
  )
  assert.equal(f.entity.ground, false)
  assert.equal(f.entity.item.parent, f.actor.sourcePath)
})

test('the lifecycle copier preserves an explicit loaded target and rejects accessor/proxy operation data', async t => {
  const f = await fixture(t),
    actor = f.actor,
    state = api.captureAuthorityItemSpatialState(actor, {
      map: f.map,
      location: [5, 6],
      offset: [0, 0],
      parent: null,
      inventory: false,
      destroyed: false,
      off: false,
    })
  const target = { map: f.map, location: [12, 13] },
    input = { kind: 'world-entry', actor, from: state, to: state, loadedAt: target }
  const copied = api.copyAuthorityItemSpatialOperation(input)
  target.location[0] = 99
  assert.deepEqual(copied.loadedAt.location, [12, 13])
  assert.deepEqual(copied.to.location, [5, 6])
  assert.equal(copied.loadedAt.map === f.map, true)
  let touched = false
  assert.throws(
    () =>
      api.copyAuthorityItemSpatialOperation(
        new Proxy(input, {
          get() {
            touched = true
            throw Error('proxy trap')
          },
        }),
      ),
    /operation shape/,
  )
  assert.equal(touched, false)
  assert.throws(
    () => api.copyAuthorityItemSpatialOperation({ kind: 'admit', actor, from: state, to: state }),
    /operation shape/,
  )
  assert.throws(
    () => api.copyAuthorityItemSpatialOperation({ ...input, loadedAt: { map: f.map, location: [0x80000000, 0] } }),
    /signed32/,
  )
})

module.exports = {}
