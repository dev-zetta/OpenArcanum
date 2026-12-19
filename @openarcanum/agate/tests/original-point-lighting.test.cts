// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/server/authority/OriginalPointLighting'",
        resolveDir: path.resolve(__dirname, '../../..'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    })
  const m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
const g = (x = 0n, y = 0n) => ({ mode: 'isometric', origin: { x, y }, limits: { x: 1000n, y: 1000n }, zoom: 0 })
test('point light query preserves native centers inverse shifts and clipped inclusive bounds', () => {
  assert.deepEqual(api.originalPointLightQuery({ low: 10, high: 20 }, [0, 0], g()), {
    x: 400,
    y: 620,
    firstX: 0,
    lastX: 32,
    firstY: 0,
    lastY: 42,
  })
  const moved = api.originalPointLightQuery({ low: 100, high: 120 }, [-7, 5], g())
  assert.deepEqual(moved, { x: 793, y: 4425, firstX: 78, lastX: 123, firstY: 98, lastY: 142 })
})
test('point light query rejects failed native projection and zero-area clipped queries without daylight defaults', () => {
  assert.equal(api.originalPointLightQuery({ low: 0, high: 0xffffffff }, [0, 0], g()), null)
  assert.equal(api.originalPointLightQuery({ low: 0, high: 0 }, [0, 0], { ...g(), limits: { x: 1n, y: 1n } }), null)
  assert.throws(() => api.originalPointLightQuery({ low: 1, high: 1 }, [0.5, 0], g()), /signed32/)
})
test('Portal point samples use requested ART orientation and native adjoining half-tiles', () => {
  const at = { low: 10, high: 20 },
    expected = [
      { at: { low: 10, high: 20 }, offset: [20, -10] },
      { at: { low: 10, high: 20 }, offset: [20, -10] },
      { at: { low: 10, high: 21 }, offset: [-20, -10] },
      { at: { low: 10, high: 21 }, offset: [-20, -10] },
      { at: { low: 11, high: 20 }, offset: [20, -10] },
      { at: { low: 11, high: 20 }, offset: [20, -10] },
      { at: { low: 10, high: 20 }, offset: [-20, -10] },
      { at: { low: 10, high: 20 }, offset: [-20, -10] },
    ],
    centers = [
      [420, 610],
      [420, 610],
      [420, 630],
      [420, 630],
      [380, 630],
      [380, 630],
      [380, 610],
      [380, 610],
    ]
  for (let rotation = 0; rotation < 8; rotation++) {
    const sample = api.originalPortalLightSample(at, (0x30000000 | (rotation << 11)) >>> 0, g())
    assert.deepEqual(sample, expected[rotation])
    const query = api.originalPointLightQuery(sample.at, sample.offset, g())
    assert.deepEqual([query.x, query.y], centers[rotation])
  }
  assert.deepEqual(at, { low: 10, high: 20 })
})
test('Portal point sampling preserves LOCATION after failed in-place map-edge steps', () => {
  const edge = { low: 999, high: 999 }
  for (const rotation of [2, 3, 4, 5])
    assert.deepEqual(api.originalPortalLightSample(edge, (0x30000000 | (rotation << 11)) >>> 0, g()).at, edge)
  for (const aid of [-1, 0x100000000, 0x10000000, 1.5, NaN])
    assert.throws(() => api.originalPortalLightSample({ low: 1, high: 1 }, aid, g()), /Portal ART/)
})
test('point lighting truncates channel multiplication before saturated additions and Dark subtraction', () => {
  assert.equal(api.originalPointLightContribution(0, 0x808080, 0x010203, false), 0x000101)
  assert.equal(api.originalPointLightContribution(0xf01080, 0x8040ff, 0xffffff, false), 0xff50ff)
  assert.equal(api.originalPointLightContribution(0x102030, 0x402010, 0xffffff, true), 0x000020)
  const add = (v: number) => api.originalPointLightContribution(v, 0x808080, 0xffffff, false),
    dark = (v: number) => api.originalPointLightContribution(v, 0x808080, 0xffffff, true)
  assert.equal(dark(add(0xf0f0f0)), 0x7f7f7f)
  assert.equal(add(dark(0xf0f0f0)), 0xf0f0f0)
  for (const value of [-1, 0x1000000, 1.5, NaN])
    assert.throws(() => api.originalPointLightContribution(value, 0, 0, false), /RGB24/)
})
