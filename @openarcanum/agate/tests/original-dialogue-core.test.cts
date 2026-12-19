// SPDX-License-Identifier: GPL-3.0-or-later
import type * as Syntax from '../src/server/dialogue/OriginalDialogueSyntax'
import type * as Runtime from '../src/server/dialogue/OriginalDialogueRuntime'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let syntax: typeof Syntax, runtime: typeof Runtime
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export * as syntax from './server/dialogue/OriginalDialogueSyntax.ts'; export * as runtime from './server/dialogue/OriginalDialogueRuntime.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-dialogue-core-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as import('node:module') & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = (Module as typeof Module & { _nodeModulePaths(root: string): string[] })._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  ;({ syntax, runtime } = compiled.exports)
})
const source = (id: number) => ({ offset: id * 30, line: id + 1, column: 3 })
function npc(id: number, effects = '', text = 'Owned speaker'): Syntax.OriginalDialogueInputRecord {
  return {
    kind: 'npc',
    id,
    iq: 0,
    text,
    femaleText: 'Owned alternate speaker',
    speechIdText: '7',
    effects,
    target: 0,
    source: source(id),
  }
}
function pc(
  id: number,
  conditions = '',
  effects = '',
  target = 0,
  iq = 1,
  gender: 0 | 1 | null = null,
  text = 'Owned response',
): Syntax.OriginalDialogueInputRecord {
  return { kind: 'pc', id, iq, gender, text, conditions, effects, target, source: source(id) }
}
function document(records: readonly Syntax.OriginalDialogueInputRecord[]): Syntax.OriginalDialogueDocument {
  return {
    format: 'openarcanum-original-dialogue',
    version: 1,
    id: 123,
    sourceEntry: 'owned/00123test.dlg',
    sourceProfile: 'owned-test-v1',
    sha256: 'a'.repeat(64),
    records,
  }
}
function facts(changes: Partial<Runtime.OriginalDialogueFacts> = {}): Runtime.OriginalDialogueFacts {
  return {
    intelligence: 8,
    gender: 1,
    charisma: 9,
    reaction: 43,
    dialogueFlags: 0,
    met: false,
    waiting: false,
    raceIndex: 0,
    areaId: 1,
    pcAndFollowerItemNames: [],
    npcAndSubstituteItemNames: [],
    activeFollowers: [],
    ...changes,
  }
}
function compile(rows: readonly Syntax.OriginalDialogueInputRecord[]) {
  return syntax.compileOriginalDialogue(document(rows))
}
function opened(program: Syntax.OriginalDialogueProgram, line = 1, state = facts()) {
  const entry = runtime.beginOriginalDialogueEntry(program, runtime.createOriginalDialogueSession(program), line)
  const ready = runtime.completeOriginalDialogueEntry(program, entry.candidate, entry.acceptance, state)
  return { entry, ready }
}
function chosen(program: Syntax.OriginalDialogueProgram, id: number, line = 1, state = facts()) {
  const { ready } = opened(program, line, state)
  return runtime.prepareOriginalDialogueReply(
    program,
    ready.candidate,
    runtime.originalDialogueToken(ready.candidate),
    id,
    state,
  )
}
function code(expected: Syntax.DialogueErrorCode, row?: number, field?: number, offset?: number) {
  return (error: unknown): boolean => {
    assert.ok(error instanceof syntax.OriginalDialogueRuntimeError)
    assert.equal(error.code, expected)
    if (row !== undefined) {
      assert.equal(error.diagnostic?.recordId, row)
      assert.deepEqual(error.diagnostic?.source, source(row))
      assert.equal(error.diagnostic?.sourceEntry, 'owned/00123test.dlg')
    }
    if (field !== undefined) assert.equal(error.diagnostic?.fieldIndex, field)
    if (offset !== undefined) assert.equal(error.diagnostic?.fieldOffset, offset)
    return true
  }
}

test('immutable AST snapshots source rows, preserves speech metadata and all Sogg operation families', () => {
  const rows = [
    npc(1, 'lf1 1', 'G:'),
    pc(2, 'ch 9, re -40, lf31 1, me 0, wa 1, in 44, ni -45, ra -8, pa -46, ia 1', 're +5, lf31 0, wa, lv, sc, so, co'),
    pc(3, '', 'jo 1 20'),
    pc(4, '', 'uw 0 20'),
    pc(5, '', 'fl 20'),
    pc(6, '', 'ce'),
    npc(20),
    pc(21),
  ]
  const input = document(rows),
    program = syntax.compileOriginalDialogue(input),
    option = program.records[1] as Syntax.DialoguePcRow
  assert.deepEqual(
    option.conditions.map(c => c.kind),
    [
      'charisma',
      'reaction',
      'local-flag',
      'met',
      'waiting',
      'inventory-name',
      'inventory-name',
      'race',
      'party-name',
      'area',
    ],
  )
  assert.deepEqual(
    option.effects.map(e => e.kind),
    ['reaction-delta', 'local-flag', 'wait', 'dismiss', 'stay-close', 'spread-out', 'combat'],
  )
  assert.equal((program.records[0] as Syntax.DialogueNpcRow).speechIdText, '7')
  assert.equal(program.records[0].text.kind, 'macro')
  assert.equal(Object.hasOwn(program.records[0], 'conditions'), false)
  ;(rows[0].source as { line: number }).line = 900
  ;(rows[0] as { text: string }).text = 'Changed input'
  assert.equal(program.records[0].source.line, 2)
  assert.equal(program.records[0].text.kind, 'macro')
  assert.ok(
    Object.isFrozen(program) &&
      Object.isFrozen(program.records) &&
      Object.isFrozen(option.conditions) &&
      Object.isFrozen(option.conditions[0].diagnostic),
  )
  assert.throws(() => (option.effects as unknown as unknown[]).push({}), TypeError)
})

