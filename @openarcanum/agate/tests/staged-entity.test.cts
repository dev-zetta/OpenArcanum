// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module')
const path = require('node:path') as typeof import('node:path')
let Manager: typeof import('../dist-types/shared/entity/Manager').default
before(async () => {
  const filename = path.resolve(__dirname, '../src/shared/entity/Manager.ts'),
    { build } = await import('esbuild')
  const output = await build({
    entryPoints: [filename],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(filename, module)
  compiled.filename = filename
  compiled.paths = Module._nodeModulePaths(path.dirname(filename))
  compiled._compile(output.outputFiles[0].text, filename)
  Manager = compiled.exports.default
})
async function fixture() {
  const notifications: { kind: string; entity: unknown; component: unknown }[] = [],
    updates: unknown[] = [],
    events = new EventEmitter()
  events.on('Object:Update', entity => updates.push(entity))
  const manager = new Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile() {
        return {
          Base: {
            type: 'Gold',
            prototype: 9076,
            location: [1, 1],
            offset: [0, 0],
            flags: ['Flat', 'NoBlock'],
            nameIndex: 3200,
          },
          Item: { parent: null, invLocation: 0, weight: 1, worth: 1, flags: [] },
          Gold: { quantity: 1, flags: [] },
        }
      },
    },
  } as any)
  await manager.loadPrototype('9076', 'owned-gold-prototype')
  for (const kind of [
    Manager.COMPONENT_ADDED,
    Manager.COMPONENT_REMOVE,
    Manager.ENTITY_CREATED,
    Manager.ENTITY_REMOVE,
  ]) {
    manager.messenger.listenTo(kind, (entity, component) => notifications.push({ kind, entity, component }))
  }
  manager.messenger.resetCounters()
  const used = () => Object.fromEntries(Object.entries(manager.poolStats()).map(([key, value]) => [key, value.used]))
  const baseline = used(),
    map = { world: { events } } as any
  const stage = (id = 'runtime/Gold/1', amount = 5) => {
    const allocation = manager.stageEntity(id, {
      Base: { prototype: 9076, location: [4, 5], flags: ['NoBlock', 'Inventory', 'Dynamic'] },
      Item: { parent: 'owned-pc', invLocation: 3 },
      Gold: { quantity: amount },
    })
    allocation.entity.sourcePath = id
    allocation.entity.map = map
    return allocation
  }
  return { manager, stage, used, baseline, notifications, updates, map }
}

test('staged real Gold inherits its loaded prototype without entering registries, groups, dirty state or events', async () => {
  const f = await fixture(),
    { manager } = f,
    originalGroup = manager.queryComponents(['Gold'])
  const allocation = f.stage(),
    entity = allocation.entity
  assert.equal(entity.manager, manager)
  assert.equal(entity.base.type, 'Gold')
  assert.equal(entity.base.prototype, 9076)
  assert.equal(entity.item!.weight, 1)
  assert.equal(entity.gold!.quantity, 5)
  assert.equal(entity.item!.parent, 'owned-pc')
  assert.equal(entity.components.length, 3)
  assert.equal(entity.gold!.entity, entity)
  assert.equal(manager.entities.size, 0)
  assert.equal(manager.dynamicEntities.size, 0)
  assert.equal(manager.dirtyEntities.size, 0)
  assert.equal(manager.queryComponents(['Gold']), originalGroup)
  assert.deepEqual(originalGroup, [])
  entity.gold!.quantity = 7
  entity.setDirty()
  assert.deepEqual(f.updates, [])
  assert.deepEqual(f.notifications, [])
  assert.equal(manager.messenger.fired, 0)
  assert.equal(manager.dirtyEntities.size, 0)
  assert.equal(f.used().entity, f.baseline.entity + 1)
  allocation.dispose()
  assert.deepEqual(f.used(), f.baseline)
  assert.deepEqual(f.notifications, [])
})

