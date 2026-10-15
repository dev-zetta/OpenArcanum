// SPDX-License-Identifier: GPL-3.0-or-later
import type * as Text from '../dist-types/server/dialogue/OriginalDialogueText'
import type * as Syntax from '../dist-types/server/dialogue/OriginalDialogueSyntax'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: typeof Text, syntax: typeof Syntax
before(async () => {
  const { build } = await import('esbuild'), root = path.resolve(__dirname, '../../..')
  const output = await build({ stdin: { contents: "export * as api from './server/dialogue/OriginalDialogueText.ts'; export * as syntax from './server/dialogue/OriginalDialogueSyntax.ts';", resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'original-dialogue-text-tests.ts' }, bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false })
  const compiled = new Module(__filename + '.bundle.cjs', module) as import('node:module') & { _compile(source: string, filename: string): void }
  compiled.filename = __filename + '.bundle.cjs'; compiled.paths = (Module as typeof Module & { _nodeModulePaths(root: string): string[] })._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  ;({ api, syntax } = compiled.exports)
})
const document = (mes: Text.OriginalDialogueTextCatalogDocument['mes'] = []): Text.OriginalDialogueTextCatalogDocument => ({ format: 'openarcanum-original-dialogue-text', version: 1, sourceProfile: 'owned-test-v1', mes })
const table = (name: string, entries: [number, string][]) => ({ sourceEntry: `mes/${name}.mes`, sha256: 'a'.repeat(64), entries: entries.map(([id, text]) => ({ id, text })) })
const facts = (changes: Partial<Text.OriginalDialogueGreetingFacts> = {}): Text.OriginalDialogueGreetingFacts => ({ pcGender: 1, npcGender: 1, pcDumb: false, npcDumb: false, npcSocialClass: 7, pcRace: 0, npcRace: 5,
  npcDead: false, npcSurrendered: false, pcBadAssociates: false, pcSpellFlags: 0, pcCurrentAid: 0x28002000, reaction: 43, metBefore: false, reputation: 'none', ...changes })
const source = { offset: 0, line: 1, column: 1 }
const npc = (id: number, value = 'Owned man', femaleText = 'Owned woman', speechIdText = ''): Syntax.OriginalDialogueInputRecord => ({ kind: 'npc', id, text: value, femaleText, speechIdText, effects: '', target: 0, iq: 0, source })
const pc = (id: number, value: string): Syntax.OriginalDialogueInputRecord => ({ kind: 'pc', id, text: value, gender: null, conditions: '', effects: '', target: 0, iq: 1, source })
const program = (rows: Syntax.OriginalDialogueInputRecord[], id = 123) => syntax.compileOriginalDialogue({ format: 'openarcanum-original-dialogue', version: 1, id, sourceEntry: 'owned/00123test.dlg', sourceProfile: 'owned-test-v1', sha256: 'b'.repeat(64), records: rows })
const rejectRandom = (): never => { throw new Error('This original override should not draw RNG') }
const code = (expected: Text.OriginalDialogueTextErrorCode) => (error: unknown): boolean => error instanceof api.OriginalDialogueTextError && error.code === expected

test('source CURRENT_AID accessor distinguishes Critter, Monster and Unique families without inventory guesses', () => {
  assert.equal(api.originalDialogueArmorType(0x28002000), 0)
  assert.equal(api.originalDialogueArmorType(0x28702000), 7)
  assert.equal(api.originalDialogueArmorType(0x20f00000), 15)
  assert.equal(api.originalDialogueArmorType(0xc0f00000), 7)
  assert.equal(api.originalDialogueArmorType(0xd0f00000), 0)
  assert.throws(() => api.originalDialogueArmorType(-1), code('INVALID_TEXT_FACTS'))
})

