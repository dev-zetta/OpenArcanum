// SPDX-License-Identifier: GPL-3.0-or-later
// Native numeric table/continuation oracles and real scheduler/Engine joins.
// Controlled ports below grant no Source, weapon, damage or gameplay authority.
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
        contents:
          "export * from './@openarcanum/agate/src/server/authority/OriginalAttackGoalRun'; export {originalAttackAtTargetLocation} from './@openarcanum/agate/src/server/combat/OriginalAttackApproach'; export {originalAttackTargetAlive} from './@openarcanum/agate/src/server/combat/OriginalAttackCallbacks'; export {releaseOriginalAttackFromFrame} from './@openarcanum/agate/src/server/combat/OriginalAttackRelease'; export {default as Scheduler} from './@openarcanum/agate/src/server/authority/OriginalAnimationScheduler'; export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'original-attack-goal-tests.ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function frame(): any {
  return {
    goal: 18,
    self: { low: 11, high: 1 },
    target: { low: 22, high: 2 },
    block: null,
    scratch: null,
    parent: null,
    word: -1,
    previousWord: -1,
    rangeData: 0,
    hitLocation: 0,
    soundId: -1,
  }
}
function initial(): any {
  return api.createOriginalAttackGoalRun('actor:source', frame(), 40, 80)
}
function at(goal: 6 | 18 | 19, row: number, flags = 1): any {
  const s = structuredClone(initial())
  s.frames[0].goal = goal
  s.currentState = row - 1
  s.flags = flags
  return api.readOriginalAttackGoalState(s)
}
function fixture() {
  const trace: any[] = [],
    o: any = {
      valid: 1,
      continuation: 1,
      getUp: 0,
      concealed: 0,
      range: 1,
      near: 1,
      atTargetLocation: 0,
      pause: 0,
      update: 1,
      face: 1,
      selection: 1,
      begin: 1,
      release: 1,
      ranged: 0,
      finish: 1,
      repeat: 0,
      clean: 1,
      raw: 0,
    },
    host: any = {
      guard(body: () => unknown) {
        return body()
      },
      validateActor(id: string) {
        assert.equal(id, 'actor:source')
      },
      validate(c: any) {
        assert.equal(c.state.actorId, 'actor:source')
        assert.equal(c.state.frames[c.depth] === c.frame, true)
      },
      recover(_c: any, r: any) {
        trace.push(['recover', r.callback, ...r.params, r.argument])
        return 1
      },
      targetValid() {
        trace.push(['target'])
        return o.valid
      },
      continuation() {
        trace.push(['continuation'])
        return o.continuation
      },
      needsGetUp() {
        trace.push(['getUp'])
        return o.getUp
      },
      concealed() {
        trace.push(['concealed'])
        return o.concealed
      },
      inAttackRange() {
        trace.push(['range'])
        return o.range
      },
      nearTarget() {
        trace.push(['near'])
        return o.near
      },
      atTargetLocation() {
        trace.push(['atTargetLocation'])
        return o.atTargetLocation
      },
      pathPause() {
        trace.push(['pathPause'])
        return o.pause
      },
      updateAttack(c: any) {
        trace.push(['update'])
        o.onUpdate?.(c)
        return o.update
      },
      faceTarget() {
        trace.push(['face'])
        return o.face
      },
      selectAttack(c: any) {
        trace.push(['select'])
        c.frame.word = 0x60001000
        return o.selection
      },
      beginAttack(c: any) {
        trace.push(['begin'])
        c.state.flags |= 0x10
        return o.begin
      },
      release(c: any) {
        trace.push(['release'])
        o.onRelease?.(c)
        return o.release
      },
      rangedTail() {
        trace.push(['ranged'])
        return o.ranged
      },
      standing() {
        trace.push(['standing'])
        return 1
      },
      finish() {
        trace.push(['finish'])
        return o.finish
      },
      repeatAttack() {
        trace.push(['repeat'])
        return o.repeat
      },
      cleanupRoot(c: any) {
        trace.push(['cleanup', c.frame.goal])
        return o.clean
      },
      resetPathOnPop(_c: any, control: number) {
        trace.push(['popPath', control])
      },
      resetPathOnTerminate() {
        trace.push(['terminatePath'])
      },
      goalAdded(c: any) {
        trace.push(['added', c.frame.goal])
      },
      goalRemoved(c: any) {
        trace.push(['removed', c.frame.goal])
      },
      rawInterruptMode() {
        trace.push(['raw'])
        return o.raw
      },
      cancelAnimationEvents() {
        trace.push(['cancel'])
      },
      freeSlot() {
        trace.push(['free'])
      },
      afterInterrupt() {
        trace.push(['after'])
      },
      budgetInterrupt() {
        trace.push(['budget'])
      },
    }
  return {
    host,
    o,
    trace,
    step: (s: any, clock = 45, base: 'current' | 'previous-event' = 'current') =>
      api.stepOriginalAttackGoalRun(s, clock, base, host),
  }
}
function advance(f: ReturnType<typeof fixture>, start: any, until: (s: any) => boolean, limit = 80): any {
  let s = start
  for (let i = 0; i < limit && !until(s); i++) s = f.step(s).state
  assert.equal(until(s), true, 'bounded native continuation reached expected boundary')
  return s
}
function unchanged<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}
function commit(receipt: any): void {
  receipt.preflightApply()
  receipt.apply()
  receipt.publish()
  receipt.discard()
}

test('native knockdown62 replaces its original frame with GetUp63 after200ms and keeps both exact tables', () => {
  const f = fixture(),
    t = api.readOriginalAttackGoalTable(62),
    up = api.readOriginalAttackGoalTable(63)
  assert.deepEqual(t.header, [4, 3, 0, 1, 0, -1, -1, -1])
  assert.deepEqual(up.header, [4, 3, 0, 0, 0, -1, -1, -1])
  assert.deepEqual(
    t.rows.slice(0, 4).map((r: any) => r.callback),
    [0x42ca90, 0x42cc80, 0x42e4b0, 0x42e460],
  )
  assert.equal(t.rows[14].callback, 0)
  assert.deepEqual(
    [t.rows[3].trueState, t.rows[3].trueDelay, up.rows[14].callback, up.rows[3].argument],
    [0x7000003f, 200, 0x42b090, 1],
  )
  let consciousAt = 0,
    begin = 0,
    updates = 0
  f.host.beginKnockdown = (c: any) => {
    begin++
    c.state.flags |= 0x10
    c.frame.animationAid = 0x280001c0
    return 1
  }
  f.host.updateKnockdownAnimation = (c: any) => {
    updates++
    c.state.flags &= ~0x10
    return 0
  }
  f.host.knockdownConscious = (c: any) => {
    consciousAt = c.state.process.animationMs
    return 1
  }
  const input = { ...frame(), goal: 62, target: { low: 0, high: 0 } },
    before = api.createOriginalAttackGoalRun('actor:source', input, 40, 80)
  let s = before
  for (let i = 0; i < 50; i++) {
    s = f.step(s, s.process?.animationMs ?? s.dueNative).state
    if (s.frames[0]?.goal === 63 && s.process === null) break
  }
  assert.equal(s.frames[0]?.goal, 63)
  assert.equal(s.frames.length, 1)
  assert.equal(s.dueNative, consciousAt + 200 * 8)
  assert.equal(s.currentState, 0)
  assert.equal(begin, 1)
  assert.equal(updates, 1)
  assert.deepEqual(unchanged(s.frames[0]), { ...input, goal: 63, animationAid: 0x280001c0 })
  assert.deepEqual(unchanged(before.frames[0]), input)
  assert.deepEqual(
    f.trace.filter(row => ['added', 'removed', 'cleanup'].includes(row[0])),
    [
      ['removed', 62],
      ['added', 63],
    ],
  )
})
test('native knockdown unconscious branch retires without GetUp and GetUp failed admission performs distinct action4 tail', () => {
  const run = (goal: number, host: any) => {
    const f = fixture()
    Object.assign(f.host, host)
    let s = api.createOriginalAttackGoalRun('actor:source', { ...frame(), goal, target: { low: 0, high: 0 } }, 40, 80)
    for (let i = 0; i < 60 && (s.active || s.process); i++) s = f.step(s, s.process?.animationMs ?? s.dueNative).state
    assert.equal(s.active, false)
    assert.equal(s.process, null)
    return f.trace
  }
  const first = run(62, {
    beginKnockdown(c: any) {
      c.state.flags |= 0x10
      return 1
    },
    updateKnockdownAnimation(c: any) {
      c.state.flags &= ~0x10
      return 0
    },
    knockdownConscious: () => 0,
  })
  assert.equal(
    first.some(row => row[0] === 'added' && row[1] === 63),
    false,
  )
  assert.equal(
    first.some(row => row[0] === 'cleanup'),
    false,
  )
  let debit = 0
  const next = run(63, {
    beginGetUp: () => 0,
    debitGetUp: (_c: any, cost: number) => {
      assert.equal(cost, 4)
      debit++
      return 0
    },
  })
  assert.equal(debit, 1)
  assert.equal(next.filter(row => row[0] === 'cleanup' && row[1] === 63).length, 2)
})
test('native GetUp animation completion cleans its own root, cancels and frees once', () => {
  const f = fixture()
  let begin = 0,
    updates = 0
  f.host.beginGetUp = (c: any) => {
    begin++
    c.state.flags |= 0x10
    return 1
  }
  f.host.updateKnockdownAnimation = (c: any) => {
    updates++
    c.state.flags &= ~0x10
    return 0
  }
  let s = api.createOriginalAttackGoalRun('actor:source', { ...frame(), goal: 63, target: { low: 0, high: 0 } }, 40, 80)
  for (let i = 0; i < 40 && (s.active || s.process); i++) s = f.step(s, s.process?.animationMs ?? s.dueNative).state
  assert.equal(s.active, false)
  assert.equal(begin, 1)
  assert.equal(updates, 1)
  assert.equal(f.trace.filter(row => row[0] === 'cleanup' && row[1] === 63).length, 1)
  assert.deepEqual(
    f.trace.filter(row => ['cancel', 'free', 'after'].includes(row[0])),
    [['cancel'], ['free'], ['after']],
  )
})
test('mark-current during a real release starts deferred cleanup without extending the selected release capability', () => {
  const f = fixture()
  let context: any
  f.o.onRelease = (c: any) => {
    context = c
    api.readOriginalAttackReleaseScope(c)
    c.state.flags |= 2
    assert.throws(() => api.readOriginalAttackReleaseScope(c), /foreign|expired/)
  }
  const s = f.step(at(19, 8, 0x1d)).state
  assert.equal(s.process.phase, 'cancel-events')
  assert.equal(s.flags & 3, 3)
  assert.equal(s.frames[0].goal, 19)
  assert.throws(() => api.readOriginalAttackReleaseScope(context), /expired/)
})

