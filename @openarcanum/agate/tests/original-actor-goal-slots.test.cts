// SPDX-License-Identifier: GPL-3.0-or-later
// Pure owned numeric slot/header fixtures, including explicit synthetic headers
// for branch discrimination. No Source, actor lease, Core key or cleanup grant.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalActorGoalSlots';export {readOriginalAttackGoalTable} from './server/authority/OriginalAttackGoalRun'",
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const actor = { low: 17, high: 23 },
  other = { low: 17, high: 24 }
const header = (goal: number, priority = 2, header8 = 0, aliases = [-1, -1, -1]) => ({
  goal,
  priority,
  header8,
  aliases,
})
const native = [
  header(3, 2, 0, [7, 4, -1]),
  header(4, 2, 0, [7, 3, 55]),
  header(5),
  header(6),
  header(7, 2, 0, [4, 3, 55]),
  header(53),
  header(55, 2, 0, [7, 4, -1]),
]
const slot = (at: number, root = 55, fields: Record<string, unknown> = {}) => ({
  slot: at,
  idSlot: at,
  flags: 1,
  goalDepth: 0,
  actor: { ...actor },
  rootGoal: root,
  currentGoal: root,
  ...fields,
})
const guard = <T,>(body: () => T) => body()

test('actual recovery63 interrupts a noncurrent running62 at equal native priority3', () => {
  const fall = api.readOriginalAttackGoalTable(62),
    getUp = api.readOriginalAttackGoalTable(63),
    metadata = [62, 63].map(goal => {
      const h = api.readOriginalAttackGoalTable(goal).header
      return header(goal, h[1], h[2], h.slice(5, 8))
    }),
    row = slot(7, 62, { flags: 0x11 })
  assert.equal(fall.header[1], 3)
  assert.equal(getUp.header[1], 3)
  assert.equal(fall.header[2], 0)
  assert.equal(fall.rows[14].callback, 0)
  assert.equal(getUp.rows[14].callback, 0x42b090)
  assert.deepEqual(api.decideOriginalActorGoalInterrupt(row, getUp.header[1], 0, -1, metadata), {
    nativeReturn: 1,
    action: 'cancel-and-cleanup',
    flags: 0x13,
  })
  assert.equal(api.decideOriginalActorGoalInterrupt(row, 2, 0, -1, metadata).nativeReturn, 0)
  assert.deepEqual(api.decideOriginalActorGoalInterrupt(row, getUp.header[1], 0, 7, metadata), {
    nativeReturn: 1,
    action: 'mark-current',
    flags: 0x13,
  })
})

test('native critical62 cancels a noncurrent turn53 while the separate PC19 event stays selected', () => {
  const metadata = [19, 53, 62].map(goal => {
      const h = api.readOriginalAttackGoalTable(goal).header
      return header(goal, h[1], h[2], h.slice(5, 8))
    }),
    turn = slot(7, 53, { flags: 0x11 }),
    pc = slot(4, 19, { actor: other }),
    rows = [pc, turn],
    calls: number[] = []
  const critical = api.readOriginalAttackGoalTable(62).header
  assert.equal(critical[1], 3)
  assert.equal(critical[2], 0)
  assert.equal(api.readOriginalAttackGoalTable(53).rows[14].callback, 0x42c650)
  assert.equal(
    api.interruptOriginalActorGoalSlots(actor, critical[1], critical[2], 1, {
      guard,
      slots: () => rows,
      interrupt: (row: any, p: number) => {
        const decision = api.decideOriginalActorGoalInterrupt(row, p, 0, pc.slot, metadata)
        assert.deepEqual(decision, { nativeReturn: 1, action: 'cancel-and-cleanup', flags: 0x13 })
        calls.push(row.slot)
        return decision.nativeReturn
      },
    }),
    1,
  )
  assert.deepEqual(calls, [7])
  assert.deepEqual(pc, slot(4, 19, { actor: other }))
  assert.equal(api.decideOriginalActorGoalInterrupt(turn, 1, 0, pc.slot, metadata).nativeReturn, 0)
})