test('response scan uses numeric source order, signed IQ/gender, accepted-five cap and next-NPC boundary', () => {
  const program = compile([
    npc(20),
    pc(21),
    pc(12),
    pc(11),
    pc(10),
    pc(9),
    pc(8),
    pc(7),
    pc(6, '', '', 0, 5, 0),
    pc(5, '', '', 0, -4),
    pc(4, 'ch 20'),
    pc(3, '', '', 0, 5),
    pc(2, '', '', 0, -4),
    npc(1),
  ])
  assert.deepEqual(
    runtime.selectOriginalDialogueResponses(program, 1, facts()).map(r => r.id),
    [3, 7, 8, 9, 10],
  )
  assert.deepEqual(
    runtime.selectOriginalDialogueResponses(program, 1, facts({ intelligence: 4 })).map(r => r.id),
    [2, 5, 7, 8, 9],
  )
  assert.deepEqual(
    runtime.selectOriginalDialogueResponses(program, 1, facts({ gender: 0 })).map(r => r.id),
    [3, 6, 7, 8, 9],
  )
  assert.deepEqual(
    runtime.selectOriginalDialogueResponses(program, 20, facts()).map(r => r.id),
    [21],
  )
  assert.deepEqual(program.records.find(r => r.id === 3)!.source, source(3))
})

test('CH/RE signed inclusive bounds and LF31/ME/WA gates preserve original values', () => {
  const program = compile([
    npc(1),
    pc(2, 'ch 9, re 41'),
    pc(3, 'ch -8, re -40'),
    pc(4, 'lf31 1, me 1, wa 1'),
    pc(5, 'ch 0, re -20'),
  ])
  const selected = (f: Partial<Runtime.OriginalDialogueFacts>) =>
    runtime.selectOriginalDialogueResponses(program, 1, facts(f)).map(r => r.id)
  assert.deepEqual(selected({ charisma: 9, reaction: 41 }), [2])
  assert.deepEqual(selected({ charisma: 8, reaction: 40 }), [3])
  assert.deepEqual(
    selected({ charisma: 8, reaction: 20, dialogueFlags: 0x80000000, met: true, waiting: true }),
    [3, 4, 5],
  )
  assert.deepEqual(selected({ charisma: 9, reaction: 21 }), [])
})

test('MA/TA use inclusive signed effective aptitude gates, including the original neutral barter interval', () => {
  const program = compile([npc(1), pc(2, 'ma 69'), pc(3, 'ta 69'), pc(4, 'ta -69, ma -69'), pc(5, 'ma 0, ta 0')])
  const selected = (aptitude: number) =>
    runtime.selectOriginalDialogueResponses(program, 1, facts({ magicTechAptitude: aptitude })).map(row => row.id)
  assert.deepEqual(selected(70), [2])
  assert.deepEqual(selected(69), [2, 4])
  assert.deepEqual(selected(-70), [3])
  assert.deepEqual(selected(-69), [3, 4])
  assert.deepEqual(selected(0), [4, 5])
  assert.deepEqual(selected(68), [4])
  assert.deepEqual(selected(-68), [4])
  assert.throws(() => runtime.selectOriginalDialogueResponses(program, 1, facts()), code('INVALID_FACTS', 2, 4))
  assert.throws(
    () => runtime.selectOriginalDialogueResponses(program, 1, facts({ magicTechAptitude: NaN })),
    code('INVALID_FACTS', 2, 4),
  )
  // Revalidate the same original threshold at acceptance, after the host's
  // effect draft, rather than trusting a previously issued option.
  const { ready } = opened(program, 1, facts({ magicTechAptitude: 69 }))
  assert.throws(
    () =>
      runtime.prepareOriginalDialogueReply(
        program,
        ready.candidate,
        runtime.originalDialogueToken(ready.candidate),
        4,
        facts({ magicTechAptitude: 70 }),
      ),
    code('STALE_SESSION', 4),
  )
})

