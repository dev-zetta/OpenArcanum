// SPDX-License-Identifier: GPL-3.0-or-later
import type PartyMembership from '../dist-types/server/authority/PartyMembership'
import type {
  PartyActorDefinition,
  PartyAdmissionInput,
  PartySocialFacts,
  PartyWaitFacts,
  PartyPreparation,
  PreparedPartyTransition,
  PartySnapshot,
} from '../dist-types/server/authority/PartyMembership'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let Membership: typeof PartyMembership
let checkAdmission: typeof import('../dist-types/server/authority/PartyMembership')['checkPartyAdmission']
let capacity: typeof import('../dist-types/server/authority/PartyMembership')['partyFollowerCapacity']
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    entryPoints: [path.join(root, '@openarcanum/agate/src/server/authority/PartyMembership.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  Membership = compiled.exports.default
  checkAdmission = compiled.exports.checkPartyAdmission
  capacity = compiled.exports.partyFollowerCapacity
})
const actors: readonly PartyActorDefinition[] = [
  { id: 'pc-a', type: 'Pc' },
  { id: 'pc-b', type: 'Pc' },
  { id: 'npc-a', type: 'Npc' },
  { id: 'npc-b', type: 'Npc' },
  { id: 'npc-c', type: 'Npc' },
  { id: 'npc-d', type: 'Npc' },
]

test('dialogue party draft exposes pending join/wait/rejoin to nested predicates and prepares once', () => {
  const party = new Membership(actors),
    before = party.snapshot(),
    draft = party.draft()
  assert.equal(draft.operate({ kind: 'join', npcId: 'npc-a', leaderId: 'pc-a', mode: 'normal', facts: facts() }), null)
  assert.equal(draft.leaderId('npc-a'), 'pc-a')
  assert.equal(draft.pcLeaderId('npc-a'), 'pc-a')
  assert.equal(draft.countedFollowers('pc-a'), 1)
  assert.equal(party.leaderId('npc-a'), null)
  assert.equal(draft.operate({ kind: 'wait', npcId: 'npc-a', facts: waiting() }), null)
  assert.equal(draft.leaderId('npc-a'), 'pc-a')
  assert.deepEqual(draft.activeFollowers('pc-a'), [])
  assert.equal(draft.operate({ kind: 'unwait', npcId: 'npc-a', mode: 'normal', facts: facts() }), null)
  const prepared = draft.prepare()
  assert.deepEqual(followers(prepared.candidate), ['npc-a'])
  assert.throws(() => draft.leaderId('npc-a'), /expired draft/)
  assert.strictEqual(party.snapshot(), before)
  prepared.apply()
  assert.equal(party.leaderId('npc-a'), 'pc-a')
  prepared.rollback()
  assert.strictEqual(party.snapshot(), before)
})

test('party draft admission refusal preserves earlier pending changes and stale drafts cannot prepare', () => {
  const party = new Membership(actors),
    draft = party.draft()
  draft.operate({ kind: 'join', npcId: 'npc-a', leaderId: 'pc-a', mode: 'normal', facts: facts() })
  const refused = draft.operate({
    kind: 'join',
    npcId: 'npc-b',
    leaderId: 'pc-a',
    mode: 'normal',
    facts: facts({ baseMaxFollowers: 1 }),
  })
  assert.equal(refused?.admissionCode, 5)
  assert.deepEqual(draft.activeFollowers('pc-a'), ['npc-a'])
  const stale = party.draft(),
    prepared = draft.prepare()
  prepared.apply()
  assert.throws(() => stale.prepare(), /stale draft/)
  assert.equal(party.leaderId('npc-b'), null)
})

