// SPDX-License-Identifier: GPL-3.0-or-later
// Pure owned queue/ART/path ports only. No Source registry, collision permission,
// byte-source initialization proof, timer/service or public RunTo admission.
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
        contents: [
          "export * from './server/authority/OriginalQueuedRun'",
          "export * from './server/authority/OriginalActorRotation'",
          "export * from './server/authority/OriginalGreedyPath'",
          "export {default as OriginalAnimationScheduler} from './server/authority/OriginalAnimationScheduler'",
          "export * from './server/authority/OriginalAnimationScheduler'",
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
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
type State = import('../src/server/authority/OriginalQueuedRun').OriginalQueuedRunState
type Context = import('../src/server/authority/OriginalQueuedRun').OriginalRunContext
const native = (low: number, high: number) => ({ low, high })
const deltas = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
  [1, 0],
  [1, -1],
  [0, -1],
] as const
function explicitPath() {
  return {
    flags: 1,
    directions: [7, 6, 5, 4, 3, 2, 1, 0],
    index: 0,
    count: 0,
    ownerDepth: -1,
    from: native(40, 40),
    target: native(40, 40),
    maximumSteps: 0,
    maximumLimit: 8,
    capacity: 8,
  }
}
function frame(goal = 0x37, target = native(42, 40)) {
  return { goal, target, opaque7: 3, blocker: null, rotation: 5, word: 0, originalWord: 0, runCounter: 0 }
}
function fixture() {
  const events: any[] = [],
    physical = { location: native(40, 40), word: 0x20000000, frame: 0, offset: [0, 0], freed: false },
    options = {
      admit: 1,
      priority: 1,
      encumbrance: 0,
      mode: 0,
      interruptMode: 0,
      nextInterrupt: 0,
      scenery: 0,
      blocker: null as string | null,
      classification: 0,
      interaction: 0,
      rawCleanup: 0,
      failUpdate: false,
    },
    host: any = {
      guard<T>(body: () => T): T {
        const old = structuredClone(physical),
          length = events.length
        try {
          return body()
        } catch (e) {
          Object.assign(physical, old)
          events.length = length
          throw e
        }
      },
      validateActor(id: string) {
        assert.equal(id, 'owned:npc')
      },
      admitRun() {
        events.push('admit')
        return options.admit
      },
      interruptPriority(id: string, p: number, s: number, f: number) {
        events.push(['priority', p, s, f])
        return options.priority
      },
      executionFlags() {
        return 0
      },
      mode() {
        return options.mode
      },
      rawCleanupMode() {
        return options.rawCleanup
      },
      rawInterruptMode() {
        events.push('interrupt-mode')
        return options.interruptMode
      },
      encumbrance() {
        events.push('encumbrance')
        return options.encumbrance
      },
      location() {
        events.push('location')
        return { ...physical.location }
      },
      prone() {
        return 0
      },
      concealedNonPc() {
        return 0
      },
      isPc() {
        return 0
      },
      rotation() {
        return (physical.word >>> 11) & 7
      },
      routeLimit(c: Context) {
        c.state.path.maximumSteps = 8
        events.push('limit')
        return 8
      },
      pathFlags(id: string, flags: number, second: number) {
        assert.equal(second, 1)
        events.push(['path-flags', flags])
        return flags
      },
      findRoute(id: string, from: any, target: any, flags: number, maximum: number) {
        events.push(['route', flags, from, target])
        return api.findOriginalGreedyPath(
          {
            actor: { low: 1, high: 0 },
            from: [from.low, from.high],
            target: [target.low, target.high],
            flags,
            maximumSteps: maximum,
          },
          {
            collisionFlags() {
              return 0
            },
            directionToward(a: number[], b: number[]) {
              return deltas.findIndex(([lo, hi]) => lo === Math.sign(b[0] - a[0]) && hi === Math.sign(b[1] - a[1]))
            },
            adjacent(a: number[], d: number) {
              return [a[0] + deltas[d]![0], a[1] + deltas[d]![1]]
            },
            terrainBlocked() {
              return 0
            },
            collision() {
              return { blocked: 0, softPenalty: 0 }
            },
            restrictionObject() {
              return { low: 0, high: 0 }
            },
            objectRestricts() {
              throw Error('unreached restriction')
            },
            specialRestriction() {
              return { low: 0, high: 0 }
            },
          },
        )
      },
      stopAction() {
        events.push('stop')
      },
      rotate(c: Context, cleanup: boolean) {
        events.push([cleanup ? 'rotation-cleanup' : 'rotate', c.frame.goal, c.frame.rotation, physical.frame])
        const ports = {
          guard: <T,>(body: () => T) => body(),
          spellFlags: () => 0,
          objectType: () => 16,
          critterFlags: () => 0,
          currentAid: () => physical.word,
          combatMode: () => 0,
          isActiveActor: () => true,
          rotationMode: () => 0,
          withRotation: (raw: number, d: number) => ((raw & 0xffffc7ff) | (d << 11)) >>> 0,
          validateArt: () => 0,
          setCurrentAid(id: string, raw: number) {
            physical.word = raw
          },
          storeGoalAid(raw: number) {
            c.frame.word = raw
          },
        }
        return (cleanup ? api.cleanupOriginalActorRotation : api.stepOriginalActorRotation)(
          ports,
          c.state.actorId,
          c.frame.rotation,
        ).nativeReturn
      },
      nextTileInterrupt() {
        events.push('next-tile')
        return options.nextInterrupt
      },
      sceneryContext() {
        return { matched: options.scenery, target: options.blocker }
      },
      classifyBlocker() {
        return { target: options.blocker, classification: options.classification }
      },
      blockerInteractable() {
        return options.interaction
      },
      interactionAllowed() {
        return options.interaction
      },
      moveBegin(c: Context) {
        events.push(['begin', c.state.path.index])
        if ((c.state.flags & 0x20) !== 0) {
          c.state.flags |= 0x10
          return 1
        }
        c.frame.originalWord = physical.word
        physical.word = ((physical.word & ~0x180) | 0x100) >>> 0
        c.state.flags |= 0x30
        c.state.path.index = 0
        c.state.path.flags &= ~3
        c.state.frameIntervalMs = 10
        return 1
      },
      moveUpdate(c: Context) {
        events.push(['update', c.state.path.index])
        const d = c.state.path.directions[c.state.path.index]!,
          v = deltas[d]!
        physical.location = native(physical.location.low + v[0], physical.location.high + v[1])
        physical.frame++
        c.state.path.index++
        if (options.failUpdate) throw Error('owned late physical failure')
        if (c.state.path.index >= c.state.path.count) {
          physical.word = c.frame.originalWord!
          physical.frame = 0
          physical.offset = [0, 0]
          c.state.flags &= ~0x30
          return 0
        }
        c.state.flags &= ~0x10
        return 1
      },
      runCost(c: Context) {
        events.push('cost')
        c.frame.runCounter++
        return 1
      },
      discardedStandWord() {
        events.push('discarded-stand')
      },
      cleanupRoot(c: Context) {
        events.push(['root-cleanup', c.frame.goal, c.frame.opaque7])
        if ((c.state.flags & 0x8000) === 0 && options.rawCleanup === 0) {
          physical.word &= ~0x180
          physical.frame = 0
          physical.offset = [0, 0]
        }
        return 1
      },
      defaultDelayMs() {
        events.push('default-delay')
        return 17
      },
      randomDelayMs(a: number, b: number) {
        assert.deepEqual([a, b], [0, 300])
        events.push('rng')
        return 13
      },
      goalAdded(c: Context) {
        events.push(['add', c.frame.goal, c.depth])
      },
      goalRemoved(c: Context) {
        events.push(['remove', c.frame.goal, c.depth])
      },
      cancelAnimationEvents() {
        events.push('cancel-type1')
      },
      freeSlot() {
        events.push('free')
        physical.freed = true
      },
      afterInterrupt() {
        events.push('post-interrupt')
      },
      budgetInterrupt() {
        events.push('budget-stop')
      },
    }
  return {
    events,
    physical,
    options,
    host,
    state: api.createOriginalQueuedRunState('owned:npc', explicitPath(), 10, null) as State,
  }
}
function mutable(s: State): State {
  return structuredClone(s)
}
function at(goal: number, stateIndex = 0): State {
  const f = fixture(),
    s = mutable(f.state)
  s.active = true
  s.flags = 1
  s.frames = [frame(goal) as any]
  s.currentState = stateIndex
  s.dueAnimationMs = 0
  return s
}
function process(
  f: ReturnType<typeof fixture>,
  input: State,
  clock = input.dueAnimationMs,
  base: 'current' | 'previous-event' = 'current',
) {
  let state = input
  const operations: (string | null)[] = []
  for (let n = 0; n < 1500; n++) {
    const result = api.stepOriginalQueuedRun(state, clock, base, f.host)
    state = result.state
    operations.push(result.operation)
    if (result.status !== 'continued') return { state, operations, status: result.status }
  }
  throw Error('owned continuation bound')
}

