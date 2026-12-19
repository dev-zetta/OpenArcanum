// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: [
          "export * from './server/combat/OriginalAttackBackstab'",
          "export * from './server/combat/OriginalSourceCombatSkill'",
          "export * from './shared/scripting/OriginalCritterConditions'",
        ].join('\n'),
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
function fixture() {
  const calls: string[] = [],
    state = { level: 0, detected: 0, weapon: null as string | null, kind: 2, training: 0 },
    host = {
      guard: (body: () => unknown) => body(),
      backstabLevel: () => {
        calls.push('level')
        return state.level
      },
      targetDetectsSource: () => {
        calls.push('detect')
        return state.detected
      },
      selectWeapon: () => {
        calls.push('weapon')
        return state.weapon
      },
      itemAid: () => {
        calls.push('aid')
        return 0x50000000
      },
      artWeapon: () => {
        calls.push('kind')
        return state.kind
      },
      backstabTraining: () => {
        calls.push('training')
        return state.training
      },
    }
  return { calls, state, host, run: () => api.qualifiesOriginalBackstab(host, 'actor', 'target') }
}
test('native45F9D0 zero Backstab is lazy and nonzero detection precedes the real weapon lookup', () => {
  const f = fixture()
  assert.equal(f.run(), 0)
  assert.deepEqual(f.calls, ['level'])
  f.calls.length = 0
  f.state.level = 1
  f.state.detected = -1
  assert.equal(f.run(), 0)
  assert.deepEqual(f.calls, ['level', 'detect'])
})
test('native45F9D0 null weapon follows detection and kind2 returns before training', () => {
  const f = fixture()
  f.state.level = 1
  assert.equal(f.run(), 0)
  assert.deepEqual(f.calls, ['level', 'detect', 'weapon'])
  f.calls.length = 0
  f.state.weapon = 'weapon'
  assert.equal(f.run(), 1)
  assert.deepEqual(f.calls, ['level', 'detect', 'weapon', 'aid', 'kind'])
})
test('native45F9D0 reads training for other weapon kinds and admits only trained3/4/7', () => {
  for (const kind of [0, 1, 3, 4, 5, 6, 7, 8])
    for (const training of [0, 1, 2, 3]) {
      const f = fixture()
      Object.assign(f.state, { level: 1, weapon: 'weapon', kind, training })
      assert.equal(f.run(), training > 1 && [3, 4, 7].includes(kind) ? 1 : 0)
      assert.equal(f.calls.at(-1), 'training')
    }
})
function terms(overrides: any = {}) {
  return {
    profile: 'original-source-npc-combat-skill-v1',
    skill: 4,
    packed: 0,
    rawDexterity: 8,
    rawIntelligence: 8,
    rawLevel: 1,
    race: 0,
    statEffects: [],
    skillEffects: [],
    ...overrides,
  }
}
test('Source Backstab4 folds actual investment and ordered skill effects before the effective DX cap', () => {
  assert.equal(api.originalSourceBackstabLevel(terms()), 0)
  assert.equal(api.originalSourceBackstabLevel(terms({ packed: 63 })), 7)
  assert.equal(api.originalSourceBackstabLevel(terms({ packed: 2, rawDexterity: 20 })), 8)
  const effects = [{ cause: 2, changes: [{ id: 4, operator: 0, value: 3 }] }]
  assert.equal(api.originalSourceBackstabLevel(terms({ rawDexterity: 20, skillEffects: effects })), 3)
  assert.throws(() => api.originalSourceCombatSkillFacts(terms(), false), /combat skill0/)
})
test('sleep45D870 uses bit1000 with repeated NPC type reads and never queries fatigue', () => {
  const calls: string[] = [],
    host = {
      guard: (body: () => unknown) => body(),
      objectType: () => {
        calls.push('type')
        return 16
      },
      critterFlags: () => {
        calls.push('flags')
        return 0x1000
      },
      get currentFatigue() {
        throw Error('sleep is not fatigue')
      },
    }
  assert.equal(api.originalCritterIsSleeping('npc', host), true)
  assert.deepEqual(calls, ['type', 'type', 'flags'])
  calls.length = 0
  assert.equal(api.originalCritterIsSleeping(null, host), false)
  assert.deepEqual(calls, [])
})

test('Backstab gate refuses accessor async results and replayed guards before promoting a skill result', () => {
  const f = fixture()
  let touched = 0
  Object.defineProperty(f.host, 'backstabLevel', {
    get() {
      touched++
      throw Error('supplier')
    },
  })
  assert.throws(f.run, /own synchronous/)
  assert.equal(touched, 0)
  const asyncResult = fixture()
  asyncResult.host.backstabLevel = (() => Promise.reject(Error('async'))) as any
  assert.throws(asyncResult.run, /native scalar/)
  const repeated = fixture()
  repeated.host.guard = (body: () => unknown) => {
    body()
    return body()
  }
  assert.throws(repeated.run, /guard replay/)
  assert.deepEqual(repeated.calls, ['level'])
})