test('native18 and19 keep exact state bounds selectors cleanup and replace controls from complete primary tables', () => {
  const parent = api.readOriginalAttackGoalTable(18),
    attempt = api.readOriginalAttackGoalTable(19)
  assert.deepEqual(parent.header, [8, 3, 0, 0, 0, 19, -1, -1])
  assert.deepEqual(attempt.header, [13, 3, 0, 0, 0, 18, 20, -1])
  assert.equal(parent.rows.length, 15)
  assert.equal(attempt.rows.length, 15)
  assert.deepEqual(
    [
      parent.rows[0].params,
      parent.rows[4].trueState,
      parent.rows[6].falseState,
      parent.rows[7].trueState,
      parent.rows[7].trueDelay,
    ],
    [[1, -1], 0x74000013, 0x4000004f, 0x50000006, 1000],
  )
  assert.deepEqual(
    [
      attempt.rows[5].params,
      attempt.rows[6].falseDelay,
      attempt.rows[7].trueDelay,
      attempt.rows[11].trueState,
      attempt.rows[11].trueDelay,
    ],
    [[0, 8], -2, -2, 0x74000012, 5],
  )
  for (const t of [parent, attempt]) {
    assert.equal(t.rows[14].callback, 0x42b090)
    assert.equal(t.rows[14].argument, 1)
    assert.equal(t.rows[13].callback, 0)
    assert.equal(Object.isFrozen(t.rows[14]), true)
  }
  assert.throws(() => api.readOriginalAttackGoalTable(20), { code: 'UNSUPPORTED_ORIGINAL_ATTACK_GOAL' })
})

test('native parent18 retains frame operands through in-range19 replacement and yields at root depth without root cleanup', () => {
  const f = fixture(),
    operands = frame()
  Object.assign(operands, {
    word: 0xdeadbeef,
    previousWord: 0x12345678,
    rangeData: 37,
    hitLocation: 3,
    soundId: 44,
    block: { low: 33, high: 3 },
    scratch: { low: 44, high: 4 },
    parent: { low: 55, high: 5 },
  })
  const before = api.createOriginalAttackGoalRun('actor:source', operands, 40, 80),
    copy = unchanged(before),
    after = advance(f, before, s => s.frames[0]?.goal === 19 && s.process === null)
  assert.deepEqual(
    f.trace.filter(row => row[0] !== 'recover'),
    [
      ['target'],
      ['continuation'],
      ['getUp'],
      ['concealed'],
      ['range'],
      ['popPath', 0x74000013],
      ['removed', 18],
      ['added', 19],
    ],
  )
  assert.deepEqual(unchanged(after.frames[0]), { ...copy.frames[0], goal: 19 })
  assert.equal(after.currentState, 0)
  assert.equal(after.flags, 1)
  assert.equal(after.dueNative, 53)
  assert.deepEqual(unchanged(before), copy)
  assert.equal(
    f.trace.some(row => row[0] === 'cleanup' || row[0] === 'release'),
    false,
  )
})

test('native19 repeat replaces the same retained frame with18 and schedules its explicit5 delay without resetting operands', () => {
  const f = fixture()
  f.o.repeat = 1
  const input = structuredClone(at(19, 12, 0x95))
  Object.assign(input.frames[0], {
    word: 0xdeadbeef,
    previousWord: 0x12345678,
    rangeData: 37,
    hitLocation: 3,
    soundId: 44,
  })
  const before = api.readOriginalAttackGoalState(input),
    after = advance(f, before, s => s.frames[0]?.goal === 18 && s.process === null)
  assert.deepEqual(unchanged(after.frames[0]), { ...unchanged(before.frames[0]), goal: 18 })
  assert.equal(after.flags, 0x81)
  assert.equal(after.dueNative, 85)
  assert.deepEqual(
    f.trace.filter(row => row[0] !== 'recover'),
    [['repeat'], ['popPath', 0x74000012], ['removed', 19], ['added', 18]],
  )
})

test('native dead-target parent false pops cleans cancels and frees once before its real post-interrupt tail', () => {
  const f = fixture()
  f.o.valid = 0
  const after = advance(f, initial(), s => !s.active && s.process === null)
  assert.deepEqual(
    f.trace.filter(row => row[0] !== 'recover'),
    [['target'], ['cleanup', 18], ['popPath', 0x30000000], ['removed', 18], ['raw'], ['cancel'], ['free'], ['after']],
  )
  assert.equal(after.frames.length, 0)
  assert.equal(after.flags, 0)
  assert.equal(after.dueNative, 45)
})

test('native root18 continuation refusal retains its zero-contribution frame through both cleanup passes and retires without approach', () => {
  const f = fixture()
  f.o.continuation = 0
  const before = initial(),
    copy = unchanged(before),
    finishing = advance(f, before, s => s.process?.phase === 'finish')
  assert.deepEqual(
    finishing.frames.map((value: any) => value.goal),
    [18],
  )
  assert.deepEqual(
    [
      finishing.flags,
      finishing.process.origin,
      finishing.process.control,
      finishing.process.reverseChecked,
      finishing.process.cleanupIndex,
    ],
    [3, 'event', 0x90000000, true, -1],
  )
  assert.equal(api.readOriginalAttackGoalTable(18).header[4], 0)
  assert.deepEqual(
    f.trace.filter(row => row[0] !== 'recover'),
    [['target'], ['continuation'], ['cleanup', 18], ['terminatePath'], ['raw'], ['cancel'], ['cleanup', 18]],
  )
  const after = advance(f, finishing, s => !s.active && s.process === null)
  assert.deepEqual(after.frames, [])
  assert.equal(after.flags, 0)
  assert.deepEqual(unchanged(before), copy)
  assert.deepEqual(
    f.trace.filter(row => ['free', 'after', 'added', 'release'].includes(row[0])),
    [['free'], ['after']],
  )
})

test('native NULL target reaches actual429450 false cleanup and actual42A630 assertion instead of numeric preemption', () => {
  const parent = fixture(),
    operands = frame()
  operands.target = { low: 0, high: 0 }
  let fields = 0
  parent.host.targetValid = (c: any) => {
    assert.deepEqual(unchanged(c.frame.target), { low: 0, high: 0 })
    return api.originalAttackTargetAlive({
      guard: (body: () => unknown) => body(),
      sourceId: () => null,
      intField() {
        fields++
        throw Error('NULL target must stay lazy')
      },
    })
  }
  const ended = advance(
    parent,
    api.createOriginalAttackGoalRun('actor:source', operands, 40, 80),
    s => !s.active && s.process === null,
  )
  assert.equal(ended.active, false)
  assert.equal(fields, 0)
  assert.equal(parent.trace.filter(row => row[0] === 'free').length, 1)
  const release = fixture(),
    input = structuredClone(at(19, 8, 0x1d)),
    calls: any[] = []
  input.frames[0].target = { low: 0, high: 0 }
  release.host.release = (c: any) =>
    api.releaseOriginalAttackFromFrame({
      guard: (body: () => unknown) => body(),
      sourceId: () => 'actor',
      targetId: () => null,
      frameHitLocation: () => c.frame.hitLocation,
      assertion: (line: number, role: string) => {
        calls.push(['assert', line, role])
      },
      debugBreak: () => {
        calls.push(['debug'])
      },
      targetFlags() {
        throw Error('NULL target must not read flags')
      },
      initializeContext() {
        throw Error('NULL target must not initialize damage')
      },
      resolveContext() {
        throw Error('NULL target must not resolve damage')
      },
    })
  const result = release.step(api.readOriginalAttackGoalState(input)).state
  assert.deepEqual(calls, [['assert', 0x1db5, 'target'], ['debug']])
  assert.equal(result.process.control, 10)
  assert.equal(result.flags, 0x1d)
})