test('native Source axis bridge swaps low/high and leaves the eight AID directions unchanged', () => {
  assert.deepEqual(api.originalRunPointFromSource([93, 27]), native(27, 93))
  assert.deepEqual(api.originalRunPointToSource(native(27, 93)), [93, 27])
  assert.deepEqual(api.ORIGINAL_RUN_NATIVE_DIRECTION_DELTAS, deltas)
  assert.deepEqual(api.ORIGINAL_QUEUED_RUN_GOALS, [5, 6, 7, 8, 15, 16, 0x35, 0x37, 0x3d])
  assert.throws(
    () => api.createOriginalQueuedRunState('owned:npc', { ...explicitPath(), capacity: 0 }, 10, null),
    /explicit path capacity/,
  )
})

test('fresh request uses priority2 and exact+5 while equal/changed requests preserve run history and copied children', () => {
  const f = fixture()
  assert.equal(f.state.active, false)
  assert.equal(f.state.flags, 0, 'inactive constructor has no acquired slot bit')
  f.options.encumbrance = 4
  const r = api.requestOriginalQueuedRun(f.state, native(42, 40), 3, 100, f.host)
  assert.equal(r.accepted, true)
  assert.equal(r.state.dueAnimationMs, 105)
  assert.equal(r.state.flags & 0x40, 0)
  assert.deepEqual(f.events.slice(0, 3), ['admit', ['priority', 2, 0, 1], ['add', 0x37, 0]])
  const s = mutable(r.state)
  s.flags |= 0x40
  s.frames.push(frame(5, native(41, 40)) as any)
  f.events.length = 0
  const same = api.requestOriginalQueuedRun(s, native(42, 40), 99, 101, f.host).state
  assert.equal(same.frames[0].opaque7, 3)
  assert.equal(f.events.includes('encumbrance'), false)
  assert.equal(same.path.flags, s.path.flags)
  const changed = api.requestOriginalQueuedRun(s, native(43, 40), 99, 102, f.host).state
  assert.deepEqual(
    changed.frames.map((x: any) => x.target),
    [native(43, 40), native(41, 40)],
  )
  assert.equal(changed.path.flags, s.path.flags | 4)
  assert.equal(changed.dueAnimationMs, 105)
  f.options.admit = 0
  assert.equal(api.requestOriginalQueuedRun(f.state, native(42, 40), 3, 0, f.host).accepted, false)
  f.options.admit = 1
  f.options.priority = 0
  assert.equal(api.requestOriginalQueuedRun(f.state, native(42, 40), 3, 0, f.host).accepted, false)
})

test('real numeric greedy and rotation kernels drive37→35→5 to two actual owned steps and root Stand cleanup', () => {
  const f = fixture()
  let state = api.requestOriginalQueuedRun(f.state, native(42, 40), 3, 0, f.host).state
  const all: string[] = []
  for (let n = 0; n < 20 && state.active; n++) {
    const result = process(f, state)
    state = result.state
    all.push(...result.operations.filter((v): v is string => v !== null))
  }
  assert.equal(state.active, false)
  assert.deepEqual(f.physical.location, native(42, 40))
  assert.equal(f.physical.frame, 0)
  assert.equal(f.physical.word & 0x180, 0)
  assert.equal(f.physical.freed, true)
  assert.equal(f.events.filter(x => Array.isArray(x) && x[0] === 'update').length, 2)
  assert.equal(
    f.events.filter(x => Array.isArray(x) && x[0] === 'rotate').length,
    4,
    'three octants, then final no-change callback',
  )
  assert.ok(
    all.includes('00427730') && all.includes('0042C440') && all.includes('004305D0') && all.includes('0042B090'),
  )
  assert.deepEqual(f.events.slice(-3), ['cancel-type1', 'free', 'post-interrupt'])
  assert.equal(state.frames.length, 0)
  assert.equal(Object.isFrozen(state) && Object.isFrozen(state.path.directions), true)
})

test('rotation resumption preserves the accepted event clock,30→240 delay, final equal entry and prior-due base', () => {
  const f = fixture()
  let s = at(0x35)
  s.frames[0]!.rotation = 2
  s.frames[0]!.originalWord = 0
  s.dueAnimationMs = 20
  let r = process(f, s, 100, 'previous-event')
  assert.equal(r.state.dueAnimationMs, 260)
  assert.equal((f.physical.word >>> 11) & 7, 1)
  const start = api.stepOriginalQueuedRun(r.state, 260, 'previous-event', f.host)
  assert.equal(start.operation, '0042C440')
  assert.throws(() => api.stepOriginalQueuedRun(start.state, 261, 'previous-event', f.host), /same process clock/)
  r = process(f, start.state, 260, 'previous-event')
  assert.equal(r.state.dueAnimationMs, 500)
  assert.equal((f.physical.word >>> 11) & 7, 2)
  r = process(f, r.state, 500, 'previous-event')
  assert.equal(r.status, 'ended')
  assert.equal(f.events.filter(x => Array.isArray(x) && x[0] === 'rotate').length, 3)
  const paused = at(0x37)
  paused.flags |= 0x10000
  const noCallbacks = process(f, paused, 0)
  assert.equal(noCallbacks.state.dueAnimationMs, 800)
  assert.deepEqual(noCallbacks.operations, ['schedule'])
})

