// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
import type { CreationBuild } from '../src/shared/character/CharacterCreation'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const content = require('../../../examples/creation-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let api: {
  CHECKPOINT_SCHEMA_VERSION: number
  createAuthorityServer: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
}
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: "export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './server/authority/AuthorityServer'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'creation-authority-tests.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const allocation = (changes = {}) => ({
  strength: 0,
  dexterity: 0,
  constitution: 0,
  beauty: 0,
  intelligence: 0,
  perception: 0,
  willpower: 0,
  charisma: 0,
  ...changes,
})
const draft = (race = 0, gender: 0 | 1 = 1, changes = {}): CreationBuild => ({
  name: 'Ada',
  race,
  gender,
  portraitId: `Owned-${race}-${gender}`,
  backgroundId: 0,
  allocation: allocation(),
  ...changes,
})
function rejection(result: any, code: string) {
  assert.equal(result.ok, false, JSON.stringify(result))
  assert.equal(result.code, code, JSON.stringify(result))
}
async function fixture(t: import('node:test').TestContext, questExperience?: number) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-character-creation-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  // Authority loads no artwork archive. Keep the real maps, prototype links,
  // rules, portraits and executable script manifest, without 40,000 render files.
  await fs.cp(path.join(root, 'examples/creation-workshop/data'), directory, {
    recursive: true,
    filter: name => path.basename(name) !== 'Gfx' && path.basename(name) !== 'Gfx.zip',
  })
  if (questExperience !== undefined) {
    const filename = path.join(directory, 'rules/Conversations.json'),
      rules = JSON.parse(await fs.readFile(filename, 'utf8'))
    rules.quests[0].rewardExperience = questExperience
    await fs.writeFile(filename, JSON.stringify(rules))
  }
  const checkpointPath = path.join(directory, 'saves/created.json'),
    hosts: AuthorityServer[] = []
  t.after(async () => {
    for (const server of hosts.reverse()) await server.stop()
  })
  const start = async () => {
    const server = api.createAuthorityServer({ dataPath: directory, mapId: content.CAMP_MAP, checkpointPath })
    hosts.push(server)
    await server.loadWorld()
    const events: { room: string; event: string; payload: unknown }[] = []
    const owner = {
      data: { joined: true, role: 'owner' },
      emit(event: string, payload: unknown) {
        events.push({ room: 'socket:owner', event, payload })
      },
    }
    const observer = {
      data: { joined: true, role: 'observer' },
      emit(event: string, payload: unknown) {
        events.push({ room: 'socket:observer', event, payload })
      },
    }
    server.io = {
      sockets: {
        sockets: new Map([
          ['owned-owner', owner],
          ['owned-observer', observer],
        ]),
      },
      close(done) {
        done()
      },
      to(room: string) {
        return {
          emit(event: string, payload: unknown) {
            events.push({ room, event, payload })
          },
        }
      },
    } as unknown as AuthorityServer['io']
    const command = (
      type: string,
      fields: object = {},
      socket: { data: { joined: boolean; role: string } } = owner,
    ): any =>
      server.command(socket, {
        version: AUTHORITY_PROTOCOL_VERSION,
        id: server.lastCommandId + 1,
        actorId: '0',
        mapEpoch: server.mapEpoch,
        type,
        ...fields,
      })
    const finish = () => {
      if (server.movement) server.advanceMovement(server.movement.startedAt + 120000)
    }
    const use = (targetId: string) => {
      const result = command('use', { targetId })
      assert.equal(result.ok, true, JSON.stringify(result))
      finish()
      assert.equal(server.lastCommand?.status, 'completed')
    }
    const go = (targetId: string) => {
      const result = command('travel', { targetId, expectedRevision: server.revision })
      assert.equal(result.ok, true, JSON.stringify(result))
      finish()
      assert.equal(server.lastCommand?.status, 'completed')
    }
    const create = (build = draft()) => command('create-character', { build, expectedRevision: server.revision })
    return { server, command, finish, use, go, create, events, owner, observer }
  }
  return { directory, checkpointPath, start }
}
function stableCheckpoint(server: AuthorityServer) {
  const checkpoint = server.createCheckpoint()
  delete (checkpoint as Partial<typeof checkpoint>).savedAt
  return checkpoint
}