test('caught invalid party operations poison the pending candidate without changing the world', () => {
  const party = new Membership(actors),
    before = party.snapshot(),
    draft = party.draft()
  draft.operate({ kind: 'join', npcId: 'npc-a', leaderId: 'pc-a', mode: 'normal', facts: facts() })
  assert.throws(
    () => draft.operate({ kind: 'wait', npcId: 'npc-a', facts: waiting({ npcWaitIndex: -1 }) }),
    /waiting facts/,
  )
  assert.throws(() => draft.prepare(), /waiting facts/)
  assert.strictEqual(party.snapshot(), before)
})
function facts(overrides: Partial<PartySocialFacts> = {}): PartySocialFacts {
  return {
    leaderCharisma: 9,
    leaderAlignment: 0,
    leaderLevel: 1,
    baseMaxFollowers: 2,
    persuasionTraining: 0,
    npcAlignment: 100,
    npcLevel: 2,
    reaction: 16,
    packet: { reactionThreshold: 15, tooGoodTolerance: 2001, tooBadTolerance: 2001, joinLevelOffset: 2 },
    existingLeaderCharisma: null,
    mindControlled: false,
    controllerId: null,
    ...overrides,
  }
}
function admission(overrides: Partial<PartyAdmissionInput> = {}): PartyAdmissionInput {
  return {
    ...facts(),
    leaderId: 'pc-a',
    existingLeader: null,
    forcedFollower: false,
    countedFollowers: 0,
    ignoreCapacity: false,
    ...overrides,
  }
}
function waiting(overrides: Partial<PartyWaitFacts> = {}): PartyWaitFacts {
  return {
    nowGameMs: 1000,
    npcWaitIndex: 2,
    leaderExtraordinaryCharisma: false,
    persuasionTraining: 0,
    mindControlled: false,
    ...overrides,
  }
}
function ready(value: PartyPreparation): PreparedPartyTransition {
  assert.ok('candidate' in value, JSON.stringify(value))
  return value as PreparedPartyTransition
}
function join(party: PartyMembership, id = 'npc-a', leader = 'pc-a', social = facts()) {
  const prepared = ready(party.prepareJoin(id, leader, social))
  prepared.apply()
  return prepared
}
function member(state: PartySnapshot, id = 'npc-a') {
  return state.members.find(row => row.id === id)!
}
function followers(state: PartySnapshot, id = 'pc-a') {
  return state.leaders.find(row => row.id === id)!.followers
}

test('voluntary native departure detaches and marks Jilted without a waiting-timeout reaction effect', () => {
  const party = new Membership(actors)
  join(party)
  join(party, 'npc-b')
  const before = party.snapshot(),
    draft = party.draft()
  assert.equal(
    draft.operate({
      kind: 'depart',
      npcId: 'npc-a',
      facts: { leaderExtraordinaryCharisma: false, resolvedMindControl: false },
    }),
    null,
  )
  assert.equal(draft.leaderId('npc-a'), null)
  assert.equal(draft.isJilted('npc-a'), true)
  assert.deepEqual(draft.activeFollowers('pc-a'), ['npc-b'])
  assert.deepEqual(draft.effects, [])
  const tx = draft.prepare()
  tx.apply()
  assert.equal(party.isJilted('npc-a'), true)
  tx.rollback()
  assert.deepEqual(party.snapshot(), before)
})
test('voluntary departure preserves membership on Charisma or resolved-controller refusal and can retry', () => {
  for (const facts of [
    { leaderExtraordinaryCharisma: true, resolvedMindControl: false },
    { leaderExtraordinaryCharisma: false, resolvedMindControl: true },
  ]) {
    const party = new Membership(actors)
    join(party)
    const before = party.snapshot(),
      draft = party.draft()
    assert.equal(draft.operate({ kind: 'depart', npcId: 'npc-a', facts })?.code, 'PARTY_LOYALTY')
    assert.deepEqual(draft.snapshot(), before)
    assert.deepEqual(draft.effects, [])
    assert.equal(
      draft.operate({
        kind: 'depart',
        npcId: 'npc-a',
        facts: { leaderExtraordinaryCharisma: false, resolvedMindControl: false },
      }),
      null,
    )
    const tx = draft.prepare()
    tx.apply()
    assert.equal(party.leaderId('npc-a'), null)
  }
})
test('native departure clears forced ownership and preserves other parties and checkpoint identity', () => {
  const party = new Membership(actors),
    joined = ready(
      party.prepareBatch([
        { kind: 'join', npcId: 'npc-a', leaderId: 'pc-a', mode: 'force' },
        { kind: 'join', npcId: 'npc-b', leaderId: 'pc-b', mode: 'force' },
      ]),
    )
  joined.apply()
  const draft = party.draft()
  draft.operate({
    kind: 'depart',
    npcId: 'npc-a',
    facts: { leaderExtraordinaryCharisma: false, resolvedMindControl: false },
  })
  const tx = draft.prepare()
  tx.apply()
  const saved = party.snapshot(),
    other = member(saved, 'npc-b')
  assert.equal(member(saved).forcedFollower, false)
  assert.equal(other.leaderId, 'pc-b')
  assert.equal(other.forcedFollower, true)
  const fresh = new Membership(actors)
  fresh.prepareRestore(saved).apply()
  assert.deepEqual(fresh.snapshot(), saved)
})

