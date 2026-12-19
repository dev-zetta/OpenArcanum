// SPDX-License-Identifier: GPL-3.0-or-later
// Owned goal programs composed with the real scheduler and world transaction.
// These tests grant no Source actor, script or physical writer admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Api = typeof import('../src/server/authority/OriginalAnimationScheduler') &
  typeof import('../src/server/authority/OriginalSpellGoalEngine') &
  typeof import('../src/server/authority/OriginalSpellGoalContent') &
  typeof import('../dist-types/server/authority/AuthorityWorldCommit') & {
    Scheduler: typeof import('../src/server/authority/OriginalAnimationScheduler').default
    Goals: typeof import('../src/server/authority/OriginalSpellGoalEngine').default
  }
type Plan = import('../src/server/authority/OriginalAnimationScheduler').OriginalAnimationSchedulerPlan
type Cell = import('../src/server/authority/OriginalAnimationScheduler').OriginalAnimationCellKey
type Goal = import('../src/server/authority/OriginalSpellGoalEngine').OriginalSpellGoalKey
type Host = import('../src/server/authority/OriginalSpellGoalEngine').OriginalSpellGoalHost
let api: Api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {default as Scheduler} from './server/authority/OriginalAnimationScheduler'; export {default as Goals} from './server/authority/OriginalSpellGoalEngine'; export * from './server/authority/OriginalSpellGoalContent'; export * from './server/authority/AuthorityWorldCommit'",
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
const clock = (p: Plan) => {
  const v = p.view()
  return { clockNative: v.clockNative, pumpRemainder: v.pumpRemainder }
}
function commit(parts: Parameters<Api['prepareAuthorityWorldCommit']>[0]): void {
  const r = api.prepareAuthorityWorldCommit(parts)
  r.preflightApply()
  r.apply()
  r.publish()
  r.discard()
}
function ref(n: number) {
  const b = Buffer.alloc(24)
  b.writeInt16LE(n ? 3 : 0)
  b.writeUInt32LE(n, 8)
  b.writeInt32LE(7, 20)
  return {
    currentHandle: { low: n, high: 0 },
    saved: { rawObjectId: b.toString('hex'), location: { low: n + 10, high: 0 }, mapId: 7, reservedTail: '00000000' },
  }
}
const start = (id: number): import('../src/server/authority/OriginalSpellGoalEngine').OriginalSpellGoalStart => ({
  objects: [ref(id), ref(id + 1), ref(0), ref(0), ref(0)],
  spellRunId: id,
  capturedTargetLocation: { low: 0, high: 0 },
})
function row(b: Buffer, index: number, callback: number, yes: number, no = 0x90000000) {
  const at = 32 + index * 32
  b.writeUInt32LE(callback, at)
  const params = callback === 0x429b50 || callback === 0x429bc0 ? [0, 1, -1] : [-1, -1, -1]
  params.forEach((n, i) => b.writeInt32LE(n, at + 4 + i * 4))
  b.writeUInt32LE(no, at + 16)
  b.writeUInt32LE(yes, at + 24)
}
async function fixture() {
  const f = Buffer.alloc(512),
    o = Buffer.alloc(512)
  f.writeInt32LE(3)
  f.writeInt32LE(3, 4)
  f.writeInt32LE(1, 8)
  row(f, 0, 0x429b50, 2)
  row(f, 1, 0x429bc0, 3)
  row(f, 2, 0x4246c0, 0x7000001b)
  // Literal RET1 ends the owned ordinary frame. No retail table is reproduced.
  o.writeInt32LE(1)
  o.writeInt32LE(4, 4)
  row(o, 0, 0x4246c0, 0x90000000)
  const hash = (b: Buffer) => createHash('sha256').update(b).digest('hex'),
    content = await api.loadOriginalSpellGoalContent(
      {
        format: 'openarcanum-original-spell-goals',
        version: 1,
        profile: 'original-item-spell-goals-v1',
        sources: {
          friendly: { path: 'owned/f.bin', sourceEntry: 'Arcanum.exe/005AE7D0-005AE9D0', sha256: hash(f) },
          ordinary: { path: 'owned/o.bin', sourceEntry: 'Arcanum.exe/005A8BD0-005A8DD0', sha256: hash(o) },
        },
      },
      {
        async readBytes(name) {
          return name === 'owned/f.bin' ? f : o
        },
      },
    )
  const goals = new api.Goals(content),
    scheduler = new api.Scheduler()
  goals.bindSharedScheduler()
  const calls: number[] = [],
    host: Host = {
      validate() {},
      recover(frame) {
        return { valid: true, objects: frame.objects }
      },
      isProne: () => false,
      isConcealed: () => false,
      spendActionPoints: () => true,
      chargeSpellRun: () => true,
      targetUsable: () => true,
      validateSpellTarget: () => true,
      primaryCastingEffects: () => 'empty',
      projectileArt: () => -1,
      secondaryCastingEffects() {},
      beginSpell() {},
      removeOverlay() {},
      removeLight() {},
      cancelSpellRun() {},
      resetActorAnimation() {},
      afterGoalTermination(self) {
        calls.push(self.currentHandle.low)
      },
    }
  return {
    scheduler,
    goals,
    content,
    calls,
    host,
    dispose() {
      goals.dispose()
      scheduler.dispose()
      content.dispose()
    },
  }
}
function allocation(p: Plan, key: Cell | null) {
  if (!key) return null
  const c = p.cell(key)
  return { slot: c.slot, allocationSerial: c.allocationSerial }
}

