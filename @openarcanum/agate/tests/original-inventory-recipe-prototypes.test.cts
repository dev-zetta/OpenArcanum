// SPDX-License-Identifier: GPL-3.0-or-later
// Real Manager/Prototype with loader-branded authored PRO/MES/ART bytes.
// This fixture grants no admission to a retail source world.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalInventoryRecipesFixture } =
  require('./fixtures/original-inventory-recipes.cts') as import('./fixtures/original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as initializeOriginalInventoryRecipePrototypes} from './server/authority/OriginalInventoryRecipePrototypes';
    export * from './server/authority/OriginalInventoryRecipeContent';
    export {originalCanonicalPrototypeSourceDocumentIdentity} from './server/authority/OriginalInventoryRecipePrototypes';
    export {default as Manager} from './shared/entity/Manager';
    export {default as Prototype} from './shared/entity/Prototype';
    export {default as Components} from './shared/entity/components';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-native-recipe-prototypes.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
interface Options {
  missing?: readonly number[]
  omit?: readonly number[]
  raw?(id: number, raw: any): void
}
async function fixture(options: Options = {}) {
  const source = originalInventoryRecipesFixture(api),
    catalog = await source.load(),
    documents = new Map<string, unknown>()
  for (const template of catalog.templates) {
    if (options.missing?.includes(template.prototypeId)) continue
    const raw: any = structuredClone(template.sourceRaw)
    if (options.omit?.includes(template.prototypeId)) {
      delete raw.Base.location
      delete raw.Item.parent
    }
    options.raw?.(template.prototypeId, raw)
    documents.set(String(template.prototypeId), raw)
  }
  const notifications: string[] = [],
    manager = new api.Manager({
      options: { headless: true },
      events: new EventEmitter(),
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents.get(id))
        },
      },
    })
  for (const id of documents.keys()) await manager.loadPrototype(id, id)
  for (const kind of [api.Manager.COMPONENT_ADDED, api.Manager.ENTITY_CREATED, api.Manager.ENTITY_REMOVE])
    manager.messenger.listenTo(kind, () => notifications.push(kind))
  const pools = () =>
    Object.fromEntries(Object.entries(manager.poolStats()).map(([name, value]: [string, any]) => [name, value.used]))
  return { source, catalog, manager, documents, notifications, pools }
}
const allIds = (): number[] => [...Array.from({ length: 35 }, (_, index) => 10077 + index), 14082, 14083, 15085, 15086]

test('only a branded captured catalog and a headless real Manager initialize native prototypes', async () => {
  const f = await fixture(),
    registry = f.manager.prototypes,
    pools = f.pools()
  assert.throws(
    () => api.initializeOriginalInventoryRecipePrototypes(f.manager, structuredClone(f.catalog)),
    /uncaptured|content/,
  )
  assert.throws(() => api.initializeOriginalInventoryRecipePrototypes({ ...f.manager }, f.catalog), /Manager|headless/)
  f.manager.systems.set('legacy', {})
  assert.throws(() => api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog), /Manager|headless/)
  f.manager.systems.clear()
  assert.ok(f.manager.prototypes === registry, 'rejected initialization leaves the exact prototype registry')
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
})

