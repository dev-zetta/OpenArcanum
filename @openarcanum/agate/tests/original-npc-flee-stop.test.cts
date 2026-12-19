// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric effects only; real Native registration/pose authority is
// checked separately by original-data replay and the defining World.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './server/combat/OriginalNpcFleeStop';export {default as Engine} from './shared/scripting/ScriptEngine'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} as any }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
function fixture() {
  const o = { source: 'npc' as string | null, type: 16, mode: 3, flags: 0x44000, clearResult: 1 },
    calls: unknown[][] = [],
    host = {
      guard<T>(body: () => T) {
        return body()
      },
      sourceId() {
        calls.push(['source'])
        return o.source
      },
      assertionFailed(line: number, text: string) {
        calls.push(['assert', line, text])
      },
      intField(actor: string, field: number) {
        calls.push(['field', actor, field])
        return field === 0x14f ? o.type : o.flags
      },
      reactionMode(actor: string) {
        calls.push(['mode', actor])
        return o.mode
      },
      resetReactionMode(actor: string) {
        calls.push(['reset', actor])
        o.mode = 0
        o.flags &= ~0x4010
      },
      clearGoalType(actor: string, type: number, replacement: number) {
        calls.push(['clear', actor, type, replacement])
        return o.clearResult
      },
      setCritterFlags(actor: string, value: number) {
        calls.push(['flags', actor, value])
        o.flags = value
      },
    }
  return { o, calls, host, run: () => api.originalAttackStopFlee(host) }
}
test('4293D0 missing actor asserts its own original line before any resource mode or flag read', () => {
  const f = fixture()
  f.o.source = null
  assert.equal(f.run(), 0)
  assert.deepEqual(f.calls, [['source'], ['assert', 0x1a07, 'critObj != OBJ_HANDLE_NULL']])
})
test('4AF170 mode3 clears actual goal25 with replacement minus1 then4AF1D0 rereads DA and sets only refresh', () => {
  const f = fixture()
  assert.equal(f.run(), 1)
  assert.equal(f.o.flags, 0x8044000)
  assert.deepEqual(f.calls, [
    ['source'],
    ['field', 'npc', 0x14f],
    ['mode', 'npc'],
    ['clear', 'npc', 25, -1],
    ['field', 'npc', 0xda],
    ['flags', 'npc', 0x8044000],
  ])
})
test('4AF170 resets reaction mode2 before the interruption and never restores its earlier flags', () => {
  const f = fixture()
  f.o.mode = 2
  f.o.flags = 0x40010
  assert.equal(f.run(), 1)
  assert.equal(f.o.flags, 0x8040000)
  assert.deepEqual(f.calls.slice(2, 5), [
    ['mode', 'npc'],
    ['reset', 'npc'],
    ['clear', 'npc', 25, -1],
  ])
})
test('4AF1D0 still flags AI after a normal interruption refusal and preserves changes made by the provider', () => {
  const f = fixture()
  f.o.clearResult = 0
  assert.equal(f.run(), 1)
  assert.equal(f.o.flags, 0x8044000)
  const g = fixture()
  g.host.clearGoalType = () => {
    g.o.flags = 0x20000000
    return 0
  }
  assert.equal(g.run(), 1)
  assert.equal(g.o.flags, 0x28000000)
})
test('4AF170 nonNPC skips mode and goal cleanup but4AF1D0 still reads and updates DA', () => {
  const f = fixture()
  f.o.type = 15
  assert.equal(f.run(), 1)
  assert.deepEqual(f.calls, [['source'], ['field', 'npc', 0x14f], ['field', 'npc', 0xda], ['flags', 'npc', 0x8044000]])
})
test('4AF1D0 direct refresh has no source-id or assertion reads and keeps failures ahead of the final flag write', () => {
  const f = fixture()
  api.refreshOriginalNpcFleeAi(f.host, 'npc')
  assert.equal(f.o.flags, 0x8044000)
  assert.equal(f.calls[0]![0], 'field')
  const g = fixture()
  g.host.clearGoalType = () => {
    throw Error('real selected cleanup unavailable')
  }
  assert.throws(g.run, /real selected cleanup unavailable/)
  assert.equal(g.o.flags, 0x44000)
  const a = fixture()
  ;(a.host as any).clearGoalType = () => Promise.reject(Error('late cleanup'))
  assert.throws(a.run, /synchronous/)
  assert.equal(a.o.flags, 0x44000)
})
test('flee stop poisons caught guard replay and rejects a retained or forged guard completion', () => {
  const f = fixture()
  f.host.guard = (body: any) => {
    const result = body()
    try {
      body()
    } catch {}
    return result
  }
  assert.throws(f.run, /replay/)
  const g = fixture()
  ;(g.host as any).guard = () => 1
  assert.throws(g.run, /completed synchronous guard/)
  assert.deepEqual(g.calls, [])
  let saved: (() => unknown) | undefined
  const h = fixture()
  h.host.guard = ((body: () => unknown) => {
    saved = body
  }) as any
  assert.throws(h.run, /completed synchronous guard/)
  assert.throws(() => saved!(), /expired/)
  assert.deepEqual(h.calls, [])
})
test('real ScriptEngine undoes the marked goal flags AI refresh and RNG on a later participant fault', () => {
  const f = fixture(),
    state = { slot: 0x441, flags: f.o.flags },
    engine = new api.Engine({
      host: { getObject: () => null, isOff: () => false, prepareObjectWrites: () => ({ apply() {}, rollback() {} }) },
      resolver: { contentIdentity: 'owned-flee-stop', resolve: () => undefined },
    }),
    before = engine.snapshot().rng
  const transaction = engine.prepareHostDraft((draft: any) => {
    draft.random(1, 100)
    f.host.guard = (body: any) => draft.guard(body)
    f.host.clearGoalType = () => {
      const old = state.slot
      draft.enlist({
        apply() {
          state.slot |= 2
        },
        rollback() {
          state.slot = old
        },
      })
      return 1
    }
    f.host.setCritterFlags = (_id: string, value: number) => {
      const old = state.flags
      draft.enlist({
        apply() {
          state.flags = value
        },
        rollback() {
          state.flags = old
        },
      })
    }
    assert.equal(f.run(), 1)
    draft.enlist({
      apply() {
        throw Error('later flee participant')
      },
      rollback() {},
    })
  })
  assert.throws(() => transaction.commit(), /later flee participant/)
  transaction.rollback()
  assert.deepEqual(state, { slot: 0x441, flags: 0x44000 })
  assert.deepEqual(engine.snapshot().rng, before)
  engine.dispose()
})