test('route0 failure retains its partial writes then fallback1 succeeds;4000 skips only first attempt', () => {
  const f = fixture()
  f.host.findRoute = (id: string, from: any, to: any, flags: number) => {
    f.events.push(['attempt', flags])
    return flags === 0 ? { count: 0, writtenDirections: [2, 3, 4] } : { count: 1, writtenDirections: [5, 6] }
  }
  const s = at(0x37, 5)
  const r = api.stepOriginalQueuedRun(s, 0, 'current', f.host)
  assert.equal(r.operation, '00427730')
  assert.deepEqual(r.state.path.directions.slice(0, 4), [5, 6, 4, 4])
  assert.equal(r.state.path.count, 1)
  assert.equal(r.state.path.index, 0)
  assert.equal(r.state.path.flags & 3, 0)
  assert.deepEqual(
    f.events.filter(x => Array.isArray(x) && x[0] === 'attempt'),
    [
      ['attempt', 0],
      ['attempt', 1],
    ],
  )
  f.events.length = 0
  const skip = mutable(s)
  skip.flags |= 0x4000
  api.stepOriginalQueuedRun(skip, 0, 'current', f.host)
  assert.deepEqual(
    f.events.filter(x => Array.isArray(x) && x[0] === 'attempt'),
    [['attempt', 1]],
  )
  f.host.pathFlags = () => null
  const old = native(7, 8)
  skip.path.from = old
  const failed = api.stepOriginalQueuedRun(skip, 0, 'current', f.host).state
  assert.deepEqual(failed.path.from, old)
  assert.equal(failed.path.count, 0)
})

test('path invalidation/cost copies child run counter before pop; discarded Stand never installs a word', () => {
  const f = fixture(),
    s = at(5, 4)
  s.frames.unshift(frame(0x37) as any)
  s.path.flags = 4
  s.path.ownerDepth = 0
  s.frames[1]!.runCounter = 9
  f.physical.word = 0x100
  const first = api.stepOriginalQueuedRun(s, 0, 'current', f.host)
  assert.equal(first.state.frames[0].runCounter, 10)
  assert.equal(first.state.path.flags, 1)
  let r = api.stepOriginalQueuedRun(first.state, 0, 'current', f.host)
  assert.equal(r.state.process.phase, 'pop-cleanup')
  r = api.stepOriginalQueuedRun(r.state, 0, 'current', f.host)
  assert.equal(r.operation, '00430F20')
  assert.equal(f.physical.word, 0x100)
  assert.ok(f.events.includes('discarded-stand'))
  r = api.stepOriginalQueuedRun(r.state, 0, 'current', f.host)
  assert.equal(r.state.frames.length, 1)
  assert.equal(r.state.path.maximumSteps, 0)
  assert.equal(r.state.flags & 0x83c, 0)
})

test('goal6 raw1000 is8000 and then terminates all goals with ordered forward/current-top and reverse sweeps', () => {
  const f = fixture(),
    s = at(0x37, 7),
    initial = process(f, s)
  assert.equal(initial.state.dueAnimationMs, 8000)
  assert.deepEqual(
    initial.state.frames.map((x: any) => x.goal),
    [0x37, 6],
  )
  f.events.length = 0
  const r = process(f, initial.state)
  assert.equal(r.status, 'ended')
  const root = f.events.filter(x => Array.isArray(x) && x[0] === 'root-cleanup')
  assert.deepEqual(
    root,
    [
      ['root-cleanup', 6, 3],
      ['root-cleanup', 6, 3],
    ],
    'both sweeps use current-top operands, root template is selected separately',
  )
  assert.equal(r.state.path.flags & 1, 1)
  assert.equal(r.state.path.ownerDepth, -1)
  assert.equal(f.events.filter(x => x === 'cancel-type1').length, 1)
  assert.equal(f.events.filter(x => x === 'post-interrupt').length, 1, 'normal flag2 tail invokes4B4320 exactly once')
})

test('native −2 interval, −4 RNG and default delay remain lazy; budget100 survives every continuation', () => {
  const f = fixture(),
    s = at(5, 2)
  s.path.flags = 0
  s.path.count = 2
  s.path.directions = [5, 5]
  s.flags |= 0x30
  const dynamic = process(f, s)
  assert.equal(dynamic.state.dueAnimationMs, 80)
  assert.equal(f.events.includes('rng'), false)
  // Isolate the reached−4 edge without claiming a particular world interruption.
  const rng = at(5, 1)
  f.options.nextInterrupt = 1
  let r = api.stepOriginalQueuedRun(rng, 0, 'current', f.host)
  assert.equal(r.state.process.delay, 0xfffffffc)
  r = api.stepOriginalQueuedRun(r.state, 0, 'current', f.host)
  r = api.stepOriginalQueuedRun(r.state, 0, 'current', f.host)
  assert.equal(r.state.dueAnimationMs, 104)
  assert.equal(f.events.filter(x => x === 'rng').length, 1)
  const budget = at(0x37)
  budget.process = {
    origin: 'event',
    phase: 'callback',
    callbacks: 100,
    animationMs: 0,
    eventMs: 0,
    scheduleBase: 'current',
    control: 0,
    delay: 0,
    yielding: false,
    cleanupIndex: 0,
    reverseChecked: false,
  }
  f.events.length = 0
  const stopped = process(f, budget)
  assert.equal(stopped.status, 'ended')
  assert.equal(stopped.operations[0], 'budget-interrupt')
  assert.equal(stopped.operations.includes('0042B940'), false)
  assert.equal(f.events[0], 'budget-stop')
  assert.equal(f.events.includes('post-interrupt'), false)
  assert.equal(f.events.at(-1), 'free')
})

test('explicit interruption cancels before reverse cleanup; unavailable branches and late physical faults preserve input', () => {
  const f = fixture(),
    s = at(0x37)
  s.frames.push(frame(0x35) as any)
  s.frames.push(frame(5) as any)
  const interrupt = api.interruptOriginalQueuedRun(s, 7, f.host),
    r = process(f, interrupt, 7)
  assert.equal(r.status, 'ended')
  assert.deepEqual(f.events.slice(0, 2), ['interrupt-mode', 'cancel-type1'])
  assert.ok(f.events.indexOf('cancel-type1') < f.events.indexOf('discarded-stand'))
  assert.equal(f.events.includes('post-interrupt'), false, 'external bare44E2C0 returns after free')
  assert.equal(f.events.at(-1), 'free')
  const exceptional = at(0x37, 2)
  f.host.prone = () => 1
  const edge = api.stepOriginalQueuedRun(exceptional, 0, 'current', f.host)
  assert.throws(() => api.stepOriginalQueuedRun(edge.state, 0, 'current', f.host), /exceptional subgoal 3f/)
  assert.equal(edge.state.frames.length, 1)
  const move = at(5, 2)
  move.path.flags = 0
  move.path.count = 1
  move.path.directions = [5]
  const before = structuredClone(move),
    pose = structuredClone(f.physical)
  f.options.failUpdate = true
  assert.throws(() => api.stepOriginalQueuedRun(move, 0, 'current', f.host), /owned late physical failure/)
  assert.deepEqual(move, before)
  assert.deepEqual(f.physical, pose)
  f.options.failUpdate = false
  const good = api.stepOriginalQueuedRun(move, 0, 'current', f.host)
  assert.notDeepEqual(good.state, move)
  assert.deepEqual(f.physical.location, native(pose.location.low + 1, pose.location.high))
})