test('all missing canonical prototypes materialize from native bytes without real pool, query or event writes', async () => {
  const f = await fixture({ missing: allIds() }),
    registry = f.manager.prototypes,
    pools = f.pools(),
    group = f.manager.queryComponents([api.Components.Item]),
    fired = f.manager.messenger.fired
  const initialized = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog)
  assert.equal(initialized.contentIdentity, f.catalog.identity)
  assert.deepEqual(initialized.installed, allIds())
  assert.deepEqual(initialized.normalized, [])
  assert.ok(f.manager.prototypes !== registry, 'all canonical prototypes install with one replacement registry')
  assert.equal(registry.size, 0)
  assert.equal(f.manager.prototypes.size, 39)
  assert.ok(
    f.manager.queryComponents([api.Components.Item]) === group,
    'prototype installation preserves the exact query group',
  )
  assert.equal(group.length, 0)
  assert.equal(f.manager.entities.size, 0)
  assert.equal(f.manager.messenger.fired, fired)
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
  initialized.assertCurrent()
  const allocations: any[] = []
  try {
    for (const template of f.catalog.templates) {
      const prototype = f.manager.prototypes.get(String(template.prototypeId))
      assert.ok(prototype instanceof api.Prototype, 'canonical source becomes a real Prototype')
      assert.ok(prototype.manager === f.manager, 'canonical source belongs to the exact authoritative Manager')
      assert.equal(prototype.item.parent, null)
      assert.deepEqual([prototype.base.location.x, prototype.base.location.y], [0, 0])
      const raw: any = structuredClone(template.sourceRaw)
      raw.Base.prototype = template.prototypeId
      const allocation = f.manager.stageEntity(`owned:prototype:${template.prototypeId}`, raw)
      allocations.push(allocation)
      assert.equal(allocation.entity.base.type, template.type)
      assert.equal(allocation.entity.item.parent, null)
      assert.equal(allocation.entity.item.weight, 9)
      assert.equal(allocation.entity.item.magicWeightAdj, -3)
    }
  } finally {
    for (const allocation of allocations.reverse()) allocation.dispose()
  }
  initialized.assertCurrent()
  assert.equal(f.manager.entities.size, 0)
  assert.equal(f.notifications.length, 0)
  assert.equal(
    Object.values(f.pools()).every(value => value === 0),
    true,
  )
})

test('32 prototypes with native-null omissions and 7 absent sources normalize atomically', async () => {
  const ids = allIds(),
    missing = ids.slice(0, 7),
    omitted = ids.slice(7),
    f = await fixture({ missing, omit: omitted }),
    previous = f.manager.prototypes,
    pools = f.pools()
  const old = new Map<string, import('../dist-types/shared/entity/Prototype').default>(previous),
    unrelated = new api.Prototype(f.manager)
  unrelated.loadComponents({ Base: { type: 'Scenery', prototype: 4001, flags: [], location: [1, 2], offset: [0, 0] } })
  previous.set('4001', unrelated)
  const beforePools = f.pools()
  const initialized = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog)
  assert.deepEqual(initialized.installed, missing)
  assert.deepEqual(initialized.normalized, omitted)
  assert.ok(f.manager.prototypes !== previous, 'normalization publishes one complete replacement registry')
  assert.ok(f.manager.prototypes.get('4001') === unrelated, 'unrelated prototype keeps its exact reference')
  for (const id of omitted) {
    const oldPrototype = old.get(String(id)),
      current = f.manager.prototypes.get(String(id))
    assert.ok(current !== oldPrototype, 'only an admitted omission receives a replacement Prototype')
    assert.equal(Object.hasOwn(Reflect.get(oldPrototype.base, '_originalData'), 'location'), false)
    assert.equal(Object.hasOwn(Reflect.get(oldPrototype.item, '_originalData'), 'parent'), false)
    assert.equal(current.item._originalData.parent, null)
    assert.deepEqual(current.base._originalData.location, { x: 0, y: 0 })
  }
  assert.deepEqual(f.pools(), beforePools)
  assert.equal(f.notifications.length, 1, 'only the independently created unrelated Base component notified')
  assert.equal(Object.keys(pools).length > 0, true)
  initialized.assertCurrent()
})

test('already exact prototypes preserve their registry and component references on repeated initialization', async () => {
  const f = await fixture(),
    registry = f.manager.prototypes,
    first = registry.get(String(allIds()[0])),
    component = first.item,
    pools = f.pools()
  const initial = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog),
    again = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog)
  assert.deepEqual(initial.installed, [])
  assert.deepEqual(initial.normalized, [])
  assert.ok(f.manager.prototypes === registry, 'exact native prototypes preserve the original registry')
  assert.ok(f.manager.prototypes.get(String(allIds()[0])) === first, 'exact native prototype reference is preserved')
  assert.ok(first.item === component, 'exact native component reference is preserved')
  initial.assertCurrent()
  again.assertCurrent()
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
})

