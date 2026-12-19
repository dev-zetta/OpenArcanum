// SPDX-License-Identifier: GPL-3.0-or-later
// Actual Raw/Lookup owners and genuine immutable property/generation brands.
// Membership stamps do not certify mutable fields, a World or an allocation.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any, bundle: string, root: string
function evaluate(label: string) {
  const filename = __filename + '.' + label + '.bundle.cjs',
    compiled = new Module(filename, module) as InstanceType<typeof Module> & {
      _compile(source: string, file: string): void
    }
  compiled.filename = filename
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(bundle, filename)
  return compiled.exports
}
before(async () => {
  root = path.resolve(__dirname, '../../..')
  const { build, stop } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export * from './authority/AuthorityRawPlanningData';export * from '../shared/entity/OwnedRegistryGeneration'",
        resolveDir: path.join(root, '@openarcanum/agate/src/server'),
        sourcefile: 'owned-registry-planning-test-api.ts',
      },
      bundle: true,
      write: false,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  stop()
  bundle = built.outputFiles[0]!.text
  api = evaluate('normal')
})
function methods(owner: any, kind: 'Raw' | 'Lookup') {
  const stem = 'Authority' + kind + 'Planning'
  return {
    create: owner['create' + stem + 'Data'],
    own: owner['read' + stem + 'Own'],
    read: owner['read' + stem + 'Map'],
    record: owner['record' + stem + 'Map'],
    assert: owner['assert' + stem + 'Data'],
    dispose: owner['dispose' + stem + 'Data'],
  }
}
async function requireCollected(weak: WeakRef<object>): Promise<void> {
  const gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
  assert.equal(typeof gc, 'function', 'Run the named weak-recipe case with --expose-gc; collection is not skipped')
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
  assert.equal(cleared, true, 'planning recipes must not retain their owner or registry graph')
}

test('Raw and Lookup capture sealed registry properties and ordered projections while preserving mutable field checks', () => {
  for (const kind of ['Raw', 'Lookup'] as const) {
    const m = methods(api, kind),
      actor = { state: 'ground' },
      other = { state: 'standing' },
      view = api.createOwnedRegistryGeneration([
        ['first', actor],
        ['second', other],
      ]),
      holder = { entities: view },
      writer = api.installOwnedRegistryProperty(holder, 'entities', view),
      image = m.create(),
      membership = m.create(),
      fields = m.create()
    try {
      assert.equal(m.own(image, holder, 'entities') === view, true, kind)
      assert.equal(m.record(image, view), 2, kind)
      assert.equal(m.record(membership, view), 2, kind)
      const rows = m.read(image, view)
      assert.equal(rows.length, 2)
      assert.equal(rows[0][0], 'first')
      assert.equal(rows[1][0], 'second')
      assert.equal(rows[0][1] === actor, true)
      assert.equal(rows[1][1] === other, true)
      assert.equal(Object.isFrozen(rows), true)
      assert.equal(Object.isFrozen(rows[0]), true)
      assert.equal(m.own(fields, actor, 'state'), 'ground')
      m.assert(image)
      m.assert(membership)
      m.assert(fields)
      actor.state = 'held'
      m.assert(membership)
      m.assert(image)
      assert.throws(
        () => m.assert(fields),
        /descriptor|DATA|value/,
        kind + ' still validates explicitly consumed actor fields',
      )
      actor.state = 'ground'
      m.assert(fields)
      const next = api.createOwnedRegistryGeneration([
        ['second', other],
        ['first', actor],
      ])
      writer.install(next)
      assert.equal(writer.revision, 1)
      assert.equal(holder.entities === next, true)
      assert.throws(
        () => m.assert(image),
        /generation differs/,
        kind + ' refuses a changed current property even with the same members',
      )
      m.assert(membership)
      writer.install(view)
      assert.equal(writer.revision, 2)
      m.assert(image)
      m.assert(fields)
    } finally {
      m.dispose(image)
      m.dispose(membership)
      m.dispose(fields)
    }
  }
})

