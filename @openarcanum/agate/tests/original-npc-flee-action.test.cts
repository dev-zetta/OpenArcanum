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
          "export * from './server/authority/OriginalNpcActionDispatch';export * from './server/authority/OriginalAttackGoalRun';export * from './server/authority/OriginalActorGoalData';export * from './server/authority/OriginalActorGoalSlots';export * from './server/combat/OriginalNpcFleeStop'",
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
const self = { low: 1, high: 2 },
  target = { low: 3, high: 4 }
function action() {
  const calls: any[] = [],
    context = {
      actor: self,
      target,
      state: 2,
      action: 0,
      spell: 10000,
      category: -1,
      item: null,
      leader: null,
      targetMode: -1,
    },
    host: any = {
      guard: (body: () => void) => body(),
      changeMode: (who: any, mode: number, to: any) => {
        calls.push(['mode', who, mode, to])
      },
      requestGoal: (who: any, to: any) => {
        calls.push(['goal', who, to])
        return 0
      },
    }
  return { context, host, calls, run: () => api.runOriginalNpcFleeAction(host, context) }
}
test('flee action changes mode3 before requesting goal25 and ignores normal refusal without rewriting packet mode', () => {
  const f = action()
  assert.equal(f.run(), undefined)
  assert.deepEqual(f.calls, [
    ['mode', self, 3, target],
    ['goal', self, target],
  ])
  assert.equal(f.context.state, 2)
})
test('flee action rereads the target after the mode operation as the original packet does', () => {
  const f = action(),
    other = { low: 5, high: 6 }
  f.host.changeMode = () => {
    f.context.target = other
  }
  f.run()
  assert.deepEqual(f.calls, [['goal', self, other]])
})
test('flee action faults or asynchronous mode results cannot reach the goal request', () => {
  for (const change of [
    () => {
      throw Error('mode fault')
    },
    () => Promise.resolve(undefined),
  ]) {
    const f = action()
    f.host.changeMode = change
    assert.throws(f.run)
    assert.deepEqual(f.calls, [])
  }
  const f = action()
  f.host.requestGoal = () => Promise.resolve(1)
  assert.throws(f.run, /signed32/)
})
test('flee action rejects actor mutation and a replayed guard before another native operation', () => {
  const f = action()
  f.host.changeMode = () => {
    f.context.actor = { low: 7, high: 8 }
  }
  assert.throws(f.run, /actor changed/)
  assert.deepEqual(f.calls, [])
  const g = action()
  g.host.guard = (body: () => void) => {
    body()
    body()
  }
  assert.throws(g.run, /replay/)
  assert.equal(g.calls.length, 2)
})
test('flee25 constructor retains initialized operands and patches only the actual target pair', () => {
  const initial = api.initializeOriginalActorGoalData(self, 25),
    data = api.patchOriginalFleeGoalTarget(initial, target),
    frame = api.createOriginalAttackRequestFrame(data)
  assert.equal(initial.knownWords[4], 0)
  assert.equal(initial.knownWords[5], 0)
  assert.equal(data.knownWords[4], 3)
  assert.equal(data.knownWords[5], 4)
  assert.equal(frame.goal, 25)
  assert.equal(frame.rangeData, -1)
  assert.equal(frame.word, 0)
  assert.deepEqual(frame.self, self)
  assert.deepEqual(frame.target, target)
  assert.equal(Object.hasOwn(data.knownWords, 1), false)
  assert.equal(Object.hasOwn(data.knownWords, 0x2b), false)
  assert.throws(() => api.patchOriginalFleeGoalTarget({ ...initial }, target), /initialized/)
})
function machine(near = 1, plan = 0) {
  const calls: any[] = [],
    host: any = {
      guard: (body: () => any) => body(),
      validateActor() {},
      validate() {},
      recover: () => 1,
      enableRunning: (c: any) => {
        calls.push('running')
        c.state.flags |= 0x40
        return 1
      },
      nearTarget: (c: any) => {
        calls.push(['near', c.frame.goal, c.frame.rangeData])
        return near
      },
      needsGetUp: () => 0,
      concealed: () => 0,
      readPathFlags: () => 0,
      planFlee: (c: any) => {
        calls.push('plan-flee')
        c.frame.targetTile = { low: 12, high: 4 }
        return plan
      },
      faceFleeTarget: () => {
        calls.push('face')
        return 1
      },
      stopFleeAction: () => {
        calls.push('stop')
        return 1
      },
      debitMotion: () => {
        calls.push('debit')
        return 1
      },
      cleanupRoot: () => {
        calls.push('cleanup')
        return 1
      },
      resetPathOnPop() {},
      resetPathOnTerminate() {},
      goalAdded: (c: any) => {
        calls.push(['add', c.frame.goal])
      },
      goalRemoved() {},
      rawInterruptMode: () => 0,
      cancelAnimationEvents: () => {
        calls.push('cancel')
      },
      freeSlot: () => {
        calls.push('free')
      },
      afterInterrupt() {},
      budgetInterrupt() {},
    }
  const frame = api.createOriginalAttackRequestFrame(
    api.patchOriginalFleeGoalTarget(api.initializeOriginalActorGoalData(self, 25), target),
  )
  return {
    calls,
    host,
    start: api.createOriginalAttackGoalRun('npc', frame, 0, 80, 0x401),
    step: (s: any) => api.stepOriginalAttackGoalRun(s, 5, 'current', host).state,
  }
}
test('flee25 keeps native range9 and enters distinct goal52 before path selection and facing', () => {
  const f = machine()
  let state = f.start
  for (let i = 0; i < 80 && (state.active || state.process); i++) state = f.step(state)
  assert.equal(state.active, false)
  assert.deepEqual(f.calls.slice(0, 7), [
    'running',
    ['near', 25, 9],
    ['add', 52],
    ['near', 52, 9],
    'plan-flee',
    'face',
    'stop',
  ])
  assert.equal(f.calls.filter(v => v === 'cleanup').length, 2)
  assert.equal(f.calls.at(-1), 'free')
})
test('flee25 outside range9 debits and ends without constructing a retreat child or path', () => {
  const f = machine(0)
  let state = f.start
  for (let i = 0; i < 50 && (state.active || state.process); i++) state = f.step(state)
  assert.equal(state.active, false)
  assert.deepEqual(f.calls, ['running', ['near', 25, 9], 'debit', 'cancel', 'free'])
})
test('flee52 selected path pushes location movement5 with actual rewritten target and inherited range', () => {
  const f = machine(1, 1)
  let state = f.start
  for (let i = 0; i < 60 && state.frames.at(-1).goal !== 5; i++) state = f.step(state)
  assert.deepEqual(
    state.frames.map((v: any) => v.goal),
    [25, 52, 5],
  )
  assert.equal(state.frames[2].rangeData, 9)
  assert.deepEqual({ ...state.frames[2].targetTile }, { low: 12, high: 4 })
  assert.equal(state.flags & 0x440, 0x440)
  assert.deepEqual(f.calls, ['running', ['near', 25, 9], ['add', 52], ['near', 52, 9], 'plan-flee', ['add', 5]])
})
test('selected flee52 stop marks its live slot and the real goal runner performs one reverse cleanup and free', () => {
  const f = machine(),
    marked: any[] = []
  let flags = 0x44000
  f.host.stopFleeAction = (c: any) => {
    f.calls.push('stop')
    return api.originalAttackStopFlee({
      guard: (body: () => any) => body(),
      sourceId: () => c.state.actorId,
      assertionFailed() {
        throw Error('unexpected NULL source')
      },
      intField: (_id: string, key: number) => (key === 0x14f ? 16 : flags),
      reactionMode: () => 3,
      resetReactionMode() {
        throw Error('unexpected mode2 reset')
      },
      setCritterFlags: (_id: string, value: number) => {
        flags = value
      },
      clearGoalType: (_id: string, type: number, replacement: number) => {
        const slots = () => [
          {
            slot: 4,
            idSlot: 4,
            flags: c.state.flags,
            goalDepth: c.depth,
            actor: c.frame.self,
            rootGoal: c.state.frames[0].goal,
            currentGoal: c.frame.goal,
          },
        ]
        return api.interruptOriginalActorGoalsOfType(c.frame.self, type, replacement, [], {
          guard: (body: () => any) => body(),
          slots,
          interrupt: (row: any, priority: number) => {
            const h = api.readOriginalAttackGoalTable(52).header,
              decision = api.decideOriginalActorGoalInterrupt(row, priority, 0, 4, [
                { goal: 52, priority: h[1], header8: h[2], aliases: h.slice(5, 8) },
              ])
            assert.equal(decision.action, 'mark-current')
            c.state.flags = decision.flags
            marked.push({
              flags: c.state.flags,
              goals: c.state.frames.map((v: any) => v.goal),
              phase: c.state.process.phase,
            })
            return decision.nativeReturn
          },
        })
      },
    })
  }
  let state = f.start
  for (let i = 0; i < 80 && (state.active || state.process); i++) state = f.step(state)
  assert.equal(state.active, false)
  assert.equal(state.process, null)
  assert.equal(flags, 0x8044000)
  assert.deepEqual(marked, [{ flags: 0x443, goals: [25, 52], phase: 'callback' }])
  assert.equal(f.calls.filter(v => v === 'cleanup').length, 1)
  assert.equal(f.calls.filter(v => v === 'cancel').length, 1)
  assert.equal(f.calls.filter(v => v === 'free').length, 1)
})
