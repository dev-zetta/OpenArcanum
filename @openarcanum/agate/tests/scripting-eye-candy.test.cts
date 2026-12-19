// SPDX-License-Identifier: GPL-3.0-or-later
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
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: "export {default as Engine} from './shared/scripting/ScriptEngine';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'script-eye-candy.ts',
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
  const calls: { id: string | null; definitionId: number; draft: ScriptTransactionDraft }[] = [],
    published: number[] = []
  let engine: InstanceType<typeof Engine>, override: (() => unknown) | undefined
  const script: ScriptDefinition = { id: 'fx:main', name: 'FX test', realm: 'server', entryPoints: { 0: handler } }
  const host: ScriptHost = {
    getObject: id => (['pc', 'npc'].includes(id) ? { id, type: 'Pc' } : null),
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    emitPresentation() {},
    eyeCandy: {
      play(id, definitionId, draft) {
        engine.assertDraft(draft)
        calls.push({ id, definitionId, draft })
        draft.enlist({
          apply() {},
          rollback() {},
          publish() {
            published.push(definitionId)
          },
        })
        return override?.() as void
      },
    },
  }
  engine = new Engine({
    host,
    resolver: { contentIdentity: 'owned-fx-sdk', resolve: id => (id === script.id ? script : undefined) },
  })
  return {
    engine,
    host,
    calls,
    published,
    setResult(result: () => unknown) {
      override = result
    },
    prepare: () => engine.prepare({ scriptId: script.id, triggererId: 'pc', extraId: 'npc', playerId: 'pc' }),
  }
}

test('original120 evaluates definition before ordered targets and publishes only after a successful transaction', () => {
  let evaluations = 0
  const f = fixture(ctx => {
    ctx.game.actions.playScriptEyeCandy(
      {
        kind: 'number-reference',
        get value() {
          evaluations++
          return 35
        },
      },
      { kind: 'selection', selector: 3, any: true, objects: [ctx.extra!, ctx.triggerer!, ctx.extra!] },
    )
    ctx.game.playEyeCandy(ctx.triggerer, 47)
  })
  const tx = f.prepare()
  assert.equal(evaluations, 1)
  assert.deepEqual(f.published, [])
  assert.deepEqual(
    f.calls.map(call => [call.id, call.definitionId]),
    [
      ['npc', 35],
      ['pc', 35],
      ['npc', 35],
      ['pc', 47],
    ],
  )
  assert.equal(
    f.calls.every(call => call.draft === f.calls[0]!.draft),
    true,
  )
  tx.commit()
  assert.deepEqual(f.published, [])
  tx.flushEffects()
  tx.flushEffects()
  assert.deepEqual(f.published, [35, 35, 35, 47])
})

test('caught unsupported or invalid FX poisons earlier writes and preserves exact native source marker', async () => {
  for (const value of [() => false, () => Promise.resolve(), () => Promise.reject(Error('late FX fault'))]) {
    const f = fixture(ctx => {
      ctx.shared.variable(0).value = 99
      ctx.at(17)
      try {
        ctx.game.playEyeCandy(ctx.triggerer, 35)
      } catch {}
    })
    f.setResult(value)
    const before = f.engine.snapshot()
    assert.throws(
      () => f.prepare(),
      (error: unknown) => {
        const failure = error as { source?: { operation?: string; opcode?: number; line?: number } }
        return (
          failure.source?.operation === 'playScriptEyeCandy' &&
          failure.source.opcode === 120 &&
          failure.source.line === 17
        )
      },
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.published, [])
    await Promise.resolve()
    await Promise.resolve()
  }
})

test('late apply failure suppresses all presentation and retains source state for a fresh retry', () => {
  const f = fixture(ctx => {
    ctx.game.actions.playScriptEyeCandy(35, ctx.triggerer)
    ctx.shared.variable(0).value = ctx.game.random(1, 100)
  })
  const before = f.engine.snapshot(),
    tx = f.engine.prepareDraft(draft => {
      draft.invoke({ scriptId: 'fx:main', triggererId: 'pc', extraId: 'npc', playerId: 'pc' })
      draft.enlist({
        apply() {
          throw Error('late participant fault')
        },
        rollback() {},
      })
    })
  assert.throws(() => tx.commit(), /late participant fault/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.published, [])
  const retry = f.prepare()
  retry.commit()
  retry.flushEffects()
  assert.deepEqual(f.published, [35])
})

test('missing capabilities never silently drop source FX and retained methods expire before another callback', () => {
  let retained: ServerScriptContext | undefined
  const f = fixture(ctx => {
    retained = ctx
    ctx.game.playEyeCandy(ctx.triggerer, 35)
  })
  const tx = f.prepare(),
    calls = f.calls.length
  assert.throws(
    () => retained!.game.playEyeCandy(null, 35),
    (error: unknown) => (error as { code?: string }).code === 'EXPIRED_DRAFT',
  )
  assert.equal(f.calls.length, calls)
  tx.rollback()
  assert.deepEqual(f.published, [])
  delete f.host.eyeCandy
  assert.throws(
    () => f.prepare(),
    (error: unknown) => (error as { code?: string }).code === 'UNSUPPORTED_OPERATION',
  )
})
