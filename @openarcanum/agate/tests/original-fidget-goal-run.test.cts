// SPDX-License-Identifier: GPL-3.0-or-later
// Authored native-state controls, not Source actor/allocation admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export * from './server/authority/OriginalFidgetGoalRun'",
        "export * from './server/authority/OriginalActorGoalData'",
        "export * from './server/combat/OriginalFidgetAnimation'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture() {
  const events: (string | number)[] = [],
    s = {
      aid: 0x28000007,
      frame: 0,
      combat: 1,
      flagsDb: 0,
      distance: 0n,
      interrupt: 0,
      cleanup: 0,
      debit: 0,
      closeFailure: false,
    }
  let c: any
  const animation: any = {
    guard: <T,>(body: () => T) => body(),
    sourceId: () => 'pc',
    animationArgument: () => -1,
    slotFlags: () => c.state.flags,
    setSlotFlags: (v: number) => {
      c.state.flags = v
    },
    setFrameIntervalMs: (v: number) => {
      c.state.frameIntervalMs = v
    },
    partyAnchor: () => 'pc',
    distance: () => s.distance,
    intField: (_id: string, f: number) => (f === 1 ? s.aid : f === 0x14f ? 15 : f === 0xdb ? s.flagsDb : 0),
    setArtFrame: (aid: number) => aid & ~7,
    critterAnimation: () => 0,
    installAid: (_id: string, aid: number) => {
      s.aid = aid
      s.frame = 0
    },
    artInfo: () => ({ status: 0, fps: 10, actionFrame: 2, frameCount: 3 }),
    artFrame: () => s.frame,
    advanceArtFrame: () => {
      s.frame++
      s.aid = (s.aid & ~7) | s.frame
    },
    artType: () => {
      events.push('ART-type')
      return 2
    },
    voice: () => 3,
    playVoice: () => {
      events.push('voice3')
    },
    inCombatMode: () => s.combat,
    assertion: () => {
      throw Error('unexpected assertion')
    },
    debugBreak: () => {
      throw Error('unexpected break')
    },
    reportNullGoal: () => {
      throw Error('unexpected null')
    },
    reportArtFailure: () => {
      throw Error('unexpected ART failure')
    },
  }
  const host: any = {
    guard: <T,>(body: () => T) => body(),
    validateActor: (id: string) => {
      assert.equal(id, 'pc')
    },
    validate: (v: any) => {
      c = v
      assert.equal(c.state.data === c.data, true)
      if (s.closeFailure) throw Error('owner close failed')
    },
    recover: (_c: any, r: any) => {
      events.push(r.callback)
      return 1
    },
    beginAnimation: () => api.beginOriginalFidgetAnimation(animation),
    updateAnimation: () => api.updateOriginalFidgetAnimation(animation),
    keepRunning: () => api.continueOriginalFidgetAnimation(animation),
    debitAction: (_c: any, cost: number) => {
      assert.equal(cost, 4)
      s.debit++
      return 0
    },
    cleanupRoot: (_c: any, arg: number) => {
      assert.equal(arg, 1)
      s.cleanup++
      return 1
    },
    resetPathOnTerminate: () => {
      events.push('reset-path')
    },
    rawInterruptMode: () => s.interrupt,
    cancelAnimationEvents: () => {
      events.push('cancel-events')
    },
    freeSlot: () => {
      events.push('free-slot')
    },
    afterInterrupt: () => {
      events.push('after-interrupt')
    },
    budgetInterrupt: () => {
      events.push('budget-interrupt')
    },
  }
  const data = api.initializeOriginalActorGoalData({ low: 123, high: 0 }, 2),
    state = api.createOriginalFidgetGoalRun('pc', data, 100, 0)
  function event(input = state, clock = input.dueNative, base = 'current') {
    let next = input,
      result: any
    const operations: (string | number | null)[] = []
    for (let i = 0; i < 30; i++) {
      result = api.stepOriginalFidgetGoalRun(next, clock, base, host)
      next = result.state
      operations.push(result.operation)
      if (result.status !== 'continued') return { ...result, operations }
    }
    throw Error('numeric event did not finish within its expected callback budget')
  }
  return { s, host, state, data, events, event }
}
test('goal2 retains the complete executable table and initializer unknown-word boundaries', () => {
  const f = fixture(),
    t = api.ORIGINAL_FIDGET_GOAL_TABLE
  assert.deepEqual(t.header, [5, 1, 0, 0, 0, -1, -1, -1])
  assert.equal(t.rows.length, 15)
  assert.deepEqual(
    t.rows
      .slice(0, 5)
      .map((r: any) => [r.callback, ...r.params, r.argument, r.falseState, r.falseDelay, r.trueState, r.trueDelay]),
    [
      [0x42ca90, 0, -1, -1, 2, 0, 3, 0],
      [0x42cf40, 0, -1, -1, 5, 0, 0x10000000, -2],
      [0x42cdf0, 0, 8, -1, 4, 0, 0x10000000, -2],
      [0x433270, 0, -1, 1, 0x90000000, 0, 0x90000000, 0],
      [0x4298d0, 0, -1, -1, 0x90000000, 0, 3, 0],
    ],
  )
  assert.equal(t.rows[14].callback, 0x42b090)
  assert.equal(Object.isFrozen(t.rows[2]), true)
  assert.equal(Object.hasOwn(f.state.data.knownWords, '1'), false)
  assert.equal(f.state.data.knownWords[0x12], 0xffffffff)
  assert.equal(f.state.dueNative, 105)
  assert.equal(f.state.flags, 1)
  assert.equal(f.state.data === f.data, false)
})
test('goal2 starts and advances actual callback kernels with eight native ticks per millisecond and restarts while in combat', () => {
  const f = fixture(),
    start = f.event()
  assert.equal(start.status, 'scheduled')
  assert.equal(start.state.frameIntervalMs, 100)
  assert.equal(start.state.dueNative, 905)
  assert.deepEqual(start.operations, [0x42ca90, null, 0x42cdf0, null, 'schedule'])
  assert.equal(f.s.frame, 0)
  const frame1 = f.event(start.state)
  assert.equal(f.s.frame, 1)
  assert.equal(frame1.state.dueNative, 1705)
  const frame2 = f.event(frame1.state)
  assert.equal(f.s.frame, 2)
  assert.equal(frame2.state.flags & 4, 4)
  assert.equal(f.events.includes('voice3'), true)
  const restart = f.event(frame2.state)
  assert.equal(restart.status, 'scheduled')
  assert.equal(f.s.frame, 0)
  assert.equal(restart.state.dueNative, 3305)
  assert.equal(f.events.includes('ART-type'), true)
  assert.equal(f.s.cleanup, 0)
  assert.equal(f.s.debit, 0)
  assert.equal(start.state.flags & 4, 0, 'earlier immutable numeric prefix remains unchanged')
})
test('goal2 leaving combat follows both cleanup traversals cancellation free and post-interrupt in native order', () => {
  const f = fixture()
  let state = f.event().state
  state = f.event(state).state
  state = f.event(state).state
  f.s.combat = 0
  f.events.length = 0
  const end = f.event(state)
  assert.equal(end.status, 'ended')
  assert.equal(end.state.active, false)
  assert.equal(end.state.process, null)
  assert.equal(end.state.flags, 0)
  assert.equal(f.s.cleanup, 2)
  assert.deepEqual(f.events, [
    0x42ca90,
    0x42cf40,
    'ART-type',
    0x4298d0,
    0x42b090,
    'reset-path',
    'cancel-events',
    0x42b090,
    'free-slot',
    'after-interrupt',
  ])
  assert.equal(f.s.frame, 2, 'terminal ART-type query does not reset to frame0')
  const inactive = f.event(end.state)
  assert.equal(inactive.status, 'inactive')
  assert.equal(inactive.state === end.state, true)
})
test('goal2 failed begin debits native cost4 despite table argument1 and external interrupt omits the event post-interrupt tail', () => {
  assert.equal(api.ORIGINAL_FIDGET_GOAL_TABLE.rows[3].argument, 1)
  const failed = fixture()
  failed.s.distance = 31n
  const end = failed.event()
  assert.equal(end.status, 'ended')
  assert.equal(failed.s.debit, 1)
  assert.equal(failed.s.cleanup, 2)
  assert.equal(failed.events.includes(0x433270), true)
  const external = fixture(),
    active = external.event().state
  external.events.length = 0
  const interrupted = api.interruptOriginalFidgetGoalRun(active, 500),
    closed = external.event(interrupted, 500)
  assert.equal(closed.status, 'ended')
  assert.equal(external.s.cleanup, 1)
  assert.deepEqual(external.events, ['cancel-events', 0x42b090, 'free-slot'])
  const raw = fixture()
  raw.s.interrupt = 1
  const rawClosed = raw.event(api.interruptOriginalFidgetGoalRun(raw.state, 110), 110)
  assert.equal(rawClosed.status, 'ended')
  assert.equal(raw.s.cleanup, 0)
})
test('goal2 retains accepted event clock pause delay and previous-event scheduling without starting an early event', () => {
  const f = fixture(),
    early = f.event(f.state, 104)
  assert.equal(early.status, 'not-due')
  assert.equal(early.state === f.state, true)
  assert.equal(f.events.length, 0)
  const first = api.stepOriginalFidgetGoalRun(f.state, 200, 'previous-event', f.host)
  assert.throws(
    () => api.stepOriginalFidgetGoalRun(first.state, 201, 'previous-event', f.host),
    /accepted native event clock/,
  )
  const resumed = f.event(first.state, 200, 'previous-event')
  assert.equal(resumed.state.dueNative, 905)
  const paused = api.readOriginalFidgetGoalState({ ...f.state, flags: 0x10001, frameIntervalMs: 20 }),
    sleep = f.event(paused)
  assert.deepEqual(sleep.operations, ['schedule'])
  assert.equal(sleep.state.dueNative, 905)
  const zero = fixture()
  zero.host.beginAnimation = (c: any) => {
    c.state.flags |= 0x10
    c.state.frameIntervalMs = 0
    return 1
  }
  assert.equal(zero.event().state.dueNative, 113, 'zero native delay becomes one millisecond before tick conversion')
})
test('goal2 rejects foreign images missing native ports guard substitution and preserves input across callback and close faults', () => {
  const f = fixture(),
    before = JSON.stringify(f.state)
  f.host.beginAnimation = () => {
    throw Error('callback failed')
  }
  let state = api.stepOriginalFidgetGoalRun(f.state, 105, 'current', f.host).state
  state = api.stepOriginalFidgetGoalRun(state, 105, 'current', f.host).state
  const prefix = JSON.stringify(state)
  assert.throws(() => api.stepOriginalFidgetGoalRun(state, 105, 'current', f.host), /callback failed/)
  assert.equal(JSON.stringify(state), prefix)
  assert.equal(JSON.stringify(f.state), before)
  f.host.beginAnimation = () => {
    f.s.closeFailure = true
    throw Error('callback failed')
  }
  assert.throws(() => api.stepOriginalFidgetGoalRun(state, 105, 'current', f.host), AggregateError)
  const missing = fixture()
  delete missing.host.beginAnimation
  let m = api.stepOriginalFidgetGoalRun(missing.state, 105, 'current', missing.host).state
  m = api.stepOriginalFidgetGoalRun(m, 105, 'current', missing.host).state
  assert.throws(
    () => api.stepOriginalFidgetGoalRun(m, 105, 'current', missing.host),
    /reached synchronous native port required: beginAnimation/,
  )
  const forged = fixture()
  forged.host.guard = <T,>(body: () => T) => {
    body()
    return {} as T
  }
  assert.throws(
    () => api.stepOriginalFidgetGoalRun(forged.state, 105, 'current', forged.host),
    /synchronous native guard result/,
  )
  let traps = 0
  const proxy = new Proxy(f.state, {
    get() {
      traps++
      throw Error('proxy')
    },
    getPrototypeOf() {
      traps++
      throw Error('proxy')
    },
  })
  assert.throws(() => api.readOriginalFidgetGoalState(proxy), /ordinary numeric DATA/)
  assert.equal(traps, 0)
  assert.throws(
    () => api.readOriginalFidgetGoalState({ ...f.state, process: { phase: 'foreign' } }),
    /known process phase/,
  )
})
test('goal2 callback budget interrupts the retained event and rejects asynchronous providers before a later boundary', async () => {
  const f = fixture(),
    first = api.stepOriginalFidgetGoalRun(f.state, 105, 'current', f.host)
  const exhausted = api.readOriginalFidgetGoalState({
    ...first.state,
    process: { ...first.state.process, phase: 'callback', callbacks: 100 },
  })
  const interrupted = f.event(exhausted)
  assert.equal(interrupted.status, 'ended')
  assert.equal(f.events.includes('budget-interrupt'), true)
  assert.equal(f.s.cleanup, 1)
  assert.equal(f.events.includes('after-interrupt'), false)
  const asynchronous = fixture()
  asynchronous.host.recover = () => Promise.reject(Error('async recovery'))
  assert.throws(
    () => api.stepOriginalFidgetGoalRun(asynchronous.state, 105, 'current', asynchronous.host),
    /finish synchronously/,
  )
  const asyncFunction = fixture()
  asyncFunction.host.recover = async () => 1
  assert.throws(
    () => api.stepOriginalFidgetGoalRun(asyncFunction.state, 105, 'current', asyncFunction.host),
    /reached synchronous native port required: recover/,
  )
  await Promise.resolve()
})
