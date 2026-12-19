// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let parse: typeof import('../src/shared/render/OriginalSourcePose').readOriginalSourcePose
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export {readOriginalSourcePose} from './shared/render/OriginalSourcePose'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    }),
    m = { exports: {} as any }
  new Function('module', 'exports', built.outputFiles[0]!.text)(m, m.exports)
  parse = m.exports.readOriginalSourcePose
})
test('knockdown uses exclusive unarmed public FallDown/GetUp frames without corpse state', () => {
  for (const animation of ['FallDown', 'GetUp'])
    for (const frame of [0, 18, 31]) {
      const pose = { screenOffset: [0, 0], direction: 3, animation: null, knockdown: { frame, weapon: 0, animation } }
      assert.deepEqual(parse(pose), pose)
      for (const edit of [
        (p: any) => (p.knockdown.weapon = 1),
        (p: any) => (p.knockdown.corpse = true),
        (p: any) => (p.knockdown.animation = 'Attack'),
        (p: any) => (p.knockdown.frame = 32),
        (p: any) => (p.death = { frame: 0, weapon: 0, animation: 'FallDown' }),
        (p: any) => (p.stand = { frame: 0, weapon: 1 }),
        (p: any) => (p.attack = { frame: 0, weapon: 1, animation: 'Attack' }),
        (p: any) => (p.animation = { mode: 'walk', frame: 0, frameDurationMs: 100, elapsedFrameMs: 0 }),
      ]) {
        const bad = JSON.parse(JSON.stringify(pose))
        edit(bad)
        assert.throws(() => parse(bad))
      }
    }
})
