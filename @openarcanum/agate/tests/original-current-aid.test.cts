// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: typeof import('../src/shared/entity/OriginalCurrentAid')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: "export * from './shared/entity/OriginalCurrentAid'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-current-aid-tests.ts',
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
  ;(compiled as any)._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

test('native5040D0 weapon selector remains independent of animation bits for every ART family', () => {
  for (let family = 0; family < 16; family++)
    for (let weapon = 0; weapon < 16; weapon++) {
      const aid = ((family << 28) | (20 << 6) | (3 << 11) | (7 << 14) | weapon) >>> 0
      assert.equal(api.originalCurrentAidWeapon(aid), [2, 12, 13].includes(family) ? weapon : 0)
      assert.equal(api.originalCurrentAidAnimation(aid), [2, 12, 13].includes(family) ? 20 : 0)
    }
  assert.equal(api.originalCurrentAidWeapon(705699112), 8)
  assert.equal(api.originalCurrentAidAnimation(705699112), 20)
  for (const bad of [-1, NaN, 0x100000000]) assert.throws(() => api.originalCurrentAidWeapon(bad), RangeError)
})

test('all sixteen native ART families preserve the complete animation-selector branch', () => {
  for (let family = 0; family < 16; family++)
    for (let animation = 0; animation < 32; animation++) {
      const aid = ((family << 28) | (animation << 6)) >>> 0
      assert.equal(api.originalCurrentAidAnimation(aid), [2, 12, 13].includes(family) ? animation : 0)
    }
})

test('source PC current word and prone selector samples ignore every unrelated AID side bit', () => {
  assert.equal(api.originalCurrentAidAnimation(0x28002000), 0, 'actual PC16086 source AID is selector0')
  for (const family of [2, 12, 13])
    for (const sideBits of [0, 1, 0x3f, 0x800, 0x4000, 0x08000000, 0x0ffff83f]) {
      const aid = ((family << 28) | (7 << 6) | sideBits) >>> 0
      assert.equal(api.originalCurrentAidAnimation(aid), 7)
      assert.equal(
        api.originalIsProne(0, 15, () => aid),
        true,
      )
      assert.equal(
        api.originalIsProne(0, 16, () => aid),
        true,
      )
    }
  assert.equal(
    api.originalIsProne(0x4030, 15, () => 0x28002000),
    false,
    'no render-name or Standing fallback',
  )
  assert.equal(
    api.originalIsProne(0, 15, () => 0x500001c0),
    false,
    'unsupported ART family returns selector0',
  )
})

test('Off/Destroyed and non-critter gates do not reach the throwing current-AID provider', () => {
  let calls = 0
  const unread = () => {
    calls++
    throw new Error('unreached AID read')
  }
  for (const flags of [1, 2, 3, 0xffffffff]) assert.equal(api.originalIsProne(flags, 15, unread), false)
  for (const type of [0, 1, 2, 14, 17, 18, 0xffffffff]) assert.equal(api.originalIsProne(0, type, unread), false)
  assert.equal(api.originalIsProne(1, NaN, unread), false, 'type is not read after Off')
  assert.equal(calls, 0)
})

test('a reached provider is called once, its current word controls the answer, and its exact error propagates', () => {
  let calls = 0
  assert.equal(
    api.originalIsProne(0, 15, () => {
      calls++
      return 0x280021c0
    }),
    true,
  )
  assert.equal(
    api.originalIsProne(0, 16, () => {
      calls++
      return 0xd0302000
    }),
    false,
  )
  assert.equal(calls, 2)
  const fault = new Error('actual AID provider fault')
  assert.throws(
    () =>
      api.originalIsProne(0, 16, () => {
        throw fault
      }),
    error => error === fault,
  )
})

test('native words are validated without coercion only after their source read is reached', () => {
  const invalid = [-1, 0x100000000, 1.5, NaN, Infinity, '671096832', null, undefined]
  for (const value of invalid) {
    assert.throws(() => api.originalCurrentAidAnimation(value as unknown as number), /native unsigned32 word/)
    assert.throws(() => api.originalIsProne(0, 15, () => value as unknown as number), /native unsigned32 word/)
    assert.equal(
      api.originalIsProne(2, 15, () => value as unknown as number),
      false,
    )
    assert.equal(
      api.originalIsProne(0, 3, () => value as unknown as number),
      false,
    )
  }
  assert.throws(() => api.originalIsProne(NaN, 15, () => 0), /native unsigned32 word/)
  assert.throws(() => api.originalIsProne(0, NaN, () => 0), /native unsigned32 word/)
})

test('original size follows actual art_get_num zero for every Critter body rather than the unused body table', () => {
  for (let body = 0; body < 8; body++)
    for (const bits of [0, 0x08000000, 0x00ffffff])
      assert.equal(api.originalCurrentAidSize((0x20000000 | (body << 24) | bits) >>> 0), 1)
  for (let family = 0; family < 16; family++)
    if (family !== 12) assert.equal(api.originalCurrentAidSize(((family << 28) | 0x0fffffff) >>> 0), 1)
})
test('Monster size reaches all32 original species entries independently of armor palette rotation and frame', () => {
  const expected = [0, 0, 1, 2, 1, 1, 1, 1, 2, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 1, 1, 0, 2, 2, 2, 1, 1, 1]
  for (let species = 0; species < 32; species++)
    for (const side of [0, 0x007fffff])
      assert.equal(api.originalCurrentAidSize((0xc0000000 | (species << 23) | side) >>> 0), expected[species])
})
test('animation composition preserves every unrelated bit for each supported family and every valid selector', () => {
  for (const family of [2, 12, 13])
    for (let animation = 0; animation <= 25; animation++) {
      const before = ((family << 28) | 0x0fffffff) >>> 0,
        result = api.originalCurrentAidAnimationChange(before, animation)
      assert.equal((result.aid >>> 6) & 31, animation)
      assert.equal((result.aid & 0xfffff83f) >>> 0, (before & 0xfffff83f) >>> 0)
      assert.equal(result.rangeExceeded, false)
      assert.equal(Object.isFrozen(result), true)
    }
  assert.equal(api.originalCurrentAidAnimationChange(705697832, 20).aid, 705699112)
})
test('animation range results preserve native signed negative shifts reached diagnostics and unsupported-family short circuit', () => {
  assert.deepEqual(api.originalCurrentAidAnimationChange(0x2800003f, 26), { aid: 0x2800003f, rangeExceeded: true })
  assert.deepEqual(api.originalCurrentAidAnimationChange(0x2800003f, -1), { aid: 0xffffffff, rangeExceeded: false })
  for (const family of [0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 14, 15])
    assert.deepEqual(api.originalCurrentAidAnimationChange(((family << 28) | 0x12345) >>> 0, NaN), {
      aid: ((family << 28) | 0x12345) >>> 0,
      rangeExceeded: false,
    })
  for (const value of [NaN, Infinity, 1.5, 0x80000000, -0x80000001])
    assert.throws(() => api.originalCurrentAidAnimationChange(0x28000000, value), /native signed animation/)
  for (const value of [NaN, -1, 0x100000000, 1.5])
    assert.throws(() => api.originalCurrentAidSize(value), /native unsigned32/)
})