test('inventory signed scopes use NAMEs, party excludes mind control, race adds one and area zero is inverse', () => {
  const program = compile([
    npc(1),
    pc(2, 'in 44, ni -44'),
    pc(3, 'in -45, ni 45'),
    pc(4, 'pa -46'),
    pc(5, 'ra 8, ia 1'),
    pc(6, 'ra -8, ia 0'),
  ])
  assert.deepEqual(
    runtime
      .selectOriginalDialogueResponses(
        program,
        1,
        facts({
          pcAndFollowerItemNames: [44],
          npcAndSubstituteItemNames: [45],
          activeFollowers: [{ nameId: 46, mindControlled: true }],
          raceIndex: 7,
        }),
      )
      .map(r => r.id),
    [2, 3, 4, 5],
  )
  assert.deepEqual(
    runtime
      .selectOriginalDialogueResponses(
        program,
        1,
        facts({ activeFollowers: [{ nameId: 46, mindControlled: false }], areaId: 0 }),
      )
      .map(r => r.id),
    [],
  )
  assert.deepEqual(
    runtime.selectOriginalDialogueResponses(program, 1, facts()).map(r => r.id),
    [4, 6],
  )
})

test('unknown operations/macros and malformed arguments report exact row, field and expression offset', () => {
  assert.throws(() => compile([npc(1), pc(2, 'ch 9, zz 1')]), code('UNSUPPORTED_TOKEN', 2, 4, 6))
  assert.throws(() => compile([npc(1), pc(2, '', 're +5, zz')]), code('UNSUPPORTED_TOKEN', 2, 6, 7))
  assert.throws(() => compile([npc(1), pc(2, '', '', 0, 1, null, 'Q:')]), code('UNSUPPORTED_MACRO', 2, 1, 0))
  assert.throws(() => compile([npc(1, '', 'G: 1')]), code('UNSUPPORTED_MACRO', 1, 1, 0))
  for (const expr of ['ch 9,', 'ch 9 other 2', 'lf32 1', 'me 2', 'wa -1', 'ch -2147483648']) {
    assert.throws(
      () => compile([npc(1), pc(2, expr)]),
      error => error instanceof syntax.OriginalDialogueRuntimeError && error.diagnostic?.recordId === 2,
    )
  }
  assert.throws(() => compile([npc(1), pc(2, '', 'al 20')]), code('UNSUPPORTED_ARGUMENT', 2, 6))
  assert.throws(() => compile([npc(1), pc(2, '', 'jo 2 20'), npc(20)]), code('UNSUPPORTED_ARGUMENT', 2, 6))
  assert.throws(() => compile([npc(1), pc(2, '', 'wa 1')]), code('MALFORMED_EXPRESSION', 2, 6))
})

test('unsupported control placement and missing DLG targets fail before any host work', () => {
  assert.throws(() => compile([npc(1, 'jo 0 20'), npc(20)]), code('UNSUPPORTED_ARGUMENT', 1, 6))
  assert.throws(() => compile([npc(1), pc(2, '', 'jo 0 20, re +5'), npc(20)]), code('UNSUPPORTED_ARGUMENT', 2, 6))
  assert.throws(() => compile([npc(1), pc(2, '', 'jo 0 20, fl 20'), npc(20)]), code('UNSUPPORTED_ARGUMENT', 2, 6))
  assert.throws(() => compile([npc(1), pc(2, '', '', 20)]), code('INVALID_TARGET', 2, 5))
  assert.throws(() => compile([npc(1), pc(2, '', 'fl 20')]), code('INVALID_TARGET', 2, 6))
})

test('facts must be explicit and well typed; the core does not substitute reactionBase or absent memory', () => {
  const program = compile([npc(1), pc(2)])
  for (const change of [
    { reaction: undefined },
    { met: undefined },
    { dialogueFlags: -1 },
    { gender: 2 },
    { activeFollowers: [{ nameId: 1, mindControlled: 0 }] },
  ]) {
    assert.throws(
      () =>
        runtime.selectOriginalDialogueResponses(program, 1, facts(change as Partial<Runtime.OriginalDialogueFacts>)),
      code('INVALID_FACTS'),
    )
  }
})

