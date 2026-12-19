// SPDX-License-Identifier: GPL-3.0-or-later
// Membership stamps are not installed-state, World, Source or allocation approval.
// Manager cases use a real GameEngine and real pools/registrations. Only document
// loading and its core EventEmitter are fixture IO; no World capability is mocked.
import type * as RegistryApi from '../src/shared/entity/OwnedRegistryGeneration'
import type ManagerType from '../dist-types/shared/entity/Manager'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type TestManager = ManagerType & {
  enableAuthorityRegistry(): void
  clearEntities(): void
  readonly registryRevision: number
}
let api: typeof RegistryApi & {
  Manager: typeof ManagerType
  captureAuthorityRosterVersion: typeof import('../src/server/authority/AuthorityRosterVersion').captureAuthorityRosterVersion
  GameEngine: new (core: unknown, options: Record<string, unknown>) => object
}
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build, stop } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export * from './entity/OwnedRegistryGeneration'; export {default as Manager} from './entity/Manager'; export {default as GameEngine} from './GameEngine'; export {captureAuthorityRosterVersion} from '../server/authority/AuthorityRosterVersion'",
        resolveDir: path.join(root, '@openarcanum/agate/src/shared'),
        sourcefile: 'owned-registry-test-api.ts',
      },
      bundle: true,
      write: false,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  stop()
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const keys = (map: ReadonlyMap<string, unknown>) => [...map.keys()].join('|')
async function requireCollected(weak: WeakRef<object>): Promise<void> {
  const gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
  assert.equal(typeof gc, 'function', 'Run this named GC case with --expose-gc; collection proof is not skipped')
  let cleared = false
  for (let cycle = 0; cycle < 20; cycle++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    gc!()
    await new Promise<void>(resolve => setImmediate(resolve))
    if (weak.deref() === undefined) {
      cleared = true
      break
    }
  }
  assert.equal(cleared, true, 'opaque capture must not retain its target across twenty bounded GC jobs')
}
async function fixture() {
  const events = new EventEmitter(),
    engine = new api.GameEngine(
      {
        eventEmitter: events,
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
      },
      { headless: true },
    ),
    manager = new api.Manager(engine as ConstructorParameters<typeof ManagerType>[0]) as TestManager
  await manager.loadPrototype('9076', 'owned-registry/gold-prototype')
  let notifications = 0
  for (const kind of [
    api.Manager.COMPONENT_ADDED,
    api.Manager.COMPONENT_REMOVE,
    api.Manager.ENTITY_CREATED,
    api.Manager.ENTITY_REMOVE,
  ])
    manager.messenger.listenTo(kind, () => {
      notifications++
    })
  const stage = (id: string) => {
    const allocation = manager.stageEntity(id, {
      Base: { prototype: 9076, location: [4, 5], flags: ['NoBlock', 'Inventory', 'Dynamic'] },
      Item: { parent: 'owned-pc', invLocation: 3 },
      Gold: { quantity: 5 },
    })
    allocation.entity.sourcePath = id
    return allocation
  }
  return {
    manager,
    engine,
    stage,
    baseline: manager.poolStats().entity!.used,
    notifications: () => notifications,
    used: () => manager.poolStats().entity!.used,
  }
}

