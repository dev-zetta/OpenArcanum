// SPDX-License-Identifier: GPL-3.0-or-later
import type OriginalReaction from '../dist-types/server/authority/OriginalReaction'
import type {
  OriginalReactionActor,
  OriginalReactionFacts,
  OriginalReactionAdjustFacts,
  OriginalReactionSnapshot,
  OriginalReactionClock,
  OriginalReactionDraft,
} from '../dist-types/server/authority/OriginalReaction'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Ledger: typeof OriginalReaction
let second: typeof import('../dist-types/server/authority/OriginalReaction')['originalReactionClockSecond']
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    entryPoints: [path.join(root, '@openarcanum/agate/src/server/authority/OriginalReaction.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  Ledger = compiled.exports.default
  second = compiled.exports.originalReactionClockSecond
})
const actors: readonly OriginalReactionActor[] = [
  { id: 'npc-a', type: 'Npc', baseReaction: 50 },
  { id: 'npc-b', type: 'Npc', baseReaction: 70 },
  ...Array.from({ length: 12 }, (_, index): OriginalReactionActor => ({ id: `pc-${index + 1}`, type: 'Pc' })),
]
const clock: OriginalReactionClock = { clockMilliseconds: 125000 }
function facts(overrides: Partial<OriginalReactionFacts> = {}): OriginalReactionFacts {
  return {
    effectiveBeauty: 8,
    beautyExtraordinary: false,
    beautyReactionModifier: -7,
    pcReactionModifierEffects: 'identity',
    npcRaceIndex: 7,
    pcRaceIndex: 0,
    raceAdjustment: 0,
    reputationAdjustment: 0,
    npcAloof: false,
    npcMonstrous: false,
    hostile: false,
    mindControllerId: null,
    pcReactionEffects: 'identity',
    flags: 0,
    ...overrides,
  }
}
function adjustment(overrides: Partial<OriginalReactionAdjustFacts> = {}): OriginalReactionAdjustFacts {
  return {
    ...clock,
    pcAdjustmentEffects: 'identity',
    mindControllerId: null,
    pcExtraordinaryCharisma: false,
    pcLeaderId: null,
    immediateLeaderId: null,
    ...overrides,
  }
}
function npc(snapshot: OriginalReactionSnapshot, id = 'npc-a') {
  return snapshot.npcs.find(row => row.id === id)!
}
function changed(ledger: OriginalReaction, action: (draft: OriginalReactionDraft) => void) {
  const draft = ledger.draft()
  action(draft)
  const prepared = draft.prepare()
  prepared.apply()
  return prepared
}
function full(ledger: OriginalReaction, levels: readonly number[]): OriginalReactionSnapshot {
  const state = structuredClone(ledger.snapshot()) as any
  for (let index = 1; index < 10; index++)
    state.npcs[0].slots[index] = { pcId: `pc-${index}`, level: levels[index - 1], time: index }
  return state
}

test('initial memory is immutable, world-owned and stores original base separately from computed reaction', () => {
  const first = new Ledger(actors),
    other = new Ledger(actors)
  assert.equal(first.stored('npc-a', 'pc-1'), 50)
  assert.equal(first.reaction('npc-a', 'pc-1', facts()), 43)
  assert.equal(first.reaction('npc-b', 'pc-1', facts()), 63)
  assert.equal(first.met('npc-a', 'pc-1'), false)
  assert.ok(Object.isFrozen(first.snapshot()))
  assert.ok(Object.isFrozen(first.snapshot().npcs))
  assert.ok(Object.isFrozen(npc(first.snapshot())))
  assert.ok(Object.isFrozen(npc(first.snapshot()).slots))
  assert.ok(Object.isFrozen(npc(first.snapshot()).slots[0]))
  changed(first, draft => {
    draft.adjust('npc-a', 'pc-1', 10, adjustment())
  })
  assert.equal(first.reaction('npc-a', 'pc-1', facts()), 53)
  assert.equal(other.reaction('npc-a', 'pc-1', facts()), 43)
  assert.equal(first.stored('npc-a', 'pc-2'), 50)
  assert.equal(first.stored('npc-b', 'pc-1'), 70)
})

