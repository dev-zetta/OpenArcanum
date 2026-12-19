// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine Raw recipes and native WeakRef targets; no Source or execution grant.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any,
  dereferences = 0
const nativeDeref = WeakRef.prototype.deref,
  nativeApply = Reflect.apply,
  dereferenced = new WeakSet<object>()
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export * from './server/authority/AuthorityRawPlanningData'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'lookup-identity-borrow.ts',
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
  const descriptor = Object.getOwnPropertyDescriptor(WeakRef.prototype, 'deref')!
  // Count the actual native calls, not a simulated weak identity. Restore the
  // ambient method immediately; the bundled reader retains this delegate.
  try {
    Object.defineProperty(WeakRef.prototype, 'deref', {
      ...descriptor,
      value: function (this: WeakRef<object>) {
        dereferences++
        const value = nativeApply(nativeDeref, this, [])
        if (value) dereferenced.add(value)
        return value
      },
    })
    compiled._compile(built.outputFiles[0]!.text, compiled.filename)
    api = compiled.exports
  } finally {
    Object.defineProperty(WeakRef.prototype, 'deref', descriptor)
  }
})
const recipe = () => api.createAuthorityLookupPlanningData()
const read = (r: any, owner: object, key: PropertyKey) => api.readAuthorityLookupPlanningOwn(r, owner, key)
const review = (r: any) => api.assertAuthorityLookupPlanningData(r)
const borrow = <T,>(r: any, body: () => T): T => api.withAuthorityLookupPlanningIdentityBorrow(r, body)
const dispose = (r: any) => api.disposeAuthorityLookupPlanningData(r)

test('one synchronous operation borrows only native-dereferenced identities and clears them before the next assertion', () => {
  const r = recipe(),
    owner = { n: 7 }
  try {
    read(r, owner, 'n')
    let before = dereferences
    assert.equal(
      borrow(r, () => {
        review(r)
        review(r)
        review(r)
        return 23
      }),
      23,
    )
    assert.equal(dereferences - before, 1, 'three full assertions use one actual native target dereference')
    before = dereferences
    review(r)
    assert.equal(dereferences - before, 1, 'ordinary assertion after return is fresh')
    before = dereferences
    borrow(r, () => {
      review(r)
      borrow(r, () => {
        review(r)
        review(r)
      })
      review(r)
    })
    assert.equal(dereferences - before, 2, 'nested operation owns a separate finally-cleared table')
    before = dereferences
    review(r)
    assert.equal(dereferences - before, 1)
  } finally {
    dispose(r)
  }
})

test('borrowed identities never approve later values descriptors prototypes or ordered Map membership', () => {
  const r = recipe(),
    shared = {},
    owner = { n: 7, zero: -0, child: shared },
    first = {},
    second = {},
    map = new Map<any, any>([
      [first, shared],
      [second, shared],
    ]),
    proto = {},
    inherited = Object.create(proto)
  Object.defineProperty(proto, 'n', { value: 3, writable: true, configurable: true })
  let getters = 0,
    foreignCalls = 0,
    proxyTraps = 0
  try {
    api.readAuthorityLookupPlanningRecord(r, owner)
    api.readAuthorityLookupPlanningMap(r, map)
    api.readAuthorityLookupPlanningField(r, inherited, 'n')
    borrow(r, () => {
      review(r)
      owner.n = 8
      assert.throws(() => review(r), /edge changed: n/)
      owner.n = 7
      owner.zero = 0
      assert.throws(() => review(r), /edge changed: zero/)
      owner.zero = -0
      owner.child = {}
      assert.throws(() => review(r), /edge changed: child/)
      owner.child = shared
      map.delete(first)
      map.set(first, shared)
      assert.throws(() => review(r), /Map membership.order changed/)
      map.clear()
      map.set(first, shared)
      map.set(second, shared)
      const descriptor = Object.getOwnPropertyDescriptor(owner, 'n')!
      try {
        Object.defineProperty(owner, 'n', {
          get() {
            getters++
            return 7
          },
          configurable: true,
          enumerable: true,
        })
        assert.throws(() => review(r), /edge changed: n/)
      } finally {
        Object.defineProperty(owner, 'n', descriptor)
      }
      Object.setPrototypeOf(inherited, { n: 3 })
      assert.throws(() => review(r), /prototype changed/)
      Object.setPrototypeOf(inherited, proto)
      review(r)
      const flags = { _set: new Set(['A']) },
        raw = api.createAuthorityRawPlanningData()
      try {
        api.readAuthorityRawPlanningMutableFlags(raw, flags, ['A', 'B'])
        api.assertAuthorityRawPlanningData(raw)
        flags._set.add('B')
        assert.throws(() => api.assertAuthorityRawPlanningData(raw), /semantic flag Set changed/)
        flags._set = new Set(['A'])
        api.assertAuthorityRawPlanningData(raw)
        flags._set = new Set(['B'])
        assert.throws(() => api.assertAuthorityRawPlanningData(raw), /semantic flag Set changed/)
      } finally {
        api.disposeAuthorityRawPlanningData(raw)
      }
      assert.throws(
        () =>
          borrow({ ...r }, () => {
            foreignCalls++
          }),
        /foreign or disposed/,
      )
      assert.throws(
        () =>
          borrow(
            new Proxy(r, {
              get() {
                proxyTraps++
                throw Error('copied Proxy getter')
              },
            }),
            () => {
              foreignCalls++
            },
          ),
        /foreign or disposed/,
      )
    })
    assert.equal(getters, 0)
    assert.equal(foreignCalls, 0)
    assert.equal(proxyTraps, 0)
    review(r)
  } finally {
    dispose(r)
  }
})

