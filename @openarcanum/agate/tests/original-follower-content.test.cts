// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalMotionReader } from '../dist-types/server/authority/OriginalFollowerContent'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let load: typeof import('../dist-types/server/authority/OriginalFollowerContent').loadOriginalMotionClip
let capture: typeof import('../dist-types/server/authority/ContentIdentity').captureContentIdentity
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export {loadOriginalMotionClip as load} from './server/authority/OriginalFollowerContent';export {captureContentIdentity as capture} from './server/authority/ContentIdentity'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-motion-reader.ts',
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
  ;({ load, capture } = compiled.exports)
})
const resource = 'Critter/Human/Male/Underwear/None/Unarmed/Walk'
const directions = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
function fixture() {
  const documents = new Map<string, any>([
    [
      `Gfx/2D/${resource}/Meta.json`,
      { frameRate: 17, frameCount: 3, stageCount: 8, sourceFlags: 2, animated: true, paletteSlots: [0] },
    ],
  ])
  for (const [rotation, direction] of directions.entries())
    documents.set(`Gfx/2D/${resource}/0/${direction}/Stage.json`, {
      frames: Object.fromEntries(
        [0, 1, 2].map(frame => [
          `${resource}/0/${direction}/${frame}`,
          { delta: { x: rotation + frame, y: frame === 0 ? 0 : -frame } },
        ]),
      ),
    })
  const reads: string[] = [],
    reader: OriginalMotionReader = {
      async loadJsonFile(name) {
        reads.push(name)
        return structuredClone(documents.get(name))
      },
    }
  return {
    reader,
    reads,
    documents,
    meta: documents.get(`Gfx/2D/${resource}/Meta.json`),
    stage: documents.get(`Gfx/2D/${resource}/0/North/Stage.json`),
  }
}
test('source motion loader uses exact contiguous ART frame identities and all eight rotations', async () => {
  const f = fixture(),
    result = await load(f.reader, resource)
  assert.equal(f.reads.length, 9)
  assert.equal(result.rawFps, 17)
  assert.deepEqual(result.motions[7], [
    [7, 0],
    [8, -1],
    [9, -2],
  ])
  assert.equal(Object.isFrozen(result.motions[7][1]), true)
  f.stage.frames[`${resource}/0/North/1`].delta.x = 99
  assert.equal(result.motions[0][1][0], 1)
})
test('motion changes alter authority content identity even with the same pixels and raw FPS', async () => {
  async function identity(delta: number) {
    const f = fixture()
    f.stage.frames[`${resource}/0/North/1`].delta.x = delta
    const fingerprint = capture(f.reader)
    await load(f.reader, resource)
    return fingerprint.finish('Owned')
  }
  assert.equal(await identity(1), await identity(1))
  assert.notEqual(await identity(1), await identity(2))
})
test('incomplete, ambiguous or unsupported source motion never falls back to guessed velocity', async () => {
  for (const mutate of [
    f => {
      f.meta.frameCount = 0
    },
    f => {
      f.meta.stageCount = 1
    },
    f => {
      f.meta.sourceFlags = 0
    },
    f => {
      f.meta.animated = false
    },
    f => {
      f.meta.paletteSlots = [1]
    },
    f => {
      f.meta.frameRate = 0
    },
    f => {
      delete f.stage.frames[`${resource}/0/North/1`]
    },
    f => {
      f.stage.frames[`${resource}/0/North/1`].delta.x = 0.5
    },
    f => {
      f.stage.frames[`${resource}/0/North/1`].delta.y = 2 ** 31
    },
    f => {
      const row = f.stage.frames[`${resource}/0/North/1`]
      delete f.stage.frames[`${resource}/0/North/1`]
      f.stage.frames.other = row
    },
  ]) {
    const f = fixture()
    mutate(f)
    await assert.rejects(load(f.reader, resource), /Original follower locomotion content/)
  }
  await assert.rejects(load(fixture().reader, '../Walk'), /noncanonical/)
})
