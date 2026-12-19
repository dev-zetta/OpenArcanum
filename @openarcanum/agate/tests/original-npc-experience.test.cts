// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalNpcExperience';export {default as Engine} from './shared/scripting/ScriptEngine'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
const fresh = () => api.createOriginalNpcExperienceState([{ id: 'defender', experiencePool: 160 }])
test('original experience credit preserves both integer divisions and the remaining-pool cap', () => {
  assert.deepEqual(api.planOriginalNpcExperienceCredit(160, 4, 58, 160), {
    writeRequired: true,
    before: 160,
    after: 151,
    damagePercent: 6,
    credit: 9,
  })
  assert.deepEqual(api.planOriginalNpcExperienceCredit(2, 4, 58, 160), {
    writeRequired: true,
    before: 2,
    after: 0,
    damagePercent: 6,
    credit: 2,
  })
  assert.equal(api.planOriginalNpcExperienceCredit(160, 0, 58, 160).writeRequired, true)
  for (const pool of [0, -1])
    assert.deepEqual(api.planOriginalNpcExperienceCredit(pool, undefined, undefined, undefined), {
      writeRequired: false,
      before: pool,
      after: pool,
      damagePercent: 0,
      credit: 0,
    })
})
test('experience credit retains signed IMUL overflow negative credit and pool-word wrap', () => {
  assert.deepEqual(api.planOriginalNpcExperienceCredit(1, 0x7fffffff, 1, 160), {
    writeRequired: true,
    before: 1,
    after: 161,
    damagePercent: -100,
    credit: -160,
  })
  assert.deepEqual(api.planOriginalNpcExperienceCredit(0x7fffffff, -1, 1, 1), {
    writeRequired: true,
    before: 0x7fffffff,
    after: -0x80000000,
    damagePercent: -100,
    credit: -1,
  })
  assert.equal(api.planOriginalNpcExperienceCredit(0x7fffffff, -1, 1, 0x7fffffff).after, 0x7ffffffe)
  for (const args of [
    [160, 1, 0, 160],
    [160, 1, -1, 160],
    [0x80000000, 1, 58, 160],
    [160, 1, 58, NaN],
  ])
    assert.throws(() => api.planOriginalNpcExperienceCredit(...args))
})
test('experience states detach input preserve signed pools and isolate actors and worlds', () => {
  const input = {
      version: 1,
      actors: [
        { id: 'defender', experiencePool: 160 },
        { id: 'other', experiencePool: 7 },
      ],
    },
    a = api.readOriginalNpcExperienceState(input),
    b = fresh()
  input.actors[0]!.experiencePool = 9
  const changed = api.updateOriginalNpcExperiencePool(a, 'defender', 151)
  assert.equal(api.readOriginalNpcExperienceActor(a, 'defender').experiencePool, 160)
  assert.equal(api.readOriginalNpcExperienceActor(b, 'defender').experiencePool, 160)
  assert.equal(api.readOriginalNpcExperienceActor(changed, 'defender').experiencePool, 151)
  assert.equal(api.readOriginalNpcExperienceActor(changed, 'other').experiencePool, 7)
  assert.equal(Object.isFrozen(changed.actors[0]), true)
  assert.equal(Object.isFrozen(changed.actors), true)
  assert.deepEqual(api.readOriginalNpcExperienceState(JSON.parse(JSON.stringify(changed))), changed)
  assert.equal(api.updateOriginalNpcExperiencePool(a, 'defender', -0x80000000).actors[0].experiencePool, -0x80000000)
  assert.throws(() => api.updateOriginalNpcExperiencePool(a, 'foreign', 1))
})
test('experience state rejects proxies getters holes extra fields and duplicate identities without supplier calls', () => {
  let touches = 0
  const p = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('proxy')
      },
      getPrototypeOf() {
        touches++
        throw Error('proxy')
      },
      ownKeys() {
        touches++
        throw Error('proxy')
      },
    },
  )
  assert.throws(() => api.readOriginalNpcExperienceState(p))
  const getter = {
    version: 1,
    get actors() {
      touches++
      throw Error('getter')
    },
  }
  assert.throws(() => api.readOriginalNpcExperienceState(getter))
  for (const actors of [
    [
      { id: 'a', experiencePool: 1 },
      { id: 'a', experiencePool: 2 },
    ],
    new Array(1),
    [{ id: 'a', experiencePool: 1, extra: 1 }],
    [{ id: 'x'.repeat(4097), experiencePool: 1 }],
    [{ id: 'a', experiencePool: 0x80000000 }],
  ])
    assert.throws(() => api.readOriginalNpcExperienceState({ version: 1, actors }))
  assert.equal(touches, 0)
})
function engine() {
  return new api.Engine({
    seed: 37,
    resolver: {
      contentIdentity: 'owned-experience',
      resolve() {
        return undefined
      },
    },
    host: {
      getObject(id: string) {
        return { id, type: 'Npc' }
      },
      isOff() {
        return false
      },
      prepareObjectWrites() {
        return { apply() {}, rollback() {} }
      },
      prepareDialogues() {
        return { apply() {}, rollback() {} }
      },
      emitPresentation() {},
    },
  })
}
test('a real transaction commits experience DATA with RNG and rolls back a late apply failure', () => {
  const e = engine()
  let state = fresh()
  const before = state,
    snapshot = e.snapshot()
  const tx = e.prepareHostDraft((d: any) => {
    const old = state,
      next = api.updateOriginalNpcExperiencePool(state, 'defender', 151)
    d.random(1, 100)
    d.enlist({
      apply() {
        state = next
      },
      rollback() {
        state = old
      },
    })
    d.enlist({
      apply() {
        throw Error('owned late experience failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /owned late experience failure/)
  assert.equal(state === before, true)
  assert.deepEqual(e.snapshot(), snapshot)
  const retry = e.prepareHostDraft((d: any) => {
    const old = state,
      next = api.updateOriginalNpcExperiencePool(state, 'defender', 151)
    d.enlist({
      apply() {
        state = next
      },
      rollback() {
        state = old
      },
    })
  })
  retry.commit()
  retry.flushEffects()
  assert.equal(state.actors[0].experiencePool, 151)
  e.dispose()
})
test('caught experience arithmetic faults poison the same real draft and undo earlier RNG', () => {
  const e = engine(),
    before = e.snapshot()
  assert.throws(() =>
    e.prepareHostDraft((d: any) => {
      d.random(1, 100)
      try {
        d.guard(() => api.planOriginalNpcExperienceCredit(160, 4, 0, 160))
      } catch {}
    }),
  )
  assert.deepEqual(e.snapshot(), before)
  e.dispose()
})
export type {}
