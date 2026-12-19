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
    export * from './client/ClientManagedNpcs.ts';
    export {default as Manager} from './shared/entity/Manager';export {default as Prototype} from './shared/entity/Prototype';
    export {default as ClientEngine} from './client/ClientEngine.ts';
    export {default as GameWorld} from './shared/GameWorld.ts';
    export {default as GameMap} from './shared/map/GameMap.ts';
    export {default as Sector} from './shared/map/Sector.ts';
    export {default as Location} from './shared/Location.ts';
    export {default as Flags} from './shared/Flags.ts';
    export {default as PIXI} from './client/libs/PIXI.ts';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'managed-npc-client-entry.ts',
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
const home = 'Follower home',
  temple = 'Follower temple'
const firstId = `${home}/Sector/0/0/Npc/owned-first.json`,
  secondId = `${home}/Sector/0/0/Npc/owned-second.json`
const deferred = () => {
  let resolve!: (value?: unknown) => void
  const promise = new Promise(yes => {
    resolve = yes
  })
  return { promise, resolve }
}
const placement = (id: string, mapId: string, location: number[]) => ({ id, mapId, location: [...location] })
const projection = (mapId = home) => ({
  version: 1,
  objects: [placement(firstId, mapId, [4, 5]), placement(secondId, mapId, [5, 5])],
})

