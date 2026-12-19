// SPDX-License-Identifier: GPL-3.0-or-later
// Owned public documents and real pooled components. Never compare ECS graphs.
import type { NativeContainerTemplateDocument } from '../dist-types/shared/entity/NativeContainerPresentation'
import type Entity from '../dist-types/shared/entity/Entity'
import type ManagerType from '../dist-types/shared/entity/Manager'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: { Manager: typeof ManagerType; Entity: typeof Entity }
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export {default as Manager} from './shared/entity/Manager'; export {default as Entity} from './shared/entity/Entity';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-manager-native-container.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function document(prototype = 300001): NativeContainerTemplateDocument {
  return {
    Base: {
      type: 'Container',
      prototype,
      flags: ['Dynamic', 'Invulnerable', 'NoBlock'],
      location: [0, 0],
      offset: [0, 0],
      nameIndex: 1200,
      descIndex: 900001,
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
          iso: { x: 1, y: 2, z: 0 },
        },
      },
      render: { flags: [], alpha: 255, color: 0xffffff, scale: 100 },
    },
  }
}
function itemDocument() {
  return {
    Base: { type: 'Food', prototype: 100001, flags: ['Dynamic', 'NoBlock'], location: [0, 0], offset: [0, 0] },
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
  }
}
async function fixture(loaded = false) {
  const events = new EventEmitter(),
    notices: string[] = [],
    updates: unknown[] = [],
    logger = Object.getOwnPropertyDescriptor(globalThis, 'lll')
  Object.defineProperty(globalThis, 'lll', { value: () => {}, configurable: true, writable: true })
  let manager: ManagerType
  try {
    manager = new api.Manager({
      options: { standaloneMode: true },
      events,
      assetLoader: {
        async loadJsonFile() {
          const publicData = document()
          return {
            ...publicData,
            Base: { ...publicData.Base, health: { points: 999999, damage: 7 } },
            Container: {
              flags: ['Locked'],
              keyId: 'private-key',
              inventoryIndex: 1,
              inventorySource: 999,
              inventory: [{ id: 'private-child', slot: 0 }],
              notifyNpc: 'private-npc',
            },
            Item: { parent: 'private-parent', flags: [], weight: 999, worth: 999 },
          }
        },
      },
    } as any)
  } finally {
    if (logger) Object.defineProperty(globalThis, 'lll', logger)
    else Reflect.deleteProperty(globalThis, 'lll')
  }
  if (loaded) await manager.loadPrototype('300001', 'owned-private-container')
  events.on('Object:Update', entity => updates.push(entity))
  for (const kind of [
    api.Manager.COMPONENT_ADDED,
    api.Manager.COMPONENT_REMOVE,
    api.Manager.ENTITY_CREATED,
    api.Manager.ENTITY_REMOVE,
  ]) {
    manager.messenger.listenTo(kind, () => notices.push(kind))
  }
  manager.messenger.resetCounters()
  const used = (): Record<string, number> =>
    Object.fromEntries(Object.entries(manager.poolStats()).map(([name, value]) => [name, value.used]))
  const assertUsed = (expected: Record<string, number>) => {
    const actual = used()
    for (const name of new Set([...Object.keys(expected), ...Object.keys(actual)]))
      assert.equal(actual[name] ?? 0, expected[name] ?? 0, `bounded pool ${name}`)
  }
  const baseline = used(),
    stage = (id = 'public:container:1', value = document()) => {
      const allocation = manager.stageNativeContainerPresentation(id, value)
      allocation.entity.sourcePath = id
      return allocation
    }
  return { manager, notices, updates, used, assertUsed, baseline, stage }
}

