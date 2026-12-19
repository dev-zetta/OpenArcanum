// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test, before } = require('node:test') as typeof import('node:test')
let rotate: (word: number, direction: number) => number
before(async () => {
  const path = require('node:path'),
    { build } = await import('esbuild'),
    b = await build({
      stdin: {
        contents: "export {originalNpcScriptRotation} from './server/authority/OriginalNpcScriptRotation'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    }),
    m = { exports: {} as any }
  new Function('require', 'module', 'exports', b.outputFiles[0]!.text)(require, m, m.exports)
  rotate = m.exports.originalNpcScriptRotation
})
test('SCR133 changes only the actual NPC rotation bits across all eight directions', () => {
  for (const word of [0x2b15c845, 0xc03fc840, 0xd0b30800])
    for (let direction = 0; direction < 8; direction++) {
      const result = rotate(word, direction)
      assert.equal((result >>> 11) & 7, direction)
      assert.equal((result & ~0x3800) >>> 0, (word & ~0x3800) >>> 0)
    }
})
test('502930 clamps negative directions to seven and values at least eight to zero', () => {
  for (const direction of [-0x80000000, -1]) assert.equal(rotate(0xd0b30800, direction), 0xd0b33800)
  for (const direction of [8, 9, 0x7fffffff]) assert.equal(rotate(0xd0b33800, direction), 0xd0b30000)
})
test('unadmitted ART families and values cannot silently acquire NPC word semantics', () => {
  for (const word of [-1, 0x100000000, NaN, 0, 0x10000000, 0x30000000, 0xe0000000]) assert.throws(() => rotate(word, 0))
  for (const value of [-0x80000001, 0x80000000, NaN, 1.5]) assert.throws(() => rotate(0x2b100800, value))
})
