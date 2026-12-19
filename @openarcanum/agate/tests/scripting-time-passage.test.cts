// SPDX-License-Identifier: GPL-3.0-or-later
// Authored clock/transaction tests. No Source actor, native goal or saved retail
// timeline is manufactured by this fixture.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
type Draft = import('../src/shared/scripting/ScriptApi').ScriptTransactionDraft
type Event = import('../src/shared/scripting/ScriptApi').ScriptHostEvent
let Engine: typeof import('../src/shared/scripting/ScriptEngine').default
let assertDispatch: typeof import('../src/shared/scripting/ScriptEngine').assertScriptHostEventDispatch
let readClock: typeof import('../src/shared/scripting/ScriptEngine').readScriptFinalizingGameClock
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export {default as Engine,assertScriptHostEventDispatch,readScriptFinalizingGameClock} from './shared/scripting/ScriptEngine'",
      resolveDir: path.resolve(__dirname, '../src'),
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const module = {
    exports: {} as {
      Engine: typeof Engine
      assertScriptHostEventDispatch: typeof assertDispatch
      readScriptFinalizingGameClock: typeof readClock
    },
  }
  new Function('require', 'module', 'exports', result.outputFiles[0]!.text)(require, module, module.exports)
  Engine = module.exports.Engine
  assertDispatch = module.exports.assertScriptHostEventDispatch
  readClock = module.exports.readScriptFinalizingGameClock
})
function fixture(maxSteps = 10000) {
  const objects = new Map([
    ['npc', { id: 'npc', type: 'Npc' as const }],
    ['stock', { id: 'stock', type: 'Container' as const }],
  ])
  const calls: { kind: string; clock: number }[] = [],
    published: string[] = []
  let ledger: readonly string[] = [],
    dispatch: (event: Readonly<Event>, draft: Draft) => void = () => {},
    finalize: (draft: Draft) => void = () => {}
  const stage = (value: string, draft: Draft) => {
    const before = ledger,
      after = [...before, value]
    let applied = false
    draft.enlist({
      apply() {
        ledger = after
        applied = true
      },
      rollback() {
        if (applied) ledger = before
      },
      publish() {
        published.push(value)
      },
    })
  }
  const engine = new Engine({
    maxSteps,
    resolver: {
      contentIdentity: 'owned-time-passage',
      resolve: () => {
        throw Error('No script definition in this authored timer fixture')
      },
    },
    host: {
      getObject: id => objects.get(id) ?? null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      dispatchHostEvent: (event, draft) => {
        assertDispatch(engine, draft, event)
        calls.push({ kind: event.kind, clock: draft.gameClockMs() })
        dispatch(event, draft)
      },
      finalizeDraft: draft => finalize(draft),
    },
  })
  const enqueue = (events: readonly { event: Event; delay: number }[]) => {
    const tx = engine.prepareDraft(d => {
      for (const row of events) d.enqueueHostEvent(row.event, row.delay)
    })
    tx.commit()
    tx.flushEffects()
  }
  return {
    engine,
    enqueue,
    calls,
    stage,
    published,
    ledger: () => ledger,
    setDispatch: (fn: typeof dispatch) => {
      dispatch = fn
    },
    setFinalizer: (fn: typeof finalize) => {
      finalize = fn
    },
  }
}
const focus = (): Event => ({ kind: 'original-combat-focus', nativeType: 26, holderId: 'npc', scheduledAtSeconds: 0 })
const corpse = (): Event => ({ kind: 'original-corpse-decay', nativeType: 24, holderId: 'npc', scheduledAtSeconds: 0 })
const stock = (): Event => ({ kind: 'original-stock-refresh', nativeType: 22, holderId: 'stock' })