test('one final serialized mismatch rejects all earlier missing and omitted prototypes before registration', async () => {
  const ids = allIds(),
    f = await fixture({
      missing: [ids[0]!],
      omit: [ids[1]!],
      raw(id, raw) {
        if (id === ids.at(-1)) raw.Item.unreviewedInheritedValue = 17
      },
    })
  const registry = f.manager.prototypes,
    pools = f.pools(),
    omitted = registry.get(String(ids[1]))
  assert.throws(() => api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog), /serialized|fields|source/)
  assert.ok(f.manager.prototypes === registry, 'last mismatch cannot replace the original registry')
  assert.equal(registry.has(String(ids[0])), false)
  assert.ok(registry.get(String(ids[1])) === omitted, 'earlier omission keeps its exact unmodified prototype')
  assert.equal(Object.hasOwn(omitted.item._originalData, 'parent'), false)
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
})

test('missing nonaliases, extra components, wrong values and current-only tampering fail source closure', async () => {
  for (const change of [
    (raw: any) => {
      delete raw.Item.invLocation
    },
    (raw: any) => {
      delete raw.Base.offset
    },
    (raw: any) => {
      raw.Item.parent = 'invented-owner'
    },
    (raw: any) => {
      raw.Base.location = [1, 0]
    },
    (raw: any) => {
      raw.Gold = { quantity: 1 }
    },
  ]) {
    const firstId = allIds()[0]!,
      f = await fixture({
        raw(id, raw) {
          if (id === firstId) change(raw)
        },
      }),
      registry = f.manager.prototypes,
      pools = f.pools()
    assert.throws(
      () => api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog),
      /source|closure|fields|native/,
    )
    assert.ok(f.manager.prototypes === registry, 'unsupported serialized shape leaves the exact registry')
    assert.deepEqual(f.pools(), pools)
    assert.equal(f.notifications.length, 0)
  }
  const f = await fixture(),
    registry = f.manager.prototypes,
    prototype = registry.get(String(allIds()[0]))
  prototype.item.weight = 10
  assert.throws(() => api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog), /current|fields|source/)
  assert.ok(f.manager.prototypes === registry, 'current component tampering leaves the original registry')
  assert.equal(prototype.item._originalData.weight, 9)
  assert.equal(f.notifications.length, 0)
})

test('the returned source pin rejects changed flags, replacement component identities and same-content registry swaps', async () => {
  for (const mutate of [
    (f: any, prototype: any) => {
      prototype.base.flags.add('Destroyed')
    },
    (f: any, prototype: any) => {
      prototype.item = { ...prototype.item }
    },
    (f: any) => {
      f.manager.prototypes = new Map(f.manager.prototypes)
    },
    (f: any, prototype: any) => {
      prototype.item._originalData = structuredClone(prototype.item._originalData)
    },
  ]) {
    const f = await fixture(),
      initialized = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog),
      prototype = f.manager.prototypes.get(String(allIds()[0]))
    mutate(f, prototype)
    assert.throws(() => initialized.assertCurrent(), /superseded|replaced|closure|fields|source/)
  }
})

test('an unwritable registry rejects initialization before any canonical source allocation', async () => {
  const f = await fixture({ missing: allIds() }),
    registry = f.manager.prototypes,
    pools = f.pools()
  Object.defineProperty(f.manager, 'prototypes', {
    value: registry,
    writable: false,
    configurable: false,
    enumerable: true,
  })
  assert.throws(() => api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog), /writable/)
  assert.ok(f.manager.prototypes === registry, 'unwritable registry retains the exact original reference')
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
})

