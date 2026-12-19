// SPDX-License-Identifier: GPL-3.0-or-later
// Actual retained NPC/Manager/social/item/Gold services over authored source
// bytes. This does not assert retail world or native single-screen admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path'),
  Module = require('node:module')
const { originalStockRefreshFixture } =
  require('./fixtures/authority-stock-refresh.cts') as import('./fixtures/authority-stock-refresh.cts').OwnedStockRefreshFixture
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as AuthorityOriginalStockRefresh} from './server/authority/AuthorityOriginalStockRefresh';
    export {default as AuthorityOriginalStockGeneration} from './server/authority/AuthorityOriginalStockGeneration';
    export {default as OriginalMerchantInventoryHost} from './server/authority/OriginalMerchantInventoryHost';
    export * from './server/authority/OriginalMerchantInventoryContent'; export * from './server/authority/OriginalGenerators';
    export * from './server/authority/OriginalInventorySources'; export * from './server/authority/OriginalStartup';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export * from './server/authority/AuthorityWorldScope'; export * from './shared/scripting/ScriptApi';
    export {default as Manager} from './shared/entity/Manager'; export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityGold} from './server/authority/AuthorityGold'; export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthorityWholeItemTransfer} from './server/authority/AuthorityWholeItemTransfer';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {default as AuthorityScripts} from './server/authority/AuthorityScripts'; export {default as AuthorityNpcBirths} from './server/authority/AuthorityNpcBirths';
    export {default as OriginalConversationState} from './server/authority/OriginalConversationState';
    export {default as CharacterProgression} from './server/authority/CharacterProgression';
    export * as objects from '@openarcanum/original-formats/maps/OriginalObject';
    export * as social from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts';
    export * as socialRuntime from './server/dialogue/OriginalSocialCatalog';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-stock-due.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const event = (holderId: string) => ({ kind: 'original-stock-refresh', nativeType: 22, holderId })
const queueNow = (f: any) =>
  f.engine
    .prepareDraft((draft: any) => {
      draft.enqueueHostEvent(event(f.content.stockId), 0)
    })
    .commit()

test('complete byte-backed source census and exact bound services precede saved timer admission', async () => {
  const f = await originalStockRefreshFixture(api),
    before = f.state(),
    registry = f.manager.entities
  assert.equal(f.socialCatalog.actors.filter((row: any) => row.type === 'Npc').length, 72)
  for (const change of [
    { content: structuredClone(f.content) },
    { socialCatalog: structuredClone(f.socialCatalog) },
    { generatorContent: structuredClone(f.generator) },
    { generation: Object.create(f.generation) },
    { social: Object.create(f.social) },
    { host: Object.create(f.host) },
  ]) {
    assert.throws(
      () => new api.AuthorityOriginalStockRefresh({ ...f.dueOptions, ...change }),
      /[Uu]ncaptured|binding|bound real|source/,
    )
  }
  assert.ok(f.manager.entities === registry, 'failed admission preserves exact registry')
  assert.deepEqual(f.state(), before)
})

test('visible modern interest reschedules one real saved type22 event without stock generation', async () => {
  const f = await originalStockRefreshFixture(api, { near: true }),
    stock = f.ownership.ownedEntries(f.content.stockId),
    gold = f.gold.amount(f.content.stockId)
  queueNow(f)
  const rng = f.engine.snapshot().rng
  f.engine.prepareAdvance(0).commit()
  const saved = f.engine.snapshot()
  assert.equal(saved.scheduled.length, 1)
  assert.equal(saved.scheduled[0].event.holderId, f.content.stockId)
  assert.ok(
    saved.scheduled[0].dueMs >= saved.clockMs + 43200000 && saved.scheduled[0].dueMs <= saved.clockMs + 86400000,
  )
  assert.notEqual(saved.rng, rng)
  assert.equal(f.itemBirths.checkpoint().births.length, 0)
  assert.deepEqual(f.ownership.ownedEntries(f.content.stockId), stock)
  assert.equal(f.gold.amount(f.content.stockId), gold)
  f.due.validateQueue(saved)
})

