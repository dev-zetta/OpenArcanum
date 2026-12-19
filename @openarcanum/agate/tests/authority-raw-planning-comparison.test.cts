// SPDX-License-Identifier: GPL-3.0-or-later
// Real opaque raw-DATA recipes; these owned data records grant no Source authority.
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
        sourcefile: 'raw-planning-comparison.ts',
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

for (const kind of ['raw', 'lookup'])
  test(kind + ' branded fallback preserves falsy values and rechecks live parent and alias changes', () => {
    const create = kind === 'raw' ? api.createAuthorityRawPlanningData : api.createAuthorityLookupPlanningData,
      read = kind === 'raw' ? api.readAuthorityRawPlanningField : api.readAuthorityLookupPlanningField,
      check = kind === 'raw' ? api.assertAuthorityRawPlanningData : api.assertAuthorityLookupPlanningData,
      dispose = kind === 'raw' ? api.disposeAuthorityRawPlanningData : api.disposeAuthorityLookupPlanningData,
      parent = { zero: 0, disabled: false, nil: null, text: 'owned' },
      middleTarget: any = {},
      middle = api.Prototype.wrapComponentToProxy('middle', {}, middleTarget, parent),
      target: any = { zero: undefined },
      proxy = api.Prototype.wrapComponentToProxy('leaf', {}, target, middle),
      recipe = create()
    try {
      for (const [key, value] of Object.entries(parent)) assert.equal(read(recipe, proxy, key), value)
      assert.equal(read(recipe, proxy, 'missing'), undefined)
      check(recipe)
      parent.zero = 1
      assert.throws(() => check(recipe), /edge changed/)
      parent.zero = 0
      check(recipe)
      target._prototype = parent
      assert.throws(() => check(recipe), /edge changed/)
      target._prototype = middle
      check(recipe)
    } finally {
      dispose(recipe)
    }
  })

for (const kind of ['raw', 'lookup'])
  test(kind + ' fallback rejects root cycles deep chains and getters without an authority or callback', () => {
    const create = kind === 'raw' ? api.createAuthorityRawPlanningData : api.createAuthorityLookupPlanningData,
      read = kind === 'raw' ? api.readAuthorityRawPlanningField : api.readAuthorityLookupPlanningField,
      dispose = kind === 'raw' ? api.disposeAuthorityRawPlanningData : api.disposeAuthorityLookupPlanningData,
      target: any = {},
      proxy = api.Prototype.wrapComponentToProxy('cycle', {}, target, {})
    target._prototype = proxy
    const cyclic = create()
    try {
      assert.throws(() => read(cyclic, proxy, 'missing'), /cycle or depth/)
    } finally {
      dispose(cyclic)
    }
    let deep: any = { value: 7 }
    for (let i = 0; i < 40; i++) deep = api.Prototype.wrapComponentToProxy('depth', {}, {}, deep)
    const bounded = create()
    try {
      assert.throws(() => read(bounded, deep, 'value'), /cycle or depth/)
    } finally {
      dispose(bounded)
    }
    let calls = 0
    const holder = {}
    Object.defineProperty(holder, 'value', {
      get() {
        calls++
        return 7
      },
    })
    const getter = create(),
      alias = api.Prototype.wrapComponentToProxy('getter', {}, {}, holder)
    try {
      assert.throws(() => read(getter, alias, 'value'), /accessor refused/)
      assert.equal(calls, 0)
    } finally {
      dispose(getter)
    }
  })