test('stack8 and asynchronous ports refuse before candidate publication', () => {
  const f = fixture(),
    s = at(0x37, 4)
  s.path.flags = 0
  s.frames = Array.from({ length: 8 }, () => frame(0x37) as any)
  const edge = api.stepOriginalQueuedRun(s, 0, 'current', f.host)
  assert.throws(() => api.stepOriginalQueuedRun(edge.state, 0, 'current', f.host), /stack capacity8/)
  assert.equal(edge.state.frames.length, 8)
  f.host.admitRun = () => Promise.resolve(1)
  assert.throws(() => api.requestOriginalQueuedRun(f.state, native(42, 40), 3, 0, f.host), /synchronously/)
  assert.equal(f.state.active, false)
})

test('900 child-forward and reverse cleanup sweeps retain current-top operands and capture mode before cancel', () => {
  const f = fixture(),
    s = at(5, 9)
  s.frames.unshift(frame(0x37) as any, frame(0x35) as any)
  s.path.ownerDepth = 2
  // Cancellation changes the public host mode; the native402CA0 result was
  // already captured, so the pending reverse sweep still uses its original0.
  f.host.cancelAnimationEvents = () => {
    f.events.push('cancel-type1')
    f.options.interruptMode = 1
  }
  const r = process(f, s)
  assert.equal(r.status, 'ended')
  const ordered = f.events.filter(
    x =>
      x === 'discarded-stand' ||
      x === 'interrupt-mode' ||
      x === 'cancel-type1' ||
      (Array.isArray(x) && (x[0] === 'rotation-cleanup' || x[0] === 'root-cleanup')),
  )
  assert.deepEqual(ordered, [
    ['rotation-cleanup', 5, 5, 0],
    'discarded-stand',
    ['root-cleanup', 5, 3],
    'interrupt-mode',
    'cancel-type1',
    'discarded-stand',
    ['rotation-cleanup', 5, 5, 0],
    ['root-cleanup', 5, 3],
  ])
  assert.equal(f.events.filter(x => x === 'interrupt-mode').length, 1)
  assert.equal(r.state.path.ownerDepth, -1)
  assert.equal(r.state.path.flags & 1, 1)
  const skip = fixture(),
    active = at(0x37)
  skip.options.interruptMode = 1
  skip.host.cancelAnimationEvents = () => {
    skip.events.push('cancel-type1')
    skip.options.interruptMode = 0
  }
  process(skip, api.interruptOriginalQueuedRun(active, 0, skip.host))
  assert.deepEqual(
    skip.events,
    ['interrupt-mode', 'cancel-type1', 'free'],
    'a captured nonzero mode skips cleanup even if cancellation later changes it',
  )
})

test('explicit ordinary mode0 admission rejects mode1 before request, continuation or cancellation effects', () => {
  const f = fixture(),
    s = at(0x37)
  f.options.mode = 1
  assert.throws(() => api.requestOriginalQueuedRun(f.state, native(42, 40), 3, 0, f.host), /ordinary mode0 profile/)
  assert.deepEqual(f.events, [])
  assert.throws(() => api.stepOriginalQueuedRun(s, 0, 'current', f.host), /ordinary mode0 profile/)
  assert.deepEqual(f.events, [])
  assert.throws(() => api.interruptOriginalQueuedRun(s, 0, f.host), /ordinary mode0 profile/)
  assert.deepEqual(f.events, [])
  assert.equal(s.process, null)
  assert.equal(s.active, true)
})

test('free publishes exact native reset before normal post-hook, preserves path history, and fresh reuse clears only maximumSteps', () => {
  const f = fixture(),
    s = at(5, 9)
  s.frames.unshift(frame(0x37) as any)
  s.flags = 0x41
  s.path.flags = 9
  s.path.index = 3
  s.path.count = 4
  s.path.maximumSteps = 5
  s.path.maximumLimit = 7
  s.path.ownerDepth = 0
  s.extraTarget = native(43, 41)
  const history = structuredClone(s.path)
  let current = s,
    free: any
  for (let n = 0; n < 40; n++) {
    const r = api.stepOriginalQueuedRun(current, 0, 'current', f.host)
    current = r.state
    if (r.operation === 'free-slot') {
      free = r
      break
    }
  }
  assert.ok(free)
  assert.equal(free.status, 'continued')
  assert.equal(current.active, false)
  assert.equal(current.flags, 0)
  assert.equal(current.path.flags, 1)
  assert.deepEqual(current.frames, [])
  assert.equal(current.process!.phase, 'post-interrupt')
  assert.equal(f.events.includes('post-interrupt'), false)
  assert.deepEqual(
    [
      current.path.index,
      current.path.count,
      current.path.maximumSteps,
      current.path.maximumLimit,
      current.path.capacity,
      current.path.directions,
    ],
    [history.index, history.count, history.maximumSteps, history.maximumLimit, history.capacity, history.directions],
  )
  assert.throws(
    () => api.requestOriginalQueuedRun(current, native(44, 40), 3, 0, f.host),
    /finish current native process/,
  )
  f.host.afterInterrupt = (actorId: string) => {
    assert.equal(actorId, 'owned:npc', 'actor identity is captured before native slot free')
    f.events.push('post-interrupt')
  }
  const done = api.stepOriginalQueuedRun(current, 0, 'current', f.host)
  assert.equal(done.status, 'ended')
  assert.equal(done.state.process, null)
  assert.equal(done.state.flags, 0)
  const reused = api.requestOriginalQueuedRun(done.state, native(44, 40), 3, 7, f.host).state
  assert.equal(reused.active, true)
  assert.equal(reused.dueAnimationMs, 12)
  assert.equal(reused.path.flags, 1)
  assert.equal(reused.path.ownerDepth, -1)
  assert.equal(reused.path.maximumSteps, 0, '44CCB0 resets CE0 on acquisition')
  assert.deepEqual(
    [reused.path.index, reused.path.count, reused.path.maximumLimit, reused.path.capacity, reused.path.directions],
    [history.index, history.count, history.maximumLimit, history.capacity, history.directions],
  )
  assert.equal(reused.flags, 0x41)
  assert.deepEqual(current.extraTarget, native(43, 41))
  assert.deepEqual(reused.extraTarget, native(43, 41), 'free and fresh acquisition do not clear native slot+28/2C')
})