test('offscreen stock matches only the private active source0 copy then delegates concrete generation', async () => {
  const f = await originalStockRefreshFixture(api),
    npc = f.manager.entities.get(f.bornId),
    held = f.ownership.ownedEntries(f.bornId),
    before = f.itemBirths.checkpoint().births.length
  assert.ok(
    npc && npc !== f.entities.get(f.content.sourceNpcId),
    'merchant is the retained copy, never the Off source seed',
  )
  queueNow(f)
  f.engine.prepareAdvance(0).commit()
  assert.equal(f.engine.snapshot().scheduled.length, 0)
  assert.ok(f.itemBirths.checkpoint().births.length > before, 'real native item allocations were published')
  assert.deepEqual(f.ownership.ownedEntries(f.bornId), held, 'NPC source0 preserves its own inventory')
  assert.equal(npc.critter.inventorySource, 0)
  assert.ok(
    f.ownership
      .ownedEntries(f.content.stockId)
      .every((entry: any) => f.ownership.itemView(entry.id).parent === f.content.stockId),
  )
})

test('an absent active copy never substitutes the Off generator seed or regenerates stock', async () => {
  const f = await originalStockRefreshFixture(api, { born: false }),
    stock = f.ownership.ownedEntries(f.content.stockId),
    rng = f.engine.snapshot().rng
  queueNow(f)
  f.engine.prepareAdvance(0).commit()
  assert.equal(f.engine.snapshot().scheduled.length, 0)
  assert.equal(f.engine.snapshot().rng, rng)
  assert.deepEqual(f.ownership.ownedEntries(f.content.stockId), stock)
  assert.equal(f.itemBirths.checkpoint().births.length, 0)
})

test('source/health/substitute/pose and unknown NPC changes fail before timer, RNG or pools can publish', async () => {
  const f = await originalStockRefreshFixture(api),
    npc = f.manager.entities.get(f.bornId)
  const cases = [
    () => {
      const before = npc.base.health.damage
      npc.base.health.damage = 1
      return () => {
        npc.base.health.damage = before
      }
    },
    () => {
      const before = npc.critter.inventorySource
      npc.critter.inventorySource = 1
      return () => {
        npc.critter.inventorySource = before
      }
    },
    () => {
      const before = npc.npc.substituteInventoryId
      npc.npc.substituteInventoryId = null
      return () => {
        npc.npc.substituteInventoryId = before
      }
    },
    () => {
      const before = npc.base.location.x
      npc.base.location.x++
      return () => {
        npc.base.location.x = before
      }
    },
    () => {
      npc.combatLife = 'dead'
      return () => {
        delete npc.combatLife
      }
    },
    () => {
      f.manager.entities.set('forged-npc', {
        id: 'forged-npc',
        sourcePath: 'forged-npc',
        base: { type: 'Npc' },
        map: f.map,
      })
      return () => {
        f.manager.entities.delete('forged-npc')
      }
    },
  ]
  for (const mutate of cases) {
    const undo = mutate(),
      saved = f.engine.snapshot(),
      pools = f.used(),
      registry = f.manager.entities
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: any) => {
          f.due.schedule(f.content.stockId, draft)
        }),
      /changed|outside|source|NPC|unavailable/,
    )
    assert.deepEqual(f.engine.snapshot(), saved)
    f.assertUsed(pools)
    assert.ok(f.manager.entities === registry, 'source rejection preserves exact registry')
    undo()
  }
})