test('one batch registers every real Gold before publication, retains component identity and excludes legacy dynamic entities', async () => {
  const f = await fixture(),
    { manager } = f
  manager.queryComponents(['Gold'])
  manager.queryComponents(['Item', 'Gold'])
  const first = f.stage(),
    second = f.stage('runtime/Gold/2', 8),
    gold = first.entity.gold
  const registration = manager.prepareStagedEntities([first, second])
  assert.deepEqual(f.notifications, [])
  assert.equal(manager.entities.size, 0)
  registration.apply()
  registration.preflight()
  assert.equal(manager.entities.size, 2)
  assert.equal(manager.entities.get(first.entity.id), first.entity)
  assert.deepEqual(manager.queryComponents(['Gold']), [first.entity, second.entity])
  assert.equal(manager.dirtyEntities.size, 2)
  assert.equal(manager.dynamicEntities.size, 0)
  assert.equal(first.entity.gold, gold)
  assert.deepEqual(f.notifications, [])
  manager.messenger.listenTo(Manager.ENTITY_CREATED, () => {
    assert.equal(manager.entities.size, 2)
  })
  registration.publish()
  assert.deepEqual(
    f.notifications.map(row => row.kind),
    [
      Manager.COMPONENT_ADDED,
      Manager.COMPONENT_ADDED,
      Manager.COMPONENT_ADDED,
      Manager.ENTITY_CREATED,
      Manager.COMPONENT_ADDED,
      Manager.COMPONENT_ADDED,
      Manager.COMPONENT_ADDED,
      Manager.ENTITY_CREATED,
    ],
  )
  assert.equal(f.notifications[3].entity, first.entity)
  assert.equal(f.notifications[7].entity, second.entity)
  first.entity.gold!.quantity = 4
  assert.deepEqual(f.updates, [first.entity], 'normal instance updates resume only after publication')
  assert.throws(() => registration.publish(), /once/)
  assert.throws(() => registration.rollback(), /Published/)
  assert.throws(() => first.dispose(), /uncommitted/)
  first.entity.base.flags.add('Destroyed')
  assert.equal(
    manager.entities.get(first.entity.id),
    first.entity,
    'spending is retained state; the factory does not destroy the registered object',
  )
})

test('late participant failure restores exact registries, group arrays and pool counts before any publication', async () => {
  const f = await fixture(),
    { manager } = f,
    originalGroup = manager.queryComponents(['Gold'])
  const original = { entities: manager.entities, dirty: manager.dirtyEntities, dynamic: manager.dynamicEntities }
  const first = f.stage(),
    second = f.stage('runtime/Gold/2'),
    registration = manager.prepareStagedEntities([first, second])
  try {
    registration.apply()
    throw new Error('Late currency participant fault')
  } catch (error) {
    assert.match(String(error), /Late currency/)
    registration.rollback()
  }
  assert.equal(manager.entities, original.entities)
  assert.equal(manager.dynamicEntities, original.dynamic)
  assert.equal(manager.dirtyEntities, original.dirty)
  assert.equal(manager.queryComponents(['Gold']), originalGroup)
  assert.equal(first.entity.systemsDirty, false)
  assert.deepEqual(f.notifications, [])
  assert.deepEqual(f.updates, [])
  registration.rollback()
  assert.throws(() => registration.apply(), /replayed/)
  first.dispose()
  second.dispose()
  assert.deepEqual(f.used(), f.baseline)
  first.dispose()
  second.dispose()
  assert.deepEqual(f.used(), f.baseline, 'disposal is idempotent')
})

