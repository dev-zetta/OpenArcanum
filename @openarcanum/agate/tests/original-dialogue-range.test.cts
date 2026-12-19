// SPDX-License-Identifier: GPL-3.0-or-later
import type * as Range from '../dist-types/server/dialogue/OriginalDialogueRange'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: typeof Range
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: "export * from './@openarcanum/agate/src/server/dialogue/OriginalDialogueRange.ts'",
      resolveDir: root,
      sourcefile: 'owned-original-talk-range.ts',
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

test('PC Talk uses strict Chebyshev distance below5, including diagonals and occupied-origin distance0', () => {
  for (const target of [
    [0, 0],
    [0, 4],
    [4, 0],
    [4, 4],
    [2, 3],
  ] as const)
    assert.equal(api.originalTalkInRange('Pc', [0, 0], target), true)
  for (const target of [
    [0, 5],
    [5, 0],
    [5, 5],
    [4, 5],
  ] as const)
    assert.equal(api.originalTalkInRange('Pc', [0, 0], target), false)
  assert.equal(api.originalTalkDistance([9, 12], [5, 8]), 4)
})

test('NPC source threshold is independently strict below10', () => {
  assert.equal(api.originalTalkInRange('Npc', [20, 30], [29, 39]), true)
  assert.equal(api.originalTalkInRange('Npc', [20, 30], [30, 39]), false)
  assert.equal(api.originalTalkInRange('Pc', [20, 30], [29, 39]), false)
})

test('source axis transposition and coordinate order preserve exact distance without mutating input', () => {
  const from = Object.freeze([100, 203] as const),
    to = Object.freeze([103, 199] as const)
  assert.equal(api.originalTalkDistance(from, to), 4)
  assert.equal(api.originalTalkDistance(to, from), 4)
  assert.equal(api.originalTalkDistance([from[1], from[0]], [to[1], to[0]]), 4)
  assert.deepEqual(from, [100, 203])
  assert.deepEqual(to, [103, 199])
})

test('full unsigned packed tile axes do not wrap through signed INT32 arithmetic', () => {
  assert.equal(api.originalTalkDistance([0, 0], [0xffffffff, 0xffffffff]), 0xffffffff)
  assert.equal(api.originalTalkInRange('Pc', [0xffffffff, 0xffffffff], [0xfffffffb, 0xfffffffb]), true)
  assert.equal(api.originalTalkInRange('Pc', [0xffffffff, 0xffffffff], [0xfffffffa, 0xffffffff]), false)
})

test('malformed positions and unsupported source types throw a typed error rather than admitting Talk', () => {
  const invalid: unknown[] = [
    null,
    undefined,
    [],
    [0],
    [0, 0, 0],
    [-1, 0],
    [0.5, 0],
    [NaN, 0],
    [Infinity, 0],
    [0x100000000, 0],
    { x: 0, y: 0 },
  ]
  for (const value of invalid) {
    assert.throws(
      () => api.originalTalkDistance(value as Range.OriginalTalkTilePosition, [0, 0]),
      api.OriginalDialogueRangeError,
    )
    assert.throws(
      () => api.originalTalkInRange('Pc', [0, 0], value as Range.OriginalTalkTilePosition),
      (error: unknown) => error instanceof api.OriginalDialogueRangeError && error.code === 'INVALID_DIALOGUE_RANGE',
    )
  }
  assert.throws(
    () => api.originalTalkInRange('Wall' as Range.OriginalTalkSourceType, [0, 0], [0, 0]),
    api.OriginalDialogueRangeError,
  )
})
