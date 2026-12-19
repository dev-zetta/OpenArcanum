// SPDX-License-Identifier: GPL-3.0-or-later
import type ManagerType from '../dist-types/shared/entity/Manager'
import type * as ManagerModule from '../dist-types/shared/entity/Manager'
import type * as FixedModule from '../dist-types/server/authority/AuthorityFixedAllocationStructure'
import type Entity from '../dist-types/shared/entity/Entity'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: typeof ManagerModule & typeof FixedModule, Manager: typeof ManagerType
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents:
        'export * from "./shared/entity/Manager";export {default} from "./shared/entity/Manager";export * from "./server/authority/AuthorityFixedAllocationStructure";',
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-fixed-current-purity.ts',
    },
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
const nativeApply = Reflect.apply,
  nativeDefine = Object.defineProperty,
  nativeDescriptor = Object.getOwnPropertyDescriptor,
  nativeDelete = Reflect.deleteProperty,
  nativeWeakGet = WeakMap.prototype.get
function restore(object: object, key: PropertyKey, descriptor: PropertyDescriptor | undefined) {
  if (descriptor) nativeDefine(object, key, descriptor)
  else nativeDelete(object, key)
}
async function fixture(observeTables = false) {
  const document = {
      Base: { type: 'Scenery', prototype: 1000, location: [2, 3], offset: [0, 0], flags: [] },
      Scenery: { flags: [] },
    },
    events = new EventEmitter(),
    NativeWeakMap = WeakMap,
    constructor = nativeDescriptor(globalThis, 'WeakMap')!,
    tables: WeakMap<object, unknown>[] = []
  class ObservedWeakMap extends NativeWeakMap<object, unknown> {
    constructor(entries?: readonly (readonly [object, unknown])[] | null) {
      super(entries)
      tables.push(this)
    }
  }
  let manager: ManagerType
  try {
    if (observeTables) nativeDefine(globalThis, 'WeakMap', { ...constructor, value: ObservedWeakMap })
    manager = new Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile() {
          return structuredClone(document)
        },
      },
    } as unknown as ConstructorParameters<typeof Manager>[0])
  } finally {
    nativeDefine(globalThis, 'WeakMap', constructor)
  }
  await manager!.loadPrototype('1000', 'owned/prototype.json')
  const entity = await manager!.newEntity('owned-fixed', structuredClone(document)),
    prototype = manager!.prototypes.get('1000')!,
    map = { id: 'owned-map', entityManager: manager!, world: { events } }
  entity.sourcePath = 'owned/fixed.json'
  entity.map = map as unknown as Entity['map']
  const cap = api.captureFixedAllocationStructure(manager!, entity)
  return {
    manager: manager!,
    entity,
    prototype,
    cap,
    tables,
    document,
    map,
    entityMethod: Manager.prototype.isFixedEntityAllocationCurrent,
    prototypeMethod: Manager.prototype.isFixedPrototypeAllocationCurrent,
  }
}
function queries(f: Awaited<ReturnType<typeof fixture>>) {
  return [
    api.isManagerFixedEntityAllocationCurrentCallbackFree(f.manager, f.entityMethod, f.entity),
    api.isManagerFixedPrototypeAllocationCurrentCallbackFree(f.manager, f.prototypeMethod, f.prototype),
  ]
}

