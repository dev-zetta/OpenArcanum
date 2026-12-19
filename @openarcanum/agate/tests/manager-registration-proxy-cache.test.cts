// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const util = require('node:util') as typeof import('node:util'),
  nativeTypes = util.types,
  nativeProxy = nativeTypes.isProxy
async function freshManagerModule(): Promise<any> {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: `export {default as Manager,isManagerNativeRegistrationProxyCheckCurrent,matchesManagerNativeRegistrationProxyCheck,reviewManagerNativeRegistrationPreflight,readManagerNativeRegistrationPhase} from './shared/entity/Manager';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-manager-classifier-cache.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  return compiled.exports
}
function manager(api: any) {
  return new api.Manager({
    options: { headless: true },
    events: new EventEmitter(),
    assetLoader: {
      loadJsonFile() {
        throw new Error('empty genuine registration loads no asset')
      },
    },
  })
}

test('Manager classifier metadata stays cold until real preflight and compares without callbacks or Node access', async () => {
  const api = await freshManagerModule()
  assert.equal(api.isManagerNativeRegistrationProxyCheckCurrent(nativeProxy), false)
  const owner = manager(api),
    before = owner.entities,
    registration = owner.prepareStagedEntities([]),
    registry = registration.entityRegistry
  assert.equal(registry !== before, true, 'separate candidate registry')
  assert.equal(owner.entities === before, true)
  let reviews = 0
  try {
    assert.equal(
      api.isManagerNativeRegistrationProxyCheckCurrent(nativeProxy),
      false,
      'a registration phase read is not a classifier warmup',
    )
    assert.equal(api.readManagerNativeRegistrationPhase(owner, registration, registry), 'prepared')
    api.reviewManagerNativeRegistrationPreflight(owner, registration, registry, <T,>(body: () => T): T => {
      reviews++
      return body()
    })
    assert.equal(reviews, 1)
    assert.equal(api.isManagerNativeRegistrationProxyCheckCurrent(nativeProxy), true)
    let inputCalls = 0
    const fake = new Proxy(
      function () {
        inputCalls++
        return false
      },
      {
        apply() {
          inputCalls++
          return false
        },
        get() {
          inputCalls++
          throw new Error('metadata input must not be inspected')
        },
      },
    )
    assert.equal(api.isManagerNativeRegistrationProxyCheckCurrent(fake), false)
    assert.equal(api.isManagerNativeRegistrationProxyCheckCurrent(undefined), false)
    assert.equal(inputCalls, 0)
    const typesSlot = Object.getOwnPropertyDescriptor(util, 'types')!,
      loadSlot = Object.getOwnPropertyDescriptor(Module, '_load')!,
      load = loadSlot.value
    assert.equal(typesSlot.configurable, true)
    assert.equal(typeof load, 'function')
    let exportsRead = 0,
      loads = 0,
      result = false
    try {
      Object.defineProperty(util, 'types', {
        configurable: true,
        get() {
          exportsRead++
          return nativeTypes
        },
      })
      Object.defineProperty(Module, '_load', {
        ...loadSlot,
        value: function (...args: unknown[]) {
          loads++
          return Reflect.apply(load, this, args)
        },
      })
      result = api.isManagerNativeRegistrationProxyCheckCurrent(nativeProxy)
    } finally {
      Object.defineProperty(util, 'types', typesSlot)
      Object.defineProperty(Module, '_load', loadSlot)
    }
    assert.equal(result, true)
    assert.equal(exportsRead, 0)
    assert.equal(loads, 0)
  } finally {
    registration.rollback()
  }
  assert.equal(owner.entities === before, true)
})

test('Manager metadata rejects a genuinely cached custom classifier after the public export is restored', async () => {
  const api = await freshManagerModule(),
    owner = manager(api),
    before = owner.entities,
    registration = owner.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    slot = Object.getOwnPropertyDescriptor(nativeTypes, 'isProxy')!
  assert.equal(api.isManagerNativeRegistrationProxyCheckCurrent(nativeProxy), false)
  let calls = 0
  const custom = (value: unknown): boolean => {
    calls++
    return nativeProxy(value)
  }
  try {
    try {
      Object.defineProperty(nativeTypes, 'isProxy', { ...slot, value: custom })
      api.reviewManagerNativeRegistrationPreflight(owner, registration, registry, <T,>(body: () => T): T => body())
    } finally {
      Object.defineProperty(nativeTypes, 'isProxy', slot)
    }
    assert.ok(calls > 0, 'the actual native preflight DATA admission initialized and consumed its own cache')
    calls = 0
    assert.equal(nativeTypes.isProxy, nativeProxy)
    assert.equal(
      api.isManagerNativeRegistrationProxyCheckCurrent(nativeProxy),
      false,
      'restoring the public export cannot approve the different private cached pointer',
    )
    assert.equal(
      api.isManagerNativeRegistrationProxyCheckCurrent(custom),
      true,
      'this query reports identity only and grants no callback purity',
    )
    assert.equal(api.readManagerNativeRegistrationPhase(owner, registration, registry), 'prepared')
    assert.equal(calls, 0)
    registration.preflight()
    assert.equal(calls, 0, 'the full original ordinary preflight remains unchanged')
  } finally {
    Object.defineProperty(nativeTypes, 'isProxy', slot)
    registration.rollback()
  }
  assert.equal(owner.entities === before, true)
  const retry = owner.prepareStagedEntities([])
  try {
    retry.preflight()
    assert.equal(api.readManagerNativeRegistrationPhase(owner, retry, retry.entityRegistry), 'prepared')
    assert.equal(api.isManagerNativeRegistrationProxyCheckCurrent(nativeProxy), false)
  } finally {
    retry.rollback()
  }
  assert.equal(owner.entities === before, true)
  assert.equal(calls, 0)
})

test('Manager cold builtin proof stays unwarmed rejects unknown metadata and initializes only at real preflight', async () => {
  const api = await freshManagerModule(),
    owner = manager(api),
    before = owner.entities,
    registration = owner.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    typesSlot = Object.getOwnPropertyDescriptor(util, 'types')!,
    classifierSlot = Object.getOwnPropertyDescriptor(nativeTypes, 'isProxy')!,
    processSlot = Object.getOwnPropertyDescriptor(globalThis, 'process')!,
    loadSlot = Object.getOwnPropertyDescriptor(Module, '_load')!
  assert.equal(api.isManagerNativeRegistrationProxyCheckCurrent(nativeProxy), false)
  assert.equal(api.matchesManagerNativeRegistrationProxyCheck(nativeProxy), true)
  assert.equal(
    api.isManagerNativeRegistrationProxyCheckCurrent(nativeProxy),
    false,
    'the cold identity query writes no classifier cache',
  )
  let traps = 0,
    getters = 0,
    processReads = 0,
    result = true
  try {
    const fakeNamespace = new Proxy(nativeTypes, {
      get() {
        traps++
        throw new Error('unexpected namespace get')
      },
      getOwnPropertyDescriptor() {
        traps++
        throw new Error('unexpected namespace descriptor')
      },
      getPrototypeOf() {
        traps++
        throw new Error('unexpected namespace prototype')
      },
    })
    try {
      Object.defineProperty(util, 'types', { ...typesSlot, value: fakeNamespace })
      result = api.matchesManagerNativeRegistrationProxyCheck(nativeProxy)
    } finally {
      Object.defineProperty(util, 'types', typesSlot)
    }
    assert.equal(result, false)
    assert.equal(traps, 0, 'the public namespace alias is compared to canonical builtin before inspection')
    try {
      Object.defineProperty(nativeTypes, 'isProxy', {
        configurable: true,
        get() {
          getters++
          return nativeProxy
        },
      })
      result = api.matchesManagerNativeRegistrationProxyCheck(nativeProxy)
    } finally {
      Object.defineProperty(nativeTypes, 'isProxy', classifierSlot)
    }
    assert.equal(result, false)
    assert.equal(getters, 0)
    try {
      Object.defineProperty(globalThis, 'process', {
        configurable: true,
        get() {
          processReads++
          throw new Error('unexpected process getter')
        },
      })
      result = api.matchesManagerNativeRegistrationProxyCheck(nativeProxy)
    } finally {
      Object.defineProperty(globalThis, 'process', processSlot)
    }
    assert.equal(result, false)
    assert.equal(processReads, 0, 'changed process accessor is refused before global identifier resolution')
    try {
      Reflect.deleteProperty(globalThis, 'process')
      result = api.matchesManagerNativeRegistrationProxyCheck(nativeProxy)
    } finally {
      Object.defineProperty(globalThis, 'process', processSlot)
    }
    assert.equal(result, false, 'an absent process cannot admit the Node-only cold path')
    assert.equal(api.isManagerNativeRegistrationProxyCheckCurrent(nativeProxy), false)
    let loads = 0,
      reviews = 0
    try {
      Object.defineProperty(Module, '_load', {
        ...loadSlot,
        value: function () {
          loads++
          throw new Error('cold native acquisition must bypass Module loader hooks')
        },
      })
      assert.equal(api.matchesManagerNativeRegistrationProxyCheck(nativeProxy), true)
      assert.equal(api.isManagerNativeRegistrationProxyCheckCurrent(nativeProxy), false)
      api.reviewManagerNativeRegistrationPreflight(owner, registration, registry, <T,>(body: () => T): T => {
        reviews++
        return body()
      })
    } finally {
      Object.defineProperty(Module, '_load', loadSlot)
    }
    assert.equal(loads, 0)
    assert.equal(reviews, 1)
    assert.equal(api.isManagerNativeRegistrationProxyCheckCurrent(nativeProxy), true)
    assert.equal(api.matchesManagerNativeRegistrationProxyCheck(nativeProxy), true)
    assert.equal(api.readManagerNativeRegistrationPhase(owner, registration, registry), 'prepared')
  } finally {
    Object.defineProperty(util, 'types', typesSlot)
    Object.defineProperty(nativeTypes, 'isProxy', classifierSlot)
    Object.defineProperty(globalThis, 'process', processSlot)
    Object.defineProperty(Module, '_load', loadSlot)
    registration.rollback()
  }
  assert.equal(owner.entities === before, true)
})