test('admission preserves original refusal codes, order and exact comparison equality', () => {
  assert.equal(checkAdmission(admission()), 0, 'Sogg level2 is below level1+2')
  assert.equal(checkAdmission(admission({ reaction: 15 })), 3, 'reaction equality rejects')
  assert.equal(checkAdmission(admission({ reaction: 14 })), 3)
  const packet = { reactionThreshold: 15, tooGoodTolerance: 20, tooBadTolerance: 30, joinLevelOffset: 2 }
  assert.equal(
    checkAdmission(admission({ packet, leaderAlignment: 120, npcAlignment: 100 })),
    0,
    'too-good equality permits',
  )
  assert.equal(checkAdmission(admission({ packet, leaderAlignment: 121, npcAlignment: 100 })), 1)
  assert.equal(
    checkAdmission(admission({ packet, leaderAlignment: 70, npcAlignment: 100 })),
    0,
    'too-bad equality permits',
  )
  assert.equal(checkAdmission(admission({ packet, leaderAlignment: 69, npcAlignment: 100 })), 2)
  assert.equal(checkAdmission(admission({ npcLevel: 3 })), 7, 'level equality rejects')
  assert.equal(checkAdmission(admission({ countedFollowers: 2 })), 5, 'capacity equality rejects')
  assert.equal(checkAdmission(admission({ baseMaxFollowers: 0 })), 6)
  assert.equal(
    checkAdmission(
      admission({
        existingLeader: { id: 'pc-b', pcLeaderId: 'pc-b' },
        existingLeaderCharisma: 9,
        forcedFollower: true,
        reaction: 0,
        npcLevel: 50,
        countedFollowers: 99,
      }),
    ),
    4,
    'equal existing charisma precedes forced/reaction/level/capacity',
  )
  assert.equal(
    checkAdmission(admission({ reaction: 0, npcLevel: 50, countedFollowers: 99 })),
    3,
    'reaction precedes later refusals',
  )
  assert.equal(
    checkAdmission(admission({ packet, leaderAlignment: 121, npcAlignment: 100, npcLevel: 50, countedFollowers: 99 })),
    1,
  )
  assert.equal(checkAdmission(admission({ npcLevel: 50, countedFollowers: 99 })), 7)
})

test('Master still checks capacity and Expert/Master grant exactly one extra ordinary slot', () => {
  assert.deepEqual(
    [0, 1, 2, 3].map(training => capacity(2, training)),
    [2, 2, 3, 3],
  )
  assert.equal(
    checkAdmission(
      admission({
        persuasionTraining: 3,
        reaction: 0,
        npcLevel: 50,
        existingLeader: { id: 'pc-b', pcLeaderId: 'pc-b' },
        existingLeaderCharisma: 99,
        countedFollowers: 2,
      }),
    ),
    0,
  )
  assert.equal(checkAdmission(admission({ persuasionTraining: 3, reaction: 0, npcLevel: 50, countedFollowers: 3 })), 5)
  assert.equal(checkAdmission(admission({ persuasionTraining: 2, countedFollowers: 2 })), 0)
  assert.equal(checkAdmission(admission({ persuasionTraining: 2, countedFollowers: 3 })), 5)
  assert.equal(checkAdmission(admission({ persuasionTraining: 1, countedFollowers: 2 })), 5)
  assert.equal(checkAdmission(admission({ persuasionTraining: 3, baseMaxFollowers: 0, countedFollowers: 1 })), 5)
})

test('mind control and forced followers bypass only the verified stages', () => {
  const blocked = admission({ reaction: 0, npcLevel: 99, baseMaxFollowers: 0 })
  assert.equal(checkAdmission({ ...blocked, mindControlled: true, controllerId: 'pc-a' }), 0)
  assert.equal(checkAdmission({ ...blocked, mindControlled: true, controllerId: 'pc-b' }), 3)
  assert.equal(
    checkAdmission({
      ...blocked,
      mindControlled: true,
      controllerId: null,
      existingLeader: { id: 'pc-b', pcLeaderId: 'pc-b' },
      existingLeaderCharisma: 99,
    }),
    0,
  )
  assert.equal(
    checkAdmission({
      ...blocked,
      mindControlled: true,
      controllerId: null,
      existingLeader: { id: 'npc-b', pcLeaderId: null },
      existingLeaderCharisma: 99,
    }),
    4,
  )
  assert.equal(checkAdmission({ ...blocked, forcedFollower: true }), 0)
  assert.equal(
    checkAdmission({
      ...blocked,
      forcedFollower: true,
      existingLeader: { id: 'pc-b', pcLeaderId: 'pc-b' },
      existingLeaderCharisma: 9,
    }),
    4,
  )
  assert.equal(
    checkAdmission({ ...blocked, ignoreCapacity: true }),
    3,
    'dialogue argument1 is not unconditional social admission',
  )
  assert.equal(checkAdmission(admission({ baseMaxFollowers: 0, ignoreCapacity: true })), 0)
})