function fixture() {
  const events = new EventEmitter(),
    stage = new engine.PIXI.Container(),
    errors = [],
    publications = [],
    manager = clientCritterManager(engine, events)
  const map = (id: string) => {
    const tiles = new Map(),
      sectors = new Map()
    const result = {
      id,
      width: 2,
      height: 1,
      events,
      gameEngine: manager.gameEngine,
      entityManager: manager,
      tiles,
      sectors,
      objectGroup: new engine.PIXI.Container(),
      rootGroup: new engine.PIXI.Container(),
      getTile(x: number, y: number) {
        return tiles.get(`${x},${y}`)
      },
      getSector(x: number, y: number) {
        return sectors.get(`${x},${y}`)
      },
      getSectorFromLocation(location) {
        return sectors.get(`${location.sectorX},${location.sectorY}`)
      },
      moveEntity: engine.GameMap.prototype.moveEntity,
    }
    result.rootGroup.addChild(result.objectGroup)
    for (let x = 0; x < 128; x++) for (let y = 0; y < 64; y++) tiles.set(`${x},${y}`, { outdoor: true })
    for (const x of [0, 1]) {
      const sector = new engine.Sector(result)
      Object.assign(sector, {
        x,
        y: 0,
        entities: new Map(),
        tiles: Array.from({ length: 64 }, (_, y) =>
          Array.from({ length: 64 }, (_, tileX) => result.getTile(x * 64 + tileX, y)),
        ),
      })
      sectors.set(`${x},0`, sector)
    }
    return result
  }
  const source = map(home),
    destination = map(temple),
    maps = new Map([
      [home, source],
      [temple, destination],
    ])
  stage.addChild(source.rootGroup)
  const makeSprite = () => {
    const iso = new engine.PIXI.Sprite()
    return {
      iso,
      loading: false,
      frame: 0,
      stage: 'SouthEast',
      totalFrames: 1,
      frameRate: 1,
      meta: {},
      setPosition(x: number, y: number) {
        iso.position.set(x, y)
        iso.isoX = x
        iso.isoY = y
      },
      setFrame() {},
      update() {},
      async change(visual) {
        this.stage = visual.stage
      },
    }
  }
  const npc = (id: string, entityId: string, location: number[]): any => {
    const sprite = makeSprite(),
      prototype = { untouched: true },
      visual = { classes: { current: { animation: 'Stand', stage: 'SouthEast', sprite } } }
    const entity = registerClientCritter(engine, manager, {
      id: entityId,
      sourcePath: id,
      map: source,
      prototype,
      textureCache: { kept: true },
      socketCache: { kept: true },
      base: { type: 'Npc', location: new engine.Location(location), offset: { x: 0, y: 0 }, flags: new engine.Flags() },
      critter: { inventory: [] },
      visual,
    })
    source.getSectorFromLocation(entity.base.location).addEntity(entity)
    source.objectGroup.addChild(sprite.iso)
    return entity
  }
  const first = npc(firstId, 'owned-first', [4, 5]),
    second = npc(secondId, 'owned-second', [5, 5])
  const held = {
    id: 'held-armor',
    sourcePath: `${home}/Sector/0/0/Armor/owned-held.json`,
    map: source,
    base: { type: 'Armor', location: new engine.Location([3, 5]), flags: new engine.Flags(['Inventory']) },
    item: { parent: firstId, inventoryLocation: 1006 },
  }
  first.critter.inventory.push({ id: held.sourcePath, slot: 0 })
  const playerSprite = makeSprite(),
    player = registerClientCritter(engine, manager, {
      id: '0',
      sourcePath: '16086.json',
      map: source,
      base: { type: 'Pc', location: new engine.Location([2, 5]), offset: { x: 0, y: 0 }, flags: new engine.Flags() },
      visual: { classes: { current: { animation: 'Stand', stage: 'SouthEast', sprite: playerSprite } } },
    })
  source.getSectorFromLocation(player.base.location).addEntity(player)
  source.objectGroup.addChild(playerSprite.iso)
  const entities = manager.entities
  entities.set(held.id, held)
  const client = Object.create(engine.ClientEngine.prototype)
  client.gameEngine = { events }
  client.options = {}
  client.ready = true
  client.stopped = false
  client.map = source
  client.player = player
  client.activeMapEpoch = 1
  client.mapGeneration = 0
  client.mapLoading = false
  client.mapActivationPending = false
  client.mapVisualReady = Promise.resolve()
  client.mapPresentationQueue = []
  client.npcVisualEpoch = 0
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
  client.world = {
    maps,
    entityManager: manager,
    async loadMap(id) {
      return maps.get(id)
    },
    placeEntity: engine.GameWorld.prototype.placeEntity,
  }
  bindClientCritterWorld(manager, client.world, maps.values())
  client.authority = {
    nextId: 1,
    async combat(actorId: string) {
      assert.equal(actorId, player.id)
      return {
        status: 'completed',
        revision: client.authorityState.revision,
        result: { kind: 'combat', supported: false },
      }
    },
  }
  client.initializeClientScripts = () => {}
  client.guiManager = { setEntityVisibility() {} }
  client.getConversationSession = () => ({ observe() {}, async fetchJournal() {} })
  client.getCharacterSession = () => ({ observe() {} })
  client.getCompanionSession = () => ({ async fetch() {} })
  client.refreshInventory = async () => {}
  client.onRuntimeError = error => {
    errors.push(error)
  }
  client.scene = {
    roofLayer: {
      isCovered() {
        return false
      },
      isInteriorVisible() {
        return true
      },
    },
    retireMap(map) {
      player.visual.classes.current.sprite.iso.removeFromParent()
      map.rootGroup.visible = false
      map.rootGroup.removeFromParent()
    },
    async addMap(map) {
      map.rootGroup.visible = true
      stage.addChild(map.rootGroup)
    },
    async addEntity(entity, target) {
      const sprite = entity.visual?.classes.current?.sprite
      if (sprite) target.addChild(sprite.iso)
    },
    sortGroup() {},
    setCameraLocation() {},
  }
  const snapshot = (
    revision = 1,
    activeMap = home,
    roster = projection(),
    epoch = activeMap === home ? 1 : 2,
  ): any => ({
    version: 27,
    critterTerrain: critterTerrain('0', ...roster.objects.map(row => row.id)),
    revision,
    mutationRevision: revision,
    mapId: activeMap,
    mapEpoch: epoch,
    travel: { mapIds: [home, temple], targets: [] },
    scriptEpoch: epoch,
    generatedNpcs: { version: 1, templates: [], objects: [] },
    nativeContainers: { version: 1, templates: [], objects: [] },
    nativeItems: { version: 1, templates: [], objects: [] },
    itemLifecycle: { version: 1, objects: [] },
    managedNpcs: roster,
    scriptObjects: [],
    npcs: roster.objects
      .filter(row => row.mapId === activeMap)
      .map(row => ({ id: row.id, location: [...row.location], movement: null, sourcePose: null })),
    actors: [{ id: '0', location: [2, 5], movement: null, lastCommand: null }],
    pause: { supported: true, paused: false },
  })
  client.authorityState = snapshot()
  for (const name of ['World:ConversationTargetsUpdated', 'Player:ScriptMessage', 'World:TravelUpdated'])
    events.on(name, value => publications.push([name, value]))
  return {
    client,
    source,
    destination,
    maps,
    entities,
    first,
    second,
    held,
    snapshot,
    errors,
    publications,
    makeSprite,
    stage,
  }
}

