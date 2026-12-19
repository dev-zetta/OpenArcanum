// SPDX-License-Identifier: GPL-3.0-or-later
// Real opaque recipes on owned DATA; no Source, allocation or gameplay grant.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export * from './server/authority/AuthorityRawPlanningData';export {default as Prototype} from './shared/entity/Prototype'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'physical-lookup-planning.ts',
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
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const lookup = () => api.createAuthorityLookupPlanningData(),
  raw = () => api.createAuthorityRawPlanningData()

test('Raw and Lookup have separate runtime kinds and wrong-purpose disposal retires neither genuine capability', () => {
  const r = raw(),
    l = lookup(),
    o = { n: 7 },
    copy = { ...l }
  try {
    api.readAuthorityRawPlanningOwn(r, o, 'n')
    api.readAuthorityLookupPlanningOwn(l, o, 'n')
    assert.throws(() => api.readAuthorityRawPlanningOwn(l, o, 'n'), /foreign or disposed/)
    assert.throws(() => api.readAuthorityLookupPlanningOwn(r, o, 'n'), /foreign or disposed/)
    assert.throws(() => api.assertAuthorityRawPlanningData(l), /foreign or disposed/)
    assert.throws(() => api.assertAuthorityLookupPlanningData(r), /foreign or disposed/)
    assert.throws(() => api.readAuthorityLookupPlanningOwn(copy, o, 'n'), /foreign or disposed/)
    api.disposeAuthorityRawPlanningData(l)
    api.disposeAuthorityLookupPlanningData(r)
    api.disposeAuthorityLookupPlanningData(copy)
    api.assertAuthorityRawPlanningData(r)
    api.assertAuthorityLookupPlanningData(l)
  } finally {
    api.disposeAuthorityRawPlanningData(r)
    api.disposeAuthorityLookupPlanningData(l)
  }
  assert.throws(() => api.assertAuthorityRawPlanningData(r), /foreign or disposed/)
  assert.throws(() => api.assertAuthorityLookupPlanningData(l), /foreign or disposed/)
})

test('Lookup ignores unvisited prototypes but retains fresh DATA, descriptor flags, signed primitives and exact collection membership', () => {
  const r = raw(),
    l = lookup(),
    shared = {},
    o = { child: shared, n: 7, zero: -0, nan: NaN },
    array = [shared, o],
    map = new Map<any, any>([[shared, o]])
  try {
    api.readAuthorityRawPlanningOwn(r, o, 'n')
    api.readAuthorityLookupPlanningRecord(l, o)
    api.readAuthorityLookupPlanningArray(l, array)
    api.readAuthorityLookupPlanningMap(l, map)
    Object.setPrototypeOf(o, { unvisited: 1 })
    api.assertAuthorityLookupPlanningData(l)
    assert.throws(() => api.assertAuthorityRawPlanningData(r), /prototype changed/)
    o.zero = 0
    assert.throws(() => api.assertAuthorityLookupPlanningData(l), /edge changed: zero/)
    o.zero = -0
    o.n = 8
    assert.throws(() => api.assertAuthorityLookupPlanningData(l), /edge changed: n/)
    o.n = 7
    const d = Object.getOwnPropertyDescriptor(o, 'child')!
    Object.defineProperty(o, 'child', { ...d, enumerable: false })
    assert.throws(() => api.assertAuthorityLookupPlanningData(l), /edge changed: child/)
    Object.defineProperty(o, 'child', d)
    array.reverse()
    assert.throws(() => api.assertAuthorityLookupPlanningData(l), /edge changed/)
    array.reverse()
    map.set({}, o)
    assert.throws(() => api.assertAuthorityLookupPlanningData(l), /Map expired or changed size/)
    map.clear()
    map.set(shared, o)
    api.assertAuthorityLookupPlanningData(l)
  } finally {
    api.disposeAuthorityRawPlanningData(r)
    api.disposeAuthorityLookupPlanningData(l)
  }
})