test('actual underwear branch precedes reaction/reputation and uses live override10015 without RNG', () => {
  const resolver = api.createOriginalDialogueTextResolver(document()), overrides = program([npc(10015, 'Owned naked greeting', 'Owned female naked', '9')], 2102)
  const result = resolver.greeting(facts({ reaction: -100, reputation: 'unsupported' }), overrides, rejectRandom)
  assert.equal(result.text, 'Owned naked greeting'); assert.equal(result.provenance.branch, 'underwear'); assert.equal(result.provenance.recordId, 10015)
  assert.equal(result.speechId, (2102 << 16) | 9); assert.equal(result.closed, false)
  assert.equal(resolver.greeting(facts({ pcGender: 0 }), overrides, rejectRandom).text, 'Owned female naked')
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result.provenance))
})

test('clothed greeting consumes reputation RNG then selects actual reaction/met branch and source override', () => {
  const resolver = api.createOriginalDialogueTextResolver(document()), overrides = program([npc(10009), npc(10012), npc(10007), npc(11001)], 2102)
  for (const [reaction, metBefore, recordId] of [[43, false, 10009], [43, true, 10012], [101, false, 10007], [40, false, 11001]] as const) {
    const draws: number[][] = []
    const result = resolver.greeting(facts({ pcCurrentAid: 0x28102000, reaction, metBefore }), overrides, (min, max) => { draws.push([min, max]); return max })
    assert.equal(result.provenance.recordId, recordId); assert.deepEqual(draws, [[1, 100]])
  }
  assert.throws(() => resolver.greeting(facts({ pcCurrentAid: 0x28102000, reputation: 'unsupported' }), overrides, rejectRandom), code('UNSUPPORTED_GREETING'))
})

test('greeting special-state priority and wizard close decision follow the original branches', () => {
  const resolver = api.createOriginalDialogueTextResolver(document()), overrides = program([npc(10017), npc(10021), npc(10018), npc(10019), npc(11005), npc(10016), npc(12014)], 2102)
  const selected = (changes: Partial<Text.OriginalDialogueGreetingFacts>) => resolver.greeting(facts(changes), overrides, rejectRandom)
  assert.equal(selected({ npcDead: true, npcSurrendered: true }).provenance.recordId, 12014)
  assert.equal(selected({ pcBadAssociates: true, pcSpellFlags: 0xa003d }).provenance.recordId, 10017)
  assert.equal(selected({ pcSpellFlags: 1 }).provenance.recordId, 10021)
  assert.equal(selected({ pcSpellFlags: 0x3c }).provenance.recordId, 10018)
  assert.equal(selected({ pcSpellFlags: 0x20000 }).provenance.recordId, 10019)
  assert.equal(selected({ pcSpellFlags: 0x80000 }).provenance.recordId, 11005)
  assert.equal(selected({ pcCurrentAid: 0x28702000 }).provenance.recordId, 10016)
  assert.equal(selected({ pcSpellFlags: 1 }).closed, true)
  assert.equal(selected({ pcSpellFlags: 1, npcSocialClass: 2 }).closed, false)
  assert.throws(() => selected({ npcSurrendered: true }), code('UNSUPPORTED_GREETING'))
})

test('class/race MES offsets, directed genders and dumb variants use original namespaces', () => {
  const resolver = api.createOriginalDialogueTextResolver(document([
    table('gd_cls_f2m', [[16350, 'Owned class7']]), table('gd_cls_dumb_f2m', [[16000, 'Owned dumb class']]),
    table('gd_rce_f2m', [[2050, 'Owned different race']]), table('gd_rce_f2f', [[2000, 'Owned same race']]), table('gd_rce_dumb_f2m', [[2000, 'Owned dumb race']]),
  ]))
  assert.equal(resolver.greeting(facts({ npcGender: 0 }), null, () => 0).text, 'Owned class7')
  assert.equal(resolver.greeting(facts({ npcGender: 0, npcDumb: true }), null, () => 0).text, 'Owned dumb class')
  const clothed = { npcGender: 0 as const, pcCurrentAid: 0x28102000, reaction: 40 }
  const random = (min: number) => min
  assert.equal(resolver.greeting(facts(clothed), null, random).text, 'Owned different race')
  assert.equal(resolver.greeting(facts({ ...clothed, pcGender: 0, npcRace: 0 }), null, random).text, 'Owned same race')
  assert.equal(resolver.greeting(facts({ ...clothed, npcDumb: true }), null, random).text, 'Owned dumb race')
})

