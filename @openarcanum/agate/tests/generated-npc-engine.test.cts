const { critterTerrain, bindClientCritterWorld, allocateClientCritter } =
  require('./fixtures/client-critter-frame.cts') as import('./fixtures/client-critter-frame.cjs').ClientCritterFrameFixtures
// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] },
  path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: `export * from './client/ClientGeneratedNpcs';
    export {default as ClientEngine} from './client/ClientEngine';export {default as PIXI} from './client/libs/PIXI';
    export {default as Prototype} from './shared/entity/Prototype';export {default as Manager} from './shared/entity/Manager';export {default as Flags} from './shared/Flags';
    export {default as GameMap} from './shared/map/GameMap';export {default as GameWorld} from './shared/GameWorld';
    export {default as Sector} from './shared/map/Sector';export {default as Location} from './shared/Location';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-generated-npc-engine.ts',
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
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const sourceId = 'Birth home/Sector/0/0/Npc/owned-generator.json',
  bornId = 'runtime/Npc/owned-generator/1',
  away = 'Birth away',
  home = 'Birth home'
const digest = (text: string) => createHash('sha256').update(text).digest('hex')
const totalUsed = (manager: any) =>
  (Object.values(manager.poolStats()) as { used: number }[]).reduce((sum, row) => sum + row.used, 0)
const deferred = () => {
  let resolve!: () => void
  const promise = new Promise<void>(yes => {
    resolve = yes
  })
  return { promise, resolve }
}
async function fixture() {
  const events = new EventEmitter(),
    notices: any[] = [],
    updates: any[] = [],
    raw = {
      Base: {
        type: 'Npc',
        prototype: 17001,
        location: [3, 5],
        offset: [0, 0],
        flags: ['Off', 'Invulnerable', 'SeeThrough'],
        nameIndex: 123,
        descIndex: 456,
        privateScriptBindings: { heartbeat: 'private-script' },
        health: { points: 999 },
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
            resourcePath: 'Original/critter/owned-generator',
            palette: 2,
            privatePresentationExtension: { secret: 'private-art-extension' },
          },
        },
        render: { flags: [], alpha: 255, scale: 100 },
      },
      Critter: { inventory: [{ id: 'private-item', slot: 0 }], inventoryIndex: 1, goldId: 'private-gold', flags: [] },
      Npc: { flags: [], substituteInventory: 'private-stock', reaction: [999], waypoints: [] },
      Spell: { flags: [] },
    }
  const logger = Object.getOwnPropertyDescriptor(globalThis, 'lll')
  Object.defineProperty(globalThis, 'lll', { value: () => {}, configurable: true, writable: true })
  let manager: any
  try {
    manager = new api.Manager({
      options: { standaloneMode: true },
      events,
      assetLoader: {
        async loadJsonFile() {
          return structuredClone(raw)
        },
      },
    })
  } finally {
    if (logger) Object.defineProperty(globalThis, 'lll', logger)
    else Reflect.deleteProperty(globalThis, 'lll')
  }
  await manager.loadPrototype('17001', 'owned-template')
  const seed = await manager.newEntity('owned-generator', structuredClone(raw))
  seed.sourcePath = sourceId
  function makeMap(mapId: string) {
    const tiles = new Map<string, any>(),
      sectors = new Map<string, any>()
    const map: any = {
      id: mapId,
      width: 2,
      height: 1,
      tiles,
      sectors,
      world: { events },
      entityManager: manager,
      gameEngine: { events },
      getTile(x: number, y: number) {
        return tiles.get(`${x},${y}`)
      },
      getSectorFromLocation(location: any) {
        return sectors.get(`${location.sectorX},${location.sectorY}`)
      },
    }
    for (let x = 0; x < 128; x++) for (let y = 0; y < 64; y++) tiles.set(`${x},${y}`, { outdoor: true })
    // Sector owns private acquisition state even outside an initial load.
    // Exercise its real constructor when testing production map placement.
    for (const x of [0, 1]) {
      const sector = new api.Sector(map)
      sector.entities = new Map()
      sector.x = x
      sector.y = 0
      sector.id = api.Sector.makeId(x, 0)
      sectors.set(`${x},0`, sector)
    }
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
  manager.cleanDirtyEntities()
  for (const kind of [api.Manager.COMPONENT_ADDED, api.Manager.ENTITY_CREATED])
    manager.messenger.listenTo(kind, (entity: any) => notices.push([kind, entity]))
  events.on('Object:Update', entity => updates.push(entity))
  const text = api.generatedNpcTemplateText(seed),
    templateHash = digest(text)
  const templates = await api.captureGeneratedNpcTemplates([{ sourceId, templateHash, entity: seed }])
  const row = (overrides: any = {}) => ({
    id: bornId,
    sourceId,
    templateHash,
    mapId: home,
    location: [4, 5],
    off: false,
    ...overrides,
  })
  const snapshot = (overrides: any = {}) => ({
    version: 1,
    templates: [{ sourceId, templateHash }],
    objects: [row(overrides)],
  })
  const prepare = (overrides: any = {}, options: any = {}) =>
    api.prepareGeneratedNpcs(snapshot(overrides), manager, maps, templates, options)
  return {
    manager,
    seed,
    raw,
    source,
    destination,
    maps,
    templates,
    text,
    templateHash,
    row,
    snapshot,
    prepare,
    notices,
    updates,
  }
}

async function replica() {
  const f = await fixture(),
    client = Object.create(api.ClientEngine.prototype),
    stage = new api.PIXI.Container(),
    errors: unknown[] = [],
    events: any[] = []
  for (const map of f.maps.values()) {
    map.objectGroup = new api.PIXI.Container()
    map.rootGroup = new api.PIXI.Container()
    map.rootGroup.addChild(map.objectGroup)
    map.moveEntity = api.GameMap.prototype.moveEntity
    for (const sector of map.sectors.values()) {
      sector.getTileFromLocation = (point: any) => map.getTile(point.x, point.y)
    }
  }
  stage.addChild(f.source.rootGroup)
  const makeSprite = () => ({
    iso: Object.assign(new api.PIXI.Sprite(), { eventMode: 'static' }),
    loading: false,
    frame: 0,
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
  const player = await allocateClientCritter(api, f.manager, {
    id: '0',
    sourcePath: 'owned-player',
    map: f.source,
    base: { type: 'Pc', location: new api.Location([2, 5]), offset: { x: 0, y: 0 }, flags: new api.Flags() },
    visual: { classes: { current: { animation: 'Stand', stage: 'SouthEast', sprite: makeSprite() } } },
  })
  f.source.getTile(2, 5).Pc = { '0': player }
  f.source.getSectorFromLocation(player.base.location).entities.set('0', player)
  // Only later public replica births belong to the lifecycle assertions.
  f.notices.length = 0
  f.updates.length = 0
  client.gameEngine = { events: f.manager.events }
  client.options = { standaloneMode: true }
  client.ready = false
  client.stopped = false
  client.player = player
  client.map = f.source
  client.activeMapEpoch = 1
  client.mapGeneration = 0
  client.npcVisualEpoch = 0
  client.scriptEpoch = 1
  client.mapLoading = false
  client.mapActivationPending = false
  client.mapVisualReady = Promise.resolve()
  client.mapPresentationQueue = []
  client.generatedNpcTeardown = Promise.resolve()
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
    maps: f.maps,
    entityManager: f.manager,
    async loadMap(id: string) {
      return f.maps.get(id)
    },
    placeEntity: api.GameWorld.prototype.placeEntity,
  }
  bindClientCritterWorld(f.manager, client.world, f.maps.values())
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
      stage.addChild(map.rootGroup)
      for (const sector of map.sectors.values())
        for (const entity of sector.entities.values())
          if (entity.visual && !(entity.scriptOff ?? entity.base.flags.has('Off')))
            await this.addEntity(entity, map.objectGroup)
    },
    async addEntity(entity: any, target: any) {
      const sprite = (entity.visual.classes.current.sprite ||= makeSprite())
      target.addChild(sprite.iso)
    },
  }
  f.manager.events.on('Player:ScriptMessage', (value: unknown) => events.push(value))
  const snapshot = (revision = 1, rows: any[] = [], mapId = home, mapEpoch = 1, scriptEpoch = 1): any => ({
    version: 27,
    critterTerrain: critterTerrain('0', sourceId, ...rows.map(row => row.id)),
    revision,
    mutationRevision: revision,
    mapId,
    mapEpoch,
    scriptEpoch,
    generatedNpcs: { version: 1, templates: [{ sourceId, templateHash: f.templateHash }], objects: rows },
    nativeContainers: { version: 1, templates: [], objects: [] },
    nativeItems: { version: 1, templates: [], objects: [] },
    managedNpcs: { version: 1, objects: [{ id: sourceId, mapId: home, location: [3, 5] }] },
    itemLifecycle: { version: 1, objects: [] },
    actors: [{ id: '0', location: [2, 5], movement: null, lastCommand: null }],
    pause: { supported: true, paused: false },
    scriptObjects: [],
    scriptTargets: [],
    travel: { mapIds: [home, away], targets: [] },
    npcs: rows
      .filter(row => row.mapId === mapId && !row.off)
      .map(row => ({ id: row.id, location: [...row.location], movement: null, sourcePose: null })),
    conversationTargets: rows
      .filter(row => row.mapId === mapId && !row.off)
      .map(row => ({ id: row.id, kind: 'conversation', label: 'Owned generated guide', location: [...row.location] })),
  })
  client.applyAuthoritySnapshot(snapshot())
  await client.initializeGeneratedNpcTemplates(client.authorityState)
  client.ready = true
  const accept = async (value: any) => {
    client.applyAuthoritySnapshot(value)
    await client.mapVisualReady
    await client.scriptVisualReady
    await client.npcVisualReady
  }
  return { ...f, client, player, stage, makeSprite, snapshot, accept, errors, events }
}

test('verified declarations exist before a live birth; the visible replica keeps source identity/art and gains no private source components', async () => {
  const f = await replica(),
    initial = f.client.authorityState,
    count = f.notices.length
  assert.equal(f.client.generatedNpcTemplates.size, 1)
  assert.equal(f.manager.entities.has(bornId), false)
  await f.accept(f.snapshot(2, [f.row()]))
  const entity = f.manager.entities.get(bornId),
    sprite = entity.visual.classes.current.sprite
  assert.equal(entity.sourcePath, bornId)
  assert.equal(entity.authoritativeNpc, true)
  assert.equal(entity.critter === undefined, true, 'retained allocation identity')
  assert.equal(entity.npc === undefined, true, 'retained allocation identity')
  assert.equal(entity.visual.classes.current.resourcePath, 'Original/critter/owned-generator')
  assert.equal(entity.visual.classes.current.palette, 2)
  assert.equal(sprite.iso.visible, true)
  assert.equal(sprite.iso.parent === f.source.objectGroup, true, 'retained allocation identity')
  assert.equal(f.client.npcEntities.get(bornId) === entity, true, 'retained allocation identity')
  assert.equal(f.client.getInteractionTarget(bornId).kind, 'conversation')
  assert.equal(f.seed.base.flags.has('Off'), true)
  assert.equal(f.seed.visual.classes.current.sprite === undefined, true, 'retained allocation identity')
  assert.equal(f.notices.length, count + 3)
  assert.notEqual(f.client.authorityState, initial)
  assert.deepEqual(f.errors, [])
  f.client.stop()
  await f.client.generatedNpcTeardown
})
test('new birth identities preflight NPC, combat, script, conversation and lifecycle data before any registry/epoch/render publication', async () => {
  for (const mode of [
    'npc',
    'combat',
    'script-object',
    'script-target',
    'conversation',
    'lifecycle',
    'duplicate-static',
    'template',
  ]) {
    const f = await replica(),
      used = totalUsed(f.manager),
      registry = f.manager.entities,
      previous = f.client.authorityState,
      epoch = f.client.npcVisualEpoch,
      eventCount = f.events.length
    const packet = f.snapshot(2, [f.row()])
    if (mode === 'npc') packet.npcs[0].location = [8, 5]
    if (mode === 'combat')
      packet.combat = {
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
    if (mode === 'script-object') packet.scriptObjects = [{ id: bornId, off: true }]
    if (mode === 'script-target')
      packet.scriptTargets = [{ id: 'unknown', kind: 'script', label: 'Unknown', location: [4, 5], usable: true }]
    if (mode === 'conversation') packet.conversationTargets[0].location = [8, 5]
    if (mode === 'lifecycle')
      packet.itemLifecycle.objects = [{ id: 'unknown', mapId: home, location: [4, 5], destroyed: false }]
    if (mode === 'duplicate-static') packet.managedNpcs.objects.push({ id: bornId, mapId: home, location: [4, 5] })
    if (mode === 'template') packet.generatedNpcs.templates[0].templateHash = 'e'.repeat(64)
    assert.throws(() => f.client.applyAuthoritySnapshot(packet))
    assert.equal(f.manager.entities === registry, true, 'retained allocation identity')
    assert.equal(totalUsed(f.manager), used)
    assert.equal(f.client.authorityState, previous)
    assert.equal(f.client.npcVisualEpoch, epoch)
    assert.equal(f.events.length, eventCount)
    assert.equal(f.source.getTile(4, 5).Npc === undefined, true, 'retained allocation identity')
    assert.deepEqual(f.notices, [])
    f.client.stop()
    await f.client.generatedNpcTeardown
  }
})
test('checkpoint rewind hides retained artwork and capabilities without erasing its off state; replay reuses the exact sprite', async () => {
  const f = await replica()
  await f.accept(f.snapshot(2, [f.row()]))
  const entity = f.manager.entities.get(bornId),
    sprite = entity.visual.classes.current.sprite
  f.client.interactionState = { targetId: bornId, kind: 'conversation' }
  await f.accept(f.snapshot(3, [f.row({ off: true })], home, 1, 2))
  assert.equal(entity.scriptOff, true)
  assert.equal(sprite.iso.visible, false)
  assert.equal(sprite.iso.renderable, false)
  assert.equal(sprite.iso.eventMode, 'none')
  assert.equal(sprite.iso.parent === null, true, 'retained allocation identity')
  assert.equal(f.client.getInteractionTarget(bornId), undefined)
  assert.equal(f.client.interactionState, null)
  assert.equal(f.manager.entities.get(bornId) === entity, true, 'retained allocation identity')
  await f.accept(f.snapshot(4, [f.row()], home, 1, 3))
  assert.equal(entity.scriptOff, false)
  assert.equal(entity.visual.classes.current.sprite === sprite, true, 'retained allocation identity')
  assert.equal(sprite.iso.visible, true)
  assert.equal(sprite.iso.eventMode, 'static')
  assert.equal(sprite.iso.parent === f.source.objectGroup, true, 'retained allocation identity')
  assert.equal(f.notices.length, 3)
  assert.equal(f.seed.base.flags.has('Off'), true)
  assert.throws(() => f.client.applyAuthoritySnapshot(f.snapshot(5)), /retained birth/)
  f.client.stop()
  await f.client.generatedNpcTeardown
})
test('generated NPCs relocate to inactive maps and reuse the retained instance and artwork when that map is activated', async () => {
  const f = await replica()
  await f.accept(f.snapshot(2, [f.row()]))
  const entity = f.manager.entities.get(bornId),
    sprite = entity.visual.classes.current.sprite,
    location = entity.base.location
  await f.accept(f.snapshot(3, [f.row({ mapId: away, location: [64, 5] })]))
  assert.equal(entity.map === f.destination, true, 'retained allocation identity')
  assert.equal(sprite.iso.visible, false)
  assert.equal(f.client.npcEntities.has(bornId), false)
  assert.equal(f.source.getTile(4, 5).Npc[bornId] === undefined, true, 'retained allocation identity')
  assert.equal(f.destination.getTile(64, 5).Npc[bornId] === entity, true, 'retained allocation identity')
  await f.accept(f.snapshot(4, [f.row({ mapId: away, location: [64, 5] })], away, 2, 2))
  assert.equal(entity.base.location === location, true, 'retained allocation identity')
  assert.equal(entity.visual.classes.current.sprite === sprite, true, 'retained allocation identity')
  assert.equal(sprite.iso.parent === f.destination.objectGroup, true, 'retained allocation identity')
  assert.equal(sprite.iso.visible, true)
  assert.equal(f.client.npcEntities.get(bornId) === entity, true, 'retained allocation identity')
  assert.equal(f.stage.children.length, 1)
  assert.deepEqual(f.errors, [])
  f.client.stop()
  await f.client.generatedNpcTeardown
})
test('cold restored off birth is placed before scene attachment and never makes the seed or reverted copy visible', async () => {
  const f = await replica()
  f.client.ready = false
  const packet = f.snapshot(2, [f.row({ mapId: away, location: [64, 5], off: true })])
  f.client.applyInitialManagedNpcs(packet)
  const entity = f.manager.entities.get(bornId)
  assert.equal(entity.map === f.destination, true, 'retained allocation identity')
  assert.equal(entity.scriptOff, true)
  assert.equal(entity.visual.classes.current.sprite === undefined, true, 'retained allocation identity')
  await f.client.scene.addMap(f.source)
  await f.client.scene.addMap(f.destination)
  assert.equal(entity.visual.classes.current.sprite === undefined, true, 'retained allocation identity')
  assert.equal(f.seed.visual.classes.current.sprite === undefined, true, 'retained allocation identity')
  f.client.stop()
  await f.client.generatedNpcTeardown
})
test('late generated atlas completion obeys a newer rewind and teardown retires components only after pending presentation settles', async () => {
  const f = await replica(),
    gate = deferred(),
    started = deferred(),
    add = f.client.scene.addEntity
  let component: any, entity: any
  f.client.scene.addEntity = async (row: any, target: any) => {
    if (row.sourcePath === bornId) {
      entity = row
      component = row.visual
      started.resolve()
      await gate.promise
    }
    await add.call(f.client.scene, row, target)
  }
  f.client.applyAuthoritySnapshot(f.snapshot(2, [f.row()]))
  await started.promise
  f.client.applyAuthoritySnapshot(f.snapshot(3, [f.row({ off: true })], home, 1, 2))
  const used = totalUsed(f.manager)
  f.client.stop()
  assert.equal(f.manager.entities.get(bornId) === entity, true, 'pending loader still owns these exact components')
  gate.resolve()
  await f.client.generatedNpcTeardown
  const sprite = component.classes.current.sprite
  assert.equal(sprite.iso.parent === null, true, 'retained allocation identity')
  assert.equal(sprite.iso.visible, false)
  assert.equal(sprite.iso.renderable, false)
  assert.equal(f.manager.entities.has(bornId), false)
  assert.equal(Object.hasOwn(f.source.getTile(4, 5).Npc, bornId), false)
  assert.equal(f.source.getSectorFromLocation(new api.Location(4, 5)).entities.has(bornId), false)
  assert.equal(totalUsed(f.manager), used - 3)
  assert.equal(f.client.generatedNpcTemplates, undefined)
  assert.deepEqual(f.errors, [])
})
test('template capture finishing after stop cannot install a source registry into a torn-down session', async () => {
  const f = await replica()
  f.client.generatedNpcTemplates = undefined
  f.client.generatedNpcTemplateSignature = undefined
  const task = f.client.initializeGeneratedNpcTemplates(f.client.authorityState)
  f.client.stop()
  await assert.rejects(task, /stopped during startup/)
  assert.equal(f.client.generatedNpcTemplates, undefined)
  await f.client.generatedNpcTeardown
})
test('teardown also waits for superseded generated loads removed from per-map tracking and consumes their late attachment', async () => {
  const f = await replica(),
    gate = deferred(),
    started = deferred(),
    add = f.client.scene.addEntity
  let gated = false,
    component: any
  f.client.scene.addEntity = async (row: any, target: any) => {
    if (row.sourcePath === bornId && !gated) {
      gated = true
      component = row.visual
      started.resolve()
      await gate.promise
    }
    await add.call(f.client.scene, row, target)
  }
  f.client.applyAuthoritySnapshot(f.snapshot(2, [f.row()]))
  await started.promise
  const entity = f.manager.entities.get(bornId)
  f.client.resetMapProjections()
  await f.accept(f.snapshot(3, [f.row({ mapId: away, location: [64, 5] })], away, 2, 2))
  assert.equal(f.client.scriptSpriteLoads.size, 0)
  assert.ok(f.client.generatedNpcLoads.size > 0)
  let settled = false
  f.client.stop()
  f.client.generatedNpcTeardown.then(() => {
    settled = true
  })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(settled, false)
  assert.equal(f.manager.entities.get(bornId) === entity, true, 'retained allocation identity')
  gate.resolve()
  await f.client.generatedNpcTeardown
  assert.equal(component.classes.current.sprite.iso.parent === null, true, 'retained allocation identity')
  assert.equal(component.classes.current.sprite.iso.visible, false)
  assert.equal(f.manager.entities.has(bornId), false)
  assert.equal(f.client.generatedNpcLoads.size, 0)
  assert.deepEqual(f.errors, [])
})
test('a changed source public template or hidden seed flags fails live admission without leaking a birth or exposing its source', async () => {
  for (const mode of ['art', 'flags']) {
    const f = await replica(),
      used = totalUsed(f.manager),
      registry = f.manager.entities,
      previous = f.client.authorityState
    if (mode === 'art') f.seed.visual.classes.current.palette = 3
    else f.seed.base.flags.remove('Off')
    assert.throws(() => f.client.applyAuthoritySnapshot(f.snapshot(2, [f.row()])), /templates/)
    assert.equal(totalUsed(f.manager), used)
    assert.equal(f.manager.entities === registry, true, 'retained allocation identity')
    assert.equal(f.client.authorityState, previous)
    assert.deepEqual(f.notices, [])
    f.client.stop()
    await f.client.generatedNpcTeardown
  }
})
test('stop during first destination-map artwork keeps pooled generated components until the scene map load settles', async () => {
  const f = await replica()
  await f.accept(f.snapshot(2, [f.row({ mapId: away, location: [64, 5] })]))
  const entity = f.manager.entities.get(bornId),
    component = entity.visual,
    gate = deferred(),
    started = deferred(),
    add = f.client.scene.addEntity
  assert.equal(component.classes.current.sprite === undefined, true, 'retained allocation identity')
  f.client.scene.addEntity = async (row: any, target: any) => {
    if (row === entity) {
      started.resolve()
      await gate.promise
    }
    await add.call(f.client.scene, row, target)
  }
  f.client.applyAuthoritySnapshot(f.snapshot(3, [f.row({ mapId: away, location: [64, 5] })], away, 2, 2))
  await started.promise
  assert.ok(f.client.generatedNpcLoads.size > 0)
  f.client.stop()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.manager.entities.get(bornId) === entity, true, 'retained allocation identity')
  gate.resolve()
  await f.client.generatedNpcTeardown
  await f.client.mapVisualReady
  assert.equal(f.manager.entities.has(bornId), false)
  assert.equal(component.classes.current.sprite.iso.parent === null, true, 'retained allocation identity')
  assert.equal(component.classes.current.sprite.iso.visible, false)
  assert.deepEqual(f.errors, [])
})
