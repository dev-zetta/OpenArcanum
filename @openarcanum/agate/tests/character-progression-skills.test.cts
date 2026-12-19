// SPDX-License-Identifier: GPL-3.0-or-later
import type { ActorEntity, OwnWrite } from '../dist-types/server/authority/AuthorityTypes'
import type { CharacterSkillId } from '../dist-types/shared/character/CharacterSkills'
import type { CreationBuild } from '../dist-types/shared/character/CharacterCreation'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: {
  Progression: typeof import('../dist-types/server/authority/CharacterProgression').default
  Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
  prepareOwnWrites: typeof import('../dist-types/server/authority/InventoryOwnership').prepareOwnWrites
  parseCharacterSkillsRules: typeof import('../dist-types/shared/character/CharacterSkills').parseCharacterSkillsRules
  parseCreationRules: typeof import('../dist-types/shared/character/CharacterCreation').parseCreationRules
  CHARACTER_SKILL_IDS: typeof import('../dist-types/shared/character/CharacterSkills').CHARACTER_SKILL_IDS
}
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: `
    export {default as Progression} from './server/authority/CharacterProgression';
    export {default as Engine} from './shared/scripting/ScriptEngine';
    export {prepareOwnWrites} from './server/authority/InventoryOwnership';
    export {parseCharacterSkillsRules, CHARACTER_SKILL_IDS} from './shared/character/CharacterSkills';
    export {parseCreationRules} from './shared/character/CharacterCreation';
  `,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'character-progression-skills.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0]!.text, compiled.filename)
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
const allocation = () =>
  Object.fromEntries(Object.keys(attributes()).map(key => [key, 0])) as ReturnType<typeof attributes>
function creationRules() {
  const female = new Set([0, 2, 3, 6]),
    choices = Array.from({ length: 8 }, (_, race) =>
      [1, ...(female.has(race) ? [0] : [])].map(gender => ({ race, gender })),
    ).flat()
  return api.parseCreationRules({
    format: 'openarcanum-character-creation',
    version: 1,
    actorId: '16086.json',
    portraits: choices.map(({ race, gender }) => ({
      race,
      gender,
      id: `Owned-${race}-${gender}`,
      label: 'Owned portrait',
      path: `Portraits/Owned-${race}-${gender}.png`,
    })),
    appearances: choices.map(({ race, gender }) => ({
      race,
      gender,
      body: 'OwnedBody',
      artGender: gender === 0 ? 'Female' : 'Male',
      artIdentityVersion: 1,
    })),
  })!
}
const build = (race = 0): CreationBuild => ({
  name: 'Owned character',
  race,
  gender: 1,
  portraitId: `Owned-${race}-1`,
  backgroundId: 0,
  allocation: allocation(),
})
interface FixtureOptions {
  attributes?: ReturnType<typeof attributes>
  bank?: number
  experience?: number
  level?: number
  points?: number[]
  technologyPoints?: number
  creation?: boolean
  skills?: boolean
  questReward?: number
  encounterReward?: number
}
function fixture(options: FixtureOptions = {}) {
  const sourceFields = Object.freeze({
    basic: Object.freeze(Array(12).fill(0xc0)),
    tech: Object.freeze(Array(4).fill(0x80)),
    technologyPoints: 0,
  })
  const actor = {
    id: '0',
    sourcePath: '16086.json',
    base: { type: 'Pc', prototype: 16086 },
    critter: { progressionSupported: true, sourceFields },
  } as unknown as ActorEntity
  const raw = {
    format: 'openarcanum-character-skills',
    version: 1,
    profile: 'original-skill-points-v1',
    actorId: '16086.json',
    baseline: { points: options.points ?? Array(16).fill(0), technologyPoints: options.technologyPoints ?? 0 },
  }
  const skillRules = options.skills === false ? null : api.parseCharacterSkillsRules(raw)!
  const baseline = {
    experiencePoints: options.experience ?? 0,
    level: options.level ?? 1,
    unspentPoints: options.bank ?? 5,
    attributes: options.attributes ?? attributes(),
  }
  const progression = new api.Progression(
    actor,
    { version: 2, actorId: '16086.json', profile: 'neutral-human', baseline },
    options.creation ? creationRules() : null,
    skillRules,
  )
  const quests = new Map([
    [
      'fieldwork',
      { definition: { rewardExperience: options.questReward ?? 2100 }, status: 'active' as 'active' | 'completed' },
    ],
  ])
  let completed: readonly string[] = []
  progression.bindQuests(quests)
  progression.bindEncounters({ 'owned:battle': options.encounterReward ?? 2500 }, () => completed)
  const apply = (writes: OwnWrite[]) => {
    const pending = api.prepareOwnWrites(writes)
    pending.apply()
    return pending
  }
  const questRows = () => [...quests].map(([id, row]) => ({ id, status: row.status }))
  const buy = (id: CharacterSkillId) => {
    const pending = apply(progression.skillPurchaseWrites(id))
    progression.validateCurrent()
    return pending
  }
  const attribute = (id: 'strength' | 'dexterity') => {
    const pending = apply(progression.purchaseWrites(id))
    progression.validateCurrent()
    return pending
  }
  const completeQuest = () => {
    const writes = progression.transitionWrites('fieldwork', 'completed')
    quests.get('fieldwork')!.status = 'completed'
    apply(writes)
    progression.validateCurrent()
  }
  const completeEncounter = () => {
    const writes = progression.encounterWrites('owned:battle')
    completed = Object.freeze([...completed, 'owned:battle'])
    apply(writes)
    progression.validateCurrent()
  }
  const engine = (finalize = false) =>
    new api.Engine({
      host: {
        getObject: () => null,
        isOff: () => false,
        prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
        emitPresentation() {},
        ...(finalize ? { finalizeDraft: draft => progression.finalizeDraft(draft) } : {}),
      },
      resolver: { contentIdentity: 'owned-character-progression-skills', resolve: () => undefined },
    })
  return {
    actor,
    sourceFields,
    progression,
    raw,
    skillRules,
    apply,
    buy,
    attribute,
    completeQuest,
    completeEncounter,
    questRows,
    engine,
    create(race = 0) {
      apply(progression.creationWrites(build(race)))
      progression.validateCurrent()
    },
    get completed() {
      return completed
    },
    setCompletions(quest: boolean, encounters: readonly string[]) {
      quests.get('fieldwork')!.status = quest ? 'completed' : 'active'
      completed = Object.freeze([...encounters])
    },
  }
}

