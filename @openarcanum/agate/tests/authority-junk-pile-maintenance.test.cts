// SPDX-License-Identifier: GPL-3.0-or-later
// Owned byte-backed world/services; retail and native rendering have separate checks.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { joinedJunkPileFixture } =
  require('./fixtures/joined-junk-pile-world.cts') as import('./fixtures/joined-junk-pile-world.cts').JoinedJunkPileFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const selected = [
    ['Manager', 'shared/entity/Manager'],
    ['GameMap', 'shared/map/GameMap'],
    ['OriginalStartingInventory', 'server/authority/OriginalStartingInventory'],
    ['InventoryOwnership', 'server/authority/InventoryOwnership'],
    ['OriginalMerchantInventoryHost', 'server/authority/OriginalMerchantInventoryHost'],
    ['AuthorityItemTransactions', 'server/authority/AuthorityItemTransactions'],
    ['AuthorityContainerBirths', 'server/authority/AuthorityContainerBirths'],
    ['AuthorityItemBirths', 'server/authority/AuthorityItemBirths'],
    ['AuthorityNativeContainerInventory', 'server/authority/AuthorityNativeContainerInventory'],
    ['AuthorityItemLifecycle', 'server/authority/AuthorityItemLifecycle'],
    ['AuthorityGold', 'server/authority/AuthorityGold'],
    ['AuthorityScripts', 'server/authority/AuthorityScripts'],
    ['AuthorityOriginalItemDecay', 'server/authority/AuthorityOriginalItemDecay'],
    ['AuthorityWholeItemTransfer', 'server/authority/AuthorityWholeItemTransfer'],
    ['AuthorityJunkPileMaintenance', 'server/authority/AuthorityJunkPileMaintenance'],
    ['AuthorityWholeItemDrop', 'server/authority/AuthorityWholeItemDrop'],
    ['References', 'server/authority/AuthorityRuntimeReferences'],
    ['Ground', 'server/authority/AuthoritySourceGroundOrder'],
    ['Spatial', 'server/authority/AuthoritySpatialJournal'],
    ['DraftGround', 'server/authority/AuthorityDraftGroundQueries'],
    ['GoldGround', 'server/authority/AuthorityGoldGroundTransfers'],
  ]
  const exports =
    selected.map(([name, file]) => `export {default as ${name}} from './${file}';`).join('\n') +
    `
    export * from './server/authority/OriginalStartup'; export * from './server/authority/OriginalStartingInventoryEcs';
    export * from './server/authority/OriginalMerchantInventoryContent'; export * from './server/authority/OriginalGenerators';
    export * from './server/authority/OriginalInventorySources'; export * from './server/authority/OriginalContainerBirthContent';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export * from './server/authority/OriginalGroundSources'; export * from './server/authority/OriginalGroundReferences';
    export * from './server/authority/OriginalRuntimeReferences'; export * from './server/authority/AuthorityReferenceUniverse';
    export * from './server/authority/AuthorityEditorSpatialOrder'; export * from './server/authority/AuthorityInitialSpatialOrder';
    export * from './server/authority/AuthorityWorldScope'; export * from './server/authority/AuthorityWorldCommit';
    export {readAuthorityItemFinalCandidate} from './server/authority/AuthorityItemTransactions';
    export {flow,defineScript} from './shared/scripting/ScriptApi';
    export * as objects from './@OBJECTS@'; export * as social from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts';`
  const contents = exports.replace('./@OBJECTS@', '../../asset-converter/lib/src/maps/OriginalObject.cts')
  const result = await build({
    stdin: { contents, resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'owned-joined-junk-pile.ts' },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(code: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

test('joined Gold and ordinary-item collection collapses two genuine pile entries to a ground singleton through the common world commit', async t => {
  const f = await joinedJunkPileFixture(api, t),
    { pileId, ordinary, incoming } = f.makeMixed(),
    beforeAmount = f.gold.amount(f.actor.sourcePath) + f.gold.amount(incoming)
  assert.equal(f.ownership.inventoryOwnerView(pileId).entries.length, 2)
  assert.equal(
    f.containers.sourceMember(f.ownership.inventoryOwnerRecord(pileId).entity).declaration.basicPrototypeId,
    3023,
  )
  f.commit(
    f.prepare((draft: any) => {
      const result = f.gold.transferNativeGold(
        incoming,
        f.actor.sourcePath,
        draft,
        f.invocation,
        f.groundTransfers.decayHost(draft),
      )
      assert.equal(result.ok, true)
      assert.equal(f.ownership.nativeContainerState(pileId, draft).destroyed, true)
      const singleton = f.ownership.itemView(ordinary, draft)
      assert.equal(singleton.parent, null)
      assert.equal(singleton.projectedInventory, false)
      assert.deepEqual(singleton.location, f.at())
      const rows = f.queries.query(f.map.id, f.at(), 0x7fe0, draft)
      assert.equal(
        rows.some((row: any) => row.id === ordinary && row.entity === singleton.entity),
        true,
        'the real draft prefix exposes the redropped ordinary allocation before installation',
      )
      assert.equal(
        f.queries.query(f.map.id, f.at(), 4, draft).some((row: any) => row.id === pileId),
        false,
      )
    }),
  )
  assert.equal(f.gold.amount(f.actor.sourcePath), beforeAmount)
  assert.equal(f.ownership.isDestroyed(incoming), true)
  assert.equal(f.ownership.nativeContainerState(pileId).destroyed, true)
  assert.equal(f.loaded(4).includes(pileId), false)
  assert.equal(f.loaded(0x7fe0).includes(ordinary), true)
  const item = f.ownership.itemView(ordinary)
  assert.equal(item.parent, null)
  assert.deepEqual(item.location, f.at())
  assert.deepEqual([item.entity.base.offset.x, item.entity.base.offset.y], [0, 0])
  assert.equal(f.references.handleFor(item.entity) !== null, true)
  assert.equal(
    f.queue().some((row: any) => row.id === ordinary && row.dueMs === 172800000),
    true,
  )
  const survivor28 = f.trace.findIndex((row: any) => row.point === 28 && row.id === ordinary),
    pile2 = f.trace.findIndex((row: any) => row.point === 2 && row.id === pileId),
    outer28 = f.trace.findIndex((row: any) => row.point === 28 && row.id === incoming),
    outer21 = f.trace.findIndex((row: any, index: number) => index > outer28 && row.point === 21 && row.id === incoming)
  assert.equal(
    survivor28 >= 0 && pile2 > survivor28 && outer28 > pile2 && outer21 > outer28,
    true,
    'survivor Remove28, pile Destroy2, outer Remove28 and outer Insert21 preserve native order',
  )
})

test('Take All survivor permission requires a new actual singleton redrop and expires with its real draft', async t => {
  const f = await joinedJunkPileFixture(api, t),
    { pileId, ordinary, incoming } = f.makeMixed(),
    entity = f.ownership.itemView(ordinary).entity
  f.transfers.bindJunkPiles(f.maintenance)
  assert.throws(() => f.transfers.bindJunkPiles(f.maintenance), /already bound/)
  let ended: any,
    receipt: object | null = null
  const tx = f.prepare((draft: any) => {
    ended = draft
    const before = f.maintenance.singletonRedropStamp(pileId, ordinary, draft)
    assert.equal(before, null)
    assert.throws(
      () => f.maintenance.assertBatchSurvivor(pileId, ordinary, entity, null, draft),
      /no current same-draft singleton redrop/,
    )
    assert.equal(
      f.gold.transferNativeGold(incoming, f.actor.sourcePath, draft, f.invocation, f.groundTransfers.decayHost(draft))
        .ok,
      true,
    )
    receipt = f.maintenance.singletonRedropStamp(pileId, ordinary, draft)
    assert.ok(receipt)
    assert.equal(Object.isFrozen(receipt), true)
    f.maintenance.assertBatchSurvivor(pileId, ordinary, entity, before, draft)
    assert.throws(
      () => f.maintenance.assertBatchSurvivor(pileId, ordinary, entity, receipt, draft),
      /no current same-draft singleton redrop/,
    )
    assert.throws(
      () => f.maintenance.assertBatchSurvivor('foreign-pile', ordinary, entity, null, draft),
      /no current same-draft singleton redrop/,
    )
    assert.throws(
      () => f.maintenance.assertBatchSurvivor(pileId, ordinary, f.actor, null, draft),
      /no current same-draft singleton redrop/,
    )
  })
  f.commit(tx)
  assert.throws(() => f.maintenance.assertBatchSurvivor(pileId, ordinary, entity, null, ended), /draft|transaction/i)
  const later = f.prepare((draft: any) => {
    assert.equal(f.maintenance.singletonRedropStamp(pileId, ordinary, draft), null)
    assert.throws(
      () => f.maintenance.assertBatchSurvivor(pileId, ordinary, entity, receipt, draft),
      /no current same-draft singleton redrop/,
    )
  })
  f.commit(later)
})

test('pile Destroy2 veto lets a real ordinary singleton redrop directly reinsert into the same pile', async t => {
  const f = await joinedJunkPileFixture(api, t),
    { pileId, ordinary, incoming } = f.makeMixed()
  f.bindVeto(pileId)
  const from = f.trace.length
  f.commit(
    f.prepare((draft: any) => {
      assert.equal(
        f.gold.transferNativeGold(incoming, f.actor.sourcePath, draft, f.invocation, f.groundTransfers.decayHost(draft))
          .ok,
        true,
      )
    }),
  )
  assert.equal(f.ownership.nativeContainerState(pileId).destroyed, false)
  assert.deepEqual(
    f.ownership.inventoryOwnerView(pileId).entries.map((row: any) => row.id),
    [ordinary],
  )
  assert.equal(f.ownership.itemView(ordinary).parent, pileId)
  assert.equal(f.loaded(4).includes(pileId), true)
  assert.equal(f.loaded(0x7fe0).includes(ordinary), false)
  const trace = f.trace.slice(from),
    survivor28 = trace.findIndex((row: any) => row.point === 28 && row.id === ordinary),
    pile2 = trace.findIndex((row: any) => row.point === 2 && row.id === pileId),
    reinsert21 = trace.findIndex((row: any) => row.point === 21 && row.id === ordinary),
    outer28 = trace.findIndex((row: any) => row.point === 28 && row.id === incoming),
    outer21 = trace.findIndex((row: any, index: number) => index > outer28 && row.point === 21 && row.id === incoming)
  assert.equal(
    survivor28 >= 0 && pile2 > survivor28 && reinsert21 > pile2 && outer28 > reinsert21 && outer21 > outer28,
    true,
  )
  assert.equal(
    trace.some((row: any) => row.point === 4 && row.id === ordinary),
    false,
    'direct66640 redrop does not invent a second Get4',
  )
})

test('genuine Destroy2 veto reinserts the singleton into the retained pile and later permits a vetoed empty pile', async t => {
  const f = await joinedJunkPileFixture(api, t),
    { pileId, ordinary, incoming } = f.makeMixed()
  f.bindVeto(pileId)
  const traceAt = f.trace.length
  f.commit(
    f.prepare((draft: any) => {
      assert.equal(f.transfers.transfer(ordinary, f.actor.sourcePath, draft, f.invocation).ok, true)
      const entries = f.ownership.inventoryOwnerView(pileId, draft).entries
      assert.deepEqual(
        entries.map((row: any) => row.id),
        [incoming],
      )
      assert.equal(f.ownership.itemView(incoming, draft).parent, pileId)
      assert.equal(f.ownership.nativeContainerState(pileId, draft).destroyed, false)
    }),
  )
  assert.equal(f.loaded(4).includes(pileId), true)
  assert.equal(f.loaded(0x7fe0).includes(incoming), false)
  assert.equal(f.ownership.itemView(ordinary).parent, f.actor.sourcePath)
  const trace = f.trace.slice(traceAt),
    survivorRemove = trace.findIndex((row: any) => row.point === 28 && row.id === incoming),
    outerRemove = trace.findIndex((row: any) => row.point === 28 && row.id === ordinary)
  assert.equal(
    survivorRemove >= 0 && outerRemove > survivorRemove,
    true,
    'singleton maintenance precedes outer Remove28',
  )
  assert.equal(
    trace.some((row: any) => row.point === 2 && row.id === pileId),
    true,
  )
  // This second real removal reaches count0. Its actual scripted Destroy2 veto
  // retains the empty owner; no synthetic replacement/reinsertion is supplied.
  f.commit(
    f.prepare((draft: any) => {
      assert.equal(
        f.gold.transferNativeGold(incoming, f.actor.sourcePath, draft, f.invocation, f.groundTransfers.decayHost(draft))
          .ok,
        true,
      )
    }),
  )
  assert.equal(f.ownership.nativeContainerState(pileId).destroyed, false)
  assert.equal(f.ownership.inventoryOwnerView(pileId).entries.length, 0)
  assert.equal(f.loaded(4).includes(pileId), true)
})

test('ordinary last-entry removal retires a genuine empty pile and cancels its held-item timer on the PC', async t => {
  const f = await joinedJunkPileFixture(api, t)
  let pileId = '',
    itemId = ''
  f.commit(
    f.prepare((draft: any) => {
      pileId = f.containers.create(3023, f.map.id, f.at(), draft)
      itemId = f.itemBirths.create(10057, f.map.id, f.at(), draft)
      assert.equal(f.transfers.transfer(itemId, pileId, draft, f.invocation).ok, true)
      f.decay.schedule(itemId, 1000, draft)
    }),
  )
  assert.equal(
    f.queue().some((row: any) => row.id === itemId),
    true,
  )
  f.commit(
    f.prepare((draft: any) => {
      assert.equal(f.transfers.transfer(itemId, f.actor.sourcePath, draft, f.invocation).ok, true)
    }),
  )
  assert.equal(f.ownership.nativeContainerState(pileId).destroyed, true)
  assert.equal(f.ownership.inventoryOwnerView(pileId).entries.length, 0)
  assert.equal(f.loaded(4).includes(pileId), false)
  assert.equal(f.ownership.itemView(itemId).parent, f.actor.sourcePath)
  assert.equal(
    f.queue().some((row: any) => row.id === itemId),
    false,
  )
})

test('taking the ordinary item redrops the surviving Gold with its own identity and timer', async t => {
  const f = await joinedJunkPileFixture(api, t),
    { pileId, ordinary, incoming } = f.makeMixed(),
    held = f.gold.amount(f.actor.sourcePath)
  f.commit(
    f.prepare((draft: any) => {
      assert.equal(f.transfers.transfer(ordinary, f.actor.sourcePath, draft, f.invocation).ok, true)
      const survivor = f.ownership.itemView(incoming, draft)
      assert.equal(survivor.destroyed, false)
      assert.equal(survivor.parent, null)
      assert.equal(
        f.queries.query(f.map.id, f.at(), 0x7fe0, draft).some((row: any) => row.id === incoming),
        true,
      )
    }),
  )
  assert.equal(f.ownership.nativeContainerState(pileId).destroyed, true)
  assert.equal(f.loaded(4).includes(pileId), false)
  assert.equal(f.loaded(0x7fe0).includes(incoming), true)
  assert.equal(f.gold.amount(incoming), 7)
  assert.equal(f.gold.amount(f.actor.sourcePath), held)
  assert.equal(f.ownership.itemView(ordinary).parent, f.actor.sourcePath)
  assert.equal(
    f.queue().some((row: any) => row.id === incoming && row.dueMs === 172800000),
    true,
  )
})

test('a survivor destroyed by its real Remove28 consumes the original continuation at ground fallback', async t => {
  const f = await joinedJunkPileFixture(api, t),
    { pileId, ordinary, incoming } = f.makeMixed()
  f.bindScript(ordinary, 28, (ctx: any) => {
    ctx.shared.variable(7).value = 91
    ctx.game.destroy({ id: ordinary })
    return api.flow.runDefault()
  })
  const from = f.trace.length
  f.commit(
    f.prepare((draft: any) => {
      assert.equal(
        f.gold.transferNativeGold(incoming, f.actor.sourcePath, draft, f.invocation, f.groundTransfers.decayHost(draft))
          .ok,
        true,
      )
    }),
  )
  assert.equal(f.ownership.isDestroyed(ordinary), true)
  assert.equal(f.ownership.nativeContainerState(pileId).destroyed, true)
  assert.equal(f.loaded(0x7fe0).includes(ordinary), false)
  assert.equal(f.gold.amount(f.actor.sourcePath), 400)
  assert.equal(f.trace.slice(from).filter((row: any) => row.point === 28 && row.id === ordinary).length, 1)
  assert.equal(f.trace.slice(from).filter((row: any) => row.point === 2 && row.id === ordinary).length, 1)
})

test('destroyed survivor direct insertion is explicitly refused and rolls back every earlier hook effect', async t => {
  const f = await joinedJunkPileFixture(api, t),
    { pileId, ordinary, incoming } = f.makeMixed()
  f.bindVeto(pileId)
  f.bindScript(ordinary, 28, (ctx: any) => {
    ctx.shared.variable(7).value = 92
    ctx.game.destroy({ id: ordinary })
    return api.flow.runDefault()
  })
  const before = f.state()
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        f.gold.transferNativeGold(incoming, f.actor.sourcePath, draft, f.invocation, f.groundTransfers.decayHost(draft))
      }),
    /incoming item is missing or destroyed/,
  )
  assert.deepEqual(f.state(), before)
  assert.equal(f.ownership.isDestroyed(ordinary), false)
  assert.equal(f.ownership.nativeContainerState(pileId).destroyed, false)
  assert.equal(f.ownership.inventoryOwnerView(pileId).entries.length, 2)
})