test('44E4D0 matches root or current type in physical order without aliases or intermediate-frame inference', () => {
  const rows = [
      slot(8, 7, { currentGoal: 25 }),
      slot(1, 25, { currentGoal: 52 }),
      slot(2, 7, { currentGoal: 53 }),
      slot(3, 25, { actor: other }),
    ],
    calls: number[][] = []
  assert.equal(
    api.interruptOriginalActorGoalsOfType(actor, 25, -1, [], {
      guard,
      slots: () => rows,
      interrupt: (row: any, p: number) => {
        calls.push([row.slot, p])
        rows.find(r => r.slot === row.slot)!.flags |= 2
        return 1
      },
    }),
    1,
  )
  assert.deepEqual(calls, [
    [1, 6],
    [8, 6],
  ])
  assert.equal(rows.find(r => r.slot === 2)!.flags, 1)
  assert.equal(rows.find(r => r.slot === 3)!.flags, 1)
})
test('44E4D0 replacement priority comes from its header and header8 forces zero even for priority6', () => {
  for (const [priority, header8, expected] of [
    [3, 0, 3],
    [6, 1, 0],
  ]) {
    const calls: number[] = [],
      rows = [slot(1, 25)]
    assert.equal(
      api.interruptOriginalActorGoalsOfType(actor, 25, 7, [header(7, priority, header8)], {
        guard,
        slots: () => rows,
        interrupt: (_r: any, p: number) => {
          calls.push(p)
          return 1
        },
      }),
      1,
    )
    assert.deepEqual(calls, [expected])
  }
  assert.throws(
    () =>
      api.interruptOriginalActorGoalsOfType(actor, 25, 7, [], {
        guard,
        slots() {
          throw Error('unexpected slots')
        },
        interrupt() {
          return 1
        },
      }),
    /header unavailable/,
  )
})
test('typed attack cancellation preserves independent lower and higher foreground slots and their queued timing', () => {
  for (const root of [18, 19]) {
    const effects = [
        { slot: 0, flags: 5, due: 800, frame: 2 },
        { slot: 7, flags: 1, due: 920, frame: 0 },
      ],
      before = structuredClone(effects),
      rows = [
        slot(7, 45),
        slot(4, root, { currentGoal: root === 18 ? 61 : 19 }),
        slot(0, 45, { flags: 5 }),
        slot(8, root, { actor: other }),
      ],
      calls: number[] = []
    assert.equal(
      api.interruptOriginalActorGoalsOfType(actor, root, -1, [], {
        guard,
        slots: () => rows,
        interrupt: (row: any, p: number) => {
          const decision = api.decideOriginalActorGoalInterrupt(row, p, 0, -1, [header(row.currentGoal, 3)])
          assert.equal(decision.action, 'cancel-and-cleanup')
          calls.push(row.slot)
          rows.splice(
            rows.findIndex(r => r.slot === row.slot),
            1,
          )
          const effect = effects.findIndex(f => f.slot === row.slot)
          if (effect >= 0) effects.splice(effect, 1)
          return decision.nativeReturn
        },
      }),
      1,
    )
    assert.deepEqual(calls, [4])
    assert.deepEqual(effects, before)
    assert.deepEqual(
      rows.map(r => [r.slot, r.rootGoal, r.flags]),
      [
        [7, 45, 1],
        [0, 45, 5],
        [8, root, 1],
      ],
    )
  }
})
test('priority3 action construction retains foreground goals while cleaning idle through the actual slot decisions', () => {
  const rows = [slot(7, 45, { flags: 5 }), slot(4, 2), slot(0, 45)],
    metadata = [header(45, 5, 1), header(2, 1, 0)],
    events = [
      { slot: 7, due: 920 },
      { slot: 0, due: 800 },
      { slot: 4, due: 700 },
    ],
    calls: number[][] = []
  const host = {
    guard,
    legacyNetworkFlags: () => 0,
    slots: () => rows,
    interrupt: (row: any, p: number) => {
      const decision = api.decideOriginalActorGoalInterrupt(row, p, 0, -1, metadata)
      calls.push([row.slot, p])
      if (decision.action === 'keep-header8') return decision.nativeReturn
      assert.equal(decision.action, 'cancel-and-cleanup')
      rows.splice(
        rows.findIndex(r => r.slot === row.slot),
        1,
      )
      events.splice(
        events.findIndex(e => e.slot === row.slot),
        1,
      )
      return decision.nativeReturn
    },
  }
  assert.equal(api.interruptOriginalActorGoalSlots(actor, 3, 0, 0, host), 1)
  assert.deepEqual(calls, [
    [0, 3],
    [4, 3],
    [7, 3],
  ])
  assert.deepEqual(events, [
    { slot: 7, due: 920 },
    { slot: 0, due: 800 },
  ])
  assert.deepEqual(
    rows.map(r => [r.slot, r.rootGoal, r.flags]),
    [
      [7, 45, 5],
      [0, 45, 1],
    ],
  )
  calls.length = 0
  assert.equal(api.interruptOriginalActorGoalSlots(actor, 3, 0, 1, host), 1)
  assert.deepEqual(calls, [
    [0, 3],
    [7, 3],
  ])
  assert.equal(events.length, 2)
})
test('44E4D0 stops at a refusal retaining prior staged marks and rechecks the live registry after each call', () => {
  const rows = [slot(1, 25), slot(5, 25), slot(9, 25)],
    calls: number[] = []
  assert.equal(
    api.interruptOriginalActorGoalsOfType(actor, 25, -1, [], {
      guard,
      slots: () => rows,
      interrupt: (r: any) => {
        calls.push(r.slot)
        if (r.slot === 5) return 0
        rows.find(v => v.slot === r.slot)!.flags |= 2
        rows.push(slot(0, 25))
        return 1
      },
    }),
    0,
  )
  assert.deepEqual(calls, [1, 5])
  assert.equal(rows[0]!.flags, 3)
  assert.equal(rows[2]!.flags, 1)
})
test('44E4D0 current-slot interruption marks bit2 while preserving selected frames for the real interpreter tail', () => {
  const rows = [slot(4, 25, { currentGoal: 52, goalDepth: 1, flags: 0x441 })],
    frames = [25, 52],
    calls: string[] = []
  assert.equal(
    api.interruptOriginalActorGoalsOfType(actor, 25, -1, [], {
      guard,
      slots: () => rows,
      interrupt: (r: any, p: number) => {
        const decision = api.decideOriginalActorGoalInterrupt(r, p, 0, 4, [header(52, 2)])
        assert.equal(decision.action, 'mark-current')
        rows[0]!.flags = decision.flags
        calls.push('marked')
        return decision.nativeReturn
      },
    }),
    1,
  )
  assert.equal(rows[0]!.flags, 0x443)
  assert.deepEqual(frames, [25, 52])
  assert.deepEqual(calls, ['marked'])
  const asyncRows = [slot(2, 25)]
  assert.throws(
    () =>
      api.interruptOriginalActorGoalsOfType(actor, 25, -1, [], {
        guard,
        slots: () => asyncRows,
        interrupt: () => Promise.resolve(1),
      }),
    /synchronously/,
  )
})

