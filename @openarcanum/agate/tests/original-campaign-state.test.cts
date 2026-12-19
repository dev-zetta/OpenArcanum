// SPDX-License-Identifier: GPL-3.0-or-later
// Owned data exercises the reviewed native state transitions, not campaign text.
import type { OriginalCampaignDefinition } from '../dist-types/server/dialogue/OriginalCampaignContent'
import type { OriginalCampaignHost } from '../dist-types/server/authority/OriginalCampaignState'
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Campaign: typeof import('../dist-types/server/authority/OriginalCampaignState').default,
  Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export {default as Campaign} from './server/authority/OriginalCampaignState';export {default as Engine} from './shared/scripting/ScriptEngine';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-original-campaign-state.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  ;({ Campaign, Engine } = compiled.exports)
})

const definition = (): OriginalCampaignDefinition => ({
  contentIdentity: 'a'.repeat(64),
  statePolicy: 'world-module-shared-v1',
  difficulty: 1,
  storyState: 0,
  players: ['pc-b', 'pc-a', 'pc-c'].map(id => ({
    id,
    alignment: 10,
    skills: Array.from({ length: 12 }, (_, index) => (index ? 0 : 0x80000128)),
  })),
  quests: [
    { id: 1000, experience: 2100, alignmentAdjustment: -7 },
    { id: 1001, experience: 0, alignmentAdjustment: 5 },
    { id: 1002, experience: 11, alignmentAdjustment: 0 },
  ],
  rumorIds: [1000, 1001],
  areas: [
    { id: 0, flags: 0x80 },
    { id: 1, flags: 3 },
  ],
})
type Call = readonly unknown[]
function fixture() {
  const content = definition(),
    state = new Campaign(content),
    trace: Call[] = []
  let effects: readonly Call[] = [],
    now = { days: 7, milliseconds: 23 },
    reaction = 20,
    effective = 20,
    fault: string | null = null,
    badResult: unknown = undefined
  const candidates = new WeakMap<ScriptTransactionDraft, { before: readonly Call[]; after: Call[] }>()
  const effect = (draft: ScriptTransactionDraft, call: Call) => {
    trace.push(call)
    if (fault === call[0]) throw new Error('owned campaign host failed: ' + fault)
    let candidate = candidates.get(draft)
    if (!candidate) {
      candidate = { before: effects, after: [...effects] }
      candidates.set(draft, candidate)
      const row = candidate
      draft.enlist({
        apply() {
          assert.strictEqual(effects, row.before)
          effects = row.after
        },
        preflightRollback() {
          assert.strictEqual(effects, row.after)
        },
        rollback() {
          if (effects === row.after) effects = row.before
        },
      })
    }
    candidate.after.push(call)
    return badResult
  }
  const host: OriginalCampaignHost = {
    dateTime() {
      trace.push(['date'])
      return { ...now }
    },
    awardQuestExperience(player, quest, amount, rewarded, draft) {
      return effect(draft, ['xp', player, quest, amount, [...rewarded]]) as void
    },
    adjustAlignment(player, before, delta, draft) {
      effect(draft, ['alignment', player, before, delta])
      return Math.max(-1000, Math.min(1000, before + delta))
    },
    reaction(npc, player) {
      trace.push(['reaction-read', npc, player])
      return reaction
    },
    adjustReaction(npc, player, delta, draft) {
      return effect(draft, ['reaction', npc, player, delta]) as void
    },
    effectiveBasicSkill(player, skill, packed) {
      trace.push(['effective', player, skill, packed])
      return effective
    },
    trainingChanged(player, skill, draft) {
      return effect(draft, ['training', player, skill]) as void
    },
    notify(notification, draft) {
      return effect(draft, ['notify', { ...notification }]) as void
    },
  }
  const engine = (finalize = true) =>
    new Engine({
      host: {
        getObject: () => null,
        isOff: () => false,
        prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
        emitPresentation() {},
        ...(finalize ? { finalizeDraft: draft => state.finalizeDraft(draft) } : {}),
      },
      resolver: { contentIdentity: 'owned-campaign-state', resolve: () => undefined },
    })
  const script = engine()
  return {
    content,
    state,
    host,
    script,
    engine,
    trace,
    get effects() {
      return effects
    },
    set now(value: typeof now) {
      now = value
    },
    set reaction(value: number) {
      reaction = value
    },
    set effective(value: number) {
      effective = value
    },
    set fault(value: string | null) {
      fault = value
    },
    set badResult(value: unknown) {
      badResult = value
    },
    prepare(action: (draft: ScriptTransactionDraft) => void, lateFault = false) {
      return script.prepareDraft(draft => {
        action(draft)
        if (lateFault)
          draft.enlist({
            apply() {
              throw new Error('owned late campaign fault')
            },
            rollback() {},
          })
      })
    },
    quest(player: string, quest: number, requested: number, giver: string | null = null) {
      let result: Readonly<{ changed: boolean; state: number }> | undefined
      const transaction = script.prepareDraft(draft => {
        result = state.advanceQuest(player, quest, requested, giver, draft, host)
      })
      transaction.commit()
      return { result: result!, transaction }
    },
  }
}
function clone(f: ReturnType<typeof fixture>): any {
  return structuredClone(f.state.snapshot())
}
const at = { days: 7, milliseconds: 23 }