test('actual traversed prototype links and later topology growth remain required, while own undefined shadows the JS chain', () => {
  const l = lookup(),
    proto = { v: 3 },
    o = Object.create(proto),
    shadow = Object.create({ v: 4 })
  Object.defineProperty(shadow, 'v', { value: undefined, writable: true, configurable: true })
  try {
    assert.equal(api.readAuthorityLookupPlanningOwn(l, o, 'v'), undefined)
    api.assertAuthorityLookupPlanningData(l)
    assert.equal(api.readAuthorityLookupPlanningField(l, o, 'v'), 3)
    api.assertAuthorityLookupPlanningData(l)
    assert.equal(api.readAuthorityLookupPlanningField(l, shadow, 'v'), undefined)
    Object.setPrototypeOf(shadow, { v: 99 })
    api.assertAuthorityLookupPlanningData(l)
    Object.setPrototypeOf(o, { v: 3 })
    assert.throws(() => api.assertAuthorityLookupPlanningData(l), /prototype changed/)
    Object.setPrototypeOf(o, proto)
    Object.defineProperty(o, 'v', { value: 3, configurable: true })
    assert.throws(() => api.assertAuthorityLookupPlanningData(l), /edge changed: v/)
    delete o.v
    proto.v = 5
    assert.throws(() => api.assertAuthorityLookupPlanningData(l), /edge changed: v/)
    proto.v = 3
    api.assertAuthorityLookupPlanningData(l)
  } finally {
    api.disposeAuthorityLookupPlanningData(l)
  }
})

test('genuine branded component own-undefined fallback differs from a plain target and remains freshly fenced', () => {
  const l = lookup(),
    fallback = { v: 11 },
    target: any = {},
    proxy = api.Prototype.wrapComponentToProxy('owned', {}, target, fallback)
  target.v = undefined
  try {
    assert.equal(api.readAuthorityLookupPlanningField(l, target, 'v'), undefined)
    assert.equal(api.readAuthorityLookupPlanningField(l, proxy, 'v'), 11)
    api.assertAuthorityLookupPlanningData(l)
    fallback.v = 12
    assert.throws(() => api.assertAuthorityLookupPlanningData(l), /edge changed: v/)
    fallback.v = 11
    target._prototype = { v: 11 }
    assert.throws(() => api.assertAuthorityLookupPlanningData(l), /edge changed: _prototype/)
    target._prototype = fallback
    api.assertAuthorityLookupPlanningData(l)
  } finally {
    api.disposeAuthorityLookupPlanningData(l)
  }
})

test('explicit prototype and accessor pins retain policy independently from ordinary own lookup', () => {
  const l = lookup(),
    proto = {},
    o = Object.create(proto),
    get = () => 1,
    set = (_v: unknown) => {}
  Object.defineProperty(proto, 'manager', { get, set, configurable: true })
  try {
    api.pinAuthorityLookupPlanningPrototype(l, o, proto)
    api.pinAuthorityLookupPlanningAccessor(l, proto, 'manager', get, set)
    api.assertAuthorityLookupPlanningData(l)
    Object.setPrototypeOf(o, {})
    assert.throws(() => api.assertAuthorityLookupPlanningData(l), /prototype changed/)
    Object.setPrototypeOf(o, proto)
    Object.defineProperty(proto, 'manager', { get: () => 1, set, configurable: true })
    assert.throws(() => api.assertAuthorityLookupPlanningData(l), /accessor descriptor changed/)
    Object.defineProperty(proto, 'manager', { get, set, configurable: true })
    api.assertAuthorityLookupPlanningData(l)
    assert.throws(() => api.readAuthorityLookupPlanningOwn(l, proto, 'manager'), /accessor refused before invocation/)
  } finally {
    api.disposeAuthorityLookupPlanningData(l)
  }
})