test('native action4 gate sets8 before release and same-invocation80 survives native false without an implicit refund', () => {
  const f = fixture()
  let token: any,
    captured: any,
    notified = 0
  f.o.release = 0
  f.o.onRelease = (c: any) => {
    captured = c
    token = api.readOriginalAttackReleaseScope(c)
    assert.equal(c.state.flags, 0x1d)
    api.stageOriginalAttackInventoryFlags(token, c)
    notified++
    assert.equal(c.state.flags, 0x9d)
  }
  const armed = advance(f, at(19, 7, 0x15), s => s.currentState === 7 && s.process?.phase === 'callback'),
    released = f.step(armed).state
  assert.equal(notified, 1)
  assert.equal(released.flags, 0x9d)
  assert.equal(released.process.control, 10)
  assert.equal(released.process.phase, 'control')
  assert.throws(() => api.stageOriginalAttackInventoryFlags(token, captured), /expired/)
  assert.throws(() => api.readOriginalAttackReleaseScope(captured), /expired/)
  assert.equal(f.trace.filter(row => row[0] === 'release').length, 1)
  const locked = f.step(at(19, 7, 0x1d)).state
  assert.equal(locked.process.control, 0x10000000)
  assert.equal(f.trace.filter(row => row[0] === 'release').length, 1)
})

test('native release scopes reject clone Proxy foreign frame and retained tokens before dispatch and retire on faults before Source close', () => {
  const f = fixture(),
    marker = Error('owned native release fault')
  let token: any,
    held: any,
    traps = 0,
    closed = false
  f.o.onRelease = (c: any) => {
    held = c
    token = api.readOriginalAttackReleaseScope(c)
    assert.throws(() => api.stageOriginalAttackInventoryFlags({ ...token }, c), /foreign/)
    const proxy = new Proxy(token, {
      get() {
        traps++
        throw Error('Proxy dispatched')
      },
    })
    assert.throws(() => api.stageOriginalAttackInventoryFlags(proxy, c), /foreign/)
    assert.throws(() => api.stageOriginalAttackInventoryFlags(token, { ...c, frame: { ...c.frame } }), /foreign/)
    api.stageOriginalAttackInventoryFlags(token, c)
    throw marker
  }
  const oldValidate = f.host.validate
  f.host.validate = (c: any) => {
    oldValidate(c)
    if (held) {
      assert.throws(() => api.stageOriginalAttackInventoryFlags(token, held), /expired/)
      closed = true
    }
  }
  const input = at(19, 8, 0x1d),
    before = unchanged(input)
  assert.throws(
    () => f.step(input),
    error => error === marker,
  )
  assert.equal(traps, 0)
  assert.equal(closed, true)
  assert.deepEqual(unchanged(input), before)
})

test('native432990 host writes use this candidate flags and -2 reschedules from the accepted previous event base', () => {
  const f = fixture()
  f.o.onUpdate = (c: any) => {
    assert.equal(c.state.flags, 0x91)
    c.state.flags = (c.state.flags | 4) & ~0x80
    c.state.frameIntervalMs = 43
  }
  const changed = f.step(at(19, 2, 0x91), 100, 'previous-event').state
  assert.equal(changed.flags, 0x15)
  assert.equal(changed.frameIntervalMs, 43)
  assert.equal(changed.currentState, 1)
  // Row7 false yield waits exactly CF8/CFC, preserving the accepted event45.
  let s = structuredClone(changed)
  s.currentState = 6
  s.flags = 0x11
  s.process = null
  s = api.readOriginalAttackGoalState(s)
  let result: any
  for (let i = 0; i < 4; i++) {
    result = f.step(s, 100, 'previous-event')
    s = result.state
    if (result.status === 'scheduled') break
  }
  assert.equal(result.status, 'scheduled')
  assert.equal(s.dueNative, 45 + 43 * 8)
  assert.equal(s.flags, 0x11)
})

test('native reached get-up and missing approach host ports refuse instead of fabricating an admitted adjacent attack', () => {
  const rising = fixture()
  rising.o.getUp = 1
  const pending = initial(),
    before = unchanged(pending)
  assert.throws(() => advance(rising, pending, s => s.frames[0]?.goal === 19), /required: beginGetUp/)
  assert.deepEqual(unchanged(pending), before)
  assert.equal(
    rising.trace.some(row => row[0] === 'release'),
    false,
  )
  const far = fixture()
  far.o.range = 0
  far.o.near = 0
  assert.throws(() => advance(far, initial(), s => s.frames[0]?.goal === 19), /readPathFlags/)
  assert.equal(
    far.trace.some(row => row[0] === 'pathPause' || row[0] === 'release'),
    false,
  )
})

test('native numeric continuation refuses accessor Proxy wrong state and replay while preserving the immutable input', () => {
  const f = fixture(),
    base = initial()
  let reads = 0
  const bad = structuredClone(base)
  Object.defineProperty(bad.frames[0], 'target', {
    enumerable: true,
    get() {
      reads++
      return frame().target
    },
  })
  assert.throws(() => api.readOriginalAttackGoalState(bad), /own DATA/)
  assert.throws(
    () =>
      api.readOriginalAttackGoalState(
        new Proxy(base, {
          get() {
            reads++
            return undefined
          },
        }),
      ),
    /ordinary/,
  )
  assert.equal(reads, 0)
  const wrong = structuredClone(base)
  wrong.currentState = 8
  assert.throws(() => api.readOriginalAttackGoalState(wrong), /state exceeds/)
  f.host.guard = (body: () => unknown) => {
    body()
    return body()
  }
  assert.throws(() => f.step(base), /guard replay/)
  assert.equal(base.currentState, 0)
})

test('native root-pop empty stack admits only its terminating cancellation tail and refuses active callback or fabricated cleanup states', () => {
  const f = fixture()
  f.o.valid = 0
  let terminal = initial()
  for (let i = 0; i < 8 && terminal.frames.length; i++) terminal = f.step(terminal).state
  assert.equal(terminal.frames.length, 0)
  assert.equal(terminal.active, true)
  assert.equal(terminal.flags & 3, 3)
  assert.equal(terminal.process.phase, 'cancel-events')
  assert.equal(terminal.process.cleanupIndex, -1)
  assert.doesNotThrow(() => api.readOriginalAttackGoalState(terminal))
  for (const mutate of [
    (s: any) => {
      s.flags &= ~2
    },
    (s: any) => {
      s.process = null
    },
    (s: any) => {
      s.process.phase = 'callback'
    },
    (s: any) => {
      s.process.phase = 'schedule'
    },
    (s: any) => {
      s.process.cleanupIndex = 0
    },
    (s: any) => {
      s.currentState = 1
    },
    (s: any) => {
      s.process.origin = 'external'
    },
    (s: any) => {
      s.process.reverseChecked = true
    },
    (s: any) => {
      s.process.callbacks = 0
    },
    (s: any) => {
      s.process.control = 0x10000000
    },
    (s: any) => {
      s.process.delay = 8
    },
  ]) {
    const malformed = structuredClone(terminal)
    mutate(malformed)
    assert.throws(() => api.readOriginalAttackGoalState(malformed), /active frame/)
  }
  const before = unchanged(terminal),
    finished = advance(f, terminal, s => !s.active && s.process === null)
  assert.deepEqual(unchanged(terminal), before)
  assert.equal(finished.frames.length, 0)
  assert.equal(finished.flags, 0)
  assert.equal(f.trace.filter(row => row[0] === 'free').length, 1)
})

test('external reverse cleanup exposes its actual frame index until the callback returns', () => {
  const f = fixture(),
    start = api.interruptOriginalAttackGoalRun(initial(), 45),
    cancelled = f.step(start).state,
    before = unchanged(cancelled),
    seen: number[] = []
  assert.equal(cancelled.process.phase, 'reverse-cleanup')
  assert.equal(cancelled.process.cleanupIndex, 0)
  f.host.cleanupRoot = (c: any) => {
    assert.equal(c.state.frames[c.depth] === c.frame, true)
    assert.equal(c.state.process.cleanupIndex, c.depth)
    seen.push(c.depth)
    return 1
  }
  const cleaned = f.step(cancelled).state
  assert.deepEqual(seen, [0])
  assert.equal(cleaned.process.cleanupIndex, -1)
  assert.equal(cleaned.frames.length, 1)
  assert.deepEqual(unchanged(cancelled), before)
  const ended = advance(f, cleaned, s => !s.active && s.process === null)
  assert.equal(ended.frames.length, 0)
  assert.equal(
    f.trace.some(row => row[0] === 'after' || row[0] === 'release'),
    false,
  )
})
test('Attack cells share the actual216 pool and physical history with other lanes and do not invent event order', () => {
  const scheduler = new api.Scheduler(),
    p = scheduler.begin(),
    spell = p.allocate('spell', 'other:spell'),
    run = p.allocate('run', 'prior:run'),
    old = structuredClone(p.readScratch(run))
  old.path.directions[199] = 7
  old.path.index = 12
  old.frameIntervalMs = 43
  p.stageScratch(run, old)
  p.release(run)
  const attack = p.allocate('attack', 'actor:source'),
    physical = p.readScratch(attack)
  assert.deepEqual(
    [
      p.cell(attack).slot,
      p.cell(attack).generation,
      physical.path.index,
      physical.path.directions[199],
      physical.path.ownerDepth,
      physical.frameIntervalMs,
    ],
    [1, 2, 12, 7, -1, 43],
  )
  const ids = [p.schedule(spell, 45), p.schedule(attack, 45)]
  p.advanceClock(6, false)
  p.beginPump()
  const event = p.takeDue(ids[1])
  assert.equal(event.lane, 'attack')
  assert.equal(event.key === attack, true)
  const later = p.schedule(attack, 80)
  assert.equal(p.view().pending[0].eventId, later)
  assert.equal(p.cancelEvents(attack), 1)
  assert.throws(() => p.release(attack), /in-flight/)
  p.finishEvent(attack)
  p.release(attack)
  assert.equal(p.peekDue().key === spell, true)
  p.takeDue(ids[0])
  p.finishEvent(spell)
  p.finishPump()
  commit(p.seal())
  assert.deepEqual(
    [scheduler.snapshot().scheduled, scheduler.snapshot().consumed, scheduler.snapshot().cancelled],
    [3, 2, 1],
  )
  assert.equal(scheduler.cells().length, 1)
  scheduler.dispose()
})