test('normalized canonical source retains the genuine pre-normalization converted PRO identity without a fake loader stamp', async () => {
  const id = 10083,
    f = await fixture({ omit: [id] }),
    old = f.manager.prototypes.get(String(id)),
    expected = f.manager.sourceDocumentIdentity(old),
    exact = f.manager.prototypes.get('10084'),
    exactIdentity = f.manager.sourceDocumentIdentity(exact)
  assert.equal(api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, old), expected)
  const initialized = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog),
    current = f.manager.prototypes.get(String(id))
  assert.deepEqual(initialized.normalized, [id])
  assert.equal(current !== old, true)
  assert.throws(() => f.manager.sourceDocumentIdentity(current), /no loader-time source document/)
  assert.equal(api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, current), expected)
  assert.equal(
    api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, exact),
    exactIdentity,
    'unchanged canonical prototypes retain the actual Manager loader path',
  )
  assert.equal((current.item as { parent: unknown }).parent, null)
  assert.deepEqual([current.base.location.x, current.base.location.y], [0, 0])
  assert.throws(() => api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, old), /superseded/)
  initialized.assertCurrent()
})

test('normalized canonical source rejects foreign owners, copied registries and changed DATA before getters or flag repairs', async () => {
  const id = 10083,
    f = await fixture({ omit: [id] }),
    other = await fixture(),
    expected = f.manager.sourceDocumentIdentity(f.manager.prototypes.get(String(id)))
  api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog)
  const current = f.manager.prototypes.get(String(id)),
    read = () => api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, current),
    registry = f.manager.prototypes,
    weight = Object.getOwnPropertyDescriptor(current.item, 'weight')
  assert.throws(() => api.originalCanonicalPrototypeSourceDocumentIdentity(other.manager, current), /another Manager/)
  f.manager.prototypes = new Map(registry)
  try {
    assert.throws(read, /registry was superseded/)
  } finally {
    f.manager.prototypes = registry
  }
  assert.ok(weight)
  let calls = 0
  Object.defineProperty(current.item, 'weight', {
    get() {
      calls++
      return weight.value
    },
    configurable: true,
    enumerable: weight.enumerable,
  })
  try {
    assert.throws(read, /DATA/)
    assert.equal(calls, 0)
  } finally {
    Object.defineProperty(current.item, 'weight', weight)
  }
  current.base.flags.add('Destroyed')
  try {
    assert.throws(read, /raw native flag|flag|DATA/)
  } finally {
    current.base.flags.remove('Destroyed')
  }
  const component = current.item
  current.item = { ...component }
  try {
    assert.throws(read, /DATA/)
  } finally {
    current.item = component
  }
  assert.equal(read(), expected, 'an honest later read freshly rechecks the complete original normalization role')
})

test('native prototype materialization and authored omission normalization do not invent converted loader lineage', async () => {
  const id = 10083,
    missing = await fixture({ missing: [id] })
  api.initializeOriginalInventoryRecipePrototypes(missing.manager, missing.catalog)
  assert.throws(
    () =>
      api.originalCanonicalPrototypeSourceDocumentIdentity(missing.manager, missing.manager.prototypes.get(String(id))),
    /no loader-time source document/,
  )
  const authored = await fixture({ missing: [id] }),
    raw = structuredClone(authored.catalog.templates.find((row: any) => row.prototypeId === id).sourceRaw),
    prototype = new api.Prototype(authored.manager)
  delete raw.Base.location
  delete (raw.Item as { parent?: unknown }).parent
  prototype.loadComponents(raw)
  authored.manager.prototypes.set(String(id), prototype)
  const initialized = api.initializeOriginalInventoryRecipePrototypes(authored.manager, authored.catalog),
    current = authored.manager.prototypes.get(String(id))
  assert.deepEqual(initialized.normalized, [id])
  initialized.assertCurrent()
  assert.throws(
    () => api.originalCanonicalPrototypeSourceDocumentIdentity(authored.manager, current),
    /no loader-time source document/,
  )
})

