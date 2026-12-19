const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const Module = require('node:module') as typeof import('node:module')
const path = require('node:path') as typeof import('node:path')

let CharacterSession,
  ConversationSession,
  readCharacterView,
  parseCharacterSkillsRules,
  initializeCharacterSkills,
  characterSkillsView
before(async () => {
  const { build } = await import('esbuild')
  const root = path.resolve(__dirname, '../../..'),
    filename = path.join(__dirname, 'character-skills-client-bundle.cjs')
  const output = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
    export {default as CharacterSession, readCharacterView} from './@openarcanum/agate/src/client/CharacterSession';
    export {default as ConversationSession} from './@openarcanum/agate/src/client/ConversationSession';
    export {parseCharacterSkillsRules, initializeCharacterSkills, characterSkillsView} from './@openarcanum/agate/src/shared/character/CharacterSkills';
  `,
      resolveDir: root,
      sourcefile: 'character-skills-client-entry.ts',
    },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
  })
  const compiled = new Module(filename, module)
  compiled.filename = filename
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0].text, filename)
  ;({
    CharacterSession,
    ConversationSession,
    readCharacterView,
    parseCharacterSkillsRules,
    initializeCharacterSkills,
    characterSkillsView,
  } = compiled.exports)
})

const ids = ['strength', 'dexterity', 'constitution', 'beauty', 'intelligence', 'perception', 'willpower', 'charisma']
const attributes = () => Object.fromEntries(ids.map(id => [id, 8]))
const derived = () => ({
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
})
function view({
  points = Array(16).fill(0),
  technologyPoints = 0,
  unspentPoints = 5,
  stats = attributes(),
  creationRequired = false,
} = {}) {
  const rules = parseCharacterSkillsRules({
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
    unspentPoints,
    nextLevelExperience: 2100,
    attributes: ids.map(id => ({
      id,
      label: id[0].toUpperCase() + id.slice(1),
      value: stats[id],
      maximum: 20,
      pointCost: 1,
      canIncrease: unspentPoints > 0 && stats[id] < 20,
      ...(unspentPoints === 0 ? { reason: 'Not enough Character Points.' } : {}),
    })),
    derived: derived(),
    skills: characterSkillsView(initializeCharacterSkills(rules), stats, { unspentPoints, creationRequired }),
  }
}
function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
function fixture(initial = view()) {
  const calls: { kind: string; args: unknown[] }[] = [],
    events: unknown[] = []
  const client = {
    stopped: false,
    ready: true,
    player: { id: '0' },
    characterState: null,
    characterRequest: null,
    authorityState: { revision: 1, mutationRevision: 1, scriptEpoch: 1, mapId: 'owned', creationRequired: false },
    inventoryState: null,
    events: {
      emit(name, value) {
        events.push({ name, value })
      },
    },
    authority: {
      nextId: 11,
      async character(actorId) {
        calls.push({ kind: 'read', args: [actorId] })
        return { status: 'completed', revision: 1, result: initial }
      },
      async buySkill(actorId, skillId, revision): Promise<unknown> {
        calls.push({ kind: 'skill', args: [actorId, skillId, revision] })
        throw new Error('No purchase response supplied')
      },
      async buyAttribute(actorId, statId, revision): Promise<unknown> {
        calls.push({ kind: 'attribute', args: [actorId, statId, revision] })
        throw new Error('No purchase response supplied')
      },
    },
    assertAuthorityCommandReady() {
      if (client.stopped || !client.ready) throw Object.assign(new Error('Stopped'), { code: 'NOT_READY' })
      if (client.characterRequest) throw Object.assign(new Error('Busy'), { code: 'BUSY' })
      if (client.authorityState.creationRequired)
        throw Object.assign(new Error('Create a character'), { code: 'CREATION_REQUIRED' })
    },
    invalidateConversation() {},
    clearContainerInspection() {},
  }
  const session = new CharacterSession(client)
  session.apply(initial, 1)
  return { client, session, calls, events }
}
const bought = (skillIndex: number, options = {}) => {
  const points = Array(16).fill(0)
  points[skillIndex] = 1
  return view({ points, unspentPoints: 4, ...options })
}
const ack = (skillId, character, revision = 2) => ({
  status: 'completed',
  revision,
  result: { kind: 'buy-skill', skillId, character },
})

test('optional skill views preserve legacy characters and strictly validate all sixteen detached rows', () => {
  const original = view(),
    legacy = { ...original }
  delete legacy.skills
  assert.equal(readCharacterView(legacy).skills, undefined)
  const wire = structuredClone(original),
    parsed = readCharacterView(wire)
  assert.equal(parsed.skills.rows.length, 16)
  assert.equal(parsed.skills === wire.skills, false)
  wire.skills.rows[2].points = 5
  assert.equal(parsed.skills.rows[2].points, 0)
  for (const change of [
    value => {
      value.skills.rows.pop()
    },
    value => {
      value.skills.rows[1].id = 'melee'
    },
    value => {
      value.skills.rows[2].value = 20
    },
    value => {
      value.skills.rows[2].keyStatValue++
    },
    value => {
      value.skills.rows[2].pointCost = 0
    },
    value => {
      value.skills.extra = true
    },
  ] as const) {
    const malformed = structuredClone(original)
    change(malformed)
    assert.throws(() => readCharacterView(malformed), { code: 'INVALID_CHARACTER_SKILLS' })
  }
})

test('skill purchase waits for one private ACK and accepts its public commit before that acknowledgement', async () => {
  const f = fixture(),
    pending = deferred<unknown>()
  // Pause/save/resume advance the world mutation floor without changing this
  // private character view. Spend against the current world revision anyway.
  f.client.authorityState.revision = f.client.authorityState.mutationRevision = 7
  f.client.authority.buySkill = (actor, skill, revision) => {
    f.calls.push({ kind: 'skill', args: [actor, skill, revision] })
    return pending.promise
  }
  const buying = f.session.buySkill('melee')
  assert.deepEqual(f.calls, [{ kind: 'skill', args: ['0', 'melee', 7] }])
  assert.equal(f.client.characterState.status, 'pending')
  assert.equal(f.client.characterState.skills, undefined, 'no optimistic rank or balance')
  await assert.rejects(f.session.buySkill('melee'), { code: 'BUSY' })
  f.client.authorityState.revision = f.client.authorityState.mutationRevision = 8
  f.session.observe(f.client.authorityState, { lastCommand: { id: 11, type: 'buy-skill', status: 'completed' } })
  assert.equal(f.client.characterState.status, 'pending')
  pending.resolve(ack('melee', bought(2), 8))
  await buying
  assert.equal(f.client.characterState.unspentPoints, 4)
  assert.equal(f.client.characterState.skills.rows[2].points, 1)
  assert.equal(f.client.characterState.revision, 8)
  assert.equal(f.client.characterRequest, null)
  assert.equal(f.calls.length, 1)
})

test('tech purchases verify the raw technology counter increment and its native upper clamp', async () => {
  for (const technologyPoints of [0, 210]) {
    const f = fixture(view({ technologyPoints }))
    f.client.authority.buySkill = async () =>
      ack('firearms', bought(13, { technologyPoints: Math.min(210, technologyPoints + 1) }))
    await f.session.buySkill('firearms')
    assert.equal(f.client.characterState.skills.technologyPoints, Math.min(210, technologyPoints + 1))
    assert.equal(f.client.characterState.skills.rows[13].points, 1)
  }
})

test('lost skill ACK reads committed state once and never retries the spending intention', async () => {
  const f = fixture()
  let purchases = 0,
    reads = 0
  f.client.authority.buySkill = async () => {
    purchases++
    throw new Error('ACK lost after commit')
  }
  f.client.authority.character = async () => {
    reads++
    return { status: 'completed', revision: 2, result: bought(2) }
  }
  await assert.rejects(f.session.buySkill('melee'), /ACK lost/)
  assert.equal(purchases, 1)
  assert.equal(reads, 1)
  assert.equal(f.client.characterState.status, 'ready')
  assert.equal(f.client.characterState.unspentPoints, 4)
  assert.equal(f.client.characterState.skills.rows[2].points, 1)
})

test('inconsistent skill balances, other ranks and technology counters are rejected before a single safe reread', async () => {
  for (const character of [
    bought(2, { unspentPoints: 5 }),
    view({ unspentPoints: 4 }),
    bought(2, { technologyPoints: 1 }),
    bought(13, { technologyPoints: 1 }),
    { ...bought(2), derived: { ...derived(), damageBonus: 0 } },
  ]) {
    const f = fixture()
    let reads = 0,
      purchases = 0
    f.client.authority.buySkill = async () => {
      purchases++
      return ack('melee', character)
    }
    f.client.authority.character = async () => {
      reads++
      return { status: 'completed', revision: 2, result: view() }
    }
    await assert.rejects(f.session.buySkill('melee'), /invalid|inconsistent/i)
    assert.equal(purchases, 1)
    assert.equal(reads, 1)
    assert.equal(f.client.characterState.skills.rows[2].points, 0)
    assert.equal(f.client.characterState.unspentPoints, 5)
  }
})

test('unsupported, unavailable, unknown and stale skill choices never reach transport', async () => {
  const f = fixture()
  await assert.rejects(f.session.buySkill('unknown'), { code: 'INVALID_SKILL' })
  f.client.authorityState.revision = f.client.authorityState.mutationRevision = 2
  f.session.observe(f.client.authorityState, { lastCommand: { id: 99, type: 'buy-skill', status: 'completed' } })
  await assert.rejects(f.session.buySkill('melee'), { code: 'SKILLS_UNAVAILABLE' })
  f.session.apply(view({ unspentPoints: 0 }), 2)
  await assert.rejects(f.session.buySkill('melee'), { code: 'SKILL_UNAVAILABLE' })
  const legacy = { ...view() }
  delete legacy.skills
  f.session.apply(legacy, 2)
  await assert.rejects(f.session.buySkill('melee'), { code: 'SKILLS_UNAVAILABLE' })
  assert.deepEqual(f.calls, [])
})

test('superseded and stopped requests cannot apply late ranks or start a recovery read', async () => {
  for (const stop of [false, true]) {
    const f = fixture(),
      pending = deferred<unknown>()
    let reads = 0
    f.client.authority.buySkill = () => pending.promise
    f.client.authority.character = async () => {
      reads++
      throw new Error('No late recovery read')
    }
    const buying = f.session.buySkill('melee')
    if (stop) f.client.stopped = true
    else f.client.characterRequest = null
    pending.resolve(ack('melee', bought(2)))
    await assert.rejects(buying, /stopped|superseded/i)
    assert.equal(reads, 0)
    assert.equal(f.client.characterState.skills, undefined)
  }
})

test('attribute purchases retain skill ranks and revalidate key-stat caps against the new attribute values', async () => {
  const points = Array(16).fill(0)
  points[2] = 2
  const initial = view({ points }),
    f = fixture(initial)
  const nextStats = { ...attributes(), dexterity: 9 },
    after = view({ points, stats: nextStats, unspentPoints: 4 })
  f.client.authority.buyAttribute = async () => ({
    status: 'completed',
    revision: 2,
    result: { kind: 'buy-attribute', statId: 'dexterity', character: after },
  })
  await f.session.buy('dexterity')
  assert.equal(f.client.characterState.skills.rows[2].points, 2)
  const skill = f.client.characterState.skills.rows.find(row => row.keyStat === 'dexterity')
  assert.ok(skill)
  assert.equal(skill.keyStatValue, 9)
  assert.equal(f.client.characterState.skills.technologyPoints, 0)
})

test('attribute ACK cannot erase or secretly purchase an opted skill profile', async () => {
  for (const remove of [false, true]) {
    const f = fixture(),
      points = Array(16).fill(0)
    points[2] = remove ? 0 : 1
    const after = view({ points, stats: { ...attributes(), dexterity: 9 }, unspentPoints: 4 })
    if (remove) delete after.skills
    let reads = 0
    f.client.authority.buyAttribute = async () => ({
      status: 'completed',
      revision: 2,
      result: { kind: 'buy-attribute', statId: 'dexterity', character: after },
    })
    f.client.authority.character = async () => {
      reads++
      return { status: 'completed', revision: 2, result: view() }
    }
    await assert.rejects(f.session.buy('dexterity'), /inconsistent/i)
    assert.equal(reads, 1)
    assert.equal(f.client.characterState.skills.rows[2].points, 0)
  }
})

test('precreation skill rows use the published creation gate rather than guessing from disabled rows', () => {
  const f = fixture()
  f.client.authorityState.creationRequired = true
  f.session.apply(view({ creationRequired: true }), 1)
  assert.equal(
    f.client.characterState.skills.rows.every(row => row.canIncrease === false),
    true,
  )
  assert.throws(() => readCharacterView(view({ creationRequired: true }), false), { code: 'INVALID_CHARACTER_SKILLS' })
})

const trainingView = (character: any, tiers = Array(12).fill(0)): any => ({
  ...character,
  skills: { ...character.skills, basicTraining: { profile: 'original-basic-training-v1', tiers: [...tiers] } },
})

test('private character training is detached and retained by valid attribute and skill acknowledgements', async () => {
  const tiers = Array.from({ length: 12 }, (_, index) => index % 4),
    wire = trainingView(view(), tiers),
    f = fixture(wire)
  assert.deepEqual(f.client.characterState.skills.basicTraining.tiers, tiers)
  assert.equal(f.client.characterState.skills.basicTraining === wire.skills.basicTraining, false)
  assert.equal(f.client.characterState.skills.basicTraining.tiers === wire.skills.basicTraining.tiers, false)
  wire.skills.basicTraining.tiers[10] = 3
  assert.equal(f.client.characterState.skills.basicTraining.tiers[10], 2)
  f.client.authority.buySkill = async () => ack('melee', trainingView(bought(2), tiers))
  await f.session.buySkill('melee')
  assert.deepEqual(f.client.characterState.skills.basicTraining.tiers, tiers)
  const stats = { ...attributes(), dexterity: 9 },
    points = Array(16).fill(0)
  points[2] = 1
  f.client.authorityState.revision = f.client.authorityState.mutationRevision = 2
  f.client.authority.buyAttribute = async () => ({
    status: 'completed',
    revision: 3,
    result: {
      kind: 'buy-attribute',
      statId: 'dexterity',
      character: trainingView(view({ points, stats, unspentPoints: 3 }), tiers),
    },
  })
  await f.session.buy('dexterity')
  assert.deepEqual(f.client.characterState.skills.basicTraining.tiers, tiers)
  assert.equal(f.client.characterState.skills.rows[2].points, 1)
})

test('ordinary Character Point acknowledgements cannot change add or erase private training tiers', async () => {
  for (const action of ['skill', 'attribute'] as const)
    for (const mutation of ['change', 'add', 'remove'] as const) {
      const initial = mutation === 'add' ? view() : trainingView(view()),
        f = fixture(initial),
        after = action === 'skill' ? bought(2) : view({ stats: { ...attributes(), dexterity: 9 }, unspentPoints: 4 })
      if (mutation !== 'remove') {
        const tiers = Array(12).fill(0)
        if (mutation === 'change') tiers[10] = 1
        Object.assign(after, trainingView(after, tiers))
      }
      let purchases = 0,
        reads = 0
      f.client.authority.character = async () => {
        reads++
        return { status: 'completed', revision: 2, result: initial }
      }
      if (action === 'skill')
        f.client.authority.buySkill = async () => {
          purchases++
          return ack('melee', after)
        }
      else
        f.client.authority.buyAttribute = async () => {
          purchases++
          return {
            status: 'completed',
            revision: 2,
            result: { kind: 'buy-attribute', statId: 'dexterity', character: after },
          }
        }
      await assert.rejects(
        action === 'skill' ? f.session.buySkill('melee') : f.session.buy('dexterity'),
        /inconsistent/i,
      )
      assert.equal(purchases, 1)
      assert.equal(reads, 1, 'uncertain ACK permits one private reread, no retry')
      assert.equal(f.client.characterState.unspentPoints, 5)
      assert.equal(f.client.characterState.skills.rows[2].points, 0)
      assert.equal(f.client.characterState.skills.basicTraining === undefined, mutation === 'add')
      if (mutation !== 'add') assert.deepEqual(f.client.characterState.skills.basicTraining.tiers, Array(12).fill(0))
    }
})

test('a current Source dialogue reply updates private training only from its accepted character acknowledgement', async () => {
  const points = Array(16).fill(0)
  points[10] = 1
  const initial = trainingView(view({ points, unspentPoints: 4 })),
    f = fixture(initial),
    client: any = f.client,
    target = 'Arcanum1-024-fixed/Sector/1314/1409/Npc/generated-owned-gaylin.json',
    session = new ConversationSession(client),
    page = (character: any, revision = 1, nodeId = 'service:payment') => ({
      status: 'completed',
      revision,
      result: {
        kind: 'conversation',
        targetId: target,
        closed: false,
        conversationId: 'owned-private-turn',
        nodeId,
        speaker: 'Gaylin',
        text: 'Owned source service response',
        options: [{ id: 'yes', text: 'Owned response' }],
        journal: { entries: [] },
        character,
      },
    })
  Object.assign(client, {
    conversationState: null,
    journalState: null,
    conversationRequest: null,
    journalRequest: null,
    getCharacterSession: () => f.session,
  })
  session.accept(page(initial), target, 1)
  const pending = deferred<unknown>()
  let replies = 0
  client.authority.reply = (actorId, targetId, conversationId, optionId, revision) => {
    replies++
    assert.deepEqual(
      [actorId, targetId, conversationId, optionId, revision],
      ['0', target, 'owned-private-turn', 'yes', 1],
    )
    return pending.promise
  }
  const replying = session.reply('yes')
  assert.equal(client.characterState.skills.basicTraining.tiers[10], 0, 'pending reply cannot predict training')
  client.authorityState.revision = client.authorityState.mutationRevision = 2
  f.session.observe(client.authorityState, { lastCommand: { id: 11, type: 'reply', status: 'completed' } })
  const tiers = Array(12).fill(0)
  tiers[10] = 1
  const accepted = trainingView(view({ points, unspentPoints: 4 }), tiers)
  pending.resolve(page(accepted, 2, 'service:acknowledgement'))
  await replying
  assert.equal(replies, 1)
  assert.equal(client.characterState.skills.basicTraining.tiers[10], 1)
  assert.equal(client.characterState.skills.rows[10].points, 1)
  assert.equal(client.characterState.unspentPoints, 4)
  assert.equal(client.characterState.skills.basicTraining.tiers === accepted.skills.basicTraining.tiers, false)
  accepted.skills.basicTraining.tiers[10] = 0
  assert.equal(client.characterState.skills.basicTraining.tiers[10], 1)
  assert.throws(() => session.accept(page(initial, 1), target, 1), /superseded/i)
  assert.equal(client.characterState.skills.basicTraining.tiers[10], 1, 'late old reply cannot restore old training')
})