test('real spell payloads share all216 physical allocations with other lanes and reuse only a released cell', async () => {
  const f = await fixture()
  try {
    const p = f.scheduler.begin(),
      occupied: Cell[] = []
    for (let i = 0; i < 215; i++) occupied.push(p.allocate(i % 2 ? 'run' : 'turn', 'owned:' + i)!)
    const admitted = p.allocate('spell', 'owned:spell')!,
      refused = p.allocate('spell', 'owned:refused')
    assert.equal(refused, null)
    const goals = f.goals.prepareSharedStartBatch(
      [start(1), start(2)],
      [allocation(p, admitted), allocation(p, refused)],
      clock(p),
      f.host,
    )
    assert.equal(goals.result[0]!.slot, 215)
    assert.equal(goals.result[1], null)
    p.schedule(admitted, 5)
    commit([goals, p.seal()])
    assert.equal(f.scheduler.cells().length, 216)
    assert.equal(f.goals.snapshotShared(f.scheduler.readClock()).slots.length, 1)
    const next = f.scheduler.begin()
    next.release(occupied[7]!)
    const reused = next.allocate('spell', 'owned:reused')!,
      r = next.cell(reused)
    assert.deepEqual([r.slot, r.generation, r.allocationSerial], [7, 2, 216])
    assert.equal(reused === occupied[7], false)
    const another = f.goals.prepareSharedStartBatch([start(3)], [allocation(next, reused)], clock(next), f.host)
    next.schedule(reused, 5)
    commit([another, next.seal()])
    assert.deepEqual(
      f.goals.snapshotShared(f.scheduler.readClock()).slots.map(s => [s.slot, s.serial]),
      [
        [215, 215],
        [7, 216],
      ],
    )
  } finally {
    f.dispose()
  }
})

test('global event selection runs one actual spell while its callback-created ordinary events stay pending', async () => {
  const f = await fixture()
  try {
    const p = f.scheduler.begin(),
      a = p.allocate('spell', 'owned:a')!,
      b = p.allocate('spell', 'owned:b')!,
      turn = p.allocate('turn', 'owned:turn')!,
      run = p.allocate('run', 'owned:run')!
    const started = f.goals.prepareSharedStartBatch(
      [start(1), start(2)],
      [allocation(p, a), allocation(p, b)],
      clock(p),
      f.host,
    )
    const first = started.result[0]!,
      second = started.result[1]!
    p.schedule(a, 5)
    const bEvent = p.schedule(b, 5)
    p.advanceClock(5, false)
    p.beginPump()
    commit([started, p.seal()])
    const q = f.scheduler.begin(),
      selected = q.takeDue(bEvent)
    assert.equal(selected.key === b, true)
    let t = 0,
      r = 0
    const fired = f.goals.prepareSharedEvent(second, clock(q), {
      ...f.host,
      afterGoalTermination(self) {
        f.calls.push(self.currentHandle.low)
        t = q.schedule(turn, 40)
        r = q.schedule(run, 40)
      },
    })
    assert.deepEqual(f.calls, [2])
    assert.equal(q.peekDue()!.key === b, true, 'an unfinished callback owns global selection')
    q.finishEvent(b)
    q.release(b)
    commit([fired, q.seal()])
    const remaining = f.goals.snapshotShared(f.scheduler.readClock())
    assert.equal(remaining.slots.length, 1)
    assert.equal(f.goals.read(first).spellRunId, 1)
    const x = f.scheduler.begin(),
      old = x.peekDue()!
    assert.equal(old.key === a, true)
    x.takeDue(old.eventId)
    const completed = f.goals.prepareSharedEvent(first, clock(x), f.host)
    x.finishEvent(a)
    x.release(a)
    assert.equal(x.peekDue(), null, 'new due-now events remain PENDING for the whole pump')
    x.finishPump()
    commit([completed, x.seal()])
    assert.deepEqual(f.calls, [2, 1])
    assert.deepEqual(
      f.scheduler.snapshot().main.map(e => e.eventId),
      [t, r],
      'pending ties merge in callback insertion order',
    )
    assert.deepEqual(f.goals.snapshotShared(f.scheduler.readClock()).slots, [])
  } finally {
    f.dispose()
  }
})

