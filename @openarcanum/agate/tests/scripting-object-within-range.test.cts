// SPDX-License-Identifier: GPL-3.0-or-later
// Actual ScriptEngine/Draft over a transactional authored host, following the
// existing stationary-object fixture. No Source world or actor admission claim.
// Native oracles: condition34 at4466DA -> FIRST44B960 -> LOCATION406DA0 ->
// unsigned-DWORD Chebyshev4B96F0. Expected constants below are independent.
import type {
  ScriptHost,
  ScriptObject,
  ScriptDefinition,
  ScriptOperand,
  NumberReference,
  ServerScriptContext,
  ScriptTransactionDraft,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Engine: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents: "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
        resolveDir: root,
        sourcefile: 'owned-native-range-tests.ts',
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
})
type Pose = { mapId?: string; location?: readonly [number, number]; type: 'Pc' | 'Npc' }
function fixture() {
  const player: Pose = { type: 'Pc', mapId: 'owned', location: [3, 4] },
    first: Pose = { type: 'Npc', mapId: 'owned', location: [84148, 90208] },
    second: Pose = { type: 'Npc', mapId: 'owned', location: [84183, 90240] },
    models = new Map<string, Pose>([
      ['0', player],
      ['16086.json', player],
      ['first', first],
      ['second', second],
    ]),
    selections = new Map<number, readonly string[]>(),
    trace: string[] = []
  let handler: (ctx: ServerScriptContext) => void = () => {},
    appliedTravel = 0
  const view = (id: string): ScriptObject | null => {
    const row = models.get(id)
    return row
      ? {
          id,
          type: row.type,
          ...(row.mapId === undefined ? {} : { mapId: row.mapId }),
          ...(row.location === undefined ? {} : { location: row.location }),
        }
      : null
  }
  const host: ScriptHost = {
    getObject(id) {
      trace.push('object:' + id)
      return view(id)
    },
    isOff() {
      return false
    },
    prepareObjectWrites() {
      return { apply() {}, rollback() {} }
    },
    select(selector) {
      trace.push('select:' + selector)
      return (selections.get(selector) ?? []).map(id => {
        const value = view(id)
        assert.equal(value !== null, true)
        return value!
      })
    },
    prepareTeleports(writes) {
      const rows = writes.map(write => {
        const row = models.get(write.targetId)!
        return { row, write, before: { ...row } }
      })
      return {
        apply() {
          for (const { row, write } of rows) {
            row.mapId = String(write.mapId)
            row.location = [...write.location] as [number, number]
          }
          appliedTravel++
        },
        rollback() {
          for (const { row, before } of rows) {
            row.mapId = before.mapId
            row.location = before.location
          }
        },
      }
    },
    emitPresentation() {},
  }
  const definition: ScriptDefinition = {
      id: 'owned:range',
      name: 'Native location predicate',
      realm: 'server',
      entryPoints: {
        0(ctx) {
          ctx.at(6, 'objWithinRange', 34)
          handler(ctx)
        },
      },
    },
    engine = new Engine({
      host,
      seed: 7,
      randomProfile: 'original-lcg15-v1',
      resolver: {
        contentIdentity: 'owned-native-range',
        resolve: (id: string) => (id === definition.id ? definition : undefined),
      },
    })
  // Create ordinary SDK data namespaces with a genuine no-op invocation before
  // taking baselines; their first allocation is not a query/RNG side effect.
  const priming = engine.prepare({ scriptId: definition.id, attacheeId: 'first', playerId: '0' })
  priming.commit()
  priming.flushEffects()
  assert.equal(priming.publicationErrors.length, 0)
  const invoke = (body: typeof handler, attacheeId: string | null = 'first', extraId: string | null = 'second') => {
    handler = body
    return engine.prepare({ scriptId: definition.id, attacheeId, extraId, playerId: '0' })
  }
  return {
    engine,
    models,
    player,
    first,
    second,
    selections,
    trace,
    invoke,
    view,
    setHandler(value: typeof handler) {
      handler = value
    },
    appliedTravel: () => appliedTravel,
  }
}
function publish(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
function numeric(value: number, name: string, trace: string[], side?: () => void): NumberReference {
  return {
    kind: 'number-reference',
    get value() {
      trace.push(name)
      side?.()
      return value
    },
    set value(_next: number) {
      throw Error('query wrote numeric operand')
    },
  }
}
const code = (error: unknown) => (error as { code?: unknown }).code

test('native range34 preserves Doc coordinate order and inclusive Chebyshev tile boundaries', () => {
  const f = fixture()
  try {
    const before = f.engine.snapshot(),
      results: boolean[] = []
    publish(
      f.invoke(ctx => {
        results.push(ctx.game.conditions.objWithinRange(ctx.attachee, 1, 90240, 84183))
      }),
    )
    assert.deepEqual(results, [false], 'actual Doc source delta is max(32,35)=35')
    for (const [at, radius, expected] of [
      [[84183, 90240], 0, true],
      [[84184, 90241], 1, true],
      [[84184, 90241], 0, false],
      [[84186, 90243], 3, true],
      [[84186, 90243], 2, false],
      [[90240, 84183], 1, false],
    ] as const) {
      f.first.location = at
      publish(
        f.invoke(ctx => {
          assert.equal(ctx.game.conditions.objWithinRange(ctx.attachee, radius, 90240, 84183), expected)
        }),
      )
    }
    f.first.mapId = 'another-current-map'
    f.first.location = [84183, 90240]
    publish(
      f.invoke(ctx => {
        assert.equal(ctx.game.conditions.objWithinRange(ctx.attachee, 0, 90240, 84183), true)
      }),
    )
    assert.deepEqual(f.engine.snapshot(), before, 'read-only query has no random/state effect')
  } finally {
    f.engine.dispose()
  }
})

test('native range34 consumes FIRST for ANY ALL and compound producers with a bounded roster', () => {
  const f = fixture()
  try {
    for (const selector of [2, 3, 13, 14]) {
      f.selections.set(selector, ['first', 'second'])
      publish(
        f.invoke(ctx =>
          assert.equal(ctx.game.conditions.objWithinRange(ctx.game.select(selector), 1, 90240, 84183), false),
        ),
      )
      f.selections.set(selector, ['second', 'first'])
      publish(
        f.invoke(ctx =>
          assert.equal(ctx.game.conditions.objWithinRange(ctx.game.select(selector), 1, 90240, 84183), true),
        ),
      )
    }
    // A later missing pose is not consumed by the native FIRST wrapper.
    f.models.set('unposed', { type: 'Npc' })
    f.selections.set(3, ['second', 'unposed'])
    publish(
      f.invoke(ctx => assert.equal(ctx.game.conditions.objWithinRange(ctx.game.select(3), 0, 90240, 84183), true)),
    )
    for (let i = 0; i < 100; i++) f.models.set('row' + i, { type: 'Npc', mapId: 'owned', location: [84183, 90240] })
    f.selections.set(
      3,
      Array.from({ length: 100 }, (_, i) => 'row' + i),
    )
    publish(
      f.invoke(ctx => assert.equal(ctx.game.conditions.objWithinRange(ctx.game.select(3), 0, 90240, 84183), true)),
    )
    const saved = f.engine.snapshot()
    f.selections.set(3, [...f.selections.get(3)!, 'second'])
    assert.throws(
      () =>
        f.invoke(ctx => {
          ctx.shared.variable(1).value = 1
          try {
            ctx.game.conditions.objWithinRange(ctx.game.select(3), 0, 90240, 84183)
          } catch {}
        }),
      error => code(error) === 'UNSUPPORTED_SELECTOR',
    )
    assert.deepEqual(f.engine.snapshot(), saved)
    const invalidScalar: ScriptOperand = {
      kind: 'selection',
      selector: 1,
      any: false,
      objects: [f.view('first')!, f.view('second')!],
    }
    assert.throws(
      () =>
        f.invoke(ctx => {
          try {
            ctx.game.conditions.objWithinRange(invalidScalar, 0, 90240, 84183)
          } catch {}
        }),
      error => code(error) === 'INVALID_OPERAND',
    )
    assert.deepEqual(f.engine.snapshot(), saved)
  } finally {
    f.engine.dispose()
  }
})

test('native range34 retains first identity before one ordered numeric read and then reads the fresh pose', () => {
  const f = fixture()
  try {
    const reads: string[] = [],
      first = { id: 'first', type: 'Npc' },
      selected: ScriptOperand = {
        kind: 'selection',
        selector: 3,
        any: true,
        objects: [first, { id: 'second', type: 'Npc' }],
      }
    publish(
      f.invoke(ctx => {
        assert.equal(
          ctx.game.conditions.objWithinRange(
            selected,
            numeric(1, 'range', reads, () => {
              first.id = 'second'
            }),
            numeric(90240, 'x', reads),
            numeric(84183, 'y', reads),
          ),
          false,
        )
      }),
    )
    assert.equal(first.id, 'second')
    assert.deepEqual(reads, ['range', 'x', 'y'])
    reads.length = 0
    publish(
      f.invoke(ctx => {
        assert.equal(
          ctx.game.conditions.objWithinRange(
            ctx.attachee,
            numeric(0, 'range', reads),
            numeric(90240, 'x', reads, () => {
              f.first.location = [84183, 90240]
            }),
            numeric(84183, 'y', reads),
          ),
          true,
        )
      }),
    )
    assert.deepEqual(reads, ['range', 'x', 'y'], 'pose must be read after all numeric operands')
  } finally {
    f.engine.dispose()
  }
})

test('native range34 preserves signed target OR unsigned distances and negative radius', () => {
  const f = fixture()
  try {
    // Native packed point sign-extends the first signed word before OR into
    // the high word. These constants do not call the implementation's helper.
    for (const [pose, range, x, y, expected] of [
      [[0xffffffff, 0xffffffff], 0, -1, 0, true],
      [[0x1234, 0xffffffff], 0, -1, 0x1234, false],
      [[0xffffffff, 0x80000000], 0, -0x80000000, 0, true],
      [[0xffffffff, 0], 0, 0, -1, true],
      [[0, 0xffffffff], 1, 0, 0, false],
      [[0, 0xffffffff], 0x7fffffff, 0, 0, false],
      [[0, 0], -1, 0, 0, false],
    ] as const) {
      f.first.location = pose
      publish(f.invoke(ctx => assert.equal(ctx.game.conditions.objWithinRange(ctx.attachee, range, x, y), expected)))
    }
  } finally {
    f.engine.dispose()
  }
})

test('native range34 refuses NULL empty malformed and missing poses without accepting a caught query fault', () => {
  const f = fixture()
  try {
    const reads: string[] = [],
      saved = f.engine.snapshot()
    assert.throws(
      () =>
        f.invoke(ctx => {
          ctx.shared.variable(1).value = 9
          try {
            ctx.game.conditions.objWithinRange(
              ctx.attachee,
              numeric(1, 'range', reads),
              numeric(2, 'x', reads),
              numeric(3, 'y', reads),
            )
          } catch {}
        }, null),
      error => code(error) === 'UNSUPPORTED_OPERATION',
    )
    assert.deepEqual(reads, ['range', 'x', 'y'])
    assert.deepEqual(f.engine.snapshot(), saved)
    reads.length = 0
    f.selections.set(3, [])
    assert.throws(
      () =>
        f.invoke(ctx => {
          try {
            ctx.game.conditions.objWithinRange(
              ctx.game.select(3),
              numeric(1, 'range', reads),
              numeric(2, 'x', reads),
              numeric(3, 'y', reads),
            )
          } catch {}
        }),
      error => code(error) === 'UNSUPPORTED_SELECTOR',
    )
    assert.deepEqual(reads, [])
    for (const patch of [
      { mapId: undefined },
      { location: undefined },
      { location: [1.5, 2] as const },
      { location: [NaN, 2] as const },
      { location: [Infinity, 2] as const },
      { location: [-1, 2] as const },
      { location: [0x100000000, 2] as const },
    ]) {
      f.first.mapId = 'owned'
      f.first.location = [84148, 90208]
      Object.assign(f.first, patch)
      assert.throws(
        () =>
          f.invoke(ctx => {
            ctx.shared.variable(1).value = 9
            try {
              ctx.game.conditions.objWithinRange(ctx.attachee, 1, 90240, 84183)
            } catch {}
          }),
        error => code(error) === 'UNSUPPORTED_OPERATION',
      )
      assert.deepEqual(f.engine.snapshot(), saved)
    }
    f.first.mapId = 'owned'
    f.first.location = [84148, 90208]
    assert.throws(
      () =>
        f.invoke(ctx => {
          try {
            ctx.game.conditions.objWithinRange(
              ctx.attachee,
              numeric(1, 'range', [], () => {
                f.models.delete('first')
              }),
              90240,
              84183,
            )
          } catch {}
        }),
      error => code(error) === 'OBJECT_NOT_FOUND',
    )
    assert.deepEqual(f.engine.snapshot(), saved)
    f.models.set('first', f.first)
    publish(f.invoke(ctx => assert.equal(ctx.game.conditions.objWithinRange(ctx.attachee, 1, 90240, 84183), false)))
  } finally {
    f.engine.dispose()
  }
})

test('native range34 rejects pending teleport aliases and late faults rewind its real ScriptDraft state', () => {
  const f = fixture()
  let retained: ((...args: ScriptOperand[]) => boolean) | undefined
  try {
    const saved = f.engine.snapshot(),
      before = [...f.player.location!] as [number, number]
    for (const [targetId, queryId] of [
      ['second', 'first'],
      ['0', '16086.json'],
    ] as const) {
      assert.throws(
        () =>
          f.invoke(ctx => {
            ctx.shared.variable(1).value = 42
            ctx.game.teleport({ id: targetId }, 'elsewhere', [20, 30])
            try {
              ctx.game.conditions.objWithinRange({ id: queryId }, 1, 0, 0)
            } catch {}
          }),
        error => code(error) === 'UNSUPPORTED_OPERATION',
      )
      assert.deepEqual(f.engine.snapshot(), saved)
      assert.deepEqual(f.player.location, before)
      assert.equal(f.appliedTravel(), 0)
    }
    f.setHandler(ctx => {
      assert.equal(ctx.game.conditions.objWithinRange(ctx.attachee, 1, 90240, 84183), false)
      ctx.shared.variable(2).value = ctx.game.random(1, 100)
    })
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      draft.invoke({ scriptId: 'owned:range', attacheeId: 'first', playerId: '0' })
      draft.setSharedFlag('owned', 1, 1)
      draft.enlist({
        apply() {
          throw undefined
        },
        rollback() {},
      })
    })
    let failed = false
    try {
      tx.commit()
    } catch {
      failed = true
    }
    assert.equal(failed, true)
    assert.deepEqual(f.engine.snapshot(), saved)
    publish(
      f.invoke(ctx => {
        retained = ctx.game.conditions.objWithinRange
        assert.equal(retained(ctx.attachee, 1, 90240, 84183), false)
      }),
    )
    assert.throws(
      () => retained!({ id: 'first' }, 1, 90240, 84183),
      error => code(error) === 'EXPIRED_DRAFT' && (error as Error).message === 'Script draft is no longer active',
    )
  } finally {
    f.engine.dispose()
  }
})