test('fresh state distinguishes default module2 from personal0 and captures immutable isolated definitions', () => {
  const a = fixture(),
    b = fixture(),
    initial = a.state.snapshot()
  assert.equal(a.state.questState(null, 1000), 2)
  assert.equal(a.state.questState('pc-a', 1000), 0)
  assert.deepEqual(a.state.questStates('pc-a'), { 1000: 0, 1001: 0, 1002: 0 })
  assert.deepEqual(
    initial.players.map(player => player.id),
    ['pc-a', 'pc-b', 'pc-c'],
  )
  assert.ok(Object.isFrozen(initial))
  assert.ok(Object.isFrozen(initial.players[0]!.skills))
  ;(a.content.quests as { id: number; experience: number; alignmentAdjustment: number }[])[0] = {
    id: 1000,
    experience: 999,
    alignmentAdjustment: 999,
  }
  a.quest('pc-a', 1000, 4)
  assert.equal(a.trace[0]![3], 2100)
  assert.equal(b.state.questState(null, 1000), 2)
  const player = a.state.player('pc-a')
  assert.notStrictEqual(player, a.state.snapshot().players[0])
  assert.ok(Object.isFrozen(player))
})

test('story only advances, supports same-draft reads, and restores exact snapshot identity on rollback', () => {
  const f = fixture(),
    before = f.state.snapshot()
  const prepared = f.prepare(draft => {
    f.state.advanceStory(-2, draft)
    f.state.advanceStory(7, draft)
    f.state.advanceStory(3, draft)
    assert.equal(f.state.storyState(draft), 7)
    assert.equal(f.state.storyState(), 0)
  })
  prepared.commit()
  assert.equal(f.state.storyState(), 7)
  prepared.rollback()
  assert.strictEqual(f.state.snapshot(), before)
  assert.throws(() => f.prepare(draft => f.state.advanceStory(0x80000000, draft)))
})

test('accepted quest state2 floors giver reaction at41 and records captured native world DateTime', () => {
  for (const reaction of [-30, 40, 41, 70]) {
    const f = fixture()
    f.reaction = reaction
    const { result } = f.quest('pc-a', 1000, 2, 'giver')
    assert.deepEqual(result, { changed: true, state: 2 })
    assert.deepEqual(f.state.player('pc-a').quests, [{ id: 1000, state: 2, padding: 0, rewarded: false, ...at }])
    assert.equal(f.state.questState(null, 1000), 2)
    assert.deepEqual(
      f.effects.filter(call => call[0] === 'reaction'),
      reaction < 41 ? [['reaction', 'giver', 'pc-a', 41 - reaction]] : [],
    )
    assert.deepEqual(f.effects.at(-1), ['notify', { kind: 'quest', playerId: 'pc-a', questId: 1000, completed: false }])
  }
})

