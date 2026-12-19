// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric native tables/ports composed with the genuine common216 scheduler.
// Authored ART observations exercise the interpreter, not a Source World,
// retail clip, H menu, HP/kit authority, successful path or timing benchmark.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalNpcHealingGoalRun'",
          "export * from './server/authority/OriginalNpcHealingCheckpoint'",
          "export {originalRandomBetween} from './shared/scripting/OriginalRandom'",
          "export {default as Scheduler} from './server/authority/OriginalAnimationScheduler'",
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
    _nodeModulePaths(root: string): string[]
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const commit = (r: any) => {
  r.preflightApply()
  r.apply()
  r.publish()
  r.discard()
}
const payload = () => ({
  self: { low: 1, high: 0 },
  target: { low: 2, high: 0 },
  kit: { low: 3, high: 0 },
  skillId: 10,
  goalFlags: 0x2000,
  rangeData: 0,
  word: 0xffffffff,
})
type Settings = {
  sourceWords?: boolean
  lane?: 'run' | 'heal'
  near?: boolean
  frameCount?: number
  actionFrame?: number
  fps?: number
  observation?: 'blocked' | 'frozen' | 'missing'
  begin?: number
  effectReturn?: number
  skillSucceeded?: boolean
}
function fixture(settings: Settings = {}) {
  const sourceAid = 0xd0102010,
    sourceAction = (word: number, action: number) => ((word & ~((31 << 6) | (31 << 14))) | (action << 6)) >>> 0,
    sourceFrame = (word: number, frame: number) => ((word & 0xfff83fff) | (frame << 14)) >>> 0
  const scheduler = new api.Scheduler(),
    seed = scheduler.begin(),
    key = seed.allocate(settings.lane ?? 'run', 'healer'),
    cell = seed.cell(key),
    scratch = seed.readScratch(key),
    run = api.createOriginalNpcHealingGoalRun(
      'healer',
      settings.sourceWords ? { ...payload(), word: sourceAid } : payload(),
      seed.view().clockNative,
      scratch.frameIntervalMs,
    ),
    data = {
      frame: 0,
      word: settings.sourceWords ? sourceAid : 0xffffffff,
      near: 0,
      effects: 0,
      cleanup: 0,
      freed: 0,
      cancelled: 0,
      after: 0,
      controlled: 0,
      debit: 0,
      advances: 0,
      finishes: 0,
      calls: [] as (string | number)[],
      effectsAt: [] as number[],
      added: [] as any[],
      removed: [] as number[],
      pops: [] as number[],
      kernelSuccess: false,
    },
    host: any = {
      guard(body: () => unknown) {
        return body()
      },
      validateActor(actorId: string) {
        assert.equal(actorId, 'healer')
      },
      validate(context: any) {
        assert.equal(context.state.actorId, 'healer')
        assert.equal(context.frame.skillId, 10)
      },
      recover(_context: any, row: any) {
        data.calls.push(row.callback)
        return 1
      },
      nearTarget(context: any) {
        data.near++
        assert.equal(context.frame.rangeData, 1)
        return settings.near === false ? 0 : 1
      },
      faceTarget() {
        data.word = settings.sourceWords ? ((data.word & ~(7 << 11)) | (3 << 11)) >>> 0 : 100
        return { result: 1, word: data.word, fps: null }
      },
      setAction(_context: any, action: number) {
        data.word = settings.sourceWords ? sourceAction(data.word, action) : 100 + action
        data.frame = 0
        data.calls.push('action:' + action)
        return { result: 1, word: data.word, fps: settings.sourceWords ? (action === 0 ? 6 : 7) : (settings.fps ?? 20) }
      },
      beginAnimation() {
        return { result: settings.begin ?? 1, fps: settings.sourceWords ? 7 : (settings.fps ?? 20) }
      },
      readAnimation() {
        return settings.observation
          ? { kind: settings.observation }
          : {
              kind: 'frame',
              aid: data.word,
              frame: data.frame,
              frameCount: settings.frameCount ?? 5,
              actionFrame: settings.actionFrame ?? 3,
            }
      },
      applyAnimationFrame(_context: any, aid: number, operation: string) {
        assert.equal(aid, data.word)
        if (operation === 'advance') {
          data.frame++
          data.advances++
          if (settings.sourceWords) data.word = sourceFrame(data.word, data.frame)
        } else {
          assert.equal(operation, 'finish')
          data.finishes++
        }
      },
      effect() {
        data.effects++
        data.effectsAt.push(data.frame)
        return { result: settings.effectReturn ?? 1, skillSucceeded: settings.skillSucceeded ?? false }
      },
      isControlledSlotActor() {
        data.controlled++
        return 0
      },
      debitPop4() {
        data.debit++
        return 0
      },
      cleanupRoot() {
        data.cleanup++
        if (settings.sourceWords) {
          data.word = sourceAction(data.word, 0)
          data.frame = 0
        }
        return 1
      },
      resetPathOnPop(_context: any, control: number) {
        data.pops.push(control)
      },
      resetPathOnTerminate() {
        data.calls.push('terminate-path')
      },
      goalAdded(context: any) {
        data.added.push({
          goal: context.frame.goal,
          range: context.frame.rangeData,
          word: context.frame.word,
          goalFlags: context.frame.goalFlags,
          kit: { ...context.frame.kit },
        })
      },
      goalRemoved(context: any) {
        data.removed.push(context.frame.goal)
      },
      rawInterruptMode() {
        return 0
      },
      cancelAnimationEvents() {
        data.cancelled++
      },
      freeSlot() {
        data.freed++
      },
      afterInterrupt() {
        data.after++
      },
      budgetInterrupt() {
        throw Error('unexpected100-callback interrupt')
      },
    }
  seed.schedule(key, run.dueNative)
  commit(seed.seal())
  return { scheduler, key, cell, host, data, run }
}
function frame(f: any, elapsed = 50) {
  const plan = f.scheduler.begin(),
    before = plan.view()
  let next = f.run
  const operations: (number | string | null)[] = [],
    states: any[] = []
  try {
    plan.advanceClock(elapsed, false)
    plan.beginPump()
    for (let events = 0; plan.peekDue(); events++) {
      assert.ok(events < 501)
      const dispatch = plan.takeDue(plan.peekDue().eventId)
      assert.equal(dispatch.key === f.key, true)
      for (let step = 0; ; step++) {
        assert.ok(step < 300, 'finite original callback/control continuation')
        const result = api.stepOriginalNpcHealingGoalRun(next, plan.view().clockNative, 'previous-event', f.host)
        operations.push(result.operation)
        states.push(result.state)
        next = result.state
        const scratch = plan.readScratch(f.key)
        plan.stageScratch(f.key, { ...scratch, frameIntervalMs: next.frameIntervalMs })
        if (result.status === 'continued') continue
        assert.equal(result.status === 'scheduled' || result.status === 'ended', true)
        if (result.status === 'scheduled') plan.schedule(f.key, next.dueNative)
        plan.finishEvent(f.key)
        if (result.status === 'ended') {
          plan.cancelEvents(f.key)
          plan.release(f.key)
        }
        break
      }
    }
    plan.finishPump()
    const receipt = plan.seal()
    commit(receipt)
    f.run = next
    return { before, after: f.scheduler.snapshot(), operations, states }
  } catch (error) {
    plan.discard()
    throw error
  }
}
function complete(f: any, maximum = 30) {
  const frames = []
  for (let count = 0; f.run.active; count++) {
    assert.ok(count < maximum, 'bounded authored clip completion')
    frames.push(frame(f))
  }
  return frames
}
const numeric = (value: unknown) => JSON.parse(JSON.stringify(value))
const errors = (body: () => unknown) =>
  assert.throws(body, (error: any) => error?.code === 'UNSUPPORTED_ORIGINAL_NPC_HEALING_GOAL')