test('Container presentation stages real public components without inheriting loaded private gameplay or entering ECS indexes', async () => {
  for (const loaded of [false, true]) {
    const f = await fixture(loaded),
      group = f.manager.queryComponents(['Base', 'Visual']),
      input = document(),
      allocation = f.stage('public:container:1', input),
      entity = allocation.entity
    input.Base.nameIndex = 999999
    input.Visual.classes.current.resourcePath = 'Original/container/caller-mutated'
    assert.equal(entity.authoritativeContainer, true)
    assert.equal(entity.authoritativeItem, undefined)
    assert.equal(entity.authoritativeNpc, undefined)
    assert.equal(entity.base.type, 'Container')
    assert.equal(entity.base.prototype, 300001)
    assert.equal(entity.base.nameIndex, 1200)
    assert.equal(entity.components.map(api.Entity.componentToName).join(','), 'base,visual')
    for (const key of ['container', 'item', 'npc', 'critter', 'gold', 'key', 'keyRing', 'prototype'])
      assert.equal(Reflect.get(entity, key) === undefined, true, key)
    assert.equal(entity.base.health === undefined, true)
    assert.equal(entity.visual!.classes.current.resourcePath, 'Original/container/owned-pile')
    assert.equal(entity.visual!.classes.current.flipped, false)
    assert.equal(entity.visual!.classes.current.originalFlags, 0)
    assert.equal(entity.base.entity === entity && entity.visual!.entity === entity, true)
    assert.equal(f.manager.entities.size, 0)
    assert.equal(f.manager.dynamicEntities.size, 0)
    assert.equal(f.manager.dirtyEntities.size, 0)
    assert.equal(group.length, 0)
    assert.equal(f.manager.queryComponents(['Base', 'Visual']) === group, true)
    entity.setDirty()
    assert.equal(f.notices.length, 0)
    assert.equal(f.updates.length, 0)
    assert.equal(f.manager.dirtyEntities.size, 0)
    allocation.dispose()
    allocation.dispose()
    f.assertUsed(f.baseline)
  }
})

test('Container staging rejects private or malformed wire documents without allocation and does not widen item or authority admission', async () => {
  const f = await fixture(),
    mutations: readonly ((value: NativeContainerTemplateDocument) => void)[] = [
      value => {
        Reflect.set(value, 'Container', { inventory: [{ id: 'private', slot: 0 }] })
      },
      value => {
        Reflect.set(value, 'Item', { parent: 'private' })
      },
      value => {
        Reflect.set(value.Base, 'health', { points: 99 })
      },
      value => {
        value.Base.flags.push('Destroyed')
      },
      value => {
        value.Base.location = [1, 0]
      },
      value => {
        value.Visual.classes.current.rawId = 0x60000000
      },
      value => {
        Reflect.deleteProperty(value.Visual.classes.current, 'flipped')
      },
    ]
  for (const mutate of mutations) {
    const value = document()
    mutate(value)
    assert.throws(() => f.stage('reusable-id', value), /native container presentation/)
    f.assertUsed(f.baseline)
  }
  let getterReads = 0
  const accessor = document()
  Object.defineProperty(accessor, 'Container', {
    enumerable: true,
    get() {
      getterReads++
      throw Error('private getter')
    },
  })
  assert.throws(() => f.stage('reusable-id', accessor), /native container presentation/)
  assert.equal(getterReads, 0)
  assert.throws(() => f.manager.stageNativeItemPresentation('item-capability', document()), /native item/)
  assert.throws(() => f.manager.stageEntity('authority-capability', document()), /headless/)
  const one = f.stage('reusable-id')
  one.dispose()
  f.assertUsed(f.baseline)
  assert.equal(f.notices.length, 0)
})

test('Container presentation requires the standalone Render-only host and exact prototype registry identity', async () => {
  const f = await fixture(),
    allocation = f.stage()
  f.manager.gameEngine.options.headless = true
  assert.throws(() => f.stage('blocked'), /standalone rendering/)
  assert.throws(() => f.manager.prepareStagedEntities([allocation]), /standalone rendering/)
  f.manager.gameEngine.options.headless = false
  f.manager.systems.set('unreviewed', {} as any)
  assert.throws(() => f.manager.prepareStagedEntities([allocation]), /standalone rendering/)
  f.manager.systems.delete('unreviewed')
  allocation.dispose()
  f.assertUsed(f.baseline)
  const other = await fixture(true),
    wrongPrototype = other.manager.prototypes.get('300001')!
  f.manager.prototypes.set('300001', wrongPrototype)
  assert.throws(() => f.stage('foreign-prototype'), /Missing loaded staged prototype/)
  f.manager.prototypes.delete('300001')
  f.assertUsed(f.baseline)
})