test('late derived-world failure unwinds actual singleton collapse, loaded order, ownership, source lifetimes and queue before retry', async t => {
  const f = await joinedJunkPileFixture(api, t),
    { pileId, ordinary, incoming } = f.makeMixed(),
    before = f.state(),
    registry = f.manager.entities,
    ordinaryEntity = f.ownership.itemView(ordinary).entity,
    oldHandle = f.references.handleFor(ordinaryEntity)
  const action = (draft: any) => {
    assert.equal(
      f.gold.transferNativeGold(incoming, f.actor.sourcePath, draft, f.invocation, f.groundTransfers.decayHost(draft))
        .ok,
      true,
    )
  }
  const tx = f.prepare(action, true)
  assert.throws(() => tx.commit(), /owned late joined world fault/)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.ownership.itemView(ordinary).entity === ordinaryEntity, true)
  assert.deepEqual(f.references.handleFor(ordinaryEntity), oldHandle)
  assert.deepEqual(f.state(), before)
  assert.equal(f.ownership.inventoryOwnerView(pileId).entries.length, 2)
  f.commit(f.prepare(action))
  assert.equal(f.ownership.nativeContainerState(pileId).destroyed, true)
  assert.equal(f.loaded(0x7fe0).includes(ordinary), true)
  assert.equal(f.ownership.itemView(ordinary).parent, null)
})