test('owned registry views preserve ordered identity and never expose mutable Map backing', () => {
  const first = {},
    replacement = {},
    last = {},
    input = new Map<string, object>([
      ['10', first],
      ['2', last],
    ]),
    view = api.createOwnedRegistryGeneration(input)
  input.set('10', replacement)
  input.set('later', first)
  assert.equal(keys(view), '10|2')
  assert.equal(view.size, 2)
  assert.equal(view.get('10') === first, true)
  assert.equal(view.get('2') === last, true)
  assert.equal(view instanceof Map, false)
  assert.equal(Object.getPrototypeOf(view), null)
  assert.equal(Object.isFrozen(view), true)
  for (const name of ['get', 'has', 'keys', 'values', 'entries', 'forEach', Symbol.iterator]) {
    const d = Object.getOwnPropertyDescriptor(view, name)!
    assert.equal(typeof d.value, 'function')
    assert.equal(d.writable, false)
    assert.equal(d.configurable, false)
    assert.equal(
      Reflect.set(view, name, () => undefined),
      false,
    )
    assert.throws(() => Object.defineProperty(view, name, { value: () => undefined }), TypeError)
  }
  for (const mutate of [
    () => Map.prototype.set.call(view, 'x', first),
    () => Map.prototype.delete.call(view, '10'),
    () => Map.prototype.clear.call(view),
  ])
    assert.throws(mutate, TypeError)
  const receiver = { n: 0 }
  let count = 0,
    nested = 0
  view.forEach(function (this: typeof receiver, value, key, third) {
    assert.equal(this === receiver, true)
    assert.equal(third === view, true)
    assert.equal(value === view.get(key), true)
    assert.throws(() => Map.prototype.set.call(third, 'leak', value), TypeError)
    count++
    if (count === 1)
      third.forEach((_v, _k, same) => {
        assert.equal(same === view, true)
        nested++
      })
  }, receiver)
  assert.equal(count, 2)
  assert.equal(nested, 2)
  assert.equal(view.has('leak'), false)
  const projection = api.copyOwnedRegistryGenerationEntries(view)
  assert.equal(Object.isFrozen(projection), true)
  assert.equal(Object.isFrozen(projection[0]), true)
  assert.equal(projection[0]![1] === first, true)
  assert.throws(() => Reflect.apply(view.get, {}, ['10']), /Genuine/)
  const duplicate = api.createOwnedRegistryGeneration<string, object>([
    ['b', first],
    ['a', last],
    ['b', replacement],
  ])
  assert.equal(keys(duplicate), 'b|a')
  assert.equal(duplicate.get('b') === replacement, true)
})

test('registry adapters and membership stamps distinguish exact generations without inspecting unknown objects', () => {
  const actor = {},
    view = api.createOwnedRegistryGeneration<string, object>([['actor', actor]]),
    copy = api.createOwnedRegistryGeneration(view),
    stamp = api.captureOwnedRegistryGeneration(view)!
  assert.equal(api.readOwnedRegistryGenerationMetadata(view)!.stamp === stamp, true)
  assert.equal(api.captureOwnedRegistryGeneration(view) === stamp, true)
  api.assertOwnedRegistryGeneration(stamp, view)
  assert.throws(() => api.assertOwnedRegistryGeneration(stamp, copy), /stamp differs/)
  assert.equal(api.registryMapGet(view, 'actor') === actor, true)
  assert.equal(api.registryMapSize(view), 1)
  assert.equal(api.registryMapEntries(view).next().value![0], 'actor')
  assert.equal(api.registryMapValues(view).next().value === actor, true)
  let calls = 0
  api.registryMapForEach(view, (value, key, third) => {
    assert.equal(value === actor, true)
    assert.equal(key, 'actor')
    assert.equal(third === view, true)
    calls++
  })
  assert.equal(calls, 1)
  const native = new Map([['actor', actor]])
  assert.equal(api.registryMapGet(native, 'actor') === actor, true)
  assert.equal(api.registryMapSize(native), 1)
  assert.equal(api.registryMapEntries(native).next().value![0], 'actor')
  assert.equal(api.registryMapValues(native).next().value === actor, true)
  api.registryMapForEach(native, (_value, _key, third) => assert.equal(third === native, true))
  let traps = 0
  const unknown = new Proxy(view, {
    get() {
      traps++
      throw Error('get')
    },
    getOwnPropertyDescriptor() {
      traps++
      throw Error('descriptor')
    },
    getPrototypeOf() {
      traps++
      throw Error('prototype')
    },
  })
  assert.equal(api.readOwnedRegistryGenerationMetadata(unknown), null)
  assert.equal(api.captureOwnedRegistryGeneration(unknown), null)
  assert.throws(() => api.assertOwnedRegistryGeneration(stamp, unknown), /stamp differs/)
  assert.throws(() => api.registryMapSize(unknown), TypeError)
  assert.equal(traps, 0)
  api.assertOwnedRegistryGeneration(stamp, view)
})

test('native generation copies replace one entry without consulting caller iteration or changing its position', () => {
  const input = new Map([
    ['first', 1],
    ['second', 2],
  ])
  Object.defineProperty(input, Symbol.iterator, {
    value() {
      throw Error('caller iterator')
    },
  })
  Object.defineProperty(input, 'forEach', {
    value() {
      throw Error('caller forEach')
    },
  })
  const first = api.copyOwnedRegistryGeneration(input),
    updated = api.copyOwnedRegistryGeneration(first, ['first', 3]),
    appended = api.copyOwnedRegistryGeneration(updated, ['third', 4])
  assert.deepEqual(
    [...first],
    [
      ['first', 1],
      ['second', 2],
    ],
  )
  assert.deepEqual(
    [...updated],
    [
      ['first', 3],
      ['second', 2],
    ],
  )
  assert.deepEqual(
    [...appended],
    [
      ['first', 3],
      ['second', 2],
      ['third', 4],
    ],
  )
  assert.throws(
    () => api.assertOwnedRegistryGeneration(api.captureOwnedRegistryGeneration(first)!, updated),
    /stamp differs/,
  )
})