test('pending creation freezes authoritative timers and rejects every world mutation until a build is accepted', async t => {
  const f = await (await fixture(t)).start(),
    s = f.server,
    before = stableCheckpoint(s),
    revision = s.revision
  assert.equal(s.getSnapshot()!.creationRequired, true)
  s.advanceSimulation(s.scriptTickAt + 120000)
  assert.deepEqual(stableCheckpoint(s), before)
  assert.equal(s.revision, revision)
  for (const [type, fields] of [
    ['move', { target: [4, 5] }],
    ['buy-attribute', { statId: 'strength', expectedRevision: revision }],
    ['travel', { targetId: content.CAMP_EXIT_ID, expectedRevision: revision }],
    ['save', {}],
    ['pause', {}],
    ['inventory', {}],
    ['attack', { targetId: content.HOSTILE_ID, expectedRevision: revision }],
  ] as [string, object][])
    rejection(await f.command(type, fields), 'CREATION_REQUIRED')
  assert.equal((await f.command('creation')).result.required, true)
  assert.equal((await f.command('character')).ok, true)
  assert.deepEqual(stableCheckpoint(s), before)
  assert.equal(s.movement, null)
  assert.equal(s.paused, false)
})

test('all twelve original race/gender builds enter the world on the same actor, manager and service ledgers', async t => {
  for (const choice of content.APPEARANCES as { race: number; gender: 0 | 1; body: string; artGender: string }[])
    await t.test(`${choice.race}/${choice.gender}`, async sub => {
      const f = await (await fixture(sub)).start(),
        s = f.server,
        actor = s.player,
        manager = s.world.entityManager,
        progression = s.progression,
        ownership = s.ownership,
        combat = s.combat,
        equipment = s.equipment
      const build = draft(choice.race, choice.gender, { allocation: allocation({ dexterity: 2, strength: 3 }) }),
        before = structuredClone(build)
      const preview = await f.command('preview-character', { build })
      assert.equal(preview.ok, true, JSON.stringify(preview))
      const result = await f.create(build)
      assert.equal(result.ok, true, JSON.stringify(result))
      assert.deepEqual(build, before)
      for (const room of ['socket:owner', 'socket:observer'])
        assert.ok(
          f.events.some(row => row.room === room && row.event === 'authority:snapshot'),
          'each stable joined audience receives the committed creation snapshot',
        )
      assert.equal(s.player === actor, true)
      assert.equal(s.world.entityManager === manager, true)
      assert.equal(s.progression === progression, true)
      assert.equal(s.ownership === ownership, true)
      assert.equal(s.combat === combat, true)
      assert.equal(s.equipment === equipment, true)
      assert.equal([...manager.entities.values()].filter(entity => entity.id === '0').length, 1)
      assert.deepEqual(s.progression.state!.attributes, preview.result.attributes)
      assert.equal(s.progression.state!.unspentPoints, 0)
      assert.deepEqual(s.progression.state!.creation, build)
      assert.deepEqual(s.progression.state!.history, [])
      assert.deepEqual(s.getSnapshot()!.actors[0].appearance, {
        armor: 'Coat',
        variant: 0,
        weapon: 'Unarmed',
        shield: 'None',
        body: choice.body,
        gender: choice.artGender,
        artIdentityVersion: 1,
      })
      assert.equal(s.getSnapshot()!.creationRequired, false)
      assert.equal(result.result.character.identity.race, choice.race)
      assert.equal(result.result.character.identity.gender, choice.gender)
      assert.equal(result.result.character.identity.age, preview.result.age)
      assert.deepEqual(result.result.character.derived, preview.result.derived)
      const publicText = JSON.stringify(s.getSnapshot())
      assert.equal(publicText.includes('portraitId'), false)
      assert.equal(publicText.includes('allocation'), false)
      const accepted = stableCheckpoint(s),
        repeat = await f.create(draft(0, 1, { name: 'Different identity' }))
      rejection(repeat, 'CREATION_UNAVAILABLE')
      rejection(await f.command('preview-character', { build }), 'CREATION_UNAVAILABLE')
      assert.deepEqual(stableCheckpoint(s), accepted)
      build.allocation.strength = 0
      build.name = 'Changed local draft'
      assert.equal(s.progression.state!.creation!.name, 'Ada')
      assert.equal(s.progression.state!.creation!.allocation.strength, 3)
    })
})

