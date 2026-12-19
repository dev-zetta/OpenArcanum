const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let engine
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const output = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
    export * from './client/ClientCombatTypes.ts';
    export {default as CombatSession} from './client/CombatSession.ts';
    export {default as ClientEngine} from './client/ClientEngine.ts';
    export {default as AuthorityClient} from './client/network/AuthorityClient.ts';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'combat-client-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
    target: 'node24',
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  engine = compiled.exports
})
const npcId = 'Combat workshop/Sector/0/0/Npc/owned-combat-sparring-partner.json'
const action = () => ({ id: 1, targetId: npcId, startedAtMs: 1000, impactAtMs: 3000, endsAtMs: 6000, resolved: false })
const actor = (id = '0') => ({
  id,
  life: 'conscious',
  health: 25,
  maxHealth: 25,
  fatigue: 40,
  maxFatigue: 40,
  pose: 'Stand',
  action: null,
})
const snapshot = () => ({ epoch: 1, clockMs: 1000, actors: [actor(), actor(npcId)] })
const view = () => ({
  kind: 'combat',
  supported: true,
  actorId: '0',
  busy: false,
  canCancel: false,
  outcome: 'ongoing',
  actor: actor(),
  targets: [{ id: npcId, label: 'Sparring partner', attackable: true }],
})
const deferred = () => {
  let resolve!: (value?: unknown) => void
  const promise = new Promise(yes => {
    resolve = yes
  })
  return { promise, resolve }
}
const tick = () => new Promise(resolve => setTimeout(resolve, 15))

