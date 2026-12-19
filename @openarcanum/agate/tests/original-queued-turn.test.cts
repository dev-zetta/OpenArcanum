// SPDX-License-Identifier: GPL-3.0-or-later
// Owned native request/ART ports and genuine ScriptEngine draft only. No Source
// actor, priority registry, native slot/event service or physical writer grant.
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
          "export {default as Engine} from './shared/scripting/ScriptEngine'",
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
const actor = 'owned:ordinary-turn',
  point = (low: number, high: number) => ({ low, high })
function fixture() {
  const events: any[] = [],
    physical = { word: 0x2a8f01db, location: [12, 34], offset: [4, -2], frame: 9 },
    options = {
      admit: 1,
      combat: 0,
      active: true,
      header: 0,
      secondHeader: 0,
      priority: 1,
      acquire: true,
      schedule: 1,
      rotationMode: 0,
      validation: 0,
      interruptMode: 0,
    },
    pathState = {
      flags: 9,
      directions: [7, 6, 5, 4, 3, 2, 1, 0],
      index: 3,
      count: 5,
      ownerDepth: 2,
      from: point(41, 42),
      target: point(43, 44),
      maximumSteps: 6,
      maximumLimit: 7,
      capacity: 8,
    },
    slot = api.createOriginalQueuedRunState(actor, pathState, 17, point(45, 46)) as State,
    request: any = {
      guard: <T,>(body: () => T) => body(),
      rotation(id: string) {
        assert.equal(id, actor)
        events.push('rotation')
        return (physical.word >>> 11) & 7
      },
      admitTurn() {
        events.push('admit')
        return options.admit
      },
      combatMode() {
        events.push('combat')
        return options.combat
      },
      isActiveActor() {
        events.push('active')
        return options.active
      },
      hasHeader8ZeroGoal(_id: string, capture: number) {
        events.push(['header8', capture])
        return capture ? options.secondHeader : options.header
      },
      interruptPriority(_id: string, priority: number, secondary: number, forced: number) {
        events.push(['priority', priority, secondary, forced])
        return options.priority
      },
      acquireTurnSlot() {
        events.push('acquire')
        return options.acquire ? slot : null
      },
      goalAdded(c: Context) {
        events.push(['add', c.frame.goal, c.depth])
      },
      scheduleTurn(c: Context, delay: number) {
        events.push(['schedule', delay, c.state.dueAnimationMs])
        return options.schedule
      },
    },
    step: any = {
      guard: <T,>(body: () => T) => body(),
      validateActor(id: string) {
        assert.equal(id, actor)
      },
      executionFlags() {
        return 0
      },
      mode() {
        return 0
      },
      rawInterruptMode() {
        events.push('interrupt-mode')
        return options.interruptMode
      },
      rotate(c: Context, cleanup: boolean) {
        events.push(cleanup ? 'cleanup' : 'rotate')
        const ports = {
          guard: <T,>(body: () => T) => body(),
          spellFlags: () => 0,
          objectType: () => 16,
          critterFlags: () => 0,
          currentAid: () => physical.word,
          combatMode: () => 0,
          isActiveActor: () => true,
          rotationMode: () => options.rotationMode,
          withRotation: (raw: number, d: number) => ((raw & 0xffffc7ff) | (d << 11)) >>> 0,
          validateArt: () => options.validation,
          setCurrentAid(_id: string, word: number) {
            physical.word = word
          },
          storeGoalAid(word: number) {
            c.frame.word = word
          },
        }
        return (cleanup ? api.cleanupOriginalActorRotation : api.stepOriginalActorRotation)(
          ports,
          actor,
          c.frame.rotation,
        ).nativeReturn
      },
      goalRemoved(c: Context) {
        events.push(['remove', c.frame.goal, c.depth])
      },
      cancelAnimationEvents() {
        events.push('cancel')
      },
      freeSlot() {
        events.push('free')
      },
      afterInterrupt() {
        events.push('post')
      },
      budgetInterrupt() {
        events.push('budget')
      },
    }
  return { events, physical, options, slot, request, step }
}
function process(
  f: ReturnType<typeof fixture>,
  input: State,
  clock = input.dueAnimationMs,
  base: 'current' | 'previous-event' = 'current',
) {
  let state = input
  const operations: (string | null)[] = []
  for (let i = 0; i < 40; i++) {
    const r = api.stepOriginalQueuedRun(state, clock, base, f.step)
    state = r.state
    operations.push(r.operation)
    if (r.status !== 'continued') return { state, status: r.status, operations }
  }
  throw Error('owned turn continuation bound')
}
function offered(f: ReturnType<typeof fixture>, target: number, now = 100) {
  return api.requestOriginalQueuedTurn(actor, target, now, f.request)
}