test('observer, malformed and stale creation intentions cannot change the pending character', async t => {
  const f = await (await fixture(t)).start(),
    s = f.server,
    before = stableCheckpoint(s),
    revision = s.revision
  rejection(await f.command('creation', {}, f.observer), 'FORBIDDEN')
  rejection(await f.command('preview-character', { build: draft() }, f.observer), 'FORBIDDEN')
  rejection(
    await f.command('create-character', { build: draft(), expectedRevision: revision }, f.observer),
    'FORBIDDEN',
  )
  for (const change of [
    value => (value.backgroundId = 1),
    value => (value.race = 8),
    value => (value.gender = 2),
    value => (value.portraitId = 'Owned-2-1'),
    value => (value.name = ' '),
    value => (value.allocation.strength = -1),
    value => {
      value.allocation.strength = 4
      value.allocation.dexterity = 2
    },
    value => (value.injected = true),
  ]) {
    const build: any = draft()
    change(build)
    rejection(await f.create(build), 'INVALID_CREATION')
    assert.deepEqual(stableCheckpoint(s), before)
  }
  rejection(await f.command('create-character', { build: draft(), expectedRevision: revision + 1 }), 'STALE_REVISION')
  rejection(
    await f.command('create-character', { build: draft(), expectedRevision: revision, extra: true }),
    'INVALID_COMMAND',
  )
  assert.deepEqual(stableCheckpoint(s), before)
  assert.equal(s.revision, revision)
})

test('a failed post-allocation private projection rolls creation back before any world publish', async t => {
  const f = await (await fixture(t)).start(),
    s = f.server,
    before = stableCheckpoint(s),
    revision = s.revision,
    read = s.ownership.actorInventory
  s.ownership.actorInventory = () => ({
    code: 'INVENTORY_UNAVAILABLE',
    message: 'Owned failure witness after the creation transaction applied',
  })
  try {
    rejection(await f.create(draft(7, 1, { allocation: allocation({ strength: 5 }) })), 'CREATION_UNAVAILABLE')
  } finally {
    s.ownership.actorInventory = read
  }
  assert.deepEqual(stableCheckpoint(s), before)
  assert.equal(s.revision, revision)
  assert.equal(s.progression.creationRequired, true)
  assert.deepEqual(f.events, [])
  assert.equal((await f.create()).ok, true)
})

test('created zero-baseline skills spend the shared budget, honor current Dexterity and restore purchased ranks on the same PC', async t => {
  const f = await (await fixture(t)).start(),
    s = f.server,
    actor = s.player,
    critter = actor.critter
  assert.equal((await f.create()).ok, true)
  const before = s.createCheckpoint(),
    initial = s.progression.view()
  assert.ok(initial.supported)
  assert.deepEqual(
    initial.skills!.rows.map(row => row.points),
    Array(16).fill(0),
  )
  assert.equal(initial.skills!.technologyPoints, 0)
  assert.equal(initial.attributes.find(row => row.id === 'dexterity')!.value, 8)
  assert.equal(initial.unspentPoints, 5)
  assert.equal((await f.command('buy-skill', { skillId: 'melee', expectedRevision: s.revision })).ok, true)
  const first = stableCheckpoint(s)
  rejection(await f.command('buy-skill', { skillId: 'melee', expectedRevision: s.revision }), 'SKILL_STAT_LIMIT')
  assert.deepEqual(stableCheckpoint(s), first, 'a denied second rank spends no points')
  assert.equal((await f.command('buy-attribute', { statId: 'dexterity', expectedRevision: s.revision })).ok, true)
  for (const skillId of ['melee', 'dodge', 'dodge'])
    assert.equal((await f.command('buy-skill', { skillId, expectedRevision: s.revision })).ok, true)
  const prepared = s.progression.view(),
    saved = s.createCheckpoint()
  assert.ok(prepared.supported)
  assert.equal(prepared.unspentPoints, 0)
  assert.equal(prepared.attributes.find(row => row.id === 'dexterity')!.value, 9)
  assert.deepEqual(
    prepared
      .skills!.rows.filter(row => ['melee', 'dodge'].includes(row.id))
      .map(row => [row.id, row.points, row.value, row.keyStatValue]),
    [
      ['dodge', 2, 8, 9],
      ['melee', 2, 8, 9],
    ],
  )
  assert.equal(prepared.skills!.technologyPoints, 0)
  s.applyCheckpoint(s.validateCheckpoint(before))
  const rewound = s.progression.view()
  assert.ok(rewound.supported)
  assert.deepEqual(rewound.skills, initial.skills)
  s.applyCheckpoint(s.validateCheckpoint(saved))
  const restored = s.progression.view()
  assert.ok(restored.supported)
  assert.deepEqual(restored.skills, prepared.skills)
  assert.equal(s.player === actor, true)
  assert.equal(s.player.critter === critter, true)
})

