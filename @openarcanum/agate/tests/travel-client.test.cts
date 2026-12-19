const { critterTerrain, bindClientCritterWorld, clientCritterManager, registerClientCritter } =
  require('./fixtures/client-critter-frame.cts') as import('./fixtures/client-critter-frame.cjs').ClientCritterFrameFixtures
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
    export * from './client/ClientTravelTypes.ts';
    export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol';
    export {default as AGate} from './AGate.ts';
    export {default as Manager} from './shared/entity/Manager';export {default as Prototype} from './shared/entity/Prototype';
    export {default as ClientEngine} from './client/ClientEngine.ts';
    export {default as AuthorityClient} from './client/network/AuthorityClient.ts';
    export {default as GameWorld} from './shared/GameWorld.ts';
    export {default as GameMap} from './shared/map/GameMap.ts';
    export {default as Location} from './shared/Location.ts';
    export {default as Scene} from './client/Scene.ts';
    export {default as PIXI} from './client/libs/PIXI.ts';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'travel-client-entry.ts',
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
const camp = 'Travel camp',
  expedition = 'Travel expedition',
  exit = 'travel:camp-to-expedition'
const projection = () => ({
  mapIds: [camp, expedition],
  targets: [{ id: exit, label: 'Travel to expedition', location: [11, 5], destinationMapId: expedition }],
})
const snapshot = (revision = 1, mapId = camp, mapEpoch = 1) => ({
  version: engine.AUTHORITY_PROTOCOL_VERSION,
  critterTerrain: critterTerrain('0'),
  revision,
  mutationRevision: revision,
  mapId,
  mapEpoch,
  travel: projection(),
  scriptEpoch: mapEpoch,
  scriptObjects: [],
  generatedNpcs: { version: 1, templates: [], objects: [] },
  nativeContainers: { version: 1, templates: [], objects: [] },
  nativeItems: { version: 1, templates: [], objects: [] },
  itemLifecycle: { version: 1, objects: [] },
  managedNpcs: { version: 1, objects: [] },
  npcs: [],
  actors: [{ id: '0', location: [2, 5], movement: null, lastCommand: null }],
})
const deferred = () => {
  let resolve!: (value?: unknown) => void
  const promise = new Promise(yes => {
    resolve = yes
  })
  return { promise, resolve }
}
const tick = () => new Promise(resolve => setTimeout(resolve, 15))

test('travel projection validates its registry, advertised exits and copied coordinates', () => {
  const raw = projection(),
    result = engine.readTravelSnapshot(raw, camp, 1)
  raw.targets[0].location[0] = 2
  raw.mapIds.pop()
  assert.deepEqual(result.targets[0].location, [11, 5])
  assert.deepEqual(result.mapIds, [camp, expedition])
  assert.equal(engine.readTravelSnapshot(undefined, camp, undefined), undefined)
  for (const change of [
    data => {
      data.mapIds.push(camp)
    },
    data => {
      data.mapIds = ['../other', expedition]
    },
    data => {
      data.targets[0].destinationMapId = 'unknown'
    },
    data => {
      data.targets.push({ ...data.targets[0] })
    },
    data => {
      data.targets[0].location[0] = -1
    },
    data => {
      data.targets[0].destination = [2, 2]
    },
    data => {
      data.private = true
    },
  ]) {
    const value = projection()
    change(value)
    assert.throws(() => engine.readTravelSnapshot(value, camp, 1), /invalid travel/)
  }
  assert.throws(() => engine.readTravelSnapshot(projection(), camp, 0), /invalid travel/)
  assert.throws(() => engine.readTravelSnapshot(undefined, camp, 1), /invalid travel/)
})

test('scripted object targets are explicit server capabilities with no client script or destination fields', () => {
  const raw = [
    { id: 'Travel camp/Sector/0/0/Scenery/stairs.json', kind: 'script', label: 'Use', location: [4, 5], usable: true },
  ]
  const result = engine.readScriptUseTargets(raw)
  raw[0].location[0] = 1
  assert.deepEqual(result[0].location, [4, 5])
  for (const fields of [
    { script: 'teleport()' },
    { destinationMapId: expedition },
    { usable: false },
    { kind: 'door' },
  ]) {
    assert.throws(() => engine.readScriptUseTargets([{ ...result[0], ...fields }]), /invalid travel/)
  }
})