test('normalized source lineage is minted only after complete atomic initialization and cannot authenticate a clone', async () => {
  const id = 10083,
    f = await fixture({
      omit: [id],
      raw(other, raw) {
        if (other === 15086) raw.Item.unreviewedField = 7
      },
    }),
    registry = f.manager.prototypes,
    old = registry.get(String(id)),
    expected = f.manager.sourceDocumentIdentity(old)
  assert.throws(() => api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog), /serialized|fields|source/)
  assert.equal(f.manager.prototypes === registry, true)
  assert.equal(api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, old), expected)
  const good = await fixture({ omit: [id] })
  api.initializeOriginalInventoryRecipePrototypes(good.manager, good.catalog)
  const current = good.manager.prototypes.get(String(id)),
    copy = new api.Prototype(good.manager)
  copy.loadComponents(structuredClone(good.catalog.templates.find((row: any) => row.prototypeId === id).sourceRaw))
  good.manager.prototypes.set(String(id), copy)
  try {
    assert.throws(
      () => api.originalCanonicalPrototypeSourceDocumentIdentity(good.manager, current),
      /registry was superseded/,
    )
    assert.throws(
      () => api.originalCanonicalPrototypeSourceDocumentIdentity(good.manager, copy),
      /no loader-time source document/,
    )
  } finally {
    good.manager.prototypes.set(String(id), current)
  }
  assert.equal(typeof api.originalCanonicalPrototypeSourceDocumentIdentity(good.manager, current), 'string')
})

test('normalized source minting captures WeakSet and String dispatch before publishing its DATA witnesses', async () => {
  const writeSync = (require('node:fs') as typeof import('node:fs')).writeSync,
    phase = (name: string) => {
      writeSync(2, 'NORMALIZED_RECIPE13 ' + name + '\n')
    }
  phase('before-fixture')
  const id = 10083,
    f = await fixture({ omit: [id] }),
    descriptor = Object.getOwnPropertyDescriptor(WeakSet.prototype, 'has'),
    stringDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'String'),
    nativeString = String
  phase('after-fixture')
  assert.ok(descriptor)
  assert.ok(stringDescriptor)
  const nativeHas = descriptor.value as (value: object) => boolean
  let helperStringCalls = 0,
    helperWeakSetCalls = 0,
    stringCalls = 0,
    weakSetCalls = 0,
    inspecting = false,
    actualStringCalls = 0,
    actualWeakSetCalls = 0
  // Both observers share one guard: stack formatting in either observer may
  // use global String or WeakSet. Nested observer work delegates directly.
  Object.defineProperty(WeakSet.prototype, 'has', {
    ...descriptor,
    value: function (this: WeakSet<object>, value: object) {
      weakSetCalls++
      if (inspecting) return Reflect.apply(nativeHas, this, [value]) as boolean
      inspecting = true
      try {
        if (new Error().stack?.includes('normalizedPrototypeSource')) {
          helperWeakSetCalls++
          return true
        }
        return Reflect.apply(nativeHas, this, [value]) as boolean
      } finally {
        inspecting = false
      }
    },
  })
  Object.defineProperty(globalThis, 'String', {
    ...stringDescriptor,
    value: (value: unknown) => {
      stringCalls++
      if (inspecting) return nativeString(value)
      inspecting = true
      try {
        if (new Error().stack?.includes('normalizedPrototypeSource')) helperStringCalls++
        return nativeString(value)
      } finally {
        inspecting = false
      }
    },
  })
  try {
    phase('before-controls')
    // Fault injection is active inside the named helper; ordinary empty sets
    // (including ObjectPool.#discarded) retain their real native semantics.
    function normalizedPrototypeSource() {
      return [new WeakSet<object>().has({}), String('owned-string-observer-probe')] as const
    }
    const probe = normalizedPrototypeSource()
    assert.equal(probe[0], true)
    assert.equal(probe[1], 'owned-string-observer-probe')
    assert.equal(helperWeakSetCalls, 1)
    assert.equal(helperStringCalls, 1)
    assert.equal(new WeakSet<object>().has({}), false)
    phase('after-controls')
    phase('before-initialize')
    helperStringCalls = 0
    helperWeakSetCalls = 0
    stringCalls = 0
    weakSetCalls = 0
    api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog)
    actualStringCalls = stringCalls
    actualWeakSetCalls = weakSetCalls
    phase('after-initialize')
  } finally {
    Object.defineProperty(WeakSet.prototype, 'has', descriptor)
    Object.defineProperty(globalThis, 'String', stringDescriptor)
  }
  phase('after-restore')
  assert.equal(helperStringCalls, 0, 'new role minting cannot run an ambient String provider after its Raw close')
  assert.equal(helperWeakSetCalls, 0, 'new role minting must use its captured native WeakSet predicates')
  assert.equal(actualStringCalls > 0, true, 'the actual legacy initializer exercised the installed String observer')
  assert.equal(
    actualWeakSetCalls > 0,
    true,
    'ordinary legacy pool and Source checks exercised native WeakSet delegation',
  )
  phase('after-counter-assertions')
  const current = f.manager.prototypes.get(String(id)),
    expected = api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, current),
    weight = current.item.weight
  current.item.weight = weight + 1
  phase('before-weight-refusal')
  try {
    assert.throws(() => api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, current), /DATA/)
  } finally {
    current.item.weight = weight
  }
  phase('after-weight-refusal')
  assert.equal(api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, current), expected)
  phase('complete')
})

