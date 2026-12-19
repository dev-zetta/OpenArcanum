// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: typeof import('../src/shared/character/CharacterCreation')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: "export * from './shared/character/CharacterCreation'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'creation-rule-tests.ts',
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
const FEMALE = 0,
  MALE = 1 // Original STAT_GENDER identities; never infer from UI order.
const femaleRaces = new Set([0, 2, 3, 6]),
  bodies = ['Human', 'Dwarf', 'Elf', 'Elf', 'Halfling', 'Halfling', 'Human', 'HalfOgre']
function rawRules(): any {
  const choices = Array.from({ length: 8 }, (_, race) =>
    [MALE, ...(femaleRaces.has(race) ? [FEMALE] : [])].map(gender => ({ race, gender })),
  ).flat()
  return {
    format: 'openarcanum-character-creation',
    version: 1,
    actorId: '16086.json',
    portraits: choices.map(({ race, gender }) => ({
      id: `Portrait-${race}-${gender}`,
      label: 'Owned test portrait',
      race,
      gender,
      path: `Portraits/Portrait-${race}-${gender}.png`,
    })),
    appearances: choices.map(({ race, gender }) => ({
      race,
      gender,
      body: bodies[race],
      artGender: gender === FEMALE ? 'Female' : 'Male',
      artIdentityVersion: 1,
    })),
  }
}
const catalog = () => api.parseCreationRules(rawRules())!
const draft = (race = 0, gender: 0 | 1 = MALE, changes = {}) => ({
  name: 'Ada',
  race,
  gender,
  portraitId: `Portrait-${race}-${gender}`,
  backgroundId: 0 as const,
  allocation: {
    strength: 0,
    dexterity: 0,
    constitution: 0,
    beauty: 0,
    intelligence: 0,
    perception: 0,
    willpower: 0,
    charisma: 0,
  },
  ...changes,
})