test('begin creates temporary slot0; first response is unmet until close retains a persistent entry', () => {
  const ledger = new Ledger(actors),
    before = ledger.snapshot(),
    draft = ledger.draft()
  draft.begin('npc-a', 'pc-1', { ...clock, forceGoodReaction: false })
  assert.strictEqual(ledger.snapshot(), before)
  assert.equal(draft.current('npc-a'), 'pc-1')
  assert.equal(draft.met('npc-a', 'pc-1'), false)
  assert.equal(draft.stored('npc-a', 'pc-1'), 50)
  assert.equal(draft.reaction('npc-a', 'pc-1', facts()), 43)
  assert.deepEqual(npc(draft.snapshot()).slots[0], { pcId: 'pc-1', level: 50, time: 5 })
  const started = draft.prepare()
  started.apply()
  assert.equal(ledger.current('npc-a'), 'pc-1')
  assert.equal(ledger.met('npc-a', 'pc-1'), false)
  const closed = ledger.draft()
  assert.equal(closed.close('npc-a', 'pc-1', { clockMilliseconds: 126999 }), true)
  assert.equal(closed.current('npc-a'), null)
  assert.equal(closed.met('npc-a', 'pc-1'), true)
  assert.deepEqual(npc(closed.snapshot()).slots.slice(0, 2), [
    { pcId: null, level: 50, time: 6 },
    { pcId: 'pc-1', level: 50, time: 6 },
  ])
  closed.prepare().apply()
  assert.equal(ledger.met('npc-a', 'pc-1'), true)
})

test('a whole dialogue effect draft reads preceding RE changes and prepares one reversible participant', () => {
  const ledger = new Ledger(actors),
    before = ledger.snapshot(),
    draft = ledger.draft()
  draft.begin('npc-a', 'pc-1', { ...clock, forceGoodReaction: false })
  draft.adjust('npc-a', 'pc-1', 20, adjustment())
  assert.equal(draft.reaction('npc-a', 'pc-1', facts()), 63)
  draft.adjust('npc-a', 'pc-1', -5, adjustment())
  assert.equal(draft.stored('npc-a', 'pc-1'), 65)
  assert.equal(
    draft.met('npc-a', 'pc-1'),
    false,
    'RE updates temporary existing slot, without allocating a persistent slot',
  )
  draft.close('npc-a', 'pc-1', clock)
  assert.equal(draft.met('npc-a', 'pc-1'), true)
  const prepared = draft.prepare()
  assert.equal(prepared.changed, true)
  assert.strictEqual(ledger.snapshot(), before)
  assert.throws(() => draft.snapshot(), { code: 'EXPIRED_REACTION_DRAFT' })
  assert.throws(() => draft.prepare(), { code: 'EXPIRED_REACTION_DRAFT' })
  prepared.apply()
  assert.equal(ledger.stored('npc-a', 'pc-1'), 65)
  assert.equal(ledger.reaction('npc-a', 'pc-1', facts()), 58)
  prepared.rollback()
  assert.strictEqual(ledger.snapshot(), before)
  prepared.rollback()
  assert.throws(() => prepared.apply(), { code: 'STALE_REACTION' })
})

test('begin fate raises stored values below100 only; existing temporary and persistent PC are legitimate', () => {
  const ledger = new Ledger(actors)
  changed(ledger, draft => {
    draft.adjust('npc-a', 'pc-1', 20, adjustment())
  })
  changed(ledger, draft => {
    draft.begin('npc-a', 'pc-1', { ...clock, forceGoodReaction: true })
  })
  assert.equal(ledger.stored('npc-a', 'pc-1'), 100)
  assert.equal(ledger.reaction('npc-a', 'pc-1', facts()), 93)
  assert.equal(ledger.met('npc-a', 'pc-1'), true)
  assert.equal(
    npc(ledger.snapshot()).slots[1]!.level,
    70,
    'temporary fate does not prematurely rewrite persistent value',
  )
  const restored = new Ledger(actors, ledger.snapshot())
  assert.equal(restored.current('npc-a'), 'pc-1')
  changed(restored, draft => {
    draft.adjust('npc-a', 'pc-1', 25, adjustment())
    draft.begin('npc-a', 'pc-1', { ...clock, forceGoodReaction: true })
  })
  assert.equal(restored.stored('npc-a', 'pc-1'), 125)
})

