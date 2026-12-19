// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric event runner plus real callback ports. No Source admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Run = typeof import('../src/server/authority/OriginalDeathGoalRun')
type Callbacks = typeof import('../src/server/combat/OriginalDeathAnimation')
type Data = typeof import('../src/server/authority/OriginalActorGoalData')
type State = import('../src/server/authority/OriginalDeathGoalRun').OriginalDeathGoalState
type Context = import('../src/server/authority/OriginalDeathGoalRun').OriginalDeathGoalContext
let api: Run &
  Callbacks &
  Data & { Scheduler: typeof import('../src/server/authority/OriginalAnimationScheduler').default }
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const out = await build({
    stdin: {
      contents:
        "export * from './@openarcanum/agate/src/server/authority/OriginalDeathGoalRun';export * from './@openarcanum/agate/src/server/combat/OriginalDeathAnimation';export * from './@openarcanum/agate/src/server/authority/OriginalActorGoalData';export {default as Scheduler} from './@openarcanum/agate/src/server/authority/OriginalAnimationScheduler'",
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(out.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const setAnimation = (aid: number, animation: number) => ((aid & ~0x7c0) | (animation << 6)) >>> 0
const setFrame = (aid: number, frame: number) => ((aid & ~0x7c000) | (frame << 14)) >>> 0
function fixture(animation = 7) {
  const events: unknown[][] = [],
    o = {
      aid: 0x28002000,
      objectFlags: 0,
      frameCount: 3,
      missing: false,
      blocked: 0,
      getUp: 0,
      unconceal: 0,
      rawInterrupt: 0,
    },
    data = api.patchOriginalDeathGoalAnimation(api.initializeOriginalActorGoalData({ low: 71, high: 9 }, 31), animation)
  const record = (name: string, ...args: unknown[]) => {
      events.push([name, ...args])
    },
    common = {
      guard: <T,>(body: () => T) => body(),
      assertion: (why: string) => {
        throw new Error('unexpected owned assertion: ' + why)
      },
      debugBreak: () => {
        throw new Error('unexpected owned break')
      },
    },
    location = () => ({ low: 876, high: 54 }),
    terrainBlocked = () => o.blocked,
    install = (_id: string | null, aid: number) => {
      o.aid = aid
      record('aid', aid)
    },
    animationPorts = (
      c: Context,
    ): import('../src/server/combat/OriginalDeathAnimation').OriginalDeathAnimationHost => ({
      ...common,
      nullGoalWarning: () => {
        throw new Error('unexpected null')
      },
      objectType: () => 15,
      currentAid: () => o.aid,
      artAnimation: aid => (aid >>> 6) & 31,
      artFrame: aid => (aid >>> 14) & 31,
      operandAid: () => c.state.frameAid,
      setFrame,
      actorSound: (_id, selector) => {
        record('voice', selector)
        return -1
      },
      playSound: () => -1,
      setCurrentAid: install,
      clip: () => (o.missing ? null : { framesPerSecond: 12, frameCount: o.frameCount, actionFrame: 2 }),
      failedClip: () => record('missing-clip'),
      setFrameInterval: value => {
        c.state.frameIntervalMs = value
      },
      slotFlags: () => c.state.flags,
      setSlotFlags: value => {
        c.state.flags = value
      },
      lastFrameQuery: () => record('last-frame'),
      incrementCurrentAid: () => {
        o.aid = setFrame(o.aid, ((o.aid >>> 14) & 31) + 1)
        record('advance', (o.aid >>> 14) & 31)
      },
    })
  const host: import('../src/server/authority/OriginalDeathGoalRun').OriginalDeathGoalHost = {
    guard: body => body(),
    validateActor: id => assert.equal(id, 'owned:pc'),
    validate: c => assert.equal(c.data === c.state.data, true),
    recover: (_c, row) => {
      record('recover', row.callback, ...row.params)
      return 1
    },
    needsGetUp: () => o.getUp,
    needsUnconceal: () => o.unconceal,
    selectDeathArt: c => {
      record('select')
      return api.selectOriginalDeathArt(
        {
          ...common,
          requestedAnimation: () => c.data.knownWords[30]!,
          controlledPc: () => 'owned:pc',
          pcFlags: () => 0,
          forceNormalDeath: () => 0,
          leaveCombatMode: () => record('leave-mode'),
          currentAid: () => o.aid,
          setAnimation,
          setFrame,
          artMissing: () => 0,
          missingDeathArt: () => record('fallback'),
          failedSelection: () => record('failed-selection'),
          setCurrentAid: install,
          setFrameAid: aid => {
            c.state.frameAid = aid
          },
        },
        'owned:pc',
      )
    },
    beginAnimation: c => {
      record('begin')
      return api.beginOriginalDeathAnimation(animationPorts(c), 'owned:pc')
    },
    updateAnimation: c => {
      record('update')
      return api.updateOriginalDeathAnimation(animationPorts(c), 'owned:pc')
    },
    applyDeathEffects: () => {
      record('effects')
      return api.applyOriginalDeathEffects(
        { ...common, location, terrainBlocked, applyBloodEffect: () => record('blood') },
        'owned:pc',
      )
    },
    finishDeath: c => {
      record('finish')
      return api.finishOriginalDeathAnimation(
        {
          ...common,
          slotFlags: () => c.state.flags,
          isDead: () => 1,
          applyObjectFlags: (_id, mask) => {
            o.objectFlags |= mask
            record('object-flags', mask)
          },
          multiplayerFlags: () => 0,
          isControlledPc: () => 1,
          notifyLocalPcDeath: () => record('local-death'),
          triggerVictimWornDeathEffects: (killer, victim) => record('worn-death-effects', killer, victim),
        },
        'owned:pc',
      )
    },
    debitAction: (_c, cost) => {
      record('AP', cost)
      return 1
    },
    cleanupRoot: (_c, argument) => {
      assert.equal(argument, 1)
      record('cleanup')
      return api.cleanupOriginalDeathAnimation(
        {
          ...common,
          slotFlags: () => _c.state.flags,
          mapClearing: () => 0,
          currentAid: () => o.aid,
          clip: () => (o.missing ? null : { frameCount: o.frameCount }),
          artFrame: aid => (aid >>> 14) & 31,
          setFrame,
          setCurrentAid: install,
          location,
          terrainBlocked,
          destroyActor: () => record('destroy'),
        },
        'owned:pc',
      )
    },
    resetPathOnTerminate: () => record('path'),
    rawInterruptMode: () => o.rawInterrupt,
    cancelAnimationEvents: () => record('cancel'),
    freeSlot: () => record('free'),
    afterInterrupt: () => record('post'),
    budgetInterrupt: () => record('budget'),
  }
  return {
    host,
    o,
    events,
    data,
    state: api.createOriginalDeathGoalRun('owned:pc', data, 100, 76),
    step: (state: State, clock: number, base: 'current' | 'previous-event' = 'current') =>
      api.stepOriginalDeathGoalRun(state, clock, base, host),
  }
}
function event(
  f: ReturnType<typeof fixture>,
  input: State,
  clock = input.dueNative,
  serialize = false,
  base: 'current' | 'previous-event' = 'current',
): State {
  let state = input
  for (let i = 0; i < 200; i++) {
    const result = f.step(state, clock, base)
    state = serialize ? api.readOriginalDeathGoalState(JSON.parse(JSON.stringify(result.state))) : result.state
    if (!state.process) return state
  }
  throw new Error('owned event did not yield')
}
test('death31 constructor requires genuine initialized animation DATA and preserves the independent initial frame ART', () => {
  const f = fixture(19)
  assert.equal(f.state.data.goalType, 31)
  assert.equal(f.state.data.knownWords[30], 19)
  assert.equal(f.state.frameAid, 0xffffffff)
  assert.equal(f.state.dueNative, 105)
  assert.equal(f.state.frameIntervalMs, 76)
  assert.equal(Object.isFrozen(f.state), true)
  assert.throws(() => api.createOriginalDeathGoalRun('owned:pc', structuredClone(f.data), 100, 76), /initialized/)
  assert.throws(
    () =>
      api.createOriginalDeathGoalRun('owned:pc', api.initializeOriginalActorGoalData({ low: 71, high: 9 }, 2), 100, 76),
    /death31/,
  )
})
test('death31 actual callback ports animate three frames, apply effects and complete both cleanup passes in native order', () => {
  const f = fixture()
  let state = f.state,
    events = 0
  while (state.active && events++ < 10) state = event(f, state)
  assert.equal(state.active, false)
  assert.equal(state.flags, 0)
  assert.equal(state.process, null)
  assert.equal(events, 4)
  assert.equal((f.o.aid >>> 6) & 31, 7)
  assert.equal((f.o.aid >>> 14) & 31, 2)
  assert.equal(f.o.objectFlags, 0x404)
  assert.equal((state.frameAid >>> 6) & 31, 7)
  assert.equal(state.data.knownWords[18], 0xffffffff)
  assert.deepEqual(
    f.events.filter(e =>
      [
        'select',
        'begin',
        'advance',
        'blood',
        'finish',
        'object-flags',
        'local-death',
        'worn-death-effects',
        'cleanup',
        'path',
        'cancel',
        'free',
        'post',
        'AP',
      ].includes(e[0] as string),
    ),
    [
      ['select'],
      ['begin'],
      ['advance', 1],
      ['advance', 2],
      ['blood'],
      ['finish'],
      ['object-flags', 0x404],
      ['local-death'],
      ['worn-death-effects', null, 'owned:pc'],
      ['cleanup'],
      ['path'],
      ['cancel'],
      ['cleanup'],
      ['free'],
      ['post'],
    ],
  )
})
test('death31 preserves native zero-delay begin, frame interval shifts and numeric continuation at every callback/control boundary', () => {
  const f = fixture(18),
    first = event(f, f.state, 105, true)
  assert.equal(first.dueNative, 113)
  assert.equal(first.frameIntervalMs, 83)
  assert.equal((first.frameAid >>> 6) & 31, 18)
  const second = event(f, first, first.dueNative, true)
  assert.equal(second.dueNative, 113 + 83 * 8)
  assert.equal((f.o.aid >>> 14) & 31, 1)
  const third = event(f, second, second.dueNative, true)
  assert.equal(third.dueNative, second.dueNative + 83 * 8)
  assert.equal((third.flags & 4) !== 0, true)
  const done = event(f, third, third.dueNative, true)
  assert.equal(done.active, false)
  assert.equal(done.process, null)
})
test('death31 get-up query branches directly to effects and unconceal true still proceeds to ART selection', () => {
  const f = fixture()
  f.o.getUp = 1
  const skipped = event(f, f.state)
  assert.equal(skipped.active, false)
  assert.equal(
    f.events.some(e => e[0] === 'select' || e[0] === 'begin'),
    false,
  )
  assert.equal(
    f.events.some(e => e[0] === 'blood'),
    true,
  )
  const concealed = fixture()
  concealed.o.unconceal = 1
  const first = event(concealed, concealed.state)
  assert.equal(first.active, true)
  assert.equal(
    concealed.events.some(e => e[0] === 'select'),
    true,
  )
})
test('death31 selection failure takes effects and finish; effects false alone takes the actual debit4 failure row', () => {
  const f = fixture()
  f.host.selectDeathArt = () => 0
  assert.equal(event(f, f.state).active, false)
  assert.equal(
    f.events.some(e => e[0] === 'begin'),
    false,
  )
  assert.equal(
    f.events.some(e => e[0] === 'finish'),
    true,
  )
  const failure = fixture()
  failure.host.selectDeathArt = () => 0
  failure.host.applyDeathEffects = () => 0
  assert.equal(event(failure, failure.state).active, false)
  assert.equal(
    failure.events.some(e => e[0] === 'finish'),
    false,
  )
  assert.deepEqual(
    failure.events.find(e => e[0] === 'AP'),
    ['AP', 4],
  )
})
test('death31 retains missing-clip begin1/running and update0 behavior through final cleanup returns0', () => {
  const f = fixture()
  f.o.missing = true
  const first = event(f, f.state)
  assert.equal(first.active, true)
  assert.equal(first.frameIntervalMs, 100)
  assert.equal((first.flags & 16) !== 0, true)
  assert.equal(
    f.events.some(e => e[0] === 'missing-clip'),
    true,
  )
  const last = event(f, first)
  assert.equal(last.active, false)
  assert.equal(f.events.filter(e => e[0] === 'cleanup').length, 2)
})
test('death31 external interruption cancels, cleans and frees without event-origin post processing', () => {
  const f = fixture(),
    selected = event(f, f.state),
    interrupted = api.interruptOriginalDeathGoalRun(selected, 109)
  f.events.length = 0
  const done = event(f, interrupted, 109)
  assert.equal(done.active, false)
  assert.deepEqual(
    f.events.filter(e => ['cancel', 'cleanup', 'free', 'post'].includes(e[0] as string)),
    [['cancel'], ['cleanup'], ['free']],
  )
  assert.equal((f.o.aid >>> 14) & 31, 2)
  const running = fixture(),
    boundary = running.step(running.state, 105).state
  assert.throws(() => api.interruptOriginalDeathGoalRun(boundary, 105), /arbitration/)
})
test('death31 retains callback budget interruption and raw reverse-cleanup selection', () => {
  const f = fixture(),
    image = structuredClone(f.state)
  image.process = {
    origin: 'event',
    phase: 'callback',
    callbacks: 100,
    animationNative: 105,
    eventNative: 105,
    scheduleBase: 'current',
    control: 0,
    delay: 0,
    yielding: false,
    reverseChecked: false,
  }
  const done = event(f, api.readOriginalDeathGoalState(image), 105)
  assert.equal(done.active, false)
  assert.equal(
    f.events.some(e => e[0] === 'budget'),
    true,
  )
  assert.equal(
    f.events.some(e => e[0] === 'post'),
    false,
  )
  const raw = fixture()
  raw.o.rawInterrupt = 1
  raw.host.selectDeathArt = () => 0
  event(raw, raw.state)
  assert.equal(raw.events.filter(e => e[0] === 'cleanup').length, 1)
})
test('death31 pause flag uses the previous event clock with the original minimum100 interval', () => {
  const f = fixture(),
    image = structuredClone(f.state)
  image.flags |= 0x10000
  const paused = event(f, api.readOriginalDeathGoalState(image), 200, false, 'previous-event')
  assert.equal(paused.dueNative, 105 + 100 * 8)
  assert.equal(f.events.length, 0)
  assert.equal(paused.active, true)
})
test('death31 rejects malformed DATA, guard replay and mismatched resumed clocks without changing the input', () => {
  const f = fixture(),
    before = JSON.stringify(f.state)
  f.host.guard = body => {
    body()
    return body()
  }
  assert.throws(() => f.step(f.state, 105), /guard replay/)
  assert.equal(JSON.stringify(f.state), before)
  const g = fixture(),
    boundary = g.step(g.state, 105).state
  assert.throws(() => g.step(boundary, 106), /clock\/base/)
  assert.throws(() => g.step(boundary, 105, 'previous-event'), /clock\/base/)
  for (const modify of [
    (s: any) => {
      s.currentState = 9
    },
    (s: any) => {
      s.frameAid = -1
    },
    (s: any) => {
      s.data.goalType = 57
    },
    (s: any) => {
      delete s.data.knownWords[30]
    },
  ]) {
    const value = structuredClone(g.state)
    modify(value)
    assert.throws(() => api.readOriginalDeathGoalState(value))
  }
})
test('death31 playback uses its own selected common cell, publishes frame intervals and retires the consumed event allocation', () => {
  const scheduler = new api.Scheduler(),
    f = fixture()
  let state = api.createOriginalDeathGoalRun('owned:pc', f.data, 0, 0),
    key: import('../src/server/authority/OriginalAnimationScheduler').OriginalAnimationCellKey,
    plan: import('../src/server/authority/OriginalAnimationScheduler').OriginalAnimationSchedulerPlan | undefined,
    events = 0
  const commit = (p: import('../src/server/authority/OriginalAnimationScheduler').OriginalAnimationSchedulerPlan) => {
    const receipt = p.seal()
    receipt.preflightApply()
    receipt.apply()
    receipt.publish()
    receipt.discard()
  }
  const seed = scheduler.begin()
  key = seed.allocate('death', 'owned:pc')!
  seed.schedule(key, state.dueNative)
  commit(seed)
  const begin = f.host.beginAnimation,
    post = f.host.afterInterrupt
  f.host.beginAnimation = c => {
    const result = begin(c)
    plan!.stageDeathFrameInterval(key, c.state.frameIntervalMs)
    return result
  }
  f.host.resetPathOnTerminate = () => {
    plan!.resetDeathPathOnTerminate(key)
  }
  f.host.cancelAnimationEvents = () => {
    plan!.cancelEvents(key)
  }
  f.host.afterInterrupt = id => {
    post(id)
    plan!.finishEvent(key)
    plan!.release(key)
  }
  try {
    while (state.active && events++ < 10) {
      plan = scheduler.begin()
      const now = plan.view().clockNative
      // The original pump accumulates elapsed intervals of at most4ms.
      plan.advanceClock(Math.max(5, Math.ceil((state.dueNative - now) / 8)), false)
      plan.beginPump()
      const next = plan.peekDue()!
      assert.equal(next.key === key, true)
      assert.equal(next.lane, 'death')
      plan.takeDue(next.eventId)
      state = event(f, state, plan.view().clockNative, true)
      if (state.active) {
        plan.schedule(key, state.dueNative)
        plan.finishEvent(key)
      }
      plan.finishPump()
      commit(plan)
      plan = undefined
    }
    assert.equal(state.active, false)
    assert.equal(events, 4)
    assert.equal(scheduler.cells().length, 0)
    const image = scheduler.snapshot()
    assert.equal(image.consumed, 4)
    assert.equal(image.cancelled, 0)
    assert.equal(image.physicalScratch[0]!.frameIntervalMs, 83)
    assert.deepEqual([image.physicalScratch[0]!.path.flags, image.physicalScratch[0]!.path.ownerDepth], [1, -1])
    assert.equal(f.o.objectFlags, 0x404)
    assert.equal((f.o.aid >>> 14) & 31, 2)
  } finally {
    plan?.discard()
    scheduler.dispose()
  }
})
export type {}