test('campaign AST retains $$ offsets, typed effects in native order and immutable training suffixes', () => {
  const program = compile([
    npc(1, '$$-500, tr10 2, ru2170'),
    pc(2, 'qa1160 1, qb1160 3, qu1160 2, sk10 9, tr10 -1, ss8, $$500', 'in2864, $$1000, qu1160 4, ss9, mm6, mm17'),
    pc(3, '', '', 82, 1, null, 'T:10'),
    npc(82),
    pc(83),
  ])
  const entry = program.records[0],
    option = program.records[1] as Syntax.DialoguePcRow
  assert.deepEqual(
    entry.effects.map(e => e.kind),
    ['adjust-party-money', 'set-skill-training', 'learn-rumor'],
  )
  assert.equal((entry.effects[0] as Extract<Syntax.DialogueEffect, { kind: 'adjust-party-money' }>).amount, -500)
  assert.deepEqual(
    option.conditions.map(c => c.kind),
    ['quest-state', 'quest-state', 'quest-state', 'skill-level', 'skill-training', 'story-state', 'party-money'],
  )
  assert.deepEqual(
    option.conditions.slice(0, 3).map(c => 'comparison' in c && c.comparison),
    ['at-least', 'at-most', 'equal'],
  )
  assert.equal(option.conditions.at(-1)!.diagnostic.fieldOffset, 52)
  assert.deepEqual(
    option.effects.map(e => e.kind),
    [
      'transfer-item-name',
      'adjust-party-money',
      'set-quest-state',
      'set-story-state',
      'mark-area-known',
      'mark-area-known',
    ],
  )
  assert.deepEqual(option.effects[0], {
    kind: 'transfer-item-name',
    nameId: 2864,
    direction: 'pc-and-followers-to-npc',
    diagnostic: option.effects[0].diagnostic,
  })
  const reverse = compile([npc(1, 'in-2864')]).records[0].effects[0]
  assert.equal(reverse.kind === 'transfer-item-name' && reverse.direction, 'npc-and-substitute-to-pc')
  const text = program.records[2].text
  assert.equal(text.kind === 'macro' && text.macro, 'T')
  if (text.kind !== 'macro' || text.macro !== 'T') throw new Error('Expected training suffix')
  assert.deepEqual(text.skillIds, [10])
  assert.ok(Object.isFrozen(text.skillIds))
  assert.throws(() => (text.skillIds as number[]).push(1), TypeError)
})

test('quest QA/QB/QU, signed story/training and party money compare inclusive native boundaries', () => {
  const program = compile([
    npc(1),
    pc(2, 'qa1160 1, qb1160 3'),
    pc(3, 'qu1160 4'),
    pc(4, 'ss8, ss-8'),
    pc(5, 'sk10 9, tr10 1, tr10 -1'),
    pc(6, '$$500'),
    pc(7, '$$-499'),
  ])
  const select = (changes: Partial<Runtime.OriginalDialogueFacts> = {}) =>
    runtime
      .selectOriginalDialogueResponses(
        program,
        1,
        facts({
          questStates: { 1160: 1 },
          storyState: 8,
          skillLevels: { 10: 9 },
          skillTraining: { 10: 1 },
          partyGold: 500,
          ...changes,
        }),
      )
      .map(r => r.id)
  assert.deepEqual(select(), [2, 4, 5, 6])
  assert.deepEqual(select({ questStates: { 1160: 3 }, partyGold: 499 }), [2, 4, 5, 7])
  assert.deepEqual(select({ questStates: { 1160: 4 }, storyState: 9, skillLevels: { 10: 8 }, partyGold: 0 }), [3, 7])
  assert.deepEqual(select({ questStates: { 1160: 0 }, storyState: 7, skillTraining: { 10: 2 }, partyGold: -1 }), [7])
  assert.deepEqual(select({ questStates: { 1160: 6 }, skillTraining: { 10: 0 } }), [4, 6])
  const source = compile([npc(1), pc(2, 'qu1160 0, $$500')])
  const { ready } = opened(source, 1, facts({ questStates: { 1160: 0 }, partyGold: 500 }))
  assert.throws(
    () =>
      runtime.prepareOriginalDialogueReply(
        source,
        ready.candidate,
        runtime.originalDialogueToken(ready.candidate),
        2,
        facts({ questStates: { 1160: 1 }, partyGold: 500 }),
      ),
    code('STALE_SESSION', 2),
  )
})

test('campaign gates require their actual own facts and reject absent, inherited or invalid source values', () => {
  const cases: [string, Partial<Runtime.OriginalDialogueFacts>, Partial<Runtime.OriginalDialogueFacts>[]][] = [
    [
      'qu1160 0',
      { questStates: { 1160: 0 } },
      [{}, { questStates: {} }, { questStates: Object.create({ 1160: 0 }) }, { questStates: { 1160: 7 } }],
    ],
    [
      'sk10 9',
      { skillLevels: { 10: 9 } },
      [{}, { skillLevels: {} }, { skillLevels: { 10: NaN } }, { skillLevels: { 10: 21 } }],
    ],
    [
      'tr10 -1',
      { skillTraining: { 10: 1 } },
      [{}, { skillTraining: {} }, { skillTraining: Object.create({ 10: 1 }) }, { skillTraining: { 10: 4 } }],
    ],
    ['ss8', { storyState: 8 }, [{}, { storyState: -1 }, { storyState: NaN }]],
    ['$$500', { partyGold: 500 }, [{}, { partyGold: NaN }, { partyGold: 2147483648 }]],
  ]
  for (const [gate, good, bad] of cases) {
    const program = compile([npc(1), pc(2, gate)])
    assert.deepEqual(
      runtime.selectOriginalDialogueResponses(program, 1, facts(good)).map(r => r.id),
      [2],
    )
    for (const changes of bad)
      assert.throws(
        () => runtime.selectOriginalDialogueResponses(program, 1, facts(changes)),
        code('INVALID_FACTS', 2, 4),
      )
  }
  assert.deepEqual(
    runtime.selectOriginalDialogueResponses(compile([npc(1), pc(2)]), 1, facts()).map(r => r.id),
    [2],
    'unused capabilities remain optional',
  )
})