test('nonconsecutive shared identities still recheck every descriptor, signed primitive and ordered membership on each assertion', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    shared = {},
    left = { value: shared, zero: -0, nan: NaN },
    right = { value: shared, slot: 7 },
    first = {},
    second = {},
    map = new Map<any, any>([
      [first, shared],
      [second, shared],
    ])
  try {
    api.readAuthorityRawPlanningOwn(recipe, left, 'value')
    api.readAuthorityRawPlanningOwn(recipe, right, 'value')
    api.readAuthorityRawPlanningOwn(recipe, left, 'zero')
    api.readAuthorityRawPlanningOwn(recipe, left, 'nan')
    api.readAuthorityRawPlanningOwn(recipe, right, 'slot')
    api.readAuthorityRawPlanningMap(recipe, map)
    api.assertAuthorityRawPlanningData(recipe)
    // A successful assertion cannot approve later descriptor or value changes.
    left.value = {}
    assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /raw DATA edge changed: value/)
    left.value = shared
    api.assertAuthorityRawPlanningData(recipe)
    left.zero = 0
    right.slot = 8
    assert.throws(
      () => api.assertAuthorityRawPlanningData(recipe),
      /raw DATA edge changed: zero/,
      'first original DATA failure order is retained',
    )
    left.zero = -0
    assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /raw DATA edge changed: slot/)
    right.slot = 7
    left.nan = 0
    assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /raw DATA edge changed: nan/)
    left.nan = NaN
    const descriptor = Object.getOwnPropertyDescriptor(right, 'value')!
    Object.defineProperty(right, 'value', { ...descriptor, writable: false })
    assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /raw DATA edge changed: value/)
    Object.defineProperty(right, 'value', descriptor)
    api.assertAuthorityRawPlanningData(recipe)
    map.delete(first)
    map.set(first, shared)
    assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /raw Map membership.order changed/)
    map.clear()
    map.set(first, shared)
    map.set(second, shared)
    api.assertAuthorityRawPlanningData(recipe)
  } finally {
    api.disposeAuthorityRawPlanningData(recipe)
  }
})

test('assertion-local reference work uses captured native operations without inherited index callbacks or a reusable approval', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    shared = {},
    first = { value: shared },
    second = { value: shared },
    map = new Map<any, any>([
      [first, shared],
      [second, shared],
    ]),
    define = Object.defineProperty,
    remove = Reflect.deleteProperty,
    create = Object.getOwnPropertyDescriptor(Object, 'create')!,
    deref = Object.getOwnPropertyDescriptor(WeakRef.prototype, 'deref')!,
    apply = Object.getOwnPropertyDescriptor(Reflect, 'apply')!,
    is = Object.getOwnPropertyDescriptor(Object, 'is')!,
    index = Object.getOwnPropertyDescriptor(Object.prototype, '0')
  let callbacks = 0,
    message = ''
  api.readAuthorityRawPlanningOwn(recipe, first, 'value')
  api.readAuthorityRawPlanningOwn(recipe, second, 'value')
  api.readAuthorityRawPlanningMap(recipe, map)
  try {
    define(Object, 'create', {
      ...create,
      value() {
        callbacks++
        throw Error('replaced Object.create')
      },
    })
    define(WeakRef.prototype, 'deref', {
      ...deref,
      value() {
        callbacks++
        return shared
      },
    })
    define(Reflect, 'apply', {
      ...apply,
      value() {
        callbacks++
        throw Error('replaced Reflect.apply')
      },
    })
    define(Object, 'is', {
      ...is,
      value() {
        callbacks++
        return true
      },
    })
    define(Object.prototype, '0', {
      configurable: true,
      get() {
        callbacks++
        return shared
      },
      set() {
        callbacks++
      },
    })
    api.assertAuthorityRawPlanningData(recipe)
    second.value = {}
    try {
      api.assertAuthorityRawPlanningData(recipe)
    } catch (error) {
      message = (error as Error).message
    }
    second.value = shared
    api.assertAuthorityRawPlanningData(recipe)
  } finally {
    define(Object, 'create', create)
    define(WeakRef.prototype, 'deref', deref)
    define(Reflect, 'apply', apply)
    define(Object, 'is', is)
    if (index) define(Object.prototype, '0', index)
    else remove(Object.prototype, '0')
    api.disposeAuthorityRawPlanningData(recipe)
  }
  assert.equal(callbacks, 0)
  assert.match(message, /raw DATA edge changed: value/)
  assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /foreign or disposed/)
})

test('locked own DATA identities preserve fresh mutable child collection and prototype checks', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    child = { value: 7 },
    map = new Map([['one', child]]),
    holder = Object.freeze({ child, map }),
    open = Object.defineProperty({}, 'fixed', { value: 1, writable: false, configurable: false })
  try {
    api.readAuthorityRawPlanningOwn(recipe, holder, 'child')
    api.readAuthorityRawPlanningOwn(recipe, holder, 'map')
    api.readAuthorityRawPlanningOwn(recipe, child, 'value')
    api.readAuthorityRawPlanningMap(recipe, map)
    api.readAuthorityRawPlanningOwn(recipe, open, 'fixed')
    api.assertAuthorityRawPlanningData(recipe)
    child.value = 8
    assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /raw DATA edge changed: value/)
    child.value = 7
    map.set('two', child)
    assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /raw Map expired or changed size/)
    map.delete('two')
    Object.setPrototypeOf(open, null)
    assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /raw DATA prototype changed/)
    Object.setPrototypeOf(open, Object.prototype)
    api.assertAuthorityRawPlanningData(recipe)
    assert.throws(() => Object.defineProperty(holder, 'child', { value: { value: 7 } }), TypeError)
    api.assertAuthorityRawPlanningData(recipe)
  } finally {
    api.disposeAuthorityRawPlanningData(recipe)
  }
})

