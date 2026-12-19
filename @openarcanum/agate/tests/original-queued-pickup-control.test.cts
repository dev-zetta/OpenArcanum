// SPDX-License-Identifier: GPL-3.0-or-later
// Pure common-frame control/port tests only. No actual Source item, request,
// scheduler service, native transfer, ART permission or checkpoint is granted.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export * from './server/authority/OriginalQueuedRun'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
      _compile(source: string, file: string): void
    }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const point = (low: number, high: number) => ({ low, high }),
  actor = point(1, 2),
  item = point(7, 9)
function fixture() {
  let resolverContext: any = null
  const trace: any[] = [],
    owned = { location: point(10, 10), target: point(10, 10), parent: point(10, 10), effectCalls: 0, finalCalls: 0 },
    options = {
      held: false,
      near: 0,
      route: 1,
      effect: 1,
      controlled: 0,
      cost4: 1,
      prone: 0,
      interaction: 0,
      resolveFault: null as Error | null,
      targetFault: null as Error | null,
      effectFault: null as Error | null,
    },
    host: any = {
      guard<T>(body: () => T): T {
        const saved = structuredClone(owned)
        try {
          return body()
        } catch (error) {
          Object.assign(owned, saved)
          throw error
        }
      },
      validateActor(id: string) {
        assert.equal(id, 'owned:npc')
      },
      executionFlags() {
        return 0
      },
      mode() {
        return 0
      },
      rawCleanupMode() {
        return 0
      },
      rawInterruptMode() {
        return 0
      },
      location() {
        trace.push('actor-location')
        return { ...owned.location }
      },
      prone() {
        return options.prone
      },
      concealedNonPc() {
        return 0
      },
      isPc() {
        return 0
      },
      rotation() {
        return 0
      },
      nextTileInterrupt() {
        return 0
      },
      sceneryContext() {
        return { matched: 0, target: null }
      },
      classifyBlocker() {
        return { target: null, classification: 0 }
      },
      blockerInteractable() {
        return 0
      },
      interactionAllowed() {
        return options.interaction
      },
      moveBegin(c: any) {
        trace.push(['move-begin', c.frame.goal])
        c.state.flags |= 0x30
        return 1
      },
      moveUpdate() {
        return 0
      },
      runCost(c: any) {
        trace.push('run-cost')
        c.frame.runCounter += 2
        return 1
      },
      discardedStandWord() {
        trace.push('discarded-stand')
      },
      cleanupRoot(c: any) {
        trace.push(['root-cleanup', c.frame.goal])
        return 1
      },
      defaultDelayMs() {
        return 17
      },
      randomDelayMs() {
        return 13
      },
      goalAdded(c: any) {
        trace.push(['goal-add', c.frame.goal, c.depth])
      },
      goalRemoved(c: any) {
        trace.push(['goal-remove', c.frame.goal, c.depth])
      },
      cancelAnimationEvents() {
        trace.push('cancel')
      },
      freeSlot() {
        trace.push('free')
      },
      afterInterrupt() {
        trace.push('post-interrupt')
      },
      budgetInterrupt() {
        trace.push('budget')
      },
      pickup: {
        resolveArguments(c: any, row: any) {
          resolverContext = c
          trace.push([
            'resolve',
            c.frame.goal,
            c.state.currentState,
            row.callback,
            row.firstSelector,
            row.secondSelector,
            row.literal,
          ])
          if (options.resolveFault) throw options.resolveFault
          const argument = (selector: number): any => {
            if (selector < 0) return { kind: 'unused' }
            if (selector === 0) return { kind: 'object', value: actor }
            if (selector === 1) return { kind: 'object', value: c.frame.objectTarget }
            if (selector === 3) return { kind: 'object', value: c.frame.blocker === null ? null : point(3, 0) }
            if (selector === 0x21) return { kind: 'location', value: point(0, 0) }
            assert.equal(selector, 0x20)
            if (options.held) {
              trace.push('held-location-write')
              owned.target = { ...owned.parent }
            }
            return { kind: 'location', value: { ...owned.target } }
          }
          return { first: argument(row.firstSelector), second: argument(row.secondSelector) }
        },
        targetLocation(_c: any, target: any) {
          assert.deepEqual(target, item)
          trace.push('target-location')
          if (options.targetFault) throw options.targetFault
          return { ...owned.target }
        },
        nearObject(c: any, args: any) {
          trace.push(['same-context', 'near', c === resolverContext])
          trace.push(['near', c.frame.goal, args.second.value])
          return options.near
        },
        planObjectRoute(c: any, args: any) {
          trace.push(['object-route', c.frame.goal, args.second.value])
          if (options.route) {
            c.frame.target = { ...owned.target }
            c.state.path.flags = 0
            c.state.path.count = 1
            c.state.path.directions[0] = 4
          }
          return options.route
        },
        pickupEffect(c: any, args: any) {
          trace.push(['same-context', 'effect', c === resolverContext])
          trace.push(['effect', c.frame.goal, args.second.value])
          owned.effectCalls++
          if (options.effectFault) throw options.effectFault
          return options.effect
        },
        pickupFinalize(c: any) {
          trace.push(['same-context', 'finalize', c === resolverContext])
          trace.push(['final-art', c.frame.goal])
          owned.finalCalls++
          c.frame.word = 0x20000000
          c.state.frameIntervalMs = 50
          return 1
        },
        isControlledSlotActor() {
          trace.push('controlled-slot-actor')
          return options.controlled
        },
        debitPop4() {
          trace.push('cost4')
          return options.cost4
        },
      },
    }
  const state = (goal = 15, index = 0) => {
    const path = {
        flags: 1,
        directions: Array.from({ length: 8 }, () => 0),
        index: 0,
        count: 0,
        ownerDepth: -1,
        from: point(10, 10),
        target: point(99, 99),
        maximumSteps: 0,
        maximumLimit: 8,
        capacity: 8,
      },
      s = structuredClone(api.createOriginalQueuedRunState('owned:npc', path, 10, null))
    s.active = true
    s.flags = 1
    s.currentState = index
    s.frames = [frame(goal)]
    return s
  }
  return { trace, owned, options, host, state }
}
function frame(goal: number) {
  return {
    goal,
    objectTarget: { ...item },
    target: point(99, 99),
    opaque7: 17,
    blocker: null,
    rotation: 0,
    word: 0,
    originalWord: 0,
    runCounter: 3,
  }
}
function step(f: ReturnType<typeof fixture>, state: any, clock = state.process?.animationMs ?? state.dueAnimationMs) {
  return api.stepOriginalQueuedRun(state, clock, 'current', f.host)
}
function process(f: ReturnType<typeof fixture>, input: any) {
  let state = input
  const operations: (string | null)[] = []
  for (let n = 0; n < 250; n++) {
    const r = step(f, state)
    state = r.state
    operations.push(r.operation)
    if (r.status !== 'continued') return { state, operations, status: r.status }
  }
  throw Error('owned common control bound')
}
function parentAnd61(f: ReturnType<typeof fixture>, index = 4) {
  const s = f.state(15)
  s.frames.push(frame(61))
  s.currentState = index
  s.path.flags = 0
  return s
}

