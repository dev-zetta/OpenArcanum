// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents:
          "export {default as Manager} from './shared/entity/Manager';export {default as Prototype,readPrototypeNativeComponentGetTarget} from './shared/entity/Prototype';",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    }),
    compiled = new Module(__filename + '.bundle.cjs', module) as import('node:module') & {
      _compile(source: string, filename: string): void
    }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
async function nativeProxyFixture() {
  const document = {
      Base: { type: 'Scenery', prototype: 1000, location: [4, 5], offset: [0, 0], flags: [] },
      Scenery: { flags: [] },
    },
    events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile() {
          return structuredClone(document)
        },
      },
    })
  await manager.loadPrototype('1000', '1000')
  const entity = await manager.newEntity('owned-native-get', structuredClone(document))
  entity.map = { id: 'Owned', entityManager: manager, world: { events } }
  return { manager, entity, proxy: entity.base }
}
test('genuine loader proxy get metadata preserves original reads without granting immutable fields or liveness', async () => {
  const f = await nativeProxyFixture(),
    proxy = f.proxy,
    target = api.Prototype.componentStructureTarget(proxy),
    get = Reflect.get
  assert.ok(target && target !== proxy)
  assert.equal(api.readPrototypeNativeComponentGetTarget(proxy) === target, true, 'same native get target')
  for (const key of ['type', 'prototype', 'location', 'offset', 'flags', '_prototype'])
    assert.equal(
      get(proxy, key) === get(target, key),
      true,
      'actual original trap returns the actual target/prototype value',
    )
  const value = { owned: true }
  Object.defineProperty(target, 'ownedGetProbe', { value, writable: true, configurable: true })
  assert.equal(get(proxy, 'ownedGetProbe') === value, true, 'same actual field value')
  assert.equal(api.readPrototypeNativeComponentGetTarget(proxy) === target, true, 'same native get target')
  const replacement = { owned: false }
  Object.defineProperty(target, 'ownedGetProbe', { value: replacement, writable: true, configurable: true })
  assert.equal(get(proxy, 'ownedGetProbe') === replacement, true, 'metadata query never caches a field verdict')
  f.entity.base.location.x++
  f.entity.base.flags.add('Off')
  assert.equal(api.readPrototypeNativeComponentGetTarget(proxy) === target, true, 'same native get target')
  assert.equal(get(proxy, 'location').x, 5)
  assert.equal(get(proxy, 'flags').has('Off'), true)
})
test('unknown and custom-constructor proxies cannot obtain the private original get-handler mint', async () => {
  const NativeProxy = Proxy,
    nativeGet = Reflect.get,
    descriptor = Object.getOwnPropertyDescriptor(globalThis, 'Proxy')!,
    target = { probe: 1 },
    prototype = {},
    handlers: any[] = []
  let gets = 0,
    prototypes = 0
  const unknown = new NativeProxy(target, {
      get(t, k, r) {
        gets++
        return nativeGet(t, k, r)
      },
      getPrototypeOf(t) {
        prototypes++
        return Object.getPrototypeOf(t)
      },
    }),
    revocable = NativeProxy.revocable(target, {
      get() {
        gets++
        return 1
      },
    })
  assert.equal(api.readPrototypeNativeComponentGetTarget(unknown) === null, true, 'unknown target unavailable')
  revocable.revoke()
  assert.equal(api.readPrototypeNativeComponentGetTarget(revocable.proxy) === null, true, 'revoked target unavailable')
  assert.equal(api.readPrototypeNativeComponentGetTarget({ ...target }) === null, true, 'copied target unavailable')
  assert.deepEqual([gets, prototypes], [0, 0])
  let result: any
  try {
    Object.defineProperty(globalThis, 'Proxy', {
      ...descriptor,
      value: function (value: object, handler: object) {
        handlers.push(handler)
        return new NativeProxy(value, handler)
      },
    })
    result = api.Prototype.wrapComponentToProxy('owned', {}, target, prototype)
  } finally {
    Object.defineProperty(globalThis, 'Proxy', descriptor)
  }
  assert.ok(handlers.length > 0)
  assert.equal(
    api.Prototype.componentStructureTarget(result) === target,
    true,
    'legacy target association alone is insufficient',
  )
  assert.equal(api.readPrototypeNativeComponentGetTarget(result) === null, true, 'unminted target unavailable')
  Object.defineProperty(handlers.at(-1), 'get', {
    configurable: true,
    value() {
      gets++
      return 23
    },
  })
  assert.equal(api.readPrototypeNativeComponentGetTarget(result) === null, true, 'unminted target unavailable')
  assert.equal(gets, 0, 'query never invokes an escaped handler')
  assert.equal(nativeGet(result, 'probe'), 23)
  assert.equal(gets, 1, 'actual custom-handler control still executes normally')
})
test('get metadata refuses live Reflect accessors and custom dispatch before inspected callbacks and recovers', async () => {
  const f = await nativeProxyFixture(),
    reflect = Reflect,
    get = reflect.get,
    globalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'Reflect')!,
    getDescriptor = Object.getOwnPropertyDescriptor(reflect, 'get')!,
    target = api.Prototype.componentStructureTarget(f.proxy)
  let globalReads = 0,
    getReads = 0,
    customCalls = 0
  try {
    Object.defineProperty(globalThis, 'Reflect', {
      configurable: true,
      get() {
        globalReads++
        return reflect
      },
    })
    assert.equal(api.readPrototypeNativeComponentGetTarget(f.proxy) === null, true, 'changed dispatch unavailable')
    assert.equal(globalReads, 0)
  } finally {
    Object.defineProperty(globalThis, 'Reflect', globalDescriptor)
  }
  try {
    Object.defineProperty(reflect, 'get', {
      configurable: true,
      get() {
        getReads++
        return get
      },
    })
    assert.equal(api.readPrototypeNativeComponentGetTarget(f.proxy) === null, true, 'changed dispatch unavailable')
    assert.equal(getReads, 0)
  } finally {
    Object.defineProperty(reflect, 'get', getDescriptor)
  }
  try {
    Object.defineProperty(reflect, 'get', {
      ...getDescriptor,
      value: function (...args: any[]) {
        customCalls++
        return Reflect.apply(get, reflect, args)
      },
    })
    assert.equal(api.readPrototypeNativeComponentGetTarget(f.proxy) === null, true, 'changed dispatch unavailable')
    assert.equal(customCalls, 0)
    assert.equal(get(f.proxy, 'type'), 'Scenery')
    assert.equal(customCalls, 1, 'only the real original trap consumes live get dispatch')
  } finally {
    Object.defineProperty(reflect, 'get', getDescriptor)
  }
  assert.equal(api.readPrototypeNativeComponentGetTarget(f.proxy) === target, true, 'same native get target')
  assert.equal(get(f.proxy, 'type'), 'Scenery')
})