test('44D2F0/44D340 filter actual flag/depth/id/handle gates and select ascending physical slots', () => {
  const rows = [
    slot(9),
    slot(0, 55, { flags: 0 }),
    slot(1, 55, { flags: 3 }),
    slot(2, 55, { goalDepth: -1 }),
    slot(3, 55, { idSlot: -1 }),
    slot(4, 55, { actor: other }),
    slot(7),
    slot(5, 55, { actor: { low: 18, high: 23 } }),
  ]
  const before = structuredClone(rows),
    first = api.findOriginalActorGoalSlot(rows, actor)
  assert.equal(first.slot, 7)
  assert.equal(Object.isFrozen(first) && Object.isFrozen(first.actor), true)
  assert.equal(api.findOriginalActorGoalSlot(rows, actor, 7).slot, 9)
  assert.equal(api.findOriginalActorGoalSlot(rows, actor, 9), null)
  assert.deepEqual(rows, before)
  // Native eligibility only tests idSlot!=-1. Modern actualCore key/lease review
  // is mandatory elsewhere and must not be attributed to this weak native test.
  assert.equal(api.findOriginalActorGoalSlot([slot(3, 55, { idSlot: 9 })], actor).slot, 3)
})

test('44E830 compatible-root query is first-only and never recursively follows aliases', () => {
  const rows = [slot(9, 7), slot(1, 53)]
  assert.equal(
    api.findOriginalActorCompatibleGoal(rows, actor, 4, native),
    null,
    'later compatible7 is masked by first53',
  )
  rows[1]!.flags = 3
  assert.equal(
    api.findOriginalActorCompatibleGoal(rows, actor, 4, native).slot,
    9,
    'flag2 removes first53 from eligibility',
  )
  for (const root of [4, 7, 3, 55])
    assert.equal(api.findOriginalActorCompatibleGoal([slot(2, root)], actor, 4, native).rootGoal, root)
  const stop = [header(4, 2, 0, [-1, 7, 55]), header(7, 2, 0, [53, -1, -1])]
  assert.equal(
    api.findOriginalActorCompatibleGoal([slot(2, 7)], actor, 4, stop),
    null,
    '-1 terminates rather than skipping to later words',
  )
  assert.equal(
    api.findOriginalActorCompatibleGoal([slot(2, 53)], actor, 4, native),
    null,
    'alias7 metadata is not transitively searched',
  )
  assert.equal(api.findOriginalActorCompatibleGoal(rows, { low: 0, high: 0 }, 4, []), null)
  assert.equal(api.findOriginalActorCompatibleGoal(rows, actor, -1, []), null)
})