interface Participant {
  readonly rollbackBarrier?: boolean
  preflightApply?(): void
  apply(): void
  preflightRollback?(): void
  rollback(): void
  publish?(): void
  discard?(): void
}
interface Draft {
  random(min: number, max: number): number
  guard<T>(body: () => T): T
  enlist(p: Participant): void
}
interface Tx {
  commit(): void
  rollback(): void
  flushEffects(): void
  readonly publicationErrors: readonly unknown[]
}
function engineFixture() {
  const scheduler = new api.Scheduler()
  let payload: any = null,
    work: any = null,
    finalizations = 0,
    worldApplies = 0,
    afterApply: (() => void) | null = null
  const host = {
      getObject() {
        return null
      },
      isOff() {
        return false
      },
      prepareObjectWrites(writes: readonly unknown[]) {
        assert.equal(writes.length, 0)
        return { apply() {}, rollback() {} }
      },
      emitPresentation() {},
      finalizeDraft(draft: Draft) {
        if (work?.draft === draft) {
          assert.equal(work.receipt, null)
          work.receipt = work.plan.seal()
          finalizations++
        }
      },
      prepareFinalizedWorld(draft: Draft): Participant | undefined {
        const w = work
        if (!w || w.draft !== draft) return undefined
        assert.ok(w.receipt)
        return {
          rollbackBarrier: true,
          preflightApply() {
            w.receipt.preflightApply()
          },
          apply() {
            w.receipt.apply()
            payload = w.after
            worldApplies++
            afterApply?.()
          },
          preflightRollback() {
            w.receipt.preflightRollback()
          },
          rollback() {
            w.receipt.rollback()
            payload = w.before
          },
          publish() {
            w.receipt.publish()
            if (work === w) work = null
          },
          discard() {
            w.receipt.discard()
            if (work === w) work = null
          },
        }
      },
    },
    engine = new api.Engine({
      host,
      resolver: {
        contentIdentity: 'owned-attack-numeric-shared-join',
        resolve() {
          return undefined
        },
      },
    })
  const stage = (draft: Draft) => {
    assert.equal(work, null, 'one genuine shared plan per draft')
    const w: any = { draft, plan: scheduler.begin(), before: payload, after: payload, receipt: null }
    work = w
    draft.enlist({
      apply() {
        assert.ok(w.receipt, 'actual host finalizer must seal')
      },
      rollback() {
        if (!w.receipt) w.plan.discard()
      },
      discard() {
        if (w.receipt) w.receipt.discard()
        else w.plan.discard()
        if (work === w) work = null
      },
    })
    return w
  }
  return {
    engine,
    scheduler,
    stage,
    payload: () => payload,
    pendingView: () => work?.receipt?.view,
    pendingCells: () => work?.receipt?.cells,
    finalizations: () => finalizations,
    worldApplies: () => worldApplies,
    setAfterApply: (body: (() => void) | null) => {
      afterApply = body
    },
    dispose() {
      engine.dispose()
      scheduler.dispose()
    },
  }
}
function publish(tx: Tx): void {
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
}
function caused(error: unknown, marker: unknown, depth = 0): boolean {
  if (error === marker) return true
  if (depth >= 8 || !error || typeof error !== 'object') return false
  const e = error as { cause?: unknown; errors?: unknown[] }
  if (caused(e.cause, marker, depth + 1)) return true
  return Array.isArray(e.errors) && e.errors.some(child => caused(child, marker, depth + 1))
}

test('actual Engine finalizer seals a shared Attack continuation and late installed failure restores scheduler payload and RNG before retry', () => {
  const f = engineFixture()
  let key: any,
    eventId = 0
  try {
    publish(
      f.engine.prepareDraft((draft: Draft) => {
        const w = f.stage(draft)
        key = w.plan.allocate('attack', 'actor:source')
        eventId = w.plan.schedule(key, 45)
        w.plan.advanceClock(6, false)
        w.plan.beginPump()
        w.plan.takeDue(eventId)
        w.after = at(19, 8, 0x1d)
      }),
    )
    const before = f.scheduler.readView(),
      beforePayload = unchanged(f.payload()),
      beforeEngine = f.engine.snapshot(),
      marker = Error('owned after actual scheduler/payload apply')
    let observed = false,
      attempts = 0,
      committedEffects = 0
    const prepare = () =>
      f.engine.prepareDraft((draft: Draft) => {
        const w = f.stage(draft),
          native = fixture()
        draft.random(1, 100)
        assert.equal(w.plan.takeDue(eventId).continuation, true)
        native.host.guard = (body: () => unknown) => draft.guard(body)
        native.o.onRelease = (c: any) => {
          attempts++
          api.stageOriginalAttackInventoryFlags(api.readOriginalAttackReleaseScope(c), c)
        }
        w.after = native.step(w.before, 48).state
        draft.enlist({
          apply() {
            committedEffects++
          },
          rollback() {
            committedEffects--
          },
        })
      })
    f.setAfterApply(() => {
      assert.equal(f.worldApplies(), 2, 'the actual receipt apply completed')
      assert.equal(f.payload().flags, 0x9d)
      assert.equal(f.pendingView().inFlight.eventId, eventId)
      assert.equal(f.payload().process.control, 0x10000000)
      observed = true
      throw marker
    })
    const failed = prepare()
    assert.throws(
      () => failed.commit(),
      (error: unknown) => caused(error, marker),
    )
    assert.equal(observed, true)
    assert.equal(committedEffects, 0)
    assert.deepEqual(f.scheduler.readView(), before)
    assert.deepEqual(unchanged(f.payload()), beforePayload)
    assert.deepEqual(f.engine.snapshot(), beforeEngine)
    f.setAfterApply(null)
    publish(prepare())
    assert.equal(committedEffects, 1)
    assert.equal(attempts, 2, 'failed preparation is retried, not silently counted as a committed shot')
    assert.equal(f.payload().flags, 0x9d)
    assert.equal(f.scheduler.readView().inFlight.eventId, eventId)
    assert.equal(f.scheduler.cells()[0].key === key, true)
    assert.equal(f.finalizations(), 3)
    assert.equal(f.worldApplies(), 3)
    assert.notDeepEqual(f.engine.snapshot(), beforeEngine)
  } finally {
    f.dispose()
  }
})

test('actual shared Attack cancellation retains another lane deadline and releases one generation only through the host finalizer', () => {
  const f = engineFixture()
  let attack: any,
    other: any,
    otherEvent = 0
  try {
    publish(
      f.engine.prepareDraft((draft: Draft) => {
        const w = f.stage(draft)
        attack = w.plan.allocate('attack', 'actor:source')
        other = w.plan.allocate('spell', 'other')
        w.plan.schedule(attack, 45)
        w.plan.schedule(attack, 90)
        otherEvent = w.plan.schedule(other, 120)
        w.after = initial()
      }),
    )
    const before = f.scheduler.snapshot(),
      engineBefore = f.engine.snapshot()
    const tx = f.engine.prepareDraft((draft: Draft) => {
      const w = f.stage(draft),
        native = fixture()
      native.host.guard = (body: () => unknown) => draft.guard(body)
      native.host.cancelAnimationEvents = () => {
        assert.equal(w.plan.cancelEvents(attack), 2)
      }
      native.host.freeSlot = () => w.plan.release(attack)
      let s = api.interruptOriginalAttackGoalRun(w.before, 0)
      for (let i = 0; i < 10 && s.process; i++) s = native.step(s, 0).state
      assert.equal(s.active, false)
      assert.equal(s.process, null)
      w.after = null
    })
    tx.commit()
    assert.deepEqual(
      f.pendingView().main.map((row: any) => row.eventId),
      [otherEvent],
    )
    assert.equal(f.pendingCells().length, 1)
    assert.equal(f.pendingCells()[0].key === other, true)
    assert.throws(() => f.scheduler.snapshot(), /outstanding/)
    tx.rollback()
    assert.deepEqual(f.scheduler.snapshot(), before)
    assert.deepEqual(f.engine.snapshot(), engineBefore)
    assert.equal(f.payload().active, true)
    // A rolled-back allocation remains the exact original key; a fabricated key
    // has no plan permission even though every public number can be copied.
    const p = f.scheduler.begin()
    assert.equal(p.cell(attack).key === attack, true)
    assert.throws(() => p.cell({ ...attack }), /foreign/)
    p.discard()
  } finally {
    f.dispose()
  }
})

