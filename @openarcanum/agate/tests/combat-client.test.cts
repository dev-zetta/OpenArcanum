const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let engine
before(async () => {
  const { build } = await import('esbuild'), root = path.resolve(__dirname, '../../..')
  const output = await build({ absWorkingDir: root, stdin: { contents: `
    export * from './client/ClientCombatTypes.ts';
    export {default as CombatSession} from './client/CombatSession.ts';
    export {default as ClientEngine} from './client/ClientEngine.ts';
    export {default as AuthorityClient} from './client/network/AuthorityClient.ts';`,
    resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'combat-client-entry.ts' },
    bundle: true, platform: 'node', format: 'cjs', write: false, target: 'node24', external: ['electron', 'workerpool'], loader: { '.glsl': 'text' } })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0].text, compiled.filename); engine = compiled.exports
})
const npcId = 'Combat workshop/Sector/0/0/Npc/owned-combat-sparring-partner.json'
const action = () => ({ id: 1, targetId: npcId, startedAtMs: 1000, impactAtMs: 3000, endsAtMs: 6000, resolved: false })
const actor = (id = '0') => ({ id, life: 'conscious', health: 25, maxHealth: 25, fatigue: 40, maxFatigue: 40, pose: 'Stand', action: null })
const snapshot = () => ({ epoch: 1, clockMs: 1000, actors: [actor(), actor(npcId)] })
const view = () => ({ kind: 'combat', supported: true, actorId: '0', busy: false, canCancel: false, outcome: 'ongoing',
  actor: actor(), targets: [{ id: npcId, label: 'Sparring partner', attackable: true }] })
const deferred = () => { let resolve!: (value?: unknown) => void; const promise = new Promise(yes => { resolve = yes }); return { promise, resolve } }
const tick = () => new Promise(resolve => setTimeout(resolve, 15))

test('combat projections preserve legitimate negative vitals and copy owner capabilities', () => {
  const raw = snapshot(); raw.actors[1].health = -4; raw.actors[1].fatigue = -2; raw.actors[1].life = 'dead'; raw.actors[1].pose = 'Death'
  const result = engine.readCombatSnapshot(raw)
  raw.actors[1].health = 999
  assert.equal(result.actors[1].health, -4); assert.equal(result.actors[1].fatigue, -2)
  const owner = view(), resultOwner = engine.readCombatView(owner, '0')
  owner.actor.health = 1; owner.targets[0].label = 'Changed'
  assert.equal(resultOwner.actor.health, 25); assert.equal(resultOwner.targets[0].label, 'Sparring partner')
  assert.equal(engine.readCombatSnapshot(undefined), undefined)
  assert.deepEqual(engine.readCombatView({ kind: 'combat', supported: false }, '0'), { kind: 'combat', supported: false })
})

test('combat projections reject unknown fields, duplicate identities and invalid action clocks before application', () => {
  const changes = [
    data => { data.epoch = 0 }, data => { data.clockMs = NaN }, data => { data.actors[1].id = '0' },
    data => { data.actors[0].health = 26 }, data => { data.actors[0].maxFatigue = 0 },
    data => { data.actors[0].life = 'invulnerable' }, data => { data.actors[0].pose = '../Attack' },
    data => { data.actors[0].privateInventory = [] }, data => { data.actors[0].action = { ...action(), targetId: 'missing' } },
    data => { data.actors[0].action = { ...action(), impactAtMs: 7000 } },
    data => { data.actors[0].action = { ...action(), script: 'damage()' } }, data => { data.targets = [] }
  ]
  for (const change of changes) { const raw = snapshot(); change(raw); assert.throws(() => engine.readCombatSnapshot(raw), /invalid combat/) }
  for (const change of [data => { data.actorId = 'other' }, data => { data.canCancel = true },
    data => { data.targets.push({ ...data.targets[0] }) }, data => { data.targets[0].label = 'bad\nlabel' },
    data => { data.actor.health = 30 }, data => { data.rngState = 100 }, data => { data.targets[0].damage = 3 }]) {
    const raw = view(); change(raw); assert.throws(() => engine.readCombatView(raw, '0'), /invalid combat/)
  }
})

test('attack frames reach the original trigger at impact and retain the final frame duration', () => {
  const a = action()
  assert.deepEqual([0, 1000, 2000, 2999, 3000, 3999, 4000, 5000, 6000, 9000].map(clock => engine.combatAnimationFrame(a, clock, 5, 2)),
    [0, 0, 1, 1, 2, 2, 3, 4, 4, 4])
  assert.equal(engine.combatAnimationFrame(a, 3000, 5, null), 2)
  assert.throws(() => engine.combatAnimationFrame(a, 1000, 5, 5), /action frame/)
})

