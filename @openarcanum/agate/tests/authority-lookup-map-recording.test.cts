// SPDX-License-Identifier: GPL-3.0-or-later
// Actual public Lookup DATA recorder only; no private recipe, World or grant.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      entryPoints: [path.join(root, '@openarcanum/agate/src/server/authority/AuthorityRawPlanningData.ts')],
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const c = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  c.filename = __filename + '.bundle.cjs'
  c.paths = Module._nodeModulePaths(root)
  c._compile(out.outputFiles[0]!.text, c.filename)
  api = c.exports
})
const make = () => api.createAuthorityLookupPlanningData(),
  record = (cap: any, map: unknown): number => api.recordAuthorityLookupPlanningMap(cap, map),
  read = (cap: any, map: unknown): readonly (readonly [unknown, unknown])[] =>
    api.readAuthorityLookupPlanningMap(cap, map),
  verify = (cap: any) => api.assertAuthorityLookupPlanningData(cap),
  dispose = (cap: any) => api.disposeAuthorityLookupPlanningData(cap)

test('count-only recording retains complete fresh native Map size, ordered keys and exact values without a projected reader', () => {
  const cap = make(),
    key = {},
    first = {},
    registered = {},
    fn = () => 7,
    holder = { registered },
    entries: any[] = [
      ['first', first],
      [key, fn],
      [undefined, -0],
      [fn, NaN],
    ],
    map = new Map<any, any>(entries),
    empty = new Map()
  const restore = () => {
    map.clear()
    for (const [k, v] of entries) map.set(k, v)
  }
  try {
    api.readAuthorityLookupPlanningOwn(cap, holder, 'registered')
    assert.equal(record(cap, map), 4)
    assert.equal(record(cap, empty), 0)
    verify(cap)
    for (const replacement of [registered, {}]) {
      map.set('first', replacement)
      assert.throws(() => verify(cap), /raw Map membership\/order changed/)
      map.set('first', first)
      verify(cap)
    }
    map.delete(key)
    map.set({}, fn)
    assert.throws(() => verify(cap), /raw Map membership\/order changed/)
    restore()
    verify(cap)
    map.delete('first')
    map.set('first', first)
    assert.equal(map.size, 4)
    assert.throws(() => verify(cap), /raw Map membership\/order changed/)
    restore()
    verify(cap)
    map.set('extra', 7)
    assert.throws(() => verify(cap), /raw Map expired or changed size/)
    map.delete('extra')
    verify(cap)
    map.set(undefined, 0)
    assert.throws(() => verify(cap), /raw Map membership\/order changed/)
    map.set(undefined, -0)
    verify(cap)
  } finally {
    dispose(cap)
  }
})

test('recording composes with unchanged projected arrays in either order and retains every remembered capture', () => {
  for (const first of ['record', 'read'] as const) {
    const cap = make(),
      key = {},
      value = {},
      map = new Map<any, any>([
        [key, value],
        ['n', NaN],
        ['z', -0],
      ])
    try {
      if (first === 'record') assert.equal(record(cap, map), 3)
      const output = read(cap, map)
      if (first === 'read') assert.equal(record(cap, map), 3)
      assert.equal(Array.isArray(output), true)
      assert.equal(Object.getPrototypeOf(output) === Array.prototype, true)
      assert.equal(Object.isFrozen(output), true)
      for (const row of output) {
        assert.equal(Object.getPrototypeOf(row) === Array.prototype, true)
        assert.equal(Object.isFrozen(row), true)
      }
      assert.equal(output[0]![0] === key, true)
      assert.equal(output[0]![1] === value, true)
      assert.equal(Object.is(output[1]![1], NaN), true)
      assert.equal(Object.is(output[2]![1], -0), true)
      verify(cap)
      map.set('z', 0)
      assert.throws(() => verify(cap), /Map membership\/order changed/)
      map.set('z', -0)
      verify(cap)
    } finally {
      dispose(cap)
    }
  }
  for (const order of ['record-record', 'read-record', 'record-read'] as const) {
    const cap = make(),
      map = new Map([['k', 1]])
    try {
      order === 'read-record' ? read(cap, map) : record(cap, map)
      map.set('k', 2)
      order === 'record-read' ? read(cap, map) : record(cap, map)
      // Repair cannot erase the second distinct real observation.
      map.set('k', 1)
      assert.throws(() => verify(cap), /Map membership\/order changed/)
      map.set('k', 2)
      assert.throws(() => verify(cap), /Map membership\/order changed/)
    } finally {
      dispose(cap)
    }
  }
})