test('map epoch wire validation accepts a real boundary and rejects mismatched or regressing map identities', () => {
  const version = engine.AUTHORITY_PROTOCOL_VERSION
  for (const mode of ['valid', 'same-epoch', 'old-epoch', 'registry']) {
    const received = [],
      errors = [],
      wire = new engine.AuthorityClient(
        { protocolVersion: version },
        { onSnapshot: value => received.push(value), onError: error => errors.push(error) },
      )
    wire.receiveSnapshot(snapshot())
    const next = snapshot(2, expedition, 2)
    if (mode === 'same-epoch') next.mapEpoch = 1
    if (mode === 'old-epoch') {
      wire.receiveSnapshot(snapshot(2, camp, 3))
      next.revision = next.mutationRevision = 3
    }
    if (mode === 'registry') next.travel.mapIds.push('Unexpected map')
    wire.receiveSnapshot(next)
    assert.equal(errors.length, mode === 'valid' ? 0 : 1)
    if (mode === 'valid') {
      assert.equal(received.length, 2)
      assert.equal(wire.snapshot.mapId, expedition)
      assert.equal(wire.snapshot.mapEpoch, 2)
    }
    wire.close()
  }
})

test('all world commands carry their captured map epoch and stale private acknowledgements cannot cross it', async () => {
  const version = engine.AUTHORITY_PROTOCOL_VERSION
  const sent = [],
    wire = new engine.AuthorityClient({ protocolVersion: version }, { onSnapshot() {}, onError() {} })
  wire.nextId = 10
  wire.snapshot = snapshot()
  wire.socket = {
    connected: true,
    timeout() {
      return this
    },
    async emitWithAck(_name, value) {
      sent.push(value)
      if (value.type === 'inventory') wire.snapshot = snapshot(3, expedition, 2)
      return {
        ok: true,
        version,
        id: value.id,
        actorId: '0',
        status: 'completed',
        revision: 2,
        mapId: camp,
        mapEpoch: 1,
      }
    },
    removeAllListeners() {},
    disconnect() {},
  }
  await wire.travel('0', exit, 1)
  await assert.rejects(wire.inventory('0'), { code: 'STALE_MAP' })
  assert.deepEqual(sent, [
    { version, id: 10, actorId: '0', type: 'travel', targetId: exit, expectedRevision: 1, mapEpoch: 1 },
    { version, id: 11, actorId: '0', type: 'inventory', mapEpoch: 1 },
  ])
  wire.close()
})

test('World map loading is single-flight and a return visit preserves the same loaded map', async () => {
  const previous = globalThis.AGate,
    gate = deferred()
  let reads = 0,
    landings = 0
  globalThis.AGate = Object.assign(Object.create(previous || null), { getDataPath: id => id })
  try {
    const world = Object.create(engine.GameWorld.prototype),
      map = {
        isLoaded: false,
        async load() {
          reads++
          await gate.promise
          this.isLoaded = true
        },
        async ensureLocationLoaded() {
          landings++
        },
      }
    world.maps = new Map([[camp, map]])
    const first = world.loadMap(camp),
      second = world.loadMap(camp)
    assert.equal(reads, 1)
    gate.resolve()
    assert.equal((await first) === map, true, 'retained allocation identity')
    assert.equal((await second) === map, true, 'retained allocation identity')
    assert.equal((await world.loadMap(camp, new engine.Location([2, 5]))) === map, true, 'retained allocation identity')
    assert.equal(reads, 1)
    assert.equal(landings, 1)
  } finally {
    globalThis.AGate = previous
  }
})

