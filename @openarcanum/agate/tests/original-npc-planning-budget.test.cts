// SPDX-License-Identifier: GPL-3.0-or-later
import type BudgetType from '../dist-types/server/authority/AuthorityOriginalNpcPlanningBudget'
import type EngineType from '../dist-types/shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: {
  Budget: typeof BudgetType
  Engine: typeof EngineType
  begin: typeof import('../dist-types/server/authority/AuthorityOriginalNpcPlanningBudget').beginOriginalNpcPlanningBudget
  finish: typeof import('../dist-types/server/authority/AuthorityOriginalNpcPlanningBudget').finishOriginalNpcPlanningBudget
  capture: typeof import('../dist-types/server/authority/AuthorityOriginalNpcPlanningBudget').captureOriginalNpcPlanningBudget
  restore: typeof import('../dist-types/server/authority/AuthorityOriginalNpcPlanningBudget').restoreOriginalNpcPlanningBudget
}
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents:
          "export {default as Budget,beginOriginalNpcPlanningBudget as begin,finishOriginalNpcPlanningBudget as finish,captureOriginalNpcPlanningBudget as capture,restoreOriginalNpcPlanningBudget as restore} from './server/authority/AuthorityOriginalNpcPlanningBudget';export {default as Engine} from './shared/scripting/ScriptEngine';",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-npc-planning-budget.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const cold = { window: 0, initialized: false, count: 0, elapsed: 0 }