test('native healing tables preserve all512 bytes and false-before-true branch fields', () => {
  for (const [id, hash] of [
    [33, 'dde98161395e1b2d411a49ebec13326be54727f04125745e86cb3f1a3ae1ebf0'],
    [34, '81c9ac14a8c9a01e23139924b56748146a4504cc57d83e437ce0d7f3e69cbe88'],
  ] as const) {
    const table = api.readOriginalNpcHealingGoalTable(id),
      bytes = Buffer.alloc(512)
    assert.equal(table.rows.length, 15)
    table.header.forEach((word: number, index: number) => bytes.writeInt32LE(word, index * 4))
    table.rows.forEach((row: any, index: number) => {
      const offset = 32 + index * 32
      bytes.writeUInt32LE(row.callback, offset)
      bytes.writeInt32LE(row.params[0], offset + 4)
      bytes.writeInt32LE(row.params[1], offset + 8)
      bytes.writeInt32LE(row.argument, offset + 12)
      bytes.writeUInt32LE(row.falseState, offset + 16)
      bytes.writeInt32LE(row.falseDelay, offset + 20)
      bytes.writeUInt32LE(row.trueState, offset + 24)
      bytes.writeInt32LE(row.trueDelay, offset + 28)
    })
    assert.equal(createHash('sha256').update(bytes).digest('hex'), hash)
    assert.equal(Object.isFrozen(table.rows[0].params), true)
  }
  const parent = api.readOriginalNpcHealingGoalTable(33),
    child = api.readOriginalNpcHealingGoalTable(34)
  assert.deepEqual(
    [parent.rows[1].falseState, parent.rows[1].trueState, parent.rows[6].falseState, parent.rows[6].trueState],
    [3, 5, 0x70000022, 0x70000056],
  )
  assert.deepEqual(
    [child.rows[1].falseState, child.rows[1].falseDelay, child.rows[1].trueState, child.rows[6].trueDelay],
    [8, -2, 6, -2],
  )
})