test('sector identity survives grid-cache eviction and simultaneous requests do not clone occupants', async () => {
  let reads = 0
  const tiles = Array.from({ length: 64 }, () => Array.from({ length: 64 }, () => ({ type: 'Tile' })))
  const gameEngine = {
    events: new EventEmitter(),
    assetLoader: {
      async loadJsonFile() {
        reads++
        return { tiles }
      },
    },
  }
  const map = new engine.GameMap({ gameEngine }, camp)
  map.path = camp
  map.width = map.height = 1
  map.loadEntities = async () => {}
  const [first, second] = await Promise.all([map.loadSector(0, 0), map.loadSector(0, 0)])
  first.persistentFixture = 'changed'
  map.sectors.clear()
  assert.equal(first === second, true, 'retained allocation identity')
  assert.equal((await map.loadSector(0, 0)) === first, true, 'retained allocation identity')
  assert.equal(map.getSector(0, 0) === first, true, 'retained allocation identity')
  assert.equal(reads, 1)
  assert.equal(map.getSector(0, 0).persistentFixture, 'changed')
})

test('moving the existing player between maps removes source sector and tile occupancy', () => {
  const makeMap = id => {
    const tile = { Pc: {} },
      sector = {
        entities: new Map(),
        getTileFromLocation: () => tile,
        removeEntityFromTile: (_tile, entity) => {
          delete tile.Pc[entity.id]
        },
        addEntity(entity) {
          this.entities.set(entity.id, entity)
          tile.Pc[entity.id] = entity
        },
      }
    return { id, sector, tile, getSectorFromLocation: () => sector, getTile: () => tile }
  }
  const source = makeMap(camp),
    destination = makeMap(expedition),
    player = { id: '0', base: { location: new engine.Location([11, 5]) }, map: source, equipmentFixture: 'retained' }
  source.sector.addEntity(player)
  engine.GameWorld.prototype.placeEntity.call({}, player, destination, new engine.Location([2, 5]))
  assert.equal(source.sector.entities.size, 0)
  assert.deepEqual(source.tile.Pc, {})
  assert.equal(destination.sector.entities.get('0') === player, true, 'retained allocation identity')
  assert.equal(destination.tile.Pc['0'] === player, true, 'retained allocation identity')
  assert.equal(player.map === destination, true, 'retained allocation identity')
  assert.equal(player.equipmentFixture, 'retained')
  assert.deepEqual(engine.Location.transformToRaw(player.base.location), [2, 5])
})

test('cross-sector movement transfers registry membership and a rejected event hook changes no occupancy', () => {
  const events = new EventEmitter(),
    map = new engine.GameMap({ gameEngine: { events } }, camp)
  const originTile = { Pc: {} },
    targetTile = { Pc: {} },
    player = { id: '0', base: { type: 'Pc' } }
  const makeSector = tile => ({
    entities: new Map(),
    getTileFromLocation: () => tile,
    removeEntityFromTile(_tile, entity) {
      delete tile.Pc[entity.id]
    },
    addEntityToTile(_tile, entity) {
      tile.Pc[entity.id] = entity
    },
  })
  const source = makeSector(originTile),
    destination = makeSector(targetTile)
  source.entities.set('0', player)
  originTile.Pc['0'] = player
  map.getSector = x => (x === 0 ? source : destination)
  const reject = () => {
    throw new Error('Hook rejected crossing')
  }
  events.on('Entity:MoveToSector', reject)
  assert.throws(
    () => map.moveEntity(player, new engine.Location([63, 5]), new engine.Location([64, 5])),
    /Hook rejected/,
  )
  assert.equal(source.entities.get('0') === player, true, 'retained allocation identity')
  assert.equal(originTile.Pc['0'] === player, true, 'retained allocation identity')
  assert.equal(destination.entities.size, 0)
  events.off('Entity:MoveToSector', reject)
  map.moveEntity(player, new engine.Location([63, 5]), new engine.Location([64, 5]))
  assert.equal(source.entities.size, 0)
  assert.deepEqual(originTile.Pc, {})
  assert.equal(destination.entities.get('0') === player, true, 'retained allocation identity')
  assert.equal(targetTile.Pc['0'] === player, true, 'retained allocation identity')
})