test('genuine protected fixed-current queries admit the exact original methods and ignore unconsumed public Map get hooks', async () => {
  const f = await fixture(),
    a = nativeDescriptor(f.manager.entities, 'get'),
    b = nativeDescriptor(f.manager.prototypes, 'get')
  let calls = 0
  assert.deepEqual(queries(f), [true, true])
  try {
    for (const map of [f.manager.entities, f.manager.prototypes])
      nativeDefine(map, 'get', {
        configurable: true,
        get() {
          calls++
          throw new Error('public Map get is not consumed')
        },
      })
    const result = queries(f),
      entityCurrent = nativeApply(f.entityMethod, f.manager, [f.entity]),
      prototypeCurrent = nativeApply(f.prototypeMethod, f.manager, [f.prototype])
    assert.deepEqual(result, [true, true])
    assert.equal(calls, 0)
    assert.equal(entityCurrent, true)
    assert.equal(prototypeCurrent, true, 'both unchanged ORIGINAL functions execute separately')
    api.assertFixedAllocationStructureIdentity(f.cap, f.manager, f.entity)
  } finally {
    restore(f.manager.entities, 'get', a)
    restore(f.manager.prototypes, 'get', b)
  }
})
test('fixed entity reviews and leases follow the installed sealed registry generation', async () => {
  const { manager, entity, cap, entityMethod, document } = await fixture()
  manager.enableAuthorityRegistry()
  const oldView = manager.entities,
    lease = manager.captureFixedEntityAllocation(entity),
    checkCurrent = () => entityMethod.call(manager, entity)
  const checkRegistration = manager.captureFixedEntityRegistryCheck(entity, oldView)
  assert.ok(checkRegistration)
  assert.equal(checkRegistration() === manager, true)
  assert.equal(checkCurrent(), true)
  assert.equal(lease.isCurrent(), true)
  assert.equal(api.isManagerFixedEntityAllocationCurrentCallbackFree(manager, entityMethod, entity), true)
  manager.clearEntities()
  const replacement = await manager.newEntity(entity.id, structuredClone(document))
  assert.equal(oldView.get(entity.id) === entity, true)
  assert.equal(manager.entities.get(entity.id) === replacement, true)
  assert.equal(checkRegistration() === null, true)
  assert.equal(manager.captureFixedEntityRegistryCheck(entity, oldView), null)
  assert.equal(checkCurrent(), false)
  assert.equal(lease.isCurrent(), false)
  assert.equal(api.isManagerFixedEntityAllocationCurrentCallbackFree(manager, entityMethod, entity), false)
  assert.throws(() => api.assertFixedAllocationStructureIdentity(cap, manager, entity), /foreign or expired allocation/)
  manager.removeEntity(replacement)
})
test('fixed-current eligibility rejects unrelated methods, foreign receivers and Proxy operands without invoking them', async () => {
  const f = await fixture(),
    g = await fixture()
  let calls = 0
  const unrelated = () => {
      calls++
      return true
    },
    proxy = <T extends object>(value: T) =>
      new Proxy(value, {
        get() {
          calls++
          throw new Error('Proxy get')
        },
        getOwnPropertyDescriptor() {
          calls++
          throw new Error('Proxy descriptor')
        },
        getPrototypeOf() {
          calls++
          throw new Error('Proxy prototype')
        },
      })
  assert.equal(api.isManagerFixedEntityAllocationCurrentCallbackFree(f.manager, unrelated, f.entity), false)
  assert.equal(api.isManagerFixedPrototypeAllocationCurrentCallbackFree(f.manager, unrelated, f.prototype), false)
  assert.equal(api.isManagerFixedEntityAllocationCurrentCallbackFree(f.manager, f.prototypeMethod, f.entity), false)
  assert.equal(api.isManagerFixedPrototypeAllocationCurrentCallbackFree(f.manager, f.entityMethod, f.prototype), false)
  assert.equal(api.isManagerFixedEntityAllocationCurrentCallbackFree(g.manager, f.entityMethod, f.entity), false)
  assert.equal(
    api.isManagerFixedPrototypeAllocationCurrentCallbackFree(g.manager, f.prototypeMethod, f.prototype),
    false,
  )
  assert.equal(api.isManagerFixedEntityAllocationCurrentCallbackFree(proxy(f.manager), f.entityMethod, f.entity), false)
  assert.equal(
    api.isManagerFixedPrototypeAllocationCurrentCallbackFree(f.manager, f.prototypeMethod, proxy(f.prototype)),
    false,
  )
  assert.equal(api.isManagerFixedEntityAllocationCurrentCallbackFree(f.manager, f.entityMethod, proxy(f.entity)), false)
  assert.equal(calls, 0)
  assert.deepEqual(queries(f), [true, true])
})
test('actual private fixed records and WeakMap dispatch require native own DATA before any getter or custom call', async () => {
  const f = await fixture(true)
  assert.deepEqual(queries(f), [true, true])
  const find = (actor: object, key: string) => {
      for (const table of f.tables) {
        const row = nativeApply(nativeWeakGet, table, [actor]) as object | undefined
        if (row && nativeDescriptor(row, 'retired')?.value === false && nativeDescriptor(row, key)?.value !== undefined)
          return { table, row }
      }
      throw new Error('actual Manager fixed record was not observed')
    },
    entity = find(f.entity, 'id'),
    prototype = find(f.prototype, 'key')
  let calls = 0
  for (const [saved, method, actor, query, keys] of [
    [
      entity,
      f.entityMethod,
      f.entity,
      api.isManagerFixedEntityAllocationCurrentCallbackFree,
      ['retired', 'id', 'token'],
    ],
    [
      prototype,
      f.prototypeMethod,
      f.prototype,
      api.isManagerFixedPrototypeAllocationCurrentCallbackFree,
      ['retired', 'key'],
    ],
  ] as const) {
    const before = nativeDescriptor(saved.table, 'get')
    try {
      nativeDefine(saved.table, 'get', {
        configurable: true,
        writable: true,
        value: function (this: WeakMap<object, unknown>, key: object) {
          calls++
          return nativeApply(nativeWeakGet, this, [key])
        },
      })
      const unavailable = query(f.manager, method, actor as never),
        beforeOriginal = calls,
        current = nativeApply(method, f.manager, [actor]),
        afterOriginal = calls
      assert.equal(unavailable, false)
      assert.equal(beforeOriginal, 0)
      assert.equal(current, true)
      assert.equal(afterOriginal, 1)
      calls = 0
      nativeDefine(saved.table, 'get', {
        configurable: true,
        get() {
          calls++
          return nativeWeakGet
        },
      })
      assert.equal(query(f.manager, method, actor as never), false)
      assert.equal(calls, 0)
    } finally {
      restore(saved.table, 'get', before)
      calls = 0
    }
    for (const key of keys) {
      const descriptor = nativeDescriptor(saved.row, key)!
      try {
        nativeDefine(saved.row, key, {
          configurable: true,
          get() {
            calls++
            return descriptor.value
          },
        })
        assert.equal(query(f.manager, method, actor as never), false)
        assert.equal(calls, 0)
      } finally {
        nativeDefine(saved.row, key, descriptor)
      }
    }
  }
  assert.deepEqual(queries(f), [true, true])
  assert.equal(nativeApply(f.entityMethod, f.manager, [f.entity]), true)
  assert.equal(nativeApply(f.prototypeMethod, f.manager, [f.prototype]), true)
})
test('fixed-current global Object and Reflect dispatch is admitted descriptor-first without accessor or custom callback execution', async () => {
  const f = await fixture()
  assert.deepEqual(queries(f), [true, true])
  const NativeObject = Object,
    NativeReflect = Reflect,
    objectGlobal = nativeDescriptor(globalThis, 'Object')!,
    reflectGlobal = nativeDescriptor(globalThis, 'Reflect')!,
    descriptor = nativeDescriptor(NativeObject, 'getOwnPropertyDescriptor')!,
    apply = nativeDescriptor(NativeReflect, 'apply')!
  let calls = 0
  for (const [object, key, saved] of [
    [NativeObject, 'getOwnPropertyDescriptor', descriptor],
    [NativeReflect, 'apply', apply],
    [globalThis, 'Object', objectGlobal],
    [globalThis, 'Reflect', reflectGlobal],
  ] as const) {
    let result: boolean[]
    try {
      nativeDefine(object, key, {
        configurable: true,
        get() {
          calls++
          return saved.value
        },
      })
      result = queries(f)
    } finally {
      nativeDefine(object, key, saved)
    }
    assert.deepEqual(result!, [false, false])
    assert.equal(calls, 0)
  }
  for (const [object, key, saved] of [
    [NativeObject, 'getOwnPropertyDescriptor', descriptor],
    [NativeReflect, 'apply', apply],
  ] as const) {
    let result: boolean[],
      entityCurrent = false,
      prototypeCurrent = false,
      beforeOriginal = 0,
      afterOriginal = 0
    try {
      nativeDefine(object, key, {
        ...saved,
        value: function (this: unknown, ...args: unknown[]) {
          calls++
          return nativeApply(saved.value, this, args)
        },
      })
      result = queries(f)
      beforeOriginal = calls
      entityCurrent = nativeApply(f.entityMethod, f.manager, [f.entity])
      prototypeCurrent = nativeApply(f.prototypeMethod, f.manager, [f.prototype])
      afterOriginal = calls
    } finally {
      nativeDefine(object, key, saved)
    }
    assert.deepEqual(result!, [false, false])
    assert.equal(beforeOriginal, 0)
    assert.equal(entityCurrent, true)
    assert.equal(prototypeCurrent, true)
    assert.equal(afterOriginal, 1, 'only prototype original uses dynamic ' + String(key))
    calls = 0
  }
  assert.deepEqual(queries(f), [true, true])
})
test('terminal fixed entity retirement cannot be revived by same-id replacement or genuine ordinary pooled ABA', async () => {
  const f = await fixture(),
    id = f.entity.id
  assert.deepEqual(queries(f), [true, true])
  f.manager.removeEntity(f.entity)
  assert.equal(api.isManagerFixedEntityAllocationCurrentCallbackFree(f.manager, f.entityMethod, f.entity), false)
  assert.equal(nativeApply(f.entityMethod, f.manager, [f.entity]), false)
  const replacement = await f.manager.newEntity(id, structuredClone(f.document))
  replacement.sourcePath = 'owned/replacement.json'
  replacement.map = f.entity.map
  assert.equal(replacement === f.entity, false, 'fixed retired objects never return to the ordinary pool')
  assert.equal(api.isManagerFixedEntityAllocationCurrentCallbackFree(f.manager, f.entityMethod, replacement), false)
  f.manager.removeEntity(replacement)
  const reused = await f.manager.newEntity(id, structuredClone(f.document))
  assert.equal(reused === replacement, true, 'ordinary control witnesses real same-object and id pooling')
  assert.equal(api.isManagerFixedEntityAllocationCurrentCallbackFree(f.manager, f.entityMethod, reused), false)
  assert.equal(api.isManagerFixedEntityAllocationCurrentCallbackFree(f.manager, f.entityMethod, f.entity), false)
  reused.sourcePath = 'owned/replacement.json'
  reused.map = f.entity.map
  api.captureFixedAllocationStructure(f.manager, reused)
  assert.equal(api.isManagerFixedEntityAllocationCurrentCallbackFree(f.manager, f.entityMethod, reused), true)
  assert.equal(nativeApply(f.entityMethod, f.manager, [reused]), true)
})
test('fixed prototype retirement and missing native registry membership remain unavailable after public reinsertion', async () => {
  const f = await fixture(),
    key = '1000',
    entities = f.manager.entities,
    prototypes = f.manager.prototypes
  assert.deepEqual(queries(f), [true, true])
  ;(entities as typeof entities & Map<string, unknown>).delete(f.entity.id)
  try {
    assert.equal(api.isManagerFixedEntityAllocationCurrentCallbackFree(f.manager, f.entityMethod, f.entity), false)
    assert.equal(nativeApply(f.entityMethod, f.manager, [f.entity]), false)
  } finally {
    ;(entities as typeof entities & Map<string, unknown>).set(f.entity.id, f.entity)
  }
  prototypes.delete(key)
  try {
    assert.equal(
      api.isManagerFixedPrototypeAllocationCurrentCallbackFree(f.manager, f.prototypeMethod, f.prototype),
      false,
    )
    assert.equal(nativeApply(f.prototypeMethod, f.manager, [f.prototype]), false)
  } finally {
    prototypes.set(key, f.prototype)
  }
  assert.deepEqual(queries(f), [true, true])
  f.manager.removeAllComponentsFromEntity(f.prototype)
  prototypes.set(key, f.prototype)
  assert.equal(
    api.isManagerFixedPrototypeAllocationCurrentCallbackFree(f.manager, f.prototypeMethod, f.prototype),
    false,
  )
  assert.equal(nativeApply(f.prototypeMethod, f.manager, [f.prototype]), false)
  assert.throws(
    () => api.assertFixedAllocationStructureIdentity(f.cap, f.manager, f.entity),
    /foreign or expired allocation/,
  )
})