test('skills remain an explicit opt-in and do not alter legacy character or source packed fields', () => {
  const opted = fixture(),
    legacy = fixture({ skills: false })
  assert.equal(Object.hasOwn(legacy.progression.state!, 'skills'), false)
  assert.equal(Object.hasOwn(legacy.progression.view(), 'skills'), false)
  assert.equal(legacy.progression.effectiveSkill('melee'), null)
  assert.throws(() => legacy.progression.skillPurchaseWrites('melee'), { code: 'SKILLS_UNAVAILABLE' })
  opted.buy('melee')
  assert.equal(opted.progression.effectiveSkill('melee'), 4)
  assert.deepEqual(opted.sourceFields, { basic: Array(12).fill(0xc0), tech: Array(4).fill(0x80), technologyPoints: 0 })
  assert.equal(Object.hasOwn(opted.actor.critter, 'stats'), false)
})

test('neutral reads recheck genuine skill values and live completion providers after repeated validation', () => {
  const f = fixture(),
    different = fixture({ technologyPoints: 3 }),
    state = f.progression.state!
  const skills = state.skills
  f.progression.validateCurrent()
  f.progression.validateCurrent()

  state.skills = different.progression.state!.skills
  assert.throws(() => f.progression.validateCurrent(), { code: 'PROGRESSION_UNAVAILABLE' })
  state.skills = skills
  for (const [quest, encounters] of [
    [true, []],
    [false, ['owned:battle']],
  ] as const) {
    f.setCompletions(quest, encounters)
    assert.throws(() => f.progression.validateCurrent(), { code: 'PROGRESSION_UNAVAILABLE' })
  }
  f.setCompletions(false, [])
  assert.deepEqual(f.progression.validateCurrent(), state)
})