test('same-draft Off and pending party gates prevent merchant admission and suppress due matching', async () => {
  const f = await originalStockRefreshFixture(api),
    npc = f.manager.entities.get(f.bornId)
  const pending = new api.AuthorityOriginalStockRefresh({ ...f.dueOptions, leaderId: () => '0', pcLeaderId: () => '0' })
  assert.throws(() => f.engine.prepareDraft((draft: any) => pending.assertMerchant(f.bornId, draft)), /party-led/)
  f.engine.prepareDraft((draft: any) => pending.dispatch(event(f.content.stockId), draft, f.invocation)).commit()
  assert.equal(f.itemBirths.checkpoint().births.length, 0)
  const before = f.engine.snapshot()
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        draft.invoke({ scriptId: 'owned:off', attacheeId: f.bornId })
        f.due.assertMerchant(f.bornId, draft)
      }),
    /inactive/,
  )
  assert.deepEqual(f.engine.snapshot(), before)
  assert.notEqual(npc.scriptOff, true)
  f.engine
    .prepareDraft((draft: any) => {
      draft.invoke({ scriptId: 'owned:off', attacheeId: f.bornId })
      f.due.dispatch(event(f.content.stockId), draft, f.invocation)
    })
    .commit()
  assert.equal(f.itemBirths.checkpoint().births.length, 0)
})

test('late real generation failure rolls saved timer/RNG/allocations back and permits exact replay', async () => {
  const f = await originalStockRefreshFixture(api)
  queueNow(f)
  const saved = f.state(),
    pools = f.used(),
    registry = f.manager.entities
  const transaction = f.engine.prepareAdvance(0)
  assert.ok(transaction.candidate.scheduled.length === 0, 'due event was consumed only in candidate')
  transaction.rollback()
  assert.deepEqual(f.state(), saved)
  f.assertUsed(pools)
  assert.ok(f.manager.entities === registry, 'discarded delivery preserves registry')
  const fault = f.engine.prepareDraft((draft: any) => {
    draft.cancelHostEvents('original-stock-refresh', f.content.stockId)
    f.due.dispatch(event(f.content.stockId), draft, f.invocation)
    draft.enlist({
      apply() {
        throw Error('owned late due fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => fault.commit(), /owned late due fault/)
  assert.deepEqual(f.state(), saved)
  f.assertUsed(pools)
  f.engine.prepareAdvance(0).commit()
  assert.ok(f.itemBirths.checkpoint().births.length > 0)
})

test('saved queue admits only captured stock timers independently of fresh candidate NPC identities', async () => {
  const f = await originalStockRefreshFixture(api, { born: false })
  f.engine
    .prepareDraft((draft: any) => {
      f.due.schedule(f.content.stockId, draft)
    })
    .commit()
  const saved = f.engine.snapshot()
  f.due.validateQueue(saved)
  for (const holder of [f.content.sourceNpcId, 'future-private-npc', 'unreviewed-stock'])
    assert.throws(
      () => f.due.validateQueue({ ...saved, scheduled: [{ id: 'call:1', dueMs: 1, event: event(holder) }] }),
      /saved timer holder/,
    )
  assert.throws(() => f.due.validateQueue({ ...saved, randomProfile: 'xorshift32-v1' }), /RNG profile/)
  const restored = f.engine.prepareRestore(saved)
  restored.commit()
  f.due.validateQueue(f.engine.snapshot())
})

test('native Talk predicates prove current retained source health and ignore independent Off/party gates', async () => {
  const f = await originalStockRefreshFixture(api),
    before = f.state()
  const led = new api.AuthorityOriginalStockRefresh({ ...f.dueOptions, leaderId: () => '0', pcLeaderId: () => '0' })
  f.engine
    .prepareDraft((draft: any) => {
      assert.deepEqual(f.due.readTalkConditions(f.bornId, draft), { dead: false, surrendered: false })
      assert.deepEqual(
        led.readTalkConditions(f.bornId, draft),
        { dead: false, surrendered: false },
        'native predicates do not inspect leadership',
      )
      draft.invoke({ scriptId: 'owned:off', attacheeId: f.bornId })
      assert.deepEqual(
        f.due.readTalkConditions(f.bornId, draft),
        { dead: false, surrendered: false },
        'Off does not change native current HP or surrender flags',
      )
    })
    .rollback()
  assert.deepEqual(f.state(), before)
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        f.due.readTalkConditions(f.content.sourceNpcId, draft)
      }),
    /retained source NPC/,
  )
})

test('Talk source proof rejects unreviewed life/flags and detects late health drift before commit', async () => {
  const f = await originalStockRefreshFixture(api),
    npc = f.manager.entities.get(f.bornId),
    before = f.state(),
    pools = f.used()
  for (const changed of ['Fleeing', 'Surrendered']) {
    npc.critter.flags.add(changed)
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: any) => {
          try {
            f.due.readTalkConditions(f.bornId, draft)
          } catch {}
        }),
      /healthy source fields/,
    )
    npc.critter.flags.remove(changed)
    assert.deepEqual(f.state(), before)
    f.assertUsed(pools)
  }
  npc.base.health.damage = 85
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        f.due.readTalkConditions(f.bornId, draft)
      }),
    /healthy source fields/,
  )
  npc.base.health.damage = 0
  const prepared = f.engine.prepareDraft((draft: any) => {
    draft.random(1, 100)
    assert.deepEqual(f.due.readTalkConditions(f.bornId, draft), { dead: false, surrendered: false })
  })
  npc.base.health.damage = 1
  assert.throws(() => prepared.commit(), /healthy source fields/)
  npc.base.health.damage = 0
  assert.deepEqual(f.state(), before)
  f.assertUsed(pools)
})