function createHeldOrdinary(f: any): string {
  let id = ''
  f.commit(
    f.prepare((draft: any) => {
      id = f.itemBirths.create(10057, f.map.id, f.at(), draft)
      assert.equal(f.transfers.transfer(id, f.actor.sourcePath, draft, f.invocation).ok, true)
    }),
  )
  return id
}

test('native ordinary PC Drop keeps the same allocation, uses the full floor driver and schedules decay', async t => {
  const f = await joinedJunkPileFixture(api, t),
    id = createHeldOrdinary(f),
    entity = f.ownership.itemView(id).entity,
    from = f.trace.length
  f.commit(
    f.prepare((draft: any) => {
      assert.deepEqual(f.drops.drop(id, f.actor.sourcePath, draft, f.invocation), { ok: true, deferred: false })
      assert.equal(
        f.queries.query(f.map.id, f.at(), 0x7fe0, draft).some((row: any) => row.id === id),
        true,
      )
    }),
  )
  const item = f.ownership.itemView(id)
  assert.equal(item.entity === entity, true)
  assert.equal(item.parent, null)
  assert.deepEqual(item.location, f.at())
  assert.deepEqual(f.trace.slice(from), [
    { point: 5, id },
    { point: 28, id },
  ])
  assert.equal(f.loaded(0x7fe0).includes(id), true)
  assert.equal(
    f.queue().some((row: any) => row.id === id && row.dueMs === 172800000),
    true,
  )
  f.commit(
    f.prepare((draft: any) => {
      assert.equal(f.transfers.transfer(id, f.actor.sourcePath, draft, f.invocation).ok, true)
    }),
  )
  assert.equal(
    f.queue().some((row: any) => row.id === id),
    false,
  )
})