function fixture() {
  let budget: BudgetType,
    late = false,
    beforeSeal = false,
    early = false,
    prepared: any
  const engine = new api.Engine({
    seed: 123,
    resolver: {
      contentIdentity: 'owned-npc-planning-budget',
      resolve() {
        return undefined
      },
    },
    host: {
      getObject() {
        return null
      },
      isOff() {
        return false
      },
      prepareObjectWrites() {
        return { apply() {}, rollback() {} }
      },
      prepareFinalizedWorld(draft) {
        if (beforeSeal) throw Error('owned before budget seal')
        const r = budget.seal(draft)
        prepared = r
        return {
          ...r,
          apply() {
            if (!early) r.apply()
            if (late) throw Error('owned late budget apply')
          },
          publish() {
            r.publish()
            r.discard()
          },
        }
      },
    },
  })
  budget = new api.Budget(engine)
  return {
    engine,
    budget,
    prepare(action: (draft: ScriptTransactionDraft) => void) {
      return engine.prepareDraft(draft => {
        if (early)
          draft.enlist({
            apply() {
              prepared.apply()
            },
            rollback() {},
          })
        budget.begin(draft)
        action(draft)
      })
    },
    set early(v: boolean) {
      early = v
    },
    set late(v: boolean) {
      late = v
    },
    set beforeSeal(v: boolean) {
      beforeSeal = v
    },
    dispose() {
      budget.dispose()
      engine.dispose()
    },
  }
}
function publish(tx: ReturnType<EngineType['prepareDraft']>) {
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
}
function write(f: ReturnType<typeof fixture>, draft: ScriptTransactionDraft, count: number, elapsed = 0) {
  const r = f.budget.capture(draft)
  f.budget.replace(draft, r, {
    ...r.value,
    initialized: true,
    window: r.value.initialized ? r.value.window : Math.floor(require('node:perf_hooks').performance.now()) >>> 0,
    count,
    elapsed,
  })
}
test('native global budget strict edges, signed DWORD reset and zero-start timer are preserved', () => {
  const s = { window: 100, initialized: true, count: 10, elapsed: 250 }
  assert.deepEqual(api.begin(s, 1099), { admitted: true, value: { ...s, count: 11 } })
  assert.equal(api.begin({ ...s, count: 11 }, 1099).admitted, false)
  assert.equal(api.begin({ ...s, elapsed: 251 }, 1099).admitted, false)
  assert.deepEqual(api.begin(s, 1100), {
    admitted: true,
    value: { window: 1100, initialized: true, count: 1, elapsed: 0 },
  })
  assert.equal(api.begin({ window: 0xfffffff0, initialized: true, count: 3, elapsed: 7 }, 16).value.count, 4)
  assert.equal(api.finish({ ...s, elapsed: 5 }, 0xfffffff0, 16).elapsed, 37)
  assert.equal(api.finish(s, 0, 400).elapsed, 250)
  assert.equal(api.begin({ window: 0, initialized: true, count: 10, elapsed: 0 }, 0).value.count, 11)
})
test('same genuine draft coalesces actors into one committed budget and separate worlds remain isolated', () => {
  const f = fixture(),
    other = fixture()
  try {
    publish(
      f.prepare(d => {
        assert.equal(f.budget.begin(d) === f.budget.begin(d), true)
        write(f, d, 1)
        write(f, d, 2)
      }),
    )
    assert.equal(f.budget.snapshot().count, 2)
    assert.deepEqual(other.budget.snapshot(), { ageMs: null, count: 0, elapsed: 0 })
  } finally {
    f.dispose()
    other.dispose()
  }
})
test('atomic replacement refuses a stale revision and the genuine Engine abandons the entire candidate', () => {
  const f = fixture()
  try {
    assert.throws(
      () =>
        f.prepare(d => {
          const a = f.budget.capture(d),
            b = f.budget.capture(d)
          f.budget.replace(d, b, { ...b.value, initialized: true, count: 1 })
          f.budget.replace(d, a, { ...a.value, initialized: true, count: 2 })
        }),
      /stale|foreign/,
    )
    assert.deepEqual(f.budget.snapshot(), { ageMs: null, count: 0, elapsed: 0 })
    publish(f.prepare(d => write(f, d, 1)))
    assert.equal(f.budget.snapshot().count, 1)
  } finally {
    f.dispose()
  }
})
test('nested fallback searches finish against CURRENT candidate without erasing another actor charge', () => {
  const f = fixture()
  let late: (() => void) | undefined
  try {
    publish(
      f.prepare(d => {
        const a = f.budget.beginSearch(d),
          b = f.budget.beginSearch(d)
        assert.equal(a.admitted, true)
        assert.equal(b.admitted, true)
        b.finish!()
        const r = f.budget.capture(d)
        f.budget.replace(d, r, { ...r.value, elapsed: 123 })
        a.finish!()
        assert.equal(f.budget.capture(d).value.count, 2)
        assert.equal(f.budget.capture(d).value.elapsed >= 123, true)
        late = a.finish
      }),
    )
    assert.equal(f.budget.snapshot().count, 2)
    assert.throws(() => late!(), /draft|budget|expired/)
  } finally {
    f.dispose()
  }
})
test('passive operation rewind works after real draft poisoning and does not replace the original failure', () => {
  const f = fixture()
  try {
    assert.throws(
      () =>
        f.prepare(d => {
          const checkpoint = f.budget.checkpoint(d)
          try {
            f.budget.beginSearch(d)
            write(f, d, 7)
            d.guard(() => {
              throw Error('owned reached failure')
            })
          } catch (error) {
            f.budget.rewind(checkpoint)
            throw error
          }
        }),
      /owned reached failure/,
    )
    assert.deepEqual(f.budget.snapshot(), { ageMs: null, count: 0, elapsed: 0 })
    publish(f.prepare(d => write(f, d, 3)))
    assert.equal(f.budget.snapshot().count, 3)
  } finally {
    f.dispose()
  }
})
test('before-seal failure and late applied failure release the candidate, restore the exact prefix and retry', () => {
  for (const phase of ['before', 'applied']) {
    const f = fixture()
    try {
      publish(f.prepare(d => write(f, d, 2)))
      const before = f.budget.snapshot()
      if (phase === 'before') f.beforeSeal = true
      else f.late = true
      assert.throws(() => {
        const tx = f.prepare(d => write(f, d, 8))
        tx.commit()
      }, /owned (before|late)/)
      const after = f.budget.snapshot()
      assert.equal(after.count, before.count)
      assert.equal(after.elapsed, before.elapsed)
      f.beforeSeal = false
      f.late = false
      publish(f.prepare(d => write(f, d, 4)))
      assert.equal(f.budget.snapshot().count, 4)
    } finally {
      f.dispose()
    }
  }
})
test('relative age preserves zero-anchor initialization, signed wrap and held restore rollback/publication', () => {
  const image = api.capture({ window: 0, initialized: true, count: 4, elapsed: 7 }, 32)
  assert.deepEqual(image, { ageMs: 32, count: 4, elapsed: 7 })
  assert.deepEqual(api.restore(image, 16), { window: 0xfffffff0, initialized: true, count: 4, elapsed: 7 })
  assert.throws(() => api.restore({ ageMs: null, count: 1, elapsed: 0 }, 20), /uninitialized/)
  const f = fixture()
  try {
    publish(f.prepare(d => write(f, d, 2)))
    const before = f.budget.snapshot(),
      r = f.budget.prepareRestore({ ageMs: 100, count: 7, elapsed: 11 })
    assert.deepEqual(r.image, { ageMs: 100, count: 7, elapsed: 11 })
    assert.throws(() => f.budget.snapshot(), /quiescent/)
    r.apply()
    r.preflightRollback()
    r.rollback()
    assert.throws(() => f.budget.snapshot(), /quiescent/)
    r.discard()
    assert.equal(f.budget.snapshot().count, before.count)
    const retry = f.budget.prepareRestore({ ageMs: 100, count: 7, elapsed: 11 })
    retry.apply()
    retry.publish()
    assert.throws(() => f.budget.snapshot(), /quiescent/)
    retry.discard()
    assert.equal(f.budget.snapshot().count, 7)
    assert.equal(f.budget.snapshot().elapsed, 11)
  } finally {
    f.dispose()
  }
})
test('foreign genuine Engine draft and disposed owner cannot access or change another world budget', () => {
  const f = fixture(),
    other = fixture()
  try {
    assert.throws(
      () =>
        other.prepare(d => {
          f.budget.capture(d)
        }),
      /draft|runtime|current|active/i,
    )
    assert.deepEqual(f.budget.snapshot(), { ageMs: null, count: 0, elapsed: 0 })
    f.budget.dispose()
    assert.throws(() => f.prepare(d => {}), /disposed/)
  } finally {
    other.dispose()
    f.engine.dispose()
  }
})
test('rewinding an unfinished search clears its open count and rejects the old finish before retry', () => {
  const f = fixture()
  try {
    publish(
      f.prepare(d => {
        const checkpoint = f.budget.checkpoint(d),
          old = f.budget.beginSearch(d)
        assert.equal(old.admitted, true)
        f.budget.rewind(checkpoint)
        assert.throws(() => old.finish!(), /expired/)
        const next = f.budget.beginSearch(d)
        assert.equal(next.admitted, true)
        next.finish!()
        const released = f.budget.checkpoint(d)
        f.budget.releaseCheckpoint(released)
      }),
    )
    assert.equal(f.budget.snapshot().count, 1)
  } finally {
    f.dispose()
  }
})
test('a genuine earlier participant may install the finalized budget before its enlisted guard applies', () => {
  const f = fixture()
  try {
    f.early = true
    publish(f.prepare(d => write(f, d, 2)))
    assert.equal(f.budget.snapshot().count, 2)
    f.late = true
    assert.throws(() => f.prepare(d => write(f, d, 8)).commit(), /owned late budget apply/)
    assert.equal(f.budget.snapshot().count, 2)
    f.late = false
    publish(f.prepare(d => write(f, d, 3)))
    assert.equal(f.budget.snapshot().count, 3)
  } finally {
    f.dispose()
  }
})
