// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine Manager-created modern fixed structures, not Source/fence grants.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as Manager} from './shared/entity/Manager';
  export {captureAuthorityReferenceInitialWorld} from './server/authority/AuthorityReferenceUniverse';
  export {getFixedAllocationStructure,assertFixedAllocationStructureIdentity,isFixedAllocationStructureIdentityCallbackFree} from './server/authority/AuthorityFixedAllocationStructure';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-fixed-identity-purity.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
async function fixture(t: import('node:test').TestContext) {
  const documents: any = {
      16086: {
        Base: { type: 'Pc', prototype: 16086, flags: [], location: [2, 3], offset: [0, 0] },
        Critter: { flags: [] },
      },
      1000: {
        Base: { type: 'Scenery', prototype: 1000, flags: [], location: [4, 5], offset: [0, 0] },
        Scenery: { flags: [] },
      },
    },
    events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents[id])
        },
      },
    })
  for (const id of Object.keys(documents)) await manager.loadPrototype(id, id)
  const player = await manager.newEntity('0', structuredClone(documents[16086])),
    entity = await manager.newEntity('owned:fixed-scenery', structuredClone(documents[1000])),
    map: any = { id: 'owned-fixed-map', entityManager: manager, world: { events } },
    maps = new Map([[map.id, map]])
  player.sourcePath = 'owned/16086.json'
  entity.sourcePath = 'owned/1000.json'
  player.map = map
  entity.map = map
  const initial = api.captureAuthorityReferenceInitialWorld({
      manager,
      maps,
      player,
      modernInitial: [entity],
      contentIdentity: 'a'.repeat(64),
      fixedInitialStructure: true,
    }),
    proof = api.getFixedAllocationStructure(manager, entity)
  assert.ok(proof, 'the actual initial owner minted a genuine fixed structure')
  t.after(() => {
    initial.dispose()
    for (const current of [...manager.entities.values()]) manager.removeEntity(current)
    events.removeAllListeners()
  })
  return { manager, entity, player, proof, prototype: manager.prototypes.get('1000') }
}
function restore(object: object, key: PropertyKey, descriptor: PropertyDescriptor | undefined) {
  if (descriptor) Object.defineProperty(object, key, descriptor)
  else Reflect.deleteProperty(object, key)
}
/** Observe the actual existing WeakMap access in the unchanged identity call.
 * This negative-test hook grants no new record/proof and is restored first. */
function bindingOf(f: any) {
  const descriptor = Object.getOwnPropertyDescriptor(WeakMap.prototype, 'get')!,
    native = descriptor.value,
    apply = Reflect.apply
  let binding: any, table: any
  try {
    Object.defineProperty(WeakMap.prototype, 'get', {
      ...descriptor,
      value: function (this: WeakMap<object, unknown>, key: unknown) {
        const value = apply(native, this, [key])
        if (key === f.proof) {
          binding = value
          table = this
        }
        return value
      },
    })
    api.assertFixedAllocationStructureIdentity(f.proof, f.manager, f.entity)
  } finally {
    Object.defineProperty(WeakMap.prototype, 'get', descriptor)
  }
  assert.ok(binding && table, 'actual identity read exposed its own genuine record to the temporary observer')
  return { binding, table }
}

test('fixed identity eligibility requires the actual proof tuple and stays fresh after genuine allocation retirement', async t => {
  const f = await fixture(t),
    foreign = await fixture(t),
    read = () => api.isFixedAllocationStructureIdentityCallbackFree(f.proof, f.manager, f.entity)
  assert.equal(read(), true)
  api.assertFixedAllocationStructureIdentity(f.proof, f.manager, f.entity)
  assert.equal(api.isFixedAllocationStructureIdentityCallbackFree({ ...f.proof }, f.manager, f.entity), false)
  assert.equal(api.isFixedAllocationStructureIdentityCallbackFree(f.proof, foreign.manager, f.entity), false)
  assert.equal(api.isFixedAllocationStructureIdentityCallbackFree(f.proof, f.manager, foreign.entity), false)
  let traps = 0
  assert.equal(
    api.isFixedAllocationStructureIdentityCallbackFree(
      new Proxy(f.proof, {
        get() {
          traps++
          throw Error('unreached proof get')
        },
        getOwnPropertyDescriptor() {
          traps++
          throw Error('unreached proof descriptor')
        },
      }),
      f.manager,
      f.entity,
    ),
    false,
  )
  assert.equal(traps, 0)
  f.manager.removeEntity(f.entity)
  assert.equal(read(), false, 'retirement never inherits a previous eligibility result')
  assert.throws(
    () => api.assertFixedAllocationStructureIdentity(f.proof, f.manager, f.entity),
    /foreign or expired allocation/,
  )
})