test('recorder preserves input-before-cap refusal order, genuine Lookup brands and opaque value identity without Proxy traps', () => {
  const cap = make(),
    raw = api.createAuthorityRawPlanningData(),
    map = new Map<any, any>()
  let traps = 0
  const opaque = new Proxy(
      {},
      {
        get() {
          traps++
          throw Error('opaque get')
        },
        getPrototypeOf() {
          traps++
          throw Error('opaque prototype')
        },
        ownKeys() {
          traps++
          throw Error('opaque keys')
        },
      },
    ),
    proxy = new Proxy(map, {
      get() {
        traps++
        throw Error('container get')
      },
      getPrototypeOf() {
        traps++
        throw Error('container prototype')
      },
    })
  try {
    assert.throws(() => record({}, proxy), /ordinary native Map required/)
    assert.throws(() => record(cap, proxy), /ordinary native Map required/)
    assert.equal(traps, 0)
    assert.throws(() => record({}, map), /foreign or disposed lookup/)
    assert.throws(() => record({ ...cap }, map), /foreign or disposed lookup/)
    assert.throws(() => record(raw, map), /foreign or disposed lookup/)
    assert.throws(() => record(cap, {}), TypeError)
    map.set(opaque, opaque)
    assert.equal(record(cap, map), 1)
    verify(cap)
    assert.equal(traps, 0)
    map.set(opaque, {})
    assert.throws(() => verify(cap), /Map membership\/order changed/)
    map.set(opaque, opaque)
    verify(cap)
    assert.equal(traps, 0)
  } finally {
    dispose(cap)
    api.disposeAuthorityRawPlanningData(raw)
  }
  assert.throws(() => record(cap, map), /foreign or disposed lookup/)
})

test('recording and projection capture use genuine native Map traversal and frozen public shape under post-import poison', () => {
  const cap = make(),
    map = new Map<any, any>([
      ['k', {}],
      ['v', 7],
    ]),
    define = Object.defineProperty,
    remove = Reflect.deleteProperty,
    iteratorPrototype = Object.getPrototypeOf(map.entries()),
    saved = [
      { o: Map.prototype, k: 'entries' as PropertyKey, d: Object.getOwnPropertyDescriptor(Map.prototype, 'entries') },
      { o: Map.prototype, k: 'size' as PropertyKey, d: Object.getOwnPropertyDescriptor(Map.prototype, 'size') },
      { o: iteratorPrototype, k: 'next' as PropertyKey, d: Object.getOwnPropertyDescriptor(iteratorPrototype, 'next') },
      { o: Object, k: 'freeze' as PropertyKey, d: Object.getOwnPropertyDescriptor(Object, 'freeze') },
      { o: Array.prototype, k: 'push' as PropertyKey, d: Object.getOwnPropertyDescriptor(Array.prototype, 'push') },
      { o: map, k: 'entries' as PropertyKey, d: Object.getOwnPropertyDescriptor(map, 'entries') },
      { o: map, k: Symbol.iterator as PropertyKey, d: Object.getOwnPropertyDescriptor(map, Symbol.iterator) },
      { o: map, k: 'size' as PropertyKey, d: Object.getOwnPropertyDescriptor(map, 'size') },
    ]
  let calls = 0,
    error: unknown,
    count = -1,
    output: readonly (readonly [unknown, unknown])[] | undefined
  const poison = () => {
    calls++
    throw Error('public capture hook')
  }
  try {
    for (let i = 0; i < saved.length; i++) {
      const s = saved[i]!
      define(s.o, s.k, s.d?.get || i >= 5 ? { configurable: true, get: poison } : { ...s.d, value: poison })
    }
    try {
      count = record(cap, map)
      output = read(cap, map)
      verify(cap)
    } catch (cause) {
      error = cause
    }
  } finally {
    try {
      dispose(cap)
    } finally {
      for (const s of saved)
        if (s.d) define(s.o, s.k, s.d)
        else remove(s.o, s.k)
    }
  }
  assert.equal(error === undefined, true, 'record/read must use captured native traversal and helpers')
  assert.equal(calls, 0)
  assert.equal(count, 2)
  assert.equal(Array.isArray(output), true)
  assert.equal(Object.getPrototypeOf(output) === Array.prototype, true)
  assert.equal(Object.isFrozen(output), true)
  for (const row of output!) {
    assert.equal(Object.getPrototypeOf(row) === Array.prototype, true)
    assert.equal(Object.isFrozen(row), true)
  }
})