test('unknown reaction/training/spell services must supply explicit valid facts', () => {
  for (const mutate of [
    value => {
      delete value.reaction
    },
    value => {
      delete value.persuasionTraining
    },
    value => {
      delete value.mindControlled
    },
    value => {
      delete value.controllerId
    },
    value => {
      delete value.packet.joinLevelOffset
    },
    value => {
      value.reaction = NaN
    },
    value => {
      value.persuasionTraining = 4
    },
    value => {
      value.existingLeader = { id: 'pc-b', pcLeaderId: 'pc-b' }
      value.existingLeaderCharisma = null
    },
  ]) {
    const input = admission()
    mutate(input)
    assert.throws(() => checkAdmission(input), /Invalid party/)
  }
})

test('prepare is immutable and invisible until apply; rollback restores the exact original snapshot', () => {
  const party = new Membership(actors),
    before = party.snapshot(),
    prepared = ready(party.prepareJoin('npc-a', 'pc-a', facts()))
  assert.strictEqual(party.snapshot(), before)
  assert.equal(prepared.changed, true)
  assert.deepEqual(followers(prepared.candidate), ['npc-a'])
  assert.equal(member(prepared.candidate).leaderId, 'pc-a')
  assert.ok(Object.isFrozen(prepared.candidate))
  assert.ok(Object.isFrozen(prepared.candidate.members))
  assert.ok(Object.isFrozen(member(prepared.candidate)))
  assert.ok(Object.isFrozen(followers(prepared.candidate)))
  prepared.apply()
  assert.strictEqual(party.snapshot(), prepared.candidate)
  assert.equal(party.leaderId('npc-a'), 'pc-a')
  assert.deepEqual(party.activeFollowers('pc-a'), ['npc-a'])
  prepared.rollback()
  assert.strictEqual(party.snapshot(), before)
  prepared.rollback()
  assert.throws(() => prepared.apply(), /Stale prepared party transition/)
})

test('admission refusal is side-effect free and carries the original numeric code', () => {
  const party = new Membership(actors),
    before = party.snapshot()
  assert.deepEqual(party.prepareJoin('npc-a', 'pc-a', facts({ reaction: 15 })), {
    code: 'PARTY_ADMISSION_REFUSED',
    admissionCode: 3,
    message: 'Original follower admission refused (3)',
  })
  assert.strictEqual(party.snapshot(), before)
  assert.equal(party.prepareJoin('missing', 'pc-a', facts()).code, 'UNKNOWN_PARTY_NPC')
  assert.equal(party.prepareJoin('npc-a', 'missing', facts()).code, 'UNKNOWN_PARTY_LEADER')
  assert.equal(party.prepareJoin('pc-a', 'pc-b', facts()).code, 'UNKNOWN_PARTY_NPC')
})

test('batches see prior staged followers and reject the entire batch on later failure', () => {
  const party = new Membership(actors),
    before = party.snapshot()
  const refused = party.prepareBatch([
    { kind: 'join', npcId: 'npc-a', leaderId: 'pc-a', mode: 'normal', facts: facts({ baseMaxFollowers: 1 }) },
    { kind: 'join', npcId: 'npc-b', leaderId: 'pc-a', mode: 'normal', facts: facts({ baseMaxFollowers: 1 }) },
  ])
  assert.equal(refused.code, 'PARTY_ADMISSION_REFUSED')
  assert.equal(refused.admissionCode, 5)
  assert.strictEqual(party.snapshot(), before)
  const valid = ready(
    party.prepareBatch([
      { kind: 'join', npcId: 'npc-a', leaderId: 'pc-a', mode: 'normal', facts: facts() },
      { kind: 'join', npcId: 'npc-b', leaderId: 'pc-a', mode: 'normal', facts: facts() },
    ]),
  )
  valid.apply()
  assert.deepEqual(party.activeFollowers('pc-a'), ['npc-a', 'npc-b'])
  valid.rollback()
  assert.strictEqual(party.snapshot(), before)
})