const nativeView = () => ({
  kind: 'combat',
  supported: true,
  backend: 'source-native',
  actorId: '0',
  phase: 'idle',
  busy: false,
  canCancel: false,
  outcome: 'ongoing',
  actor: { id: '0', life: 'conscious', health: 30, maxHealth: 30, fatigue: 30, maxFatigue: 30 },
  targets: [
    {
      id: npcId,
      label: 'Opponent',
      attackable: true,
      vitals: { life: 'conscious', health: 55, maxHealth: 58, fatigue: 50, maxFatigue: 50 },
    },
  ],
})
test('original combat capabilities contain actual vitals and phase without fabricated timed actions', () => {
  const raw = nativeView(),
    result = engine.readCombatView(raw, '0')
  raw.actor.health = 1
  raw.targets[0].vitals.health = 1
  assert.equal(result.actor.health, 30)
  assert.equal(result.targets[0].vitals.health, 55)
  assert.equal(Object.hasOwn(result.actor, 'action'), false)
  assert.equal(Object.hasOwn(result.actor, 'pose'), false)
  const attacking = nativeView()
  attacking.phase = 'attacking'
  attacking.busy = true
  attacking.canCancel = true
  attacking.targets[0].attackable = false
  assert.equal(engine.readCombatView(attacking, '0').canCancel, true)
})
test('original combat projections reject inconsistent phases, coercible values, extra actions and private data', () => {
  for (const mutate of [
    x => {
      x.phase = ['idle']
      x.busy = true
      x.targets[0].attackable = false
    },
    x => {
      x.actor.life = ['conscious']
      x.outcome = 'defeat'
      x.targets[0].attackable = false
    },
    x => {
      x.outcome = ['ongoing']
    },
    x => {
      x.busy = true
    },
    x => {
      x.canCancel = true
    },
    x => {
      x.actor.id = 'other'
    },
    x => {
      x.actor.action = action()
    },
    x => {
      x.actor.pose = 'Stand'
    },
    x => {
      x.targets[0].vitals.rngState = 1
    },
    x => {
      x.targets[0].vitals.health = 59
    },
    x => {
      x.targets[0].vitals.life = 'dead'
    },
    x => {
      x.targets.push({ ...x.targets[0] })
    },
    x => {
      x.actor.life = 'dead'
    },
    x => {
      x.backend = 'other'
    },
  ]) {
    const raw: any = nativeView()
    mutate(raw)
    assert.throws(() => engine.readCombatView(raw, '0'), /invalid combat/)
  }
})
test('original combat refresh follows authoritative revisions without an owned combat snapshot', async () => {
  const { client, session } = fixture()
  client.authorityState.combat = undefined
  client.combatState = { ...nativeView(), status: 'ready', revision: 3, message: 'Ready' }
  let reads = 0
  client.authority.combat = async () => {
    reads++
    return { status: 'completed', revision: 4, result: nativeView() }
  }
  session.observe(undefined, client.authorityState)
  await new Promise(resolve => setTimeout(resolve, 100))
  assert.equal(reads, 1)
  assert.equal(client.combatState.revision, 4)
  assert.equal(client.combatState.backend, 'source-native')
  session.dispose()
})
test('a Source attack supersedes an in-flight status read and sends exactly one current intention', async () => {
  const { client, session } = fixture(),
    oldRead = deferred()
  client.authorityState.combat = undefined
  client.combatState = { ...nativeView(), status: 'ready', revision: 3, message: 'Ready' }
  client.authority.combat = () => oldRead.promise
  const reading = session.refresh()
  const retired = assert.rejects(reading, { code: 'COMBAT_SUPERSEDED' })
  const sent: unknown[][] = []
  client.authority.attack = async (...args: unknown[]) => {
    sent.push(args)
    confirm(client, 5)
    return { id: 11, status: 'accepted', revision: 5, result: nativeView() }
  }
  try {
    const attack = session.attack(npcId)
    assert.deepEqual(sent, [['0', npcId, 4]], 'the action must reach the authority while the read is pending')
    oldRead.resolve({ status: 'completed', revision: 3, result: nativeView() })
    const result = await attack
    await retired
    assert.equal(result.revision, 5)
    assert.strictEqual(client.combatState, result)
    assert.equal(sent.length, 1)
  } finally {
    session.dispose()
  }
})
test('original NPC clicks use current attack admission for conversation and combat', async () => {
  const { client, session } = fixture()
  try {
    client.options = { standaloneMode: true }
    client.authorityState.combat = undefined
    client.getInteractionTarget = (id: string) => (id === npcId ? { kind: 'conversation' } : undefined)
    const actions: string[] = []
    client.attackTarget = async (id: string) => {
      actions.push(`attack ${id}`)
    }
    client.beginConversation = async (id: string) => {
      actions.push(`talk ${id}`)
    }
    const capability = (attackable: boolean) => {
      const current = nativeView()
      current.targets[0].attackable = attackable
      return current
    }
    for (const stale of [false, true])
      for (const attackable of [false, true]) {
        const current = capability(attackable)
        client.combatState = {
          ...(stale ? capability(!attackable) : current),
          status: 'ready',
          revision: stale ? 3 : 4,
          message: 'Ready',
        }
        let reads = 0
        client.authority.combat = async () => {
          reads++
          return { status: 'completed', revision: 4, result: current }
        }
        client.onObjectClick({ data: { type: 'Npc', sourcePath: npcId } })
        await tick()
        assert.deepEqual(actions.splice(0), [`${attackable ? 'attack' : 'talk'} ${npcId}`])
        assert.equal(reads, Number(stale))
      }
    const previousWorld = deferred()
    client.authorityState.scriptEpoch = 1
    client.combatState = { ...capability(false), status: 'ready', revision: 3, message: 'Ready' }
    client.authority.combat = () => previousWorld.promise
    client.onObjectClick({ data: { type: 'Npc', sourcePath: npcId } })
    client.authorityState.scriptEpoch = 2
    previousWorld.resolve({ status: 'completed', revision: 4, result: capability(true) })
    await tick()
    assert.deepEqual(actions, [], 'a click cannot cross a checkpoint reload')
  } finally {
    session.dispose()
  }
})
test('original combat refreshes on arrival after the movement retry window expires', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { client, session } = movingFixture()
  try {
    client.authorityState.combat = undefined
    const actor = client.authorityState.actors[0]
    actor.sourcePose = { animation: { mode: 'walk' } }
    client.combatState = { ...nativeView(), status: 'ready', revision: 4, message: 'Ready' }
    let reads = 0
    client.authority.combat = async () => {
      reads++
      return { status: 'completed', revision: 5, result: nativeView() }
    }
    session.invalidateForMovement()
    for (let i = 0; i < 201; i++) t.mock.timers.tick(50)
    assert.equal(reads, 0)
    assert.equal(client.combatState.status, 'stale')
    assert.equal(client.combatState.supported, false)

    actor.sourcePose = { animation: null }
    Object.assign(client.authorityState, { revision: 5, mutationRevision: 5 })
    session.observe(undefined, client.authorityState)
    t.mock.timers.tick(50)
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(reads, 1)
    assert.equal(client.combatState.backend, 'source-native')
    assert.equal(client.combatState.targets[0].attackable, true)
  } finally {
    session.dispose()
  }
})
test('original NPC clicks recover combat admission before the post-move refresh', async () => {
  const { client, session } = movingFixture()
  try {
    client.options = { standaloneMode: true }
    client.authorityState.combat = undefined
    client.authorityState.actors[0].sourcePose = { animation: null }
    client.authorityState.npcs = [{ id: npcId }]
    client.combatState = { ...nativeView(), status: 'ready', revision: 4, message: 'Ready' }
    const actions: string[] = []
    let reads = 0
    client.getInteractionTarget = (id: string) => (id === npcId ? { kind: 'conversation' } : undefined)
    client.attackTarget = async (id: string) => {
      assert.equal(id, npcId)
      actions.push('attack')
    }
    client.beginConversation = async () => {
      actions.push('talk')
    }
    client.authority.combat = async () => {
      reads++
      return { status: 'completed', revision: 4, result: nativeView() }
    }

    session.invalidateForMovement()
    client.onObjectClick({ data: { type: 'Npc', sourcePath: npcId } })
    await tick()
    assert.deepEqual(actions, ['attack'])
    assert.equal(reads, 1)
  } finally {
    session.dispose()
  }
})
test('original busy phases gate other gameplay while cancellation remains an independent capability', () => {
  const { client, session } = fixture()
  client.authorityState.combat = undefined
  client.combatState = {
    ...nativeView(),
    phase: 'attacking',
    busy: true,
    canCancel: true,
    status: 'ready',
    revision: 4,
    message: 'Attacking',
  }
  assert.throws(() => client.assertAuthorityCommandReady(), { code: 'BUSY' })
  assert.doesNotThrow(() => client.assertAuthorityCommandReady({ allowCombatAction: true }))
  session.dispose()
})
test('original Cancel refreshes next-attack admission from the committed world without resubmitting cleanup', async () => {
  const { client, session } = fixture()
  client.authorityState.combat = undefined
  client.combatState = {
    ...nativeView(),
    phase: 'attacking',
    busy: true,
    canCancel: true,
    status: 'ready',
    revision: 4,
    message: 'Attacking',
  }
  client.combatState.targets[0].attackable = false
  let cancelled = 0,
    reads = 0
  client.authority.cancelAttack = async () => {
    cancelled++
    confirm(client, 5, 'cancel-attack')
    const result = nativeView()
    result.targets[0].attackable = false
    return { id: 11, status: 'completed', revision: 5, result }
  }
  client.authority.combat = async () => {
    reads++
    return { status: 'completed', revision: 5, result: nativeView() }
  }
  const after = await session.cancel()
  assert.equal(cancelled, 1)
  assert.equal(reads, 1)
  assert.equal(after.phase, 'idle')
  assert.equal(after.targets[0].attackable, true)
  assert.equal(Object.hasOwn(after.actor, 'action'), false)
  session.dispose()
})