test('native extra-target state is explicit, immutable on return and rolled back with a failed physical callback', () => {
  const f = fixture(),
    initial = api.createOriginalQueuedRunState('owned:npc', explicitPath(), 10, native(41, 41))
  assert.deepEqual(initial.extraTarget, native(41, 41))
  assert.equal(Object.isFrozen(initial.extraTarget), true)
  assert.throws(() => api.createOriginalQueuedRunState('owned:npc', explicitPath(), 10), /native packed point required/)
  const s = at(5, 2)
  s.path.flags = 0
  s.path.count = 2
  s.path.directions = [5, 5]
  s.extraTarget = native(41, 41)
  f.host.moveUpdate = (c: Context) => {
    c.state.extraTarget = native(42, 42)
    throw Error('owned extra-target failure')
  }
  assert.throws(() => api.stepOriginalQueuedRun(s, 0, 'current', f.host), /owned extra-target failure/)
  assert.deepEqual(s.extraTarget, native(41, 41))
  f.host.moveUpdate = (c: Context) => {
    c.state.extraTarget = null
    return 1
  }
  const next = api.stepOriginalQueuedRun(s, 0, 'current', f.host)
  assert.equal(next.state.extraTarget, null)
  assert.deepEqual(s.extraTarget, native(41, 41))
  const missing = mutable(s)
  delete (missing as any).extraTarget
  assert.throws(
    () => api.stepOriginalQueuedRun(missing, 0, 'current', f.host),
    /explicit native extra-target state required/,
  )
})

test('current-event termination retains accepted clock and callback budget until its existing kernel boundary', () => {
  // A genuine Source owner sets only bit2 for its selected current cell. These
  // owned states exercise the existing kernel contract, not World admission.
  const justTaken = fixture(),
    waiting = at(0x37)
  waiting.dueAnimationMs = 17
  const flagged = Object.freeze({ ...waiting, flags: (waiting.flags | 2) >>> 0 })
  assert.equal(flagged.process, null)
  assert.deepEqual(justTaken.events, [])
  const first = api.stepOriginalQueuedRun(flagged, 40, 'previous-event', justTaken.host)
  assert.equal(first.operation, '0042B940')
  assert.equal(first.state.process!.callbacks, 1)
  assert.deepEqual(
    [
      first.state.process!.origin,
      first.state.process!.animationMs,
      first.state.process!.eventMs,
      first.state.process!.scheduleBase,
    ],
    ['event', 40, 17, 'previous-event'],
  )
  const ended = process(justTaken, first.state, 40, 'previous-event')
  assert.equal(ended.status, 'ended')
  assert.equal(justTaken.events.filter(x => x === 'cancel-type1').length, 1)
  assert.equal(justTaken.events.filter(x => x === 'free').length, 1)
  assert.equal(justTaken.events.filter(x => x === 'post-interrupt').length, 1)
  assert.deepEqual(justTaken.physical.location, native(40, 40))
  const paused = fixture(),
    started = api.stepOriginalQueuedRun(at(0x37), 0, 'current', paused.host).state
  const sameProcess = Object.freeze({ ...started, flags: (started.flags | 2) >>> 0 })
  assert.equal(sameProcess.process === started.process, true, 'flagging current work retains its actual continuation')
  const resumed = process(paused, sameProcess, 0)
  assert.equal(resumed.status, 'ended')
  assert.equal(
    paused.events.filter(x => x === 'encumbrance').length,
    1,
    'termination does not restart the completed callback',
  )
  assert.equal(paused.events.filter(x => x === 'post-interrupt').length, 1)
  for (const used of [99, 100]) {
    const f = fixture(),
      current = at(0x37)
    current.process = {
      origin: 'event',
      phase: 'callback',
      callbacks: used,
      animationMs: 9,
      eventMs: 0,
      scheduleBase: 'current',
      control: 0,
      delay: 0,
      yielding: false,
      cleanupIndex: 0,
      reverseChecked: false,
    }
    const requested = Object.freeze({ ...current, flags: (current.flags | 2) >>> 0 })
    assert.equal(requested.process === current.process, true)
    assert.equal(requested.process!.callbacks, used)
    assert.throws(() => api.interruptOriginalQueuedRun(current, 9, f.host), /external interruption must arbitrate/)
    const done = process(f, requested, 9)
    assert.equal(done.status, 'ended')
    assert.equal(f.events.filter(x => x === 'cancel-type1').length, 1)
    assert.equal(f.events.filter(x => x === 'free').length, 1)
    assert.equal(
      f.events.filter(x => x === 'budget-stop').length,
      Number(used === 100),
      'flagging does not reset or evade the existing100-callback budget',
    )
    assert.equal(
      f.events.filter(x => x === 'post-interrupt').length,
      Number(used === 99),
      'event and budget-origin cleanup retain their distinct tails',
    )
  }
})

