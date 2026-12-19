// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric kernel/scheduler controls, never Source actors or capabilities.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalFidgetGoalRun'",
          "export * from './server/authority/OriginalActorGoalData'",
          "export * from './server/authority/OriginalActorGoalRequestQueries'",
          "export * from './server/authority/OriginalActorGoalSlots'",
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
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const actor = { low: 123, high: 7 },
  victim = { low: 124, high: 7 }
const commit = (r: any) => {
  r.preflightApply()
  r.apply()
  r.publish()
  r.discard()
}
test('a live fidget satisfies ROOT header C without aliasing a new Attack18 or hiding a secondary damage goal', () => {
  const data = api.patchOriginalAttackGoalTarget(api.initializeOriginalActorGoalData(actor, 18), victim),
    slot = (at: number, goal: number) => ({
      slot: at,
      idSlot: at,
      flags: 1,
      goalDepth: 0,
      actor,
      rootGoal: goal,
      currentGoal: goal,
    }),
    rows = [slot(4, 45), slot(2, 2)]
  assert.equal(
    api.findOriginalActorDuplicateGoal(rows, actor, data, [19, -1, -1], () => {
      throw Error('unmatched root operand must remain unread')
    }),
    null,
  )
  assert.equal(
    api.findOriginalActorHeader12ZeroGoal(rows, actor, [
      { goal: 45, header12: 1 },
      { goal: 2, header12: 0 },
    ]).slot,
    2,
  )
  const order: number[] = [],
    headers = [
      { goal: 45, priority: 5, header8: 1, aliases: [-1, -1, -1] },
      { goal: 2, priority: 1, header8: 0, aliases: [-1, -1, -1] },
    ]
  assert.equal(
    api.interruptOriginalActorGoalSlots(actor, 3, 0, 1, {
      guard: (f: () => unknown) => f(),
      slots: () => rows,
      interrupt: (row: any, p: number) => {
        order.push(row.slot)
        return api.decideOriginalActorGoalInterrupt(row, p, 0, 0, headers).nativeReturn
      },
    }),
    1,
  )
  assert.deepEqual(order, [2, 4])
  assert.equal(api.decideOriginalActorGoalInterrupt(rows[0], 3, 0, 0, headers).action, 'keep-header8')
})
test('external fidget cancellation preserves the selected projectile and physical scratch through undo and same-event retry', () => {
  const core = new api.Scheduler(),
    seed = core.begin()
  let projectile = seed.allocate('projectile', 'projectile'),
    fidget = seed.allocate('fidget', 'npc')
  const damage = seed.allocate('damage', 'npc')
  const eventId = seed.schedule(projectile, 5),
    fidgetEvent = seed.schedule(fidget, 1600),
    damageEvent = seed.schedule(damage, 2000)
  commit(seed.seal())
  // Authored physical-bank fixture; no retail checkpoint or actual Source edit.
  const bank = structuredClone(core.checkpoint())
  bank.physicalScratch[1].frameIntervalMs = 200
  bank.physicalScratch[1].path.ownerDepth = 4
  bank.physicalScratch[1].path.flags = 8
  bank.physicalScratch[1].path.directions[199] = 7
  commit(core.prepareRestore(bank))
  const begin = core.begin()
  projectile = begin.cells().find((c: any) => c.slot === 0).key
  fidget = begin.cells().find((c: any) => c.slot === 1).key
  begin.advanceClock(16, false)
  begin.beginPump()
  begin.takeDue(eventId)
  commit(begin.seal())
  const before = core.checkpoint()
  const original = api.readOriginalFidgetGoalState({
    ...api.createOriginalFidgetGoalRun('npc', api.initializeOriginalActorGoalData(actor, 2), 0, 200),
    flags: 17,
    dueNative: 1600,
  })
  function prepare() {
    const p = core.begin(),
      current = p.view().inFlight,
      ops: (string | number | null)[] = [],
      calls: string[] = []
    let state = api.interruptOriginalFidgetGoalRun(original, p.view().clockNative)
    const unreachable = () => {
        throw Error('external cleanup reached an event-origin callback')
      },
      host = {
        guard: <T,>(f: () => T) => f(),
        validateActor: (id: string) => assert.equal(id, 'npc'),
        validate: (c: any) => assert.equal(c.data === c.state.data, true),
        recover: () => 1,
        beginAnimation: unreachable,
        updateAnimation: unreachable,
        keepRunning: unreachable,
        debitAction: unreachable,
        resetPathOnTerminate: unreachable,
        afterInterrupt: unreachable,
        budgetInterrupt: unreachable,
        cleanupRoot: (c: any, arg: number) => {
          assert.equal(c.state.process.origin, 'external')
          assert.equal(c.state.process.phase, 'reverse-cleanup')
          assert.equal(arg, 1)
          calls.push('cleanup')
          return 1
        },
        rawInterruptMode: () => 0,
        cancelAnimationEvents: () => {
          assert.equal(p.cancelEvents(fidget), 1)
          calls.push('cancel')
        },
        freeSlot: () => {
          calls.push('free')
        },
      }
    for (let n = 0; ; n++) {
      assert.ok(n < 8)
      const result = api.stepOriginalFidgetGoalRun(state, p.view().clockNative, 'current', host)
      state = result.state
      ops.push(result.operation)
      assert.deepEqual(p.view().inFlight, current)
      if (result.status === 'ended') break
      assert.equal(result.status, 'continued')
    }
    assert.deepEqual(ops, ['cancel-animation-events', 0x42b090, 'free-slot'])
    assert.deepEqual(calls, ['cancel', 'cleanup', 'free'])
    assert.equal(state.flags, 0)
    assert.equal(state.active, false)
    p.release(fidget)
    const released = p.view().physicalScratch[1]
    assert.equal(released.path.ownerDepth, 4)
    assert.equal(released.path.flags, 1)
    const replacement = p.allocate('attack', 'npc'),
      cell = p.cell(replacement)
    assert.equal(cell.slot, 1)
    assert.equal(cell.generation, 2)
    assert.equal(cell.allocationSerial, 3)
    const scratch = p.readScratch(replacement)
    assert.equal(scratch.frameIntervalMs, 200)
    assert.equal(scratch.path.flags, 1)
    assert.equal(scratch.path.ownerDepth, -1)
    assert.equal(scratch.path.maximumSteps, 0)
    assert.equal(scratch.path.directions[199], 7)
    p.schedule(replacement, p.view().clockNative + 5)
    assert.deepEqual(p.view().inFlight, current)
    assert.equal(
      p.view().main.some((e: any) => e.eventId === damageEvent),
      true,
    )
    assert.equal(
      p.view().main.some((e: any) => e.eventId === fidgetEvent),
      false,
    )
    return { receipt: p.seal(), replacement }
  }
  const first = prepare()
  first.receipt.preflightApply()
  first.receipt.apply()
  first.receipt.preflightRollback()
  first.receipt.rollback()
  first.receipt.discard()
  assert.deepEqual(core.checkpoint(), before)
  const retry = prepare()
  commit(retry.receipt)
  assert.equal(core.checkpoint().inFlight.eventId, eventId)
  assert.equal(core.checkpoint().cancelled, before.cancelled + 1)
  const close = core.begin()
  close.finishEvent(projectile)
  close.finishPump()
  commit(close.seal())
  const after = core.checkpoint()
  assert.equal(after.inFlight, null)
  assert.equal(after.main.length, 2)
  assert.equal(after.main[0].slot, 1)
  assert.equal(after.main[1].eventId, damageEvent)
  core.dispose()
})