test('forced members are excluded from capacity and dialogue bypass still performs social admission', () => {
  const party = new Membership(actors)
  ready(party.prepareBatch([{ kind: 'join', npcId: 'npc-a', leaderId: 'pc-a', mode: 'force' }])).apply()
  assert.equal(party.member('npc-a')!.forcedFollower, true)
  assert.equal(party.countedFollowers('pc-a'), 0)
  join(party, 'npc-b', 'pc-a', facts({ baseMaxFollowers: 1 }))
  assert.equal(party.countedFollowers('pc-a'), 1)
  assert.equal(party.prepareJoin('npc-c', 'pc-a', facts({ baseMaxFollowers: 1 })).admissionCode, 5)
  const rejected = party.prepareBatch([
    {
      kind: 'join',
      npcId: 'npc-c',
      leaderId: 'pc-a',
      mode: 'dialogue-ignore-capacity',
      facts: facts({ reaction: 15, baseMaxFollowers: 0 }),
    },
  ])
  assert.equal(rejected.admissionCode, 3)
  ready(
    party.prepareBatch([
      {
        kind: 'join',
        npcId: 'npc-c',
        leaderId: 'pc-a',
        mode: 'dialogue-ignore-capacity',
        facts: facts({ baseMaxFollowers: 0 }),
      },
    ]),
  ).apply()
  assert.equal(party.member('npc-c')!.forcedFollower, true)
  assert.equal(party.countedFollowers('pc-a'), 1)
})

test('leader replacement compacts the old array and keeps the same member identity', () => {
  const party = new Membership(actors)
  join(party, 'npc-a')
  join(party, 'npc-b')
  assert.equal(party.prepareJoin('npc-a', 'pc-b', facts({ existingLeaderCharisma: 9 })).admissionCode, 4)
  const replacement = ready(
    party.prepareJoin('npc-a', 'pc-b', facts({ leaderCharisma: 10, existingLeaderCharisma: 9 })),
  )
  replacement.apply()
  assert.deepEqual(party.activeFollowers('pc-a'), ['npc-b'])
  assert.deepEqual(party.activeFollowers('pc-b'), ['npc-a'])
  assert.equal(party.member('npc-a')!.id, 'npc-a')
  assert.equal(party.leaderId('npc-a'), 'pc-b')
  replacement.rollback()
  assert.deepEqual(party.activeFollowers('pc-a'), ['npc-a', 'npc-b'])
  assert.deepEqual(party.activeFollowers('pc-b'), [])
})

test('normal rejoining clears the forced flag only through existing disbanding', () => {
  const party = new Membership(actors)
  ready(party.prepareBatch([{ kind: 'join', npcId: 'npc-a', leaderId: 'pc-a', mode: 'force' }])).apply()
  join(party, 'npc-a', 'pc-a', facts({ reaction: 0, baseMaxFollowers: 0 }))
  assert.equal(party.member('npc-a')!.forcedFollower, false, 'old forced admission succeeds before disband clears it')
  const snapshot = JSON.parse(JSON.stringify(party.snapshot()))
  snapshot.leaders.find(row => row.id === 'pc-a')!.followers.length = 0
  Object.assign(snapshot.members.find(row => row.id === 'npc-a')!, {
    leaderId: null,
    state: 'unaffiliated',
    forcedFollower: true,
  })
  const imported = new Membership(actors, snapshot)
  join(imported, 'npc-a', 'pc-a', facts({ reaction: 0, baseMaxFollowers: 0 }))
  assert.equal(
    imported.member('npc-a')!.forcedFollower,
    true,
    'original unaffiliated forced bit is not independently cleared by normal follow',
  )
})

test('waiting suspends membership and capacity but preserves the original leader for scripts', () => {
  const party = new Membership(actors)
  join(party)
  const wait = ready(party.prepareWait('npc-a', waiting()))
  wait.apply()
  assert.deepEqual(party.activeFollowers('pc-a'), [])
  assert.equal(party.countedFollowers('pc-a'), 0)
  assert.equal(party.leaderId('npc-a'), 'pc-a')
  assert.equal(party.isJilted('npc-a'), false)
  assert.deepEqual(party.member('npc-a'), {
    id: 'npc-a',
    leaderId: 'pc-a',
    state: 'waiting',
    forcedFollower: false,
    jilted: false,
    waitDeadlineGameMs: 7201000,
  })
  assert.deepEqual(party.dueWaits(7200999), [])
  assert.deepEqual(party.dueWaits(7201000), ['npc-a'])
  const repeated = ready(party.prepareWait('npc-a', waiting({ nowGameMs: 9000 })))
  assert.equal(repeated.changed, false)
  assert.equal(member(repeated.candidate).waitDeadlineGameMs, 7201000)
  repeated.rollback()
  wait.rollback()
  assert.equal(party.member('npc-a')!.state, 'following')
})