test('configurable readonly and nonconfigurable writable DATA never inherit locked-field approval', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    a = Object.defineProperty({}, 'value', { value: 7, writable: false, configurable: true }),
    b = Object.defineProperty({}, 'value', { value: 9, writable: true, configurable: false })
  try {
    api.readAuthorityRawPlanningOwn(recipe, a, 'value')
    api.readAuthorityRawPlanningOwn(recipe, b, 'value')
    api.assertAuthorityRawPlanningData(recipe)
    Object.defineProperty(a, 'value', { value: 8 })
    assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /raw DATA edge changed: value/)
    Object.defineProperty(a, 'value', { value: 7 })
    Object.defineProperty(b, 'value', { value: 10 })
    assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /raw DATA edge changed: value/)
    Object.defineProperty(b, 'value', { value: 9 })
    api.assertAuthorityRawPlanningData(recipe)
  } finally {
    api.disposeAuthorityRawPlanningData(recipe)
  }
})

test('raw flag words retain all32 bits and reject unknown members after each successful assertion', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    names = Array.from({ length: 32 }, (_, i) => 'flag' + i),
    flags = { _set: new Set(['flag0', 'flag31']) }
  try {
    assert.equal(api.readAuthorityRawPlanningFlags(recipe, flags, names), 0x80000001)
    api.assertAuthorityRawPlanningData(recipe)
    flags._set.add('unknown')
    assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /unknown or nonstring/)
    flags._set.delete('unknown')
    flags._set.delete('flag31')
    assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /raw native flag Set changed/)
    flags._set.add('flag31')
    flags._set.add(3 as unknown as string)
    assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /unknown or nonstring/)
    flags._set.delete(3 as unknown as string)
    api.assertAuthorityRawPlanningData(recipe)
  } finally {
    api.disposeAuthorityRawPlanningData(recipe)
  }
})

test('raw flag membership uses captured native Set operations and ignores public membership shadows', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    names = ['one', 'two'],
    flags = { _set: new Set(['two']) },
    define = Object.defineProperty,
    has = Object.getOwnPropertyDescriptor(Set.prototype, 'has')!,
    apply = Object.getOwnPropertyDescriptor(Reflect, 'apply')!
  let touches = 0
  try {
    define(Set.prototype, 'has', {
      ...has,
      value() {
        touches++
        throw Error('public membership dispatched')
      },
    })
    define(Reflect, 'apply', {
      ...apply,
      value() {
        touches++
        throw Error('public apply dispatched')
      },
    })
    const word = api.readAuthorityRawPlanningFlags(recipe, flags, names)
    api.assertAuthorityRawPlanningData(recipe)
    assert.equal(word, 2)
    assert.equal(touches, 0)
  } finally {
    define(Set.prototype, 'has', has)
    define(Reflect, 'apply', apply)
    api.disposeAuthorityRawPlanningData(recipe)
  }
})

test('empty and sparse flag words preserve cardinality and capture the native size getter', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    empty = api.createAuthorityRawPlanningData(),
    flags = { _set: new Set<string>() },
    names = Array.from({ length: 32 }, (_, i) => 'flag' + i),
    define = Object.defineProperty,
    size = Object.getOwnPropertyDescriptor(Set.prototype, 'size')!
  let touches = 0
  try {
    define(Set.prototype, 'size', {
      ...size,
      get() {
        touches++
        throw Error('public size getter dispatched')
      },
    })
    assert.equal(api.readAuthorityRawPlanningFlags(recipe, flags, names), 0)
    api.assertAuthorityRawPlanningData(recipe)
    flags._set.add('flag0')
    assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /raw native flag Set changed/)
    flags._set.clear()
    assert.equal(api.readAuthorityRawPlanningFlags(empty, flags, []), 0)
    flags._set.add('unknown')
    assert.throws(() => api.assertAuthorityRawPlanningData(empty), /unknown or nonstring/)
    flags._set.clear()
    api.assertAuthorityRawPlanningData(recipe)
    api.assertAuthorityRawPlanningData(empty)
    assert.equal(touches, 0)
  } finally {
    define(Set.prototype, 'size', size)
    api.disposeAuthorityRawPlanningData(recipe)
    api.disposeAuthorityRawPlanningData(empty)
  }
})

