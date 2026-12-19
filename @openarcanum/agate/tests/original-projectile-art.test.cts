// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { values } =
  require('./fixtures/original-projectile-art.cts') as import('./fixtures/original-projectile-art.cts').OwnedProjectileArtValues
let orient: typeof import('../src/server/combat/OriginalProjectileArt').orientOriginalProjectileArt
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './server/combat/OriginalProjectileArt'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-projectile-art.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(s: string, f: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(r.outputFiles[0]!.text, m.filename)
  orient = m.exports.orientOriginalProjectileArt
})
test('missile ART matches independently witnessed original results across every family and signed directions', () => {
  for (const v of values)
    assert.deepEqual(orient(v.aid, v.direction), v.expected, JSON.stringify({ aid: v.aid, direction: v.direction }))
})
test('the Source missile selects the directional ART number and rotation without changing its animation frame', () => {
  assert.deepEqual(orient(0x40000000, 10), { aid: 0x40081000, numberRangeExceeded: false })
  assert.deepEqual(orient(0x40004000, 10), { aid: 0x40085000, numberRangeExceeded: false })
})
test('out of range missile numbers retain their old number while rotation still executes', () => {
  assert.deepEqual(orient(0x4ff80000, 9), { aid: 0x4ff80800, numberRangeExceeded: true })
  assert.deepEqual(orient(0x40000000, -9), { aid: 0x40003800, numberRangeExceeded: true })
})
test('family6 orientation is unchanged even for extreme native directions', () => {
  for (const d of [-2147483648, -65, -1, 0, 31, 65, 2147483647])
    assert.deepEqual(orient(0x6fffffff, d), { aid: 0x6fffffff, numberRangeExceeded: false })
})
test('nonnumbered missile families become zero through the original number setter', () => {
  for (const family of [0, 1, 2, 12])
    for (const d of [-2147483648, -1, 0, 10, 2147483647])
      assert.deepEqual(orient(((family << 28) | 0x0fffffff) >>> 0, d), { aid: 0, numberRangeExceeded: false })
})
test('family9 bit zero suppresses rotation after the number write and family14 uses its distinct rotation field', () => {
  assert.deepEqual(orient(0x90000e01, 10), { aid: 0x90080e01, numberRangeExceeded: false })
  assert.deepEqual(orient(0x90000000, 10), { aid: 0x90080400, numberRangeExceeded: false })
  assert.deepEqual(orient(0xe0000000, 10), { aid: 0xe0080400, numberRangeExceeded: false })
})
test('family3 direction updates both original low reflection fields and signed negative remainders clamp to seven', () => {
  for (const [d, aid] of [
    [2, 0x30001011],
    [4, 0x30002000],
    [6, 0x30003011],
    [-1, 0x30003811],
  ] as const)
    assert.deepEqual(orient(0x30000000, d), { aid, numberRangeExceeded: false })
})
test('missile ART accepts native signed word representations and refuses nonnumeric input without Proxy dispatch', () => {
  assert.deepEqual(orient(0x90000001 | 0, 10), orient(0x90000001, 10))
  assert.equal(Object.isFrozen(orient(0x40000000, 10)), true)
  let calls = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('Proxy dispatched')
      },
    },
  )
  for (const bad of [proxy, NaN, Infinity, 1.5, -2147483649, 0x100000000]) assert.throws(() => orient(bad as any, 10))
  for (const bad of [proxy, NaN, Infinity, 1.5, -2147483649, 0x80000000])
    assert.throws(() => orient(0x40000000, bad as any))
  assert.equal(calls, 0)
})