test('Scene retires and reuses map roots while preserving sprites and shared atlas textures', async () => {
  const scene = Object.create(engine.Scene.prototype),
    stage = new engine.PIXI.Container(),
    sprite = new engine.PIXI.Sprite()
  scene.client = { player: { visual: { classes: { current: { sprite: { iso: sprite } } } } } }
  scene.renderer = { stage, clearViewportCulling() {} }
  scene.addMapLighting = async () => {}
  const source = Object.assign(Object.create(null), { path: camp, getActiveSectors: () => [] }),
    destination = Object.assign(Object.create(null), { path: expedition, getActiveSectors: () => [] })
  await scene.addMap(source)
  source.objectGroup.addChild(sprite)
  const root = source.rootGroup,
    texture = sprite.texture
  await scene.addMap(destination)
  assert.equal(root.parent === null, true, 'retained allocation identity')
  assert.equal(root.destroyed, false)
  assert.equal(sprite.destroyed, false)
  assert.equal(texture.destroyed, false)
  assert.equal(sprite.parent === null, true, 'retained allocation identity')
  await scene.addMap(source)
  assert.equal(source.rootGroup, root)
  assert.equal(root.parent === stage, true, 'retained allocation identity')
  assert.equal(destination.rootGroup.parent === null, true, 'retained allocation identity')
  assert.equal(stage.children.length, 1)
})

test('a held portable relic detaches from the departed active root, preserves its home instance and reattaches on its next drop', async () => {
  const makeMap = id => {
    const tile = { type: 'Tile', Generic: {} },
      sector = {
        entities: new Map(),
        getTileFromLocation: () => tile,
        removeEntityFromTile(_tile, entity) {
          delete tile.Generic[entity.id]
        },
        addEntity(entity) {
          this.entities.set(entity.id, entity)
          tile.Generic[entity.id] = entity
        },
      }
    return {
      id,
      objectGroup: new engine.PIXI.Container(),
      sector,
      getSectorFromLocation: () => sector,
      getTile: () => tile,
      moveEntity() {},
    }
  }
  const source = makeMap(expedition),
    destination = makeMap(camp),
    stage = new engine.PIXI.Container(),
    iso = new engine.PIXI.Sprite()
  stage.addChild(destination.objectGroup)
  source.objectGroup.addChild(iso)
  const sprite = {
    iso,
    setPosition(x, y) {
      iso.position.set(x, y)
    },
  }
  const relic = {
    id: 'relic',
    sourcePath: `${expedition}/Sector/0/0/Generic/relic.json`,
    map: source,
    ground: true,
    base: { type: 'Generic', prototype: 900007, flags: new Set(['NoBlock']), location: new engine.Location([4, 5]) },
    item: { groundTransferSupported: true },
    visual: { classes: { current: { sprite } } },
  }
  source.sector.addEntity(relic)
  const client = Object.create(engine.ClientEngine.prototype)
  client.gameEngine = { events: new EventEmitter() }
  client.map = destination
  client.mapGeneration = 1
  client.authorityState = { mapEpoch: 2 }
  client.world = {
    entityManager: { entities: new Map([['relic', relic]]) },
    placeEntity: engine.GameWorld.prototype.placeEntity,
  }
  client.scene = {
    async addEntity(entity, target) {
      assert.equal(entity, relic)
      target.addChild(entity.visual.classes.current.sprite.iso)
    },
    sortGroup() {},
  }
  const row = (mapId, location) => ({
    id: relic.sourcePath,
    kind: 'ground',
    label: 'Relic',
    type: 'Generic',
    prototypeId: 900007,
    mapId,
    location,
  })
  client.applyAuthorityGroundItems([row(camp, [2, 5])])
  await client.groundVisualReady
  assert.equal(relic.map === destination, true, 'retained allocation identity')
  assert.equal(iso.parent === destination.objectGroup, true, 'retained allocation identity')
  client.applyAuthorityGroundItems([])
  await client.groundVisualReady
  assert.equal(relic.map === source, true, 'held geometry returns to its immutable home map')
  assert.equal(relic.ground, false)
  assert.equal(iso.visible, false)
  assert.equal(iso.parent === null, true, 'retained allocation identity')
  assert.equal(destination.objectGroup.children.length, 0, 'the active camp root retains no hidden held sprite')
  stage.removeChildren()
  stage.addChild(source.objectGroup)
  client.map = source
  client.authorityState.mapEpoch = 3
  client.applyAuthorityGroundItems([])
  await client.groundVisualReady
  assert.equal(iso.parent === null, true, 'returning to its home map cannot reattach a held relic')
  client.applyAuthorityGroundItems([row(expedition, [6, 5])])
  await client.groundVisualReady
  assert.equal(iso.parent === source.objectGroup, true, 'retained allocation identity')
  assert.equal(iso.visible, true)
  assert.equal(relic.visual.classes.current.sprite === sprite, true, 'retained allocation identity')
  assert.equal(client.world.entityManager.entities.get('relic'), relic)
  assert.equal(stage.children.length, 1)
  assert.equal(source.objectGroup.children.length, 1)
})

