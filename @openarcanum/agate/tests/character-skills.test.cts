// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: typeof import('../dist-types/shared/character/CharacterSkills')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: "export * from './shared/character/CharacterSkills'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'character-skill-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const attributes = (changes = {}) => ({
  strength: 8,
  dexterity: 8,
  constitution: 8,
  beauty: 8,
  intelligence: 8,
  perception: 8,
  willpower: 8,
  charisma: 8,
  ...changes,
})
const allAttributes = (value: number) =>
  attributes(Object.fromEntries(Object.keys(attributes()).map(key => [key, value])))
function rules(changes: Record<string, unknown> = {}): any {
  return {
    format: 'openarcanum-character-skills',
    version: 1,
    profile: 'original-skill-points-v1',
    actorId: '16086.json',
    baseline: { points: Array(16).fill(0), technologyPoints: 0 },
    ...changes,
  }
}
function state(index = -1, value = 0, technologyPoints = 0) {
  const points = Array(16).fill(0)
  if (index >= 0) points[index] = value
  return api.initializeCharacterSkills(
    api.parseCharacterSkillsRules(rules({ baseline: { points, technologyPoints } }))!,
  )
}
const options = (changes = {}) => ({ unspentPoints: 5, creationRequired: false, ...changes })

test('skill rules are optional and require the explicit controlled-PC profile', () => {
  assert.equal(api.parseCharacterSkillsRules(null), null)
  assert.equal(api.parseCharacterSkillsRules(undefined), null)
  for (const change of [
    value => (value.format = 'other'),
    value => (value.version = 2),
    value => (value.actorId = 'npc.json'),
    value => (value.profile = 'original-skill-points-v2'),
    value => (value.extra = true),
    value => delete value.baseline,
  ]) {
    const value = rules()
    change(value)
    assert.throws(() => api.parseCharacterSkillsRules(value), { code: 'INVALID_CHARACTER_SKILLS' })
  }
})
test('rules and initial state detach and freeze all sixteen ranks without adding racial technology points', () => {
  const input = rules(),
    parsed = api.parseCharacterSkillsRules(input)!,
    initial = api.initializeCharacterSkills(parsed)
  input.baseline.points[0] = 4
  input.baseline.technologyPoints = 30
  assert.deepEqual(initial, { points: Array(16).fill(0), technologyPoints: 0 })
  assert.equal(initial === parsed.baseline, false)
  for (const value of [parsed, parsed.baseline, parsed.baseline.points, initial, initial.points])
    assert.equal(Object.isFrozen(value), true)
  assert.equal(
    api.initializeCharacterSkills(
      api.parseCharacterSkillsRules(rules({ baseline: { points: Array(16).fill(0), technologyPoints: 3 } }))!,
    ).technologyPoints,
    3,
  )
})
test('rank state rejects holes, excess fields and invalid raw technology counters', () => {
  const mutations = [
    value => value.points.pop(),
    value => value.points.push(0),
    value => delete value.points[3],
    value => (value.points[0] = -1),
    value => (value.points[0] = 6),
    value => (value.points[0] = 0.5),
    value => (value.points[0] = NaN),
    value => (value.points.extra = 0),
    value => (value.extra = true),
    value => (value.technologyPoints = -1),
    value => (value.technologyPoints = 211),
    value => (value.technologyPoints = 0.5),
  ]
  for (const mutate of mutations) {
    const value: any = { points: Array(16).fill(0), technologyPoints: 0 }
    mutate(value)
    assert.throws(() => api.readCharacterSkillsState(value), { code: 'INVALID_CHARACTER_SKILLS' })
  }
})
test('own-data boundaries reject getters, custom prototypes and symbol properties without reading accessors', () => {
  let accesses = 0
  const value = rules()
  Object.defineProperty(value.baseline, 'technologyPoints', {
    enumerable: true,
    get() {
      accesses++
      return 0
    },
  })
  assert.throws(() => api.parseCharacterSkillsRules(value), { code: 'INVALID_CHARACTER_SKILLS' })
  assert.equal(accesses, 0)
  const array = Array(16).fill(0)
  Object.defineProperty(array, '3', {
    enumerable: true,
    get() {
      accesses++
      return 0
    },
  })
  assert.throws(() => api.readCharacterSkillsState({ points: array, technologyPoints: 0 }))
  assert.equal(accesses, 0)
  const extra = rules()
  extra[Symbol('extra')] = 0
  assert.throws(() => api.parseCharacterSkillsRules(extra))
  const inherited = Object.assign(Object.create({ inherited: true }), rules())
  assert.throws(() => api.parseCharacterSkillsRules(inherited))
})
test('all sixteen source indices use the exact basic and tech governing-stat tables', () => {
  const expectedIds = [
    'bow',
    'dodge',
    'melee',
    'throwing',
    'backstab',
    'pick-pocket',
    'prowling',
    'spot-trap',
    'gambling',
    'haggle',
    'heal',
    'persuasion',
    'repair',
    'firearms',
    'pick-locks',
    'disarm-traps',
  ]
  const expectedKeys = [
    'dexterity',
    'dexterity',
    'dexterity',
    'dexterity',
    'dexterity',
    'dexterity',
    'perception',
    'perception',
    'intelligence',
    'willpower',
    'intelligence',
    'charisma',
    'intelligence',
    'perception',
    'dexterity',
    'perception',
  ]
  const rows = api.characterSkillsView(state(), allAttributes(20), options()).rows
  assert.deepEqual(
    rows.map(row => row.id),
    expectedIds,
  )
  assert.deepEqual(
    rows.map(row => row.keyStat),
    expectedKeys,
  )
  assert.deepEqual(
    rows.map(row => row.index),
    Array.from({ length: 16 }, (_, index) => index),
  )
  assert.deepEqual(
    rows.map(row => row.group),
    [...Array(12).fill('basic'), ...Array(4).fill('tech')],
  )
  assert.equal(
    rows.every(
      row => row.value === 0 && row.points === 0 && row.maximum === 20 && row.pointCost === 1 && row.canIncrease,
    ),
    true,
  )
})
test('effective ranks use all twenty executable cap words and clamp extraordinary governing stats at twenty', () => {
  const capWords = [3, 3, 3, 3, 3, 7, 7, 7, 11, 11, 11, 15, 15, 15, 19, 19, 19, 20, 20, 20]
  assert.deepEqual(
    capWords.map((_, index) => api.effectiveCharacterSkill(state(2, 5), 'melee', allAttributes(index + 1))),
    capWords,
  )
  assert.equal(api.effectiveCharacterSkill(state(2, 5), 'melee', attributes({ dexterity: 26 })), 20)
})
test('each invested rank needs base4/8/12/16/20 rather than a rounded five-point display bar', () => {
  const thresholds = [6, 9, 12, 15, 18]
  for (let rank = 0; rank < 5; rank++) {
    const before = state(2, rank),
      stats = attributes({ dexterity: thresholds[rank] })
    assert.throws(() => api.increaseCharacterSkill(before, 'melee', { ...stats, dexterity: thresholds[rank] - 1 }), {
      code: 'SKILL_STAT_LIMIT',
    })
    const after = api.increaseCharacterSkill(before, 'melee', stats)
    assert.equal(after.points[2], rank + 1)
    assert.equal(before.points[2], rank)
  }
  assert.throws(() => api.increaseCharacterSkill(state(2, 5), 'melee', allAttributes(26)), { code: 'SKILL_AT_MAX' })
})
test('every basic and tech purchase uses its own governing attribute and changes one rank only', () => {
  for (const row of api.CHARACTER_SKILLS) {
    const before = state(),
      stats = allAttributes(1)
    stats[row.keyStat] = 6
    const after = api.increaseCharacterSkill(before, row.id, stats)
    assert.deepEqual(
      after.points,
      Array.from({ length: 16 }, (_, index) => (index === row.index ? 1 : 0)),
    )
    assert.equal(after.technologyPoints, row.group === 'tech' ? 1 : 0)
    assert.equal(Object.isFrozen(after), true)
    assert.equal(Object.isFrozen(after.points), true)
  }
})
test('racial effects apply before effective clamp and ceiling, with explicit legacy tech aliases', () => {
  assert.equal(api.effectiveCharacterSkill(state(2, 1), 'melee', attributes(), { melee: 2 }), 6)
  assert.equal(api.effectiveCharacterSkill(state(2, 1), 'melee', attributes(), { melee: 20 }), 7)
  assert.equal(api.effectiveCharacterSkill(state(), 'melee', attributes(), { melee: -2 }), 0)
  assert.equal(api.effectiveCharacterSkill(state(14, 1), 'pick-locks', attributes(), { picklock: 2 }), 6)
  assert.equal(api.effectiveCharacterSkill(state(15, 1), 'disarm-traps', attributes(), { armtrap: -2 }), 2)
  assert.throws(() =>
    api.effectiveCharacterSkill(state(), 'pick-locks', attributes(), { picklock: 2, 'pick-locks': 2 }),
  )
})
test('negative racial effects do not permit a base rank above the native governing-stat ceiling', () => {
  const before = state(14, 1),
    stats = attributes({ dexterity: 8 })
  const row = api.characterSkillsView(before, stats, options({ modifiers: { picklock: -2 } })).rows[14]
  assert.equal(row.value, 2)
  assert.equal(row.canIncrease, false)
  assert.throws(() => api.increaseCharacterSkill(before, 'pick-locks', stats), { code: 'SKILL_STAT_LIMIT' })
  assert.deepEqual(
    before.points,
    Array.from({ length: 16 }, (_, index) => (index === 14 ? 1 : 0)),
  )
})
test('only successful tech increases change raw technology points and the original stat cap saturates at210', () => {
  for (const total of [0, 3, 209, 210]) {
    const before = state(-1, 0, total),
      tech = api.increaseCharacterSkill(before, 'repair', allAttributes(20))
    assert.equal(tech.technologyPoints, Math.min(210, total + 1))
    assert.equal(api.increaseCharacterSkill(before, 'melee', allAttributes(20)).technologyPoints, total)
    assert.equal(before.technologyPoints, total)
  }
  const before = state(12, 1, 17)
  assert.throws(() => api.increaseCharacterSkill(before, 'repair', allAttributes(8)), { code: 'SKILL_STAT_LIMIT' })
  assert.equal(before.technologyPoints, 17)
})
test('view gates preserve CP-before-setter ordering and the explicit character-creation requirement', () => {
  const current = state(2, 5)
  const noPoints = api.characterSkillsView(current, allAttributes(20), options({ unspentPoints: 0 }))
  assert.equal(
    noPoints.rows.every(row => row.reason === 'Not enough Character Points.' && !row.canIncrease),
    true,
  )
  const creating = api.characterSkillsView(
    current,
    allAttributes(20),
    options({ unspentPoints: 0, creationRequired: true }),
  )
  assert.equal(
    creating.rows.every(
      row => row.reason === 'Create a character before spending points in the world.' && !row.canIncrease,
    ),
    true,
  )
  const ordinary = api.characterSkillsView(current, allAttributes(20), options())
  assert.equal(ordinary.rows[2].reason, 'Skill is at its maximum.')
  assert.equal(ordinary.rows[0].canIncrease, true)
})
test('strict wire reader recomputes metadata, effects, caps, costs and all canIncrease reasons', () => {
  const stats = attributes(),
    current = state(2, 1),
    context = options({ modifiers: { melee: 2 } })
  const original = api.characterSkillsView(current, stats, context),
    parsed = api.readCharacterSkillsView(structuredClone(original), { attributes: stats, ...context })
  assert.deepEqual(parsed, original)
  assert.equal(parsed === original, false)
  assert.equal(Object.isFrozen(parsed.rows[0]), true)
  const changes = [
    value => (value.profile = 'other'),
    value => (value.technologyPoints = 211),
    value => value.rows.pop(),
    value => (value.rows[2].id = 'dodge'),
    value => (value.rows[2].index = 1),
    value => (value.rows[2].label = 'Other'),
    value => (value.rows[2].group = 'tech'),
    value => (value.rows[2].keyStat = 'strength'),
    value => value.rows[2].keyStatValue++,
    value => (value.rows[2].value = 4),
    value => (value.rows[2].maximum = 7),
    value => (value.rows[2].pointCost = 0),
    value => (value.rows[2].canIncrease = true),
    value => (value.rows[2].reason = 'Invented'),
    value => (value.rows[0].extra = true),
  ]
  for (const change of changes) {
    const value: any = structuredClone(original)
    change(value)
    assert.throws(() => api.readCharacterSkillsView(value, { attributes: stats, ...context }), {
      code: 'INVALID_CHARACTER_SKILLS',
    })
  }
  let accesses = 0
  const accessor: any = structuredClone(original)
  Object.defineProperty(accessor.rows, '3', {
    enumerable: true,
    get() {
      accesses++
      return original.rows[3]
    },
  })
  assert.throws(() => api.readCharacterSkillsView(accessor, { attributes: stats, ...context }))
  assert.equal(accesses, 0)
  const inherited: any = structuredClone(original)
  Object.setPrototypeOf(inherited.rows, Object.create(Array.prototype))
  assert.throws(() => api.readCharacterSkillsView(inherited, { attributes: stats, ...context }))
})
test('attribute changes revalidate the same invested ranks against their new effective ceiling', () => {
  const current = state(2, 2),
    before = attributes({ dexterity: 8 }),
    after = attributes({ dexterity: 9 })
  const oldView = api.characterSkillsView(current, before, options()),
    nextView = api.characterSkillsView(current, after, options())
  assert.equal(oldView.rows[2].value, 7)
  assert.equal(nextView.rows[2].value, 8)
  assert.equal(oldView.rows[2].points, 2)
  assert.equal(nextView.rows[2].points, 2)
  assert.throws(() => api.readCharacterSkillsView(oldView, { attributes: after, ...options() }))
  assert.deepEqual(api.readCharacterSkillsView(nextView, { attributes: after, ...options() }), nextView)
})
test('precreation wire views require the published creation gate and never infer it from disabled rows', () => {
  const view = api.characterSkillsView(state(), attributes(), options({ creationRequired: true }))
  assert.throws(() =>
    api.readCharacterSkillsView(view, { attributes: attributes(), unspentPoints: 5, creationRequired: false }),
  )
  const parsed = api.readCharacterSkillsView(view, {
    attributes: attributes(),
    unspentPoints: 5,
    creationRequired: true,
  })
  assert.equal(
    parsed.rows.every(row => !row.canIncrease),
    true,
  )
})
test('unknown IDs and malformed calculation contexts reject without coercion or state mutation', () => {
  const before = state()
  for (const id of ['picklock', 'armtrap', 'Melee', '', 2, null]) {
    assert.throws(() => api.increaseCharacterSkill(before, id, attributes()), { code: 'INVALID_COMMAND' })
  }
  for (const stats of [
    attributes({ dexterity: 0 }),
    attributes({ dexterity: 27 }),
    attributes({ dexterity: 1.5 }),
    { dexterity: 8 },
  ]) {
    assert.throws(() => api.increaseCharacterSkill(before, 'melee', stats as any))
  }
  for (const context of [
    options({ unspentPoints: -1 }),
    options({ unspentPoints: 57 }),
    options({ creationRequired: 'false' }),
    options({ modifiers: { typo: 2 } }),
    options({ modifiers: { melee: 0.5 } }),
    { unspentPoints: 5 },
  ]) {
    assert.throws(() => api.characterSkillsView(before, attributes(), context as any))
  }
  assert.deepEqual(before, { points: Array(16).fill(0), technologyPoints: 0 })
})
module.exports = {}

