// SPDX-License-Identifier: GPL-3.0-or-later
// Pure supplied4B7C30 arithmetic. No Source actor or action permission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let cost: typeof import('../src/server/combat/OriginalAttackCost').originalAttackCostFromWeaponSpeed
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export * from './server/combat/OriginalAttackCost'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'original-attack-cost-test.ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  cost = compiled.exports.originalAttackCostFromWeaponSpeed
})
test('original attack action cost retains signed truncation threshold branches and native unarmed speed10', () => {
  for (const [speed, expected] of [
    [-0x80000000, 715827890],
    [-20, 14],
    [-3, 9],
    [-1, 8],
    [0, 8],
    [8, 6],
    [9, 5],
    [10, 5],
    [12, 4],
    [18, 2],
    [20, 2],
    [21, 2],
    [24, 2],
    [25, 1],
    [0x7fffffff, 1],
  ])
    assert.equal(cost(speed!), expected, 'weapon speed ' + speed)
})
test('original attack action cost rejects values outside the native signed32 domain', () => {
  for (const speed of [NaN, Infinity, -Infinity, 1.5, -0x80000001, 0x80000000, '10', null])
    assert.throws(() => cost(speed as number), /signed32/)
})
export type {}
