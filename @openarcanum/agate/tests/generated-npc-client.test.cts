// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module'),
  path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: `export * from './client/ClientGeneratedNpcs';
    export * from './client/ClientManagedNpcs';
    export {default as Manager} from './shared/entity/Manager';
    export {default as Location} from './shared/Location';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-generated-npc-client.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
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
const scalarPose = (entity: any) => [entity.map.id, entity.base.location.x, entity.base.location.y, entity.scriptOff]
const totalUsed = (manager: any) =>
  Object.values(manager.poolStats()).reduce((sum: number, row: any) => sum + row.used, 0)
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
      getTile(x: number, y: number) {
        return tiles.get(`${x},${y}`)
      },
      getSectorFromLocation(location: any) {
        return sectors.get(`${location.sectorX},${location.sectorY}`)
      },
    }
    for (let x = 0; x < 128; x++) for (let y = 0; y < 64; y++) tiles.set(`${x},${y}`, { outdoor: true })
    for (const x of [0, 1]) sectors.set(`${x},0`, { entities: new Map() })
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

test('generated birth wire shape is mandatory, copied, bounded and contains no private state', async () => {
  const f = await fixture(),
    raw = f.snapshot(),
    parsed = api.readGeneratedNpcSnapshot(raw)
  raw.objects[0].location[0] = 99
  raw.objects.pop()
  assert.deepEqual(parsed.objects[0].location, [4, 5])
  assert.deepEqual(api.readGeneratedNpcSnapshot({ version: 1, templates: [], objects: [] }), {
    version: 1,
    templates: [],
    objects: [],
  })
  for (const value of [
    undefined,
    null,
    { version: 2, objects: [] },
    { version: 1, objects: [], inventory: [] },
    { version: 1, objects: [f.row(), f.row()] },
    f.snapshot({ id: sourceId }),
    f.snapshot({ id: ' bad ' }),
    f.snapshot({ id: 'bad\u0000id' }),
    f.snapshot({ templateHash: 'A'.repeat(64) }),
    f.snapshot({ off: 0 }),
    f.snapshot({ location: [-1, 2] }),
    f.snapshot({ location: [Infinity, 2] }),
    f.snapshot({ mapId: '../bad' }),
    f.snapshot({ inventory: ['private'] }),
    { version: 1, objects: Array.from({ length: 4097 }, (_, n) => f.row({ id: `new-${n}` })) },
  ]) {
    assert.throws(() => api.readGeneratedNpcSnapshot(value), /generated NPC/)
  }
})
test('source template hashing reads inherited public fields explicitly and excludes every private component and renderer object', async () => {
  const f = await fixture(),
    sprite = { privateRendererState: 'private-sprite' }
  f.seed.visual.classes.current.sprite = sprite
  assert.equal(
    api.generatedNpcTemplateText(f.seed),
    f.text,
    'loading the hidden seed atlas does not change public content identity',
  )
  const template = f.templates.get(sourceId),
    doc = template.document
  assert.deepEqual(Object.keys(template), ['sourceId', 'templateHash', 'document'])
  assert.deepEqual(Object.keys(doc), ['Base', 'Visual'])
  assert.deepEqual(doc.Base.flags, ['Dynamic', 'SeeThrough'])
  assert.equal(doc.Base.nameIndex, 123)
  assert.equal(doc.Visual.classes.current.palette, 2)
  assert.equal(f.text.includes('private'), false)
  assert.equal(f.text.includes('999'), false)
  assert.equal(Object.isFrozen(doc.Visual.classes.current), true)
  assert.equal(doc.Visual.classes.current.sprite, undefined)
  assert.equal(f.seed.base.flags.has('Off'), true)
  assert.equal(f.seed.base.flags.has('Invulnerable'), true)
  await assert.rejects(
    () => api.captureGeneratedNpcTemplates([{ sourceId, templateHash: 'f'.repeat(64), entity: f.seed }]),
    /template hash/,
  )
})
test('presentation staging is a separate rendering-only capability and never inherits NPC gameplay components', async () => {
  const f = await fixture(),
    before = totalUsed(f.manager),
    raw = structuredClone(f.templates.get(sourceId).document)
  assert.throws(() => f.manager.stageEntity(bornId, raw), /headless/)
  assert.throws(() => f.manager.stageNpcPresentation(bornId, { ...raw, Critter: {} }), /only Base and Visual/)
  assert.throws(() => f.manager.stageNpcPresentation(bornId, { ...raw, Visual: null }), /only Base and Visual/)
  assert.throws(
    () => f.manager.stageNpcPresentation(bornId, { ...raw, Base: { ...raw.Base, inventory: ['private'] } }),
    /non-public fields/,
  )
  assert.throws(
    () =>
      f.manager.stageNpcPresentation(bornId, {
        ...raw,
        Visual: { ...raw.Visual, classes: { current: { ...raw.Visual.classes.current, sprite: {} } } },
      }),
    /non-public fields/,
  )
  const allocation = f.manager.stageNpcPresentation(bornId, raw),
    entity = allocation.entity
  assert.equal(entity.authoritativeNpc, true)
  assert.equal(entity.base.type, 'Npc')
  assert.equal(entity.visual.classes.current.palette, 2)
  assert.equal(entity.critter, undefined)
  assert.equal(entity.npc, undefined)
  assert.equal(entity.spell, undefined)
  assert.equal(entity.prototype, undefined)
  assert.equal(entity.components.length, 2)
  assert.equal(f.manager.entities.has(bornId), false)
  assert.throws(() => f.manager.stageNpcPresentation(bornId, raw), /duplicate/)
  allocation.dispose()
  assert.equal(totalUsed(f.manager), before)
  assert.deepEqual(f.notices, [])
  f.manager.gameEngine.options.headless = true
  assert.throws(() => f.manager.stageNpcPresentation(bornId, raw), /standalone rendering/)
})
test('first live birth registers a sanitized object and its exact tile/sector before irreversible event publication', async () => {
  const f = await fixture(),
    managerRegistry = f.manager.entities,
    sector = f.source.getSectorFromLocation(new api.Location(4, 5)),
    originalSector = sector.entities
  const tx = f.prepare(),
    entity = tx.births[0],
    tile = f.source.getTile(4, 5),
    beforeSeed = f.seed.base.location
  assert.equal(f.manager.entities, managerRegistry)
  assert.equal(f.manager.entities.has(bornId), false)
  assert.equal(tile.Npc, undefined)
  assert.equal(tx.entityRegistry.get(bornId), entity)
  assert.equal(tx.sectorEntities.get(sector).get(bornId), entity)
  assert.equal(entity.sourcePath, bornId)
  assert.equal(entity.scriptOff, false)
  assert.equal(entity.base.flags.has('Off'), false)
  assert.equal(entity.base.privateScriptBindings, undefined)
  assert.equal(entity.base.health, undefined)
  assert.equal(entity.critter, undefined)
  assert.deepEqual(f.notices, [])
  tx.apply()
  tx.preflightRollback()
  assert.equal(f.manager.entities.get(bornId), entity)
  assert.equal(tile.Npc[bornId], entity)
  assert.equal(sector.entities.get(bornId), entity)
  assert.notEqual(sector.entities, originalSector)
  assert.deepEqual(f.notices, [])
  f.manager.messenger.listenTo(api.Manager.ENTITY_CREATED, (born: any) => {
    assert.equal(born, entity)
    assert.equal(tile.Npc[bornId], born)
    assert.equal(sector.entities.get(bornId), born)
  })
  tx.publish()
  assert.equal(f.notices.length, 3)
  assert.equal(f.seed.base.location, beforeSeed)
  assert.equal(f.seed.base.flags.has('Off'), true)
  f.manager.update(1, 16)
  assert.ok(entity.systems.includes(f.manager.systems.get('Render')), 'ordinary Render registration remains enabled')
  assert.equal(f.manager.dynamicEntities.has(bornId), false, 'no local legacy NPC AI enters this replica')
  assert.throws(() => tx.rollback(), /published/)
  assert.throws(() => tx.discard(), /committed/)
})
test('rejected late participants restore exact registries, memberships and pool usage without any seed change or event', async () => {
  const f = await fixture(),
    used = totalUsed(f.manager),
    registry = f.manager.entities,
    groups = f.manager.queryComponents(['Visual']),
    sector = f.source.getSectorFromLocation(new api.Location(4, 5)),
    registryBefore = sector.entities
  const tx = f.prepare()
  tx.apply()
  tx.preflightRollback()
  tx.rollback()
  tx.discard()
  tx.discard()
  assert.equal(f.manager.entities, registry)
  assert.equal(f.manager.queryComponents(['Visual']), groups)
  assert.equal(sector.entities, registryBefore)
  assert.equal(f.source.getTile(4, 5).Npc, undefined)
  assert.equal(totalUsed(f.manager), used)
  assert.deepEqual(f.notices, [])
  assert.deepEqual(f.updates, [])
  assert.equal(f.seed.critter.inventory[0].id, 'private-item')
  assert.throws(() => tx.apply(), /replay/)
})
test('checkpoint rewind retains the exact object and template, toggles off, and later reuses that identity across maps', async () => {
  const f = await fixture(),
    initial = f.prepare()
  initial.apply()
  initial.publish()
  const identity = initial.roster.get(bornId),
    entity = identity.entity,
    base = entity.base,
    visual = entity.visual,
    location = entity.base.location
  const rewind = f.prepare({ off: true }, { pinned: initial.roster })
  rewind.apply()
  rewind.publish()
  assert.equal(rewind.births.length, 0)
  assert.equal(entity.scriptOff, true)
  assert.equal(entity, rewind.roster.get(bornId).entity)
  const travel = f.prepare({ mapId: away, location: [64, 5], off: false }, { pinned: rewind.roster })
  travel.apply()
  travel.publish()
  assert.deepEqual(scalarPose(entity), [away, 64, 5, false])
  assert.equal(entity.base, base)
  assert.equal(entity.visual, visual)
  assert.equal(entity.base.location, location)
  assert.equal(f.source.getTile(4, 5).Npc[bornId], undefined)
  assert.equal(f.destination.getTile(64, 5).Npc[bornId], entity)
  assert.equal(travel.relocated.has(entity), true)
  assert.equal(f.notices.length, 3, 'revisit does not publish another entity birth')
  const returnHome = f.prepare({}, { pinned: travel.roster })
  returnHome.apply()
  returnHome.publish()
  assert.deepEqual(scalarPose(entity), [home, 4, 5, false])
  assert.equal(f.seed.base.flags.has('Off'), true)
})
test('opaque __proto__ birth identity remains an own bucket member through rewind, travel and exact rollback', async () => {
  const f = await fixture(),
    opaque = '__proto__',
    first = f.prepare({ id: opaque }),
    entity = first.births[0],
    location = entity.base.location
  const initialSector = f.source.getSectorFromLocation(location),
    originalSector = initialSector.entities,
    registry = f.manager.entities
  first.apply()
  const initialBucket = f.source.getTile(4, 5).Npc
  assert.equal(Object.getPrototypeOf(initialBucket), Object.prototype)
  assert.equal(Object.hasOwn(initialBucket, opaque), true)
  assert.equal(initialBucket[opaque], entity)
  assert.equal(initialSector.entities.get(opaque), entity)
  first.preflightRollback()
  first.rollback()
  first.discard()
  assert.equal(f.source.getTile(4, 5).Npc, undefined)
  assert.equal(initialSector.entities, originalSector)
  assert.equal(f.manager.entities, registry)

  const birth = f.prepare({ id: opaque })
  birth.apply()
  birth.publish()
  const retained = birth.roster.get(opaque).entity,
    retainedLocation = retained.base.location
  const rewind = f.prepare({ id: opaque, off: true }, { pinned: birth.roster })
  rewind.apply()
  rewind.publish()
  assert.equal(retained.scriptOff, true)
  assert.equal(rewind.roster.get(opaque).entity, retained)
  const beforeTravel = f.source.getTile(4, 5).Npc
  const travel = f.prepare({ id: opaque, mapId: away, location: [64, 5], off: false }, { pinned: rewind.roster })
  travel.apply()
  assert.equal(Object.hasOwn(f.source.getTile(4, 5).Npc, opaque), false)
  const target = f.destination.getTile(64, 5).Npc
  assert.equal(Object.getPrototypeOf(target), Object.prototype)
  assert.equal(Object.hasOwn(target, opaque), true)
  assert.equal(target[opaque], retained)
  travel.preflightRollback()
  travel.rollback()
  travel.discard()
  assert.equal(f.source.getTile(4, 5).Npc, beforeTravel)
  assert.equal(f.source.getTile(4, 5).Npc[opaque], retained)
  assert.equal(f.destination.getTile(64, 5).Npc, undefined)
  assert.deepEqual(scalarPose(retained), [home, 4, 5, true])
  assert.equal(retained.base.location, retainedLocation)
  const replay = f.prepare({ id: opaque, mapId: away, location: [64, 5], off: false }, { pinned: rewind.roster })
  replay.apply()
  replay.publish()
  assert.equal(f.destination.getTile(64, 5).Npc[opaque], retained)
  assert.equal(Object.getPrototypeOf(f.destination.getTile(64, 5).Npc), Object.prototype)
  assert.equal(f.seed.base.flags.has('Off'), true)
  assert.equal(f.notices.length, 3)
})
test('cold checkpoint restore constructs off births at the restored destination before any scene admission', async () => {
  const f = await fixture(),
    tx = f.prepare({ mapId: away, location: [65, 6], off: true })
  assert.equal(tx.births[0].visual.classes.current.sprite, undefined)
  tx.apply()
  tx.publish()
  assert.deepEqual(scalarPose(tx.births[0]), [away, 65, 6, true])
  assert.equal(f.source.getTile(4, 5).Npc, undefined)
  assert.equal(f.destination.getTile(65, 6).Npc[bornId], tx.births[0])
  assert.equal(f.seed.map, f.source)
})
test('new retained births append without replacing earlier objects; omissions and template reassignment fail closed', async () => {
  const f = await fixture(),
    first = f.prepare()
  first.apply()
  first.publish()
  const next = {
    version: 1,
    templates: f.snapshot().templates,
    objects: [f.row(), f.row({ id: 'runtime/Npc/owned-generator/2', location: [5, 5] })],
  }
  const tx = api.prepareGeneratedNpcs(next, f.manager, f.maps, f.templates, { pinned: first.roster })
  tx.apply()
  tx.publish()
  assert.equal(tx.births.length, 1)
  assert.equal(tx.roster.get(bornId).entity, first.roster.get(bornId).entity)
  const used = totalUsed(f.manager),
    registry = f.manager.entities
  for (const rows of [
    [],
    [f.row()],
    [f.row({ templateHash: 'e'.repeat(64) }), next.objects[1]],
    [f.row({ sourceId: 'unknown-source' }), next.objects[1]],
  ]) {
    assert.throws(
      () =>
        api.prepareGeneratedNpcs(
          { version: 1, templates: f.snapshot().templates, objects: rows },
          f.manager,
          f.maps,
          f.templates,
          { pinned: tx.roster },
        ),
      /generated NPC/,
    )
    assert.equal(f.manager.entities, registry)
    assert.equal(totalUsed(f.manager), used)
  }
})
test('missing geometry, source aliases, duplicate IDs and invalid later births release every prior staged allocation', async () => {
  for (const mode of ['hole', 'map', 'source-alias', 'collision', 'template', 'later']) {
    const f = await fixture(),
      used = totalUsed(f.manager),
      rows = [f.row()],
      registry = f.manager.entities
    if (mode === 'hole') f.source.tiles.delete('4,5')
    if (mode === 'map') rows[0].mapId = 'not-loaded'
    if (mode === 'source-alias') rows[0].id = sourceId
    if (mode === 'collision') rows[0].id = f.seed.id
    if (mode === 'template') rows[0].templateHash = 'e'.repeat(64)
    if (mode === 'later') rows.push(f.row({ id: 'second', mapId: 'not-loaded' }))
    assert.throws(
      () =>
        api.prepareGeneratedNpcs(
          { version: 1, templates: f.snapshot().templates, objects: rows },
          f.manager,
          f.maps,
          f.templates,
        ),
      /generated NPC|duplicate/,
    )
    assert.equal(f.manager.entities, registry)
    assert.equal(totalUsed(f.manager), used)
    assert.deepEqual(f.notices, [])
    assert.equal(f.source.getSectorFromLocation(f.seed.base.location).entities.size, 1)
  }
})
test('source/hash and retained component or canonical identity supersession rejects before changing the first pose', async () => {
  for (const mode of ['source', 'template-view', 'entity', 'base', 'visual', 'location', 'roster', 'membership']) {
    const f = await fixture(),
      initial = f.prepare()
    initial.apply()
    initial.publish()
    const entity = initial.roster.get(bornId).entity,
      before = scalarPose(entity),
      count = f.notices.length
    if (mode === 'source') f.seed.base.nameIndex = 999
    if (mode === 'template-view') f.templates.clear()
    if (mode === 'entity') f.manager.entities.set(bornId, { ...entity })
    if (mode === 'base') entity.base = { ...entity.base }
    if (mode === 'visual') entity.visual = { ...entity.visual }
    if (mode === 'location') entity.base.location = new api.Location([4, 5])
    if (mode === 'roster') initial.roster.clear()
    if (mode === 'membership') f.source.getTile(4, 5).Npc[bornId] = f.seed
    assert.throws(() => f.prepare({ mapId: away }, { pinned: initial.roster }), /generated NPC/)
    assert.deepEqual(scalarPose(entity), before)
    assert.equal(f.notices.length, count)
  }
})
test('stale projection apply/rollback checks both detached and candidate collections before any partial restore', async () => {
  for (const mode of ['original-map', 'candidate-map', 'original-bucket', 'candidate-bucket', 'identity', 'registry']) {
    const f = await fixture(),
      initial = f.prepare()
    initial.apply()
    initial.publish()
    const entity = initial.roster.get(bornId).entity,
      originSector = f.source.getSectorFromLocation(entity.base.location),
      oldSector = originSector.entities
    const oldBucket = f.source.getTile(4, 5).Npc,
      tx = f.prepare({ mapId: away, location: [64, 5] }, { pinned: initial.roster })
    tx.apply()
    const after = scalarPose(entity),
      acceptedRegistry = f.manager.entities
    if (mode === 'original-map') oldSector.set('newer-original', f.seed)
    if (mode === 'candidate-map')
      f.destination.getSectorFromLocation(entity.base.location).entities.set('newer-candidate', f.seed)
    if (mode === 'original-bucket') oldBucket.extra = f.seed
    if (mode === 'candidate-bucket') f.destination.getTile(64, 5).Npc.extra = f.seed
    if (mode === 'identity') entity.authoritativeNpc = false
    if (mode === 'registry') f.manager.entities = new Map(f.manager.entities)
    const currentRegistry = f.manager.entities,
      currentSector = f.destination.getSectorFromLocation(entity.base.location).entities
    assert.throws(() => tx.preflightRollback(), /superseded/)
    assert.throws(() => tx.rollback(), /superseded/)
    assert.deepEqual(scalarPose(entity), after)
    assert.equal(f.manager.entities, currentRegistry)
    assert.equal(f.destination.getSectorFromLocation(entity.base.location).entities, currentSector)
    if (mode !== 'registry') assert.equal(f.manager.entities, acceptedRegistry)
  }
})
test('unpublished birth pose, map, off state and flags cannot diverge from the staged spatial membership', async () => {
  for (const mode of ['x', 'y', 'map', 'off', 'flags']) {
    const f = await fixture(),
      used = totalUsed(f.manager),
      registry = f.manager.entities,
      tx = f.prepare(),
      entity = tx.births[0]
    if (mode === 'x') entity.base.location.x = 8
    if (mode === 'y') entity.base.location.y = 8
    if (mode === 'map') entity.map = f.destination
    if (mode === 'off') entity.scriptOff = true
    if (mode === 'flags') entity.base.flags.add('Inventory')
    assert.throws(() => tx.apply(), /superseded/)
    assert.equal(f.manager.entities, registry)
    assert.equal(f.source.getTile(4, 5).Npc, undefined)
    assert.deepEqual(f.notices, [])
    tx.discard()
    assert.equal(totalUsed(f.manager), used)
  }
})
test('shared static NPC and birth sector candidates commit once and roll back together without lost members', async () => {
  const f = await fixture()
  const managed = api.prepareManagedNpcPlacements(
    { version: 1, objects: [{ id: sourceId, mapId: away, location: [6, 5] }] },
    f.manager.entities.values(),
    f.maps,
  )
  const tx = f.prepare(
      { mapId: away, location: [7, 5] },
      { sectorEntities: managed.sectorEntities, npcBuckets: managed.npcBuckets },
    ),
    entity = tx.births[0]
  const target = f.destination.getSectorFromLocation(new api.Location(7, 5)),
    original = target.entities
  assert.equal(tx.sectorEntities.get(target), managed.sectorEntities.get(target))
  managed.apply()
  tx.apply()
  tx.preflightRollback()
  assert.equal(target.entities.get(f.seed.id), f.seed)
  assert.equal(target.entities.get(bornId), entity)
  tx.rollback()
  managed.rollback()
  tx.discard()
  assert.equal(target.entities, original)
  assert.equal(f.seed.map, f.source)
  assert.equal(f.manager.entities.has(bornId), false)
})
test('shared NPC buckets preserve a static move out of the birth tile and a static arrival overlapping another birth', async () => {
  for (const destinationBirth of [false, true]) {
    const f = await fixture(),
      managed = api.prepareManagedNpcPlacements(
        { version: 1, objects: [{ id: sourceId, mapId: away, location: [64, 5] }] },
        f.manager.entities.values(),
        f.maps,
      )
    const tx = f.prepare(
        { mapId: destinationBirth ? away : home, location: destinationBirth ? [64, 5] : [3, 5] },
        { sectorEntities: managed.sectorEntities, npcBuckets: managed.npcBuckets },
      ),
      entity = tx.births[0]
    const originTile = f.source.getTile(3, 5),
      targetTile = f.destination.getTile(64, 5),
      originalOrigin = originTile.Npc
    assert.equal(tx.npcBuckets.get(originTile), managed.npcBuckets.get(originTile))
    assert.equal(tx.npcBuckets.get(targetTile), managed.npcBuckets.get(targetTile))
    managed.apply()
    tx.apply()
    assert.equal(originTile.Npc[f.seed.id], undefined, 'generated write cannot resurrect the departed static NPC')
    assert.equal(targetTile.Npc[f.seed.id], f.seed, 'generated write cannot discard a static arrival')
    assert.equal((destinationBirth ? targetTile : originTile).Npc[bornId], entity)
    tx.preflightRollback()
    tx.rollback()
    managed.rollback()
    tx.discard()
    assert.equal(originTile.Npc, originalOrigin)
    assert.equal(targetTile.Npc, undefined)
  }
})
test('opaque static and generated IDs compose in shared NPC buckets without invoking prototype setters', async () => {
  const f = await fixture(),
    opaque = '__proto__',
    originalId = f.seed.id
  f.manager.entities.delete(originalId)
  f.seed.id = opaque
  f.manager.entities.set(opaque, f.seed)
  const origin = f.source.getTile(3, 5),
    initialSector = f.source.getSectorFromLocation(f.seed.base.location)
  delete origin.Npc[originalId]
  Object.defineProperty(origin.Npc, opaque, { value: f.seed, writable: true, configurable: true, enumerable: true })
  initialSector.entities.delete(originalId)
  initialSector.entities.set(opaque, f.seed)
  const managed = api.prepareManagedNpcPlacements(
    { version: 1, objects: [{ id: sourceId, mapId: away, location: [64, 5] }] },
    f.manager.entities.values(),
    f.maps,
  )
  const tx = f.prepare(
      { mapId: away, location: [64, 5] },
      { sectorEntities: managed.sectorEntities, npcBuckets: managed.npcBuckets },
    ),
    entity = tx.births[0]
  const original = origin.Npc
  managed.apply()
  tx.apply()
  const bucket = f.destination.getTile(64, 5).Npc
  assert.equal(Object.getPrototypeOf(bucket), Object.prototype)
  assert.equal(Object.hasOwn(bucket, opaque), true)
  assert.equal(bucket[opaque], f.seed)
  assert.equal(bucket[bornId], entity)
  assert.equal(Object.hasOwn(origin.Npc, opaque), false)
  tx.preflightRollback()
  tx.rollback()
  managed.rollback()
  tx.discard()
  assert.equal(origin.Npc, original)
  assert.equal(origin.Npc[opaque], f.seed)
  assert.equal(f.destination.getTile(64, 5).Npc, undefined)
})
test('shared original and applied NPC bucket mutations reject rollback before restoring either replica or registration', async () => {
  for (const detached of [false, true]) {
    const f = await fixture(),
      original = f.source.getTile(3, 5).Npc
    const managed = api.prepareManagedNpcPlacements(
      { version: 1, objects: [{ id: sourceId, mapId: away, location: [64, 5] }] },
      f.manager.entities.values(),
      f.maps,
    )
    const tx = f.prepare(
      { location: [3, 5] },
      { sectorEntities: managed.sectorEntities, npcBuckets: managed.npcBuckets },
    )
    managed.apply()
    tx.apply()
    const registry = f.manager.entities,
      targetSector = f.source.getSectorFromLocation(new api.Location(3, 5)).entities
    ;(detached ? original : f.source.getTile(3, 5).Npc).newer = f.seed
    assert.throws(() => tx.preflightRollback(), /superseded/)
    assert.throws(() => tx.rollback(), /superseded/)
    assert.equal(f.manager.entities, registry)
    assert.equal(f.manager.entities.get(bornId), tx.births[0])
    assert.equal(f.source.getSectorFromLocation(new api.Location(3, 5)).entities, targetSector)
  }
})
test('presentation pool reuse clears old sprite, offset observers and arbitrary fields instead of leaking them into another birth', async () => {
  const f = await fixture(),
    first = f.prepare(),
    stale = first.births[0]
  stale.visual.classes.current.sprite = { secret: 'old-sprite' }
  stale.base.offset.observers = [() => assert.fail('stale offset observer')]
  stale.base.stalePrivateField = 'discarded'
  first.discard()
  const next = f.prepare({ id: 'runtime/Npc/owned-generator/2' }),
    entity = next.births[0]
  assert.equal(entity.base.stalePrivateField, undefined)
  assert.equal(entity.visual.classes.current.sprite, undefined)
  assert.equal(entity.base.offset.observers, undefined)
  assert.equal(entity.authoritativeNpc, true)
  next.apply()
  next.publish()
  assert.equal(f.notices.length, 3)
})