test('native ordinary UI drops collect into a genuine pile and later redrop a survivor through real maintenance', async t => {
  const f = await joinedJunkPileFixture(api, t),
    first = createHeldOrdinary(f),
    second = createHeldOrdinary(f)
  f.commit(
    f.prepare((draft: any) => {
      assert.equal(f.drops.drop(first, f.actor.sourcePath, draft, f.invocation).ok, true)
    }),
  )
  f.commit(
    f.prepare((draft: any) => {
      assert.equal(f.drops.drop(second, f.actor.sourcePath, draft, f.invocation).ok, true)
    }),
  )
  const pileId = f.ownership.itemView(first).parent
  assert.equal(typeof pileId, 'string')
  assert.equal(f.ownership.itemView(second).parent, pileId)
  assert.deepEqual(
    f.ownership.inventoryOwnerView(pileId).entries.map((row: any) => row.id),
    [first, second],
  )
  assert.equal(f.loaded(0x7fe0).includes(first), false)
  assert.equal(f.loaded(0x7fe0).includes(second), false)
  f.commit(
    f.prepare((draft: any) => {
      assert.equal(f.transfers.transfer(first, f.actor.sourcePath, draft, f.invocation).ok, true)
    }),
  )
  assert.equal(f.ownership.nativeContainerState(pileId).destroyed, true)
  assert.equal(f.ownership.itemView(second).parent, null)
  assert.equal(f.loaded(0x7fe0).includes(second), true)
})

