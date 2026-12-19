// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../dist-types/server/authority/SourceMembershipSnapshot') &
  Pick<typeof import('../dist-types/shared/entity/OwnedRegistryGeneration'), 'createOwnedRegistryGeneration'>
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents:
          "export * from './@openarcanum/agate/src/server/authority/SourceMembershipSnapshot';export {createOwnedRegistryGeneration} from './@openarcanum/agate/src/shared/entity/OwnedRegistryGeneration'",
        resolveDir: root,
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(out.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

test('immutable membership snapshots bind the exact generation and immutable rows, without approving value fields', () => {
  const value = { alive: true },
    registry = api.createOwnedRegistryGeneration([['npc', value]]),
    rows = api.captureSourceMembershipSnapshot(registry),
    equal = api.createOwnedRegistryGeneration([['npc', value]])
  assert.equal(Object.isFrozen(rows) && Object.isFrozen(rows[0]), true)
  assert.equal(api.matchesImmutableSourceMembershipSnapshot(registry, rows), true)
  assert.equal(api.matchesImmutableSourceMembershipSnapshot(equal, rows), false)
  assert.equal(api.matchesImmutableSourceMembershipSnapshot(registry, [...rows]), false)
  assert.equal(api.matchesImmutableSourceMembershipSnapshot(new Map(registry), rows), false)
  value.alive = false
  assert.equal(
    api.matchesImmutableSourceMembershipSnapshot(registry, rows),
    true,
    'membership alone proves no current value-field or Source lifetime',
  )
  assert.throws(() => Reflect.apply(Map.prototype.set, registry, ['foreign', value]), TypeError)
})

test('ordinary mutable registries retain their original snapshots and always require a fresh comparison', () => {
  const a = {},
    b = {},
    registry = new Map([
      ['a', a],
      ['b', b],
    ]),
    rows = api.captureSourceMembershipSnapshot(registry)
  assert.equal(Object.isFrozen(rows), false)
  assert.deepEqual(rows, [
    ['a', a],
    ['b', b],
  ])
  assert.equal(api.matchesImmutableSourceMembershipSnapshot(registry, rows), false)
  registry.delete('a')
  registry.set('a', a)
  assert.deepEqual(
    [...registry],
    [
      ['b', b],
      ['a', a],
    ],
  )
  assert.equal(api.matchesImmutableSourceMembershipSnapshot(registry, rows), false)
  registry.clear()
  registry.set('a', a)
  registry.set('b', b)
  assert.deepEqual([...registry], rows)
  assert.equal(
    api.matchesImmutableSourceMembershipSnapshot(registry, rows),
    false,
    'ordered repair still takes the existing caller scan',
  )
})

test('nonreflexive pairs cannot bypass the existing strict equality comparison', () => {
  for (const pair of [
    [NaN, 1],
    [1, NaN],
  ] as const) {
    const registry = api.createOwnedRegistryGeneration([pair]),
      rows = api.captureSourceMembershipSnapshot(registry)
    assert.equal(api.matchesImmutableSourceMembershipSnapshot(registry, rows), false)
    assert.equal(
      [...registry].every(([key, value], index) => key === rows[index]![0] && value === rows[index]![1]),
      false,
    )
  }
})

test('copied proofs and unknown proxies cannot obtain immutable membership without property callbacks', () => {
  const registry = api.createOwnedRegistryGeneration([['npc', {}]]),
    rows = api.captureSourceMembershipSnapshot(registry)
  let touches = 0
  const proxy = new Proxy(registry, {
    get() {
      touches++
      throw Error('unexpected property read')
    },
    ownKeys() {
      touches++
      throw Error('unexpected shape read')
    },
  })
  assert.equal(api.matchesImmutableSourceMembershipSnapshot(proxy, rows), false)
  assert.equal(
    api.matchesImmutableSourceMembershipSnapshot(
      registry,
      new Proxy(rows, {
        get() {
          touches++
          throw Error('unexpected snapshot read')
        },
      }),
    ),
    false,
  )
  assert.equal(
    api.matchesImmutableSourceMembershipSnapshot(registry, { profile: 'owned-registry-generation-v1', version: 1 }),
    false,
  )
  assert.equal(api.matchesImmutableSourceMembershipSnapshot(registry, null), false)
  assert.equal(touches, 0)
})

test('immutable membership capture and checks retain captured native operations after public replacements', () => {
  const registry = api.createOwnedRegistryGeneration([['npc', {}]]),
    define = Object.defineProperty,
    originals = [
      { target: WeakMap.prototype, key: 'get' },
      { target: WeakMap.prototype, key: 'set' },
      { target: WeakRef.prototype, key: 'deref' },
      { target: Reflect, key: 'apply' },
      { target: Map.prototype, key: 'forEach' },
      { target: Map.prototype, key: Symbol.iterator },
    ].map(row => ({ ...row, descriptor: Object.getOwnPropertyDescriptor(row.target, row.key)! }))
  let touches = 0,
    matched = false,
    rows: readonly unknown[] = []
  try {
    for (const row of originals)
      define(row.target, row.key, {
        ...row.descriptor,
        value() {
          touches++
          throw Error('public operation invoked')
        },
      })
    rows = api.captureSourceMembershipSnapshot(registry)
    matched = api.matchesImmutableSourceMembershipSnapshot(registry, rows)
  } finally {
    for (const row of originals) define(row.target, row.key, row.descriptor)
  }
  assert.equal(matched, true)
  assert.equal(rows.length, 1)
  assert.equal(touches, 0)
})

function weakRegistry() {
  const registry = api.createOwnedRegistryGeneration([['npc', 1]])
  return { rows: api.captureSourceMembershipSnapshot(registry), weak: new WeakRef(registry) }
}
test('oversized immutable registries retain the existing fenced-reader validation path', () => {
  function* entries() {
    for (let index = 0; index < 100001; index++) yield [index, index] as const
  }
  const registry = api.createOwnedRegistryGeneration(entries()),
    rows = api.captureSourceMembershipSnapshot(registry)
  assert.equal(rows.length, 100001)
  assert.equal(Object.isFrozen(rows), false)
  assert.equal(api.matchesImmutableSourceMembershipSnapshot(registry, rows), false)
})
test('retaining an immutable membership snapshot does not retain its registry', async () => {
  const { rows, weak } = weakRegistry(),
    gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
  assert.equal(typeof gc, 'function', 'Run with --expose-gc')
  let collected = false
  for (let i = 0; i < 20; i++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    gc!()
    await new Promise<void>(resolve => setImmediate(resolve))
    if (weak.deref() === undefined) {
      collected = true
      break
    }
  }
  assert.equal(collected, true, 'membership metadata must keep only a weak registry identity')
  assert.equal(rows.length, 1)
  assert.equal(api.matchesImmutableSourceMembershipSnapshot(undefined, rows), false)
})
