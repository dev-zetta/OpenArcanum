import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const syncFs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const Module = require('node:module') as typeof import('node:module')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
const root = path.resolve(__dirname, '../../..')
const dataPath = path.join(root, 'local-data')
const GUARDS = ['E505FDB4', 'E505FDB5'].map(prefix => `Bates Mansion Lev 2/Sector/1/1/Npc/${prefix}-0E4E-11D4-8F1D-00E02920220C.json`)
const available = syncFs.existsSync(path.join(dataPath, 'rules/OriginalWaypointProfiles.json')) &&
  syncFs.existsSync(path.join(dataPath, 'scripts/arcanum/dist/manifest.json'))
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
before(async () => {
  const { build } = await import('esbuild')
  const bundle = await build({ stdin: { contents: "export { createAuthorityServer } from './server/authority/AuthorityServer.ts';",
    resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'original-ai-network-tests.ts' },
    bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false,
    external: ['electron', 'workerpool'], loader: { '.glsl': 'text' } })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(bundle.outputFiles[0].text, compiled.filename); make = compiled.exports.createAuthorityServer
})
async function fixture(t: import('node:test').TestContext, boughtHouse = false) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-original-ai-'))
  const server = make({ dataPath, tickMs: 1000, checkpointPath: path.join(directory, 'checkpoint.json'),
    ...(boughtHouse ? { initialScriptFlags: { arcanum: { 2676: 1 } } } : {}) })
  const clients: ReturnType<typeof io>[] = [], snapshots: ReturnType<AuthorityServer['getSnapshot']>[] = []
  t.after(async () => { clients.forEach(socket => socket.disconnect()); await server.stop(); await fs.rm(directory, { recursive: true, force: true }) })
  const session = await server.start(); clearInterval(server.timer); server.timer = null
  let id = 0
  async function connect(role: 'owner' | 'observer') {
    const socket = io(session.url, { auth: { version: 27, token: role === 'owner' ? session.ownerToken : session.observerToken },
      transports: ['websocket'], autoConnect: false, reconnection: false, forceNew: true })
    clients.push(socket)
    if (role === 'observer') socket.on('authority:snapshot', value => snapshots.push(value))
    await new Promise<void>((resolve, reject) => { socket.once('connect', resolve); socket.once('connect_error', reject); socket.connect() })
    const joined = await socket.timeout(3000).emitWithAck('authority:join', { version: 27 })
    assert.equal(joined.ok, true)
    return socket
  }
  const owner = await connect('owner'), observer = await connect('observer')
  const command = (type: string, socket = owner) => socket.timeout(3000).emitWithAck('authority:command',
    { version: 27, id: ++id, actorId: '0', type })
  const tick = (count = 1) => { for (let i = 0; i < count; i++) server.advanceSimulation(server.scriptTickAt + 250) }
  const brains = () => server.ai.snapshot().brains
  return { server, directory, snapshots, observer, command, tick, brains }
}
function assertPrivate(snapshot: unknown) {
  for (const key of ['waypointIndex', 'selection', 'memory', 'scores', 'pendingDoor', 'aiPermissions', 'shared']) {
    assert.equal(JSON.stringify(snapshot).includes(`"${key}":`), false, key)
  }
}

test('local Bates guards advance recovered routes while idle, use radius arrival and publish only poses', { skip: !available }, async t => {
  const f = await fixture(t)
  assert.deepEqual(f.brains().map(row => row.id), GUARDS)
  assert.ok(f.brains().every(row => row.waypointIndex === 0 && !row.movement))
  assert.ok(GUARDS.every(id => !f.server.scripts.canRunAi(id)), 'heartbeat must grant permission first')
  const origins = f.brains().map(row => row.location)
  const visited = GUARDS.map(() => new Set<number>())
  let movementWitness = false
  for (let n = 0; n < 220; n++) {
    f.tick()
    f.brains().forEach((row, index) => {
      assert.equal(row.fault, null)
      visited[index].add(row.waypointIndex)
      if (row.movement) movementWitness = true
      const entity = [...f.server.map.entityManager.entities.values()].find(value => value.sourcePath === row.id)!
      assert.deepEqual([entity.base.location.x, entity.base.location.y], row.location)
      assert.equal(f.server.map.getTile(...row.location)!.Npc[entity.id], entity)
      assert.equal(entity.npc.aiProfile, undefined, 'reviewed bindings must not mutate original components')
    })
  }
  assert.equal(movementWitness, true)
  assert.ok(visited.every(indices => indices.has(0) && indices.has(1) && indices.has(2)), 'both routes must wrap, including duplicate points')
  assert.ok(f.brains().some((row, index) => JSON.stringify(row.location) !== JSON.stringify(origins[index])))
  assert.equal(f.server.getSnapshot().actors[0].lastCommand, null, 'NPC movement needs no owner input')
  const revision = f.server.getSnapshot().revision, until = Date.now() + 5000
  while (!f.snapshots.some(snapshot => snapshot.revision === revision) && Date.now() < until) {
    await new Promise(resolve => setTimeout(resolve, 20))
  }
  assert.ok(f.snapshots.some(snapshot => snapshot.revision === revision), 'observer must receive the final committed patrol pose')
  f.snapshots.forEach(assertPrivate)
  for (const row of f.server.getSnapshot().npcs) assert.deepEqual(Object.keys(row).sort(), ['id', 'location', 'movement', 'sourcePose'])
})