test('real common physical cells preserve separate Run scratch across spell occupancy and Run reallocation', () => {
  // Owned numeric Core+kernel composition. These real keys authorize Core
  // storage only; this fixture grants no Source actor, motion or Script role.
  const core = new api.OriginalAnimationScheduler(),
    p = api.beginOriginalAnimationScheduler(core),
    f = fixture()
  try {
    const first = p.allocate('run', 'owned:npc')
    assert.ok(first)
    assert.equal(p.cell(first).slot, 0)
    const history = structuredClone(p.readScratch(first))
    history.path.flags = 12
    history.path.directions[0] = 3
    history.path.directions[199] = 7
    history.path.index = 4
    history.path.count = 6
    history.path.ownerDepth = 2
    history.path.maximumSteps = 31
    history.path.maximumLimit = 91
    history.path.from = native(111, 222)
    history.path.target = native(333, 444)
    history.extraTarget = native(12, 13)
    history.frameIntervalMs = 37
    p.stageScratch(first, history)
    p.release(first)
    assert.throws(() => p.readScratch(first), /retired|abandoned/)
    const spell = p.allocate('spell', 'owned:pc')
    assert.ok(spell)
    assert.equal(p.cell(spell).slot, 0)
    assert.throws(() => p.stageScratch(spell, history), /Run\/Heal\/Attack.*path scratch/)
    const second = p.allocate('run', 'owned:npc')
    assert.ok(second)
    assert.equal(p.cell(second).slot, 1)
    let acquired = second
    const registrations: any[] = []
    f.host.acquireRunSlot = (id: string) => {
      assert.equal(id, 'owned:npc')
      f.events.push('acquire-physical')
      const v = p.readScratch(acquired)
      return api.createOriginalQueuedRunState(id, v.path, v.frameIntervalMs, v.extraTarget)
    }
    f.host.goalAdded = (c: Context) => {
      f.events.push('real-goal-add')
      registrations.push({
        path: structuredClone(c.state.path),
        extraTarget: c.state.extraTarget,
        frameIntervalMs: c.state.frameIntervalMs,
      })
    }
    const old = api.createOriginalQueuedRunState(
      'owned:npc',
      history.path,
      history.frameIntervalMs,
      history.extraTarget,
    )
    const fresh = api.requestOriginalQueuedRun(old, native(42, 40), 9, 100, f.host)
    assert.equal(fresh.accepted, true)
    assert.equal(fresh.state.path.directions.length, 200)
    assert.equal(
      fresh.state.path.directions.every((v: number) => v === 0),
      true,
      'slot1 uses its own cold bytes, not slot0 history',
    )
    assert.deepEqual(
      [
        fresh.state.path.index,
        fresh.state.path.count,
        fresh.state.path.maximumLimit,
        fresh.state.path.ownerDepth,
        fresh.state.path.maximumSteps,
      ],
      [0, 0, 0, -1, 0],
    )
    assert.equal(fresh.state.extraTarget, null)
    assert.equal(fresh.state.frameIntervalMs, 0)
    assert.deepEqual(f.events.slice(0, 4), ['admit', ['priority', 2, 0, 1], 'acquire-physical', 'real-goal-add'])
    assert.equal(
      registrations[0].path.directions.every((v: number) => v === 0),
      true,
      'real acquired scratch is present before GoalAdd',
    )
    p.stageScratch(second, {
      path: fresh.state.path,
      extraTarget: fresh.state.extraTarget,
      frameIntervalMs: fresh.state.frameIntervalMs,
    })
    p.release(second)
    p.release(spell)
    const reused = p.allocate('run', 'owned:npc')
    assert.ok(reused)
    assert.equal(p.cell(reused).slot, 0)
    acquired = reused
    const again = api.requestOriginalQueuedRun(
      api.createOriginalQueuedRunState('owned:npc', fresh.state.path, 0, null),
      native(44, 40),
      10,
      200,
      f.host,
    )
    assert.equal(again.accepted, true)
    assert.equal(again.state.dueAnimationMs, 205)
    assert.deepEqual(
      [
        again.state.path.flags,
        again.state.path.index,
        again.state.path.count,
        again.state.path.maximumLimit,
        again.state.path.directions[0],
        again.state.path.directions[199],
      ],
      [1, 4, 6, 91, 3, 7],
    )
    assert.deepEqual(
      [again.state.path.ownerDepth, again.state.path.maximumSteps],
      [-1, 0],
      'every lane allocation applies only the actual header/max reset',
    )
    assert.deepEqual(again.state.path.from, native(111, 222))
    assert.deepEqual(again.state.path.target, native(333, 444))
    assert.deepEqual(again.state.extraTarget, native(12, 13))
    assert.equal(again.state.frameIntervalMs, 37)
    p.stageScratch(reused, {
      path: again.state.path,
      extraTarget: again.state.extraTarget,
      frameIntervalMs: again.state.frameIntervalMs,
    })
    const staged = p.readScratch(reused)
    assert.equal(
      staged.path.directions === again.state.path.directions,
      false,
      'Core owns its own detached current scratch',
    )
    assert.equal(Object.isFrozen(staged.path.directions), true)
  } finally {
    p.discard()
    core.dispose()
  }
})

test('physical Run acquisition is lazy after admission and priority, refuses honestly and never runs for retarget', () => {
  const f = fixture(),
    input = structuredClone(f.state)
  let acquisitions = 0
  f.host.acquireRunSlot = () => {
    acquisitions++
    return null
  }
  f.options.admit = 0
  assert.equal(api.requestOriginalQueuedRun(f.state, native(42, 40), 3, 0, f.host).accepted, false)
  assert.equal(acquisitions, 0)
  f.options.admit = 1
  f.options.priority = 0
  assert.equal(api.requestOriginalQueuedRun(f.state, native(42, 40), 3, 0, f.host).accepted, false)
  assert.equal(acquisitions, 0)
  f.options.priority = 1
  f.events.length = 0
  const refused = api.requestOriginalQueuedRun(f.state, native(42, 40), 3, 0, f.host)
  assert.equal(refused.accepted, false)
  assert.equal(refused.state === f.state, true)
  assert.equal(acquisitions, 1)
  assert.deepEqual(f.events, ['admit', ['priority', 2, 0, 1]])
  const legacy = fixture(),
    active = api.requestOriginalQueuedRun(legacy.state, native(42, 40), 3, 0, legacy.host).state
  legacy.host.acquireRunSlot = () => {
    throw Error('retarget must retain its actual allocation')
  }
  const retarget = api.requestOriginalQueuedRun(active, native(43, 40), 99, 1, legacy.host)
  assert.equal(retarget.accepted, true)
  assert.equal(retarget.state.dueAnimationMs, 5)
  assert.equal(retarget.state.frames[0].opaque7, 3)
  assert.equal(retarget.state.path.flags, active.path.flags | 4)
  f.host.acquireRunSlot = () => ({ ...f.state, actorId: 'other' })
  assert.throws(() => api.requestOriginalQueuedRun(f.state, native(42, 40), 3, 0, f.host), /exact actor inactive/)
  f.host.acquireRunSlot = () => active
  assert.throws(() => api.requestOriginalQueuedRun(f.state, native(42, 40), 3, 0, f.host), /exact actor inactive/)
  f.host.acquireRunSlot = () => Promise.resolve(null)
  assert.throws(() => api.requestOriginalQueuedRun(f.state, native(42, 40), 3, 0, f.host), /synchronously/)
  f.host.acquireRunSlot = () => {
    throw Error('actual acquisition fault')
  }
  assert.throws(() => api.requestOriginalQueuedRun(f.state, native(42, 40), 3, 0, f.host), /actual acquisition fault/)
  assert.deepEqual(f.state, input, 'all refused/faulted acquisitions preserve the original inactive DTO')
})

test('physical scratch DTO validates exact200-byte storage and returns detached immutable values', () => {
  const cold = api.createOriginalRunColdScratch()
  assert.equal(Object.isFrozen(cold) && Object.isFrozen(cold.path) && Object.isFrozen(cold.path.directions), true)
  assert.deepEqual(
    [
      cold.path.flags,
      cold.path.capacity,
      cold.path.directions.length,
      cold.path.index,
      cold.path.count,
      cold.path.ownerDepth,
      cold.path.maximumSteps,
      cold.path.maximumLimit,
      cold.frameIntervalMs,
    ],
    [1, 200, 200, 0, 0, 0, 0, 0, 0],
  )
  assert.equal(
    cold.path.directions.every((v: number) => v === 0),
    true,
  )
  assert.equal(cold.extraTarget, null)
  const input = structuredClone(cold)
  input.path.directions[0] = -128
  input.path.directions[199] = 255
  input.path.maximumLimit = 200
  input.extraTarget = native(123, 456)
  input.frameIntervalMs = 0xffffffff
  const value = api.validateOriginalRunScratch(input)
  input.path.directions[0] = 7
  input.extraTarget.low = 999
  assert.equal(value.path.directions[0], -128)
  assert.equal(value.path.directions[199], 255)
  assert.deepEqual(value.extraTarget, native(123, 456))
  assert.equal(value.frameIntervalMs, 0xffffffff)
  for (const change of [
    (v: any) => {
      v.path.capacity = 8
      v.path.directions = v.path.directions.slice(0, 8)
    },
    (v: any) => {
      v.path.directions.pop()
    },
    (v: any) => {
      v.path.directions.push(0)
    },
    (v: any) => {
      v.path.directions[199] = 256
    },
    (v: any) => {
      v.path.index = 201
    },
    (v: any) => {
      v.path.ownerDepth = 8
    },
    (v: any) => {
      v.path.maximumSteps = 201
    },
    (v: any) => {
      delete v.extraTarget
    },
    (v: any) => {
      v.frameIntervalMs = -1
    },
  ]) {
    const bad = structuredClone(cold)
    change(bad)
    assert.throws(() => api.validateOriginalRunScratch(bad), /native|path|capacity|unsigned/)
  }
})