test('neutral skill views share across drafts and refresh on a purchase, rollback or raw replacement', () => {
  const f = fixture(),
    engine = f.engine(),
    old = f.progression.stateForDraft()!
  const melee = api.CHARACTER_SKILL_IDS.indexOf('melee')
  assert.ok(old.skills && Object.isFrozen(old.skills.points))
  for (let count = 0; count < 2; count++) {
    const prepared = engine.prepareDraft(draft => {
      assert.equal(f.progression.stateForDraft(draft) === old, true)
    })
    prepared.commit()
    prepared.flushEffects()
  }
  const purchase = f.buy('melee'),
    purchased = f.progression.stateForDraft()!
  assert.equal(purchased === old, false)
  assert.equal(purchased.skills!.points[melee], old.skills.points[melee]! + 1)
  assert.equal(f.progression.stateForDraft() === purchased, true)
  purchase.rollback()
  assert.deepEqual(f.progression.stateForDraft(), old)

  const state = f.progression.state!,
    actual = state.skills!,
    points = [...actual.points]
  state.skills = { points, technologyPoints: actual.technologyPoints }
  try {
    const read = f.progression.stateForDraft()!
    points[melee] = 2
    assert.equal(read.skills!.points[melee], 0)
    assert.equal(f.progression.stateForDraft()!.skills!.points[melee], 2)
    assert.throws(() => f.progression.validateCurrent(), { code: 'PROGRESSION_UNAVAILABLE' })
  } finally {
    state.skills = actual
  }
  assert.deepEqual(f.progression.stateForDraft(), old)
})

test('all sixteen real ledger purchases debit one CP each and append canonical ordered events', () => {
  const a = fixture({ attributes: allAttributes(20), bank: 16 }),
    b = fixture({ attributes: allAttributes(20), bank: 16 })
  const state = a.progression.state
  for (const id of api.CHARACTER_SKILL_IDS) a.buy(id)
  const saved = a.progression.checkpointState()!
  assert.equal(a.progression.state === state, true)
  assert.equal(saved.unspentPoints, 0)
  assert.equal(saved.skills!.technologyPoints, 4)
  assert.deepEqual(saved.skills!.points, Array(16).fill(1))
  assert.deepEqual(
    saved.history,
    api.CHARACTER_SKILL_IDS.map(skillId => ({ kind: 'skill', skillId })),
  )
  assert.equal(
    api.CHARACTER_SKILL_IDS.every(id => a.progression.effectiveSkill(id) === 4),
    true,
  )
  assert.equal(b.progression.state!.unspentPoints, 16)
  assert.deepEqual(b.progression.state!.skills!.points, Array(16).fill(0))
})

test('governing-stat purchases must precede a newly admitted rank and reordered checkpoints reject', () => {
  const f = fixture({ attributes: attributes({ dexterity: 5 }) }),
    before = f.progression.checkpointState()
  assert.throws(() => f.progression.skillPurchaseWrites('melee'), { code: 'SKILL_STAT_LIMIT' })
  assert.deepEqual(f.progression.checkpointState(), before)
  f.attribute('dexterity')
  f.buy('melee')
  const saved = f.progression.checkpointState()!
  assert.equal(saved.attributes.dexterity, 6)
  assert.equal(saved.skills!.points[2], 1)
  assert.equal(saved.unspentPoints, 3)
  assert.deepEqual(saved.history, [
    { kind: 'attribute', statId: 'dexterity' },
    { kind: 'skill', skillId: 'melee' },
  ])
  const forged = structuredClone(saved)
  forged.history = [...forged.history].reverse()
  assert.throws(() => f.progression.checkpointCandidate(forged, f.questRows()), { code: 'SKILL_STAT_LIMIT' })
  assert.deepEqual(f.progression.checkpointState(), saved)
})