test('PC E/K, empty-response close and refusal acknowledgement use independent original ranges', () => {
  const resolver = api.createOriginalDialogueTextResolver(document([table('gd_pc2m', [[400, 'Owned exit0'], [401, 'Owned exit1'], [600, 'Owned ack'], [1500, 'Owned return']])]))
  const rows = program([npc(1), pc(2, 'E:'), pc(3, 'K:')]).records
  assert.equal(resolver.pc(rows[1] as Syntax.DialoguePcRow, facts(), (_min, max) => max).text, 'Owned exit1')
  assert.equal(resolver.pc(rows[2] as Syntax.DialoguePcRow, facts(), () => 0).text, 'Owned return')
  assert.equal(resolver.generatedPc('close', facts(), () => 0).provenance.range?.[0], 400)
  assert.equal(resolver.generatedPc('acknowledge', facts(), () => 0).text, 'Owned ack')
})

test('PC generated gender depends on NPC and dumbness depends on PC, including retained-leader barter text', () => {
  const resolver = api.createOriginalDialogueTextResolver(document([table('gd_pc2f', [[400, 'Owned to female']]), table('gd_dumb_pc2m', [[400, 'Owned dumb PC']]), table('gd_pc2m', [[300, 'Owned trade'], [1600, 'Owned companion gear']])]))
  assert.equal(resolver.generatedPc('close', facts({ npcGender: 0 }), () => 0).text, 'Owned to female')
  assert.equal(resolver.generatedPc('close', facts({ pcDumb: true, npcDumb: false }), () => 0).text, 'Owned dumb PC')
  const row = program([npc(1), pc(2, 'B:')]).records[1] as Syntax.DialoguePcRow
  assert.throws(() => resolver.pc(row, facts(), () => 0), code('INVALID_TEXT_FACTS'))
  assert.equal(resolver.pc(row, facts(), () => 0, { following: false }).text, 'Owned trade')
  assert.equal(resolver.pc(row, facts(), () => 0, { following: true }).text, 'Owned companion gear')
})

test('JO/UW refusal keeps numeric source reasons and capacity override12026 with no random draw', () => {
  const resolver = api.createOriginalDialogueTextResolver(document()), overrides = program([npc(12015), npc(12016), npc(12017), npc(12025), npc(12026, 'Owned capacity', 'Owned capacity female'), npc(12027), npc(12028)], 2102)
  for (const [code, row] of [[1, 12015], [2, 12016], [3, 12017], [4, 12025], [5, 12026], [6, 12027], [7, 12028]] as const) assert.equal(resolver.refusal(code, facts(), overrides, rejectRandom).provenance.recordId, row)
  assert.equal(resolver.refusal(5, facts({ pcGender: 0 }), overrides, rejectRandom).text, 'Owned capacity female')
  assert.throws(() => resolver.refusal(0 as 1, facts(), overrides, rejectRandom), code('UNSUPPORTED_TEXT'))
})