test('local Bates route progress and fractional movement round-trip while pause and IO freeze the clock', { skip: !available }, async t => {
  const f = await fixture(t)
  for (let n = 0; n < 30 && !f.brains().some(row => row.movement); n++) f.tick()
  assert.ok(f.brains().some(row => row.movement))
  assert.equal((await f.command('pause')).ok, true)
  assert.equal((await f.command('save', f.observer)).code, 'FORBIDDEN')
  assert.equal((await f.command('save')).ok, true)
  const saved = JSON.parse(await fs.readFile(path.join(f.directory, 'checkpoint.json'), 'utf8'))
  assert.equal(saved.version, 71); assert.equal(saved.ai.version, 2); assert.equal(saved.ai.maps[0].state.version, 4)
  assert.equal(saved.rulesVersion, 'movement-doors-ownership-attributes-weight-scripts-ai-equipment-combat-travel-creation-original-regions-dialogue-party-generators-calendar-social-campaign-merchant-items-containers-ground-tile-sector-follower-terrain-scripts-townmaps-relocations-jump-points-object-lights-object-terrain-runtime-references-source-ground-order-light-population-townmap-notes-skill-purchases-script-health-recovery-potions-eye-candy-item-decay-canonical-resources-item-spell-goals-live-casting-cancellation-realtime-actions-source-spell-world-source-pc-idle-checkpoints-junk-pile-maintenance-ordinary-item-actions-native-dialogue-rewards-original-script-loops-actor-metadata-native-vicinity-source-npc-idle-checkpoints-scalar-null-selectors-talk-hooks-queued-actor-turns-shared-animation-scheduler-npc-run-checkpoints-npc-movement-registry-source-equipment-source-npc-recurring-agendas-native-npc-pickup-targets-original-apprentice-training-source-pc-resting-standalone-source-resources-source-pc-nonfatal-script-damage-active-native-npc-healing-checkpoints-authoritative-ammunition-defender-attack-payload-portal-frame-data-concurrent-tasks-use-object-move-near-source-npc-portal-approach-script-portal-toggle-item-use-request-source-locks-starting-clothing-native-placement-pc-corpse-expiry-v102')
  assert.equal(saved.ai.maps[0].state.clockMs, saved.scripts.engine.clockMs)
  f.tick(10); assert.deepEqual(f.server.ai.snapshot(), saved.ai.maps[0].state)
  await f.command('resume')
  f.server.checkpointBusy = true; const before = f.server.ai.snapshot(); f.tick(10)
  assert.deepEqual(f.server.ai.snapshot(), before); f.server.checkpointBusy = false
  f.tick(15); assert.notDeepEqual(f.server.ai.snapshot(), saved.ai.maps[0].state)
  await f.command('pause')
  assert.equal((await f.command('load')).ok, true)
  assert.deepEqual(f.server.ai.snapshot(), saved.ai.maps[0].state)
  f.tick(5); assert.deepEqual(f.server.ai.snapshot(), saved.ai.maps[0].state)
  const incompatible = { ...saved, rulesVersion: 'movement-doors-ownership-attributes-weight-scripts-ai-doors-v15' }
  assert.throws(() => f.server.validateCheckpoint(incompatible), { code: 'CHECKPOINT_INCOMPATIBLE' })
  const invalid = structuredClone(saved); invalid.ai.maps[0].state.brains[0].waypointIndex = 3
  assert.throws(() => f.server.validateCheckpoint(invalid), { code: 'CHECKPOINT_INVALID' })
  assert.deepEqual(f.server.ai.snapshot(), saved.ai.maps[0].state)
  await f.command('resume'); f.tick(5)
  assert.notDeepEqual(f.server.ai.snapshot(), saved.ai.maps[0].state)
})

test('original house-purchase heartbeat disables reviewed patrols, clears reservations and remains saved', { skip: !available }, async t => {
  const f = await fixture(t, true), origins = f.brains().map(row => row.location)
  f.tick(12)
  for (const row of f.brains()) {
    const entity = [...f.server.map.entityManager.entities.values()].find(value => value.sourcePath === row.id)!
    assert.equal(entity.scriptOff, true)
    assert.equal(f.server.scripts.engine.binding(`${row.id}#19`).scriptId, '')
    assert.equal(row.movement, null); assert.equal(row.pendingDoor, null); assert.equal(row.selection, null)
  }
  assert.deepEqual(f.brains().map(row => row.location), origins)
  const saved = f.server.createCheckpoint()
  f.server.applyCheckpoint(f.server.validateCheckpoint(saved)); f.tick(30)
  assert.deepEqual(f.brains().map(row => row.location), origins)
  assert.ok(f.brains().every(row => !row.movement && !row.pendingDoor))
})