test('registration exposes its exact additive candidate registry before applying and guards it against supersession', async () => {
  const f = await fixture(),
    existing = await f.manager.newEntity('existing', { Base: { prototype: 9076 } })
  const original = f.manager.entities,
    allocation = f.stage(),
    registration = f.manager.prepareStagedEntities([allocation])
  const candidate = registration.entityRegistry
  assert.notEqual(candidate, original)
  assert.deepEqual(
    [...candidate],
    [
      ['existing', existing],
      [allocation.entity.id, allocation.entity],
    ],
  )
  assert.deepEqual([...original], [['existing', existing]], 'preflight consumers see births without publishing them')
  registration.preflight()
  registration.apply()
  assert.equal(f.manager.entities, candidate, 'apply installs the exact prepared registry rather than another copy')
  registration.rollback()
  assert.equal(f.manager.entities, original)
  allocation.dispose()

  const other = f.stage('runtime/Gold/2'),
    rejected = f.manager.prepareStagedEntities([other])
  const alteredCandidate = rejected.entityRegistry as Map<string, typeof existing>
  alteredCandidate.set('unexpected', existing)
  assert.throws(() => rejected.preflight(), /superseded/)
  assert.throws(() => rejected.apply(), /superseded/)
  assert.equal(f.manager.entities, original)
  assert.equal(f.manager.entities.has(other.entity.id), false)
  other.dispose()
})

test('staged IDs reject live, reserved and malformed collisions without the legacy rename fallback', async () => {
  const f = await fixture(),
    live = await f.manager.newEntity('live', { Base: { prototype: 9076 } })
  const baseline = f.used(),
    notifications = f.notifications.length,
    staged = f.stage()
  for (const id of ['live', staged.entity.id, '', ' padded ', 'bad\u0000id'])
    assert.throws(() => f.stage(id), /duplicate staged entity ID/)
  assert.equal(f.manager.entities.get('live'), live)
  assert.equal(f.notifications.length, notifications)
  staged.dispose()
  assert.deepEqual(f.used(), baseline)
})

test('invalid prototypes and failed component construction release every uncommitted allocation without events', async () => {
  const f = await fixture(),
    { manager } = f
  for (const raw of [
    {},
    { Base: { prototype: 404 } },
    { Base: { prototype: 9076 }, Item: { parent: null }, Gold: { quantity: 4 }, Npc: { standpointDay: null } },
  ]) {
    assert.throws(() => manager.stageEntity('retry', raw), /prototype|Prototype/)
    assert.equal(manager.entities.size, 0)
    assert.equal(manager.dirtyEntities.size, 0)
    assert.deepEqual(f.notifications, [])
    for (const [name, count] of Object.entries(f.used()))
      assert.equal(count, f.baseline[name] || 0, `${name} pool leaked after a failed setter`)
  }
  const retried = f.stage('retry')
  retried.dispose()
  assert.equal(f.used().entity, f.baseline.entity)
})

test('allocation handles cannot be forged, shared between managers, consumed twice or registered after disposal', async () => {
  const f = await fixture(),
    other = await fixture(),
    one = f.stage(),
    two = other.stage()
  assert.throws(() => f.manager.prepareStagedEntities([one, one]), /batch/)
  assert.throws(() => f.manager.prepareStagedEntities([two]), /allocation/)
  assert.throws(() => f.manager.prepareStagedEntities([{ entity: one.entity, dispose() {} }]), /allocation/)
  const registration = f.manager.prepareStagedEntities([one])
  assert.throws(() => f.manager.prepareStagedEntities([one]), /allocation/)
  assert.throws(() => registration.publish(), /applied/)
  registration.rollback()
  one.dispose()
  assert.throws(() => f.manager.prepareStagedEntities([one]), /allocation/)
  two.dispose()
  assert.deepEqual(f.used(), f.baseline)
  assert.deepEqual(other.used(), other.baseline)
})

test('apply replay preserves the first successful registration and a failed apply cannot be retried', async () => {
  const f = await fixture(),
    allocation = f.stage(),
    registration = f.manager.prepareStagedEntities([allocation])
  registration.apply()
  const registered = f.manager.entities
  assert.throws(() => registration.apply(), /replayed/)
  assert.equal(f.manager.entities, registered)
  assert.equal(f.manager.entities.get(allocation.entity.id), allocation.entity)
  registration.rollback()
  allocation.dispose()
  const rejected = f.stage('runtime/Gold/2'),
    failed = f.manager.prepareStagedEntities([rejected])
  f.manager.queryComponents(['Gold']) // A new group changes the prepared registration batch.
  assert.throws(() => failed.apply(), /superseded/)
  assert.throws(() => failed.apply(), /replayed/)
  assert.equal(f.manager.entities.size, 0)
  rejected.dispose()
  assert.deepEqual(f.used(), f.baseline)
})