// Native goal7 foundation only: owned pure ports, no Source7 grant or checkpoint
// admission. The whole512-byte node and4341C0 constructor are PE-joined in the
// private source-npc-standpoint-native-assessment-attempt1/goal-tables.json.
test('fresh native7 lazily acquires exact physical scratch after priority2 without enabling running', () => {
  const f = fixture(),
    history = mutable(f.state)
  history.path.flags = 9
  history.path.index = 3
  history.path.count = 4
  history.path.maximumSteps = 7
  history.path.maximumLimit = 8
  history.path.ownerDepth = 2
  history.frameIntervalMs = 73
  history.extraTarget = native(39, 38)
  const before = structuredClone(history),
    input = structuredClone(f.state)
  f.host.encumbrance = () => {
    throw Error('goal7 must not call enable-running admission')
  }
  f.host.acquireRunSlot = (id: string) => {
    assert.equal(id, 'owned:npc')
    f.events.push('acquire')
    return history
  }
  const result = api.requestOriginalQueuedMoveNear(f.state, native(42, 40), 1, 100, f.host),
    s = result.state
  assert.equal(result.accepted, true)
  assert.deepEqual(f.events, ['admit', ['priority', 2, 0, 1], 'acquire', ['add', 7, 0]])
  assert.deepEqual([s.active, s.flags, s.currentState, s.dueAnimationMs], [true, 1, 0, 105])
  assert.deepEqual(s.frames, [
    {
      goal: 7,
      target: native(42, 40),
      opaque7: 1,
      blocker: null,
      rotation: -1,
      word: 0xffffffff,
      originalWord: 0xffffffff,
      runCounter: 0,
    },
  ])
  assert.deepEqual(
    [
      s.path.flags,
      s.path.index,
      s.path.count,
      s.path.maximumLimit,
      s.path.capacity,
      s.path.directions,
      s.extraTarget,
      s.frameIntervalMs,
    ],
    [
      before.path.flags,
      before.path.index,
      before.path.count,
      before.path.maximumLimit,
      before.path.capacity,
      before.path.directions,
      before.extraTarget,
      before.frameIntervalMs,
    ],
  )
  assert.deepEqual([s.path.maximumSteps, s.path.ownerDepth], [0, -1])
  assert.deepEqual(history, before)
  assert.deepEqual(f.state, input)
  assert.equal(Object.isFrozen(s.frames) && Object.isFrozen(s.path.directions), true)
})

test('native7 compatible7/55 equal and changed requests preserve root scalar children flags and deadline', () => {
  for (const goal of [7, 0x37]) {
    const f = fixture(),
      s = at(goal)
    s.flags = 0x41
    s.dueAnimationMs = 91
    s.frames[0]!.opaque7 = goal === 7 ? 1 : 3
    s.frames.push(frame(5, native(41, 40)) as any)
    const before = structuredClone(s)
    f.host.encumbrance = () => {
      throw Error('move-near never changes run mode')
    }
    f.host.interruptPriority = () => {
      throw Error('compatible request must not arbitrate or allocate')
    }
    f.host.acquireRunSlot = () => {
      throw Error('compatible request must not allocate')
    }
    const same = api.requestOriginalQueuedMoveNear(s, native(42, 40), 99, 105, f.host)
    assert.equal(same.accepted, true)
    assert.deepEqual(same.state, s)
    assert.deepEqual(f.events, ['admit'])
    f.events.length = 0
    const changed = api.requestOriginalQueuedMoveNear(s, native(43, 40), 99, 105, f.host).state
    assert.deepEqual(
      [changed.frames[0].goal, changed.frames[0].opaque7, changed.flags, changed.dueAnimationMs],
      [goal, before.frames[0]!.opaque7, 0x41, 91],
    )
    assert.deepEqual(
      changed.frames.map((row: any) => row.target),
      [native(43, 40), native(41, 40)],
    )
    assert.equal(changed.path.flags, before.path.flags | 4)
    assert.deepEqual(changed.frames[1], before.frames[1])
    assert.deepEqual(s, before)
    assert.deepEqual(f.events, ['admit'])
  }
})

test('native434400 can reuse compatible7 and enable its existing slot without changing its root or opaque scalar', () => {
  const f = fixture(),
    s = at(7)
  s.frames[0]!.opaque7 = 1
  s.dueAnimationMs = 91
  const result = api.requestOriginalQueuedRun(s, native(43, 40), 3, 100, f.host)
  assert.equal(result.accepted, true)
  assert.deepEqual(
    [result.state.frames[0].goal, result.state.frames[0].opaque7, result.state.flags, result.state.dueAnimationMs],
    [7, 1, 0x41, 91],
  )
  assert.deepEqual(result.state.frames[0].target, native(43, 40))
  assert.equal(result.state.path.flags, s.path.flags | 4)
  assert.deepEqual(f.events, ['admit', 'encumbrance'])
  assert.equal(s.flags, 1)
  f.events.length = 0
  const same = api.requestOriginalQueuedRun(result.state, native(43, 40), 99, 101, f.host)
  assert.deepEqual(same.state, result.state)
  assert.deepEqual(f.events, ['admit'])
})

test('exact native7 table executes7 to53 to5 with original controls and root cleanup but no42B940 row', () => {
  const f = fixture()
  let state = api.requestOriginalQueuedMoveNear(f.state, native(42, 40), 1, 0, f.host).state
  const operations: string[] = []
  for (let n = 0; n < 20 && state.active; n++) {
    assert.equal(state.flags & 0x40, 0)
    const result = process(f, state)
    state = result.state
    operations.push(...result.operations.filter((x): x is string => x !== null))
  }
  assert.equal(state.active, false)
  assert.deepEqual(f.physical.location, native(42, 40))
  assert.equal(f.physical.frame, 0)
  assert.equal(f.physical.freed, true)
  assert.equal(f.events.filter(x => Array.isArray(x) && x[0] === 'update').length, 2)
  assert.equal(operations.includes('0042B940'), false)
  assert.equal(
    operations.includes('00424D90') &&
      operations.includes('00427730') &&
      operations.includes('0042C440') &&
      operations.includes('004305D0') &&
      operations.includes('0042B090'),
    true,
  )
  assert.deepEqual(f.events.slice(-3), ['cancel-type1', 'free', 'post-interrupt'])
  assert.deepEqual(state.frames, [])
})

