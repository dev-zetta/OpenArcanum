// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric VM/lifecycle evidence only. These ports grant no Source permission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalNpcAttackLifecycle';export * from './server/authority/OriginalAttackGoalRun';export * from './server/authority/OriginalActorGoalData'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
function fixture() {
  const trace: string[] = [],
    self = { low: 14, high: 7 },
    target = { low: 11, high: 7 },
    data = api.patchOriginalAttackGoalTarget(api.initializeOriginalActorGoalData(self, 18), target),
    frame = api.createOriginalAttackRequestFrame(data),
    initial = {
      ...api.createOriginalAttackGoalRun('defender', frame, 0, 0, 0x41),
      frames: [{ ...frame, goal: 19 }],
      currentState: api.readOriginalAttackGoalTable(19).rows.findIndex((r: any) => r.callback === 0x429760),
    },
    host = {
      guard: (body: () => unknown) => body(),
      validateActor: (id: string) => assert.equal(id, 'defender'),
      validate: (c: any) => assert.equal(c.state.frames[c.depth] === c.frame, true),
      recover: () => 1,
      repeatAttack: () => 0,
      cleanupRoot: () => {
        trace.push('cleanup')
        return 1
      },
      resetPathOnPop: () => {
        trace.push('path')
      },
      goalRemoved: () => {
        trace.push('removed')
      },
      rawInterruptMode: () => {
        trace.push('raw')
        return 0
      },
      cancelAnimationEvents: () => {
        trace.push('cancel')
      },
      freeSlot: () => {
        trace.push('logical-free')
      },
      afterInterrupt: () => {
        trace.push('post')
      },
    }
  return { trace, initial, host, step: (s: any) => api.stepOriginalAttackGoalRun(s, 80, 'current', host) }
}
test('defender lifecycle retains the real last-pop cancellation and inactive post-interrupt states until effects end', () => {
  const f = fixture(),
    phases: string[] = [],
    states: any[] = []
  let state = f.initial
  assert.equal(api.readOriginalNpcAttackLifecycle(state), 'framed')
  for (let i = 0; i < 16; i++) {
    const result = f.step(state)
    state = result.state
    if (result.status === 'ended') {
      assert.equal(state.active, false)
      assert.equal(state.process, null)
      assert.throws(() => api.readOriginalNpcAttackLifecycle(state), /invalid retained lifecycle/)
      break
    }
    phases.push(api.readOriginalNpcAttackLifecycle(state))
    states.push(state)
  }
  assert.deepEqual(f.trace, ['cleanup', 'path', 'removed', 'raw', 'cancel', 'logical-free', 'post'])
  assert.deepEqual(phases, ['framed', 'framed', 'framed', 'cancelling', 'cancelling', 'cancelling', 'post-interrupt'])
  for (const state of states.filter(s => s.active && s.frames.length === 0))
    assert.equal(state.flags, 0x43, 'native Run bit survives cancellation')
  const tail = states.at(-1)
  assert.equal(tail.flags, 0)
  assert.deepEqual(tail.frames, [])
  assert.equal(tail.process.phase, 'post-interrupt')
  assert.equal(tail.process.reverseChecked, true)
})
test('defender lifecycle rejects fabricated empty callbacks and invalid logical-free states without mutating its input', () => {
  const f = fixture()
  let state = f.initial
  for (let i = 0; i < 16 && state.process?.phase !== 'post-interrupt'; i++) state = f.step(state).state
  const before = JSON.stringify(state)
  for (const mutate of [
    (s: any) => (s.flags = 1),
    (s: any) => (s.process.reverseChecked = false),
    (s: any) => (s.process.cleanupIndex = 0),
    (s: any) => (s.process.callbacks = 0),
    (s: any) => (s.process.origin = 'external'),
    (s: any) => (s.process.phase = 'callback'),
  ]) {
    const bad = JSON.parse(before)
    mutate(bad)
    assert.throws(() => api.readOriginalNpcAttackLifecycle(bad))
  }
  assert.equal(JSON.stringify(state), before)
  assert.throws(() => api.readOriginalNpcAttackLifecycle({ ...f.initial, frames: [], process: null }))
  assert.throws(
    () =>
      api.readOriginalNpcAttackLifecycle({
        ...f.initial,
        currentState: 0,
        frames: [{ ...f.initial.frames[0], goal: 79 }],
      }),
    /invalid retained lifecycle/,
  )
})
export type {}
