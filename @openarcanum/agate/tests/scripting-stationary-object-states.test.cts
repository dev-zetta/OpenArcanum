// SPDX-License-Identifier: GPL-3.0-or-later
// Actual ScriptEngine and explicitly owned mutable host. This covers the trusted
// batch operation, not Source allocation/registry admission or native RunTo.
import type {
  ScriptHost,
  ScriptObject,
  ScriptDefinition,
  ScriptTransactionDraft,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Row = { id: string; mapId: string; location: readonly [number, number]; off: boolean }
let Engine: any, read: (owner: any, draft: ScriptTransactionDraft, rows: readonly Row[]) => void
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents: "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
        resolveDir: root,
        sourcefile: 'trusted-stationary-states.ts',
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
  compiled._compile(out.outputFiles[0]!.text, compiled.filename)
  Engine = compiled.exports.Engine
  const intrinsic = Engine.prototype.assertStationaryObjectStates
  read = (owner, draft, rows) => intrinsic.call(owner, draft, rows)
})
function fixture(count = 2, maxSteps = 1000) {
  const objects = new Map<string, ScriptObject>(),
    off = new Map<string, boolean>(),
    trace: string[] = []
  for (let i = 0; i < count; i++) {
    const id = 'actor' + i
    objects.set(id, { id, type: i === 0 ? 'Pc' : 'Npc', mapId: 'owned-map', location: [10 + i, 20 + i] })
    off.set(id, false)
  }
  let resolveObject: ((id: string) => ScriptObject | null) | undefined
  const definitions: ScriptDefinition[] = [
    {
      id: 'owned:off',
      name: 'Actual candidate Off write',
      realm: 'server',
      entryPoints: {
        0(ctx) {
          ctx.game.toggleOff(ctx.attachee!, false)
          return { kind: 'run-default' }
        },
      },
    },
    {
      id: 'owned:travel',
      name: 'Actual pending travel',
      realm: 'server',
      entryPoints: {
        0(ctx) {
          ctx.game.teleport(ctx.attachee!, 'other-map', [30, 40])
          return { kind: 'run-default' }
        },
      },
    },
  ]
  const host: ScriptHost = {
    getObject(id) {
      trace.push('object:' + id)
      return resolveObject ? resolveObject(id) : (objects.get(id) ?? null)
    },
    isOff(id) {
      trace.push('off:' + id)
      return off.get(id) ?? false
    },
    prepareObjectWrites(writes) {
      const previous = new Map(off)
      return {
        apply() {
          for (const row of writes) off.set(row.targetId, row.off)
        },
        rollback() {
          off.clear()
          for (const row of previous) off.set(...row)
        },
      }
    },
    prepareTeleports() {
      return { apply() {}, rollback() {} }
    },
    emitPresentation() {},
  }
  const engine = new Engine({
    host,
    maxSteps,
    seed: 7,
    resolver: {
      contentIdentity: 'owned-stationary-states',
      resolve: (id: string) => definitions.find(row => row.id === id),
    },
  })
  const rows = (): Row[] =>
    [...objects].map(([id, row]) => ({
      id,
      mapId: row.mapId!,
      location: [row.location![0], row.location![1]],
      off: off.get(id)!,
    }))
  return {
    engine,
    objects,
    off,
    trace,
    rows,
    setResolver(value: typeof resolveObject) {
      resolveObject = value
    },
    invoke(draft: ScriptTransactionDraft, id: string) {
      return draft.invoke({ scriptId: id, entryLine: 0, attacheeId: 'actor1', playerId: 'actor0' })
    },
  }
}
function publish(tx: any): void {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}