test('retention uses first free persistent slot and never slot0 as spare memory', () => {
  const ledger = new Ledger(actors),
    state = full(ledger, Array(9).fill(50)) as any
  state.npcs[0].slots[3] = { pcId: null, level: 99, time: 59 }
  state.npcs[0].slots[7] = { pcId: null, level: -100, time: 2 }
  ledger.prepareRestore(state).apply()
  changed(ledger, draft => {
    draft.adjust('npc-a', 'pc-10', 0, adjustment())
    assert.equal(draft.met('npc-a', 'pc-10'), false)
    draft.begin('npc-a', 'pc-10', { ...clock, forceGoodReaction: false })
    assert.equal(draft.close('npc-a', 'pc-10', clock), true)
  })
  assert.equal(npc(ledger.snapshot()).slots[3]!.pcId, 'pc-10')
  assert.equal(npc(ledger.snapshot()).slots[7]!.pcId, null)
  assert.equal(ledger.current('npc-a'), null)
})

test('retention compares strict distance equality and chooses first weakest, ignoring timestamps', () => {
  const ledger = new Ledger(actors)
  ledger.prepareRestore(full(ledger, [60, 40, 80, 20, 80, 20, 80, 20, 80])).apply()
  let draft = ledger.draft()
  draft.begin('npc-a', 'pc-10', { ...clock, forceGoodReaction: false })
  draft.adjust('npc-a', 'pc-10', 10, adjustment())
  assert.equal(draft.close('npc-a', 'pc-10', clock), false, 'incoming distance10 equals weakest10')
  draft.prepare().apply()
  assert.equal(ledger.met('npc-a', 'pc-10'), false)
  draft = ledger.draft()
  draft.begin('npc-a', 'pc-10', { ...clock, forceGoodReaction: false })
  draft.adjust('npc-a', 'pc-10', -11, adjustment())
  assert.equal(draft.close('npc-a', 'pc-10', clock), true)
  draft.prepare().apply()
  assert.equal(npc(ledger.snapshot()).slots[1]!.pcId, 'pc-10', 'first equal weakest wins')
  assert.equal(npc(ledger.snapshot()).slots[2]!.pcId, 'pc-2')
  assert.equal(ledger.met('npc-a', 'pc-1'), false)
  assert.equal(ledger.met('npc-a', 'pc-10'), true)
})

test('a full neutral memory can close without remembering a new PC', () => {
  const ledger = new Ledger(actors)
  ledger.prepareRestore(full(ledger, Array(9).fill(50))).apply()
  const draft = ledger.draft()
  draft.begin('npc-a', 'pc-10', { ...clock, forceGoodReaction: false })
  assert.equal(draft.close('npc-a', 'pc-10', clock), false)
  assert.equal(draft.met('npc-a', 'pc-10'), false)
  draft.prepare().apply()
  assert.equal(ledger.current('npc-a'), null)
  assert.equal(ledger.met('npc-a', 'pc-10'), false)
})

test('retention preserves original signed INT32 subtraction at extreme levels', () => {
  const ledger = new Ledger(actors)
  ledger.prepareRestore(full(ledger, [-2147483648, 80, 80, 80, 80, 80, 80, 80, 80])).apply()
  // Original0x4C15A0 compares level<=50 before calculating (50-level)|0.
  // MIN_INT therefore has a negative wrapped strength and is the weakest.
  changed(ledger, draft => {
    draft.begin('npc-a', 'pc-10', { ...clock, forceGoodReaction: false })
    assert.equal(draft.close('npc-a', 'pc-10', clock), true)
  })
  assert.equal(npc(ledger.snapshot()).slots[1]!.pcId, 'pc-10')
})

test('forget clears only the persistent PC handle, preserving stale values and temporary slot0', () => {
  const ledger = new Ledger(actors)
  changed(ledger, draft => {
    draft.adjust('npc-a', 'pc-1', 12, adjustment())
    draft.begin('npc-a', 'pc-1', { ...clock, forceGoodReaction: false })
  })
  const persistent = npc(ledger.snapshot()).slots[1]!
  changed(ledger, draft => {
    assert.equal(draft.forget('npc-a', 'pc-1'), true)
    assert.equal(draft.forget('npc-a', 'pc-1'), false)
    assert.equal(draft.current('npc-a'), 'pc-1')
    assert.equal(draft.met('npc-a', 'pc-1'), false)
    assert.equal(draft.stored('npc-a', 'pc-1'), 62)
  })
  assert.deepEqual(npc(ledger.snapshot()).slots[1], { ...persistent, pcId: null })
  new Ledger(actors, ledger.snapshot())
})

