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
const nativeApply = Reflect.apply,
  nativeDefine = Object.defineProperty,
  nativeDescriptor = Object.getOwnPropertyDescriptor,
  nativeDelete = Reflect.deleteProperty
function restore(object: object, key: PropertyKey, descriptor: PropertyDescriptor | undefined) {
  if (descriptor) nativeDefine(object, key, descriptor)
  else nativeDelete(object, key)
}

test('native allocation lease admission is fresh and preserves the actual original isCurrent execution', async () => {
  const f = await fixture(2),
    g = await fixture(),
    actor = f.actors[0]!,
    lease = f.manager.captureEntityAllocation(actor),
    query = api.isManagerEntityAllocationLeaseCallbackFree
  assert.equal(query(f.manager, actor, lease), true)
  assert.equal(lease.isCurrent(), true, 'the unchanged actual lease function still executes separately')
  assert.equal(query(f.manager, f.actors[1]!, lease), false)
  assert.equal(query(g.manager, actor, lease), false)
  let calls = 0
  const copied = Object.freeze({
    isCurrent() {
      calls++
      return true
    },
  })
  assert.equal(query(f.manager, actor, copied), false)
  assert.equal(query(f.manager, actor, { ...lease }), false)
  const proxy = new Proxy(lease, {
    get() {
      calls++
      throw new Error('lease Proxy get')
    },
    getOwnPropertyDescriptor() {
      calls++
      throw new Error('lease Proxy descriptor')
    },
    getPrototypeOf() {
      calls++
      throw new Error('lease Proxy prototype')
    },
  })
  assert.equal(query(f.manager, actor, proxy), false)
  assert.equal(
    query(
      new Proxy(f.manager, {
        get() {
          calls++
          throw new Error('manager Proxy get')
        },
        getOwnPropertyDescriptor() {
          calls++
          throw new Error('manager Proxy descriptor')
        },
      }),
      actor,
      lease,
    ),
    false,
  )
  assert.equal(calls, 0, 'unavailable membership never dispatches candidate methods or Proxy traps')
  assert.equal(query(f.manager, actor, lease), true)
  assert.equal(lease.isCurrent(), true)
})
test('custom Map get and own DATA identity accessors make lease admission unavailable without dispatch', async () => {
  const f = await fixture(),
    actor = f.actors[0]!,
    lease = f.manager.captureEntityAllocation(actor),
    registry = f.manager.entities,
    query = api.isManagerEntityAllocationLeaseCallbackFree,
    get = nativeDescriptor(registry, 'get'),
    nativeGet = Map.prototype.get,
    id = nativeDescriptor(actor, 'id')!,
    owner = nativeDescriptor(actor, 'manager')!,
    entities = nativeDescriptor(f.manager, 'entities')!
  let calls = 0,
    actualCurrent = false
  try {
    nativeDefine(registry, 'get', {
      configurable: true,
      writable: true,
      value: function (this: Map<string, Entity>, key: string) {
        calls++
        return nativeApply(nativeGet, this, [key])
      },
    })
    assert.equal(query(f.manager, actor, lease), false)
    assert.equal(calls, 0)
    actualCurrent = lease.isCurrent()
    assert.equal(calls, 1, 'the ORIGINAL function retains its actual custom get call')
    restore(registry, 'get', get)
    calls = 0
    nativeDefine(registry, 'get', {
      configurable: true,
      get() {
        calls++
        return nativeGet
      },
    })
    assert.equal(query(f.manager, actor, lease), false)
    assert.equal(calls, 0)
    restore(registry, 'get', get)
    for (const [object, key, descriptor] of [
      [actor, 'id', id],
      [actor, 'manager', owner],
      [f.manager, 'entities', entities],
    ] as const) {
      nativeDefine(object, key, {
        configurable: true,
        get() {
          calls++
          return descriptor.value
        },
      })
      try {
        assert.equal(query(f.manager, actor, lease), false)
        assert.equal(calls, 0)
      } finally {
        nativeDefine(object, key, descriptor)
      }
    }
    let traps = 0
    nativeDefine(f.manager, 'entities', {
      ...entities,
      value: new Proxy(registry, {
        get() {
          traps++
          throw new Error('Map Proxy get')
        },
        getOwnPropertyDescriptor() {
          traps++
          throw new Error('Map Proxy descriptor')
        },
        getPrototypeOf() {
          traps++
          throw new Error('Map Proxy prototype')
        },
      }),
    })
    assert.equal(query(f.manager, actor, lease), false)
    assert.equal(traps, 0)
  } finally {
    restore(registry, 'get', get)
    nativeDefine(actor, 'id', id)
    nativeDefine(actor, 'manager', owner)
    nativeDefine(f.manager, 'entities', entities)
  }
  assert.equal(actualCurrent, true)
  assert.equal(query(f.manager, actor, lease), true)
  assert.equal(lease.isCurrent(), true)
})
test('native WeakRef DATA deref paths are admitted freshly and getter or custom paths are never executed by admission', async () => {
  const f = await fixture(),
    actor = f.actors[0]!,
    lease = f.manager.captureEntityAllocation(actor),
    query = api.isManagerEntityAllocationLeaseCallbackFree,
    descriptor = nativeDescriptor(WeakRef.prototype, 'deref')!,
    nativeDeref = descriptor.value
  let calls = 0,
    actualCurrent = false
  let escaped: WeakRef<object> | undefined
  try {
    nativeDefine(WeakRef.prototype, 'deref', {
      ...descriptor,
      value: function (this: WeakRef<object>) {
        escaped ??= this
        calls++
        return nativeApply(nativeDeref, this, [])
      },
    })
    const custom = query(f.manager, actor, lease)
    assert.equal(calls, 0)
    assert.equal(custom, false)
    actualCurrent = lease.isCurrent()
    assert.equal(calls, 2, 'both actual closure refs still use the ORIGINAL dynamic calls')
    calls = 0
    nativeDefine(WeakRef.prototype, 'deref', {
      configurable: true,
      get() {
        calls++
        return nativeDeref
      },
    })
    const accessor = query(f.manager, actor, lease)
    assert.equal(calls, 0)
    assert.equal(accessor, false)
  } finally {
    nativeDefine(WeakRef.prototype, 'deref', descriptor)
  }
  assert.equal(actualCurrent, true)
  assert.ok(escaped)
  nativeDefine(escaped, 'deref', {
    configurable: true,
    get() {
      calls++
      return nativeDeref
    },
  })
  try {
    assert.equal(query(f.manager, actor, lease), false, 'a restored prototype does not hide an own deref accessor')
    assert.equal(calls, 0)
    assert.equal(lease.isCurrent(), true)
    assert.equal(calls, 1)
  } finally {
    nativeDelete(escaped, 'deref')
  }
  assert.equal(query(f.manager, actor, lease), true)
  assert.equal(lease.isCurrent(), true)
})
test('mint-time fake WeakRef objects and native-brand refs with custom own deref stay unavailable after constructor restoration', async () => {
  const f = await fixture(),
    actor = f.actors[0]!,
    query = api.isManagerEntityAllocationLeaseCallbackFree,
    descriptor = nativeDescriptor(globalThis, 'WeakRef')!,
    NativeWeakRef = WeakRef,
    nativeDeref = WeakRef.prototype.deref,
    fakeLeases: ManagerModule.EntityAllocationLease[] = []
  let calls = 0
  function FakeWeakRef(this: unknown, target: object) {
    return {
      deref() {
        calls++
        return target
      },
    }
  }
  function CustomWeakRef(this: unknown, target: object) {
    const ref = new NativeWeakRef(target)
    nativeDefine(ref, 'deref', {
      configurable: true,
      value() {
        calls++
        return nativeApply(nativeDeref, ref, [])
      },
    })
    return ref
  }
  try {
    for (const constructor of [FakeWeakRef, CustomWeakRef]) {
      nativeDefine(globalThis, 'WeakRef', { ...descriptor, value: constructor })
      fakeLeases.push(f.manager.captureEntityAllocation(actor))
    }
  } finally {
    nativeDefine(globalThis, 'WeakRef', descriptor)
  }
  for (const lease of fakeLeases) {
    assert.equal(query(f.manager, actor, lease), false)
    assert.equal(calls, 0)
  }
  for (const lease of fakeLeases)
    assert.equal(lease.isCurrent(), true, 'legacy actual closure dispatch is preserved, not rewritten')
  assert.equal(calls, 4)
  let fakeNative: ManagerModule.EntityAllocationLease | undefined
  function UnbrandedNativeWeakRef(this: unknown, _target: object) {
    return { deref: nativeDeref }
  }
  try {
    nativeDefine(globalThis, 'WeakRef', { ...descriptor, value: UnbrandedNativeWeakRef })
    fakeNative = f.manager.captureEntityAllocation(actor)
  } finally {
    nativeDefine(globalThis, 'WeakRef', descriptor)
  }
  assert.equal(
    query(f.manager, actor, fakeNative!),
    false,
    'an exact native deref method does not supply the missing native WeakRef brand',
  )
  assert.equal(calls, 4)
  assert.throws(() => fakeNative!.isCurrent(), /WeakRef|incompatible receiver/)
  const lease = f.manager.captureEntityAllocation(actor)
  assert.equal(query(f.manager, actor, lease), true)
  assert.equal(lease.isCurrent(), true)
})
test('mint-time Proxy WeakRef refs are rejected without invoking saved traps', async () => {
  const f = await fixture(),
    actor = f.actors[0]!,
    query = api.isManagerEntityAllocationLeaseCallbackFree,
    descriptor = nativeDescriptor(globalThis, 'WeakRef')!,
    NativeWeakRef = WeakRef
  let traps = 0,
    lease: ManagerModule.EntityAllocationLease | undefined
  function ProxyWeakRef(this: unknown, target: object) {
    return new Proxy(new NativeWeakRef(target), {
      get() {
        traps++
        throw new Error('saved WeakRef Proxy get')
      },
      getOwnPropertyDescriptor() {
        traps++
        throw new Error('saved WeakRef Proxy descriptor')
      },
      getPrototypeOf() {
        traps++
        throw new Error('saved WeakRef Proxy prototype')
      },
    })
  }
  try {
    nativeDefine(globalThis, 'WeakRef', { ...descriptor, value: ProxyWeakRef })
    lease = f.manager.captureEntityAllocation(actor)
  } finally {
    nativeDefine(globalThis, 'WeakRef', descriptor)
  }
  assert.equal(query(f.manager, actor, lease!), false)
  assert.equal(traps, 0)
  const genuine = f.manager.captureEntityAllocation(actor)
  assert.equal(query(f.manager, actor, genuine), true)
  assert.equal(genuine.isCurrent(), true)
})
test('same pooled Entity and string id never revive old native lease admission', async () => {
  const f = await fixture(),
    actor = f.actors[0]!,
    lease = f.manager.captureEntityAllocation(actor),
    query = api.isManagerEntityAllocationLeaseCallbackFree,
    currentLease = api.readManagerEntityAllocationLeaseCurrent,
    id = actor.id
  f.manager.enableAuthorityRegistry()
  assert.equal(query(f.manager, actor, lease), true)
  assert.equal(lease.isCurrent(), true)
  assert.equal(currentLease(f.manager, actor, lease), true)
  assert.equal(currentLease(f.manager, actor, { ...lease }), null)
  f.manager.removeEntity(actor)
  assert.equal(query(f.manager, actor, lease), false)
  assert.equal(lease.isCurrent(), false)
  const next = await f.manager.newEntity(id, { Base: { prototype: 1001 } })
  assert.equal(next === actor, true, 'real pool reuse preserves the apparent outer identity')
  assert.equal(next.id, id)
  assert.equal(query(f.manager, next, lease), false)
  assert.equal(lease.isCurrent(), false)
  assert.equal(currentLease(f.manager, next, lease), false)
  const current = f.manager.captureEntityAllocation(next)
  assert.equal(query(f.manager, next, current), true)
  assert.equal(current.isCurrent(), true)
  assert.equal(currentLease(f.manager, next, current), true)
})