test('readonly registration participants fail before any ECS write or capability is consumed', async () => {
  const f = await fixture(),
    one = f.stage(),
    original = f.manager.entities
  Object.defineProperty(f.manager, 'dynamicEntities', {
    value: f.manager.dynamicEntities,
    writable: false,
    configurable: true,
  })
  assert.throws(() => f.manager.prepareStagedEntities([one]), /writable/)
  assert.equal(f.manager.entities, original)
  assert.equal(one.entity.systemsDirty, false)
  assert.deepEqual(f.notifications, [])
  one.dispose()
  assert.deepEqual(f.used(), f.baseline)
})

test('registration rejects changed component identity before publishing any member and disposes actual owned components', async () => {
  const f = await fixture(),
    one = f.stage(),
    two = f.stage('runtime/Gold/2'),
    registration = f.manager.prepareStagedEntities([one, two])
  two.entity.gold = { quantity: 100 } as any
  assert.throws(() => registration.apply(), /identity was superseded/)
  assert.equal(f.manager.entities.size, 0)
  assert.deepEqual(f.notifications, [])
  one.dispose()
  two.dispose()
  assert.deepEqual(f.used(), f.baseline)
})

test('rollback preflights applied and detached registry contents before restoring any batch member', async () => {
  for (const mode of ['applied', 'detached', 'group', 'detached-group', 'group-registry']) {
    const f = await fixture(),
      oldEntities = f.manager.entities,
      oldMembers = f.manager.queryComponents(['Gold']),
      oldGroups = f.manager.groups
    const one = f.stage(),
      two = f.stage('runtime/Gold/2'),
      registration = f.manager.prepareStagedEntities([one, two])
    registration.apply()
    const current = f.manager.entities,
      members = f.manager.queryComponents(['Gold']),
      marker = {} as any
    if (mode === 'applied') (current as typeof current & Map<string, unknown>).set('newer', marker)
    if (mode === 'detached') (oldEntities as typeof oldEntities & Map<string, unknown>).set('newer', marker)
    if (mode === 'group') members.push(marker)
    if (mode === 'detached-group') oldMembers.push(marker)
    if (mode === 'group-registry') f.manager.groups = new Map(oldGroups)
    assert.throws(() => registration.rollback(), /superseded/)
    assert.equal(f.manager.entities, current)
    assert.equal(f.manager.entities.get(one.entity.id), one.entity)
    assert.equal(f.manager.entities.get(two.entity.id), two.entity)
    assert.equal(one.entity.systemsDirty, true)
    assert.deepEqual(f.notifications, [])
    if (mode === 'applied') (current as typeof current & Map<string, unknown>).delete('newer')
    if (mode === 'detached') (oldEntities as typeof oldEntities & Map<string, unknown>).delete('newer')
    if (mode === 'group') members.pop()
    if (mode === 'detached-group') oldMembers.pop()
    if (mode === 'group-registry') f.manager.groups = oldGroups
    registration.rollback()
    one.dispose()
    two.dispose()
    assert.deepEqual(f.used(), f.baseline)
  }
})

test('staged mutation and allocation APIs cannot expose component or tag changes through legacy indexes', async () => {
  const f = await fixture(),
    one = f.stage()
  assert.throws(() => one.entity.addComponent('Gold', { quantity: 2 }), /sealed/)
  assert.throws(() => one.entity.removeComponent('Gold'), /sealed/)
  assert.throws(() => one.entity.addTag('money'), /sealed/)
  assert.throws(() => one.entity.removeTag('money'), /sealed/)
  assert.throws(() => f.manager.removeEntity(one.entity), /unpublished/)
  assert.deepEqual(f.manager.queryTag('money'), [])
  assert.equal(f.manager.groups.size, 0)
  assert.deepEqual(f.notifications, [])
  one.dispose()
  assert.deepEqual(f.used(), f.baseline)
})

