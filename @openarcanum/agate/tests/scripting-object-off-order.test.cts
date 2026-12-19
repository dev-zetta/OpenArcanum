// SPDX-License-Identifier: GPL-3.0-or-later
// Actual ScriptEngine staging contract with an owned host observer. This does
// not extend AuthorityScripts' admitted Off targets or implement item/light APIs.
import type { ScriptTransactionDraft, ServerScriptContext } from '../dist-types/shared/scripting/ScriptApi'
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
        "export {default as ScriptEngine} from './shared/scripting/ScriptEngine';export * from './shared/scripting/ScriptApi';",
      sourcefile: 'owned-off-staging.ts',
      resolveDir: path.join(root, '@openarcanum/agate/src'),
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
type Row = Readonly<{ kind: 'off'; targetId: string; off: boolean }> | Readonly<{ kind: 'host-item'; targetId: string }>
function fixture() {
  const object = Object.freeze({ id: 'owned-item', type: 'Generic' }),
    pending = new WeakMap<ScriptTransactionDraft, Row[]>(),
    drafts = new Set<ScriptTransactionDraft>(),
    published: string[] = [],
    definitions = new Map<string, any>()
  let physical = false,
    ledger: readonly Row[] = [],
    finalizeCalls = 0,
    preparations = 0,
    applications = 0,
    probes = 0,
    mode: 'ordinary' | 'failure' | 'equal' = 'ordinary',
    hookResult: unknown,
    denied = false,
    applyFault = false
  const staged = (draft: ScriptTransactionDraft) => {
    drafts.add(draft)
    let rows = pending.get(draft)
    if (!rows) {
      rows = []
      pending.set(draft, rows)
    }
    return rows
  }
  const host: any = {
    getObject: (id: string) => (id === object.id ? object : null),
    isOff: () => physical,
    prepareObjectWrites(writes: readonly { targetId: string; off: boolean }[]) {
      probes++
      if (denied || writes.some(row => row.targetId !== object.id)) throw Error('Owned Off target is unavailable')
      const before = physical,
        after = writes.length ? writes[writes.length - 1]!.off : before
      let applied = false
      return {
        apply() {
          applications++
          assert.equal(physical, before)
          physical = after
          applied = true
        },
        rollback() {
          if (applied) {
            physical = before
            applied = false
          }
        },
        discard() {},
      }
    },
    stageObjectOff(write: { targetId: string; off: boolean }, draft: ScriptTransactionDraft) {
      engine.assertDraft(draft)
      assert.equal(draft.objectIsOff(write.targetId), write.off)
      staged(draft).push(Object.freeze({ kind: 'off', targetId: write.targetId, off: write.off }))
      assert.equal(ledger.length, 0)
      assert.equal(physical, false)
      assert.equal(published.length, 0)
      return hookResult
    },
    currency: {
      amount(id: string, draft: ScriptTransactionDraft) {
        engine.assertDraft(draft)
        staged(draft).push(Object.freeze({ kind: 'host-item', targetId: id }))
        draft.invoke({ scriptId: 'off-order:inner', attacheeId: object.id })
        return 0
      },
    },
    finalizeDraft() {
      finalizeCalls++
    },
    prepareFinalizedWorld(draft: ScriptTransactionDraft, context: { restoring: boolean }) {
      preparations++
      assert.throws(() => engine.assertDraft(draft), /active draft/)
      if (context.restoring) return
      const rows = Object.freeze([...(pending.get(draft) ?? [])]),
        before = ledger
      let applied = false
      return {
        apply() {
          assert.equal(ledger === before, true)
          ledger = rows
          applied = true
          if (applyFault) throw Error('Owned final-world apply fault')
        },
        rollback() {
          if (applied) {
            assert.equal(ledger === rows, true)
            ledger = before
            applied = false
          }
        },
        publish() {
          published.push(...rows.map(row => (row.kind === 'off' ? `off:${row.off}` : row.kind)))
        },
        discard() {
          pending.delete(draft)
        },
      }
    },
    emitPresentation() {},
  }
  definitions.set(
    'off-order:outer',
    api.defineScript({
      id: 'off-order:outer',
      name: 'Owned ordered Off',
      realm: 'server',
      entryPoints: {
        0(ctx: ServerScriptContext) {
          ctx.game.toggleOff(ctx.attachee!, mode === 'equal' ? false : true)
          if (mode !== 'equal') ctx.game.goldAmount(ctx.attachee!)
          if (mode === 'failure') throw Error('Owned later callback fault')
          ctx.shared.variable(0).value++
          return api.flow.runDefault()
        },
        1(ctx: ServerScriptContext) {
          ctx.game.toggleOff(ctx.attachee!, true)
          return api.flow.runDefault()
        },
      },
    }),
  )
  definitions.set(
    'off-order:inner',
    api.defineScript({
      id: 'off-order:inner',
      name: 'Owned nested Off',
      realm: 'server',
      entryPoints: {
        0(ctx: ServerScriptContext) {
          ctx.game.toggleOff(ctx.attachee!, false)
          ctx.game.toggleOff(ctx.attachee!, false)
          return api.flow.runDefault()
        },
      },
    }),
  )
  const engine = new api.ScriptEngine({
    host,
    resolver: { contentIdentity: 'owned-off-order-v1', resolve: (id: string) => definitions.get(id) },
  })
  return {
    engine,
    host,
    object,
    published,
    drafts,
    ledger: () => ledger,
    physical: () => physical,
    counters: () => ({ finalizeCalls, preparations, applications, probes }),
    setMode(value: typeof mode) {
      mode = value
    },
    setHookResult(value: unknown) {
      hookResult = value
    },
    deny() {
      denied = true
    },
    failApply() {
      applyFault = true
    },
    prepare(entryLine = 0) {
      return engine.prepare({ scriptId: 'off-order:outer', entryLine, attacheeId: object.id })
    },
  }
}
const expected: readonly Row[] = [
  { kind: 'off', targetId: 'owned-item', off: true },
  { kind: 'host-item', targetId: 'owned-item' },
  { kind: 'off', targetId: 'owned-item', off: false },
]

