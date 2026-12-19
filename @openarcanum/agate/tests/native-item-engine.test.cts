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
      contents: `export {default as ClientEngine} from './client/ClientEngine';
    export {default as PIXI} from './client/libs/PIXI'; export {default as Prototype} from './shared/entity/Prototype';export {default as Manager} from './shared/entity/Manager';
    export {default as Entity} from './shared/entity/Entity'; export {default as Flags} from './shared/Flags';
    export {default as GameMap} from './shared/map/GameMap'; export {default as GameWorld} from './shared/GameWorld';
    export {default as Sector} from './shared/map/Sector'; export {default as Location} from './shared/Location';
    export * from './client/ClientGeneratedNpcs'; export * from './shared/entity/NativeItemPresentation';
    export {nativeItemTemplateDeclaration} from './server/authority/AuthorityNativeItemPublication';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-native-item-engine.ts',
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
        gameEngine: manager.gameEngine,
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
            sector.x = point.x >> 6
            sector.y = point.y >> 6
            sector.id = api.Sector.makeId(sector.x, sector.y)
            sector.entities = new Map()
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
        nativeContainers: { version: 1, templates: [], objects: [] },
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
    return result
  }
  const boot = async () => {
    client.applyAuthoritySnapshot(snapshot())
    await client.initializeGeneratedNpcTemplates(client.authorityState)
    await client.initializeNativeItemTemplates(client.authorityState)
    client.ready = true
  }
  if (options.bootstrap !== false) await boot()
  const accept = async (value: any) => {
    client.applyAuthoritySnapshot(value)
    await client.mapVisualReady
    await Promise.all([client.nativeItemVisualReady, client.npcVisualReady, client.scriptVisualReady])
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

test('live generated NPC and four native item families publish through one common registration with legacy Generic buckets preserved', async () => {
  const f = await fixture({ legacy: true }),
    rows = ['Food', 'Generic', 'Written', 'Gold'].map((type, index) =>
      f.native(type, `native:${type}`, { location: type === 'Generic' ? [4, 5] : [12 + index, 13] }),
    )
  await f.accept(f.snapshot(2, rows, { npcRows: [f.npc()] }))
  assert.equal(f.registrations.length, 1)
  assert.equal(f.registrations[0].length, 5)
  assert.equal(f.notices.length, 15)
  for (const row of rows) {
    const entity = f.manager.entities.get(row.id),
      identity = f.client.nativeItemRoster.get(row.id),
      sprite = entity.visual.classes.current.sprite
    assert.ok(identity.entity === entity, 'retained native identity is exact')
    assert.equal(identity.owned, true)
    assert.deepEqual(entity.components.map(api.Entity.componentToName), ['base', 'visual'])
    for (const key of ['item', 'food', 'generic', 'written', 'gold', 'spell', 'critter', 'npc', 'prototype'])
      assert.ok(Reflect.get(entity, key) === undefined, `public replica excludes ${key}`)
    assert.equal(sprite.iso.visible, true)
    assert.ok(sprite.iso.parent === f.source.objectGroup, 'current ART attaches to the active map')
    assert.ok(
      f.source.getTile(...row.location)[entity.base.type][entity.id] === entity,
      'type bucket preserves exact identity',
    )
    assert.equal(f.client.getInteractionTarget(row.id), undefined, 'presentation does not invent pickup admission')
  }
  assert.ok(
    f.source.getTile(4, 5).Generic['legacy-runtime'] === f.legacy,
    'shared Generic bucket retains the legacy object',
  )
  assert.equal(Object.keys(f.source.getTile(4, 5).Generic).length, 2)
  assert.ok(f.manager.entities.get(npcId)?.authoritativeNpc === true, 'the same batch publishes the generated NPC')
  const reordered = f.snapshot(3, rows, { npcRows: [f.npc()] })
  reordered.nativeItems.templates = [...reordered.nativeItems.templates].reverse()
  await f.accept(reordered)
  assert.equal(f.registrations.length, 1, 'legal catalog reordering does not allocate again')
  assert.equal(f.errors.length, 0)
  await f.stop()
})

test('late composed participant failure rolls back native/NPC registration and exact shared collections before any notices', async () => {
  const f = await fixture({ legacy: true }),
    registry = f.manager.entities,
    bucket = f.source.getTile(4, 5).Generic,
    sector = f.source.getSectorFromLocation(new api.Location([4, 5])),
    sectorRegistry = sector.entities,
    before = f.used(),
    previous = f.client.authorityState,
    prepare = f.client.prepareNpcWorld
  f.client.prepareNpcWorld = function (...args: any[]) {
    const candidate = prepare.apply(this, args)
    candidate.lifecycle = {
      ...candidate.lifecycle,
      apply() {
        throw Error('owned late world participant')
      },
    }
    return candidate
  }
  assert.throws(
    () =>
      f.client.applyAuthoritySnapshot(
        f.snapshot(2, [f.native('Generic', nativeId, { location: [4, 5] })], { npcRows: [f.npc()] }),
      ),
    /owned late world participant/,
  )
  assert.ok(f.manager.entities === registry, 'rollback restores the exact Manager registry')
  assert.ok(f.source.getTile(4, 5).Generic === bucket, 'rollback restores the exact Generic bucket')
  assert.ok(sector.entities === sectorRegistry, 'rollback restores the exact sector registry')
  assert.ok(f.client.authorityState === previous, 'rejected world retains the accepted packet')
  assert.equal(f.manager.entities.has(nativeId), false)
  assert.equal(f.manager.entities.has(npcId), false)
  assert.equal(f.notices.length, 0)
  f.assertUsed(before)
  f.client.prepareNpcWorld = prepare
  await f.accept(f.snapshot(2, [f.native('Generic', nativeId, { location: [4, 5] })], { npcRows: [f.npc()] }))
  assert.ok(
    f.manager.entities.has(nativeId) && f.manager.entities.has(npcId),
    'rejected allocation IDs can be admitted by the next valid batch',
  )
  await f.stop()
})

test('terminal rollback failure retires the exact mixed unpublished batch after ART and scene work without rewinding newer collections', async () => {
  const f = await fixture({ legacy: true }),
    pools = f.used(),
    nativeGate = deferred(),
    npcGate = deferred(),
    workerGate = deferred()
  const prepare = f.client.prepareAuthorityNpcProjection,
    loads: Promise<unknown>[] = []
  const detachedQuery = { components: [...f.seed.components], entities: [f.seed, f.legacy] }
  const detachedSector = f.source.getSectorFromLocation(f.legacy.base.location).entities,
    detachedBucket = f.source.getTile(4, 5).Generic
  f.manager.groups.set('owned-earlier-query', detachedQuery)
  let candidate: any,
    native: any,
    npc: any,
    currentRegistry: any,
    currentSector: any,
    currentBucket: any,
    currentGroup: any
  let nativeVisual: any,
    npcVisual: any,
    stopped = false
  f.hooks.entity = async entity => {
    if (entity.sourcePath === nativeId) await nativeGate.promise
    if (entity.sourcePath === npcId) await npcGate.promise
  }
  f.client.prepareAuthorityNpcProjection = function (...args: any[]) {
    candidate = prepare.apply(this, args)
    candidate.lifecycle = {
      ...candidate.lifecycle,
      apply() {
        native = candidate.native.roster.get(nativeId).entity
        npc = candidate.generated.roster.get(npcId).entity
        nativeVisual = native.visual
        npcVisual = npc.visual
        // Legitimate later index/query copies invalidate full rollback guards.
        // Their unrelated members must survive terminal allocation cleanup.
        currentRegistry = new Map(f.manager.entities)
        f.manager.entities = currentRegistry
        const sector = f.source.getSectorFromLocation(native.base.location)
        currentSector = new Map(sector.entities)
        sector.entities = currentSector
        const tile = f.source.getTile(4, 5)
        currentBucket = { ...tile.Generic }
        tile.Generic = currentBucket
        detachedSector.set(native.id, native)
        detachedSector.set(npc.id, npc)
        detachedBucket[native.id] = native
        detachedQuery.entities = [...detachedQuery.entities]
        f.manager.groups.delete('owned-earlier-query')
        currentGroup = { components: [...f.seed.components], entities: [f.seed, f.legacy, native, npc] }
        f.manager.groups.set('owned-later-query', currentGroup)
        loads.push(f.client.trackNativeItemLoad(f.client.scene.addEntity(native, f.source.objectGroup)))
        loads.push(f.client.trackGeneratedWorldLoad(f.client.scene.addEntity(npc, f.source.objectGroup)))
        f.client.trackGeneratedWorldLoad(workerGate.promise)
        throw Error('owned late fault after newer indices')
      },
    }
    return candidate
  }
  try {
    assert.throws(
      () =>
        f.client.applyAuthoritySnapshot(
          f.snapshot(2, [f.native('Generic', nativeId, { location: [4, 5] })], { npcRows: [f.npc()] }),
        ),
      error => {
        assert.equal(error instanceof AggregateError, true)
        assert.equal(
          (error as AggregateError).errors.some(value => String(value).includes('owned late fault')),
          true,
        )
        return true
      },
    )
    const retirement = candidate.generated.retirement
    assert.equal(Object.isFrozen(retirement.entities), true)
    assert.equal(retirement.entities.length, 2)
    assert.equal(f.client.failedWorldProjections.size, 1)
    assert.equal(f.notices.length, 0)
    // The capability cannot release a component now owned by another entity,
    // even though it can still recognize the original allocation handle.
    const actualVisual = native.visual
    native.visual = f.seed.visual
    try {
      assert.throws(() => retirement.preflight(), /retirement .*ownership changed/)
      assert.throws(() => retirement.retire(), /retirement .*ownership changed/)
      assert.equal(f.manager.entities.get(nativeId) === native, true, 'failed proof removes no prefix of the batch')
      assert.equal(f.manager.entities.get(npcId) === npc, true)
    } finally {
      native.visual = actualVisual
    }
    const stopping = f.stop().then(() => {
      stopped = true
    })
    await Promise.resolve()
    assert.equal(stopped, false)
    assert.equal(native.scriptOff, true)
    assert.equal(npc.scriptOff, true)
    assert.equal(f.manager.entities.get(nativeId) === native, true, 'unsettled ART still owns its pooled Visual')
    nativeGate.resolve()
    npcGate.resolve()
    await Promise.all(loads)
    await Promise.resolve()
    assert.equal(stopped, false, 'scene worker retirement also precedes pool release')
    assert.equal(f.manager.entities.get(npcId) === npc, true)
    assert.equal(nativeVisual.classes.current.sprite.iso.visible, false)
    assert.equal(npcVisual.classes.current.sprite.iso.visible, false)
    const nativeIso = nativeVisual.classes.current.sprite.iso,
      npcIso = npcVisual.classes.current.sprite.iso
    assert.equal(nativeIso.destroyed, false)
    assert.equal(npcIso.destroyed, false)
    workerGate.resolve()
    await stopping
    assert.equal(nativeIso.destroyed, true)
    assert.equal(npcIso.destroyed, true)
    assert.equal(f.manager.entities === currentRegistry, true, 'terminal cleanup retains the newer registry')
    assert.equal(f.source.getSectorFromLocation(f.legacy.base.location).entities === currentSector, true)
    assert.equal(f.source.getTile(4, 5).Generic === currentBucket, true)
    assert.equal(f.manager.groups.get('owned-later-query') === currentGroup, true)
    assert.equal(f.manager.entities.get(f.seed.id) === f.seed, true)
    assert.equal(f.manager.entities.get(f.legacy.id) === f.legacy, true)
    assert.equal(currentSector.get(f.seed.id) === f.seed, true)
    assert.equal(currentBucket[f.legacy.id] === f.legacy, true)
    assert.equal(currentGroup.entities.length, 2)
    assert.equal(currentGroup.entities[0] === f.seed, true)
    assert.equal(currentGroup.entities[1] === f.legacy, true)
    assert.equal(detachedQuery.entities.length, 2)
    assert.equal(detachedQuery.entities[0] === f.seed, true)
    assert.equal(detachedQuery.entities[1] === f.legacy, true)
    assert.equal(f.manager.entities.has(nativeId), false)
    assert.equal(f.manager.entities.has(npcId), false)
    assert.equal(candidate.generated.entityRegistry.has(nativeId), false)
    assert.equal(candidate.generated.entityRegistry.has(npcId), false)
    assert.equal(currentSector.has(nativeId), false)
    assert.equal(currentSector.has(npcId), false)
    assert.equal(Object.hasOwn(currentBucket, nativeId), false)
    assert.equal(detachedSector.has(nativeId), false)
    assert.equal(detachedSector.has(npcId), false)
    assert.equal(Object.hasOwn(detachedBucket, nativeId), false)
    assert.equal(detachedSector.get(f.seed.id) === f.seed, true)
    assert.equal(detachedBucket[f.legacy.id] === f.legacy, true)
    assert.equal(nativeVisual.classes.current.sprite.iso.parent === null, true, 'retained allocation identity')
    assert.equal(npcVisual.classes.current.sprite.iso.parent === null, true, 'retained allocation identity')
    assert.equal(f.notices.length, 0, 'unpublished teardown emits no entity lifecycle notifications')
    f.assertUsed(pools)
    assert.throws(() => retirement.preflight(), /Only applied unpublished/)
    assert.throws(() => retirement.retire(), /Only applied unpublished/)
  } finally {
    nativeGate.resolve()
    npcGate.resolve()
    workerGate.resolve()
    f.client.prepareAuthorityNpcProjection = prepare
    if (!stopped) await f.stop()
  }
})

test('terminal capability never retires a successfully published mixed batch', async () => {
  const f = await fixture(),
    prepare = f.client.prepareAuthorityNpcProjection
  let candidate: any
  f.client.prepareAuthorityNpcProjection = function (...args: any[]) {
    candidate = prepare.apply(this, args)
    return candidate
  }
  try {
    await f.accept(f.snapshot(2, [f.native()], { npcRows: [f.npc()] }))
    const retirement = candidate.generated.retirement,
      native = f.client.nativeItemRoster.get(nativeId).entity,
      npc = f.client.generatedNpcRoster.get(npcId).entity
    assert.throws(() => retirement.preflight(), /Only applied unpublished/)
    assert.throws(() => retirement.retire(), /Only applied unpublished/)
    assert.equal(f.manager.entities.get(nativeId) === native, true)
    assert.equal(f.manager.entities.get(npcId) === npc, true)
    assert.equal(native.base.entity === native, true)
    assert.equal(npc.visual.entity === npc, true)
  } finally {
    f.client.prepareAuthorityNpcProjection = prepare
    await f.stop()
  }
})

test('late native ART obeys pickup and checkpoint rewind; normal replay reuses its exact entity and sprite', async () => {
  const f = await fixture(),
    gate = deferred(),
    started = deferred()
  let gated = false
  f.hooks.entity = async entity => {
    if (entity.sourcePath === nativeId && !gated) {
      gated = true
      started.resolve()
      await gate.promise
    }
  }
  try {
    f.client.applyAuthoritySnapshot(f.snapshot(2, [f.native()]))
    await started.promise
    const entity = f.manager.entities.get(nativeId)
    await f.accept(f.snapshot(3, [f.native('Food', nativeId, { state: 'hidden' })]))
    assert.equal(entity.ground, false)
    assert.equal(entity.base.flags.has('Off'), true)
    const pending = [...f.client.nativeItemLoads] as Promise<unknown>[]
    gate.resolve()
    await Promise.all(pending)
    const sprite = entity.visual.classes.current.sprite
    assert.equal(sprite.iso.visible, false)
    assert.equal(sprite.iso.renderable, false)
    assert.equal(sprite.iso.eventMode, 'none')
    assert.equal(sprite.iso.parent === null, true, 'retained allocation identity')
    await f.accept(f.snapshot(4, [f.native('Food', nativeId, { state: 'inactive' })], { scriptEpoch: 2 }))
    await f.accept(f.snapshot(5, [f.native()], { scriptEpoch: 2 }))
    assert.ok(f.manager.entities.get(nativeId) === entity, 'replay retains the exact native object')
    assert.ok(entity.visual.classes.current.sprite === sprite, 'replay retains the exact ART sprite')
    assert.equal(sprite.iso.visible, true)
    assert.equal(sprite.iso.eventMode, 'static')
    assert.ok(sprite.iso.parent === f.source.objectGroup, 'replayed ground ART is attached')
    assert.equal(f.registrations.length, 1)
    assert.equal(f.errors.length, 0)
  } finally {
    gate.resolve()
    await f.stop()
  }
})

test('obsolete hidden ART cannot block a new map or reattach after that map becomes active', async () => {
  const f = await fixture(),
    gate = deferred(),
    started = deferred()
  let gated = false
  f.hooks.entity = async entity => {
    if (entity.sourcePath === nativeId && !gated) {
      gated = true
      started.resolve()
      await gate.promise
    }
  }
  try {
    f.client.applyAuthoritySnapshot(f.snapshot(2, [f.native()]))
    await started.promise
    const entity = f.manager.entities.get(nativeId),
      hidden = f.native('Food', nativeId, { state: 'hidden' }),
      otherId = 'authority:gold:1'
    f.client.applyAuthoritySnapshot(
      f.snapshot(3, [hidden, f.native('Gold', otherId, { mapId: away, location: [64, 13] })], {
        mapId: away,
        mapEpoch: 2,
        scriptEpoch: 2,
      }),
    )
    let active = false
    f.client.mapVisualReady.then(() => {
      active = true
    })
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(active, true, 'irrelevant old ART does not hold map activation open')
    assert.ok(f.client.map === f.destination, 'destination is active')
    const gold = f.manager.entities.get(otherId)
    assert.equal(gold.visual.classes.current.sprite.iso.visible, true)
    const pending = [...f.client.nativeItemLoads] as Promise<unknown>[]
    gate.resolve()
    await Promise.all(pending)
    const sprite = entity.visual.classes.current.sprite
    assert.equal(sprite.iso.parent === null, true, 'retained allocation identity')
    assert.equal(sprite.iso.visible, false)
    assert.equal(sprite.iso.eventMode, 'none')
    assert.equal(f.errors.length, 0)
  } finally {
    gate.resolve()
    await f.stop()
    await f.client.mapVisualReady
  }
})

test('accepted join ground history may become hidden during async template verification before the first world projection', async () => {
  const f = await fixture({ bootstrap: false })
  f.client.applyAuthoritySnapshot(f.snapshot(1, [f.native()]))
  await f.client.initializeGeneratedNpcTemplates(f.client.authorityState)
  const capture = f.client.initializeNativeItemTemplates(f.client.authorityState)
  assert.ok(
    f.client.nativeItemTemplates === undefined,
    'template capture has not installed its result before awaiting the digest',
  )
  f.client.applyAuthoritySnapshot(f.snapshot(2, [f.native('Food', nativeId, { state: 'hidden' })]))
  await capture
  f.client.applyInitialManagedNpcs(f.client.authorityState)
  const entity = f.manager.entities.get(nativeId)
  assert.equal(entity.ground, false)
  assert.equal(entity.scriptOff, true)
  assert.equal(entity.base.flags.has('Off'), true)
  assert.ok(entity.visual.classes.current.sprite === undefined, 'cold hidden history starts without visible ART')
  assert.equal(f.source.getSectorFromLocation(entity.base.location).entities.has(entity.id), false)
  await f.client.scene.addMap(f.source)
  assert.ok(entity.visual.classes.current.sprite === undefined, 'map attachment cannot expose cold hidden history')
  await f.stop()
})

test('native screen-offset changes preserve ART hotspot correction without shifting the isometric ground position twice', async () => {
  const f = await fixture()
  await f.accept(f.snapshot(2, [f.native()]))
  const entity = f.manager.entities.get(nativeId),
    sprite = entity.visual.classes.current.sprite
  assert.deepEqual([sprite.iso.offset.x, sprite.iso.offset.y], [9, -4])
  assert.deepEqual([sprite.iso.position.x, sprite.iso.position.y], [480, 520])
  await f.accept(f.snapshot(3, [f.native('Food', nativeId, { offset: [0, 0], wading: false })]))
  assert.ok(entity.visual.classes.current.sprite === sprite, 'offset changes keep the exact original ART sprite')
  assert.deepEqual([sprite.iso.offset.x, sprite.iso.offset.y], [2, 0])
  assert.deepEqual([sprite.iso.position.x, sprite.iso.position.y], [480, 520])
  assert.equal(entity.base.flags.has('Wading'), false)
  assert.equal(f.registrations.length, 1)
  await f.stop()
})

test('owned teardown awaits both entity ART and scene worker tasks while preserving exact adopted source identities', async () => {
  const f = await fixture({ staticItem: true }),
    entityGate = deferred(),
    entityStarted = deferred(),
    workerGate = deferred(),
    workerStarted = deferred()
  let gated = false
  f.hooks.entity = async entity => {
    if (entity.sourcePath === nativeId && !gated) {
      gated = true
      entityStarted.resolve()
      await entityGate.promise
    }
  }
  f.hooks.map = async () => {
    workerStarted.resolve()
    await workerGate.promise
  }
  try {
    f.client.applyAuthoritySnapshot(f.snapshot(2, [f.native(), f.native('Food', staticId, { location: [14, 13] })]))
    await entityStarted.promise
    const owned = f.manager.entities.get(nativeId),
      originalBase = f.fixed.base,
      originalVisual = f.fixed.visual,
      privateItem = f.fixed.item
    assert.equal(f.client.nativeItemRoster.get(staticId).owned, false)
    assert.equal(f.client.nativeItemRoster.get(nativeId).owned, true)
    f.client.trackGeneratedWorldLoad(f.client.scene.addMap(f.source))
    await workerStarted.promise
    let retired = false
    f.client.stop()
    f.client.nativeItemTeardown.then(() => {
      retired = true
    })
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(retired, false)
    assert.ok(f.manager.entities.get(nativeId) === owned, 'pending ART retains its exact pooled entity')
    entityGate.resolve()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(retired, false, 'scene worker still owns presentation references')
    assert.ok(f.manager.entities.get(nativeId) === owned, 'pool release also waits for the scene worker')
    const ownedIso = owned.visual.classes.current.sprite.iso,
      adoptedIso = originalVisual.classes.current.sprite.iso
    const sharedSource = new api.PIXI.TextureSource({ width: 2, height: 2 }),
      sharedTexture = new api.PIXI.Texture({ source: sharedSource })
    ownedIso.texture = sharedTexture
    adoptedIso.texture = sharedTexture
    assert.equal(ownedIso.destroyed, false)
    assert.equal(adoptedIso.destroyed, false)
    workerGate.resolve()
    await f.client.nativeItemTeardown
    await f.client.generatedNpcTeardown
    assert.equal(f.manager.entities.has(nativeId), false)
    assert.equal(ownedIso.destroyed, true, 'owned display objects are destroyed after all workers settle')
    assert.equal(adoptedIso.destroyed, false, 'static source display objects remain owned by their original world')
    assert.equal(sharedTexture.destroyed, false)
    assert.equal(sharedSource.destroyed, false)
    assert.ok(f.manager.entities.get('static-runtime') === f.fixed, 'adopted static object remains registered')
    assert.ok(
      f.fixed.base === originalBase && f.fixed.visual === originalVisual && f.fixed.item === privateItem,
      'source components are never released',
    )
    assert.equal(privateItem.parent, 'private-stock-holder')
    assert.equal(privateItem.invLocation, 77)
    assert.equal(originalBase.health.points, 987654321)
    assert.equal(originalVisual.classes.current.sprite.iso.parent === null, true, 'retained allocation identity')
    assert.equal(originalVisual.classes.current.sprite.iso.visible, false)
    assert.equal(f.errors.length, 0)
  } finally {
    entityGate.resolve()
    workerGate.resolve()
    await f.stop()
  }
})

test('native template verification finishing after stop cannot install into a retired session', async () => {
  const f = await fixture({ bootstrap: false })
  f.client.applyAuthoritySnapshot(f.snapshot())
  const capture = f.client.initializeNativeItemTemplates(f.client.authorityState)
  f.client.stop()
  await assert.rejects(capture, /stopped during startup/)
  assert.ok(f.client.nativeItemTemplates === undefined, 'retired session receives no template catalog')
  await f.client.generatedNpcTeardown
  await f.client.nativeItemTeardown
})
