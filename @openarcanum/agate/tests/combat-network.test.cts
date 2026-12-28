import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const {
  generate,
  COMBAT_MAP,
  NPC_ID,
  ARMORY_ID,
  SWORD_ID,
  ARMOR_ID,
} = require('../../../examples/combat-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let protocolVersion: number
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
before(async () => {
  const { build } = await import('esbuild')
  const bundle = await build({
    stdin: {
      contents:
        "export {createAuthorityServer} from './server/authority/AuthorityServer.ts'; export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'combat-network.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(bundle.outputFiles[0].text, compiled.filename)
  make = compiled.exports.createAuthorityServer
  protocolVersion = compiled.exports.AUTHORITY_PROTOCOL_VERSION
})
async function fixture(t: import('node:test').TestContext, modify?: (dataPath: string) => Promise<void>) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-combat-network-'))
  await generate(directory)
  await fs.cp(path.join(root, 'examples/combat-workshop/data/scripts'), path.join(directory, 'data/scripts'), {
    recursive: true,
  })
  if (modify) await modify(path.join(directory, 'data'))
  const checkpointPath = path.join(directory, 'checkpoint.json'),
    server = make({ dataPath: path.join(directory, 'data'), mapId: COMBAT_MAP, checkpointPath, tickMs: 1000 })
  const clients: ReturnType<typeof io>[] = []
  t.after(async () => {
    clients.forEach(c => c.disconnect())
    await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const session = await server.start()
  clearInterval(server.timer)
  server.timer = null
  const observed: unknown[] = []
  async function connect(observer = false) {
    const client = io(session.url, {
      auth: { version: protocolVersion, token: observer ? session.observerToken : session.ownerToken },
      transports: ['websocket'],
      autoConnect: false,
      reconnection: false,
      forceNew: true,
    })
    clients.push(client)
    if (observer) client.on('authority:snapshot', value => observed.push(value))
    await new Promise<void>((resolve, reject) => {
      client.once('connect', resolve)
      client.once('connect_error', reject)
      client.connect()
    })
    const joined = await client.timeout(3000).emitWithAck('authority:join', { version: protocolVersion })
    assert.equal(joined.ok, true)
    return client
  }
  const owner = await connect(),
    observer = await connect(true)
  let id = 0
  const command = (type: string, fields: object = {}, client = owner) =>
    client
      .timeout(3000)
      .emitWithAck('authority:command', { version: protocolVersion, id: ++id, actorId: '0', type, ...fields })
  const change = (type: string, fields: object = {}, client = owner) =>
    command(type, { expectedRevision: server.revision, ...fields }, client)
  const move = async (target: number[]) => {
    const ack = await command('move', { target })
    assert.equal(ack.ok, true, ack.message)
    if (ack.status === 'accepted') server.advanceMovement(performance.now() + 120000)
  }
  const tick = (count = 1) => {
    for (let n = 0; n < count; n++) server.advanceSimulation(server.scriptTickAt + 100)
  }
  return { server, command, change, move, tick, owner, observer, observed, checkpointPath }
}

test('authenticated combat intentions enforce exact fields, owner, revision, range, action gates and cancellation', async t => {
  const f = await fixture(t),
    initial = f.server.combat.snapshot()
  assert.equal((await f.command('combat', {}, f.observer)).code, 'FORBIDDEN')
  assert.equal((await f.change('attack', { targetId: NPC_ID, damage: 99 })).code, 'INVALID_COMMAND')
  const approach = await f.change('attack', { targetId: NPC_ID })
  assert.equal(approach.ok, true)
  assert.equal(approach.status, 'accepted')
  assert.deepEqual(f.server.combat.snapshot(), initial)
  assert.equal((await f.change('cancel-attack')).ok, true)
  const read = await f.command('combat')
  assert.equal(read.result.supported, true)
  assert.equal(read.result.targets[0].attackable, true)
  await f.move([8, 5])
  assert.equal((await f.change('attack', { targetId: NPC_ID, expectedRevision: 0 })).code, 'STALE_REVISION')
  const ack = await f.change('attack', { targetId: NPC_ID })
  assert.equal(ack.ok, true, ack.message)
  assert.equal(ack.result.busy, true)
  const before = f.server.combat.snapshot()
  assert.equal((await f.command('move', { target: [8, 4] })).code, 'COMBAT_BUSY')
  assert.equal((await f.change('combat-mode', { enabled: true })).code, 'COMBAT_BUSY')
  assert.equal((await f.change('cancel-attack')).ok, true)
  assert.equal(f.server.combat.snapshot().rngState, before.rngState, 'cancel does not consume impact randomness')
  assert.equal(f.server.combat.publicView().actors.find(a => a.id === '0').action, null)
  const serialized = JSON.stringify(f.server.getSnapshot())
  for (const secret of [
    'rngState',
    'meleeSkill',
    'dodgeSkill',
    'criticalEffects',
    'completedEncounterIds',
    'experiencePoints',
  ])
    assert.equal(serialized.includes(secret), false, secret)
})

test('a stationary authored combat NPC has a public pose and its pending attacks restore without an AI brain', async t => {
  const f = await fixture(t, async dataPath => {
    const file = path.join(dataPath, NPC_ID),
      npc = JSON.parse(await fs.readFile(file, 'utf8'))
    delete npc.Npc.aiProfile
    await fs.writeFile(file, JSON.stringify(npc))
    await fs.writeFile(
      path.join(dataPath, 'rules/AiProfiles.json'),
      JSON.stringify({ format: 'openarcanum-ai-profiles', version: 1, profiles: [] }),
    )
  })
  assert.equal(f.server.ai.snapshot().brains.length, 0)
  assert.equal(f.server.getSnapshot().npcs[0].id, NPC_ID)
  await f.move([8, 5])
  assert.equal((await f.change('attack', { targetId: NPC_ID })).ok, true)
  const checkpoint = f.server.createCheckpoint()
  f.server.validateCheckpoint(checkpoint)
  assert.equal((await f.command('save')).ok, true)
  f.tick(3)
  assert.equal((await f.command('load')).ok, true)
  assert.deepEqual(f.server.combat.snapshot(), checkpoint.combat)
  assert.deepEqual(f.server.resources.snapshot(), checkpoint.resources)
})

test('paused mid-attack checkpoints reproduce combat and AI state with no duplicate damage and reject tampering atomically', async t => {
  const f = await fixture(t)
  await f.move([8, 5])
  assert.equal((await f.change('attack', { targetId: NPC_ID })).ok, true)
  assert.equal((await f.command('pause')).ok, true)
  const savedClock = f.server.scripts.clockMs
  f.tick(3)
  assert.equal(f.server.scripts.clockMs, savedClock)
  assert.equal((await f.command('save')).ok, true)
  const document = JSON.parse(await fs.readFile(f.checkpointPath, 'utf8'))
  assert.equal(document.version, 91)
  assert.ok(document.combat.actors[0].action)
  for (const mutate of [
    value => {
      value.combat.rngState = -1
    },
    value => {
      value.resources.actors[0].healthDamage = -1
    },
    value => {
      value.combat.completedEncounterIds = ['combat:forged']
    },
    value => {
      value.combat.actors[0].action.impactAtMs = -1
    },
  ]) {
    const forged = structuredClone(document)
    mutate(forged)
    const before = JSON.stringify(f.server.createCheckpoint())
    assert.throws(() => f.server.validateCheckpoint(forged), { code: 'CHECKPOINT_INVALID' })
    const after = f.server.createCheckpoint()
    const original = JSON.parse(before)
    delete after.savedAt
    delete original.savedAt
    assert.deepEqual(after, original)
  }
  assert.equal((await f.command('resume')).ok, true)
  f.tick(10)
  const resolved = f.server.combat.snapshot(),
    resolvedResources = f.server.resources.snapshot(),
    ai = f.server.ai.snapshot(),
    epoch = f.server.combat.publicView().epoch
  assert.equal((await f.command('load')).ok, true)
  assert.ok(f.server.combat.publicView().epoch > epoch)
  f.tick(10)
  assert.deepEqual(f.server.combat.snapshot(), resolved)
  assert.deepEqual(f.server.resources.snapshot(), resolvedResources)
  assert.deepEqual(f.server.ai.snapshot(), ai)
})

test('a wounded workshop NPC falls back through server ticks and resumes a saved retreat', async t => {
  const f = await fixture(t, async dataPath => {
    const file = path.join(dataPath, 'rules/AiProfiles.json')
    const rules = JSON.parse(await fs.readFile(file, 'utf8'))
    rules.profiles[0].combat.retreatAtHealthPercent = 99
    await fs.writeFile(file, JSON.stringify(rules))
  })
  await f.move([7, 5])
  const brain = () => f.server.ai.snapshot().brains.find(row => row.id === NPC_ID)!
  const partner = () => f.server.combat.publicView()!.actors.find(row => row.id === NPC_ID)!
  const advance = async () => {
    await f.server.advanceSimulationAsync(f.server.scriptTickAt + 100)
    await new Promise<void>(resolve => setImmediate(resolve))
  }
  for (let frame = 0; frame < 40 && brain().location[0] !== 8; frame++) await advance()
  assert.deepEqual(brain().location, [8, 5])
  for (let frame = 0; frame < 70 && partner().health === partner().maxHealth; frame++) {
    const status = f.server.combat.privateView()
    assert.ok(status.supported && status.outcome === 'ongoing')
    if (!status.busy && status.targets.some(target => target.id === NPC_ID && target.attackable)) {
      const attack = await f.change('attack', { targetId: NPC_ID })
      assert.equal(attack.ok, true, attack.message)
    }
    await advance()
  }
  assert.ok(partner().health < partner().maxHealth)
  assert.equal(partner().pose, 'Hit')
  assert.equal(brain().movement, null)
  for (let frame = 0; frame < 20 && !brain().movement; frame++) await advance()
  assert.equal(brain().selection?.intentId, 'return-to-post')
  assert.deepEqual(brain().movement?.to, [9, 5])

  assert.equal((await f.command('pause')).ok, true)
  assert.equal((await f.command('save')).ok, true)
  const savedAi = f.server.ai.snapshot()
  assert.equal((await f.command('resume')).ok, true)
  for (let frame = 0; frame < 20; frame++) await advance()
  assert.deepEqual(brain().location, [9, 5])
  assert.equal(brain().movement, null)
  assert.equal(partner().action, null)
  const settledAi = f.server.ai.snapshot()
  assert.equal((await f.command('load')).ok, true)
  assert.deepEqual(f.server.ai.snapshot(), savedAi)
  for (let frame = 0; frame < 20; frame++) await advance()
  assert.deepEqual(f.server.ai.snapshot(), settledAi)
  assert.equal((await f.command('save')).ok, true)
})

test('a workshop NPC retaliates only after injury and replays the same retaliation window after load', async t => {
  const retaliationWindow = 7200
  const f = await fixture(t, async dataPath => {
    const file = path.join(dataPath, 'rules/AiProfiles.json')
    const rules = JSON.parse(await fs.readFile(file, 'utf8'))
    rules.profiles[0].combat.retaliateForGameMs = retaliationWindow
    await fs.writeFile(file, JSON.stringify(rules))
  })
  const partner = () => f.server.combat.publicView()!.actors.find(row => row.id === NPC_ID)!
  const advance = async () => {
    await f.server.advanceSimulationAsync(f.server.scriptTickAt + 100)
    await new Promise<void>(resolve => setImmediate(resolve))
  }
  await f.move([8, 5])
  for (let frame = 0; frame < 12; frame++) await advance()
  assert.ok(f.server.ai.snapshot().brains.find(row => row.id === NPC_ID)?.visible)
  assert.equal(partner().action, null)
  assert.equal(f.server.combat.snapshot()!.nextActionId, 1)

  for (let frame = 0; frame < 45 && f.server.combat.lastHostileHitAtMs(NPC_ID, '0') === null; frame++) {
    const status = f.server.combat.privateView()
    assert.ok(status.supported && status.outcome === 'ongoing')
    if (!status.busy && status.targets.some(target => target.id === NPC_ID && target.attackable)) {
      const attack = await f.change('attack', { targetId: NPC_ID })
      assert.equal(attack.ok, true, attack.message)
    }
    await advance()
  }
  const impact = f.server.combat.lastHostileHitAtMs(NPC_ID, '0')
  assert.ok(impact !== null)
  assert.equal(partner().pose, 'Hit')
  assert.equal(Object.hasOwn(partner(), 'lastHostileHit'), false)
  assert.equal((await f.command('pause')).ok, true)
  assert.equal((await f.command('save')).ok, true)
  const saved = f.server.combat.snapshot()
  for (let frame = 0; frame < 3; frame++) await advance()
  assert.deepEqual(f.server.combat.snapshot(), saved)
  assert.equal((await f.command('resume')).ok, true)

  const playWindow = async () => {
    const starts = new Map<number, number>()
    for (let frame = 0; frame < 25; frame++) {
      await advance()
      const action = partner().action
      if (action) starts.set(action.id, action.startedAtMs)
    }
    assert.equal(partner().life, 'conscious')
    assert.equal(partner().action, null)
    assert.ok(starts.size > 0)
    for (const time of starts.values()) assert.ok(time >= impact && time < impact + retaliationWindow)
    return { starts: [...starts], combat: f.server.combat.snapshot(), ai: f.server.ai.snapshot() }
  }
  const original = await playWindow()
  assert.equal((await f.command('load')).ok, true)
  assert.deepEqual(f.server.combat.snapshot(), saved)
  assert.deepEqual(await playWindow(), original)
})

test('equipped strikes and hostile utility actions produce authoritative health/fatigue changes while observers receive only projections', async t => {
  const f = await fixture(t)
  const initial = f.server.createCheckpoint()
  let ack = await f.command('use', { targetId: ARMORY_ID })
  assert.equal(ack.ok, true)
  if (ack.status === 'accepted') f.server.advanceMovement(performance.now() + 120000)
  assert.equal((await f.change('take-all', { targetId: ARMORY_ID })).ok, true)
  assert.equal((await f.change('equip', { itemId: SWORD_ID, slot: 'weapon' })).ok, true)
  assert.equal((await f.change('equip', { itemId: ARMOR_ID, slot: 'torso' })).ok, true)
  assert.equal((await f.change('combat-mode', { enabled: true })).ok, true)
  assert.equal((await f.change('buy-attribute', { statId: 'dexterity' })).ok, true)
  for (const skillId of ['melee', 'melee', 'dodge', 'dodge'])
    assert.equal((await f.change('buy-skill', { skillId })).ok, true)
  await f.move([8, 5])
  for (let attack = 0; attack < 25; attack++) {
    const status = f.server.combat.privateView()
    if (!status.supported || status.outcome !== 'ongoing') break
    if (!status.busy && status.targets[0].attackable) {
      ack = await f.change('attack', { targetId: NPC_ID })
      assert.equal(ack.ok, true, ack.message)
    }
    f.tick(6)
  }
  const view = f.server.combat.publicView()
  assert.ok(
    view.actors.some(a => a.health < a.maxHealth || a.fatigue < a.maxFatigue),
    'server impact changes vitals',
  )
  assert.ok(f.server.combat.snapshot().nextActionId > 2, 'hostile requests attacks through AI')
  const completed = f.server.combat.privateView()
  assert.equal(completed.supported && completed.outcome, 'victory')
  assert.equal(f.server.progression.view().experiencePoints, 100)
  f.tick(20)
  assert.equal(f.server.progression.view().experiencePoints, 100, 'idle ticks never duplicate encounter XP')
  const corpse = f.server.combat.publicView().actors.find(actor => actor.id === NPC_ID)
  assert.equal(corpse.life, 'dead')
  assert.equal(f.server.map.isTileBlocked(9, 5), false, 'dead body is nonblocking')
  await f.move([9, 5])
  assert.equal((await f.command('save')).ok, true)
  const corpseSave = JSON.parse(await fs.readFile(f.checkpointPath, 'utf8'))
  await f.move([8, 5])
  assert.equal((await f.command('load')).ok, true, 'candidate corpse state permits restoring the player onto its tile')
  assert.equal(f.server.player.base.location.x, 9)
  const forged = structuredClone(corpseSave)
  forged.resources.actors.find(actor => actor.id === NPC_ID).healthDamage = 0
  assert.throws(
    () => f.server.validateCheckpoint(forged),
    { code: 'CHECKPOINT_INVALID' },
    'live candidate cannot retain a completed encounter',
  )
  f.server.applyCheckpoint(f.server.validateCheckpoint(initial))
  assert.equal(f.server.progression.view().experiencePoints, 0)
  assert.equal(
    f.server.combat.publicView().actors.find(actor => actor.id === NPC_ID).life,
    'conscious',
    'initial checkpoint resurrects its own saved actor',
  )
  assert.equal(f.server.map.isTileBlocked(9, 5), true)
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.ok(f.observed.length)
  for (const snapshot of f.observed) {
    const text = JSON.stringify(snapshot)
    for (const secret of [
      'rngState',
      'normalResistance',
      'meleeSkill',
      'completedEncounterIds',
      'experiencePoints',
      'skillId',
      'technologyPoints',
      'original-skill-points-v1',
    ])
      assert.equal(text.includes(secret), false)
  }
})

function resourceProjection(server: AuthorityServer) {
  const snapshot = server.getSnapshot()!,
    combat = snapshot.combat!,
    resources = snapshot.resources
  for (const actor of combat.actors) {
    const current = resources.actors.find(row => row.id === actor.id)
    assert.ok(current, 'every visible combat actor joins the canonical resource projection')
    assert.deepEqual(
      [current.hitPoints, current.maxHitPoints, current.fatiguePoints, current.maxFatigue, current.life],
      [actor.health, actor.maxHealth, actor.fatigue, actor.maxFatigue, actor.life],
    )
  }
  const visible = new Set([
    '0',
    ...snapshot.npcs.map(row => row.id),
    ...snapshot.managedNpcs.objects.map(row => row.id),
    ...snapshot.generatedNpcs.objects.map(row => row.id),
  ])
  assert.equal(
    resources.actors.every(row => visible.has(row.id)),
    true,
  )
  for (const field of ['healthDamage', 'fatigueDamage', 'fatigueRecoveryAtMs', 'rngState'])
    assert.equal(JSON.stringify(resources).includes(field), false)
  return snapshot
}
async function woundByCombat(f: Awaited<ReturnType<typeof fixture>>) {
  await f.move([8, 5])
  for (let attempt = 0; attempt < 30; attempt++) {
    const pc = f.server.combat.publicView()!.actors.find(row => row.id === '0')!
    if (pc.health < pc.maxHealth && pc.fatigue < pc.maxFatigue) {
      assert.equal(pc.life, 'conscious')
      return
    }
    f.tick(5)
  }
  assert.fail('real owned NPC attacks did not produce the deterministic wound witness')
}
const eventTurn = () => new Promise<void>(resolve => setTimeout(resolve, 20))

test('canonical resource notifications publish an idle script heal and match the visible combat projection', async t => {
  const f = await fixture(t)
  await woundByCombat(f)
  resourceProjection(f.server)
  const before = f.server.resources.snapshot(),
    revision = f.server.revision,
    observed = f.observed.length
  const tx = f.server.scripts.engine.prepareDraft(draft => {
    f.server.combat.healHp('0', 100, draft)
    f.server.combat.healFatigue('0', 100, draft)
  })
  tx.commit()
  assert.equal(f.server.revision, revision)
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
  assert.equal(f.server.revision, revision)
  const after = f.server.resources.snapshot(),
    actor = after.actors.find(row => row.id === '0')!
  assert.equal(actor.healthDamage, 0)
  assert.equal(actor.fatigueDamage, 0)
  assert.equal(actor.fatigueRecoveryAtMs, null)
  assert.equal(after.sequence, before.sequence + 2)
  f.server.advanceSimulation(f.server.scriptTickAt)
  assert.ok(f.server.revision > revision, 'a resource-only postcommit notification schedules an authoritative snapshot')
  const projected = resourceProjection(f.server)
  await eventTurn()
  assert.ok(f.observed.length > observed)
  const delivered = f.observed.at(-1) as typeof projected
  assert.deepEqual(delivered.resources, projected.resources)
})

test('checkpoints restore canonical resources on same and fresh hosts and roll back a late restore fault without notifications', async t => {
  const f = await fixture(t)
  await woundByCombat(f)
  const wounded = f.server.createCheckpoint()
  assert.equal(wounded.version, 91)
  assert.equal(wounded.combat!.version, 2)
  assert.equal(
    wounded.combat!.actors.every(row => !Object.hasOwn(row, 'healthDamage') && !Object.hasOwn(row, 'fatigueDamage')),
    true,
  )
  const tx = f.server.scripts.engine.prepareDraft(draft => {
    f.server.combat.healHp('0', 100, draft)
    f.server.combat.healFatigue('0', 100, draft)
  })
  tx.commit()
  tx.flushEffects()
  f.server.advanceSimulation(f.server.scriptTickAt)
  const healed = f.server.createCheckpoint(),
    sequence = healed.resources.sequence
  const candidate = f.server.validateCheckpoint(wounded),
    previous = candidate.combat.apply
  candidate.combat.apply = () => {
    throw new Error('owned late resource restore fault')
  }
  assert.throws(() => f.server.applyCheckpoint(candidate), { code: 'CHECKPOINT_INVALID' })
  candidate.combat.apply = previous
  assert.deepEqual(f.server.resources.snapshot(), healed.resources)
  assert.deepEqual(f.server.combat.snapshot(), healed.combat)
  assert.equal(Reflect.get(f.server, 'vitalsChanged'), false, 'failed restore publishes no resource intent')
  assert.equal(f.server.resources.snapshot().sequence, sequence)
  resourceProjection(f.server)
  f.server.applyCheckpoint(f.server.validateCheckpoint(wounded))
  f.server.publish()
  assert.deepEqual(f.server.resources.snapshot(), wounded.resources)
  const fresh = await fixture(t)
  fresh.server.applyCheckpoint(fresh.server.validateCheckpoint(healed))
  fresh.server.publish()
  assert.deepEqual(fresh.server.resources.snapshot(), healed.resources)
  assert.equal(f.server.player === fresh.server.player, false)
  resourceProjection(fresh.server)
})