test('the CP bank is checked before rank admission and rejected choices leave every state field unchanged', () => {
  const empty = fixture({ attributes: attributes({ dexterity: 5 }), bank: 0 }),
    before = empty.progression.checkpointState()
  assert.throws(() => empty.progression.skillPurchaseWrites('melee'), { code: 'INSUFFICIENT_POINTS' })
  assert.deepEqual(empty.progression.checkpointState(), before)
  const cappedPoints = Array(16).fill(0)
  cappedPoints[2] = 5
  const capped = fixture({ attributes: allAttributes(20), points: cappedPoints })
  const saved = capped.progression.checkpointState()
  assert.throws(() => capped.progression.skillPurchaseWrites('melee'), { code: 'SKILL_AT_MAX' })
  assert.deepEqual(capped.progression.checkpointState(), saved)
  assert.throws(() => capped.progression.skillPurchaseWrites('picklock' as CharacterSkillId), {
    code: 'INVALID_COMMAND',
  })
})

test('CP saturation is replayed at award time rather than inferred from the final set of purchases', () => {
  const settings = { attributes: allAttributes(20), bank: 56, experience: 1299999, level: 49, questReward: 1 }
  const spendFirst = fixture(settings),
    awardFirst = fixture(settings)
  spendFirst.buy('melee')
  spendFirst.completeQuest()
  awardFirst.completeQuest()
  awardFirst.buy('melee')
  const a = spendFirst.progression.checkpointState()!,
    b = awardFirst.progression.checkpointState()!
  assert.equal(a.level, 50)
  assert.equal(a.experiencePoints, 1300000)
  assert.equal(a.unspentPoints, 56)
  assert.equal(b.unspentPoints, 55)
  assert.deepEqual(a.skills, b.skills)
  assert.throws(() => spendFirst.progression.checkpointCandidate({ ...a, history: b.history }, spendFirst.questRows()))
})

test('technical purchases saturate the raw210 counter while every successful purchase still spends CP', () => {
  for (const technologyPoints of [209, 210]) {
    const f = fixture({ attributes: allAttributes(20), bank: 3, technologyPoints })
    f.buy('repair')
    f.buy('firearms')
    f.buy('melee')
    const saved = f.progression.checkpointState()!
    assert.equal(saved.skills!.technologyPoints, 210)
    assert.equal(saved.unspentPoints, 0)
    assert.equal(saved.skills!.points[12], 1)
    assert.equal(saved.skills!.points[13], 1)
    assert.equal(saved.skills!.points[2], 1)
    assert.throws(() => f.progression.skillPurchaseWrites('pick-locks'), { code: 'INSUFFICIENT_POINTS' })
    assert.deepEqual(f.progression.checkpointCandidate(saved, f.questRows()), saved)
  }
})

test('creation gates spending and racial skill effects stay distinct from raw ranks and technology counters', () => {
  const dwarf = fixture({ creation: true }),
    elf = fixture({ creation: true }),
    human = fixture({ creation: true })
  for (const f of [dwarf, elf, human]) {
    assert.equal(f.progression.creationRequired, true)
    assert.throws(() => f.progression.skillPurchaseWrites('repair'), { code: 'CREATION_REQUIRED' })
    assert.equal(f.progression.state!.unspentPoints, 5)
  }
  dwarf.create(1)
  elf.create(2)
  human.create(0)
  assert.equal(dwarf.progression.state!.skills!.technologyPoints, 0, 'racial tech effect is not a raw base counter')
  for (const f of [dwarf, elf, human]) f.buy('repair')
  assert.deepEqual(
    [dwarf, elf, human].map(f => f.progression.effectiveSkill('repair')),
    [6, 2, 4],
  )
  assert.deepEqual(
    [dwarf, elf, human].map(f => f.progression.state!.skills!.technologyPoints),
    [1, 1, 1],
  )
  assert.deepEqual(
    [dwarf, elf, human].map(f => f.progression.state!.unspentPoints),
    [4, 4, 4],
  )
  dwarf.buy('pick-locks')
  assert.equal(dwarf.progression.effectiveSkill('pick-locks'), 6)
  assert.equal(elf.progression.state!.skills!.points[14], 0)
  assert.equal(human.progression.state!.skills!.points[14], 0)
})

test('creation rejects a nonzero rank baseline instead of spending an invented initial skill allocation', () => {
  const points = Array(16).fill(0)
  points[2] = 1
  assert.throws(() => fixture({ creation: true, points }), /zero-rank creation baseline/)
})

