// SPDX-License-Identifier: GPL-3.0-or-later
// SDK delegation tests only. These do not grant a Source animation owner.
import type {
  ScriptHost,
  ScriptDefinition,
  ScriptTransactionDraft,
  ServerScriptContext,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export {default as Engine} from './shared/scripting/ScriptEngine'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'script-queued-movement.ts',
        loader: 'ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  Engine = compiled.exports.Engine
})
function fixture(handler: (ctx: ServerScriptContext) => void) {
  const calls: { id: string | null; first: number; second: number; draft: ScriptTransactionDraft }[] = [],
    published: number[] = []
  let engine: InstanceType<typeof Engine>, override: (() => unknown) | undefined
  const definition: ScriptDefinition = {
      id: 'owned:run-to',
      name: 'Queued movement SDK',
      realm: 'server',
      entryPoints: { 0: handler },
    },
    host: ScriptHost = {
      getObject: id => (['pc', 'npc'].includes(id) ? { id, type: id === 'pc' ? 'Pc' : 'Npc' } : null),
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      queuedMovement: {
        runTo(id, first, second, draft) {
          engine.assertDraft(draft)
          calls.push({ id, first, second, draft })
          draft.enlist({
            apply() {},
            rollback() {},
            publish() {
              published.push(calls.length)
            },
          })
          return override?.() as void
        },
      },
    }
  engine = new Engine({
    host,
    resolver: {
      contentIdentity: 'owned-queued-movement-sdk-v1',
      resolve: id => (id === definition.id ? definition : undefined),
    },
  })
  return {
    engine,
    host,
    calls,
    published,
    setResult(value: () => unknown) {
      override = value
    },
    prepare: () => engine.prepare({ scriptId: definition.id, triggererId: 'pc', extraId: 'npc', playerId: 'pc' }),
  }
}
test('SCR74 resolves a scalar first then signed operands and delegates NULL without inventing a target', () => {
  const order: string[] = [],
    f = fixture(ctx => {
      ctx.game.actions.actionRunTo(
        {
          kind: 'object-reference',
          get value() {
            order.push('actor')
            return ctx.extra
          },
        },
        {
          kind: 'number-reference',
          get value() {
            order.push('first')
            return -1
          },
        },
        {
          kind: 'number-reference',
          get value() {
            order.push('second')
            return 7
          },
        },
      )
      ctx.game.actions.actionRunTo(null, 5, 6)
    }),
    tx = f.prepare()
  assert.deepEqual(order, ['actor', 'first', 'second'])
  assert.deepEqual(
    f.calls.map(({ id, first, second }) => ({ id, first, second })),
    [
      { id: 'npc', first: -1, second: 7 },
      { id: null, first: 5, second: 6 },
    ],
  )
  assert.equal(f.calls[0]!.draft === f.calls[1]!.draft, true)
  assert.deepEqual(f.published, [])
  tx.commit()
  assert.deepEqual(f.published, [])
  tx.flushEffects()
  assert.equal(f.published.length, 2)
})
test('SCR74 samples a scalar selection and its element once before the numeric operands', () => {
  const order: string[] = [],
    f = fixture(ctx => {
      const objects = [ctx.extra!]
      Object.defineProperty(objects, 0, {
        get() {
          order.push('element')
          return ctx.extra!
        },
      })
      ctx.game.actions.actionRunTo(
        {
          kind: 'selection',
          selector: 12,
          any: false,
          get objects() {
            order.push('selection')
            return objects
          },
        },
        {
          kind: 'number-reference',
          get value() {
            order.push('first')
            return 5
          },
        },
        {
          kind: 'number-reference',
          get value() {
            order.push('second')
            return 6
          },
        },
      )
    }),
    tx = f.prepare()
  assert.deepEqual(order, ['selection', 'element', 'first', 'second'])
  assert.deepEqual(
    f.calls.map(({ id, first, second }) => ({ id, first, second })),
    [{ id: 'npc', first: 5, second: 6 }],
  )
  tx.rollback()
  assert.deepEqual(f.published, [])
  let numericReads = 0
  const quantified = fixture(ctx =>
    ctx.game.actions.actionRunTo(
      { kind: 'selection', selector: 8, any: false, objects: [ctx.extra!, ctx.triggerer!] },
      {
        kind: 'number-reference',
        get value() {
          numericReads++
          return 5
        },
      },
      6,
    ),
  )
  assert.throws(
    () => quantified.prepare(),
    (error: unknown) => (error as { code: string }).code === 'INVALID_OPERAND',
  )
  assert.equal(numericReads, 0)
  assert.equal(quantified.calls.length, 0)
})
test('SCR74 preserves signed operands for the primary LOCATION packing and readable coordinate swap', () => {
  // This is a native packing fixture over actual SDK delegation. Source owner
  // admission and the real Source adapter remain separate tests.
  const operands = [
      [90081, 84168],
      [-1, 7],
      [-2147483648, 7],
      [1, -2147483648],
      [2147483647, 2147483647],
      [0, -1],
    ] as const,
    f = fixture(ctx => {
      for (const [first, second] of operands) ctx.game.actions.actionRunTo(ctx.extra, first, second)
      ctx.game.runTo(ctx.extra, [-2147483648, 1])
      ctx.game.runTo(ctx.extra, [7, -1])
    }),
    tx = f.prepare()
  assert.deepEqual(
    f.calls.map(({ first, second }) => [first, second]),
    [...operands, [1, -2147483648], [-1, 7]],
  )
  //00448FBD CDQ,00448FC0 OR ESI,EDX,00448FC2 OR ECX,EAX.
  assert.deepEqual(
    f.calls.map(({ first, second }) => ({ low: first >>> 0, high: (second | (first >> 31)) >>> 0 })),
    [
      { low: 90081, high: 84168 },
      { low: 0xffffffff, high: 0xffffffff },
      { low: 0x80000000, high: 0xffffffff },
      { low: 1, high: 0x80000000 },
      { low: 0x7fffffff, high: 0x7fffffff },
      { low: 0, high: 0xffffffff },
      { low: 1, high: 0x80000000 },
      { low: 0xffffffff, high: 0xffffffff },
    ],
  )
  assert.equal(
    f.calls.every(row => row.id === 'npc'),
    true,
  )
  tx.rollback()
  assert.deepEqual(f.published, [])
})
test('readable RunTo maps runtime tile coordinates and never executes after its invocation expires', () => {
  let retained: ServerScriptContext | undefined
  const f = fixture(ctx => {
      retained = ctx
      ctx.game.runTo(ctx.extra, [84200, 90100])
    }),
    tx = f.prepare()
  assert.deepEqual(
    f.calls.map(({ id, first, second }) => ({ id, first, second })),
    [{ id: 'npc', first: 90100, second: 84200 }],
  )
  assert.throws(
    () => retained!.game.runTo(null, [1, 2]),
    (error: unknown) => (error as { code: string }).code === 'EXPIRED_DRAFT',
  )
  assert.equal(f.calls.length, 1)
  tx.rollback()
  assert.deepEqual(f.published, [])
})
test('missing, asynchronous and nonvoid movement faults roll back earlier script writes even when caught', async () => {
  for (const result of [
    undefined,
    () => false,
    () => true,
    () => Promise.resolve(),
    () => Promise.reject(Error('late movement fault')),
  ]) {
    const f = fixture(ctx => {
      ctx.shared.variable(0).value = 123
      ctx.at(21)
      try {
        ctx.game.runTo(ctx.extra, [5, 6])
      } catch {}
    })
    if (result) f.setResult(result)
    else delete f.host.queuedMovement
    const before = f.engine.snapshot()
    assert.throws(
      () => f.prepare(),
      (error: unknown) => {
        const source = (error as { source?: { operation: string; opcode: number; line: number } }).source
        return source?.operation === 'actionRunTo' && source.opcode === 74 && source.line === 21
      },
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.published, [])
    await Promise.resolve()
    await Promise.resolve()
  }
})
test('late host apply failure restores shared state and random state before a fresh request', () => {
  const f = fixture(ctx => {
      ctx.game.runTo(ctx.extra, [5, 6])
      ctx.shared.variable(0).value = ctx.game.random(1, 100)
    }),
    before = f.engine.snapshot(),
    tx = f.engine.prepareDraft(draft => {
      draft.invoke({ scriptId: 'owned:run-to', extraId: 'npc' })
      draft.enlist({
        apply() {
          throw Error('late run request fault')
        },
        rollback() {},
      })
    })
  assert.throws(() => tx.commit(), /late run request fault/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.published, [])
  const retry = f.prepare()
  retry.commit()
  retry.flushEffects()
  assert.equal(f.published.length, 1)
})
