// SPDX-License-Identifier: GPL-3.0-or-later
/** Structural input from the converter's OriginalDialogue reader. No reader,
 * retail text, filesystem, or executable code is loaded by this runtime core. */
export interface OriginalDialogueDocument {
  readonly format: 'openarcanum-original-dialogue'
  readonly version: 1
  readonly id: number
  readonly sourceEntry: string
  readonly sourceProfile: string
  readonly sha256: string
  readonly records: readonly OriginalDialogueInputRecord[]
}
export interface DialogueRowSource { readonly offset: number; readonly line: number; readonly column: number }
interface InputRow {
  readonly id: number; readonly text: string; readonly target: number; readonly effects: string; readonly source: DialogueRowSource
}
export type OriginalDialogueInputRecord = InputRow & (
  { readonly kind: 'npc'; readonly iq: 0; readonly femaleText: string; readonly speechIdText: string } |
  { readonly kind: 'pc'; readonly iq: number; readonly gender: 0 | 1 | null; readonly conditions: string })
export interface DialogueDiagnostic {
  readonly dialogueId: number; readonly sourceEntry: string; readonly sourceProfile: string; readonly sourceSha256: string
  readonly recordId: number; readonly source: DialogueRowSource
  /** Original seven-field index, and character offset within that field. The
   * reader supplies the exact row brace position, not individual field spans. */
  readonly fieldIndex: number; readonly fieldOffset: number
}
export type DialogueErrorCode = 'INVALID_DOCUMENT' | 'MALFORMED_EXPRESSION' | 'UNSUPPORTED_TOKEN' |
  'UNSUPPORTED_ARGUMENT' | 'UNSUPPORTED_MACRO' | 'UNSUPPORTED_GENERATED_REPLY' | 'INVALID_TARGET' | 'INVALID_FACTS' | 'STALE_SESSION' | 'INVALID_OUTCOME'
export class OriginalDialogueRuntimeError extends Error {
  constructor(readonly code: DialogueErrorCode, message: string, readonly diagnostic?: DialogueDiagnostic) {
    super(diagnostic ? `Original DLG ${diagnostic.sourceEntry}:${diagnostic.source.line}:${diagnostic.source.column} row${diagnostic.recordId} field${diagnostic.fieldIndex}+${diagnostic.fieldOffset}: ${message}` : `Original DLG: ${message}`)
    this.name = 'OriginalDialogueRuntimeError'
  }
}
type Located<Value> = Readonly<Value & { readonly diagnostic: DialogueDiagnostic }>
export type DialogueCondition = Located<
  { kind: 'charisma' | 'reaction' | 'magic-aptitude' | 'tech-aptitude'; comparison: 'at-least' | 'at-most'; value: number } |
  { kind: 'story-state' | 'party-money'; comparison: 'at-least' | 'at-most'; value: number } |
  { kind: 'quest-state'; questId: number; comparison: 'equal' | 'at-least' | 'at-most'; value: number } |
  { kind: 'skill-level' | 'skill-training'; skillId: number; comparison: 'at-least' | 'at-most'; value: number } |
  { kind: 'local-flag'; flag: number; value: 0 | 1 } |
  { kind: 'met' | 'waiting'; value: boolean } |
  { kind: 'inventory-name'; scope: 'pc-and-followers' | 'npc-and-substitute'; nameId: number; present: boolean } |
  { kind: 'race' | 'area'; value: number; equal: boolean } |
  { kind: 'party-name'; nameId: number; present: boolean }>
export type DialogueEffect = Located<
  { kind: 'reaction-delta'; delta: number } |
  { kind: 'set-quest-state'; questId: number; state: number } |
  { kind: 'set-story-state'; value: number } |
  { kind: 'set-skill-training'; skillId: number; training: number } |
  { kind: 'learn-rumor'; rumorId: number } |
  { kind: 'mark-area-known'; areaId: number } |
  { kind: 'adjust-party-money'; amount: number } |
  { kind: 'transfer-item-name'; nameId: number; direction: 'pc-and-followers-to-npc' | 'npc-and-substitute-to-pc' } |
  { kind: 'expert-training'; skillId: number; successLine: number } |
  { kind: 'local-flag'; flag: number; value: 0 | 1 } |
  { kind: 'join' | 'unwait'; ignoreCapacity: boolean; successLine: number } |
  { kind: 'wait' | 'dismiss' | 'stay-close' | 'spread-out' | 'combat' | 'npc-sheet' } |
  { kind: 'float-line'; line: number }>