test('owned property slots seal public writes and restore exact historical membership with a monotonic revision', () => {
  const old = api.createOwnedRegistryGeneration<string, object>([['old', {}]]),
    next = api.createOwnedRegistryGeneration<string, object>([['new', {}]]),
    holder = { entities: old },
    writer = api.installOwnedRegistryProperty(holder, 'entities', old),
    stamp = api.captureOwnedRegistryGeneration(old)!,
    capture = api.captureOwnedRegistryProperty(holder, 'entities')!
  const d = Object.getOwnPropertyDescriptor(holder, 'entities')!
  assert.equal(typeof d.get, 'function')
  assert.equal(d.set, undefined)
  assert.equal(d.configurable, false)
  assert.equal(d.enumerable, true)
  assert.equal(Object.isFrozen(writer), true)
  assert.equal(writer.revision, 0)
  assert.equal(writer.get() === old, true)
  assert.equal(holder.entities === old, true)
  assert.equal(api.readOwnedRegistryProperty(holder, 'entities') === old, true)
  assert.equal(Reflect.set(holder, 'entities', next), false)
  assert.throws(() => {
    'use strict'
    holder.entities = next
  }, TypeError)
  assert.throws(() => Object.defineProperty(holder, 'entities', { value: next }), TypeError)
  assert.throws(() => Reflect.apply(d.get!, {}, []), /Foreign/)
  api.assertOwnedRegistryProperty(capture, holder, 'entities')
  writer.install(next)
  assert.equal(holder.entities === next, true)
  assert.equal(writer.revision, 1)
  assert.equal(keys(holder.entities), 'new')
  assert.throws(() => api.assertOwnedRegistryProperty(capture, holder, 'entities'), /generation differs/)
  api.assertOwnedRegistryGeneration(stamp, old)
  assert.equal(keys(old), 'old', 'a historical generation keeps membership, not a current-installation verdict')
  writer.install(old)
  assert.equal(writer.revision, 2)
  assert.equal(holder.entities === old, true)
  api.assertOwnedRegistryProperty(capture, holder, 'entities')
  writer.install(old)
  assert.equal(writer.revision, 3, 'same-view installation still advances the writer revision')
  let getters = 0,
    traps = 0
  const custom = Object.defineProperty({}, 'entities', {
      get() {
        getters++
        return old
      },
    }),
    proxy = new Proxy(holder, {
      getOwnPropertyDescriptor() {
        traps++
        throw Error('descriptor')
      },
    })
  assert.equal(api.readOwnedRegistryProperty(custom, 'entities'), null)
  assert.equal(api.captureOwnedRegistryProperty(custom, 'entities'), null)
  assert.equal(api.readOwnedRegistryProperty(proxy, 'entities'), null)
  assert.equal(api.captureOwnedRegistryProperty(proxy, 'entities'), null)
  assert.equal(getters, 0)
  assert.equal(traps, 0)
  assert.throws(() => writer.install(new Map() as never), /Genuine/)
  assert.equal(writer.revision, 3)
  assert.equal(holder.entities === old, true)
})

test('retained registry captures writers and getters leave unreachable owners views and values collectible', async () => {
  const make = () => {
      const actor = { owner: null as object | null },
        view = api.createOwnedRegistryGeneration([['actor', actor]] as const),
        holder = { entities: view },
        writer = api.installOwnedRegistryProperty(holder, 'entities', view)
      actor.owner = holder
      const getter = Object.getOwnPropertyDescriptor(holder, 'entities')!.get!
      assert.equal(Reflect.apply(getter, holder, []) === view, true)
      return {
        stamp: api.captureOwnedRegistryGeneration(view)!,
        metadata: api.readOwnedRegistryGenerationMetadata(view)!,
        property: api.captureOwnedRegistryProperty(holder, 'entities')!,
        writer,
        getter,
        owner: new WeakRef(holder),
        view: new WeakRef(view),
        actor: new WeakRef(actor),
      }
    },
    retained = make()
  await requireCollected(retained.owner)
  await requireCollected(retained.view)
  await requireCollected(retained.actor)
  assert.equal(retained.metadata.stamp === retained.stamp, true)
  assert.equal(retained.metadata.size, 1)
  assert.throws(() => retained.writer.get(), /expired/)
  assert.throws(() => Reflect.apply(retained.getter, {}, []), /Foreign/)
  assert.throws(
    () => api.assertOwnedRegistryGeneration(retained.stamp, api.createOwnedRegistryGeneration([])),
    /stamp differs/,
  )
  assert.throws(() => api.assertOwnedRegistryProperty(retained.property, {}, 'entities'), /stamp differs/)
})

