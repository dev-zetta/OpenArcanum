// SPDX-License-Identifier: GPL-3.0-or-later
// Owned native binary sources and actual Manager allocation leases. Eligibility
// never replaces the unchanged Source-row review or grants Source authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { types } = require('node:util') as typeof import('node:util')
const native =
  require('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts') as import('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts').OwnedOriginalNativeGroundCensusFixtures
let api: any,
  ordinal = 0
const own = Object.getOwnPropertyDescriptor,
  define = Object.defineProperty,
  apply = Reflect.apply,
  mapGet = Map.prototype.get,
  weakGet = WeakMap.prototype.get,
  weakSet = WeakMap.prototype.set
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalRuntimeReferences';
  export * from './server/authority/OriginalGroundReferences';export * from './server/authority/OriginalGroundSources';
  export {captureFixedAllocationStructure} from './server/authority/AuthorityFixedAllocationStructure';
  export {default as Manager} from './shared/entity/Manager';export {default as Prototype} from './shared/entity/Prototype';
  export {default as GameMap} from './shared/map/GameMap';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-selected-source-row-metadata.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
async function fixture(t: import('node:test').TestContext) {
  const source = native.createOriginalNativeGroundCensusFixture(),
    files = new Map<string, Buffer>(),
    events = new EventEmitter()
  for (const [name, bytes] of source.output.files) files.set(name, Buffer.from(bytes))
  const put = (name: string, value: unknown) => {
    const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const sources = [
      ...source.bundle.sectorSources,
      source.bundle.aggregateSource,
      ...source.bundle.prototypeSources,
    ].map((row, index) => ({
      ...put('OriginalGround/Owned/selected-row/' + index + '.bin', row.bytes),
      sourceEntry: row.sourceEntry,
    })),
    descriptor = {
      format: 'openarcanum-original-ground-sources',
      version: 2,
      maps: [{ mapId: native.MAP, census: put(native.MAP + '/OriginalGroundCensus.json', source.census), sources }],
    },
    engine = {
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          const bytes = files.get(name)
          return bytes ? JSON.parse(bytes.toString()) : null
        },
      },
    },
    manager = new api.Manager(engine)
  for (const row of source.output.entities.prototypes)
    await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
  const world = { entityManager: manager, gameEngine: engine },
    map = new api.GameMap(world, native.MAP),
    entries: { entity: any; role: 'source' }[] = [],
    prefix = 'selected-row:' + ++ordinal + ':'
  for (const [index, row] of source.output.entities.entities.entries()) {
    const entity = await manager.newEntity(prefix + index, JSON.parse(files.get(row.relativePath)!.toString()))
    entity.sourcePath = row.relativePath
    entity.map = map
    entries.push({ entity, role: 'source' })
  }
  const content = await api.loadOriginalGroundSources(descriptor, {
      world: () => entries,
      region: (id: string) => (id === native.MAP ? source.census.loadedSectorRegion : null),
      async readBytes(name: string) {
        return files.get(name)
      },
      async readJson(name: string) {
        const bytes = files.get(name)
        return bytes ? JSON.parse(bytes.toString()) : undefined
      },
      async listFiles() {
        return []
      },
    }),
    entities = entries.map(row => row.entity),
    baseline = api.captureOriginalGroundReferences(content, manager, entities),
    runtime = api.captureOriginalRuntimeReferences(content, baseline, manager, entities),
    rows = api.captureOriginalRuntimeInitialRows(runtime),
    entity = entities.find(value => value.sourcePath.endsWith('/' + native.HELD + '.json')),
    row = rows.rows.find((value: any) => value.sourcePath === entity.sourcePath),
    base = entity.base,
    raw = api.Prototype.componentStructureTarget(base) ?? base
  assert.ok(row && raw)
  assert.equal(types.isProxy(base), true, 'actual loader Base is the engine-branded component Proxy')
  assert.equal(own(raw, 'type')?.value, row.type)
  assert.equal(own(raw, 'prototype')?.value, row.prototypeId)
  t.after(() => {
    runtime.dispose()
    baseline.dispose()
    for (const current of [...manager.entities.values()]) manager.removeEntity(current)
    events.removeAllListeners()
  })
  const read = () => api.isOriginalRuntimeInitialRowMetadataCallbackFree(rows, row.key, entity, manager),
    review = () => api.reviewOriginalRuntimeInitialRow(rows, row.key, entity)
  return { source, files, manager, world, map, entities, entity, row, rows, runtime, baseline, base, raw, read, review }
}
function restore(object: object, key: PropertyKey, descriptor: PropertyDescriptor | undefined) {
  if (descriptor) define(object, key, descriptor)
  else Reflect.deleteProperty(object, key)
}
/** Temporary observation of the ORIGINAL review's real private lookup. It
 * creates no row/lease/Source role and is removed before every eligibility read. */