// Controlled numeric ports only. The actual common scheduler below supplies
// scratch/cell identity; none of this mints Source motion or pickup authority.
function approachFixture() {
  const f = fixture(),
    scratch = { flags: 1 },
    o: any = {
      plan: 1,
      rangedWeapon: 1,
      changed: 0,
      moveChanged: 0,
      next: 1,
      move: 1,
      scenery: 0,
      classified: 0,
      door: 0,
      direction: 1,
      debit: 1,
      window: 0,
      network: 0,
      random: 7,
    },
    call = (name: string, c: any) => {
      f.trace.push([name, c.frame.goal])
      return c
    }
  Object.assign(f.host, {
    readPathFlags(c: any) {
      call('pathFlags', c)
      return scratch.flags
    },
    planApproach(c: any) {
      call('planApproach', c)
      c.frame.targetTile = { low: 90237, high: 84191 }
      scratch.flags &= ~3
      return o.plan
    },
    approachSound(c: any) {
      call('approachSound', c)
      for (let i = 0; i <= c.depth; i++) c.state.frames[i].soundId = -1
      return 1
    },
    usesRangedWeapon(c: any) {
      call('usesRangedWeapon', c)
      return o.rangedWeapon
    },
    updateApproachTarget(c: any) {
      call('updateApproachTarget', c)
      return o.changed
    },
    updateMoveTarget(c: any) {
      call('updateMoveTarget', c)
      return o.moveChanged
    },
    nextTileInterrupt(c: any) {
      call('nextTileInterrupt', c)
      return o.next
    },
    moveUpdate(c: any) {
      call('moveUpdate', c)
      return o.move
    },
    sceneryContext(c: any) {
      call('sceneryContext', c)
      return o.scenery
    },
    classifyBlocker(c: any) {
      call('classifyBlocker', c)
      return o.classified
    },
    blockerInteractable(c: any) {
      call('blockerInteractable', c)
      return o.door
    },
    moveBegin(c: any) {
      call('moveBegin', c)
      return o.direction
    },
    debitMotion(c: any) {
      call('debitMotion', c)
      return o.debit
    },
    interactionAllowed(c: any) {
      call('interactionAllowed', c)
      return o.window
    },
    cleanupMotion(c: any) {
      call('cleanupMotion', c)
      return 1
    },
    legacyNetworkFlags(id: string) {
      assert.equal(id, 'actor:source')
      f.trace.push(['network'])
      return o.network
    },
    randomDelayMs(id: string, a: number, z: number) {
      assert.equal(id, 'actor:source')
      assert.deepEqual([a, z], [0, 300])
      f.trace.push(['random', a, z])
      return o.random
    },
  })
  f.o.range = 0
  f.o.near = 0
  return { ...f, extra: o, scratch }
}
function approachAt(goals: readonly number[], row: number, flags = 1): any {
  const s = structuredClone(initial())
  s.frames = goals.map(goal => ({ ...frame(), goal }))
  s.currentState = row - 1
  s.flags = flags
  return api.readOriginalAttackGoalState(s)
}
test('external attack approach and failure interruption clean movement and parents before freeing the original slot', () => {
  for (const goals of [
    [18, 79],
    [18, 79, 61],
    [18, 6],
    [18, 79, 6],
    [18, 79, 61, 6],
    [18, 79, 61, 11],
    [18, 79, 61, 12],
  ]) {
    const f = approachFixture(),
      cancelled = api.interruptOriginalAttackGoalRun(approachAt(goals, 1), 200),
      before = unchanged(cancelled)
    f.step = (s: any) => api.stepOriginalAttackGoalRun(s, 200, 'current', f.host)
    const ended = advance(f, cancelled, s => !s.active && s.process === null, 24)
    assert.deepEqual(
      f.trace.filter(row => ['cancel', 'cleanupMotion', 'cleanup', 'free', 'after', 'release'].includes(row[0])),
      [
        ['cancel'],
        ...(goals.includes(61) ? [['cleanupMotion', 61]] : []),
        ...(goals.includes(79) ? [['cleanup', 79]] : []),
        ['cleanup', 18],
        ['free'],
      ],
    )
    assert.equal(ended.frames.length, 0)
    assert.equal(ended.flags, 0)
    assert.deepEqual(unchanged(cancelled), before, 'cleanup keeps the accepted interruption input immutable')
  }
})
function nativeTableDigest(goal: number): string {
  const t = api.readOriginalAttackGoalTable(goal),
    bytes = Buffer.alloc(512)
  t.header.forEach((word: number, index: number) => bytes.writeUInt32LE(word >>> 0, index * 4))
  t.rows.forEach((r: any, index: number) =>
    [r.callback, ...r.params, r.argument, r.falseState, r.falseDelay, r.trueState, r.trueDelay].forEach(
      (word: number, field: number) => bytes.writeUInt32LE(word >>> 0, 32 + index * 32 + field * 4),
    ),
  )
  return (require('node:crypto') as typeof import('node:crypto')).createHash('sha256').update(bytes).digest('hex')
}
test('native62 and63 reconstruct all512 bytes of both original fall/GetUp tables', () => {
  assert.equal(nativeTableDigest(62), '6a8b2ca9b5f9186ccb8c000e41fa830c5da2628b9f74836538bc489f06caed72')
  assert.equal(nativeTableDigest(63), 'a6c0803f8a6a10583e7af3fdab743d035f99057f6ed482a3eb2bec9b49c10600')
})

test('native61 79 and80 reconstruct all512 original bytes including distinct debit and double-pop controls', () => {
  assert.equal(nativeTableDigest(61), '811f6ec5de1b5e3bcb8dbc1de6d1177cad6904307d0478bd2589a8182a044e6a')
  assert.equal(nativeTableDigest(79), '826c9abbaa482cdf580872ff3a1c88631ac2a48019fa655e51c5117f1ced749c')
  assert.equal(nativeTableDigest(80), 'e720af6d06b07d16fe818c87316e2b307b3a694e505a136dc175389630940cc4')
  assert.deepEqual(api.readOriginalAttackGoalTable(79).header, [8, 2, 0, 0, 0, -1, -1, -1])
  assert.deepEqual(api.readOriginalAttackGoalTable(80).header, [12, 2, 0, 0, 0, -1, -1, -1])
  assert.deepEqual(
    [
      api.readOriginalAttackGoalTable(61).rows[9].trueState,
      api.readOriginalAttackGoalTable(80).rows[9].trueState,
      api.readOriginalAttackGoalTable(80).rows[4].trueState,
    ],
    [0x30000000, 0x90000000, 0x38000000],
  )
})

test('native18 approach pushes79 then80 or61 in the same real common cell with inherited operands and no reschedule', () => {
  for (const ranged of [1, 0]) {
    const scheduler = new api.Scheduler(),
      plan = scheduler.begin(),
      key = plan.allocate('attack', 'actor:source'),
      event = plan.schedule(key, 45),
      f = approachFixture(),
      operands = frame()
    Object.assign(operands, {
      word: 0xdeadbeef,
      previousWord: 0x12345678,
      hitLocation: 3,
      soundId: 0,
      block: { low: 33, high: 3 },
      scratch: { low: 44, high: 4 },
      parent: { low: 55, high: 5 },
    })
    const before = api.createOriginalAttackGoalRun('actor:source', operands, 40, 80),
      physical = structuredClone(plan.readScratch(key))
    physical.path.directions[199] = 7
    plan.stageScratch(key, physical)
    plan.advanceClock(6, false)
    plan.beginPump()
    plan.takeDue(event)
    f.extra.rangedWeapon = ranged
    const originalAdded = f.host.goalAdded
    f.host.goalAdded = (c: any) => {
      assert.equal(plan.cell(key).subject, c.state.actorId)
      assert.equal(plan.readScratch(key).path.directions[199], 7)
      originalAdded(c)
    }
    f.host.readPathFlags = () => plan.readScratch(key).path.flags
    f.host.planApproach = (c: any) => {
      f.trace.push(['planApproach', c.frame.goal])
      assert.equal(c.frame.rangeData, 1)
      const row = structuredClone(plan.readScratch(key))
      row.path.flags &= ~3
      row.path.count = 3
      row.path.ownerDepth = c.depth
      row.path.directions[0] = 2
      plan.stageScratch(key, row)
      c.frame.targetTile = { low: 90237, high: 84191 }
      return 1
    }
    const after = advance(f, before, s => s.frames.length === 3 && s.process?.phase === 'callback'),
      child = ranged ? 80 : 61
    assert.deepEqual(
      after.frames.map((row: any) => row.goal),
      [18, 79, child],
    )
    assert.equal(after.dueNative, 45)
    assert.equal(after.currentState, 0)
    assert.deepEqual(unchanged(after.frames[0]), { ...unchanged(before.frames[0]), rangeData: 1, soundId: -1 })
    assert.deepEqual(unchanged(after.frames[2]), { ...unchanged(after.frames[1]), goal: child })
    assert.deepEqual(unchanged(after.frames[1].targetTile), { low: 90237, high: 84191 })
    assert.equal(Object.hasOwn(before.frames[0], 'targetTile'), false)
    assert.deepEqual(unchanged(before.frames[0]), operands)
    assert.deepEqual(
      f.trace.filter(row => row[0] === 'added'),
      [
        ['added', 79],
        ['added', child],
      ],
    )
    assert.equal(
      f.trace.some(row => row[0] === 'popPath' || row[0] === 'free' || row[0] === 'release'),
      false,
    )
    assert.equal(plan.cells().length, 1)
    assert.equal(plan.cells()[0].key === key, true)
    assert.equal(plan.view().scheduled, 1)
    assert.equal(plan.view().pending.length, 0)
    assert.equal(plan.view().inFlight.eventId, event)
    assert.equal(plan.view().inFlight.slot, plan.cell(key).slot)
    assert.equal(plan.readScratch(key).path.directions[199], 7)
    plan.discard()
    scheduler.dispose()
  }
})