test('actual common216 cell dispatch runs33 replacement and action-frame skill effect once even when the skill outcome is unsuccessful', () => {
  const f = fixture({ actionFrame: 3, frameCount: 5, effectReturn: 1, skillSucceeded: false }),
    frames = complete(f),
    events = f.scheduler.snapshot()
  assert.deepEqual(
    [f.data.effects, f.data.effectsAt[0], f.data.advances, f.data.finishes, f.data.near],
    [1, 3, 4, 1, 1],
  )
  assert.equal(f.data.kernelSuccess, false, 'the outer native callback return is independent of a skill-roll success')
  assert.deepEqual(f.data.added, [
    { goal: 34, range: 1, word: 0xffffffff, goalFlags: 0x2000, kit: { low: 3, high: 0 } },
  ])
  assert.deepEqual(f.data.removed, [33, 34])
  assert.equal(f.data.calls.includes('action:12'), true)
  assert.equal(f.data.calls.includes('action:0'), true)
  assert.deepEqual([f.data.cleanup, f.data.freed, f.data.cancelled, f.data.after], [2, 1, 1, 1])
  const effect = frames
    .flatMap(row => row.states)
    .find((s: any) => s.process?.phase === 'control' && s.frames[0]?.goal === 34 && s.currentState === 6)
  assert.equal(effect.process.control, 0x10000000)
  assert.equal((effect.flags & 8) !== 0, true)
  assert.equal((effect.flags & 0x40000) !== 0, false)
  assert.equal(events.cells.length, 0)
  assert.equal(events.main.length, 0)
  assert.equal(events.pending.length, 0)
  assert.equal(events.scheduled, events.consumed + events.cancelled)
  assert.equal(events.clockNative, frames.length * 50 * 8)
  assert.equal(f.cell.slot, 0)
  assert.equal(f.cell.lane, 'run')
  assert.equal(
    events.physicalScratch[f.cell.slot].frameIntervalMs,
    50,
    'actual common physical interval survives release',
  )
  const success = fixture({ skillSucceeded: true }),
    successFrames = complete(success),
    flag = successFrames
      .flatMap(row => row.states)
      .find((s: any) => s.process?.phase === 'control' && s.frames[0]?.goal === 34 && s.currentState === 6)
  assert.equal(
    (flag.flags & 0x40000) !== 0,
    true,
    'only exact payload skill-success bit sets40000; no HP-delta field exists in this API',
  )
  success.scheduler.dispose()
  f.scheduler.dispose()
})

test('false native near-ray cannot skip reached pathfinding and callback failure preserves input and committed common queues', () => {
  const f = fixture({ near: false }),
    run = numeric(f.run),
    before = f.scheduler.snapshot()
  errors(() => frame(f))
  assert.equal(f.data.near, 1)
  assert.equal(f.data.effects, 0)
  assert.deepEqual(numeric(f.run), run)
  assert.deepEqual(f.scheduler.snapshot(), before)
  const g = fixture(),
    snapshot = g.scheduler.snapshot(),
    state = numeric(g.run)
  g.host.nearTarget = () => {
    throw undefined
  }
  let threw = false,
    value: unknown
  try {
    frame(g)
  } catch (error) {
    threw = true
    value = error
  }
  assert.equal(threw, true)
  assert.equal(value === undefined, true)
  assert.deepEqual(numeric(g.run), state)
  assert.deepEqual(g.scheduler.snapshot(), snapshot)
  f.scheduler.dispose()
  g.scheduler.dispose()
})

test('native action-frame zero and missing ART never fabricate effect while begin-false still executes both433270 operations', () => {
  const absent = fixture({ actionFrame: 0, frameCount: 4 })
  complete(absent)
  assert.equal(absent.data.effects, 0)
  assert.equal(absent.data.advances, 3)
  assert.equal(absent.data.finishes, 1)
  const missing = fixture({ observation: 'missing' })
  complete(missing)
  assert.equal(missing.data.effects, 0)
  assert.equal(missing.data.advances, 0)
  assert.equal(missing.data.calls.includes('action:0'), true)
  const blocked = fixture({ begin: 0 })
  delete blocked.host.effect
  delete blocked.host.readAnimation
  complete(blocked)
  assert.deepEqual(
    [blocked.data.controlled, blocked.data.debit, blocked.data.effects, blocked.data.cleanup],
    [1, 1, 0, 3],
  )
  const invalid = fixture({ fps: 0 }),
    before = invalid.scheduler.snapshot()
  errors(() => frame(invalid))
  assert.deepEqual(invalid.scheduler.snapshot(), before)
  absent.scheduler.dispose()
  missing.scheduler.dispose()
  blocked.scheduler.dispose()
  invalid.scheduler.dispose()
})