test('goal7 opaque1 is retained without inventing a within-one-tile completion clamp', () => {
  const f = fixture()
  f.physical.location = native(41, 40)
  let state = api.requestOriginalQueuedMoveNear(f.state, native(42, 40), 1, 0, f.host).state
  const first = api.stepOriginalQueuedRun(state, state.dueAnimationMs, 'current', f.host)
  assert.equal(first.operation, '00424D90')
  assert.equal(first.state.process.control, 2, 'adjacent unequal LOCATION follows the next native row')
  state = first.state
  for (let n = 0; n < 20 && state.active; n++) state = process(f, state).state
  assert.equal(state.active, false)
  assert.deepEqual(f.physical.location, native(42, 40))
  assert.equal(f.events.filter(x => Array.isArray(x) && x[0] === 'update').length, 1)
})

test('goal7 refuses unsupported3/4 and unfinished owners; failed admission priority or allocation never publishes a new root', () => {
  const f = fixture()
  let acquisitions = 0
  f.host.acquireRunSlot = () => {
    acquisitions++
    return f.state
  }
  f.options.admit = 0
  let refused = api.requestOriginalQueuedMoveNear(f.state, native(42, 40), 1, 0, f.host)
  assert.equal(refused.accepted, false)
  assert.equal(refused.state === f.state, true)
  assert.equal(acquisitions, 0)
  f.options.admit = 1
  f.options.priority = 0
  refused = api.requestOriginalQueuedMoveNear(f.state, native(42, 40), 1, 0, f.host)
  assert.equal(refused.accepted, false)
  assert.equal(refused.state === f.state, true)
  assert.equal(acquisitions, 0)
  f.options.priority = 1
  f.host.acquireRunSlot = () => {
    acquisitions++
    return null
  }
  refused = api.requestOriginalQueuedMoveNear(f.state, native(42, 40), 1, 0, f.host)
  assert.equal(refused.accepted, false)
  assert.equal(refused.state === f.state, true)
  assert.equal(acquisitions, 1)
  f.events.length = 0
  for (const goal of [3, 4]) {
    const unsupported = at(0x37) as any
    unsupported.frames[0].goal = goal
    assert.throws(
      () => api.requestOriginalQueuedMoveNear(unsupported, native(42, 40), 1, 0, f.host),
      /movement roots3\/4 are not implemented/,
    )
  }
  assert.deepEqual(f.events, [])
  const other = at(0x35)
  assert.throws(
    () => api.requestOriginalQueuedMoveNear(other, native(42, 40), 1, 0, f.host),
    /executable compatible root7\/55/,
  )
  const pending = at(7)
  pending.process = {
    origin: 'event',
    phase: 'control',
    callbacks: 1,
    animationMs: 0,
    eventMs: 0,
    scheduleBase: 'current',
    control: 2,
    delay: 0,
    yielding: false,
    cleanupIndex: 0,
    reverseChecked: false,
  }
  f.events.length = 0
  assert.throws(
    () => api.requestOriginalQueuedMoveNear(pending, native(42, 40), 1, 0, f.host),
    /finish current native process/,
  )
  assert.deepEqual(f.events, [])
  f.options.mode = 1
  assert.throws(
    () => api.requestOriginalQueuedMoveNear(f.state, native(42, 40), 1, 0, f.host),
    /ordinary mode0 profile/,
  )
  assert.deepEqual(f.events, [])
})

test('goal7 retains unavailable native branches and physical rollback while its exact pause row uses raw1000', () => {
  const f = fixture(),
    prone = at(7, 1)
  f.host.prone = () => 1
  const edge = api.stepOriginalQueuedRun(prone, 0, 'current', f.host)
  assert.throws(() => api.stepOriginalQueuedRun(edge.state, 0, 'current', f.host), /exceptional subgoal 3f/)
  assert.equal(prone.frames.length, 1)
  f.host.prone = () => 0
  const move = at(5, 2)
  move.frames.unshift(frame(7) as any)
  move.path.flags = 0
  move.path.count = 1
  move.path.directions = [5]
  move.flags |= 0x30
  const before = structuredClone(move),
    pose = structuredClone(f.physical)
  f.options.failUpdate = true
  assert.throws(() => api.stepOriginalQueuedRun(move, 0, 'current', f.host), /owned late physical failure/)
  assert.deepEqual(move, before)
  assert.deepEqual(f.physical, pose)
  f.options.failUpdate = false
  const retry = api.stepOriginalQueuedRun(move, 0, 'current', f.host)
  assert.equal(retry.operation, '004305D0')
  assert.deepEqual(f.physical.location, native(41, 40))
  const pause = fixture(),
    waiting = process(pause, at(7, 6))
  assert.equal(waiting.status, 'scheduled')
  assert.equal(waiting.state.dueAnimationMs, 8000)
  assert.deepEqual(
    waiting.state.frames.map((row: any) => row.goal),
    [7, 6],
  )
  assert.equal(waiting.state.flags & 0x40, 0)
  const ended = process(pause, waiting.state)
  assert.equal(ended.status, 'ended')
  assert.equal(ended.state.process, null)
  assert.equal(pause.events.filter(x => x === 'free').length, 1)
})

test('44E160 force-abort keeps8000 through reverse cleanup and never reads ordinary interrupt mode', () => {
  const f = fixture(),
    s = at(0x37)
  s.frames.push(frame(0x35) as any, frame(5) as any)
  const before = structuredClone(s)
  f.physical.word = 0x20000100
  f.physical.frame = 3
  f.physical.offset = [4, 5]
  f.host.rawInterruptMode = () => assert.fail('44E160 does not use the44E2C0 cleanup-mode gate')
  const interrupted = api.abortOriginalQueuedRun(s, 7, f.host)
  assert.equal(interrupted.flags, 0x8003)
  assert.equal(interrupted.process.origin, 'force-abort')
  assert.deepEqual(s, before)
  const r = process(f, interrupted, 7)
  assert.equal(r.status, 'ended')
  assert.equal(f.events[0], 'cancel-type1')
  assert.equal(f.events.includes('discarded-stand'), false)
  assert.equal(
    f.events.some(x => Array.isArray(x) && x[0] === 'rotation-cleanup'),
    true,
  )
  assert.equal(
    f.events.some(x => Array.isArray(x) && x[0] === 'root-cleanup'),
    true,
  )
  assert.equal(f.events.at(-1), 'free')
  assert.equal(f.events.includes('post-interrupt'), false)
  assert.equal(r.state.flags, 0)
  assert.equal(r.state.path.flags, 1)
  assert.equal(f.physical.frame, 3)
  assert.deepEqual(f.physical.offset, [4, 5])
  assert.equal(
    f.physical.word,
    0x20002900,
    'rotation cleanup still installs direction5; force-abort suppresses only the movement reset',
  )
})
test('44E160 force-abort preserves inactive input and refuses a noncurrent active process or mode1', () => {
  const f = fixture()
  assert.equal(api.abortOriginalQueuedRun(f.state, 3, f.host) === f.state, true)
  assert.deepEqual(f.events, [])
  const s = at(53),
    pending = api.stepOriginalQueuedRun(s, 0, 'current', f.host).state
  assert.ok(pending.process)
  assert.throws(() => api.abortOriginalQueuedRun(pending, 3, f.host), /active process/)
  f.options.mode = 1
  assert.throws(() => api.abortOriginalQueuedRun(s, 3, f.host), /mode0/)
})
