// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    b = await build({
      stdin: {
        contents:
          "export * from './server/authority/AuthorityRawPlanningData';export {default as Prototype} from './shared/entity/Prototype'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'private-capture-lists.ts',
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
  const c = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(s: string, p: string): void
  }
  c.filename = __filename + '.bundle.cjs'
  c.paths = Module._nodeModulePaths(root)
  c._compile(b.outputFiles[0]!.text, c.filename)
  api = c.exports
})

test('private Raw and Lookup capture ignores poisoned index, iterator, push and prototype intrinsics while public arrays remain ordinary and frozen', () => {
  const define = Object.defineProperty,
    remove = Reflect.deleteProperty,
    proto = Object.getPrototypeOf,
    shared = {},
    record = { first: shared, n: 7 },
    array = [0, 1, 2, 3, 4, 5, 6, 7],
    map = new Map<any, any>([
      [record, shared],
      [shared, record],
    ]),
    flags = { _set: new Set(['a']) },
    mutable = { _set: new Set(['b']) },
    names = ['a', 'b'],
    parent = { inherited: 8 },
    inherited = Object.create(parent),
    get = () => 7,
    accessor = {}
  define(accessor, 'v', { get, configurable: true })
  const rawTarget: any = {},
    branded = api.Prototype.wrapComponentToProxy('owned', {}, rawTarget, { fallback: 9 }),
    leaves = Array.from({ length: 10 }, (_, i) => Object.freeze({ n: i })),
    saved = [
      { o: Array.prototype, k: '0' as PropertyKey, d: Object.getOwnPropertyDescriptor(Array.prototype, '0') },
      { o: Array.prototype, k: '5' as PropertyKey, d: Object.getOwnPropertyDescriptor(Array.prototype, '5') },
      { o: Object.prototype, k: '0' as PropertyKey, d: Object.getOwnPropertyDescriptor(Object.prototype, '0') },
      {
        o: Array.prototype,
        k: Symbol.iterator as PropertyKey,
        d: Object.getOwnPropertyDescriptor(Array.prototype, Symbol.iterator),
      },
      { o: Array.prototype, k: 'push' as PropertyKey, d: Object.getOwnPropertyDescriptor(Array.prototype, 'push') },
      { o: Object, k: 'setPrototypeOf' as PropertyKey, d: Object.getOwnPropertyDescriptor(Object, 'setPrototypeOf') },
    ]
  let callbacks = 0,
    r: any,
    l: any,
    rawOutputs: any,
    lookupOutputs: any
  try {
    for (let i = 0; i < 4; i++) {
      const s = saved[i]!
      define(s.o, s.k, {
        configurable: true,
        get() {
          callbacks++
          throw Error('inherited capture hook')
        },
        set() {
          callbacks++
          throw Error('inherited capture hook')
        },
      })
    }
    for (let i = 4; i < saved.length; i++) {
      const s = saved[i]!
      define(s.o, s.k, {
        ...s.d,
        value() {
          callbacks++
          throw Error('replaced capture intrinsic')
        },
      })
    }
    r = api.createAuthorityRawPlanningData()
    l = api.createAuthorityLookupPlanningData()
    const kinds = ['Raw', 'Lookup']
    for (let k = 0; k < kinds.length; k++) {
      const kind = kinds[k]!,
        cap = k === 0 ? r : l,
        prefix = 'Authority' + kind + 'Planning',
        out = {
          record: api['read' + prefix + 'Record'](cap, record),
          array: api['read' + prefix + 'Array'](cap, array),
          map: api['read' + prefix + 'Map'](cap, map),
          point: api['read' + prefix + 'Point'](cap, { x: 1, y: 2 }),
        }
      api['read' + prefix + 'Field'](cap, inherited, 'inherited')
      api['read' + prefix + 'Field'](cap, branded, 'fallback')
      api['pin' + prefix + 'Accessor'](cap, accessor, 'v', get)
      for (let i = 0; i < leaves.length; i++) api['read' + prefix + 'Own'](cap, leaves[i], 'n')
      if (kind === 'Raw') {
        api.readAuthorityRawPlanningFlags(cap, flags, names)
        api.readAuthorityRawPlanningMutableFlags(cap, mutable, names)
      }
      api['assert' + prefix + 'Data'](cap)
      if (k === 0) rawOutputs = out
      else lookupOutputs = out
    }
  } finally {
    // Teardown is intentionally exercised before ambient prototypes are restored.
    try {
      if (r) api.disposeAuthorityRawPlanningData(r)
      if (l) api.disposeAuthorityLookupPlanningData(l)
    } finally {
      for (let i = 0; i < saved.length; i++) {
        const s = saved[i]!
        if (s.d) define(s.o, s.k, s.d)
        else remove(s.o, s.k)
      }
    }
  }
  assert.equal(callbacks, 0)
  for (const out of [rawOutputs, lookupOutputs]) {
    for (const value of [out.record, out.array, out.map, out.point, ...out.record, ...out.map]) {
      assert.equal(Array.isArray(value), true)
      assert.equal(proto(value), Array.prototype)
      assert.equal(Object.isFrozen(value), true)
    }
    assert.deepEqual(Array.from(out.array), array)
    assert.deepEqual(Array.from(out.point), [1, 2])
    assert.equal(out.map[0][0], record)
    assert.equal(out.map[0][1], shared)
  }
})

test('failed captures dispose cleanly and successful captures still refuse later changes for both purposes', () => {
  for (const kind of ['Raw', 'Lookup']) {
    const prefix = 'Authority' + kind + 'Planning',
      cap = api['create' + prefix + 'Data'](),
      shared = {},
      record = { first: shared, n: 7 },
      map = new Map<any, any>([[record, shared]])
    try {
      api['read' + prefix + 'Record'](cap, record)
      api['read' + prefix + 'Map'](cap, map)
      api['assert' + prefix + 'Data'](cap)
      record.n = 8
      assert.throws(() => api['assert' + prefix + 'Data'](cap), /edge changed: n/)
      record.n = 7
      map.set(record, {})
      assert.throws(() => api['assert' + prefix + 'Data'](cap), /Map membership.order changed/)
      map.set(record, shared)
      api['assert' + prefix + 'Data'](cap)
    } finally {
      api['dispose' + prefix + 'Data'](cap)
    }
    assert.throws(() => api['assert' + prefix + 'Data'](cap), /foreign or disposed/)
    const failed = api['create' + prefix + 'Data'](),
      bad: any = { first: 7 }
    let getterCalls = 0
    Object.defineProperty(bad, 'bad', {
      get() {
        getterCalls++
        return 1
      },
      enumerable: true,
    })
    try {
      assert.throws(() => api['read' + prefix + 'Record'](failed, bad), /accessor refused/)
    } finally {
      api['dispose' + prefix + 'Data'](failed)
    }
    assert.equal(getterCalls, 0)
    assert.throws(() => api['assert' + prefix + 'Data'](failed), /foreign or disposed/)
  }
})