test('wait durations use original game-time table and training index, with verified suppression', () => {
  const table = [0, 900000, 7200000, 86400000, 604800000, 2592000000, null]
  for (let index = 0; index < table.length; index++) {
    const party = new Membership(actors)
    join(party)
    const candidate = ready(party.prepareWait('npc-a', waiting({ nowGameMs: 0, npcWaitIndex: index }))).candidate
    assert.equal(member(candidate).waitDeadlineGameMs, table[index])
  }
  for (const training of [1, 2, 3]) {
    const party = new Membership(actors)
    join(party)
    assert.equal(
      member(ready(party.prepareWait('npc-a', waiting({ persuasionTraining: training }))).candidate).waitDeadlineGameMs,
      86401000,
    )
  }
  for (const suppress of [
    { leaderExtraordinaryCharisma: true },
    { mindControlled: true },
    { npcWaitIndex: 5, persuasionTraining: 1 },
  ]) {
    const party = new Membership(actors)
    join(party)
    const wait = ready(party.prepareWait('npc-a', waiting(suppress)))
    wait.apply()
    assert.equal(party.member('npc-a')!.waitDeadlineGameMs, null)
    assert.deepEqual(party.dueWaits(Number.MAX_SAFE_INTEGER), [])
  }
  const party = new Membership(actors)
  join(party)
  assert.throws(() => party.prepareWait('npc-a', waiting({ nowGameMs: Number.MAX_SAFE_INTEGER })), /wait deadline/)
  assert.throws(() => party.prepareWait('npc-a', waiting({ npcWaitIndex: -1 })), /waiting facts/)
  const ids = ['npc-z', 'npc-A', 'npc-a', 'npc-Á']
  const ordering = new Membership([{ id: 'pc-a', type: 'Pc' }, ...ids.map(id => ({ id, type: 'Npc' as const }))])
  for (const id of ids) {
    ready(ordering.prepareBatch([{ kind: 'join', npcId: id, leaderId: 'pc-a', mode: 'force' }])).apply()
    ready(ordering.prepareWait(id, waiting({ nowGameMs: 0, npcWaitIndex: 0 }))).apply()
  }
  assert.deepEqual(
    ordering.dueWaits(0),
    ['npc-A', 'npc-a', 'npc-z', 'npc-Á'],
    'equal-deadline ordering uses code units, independent of locale/ICU',
  )
})

test('unwait rechecks capacity and reaction; successful rejoin cancels the same wait event', () => {
  const party = new Membership(actors)
  join(party)
  ready(party.prepareWait('npc-a', waiting())).apply()
  join(party, 'npc-b', 'pc-a', facts({ baseMaxFollowers: 1 }))
  const before = party.snapshot()
  assert.equal(party.prepareUnwait('npc-a', facts({ baseMaxFollowers: 1 })).admissionCode, 5)
  assert.equal(party.prepareUnwait('npc-a', facts({ reaction: 15 })).admissionCode, 3)
  assert.strictEqual(party.snapshot(), before)
  ready(party.prepareUnwait('npc-a', facts())).apply()
  assert.deepEqual(party.activeFollowers('pc-a'), ['npc-b', 'npc-a'])
  assert.equal(party.member('npc-a')!.waitDeadlineGameMs, null)
  assert.deepEqual(party.dueWaits(7201000), [])
  const stale = ready(party.prepareJilt('npc-a', { nowGameMs: 7201000, leaderCharisma: 9, racialCharismaMaximum: 20 }))
  assert.equal(stale.changed, false)
  assert.deepEqual(stale.effects, [])
})

test('wait clears a forced flag, and forced unwait explicitly reinstalls it', () => {
  const party = new Membership(actors)
  ready(party.prepareBatch([{ kind: 'join', npcId: 'npc-a', leaderId: 'pc-a', mode: 'force' }])).apply()
  ready(party.prepareWait('npc-a', waiting())).apply()
  assert.equal(party.member('npc-a')!.forcedFollower, false)
  ready(party.prepareBatch([{ kind: 'unwait', npcId: 'npc-a', mode: 'force' }])).apply()
  assert.equal(party.member('npc-a')!.forcedFollower, true)
  assert.equal(party.member('npc-a')!.waitDeadlineGameMs, null)
})