test('read order preserves hostility, identity gates, Aloof/monstrous skips, term clamp and controller floor', () => {
  const ledger = new Ledger(actors)
  assert.equal(
    ledger.reaction(
      'npc-a',
      'pc-1',
      facts({ hostile: true, pcReactionEffects: 'unsupported', beautyExtraordinary: true }),
    ),
    0,
  )
  assert.equal(ledger.reaction('pc-1', 'pc-2', facts({ pcReactionEffects: 'unsupported' })), 50)
  assert.equal(ledger.reaction('pc-1', 'pc-2', facts({ hostile: true })), 0)
  assert.equal(
    ledger.reaction(
      'npc-a',
      'pc-1',
      facts({
        npcAloof: true,
        beautyExtraordinary: true,
        pcReactionModifierEffects: 'unsupported',
        reputationAdjustment: 7,
      }),
    ),
    57,
  )
  assert.equal(ledger.reaction('npc-a', 'pc-1', facts({ npcMonstrous: true, reputationAdjustment: -7 })), 43)
  assert.equal(
    ledger.reaction(
      'npc-a',
      'pc-1',
      facts({ beautyReactionModifier: -65, effectiveBeauty: 1, raceAdjustment: -20, reputationAdjustment: -10 }),
    ),
    -45,
  )
  assert.equal(
    ledger.reaction(
      'npc-a',
      'pc-1',
      facts({
        beautyReactionModifier: -65,
        effectiveBeauty: 1,
        raceAdjustment: -20,
        reputationAdjustment: -10,
        flags: 1,
      }),
    ),
    -9,
    'reputation is added after -49 term clamp',
  )
  assert.equal(ledger.reaction('npc-a', 'pc-1', facts({ mindControllerId: 'pc-1' })), 50)
  assert.equal(ledger.reaction('npc-a', 'pc-1', facts({ hostile: true, mindControllerId: 'pc-1' })), 0)
  assert.equal(ledger.reaction('npc-a', 'pc-1', facts({ mindControllerId: 'pc-2' })), 43)
  assert.equal(ledger.met('pc-1', 'pc-1'), true)
  assert.equal(ledger.met('npc-a', 'npc-a'), true)
  assert.equal(ledger.met('npc-a', 'npc-b'), false)
  assert.equal(ledger.met('pc-1', 'pc-2'), false)
})

test('read and adjustments preserve INT32 wrapping without arbitrary0..100 clamping', () => {
  const ledger = new Ledger(actors)
  changed(ledger, draft => {
    draft.adjust('npc-a', 'pc-1', 2147483647, adjustment())
  })
  assert.equal(ledger.stored('npc-a', 'pc-1'), -2147483599)
  assert.equal(ledger.reaction('npc-a', 'pc-1', facts()), -2147483606)
  assert.equal(ledger.reaction('npc-a', 'pc-2', facts({ reputationAdjustment: 2147483647 })), -2147483606)
})

test('negative immediate follower adjustments return flag effects and suppress only verified conditions', () => {
  const ledger = new Ledger(actors),
    before = ledger.snapshot(),
    draft = ledger.draft()
  assert.deepEqual(draft.adjust('npc-a', 'pc-1', -5, adjustment({ immediateLeaderId: 'pc-1' })), {
    applied: true,
    retained: true,
    delta: -5,
  })
  assert.equal(draft.stored('npc-a', 'pc-1'), 45)
  assert.deepEqual(draft.effects(), [
    { kind: 'reaction-follower-flags', npcId: 'npc-a', npcFlagsOr: 65536, critterFlags2Or: 16777216 },
  ])
  const prepared = draft.prepare()
  assert.strictEqual(ledger.snapshot(), before)
  assert.ok(Object.isFrozen(prepared.effects))
  assert.ok(Object.isFrozen(prepared.effects[0]))
  prepared.apply()
  prepared.rollback()
  assert.strictEqual(ledger.snapshot(), before)
  for (const [delta, supplied] of [
    [-5, adjustment({ mindControllerId: 'pc-1', immediateLeaderId: 'pc-1' })],
    [5, adjustment({ mindControllerId: 'pc-1', immediateLeaderId: 'pc-1' })],
    [-5, adjustment({ pcExtraordinaryCharisma: true, pcLeaderId: 'pc-1', immediateLeaderId: 'npc-b' })],
    [0, adjustment({ immediateLeaderId: 'pc-1' })],
  ] as const) {
    const attempt = ledger.draft()
    assert.equal(attempt.adjust('npc-a', 'pc-1', delta, supplied).applied, false)
    assert.deepEqual(attempt.effects(), [])
    assert.equal(attempt.prepare().changed, false)
  }
  changed(ledger, attempt => {
    assert.equal(
      attempt.adjust('npc-a', 'pc-1', 5, adjustment({ pcExtraordinaryCharisma: true, pcLeaderId: 'pc-1' })).applied,
      true,
    )
  })
  changed(ledger, attempt => {
    attempt.adjust('npc-a', 'pc-1', -3, adjustment({ immediateLeaderId: 'npc-b' }))
    assert.deepEqual(attempt.effects(), [])
  })
})