test('native80 double pop performs each real cleanup and path reset before resuming parent18 without a new deadline', () => {
  const f = approachFixture()
  f.extra.changed = 1
  const input = approachAt([18, 79, 80], 5, 0xc1),
    before = unchanged(input),
    operations: any[] = []
  let s = input
  for (let i = 0; i < 6; i++) {
    const next = f.step(s)
    operations.push(next.operation)
    s = next.state
  }
  assert.deepEqual(operations, [0x425590, null, 0x430f20, 'pop', 0x42b090, 'pop'])
  assert.deepEqual(
    s.frames.map((row: any) => row.goal),
    [18],
  )
  assert.equal(s.currentState, 0)
  assert.equal(s.process.phase, 'callback')
  assert.equal(s.process.yielding, false)
  assert.equal(s.dueNative, 45)
  assert.equal(s.flags, 0xc1)
  assert.deepEqual(
    f.trace.filter(row => row[0] !== 'recover'),
    [
      ['updateApproachTarget', 80],
      ['cleanupMotion', 80],
      ['popPath', 0x38000000],
      ['removed', 80],
      ['cleanup', 79],
      ['popPath', 0x38000000],
      ['removed', 79],
    ],
  )
  assert.deepEqual(unchanged(input), before)
  assert.deepEqual(unchanged(s.frames[0]), before.frames[0])
  const invalid = structuredClone(s)
  invalid.process.phase = 'second-pop'
  invalid.process.control = 0x30000000
  assert.throws(() => api.readOriginalAttackGoalState(invalid), /second pop/)
})

test('native61 debit pops one child while80 forward termination keeps distinct cleanup ordering and one free', () => {
  const ordinary = approachFixture(),
    one = advance(ordinary, approachAt([18, 79, 61], 10), s => s.frames.length === 2 && s.process?.phase === 'callback')
  assert.deepEqual(
    one.frames.map((row: any) => row.goal),
    [18, 79],
  )
  assert.equal(one.active, true)
  assert.deepEqual(
    ordinary.trace.filter(row => row[0] !== 'recover'),
    [
      ['debitMotion', 61],
      ['cleanupMotion', 61],
      ['popPath', 0x30000000],
      ['removed', 61],
    ],
  )
  const combat = approachFixture(),
    ended = advance(combat, approachAt([18, 79, 80], 10), s => !s.active && s.process === null)
  assert.deepEqual(
    combat.trace.filter(row => row[0] !== 'recover'),
    [
      ['debitMotion', 80],
      ['cleanup', 79],
      ['cleanupMotion', 80],
      ['cleanup', 18],
      ['terminatePath'],
      ['raw'],
      ['cancel'],
      ['cleanupMotion', 80],
      ['cleanup', 79],
      ['cleanup', 18],
      ['free'],
      ['after'],
    ],
  )
  assert.equal(ended.frames.length, 0)
  assert.equal(ended.flags, 0)
})

test('native motor delays preserve accepted previous deadline and exact client random-delay bypass', () => {
  const f = approachFixture()
  f.extra.move = 0
  let s = approachAt([18, 79, 80], 3)
  for (let i = 0; i < 5; i++) s = f.step(s, 100, 'previous-event').state
  assert.equal(s.process, null)
  assert.equal(s.dueNative, 45 + 80 * 8)
  assert.deepEqual(
    s.frames.map((row: any) => row.goal),
    [18, 79],
  )
  assert.equal(
    f.trace.some(row => row[0] === 'random'),
    false,
  )
  for (const [network, draw, expected] of [
    [0, 7, 56],
    [1, 7, 8],
    [3, 7, 56],
    [0, 0, 8],
  ]) {
    const delayed = approachFixture()
    delayed.extra.next = 1
    delayed.extra.network = network
    delayed.extra.random = draw
    let next = approachAt([18, 79, 80], 2)
    for (let i = 0; i < 3; i++) next = delayed.step(next, 100, 'previous-event').state
    assert.equal(next.process, null)
    assert.equal(next.currentState, 9)
    assert.equal(next.dueNative, 45 + expected)
    assert.equal(delayed.trace.filter(row => row[0] === 'network').length, 1)
    assert.equal(delayed.trace.filter(row => row[0] === 'random').length, network === 1 ? 0 : 1)
  }
})

test('native approach target LOCATION stays absent until written and exceptional child or private-path substitutions refuse', () => {
  const f = approachFixture(),
    input = approachAt([18, 79], 4),
    before = unchanged(input)
  let getters = 0
  Object.defineProperty(f.host, 'readPathFlags', {
    get() {
      getters++
      return () => 0
    },
  })
  assert.throws(() => f.step(input), /readPathFlags/)
  assert.equal(getters, 0)
  assert.deepEqual(unchanged(input), before)
  const missing = structuredClone(input)
  missing.frames[1].targetTile = undefined
  assert.throws(() => api.readOriginalAttackGoalState(missing), /ordinary numeric image|present target LOCATION/)
  missing.frames[1].targetTile = null
  assert.throws(() => api.readOriginalAttackGoalState(missing), /present target LOCATION/)
  const door = approachFixture()
  door.extra.door = 1
  const opening = advance(door, approachAt([18, 79, 80], 8), s => s.frames.at(-1)?.goal === 11 && s.process === null, 8)
  assert.deepEqual(
    opening.frames.map((row: any) => row.goal),
    [18, 79, 80, 11],
  )
  assert.equal(opening.dueNative, 445)
  assert.throws(() => door.step(opening, 445), /portalValid/, 'the Portal still requires its actual named host')
  const full = approachFixture()
  full.extra.rangedWeapon = 1
  assert.throws(() => advance(full, approachAt([18, 79, 79, 79, 79, 79, 79, 79], 8), () => false, 8), /capacity8/)
})

test('actual Engine same-cell approach scratch and payload apply fully unwind with RNG on late failure then retry', () => {
  const f = engineFixture()
  let key: any,
    event = 0,
    originalScratch: any
  try {
    publish(
      f.engine.prepareDraft((draft: Draft) => {
        const w = f.stage(draft)
        key = w.plan.allocate('attack', 'actor:source')
        originalScratch = structuredClone(w.plan.readScratch(key))
        originalScratch.path.directions[199] = 7
        w.plan.stageScratch(key, originalScratch)
        event = w.plan.schedule(key, 45)
        w.plan.advanceClock(6, false)
        w.plan.beginPump()
        w.plan.takeDue(event)
        w.after = approachAt([18, 79], 5)
      }),
    )
    const beforeView = f.scheduler.readView(),
      beforePayload = unchanged(f.payload()),
      beforeEngine = f.engine.snapshot(),
      marker = Error('late after genuine approach scratch install')
    let observed = false,
      attempts = 0
    const prepare = () =>
      f.engine.prepareDraft((draft: Draft) => {
        const w = f.stage(draft),
          native = approachFixture()
        draft.random(1, 100)
        assert.equal(w.plan.takeDue(event).continuation, true)
        native.host.guard = (body: () => unknown) => draft.guard(body)
        native.host.planApproach = (c: any) => {
          attempts++
          const bank = structuredClone(w.plan.readScratch(key))
          bank.path.flags &= ~3
          bank.path.count = 3
          bank.path.ownerDepth = c.depth
          bank.path.directions[0] = 2
          w.plan.stageScratch(key, bank)
          c.frame.targetTile = { low: 90237, high: 84191 }
          return 1
        }
        w.after = native.step(w.before, 48).state
      })
    f.setAfterApply(() => {
      assert.equal(f.worldApplies(), 2, 'actual scheduler receipt apply returned before the injected fault')
      assert.equal(f.pendingCells()[0].key === key, true)
      const installed = f.pendingView().physicalScratch[f.pendingCells()[0].slot]
      assert.equal(installed.path.count, 3)
      assert.equal(installed.path.directions[0], 2)
      assert.equal(installed.path.directions[199], 7)
      assert.equal(f.payload().process.control, 7)
      assert.deepEqual(unchanged(f.payload().frames[1].targetTile), { low: 90237, high: 84191 })
      observed = true
      throw marker
    })
    const failed = prepare()
    assert.throws(
      () => failed.commit(),
      (error: unknown) => caused(error, marker),
    )
    assert.equal(observed, true)
    assert.deepEqual(f.scheduler.readView(), beforeView)
    assert.deepEqual(unchanged(f.payload()), beforePayload)
    assert.deepEqual(f.engine.snapshot(), beforeEngine)
    const check = f.scheduler.begin()
    assert.deepEqual(check.readScratch(key), originalScratch)
    check.discard()
    f.setAfterApply(null)
    publish(prepare())
    assert.equal(attempts, 2)
    assert.equal(f.scheduler.cells()[0].key === key, true)
    assert.equal(f.scheduler.readView().inFlight.eventId, event)
    const current = f.scheduler.begin()
    assert.equal(current.readScratch(key).path.flags & 3, 0)
    assert.equal(current.readScratch(key).path.ownerDepth, 1)
    assert.equal(current.readScratch(key).path.directions[199], 7)
    current.discard()
    assert.notDeepEqual(f.engine.snapshot(), beforeEngine)
  } finally {
    f.dispose()
  }
})

