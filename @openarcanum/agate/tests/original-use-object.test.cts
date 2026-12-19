// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric hosts; Source authority is exercised separately on a real map.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const crypto = require('node:crypto') as typeof import('node:crypto')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalUseObject';export * from './server/authority/OriginalActorGoalData';export * from './server/authority/OriginalAttackGoalRun'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
const self = { low: 11, high: 7 },
  target = { low: 14, high: 7 },
  zero = { low: 0, high: 0 }
function frame() {
  return api.createOriginalAttackRequestFrame(
    api.patchOriginalUseObjectGoalTarget(api.initializeOriginalActorGoalData(self, 38), target),
  )
}
test('interactive Portal constructor retains every slot bit and supplies original4000 path policy', () => {
  for (const flags of [0, 1, 0x401, 0x104431, 0xffffffff])
    assert.equal(api.originalInteractivePortalTaskFlags(flags), (flags | 0x4000) >>> 0)
  const state = api.createOriginalAttackGoalRun(
    'owned:npc',
    frame(),
    0,
    0,
    api.originalInteractivePortalTaskFlags(0x401),
  )
  assert.equal(state.flags, 0x4401)
  assert.equal(api.readOriginalAttackGoalState(JSON.parse(JSON.stringify(state))).flags, 0x4401)
  let reads = 0
  const bad = {
    valueOf() {
      reads++
      return 1
    },
    get then() {
      reads++
      return () => {}
    },
  }
  for (const value of [bad, null, undefined, true, -1, 1.5, 0x100000000, NaN, Infinity])
    assert.throws(() => api.originalInteractivePortalTaskFlags(value), /DWORD/)
  assert.equal(reads, 0)
})
test('UseObject38 complete table matches the supplied executable including selector1 and MoveNear8 controls', () => {
  const table = api.readOriginalAttackGoalTable(38),
    words = [...table.header]
  for (const row of table.rows)
    words.push(row.callback, ...row.params, row.argument, row.falseState, row.falseDelay, row.trueState, row.trueDelay)
  assert.equal(words.length, 128)
  const bytes = Buffer.alloc(512)
  words.forEach((v, i) => bytes.writeUInt32LE(v >>> 0, i * 4))
  assert.equal(
    crypto.createHash('sha256').update(bytes).digest('hex'),
    '5b9506b95e71546a17943862667c22ba302a44927b424b99e5b303165d3f35b7',
  )
  assert.deepEqual([...table.rows[4].params], [1, -1])
  assert.equal(table.rows[1].falseState, 0x40000008)
})
test('MoveNear8 complete table matches all512 bytes of the supplied executable', () => {
  const table = api.readOriginalAttackGoalTable(8),
    words = [...table.header]
  for (const row of table.rows)
    words.push(row.callback, ...row.params, row.argument, row.falseState, row.falseDelay, row.trueState, row.trueDelay)
  assert.equal(words.length, 128)
  const bytes = Buffer.alloc(512)
  words.forEach((v, i) => bytes.writeUInt32LE(v >>> 0, i * 4))
  assert.equal(
    crypto.createHash('sha256').update(bytes).digest('hex'),
    '4bd47839655485edd7a37031f1bcf46713a8d7dd7058c7b9b8dba89f8568bdb6',
  )
})
test('UseObject range distinguishes Container Pc Npc from other types and keeps NULL assertions lazy', () => {
  for (let type = 0; type <= 17; type++) {
    const f = frame(),
      host = {
        guard: (body: () => unknown) => body(),
        source: () => self,
        target: () => target,
        objectType: () => type,
        assertionFailed: () => assert.fail('nonnull operands'),
      }
    assert.equal(api.setOriginalUseObjectRange(f, host), 1)
    assert.equal(f.rangeData, [2, 15, 16].includes(type) ? 1 : 2)
  }
  const f = frame(),
    lines: number[] = [],
    host = {
      guard: (body: () => unknown) => body(),
      source: () => zero,
      target: () => zero,
      objectType: () => assert.fail('NULL must not read a field'),
      assertionFailed: (line: number) => lines.push(line),
    }
  assert.equal(api.setOriginalUseObjectRange(f, host), 0)
  assert.deepEqual(lines, [0x1890, 0x1891])
  assert.equal(f.rangeData, -1)
})
test('UseObject target copy preserves initialized unknown words and all unrelated operands', () => {
  const f = frame(),
    before = JSON.stringify({ ...f, block: undefined })
  assert.equal(api.copyOriginalUseObjectTarget(f, target), 1)
  assert.deepEqual({ ...f.block }, target)
  assert.equal(JSON.stringify({ ...f, block: undefined }), before)
  assert.equal(Object.hasOwn(f.nativeWords, '17'), false)
  assert.equal(Object.isFrozen(f.block), true)
  assert.throws(
    () => api.patchOriginalUseObjectGoalTarget(api.initializeOriginalActorGoalData(self, 18), target),
    /UseObject38/,
  )
})
function fixture(closed = true, near = true, portal = true) {
  const trace: Array<string | number> = [],
    queued: number[] = [],
    host: any = {
      guard: (body: () => unknown) => body(),
      validateActor: (id: string) => assert.equal(id, 'owned:npc'),
      validate: () => {},
      recover: () => 1,
      setUseRange: (c: any) => {
        trace.push('range')
        return api.setOriginalUseObjectRange(c.frame, {
          guard: (body: () => unknown) => body(),
          source: () => c.frame.self,
          target: () => c.frame.target,
          objectType: () => 1,
          assertionFailed: () => assert.fail('nonnull'),
        })
      },
      nearTarget: () => {
        trace.push('near')
        return Number(near)
      },
      portalValid: (c: any) => {
        trace.push(c.frame.goal)
        return Number(portal)
      },
      copyUseTarget: (c: any) => {
        trace.push('copy')
        return api.copyOriginalUseObjectTarget(c.frame, c.frame.target)
      },
      blockerInteractable: () => Number(closed),
      portalActorPermission: () => 1,
      portalPermissionProbe: () => 0,
      portalUse: () => {
        trace.push('use')
        return 1
      },
      portalPostUsePermission: () => 1,
      portalCanClose: () => 1,
      queuePortalAnimation: (c: any) => {
        assert.equal(c.frame.block.low, target.low)
        queued.push(c.frame.goal === 12 ? 70 : 71)
        return 1
      },
      resetPathOnPop: () => {},
      resetPathOnTerminate: () => {},
      goalAdded: () => {},
      goalRemoved: () => {},
      rawInterruptMode: () => 0,
      cancelAnimationEvents: () => {},
      freeSlot: () => {},
      afterInterrupt: () => {},
      budgetInterrupt: () => assert.fail('bounded UseObject'),
    }
  let state = api.createOriginalAttackGoalRun('owned:npc', frame(), 0, 0)
  const event = (limit = 200) => {
    let count = 0
    const clock = state.dueNative
    do {
      state = api.stepOriginalAttackGoalRun(state, clock, 'current', host).state
      assert.ok(++count < limit)
    } while (state.process)
    return state
  }
  return {
    host,
    trace,
    queued,
    event,
    get state() {
      return state
    },
  }
}
test('UseObject opens a closed door through11 and12 and closes an active door through49 and50 without Use', () => {
  const open = fixture()
  open.event()
  assert.equal(open.state.frames[0].goal, 11)
  assert.deepEqual(open.queued, [])
  for (let i = 0; open.state.active; i++) {
    assert.ok(i < 10)
    open.event()
  }
  assert.deepEqual(open.queued, [70])
  assert.equal(open.trace.filter(v => v === 'use').length, 1)
  const close = fixture(false)
  close.event()
  assert.equal(close.state.frames[0].goal, 49)
  for (let i = 0; close.state.active; i++) {
    assert.ok(i < 10)
    close.event()
  }
  assert.deepEqual(close.queued, [71])
  assert.equal(close.trace.includes('use'), false)
  assert.equal(close.trace.includes(49), true)
  assert.equal(close.trace.includes(50), true)
  assert.equal(close.state.active, false)
})
test('UseObject retains the non-Portal Use branch without scheduling a Portal task', () => {
  const other = fixture(true, true, false)
  other.event()
  assert.deepEqual(other.queued, [])
  assert.equal(other.trace.includes('use'), true)
})
test('UseObject far target runs MoveNear8 and61 before resuming the original door action', () => {
  const f = fixture(true, false)
  let pathFlags = 1,
    moved = false,
    planned = 0,
    moveBegins = 0,
    updates = 0
  Object.assign(f.host, {
    nearTarget: () => Number(moved),
    needsGetUp: () => 0,
    concealed: () => 0,
    readPathFlags: () => pathFlags,
    planNearObject: (c: any) => {
      assert.equal(c.frame.goal, 8)
      assert.equal(c.state.currentState, 4)
      planned++
      pathFlags = 0
      return 1
    },
    updateMoveTarget: () => {
      updates++
      return Number(moved)
    },
    sceneryContext: () => 0,
    classifyBlocker: () => 0,
    moveBegin: () => {
      moveBegins++
      moved = true
      return 1
    },
    cleanupMotion: () => 1,
    cleanupRoot: () => 1,
  })
  for (let i = 0; f.state.active; i++) {
    assert.ok(i < 20)
    f.event()
  }
  assert.equal(planned, 1)
  assert.equal(moveBegins, 1)
  assert.equal(updates, 2)
  assert.deepEqual(f.queued, [70])
  assert.equal(f.trace.filter(v => v === 'use').length, 1)
})
test('MoveNear8 never fabricates a path when its reached planner is absent', () => {
  const far = fixture(true, false)
  Object.assign(far.host, { needsGetUp: () => 0, concealed: () => 0, readPathFlags: () => 1 })
  assert.throws(() => far.event(), /planNearObject/)
  assert.deepEqual(far.queued, [])
  assert.equal(far.trace.includes('copy'), false)
})
test('blocked Use retires its101-callback budget through reverse cleanup without an event idle tail', () => {
  const f = fixture(true, false),
    retirement: string[] = [],
    cleaned: number[][] = [],
    expectedCleanup: number[][] = []
  let budgets = 0
  const recordCleanup = (c: any) => {
    assert.equal(c.state.process.origin, 'budget')
    assert.equal(c.state.process.phase, 'reverse-cleanup')
    assert.equal(c.state.process.cleanupIndex, c.depth)
    assert.equal(c.state.frames[c.depth], c.frame)
    cleaned.push([c.depth, c.frame.goal])
    return 1
  }
  Object.assign(f.host, {
    needsGetUp: () => 0,
    concealed: () => 0,
    readPathFlags: () => 0,
    updateMoveTarget: () => 0,
    sceneryContext: () => 0,
    classifyBlocker: () => 0,
    moveBegin: () => 0,
    debitMotion: () => 1,
    budgetInterrupt: (c: any) => {
      budgets++
      assert.equal(c.state.process.origin, 'budget')
      assert.equal(c.state.process.phase, 'callback')
      assert.equal(c.state.process.callbacks, 101)
      retirement.push('stop')
      for (let index = c.state.frames.length - 1; index >= 0; index--) {
        const goal = c.state.frames[index].goal
        if (api.readOriginalAttackGoalTable(goal).rows[14].callback) expectedCleanup.push([index, goal])
      }
    },
    cleanupMotion: (c: any) => (c.state.process.origin === 'budget' ? recordCleanup(c) : 1),
    cleanupRoot: recordCleanup,
    cancelAnimationEvents: () => {
      retirement.push('cancel')
    },
    freeSlot: () => {
      retirement.push('free')
    },
    afterInterrupt: () => assert.fail('budget path returns before the normal event idle tail'),
  })
  f.event(800)
  assert.equal(budgets, 1)
  assert.deepEqual(retirement, ['stop', 'cancel', 'free'])
  assert.deepEqual(cleaned, expectedCleanup)
  assert.equal(
    cleaned.some(([, goal]) => goal === 8),
    true,
  )
  assert.equal(f.state.active, false)
  assert.equal(f.state.flags, 0)
  assert.deepEqual(f.state.frames, [])
  assert.equal(f.state.process, null)
  assert.deepEqual(f.queued, [])
})
