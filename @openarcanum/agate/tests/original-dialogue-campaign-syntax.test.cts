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
      sourcefile: 'original-dialogue-campaign-syntax-tests.ts',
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
const source = (id: number) => ({ offset: id * 40, line: id + 1, column: 1 })
function npc(id: number, effects = ''): Syntax.OriginalDialogueInputRecord {
  return {
    kind: 'npc',
    id,
    iq: 0,
    text: 'Owned speaker',
    femaleText: '',
    speechIdText: '',
    effects,
    target: 0,
    source: source(id),
  }
}
function pc(id: number, conditions = '', effects = '', target = 0): Syntax.OriginalDialogueInputRecord {
  return {
    kind: 'pc',
    id,
    iq: 5,
    gender: null,
    text: 'Owned response',
    conditions,
    effects,
    target,
    source: source(id),
  }
}
function compile(records: readonly Syntax.OriginalDialogueInputRecord[]) {
  return syntax.compileOriginalDialogue({
    format: 'openarcanum-original-dialogue',
    version: 1,
    id: 1041,
    sourceEntry: 'owned/campaign-dialogue.dlg',
    sourceProfile: 'owned-campaign-syntax-v1',
    sha256: 'b'.repeat(64),
    records,
  })
}
function facts(changes: Partial<Runtime.OriginalDialogueFacts> = {}): Runtime.OriginalDialogueFacts {
  return {
    intelligence: 8,
    gender: 1,
    charisma: 8,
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
function failure(code: Syntax.DialogueErrorCode, row: number, field: number, offset?: number) {
  return (error: unknown): boolean => {
    assert.ok(error instanceof syntax.OriginalDialogueRuntimeError)
    assert.equal(error.code, code)
    assert.equal(error.diagnostic?.recordId, row)
    assert.equal(error.diagnostic?.fieldIndex, field)
    if (offset !== undefined) assert.equal(error.diagnostic?.fieldOffset, offset)
    return true
  }
}
const selected = (program: Syntax.OriginalDialogueProgram, changes: Partial<Runtime.OriginalDialogueFacts> = {}) =>
  runtime
    .selectOriginalDialogueResponses(program, 1, facts(changes))
    .map(row => row.id)
    .join(',')

test('campaign vocabulary preserves complete source order, reward identity, byte counter and argument-free FP', () => {
  // Native415BA0 XP calls4C53C0 before5F110; FP reads/writes stat20 +1.
  // The core emits typed effects for the authority, never a literal XP grant.
  const program = compile([
    npc(1, 'gf2363 1, lc1 0, xp1, fp'),
    pc(2, 'ps4, gf1014 0, lc1 0', 'gf2121 1, lc1 1, in-4402', -3),
    npc(50, 'mm1, ru2186, fp, lf8 1'),
    pc(51),
  ])
  assert.equal(program.records.length, 4)
  assert.equal(
    program.records[0].effects.map(effect => effect.kind).join(','),
    'set-global-flag,local-counter,award-experience,grant-fate-point',
  )
  const xp = program.records[0].effects[2]
  assert.equal(xp.kind === 'award-experience' && xp.experienceId, 1)
  assert.equal(Object.hasOwn(xp, 'amount'), false)
  const option = program.records[1] as Syntax.DialoguePcRow
  assert.equal(option.conditions.map(value => value.kind).join(','), 'skill-level,global-flag,local-counter')
  assert.equal(option.conditions[0].kind === 'skill-level' && option.conditions[0].skillId, 11)
  assert.equal(option.effects.map(effect => effect.kind).join(','), 'set-global-flag,local-counter,transfer-item-name')
  assert.equal(option.target.kind, 'script-entry')
  assert.equal(option.target.kind === 'script-entry' && option.target.entryLine, 3)
  assert.equal(Object.isFrozen(program.records[0].effects[2]), true)
  assert.equal(Object.isFrozen(option.conditions[1].diagnostic), true)
  assert.equal(
    program.records[2].effects.map(effect => effect.kind).join(','),
    'mark-area-known,learn-rumor,grant-fate-point,local-flag',
  )
})

test('HA uses effective Haggle9 with inclusive signed thresholds and original compound gates', () => {
  const program = compile([npc(1), pc(2, 'ha7'), pc(3, 'ha6, ha-6'), pc(4, 'ha-5'), pc(5, 'ha0')])
  const gate = (program.records[1] as Syntax.DialoguePcRow).conditions[0]
  assert.equal(gate.kind === 'skill-level' && gate.skillId, 9)
  assert.equal(selected(program, { skillLevels: { 9: 7, 11: 0 }, skillTraining: { 9: 0 } }), '2,5')
  assert.equal(selected(program, { skillLevels: { 9: 6 }, skillTraining: { 9: 3 } }), '3,5')
  assert.equal(selected(program, { skillLevels: { 9: 5 } }), '4,5')
  assert.equal(selected(program, { skillLevels: { 9: 0 } }), '4,5')
  for (const changes of [
    {},
    { skillLevels: { 11: 20 } },
    { skillLevels: Object.create({ 9: 7 }) },
    { skillLevels: { 9: 21 } },
  ]) {
    assert.throws(() => selected(program, changes), failure('INVALID_FACTS', 2, 4))
  }
  for (const expression of ['ha21', 'ha-21', 'ha', 'ha1 2', 'ha1.5']) {
    assert.throws(
      () => compile([npc(1), pc(2, expression)]),
      (error: unknown) => {
        assert.ok(error instanceof syntax.OriginalDialogueRuntimeError)
        assert.equal(error.diagnostic?.recordId, 2)
        assert.equal(error.diagnostic?.fieldIndex, 4)
        return true
      },
    )
  }
})

test('PS uses effective Persuasion11 with inclusive signed thresholds, independent of training tier', () => {
  // Native4150D0 case0 uses4C5EB0(skill11), not4C60C0 training.
  const program = compile([npc(1), pc(2, 'ps4'), pc(3, 'ps-3'), pc(4, 'ps0')])
  assert.equal(selected(program, { skillLevels: { 11: 4 }, skillTraining: { 11: 0 } }), '2,4')
  assert.equal(selected(program, { skillLevels: { 11: 3 }, skillTraining: { 11: 3 } }), '3,4')
  assert.equal(selected(program, { skillLevels: { 11: 0 } }), '3,4')
  for (const changes of [
    {},
    { skillLevels: { 10: 20 } },
    { skillLevels: Object.create({ 11: 4 }) },
    { skillLevels: { 11: 21 } },
  ]) {
    assert.throws(() => selected(program, changes), failure('INVALID_FACTS', 2, 4))
  }
})

test('GF and LC require actual own candidate values and keep unused capabilities optional', () => {
  const program = compile([npc(1), pc(2, 'gf1014 0, lc1 0'), pc(3, 'gf1014 1, lc1 255')])
  assert.equal(selected(program, { globalFlags: { 1014: 0 }, dialogueCounters: [3, 0, 7, 9] }), '2')
  assert.equal(selected(program, { globalFlags: { 1014: 1 }, dialogueCounters: [3, 255, 7, 9] }), '3')
  for (const globalFlags of [undefined, {}, Object.create({ 1014: 0 }), { 1014: 2 }, { 1014: NaN }]) {
    assert.throws(
      () => selected(program, { globalFlags } as Partial<Runtime.OriginalDialogueFacts>),
      failure('INVALID_FACTS', 2, 4),
    )
  }
  const sparse = Array(4)
  sparse[1] = 0
  for (const dialogueCounters of [undefined, [0, 0, 0], [0, 0, 0, 256], [0, 0, NaN, 0], sparse]) {
    assert.throws(
      () =>
        selected(program, {
          globalFlags: { 1014: 0 },
          dialogueCounters,
        } as unknown as Partial<Runtime.OriginalDialogueFacts>),
      failure('INVALID_FACTS', 2, 4, 10),
    )
  }
  assert.equal(selected(compile([npc(1), pc(2)])), '2')
})

test('lazy GF reader uses current draft on selection and acceptance, with no invalid-result table fallback', () => {
  const program = compile([npc(1), pc(2, 'gf1014 0'), pc(3, 'gf1014 1')]),
    calls: number[] = []
  let flag: 0 | 1 = 0
  const state = facts({
    globalFlags: { 1014: 1 },
    readGlobalFlag: id => {
      calls.push(id)
      return flag
    },
  })
  const entry = runtime.beginOriginalDialogueEntry(program, runtime.createOriginalDialogueSession(program), 1)
  const ready = runtime.completeOriginalDialogueEntry(program, entry.candidate, entry.acceptance, state)
  assert.equal(ready.page.options.map(row => row.id).join(','), '2')
  assert.equal(calls.join(','), '1014,1014')
  flag = 1
  assert.throws(
    () =>
      runtime.prepareOriginalDialogueReply(
        program,
        ready.candidate,
        runtime.originalDialogueToken(ready.candidate),
        2,
        state,
      ),
    failure('STALE_SESSION', 2, 0),
  )
  for (const reader of [
    true,
    () => true,
    () => 2,
    () => undefined,
    () => Promise.resolve(0),
    () => Promise.reject(Error('owned rejected reader')),
  ]) {
    assert.throws(
      () =>
        selected(program, {
          globalFlags: { 1014: 0 },
          readGlobalFlag: reader,
        } as Partial<Runtime.OriginalDialogueFacts>),
      failure('INVALID_FACTS', 2, 4),
    )
  }
})

test('LC and PS are revalidated before accepting an offered option', () => {
  const program = compile([npc(1), pc(2, 'ps4, lc1 0')]),
    initial = facts({ skillLevels: { 11: 4 }, dialogueCounters: [0, 0, 0, 0] })
  const entry = runtime.beginOriginalDialogueEntry(program, runtime.createOriginalDialogueSession(program), 1)
  const ready = runtime.completeOriginalDialogueEntry(program, entry.candidate, entry.acceptance, initial)
  for (const changes of [{ skillLevels: { 11: 3 } }, { dialogueCounters: [0, 1, 0, 0] as const }]) {
    assert.throws(
      () =>
        runtime.prepareOriginalDialogueReply(
          program,
          ready.candidate,
          runtime.originalDialogueToken(ready.candidate),
          2,
          { ...initial, ...changes },
        ),
      failure('STALE_SESSION', 2, 0),
    )
  }
})

test('IN/NI native callback is lazy, signed and authoritative over legacy inventory arrays', () => {
  const program = compile([npc(1), pc(2, 'gf1014 1, in4402'), pc(3, 'in-4402, ni4409'), pc(4, 'ni-4409')]),
    calls: number[] = []
  const result = selected(program, {
    globalFlags: { 1014: 0 },
    pcAndFollowerItemNames: [4409],
    npcAndSubstituteItemNames: [],
    inventoryHasName: name => {
      calls.push(name)
      return name === -4402
    },
  })
  assert.equal(result, '3,4')
  assert.equal(calls.join(','), '-4402,4409,-4409', 'earlier false GF never reads inventory')
  const legacy = compile([npc(1), pc(2, 'in4402, ni-4409')])
  assert.equal(selected(legacy, { pcAndFollowerItemNames: [4402] }), '2')
})

test('IN/NI callback rejects asynchronous or invalid results and rechecks candidate inventory on reply', () => {
  const program = compile([npc(1), pc(2, 'in-4402')])
  for (const lookup of [
    0,
    () => 1,
    () => undefined,
    () => null,
    () => Promise.resolve(true),
    () => Promise.reject(Error('owned rejected lookup')),
  ]) {
    assert.throws(
      () =>
        selected(program, {
          npcAndSubstituteItemNames: [4402],
          inventoryHasName: lookup,
        } as Partial<Runtime.OriginalDialogueFacts>),
      failure('INVALID_FACTS', 2, 4),
    )
  }
  let held = true
  const state = facts({ inventoryHasName: name => name === -4402 && held })
  const entry = runtime.beginOriginalDialogueEntry(program, runtime.createOriginalDialogueSession(program), 1)
  const ready = runtime.completeOriginalDialogueEntry(program, entry.candidate, entry.acceptance, state)
  held = false
  assert.throws(
    () =>
      runtime.prepareOriginalDialogueReply(
        program,
        ready.candidate,
        runtime.originalDialogueToken(ready.candidate),
        2,
        state,
      ),
    failure('STALE_SESSION', 2, 0),
  )
})

test('strict campaign syntax rejects malformed operands and unreviewed bounds on every record', () => {
  for (const expression of [
    'ps21',
    'ps-21',
    'ps4 1',
    'gf-1 0',
    'gf65536 1',
    'gf1014 2',
    'gf1014',
    'lc4 0',
    'lc-1 0',
    'lc1 -1',
    'lc1 256',
    'lc1',
  ]) {
    assert.throws(
      () => compile([npc(1), pc(2, expression)]),
      (error: unknown) => {
        assert.ok(error instanceof syntax.OriginalDialogueRuntimeError)
        assert.equal(error.diagnostic?.recordId, 2)
        assert.equal(error.diagnostic?.fieldIndex, 4)
        return true
      },
    )
  }
  for (const expression of ['gf65536 0', 'gf1 2', 'lc4 0', 'lc1 256', 'xp-1', 'xp', 'xp1 2', 'fp1']) {
    assert.throws(
      () => compile([npc(1), pc(2, '', expression)]),
      (error: unknown) => {
        assert.ok(error instanceof syntax.OriginalDialogueRuntimeError)
        assert.equal(error.diagnostic?.recordId, 2)
        assert.equal(error.diagnostic?.fieldIndex, 6)
        return true
      },
    )
  }
  // Compiling a usable first page cannot hide an unsupported later branch.
  assert.throws(() => compile([npc(1), pc(2), npc(900, 'gf1 1, zz')]), failure('UNSUPPORTED_TOKEN', 900, 6, 7))
  const edges = compile([npc(1, 'gf0 0, gf65535 1, lc0 0, lc3 255, xp0, fp'), pc(2, 'ps20, ps-20')])
  assert.equal(edges.records[0].effects.length, 6)
  assert.equal(selected(edges, { skillLevels: { 11: 20 } }), '2')
})

test('entry and reply plans expose ordered campaign effects without running missing world services', () => {
  const program = compile([npc(1, 'gf2363 1, xp1, fp'), pc(2, '', 'lc1 1, gf1015 1, in-4402', -3)])
  const entry = runtime.beginOriginalDialogueEntry(program, runtime.createOriginalDialogueSession(program), 1)
  assert.equal(entry.effects.map(effect => effect.kind).join(','), 'set-global-flag,award-experience,grant-fate-point')
  const ready = runtime.completeOriginalDialogueEntry(program, entry.candidate, entry.acceptance, facts())
  const reply = runtime.prepareOriginalDialogueReply(
    program,
    ready.candidate,
    runtime.originalDialogueToken(ready.candidate),
    2,
    facts(),
  )
  assert.equal(reply.effects.map(effect => effect.kind).join(','), 'local-counter,set-global-flag,transfer-item-name')
  const result = runtime.resolveOriginalDialogueReply(program, reply.candidate, reply)
  assert.equal(result.continuation.kind, 'target')
  assert.equal(result.continuation.kind === 'target' && result.continuation.target.kind, 'script-entry')
  assert.equal(
    result.continuation.kind === 'target' &&
      result.continuation.target.kind === 'script-entry' &&
      result.continuation.target.entryLine,
    3,
  )
})