test('Lookup uses captured intrinsics and private topology metadata without inherited numeric or metadata callbacks', () => {
  const l = lookup(),
    o = { v: 7 },
    define = Object.defineProperty,
    remove = Reflect.deleteProperty,
    saved = [
      { o: Object.prototype, k: 'lookup', d: Object.getOwnPropertyDescriptor(Object.prototype, 'lookup') },
      { o: Object.prototype, k: 'compiled', d: Object.getOwnPropertyDescriptor(Object.prototype, 'compiled') },
      { o: Object.prototype, k: '0', d: Object.getOwnPropertyDescriptor(Object.prototype, '0') },
      { o: Object, k: 'getPrototypeOf', d: Object.getOwnPropertyDescriptor(Object, 'getPrototypeOf') },
      { o: WeakRef.prototype, k: 'deref', d: Object.getOwnPropertyDescriptor(WeakRef.prototype, 'deref') },
    ]
  let calls = 0,
    refused = false
  try {
    api.readAuthorityLookupPlanningOwn(l, o, 'v')
    for (let i = 0; i < 3; i++) {
      const s = saved[i]!
      define(s.o, s.k, {
        configurable: true,
        get() {
          calls++
          throw Error('inherited metadata')
        },
        set() {
          calls++
          throw Error('inherited metadata')
        },
      })
    }
    for (let i = 3; i < saved.length; i++) {
      const s = saved[i]!
      define(s.o, s.k, {
        ...s.d,
        value() {
          calls++
          throw Error('ambient intrinsic')
        },
      })
    }
    api.assertAuthorityLookupPlanningData(l)
    o.v = 8
    try {
      api.assertAuthorityLookupPlanningData(l)
    } catch (e) {
      refused = /edge changed: v/.test((e as Error).message)
    }
    assert.equal(refused, true)
  } finally {
    for (let i = 0; i < saved.length; i++) {
      const s = saved[i]!
      if (s.d) define(s.o, s.k, s.d)
      else remove(s.o, s.k)
    }
    api.disposeAuthorityLookupPlanningData(l)
  }
  assert.equal(calls, 0)
  assert.equal(refused, true)
})

function expiredValueFixture(kind: 'Raw' | 'Lookup', role: string): { recipe: any; owner: any; weak: WeakRef<object> } {
  const create = api['createAuthority' + kind + 'PlanningData'],
    readOwn = api['readAuthority' + kind + 'PlanningOwn'],
    readMap = api['readAuthority' + kind + 'PlanningMap'],
    pin = api['pinAuthority' + kind + 'PlanningAccessor'],
    recipe = create()
  if (role === 'getter' || role === 'setter') {
    const expected = () => 7,
      owner = {}
    Object.defineProperty(owner, 'v', {
      get: role === 'getter' ? expected : undefined,
      set: role === 'setter' ? expected : undefined,
      configurable: true,
      enumerable: true,
    })
    pin(recipe, owner, 'v', role === 'getter' ? expected : undefined, role === 'setter' ? expected : undefined)
    Object.defineProperty(owner, 'v', { get: undefined, set: undefined, configurable: true, enumerable: true })
    return { recipe, owner, weak: new WeakRef(expected) }
  }
  const old = {},
    weak = new WeakRef(old)
  if (role === 'own') {
    const owner: any = { child: old }
    readOwn(recipe, owner, 'child')
    owner.child = undefined
    return { recipe, owner, weak }
  }
  const owner = new Map<any, any>(role === 'map-key' ? [[old, 7]] : [[7, old]])
  readMap(recipe, owner)
  owner.clear()
  owner.set(role === 'map-key' ? undefined : 7, role === 'map-key' ? 7 : undefined)
  return { recipe, owner, weak }
}
async function requireCollected(weak: WeakRef<object>): Promise<void> {
  const gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
  assert.equal(typeof gc, 'function', 'Root must run this pure file with --expose-gc; no skipped GC proof')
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
  assert.equal(cleared, true, 'actual genuine WeakRef target must be cleared within20 bounded jobs')
}
for (const kind of ['Raw', 'Lookup'] as const)
  for (const role of ['own', 'map-key', 'map-value', 'getter', 'setter'])
    test(kind + ' refuses genuinely collected expected ' + role + ' replaced by primitive undefined', async () => {
      const f = expiredValueFixture(kind, role)
      try {
        await requireCollected(f.weak)
        assert.throws(
          () => api['assertAuthority' + kind + 'PlanningData'](f.recipe),
          /edge changed|Map membership.order changed|accessor descriptor changed/,
        )
        assert.ok(f.owner)
      } finally {
        api['disposeAuthority' + kind + 'PlanningData'](f.recipe)
      }
    })

