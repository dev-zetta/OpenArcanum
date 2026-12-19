// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { generate, COMBAT_MAP, NPC_ID } = require('../../../examples/combat-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let api: any
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './server/authority/AuthorityServer'; export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol'; export {CHARACTER_SKILL_IDS} from './shared/character/CharacterSkills';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'authority-character-skills.ts',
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
async function fixture(t: import('node:test').TestContext, opted = true) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-skill-authority-'))
  await generate(directory)
  await fs.cp(path.join(root, 'examples/combat-workshop/data/scripts'), path.join(directory, 'data/scripts'), {
    recursive: true,
  })
  const dataPath = path.join(directory, 'data'),
    checkpointPath = path.join(directory, 'checkpoint.json')
  const skillPath = path.join(dataPath, 'rules/CharacterSkills.json')
  if (opted)
    await fs.writeFile(
      skillPath,
      JSON.stringify({
        format: 'openarcanum-character-skills',
        version: 1,
        profile: 'original-skill-points-v1',
        actorId: '16086.json',
        baseline: { points: Array(16).fill(0), technologyPoints: 0 },
      }),
    )
  else await fs.rm(skillPath, { force: true })
  // Stationary actors isolate player intentions and single impact RNG below.
  const npcPath = path.join(dataPath, NPC_ID),
    npc = JSON.parse(await fs.readFile(npcPath, 'utf8'))
  delete npc.Npc.aiProfile
  await fs.writeFile(npcPath, JSON.stringify(npc))
  await fs.writeFile(
    path.join(dataPath, 'rules/AiProfiles.json'),
    JSON.stringify({ format: 'openarcanum-ai-profiles', version: 1, profiles: [] }),
  )
  const hosts: any[] = []
  t.after(async () => {
    for (const server of hosts) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  async function start() {
    const server = api.createAuthorityServer({ dataPath, mapId: COMBAT_MAP, checkpointPath })
    hosts.push(server)
    await server.loadWorld()
    const owner = { data: { joined: true, role: 'owner' } },
      observer = { data: { joined: true, role: 'observer' } }
    const command = (type: string, extra: any = {}, socket = owner) =>
      server.command(socket, {
        version: api.AUTHORITY_PROTOCOL_VERSION,
        id: server.lastCommandId + 1,
        actorId: '0',
        type,
        ...extra,
      })
    const change = (type: string, extra: any = {}, socket = owner) =>
      command(type, { expectedRevision: server.revision, ...extra }, socket)
    const skill = (skillId: string) => change('buy-skill', { skillId })
    const character = () => command('character').result
    const restore = (saved: any) => server.applyCheckpoint(server.validateCheckpoint(saved))
    return { server, command, change, skill, character, restore, observer }
  }
  return { start }
}
const row = (character: any, id: string) => character.skills.rows.find((value: any) => value.id === id)
const stable = (server: any) => {
  const value = server.createCheckpoint()
  delete value.savedAt
  return value
}

test('owner buys ranks with exact intentions, current revision, CP and governing-stat limits', async t => {
  const { start } = await fixture(t),
    f = await start(),
    initial = f.character(),
    revision = f.server.revision
  assert.equal(initial.skills.rows.length, 16)
  assert.equal(
    initial.skills.rows.every((value: any) => value.points === 0 && value.value === 0),
    true,
  )
  assert.equal((await f.change('buy-skill', { skillId: 'melee' }, f.observer)).code, 'FORBIDDEN')
  for (const fields of [
    { skillId: 'Melee' },
    { skillId: 'melee', points: 5 },
    { skillId: 'melee', statId: 'dexterity' },
  ])
    assert.equal(f.change('buy-skill', fields).code, 'INVALID_COMMAND')
  assert.equal(f.change('buy-skill', { skillId: 'melee', expectedRevision: revision + 1 }).code, 'STALE_REVISION')
  assert.deepEqual(f.character(), initial)
  const first = f.skill('melee')
  assert.equal(first.ok, true, first.message)
  assert.equal(first.revision, revision + 1)
  assert.deepEqual(Object.keys(first.result).sort(), ['character', 'kind', 'skillId'])
  assert.equal(row(first.result.character, 'melee').points, 1)
  assert.equal(row(first.result.character, 'melee').value, 4)
  assert.equal(first.result.character.unspentPoints, 4)
  assert.deepEqual(
    first.result.character.attributes,
    initial.attributes.map((value: any) => ({ ...value })),
  )
  const before = stable(f.server)
  assert.equal(f.skill('melee').code, 'SKILL_STAT_LIMIT')
  assert.deepEqual(stable(f.server), before)
  assert.equal(f.change('buy-attribute', { statId: 'dexterity' }).ok, true)
  assert.equal(f.skill('melee').ok, true)
  assert.equal(row(f.character(), 'melee').value, 8)
  assert.equal(f.skill('firearms').ok, true)
  assert.equal(f.character().skills.technologyPoints, 1)
  assert.equal(f.skill('dodge').ok, true)
  assert.equal(f.character().unspentPoints, 0)
  const exhausted = stable(f.server)
  assert.equal(f.skill('heal').code, 'INSUFFICIENT_POINTS')
  assert.deepEqual(stable(f.server), exhausted)
  const publicText = JSON.stringify(f.server.getSnapshot())
  for (const secret of ['technologyPoints', 'unspentPoints', 'skillId', 'original-skill-points-v1'])
    assert.equal(publicText.includes(secret), false, secret)
  assert.deepEqual(f.server.lastCommand.result, { kind: 'buy-skill' })
})

test('every canonical skill is purchasable and checkpointed without inventing active skill actions', async t => {
  const { start } = await fixture(t),
    f = await start(),
    initial = f.server.createCheckpoint()
  for (const [index, id] of api.CHARACTER_SKILL_IDS.entries()) {
    f.restore(initial)
    const ack = f.skill(id)
    assert.equal(ack.ok, true, id)
    assert.equal(row(ack.result.character, id).points, 1, id)
    assert.equal(ack.result.character.skills.technologyPoints, index >= 12 ? 1 : 0, id)
    const saved = f.server.createCheckpoint()
    assert.equal(saved.version, api.CHECKPOINT_SCHEMA_VERSION)
    assert.deepEqual(saved.character.history, [{ kind: 'skill', skillId: id }])
    f.restore(initial)
    f.restore(saved)
    assert.equal(row(f.character(), id).points, 1, id)
  }
})

test('same and fresh hosts restore rank history; forged ranks, tech totals, CP and illegal event order reject atomically', async t => {
  const { start } = await fixture(t),
    f = await start()
  assert.equal(f.skill('melee').ok, true)
  assert.equal(f.change('buy-attribute', { statId: 'dexterity' }).ok, true)
  assert.equal(f.skill('melee').ok, true)
  assert.equal(f.skill('repair').ok, true)
  const saved = f.server.createCheckpoint(),
    second = await start()
  second.restore(saved)
  assert.deepEqual(second.character(), f.character())
  for (const mutate of [
    (value: any) => {
      delete value.character.skills
    },
    (value: any) => {
      value.character.skills.points[2]++
    },
    (value: any) => {
      value.character.skills.technologyPoints++
    },
    (value: any) => {
      value.character.unspentPoints++
    },
    (value: any) => {
      value.character.history[1] = { kind: 'skill', skillId: 'melee' }
      value.character.history[2] = { kind: 'attribute', statId: 'dexterity' }
    },
    (value: any) => {
      value.character.history[0].skillId = 2
    },
  ]) {
    const forged = structuredClone(saved),
      before = stable(second.server)
    mutate(forged)
    assert.throws(() => second.server.validateCheckpoint(forged), { code: 'CHECKPOINT_INVALID' })
    assert.deepEqual(stable(second.server), before)
  }
})

test('paused, moving and active-attack gates preserve ranks; private view failure rolls the purchase back', async t => {
  const { start } = await fixture(t),
    f = await start(),
    initial = f.character()
  assert.equal((await f.command('pause')).ok, true)
  assert.equal(f.skill('melee').code, 'PAUSED')
  assert.equal((await f.command('resume')).ok, true)
  assert.equal(f.command('move', { target: [8, 5] }).ok, true)
  assert.equal(f.skill('melee').code, 'BUSY')
  f.server.advanceMovement(performance.now() + 120000)
  assert.equal(f.change('attack', { targetId: NPC_ID }).ok, true)
  assert.equal(f.skill('melee').code, 'COMBAT_BUSY')
  assert.equal(f.change('cancel-attack').ok, true)
  assert.deepEqual(f.character(), initial)
  const before = stable(f.server),
    revision = f.server.revision,
    view = f.server.progression.view
  f.server.progression.view = () => {
    throw new Error('Synthetic post-purchase private view failure')
  }
  try {
    assert.equal(f.skill('melee').code, 'PROGRESSION_UNAVAILABLE')
  } finally {
    f.server.progression.view = view
  }
  assert.deepEqual(stable(f.server), before)
  assert.equal(f.server.revision, revision)
})

test('live Melee and Dodge ranks change actual impact outcomes at identical saved RNG and attributes', async t => {
  const { start } = await fixture(t),
    f = await start()
  f.command('move', { target: [8, 5] })
  f.server.advanceMovement(performance.now() + 120000)
  const adjacent = f.server.createCheckpoint()
  function impact(seed: number, attackerId: string, targetId: string) {
    const state = f.server.combat.snapshot()
    state.rngState = seed
    f.server.combat.prepareRestore(state, state.clockMs).apply()
    f.server.combat.attack(attackerId, targetId).apply()
    const action = f.server.combat.publicView().actors.find((value: any) => value.id === attackerId).action
    f.server.combat.tick(action.impactAtMs).transaction.apply()
    return f.server.combat.publicView().actors.find((value: any) => value.id === targetId).health
  }
  // Seed2: first roll39, critical roll71. Base0 has25% hit; rank1 has45%.
  assert.equal(impact(2, '0', NPC_ID), 30)
  f.restore(adjacent)
  assert.equal(f.skill('melee').ok, true)
  assert.ok(impact(2, '0', NPC_ID) < 30)
  // Seed16: NPC hit38, critical68, dodge1. Rank0 never dodges; rank1 has8%.
  f.restore(adjacent)
  assert.ok(impact(16, NPC_ID, '0') < 30)
  f.restore(adjacent)
  assert.equal(f.skill('dodge').ok, true)
  assert.equal(impact(16, NPC_ID, '0'), 30)
})

test('worlds without the explicit skill profile retain their existing authored combat and character shape', async t => {
  const { start } = await fixture(t, false),
    f = await start(),
    before = stable(f.server)
  assert.equal(Object.hasOwn(f.character(), 'skills'), false)
  assert.equal(f.skill('melee').code, 'SKILLS_UNAVAILABLE')
  assert.deepEqual(stable(f.server), before)
})