test('normalized source lineage refuses unsupported Flags subclasses before a record-only Set witness can be minted', async () => {
  const id = 10083,
    f = await fixture({ omit: [id] }),
    registry = f.manager.prototypes,
    old = registry.get(String(id)),
    flagPrototype = Object.getPrototypeOf(old.base.flags),
    FlagsClass = Object.getOwnPropertyDescriptor(flagPrototype, 'constructor')!.value,
    own = Object.getOwnPropertyDescriptor(FlagsClass, Symbol.hasInstance),
    nativeHasInstance = Function.prototype[Symbol.hasInstance],
    subclass = Object.create(flagPrototype),
    changed: object[] = []
  let calls = 0
  Object.defineProperty(FlagsClass, Symbol.hasInstance, {
    configurable: true,
    value: function (value: unknown) {
      const matched = Reflect.apply(nativeHasInstance, this, [value]) as boolean
      if (matched && Object.getPrototypeOf(value) === flagPrototype) {
        calls++
        changed.push(value as object)
        Object.setPrototypeOf(value, subclass)
      }
      return matched
    },
  })
  try {
    assert.throws(
      () => api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog),
      /native classifier semantics/,
    )
    assert.equal(calls > 0, true, 'the actual legacy validation hook reached the unsupported subclass')
    assert.equal(
      f.manager.prototypes === registry,
      true,
      'an unsupported new lineage domain cannot publish its replacement registry',
    )
    assert.equal(f.manager.prototypes.get(String(id)) === old, true)
  } finally {
    if (own) Object.defineProperty(FlagsClass, Symbol.hasInstance, own)
    else Reflect.deleteProperty(FlagsClass, Symbol.hasInstance)
    for (const value of changed) Object.setPrototypeOf(value, flagPrototype)
  }
  const expected = f.manager.sourceDocumentIdentity(old),
    initialized = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog),
    current = f.manager.prototypes.get(String(id))
  assert.equal(api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, current), expected)
  current.base.flags.add('Destroyed')
  try {
    assert.throws(() => api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, current), /flag|DATA/)
  } finally {
    current.base.flags.remove('Destroyed')
  }
  initialized.assertCurrent()
})

test('normalized source lineage freshly closes actual Component token metadata rather than token identity alone', async () => {
  const id = 10083,
    f = await fixture({ omit: [id] }),
    expected = f.manager.sourceDocumentIdentity(f.manager.prototypes.get(String(id))),
    initialized = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog),
    current = f.manager.prototypes.get(String(id)),
    token = api.Components.Item,
    descriptor = Object.getOwnPropertyDescriptor(token, 'componentName')
  assert.ok(descriptor)
  assert.equal(descriptor.value, 'Item')
  Object.defineProperty(token, 'componentName', { ...descriptor, value: 'UnreviewedItem' })
  try {
    assert.throws(() => initialized.assertCurrent(), /closure|fields|source/)
    assert.throws(() => api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, current), /DATA/)
  } finally {
    Object.defineProperty(token, 'componentName', descriptor)
  }
  assert.equal(api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, current), expected)
  initialized.assertCurrent()
})

