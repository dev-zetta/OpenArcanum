// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: `
    export {default as Entity, readEntityNativeComponentNameCache} from './shared/entity/Entity';
    export {default as Manager} from './shared/entity/Manager';
    export {default as Utils} from './shared/misc/Utils';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'entity-component-name.ts',
    },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

test('primitive component names retain exact conversion through warm hits eviction and long-name fallback', () => {
  const names = ['', 'Base', 'KeyRing', 'HP Value', 'XML_http-Request', 'déjà Vu', 'FOO BAR', 'emoji_😀_Name']
  for (const name of names) {
    const expected = api.Utils.camelCase(name)
    assert.equal(api.Entity.componentToName(name), expected)
    assert.equal(api.Entity.componentToName(name), expected)
  }
  for (let index = 0; index < 192; index++) {
    const name = `Owned Component ${index}`
    assert.equal(api.Entity.componentToName(name), api.Utils.camelCase(name))
  }
  for (const name of names) assert.equal(api.Entity.componentToName(name), api.Utils.camelCase(name))
  const long = 'Long Component '.repeat(24)
  assert.equal(api.Entity.componentToName(long), api.Utils.camelCase(long))
  assert.equal(api.Entity.componentToName(long), api.Utils.camelCase(long))
})

test('dynamic function componentName and fallback name getters are read on every call in the original order', () => {
  const token = function Token() {},
    trace: string[] = []
  let selected: unknown = 'Health Points',
    fallback = 'Gold Value',
    failure: Error | null = null
  Object.defineProperty(token, 'componentName', {
    configurable: true,
    get() {
      trace.push('componentName')
      if (failure) throw failure
      return selected
    },
  })
  Object.defineProperty(token, 'name', {
    configurable: true,
    get() {
      trace.push('name')
      return fallback
    },
  })
  assert.equal(api.Entity.componentToName(token), 'healthPoints')
  assert.equal(api.Entity.componentToName(token), 'healthPoints')
  assert.deepEqual(trace, ['componentName', 'componentName'])
  selected = ''
  trace.length = 0
  assert.equal(api.Entity.componentToName(token), 'goldValue')
  fallback = 'New Value'
  assert.equal(api.Entity.componentToName(token), 'newValue')
  assert.deepEqual(trace, ['componentName', 'name', 'componentName', 'name'])
  selected = 'Health Points'
  failure = Error('dynamic component-name failure')
  trace.length = 0
  assert.throws(
    () => api.Entity.componentToName(token),
    error => error === failure,
  )
  assert.deepEqual(trace, ['componentName'], 'a warm primitive result cannot hide a later getter error')
})

test('component instances read the current constructor and name without reading an instance componentName', () => {
  const trace: string[] = [],
    component = {},
    first = {},
    second = {}
  let selected = first
  Object.defineProperty(first, 'name', {
    get() {
      trace.push('first.name')
      return 'First Value'
    },
  })
  Object.defineProperty(second, 'name', {
    get() {
      trace.push('second.name')
      return 'Second Value'
    },
  })
  Object.defineProperty(component, 'constructor', {
    get() {
      trace.push('constructor')
      return selected
    },
  })
  Object.defineProperty(component, 'componentName', {
    get() {
      throw Error('instance componentName must remain unread')
    },
  })
  assert.equal(api.Entity.componentToName(component), 'firstValue')
  assert.equal(api.Entity.componentToName(component), 'firstValue')
  selected = second
  assert.equal(api.Entity.componentToName(component), 'secondValue')
  assert.deepEqual(trace, ['constructor', 'first.name', 'constructor', 'first.name', 'constructor', 'second.name'])
})