test('literal/MES substitutions use examined names, while source overrides are copied verbatim', () => {
  const resolver = api.createOriginalDialogueTextResolver(document([table('gd_pc2m', [[400, 'Owned @PCNAME@ to @npcname@']])]))
  const names = facts({ pcName: 'Test player', npcName: 'Test speaker' })
  assert.equal(resolver.generatedPc('close', names, () => 0).text, 'Owned Test player to Test speaker')
  const rows = program([npc(1, 'Owned @pcname@', 'Owned female @pcname@', ' 17xyz'), pc(2, 'Owned @npcname@')], 123).records
  assert.equal(resolver.npc(rows[0] as Syntax.DialogueNpcRow, names, null, rejectRandom).speechId, (123 << 16) | 17)
  const whitespaceSpeech = program([npc(1, 'Owned no speech', 'Owned no speech female', ' \t\r\n')], 123).records[0] as Syntax.DialogueNpcRow
  assert.equal(resolver.npc(whitespaceSpeech, names, null, rejectRandom).speechId, -1, 'native entry_copy normalizes whitespace speech to NULL')
  assert.equal(resolver.npc(rows[0] as Syntax.DialogueNpcRow, { ...names, pcGender: 0 }, null, rejectRandom).text, 'Owned female Test player')
  assert.equal(resolver.pc(rows[1] as Syntax.DialoguePcRow, names, rejectRandom).text, 'Owned Test speaker')
  const overrides = program([npc(10015, 'Owned @pcname@')], 2102)
  assert.equal(resolver.greeting(names, overrides, rejectRandom).text, 'Owned @pcname@')
  assert.throws(() => resolver.generatedPc('close', facts(), () => 0), code('UNSUPPORTED_TEXT'))
  const malformed = program([npc(1, 'Owned @pcname')]).records[0] as Syntax.DialogueNpcRow
  assert.throws(() => resolver.npc(malformed, names, null, rejectRandom), code('UNSUPPORTED_TEXT'))
})

test('missing and sparse source ranges fail explicitly; RNG must honor inclusive bounds', () => {
  assert.throws(() => api.createOriginalDialogueTextResolver(document()).generatedPc('close', facts(), () => 0), code('MISSING_GENERATED_TEXT'))
  const sparse = api.createOriginalDialogueTextResolver(document([table('gd_pc2m', [[400, 'Owned0'], [402, 'Owned2']])]))
  assert.throws(() => sparse.generatedPc('close', facts(), () => 0), code('MISSING_GENERATED_TEXT'))
  const resolver = api.createOriginalDialogueTextResolver(document([table('gd_pc2m', [[400, 'Owned0']])]))
  assert.throws(() => resolver.generatedPc('close', facts(), () => 1), code('INVALID_TEXT_RANDOM'))
  assert.throws(() => resolver.generatedPc('close', facts(), () => Number.NaN), code('INVALID_TEXT_RANDOM'))
})

test('catalog snapshots caller data and retains source hash/profile in immutable selected provenance', () => {
  const input = document([table('gd_pc2m', [[400, 'Owned original']])]), resolver = api.createOriginalDialogueTextResolver(input)
  ;(input.mes[0].entries[0] as { text: string }).text = 'Mutated caller'
  ;(input as { sourceProfile: string }).sourceProfile = 'changed'
  const result = resolver.generatedPc('close', facts(), () => 0)
  assert.equal(result.text, 'Owned original'); assert.equal(result.provenance.sourceProfile, 'owned-test-v1'); assert.equal(result.provenance.sourceSha256, 'a'.repeat(64))
  assert.ok(Object.isFrozen(result.provenance.range))
  for (const bad of [document([table('gd_pc2m', [[400, 'A'], [400, 'B']])]), document([table('../wrong', [[400, 'A']])]), { ...document(), sourceProfile: '' }]) assert.throws(() => api.createOriginalDialogueTextResolver(bad), code('INVALID_TEXT_CATALOG'))
})

test('missing trusted greeting and text facts fail instead of defaulting to neutral or non-dumb', () => {
  const resolver = api.createOriginalDialogueTextResolver(document())
  for (const changes of [{ npcDumb: undefined }, { reaction: undefined }, { pcCurrentAid: undefined }, { pcSpellFlags: undefined }, { reputation: undefined }, { metBefore: undefined }]) assert.throws(() => resolver.greeting(facts(changes as Partial<Text.OriginalDialogueGreetingFacts>), null, rejectRandom), code('INVALID_TEXT_FACTS'))
})