test('managed NPC wire data is mandatory, bounded and copied without private follower fields', () => {
  const raw = projection(),
    value = engine.readManagedNpcSnapshot(raw)
  raw.objects[0].location[0] = 99
  raw.objects.pop()
  assert.equal(value.objects.length, 2)
  assert.deepEqual(value.objects[0].location, [4, 5])
  assert.deepEqual(engine.readManagedNpcSnapshot({ version: 1, objects: [] }), { version: 1, objects: [] })
  for (const invalid of [
    undefined,
    null,
    { version: 2, objects: [] },
    { version: 1, objects: [], privateLeader: '0' },
    { version: 1, objects: [placement(firstId, home, [-1, 1])] },
    { version: 1, objects: [placement(firstId, '../map', [1, 1])] },
    { version: 1, objects: [placement(firstId, home, [NaN, 1])] },
    { version: 1, objects: [{ ...placement(firstId, home, [1, 1]), order: 'wait' }] },
    { version: 1, objects: [placement(firstId, home, [1, 1]), placement(firstId, temple, [2, 2])] },
  ]) {
    assert.throws(() => engine.readManagedNpcSnapshot(invalid), /managed NPC/)
  }
})

test('a two-follower batch preserves instances and held nonspatial inventory while moving complete sector and tile membership', () => {
  const { first, second, held, source, destination, maps, entities } = fixture()
  const sourceSector = source.getSector(0, 0),
    targetSector = destination.getSector(1, 0),
    originalRegistry = sourceSector.entities
  const firstBucket = source.getTile(4, 5).Npc,
    prototype = first.prototype,
    visual = first.visual,
    location = first.base.location,
    heldLocation = held.base.location
  const rows = { version: 1, objects: [placement(firstId, temple, [64, 5]), placement(secondId, temple, [65, 5])] }
  const draft = engine.prepareManagedNpcPlacements(engine.readManagedNpcSnapshot(rows), entities.values(), maps)
  assert.equal(first.map === source, true, 'retained allocation identity')
  assert.equal(second.map === source, true, 'retained allocation identity')
  draft.apply()
  assert.equal(first.map === destination, true, 'retained allocation identity')
  assert.equal(second.map === destination, true, 'retained allocation identity')
  assert.equal(first.base.location === location, true, 'retained allocation identity')
  assert.equal(first.prototype === prototype, true, 'retained allocation identity')
  assert.equal(first.visual === visual, true, 'retained allocation identity')
  assert.equal(sourceSector.entities.has(first.id), false)
  assert.equal(sourceSector.entities.has(second.id), false)
  assert.equal(targetSector.entities.get(first.id) === first, true, 'retained allocation identity')
  assert.equal(targetSector.entities.get(second.id) === second, true, 'retained allocation identity')
  assert.equal(destination.getTile(64, 5).Npc[first.id] === first, true, 'retained allocation identity')
  assert.equal(source.getTile(4, 5).Npc[first.id] === undefined, true, 'retained allocation identity')
  assert.equal(held.map === source, true, 'retained allocation identity')
  assert.equal(held.base.location === heldLocation, true, 'retained allocation identity')
  assert.deepEqual([heldLocation.x, heldLocation.y], [3, 5])
  assert.equal(held.item.parent, firstId)
  assert.equal(first.critter.inventory[0].id, held.sourcePath)
  draft.rollback()
  assert.equal(first.map === source, true, 'retained allocation identity')
  assert.equal(second.map === source, true, 'retained allocation identity')
  assert.deepEqual([location.x, location.y], [4, 5])
  assert.equal(sourceSector.entities === originalRegistry, true, 'retained allocation identity')
  assert.equal(source.getTile(4, 5).Npc === firstBucket, true, 'retained allocation identity')
  assert.equal(targetSector.entities.has(first.id), false)
  assert.equal(destination.getTile(64, 5).Npc === undefined, true, 'retained allocation identity')
})

