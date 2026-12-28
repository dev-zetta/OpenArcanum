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
const crypto = require('node:crypto') as typeof import('node:crypto')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const content = require('../../../examples/travel-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
before(async () => {
  const { build } = await import('esbuild')
  const bundle = await build({
    stdin: {
      contents: "export {createAuthorityServer} from './server/authority/AuthorityServer';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'world-travel-network.ts',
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
})
async function fixture(t: import('node:test').TestContext, sceneryScript?: string) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-travel-network-'))
  await fs.cp(path.join(root, 'examples/travel-workshop/data'), path.join(directory, 'data'), { recursive: true })
  if (sceneryScript) {
    const data = path.join(directory, 'data'),
      manifestPath = path.join(data, 'scripts/manifest.json')
    const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8')),
      entry = manifest.scripts.find(row => row.id === 'travel:door')
    await fs.writeFile(path.join(data, 'scripts', entry.compiled), sceneryScript)
    entry.sha256 = crypto.createHash('sha256').update(sceneryScript).digest('hex')
    await fs.writeFile(manifestPath, JSON.stringify(manifest))
    const bindingsPath = path.join(data, 'rules/ScriptBindings.json'),
      bindings = JSON.parse(await fs.readFile(bindingsPath, 'utf8'))
    bindings.objects[content.CAMP_EXIT_MARKER_ID] = bindings.objects[content.SCRIPTED_DOOR_ID]
    await fs.writeFile(bindingsPath, JSON.stringify(bindings))
    const sceneryPath = path.join(data, content.CAMP_EXIT_MARKER_ID),
      scenery = JSON.parse(await fs.readFile(sceneryPath, 'utf8'))
    // Keep this Use witness separate from the tile exit so approach cannot
    // activate travel before the object script runs.
    scenery.Base.location = [4, 4]
    await fs.writeFile(sceneryPath, JSON.stringify(scenery))
  }
  const server = make({
    dataPath: path.join(directory, 'data'),
    mapId: content.CAMP_MAP,
    checkpointPath: path.join(directory, 'world.json'),
    tickMs: 1000,
  })
  const clients: ReturnType<typeof io>[] = [],
    observed: ReturnType<AuthorityServer['getSnapshot']>[] = [],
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
    return result
  }
  async function observedRevision() {
    const deadline = performance.now() + 3000
    while (performance.now() < deadline) {
      const snapshot = observed.find(row => row.revision === server.revision)
      if (snapshot) return snapshot
      await new Promise(resolve => setTimeout(resolve, 5))
    }
    throw new Error('Observer did not receive the current travel snapshot')
  }
  return { server, session, owner, observer, observed, privateEvents, command, change, use, go, observedRevision }
}

function activePublic(snapshot: ReturnType<AuthorityServer['getSnapshot']>) {
  assert.equal(snapshot.version, AUTHORITY_PROTOCOL_VERSION)
  assert.deepEqual(snapshot.generatedNpcs, { version: 1, templates: [], objects: [] })
  const source = JSON.stringify(snapshot)
  for (const secret of [
    'rngState',
    'meleeSkill',
    'dodgeSkill',
    'criticalEffects',
    'completedEncounterIds',
    'experiencePoints',
    'inventory',
    'equipment',
    'scheduled',
  ])
    assert.equal(source.includes(`"${secret}":`), false, secret)
  for (const field of ['npcs', 'doors', 'containers', 'conversationTargets', 'scriptObjects', 'scriptTargets'] as const)
    for (const row of snapshot[field] || []) assert.ok(row.id.startsWith(`${snapshot.mapId}/`), `${field}: ${row.id}`)
  for (const actor of snapshot.combat?.actors || [])
    assert.ok(actor.id === '0' || actor.id.startsWith(`${snapshot.mapId}/`))
}

test('real owner and observer sockets retain their session across travel while old epochs and off-map targets reject', async t => {
  const f = await fixture(t),
    s = f.server,
    originalSockets = [f.owner.id, f.observer.id],
    originalAddress = s.httpServer!.address(),
    oldEpoch = s.mapEpoch
  const actor = s.player,
    items = s.ownership
  assert.equal((await f.change('travel', { targetId: content.CAMP_EXIT_ID }, f.observer)).code, 'FORBIDDEN')
  await f.use(content.ARMORY_ID)
  assert.equal((await f.change('take-all', { targetId: content.ARMORY_ID })).ok, true)
  const read = await f.command('inventory')
  assert.equal(read.result.items?.length ?? read.result.inventory?.items?.length, 4)
  const beforeItems = s.ownership.actorInventory()
  const accepted = await f.go(content.CAMP_EXIT_ID)
  assert.equal(accepted.mapId, content.CAMP_MAP)
  assert.equal(accepted.mapEpoch, oldEpoch)
  assert.equal(s.mapId, content.EXPEDITION_MAP)
  assert.equal(s.mapEpoch, oldEpoch + 1)
  assert.equal(s.player, actor)
  assert.equal(s.ownership, items)
  assert.deepEqual(s.ownership.actorInventory(), beforeItems)
  const arrival = await f.observedRevision()
  assert.equal(arrival.mapId, content.EXPEDITION_MAP)
  assert.equal(arrival.mapEpoch, s.mapEpoch)
  activePublic(arrival)
  const revision = s.revision,
    combat = s.combat.snapshot()
  assert.equal((await f.command('inventory', { mapEpoch: oldEpoch })).code, 'STALE_MAP')
  const offMap = await f.command('use', { targetId: content.CAMP_DOOR_ID })
  assert.equal(offMap.ok, false)
  assert.equal(offMap.mapId, content.EXPEDITION_MAP)
  assert.equal(offMap.mapEpoch, s.mapEpoch)
  assert.equal(s.revision, revision)
  assert.deepEqual(s.combat.snapshot(), combat)
  const current = await f.command('inventory')
  assert.equal(current.mapId, content.EXPEDITION_MAP)
  assert.equal(current.mapEpoch, s.mapEpoch)
  assert.equal((await f.command('inventory', {}, f.observer)).code, 'FORBIDDEN')
  await f.go(content.RETURN_EXIT_ID)
  activePublic(await f.observedRevision())
  assert.deepEqual([f.owner.id, f.observer.id], originalSockets)
  assert.deepEqual(s.httpServer!.address(), originalAddress)
  assert.equal(f.owner.connected, true)
  assert.equal(f.observer.connected, true)
  assert.deepEqual(f.privateEvents, [])
})

test('wire acknowledgements preserve cross-map real loot and active ground identity through a world checkpoint load', async t => {
  const f = await fixture(t),
    s = f.server,
    actor = s.player,
    originalSocket = f.owner.id
  await f.go(content.CAMP_EXIT_ID)
  await f.use(content.RELIC_BOX_ID)
  const relic = s.ownership.items.get(content.RELIC_ID)!.entity
  const take = await f.change('take', { targetId: content.RELIC_BOX_ID, itemId: content.RELIC_ID })
  assert.equal(take.ok, true, take.message)
  assert.equal(take.mapId, content.EXPEDITION_MAP)
  assert.equal(take.result.inventory.items[0].id, content.RELIC_ID)
  await f.go(content.RETURN_EXIT_ID)
  const dropped = await f.change('drop', { itemId: content.RELIC_ID })
  assert.equal(dropped.ok, true, dropped.message)
  const floor = await f.observedRevision()
  activePublic(floor)
  assert.equal(floor.mapId, content.CAMP_MAP)
  assert.equal(floor.groundItems[0].id, content.RELIC_ID)
  assert.equal(relic.map!.id, content.CAMP_MAP)
  assert.equal(s.ownership.items.get(content.RELIC_ID)!.entity, relic)
  assert.equal((await f.change('pickup', { targetId: content.RELIC_ID })).ok, true)
  await f.go(content.CAMP_EXIT_ID)
  assert.equal((await f.command('pause')).ok, true)
  assert.equal((await f.command('save')).ok, true)
  const epoch = s.mapEpoch,
    checkpoint = s.createCheckpoint()
  assert.equal((await f.command('resume')).ok, true)
  await f.go(content.RETURN_EXIT_ID)
  await f.use(content.STORAGE_ID)
  assert.equal((await f.change('put', { targetId: content.STORAGE_ID, itemId: content.RELIC_ID })).ok, true)
  assert.equal((await f.command('pause')).ok, true)
  const loaded = await f.command('load')
  assert.equal(loaded.ok, true, loaded.message)
  assert.equal(loaded.mapId, content.EXPEDITION_MAP)
  assert.ok(loaded.mapEpoch > epoch)
  const restored = await f.observedRevision()
  activePublic(restored)
  assert.equal(restored.mapId, content.EXPEDITION_MAP)
  assert.equal(restored.mapEpoch, loaded.mapEpoch)
  assert.deepEqual(s.createCheckpoint().ownership, checkpoint.ownership)
  assert.equal(s.player, actor)
  assert.equal(s.ownership.items.get(content.RELIC_ID)!.entity, relic)
  assert.equal(relic.item!.invLocation, 37)
  assert.equal(f.owner.id, originalSocket)
  assert.equal(f.owner.connected, true)
  assert.deepEqual(f.privateEvents, [])
})

test('Scenery Use executes modern travel with private effects and rejects an invented default atomically', async t => {
  const source = (
    runDefault: boolean,
  ) => `module.exports={id:'travel:door',name:'Owned Scenery travel witness',realm:'server',entryPoints:{0(ctx){
    ctx.shared.variable(0).value=73;ctx.ui.message('Scenery crossed the same world');
    ctx.game.teleport(ctx.triggerer,'Travel expedition',[2,5]);return {kind:'${runDefault ? 'run-default' : 'skip-default'}'};}}};`
  const f = await fixture(t, source(false)),
    s = f.server,
    actor = s.player,
    inventory = s.ownership
  const ownMessages: unknown[] = []
  f.owner.on('authority:presentation', event => ownMessages.push(event))
  assert.ok(s.getSnapshot()!.scriptTargets!.some(row => row.id === content.CAMP_EXIT_MARKER_ID))
  const result = await f.command('use', { targetId: content.CAMP_EXIT_MARKER_ID })
  assert.equal(result.ok, true, result.message)
  if (s.movement) s.advanceMovement(s.movement.startedAt + 120000)
  assert.equal(s.lastCommand?.status, 'completed')
  assert.equal(s.mapId, content.EXPEDITION_MAP)
  assert.equal(s.player, actor)
  assert.equal(s.ownership, inventory)
  assert.deepEqual([s.player.base.location.x, s.player.base.location.y], [2, 5])
  activePublic(await f.observedRevision())
  const deadline = performance.now() + 3000
  while (!ownMessages.length && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5))
  assert.equal(ownMessages.length, 1)
  assert.match(JSON.stringify(ownMessages), /Scenery crossed the same world/)
  assert.deepEqual(f.privateEvents, [])
  const g = await fixture(t, source(true)),
    prior = g.server.scripts.snapshot(),
    oldEpoch = g.server.mapEpoch
  const rejected = await g.command('use', { targetId: content.CAMP_EXIT_MARKER_ID })
  assert.equal(rejected.ok, true)
  if (g.server.movement) g.server.advanceMovement(g.server.movement.startedAt + 120000)
  assert.equal(g.server.lastCommand?.status, 'interrupted')
  assert.equal(g.server.lastCommand?.code, 'SCRIPT_FAULT')
  assert.equal(g.server.mapId, content.CAMP_MAP)
  assert.equal(g.server.mapEpoch, oldEpoch)
  assert.deepEqual(g.server.scripts.snapshot(), prior)
  assert.deepEqual(g.privateEvents, [])
})

test('a later world checkpoint apply fault rolls back map activation, occupancy, doors and real ownership', async t => {
  const f = await fixture(t),
    s = f.server,
    actor = s.player,
    ownership = s.ownership
  await f.go(content.CAMP_EXIT_ID)
  await f.use(content.EXPEDITION_DOOR_ID)
  await f.use(content.RELIC_BOX_ID)
  assert.equal((await f.change('take', { targetId: content.RELIC_BOX_ID, itemId: content.RELIC_ID })).ok, true)
  const target = s.createCheckpoint(),
    relic = s.ownership.items.get(content.RELIC_ID)!.entity
  await f.go(content.RETURN_EXIT_ID)
  await f.use(content.STORAGE_ID)
  assert.equal((await f.change('put', { targetId: content.STORAGE_ID, itemId: content.RELIC_ID })).ok, true)
  const before = s.createCheckpoint(),
    epoch = s.mapEpoch,
    active = s.map,
    point = [s.player.base.location.x, s.player.base.location.y] as const
  const candidate = s.validateCheckpoint(target),
    previousApply = candidate.combat.apply
  candidate.combat.apply = () => {
    throw new Error('Owned checkpoint commit failure witness')
  }
  assert.throws(() => s.applyCheckpoint(candidate), { code: 'CHECKPOINT_INVALID' })
  candidate.combat.apply = previousApply
  const after = s.createCheckpoint()
  delete (before as Partial<typeof before>).savedAt
  delete (after as Partial<typeof after>).savedAt
  assert.deepEqual(after, before)
  assert.equal(s.map, active)
  assert.equal(s.mapEpoch, epoch)
  assert.equal(active.getTile(...point)?.Pc?.['0'], actor)
  assert.equal(
    s.maps.get(content.EXPEDITION_MAP)!.getTile(target.actor.location[0], target.actor.location[1])?.Pc?.['0'],
    undefined,
  )
  assert.equal(s.player, actor)
  assert.equal(s.ownership, ownership)
  assert.equal(s.ownership.items.get(content.RELIC_ID)!.entity, relic)
  assert.equal(relic.item!.invLocation, 37)
})