test('normalized source lineage closes inherited enumeration without dispatching inherited accessors', async () => {
  const id = 10083,
    f = await fixture({ omit: [id] }),
    initialized = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog),
    current = f.manager.prototypes.get(String(id)),
    prototype = api.Components.Item.prototype,
    key = 'ownedUnreviewedInheritedSourceKey',
    before = Object.getOwnPropertyDescriptor(prototype, key),
    expected = api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, current)
  assert.equal(before, undefined)
  let getters = 0
  for (const accessor of [false, true]) {
    Object.defineProperty(
      prototype,
      key,
      accessor
        ? {
            get() {
              getters++
              return 3
            },
            enumerable: true,
            configurable: true,
          }
        : { value: 3, writable: true, enumerable: true, configurable: true },
    )
    try {
      assert.throws(() => initialized.assertCurrent(), /fields|source|closure/)
      assert.throws(() => api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, current), /enumeration|DATA/)
      assert.equal(getters, 0)
    } finally {
      Reflect.deleteProperty(prototype, key)
    }
    assert.equal(api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, current), expected)
  }
  initialized.assertCurrent()
})

test('legacy map callback replay receives no private normalized source role and cannot mint one from its DTO', async () => {
  const id = 10083,
    f = await fixture({ omit: [id] }),
    descriptor = Object.getOwnPropertyDescriptor(Array.prototype, 'map'),
    nativeMap = Array.prototype.map,
    first = f.catalog.templates[0],
    real = f.catalog.templates.find((value: any) => value.prototypeId === id),
    fake = { ...real }
  assert.ok(descriptor)
  let maps = 0,
    replays = 0,
    leaked = false,
    counterfeit: any
  Object.defineProperty(Array.prototype, 'map', {
    ...descriptor,
    value: function (this: unknown[], callback: any, thisArg?: unknown) {
      if (this.length === f.catalog.templates.length && this[0] === first) {
        maps++
        if (maps === 2) {
          counterfeit = Reflect.apply(callback, thisArg, [fake, 0, this])
          replays++
          leaked = leaked || Object.hasOwn(counterfeit, 'source')
        }
        return Reflect.apply(nativeMap, this, [
          (value: unknown, index: number, array: unknown[]) => {
            const result = Reflect.apply(callback, thisArg, [value, index, array])
            if (result && typeof result === 'object' && Object.hasOwn(result, 'guard'))
              leaked = leaked || Object.hasOwn(result, 'source')
            return result
          },
        ])
      }
      return Reflect.apply(nativeMap, this, [callback, thisArg])
    },
  })
  let initialized: any
  try {
    initialized = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog)
  } finally {
    Object.defineProperty(Array.prototype, 'map', descriptor)
  }
  assert.equal(replays, 1)
  assert.equal(leaked, false, 'only the unchanged legacy record returns through the unknown map implementation')
  assert.throws(
    () => api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, counterfeit),
    /no loader-time source document/,
  )
  const current = f.manager.prototypes.get(String(id))
  assert.equal(typeof api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, current), 'string')
  initialized.assertCurrent()
})

test('normalized source metadata refuses excessive nonenumerable inherited keys before publishing a registry', async () => {
  const id = 10083,
    f = await fixture({ omit: [id] }),
    registry = f.manager.prototypes,
    prototype = api.Components.Item.prototype,
    prefix = 'ownedNormalizedMetadataBound'
  for (let index = 0; index < 4097; index++) {
    const key = prefix + index
    assert.equal(Object.hasOwn(prototype, key), false)
    Object.defineProperty(prototype, key, { value: 0, writable: true, enumerable: false, configurable: true })
  }
  try {
    assert.throws(
      () => api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog),
      /metadata key bound exceeded/,
    )
    assert.equal(f.manager.prototypes === registry, true)
  } finally {
    for (let index = 0; index < 4097; index++) Reflect.deleteProperty(prototype, prefix + index)
  }
  const expected = f.manager.sourceDocumentIdentity(registry.get(String(id))),
    initialized = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog)
  assert.equal(
    api.originalCanonicalPrototypeSourceDocumentIdentity(f.manager, f.manager.prototypes.get(String(id))),
    expected,
  )
  initialized.assertCurrent()
})