test('real sealed Manager registrations retain exact before candidate and child rollback lifetimes', async () => {
  const f = await fixture(),
    m = f.manager,
    existing = await m.newEntity('existing', { Base: { prototype: 9076 } }),
    native = m.entities
  assert.equal(m.gameEngine === f.engine, true)
  assert.equal(f.engine instanceof api.GameEngine, true)
  assert.equal(native instanceof Map, true)
  m.enableAuthorityRegistry()
  const before = m.entities,
    stamp = api.captureOwnedRegistryGeneration(before)!,
    initialRevision = m.registryRevision
  const roster = api.captureAuthorityRosterVersion(m)!
  roster.assertCurrent(m)
  assert.equal(before instanceof Map, false)
  assert.equal(before.get('existing') === existing, true)
  assert.equal(keys(before), 'existing')
  m.enableAuthorityRegistry()
  assert.equal(m.entities === before, true)
  assert.equal(m.registryRevision, initialRevision)
  const first = f.stage('runtime/Gold/parent'),
    parent = m.prepareStagedEntities([first]),
    candidate = parent.entityRegistry,
    notifications = f.notifications()
  assert.equal(api.readOwnedRegistryGenerationMetadata(candidate)!.size, 2)
  assert.equal(keys(candidate), 'existing|runtime/Gold/parent')
  assert.equal(m.entities === before, true)
  assert.equal(candidate.get(first.entity.id) === first.entity, true)
  assert.throws(() => Map.prototype.set.call(candidate, 'intruder', existing), TypeError)
  m.assertStagedRegistrationLifetime(parent, candidate, 'before')
  assert.throws(() => m.assertStagedRegistrationLifetime(parent, candidate, 'installed'), /lifetime/)
  parent.apply()
  const parentLease = m.captureEntityAllocation(first.entity)
  assert.equal(m.entities === candidate, true)
  assert.equal(m.registryRevision, initialRevision + 1)
  assert.equal(parentLease.isCurrent(), true)
  assert.equal(m.isEntityAllocationLeaseCallbackFree(first.entity, parentLease), true)
  m.assertStagedRegistrationLifetime(parent, candidate, 'installed')
  assert.equal(f.notifications(), notifications)
  const child = f.stage('runtime/Gold/child'),
    nested = m.prepareStagedEntities([child]),
    childView = nested.entityRegistry
  nested.apply()
  assert.equal(m.entities === childView, true)
  assert.equal(m.registryRevision, initialRevision + 2)
  assert.equal(keys(m.entities), 'existing|runtime/Gold/parent|runtime/Gold/child')
  assert.equal(parentLease.isCurrent(), true)
  assert.equal(m.isEntityAllocationLeaseCallbackFree(first.entity, parentLease), true)
  assert.throws(() => m.assertStagedRegistrationLifetime(parent, candidate, 'installed'), /lifetime/)
  nested.rollback()
  assert.equal(m.entities === candidate, true)
  assert.equal(m.registryRevision, initialRevision + 3)
  m.assertStagedRegistrationLifetime(parent, candidate, 'installed')
  assert.throws(() => m.assertStagedRegistrationLifetime(nested, childView, 'installed'), /lifetime/)
  assert.throws(() => nested.apply(), /replayed/)
  child.dispose()
  parent.preflight()
  parent.rollback()
  assert.equal(m.entities === before, true)
  assert.equal(m.registryRevision, initialRevision + 4)
  assert.equal(parentLease.isCurrent(), false)
  assert.throws(() => roster.assertCurrent(m), /roster changed/)
  api.captureAuthorityRosterVersion(m)!.assertCurrent(m)
  assert.equal(m.isEntityAllocationLeaseCallbackFree(first.entity, parentLease), false)
  assert.equal(
    candidate.get(first.entity.id) === first.entity,
    true,
    'detached immutable membership does not revive a registered lease',
  )
  api.assertOwnedRegistryGeneration(stamp, before)
  assert.throws(() => m.assertStagedRegistrationLifetime(parent, candidate, 'before'), /lifetime/)
  assert.throws(() => parent.apply(), /replayed/)
  parent.rollback()
  first.dispose()
  m.removeEntity(existing)
  assert.equal(m.entities.size, 0)
  assert.equal(f.used(), f.baseline)
})

