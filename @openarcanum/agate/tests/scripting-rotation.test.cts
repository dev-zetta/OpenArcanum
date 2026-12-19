// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
let api: any
before(async () => {
  const path = require('node:path'),
    { build } = await import('esbuild'),
    b = await build({
      stdin: {
        contents:
          "export {default as Engine} from './shared/scripting/ScriptEngine';export {flow} from './shared/scripting/ScriptApi'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} as any }
  new Function('require', 'module', 'exports', b.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
function fixture(handler: (ctx: any) => any, service = true) {
  const calls: any[] = [],
    object = { id: 'npc', type: 'Npc' },
    definition = { id: 'owned:rotation', name: 'Owned rotation boundary', realm: 'server', entryPoints: { 0: handler } }
  let live = 0,
    applies = 0,
    lateFailure = false,
    override: undefined | ((draft: any) => unknown),
    engine: any
  const host: any = {
    getObject: (id: string) => (id === 'npc' ? object : null),
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    emitPresentation() {},
  }
  if (service)
    host.objectRotation = {
      set: (id: string, direction: number, draft: any) => {
        engine.assertDraft(draft)
        calls.push({ id, direction, draft })
        if (override) return override(draft)
        const before = live
        draft.enlist({
          apply() {
            live = direction
            applies++
          },
          rollback() {
            live = before
          },
        })
        if (lateFailure)
          draft.enlist({
            apply() {
              assert.equal(live, direction)
              throw Error('late rotation failure')
            },
            rollback() {},
          })
      },
    }
  engine = new api.Engine({
    host,
    resolver: {
      contentIdentity: 'owned-rotation-sdk',
      resolve: (id: string) => (id === definition.id ? definition : undefined),
    },
    seed: 1,
  })
  return {
    engine,
    calls,
    live: () => live,
    applies: () => applies,
    failAfterApply: () => {
      lateFailure = true
    },
    setOverride: (fn: (draft: any) => unknown) => {
      override = fn
    },
    prepare: () =>
      engine.prepare({
        scriptId: definition.id,
        entryLine: 0,
        attachmentPoint: 1,
        triggererId: 'npc',
        attacheeId: null,
        extraId: null,
        playerId: null,
      }),
  }
}
test('named and converted SCR133 APIs forward signed directions and one genuine draft to the host', () => {
  const f = fixture(ctx => {
      ctx.game.setRotation(ctx.triggerer, -1)
      ctx.game.actions.setRotation(ctx.triggerer, 8)
      return api.flow.runDefault()
    }),
    tx = f.prepare()
  assert.deepEqual(
    f.calls.map(c => [c.id, c.direction]),
    [
      ['npc', -1],
      ['npc', 8],
    ],
  )
  assert.equal(f.calls[0].draft === f.calls[1].draft, true)
  assert.equal(f.live(), 0)
  tx.commit()
  tx.flushEffects()
  assert.equal(f.live(), 8)
  assert.deepEqual(tx.publicationErrors, [])
  assert.throws(() => f.engine.assertDraft(f.calls[0].draft))
})
test('SCR133 does not commit a staged host operation when a later participant fails', () => {
  const f = fixture(ctx => {
    ctx.game.setRotation(ctx.triggerer, 3)
    return api.flow.runDefault()
  })
  f.failAfterApply()
  const before = f.engine.snapshot(),
    tx = f.prepare()
  assert.throws(() => tx.commit(), /late rotation failure/)
  tx.rollback()
  assert.equal(f.applies(), 1)
  assert.equal(f.live(), 0)
  assert.deepEqual(f.engine.snapshot(), before)
})
test('unsupported, NULL and invalid SDK rotations retain original operation133 attribution', () => {
  for (const [service, target, direction] of [
    [false, true, 2],
    [true, false, 2],
    [true, true, 1.5],
  ] as const) {
    const f = fixture(ctx => {
      ctx.at(12, 'set-facing')
      ctx.game.setRotation(target ? ctx.triggerer : null, direction)
      return api.flow.runDefault()
    }, service)
    assert.throws(
      () => f.prepare(),
      (error: any) => {
        assert.equal(error.source.operation, 'setRotation')
        assert.equal(error.source.opcode, 133)
        assert.equal(error.source.line, 12)
        return true
      },
    )
  }
})
test('a rotation host must finish synchronously without a result', () => {
  for (const returned of [1, Promise.resolve()]) {
    const f = fixture(ctx => {
      ctx.game.actions.setRotation(ctx.triggerer, 2)
      return api.flow.runDefault()
    })
    f.setOverride(() => returned)
    assert.throws(() => f.prepare())
  }
})