test('voluntary loyalty gates differ from requested forced dismissal, including waiting members', () => {
  for (const suspended of [false, true]) {
    const party = new Membership(actors)
    join(party)
    if (suspended) ready(party.prepareWait('npc-a', waiting())).apply()
    const before = party.snapshot()
    for (const loyalty of [
      { leaderExtraordinaryCharisma: true, resolvedMindControl: false },
      { leaderExtraordinaryCharisma: false, resolvedMindControl: true },
    ]) {
      assert.equal(party.prepareDismiss('npc-a', loyalty).code, 'PARTY_LOYALTY')
      assert.strictEqual(party.snapshot(), before)
    }
    ready(party.prepareBatch([{ kind: 'dismiss', npcId: 'npc-a', force: true }])).apply()
    assert.equal(party.leaderId('npc-a'), null)
    assert.deepEqual(party.activeFollowers('pc-a'), [])
    assert.equal(party.member('npc-a')!.state, 'unaffiliated')
  }
  const party = new Membership(actors)
  join(party)
  ready(party.prepareDismiss('npc-a', { leaderExtraordinaryCharisma: false, resolvedMindControl: false })).apply()
  assert.equal(party.leaderId('npc-a'), null)
  assert.equal(party.isJilted('npc-a'), false)
})

test('jilt is due at exact game deadline and stages its original reaction delta once', () => {
  const party = new Membership(actors)
  join(party)
  ready(party.prepareWait('npc-a', waiting())).apply()
  assert.equal(
    party.prepareJilt('npc-a', { nowGameMs: 7200999, leaderCharisma: 9, racialCharismaMaximum: 20 }).code,
    'WAIT_NOT_DUE',
  )
  const before = party.snapshot(),
    jilt = ready(party.prepareJilt('npc-a', { nowGameMs: 7201000, leaderCharisma: 9, racialCharismaMaximum: 20 }))
  assert.deepEqual(jilt.effects, [{ kind: 'reaction', npcId: 'npc-a', leaderId: 'pc-a', delta: -22 }])
  assert.strictEqual(party.snapshot(), before)
  jilt.apply()
  assert.equal(party.leaderId('npc-a'), null)
  assert.equal(party.isJilted('npc-a'), true)
  assert.deepEqual(party.dueWaits(7201000), [])
  const repeat = ready(party.prepareJilt('npc-a', { nowGameMs: 7201000, leaderCharisma: 9, racialCharismaMaximum: 20 }))
  assert.equal(repeat.changed, false)
  assert.deepEqual(repeat.effects, [])
  jilt.rollback()
  assert.strictEqual(party.snapshot(), before)
  ready(party.prepareJilt('npc-a', { nowGameMs: 7201000, leaderCharisma: 22, racialCharismaMaximum: 20 })).apply()
  join(party)
  assert.equal(party.isJilted('npc-a'), false, 'successful recruitment clears jilted state')
})

test('restoration validates complete reciprocal active/suspended ledgers and deep copies input', () => {
  const party = new Membership(actors)
  join(party, 'npc-a')
  join(party, 'npc-b')
  ready(party.prepareWait('npc-b', waiting())).apply()
  const saved = JSON.parse(JSON.stringify(party.snapshot())),
    restored = new Membership(actors, saved)
  assert.deepEqual(restored.snapshot(), party.snapshot())
  assert.equal(restored.leaderId('npc-b'), 'pc-a')
  assert.deepEqual(restored.activeFollowers('pc-a'), ['npc-a'])
  saved.members[0].leaderId = null
  saved.leaders[0].followers.push('missing')
  assert.deepEqual(restored.snapshot(), party.snapshot(), 'caller edits cannot mutate accepted checkpoint')
  const fresh = new Membership(actors),
    before = fresh.snapshot(),
    restore = fresh.prepareRestore(party.snapshot())
  assert.strictEqual(fresh.snapshot(), before)
  restore.apply()
  assert.deepEqual(fresh.snapshot(), party.snapshot())
  restore.rollback()
  assert.strictEqual(fresh.snapshot(), before)
})