test('native effect refusal terminates with real cleanup twice and exposes post-goal tail failures rather than substituting a noop', () => {
  const f = fixture({ effectReturn: 0 }),
    frames = complete(f)
  assert.equal(f.data.effects, 1)
  assert.equal(f.data.cleanup, 3)
  assert.equal(f.data.calls.includes('action:0'), false)
  const effect = frames
    .flatMap(row => row.states)
    .find((s: any) => s.process?.phase === 'control' && s.currentState === 6 && s.frames[0]?.goal === 34)
  assert.equal(effect.process.control, 0x90000000)
  assert.equal(f.data.calls.includes('terminate-path'), true)
  const g = fixture({ begin: 0 }),
    before = g.scheduler.snapshot()
  g.host.afterInterrupt = () => {
    throw Error('actual fidget branch is unsupported')
  }
  assert.throws(() => frame(g), /fidget branch is unsupported/)
  assert.deepEqual(g.scheduler.snapshot(), before)
  const stopped = fixture()
  frame(stopped)
  assert.equal(stopped.data.effects, 0)
  const plan = stopped.scheduler.begin(),
    clock = plan.view().clockNative
  let run = api.interruptOriginalNpcHealingGoalRun(stopped.run, clock)
  stopped.host.cancelAnimationEvents = () => {
    stopped.data.cancelled++
    plan.cancelEvents(stopped.key)
  }
  stopped.host.freeSlot = () => {
    stopped.data.freed++
    plan.release(stopped.key)
  }
  for (let count = 0; run.process; count++) {
    assert.ok(count < 100)
    run = api.stepOriginalNpcHealingGoalRun(run, clock, 'current', stopped.host).state
  }
  commit(plan.seal())
  assert.deepEqual([run.active, stopped.data.effects, stopped.data.after, stopped.data.cleanup], [false, 0, 0, 2])
  assert.equal(stopped.scheduler.snapshot().cells.length, 0)
  f.scheduler.dispose()
  g.scheduler.dispose()
  stopped.scheduler.dispose()
})

test('numeric continuations require their accepted event clock and reject unknown state getters without invoking them', () => {
  const f = fixture(),
    first = api.stepOriginalNpcHealingGoalRun(f.run, 8, 'previous-event', f.host)
  assert.equal(first.status, 'continued')
  errors(() => api.stepOriginalNpcHealingGoalRun(first.state, 16, 'previous-event', f.host))
  errors(() => api.stepOriginalNpcHealingGoalRun(first.state, 8, 'current', f.host))
  let gets = 0
  const fake = { ...f.run }
  Object.defineProperty(fake, 'frames', {
    enumerable: true,
    get() {
      gets++
      return f.run.frames
    },
  })
  errors(() => api.stepOriginalNpcHealingGoalRun(fake, 8, 'previous-event', f.host))
  assert.equal(gets, 0)
  const unchanged = api.stepOriginalNpcHealingGoalRun(f.run, 0, 'previous-event', f.host)
  assert.equal(unchanged.status, 'not-due')
  assert.equal(unchanged.state === f.run, true)
  f.scheduler.dispose()
})

// These are numeric VM/common216 persistence tests. The canonical counters
// below are independently owned test state; they do not impersonate Resources,
// GenericUses, References, a Source restore candidate, or public Save support.
function persistentFixture() {
  const f = fixture({ lane: 'heal', skillSucceeded: true })
  Object.assign(f.data, { rng: 3511226457, hp: 20, uses: 10 })
  const effect = f.host.effect
  f.host.effect = (...args: unknown[]) => {
    const data = f.data as any
    for (let count = 0; count < 2; count++) data.rng = api.originalRandomBetween(data.rng, 1, 100).seed
    data.hp = Math.min(30, data.hp + 20)
    data.uses--
    return effect(...args)
  }
  return f as any
}
function boundary(f: any) {
  const plan = f.scheduler.begin()
  try {
    if (plan.view().phase === 'idle') {
      plan.advanceClock(50, false)
      plan.beginPump()
    }
    const due = plan.peekDue()
    if (!due) {
      plan.finishPump()
      commit(plan.seal())
      return null
    }
    plan.takeDue(due.eventId)
    const result = api.stepOriginalNpcHealingGoalRun(
      f.run,
      f.run.process?.animationMs ?? plan.view().clockNative,
      'current',
      f.host,
    )
    const scratch = plan.readScratch(f.key)
    plan.stageScratch(f.key, { ...scratch, frameIntervalMs: result.state.frameIntervalMs })
    if (result.operation === 'schedule') plan.schedule(f.key, result.state.dueNative)
    if (result.state.process === null) {
      plan.finishEvent(f.key)
      if (!result.state.active) {
        assert.equal(f.data.freed > 0, true)
        plan.release(f.key)
      }
    }
    commit(plan.seal())
    f.run = result.state
    return result
  } catch (error) {
    plan.discard()
    throw error
  }
}
function numericCheckpoint(f: any) {
  const scheduler = f.scheduler.checkpoint(),
    reference = (sourcePath: string, typeId: number, prototypeId: number, low: number) => ({
      key: 'authored:' + sourcePath,
      incarnation: 1,
      handle: { low, high: 0 },
      sourcePath,
      currentObjectId: '0200000000000000' + String(low).padStart(32, '0'),
      rawObjectId: '0200000000000000' + String(low).padStart(32, '0'),
      typeId,
      prototypeId,
      active: true,
    }),
    image = {
      version: 2,
      profile: 'source-npc17102-healing-animation-checkpoint-v1',
      contentIdentity: 'a'.repeat(64),
      currentAid: f.data.word,
      scheduler,
      cell:
        f.run.active || f.run.process
          ? {
              common: { slot: f.cell.slot, generation: f.cell.generation, allocationSerial: f.cell.allocationSerial },
              kitSourcePath: 'kit',
              invocation: {
                scriptId: 'owned:healing',
                attachmentId: 'healer#9',
                attachmentPoint: 9,
                attacheeId: 'healer',
                triggererId: '0',
                extraId: null,
                playerId: '0',
              },
              state: f.run,
              freed: f.data.freed > 0,
              references: {
                self: reference('healer', 16, 17102, 1),
                target: reference('player', 15, 16086, 2),
                kit: reference('kit', 14, 15199, 3),
              },
            }
          : null,
    }
  return api.readOriginalNpcHealingCheckpoint(image, scheduler)
}
function finishBoundaries(f: any) {
  for (let count = 0; f.run.active || f.run.process || f.scheduler.readView().phase === 'pumping'; count++) {
    assert.ok(count < 1000, 'bounded authored persistence continuation')
    boundary(f)
  }
}
function restoreNumeric(saved: any, data: any) {
  const f = persistentFixture(),
    receipt = f.scheduler.prepareCheckpointRestore(saved.scheduler)
  const accepted = api.readOriginalNpcHealingCheckpoint(saved, receipt.view)
  assert.equal(accepted.cell !== null, true)
  const common = receipt.cells[0]
  assert.equal(common.lane, 'heal')
  commit(receipt)
  f.key = common.key
  f.cell = common
  f.run = accepted.cell.state
  Object.assign(f.data, numeric(data))
  return f
}

