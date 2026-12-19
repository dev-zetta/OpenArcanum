// SPDX-License-Identifier: GPL-3.0-or-later
// Owned transport fixtures: validate the private client flow, not Source admission.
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
          "export {default as CharacterSession,readCharacterView} from './client/CharacterSession'",
          "export * from './shared/character/CharacterDisciplines'",
          "export * from './shared/character/CharacterSkills'",
          "export {readPrivateExpertise} from './client/PrivateInventory'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const m = new Module(__filename + '.bundle.cjs', module) as any
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(built.outputFiles[0]!.text, m.filename)
  api = m.exports
})
function view(cp = 5, degrees = Array(8).fill(0), technologyPoints = 0, points = Array(16).fill(0)) {
  const stats = {
      strength: 8,
      dexterity: 8,
      constitution: 8,
      beauty: 8,
      intelligence: 8,
      perception: 8,
      willpower: 8,
      charisma: 8,
    },
    rules = api.parseCharacterSkillsRules({
      format: 'openarcanum-character-skills',
      version: 1,
      profile: 'original-skill-points-v1',
      actorId: '16086.json',
      baseline: { points, technologyPoints },
    })
  return {
    kind: 'character',
    supported: true,
    experiencePoints: 0,
    level: 1,
    unspentPoints: cp,
    nextLevelExperience: 2100,
    attributes: Object.entries(stats).map(([id, value]) => ({
      id,
      label: id,
      value,
      maximum: 20,
      pointCost: 1,
      canIncrease: cp > 0,
      ...(cp ? {} : { reason: 'Not enough Character Points.' }),
    })),
    derived: {
      maxHealth: 30,
      maxFatigue: 30,
      carryWeight: 4000,
      damageBonus: -1,
      armorClassAdjustment: -2,
      speed: 8,
      healRate: 3,
      poisonRecovery: 8,
      reactionModifier: -7,
      maxFollowers: 2,
    },
    skills: api.characterSkillsView(api.initializeCharacterSkills(rules), stats, {
      unspentPoints: cp,
      creationRequired: false,
    }),
    disciplines: api.characterDisciplinesView(degrees, 8, cp),
  }
}
const learned = () => view(4, [0, 1, 0, 0, 0, 0, 0, 0], 1)
const inventory = (value = 0) => ({
  ownerId: '16086.json',
  items: [],
  expertise: { profile: 'original-expertise-v1', values: [0, value, 0, 0, 0, 0, 0, 0] },
})
const ack = (character = learned(), inv: any = inventory(10), revision = 2) => ({
  status: 'completed',
  revision,
  result: { kind: 'learn-discipline', disciplineId: 'chemistry', character, inventory: inv },
})
function deferred() {
  let resolve!: (value: any) => void
  const promise = new Promise<any>(r => (resolve = r))
  return { promise, resolve }
}
function fixture(initial = view()) {
  const calls: any[] = [],
    c: any = {
      stopped: false,
      ready: true,
      player: { id: '0' },
      characterRequest: null,
      characterState: null,
      authorityState: { revision: 1, mutationRevision: 1, scriptEpoch: 1, mapId: 'owned', creationRequired: false },
      inventoryState: { status: 'ready', known: true, ...inventory(), message: 'Inventory loaded.' },
      events: { emit() {} },
      invalidateConversation() {},
      clearContainerInspection() {},
      authority: {
        nextId: 11,
        async learnDiscipline(...args: any[]) {
          calls.push(['learn', ...args])
          return ack()
        },
        async character() {
          calls.push(['character'])
          return { status: 'completed', revision: 2, result: learned() }
        },
      },
      assertAuthorityCommandReady() {
        if (c.stopped || !c.ready) throw Error('Stopped')
        if (c.characterRequest) throw Object.assign(Error('Busy'), { code: 'BUSY' })
      },
      readPrivateInventory(raw: any, revision: number) {
        if (!raw || raw.ownerId !== '16086.json' || !Array.isArray(raw.items)) throw Error('Invalid private inventory')
        return { status: 'ready', known: true, ...raw, expertise: api.readPrivateExpertise(raw.expertise), revision }
      },
      setInventoryState(state: any) {
        c.inventoryState = state
      },
      invalidateInventory() {
        calls.push(['invalidate'])
        c.inventoryState = { status: 'pending', known: false, items: [] }
      },
      async refreshInventory() {
        calls.push(['inventory'])
        c.setInventoryState(c.readPrivateInventory(inventory(10), 2))
        return c.inventoryState
      },
    }
  const session = new api.CharacterSession(c)
  session.apply(initial, 1)
  return { c, session, calls }
}
test('private discipline views are detached and require the matching skill profile and canonical current gates', () => {
  const original = view(),
    parsed = api.readCharacterView(original)
  assert.equal(parsed.disciplines.rows.length, 8)
  assert.equal(parsed.disciplines === original.disciplines, false)
  const missing: any = { ...original }
  delete missing.skills
  assert.throws(() => api.readCharacterView(missing))
  for (const alter of [
    (v: any) => v.disciplines.rows.pop(),
    (v: any) => (v.disciplines.rows[0].nativeId = 1),
    (v: any) => (v.disciplines.rows[0].canIncrease = false),
    (v: any) => (v.disciplines.rows[0].degree = 1),
  ]) {
    const bad = structuredClone(original)
    alter(bad)
    assert.throws(() => api.readCharacterView(bad))
  }
})
test('learning waits for one private ACK, accepts its preceding commit, and applies degree CP TP and expertise together', async () => {
  const f = fixture(),
    pending = deferred()
  f.c.authority.learnDiscipline = (...args: any[]) => {
    f.calls.push(['learn', ...args])
    return pending.promise
  }
  const buying = f.session.learnDiscipline('chemistry')
  assert.deepEqual(f.calls, [['learn', '0', 'chemistry', 1]])
  assert.equal(f.c.characterState.status, 'pending')
  assert.equal(f.c.characterState.disciplines, undefined)
  await assert.rejects(f.session.learnDiscipline('chemistry'), { code: 'BUSY' })
  f.c.authorityState.revision = f.c.authorityState.mutationRevision = 2
  f.session.observe(f.c.authorityState, { lastCommand: { type: 'learn-discipline', id: 11, status: 'completed' } })
  assert.equal(f.c.characterState.status, 'pending')
  pending.resolve(ack())
  await buying
  assert.equal(f.c.characterState.disciplines.rows[1].degree, 1)
  assert.equal(f.c.characterState.unspentPoints, 4)
  assert.equal(f.c.characterState.skills.technologyPoints, 1)
  assert.equal(f.c.inventoryState.expertise.values[1], 10)
  assert.equal(f.c.characterRequest, null)
})
test('a lost learning ACK refetches character and expertise once without replaying the purchase', async () => {
  const f = fixture()
  f.c.authority.learnDiscipline = async () => {
    f.calls.push(['learn'])
    throw Error('ACK lost')
  }
  await assert.rejects(f.session.learnDiscipline('chemistry'), /ACK lost/)
  assert.deepEqual(f.calls, [['learn'], ['invalidate'], ['character'], ['inventory']])
  assert.equal(f.c.characterState.disciplines.rows[1].degree, 1)
  assert.equal(f.c.inventoryState.expertise.values[1], 10)
})
test('inconsistent degree CP TP rank and inventory acknowledgements reject before a single safe recovery read', async () => {
  const altered = [
    view(5, [0, 1, 0, 0, 0, 0, 0, 0], 1),
    view(4, [0, 1, 0, 0, 0, 0, 0, 0], 0),
    view(4, Array(8).fill(0), 1),
    view(4, [1, 1, 0, 0, 0, 0, 0, 0], 1),
    view(4, [0, 1, 0, 0, 0, 0, 0, 0], 1, [0, 0, 1, ...Array(13).fill(0)]),
  ]
  for (const character of altered) {
    const f = fixture()
    f.c.authority.learnDiscipline = async () => {
      f.calls.push(['learn'])
      return ack(character)
    }
    await assert.rejects(f.session.learnDiscipline('chemistry'), /inconsistent|invalid/i)
    assert.deepEqual(f.calls, [['learn'], ['invalidate'], ['character'], ['inventory']])
    assert.equal(f.c.characterState.unspentPoints, 4)
  }
  for (const inv of [undefined, { ownerId: 'other', items: [] }, { ...inventory(10), items: [{ id: 'extra' }] }]) {
    const f = fixture()
    f.c.authority.learnDiscipline = async () => ({ ...ack(), result: { ...ack().result, inventory: inv } })
    await assert.rejects(f.session.learnDiscipline('chemistry'), /invalid|changed|Invalid/i)
    assert.equal(f.calls.filter(r => r[0] === 'character').length, 1)
  }
})
test('unavailable unknown and stale discipline choices never reach transport', async () => {
  for (const initial of [view(0), view(3, [0, 2, 0, 0, 0, 0, 0, 0], 2)]) {
    const f = fixture(initial)
    await assert.rejects(f.session.learnDiscipline('chemistry'))
    assert.deepEqual(f.calls, [])
  }
  const f = fixture()
  await assert.rejects(f.session.learnDiscipline('unknown'))
  assert.deepEqual(f.calls, [])
  f.c.authorityState.mutationRevision = 2
  f.session.observe(f.c.authorityState, { lastCommand: { id: 99, type: 'learn-discipline', status: 'completed' } })
  await assert.rejects(f.session.learnDiscipline('chemistry'), { code: 'DISCIPLINES_UNAVAILABLE' })
  assert.deepEqual(f.calls, [])
})
test('load cancellation and teardown discard late learned values without starting recovery requests', async () => {
  for (const stopped of [false, true]) {
    const f = fixture(),
      pending = deferred()
    f.c.authority.learnDiscipline = () => pending.promise
    const buying = f.session.learnDiscipline('chemistry')
    if (stopped) {
      f.c.stopped = true
      f.c.ready = false
    } else f.c.characterRequest = null
    pending.resolve(ack())
    await assert.rejects(buying, { code: 'CHARACTER_SUPERSEDED' })
    assert.deepEqual(f.calls, [])
    assert.equal(f.c.inventoryState.expertise.values[1], 0)
  }
})