test('malformed, duplicate, orphaned, cyclic, or mismatched restored membership is rejected atomically', () => {
  const party = new Membership(actors)
  join(party, 'npc-a')
  join(party, 'npc-b')
  ready(party.prepareWait('npc-b', waiting())).apply()
  for (const mutate of [
    value => {
      value.version = 2
    },
    value => {
      value.extra = true
    },
    value => {
      value.members.pop()
    },
    value => {
      value.members[0] = value.members[1]
    },
    value => {
      value.leaders[0] = value.leaders[1]
    },
    value => {
      value.leaders.find(row => row.id === 'pc-a').followers.push('npc-a')
    },
    value => {
      value.leaders.find(row => row.id === 'pc-b').followers.push('npc-a')
    },
    value => {
      value.leaders.find(row => row.id === 'pc-a').followers.push('pc-b')
    },
    value => {
      value.leaders.find(row => row.id === 'pc-a').followers.length = 0
    },
    value => {
      value.members.find(row => row.id === 'npc-a').leaderId = 'pc-b'
    },
    value => {
      value.members.find(row => row.id === 'npc-a').waitDeadlineGameMs = 1
    },
    value => {
      value.members.find(row => row.id === 'npc-b').leaderId = null
    },
    value => {
      value.members.find(row => row.id === 'npc-b').forcedFollower = true
    },
    value => {
      value.members.find(row => row.id === 'npc-b').jilted = true
    },
    value => {
      value.members.find(row => row.id === 'npc-b').waitDeadlineGameMs = -1
    },
    value => {
      value.members.find(row => row.id === 'npc-c').leaderId = 'pc-a'
    },
    value => {
      value.members.find(row => row.id === 'npc-a').extra = true
    },
    value => {
      value.leaders.find(row => row.id === 'pc-a').followers.length = 0
      value.leaders.find(row => row.id === 'npc-a').followers.push('npc-b')
      value.leaders.find(row => row.id === 'npc-b').followers.push('npc-a')
      Object.assign(
        value.members.find(row => row.id === 'npc-a'),
        { leaderId: 'npc-b' },
      )
      Object.assign(
        value.members.find(row => row.id === 'npc-b'),
        { leaderId: 'npc-a', state: 'following', waitDeadlineGameMs: null },
      )
    },
  ]) {
    const saved = JSON.parse(JSON.stringify(party.snapshot())),
      before = party.snapshot()
    mutate(saved)
    assert.throws(() => party.prepareRestore(saved), /Invalid party/)
    assert.strictEqual(party.snapshot(), before)
  }
})

test('prepared transitions reject stale apply and superseded rollback; worlds remain isolated', () => {
  const party = new Membership(actors),
    other = new Membership(actors)
  const first = ready(party.prepareJoin('npc-a', 'pc-a', facts())),
    stale = ready(party.prepareJoin('npc-b', 'pc-a', facts()))
  first.apply()
  assert.throws(() => first.apply(), /Stale/)
  assert.throws(() => stale.apply(), /Stale/)
  const second = join(party, 'npc-b')
  assert.throws(() => first.rollback(), /superseded/)
  second.rollback()
  assert.throws(() => first.rollback(), /superseded/, 'generation changes cannot revive an old rollback handle')
  assert.equal(other.leaderId('npc-a'), null)
  assert.deepEqual(other.activeFollowers('pc-a'), [])
  assert.throws(() => new Membership([...actors, actors[0]]), /actor registry/)
})

test('nested NPC leaders preserve identity and reject ownership cycles', () => {
  const party = new Membership(actors)
  join(party, 'npc-a', 'pc-a')
  join(party, 'npc-b', 'npc-a')
  assert.deepEqual(party.activeFollowers('pc-a'), ['npc-a'])
  assert.deepEqual(party.activeFollowers('npc-a'), ['npc-b'])
  assert.throws(
    () => party.prepareBatch([{ kind: 'join', npcId: 'npc-a', leaderId: 'npc-b', mode: 'force' }]),
    /membership cycle/,
  )
  assert.equal(party.leaderId('npc-a'), 'pc-a')
  assert.equal(party.leaderId('npc-b'), 'npc-a')
})

test('unresolved mind control uses a recursive PC ancestor while scripts keep the immediate NPC leader', () => {
  const party = new Membership(actors)
  join(party, 'npc-a', 'pc-a')
  join(party, 'npc-b', 'npc-a')
  assert.equal(party.leaderId('npc-b'), 'npc-a')
  assert.equal(party.pcLeaderId('npc-b'), 'pc-a')
  assert.equal(party.pcLeaderId('pc-a'), null, 'the original PC-leader helper requires an initial NPC')
  assert.equal(
    party.admission(
      'npc-b',
      'pc-b',
      facts({
        mindControlled: true,
        controllerId: null,
        existingLeaderCharisma: 99,
        reaction: 0,
        npcLevel: 99,
        baseMaxFollowers: 0,
      }),
    ),
    0,
  )
  ready(party.prepareWait('npc-a', waiting())).apply()
  assert.equal(party.pcLeaderId('npc-b'), 'pc-a', 'a retained waiting leader link remains traversable')
  const withoutPc = new Membership(actors)
  join(withoutPc, 'npc-b', 'npc-a')
  assert.equal(withoutPc.pcLeaderId('npc-b'), null)
  assert.equal(
    withoutPc.admission(
      'npc-b',
      'pc-b',
      facts({
        mindControlled: true,
        controllerId: null,
        existingLeaderCharisma: 99,
        reaction: 0,
        npcLevel: 99,
        baseMaxFollowers: 0,
      }),
    ),
    4,
  )
})
