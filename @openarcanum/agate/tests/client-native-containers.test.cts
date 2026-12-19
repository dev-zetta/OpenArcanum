// SPDX-License-Identifier: GPL-3.0-or-later
// Real pooled Manager; owned documents only. No renderer/retail acceptance.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module'),
  path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as Manager} from './shared/entity/Manager'; export {default as Entity} from './shared/entity/Entity';
    export * from './client/ClientNativeContainers'; export * from './client/ClientNativeItems';
    export {nativeContainerTemplateDeclaration} from './server/authority/AuthorityNativeContainerPublication';
    export {nativeItemTemplateDeclaration} from './server/authority/AuthorityNativeItemPublication';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-client-native-containers.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const source = () => ({
  Base: { type: 'Container', prototype: 300001, flags: ['NoBlock'], location: [0, 0], offset: [0, 0], nameIndex: 1200 },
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
})
const itemSource = () => ({
  Base: { type: 'Food', prototype: 100001, flags: ['NoBlock'], location: [0, 0], offset: [0, 0] },
  Visual: {
    classes: {
      current: {
        type: 'Item',
        artIdentityVersion: 1,
        resourcePath: 'Original/item/owned-food',
        rawId: 0x60000000,
        stage: 'North',
        frame: 0,
      },
    },
    render: { flags: [] },
  },
})
const row = (template: any, id = 'authority:container:1', change: any = {}) => ({
  id,
  prototypeId: template.prototypeId,
  templateHash: template.templateHash,
  mapId: 'A',
  location: [12, 13],
  offset: [7, -4],
  wading: true,
  state: 'visible',
  ...change,
})
const snapshot = (templates: any[], objects: any[]) => ({ version: 1, templates, objects })
async function fixture() {
  const events = new EventEmitter(),
    notices: string[] = [],
    documents = new Map<string, any>(),
    logger = Object.getOwnPropertyDescriptor(globalThis, 'lll')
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
    const tiles = new Map(),
      sectors = new Map(),
      map: any = {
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
  for (const kind of [api.Manager.COMPONENT_ADDED, api.Manager.ENTITY_CREATED, api.Manager.ENTITY_REMOVE])
    manager.messenger.listenTo(kind, () => notices.push(kind))
  const used = (): Record<string, number> =>
    Object.fromEntries(Object.entries(manager.poolStats()).map(([key, value]: any) => [key, value.used]))
  const assertUsed = (expected: Record<string, number>) => {
    const actual = used()
    for (const key of new Set([...Object.keys(actual), ...Object.keys(expected)]))
      assert.equal(actual[key] ?? 0, expected[key] ?? 0, `bounded pool ${key}`)
  }
  const prepare = (input: any, templates: any, previous?: any) => {
    const resources = api.stageNativeContainers(input, manager, maps, templates, previous)
    const registration = resources.allocations.length ? manager.prepareStagedEntities(resources.allocations) : undefined
    const projection = resources.prepare(registration?.entityRegistry ?? manager.entities, new Map())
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
  return { manager, maps, documents, notices, used, assertUsed, prepare }
}

test('Container template capture verifies canonical hashes before allocation and rejects forged or mutated catalog Maps', async () => {
  const f = await fixture(),
    template = api.nativeContainerTemplateDeclaration(source()),
    input = snapshot([template], [row(template)]),
    before = f.used()
  const bad = structuredClone(input)
  bad.templates[0].templateHash = '0'.repeat(64)
  bad.objects[0].templateHash = '0'.repeat(64)
  await assert.rejects(api.captureNativeContainerTemplates(bad), /hash differs/)
  const privateInput = structuredClone(input)
  privateInput.templates[0].document.Container = { inventory: [] }
  await assert.rejects(api.captureNativeContainerTemplates(privateInput), /presentation/)
  const templates = await api.captureNativeContainerTemplates(input)
  assert.equal(Object.isFrozen(templates.get(template.templateHash).document.Visual.classes.current), true)
  assert.throws(() => api.stageNativeContainers(input, f.manager, f.maps, new Map(templates)), /unverified template/)
  templates.clear()
  assert.throws(() => api.stageNativeContainers(input, f.manager, f.maps, templates), /unverified template/)
  f.assertUsed(before)
  assert.equal(f.notices.length, 0)
  const resources = api.stageNativeContainers(snapshot([], []), f.manager, f.maps, api.emptyNativeContainerTemplates())
  assert.equal(resources.allocations.length, 0)
  resources.discard()
})

test('Container replicas use only owned Base/Visual allocations and never inherit a loaded Container inventory', async () => {
  const f = await fixture(),
    raw = source(),
    template = api.nativeContainerTemplateDeclaration(raw)
  f.documents.set('300001', {
    ...raw,
    Base: { ...raw.Base, health: { points: 987654321 } },
    Container: { inventory: [{ id: 'private', slot: 0 }], inventoryIndex: 1, flags: [] },
  })
  await f.manager.loadPrototype('300001', '300001')
  // Prototype component loading publishes its own notifications; the replica
  // must remain unpublished through staging and placement independently.
  const noticesBeforeReplica = f.notices.length
  const input = snapshot([template], [row(template)]),
    templates = await api.captureNativeContainerTemplates(input),
    tx = f.prepare(input, templates)
  assert.equal(f.manager.entities.size, 0)
  assert.equal(tx.resources.allocations.length, 1)
  assert.equal(f.notices.length, noticesBeforeReplica)
  tx.projection.seal()
  tx.apply()
  const entity = tx.projection.roster.get('authority:container:1').entity
  assert.equal(tx.projection.roster.get(entity.id).owned, true)
  assert.equal(entity.authoritativeContainer, true)
  assert.equal(entity.authoritativeItem, undefined)
  assert.equal(entity.components.map(api.Entity.componentToName).join(','), 'base,visual')
  for (const key of ['container', 'item', 'key', 'keyRing', 'gold', 'npc', 'critter', 'prototype'])
    assert.equal(Reflect.get(entity, key) === undefined, true, key)
  assert.equal(entity.base.health === undefined, true)
  assert.equal(entity.ground, true)
  assert.equal(entity.base.flags.has('Wading'), true)
  assert.equal(f.maps.get('A').getTile(12, 13).Container[entity.id] === entity, true)
  assert.equal(f.maps.get('A').getSectorFromLocation(entity.base.location).entities.get(entity.id) === entity, true)
  assert.equal(f.manager.dynamicEntities.has(entity.id), false)
  assert.equal(f.notices.length, noticesBeforeReplica)
  tx.publish()
  assert.equal(f.notices.length, noticesBeforeReplica + 3)
})

test('fixed source Containers are never adopted even when their public document would match exactly', async () => {
  const f = await fixture(),
    raw = source()
  f.documents.set('300001', { ...raw, Container: { flags: [], inventory: [], inventoryIndex: 0 } })
  await f.manager.loadPrototype('300001', '300001')
  const fixed = await f.manager.newEntity('fixed-runtime', raw)
  fixed.sourcePath = 'fixed-source'
  const template = api.nativeContainerTemplateDeclaration(raw),
    input = snapshot([template], [row(template, 'fixed-source')]),
    templates = await api.captureNativeContainerTemplates(input),
    before = f.used()
  assert.throws(() => api.stageNativeContainers(input, f.manager, f.maps, templates), /fixed source Container adoption/)
  assert.equal(f.manager.entities.get(fixed.id) === fixed, true)
  assert.equal(fixed.authoritativeContainer, undefined)
  f.assertUsed(before)
})

test('Container retained visible, hidden, destroyed and inactive states preserve identity and remove all hidden spatial membership', async () => {
  const f = await fixture(),
    template = api.nativeContainerTemplateDeclaration(source()),
    first = snapshot([template], [row(template)]),
    templates = await api.captureNativeContainerTemplates(first)
  let tx = f.prepare(first, templates)
  tx.projection.seal()
  tx.apply()
  tx.publish()
  const entity = tx.projection.roster.get('authority:container:1').entity
  let roster = tx.projection.roster
  for (const state of ['hidden', 'destroyed', 'inactive', 'visible']) {
    tx = f.prepare(snapshot([template], [row(template, entity.id, { state })]), templates, roster)
    tx.projection.seal()
    tx.apply()
    tx.publish()
    roster = tx.projection.roster
    assert.equal(roster.get(entity.id).entity === entity, true)
    assert.equal(entity.ground, state === 'visible')
    assert.equal(entity.scriptOff, state !== 'visible')
    assert.equal(entity.base.flags.has('Off'), state !== 'visible')
    assert.equal(entity.base.flags.has('Destroyed'), state === 'destroyed')
    assert.equal(
      f.maps.get('A').getSectorFromLocation(entity.base.location).entities.has(entity.id),
      state === 'visible',
    )
    assert.equal(Object.hasOwn(f.maps.get('A').getTile(12, 13).Container, entity.id), state === 'visible')
  }
  assert.throws(
    () =>
      f.prepare(
        snapshot([template], [row(template, entity.id, { state: 'hidden', location: [20, 21] })]),
        templates,
        roster,
      ),
    /hidden pose changed/,
  )
  const move = f.prepare(
    snapshot(
      [template],
      [row(template, entity.id, { mapId: 'B', location: [70, 71], offset: [-5, 4], wading: false })],
    ),
    templates,
    roster,
  )
  move.projection.seal()
  move.apply()
  assert.equal(entity.map === f.maps.get('B'), true)
  assert.equal(f.maps.get('A').getTile(12, 13).Container[entity.id], undefined)
  move.rollback()
  assert.equal(entity.map === f.maps.get('A'), true)
  assert.equal(entity.base.offset.x, 7)
})

test('an already accepted hidden first physical replica has no initial spatial presence while omitted or forged roster identities reject', async () => {
  const f = await fixture(),
    template = api.nativeContainerTemplateDeclaration(source()),
    input = snapshot([template], [row(template, 'accepted-before-world-load', { state: 'hidden' })]),
    templates = await api.captureNativeContainerTemplates(input),
    before = f.used()
  const tx = f.prepare(input, templates)
  tx.projection.seal()
  tx.apply()
  const entity = tx.resources.allocations[0].entity
  assert.equal(entity.ground, false)
  assert.equal(entity.scriptOff, true)
  assert.equal(f.maps.get('A').getSectorFromLocation(entity.base.location).entities.has(entity.id), false)
  tx.rollback()
  f.assertUsed(before)
  const visible = f.prepare(snapshot([template], [row(template)]), templates)
  visible.projection.seal()
  visible.apply()
  visible.publish()
  assert.throws(
    () => api.stageNativeContainers(snapshot([template], []), f.manager, f.maps, templates, visible.projection.roster),
    /identity omitted/,
  )
  assert.throws(
    () =>
      api.stageNativeContainers(
        snapshot([template], [row(template)]),
        f.manager,
        f.maps,
        templates,
        new Map(visible.projection.roster),
      ),
    /unverified retained roster/,
  )
})

test('Item and Container projections compose one registration and exact shared sector/type candidates', async () => {
  const f = await fixture(),
    item = api.nativeItemTemplateDeclaration(itemSource()),
    pile = api.nativeContainerTemplateDeclaration(source())
  const itemInput = snapshot([item], [{ ...row(item, 'owned-food'), state: 'ground' }]),
    pileInput = snapshot([pile], [row(pile)]),
    itemTemplates = await api.captureNativeItemTemplates(itemInput),
    pileTemplates = await api.captureNativeContainerTemplates(pileInput)
  const itemResources = api.stageNativeItems(itemInput, f.manager, f.maps, itemTemplates),
    pileResources = api.stageNativeContainers(pileInput, f.manager, f.maps, pileTemplates),
    registration = f.manager.prepareStagedEntities([...itemResources.allocations, ...pileResources.allocations]),
    items = itemResources.prepare(registration.entityRegistry, new Map()),
    piles = pileResources.prepare(registration.entityRegistry, items.sectorEntities, items.typeBuckets)
  const tile = f.maps.get('A').getTile(12, 13),
    itemBucket = items.typeBuckets.get(tile).get('Food')
  assert.equal(piles.typeBuckets.get(tile).get('Food') === itemBucket, true)
  const sector = f.maps.get('A').getSectorFromLocation({ x: 12, y: 13 })
  assert.equal(piles.sectorEntities.get(sector) === items.sectorEntities.get(sector), true)
  piles.seal()
  items.seal()
  registration.apply()
  items.apply()
  piles.apply()
  assert.equal(sector.entities.size, 2)
  assert.equal(tile.Food['owned-food'] === itemResources.allocations[0].entity, true)
  assert.equal(tile.Container['authority:container:1'] === pileResources.allocations[0].entity, true)
  assert.equal(f.notices.length, 0)
  piles.preflightRollback()
  items.preflightRollback()
  registration.preflight()
  piles.rollback()
  items.rollback()
  registration.rollback()
  pileResources.discard()
  itemResources.discard()
  assert.equal(f.manager.entities.size, 0)
  assert.equal(Object.hasOwn(tile, 'Food'), false)
  assert.equal(Object.hasOwn(tile, 'Container'), false)
})

test('Container late failure restores exact Manager, bucket and sector references and permits actual pool reuse', async () => {
  const f = await fixture(),
    template = api.nativeContainerTemplateDeclaration(source()),
    input = snapshot([template], [row(template)]),
    templates = await api.captureNativeContainerTemplates(input),
    before = f.used(),
    registry = f.manager.entities
  const tile = f.maps.get('A').getTile(12, 13),
    sector = f.maps.get('A').getSectorFromLocation({ x: 12, y: 13 }),
    members = sector.entities,
    descriptor = Object.getOwnPropertyDescriptor(tile, 'Container')
  const tx = f.prepare(input, templates),
    entity = tx.resources.allocations[0].entity
  tx.projection.seal()
  tx.apply()
  assert.throws(() => tx.resources.discard(), /committed replica/)
  tx.rollback()
  assert.equal(f.manager.entities === registry && sector.entities === members, true)
  assert.equal(Object.getOwnPropertyDescriptor(tile, 'Container') === descriptor, true)
  f.assertUsed(before)
  assert.equal(f.notices.length, 0)
  const retry = f.prepare(input, templates)
  assert.equal(retry.resources.allocations[0].entity === entity, true)
  retry.resources.discard()
  f.assertUsed(before)
})

test('Container candidate identity and collection edits fail before placement writes and cannot authorize replacement components', async () => {
  for (const mode of [
    'registry',
    'sector',
    'bucket',
    'flags',
    'components',
    'marker',
    'visual',
    'maps',
    'roster',
  ] as const) {
    const f = await fixture(),
      template = api.nativeContainerTemplateDeclaration(source()),
      input = snapshot([template], [row(template)]),
      templates = await api.captureNativeContainerTemplates(input),
      tx = f.prepare(input, templates),
      entity = tx.resources.allocations[0].entity
    tx.projection.seal()
    tx.registration.apply()
    const repairs: (() => void)[] = [],
      sector = f.maps.get('A').getSectorFromLocation({ x: 12, y: 13 })
    if (mode === 'registry') {
      tx.registration.entityRegistry.set('extra', entity)
      repairs.push(() => tx.registration.entityRegistry.delete('extra'))
    }
    if (mode === 'sector') {
      tx.projection.sectorEntities.get(sector).set('extra', entity)
      repairs.push(() => tx.projection.sectorEntities.get(sector).delete('extra'))
    }
    if (mode === 'bucket') {
      const bucket = tx.projection.typeBuckets.get(f.maps.get('A').getTile(12, 13)).get('Container')
      bucket.extra = entity
      repairs.push(() => delete bucket.extra)
    }
    if (mode === 'flags') {
      const flags = entity.base.flags._set
      flags.add('Off')
      repairs.push(() => flags.delete('Off'))
    }
    if (mode === 'components') {
      const before = entity.components
      entity.components = [...before]
      repairs.push(() => {
        entity.components = before
      })
    }
    if (mode === 'marker') {
      entity.authoritativeContainer = false
      repairs.push(() => {
        entity.authoritativeContainer = true
      })
    }
    if (mode === 'visual') {
      entity.visual.classes.current.resourcePath = 'Original/container/invented'
      repairs.push(() => {
        entity.visual.classes.current.resourcePath = 'Original/container/owned-pile'
      })
    }
    if (mode === 'maps') {
      const before = f.maps.get('A')
      f.maps.set('A', { ...before })
      repairs.push(() => {
        f.maps.set('A', before)
      })
    }
    if (mode === 'roster') {
      const before = tx.projection.roster.get(entity.id)
      tx.projection.roster.set(entity.id, { ...before })
      repairs.push(() => tx.projection.roster.set(entity.id, before))
    }
    assert.throws(() => tx.projection.apply(), /superseded/)
    assert.equal(Object.hasOwn(f.maps.get('A').getTile(12, 13), 'Container'), false, mode)
    for (const repair of repairs.reverse()) repair()
    tx.registration.rollback()
    tx.resources.discard()
    assert.equal(f.manager.entities.size, 0)
  }
})

test('Container resource discard respects common registration ownership and published replicas cannot be disposed as pending allocations', async () => {
  const f = await fixture(),
    template = api.nativeContainerTemplateDeclaration(source()),
    input = snapshot([template], [row(template)]),
    templates = await api.captureNativeContainerTemplates(input)
  const pending = f.prepare(input, templates)
  pending.registration.apply()
  assert.throws(() => pending.resources.discard(), /common registration/)
  pending.registration.rollback()
  pending.resources.discard()
  pending.resources.discard()
  const next = f.prepare(input, templates)
  next.projection.seal()
  next.apply()
  next.publish()
  assert.throws(() => next.projection.preflightRollback(), /published/)
  assert.throws(() => next.resources.discard(), /committed replica/)
  assert.throws(() => next.registration.retirement.retire(), /unpublished/)
})