test('numeric H checkpoints preserve every reached native33/34 continuation and actual common216 pumping state', () => {
  const f = persistentFixture(),
    phases = new Set<string>(),
    images: any[] = []
  try {
    images.push(numericCheckpoint(f))
    for (let count = 0; f.run.active || f.run.process || f.scheduler.readView().phase === 'pumping'; count++) {
      assert.ok(count < 1000)
      boundary(f)
      const image = numericCheckpoint(f)
      images.push(image)
      if (image.cell?.state.process) phases.add(image.cell.state.process.phase)
      assert.deepEqual(image.scheduler, f.scheduler.checkpoint())
      assert.equal(Object.isFrozen(image), true)
      if (image.cell) assert.equal(Object.isFrozen(image.cell.state), true)
    }
    for (const phase of [
      'callback',
      'control',
      'pop-cleanup',
      'pop',
      'cancel-events',
      'reverse-cleanup',
      'finish',
      'post-interrupt',
      'schedule',
    ])
      assert.equal(phases.has(phase), true, phase)
    assert.equal(
      images.some(
        image =>
          image.cell?.freed && image.cell.state.active === false && image.cell.state.process.phase === 'post-interrupt',
      ),
      true,
    )
    for (const phase of ['cancel-events', 'reverse-cleanup', 'finish'])
      assert.equal(
        images.some(
          image =>
            image.cell?.state.active &&
            image.cell.state.frames.length === 0 &&
            image.cell.state.process?.phase === phase,
        ),
        true,
        'genuine empty pop/free tail ' + phase,
      )
    assert.equal(
      images.some(image => (image.cell?.state.flags & 0x40000) !== 0),
      true,
    )
    assert.deepEqual([f.data.effects, f.data.hp, f.data.uses], [1, 30, 9])
    assert.equal(images.at(-1).cell, null)
  } finally {
    f.scheduler.dispose()
  }
})

test('fresh numeric H/common restore before and after effect resumes without repeating RNG or canonical test writes', () => {
  for (const afterEffect of [false, true]) {
    const original = persistentFixture()
    let restored: any
    try {
      for (let count = 0; ; count++) {
        assert.ok(count < 1000)
        boundary(original)
        if (
          original.run.frames[0]?.goal === 34 &&
          original.run.currentState === 6 &&
          original.run.process?.phase === (afterEffect ? 'control' : 'callback')
        )
          break
      }
      const saved = numericCheckpoint(original),
        canonical = numeric(original.data),
        input = numeric(saved)
      assert.equal(original.data.effects, afterEffect ? 1 : 0)
      restored = restoreNumeric(saved, canonical)
      finishBoundaries(original)
      finishBoundaries(restored)
      assert.deepEqual(numeric(restored.data), numeric(original.data))
      assert.deepEqual(restored.scheduler.checkpoint(), original.scheduler.checkpoint())
      assert.deepEqual(
        [restored.data.effects, restored.data.hp, restored.data.uses, restored.data.rng],
        [1, 30, 9, 1155788787],
      )
      assert.deepEqual(numeric(saved), input, 'restore never rewrites the saved numeric image')
    } finally {
      original.scheduler.dispose()
      restored?.scheduler.dispose()
    }
  }
})