test('optional basic training wire data detaches twelve bounded tiers without changing canonical skill rows', () => {
  const base = api.characterSkillsView(state(10, 1), attributes(), options()),
    tiers = Array.from({ length: 12 }, (_, index) => index % 4),
    wire: any = { ...base, basicTraining: { profile: 'original-basic-training-v1', tiers } },
    parsed = api.readCharacterSkillsView(wire, { attributes: attributes(), ...options() })
  assert.deepEqual(parsed.rows, base.rows)
  assert.equal(parsed.technologyPoints, base.technologyPoints)
  assert.deepEqual(parsed.basicTraining!.tiers, tiers)
  assert.equal(parsed.basicTraining === wire.basicTraining, false, 'private metadata record is detached')
  assert.equal(parsed.basicTraining!.tiers === tiers, false, 'private tier array is detached')
  assert.equal(Object.isFrozen(parsed.basicTraining), true)
  assert.equal(Object.isFrozen(parsed.basicTraining!.tiers), true)
  tiers[10] = 3
  wire.basicTraining.profile = 'changed'
  assert.equal(parsed.basicTraining!.profile, 'original-basic-training-v1')
  assert.equal(parsed.basicTraining!.tiers[10], 2)
  assert.equal(api.readCharacterSkillsView(base, { attributes: attributes(), ...options() }).basicTraining, undefined)
})

