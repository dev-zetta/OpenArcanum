// SPDX-License-Identifier: GPL-3.0-or-later
export type {}
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Ownership = typeof import('../dist-types/server/authority/InventoryOwnership')
let api: Pick<Ownership, 'prepareOwnWrites' | 'prepareExactWrites'>
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: "export {prepareOwnWrites,prepareExactWrites} from './server/authority/InventoryOwnership'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'ownership-writable-descriptors.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const descriptor = (object: object, key: PropertyKey) => Object.getOwnPropertyDescriptor(object, key)!
function lockedWritable(value: number): { value: number } {
  return Object.defineProperty({}, 'value', { value, writable: true, configurable: false, enumerable: false }) as {
    value: number
  }
}
for (const kind of ['own', 'exact'] as const)
  test(`${kind} writes preserve a writable nonconfigurable DATA descriptor through apply and rollback`, () => {
    const target = lockedWritable(3),
      other = { value: 5 },
      previous = descriptor(target, 'value')
    const values: Parameters<Ownership['prepareOwnWrites']>[0] = [
      [target, 'value', 7],
      [other, 'value', 11],
    ]
    const transaction =
      kind === 'own'
        ? api.prepareOwnWrites(values)
        : api.prepareExactWrites(
            values,
            () => {},
            () => {},
          )
    transaction.apply()
    assert.equal(target.value, 7)
    assert.equal(other.value, 11)
    assert.equal(descriptor(target, 'value').writable, true)
    assert.equal(descriptor(target, 'value').configurable, false)
    assert.equal(descriptor(target, 'value').enumerable, false)
    transaction.rollback()
    assert.equal(target.value, 3)
    assert.equal(other.value, 5)
    assert.deepEqual(descriptor(target, 'value'), previous)
  })

test('exact rollback checks every field before restoring an earlier writable nonconfigurable field', () => {
  const first = lockedWritable(1),
    later = lockedWritable(2)
  const transaction = api.prepareExactWrites(
    [
      [first, 'value', 10],
      [later, 'value', 20],
    ],
    () => {},
    () => {},
  )
  transaction.apply()
  Object.defineProperty(later, 'value', { value: 99 })
  assert.throws(() => transaction.rollback(), /transaction was superseded/)
  assert.equal(first.value, 10)
  assert.equal(later.value, 99)
  assert.equal(descriptor(first, 'value').configurable, false)
  Object.defineProperty(later, 'value', { value: 20 })
  transaction.rollback()
  assert.equal(first.value, 1)
  assert.equal(later.value, 2)
})

test('own writes undo a partial apply into writable nonconfigurable DATA without invoking proxy setters', () => {
  const first = lockedWritable(1),
    later = { value: 2 }
  let reject = true,
    sets = 0
  const proxy = new Proxy(later, {
    set() {
      sets++
      throw new Error('ordinary setter must not run')
    },
    defineProperty(target, key, value) {
      if (reject) throw new Error('late owned define refusal')
      return Reflect.defineProperty(target, key, value)
    },
  })
  const transaction = api.prepareOwnWrites([
    [first, 'value', 10],
    [proxy, 'value', 20],
  ])
  assert.throws(() => transaction.apply(), /late owned define refusal/)
  assert.equal(first.value, 1)
  assert.equal(later.value, 2)
  assert.equal(sets, 0)
  assert.equal(descriptor(first, 'value').configurable, false)
  reject = false
  transaction.apply()
  assert.equal(first.value, 10)
  assert.equal(later.value, 20)
  transaction.rollback()
  assert.equal(first.value, 1)
  assert.equal(later.value, 2)
})

test('both writers still refuse readonly DATA and accessors before any earlier requested write', () => {
  for (const kind of ['own', 'exact'] as const)
    for (const accessor of [false, true]) {
      const earlier = { value: 1 },
        unavailable = {}
      let sets = 0
      Object.defineProperty(
        unavailable,
        'value',
        accessor
          ? {
              get: () => 2,
              set: () => {
                sets++
              },
              configurable: false,
            }
          : { value: 2, writable: false, configurable: false },
      )
      const prepare = () =>
        kind === 'own'
          ? api.prepareOwnWrites([
              [earlier, 'value', 10],
              [unavailable, 'value', 20],
            ])
          : api.prepareExactWrites(
              [
                [earlier, 'value', 10],
                [unavailable, 'value', 20],
              ],
              () => {},
              () => {},
            )
      assert.throws(prepare, /state is not writable/)
      assert.equal(earlier.value, 1)
      assert.equal(sets, 0)
    }
})