test('423300 scans all eligible ROOT headers while interruption reads the TOP header', () => {
  const metadata = [header(7, 2, 1), header(53, 2, 0)],
    rows = [slot(4, 53), slot(1, 7, { currentGoal: 53 })]
  assert.equal(
    api.findOriginalActorHeader8ZeroGoal(rows, actor, metadata).slot,
    4,
    'root7 header8 protects the firstslot regardless of its current child',
  )
  assert.equal(
    api.decideOriginalActorGoalInterrupt(rows[1], 2, 0, -1, metadata).action,
    'cancel-and-cleanup',
    'top53 controls priority interruption',
  )
  rows[0]!.flags = 3
  assert.equal(api.findOriginalActorHeader8ZeroGoal(rows, actor, metadata), null)
})

test('436FA0 selection skips a live damage45 overlay and retains its flags and physical slot', () => {
  const rows = [slot(2, 45, { flags: 0x2001 })],
    metadata = [header(45, 5, 1), header(7, 2, 0)],
    before = structuredClone(rows)
  assert.equal(api.findOriginalActorHeader8ZeroGoal(rows, actor, metadata), null)
  assert.deepEqual(rows, before)
  rows.push(slot(9, 7))
  assert.equal(api.findOriginalActorHeader8ZeroGoal(rows, actor, metadata).slot, 9)
  assert.deepEqual(rows[0], before[0])
})

test('4E2C0 preserves header8 success without marking below6 and forced6 bypasses that early return', () => {
  const input = slot(2, 7, { flags: 0x41 }),
    metadata = [header(7, 5, 1)]
  assert.deepEqual(api.decideOriginalActorGoalInterrupt(input, 0, 0, -1, metadata), {
    nativeReturn: 1,
    action: 'keep-header8',
    flags: 0x41,
  })
  assert.deepEqual(api.decideOriginalActorGoalInterrupt(input, 6, 0, -1, metadata), {
    nativeReturn: 1,
    action: 'cancel-and-cleanup',
    flags: 0x43,
  })
  assert.equal(input.flags, 0x41)
})

test('4E2C0 priority2 and3 equality succeeds; other priorities require greater and5 is protected below6', () => {
  for (const [level, lower, equal, greater] of [
    [2, 0, 1, 1],
    [3, 0, 1, 1],
    [4, 0, 0, 1],
    [5, 0, 0, 1],
  ]) {
    const row = slot(1, 7),
      metadata = [header(7, level)]
    assert.equal(api.decideOriginalActorGoalInterrupt(row, level - 1, 0, -1, metadata).nativeReturn, lower)
    assert.equal(api.decideOriginalActorGoalInterrupt(row, level, 0, -1, metadata).nativeReturn, equal)
    assert.equal(api.decideOriginalActorGoalInterrupt(row, level + 1, 0, -1, metadata).nativeReturn, greater)
  }
  assert.equal(api.decideOriginalActorGoalInterrupt(slot(1, 7), 0, 0, -1, [header(7, 0)]).nativeReturn, 0)
})

