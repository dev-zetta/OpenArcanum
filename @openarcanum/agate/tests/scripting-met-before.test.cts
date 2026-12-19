// SPDX-License-Identifier: GPL-3.0-or-later
// Actual ScriptEngine/Draft with an explicitly owned condition callback. These
// tests verify delegation and lifetime, not genuine Source meeting-memory data;
// the Social owner's separate tests cover physical aliases and reaction slots.
import type {
  ScriptHost,
  ScriptObject,
  ScriptDefinition,
  ScriptOperand,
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
        sourcefile: 'owned-native-meeting-tests.ts',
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
type MeetingRead = (left: string | null, right: string | null, draft: ScriptTransactionDraft) => unknown
function fixture() {
  const objects = new Map<string, ScriptObject>([
      ['npc-a', { id: 'npc-a', type: 'Npc' }],
      ['npc-b', { id: 'npc-b', type: 'Npc' }],
      ['pc-a', { id: 'pc-a', type: 'Pc' }],
      ['pc-b', { id: 'pc-b', type: 'Pc' }],
      ['thing', { id: 'thing', type: 'Generic' }],
    ]),
    selections = new Map<number, readonly string[]>(),
    calls: (readonly [string | null, string | null])[] = [],
    trace: string[] = []
  let handler: (ctx: ServerScriptContext) => void = () => {},
    answer = false,
    expectedDraft: ScriptTransactionDraft | undefined,
    engine: any
  const host: ScriptHost = {
    getObject(id) {
      return objects.get(id) ?? null
    },
    isOff() {
      return false
    },
    prepareObjectWrites() {
      return { apply() {}, rollback() {} }
    },
    select(selector) {
      trace.push('select:' + selector)
      return (selections.get(selector) ?? []).map(id => objects.get(id)!)
    },
    emitPresentation() {},
  }
  const setRead = (body: MeetingRead) =>
    Object.defineProperty(host, 'metBefore', { configurable: true, writable: true, value: body })
  const normal = function (this: ScriptHost, left: string | null, right: string | null, draft: ScriptTransactionDraft) {
    assert.equal(this === host, true)
    engine.assertDraft(draft)
    if (expectedDraft) assert.equal(draft === expectedDraft, true)
    calls.push([left, right])
    return answer
  }
  setRead(normal)
  const definition: ScriptDefinition = {
    id: 'owned:meeting',
    name: 'Native meeting delegation',
    realm: 'server',
    entryPoints: {
      0(ctx) {
        ctx.at(10, 'objMetPcBefore', 10)
        handler(ctx)
      },
    },
  }
  engine = new Engine({
    host,
    seed: 7,
    randomProfile: 'original-lcg15-v1',
    resolver: {
      contentIdentity: 'owned-native-meeting',
      resolve: (id: string) => (id === definition.id ? definition : undefined),
    },
  })
  const prime = engine.prepare({ scriptId: definition.id, attacheeId: 'npc-a', triggererId: 'pc-a' })
  prime.commit()
  prime.flushEffects()
  assert.equal(prime.publicationErrors.length, 0)
  const invoke = (body: typeof handler) => {
    handler = body
    return engine.prepareDraft((draft: ScriptTransactionDraft) => {
      expectedDraft = draft
      draft.invoke({ scriptId: definition.id, attacheeId: 'npc-a', triggererId: 'pc-a' })
    })
  }
  return {
    engine,
    host,
    objects,
    selections,
    calls,
    trace,
    setRead,
    invoke,
    setHandler(body: typeof handler) {
      handler = body
    },
    expectDraft(draft: ScriptTransactionDraft) {
      expectedDraft = draft
    },
    answer(value: boolean) {
      answer = value
    },
    normal,
  }
}
const code = (error: unknown) => (error as { code?: unknown }).code
function publish(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}

test('meeting condition10 delegates scalar equality NULL and type decisions to the genuine draft capability', () => {
  const f = fixture()
  try {
    const before = f.engine.snapshot()
    // These are supplied callback decisions, not a replacement Social model.
    // In particular the kernel must not reject a generic identity or NULL pair
    // before the actual owner can apply native physical-equality precedence.
    for (const [left, right, answer] of [
      ['npc-a', 'pc-a', true],
      ['thing', 'thing', true],
      ['pc-a', 'pc-a', true],
      [null, null, true],
      ['pc-a', 'npc-a', false],
      ['thing', 'pc-a', false],
      ['npc-a', 'thing', false],
    ] as const) {
      f.answer(answer)
      publish(
        f.invoke(ctx =>
          assert.equal(
            ctx.game.conditions.objMetPcBefore(
              left === null ? null : { id: left, type: 'forged-caller-type' },
              right === null ? null : { id: right, type: 'forged-caller-type' },
            ),
            answer,
          ),
        ),
      )
    }
    assert.deepEqual(f.calls, [
      ['npc-a', 'pc-a'],
      ['thing', 'thing'],
      ['pc-a', 'pc-a'],
      [null, null],
      ['pc-a', 'npc-a'],
      ['thing', 'pc-a'],
      ['npc-a', 'thing'],
    ])
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})

test('meeting condition10 uses FIRST left then FIRST right and retains left identity across the right getter', () => {
  const f = fixture()
  try {
    f.answer(true)
    f.selections.set(3, ['npc-b', 'npc-a'])
    f.selections.set(2, ['pc-a', 'pc-b'])
    publish(
      f.invoke(ctx => assert.equal(ctx.game.conditions.objMetPcBefore(ctx.game.select(3), ctx.game.select(2)), true)),
    )
    assert.deepEqual(f.calls, [['npc-b', 'pc-a']])
    assert.deepEqual(f.trace, ['select:3', 'select:2'])
    f.calls.length = 0
    const left = { id: 'npc-a' },
      right: ScriptOperand = {
        kind: 'selection',
        selector: 3,
        any: true,
        get objects() {
          left.id = 'npc-b'
          return [{ id: 'pc-b' }, { id: 'pc-a' }]
        },
      }
    publish(f.invoke(ctx => assert.equal(ctx.game.conditions.objMetPcBefore(left, right), true)))
    assert.equal(left.id, 'npc-b')
    assert.deepEqual(f.calls, [['npc-a', 'pc-b']])
    const saved = f.engine.snapshot(),
      beforeCalls = f.calls.length
    f.selections.set(3, [])
    assert.throws(
      () =>
        f.invoke(ctx => {
          try {
            ctx.game.conditions.objMetPcBefore(ctx.game.select(3), ctx.triggerer)
          } catch {}
        }),
      error => code(error) === 'UNSUPPORTED_SELECTOR',
    )
    f.selections.set(
      3,
      Array.from({ length: 101 }, () => 'npc-a'),
    )
    assert.throws(
      () =>
        f.invoke(ctx => {
          try {
            ctx.game.conditions.objMetPcBefore(ctx.game.select(3), ctx.triggerer)
          } catch {}
        }),
      error => code(error) === 'UNSUPPORTED_SELECTOR',
    )
    assert.equal(f.calls.length, beforeCalls)
    assert.deepEqual(f.engine.snapshot(), saved)
  } finally {
    f.engine.dispose()
  }
})

test('meeting condition10 requires an installed strict synchronous boolean capability and poisons caught failures', () => {
  const f = fixture()
  try {
    const saved = f.engine.snapshot()
    Reflect.deleteProperty(f.host, 'metBefore')
    assert.throws(
      () =>
        f.invoke(ctx => {
          ctx.shared.variable(1).value = 1
          try {
            ctx.game.conditions.objMetPcBefore(null, null)
          } catch {}
        }),
      error => code(error) === 'UNSUPPORTED_OPERATION' && /Original meeting memory is unavailable/.test(String(error)),
    )
    assert.deepEqual(f.engine.snapshot(), saved)
    for (const result of [undefined, null, 0, 1, 'true', {}, () => true]) {
      f.setRead((_left, _right, draft) => {
        draft.setSharedFlag('owned', 2, 1)
        return result
      })
      assert.throws(
        () =>
          f.invoke(ctx => {
            ctx.shared.variable(1).value = 1
            ctx.game.random(1, 100)
            try {
              ctx.game.conditions.objMetPcBefore(ctx.attachee, ctx.triggerer)
            } catch {}
          }),
        error => code(error) === 'INVALID_STATE',
      )
      assert.deepEqual(f.engine.snapshot(), saved)
    }
    for (const result of [
      Promise.resolve(true),
      {
        then(resolve: (value: boolean) => void) {
          resolve(true)
        },
      },
    ]) {
      f.setRead(() => result)
      assert.throws(
        () =>
          f.invoke(ctx => {
            try {
              ctx.game.conditions.objMetPcBefore(ctx.attachee, ctx.triggerer)
            } catch {}
          }),
        error => code(error) === 'INVALID_EFFECT',
      )
      assert.deepEqual(f.engine.snapshot(), saved)
    }
    f.setRead(f.normal)
    f.answer(false)
    publish(f.invoke(ctx => assert.equal(ctx.game.conditions.objMetPcBefore(ctx.attachee, ctx.triggerer), false)))
  } finally {
    f.engine.dispose()
  }
})

test('meeting condition10 keeps real draft rollback source diagnostics and expired callback refusal', () => {
  const f = fixture()
  let retained: ((...args: ScriptOperand[]) => boolean) | undefined
  try {
    const saved = f.engine.snapshot()
    f.setRead((_left, _right, draft) => {
      draft.setSharedFlag('owned', 2, 1)
      throw undefined
    })
    let caught = false,
      fault: unknown
    try {
      f.invoke(ctx => {
        ctx.shared.variable(1).value = 1
        try {
          ctx.game.conditions.objMetPcBefore(ctx.attachee, ctx.triggerer)
        } catch {}
      })
    } catch (error) {
      caught = true
      fault = error
    }
    assert.equal(caught, true)
    assert.equal((fault as { source?: { opcode?: unknown } }).source?.opcode, 10)
    assert.equal((fault as { source?: { operation?: unknown } }).source?.operation, 'objMetPcBefore')
    assert.deepEqual(f.engine.snapshot(), saved)
    f.setRead(f.normal)
    f.answer(true)
    f.setHandler(ctx => {
      retained = ctx.game.conditions.objMetPcBefore
      assert.equal(retained(ctx.attachee, ctx.triggerer), true)
      ctx.shared.variable(3).value = ctx.game.random(1, 100)
    })
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      f.expectDraft(draft)
      draft.invoke({ scriptId: 'owned:meeting', attacheeId: 'npc-a', triggererId: 'pc-a' })
      draft.enlist({
        apply() {
          throw new Error('owned late meeting fault')
        },
        rollback() {},
      })
    })
    assert.throws(() => tx.commit(), /owned late meeting fault/)
    assert.deepEqual(f.engine.snapshot(), saved)
    assert.throws(
      () => retained!({ id: 'npc-a' }, { id: 'pc-a' }),
      error => code(error) === 'EXPIRED_DRAFT' && /Script draft is no longer active/.test(String(error)),
    )
    publish(f.invoke(ctx => assert.equal(ctx.game.conditions.objMetPcBefore(ctx.attachee, ctx.triggerer), true)))
  } finally {
    f.engine.dispose()
  }
})
