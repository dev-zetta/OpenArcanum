// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
let api: typeof import('../../original-formats/src/mes/OriginalAnimEyeCandy.cjs')
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      entryPoints: [path.resolve(__dirname, '../../original-formats/src/mes/OriginalAnimEyeCandy.cts')],
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports as typeof api
})
const parse = (s: string) => api.parseOriginalAnimEyeCandy(Buffer.from(s))
test('AnimEyeCandy count is the native contiguous prefix and initial11 never invents missing rows or truncates extras', () => {
  assert.deepEqual(api.ORIGINAL_ANIM_EYE_CANDY_LAYOUT, {
    start: 0,
    fields: 1,
    step: 1,
    initialCapacity: 11,
    maximumEntries: 256,
  })
  const empty = parse('{1}{later}')
  assert.equal(empty.loadedEntries, 0)
  assert.deepEqual(empty.unaddressedRows, [{ row: 1, text: 'later' }])
  const gap = parse('{0}{}{1}{one}{3}{late}')
  assert.equal(gap.loadedEntries, 2)
  assert.equal(gap.stoppedAtRow, 2)
  assert.equal(gap.entries[0].text, '')
  assert.deepEqual(gap.unaddressedRows, [{ row: 3, text: 'late' }])
  const more = parse(Array.from({ length: 12 }, (_, i) => `{${i}}{}`).join(''))
  assert.equal(more.entries.length, 12)
  assert.equal(more.stoppedAtRow, 12)
  assert.throws(() => parse(Array.from({ length: 257 }, (_, i) => `{${i}}{}`).join('')), /exceeds256/)
})
test('native normal and additive blood records retain separate flags palettes and electrical sound selection', () => {
  const index = parse(
    '{0}{Art: 1, Palette: 1, Scale: 100%, Blend: None, Flags: overlay_f | animates}{1}{Art: 358, Palette: 1, Scale: 100%, Blend: Add, Sound: 24105, Flags: overlay_f | animates}',
  )
  assert.deepEqual(index.entries.map(api.originalDamageEyeCandyVisual), [
    { id: 0, number: 1, palette: 1, scale: 100, blend: 'normal', soundId: -1, nativeFlags: 0xa1 },
    { id: 1, number: 358, palette: 1, scale: 100, blend: 'add', soundId: 24105, nativeFlags: 0xa9 },
  ])
  assert.equal(api.originalDamageEyeCandyVisual({ id: 0, row: 0, text: '' }), null)
  for (const text of [
    'Art: 1, Palette: 2, Scale: 100%, Blend: None, Flags: overlay_f | animates',
    'Art: 1, Palette: 1, Scale: 50%, Blend: None, Flags: overlay_f | animates',
    'Art: 1, Palette: 1, Scale: 100%, Blend: None, Flags: overlay_fb | animates',
    'Proj Speed: 100',
  ])
    assert.throws(() => api.originalDamageEyeCandyVisual({ id: 0, row: 0, text }), /unsupported/)
})
test('AnimEyeCandy whole-byte identity is detached and shadowed byte-array accessors cannot replace the source', () => {
  const bytes = Buffer.from('{0}{owned}{2}{later}'),
    hash = createHash('sha256').update(bytes).digest('hex')
  let calls = 0
  Object.defineProperty(bytes, 'byteLength', {
    get() {
      calls++
      throw Error('shadow')
    },
  })
  Object.defineProperty(bytes, Symbol.iterator, {
    value() {
      calls++
      throw Error('iterator')
    },
  })
  const parsed = api.parseOriginalAnimEyeCandy(bytes)
  bytes.fill(0)
  assert.equal(parsed.sha256, hash)
  assert.equal(parsed.entries[0].text, 'owned')
  assert.equal(calls, 0)
  assert.equal(Object.isFrozen(parsed.entries[0]), true)
  assert.throws(() => api.parseOriginalAnimEyeCandy(new Proxy(Buffer.from('{0}{}'), {}) as any), /byte source/)
})