test('current executing slot only marks bit2; inactive refuses and raw cleanup mode bypasses top-header policy', () => {
  assert.deepEqual(api.decideOriginalActorGoalInterrupt(slot(2, 7, { flags: 0x41 }), 2, 0, 2, native), {
    nativeReturn: 1,
    action: 'mark-current',
    flags: 0x43,
  })
  assert.equal(api.decideOriginalActorGoalInterrupt(slot(2, 7, { flags: 0 }), 6, 1, 2, []).action, 'refuse-inactive')
  assert.equal(api.decideOriginalActorGoalInterrupt(slot(2, 86), 0, 1, -1, []).action, 'cancel-without-cleanup')
  assert.equal(
    api.decideOriginalActorGoalInterrupt(slot(2, 86, { goalDepth: -1 }), 0, 0, -1, []).action,
    'cancel-and-cleanup',
  )
})

test('424070 re-reads live slots and sees newly eligible higher cells but never restarts below prior', () => {
  let rows = [slot(1), slot(4)],
    reads = 0
  const visited: number[] = []
  const result = api.interruptOriginalActorGoalSlots(actor, 2, 0, 1, {
    guard,
    slots() {
      reads++
      return rows
    },
    interrupt(row: any, p: number) {
      assert.equal(p, 2)
      visited.push(row.slot)
      rows = rows.filter(x => x.slot !== row.slot)
      if (row.slot === 1) rows.push(slot(0), slot(2))
      return 1
    },
  })
  assert.equal(result, 1)
  assert.deepEqual(visited, [1, 2, 4])
  assert.equal(reads, 4)
  assert.deepEqual(
    rows.map(x => x.slot),
    [0],
  )
})

test('424070 first refusal retains earlier successful staged cleanup and does not visit later cells', () => {
  let rows = [slot(1), slot(3), slot(5)]
  const visited: number[] = []
  const result = api.interruptOriginalActorGoalSlots(actor, 2, 0, 1, {
    guard,
    slots: () => rows,
    interrupt(row: any) {
      visited.push(row.slot)
      if (row.slot === 3) return 0
      rows = rows.filter(x => x.slot !== row.slot)
      return 1
    },
  })
  assert.equal(result, 0)
  assert.deepEqual(visited, [1, 3])
  assert.deepEqual(
    rows.map(x => x.slot),
    [3, 5],
  )
})

test('424070 honors header8 no-op while continuing to later cells and preserves current cell for its real continuation', () => {
  let rows = [slot(0, 7), slot(1, 53), slot(2, 55)]
  const metadata = [header(7, 2, 1), header(53), header(55)],
    actions: string[] = []
  assert.equal(
    api.interruptOriginalActorGoalSlots(actor, 2, 0, 1, {
      guard,
      slots: () => rows,
      interrupt(row: any, p: number) {
        const d = api.decideOriginalActorGoalInterrupt(row, p, 0, 1, metadata)
        actions.push(d.action)
        if (d.action === 'cancel-and-cleanup') rows = rows.filter(x => x.slot !== row.slot)
        else if (d.action === 'mark-current') rows = rows.map(x => (x.slot === row.slot ? { ...x, flags: d.flags } : x))
        return d.nativeReturn
      },
    }),
    1,
  )
  assert.deepEqual(actions, ['keep-header8', 'mark-current', 'cancel-and-cleanup'])
  assert.deepEqual(
    rows.map(x => [x.slot, x.flags]),
    [
      [0, 1],
      [1, 3],
    ],
  )
})

test('secondary nonzero forces effective priority0 and forced0 does not invent a network implementation', () => {
  let seen = -1
  assert.equal(
    api.interruptOriginalActorGoalSlots(actor, 6, 7, 1, {
      guard,
      slots: () => [slot(2)],
      interrupt(_r: any, p: number) {
        seen = p
        return 0
      },
    }),
    0,
  )
  assert.equal(seen, 0)
  assert.throws(
    () =>
      api.interruptOriginalActorGoalSlots(actor, 2, 0, 0, {
        guard,
        slots() {
          throw Error('must not reach slots')
        },
        interrupt() {
          throw Error('must not interrupt')
        },
      }),
    /offline policy/,
  )
})

