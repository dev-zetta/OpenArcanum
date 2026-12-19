// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let random: (seed: number, first: number, last: number) => Readonly<{ seed: number; value: number }>
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export * from './shared/scripting/OriginalRandom';",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-original-random.ts',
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
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  random = compiled.exports.originalRandomBetween
})
test('native LCG accepts seed zero, wraps uint32 and extracts only bits8..22', () => {
  let seed = 0
  for (let index = 0; index < 1000; index++) {
    const next = Number((BigInt(seed) * 1664525n + 1013904223n) & 0xffffffffn),
      result = random(seed, 0, 0x7ffffffe)
    assert.deepEqual(result, { seed: next, value: (next >>> 8) & 0x7fff })
    assert.equal(Object.isFrozen(result), true)
    seed = next
  }
  assert.equal(random(0xffffffff, 0, 32767).seed, 1012239698)
})
test('equal signed bounds return without drawing and reversed bounds use the same modulus', () => {
  for (const value of [-0x80000000, -1, 0, 7, 0x7fffffff]) assert.deepEqual(random(0, value, value), { seed: 0, value })
  assert.deepEqual(random(123, -70, 99), random(123, 99, -70))
  const next = random(123, -70, 99)
  assert.equal(next.value, -70 + (((next.seed >>> 8) & 0x7fff) % 170))
})
test('requested stock12–24hour bounds retain the native15-bit reachable interval', () => {
  // Seeds invert the uint32 LCG for next state0 and0x007fff00 respectively.
  for (const [seed, expected] of [
    [634785765, 43200000],
    [2818394853, 43232767],
  ] as const)
    assert.equal(random(seed, 43200000, 86400000).value, expected)
})
test('invalid seeds/bounds and overflowing signed intervals fail before returning a result', () => {
  for (const args of [
    [-1, 0, 1],
    [0x100000000, 0, 1],
    [NaN, 0, 1],
    [1, 0.5, 2],
    [1, -0x80000001, 0],
    [1, 0, 0x80000000],
    [1, -0x80000000, 0],
    [1, 0x7fffffff, -1],
  ]) {
    assert.throws(
      () => random(args[0]!, args[1]!, args[2]!),
      (error: any) => error.code === 'UNSUPPORTED_ORIGINAL_RANDOM',
    )
  }
})
