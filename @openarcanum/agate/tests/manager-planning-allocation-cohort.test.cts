// SPDX-License-Identifier: GPL-3.0-or-later
import type ManagerType from '../dist-types/shared/entity/Manager'
import type * as ManagerModule from '../dist-types/shared/entity/Manager'
import type Entity from '../dist-types/shared/entity/Entity'
import type { RawEntityDocument } from '../dist-types/shared/entity/EntityData'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: typeof ManagerModule, Manager: typeof ManagerType
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    entryPoints: [path.join(root, '@openarcanum/agate/src/shared/entity/Manager.ts')],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
  Manager = api.default
})
const document: RawEntityDocument = {
  Base: { type: 'Generic', prototype: 1001, location: [2, 3], offset: [0, 0], flags: [] },
  Item: { parent: null, invLocation: 0, weight: 1 },
  Generic: {},
}
async function fixture(count = 1) {
  const events = new EventEmitter(),
    manager = new Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile() {
          return structuredClone(document)
        },
      },
    } as unknown as ConstructorParameters<typeof Manager>[0])
  await manager.loadPrototype('1001', 'owned/prototype.json')
  const actors: Entity[] = []
  for (let index = 0; index < count; index++)
    actors.push(await manager.newEntity('owned-' + index, { Base: { prototype: 1001 } }))
  return { manager, actors }
}
function capture(manager: ManagerType) {
  const registry = manager.entities,
    cohort = api.beginManagerPlanningAllocationCohort(manager, registry)
  for (const actor of registry.values())
    api.includeManagerPlanningAllocationCohort(manager, cohort, actor, manager.captureEntityAllocation(actor))
  api.sealManagerPlanningAllocationCohort(manager, cohort)
  return cohort
}
const invalid = /cohort|original.*lease|exact.*registry|private|brand/i

