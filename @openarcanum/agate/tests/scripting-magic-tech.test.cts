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
      sourcefile: 'script-magic-tech.ts',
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
function fixture(handler: (ctx: ServerScriptContext) => void, capability = true) {
  const calls: { kind: string; ids: (string | null)[]; statId?: number; draft: ScriptTransactionDraft }[] = []
  const definitions = new Map<string, ScriptDefinition>([
    ['magic:main', { id: 'magic:main', name: 'Magic test', realm: 'server', entryPoints: { 0: handler } }],
  ])
  let stat: unknown = -5,
    effectiveness: unknown = 44,
    engine: InstanceType<typeof Engine>
  const host: ScriptHost = {
    getObject: id => (['pc', 'potion', 'npc'].includes(id) ? { id, type: id === 'potion' ? 'Food' : 'Pc' } : null),
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    emitPresentation() {},
  }
  if (capability) {
    host.stats = {
      read(targetId, statId, draft) {
        engine.assertDraft(draft)
        calls.push({ kind: 'stat', ids: [targetId], statId, draft })
        return stat as number | null
      },
    }
    host.itemPower = {
      effectiveness(itemId, targetId, draft) {
        engine.assertDraft(draft)
        calls.push({ kind: 'power', ids: [itemId, targetId], draft })
        return effectiveness as number
      },
    }
  }
  engine = new Engine({ host, resolver: { contentIdentity: 'owned-magic-sdk-v1', resolve: id => definitions.get(id) } })
  return {
    engine,
    host,
    calls,
    prepare: () =>
      engine.prepare({
        scriptId: 'magic:main',
        attacheeId: 'potion',
        triggererId: 'pc',
        extraId: 'npc',
        playerId: 'pc',
      }),
    setStat(value: unknown) {
      stat = value
    },
    setEffectiveness(value: unknown) {
      effectiveness = value
    },
  }
}
const fault =
  (operation: string, opcode: number, code: string) =>
  (error: unknown): boolean => {
    const value = error as {
      code?: string
      source?: { operation?: string; opcode?: number; scriptId?: string; line?: number }
    }
    return (
      value.code === code &&
      value.source?.scriptId === 'magic:main' &&
      value.source.line === 16 &&
      value.source.operation === operation &&
      value.source.opcode === opcode
    )
  }

test('named SDK and original33/91 share the authentic invocation draft and preserve original operand order', () => {
  const f = fixture(ctx => {
    assert.equal(ctx.game.stat(ctx.triggerer, 16), -5)
    ctx.game.actions.getStat(16, ctx.extra, ctx.localNumber(0))
    assert.equal(ctx.localNumber(0).value, -5)
    ctx.game.actions.getMagictechAdjustmentEx(20, ctx.attachee, ctx.extra, ctx.localNumber(1))
    assert.equal(ctx.localNumber(1).value, 9)
    assert.equal(ctx.game.adjustItemPower(30, ctx.attachee, ctx.extra), 13)
  })
  f.prepare().commit()
  assert.deepEqual(
    f.calls.map(({ kind, ids, statId }) => ({ kind, ids, ...(statId === undefined ? {} : { statId }) })),
    [
      { kind: 'stat', ids: ['pc'], statId: 16 },
      { kind: 'stat', ids: ['npc'], statId: 16 },
      { kind: 'power', ids: ['potion', 'npc'] },
      { kind: 'power', ids: ['potion', 'npc'] },
    ],
  )
  assert.equal(
    f.calls.every(call => call.draft === f.calls[0]!.draft),
    true,
  )
})

test('missing and unsupported source capabilities fault at the original row and roll back preceding shared writes', () => {
  for (const [operation, opcode, call] of [
    ['getStat', 33, (ctx: ServerScriptContext) => ctx.game.stat(ctx.triggerer, 16)],
    [
      'getMagictechAdjustmentEx',
      91,
      (ctx: ServerScriptContext) => ctx.game.adjustItemPower(20, ctx.attachee, ctx.extra),
    ],
  ] as const) {
    const f = fixture(ctx => {
        ctx.shared.variable(0).value = 123
        ctx.at(16)
        try {
          call(ctx)
        } catch {}
      }, false),
      before = f.engine.snapshot()
    assert.throws(() => f.prepare(), fault(operation, opcode, 'UNSUPPORTED_OPERATION'))
    assert.deepEqual(f.engine.snapshot(), before)
  }
  const unsupported = fixture(ctx => {
    ctx.at(16)
    ctx.game.stat(ctx.triggerer, 24)
  })
  unsupported.setStat(null)
  assert.throws(() => unsupported.prepare(), fault('getStat', 33, 'UNSUPPORTED_OPERATION'))
})

test('invalid and asynchronous host values poison the draft without coercion', async () => {
  for (const invalid of [
    undefined,
    '50',
    NaN,
    0.5,
    2147483648,
    Promise.resolve(50),
    Promise.reject(Error('late power failure')),
  ]) {
    const f = fixture(ctx => {
      ctx.shared.variable(1).value = 3
      ctx.at(16)
      try {
        ctx.game.adjustItemPower(20, ctx.attachee, ctx.extra)
      } catch {}
    })
    f.setEffectiveness(invalid)
    const before = f.engine.snapshot()
    assert.throws(() => f.prepare())
    assert.deepEqual(f.engine.snapshot(), before)
    await Promise.resolve()
    await Promise.resolve()
  }
})

test('scalar operations reject quantified targets and retained contexts expire before host callbacks', () => {
  let retained: ServerScriptContext | undefined
  const f = fixture(ctx => {
    retained = ctx
    ctx.game.stat(ctx.triggerer, 16)
  })
  const tx = f.prepare(),
    calls = f.calls.length
  assert.throws(
    () => retained!.game.adjustItemPower(1, retained!.attachee, retained!.extra),
    (error: unknown) => (error as { code?: string }).code === 'EXPIRED_DRAFT',
  )
  assert.equal(f.calls.length, calls)
  tx.rollback()
  const quantified = fixture(ctx => {
    ctx.at(16)
    ctx.game.actions.getStat(
      16,
      { kind: 'selection', selector: 3, any: true, objects: [ctx.triggerer!, ctx.extra!] },
      ctx.localNumber(0),
    )
  })
  assert.throws(() => quantified.prepare())
  assert.equal(quantified.calls.length, 0)
})
