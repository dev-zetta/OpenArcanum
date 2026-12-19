// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: {
  originalEncumbranceLevel: (weight: number, capacity: number) => number
  calculateEncumbrance: (weight: number, capacity: number) => string
  ENCUMBRANCE_LEVELS: readonly string[]
}
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents:
        "export * from './shared/character/OriginalEncumbrance'; export * from './shared/character/CarryWeight'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-encumbrance-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

test('native seven bands use strict thresholds and equality advances to the next band', () => {
  const rows = [
    [0, 0],
    [599, 0],
    [600, 1],
    [1199, 1],
    [1200, 2],
    [1799, 2],
    [1800, 3],
    [2399, 3],
    [2400, 4],
    [2999, 4],
    [3000, 5],
    [3599, 5],
    [3600, 6],
    [3999, 6],
    [4000, 6],
    [0x7fffffff, 6],
  ] as const
  for (const [weight, expected] of rows)
    assert.equal(api.originalEncumbranceLevel(weight, 4000), expected, `weight${weight}`)
  assert.equal(api.ENCUMBRANCE_LEVELS[4], 'significant')
  assert.equal(api.originalEncumbranceLevel(2399, 4000) < 4, true)
  assert.equal(api.originalEncumbranceLevel(2400, 4000) < 4, false, 'Run gate excludes exact60percent boundary')
})
test('native percentage division truncates signed fractions toward zero without inventing positive capacity', () => {
  assert.equal(api.originalEncumbranceLevel(14, 101), 0)
  assert.equal(api.originalEncumbranceLevel(15, 101), 1)
  assert.equal(api.originalEncumbranceLevel(-16, -101), 0, '-1515/100 truncates to-15, not-16')
  assert.equal(api.originalEncumbranceLevel(-15, -101), 6)
  assert.equal(api.originalEncumbranceLevel(0, 0), 6)
  assert.equal(api.originalEncumbranceLevel(-1, 0), 0)
  assert.equal(api.originalEncumbranceLevel(0, 1), 6)
  assert.equal(api.originalEncumbranceLevel(-0, 4000), 0)
})
test('native low signed32 IMUL precedes division and differs from broad safe-integer carrying arithmetic', () => {
  // 200000000*15 wraps to-1294967296; *30 wraps to1705032704.
  assert.equal(api.originalEncumbranceLevel(0, 200000000), 1)
  assert.equal(api.calculateEncumbrance(0, 200000000), 'none')
  // *75 wraps to2115098112, the first threshold above20000000.
  assert.equal(api.originalEncumbranceLevel(20000000, 200000000), 4)
  assert.equal(api.calculateEncumbrance(20000000, 200000000), 'none')
  assert.equal(api.originalEncumbranceLevel(0, -0x80000000), 6)
  assert.equal(api.originalEncumbranceLevel(-1, -0x80000000), 1)
  assert.equal(api.originalEncumbranceLevel(-0x80000000, 0x7fffffff), 0)
})
test('reviewed ordinary capacities agree with the unchanged carrying helper without granting source ownership', () => {
  for (const capacity of [500, 1000, 4000, 10000])
    for (const weight of [0, 74, 75, 299, 300, 599, 600, 1199, 1200, 2399, 2400, 3999, 4000, 10000, 0x7fffffff]) {
      assert.equal(
        api.ENCUMBRANCE_LEVELS[api.originalEncumbranceLevel(weight, capacity)],
        api.calculateEncumbrance(weight, capacity),
      )
    }
})
test('native arithmetic refuses missing nonnumeric fractional and out-of-signed32 inputs', () => {
  for (const value of [
    undefined,
    null,
    '0',
    true,
    NaN,
    Infinity,
    -Infinity,
    0.5,
    -0.5,
    0x80000000,
    -0x80000001,
    Number.MAX_SAFE_INTEGER,
    {},
  ]) {
    for (const [weight, capacity] of [
      [value, 4000],
      [0, value],
    ]) {
      assert.throws(() => api.originalEncumbranceLevel(weight as number, capacity as number), {
        code: 'UNSUPPORTED_ORIGINAL_ENCUMBRANCE',
        message: 'Original encumbrance: signed32 carrying inputs required',
      })
    }
  }
})
export type {}