test('authored quest and encounter awards fund skills once and fresh checkpoints replay their exact receipt order', () => {
  const f = fixture({ bank: 0 }),
    fresh = fixture({ bank: 0 })
  assert.throws(() => f.progression.skillPurchaseWrites('melee'), { code: 'INSUFFICIENT_POINTS' })
  f.completeQuest()
  f.buy('melee')
  f.completeEncounter()
  f.buy('repair')
  const saved = f.progression.checkpointState()!
  assert.equal(saved.experiencePoints, 4600)
  assert.equal(saved.level, 3)
  assert.equal(saved.unspentPoints, 0)
  assert.equal(saved.skills!.technologyPoints, 1)
  assert.deepEqual(saved.history, [
    { kind: 'quest', questId: 'fieldwork' },
    { kind: 'skill', skillId: 'melee' },
    { kind: 'encounter', encounterId: 'owned:battle' },
    { kind: 'skill', skillId: 'repair' },
  ])
  assert.throws(() => f.progression.transitionWrites('fieldwork', 'completed'))
  assert.throws(() => f.progression.encounterWrites('owned:battle'))
  const quests = f.questRows(),
    encounters = f.completed
  assert.deepEqual(fresh.progression.checkpointCandidate(saved, quests, encounters), saved)
  const pending = fresh.apply(fresh.progression.checkpointWrites(saved, quests, encounters))
  fresh.setCompletions(true, encounters)
  assert.deepEqual(fresh.progression.checkpointState(), saved)
  pending.rollback()
  fresh.setCompletions(false, [])
  assert.equal(fresh.progression.state!.unspentPoints, 0)
  assert.deepEqual(fresh.progression.state!.skills!.points, Array(16).fill(0))
  assert.throws(() => fixture({ bank: 0 }).progression.checkpointCandidate(saved, quests, []))
})

test('malformed saved skill state and rank history cannot bypass canonical replay', () => {
  const f = fixture()
  f.buy('melee')
  const saved = f.progression.checkpointState()!
  const changes = [
    value => delete value.skills,
    value => (value.skills.points[2] = 2),
    value => (value.skills.technologyPoints = 1),
    value => (value.skills.extra = true),
    value => delete value.skills.points[0],
    value => value.skills.points.push(0),
    value => (value.skills.points[0] = -1),
    value => (value.skills.points[0] = 1.5),
    value => (value.history[0].skillId = 'picklock'),
    value => (value.history[0].skillId = 2),
    value => (value.history[0].pointCost = 0),
    value => value.history.push({ kind: 'skill', skillId: 'melee' }),
    value => (value.history = []),
    value => value.unspentPoints++,
    value => (value.extra = true),
  ]
  for (const change of changes) {
    const value: any = structuredClone(saved)
    change(value)
    assert.throws(() => f.progression.checkpointCandidate(value, f.questRows()))
    assert.deepEqual(f.progression.checkpointState(), saved)
  }
})

test('pending skill writes are detached from live state and a later real ScriptEngine fault rolls every write back', () => {
  const f = fixture(),
    engine = f.engine(),
    state = f.progression.state!,
    history = state.history,
    skills = state.skills,
    before = f.progression.checkpointState(),
    scriptBefore = engine.snapshot()
  const transaction = api.prepareOwnWrites(f.progression.skillPurchaseWrites('firearms'))
  assert.equal(state.unspentPoints, 5)
  assert.equal(state.history === history, true)
  assert.equal(state.skills === skills, true)
  let reached = false
  const pending = engine.prepareDraft(draft => {
    draft.random(1, 100)
    draft.enlist(transaction)
    draft.enlist({
      apply() {
        reached = true
        assert.equal(state.skills!.points[13], 1)
        assert.equal(state.unspentPoints, 4)
        throw new Error('late skill commit failure')
      },
      rollback() {},
    })
  })
  assert.deepEqual(f.progression.checkpointState(), before)
  assert.throws(() => pending.commit(), /late skill commit failure/)
  assert.equal(reached, true)
  assert.equal(f.progression.state === state, true)
  assert.equal(state.history === history, true)
  assert.equal(state.skills === skills, true)
  assert.deepEqual(f.progression.checkpointState(), before)
  assert.deepEqual(engine.snapshot(), scriptBefore)
  const discarded = engine.prepareDraft(draft =>
    draft.enlist(api.prepareOwnWrites(f.progression.skillPurchaseWrites('melee'))),
  )
  discarded.rollback()
  assert.deepEqual(f.progression.checkpointState(), before)
  assert.throws(() => discarded.commit())
})

