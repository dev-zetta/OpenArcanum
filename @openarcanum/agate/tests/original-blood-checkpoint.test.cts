// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric queue consistency only; no actual Source dispatch permission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './server/authority/OriginalBloodCheckpoint'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
const id = 'authority:blood:1',
  second = (clock: number) => Math.floor(clock / 1000) + 100,
  decay = (clock: number) => ({ dueMs: clock + 172800000, scheduledAtSeconds: second(clock) }),
  event = (d: ReturnType<typeof decay>) => ({
    dueMs: d.dueMs,
    event: { kind: 'original-corpse-decay', nativeType: 24, holderId: id, scheduledAtSeconds: d.scheduledAtSeconds },
  })
test('blood decay queue preserves duplicate real requests one for one and permits consumed or unscheduled lifecycles', () => {
  const d = decay(100),
    rows = [{ id, decays: [d, d, decay(1100)] }],
    events = [event(d), event(d), event(decay(1100))]
  assert.doesNotThrow(() => api.validateOriginalBloodDecayQueue(rows, events, second))
  assert.doesNotThrow(() => api.validateOriginalBloodDecayQueue([{ id, decays: [] }], [], second))
  assert.doesNotThrow(() => api.validateOriginalBloodDecayQueue([], [], second))
  const saved = api.readOriginalBloodDecays(rows[0]!.decays)
  assert.equal(saved.length, 3)
  assert.equal(Object.isFrozen(saved[0]), true)
  assert.equal(saved[0] === d, false)
})
test('blood decay queue rejects missing duplicate changed unknown and calendar-inconsistent events', () => {
  const d = decay(100),
    rows = [{ id, decays: [d] }],
    good = event(d)
  for (const events of [
    [],
    [good, good],
    [{ ...good, dueMs: good.dueMs + 1 }],
    [{ ...good, event: { ...good.event, holderId: 'other' } }],
    [{ ...good, event: { ...good.event, scheduledAtSeconds: 101 } }],
    [{ ...good, event: { ...good.event, nativeType: 23 } }],
    [{ ...good, event: { ...good.event, holderId: null } }],
  ])
    assert.throws(() => api.validateOriginalBloodDecayQueue(rows, events, second))
  assert.throws(() => api.validateOriginalBloodDecayQueue(rows, [good], () => 999))
  assert.throws(() => api.validateOriginalBloodDecayQueue([...rows, ...rows], [good], second))
})
test('blood decay metadata requires ordered bounded own DATA and never invokes callbacks', () => {
  let calls = 0
  const getter = {
      dueMs: 172800000,
      get scheduledAtSeconds() {
        calls++
        throw Error('getter')
      },
    },
    proxy = new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('proxy')
        },
        ownKeys() {
          calls++
          throw Error('keys')
        },
      },
    )
  for (const value of [
    [getter],
    [proxy],
    proxy,
    [decay(1000), decay(0)],
    [{ ...decay(0), dueMs: 172799999 }],
    [{ ...decay(0), extra: true }],
    [{ ...decay(0), scheduledAtSeconds: 0x80000000 }],
    new Array(1),
  ])
    assert.throws(() => api.readOriginalBloodDecays(value))
  assert.equal(calls, 0)
})
export type {}
