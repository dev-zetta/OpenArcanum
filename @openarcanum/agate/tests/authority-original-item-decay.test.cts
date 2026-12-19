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
    export {default as AuthorityOriginalItemDecay,originalItemDecayEligibility,originalItemDecayGameSeconds} from './server/authority/AuthorityOriginalItemDecay';
    export {default as Manager} from './shared/entity/Manager'; export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-item-decay.ts',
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
async function fixture(options: { held?: boolean; clockIdentity?: string; dateTime?: (draft: Draft) => unknown } = {}) {
  const source = originalPotionsFixture(api, options),
    content = await source.load(),
    f = await source.instantiate(content)
  f.enroll()
  const id = content.items[0]!.id,
    entity = f.entities.get(id),
    trace: any[] = []
  let decay: any,
    lateFailure = false
  const lifecycle = new api.AuthorityItemLifecycle({
    ownership: f.ownership,
    reviewItem: (item: any) => f.profile.reviewNativeItem(item),
    invokeHook(point: number, itemId: string, holderId: string, draft: Draft) {
      trace.push({ point, itemId, holderId, parent: f.ownership.itemView(itemId, draft)?.parent })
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
      items: lifecycle,
      isOff: () => false,
      prepareObjectWrites(writes: readonly unknown[]) {
        assert.equal(writes.length, 0)
        return { apply() {}, rollback() {} }
      },
      dispatchHostEvent(event: any, draft: Draft) {
        trace.push({
          event: event.kind,
          holder: event.holderId,
          candidateClock: draft.gameClockMs(),
          liveClock: engine.snapshot().clockMs,
        })
        if (event.kind === 'original-item-decay') decay.dispatch(event, draft)
        if (lateFailure)
          draft.enlist({
            apply() {
              throw Error('late decay participant')
            },
            rollback() {
              trace.push({ lateUndo: true })
            },
          })
      },
      finalizeDraft(draft: Draft) {
        f.transactions.finalizeDraft(draft)
        f.ownership.prepareNativeItemDraft(draft, f.manager.entities)
        f.ownership.finalizeDraft(draft)
      },
      emitPresentation() {},
    },
  })
  decay = new api.AuthorityOriginalItemDecay({
    ownership: f.ownership,
    lifecycle,
    profile: f.profile,
    initialProcessCount: 1,
    editor: false,
    clockIdentity: options.clockIdentity ?? 'owned-zero-game-origin-v1',
    dateTime:
      options.dateTime ??
      ((draft: Draft) => {
        const ms = draft.gameClockMs()
        return { days: Math.floor(ms / 86400000), milliseconds: ms % 86400000 }
      }),
    assertDraft(draft: Draft) {
      engine.assertDraft(draft)
    },
  })
  const close = f.close
  return {
    ...f,
    source,
    content,
    id,
    entity,
    trace,
    engine,
    decay,
    lifecycle,
    failLate(value = true) {
      lateFailure = value
    },
    close() {
      engine.dispose()
      decay.dispose()
      close()
    },
  }
}
function commit(tx: any): void {
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
}
function events(engine: any): any[] {
  return engine.snapshot().scheduled.map((row: any) => ({ id: row.id, dueMs: row.dueMs, event: row.event }))
}
test('native eligibility preserves null/editor/NoDecay/held junk-pile gates and signed timestamp overflow', () => {
  const facts = { isNull: false, editor: false, itemFlags: 3146113, parentBasicPrototype: null as number | null }
  assert.equal(api.originalItemDecayEligibility(facts), true)
  for (const change of [
    { isNull: true },
    { editor: true },
    { itemFlags: facts.itemFlags | 0x20000 },
    { parentBasicPrototype: 16066 },
  ])
    assert.equal(api.originalItemDecayEligibility({ ...facts, ...change }), false)
  assert.equal(api.originalItemDecayEligibility({ ...facts, parentBasicPrototype: 0xbcf }), true)
  assert.equal(api.originalItemDecayGameSeconds({ days: 2, milliseconds: 1999 }), 172801)
  assert.equal(
    api.originalItemDecayGameSeconds({ days: 0xffffffff, milliseconds: 0xffffffff }),
    Number((0xffffffffn * 86400n + 4294967n) & 0xffffffffn) | 0,
  )
  assert.throws(() => api.originalItemDecayGameSeconds({ days: -1, milliseconds: 0 }), /DateTime/)
  assert.throws(() => api.originalItemDecayEligibility({ ...facts, itemFlags: -1 }), /eligibility/)
})
test('schedule replaces only matching type25, preserves stock FIFO, and zero delay becomes one game millisecond', async t => {
  const f = await fixture()
  t.after(() => f.close())
  let first: string, second: string
  commit(
    f.engine.prepareDraft((draft: Draft) => {
      first = f.decay.schedule(f.id, 100, draft)
      f.decay.schedule(f.content.items[1].id, 200, draft)
      draft.enqueueHostEvent({ kind: 'original-stock-refresh', nativeType: 22, holderId: f.container.sourcePath }, 200)
      second = f.decay.schedule(f.id, 0, draft)
    }),
  )
  const saved = events(f.engine)
  assert.equal(
    saved.some(row => row.id === first!),
    false,
  )
  assert.equal(saved.length, 3)
  assert.deepEqual(
    saved.find(row => row.id === second!),
    {
      id: second!,
      dueMs: 1,
      event: { kind: 'original-item-decay', nativeType: 25, holderId: f.id, scheduledAtSeconds: 0 },
    },
  )
  assert.equal(saved.filter(row => row.event.kind === 'original-stock-refresh').length, 1)
})
test('current eligibility governs cancellation, including candidate pickup and exact null-event matching', async t => {
  const f = await fixture()
  t.after(() => f.close())
  commit(
    f.engine.prepareDraft((draft: Draft) => {
      f.decay.schedule(f.id, 100, draft)
      f.decay.schedule(f.content.items[1].id, 100, draft)
      draft.enqueueHostEvent(
        { kind: 'original-item-decay', nativeType: 25, holderId: null, scheduledAtSeconds: -1 },
        100,
      )
    }),
  )
  const before = events(f.engine)
  const tx = f.engine.prepareDraft((draft: Draft) => {
    assert.equal(f.decay.cancel(f.id, draft), false)
    f.ownership.stageItemPickup(f.id, f.source.actorId, draft)
    f.ownership.stageItemInsertion(f.id, f.source.actorId, 0, draft)
    assert.equal(f.decay.cancel(f.id, draft), true)
    assert.equal(f.decay.schedule(f.id, 50, draft), null)
    assert.equal(f.decay.cancel(null, draft), true)
  })
  tx.commit()
  assert.equal(f.entity.item.parent, f.source.actorId)
  assert.deepEqual(
    events(f.engine).map(row => row.event.holderId),
    [f.content.items[1].id],
  )
  tx.rollback()
  assert.equal(f.entity.item.parent, null)
  assert.deepEqual(events(f.engine), before)
})
test('enabled due type25 invokes real unheld destruction and preserves immutable source complexity', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const immutable = f.profile.source(f.entity)
  commit(
    f.engine.prepareDraft((draft: Draft) => {
      f.decay.schedule(f.id, 8, draft)
    }),
  )
  const before = f.ownership.checkpointStates(),
    queue = f.engine.snapshot(),
    tx = f.engine.prepareAdvance(1)
  assert.equal(f.ownership.isDestroyed(f.id), false)
  assert.equal(tx.candidate.scheduled.length, 0)
  tx.commit()
  assert.equal(f.ownership.isDestroyed(f.id), true)
  assert.equal(f.profile.source(f.entity) === immutable, true)
  assert.equal(f.profile.source(f.entity)?.complexity, 50)
  assert.deepEqual([f.entity.base.offset.x, f.entity.base.offset.y], [7, -3])
  assert.deepEqual(
    f.trace.filter(row => row.point).map(row => row.point),
    [2],
  )
  tx.rollback()
  assert.equal(f.ownership.isDestroyed(f.id), false)
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.deepEqual(f.engine.snapshot(), queue)
})
test('disabled processor requeues sixty thousand from candidate clock while live clock remains unchanged', async t => {
  const f = await fixture()
  t.after(() => f.close())
  commit(
    f.engine.prepareDraft((draft: Draft) => {
      f.decay.schedule(f.id, 1, draft)
      f.decay.disable(draft)
    }),
  )
  const saved = f.engine.snapshot(),
    state = f.decay.snapshot(),
    tx = f.engine.prepareAdvance(125)
  assert.equal(f.engine.snapshot().clockMs, 0)
  assert.equal(tx.candidate.clockMs, 1000)
  assert.deepEqual(
    tx.candidate.scheduled.map((row: any) => ({ dueMs: row.dueMs, event: row.event })),
    [{ dueMs: 61000, event: { kind: 'original-item-decay', nativeType: 25, holderId: f.id, scheduledAtSeconds: 1 } }],
  )
  assert.deepEqual(
    f.trace.find(row => row.event),
    { event: 'original-item-decay', holder: f.id, candidateClock: 1000, liveClock: 0 },
  )
  tx.commit()
  assert.equal(f.ownership.isDestroyed(f.id), false)
  tx.rollback()
  assert.deepEqual(f.engine.snapshot(), saved)
  assert.deepEqual(f.decay.snapshot(), state)
})
test('same-due stock and decay events dispatch newest first and retain independent saved payloads', async t => {
  const f = await fixture()
  t.after(() => f.close())
  commit(
    f.engine.prepareDraft((draft: Draft) => {
      draft.enqueueHostEvent({ kind: 'original-stock-refresh', nativeType: 22, holderId: f.container.sourcePath }, 8)
      f.decay.schedule(f.id, 8, draft)
    }),
  )
  assert.deepEqual(
    events(f.engine).map(({ dueMs, event }) => ({ dueMs, event })),
    [
      { dueMs: 8, event: { kind: 'original-stock-refresh', nativeType: 22, holderId: f.container.sourcePath } },
      { dueMs: 8, event: { kind: 'original-item-decay', nativeType: 25, holderId: f.id, scheduledAtSeconds: 0 } },
    ],
  )
  commit(f.engine.prepareAdvance(1))
  assert.deepEqual(
    f.trace.filter(row => row.event).map(row => row.event),
    ['original-item-decay', 'original-stock-refresh'],
  )
  assert.equal(f.ownership.isDestroyed(f.id), true)
  assert.equal(events(f.engine).length, 0)
})
test('a later apply fault restores consumed queue, counter, actual Food and native pose together', async t => {
  const f = await fixture()
  t.after(() => f.close())
  commit(
    f.engine.prepareDraft((draft: Draft) => {
      f.decay.schedule(f.id, 8, draft)
    }),
  )
  const queue = f.engine.snapshot(),
    ownership = f.ownership.checkpointStates(),
    decay = f.decay.snapshot()
  f.failLate()
  const tx = f.engine.prepareAdvance(1)
  assert.throws(() => tx.commit(), /late decay participant/)
  assert.deepEqual(f.engine.snapshot(), queue)
  assert.deepEqual(f.ownership.checkpointStates(), ownership)
  assert.deepEqual(f.decay.snapshot(), decay)
  f.profile.assertCurrent(f.id)
  assert.equal(
    f.trace.some(row => row.lateUndo),
    true,
  )
  assert.equal(f.ownership.isDestroyed(f.id), false)
})
test('schedule, counter change and late failure leave no partial timer or enabled state', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const script = f.engine.snapshot(),
    state = f.decay.snapshot()
  const tx = f.engine.prepareDraft((draft: Draft) => {
    f.decay.disable(draft)
    f.decay.schedule(f.id, 12, draft)
    draft.enlist({
      apply() {
        throw Error('late schedule')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /late schedule/)
  assert.deepEqual(f.engine.snapshot(), script)
  assert.deepEqual(f.decay.snapshot(), state)
})
test('an item now held when its timer fires is not destroyed and its old event is consumed', async t => {
  const f = await fixture()
  t.after(() => f.close())
  commit(
    f.engine.prepareDraft((draft: Draft) => {
      f.decay.schedule(f.id, 8, draft)
    }),
  )
  commit(
    f.engine.prepareDraft((draft: Draft) => {
      f.ownership.stageItemPickup(f.id, f.source.actorId, draft)
      f.ownership.stageItemInsertion(f.id, f.source.actorId, 0, draft)
    }),
  )
  commit(f.engine.prepareAdvance(1))
  assert.equal(f.entity.item.parent, f.source.actorId)
  assert.equal(f.ownership.isDestroyed(f.id), false)
  assert.equal(events(f.engine).length, 0)
  assert.equal(
    f.trace.some(row => row.point === 2),
    false,
  )
})
test('superseded decay undo faults at a sticky barrier before actual held Food can rewind', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const tx = f.engine.prepareDraft((draft: Draft) => {
    f.decay.disable(draft)
    f.ownership.stageItemPickup(f.id, f.source.actorId, draft)
    f.ownership.stageItemInsertion(f.id, f.source.actorId, 0, draft)
  })
  tx.commit()
  const superseding = f.decay.prepareRestore({ ...f.decay.snapshot(), processCount: 9 })
  superseding.apply()
  assert.throws(() => tx.rollback(), /undo barrier/)
  assert.equal(f.entity.item.parent, f.source.actorId)
  assert.equal(f.decay.snapshot().processCount, 9)
  assert.equal(f.engine.failure?.code, 'ROLLBACK_FAILED')
  assert.throws(() => f.engine.prepareAdvance(1), /undo barrier/)
  // Teardown disposes the installed state; a failed engine undo never
  // authorizes rewinding the earlier ownership participant underneath it.
})
test('processing counter is signed32, restore tokens expire and published tokens cannot undo', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const baseline = f.decay.snapshot()
  const stale = f.decay.prepareRestore({ ...baseline, processCount: 9 }),
    restore = f.decay.prepareRestore({ ...baseline, processCount: 0x7fffffff })
  restore.apply()
  restore.publish()
  assert.throws(() => restore.rollback(), /published/)
  assert.throws(() => stale.apply(), /superseded/)
  stale.discard()
  commit(
    f.engine.prepareDraft((draft: Draft) => {
      f.decay.enable(draft)
    }),
  )
  assert.equal(f.decay.snapshot().processCount, -0x80000000)
  commit(
    f.engine.prepareDraft((draft: Draft) => {
      f.decay.disable(draft)
    }),
  )
  assert.equal(f.decay.snapshot().processCount, 0x7fffffff)
  assert.throws(() => f.decay.prepareRestore({ ...baseline, processCount: 0x80000000 }), /counter/)
})
test('fresh source-identical world restores saved queue and scalar policy with no fabricated startup timers', async t => {
  const f = await fixture()
  t.after(() => f.close())
  assert.equal(events(f.engine).length, 0)
  commit(
    f.engine.prepareDraft((draft: Draft) => {
      f.decay.schedule(f.id, 1234, draft)
      f.decay.disable(draft)
    }),
  )
  const scripts = f.engine.snapshot(),
    saved = f.decay.snapshot(),
    fresh = await fixture()
  t.after(() => fresh.close())
  fresh.decay.validateQueue(scripts)
  const state = fresh.decay.prepareRestore(saved),
    queue = fresh.engine.prepareRestore(scripts)
  state.preflightApply()
  queue.commit()
  state.apply()
  state.publish()
  queue.flushEffects()
  assert.deepEqual(fresh.engine.snapshot(), scripts)
  assert.deepEqual(fresh.decay.snapshot(), saved)
  fresh.profile.assertCurrent(fresh.id)
  const otherClock = await fixture({ clockIdentity: 'different-origin' })
  t.after(() => otherClock.close())
  assert.throws(() => otherClock.decay.prepareRestore(saved), /identity/)
})
test('typed queue validation rejects wrong families, native types, timestamps, extra fields and unknown retained IDs', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const initial = f.engine.snapshot()
  for (const [event, code] of [
    [{ kind: 'original-item-decay', nativeType: 22, holderId: f.id, scheduledAtSeconds: 0 }, 'INVALID_TIMER'],
    [
      { kind: 'original-item-decay', nativeType: 25, holderId: f.source.actorId, scheduledAtSeconds: 0 },
      'INVALID_TIMER',
    ],
    [{ kind: 'original-item-decay', nativeType: 25, holderId: f.id, scheduledAtSeconds: 0x80000000 }, 'INVALID_STATE'],
    [
      { kind: 'original-item-decay', nativeType: 25, holderId: f.id, scheduledAtSeconds: 0, extra: true },
      'INVALID_TIMER',
    ],
  ] as const)
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: Draft) => {
          draft.enqueueHostEvent(event as any, 1)
        }),
      (error: unknown) => error instanceof Error && Reflect.get(error, 'code') === code,
    )
  const missing = structuredClone(initial)
  missing.nextCall = 2
  missing.scheduled = [
    {
      id: 'call:1',
      dueMs: 1,
      event: { kind: 'original-item-decay', nativeType: 25, holderId: 'foreign-item', scheduledAtSeconds: 0 },
    },
  ]
  assert.throws(() => f.decay.validateQueue(missing), /profile/)
  const nullTarget = structuredClone(missing)
  nullTarget.scheduled[0].event.holderId = null
  f.decay.validateQueue(nullTarget)
  assert.deepEqual(f.engine.snapshot(), initial)
})
test('real draft authentication, synchronous DateTime and disposed profile revoke scalar and queue operations', async t => {
  const f = await fixture(),
    foreign = await fixture()
  t.after(() => f.close())
  t.after(() => foreign.close())
  assert.throws(
    () =>
      foreign.engine.prepareDraft((draft: Draft) => {
        f.decay.enable(draft)
      }),
    /draft|transaction/i,
  )
  const asyncClock = await fixture({ dateTime: () => Promise.resolve({ days: 0, milliseconds: 0 }) })
  t.after(() => asyncClock.close())
  const before = asyncClock.engine.snapshot()
  assert.throws(
    () =>
      asyncClock.engine.prepareDraft((draft: Draft) => {
        asyncClock.decay.schedule(asyncClock.id, 8, draft)
      }),
    /synchronous/,
  )
  assert.deepEqual(asyncClock.engine.snapshot(), before)
  const saved = f.decay.snapshot(),
    pending = f.decay.prepareRestore(saved)
  f.profile.dispose()
  assert.throws(() => f.decay.snapshot(), /profile/)
  assert.throws(() => f.decay.prepareRestore(saved), /profile/)
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: Draft) => {
        f.decay.enable(draft)
      }),
    /profile/,
  )
  assert.throws(() => pending.apply(), /profile/)
  pending.discard()
  foreign.decay.dispose()
  assert.throws(() => foreign.decay.snapshot(), /disposed/)
})