export type DialogueTarget = Readonly<{ kind: 'dialogue-line'; line: number } | { kind: 'script-entry'; entryLine: number } | { kind: 'close' }>
export type DialogueText = Located<{ kind: 'literal'; text: string } | { kind: 'macro'; macro: 'G' | 'E' | 'K' | 'B' | 'A' | 'F' | 'H' | 'C' } |
  { kind: 'macro'; macro: 'T'; skillIds: readonly number[] }>
interface CompiledRow {
  readonly id: number; readonly source: DialogueRowSource; readonly diagnostic: DialogueDiagnostic
  readonly text: DialogueText; readonly target: DialogueTarget; readonly effects: readonly DialogueEffect[]
}
export type DialogueNpcRow = Readonly<CompiledRow & { kind: 'npc'; iq: 0; femaleText: string; speechIdText: string }>
export type DialoguePcRow = Readonly<CompiledRow & { kind: 'pc'; iq: number; gender: 0 | 1 | null; conditions: readonly DialogueCondition[] }>
export type DialogueCompiledRow = DialogueNpcRow | DialoguePcRow
export interface OriginalDialogueProgram {
  readonly id: number; readonly sourceEntry: string; readonly sourceProfile: string; readonly sourceSha256: string
  /** Numeric source order established by the original loader, never a Map with
   * mutable entries exposed to callers. Physical positions remain on each row. */
  readonly records: readonly DialogueCompiledRow[]
}
export const ORIGINAL_DIALOGUE_CORE_LIMITS = Object.freeze({ records: 100000, fieldCharacters: 999, operationsPerField: 128, responses: 5 })
const maximum = 0x7fffffff
export const dialogueInteger = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= -maximum && (value as number) <= maximum
const nonnegative = (value: unknown): value is number => dialogueInteger(value) && value >= 0
const validText = (value: unknown): value is string => typeof value === 'string' && value.length <= ORIGINAL_DIALOGUE_CORE_LIMITS.fieldCharacters && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)
export function freezeDialogue<Value>(value: Value): Value {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) { for (const child of Object.values(value)) freezeDialogue(child); Object.freeze(value) }
  return value
}
export function dialogueFailure(code: DialogueErrorCode, message: string, diagnostic?: DialogueDiagnostic): never {
  throw new OriginalDialogueRuntimeError(code, message, diagnostic)
}
export function originalDialogueTarget(target: number): DialogueTarget {
  if (!dialogueInteger(target)) return dialogueFailure('INVALID_TARGET', 'Target is outside the supported original signed range')
  return freezeDialogue(target > 0 ? { kind: 'dialogue-line', line: target } : target < 0 ? { kind: 'script-entry', entryLine: -target } : { kind: 'close' })
}
function fieldLocation(diagnostic: DialogueDiagnostic, fieldIndex: number, fieldOffset = 0): DialogueDiagnostic {
  return freezeDialogue({ ...diagnostic, fieldIndex, fieldOffset })
}
function operations(text: string, diagnostic: DialogueDiagnostic): { token: string; args: string; diagnostic: DialogueDiagnostic }[] {
  if (!text.trim()) return []
  let offset = 0
  const result = text.split(',').map(part => {
    const leading = part.length - part.trimStart().length, location = fieldLocation(diagnostic, diagnostic.fieldIndex, offset + leading)
    offset += part.length + 1
    const match = part.trim().match(/^([a-z]{2}|\$\$)(.*)$/i)
    if (!match) return dialogueFailure('MALFORMED_EXPRESSION', 'Expected an original operation and decimal arguments', location)
    return { token: match[1]!.toLowerCase(), args: match[2]!.trim(), diagnostic: location }
  })
  if (result.length > ORIGINAL_DIALOGUE_CORE_LIMITS.operationsPerField) dialogueFailure('MALFORMED_EXPRESSION', 'Operation budget exceeded', diagnostic)
  return result
}
function args(text: string, count: number, diagnostic: DialogueDiagnostic): number[] {
  const words = text ? text.split(/\s+/) : []
  if (words.length !== count || words.some(word => !/^[+-]?\d+$/.test(word) || !dialogueInteger(Number(word)))) {
    return dialogueFailure('MALFORMED_EXPRESSION', `Expected ${count} whole decimal argument(s)`, diagnostic)
  }
  return words.map(word => Number(word) || 0)
}
function flag(values: number[], diagnostic: DialogueDiagnostic): { flag: number; value: 0 | 1 } {
  if (values[0]! < 0 || values[0]! > 31 || (values[1] !== 0 && values[1] !== 1)) return dialogueFailure('UNSUPPORTED_ARGUMENT', 'LF requires a flag0..31 and value0/1', diagnostic)
  return { flag: values[0]!, value: values[1] }
}
function basicSkill(value: number, diagnostic: DialogueDiagnostic): number {
  if (value < 0 || value > 11) return dialogueFailure('UNSUPPORTED_ARGUMENT', 'Only reviewed original basic skill IDs0..11 are supported', diagnostic)
  return value
}
function sourceId(value: number, diagnostic: DialogueDiagnostic): number {
  if (value < 0) return dialogueFailure('UNSUPPORTED_ARGUMENT', 'Expected a nonnegative original identity', diagnostic)
  return value
}
function questState(value: number, diagnostic: DialogueDiagnostic): number {
  if (value < 0 || value > 6) return dialogueFailure('UNSUPPORTED_ARGUMENT', 'Expected an original quest state0..6', diagnostic)
  return value
}
function conditions(text: string, diagnostic: DialogueDiagnostic): readonly DialogueCondition[] {
  return freezeDialogue(operations(text, diagnostic).map(({ token, args: text, diagnostic }): DialogueCondition => {
    if (token === 'lf') return { kind: 'local-flag', ...flag(args(text, 2, diagnostic), diagnostic), diagnostic }
    if (token === 'qu' || token === 'qa' || token === 'qb') {
      const values = args(text, 2, diagnostic)
      return { kind: 'quest-state', questId: sourceId(values[0]!, diagnostic), comparison: token === 'qu' ? 'equal' : token === 'qa' ? 'at-least' : 'at-most', value: questState(values[1]!, diagnostic), diagnostic }
    }
    if (token === 'sk' || token === 'tr') {
      const values = args(text, 2, diagnostic), value = values[1]!
      return { kind: token === 'sk' ? 'skill-level' : 'skill-training', skillId: basicSkill(values[0]!, diagnostic), comparison: value < 0 ? 'at-most' : 'at-least', value: Math.abs(value), diagnostic }
    }
    if (!['ch', 're', 'ma', 'ta', 'me', 'wa', 'in', 'ni', 'ra', 'pa', 'ia', 'ss', '$$'].includes(token)) return dialogueFailure('UNSUPPORTED_TOKEN', `Unsupported condition ${token.toUpperCase()}`, diagnostic)
    const value = args(text, 1, diagnostic)[0]!
    if (token === 'ss' || token === '$$') return { kind: token === 'ss' ? 'story-state' : 'party-money', comparison: value < 0 ? 'at-most' : 'at-least', value: Math.abs(value), diagnostic }
    if (token === 'ch' || token === 're') return { kind: token === 'ch' ? 'charisma' : 'reaction', comparison: value < 0 ? 'at-most' : 'at-least', value: Math.abs(value), diagnostic }
    if (token === 'ma' || token === 'ta') return { kind: token === 'ma' ? 'magic-aptitude' : 'tech-aptitude', comparison: value < 0 ? 'at-most' : 'at-least', value: Math.abs(value), diagnostic }
    if (token === 'me' || token === 'wa') {
      if (value !== 0 && value !== 1) return dialogueFailure('UNSUPPORTED_ARGUMENT', `${token.toUpperCase()} supports only the verified boolean0/1 form`, diagnostic)
      return { kind: token === 'me' ? 'met' : 'waiting', value: value === 1, diagnostic }
    }
    if (token === 'in' || token === 'ni') return { kind: 'inventory-name', scope: value < 0 ? 'npc-and-substitute' : 'pc-and-followers', nameId: Math.abs(value), present: token === 'in', diagnostic }
    if (token === 'pa') return { kind: 'party-name', nameId: Math.abs(value), present: value >= 0, diagnostic }
    return { kind: token === 'ra' ? 'race' : 'area', value: Math.abs(value), equal: value > 0, diagnostic }
  }))
}
function effects(text: string, diagnostic: DialogueDiagnostic): readonly DialogueEffect[] {
  return freezeDialogue(operations(text, diagnostic).map(({ token, args: text, diagnostic }): DialogueEffect => {
    if (token === 'lf') return { kind: 'local-flag', ...flag(args(text, 2, diagnostic), diagnostic), diagnostic }
    if (token === 'qu') {
      const values = args(text, 2, diagnostic)
      return { kind: 'set-quest-state', questId: sourceId(values[0]!, diagnostic), state: questState(values[1]!, diagnostic), diagnostic }
    }
    if (token === 'tr') {
      const values = args(text, 2, diagnostic)
      if (values[1]! < 0 || values[1]! > 3) return dialogueFailure('UNSUPPORTED_ARGUMENT', 'TR requires an original training tier0..3', diagnostic)
      return { kind: 'set-skill-training', skillId: basicSkill(values[0]!, diagnostic), training: values[1]!, diagnostic }
    }
    if (token === 'et') {
      const values = args(text, 2, diagnostic)
      if (values[1]! <= 0) return dialogueFailure('UNSUPPORTED_ARGUMENT', 'ET requires a positive success DLG line', diagnostic)
      return { kind: 'expert-training', skillId: basicSkill(values[0]!, diagnostic), successLine: values[1]!, diagnostic }
    }
    if (['ss', 'ru', 'mm', '$$', 'in'].includes(token)) {
      const value = args(text, 1, diagnostic)[0]!
      if (token === '$$') return { kind: 'adjust-party-money', amount: value, diagnostic }
      if (token === 'in') return { kind: 'transfer-item-name', nameId: Math.abs(value), direction: value < 0 ? 'npc-and-substitute-to-pc' : 'pc-and-followers-to-npc', diagnostic }
      sourceId(value, diagnostic)
      if (token === 'ss') return { kind: 'set-story-state', value, diagnostic }
      return token === 'ru' ? { kind: 'learn-rumor', rumorId: value, diagnostic } : { kind: 'mark-area-known', areaId: value, diagnostic }
    }
    if (token === 're') {
      const delta = args(text, 1, diagnostic)[0]!
      if (!/^[+-]/.test(text)) return dialogueFailure('UNSUPPORTED_ARGUMENT', 'Only the verified explicit signed RE adjustment form is supported', diagnostic)
      return { kind: 'reaction-delta', delta, diagnostic }
    }
    if (token === 'jo' || token === 'uw') {
      const values = args(text, 2, diagnostic)
      if ((values[0] !== 0 && values[0] !== 1) || values[1]! <= 0) return dialogueFailure('UNSUPPORTED_ARGUMENT', 'JO/UW requires mode0/1 and a positive success DLG line', diagnostic)
      return { kind: token === 'jo' ? 'join' : 'unwait', ignoreCapacity: values[0] === 1, successLine: values[1]!, diagnostic }
    }
    if (token === 'fl') {
      const line = args(text, 1, diagnostic)[0]!
      if (line <= 0) return dialogueFailure('UNSUPPORTED_ARGUMENT', 'FL requires a positive speech line', diagnostic)
      return { kind: 'float-line', line, diagnostic }
    }
    const names = { wa: 'wait', lv: 'dismiss', sc: 'stay-close', so: 'spread-out', co: 'combat', ce: 'npc-sheet' } as const
    if (!Object.hasOwn(names, token)) return dialogueFailure('UNSUPPORTED_TOKEN', `Unsupported effect ${token.toUpperCase()}`, diagnostic)
    args(text, 0, diagnostic)
    return { kind: names[token as keyof typeof names], diagnostic }
  }))
}
function text(value: string, kind: 'npc' | 'pc', diagnostic: DialogueDiagnostic): DialogueText {
  const macro = value.trim().match(/^([a-z]):/i)
  if (!macro) return freezeDialogue({ kind: 'literal', text: value, diagnostic })
  const name = macro[1]!.toUpperCase()
  if (kind === 'pc' && name === 'T') {
    // DLG2816 uses the verified single-basic-skill suffix. Expanded lists and
    // technology training require separate native parser/service review.
    const skillId = basicSkill(args(value.trim().slice(2).trim(), 1, diagnostic)[0]!, diagnostic)
    return freezeDialogue({ kind: 'macro', macro: 'T', skillIds: [skillId], diagnostic })
  }
  if (value.trim().toUpperCase() !== `${name}:` || (kind === 'npc' ? name !== 'G' : !['E', 'K', 'B', 'A', 'F', 'H', 'C'].includes(name))) return dialogueFailure('UNSUPPORTED_MACRO', `Unsupported ${kind.toUpperCase()} macro ${name}:`, diagnostic)
  return freezeDialogue({ kind: 'macro', macro: name as 'G' | 'E' | 'K' | 'B' | 'A' | 'F' | 'H' | 'C', diagnostic })
}
/** Verified Sogg/Gaylin vocabulary of original0x4150D0/0x415BA0/0x416840/0x416C10.
 * Native atoi/unknown-token leniency is intentionally not reproduced: an
 * unreviewed expression is a located error, never an implicit true/no-op. */
