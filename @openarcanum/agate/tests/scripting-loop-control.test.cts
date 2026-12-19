import type {
  ScriptDefinition,
  ScriptHost,
  ScriptInvocation,
  ScriptObject,
  ScriptPresentation,
  ServerHandler,
  ServerScriptContext,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..')
let api: typeof import('../dist-types/shared/scripting/ScriptApi')
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `export * as api from './shared/scripting/ScriptApi.ts';
    export {default as Engine} from './shared/scripting/ScriptEngine.ts';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-loop-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  ;({ api, Engine } = compiled.exports)
})
type Row = readonly [condition: number, action: number, otherwise?: number]
function script(id: string, rows: readonly Row[], handlers: readonly ServerHandler[], flags = 0): ScriptDefinition {
  assert.equal(rows.length, handlers.length)
  return api.defineScript({
    id,
    name: id,
    realm: 'server',
    scriptFlags: flags,
    loopFlow: {
      version: 1,
      rows: rows.map(([condition, action, otherwise = 0]) => ({ condition, action, otherwise })),
    },
    entryPoints: Object.fromEntries(handlers.map((handler, line) => [line, handler])),
  })
}
function fixture(definitions: ScriptDefinition[], maxSteps = 1000) {
  const objects = new Map<string, ScriptObject>([
    ['pc', { id: 'pc', type: 'Pc' }],
    ...['a', 'b', 'c'].map(id => [id, { id, type: 'Npc' }] as [string, ScriptObject]),
  ])
  const off = new Map([...objects.keys()].map(id => [id, false])),
    effects: ScriptPresentation[] = [],
    selections: number[] = []
  let selected = ['a', 'b']
  const host: ScriptHost = {
    getObject: id => objects.get(id) ?? null,
    isOff: id => off.get(id) ?? false,
    select: selector => {
      selections.push(selector)
      assert.equal(selector, 8, 'focus10 must never reach a host producer')
      return selected.map(id => objects.get(id)!)
    },
    prepareObjectWrites: writes => {
      const before = new Map(off)
      return {
        apply() {
          for (const write of writes) off.set(write.targetId, write.off)
        },
        rollback() {
          off.clear()
          for (const row of before) off.set(...row)
        },
      }
    },
    emitPresentation: effect => effects.push(effect),
  }
  const definitionsById = new Map(definitions.map(d => [d.id, d]))
  const engine = new Engine({
    host,
    maxSteps,
    resolver: { contentIdentity: 'owned-native-loop-control-v1', resolve: id => definitionsById.get(id) },
  })
  const invoke = (id: string, extra: Partial<ScriptInvocation> = {}) =>
    engine.prepare({ scriptId: id, triggererId: 'pc', attacheeId: 'a', playerId: 'pc', ...extra })
  return {
    engine,
    objects,
    off,
    effects,
    selections,
    setSelected(ids: string[]) {
      selected = ids
    },
    invoke,
    run: (id: string, extra: Partial<ScriptInvocation> = {}) => {
      const tx = invoke(id, extra)
      tx.commit()
      tx.flushEffects()
      return tx
    },
    text: () =>
      effects.map(effect => {
        assert.ok(effect.type === 'message')
        return effect.text
      }),
  }
}
const focus = (ctx: ServerScriptContext) => ctx.game.select(10).objects[0]?.id ?? 'nil'

test('loop18 captures ordered members once; nested18 is lazy no-op and final scalar focus is retained', () => {
  let f: ReturnType<typeof fixture>,
    nestedOperandCalls = 0
  const d = script(
    'loop:ordered',
    [
      [0, 18],
      [0, 18],
      [0, 23],
      [0, 19],
      [0, 1],
    ],
    [
      ctx => ctx.game.loopFor(() => ctx.game.select(8)),
      ctx =>
        ctx.game.loopFor(() => {
          nestedOperandCalls++
          throw new Error('active18 must not evaluate its operand')
        }),
      ctx => {
        const id = focus(ctx)
        ctx.ui.message('body:' + id)
        if (id === 'a') f.setSelected(['c'])
        return api.flow.next()
      },
      ctx => ctx.game.loopEnd(),
      ctx => {
        ctx.ui.message('after:' + focus(ctx))
        return api.flow.skipDefault()
      },
    ],
  )
  f = fixture([d])
  f.run(d.id)
  assert.deepEqual(f.text(), ['body:a', 'body:b', 'after:b'])
  assert.deepEqual(f.selections, [8])
  assert.equal(nestedOperandCalls, 0)
})

test('empty18 scans first unconditional true End; conditional/false End and nested For do not match', () => {
  const d = script(
    'loop:empty',
    [
      [0, 18],
      [4, 19, 19],
      [0, 18],
      [0, 19],
      [0, 23],
      [0, 19],
      [0, 1],
    ],
    [
      ctx => ctx.game.loopFor(() => ctx.game.select(8)),
      () => {
        throw new Error('conditional End is skipped without evaluating its condition')
      },
      () => {
        throw new Error('nested For is scan metadata, not executed')
      },
      () => {
        throw new Error('matching End itself is skipped')
      },
      ctx => {
        ctx.ui.message('after-first-end:' + focus(ctx))
        return api.flow.next()
      },
      ctx => ctx.game.loopEnd(),
      () => api.flow.skipDefault(),
    ],
  )
  const f = fixture([d])
  f.setSelected([])
  f.run(d.id)
  assert.deepEqual(f.text(), ['after-first-end:nil'])
  assert.deepEqual(f.selections, [8])
})

test('conditional false-clause End controls an active loop but is not an empty-loop scan terminator', () => {
  const d = script(
    'loop:conditional-end',
    [
      [0, 18],
      [0, 23],
      [4, 0, 19],
      [0, 1],
    ],
    [
      ctx => ctx.game.loopFor(() => ctx.game.select(8)),
      ctx => {
        ctx.ui.message(focus(ctx))
        return api.flow.next()
      },
      ctx => (ctx.game.conditions.eq(0, 1) ? api.flow.next() : ctx.game.loopEnd()),
      () => api.flow.skipDefault(),
    ],
  )
  const f = fixture([d])
  f.run(d.id)
  assert.deepEqual(f.text(), ['a', 'b'])
  f.setSelected([])
  f.run(d.id)
  assert.deepEqual(f.text(), ['a', 'b'])
  assert.deepEqual(f.selections, [8, 8])
})

test('nil scalar iterates once and focus10 keeps nil predicate semantics before and after an empty set', () => {
  const d = script(
    'loop:nil',
    [
      [0, 18],
      [0, 23],
      [0, 19],
      [0, 18],
      [0, 23],
      [0, 19],
      [0, 1],
    ],
    [
      ctx => {
        assert.equal(ctx.game.conditions.objIsDead(ctx.game.select(10)), true)
        return ctx.game.loopFor(() => null)
      },
      ctx => {
        ctx.ui.message('scalar:' + focus(ctx))
        assert.equal(ctx.game.conditions.objIsDead(ctx.game.select(10)), true)
        return api.flow.next()
      },
      ctx => ctx.game.loopEnd(),
      ctx => ctx.game.loopFor(() => ctx.game.select(8)),
      () => {
        throw new Error('empty quantified set must not iterate')
      },
      ctx => ctx.game.loopEnd(),
      ctx => {
        ctx.ui.message('after:' + focus(ctx))
        return api.flow.skipDefault()
      },
    ],
  )
  const f = fixture([d])
  f.setSelected([])
  f.run(d.id)
  assert.deepEqual(f.text(), ['scalar:nil', 'after:nil'])
  assert.deepEqual(f.selections, [8])
})

test('Break scans from stored body start after arbitrary jump; fresh entry has no active loop or stale focus', () => {
  const d = script(
    'loop:break',
    [
      [0, 18],
      [0, 23],
      [0, 3],
      [0, 19],
      [0, 1],
      [0, 20],
      [0, 1],
    ],
    [
      ctx => ctx.game.loopFor(() => ctx.game.select(8)),
      ctx => {
        ctx.ui.message('body:' + focus(ctx))
        return api.flow.next()
      },
      () => api.flow.jumpByLine(5),
      ctx => ctx.game.loopEnd(),
      ctx => {
        ctx.ui.message('after:' + focus(ctx))
        return api.flow.skipDefault()
      },
      ctx => ctx.game.loopBreak(),
      () => api.flow.skipDefault(),
    ],
  )
  const f = fixture([d])
  f.run(d.id)
  f.run(d.id, { entryLine: 3 })
  f.run(d.id, { entryLine: 5 })
  assert.deepEqual(f.text(), ['body:a', 'after:a', 'after:nil'])
  assert.deepEqual(f.selections, [8])
})

test('nested script call owns an independent loop slot and restores the callers retained focus', () => {
  const inner = script(
    'loop:inner',
    [
      [0, 18],
      [0, 23],
      [0, 19],
      [0, 1],
    ],
    [
      ctx => ctx.game.loopFor(() => ({ id: 'c' })),
      ctx => {
        ctx.ui.message('inner:' + focus(ctx))
        return api.flow.next()
      },
      ctx => ctx.game.loopEnd(),
      () => api.flow.skipDefault(),
    ],
  )
  const outer = script(
    'loop:outer',
    [
      [0, 18],
      [0, 23],
      [0, 19],
      [0, 1],
    ],
    [
      ctx => ctx.game.loopFor(() => ctx.game.select(8)),
      ctx => {
        const before = focus(ctx)
        ctx.game.call(inner.id)
        assert.equal(focus(ctx), before)
        ctx.ui.message('outer:' + before)
        return api.flow.next()
      },
      ctx => ctx.game.loopEnd(),
      () => api.flow.skipDefault(),
    ],
  )
  const f = fixture([outer, inner])
  f.run(outer.id)
  assert.deepEqual(f.text(), ['inner:c', 'outer:a', 'inner:c', 'outer:b'])
  assert.deepEqual(f.selections, [8])
})

test('missing End scans beyond first missing row without automatic removal or executing the skipped body', () => {
  const d = script(
    'loop:missing',
    [
      [0, 18],
      [0, 23],
    ],
    [
      ctx => ctx.game.loopFor(() => ctx.game.select(8)),
      ctx => {
        ctx.ui.message('body')
        return api.flow.skipDefault()
      },
    ],
    4,
  )
  const f = fixture([d])
  f.setSelected([])
  f.engine.registerAttachment('a#19', { scriptId: d.id, flags: 0, counters: [0, 0, 0, 0] })
  const tx = f.invoke(d.id, { attachmentId: 'a#19', attachmentPoint: 19 })
  assert.equal(tx.runDefault, false)
  tx.commit()
  tx.flushEffects()
  assert.equal(f.engine.binding('a#19')?.scriptId, d.id)
  assert.deepEqual(f.text(), [])
})

test('loop trampoline shares the real instruction budget and rolls back draft writes/messages, then permits retry', () => {
  const bad = script(
    'loop:budget',
    [
      [0, 18],
      [0, 23],
      [0, 3],
      [0, 19],
    ],
    [
      ctx => ctx.game.loopFor(() => ctx.game.select(8)),
      ctx => {
        ctx.shared.variable(42).value++
        ctx.game.toggleOff(ctx.game.select(10).objects[0]!)
        ctx.ui.message('unpublished')
        return api.flow.next()
      },
      () => api.flow.jumpByLine(1),
      ctx => ctx.game.loopEnd(),
    ],
  )
  const good = script(
    'loop:retry',
    [
      [0, 18],
      [0, 23],
      [0, 19],
      [0, 1],
    ],
    [
      ctx => ctx.game.loopFor(() => ctx.game.select(8)),
      ctx => {
        ctx.shared.variable(42).value++
        ctx.game.toggleOff(ctx.game.select(10).objects[0]!)
        ctx.ui.message('committed')
        return api.flow.next()
      },
      ctx => ctx.game.loopEnd(),
      () => api.flow.skipDefault(),
    ],
  )
  const f = fixture([bad, good], 16)
  f.setSelected(['a'])
  const before = f.engine.snapshot()
  assert.throws(() => f.invoke(bad.id), /instruction budget/i)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.off.get('a'), false)
  assert.deepEqual(f.text(), [])
  f.run(good.id)
  assert.equal(f.off.get('a'), true)
  assert.deepEqual(f.text(), ['committed'])
})

test('loop metadata requires own DATA exact rows, declared actions and synchronous lazy operands; old void API stays unsupported', () => {
  const boundary = script('loop:catalog-boundary', [[52, 141, 141]], [() => api.flow.skipDefault()])
  fixture([boundary]).run(boundary.id)
  for (const [condition, action, otherwise] of [
    [53, 0, 0],
    [0, 142, 0],
    [0, 0, 142],
  ] as const) {
    const invalid = script('loop:outside-catalog', [[condition, action, otherwise]], [() => api.flow.skipDefault()])
    assert.throws(() => fixture([invalid]).invoke(invalid.id), /loop flow metadata/)
  }
  let getters = 0
  const malformed: any = {
    id: 'loop:malformed',
    name: 'Malformed',
    realm: 'server',
    entryPoints: {
      0() {
        throw new Error('must not execute')
      },
    },
  }
  Object.defineProperty(malformed, 'loopFlow', {
    get() {
      getters++
      return { version: 1, rows: [] }
    },
  })
  assert.throws(() => fixture([malformed]).invoke(malformed.id), /loop flow metadata/)
  assert.equal(getters, 0)
  const caught = script(
    'loop:caught',
    [[0, 0]],
    [
      ctx => {
        ctx.shared.variable(42).value = 9
        try {
          ctx.game.loopFor(() => null)
        } catch {}
        return api.flow.skipDefault()
      },
    ],
  )
  const asyncOperand = script(
    'loop:async',
    [
      [0, 18],
      [0, 19],
    ],
    [ctx => ctx.game.loopFor((() => Promise.resolve(null)) as any), ctx => ctx.game.loopEnd()],
  )
  const legacy = api.defineScript({
    id: 'loop:legacy',
    name: 'Legacy unsupported',
    realm: 'server',
    entryPoints: {
      0(ctx: ServerScriptContext) {
        ctx.game.actions.loopFor(ctx.game.select(8))
      },
    },
  })
  const f = fixture([caught, asyncOperand, legacy])
  const before = f.engine.snapshot()
  assert.throws(() => f.invoke(caught.id), /does not declare/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.throws(() => f.invoke(asyncOperand.id), /synchronously/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.throws(() => f.invoke(legacy.id), /loopFor is not implemented/)
})

test('all six native scalar selectors iterate nil once while a real quantified empty producer skips its body', () => {
  for (const selector of [0, 1, 10, 11, 12, 21]) {
    const d = script(
      'loop:scalar-null-' + selector,
      [
        [0, 18],
        [0, 23],
        [0, 19],
        [0, 18],
        [0, 23],
        [0, 19],
        [0, 1],
      ],
      [
        ctx => ctx.game.loopFor(() => ctx.game.select(selector)),
        ctx => {
          ctx.ui.message('scalar:' + focus(ctx))
          assert.equal(ctx.game.conditions.objIsDead(ctx.game.select(10)), true)
          return api.flow.next()
        },
        ctx => ctx.game.loopEnd(),
        ctx => ctx.game.loopFor(() => ctx.game.select(8)),
        () => {
          throw new Error('empty quantified producer must not iterate')
        },
        ctx => ctx.game.loopEnd(),
        () => api.flow.skipDefault(),
      ],
    )
    const f = fixture([d])
    f.setSelected([])
    f.run(d.id, { triggererId: null, attacheeId: null, extraId: null, playerId: null })
    assert.deepEqual(f.text(), ['scalar:nil'], 'selector ' + selector)
    assert.deepEqual(f.selections, [8], 'scalar resolution never calls the host producer')
  }
})