function activationFixture() {
  const client = Object.create(engine.ClientEngine.prototype),
    events = new EventEmitter(),
    published = [],
    applied = [],
    placements = [],
    draws = [],
    gate = deferred()
  client.gameEngine = { events }
  events.on('World:TravelUpdated', value => published.push(value))
  client.ready = true
  client.stopped = false
  client.mapGeneration = 0
  client.activeMapEpoch = 1
  client.mapLoading = false
  client.mapActivationPending = false
  client.mapVisualReady = Promise.resolve()
  client.mapPresentationQueue = []
  for (const field of [
    'npcPoses',
    'npcEntities',
    'npcDirections',
    'npcSpriteLoads',
    'combatEntities',
    'combatPoseStarts',
    'scriptSpriteLoads',
    'scriptObjects',
  ])
    client[field] = new Map()
  const manager = clientCritterManager(engine, events)
  client.player = registerClientCritter(engine, manager, {
    id: '0',
    sourcePath: '16086.json',
    base: { type: 'Pc', location: new engine.Location([11, 5]) },
  })
  client.map = { id: camp, objectGroup: {} }
  const destination = { id: expedition, objectGroup: {} }
  client.world = {
    entityManager: manager,
    maps: new Map([
      [camp, client.map],
      [expedition, destination],
    ]),
    async loadMap(id) {
      await gate.promise
      return this.maps.get(id)
    },
    placeEntity(entity, map, location) {
      placements.push({ entity, map })
      entity.map = map
      entity.base.location.set([location.x, location.y])
    },
  }
  client.player.map = client.map
  bindClientCritterWorld(manager, client.world, client.world.maps.values())
  client.scene = {
    retireMap(map) {
      draws.push(['retire', map.id])
    },
    async addMap(map) {
      draws.push(['activate', map.id])
    },
    async addEntity() {},
    sortGroup() {},
    setCameraLocation() {},
  }
  client.authorityState = snapshot()
  client.authority = { nextId: 10 }
  client.applyCurrentAuthoritySnapshot = value => {
    applied.push(value)
    client.authorityState = value
    client.player.base.location.set(value.actors[0].location)
  }
  client.refreshInventory = async () => {}
  client.getConversationSession = () => ({ async fetchJournal() {} })
  client.getCompanionSession = () => ({ async fetch() {} })
  client.getCombatSession = () => ({ async fetch() {} })
  client.reconcileCheckpoint = () => {}
  client.onRuntimeError = error => {
    throw error
  }
  return { client, published, applied, placements, draws, gate, destination }
}

test('map activation buffers the latest destination snapshot without replacing World, player or authority', async () => {
  const { client, applied, placements, draws, gate, published } = activationFixture(),
    world = client.world,
    player = client.player,
    authority = client.authority
  client.inventoryState = { known: true, items: [{ id: 'retained-item' }] }
  client.applyAuthoritySnapshot(snapshot(2, expedition, 2))
  assert.equal(client.mapLoading, true)
  assert.equal(applied.length, 0)
  assert.equal(client.inventoryState, null)
  assert.throws(() => client.assertAuthorityCommandReady(), { code: 'BUSY' })
  const latest = snapshot(3, expedition, 2)
  latest.actors[0].location = [3, 5]
  client.applyAuthoritySnapshot(latest)
  gate.resolve()
  await client.mapVisualReady
  assert.equal(applied.length, 1)
  assert.equal(applied[0].revision, 3)
  assert.equal(client.world === world, true, 'retained allocation identity')
  assert.equal(client.player === player, true, 'retained allocation identity')
  assert.equal(client.authority === authority, true, 'retained allocation identity')
  assert.equal(placements[0].entity === player, true, 'retained allocation identity')
  assert.equal(client.map.id, expedition)
  assert.deepEqual(engine.Location.transformToRaw(player.base.location), [3, 5])
  assert.deepEqual(draws, [
    ['retire', camp],
    ['activate', expedition],
  ])
  assert.equal(published[0].status, 'loading')
  assert.equal(published.at(-1).status, 'ready')
})