export function compileOriginalDialogue(document: OriginalDialogueDocument): OriginalDialogueProgram {
  if (!document || document.format !== 'openarcanum-original-dialogue' || document.version !== 1 || !nonnegative(document.id) ||
    typeof document.sourceEntry !== 'string' || !document.sourceEntry || document.sourceEntry.length > 1024 || /[\x00-\x1f\x7f]/.test(document.sourceEntry) ||
    typeof document.sourceProfile !== 'string' || !/^[a-z][a-z0-9._:-]{0,127}$/.test(document.sourceProfile) || !/^[a-f0-9]{64}$/.test(document.sha256) ||
    !Array.isArray(document.records) || document.records.length > ORIGINAL_DIALOGUE_CORE_LIMITS.records) return dialogueFailure('INVALID_DOCUMENT', 'Expected a bounded, explicitly identified original reader document')
  const ids = new Set<number>()
  if (document.records.some(row => !row || typeof row !== 'object' || !nonnegative(row.id))) return dialogueFailure('INVALID_DOCUMENT', 'Malformed original row identity')
  const rows = [...document.records].sort((a, b) => a.id - b.id).map((row): DialogueCompiledRow => {
    if (!row || !nonnegative(row.id) || ids.has(row.id) || !row.source || !nonnegative(row.source.offset) || !nonnegative(row.source.line) || row.source.line < 1 ||
      !nonnegative(row.source.column) || row.source.column < 1 || !validText(row.text) || !validText(row.effects) || !dialogueInteger(row.target) ||
      (row.kind !== 'npc' && row.kind !== 'pc')) return dialogueFailure('INVALID_DOCUMENT', 'Malformed or duplicate original row')
    ids.add(row.id)
    const source = freezeDialogue({ offset: row.source.offset, line: row.source.line, column: row.source.column }), diagnostic: DialogueDiagnostic = freezeDialogue({ dialogueId: document.id, sourceEntry: document.sourceEntry,
      sourceProfile: document.sourceProfile, sourceSha256: document.sha256, recordId: row.id, source, fieldIndex: 0, fieldOffset: 0 })
    const common = { id: row.id, source, diagnostic, text: text(row.text, row.kind, fieldLocation(diagnostic, 1)), target: originalDialogueTarget(row.target), effects: effects(row.effects, fieldLocation(diagnostic, 6)) }
    if (row.kind === 'npc') {
      if (row.iq !== 0 || !validText(row.femaleText) || !validText(row.speechIdText)) return dialogueFailure('INVALID_DOCUMENT', 'Malformed NPC row', diagnostic)
      return freezeDialogue({ ...common, kind: 'npc', iq: 0, femaleText: row.femaleText, speechIdText: row.speechIdText })
    }
    if (!dialogueInteger(row.iq) || row.iq === 0 || ![0, 1, null].includes(row.gender) || !validText(row.conditions)) return dialogueFailure('INVALID_DOCUMENT', 'Malformed PC row', diagnostic)
    return freezeDialogue({ ...common, kind: 'pc', iq: row.iq, gender: row.gender, conditions: conditions(row.conditions, fieldLocation(diagnostic, 4)) })
  })
  const npcs = new Set(rows.filter(row => row.kind === 'npc').map(row => row.id))
  for (const row of rows) {
    if (row.target.kind === 'dialogue-line' && !npcs.has(row.target.line)) dialogueFailure('INVALID_TARGET', 'Ordinary DLG target is not an NPC line', fieldLocation(row.diagnostic, 5))
    for (const effect of row.effects) if (((effect.kind === 'join' || effect.kind === 'unwait' || effect.kind === 'expert-training') && !npcs.has(effect.successLine)) || (effect.kind === 'float-line' && !npcs.has(effect.line))) dialogueFailure('INVALID_TARGET', 'Effect DLG target is not an NPC line', effect.diagnostic)
    const controls = row.effects.filter(effect => ['join', 'unwait', 'expert-training', 'float-line', 'npc-sheet'].includes(effect.kind))
    if (controls.length > 1 || (row.text.kind === 'macro' && ['B', 'T', 'H', 'C'].includes(row.text.macro) && controls.length)) dialogueFailure('UNSUPPORTED_ARGUMENT', 'Multiple continuation-changing actions require separate original control-flow review', controls[1]?.diagnostic ?? row.text.diagnostic)
    if (controls.length && (row.kind === 'npc' || row.effects.at(-1) !== controls[0])) dialogueFailure('UNSUPPORTED_ARGUMENT', 'Continuation actions outside the verified final PC-effect position require original control-flow review', controls[0]!.diagnostic)
  }
  return freezeDialogue({ id: document.id, sourceEntry: document.sourceEntry, sourceProfile: document.sourceProfile, sourceSha256: document.sha256, records: rows })
}