test('Raw and Lookup refuse unowned registry and field accessors without dispatching getters or Proxy traps', () => {
  for (const kind of ['Raw', 'Lookup'] as const) {
    const m = methods(api, kind),
      view = api.createOwnedRegistryGeneration([]),
      recipe = m.create()
    let getters = 0,
      traps = 0
    const custom = Object.defineProperty({}, 'entities', {
        get() {
          getters++
          return view
        },
      }),
      field = Object.defineProperty({}, 'state', {
        get() {
          getters++
          return 'ground'
        },
      }),
      proxy = new Proxy(
        { entities: view },
        {
          get() {
            traps++
            throw Error('get')
          },
          getOwnPropertyDescriptor() {
            traps++
            throw Error('descriptor')
          },
          getPrototypeOf() {
            traps++
            throw Error('prototype')
          },
        },
      )
    try {
      assert.throws(() => m.own(recipe, custom, 'entities'), /accessor refused/)
      assert.throws(() => m.own(recipe, field, 'state'), /accessor refused/)
      assert.throws(() => m.own(recipe, proxy, 'entities'), /Proxy|ordinary|unsupported/i)
      assert.equal(getters, 0)
      assert.equal(traps, 0)
      const holder = { entities: view },
        writer = api.installOwnedRegistryProperty(holder, 'entities', view),
        fresh = m.create()
      try {
        assert.equal(m.own(fresh, holder, 'entities') === view, true)
        m.record(fresh, view)
        m.assert(fresh)
        assert.equal(writer.revision, 0)
      } finally {
        m.dispose(fresh)
      }
    } finally {
      m.dispose(recipe)
    }
  }
})

test('Raw and Lookup registry recipes retain neither sealed holders generations nor member values', async () => {
  for (const kind of ['Raw', 'Lookup'] as const) {
    const m = methods(api, kind),
      make = () => {
        const actor = { state: 'ground' },
          view = api.createOwnedRegistryGeneration([['actor', actor]]),
          holder = { entities: view },
          writer = api.installOwnedRegistryProperty(holder, 'entities', view),
          recipe = m.create()
        assert.equal(writer.get() === view, true)
        m.own(recipe, holder, 'entities')
        m.record(recipe, view)
        m.assert(recipe)
        return { recipe, holder: new WeakRef(holder), view: new WeakRef(view), actor: new WeakRef(actor) }
      },
      saved = make()
    try {
      await requireCollected(saved.holder)
      await requireCollected(saved.view)
      await requireCollected(saved.actor)
      assert.throws(() => m.assert(saved.recipe), /expired|changed|stamp|generation/i)
    } finally {
      m.dispose(saved.recipe)
    }
  }
})

test('owned Raw and Lookup membership assertions avoid native Map traversal with a genuine native control', () => {
  // Compile a fresh module while a benign counting wrapper is installed, then
  // restore the global before any capture/assert. Only assert windows count.
  const descriptor = Object.getOwnPropertyDescriptor(Map.prototype, 'forEach')!,
    native = descriptor.value,
    apply = Reflect.apply
  let counting = false,
    traversals = 0,
    isolated: any
  try {
    Object.defineProperty(Map.prototype, 'forEach', {
      ...descriptor,
      value: function (this: Map<unknown, unknown>, callback: Function, thisArg?: unknown) {
        if (counting) traversals++
        return apply(native, this, [callback, thisArg])
      },
    })
    isolated = evaluate('captured-traversal-control')
  } finally {
    Object.defineProperty(Map.prototype, 'forEach', descriptor)
  }
  const nativeMap = new Map<string, object>()
  for (let index = 0; index < 3428; index++) nativeMap.set('actor-' + index, { index })
  const view = isolated.createOwnedRegistryGeneration(nativeMap)
  for (const kind of ['Raw', 'Lookup'] as const) {
    const m = methods(isolated, kind),
      ordinary = m.create(),
      owned = m.create(),
      projected = m.create()
    const measure = (recipe: unknown) => {
      traversals = 0
      counting = true
      try {
        m.assert(recipe)
        return traversals
      } finally {
        counting = false
      }
    }
    try {
      assert.equal(m.record(ordinary, nativeMap), 3428)
      assert.equal(m.record(owned, view), 3428)
      const rows = m.read(projected, view)
      assert.equal(rows.length, 3428)
      assert.equal(rows[3427][0], 'actor-3427')
      assert.equal(rows[3427][1] === nativeMap.get('actor-3427'), true)
      assert.equal(measure(ordinary) > 0, true, kind + ' native Map assertion activates the captured traversal control')
      assert.equal(measure(owned), 0, kind + ' owned record-only assertion is independent of registry entry count')
      assert.equal(
        measure(projected),
        0,
        kind + ' projecting once does not turn later assertions into registry traversal',
      )
      const original = nativeMap.get('actor-0')!
      nativeMap.set('actor-0', {})
      assert.throws(() => measure(ordinary), /membership|order|changed/i)
      nativeMap.set('actor-0', original)
      assert.equal(measure(ordinary) > 0, true)
      assert.equal(measure(owned), 0)
    } finally {
      counting = false
      m.dispose(ordinary)
      m.dispose(owned)
      m.dispose(projected)
    }
  }
})