function observed(f: any) {
  const descriptor = own(WeakMap.prototype, 'get')!
  let binding: any, table: any
  try {
    define(WeakMap.prototype, 'get', {
      ...descriptor,
      value: function (this: WeakMap<object, unknown>, key: unknown) {
        const value = apply(weakGet, this, [key])
        if (key === f.rows) {
          binding = value
          table = this
        }
        return value
      },
    })
    f.review()
  } finally {
    define(WeakMap.prototype, 'get', descriptor)
  }
  assert.ok(binding && table)
  const selected = apply(mapGet, binding.selected, [f.row.key])
  assert.ok(selected)
  return { binding, table, selected }
}
function refuses(f: any, object: object, key: PropertyKey, descriptor: PropertyDescriptor) {
  const previous = own(object, key)
  let calls = 0,
    result: unknown
  const replacement =
    'get' in descriptor
      ? {
          ...descriptor,
          get() {
            calls++
            return descriptor.get!()
          },
        }
      : {
          ...descriptor,
          value:
            typeof descriptor.value === 'function'
              ? function (this: unknown, ...args: unknown[]) {
                  calls++
                  return apply(descriptor.value, this, args)
                }
              : descriptor.value,
        }
  try {
    define(object, key, replacement)
    result = f.read()
  } finally {
    restore(object, key, previous)
  }
  assert.equal(result, false)
  assert.equal(calls, 0)
  assert.equal(f.read(), true)
}

test('selected Source row eligibility uses genuine own DATA and protected branded Base while original review remains separate', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  assert.equal(f.read(), true)
  assert.equal(f.review() === f.row, true)
  const base = own(f.entity, 'base')!
  try {
    define(f.entity, 'base', { ...base, value: f.raw })
    assert.equal(f.read(), true)
    assert.equal(f.review() === f.row, true)
  } finally {
    define(f.entity, 'base', base)
  }
  api.captureFixedAllocationStructure(f.manager, f.entity)
  assert.equal(own(f.raw, 'type')?.configurable, false)
  assert.equal(own(f.raw, 'prototype')?.configurable, false)
  assert.equal(f.read(), true)
  assert.equal(f.review() === f.row, true)
  assert.equal(
    api.isOriginalRuntimeInitialRowMetadataCallbackFree({ ...f.rows }, f.row.key, f.entity, f.manager),
    false,
  )
  assert.equal(api.isOriginalRuntimeInitialRowMetadataCallbackFree(f.rows, 'missing', f.entity, f.manager), false)
  assert.equal(api.isOriginalRuntimeInitialRowMetadataCallbackFree(f.rows, null, f.entity, f.manager), false)
  assert.equal(api.isOriginalRuntimeInitialRowMetadataCallbackFree(f.rows, f.row.key, undefined, f.manager), false)
  assert.equal(api.isOriginalRuntimeInitialRowMetadataCallbackFree(f.rows, f.row.key, f.entity, other.manager), false)
  assert.equal(api.isOriginalRuntimeInitialRowMetadataCallbackFree(f.rows, f.row.key, other.entity, f.manager), false)
  let traps = 0
  const proxy = new Proxy(f.rows, {
    get() {
      traps++
      throw Error('unreached copied Source proxy')
    },
    getOwnPropertyDescriptor() {
      traps++
      throw Error('unreached Source descriptor proxy')
    },
  })
  assert.equal(api.isOriginalRuntimeInitialRowMetadataCallbackFree(proxy, f.row.key, f.entity, f.manager), false)
  assert.equal(traps, 0)
  f.runtime.dispose()
  assert.equal(f.read(), false)
  assert.throws(f.review, /unminted|disposed/)
  assert.equal(other.read(), true)
  other.review()
})