test('headless gate rejects staging and registration when legacy systems have been enabled', async () => {
  const f = await fixture(),
    one = f.stage()
  f.manager.gameEngine.options.headless = false
  assert.throws(() => f.stage('blocked'), /headless/)
  assert.throws(() => f.manager.prepareStagedEntities([one]), /headless/)
  f.manager.gameEngine.options.headless = true
  f.manager.systems.set('unreviewed', {} as any)
  assert.throws(() => f.manager.prepareStagedEntities([one]), /headless/)
  f.manager.systems.clear()
  one.dispose()
  assert.deepEqual(f.used(), f.baseline)
})

test('a throwing postcommit observer cannot make published real entities reversible or disposable', async () => {
  const f = await fixture(),
    one = f.stage(),
    registration = f.manager.prepareStagedEntities([one])
  f.manager.messenger.listenTo(Manager.COMPONENT_ADDED, () => {
    throw new Error('Observer fault after commit')
  })
  registration.apply()
  assert.throws(() => registration.publish(), /Observer fault/)
  assert.equal(f.manager.entities.get(one.entity.id), one.entity)
  assert.throws(() => registration.rollback(), /Published/)
  assert.throws(() => registration.publish(), /once/)
  assert.throws(() => one.dispose(), /uncommitted/)
})

test('ordinary map allocation still publishes immediately and retains its historical duplicate ID fallback', async () => {
  const f = await fixture(),
    warning = console.warn,
    warnings: unknown[][] = []
  console.warn = (...args) => {
    warnings.push(args)
  }
  try {
    const one = await f.manager.newEntity('map-guid', { Base: { prototype: 9076 } }),
      two = await f.manager.newEntity('map-guid', { Base: { prototype: 9076 } })
    assert.equal(one.id, 'map-guid')
    assert.equal(two.id, '!map-guid')
    assert.equal(two.sourceId, 'map-guid')
    assert.equal(f.manager.entities.size, 2)
    assert.equal(f.notifications.filter(row => row.kind === Manager.ENTITY_CREATED).length, 2)
    assert.equal(warnings.length, 1)
    f.manager.removeEntity(one)
    f.manager.removeEntity(two)
    assert.deepEqual(f.used(), f.baseline)
  } finally {
    console.warn = warning
  }
})

test('registration ordered map guards reject size key value and order changes in both pre-apply registries', async () => {
  const f = await fixture(),
    first = await f.manager.newEntity('existing-first', { Base: { prototype: 9076 } }),
    second = await f.manager.newEntity('existing-second', { Base: { prototype: 9076 } }),
    original = f.manager.entities,
    allocation = f.stage(),
    registration = f.manager.prepareStagedEntities([allocation]),
    candidate = registration.entityRegistry as typeof original
  f.notifications.length = 0
  f.updates.length = 0
  for (const [label, registry] of [
    ['original', original],
    ['candidate', candidate],
  ] as const) {
    const saved = [...registry]
    for (const mode of ['size', 'key', 'value', 'order'] as const) {
      const [key, value] = saved[0]!
      if (mode === 'size') (registry as typeof registry & Map<string, unknown>).delete(key)
      if (mode === 'key') {
        ;(registry as typeof registry & Map<string, unknown>).delete(key)
        ;(registry as typeof registry & Map<string, unknown>).set(`changed:${key}`, value)
      }
      if (mode === 'value') (registry as typeof registry & Map<string, unknown>).set(key, saved[1]![1])
      if (mode === 'order') {
        ;(registry as typeof registry & Map<string, unknown>).delete(key)
        ;(registry as typeof registry & Map<string, unknown>).set(key, value)
      }
      if (mode !== 'size') assert.equal(registry.size, saved.length, `${label} ${mode} keeps its size`)
      try {
        assert.throws(
          () => f.manager.assertStagedRegistration(registration),
          /collections were superseded/,
          `${label} ${mode} cannot pass a genuine fresh preflight`,
        )
        assert.equal(f.manager.entities === original, true)
        assert.equal(allocation.entity.systemsDirty, false)
        assert.equal(f.notifications.length, 0)
        assert.equal(f.updates.length, 0)
      } finally {
        ;(registry as typeof registry & Map<string, unknown>).clear()
        for (const [id, entity] of saved) (registry as typeof registry & Map<string, unknown>).set(id, entity)
      }
      registration.preflight()
    }
  }
  registration.apply()
  registration.preflight()
  assert.equal(f.manager.entities === candidate, true)
  assert.equal(f.manager.entities.get(allocation.entity.id) === allocation.entity, true)
  registration.rollback()
  assert.equal(f.manager.entities === original, true)
  assert.deepEqual([...original.keys()], ['existing-first', 'existing-second'])
  allocation.dispose()
  f.manager.removeEntity(first)
  f.manager.removeEntity(second)
  assert.deepEqual(f.used(), f.baseline)
})