test('sealed Manager publication and pooled reuse do not revive closed registrations or old allocation leases', async () => {
  const f = await fixture(),
    m = f.manager
  m.enableAuthorityRegistry()
  const first = f.stage('runtime/Gold/aba'),
    registration = m.prepareStagedEntities([first])
  registration.apply()
  const actor = first.entity,
    oldLease = m.captureEntityAllocation(actor),
    oldView = m.entities,
    stamp = api.captureOwnedRegistryGeneration(oldView)!
  registration.rollback()
  first.dispose()
  assert.equal(oldLease.isCurrent(), false)
  const retry = f.stage('runtime/Gold/aba'),
    committed = m.prepareStagedEntities([retry])
  assert.equal(retry.entity === actor, true, 'the actual Manager pool reuses the same entity object')
  assert.equal(oldLease.isCurrent(), false)
  assert.throws(() => m.captureEntityAllocation(retry.entity), /not registered/)
  committed.apply()
  const fresh = m.captureEntityAllocation(retry.entity)
  assert.equal(fresh.isCurrent(), true)
  assert.equal(oldLease.isCurrent(), false)
  committed.publish()
  assert.equal(f.notifications(), 4)
  assert.throws(() => committed.rollback(), /Published/)
  assert.throws(() => committed.publish(), /once/)
  assert.throws(() => retry.dispose(), /uncommitted/)
  assert.throws(() => m.assertStagedRegistrationLifetime(committed, committed.entityRegistry, 'installed'), /lifetime/)
  api.assertOwnedRegistryGeneration(stamp, oldView)
  const revision = m.registryRevision
  m.removeEntity(retry.entity)
  assert.equal(m.entities.size, 0)
  assert.equal(m.registryRevision, revision + 1)
  assert.equal(fresh.isCurrent(), false)
  assert.equal(oldLease.isCurrent(), false)
  assert.equal(f.used(), f.baseline)
  const empty = m.entities
  m.clearEntities()
  assert.equal(m.entities === empty, false)
  assert.equal(m.entities.size, 0)
  assert.equal(m.registryRevision, revision + 2)
})

test('owned entry projection bypasses inherited numeric setters without changing ordered identity', () => {
  const actor = {},
    view = api.createOwnedRegistryGeneration([['actor', actor]] as const),
    define = Object.defineProperty,
    previous = Object.getOwnPropertyDescriptor(Array.prototype, '0')
  let calls = 0,
    projection: readonly (readonly [string, object])[] | undefined
  try {
    define(Array.prototype, '0', {
      configurable: true,
      set() {
        calls++
      },
    })
    projection = api.copyOwnedRegistryGenerationEntries(view)
  } finally {
    if (previous) define(Array.prototype, '0', previous)
    else Reflect.deleteProperty(Array.prototype, '0')
  }
  assert.equal(calls, 0)
  assert.equal(projection!.length, 1)
  assert.equal(projection![0]![0], 'actor')
  assert.equal(projection![0]![1] === actor, true)
  assert.equal(Object.isFrozen(projection), true)
  assert.equal(Object.isFrozen(projection![0]), true)
})