test('a partial physical skill write failure restores exact old bank, history and skill references', () => {
  const f = fixture(),
    original = f.progression.state!,
    history = original.history,
    skills = original.skills,
    before = f.progression.checkpointState()
  let fail = true
  f.progression.state = new Proxy(original, {
    defineProperty(target, key, descriptor) {
      if (key === 'skills' && fail) {
        fail = false
        throw new Error('owned third skill write failure')
      }
      return Reflect.defineProperty(target, key, descriptor)
    },
  })
  const pending = api.prepareOwnWrites(f.progression.skillPurchaseWrites('repair'))
  assert.throws(() => pending.apply(), /owned third skill write failure/)
  assert.equal(original.history === history, true)
  assert.equal(original.skills === skills, true)
  assert.equal(original.unspentPoints, 5)
  assert.deepEqual(f.progression.checkpointState(), before)
})

test('same-draft original awards preserve prior skill state and roll back jointly with actual receipt and RNG participants', () => {
  const f = fixture()
  f.buy('melee')
  let completed: readonly number[] = []
  f.progression.bindOriginalQuests({ 9: 2100 }, () => completed)
  const engine = f.engine(true),
    before = f.progression.checkpointState(),
    scriptBefore = engine.snapshot(),
    state = f.progression.state!,
    skills = state.skills,
    history = state.history
  const prepare = (lateFault = false) =>
    engine.prepareDraft(draft => {
      const previous = completed,
        next = Object.freeze([9])
      draft.enlist({
        apply() {
          completed = next
        },
        rollback() {
          completed = previous
        },
      })
      draft.random(1, 100)
      f.progression.stageOriginalQuestAwards(draft, [9], [9])
      if (lateFault)
        draft.enlist({
          apply() {
            throw new Error('late original award failure')
          },
          rollback() {},
        })
    })
  assert.throws(() => prepare(true).commit(), /late original award failure/)
  assert.deepEqual(f.progression.checkpointState(), before)
  assert.deepEqual(completed, [])
  assert.deepEqual(engine.snapshot(), scriptBefore)
  assert.equal(state.skills === skills, true)
  assert.equal(state.history === history, true)
  const accepted = prepare()
  accepted.commit()
  assert.equal(state.skills === skills, true)
  assert.equal(state.skills!.points[2], 1)
  assert.equal(state.experiencePoints, 2100)
  assert.equal(state.unspentPoints, 5)
  assert.deepEqual(state.history, [
    { kind: 'skill', skillId: 'melee' },
    { kind: 'original-quest', questId: 9 },
  ])
  accepted.rollback()
  assert.deepEqual(completed, [])
  assert.deepEqual(f.progression.checkpointState(), before)
  assert.equal(state.skills === skills, true)
  assert.equal(state.history === history, true)
})

test('read projections detach rank arrays and live skill tampering is detected before another purchase', () => {
  const f = fixture()
  f.buy('repair')
  const before = f.progression.checkpointState()!,
    exported = f.progression.checkpointState()!,
    stats = f.progression.combatStats()!
  ;(exported.skills!.points as number[])[12] = 5
  ;(stats.skills!.points as number[])[12] = 5
  assert.equal(f.progression.state!.skills!.points[12], 1)
  const draftView = f.progression.stateForDraft()!
  assert.equal(Object.isFrozen(draftView.skills), true)
  assert.equal(Object.isFrozen(draftView.skills!.points), true)
  const genuine = f.progression.state!.skills
  f.progression.state!.skills = { ...genuine!, technologyPoints: 99 }
  assert.throws(() => f.progression.skillPurchaseWrites('melee'), { code: 'PROGRESSION_UNAVAILABLE' })
  f.progression.state!.skills = genuine
  assert.deepEqual(f.progression.checkpointState(), before)
})
module.exports = {}
