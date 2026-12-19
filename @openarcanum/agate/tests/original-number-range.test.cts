// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Api = typeof import('../../original-formats/src/mes/OriginalNumberRange.cjs')
let api: Api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    entryPoints: [path.join(root, '@openarcanum/original-formats/src/mes/OriginalNumberRange.cts')],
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
  api = compiled.exports
})
const pair = (text: string) => {
  const value = api.parseOriginalNumberRange(text)
  return [value.minimum, value.maximum]
}

test('literal20 retains equal endpoints without a sampling API or hidden RNG call', () => {
  assert.deepEqual(api.parseOriginalNumberRange('20'), { minimum: 20, maximum: 20, cursor: null })
  assert.deepEqual(pair('20-20'), [20, 20])
  assert.deepEqual(pair('20-5'), [20, 5])
  assert.equal(Object.isFrozen(api.parseOriginalNumberRange('20')), true)
})
test('the native first-hyphen split treats a leading negative as an empty first endpoint', () => {
  assert.deepEqual(pair('-5'), [0, 5])
  assert.deepEqual(pair('-5--2'), [0, 5])
  assert.deepEqual(pair('--2'), [0, -2])
  assert.deepEqual(pair('5--2'), [5, -2])
  assert.deepEqual(pair('+-2'), [0, 2])
  assert.deepEqual(pair('5-+2'), [5, 2])
})
test('ASCII whitespace is skipped before delimiter discovery and before either decimal prefix', () => {
  assert.deepEqual(pair(' \t\r\n\v\f5- \t+9 '), [5, 9])
  assert.deepEqual(api.parseOriginalNumberRange(' ,7'), { minimum: 0, maximum: 0, cursor: 2 })
  assert.deepEqual(api.parseOriginalNumberRange(' 5 9', 0, ' '), { minimum: 5, maximum: 5, cursor: 3 })
})
test('decimal prefixes preserve trailing ASCII text and no-digit atoi results without hexadecimal coercion', () => {
  for (const [source, expected] of [
    ['5suffix', [5, 5]],
    ['1.9-2.8', [1, 2]],
    ['0x20', [0, 0]],
    ['x-2', [0, 2]],
    ['5-', [5, 0]],
    ['', [0, 0]],
    ['+', [0, 0]],
  ] as const) {
    assert.deepEqual(pair(source), expected)
  }
})
test('first delimiter bounds the range before a later hyphen and advances the exact cursor', () => {
  const source = ' 5, -9,20-30',
    first = api.parseOriginalNumberRange(source)
  assert.deepEqual(first, { minimum: 5, maximum: 5, cursor: 3 })
  const second = api.parseOriginalNumberRange(source, first.cursor!)
  assert.deepEqual(second, { minimum: 0, maximum: 9, cursor: 7 })
  assert.deepEqual(api.parseOriginalNumberRange(source, second.cursor!), { minimum: 20, maximum: 30, cursor: null })
  assert.equal(source, ' 5, -9,20-30')
})
test('explicit cursor and delimiter have no shared global state and preserve empty tokens', () => {
  const source = 'Dmg:20;30-40;'
  assert.deepEqual(api.parseOriginalNumberRange(source, 4, ';'), { minimum: 20, maximum: 20, cursor: 7 })
  assert.deepEqual(api.parseOriginalNumberRange(source, 7, ';'), { minimum: 30, maximum: 40, cursor: 13 })
  assert.deepEqual(api.parseOriginalNumberRange(source, 13, ';'), { minimum: 0, maximum: 0, cursor: null })
  assert.deepEqual(api.parseOriginalNumberRange('5-9', 0, '-'), { minimum: 5, maximum: 5, cursor: 2 })
  assert.deepEqual(api.parseOriginalNumberRange('7,8'), { minimum: 7, maximum: 7, cursor: 2 })
})
test('signed32 bounds apply to parsed prefixes and do not normalize reversed endpoints', () => {
  assert.deepEqual(pair('2147483647--2147483648'), [2147483647, -2147483648])
  assert.deepEqual(pair('00000000000000000020--0'), [20, 0])
  for (const source of ['2147483648', '-2147483648', '5--2147483649', '9999999999999999999999']) {
    assert.throws(() => api.parseOriginalNumberRange(source), { code: 'UNSUPPORTED_ORIGINAL_NUMBER_RANGE' })
  }
})
test('modern admission rejects nonASCII, unsafe controls and overlong sources without locale guesses', () => {
  for (const source of ['20\0', '20é', '20\u00a0', '20\u0085', '20\x7f', '20\x01', '2'.repeat(2000)]) {
    assert.throws(() => api.parseOriginalNumberRange(source), { code: 'UNSUPPORTED_ORIGINAL_NUMBER_RANGE' })
  }
  assert.deepEqual(pair('0'.repeat(1999)), [0, 0])
  for (const source of [null, undefined, {}, 20])
    assert.throws(() => api.parseOriginalNumberRange(source as string), { code: 'UNSUPPORTED_ORIGINAL_NUMBER_RANGE' })
})
test('invalid cursor or delimiter rejects instead of wrapping into another token', () => {
  for (const cursor of [-1, 3, 0.5, NaN, Infinity, '0', null]) {
    assert.throws(() => api.parseOriginalNumberRange('20', cursor as number), {
      code: 'UNSUPPORTED_ORIGINAL_NUMBER_RANGE',
    })
  }
  for (const delimiter of ['', ',;', '\0', 'é', '\x7f', 1, null]) {
    assert.throws(() => api.parseOriginalNumberRange('20', 0, delimiter as string), {
      code: 'UNSUPPORTED_ORIGINAL_NUMBER_RANGE',
    })
  }
})
module.exports = {}