test('unsupported consumed effects fail explicitly and poison any partially staged draft', () => {
  const ledger = new Ledger(actors),
    before = ledger.snapshot(),
    draft = ledger.draft()
  draft.adjust('npc-a', 'pc-1', 10, adjustment())
  assert.throws(() => draft.adjust('npc-a', 'pc-1', 2, adjustment({ pcAdjustmentEffects: 'unsupported' })), {
    code: 'UNSUPPORTED_REACTION',
  })
  assert.throws(() => draft.prepare(), { code: 'UNSUPPORTED_REACTION' })
  assert.strictEqual(ledger.snapshot(), before)
  const read = ledger.draft()
  read.begin('npc-a', 'pc-1', { ...clock, forceGoodReaction: false })
  assert.throws(() => read.reaction('npc-a', 'pc-1', facts({ pcReactionEffects: 'unsupported' })), {
    code: 'UNSUPPORTED_REACTION',
  })
  assert.throws(() => read.prepare(), { code: 'UNSUPPORTED_REACTION' })
  for (const supplied of [
    facts({ beautyExtraordinary: true }),
    facts({ effectiveBeauty: 20 }),
    facts({ effectiveBeauty: 0 }),
    facts({ pcReactionModifierEffects: 'unsupported' }),
  ]) {
    assert.throws(() => ledger.reaction('npc-a', 'pc-1', supplied), { code: 'UNSUPPORTED_REACTION' })
  }
  const suppressed = ledger.draft()
  assert.equal(
    suppressed.adjust('npc-a', 'pc-1', -1, adjustment({ pcAdjustmentEffects: 'unsupported', mindControllerId: 'pc-1' }))
      .applied,
    false,
    'effect need not execute after an earlier verified suppression',
  )
})

test('clock projection uses unsigned DWORD modulo minute with no monotonic/cooldown inference', () => {
  for (const [milliseconds, expected] of [
    [0, 0],
    [999, 0],
    [1000, 1],
    [59999, 59],
    [60000, 0],
    [120001, 0],
    [0xffffffff, 47],
  ])
    assert.equal(second(milliseconds), expected)
  for (const value of [-1, 0x100000000, 1.5, NaN, undefined])
    assert.throws(() => second(value as number), { code: 'INVALID_REACTION' })
  const ledger = new Ledger(actors)
  changed(ledger, draft => {
    draft.begin('npc-a', 'pc-1', { clockMilliseconds: 59999, forceGoodReaction: false })
  })
  changed(ledger, draft => {
    draft.adjust('npc-a', 'pc-1', 1, adjustment({ clockMilliseconds: 60000 }))
  })
  assert.equal(npc(ledger.snapshot()).slots[0]!.time, 0)
  assert.equal(ledger.stored('npc-a', 'pc-1'), 51)
})

test('checkpoint validates ten ordered slots and identities without rejecting legitimate null stale values', () => {
  const ledger = new Ledger(actors),
    valid = structuredClone(ledger.snapshot()) as any
  valid.npcs[0].slots[0] = { pcId: 'pc-1', level: 80, time: 59 }
  valid.npcs[0].slots[1] = { pcId: 'pc-1', level: 70, time: 2 }
  valid.npcs[0].slots[2] = { pcId: null, level: -2147483648, time: 58 }
  const restored = new Ledger(actors, valid)
  assert.equal(restored.stored('npc-a', 'pc-1'), 80)
  valid.npcs[0].slots[0].level = 123
  assert.equal(restored.stored('npc-a', 'pc-1'), 80, 'input arrays are detached')
  const malformedChanges: Array<(value: any) => void> = [
    value => {
      value.extra = 1
    },
    value => {
      value.version = 2
    },
    value => {
      value.npcs.pop()
    },
    value => {
      value.npcs.reverse()
    },
    value => {
      value.npcs[1].id = value.npcs[0].id
    },
    value => {
      value.npcs[0].slots.pop()
    },
    value => {
      value.npcs[0].slots.push({ pcId: null, level: 0, time: 0 })
    },
    value => {
      value.npcs[0].slots[3] = { pcId: 'pc-1', level: 0, time: 0 }
    },
    value => {
      value.npcs[0].slots[2].pcId = 'npc-b'
    },
    value => {
      value.npcs[0].slots[2].pcId = 'missing'
    },
    value => {
      value.npcs[0].slots[2].level = 2147483648
    },
    value => {
      value.npcs[0].slots[2].time = 60
    },
    value => {
      value.npcs[0].slots[2].time = -1
    },
    value => {
      delete value.npcs[0].slots[2].pcId
    },
    value => {
      value.npcs[0].slots[2].extra = true
    },
  ]
  for (const mutate of malformedChanges) {
    const malformed = structuredClone(valid)
    mutate(malformed)
    assert.throws(() => restored.prepareRestore(malformed), { code: 'INVALID_REACTION' })
    assert.equal(restored.stored('npc-a', 'pc-1'), 80)
  }
})

