// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(p: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/server/authority/AuthorityRawPlanningData'",
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'raw-execution-controls.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
      _compile(s: string, p: string): void
    }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(r.outputFiles[0]!.text, m.filename)
  api = m.exports
})
const raw = () => api.createAuthorityRawPlanningData(),
  run = (f: () => any) => api.withAuthorityRawPlanningExecutionIdentities(f)
test('raw execution identities preserve fresh values descriptors prototypes and ordered membership after successful assertions', () => {
  const recipe = raw(),
    shared = {},
    owner = { child: shared, n: 7 },
    map = new Map<any, any>([
      ['a', shared],
      ['b', {}],
    ])
  try {
    run(() => {
      api.readAuthorityRawPlanningOwn(recipe, owner, 'child')
      api.readAuthorityRawPlanningOwn(recipe, owner, 'n')
      api.readAuthorityRawPlanningMap(recipe, map)
      api.assertAuthorityRawPlanningData(recipe)
      owner.n = 8
      assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /edge changed: n/)
      owner.n = 7
      api.assertAuthorityRawPlanningData(recipe)
      owner.child = {}
      assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /edge changed: child/)
      owner.child = shared
      const d = Object.getOwnPropertyDescriptor(owner, 'n')!
      Object.defineProperty(owner, 'n', { ...d, writable: false })
      assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /edge changed: n/)
      Object.defineProperty(owner, 'n', d)
      Object.setPrototypeOf(owner, null)
      assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /prototype changed/)
      Object.setPrototypeOf(owner, Object.prototype)
      const last = map.get('b')
      map.delete('a')
      map.set('a', shared)
      assert.throws(() => api.assertAuthorityRawPlanningData(recipe), /Map membership.order changed/)
      map.clear()
      map.set('a', shared)
      map.set('b', last)
      api.assertAuthorityRawPlanningData(recipe)
    })
  } finally {
    api.disposeAuthorityRawPlanningData(recipe)
  }
})
test('raw execution identities isolate real recipes and nested calls and do not grant copied or wrong-kind recipes', () => {
  const left = raw(),
    right = raw(),
    a = { n: 1 },
    b = { n: 2 },
    lookup = api.createAuthorityLookupPlanningData()
  try {
    run(() => {
      api.readAuthorityRawPlanningOwn(left, a, 'n')
      api.readAuthorityRawPlanningOwn(right, b, 'n')
      api.assertAuthorityRawPlanningData(left)
      api.assertAuthorityRawPlanningData(right)
      assert.throws(
        () =>
          run(() => {
            api.assertAuthorityRawPlanningData(left)
            a.n = 3
            api.assertAuthorityRawPlanningData(left)
          }),
        /edge changed: n/,
      )
      a.n = 1
      api.assertAuthorityRawPlanningData(left)
      b.n = 4
      assert.throws(() => api.assertAuthorityRawPlanningData(right), /edge changed: n/)
      b.n = 2
      assert.throws(() => api.assertAuthorityRawPlanningData({ ...left }), /foreign or disposed/)
      assert.throws(() => api.assertAuthorityRawPlanningData(lookup), /foreign or disposed/)
      api.disposeAuthorityRawPlanningData(left)
      assert.throws(() => api.assertAuthorityRawPlanningData(left), /foreign or disposed/)
      api.assertAuthorityRawPlanningData(right)
    })
  } finally {
    api.disposeAuthorityRawPlanningData(left)
    api.disposeAuthorityRawPlanningData(right)
    api.disposeAuthorityLookupPlanningData(lookup)
  }
})
function released(mode: string) {
  const leaf = Object.freeze({ n: 7 }),
    recipe = raw(),
    weak = new WeakRef(leaf)
  api.readAuthorityRawPlanningOwn(recipe, leaf, 'n')
  let pending: Promise<void> | undefined
  try {
    const result = run(() => {
      api.assertAuthorityRawPlanningData(recipe)
      if (mode === 'throw') throw Error('expected synchronous exit')
      if (mode === 'async') return new Promise<void>(resolve => setImmediate(resolve))
    })
    if (result) pending = result
  } catch (error) {
    assert.equal((error as Error).message, 'expected synchronous exit')
  }
  return { recipe, weak, pending }
}
async function requireCollected(weak: WeakRef<object>) {
  const gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
  assert.equal(typeof gc, 'function', 'Run this case with --expose-gc')
  let cleared = false
  for (let i = 0; i < 20; i++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    gc!()
    await new Promise<void>(resolve => setImmediate(resolve))
    if (weak.deref() === undefined) {
      cleared = true
      break
    }
  }
  assert.equal(cleared, true, 'execution identity scope must release genuine target within20 bounded jobs')
}
test('raw execution identity stores retire on return throw and asynchronous return without retaining weak world targets', async () => {
  for (const mode of ['return', 'throw', 'async']) {
    const f = released(mode)
    try {
      await f.pending
      await requireCollected(f.weak)
      assert.throws(() => api.assertAuthorityRawPlanningData(f.recipe), /expired|prototype changed/)
    } finally {
      api.disposeAuthorityRawPlanningData(f.recipe)
    }
  }
})