test('quest awards and ordered purchases reach racial caps above20 and replay with the saved creation budget', async t => {
  const f = await (await fixture(t, 1300000)).start(),
    s = f.server
  assert.equal((await f.create(draft(6, 0))).ok, true)
  f.use(content.GUIDE_ID)
  let page = (await f.command('talk', { targetId: content.GUIDE_ID })).result
  let replied = await f.command('reply', {
    targetId: content.GUIDE_ID,
    conversationId: page.conversationId,
    optionId: 'accept',
    expectedRevision: s.revision,
  })
  assert.equal(replied.ok, true, JSON.stringify(replied))
  // Movement is advanced explicitly; no background combat ticks are run in
  // this progression test. The relic still travels through real ownership.
  f.go(content.CAMP_EXIT_ID)
  f.use(content.EXPEDITION_DOOR_ID)
  f.use(content.RELIC_BOX_ID)
  assert.equal(
    (
      await f.command('take', {
        targetId: content.RELIC_BOX_ID,
        itemId: content.RELIC_ID,
        expectedRevision: s.revision,
      })
    ).ok,
    true,
  )
  f.go(content.RETURN_EXIT_ID)
  f.use(content.GUIDE_ID)
  page = (await f.command('talk', { targetId: content.GUIDE_ID })).result
  replied = await f.command('reply', {
    targetId: content.GUIDE_ID,
    conversationId: page.conversationId,
    optionId: 'show',
    expectedRevision: s.revision,
  })
  assert.equal(replied.ok, true, JSON.stringify(replied))
  assert.equal(s.progression.state!.level, 50)
  assert.equal(s.progression.state!.unspentPoints, 56)
  for (let point = 0; point < 13; point++)
    assert.equal((await f.command('buy-attribute', { statId: 'strength', expectedRevision: s.revision })).ok, true)
  assert.equal(s.progression.state!.attributes.strength, 21)
  assert.equal(s.progression.state!.unspentPoints, 43)
  rejection(await f.command('buy-attribute', { statId: 'strength', expectedRevision: s.revision }), 'ATTRIBUTE_AT_MAX')
  assert.deepEqual(s.progression.state!.history, [
    { kind: 'quest', questId: content.QUEST_ID },
    ...Array.from({ length: 13 }, () => ({ kind: 'attribute', statId: 'strength' })),
  ])
  const checkpoint = s.createCheckpoint(),
    accepted = stableCheckpoint(s)
  assert.deepEqual(
    s.progression.checkpointCandidate(checkpoint.character, checkpoint.quests, s.combat.completedEncounterIds),
    checkpoint.character,
  )
  for (const mutate of [
    value => value.character.creation.allocation.strength++,
    value => (value.character.creation.gender = 1),
    value => (value.character.creation.portraitId = 'Owned-0-1'),
    value => (value.character.attributes.strength = 20),
    value => value.character.unspentPoints++,
    value => value.character.history.pop(),
    value => (value.character.creation = null),
  ]) {
    const candidate: any = structuredClone(checkpoint)
    mutate(candidate)
    assert.throws(() => s.validateCheckpoint(candidate), { code: 'CHECKPOINT_INVALID' })
    assert.deepEqual(stableCheckpoint(s), accepted)
  }
})

test('schema15 checkpoints restore the same accepted identity on a fresh host and roll back a later apply failure', async t => {
  const fixtureState = await fixture(t),
    f = await fixtureState.start(),
    s = f.server,
    actor = s.player
  assert.equal(
    (await f.create(draft(2, 0, { name: 'Mira', allocation: allocation({ willpower: 2, dexterity: 3 }) }))).ok,
    true,
  )
  const saved = s.createCheckpoint(),
    identity = s.progression.creationView()
  assert.equal(saved.version, api.CHECKPOINT_SCHEMA_VERSION)
  assert.equal((await f.command('save')).ok, true)
  assert.equal(
    (await f.command('buy-attribute', { statId: 'strength', expectedRevision: s.revision })).ok,
    false,
    'all five starting points were allocated',
  )
  const pending: any = structuredClone(saved)
  pending.character.creation = null
  pending.character.attributes = Object.fromEntries(Object.keys(pending.character.attributes).map(id => [id, 8]))
  pending.character.unspentPoints = 5
  const before = stableCheckpoint(s),
    candidate = s.validateCheckpoint(pending)
  candidate.equipment.apply = () => {
    throw new Error('Owned later checkpoint failure')
  }
  assert.throws(() => s.applyCheckpoint(candidate), { code: 'CHECKPOINT_INVALID' })
  assert.deepEqual(stableCheckpoint(s), before)
  assert.equal(s.player === actor, true)
  await s.stop()
  const fresh = await fixtureState.start()
  assert.equal(fresh.server.progression.creationRequired, true)
  const loaded = await fresh.command('load')
  assert.equal(loaded.ok, true, JSON.stringify(loaded))
  assert.equal(fresh.server.progression.creationRequired, false)
  assert.deepEqual(fresh.server.progression.checkpointState(), saved.character)
  assert.deepEqual(fresh.server.progression.creationView(), identity)
})