test('433440 no-op gates stay lazy and distinguish native success from an acquired turn', () => {
  const nil = api.requestOriginalQueuedTurn(null, 99, NaN, { guard: <T,>(body: () => T) => body() })
  assert.deepEqual(nil, { status: 'null-actor', nativeReturn: 0, registered: false, scheduled: false, state: null })
  const same = fixture(),
    rotation = (same.physical.word >>> 11) & 7
  assert.equal(offered(same, rotation, NaN).status, 'at-target')
  assert.deepEqual(same.events, ['rotation'])
  const target = (rotation + 3) & 7
  const denied = fixture()
  denied.options.admit = 0
  const a = offered(denied, target)
  assert.deepEqual([a.nativeReturn, a.registered, a.state], [1, false, null])
  assert.deepEqual(denied.events, ['rotation', 'admit'])
  const other = fixture()
  other.options.combat = 1
  other.options.active = false
  assert.equal(offered(other, target).status, 'other-combat-actor')
  assert.deepEqual(other.events, ['rotation', 'admit', 'combat', 'active'])
  const existing = fixture()
  existing.options.header = 1
  assert.equal(offered(existing, target).status, 'existing-header8-zero-goal')
  assert.deepEqual(existing.events, ['rotation', 'admit', 'combat', ['header8', 0]])
  const priority = fixture()
  priority.options.priority = 0
  const p = offered(priority, target)
  assert.deepEqual([p.status, p.nativeReturn, p.registered], ['priority-refused', 1, false])
  assert.deepEqual(priority.events, ['rotation', 'admit', 'combat', ['header8', 0], ['priority', 2, 0, 1]])
})
test('fresh registration preserves slot history and installs exact53 fields after both native goal observations', () => {
  const f = fixture(),
    before = structuredClone(f.slot),
    word = f.physical.word
  f.options.secondHeader = 1
  const r = offered(f, 4)
  assert.deepEqual([r.status, r.nativeReturn, r.registered, r.scheduled], ['scheduled', 1, true, true])
  assert.deepEqual(f.events, [
    'rotation',
    'admit',
    'combat',
    ['header8', 0],
    ['priority', 2, 0, 1],
    ['header8', 1],
    'acquire',
    ['add', 0x35, 0],
    ['schedule', 5, 105],
  ])
  assert.equal(f.physical.word, word, 'registration itself does not turn the actor')
  const s = r.state as State
  assert.deepEqual([s.active, s.flags, s.currentState, s.dueAnimationMs, s.process], [true, 1, 0, 105, null])
  assert.deepEqual(s.frames, [
    {
      goal: 0x35,
      target: point(0, 0),
      opaque7: -1,
      blocker: null,
      rotation: 4,
      word: 0xffffffff,
      originalWord: 0xffffffff,
      runCounter: 0,
    },
  ])
  assert.deepEqual(s.path, { ...before.path, ownerDepth: -1, maximumSteps: 0 })
  assert.deepEqual(s.extraTarget, before.extraTarget)
  assert.equal(s.frameIntervalMs, 17)
  assert.deepEqual(f.slot, before)
  assert.equal(Object.isFrozen(s) && Object.isFrozen(s.frames[0]) && Object.isFrozen(s.path.directions), true)
  const active = fixture()
  active.options.combat = 1
  assert.equal(offered(active, 4).scheduled, true)
  assert.ok(active.events.includes('active'), 'actual active-actor gate is read in combat')
})
test('standalone53 uses real rotation kernel at+5 then240ms boundaries and finishes only on a later equal-entry callback', () => {
  const f = fixture()
  f.physical.word = ((f.physical.word & 0xffffc7ff) | (0 << 11)) >>> 0
  const initialWord = f.physical.word,
    pose = structuredClone([f.physical.location, f.physical.offset, f.physical.frame])
  const request = offered(f, 3, 0)
  let state = request.state as State
  const early = api.stepOriginalQueuedRun(state, 4, 'current', f.step)
  assert.equal(early.status, 'not-due')
  assert.equal(f.physical.word, initialWord)
  for (const [due, rotation, next] of [
    [5, 1, 245],
    [245, 2, 485],
    [485, 3, 725],
  ]) {
    const r = process(f, state, due)
    state = r.state
    assert.equal(r.status, 'scheduled')
    assert.equal((f.physical.word >>> 11) & 7, rotation)
    assert.equal(state.dueAnimationMs, next)
    assert.deepEqual(r.operations, ['0042C440', null, 'schedule'])
  }
  const ended = process(f, state, 725)
  assert.equal(ended.status, 'ended')
  assert.equal(ended.state.active, false)
  assert.equal(ended.state.frames.length, 0)
  assert.equal(
    f.events.filter(x => x === 'rotate').length,
    4,
    'third octant still continues; fourth equal entry completes',
  )
  assert.deepEqual(f.events.slice(-3), ['cancel', 'free', 'post'])
  assert.deepEqual([f.physical.location, f.physical.offset, f.physical.frame], pose)
  assert.equal((f.physical.word & 0xffffc7ff) >>> 0, (initialWord & 0xffffc7ff) >>> 0)
  assert.equal(ended.operations.includes('00427730'), false, 'turning does not borrow RunTo route/Astar services')
})
test('ordinary half-turn direction and external42C650 cleanup retain the shared native interpreter', () => {
  const f = fixture()
  f.physical.word = ((f.physical.word & 0xffffc7ff) | (4 << 11)) >>> 0
  let s = offered(f, 0, 0).state as State
  s = process(f, s, 5).state
  assert.equal((f.physical.word >>> 11) & 7, 3, 'signed+4 chooses decrement')
  const interrupted = api.interruptOriginalQueuedRun(s, 6, f.step),
    ended = process(f, interrupted, 6)
  assert.equal(ended.status, 'ended')
  assert.equal(
    (f.physical.word >>> 11) & 7,
    0,
    'forced cleanup uses exact target, separately from ordinary timed turns',
  )
  assert.deepEqual(f.events.slice(-4), ['interrupt-mode', 'cancel', 'cleanup', 'free'])
  assert.equal(f.events.includes('post'), false, 'external44E2C0 has no normal event post tail')
})
test('native registration and scheduling failures are distinct; foreign or active scratch and async ports cannot publish', () => {
  const noSlot = fixture()
  noSlot.options.acquire = false
  const refused = offered(noSlot, 4)
  assert.deepEqual(
    [refused.status, refused.nativeReturn, refused.registered, refused.state],
    ['registration-refused', 0, false, null],
  )
  assert.equal(
    noSlot.events.some(x => Array.isArray(x) && x[0] === 'add'),
    false,
  )
  const noEvent = fixture()
  noEvent.options.schedule = 0
  const unscheduled = offered(noEvent, 4)
  assert.deepEqual(
    [
      unscheduled.status,
      unscheduled.nativeReturn,
      unscheduled.registered,
      unscheduled.scheduled,
      unscheduled.state.active,
    ],
    ['schedule-refused', 0, true, false, true],
  )
  assert.equal(noEvent.physical.word, noSlot.physical.word)
  for (const mutate of [
    (s: State) => {
      s.actorId = 'foreign'
    },
    (s: State) => {
      s.active = true
      s.flags = 1
    },
  ]) {
    const f = fixture(),
      scratch = structuredClone(f.slot)
    mutate(scratch)
    f.request.acquireTurnSlot = () => scratch
    assert.throws(() => offered(f, 4), /exact actor inactive slot/)
    assert.equal(
      f.events.some(x => Array.isArray(x) && x[0] === 'add'),
      false,
    )
  }
  for (const port of [
    'rotation',
    'admitTurn',
    'combatMode',
    'hasHeader8ZeroGoal',
    'interruptPriority',
    'acquireTurnSlot',
    'scheduleTurn',
  ]) {
    const f = fixture()
    f.request[port] = () => Promise.resolve(1)
    assert.throws(() => offered(f, 4), /synchronously/)
    assert.equal(f.slot.active, false)
  }
})
test('a real ScriptEngine draft stages turn acquisition and first octant, rolls back late failure and poisons caught port errors', () => {
  const f = fixture()
  f.physical.word = (f.physical.word & 0xffffc7ff) >>> 0
  const engine = new api.Engine({
    seed: 17,
    resolver: {
      contentIdentity: 'owned-queued-turn',
      resolve() {
        return undefined
      },
    },
    host: {
      getObject(id: string) {
        return { id, type: 'Npc' }
      },
      isOff() {
        return false
      },
      prepareObjectWrites() {
        return { apply() {}, rollback() {} }
      },
      prepareDialogues() {
        return { apply() {}, rollback() {} }
      },
      emitPresentation() {},
    },
  })
  let published: State | null = null
  const stage = (draft: any) => {
    const before = published,
      beforeWord = f.physical.word,
      beforeEvents = f.events.length
    const request = api.requestOriginalQueuedTurn(actor, 3, 0, {
      ...f.request,
      guard: <T,>(action: () => T) => draft.guard(action),
    })
    let candidateWord = beforeWord
    const ports = {
      ...f.step,
      guard: <T,>(action: () => T) => draft.guard(action),
      rotate(c: Context, cleanup: boolean) {
        assert.equal(cleanup, false)
        return api.stepOriginalActorRotation(
          {
            guard: <T,>(action: () => T) => draft.guard(action),
            spellFlags: () => 0,
            objectType: () => 16,
            critterFlags: () => 0,
            currentAid: () => candidateWord,
            combatMode: () => 0,
            isActiveActor: () => true,
            rotationMode: () => 0,
            withRotation: (raw: number, d: number) => ((raw & 0xffffc7ff) | (d << 11)) >>> 0,
            validateArt: () => 0,
            setCurrentAid(_id: string, word: number) {
              candidateWord = word
            },
            storeGoalAid(word: number) {
              c.frame.word = word
            },
          },
          actor,
          c.frame.rotation,
        ).nativeReturn
      },
    }
    const first = api.stepOriginalQueuedRun(request.state, 5, 'current', ports)
    draft.enlist({
      apply() {
        published = first.state
        f.physical.word = candidateWord
      },
      rollback() {
        published = before
        f.physical.word = beforeWord
      },
      discard() {
        f.events.length = beforeEvents
      },
    })
  }
  const word = f.physical.word,
    failed = engine.prepareDraft((draft: any) => {
      stage(draft)
      draft.enlist({
        apply() {
          throw Error('late owned turn apply')
        },
        rollback() {},
      })
    })
  assert.equal(published, null)
  assert.equal(f.physical.word, word)
  assert.throws(() => failed.commit(), /late owned turn apply/)
  assert.equal(published, null)
  assert.equal(f.physical.word, word)
  const retry = engine.prepareDraft(stage)
  assert.equal(published, null)
  retry.commit()
  retry.flushEffects()
  assert.equal((published as unknown as State).frames[0]!.goal, 0x35)
  assert.equal((f.physical.word >>> 11) & 7, 1)
  const snapshot = engine.snapshot(),
    beforeWord = f.physical.word
  assert.throws(
    () =>
      engine.prepareDraft((draft: any) => {
        draft.random(0, 100)
        try {
          api.requestOriginalQueuedTurn(actor, 4, 0, {
            ...f.request,
            guard: <T,>(action: () => T) => draft.guard(action),
            acquireTurnSlot() {
              throw Error('owned turn allocation fault')
            },
          })
        } catch {}
      }),
    /owned turn allocation fault/,
  )
  assert.deepEqual(engine.snapshot(), snapshot)
  assert.equal(f.physical.word, beforeWord)
})
test('DTO validation preserves active continuation and retained history while rejecting malformed persisted structural lanes', () => {
  const f = fixture()
  f.physical.word = (f.physical.word & 0xffffc7ff) >>> 0
  const registered = offered(f, 3, 0).state as State,
    continued = api.stepOriginalQueuedRun(registered, 5, 'previous-event', f.step).state as State
  const source = structuredClone(continued),
    read = api.validateOriginalQueuedRunState(source) as State
  assert.equal(read === source, false)
  assert.deepEqual(read, continued)
  assert.equal(
    Object.isFrozen(read) &&
      Object.isFrozen(read.frames[0]) &&
      Object.isFrozen(read.path.directions) &&
      Object.isFrozen(read.process),
    true,
  )
  source.path.directions[0] = 2
  source.frames[0]!.rotation = 7
  assert.equal(read.path.directions[0], 7)
  assert.equal(read.frames[0]!.rotation, 3)
  for (const [edit, message] of [
    [
      (s: State) => {
        ;(s.frames[0] as any).goal = 54
      },
      /admitted goal/,
    ],
    [
      (s: State) => {
        s.frames[0]!.rotation = 8
      },
      /rotation scratch/,
    ],
    [
      (s: State) => {
        s.path.index = s.path.capacity + 1
      },
      /native cursor/,
    ],
    [
      (s: State) => {
        ;(s.process as any).origin = 'forged'
      },
      /process origin/,
    ],
    [
      (s: State) => {
        s.active = false
      },
      /only normal post-free continuation/,
    ],
    [
      (s: State) => {
        delete (s as any).extraTarget
      },
      /explicit native extra-target/,
    ],
    [
      (s: State) => {
        s.dueAnimationMs = -1
      },
      /animation clock/,
    ],
  ] as const) {
    const bad = structuredClone(continued)
    edit(bad)
    assert.throws(() => api.validateOriginalQueuedRunState(bad), message)
  }
  const idle = api.validateOriginalQueuedRunState(f.slot)
  assert.deepEqual(idle.extraTarget, point(45, 46))
  assert.equal(idle.frames.length, 0)
})
export type {}