test('bounded DTO and synchronous-port refusals expose no mutable slot/key authority', () => {
  assert.throws(() => api.findOriginalActorGoalSlot([slot(2), slot(2)], actor), /duplicate/)
  assert.throws(
    () =>
      api.findOriginalActorGoalSlot(
        Array.from({ length: 217 }, (_, i) => slot(i)),
        actor,
      ),
    /216/,
  )
  assert.throws(
    () => api.findOriginalActorCompatibleGoal([slot(2)], actor, 4, [{ ...header(4), aliases: [7] }]),
    /three native alias/,
  )
  assert.throws(() => api.findOriginalActorCompatibleGoal([slot(2)], actor, 4, []), /header unavailable/)
  assert.throws(
    () =>
      api.interruptOriginalActorGoalSlots(actor, 2, 0, 1, {
        guard,
        slots: () => Promise.resolve([]),
        interrupt: () => 1,
      }),
    /synchronously/,
  )
  assert.throws(
    () =>
      api.interruptOriginalActorGoalSlots(actor, 2, 0, 1, {
        guard,
        slots: () => [slot(2)],
        interrupt: () => Promise.resolve(1),
      }),
    /synchronously/,
  )
})

//233D0 fixtures discriminate first-root priority from maximum/TOP/alias policies.
test('233D0 defaults to0 with no eligible slots and grants no actual owner from numeric handles', () => {
  assert.equal(api.readOriginalActorGoalPriority([], actor, []), 0)
  assert.equal(
    api.readOriginalActorGoalPriority([slot(1, 86, { flags: 0 }), slot(2, 86, { actor: other })], actor, []),
    0,
  )
})

test('233D0 returns ascending first ROOT priority rather than array order maximum or TOP priority', () => {
  const rows = [slot(9, 55), slot(1, 7, { currentGoal: 53 })],
    metadata = [header(7, 1, 0, [55, 53, -1]), header(55, 5), header(53, 6)],
    before = structuredClone(rows)
  assert.equal(api.readOriginalActorGoalPriority(rows, actor, metadata), 1)
  assert.deepEqual(rows, before, 'numeric query must not mutate the supplied slot projection')
  rows[1]!.flags = 3
  assert.equal(api.readOriginalActorGoalPriority(rows, actor, metadata), 5)
})

test('233D0 skips every nonzero ROOT header8 regardless of child and defaults when all are protected', () => {
  const rows = [slot(2, 7, { currentGoal: 53 }), slot(4, 55)],
    metadata = [header(7, 5, -1), header(55, 2), header(53, 6)]
  assert.equal(api.readOriginalActorGoalPriority(rows, actor, metadata), 2)
  metadata[1]!.header8 = 1
  assert.equal(api.readOriginalActorGoalPriority(rows, actor, metadata), 0)
})

test('233D0 preserves native flag depth idSlot and complete two-word actor eligibility', () => {
  const rows = [
    slot(0, 86, { flags: 0 }),
    slot(1, 86, { flags: 3 }),
    slot(2, 86, { goalDepth: -1 }),
    slot(3, 86, { idSlot: -1 }),
    slot(4, 86, { actor: other }),
    slot(5, 86, { actor: { low: 18, high: 23 } }),
    slot(215, 7, { flags: 0x80000001, goalDepth: 7, idSlot: -2 }),
  ]
  assert.equal(
    api.readOriginalActorGoalPriority(rows, actor, native),
    2,
    'native idSlot checks only !=-1; live ownership still needs genuine Core proof',
  )
  rows[6]!.flags = 0x80000003
  assert.equal(api.readOriginalActorGoalPriority(rows, actor, native), 0)
})

