// SPDX-License-Identifier: GPL-3.0-or-later
'use strict'
// Authored ports exercise native execution order, not Source/queue authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../src/shared/character/OriginalHealSkill')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: "export * from './shared/character/OriginalHealSkill'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-original-heal-skill.ts',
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
  api = compiled.exports
})
type Ports = import('../src/shared/character/OriginalHealSkill').OriginalHealSkillPorts
type Context = import('../src/shared/character/OriginalHealSkill').OriginalHealSkillContext
const context: Context = { flags: 0, difficulty: 0 }
const invalid = { code: 'UNSUPPORTED_ORIGINAL_HEAL_SKILL' }
function witness(
  overrides: Partial<{
    skill: number
    training: number
    bonus: number
    healerFlags: number
    targetFlags: number
    kitCurrent: number
    kitMaximum: number
    amount: number
    uses: number
    rolls: number[]
    destroyed: boolean
    removedCause: boolean
    successFold: number | null
    failureFold: number | null
  }> = {},
) {
  const state = {
    skill: 50,
    training: 1,
    bonus: 0,
    healerFlags: 0,
    targetFlags: 0,
    kitCurrent: 10,
    kitMaximum: 10,
    amount: 6,
    uses: 10,
    rolls: [20, 99, 7],
    destroyed: false,
    removedCause: false,
    successFold: null as number | null,
    failureFold: null as number | null,
    healed: 0,
    initialization: 0,
    ...overrides,
  }
  const calls: string[] = []
  const handlers: Ports = {
    readEffectiveSkill: () => state.skill,
    readTraining: () => state.training,
    readTargetLocation: () => ({ x: 100, y: 200 }),
    readTargetType: () => 15,
    readHealerType: () => 16,
    readHealerCritterFlags: () => state.healerFlags,
    readKitType: () => 14,
    readKitGenericFlags: () => 8,
    readKitUsageBonus: () => state.bonus,
    roll: () => state.rolls.shift()!,
    foldSpecial: (id, value) => (id === 3 ? state.successFold : state.failureFold) ?? value,
    readKitCurrentHitPoints: () => state.kitCurrent,
    readKitMaximumHitPoints: () => state.kitMaximum,
    initializeDamageInfo: () => {
      state.initialization++
    },
    readBaseHealingAmount: () => state.amount,
    removeFirstCauseSeven: () => state.removedCause,
    readTargetCritterFlags: () => state.targetFlags,
    writeTargetCritterFlags: value => {
      state.targetFlags = value
    },
    healHitPoints: amount => {
      state.healed += amount
    },
    readKitUses: () => state.uses,
    writeKitUses: uses => {
      state.uses = uses
    },
    destroySelectedKit: () => (state.destroyed ? 'destroyed' : 'retained'),
  }
  const ports = Object.fromEntries(
    Object.entries(handlers).map(([name, fn]) => [
      name,
      (...args: unknown[]) => {
        calls.push(`${name}(${args.join(',')})`)
        return Reflect.apply(fn, undefined, args)
      },
    ]),
  ) as unknown as Ports
  return { state, calls, ports }
}
const modifierCalls = [
  'readEffectiveSkill()',
  'readTraining()',
  'readEffectiveSkill()',
  'readTraining()',
  'readTargetLocation()',
  'readKitType()',
  'readTargetType()',
  'readHealerCritterFlags()',
  'readKitType()',
  'readKitGenericFlags()',
  'readKitUsageBonus()',
]

