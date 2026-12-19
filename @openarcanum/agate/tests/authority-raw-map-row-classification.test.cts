// SPDX-License-Identifier: GPL-3.0-or-later
// Public opaque DATA recipes only; no Source, World, allocation or row-tag grant.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build, stop } = await import('esbuild'),
    built = await build({
      entryPoints: [path.join(root, '@openarcanum/agate/src/server/authority/AuthorityRawPlanningData.ts')],
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  stop()
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function methods(kind: 'Raw' | 'Lookup') {
  const p = 'Authority' + kind + 'Planning',
    map = api['read' + p + 'Map']
  return {
    create: api['create' + p + 'Data'],
    own: api['read' + p + 'Own'],
    map,
    capture:
      kind === 'Lookup'
        ? api.recordAuthorityLookupPlanningMap
        : (cap: any, input: Map<unknown, unknown>) => map(cap, input).length,
    assert: api['assert' + p + 'Data'],
    dispose: api['dispose' + p + 'Data'],
  }
}
async function requireCollected(weak: WeakRef<object>): Promise<void> {
  const gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
  assert.equal(typeof gc, 'function', 'Root must run with --expose-gc; no skipped genuine-GC proof')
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
  assert.equal(cleared, true, 'actual target must collect within20 bounded jobs')
}
for (const kind of ['Raw', 'Lookup'] as const) {
  test(kind + ' reviews all fresh string-key object/function/opaque identities, order and size', () => {
    const m = methods(kind),
      cap = m.create(),
      first = { n: 7 },
      registered = { n: 7 },
      holder = { registered },
      fn = () => {
        calls++
        return 7
      }
    let calls = 0,
      traps = 0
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
          getOwnPropertyDescriptor() {
            traps++
            throw Error('opaque descriptor')
          },
          ownKeys() {
            traps++
            throw Error('opaque keys')
          },
        },
      ),
      map = new Map<any, any>([
        ['first', first],
        ['function', fn],
        ['opaque', opaque],
        ['again', first],
      ]),
      rows = [...map],
      restore = () => {
        map.clear()
        for (const [k, v] of rows) map.set(k, v)
      }
    try {
      m.own(cap, holder, 'registered')
      assert.equal(m.capture(cap, map), 4)
      const publicRows = m.map(cap, map)
      assert.equal(Object.getPrototypeOf(publicRows) === Array.prototype, true)
      assert.equal(Object.getPrototypeOf(publicRows[0]) === Array.prototype, true)
      assert.equal(Object.isFrozen(publicRows), true)
      assert.equal(Object.isFrozen(publicRows[0]), true)
      m.assert(cap)
      for (const replacement of [registered, {}, undefined]) {
        map.set('first', replacement)
        assert.throws(() => m.assert(cap), /Map membership.order changed/)
        map.set('first', first)
        m.assert(cap)
      }
      map.set('opaque', {})
      assert.throws(() => m.assert(cap), /Map membership.order changed/)
      map.set('opaque', opaque)
      m.assert(cap)
      map.delete('first')
      map.set('first', first)
      assert.throws(() => m.assert(cap), /Map membership.order changed/)
      restore()
      m.assert(cap)
      map.set('extra', {})
      assert.throws(() => m.assert(cap), /Map expired or changed size/)
      restore()
      m.assert(cap)
      map.clear()
      map.set(opaque, first)
      map.set('function', fn)
      map.set('opaque', opaque)
      map.set('again', first)
      assert.throws(() => m.assert(cap), /Map membership.order changed/)
      restore()
      m.assert(cap)
      assert.equal(calls, 0)
      assert.equal(traps, 0)
    } finally {
      m.dispose(cap)
    }
  })
  test(kind + ' retains mixed and empty Map semantics including NaN, signed zero, symbols and undefined', () => {
    const m = methods(kind),
      cap = m.create(),
      key = {},
      value = {},
      symbol = Symbol('key'),
      map = new Map<any, any>([
        [NaN, NaN],
        [-0, -0],
        ['undefined', undefined],
        [symbol, value],
        [key, value],
      ]),
      empty = new Map()
    try {
      assert.equal(m.capture(cap, map), 5)
      assert.equal(m.capture(cap, empty), 0)
      m.assert(cap)
      map.set(NaN, NaN)
      m.assert(cap)
      map.set(0, 0)
      assert.throws(() => m.assert(cap), /Map membership.order changed/)
      map.set(0, -0)
      m.assert(cap)
      map.set('undefined', {})
      assert.throws(() => m.assert(cap), /Map membership.order changed/)
      map.set('undefined', undefined)
      m.assert(cap)
      map.delete(symbol)
      map.set(Symbol('key'), value)
      assert.throws(() => m.assert(cap), /Map membership.order changed/)
      map.clear()
      map.set(NaN, NaN)
      map.set(0, -0)
      map.set('undefined', undefined)
      map.set(symbol, value)
      map.set(key, value)
      m.assert(cap)
      empty.set('added', value)
      assert.throws(() => m.assert(cap), /Map expired or changed size/)
      empty.clear()
      m.assert(cap)
    } finally {
      m.dispose(cap)
    }
  })
  test(
    kind + ' keeps every captured Map history when current operands change between object and primitive values',
    () => {
      const m = methods(kind),
        cap = m.create(),
        first = {},
        map = new Map<any, any>([
          ['key', first],
          ['repeat', first],
        ])
      try {
        m.capture(cap, map)
        m.capture(cap, map)
        m.assert(cap)
        map.set('key', 7)
        m.capture(cap, map)
        assert.throws(() => m.assert(cap), /Map membership.order changed/)
        map.set('key', first)
        m.capture(cap, map)
        assert.throws(
          () => m.assert(cap),
          /Map membership.order changed/,
          'later conflicting history must remain required',
        )
        const fresh = m.create()
        try {
          m.capture(fresh, map)
          m.assert(fresh)
        } finally {
          m.dispose(fresh)
        }
      } finally {
        m.dispose(cap)
      }
    },
  )
  test(kind + ' private Map bookkeeping ignores inherited metadata accessors for full, mixed and empty rows', () => {
    const m = methods(kind),
      cap = m.create(),
      define = Object.defineProperty,
      remove = Reflect.deleteProperty,
      saved = Object.getOwnPropertyDescriptor(Object.prototype, 'stringReferences'),
      maps = [new Map<any, any>([['key', {}]]), new Map<any, any>([['key', 7]]), new Map<any, any>()]
    let calls = 0,
      failure: unknown
    try {
      define(Object.prototype, 'stringReferences', {
        configurable: true,
        get() {
          calls++
          throw Error('inherited row metadata')
        },
        set() {
          calls++
          throw Error('inherited row metadata')
        },
      })
      for (const map of maps) m.capture(cap, map)
      m.assert(cap)
    } catch (error) {
      failure = error
    } finally {
      if (saved) define(Object.prototype, 'stringReferences', saved)
      else remove(Object.prototype, 'stringReferences')
      m.dispose(cap)
    }
    if (failure) throw failure
    assert.equal(calls, 0)
  })
  test(kind + ' refuses an actually collected expected string-key value replaced by primitive undefined', async () => {
    const m = methods(kind),
      make = () => {
        const cap = m.create(),
          expected = { n: 7 },
          map = new Map<any, any>([['key', expected]])
        m.capture(cap, map)
        map.set('key', undefined)
        return { cap, map, weak: new WeakRef(expected) }
      },
      f = make()
    try {
      await requireCollected(f.weak)
      assert.throws(() => m.assert(f.cap), /Map membership.order changed/)
      assert.equal(f.map.get('key'), undefined)
    } finally {
      m.dispose(f.cap)
    }
  })
  test(
    kind +
      ' defers homogeneous Map failure until native return and releases the graph with retained cap and untouched Error',
    async () => {
      const m = methods(kind),
        make = () => {
          const map = new Map<any, any>(),
            graph = { map, kind: 'owned graph' },
            actor = { graph },
            fault = {},
            cap = m.create()
          map.set('actor', actor)
          map.set('fault', fault)
          m.capture(cap, map)
          m.own(cap, actor, 'graph')
          m.assert(cap)
          map.set('fault', {})
          let error: unknown
          try {
            m.assert(cap)
          } catch (caught) {
            error = caught
          }
          if (!(error instanceof Error)) throw Error('actual retained mismatch Error required')
          return { cap, error, map: new WeakRef(map), graph: new WeakRef(graph) }
        },
        f = make()
      try {
        assert.match(f.error.message, /Map membership.order changed/)
        await requireCollected(f.map)
        await requireCollected(f.graph)
        assert.throws(() => m.assert(f.cap), /object expired|Map expired|edge changed|prototype changed/)
        assert.equal(typeof f.error.stack, 'string')
      } finally {
        m.dispose(f.cap)
      }
    },
  )
}