test('combat projections preserve legitimate negative vitals and copy owner capabilities', () => {
  const raw = snapshot()
  raw.actors[1].health = -4
  raw.actors[1].fatigue = -2
  raw.actors[1].life = 'dead'
  raw.actors[1].pose = 'Death'
  const result = engine.readCombatSnapshot(raw)
  raw.actors[1].health = 999
  assert.equal(result.actors[1].health, -4)
  assert.equal(result.actors[1].fatigue, -2)
  const owner = view(),
    resultOwner = engine.readCombatView(owner, '0')
  owner.actor.health = 1
  owner.targets[0].label = 'Changed'
  assert.equal(resultOwner.actor.health, 25)
  assert.equal(resultOwner.targets[0].label, 'Sparring partner')
  assert.equal(engine.readCombatSnapshot(undefined), undefined)
  assert.deepEqual(engine.readCombatView({ kind: 'combat', supported: false }, '0'), {
    kind: 'combat',
    supported: false,
  })
})

test('combat projections reject unknown fields, duplicate identities and invalid action clocks before application', () => {
  const changes = [
    data => {
      data.epoch = 0
    },
    data => {
      data.clockMs = NaN
    },
    data => {
      data.actors[1].id = '0'
    },
    data => {
      data.actors[0].health = 26
    },
    data => {
      data.actors[0].maxFatigue = 0
    },
    data => {
      data.actors[0].life = 'invulnerable'
    },
    data => {
      data.actors[0].pose = '../Attack'
    },
    data => {
      data.actors[0].privateInventory = []
    },
    data => {
      data.actors[0].action = { ...action(), targetId: 'missing' }
    },
    data => {
      data.actors[0].action = { ...action(), impactAtMs: 7000 }
    },
    data => {
      data.actors[0].action = { ...action(), script: 'damage()' }
    },
    data => {
      data.targets = []
    },
  ]
  for (const change of changes) {
    const raw = snapshot()
    change(raw)
    assert.throws(() => engine.readCombatSnapshot(raw), /invalid combat/)
  }
  for (const change of [
    data => {
      data.actorId = 'other'
    },
    data => {
      data.canCancel = true
    },
    data => {
      data.targets.push({ ...data.targets[0] })
    },
    data => {
      data.targets[0].label = 'bad\nlabel'
    },
    data => {
      data.actor.health = 30
    },
    data => {
      data.rngState = 100
    },
    data => {
      data.targets[0].damage = 3
    },
  ]) {
    const raw = view()
    change(raw)
    assert.throws(() => engine.readCombatView(raw, '0'), /invalid combat/)
  }
})

test('attack frames reach the original trigger at impact and retain the final frame duration', () => {
  const a = action()
  assert.deepEqual(
    [0, 1000, 2000, 2999, 3000, 3999, 4000, 5000, 6000, 9000].map(clock => engine.combatAnimationFrame(a, clock, 5, 2)),
    [0, 0, 1, 1, 2, 2, 3, 4, 4, 4],
  )
  assert.equal(engine.combatAnimationFrame(a, 3000, 5, null), 2)
  assert.throws(() => engine.combatAnimationFrame(a, 1000, 5, 5), /action frame/)
})

function fixture() {
  const client = Object.create(engine.ClientEngine.prototype),
    events = new EventEmitter(),
    published = [],
    requests = []
  client.gameEngine = { events }
  events.on('Player:CombatUpdated', state => published.push(state))
  client.ready = true
  client.stopped = false
  client.player = { id: '0' }
  client.authorityState = { revision: 4, mutationRevision: 4, actors: [{ id: '0' }], combat: snapshot() }
  client.combatState = { ...view(), status: 'ready', revision: 4, message: 'Ready' }
  client.invalidateConversation = () => {}
  client.clearContainerInspection = () => {}
  client.authority = {
    nextId: 11,
    combat: async () => ({ status: 'completed', revision: client.authorityState.revision, result: view() }),
    attack: async (...args) => {
      requests.push(args)
      const result = view()
      result.busy = true
      result.canCancel = true
      result.actor.action = action()
      result.actor.pose = 'Attack'
      return { id: 11, status: 'accepted', revision: 5, result }
    },
  }
  const session = new engine.CombatSession(client)
  client.combatSession = session
  return { client, session, published, requests }
}
const confirm = (client, revision = 5, type = 'attack', id = 11) => {
  client.authorityState = {
    ...client.authorityState,
    revision,
    mutationRevision: revision,
    actors: [{ id: '0', lastCommand: { id, type, status: 'completed' } }],
  }
}

test('attack waits for matching public confirmation and artwork without predicting health or consuming RNG', async () => {
  const { client, session, published, requests } = fixture(),
    graphics = deferred()
  client.authorityVisualReady = graphics.promise
  let finished = false
  const request = session.attack(npcId).then(value => {
    finished = true
    return value
  })
  await tick()
  assert.deepEqual(requests, [['0', npcId, 4]])
  assert.equal(finished, false)
  assert.equal(published.at(-1).actor.health, 25)
  assert.equal(published.at(-1).actor.action, null)
  confirm(client)
  await tick()
  assert.equal(finished, false)
  graphics.resolve()
  const result = await request
  assert.equal(result.status, 'ready')
  assert.equal(result.busy, true)
  assert.equal(result.canCancel, true)
  assert.equal(result.actor.health, 25)
  assert.equal(session.busy, false)
  session.dispose()
})

test('stale target capabilities are independently refreshed once before composing an attack intention', async () => {
  const { client, session, requests } = fixture()
  client.combatState.revision = 1
  let reads = 0
  client.authority.combat = async () => {
    reads++
    client.authority.nextId = 12
    return { status: 'completed', revision: 4, result: view() }
  }
  client.authority.attack = async (...args) => {
    requests.push(args)
    confirm(client, 5, 'attack', 12)
    return { id: 12, status: 'accepted', revision: 5, result: view() }
  }
  const result = await session.attack(npcId)
  assert.equal(reads, 1)
  assert.deepEqual(requests, [['0', npcId, 4]])
  assert.equal(result.status, 'ready')
  session.dispose()
})