test('primitive undefined remains valid and isolated immutable-leaf lifetime is not elided', async () => {
  const r = raw(),
    l = lookup(),
    owner = { child: undefined },
    map = new Map([[undefined, undefined]])
  try {
    api.readAuthorityRawPlanningOwn(r, owner, 'child')
    api.readAuthorityRawPlanningMap(r, map)
    api.readAuthorityLookupPlanningOwn(l, owner, 'child')
    api.readAuthorityLookupPlanningMap(l, map)
    api.assertAuthorityRawPlanningData(r)
    api.assertAuthorityLookupPlanningData(l)
  } finally {
    api.disposeAuthorityRawPlanningData(r)
    api.disposeAuthorityLookupPlanningData(l)
  }
  const make = () => {
    const leaf = Object.freeze({ n: 7 }),
      recipe = lookup()
    api.readAuthorityLookupPlanningOwn(recipe, leaf, 'n')
    api.assertAuthorityLookupPlanningData(recipe)
    return { recipe, weak: new WeakRef(leaf) }
  }
  const f = make()
  try {
    await requireCollected(f.weak)
    assert.throws(() => api.assertAuthorityLookupPlanningData(f.recipe), /object expired/)
  } finally {
    api.disposeAuthorityLookupPlanningData(f.recipe)
  }
})

test('Lookup refuses unknown input and visited prototype proxies or accessors before invoking user code', () => {
  let traps = 0,
    getters = 0
  const handlers = {
      get() {
        traps++
        return 7
      },
      getPrototypeOf() {
        traps++
        return null
      },
      getOwnPropertyDescriptor() {
        traps++
        return undefined
      },
      ownKeys() {
        traps++
        return []
      },
    },
    unknown = new Proxy({}, handlers),
    prototypeProxy = new Proxy({ v: 7 }, handlers)
  const refuses = (input: object) => {
    const l = lookup()
    try {
      assert.throws(
        () => api.readAuthorityLookupPlanningField(l, input, 'v'),
        /unbranded proxy|unknown prototype proxy|accessor refused/,
      )
    } finally {
      api.disposeAuthorityLookupPlanningData(l)
    }
  }
  refuses(unknown)
  refuses(Object.create(prototypeProxy))
  const getter = {}
  Object.defineProperty(getter, 'v', {
    get() {
      getters++
      return 7
    },
    configurable: true,
  })
  refuses(getter)
  // A prototype that resolution never visits is deliberately outside this
  // narrow lookup dependency, even if that prototype itself is a Proxy.
  const own = Object.create(prototypeProxy),
    l = lookup()
  Object.defineProperty(own, 'v', { value: 7, writable: true, configurable: true })
  try {
    assert.equal(api.readAuthorityLookupPlanningField(l, own, 'v'), 7)
    api.assertAuthorityLookupPlanningData(l)
    Object.setPrototypeOf(own, new Proxy({}, handlers))
    api.assertAuthorityLookupPlanningData(l)
  } finally {
    api.disposeAuthorityLookupPlanningData(l)
  }
  assert.equal(traps, 0)
  assert.equal(getters, 0)
})

test('genuine branded fallback cycles and excessive depth refuse within the finite lookup bound', () => {
  const a: any = {},
    b: any = {},
    pa = api.Prototype.wrapComponentToProxy('a', {}, a, {}),
    pb = api.Prototype.wrapComponentToProxy('b', {}, b, {})
  a._prototype = pb
  b._prototype = pa
  const cyclic = lookup()
  try {
    assert.throws(() => api.readAuthorityLookupPlanningField(cyclic, pa, 'missing'), /cycle or depth|inheritance bound/)
  } finally {
    api.disposeAuthorityLookupPlanningData(cyclic)
  }
  let deep: any = { v: 7 }
  for (let i = 0; i < 40; i++) deep = api.Prototype.wrapComponentToProxy('depth', {}, {}, deep)
  const bounded = lookup()
  try {
    assert.throws(() => api.readAuthorityLookupPlanningField(bounded, deep, 'v'), /cycle or depth|inheritance bound/)
  } finally {
    api.disposeAuthorityLookupPlanningData(bounded)
  }
})
