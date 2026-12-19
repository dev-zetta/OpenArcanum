// SPDX-License-Identifier: GPL-3.0-or-later
import type * as Race from '../src/server/dialogue/OriginalRaceReactions'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module'),
  { createHash } = require('node:crypto') as typeof import('node:crypto')
let api: typeof Race
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      entryPoints: [path.resolve(__dirname, '../src/server/dialogue/OriginalRaceReactions.ts')],
      bundle: true,
      write: false,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
    })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = module.paths
  mod._compile(built.outputFiles[0].text, mod.filename)
  api = mod.exports
})
function document(offset = 0): Race.OriginalRaceReactionsDocument {
  const bytes = Buffer.alloc(352),
    adjustments = Array.from({ length: 11 }, (_, npc) =>
      Array.from({ length: 8 }, (_, pc) => {
        const n = npc * 8 + pc - 44 + offset
        bytes.writeInt32LE(n, (npc * 8 + pc) * 4)
        return n
      }),
    )
  return {
    format: 'openarcanum-original-race-reactions',
    version: 1,
    sourceProfile: 'owned-race-table-v1',
    source: {
      executableSha256: 'a'.repeat(64),
      virtualAddress: '00500000',
      byteLength: 352,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    },
    adjustments,
  }
}
test('NPC rows and PC columns preserve every signed original table cell without transposition', () => {
  const table = api.readOriginalRaceReactions(document())
  for (let npc = 0; npc < 11; npc++)
    for (let pc = 0; pc < 8; pc++) assert.equal(api.originalRaceReactionAdjustment(table, npc, pc), npc * 8 + pc - 44)
})
test('content copies and independent source tables retain immutable separate identities', () => {
  const input = document(),
    first = api.readOriginalRaceReactions(input),
    same = api.readOriginalRaceReactions(structuredClone(input)),
    other = api.readOriginalRaceReactions(document(1))
  assert.equal(first.identity, same.identity)
  assert.notEqual(first.identity, other.identity)
  ;(input.adjustments[4] as number[])[0] = 999
  assert.equal(api.originalRaceReactionAdjustment(first, 4, 0), -12)
  assert.equal(api.originalRaceReactionAdjustment(other, 4, 0), -11)
  assert.throws(() => api.originalRaceReactionAdjustment({ ...first }, 4, 0), /genuine table/)
})
test('out of range and noninteger race IDs never fall back to neutral adjustment', () => {
  const table = api.readOriginalRaceReactions(document())
  for (const [npc, pc] of [
    [-1, 0],
    [11, 0],
    [0, -1],
    [0, 8],
    [0, NaN],
    [0.5, 0],
    [0, Infinity],
  ])
    assert.throws(() => api.originalRaceReactionAdjustment(table, npc!, pc!), /bounded/)
})
test('changed cells, hash, extent and numeric representations refuse before content is installed', () => {
  const changed = document()
  ;(changed.adjustments[0] as number[])[0]++
  assert.throws(() => api.readOriginalRaceReactions(changed), /source hash/)
  const hash = document()
  ;(hash.source as any).sha256 = 'b'.repeat(64)
  assert.throws(() => api.readOriginalRaceReactions(hash), /source hash/)
  for (const value of [NaN, Infinity, 1.5, 0x80000000, -0x80000001]) {
    const d = document()
    ;(d.adjustments[0] as number[])[0] = value
    assert.throws(() => api.readOriginalRaceReactions(d), /signed DWORD/)
  }
  for (const d of [
    { ...document(), version: 2 },
    { ...document(), adjustments: [] },
    { ...document(), sourceProfile: '' },
    { ...document(), source: { ...document().source, byteLength: 348 } },
    { ...document(), extra: true },
  ])
    assert.throws(() => api.readOriginalRaceReactions(d))
})
test('accessors, proxies and sparse arrays reject without invoking supplied callbacks', () => {
  let reads = 0
  const top = Object.defineProperty(document(), 'source', {
    get() {
      reads++
      throw Error('source getter')
    },
  })
  assert.throws(() => api.readOriginalRaceReactions(top))
  const d = document()
  Object.defineProperty(d.adjustments[0], '0', {
    get() {
      reads++
      throw Error('cell getter')
    },
  })
  assert.throws(() => api.readOriginalRaceReactions(d), /DATA/)
  const proxy = new Proxy(document(), {
    get() {
      reads++
      throw Error('proxy getter')
    },
  })
  assert.throws(() => api.readOriginalRaceReactions(proxy))
  const sparse = document()
  delete (sparse.adjustments[0] as any)[0]
  assert.throws(() => api.readOriginalRaceReactions(sparse), /DATA/)
  assert.equal(reads, 0)
})