test('original creation exposes eight races and exactly twelve legal original gender identities', () => {
  const choices = api.creationChoices(catalog())
  assert.equal(choices.length, 12)
  for (let race = 0; race < 8; race++) {
    assert.equal(
      choices.some(row => row.race === race && row.gender === MALE),
      true,
    )
    assert.equal(
      choices.some(row => row.race === race && row.gender === FEMALE),
      femaleRaces.has(race),
    )
  }
  assert.equal(choices.find(row => row.race === 0 && row.gender === FEMALE)!.label, 'Human female')
  assert.deepEqual(
    choices.find(row => row.race === 0 && row.gender === FEMALE)!.attributes,
    attributes({ strength: 7, constitution: 9 }),
  )
  for (const race of [1, 4, 5, 7])
    assert.throws(() => api.previewCreation(catalog(), draft(race, FEMALE)), { code: 'INVALID_CREATION' })
})
test('source race effects64..71 and female330 produce all original baselines and ages', () => {
  const expected = [
    attributes(),
    attributes({ strength: 9, dexterity: 7, constitution: 9, charisma: 7 }),
    attributes({ strength: 7, dexterity: 9, constitution: 6, beauty: 9, willpower: 9 }),
    attributes({ dexterity: 9, constitution: 7, beauty: 9 }),
    attributes({ constitution: 6, willpower: 10 }),
    attributes({ strength: 5, dexterity: 10 }),
    attributes({ strength: 9, constitution: 9, beauty: 6, charisma: 6 }),
    attributes({ strength: 12, beauty: 7, intelligence: 4 }),
  ]
  const ages = [20, 100, 200, 35, 90, 50, 15, 20]
  for (let race = 0; race < 8; race++) {
    const male = api.previewCreation(catalog(), draft(race))
    assert.deepEqual(male.attributes, expected[race])
    assert.equal(male.age, ages[race])
    assert.equal(male.unspentPoints, 5)
    if (femaleRaces.has(race)) {
      const female = api.previewCreation(catalog(), draft(race, FEMALE))
      assert.deepEqual(female.attributes, {
        ...expected[race],
        strength: expected[race].strength - 1,
        constitution: expected[race].constitution + 1,
      })
      assert.equal(female.age, ages[race])
    }
  }
})
test('original cap branches preserve Half-Elf Beauty21 and distinguish raw caps from reachable effective caps', () => {
  const caps = [attributes(Object.fromEntries(Object.keys(attributes()).map(id => [id, 20])))]
  const expected = [
    {},
    { strength: 21, constitution: 21 },
    { dexterity: 21, beauty: 21, willpower: 21 },
    { dexterity: 21, beauty: 21 },
    { willpower: 22 },
    { dexterity: 22 },
    { strength: 21, constitution: 21 },
    { strength: 24 },
  ]
  for (let race = 0; race < 8; race++)
    assert.deepEqual(api.rawCreationCaps(race, MALE), { ...caps[0], ...expected[race] })
  assert.equal(api.creationMaximums(0, FEMALE).strength, 19)
  assert.equal(api.creationMaximums(0, FEMALE).constitution, 20)
  assert.equal(api.creationMaximums(7, MALE).intelligence, 16)
  assert.equal(api.creationMaximums(5, MALE).strength, 17)
  assert.equal(api.effectiveCreationAttributes(6, FEMALE, attributes({ strength: 21 })).strength, 21)
  assert.equal(api.effectiveCreationAttributes(6, MALE, attributes({ strength: 20 })).strength, 21)
  assert.equal(api.effectiveCreationAttributes(6, FEMALE, attributes({ constitution: 19 })).constitution, 21)
  assert.throws(() => api.effectiveCreationAttributes(0, FEMALE, attributes({ strength: 21 })), {
    code: 'INVALID_CREATION',
  })
})
test('racial non-primary effects retain original raw skill units, aptitude rounding and resistance/critical deltas', () => {
  assert.deepEqual(api.creationTraits(1, MALE), {
    magicTechAptitude: -16,
    normalResistance: 0,
    poisonResistance: 25,
    criticalHitChance: 0,
    badReactionAdjustment: 0,
    skills: { repair: 2, firearms: 2, picklock: 2, armtrap: 2 },
  })
  assert.deepEqual(api.creationTraits(2, FEMALE).skills, { repair: -2, firearms: -2, picklock: -2, armtrap: -2 })
  assert.equal(api.creationTraits(2, FEMALE).magicTechAptitude, 15)
  assert.equal(api.creationTraits(3, MALE).magicTechAptitude, 5)
  assert.equal(api.creationTraits(4, MALE).badReactionAdjustment, 10)
  assert.deepEqual(api.creationTraits(5, MALE).skills, { prowling: 2, dodge: 1 })
  assert.equal(api.creationTraits(5, MALE).criticalHitChance, 5)
  assert.deepEqual(api.creationTraits(6, MALE).skills, { melee: 2, dodge: 2 })
  assert.equal(api.creationTraits(6, FEMALE).poisonResistance, 40)
  assert.equal(api.creationTraits(7, MALE).normalResistance, 10)
  assert.deepEqual(api.creationTraits(7, MALE).skills, { prowling: -2 })
})
test('five-point preview conserves budget, refunds only the draft allocation and derives contrasting characters', () => {
  const rules = catalog(),
    initial = draft(7),
    before = structuredClone(initial)
  const ogre = api.previewCreation(rules, initial)
  assert.deepEqual(initial, before)
  assert.equal(ogre.derived.maxHealth, 38)
  assert.equal(ogre.derived.maxFatigue, 30)
  assert.equal(ogre.derived.carryWeight, 6000)
  const elf = api.previewCreation(rules, draft(2, FEMALE))
  assert.equal(elf.derived.maxHealth, 27)
  assert.equal(elf.derived.maxFatigue, 29)
  assert.equal(elf.derived.carryWeight, 3000)
  const allocated = draft(0, MALE)
  allocated.allocation.strength = 5
  assert.equal(api.previewCreation(rules, allocated).unspentPoints, 0)
  assert.equal(api.previewCreation(rules, allocated).attributes.strength, 13)
  allocated.allocation.strength = 2
  const refunded = api.previewCreation(rules, allocated)
  assert.equal(refunded.unspentPoints, 3)
  assert.equal(refunded.attributes.strength, 10)
  const identity = api.creationIdentity(rules, draft(6, FEMALE))
  assert.deepEqual(identity, {
    id: '0',
    name: 'Ada',
    race: 6,
    gender: FEMALE,
    portraitId: 'Portrait-6-0',
    backgroundId: 0,
    age: 15,
  })
  assert.equal(Object.isFrozen(refunded.build), true)
  assert.equal(Object.isFrozen(refunded.build.allocation), true)
})
test('creation derived values use original minimum heal1 and extraordinary stats above20', () => {
  const low = api.deriveCreatedStats(attributes({ constitution: 1 }), 1)
  assert.equal(low.healRate, 1)
  const high = api.deriveCreatedStats(attributes({ strength: 24, dexterity: 22, beauty: 21 }), 1)
  assert.equal(high.damageBonus, 28)
  assert.equal(high.speed, 27)
  assert.equal(high.carryWeight, 10000)
  assert.equal(high.reactionModifier, 110)
})
test('invalid catalog and drafts reject unsupported backgrounds, mismatched portraits and budget tampering', () => {
  const rules = catalog(),
    mutations: ((raw: any) => void)[] = [
      raw => (raw.name = ''),
      raw => (raw.name = ' Ada '),
      raw => (raw.name = 'A\nB'),
      raw => (raw.backgroundId = 1),
      raw => (raw.gender = 2),
      raw => (raw.race = 8),
      raw => (raw.portraitId = 'Portrait-0-0'),
      raw => (raw.extra = true),
      raw => (raw.allocation.strength = -1),
      raw => (raw.allocation.strength = 0.5),
      raw => (raw.allocation.strength = 6),
      raw => {
        raw.allocation.strength = 3
        raw.allocation.dexterity = 3
      },
      raw => (raw.allocation.extra = 0),
    ]
  for (const mutate of mutations) {
    const value = draft()
    mutate(value)
    assert.throws(() => api.previewCreation(rules, value), { code: 'INVALID_CREATION' })
  }
  for (const mutate of [
    raw => raw.appearances.pop(),
    raw => (raw.portraits[1].id = raw.portraits[0].id),
    raw => (raw.portraits[0].path = '../escape.png'),
    raw => (raw.appearances[0].extra = true),
  ]) {
    const raw = rawRules()
    mutate(raw)
    assert.throws(() => api.parseCreationRules(raw), { code: 'INVALID_CREATION' })
  }
  const raw = rawRules(),
    parsed = api.parseCreationRules(raw)!
  raw.portraits[0].label = 'Changed'
  assert.equal(parsed.portraits[0].label, 'Owned test portrait')
  assert.equal(Object.isFrozen(parsed.appearances[0]), true)
  assert.equal(api.parseCreationRules(null), null)
})
