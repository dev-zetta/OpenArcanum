// SPDX-License-Identifier: GPL-3.0-or-later
// Owned ledger/port fixtures. These do not grant retail Source authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(p: string): string[] }
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..'),
    built = await build({
      stdin: {
        contents: [
          "export * from './shared/character/CharacterDisciplines'",
          "export * from './shared/character/CharacterSkills'",
          "export * from './shared/character/OriginalTechnicalLearning'",
          "export * from './shared/character/OriginalTechnicalExpertise'",
          "export {default as Progression} from './server/authority/CharacterProgression'",
          "export {default as Engine} from './shared/scripting/ScriptEngine'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const m = new Module(__filename + '.bundle.cjs', module) as any
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(built.outputFiles[0]!.text, m.filename)
  api = m.exports
})
const rules = () => ({
  format: 'openarcanum-technical-disciplines',
  version: 1,
  profile: 'original-source-pc16086-technical-disciplines-v1',
  actorId: '16086.json',
  baseline: Array(8).fill(0),
})
function ledger(intelligence = 19, bank = 56, technology = 0) {
  const actor = {
      id: '0',
      sourcePath: '16086.json',
      base: { type: 'Pc', prototype: 16086 },
      critter: { progressionSupported: true },
    },
    attributes = {
      strength: 8,
      dexterity: 8,
      constitution: 8,
      beauty: 8,
      intelligence,
      perception: 8,
      willpower: 8,
      charisma: 8,
    },
    skills = api.parseCharacterSkillsRules({
      format: 'openarcanum-character-skills',
      version: 1,
      profile: 'original-skill-points-v1',
      actorId: '16086.json',
      baseline: { points: Array(16).fill(0), technologyPoints: technology },
    }),
    progression = new api.Progression(
      actor,
      {
        version: 2,
        profile: 'neutral-human',
        actorId: '16086.json',
        baseline: { experiencePoints: 0, level: 1, unspentPoints: bank, attributes },
      },
      null,
      skills,
      api.parseCharacterDisciplinesRules(rules()),
    )
  progression.bindQuests(new Map([['owned:quest', { definition: { rewardExperience: 2100 }, status: 'absent' }]]))
  const engine = new api.Engine({
    host: {
      getObject: (id: string) => (id === '0' ? { id, type: 'Pc' } : null),
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft: (d: any) => progression.finalizeDraft(d),
    },
    resolver: { contentIdentity: 'owned-tech-ledger-v1', resolve: () => undefined },
    seed: 1,
  })
  return { progression, engine }
}
test('discipline rules capture eight stable native cells and reject forged/accessor data before callbacks', () => {
  const input = rules(),
    captured = api.parseCharacterDisciplinesRules(input)
  input.baseline[0] = 7
  assert.equal(captured.baseline[0], 0)
  api.assertCharacterDisciplinesRules(captured)
  assert.throws(() => api.assertCharacterDisciplinesRules(structuredClone(captured)))
  assert.equal(api.parseCharacterDisciplinesRules(null), null)
  let traps = 0
  const proxy = new Proxy(rules(), {
    ownKeys() {
      traps++
      throw Error('trap')
    },
  })
  assert.throws(() => api.parseCharacterDisciplinesRules(proxy))
  assert.equal(traps, 0)
  const value = rules()
  Object.defineProperty(value, 'baseline', {
    enumerable: true,
    get() {
      traps++
      return []
    },
  })
  assert.throws(() => api.parseCharacterDisciplinesRules(value))
  assert.equal(traps, 0)
  const sparse = Array(8).fill(0)
  delete sparse[3]
  assert.throws(() => api.readTechnicalDegrees(sparse))
  for (const v of [[], Array(9).fill(0), [8, 0, 0, 0, 0, 0, 0, 0], [-1, 0, 0, 0, 0, 0, 0, 0]])
    assert.throws(() => api.readTechnicalDegrees(v))
  assert.deepEqual(
    api.TECHNICAL_DISCIPLINES.map((r: any) => r.nativeId),
    [0, 1, 2, 3, 4, 5, 6, 7],
  )
})
test('all eight disciplines enforce each native Intelligence threshold and sequential maximum degree', () => {
  const thresholds = [5, 8, 11, 13, 15, 17, 19],
    expertise = [10, 20, 35, 50, 65, 80, 100]
  for (const row of api.TECHNICAL_DISCIPLINES) {
    let degrees = Array(8).fill(0)
    for (let degree = 1; degree <= 7; degree++) {
      assert.throws(() => api.increaseTechnicalDegree(degrees, row.id, thresholds[degree - 1]! - 1), {
        code: 'DISCIPLINE_INTELLIGENCE',
      })
      degrees = api.increaseTechnicalDegree(degrees, row.id, thresholds[degree - 1]!)
      assert.equal(degrees[row.nativeId], degree)
      assert.equal(
        api.originalTechnicalExpertise(
          row.nativeId,
          (i: number) => degrees[i],
          () => thresholds[degree - 1],
          () => [],
        ),
        expertise[degree - 1],
      )
    }
    assert.throws(() => api.increaseTechnicalDegree(degrees, row.id, 20), { code: 'DISCIPLINE_AT_MAX' })
  }
})
test('56 learned degrees consume the shared CP bank and add one raw Technology Point per purchase', () => {
  for (const technology of [0, 210]) {
    const f = ledger(19, 56, technology),
      history = api.TECHNICAL_DISCIPLINES.flatMap((r: any) =>
        Array.from({ length: 7 }, () => ({ kind: 'discipline', disciplineId: r.id })),
      ),
      state = f.progression.expected([{ id: 'owned:quest', status: 'absent' }], history)
    assert.equal(state.unspentPoints, 0)
    assert.deepEqual(state.disciplines, Array(8).fill(7))
    assert.equal(state.skills.technologyPoints, Math.min(210, technology + 56))
    assert.deepEqual(state.skills.points, Array(16).fill(0))
    f.engine.dispose()
  }
})
test('ordered XP, Intelligence, skills and degrees replay one budget and reject forged final balances', () => {
  const f = ledger(8, 5),
    history: any[] = [
      { kind: 'discipline', disciplineId: 'chemistry' },
      { kind: 'discipline', disciplineId: 'chemistry' },
      ...Array.from({ length: 3 }, () => ({ kind: 'attribute', statId: 'intelligence' })),
      { kind: 'quest', questId: 'owned:quest' },
      { kind: 'discipline', disciplineId: 'chemistry' },
    ],
    quests = [{ id: 'owned:quest', status: 'completed' }]
  const state = f.progression.expected(quests, history)
  assert.equal(state.level, 2)
  assert.equal(state.unspentPoints, 0)
  assert.equal(state.disciplines[1], 3)
  assert.equal(state.skills.technologyPoints, 3)
  const wrong = structuredClone(state)
  wrong.unspentPoints++
  assert.throws(() => f.progression.checkpointCandidate(wrong, quests))
  const changed = structuredClone(state)
  changed.disciplines[1] = 4
  assert.throws(() => f.progression.checkpointCandidate(changed, quests))
  assert.throws(() => f.progression.expected(quests, [history[0], history[1], history[6], ...history.slice(2, 6)]))
  const mixed = ledger(),
    mixedState = mixed.progression.expected(
      [{ id: 'owned:quest', status: 'absent' }],
      [
        { kind: 'skill', skillId: 'firearms' },
        { kind: 'discipline', disciplineId: 'herbology' },
        { kind: 'skill', skillId: 'melee' },
      ],
    )
  assert.equal(mixedState.unspentPoints, 53)
  assert.equal(mixedState.skills.technologyPoints, 2)
  f.engine.dispose()
  mixed.engine.dispose()
})
test('actual ScriptEngine draft shares staged degree reads and rolls back late faults and committed undo', () => {
  const f = ledger(),
    before = f.progression.checkpointState()
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        f.progression.stageDisciplinePurchase(draft, 'herbology')
        assert.equal(f.progression.stateForDraft(draft).disciplines[0], 1)
        throw Error('owned late learning fault')
      }),
    /owned late learning fault/,
  )
  assert.deepEqual(f.progression.checkpointState(), before)
  const tx = f.engine.prepareDraft((draft: any) => {
    f.progression.stageDisciplinePurchase(draft, 'herbology')
    f.progression.stageDisciplinePurchase(draft, 'herbology')
    f.progression.stageSkillPurchase(draft, 'repair')
  })
  tx.commit()
  assert.equal(f.progression.state.unspentPoints, 53)
  assert.equal(f.progression.state.skills.technologyPoints, 3)
  assert.equal(f.progression.state.disciplines[0], 2)
  tx.rollback()
  assert.deepEqual(f.progression.checkpointState(), before)
  f.engine.dispose()
})
test('native465530 reads later slots afresh and performs light, Wield Off, Wield On within each refresh mode', () => {
  const slots = new Map([
      [1000, 'first'],
      [1002, 'earlier'],
    ]),
    events: unknown[] = [],
    reads: number[] = []
  let mode = false
  api.refreshOriginalTechnicalEquipment({
    worn(slot: number) {
      reads.push(slot)
      return slots.get(slot) ?? null
    },
    withRefresh(body: () => void) {
      assert.equal(mode, false)
      mode = true
      events.push('begin')
      try {
        return body()
      } finally {
        events.push('end')
        mode = false
      }
    },
    refreshLight(id: string) {
      assert.equal(mode, true)
      events.push(['light', id])
    },
    wield(id: string, point: number) {
      assert.equal(mode, true)
      events.push([point, id])
      if (id === 'first' && point === 25) slots.set(1002, 'changed')
    },
  })
  assert.deepEqual(reads, [1000, 1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008])
  assert.deepEqual(events, [
    'begin',
    ['light', 'first'],
    [25, 'first'],
    [24, 'first'],
    'end',
    'begin',
    ['light', 'changed'],
    [25, 'changed'],
    [24, 'changed'],
    'end',
  ])
  assert.equal(mode, false)
})
test('discipline views derive their price and gates from the current budget and reject conflicting wire rows', () => {
  const view = api.characterDisciplinesView(Array(8).fill(0), 8, 5)
  assert.deepEqual(api.readCharacterDisciplinesView(view, 8, 5), view)
  for (const change of [
    (v: any) => (v.rows[0].nativeId = 1),
    (v: any) => (v.rows[0].pointCost = 0),
    (v: any) => (v.rows[0].canIncrease = false),
    (v: any) => (v.rows[0].nextIntelligence = 0),
  ]) {
    const bad = structuredClone(view)
    change(bad)
    assert.throws(() => api.readCharacterDisciplinesView(bad, 8, 5))
  }
  assert.equal(
    api.characterDisciplinesView(Array(8).fill(0), 8, 0).rows.every((r: any) => !r.canIncrease),
    true,
  )
})