test('undefined throws disposal and async results cannot leave an active identity borrow', async () => {
  const r = recipe(),
    owner = { n: 7 }
  read(r, owner, 'n')
  try {
    let caught = false,
      thrown: unknown = 23
    try {
      borrow(r, () => {
        review(r)
        throw undefined
      })
    } catch (error) {
      caught = true
      thrown = error
    }
    assert.equal(caught, true)
    assert.equal(thrown, undefined)
    let before = dereferences
    review(r)
    assert.equal(dereferences - before, 1, 'abrupt completion clears the operation table')
    before = dereferences
    const pending = borrow(r, async () => {
      review(r)
      await Promise.resolve()
      review(r)
    })
    await pending
    assert.equal(dereferences - before, 2, 'async continuation performs a new native dereference')
    let thenCalls = 0
    const opaque = Object.defineProperty({}, 'then', {
      get() {
        thenCalls++
        throw Error('result then getter must not run')
      },
    })
    assert.equal(
      borrow(r, () => {
        review(r)
        return opaque
      }) === opaque,
      true,
    )
    assert.equal(thenCalls, 0)
    assert.equal(
      borrow(r, () => {
        review(r)
        borrow(r, () => {
          review(r)
          dispose(r)
        })
        return 29
      }),
      29,
      'metadata cleanup adds no new return fault after disposal',
    )
    assert.throws(() => review(r), /foreign or disposed/)
    assert.throws(() => borrow(r, () => 7), /foreign or disposed/)
  } finally {
    dispose(r)
  }
})

function collectable(throwing: boolean): { r: any; owner: { child: object | undefined }; weak: WeakRef<object> } {
  const r = recipe(),
    owner: { child: object | undefined } = { child: {} },
    weak = new WeakRef(owner.child!)
  read(r, owner, 'child')
  let failed = false
  try {
    borrow(r, () => {
      review(r)
      review(r)
      assert.equal(
        dereferenced.has(owner.child!),
        false,
        'referenceGet-only expected value never takes the native-dereference promotion path',
      )
      if (throwing) throw undefined
    })
  } catch (error) {
    assert.equal(throwing, true)
    assert.equal(error, undefined)
    failed = true
  }
  assert.equal(failed, throwing)
  owner.child = undefined
  return { r, owner, weak }
}
async function collected(weak: WeakRef<object>): Promise<void> {
  const gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
  assert.equal(typeof gc, 'function', 'Root must run the genuine collection case with --expose-gc')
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
  assert.equal(cleared, true, 'old expected target is genuinely collected in bounded jobs')
}
test('completed and thrown borrows retain no expected-value or immutable-leaf roots across jobs', async () => {
  for (const throwing of [false, true]) {
    const f = collectable(throwing)
    try {
      await collected(f.weak)
      assert.throws(() => review(f.r), /edge changed: child/)
      assert.equal(f.owner.child, undefined)
    } finally {
      dispose(f.r)
    }
  }
  const make = () => {
    const leaf = Object.freeze({ n: 7 }),
      r = recipe()
    read(r, leaf, 'n')
    borrow(r, () => {
      review(r)
      review(r)
    })
    return { r, weak: new WeakRef(leaf) }
  }
  const f = make()
  try {
    await collected(f.weak)
    assert.throws(() => review(f.r), /object expired/)
  } finally {
    dispose(f.r)
  }
})