test('selected Source row eligibility rejects private maps and WeakRef dispatch before inspected callbacks and retries', async t => {
  const f = await fixture(t),
    { binding, table, selected } = observed(f)
  for (const key of ['rows', 'selected']) {
    const map = own(binding, key)!.value
    refuses(f, binding, key, {
      configurable: true,
      get() {
        return map
      },
    })
    refuses(f, map, 'get', {
      configurable: true,
      get() {
        return mapGet
      },
    })
    refuses(f, map, 'get', {
      configurable: true,
      value: function (this: unknown, key: unknown) {
        return apply(mapGet, this, [key])
      },
    })
  }
  refuses(f, table, 'get', {
    configurable: true,
    get() {
      return weakGet
    },
  })
  refuses(f, table, 'get', {
    configurable: true,
    value: function (this: unknown, key: unknown) {
      return apply(weakGet, this, [key])
    },
  })
  for (const record of [
    { object: binding, key: 'manager' },
    { object: selected, key: 'entity' },
  ]) {
    const reference = own(record.object, record.key)!.value
    refuses(f, reference, 'deref', {
      configurable: true,
      get() {
        return WeakRef.prototype.deref
      },
    })
    refuses(f, reference, 'deref', {
      configurable: true,
      value: function (this: WeakRef<object>) {
        return WeakRef.prototype.deref.call(this)
      },
    })
    const previous = own(record.object, record.key)!
    let traps = 0,
      result: unknown
    try {
      define(record.object, record.key, {
        ...previous,
        value: new Proxy(reference, {
          get() {
            traps++
            throw Error('unreached WeakRef proxy')
          },
          getOwnPropertyDescriptor() {
            traps++
            throw Error('unreached WeakRef descriptor')
          },
        }),
      })
      result = f.read()
    } finally {
      define(record.object, record.key, previous)
    }
    assert.equal(result, false)
    assert.equal(traps, 0)
    assert.equal(f.read(), true)
  }
  const original = apply(weakGet, table, [f.rows])
  let traps = 0,
    result: unknown
  try {
    apply(weakSet, table, [
      f.rows,
      new Proxy(binding, {
        get() {
          traps++
          throw Error('unreached private binding proxy')
        },
        getOwnPropertyDescriptor() {
          traps++
          throw Error('unreached private binding descriptor')
        },
      }),
    ])
    result = f.read()
  } finally {
    apply(weakSet, table, [f.rows, original])
  }
  assert.equal(result, false)
  assert.equal(traps, 0)
  assert.equal(f.read(), true)
  f.review()
})

test('selected Source row checks its actual selected lease independently of another binding lease and rejects retirement', async t => {
  const f = await fixture(t),
    { selected } = observed(f),
    lease = selected.allocation,
    independent = f.manager.captureEntityAllocation(f.entity)
  assert.equal(
    lease === independent,
    false,
    'a separate genuine allocation lease is not the retained selected-row lease',
  )
  assert.equal(Object.isFrozen(lease), true, 'the actual selected lease method cannot be redefined')
  const before = own(selected, 'allocation')!
  try {
    define(selected, 'allocation', { ...before, value: independent })
    assert.equal(f.read(), true)
    f.review()
  } finally {
    define(selected, 'allocation', before)
  }
  refuses(f, selected, 'allocation', {
    configurable: true,
    get() {
      return lease
    },
  })
  let calls = 0,
    result: unknown
  try {
    define(selected, 'allocation', {
      ...before,
      value: {
        isCurrent() {
          calls++
          return true
        },
      },
    })
    result = f.read()
  } finally {
    define(selected, 'allocation', before)
  }
  assert.equal(result, false)
  assert.equal(calls, 0)
  let traps = 0
  try {
    define(selected, 'allocation', {
      ...before,
      value: new Proxy(lease, {
        get() {
          traps++
          throw Error('unreached selected lease proxy')
        },
        getOwnPropertyDescriptor() {
          traps++
          throw Error('unreached selected lease descriptor')
        },
      }),
    })
    result = f.read()
  } finally {
    define(selected, 'allocation', before)
  }
  assert.equal(result, false)
  assert.equal(traps, 0)
  // Observe the real closure's two WeakRefs by executing that original once.
  // No alternate lease or private record is manufactured for this test.
  const deref = own(WeakRef.prototype, 'deref')!,
    references: WeakRef<object>[] = []
  try {
    define(WeakRef.prototype, 'deref', {
      ...deref,
      value: function (this: WeakRef<object>) {
        references.push(this)
        return apply(deref.value, this, [])
      },
    })
    assert.equal(lease.isCurrent(), true)
  } finally {
    define(WeakRef.prototype, 'deref', deref)
  }
  assert.equal(references.length, 2)
  for (const reference of references) {
    refuses(f, reference, 'deref', {
      configurable: true,
      get() {
        return deref.value
      },
    })
    refuses(f, reference, 'deref', {
      configurable: true,
      value: function (this: WeakRef<object>) {
        return apply(deref.value, this, [])
      },
    })
  }
  assert.equal(f.read(), true)
  f.review()
  f.manager.removeEntity(f.entity)
  assert.equal(f.read(), false)
  assert.throws(f.review, /does not approve/)
  const fresh = await fixture(t)
  assert.equal(fresh.read(), true)
  fresh.review()
})