test('late world-apply failure restores global event, allocation, clock and spell payload before exactly one retry', async () => {
  const f = await fixture()
  try {
    const p = f.scheduler.begin(),
      cell = p.allocate('spell', 'owned:retry')!,
      started = f.goals.prepareSharedStartBatch([start(1)], [allocation(p, cell)], clock(p), f.host),
      key = started.result[0]!
    p.schedule(cell, 5)
    commit([started, p.seal()])
    const before = f.scheduler.snapshot(),
      payload = f.goals.snapshotShared(f.scheduler.readClock())
    let effects = 0,
      published = 0
    function prepare() {
      const plan = f.scheduler.begin()
      plan.advanceClock(5, false)
      plan.beginPump()
      const selected = plan.peekDue()!
      plan.takeDue(selected.eventId)
      let staged = 0
      const goal = f.goals.prepareSharedEvent(key, clock(plan), {
        ...f.host,
        afterGoalTermination() {
          staged++
        },
      })
      plan.finishEvent(cell)
      plan.release(cell)
      plan.finishPump()
      const effect = {
        preflightApply() {},
        apply() {
          effects += staged
        },
        preflightRollback() {},
        rollback() {
          effects -= staged
        },
        publish() {
          published++
        },
        discard() {},
      }
      return { parts: [goal, effect, plan.seal()], eventId: selected.eventId }
    }
    const work = prepare(),
      late = {
        preflightApply() {},
        apply() {
          throw new Error('owned late world fault')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      }
    const failed = api.prepareAuthorityWorldCommit([...work.parts, late])
    failed.preflightApply()
    assert.throws(() => failed.apply(), /owned late world fault/)
    assert.equal(effects, 1)
    failed.preflightRollback()
    failed.rollback()
    failed.discard()
    assert.equal(effects, 0)
    assert.equal(published, 0)
    assert.deepEqual(f.scheduler.snapshot(), before)
    assert.deepEqual(f.goals.snapshotShared(f.scheduler.readClock()), payload)
    const retry = prepare()
    assert.equal(retry.eventId, work.eventId)
    commit(retry.parts)
    assert.equal(effects, 1)
    assert.equal(published, 1)
    assert.equal(f.scheduler.snapshot().consumed, 1)
    assert.equal(f.scheduler.cells().length, 0)
    assert.throws(() => f.goals.read(key), /retired|expired/)
    const after = f.scheduler.begin()
    assert.throws(() => after.cell(cell), /retired/)
    after.discard()
  } finally {
    f.dispose()
  }
})

test('shared save/load keeps an overdue actual spell deadline and exact MAIN order while renewing both sets of keys', async () => {
  const f = await fixture(),
    other = await fixture()
  try {
    const p = f.scheduler.begin(),
      a = p.allocate('spell', 'owned:a')!,
      b = p.allocate('spell', 'owned:b')!,
      started = f.goals.prepareSharedStartBatch(
        [start(1), start(2)],
        [allocation(p, a), allocation(p, b)],
        clock(p),
        f.host,
      )
    p.schedule(a, 5)
    p.schedule(b, 5)
    p.advanceClock(25, false)
    commit([started, p.seal()])
    const saved = f.scheduler.snapshot(),
      payload = f.goals.snapshotShared(f.scheduler.readClock())
    assert.deepEqual(
      payload.slots.map(s => s.dueNative),
      [5, 5],
    )
    assert.equal(saved.clockNative, 200)
    const restored = other.scheduler.prepareRestore(saved),
      lane = other.goals.prepareSharedRestore(payload, {
        clockNative: saved.clockNative,
        pumpRemainder: saved.pumpRemainder,
      })
    assert.deepEqual(
      restored.cells.map(c => [c.slot, c.allocationSerial]),
      payload.slots.map(s => [s.slot, s.serial]),
    )
    commit([lane, restored])
    assert.deepEqual(other.scheduler.snapshot(), saved)
    assert.deepEqual(other.goals.snapshotShared(other.scheduler.readClock()), payload)
    assert.throws(() => other.goals.read(started.result[0]!), /foreign|copied|expired/)
    const q = other.scheduler.begin(),
      selected = q.peekDue()!
    assert.equal(selected.subject, 'owned:b')
    assert.equal(selected.key === b, false)
    q.beginPump()
    q.takeDue(selected.eventId)
    const target = lane.result.find(k => k.slot === q.cell(selected.key).slot)!
    const fired = other.goals.prepareSharedEvent(target, clock(q), other.host)
    q.finishEvent(selected.key)
    q.release(selected.key)
    commit([fired, q.seal()])
    assert.deepEqual(other.calls, [2])
    assert.equal(other.goals.snapshotShared(other.scheduler.readClock()).slots[0]!.spellRunId, 1)
  } finally {
    f.dispose()
    other.dispose()
  }
})