test('fixed identity eligibility inspects actual binding DATA and all native WeakRef paths without invoking substitutions', async t => {
  const f = await fixture(t),
    { binding } = bindingOf(f),
    read = () => api.isFixedAllocationStructureIdentityCallbackFree(f.proof, f.manager, f.entity)
  for (const key of ['manager', 'entity', 'prototype']) {
    const descriptor = Object.getOwnPropertyDescriptor(binding, key)!,
      reference = descriptor.value,
      deref = Object.getOwnPropertyDescriptor(reference, 'deref')
    let calls = 0
    try {
      Object.defineProperty(binding, key, {
        configurable: true,
        get() {
          calls++
          return reference
        },
      })
      const value = read()
      assert.equal(value, false)
      assert.equal(calls, 0)
    } finally {
      Object.defineProperty(binding, key, descriptor)
    }
    try {
      Object.defineProperty(reference, 'deref', {
        configurable: true,
        get() {
          calls++
          return WeakRef.prototype.deref
        },
      })
      const value = read()
      assert.equal(value, false)
      assert.equal(calls, 0)
    } finally {
      restore(reference, 'deref', deref)
    }
    try {
      Object.defineProperty(reference, 'deref', {
        configurable: true,
        value() {
          calls++
          throw Error('unreached native deref replacement')
        },
      })
      const value = read()
      assert.equal(value, false)
      assert.equal(calls, 0)
    } finally {
      restore(reference, 'deref', deref)
    }
    let traps = 0
    try {
      Object.defineProperty(binding, key, {
        ...descriptor,
        value: new Proxy(reference, {
          get() {
            traps++
            throw Error('unreached ref get')
          },
          getOwnPropertyDescriptor() {
            traps++
            throw Error('unreached ref descriptor')
          },
        }),
      })
      const value = read()
      assert.equal(value, false)
      assert.equal(traps, 0)
    } finally {
      Object.defineProperty(binding, key, descriptor)
    }
    assert.equal(read(), true)
    api.assertFixedAllocationStructureIdentity(f.proof, f.manager, f.entity)
  }
})

test('fixed identity eligibility rejects a shadowed private WeakMap get or proxy record before dispatch and retries honestly', async t => {
  const f = await fixture(t),
    { binding, table } = bindingOf(f),
    own = Object.getOwnPropertyDescriptor(table, 'get'),
    nativeSet = WeakMap.prototype.set,
    read = () => api.isFixedAllocationStructureIdentityCallbackFree(f.proof, f.manager, f.entity)
  let calls = 0
  try {
    Object.defineProperty(table, 'get', {
      configurable: true,
      get() {
        calls++
        return WeakMap.prototype.get
      },
    })
    const value = read()
    assert.equal(value, false)
    assert.equal(calls, 0)
  } finally {
    restore(table, 'get', own)
  }
  try {
    Object.defineProperty(table, 'get', {
      configurable: true,
      value() {
        calls++
        throw Error('unreached WeakMap method')
      },
    })
    const value = read()
    assert.equal(value, false)
    assert.equal(calls, 0)
  } finally {
    restore(table, 'get', own)
  }
  let traps = 0
  try {
    Reflect.apply(nativeSet, table, [
      f.proof,
      new Proxy(binding, {
        get() {
          traps++
          throw Error('unreached binding get')
        },
        getOwnPropertyDescriptor() {
          traps++
          throw Error('unreached binding descriptor')
        },
      }),
    ])
    assert.equal(read(), false)
    assert.equal(traps, 0)
  } finally {
    Reflect.apply(nativeSet, table, [f.proof, binding])
  }
  assert.equal(read(), true)
  api.assertFixedAllocationStructureIdentity(f.proof, f.manager, f.entity)
})

test('fixed identity eligibility fences actual captured method call while ignoring unconsumed public method shadows', async t => {
  const f = await fixture(t),
    read = () => api.isFixedAllocationStructureIdentityCallbackFree(f.proof, f.manager, f.entity)
  let calls = 0
  for (const key of ['isFixedEntityAllocationCurrent', 'isFixedPrototypeAllocationCurrent']) {
    const method = api.Manager.prototype[key],
      own = Object.getOwnPropertyDescriptor(method, 'call')
    try {
      Object.defineProperty(method, 'call', {
        configurable: true,
        get() {
          calls++
          return Function.prototype.call
        },
      })
      const value = read()
      assert.equal(value, false)
      assert.equal(calls, 0)
    } finally {
      restore(method, 'call', own)
    }
    try {
      Object.defineProperty(method, 'call', {
        configurable: true,
        value() {
          calls++
          throw Error('unreached Function.call shadow')
        },
      })
      const value = read()
      assert.equal(value, false)
      assert.equal(calls, 0)
    } finally {
      restore(method, 'call', own)
    }
  }
  const undo: (() => void)[] = []
  try {
    for (const key of ['isFixedEntityAllocationCurrent', 'isFixedPrototypeAllocationCurrent']) {
      const descriptor = Object.getOwnPropertyDescriptor(f.manager, key)
      undo.push(() => restore(f.manager, key, descriptor))
      Object.defineProperty(f.manager, key, {
        configurable: true,
        value() {
          calls++
          throw Error('unreached instance method')
        },
      })
    }
    for (const map of [f.manager.entities, f.manager.prototypes]) {
      const descriptor = Object.getOwnPropertyDescriptor(map, 'get')
      undo.push(() => restore(map, 'get', descriptor))
      Object.defineProperty(map, 'get', {
        configurable: true,
        value() {
          calls++
          throw Error('unreached public Map.get')
        },
      })
    }
    assert.equal(read(), true)
    api.assertFixedAllocationStructureIdentity(f.proof, f.manager, f.entity)
    assert.equal(calls, 0)
  } finally {
    for (let i = undo.length - 1; i >= 0; i--) undo[i]!()
  }
  assert.equal(read(), true)
})
