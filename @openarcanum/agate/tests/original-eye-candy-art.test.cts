// SPDX-License-Identifier: GPL-3.0-or-later
// Pure DWORD samples from the supplied EXE; no ART/filesystem/world authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: typeof import('../../original-formats/src/art/OriginalEyeCandyArt.cjs')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: "export * from './OriginalEyeCandyArt.cts'",
      resolveDir: path.join(root, '@openarcanum/original-formats/src/art'),
      sourcefile: 'eye-candy-art-test.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = (Module as any)._nodeModulePaths(root)
  ;(compiled as any)._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const source = { number: 373, frame: 0, rotation: 4, translucent: 1, layer: 0, palette: 1, scale: 4 }
test('native373 source-target rotation4 gives exact fore back and underlay DWORDs rather than runtime902', () => {
  assert.equal(api.createOriginalEyeCandyArtId(source), 0xeba80918)
  assert.equal(api.createOriginalEyeCandyArtId({ ...source, layer: 1 }), 0xeba80958)
  assert.equal(api.createOriginalEyeCandyArtId({ ...source, layer: 2 }), 0xeba80998)
  assert.deepEqual(api.decodeOriginalEyeCandyArtId(0xeba80918), { type: 14, ...source })
  assert.equal(
    api.createOriginalEyeCandyArtId({ ...source, rotation: 0 }),
    0xeba80118,
    'stored physical rotation0 does not erase requested4',
  )
  assert.equal(api.decodeOriginalEyeCandyArtId(0xeba80918).number, 373)
})
test('constructor admits literal zero selectors and the native reserved layer3 without losing the unsigned family', () => {
  const zero = { number: 0, frame: 0, rotation: 0, translucent: 0, layer: 0, palette: 0, scale: 0 }
  assert.equal(api.createOriginalEyeCandyArtId(zero), 0xe0000000)
  const maximum = { number: 511, frame: 127, rotation: 7, translucent: 1, layer: 3, palette: 3, scale: 7 }
  assert.equal(api.createOriginalEyeCandyArtId(maximum), 0xeffffffe)
  assert.deepEqual(api.decodeOriginalEyeCandyArtId(0xeffffffe), { type: 14, ...maximum })
  assert.equal(Object.isFrozen(api.decodeOriginalEyeCandyArtId(0xe0000000)), true)
})
test('constructor positive bounds and selected negative contract reject without numeric coercion', () => {
  let calls = 0
  const coercing = {
    valueOf() {
      calls++
      return 1
    },
  }
  for (const [key, maximum] of Object.entries({
    number: 511,
    frame: 127,
    rotation: 7,
    translucent: 1,
    layer: 3,
    palette: 3,
    scale: 7,
  })) {
    for (const invalid of [-1, maximum + 1, 0.5, NaN, Infinity, '0', null, coercing])
      assert.throws(() => api.createOriginalEyeCandyArtId({ ...source, [key]: invalid } as any), /bounded/)
  }
  assert.equal(calls, 0)
})
test('layer normalization and scale rotation writes preserve every unrelated bit including reserved bit0', () => {
  const before = 0xefffffff
  assert.equal(api.setOriginalEyeCandyArtLayer(before, 0), 0xefffff3f)
  assert.equal(api.setOriginalEyeCandyArtLayer(before, 1), 0xefffff7f)
  assert.equal(api.setOriginalEyeCandyArtLayer(before, 2), 0xefffffbf)
  assert.equal(api.setOriginalEyeCandyArtLayer(before, 3), 0xefffff3f, 'native nonnegative invalid layer normalizes0')
  assert.equal(api.setOriginalEyeCandyArtLayer(before, 0x7fffffff), 0xefffff3f)
  assert.equal(api.setOriginalEyeCandyArtScale(before, 0), 0xeffffff1)
  assert.equal(api.setOriginalEyeCandyArtScale(before, 4), 0xeffffff9)
  assert.equal(api.setOriginalEyeCandyArtRotation(before, 0), 0xeffff1ff)
  assert.equal(api.setOriginalEyeCandyArtRotation(0xeba80118, 4), 0xeba80918)
  for (const invalid of [-1, 1.5, NaN, '1'])
    assert.throws(() => api.setOriginalEyeCandyArtLayer(before, invalid as any), /bounded/)
  for (const invalid of [-1, 8, NaN, '1']) {
    assert.throws(() => api.setOriginalEyeCandyArtScale(before, invalid as any), /bounded/)
    assert.throws(() => api.setOriginalEyeCandyArtRotation(before, invalid as any), /bounded/)
  }
})
test('verified thirteen-frame metadata selects exact frame12 then wraps while retaining native word side bits', () => {
  const initial = 0xeba80919
  assert.equal(api.setOriginalEyeCandyArtFrame(initial, 12, 13), 0xeba8c919)
  assert.equal(api.originalEyeCandyArtFrame(0xeba8c919), 12)
  assert.equal(api.advanceOriginalEyeCandyArtFrame(0xeba8b919, 13), 0xeba8c919)
  assert.equal(api.advanceOriginalEyeCandyArtFrame(0xeba8c919, 13), initial)
  assert.equal(api.setOriginalEyeCandyArtFrame(initial, -1, 13), 0xeba8c919)
  assert.equal(api.setOriginalEyeCandyArtFrame(initial, 13, 13), initial)
  assert.equal(api.setOriginalEyeCandyArtFrame(initial, 0x7fffffff, 13), initial)
  assert.equal(api.setOriginalEyeCandyArtFrame(initial, -1, 128), 0xebaff919)
  assert.equal(api.advanceOriginalEyeCandyArtFrame(0xebaff919, 128), initial)
  assert.equal(api.advanceOriginalEyeCandyArtFrame(initial, 1), initial)
})
test('frame metadata is required and only the explicit minus-one negative request is supported', () => {
  for (const count of [0, 129, -1, NaN, '13', null])
    assert.throws(() => api.setOriginalEyeCandyArtFrame(0xeba80918, 0, count as any), /verified frame count/)
  for (const frame of [-2, -2147483648, 0x80000000, NaN, '0'])
    assert.throws(() => api.setOriginalEyeCandyArtFrame(0xeba80918, frame as any, 13), /frame request/)
})
test('empty sentinel foreign families and nonwords never become an EyeCandy value or storage permission', () => {
  for (const value of [0, 0x28002000, 0xd0302000, 0xffffffff, -1, 0x100000000, NaN, '0xe0000000', null]) {
    assert.throws(() => api.decodeOriginalEyeCandyArtId(value as any), /word/)
    assert.throws(() => api.setOriginalEyeCandyArtFrame(value as any, 0, 13), /word/)
  }
})
export type {}