test('233D0 requires only reached root headers and never uses another root alias as metadata', () => {
  const rows = [slot(1, 7), slot(9, 86)],
    metadata = [header(7, 2, 0, [86, -1, -1])]
  assert.equal(
    api.readOriginalActorGoalPriority(rows, actor, metadata),
    2,
    'unreached later root header is not requested',
  )
  metadata[0]!.header8 = 1
  assert.throws(() => api.readOriginalActorGoalPriority(rows, actor, metadata), /root native goal header unavailable/)
  rows[1]!.flags = 3
  assert.equal(api.readOriginalActorGoalPriority(rows, actor, metadata), 0)
})

test('233D0 rereads current numeric flags and root metadata without retaining a priority verdict', () => {
  const rows = [slot(3, 7)],
    metadata = [header(7)]
  assert.equal(api.readOriginalActorGoalPriority(rows, actor, metadata), 2)
  rows[0]!.flags = 3
  assert.equal(api.readOriginalActorGoalPriority(rows, actor, metadata), 0)
  rows[0]!.flags = 1
  metadata[0]!.priority = 5
  assert.equal(api.readOriginalActorGoalPriority(rows, actor, metadata), 5)
  metadata[0]!.header8 = 1
  assert.equal(api.readOriginalActorGoalPriority(rows, actor, metadata), 0)
})

test('233D0 preserves signed DWORD priority and native7 or55 supplies priority2', () => {
  for (const goal of [7, 55]) assert.equal(api.readOriginalActorGoalPriority([slot(2, goal)], actor, native), 2)
  for (const priority of [-0x80000000, 0, 0x7fffffff])
    assert.equal(api.readOriginalActorGoalPriority([slot(2, 7)], actor, [header(7, priority)]), priority)
})

test('424070 forced0 requires offline policy before local scanning while forced1 never queries the network', () => {
  const calls: string[] = [],
    base = {
      guard,
      slots: () => {
        calls.push('slots')
        return []
      },
      interrupt: () => 1,
    }
  assert.throws(() => api.interruptOriginalActorGoalSlots(actor, 4, 0, 0, base), /offline/)
  assert.deepEqual(calls, [])
  for (const flags of [1, 2, 3]) {
    assert.throws(
      () =>
        api.interruptOriginalActorGoalSlots(actor, 4, 0, 0, {
          ...base,
          legacyNetworkFlags: () => {
            calls.push('network')
            return flags
          },
        }),
      /packet owner/,
    )
    assert.equal(calls.at(-1), 'network')
  }
  calls.length = 0
  assert.equal(
    api.interruptOriginalActorGoalSlots(actor, 4, 0, 0, {
      ...base,
      legacyNetworkFlags: () => {
        calls.push('network')
        return 0
      },
    }),
    1,
  )
  assert.deepEqual(calls, ['network', 'slots'])
  calls.length = 0
  assert.equal(
    api.interruptOriginalActorGoalSlots(actor, 4, 0, 1, {
      ...base,
      legacyNetworkFlags: () => {
        throw Error('unreached')
      },
    }),
    1,
  )
  assert.deepEqual(calls, ['slots'])
})