for (const kind of ['Raw', 'Lookup'] as const) {
  test(
    kind + ' preserves collision string keys and native Map ordering across delete-reinsert and exact repair',
    () => {
      const m = methods(kind),
        cap = m.create(),
        shared = {},
        other = {},
        keys = ['10', '2', '__proto__', 'constructor', '', 'toString', '01', 'hasOwnProperty'],
        map = new Map<string, object>()
      for (let i = 0; i < keys.length; i++) map.set(keys[i]!, i % 2 === 0 ? shared : other)
      const restore = () => {
        map.clear()
        for (let i = 0; i < keys.length; i++) map.set(keys[i]!, i % 2 === 0 ? shared : other)
      }
      try {
        assert.equal(m.capture(cap, map), keys.length)
        m.assert(cap)
        const projected = m.map(cap, map)
        assert.deepEqual(
          projected.map((row: any) => row[0]),
          keys,
        )
        for (let i = 0; i < projected.length; i++)
          assert.equal(projected[i][1] === (i % 2 === 0 ? shared : other), true, 'actual aliased value at ordered key')
        // Updating in place and reinserting the LAST key retain exact native order.
        map.set('__proto__', shared)
        m.assert(cap)
        map.delete('hasOwnProperty')
        map.set('hasOwnProperty', other)
        m.assert(cap)
        // A same-size key substitution and an earlier-key reinsert both change it.
        map.delete('2')
        map.set('02', other)
        assert.throws(() => m.assert(cap), /Map membership.order changed/)
        restore()
        m.assert(cap)
        map.delete('10')
        map.set('10', shared)
        assert.throws(() => m.assert(cap), /Map membership.order changed/)
        restore()
        m.assert(cap)
        map.set('constructor', {})
        assert.throws(() => m.assert(cap), /Map membership.order changed/)
        restore()
        m.assert(cap)
      } finally {
        m.dispose(cap)
      }
    },
  )
  test(
    kind + ' keeps all-string primitive Map values exact beside opaque reference rows after failed assertions',
    () => {
      const m = methods(kind),
        cap = m.create(),
        shared = {},
        owner = { shared },
        refs = new Map([['reference', shared]]),
        symbol = Symbol('value'),
        entries: readonly (readonly [string, unknown])[] = [
          ['null', null],
          ['undefined', undefined],
          ['true', true],
          ['false', false],
          ['zero', 0],
          ['negative-zero', -0],
          ['nan', NaN],
          ['infinity', Infinity],
          ['text', 'value'],
          ['bigint', 7n],
          ['symbol', symbol],
        ],
        map = new Map<string, unknown>(entries)
      try {
        m.own(cap, owner, 'shared')
        m.capture(cap, refs)
        assert.equal(m.capture(cap, map), entries.length)
        m.assert(cap)
        const output = m.map(cap, map)
        assert.deepEqual(
          output.map((row: any) => row[0]),
          entries.map(row => row[0]),
        )
        for (let i = 0; i < entries.length; i++)
          assert.equal(Object.is(output[i][1], entries[i]![1]), true, 'original primitive SameValue preserved')
        map.set('nan', NaN)
        m.assert(cap)
        for (const [key, original] of entries) {
          map.set(key, shared)
          assert.throws(
            () => m.assert(cap),
            /Map membership.order changed/,
            'known recipe reference cannot impersonate primitive',
          )
          map.set(key, original)
          m.assert(cap)
        }
        for (const [key, replacement, original] of [
          ['null', undefined, null],
          ['undefined', null, undefined],
          ['zero', -0, 0],
          ['negative-zero', 0, -0],
          ['nan', 0, NaN],
          ['symbol', Symbol('value'), symbol],
        ] as const) {
          map.set(key, replacement)
          assert.throws(() => m.assert(cap), /Map membership.order changed/)
          map.set(key, original)
          m.assert(cap)
        }
        refs.set('reference', {})
        assert.throws(() => m.assert(cap), /Map membership.order changed/)
        refs.set('reference', shared)
        m.assert(cap)
        assert.equal(owner.shared === shared, true, 'same exact object remains current after every repaired assertion')
      } finally {
        m.dispose(cap)
      }
    },
  )
}
