// SPDX-License-Identifier: GPL-3.0-or-later
import type * as Syntax from '../src/server/dialogue/OriginalDialogueSyntax'
import type * as Text from '../src/server/dialogue/OriginalDialogueText'
import type * as Runtime from '../src/server/dialogue/OriginalDialogueRuntime'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let syntax: typeof Syntax, text: typeof Text, runtime: typeof Runtime
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..'),
    result = await build({
      stdin: {
        contents:
          "export * as syntax from './server/dialogue/OriginalDialogueSyntax';export * as text from './server/dialogue/OriginalDialogueText';export * as runtime from './server/dialogue/OriginalDialogueRuntime'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'ordinary-dialogue-macro-tests.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as import('node:module') & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = (Module as typeof Module & { _nodeModulePaths(root: string): string[] })._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  ;({ syntax, text, runtime } = compiled.exports)
})
const source = { offset: 0, line: 1, column: 1 },
  npc = (id: number, value = 'Owned NPC'): Extract<Syntax.OriginalDialogueInputRecord, { kind: 'npc' }> => ({
    kind: 'npc',
    id,
    iq: 0,
    text: value,
    femaleText: value,
    speechIdText: '',
    target: 0,
    effects: '',
    source,
  }),
  pc = (value: string, target = 0, effects = ''): Extract<Syntax.OriginalDialogueInputRecord, { kind: 'pc' }> => ({
    kind: 'pc',
    id: 2,
    iq: 1,
    gender: null,
    text: value,
    target,
    conditions: '',
    effects,
    source,
  })
const compile = (value: string, target = 0, effects = '') =>
  syntax.compileOriginalDialogue({
    format: 'openarcanum-original-dialogue',
    version: 1,
    id: 123,
    sourceEntry: 'owned/ordinary-macros.dlg',
    sourceProfile: 'owned-test-v1',
    sha256: 'b'.repeat(64),
    records: [npc(1), pc(value, target, effects), npc(3)],
  })
const table = (name: string, rows: [number, string][]) => ({
    sourceEntry: 'mes/' + name + '.mes',
    sha256: 'a'.repeat(64),
    entries: rows.map(([id, text]) => ({ id, text })),
  }),
  catalog = (mes: Text.OriginalDialogueTextCatalogDocument['mes']) => ({
    format: 'openarcanum-original-dialogue-text' as const,
    version: 1 as const,
    sourceProfile: 'owned-test-v1',
    mes,
  })
const facts = (changes: Partial<Text.OriginalDialogueTextFacts> = {}): Text.OriginalDialogueTextFacts => ({
  pcGender: 1,
  npcGender: 1,
  pcDumb: false,
  npcDumb: false,
  npcSocialClass: 7,
  pcRace: 0,
  npcRace: 0,
  pcName: 'Owned PC',
  npcName: 'Owned NPC',
  ...changes,
})
const selectionFacts: Runtime.OriginalDialogueFacts = {
  intelligence: 8,
  gender: 1,
  charisma: 8,
  reaction: 50,
  dialogueFlags: 0,
  met: false,
  waiting: false,
  raceIndex: 0,
  areaId: 1,
  pcAndFollowerItemNames: [],
  npcAndSubstituteItemNames: [],
  activeFollowers: [],
}

test('W and N are bare case-insensitive PC macros with located malformed or NPC refusal', () => {
  for (const value of ['W:', 'w:', 'N:', 'n:']) {
    const row = compile(value).records[1]!
    assert.equal(row.text.kind, 'macro')
    assert.equal(row.text.kind === 'macro' && row.text.macro, value[0]!.toUpperCase())
    assert.equal(Object.isFrozen(row.text), true)
  }
  for (const value of ['W:1', 'W: extra', 'N:0', 'N:,'])
    assert.throws(
      () => compile(value),
      (error: any) =>
        error.code === 'UNSUPPORTED_MACRO' && error.diagnostic.recordId === 2 && error.diagnostic.fieldIndex === 1,
    )
  const document = {
    format: 'openarcanum-original-dialogue' as const,
    version: 1 as const,
    id: 123,
    sourceEntry: 'owned/ordinary-macros.dlg',
    sourceProfile: 'owned-test-v1',
    sha256: 'b'.repeat(64),
    records: [npc(1, 'W:')],
  }
  assert.throws(
    () => syntax.compileOriginalDialogue(document),
    (error: any) => error.code === 'UNSUPPORTED_MACRO' && error.diagnostic.recordId === 1,
  )
})

test('W and N select native1800 and100 ranges with inclusive RNG and exact source provenance', () => {
  const resolver = text.createOriginalDialogueTextResolver(
    catalog([
      table('gd_pc2m', [
        [100, 'Owned N0 @pcname@'],
        [101, 'Owned N1 @npcname@'],
        [1800, 'Owned W0'],
        [1801, 'Owned W1'],
      ]),
    ]),
  )
  for (const [macro, start, last, label] of [
    ['N:', 100, 101, 'Owned N1 Owned NPC'],
    ['W:', 1800, 1801, 'Owned W1'],
  ] as const) {
    const row = compile(macro).records[1] as Syntax.DialoguePcRow,
      draws: number[][] = []
    const value = resolver.pc(row, facts(), (min, max) => {
      draws.push([min, max])
      return max
    })
    assert.equal(value.text, label)
    assert.deepEqual(draws, [[0, 1]])
    assert.deepEqual(value.provenance.range, [start, start + 99])
    assert.equal(value.provenance.recordId, last)
    assert.equal(value.provenance.sourceEntry, 'mes/gd_pc2m.mes')
    assert.equal(value.speechId, -1)
    assert.equal(value.closed, false)
    assert.equal(Object.isFrozen(value), true)
  }
})

test('ordinary W and N use NPC directed gender and PC dumbness, without class or PC gender offsets', () => {
  const resolver = text.createOriginalDialogueTextResolver(
    catalog(
      ['gd_pc2m', 'gd_pc2f', 'gd_dumb_pc2m', 'gd_dumb_pc2f'].map(name =>
        table(name, [
          [100, name + ' N'],
          [1800, name + ' W'],
        ]),
      ),
    ),
  )
  for (const macro of ['N:', 'W:'])
    for (const npcGender of [0, 1] as const)
      for (const pcDumb of [false, true])
        for (const pcGender of [0, 1] as const) {
          const expected = 'mes/' + (pcDumb ? 'gd_dumb' : 'gd') + '_pc2' + (npcGender === 1 ? 'm' : 'f') + '.mes',
            draws: number[][] = []
          const value = resolver.pc(
            compile(macro).records[1] as Syntax.DialoguePcRow,
            facts({ npcGender, pcDumb, pcGender, npcSocialClass: 2 }),
            (min, max) => {
              draws.push([min, max])
              return min
            },
          )
          assert.equal(value.provenance.sourceEntry, expected)
          assert.deepEqual(draws, [[0, 0]])
        }
})

test('W and N keep missing or sparse ranges and invalid RNG explicit failures', () => {
  for (const [macro, start] of [
    ['N:', 100],
    ['W:', 1800],
  ] as const) {
    const row = compile(macro).records[1] as Syntax.DialoguePcRow
    let draws = 0
    for (const resolver of [
      text.createOriginalDialogueTextResolver(catalog([])),
      text.createOriginalDialogueTextResolver(
        catalog([
          table('gd_pc2m', [
            [start, 'Owned0'],
            [start + 2, 'Owned2'],
          ]),
        ]),
      ),
    ])
      assert.throws(
        () =>
          resolver.pc(row, facts(), () => {
            draws++
            return 0
          }),
        (error: any) => error.code === 'MISSING_GENERATED_TEXT',
      )
    assert.equal(draws, 0)
    const valid = text.createOriginalDialogueTextResolver(catalog([table('gd_pc2m', [[start, 'Owned']])]))
    for (const choice of [-1, 1, 0.5])
      assert.throws(
        () => valid.pc(row, facts(), () => choice),
        (error: any) => error.code === 'INVALID_TEXT_RANDOM',
      )
  }
})

test('W and N preserve ordinary close dialogue and script continuations and typed effects without a service', () => {
  for (const macro of ['W:', 'N:'])
    for (const [target, expected] of [
      [0, { kind: 'close' }],
      [3, { kind: 'dialogue-line', line: 3 }],
      [-7, { kind: 'script-entry', entryLine: 7 }],
    ] as const) {
      const program = compile(macro, target, 'lf1 1'),
        initial = runtime.createOriginalDialogueSession(program),
        entry = runtime.beginOriginalDialogueEntry(program, initial, 1),
        ready = runtime.completeOriginalDialogueEntry(
          program,
          entry.candidate,
          entry.acceptance,
          selectionFacts,
        ).candidate,
        reply = runtime.prepareOriginalDialogueReply(
          program,
          ready,
          runtime.originalDialogueToken(ready),
          2,
          selectionFacts,
        ),
        result = runtime.resolveOriginalDialogueReply(program, reply.candidate, reply)
      assert.equal(reply.effects.length, 1)
      assert.equal(reply.effects[0]!.kind, 'local-flag')
      assert.deepEqual(result.continuation, { kind: 'target', target: expected })
      assert.equal(result.candidate.phase, target === 0 ? 'closed' : 'continuation')
      assert.equal(result.continuation.kind === 'host-action', false)
    }
})

test('known Doc vocabulary preserves mixed native skills and typed campaign requests without granting writers', () => {
  const program = syntax.compileOriginalDialogue({
      format: 'openarcanum-original-dialogue',
      version: 1,
      id: 123,
      sourceEntry: 'owned/doc-vocabulary.dlg',
      sourceProfile: 'owned-test-v1',
      sha256: 'b'.repeat(64),
      records: [
        npc(1),
        {
          ...pc('T:10,13,10', 0, 're50, re+5, al+15, rp1049, rq2182, tr13 2'),
          conditions: 'tr13 -1, sk13 -3, gv1005 -3',
        },
        npc(3),
      ],
    }),
    row = program.records[1] as Syntax.DialoguePcRow
  assert.equal(row.text.kind, 'macro')
  assert.deepEqual(row.text.kind === 'macro' && row.text.macro === 'T' && row.text.skillIds, [10, 13, 10])
  assert.equal(Object.isFrozen(row.text.kind === 'macro' && row.text.macro === 'T' && row.text.skillIds), true)
  assert.deepEqual(
    row.conditions.map(value => value.kind),
    ['skill-training', 'skill-level', 'global-variable'],
  )
  assert.deepEqual(
    row.effects.map(value => value.kind),
    [
      'set-reaction',
      'reaction-delta',
      'alignment-delta',
      'reputation-change',
      'mark-quest-rumor',
      'set-skill-training',
    ],
  )
  assert.equal(row.effects[0]!.kind === 'set-reaction' && row.effects[0]!.value, 50)
  assert.equal(row.effects[2]!.kind === 'alignment-delta' && row.effects[2]!.delta, 15)
  assert.equal(row.effects[3]!.kind === 'reputation-change' && row.effects[3]!.reputationId, 1049)
  assert.equal(row.effects[4]!.kind === 'mark-quest-rumor' && row.effects[4]!.rumorId, 2182)
  for (const value of ['T:16', 'T:-1', 'T:10,,13', 'T:10,', 'T:10 trailing', 'T:' + Array(101).fill(13).join(',')])
    assert.throws(
      () => compile(value),
      error => error instanceof syntax.OriginalDialogueRuntimeError,
    )
  const full = compile('T:' + Array(100).fill(13).join(',')).records[1]!.text
  assert.equal(full.kind === 'macro' && full.macro === 'T' && full.skillIds.length, 100)
})

test('technical skill and signed GV conditions require real own facts and preserve lazy native order', () => {
  const conditions = syntax.compileOriginalDialogue({
    format: 'openarcanum-original-dialogue',
    version: 1,
    id: 123,
    sourceEntry: 'owned/doc-gates.dlg',
    sourceProfile: 'owned-test-v1',
    sha256: 'b'.repeat(64),
    records: [npc(1), { ...pc('Owned'), conditions: 'tr13 -1, sk13 -3, gv1005 -3' }],
  }).records[1] as Syntax.DialoguePcRow
  const good = { ...selectionFacts, skillTraining: { 13: 0 }, skillLevels: { 13: 0 }, globalVariables: { 1005: -3 } }
  assert.equal(runtime.evaluateOriginalDialogueConditions(conditions.conditions, good), true)
  assert.equal(
    runtime.evaluateOriginalDialogueConditions(conditions.conditions, { ...good, globalVariables: { 1005: 3 } }),
    false,
  )
  for (const changes of [
    { skillTraining: {} },
    { skillLevels: {} },
    { globalVariables: {} },
    { globalVariables: Object.create({ 1005: -3 }) },
  ])
    assert.throws(
      () => runtime.evaluateOriginalDialogueConditions(conditions.conditions, { ...good, ...changes }),
      (error: any) => error.code === 'INVALID_FACTS',
    )
  let calls = 0
  assert.equal(
    runtime.evaluateOriginalDialogueConditions(conditions.conditions, {
      ...good,
      skillTraining: { 13: 2 },
      readGlobalVariable: () => {
        calls++
        return -3
      },
    }),
    false,
  )
  assert.equal(calls, 0)
  assert.equal(
    runtime.evaluateOriginalDialogueConditions(conditions.conditions, {
      ...good,
      readGlobalVariable: () => {
        calls++
        return -3
      },
    }),
    true,
  )
  assert.equal(calls, 1)
  assert.throws(
    () =>
      runtime.evaluateOriginalDialogueConditions(conditions.conditions, {
        ...good,
        readGlobalVariable: (() => Promise.resolve(-3)) as unknown as (id: number) => number,
      }),
    (error: any) => error.code === 'INVALID_FACTS',
  )
})

test('technical ET uses native threshold and tier facts while retaining a separate writer boundary', () => {
  const program = syntax.compileOriginalDialogue({
      format: 'openarcanum-original-dialogue',
      version: 1,
      id: 123,
      sourceEntry: 'owned/doc-et.dlg',
      sourceProfile: 'owned-test-v1',
      sha256: 'b'.repeat(64),
      records: [npc(1), pc('Owned', 3, 'et13 3'), npc(3)],
    }),
    effect = program.records[1]!.effects[0]!
  assert.equal(effect.kind, 'expert-training')
  if (effect.kind !== 'expert-training') throw Error('owned ET fixture')
  assert.deepEqual(
    runtime.evaluateOriginalDialogueExpertTraining(effect, {
      ...selectionFacts,
      skillLevels: { 13: 8 },
      skillTraining: { 13: 3 },
    }),
    { kind: 'expert-training', admitted: false, reason: 'insufficient-skill' },
  )
  assert.deepEqual(
    runtime.evaluateOriginalDialogueExpertTraining(effect, {
      ...selectionFacts,
      skillLevels: { 13: 9 },
      skillTraining: { 13: 0 },
    }),
    { kind: 'expert-training', admitted: false, reason: 'not-apprentice' },
  )
  assert.deepEqual(
    runtime.evaluateOriginalDialogueExpertTraining(effect, {
      ...selectionFacts,
      skillLevels: { 13: 9 },
      skillTraining: { 13: 1 },
    }),
    { kind: 'expert-training', admitted: true },
  )
  assert.throws(
    () => runtime.evaluateOriginalDialogueExpertTraining(effect, selectionFacts),
    (error: any) => error.code === 'INVALID_FACTS',
  )
})

test('native FL followed by post-loop CO preserves typed order while other continuation tails remain refused', () => {
  const program = syntax.compileOriginalDialogue({
      format: 'openarcanum-original-dialogue',
      version: 1,
      id: 123,
      sourceEntry: 'owned/doc-float-combat.dlg',
      sourceProfile: 'owned-test-v1',
      sha256: 'b'.repeat(64),
      records: [npc(1), pc('Owned', 0, 'lv, fl3, co'), npc(3)],
    }),
    row = program.records[1] as Syntax.DialoguePcRow
  assert.deepEqual(
    row.effects.map(effect => effect.kind),
    ['dismiss', 'float-line', 'combat'],
  )
  const entry = runtime.beginOriginalDialogueEntry(program, runtime.createOriginalDialogueSession(program), 1),
    ready = runtime.completeOriginalDialogueEntry(program, entry.candidate, entry.acceptance, selectionFacts).candidate,
    reply = runtime.prepareOriginalDialogueReply(
      program,
      ready,
      runtime.originalDialogueToken(ready),
      2,
      selectionFacts,
    ),
    resolved = runtime.resolveOriginalDialogueReply(program, reply.candidate, reply)
  assert.equal(resolved.continuation.kind, 'host-action')
  assert.equal(resolved.continuation.kind === 'host-action' && resolved.continuation.action, 'float-line')
  assert.equal(reply.effects.at(-1)!.kind, 'combat')
  for (const effects of ['fl3, lf1 1', 'fl3, fl3', 'et10 3, co'])
    assert.throws(
      () =>
        syntax.compileOriginalDialogue({
          format: 'openarcanum-original-dialogue',
          version: 1,
          id: 123,
          sourceEntry: 'owned/doc-controls.dlg',
          sourceProfile: 'owned-test-v1',
          sha256: 'b'.repeat(64),
          records: [npc(1), pc('Owned', 0, effects), npc(3)],
        }),
      (error: any) => error.code === 'UNSUPPORTED_ARGUMENT',
    )
})