test('stock checkpoint validation shares a genuine type22 and Gold type25 queue without admitting malformed events', async () => {
  const f = await originalStockRefreshFixture(api, { born: false }),
    heldGold = f.gold.recipientPile(f.actor.sourcePath)
  assert.ok(heldGold && heldGold.quantity > 0, 'the actual currency ledger supplies a live Gold timer holder')
  f.engine
    .prepareDraft((draft: any) => {
      f.due.schedule(f.content.stockId, draft)
      draft.enqueueHostEvent(
        { kind: 'original-item-decay', nativeType: 25, holderId: heldGold.id, scheduledAtSeconds: 0 },
        172800000,
      )
    })
    .commit()
  const saved = f.engine.snapshot()
  assert.deepEqual(saved.scheduled.map((row: any) => row.event.kind).sort(), [
    'original-item-decay',
    'original-stock-refresh',
  ])
  assert.equal(saved.scheduled.find((row: any) => row.event.kind === 'original-item-decay').event.holderId, heldGold.id)
  f.due.validateQueue(saved)
  f.engine.prepareRestore(saved).commit()
  assert.deepEqual(
    f.engine.snapshot().scheduled,
    saved.scheduled,
    'the real global snapshot validator restores both typed events',
  )
  f.due.validateQueue(f.engine.snapshot())
  for (const changes of [{ nativeType: 25 }, { holderId: heldGold.id }, { nativeType: undefined }]) {
    const malformed = structuredClone(saved),
      stock = malformed.scheduled.find((row: any) => row.event.kind === 'original-stock-refresh')
    Object.assign(stock.event, changes)
    assert.throws(
      () => f.due.validateQueue(malformed),
      /saved timer holder/,
      'stock validation still owns nativeType22 and its exact holder',
    )
  }
  const malformedDecay = structuredClone(saved)
  malformedDecay.scheduled.find((row: any) => row.event.kind === 'original-item-decay').event.nativeType = 22
  f.due.validateQueue(malformedDecay)
  assert.throws(
    () => f.engine.prepareRestore(malformedDecay),
    (error: any) => error.code === 'INVALID_TIMER',
    'ScriptEngine still rejects malformed non-stock events',
  )
  assert.deepEqual(
    f.engine.snapshot().scheduled,
    saved.scheduled,
    'failed global admission does not change the live queue',
  )
})
