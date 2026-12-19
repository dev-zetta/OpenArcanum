// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../dist-types/shared/character/OriginalCritterHpHealing')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: "export * from './shared/character/OriginalCritterHpHealing'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-critter-hp-healing-tests.ts',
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
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const kinds = (plan: import('../dist-types/shared/character/OriginalCritterHpHealing').OriginalCritterHpHealingPlan) =>
  plan.intents.map(intent => intent.kind)

test('owned three-damage Heal20 witness clamps fully and preserves required health callback before reaction tail', () => {
  const plan = api.planOriginalCritterHpHealing({ damage: 3, healing: 20 })
  assert.deepEqual(
    [plan.damageBefore, plan.healing, plan.subtractedDamage, plan.damageAfter, plan.writeRequired],
    [3, 20, -17, 0, true],
  )
  assert.deepEqual(plan.intents, [
    { kind: 'write-hit-point-damage', field: 0x1d, value: 0 },
    { kind: 'write-health-callback', required: true },
    { kind: 'heal-reaction-tail', realtime: 'return', turnbased: 'requires-reaction-and-combat-visual-host' },
  ])
  assert.equal(Object.hasOwn(plan, 'actor'), false, 'scalar plan does not grant source actor admission')
})
test('partial healing requests resting after the raw write and before the mandatory health callback', () => {
  const plan = api.planOriginalCritterHpHealing({ damage: 20, healing: 3 })
  assert.equal(plan.damageAfter, 17)
  assert.deepEqual(kinds(plan), [
    'write-hit-point-damage',
    'request-resting-schedule',
    'write-health-callback',
    'heal-reaction-tail',
  ])
  assert.equal(Object.hasOwn(plan.intents[1], 'event'), false, 'request does not manufacture a scheduled event')
})
test('equal healing reaches the setter and callback while zero remaining damage skips resting without cancellation', () => {
  const plan = api.planOriginalCritterHpHealing({ damage: 20, healing: 20 })
  assert.deepEqual([plan.subtractedDamage, plan.damageAfter, plan.writeRequired], [0, 0, true])
  assert.deepEqual(kinds(plan), ['write-hit-point-damage', 'write-health-callback', 'heal-reaction-tail'])
  assert.equal(
    plan.intents.some(intent => /cancel|remove/.test(intent.kind)),
    false,
  )
})
test('zero damage skips subtraction, write and health callback but still requires the reaction tail', () => {
  const plan = api.planOriginalCritterHpHealing({ damage: 0, healing: 20 })
  assert.deepEqual([plan.subtractedDamage, plan.damageAfter, plan.writeRequired], [null, 0, false])
  assert.deepEqual(kinds(plan), ['heal-reaction-tail'])
})
test('zero or negative healing skips the setter even for positive or negative damage', () => {
  for (const damage of [-3, 3])
    for (const healing of [0, -1, -0x80000000]) {
      const plan = api.planOriginalCritterHpHealing({ damage, healing })
      assert.deepEqual([plan.subtractedDamage, plan.damageAfter, plan.writeRequired], [null, damage, false])
      assert.deepEqual(kinds(plan), ['heal-reaction-tail'])
    }
})
test('negative nonzero damage still reaches the native setter for positive healing and clamps the signed result', () => {
  const plan = api.planOriginalCritterHpHealing({ damage: -3, healing: 20 })
  assert.deepEqual([plan.subtractedDamage, plan.damageAfter, plan.writeRequired], [-23, 0, true])
  assert.deepEqual(kinds(plan), ['write-hit-point-damage', 'write-health-callback', 'heal-reaction-tail'])
})
test('signed SUB overflow can produce positive remaining damage and must not be replaced with saturating subtraction', () => {
  const plan = api.planOriginalCritterHpHealing({ damage: -0x80000000, healing: 1 })
  assert.deepEqual([plan.subtractedDamage, plan.damageAfter], [0x7fffffff, 0x7fffffff])
  assert.deepEqual(kinds(plan), [
    'write-hit-point-damage',
    'request-resting-schedule',
    'write-health-callback',
    'heal-reaction-tail',
  ])
  const wrapped = api.planOriginalCritterHpHealing({ damage: -0x80000000, healing: 0x7fffffff })
  assert.deepEqual([wrapped.subtractedDamage, wrapped.damageAfter], [1, 1])
})
test('JNS tests the wrapped signed result including INT_MIN and exact signed boundary equality', () => {
  const negative = api.planOriginalCritterHpHealing({ damage: -1, healing: 0x7fffffff })
  assert.deepEqual([negative.subtractedDamage, negative.damageAfter], [-0x80000000, 0])
  const equal = api.planOriginalCritterHpHealing({ damage: 0x7fffffff, healing: 0x7fffffff })
  assert.deepEqual([equal.subtractedDamage, equal.damageAfter], [0, 0])
})
test('every tail leaves the current realtime versus turnbased host requirement explicit', () => {
  for (const damage of [0, 3, 20]) {
    const tail = api.planOriginalCritterHpHealing({ damage, healing: 20 }).intents.at(-1)
    assert.deepEqual(tail, {
      kind: 'heal-reaction-tail',
      realtime: 'return',
      turnbased: 'requires-reaction-and-combat-visual-host',
    })
  }
})
test('plans are detached deeply frozen data and never retain or mutate caller input', () => {
  const input = { damage: 3, healing: 20 },
    plan = api.planOriginalCritterHpHealing(input)
  input.damage = 100
  input.healing = 1
  assert.deepEqual([plan.damageBefore, plan.healing, plan.damageAfter], [3, 20, 0])
  assert.equal(Object.isFrozen(plan), true)
  assert.equal(Object.isFrozen(plan.intents), true)
  assert.equal(
    plan.intents.every(intent => Object.isFrozen(intent)),
    true,
  )
  assert.throws(() => {
    Object.defineProperty(plan.intents[0], 'value', { value: 100 })
  })
  assert.deepEqual(api.planOriginalCritterHpHealing({ damage: 3, healing: 20 }), plan)
})
test('bounded scalar interface rejects non-signed32 words and extra packet fields without promoting unsupported flags', () => {
  const invalid: unknown[] = [
    null,
    [],
    {},
    { damage: 3 },
    { damage: 3, healing: 20, flags: 1 },
    ...[NaN, Infinity, 0.5, -0x80000001, 0x80000000, '3', 3n].flatMap(value => [
      { damage: value, healing: 20 },
      { damage: 3, healing: value },
    ]),
  ]
  for (const input of invalid)
    assert.throws(() => api.planOriginalCritterHpHealing(input as any), {
      code: 'UNSUPPORTED_ORIGINAL_CRITTER_HP_HEALING',
    })
  const ordinary = Object.assign(Object.create(null), { damage: 3, healing: 20 })
  assert.equal(api.planOriginalCritterHpHealing(ordinary).damageAfter, 0)
})
test('proxy, prototype and accessor inputs reject before invoking caller behavior', () => {
  let calls = 0
  const accessor = {
    damage: 3,
    get healing() {
      calls++
      return 20
    },
  }
  assert.throws(() => api.planOriginalCritterHpHealing(accessor), { code: 'UNSUPPORTED_ORIGINAL_CRITTER_HP_HEALING' })
  const proxy = new Proxy(
    { damage: 3, healing: 20 },
    {
      getPrototypeOf() {
        calls++
        throw new Error('trap')
      },
      ownKeys() {
        calls++
        throw new Error('trap')
      },
    },
  )
  assert.throws(() => api.planOriginalCritterHpHealing(proxy), { code: 'UNSUPPORTED_ORIGINAL_CRITTER_HP_HEALING' })
  assert.throws(() => api.planOriginalCritterHpHealing(Object.create({ damage: 3, healing: 20 })), {
    code: 'UNSUPPORTED_ORIGINAL_CRITTER_HP_HEALING',
  })
  assert.equal(calls, 0)
})