test('native6 reconstructs its actual pointer-selected512 bytes with comparison rows and empty cleanup', () => {
  assert.equal(nativeTableDigest(6), '26629a8f2a05a649bee1b6088766737e31167a4e5b713e8f5a2621fe716bba1b')
  const table = api.readOriginalAttackGoalTable(6)
  assert.deepEqual(table.header, [3, 2, 0, 1, 0, -1, -1, -1])
  assert.equal(table.rows.length, 15)
  assert.deepEqual([table.rows[0].callback, table.rows[0].params, table.rows[0].argument], [0x424d90, [0, 5], -1])
  assert.equal(table.rows[14].callback, 0)
  assert.deepEqual(table.rows[14].params, [-1, -1])
  assert.equal(table.rows[14].argument, 1)
})
test('native6 literal return rows retain their different thousand-ms true delays without location calls', () => {
  for (const [row, callback, delay] of [
    [2, 0x427710, 0],
    [3, 0x427720, 1000],
  ] as const) {
    const f = fixture(),
      result = f.step(at(6, row))
    assert.equal(result.operation, callback)
    assert.equal(result.state.process.control, 0x90000000)
    assert.equal(result.state.process.delay, delay)
    assert.equal(
      f.trace.some(r => r[0] === 'atTargetLocation'),
      false,
    )
    assert.deepEqual(f.trace[0], ['recover', callback, 2, -1, -1])
  }
})
test('failed approach pushes native6 with inherited operands and waits exactly the original thousand-ms schedule', () => {
  const f = approachFixture()
  f.o.pause = 1
  const raw = structuredClone(approachAt([18, 79], 6))
  raw.frames[1].targetTile = { low: 90237, high: 84191 }
  const input = api.readOriginalAttackGoalState(raw),
    before = unchanged(input)
  const scheduled = advance(f, input, s => s.frames.length === 3 && s.frames[2].goal === 6 && s.process === null)
  assert.equal(scheduled.dueNative, 8045)
  assert.deepEqual(
    scheduled.frames.map((r: any) => r.goal),
    [18, 79, 6],
  )
  assert.deepEqual(unchanged(scheduled.frames[2]), { ...before.frames[1], goal: 6 })
  assert.deepEqual(unchanged(input), before)
  assert.equal(f.trace.filter(r => r[0] === 'added' && r[1] === 6).length, 1)
  const early = f.step(scheduled, 8044)
  assert.equal(early.status, 'not-due')
  assert.equal(early.state === scheduled, true)
  assert.equal(
    f.trace.some(r => r[0] === 'atTargetLocation'),
    false,
  )
  const due = f.step(scheduled, 8045)
  assert.equal(due.operation, 0x424d90)
  assert.equal(due.state.process.control, 0x90000000)
  assert.equal(f.trace.filter(r => r[0] === 'atTargetLocation').length, 1)
})
test('native target-location equality compares both packed halves and preserves DWORD bits', () => {
  for (const [target, current, result] of [
    [{ low: 90236, high: 84198 }, { low: 90220, high: 84131 }, 0],
    [{ low: 1, high: 2 }, { low: 1, high: 3 }, 0],
    [{ low: 1, high: 2 }, { low: 2, high: 2 }, 0],
    [{ low: 90236, high: 84198 }, { low: 90236, high: 84198 }, 1],
    [{ low: -1, high: -2147483648 }, { low: 0xffffffff, high: 0x80000000 }, 1],
  ] as const) {
    const trace: string[] = []
    const actual = api.originalAttackAtTargetLocation({
      guard: (body: () => unknown) => body(),
      targetLocation() {
        trace.push('target')
        return target
      },
      sourceId() {
        trace.push('source')
        return 'actor'
      },
      location(id: string) {
        assert.equal(id, 'actor')
        trace.push('current')
        return current
      },
      assertionFailed() {
        throw Error('unexpected assertion')
      },
    })
    assert.equal(actual, result)
    assert.deepEqual(trace, ['target', 'source', 'current'])
  }
})
test('native target-location comparison keeps the original NULL assertion without reading an actor field', () => {
  const trace: unknown[] = []
  const result = api.originalAttackAtTargetLocation({
    guard: (body: () => unknown) => body(),
    targetLocation() {
      trace.push('target')
      return { low: 90236, high: 84198 }
    },
    sourceId() {
      trace.push('source')
      return null
    },
    location() {
      throw Error('NULL field read')
    },
    assertionFailed(address: string, line: number, expression: string) {
      trace.push([address, line, expression])
    },
  })
  assert.equal(result, 0)
  assert.deepEqual(trace, ['target', 'source', ['00424D90', 0xcf9, 'obj != OBJ_HANDLE_NULL']])
})
test('native target-location comparison refuses invalid halves and accessors before actor access and propagates field faults', () => {
  let getters = 0
  const accessor = Object.defineProperty({ high: 0 }, 'low', {
    get() {
      getters++
      throw Error('getter')
    },
  })
  for (const invalid of [
    { low: 1n, high: 0 },
    { low: 0x100000000, high: 0 },
    { low: 0, high: -2147483649 },
    accessor,
  ]) {
    let calls = 0
    assert.throws(
      () =>
        api.originalAttackAtTargetLocation({
          guard: (body: () => unknown) => body(),
          targetLocation: () => invalid,
          sourceId() {
            calls++
            return 'actor'
          },
          location() {
            calls++
            return { low: 0, high: 0 }
          },
          assertionFailed() {
            calls++
          },
        }),
      { code: 'UNSUPPORTED_ORIGINAL_ATTACK_APPROACH' },
    )
    assert.equal(calls, 0)
  }
  assert.equal(getters, 0)
  const marker = new Error('actual field failure')
  assert.throws(
    () =>
      api.originalAttackAtTargetLocation({
        guard: (body: () => unknown) => body(),
        targetLocation: () => ({ low: 1, high: 2 }),
        sourceId: () => 'actor',
        location() {
          throw marker
        },
        assertionFailed() {
          throw Error('unexpected assertion')
        },
      }),
    (error: unknown) => error === marker,
  )
})
test('native6 NULL cleanup does not recover operands or invoke a Source cleanup while terminating its parent', () => {
  const f = fixture(),
    input = approachAt([18, 6], 1),
    ended = advance(f, input, s => !s.active && s.process === null)
  assert.equal(ended.frames.length, 0)
  assert.deepEqual(
    f.trace.filter(r => r[0] === 'cleanup'),
    [
      ['cleanup', 18],
      ['cleanup', 18],
    ],
  )
  assert.equal(
    f.trace.some(r => r[0] === 'recover' && r[1] === 0),
    false,
  )
  assert.equal(f.trace.filter(r => r[0] === 'free').length, 1)
  assert.equal(f.trace.filter(r => r[0] === 'after').length, 1)
})

test('native faceTarget frame48 survives continuation cloning independently of frame90 and previous frame50', () => {
  const f = fixture()
  f.host.faceTarget = (c: any) => {
    c.frame.animationAid = 0x2a101820
    return 1
  }
  const result = f.step(at(19, 3))
  assert.equal(result.operation, 0x42c0f0)
  assert.equal(result.state.frames[0].animationAid, 0x2a101820)
  assert.equal(result.state.frames[0].word, -1)
  assert.equal(result.state.frames[0].previousWord, -1)
  const copied = api.readOriginalAttackGoalState(result.state)
  assert.equal(copied.frames[0].animationAid, 0x2a101820)
  const bad = structuredClone(result.state)
  bad.frames[0].animationAid = 0x100000000
  assert.throws(() => api.readOriginalAttackGoalState(bad), /word|integer|32/)
})

