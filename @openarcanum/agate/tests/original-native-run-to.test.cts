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
          "export * from './server/authority/OriginalNativeMoveRequest';export * from './server/authority/OriginalAttackGoalRun';export * from './server/authority/OriginalActorGoalData';export * from './server/combat/OriginalAttackProbePath'",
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
const at = { low: 18, high: 27 },
  self = { low: 1, high: 2 }
function request() {
  const calls: any[] = [],
    goal = {},
    existing = {},
    h: any = {
      guard: (body: () => any) => body(),
      admit: () => {
        calls.push('admit')
        return 1
      },
      compatibleGoal: () => {
        calls.push('query')
        return null
      },
      goalLocation: () => {
        calls.push('old')
        return at
      },
      retarget: (_g: any, target: any) => {
        calls.push(['retarget', target])
      },
      prepareGoal: (_id: any, type: number) => {
        calls.push(['prepare', type])
        return goal
      },
      setGoalLocation: (_g: any, target: any) => {
        calls.push(['target', target])
      },
      enableExistingRunning: () => {
        calls.push('running')
      },
      addGoal: (g: any) => {
        assert.equal(g === goal, true)
        calls.push('add')
        return 1
      },
    }
  return { h, calls, goal, existing }
}
test('run-to prefix preserves lazy refused admission and uses goal4 before deferred priority arbitration', () => {
  const f = request(),
    prepared = api.prepareOriginalNativeRunTo('npc', at, f.h)
  assert.equal(prepared.kind, 'run-interrupt')
  assert.equal(prepared.goal === f.goal, true)
  assert.deepEqual(f.calls, ['admit', 'query', ['prepare', 4], ['target', at]])
  assert.equal(api.completeOriginalNativeRunTo(prepared, 1, f.h.addGoal), 1)
  assert.equal(f.calls.at(-1), 'add')
  assert.throws(() => api.completeOriginalNativeRunTo(prepared, 1, f.h.addGoal), /actual unused/)
  const absent = request()
  assert.equal(
    api.prepareOriginalNativeRunTo(
      null,
      new Proxy(
        {},
        {
          get() {
            throw Error('LOCATION read')
          },
        },
      ),
      absent.h,
    ),
    0,
  )
  assert.deepEqual(absent.calls, [])
  const veto = request()
  veto.h.admit = () => 0
  assert.equal(api.prepareOriginalNativeRunTo('npc', {}, veto.h), 0)
  assert.deepEqual(veto.calls, [])
})
test('run-to compatible slot enables running before equal target read and retargets without a new goal or deadline', () => {
  for (const old of [at, { low: 19, high: 27 }]) {
    const f = request()
    f.h.compatibleGoal = () => f.existing
    f.h.goalLocation = () => {
      f.calls.push('old')
      return old
    }
    assert.equal(api.prepareOriginalNativeRunTo('npc', at, f.h), 1)
    assert.deepEqual(f.calls, old === at ? ['admit', 'running', 'old'] : ['admit', 'running', 'old', ['retarget', at]])
  }
})
test('run-to refused interruption cannot add and unknown or asynchronous results cannot complete a queue', () => {
  const f = request(),
    prepared = api.prepareOriginalNativeRunTo('npc', at, f.h)
  assert.equal(api.completeOriginalNativeRunTo(prepared, 0, f.h.addGoal), 0)
  assert.equal(f.calls.includes('add'), false)
  assert.throws(() => api.completeOriginalNativeRunTo({ ...prepared }, 1, f.h.addGoal), /actual unused/)
  const g = request()
  g.h.prepareGoal = () => null
  assert.equal(api.prepareOriginalNativeRunTo('npc', at, g.h), 0)
  const h = request()
  h.h.addGoal = () => Promise.resolve(1)
  const p = api.prepareOriginalNativeRunTo('npc', at, h.h)
  assert.throws(() => api.completeOriginalNativeRunTo(p, 1, h.h.addGoal), /synchronous scalar/)
})
test('goal4 retains its distinct running callback planner selectors aliases and initialized frame40', () => {
  const t = api.readOriginalAttackGoalTable(4),
    walk = api.readOriginalAttackGoalTable(7)
  assert.deepEqual(t.header, [8, 2, 0, 0, 0, 7, 3, 55])
  assert.equal(t.rows.length, 15)
  assert.equal(t.rows[0].callback, 0x42b940)
  assert.equal(t.rows[5].callback, 0x426040)
  assert.deepEqual(t.rows[5].params, [0, 5])
  assert.equal(walk.rows[4].callback, 0x427730)
  assert.equal(t.rows[14].callback, 0x42b090)
  const f = api.createOriginalAttackRequestFrame(api.initializeOriginalActorGoalData(self, 4))
  assert.equal(f.goal, 4)
  assert.equal(f.rangeData, -1)
  assert.equal(Object.hasOwn(f, 'targetTile'), false)
})
function machine() {
  const trace: any[] = [],
    options = { running: 1, at: 0, path: 1, plan: 1 },
    h: any = {
      guard: (body: () => any) => body(),
      validateActor() {},
      validate() {},
      recover: () => 1,
      enableRunning: (c: any) => {
        trace.push('running')
        if (options.running) c.state.flags |= 0x40
        return options.running
      },
      atTargetLocation: () => options.at,
      needsGetUp: () => 0,
      concealed: () => 0,
      readPathFlags: () => options.path,
      planRunningLocation: () => {
        trace.push('plan4')
        return options.plan
      },
      selectPathTurn: (c: any) => {
        trace.push('turn')
        c.frame.turnDirection = 3
        return 1
      },
      turnUpdate: () => 1,
      cleanupTurn: () => 1,
      cleanupRoot: () => {
        trace.push('cleanup')
        return 1
      },
      resetPathOnPop() {},
      resetPathOnTerminate() {},
      goalAdded: (c: any) => trace.push(['add', c.frame.goal]) && undefined,
      goalRemoved() {},
      rawInterruptMode: () => 0,
      cancelAnimationEvents: () => {
        trace.push('cancel')
      },
      freeSlot: () => {
        trace.push('free')
      },
      afterInterrupt() {},
      budgetInterrupt() {},
      pathPause: () => 0,
    }
  const frame = api.createOriginalAttackRequestFrame(api.initializeOriginalActorGoalData(self, 4))
  frame.targetTile = at
  return {
    trace,
    options,
    h,
    start: api.createOriginalAttackGoalRun('npc', frame, 0, 80),
    step: (s: any) => api.stepOriginalAttackGoalRun(s, 5, 'current', h).state,
  }
}
test('goal4 runs exact prefix through its distinct planner before selecting and pushing turn53', () => {
  const f = machine()
  let state = f.start
  for (let i = 0; i < 30 && state.frames.at(-1).goal !== 53; i++) state = f.step(state)
  assert.deepEqual(
    state.frames.map((r: any) => r.goal),
    [4, 53],
  )
  assert.equal(state.frames[1].turnDirection, 3)
  assert.equal(state.flags & 0x40, 0x40)
  assert.deepEqual(f.trace, ['running', 'plan4', 'turn', ['add', 53]])
})
test('goal4 equal destination still visits encumbrance callback then cleans and frees through native root controls', () => {
  const f = machine()
  f.options.at = 1
  f.options.running = 0
  let state = f.start
  for (let i = 0; i < 30 && (state.active || state.process); i++) state = f.step(state)
  assert.equal(state.active, false)
  assert.equal(state.frames.length, 0)
  assert.deepEqual(f.trace, ['running', 'cleanup', 'cancel', 'free'])
})
function bank() {
  const path = {
      capacity: 100,
      flags: 0x8003,
      directions: [7, 6, 5],
      ownerDepth: 3,
      index: 9,
      count: 2,
      maximumSteps: 10,
      maximumLimit: 30,
      from: { low: 8, high: 8 },
      target: { low: 9, high: 9 },
    },
    calls: any[] = [],
    h: any = {
      guard: (body: () => any) => body(),
      sourceId: () => 'npc',
      targetLocation: () => at,
      flags: () => 0,
      location: () => ({ low: 17, high: 27 }),
      intField: (_id: any, key: number) => (key === 1 ? 0x20000000 : 0),
      canOpenDoors: () => 1,
      isBiped: () => 1,
      concealed: () => 0,
      effectiveSneak: () => {
        throw Error('unexpected sneak')
      },
      nextLocation: () => {
        throw Error('unexpected offset')
      },
      pathCollisionFlags: () => 0,
      terrainUnavailable: () => 0,
      collides: () => 0,
      preparePath: (r: any, mode: number) => {
        calls.push([r.maximumSteps, mode])
        return 1
      },
      findPath: (r: any) => {
        assert.equal(r.directions === path.directions, true)
        r.directions[0] = 5
        return 1
      },
      isPc: () => 0,
      stopAction: () => {
        calls.push('stop')
      },
      assertionFailed: () => {
        throw Error('unexpected assertion')
      },
    }
  return { path, calls, h }
}
test('location path uses the actual retained common bank maxima flags depth and byte suffix rather than probe defaults', () => {
  const f = bank()
  assert.equal(api.originalAttackLocationPath(f.h, f.path), 1)
  assert.deepEqual(f.calls, [[15, 1]])
  assert.equal(f.path.maximumSteps, 15)
  assert.equal(f.path.maximumLimit, 30)
  assert.equal(f.path.ownerDepth, 3)
  assert.equal(f.path.flags, 0x8000)
  assert.equal(f.path.index, 0)
  assert.equal(f.path.count, 1)
  assert.deepEqual(f.path.directions, [5, 6, 5])
  assert.deepEqual(f.path.target, at)
})
test('failed common location plan preserves maximum initialization and invokes the actual non-PC stop action', () => {
  const f = bank()
  f.h.preparePath = () => 0
  assert.equal(api.originalAttackLocationPath(f.h, f.path), 0)
  assert.equal(f.path.maximumSteps, 15)
  assert.equal(f.path.flags, 0x8003)
  assert.equal(f.path.count, 0)
  assert.deepEqual(f.path.directions, [7, 6, 5])
  assert.deepEqual(f.calls, ['stop'])
})