test('damage superseding an attack acknowledgement while artwork loads refreshes status without retrying damage', async () => {
  const { client, session, requests } = fixture(),
    graphics = deferred()
  let reads = 0
  client.authorityVisualReady = graphics.promise
  client.authority.combat = async () => {
    reads++
    const result = view()
    result.actor.health = 20
    return { status: 'completed', revision: 6, result }
  }
  const request = session.attack(npcId)
  confirm(client)
  await tick()
  confirm(client, 6)
  graphics.resolve()
  const result = await request
  assert.equal(requests.length, 1)
  assert.equal(reads, 1)
  assert.equal(result.actor.health, 20)
  assert.equal(result.revision, 6)
  session.dispose()
})

test('combat request teardown and restored epochs cannot publish a late success', async () => {
  for (const mode of ['stop', 'restore']) {
    const { client, session, published } = fixture(),
      response = deferred()
    client.authority.attack = () => response.promise
    const request = session.attack(npcId),
      rejected = assert.rejects(request, /superseded/)
    if (mode === 'stop') {
      client.stopped = true
      session.dispose()
    } else session.invalidate()
    const count = published.length
    response.resolve({ id: 11, status: 'accepted', revision: 5, result: view() })
    await rejected
    assert.equal(published.length, count)
    assert.equal(session.busy, false)
    session.dispose()
  }
})

test('cancel uses its own capability and revision while normal gameplay is gated during attacks or incapacity', async () => {
  const { client, session, requests } = fixture()
  const own = client.authorityState.combat.actors[0]
  own.action = action()
  own.pose = 'Attack'
  client.combatState.actor = { ...own }
  client.combatState.canCancel = true
  client.combatState.busy = true
  assert.throws(() => client.assertAuthorityCommandReady(), /already attacking/)
  assert.doesNotThrow(() =>
    client.assertAuthorityCommandReady({ allowCombatAction: true, allowUnable: true, allowPaused: true }),
  )
  client.authority.cancelAttack = async (...args) => {
    requests.push(args)
    confirm(client, 5, 'cancel-attack')
    return { id: 11, status: 'completed', revision: 5, result: view() }
  }
  await session.cancel()
  assert.deepEqual(requests, [['0', 4]])
  own.action = null
  own.life = 'unconscious'
  client.authorityState.combat.actors[0] = own
  assert.throws(() => client.assertAuthorityCommandReady(), { code: 'UNCONSCIOUS' })
  own.life = 'dead'
  assert.throws(() => client.assertAuthorityCommandReady(), { code: 'DEFEATED' })
  assert.doesNotThrow(() =>
    client.assertAuthorityCommandReady({ allowCombatAction: true, allowUnable: true, allowPaused: true }),
  )
  session.dispose()
})

test('public life overlays apply only to verified instances and restoration replaces the presentation timeline', () => {
  const client = Object.create(engine.ClientEngine.prototype),
    prototype = { combatLife: undefined },
    player = Object.create(prototype),
    npc = Object.create(prototype)
  player.id = '0'
  npc.sourcePath = npcId
  npc.base = { type: 'Npc' }
  client.player = player
  client.map = npc.map = {}
  client.world = { entityManager: { entities: new Map([['npc', npc]]) } }
  const raw = snapshot()
  raw.actors[1].life = 'dead'
  raw.actors[1].pose = 'Death'
  const validated = engine.readCombatSnapshot(raw),
    entities = client.validateCombatEntities(validated)
  client.applyCombatProjection(validated, entities)
  assert.equal(npc.combatLife, 'dead')
  assert.equal(Object.hasOwn(npc, 'combatLife'), true)
  assert.equal(prototype.combatLife, undefined)
  const bad = snapshot()
  bad.actors[1].id = 'unknown'
  assert.throws(() => client.validateCombatEntities(bad), /Unknown/)
  assert.equal(npc.combatLife, 'dead')
  const restored = snapshot()
  restored.epoch = 2
  restored.clockMs = 0
  client.applyCombatProjection(restored, client.validateCombatEntities(restored))
  assert.equal(npc.combatLife, 'conscious')
  assert.equal(client.npcVisualEpoch, 1)
  assert.throws(() => client.validateCombatEntities(validated), /timeline regressed/)
})

test('idle terminal poses finish beyond 150ms and paused projection frames stay frozen', () => {
  const client = Object.create(engine.ClientEngine.prototype),
    frames = [],
    death = actor(npcId)
  death.life = 'dead'
  death.pose = 'Death'
  const sprite = {
    loading: false,
    totalFrames: 5,
    frameRate: 8,
    setFrame(frame) {
      frames.push(frame)
    },
  }
  client.combatProjection = { epoch: 1, clockMs: 1000, actors: [death] }
  client.combatEntities = new Map([[npcId, { visual: { classes: { current: { animation: 'Death', sprite } } } }]])
  client.combatPoseStarts = new Map([[npcId, { identity: '', clockMs: 1000 }]])
  client.authorityReceivedAt = performance.now() - 1500
  client.authorityState = { pause: { paused: false } }
  client.updateCombatPresentation()
  assert.equal(frames.at(-1), 4, 'idle corpse reaches and retains the terminal frame')
  client.authorityState.pause.paused = true
  client.combatProjection.clockMs = 3000
  client.updateCombatPresentation()
  client.authorityReceivedAt -= 10000
  client.updateCombatPresentation()
  assert.deepEqual(frames.slice(-2), [2, 2], 'pause uses only the authoritative stopped game clock')
})