test('numeric H conservation refuses malformed lineage, slots, events, flags and getters without mutating real common216 state', () => {
  const f = persistentFixture()
  try {
    const saved = numericCheckpoint(f),
      before = f.scheduler.checkpoint(),
      mutations: [string, (value: any) => void][] = [
        ['empty scheduled frame', value => (value.cell.state.frames = [])],
        ['generation', value => value.cell.common.generation++],
        ['missing event', value => (value.scheduler.main = [])],
        ['duplicate event', value => value.scheduler.main.push({ ...value.scheduler.main[0] })],
        ['orphan store', value => (value.cell = null)],
        ['kit source', value => (value.cell.kitSourcePath = 'another-kit')],
        ['operand', value => (value.cell.state.frames[0].kit.low = 99)],
        ['unknown flags', value => (value.cell.state.flags |= 0x80000000)],
        ['free state', value => (value.cell.freed = true)],
        ['attachment', value => (value.cell.invocation.attachmentId = 'foreign#9')],
        ['extra input', value => (value.extra = true)],
        ['unjoined scratch target', value => (value.scheduler.physicalScratch[0].extraTarget = { low: 999, high: 0 })],
      ]
    for (const [label, change] of mutations) {
      const bad = numeric(saved)
      change(bad)
      assert.throws(
        () => api.readOriginalNpcHealingCheckpoint(bad, bad.scheduler),
        (error: any) =>
          ['UNSUPPORTED_ORIGINAL_NPC_HEALING_CHECKPOINT', 'UNSUPPORTED_ORIGINAL_NPC_HEALING_GOAL'].includes(
            error?.code,
          ),
        label,
      )
      assert.deepEqual(f.scheduler.checkpoint(), before, label)
    }
    for (let count = 0; f.run.process?.phase !== 'control'; count++) {
      assert.ok(count < 50)
      boundary(f)
    }
    const controlled = numericCheckpoint(f),
      controlBefore = f.scheduler.checkpoint()
    for (const [label, change] of [
      ['empty control frame', (value: any) => (value.cell.state.frames = [])],
      [
        'empty callback frame',
        (value: any) => {
          value.cell.state.frames = []
          value.cell.state.process.phase = 'callback'
        },
      ],
      ['unrelated callback control', (value: any) => (value.cell.state.process.control = 0x30000000)],
      ['mismatched callback delay', (value: any) => (value.cell.state.process.delay = 0xffffffff)],
      ['payload/event deadline', (value: any) => value.cell.state.dueNative++],
    ] as [string, (value: any) => void][]) {
      const malformed = numeric(controlled)
      change(malformed)
      assert.throws(
        () => api.readOriginalNpcHealingCheckpoint(malformed, malformed.scheduler),
        (error: any) => error?.code === 'UNSUPPORTED_ORIGINAL_NPC_HEALING_CHECKPOINT',
        label,
      )
      assert.deepEqual(f.scheduler.checkpoint(), controlBefore, label)
    }
    let reads = 0
    const bad = numeric(saved)
    Object.defineProperty(bad.cell, 'state', {
      enumerable: true,
      get() {
        reads++
        return saved.cell.state
      },
    })
    assert.throws(() => api.readOriginalNpcHealingCheckpoint(bad, bad.scheduler))
    assert.equal(reads, 0)
    // The actual existing scheduler receipt is reversible and is the sole
    // minter of restored private keys; no saved key object is ever admitted.
    const other = persistentFixture()
    try {
      boundary(other)
      const previous = other.scheduler.checkpoint(),
        receipt = other.scheduler.prepareCheckpointRestore(saved.scheduler)
      receipt.preflightApply()
      receipt.apply()
      receipt.preflightRollback()
      receipt.rollback()
      receipt.discard()
      assert.deepEqual(other.scheduler.checkpoint(), previous)
    } finally {
      other.scheduler.dispose()
    }
  } finally {
    f.scheduler.dispose()
  }
})

// These owned ports reproduce the defining Source host's action/frame/cleanup
// arithmetic. The actual VM/common owner creates every boundary below. This
// is body conservation evidence, not Source, HP, Uses, or public Save authority.
const sourceClips = {
  standing: { frameCount: 1, actionFrame: 0, frameIntervalMs: 166 },
  skill: { frameCount: 9, actionFrame: 8, frameIntervalMs: 142 },
}
const sourceAction = (word: number) => (word >>> 6) & 31,
  sourceFrame = (word: number) => (word >>> 14) & 31