test('nonstring runtime names keep coercion fallback short circuit and failures uncached', () => {
  const token: any = function Token() {},
    coercible = {
      toString() {
        return text
      },
    }
  let text = 'First Coercion'
  Object.defineProperty(token, 'componentName', { configurable: true, writable: true, value: coercible })
  assert.equal(api.Entity.componentToName(token), 'firstCoercion')
  text = 'Second Coercion'
  assert.equal(api.Entity.componentToName(token), 'secondCoercion')
  const failure = Error('coercion refused')
  coercible.toString = () => {
    throw failure
  }
  assert.throws(
    () => api.Entity.componentToName(token),
    error => error === failure,
  )
  for (const value of [27, Symbol('Owned Symbol'), new String('Boxed Value')]) {
    token.componentName = value
    assert.equal(api.Entity.componentToName(token), api.Utils.camelCase(value))
  }
  for (const value of [0, false, null, undefined]) {
    token.componentName = value
    assert.equal(api.Entity.componentToName(token), 'token')
  }
  assert.throws(() => api.Entity.componentToName(null), TypeError)
  assert.throws(() => api.Entity.componentToName(undefined), TypeError)
})

test('a warm string still reads a replaced utility converter once and preserves its receiver and errors', () => {
  const utils = api.Utils,
    previous = Object.getOwnPropertyDescriptor(utils, 'camelCase'),
    name = 'Dynamic Utility Name'
  assert.equal(api.Entity.componentToName(name), 'dynamicUtilityName')
  let gets = 0,
    calls = 0
  const custom = function (this: unknown, value: unknown) {
    assert.equal(this === utils, true)
    calls++
    return `custom:${String(value)}`
  }
  Object.defineProperty(utils, 'camelCase', {
    configurable: true,
    get() {
      gets++
      return custom
    },
  })
  try {
    assert.equal(api.Entity.componentToName(name), `custom:${name}`)
    assert.equal(api.Entity.componentToName(name), `custom:${name}`)
    assert.equal(gets, 2)
    assert.equal(calls, 2)
    const failure = Error('utility getter refused')
    Object.defineProperty(utils, 'camelCase', {
      configurable: true,
      get() {
        throw failure
      },
    })
    assert.throws(
      () => api.Entity.componentToName(name),
      error => error === failure,
    )
    Object.defineProperty(utils, 'camelCase', { configurable: true, value: null })
    assert.throws(() => api.Entity.componentToName(name), TypeError)
  } finally {
    if (previous) Object.defineProperty(utils, 'camelCase', previous)
    else delete utils.camelCase
  }
  assert.equal(api.Entity.componentToName(name), 'dynamicUtilityName')
})

test('a genuine Manager component token rename changes current field identity after a warmed lookup', async () => {
  const events = new EventEmitter(),
    raw = {
      Base: { type: 'Gold', prototype: 9076, location: [1, 1], offset: [0, 0], flags: [] },
      Item: { parent: null, invLocation: 0, weight: 1, worth: 1, flags: [] },
      Gold: { quantity: 1, flags: [] },
    },
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile() {
          return structuredClone(raw)
        },
      },
    })
  await manager.loadPrototype('9076', 'owned-component-name-gold')
  const entity = await manager.newEntity('owned-component-name-gold', { Base: { prototype: 9076 } }),
    token = entity.components.find((component: any) => api.Entity.componentToName(component) === 'gold')
  assert.ok(token)
  const previous = Object.getOwnPropertyDescriptor(token, 'componentName'),
    original = entity.gold
  let selected = 'Gold',
    reads = 0
  Object.defineProperty(token, 'componentName', {
    configurable: true,
    get() {
      reads++
      return selected
    },
  })
  try {
    assert.equal(Reflect.get(entity, api.Entity.componentToName(token)) === original, true)
    assert.equal(Reflect.get(entity, api.Entity.componentToName(token)) === original, true)
    selected = 'Base'
    assert.equal(Reflect.get(entity, api.Entity.componentToName(token)) === entity.base, true)
    assert.equal(
      Reflect.get(entity, api.Entity.componentToName(token)) === original,
      false,
      'a cached constructor must not approve the old component identity',
    )
    assert.equal(reads, 4)
  } finally {
    if (previous) Object.defineProperty(token, 'componentName', previous)
    else delete token.componentName
    manager.removeEntity(entity)
  }
})

