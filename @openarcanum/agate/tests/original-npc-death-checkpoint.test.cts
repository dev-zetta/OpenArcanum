// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric DATA/queue consistency tests; these do not construct native owners.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalNpcCorpseCheckpoint';export * from './server/authority/OriginalNpcDeathCheckpoint';export * from './server/authority/OriginalActorGoalData';export * from './server/authority/OriginalDeathGoalRun'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', result.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
const copy = (value: any) => JSON.parse(JSON.stringify(value)),
  parse = (value: any) => api.readOriginalNpcDeathCheckpoint(value),
  ID = 'owned-defender',
  KILLER = 'owned-killer'
function fixture(animation = 7, ended = false): any {
  const data = api.patchOriginalDeathGoalAnimation(
      api.initializeOriginalActorGoalData({ low: 12, high: 7 }, 31),
      animation,
    ),
    initial = api.createOriginalDeathGoalRun(ID, data, 0, 0),
    selected = (0xd0300000 | (animation << 6)) >>> 0,
    state = ended ? { ...initial, active: false, frameAid: selected } : initial,
    notifications = Array.from({ length: 5 }, (_, i) => ({
      currentHandle: { low: i === 0 ? 12 : 0, high: i === 0 ? 7 : 0 },
      knownBytes: Object.fromEntries(
        (i === 0
          ? Array.from({ length: 36 }, (_, j) => j)
          : [0, 1, ...Array.from({ length: 12 }, (_, j) => 24 + j)]
        ).map(k => [k, i === 0 ? k : 0]),
      ),
    }))
  return {
    version: 2,
    profile: 'original-source-npc-death-checkpoint-v2',
    actorId: ID,
    killerId: KILLER,
    contentIdentity: 'a'.repeat(64),
    sourceAid: 0xd0300000,
    prototypeId: 17190,
    currentAid: ended ? (selected | (10 << 14)) >>> 0 : 0xd0300000,
    clockMs: 0,
    healthDamage: 32000,
    healthDamageAtDeath: 32000,
    maxHitPointsAtDeath: 30,
    maxHitPoints: 30,
    healthSequence: 2,
    result: {
      outcome: 'completed',
      second: 0,
      decay: { scheduledAtSeconds: 0, dueMs: 86400000 },
      focus: { scheduledAtSeconds: 0, dueMs: 600000, killerId: KILLER },
    },
    corpseApplied: ended,
    focusRequests: [{ scheduledAtSeconds: 0, dueMs: 600000 }],
    goal: {
      cell: ended ? null : { slot: 9, generation: 3, allocationSerial: 7, lane: 'death', subject: ID },
      state,
      initialData: data,
      initialDueNative: 5,
      notifications,
    },
  }
}
const corpse = () => [
  { dueMs: 86400000, event: { kind: 'original-corpse-decay', nativeType: 24, holderId: ID, scheduledAtSeconds: 0 } },
]
test('NPC death preserves its causal HP tail across resource maximum changes', () => {
  const value = fixture()
  value.maxHitPointsAtDeath = 77
  value.maxHitPoints = 52
  value.healthDamage = 31975
  const saved = parse(value)
  assert.equal(saved.healthDamageAtDeath, 32000)
  assert.equal(saved.healthDamage, 31975)
  for (const alter of [
    (v: any) => v.healthDamage++,
    (v: any) => v.healthDamageAtDeath--,
    (v: any) => v.maxHitPoints++,
    (v: any) => v.maxHitPointsAtDeath--,
  ]) {
    const bad = copy(value)
    alter(bad)
    assert.throws(() => parse(bad))
  }
})
const focus = () => [
  { dueMs: 600000, event: { kind: 'original-combat-focus', nativeType: 26, holderId: ID, scheduledAtSeconds: 0 } },
]
test('NPC death retains each original body identity before selection and after common slot retirement', () => {
  for (const animation of [7, 17, 18, 19])
    for (const ended of [false, true]) {
      const input = fixture(animation, ended),
        saved = parse(input)
      assert.deepEqual(copy(saved), copy(input))
      input.goal.initialData.knownWords[30] = 99
      assert.equal(saved.goal.initialData.knownWords[30], animation)
      assert.equal(saved.goal.cell === null, ended)
      assert.equal(Object.isFrozen(saved.goal.state), true)
      assert.equal(Object.isFrozen(saved.result.focus), true)
    }
})
test('Dying veto preserves its lethal Resource state without inventing default animation or timers', () => {
  const input = fixture()
  Object.assign(input, {
    healthDamage: 60,
    healthDamageAtDeath: 60,
    result: { outcome: 'vetoed', second: null, decay: null, focus: null },
    corpseApplied: false,
    focusRequests: [],
    goal: null,
  })
  const saved = parse(input)
  api.validateOriginalNpcDeathQueues(saved, [], [], () => {
    throw Error('veto must not read Calendar')
  })
  for (const alter of [
    (v: any) => (v.corpseApplied = true),
    (v: any) => (v.goal = fixture().goal),
    (v: any) => (v.focusRequests = fixture().focusRequests),
    (v: any) => (v.result.second = 0),
  ]) {
    const bad = copy(input)
    alter(bad)
    assert.throws(() => parse(bad))
  }
})
test('NPC image rejects changed constructor operands source identities corpse state and allocation links', () => {
  for (const alter of [
    (v: any) => (v.extra = 1),
    (v: any) => (v.version = 99),
    (v: any) => (v.actorId = ''),
    (v: any) => (v.prototypeId = 0),
    (v: any) => (v.sourceAid |= 1),
    (v: any) => (v.currentAid ^= 1 << 20),
    (v: any) => (v.healthDamage = 60),
    (v: any) => (v.healthSequence = 0),
    (v: any) => (v.corpseApplied = true),
    (v: any) => (v.goal.cell = null),
    (v: any) => (v.goal.cell.subject = KILLER),
    (v: any) => (v.goal.initialData.knownWords[30] = 1),
    (v: any) => (v.goal.state.data.self.low = 99),
    (v: any) => (v.goal.initialData.knownWords[90] = 0),
    (v: any) => (v.goal.notifications[0].currentHandle.low = 99),
    (v: any) => (v.goal.notifications[1].knownBytes[24] = 1),
    (v: any) => (v.result.focus.killerId = 'other'),
    (v: any) => (v.result.decay.dueMs = 1),
    (v: any) => v.focusRequests.push(v.focusRequests[0]),
    (v: any) => (v.focusRequests = []),
    (v: any) => v.focusRequests[0].dueMs++,
  ]) {
    const bad = copy(fixture())
    alter(bad)
    if (bad.focusRequests[0]?.dueMs === 600001)
      assert.throws(() =>
        api.validateOriginalNpcDeathQueues(parse(bad), corpse(), focus(), () => ({ seconds: 0, second: 0 })),
      )
    else assert.throws(() => parse(bad))
  }
})
test('NPC persistence reads bounded own DATA without executing getters proxy traps or sparse entries', () => {
  let calls = 0
  const getter = fixture()
  Object.defineProperty(getter, 'result', {
    enumerable: true,
    get() {
      calls++
      throw Error('unexpected getter')
    },
  })
  assert.throws(() => parse(getter))
  assert.throws(() =>
    parse(
      new Proxy(fixture(), {
        get() {
          calls++
          throw Error('unexpected proxy')
        },
      }),
    ),
  )
  const nested = fixture()
  Object.defineProperty(nested.goal.notifications[0].knownBytes, '0', {
    enumerable: true,
    get() {
      calls++
      throw Error('unexpected nested getter')
    },
  })
  assert.throws(() => parse(nested))
  assert.equal(calls, 0)
  const sparse = fixture()
  delete sparse.focusRequests[0]
  assert.throws(() => parse(sparse))
  const symbol = fixture()
  symbol[Symbol()] = 1
  assert.throws(() => parse(symbol))
})
test('NPC timers retain their exact native holder deadline Calendar and current reschedule census', () => {
  const saved = parse(fixture()),
    calendar = () => ({ seconds: 0, second: 0 })
  api.validateOriginalNpcDeathQueues(saved, corpse(), focus(), calendar)
  for (const kind of ['holder', 'deadline', 'native', 'calendar', 'missing', 'duplicate']) {
    const c = corpse(),
      f = focus()
    if (kind === 'holder') f[0]!.event.holderId = KILLER
    if (kind === 'deadline') c[0]!.dueMs++
    if (kind === 'native') f[0]!.event.nativeType = 24
    if (kind === 'missing') f.pop()
    if (kind === 'duplicate') c.push(c[0]!)
    assert.throws(() =>
      api.validateOriginalNpcDeathQueues(saved, c, f, () => ({ seconds: kind === 'calendar' ? 1 : 0, second: 0 })),
    )
  }
  const advanced = fixture()
  advanced.clockMs = 600000
  advanced.focusRequests = [{ scheduledAtSeconds: 600, dueMs: 1200000 }]
  api.validateOriginalNpcDeathQueues(
    parse(advanced),
    corpse(),
    [
      {
        dueMs: 1200000,
        event: { kind: 'original-combat-focus', nativeType: 26, holderId: ID, scheduledAtSeconds: 600 },
      },
    ],
    (clock: number) => ({ seconds: clock / 1000, second: 0 }),
  )
  advanced.focusRequests = []
  api.validateOriginalNpcDeathQueues(parse(advanced), corpse(), [], calendar)
  assert.throws(() => api.validateOriginalNpcDeathQueues(null, corpse(), [], calendar))
})
function retired(destroyed = true): any {
  return {
    version: 1,
    profile: 'original-source-npc-corpse-v1',
    actorId: ID,
    healthSequence: 2,
    scheduledAtSeconds: 0,
    dueMs: 86400000,
    consumedAtMs: 86400010,
    destroyed,
  }
}
function endedDeath(): any {
  const value = fixture(7, true)
  value.clockMs = 86400010
  value.focusRequests = []
  return parse(value)
}
test('NPC corpse consumption distinguishes completed destruction and Destroy2 veto while joining the same historical death', () => {
  for (const destroyed of [false, true]) {
    const raw = retired(destroyed),
      value = api.readOriginalNpcCorpseCheckpoint(raw)
    assert.deepEqual(copy(value), raw)
    assert.equal(Object.isFrozen(value), true)
    api.validateOriginalNpcCorpseDeath(value, endedDeath(), 86400010)
    raw.destroyed = !destroyed
    assert.equal(value.destroyed, destroyed)
  }
  assert.equal(api.readOriginalNpcCorpseCheckpoint(null), null)
})
test('NPC corpse consumption cannot borrow another actor, health sequence, timer or unfinished death', () => {
  const corpse = api.readOriginalNpcCorpseCheckpoint(retired()),
    death = endedDeath()
  for (const alter of [
    (v: any) => (v.actorId = 'other'),
    (v: any) => v.healthSequence++,
    (v: any) => v.result.decay.scheduledAtSeconds++,
    (v: any) => v.result.decay.dueMs++,
    (v: any) => (v.corpseApplied = false),
    (v: any) => (v.goal = null),
  ]) {
    const bad = copy(death)
    alter(bad)
    assert.throws(() => api.validateOriginalNpcCorpseDeath(corpse, bad, 86400010))
  }
  assert.throws(() => api.validateOriginalNpcCorpseDeath(corpse, parse(fixture()), 86400010))
  assert.throws(() => api.validateOriginalNpcCorpseDeath(corpse, null, 86400010))
  assert.throws(() => api.validateOriginalNpcCorpseDeath(corpse, death, 86400009))
})
test('consumed NPC queue state removes only corpse24 and still validates its original Calendar and current focus requests', () => {
  const death = endedDeath(),
    calendar = () => ({ seconds: 0, second: 0 })
  api.validateOriginalNpcDeathQueues(death, [], [], calendar, true)
  assert.throws(() => api.validateOriginalNpcDeathQueues(death, corpse(), [], calendar, true))
  assert.throws(() => api.validateOriginalNpcDeathQueues(death, [], [], calendar, false))
  assert.throws(() => api.validateOriginalNpcDeathQueues(death, [], [], () => ({ seconds: 1, second: 0 }), true))
  assert.throws(() => api.validateOriginalNpcDeathQueues(null, [], [], calendar, true))
  const active = fixture()
  assert.throws(() => api.validateOriginalNpcDeathQueues(parse(active), [], focus(), calendar, true))
})
test('NPC corpse codec refuses malformed, borrowed and executable fields without running getters or proxy traps', () => {
  let calls = 0
  for (const alter of [
    (v: any) => (v.actorId = ''),
    (v: any) => (v.healthSequence = 0),
    (v: any) => (v.dueMs = 1),
    (v: any) => (v.consumedAtMs = 86399999),
    (v: any) => (v.destroyed = 1),
    (v: any) => (v.profile = 'original-source-pc-corpse-v1'),
    (v: any) => (v.playerId = '0'),
  ]) {
    const bad = retired()
    alter(bad)
    assert.throws(() => api.readOriginalNpcCorpseCheckpoint(bad))
  }
  const getter = retired()
  Object.defineProperty(getter, 'destroyed', {
    enumerable: true,
    get() {
      calls++
      throw Error('foreign getter')
    },
  })
  assert.throws(() => api.readOriginalNpcCorpseCheckpoint(getter))
  assert.throws(() =>
    api.readOriginalNpcCorpseCheckpoint(
      new Proxy(retired(), {
        get() {
          calls++
          throw Error('foreign proxy')
        },
      }),
    ),
  )
  assert.equal(calls, 0)
})
export type {}