test('completion awards before native coercion, then applies alignment/reaction and terminal notification in source order', () => {
  const f = fixture(),
    before = f.state.snapshot()
  const prepared = f.prepare(draft => {
    assert.deepEqual(f.state.advanceQuest('pc-a', 1000, 4, 'giver', draft, f.host), { changed: true, state: 4 })
    assert.deepEqual(f.state.rewardedQuestIds('pc-a', draft), [1000])
    assert.equal(f.state.player('pc-a', draft).alignment, 3)
  })
  assert.strictEqual(f.state.snapshot(), before)
  assert.deepEqual(f.effects, [])
  assert.deepEqual(f.trace, [
    ['xp', 'pc-a', 1000, 2100, [1000]],
    ['date'],
    ['alignment', 'pc-a', 10, -7],
    ['reaction', 'giver', 'pc-a', 10],
    ['notify', { kind: 'quest', playerId: 'pc-a', questId: 1000, completed: true }],
  ])
  prepared.commit()
  assert.equal(f.state.questState(null, 1000), 4)
  const calls = f.trace.length
  for (const requested of [0, 2, 4, 5, 6])
    assert.deepEqual(f.quest('pc-a', 1000, requested, 'giver').result, { changed: false, state: 4 })
  assert.equal(f.trace.length, calls)
})

test('another PC still receives requested4 XP before shared completion coerces it to5 without alignment or giver reward', () => {
  const f = fixture()
  f.quest('pc-a', 1000, 4)
  f.trace.length = 0
  assert.deepEqual(f.quest('pc-b', 1000, 4, 'giver').result, { changed: true, state: 5 })
  assert.deepEqual(f.trace, [
    ['xp', 'pc-b', 1000, 2100, [1000]],
    ['date'],
    ['notify', { kind: 'quest', playerId: 'pc-b', questId: 1000, completed: false }],
  ])
  assert.equal(f.state.player('pc-b').alignment, 10)
  assert.deepEqual(f.state.rewardedQuestIds('pc-b'), [1000])
  assert.equal(f.quest('pc-c', 1000, 1).result.state, 5)
  assert.deepEqual(f.state.rewardedQuestIds('pc-c'), [])
})

test('botched quests retain previous low state under0x100 and only nonzero low state triggers notification', () => {
  for (const previous of [0, 1, 2, 3]) {
    const f = fixture()
    if (previous) f.quest('pc-a', 1000, previous)
    f.trace.length = 0
    assert.equal(f.quest('pc-a', 1000, 6).result.state, 6)
    assert.equal(f.state.player('pc-a').quests[0]!.state, 0x100 | previous)
    assert.equal(f.state.questState(null, 1000), 6)
    assert.equal(f.effects.filter(call => call[0] === 'notify').length, previous ? 2 : 0)
    const before = f.trace.length
    assert.equal(f.quest('pc-a', 1000, 4).result.changed, false)
    assert.equal(f.trace.length, before)
  }
})

test('global botch still awards a later PC requested4 and preserves actual reward bookkeeping with raw0x100', () => {
  const f = fixture()
  f.quest('pc-a', 1000, 6)
  f.trace.length = 0
  assert.equal(f.quest('pc-b', 1000, 4, 'giver').result.state, 6)
  assert.deepEqual(f.trace, [['xp', 'pc-b', 1000, 2100, [1000]], ['date']])
  assert.deepEqual(f.state.player('pc-b').quests, [{ id: 1000, state: 0x100, rewarded: true, padding: 0, ...at }])
  assert.deepEqual(f.state.validateCheckpoint(f.state.snapshot(), at), f.state.snapshot())
})

test('zero-XP completion still creates one ordered reward receipt while direct state5 creates none', () => {
  const f = fixture()
  f.quest('pc-a', 1001, 4)
  assert.deepEqual(f.trace[0], ['xp', 'pc-a', 1001, 0, [1001]])
  f.quest('pc-a', 1000, 4)
  assert.deepEqual(f.state.rewardedQuestIds('pc-a'), [1000, 1001])
  f.quest('pc-b', 1002, 5)
  assert.equal(f.state.questState(null, 1002), 4)
  assert.deepEqual(f.state.rewardedQuestIds('pc-b'), [])
})

