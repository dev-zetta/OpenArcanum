// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test, before } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let change: typeof import('../src/server/authority/OriginalQuestAlignment')['originalQuestAlignment']
before(async () => {
  const { build } = await import('esbuild'),
    Module = require('node:module'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export {originalQuestAlignment} from './@openarcanum/agate/src/server/authority/OriginalQuestAlignment.ts'",
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
  })
  const loaded = new Module(__filename + '.bundle.cjs', module)
  loaded._compile(result.outputFiles[0]!.text, __filename + '.bundle.cjs')
  change = loaded.exports.originalQuestAlignment
})
test('quest alignment selects direction after native signed addition and stat19 clamping', () => {
  assert.deepEqual(change(0, 5), {
    requested: 5,
    alignment: 5,
    followerFlags: 0x10000,
    followerCritterFlags2: 0x02000000,
  })
  assert.deepEqual(change(0, -5), {
    requested: -5,
    alignment: -5,
    followerFlags: 0x10000,
    followerCritterFlags2: 0x04000000,
  })
  assert.equal(change(999, 10).alignment, 1000)
  assert.equal(change(-999, -10).alignment, -1000)
  for (const [value, delta] of [
    [1000, 1],
    [-1000, -1],
    [10, 0],
  ]) {
    assert.equal(change(value!, delta!).alignment, value)
    assert.equal(change(value!, delta!).followerFlags, 0)
    assert.equal(change(value!, delta!).followerCritterFlags2, 0)
  }
  assert.equal(change(1, 0x7fffffff).alignment, -1000)
  assert.equal(change(-1, -0x80000000).alignment, 1000)
})
test('quest alignment refuses unsupported numeric domains before any host effects', () => {
  for (const value of [NaN, Infinity, 1.5, -1001, 1001]) assert.throws(() => change(value, 0))
  for (const value of [NaN, Infinity, 1.5, -0x80000001, 0x80000000]) assert.throws(() => change(0, value))
})