test('native Drop5 veto and NoDrop refusal preserve permitted prior hook effects without a removal', async t => {
  for (const mode of ['veto', 'NoDrop'])
    await t.test(mode, async sub => {
      const f = await joinedJunkPileFixture(api, sub, mode === 'NoDrop' ? { itemFlags: 0x20 } : {}),
        id = createHeldOrdinary(f)
      f.bindScript(id, 5, (ctx: any) => {
        ctx.shared.variable(7).value = 61
        return mode === 'veto' ? api.flow.skipDefault() : api.flow.runDefault()
      })
      const from = f.trace.length
      f.commit(
        f.prepare((draft: any) => {
          assert.deepEqual(
            f.drops.drop(id, f.actor.sourcePath, draft, f.invocation),
            mode === 'veto' ? { ok: false, reason: 'script-veto' } : { ok: false, reason: 'cannot-remove', code: 11 },
          )
        }),
      )
      assert.equal(f.scripts.engine.snapshot().shared.variables['owned:7'], 61)
      assert.equal(f.ownership.itemView(id).parent, f.actor.sourcePath)
      assert.deepEqual(f.trace.slice(from), [{ point: 5, id }])
      assert.equal(f.loaded(0x7fe0).includes(id), false)
      assert.equal(
        f.queue().some((row: any) => row.id === id),
        false,
      )
    })
})