test('basic training wire data rejects malformed profiles sparse tiers and accessors before reading them', () => {
  const base = api.characterSkillsView(state(), attributes(), options()),
    fresh = (): any => ({ profile: 'original-basic-training-v1', tiers: Array(12).fill(0) }),
    mutations: ((value: any) => void)[] = [
      value => {
        value.profile = 'other'
      },
      value => {
        value.extra = true
      },
      value => {
        delete value.profile
      },
      value => {
        value.tiers.pop()
      },
      value => {
        value.tiers.push(0)
      },
      value => {
        delete value.tiers[5]
      },
      value => {
        value.tiers.extra = 0
      },
      value => {
        value.tiers[Symbol('extra')] = 0
      },
      ...[-1, 4, 1.5, NaN, Infinity, '1', null].map(tier => (value: any) => {
        value.tiers[10] = tier
      }),
      value => {
        Object.setPrototypeOf(value.tiers, Object.create(Array.prototype))
      },
      value => {
        Object.setPrototypeOf(value, { inherited: true })
      },
    ]
  for (const mutate of mutations) {
    const malformed = fresh()
    mutate(malformed)
    assert.throws(() => api.readCharacterBasicTrainingView(malformed), { code: 'INVALID_CHARACTER_SKILLS' })
    assert.throws(
      () =>
        api.readCharacterSkillsView({ ...base, basicTraining: malformed }, { attributes: attributes(), ...options() }),
      { code: 'INVALID_CHARACTER_SKILLS' },
    )
  }
  let reads = 0
  for (const field of ['profile', 'tiers', 'tier'] as const) {
    const value = fresh(),
      target = field === 'tier' ? value.tiers : value,
      key = field === 'tier' ? '10' : field,
      original = target[key]
    Object.defineProperty(target, key, {
      enumerable: true,
      configurable: true,
      get() {
        reads++
        return original
      },
    })
    assert.throws(() => api.readCharacterBasicTrainingView(value), { code: 'INVALID_CHARACTER_SKILLS' })
    assert.throws(
      () => api.readCharacterSkillsView({ ...base, basicTraining: value }, { attributes: attributes(), ...options() }),
      { code: 'INVALID_CHARACTER_SKILLS' },
    )
  }
  assert.equal(reads, 0, 'metadata accessors are never wire facts')
})
