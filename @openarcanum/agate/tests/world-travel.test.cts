import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
import type { Position } from '../dist-types/server/authority/AuthorityTypes'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const crypto = require('node:crypto') as typeof import('node:crypto')
const content = require('../../../examples/travel-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let api: {
  CHECKPOINT_SCHEMA_VERSION: number
  createAuthorityServer: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
  parseTravelRules: typeof import('../dist-types/shared/travel/Travel').parseTravelRules
}
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: `export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './server/authority/AuthorityServer'; export {parseTravelRules} from './shared/travel/Travel';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'world-travel-tests.ts',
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
async function fixture(t: import('node:test').TestContext, script?: string, sparse = false) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-world-travel-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  await fs.cp(path.join(root, 'examples/travel-workshop/data'), directory, { recursive: true })
  if (sparse) {
    // Owned geometry in a deliberately large coordinate space verifies host
    // allocation policy; this is not an original-map fidelity fixture.
    const filename = path.join(directory, content.CAMP_MAP, 'Map.json')
    const document = JSON.parse(await fs.readFile(filename, 'utf8'))
    document.width = 2000
    document.height = 2000
    document.loadedSectorRegion = { x: 0, y: 0, width: 1, height: 1 }
    await fs.writeFile(filename, JSON.stringify(document))
  }
  if (script) {
    const manifestPath = path.join(directory, 'scripts/manifest.json'),
      manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
    const entry = manifest.scripts.find(row => row.id === 'travel:door')
    await fs.writeFile(path.join(directory, 'scripts', entry.compiled), script)
    entry.sha256 = crypto.createHash('sha256').update(script).digest('hex')
    await fs.writeFile(manifestPath, JSON.stringify(manifest))
  }
  const server = api.createAuthorityServer({
    dataPath: directory,
    mapId: content.CAMP_MAP,
    checkpointPath: path.join(directory, 'saves/world.json'),
  })
  t.after(() => server.stop())
  await server.loadWorld()
  const events: { room: string; event: string; payload: unknown }[] = []
  const owner = {
    data: { joined: true, role: 'owner' },
    emit(event: string, payload: unknown) {
      events.push({ room: 'socket:owner', event, payload })
    },
  }
  server.io = {
    sockets: { sockets: new Map([['owned-owner', owner]]) },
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
  const command = (type: string, fields: object = {}) =>
    server.command(owner, {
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
  const go = async (id: string) => {
    const result = await command('travel', { targetId: id, expectedRevision: server.revision })
    assert.equal(result.ok, true, JSON.stringify(result))
    finish()
  }
  const use = async (id: string) => {
    const result = await command('use', { targetId: id })
    assert.equal(result.ok, true, JSON.stringify(result))
    finish()
    assert.equal(server.lastCommand?.status, 'completed')
  }
  return { server, directory, events, command, finish, go, use, owner }
}
function position(server: AuthorityServer): Position {
  return [server.player.base.location.x, server.player.base.location.y]
}

test('travel descriptor rejects aliases, duplicate original IDs and malformed endpoints', () => {
  const rules = JSON.parse(content.buildFiles().get('rules/Travel.json')!.toString())
  assert.equal(api.parseTravelRules(null), null)
  const parsed = api.parseTravelRules(rules)!
  assert.equal(Object.isFrozen(parsed), true)
  for (const change of [
    value => value.maps.push(value.maps[0]),
    value => (value.maps[1].mapListId = value.maps[0].mapListId),
    value => (value.exits[0].destinationMapId = 'absent'),
    value => (value.exits[0].destination[0] = 0.5),
    value => (value.maps[0].id = '../outside'),
    value => (value.entryMapId = 'absent'),
    value => value.exits.push({ ...value.exits[0], id: 'travel:duplicate' }),
  ]) {
    const altered = structuredClone(rules)
    change(altered)
    assert.throws(() => api.parseTravelRules(altered))
  }
})
test('the authority eagerly loads the declared sparse region rather than four million world sectors', async t => {
  const f = await fixture(t, undefined, true),
    s = f.server,
    camp = s.map
  assert.equal(camp.id, content.CAMP_MAP)
  assert.equal(camp.width, 2000)
  assert.equal(camp.height, 2000)
  assert.ok(camp.getTile(content.CAMP_EXIT_LOCATION[0], content.CAMP_EXIT_LOCATION[1])?.type)
  assert.equal(camp.isTileBlocked(64, 0), true)
  assert.equal(camp.getTile(64, 0) === null, true, 'outside-region tile is absent')
  const identity = s.contentIdentity,
    player = s.player
  await f.go(content.CAMP_EXIT_ID)
  await f.go(content.RETURN_EXIT_ID)
  assert.equal(s.map === camp, true, 'return preserves the camp map')
  assert.equal(s.player === player, true, 'return preserves the actor')
  assert.equal(s.contentIdentity, identity)
  assert.deepEqual(position(s), content.CAMP_RETURN_LOCATION)
})
test('exit travel retains exact actor, item, manager and world service instances and rejects old-map intentions', async t => {
  const f = await fixture(t),
    s = f.server,
    actor = s.player,
    manager = s.world.entityManager,
    ownership = s.ownership,
    equipment = s.equipment,
    progression = s.progression,
    scripts = s.scripts,
    combat = s.combat,
    camp = s.map,
    sword = s.ownership.items.get(content.SWORD_ID)!.entity,
    originalInvLocation = sword.item!.invLocation,
    identity = s.contentIdentity
  await f.use(content.ARMORY_ID)
  const take = await f.command('take-all', { targetId: content.ARMORY_ID, expectedRevision: s.revision })
  assert.equal(take.ok, true)
  assert.equal(
    (await f.command('equip', { itemId: content.SWORD_ID, slot: 'weapon', expectedRevision: s.revision })).ok,
    true,
  )
  const inventory = s.ownership.actorInventory(),
    oldEpoch = s.mapEpoch
  await f.go(content.CAMP_EXIT_ID)
  assert.equal(s.mapId, content.EXPEDITION_MAP)
  assert.deepEqual(position(s), content.EXPEDITION_START)
  assert.equal(s.player === actor, true, 'travel preserves the actor')
  assert.equal(s.world.entityManager === manager, true, 'travel preserves the Manager')
  assert.equal(s.ownership === ownership, true, 'travel preserves ownership')
  assert.equal(s.equipment === equipment, true, 'travel preserves equipment')
  assert.equal(s.progression === progression, true, 'travel preserves progression')
  assert.equal(s.scripts === scripts, true, 'travel preserves scripts')
  assert.equal(s.combat === combat, true, 'travel preserves combat')
  assert.equal(s.ownership.items.get(content.SWORD_ID)!.entity === sword, true, 'travel preserves the sword allocation')
  assert.equal(sword.item!.invLocation, originalInvLocation)
  assert.deepEqual(s.ownership.actorInventory(), inventory)
  assert.equal(s.contentIdentity, identity)
  assert.equal(s.mapEpoch, oldEpoch + 1)
  assert.equal(
    camp.getTile(content.CAMP_EXIT_LOCATION[0], content.CAMP_EXIT_LOCATION[1])?.Pc?.['0'] === undefined,
    true,
    'actor leaves the camp tile',
  )
  assert.equal(
    s.map.getTile(content.EXPEDITION_START[0], content.EXPEDITION_START[1])?.Pc?.['0'] === actor,
    true,
    'destination tile contains the actor',
  )
  assert.deepEqual(
    s.getSnapshot()!.doors.map(row => row.id),
    [content.EXPEDITION_DOOR_ID],
  )
  assert.equal((await f.command('use', { targetId: content.CAMP_DOOR_ID })).ok, false)
  const stale = await f.command('inventory', { mapEpoch: oldEpoch })
  assert.equal(stale.ok, false)
  assert.ok('code' in stale)
  assert.equal(stale.code, 'STALE_MAP')
  const replay = await s.command(f.owner, {
    version: AUTHORITY_PROTOCOL_VERSION,
    actorId: '0',
    id: s.lastCommandId,
    type: 'inventory',
    mapEpoch: s.mapEpoch,
  })
  assert.ok('code' in replay)
  assert.equal(replay.code, 'REPLAYED_COMMAND')
  await f.go(content.RETURN_EXIT_ID)
  assert.equal(s.map === camp, true, 'return reuses the camp map')
  assert.deepEqual(position(s), content.CAMP_RETURN_LOCATION)
  assert.equal(s.player === actor, true, 'return reuses the actor')
  assert.equal(s.ownership === ownership, true, 'return reuses ownership')
  const gear = s.equipment.view()
  assert.ok(gear.supported)
  assert.equal(gear.weapon?.itemId, content.SWORD_ID)
  assert.equal([...manager.entities.values()].filter(entity => entity.id === '0').length, 1)
})
test('live references follow direct travel and a carried item dropped on another map, including fresh checkpoint restore', async t => {
  const f = await fixture(t),
    s = f.server,
    references = (s as any).liveReferences
  const relic = s.ownership.items.get(content.RELIC_ID)!.entity,
    relicHandle = references.handleFor(relic),
    playerHandle = references.handleFor(s.player)
  const find = (handle: { low: number; high: number }) =>
    s
      .createCheckpoint()
      .objectReferences.rows.find(row => row.handle.low === handle.low && row.handle.high === handle.high)!
  await f.go(content.CAMP_EXIT_ID)
  assert.equal(find(playerHandle).mapId, content.EXPEDITION_MAP)
  await f.use(content.RELIC_BOX_ID)
  assert.equal((await f.command('take-all', { targetId: content.RELIC_BOX_ID, expectedRevision: s.revision })).ok, true)
  await f.go(content.RETURN_EXIT_ID)
  assert.equal(find(playerHandle).mapId, content.CAMP_MAP)
  const dropped = await f.command('drop', { itemId: content.RELIC_ID, expectedRevision: s.revision })
  assert.equal(dropped.ok, true, JSON.stringify(dropped))
  const moved = find(relicHandle)
  assert.equal(moved.mapId, content.CAMP_MAP)
  assert.equal(references.lookupCurrent(Buffer.from(moved.rawObjectId, 'hex'), content.EXPEDITION_MAP), null)
  assert.equal(references.lookupCurrent(Buffer.from(moved.rawObjectId, 'hex'), content.CAMP_MAP).executable, true)
  const saved = s.createCheckpoint(),
    fresh = api.createAuthorityServer({ dataPath: f.directory, mapId: content.CAMP_MAP })
  t.after(() => fresh.stop())
  await fresh.loadWorld()
  assert.notEqual(fresh.createCheckpoint().objectReferences.namespace, saved.objectReferences.namespace)
  fresh.applyCheckpoint(fresh.validateCheckpoint(saved))
  assert.deepEqual(fresh.createCheckpoint().objectReferences, saved.objectReferences)
  const restored = (fresh as any).liveReferences.resolve(relicHandle)
  assert.equal(restored.entity === fresh.ownership.items.get(content.RELIC_ID)!.entity, true)
  assert.equal(restored.mapId, content.CAMP_MAP)
  assert.equal(Object.hasOwn(fresh.getSnapshot()!, 'objectReferences'), false)
})
test('script scheduler and inactive-map patrol keep their world state across an expedition and checkpoint restore', async t => {
  const f = await fixture(t),
    s = f.server
  await f.use(content.SCRIPTED_DOOR_ID)
  const guide = [...s.map.entityManager.entities.values()].find(entity => entity.sourcePath === content.GUIDE_ID)!
  assert.equal(guide.scriptOff, true)
  assert.equal(s.scripts.snapshot().engine.scheduled.length, 1)
  await f.go(content.CAMP_EXIT_ID)
  const saved = s.createCheckpoint(),
    epoch = s.mapEpoch
  assert.equal(saved.version, api.CHECKPOINT_SCHEMA_VERSION)
  assert.equal(saved.mapId, content.EXPEDITION_MAP)
  assert.equal(saved.ai.version, 2)
  assert.ok('maps' in saved.ai)
  assert.equal(saved.ai.maps.length, 2)
  const initialPatrol = JSON.stringify(s.ais.get(content.CAMP_MAP)!.snapshot()),
    now = s.scriptTickAt
  for (let tick = 1; tick <= 20; tick++) s.advanceSimulation(now + tick * 250)
  assert.equal(s.scripts.snapshot().engine.scheduled.length, 0)
  assert.notEqual(JSON.stringify(s.ais.get(content.CAMP_MAP)!.snapshot()), initialPatrol)
  assert.equal(
    f.events.filter(
      event => event.event === 'authority:presentation' && /while you were away/i.test(JSON.stringify(event.payload)),
    ).length,
    1,
  )
  assert.equal(
    s.getSnapshot()!.npcs.some(row => row.id === content.PATROLLER_ID),
    false,
  )
  await f.go(content.RETURN_EXIT_ID)
  await f.use(content.SCRIPTED_DOOR_ID)
  assert.equal(guide.scriptOff, false)
  s.applyCheckpoint(s.validateCheckpoint(saved))
  assert.equal(s.mapId, content.EXPEDITION_MAP)
  assert.equal(guide.scriptOff, true)
  assert.ok(s.mapEpoch > epoch)
  assert.equal(s.scripts.snapshot().engine.scheduled.length, 1)
  assert.deepEqual(s.createCheckpoint().ai, saved.ai)
  assert.deepEqual(s.createCheckpoint().doors, saved.doors)
  const malformed = structuredClone(saved)
  assert.ok('maps' in malformed.ai)
  malformed.ai.maps[1].mapId = content.CAMP_MAP
  const before = s.createCheckpoint()
  assert.throws(() => s.validateCheckpoint(malformed))
  assert.deepEqual(s.createCheckpoint().ownership, before.ownership)
})
test('original teleport operands resolve MapList identity and reverse coordinates once; later faults roll everything back', async t => {
  const moduleSource = (fault: boolean) =>
    `module.exports={id:'travel:door',name:'Original teleport witness',realm:'server',entryPoints:{0(ctx){ctx.shared.variable(0).value=42;ctx.at(3);ctx.game.actions.teleport(ctx.triggerer,5001,5,2);${fault ? 'ctx.at(7);ctx.game.actions.getStoryState(ctx.localNumber(0));' : ''}return {kind:'skip-default'};}}};`
  const f = await fixture(t, moduleSource(false)),
    s = f.server,
    actor = s.player
  await f.use(content.SCRIPTED_DOOR_ID)
  assert.equal(s.mapId, content.EXPEDITION_MAP)
  assert.deepEqual(position(s), [2, 5])
  assert.equal(s.player === actor, true, 'script teleport preserves the actor')
  const g = await fixture(t, moduleSource(true)),
    prior = g.server.scripts.snapshot(),
    epoch = g.server.mapEpoch
  const result = await g.command('use', { targetId: content.SCRIPTED_DOOR_ID })
  g.finish()
  assert.equal(result.ok, true, 'the approach is accepted before the script runs')
  assert.equal(g.server.lastCommand?.status, 'interrupted')
  assert.match(g.server.lastCommand!.message!, /getStoryState/)
  assert.equal(g.server.mapId, content.CAMP_MAP)
  assert.equal(g.server.mapEpoch, epoch)
  assert.deepEqual(g.server.scripts.snapshot(), prior)
  assert.equal(
    g.events.some(row => row.event === 'authority:presentation'),
    false,
  )
})
test('a blocked travel destination keeps the source world and its actor occupancy intact', async t => {
  const f = await fixture(t),
    s = f.server,
    destination = s.maps.get(content.EXPEDITION_MAP)!,
    tile = destination.getTile(content.EXPEDITION_START[0], content.EXPEDITION_START[1])!
  tile.blocked = true
  const epoch = s.mapEpoch
  await f.go(content.CAMP_EXIT_ID)
  assert.equal(s.mapId, content.CAMP_MAP)
  assert.deepEqual(position(s), content.CAMP_EXIT_LOCATION)
  assert.equal(s.mapEpoch, epoch)
  assert.equal(s.lastCommand?.status, 'interrupted')
  assert.equal(s.lastCommand?.code, 'TRAVEL_UNAVAILABLE')
  assert.equal(
    s.map.getTile(content.CAMP_EXIT_LOCATION[0], content.CAMP_EXIT_LOCATION[1])?.Pc?.['0'] === s.player,
    true,
    'blocked travel retains source actor occupancy',
  )
  tile.blocked = false
  await f.go(content.CAMP_EXIT_ID)
  assert.equal(s.mapId, content.EXPEDITION_MAP)
  assert.equal(s.lastCommand?.type, 'travel')
  assert.equal(s.lastCommand?.status, 'completed')
})

test('a delayed teleport terminalizes the interrupted approach instead of leaving its command accepted', async t => {
  const script = `module.exports={id:'travel:door',name:'Delayed travel witness',realm:'server',entryPoints:{
    0(ctx){ctx.game.schedule('travel:door',1,10,{playerId:ctx.playerObject.id});return {kind:'skip-default'};},
    10(ctx){ctx.game.teleport(ctx.playerObject,'Travel expedition',[2,5]);return {kind:'skip-default'};}}};`
  const f = await fixture(t, script),
    s = f.server
  await f.use(content.SCRIPTED_DOOR_ID)
  const moving = await f.command('move', { target: [3, 5] })
  assert.equal(moving.ok, true)
  assert.ok(s.movement)
  const commandId = s.movement.commandId,
    epoch = s.mapEpoch
  s.advanceSimulation(s.scriptTickAt + 250)
  assert.equal(s.mapId, content.EXPEDITION_MAP)
  assert.equal(s.mapEpoch, epoch + 1)
  assert.equal(s.movement === null, true, 'teleport clears the interrupted movement')
  assert.equal(s.lastCommand?.id, commandId)
  assert.equal(s.lastCommand?.status, 'interrupted')
  assert.equal(s.lastCommand?.code, 'MAP_CHANGED')
  assert.deepEqual(position(s), [2, 5])
})