test('complete client projection relocates inactive waiting and dismissed NPCs before an active map visit and reuses their sprites on return', async () => {
  const { client, first, second, held, source, destination, snapshot, errors, stage } = fixture()
  const sprites = [first.visual.classes.current.sprite, second.visual.classes.current.sprite],
    caches = [first.textureCache, first.socketCache]
  const away = projection(temple)
  client.applyAuthoritySnapshot(snapshot(1, home, away))
  await client.npcVisualReady
  assert.equal(client.npcEntities.size, 0, 'inactive followers have no active pose or targeting entry')
  assert.equal(first.map === destination, true, 'retained allocation identity')
  assert.equal(second.map === destination, true, 'retained allocation identity')
  assert.equal(source.objectGroup.children.includes(sprites[0].iso), false, 'no ghost remains at its authored home')
  assert.equal(sprites[0].iso.parent === destination.objectGroup, true, 'retained allocation identity')
  assert.equal(sprites[0].iso.visible, false)
  assert.equal(held.map === source, true, 'retained allocation identity')
  assert.deepEqual([held.base.location.x, held.base.location.y], [3, 5])
  client.applyAuthoritySnapshot(snapshot(2, temple, away, 2))
  await client.mapVisualReady
  assert.equal(client.npcEntities.get(firstId) === first, true, 'retained allocation identity')
  assert.equal(client.npcEntities.get(secondId) === second, true, 'retained allocation identity')
  assert.equal(sprites[0].iso.visible, true)
  assert.equal(sprites[1].iso.visible, true)
  assert.equal(stage.children.length, 1)
  // Both waiting and dismissed followers remain in the complete roster even
  // while the PC is elsewhere; the projection intentionally exposes no orders.
  client.applyAuthoritySnapshot(snapshot(3, home, away, 3))
  await client.mapVisualReady
  assert.equal(first.map === destination, true, 'retained allocation identity')
  assert.equal(sprites[0].iso.visible, false)
  assert.equal(source.objectGroup.children.includes(sprites[0].iso), false)
  client.applyAuthoritySnapshot(snapshot(4, temple, away, 4))
  await client.mapVisualReady
  assert.equal(first.visual.classes.current.sprite, sprites[0])
  assert.equal(second.visual.classes.current.sprite, sprites[1])
  assert.equal(first.textureCache, caches[0])
  assert.equal(first.socketCache, caches[1])
  assert.equal(sprites[0].iso.parent === destination.objectGroup, true, 'retained allocation identity')
  assert.equal(destination.objectGroup.children.filter(child => child === sprites[0].iso).length, 1)
  assert.deepEqual(errors, [])
})

test('cold startup applies inactive-map checkpoint placement before authored home sectors become renderable', () => {
  const { client, first, second, source, destination, snapshot, held } = fixture()
  client.ready = false
  client.player = null
  client.applyInitialManagedNpcs(snapshot(1, home, projection(temple)))
  assert.equal(first.map === destination, true, 'retained allocation identity')
  assert.equal(second.map === destination, true, 'retained allocation identity')
  assert.equal(source.getSector(0, 0).entities.has(first.id), false)
  assert.equal(source.getTile(4, 5).Npc[first.id] === undefined, true, 'retained allocation identity')
  assert.equal(
    first.visual.classes.current.sprite.iso.parent === destination.objectGroup,
    true,
    'retained allocation identity',
  )
  assert.equal(first.visual.classes.current.sprite.iso.visible, false)
  assert.equal(held.map === source, true, 'retained allocation identity')
  assert.equal(client.managedNpcRoster.size, 2)
})