test('owned common15 uses resolved target LOCATION rather than cached frame destination and16 finalizes even on effect veto', () => {
  const f = fixture()
  f.options.effect = 0
  const input = f.state(),
    saved = structuredClone(input),
    r = process(f, input)
  assert.equal(r.status, 'ended')
  assert.equal(r.state.active, false)
  assert.equal(f.owned.effectCalls, 1)
  assert.equal(f.owned.finalCalls, 1)
  assert.equal(r.state.frameIntervalMs, 50)
  assert.deepEqual(input, saved)
  assert.equal(
    f.trace.some(row => Array.isArray(row) && row[0] === 'goal-add' && row[1] === 16),
    true,
  )
  const effect = f.trace.findIndex(row => Array.isArray(row) && row[0] === 'effect'),
    art = f.trace.findIndex(row => Array.isArray(row) && row[0] === 'final-art')
  assert.equal(effect >= 0 && art > effect, true)
})

test('owned selector20 stages held LOCATION before424D90 actor read without rewriting fixed frame target', () => {
  const f = fixture()
  f.options.held = true
  f.owned.target = point(80, 80)
  const input = f.state(15, 2),
    r = step(f, input)
  assert.equal(r.state.process.control, 0x40000010)
  assert.deepEqual(r.state.frames[0].target, point(99, 99))
  assert.deepEqual(r.state.frames[0].objectTarget, item)
  assert.equal(f.trace.indexOf('held-location-write') < f.trace.indexOf('actor-location'), true)
  assert.deepEqual(f.owned.target, f.owned.parent)
})

