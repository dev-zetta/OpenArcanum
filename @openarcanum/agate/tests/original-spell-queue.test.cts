// SPDX-License-Identifier: GPL-3.0-or-later
// The actual shared ScriptEngine queue; owned dispatch ports, no Source run claim.
import type { ScriptTransactionDraft, ScriptSpellEvent } from '../src/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..'),
    built = await build({
      stdin: {
        contents:
          "export {default as Engine,readScriptHostEventDispatch,readScriptPreparedSpellQueue,readScriptFinalizingSpellEvents,assertScriptHostEventDispatch} from './shared/scripting/ScriptEngine'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = module.paths
  mod._compile(built.outputFiles[0]!.text, mod.filename)
  api = mod.exports
})
const event = (runId = 0, mode: 1 | 2 | 3 = 1): ScriptSpellEvent => ({
  kind: 'original-spell',
  nativeType: 5,
  holderId: null,
  runId,
  mode,
})
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
}
function fixture(
  t: import('node:test').TestContext,
  options: {
    dispatch?: (e: any, draft: ScriptTransactionDraft) => void
    finalize?: (draft: ScriptTransactionDraft) => void
    steps?: number
  } = {},
) {
  const delivered: any[] = [],
    finalized: any[] = []
  let objectReads = 0,
    discards = 0
  const engine = new api.Engine({
    maxSteps: options.steps ?? 10000,
    host: {
      getObject() {
        objectReads++
        throw Error('Unexpected object lookup')
      },
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft(draft: ScriptTransactionDraft) {
        finalized.push(api.readScriptFinalizingSpellEvents(engine, draft))
        options.finalize?.(draft)
      },
      dispatchHostEvent(e: any, draft: ScriptTransactionDraft) {
        api.assertScriptHostEventDispatch(engine, draft, e)
        delivered.push({ ...e })
        options.dispatch?.(e, draft)
      },
      discardHostEvent() {
        discards++
      },
    },
    resolver: {
      contentIdentity: 'owned-native5-queue',
      resolve() {
        throw Error('Unexpected script lookup')
      },
    },
  })
  t.after(() => engine.dispose())
  return {
    engine,
    delivered,
    finalized,
    reads: () => objectReads,
    discards: () => discards,
    enqueue(e = event(), delay = 1000) {
      commit(
        engine.prepareDraft((draft: ScriptTransactionDraft) => {
          draft.enqueueHostEvent(e, delay)
        }),
      )
    },
  }
}
test('native5 payload has no object holder and reaches the actual idle clock without an object lookup', t => {
  const f = fixture(t)
  let rows: any, revoked: any, id: string | undefined
  commit(
    f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      revoked = draft
      id = draft.enqueueHostEvent(event(511), 480000)
      rows = draft.originalSpellEvents(511)
    }),
  )
  assert.equal(id, 'call:1')
  assert.deepEqual(rows, [{ id: 'call:1', dueMs: 480000, event: event(511) }])
  assert.equal(Object.isFrozen(rows) && Object.isFrozen(rows[0]) && Object.isFrozen(rows[0].event), true)
  assert.throws(() => revoked.originalSpellEvents(511), /draft|active|expired|revoked/)
  commit(f.engine.prepareGameTimePassage(479999))
  assert.deepEqual(f.delivered, [])
  commit(f.engine.prepareGameTimePassage(1))
  assert.deepEqual(f.delivered, [event(511)])
  assert.equal(f.reads(), 0)
  assert.equal(f.discards(), 0)
})
test('ordinary enqueue retains duplicate modes and native equal-deadline newest-first order', t => {
  const f = fixture(t)
  commit(
    f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      for (const e of [event(0, 1), event(0, 2), event(1, 3), event(0, 1)]) draft.enqueueHostEvent(e, 1000)
    }),
  )
  assert.equal(f.engine.snapshot().scheduled.length, 4)
  commit(f.engine.prepareGameTimePassage(1000))
  assert.deepEqual(f.delivered, [event(0, 1), event(1, 3), event(0, 2), event(0, 1)])
})
test('run cancellation selects every mode or just mode1 and preserves other runs and global events', t => {
  const f = fixture(t)
  commit(
    f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      for (const e of [event(0, 1), event(0, 2), event(0, 3), event(1, 1), event(0, 1)]) draft.enqueueHostEvent(e, 1000)
      draft.enqueueHostEvent({ kind: 'original-newspaper', nativeType: 27, holderId: null }, 1000)
      assert.equal(draft.cancelOriginalSpellEvents(0, 1), 2)
      assert.deepEqual(
        draft.originalSpellEvents(0).map(r => r.event.mode),
        [2, 3],
      )
      assert.equal(draft.cancelOriginalSpellEvents(0), 2)
      assert.equal(draft.cancelOriginalSpellEvents(0), 0)
    }),
  )
  commit(f.engine.prepareGameTimePassage(1000))
  assert.deepEqual(f.delivered, [{ kind: 'original-newspaper', nativeType: 27, holderId: null }, event(1, 1)])
})
test('duration duplicate search sees every mode and same-draft cancellation without consuming a sequence', t => {
  const f = fixture(t)
  commit(
    f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      const id = draft.enqueueHostEvent(event(0, 2), 1000),
        found = draft.originalSpellEvents(0)[0]
      assert.equal(found?.id, id)
      assert.equal(found?.dueMs, 1000)
      // The lifetime host performs453FA0's search before ordinary enqueue.
      if (draft.originalSpellEvents(0).length === 0) draft.enqueueHostEvent(event(0, 1), 480000)
      assert.equal(draft.cancelOriginalSpellEvents(0), 1)
      assert.equal(draft.originalSpellEvents(0).length, 0)
      assert.equal(draft.enqueueHostEvent(event(0, 1), 480000), 'call:2')
    }),
  )
  assert.equal(f.engine.snapshot().nextCall, 3)
  assert.equal(f.engine.snapshot().scheduled.length, 1)
})
test('mode2 cancellation inside dispatch removes pending duration and leaves unrelated run untouched', t => {
  const f = fixture(t, {
    dispatch(e, draft) {
      if (e.kind === 'original-spell' && e.mode === 2) assert.equal(draft.cancelOriginalSpellEvents(e.runId), 2)
    },
  })
  commit(
    f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      draft.enqueueHostEvent(event(0, 1), 480000)
      draft.enqueueHostEvent(event(0, 2), 1000)
      draft.enqueueHostEvent(event(0, 3), 480000)
      draft.enqueueHostEvent(event(1, 1), 480000)
    }),
  )
  commit(f.engine.prepareGameTimePassage(1000))
  assert.deepEqual(f.delivered, [event(0, 2)])
  commit(f.engine.prepareGameTimePassage(479000))
  assert.deepEqual(f.delivered, [event(0, 2), event(1, 1)])
})
test('a wrapped zero delay is retained and dispatches at the next clock boundary', t => {
  const f = fixture(t)
  f.enqueue(event(), 0)
  assert.equal(f.engine.snapshot().scheduled[0].dueMs, 0)
  assert.deepEqual(f.delivered, [])
  commit(f.engine.prepareGameTimePassage(0))
  assert.deepEqual(f.delivered, [event()])
})
test('reentrant same-deadline enqueues follow the same native ordering in the current clock draft', t => {
  const f = fixture(t, {
    dispatch(e, draft) {
      if (e.runId === 0) {
        draft.enqueueHostEvent(event(2), 0)
        draft.enqueueHostEvent(event(3), 0)
      }
    },
  })
  commit(
    f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      draft.enqueueHostEvent(event(1), 1000)
      draft.enqueueHostEvent(event(0), 1000)
    }),
  )
  commit(f.engine.prepareGameTimePassage(1000))
  assert.deepEqual(
    f.delivered.map(e => e.runId),
    [0, 3, 2, 1],
  )
})
test('enqueue cancellation and callback effects roll back together after a late participant failure', t => {
  let value = 0
  const f = fixture(t, {
    dispatch(e, draft) {
      draft.cancelOriginalSpellEvents(e.runId)
      draft.enqueueHostEvent(event(2), 2000)
      draft.enlist({
        apply() {
          value = 1
        },
        rollback() {
          value = 0
        },
      })
      draft.enlist({
        apply() {
          throw Error('late native5 failure')
        },
        rollback() {},
      })
    },
  })
  f.enqueue(event(0, 2))
  f.enqueue(event(0, 1), 480000)
  const before = JSON.stringify(f.engine.snapshot()),
    tx = f.engine.prepareGameTimePassage(1000)
  assert.throws(() => tx.commit(), /late native5 failure/)
  tx.rollback()
  assert.equal(value, 0)
  assert.equal(JSON.stringify(f.engine.snapshot()), before)
})
test('committed undo restores the clock and canceled queue prefix and revokes its draft', t => {
  const f = fixture(t)
  f.enqueue()
  const before = JSON.stringify(f.engine.snapshot())
  let revoked: any
  const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
    revoked = draft
    draft.cancelOriginalSpellEvents(0)
    draft.enqueueHostEvent(event(1), 2000)
  })
  tx.commit()
  tx.preflightRollback()
  tx.rollback()
  assert.equal(JSON.stringify(f.engine.snapshot()), before)
  assert.throws(() => revoked.cancelOriginalSpellEvents(0))
  assert.throws(() => revoked.enqueueHostEvent(event(), 1))
})
test('save and fresh-engine restore retain both modes IDs deadlines sequence and dispatch order', t => {
  const first = fixture(t),
    fresh = fixture(t)
  commit(
    first.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      draft.enqueueHostEvent(event(0, 1), 480000)
      draft.enqueueHostEvent(event(0, 2), 1000)
      draft.enqueueHostEvent(event(511, 3), 1000)
    }),
  )
  const saved = JSON.stringify(first.engine.snapshot())
  commit(fresh.engine.prepareRestore(JSON.parse(saved)))
  assert.equal(JSON.stringify(fresh.engine.snapshot()), saved)
  commit(fresh.engine.prepareGameTimePassage(1000))
  assert.deepEqual(fresh.delivered, [event(511, 3), event(0, 2)])
  commit(fresh.engine.prepareGameTimePassage(479000))
  assert.deepEqual(fresh.delivered, [event(511, 3), event(0, 2), event(0, 1)])
  assert.equal(fresh.reads(), 0)
})
test('finalizing queue observations require the actual engine draft and captured entry ignores shadows', t => {
  let savedDraft: any, rows: any
  const f = fixture(t, {
    finalize(draft) {
      savedDraft = draft
      rows = api.readScriptFinalizingSpellEvents(f.engine, draft)
    },
  })
  f.engine.readFinalizingSpellEvents = () => {
    throw Error('shadow')
  }
  f.enqueue()
  assert.equal(rows.length, 1)
  assert.equal(Object.isFrozen(rows) && Object.isFrozen(rows[0].event), true)
  assert.throws(() => api.readScriptFinalizingSpellEvents(f.engine, savedDraft), /finalizing/)
  assert.throws(() => api.readScriptFinalizingSpellEvents({}, savedDraft))
  const other = fixture(t, {
    finalize(draft) {
      assert.throws(() => api.readScriptFinalizingSpellEvents(f.engine, draft), /finalizing/)
    },
  })
  other.enqueue()
})
test('malformed run mode holder and delay poison caught calls without changing the queue', t => {
  const f = fixture(t),
    before = JSON.stringify(f.engine.snapshot())
  for (const invalid of [
    { ...event(), runId: -1 },
    { ...event(), runId: 512 },
    { ...event(), runId: 0.5 },
    { ...event(), runId: '0' },
    { ...event(), mode: 0 },
    { ...event(), mode: 4 },
    { ...event(), mode: 1.5 },
    { ...event(), holderId: 'consumed-food' },
    { ...event(), nativeType: 6 },
    { ...event(), extra: 0 },
  ]) {
    assert.throws(() =>
      f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
        try {
          draft.enqueueHostEvent(invalid as any, 1000)
        } catch {}
      }),
    )
    assert.equal(JSON.stringify(f.engine.snapshot()), before)
  }
  for (const delay of [-1, 0x100000000, NaN, 1.5]) {
    assert.throws(() =>
      f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
        try {
          draft.enqueueHostEvent(event(), delay)
        } catch {}
      }),
    )
    assert.equal(JSON.stringify(f.engine.snapshot()), before)
  }
})
test('malformed cancellation observations and generic null-holder cancellation cannot erase spell timers', t => {
  const f = fixture(t)
  f.enqueue()
  const before = JSON.stringify(f.engine.snapshot())
  for (const action of [
    (d: any) => d.originalSpellEvents(512),
    (d: any) => d.cancelOriginalSpellEvents(-1),
    (d: any) => d.cancelOriginalSpellEvents(0, 0),
    (d: any) => d.cancelOriginalSpellEvents(0, 4),
    (d: any) => d.cancelHostEvents('original-spell', null),
  ]) {
    assert.throws(() =>
      f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
        try {
          action(draft)
        } catch {}
      }),
    )
    assert.equal(JSON.stringify(f.engine.snapshot()), before)
  }
})
test('malformed saved payloads cannot be restored or call actor suppliers', t => {
  const f = fixture(t)
  f.enqueue()
  const before = JSON.stringify(f.engine.snapshot())
  for (const patch of [{ holderId: 'consumed-food' }, { mode: 0 }, { runId: 512 }, { extra: 1 }, { nativeType: 27 }]) {
    const saved = JSON.parse(before)
    Object.assign(saved.scheduled[0].event, patch)
    assert.throws(() => f.engine.prepareRestore(saved))
    assert.equal(JSON.stringify(f.engine.snapshot()), before)
  }
  assert.equal(f.reads(), 0)
})
test('callback failures retain scheduled events and game clock for a deterministic retry', t => {
  let fault = true
  const f = fixture(t, {
    dispatch() {
      if (fault) throw Error('owned run dispatch fault')
    },
  })
  f.enqueue()
  const before = JSON.stringify(f.engine.snapshot())
  assert.throws(() => f.engine.prepareGameTimePassage(1000), /owned run dispatch fault/)
  assert.equal(JSON.stringify(f.engine.snapshot()), before)
  fault = false
  commit(f.engine.prepareGameTimePassage(1000))
  assert.equal(f.engine.snapshot().scheduled.length, 0)
})
test('ordinary real-time advance scales once and teardown prevents stale dispatch', t => {
  const f = fixture(t)
  f.enqueue(event(), 1000)
  commit(f.engine.prepareAdvance(125))
  assert.deepEqual(f.delivered, [event()])
  f.enqueue(event(1), 1000)
  f.engine.dispose()
  assert.throws(() => f.engine.prepareAdvance(125))
})
test('prepared queue joins authenticate the actual engine receipt and ignore its public candidate clone', t => {
  const f = fixture(t),
    other = fixture(t)
  f.enqueue()
  const tx = f.engine.prepareRestore(f.engine.snapshot())
  tx.candidate.scheduled.length = 0
  const actual = api.readScriptPreparedSpellQueue(f.engine, tx)
  assert.equal(actual.events.length, 1)
  assert.equal(
    Object.isFrozen(actual) && Object.isFrozen(actual.events) && Object.isFrozen(actual.events[0].event),
    true,
  )
  assert.throws(() => api.readScriptPreparedSpellQueue(other.engine, tx))
  assert.throws(() => api.readScriptPreparedSpellQueue(f.engine, { ...tx }))
  assert.throws(() => api.readScriptPreparedSpellQueue({}, tx))
  tx.rollback()
  assert.throws(() => api.readScriptPreparedSpellQueue(f.engine, tx), /terminal/)
})
test('prepared queue joins expire on newer commits publication and disposal', t => {
  const f = fixture(t)
  f.enqueue()
  const stale = f.engine.prepareRestore(f.engine.snapshot())
  f.enqueue(event(1))
  assert.throws(() => api.readScriptPreparedSpellQueue(f.engine, stale), /terminal/)
  stale.rollback()
  const tx = f.engine.prepareRestore(f.engine.snapshot())
  tx.commit()
  assert.equal(api.readScriptPreparedSpellQueue(f.engine, tx).events.length, 2)
  tx.flushEffects()
  assert.throws(() => api.readScriptPreparedSpellQueue(f.engine, tx), /terminal/)
  const disposed = f.engine.prepareRestore(f.engine.snapshot())
  f.engine.dispose()
  assert.throws(() => api.readScriptPreparedSpellQueue(f.engine, disposed), /terminal/)
})
test('dispatch identity distinguishes duplicate native payloads and expires with the exact callback', t => {
  const rows: any[] = [],
    ended: any[] = []
  const f = fixture(t, {
    dispatch(e, draft) {
      const row = api.readScriptHostEventDispatch(f.engine, draft, e)
      assert.equal(Object.isFrozen(row), true)
      rows.push(row)
      ended.push({ e, draft })
      assert.throws(() => api.readScriptHostEventDispatch(f.engine, draft, { ...e }))
      assert.throws(() => api.readScriptHostEventDispatch({}, draft, e))
    },
  })
  f.engine.assertHostEventDispatch = () => {
    throw Error('shadow')
  }
  f.enqueue(event(0, 2))
  f.enqueue(event(0, 2))
  commit(f.engine.prepareGameTimePassage(1000))
  assert.deepEqual(rows, [
    { id: 'call:2', dueMs: 1000 },
    { id: 'call:1', dueMs: 1000 },
  ])
  for (const old of ended)
    assert.throws(() => api.readScriptHostEventDispatch(f.engine, old.draft, old.e), /dispatched/)
})
test('a current foreign engine callback cannot read another engine dispatch identity', t => {
  const first = fixture(t),
    other = fixture(t, {
      dispatch(e, draft) {
        assert.throws(() => api.readScriptHostEventDispatch(first.engine, draft, e), /dispatched/)
      },
    })
  other.enqueue()
  commit(other.engine.prepareGameTimePassage(1000))
})
