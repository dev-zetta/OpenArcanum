// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine ScriptEngine final-host scope; no Source owner or gameplay grant.
import type { ScriptHost, ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents:
        "export {default as Engine,assertScriptFinalizingDraft,readScriptFinalizingObjectOff} from './shared/scripting/ScriptEngine';export {defineScript,flow} from './shared/scripting/ScriptApi';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-finalizing-draft.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture(t: import('node:test').TestContext) {
  const object = { id: 'owned', type: 'Generic' },
    definitions = new Map<string, any>(),
    observed: boolean[] = [],
    calls: string[] = []
  let physical = false,
    action: ((ctx: any) => void) | undefined,
    lastDraft: ScriptTransactionDraft | undefined
  const host: ScriptHost = {
    getObject(id) {
      calls.push('object:' + id)
      return id === object.id ? object : null
    },
    isOff(id) {
      calls.push('off:' + id)
      return physical
    },
    prepareObjectWrites(writes) {
      const before = physical,
        after = writes.length ? writes.at(-1)!.off : before
      let applied = false
      return {
        apply() {
          physical = after
          applied = true
        },
        rollback() {
          if (applied) physical = before
        },
      }
    },
    emitPresentation() {},
  }
  definitions.set(
    'owned:finalizing',
    api.defineScript({
      id: 'owned:finalizing',
      name: 'Owned finalizing scope',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          action?.(ctx)
          return api.flow.skipDefault()
        },
      },
    }),
  )
  const engine = new api.Engine({
    host,
    resolver: { contentIdentity: 'owned-finalizing-v1', resolve: (id: string) => definitions.get(id) },
  })
  t.after(() => engine.dispose())
  const check = (draft: ScriptTransactionDraft) => api.assertScriptFinalizingDraft(engine, draft)
  const off = (draft: ScriptTransactionDraft, id = 'owned') => api.readScriptFinalizingObjectOff(engine, draft, id)
  return {
    engine,
    host,
    object,
    observed,
    calls,
    check,
    off,
    get draft() {
      return lastDraft!
    },
    physical(value: boolean) {
      physical = value
    },
    action(value: typeof action) {
      action = value
    },
    prepare(prepare?: (draft: ScriptTransactionDraft) => void) {
      return engine.prepareDraft((draft: ScriptTransactionDraft) => {
        lastDraft = draft
        prepare?.(draft)
        draft.invoke({ scriptId: 'owned:finalizing', attacheeId: object.id })
      })
    },
  }
}
test('only synchronous final host callbacks authenticate the revoked draft and read its actual staged Off', t => {
  const f = fixture(t),
    states: string[] = []
  f.action(ctx => ctx.game.toggleOff(ctx.attachee, true))
  f.host.prepareObjectConsequences = (_writes, draft) => {
    assert.throws(() => f.check(draft), /current finalizing draft/)
    return undefined
  }
  f.host.finalizeDraft = draft => {
    states.push('finalize')
    f.check(draft)
    assert.equal(f.off(draft), true)
    assert.throws(() => f.engine.assertDraft(draft), /active draft/)
    assert.throws(() => draft.objectIsOff('owned'), { code: 'EXPIRED_DRAFT' })
  }
  f.host.prepareFinalizedWorld = draft => {
    states.push('world')
    f.check(draft)
    assert.equal(f.off(draft), true)
    return {
      preflightApply() {
        assert.throws(() => f.check(draft), /current finalizing draft/)
      },
      apply() {
        assert.throws(() => f.off(draft), /current finalizing draft/)
      },
      rollback() {},
      publish() {
        assert.throws(() => f.check(draft), /current finalizing draft/)
      },
    }
  }
  const tx = f.prepare(draft => {
    f.engine.assertDraft(draft)
    assert.throws(() => f.check(draft), /current finalizing draft/)
    assert.throws(() => f.off(draft), /current finalizing draft/)
  })
  assert.deepEqual(states, ['finalize', 'world'])
  assert.deepEqual(tx.objectWrites, [{ targetId: 'owned', off: true }])
  assert.throws(() => f.check(f.draft), /current finalizing draft/)
  assert.throws(() => f.off(f.draft), /current finalizing draft/)
  tx.commit()
  tx.flushEffects()
  assert.equal(f.engine.snapshot().off.owned, true)
})
test('finalizing Off preserves host fallback, explicit false and actual object existence', t => {
  const f = fixture(t)
  f.physical(true)
  f.host.finalizeDraft = draft => {
    assert.equal(f.off(draft), true)
  }
  const plain = f.prepare()
  plain.rollback()
  f.action(ctx => ctx.game.toggleOff(ctx.attachee, false))
  f.host.finalizeDraft = draft => {
    assert.equal(f.off(draft), false)
    assert.throws(() => f.off(draft, 'missing'), { code: 'OBJECT_NOT_FOUND' })
  }
  const staged = f.prepare()
  assert.deepEqual(staged.objectWrites, [{ targetId: 'owned', off: false }])
  staged.rollback()
})
test('copied, foreign, replayed and shadowed public draft readers cannot change the current finalizer identity', t => {
  const f = fixture(t),
    other = fixture(t)
  let old: ScriptTransactionDraft | undefined
  f.host.finalizeDraft = draft => {
    f.check(draft)
    assert.throws(() => api.assertScriptFinalizingDraft(other.engine, draft), /current finalizing draft/)
    const copied = { ...draft }
    assert.throws(() => f.check(copied), /current finalizing draft/)
    assert.throws(() => f.off(copied), /current finalizing draft/)
    assert.throws(() => api.assertScriptFinalizingDraft(Object.create(api.Engine.prototype), draft))
    if (old) assert.throws(() => f.check(old!), /current finalizing draft/)
    old = draft
    const a = Object.getOwnPropertyDescriptor(f.engine, 'assertFinalizingDraft'),
      b = Object.getOwnPropertyDescriptor(f.engine, 'readFinalizingObjectOff')
    Object.defineProperty(f.engine, 'assertFinalizingDraft', {
      configurable: true,
      value() {
        throw Error('unreached shadow assertion')
      },
    })
    Object.defineProperty(f.engine, 'readFinalizingObjectOff', {
      configurable: true,
      value() {
        throw Error('unreached shadow Off')
      },
    })
    try {
      f.check(draft)
      assert.equal(f.off(draft), false)
    } finally {
      if (a) Object.defineProperty(f.engine, 'assertFinalizingDraft', a)
      else Reflect.deleteProperty(f.engine, 'assertFinalizingDraft')
      if (b) Object.defineProperty(f.engine, 'readFinalizingObjectOff', b)
      else Reflect.deleteProperty(f.engine, 'readFinalizingObjectOff')
    }
    assert.throws(() => f.engine.prepareDraft(() => {}), /while preparing/)
  }
  const first = f.prepare()
  first.rollback()
  const second = f.prepare()
  second.rollback()
  assert.throws(() => f.check(old!), /current finalizing draft/)
})
test('finalizer throw, nonvoid and world preparation failure clear the scope before cleanup and retry', t => {
  for (const phase of ['finalize-throw', 'finalize-result', 'world-throw']) {
    const f = fixture(t)
    let captured: ScriptTransactionDraft | undefined,
      discards = 0
    f.host.finalizeDraft = draft => {
      captured = draft
      f.check(draft)
      if (phase === 'finalize-throw') throw Error('owned finalizer failure')
      if (phase === 'finalize-result') return 1 as never
    }
    f.host.prepareFinalizedWorld = draft => {
      captured = draft
      f.check(draft)
      throw Error('owned world failure')
    }
    assert.throws(
      () =>
        f.prepare(draft =>
          draft.enlist({
            apply() {},
            rollback() {},
            discard() {
              discards++
              assert.throws(() => f.check(draft), /current finalizing draft/)
            },
          }),
        ),
      /owned finalizer failure|without a return value|owned world failure/,
    )
    assert.equal(discards, 1)
    assert.throws(() => f.check(captured!), /current finalizing draft/)
    assert.throws(() => f.off(captured!), /current finalizing draft/)
    f.host.finalizeDraft = draft => {
      f.check(draft)
    }
    f.host.prepareFinalizedWorld = draft => {
      f.check(draft)
      return undefined
    }
    const retry = f.prepare()
    retry.rollback()
    assert.throws(() => f.check(f.draft), /current finalizing draft/)
  }
})
module.exports = {}