test('planning cohort seals every original lease and rejects copied, foreign, duplicate and incomplete joins', async () => {
  const f = await fixture(2),
    g = await fixture(),
    registry = f.manager.entities,
    cohort = api.beginManagerPlanningAllocationCohort(f.manager, registry),
    first = f.actors[0]!,
    second = f.actors[1]!,
    lease = f.manager.captureEntityAllocation(first)
  let copiedLeaseCalls = 0
  const copied = Object.freeze({
    isCurrent() {
      copiedLeaseCalls++
      throw new Error('copied lease must not execute')
    },
  })
  assert.throws(() => api.assertManagerPlanningAllocationCohort(f.manager, cohort, registry), invalid)
  assert.throws(() => api.includeManagerPlanningAllocationCohort(f.manager, cohort, first, copied), invalid)
  assert.throws(
    () =>
      api.includeManagerPlanningAllocationCohort(
        f.manager,
        cohort,
        g.actors[0]!,
        g.manager.captureEntityAllocation(g.actors[0]!),
      ),
    invalid,
  )
  assert.equal(copiedLeaseCalls, 0)
  api.includeManagerPlanningAllocationCohort(f.manager, cohort, first, lease)
  assert.throws(() => api.includeManagerPlanningAllocationCohort(f.manager, cohort, first, lease), invalid)
  assert.throws(() => api.sealManagerPlanningAllocationCohort(f.manager, cohort), invalid)
  api.includeManagerPlanningAllocationCohort(f.manager, cohort, second, f.manager.captureEntityAllocation(second))
  api.sealManagerPlanningAllocationCohort(f.manager, cohort)
  api.assertManagerPlanningAllocationCohort(f.manager, cohort, registry)
  assert.throws(() => api.includeManagerPlanningAllocationCohort(f.manager, cohort, first, lease), invalid)
  assert.throws(() => api.assertManagerPlanningAllocationCohort(g.manager, cohort, registry), invalid)
  assert.throws(() => api.assertManagerPlanningAllocationCohort(f.manager, cohort, new Map(registry)), invalid)
  assert.throws(() => api.beginManagerPlanningAllocationCohort(f.manager, new Map(registry)), invalid)
  assert.throws(() => api.assertManagerPlanningAllocationCohort(f.manager, { ...cohort }, registry), invalid)
  assert.throws(
    () => api.beginManagerPlanningAllocationCohort(new Proxy(f.manager, {}), registry),
    /private|brand|receiver/i,
  )
  api.disposeManagerPlanningAllocationCohort(g.manager, cohort)
  api.disposeManagerPlanningAllocationCohort(f.manager, { ...cohort })
  api.assertManagerPlanningAllocationCohort(f.manager, cohort, registry)
  api.disposeManagerPlanningAllocationCohort(f.manager, cohort)
  api.disposeManagerPlanningAllocationCohort(f.manager, cohort)
  assert.throws(() => api.assertManagerPlanningAllocationCohort(f.manager, cohort, registry), invalid)
})
test('planning cohort is private lifetime only and seal rechecks exact own DATA membership without getters', async () => {
  const f = await fixture(),
    actor = f.actors[0]!,
    cohort = capture(f.manager),
    registry = f.manager.entities,
    open = api.beginManagerPlanningAllocationCohort(f.manager, registry),
    lease = f.manager.captureEntityAllocation(actor),
    id = Object.getOwnPropertyDescriptor(actor, 'id')!
  api.includeManagerPlanningAllocationCohort(f.manager, open, actor, lease)
  let calls = 0
  Object.defineProperty(actor, 'id', {
    get() {
      calls++
      throw new Error('must not call actor id getter')
    },
    configurable: true,
  })
  try {
    // This cap deliberately supplies no public id/pose/membership approval.
    api.assertManagerPlanningAllocationCohort(f.manager, cohort, registry)
    assert.throws(() => api.sealManagerPlanningAllocationCohort(f.manager, open), invalid)
    assert.equal(calls, 0)
  } finally {
    Object.defineProperty(actor, 'id', id)
  }
  api.sealManagerPlanningAllocationCohort(f.manager, open)
  api.disposeManagerPlanningAllocationCohort(f.manager, open)
  api.disposeManagerPlanningAllocationCohort(f.manager, cohort)
})
test('seal rejects an unknown actual registry Proxy before any descriptor trap', async () => {
  const f = await fixture(),
    actor = f.actors[0]!,
    registry = f.manager.entities,
    cap = api.beginManagerPlanningAllocationCohort(f.manager, registry),
    id = actor.id
  api.includeManagerPlanningAllocationCohort(f.manager, cap, actor, f.manager.captureEntityAllocation(actor))
  let traps = 0
  const proxy = new Proxy(actor, {
    getOwnPropertyDescriptor() {
      traps++
      throw new Error('foreign registry Proxy must not execute')
    },
  })
  ;(registry as typeof registry & Map<string, unknown>).set(id, proxy)
  try {
    assert.throws(() => api.sealManagerPlanningAllocationCohort(f.manager, cap), invalid)
    assert.equal(traps, 0)
  } finally {
    ;(registry as typeof registry & Map<string, unknown>).set(id, actor)
    api.disposeManagerPlanningAllocationCohort(f.manager, cap)
  }
})
test('ordinary removal permanently revokes before pooled object and id reuse', async () => {
  const f = await fixture(),
    actor = f.actors[0]!,
    lease = f.manager.captureEntityAllocation(actor),
    cohort = capture(f.manager)
  f.manager.removeEntity(actor)
  assert.throws(() => api.assertManagerPlanningAllocationCohort(f.manager, cohort, f.manager.entities), invalid)
  const replacement = await f.manager.newEntity('owned-0', { Base: { prototype: 1001 } })
  assert.equal(replacement === actor, true, 'actual pool reused the outer object')
  assert.equal(lease.isCurrent(), false)
  assert.throws(() => api.assertManagerPlanningAllocationCohort(f.manager, cohort, f.manager.entities), invalid)
  const next = api.beginManagerPlanningAllocationCohort(f.manager, f.manager.entities)
  assert.throws(() => api.includeManagerPlanningAllocationCohort(f.manager, next, replacement, lease), invalid)
  api.includeManagerPlanningAllocationCohort(
    f.manager,
    next,
    replacement,
    f.manager.captureEntityAllocation(replacement),
  )
  api.sealManagerPlanningAllocationCohort(f.manager, next)
  api.assertManagerPlanningAllocationCohort(f.manager, next, f.manager.entities)
  api.disposeManagerPlanningAllocationCohort(f.manager, next)
  api.disposeManagerPlanningAllocationCohort(f.manager, cohort)
})
test('unrelated real staged create and dispose do not revoke a complete registered cohort', async () => {
  const f = await fixture(),
    cohort = capture(f.manager),
    registry = f.manager.entities,
    actor = f.actors[0]!
  for (let index = 0; index < 3; index++) {
    const staged = f.manager.stageEntity('outside-' + index, { Base: { prototype: 1001 } })
    assert.equal(staged.entity === actor, false)
    api.assertManagerPlanningAllocationCohort(f.manager, cohort, registry)
    staged.dispose()
    api.assertManagerPlanningAllocationCohort(f.manager, cohort, registry)
  }
  assert.equal(f.manager.entities === registry, true)
  assert.equal(registry.size, 1)
  api.disposeManagerPlanningAllocationCohort(f.manager, cohort)
})
test('early genuine staged stale-field failure retires its token without revoking unrelated registered members', async () => {
  const f = await fixture(2),
    retired = f.actors[1]!,
    lease = f.manager.captureEntityAllocation(retired)
  Object.defineProperty(retired, 'ownedImmutableStaleField', { value: 1, configurable: false })
  f.manager.removeEntity(retired)
  const cap = capture(f.manager),
    used = f.manager.entityPool.totalUsed()
  assert.throws(() => f.manager.stageEntity('stale-stage', { Base: { prototype: 1001 } }), /immutable stale field/)
  assert.equal(lease.isCurrent(), false)
  assert.equal(f.manager.entities.size, 1)
  assert.equal(f.manager.entityPool.totalUsed(), used)
  api.assertManagerPlanningAllocationCohort(f.manager, cap, f.manager.entities)
  api.disposeManagerPlanningAllocationCohort(f.manager, cap)
})
test('real staged registration rollback and publication preserve private tokens until actual disposal', async () => {
  const f = await fixture(),
    before = f.manager.entities,
    original = f.manager.captureEntityAllocation(f.actors[0]!),
    stable = capture(f.manager),
    staged = f.manager.stageEntity('rolled-back-stage', { Base: { prototype: 1001 } }),
    registration = f.manager.prepareStagedEntities([staged])
  registration.preflight()
  registration.apply()
  registration.preflight()
  const installed = f.manager.entities,
    installedCap = capture(f.manager)
  assert.equal(installed === registration.entityRegistry, true)
  assert.equal(original.isCurrent(), true)
  registration.rollback()
  assert.equal(f.manager.entities === before, true)
  assert.equal(original.isCurrent(), true)
  // Both proofs attest tokens only; full public registry proof is independent.
  api.assertManagerPlanningAllocationCohort(f.manager, installedCap, installed)
  api.assertManagerPlanningAllocationCohort(f.manager, stable, before)
  staged.dispose()
  assert.throws(() => api.assertManagerPlanningAllocationCohort(f.manager, installedCap, installed), invalid)
  api.assertManagerPlanningAllocationCohort(f.manager, stable, before)
  const published = f.manager.stageEntity('published-stage', { Base: { prototype: 1001 } }),
    next = f.manager.prepareStagedEntities([published])
  next.apply()
  next.preflight()
  const publishedCap = capture(f.manager),
    publishedRegistry = f.manager.entities
  next.publish()
  api.assertManagerPlanningAllocationCohort(f.manager, publishedCap, publishedRegistry)
  assert.equal(original.isCurrent(), true)
  api.disposeManagerPlanningAllocationCohort(f.manager, publishedCap)
  api.disposeManagerPlanningAllocationCohort(f.manager, installedCap)
  api.disposeManagerPlanningAllocationCohort(f.manager, stable)
})
test('fixed retirement revokes before throwing observers and still finishes terminal cleanup', async () => {
  const f = await fixture(),
    actor = f.actors[0]!,
    cohort = capture(f.manager),
    lease = f.manager.captureFixedEntityAllocation(actor),
    sentinel = new Error('owned removal observer')
  let calls = 0,
    observedRevoked = false
  f.manager.messenger.listenTo(Manager.ENTITY_REMOVE, current => {
    if (current !== actor) return
    calls++
    assert.throws(() => api.assertManagerPlanningAllocationCohort(f.manager, cohort, f.manager.entities), invalid)
    observedRevoked = true
    throw sentinel
  })
  assert.throws(
    () => f.manager.removeEntity(actor),
    error => error === sentinel,
  )
  assert.equal(observedRevoked, true)
  assert.equal(lease.isCurrent(), false)
  assert.equal(f.manager.entities.size, 0)
  f.manager.removeEntity(actor)
  assert.equal(calls, 1)
  assert.throws(() => api.assertManagerPlanningAllocationCohort(f.manager, cohort, f.manager.entities), invalid)
  api.disposeManagerPlanningAllocationCohort(f.manager, cohort)
})
test('failed real creation revokes a cohort captured by its creation observer while preserving other staged churn', async () => {
  const f = await fixture(),
    stable = capture(f.manager),
    sentinel = new Error('owned creation observer')
  let failed: ManagerModule.EntityPlanningAllocationCohort | undefined,
    calls = 0
  f.manager.messenger.listenTo(Manager.ENTITY_CREATED, current => {
    if ((current as Entity).id !== 'will-fail') return
    calls++
    failed = capture(f.manager)
    throw sentinel
  })
  await assert.rejects(f.manager.newEntity('will-fail', { Base: { prototype: 1001 } }), error => error === sentinel)
  assert.equal(calls, 1)
  assert.equal(f.manager.entities.size, 1)
  assert.ok(failed)
  assert.throws(() => api.assertManagerPlanningAllocationCohort(f.manager, failed!, f.manager.entities), invalid)
  // The preexisting cohort never included the failed new allocation.
  api.assertManagerPlanningAllocationCohort(f.manager, stable, f.manager.entities)
  api.disposeManagerPlanningAllocationCohort(f.manager, failed!)
  api.disposeManagerPlanningAllocationCohort(f.manager, stable)
})
test('allocation witness tables and captured wrappers bypass constructor, WeakMap method and public-method hooks', async () => {
  const f = await fixture(),
    NativeWeakMap = WeakMap,
    nativeGet = WeakMap.prototype.get,
    nativeSet = WeakMap.prototype.set,
    nativeDelete = WeakMap.prototype.delete,
    nativeHas = WeakMap.prototype.has,
    nativeApply = Reflect.apply,
    ctorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'WeakMap')!,
    getDescriptor = Object.getOwnPropertyDescriptor(WeakMap.prototype, 'get')!,
    setDescriptor = Object.getOwnPropertyDescriptor(WeakMap.prototype, 'set')!,
    deleteDescriptor = Object.getOwnPropertyDescriptor(WeakMap.prototype, 'delete')!,
    publicDescriptor = Object.getOwnPropertyDescriptor(Manager.prototype, 'beginPlanningAllocationCohort')!,
    leaked: WeakMap<object, unknown>[] = [],
    observed: { key: unknown; value: unknown }[] = []
  let constructed: ManagerType,
    lease: ManagerModule.EntityAllocationLease,
    cohort: ManagerModule.EntityPlanningAllocationCohort,
    methodCalls = 0
  class ForwardWeakMap extends NativeWeakMap<object, unknown> {
    constructor(entries?: readonly (readonly [object, unknown])[] | null) {
      super(entries)
      leaked.push(this)
    }
  }
  try {
    Object.defineProperty(globalThis, 'WeakMap', { ...ctorDescriptor, value: ForwardWeakMap })
    // Other preexisting Manager tables intentionally remain outside this change.
    constructed = new Manager(f.manager.gameEngine)
    Object.defineProperty(NativeWeakMap.prototype, 'get', {
      ...getDescriptor,
      value: function (this: WeakMap<object, unknown>, key: object) {
        methodCalls++
        return nativeApply(nativeGet, this, [key])
      },
    })
    Object.defineProperty(NativeWeakMap.prototype, 'set', {
      ...setDescriptor,
      value: function (this: WeakMap<object, unknown>, key: object, value: unknown) {
        methodCalls++
        observed.push({ key, value })
        return nativeApply(nativeSet, this, [key, value])
      },
    })
    Object.defineProperty(NativeWeakMap.prototype, 'delete', {
      ...deleteDescriptor,
      value: function (this: WeakMap<object, unknown>, key: object) {
        methodCalls++
        return nativeApply(nativeDelete, this, [key])
      },
    })
    Object.defineProperty(Manager.prototype, 'beginPlanningAllocationCohort', {
      ...publicDescriptor,
      value() {
        throw new Error('replaced public method')
      },
    })
    lease = f.manager.captureEntityAllocation(f.actors[0]!)
    cohort = api.beginManagerPlanningAllocationCohort(f.manager, f.manager.entities)
    api.includeManagerPlanningAllocationCohort(f.manager, cohort, f.actors[0]!, lease)
    api.sealManagerPlanningAllocationCohort(f.manager, cohort)
    api.assertManagerPlanningAllocationCohort(f.manager, cohort, f.manager.entities)
    api.disposeManagerPlanningAllocationCohort(f.manager, cohort)
  } finally {
    Object.defineProperty(globalThis, 'WeakMap', ctorDescriptor)
    Object.defineProperty(NativeWeakMap.prototype, 'get', getDescriptor)
    Object.defineProperty(NativeWeakMap.prototype, 'set', setDescriptor)
    Object.defineProperty(NativeWeakMap.prototype, 'delete', deleteDescriptor)
    Object.defineProperty(Manager.prototype, 'beginPlanningAllocationCohort', publicDescriptor)
  }
  assert.equal(methodCalls, 0, 'the finite private witness path never passed its tables to mutable WeakMap methods')
  assert.equal(observed.length, 0)
  await constructed!.loadPrototype('1001', 'owned/prototype.json')
  const created = await constructed!.newEntity('owned-created', { Base: { prototype: 1001 } })
  const original = constructed!.captureEntityAllocation(created),
    cap = capture(constructed!)
  assert.equal(original.isCurrent(), true)
  let actorTables = 0
  for (const map of leaked) {
    assert.equal(
      nativeApply(nativeHas, map, [original]),
      false,
      'original lease evidence map was not leaked by constructor hook',
    )
    assert.equal(nativeApply(nativeHas, map, [cap]), false, 'cohort capability map was not leaked by constructor hook')
    if (!nativeApply(nativeHas, map, [created])) continue
    actorTables++
    const saved = nativeApply(nativeGet, map, [created]) as unknown,
      replacement = {}
    let remainedCurrent: boolean | undefined
    try {
      // An empty native component-acquisition Map is legitimate leaked metadata.
      // Only the real token table can change this genuine lease's lifetime test.
      nativeApply(nativeSet, map, [created, replacement])
      remainedCurrent = original.isCurrent()
    } finally {
      nativeApply(nativeSet, map, [created, saved])
    }
    assert.equal(original.isCurrent(), true, 'the exact saved actor metadata was restored before assertions')
    assert.equal(remainedCurrent, true, 'private allocation token table was not leaked by constructor hook')
  }
  assert.ok(actorTables > 0, 'the forwarding constructor reached actual actor metadata tables')
  api.disposeManagerPlanningAllocationCohort(constructed!, cap)
})
test('bounded cohort admission prunes genuinely disposed observers instead of losing the fixed limit', async () => {
  const f = await fixture(0),
    caps: ManagerModule.EntityPlanningAllocationCohort[] = []
  for (let index = 0; index < 4096; index++)
    caps.push(api.beginManagerPlanningAllocationCohort(f.manager, f.manager.entities))
  assert.throws(() => api.beginManagerPlanningAllocationCohort(f.manager, f.manager.entities), /observer limit/)
  api.disposeManagerPlanningAllocationCohort(f.manager, caps[0]!)
  const next = api.beginManagerPlanningAllocationCohort(f.manager, f.manager.entities)
  api.sealManagerPlanningAllocationCohort(f.manager, next)
  api.assertManagerPlanningAllocationCohort(f.manager, next, f.manager.entities)
  for (const cap of caps) api.disposeManagerPlanningAllocationCohort(f.manager, cap)
  api.disposeManagerPlanningAllocationCohort(f.manager, next)
})
function collected(references: readonly WeakRef<object>[]): boolean {
  return references.every(reference => reference.deref() === undefined)
}
async function collect(references: readonly WeakRef<object>[]): Promise<boolean> {
  const gc = (globalThis as typeof globalThis & { gc?: () => void }).gc!
  for (let index = 0; index < 20; index++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    gc()
    await new Promise<void>(resolve => setImmediate(resolve))
    if (collected(references)) return true
  }
  return false
}
async function abandonedWorld() {
  const f = await fixture(),
    cap = capture(f.manager)
  return { cap, references: [new WeakRef(f.manager), new WeakRef(f.actors[0]!), new WeakRef(f.manager.entities)] }
}
async function abandonedCap(manager: ManagerType) {
  const cap = capture(manager)
  return new WeakRef(cap)
}
test('retained cohort capability does not retain its actual Manager, registry or actor graph', async t => {
  if (typeof (globalThis as typeof globalThis & { gc?: unknown }).gc !== 'function') {
    t.skip('requires real --expose-gc')
    return
  }
  const saved = await abandonedWorld()
  assert.equal(await collect(saved.references), true, 'actual weak world must be collected')
  assert.equal(saved.cap.profile, 'entity-planning-allocation-cohort-v1')
})
test('live Manager keeps only weak cohort observers and prunes a genuinely collected capability', async t => {
  if (typeof (globalThis as typeof globalThis & { gc?: unknown }).gc !== 'function') {
    t.skip('requires real --expose-gc')
    return
  }
  const f = await fixture(),
    reference = await abandonedCap(f.manager)
  assert.equal(
    await collect([reference]),
    true,
    'actual discarded capability must be collected while Manager remains live',
  )
  const cap = capture(f.manager)
  api.assertManagerPlanningAllocationCohort(f.manager, cap, f.manager.entities)
  api.disposeManagerPlanningAllocationCohort(f.manager, cap)
})

async function abandonedRegistry(manager: ManagerType) {
  const cap = capture(manager),
    reference = new WeakRef(manager.entities)
  manager.entities = new Map(manager.entities)
  return { cap, reference }
}
test('expired genuine registry never equals an undefined forged assert argument', async t => {
  if (typeof (globalThis as typeof globalThis & { gc?: unknown }).gc !== 'function') {
    t.skip('requires real --expose-gc')
    return
  }
  const f = await fixture(),
    saved = await abandonedRegistry(f.manager)
  assert.equal(await collect([saved.reference]), true, 'actual replaced registry must be collected')
  assert.throws(
    () =>
      api.assertManagerPlanningAllocationCohort(
        f.manager,
        saved.cap,
        undefined as unknown as ReadonlyMap<string, Entity>,
      ),
    invalid,
  )
  api.disposeManagerPlanningAllocationCohort(f.manager, saved.cap)
})