test('owned off-tile15 follows8 then actual61 and never grants effect or retags61 as5', () => {
  const f = fixture()
  f.owned.target = point(12, 12)
  const r = process(f, f.state())
  assert.equal(r.status, 'scheduled')
  assert.deepEqual(
    r.state.frames.map((row: any) => row.goal),
    [15, 8, 61],
  )
  assert.deepEqual(
    r.state.frames.map((row: any) => row.objectTarget),
    [item, item, item],
  )
  assert.deepEqual(
    r.state.frames.map((row: any) => row.opaque7),
    [0, 0, 0],
  )
  assert.equal(f.owned.effectCalls, 0)
  assert.equal(f.owned.finalCalls, 0)
  assert.equal(r.operations.includes('00427990'), true)
  assert.equal(r.operations.includes('004254C0'), true)
  assert.equal(
    f.trace.some(row => Array.isArray(row) && row[0] === 'move-begin' && row[1] === 61),
    true,
  )
})

test('owned61 null target skips getter while unchanged target still reads LOCATION before flags0 miss', () => {
  const f = fixture(),
    empty = parentAnd61(f)
  empty.frames[1].objectTarget = null
  const a = step(f, empty)
  assert.equal(a.state.process.control, 6)
  assert.equal(f.trace.includes('target-location'), false)
  assert.equal(f.trace.includes('run-cost'), false)
  f.trace.length = 0
  const same = parentAnd61(f)
  same.frames[1].target = { ...f.owned.target }
  const b = step(f, same)
  assert.equal(b.state.process.control, 6)
  assert.equal(f.trace.includes('target-location'), true)
  assert.equal(f.trace.includes('run-cost'), false)
})

test('owned61 changed LOW or HIGH pops after one cost and copies post-cost counter without retargeting LOCATION', () => {
  for (const moved of [point(11, 10), point(10, 11)]) {
    const f = fixture(),
      input = parentAnd61(f)
    input.frames[1].target = point(10, 10)
    f.owned.target = moved
    const r = step(f, input)
    assert.equal(r.state.process.control, 0x30000000)
    assert.deepEqual(r.state.frames[1].target, point(10, 10))
    assert.deepEqual(r.state.frames[1].objectTarget, item)
    assert.equal(r.state.path.flags, 1)
    assert.equal(r.state.frames[1].runCounter, 5)
    assert.equal(r.state.frames[0].runCounter, 5)
    assert.equal(f.trace.filter(row => row === 'run-cost').length, 1)
  }
})

test('owned61 path8 suffix retains ordinary-mode interrupt behavior independently of target getter', () => {
  const f = fixture(),
    input = parentAnd61(f)
  input.path.flags = 8
  input.frames[1].objectTarget = null
  input.flags = 0x31
  const r = step(f, input)
  assert.equal(r.state.flags, 3)
  assert.equal(r.state.path.flags, 9)
  assert.equal(r.state.process.phase, 'cancel-events')
  assert.equal(f.trace.includes('target-location'), false)
  assert.equal(f.trace.includes('run-cost'), true)
})

test('owned61 row9 calls cost4 after either controlled-handle predicate and both result edges POP rather than terminate', () => {
  for (const controlled of [0, 1])
    for (const result of [0, 1]) {
      const f = fixture()
      f.options.controlled = controlled
      f.options.cost4 = result
      const input = parentAnd61(f, 9),
        r = step(f, input)
      assert.equal(r.state.process.control, 0x30000000)
      assert.deepEqual(f.trace.slice(-2), ['controlled-slot-actor', 'cost4'])
      let state = r.state
      for (let n = 0; n < 4 && state.frames.length > 1; n++) state = step(f, state).state
      assert.deepEqual(
        state.frames.map((row: any) => row.goal),
        [15],
      )
      assert.equal(f.trace.includes('free'), false)
    }
})

test('owned pickup rows refuse omitted payload and missing resolver without changing legacy movement requirements', () => {
  const f = fixture(),
    input = f.state()
  delete input.frames[0].objectTarget
  assert.throws(() => step(f, input), /explicit live object-target payload/)
  const actual = f.state(),
    saved = structuredClone(actual)
  delete f.host.pickup
  assert.throws(() => step(f, actual), /resolveArguments/)
  assert.deepEqual(actual, saved)
  const legacy = f.state(7)
  delete legacy.frames[0].objectTarget
  legacy.frames[0].target = { ...f.owned.location }
  assert.doesNotThrow(() => step(f, legacy))
})