test('one Container batch registers shared groups and dirty entries atomically while native Dynamic never enables simulation', async () => {
  const f = await fixture(),
    priorGroup = f.manager.queryComponents(['Base', 'Visual']),
    first = f.stage(),
    second = f.stage('public:container:2')
  const registration = f.manager.prepareStagedEntities([first, second]),
    firstBase = first.entity.base,
    firstVisual = first.entity.visual
  assert.equal(registration.entityRegistry.get(first.entity.id) === first.entity, true)
  assert.equal(f.manager.entities.size, 0)
  registration.apply()
  registration.preflight()
  assert.equal(f.manager.entities === registration.entityRegistry, true)
  assert.equal(f.manager.entities.size, 2)
  const group = f.manager.queryComponents(['Base', 'Visual'])
  assert.equal(group === priorGroup, false)
  assert.equal(group.length, 2)
  assert.equal(group[0] === first.entity && group[1] === second.entity, true)
  assert.equal(f.manager.dirtyEntities.size, 2)
  assert.equal(f.manager.dynamicEntities.size, 0)
  assert.equal(first.entity.base.flags.has('Dynamic'), true)
  assert.equal(first.entity.base === firstBase && first.entity.visual === firstVisual, true)
  assert.equal(first.entity.systemsDirty, true)
  assert.equal(f.notices.length, 0)
  assert.equal(f.updates.length, 0)
  f.manager.messenger.listenTo(api.Manager.ENTITY_CREATED, () => {
    assert.equal(f.manager.entities.size, 2)
    assert.equal(group.length, 2)
  })
  registration.publish()
  assert.equal(f.notices.filter(kind => kind === api.Manager.COMPONENT_ADDED).length, 4)
  assert.equal(f.notices.filter(kind => kind === api.Manager.ENTITY_CREATED).length, 2)
  assert.throws(() => first.dispose(), /uncommitted/)
  assert.throws(() => registration.rollback(), /Published/)
  f.manager.removeEntity(first.entity)
  f.manager.removeEntity(second.entity)
  f.assertUsed(f.baseline)
})

test('late surrounding failure restores exact Container registries, group arrays and pooled allocation ownership', async () => {
  const f = await fixture(),
    group = f.manager.queryComponents(['Base', 'Visual']),
    before = { entities: f.manager.entities, dynamic: f.manager.dynamicEntities, dirty: f.manager.dirtyEntities }
  const allocation = f.stage(),
    base = allocation.entity.base,
    visual = allocation.entity.visual,
    registration = f.manager.prepareStagedEntities([allocation])
  registration.apply()
  registration.rollback()
  assert.equal(
    f.manager.entities === before.entities &&
      f.manager.dynamicEntities === before.dynamic &&
      f.manager.dirtyEntities === before.dirty,
    true,
  )
  assert.equal(f.manager.queryComponents(['Base', 'Visual']) === group, true)
  assert.equal(group.length, 0)
  assert.equal(allocation.entity.base === base && allocation.entity.visual === visual, true)
  assert.equal(allocation.entity.systemsDirty, false)
  assert.equal(f.notices.length, 0)
  assert.equal(f.updates.length, 0)
  allocation.dispose()
  f.assertUsed(f.baseline)
  assert.throws(() => registration.apply(), /replayed/)
})

test('Container registration rejects changed source, marker, component owners and exact list identities before publication', async () => {
  for (const fault of [
    'source-path',
    'source-id',
    'source-component',
    'marker',
    'item-marker',
    'prototype',
    'art',
    'component',
    'component-owner',
    'components',
    'tags',
    'systems',
    'private-component',
    'private-health',
  ] as const) {
    const f = await fixture(),
      allocation = f.stage(),
      entity = allocation.entity,
      registration = f.manager.prepareStagedEntities([allocation])
    if (fault === 'source-path') entity.sourcePath = 'another-source'
    if (fault === 'source-id') entity.sourceId = 'another-alias'
    if (fault === 'source-component') entity.sourceComponent = 'another-source-component'
    if (fault === 'marker') entity.authoritativeContainer = false
    if (fault === 'item-marker') entity.authoritativeItem = true
    if (fault === 'prototype') entity.base.prototype = 300002
    if (fault === 'art') entity.visual!.classes.current.resourcePath = 'Original/container/another-source'
    if (fault === 'component') Reflect.set(entity, 'visual', { entity })
    if (fault === 'component-owner') Reflect.set(entity.visual!, 'entity', {})
    if (fault === 'components') entity.components = [...entity.components]
    if (fault === 'tags') entity.tags = []
    if (fault === 'systems') entity.systems = []
    if (fault === 'private-component') Reflect.set(entity, 'container', { inventory: [] })
    if (fault === 'private-health') Reflect.set(entity.base, 'health', { points: 99 })
    assert.throws(() => registration.apply(), /identity.*superseded/)
    assert.equal(f.manager.entities.size, 0, fault)
    assert.equal(f.notices.length, 0, fault)
    allocation.dispose()
    f.assertUsed(f.baseline)
  }
})

