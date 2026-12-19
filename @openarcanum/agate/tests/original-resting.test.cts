// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents: "export * from './server/combat/OriginalResting'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', out.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
test('native Resting hours use signed game seconds without the fatigue shift and recover HP plus three times fatigue', () => {
  assert.deepEqual(api.originalRestingRecovery(25, 20, 3, 57600, 54000), {
    hours: 1,
    healthDamage: 22,
    fatigueDamage: 11,
    writeHp: true,
    writeFatigue: true,
  })
  assert.deepEqual(api.originalRestingRecovery(25, 20, 3, 82800, 54000), {
    hours: 8,
    healthDamage: 1,
    fatigueDamage: 0,
    writeHp: true,
    writeFatigue: true,
  })
  assert.deepEqual(api.originalRestingRecovery(0, 4, 3, 54000, 54000), {
    hours: 1,
    healthDamage: 0,
    fatigueDamage: 0,
    writeHp: false,
    writeFatigue: true,
  })
})
test('native Resting preserves DWORD wrap, minimum hour, signed multiplication and terminal setter gates', () => {
  assert.equal(api.originalRestingRecovery(1, 1, 1, -2147483648, 2147483647).hours, 1)
  assert.equal(api.originalRestingRecovery(25, 20, 6, -2147483648, 0).hours, 1)
  assert.deepEqual(api.originalRestingRecovery(0, 0, 6, 1, 0), {
    hours: 1,
    healthDamage: 0,
    fatigueDamage: 0,
    writeHp: false,
    writeFatigue: false,
  })
  for (const args of [
    [-1, 0, 3, 0, 0],
    [0, -1, 3, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 7, 0, 0],
    [0, 0, 3, 0.5, 0],
  ])
    assert.throws(() => api.originalRestingRecovery(...args))
})
test('native Resting queue validates injured actors, terminal events, actor identity and retained calendar stamp', () => {
  const event = { kind: 'original-resting', nativeType: 7, holderId: 'npc', scheduledAtSeconds: 54000 },
    rows = [{ dueMs: 3600000, event }],
    seconds = (clock: number) => 54000 + Math.trunc(clock / 1000)
  api.validateOriginalRestingQueue(rows, true, seconds, 'npc')
  api.validateOriginalRestingQueue(rows, false, seconds, 'npc')
  api.validateOriginalRestingQueue([], false, seconds, 'npc')
  for (const [list, injured, id] of [
    [[], true, 'npc'],
    [[...rows, ...rows].flat(), true, 'npc'],
    [rows, true, 'other'],
    [[{ ...rows[0], dueMs: 3601000 }], true, 'npc'],
    [[{ ...rows[0], event: { ...event, scheduledAtSeconds: 54001 } }], true, 'npc'],
  ])
    assert.throws(() => api.validateOriginalRestingQueue(list, injured, seconds, id))
})
