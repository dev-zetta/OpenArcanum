// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine loader proxies and public opaque recipes; no Source or gameplay grant.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const NativeWeakMap = WeakMap,
  nativeGet = WeakMap.prototype.get,
  nativeSet = WeakMap.prototype.set,
  nativeDelete = WeakMap.prototype.delete,
  apply = Reflect.apply
let api: any, adversarial: any
const capturedTables: WeakMap<object, unknown>[] = []
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export * from './server/authority/AuthorityRawPlanningData';export {default as Prototype} from './shared/entity/Prototype'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'alias-identity-tests.ts',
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
  function compile(name: string) {
    const compiled = new Module(__filename + '.' + name + '.bundle.cjs', module) as InstanceType<typeof Module> & {
      _compile(source: string, file: string): void
    }
    compiled.filename = __filename + '.' + name + '.bundle.cjs'
    compiled.paths = Module._nodeModulePaths(root)
    compiled._compile(built.outputFiles[0]!.text, compiled.filename)
    return compiled.exports
  }
  api = compile('ordinary')
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'WeakMap')!
  class RecordingWeakMap extends NativeWeakMap<object, unknown> {
    constructor(entries?: readonly (readonly [object, unknown])[] | null) {
      super(entries)
      capturedTables.push(this)
    }
  }
  try {
    Object.defineProperty(globalThis, 'WeakMap', { ...descriptor, value: RecordingWeakMap })
    adversarial = compile('constructor-observed')
  } finally {
    Object.defineProperty(globalThis, 'WeakMap', descriptor)
  }
})
function methods(owner: any, kind: 'Raw' | 'Lookup') {
  const p = 'Authority' + kind + 'Planning'
  return {
    create: owner['create' + p + 'Data'],
    own: owner['read' + p + 'Own'],
    map: owner['read' + p + 'Map'],
    assert: owner['assert' + p + 'Data'],
    dispose: owner['dispose' + p + 'Data'],
  }
}
function instrumentedProxy(owner: any, target: object) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'Proxy')!,
    NativeProxy = Proxy,
    counter = { traps: 0 }
  function RecordingProxy(object: object, handler: ProxyHandler<object>) {
    return new NativeProxy(object, {
      ...handler,
      get(t, k, r) {
        counter.traps++
        return handler.get ? apply(handler.get, handler, [t, k, r]) : Reflect.get(t, k, r)
      },
      getOwnPropertyDescriptor(t, k) {
        counter.traps++
        return handler.getOwnPropertyDescriptor
          ? apply(handler.getOwnPropertyDescriptor, handler, [t, k])
          : Reflect.getOwnPropertyDescriptor(t, k)
      },
      getPrototypeOf(t) {
        counter.traps++
        return handler.getPrototypeOf ? apply(handler.getPrototypeOf, handler, [t]) : Reflect.getPrototypeOf(t)
      },
    })
  }
  try {
    Object.defineProperty(globalThis, 'Proxy', { ...descriptor, value: RecordingProxy })
    return { proxy: owner.Prototype.wrapComponentToProxy('owned', {}, target, {}), counter }
  } finally {
    Object.defineProperty(globalThis, 'Proxy', descriptor)
  }
}
for (const kind of ['Raw', 'Lookup'] as const) {
  test(kind + ' genuine alias assertions preserve shared target checks and fresh DATA without Proxy traps', () => {
    const m = methods(api, kind),
      recipe = m.create(),
      target = { n: 7 },
      observed = instrumentedProxy(api, target),
      map = new Map([[target, observed.proxy]]),
      descriptor = Object.getOwnPropertyDescriptor(target, 'n')!
    try {
      m.map(recipe, map)
      m.own(recipe, observed.proxy, 'n')
      m.own(recipe, target, '_prototype')
      for (let index = 0; index < 3; index++) m.assert(recipe)
      target.n = 8
      assert.throws(() => m.assert(recipe), /edge changed: n/)
      target.n = 7
      m.assert(recipe)
      Object.defineProperty(target, 'n', { ...descriptor, enumerable: false })
      assert.throws(() => m.assert(recipe), /edge changed: n/)
      Object.defineProperty(target, 'n', descriptor)
      m.assert(recipe)
      assert.equal(
        observed.counter.traps,
        0,
        'actual loader Proxy traps must remain uninvoked by DATA capture/assertion',
      )
    } finally {
      Object.defineProperty(target, 'n', descriptor)
      m.dispose(recipe)
    }
  })
  for (const cached of [false, true])
    test(
      kind + ' freshly checks actual loader mapping with ' + (cached ? 'cached' : 'uncached') + ' expected target',
      () => {
        const m = methods(adversarial, kind),
          recipe = m.create(),
          target = { n: 7 },
          proxy = adversarial.Prototype.wrapComponentToProxy('owned', {}, target, {}),
          registered = { n: 7 },
          holder = { registered },
          unregistered = { n: 7 }
        m.own(recipe, holder, 'registered')
        if (cached) m.map(recipe, new Map([[target, 7]]))
        m.own(recipe, proxy, 'n')
        const maps = capturedTables.filter(table => apply(nativeGet, table, [proxy]) === target)
        assert.equal(maps.length, 1, 'transparent constructor observation must identify one actual factory mapping')
        const mapping = maps[0]!
        try {
          m.assert(recipe)
          for (const replacement of [registered, unregistered]) {
            try {
              apply(nativeSet, mapping, [proxy, replacement])
              assert.throws(() => m.assert(recipe), /loader proxy target changed/)
            } finally {
              apply(nativeSet, mapping, [proxy, target])
            }
            m.assert(recipe)
          }
          try {
            apply(nativeDelete, mapping, [proxy])
            assert.throws(() => m.assert(recipe), /loader proxy target changed/)
          } finally {
            apply(nativeSet, mapping, [proxy, target])
          }
          m.assert(recipe)
        } finally {
          apply(nativeSet, mapping, [proxy, target])
          m.dispose(recipe)
        }
      },
    )
}
function abandonedProxy(kind: 'Raw' | 'Lookup') {
  const m = methods(api, kind),
    recipe = m.create(),
    target = { n: 7 },
    proxy = api.Prototype.wrapComponentToProxy('owned', {}, target, {})
  m.own(recipe, proxy, 'n')
  m.assert(recipe)
  return { recipe, target, weak: new WeakRef(proxy) }
}
async function requireCollected(weak: WeakRef<object>) {
  const gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
  assert.equal(typeof gc, 'function', 'Root must use real --expose-gc; no skipped proof')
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
  assert.equal(cleared, true, 'actual loader Proxy must collect within20 bounded jobs while target remains live')
}
for (const kind of ['Raw', 'Lookup'] as const)
  test(kind + ' refuses a genuinely collected loader Proxy while its raw target remains live', async () => {
    const f = abandonedProxy(kind),
      m = methods(api, kind)
    try {
      await requireCollected(f.weak)
      assert.equal(f.target.n, 7)
      assert.throws(() => m.assert(f.recipe), /loader proxy target changed/)
    } finally {
      m.dispose(f.recipe)
    }
  })