test('applied Container rollback checks detached collections before writing and can proceed only after exact repair', async () => {
  for (const fault of ['live', 'detached', 'group', 'detached-group'] as const) {
    const f = await fixture(),
      priorRegistry = f.manager.entities,
      priorGroup = f.manager.queryComponents(['Base', 'Visual']),
      allocation = f.stage(),
      registration = f.manager.prepareStagedEntities([allocation])
    registration.apply()
    const current = f.manager.entities,
      group = f.manager.queryComponents(['Base', 'Visual'])
    if (fault === 'live') (current as typeof current & Map<string, unknown>).set('unexpected', allocation.entity)
    if (fault === 'detached')
      (priorRegistry as typeof priorRegistry & Map<string, unknown>).set('unexpected', allocation.entity)
    if (fault === 'group') group.push(allocation.entity)
    if (fault === 'detached-group') priorGroup.push(allocation.entity)
    assert.throws(() => registration.rollback(), /superseded/)
    assert.equal(f.manager.entities === current, true)
    assert.equal(current.get(allocation.entity.id) === allocation.entity, true)
    if (fault === 'live') (current as typeof current & Map<string, unknown>).delete('unexpected')
    if (fault === 'detached') (priorRegistry as typeof priorRegistry & Map<string, unknown>).delete('unexpected')
    if (fault === 'group') group.pop()
    if (fault === 'detached-group') priorGroup.pop()
    registration.rollback()
    allocation.dispose()
    f.assertUsed(f.baseline)
    assert.equal(f.notices.length, 0)
  }
})

test('postcommit Container observer failure cannot reopen rollback, retirement or allocation disposal', async () => {
  const f = await fixture(),
    allocation = f.stage(),
    registration = f.manager.prepareStagedEntities([allocation])
  f.manager.messenger.listenTo(api.Manager.COMPONENT_ADDED, () => {
    throw Error('owned observer fault')
  })
  registration.apply()
  assert.throws(() => registration.publish(), /owned observer fault/)
  assert.equal(f.manager.entities.get(allocation.entity.id) === allocation.entity, true)
  assert.throws(() => registration.rollback(), /Published/)
  assert.throws(() => registration.publish(), /once/)
  assert.throws(() => registration.retirement!.retire(), /unpublished/)
  assert.throws(() => allocation.dispose(), /uncommitted/)
})

test('failed Visual construction releases the actual Base and Entity and pooled reuse clears all presentation kinds', async () => {
  const f = await fixture(),
    add = f.manager.addComponentToEntity,
    own = Object.getOwnPropertyDescriptor(f.manager, 'addComponentToEntity')
  let failedEntity: Entity | undefined, failedBase: Entity['base'] | undefined
  // A fault after acquiring a real Base exercises constructor unwind, rather
  // than relying on a wire rejection that occurs before any pool allocation.
  Object.defineProperty(f.manager, 'addComponentToEntity', {
    configurable: true,
    writable: true,
    value: (...args: Parameters<ManagerType['addComponentToEntity']>) => {
      if (api.Entity.componentToName(args[1]) === 'visual') {
        failedEntity = args[0]
        failedBase = args[0].base
        throw Error('owned Visual construction fault')
      }
      return Reflect.apply(add, f.manager, args)
    },
  })
  try {
    assert.throws(() => f.stage('retry'), /Visual construction fault/)
  } finally {
    if (own) Object.defineProperty(f.manager, 'addComponentToEntity', own)
    else Reflect.deleteProperty(f.manager, 'addComponentToEntity')
  }
  assert.ok(failedEntity && failedBase)
  f.assertUsed(f.baseline)
  assert.equal(f.notices.length, 0)
  failedEntity.authoritativeNpc = true
  failedEntity.authoritativeItem = true
  failedEntity.sourceId = 'retired-source'
  Reflect.set(failedEntity, 'map', { privateRetiredMap: true })
  Reflect.set(failedBase, 'health', { points: 999 })
  const retry = f.stage('retry')
  assert.equal(
    retry.entity === failedEntity && retry.entity.base === failedBase,
    true,
    'retry uses the actual released pool slots',
  )
  assert.equal(retry.entity.authoritativeContainer, true)
  assert.equal(retry.entity.authoritativeNpc, undefined)
  assert.equal(retry.entity.authoritativeItem, undefined)
  assert.equal(Object.hasOwn(retry.entity, 'sourceId'), false)
  assert.equal(Object.hasOwn(retry.entity, 'map'), false)
  assert.equal(retry.entity.base.health === undefined, true)
  retry.dispose()
  const item = f.manager.stageNativeItemPresentation('owned-item', itemDocument())
  assert.equal(item.entity === failedEntity, true)
  assert.equal(item.entity.authoritativeItem, true)
  assert.equal(item.entity.authoritativeContainer, undefined)
  item.dispose()
  f.assertUsed(f.baseline)
})

