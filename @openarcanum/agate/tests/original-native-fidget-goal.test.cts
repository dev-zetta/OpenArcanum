// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalAttackGoalRun';export * from './server/authority/OriginalFidgetGoalRun';export * from './server/authority/OriginalActorGoalData'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} as any }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
const self = { low: 9, high: 4 }
function fixture(native: boolean, failBegin = false, combat = false) {
  const trace: any[] = [],
    data = api.initializeOriginalActorGoalData(self, 2),
    frame = api.createOriginalAttackRequestFrame(data),
    options = { interval: 125 },
    h: any = {
      guard: (body: () => any) => body(),
      validateActor() {},
      validate() {},
      recover: () => 1,
      beginFidget: (c: any) => {
        trace.push('begin')
        if (failBegin) return 0
        c.state.flags = (c.state.flags & ~12) | 16
        c.state.frameIntervalMs = options.interval
        return 1
      },
      updateFidget: (c: any) => {
        trace.push('update')
        c.state.flags &= ~16
        return 0
      },
      continueFidget: () => {
        trace.push('continue')
        return combat ? 1 : 0
      },
      debitFidget: () => {
        trace.push(['debit', 4])
        return 1
      },
      cleanupRoot: () => {
        trace.push('cleanup')
        return 1
      },
      resetPathOnTerminate: () => {
        trace.push('terminate')
      },
      rawInterruptMode: () => 0,
      cancelAnimationEvents: () => {
        trace.push('cancel')
      },
      freeSlot: () => {
        trace.push('free')
      },
      afterInterrupt: () => {
        trace.push('after')
      },
      budgetInterrupt: () => {
        trace.push('budget')
      },
      goalRemoved() {},
      goalAdded() {},
      debitMotion: () => {
        throw Error('goal2 must not debit motion1')
      },
      resetPathOnPop: () => {
        throw Error('goal2 must not use a pop control')
      },
    }
  h.beginAnimation = h.beginFidget
  h.updateAnimation = h.updateFidget
  h.keepRunning = h.continueFidget
  h.debitAction = (_c: any, cost: number) => {
    assert.equal(cost, 4)
    trace.push(['debit', cost])
    return 1
  }
  return {
    trace,
    h,
    data,
    frame,
    options,
    state: native
      ? api.createOriginalAttackGoalRun('npc', frame, 0, 100)
      : api.createOriginalFidgetGoalRun('npc', data, 0, 100),
    step: (state: any, clock: number) =>
      native
        ? api.stepOriginalAttackGoalRun(state, clock, 'current', h)
        : api.stepOriginalFidgetGoalRun(state, clock, 'current', h),
  }
}
function finish(f: ReturnType<typeof fixture>) {
  let state = f.state,
    clock = 5,
    events = 0,
    steps = 0
  const boundaries: any[] = []
  for (; steps < 100; steps++) {
    const r = f.step(state, clock)
    state = r.state
    boundaries.push({
      status: r.status,
      operation: r.operation,
      active: state.active,
      flags: state.flags,
      row: state.currentState,
      phase: state.process?.phase ?? null,
      interval: state.frameIntervalMs,
      due: state.dueNative,
    })
    if (r.status === 'scheduled') {
      clock = state.dueNative
      events++
    }
    if (r.status === 'ended') break
  }
  assert.equal(steps < 100, true)
  return { state, events, boundaries, trace: f.trace }
}
// The generic stack runner scans reverse cleanup in an extra no-effect
// boundary. Compare native operations and scheduled state, not that private scan.
const observed = (rows: any[]) => rows.filter(r => r.operation !== null).map(({ phase, ...r }) => r)
test('Native goal2 shares every original fidget table DWORD including selector8 and cleanup14', () => {
  const t = api.readOriginalAttackGoalTable(2)
  assert.deepEqual(t, api.ORIGINAL_FIDGET_GOAL_TABLE)
  assert.deepEqual(t.header, [5, 1, 0, 0, 0, -1, -1, -1])
  assert.equal(t.rows[2].params[1], 8)
  assert.equal(t.rows[3].argument, 1)
  assert.equal(t.rows[14].callback, 0x42b090)
})
test('Native initialized idle frame preserves actual frame48 sentinel without manufacturing extra operands', () => {
  const f = fixture(true)
  assert.equal(f.frame.animationAid, 0xffffffff)
  assert.equal(f.frame.word, 0)
  assert.equal(f.frame.previousWord, -1)
  assert.equal(f.frame.rangeData, -1)
  assert.equal(Object.hasOwn(f.frame, 'targetTile'), false)
  assert.deepEqual(f.frame.target, { low: 0, high: 0 })
  assert.equal(f.frame.block, null)
  assert.equal(f.frame.scratch, null)
  assert.equal(f.frame.parent, null)
  const malformed = structuredClone(f.state)
  delete malformed.frames[0].animationAid
  assert.throws(() => api.readOriginalAttackGoalState(malformed), /initialized goal2 frame48/)
})
test('Native fidget begin update continuation cleanup and retirement match the separate original goal2 runner', () => {
  const a = finish(fixture(true)),
    b = finish(fixture(false))
  assert.deepEqual(observed(a.boundaries), observed(b.boundaries))
  assert.deepEqual(a.trace, b.trace)
  assert.deepEqual(a.trace, [
    'begin',
    'update',
    'continue',
    'cleanup',
    'terminate',
    'cancel',
    'cleanup',
    'free',
    'after',
  ])
  assert.equal(a.state.active, false)
  assert.equal(a.state.flags, 0)
  assert.equal(a.state.process, null)
})
test('Native fidget refusal charges literal4 and retains both cleanup passes like the original goal2 runner', () => {
  const a = finish(fixture(true, true)),
    b = finish(fixture(false, true))
  assert.deepEqual(observed(a.boundaries), observed(b.boundaries))
  assert.deepEqual(a.trace, b.trace)
  assert.deepEqual(a.trace, ['begin', ['debit', 4], 'cleanup', 'terminate', 'cancel', 'cleanup', 'free', 'after'])
})
test('Native fidget schedules its actual ART interval in native units and keeps the initialized selector8 operand', () => {
  const f = fixture(true)
  let state = f.state
  for (let i = 0; i < 20; i++) {
    const r = f.step(state, 5)
    state = r.state
    if (r.status === 'scheduled') break
  }
  assert.equal(state.dueNative, 1005)
  assert.equal(state.frameIntervalMs, 125)
  assert.equal(state.frames[0].animationAid, 0xffffffff)
  assert.equal(state.flags & 16, 16)
})
test('Native combat fidget continues through a second reset instead of retiring the actor', () => {
  const f = fixture(true, false, true)
  let state = f.state,
    clock = 5
  for (let i = 0; i < 50 && f.trace.filter(v => v === 'begin').length < 2; i++) {
    const r = f.step(state, clock)
    state = r.state
    if (r.status === 'scheduled') clock = state.dueNative
  }
  assert.deepEqual(f.trace, ['begin', 'update', 'continue', 'begin'])
  assert.equal(state.active, true)
  assert.equal(f.trace.includes('free'), false)
})
test('Native external idle cancellation omits post interrupt and preserves the original cleanup contract', () => {
  const f = fixture(true)
  let state = api.interruptOriginalAttackGoalRun(f.state, 0)
  for (let i = 0; i < 20 && state.process; i++) state = f.step(state, 0).state
  assert.equal(state.active, false)
  assert.equal(state.process, null)
  assert.deepEqual(f.trace, ['cancel', 'cleanup', 'free'])
})
test('Native fidget rejects an unavailable reached callback without changing its input numeric state', () => {
  const f = fixture(true),
    before = JSON.stringify(f.state)
  delete f.h.beginFidget
  let state = f.state
  assert.throws(() => {
    for (let i = 0; i < 8; i++) state = f.step(state, 5).state
  }, /beginFidget/)
  assert.equal(JSON.stringify(f.state), before)
})