function fullFixedMetadata(f: Awaited<ReturnType<typeof fixture>>) {
  const maps = new Map([[f.map.id, f.map]])
  return {
    maps,
    read: () =>
      api.isFixedAllocationStructureCallbackFree(f.cap, f.manager, f.entity, f.manager.entities, maps as never),
    original: () => api.assertFixedAllocationStructure(f.cap, f.manager, f.entity, f.manager.entities, maps as never),
  }
}
test('full Fixed metadata proves names and selected map paths while originals still execute and unconsumed public get hooks stay ignored', async () => {
  const f = await fixture(),
    p = fullFixedMetadata(f),
    a = nativeDescriptor(f.manager.entities, 'get'),
    b = nativeDescriptor(p.maps, 'get')
  let calls = 0
  assert.equal(p.read(), true)
  p.original()
  try {
    nativeDefine(f.manager.entities, 'get', {
      configurable: true,
      get() {
        calls++
        throw new Error('unconsumed full Fixed registry.get')
      },
    })
    nativeDefine(p.maps, 'get', {
      configurable: true,
      get() {
        calls++
        throw new Error('unconsumed full Fixed maps.get')
      },
    })
    assert.equal(p.read(), true)
    p.original()
    assert.equal(calls, 0)
  } finally {
    restore(f.manager.entities, 'get', a)
    restore(p.maps, 'get', b)
  }
  assert.equal(p.read(), true)
  p.original()
})
test('full Fixed metadata admits the actual node util types export before getter dispatch while the unchanged original remains the control', async () => {
  const f = await fixture(),
    p = fullFixedMetadata(f),
    util = require('node:util') as typeof import('node:util'),
    d = nativeDescriptor(util, 'types')!,
    native = d.value
  let calls = 0,
    result = false,
    beforeOriginal = 0,
    afterOriginal = 0
  assert.equal(p.read(), true)
  p.original()
  try {
    nativeDefine(util, 'types', {
      configurable: true,
      get() {
        calls++
        return native
      },
    })
    result = p.read()
    beforeOriginal = calls
    p.original()
    afterOriginal = calls
  } finally {
    nativeDefine(util, 'types', d)
  }
  assert.equal(result, false)
  assert.equal(beforeOriginal, 0)
  assert.ok(afterOriginal > 0, 'actual original full validator consumes the live builtin namespace export')
  assert.equal(p.read(), true)
  p.original()
})
test('full Fixed metadata refuses names iterator and weakref substitutions without callbacks and recovers after exact restoration', async () => {
  const f = await fixture(),
    p = fullFixedMetadata(f),
    token = f.entity.components[0] as Function,
    tokenName = nativeDescriptor(token, 'componentName')!,
    iteratorPrototype = Object.getPrototypeOf([][Symbol.iterator]()),
    next = nativeDescriptor(iteratorPrototype, 'next')!,
    deref = nativeDescriptor(WeakRef.prototype, 'deref')!
  let calls = 0,
    result = false
  assert.ok(tokenName)
  assert.equal(p.read(), true)
  try {
    nativeDefine(token, 'componentName', {
      configurable: true,
      get() {
        calls++
        return tokenName.value
      },
    })
    result = p.read()
    assert.throws(p.original, /component token name changed/)
  } finally {
    nativeDefine(token, 'componentName', tokenName)
  }
  assert.equal(result, false)
  assert.equal(calls, 0)
  assert.equal(p.read(), true)
  p.original()
  try {
    nativeDefine(iteratorPrototype, 'next', {
      ...next,
      value: function (this: unknown, ...args: unknown[]) {
        calls++
        return nativeApply(next.value, this, args)
      },
    })
    result = p.read()
  } finally {
    nativeDefine(iteratorPrototype, 'next', next)
  }
  assert.equal(result, false)
  assert.equal(calls, 0)
  assert.equal(p.read(), true)
  try {
    nativeDefine(WeakRef.prototype, 'deref', {
      ...deref,
      value: function (this: unknown) {
        calls++
        return nativeApply(deref.value, this, [])
      },
    })
    result = p.read()
  } finally {
    nativeDefine(WeakRef.prototype, 'deref', deref)
  }
  assert.equal(result, false)
  assert.equal(calls, 0)
  assert.equal(p.read(), true)
  p.original()
})