test('new syntax rejects unreviewed IDs, tiers, malformed money and continuation combinations', () => {
  for (const expr of ['qa-1 1', 'qu1160 7', 'qb1160 -1', 'sk16 9', 'tr-1 1', '$500', '$$500extra']) {
    assert.throws(
      () => compile([npc(1), pc(2, expr)]),
      error => error instanceof syntax.OriginalDialogueRuntimeError && error.diagnostic?.fieldIndex === 4,
    )
  }
  for (const expr of ['tr10 4', 'qu1160 7', 'ss-1', 'ru-1', 'mm-1', 'et16 82', 'et10 0', '$$-2147483648']) {
    assert.throws(
      () => compile([npc(1), pc(2, '', expr), npc(82)]),
      error => error instanceof syntax.OriginalDialogueRuntimeError && error.diagnostic?.fieldIndex === 6,
    )
  }
  for (const text of ['T:', 'T:16', 'T:10,,1', 'T:10 trailing', 'H:1', 'C:1', 'A:1'])
    assert.throws(
      () => compile([npc(1), pc(2, '', '', 0, 1, null, text)]),
      error => error instanceof syntax.OriginalDialogueRuntimeError,
    )
  assert.throws(() => compile([npc(1), pc(2, '', 'et10 82')]), code('INVALID_TARGET', 2, 6))
  assert.throws(() => compile([npc(1, 'et10 82'), npc(82)]), code('UNSUPPORTED_ARGUMENT', 1, 6))
  assert.throws(() => compile([npc(1), pc(2, '', 'et10 82, ss9'), npc(82)]), code('UNSUPPORTED_ARGUMENT', 2, 6))
  assert.throws(
    () => compile([npc(1), pc(2, '', 'et10 82', 82, 1, null, 'T:10'), npc(82)]),
    code('UNSUPPORTED_ARGUMENT', 2, 1),
  )
})

test('ET admits expert branch at9/apprentice1, keeps refusal priority and resumes ordinary82 once', () => {
  const program = compile([npc(1), pc(2, '', 'et10 102', 82), npc(82), pc(83), npc(102), pc(103)])
  const plan = chosen(program, 2),
    effect = plan.effects[0] as Extract<Syntax.DialogueEffect, { kind: 'expert-training' }>
  const admit = (level: number, training: number) =>
    runtime.evaluateOriginalDialogueExpertTraining(
      effect,
      facts({ skillLevels: { 10: level }, skillTraining: { 10: training } }),
    )
  assert.deepEqual(admit(8, 0), { kind: 'expert-training', admitted: false, reason: 'insufficient-skill' })
  assert.deepEqual(admit(9, 0), { kind: 'expert-training', admitted: false, reason: 'not-apprentice' })
  for (const [level, tier] of [
    [9, 1],
    [20, 3],
  ]) {
    const outcome = admit(level, tier)
    assert.deepEqual(outcome, { kind: 'expert-training', admitted: true })
    assert.deepEqual(runtime.resolveOriginalDialogueReply(program, plan.candidate, plan, outcome).continuation, {
      kind: 'target',
      target: { kind: 'dialogue-line', line: 102 },
    })
  }
  for (const outcome of [admit(8, 0), admit(9, 0)]) {
    const refused = runtime.resolveOriginalDialogueReply(program, plan.candidate, plan, outcome)
    assert.equal(refused.candidate.phase, 'refused')
    assert.deepEqual(refused.continuation, {
      kind: 'expert-training-refused',
      reason: 'reason' in outcome && outcome.reason,
      acknowledge: { kind: 'dialogue-line', line: 82 },
    })
    const acknowledged = runtime.acknowledgeOriginalDialogueRefusal(
      program,
      refused.candidate,
      runtime.originalDialogueToken(refused.candidate),
    )
    assert.deepEqual(acknowledged.continuation, { kind: 'target', target: { kind: 'dialogue-line', line: 82 } })
    assert.throws(
      () =>
        runtime.acknowledgeOriginalDialogueRefusal(
          program,
          acknowledged.candidate,
          runtime.originalDialogueToken(acknowledged.candidate),
        ),
      code('STALE_SESSION'),
    )
  }
  assert.throws(
    () => runtime.evaluateOriginalDialogueExpertTraining(effect, facts({ skillLevels: { 10: 8 } })),
    code('INVALID_FACTS', 2, 6),
    'native reads training even when level is insufficient',
  )
  for (const outcome of [
    undefined,
    { kind: 'admitted' },
    { kind: 'expert-training', admitted: 1 },
    { kind: 'expert-training', admitted: false, reason: 'other' },
  ]) {
    assert.throws(
      () =>
        runtime.resolveOriginalDialogueReply(program, plan.candidate, plan, outcome as Runtime.DialogueReplyOutcome),
      code('INVALID_OUTCOME', 2, 6),
    )
  }
})