test('one trusted observation validates a large actual roster without raising the unchanged instruction cap', () => {
  const f = fixture(240, 2)
  try {
    const before = f.engine.snapshot()
    publish(
      f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
        read(f.engine, draft, f.rows())
        assert.equal(draft.gameClockMs(), 0)
        assert.equal(Object.hasOwn(draft, 'assertStationaryObjectStates'), false)
      }),
    )
    assert.equal(f.trace.filter(x => x.startsWith('object:')).length, 480)
    assert.equal(f.trace.filter(x => x.startsWith('off:')).length, 240)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
          read(f.engine, draft, f.rows())
          draft.gameClockMs()
          draft.gameClockMs()
        }),
      { code: 'SCRIPT_BUDGET' },
    )
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})
test('false candidate Off overrides true host Off and every independently supplied alias is still checked', () => {
  const f = fixture()
  f.off.set('actor1', true)
  const base = f.objects.get('actor0')!
  f.objects.set('source-player', { ...base, id: 'source-player' })
  f.off.set('source-player', false)
  try {
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      f.invoke(draft, 'owned:off')
      f.trace.length = 0
      read(
        f.engine,
        draft,
        f.rows().map(row => (row.id === 'actor1' ? { ...row, off: false } : row)),
      )
      assert.deepEqual(f.trace, [
        'object:actor0',
        'object:actor0',
        'off:actor0',
        'object:actor1',
        'object:actor1',
        'object:source-player',
        'object:source-player',
        'off:source-player',
      ])
    })
    publish(tx)
    assert.equal(f.off.get('actor1'), false)
    const expected = f.rows()
    expected[2] = { ...expected[2]!, location: [99, 99] }
    assert.throws(() => f.engine.prepareDraft((draft: ScriptTransactionDraft) => read(f.engine, draft, expected)), {
      code: 'UNSUPPORTED_OPERATION',
    })
  } finally {
    f.engine.dispose()
  }
})
test('map location and Off mismatches poison a caught draft and preserve its prior candidate', () => {
  const f = fixture()
  try {
    for (const patch of [{ mapId: 'another-map' }, { location: [99, 20] as const }, { off: true }]) {
      const before = f.engine.snapshot(),
        expected = f.rows()
      expected[0] = { ...expected[0]!, ...patch }
      assert.throws(
        () =>
          f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
            draft.setSharedFlag('owned', 1, 1)
            try {
              read(f.engine, draft, expected)
            } catch {}
          }),
        { code: 'UNSUPPORTED_OPERATION' },
      )
      assert.deepEqual(f.engine.snapshot(), before)
    }
    // Pose mismatch must preserve the old short circuit before host Off lookup.
    f.trace.length = 0
    const expected = f.rows()
    expected[0] = { ...expected[0]!, mapId: 'another-map' }
    assert.throws(() => f.engine.prepareDraft((draft: ScriptTransactionDraft) => read(f.engine, draft, expected)), {
      code: 'UNSUPPORTED_OPERATION',
    })
    assert.deepEqual(f.trace, ['object:actor0'])
  } finally {
    f.engine.dispose()
  }
})
test('the separate Off existence lookup refuses a host target disappearing after the matching pose read', () => {
  const f = fixture()
  let reads = 0
  try {
    const expected = f.rows(),
      before = f.engine.snapshot()
    f.setResolver(id => (id === 'actor0' && ++reads === 2 ? null : (f.objects.get(id) ?? null)))
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
          draft.setSharedFlag('owned', 1, 1)
          try {
            read(f.engine, draft, expected)
          } catch {}
        }),
      { code: 'OBJECT_NOT_FOUND' },
    )
    assert.deepEqual(f.trace, ['object:actor0', 'object:actor0'])
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})
test('real SDK pending travel and missing current targets refuse before stationary approval', () => {
  const f = fixture()
  try {
    const before = f.engine.snapshot()
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
          f.invoke(draft, 'owned:travel')
          try {
            read(f.engine, draft, f.rows())
          } catch {}
        }),
      { code: 'UNSUPPORTED_OPERATION' },
    )
    assert.deepEqual(f.engine.snapshot(), before)
    const expected = f.rows()
    f.objects.delete('actor1')
    assert.throws(() => f.engine.prepareDraft((draft: ScriptTransactionDraft) => read(f.engine, draft, expected)), {
      code: 'OBJECT_NOT_FOUND',
    })
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})
test('foreign and expired drafts plus malformed accessor duplicate and sparse rows cannot authorize the host read', () => {
  const f = fixture(),
    other = fixture()
  let retained: ScriptTransactionDraft | undefined,
    getterReads = 0
  try {
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      retained = draft
      const foreign = other.engine.prepareDraft((foreignDraft: ScriptTransactionDraft) => {
        assert.throws(() => read(f.engine, foreignDraft, f.rows()), { code: 'INVALID_INVOCATION' })
      })
      foreign.rollback()
      read(f.engine, draft, f.rows())
    })
    publish(tx)
    assert.throws(() => read(f.engine, retained!, f.rows()), { code: 'INVALID_INVOCATION' })
    const row = f.rows()[0]!,
      accessor = Object.defineProperty({ ...row }, 'off', {
        get() {
          getterReads++
          return false
        },
      }),
      duplicate = [row, row],
      sparse = new Array<Row>(1)
    for (const rows of [[accessor], duplicate, sparse])
      assert.throws(
        () =>
          f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
            try {
              read(f.engine, draft, rows)
            } catch {}
          }),
        { code: 'INVALID_INVOCATION' },
      )
    assert.equal(getterReads, 0)
  } finally {
    other.engine.dispose()
    f.engine.dispose()
  }
})
test('a valid batch does not prevent genuine late-apply rollback of shared state and Off writes', () => {
  const f = fixture()
  f.off.set('actor1', true)
  try {
    const before = f.engine.snapshot(),
      tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
        f.invoke(draft, 'owned:off')
        draft.setSharedFlag('owned', 1, 1)
        read(
          f.engine,
          draft,
          f.rows().map(row => (row.id === 'actor1' ? { ...row, off: false } : row)),
        )
        draft.enlist({
          apply() {
            throw Error('owned late stationary state failure')
          },
          rollback() {},
        })
      })
    assert.throws(() => tx.commit(), /owned late stationary state failure/)
    assert.equal(f.off.get('actor1'), true)
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})