test('owned row argument mismatch and promised null LOCATION errors reject before physical effect', () => {
  const f = fixture(),
    original = f.host.pickup.resolveArguments,
    input = f.state(16),
    saved = structuredClone(input)
  f.host.pickup.resolveArguments = (c: any, row: any) => ({
    ...original(c, row),
    second: { kind: 'object', value: point(99, 1) },
  })
  assert.throws(() => step(f, input), /resolved target differs/)
  assert.equal(f.owned.effectCalls, 0)
  assert.deepEqual(input, saved)
  f.host.pickup.resolveArguments = (c: any, row: any) => ({
    ...original(c, row),
    first: { kind: 'location', value: point(1, 0) },
  })
  assert.throws(() => step(f, f.state(15, 5)), /selector21 is literal null LOCATION/)
})

test('owned target and effect faults preserve exact error and immutable input with honest retry', () => {
  const f = fixture(),
    input = parentAnd61(f),
    saved = structuredClone(input),
    fault = Error('owned target read fault')
  f.options.targetFault = fault
  assert.throws(
    () => step(f, input),
    (error: unknown) => error === fault,
  )
  assert.deepEqual(input, saved)
  f.options.targetFault = null
  assert.doesNotThrow(() => step(f, input))
  const effect = f.state(16),
    before = structuredClone(f.owned),
    error = Error('owned native effect fault')
  f.options.effectFault = error
  assert.throws(
    () => step(f, effect),
    (value: unknown) => value === error,
  )
  assert.deepEqual(f.owned, before)
  f.options.effectFault = null
  assert.equal(step(f, effect).operation, '0042A9B0')
})

test('owned dormant20 and reached blocker14 child owners remain explicit refusals', () => {
  const f = fixture(),
    dormant = step(f, f.state(15, 5)).state
  assert.throws(() => step(f, dormant), /required exceptional subgoal 14/)
  f.options.interaction = 1
  const door = parentAnd61(f, 10)
  door.frames[1].blocker = 'owned:door'
  const leaf = step(f, door).state
  assert.throws(() => step(f, leaf), /required exceptional subgoal e/)
})
test('owned resolver and near effect finalART leaves receive the same actual context object', () => {
  for (const [goal, index, name] of [
    [8, 0, 'near'],
    [16, 0, 'effect'],
    [16, 1, 'finalize'],
  ] as const) {
    const f = fixture()
    step(f, f.state(goal, index))
    const row = f.trace.find(value => Array.isArray(value) && value[0] === 'same-context' && value[1] === name)
    assert.ok(row)
    assert.equal(row[2], true, 'resolver/leaf context identity for ' + name)
  }
})

// These are explicitly pure common-frame fixtures. Their owned numeric frames
// grant no Source item, Queue capability, World event or action-point profile.
test('owned61 row9 preserves predicate-first and debit faults including undefined before honest retry', () => {
  for (const stage of ['predicate', 'debit'])
    for (const controlled of [0, 1])
      for (const fault of [undefined, Error('owned row9 cost fault')]) {
        const f = fixture(),
          input = parentAnd61(f, 9),
          saved = structuredClone(input),
          before = structuredClone(f.owned),
          predicate = f.host.pickup.isControlledSlotActor,
          debit = f.host.pickup.debitPop4
        f.options.controlled = controlled
        if (stage === 'predicate')
          f.host.pickup.isControlledSlotActor = () => {
            f.trace.push('controlled-slot-actor')
            throw fault
          }
        else
          f.host.pickup.debitPop4 = () => {
            f.trace.push('cost4')
            throw fault
          }
        let caught = false,
          observed: unknown
        try {
          step(f, input)
        } catch (error) {
          caught = true
          observed = error
        }
        assert.equal(caught, true)
        assert.equal(observed === fault, true, 'pure native leaf fault identity, including thrown undefined')
        assert.deepEqual(input, saved)
        assert.deepEqual(f.owned, before)
        assert.deepEqual(
          f.trace.filter(row => row === 'controlled-slot-actor' || row === 'cost4'),
          stage === 'predicate' ? ['controlled-slot-actor'] : ['controlled-slot-actor', 'cost4'],
        )
        f.host.pickup.isControlledSlotActor = predicate
        f.host.pickup.debitPop4 = debit
        f.trace.length = 0
        const retry = step(f, input)
        assert.equal(retry.operation, '00433270')
        assert.equal(retry.state.process.control, 0x30000000)
        assert.deepEqual(f.trace.slice(-2), ['controlled-slot-actor', 'cost4'])
        assert.deepEqual(input, saved)
      }
})

export type {}