test('roster omission, extra identities, replacement instances and missing geometry reject before any first-NPC write or publication', () => {
  for (const mode of [
    'omission',
    'extra',
    'replacement',
    'base',
    'location',
    'map',
    'hole',
    'membership',
    'duplicate',
    'frozen',
  ]) {
    const { client, first, second, source, destination, entities, snapshot, publications } = fixture()
    client.applyAuthoritySnapshot(snapshot())
    const previous = client.authorityState,
      epoch = client.npcVisualEpoch,
      count = publications.length
    const next = snapshot(2, home, projection(temple))
    if (mode === 'omission') next.managedNpcs.objects.pop()
    if (mode === 'extra') {
      const extra = { ...second, id: 'extra', sourcePath: `${home}/Sector/0/0/Npc/extra.json` }
      entities.set(extra.id, extra)
      next.managedNpcs.objects.push(placement(extra.sourcePath, home, [8, 5]))
    }
    if (mode === 'replacement') entities.set(second.id, { ...second })
    if (mode === 'base') second.base = { ...second.base }
    if (mode === 'location') second.base.location = new engine.Location([5, 5])
    if (mode === 'map') next.managedNpcs.objects[1].mapId = 'Unknown loaded map'
    if (mode === 'hole') destination.tiles.delete('5,5')
    if (mode === 'membership') source.getSector(0, 0).entities.delete(second.id)
    if (mode === 'duplicate') destination.getSector(0, 0).entities.set(second.id, second)
    if (mode === 'frozen') Object.defineProperty(second, 'map', { writable: false })
    next.critterTerrain = critterTerrain(
      '0',
      ...next.managedNpcs.objects.map(row => row.id),
      ...next.npcs.map(row => row.id),
    )
    assert.throws(() => client.applyAuthoritySnapshot(next), /managed NPC/)
    assert.equal(first.map === source, true, 'retained allocation identity')
    assert.deepEqual([first.base.location.x, first.base.location.y], [4, 5])
    assert.equal(client.authorityState, previous)
    assert.equal(client.npcVisualEpoch, epoch)
    assert.equal(publications.length, count)
  }
})

test('active NPC, combat, script and other malformed snapshot identities preflight against candidate maps without partial placement', () => {
  for (const mode of ['npc', 'pose', 'combat', 'script', 'door', 'ground', 'pause', 'conversation']) {
    const { client, first, source, snapshot, publications } = fixture(),
      initial = snapshot()
    client.applyAuthoritySnapshot(initial)
    const count = publications.length,
      epoch = client.npcVisualEpoch
    const next = snapshot(2, temple, projection(temple))
    if (mode === 'npc') next.npcs[1].id = 'unknown'
    if (mode === 'pose') next.npcs[1].location = [6, 5]
    if (mode === 'combat')
      next.combat = {
        epoch: 1,
        clockMs: 0,
        actors: ['0', 'unknown'].map(id => ({
          id,
          life: 'conscious',
          health: 1,
          maxHealth: 1,
          fatigue: 1,
          maxFatigue: 1,
          pose: 'Stand',
          action: null,
        })),
      }
    if (mode === 'script') next.scriptObjects = [{ id: 'unknown', off: false }]
    if (mode === 'door') next.doors = [{ id: 'unknown' }]
    if (mode === 'ground') next.groundItems = [{ id: 'unknown' }]
    if (mode === 'pause') next.pause.paused = 'yes'
    if (mode === 'conversation')
      next.conversationTargets = [{ id: firstId, kind: 'conversation', label: '', location: [4, 5] }]
    assert.throws(() => client.applyAuthoritySnapshot(next))
    assert.equal(first.map === source, true, 'retained allocation identity')
    assert.equal(client.map === source, true, 'retained allocation identity')
    assert.equal(client.authorityState, initial)
    assert.equal(client.npcVisualEpoch, epoch)
    assert.equal(client.mapActivationPending, false)
    assert.equal(publications.length, count)
  }
})

test('server-approved disabled overlap remains representable without invented client collision decisions', () => {
  const { first, second, destination, maps, entities } = fixture()
  first.scriptOff = true
  second.scriptOff = true
  const projection = { version: 1, objects: [placement(firstId, temple, [4, 5]), placement(secondId, temple, [4, 5])] }
  engine.prepareManagedNpcPlacements(engine.readManagedNpcSnapshot(projection), entities.values(), maps).apply()
  assert.equal(destination.getTile(4, 5).Npc[first.id] === first, true, 'retained allocation identity')
  assert.equal(destination.getTile(4, 5).Npc[second.id] === second, true, 'retained allocation identity')
})