test('Drop5 reparenting uses the new real holder for removal while retaining the original PC drop location', async t => {
  const f = await joinedJunkPileFixture(api, t),
    id = createHeldOrdinary(f)
  let pileId = '',
    activeDraft: any
  f.commit(
    f.prepare((draft: any) => {
      pileId = f.containers.create(3023, f.map.id, f.at(), draft)
    }),
  )
  f.bindScript(id, 5, () => {
    assert.equal(f.transfers.transfer(id, pileId, activeDraft, f.invocation).ok, true)
    return api.flow.runDefault()
  })
  f.commit(
    f.prepare((draft: any) => {
      activeDraft = draft
      assert.equal(f.drops.drop(id, f.actor.sourcePath, draft, f.invocation).ok, true)
      activeDraft = undefined
    }),
  )
  assert.equal(f.ownership.nativeContainerState(pileId).destroyed, true)
  assert.equal(f.ownership.itemView(id).parent, null)
  assert.deepEqual(f.ownership.itemView(id).location, f.at())
  assert.equal(f.loaded(0x7fe0).includes(id), true)
})

test('Drop5 destruction still reaches full native fallthrough without inventing a removal continuation', async t => {
  const f = await joinedJunkPileFixture(api, t),
    id = createHeldOrdinary(f),
    from = f.trace.length
  f.bindScript(id, 5, (ctx: any) => {
    ctx.game.destroy({ id })
    return api.flow.runDefault()
  })
  f.commit(
    f.prepare((draft: any) => {
      assert.equal(f.drops.drop(id, f.actor.sourcePath, draft, f.invocation).ok, true)
    }),
  )
  assert.equal(f.ownership.isDestroyed(id), true)
  assert.equal(f.loaded(0x7fe0).includes(id), false)
  assert.deepEqual(
    f.trace.slice(from).map((row: any) => row.point),
    [5, 2, 28],
  )
  // Native type25 captures its object parameter through 443EB0. A handle
  // already Destroyed at enqueue has null persistent identity; a timer queued
  // while live and destroyed later retains its original ID instead.
  assert.equal(
    f.queue().some((row: any) => row.id === null && row.dueMs === 172800000),
    true,
  )
})

export type {}
