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
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] },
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
    export {default as Render} from './shared/entity/systems/Render'; export {nativeBloodTemplateDeclaration} from './server/authority/AuthorityNativeBloodPublication'; export * from './client/ClientNativeBlood'; export * from './shared/entity/NativeBloodProjection'; export {nativeItemTemplateDeclaration} from './server/authority/AuthorityNativeItemPublication'; export {nativeContainerTemplateDeclaration} from './server/authority/AuthorityNativeContainerPublication';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-native-blood-engine.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, name: string): void
  }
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
function bloodRaw(): any {
  return {
    Base: {
      type: 'Scenery',
      prototype: 4048,
      flags: ['Flat', 'NoBlock', 'ClickThrough', 'SeeThrough', 'ShootThrough', 'Invulnerable'],
      location: [0, 0],
      offset: [0, 0],
    },
    Scenery: { flags: ['NoAutoAnimate', 'UnderAll'] },
    Visual: {
      classes: {
        current: {
          type: 'Scenery',
          artIdentityVersion: 1,
          resourcePath: 'Original/scenery/blood',
          rawId: 0x400003c0,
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
const bloodId = 'authority:blood:1'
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
  const containerTemplate = api.nativeContainerTemplateDeclaration(containerRaw()),
    bloodTemplate = api.nativeBloodTemplateDeclaration(bloodRaw(), 4)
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
  const blood = (change: any = {}) => ({
    currentAid: 0x400003c0,
    id: bloodId,
    prototypeId: 4048,
    templateHash: bloodTemplate.templateHash,
    mapId: home,
    location: [4, 5],
    offset: [3, -4],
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
        nativeBlood: { version: 2, templates: [bloodTemplate], objects: change.bloodRows ?? [] },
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
    Reflect.deleteProperty(result, 'bloodRows')
    return result
  }
  const boot = async () => {
    client.applyAuthoritySnapshot(snapshot())
    await client.initializeGeneratedNpcTemplates(client.authorityState)
    await client.initializeNativeItemTemplates(client.authorityState)
    await client.initializeNativeContainerTemplates(client.authorityState)
    await client.initializeNativeBloodTemplates(client.authorityState)
    client.ready = true
  }
  if (options.bootstrap !== false) await boot()
  const accept = async (value: any) => {
    client.applyAuthoritySnapshot(value)
    await client.mapVisualReady
    await Promise.all([
      client.nativeItemVisualReady,
      client.nativeContainerVisualReady,
      client.nativeBloodVisualReady,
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
    await client.nativeBloodTeardown
  }
  return {
    documents,
    blood,
    bloodTemplate,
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

test('blood shares one ClientEngine registration with genuine Scenery flags and no gameplay components', async () => {
  const f = await fixture({ legacy: true }),
    before = f.used()
  await f.accept(
    f.snapshot(2, [f.native('Food', nativeId, { location: [4, 5] })], {
      npcRows: [f.npc()],
      containerRows: [f.container()],
      bloodRows: [f.blood()],
    }),
  )
  const e = f.manager.entities.get(bloodId),
    sprite = e.visual.classes.current.sprite
  assert.equal(f.registrations.length, 1)
  assert.equal(f.registrations[0].length, 4)
  assert.equal(f.notices.length, 13)
  assert.equal(e.authoritativeBlood, true)
  assert.equal(e.authoritativeContainer, undefined)
  assert.equal(e.components.map(api.Entity.componentToName).join(','), 'base,visual,scenery')
  for (const key of ['spell', 'container', 'item', 'npc', 'critter', 'projectile', 'prototype'])
    assert.equal(Reflect.get(e, key) === undefined, true, key)
  assert.equal(e.base.health, undefined)
  assert.equal(e.scenery.flags.has('UnderAll'), true)
  assert.equal(e.scenery.flags.has('NoAutoAnimate'), true)
  assert.equal(f.source.getTile(4, 5).Scenery[bloodId] === e, true)
  assert.equal(f.source.getTile(4, 5).Container[containerId] === f.manager.entities.get(containerId), true)
  assert.equal(f.source.getTile(4, 5).Generic['legacy-runtime'] === f.legacy, true)
  assert.equal(sprite.iso.parent === f.source.objectGroup, true)
  assert.deepEqual([sprite.iso.offset.x, sprite.iso.offset.y], [5, -4])
  assert.equal(sprite.iso.visible, true)
  assert.equal(sprite.iso.eventMode, 'none')
  assert.equal(f.client.getInteractionTarget(bloodId), undefined)
  assert.equal(f.manager.dynamicEntities.has(bloodId), false)
  let advances = 0
  sprite.update = () => advances++
  api.Render.prototype.processVisual.call(Object.create(api.Render.prototype), e, 10000)
  assert.equal(advances, 0)
  assert.equal(e.visual.classes.current.frame, 0)
  await f.stop()
  assert.equal(f.manager.entities.has(bloodId), false)
  assert.equal(f.manager.entities.get(f.legacy.id) === f.legacy, true)
  f.assertUsed(before)
})
test('late shared participant failure restores blood registration, exact spatial collections and pools', async () => {
  const f = await fixture({ legacy: true }),
    before = f.used(),
    registry = f.manager.entities,
    tile = f.source.getTile(4, 5),
    sector = f.source.getSectorFromLocation(f.legacy.base.location),
    members = sector.entities,
    previous = f.client.authorityState,
    prepare = f.client.prepareNpcWorld
  f.client.prepareNpcWorld = function (...args: any[]) {
    const c = prepare.apply(this, args)
    c.lifecycle = {
      ...c.lifecycle,
      apply() {
        throw Error('owned late blood participant')
      },
    }
    return c
  }
  assert.throws(
    () =>
      f.client.applyAuthoritySnapshot(
        f.snapshot(2, [f.native()], { containerRows: [f.container()], bloodRows: [f.blood()] }),
      ),
    /late blood participant/,
  )
  assert.equal(f.manager.entities === registry && sector.entities === members, true)
  assert.equal(Object.hasOwn(tile, 'Scenery'), false)
  assert.equal(f.client.authorityState === previous, true)
  assert.equal(f.notices.length, 0)
  f.assertUsed(before)
  f.client.prepareNpcWorld = prepare
  await f.accept(f.snapshot(2, [], { bloodRows: [f.blood()] }))
  assert.equal(f.manager.entities.has(bloodId), true)
  await f.stop()
})
test('blood visibility follows maps and epoch changes while preserving the exact presentation allocation', async () => {
  const f = await fixture()
  await f.accept(f.snapshot(2, [], { bloodRows: [f.blood()] }))
  const e = f.manager.entities.get(bloodId),
    sprite = e.visual.classes.current.sprite
  await f.accept(f.snapshot(3, [], { mapId: away, mapEpoch: 2, bloodRows: [f.blood({ state: 'hidden' })] }))
  assert.equal(sprite.iso.visible, false)
  assert.equal(sprite.iso.parent === null, true)
  assert.equal(f.source.getTile(4, 5).Scenery[bloodId], undefined)
  await f.accept(f.snapshot(4, [], { mapEpoch: 3, bloodRows: [f.blood()] }))
  assert.equal(f.manager.entities.get(bloodId) === e, true)
  assert.equal(sprite.iso.visible, true)
  await f.accept(f.snapshot(5, [], { mapEpoch: 3, bloodRows: [f.blood({ state: 'destroyed' })] }))
  assert.equal(e.base.flags.has('Destroyed'), true)
  assert.equal(sprite.iso.visible, false)
  assert.throws(
    () => f.client.applyAuthoritySnapshot(f.snapshot(6, [], { mapEpoch: 3, bloodRows: [f.blood()] })),
    /resurrection outside checkpoint epoch/,
  )
  await f.accept(f.snapshot(6, [], { mapEpoch: 3, scriptEpoch: 2, bloodRows: [f.blood()] }))
  assert.equal(f.manager.entities.get(bloodId) === e, true)
  assert.equal(sprite.iso.visible, true)
  assert.equal(f.registrations.length, 1)
  assert.equal(f.errors.length, 0)
  await f.stop()
})
test('late blood atlas completion cannot reattach a hidden revision or escape owned teardown', async () => {
  const f = await fixture({ legacy: true }),
    before = f.used(),
    gate = deferred()
  f.hooks.entity = async e => {
    if (e.sourcePath === bloodId) await gate.promise
  }
  f.client.applyAuthoritySnapshot(f.snapshot(2, [], { bloodRows: [f.blood()] }))
  const e = f.manager.entities.get(bloodId),
    visual = e.visual,
    location = e.base.location,
    loading = f.client.nativeBloodVisualReady
  f.client.applyAuthoritySnapshot(f.snapshot(3, [], { bloodRows: [f.blood({ state: 'hidden' })] }))
  gate.resolve()
  await loading
  assert.equal(visual.classes.current.sprite.iso.visible, false)
  assert.equal(visual.classes.current.sprite.iso.parent === null, true)
  assert.equal(f.source.getTile(4, 5).Scenery[bloodId], undefined)
  await f.stop()
  assert.equal(f.manager.entities.has(bloodId), false)
  assert.equal(f.source.getSectorFromLocation(location).entities.has(bloodId), false)
  assert.equal(visual.classes.current.sprite.iso.destroyed, true)
  assert.equal(f.errors.length, 0)
  f.assertUsed(before)
})
test('failed blood rollback retires exact unpublished allocations without overwriting newer collections', async () => {
  const f = await fixture({ legacy: true }),
    before = f.used(),
    gate = deferred(),
    prepare = f.client.prepareNpcWorld
  let e: any, registry: any, members: any, bucket: any, load: Promise<unknown> | undefined
  f.hooks.entity = async candidate => {
    if (candidate.sourcePath === bloodId) await gate.promise
  }
  f.client.prepareNpcWorld = function (...args: any[]) {
    const c = prepare.apply(this, args)
    c.lifecycle = {
      ...c.lifecycle,
      apply() {
        e = c.blood.roster.get(bloodId).entity
        registry = new Map(f.manager.entities)
        f.manager.entities = registry
        const sector = f.source.getSectorFromLocation(e.base.location)
        members = new Map(sector.entities)
        sector.entities = members
        bucket = { ...f.source.getTile(4, 5).Scenery }
        f.source.getTile(4, 5).Scenery = bucket
        load = f.client.trackNativeBloodLoad(f.client.scene.addEntity(e, f.source.objectGroup))
        throw Error('owned late blood fault')
      },
    }
    return c
  }
  assert.throws(
    () => f.client.applyAuthoritySnapshot(f.snapshot(2, [], { bloodRows: [f.blood()] })),
    (e: any) => e instanceof AggregateError,
  )
  assert.equal(f.client.failedWorldProjections.size, 1)
  const stopping = f.stop()
  gate.resolve()
  await load
  await stopping
  assert.equal(f.manager.entities === registry, true)
  assert.equal(registry.has(bloodId), false)
  assert.equal(members.has(bloodId), false)
  assert.equal(Object.hasOwn(bucket, bloodId), false)
  assert.equal(registry.get(f.legacy.id) === f.legacy, true)
  f.assertUsed(before)
})
test('blood hashes, immutable rendering flags, namespace presence and collisions reject before client mutation', async () => {
  const f = await fixture(),
    before = f.used(),
    previous = f.client.authorityState,
    missing = f.snapshot(2)
  Reflect.deleteProperty(missing, 'nativeBlood')
  assert.throws(() => f.client.applyAuthoritySnapshot(missing), /template catalog changed/)
  assert.throws(
    () => f.client.applyAuthoritySnapshot(f.snapshot(2, [f.native('Food', bloodId)], { bloodRows: [f.blood()] })),
    /Blood also appeared/,
  )
  const bad = f.snapshot(2, [], { bloodRows: [f.blood()] })
  bad.nativeBlood.templates[0].document.Scenery.flags = []
  assert.throws(() => f.client.applyAuthoritySnapshot(bad), /Scenery rendering flags/)
  assert.equal(f.client.authorityState === previous, true)
  f.assertUsed(before)
  await f.stop()
})
test('AuthorityClient validates blood timeline and hidden pose before accepting a packet', async () => {
  const f = await fixture(),
    packets: any[] = [],
    errors: unknown[] = [],
    make = () =>
      new api.AuthorityClient(
        { protocolVersion: AUTHORITY_PROTOCOL_VERSION },
        { onSnapshot: (v: any) => packets.push(v), onError: (e: unknown) => errors.push(e) },
      )
  const client = make()
  client.receiveSnapshot(f.snapshot(2, [], { bloodRows: [f.blood()] }))
  assert.equal(packets.length, 1)
  assert.equal(client.snapshot.nativeBlood.objects[0].state, 'visible')
  client.receiveSnapshot(f.snapshot(3, [], { bloodRows: [f.blood({ state: 'hidden', location: [99, 99] })] }))
  assert.equal(packets.length, 1)
  assert.equal(errors.length, 1)
  assert.equal(client.snapshot.revision, 2)
  const omitted = make()
  omitted.receiveSnapshot(f.snapshot(2))
  const missing = f.snapshot(3)
  Reflect.deleteProperty(missing, 'nativeBlood')
  omitted.receiveSnapshot(missing)
  assert.equal(errors.length, 2)
  assert.equal(omitted.snapshot.revision, 2)
  const collision = make()
  collision.receiveSnapshot(f.snapshot(2, [f.native('Food', bloodId)], { bloodRows: [f.blood()] }))
  assert.equal(errors.length, 3)
  assert.equal(collision.snapshot === null, true)
  await f.stop()
})
test('blood replica capability rejects private documents and never inherits a loaded gameplay prototype', async () => {
  const f = await fixture(),
    before = f.used(),
    input = f.snapshot(2, [], { bloodRows: [f.blood()] }).nativeBlood
  const bad = structuredClone(input)
  bad.templates[0].templateHash = '0'.repeat(64)
  bad.objects[0].templateHash = '0'.repeat(64)
  await assert.rejects(api.captureNativeBloodTemplates(bad), /hash differs/)
  const privateDoc = structuredClone(input)
  privateDoc.templates[0].document.Spell = { flags: ['private'] }
  await assert.rejects(api.captureNativeBloodTemplates(privateDoc), /document fields/)
  const privateScenery = structuredClone(input)
  privateScenery.templates[0].document.Scenery.respawnDelay = 123
  await assert.rejects(api.captureNativeBloodTemplates(privateScenery), /Scenery rendering flags/)
  const templates = await api.captureNativeBloodTemplates(input)
  assert.throws(() => api.stageNativeBlood(input, f.manager, f.maps, new Map(templates)), /unverified template/)
  f.assertUsed(before)
  const loaded = bloodRaw()
  loaded.Base.health = { points: 987654321 }
  loaded.Scenery.respawnDelay = 987654321
  loaded.Spell = { flags: [] }
  f.documents.set('privateBlood', loaded)
  await f.manager.loadPrototype('4048', 'privateBlood')
  const afterPrototype = f.used()
  await f.accept(f.snapshot(2, [], { bloodRows: [f.blood()] }))
  const e = f.manager.entities.get(bloodId)
  assert.equal(e.prototype, undefined)
  assert.equal(e.base.health, undefined)
  assert.equal(e.spell, undefined)
  assert.equal(e.scenery.respawnDelay, undefined)
  assert.equal(f.manager.prototypes.get('4048').base.health.points, 987654321)
  await f.stop()
  f.assertUsed(afterPrototype)
})
test('blood component corruption and namespace accessors fail before registration or state changes', async () => {
  const f = await fixture(),
    before = f.used(),
    input = f.snapshot(2, [], { bloodRows: [f.blood()] }).nativeBlood,
    templates = await api.captureNativeBloodTemplates(input)
  const resources = api.stageNativeBlood(input, f.manager, f.maps, templates),
    e = resources.allocations[0].entity
  e.scenery.flags.add('Respawnable')
  const registration = f.manager.prepareStagedEntities(resources.allocations)
  assert.throws(() => registration.preflight(), /Scenery rendering flags/)
  resources.discard()
  f.assertUsed(before)
  const snapshot = f.snapshot(2),
    previous = f.client.authorityState
  let reads = 0
  Object.defineProperty(snapshot, 'nativeBlood', {
    get() {
      reads++
      throw Error('must not enter namespace getter')
    },
    enumerable: true,
  })
  assert.throws(() => f.client.applyAuthoritySnapshot(snapshot), /Blood snapshot must be own data/)
  assert.equal(reads, 0)
  assert.equal(f.client.authorityState === previous, true)
  await f.stop()
})
export type {}

test('blood frames update the same pooled replica and Sprite, with transactional rollback and no local advance', async () => {
  const f = await fixture()
  await f.accept(f.snapshot(2, [], { bloodRows: [f.blood()] }))
  const e = f.manager.entities.get(bloodId),
    sprite = e.visual.classes.current.sprite,
    frames: number[] = []
  sprite.artworkReady = true
  sprite.setFrame = (n: number) => {
    frames.push(n)
    sprite.frame = n
  }
  const original = e.visual.classes.current,
    prepare = f.client.prepareNpcWorld
  f.client.prepareNpcWorld = function (...args: any[]) {
    const c = prepare.apply(this, args)
    c.lifecycle = {
      ...c.lifecycle,
      apply() {
        throw Error('owned frame undo')
      },
    }
    return c
  }
  assert.throws(
    () => f.client.applyAuthoritySnapshot(f.snapshot(3, [], { bloodRows: [f.blood({ currentAid: 0x400083c0 })] })),
    /owned frame undo/,
  )
  assert.equal(e.visual.classes.current === original, true)
  assert.equal(e.visual.classes.current.rawId, 0x400003c0)
  f.client.prepareNpcWorld = prepare
  await f.accept(f.snapshot(3, [], { bloodRows: [f.blood({ currentAid: 0x400083c0 })] }))
  assert.equal(f.manager.entities.get(bloodId) === e, true)
  assert.equal(e.visual.classes.current.sprite === sprite, true)
  assert.equal(e.visual.classes.current.frame, 2)
  assert.equal(sprite.frame, 2)
  assert.equal(frames.at(-1), 2)
  assert.equal(f.registrations.length, 1)
  assert.throws(
    () => f.client.applyAuthoritySnapshot(f.snapshot(4, [], { bloodRows: [f.blood({ currentAid: 0x400103c0 })] })),
    /ART frame/,
  )
  await f.accept(f.snapshot(4, [], { bloodRows: [f.blood({ currentAid: 0x400083c0, state: 'hidden' })] }))
  assert.equal(sprite.iso.parent === null, true)
  await f.stop()
  assert.equal(f.errors.length, 0)
})