function observedPrimitiveNameCache() {
  const descriptor = Object.getOwnPropertyDescriptor(Map.prototype, 'get')!,
    nativeGet = descriptor.value,
    name = 'OwnedNativeCache'
  let cache: any
  try {
    Object.defineProperty(Map.prototype, 'get', {
      ...descriptor,
      value: function (this: unknown, key: unknown) {
        if (!cache && key === name) cache = this
        return Reflect.apply(nativeGet, this, [key])
      },
    })
    assert.equal(api.Entity.componentToName(name), 'ownedNativeCache')
  } finally {
    Object.defineProperty(Map.prototype, 'get', descriptor)
  }
  assert.ok(cache, 'the original component method supplied the actual private cache receiver')
  return { cache, name, nativeGet, read: (key: string) => Reflect.apply(nativeGet, cache, [key]) }
}
test('pure primitive component cache query requires an actual warm value and does not load Node classifiers or warm misses', () => {
  const p = observedPrimitiveNameCache(),
    cold = 'UnwarmedNativeCache',
    query = api.readEntityNativeComponentNameCache,
    util = require('node:util'),
    types = Object.getOwnPropertyDescriptor(util, 'types')!,
    moduleOwner = Module as any,
    load = Object.getOwnPropertyDescriptor(moduleOwner, '_load')!
  let loads = 0,
    getters = 0,
    result: unknown
  assert.equal(p.read(cold), undefined)
  assert.throws(() => query(cold), /Native component-name cache path is unsupported/)
  assert.equal(p.read(cold), undefined, 'a refused cache miss does not populate private state')
  try {
    Object.defineProperty(util, 'types', {
      configurable: true,
      get() {
        getters++
        throw Error('classifier export must remain unread')
      },
    })
    Object.defineProperty(moduleOwner, '_load', {
      ...load,
      value: function (this: unknown, ...args: unknown[]) {
        if (args[0] === 'node:util') loads++
        return Reflect.apply(load.value, this, args)
      },
    })
    result = query(p.name)
  } finally {
    Object.defineProperty(moduleOwner, '_load', load)
    Object.defineProperty(util, 'types', types)
  }
  assert.equal(result, 'ownedNativeCache')
  assert.equal(loads, 0)
  assert.equal(getters, 0)
  assert.equal(api.Entity.componentToName(cold), 'unwarmedNativeCache')
  assert.equal(query(cold), 'unwarmedNativeCache')
})
test('pure primitive component cache query refuses owner getters custom methods and unknown superclass paths without dispatch', () => {
  const p = observedPrimitiveNameCache(),
    query = () => api.readEntityNativeComponentNameCache(p.name),
    entity = Object.getOwnPropertyDescriptor(api.Entity, 'componentToName')!,
    utils = Object.getOwnPropertyDescriptor(api.Utils, 'camelCase'),
    cache = Object.getOwnPropertyDescriptor(p.cache, 'get'),
    utilsBase = Object.getPrototypeOf(api.Utils),
    cacheBase = Object.getPrototypeOf(p.cache)
  let calls = 0,
    traps = 0
  const restoreUtils = () => {
      if (utils) Object.defineProperty(api.Utils, 'camelCase', utils)
      else Reflect.deleteProperty(api.Utils, 'camelCase')
    },
    restoreCache = () => {
      if (cache) Object.defineProperty(p.cache, 'get', cache)
      else Reflect.deleteProperty(p.cache, 'get')
    }
  try {
    assert.equal(query(), 'ownedNativeCache', 'actual inherited utility converter is admitted')
    Object.defineProperty(api.Entity, 'componentToName', {
      configurable: true,
      get() {
        calls++
        throw Error('Entity getter')
      },
    })
    assert.throws(query, /unsupported/)
    assert.equal(calls, 0)
    Object.defineProperty(api.Entity, 'componentToName', entity)
    Object.defineProperty(api.Entity, 'componentToName', {
      ...entity,
      value() {
        calls++
        return 'ownedNativeCache'
      },
    })
    assert.throws(query, /unsupported/)
    assert.equal(calls, 0)
    Object.defineProperty(api.Entity, 'componentToName', entity)
    Object.defineProperty(api.Utils, 'camelCase', {
      configurable: true,
      get() {
        calls++
        throw Error('Utils getter')
      },
    })
    assert.throws(query, /unsupported/)
    assert.equal(calls, 0)
    restoreUtils()
    Object.defineProperty(api.Utils, 'camelCase', {
      configurable: true,
      value() {
        calls++
        return 'ownedNativeCache'
      },
    })
    assert.throws(query, /unsupported/)
    assert.equal(calls, 0)
    restoreUtils()
    const proxy = new Proxy(function () {}, {
      get() {
        traps++
        throw Error('unknown superclass get')
      },
      getOwnPropertyDescriptor() {
        traps++
        throw Error('unknown superclass descriptor')
      },
      getPrototypeOf() {
        traps++
        throw Error('unknown superclass prototype')
      },
    })
    Object.setPrototypeOf(api.Utils, proxy)
    assert.throws(query, /unsupported/)
    assert.equal(traps, 0)
    Object.setPrototypeOf(api.Utils, utilsBase)
    Object.defineProperty(p.cache, 'get', {
      configurable: true,
      get() {
        calls++
        throw Error('cache getter')
      },
    })
    assert.throws(query, /unsupported/)
    assert.equal(calls, 0)
    restoreCache()
    Object.defineProperty(p.cache, 'get', {
      configurable: true,
      value() {
        calls++
        return 'ownedNativeCache'
      },
    })
    assert.throws(query, /unsupported/)
    assert.equal(calls, 0)
    restoreCache()
    Object.setPrototypeOf(p.cache, proxy)
    assert.throws(query, /unsupported/)
    assert.equal(traps, 0)
    Object.setPrototypeOf(p.cache, cacheBase)
    assert.equal(query(), 'ownedNativeCache', 'restored owner/cache paths receive a fresh proof')
  } finally {
    Object.defineProperty(api.Entity, 'componentToName', entity)
    restoreUtils()
    restoreCache()
    Object.setPrototypeOf(api.Utils, utilsBase)
    Object.setPrototypeOf(p.cache, cacheBase)
  }
})
test('pure primitive component cache query never inspects token objects and leaves the original warm method executing afterward', () => {
  const p = observedPrimitiveNameCache(),
    query = api.readEntityNativeComponentNameCache,
    own = Object.getOwnPropertyDescriptor(p.cache, 'get'),
    error = Object.getOwnPropertyDescriptor(globalThis, 'Error')!,
    nativeError = error.value
  let traps = 0,
    errorCalls = 0,
    originalGets = 0,
    refused = false
  const token = new Proxy(function () {}, {
    get() {
      traps++
      throw Error('token getter')
    },
    getOwnPropertyDescriptor() {
      traps++
      throw Error('token descriptor')
    },
    getPrototypeOf() {
      traps++
      throw Error('token prototype')
    },
  })
  assert.throws(() => query(token), /unsupported/)
  assert.equal(traps, 0)
  assert.throws(() => query(new String(p.name)), /unsupported/)
  assert.throws(() => query('FOO BAR'), /unsupported/)
  try {
    Object.defineProperty(globalThis, 'Error', {
      ...error,
      value: function () {
        errorCalls++
        throw new nativeError('ambient Error called')
      },
    })
    try {
      query(null)
    } catch {
      refused = true
    }
  } finally {
    Object.defineProperty(globalThis, 'Error', error)
  }
  assert.equal(refused, true)
  assert.equal(errorCalls, 0, 'refusal itself invokes only the captured Error constructor')
  assert.equal(query(p.name), 'ownedNativeCache')
  try {
    Object.defineProperty(p.cache, 'get', {
      configurable: true,
      value: function (this: unknown, key: unknown) {
        originalGets++
        return Reflect.apply(p.nativeGet, this, [key])
      },
    })
    assert.equal(api.Entity.componentToName(p.name), 'ownedNativeCache')
    assert.equal(
      originalGets,
      1,
      'the original component name method still performs its actual private cache lookup after the proof',
    )
  } finally {
    if (own) Object.defineProperty(p.cache, 'get', own)
    else Reflect.deleteProperty(p.cache, 'get')
  }
  assert.equal(query(p.name), 'ownedNativeCache')
})