test('Heal10 ordinary success executes native reads draws initialization HP and kit writes in order', () => {
  const f = witness(),
    result = api.performOriginalHealSkill(context, f.ports)
  assert.deepEqual(f.calls, [
    ...modifierCalls,
    'roll(1,100)',
    'roll(1,100)',
    'readKitType()',
    'foldSpecial(3,25)',
    'readHealerType()',
    'initializeDamageInfo()',
    'readBaseHealingAmount()',
    'roll(1,9)',
    'healHitPoints(7)',
    'readKitType()',
    'readKitGenericFlags()',
    'readKitUses()',
    'writeKitUses(9)',
  ])
  assert.deepEqual(result, {
    processed: true,
    success: true,
    secondary: false,
    flags: 1,
    targetLocation: { x: 100, y: 200 },
    healingAmount: 7,
    removedCauseSeven: null,
    kit: { kind: 'uses-written', before: 10, after: 9 },
  })
  assert.equal(f.state.healed, 7)
  assert.equal(f.state.initialization, 1)
  assert.equal(f.state.uses, 9)
  assert.equal(Object.isFrozen(result), true)
  assert.equal(Object.isFrozen(result.kit), true)
  assert.equal(Object.isFrozen(result.targetLocation), true)
})
test('master success uses both classification draws full scaled HP and genuine empty cause and limb operations', () => {
  const f = witness({ training: 3, amount: 20, rolls: [20, 99] }),
    result = api.performOriginalHealSkill({ flags: 2, difficulty: 0 }, f.ports)
  assert.deepEqual(
    f.calls.filter(call => call.startsWith('roll')),
    ['roll(1,100)', 'roll(1,100)'],
  )
  assert.deepEqual(f.calls.slice(-9), [
    'initializeDamageInfo()',
    'readBaseHealingAmount()',
    'removeFirstCauseSeven()',
    'readTargetCritterFlags()',
    'healHitPoints(30)',
    'readKitType()',
    'readKitGenericFlags()',
    'readKitUses()',
    'writeKitUses(9)',
  ])
  assert.equal(result.success, true)
  assert.equal(result.secondary, false)
  assert.equal(result.flags, 3)
  assert.equal(result.healingAmount, 30)
  assert.equal(result.removedCauseSeven, false)
  assert.equal(
    f.calls.some(call => call.startsWith('writeTargetCritterFlags')),
    false,
  )
})
test('master failure still classifies damaged kit and initializes damage info before suppressing critical failure', () => {
  const f = witness({ skill: 20, training: 3, kitCurrent: 8, kitMaximum: 10, rolls: [99, 1] }),
    result = api.performOriginalHealSkill(context, f.ports)
  assert.deepEqual(f.calls, [
    ...modifierCalls,
    'roll(1,100)',
    'roll(1,100)',
    'readKitCurrentHitPoints()',
    'readKitMaximumHitPoints()',
    'readKitType()',
    'foldSpecial(5,50)',
    'readHealerType()',
    'initializeDamageInfo()',
    'readKitType()',
    'readKitGenericFlags()',
    'readKitUses()',
    'writeKitUses(9)',
  ])
  assert.equal(result.success, false)
  assert.equal(result.secondary, false)
  assert.equal(result.flags, 0)
  assert.equal(result.healingAmount, null)
  assert.equal(f.state.healed, 0)
  assert.equal(f.state.initialization, 1)
})
test('untrained critical failure consumes five while ordinary failure consumes one after the actual effect fold', () => {
  const critical = witness({ skill: 10, training: 0, kitCurrent: 8, kitMaximum: 10, rolls: [99, 55] })
  const failed = api.performOriginalHealSkill({ flags: 2, difficulty: 0 }, critical.ports)
  assert.equal(critical.calls.includes('foldSpecial(5,55)'), true)
  assert.equal(failed.success, false)
  assert.equal(failed.secondary, true)
  assert.equal(failed.flags, 0x12)
  assert.deepEqual(failed.kit, { kind: 'uses-written', before: 10, after: 5 })
  const ordinary = witness({ skill: 10, training: 0, failureFold: -20, rolls: [99, 3] })
  const value = api.performOriginalHealSkill(context, ordinary.ports)
  assert.equal(value.secondary, false)
  assert.equal(ordinary.state.uses, 9, 'failure threshold is clamped to two AFTER its real Special5 fold')
})
test('critical success removes first cause before clearing only the native priority limb and healing', () => {
  for (const [before, after] of [
    [0x780, 0x700],
    [0x700, 0x500],
    [0x500, 0x400],
    [0x400, 0],
    [0, 0],
  ] as const) {
    const f = witness({ training: 0, amount: 0, targetFlags: before, removedCause: true, rolls: [1, 1] })
    const result = api.performOriginalHealSkill(context, f.ports)
    assert.equal(result.secondary, true)
    assert.equal(result.healingAmount, 1)
    assert.equal(result.removedCauseSeven, true)
    assert.equal(f.state.targetFlags, after)
    assert.equal(f.state.healed, 1)
    const remove = f.calls.indexOf('removeFirstCauseSeven()'),
      read = f.calls.indexOf('readTargetCritterFlags()'),
      hp = f.calls.indexOf('healHitPoints(1)')
    assert.equal(remove < read && read < hp, true)
    assert.equal(f.calls.filter(call => call.startsWith('writeTargetCritterFlags')).length, before === 0 ? 0 : 1)
    assert.equal(
      f.calls.filter(call => call.startsWith('roll')).length,
      2,
      'critical success skips only the amount draw',
    )
  }
})
test('exhaustion delegates actual destruction without writing zero and a veto retains the selected old uses', () => {
  for (const destroyed of [false, true]) {
    const f = witness({ training: 3, uses: 1, destroyed, rolls: [1, 99] }),
      result = api.performOriginalHealSkill(context, f.ports)
    assert.deepEqual(result.kit, { kind: destroyed ? 'destroyed' : 'retained', before: 1 })
    assert.equal(f.state.uses, 1)
    assert.equal(f.calls.at(-1), 'destroySelectedKit()')
    assert.equal(
      f.calls.some(call => call.startsWith('writeKitUses')),
      false,
    )
    assert.equal(
      f.calls.filter(call => call === 'readKitUses()').length,
      1,
      'no replacement-kit selection or later rescan',
    )
  }
  const failure = witness({ skill: 0, training: 0, uses: 5, rolls: [100, 1] })
  assert.deepEqual(api.performOriginalHealSkill(context, failure.ports).kit, { kind: 'retained', before: 5 })
  assert.equal(failure.state.uses, 5)
})
test('modifier injury priorities and signed word wrap preserve native context flags and success comparison', () => {
  const f = witness({ healerFlags: 0x780, bonus: 80, rolls: [20, 99, 2] }),
    value = api.performOriginalHealSkill(context, f.ports)
  assert.equal(value.success, true)
  assert.equal(value.flags, 0x801, 'DA80+30 andDA200+50; DA100 is lower priority andDA400 is not enabled by Heal flags')
  const wrapped = witness({ skill: 0, training: 0, bonus: -0x80000000, rolls: [100, 99, 1] })
  assert.equal(
    api.performOriginalHealSkill(context, wrapped.ports).success,
    true,
    'ADD wraps negative before signed native comparison',
  )
  const noPenalty = witness({ healerFlags: 0x400, rolls: [50, 99, 1] })
  assert.equal(api.performOriginalHealSkill(context, noPenalty.ports).flags, 1)
})
test('the second skill and training reads cannot replace the first execution values', () => {
  const f = witness({ skill: 10, training: 0, rolls: [50, 1] })
  let skillReads = 0,
    trainingReads = 0
  f.ports.readEffectiveSkill = () => {
    f.calls.push('skill')
    return ++skillReads === 1 ? 10 : 100
  }
  f.ports.readTraining = () => {
    f.calls.push('training')
    return ++trainingReads === 1 ? 0 : 3
  }
  const result = api.performOriginalHealSkill(context, f.ports)
  assert.equal(skillReads, 2)
  assert.equal(trainingReads, 2)
  assert.equal(result.success, false)
  assert.equal(result.secondary, true)
  assert.equal(f.state.uses, 5, 'first training tier controls the later failure suppression')
})
test('native classifier arithmetic faults before damage initialization and preserves thrown undefined exactly', () => {
  const invalidDivision = witness({ skill: 0, training: 0, kitCurrent: -1, kitMaximum: 0, rolls: [100, 1] })
  assert.throws(() => api.performOriginalHealSkill(context, invalidDivision.ports), invalid)
  assert.equal(invalidDivision.state.initialization, 0)
  assert.equal(invalidDivision.state.healed, 0)
  assert.equal(invalidDivision.state.uses, 10)
  const f = witness({ training: 3, rolls: [1, 99] })
  f.ports.healHitPoints = () => {
    f.calls.push('throw-hp')
    throw undefined
  }
  let caught = false,
    observed: unknown = 1
  try {
    api.performOriginalHealSkill(context, f.ports)
  } catch (fault) {
    caught = true
    observed = fault
  }
  assert.equal(caught, true)
  assert.equal(observed, undefined)
  assert.equal(f.calls.at(-1), 'throw-hp')
  assert.equal(
    f.calls.some(call => call === 'readKitUses()'),
    false,
    'no kit charge after the real HP port fault',
  )
})
test('all void result and synchronous port contracts refuse before later operations without coercion', () => {
  const nonvoid = witness({ training: 3, rolls: [1, 99] })
  nonvoid.ports.initializeDamageInfo = (() => false) as any
  assert.throws(() => api.performOriginalHealSkill(context, nonvoid.ports), invalid)
  assert.equal(nonvoid.state.healed, 0)
  assert.equal(nonvoid.state.uses, 10)
  const promise = witness({ training: 3, rolls: [1, 99] })
  promise.ports.healHitPoints = (() => Promise.resolve()) as any
  assert.throws(() => api.performOriginalHealSkill(context, promise.ports), invalid)
  assert.equal(
    promise.calls.some(call => call === 'readKitUses()'),
    false,
  )
  let calls = 0
  const async = witness()
  async.ports.readTraining = (async () => {
    calls++
    return 0
  }) as any
  assert.throws(() => api.performOriginalHealSkill(context, async.ports), invalid)
  assert.equal(calls, 0)
  const coercion = witness()
  coercion.ports.readEffectiveSkill = (() => ({
    valueOf() {
      calls++
      return 50
    },
  })) as any
  assert.throws(() => api.performOriginalHealSkill(context, coercion.ports), invalid)
  assert.equal(calls, 0)
})
test('ordinary data admission rejects unknown contexts getters and Proxy traps without invoking them', () => {
  for (const input of [
    { flags: 8, difficulty: 0 },
    { flags: 0, difficulty: 1 },
    { flags: 0, difficulty: 0, extra: 1 },
  ])
    assert.throws(() => api.performOriginalHealSkill(input as any, witness().ports), invalid)
  let calls = 0
  const f = witness(),
    get = { ...f.ports }
  Object.defineProperty(get, 'readTraining', {
    get() {
      calls++
      return () => 0
    },
  })
  assert.throws(() => api.performOriginalHealSkill(context, get), invalid)
  const proxy = new Proxy(f.ports, {
    getPrototypeOf() {
      calls++
      return Object.prototype
    },
    ownKeys() {
      calls++
      return []
    },
    get() {
      calls++
      return () => 0
    },
  })
  assert.throws(() => api.performOriginalHealSkill(context, proxy), invalid)
  assert.equal(calls, 0)
  assert.equal(f.calls.length, 0)
})
test('captured port identity has no private receiver and nested operations keep independent execution state', () => {
  const outer = witness({ training: 3, rolls: [1, 99] }),
    inner = witness({ skill: 0, training: 0, rolls: [100, 99] })
  let receiver: unknown = 1
  outer.ports.initializeDamageInfo = function (this: unknown) {
    receiver = this
    const result = api.performOriginalHealSkill(context, inner.ports)
    assert.equal(result.success, false)
    assert.equal(inner.state.uses, 9)
    outer.ports.writeKitUses = () => {
      throw new Error('replacement must not run in this invocation')
    }
  }
  const result = api.performOriginalHealSkill(context, outer.ports)
  assert.equal(receiver, undefined)
  assert.equal(result.success, true)
  assert.equal(outer.state.uses, 9)
  assert.equal(outer.state.healed, 9)
  assert.equal(inner.state.healed, 0)
})