function fixture() {
  const client = Object.create(engine.ClientEngine.prototype), events = new EventEmitter(), published = [], requests = []
  client.gameEngine = { events }; events.on('Player:CombatUpdated', state => published.push(state))
  client.ready = true; client.stopped = false; client.player = { id: '0' }
  client.authorityState = { revision: 4, mutationRevision: 4, actors: [{ id: '0' }], combat: snapshot() }
  client.combatState = { ...view(), status: 'ready', revision: 4, message: 'Ready' }
  client.invalidateConversation = () => {}; client.clearContainerInspection = () => {}
  client.authority = { nextId: 11, combat: async () => ({ status: 'completed', revision: client.authorityState.revision, result: view() }),
    attack: async (...args) => { requests.push(args); const result = view(); result.busy = true; result.canCancel = true; result.actor.action = action(); result.actor.pose = 'Attack'
      return { id: 11, status: 'accepted', revision: 5, result } } }
  const session = new engine.CombatSession(client); client.combatSession = session
  return { client, session, published, requests }
}
const confirm = (client, revision = 5, type = 'attack', id = 11) => {
  client.authorityState = { ...client.authorityState, revision, mutationRevision: revision,
    actors: [{ id: '0', lastCommand: { id, type, status: 'completed' } }] }
}

test('attack waits for matching public confirmation and artwork without predicting health or consuming RNG', async () => {
  const { client, session, published, requests } = fixture(), graphics = deferred()
  client.authorityVisualReady = graphics.promise
  let finished = false
  const request = session.attack(npcId).then(value => { finished = true; return value })
  await tick(); assert.deepEqual(requests, [['0', npcId, 4]]); assert.equal(finished, false)
  assert.equal(published.at(-1).actor.health, 25); assert.equal(published.at(-1).actor.action, null)
  confirm(client); await tick(); assert.equal(finished, false)
  graphics.resolve(); const result = await request
  assert.equal(result.status, 'ready'); assert.equal(result.busy, true); assert.equal(result.canCancel, true)
  assert.equal(result.actor.health, 25); assert.equal(session.busy, false)
  session.dispose()
})

test('stale target capabilities are independently refreshed once before composing an attack intention', async () => {
  const { client, session, requests } = fixture(); client.combatState.revision = 1
  let reads = 0
  client.authority.combat = async () => { reads++; client.authority.nextId = 12; return { status: 'completed', revision: 4, result: view() } }
  client.authority.attack = async (...args) => { requests.push(args); confirm(client, 5, 'attack', 12); return { id: 12, status: 'accepted', revision: 5, result: view() } }
  const result = await session.attack(npcId)
  assert.equal(reads, 1); assert.deepEqual(requests, [['0', npcId, 4]]); assert.equal(result.status, 'ready')
  session.dispose()
})

test('damage superseding an attack acknowledgement while artwork loads refreshes status without retrying damage', async () => {
  const { client, session, requests } = fixture(), graphics = deferred(); let reads = 0
  client.authorityVisualReady = graphics.promise
  client.authority.combat = async () => { reads++; const result = view(); result.actor.health = 20; return { status: 'completed', revision: 6, result } }
  const request = session.attack(npcId)
  confirm(client); await tick(); confirm(client, 6); graphics.resolve()
  const result = await request
  assert.equal(requests.length, 1); assert.equal(reads, 1); assert.equal(result.actor.health, 20); assert.equal(result.revision, 6)
  session.dispose()
})

test('combat request teardown and restored epochs cannot publish a late success', async () => {
  for (const mode of ['stop', 'restore']) {
    const { client, session, published } = fixture(), response = deferred()
    client.authority.attack = () => response.promise
    const request = session.attack(npcId), rejected = assert.rejects(request, /superseded/)
    if (mode === 'stop') { client.stopped = true; session.dispose() } else session.invalidate()
    const count = published.length
    response.resolve({ id: 11, status: 'accepted', revision: 5, result: view() })
    await rejected; assert.equal(published.length, count); assert.equal(session.busy, false)
    session.dispose()
  }
})

test('cancel uses its own capability and revision while normal gameplay is gated during attacks or incapacity', async () => {
  const { client, session, requests } = fixture()
  const own = client.authorityState.combat.actors[0]; own.action = action(); own.pose = 'Attack'
  client.combatState.actor = { ...own }; client.combatState.canCancel = true; client.combatState.busy = true
  assert.throws(() => client.assertAuthorityCommandReady(), /already attacking/)
  assert.doesNotThrow(() => client.assertAuthorityCommandReady({ allowCombatAction: true, allowUnable: true, allowPaused: true }))
  client.authority.cancelAttack = async (...args) => { requests.push(args); confirm(client, 5, 'cancel-attack'); return { id: 11, status: 'completed', revision: 5, result: view() } }
  await session.cancel(); assert.deepEqual(requests, [['0', 4]])
  own.action = null; own.life = 'unconscious'; client.authorityState.combat.actors[0] = own
  assert.throws(() => client.assertAuthorityCommandReady(), { code: 'UNCONSCIOUS' })
  own.life = 'dead'; assert.throws(() => client.assertAuthorityCommandReady(), { code: 'DEFEATED' })
  assert.doesNotThrow(() => client.assertAuthorityCommandReady({ allowCombatAction: true, allowUnable: true, allowPaused: true }))
  session.dispose()
})