function sourceBodyTrace(settings: Settings = {}) {
  const f = fixture({
      lane: 'heal',
      sourceWords: true,
      frameCount: 9,
      actionFrame: 8,
      skillSucceeded: true,
      ...settings,
    }),
    rows: any[] = [],
    picked = new Map<string, any>(),
    effectsAt: Record<string, number> = {}
  try {
    for (let count = 0; ; count++) {
      assert.ok(count < 1000)
      const image = numericCheckpoint(f),
        s = image.cell?.state,
        p = s?.process,
        frame = s?.frames[0],
        action = sourceAction(image.currentAid),
        artFrame = sourceFrame(image.currentAid)
      api.assertOriginalNpcHealingCheckpointBody(image, sourceClips)
      rows.push({
        action,
        frame: artFrame,
        payload: frame ? sourceAction(frame.word) : null,
        payloadFrame: frame ? sourceFrame(frame.word) : null,
        rotation: (image.currentAid >>> 11) & 7,
        goal: frame?.goal ?? null,
        row: s?.currentState ?? null,
        flags: s?.flags ?? 0,
        phase: p?.phase ?? null,
        cleanupIndex: p?.cleanupIndex ?? null,
      })
      const save = (label: string) => {
        if (!picked.has(label)) {
          picked.set(label, numeric(image))
          effectsAt[label] = f.data.effects
        }
      }
      if (frame?.goal === 34 && p === null && artFrame === 3) save('scheduled3')
      if (frame?.goal === 34 && s.currentState === 7 && p === null && image.scheduler.phase === 'idle')
        save('scheduledCleanup')
      if (frame?.goal === 34 && s.currentState === 7 && p?.phase === 'schedule') save('cleanupDelay')
      if (frame?.goal === 34 && s.currentState === 6 && p?.phase === 'callback') save('beforeEffect')
      if (frame?.goal === 34 && s.currentState === 6 && p?.phase === 'control') save('afterEffect')
      if (frame?.goal === 34 && s.currentState === 5 && p?.phase === 'callback' && artFrame === 8) save('beforeGate')
      if (frame?.goal === 34 && s.currentState === 1 && p?.phase === 'control' && (s.flags & 0x10) === 0)
        save('afterLastRead')
      if (frame?.goal === 34 && s.currentState === 7 && p?.phase === 'control') save('afterStandingReset')
      if (p?.phase === 'terminate' && frame && sourceAction(frame.word) === 12) save('cleanupOldPayload')
      if (image.cell?.freed) save('freed')
      if (!f.run.active && !f.run.process && f.scheduler.readView().phase === 'idle') break
      boundary(f)
    }
    return { rows, picked, effectsAt, effects: f.data.effects }
  } finally {
    f.scheduler.dispose()
  }
}

test('Source-word VM body conservation preserves scheduled frames, action gates and stale payload after real cleanup', () => {
  const normal = sourceBodyTrace()
  for (const label of [
    'scheduled3',
    'scheduledCleanup',
    'cleanupDelay',
    'beforeGate',
    'beforeEffect',
    'afterEffect',
    'afterLastRead',
    'afterStandingReset',
    'freed',
  ])
    assert.equal(normal.picked.has(label), true, label)
  assert.equal(
    normal.rows.some(r => r.action === 12 && r.frame === 3 && r.payload === 12 && r.payloadFrame === 0),
    true,
  )
  assert.equal(
    normal.rows.some(
      r =>
        r.goal === 34 &&
        r.row === 5 &&
        r.phase === 'callback' &&
        r.frame === 8 &&
        (r.flags & 4) !== 0 &&
        (r.flags & 8) === 0,
    ),
    true,
  )
  assert.equal(
    normal.rows.some(
      r => r.goal === 34 && r.row === 6 && r.phase === 'control' && r.frame === 8 && (r.flags & 0x40000) !== 0,
    ),
    true,
  )
  const pending = normal.picked.get('scheduledCleanup'),
    delay = normal.picked.get('cleanupDelay')
  assert.deepEqual(
    [
      pending.cell.state.currentState,
      pending.cell.state.process,
      sourceAction(pending.currentAid),
      sourceFrame(pending.currentAid),
    ],
    [7, null, 12, 8],
  )
  assert.deepEqual(
    [
      pending.scheduler.phase,
      pending.scheduler.inFlight,
      pending.scheduler.main.length + pending.scheduler.pending.length,
    ],
    ['idle', null, 1],
  )
  assert.deepEqual(
    [delay.cell.state.process.control, delay.cell.state.process.delay, delay.cell.state.process.yielding],
    [8, 0xfffffffe, false],
  )
  const restored = fixture({ lane: 'heal', sourceWords: true, frameCount: 9, actionFrame: 8, skillSucceeded: true })
  try {
    const receipt = restored.scheduler.prepareCheckpointRestore(pending.scheduler),
      accepted = api.readOriginalNpcHealingCheckpoint(pending, receipt.view),
      common = receipt.cells[0]
    commit(receipt)
    restored.key = common.key
    restored.cell = common
    restored.run = accepted.cell.state
    restored.data.word = accepted.currentAid
    restored.data.frame = 8
    assert.equal(normal.effectsAt.scheduledCleanup, 1)
    restored.data.effects = normal.effectsAt.scheduledCleanup!
    for (
      let count = 0;
      restored.run.active || restored.run.process || restored.scheduler.readView().phase === 'pumping';
      count++
    ) {
      assert.ok(count < 100)
      api.assertOriginalNpcHealingCheckpointBody(numericCheckpoint(restored), sourceClips)
      boundary(restored)
    }
    assert.deepEqual(
      [sourceAction(restored.data.word), sourceFrame(restored.data.word), restored.data.effects],
      [0, 0, normal.effectsAt.scheduledCleanup],
      'published cleanup-delay restoration resets Standing without replaying its already completed effect',
    )
  } finally {
    restored.scheduler.dispose()
  }
  for (const settings of [{ effectReturn: 0 }, { begin: 0 }]) {
    const aborted = sourceBodyTrace(settings),
      cleanup = aborted.picked.get('cleanupOldPayload')
    assert.ok(cleanup, 'real forward-cleanup retains its old Pickpocket payload')
    const forward = aborted.rows.findIndex(r => r.phase === 'forward-cleanup')
    assert.equal(forward >= 0, true)
    assert.equal(aborted.rows[forward].cleanupIndex, 0)
    assert.deepEqual(
      [
        aborted.rows[forward].action,
        aborted.rows[forward + 1].phase,
        aborted.rows[forward + 1].action,
        aborted.rows[forward + 1].payload,
      ],
      [12, 'terminate', 0, 12],
      'one admitted frame changes directly from pre-cleanup Pickpocket to terminate Standing with old payload',
    )
    assert.deepEqual(
      [
        sourceAction(cleanup.currentAid),
        sourceFrame(cleanup.currentAid),
        sourceAction(cleanup.cell.state.frames[0].word),
        sourceFrame(cleanup.cell.state.frames[0].word),
      ],
      [0, 0, 12, 0],
    )
    if (settings.effectReturn === 0)
      assert.equal(
        (cleanup.cell.state.flags & 0x10) !== 0,
        true,
        'cleanup writes Standing without erasing the animating flag',
      )
    assert.equal(
      aborted.rows.some(r => r.phase === 'post-interrupt' && r.action === 0 && r.frame === 0),
      true,
    )
  }
})