test('restoring an already unconscious or dead body selects its terminal frame even while paused', () => {
  for (const life of ['dead', 'unconscious']) {
    const client = Object.create(engine.ClientEngine.prototype),
      frames = [],
      row = actor()
    row.life = life
    row.pose = life === 'dead' ? 'Death' : 'Unconscious'
    const sprite = {
      loading: false,
      totalFrames: 5,
      frameRate: 8,
      setFrame(frame) {
        frames.push(frame)
      },
    }
    const entity = { visual: { classes: { current: { animation: row.pose, sprite } } } },
      entities = new Map([['0', entity]])
    client.combatProjection = { epoch: 1, clockMs: 10000, actors: [row] }
    client.combatEntities = entities
    client.combatPoseStarts = new Map([['0', { identity: '', clockMs: 0 }]])
    client.authorityState = { pause: { paused: true } }
    client.authorityReceivedAt = performance.now()
    client.applyCombatProjection({ epoch: 2, clockMs: 5000, actors: [row] }, entities)
    client.updateCombatPresentation()
    assert.equal(frames.at(-1), 4)
    const conscious = { ...row, life: 'conscious', pose: 'Stand' }
    client.applyCombatProjection({ epoch: 2, clockMs: 6000, actors: [conscious] }, entities)
    client.applyCombatProjection({ epoch: 2, clockMs: 7000, actors: [row] }, entities)
    client.updateCombatPresentation()
    assert.equal(frames.at(-1), 0, 'a new life transition still starts its ordinary collapse')
  }
})

test('combat network methods send only owner intentions and expected revisions', async () => {
  const requests = [],
    client = Object.create(engine.AuthorityClient.prototype)
  client.command = (...args) => {
    requests.push(args)
    return Promise.resolve({})
  }
  await client.combat('0')
  await client.attack('0', npcId, 8)
  await client.cancelAttack('0', 9)
  assert.deepEqual(requests, [
    ['0', 'combat', {}],
    ['0', 'attack', { targetId: npcId, expectedRevision: 8 }],
    ['0', 'cancel-attack', { expectedRevision: 9 }],
  ])
})

// These are client command/session tests: transport responses are controlled,
// while movement admission, request retirement and combat parsing are production.
function movingFixture() {
  const f = fixture()
  f.client.world = { entityManager: {} }
  f.client.map = {}
  f.client.activeMapEpoch = 1
  Object.assign(f.client.authorityState, { mapId: 'workshop', mapEpoch: 1, scriptEpoch: 1 })
  return f
}

test('a slow background combat read keeps UI pending without blocking actual movement or publishing pre-move targets', async () => {
  const { client, session, published } = movingFixture(),
    response = deferred(),
    acknowledgement = deferred(),
    moves = []
  let reads = 0
  client.authority.combat = () => {
    reads++
    return response.promise
  }
  client.authority.move = (...args) => {
    moves.push(args)
    return acknowledgement.promise
  }
  const read = session.refresh(),
    retired = assert.rejects(read, /superseded/)
  assert.equal(session.busy, true)
  assert.equal(session.commandBusy, false)
  assert.equal(client.combatState.status, 'pending')
  const moving = client.moveAuthoritativePlayer([8, 9])
  assert.deepEqual(moves, [['0', [8, 9]]])
  assert.equal(client.preparingMovement, true)
  assert.equal(
    client.authorityState.actors[0].movement,
    undefined,
    'old snapshot still precedes movement acknowledgement',
  )
  assert.equal(client.combatState.supported, false, 'retire target permissions synchronously before ACK')
  const count = published.length
  response.resolve({ status: 'completed', revision: 4, result: view() })
  await retired
  assert.equal(published.length, count, 'old success and its rejection cannot repaint the new movement state')
  acknowledgement.resolve({ id: 11, status: 'completed', path: [[8, 9]] })
  const result = await moving
  assert.equal(result.commandId, 11)
  assert.equal(client.preparingMovement, false)
  assert.equal(reads, 1)
  client.authority.combat = async () => {
    reads++
    const result = view()
    Object.assign(result.targets[0], { attackable: false, reason: 'Out of range' })
    return { status: 'completed', revision: 4, result }
  }
  await session.refresh()
  assert.equal(reads, 2)
  assert.equal(client.combatState.status, 'ready')
  assert.equal(client.combatState.targets[0].attackable, false)
  session.dispose()
})

test('an old read rejection cannot overwrite a fresh post-movement combat view', async () => {
  const { client, session, published } = movingFixture()
  let fail!: (error: Error) => void
  client.authority.combat = () =>
    new Promise((_resolve, reject) => {
      fail = reject
    })
  const read = session.refresh(),
    retired = assert.rejects(read, /old transport failure/)
  client.authority.move = async () => ({ id: 11, status: 'completed', path: [[8, 9]] })
  await client.moveAuthoritativePlayer([8, 9])
  client.authority.combat = async () => ({ status: 'completed', revision: 4, result: view() })
  await session.refresh()
  const count = published.length
  fail(new Error('old transport failure'))
  await retired
  assert.equal(published.length, count)
  assert.equal(client.combatState.status, 'ready')
  session.dispose()
})

test('a rejected movement still refreshes retired combat capabilities without a new snapshot or movement retry', async () => {
  const { client, session } = movingFixture(),
    response = deferred()
  let reads = 0,
    moves = 0
  client.authority.combat = () => {
    reads++
    return reads === 1 ? response.promise : Promise.resolve({ status: 'completed', revision: 4, result: view() })
  }
  client.authority.move = async () => {
    moves++
    throw Object.assign(new Error('Blocked tile'), { code: 'BLOCKED' })
  }
  const originalSnapshot = client.authorityState,
    read = session.refresh(),
    retired = assert.rejects(read, /superseded/)
  await assert.rejects(client.moveAuthoritativePlayer([8, 9]), { code: 'BLOCKED' })
  response.resolve({ status: 'completed', revision: 4, result: view() })
  await retired
  for (let attempts = 0; reads < 2 && attempts < 40; attempts++) await tick()
  assert.equal(reads, 2)
  assert.equal(moves, 1)
  assert.equal(client.combatState.status, 'ready')
  assert.equal(client.authorityState === originalSnapshot, true, 'recovery did not depend on a new snapshot')
  session.dispose()
})