test('late artwork completion cannot restore a moved inactive NPC to its old active root', async () => {
  const { client, first, source, destination, snapshot, makeSprite, errors } = fixture(),
    gate = deferred()
  first.visual.classes.current.sprite.iso.removeFromParent()
  delete first.visual.classes.current.sprite
  client.scene.addEntity = async (entity, target) => {
    if (entity === first) await gate.promise
    const sprite = (entity.visual.classes.current.sprite ||= makeSprite())
    target.addChild(sprite.iso) // Exercise a stale attachment from the old map.
  }
  client.applyAuthoritySnapshot(snapshot())
  assert.equal(client.scriptSpriteLoads.has(first), true)
  client.applyAuthoritySnapshot(snapshot(2, home, projection(temple)))
  const epoch = client.npcVisualEpoch
  gate.resolve()
  await client.scriptVisualReady
  await client.npcVisualReady
  const sprite = first.visual.classes.current.sprite
  assert.equal(first.map === destination, true, 'retained allocation identity')
  assert.equal(sprite.iso.parent === destination.objectGroup, true, 'retained allocation identity')
  assert.equal(sprite.iso.visible, false)
  assert.equal(source.objectGroup.children.includes(sprite.iso), false)
  assert.equal(client.npcVisualEpoch, epoch)
  assert.equal(client.npcEntities.has(firstId), false)
  assert.deepEqual(errors, [])
})

test('a superseded placement draft cannot apply stale geometry after another accepted batch', () => {
  const { first, source, maps, entities } = fixture()
  const old = engine.prepareManagedNpcPlacements(
    engine.readManagedNpcSnapshot(projection(temple)),
    entities.values(),
    maps,
  )
  const current = projection()
  current.objects[0].location = [6, 5]
  engine.prepareManagedNpcPlacements(engine.readManagedNpcSnapshot(current), entities.values(), maps).apply()
  assert.throws(() => old.apply(), /draft superseded/)
  assert.equal(first.map === source, true, 'retained allocation identity')
  assert.deepEqual([first.base.location.x, first.base.location.y], [6, 5])
})

test('an old map epoch cannot replace an accepted pending destination or move its followers back', async () => {
  const { client, first, source, destination, snapshot } = fixture(),
    gate = deferred()
  client.applyAuthoritySnapshot(snapshot())
  client.world.loadMap = async id => {
    await gate.promise
    return client.world.maps.get(id)
  }
  const accepted = snapshot(2, temple, projection(temple), 2)
  client.applyAuthoritySnapshot(accepted)
  assert.equal(client.mapLoading, true)
  assert.equal(client.map === source, true, 'retained allocation identity')
  assert.equal(first.map === destination, true, 'retained allocation identity')
  assert.throws(() => client.applyAuthoritySnapshot(snapshot(3, home, projection(home), 1)), /timeline regressed/)
  assert.equal(client.pendingMapSnapshot, accepted)
  assert.equal(client.authorityState, accepted)
  assert.equal(first.map === destination, true, 'retained allocation identity')
  gate.resolve()
  await client.mapVisualReady
  assert.equal(client.map === destination, true, 'retained allocation identity')
  assert.equal(first.map === destination, true, 'retained allocation identity')
  assert.equal(first.visual.classes.current.sprite.iso.visible, true)
})

test('combat timelines are local to each map and destination body poses restore without replaying an old map action', async () => {
  const { client, first, snapshot } = fixture()
  client.getCombatSession = () => ({ observe() {}, async fetch() {} })
  const actor = (id: string) => ({
    id,
    life: 'conscious',
    health: 10,
    maxHealth: 10,
    fatigue: 10,
    maxFatigue: 10,
    pose: 'Stand',
    action: null,
  })
  const initial = snapshot()
  initial.combat = { epoch: 3, clockMs: 100000, actors: [actor('0'), actor(firstId)] }
  client.applyAuthoritySnapshot(initial)
  await client.npcVisualReady
  const next = snapshot(2, temple, projection(temple))
  next.combat = {
    epoch: 1,
    clockMs: 0,
    actors: [actor('0'), { ...actor(firstId), life: 'dead', health: -1, pose: 'Death' }],
  }
  client.applyAuthoritySnapshot(next)
  await client.mapVisualReady
  assert.equal(client.combatProjection.epoch, 1)
  assert.equal(client.combatProjection.clockMs, 0)
  assert.equal(first.combatLife, 'dead')
  assert.equal(client.combatPoseStarts.get(firstId).terminal, true)
})
