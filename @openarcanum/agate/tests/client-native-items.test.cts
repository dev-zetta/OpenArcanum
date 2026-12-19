// SPDX-License-Identifier: GPL-3.0-or-later
// Real pooled Manager and independently authored public documents. Identity
// assertions stay boolean so failures never format a pooled entity graph.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module'),
  path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: `export {default as Manager} from './shared/entity/Manager';
    export {default as Entity} from './shared/entity/Entity';
    export * from './shared/entity/NativeItemPresentation';
    export * from './client/ClientNativeItems';
    export * from './client/ClientManagedNpcs';
    export * from './client/ClientItemLifecycle';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-client-native-items.ts',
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
function document(type = 'Food', prototype = 10125): any {
  return {
    Base: { type, prototype, flags: ['Dynamic', 'Flat', 'NoBlock'], location: [0, 0], offset: [0, 0], nameIndex: 3200 },
    Visual: {
      classes: {
        current: {
          type: 'Item',
          artIdentityVersion: 1,
          rawId: 0x60000003,
          resourcePath: 'Original/item/owned-native',
          stage: 'North',
          frame: 0,
          iso: { x: 1, y: 2, z: 0 },
        },
      },
      render: { flags: [], alpha: 255, scale: 100 },
    },
  }
}
function declaration(type = 'Food', prototype = 10125) {
  const value = document(type, prototype),
    templateHash = createHash('sha256').update(api.nativeItemDocumentText(value)).digest('hex')
  return { prototypeId: prototype, type, templateHash, document: value }
}
function row(template: any, id = 'authority:item:1', change: any = {}) {
  return {
    id,
    prototypeId: template.prototypeId,
    templateHash: template.templateHash,
    mapId: 'A',
    location: [12, 13],
    offset: [7, -4],
    wading: true,
    state: 'ground',
    ...change,
  }
}
function snapshot(templates: any[], objects: any[]) {
  return { version: 1, templates, objects }
}
async function fixture() {
  const events = new EventEmitter(),
    notices: string[] = [],
    documents = new Map<string, any>(),
    updates: unknown[] = []
  const logger = Object.getOwnPropertyDescriptor(globalThis, 'lll')
  Object.defineProperty(globalThis, 'lll', { value: () => {}, configurable: true, writable: true })
  let manager: any
  try {
    manager = new api.Manager({
      options: { standaloneMode: true },
      events,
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
  const makeMap = (id: string) => {
    const tiles = new Map<string, any>(),
      sectors = new Map<string, any>()
    const map: any = {
      id,
      width: 2,
      height: 2,
      entityManager: manager,
      world: { events },
      getTile(x: number, y: number) {
        if (x < 0 || y < 0 || x >= 128 || y >= 128) return undefined
        const key = `${x},${y}`
        if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
        return tiles.get(key)
      },
      getSectorFromLocation(point: any) {
        const key = `${point.x >> 6},${point.y >> 6}`
        if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
        return sectors.get(key)
      },
    }
    return map
  }
  const maps = new Map([
    ['A', makeMap('A')],
    ['B', makeMap('B')],
  ])
  events.on('Object:Update', entity => updates.push(entity))
  for (const kind of [api.Manager.COMPONENT_ADDED, api.Manager.ENTITY_CREATED, api.Manager.ENTITY_REMOVE])
    manager.messenger.listenTo(kind, () => notices.push(kind))
  const used = (): Record<string, number> =>
    Object.fromEntries(Object.entries(manager.poolStats()).map(([name, value]: any) => [name, value.used]))
  const assertUsed = (expected: Record<string, number>) => {
    const actual = used()
    for (const name of new Set([...Object.keys(expected), ...Object.keys(actual)]))
      assert.equal(actual[name] ?? 0, expected[name] ?? 0, `bounded pool ${name}`)
  }
  const addStatic = async (
    publicId: string,
    runtimeId = 'source-runtime',
    type = 'Food',
    prototype = 10125,
    ground = false,
  ) => {
    const doc = document(type, prototype),
      raw = {
        Base: { ...doc.Base, location: [9, 10], flags: ['Flat', 'NoBlock'], health: { points: 987654321 } },
        Visual: doc.Visual,
        Item: { parent: 'private-stock', invLocation: 77, weight: 1, flags: [] },
        [type]: { flags: [], quantity: 987654321, privateEffect: 'never-public' },
      }
    documents.set(String(prototype), raw)
    if (!manager.prototypes.has(String(prototype))) await manager.loadPrototype(String(prototype), String(prototype))
    const entity = await manager.newEntity(runtimeId, structuredClone(raw))
    entity.sourcePath = publicId
    entity.map = maps.get('A')
    entity.ground = ground
    const sector = entity.map.getSectorFromLocation(entity.base.location)
    sector.entities.set(runtimeId, entity)
    if (ground) entity.map.getTile(9, 10)[type] = { [runtimeId]: entity }
    return entity
  }
  const prepare = (input: any, templates: any, previous?: any, sectors = new Map()) => {
    const resources = api.stageNativeItems(input, manager, maps, templates, previous)
    const registration = resources.allocations.length ? manager.prepareStagedEntities(resources.allocations) : undefined
    const projection = resources.prepare(registration?.entityRegistry ?? manager.entities, sectors)
    return {
      resources,
      registration,
      projection,
      apply() {
        registration?.apply()
        projection.apply()
      },
      rollback() {
        projection.preflightRollback()
        registration?.preflight()
        projection.rollback()
        registration?.rollback()
        resources.discard()
      },
      publish() {
        projection.publish()
        registration?.publish()
      },
    }
  }
  return { manager, maps, notices, updates, documents, used, assertUsed, addStatic, prepare }
}

test('catalog verification rejects forged hashes, private fields and mutable Map aliases before allocation', async () => {
  const f = await fixture(),
    template = declaration(),
    input = snapshot([template], [row(template)]),
    templates = await api.captureNativeItemTemplates(input)
  assert.equal(Object.isFrozen(templates.get(template.templateHash).document.Visual.classes.current), true)
  const badHash = structuredClone(input)
  badHash.templates[0].templateHash = '0'.repeat(64)
  badHash.objects[0].templateHash = '0'.repeat(64)
  await assert.rejects(api.captureNativeItemTemplates(badHash), /hash differs/)
  const privateInput = structuredClone(input)
  privateInput.templates[0].document.Item = { parent: 'secret-holder' }
  await assert.rejects(api.captureNativeItemTemplates(privateInput), /presentation document/)
  assert.throws(() => api.stageNativeItems(input, f.manager, f.maps, new Map(templates)), /unverified template/)
  templates.clear()
  assert.throws(() => api.stageNativeItems(input, f.manager, f.maps, templates), /unverified template/)
  assert.equal(f.manager.entities.size, 0)
  assert.equal(f.used()['presentation:base'] ?? 0, 0)
  const empty = api.emptyNativeItemTemplates(),
    resources = api.stageNativeItems(snapshot([], []), f.manager, f.maps, empty)
  assert.equal(resources.allocations.length, 0)
  resources.discard()
})

test('Food, Generic, Written, Gold and Ammo replicas stage without converted prototypes or gameplay inheritance', async () => {
  const f = await fixture(),
    declarations = [
      ['Food', 10125],
      ['Generic', 15085],
      ['Written', 14082],
      ['Gold', 9076],
      ['Ammo', 7058],
    ].map(([type, prototype]) => declaration(String(type), Number(prototype)))
  // Even a loaded source prototype must not supply Item, quantity or health.
  f.documents.set('9076', {
    ...document('Gold', 9076),
    Item: { parent: 'secret-holder', flags: [] },
    Gold: { quantity: 987654321 },
    Base: { ...document('Gold', 9076).Base, health: { points: 987654321 } },
  })
  await f.manager.loadPrototype('9076', '9076')
  f.documents.set('7058', {
    ...document('Ammo', 7058),
    Item: { parent: 'private-arrow-holder', flags: [] },
    Ammo: { quantity: 987654321, type: 0 },
  })
  await f.manager.loadPrototype('7058', '7058')
  const initialNotices = f.notices.length,
    initialUpdates = f.updates.length
  const input = snapshot(
      declarations,
      declarations.map((template, index) => row(template, `native:${template.type}`, { location: [12 + index, 13] })),
    ),
    templates = await api.captureNativeItemTemplates(input)
  const initial = f.manager.entities,
    before = f.used(),
    tx = f.prepare(input, templates)
  assert.equal(Object.isFrozen(tx.resources.allocations), true)
  assert.equal(tx.resources.allocations.length, 5)
  assert.ok(f.manager.entities === initial, 'preparation preserves the exact live registry')
  assert.equal(f.manager.entities.size, 0)
  assert.throws(() => tx.projection.apply(), /superseded replica collections/)
  input.objects[0].location[0] = 99
  tx.projection.seal()
  tx.apply()
  for (const identity of tx.projection.roster.values()) {
    const entity = identity.entity
    assert.equal(identity.owned, true)
    assert.ok(f.manager.entities.get(identity.runtimeId) === entity, 'common registry contains the exact replica')
    assert.deepEqual(entity.components.map(api.Entity.componentToName), ['base', 'visual'])
    for (const key of ['prototype', 'item', 'food', 'generic', 'written', 'gold', 'ammo', 'spell', 'critter', 'npc'])
      assert.ok(Reflect.get(entity, key) === undefined, `public replica excludes ${key}`)
    assert.ok(entity.base.health === undefined, 'public replica excludes private health')
    assert.equal(entity.base.flags.has('Dynamic'), true)
    assert.equal(entity.base.flags.has('Wading'), true)
    assert.equal(entity.base.flags.has('Off'), false)
    assert.equal(entity.scriptOff, false)
    assert.equal(entity.ground, true)
    assert.deepEqual([entity.base.offset.x, entity.base.offset.y], [7, -4])
    assert.ok(
      entity.map.getTile(entity.base.location.x, entity.base.location.y)[entity.base.type][entity.id] === entity,
      'type bucket contains exact replica',
    )
    assert.ok(
      entity.map.getSectorFromLocation(entity.base.location).entities.get(entity.id) === entity,
      'sector contains exact replica',
    )
    assert.equal(f.manager.dynamicEntities.has(entity.id), false, 'native Dynamic does not enable item simulation')
  }
  assert.equal(
    tx.projection.roster.get('native:Food').entity.base.location.x,
    12,
    'caller mutation cannot change captured public pose',
  )
  assert.equal(f.notices.length, initialNotices)
  assert.equal(f.updates.length, initialUpdates)
  tx.publish()
  assert.equal(f.notices.length - initialNotices, 15)
  assert.throws(() => tx.projection.preflightRollback(), /published/)
  assert.throws(() => tx.resources.discard(), /committed replica/)
  assert.equal(f.used().base, before.base)
  assert.equal(f.used().gold, before.gold)
})

test('static adoption preserves exact sourcePath/runtime identity and never reads or projects private Item data', async () => {
  const f = await fixture(),
    template = declaration(),
    entity = await f.addStatic('source/stock-herb'),
    privateParent = entity.item.parent,
    item = entity.item,
    base = entity.base,
    visual = entity.visual
  const input = snapshot([template], [row(template, 'source/stock-herb', { mapId: 'B', location: [70, 71] })]),
    templates = await api.captureNativeItemTemplates(input),
    before = f.used()
  Object.defineProperty(item, 'quantity', {
    get() {
      throw Error('private Item getter was read')
    },
    configurable: true,
  })
  const tx = f.prepare(input, templates)
  assert.equal(tx.resources.allocations.length, 0)
  assert.equal(tx.projection.roster.get('source/stock-herb').owned, false)
  tx.projection.seal()
  tx.apply()
  assert.ok(tx.projection.roster.get('source/stock-herb').entity === entity, 'adoption retains the exact source object')
  assert.equal(entity.id, 'source-runtime')
  assert.equal(entity.sourcePath, 'source/stock-herb')
  assert.ok(
    entity.base === base && entity.visual === visual && entity.item === item,
    'adoption retains source components',
  )
  assert.equal(item.parent, privateParent)
  assert.equal(item.invLocation, 77)
  assert.equal(entity.base.health.points, 987654321)
  assert.ok(entity.map === f.maps.get('B'), 'adopted public placement can move maps')
  assert.equal(f.maps.get('A').getSectorFromLocation({ x: 9, y: 10 }).entities.has(entity.id), false)
  tx.rollback()
  f.assertUsed(before)
  assert.ok(entity.map === f.maps.get('A'), 'rollback restores the original source map')
  assert.equal(entity.ground, false)
  assert.equal(Object.hasOwn(entity, 'authoritativeItem'), false)
  assert.equal(f.manager.entities.size, 1)
  assert.equal(entity.item.parent, privateParent)
})

test('ambiguous, wrong-presentation and runtime-ID-only static objects cannot be adopted', async () => {
  for (const fault of ['ambiguous', 'art', 'prototype', 'runtime-only'] as const) {
    const f = await fixture(),
      template = declaration(),
      publicId = 'source/exact',
      entity = await f.addStatic(
        fault === 'runtime-only' ? 'other/source' : publicId,
        fault === 'runtime-only' ? publicId : 'source-runtime',
      )
    if (fault === 'ambiguous') await f.addStatic(publicId, 'source-second')
    if (fault === 'art') entity.visual.classes.current.resourcePath = 'Original/item/another-source'
    if (fault === 'prototype') entity.base.prototype = 99999
    const input = snapshot([template], [row(template, publicId)]),
      templates = await api.captureNativeItemTemplates(input),
      before = f.used(),
      size = f.manager.entities.size
    assert.throws(
      () => api.stageNativeItems(input, f.manager, f.maps, templates),
      /ambiguous|presentation differs|duplicate staged entity ID/,
    )
    f.assertUsed(before)
    assert.equal(f.manager.entities.size, size)
  }
})

test('retained public states update Off/Wading/Destroyed and remove spatial membership without replacing the entity', async () => {
  const f = await fixture(),
    template = declaration(),
    input = snapshot([template], [row(template)]),
    templates = await api.captureNativeItemTemplates(input)
  let tx = f.prepare(input, templates)
  tx.projection.seal()
  tx.apply()
  tx.publish()
  const entity = tx.projection.roster.get('authority:item:1').entity
  let roster = tx.projection.roster
  for (const state of ['hidden', 'inactive', 'destroyed', 'ground']) {
    const next = snapshot([template], [row(template, 'authority:item:1', { state })])
    tx = f.prepare(next, templates, roster)
    tx.projection.seal()
    tx.apply()
    tx.publish()
    roster = tx.projection.roster
    assert.ok(roster.get('authority:item:1').entity === entity, 'state changes preserve the exact retained allocation')
    assert.equal(entity.ground, state === 'ground')
    assert.equal(entity.scriptOff, state !== 'ground')
    assert.equal(entity.base.flags.has('Off'), state !== 'ground')
    assert.equal(entity.base.flags.has('Destroyed'), state === 'destroyed')
    assert.equal(entity.base.flags.has('Wading'), true)
    assert.equal(entity.map.getSectorFromLocation(entity.base.location).entities.has(entity.id), state === 'ground')
    assert.equal(Object.hasOwn(entity.map.getTile(12, 13).Food ?? {}, entity.id), state === 'ground')
  }
  const hiddenMove = snapshot([template], [row(template, 'authority:item:1', { state: 'hidden', location: [99, 100] })])
  assert.throws(() => f.prepare(hiddenMove, templates, roster), /hidden pose changed/)
  const move = snapshot(
      [template],
      [row(template, 'authority:item:1', { mapId: 'B', location: [70, 71], offset: [-8, 6], wading: false })],
    ),
    moved = f.prepare(move, templates, roster)
  moved.projection.seal()
  moved.apply()
  assert.equal(f.maps.get('A').getTile(12, 13).Food[entity.id], undefined)
  assert.ok(
    f.maps.get('B').getTile(70, 71).Food[entity.id] === entity,
    'map move installs the exact replica in the destination',
  )
  assert.equal(entity.base.flags.has('Wading'), false)
  assert.equal(moved.projection.changed.has(entity), true)
  moved.rollback()
  assert.ok(entity.map === f.maps.get('A'), 'rollback restores previous public map')
  assert.equal(entity.base.flags.has('Wading'), true)
})

test('initial retained hidden states stay nonspatial while omitted IDs and forged roster aliases reject', async () => {
  const f = await fixture(),
    template = declaration(),
    input = snapshot([template], [row(template)]),
    templates = await api.captureNativeItemTemplates(input),
    before = f.used()
  for (const state of ['hidden', 'destroyed', 'inactive']) {
    const retained = f.prepare(snapshot([template], [row(template, `announced:${state}`, { state })]), templates)
    retained.projection.seal()
    retained.apply()
    const entity = retained.resources.allocations[0].entity
    assert.equal(entity.ground, false)
    assert.equal(entity.scriptOff, true)
    assert.equal(entity.base.flags.has('Off'), true)
    assert.equal(entity.base.flags.has('Destroyed'), state === 'destroyed')
    assert.equal(entity.map.getSectorFromLocation(entity.base.location).entities.has(entity.id), false)
    assert.equal(Object.hasOwn(entity.map.getTile(12, 13).Food ?? {}, entity.id), false)
    assert.ok(
      entity.item === undefined && entity.gold === undefined,
      'initial hidden replica contains no private gameplay state',
    )
    retained.rollback()
    f.assertUsed(before)
  }
  const tx = f.prepare(input, templates)
  tx.projection.seal()
  tx.apply()
  tx.publish()
  assert.throws(
    () => api.stageNativeItems(snapshot([template], []), f.manager, f.maps, templates, tx.projection.roster),
    /known public identity omitted/,
  )
  assert.throws(
    () => api.stageNativeItems(input, f.manager, f.maps, templates, new Map(tx.projection.roster)),
    /unverified retained roster/,
  )
})

test('common registration rollback and resource discard restore exact registries, descriptors and isolated pools', async () => {
  const f = await fixture(),
    template = declaration(),
    input = snapshot([template], [row(template)]),
    templates = await api.captureNativeItemTemplates(input),
    before = f.used(),
    live = f.manager.entities
  const tile = f.maps.get('A').getTile(12, 13),
    sector = f.maps.get('A').getSectorFromLocation({ x: 12, y: 13 }),
    members = sector.entities,
    descriptor = Object.getOwnPropertyDescriptor(tile, 'Food')
  const tx = f.prepare(input, templates),
    identity = tx.projection.roster.get('authority:item:1')
  tx.projection.seal()
  tx.apply()
  assert.throws(() => tx.resources.discard(), /committed replica/)
  tx.projection.preflightRollback()
  tx.registration.preflight()
  tx.projection.rollback()
  assert.throws(() => tx.resources.discard(), /common registration/)
  tx.registration.rollback()
  tx.resources.discard()
  tx.resources.discard()
  assert.ok(f.manager.entities === live, 'rollback restores exact Manager registry')
  assert.ok(sector.entities === members, 'rollback restores exact sector registry')
  assert.deepEqual(Object.getOwnPropertyDescriptor(tile, 'Food'), descriptor)
  f.assertUsed(before)
  assert.equal(f.notices.length, 0)
  assert.throws(
    () => api.stageNativeItems(input, f.manager, f.maps, templates, tx.projection.roster),
    /unverified retained roster/,
  )
  const retry = api.stageNativeItems(input, f.manager, f.maps, templates)
  assert.ok(retry.allocations[0].entity === identity.entity, 'retry exercises the released real Entity pool slot')
  retry.discard()
  f.assertUsed(before)
})

test('sealed candidate and source mutations reject apply before any native placement write', async () => {
  for (const fault of [
    'registry',
    'candidate-sector',
    'candidate-bucket',
    'candidate-flags',
    'visual',
    'components',
    'map',
    'changed',
  ] as const) {
    const f = await fixture(),
      template = declaration(),
      input = snapshot([template], [row(template)]),
      templates = await api.captureNativeItemTemplates(input),
      tx = f.prepare(input, templates)
    const entity = tx.resources.allocations[0].entity,
      sector = f.maps.get('A').getSectorFromLocation({ x: 12, y: 13 }),
      bucket = tx.projection.typeBuckets.get(f.maps.get('A').getTile(12, 13)).get('Food')
    tx.projection.seal()
    tx.registration.apply()
    const restore: (() => void)[] = []
    if (fault === 'registry') {
      tx.registration.entityRegistry.set('invented', entity)
      restore.push(() => tx.registration.entityRegistry.delete('invented'))
    }
    if (fault === 'candidate-sector') {
      tx.projection.sectorEntities.get(sector).set('invented', entity)
      restore.push(() => tx.projection.sectorEntities.get(sector).delete('invented'))
    }
    if (fault === 'candidate-bucket') {
      bucket.invented = entity
      restore.push(() => delete bucket.invented)
    }
    if (fault === 'candidate-flags') {
      const flags = [...tx.projection.roster.values()][0].base.flags._set
      flags.add('Off')
      restore.push(() => flags.delete('Off'))
    }
    if (fault === 'visual') {
      entity.visual.classes.current.resourcePath = 'Original/item/invented'
      restore.push(() => {
        entity.visual.classes.current.resourcePath = 'Original/item/owned-native'
      })
    }
    if (fault === 'components') {
      const original = entity.components
      entity.components = [...original]
      restore.push(() => {
        entity.components = original
      })
    }
    if (fault === 'map') {
      const original = f.maps.get('A')
      f.maps.set('A', { ...original })
      restore.push(() => {
        f.maps.set('A', original)
      })
    }
    if (fault === 'changed') {
      tx.projection.changed.clear()
      restore.push(() => tx.projection.changed.add(entity))
    }
    assert.throws(() => tx.projection.apply(), /superseded/)
    assert.equal(Object.hasOwn(f.maps.get('A').getTile(12, 13).Food ?? {}, entity.id), false)
    assert.equal(entity.base.offset.x, 0)
    for (const undo of restore.reverse()) undo()
    tx.registration.rollback()
    tx.resources.discard()
    assert.equal(f.manager.entities.size, 0)
  }
})

test('rollback preflight rejects in-place committed or detached collection tampering without partial undo', async () => {
  for (const fault of ['flags', 'bucket', 'sector', 'detached-sector', 'registry', 'pose', 'visual'] as const) {
    const f = await fixture(),
      template = declaration(),
      input = snapshot([template], [row(template)]),
      templates = await api.captureNativeItemTemplates(input)
    const sector = f.maps.get('A').getSectorFromLocation({ x: 12, y: 13 }),
      originalSector = sector.entities,
      tx = f.prepare(input, templates),
      entity = tx.resources.allocations[0].entity
    tx.projection.seal()
    tx.apply()
    const committedRegistry = f.manager.entities,
      committedBucket = f.maps.get('A').getTile(12, 13).Food
    const restore: (() => void)[] = []
    if (fault === 'flags') {
      entity.base.flags._set.add('Invented')
      restore.push(() => entity.base.flags._set.delete('Invented'))
    }
    if (fault === 'bucket') {
      committedBucket.invented = entity
      restore.push(() => delete committedBucket.invented)
    }
    if (fault === 'sector') {
      sector.entities.set('invented', entity)
      restore.push(() => sector.entities.delete('invented'))
    }
    if (fault === 'detached-sector') {
      originalSector.set('invented', entity)
      restore.push(() => originalSector.delete('invented'))
    }
    if (fault === 'registry') {
      committedRegistry.set('invented', entity)
      restore.push(() => committedRegistry.delete('invented'))
    }
    if (fault === 'pose') {
      entity.base.location.x = 99
      restore.push(() => {
        entity.base.location.x = 12
      })
    }
    if (fault === 'visual') {
      entity.visual.render.alpha = 0
      restore.push(() => {
        entity.visual.render.alpha = 255
      })
    }
    assert.throws(() => tx.projection.preflightRollback(), /superseded/)
    assert.ok(
      f.manager.entities === committedRegistry && f.maps.get('A').getTile(12, 13).Food === committedBucket,
      'failed preflight changes no committed collection reference',
    )
    assert.equal(entity.ground, true)
    for (const undo of restore.reverse()) undo()
    tx.rollback()
    assert.equal(f.manager.entities.size, 0)
  }
})

test('Ammo bucket tampering refuses apply and rollback before any replica placement changes', async () => {
  const f = await fixture(),
    template = declaration('Ammo', 7058),
    input = snapshot([template], [row(template)]),
    templates = await api.captureNativeItemTemplates(input),
    first = f.prepare(input, templates)
  first.projection.seal()
  first.apply()
  first.publish()
  const tile = f.maps.get('A').getTile(12, 13),
    beforeBucket = tile.Ammo,
    entity = first.projection.roster.get('authority:item:1').entity,
    next = snapshot([template], [row(template, 'authority:item:1', { location: [14, 13] })]),
    tx = f.prepare(next, templates, first.projection.roster)
  tx.projection.seal()
  beforeBucket.invented = entity
  assert.throws(() => tx.projection.apply(), /superseded/)
  assert.equal(entity.base.location.x, 12)
  assert.equal(entity.ground, true)
  assert.equal(tile.Ammo === beforeBucket, true, 'failed apply preserves the current Ammo bucket')
  delete beforeBucket.invented
  tx.apply()
  const target = f.maps.get('A').getTile(14, 13),
    committed = target.Ammo
  committed.invented = entity
  assert.throws(() => tx.projection.preflightRollback(), /superseded/)
  assert.equal(entity.base.location.x, 14)
  assert.equal(target.Ammo === committed, true)
  delete committed.invented
  tx.rollback()
  assert.equal(entity.base.location.x, 12)
  assert.equal(tile.Ammo === beforeBucket, true)
})

test('native Generic and legacy ground movement share one bucket/sector candidate and one reversible commit', async () => {
  const f = await fixture(),
    template = declaration('Generic', 15085),
    legacy = await f.addStatic('legacy', 'legacy-runtime', 'Generic', 15085, true)
  legacy.item.parent = null
  legacy.item.groundTransferSupported = true
  const input = snapshot([template], [row(template, 'native-generic', { location: [9, 10] })]),
    templates = await api.captureNativeItemTemplates(input),
    resources = api.stageNativeItems(input, f.manager, f.maps, templates)
  const registration = f.manager.prepareStagedEntities(resources.allocations),
    native = resources.prepare(registration.entityRegistry, new Map()),
    entity = resources.allocations[0].entity
  const lifecycle = api.prepareItemLifecycleProjection(
    { version: 1, objects: [{ id: 'legacy', mapId: 'A', location: [12, 13], destroyed: false }] },
    [legacy],
    f.maps,
    {
      activeMapId: 'A',
      groundItems: [{ id: 'legacy', mapId: 'A', location: [12, 13], type: 'Generic', prototypeId: 15085 }],
      epoch: 1,
      sectorEntities: native.sectorEntities,
      typeBuckets: native.typeBuckets,
    },
  )
  const sourceTile = f.maps.get('A').getTile(9, 10),
    targetTile = f.maps.get('A').getTile(12, 13),
    original = sourceTile.Generic,
    originalSector = f.maps.get('A').getSectorFromLocation({ x: 9, y: 10 }).entities
  native.seal()
  registration.apply()
  native.apply()
  lifecycle.apply()
  assert.ok(
    sourceTile.Generic[entity.id] === entity,
    'native birth survives legacy removal from the same Generic bucket',
  )
  assert.equal(Object.hasOwn(sourceTile.Generic, legacy.id), false)
  assert.ok(targetTile.Generic[legacy.id] === legacy, 'legacy item reaches its own bucket')
  assert.ok(
    entity.map.getSectorFromLocation(entity.base.location).entities.get(entity.id) === entity,
    'shared sector retains native birth',
  )
  lifecycle.preflightRollback()
  native.preflightRollback()
  registration.preflight()
  lifecycle.rollback()
  native.rollback()
  registration.rollback()
  resources.discard()
  assert.ok(sourceTile.Generic === original, 'rollback restores exact source Generic bucket')
  assert.ok(sourceTile.Generic[legacy.id] === legacy, 'legacy original membership is restored')
  assert.ok(
    f.maps.get('A').getSectorFromLocation({ x: 9, y: 10 }).entities === originalSector,
    'rollback restores exact shared sector',
  )
})

test('managed NPC and legacy item preflight APIs inspect all rollback guards before any writes', async () => {
  const f = await fixture(),
    doc = { Base: { type: 'Npc', prototype: 17001, flags: [], location: [9, 10], offset: [0, 0] }, Npc: { flags: [] } }
  f.documents.set('17001', doc)
  await f.manager.loadPrototype('17001', '17001')
  const npc = await f.manager.newEntity('npc-runtime', structuredClone(doc))
  npc.sourcePath = 'npc'
  npc.map = f.maps.get('A')
  const originalTile = npc.map.getTile(9, 10),
    originalSector = npc.map.getSectorFromLocation(npc.base.location)
  originalTile.Npc = { [npc.id]: npc }
  originalSector.entities.set(npc.id, npc)
  const managed = api.prepareManagedNpcPlacements(
    { version: 1, objects: [{ id: 'npc', mapId: 'B', location: [70, 71] }] },
    [npc],
    f.maps,
  )
  managed.apply()
  const destination = f.maps.get('B').getTile(70, 71),
    bucket = destination.Npc
  bucket.invented = npc
  assert.throws(() => managed.preflightRollback(), /superseded/)
  assert.ok(
    npc.map === f.maps.get('B') && destination.Npc === bucket,
    'managed preflight rejection performs no rollback write',
  )
  delete bucket.invented
  managed.preflightRollback()
  managed.rollback()
  assert.ok(npc.map === f.maps.get('A'), 'managed rollback follows successful preflight')
})