test('a recorder prefix survives genuine later-reader failure until explicit disposal and a fresh capture retries correctly', () => {
  const cap = make(),
    map = new Map([['k', 1]]),
    bad: any = { first: 7 }
  let getters = 0
  Object.defineProperty(bad, 'bad', {
    enumerable: true,
    get() {
      getters++
      return 1
    },
  })
  try {
    assert.equal(record(cap, map), 1)
    assert.throws(() => api.readAuthorityLookupPlanningRecord(cap, bad), /accessor refused/)
    assert.equal(getters, 0)
    assert.throws(() => record(cap, {}), TypeError)
  } finally {
    dispose(cap)
  }
  assert.throws(() => verify(cap), /foreign or disposed/)
  assert.throws(() => record(cap, map), /foreign or disposed/)
  const retry = make()
  try {
    assert.equal(record(retry, map), 1)
    verify(retry)
    map.set('k', 2)
    assert.throws(() => verify(retry), /Map membership\/order changed/)
    map.set('k', 1)
    verify(retry)
  } finally {
    dispose(retry)
  }
})

function collectedRecord(role: 'Map' | 'key' | 'value') {
  const cap = make(),
    object = {},
    map = new Map<any, any>(role === 'key' ? [[object, 7]] : role === 'value' ? [['k', object]] : [['k', 7]])
  if (record(cap, map) !== 1) throw Error('actual native Map recording failed')
  verify(cap)
  if (role === 'key') {
    map.delete(object)
    map.set(undefined, 7)
  } else if (role === 'value') map.set('k', undefined)
  return role === 'Map' ? { cap, weak: new WeakRef(map), map: undefined } : { cap, weak: new WeakRef(object), map }
}
for (const role of ['Map', 'key', 'value'] as const)
  test(
    'recorder weak lifetime refuses genuinely collected ' + role + ' without public projection ownership',
    async () => {
      const value = collectedRecord(role),
        gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
      try {
        assert.equal(typeof gc, 'function', 'Root must use --expose-gc; no skipped lifetime proof')
        let cleared = false
        for (let cycle = 0; cycle < 20; cycle++) {
          await new Promise<void>(resolve => setImmediate(resolve))
          gc!()
          await new Promise<void>(resolve => setImmediate(resolve))
          if (value.weak.deref() === undefined) {
            cleared = true
            break
          }
        }
        assert.equal(cleared, true, 'actual ' + role + ' collection required with genuine recipe retained')
        assert.throws(
          () => verify(value.cap),
          role === 'Map' ? /raw Map expired or changed size/ : /raw Map membership\/order changed/,
        )
      } finally {
        dispose(value.cap)
      }
    },
  )