test('44E160 bypasses priority and headers, retains flags8002 and distinguishes the actual current slot', () => {
  for (const root of [31, 45, 53]) {
    const row = slot(4, root, { flags: 0x10001 })
    assert.deepEqual(api.decideOriginalActorGoalAbort(row, -1), {
      nativeReturn: 1,
      action: 'cancel-and-cleanup',
      flags: 0x18003,
    })
    assert.deepEqual(api.decideOriginalActorGoalAbort(row, 4), {
      nativeReturn: 1,
      action: 'mark-current',
      flags: 0x18003,
    })
  }
  assert.deepEqual(api.decideOriginalActorGoalAbort(slot(2, 53, { flags: 0x8000 }), -1), {
    nativeReturn: 0,
    action: 'refuse-inactive',
    flags: 0x8000,
  })
})
test('423FF0 nonzero4A7FB0 returns before actor or slot suppliers', () => {
  for (const mode of [1, 2, 0xffffffff]) {
    const calls: string[] = []
    assert.equal(
      api.cancelOriginalActorGoalSlots(null, {
        guard,
        cancellationMode: () => {
          calls.push('mode')
          return mode
        },
        slots: () => assert.fail('slots'),
        abort: () => assert.fail('abort'),
      }),
      1,
    )
    assert.deepEqual(calls, ['mode'])
  }
})
test('423FF0 force-aborts eligible live physical slots in ascending order', () => {
  const rows = [
      slot(8),
      slot(3, 31),
      slot(6, 53, { flags: 3 }),
      slot(2, 53, { actor: other }),
      slot(1, 53, { idSlot: -1 }),
      slot(4, 53, { goalDepth: -1 }),
    ],
    calls: number[] = []
  assert.equal(
    api.cancelOriginalActorGoalSlots(actor, {
      guard,
      cancellationMode: () => 0,
      slots: () => rows,
      abort: (row: any) => {
        calls.push(row.slot)
        rows.find(r => r.slot === row.slot)!.flags |= 0x8002
        return 1
      },
    }),
    1,
  )
  assert.deepEqual(calls, [3, 8])
  assert.equal(rows.find(r => r.slot === 2)!.flags, 1)
})
test('423FF0 rereads callback changes without restarting below the last physical slot', () => {
  const rows = [slot(3), slot(8)],
    calls: number[] = []
  assert.equal(
    api.cancelOriginalActorGoalSlots(actor, {
      guard,
      cancellationMode: () => 0,
      slots: () => rows,
      abort: (row: any) => {
        calls.push(row.slot)
        rows.splice(
          rows.findIndex(r => r.slot === row.slot),
          1,
        )
        if (row.slot === 3) {
          rows.splice(
            rows.findIndex(r => r.slot === 8),
            1,
          )
          rows.push(slot(1), slot(10))
        }
        return -7
      },
    }),
    1,
  )
  assert.deepEqual(calls, [3, 10])
  assert.deepEqual(
    rows.map(r => r.slot),
    [1],
  )
})
test('423FF0 stops at native false while retaining earlier staged cancellation', () => {
  const rows = [slot(1), slot(2), slot(3)],
    calls: number[] = []
  assert.equal(
    api.cancelOriginalActorGoalSlots(actor, {
      guard,
      cancellationMode: () => 0,
      slots: () => rows,
      abort: (row: any) => {
        calls.push(row.slot)
        if (row.slot === 2) return 0
        rows.find(r => r.slot === row.slot)!.flags |= 0x8002
        return 1
      },
    }),
    0,
  )
  assert.deepEqual(calls, [1, 2])
  assert.deepEqual(
    rows.map(r => r.flags),
    [0x8003, 1, 1],
  )
})
test('423FF0 refuses asynchronous native ports and malformed mode before continuing', () => {
  const base = { guard, cancellationMode: () => 0, slots: () => [slot(1)], abort: () => 1 }
  for (const mode of [null, NaN, -1, 1.5, Promise.resolve(0)])
    assert.throws(() => api.cancelOriginalActorGoalSlots(actor, { ...base, cancellationMode: () => mode }))
  assert.throws(
    () => api.cancelOriginalActorGoalSlots(actor, { ...base, abort: () => Promise.resolve(1) }),
    /synchronously/,
  )
  assert.throws(
    () => api.cancelOriginalActorGoalSlots(actor, { ...base, slots: () => Promise.resolve([]) }),
    /synchronously/,
  )
})
test('423FF0 guard expires, refuses replay and must actually return the native result', () => {
  let saved: any
  const base = { cancellationMode: () => 0, slots: () => [], abort: () => assert.fail('abort') }
  assert.equal(
    api.cancelOriginalActorGoalSlots(actor, {
      ...base,
      guard: (body: any) => {
        saved = body
        return body()
      },
    }),
    1,
  )
  assert.throws(() => saved(), /expired or replayed/)
  assert.throws(
    () =>
      api.cancelOriginalActorGoalSlots(actor, {
        ...base,
        guard: (body: any) => {
          body()
          return body()
        },
      }),
    /expired or replayed/,
  )
  assert.throws(() => api.cancelOriginalActorGoalSlots(actor, { ...base, guard: () => 1 }), /actual synchronous/)
  assert.throws(
    () =>
      api.cancelOriginalActorGoalSlots(actor, {
        ...base,
        guard: (body: any) => {
          body()
          return 0
        },
      }),
    /actual synchronous/,
  )
})