test('rumor timestamp0 remains unknown, successful learning is personal, and repeat attempts capture time without rewriting', () => {
  const f = fixture()
  f.now = { days: 0, milliseconds: 0 }
  f.prepare(draft => f.state.learnRumor('pc-a', 1001, draft, f.host)).commit()
  assert.equal(f.state.knowsRumor('pc-a', 1001), false)
  f.now = at
  f.prepare(draft => {
    f.state.learnRumor('pc-a', 1001, draft, f.host)
    f.state.learnRumor('pc-a', 1000, draft, f.host)
  }).commit()
  const known = f.state.player('pc-a').rumors
  assert.deepEqual(known, [
    { id: 1000, ...at },
    { id: 1001, ...at },
  ])
  assert.equal(f.state.knowsRumor('pc-b', 1000), false)
  f.now = { days: 8, milliseconds: 10 }
  f.prepare(draft => f.state.learnRumor('pc-a', 1000, draft, f.host)).commit()
  assert.deepEqual(f.state.player('pc-a').rumors, known)
  assert.equal(f.trace.filter(call => call[0] === 'date').length, 4)
})

test('area reveal preserves native unrelated bits and notifies only once per controlled PC', () => {
  const f = fixture()
  assert.equal(f.state.areaKnown('pc-a', 0), false)
  assert.equal(f.state.areaKnown('pc-a', 1), true)
  f.prepare(draft => {
    f.state.revealArea('pc-a', 0, draft, f.host)
    f.state.revealArea('pc-a', 0, draft, f.host)
    f.state.revealArea('pc-a', 1, draft, f.host)
  }).commit()
  assert.deepEqual(f.state.player('pc-a').areas, [
    { id: 0, flags: 0x81 },
    { id: 1, flags: 3 },
  ])
  assert.equal(f.state.areaKnown('pc-b', 0), false)
  assert.deepEqual(f.effects, [['notify', { kind: 'area', playerId: 'pc-a', areaId: 0 }]])
})

test('basic training requires adjacent promotion and native1/9/18 thresholds while preserving all other packed bits', () => {
  const f = fixture(),
    initial = f.state.player('pc-a').skills[0]!
  const train = (tier: number, effective: number) => {
    f.effective = effective
    let result = -1
    f.prepare(draft => {
      result = f.state.train('pc-a', 0, tier, draft, f.host)
    }).commit()
    return result
  }
  assert.equal(train(2, 20), 0)
  assert.equal(f.trace.length, 0)
  assert.equal(train(1, 0), 0)
  assert.equal(train(1, 1), 1)
  assert.equal(train(2, 8), 1)
  assert.equal(train(2, 9), 2)
  assert.equal(train(3, 17), 2)
  assert.equal(train(3, 18), 3)
  assert.equal(f.state.player('pc-a').skills[0], (initial | 0xc0) >>> 0)
  assert.equal(train(1, 1), 1)
  assert.equal(train(1, 1), 1)
  assert.equal(train(0, 0), 0)
  assert.equal(f.state.player('pc-a').skills[0], initial)
  assert.equal(f.effects.filter(call => call[0] === 'training').length, 6)
})

test('multiple training writes read current same-draft packed tier and propagate every accepted write', () => {
  const f = fixture()
  f.prepare(draft => {
    for (const tier of [1, 2, 3]) assert.equal(f.state.train('pc-a', 2, tier, draft, f.host), tier)
    assert.equal(f.state.skillTraining('pc-a', 2, draft), 3)
    assert.equal(f.state.skillTraining('pc-a', 2), 0)
  }).commit()
  assert.deepEqual(
    f.trace.filter(call => call[0] === 'effective').map(call => call[3]),
    [0, 64, 128],
  )
  assert.equal(f.state.skillTraining('pc-a', 2), 3)
})

test('late host faults poison caught operations and roll back the whole draft, including RNG and other state families', () => {
  for (const fault of ['xp', 'alignment', 'reaction', 'notify', 'training']) {
    const f = fixture(),
      before = f.state.snapshot(),
      rng = f.script.snapshot()
    f.fault = fault
    assert.throws(
      () =>
        f.prepare(draft => {
          draft.random(1, 100)
          f.state.advanceStory(5, draft)
          try {
            if (fault === 'training') f.state.train('pc-a', 0, 1, draft, f.host)
            else f.state.advanceQuest('pc-a', 1000, 4, 'giver', draft, f.host)
          } catch {
            /* Must remain poisoned. */
          }
        }),
      /owned campaign host failed/,
    )
    assert.strictEqual(f.state.snapshot(), before)
    assert.deepEqual(f.effects, [])
    assert.deepEqual(f.script.snapshot(), rng)
  }
})

