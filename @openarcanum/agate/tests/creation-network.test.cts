// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const content = require('../../../examples/creation-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
let checkpointSchemaVersion: number
before(async () => {
  const { build } = await import('esbuild')
  const bundle = await build({
    stdin: {
      contents: "export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './server/authority/AuthorityServer';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'creation-network.ts',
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
  compiled._compile(bundle.outputFiles[0].text, compiled.filename)
  make = compiled.exports.createAuthorityServer
  checkpointSchemaVersion = compiled.exports.CHECKPOINT_SCHEMA_VERSION
})
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-creation-wire-'))
  await fs.cp(path.join(root, 'examples/creation-workshop/data'), path.join(directory, 'data'), { recursive: true })
  const server = make({
    dataPath: path.join(directory, 'data'),
    mapId: content.CAMP_MAP,
    checkpointPath: path.join(directory, 'world.json'),
    tickMs: 1000,
  })
  const clients: ReturnType<typeof io>[] = [],
    observed: NonNullable<ReturnType<AuthorityServer['getSnapshot']>>[] = [],
    privateEvents: unknown[] = []
  t.after(async () => {
    clients.forEach(client => client.disconnect())
    await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const session = await server.start()
  clearInterval(server.timer!)
  server.timer = null
  async function connect(observer = false) {
    const socket = io(session.url, {
      auth: { version: AUTHORITY_PROTOCOL_VERSION, token: observer ? session.observerToken : session.ownerToken },
      transports: ['websocket'],
      reconnection: false,
      autoConnect: false,
      forceNew: true,
    })
    clients.push(socket)
    if (observer) {
      socket.on('authority:snapshot', snapshot => observed.push(snapshot))
      socket.on('authority:presentation', event => privateEvents.push(event))
    }
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve)
      socket.once('connect_error', reject)
      socket.connect()
    })
    const joined = await socket.timeout(3000).emitWithAck('authority:join', { version: AUTHORITY_PROTOCOL_VERSION })
    assert.equal(joined.ok, true)
    if (observer) observed.push(joined.snapshot)
    return socket
  }
  const owner = await connect(),
    observer = await connect(true)
  let nextId = 0
  const command = (type: string, fields: object = {}, client = owner) =>
    client.timeout(3000).emitWithAck('authority:command', {
      version: AUTHORITY_PROTOCOL_VERSION,
      id: ++nextId,
      actorId: '0',
      mapEpoch: server.mapEpoch,
      type,
      ...fields,
    })
  const change = (type: string, fields: object = {}, client = owner) =>
    command(type, { expectedRevision: server.revision, ...fields }, client)
  const finish = () => {
    if (server.movement) server.advanceMovement(server.movement.startedAt + 120000)
  }
  const use = async (id: string) => {
    const result = await command('use', { targetId: id })
    assert.equal(result.ok, true, result.message)
    finish()
  }
  const go = async (id: string) => {
    const result = await change('travel', { targetId: id })
    assert.equal(result.ok, true, result.message)
    finish()
  }
  const talk = async () => {
    const result = await command('talk', { targetId: content.GUIDE_ID })
    assert.equal(result.ok, true, result.message)
    return result.result
  }
  const reply = async (page: { conversationId: string }, optionId: string) => {
    const result = await change('reply', { targetId: content.GUIDE_ID, conversationId: page.conversationId, optionId })
    assert.equal(result.ok, true, result.message)
    return result
  }
  return { server, session, owner, observer, observed, privateEvents, command, change, use, go, talk, reply }
}
const draft = (race: number, gender: 0 | 1) => ({
  name: race === 7 ? 'Borin Stone' : 'Asha Vale',
  race,
  gender,
  portraitId: `Owned-${race}-${gender}`,
  backgroundId: 0,
  allocation: {
    strength: 0,
    dexterity: 1,
    constitution: 0,
    beauty: 0,
    intelligence: 0,
    perception: 0,
    willpower: 0,
    charisma: 0,
  },
})

for (const [race, gender] of [
  [6, 0],
  [7, 1],
] as const)
  test(`created ${race}:${gender} completes the same persistent expedition over owner/observer sockets`, async t => {
    const f = await fixture(t),
      s = f.server,
      actor = s.player,
      critter = actor.critter,
      socket = f.owner.id
    const initialState = s.createCheckpoint(),
      revision = s.revision
    assert.equal(s.getSnapshot()!.creationRequired, true)
    assert.equal((await f.command('move', { target: [4, 5] })).code, 'CREATION_REQUIRED')
    assert.equal((await f.command('save')).code, 'CREATION_REQUIRED')
    s.advanceSimulation(performance.now() + 120000)
    assert.equal(s.scripts.clockMs, 0)
    assert.equal(s.revision, revision)
    const build = draft(race, gender)
    assert.equal((await f.change('create-character', { build }, f.observer)).code, 'FORBIDDEN')
    assert.equal((await f.command('creation', {}, f.observer)).code, 'FORBIDDEN')
    const preview = await f.command('preview-character', { build })
    assert.equal(preview.ok, true, preview.message)
    assert.equal(preview.result.unspentPoints, 4)
    assert.equal(s.revision, revision)
    assert.deepEqual(s.progression.checkpointState(), initialState.character)
    const creation = await f.change('create-character', { build })
    assert.equal(creation.ok, true, creation.message)
    const identity = creation.result.creation.identity,
      accepted = creation.result.character
    assert.deepEqual(identity, {
      id: '0',
      name: build.name,
      race,
      gender,
      portraitId: build.portraitId,
      backgroundId: 0,
      age: race === 7 ? 20 : 15,
    })
    assert.deepEqual(accepted.identity, identity)
    assert.equal(accepted.unspentPoints, 4)
    assert.equal(accepted.skills.profile, 'original-skill-points-v1')
    assert.equal(accepted.skills.technologyPoints, 0)
    assert.equal(accepted.skills.rows.length, 16)
    assert.equal(
      accepted.skills.rows.every(row => row.points === 0),
      true,
    )
    assert.equal(s.player === actor, true)
    assert.equal(actor.critter === critter, true)
    assert.equal(s.getSnapshot()!.creationRequired, false)
    assert.equal(s.getSnapshot()!.actors[0]!.appearance!.body, race === 7 ? 'HalfOgre' : 'Human')
    assert.equal(s.getSnapshot()!.actors[0]!.appearance!.gender, gender === 0 ? 'Female' : 'Male')
    assert.equal(
      (await f.change('create-character', { build: { ...build, name: 'Replacement' } })).code,
      'CREATION_UNAVAILABLE',
    )
    for (const skillId of ['melee', 'melee', 'dodge', 'dodge']) {
      const purchase = await f.change('buy-skill', { skillId })
      assert.equal(purchase.ok, true, purchase.message)
    }
    const prepared = s.progression.view(),
      expectedSkill = race === 6 ? 10 : 8
    assert.ok(prepared.supported)
    assert.equal(prepared.unspentPoints, 0)
    assert.equal(prepared.attributes.find(row => row.id === 'dexterity')!.value, 9)
    for (const skillId of ['melee', 'dodge']) {
      const row = prepared.skills!.rows.find(row => row.id === skillId)!
      assert.deepEqual([row.points, row.value, row.keyStatValue], [2, expectedSkill, 9])
    }
    assert.equal(prepared.skills!.technologyPoints, 0)
    await f.use(content.GUIDE_ID)
    await f.reply(await f.talk(), 'accept')
    await f.use(content.ARMORY_ID)
    assert.equal((await f.change('take-all', { targetId: content.ARMORY_ID })).ok, true)
    const references = new Map(
      [content.SWORD_ID, content.AXE_ID, content.ARMOR_ID, content.SHIELD_ID, content.RELIC_ID].map(id => [
        id,
        s.ownership.items.get(id)!.entity,
      ]),
    )
    for (const [itemId, slot] of [
      [content.SWORD_ID, 'weapon'],
      [content.ARMOR_ID, 'torso'],
      [content.SHIELD_ID, 'shield'],
    ])
      assert.equal((await f.change('equip', { itemId, slot })).ok, true)
    assert.equal((await f.change('combat-mode', { enabled: true })).ok, true)
    await f.go(content.CAMP_EXIT_ID)
    await f.use(content.EXPEDITION_DOOR_ID)
    assert.equal(s.mapId, content.EXPEDITION_MAP)
    assert.equal((await f.command('move', { target: [8, 5] })).ok, true)
    if (s.movement) s.advanceMovement(s.movement.startedAt + 120000)
    // Let the ordinary authoritative attack pipeline resolve; never install a
    // health, RNG, reward or loot outcome for the test.
    for (
      let attempt = 0;
      attempt < 100 && s.combat.publicView()!.actors.find(row => row.id === content.HOSTILE_ID)!.life !== 'dead';
      attempt++
    ) {
      const result =
        s.combat.isBusy('0') || !s.combat.canAct('0')
          ? { ok: true, status: 'waiting' }
          : await f.change('attack', { targetId: content.HOSTILE_ID })
      if (result.status === 'accepted') {
        if (s.movement) s.advanceMovement(s.movement.startedAt + 120000)
      } else assert.equal(result.ok, true, result.message)
      s.advanceSimulation(performance.now() + (attempt + 1) * 4000)
    }
    assert.equal(s.combat.publicView()!.actors.find(row => row.id === content.HOSTILE_ID)!.life, 'dead')
    assert.equal(s.combat.publicView()!.actors.find(row => row.id === '0')!.life, 'conscious')
    s.advanceSimulation(s.scriptTickAt + 120000)
    await f.use(content.RELIC_BOX_ID)
    assert.equal((await f.change('take', { targetId: content.RELIC_BOX_ID, itemId: content.RELIC_ID })).ok, true)
    await f.go(content.RETURN_EXIT_ID)
    await f.use(content.GUIDE_ID)
    await f.reply(await f.talk(), 'show')
    const final = s.progression.view()
    assert.ok(final.supported)
    assert.equal(final.experiencePoints, 300)
    assert.deepEqual(final.identity, identity)
    assert.deepEqual(final.attributes, prepared.attributes)
    assert.deepEqual(final.derived, prepared.derived)
    assert.deepEqual(final.skills, prepared.skills)
    assert.equal((await f.command('pause')).ok, true)
    assert.equal((await f.command('save')).ok, true)
    const saved = s.createCheckpoint()
    assert.equal(saved.version, checkpointSchemaVersion)
    assert.equal((await f.command('resume')).ok, true)
    await f.go(content.CAMP_EXIT_ID)
    const loaded = await f.command('load')
    assert.equal(loaded.ok, true, loaded.message)
    assert.equal(s.mapId, content.CAMP_MAP)
    assert.deepEqual(s.progression.view(), final)
    assert.equal(s.player === actor, true)
    assert.equal(s.player.critter === critter, true)
    assert.equal(f.owner.id, socket)
    for (const [id, entity] of references) assert.equal(s.ownership.items.get(id)!.entity === entity, true)
    assert.deepEqual(s.createCheckpoint().ownership, saved.ownership)
    assert.deepEqual(s.createCheckpoint().equipment, saved.equipment)
    await new Promise(resolve => setTimeout(resolve, 30))
    assert.ok(
      f.observed.some(
        row =>
          row.creationRequired === false && row.actors[0]!.appearance?.body === (race === 7 ? 'HalfOgre' : 'Human'),
      ),
    )
    for (const snapshot of f.observed) {
      const source = JSON.stringify(snapshot)
      for (const secret of [
        'portraitId',
        'allocation',
        'identity',
        'unspentPoints',
        'experiencePoints',
        'choices',
        'rngState',
        'skills',
        'technologyPoints',
        'points',
      ])
        assert.equal(source.includes(`"${secret}":`), false, secret)
      assert.equal(source.includes(build.name), false)
    }
    assert.deepEqual(f.privateEvents, [])
  })