test('changed Off transitions bracket a host item operation in one nested draft even when the net write cancels', () => {
  const f = fixture(),
    before = f.engine.snapshot(),
    transaction = f.prepare()
  assert.equal(f.drafts.size, 1)
  assert.deepEqual(f.ledger(), [])
  assert.equal(f.physical(), false)
  assert.deepEqual(f.published, [])
  assert.deepEqual(transaction.objectWrites, [], 'cancelled net Off still preserves both staged transitions')
  assert.deepEqual(f.counters(), { finalizeCalls: 1, preparations: 1, applications: 0, probes: 4 })
  assert.deepEqual(f.engine.snapshot(), before)
  transaction.commit()
  assert.deepEqual(f.ledger(), expected)
  assert.equal(f.physical(), false)
  assert.deepEqual(f.published, [])
  transaction.rollback()
  assert.deepEqual(f.ledger(), [])
  assert.deepEqual(f.engine.snapshot(), before)
  const retry = f.prepare()
  retry.commit()
  retry.flushEffects()
  retry.flushEffects()
  assert.deepEqual(f.ledger(), expected)
  assert.deepEqual(f.published, ['off:true', 'host-item', 'off:false'])
})
test('later invocation failure discards staged transitions without physical writes or publication', () => {
  const f = fixture(),
    before = f.engine.snapshot()
  f.setMode('failure')
  assert.throws(() => f.prepare(), /Owned later callback fault/)
  assert.deepEqual(f.ledger(), [])
  assert.equal(f.physical(), false)
  assert.deepEqual(f.published, [])
  assert.equal(f.counters().applications, 0)
  assert.equal(f.counters().finalizeCalls, 0)
  assert.equal(f.counters().preparations, 0)
  assert.deepEqual(f.engine.snapshot(), before)
})
test('a final-world apply fault rolls back both physical Off and already-installed ordered host data', () => {
  const f = fixture(),
    before = f.engine.snapshot()
  f.failApply()
  const transaction = f.prepare(1)
  assert.throws(() => transaction.commit(), /Owned final-world apply fault/)
  assert.equal(f.counters().applications, 1)
  assert.equal(f.physical(), false)
  assert.deepEqual(f.ledger(), [])
  assert.deepEqual(f.published, [])
  assert.deepEqual(f.engine.snapshot(), before)
})
test('equal Off writes still validate the target and do not invent transition callbacks', () => {
  const f = fixture()
  f.setMode('equal')
  const transaction = f.prepare()
  assert.equal(f.drafts.size, 0)
  assert.deepEqual(transaction.objectWrites, [])
  transaction.commit()
  assert.deepEqual(f.ledger(), [])
  const denied = fixture()
  denied.setMode('equal')
  denied.deny()
  assert.throws(() => denied.prepare(), /unavailable/)
  assert.equal(denied.drafts.size, 0)
  assert.equal(denied.counters().applications, 0)
})
test('async and nonvoid Off staging reject the draft before finalization', async () => {
  for (const result of [Promise.resolve(), Promise.reject(Error('Owned async Off staging')), 7]) {
    const f = fixture(),
      before = f.engine.snapshot()
    f.setHookResult(result)
    assert.throws(() => f.prepare(), /synchronously|without a result/)
    assert.deepEqual(f.ledger(), [])
    assert.equal(f.physical(), false)
    assert.deepEqual(f.published, [])
    assert.equal(f.counters().applications, 0)
    assert.equal(f.counters().finalizeCalls, 0)
    assert.deepEqual(f.engine.snapshot(), before)
  }
  await Promise.resolve()
})
test('checkpoint restoration applies final Off state without replaying invocation-time transitions', () => {
  const first = fixture(),
    transaction = first.prepare(1)
  transaction.commit()
  const saved = first.engine.snapshot()
  assert.equal(first.physical(), true)
  assert.deepEqual(first.ledger(), [{ kind: 'off', targetId: 'owned-item', off: true }])
  const fresh = fixture(),
    restored = fresh.engine.prepareRestore(saved)
  assert.equal(fresh.drafts.size, 0)
  assert.equal(fresh.physical(), false)
  assert.deepEqual(fresh.ledger(), [])
  restored.commit()
  assert.equal(fresh.physical(), true)
  assert.equal(fresh.drafts.size, 0)
  assert.deepEqual(fresh.ledger(), [])
  restored.rollback()
  assert.equal(fresh.physical(), false)
  assert.deepEqual(fresh.ledger(), [])
})
module.exports = {}