test('registration ordered map guards recheck installed and detached maps before every applied rollback', async () => {
  const f = await fixture(),
    first = await f.manager.newEntity('existing-first', { Base: { prototype: 9076 } }),
    second = await f.manager.newEntity('existing-second', { Base: { prototype: 9076 } }),
    original = f.manager.entities,
    allocation = f.stage(),
    registration = f.manager.prepareStagedEntities([allocation]),
    candidate = registration.entityRegistry as typeof original
  f.notifications.length = 0
  f.updates.length = 0
  registration.preflight()
  registration.apply()
  for (const [label, registry] of [
    ['detached original', original],
    ['installed candidate', candidate],
  ] as const) {
    const saved = [...registry]
    for (const mode of ['size', 'key', 'value', 'order'] as const) {
      const [key, value] = saved[0]!
      if (mode === 'size') (registry as typeof registry & Map<string, unknown>).delete(key)
      if (mode === 'key') {
        ;(registry as typeof registry & Map<string, unknown>).delete(key)
        ;(registry as typeof registry & Map<string, unknown>).set(`changed:${key}`, value)
      }
      if (mode === 'value') (registry as typeof registry & Map<string, unknown>).set(key, saved[1]![1])
      if (mode === 'order') {
        ;(registry as typeof registry & Map<string, unknown>).delete(key)
        ;(registry as typeof registry & Map<string, unknown>).set(key, value)
      }
      if (mode !== 'size') assert.equal(registry.size, saved.length, `${label} ${mode} keeps its size`)
      try {
        assert.throws(
          () => registration.preflight(),
          /collections were superseded/,
          `${label} ${mode} cannot reuse an earlier preflight`,
        )
        assert.throws(
          () => registration.rollback(),
          /collections were superseded/,
          `${label} ${mode} blocks undo before any collection write`,
        )
        assert.equal(f.manager.entities === candidate, true)
        assert.equal(f.manager.entities.get(allocation.entity.id) === allocation.entity, true)
        assert.equal(allocation.entity.systemsDirty, true)
        assert.equal(f.notifications.length, 0)
        assert.equal(f.updates.length, 0)
      } finally {
        ;(registry as typeof registry & Map<string, unknown>).clear()
        for (const [id, entity] of saved) (registry as typeof registry & Map<string, unknown>).set(id, entity)
      }
      registration.preflight()
    }
  }
  registration.rollback()
  assert.equal(f.manager.entities === original, true)
  assert.deepEqual([...original.keys()], ['existing-first', 'existing-second'])
  assert.equal(f.manager.entities.has(allocation.entity.id), false)
  assert.equal(allocation.entity.systemsDirty, false)
  allocation.dispose()
  f.manager.removeEntity(first)
  f.manager.removeEntity(second)
  assert.deepEqual(f.used(), f.baseline)
})
