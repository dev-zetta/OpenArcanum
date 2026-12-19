// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: typeof import('../dist-types/server/combat/OriginalFatigue')
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/server/combat/OriginalFatigue'",
        resolveDir: path.resolve(__dirname, '../../..'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports as typeof api
})
test('native HealRate derives effective Constitution and uses actual1..6 bounds after stat12 effects', () => {
  assert.deepEqual(
    [1, 2, 5, 8, 11, 14, 17, 20].map(cn => api.originalFatigueHealRate(cn, [])),
    [1, 1, 2, 3, 4, 5, 6, 6],
  )
  const effect = (operator: number, value: number) => [{ cause: 0, changes: [{ id: 12, operator, value }] }]
  assert.equal(api.originalFatigueHealRate(8, effect(0, -100)), 1)
  assert.equal(api.originalFatigueHealRate(8, effect(5, 100)), 6)
  assert.equal(
    api.originalFatigueHealRate(8, [{ cause: 0, changes: [{ id: 2, operator: 0, value: 10 }] }]),
    3,
    'CN must already be effective; only stat12 folds here',
  )
})
test('45E610 subtype0 uses game seconds with shift3 then divide10 and at least one recovery interval', () => {
  assert.deepEqual(
    [0, 79, 80, 159, 160, 240].map(elapsed => api.originalFatigueRecovery(20, 3, 1000 + elapsed, 1000).damageAfter),
    [17, 17, 17, 17, 14, 11],
  )
  assert.deepEqual(api.originalFatigueRecovery(3, 3, 80, 0), { writeRequired: true, damageAfter: 0, intervals: 1 })
  assert.deepEqual(api.originalFatigueRecovery(0, 3, 80, 0), { writeRequired: false, damageAfter: 0, intervals: 1 })
})
test('45E610 preserves saved DWORD wrap and native IMUL/subtraction rather than saturating intermediate values', () => {
  assert.deepEqual(api.originalFatigueRecovery(10, 3, -2147483568, 2147483647), {
    writeRequired: true,
    damageAfter: 7,
    intervals: 1,
  })
  assert.deepEqual(api.originalFatigueRecovery(10, 0x7fffffff, 160, 0), {
    writeRequired: true,
    damageAfter: 12,
    intervals: 2,
  })
  assert.equal(api.originalFatigueRecovery(10, 3, -80, 0).intervals, 1)
  assert.throws(() => api.originalFatigueRecovery(1, 3, 1.5, 0), /signed32/)
})
test('native fatigue queue couples one recovery deadline to its saved Calendar stamp and permits terminal zero-damage events', () => {
  const event = {
      kind: 'original-fatigue' as const,
      nativeType: 8 as const,
      holderId: '0' as const,
      subtype: 0 as const,
      scheduledAtSeconds: 54000,
    },
    row = { dueMs: 80000, event },
    secondsAt = (clock: number) => 54000 + Math.trunc(clock / 1000)
  api.validateOriginalFatigueQueue([row], true, secondsAt)
  api.validateOriginalFatigueQueue([row], false, secondsAt)
  api.validateOriginalFatigueQueue([], false, secondsAt)
  for (const rows of [
    [],
    [row, row],
    [{ ...row, dueMs: 79999 }],
    [{ ...row, event: { ...event, scheduledAtSeconds: 53999 } }],
  ])
    assert.throws(() => api.validateOriginalFatigueQueue(rows, true, secondsAt), /fatigue/i)
})
test('native fatigue queue validates each actual actor identity independently of the controlled PC', () => {
  const id = 'Map/Sector/1/1/Npc/actor.json',
    event = {
      kind: 'original-fatigue' as const,
      nativeType: 8 as const,
      holderId: id,
      subtype: 0 as const,
      scheduledAtSeconds: 54000,
    },
    row = { dueMs: 80000, event },
    secondsAt = (clock: number) => 54000 + Math.trunc(clock / 1000)
  api.validateOriginalFatigueQueue([row], true, secondsAt, id)
  api.validateOriginalFatigueQueue([row], false, secondsAt, id)
  assert.throws(() => api.validateOriginalFatigueQueue([row], true, secondsAt), /fatigue/i)
  assert.throws(() => api.validateOriginalFatigueQueue([row], true, secondsAt, 'other-npc'), /fatigue/i)
  assert.throws(() => api.validateOriginalFatigueQueue([row, row], true, secondsAt, id), /fatigue/i)
  assert.throws(() => api.validateOriginalFatigueQueue([], true, secondsAt, id), /fatigue/i)
})