test('Container allocation handles cannot authorize foreign, forged, duplicate or already disposed entities', async () => {
  const f = await fixture(),
    other = await fixture(),
    one = f.stage(),
    foreign = other.stage()
  assert.throws(() => f.manager.prepareStagedEntities([one, one]), /batch/)
  assert.throws(() => f.manager.prepareStagedEntities([foreign]), /allocation/)
  assert.throws(() => f.manager.prepareStagedEntities([{ entity: one.entity, dispose() {} }]), /allocation/)
  const registration = f.manager.prepareStagedEntities([one])
  assert.throws(() => f.manager.prepareStagedEntities([one]), /allocation/)
  assert.throws(() => registration.retirement!.retire(), /applied unpublished/)
  registration.rollback()
  one.dispose()
  assert.throws(() => f.manager.prepareStagedEntities([one]), /allocation/)
  const reused = f.stage()
  assert.equal(reused.entity === one.entity, true, 'the stale handle refers to a reused Entity slot')
  one.dispose()
  assert.equal(f.used().entity, f.baseline.entity! + 1, 'stale disposal cannot release the new owner')
  const retry = f.manager.prepareStagedEntities([reused])
  retry.apply()
  retry.rollback()
  reused.dispose()
  foreign.dispose()
  f.assertUsed(f.baseline)
  other.assertUsed(other.baseline)
})

test('terminal Container retirement removes only its unpublished batch while newer published and staged allocations survive', async () => {
  const f = await fixture(),
    originalGroup = f.manager.queryComponents(['Base', 'Visual']),
    one = f.stage(),
    registration = f.manager.prepareStagedEntities([one])
  registration.apply()
  const detachedRegistry = f.manager.entities,
    detachedGroup = f.manager.queryComponents(['Base', 'Visual'])
  const two = f.stage('unrelated-published'),
    second = f.manager.prepareStagedEntities([two])
  second.apply()
  second.publish()
  const reserved = f.stage('unrelated-reserved'),
    current = f.manager.entities,
    currentGroup = f.manager.queryComponents(['Base', 'Visual'])
  assert.throws(() => registration.rollback(), /superseded/)
  const beforeNotices = f.notices.length
  registration.retirement!.preflight()
  registration.retirement!.retire()
  assert.equal(f.manager.entities === current, true)
  assert.equal(current.has(one.entity.id), false)
  assert.equal(detachedRegistry.has(one.entity.id), false)
  assert.equal(detachedGroup.includes(one.entity), false)
  assert.equal(originalGroup.includes(one.entity), false)
  assert.equal(current.get(two.entity.id) === two.entity, true)
  assert.equal(currentGroup.length, 1)
  assert.equal(currentGroup[0] === two.entity, true)
  assert.equal(f.manager.dirtyEntities.has(two.entity.id), true)
  assert.equal(f.manager.dynamicEntities.size, 0)
  assert.equal(f.notices.length, beforeNotices)
  const third = f.manager.prepareStagedEntities([reserved])
  third.apply()
  third.rollback()
  reserved.dispose()
  assert.equal(current.get(two.entity.id) === two.entity, true)
  assert.equal(two.entity.authoritativeContainer, true)
  assert.throws(() => registration.retirement!.retire(), /unpublished/)
  one.dispose()
  f.manager.removeEntity(two.entity)
  f.assertUsed(f.baseline)
})

test('Container disposal releases its owned components even after a rejected reference replacement without releasing another allocation', async () => {
  const f = await fixture(),
    one = f.stage(),
    two = f.stage('unrelated-owner'),
    secondVisual = two.entity.visual,
    registration = f.manager.prepareStagedEntities([one])
  one.entity.visual = secondVisual
  assert.throws(() => registration.apply(), /identity.*superseded/)
  one.dispose()
  assert.equal(two.entity.visual === secondVisual, true)
  assert.equal(secondVisual!.entity === two.entity, true)
  assert.equal(f.used().entity, f.baseline.entity! + 1)
  assert.equal(f.used()['presentation:visual'], 1)
  const second = f.manager.prepareStagedEntities([two])
  second.apply()
  second.rollback()
  two.dispose()
  f.assertUsed(f.baseline)
})
