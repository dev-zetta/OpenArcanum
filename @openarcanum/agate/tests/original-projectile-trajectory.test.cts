// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { values } =
  require('./fixtures/original-projectile-trajectory.cts') as import('./fixtures/original-projectile-trajectory.cts').OwnedProjectileTrajectoryValues
let api: typeof import('../src/server/combat/OriginalProjectileTrajectory')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './server/combat/OriginalProjectileTrajectory'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-projectile-trajectory.ts',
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
  api = m.exports
})
const point = (low: number, high: number) => ({ low, high })
function evaluate(row: readonly number[], precision: 24 | 53 | 64) {
  return api.originalProjectileTrajectoryDirection(
    point(row[0], row[1]),
    point(row[2], row[3]),
    { mode: row[4], scale: row[5] | 0, originX: point(row[6], row[7]), originY: point(row[8], row[9]) },
    precision,
  )
}
test('projectile direction matches independently witnessed original results at all three x87 precisions', () => {
  for (const { row, expected } of values)
    for (const [index, p] of ([24, 53, 64] as const).entries())
      assert.equal(evaluate(row, p), expected[index], JSON.stringify({ row, precision: p }))
})
test('projectile direction preserves real rounding differences instead of delegating to host atan2', () => {
  const row = [4096, 4096, 3970, 4054, 0, 40, 0, 0, 0, 0]
  assert.equal(evaluate(row, 53), 4)
  assert.equal(evaluate(row, 64), 3)
  const boundary = [162515785, 0, 0, 377246621, 0, 40, 0, 0, 0, 0]
  assert.equal(evaluate(boundary, 53), 8)
})
test('identical projectile locations return zero without reading otherwise unused projection or precision', () => {
  let calls = 0
  const projection = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('unused projection dispatched')
      },
      ownKeys() {
        calls++
        throw Error('unused projection enumerated')
      },
    },
  )
  assert.equal(
    api.originalProjectileTrajectoryDirection(
      point(0xffffffff, 0x80000000),
      point(0xffffffff, 0x80000000),
      projection as any,
      99 as any,
    ),
    0,
  )
  assert.equal(calls, 0)
})
test('trajectory DATA rejects Proxy accessors nonfinite words and invalid profiles before getters execute', () => {
  let calls = 0
  const proxy = new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('Proxy dispatched')
        },
        ownKeys() {
          calls++
          throw Error('Proxy enumerated')
        },
      },
    ),
    accessor = {
      get low() {
        calls++
        throw Error('getter dispatched')
      },
      high: 0,
    }
  for (const bad of [proxy, accessor, { low: -1, high: 0 }, { low: NaN, high: 0 }, { low: 0, high: 0x100000000 }])
    assert.throws(() => api.originalProjectileTrajectoryDirection(bad as any, point(1, 1)))
  assert.throws(() => api.originalProjectileTrajectoryDirection(point(0, 0), point(1, 1), proxy as any))
  assert.throws(() => api.originalProjectileTrajectoryDirection(point(0, 0), point(1, 1), undefined, 99 as any))
  assert.equal(calls, 0)
})
test('signed64 origin wrap cancels only through native signed64 subtraction and nonzero modes stay equivalent', () => {
  const row = [0, 0xffffffff, 0xffffffff, 0, 1, 0x80000000, 0xffffffff, 0x7fffffff, 0, 0x80000000],
    plain = [...row]
  plain[6] = plain[7] = plain[8] = plain[9] = 0
  for (const p of [24, 53, 64] as const) {
    assert.equal(evaluate(row, p), evaluate(plain, p))
    const mode = [...row]
    mode[4] = 0xffffffff
    assert.equal(evaluate(mode, p), evaluate(row, p))
  }
})
test('a collapsed alternate projection differs from the original equal-location early return', () => {
  const projection = { mode: 1, scale: 0, originX: point(0, 0), originY: point(0, 0) }
  for (const p of [24, 53, 64] as const) {
    assert.equal(api.originalProjectileTrajectoryDirection(point(0, 0), point(1, 1), projection, p), 8)
    assert.equal(api.originalProjectileTrajectoryDirection(point(0, 0), point(0, 0), projection, p), 0)
  }
})
test('authoritative projectile numeric policy is explicit immutable isometric precision53 data', () => {
  const p = api.ORIGINAL_PROJECTILE_SERVER_NUMERICS
  assert.equal(p.precision, 53)
  assert.equal(p.projection.mode, 0)
  assert.equal(p.projection.scale, 40)
  assert.equal(
    Object.isFrozen(p) &&
      Object.isFrozen(p.projection) &&
      Object.isFrozen(p.projection.originX) &&
      Object.isFrozen(p.projection.originY),
    true,
  )
  assert.equal(
    api.originalProjectileTrajectoryDirection(point(90220, 84131), point(90220, 84132), p.projection, p.precision),
    10,
  )
})