test('public life overlays apply only to verified instances and restoration replaces the presentation timeline', () => {
  const client = Object.create(engine.ClientEngine.prototype), prototype = { combatLife: undefined }, player = Object.create(prototype), npc = Object.create(prototype)
  player.id = '0'; npc.sourcePath = npcId; npc.base = { type: 'Npc' }; client.player = player; client.map = npc.map = {}
  client.world = { entityManager: { entities: new Map([['npc', npc]]) } }
  const raw = snapshot(); raw.actors[1].life = 'dead'; raw.actors[1].pose = 'Death'
  const validated = engine.readCombatSnapshot(raw), entities = client.validateCombatEntities(validated)
  client.applyCombatProjection(validated, entities)
  assert.equal(npc.combatLife, 'dead'); assert.equal(Object.hasOwn(npc, 'combatLife'), true); assert.equal(prototype.combatLife, undefined)
  const bad = snapshot(); bad.actors[1].id = 'unknown'
  assert.throws(() => client.validateCombatEntities(bad), /Unknown/); assert.equal(npc.combatLife, 'dead')
  const restored = snapshot(); restored.epoch = 2; restored.clockMs = 0
  client.applyCombatProjection(restored, client.validateCombatEntities(restored))
  assert.equal(npc.combatLife, 'conscious'); assert.equal(client.npcVisualEpoch, 1)
  assert.throws(() => client.validateCombatEntities(validated), /timeline regressed/)
})

test('idle terminal poses finish beyond 150ms and paused projection frames stay frozen', () => {
  const client = Object.create(engine.ClientEngine.prototype), frames = [], death = actor(npcId)
  death.life = 'dead'; death.pose = 'Death'
  const sprite = { loading: false, totalFrames: 5, frameRate: 8, setFrame(frame) { frames.push(frame) } }
  client.combatProjection = { epoch: 1, clockMs: 1000, actors: [death] }
  client.combatEntities = new Map([[npcId, { visual: { classes: { current: { animation: 'Death', sprite } } } }]])
  client.combatPoseStarts = new Map([[npcId, { identity: '', clockMs: 1000 }]])
  client.authorityReceivedAt = performance.now() - 1500; client.authorityState = { pause: { paused: false } }
  client.updateCombatPresentation(); assert.equal(frames.at(-1), 4, 'idle corpse reaches and retains the terminal frame')
  client.authorityState.pause.paused = true; client.combatProjection.clockMs = 3000
  client.updateCombatPresentation(); client.authorityReceivedAt -= 10000; client.updateCombatPresentation()
  assert.deepEqual(frames.slice(-2), [2, 2], 'pause uses only the authoritative stopped game clock')
})

test('restoring an already unconscious or dead body selects its terminal frame even while paused', () => {
  for (const life of ['dead', 'unconscious']) {
    const client = Object.create(engine.ClientEngine.prototype), frames = [], row = actor()
    row.life = life; row.pose = life === 'dead' ? 'Death' : 'Unconscious'
    const sprite = { loading: false, totalFrames: 5, frameRate: 8, setFrame(frame) { frames.push(frame) } }
    const entity = { visual: { classes: { current: { animation: row.pose, sprite } } } }, entities = new Map([['0', entity]])
    client.combatProjection = { epoch: 1, clockMs: 10000, actors: [row] }; client.combatEntities = entities
    client.combatPoseStarts = new Map([['0', { identity: '', clockMs: 0 }]])
    client.authorityState = { pause: { paused: true } }; client.authorityReceivedAt = performance.now()
    client.applyCombatProjection({ epoch: 2, clockMs: 5000, actors: [row] }, entities)
    client.updateCombatPresentation(); assert.equal(frames.at(-1), 4)
    const conscious = { ...row, life: 'conscious', pose: 'Stand' }; client.applyCombatProjection({ epoch: 2, clockMs: 6000, actors: [conscious] }, entities)
    client.applyCombatProjection({ epoch: 2, clockMs: 7000, actors: [row] }, entities)
    client.updateCombatPresentation(); assert.equal(frames.at(-1), 0, 'a new life transition still starts its ordinary collapse')
  }
})

test('combat network methods send only owner intentions and expected revisions', async () => {
  const requests = [], client = Object.create(engine.AuthorityClient.prototype)
  client.command = (...args) => { requests.push(args); return Promise.resolve({}) }
  await client.combat('0'); await client.attack('0', npcId, 8); await client.cancelAttack('0', 9)
  assert.deepEqual(requests, [['0', 'combat', {}], ['0', 'attack', { targetId: npcId, expectedRevision: 8 }], ['0', 'cancel-attack', { expectedRevision: 9 }]])
})
