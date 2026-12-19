// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path'),
  Module = require('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: "export * from './server/trade/OriginalStockVicinity';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
test('primary four-corner conversion excludes a distance20 candidate on the positive edge', () => {
  const origin = [640, -3550]
  assert.deepEqual(
    [
      [0, 0],
      [1280, 0],
      [0, 900],
      [1280, 900],
    ].map(point => api.originalStockUnscaledInverse(point, origin)),
    [
      [96, 80],
      [80, 96],
      [119, 103],
      [103, 119],
    ],
  )
  const bounds = api.originalStockNativeVicinityBounds([100, 100], origin, [256, 256])
  assert.deepEqual(bounds, { x1: 80, y1: 80, x2: 119, y2: 119 })
  assert.equal(api.originalStockTileInVicinity([120, 100], bounds), false)
  assert.equal(api.originalStockTileInVicinity([80, 100], bounds), true)
})
test('fixed whole-tile authority centering retains exact native bounds and map clamps', () => {
  assert.deepEqual(api.originalStockFixedVicinityBounds([100, 100], [256, 256]), { x1: 80, y1: 80, x2: 119, y2: 119 })
  assert.deepEqual(api.originalStockFixedVicinityBounds([2, 3], [128, 128]), { x1: 0, y1: 0, x2: 21, y2: 22 })
  assert.deepEqual(api.originalStockFixedVicinityBounds([127, 127], [128, 128]), { x1: 107, y1: 107, x2: 127, y2: 127 })
  assert.equal(api.originalStockFixedVicinityBounds([0, 0], [1, 1]), null)
})
test('primary inverse uses arithmetic half and signed low32 division before sign extension', () => {
  assert.deepEqual(
    api.originalStockUnscaledInverse([-1, 39], [0, 0]),
    [1, 0],
    'negative odd half uses SAR, making39-(-1)=40',
  )
  assert.deepEqual(
    api.originalStockUnscaledInverse([0, 0x80000000], [0, 0]),
    [-53687091, -53687091],
    'native INT32 wrap precedes signed division',
  )
  assert.deepEqual(api.originalStockUnscaledInverse([0, -39], [0, 0]), [0, 0], 'signed division truncates toward zero')
})
test('invalid locations and map limits are rejected and collapsed or invalid inverse bounds grant no vicinity', () => {
  for (const point of [
    [NaN, 0],
    [0.5, 0],
    [-1, 0],
    [128, 0],
  ])
    assert.throws(() => api.originalStockFixedVicinityBounds(point, [128, 128]), /unsupported native geometry/)
  for (const limits of [
    [0, 128],
    [128, Infinity],
    [0x100000001, 128],
  ])
    assert.throws(() => api.originalStockFixedVicinityBounds([0, 0], limits), /unsupported native geometry/)
  assert.equal(api.originalStockNativeVicinityBounds([0, 0], [0, 0], [1, 1]), null)
})