test('shared frozen flag declarations keep independent recipe state and fresh live membership', () => {
  const names = Object.freeze(['one', 'two']),
    left = api.createAuthorityRawPlanningData(),
    right = api.createAuthorityRawPlanningData(),
    a = { _set: new Set(['one']) },
    b = { _set: new Set(['two']) }
  try {
    assert.equal(api.readAuthorityRawPlanningFlags(left, a, names), 1)
    assert.equal(api.readAuthorityRawPlanningFlags(right, b, names), 2)
    api.assertAuthorityRawPlanningData(left)
    api.assertAuthorityRawPlanningData(right)
    a._set.clear()
    a._set.add('two')
    assert.throws(() => api.assertAuthorityRawPlanningData(left), /raw native flag Set changed/)
    api.assertAuthorityRawPlanningData(right)
    api.disposeAuthorityRawPlanningData(left)
    assert.throws(() => api.readAuthorityRawPlanningFlags(left, a, names), /foreign or disposed/)
  } finally {
    api.disposeAuthorityRawPlanningData(left)
    api.disposeAuthorityRawPlanningData(right)
  }
})

test('mutable flag declarations are reread even if the public frozen predicate is replaced', () => {
  const names = ['one', 'two'],
    flags = { _set: new Set(['two']) },
    left = api.createAuthorityRawPlanningData(),
    right = api.createAuthorityRawPlanningData(),
    define = Object.defineProperty,
    frozen = Object.getOwnPropertyDescriptor(Object, 'isFrozen')!
  let first = -1,
    second = -1,
    touches = 0
  try {
    define(Object, 'isFrozen', {
      ...frozen,
      value() {
        touches++
        return true
      },
    })
    first = api.readAuthorityRawPlanningFlags(left, flags, names)
    names[0] = 'two'
    names[1] = 'one'
    second = api.readAuthorityRawPlanningFlags(right, flags, names)
  } finally {
    define(Object, 'isFrozen', frozen)
  }
  try {
    assert.equal(first, 2)
    assert.equal(second, 1)
    assert.equal(touches, 0)
    api.assertAuthorityRawPlanningData(left)
    api.assertAuthorityRawPlanningData(right)
  } finally {
    api.disposeAuthorityRawPlanningData(left)
    api.disposeAuthorityRawPlanningData(right)
  }
})

test('frozen flag declarations still reject duplicates getters and proxies before observing flags', () => {
  const recipe = api.createAuthorityRawPlanningData(),
    flags = { _set: new Set<string>() },
    getter: string[] = [],
    names = Object.freeze(['one'])
  let touches = 0
  Object.defineProperty(getter, '0', {
    get() {
      touches++
      return 'one'
    },
    enumerable: true,
    configurable: true,
  })
  Object.freeze(getter)
  const proxy = new Proxy(names, {
    get() {
      touches++
      return 'one'
    },
  })
  try {
    assert.throws(
      () => api.readAuthorityRawPlanningFlags(recipe, flags, Object.freeze(['one', 'one'])),
      /own unique flag-name DATA/,
    )
    assert.throws(() => api.readAuthorityRawPlanningFlags(recipe, flags, getter), /own unique flag-name DATA/)
    assert.throws(() => api.readAuthorityRawPlanningFlags(recipe, flags, proxy), /bounded flag names/)
    assert.equal(touches, 0)
    assert.equal(api.readAuthorityRawPlanningFlags(recipe, flags, names), 0)
    flags._set.add('unknown')
    assert.throws(() => api.readAuthorityRawPlanningFlags(recipe, flags, names), /unknown or nonstring/)
    assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /unknown or nonstring/)
  } finally {
    api.disposeAuthorityRawPlanningData(recipe)
  }
})