test('Source body conservation rejects independent valid AIDs, early action flags and wrong payload rotation without changing the image', () => {
  const normal = sourceBodyTrace(),
    aborted = sourceBodyTrace({ effectReturn: 0 }),
    mutations: [string, string, (image: any) => void][] = [
      [
        'scheduled3',
        'animating Standing',
        (v: any) => {
          v.currentAid = (v.currentAid & ~((31 << 6) | (31 << 14))) >>> 0
        },
      ],
      [
        'scheduled3',
        'early flag4',
        (v: any) => {
          v.cell.state.flags |= 4
        },
      ],
      [
        'scheduled3',
        'early flag8',
        (v: any) => {
          v.cell.state.flags |= 8
        },
      ],
      [
        'scheduled3',
        'payload frame',
        (v: any) => {
          v.cell.state.frames[0].word = (v.cell.state.frames[0].word | (1 << 14)) >>> 0
        },
      ],
      [
        'scheduled3',
        'payload rotation',
        (v: any) => {
          v.cell.state.frames[0].word = (v.cell.state.frames[0].word ^ (1 << 11)) >>> 0
        },
      ],
      [
        'scheduled3',
        'ART interval',
        (v: any) => {
          v.cell.state.frameIntervalMs++
          v.scheduler.physicalScratch[v.cell.common.slot].frameIntervalMs++
        },
      ],
      [
        'beforeGate',
        'premature effect',
        (v: any) => {
          v.cell.state.flags |= 8
        },
      ],
      [
        'beforeEffect',
        'premature success',
        (v: any) => {
          v.cell.state.flags |= 0x40000
        },
      ],
      [
        'afterEffect',
        'early current frame',
        (v: any) => {
          v.currentAid = ((v.currentAid & ~(31 << 14)) | (3 << 14)) >>> 0
        },
      ],
      [
        'afterLastRead',
        'stale animating flag',
        (v: any) => {
          v.cell.state.flags |= 0x10
        },
      ],
      [
        'cleanupDelay',
        'unrelated cleanup-delay control',
        (v: any) => {
          v.cell.state.process.control = 0x10000000
        },
      ],
      [
        'cleanupDelay',
        'missing cleanup delay',
        (v: any) => {
          v.cell.state.process.delay = 0
        },
      ],
      [
        'cleanupDelay',
        'wrong cleanup yield',
        (v: any) => {
          v.cell.state.process.yielding = true
        },
      ],
      [
        'scheduledCleanup',
        'premature Standing cleanup',
        (v: any) => {
          v.currentAid = (v.currentAid & ~((31 << 6) | (31 << 14))) >>> 0
        },
      ],
      [
        'scheduledCleanup',
        'wrong cleanup entry',
        (v: any) => {
          v.cell.state.currentState = 0
        },
      ],
      [
        'afterStandingReset',
        'stale Pickpocket body',
        (v: any) => {
          v.currentAid = (v.currentAid | (12 << 6)) >>> 0
        },
      ],
    ]
  for (const [label, detail, change] of mutations) {
    const image = numeric(normal.picked.get(label)),
      before = numeric(image)
    change(image)
    const changed = numeric(image)
    assert.throws(
      () => api.assertOriginalNpcHealingCheckpointBody(image, sourceClips),
      (error: any) => error?.code === 'UNSUPPORTED_ORIGINAL_NPC_HEALING_CHECKPOINT',
      detail,
    )
    assert.deepEqual(image, changed, 'readonly refusal ' + detail)
    assert.notDeepEqual(image, before, detail)
  }
  const cleanup = numeric(aborted.picked.get('cleanupOldPayload'))
  cleanup.currentAid = cleanup.cell.state.frames[0].word
  const invalidCleanup = numeric(cleanup)
  assert.throws(
    () => api.assertOriginalNpcHealingCheckpointBody(cleanup, sourceClips),
    (error: any) => error?.code === 'UNSUPPORTED_ORIGINAL_NPC_HEALING_CHECKPOINT',
  )
  assert.deepEqual(
    cleanup,
    invalidCleanup,
    'the invalid cleanup body is refused without mutation regardless of which conservation guard rejects first',
  )
})
