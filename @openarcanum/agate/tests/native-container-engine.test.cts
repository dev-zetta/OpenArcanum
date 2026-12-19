const { critterTerrain, bindClientCritterWorld, allocateClientCritter } =
  require('./fixtures/client-critter-frame.cts') as import('./fixtures/client-critter-frame.cjs').ClientCritterFrameFixtures
// SPDX-License-Identifier: GPL-3.0-or-later
// Real pooled ECS and ClientEngine; only browser drawing/ART timing is stood in.
// All identity assertions stay bounded and never format an ECS graph.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module'),
  path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents: `export {default as ClientEngine} from './client/ClientEngine'; export {default as AuthorityClient} from './client/network/AuthorityClient';
    export {default as PIXI} from './client/libs/PIXI'; export {default as Prototype} from './shared/entity/Prototype';export {default as Manager} from './shared/entity/Manager';
    export {default as Entity} from './shared/entity/Entity'; export {default as Flags} from './shared/Flags';
    export {default as GameMap} from './shared/map/GameMap'; export {default as GameWorld} from './shared/GameWorld';
    export {default as Sector} from './shared/map/Sector'; export {default as Location} from './shared/Location';
    export * from './client/ClientGeneratedNpcs'; export * from './shared/entity/NativeItemPresentation';
    export {nativeItemTemplateDeclaration} from './server/authority/AuthorityNativeItemPublication'; export {nativeContainerTemplateDeclaration} from './server/authority/AuthorityNativeContainerPublication';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-native-container-engine.ts',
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
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const home = 'Native home',
  away = 'Native away',
  seedId = 'Native home/Npc/owned-guide.json',
  npcId = 'runtime/Npc/guide/1',
  nativeId = 'authority:item:1',
  staticId = 'Native home/stock/owned-food.json',
  legacyId = 'owned-legacy-parcel'
const deferred = () => {
  let resolve!: () => void
  const promise = new Promise<void>(yes => {
    resolve = yes
  })
  return { promise, resolve }
}
function nativeRaw(type: string, prototype: number): any {
  return {
    Base: {
      type,
      prototype,
      flags: ['Flat', 'NoBlock'],
      location: [0, 0],
      offset: [0, 0],
      nameIndex: 3200,
      descIndex: prototype - 20,
    },
    Visual: {
      classes: {
        current: {
          type: 'Item',
          artIdentityVersion: 1,
          rawId: 0x60000003,
          resourcePath: `Original/item/owned-${type.toLowerCase()}`,
          stage: 'North',
          frame: 0,
          palette: 0,
        },
      },
      render: { flags: [], alpha: 255, scale: 100 },
    },
  }
}
function containerRaw(): any {
  return {
    Base: {
      type: 'Container',
      prototype: 300001,
      flags: ['NoBlock'],
      location: [0, 0],
      offset: [0, 0],
      nameIndex: 1200,
    },
    Visual: {
      classes: {
        current: {
          type: 'Container',
          artIdentityVersion: 1,
          resourcePath: 'Original/container/owned-pile',
          rawId: 0x70000000,
          stage: 'North',
          rotation: 0,
          frame: 0,
          palette: 0,
          variant: 0,
          flipped: false,
          originalFlags: 0,
        },
      },
      render: { flags: [], alpha: 255, scale: 100 },
    },
  }
}
const containerId = 'authority:container:1'
async function fixture(options: { legacy?: boolean; staticItem?: boolean; bootstrap?: boolean } = {}) {
  const events = new EventEmitter(),
    notices: string[] = [],
    registrations: string[][] = [],
    documents = new Map<string, any>(),
    errors: unknown[] = []
  const npcRaw = {
    Base: {
      type: 'Npc',
      prototype: 17001,
      location: [3, 5],
      offset: [0, 0],
      flags: ['Off', 'Invulnerable', 'SeeThrough'],
      nameIndex: 123,
    },
    Visual: {
      classes: {
        current: {
          type: 'Critter',
          race: 'Human',
          gender: 'Male',
          armor: 'Villager',
          shield: 'None',
          weapon: 'Unarmed',
          animation: 'Stand',
          stage: 'SouthEast',
          rawId: 0x20000000,
          artIdentityVersion: 1,
          resourcePath: 'Original/critter/owned-guide',
          palette: 0,
        },
      },
      render: { flags: [], alpha: 255, scale: 100 },
    },
    Critter: { inventory: [], inventoryIndex: 0, goldId: null, flags: [] },
    Npc: { flags: [], waypoints: [] },
    Spell: { flags: [] },
  }
  documents.set('npc', npcRaw)
  const logger = Object.getOwnPropertyDescriptor(globalThis, 'lll')
  Object.defineProperty(globalThis, 'lll', { value: () => {}, configurable: true, writable: true })
  let manager: any
  try {
    manager = new api.Manager({
      options: { standaloneMode: true },
      events,
      registerClasses() {},
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents.get(id))
        },
      },
    })
  } finally {
    if (logger) Object.defineProperty(globalThis, 'lll', logger)
    else Reflect.deleteProperty(globalThis, 'lll')
  }
  await manager.loadPrototype('17001', 'npc')
  const seed = await manager.newEntity('seed-runtime', structuredClone(npcRaw))
  seed.sourcePath = seedId
  const makeMap = (id: string) => {
    const tiles = new Map<string, any>(),
      sectors = new Map<string, any>(),
      map: any = {
        id,
        width: 2,
        height: 2,
        tiles,
        sectors,
        entityManager: manager,
        gameEngine: { events },
        world: { events },
        objectGroup: new api.PIXI.Container(),
        rootGroup: new api.PIXI.Container(),
        getTile(x: number, y: number) {
          if (x < 0 || y < 0 || x >= 128 || y >= 128) return undefined
          const key = `${x},${y}`
          if (!tiles.has(key)) tiles.set(key, { type: 'floor', outdoor: true })
          return tiles.get(key)
        },
        getSectorFromLocation(point: any) {
          const key = `${point.x >> 6},${point.y >> 6}`
          if (!sectors.has(key)) {
            const sector = new api.Sector(map)
            sector.entities = new Map()
            sector.x = point.x >> 6
            sector.y = point.y >> 6
            sector.getTileFromLocation = (location: any) => map.getTile(location.x, location.y)
            sectors.set(key, sector)
          }
          return sectors.get(key)
        },
        moveEntity: api.GameMap.prototype.moveEntity,
      }
    map.rootGroup.addChild(map.objectGroup)
    return map
  }
  const source = makeMap(home),
    destination = makeMap(away),
    maps = new Map([
      [home, source],
      [away, destination],
    ])
  seed.map = source
  source.getTile(3, 5).Npc = { [seed.id]: seed }
  source.getSectorFromLocation(seed.base.location).entities.set(seed.id, seed)
  const declarations = [
    ['Food', 10125],
    ['Generic', 15085],
    ['Written', 14082],
    ['Gold', 9076],
  ].map(([type, prototype]) => api.nativeItemTemplateDeclaration(nativeRaw(String(type), Number(prototype))))
  const containerTemplate = api.nativeContainerTemplateDeclaration(containerRaw())
  const nativeTemplate = (type = 'Food') => declarations.find(value => value.type === type)!
  let fixed: any, legacy: any
  const addOriginal = async (publicId: string, runtimeId: string, raw: any, ground: boolean) => {
    const prototype = String(raw.Base.prototype)
    documents.set(prototype, raw)
    await manager.loadPrototype(prototype, prototype)
    const entity = await manager.newEntity(runtimeId, structuredClone(raw))
    entity.sourcePath = publicId
    entity.map = source
    entity.ground = ground
    source.getSectorFromLocation(entity.base.location).entities.set(runtimeId, entity)
    if (ground)
      (source.getTile(entity.base.location.x, entity.base.location.y)[entity.base.type] ||= {})[runtimeId] = entity
    return entity
  }
  if (options.staticItem)
    fixed = await addOriginal(
      staticId,
      'static-runtime',
      {
        ...nativeRaw('Food', 10125),
        Base: {
          ...nativeRaw('Food', 10125).Base,
          location: [9, 10],
          flags: ['Flat', 'NoBlock', 'Inventory'],
          health: { points: 987654321 },
        },
        Item: { parent: 'private-stock-holder', invLocation: 77, weight: 1, flags: [] },
        Food: { flags: [], privateEffect: 'never-public' },
      },
      false,
    )
  if (options.legacy)
    legacy = await addOriginal(
      legacyId,
      'legacy-runtime',
      {
        ...nativeRaw('Generic', 15000),
        Base: { ...nativeRaw('Generic', 15000).Base, location: [4, 5] },
        Item: { parent: null, invLocation: 0, weight: 1, groundTransferSupported: true, flags: [] },
        Generic: { flags: [] },
      },
      true,
    )
  const npcHash = createHash('sha256').update(api.generatedNpcTemplateText(seed)).digest('hex')
  manager.cleanDirtyEntities()
  for (const kind of [api.Manager.COMPONENT_ADDED, api.Manager.ENTITY_CREATED, api.Manager.ENTITY_REMOVE])
    manager.messenger.listenTo(kind, () => notices.push(kind))
  const prepareRegistration = manager.prepareStagedEntities.bind(manager)
  manager.prepareStagedEntities = (allocations: any[]) => {
    registrations.push(allocations.map(row => row.entity.id))
    return prepareRegistration(allocations)
  }
  const stage = new api.PIXI.Container()
  stage.addChild(source.rootGroup)
  const makeSprite = () => ({
    iso: Object.assign(new api.PIXI.Sprite(), { eventMode: 'static', offset: { x: 0, y: 0 } }),
    loading: false,
    stage: 'SouthEast',
    totalFrames: 1,
    frameRate: 1,
    meta: {},
    setPosition(x: number, y: number) {
      this.iso.position.set(x, y)
    },
    setFrame() {},
    update() {},
    async change(visual: any) {
      this.stage = visual.stage
    },
  })
  const player = await allocateClientCritter(api, manager, {
    id: '0',
    sourcePath: 'owned-player',
    map: source,
    base: { type: 'Pc', location: new api.Location([2, 5]), offset: { x: 0, y: 0 }, flags: new api.Flags() },
    visual: { classes: { current: { animation: 'Stand', stage: 'SouthEast', sprite: makeSprite() } } },
  })
  source.getTile(2, 5).Pc = { '0': player }
  source.getSectorFromLocation(player.base.location).entities.set('0', player)
  // Startup allocations precede observations of live replica publication.
  notices.length = 0
  registrations.length = 0
  const client = new api.ClientEngine(manager.gameEngine, { standaloneMode: true })
  const hooks: { entity?: (entity: any) => Promise<void>; map?: (map: any) => Promise<void> } = {}
  client.stopped = false
  client.player = player
  client.map = source
  client.activeMapEpoch = 1
  client.scriptEpoch = 1
  client.world = {
    maps,
    entityManager: manager,
    async loadMap(id: string) {
      return maps.get(id)
    },
    placeEntity: api.GameWorld.prototype.placeEntity,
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
    close() {},
  }
  client.initializeClientScripts = () => {}
  client.guiManager = { setEntityVisibility() {} }
  client.getConversationSession = () => ({ observe() {}, async fetchJournal() {} })
  client.getCharacterSession = () => ({ observe() {} })
  client.getCompanionSession = () => ({ async fetch() {} })
  client.refreshInventory = async () => {}
  client.onRuntimeError = (error: unknown) => errors.push(error)
  client.scene = {
    roofLayer: {
      isCovered() {
        return false
      },
      isInteriorVisible() {
        return true
      },
      trackEntity() {},
    },
    sortGroup() {},
    setCameraLocation() {},
    stop() {},
    retireMap(map: any) {
      map.rootGroup.removeFromParent()
    },
    async addMap(map: any) {
      await hooks.map?.(map)
      stage.addChild(map.rootGroup)
      for (const sector of map.sectors.values())
        for (const entity of sector.entities.values()) {
          if (
            entity.visual &&
            entity.ground !== false &&
            !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
            !entity.base.flags.has('Inventory')
          )
            await this.addEntity(entity, map.objectGroup)
        }
    },
    async addEntity(entity: any, target: any) {
      await hooks.entity?.(entity)
      const sprite = (entity.visual.classes.current.sprite ||= makeSprite())
      // Stand in for the immutable original ART mirror/hotspot correction.
      sprite.iso.offset = { x: entity.base.offset.x + (entity.base.type === 'Npc' ? 0 : 2), y: entity.base.offset.y }
      target.addChild(sprite.iso)
    },
  }
  const native = (type = 'Food', id = nativeId, change: any = {}) => ({
    id,
    prototypeId: nativeTemplate(type).prototypeId,
    templateHash: nativeTemplate(type).templateHash,
    mapId: home,
    location: [12, 13],
    offset: [7, -4],
    wading: true,
    state: 'ground',
    ...change,
  })
  const container = (change: any = {}) => ({
    id: containerId,
    prototypeId: containerTemplate.prototypeId,
    templateHash: containerTemplate.templateHash,
    mapId: home,
    location: [4, 5],
    offset: [7, -4],
    wading: false,
    state: 'visible',
    ...change,
  })
  const npc = (change: any = {}) => ({
    id: npcId,
    sourceId: seedId,
    templateHash: npcHash,
    mapId: home,
    location: [4, 5],
    off: false,
    ...change,
  })
  const snapshot = (revision = 1, rows: any[] = [], change: any = {}): any => {
    const mapId = change.mapId ?? home,
      npcRows = change.npcRows ?? [],
      result = {
        version: AUTHORITY_PROTOCOL_VERSION,
        critterTerrain: critterTerrain('0', seedId, ...npcRows.map(row => row.id)),
        revision,
        mutationRevision: revision,
        mapId,
        mapEpoch: 1,
        scriptEpoch: 1,
        managedNpcs: { version: 1, objects: [{ id: seedId, mapId: home, location: [3, 5] }] },
        generatedNpcs: { version: 1, templates: [{ sourceId: seedId, templateHash: npcHash }], objects: npcRows },
        nativeContainers: { version: 1, templates: [containerTemplate], objects: change.containerRows ?? [] },
        nativeItems: { version: 1, templates: declarations, objects: rows },
        itemLifecycle: {
          version: 1,
          objects: options.legacy ? [{ id: legacyId, mapId: home, location: [4, 5], destroyed: false }] : [],
        },
        actors: [{ id: '0', location: [2, 5], movement: null, lastCommand: null }],
        pause: { supported: true, paused: false },
        scriptObjects: [],
        scriptTargets: [],
        travel: { mapIds: [home, away], targets: [] },
        conversationTargets: [],
        groundItems:
          options.legacy && mapId === home
            ? [
                {
                  id: legacyId,
                  kind: 'ground',
                  label: 'Owned parcel',
                  type: 'Generic',
                  prototypeId: 15000,
                  location: [4, 5],
                  mapId: home,
                },
              ]
            : [],
        npcs: npcRows
          .filter((row: any) => row.mapId === mapId && !row.off)
          .map((row: any) => ({ id: row.id, location: [...row.location], movement: null, sourcePose: null })),
        ...change,
      }
    Reflect.deleteProperty(result, 'npcRows')
    Reflect.deleteProperty(result, 'containerRows')
    return result
  }
  const boot = async () => {
    client.applyAuthoritySnapshot(snapshot())
    await client.initializeGeneratedNpcTemplates(client.authorityState)
    await client.initializeNativeItemTemplates(client.authorityState)
    await client.initializeNativeContainerTemplates(client.authorityState)
    client.ready = true
  }
  if (options.bootstrap !== false) await boot()
  const accept = async (value: any) => {
    client.applyAuthoritySnapshot(value)
    await client.mapVisualReady
    await Promise.all([
      client.nativeItemVisualReady,
      client.nativeContainerVisualReady,
      client.npcVisualReady,
      client.scriptVisualReady,
    ])
  }
  const used = (): Record<string, number> =>
    Object.fromEntries(Object.entries(manager.poolStats()).map(([name, value]: any) => [name, value.used]))
  const assertUsed = (expected: Record<string, number>) => {
    const actual = used()
    for (const key of new Set([...Object.keys(actual), ...Object.keys(expected)]))
      assert.equal(actual[key] ?? 0, expected[key] ?? 0, `bounded pool ${key}`)
  }
  const stop = async () => {
    client.stop()
    await client.generatedNpcTeardown
    await client.nativeItemTeardown
    await client.nativeContainerTeardown
  }
  return {
    client,
    manager,
    seed,
    fixed,
    legacy,
    source,
    destination,
    maps,
    declarations,
    nativeTemplate,
    native,
    containerTemplate,
    container,
    npc,
    snapshot,
    accept,
    boot,
    stop,
    hooks,
    errors,
    notices,
    registrations,
    used,
    assertUsed,
    stage,
  }
}

test('live ClientEngine composes Container, Item, NPC and legacy buckets through one guarded registration', async () => {
  const f = await fixture({ legacy: true }),
    item = f.native('Food', nativeId, { location: [4, 5] })
  await f.accept(f.snapshot(2, [item], { npcRows: [f.npc()], containerRows: [f.container()] }))
  const entity = f.manager.entities.get(containerId),
    identity = f.client.nativeContainerRoster.get(containerId),
    sprite = entity.visual.classes.current.sprite
  assert.equal(f.registrations.length, 1)
  assert.equal(f.registrations[0].length, 3)
  assert.equal(f.notices.length, 9)
  assert.equal(identity.entity === entity && identity.owned === true, true)
  assert.equal(entity.authoritativeContainer, true)
  assert.equal(entity.components.map(api.Entity.componentToName).join(','), 'base,visual')
  for (const key of ['container', 'item', 'npc', 'critter', 'key', 'keyRing', 'gold', 'prototype'])
    assert.equal(Reflect.get(entity, key) === undefined, true, key)
  assert.equal(f.source.getTile(4, 5).Container[containerId] === entity, true)
  assert.equal(f.source.getTile(4, 5).Generic['legacy-runtime'] === f.legacy, true)
  assert.equal(f.source.getTile(4, 5).Food[nativeId] === f.manager.entities.get(nativeId), true)
  assert.equal(f.source.getSectorFromLocation(entity.base.location).entities.get(containerId) === entity, true)
  assert.equal(sprite.iso.visible, true)
  assert.equal(sprite.iso.parent === f.source.objectGroup, true)
  assert.equal(f.manager.dynamicEntities.has(containerId), false)
  assert.equal(f.client.getInteractionTarget(containerId), undefined)
  await f.stop()
  assert.equal(f.manager.entities.has(containerId), false)
  assert.equal(f.manager.entities.get(f.legacy.id) === f.legacy, true)
})

test('late ClientEngine participant failure rewinds Container allocation, spatial references and accepted packet atomically', async () => {
  const f = await fixture({ legacy: true }),
    before = f.used(),
    registry = f.manager.entities,
    tile = f.source.getTile(4, 5),
    sector = f.source.getSectorFromLocation(f.legacy.base.location),
    members = sector.entities,
    previous = f.client.authorityState,
    prepare = f.client.prepareNpcWorld
  f.client.prepareNpcWorld = function (...args: any[]) {
    const candidate = prepare.apply(this, args)
    candidate.lifecycle = {
      ...candidate.lifecycle,
      apply() {
        throw Error('owned late Container participant')
      },
    }
    return candidate
  }
  assert.throws(
    () => f.client.applyAuthoritySnapshot(f.snapshot(2, [f.native()], { containerRows: [f.container()] })),
    /late Container participant/,
  )
  assert.equal(f.manager.entities === registry && sector.entities === members, true)
  assert.equal(Object.hasOwn(tile, 'Container'), false)
  assert.equal(f.client.authorityState === previous, true)
  assert.equal(f.manager.entities.has(containerId), false)
  assert.equal(f.notices.length, 0)
  f.assertUsed(before)
  f.client.prepareNpcWorld = prepare
  await f.accept(f.snapshot(2, [f.native()], { containerRows: [f.container()] }))
  assert.equal(f.manager.entities.has(containerId), true)
  await f.stop()
})

test('ClientEngine Container visuals hide across maps and destruction, then reuse the exact allocation after a new checkpoint epoch', async () => {
  const f = await fixture()
  await f.accept(f.snapshot(2, [], { containerRows: [f.container()] }))
  const entity = f.manager.entities.get(containerId),
    sprite = entity.visual.classes.current.sprite
  await f.accept(f.snapshot(3, [], { mapId: away, mapEpoch: 2, containerRows: [f.container({ state: 'hidden' })] }))
  assert.equal(sprite.iso.visible, false)
  assert.equal(sprite.iso.parent === null, true)
  assert.equal(f.source.getTile(4, 5).Container[containerId], undefined)
  await f.accept(f.snapshot(4, [], { mapEpoch: 3, containerRows: [f.container()] }))
  assert.equal(f.manager.entities.get(containerId) === entity, true)
  assert.equal(sprite.iso.visible, true)
  assert.equal(sprite.iso.parent === f.source.objectGroup, true)
  await f.accept(f.snapshot(5, [], { mapEpoch: 3, containerRows: [f.container({ state: 'destroyed' })] }))
  assert.equal(entity.base.flags.has('Destroyed'), true)
  assert.equal(sprite.iso.visible, false)
  assert.throws(
    () => f.client.applyAuthoritySnapshot(f.snapshot(6, [], { mapEpoch: 3, containerRows: [f.container()] })),
    /resurrection outside checkpoint epoch/,
  )
  await f.accept(f.snapshot(6, [], { mapEpoch: 3, scriptEpoch: 2, containerRows: [f.container()] }))
  assert.equal(f.manager.entities.get(containerId) === entity, true)
  assert.equal(entity.base.flags.has('Destroyed'), false)
  assert.equal(sprite.iso.visible, true)
  assert.equal(f.registrations.length, 1)
  assert.equal(f.errors.length, 0)
  await f.stop()
})

test('ClientEngine teardown waits for late Container ART and releases only the exact owned presentation pools', async () => {
  const f = await fixture({ legacy: true }),
    before = f.used(),
    gate = deferred()
  f.hooks.entity = async entity => {
    if (entity.sourcePath === containerId) await gate.promise
  }
  f.client.applyAuthoritySnapshot(f.snapshot(2, [], { containerRows: [f.container()] }))
  const entity = f.manager.entities.get(containerId),
    visual = entity.visual,
    location = entity.base.location,
    stopping = f.stop()
  assert.equal(
    f.manager.entities.get(containerId) === entity,
    true,
    'pending ART still owns its live Visual allocation',
  )
  gate.resolve()
  await stopping
  assert.equal(f.manager.entities.has(containerId), false)
  assert.equal(f.source.getTile(4, 5).Container[containerId], undefined)
  assert.equal(f.source.getSectorFromLocation(location).entities.has(containerId), false)
  assert.equal(f.manager.entities.get(f.legacy.id) === f.legacy, true)
  assert.equal(visual.classes.current.sprite.iso.destroyed, true)
  f.assertUsed(before)
  assert.equal(f.errors.length, 0)
})

test('failed composed Container rollback retires only its unpublished allocation after late ART without replacing newer collections', async () => {
  const f = await fixture({ legacy: true }),
    before = f.used(),
    gate = deferred(),
    prepare = f.client.prepareNpcWorld
  let entity: any, currentRegistry: any, currentMembers: any, currentBucket: any, load: Promise<unknown> | undefined
  f.hooks.entity = async candidate => {
    if (candidate.sourcePath === containerId) await gate.promise
  }
  f.client.prepareNpcWorld = function (...args: any[]) {
    const candidate = prepare.apply(this, args)
    candidate.lifecycle = {
      ...candidate.lifecycle,
      apply() {
        entity = candidate.containers.roster.get(containerId).entity
        currentRegistry = new Map(f.manager.entities)
        f.manager.entities = currentRegistry
        const sector = f.source.getSectorFromLocation(entity.base.location)
        currentMembers = new Map(sector.entities)
        sector.entities = currentMembers
        currentBucket = { ...f.source.getTile(4, 5).Container }
        f.source.getTile(4, 5).Container = currentBucket
        load = f.client.trackNativeContainerLoad(f.client.scene.addEntity(entity, f.source.objectGroup))
        throw Error('owned late Container fault after newer indexes')
      },
    }
    return candidate
  }
  assert.throws(
    () => f.client.applyAuthoritySnapshot(f.snapshot(2, [], { containerRows: [f.container()] })),
    (error: any) => error instanceof AggregateError,
  )
  assert.equal(f.client.failedWorldProjections.size, 1)
  assert.equal(f.notices.length, 0)
  const stopping = f.stop()
  assert.equal(currentRegistry.get(containerId) === entity, true)
  gate.resolve()
  await load
  await stopping
  assert.equal(f.manager.entities === currentRegistry, true)
  assert.equal(currentRegistry.has(containerId), false)
  assert.equal(currentMembers.has(containerId), false)
  assert.equal(Object.hasOwn(currentBucket, containerId), false)
  assert.equal(currentRegistry.get(f.legacy.id) === f.legacy, true)
  assert.equal(currentRegistry.get(f.seed.id) === f.seed, true)
  f.assertUsed(before)
})

test('Container snapshots are mandatory and identity collisions reject before changing a live ClientEngine world', async () => {
  const f = await fixture(),
    before = f.used(),
    previous = f.client.authorityState,
    missing = f.snapshot(2)
  Reflect.deleteProperty(missing, 'nativeContainers')
  assert.throws(() => f.client.applyAuthoritySnapshot(missing), /native container snapshot/)
  assert.throws(
    () =>
      f.client.applyAuthoritySnapshot(
        f.snapshot(2, [f.native('Food', containerId)], { containerRows: [f.container()] }),
      ),
    /Container also appeared/,
  )
  assert.equal(f.client.authorityState === previous, true)
  assert.equal(f.manager.entities.has(containerId), false)
  f.assertUsed(before)
  await f.stop()
})

test('Container postcommit observer failure keeps the published allocation irreversible until owned teardown', async () => {
  const f = await fixture({ legacy: true }),
    before = f.used()
  f.manager.messenger.listenTo(api.Manager.COMPONENT_ADDED, () => {
    throw Error('owned Container postcommit observer')
  })
  assert.throws(
    () => f.client.applyAuthoritySnapshot(f.snapshot(2, [], { containerRows: [f.container()] })),
    /postcommit observer/,
  )
  const entity = f.manager.entities.get(containerId)
  assert.equal(f.client.nativeContainerRoster.get(containerId).entity === entity, true)
  assert.equal(entity.authoritativeContainer, true)
  assert.equal(f.source.getTile(4, 5).Container[containerId] === entity, true)
  await f.stop()
  assert.equal(f.manager.entities.has(containerId), false)
  assert.equal(f.manager.entities.get(f.legacy.id) === f.legacy, true)
  f.assertUsed(before)
})

test('AuthorityClient validates mandatory Container timeline and roster separation before delivering a snapshot', async () => {
  const f = await fixture(),
    packets: any[] = [],
    errors: unknown[] = []
  const makeClient = () =>
    new api.AuthorityClient(
      { protocolVersion: AUTHORITY_PROTOCOL_VERSION },
      { onSnapshot: (value: any) => packets.push(value), onError: (error: unknown) => errors.push(error) },
    )
  const client = makeClient(),
    first = f.snapshot(2, [], { containerRows: [f.container()] })
  client.receiveSnapshot(first)
  assert.equal(packets.length, 1)
  assert.equal(client.snapshot.nativeContainers.objects[0].state, 'visible')
  const hidden = f.snapshot(3, [], { containerRows: [f.container({ state: 'hidden', location: [99, 99] })] })
  client.receiveSnapshot(hidden)
  assert.equal(packets.length, 1)
  assert.equal(errors.length, 1)
  assert.equal(client.snapshot.revision, 2)
  const missingClient = makeClient(),
    missing = f.snapshot()
  Reflect.deleteProperty(missing, 'nativeContainers')
  missingClient.receiveSnapshot(missing)
  assert.equal(errors.length, 2)
  assert.equal(missingClient.snapshot === null, true)
  const collision = makeClient()
  collision.receiveSnapshot(f.snapshot(2, [f.native('Food', containerId)], { containerRows: [f.container()] }))
  assert.equal(errors.length, 3)
  assert.equal(collision.snapshot === null, true)
  await f.stop()
})
