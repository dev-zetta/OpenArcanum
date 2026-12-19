// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric hosts only; these do not supply Source or skill authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const crypto = require('node:crypto') as typeof import('node:crypto')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalItemUseRequest'",
          "export * from './server/authority/OriginalItemUseCallback'",
          "export * from './server/authority/OriginalActorGoalData'",
          "export * from './server/authority/OriginalAttackGoalRun'",
        ].join('\n'),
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
const actor = { low: 11, high: 7 },
  item = { low: 12, high: 7 },
  target = { low: 13, high: 7 },
  zero = { low: 0, high: 0 },
  sentinel = { low: 0xffffffff, high: 0xffffffff }
function requestFixture(type = 16, flags = 0, fatigue = 9, always = 0) {
  const calls: string[] = [],
    added: any[] = [],
    initial = () => api.initializeOriginalActorGoalData(actor, 40),
    host: any = {
      guard: (body: () => unknown) => body(),
      canStart: (who: any, cost: number) => {
        assert.deepEqual(who, actor)
        assert.equal(cost, 4)
        calls.push('admit4')
        return 1
      },
      prepareGoal: (who: any, goal: number) => {
        assert.deepEqual(who, actor)
        assert.equal(goal, 40)
        calls.push('constructor40')
        return initial()
      },
      addGoal: (data: any) => {
        calls.push('add')
        added.push(data)
        return 1
      },
      markLastGoal: () => {
        calls.push('mark4000')
      },
      objectType: () => {
        calls.push('type')
        return type
      },
      multiplayerFlags: () => {
        calls.push('network')
        return flags
      },
      currentFatigue: () => {
        calls.push('fatigue')
        return fatigue
      },
      alwaysRun: () => {
        calls.push('always')
        return always
      },
      enableLastGoalRunning: () => {
        calls.push('run')
      },
    }
  return { calls, added, host, run: (to = target) => api.requestOriginalItemUse(actor, item, to, 14, -5, host) }
}
test('4352C0 preserves NULL target and normal admission constructor registration refusals lazily', () => {
  for (const branch of ['null', 'admit', 'constructor', 'add']) {
    const f = requestFixture()
    if (branch === 'admit')
      f.host.canStart = () => {
        f.calls.push('admit4')
        return 0
      }
    if (branch === 'constructor')
      f.host.prepareGoal = () => {
        f.calls.push('constructor40')
        return null
      }
    if (branch === 'add')
      f.host.addGoal = () => {
        f.calls.push('add')
        return 0
      }
    assert.equal(f.run(branch === 'null' ? zero : target), 0)
    assert.deepEqual(
      f.calls,
      branch === 'null'
        ? []
        : branch === 'admit'
          ? ['admit4']
          : branch === 'constructor'
            ? ['admit4', 'constructor40']
            : ['admit4', 'constructor40', 'add'],
    )
  }
})
test('4352C0 writes target item skill and signed adjustment after the genuine initialized40 constructor', () => {
  const f = requestFixture(),
    original = api.initializeOriginalActorGoalData(actor, 40),
    before = JSON.stringify(original)
  f.host.prepareGoal = () => {
    f.calls.push('constructor40')
    return original
  }
  assert.equal(f.run(), 1)
  assert.deepEqual(f.calls, ['admit4', 'constructor40', 'add', 'mark4000', 'type', 'network', 'fatigue', 'run'])
  assert.equal(JSON.stringify(original), before)
  const data = f.added[0]
  assert.equal(data.knownWords[4], target.low)
  assert.equal(data.knownWords[5], target.high)
  assert.equal(data.knownWords[8], item.low)
  assert.equal(data.knownWords[9], item.high)
  assert.equal(data.knownWords[6], 0)
  assert.equal(data.knownWords[7], 0)
  assert.equal(data.knownWords[26], 14)
  assert.equal(data.knownWords[36], -5 >>> 0)
  assert.equal(Object.hasOwn(data.knownWords, '17'), false)
  assert.equal(Object.isFrozen(data.knownWords), true)
  const frame = api.createOriginalAttackRequestFrame(data)
  assert.equal(frame.goal, 40)
  assert.deepEqual(frame.target, target)
  assert.equal(frame.block, null)
  assert.deepEqual(frame.scratch, item)
  assert.equal(frame.nativeWords[26], 14)
  assert.equal(frame.word, -5 >>> 0)
})
test('the constructed tool reaches428E10 parent validation instead of becoming a NULL tool', () => {
  const request = requestFixture()
  assert.equal(request.run(), 1)
  const frame = api.createOriginalAttackRequestFrame(request.added[0]),
    f = callbackFixture()
  f.host.source = () => frame.self
  f.host.target = () => frame.target
  f.host.item = () => frame.scratch ?? zero
  f.host.skill = () => frame.nativeWords[26] | 0
  f.host.adjustment = () => frame.word | 0
  f.host.frameFlags = () => frame.nativeWords[28]
  f.host.itemOwner = (h: any) => {
    assert.deepEqual(h, item)
    f.calls.push('actual-tool-parent')
    return { found: 1, owner: target }
  }
  assert.equal(f.run(), 0)
  assert.equal(f.calls.includes('actual-tool-parent'), true)
  assert.equal(
    f.calls.some(row => row.startsWith('capture')),
    false,
  )
  assert.equal(f.requests.length, 0)
})
test('4352C0 running gates use NPC fatigue strictly above8 and the original network mask; other types use alwaysRun', () => {
  for (const [type, network, fatigue, always, runs] of [
    [16, 0, 8, 1, false],
    [16, 0, 9, 0, true],
    [16, 1, 99, 1, false],
    [16, 2, 9, 0, true],
    [15, 1, 0, 1, true],
    [15, 0, 99, 0, false],
    [14, 0, 99, 1, true],
  ] as const) {
    const f = requestFixture(type, network, fatigue, always)
    assert.equal(f.run(), 1)
    assert.equal(f.calls.includes('run'), runs)
    assert.equal(f.calls.includes('always'), type !== 16)
    assert.equal(f.calls.includes('network'), type === 16)
    assert.equal(f.calls.includes('fatigue'), type === 16 && (network & 1) === 0)
  }
})
test('item-use constructors and operand patching refuse copied foreign and asynchronous DATA without registering', () => {
  for (const kind of ['copied', 'foreign', 'wrong-goal', 'promise']) {
    const f = requestFixture()
    f.host.prepareGoal = () =>
      kind === 'copied'
        ? { ...api.initializeOriginalActorGoalData(actor, 40) }
        : kind === 'foreign'
          ? api.initializeOriginalActorGoalData(target, 40)
          : kind === 'wrong-goal'
            ? api.initializeOriginalActorGoalData(actor, 38)
            : Promise.resolve(null)
    assert.throws(() => f.run())
    assert.equal(f.calls.includes('add'), false)
  }
  assert.throws(
    () => api.patchOriginalItemUseGoalOperands(api.initializeOriginalActorGoalData(actor, 38), item, target, 14, 5),
    /item-use40/,
  )
  assert.throws(
    () =>
      api.patchOriginalItemUseGoalOperands(api.initializeOriginalActorGoalData(actor, 40), item, target, 0x80000000, 5),
    /signed/,
  )
})
test('item-use request latches caught provider faults and revokes retained guard bodies', () => {
  const f = requestFixture(),
    fault = { owned: 'fault' }
  let saved: (() => unknown) | undefined
  f.host.guard = (body: () => unknown) => {
    saved = body
    return body()
  }
  assert.equal(f.run(), 1)
  assert.throws(() => saved!(), /replay/)
  const caught = requestFixture()
  caught.host.addGoal = () => {
    throw fault
  }
  caught.host.guard = (body: () => unknown) => {
    try {
      return body()
    } catch {
      return 0
    }
  }
  assert.throws(
    () => caught.run(),
    (e: unknown) => e === fault,
  )
  assert.equal(caught.calls.includes('mark4000'), false)
  const async = requestFixture()
  let called = false
  async.host.canStart = async () => {
    called = true
    return 1
  }
  assert.throws(() => async.run(), /synchronous port/)
  assert.equal(called, false)
})
test('goal40 table matches all512 bytes of the original executable', () => {
  const t = api.readOriginalAttackGoalTable(40),
    words = [...t.header]
  for (const r of t.rows)
    words.push(r.callback, ...r.params, r.argument, r.falseState, r.falseDelay, r.trueState, r.trueDelay)
  assert.equal(words.length, 128)
  const bytes = Buffer.alloc(512)
  words.forEach((v, i) => bytes.writeUInt32LE(v >>> 0, 4 * i))
  assert.equal(
    crypto.createHash('sha256').update(bytes).digest('hex'),
    '39717aa02bf1b601c11a371a447737a7c3977f165a3892e91655efcb7210fc01',
  )
})
function callbackFixture() {
  const calls: string[] = [],
    requests: any[] = [],
    host: any = {
      guard: (body: () => unknown) => body(),
      source: () => {
        calls.push('source')
        return actor
      },
      target: () => {
        calls.push('target')
        return target
      },
      item: () => {
        calls.push('item')
        return item
      },
      skill: () => {
        calls.push('skill')
        return 14
      },
      adjustment: () => {
        calls.push('adjustment')
        return 5
      },
      frameFlags: () => {
        calls.push('frameFlags')
        return 0x2001
      },
      objectFlags: (h: any) => {
        calls.push('flags' + h.low)
        return 0
      },
      itemOwner: (h: any) => {
        calls.push('owner' + h.low)
        return { found: 1, owner: actor }
      },
      captureObject: (h: any) => {
        calls.push('capture' + h.low)
        return { low: h.low, high: h.high, ordinal: calls.length }
      },
      invokeSkill: (r: any) => {
        calls.push('invoke')
        requests.push(r)
        return 0
      },
      assertionFailed: (line: number) => {
        calls.push('assert' + line)
      },
    }
  return { host, calls, requests, run: () => api.performOriginalItemUse(host) }
}
test('428E10 preserves Source target item ownership capture order and ignores normal failed skill returns', () => {
  const f = callbackFixture()
  assert.equal(f.run(), 1)
  assert.deepEqual(f.calls, [
    'source',
    'target',
    'item',
    'skill',
    'adjustment',
    'flags13',
    'flags12',
    'owner12',
    'capture11',
    'capture13',
    'capture12',
    'item',
    'capture12',
    'frameFlags',
    'invoke',
  ])
  const r = f.requests[0]
  assert.equal(r.skill, 14)
  assert.equal(r.adjustment, 5)
  assert.equal(r.flags, 0x1002)
  assert.equal(r.item.ordinal, 13)
  assert.equal(Object.isFrozen(r), true)
})
test('428E10 NULL target falls back to item while NULL source and double-NULL assert before returning', () => {
  const fallback = callbackFixture()
  fallback.host.target = () => zero
  assert.equal(fallback.run(), 1)
  assert.equal(fallback.requests[0].target.low, item.low)
  const empty = callbackFixture()
  empty.host.source = () => zero
  empty.host.target = () => zero
  empty.host.item = () => zero
  assert.equal(empty.run(), 0)
  assert.deepEqual(empty.calls, ['assert6453', 'assert6456', 'skill', 'adjustment'])
  assert.deepEqual(empty.requests, [])
  const noItem = callbackFixture()
  noItem.host.item = () => zero
  assert.equal(noItem.run(), 1)
  assert.equal(
    noItem.calls.some(s => s.startsWith('owner')),
    false,
  )
  assert.equal(noItem.requests[0].item.low, 0)
})
test('428E10 exposes only the explicitly initialized context LOCATION and keeps snapshots opaque', () => {
  const f = callbackFixture()
  assert.equal(f.run(), 1)
  assert.deepEqual(f.requests[0].targetLocation, zero)
  assert.equal(Object.isFrozen(f.requests[0].targetLocation), true)
  assert.equal(Object.hasOwn(f.requests[0], 'hitLocation'), false)
})
test('428E10 rejects Off Destroyed missing-owner and foreign-owner branches before skill invocation', () => {
  for (const branch of ['target-off', 'target-destroyed', 'item-off', 'missing-owner', 'foreign-owner']) {
    const f = callbackFixture()
    f.host.objectFlags = (h: any) =>
      h.low === target.low
        ? branch === 'target-off'
          ? 2
          : branch === 'target-destroyed'
            ? 1
            : 0
        : branch === 'item-off'
          ? 2
          : 0
    if (branch === 'missing-owner') f.host.itemOwner = () => ({ found: 0 })
    if (branch === 'foreign-owner') f.host.itemOwner = () => ({ found: 1, owner: target })
    assert.equal(f.run(), 0)
    assert.equal(f.calls.includes('invoke'), false)
    assert.equal(
      f.calls.some(s => s.startsWith('capture')),
      false,
    )
  }
})
test('428E10 normalizes only the full target sentinel and re-reads frame item after original captures', () => {
  const f = callbackFixture()
  f.host.target = () => sentinel
  let reads = 0
  f.host.item = () => (++reads === 1 ? item : sentinel)
  assert.equal(f.run(), 1)
  assert.equal(f.requests[0].target.low, 0)
  assert.equal(f.requests[0].target.high, 0)
  assert.equal(f.calls.filter(s => s === 'capture12').length, 1)
  const changed = callbackFixture()
  reads = 0
  changed.host.item = () => (++reads === 1 ? item : target)
  assert.equal(changed.run(), 1)
  assert.equal(changed.requests[0].item.low, target.low)
})
test('428E10 latches caught skill faults and refuses asynchronous ports without replaying effects', () => {
  const f = callbackFixture(),
    fault = { owned: 'skill fault' }
  f.host.invokeSkill = () => {
    throw fault
  }
  f.host.guard = (body: () => unknown) => {
    try {
      return body()
    } catch {
      return 1
    }
  }
  assert.throws(
    () => f.run(),
    (e: unknown) => e === fault,
  )
  const other = callbackFixture()
  let called = false
  other.host.captureObject = async () => {
    called = true
    return {}
  }
  assert.throws(() => other.run(), /synchronous port/)
  assert.equal(called, false)
})
function goalFixture(near = true) {
  let state = api.createOriginalAttackGoalRun(
      'owned:item-user',
      api.createOriginalAttackRequestFrame(
        api.patchOriginalItemUseGoalOperands(api.initializeOriginalActorGoalData(actor, 40), item, target, 14, 5),
      ),
      0,
      0,
    ),
    uses = 0,
    moved = near,
    pathFlags = 1
  const visited: number[] = [],
    host: any = {
      guard: (body: () => unknown) => body(),
      validateActor: () => {},
      validate: () => {},
      recover: () => 1,
      nearTarget: (c: any) => {
        visited.push(c.frame.goal)
        assert.equal(c.frame.rangeData, 1)
        return Number(moved)
      },
      performItemUse: (c: any) => {
        assert.equal(c.frame.goal, 40)
        assert.deepEqual({ ...c.frame.scratch }, item)
        assert.equal(c.frame.nativeWords[26], 14)
        assert.equal(c.frame.word, 5)
        uses++
        return 1
      },
      needsGetUp: () => 0,
      concealed: () => 0,
      readPathFlags: () => pathFlags,
      planNearObject: () => {
        pathFlags = 0
        return 1
      },
      updateMoveTarget: () => Number(moved),
      sceneryContext: () => 0,
      classifyBlocker: () => 0,
      moveBegin: () => {
        moved = true
        return 1
      },
      cleanupMotion: () => 1,
      cleanupRoot: () => 1,
      resetPathOnPop: () => {},
      resetPathOnTerminate: () => {},
      goalAdded: () => {},
      goalRemoved: () => {},
      rawInterruptMode: () => 0,
      cancelAnimationEvents: () => {},
      freeSlot: () => {},
      afterInterrupt: () => {},
      budgetInterrupt: () => assert.fail('bounded numeric item use'),
    }
  return {
    host,
    visited,
    get uses() {
      return uses
    },
    get state() {
      return state
    },
    run() {
      for (let i = 0; state.active; i++) {
        assert.ok(i < 20)
        const clock = state.dueNative
        let steps = 0
        do {
          state = api.stepOriginalAttackGoalRun(state, clock, 'current', host).state
          assert.ok(++steps < 200)
        } while (state.process)
      }
    },
  }
}
test('goal40 sets range1 and reaches item use after a real MoveNear8 numeric continuation', () => {
  for (const near of [true, false]) {
    const f = goalFixture(near)
    f.run()
    assert.equal(f.uses, 1)
    assert.equal(f.state.active, false)
    assert.equal(f.visited.includes(8), !near)
    assert.deepEqual(f.state.frames, [])
  }
})
test('goal40 refuses an absent skill execution owner instead of manufacturing success', () => {
  const f = goalFixture()
  delete f.host.performItemUse
  assert.throws(() => f.run(), /performItemUse/)
  assert.equal(f.uses, 0)
})