test('T/H/C host contracts retain source82 and completion cannot auto-enter, redirect or replay', () => {
  for (const [text, action] of [
    ['T:10', 'training'],
    ['H:', 'healing'],
    ['C:', 'story'],
    ['B:', 'barter'],
  ] as const) {
    const program = compile([npc(1), pc(2, '', '', 82, 1, null, text), npc(82), pc(83)])
    const plan = chosen(program, 2),
      resolved = runtime.resolveOriginalDialogueReply(program, plan.candidate, plan)
    assert.deepEqual(resolved.continuation, {
      kind: 'host-action',
      action,
      ...(action === 'training' ? { skillIds: [10] } : {}),
      automaticContinuation: false,
      ordinaryContinuation: { kind: 'dialogue-line', line: 82 },
    })
    assert.equal(resolved.candidate.selectedOption, 2)
    assert.throws(() => runtime.beginOriginalDialogueEntry(program, resolved.candidate, 82), code('STALE_SESSION'))
    const done = runtime.resumeOriginalDialogueHostAction(
      program,
      structuredClone(resolved.candidate),
      runtime.originalDialogueToken(resolved.candidate),
    )
    assert.deepEqual(done.continuation, { kind: 'target', target: { kind: 'dialogue-line', line: 82 } })
    assert.throws(
      () =>
        runtime.resumeOriginalDialogueHostAction(
          program,
          done.candidate,
          runtime.originalDialogueToken(done.candidate),
        ),
      code('STALE_SESSION'),
    )
    assert.throws(
      () =>
        runtime.resumeOriginalDialogueHostAction(
          program,
          { ...resolved.candidate, pending: { kind: 'close' } },
          runtime.originalDialogueToken(resolved.candidate),
        ),
      code('STALE_SESSION', 2),
    )
    assert.equal(runtime.beginOriginalDialogueEntry(program, done.candidate, 82).candidate.visit, 2)
  }
  const program = compile([npc(1), pc(2, '', 'fl82', 82), npc(82), pc(83)])
  const plan = chosen(program, 2),
    speech = runtime.resolveOriginalDialogueReply(program, plan.candidate, plan)
  assert.deepEqual(
    runtime.resumeOriginalDialogueHostAction(program, speech.candidate, runtime.originalDialogueToken(speech.candidate))
      .continuation,
    { kind: 'target', target: { kind: 'close' } },
  )
})

test('entry effects are issued once per visit and response selection reads after-effect facts', () => {
  const program = compile([npc(1, 'lf1 1'), pc(2, 'lf1 1', '', 1)])
  const initial = runtime.createOriginalDialogueSession(program),
    entry = runtime.beginOriginalDialogueEntry(program, initial, 1)
  assert.equal(entry.effects.length, 1)
  assert.equal(initial.phase, 'idle')
  assert.equal(entry.candidate.phase, 'entry-pending')
  const ready = runtime.completeOriginalDialogueEntry(
    program,
    entry.candidate,
    entry.acceptance,
    facts({ dialogueFlags: 2 }),
  )
  assert.deepEqual(ready.candidate.offeredOptions, [2])
  assert.equal(Object.hasOwn(ready.page, 'effects'), false)
  assert.deepEqual(
    runtime.readOriginalDialogueEntry(program, ready.candidate).options.map(r => r.id),
    [2],
  )
  assert.throws(
    () =>
      runtime.completeOriginalDialogueEntry(program, ready.candidate, entry.acceptance, facts({ dialogueFlags: 2 })),
    code('STALE_SESSION'),
  )
  assert.throws(() => runtime.beginOriginalDialogueEntry(program, ready.candidate, 1), code('STALE_SESSION'))
  const reply = runtime.prepareOriginalDialogueReply(
    program,
    ready.candidate,
    runtime.originalDialogueToken(ready.candidate),
    2,
    facts({ dialogueFlags: 2 }),
  )
  const resolved = runtime.resolveOriginalDialogueReply(program, reply.candidate, reply)
  const second = runtime.beginOriginalDialogueEntry(program, resolved.candidate, 1)
  assert.equal(second.candidate.visit, 2)
  assert.equal(second.effects.length, 1)
  assert.throws(
    () =>
      runtime.completeOriginalDialogueEntry(program, second.candidate, entry.acceptance, facts({ dialogueFlags: 2 })),
    code('STALE_SESSION'),
  )
})

test('zero source replies are an explicit generated-fallback boundary, never an invalid ready page', () => {
  const program = compile([npc(1), pc(2, 'ch 20')]),
    entry = runtime.beginOriginalDialogueEntry(program, runtime.createOriginalDialogueSession(program), 1)
  assert.deepEqual(runtime.selectOriginalDialogueResponses(program, 1, facts()), [])
  assert.throws(
    () => runtime.completeOriginalDialogueEntry(program, entry.candidate, entry.acceptance, facts()),
    code('UNSUPPORTED_GENERATED_REPLY', 1, 0),
  )
  assert.equal(entry.candidate.phase, 'entry-pending')
})