test('attack waits for the existing read and uses only its newly validated target capability', async () => {
  const { client, session, requests } = fixture(),
    response = deferred()
  let reads = 0
  client.authority.combat = () => {
    reads++
    return response.promise
  }
  const read = session.refresh(),
    attack = session.attack(npcId),
    rejected = assert.rejects(attack, { code: 'ATTACK_UNAVAILABLE' })
  assert.equal(reads, 1)
  assert.equal(requests.length, 0)
  assert.equal(session.busy, true)
  assert.equal(session.commandBusy, false)
  const result = view()
  Object.assign(result.targets[0], { attackable: false, reason: 'Out of range' })
  response.resolve({ status: 'completed', revision: 4, result })
  await read
  await rejected
  assert.equal(reads, 1)
  assert.equal(requests.length, 0)
  session.dispose()
})

test('attack and cancel requests retain the gameplay lock while a status read leaves other action guards intact', async () => {
  for (const kind of ['attack', 'cancel']) {
    const { client, session } = movingFixture(),
      response = deferred()
    let moves = 0
    if (kind === 'cancel') {
      client.authorityState.combat.actors[0].action = action()
      client.combatState.canCancel = true
    }
    client.authority[kind === 'attack' ? 'attack' : 'cancelAttack'] = () => response.promise
    client.authority.move = async () => {
      moves++
      return { id: 12, status: 'completed', path: [] }
    }
    const command = kind === 'attack' ? session.attack(npcId) : session.cancel(),
      retired = assert.rejects(command, /superseded/)
    assert.equal(session.busy, true)
    assert.equal(session.commandBusy, true)
    await assert.rejects(client.moveAuthoritativePlayer([8, 9]), /combat request is already in progress/)
    assert.equal(moves, 0)
    session.invalidate()
    response.resolve({ id: 11, status: 'completed', revision: 4, result: view() })
    await retired
    session.dispose()
  }
  const { client, session } = fixture(),
    response = deferred()
  client.authority.combat = () => response.promise
  const read = session.refresh(),
    retired = assert.rejects(read, /superseded/)
  client.inventoryRequest = {}
  assert.throws(() => client.assertAuthorityCommandReady(), /inventory action is already in progress/)
  client.inventoryRequest = null
  client.authorityState.combat.actors[0].action = action()
  assert.throws(() => client.assertAuthorityCommandReady(), /already attacking/)
  client.authorityState.combat.actors[0].action = null
  client.authorityState.combat.actors[0].life = 'unconscious'
  assert.throws(() => client.assertAuthorityCommandReady(), { code: 'UNCONSCIOUS' })
  session.dispose()
  response.resolve({ status: 'completed', revision: 4, result: view() })
  await retired
})

test('late private reads cannot publish across actor, transport, world, Manager, map or authority epoch replacement', async () => {
  const changes = [
    client => {
      client.player = { id: '0' }
    },
    client => {
      client.authority = { ...client.authority }
    },
    client => {
      client.world = { entityManager: client.world.entityManager }
    },
    client => {
      client.world.entityManager = {}
    },
    client => {
      client.map = {}
    },
    client => {
      client.authorityState.mapId = 'different'
    },
    client => {
      client.authorityState.mapEpoch++
    },
    client => {
      client.authorityState.scriptEpoch++
    },
    client => {
      client.authorityState.combat.epoch++
    },
    client => {
      client.authorityState.actors[0].movement = { commandId: 15 }
    },
    client => {
      client.stopped = true
      client.combatSession.dispose()
    },
  ]
  for (const change of changes) {
    const { client, session, published } = movingFixture(),
      response = deferred()
    client.authority.combat = () => response.promise
    const read = session.refresh(),
      retired = assert.rejects(read, /superseded/)
    change(client)
    const count = published.length
    response.resolve({ status: 'completed', revision: 4, result: view() })
    await retired
    assert.equal(published.length, count)
    assert.equal(session.busy, false)
    session.dispose()
  }
})

test('a private combat reply predating observed damage never restores old target permissions', async () => {
  const { client, session } = fixture(),
    response = deferred()
  client.authority.combat = () => response.promise
  const read = session.refresh(),
    rejected = assert.rejects(read, /superseded/)
  client.authorityState.revision = 5
  client.authorityState.mutationRevision = 5
  response.resolve({ status: 'completed', revision: 4, result: view() })
  await rejected
  assert.equal(client.combatState.status, 'rejected')
  assert.equal(session.commandBusy, false)
  session.dispose()
})

test('pausing may settle during a private status read while pending combat mutations still block it', async () => {
  const { client, session } = fixture(),
    response = deferred(),
    acknowledgement = deferred()
  let pauses = 0
  client.authorityState.pause = { supported: true, paused: false }
  client.authority.combat = () => response.promise
  client.authority.pause = () => {
    pauses++
    return acknowledgement.promise
  }
  const read = session.refresh(),
    pause = client.setPaused(true)
  assert.equal(pauses, 1)
  assert.equal(session.busy, true)
  assert.equal(session.commandBusy, false)
  client.authorityState.revision = 5
  client.authorityState.pause.paused = true
  acknowledgement.resolve({ id: 11, revision: 5, status: 'completed', result: { kind: 'pause', paused: true } })
  const paused = await pause
  assert.equal(paused.commandId, 11)
  assert.equal(paused.paused, true)
  response.resolve({ status: 'completed', revision: 4, result: view() })
  await read
  assert.throws(() => client.assertAuthorityCommandReady(), { code: 'PAUSED' })
  session.dispose()
  const other = fixture(),
    attackResponse = deferred()
  let mutationPauses = 0
  other.client.authorityState.pause = { supported: true, paused: false }
  other.client.authority.attack = () => attackResponse.promise
  other.client.authority.pause = async () => {
    mutationPauses++
    return {}
  }
  const attack = other.session.attack(npcId),
    retired = assert.rejects(attack, /superseded/)
  await assert.rejects(other.client.setPaused(true), /Another session action is already in progress/)
  assert.equal(mutationPauses, 0)
  other.session.dispose()
  attackResponse.resolve({ id: 11, status: 'completed', revision: 5, result: view() })
  await retired
})

