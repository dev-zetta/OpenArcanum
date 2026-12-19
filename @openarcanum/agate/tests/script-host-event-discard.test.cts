import type { ScriptHost, ScriptHostEvent, ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'

const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
let dispatch: typeof import('../dist-types/shared/scripting/ScriptEngine').assertScriptHostEventDispatch
let discard: typeof import('../dist-types/shared/scripting/ScriptEngine').assertScriptHostEventDiscard

before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: `export {default as Engine,assertScriptHostEventDispatch as dispatch,assertScriptHostEventDiscard as discard} from './shared/scripting/ScriptEngine'`,
        resolveDir: path.resolve(__dirname, '../src'),
        sourcefile: 'discard-events-tests.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    compiled = new Module(__filename + '.bundle.cjs', module) as NodeModule & {
      _compile(source: string, file: string): void
    }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = module.paths
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  ;({ Engine, dispatch, discard } = compiled.exports)
})

const event = (holderId: string | null): ScriptHostEvent => ({
  kind: 'original-corpse-decay',
  nativeType: 24,
  holderId,
  scheduledAtSeconds: 54000,
})
function fixture() {
  let destroyed = false,
    consumed = 0,
    fail = false,
    captured: Readonly<{ event: Readonly<ScriptHostEvent>; draft: ScriptTransactionDraft }> | undefined
  const calls: string[] = [],
    host: ScriptHost = {
      getObject: id => (id === 'blood' ? { id, type: 'Scenery' } : null),
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      items: {
        isDestroyed: () => destroyed,
        destroy() {
          throw Error('unused destruction operation')
        },
        destroyNamed() {
          throw Error('unused named destruction operation')
        },
      },
      discardHostEvent: (event, draft) => {
        discard(engine, draft, event)
        assert.throws(() => dispatch(engine, draft, event), { code: 'INVALID_INVOCATION' })
        assert.throws(() => discard(engine, draft, { ...event }), { code: 'INVALID_INVOCATION' })
        captured = { event, draft }
        calls.push('discard:' + event.holderId)
        let applied = false
        draft.enlist({
          apply() {
            consumed++
            applied = true
          },
          rollback() {
            if (applied) {
              consumed--
              applied = false
            }
          },
        })
        if (fail) throw Error('owned discarded-timer fault')
      },
      dispatchHostEvent: (event, draft) => {
        dispatch(engine, draft, event)
        assert.throws(() => discard(engine, draft, event), { code: 'INVALID_INVOCATION' })
        calls.push('dispatch:' + event.holderId)
      },
    },
    engine = new Engine({ host, resolver: { contentIdentity: 'owned-discard-events-v1', resolve: () => undefined } })
  const enqueue = (target: string | null) => {
    const tx = engine.prepareHostDraft(d => {
      d.enqueueHostEvent(event(target), 1000)
    })
    tx.commit()
    tx.flushEffects()
  }
  return {
    engine,
    host,
    calls,
    enqueue,
    get captured() {
      return captured
    },
    get consumed() {
      return consumed
    },
    destroy() {
      destroyed = true
    },
    fail() {
      fail = true
    },
    retry() {
      fail = false
    },
  }
}

test('null and destroyed due timers receive only exact synchronous discard authority, and their ledger rewinds with the clock', () => {
  const f = fixture()
  f.enqueue('blood')
  f.enqueue(null)
  f.destroy()
  const before = f.engine.snapshot(),
    tx = f.engine.prepareAdvance(125)
  // Native45B8C0 inserts before an existing equal date, including discard.
  assert.deepEqual(f.calls, ['discard:null', 'discard:blood'])
  assert.equal(f.consumed, 0)
  assert.deepEqual(f.engine.snapshot(), before)
  const captured = f.captured!
  assert.throws(() => discard(f.engine, captured.draft, captured.event), { code: 'INVALID_INVOCATION' })
  tx.commit()
  assert.equal(f.consumed, 2)
  assert.equal(f.engine.snapshot().scheduled.length, 0)
  tx.rollback()
  assert.equal(f.consumed, 0)
  assert.deepEqual(f.engine.snapshot(), before)
  const retry = f.engine.prepareAdvance(125)
  retry.commit()
  retry.flushEffects()
  assert.equal(f.consumed, 2)
  f.engine.dispose()
})

test('a discard failure preserves the actual timer and clock; retry has fresh authority', () => {
  const f = fixture()
  f.enqueue('blood')
  f.destroy()
  const before = f.engine.snapshot()
  f.fail()
  assert.throws(() => f.engine.prepareAdvance(125), /owned discarded-timer fault/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.consumed, 0)
  const old = f.captured!
  f.retry()
  const tx = f.engine.prepareAdvance(125)
  assert.throws(() => discard(f.engine, old.draft, old.event), { code: 'INVALID_INVOCATION' })
  tx.commit()
  tx.flushEffects()
  assert.equal(f.consumed, 1)
  f.engine.dispose()
})

test('live timer dispatch and explicit cancellation cannot borrow discarded-event authority', () => {
  const f = fixture()
  f.enqueue('blood')
  const tx = f.engine.prepareAdvance(125)
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(f.calls, ['dispatch:blood'])
  assert.equal(f.consumed, 0)
  f.enqueue('blood')
  const cancel = f.engine.prepareHostDraft(d => {
    assert.equal(d.cancelHostEvents('original-corpse-decay', 'blood'), 1)
  })
  cancel.commit()
  cancel.flushEffects()
  f.destroy()
  const clock = f.engine.prepareAdvance(125)
  clock.commit()
  clock.flushEffects()
  assert.deepEqual(f.calls, ['dispatch:blood'])
  assert.equal(f.consumed, 0)
  f.engine.dispose()
})

test('foreign engines, copied events and ended callbacks never authenticate a dropped timer', () => {
  const f = fixture(),
    other = fixture()
  f.enqueue('blood')
  f.destroy()
  const original = f.host.discardHostEvent!
  f.host.discardHostEvent = (event, draft) => {
    assert.throws(() => discard(other.engine, draft, event), { code: 'INVALID_INVOCATION' })
    original(event, draft)
  }
  const tx = f.engine.prepareAdvance(125)
  tx.commit()
  tx.flushEffects()
  const prior = f.captured!
  assert.throws(() => discard(f.engine, prior.draft, prior.event), { code: 'INVALID_INVOCATION' })
  f.engine.dispose()
  other.engine.dispose()
})

test('asynchronous discard handlers fail without consuming a saved timer or leaking authority', () => {
  const f = fixture()
  f.enqueue('blood')
  f.destroy()
  const before = f.engine.snapshot()
  f.host.discardHostEvent = (() => Promise.resolve()) as unknown as ScriptHost['discardHostEvent']
  assert.throws(() => f.engine.prepareAdvance(125), /synchronous/)
  assert.deepEqual(f.engine.snapshot(), before)
  f.engine.dispose()
})

test('hosts without lifecycle bookkeeping retain the established destroyed-timer consumption policy', () => {
  const f = fixture()
  f.enqueue('blood')
  f.destroy()
  delete f.host.discardHostEvent
  const tx = f.engine.prepareAdvance(125)
  tx.commit()
  tx.flushEffects()
  assert.equal(f.engine.snapshot().scheduled.length, 0)
  assert.deepEqual(f.calls, [])
  f.engine.dispose()
})