test('reply requires a current offered option and rechecks its original conditions', () => {
  const program = compile([npc(1), pc(2, 'ch 9'), pc(3)]),
    { ready } = opened(program)
  assert.throws(
    () =>
      runtime.prepareOriginalDialogueReply(
        program,
        ready.candidate,
        runtime.originalDialogueToken(ready.candidate),
        2,
        facts({ charisma: 8 }),
      ),
    code('STALE_SESSION', 2),
  )
  assert.throws(
    () =>
      runtime.prepareOriginalDialogueReply(
        program,
        ready.candidate,
        runtime.originalDialogueToken(ready.candidate),
        99,
        facts(),
      ),
    code('STALE_SESSION'),
  )
  const reply = runtime.prepareOriginalDialogueReply(
    program,
    ready.candidate,
    runtime.originalDialogueToken(ready.candidate),
    3,
    facts(),
  )
  assert.throws(
    () =>
      runtime.prepareOriginalDialogueReply(
        program,
        reply.candidate,
        runtime.originalDialogueToken(ready.candidate),
        3,
        facts(),
      ),
    code('STALE_SESSION'),
  )
})

test('JO success overrides ordinary continuation; refusal preserves it behind exactly one acknowledgement', () => {
  const program = compile([npc(1), pc(2, '', 'jo 0 30', 20), npc(20), pc(21), npc(30), pc(31)])
  const plan = chosen(program, 2)
  assert.throws(
    () => runtime.resolveOriginalDialogueReply(program, plan.candidate, plan),
    code('INVALID_OUTCOME', 2, 6),
  )
  assert.deepEqual(
    runtime.resolveOriginalDialogueReply(program, plan.candidate, plan, { kind: 'admitted' }).continuation,
    { kind: 'target', target: { kind: 'dialogue-line', line: 30 } },
  )
  const refused = runtime.resolveOriginalDialogueReply(program, plan.candidate, plan, { kind: 'refused', code: 5 })
  assert.deepEqual(refused.continuation, {
    kind: 'admission-refused',
    operation: 'join',
    code: 5,
    acknowledge: { kind: 'dialogue-line', line: 20 },
  })
  assert.throws(() => runtime.beginOriginalDialogueEntry(program, refused.candidate, 30), code('STALE_SESSION'))
  const acknowledged = runtime.acknowledgeOriginalDialogueRefusal(
    program,
    refused.candidate,
    runtime.originalDialogueToken(refused.candidate),
  )
  assert.deepEqual(acknowledged.continuation, { kind: 'target', target: { kind: 'dialogue-line', line: 20 } })
  assert.throws(
    () =>
      runtime.acknowledgeOriginalDialogueRefusal(
        program,
        acknowledged.candidate,
        runtime.originalDialogueToken(refused.candidate),
      ),
    code('STALE_SESSION'),
  )
  assert.throws(
    () =>
      runtime.resolveOriginalDialogueReply(program, plan.candidate, plan, {
        kind: 'refused',
        code: 0,
      } as unknown as Runtime.DialogueAdmissionOutcome),
    code('INVALID_OUTCOME', 2, 6),
  )
})

test('UW and JO1 remain host admission requests; the core never invents permission or mutates facts', () => {
  const program = compile([
    npc(1),
    pc(2, 'wa 1', 'uw 0 30', 20),
    pc(3, '', 'jo 1 30', 20),
    npc(20),
    pc(21),
    npc(30),
    pc(31),
  ])
  const state = facts({ waiting: true }),
    plan = chosen(program, 2, 1, state),
    before = JSON.stringify(state)
  assert.equal(plan.effects[0].kind, 'unwait')
  assert.equal((plan.effects[0] as Extract<Syntax.DialogueEffect, { kind: 'join' | 'unwait' }>).ignoreCapacity, false)
  assert.equal(
    runtime.resolveOriginalDialogueReply(program, plan.candidate, plan, { kind: 'refused', code: 3 }).continuation.kind,
    'admission-refused',
  )
  assert.equal(
    runtime.resolveOriginalDialogueReply(program, plan.candidate, plan, { kind: 'admitted' }).candidate.pending?.kind,
    'dialogue-line',
  )
  assert.equal(JSON.stringify(state), before)
  const bypass = chosen(program, 3)
  assert.equal((bypass.effects[0] as Extract<Syntax.DialogueEffect, { kind: 'join' | 'unwait' }>).ignoreCapacity, true)
  assert.equal(
    runtime.resolveOriginalDialogueReply(program, bypass.candidate, bypass, { kind: 'refused', code: 3 }).continuation
      .kind,
    'admission-refused',
  )
})