test('same-map checkpoint activation republishes an identical speaker roster after clearing map projections', async () => {
  const { client, gate } = activationFixture(),
    events: string[] = []
  const speakers = [
    { id: `${camp}/Sector/0/0/Npc/generated-gaylin.json`, kind: 'conversation', label: 'Gaylin', location: [10, 5] },
    { id: `${camp}/Sector/0/0/Npc/sogg.json`, kind: 'conversation', label: 'Sogg', location: [9, 5] },
  ]
  client.gameEngine.events.on('World:ConversationTargetsUpdated', rows =>
    events.push(rows.map(row => row.id).join('|')),
  )
  // Use the production ConversationSession while retaining this fixture's
  // lightweight scene and world projection. Its normal observation is part
  // of every accepted snapshot, including the real map activation below.
  delete client.getConversationSession
  const session = client.getConversationSession(),
    apply = client.applyCurrentAuthoritySnapshot
  session.fetchJournal = async () => {}
  client.applyCurrentAuthoritySnapshot = value => {
    apply(value)
    session.observe(value, value.actors[0])
  }
  const initial = { ...snapshot(), conversationTargets: speakers }
  client.applyCurrentAuthoritySnapshot(initial)
  assert.equal(events.length, 1, 'the first accepted roster reaches presentation')
  assert.equal(events[0], speakers.map(row => row.id).join('|'))
  session.invalidate('An ordinary interaction ended.')
  session.observe(initial, initial.actors[0])
  assert.equal(events.length, 1, 'ordinary conversation invalidation still deduplicates an unchanged roster')

  const restored = {
    ...snapshot(2, camp, 2),
    conversationTargets: speakers.map(row => ({ ...row, location: [...row.location] })),
  }
  client.applyAuthoritySnapshot(restored)
  assert.equal(client.mapLoading, true, 'a new epoch activates even when the map identity is unchanged')
  assert.equal(events.length, 2)
  assert.equal(events[1], '', 'map retirement clears the old UI capabilities')
  gate.resolve()
  await client.mapVisualReady

  assert.equal(client.map.id, camp)
  assert.equal(client.activeMapEpoch, 2)
  assert.equal(events.length, 3, 'the identical restored roster must repopulate the cleared UI')
  assert.equal(events[2], events[0])
  session.observe(restored, restored.actors[0])
  assert.equal(events.length, 3, 'later identical snapshots remain deduplicated')
})

test('a late map load after client teardown cannot attach its scene or publish destination capabilities', async () => {
  const { client, draws, gate, applied, published } = activationFixture()
  client.applyAuthoritySnapshot(snapshot(2, expedition, 2))
  client.stopped = true
  client.mapGeneration++
  const count = published.length
  gate.resolve()
  await client.mapVisualReady
  assert.deepEqual(draws, [['retire', camp]])
  assert.equal(applied.length, 0)
  assert.equal(published.length, count)
})

test('another teleport during a private refresh supersedes activation without closing the client', async () => {
  const { client, gate, applied } = activationFixture()
  let reads = 0
  client.refreshInventory = async () => {
    if (++reads === 1) {
      client.applyAuthoritySnapshot(snapshot(4, camp, 3))
      throw Object.assign(new Error('Old map read'), { code: 'STALE_MAP' })
    }
  }
  client.applyAuthoritySnapshot(snapshot(2, expedition, 2))
  gate.resolve()
  await client.mapVisualReady
  assert.deepEqual(
    applied.map(value => value.mapId),
    [expedition, camp],
  )
  assert.equal(client.map.id, camp)
  assert.equal(client.activeMapEpoch, 3)
  assert.equal(client.stopped, false)
  assert.equal(reads, 2)
  assert.equal(client.travelState.status, 'ready')
})