test('invalid effect returns and asynchronous host callbacks cannot commit partial campaign state', async () => {
  for (const value of [1, Promise.reject(new Error('late owned effect'))]) {
    const f = fixture(),
      before = f.state.snapshot()
    f.badResult = value
    assert.throws(() =>
      f.prepare(draft => {
        try {
          f.state.advanceQuest('pc-a', 1000, 4, null, draft, f.host)
        } catch {}
      }),
    )
    assert.strictEqual(f.state.snapshot(), before)
    assert.deepEqual(f.effects, [])
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('a later participant failure restores exact state/effect references and RNG after all family writes', () => {
  const f = fixture(),
    state = f.state.snapshot(),
    effects = f.effects,
    rng = f.script.snapshot()
  const prepared = f.prepare(draft => {
    draft.random(1, 100)
    f.state.advanceStory(3, draft)
    f.state.advanceQuest('pc-a', 1000, 4, 'giver', draft, f.host)
    f.state.learnRumor('pc-a', 1000, draft, f.host)
    f.state.revealArea('pc-a', 0, draft, f.host)
    f.state.train('pc-a', 0, 1, draft, f.host)
  }, true)
  assert.throws(() => prepared.commit(), /owned late campaign fault/)
  assert.strictEqual(f.state.snapshot(), state)
  assert.strictEqual(f.effects, effects)
  assert.deepEqual(f.script.snapshot(), rng)
})

test('another restore or rolled-back generation supersedes prepared drafts even when the state reference returns to baseline', () => {
  const f = fixture(),
    before = f.state.snapshot(),
    prepared = f.prepare(draft => f.state.advanceStory(2, draft))
  const restore = f.state.prepareRestore(before)
  restore.apply()
  restore.rollback()
  assert.strictEqual(f.state.snapshot(), before)
  assert.throws(() => prepared.commit(), /superseded/)
  assert.equal(f.state.storyState(), 0)
})

test('unfinalized candidates cannot apply and a finalized candidate rejects further writes', () => {
  const f = fixture(),
    before = f.state.snapshot(),
    engine = f.engine(false)
  const prepared = engine.prepareDraft(draft => f.state.advanceStory(3, draft))
  assert.throws(() => prepared.commit(), /unsealed/)
  assert.strictEqual(f.state.snapshot(), before)
  assert.throws(
    () =>
      f.prepare(draft => {
        f.state.advanceStory(1, draft)
        f.state.finalizeDraft(draft)
        try {
          f.state.advanceStory(2, draft)
        } catch {}
      }),
    /sealed/,
  )
})

test('checkpoints restore fresh worlds without input aliases and preserve all sparse records and raw botch bits', () => {
  const f = fixture()
  f.quest('pc-a', 1000, 2)
  f.quest('pc-a', 1000, 6)
  f.prepare(draft => {
    f.state.advanceStory(7, draft)
    f.state.learnRumor('pc-a', 1000, draft, f.host)
    f.state.revealArea('pc-a', 0, draft, f.host)
    f.state.train('pc-b', 0, 1, draft, f.host)
  }).commit()
  const wire = clone(f),
    fresh = fixture(),
    initial = fresh.state.snapshot(),
    restore = fresh.state.prepareRestore(wire, at)
  wire.storyState = 99
  wire.players[0].quests[0].state = 1
  restore.apply()
  assert.deepEqual(fresh.state.snapshot(), f.state.snapshot())
  assert.ok(Object.isFrozen(fresh.state.snapshot().players[0]!.quests[0]))
  assert.throws(() => restore.apply(), /replayed/)
  restore.preflightRollback!()
  restore.rollback()
  assert.strictEqual(fresh.state.snapshot(), initial)
  assert.throws(() => restore.apply(), /replayed/)
})

test('superseded rollback preflight detects a later committed restore before any earlier effects or RNG rewind', () => {
  const f = fixture(),
    prepared = f.prepare(draft => {
      draft.random(1, 100)
      f.state.advanceQuest('pc-a', 1000, 4, null, draft, f.host)
    })
  prepared.commit()
  const effects = f.effects,
    rng = f.script.snapshot(),
    wire = clone(f)
  wire.storyState = 6
  const newer = f.state.prepareRestore(wire, at)
  newer.apply()
  const current = f.state.snapshot()
  assert.throws(() => prepared.rollback())
  assert.strictEqual(f.state.snapshot(), current)
  assert.strictEqual(f.effects, effects)
  assert.deepEqual(f.script.snapshot(), rng)
})

test('strict checkpoint validation rejects unknown/duplicate/order/flag/packed-bit and future-time mutations', () => {
  const f = fixture()
  f.quest('pc-a', 1000, 4)
  f.prepare(draft => f.state.learnRumor('pc-a', 1000, draft, f.host)).commit()
  const mutations: ((value: any) => void)[] = [
    v => {
      v.extra = 1
    },
    v => {
      v.version = 3
    },
    v => {
      v.contentIdentity = 'b'.repeat(64)
    },
    v => {
      v.storyState = -1
    },
    v => {
      v.globalQuests.push({ ...v.globalQuests[0] })
    },
    v => {
      v.globalQuests[0].state = 2
    },
    v => {
      v.globalQuests[0].id = 1999
    },
    v => {
      v.players.reverse()
    },
    v => {
      v.players.pop()
    },
    v => {
      v.players[0].alignment = 0x80000000
    },
    v => {
      v.players[0].skills[0] ^= 1
    },
    v => {
      v.players[0].skills.push(0)
    },
    v => {
      v.players[0].quests.push({ ...v.players[0].quests[0] })
    },
    v => {
      v.players[0].quests[0].state = 7
    },
    v => {
      v.players[0].quests[0].milliseconds++
    },
    v => {
      v.players[0].quests[0].days = -1
    },
    v => {
      v.players[0].quests[0].padding = -1
    },
    v => {
      v.players[0].rumors[0].id = 9999
    },
    v => {
      v.players[0].rumors[0].extra = 1
    },
    v => {
      v.players[0].areas[0].flags ^= 4
    },
    v => {
      v.players[0].areas[1].flags = 1
    },
    v => {
      v.players[0].areas.reverse()
    },
  ]
  for (const mutate of mutations) {
    const wire = clone(f)
    mutate(wire)
    assert.throws(() => f.state.validateCheckpoint(wire, at))
  }
  assert.deepEqual(f.state.validateCheckpoint(f.state.snapshot(), at), f.state.snapshot())
})

test('exact native day-end timestamps are accepted but later timestamps are rejected', () => {
  const f = fixture()
  f.now = { days: 3, milliseconds: 86400000 }
  f.quest('pc-a', 1000, 1)
  assert.doesNotThrow(() => f.state.validateCheckpoint(f.state.snapshot(), { days: 4, milliseconds: 0 }))
  assert.throws(() => f.state.validateCheckpoint(f.state.snapshot(), { days: 3, milliseconds: 86399999 }))
})

test('checkpoint completion must retain the actual requested4 award and botch cannot preserve a terminal low state', () => {
  const f = fixture()
  f.quest('pc-a', 1000, 4)
  const missingAward = clone(f)
  missingAward.players[0].quests[0].rewarded = false
  assert.throws(() => f.state.validateCheckpoint(missingAward, at))
  for (const low of [4, 5]) {
    const malformed = clone(f)
    malformed.globalQuests[0].state = 6
    malformed.players[0].quests[0].state = 0x100 | low
    assert.throws(() => f.state.validateCheckpoint(malformed, at))
  }
})

test('native stat19 alignment bounds apply at admission, checkpoint validation and host-result acceptance', () => {
  for (const alignment of [-1001, 1001, -0x80000000, 0x7fffffff]) {
    const content = definition()
    ;(content.players as { id: string; alignment: number; skills: readonly number[] }[])[0]!.alignment = alignment
    assert.throws(() => new Campaign(content))
    const f = fixture(),
      wire = clone(f)
    wire.players[0].alignment = alignment
    assert.throws(() => f.state.validateCheckpoint(wire))
    const before = f.state.snapshot()
    assert.throws(() =>
      f.prepare(draft => {
        try {
          f.state.advanceQuest('pc-a', 1000, 4, null, draft, { ...f.host, adjustAlignment: () => alignment })
        } catch {}
      }),
    )
    assert.strictEqual(f.state.snapshot(), before)
    assert.deepEqual(f.effects, [])
  }
  for (const alignment of [-1000, 1000]) {
    const f = fixture(),
      wire = clone(f)
    wire.players[0].alignment = alignment
    assert.equal(f.state.validateCheckpoint(wire).players[0]!.alignment, alignment)
  }
})