test('G/E/K/B are typed requests; FL closes after speech and CE/barter never automatically resume a target', () => {
  const program = compile([
    npc(1, '', 'G:'),
    pc(2, '', '', 0, 1, null, 'E:'),
    pc(3, '', '', 20, 1, null, 'K:'),
    pc(4, '', '', 20, 1, null, 'B:'),
    pc(5, '', 'co, fl 20'),
    pc(6, '', 'ce'),
    npc(20),
    pc(21),
  ])
  assert.deepEqual(
    program.records.slice(0, 4).map(r => r.text.kind === 'macro' && r.text.macro),
    ['G', 'E', 'K', 'B'],
  )
  for (const [id, action] of [
    [4, 'barter'],
    [5, 'float-line'],
    [6, 'npc-sheet'],
  ] as const) {
    const plan = chosen(program, id),
      result = runtime.resolveOriginalDialogueReply(program, plan.candidate, plan)
    assert.equal(result.continuation.kind, 'host-action')
    if (result.continuation.kind !== 'host-action') throw new Error('Expected host action')
    assert.equal(result.continuation.action, action)
    assert.equal(result.continuation.automaticContinuation, false)
    if (result.continuation.action === 'float-line') assert.equal(result.continuation.afterSpeech, 'close')
    assert.equal(result.candidate.phase, 'host-action')
    assert.throws(() => runtime.beginOriginalDialogueEntry(program, result.candidate, 20), code('STALE_SESSION'))
  }
})

test('negative targets stay SCR entry requests while zero closes without executing code', () => {
  const program = compile([npc(1), pc(2, '', 're +20', -11), pc(3)])
  const script = chosen(program, 2),
    external = runtime.resolveOriginalDialogueReply(program, script.candidate, script)
  assert.deepEqual(external.continuation, { kind: 'target', target: { kind: 'script-entry', entryLine: 11 } })
  assert.throws(() => runtime.beginOriginalDialogueEntry(program, external.candidate, 1), code('STALE_SESSION'))
  const close = chosen(program, 3),
    closed = runtime.resolveOriginalDialogueReply(program, close.candidate, close)
  assert.equal(closed.candidate.phase, 'closed')
  assert.equal(closed.candidate.npcLine, null)
  assert.throws(
    () => runtime.resolveOriginalDialogueReply(program, close.candidate, close, { kind: 'admitted' }),
    code('INVALID_OUTCOME', 3),
  )
})

test('program identity, generation, visit and selected option bind reply plans without reference equality', () => {
  const program = compile([npc(1), pc(2, '', 'jo 0 20'), pc(3), npc(20), pc(21)]),
    { ready } = opened(program)
  const join = runtime.prepareOriginalDialogueReply(
    program,
    ready.candidate,
    runtime.originalDialogueToken(ready.candidate),
    2,
    facts(),
  )
  const other = runtime.prepareOriginalDialogueReply(
    program,
    ready.candidate,
    runtime.originalDialogueToken(ready.candidate),
    3,
    facts(),
  )
  assert.throws(
    () => runtime.resolveOriginalDialogueReply(program, other.candidate, join, { kind: 'admitted' }),
    code('STALE_SESSION'),
  )
  const copied = structuredClone(join)
  assert.equal(
    runtime.resolveOriginalDialogueReply(program, structuredClone(join.candidate), copied, { kind: 'admitted' })
      .candidate.pending?.kind,
    'dialogue-line',
  )
  for (const changed of [
    { generation: join.candidate.generation + 1 },
    { visit: 2 },
    { sourceProfile: 'different-profile' },
    { sourceSha256: 'b'.repeat(64) },
  ]) {
    assert.throws(
      () =>
        runtime.resolveOriginalDialogueReply(program, { ...join.candidate, ...changed }, join, { kind: 'admitted' }),
      code('STALE_SESSION'),
    )
  }
  assert.throws(
    () => runtime.resolveOriginalDialogueReply(program, join.candidate, { ...join, effects: [] }, { kind: 'admitted' }),
    code('STALE_SESSION', 2),
  )
  assert.throws(
    () =>
      runtime.resolveOriginalDialogueReply(
        program,
        join.candidate,
        { ...join, ordinaryContinuation: { kind: 'script-entry', entryLine: 99 } },
        { kind: 'admitted' },
      ),
    code('STALE_SESSION', 2),
  )
})

test('malformed document identity and rows fail explicitly without sorting/mutating caller input', () => {
  assert.throws(
    () => syntax.compileOriginalDialogue(document([null as unknown as Syntax.OriginalDialogueInputRecord])),
    code('INVALID_DOCUMENT'),
  )
  assert.throws(() => compile([npc(1), npc(1)]), code('INVALID_DOCUMENT'))
  assert.throws(
    () => syntax.compileOriginalDialogue({ ...document([npc(1)]), sourceProfile: '' }),
    code('INVALID_DOCUMENT'),
  )
  const rows = [npc(20), npc(1)],
    before = structuredClone(rows)
  compile(rows)
  assert.deepEqual(rows, before)
})