test('a slow combat status read cannot publish capabilities after native source motion begins and Stand permits a fresh read', async () => {
  for (const mode of ['walk', 'run']) {
    const { client, session, published } = movingFixture(),
      response = deferred()
    const stand = { direction: 4, screenOffset: [7, -3], animation: null }
    client.authorityState.actors[0].sourcePose = stand
    client.authority.combat = () => response.promise
    const read = session.fetch(),
      rejected = assert.rejects(read, /superseded/),
      count = published.length
    client.authorityState.actors[0].movement = null
    client.authorityState.actors[0].sourcePose = {
      ...stand,
      animation: { mode, frame: 1, frameDurationMs: 58, elapsedFrameMs: 0 },
    }
    response.resolve({ status: 'completed', revision: 4, result: view() })
    await rejected
    assert.equal(published.length, count, 'late status success and its error do not restore pre-motion targets')
    assert.equal(session.busy, false)
    assert.equal(session.commandBusy, false)
    client.authorityState.actors[0].sourcePose = stand
    client.authority.combat = async () => ({ status: 'completed', revision: 4, result: view() })
    await session.refresh()
    assert.equal(client.combatState.status, 'ready')
    assert.equal(client.combatState.supported, true)
    session.dispose()
  }
})

// Transport-controlled tests of the production approach predicate, command gate,
// session lifetime and parser. These do not author a combat action or its effects.
const combatApproachMovement = (commandId = 11) => ({
  commandId,
  path: [
    [1, 0],
    [2, 0],
  ],
  index: 0,
  elapsedMs: 20,
  durationMs: 100,
  progress: 0.2,
})
const combatApproachView = () => ({ ...view(), busy: true, canCancel: true })
function setCombatApproach(client, revision = 5, commandId = 11) {
  client.authorityState = {
    ...client.authorityState,
    revision,
    mutationRevision: revision,
    actors: [
      {
        id: '0',
        movement: combatApproachMovement(commandId),
        lastCommand: { id: commandId, type: 'attack', status: 'accepted' },
      },
    ],
  }
}

test('a cancellable actionless combat view requires explicit matched approach context', () => {
  const approaching = combatApproachView()
  assert.throws(() => engine.readCombatView(approaching, '0'), /invalid combat/)
  assert.throws(() => engine.readCombatView(approaching, '0', false), /invalid combat/)
  const result = engine.readCombatView(approaching, '0', true)
  assert.equal(result.busy, true)
  assert.equal(result.canCancel, true)
  assert.equal(result.actor.action, null)
  assert.equal(result.actor.pose, 'Stand')
  assert.equal(result.actor.health, 25)
  for (const change of [
    data => {
      data.busy = false
    },
    data => {
      data.actor.life = 'unconscious'
    },
    data => {
      data.actor.life = 'dead'
    },
  ]) {
    const invalid = combatApproachView()
    change(invalid)
    assert.throws(() => engine.readCombatView(invalid, '0', true), /invalid combat/)
  }
  assert.equal(
    engine.readCombatView(view(), '0', true).canCancel,
    false,
    'an approach flag does not manufacture a cancel capability',
  )
})

test('the Engine movement exception admits only its matching accepted ordinary attack approach', () => {
  const { client, session } = movingFixture()
  setCombatApproach(client)
  assert.throws(() => client.assertAuthorityCommandReady(), { code: 'BUSY' })
  assert.doesNotThrow(() => client.assertAuthorityCommandReady({ allowCombatApproach: true }))
  const changes = [
    data => {
      data.authorityState.actors[0].lastCommand.type = 'move'
    },
    data => {
      data.authorityState.actors[0].lastCommand.status = 'completed'
    },
    data => {
      data.authorityState.actors[0].lastCommand.status = 'interrupted'
    },
    data => {
      data.authorityState.actors[0].lastCommand.id = 12
    },
    data => {
      data.authorityState.actors[0].movement.commandId = 12
    },
    data => {
      data.authorityState.actors[0].sourcePose = {
        direction: 4,
        screenOffset: [0, 0],
        animation: { mode: 'walk', frame: 1, frameDurationMs: 58, elapsedFrameMs: 0 },
      }
    },
    data => {
      data.movement = { commandId: 11 }
    },
    data => {
      data.preparingMovement = true
    },
  ]
  for (const change of changes) {
    client.movement = undefined
    client.preparingMovement = false
    setCombatApproach(client)
    change(client)
    assert.throws(() => client.assertAuthorityCommandReady({ allowCombatApproach: true }), { code: 'BUSY' })
  }
  client.movement = undefined
  client.preparingMovement = false
  setCombatApproach(client)
  client.inventoryRequest = {}
  assert.throws(() => client.assertAuthorityCommandReady({ allowCombatApproach: true }), /inventory action/)
  client.inventoryRequest = null
  client.authorityState.pause = { supported: true, paused: true }
  assert.throws(() => client.assertAuthorityCommandReady({ allowCombatApproach: true }), { code: 'PAUSED' })
  session.dispose()
})

test('an accepted attack approach settles after its real movement snapshot and artwork without predicting an action', async () => {
  const { client, session, requests, published } = movingFixture(),
    acknowledgement = deferred(),
    graphics = deferred()
  client.authorityVisualReady = graphics.promise
  client.authority.attack = (...args) => {
    requests.push(args)
    return acknowledgement.promise
  }
  let finished = false
  const request = session.attack(npcId).then(value => {
    finished = true
    return value
  })
  acknowledgement.resolve({ id: 11, status: 'accepted', revision: 5, result: combatApproachView() })
  await tick()
  assert.equal(finished, false, 'the ACK alone does not authenticate an ordinary movement approach')
  assert.deepEqual(requests, [['0', npcId, 4]])
  assert.equal(published.at(-1).actor.action, null)
  assert.equal(published.at(-1).actor.health, 25)
  setCombatApproach(client)
  await tick()
  assert.equal(finished, false, 'the matching movement still waits for actual artwork readiness')
  graphics.resolve()
  const result = await request
  assert.equal(result.status, 'ready')
  assert.equal(result.busy, true)
  assert.equal(result.canCancel, true)
  assert.equal(result.actor.action, null)
  assert.equal(result.actor.pose, 'Stand')
  assert.equal(result.actor.health, 25)
  assert.equal(client.authorityState.combat.actors[0].action, null)
  assert.equal(client.authorityState.actors[0].movement.commandId, 11)
  assert.equal(session.commandBusy, false)
  session.dispose()
})

