// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine public opaque DATA recipes only; no traversal hooks or Source grants.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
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
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function methods(kind: 'Raw' | 'Lookup') {
  const p = 'Authority' + kind + 'Planning'
  return {
    create: api['create' + p + 'Data'],
    own: api['read' + p + 'Own'],
    map: api['read' + p + 'Map'],
    assert: api['assert' + p + 'Data'],
    dispose: api['dispose' + p + 'Data'],
  }
}
for (const kind of ['Raw', 'Lookup'] as const) {
  test(kind + ' validates fresh native Map size, insertion order and exact key/value identity', () => {
    const m = methods(kind),
      cap = m.create(),
      key = {},
      value = {},
      other = {},
      fn = () => 7,
      holder = { registered: other },
      rows: any[] = [
        ['first', value],
        [key, fn],
        [fn, NaN],
        [undefined, -0],
      ],
      map = new Map<any, any>(rows),
      empty = new Map()
    const restore = () => {
      map.clear()
      for (const [k, v] of rows) map.set(k, v)
    }
    try {
      m.own(cap, holder, 'registered')
      const output = m.map(cap, map),
        none = m.map(cap, empty)
      assert.equal(Object.getPrototypeOf(output) === Array.prototype, true)
      assert.equal(Object.getPrototypeOf(output[0]) === Array.prototype, true)
      assert.equal(Object.isFrozen(output), true)
      assert.equal(Object.isFrozen(output[0]), true)
      assert.equal(none.length, 0)
      m.assert(cap)
      map.set('first', value)
      m.assert(cap)
      for (const replacement of [other, {}]) {
        map.set('first', replacement)
        assert.throws(() => m.assert(cap), /raw Map membership\/order changed/)
        map.set('first', value)
        m.assert(cap)
      }
      map.delete(key)
      map.set({}, fn)
      assert.throws(() => m.assert(cap), /raw Map membership\/order changed/)
      restore()
      m.assert(cap)
      map.delete('first')
      map.set('first', value)
      assert.equal(map.size, rows.length)
      assert.throws(() => m.assert(cap), /raw Map membership\/order changed/)
      restore()
      m.assert(cap)
      map.set('extra', 7)
      assert.throws(() => m.assert(cap), /raw Map expired or changed size/)
      map.delete('extra')
      m.assert(cap)
      map.delete(key)
      assert.throws(() => m.assert(cap), /raw Map expired or changed size/)
      restore()
      m.assert(cap)
      map.set(undefined, 0)
      assert.throws(() => m.assert(cap), /raw Map membership\/order changed/)
      map.set(undefined, -0)
      m.assert(cap)
      let traps = 0
      const proxy = new Proxy(map, {
        get() {
          traps++
          throw Error('unreached Map proxy get')
        },
        getPrototypeOf() {
          traps++
          throw Error('unreached Map proxy prototype')
        },
      })
      assert.throws(() => m.map(cap, proxy), /ordinary native Map required/)
      assert.equal(traps, 0)
      let opaqueTraps = 0
      const opaque = new Proxy(
          {},
          {
            get() {
              opaqueTraps++
              throw Error('unreached opaque value get')
            },
            getPrototypeOf() {
              opaqueTraps++
              throw Error('unreached opaque value prototype')
            },
            ownKeys() {
              opaqueTraps++
              throw Error('unreached opaque value keys')
            },
          },
        ),
        opaqueMap = new Map<any, any>([[opaque, opaque]])
      m.map(cap, opaqueMap)
      m.assert(cap)
      opaqueMap.set(opaque, {})
      assert.throws(() => m.assert(cap), /raw Map membership\/order changed/)
      opaqueMap.set(opaque, opaque)
      m.assert(cap)
      assert.equal(opaqueTraps, 0)
    } finally {
      m.dispose(cap)
    }
  })
  test(kind + ' Map assertion bypasses post-import native prototype, instance and iterator traversal poison', () => {
    const m = methods(kind),
      cap = m.create(),
      child = {},
      map = new Map<any, any>([
        ['k', child],
        ['fn', () => 7],
      ]),
      define = Object.defineProperty,
      remove = Reflect.deleteProperty,
      iteratorPrototype = Object.getPrototypeOf(map.entries()),
      saved = [
        { owner: Map.prototype, key: 'forEach', descriptor: Object.getOwnPropertyDescriptor(Map.prototype, 'forEach') },
        { owner: Map.prototype, key: 'entries', descriptor: Object.getOwnPropertyDescriptor(Map.prototype, 'entries') },
        {
          owner: iteratorPrototype,
          key: 'next',
          descriptor: Object.getOwnPropertyDescriptor(iteratorPrototype, 'next'),
        },
        { owner: map, key: 'forEach', descriptor: Object.getOwnPropertyDescriptor(map, 'forEach') },
        { owner: map, key: 'entries', descriptor: Object.getOwnPropertyDescriptor(map, 'entries') },
        { owner: map, key: Symbol.iterator, descriptor: Object.getOwnPropertyDescriptor(map, Symbol.iterator) },
        { owner: map, key: 'size', descriptor: Object.getOwnPropertyDescriptor(map, 'size') },
      ]
    let calls = 0,
      primary: unknown,
      stale: unknown
    const poison = () => {
      calls++
      throw Error('public Map traversal was dispatched')
    }
    try {
      m.map(cap, map)
      m.assert(cap)
      for (let i = 0; i < saved.length; i++) {
        const row = saved[i]!
        define(row.owner, row.key, i < 3 ? { ...row.descriptor, value: poison } : { configurable: true, get: poison })
      }
      try {
        m.assert(cap)
        map.set('k', {})
        try {
          m.assert(cap)
        } catch (error) {
          stale = error
        } finally {
          map.set('k', child)
        }
        m.assert(cap)
      } catch (error) {
        primary = error
      }
    } finally {
      for (const row of saved)
        if (row.descriptor) define(row.owner, row.key, row.descriptor)
        else remove(row.owner, row.key)
      m.dispose(cap)
    }
    assert.equal(primary === undefined, true, 'genuine captured traversal must ignore all public poison')
    assert.equal(calls, 0)
    assert.match(String((stale as Error | undefined)?.message), /raw Map membership\/order changed/)
  })
  test(
    kind +
      ' defers the actual Map mismatch error until native traversal returns and does not retain its Map or owned graph',
    async () => {
      const m = methods(kind),
        make = () => {
          const map = new Map<any, any>(),
            graph = { map, owned: 'actual graph' },
            actor = { graph, id: 'actual actor' },
            cap = m.create()
          map.set('actor', actor)
          map.set('fault', 1)
          m.map(cap, map)
          m.own(cap, actor, 'graph')
          m.assert(cap)
          map.set('fault', 2)
          let error: unknown
          try {
            m.assert(cap)
          } catch (caught) {
            error = caught
          } finally {
            m.dispose(cap)
          }
          if (!(error instanceof Error)) throw Error('actual mismatch must produce a retained Raw Error')
          return { error, map: new WeakRef(map), graph: new WeakRef(graph) }
        },
        value = make(),
        gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
      assert.equal(typeof gc, 'function', 'Root must run with --expose-gc; no skipped retained-error proof')
      assert.equal((value.error as Error & { code?: unknown }).code, 'UNSUPPORTED_RAW_PLANNING_DATA')
      assert.match(value.error.message, /raw Map membership\/order changed/)
      // Keep the actual Error strong but do not read/format its lazy stack before
      // proving collection: formatting can discard exactly the leaking frames.
      let cleared = false
      for (let cycle = 0; cycle < 20; cycle++) {
        await new Promise<void>(resolve => setImmediate(resolve))
        gc!()
        await new Promise<void>(resolve => setImmediate(resolve))
        if (value.map.deref() === undefined && value.graph.deref() === undefined) {
          cleared = true
          break
        }
      }
      assert.equal(
        cleared,
        true,
        'retaining the actual untouched-stack mismatch Error must not retain Map or owned graph',
      )
      const stack = value.error.stack
      assert.equal(typeof stack, 'string')
      assert.match(value.error.message, /raw Map membership\/order changed/)
    },
  )
  test(
    kind + ' does not retain a Map after a completed genuine assertion and refuses its actually collected lifetime',
    async () => {
      const m = methods(kind),
        make = () => {
          const cap = m.create(),
            map = new Map([['owned', 7]])
          m.map(cap, map)
          m.assert(cap)
          return { cap, weak: new WeakRef(map) }
        }
      const value = make(),
        gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
      try {
        assert.equal(typeof gc, 'function', 'Root must run with --expose-gc; no skipped collection proof')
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
        assert.equal(cleared, true, 'actual Map must be collected after the private synchronous traversal returns')
        assert.throws(() => m.assert(value.cap), /raw Map expired or changed size/)
      } finally {
        m.dispose(value.cap)
      }
    },
  )
}
