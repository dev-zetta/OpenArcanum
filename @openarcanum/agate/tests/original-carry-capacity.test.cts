// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
type Effect = import('../src/shared/character/OriginalCritterResources').OriginalResourceEffect
let carry: typeof import('../src/shared/character/OriginalCritterResources').originalCarryCapacity
before(async () => {
  const { build } = await import('esbuild'),
    bundle = await build({
      stdin: {
        contents: "export {originalCarryCapacity} from './shared/character/OriginalCritterResources'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const module = { exports: {} as { originalCarryCapacity: typeof carry } }
  new Function('require', 'module', 'exports', bundle.outputFiles[0]!.text)(require, module, module.exports)
  carry = module.exports.originalCarryCapacity
})
const effect = (changes: Effect['changes'], cause = 0): Effect => ({ cause, changes })
test('native carrying derives500 times effective Strength before the original300..10000 bounds', () => {
  assert.equal(carry(1, []), 500)
  assert.equal(carry(8, []), 4000)
  assert.equal(carry(20, []), 10000)
  assert.equal(carry(26, []), 10000)
})
test('stat8 effects fold separately from Strength effects and include innate causes', () => {
  assert.equal(
    carry(10, [
      effect([
        { id: 0, operator: 0, value: 99 },
        { id: 8, operator: 0, value: 300 },
      ]),
    ]),
    5300,
  )
  assert.equal(carry(10, [effect([{ id: 8, operator: 5, value: 25 }])]), 6250)
})
test('the effect fold groups operators before clamping and retains native signed multiplication', () => {
  assert.equal(
    carry(8, [
      effect([
        { id: 8, operator: 0, value: 1000 },
        { id: 8, operator: 1, value: 2 },
        { id: 8, operator: 2, value: 3 },
      ]),
    ]),
    3666,
  )
  assert.equal(carry(8, [effect([{ id: 8, operator: 1, value: 0x40000000 }])]), 300)
})
test('carry modifiers can reach either table limit', () => {
  assert.equal(carry(8, [effect([{ id: 8, operator: 0, value: -100000 }])]), 300)
  assert.equal(carry(8, [effect([{ id: 8, operator: 0, value: 100000 }])]), 10000)
})
test('invalid Strength and malformed effect DATA refuse without invoking accessors', () => {
  for (const value of [0, 27, 1.5, NaN, Infinity]) assert.throws(() => carry(value, []))
  let reads = 0
  const change = Object.defineProperty({ id: 8, operator: 0 }, 'value', {
    enumerable: true,
    get() {
      reads++
      return 1
    },
  })
  assert.throws(() => carry(8, [effect([change as unknown as Effect['changes'][number]])]))
  assert.equal(reads, 0)
})
export type {}