test('selected Source row closes SourcePath Base and current map manager DATA without dispatching substitutions', async t => {
  const f = await fixture(t)
  for (const spec of [
    { object: f.entity, key: 'sourcePath', value: f.entity.sourcePath },
    { object: f.entity, key: 'base', value: f.base },
    { object: f.entity, key: 'map', value: f.map },
    { object: f.raw, key: 'type', value: f.row.type },
    { object: f.raw, key: 'prototype', value: f.row.prototypeId },
    { object: f.world, key: 'entityManager', value: f.manager },
  ]) {
    refuses(f, spec.object, spec.key, {
      configurable: true,
      get() {
        return spec.value
      },
    })
  }
  refuses(f, f.map, 'entityManager', {
    configurable: true,
    get() {
      return f.manager
    },
  })
  const wrong: any = { sourcePath: f.entity.sourcePath + '-foreign', type: 'Pc', prototype: f.row.prototypeId + 1 }
  for (const key of ['sourcePath', 'type', 'prototype']) {
    const object = key === 'sourcePath' ? f.entity : f.raw,
      descriptor = own(object, key)!
    try {
      define(object, key, { ...descriptor, value: wrong[key] })
      assert.equal(f.read(), false)
      assert.throws(f.review, /does not approve/)
    } finally {
      define(object, key, descriptor)
    }
    assert.equal(f.read(), true)
    f.review()
  }
  const direct = own(f.map, 'entityManager')
  try {
    define(f.map, 'entityManager', { configurable: true, value: f.manager })
    assert.equal(f.read(), true)
    f.review()
  } finally {
    restore(f.map, 'entityManager', direct)
  }
  assert.equal(f.read(), true)
})

test('selected Source row permits only the actual branded Base Proxy and fresh native Reflect dispatch', async t => {
  const f = await fixture(t),
    reflectGet = own(Reflect, 'get')!
  refuses(f, Reflect, 'get', {
    configurable: true,
    get() {
      return reflectGet.value
    },
  })
  refuses(f, Reflect, 'get', {
    configurable: true,
    value: function (this: unknown, ...args: unknown[]) {
      return apply(reflectGet.value, this, args)
    },
  })
  const descriptor = own(f.entity, 'base')!
  let traps = 0,
    result: unknown
  try {
    define(f.entity, 'base', {
      ...descriptor,
      value: new Proxy(f.raw, {
        get() {
          traps++
          throw Error('unreached unknown Base proxy')
        },
        getOwnPropertyDescriptor() {
          traps++
          throw Error('unreached unknown Base descriptor')
        },
      }),
    })
    result = f.read()
  } finally {
    define(f.entity, 'base', descriptor)
  }
  assert.equal(result, false)
  assert.equal(traps, 0)
  assert.equal(f.read(), true)
  f.review()
  const type = own(f.raw, 'type')!
  try {
    define(f.raw, 'type', { ...type, value: undefined })
    assert.equal(f.read(), false, 'inherited engine Proxy fallback is outside the own-field profile')
  } finally {
    define(f.raw, 'type', type)
  }
  assert.equal(f.read(), true)
  f.review()
})