test('observe and status refresh retain cancellation during approach progress and Cancel sends only its current intention', async () => {
  const { client, session, requests } = movingFixture(),
    response = deferred()
  setCombatApproach(client)
  client.combatState = { ...combatApproachView(), status: 'ready', revision: 5, message: 'Approaching' }
  session.observe(client.authorityState.combat, client.authorityState)
  assert.equal(client.combatState.busy, true)
  assert.equal(client.combatState.canCancel, true)
  assert.equal(client.combatState.actor.action, null)
  let reads = 0
  client.authority.combat = () => {
    reads++
    return response.promise
  }
  const read = session.refresh()
  assert.equal(session.busy, true)
  assert.equal(session.commandBusy, false)
  client.authorityState.revision = 6
  client.authorityState.actors[0].movement = { ...combatApproachMovement(), elapsedMs: 70, progress: 0.7 }
  response.resolve({ status: 'completed', revision: 5, result: combatApproachView() })
  const refreshed = await read
  assert.equal(reads, 1)
  assert.equal(refreshed.status, 'ready')
  assert.equal(refreshed.canCancel, true)
  client.authority.nextId = 12
  client.authority.cancelAttack = async (...args) => {
    requests.push(args)
    confirm(client, 7, 'cancel-attack', 12)
    return { id: 12, status: 'completed', revision: 7, result: view() }
  }
  const cancelled = await session.cancel()
  assert.deepEqual(requests, [['0', 6]])
  assert.equal(reads, 1, 'Cancel does not retry or refresh the accepted approach')
  assert.equal(cancelled.status, 'ready')
  assert.equal(cancelled.busy, false)
  assert.equal(cancelled.canCancel, false)
  assert.equal(cancelled.actor.action, null)
  assert.equal(client.authorityState.actors[0].movement, undefined)
  session.dispose()
})

test('an approach read cannot publish after its movement intention or actual world cohort changes', async () => {
  const changes = [
    client => {
      client.authorityState.actors[0].movement.commandId = 12
    },
    client => {
      client.authorityState.actors[0].lastCommand.id = 12
      client.authorityState.actors[0].movement.commandId = 12
    },
    client => {
      client.authorityState.actors[0].lastCommand.type = 'move'
    },
    client => {
      client.authorityState.actors[0].lastCommand.status = 'interrupted'
    },
    client => {
      client.authorityState.actors[0].sourcePose = {
        direction: 4,
        screenOffset: [0, 0],
        animation: { mode: 'run', frame: 1, frameDurationMs: 58, elapsedFrameMs: 0 },
      }
    },
    client => {
      client.player = { id: '0' }
    },
    client => {
      client.authority = { ...client.authority }
    },
    client => {
      client.world = { entityManager: client.world.entityManager }
    },
    client => {
      client.world.entityManager = {}
    },
    client => {
      client.map = {}
    },
    client => {
      client.authorityState.mapId = 'another-workshop'
    },
    client => {
      client.authorityState.mapEpoch++
    },
    client => {
      client.authorityState.scriptEpoch++
    },
    client => {
      client.authorityState.combat.epoch++
    },
  ]
  for (const change of changes) {
    const { client, session, published } = movingFixture(),
      response = deferred()
    setCombatApproach(client)
    client.combatState = { ...combatApproachView(), status: 'ready', revision: 5, message: 'Approaching' }
    client.authority.combat = () => response.promise
    const read = session.refresh(),
      retired = assert.rejects(read, /superseded/)
    assert.equal(session.busy, true)
    change(client)
    const count = published.length
    response.resolve({ status: 'completed', revision: 5, result: combatApproachView() })
    await retired
    assert.equal(published.length, count, 'neither old permissions nor their rejection replace the new context')
    assert.equal(session.busy, false)
    assert.equal(session.commandBusy, false)
    session.dispose()
  }
})

test('a fresh approach status read is still unavailable during ordinary or mismatched movement', () => {
  const changes = [
    client => {
      client.authorityState.actors[0].lastCommand.type = 'move'
    },
    client => {
      client.authorityState.actors[0].lastCommand.id = 12
    },
    client => {
      client.authorityState.actors[0].lastCommand.status = 'completed'
    },
  ]
  for (const change of changes) {
    const { client, session } = movingFixture()
    let reads = 0
    setCombatApproach(client)
    change(client)
    client.authority.combat = async () => {
      reads++
      return { status: 'completed', revision: 5, result: combatApproachView() }
    }
    assert.throws(() => session.refresh(), { code: 'BUSY' })
    assert.equal(reads, 0)
    session.dispose()
  }
})

test('a server interrupted approach remains visible after the next private combat refresh', async () => {
  const { client, session } = movingFixture()
  setCombatApproach(client)
  client.combatState = { ...combatApproachView(), status: 'ready', revision: 5, message: 'Approaching' }
  client.authorityState.actors[0] = {
    id: '0',
    movement: null,
    lastCommand: {
      id: 11,
      type: 'attack',
      status: 'interrupted',
      code: 'APPROACH_LIMIT',
      message: 'The melee approach exceeded 16 replans',
    },
  }
  session.observe(client.authorityState.combat, client.authorityState)
  assert.equal(client.combatState.canCancel, false)
  assert.equal(client.combatState.message, 'The melee approach exceeded 16 replans')
  client.authority.combat = async () => ({ status: 'completed', revision: 5, result: view() })
  const state = await session.refresh()
  assert.equal(state.message, 'The melee approach exceeded 16 replans')
  assert.equal(state.actor.action, null)
  session.dispose()
})