test('registry and consumed facts reject missing fields instead of making convenient neutral defaults', () => {
  assert.throws(
    () =>
      new Ledger([
        { id: 'pc-1', type: 'Pc' },
        { id: 'pc-1', type: 'Pc' },
      ]),
    { code: 'INVALID_REACTION' },
  )
  assert.throws(() => new Ledger([{ id: 'npc-a', type: 'Npc' } as any]), { code: 'INVALID_REACTION' })
  assert.throws(() => new Ledger(actors, null), { code: 'INVALID_REACTION' })
  const ledger = new Ledger(actors)
  for (const key of Object.keys(facts())) {
    const missing = { ...facts() } as any
    delete missing[key]
    assert.throws(() => ledger.reaction('npc-a', 'pc-1', missing), { code: 'INVALID_REACTION' }, key)
  }
  for (const key of Object.keys(adjustment())) {
    const missing = { ...adjustment() } as any
    delete missing[key]
    assert.throws(() => ledger.draft().adjust('npc-a', 'pc-1', -1, missing), { code: 'INVALID_REACTION' }, key)
  }
  assert.throws(() => ledger.stored('npc-a', 'missing'), { code: 'INVALID_REACTION' })
  assert.throws(() => ledger.met('npc-a', 'missing'), { code: 'INVALID_REACTION' })
  assert.throws(() => ledger.current('pc-1'), { code: 'INVALID_REACTION' })
})

test('generation guards reject stale preparations, superseded rollback and drafts from an older world state', () => {
  const ledger = new Ledger(actors),
    first = ledger.draft(),
    stale = ledger.draft(),
    open = ledger.draft()
  first.adjust('npc-a', 'pc-1', 1, adjustment())
  stale.adjust('npc-a', 'pc-1', 2, adjustment())
  const committed = first.prepare(),
    obsolete = stale.prepare()
  committed.apply()
  assert.throws(() => obsolete.apply(), { code: 'STALE_REACTION' })
  assert.throws(() => open.snapshot(), { code: 'STALE_REACTION' })
  const newest = changed(ledger, draft => {
    draft.adjust('npc-a', 'pc-1', 3, adjustment())
  })
  assert.throws(() => committed.rollback(), { code: 'STALE_REACTION' })
  assert.equal(ledger.stored('npc-a', 'pc-1'), 54)
  newest.rollback()
  assert.equal(ledger.stored('npc-a', 'pc-1'), 51)
  assert.throws(() => obsolete.apply(), { code: 'STALE_REACTION' })
  assert.throws(() => committed.rollback(), { code: 'STALE_REACTION' })
})

test('explicit discard expires a draft and a failed external participant can roll back memory exactly', () => {
  const ledger = new Ledger(actors),
    before = ledger.snapshot(),
    abandoned = ledger.draft()
  abandoned.begin('npc-a', 'pc-1', { ...clock, forceGoodReaction: false })
  abandoned.discard()
  assert.throws(() => abandoned.prepare(), { code: 'EXPIRED_REACTION_DRAFT' })
  assert.strictEqual(ledger.snapshot(), before)
  const draft = ledger.draft()
  draft.begin('npc-a', 'pc-1', { ...clock, forceGoodReaction: false })
  draft.adjust('npc-a', 'pc-1', 4, adjustment())
  const prepared = draft.prepare()
  try {
    prepared.apply()
    throw new Error('external participant fault')
  } catch {
    prepared.rollback()
  }
  assert.strictEqual(ledger.snapshot(), before)
})