test('a one-day passage dispatches real due timers in due/newest-first order at the resulting clock and preserves future callbacks', () => {
  const f = fixture()
  f.enqueue([
    { event: corpse(), delay: 86400000 },
    { event: focus(), delay: 600000 },
    { event: stock(), delay: 600000 },
    { event: stock(), delay: 86400001 },
  ])
  f.setDispatch((event, draft) => {
    if (event.kind === 'original-combat-focus') draft.enqueueHostEvent(focus(), 600000)
  })
  const tx = f.engine.prepareGameTimePassage(86400000)
  assert.equal(f.engine.clockMs, 0)
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(f.calls, [
    { kind: 'original-stock-refresh', clock: 86400000 },
    { kind: 'original-combat-focus', clock: 86400000 },
    { kind: 'original-corpse-decay', clock: 86400000 },
  ])
  assert.deepEqual(
    f.engine.snapshot().scheduled.map(row => row.dueMs),
    [86400001, 87000000],
  )
  assert.equal(f.engine.clockMs, 86400000)
})
test('pre-scheduled and world services share the exact clock draft around timer dispatch', () => {
  const f = fixture(),
    trace: string[] = []
  let before: Draft | undefined
  f.enqueue([{ event: corpse(), delay: 86400000 }])
  f.setDispatch((_event, draft) => {
    assert.equal(draft === before, true)
    trace.push('timer')
    f.stage('corpse', draft)
  })
  const tx = f.engine.prepareGameTimePassage(
    86400000,
    draft => {
      assert.equal(draft === before, true)
      trace.push('world')
    },
    draft => {
      before = draft
      trace.push('before')
      assert.equal(draft.gameClockMs(), 86400000)
    },
  )
  assert.deepEqual(trace, ['before', 'timer', 'world'])
  assert.deepEqual(f.ledger(), [])
  tx.commit()
  assert.deepEqual(f.ledger(), ['corpse'])
  assert.deepEqual(f.published, [])
  tx.flushEffects()
  assert.deepEqual(f.published, ['corpse'])
})
test('a late timer apply fault rewinds the day, RNG, queue, staged data and world effects together', () => {
  const f = fixture()
  f.enqueue([{ event: corpse(), delay: 86400000 }])
  const before = f.engine.snapshot()
  f.setDispatch((_event, draft) => {
    draft.random(1, 100)
    f.stage('corpse', draft)
    draft.enlist({
      apply() {
        throw Error('owned late apply fault')
      },
      rollback() {},
    })
  })
  const tx = f.engine.prepareGameTimePassage(86400000)
  assert.throws(() => tx.commit(), /owned late apply fault/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.ledger(), [])
  assert.deepEqual(f.published, [])
  f.setDispatch((_event, draft) => f.stage('retry', draft))
  const retry = f.engine.prepareGameTimePassage(86400000)
  retry.commit()
  retry.flushEffects()
  assert.equal(f.engine.clockMs, 86400000)
  assert.deepEqual(f.ledger(), ['retry'])
  assert.deepEqual(f.published, ['retry'])
})
test('a rescheduled timer uses the new current time; a restored queue continues from its genuine saved deadline', () => {
  const f = fixture()
  f.enqueue([{ event: focus(), delay: 600000 }])
  f.setDispatch((_event, draft) => draft.enqueueHostEvent(focus(), 600000))
  f.engine.prepareGameTimePassage(86400000).commit()
  const saved = f.engine.snapshot(),
    g = fixture()
  g.engine.prepareRestore(saved).commit()
  assert.equal(saved.scheduled[0]!.dueMs, 87000000)
  assert.deepEqual(g.engine.snapshot(), saved)
  g.engine.prepareGameTimePassage(599999).commit()
  assert.equal(g.calls.length, 0)
  g.engine.prepareGameTimePassage(1).commit()
  assert.equal(g.calls.length, 1)
  assert.equal(g.engine.clockMs, 87000000)
})
test('ordinary real frames keep their clamp and explicit passage rejects invalid or excessive amounts before callbacks', () => {
  const f = fixture()
  f.engine.prepareAdvance(86400000).commit()
  assert.equal(f.engine.clockMs, 2000)
  const before = f.engine.snapshot()
  for (const value of [-1, 0.5, NaN, Infinity, 86400001])
    assert.throws(() => f.engine.prepareGameTimePassage(value), /passage/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.calls, [])
  f.enqueue([{ event: stock(), delay: 0 }])
  f.engine.prepareGameTimePassage(0).commit()
  assert.equal(f.calls.length, 1)
  assert.equal(f.engine.clockMs, 2000)
})
test('zero-delay timer recursion keeps the existing execution budget and rolls back passage', () => {
  const f = fixture(2)
  f.enqueue([{ event: stock(), delay: 1 }])
  const before = f.engine.snapshot()
  f.setDispatch((event, draft) => {
    draft.random(1, 100)
    draft.enqueueHostEvent(event, 0)
  })
  assert.throws(() => f.engine.prepareGameTimePassage(86400000), /budget/i)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.published, [])
})
test('only the actual finalizer can observe the new Script clock after gameplay draft methods are revoked', () => {
  const f = fixture(),
    other = fixture()
  let retained: Draft | undefined
  f.setFinalizer(draft => {
    retained = draft
    assert.equal(f.engine.clockMs, 0)
    assert.equal(readClock(f.engine, draft), 86400000)
    assert.throws(() => draft.gameClockMs(), /no longer active/)
    assert.throws(() => readClock(other.engine, draft), /current finalizing draft/)
  })
  const tx = f.engine.prepareGameTimePassage(86400000)
  assert.ok(retained)
  assert.throws(() => readClock(f.engine, retained!), /current finalizing draft/)
  tx.commit()
  tx.flushEffects()
  assert.equal(f.engine.clockMs, 86400000)
  assert.throws(() => readClock(f.engine, retained!), /current finalizing draft/)
})
export type {}
