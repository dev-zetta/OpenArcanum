const { critterTerrain, bindClientCritterWorld, clientCritterManager, registerClientCritter } =
  require('./fixtures/client-critter-frame.cts') as import('./fixtures/client-critter-frame.cjs').ClientCritterFrameFixtures
// SPDX-License-Identifier: GPL-3.0-or-later
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const out = await build({
    stdin: {
      contents: `export * from './client/ClientItemLifecycle';export * from './client/ClientManagedNpcs';
    export {default as Manager} from './shared/entity/Manager';export {default as Prototype} from './shared/entity/Prototype';
    export {default as ClientEngine} from './client/ClientEngine';export {default as AuthorityClient} from './client/network/AuthorityClient';
    export {default as Scene} from './client/Scene';export {default as Location} from './shared/Location';export {default as Flags} from './shared/Flags';
    export {default as GameMap} from './shared/map/GameMap';export {default as GameWorld} from './shared/GameWorld';export {default as Sector} from './shared/map/Sector';
    export {default as PIXI} from './client/libs/PIXI';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'item-lifecycle-owned.ts',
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
  compiled._compile(out.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const HOME = 'Owned item home',
  AWAY = 'Owned item away',
  FIRST = `${HOME}/Sector/0/0/Generic/first.json`,
  SECOND = `${HOME}/Sector/0/0/Generic/second.json`,
  PRIVATE = `${HOME}/Sector/0/0/Generic/private.json`,
  NPC = `${HOME}/Sector/0/0/Npc/follower.json`
const row = (id = FIRST, mapId = HOME, location = [4, 2], destroyed = false) => ({
  id,
  mapId,
  location: [...location],
  destroyed,
})
const lifecycle = (rows: any[] = [row(), row(SECOND, HOME, [5, 2])]) => ({ version: 1, objects: rows })
const deferred = () => {
  let resolve!: () => void
  const promise = new Promise<void>(yes => {
    resolve = yes
  })
  return { promise, resolve }
}
function fixture() {
  const events = new EventEmitter(),
    errors = [],
    publications = [],
    stage = new api.PIXI.Container(),
    manager = clientCritterManager(api, events)
  const makeMap = id => {
    const map = {
      id,
      width: 1,
      height: 1,
      events,
      gameEngine: manager.gameEngine,
      entityManager: manager,
      objectGroup: new api.PIXI.Container(),
      rootGroup: new api.PIXI.Container(),
      sector: undefined,
      getTile: (x, y) => sector.getTile(x, y),
      getSector: (x, y) => (x === 0 && y === 0 ? sector : undefined),
      getSectorFromLocation: p => map.getSector(p.sectorX, p.sectorY),
      moveEntity: api.GameMap.prototype.moveEntity,
    }
    const sector = new api.Sector(map)
    Object.assign(sector, {
      x: 0,
      y: 0,
      id: api.Sector.makeId(0, 0),
      entities: new Map(),
      tiles: Array.from({ length: 64 }, () => Array.from({ length: 64 }, () => ({ type: 'Tile', outdoor: true }))),
    })
    map.sector = sector
    map.rootGroup.addChild(map.objectGroup)
    return map
  }
  const home = makeMap(HOME),
    away = makeMap(AWAY),
    maps = new Map([
      [HOME, home],
      [AWAY, away],
    ])
  const sprite = () => ({
    iso: Object.assign(new api.PIXI.Sprite(), { eventMode: 'static' }),
    loading: false,
    frame: 0,
    stage: 'SouthEast',
    totalFrames: 1,
    meta: {},
    setPosition(x, y) {
      this.iso.position.set(x, y)
    },
    setFrame() {},
    update() {},
    async change(visual) {
      this.stage = visual.stage
    },
  })
  const make = (id, type, point, held = false) => {
    const flags = new api.Flags()
    if (type === 'Generic') flags.add('NoBlock')
    if (held) flags.add('Inventory')
    const record: any = {
      id: id.split('/').at(-1),
      sourcePath: id,
      map: home,
      prototype: { kept: true },
      base: { type, prototype: 900007, flags, location: new api.Location(point), offset: { x: 0, y: 0 } },
      visual: { classes: { current: { animation: 'Stand', stage: 'SouthEast', sprite: sprite() } } },
      ...(type === 'Generic' ? { item: { groundTransferSupported: true, parent: held ? NPC : null } } : {}),
    }
    const entity = type === 'Pc' || type === 'Npc' ? registerClientCritter(api, manager, record) : record
    if (!held) {
      home.sector.addEntity(entity)
      home.objectGroup.addChild(entity.visual.classes.current.sprite.iso)
    }
    return entity
  }
  const first = make(FIRST, 'Generic', [4, 2]),
    second = make(SECOND, 'Generic', [5, 2]),
    privateItem = make(PRIVATE, 'Generic', [6, 6], true),
    npc = make(NPC, 'Npc', [6, 2]),
    player = make('0', 'Pc', [2, 2])
  const entities = manager.entities
  for (const entity of [first, second, privateItem]) entities.set(entity.id, entity)
  const client = Object.create(api.ClientEngine.prototype)
  client.gameEngine = { events }
  client.options = {}
  client.ready = true
  client.stopped = false
  client.player = player
  client.map = home
  client.activeMapEpoch = 1
  client.mapGeneration = 0
  client.npcVisualEpoch = 0
  client.mapLoading = false
  client.mapActivationPending = false
  client.mapVisualReady = Promise.resolve()
  client.mapPresentationQueue = []
  client.scriptEpoch = 1
  for (const key of [
    'npcPoses',
    'npcEntities',
    'npcDirections',
    'npcSpriteLoads',
    'scriptSpriteLoads',
    'scriptObjects',
    'combatEntities',
    'combatPoseStarts',
  ])
    client[key] = new Map()
  client.world = {
    maps,
    entityManager: manager,
    async loadMap(id) {
      return maps.get(id)
    },
    placeEntity: api.GameWorld.prototype.placeEntity,
  }
  bindClientCritterWorld(manager, client.world, maps.values())
  client.authority = {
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
  client.onRuntimeError = e => errors.push(e)
  client.scene = {
    roofLayer: {
      isCovered() {
        return false
      },
      isInteriorVisible() {
        return true
      },
    },
    sortGroup() {},
    setCameraLocation() {},
    retireMap(map) {
      map.rootGroup.removeFromParent()
    },
    async addMap(map) {
      stage.addChild(map.rootGroup)
    },
    async addEntity(e, target) {
      target.addChild(e.visual.classes.current.sprite.iso)
    },
  }
  stage.addChild(home.rootGroup)
  const snapshot = (
    revision = 1,
    objects = lifecycle().objects,
    mapId = HOME,
    epoch = 1,
    scriptEpoch = epoch,
  ): any => ({
    version: AUTHORITY_PROTOCOL_VERSION,
    critterTerrain: critterTerrain('0', NPC),
    revision,
    mutationRevision: revision,
    mapId,
    mapEpoch: epoch,
    scriptEpoch,
    travel: { mapIds: [HOME, AWAY], targets: [] },
    scriptObjects: [],
    generatedNpcs: { version: 1, templates: [], objects: [] },
    nativeContainers: { version: 1, templates: [], objects: [] },
    nativeItems: { version: 1, templates: [], objects: [] },
    itemLifecycle: lifecycle(objects),
    managedNpcs: { version: 1, objects: [{ id: NPC, mapId, location: [6, 2] }] },
    npcs: [{ id: NPC, location: [6, 2], movement: null, sourcePose: null }],
    groundItems: objects
      .filter(x => !x.destroyed && x.mapId === mapId)
      .map(x => ({
        id: x.id,
        mapId,
        location: x.location,
        prototypeId: 900007,
        type: 'Generic',
        kind: 'ground',
        label: 'Owned pebble',
      })),
    actors: [{ id: '0', location: [2, 2], movement: null, lastCommand: null }],
    pause: { supported: true, paused: false },
  })
  const accept = async data => {
    client.applyAuthoritySnapshot(data)
    await client.mapVisualReady
    await client.groundVisualReady
    await client.npcVisualReady
  }
  for (const name of ['Player:InteractionUpdated', 'World:GroundItemsUpdated', 'Player:ScriptMessage'])
    events.on(name, value => publications.push([name, value]))
  return {
    client,
    first,
    second,
    privateItem,
    npc,
    player,
    entities,
    home,
    away,
    maps,
    snapshot,
    accept,
    errors,
    publications,
  }
}

function privateInventoryReads(f: ReturnType<typeof fixture>) {
  const reads: { resolve(value: unknown): void; promise: Promise<unknown> }[] = []
  delete f.client.refreshInventory
  f.client.authority.inventory = async () => {
    let resolve!: (value: unknown) => void
    const promise = new Promise<unknown>(yes => {
      resolve = yes
    })
    reads.push({ resolve, promise })
    return promise
  }
  const reply = (index: number, revision: number, items: unknown[] = []) =>
    reads[index].resolve({ status: 'completed', revision, result: { kind: 'inventory', ownerId: '0', items } })
  return { reads, reply }
}
const privateInventoryItem = (id = PRIVATE) => ({
  id,
  slot: 0,
  label: 'Private ballast',
  type: 'Generic',
  prototypeId: 900007,
})
const readyInventory = (id = PRIVATE, revision = 1) => ({
  status: 'ready',
  known: true,
  ownerId: '0',
  revision,
  items: [privateInventoryItem(id)],
  message: 'Inventory loaded.',
})

test('item lifecycle is mandatory complete public data with copied poses and no inventory fields', () => {
  const raw = lifecycle(),
    copy = api.readItemLifecycleSnapshot(raw)
  raw.objects[0].location[0] = 99
  assert.deepEqual(copy.objects[0].location, [4, 2])
  for (const bad of [
    undefined,
    null,
    { version: 2, objects: [] },
    { version: 1, objects: [], owners: [] },
    lifecycle([row(), row()]),
    lifecycle([{ ...row(), ownerId: '0' }]),
    lifecycle([{ ...row(), destroyed: 1 }]),
    lifecycle([row(FIRST, '../map')]),
    lifecycle([row(FIRST, HOME, [-1, 2])]),
  ])
    assert.throws(() => api.readItemLifecycleSnapshot(bad), /item lifecycle/)
})
test('first roster is exactly initially-ground marked items; initially-held marked objects stay private', () => {
  for (const mode of ['missing', 'private', 'unknown']) {
    const f = fixture(),
      data = f.snapshot()
    if (mode === 'missing') data.itemLifecycle.objects.pop()
    else data.itemLifecycle.objects.push(row(mode === 'private' ? PRIVATE : 'unknown'))
    assert.throws(() => f.client.applyAuthoritySnapshot(data), /item lifecycle/)
    assert.equal(f.client.authorityState, undefined)
    assert.equal(f.first.base.flags.has('Destroyed'), false)
  }
})
test('destruction and checkpoint restoration preserve instances and distinguish Destroyed from Off', async () => {
  const f = fixture()
  await f.accept(f.snapshot())
  const entity = f.first,
    visual = entity.visual,
    flags = entity.base.flags,
    location = entity.base.location,
    sprite = visual.classes.current.sprite
  f.client.interactionState = { targetId: FIRST, kind: 'ground' }
  await f.accept(f.snapshot(2, [row(FIRST, HOME, [7, 3], true), row(SECOND, HOME, [5, 2])]))
  assert.equal(entity.base.flags.has('Destroyed'), true)
  assert.equal(entity.base.flags.has('Off'), false)
  assert.equal(entity.ground, false)
  assert.equal(sprite.iso.parent === null, true, 'retained allocation identity')
  assert.equal(sprite.iso.eventMode, 'none')
  assert.equal(f.home.getTile(4, 2).Generic[entity.id], undefined)
  assert.equal(f.home.sector.entities.has(entity.id), false)
  assert.equal(f.client.getInteractionTarget(FIRST), undefined)
  assert.equal(f.client.interactionState, null)
  assert.equal(f.entities.get(entity.id) === entity, true, 'retained allocation identity')
  const bad = f.snapshot(3)
  assert.throws(() => f.client.applyAuthoritySnapshot(bad), /resurrection/)
  assert.equal(entity.base.flags.has('Destroyed'), true)
  flags.add('Off')
  await f.accept(f.snapshot(4, undefined, HOME, 1, 2))
  assert.equal(flags.has('Destroyed'), false)
  assert.equal(flags.has('Off'), true)
  assert.equal(sprite.iso.parent === null, true, 'retained allocation identity')
  flags.remove('Off')
  await f.accept(f.snapshot(5, undefined, HOME, 1, 2))
  assert.equal(sprite.iso.parent === f.home.objectGroup, true, 'retained allocation identity')
  assert.equal(sprite.iso.eventMode, 'static')
  assert.equal(entity.visual === visual, true, 'retained allocation identity')
  assert.equal(entity.base.flags === flags, true, 'retained allocation identity')
  assert.equal(entity.base.location === location, true, 'retained allocation identity')
  assert.equal(entity.visual.classes.current.sprite === sprite, true, 'retained allocation identity')
  assert.equal(f.privateItem.base.flags.has('Inventory'), true)
  assert.equal(f.privateItem.item.parent, NPC)
  assert.deepEqual(f.errors, [])
})
test('alive public objects may be held without exposing ownership or reviving ground graphics', async () => {
  const f = fixture()
  await f.accept(f.snapshot())
  const held = f.snapshot(2)
  held.groundItems = held.groundItems.filter(x => x.id !== FIRST)
  await f.accept(held)
  assert.equal(f.first.ground, false)
  assert.equal(f.first.base.flags.has('Destroyed'), false)
  assert.equal(f.first.visual.classes.current.sprite.iso.parent === null, true, 'retained allocation identity')
  assert.equal(f.first.item.parent === null, true, 'public projection never invents a private holder')
  await f.accept(f.snapshot(3))
  assert.equal(f.first.ground, true)
  assert.equal(f.home.getTile(4, 2).Generic[f.first.id] === f.first, true, 'retained allocation identity')
})
test('an explicitly supported initially-held item can drop and hide again without joining the public lifecycle roster', async () => {
  const f = fixture()
  await f.accept(f.snapshot())
  const dropped = f.snapshot(2)
  dropped.groundItems.push({
    id: PRIVATE,
    mapId: HOME,
    location: [7, 4],
    type: 'Generic',
    kind: 'ground',
    label: 'Explicit dropped item',
    prototypeId: 900007,
  })
  await f.accept(dropped)
  assert.equal(f.privateItem.ground, true)
  assert.equal(
    f.privateItem.visual.classes.current.sprite.iso.parent === f.home.objectGroup,
    true,
    'retained allocation identity',
  )
  assert.equal(f.client.itemLifecycleRoster.has(PRIVATE), false)
  assert.equal(f.home.getTile(7, 4).Generic[f.privateItem.id], f.privateItem)
  await f.accept(f.snapshot(3))
  assert.equal(f.privateItem.ground, false)
  assert.equal(f.privateItem.visual.classes.current.sprite.iso.parent === null, true, 'retained allocation identity')
  assert.equal(f.home.getTile(7, 4).Generic[f.privateItem.id], undefined)
  assert.deepEqual([f.privateItem.base.location.x, f.privateItem.base.location.y], [6, 6])
})
test('a public tombstone invalidates stale private inventory without manufacturing its replacement', async () => {
  const f = fixture()
  await f.accept(f.snapshot())
  f.client.inventoryState = { status: 'ready', known: true, ownerId: '0', items: [{ id: FIRST }] }
  let reads = 0
  f.client.refreshInventory = async () => {
    reads++
  }
  await f.accept(f.snapshot(2, [row(FIRST, HOME, [4, 2], true), row(SECOND, HOME, [5, 2])]))
  assert.equal(reads, 1)
  assert.equal(f.client.inventoryState.known, false)
  assert.equal(f.client.inventoryState.status, 'pending')
})
test('owner-only invalidation refreshes a privately held item absent from the public lifecycle roster', async () => {
  const f = fixture()
  f.privateItem.item.parent = '0'
  await f.accept(f.snapshot())
  f.client.inventoryState = readyInventory()
  const { reads, reply } = privateInventoryReads(f),
    next = f.snapshot(2)
  next.actors[0].lastCommand = {
    id: 10,
    type: 'use',
    status: 'completed',
    result: { kind: 'script', defaultAction: 'skip' },
  }
  await f.accept(next)
  assert.equal(f.client.inventoryState.known, true, 'Use alone cannot infer which private inventory changed')
  f.client.interactionState = {
    targetId: 'box',
    kind: 'container',
    inspected: true,
    revision: 1,
    items: [privateInventoryItem()],
  }
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 2 })
  assert.equal(reads.length, 1)
  assert.equal(f.client.inventoryState.known, false)
  assert.deepEqual(f.client.inventoryState.items, [])
  assert.equal(f.client.interactionState, null)
  assert.equal(f.client.ownershipRevision, 2)
  assert.equal(f.client.itemLifecycleRoster.has(PRIVATE), false)
  assert.equal(JSON.stringify(next).includes(PRIVATE), false)
  assert.equal(
    f.privateItem.base.flags.has('Destroyed'),
    false,
    'private destruction does not invent a public tombstone',
  )
  const refreshed = f.client.inventoryRequest.promise
  reply(0, 2)
  await refreshed
  assert.equal(f.client.inventoryState.known, true)
  assert.deepEqual(f.client.inventoryState.items, [])
  assert.equal(f.client.inventoryState.revision, 2)
})
test('private destruction supersedes an old inventory read and consumes its late held-item result', async () => {
  const f = fixture()
  await f.accept(f.snapshot())
  f.client.inventoryState = readyInventory()
  const { reads, reply } = privateInventoryReads(f)
  const old = f.client.refreshInventory(),
    rejected = assert.rejects(old, /superseded/)
  await f.accept(f.snapshot(2))
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 2 })
  assert.equal(reads.length, 2)
  const current = f.client.inventoryRequest.promise
  reply(0, 1, [privateInventoryItem()])
  await rejected
  assert.equal(f.client.inventoryState.status, 'pending')
  assert.equal(f.client.inventoryState.known, false)
  reply(1, 2)
  await current
  assert.deepEqual(f.client.inventoryState.items, [])
  for (const event of [
    { version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 2 },
    { version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 1 },
    { version: AUTHORITY_PROTOCOL_VERSION, epoch: 2, revision: 2 },
    { version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 3 },
  ])
    f.client.receiveInventoryInvalidated(event)
  assert.equal(reads.length, 2, 'duplicate, old, wrong-epoch and uncommitted events cannot trigger reads')
})
test('public tombstone and private invalidation share the same current inventory refresh', async () => {
  const f = fixture()
  await f.accept(f.snapshot())
  f.client.inventoryState = readyInventory(FIRST)
  const { reads, reply } = privateInventoryReads(f)
  await f.accept(f.snapshot(2, [row(FIRST, HOME, [4, 2], true), row(SECOND, HOME, [5, 2])]))
  const current = f.client.inventoryRequest.promise
  assert.equal(reads.length, 1)
  assert.equal(f.client.inventoryRequest.revision, 2)
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 2 })
  assert.equal(reads.length, 1)
  reply(0, 2)
  await current
  assert.deepEqual(f.client.inventoryState.items, [])
})
test('load and map activation defer private inventory rereads to their existing completion flow', async () => {
  for (const mode of ['mapLoading', 'mapActivationPending', 'load']) {
    const f = fixture()
    await f.accept(f.snapshot())
    f.client.inventoryState = readyInventory()
    const { reads, reply } = privateInventoryReads(f)
    await f.accept(f.snapshot(2))
    if (mode === 'load') f.client.checkpointRequest = { action: 'load' }
    else f.client[mode] = true
    f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 2 })
    assert.equal(reads.length, 0)
    assert.equal(f.client.inventoryState.known, false)
    assert.equal(f.client.ownershipRevision, 2)
    if (mode === 'load') f.client.checkpointRequest = null
    else f.client[mode] = false
    const refreshed = f.client.refreshInventory()
    reply(0, 2)
    await refreshed
    assert.equal(f.client.inventoryState.revision, 2)
    f.client.stopped = true
    f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 2 })
    assert.equal(reads.length, 1)
  }
})
test('private invalidation reuses a sufficiently new read and cannot revive inventory after teardown', async () => {
  const f = fixture()
  await f.accept(f.snapshot())
  await f.accept(f.snapshot(2))
  f.client.inventoryState = readyInventory()
  const { reads, reply } = privateInventoryReads(f)
  const current = f.client.refreshInventory()
  f.client.receiveInventoryInvalidated({ version: AUTHORITY_PROTOCOL_VERSION, epoch: 1, revision: 2 })
  assert.equal(reads.length, 1, 'read started after the mutation is already current')
  f.client.stopped = true
  const rejected = assert.rejects(current, /Client stopped/)
  reply(0, 2)
  await rejected
  assert.equal(f.client.inventoryState.known, false)
  assert.deepEqual(f.client.inventoryState.items, [])
})
test('item and NPC cross-map candidates share sector registries without clobbering either membership', async () => {
  const f = fixture()
  await f.accept(f.snapshot())
  await f.accept(f.snapshot(2, [row(FIRST, AWAY, [8, 3]), row(SECOND, HOME, [5, 2], true)], AWAY, 2))
  assert.equal(f.npc.map, f.away)
  assert.equal(f.first.map, f.away)
  assert.equal(f.away.sector.entities.get(f.npc.id), f.npc)
  assert.equal(f.away.sector.entities.get(f.first.id) === f.first, true, 'retained allocation identity')
  assert.equal(f.home.sector.entities.has(f.npc.id), false)
  assert.equal(f.home.sector.entities.has(f.first.id), false)
  assert.equal(f.home.sector.entities.has(f.second.id), false)
  assert.equal(
    f.first.visual.classes.current.sprite.iso.parent === f.away.objectGroup,
    true,
    'retained allocation identity',
  )
})
test('malformed NPC, combat, ground, lifecycle or actor data rejects before any item, epoch or UI publication', async () => {
  for (const mode of ['npc', 'combat', 'ground', 'position', 'private', 'actor', 'readonly']) {
    const f = fixture()
    await f.accept(f.snapshot())
    const old = f.client.authorityState,
      flags = f.first.base.flags._set,
      bucket = f.home.getTile(4, 2).Generic,
      registry = f.home.sector.entities,
      published = f.publications.length
    const data = f.snapshot(2, [row(FIRST, HOME, [7, 3], true), row(SECOND, HOME, [5, 2])], HOME, 1, 2)
    if (mode === 'npc') data.npcs[0].id = 'unknown'
    if (mode === 'combat') data.combat = { invalid: true }
    if (mode === 'ground') data.groundItems.push({ ...f.snapshot().groundItems[0] })
    if (mode === 'position') data.itemLifecycle.objects[1].location = [1000, 2]
    if (mode === 'private') data.itemLifecycle.objects[1].id = PRIVATE
    if (mode === 'actor') data.actors[0].location = [1000, 2]
    if (mode === 'readonly') Object.defineProperty(f.second.base.location, 'x', { writable: false })
    assert.throws(() => f.client.applyAuthoritySnapshot(data))
    assert.equal(f.client.authorityState, old)
    assert.equal(f.client.scriptEpoch, 1)
    assert.equal(f.first.base.flags._set === flags, true, 'retained allocation identity')
    assert.equal(f.home.getTile(4, 2).Generic === bucket, true, 'retained allocation identity')
    assert.equal(f.home.sector.entities === registry, true, 'retained allocation identity')
    assert.equal(f.publications.length, published)
  }
})
test('fresh inactive tombstones apply before authored sectors can render and stale epochs cannot resurrect them', () => {
  const f = fixture(),
    data = f.snapshot(2, [row(FIRST, AWAY, [8, 3], true), row(SECOND, HOME, [5, 2])], HOME, 1, 2)
  f.client.applyInitialManagedNpcs(data)
  assert.equal(f.first.map, f.away)
  assert.equal(f.first.base.flags.has('Destroyed'), true)
  assert.equal(f.first.visual.classes.current.sprite.iso.parent === null, true, 'retained allocation identity')
  f.client.authorityState = data
  assert.throws(() => f.client.applyAuthoritySnapshot(f.snapshot(3)), /epoch regressed/)
})
test('an inactive alive public item stays hidden at cold startup and reuses its sprite on return', async () => {
  const f = fixture(),
    sprite = f.first.visual.classes.current.sprite,
    data = f.snapshot(1, [row(FIRST, AWAY, [8, 3]), row(SECOND, HOME, [5, 2])])
  f.client.applyInitialManagedNpcs(data)
  assert.equal(f.first.map, f.away)
  assert.equal(f.first.ground, false)
  assert.equal(sprite.iso.parent === null, true, 'retained allocation identity')
  await f.accept(data)
  await f.accept(f.snapshot(2, data.itemLifecycle.objects, AWAY, 2))
  assert.equal(f.first.visual.classes.current.sprite === sprite, true, 'retained allocation identity')
  assert.equal(sprite.iso.parent === f.away.objectGroup, true, 'retained allocation identity')
  assert.equal(f.away.getTile(8, 3).Generic[f.first.id] === f.first, true, 'retained allocation identity')
})
test('a late first artwork attachment observes latest tombstone and cannot revive its cached sprite', async () => {
  const f = fixture(),
    gate = deferred(),
    cached = f.first.visual.classes.current.sprite
  cached.iso.removeFromParent()
  delete f.first.visual.classes.current.sprite
  f.client.scene.addEntity = async (entity, target) => {
    await gate.promise
    entity.visual.classes.current.sprite = cached
    target.addChild(cached.iso)
  }
  f.client.applyAuthoritySnapshot(f.snapshot())
  await Promise.resolve()
  f.client.applyAuthoritySnapshot(f.snapshot(2, [row(FIRST, HOME, [4, 2], true), row(SECOND, HOME, [5, 2])]))
  gate.resolve()
  await f.client.groundVisualReady
  assert.equal(cached.iso.parent === null, true, 'retained allocation identity')
  assert.equal(cached.iso.visible, false)
  assert.equal(cached.iso.eventMode, 'none')
  assert.deepEqual(f.errors, [])
})
test('Scene rechecks item destruction after loading artwork before attaching anything', async t => {
  const manager = clientCritterManager(api, new EventEmitter()),
    gate = deferred(),
    target = new api.PIXI.Container()
  const map = { id: HOME },
    world = { entityManager: manager }
  bindClientCritterWorld(manager, world, [map])
  const raw = { Base: { type: 'Generic', prototype: 900007, flags: [], location: [4, 2], offset: [0, 0] } }
  const prototype = new api.Prototype(manager)
  prototype.id = '900007'
  prototype.loadComponents(raw)
  manager.prototypes.set(prototype.id, prototype)
  const allocation = manager.stageEntity('scene-item', raw),
    registration = manager.prepareStagedEntities([allocation]),
    entity = allocation.entity
  registration.apply()
  registration.publish()
  entity.map = map
  entity.visual = {
    classes: {
      current: {
        sprite: {
          whenReady() {
            assert.fail('Destroyed item reached sprite readiness')
          },
        },
      },
    },
  }
  t.after(() => manager.removeEntity(entity))
  let loading = false
  const scene = {
    client: { map, world, stopped: false },
    async onNewEntity() {
      loading = true
      await gate.promise
    },
  }
  const pending = api.Scene.prototype.addEntity.call(scene, entity, target)
  assert.equal(loading, true)
  entity.base.flags.add('Destroyed')
  gate.resolve()
  await pending
  assert.equal(target.children.length, 0)
})
test('wire copies lifecycle metadata and rejects private fields or stale epochs before presentation', () => {
  const f = fixture(),
    accepted = [],
    errors = [],
    wire = new api.AuthorityClient(
      { protocolVersion: AUTHORITY_PROTOCOL_VERSION },
      { onSnapshot: x => accepted.push(x), onError: x => errors.push(x) },
    )
  const data = f.snapshot()
  wire.receiveSnapshot(data)
  data.itemLifecycle.objects[0].location[0] = 99
  assert.deepEqual(wire.snapshot.itemLifecycle.objects[0].location, [4, 2])
  const bad = f.snapshot(2)
  bad.itemLifecycle.objects[0].ownerId = '0'
  wire.receiveSnapshot(bad)
  assert.equal(errors.length, 1)
  assert.equal(accepted.length, 1)
  wire.close()
})
test('single-map script capabilities are validated, copied and targetable without a travel registry', () => {
  const f = fixture(),
    accepted = [],
    wire = new api.AuthorityClient(
      { protocolVersion: AUTHORITY_PROTOCOL_VERSION },
      { onSnapshot: x => accepted.push(x), onError: e => assert.fail(e.message) },
    )
  const data = f.snapshot()
  delete data.travel
  delete data.mapEpoch
  data.scriptTargets = [{ id: 'owned-recycler', kind: 'script', label: 'Recycle', location: [6, 7], usable: true }]
  wire.receiveSnapshot(data)
  data.scriptTargets[0].location[0] = 99
  assert.deepEqual(wire.snapshot.scriptTargets[0].location, [6, 7])
  assert.equal(
    api.ClientEngine.prototype.getInteractionTarget.call({ authorityState: wire.snapshot }, 'owned-recycler').id,
    'owned-recycler',
  )
  wire.close()
})

test('projection rollback restores exact refs once, while replay and superseded rollback cannot resurrect objects', () => {
  const f = fixture(),
    flags = f.first.base.flags._set,
    bucket = f.home.getTile(4, 2).Generic,
    registry = f.home.sector.entities
  const prepare = (objects, pinned?, previousObjects?) =>
    api.prepareItemLifecycleProjection(lifecycle(objects), f.entities.values(), f.maps, {
      activeMapId: HOME,
      groundItems: [],
      epoch: 1,
      pinned,
      previousEpoch: 1,
      previousObjects,
    })
  const draft = prepare([row(FIRST, HOME, [7, 3], true), row(SECOND, HOME, [5, 2])])
  draft.apply()
  assert.throws(() => draft.apply(), /replay/)
  assert.equal(f.first.base.flags.has('Destroyed'), true)
  draft.rollback()
  assert.equal(f.first.base.flags._set === flags, true, 'retained allocation identity')
  assert.equal(f.home.getTile(4, 2).Generic === bucket, true, 'retained allocation identity')
  assert.equal(f.home.sector.entities === registry, true, 'retained allocation identity')
  draft.rollback()
  assert.throws(() => draft.apply(), /replay/)
  const old = prepare([row(FIRST, HOME, [7, 3], true), row(SECOND, HOME, [5, 2])])
  old.apply()
  const newer = prepare([row(FIRST, HOME, [8, 3], true), row(SECOND, HOME, [5, 2])], old.roster, old.objects)
  newer.apply()
  assert.throws(() => old.rollback(), /superseded/)
  assert.equal(f.first.base.flags.has('Destroyed'), true)
  assert.equal(f.first.base.location.x, 8)
})
test('a staged item plan rejects changed components and flags before its first write', () => {
  for (const mode of ['component', 'flag', 'position']) {
    const f = fixture(),
      draft = api.prepareItemLifecycleProjection(
        lifecycle([row(FIRST, HOME, [7, 3], true), row(SECOND, HOME, [5, 2])]),
        f.entities.values(),
        f.maps,
        { activeMapId: HOME, groundItems: [], epoch: 1 },
      )
    if (mode === 'component') f.second.item = { ...f.second.item }
    if (mode === 'flag') f.second.base.flags.add('Off')
    if (mode === 'position') f.second.base.location.x = 6
    assert.throws(() => draft.apply(), /superseded/)
    assert.equal(f.first.base.flags.has('Destroyed'), false)
    assert.equal(f.first.base.location.x, 4)
  }
})
test('rollback rejects an in-place newer flag even when the applied Set reference is unchanged', () => {
  const f = fixture(),
    draft = api.prepareItemLifecycleProjection(
      lifecycle([row(FIRST, HOME, [7, 3], true), row(SECOND, HOME, [5, 2])]),
      f.entities.values(),
      f.maps,
      { activeMapId: HOME, groundItems: [], epoch: 1 },
    )
  draft.apply()
  const appliedFlags = f.first.base.flags._set,
    appliedRegistry = f.home.sector.entities
  appliedFlags.add('Off')
  assert.throws(() => draft.rollback(), /superseded collection/)
  assert.equal(f.first.base.flags._set, appliedFlags)
  assert.equal(f.first.base.flags.has('Off'), true)
  assert.equal(f.first.base.flags.has('Destroyed'), true)
  assert.equal(f.first.base.location.x, 7)
  assert.equal(f.home.sector.entities, appliedRegistry)
})
test('rollback preflights detached original bucket and sector contents before restoring any participant', () => {
  for (const mode of ['bucket', 'registry']) {
    const f = fixture(),
      oldBucket = f.home.getTile(4, 2).Generic,
      oldRegistry = f.home.sector.entities
    const draft = api.prepareItemLifecycleProjection(
      lifecycle([row(FIRST, HOME, [7, 3], true), row(SECOND, HOME, [5, 2])]),
      f.entities.values(),
      f.maps,
      { activeMapId: HOME, groundItems: [], epoch: 1 },
    )
    draft.apply()
    const appliedFlags = f.first.base.flags._set,
      currentRegistry = f.home.sector.entities,
      newer = { owned: true }
    if (mode === 'bucket') oldBucket.newer = newer
    else oldRegistry.set('newer', newer)
    assert.throws(() => draft.rollback(), /superseded collection/)
    assert.equal(f.first.base.flags._set, appliedFlags)
    assert.equal(f.first.base.location.x, 7)
    assert.equal(f.home.sector.entities, currentRegistry)
    assert.equal(f.home.getTile(4, 2).Generic !== oldBucket, true, 'retained allocation identity')
    assert.equal(mode === 'bucket' ? oldBucket.newer : oldRegistry.get('newer'), newer)
  }
})
test('rollback rejects in-place changes to an applied bucket or sector without losing the newer entry', () => {
  for (const mode of ['bucket', 'registry']) {
    const f = fixture(),
      draft = api.prepareItemLifecycleProjection(
        lifecycle([row(FIRST, HOME, [7, 3], true), row(SECOND, HOME, [5, 2])]),
        f.entities.values(),
        f.maps,
        { activeMapId: HOME, groundItems: [], epoch: 1 },
      )
    draft.apply()
    const bucket = f.home.getTile(4, 2).Generic,
      registry = f.home.sector.entities,
      newer = { owned: true }
    if (mode === 'bucket') bucket.newer = newer
    else registry.set('newer', newer)
    assert.throws(() => draft.rollback(), /superseded collection/)
    assert.equal(f.first.base.flags.has('Destroyed'), true)
    assert.equal(f.first.base.location.x, 7)
    assert.equal(f.home.getTile(4, 2).Generic === bucket, true, 'retained allocation identity')
    assert.equal(f.home.sector.entities === registry, true, 'retained allocation identity')
    assert.equal(mode === 'bucket' ? bucket.newer : registry.get('newer'), newer)
  }
})
test('shared NPC and item registry candidates preflight detached and applied contents as one batch', () => {
  for (const mode of ['detached', 'applied']) {
    const f = fixture(),
      original = f.home.sector.entities
    const managed = api.prepareManagedNpcPlacements(
      { version: 1, objects: [{ id: NPC, mapId: AWAY, location: [6, 2] }] },
      f.entities.values(),
      f.maps,
    )
    const items = api.prepareItemLifecycleProjection(
      lifecycle([row(FIRST, AWAY, [7, 3], true), row(SECOND, HOME, [5, 2])]),
      f.entities.values(),
      f.maps,
      { activeMapId: HOME, groundItems: [], epoch: 1, sectorEntities: managed.sectorEntities },
    )
    managed.apply()
    items.apply()
    const flags = f.first.base.flags._set,
      current = f.home.sector.entities,
      newer = { owned: true }
    ;(mode === 'detached' ? original : current).set('newer', newer)
    assert.throws(() => items.rollback(), /superseded collection/)
    assert.equal(f.first.base.flags._set === flags, true, 'retained allocation identity')
    assert.equal(f.first.map, f.away)
    assert.throws(() => managed.rollback(), /superseded collection/)
    assert.equal(f.npc.map, f.away)
    assert.equal(f.home.sector.entities, current)
    assert.equal((mode === 'detached' ? original : current).get('newer'), newer)
  }
})