test('a superseded private combat read lets the active destination finish loading', async () => {
  const { client, gate } = activationFixture()
  let reads = 0
  client.getCombatSession = () => ({
    async fetch() {
      reads++
      throw Object.assign(new Error('Combat request was superseded'), { code: 'COMBAT_SUPERSEDED' })
    },
  })
  client.applyAuthoritySnapshot(snapshot(2, expedition, 2))
  gate.resolve()
  await client.mapVisualReady
  assert.equal(reads, 1)
  assert.equal(client.map.id, expedition)
  assert.equal(client.activeMapEpoch, 2)
  assert.equal(client.stopped, false)
  assert.equal(client.travelState.status, 'ready')
})

test('a map boundary rejects an obsolete accepted move instead of leaving its promise and BUSY gate hanging', async () => {
  const { client, gate } = activationFixture(),
    movement = deferred()
  client.movement = { commandId: 8, resolve: movement.resolve, reject: error => movement.resolve(error) }
  client.preparingMovement = true
  client.applyAuthoritySnapshot(snapshot(2, expedition, 2))
  const error = await movement.promise
  assert.equal((error as { code: string }).code, 'STALE_MAP')
  assert.equal(client.movement, null)
  assert.equal(client.preparingMovement, false)
  gate.resolve()
  await client.mapVisualReady
})

test('map projection reset retains combat restoration identity until the next projection cleans life overlays', () => {
  const { client } = activationFixture(),
    player = client.player
  player.combatLife = 'dead'
  const old = {
    epoch: 1,
    clockMs: 1000,
    actors: [
      { id: '0', life: 'dead', pose: 'Death', health: -2, maxHealth: 25, fatigue: 0, maxFatigue: 40, action: null },
    ],
  }
  client.combatProjection = old
  client.combatEntities.set('0', player)
  client.resetMapProjections()
  assert.equal(client.combatProjection, old)
  const restored = { ...old, epoch: 2, clockMs: 0 }
  client.applyCombatProjection(restored, new Map([['0', player]]))
  assert.equal(client.combatPoseStarts.get('0').terminal, true, 'paused saved body restores at its terminal pose')
  client.applyCombatProjection(undefined, new Map())
  assert.equal(
    Object.hasOwn(player, 'combatLife'),
    false,
    'a noncombat destination removes obsolete life collision overlays',
  )
})

test('new-map presentation waits for activation and old-map effects never enter its queue', async () => {
  const { client, gate } = activationFixture(),
    delivered = []
  client.scriptEpoch = 1
  client.scriptPrograms = [{ id: 'presentation' }]
  client.scriptRuntime = {
    run(_id, _line, event) {
      delivered.push(event.text)
    },
  }
  const apply = client.applyCurrentAuthoritySnapshot
  client.applyCurrentAuthoritySnapshot = value => {
    apply(value)
    client.scriptEpoch = value.scriptEpoch
  }
  client.applyAuthoritySnapshot(snapshot(2, expedition, 2))
  client.receiveScriptPresentation({ epoch: 1, sequence: 1, revision: 1, type: 'message', text: 'stale effect' })
  client.receiveScriptPresentation({ epoch: 2, sequence: 1, revision: 2, type: 'message', text: 'arrived' })
  assert.deepEqual(delivered, [])
  assert.equal(client.mapPresentationQueue.length, 1)
  gate.resolve()
  await client.mapVisualReady
  assert.deepEqual(delivered, ['arrived'])
})

test('advertised travel waits for committed map activation and never sends a client landing coordinate', async () => {
  const { client, gate } = activationFixture(),
    requests = []
  client.invalidateConversation = () => {}
  client.clearContainerInspection = () => {}
  client.authority.travel = async (...args) => {
    requests.push(args)
    return { id: 10, status: 'accepted', revision: 2, mapId: camp, mapEpoch: 1 }
  }
  const travel = client.travelToExit(exit)
  await tick()
  assert.deepEqual(requests, [['0', exit, 1]])
  const completed = snapshot(3, expedition, 2)
  completed.actors[0].lastCommand = { id: 10, type: 'travel', status: 'completed', result: { kind: 'travel' } }
  client.applyAuthoritySnapshot(completed)
  gate.resolve()
  assert.deepEqual(await travel, { commandId: 10, mapId: expedition, mapEpoch: 2 })
  assert.equal(client.travelState.status, 'ready')
})
