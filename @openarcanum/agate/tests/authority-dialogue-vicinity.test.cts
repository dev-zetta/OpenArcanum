// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let vicinity: typeof import('../src/server/authority/AuthorityDialogueVicinity').authorityDialogueVicinity
before(async () => {
  const { build } = await import('esbuild'),
    file = path.resolve(__dirname, '../src/server/authority/AuthorityDialogueVicinity.ts'),
    built = await build({
      entryPoints: [file],
      bundle: true,
      write: false,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
    })
  const mod = new Module(file, module) as any
  mod.filename = file
  mod.paths = module.paths
  mod._compile(built.outputFiles[0].text, file)
  vicinity = mod.exports.authorityDialogueVicinity
})
test('the existing server interest policy encloses a PC independently of any client camera', () => {
  const result = vicinity('map', { low: 100, high: 100 }, { width: 4, height: 4 })
  assert.equal(result.profile, 'approved-interest-regions-v1')
  assert.deepEqual(result.first, { low: 81, high: 81 })
  assert.deepEqual(result.last, { low: 119, high: 119 })
})
test('strips cover the inclusive enclosure exactly once in global high/low order', () => {
  const result = vicinity('map', { low: 100, high: 100 }, { width: 4, height: 4 }),
    actual: string[] = []
  for (const strip of result.strips) {
    assert.equal(strip.first.high, strip.last.high)
    assert.ok(strip.last.low - strip.first.low < 21)
    for (let low = strip.first.low; low <= strip.last.low; low++) actual.push(strip.first.high + ':' + low)
  }
  const expected: string[] = []
  for (let high = result.first.high; high <= result.last.high; high++)
    for (let low = result.first.low; low <= result.last.low; low++) expected.push(high + ':' + low)
  assert.deepEqual(actual, expected)
  assert.equal(new Set(actual).size, 39 * 39)
  assert.equal(result.strips.length, 78)
})
test('all tile anchors inside the1280x900 interest region are in the tile enclosure', () => {
  for (const [high, low] of [
    [100, 100],
    [63, 64],
    [84120, 90200],
  ]) {
    const result = vicinity('map', { low, high }, { width: 2048, height: 2048 }),
      x = (high - low) * 40,
      y = (high + low) * 20
    let covered = 0
    for (let a = high - 50; a <= high + 50; a++)
      for (let b = low - 50; b <= low + 50; b++) {
        const px = (a - b) * 40,
          py = (a + b) * 20
        if (px >= x - 640 && px <= x + 640 && py >= y - 450 && py <= y + 450) {
          assert.ok(b >= result.first.low && b <= result.last.low && a >= result.first.high && a <= result.last.high)
          covered++
        }
      }
    assert.ok(covered > 300)
  }
})
test('map edges clip to the actual dimensions without wrapping into another map', () => {
  for (const at of [
    { low: 0, high: 0 },
    { low: 63, high: 127 },
  ]) {
    const result = vicinity('map', at, { width: 2, height: 1 })
    assert.ok(result.first.low >= 0 && result.first.high >= 0 && result.last.low <= 63 && result.last.high <= 127)
    assert.ok(
      at.low >= result.first.low &&
        at.low <= result.last.low &&
        at.high >= result.first.high &&
        at.high <= result.last.high,
    )
  }
})
test('invalid or out-of-map subjects fail before becoming a query', () => {
  for (const at of [
    { low: -1, high: 10 },
    { low: 64, high: 0 },
    { low: 0, high: NaN },
    { low: 0.5, high: 0 },
  ])
    assert.throws(() => vicinity('map', at, { width: 1, height: 1 }))
  for (const size of [
    { width: 0, height: 1 },
    { width: 1, height: -1 },
    { width: 0x7fffffff, height: 1 },
  ])
    assert.throws(() => vicinity('map', { low: 0, high: 0 }, size))
})