test('native5 7 and53 reconstruct all original table bytes including goal7 aliases and turn cleanup argument', () => {
  for (const [goal, digest] of [
    [5, '59950f9fc682323ce9dbec3a8ba301970a00287e4111eb9ae6000574d14b9f3d'],
    [7, 'd45855517379c1ea46dd9baaa0f20ae9de81b79fce79e7f48e6042ccc301c1e0'],
    [53, 'b2be41e45bc11ad0181a900efd09ea0333e9d825292f7d5cde2ea0aec567944f'],
  ] as const)
    assert.equal(nativeTableDigest(goal), digest)
  assert.deepEqual(api.readOriginalAttackGoalTable(7).header, [7, 2, 0, 0, 0, 4, 3, 55])
  assert.equal(api.readOriginalAttackGoalTable(53).rows[14].argument, -1)
})
function movementFixture() {
  const f = approachFixture(),
    move = { at: 0, turning: 1, changed: 0 }
  Object.assign(f.host, {
    atTargetLocation() {
      f.trace.push(['atLocation'])
      return move.at
    },
    planLocation(c: any) {
      f.trace.push(['planLocation', c.frame.goal])
      assert.deepEqual(unchanged(c.frame.targetTile), { low: 10, high: 20 })
      f.scratch.flags &= ~3
      return 1
    },
    selectPathTurn(c: any) {
      f.trace.push(['selectTurn'])
      c.frame.turnDirection = 3
      return 1
    },
    turnUpdate(c: any) {
      f.trace.push(['turn', c.frame.goal, c.frame.turnDirection])
      return move.turning
    },
    cleanupTurn(c: any) {
      f.trace.push(['cleanupTurn', c.frame.goal, c.frame.turnDirection])
      return 1
    },
    updateLocationPath(c: any) {
      f.trace.push(['updateLocationPath', c.frame.goal])
      return move.changed
    },
  })
  const root = { ...frame(), goal: 7, target: { low: 0, high: 0 }, targetTile: { low: 10, high: 20 }, rangeData: 21 }
  return { ...f, move, initial: () => api.createOriginalAttackGoalRun('actor:source', root, 40, 80) }
}
test('native location movement initializes frame78 before pushing53 then walks5 without attack target or release calls', () => {
  const f = movementFixture(),
    input = f.initial(),
    before = unchanged(input)
  const turning = advance(
    f,
    input,
    s => s.frames.length === 2 && s.frames[1].goal === 53 && s.process?.phase === 'callback',
  )
  assert.equal(turning.frames[0].turnDirection, 3)
  assert.deepEqual(unchanged(turning.frames[1]), { ...unchanged(turning.frames[0]), goal: 53 })
  assert.equal(Object.hasOwn(input.frames[0], 'turnDirection'), false)
  const waiting = advance(f, turning, s => s.process === null)
  assert.equal(waiting.dueNative, 45 + 30 * 8)
  assert.equal(waiting.frames[1].goal, 53)
  f.move.turning = 0
  f.step = (s: any) => api.stepOriginalAttackGoalRun(s, 1000, 'current', f.host)
  const walking = advance(
    f,
    waiting,
    s => s.frames.length === 2 && s.frames[1].goal === 5 && s.process?.phase === 'callback',
    80,
  )
  assert.deepEqual(
    walking.frames.map((r: any) => r.goal),
    [7, 5],
  )
  assert.equal(f.trace.filter(r => r[0] === 'cleanupTurn').length, 1)
  assert.equal(
    f.trace.some(r => ['target', 'range', 'select', 'release'].includes(r[0])),
    false,
  )
  assert.deepEqual(unchanged(input), before)
})
test('native turn frames require initialized direction and cancellation performs child then root cleanup once', () => {
  const f = movementFixture(),
    turning = advance(f, f.initial(), s => s.frames.length === 2 && s.frames[1].goal === 53 && s.process === null)
  for (const value of [undefined, -1, 8, 1.5]) {
    const bad = unchanged(turning)
    if (value === undefined) delete bad.frames[1].turnDirection
    else bad.frames[1].turnDirection = value
    assert.throws(() => api.readOriginalAttackGoalState(bad))
  }
  f.trace.length = 0
  f.step = (s: any) => api.stepOriginalAttackGoalRun(s, 300, 'current', f.host)
  const cancelled = api.interruptOriginalAttackGoalRun(turning, 300),
    ended = advance(f, cancelled, s => !s.active && s.process === null)
  assert.equal(ended.frames.length, 0)
  assert.deepEqual(
    f.trace.filter(r => r[0] === 'cleanupTurn' || r[0] === 'cleanup' || r[0] === 'free'),
    [['cleanupTurn', 53, 3], ['cleanup', 7], ['free']],
  )
})
test('native changed location path pops the walking child before parent replans and arrival frees the root', () => {
  const f = movementFixture(),
    s = structuredClone(f.initial())
  s.frames.push({ ...s.frames[0], goal: 5 })
  s.currentState = 4
  f.move.changed = 1
  const changed = advance(
    f,
    api.readOriginalAttackGoalState(s),
    s => s.frames.length === 1 && s.process?.phase === 'callback',
  )
  assert.deepEqual(
    changed.frames.map((r: any) => r.goal),
    [7],
  )
  assert.deepEqual(unchanged(changed.frames[0].targetTile), { low: 10, high: 20 })
  assert.equal(
    f.trace.some(r => r[0] === 'cleanupMotion' && r[1] === 5),
    true,
  )
  f.move.at = 1
  const ended = advance(f, changed, s => !s.active && s.process === null)
  assert.equal(ended.flags, 0)
  assert.equal(f.trace.filter(r => r[0] === 'free').length, 1)
})

test('native attack Portal11 replaces only its blocker child with12, then queues independent70 and resumes movement', () => {
  const f = approachFixture(),
    callbacks: string[] = [],
    input = structuredClone(approachAt([18, 79, 61, 11], 1))
  input.frames[3].block = { low: 33, high: 3 }
  const before = unchanged(input)
  Object.assign(f.host, {
    portalValid: () => {
      callbacks.push('valid')
      return 1
    },
    blockerInteractable: () => {
      callbacks.push('closed')
      return 1
    },
    portalPermissionProbe: () => {
      callbacks.push('permission')
      return 0
    },
    portalActorPermission: () => {
      callbacks.push('actor')
      return 1
    },
    portalUse: (c: any) => {
      callbacks.push('use')
      assert.deepEqual([c.frame.block.low, c.frame.block.high], [33, 3])
      return 1
    },
    portalPostUsePermission: () => {
      callbacks.push('postUse')
      return 1
    },
    queuePortalAnimation: (c: any) => {
      callbacks.push('queue70')
      assert.equal(c.frame.goal, 12)
      return 1
    },
  })
  let s = api.readOriginalAttackGoalState(input)
  s = advance(f, s, next => next.frames.at(-1)?.goal === 12, 16)
  assert.deepEqual(
    s.frames.map((r: any) => r.goal),
    [18, 79, 61, 12],
  )
  assert.deepEqual(unchanged(s.frames[3].block), before.frames[3].block)
  s = advance(f, s, next => next.frames.length === 3 && next.process?.phase === 'callback', 32)
  assert.deepEqual(
    s.frames.map((r: any) => r.goal),
    [18, 79, 61],
  )
  assert.equal(s.active, true)
  assert.deepEqual(callbacks, [
    'valid',
    'closed',
    'permission',
    'valid',
    'closed',
    'actor',
    'permission',
    'use',
    'postUse',
    'queue70',
  ])
  assert.equal(
    f.trace.some(row => row[0] === 'free' || row[0] === 'release'),
    false,
  )
  assert.deepEqual(unchanged(input), before, 'accepted original operands remain immutable')
})
test('native attack Portal12 permission or Use refusal cleans its actual movement parents without queuing an animation', () => {
  for (const rejected of ['permission', 'use']) {
    const f = approachFixture()
    let used = 0,
      queued = 0
    Object.assign(f.host, {
      portalValid: () => 1,
      blockerInteractable: () => 1,
      portalActorPermission: () => (rejected === 'permission' ? 0 : 1),
      portalPermissionProbe: () => 0,
      portalUse: () => {
        used++
        return 0
      },
      queuePortalAnimation: () => {
        queued++
        return 1
      },
    })
    const ended = advance(f, approachAt([18, 79, 61, 12], 1), next => !next.active && next.process === null, 40)
    assert.equal(used, rejected === 'use' ? 1 : 0)
    assert.equal(queued, 0)
    assert.equal(ended.frames.length, 0)
    assert.equal(f.trace.filter(row => row[0] === 'free').length, 1)
    assert.equal(
      f.trace.some(row => row[0] === 'release'),
      false,
    )
    assert.equal(
      f.trace.some(row => row[0] === 'cleanupMotion' && row[1] === 61),
      true,
    )
    assert.deepEqual(
      f.trace.filter(row => row[0] === 'cleanup').map(row => row[1]),
      [79, 18, 79, 18],
    )
  }
})

test('native Portal11 denial preserves zero-return feedback and never substitutes lockpicking or opening', () => {
  const f = approachFixture(),
    calls: string[] = []
  Object.assign(f.host, {
    portalValid: () => 1,
    blockerInteractable: () => 1,
    portalPermissionProbe: () => {
      calls.push('denied')
      return 1
    },
    portalPermissionFeedback: () => {
      calls.push('feedback')
      return 0
    },
    portalUse: () => {
      throw Error('unexpected Use')
    },
    queuePortalAnimation: () => {
      throw Error('unexpected opening')
    },
  })
  const ended = advance(f, approachAt([18, 79, 61, 11], 1), s => !s.active && s.process === null, 40)
  assert.equal(ended.frames.length, 0)
  assert.deepEqual(calls, ['denied', 'feedback'])
  assert.equal(
    f.trace.some(row => row[0] === 'added'),
    false,
    'literal428890 must not invent child13 or15',
  )
  assert.equal(f.trace.filter(row => row[0] === 'free').length, 1)
  assert.equal(
    f.trace.some(row => row[0] === 'release'),
    false,
  )
  assert.deepEqual(
    f.trace.filter(row => row[0] === 'cleanup').map(row => row[1]),
    [79, 18, 79, 18],
  )
})