test('sealed Manager apply failure restores the owned registry despite an independent reverse descriptor failure', async () => {
  const f = await fixture(),
    m = f.manager
  m.enableAuthorityRegistry()
  const before = m.entities,
    revision = m.registryRevision,
    one = f.stage('runtime/Gold/failure-one'),
    two = f.stage('runtime/Gold/failure-two'),
    registration = m.prepareStagedEntities([one, two]),
    candidate = registration.entityRegistry,
    define = Object.defineProperty,
    primary = new Error('owned registry forward descriptor fault'),
    cleanup = new Error('owned registry reverse descriptor fault')
  let forward = 0,
    reverse = 0,
    observedCandidate = false,
    thrown: unknown
  try {
    Object.defineProperty = ((owner: object, key: PropertyKey, descriptor: PropertyDescriptor) => {
      if (owner === two.entity && key === 'systemsDirty' && descriptor.value === true) {
        forward++
        observedCandidate = m.entities === candidate
        throw primary
      }
      if (owner === one.entity && key === 'systemsDirty' && descriptor.value === false) {
        reverse++
        throw cleanup
      }
      return define(owner, key, descriptor)
    }) as typeof Object.defineProperty
    try {
      registration.apply()
    } catch (error) {
      thrown = error
    }
  } finally {
    Object.defineProperty = define
  }
  // These oracles precede disposal or any direct actor/registry repair.
  assert.equal(forward, 1)
  assert.equal(reverse, 1)
  assert.equal(observedCandidate, true)
  assert.equal(m.entities === before, true)
  assert.equal(m.registryRevision, revision + 2)
  assert.equal(m.entities.size, 0)
  assert.equal(f.notifications(), 0)
  const contains = (error: unknown, needle: unknown, depth = 0): boolean =>
    error === needle ||
    (depth < 4 && error instanceof AggregateError && error.errors.some(item => contains(item, needle, depth + 1)))
  assert.equal(contains(thrown, primary), true)
  assert.equal(contains(thrown, cleanup), true)
  assert.throws(() => m.readNativeRegistration(registration, candidate), /phase|registry/)
  assert.throws(() => m.assertStagedRegistrationLifetime(registration, candidate, 'before'), /lifetime/)
  assert.throws(() => m.assertStagedRegistrationLifetime(registration, candidate, 'installed'), /lifetime/)
  assert.throws(() => registration.preflight(), /finished/)
  assert.throws(() => registration.apply(), /replayed/)
  one.dispose()
  two.dispose()
  assert.equal(f.used(), f.baseline)
  const retry = f.stage('runtime/Gold/failure-one'),
    fresh = m.prepareStagedEntities([retry])
  fresh.apply()
  fresh.rollback()
  retry.dispose()
  assert.equal(m.entities === before, true)
  assert.equal(m.registryRevision, revision + 4)
  assert.equal(f.used(), f.baseline)
})

test('sealed Manager rollback restores membership after a reverse descriptor failure and poisons the failed lifetime', async () => {
  const f = await fixture(),
    m = f.manager
  m.enableAuthorityRegistry()
  const before = m.entities,
    revision = m.registryRevision,
    dynamic = m.dynamicEntities,
    dirty = m.dirtyEntities,
    one = f.stage('runtime/Gold/rollback-one'),
    two = f.stage('runtime/Gold/rollback-two'),
    registration = m.prepareStagedEntities([one, two]),
    candidate = registration.entityRegistry,
    define = Object.defineProperty,
    failure = new Error('owned registry explicit rollback descriptor fault')
  registration.apply()
  const lease = m.captureEntityAllocation(one.entity)
  let failed = 0,
    later = 0,
    caught = false,
    thrown: unknown
  try {
    Object.defineProperty = ((owner: object, key: PropertyKey, descriptor: PropertyDescriptor) => {
      if (owner === two.entity && key === 'systemsDirty' && descriptor.value === false) {
        failed++
        throw failure
      }
      if (owner === one.entity && key === 'systemsDirty' && descriptor.value === false) later++
      return define(owner, key, descriptor)
    }) as typeof Object.defineProperty
    try {
      registration.rollback()
    } catch (error) {
      caught = true
      thrown = error
    }
  } finally {
    Object.defineProperty = define
  }
  // Observe the actual failed rollback before any disposal or repair.
  assert.equal(caught, true)
  assert.equal(thrown === failure, true)
  assert.equal(failed, 1)
  assert.equal(later, 1)
  assert.equal(m.entities === before, true)
  assert.equal(m.registryRevision, revision + 2)
  assert.equal(m.entities.size, 0)
  assert.equal(m.dynamicEntities === dynamic, true)
  assert.equal(m.dirtyEntities === dirty, true)
  assert.equal(lease.isCurrent(), false)
  assert.equal(f.notifications(), 0)
  assert.throws(() => m.readNativeRegistration(registration, candidate), /phase|registry/)
  assert.throws(() => m.assertStagedRegistrationLifetime(registration, candidate, 'before'), /lifetime/)
  assert.throws(() => m.assertStagedRegistrationLifetime(registration, candidate, 'installed'), /lifetime/)
  assert.throws(() => registration.apply(), /replayed/)
  assert.throws(() => registration.publish())
  assert.throws(() => registration.preflight())
  assert.throws(() => registration.rollback())
  // The poisoned receipt deliberately remains unrecoverable; no public disposal
  // is claimed for its applied records after a component repair has failed.
})
