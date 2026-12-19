// SPDX-License-Identifier: GPL-3.0-or-later
import { type DialogueNpcRow, type DialoguePcRow, type OriginalDialogueProgram } from './OriginalDialogueSyntax'
import type { OriginalServiceTextRequest } from './OriginalDialogueService'

/** Converted private MES data is supplied by the authority content loader. The
 * source hashes identify the original bytes; the enclosing JSON is separately
 * hashed into world content identity by that loader. No retail text lives here. */
export interface OriginalDialogueTextCatalogDocument {
  readonly format: 'openarcanum-original-dialogue-text'
  readonly version: 1
  readonly sourceProfile: string
  readonly mes: readonly {
    readonly sourceEntry: string
    readonly sha256: string
    readonly entries: readonly { readonly id: number; readonly text: string }[]
  }[]
}
export interface OriginalDialogueTextFacts {
  readonly pcGender: 0 | 1
  readonly npcGender: 0 | 1
  /** Original critter_is_dumb, including effective IN and dumb backgrounds. */
  readonly pcDumb: boolean
  readonly npcDumb: boolean
  readonly npcSocialClass: number
  readonly pcRace: number
  readonly npcRace: number
  /** Native shared story getter. Required only by C's exact1700+state row. */
  readonly storyState?: number
  /** The authority's object_examine result. Needed only by actual placeholders. */
  readonly pcName?: string
  readonly npcName?: string
  /** Captured object context; examine a name only when a MES placeholder
   * actually requests it. Original literal overrides do not expand macros. */
  readonly resolveName?: (which: 'pcname' | 'npcname') => string
}
export interface OriginalDialogueGreetingFacts extends OriginalDialogueTextFacts {
  readonly npcDead: boolean
  readonly npcSurrendered: boolean
  readonly pcBadAssociates: boolean
  readonly pcSpellFlags: number
  /** Effective original CURRENT_AID, including equipment changes. */
  readonly pcCurrentAid: number
  readonly reaction: number
  readonly metBefore: boolean
  /** Other reputation greeting profiles require their own source-backed service. */
  readonly reputation: 'none' | 'unsupported'
}
export type OriginalDialogueTextRandom = (minimum: number, maximum: number) => number
export interface OriginalDialogueTextProvenance {
  readonly kind: 'dialogue' | 'override' | 'mes'
  readonly sourceEntry: string
  readonly sourceProfile: string
  readonly sourceSha256: string
  readonly recordId: number
  readonly range?: readonly [number, number]
  readonly branch?: string
}
export interface ResolvedOriginalDialogueText {
  readonly text: string
  readonly speechId: number
  /** G can end an encounter before normal source replies are displayed. */
  readonly closed: boolean
  readonly provenance: OriginalDialogueTextProvenance
}
export type OriginalDialogueTextErrorCode =
  | 'INVALID_TEXT_CATALOG'
  | 'INVALID_TEXT_FACTS'
  | 'MISSING_GENERATED_TEXT'
  | 'UNSUPPORTED_TEXT'
  | 'UNSUPPORTED_GREETING'
  | 'INVALID_TEXT_RANDOM'
export class OriginalDialogueTextError extends Error {
  constructor(
    readonly code: OriginalDialogueTextErrorCode,
    message: string,
  ) {
    super(`Original dialogue text: ${message}`)
    this.name = 'OriginalDialogueTextError'
  }
}
export interface OriginalDialogueTextResolver {
  npc(
    row: DialogueNpcRow,
    facts: OriginalDialogueTextFacts | OriginalDialogueGreetingFacts,
    override: OriginalDialogueProgram | null,
    random: OriginalDialogueTextRandom,
  ): ResolvedOriginalDialogueText
  pc(
    row: DialoguePcRow,
    facts: OriginalDialogueTextFacts,
    random: OriginalDialogueTextRandom,
    options?: { readonly following: boolean },
  ): ResolvedOriginalDialogueText
  greeting(
    facts: OriginalDialogueGreetingFacts,
    override: OriginalDialogueProgram | null,
    random: OriginalDialogueTextRandom,
  ): ResolvedOriginalDialogueText
  generatedPc(
    kind: 'close' | 'acknowledge' | 'return',
    facts: OriginalDialogueTextFacts,
    random: OriginalDialogueTextRandom,
  ): ResolvedOriginalDialogueText
  refusal(
    code: 1 | 2 | 3 | 4 | 5 | 6 | 7,
    facts: OriginalDialogueTextFacts,
    override: OriginalDialogueProgram | null,
    random: OriginalDialogueTextRandom,
  ): ResolvedOriginalDialogueText
  /** Native00414290 warnings are distinct from00413A90 departure/refusal text.
   * The caller owns speaking admission and context initialization. */
  followerWarning(
    code: 1 | 2 | 3,
    facts: OriginalDialogueTextFacts,
    override: OriginalDialogueProgram | null,
    random: OriginalDialogueTextRandom,
  ): ResolvedOriginalDialogueText
  expertTrainingRefusal(
    reason: 'insufficient-skill' | 'not-apprentice',
    facts: OriginalDialogueTextFacts,
    override: OriginalDialogueProgram | null,
    random: OriginalDialogueTextRandom,
  ): ResolvedOriginalDialogueText
  /** Native generated T/H/C pages share checked MES/override inputs and RNG. */
  service(
    request: OriginalServiceTextRequest,
    facts: OriginalDialogueTextFacts,
    override: OriginalDialogueProgram | null,
    random: OriginalDialogueTextRandom,
  ): ResolvedOriginalDialogueText
}
const fail = (code: OriginalDialogueTextErrorCode, message: string): never => {
  throw new OriginalDialogueTextError(code, message)
}
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  object(value) && Object.keys(value).sort().join('\0') === [...keys].sort().join('\0')
const integer = (value: unknown, minimum = 0, maximum = 0x7fffffff): value is number =>
  Number.isSafeInteger(value) && (value as number) >= minimum && (value as number) <= maximum
const u32 = (value: unknown): value is number => integer(value, 0, 0xffffffff)
const text = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= 4096 && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)
function validateFacts(facts: OriginalDialogueTextFacts): void {
  if (
    !facts ||
    ![0, 1].includes(facts.pcGender) ||
    ![0, 1].includes(facts.npcGender) ||
    typeof facts.pcDumb !== 'boolean' ||
    typeof facts.npcDumb !== 'boolean' ||
    !integer(facts.npcSocialClass, 0, 255) ||
    !integer(facts.pcRace, 0, 255) ||
    !integer(facts.npcRace, 0, 255) ||
    (facts.pcName !== undefined && (!text(facts.pcName) || !facts.pcName.trim())) ||
    (facts.npcName !== undefined && (!text(facts.npcName) || !facts.npcName.trim())) ||
    (facts.resolveName !== undefined && typeof facts.resolveName !== 'function')
  )
    fail('INVALID_TEXT_FACTS', 'Explicit original gender, dumbness, race and social-class facts are required')
}
function validateGreeting(facts: OriginalDialogueGreetingFacts): void {
  validateFacts(facts)
  if (
    ![facts.npcDead, facts.npcSurrendered, facts.pcBadAssociates, facts.metBefore].every(
      value => typeof value === 'boolean',
    ) ||
    !u32(facts.pcSpellFlags) ||
    !u32(facts.pcCurrentAid) ||
    !integer(facts.reaction, -0x80000000) ||
    !['none', 'unsupported'].includes(facts.reputation)
  )
    fail('INVALID_TEXT_FACTS', 'Greeting requires reviewed life, spell, attire, reaction, memory and reputation facts')
}
/** Exact source accessor0x504030: Unique/unsupported AID families report0.
 * This does not infer clothing from inventory or render-resource filenames. */
export function originalDialogueArmorType(aid: number): number {
  if (!u32(aid)) return fail('INVALID_TEXT_FACTS', 'CURRENT_AID must be an original unsigned art identity')
  return aid >>> 28 === 2 ? (aid >>> 20) & 15 : aid >>> 28 === 12 ? (aid >>> 20) & 7 : 0
}
function substitute(source: string, facts: OriginalDialogueTextFacts): string {
  // Original0x416B00 recognises these case-insensitive @name@ pairs. Reject
  // malformed/unknown placeholders rather than native buffer corruption or
  // implicit deletion outside this reviewed text subset.
  let result = '',
    cursor = 0
  while (true) {
    const start = source.indexOf('@', cursor)
    if (start < 0) {
      result += source.slice(cursor)
      break
    }
    const end = source.indexOf('@', start + 1)
    if (end < 0) return fail('UNSUPPORTED_TEXT', 'Unpaired original name placeholder')
    const key = source.slice(start + 1, end).toLowerCase(),
      name: unknown =
        key === 'pcname'
          ? (facts.pcName ?? facts.resolveName?.(key))
          : key === 'npcname'
            ? (facts.npcName ?? facts.resolveName?.(key))
            : undefined
    if (name && typeof name === 'object' && typeof Reflect.get(name, 'then') === 'function')
      void Promise.resolve(name).catch(() => {})
    if (typeof name !== 'string' || !name || !text(name))
      return fail('UNSUPPORTED_TEXT', `No reviewed examined name for @${key}@`)
    result += source.slice(cursor, start) + name
    cursor = end + 1
  }
  if (!text(result) || !result.trim())
    return fail('UNSUPPORTED_TEXT', 'Resolved text is empty or exceeds the private text limit')
  return result
}
function speechId(value: string, scriptId: number): number {
  if (/^[ \t\r\n\f\v]*$/.test(value) || !scriptId) return -1
  const match = value.match(/^\s*([+-]?\d+)/),
    number = match ? Number(match[1]) : 0
  if (!integer(number, -0x80000000))
    return fail('UNSUPPORTED_TEXT', 'Speech metadata exceeds native signed integer range')
  return ((scriptId & 0x7fff) << 16) | (number & 0xffff)
}
function result(
  value: string,
  speech: number,
  provenance: OriginalDialogueTextProvenance,
  closed = false,
): ResolvedOriginalDialogueText {
  if (!text(value) || !value.trim())
    return fail('UNSUPPORTED_TEXT', 'Original text is empty or exceeds the private text limit')
  return Object.freeze({
    text: value,
    speechId: speech,
    closed,
    provenance: Object.freeze({
      ...provenance,
      ...(provenance.range ? { range: Object.freeze([...provenance.range]) as readonly [number, number] } : {}),
    }),
  })
}
/** Source418A40/419A00/419AC0 each passes one printf argument. Preserve%%
 * and an unused argument, but reject extra/unsupported native varargs reads. */
function formatServiceText(
  resolved: ResolvedOriginalDialogueText,
  conversion: 'd' | 's',
  argument: number | string,
): ResolvedOriginalDialogueText {
  let formatted = '',
    used = false
  for (let index = 0; index < resolved.text.length; index++) {
    const character = resolved.text[index]!
    if (character !== '%') {
      formatted += character
      continue
    }
    const next = resolved.text[++index]
    if (next === '%') {
      formatted += '%'
      continue
    }
    if (next !== conversion || used)
      return fail('UNSUPPORTED_TEXT', 'Generated service text requires a reviewed single-argument format')
    formatted += String(argument)
    used = true
  }
  return result(formatted, resolved.speechId, resolved.provenance)
}
/** The executable selects start+random(0,count-1), not a random existing ID.
 * Missing/sparse ranges therefore fail explicitly instead of inventing text. */
export function createOriginalDialogueTextResolver(
  document: OriginalDialogueTextCatalogDocument,
): OriginalDialogueTextResolver {
  if (
    !exact(document, ['format', 'version', 'sourceProfile', 'mes']) ||
    document.format !== 'openarcanum-original-dialogue-text' ||
    document.version !== 1 ||
    typeof document.sourceProfile !== 'string' ||
    !/^[a-z][a-z0-9._:-]{0,127}$/.test(document.sourceProfile) ||
    !Array.isArray(document.mes) ||
    document.mes.length > 32
  )
    return fail('INVALID_TEXT_CATALOG', 'Expected a bounded declared MES catalog')
  const profile = document.sourceProfile,
    tables = new Map<string, { sourceEntry: string; sha256: string; entries: ReadonlyMap<number, string> }>()
  let total = 0
  for (const raw of document.mes) {
    if (
      !exact(raw, ['sourceEntry', 'sha256', 'entries']) ||
      typeof raw.sourceEntry !== 'string' ||
      !/^mes\/gd_[a-z0-9_]+\.mes$/.test(raw.sourceEntry) ||
      typeof raw.sha256 !== 'string' ||
      !/^[a-f0-9]{64}$/.test(raw.sha256) ||
      tables.has(raw.sourceEntry) ||
      !Array.isArray(raw.entries) ||
      raw.entries.length > 100000
    )
      return fail('INVALID_TEXT_CATALOG', 'Invalid or duplicate generated MES declaration')
    const entries = new Map<number, string>()
    for (const entry of raw.entries) {
      if (
        ++total > 100000 ||
        !exact(entry, ['id', 'text']) ||
        !integer(entry.id) ||
        !text(entry.text) ||
        entries.has(entry.id)
      )
        return fail('INVALID_TEXT_CATALOG', 'Invalid or duplicate generated MES entry')
      entries.set(entry.id, entry.text)
    }
    tables.set(raw.sourceEntry, { sourceEntry: raw.sourceEntry, sha256: raw.sha256, entries })
  }
  const mes = (
    name: string,
    start: number,
    end: number,
    facts: OriginalDialogueTextFacts,
    random: OriginalDialogueTextRandom,
  ): ResolvedOriginalDialogueText => {
    const table = tables.get(`mes/${name}.mes`)
    if (!table) return fail('MISSING_GENERATED_TEXT', `Missing declared generated table ${name}`)
    const ids = [...table.entries.keys()].filter(id => id >= start && id <= end),
      count = ids.length
    if (!count || Array.from({ length: count }, (_, index) => start + index).some(id => !table.entries.has(id)))
      return fail('MISSING_GENERATED_TEXT', `Missing or noncontiguous generated range ${name}:${start}..${end}`)
    if (typeof random !== 'function')
      return fail('INVALID_TEXT_RANDOM', 'Generated text requires transactional inclusive RNG')
    const choice = random(0, count - 1)
    if (!integer(choice, 0, count - 1))
      return fail('INVALID_TEXT_RANDOM', 'RNG result is outside the requested inclusive bounds')
    const id = start + choice
    return result(substitute(table.entries.get(id)!, facts), -1, {
      kind: 'mes',
      sourceEntry: table.sourceEntry,
      sourceProfile: profile,
      sourceSha256: table.sha256,
      recordId: id,
      range: [start, end],
    })
  }
  const override = (
    program: OriginalDialogueProgram | null,
    id: number,
    facts: OriginalDialogueTextFacts,
  ): ResolvedOriginalDialogueText | null => {
    if (!program) return null
    const row = program.records.find(row => row.id === id)
    if (!row) return null
    if (row.kind !== 'npc' || row.text.kind !== 'literal' || row.effects.length)
      return fail('UNSUPPORTED_TEXT', 'Generated override must be a plain original NPC text row')
    return result(facts.pcGender === 1 ? row.text.text : row.femaleText, speechId(row.speechIdText, program.id), {
      kind: 'override',
      sourceEntry: program.sourceEntry,
      sourceProfile: program.sourceProfile,
      sourceSha256: program.sourceSha256,
      recordId: id,
    })
  }
  const directed = (prefix: string, facts: OriginalDialogueTextFacts): string =>
    `${prefix}_${facts.npcGender === 1 ? 'm' : 'f'}2${facts.pcGender === 1 ? 'm' : 'f'}`
  const npcClass = (
    base: number,
    facts: OriginalDialogueTextFacts,
    program: OriginalDialogueProgram | null,
    random: OriginalDialogueTextRandom,
  ): ResolvedOriginalDialogueText => {
    const custom = override(program, Math.trunc(base / 1000) + 9999, facts)
    if (custom) return custom
    const start = base + (facts.npcDumb ? 0 : facts.npcSocialClass * 50)
    return mes(directed(facts.npcDumb ? 'gd_cls_dumb' : 'gd_cls', facts), start, start + 49, facts, random)
  }
  const npcRace = (
    base: number,
    facts: OriginalDialogueTextFacts,
    program: OriginalDialogueProgram | null,
    random: OriginalDialogueTextRandom,
  ): ResolvedOriginalDialogueText => {
    const custom = override(program, Math.trunc(base / 1000) + 10999, facts)
    if (custom) return custom
    const start = base + (!facts.npcDumb && facts.pcRace !== facts.npcRace ? (facts.pcRace + 1) * 50 : 0)
    return mes(directed(facts.npcDumb ? 'gd_rce_dumb' : 'gd_rce', facts), start, start + 49, facts, random)
  }
  const npcGeneric = (
    start: number,
    end: number,
    facts: OriginalDialogueTextFacts,
    program: OriginalDialogueProgram | null,
    random: OriginalDialogueTextRandom,
  ): ResolvedOriginalDialogueText =>
    override(program, Math.trunc(start / 100) + 11999, facts) ??
    mes(directed('gd_npc', facts), start, end, facts, random)
  const pcGeneric = (
    start: number,
    end: number,
    facts: OriginalDialogueTextFacts,
    random: OriginalDialogueTextRandom,
  ): ResolvedOriginalDialogueText =>
    mes(`${facts.pcDumb ? 'gd_dumb' : 'gd'}_pc2${facts.npcGender === 1 ? 'm' : 'f'}`, start, end, facts, random)
  const greeting = (
    facts: OriginalDialogueGreetingFacts,
    program: OriginalDialogueProgram | null,
    random: OriginalDialogueTextRandom,
  ): ResolvedOriginalDialogueText => {
    validateGreeting(facts)
    let branch: string, resolved: ResolvedOriginalDialogueText
    if (facts.npcDead) {
      branch = 'dead'
      resolved = npcGeneric(1500, 1599, facts, program, random)
    } else if (facts.npcSurrendered)
      return fail('UNSUPPORTED_GREETING', 'Surrendered greeting needs its original fleeing/reaction service')
    else {
      const flags = facts.pcSpellFlags
      const special = facts.pcBadAssociates
        ? (['bad-associates', 18000] as const)
        : flags & 1
          ? (['invisible', 22000] as const)
          : flags & 0x3c
            ? (['elemental-body', 19000] as const)
            : flags & 0x20000
              ? (['polymorphed', 20000] as const)
              : null
      if (special) {
        branch = special[0]
        resolved = npcClass(special[1], facts, program, random)
        resolved = result(resolved.text, resolved.speechId, resolved.provenance, facts.npcSocialClass !== 2)
      } else if (flags & 0x80000) {
        branch = 'shrunk'
        resolved = npcRace(6000, facts, program, random)
      } else {
        const armor = originalDialogueArmorType(facts.pcCurrentAid)
        if (armor === 0) {
          branch = 'underwear'
          resolved = npcClass(16000, facts, program, random)
        } else if (armor === 7) {
          branch = 'barbarian'
          resolved = npcClass(17000, facts, program, random)
        } else {
          if (facts.reputation !== 'none')
            return fail(
              'UNSUPPORTED_GREETING',
              'Reputation greeting selection is outside the declared no-reputation profile',
            )
          if (typeof random !== 'function')
            return fail('INVALID_TEXT_RANDOM', 'Greeting requires transactional inclusive RNG')
          const chance = random(1, 100)
          if (!integer(chance, 1, 100)) return fail('INVALID_TEXT_RANDOM', 'Reputation RNG result is outside1..100')
          // Even a no-reputation character consumes the original reputation draw.
          const reaction = facts.reaction,
            met = facts.metBefore
          if (reaction > 40) {
            const base =
              reaction > 100 ? (met ? 11000 : 8000) : reaction > 60 ? (met ? 12000 : 9000) : met ? 13000 : 10000
            branch = `${met ? 'known' : 'new'}-class-${base}`
            resolved = npcClass(base, facts, program, random)
          } else {
            const base = reaction > 0 ? (met ? 4000 : 2000) : met ? 5000 : 3000
            branch = `${met ? 'known' : 'new'}-race-${base}`
            resolved = npcRace(base, facts, program, random)
          }
        }
      }
    }
    return result(resolved.text, resolved.speechId, { ...resolved.provenance, branch }, resolved.closed)
  }
  const generatedPc = (
    kind: 'close' | 'acknowledge' | 'return',
    facts: OriginalDialogueTextFacts,
    random: OriginalDialogueTextRandom,
  ): ResolvedOriginalDialogueText => {
    validateFacts(facts)
    const start =
      kind === 'close'
        ? 400
        : kind === 'acknowledge'
          ? 600
          : kind === 'return'
            ? 1500
            : fail('UNSUPPORTED_TEXT', 'Unknown generated PC request')
    return pcGeneric(start, start + 99, facts, random)
  }
  const resolver: OriginalDialogueTextResolver = {
    greeting,
    generatedPc,
    service(request, facts, program, random) {
      validateFacts(facts)
      if (!request || typeof request !== 'object')
        return fail('UNSUPPORTED_TEXT', 'Expected a typed original service text request')
      switch (request.kind) {
        case 'npc-class':
          if (![2000, 3000, 4000, 5000, 6000, 14000, 15000].includes(request.base))
            return fail('UNSUPPORTED_TEXT', 'Unknown source service NPC class')
          return npcClass(request.base, facts, program, random)
        case 'npc-price':
          if (request.base !== 1000 || !integer(request.amount))
            return fail('INVALID_TEXT_FACTS', 'Service price requires a reviewed nonnegative signed amount')
          return formatServiceText(npcClass(1000, facts, program, random), 'd', request.amount)
        case 'npc-story': {
          if (!integer(request.storyState, 0, 0x7fffffff - 10000))
            return fail('INVALID_TEXT_FACTS', 'Service story requires a representable original override identity')
          const custom = override(program, 10000 + request.storyState, facts)
          if (custom) return custom
          const id = request.storyState * 100 + facts.npcRace
          if (!integer(id))
            return fail('INVALID_TEXT_FACTS', 'Service story MES identity exceeds native signed arithmetic')
          const table = tables.get(`mes/${directed('gd_sto', facts)}.mes`)
          if (!table || !table.entries.has(id))
            return fail('MISSING_GENERATED_TEXT', `Missing exact original story row ${id}`)
          // Source1A440 performs no choice RNG for its exact story row.
          return result(substitute(table.entries.get(id)!, facts), -1, {
            kind: 'mes',
            sourceEntry: table.sourceEntry,
            sourceProfile: profile,
            sourceSha256: table.sha256,
            recordId: id,
          })
        }
        case 'pc-class': {
          if (request.base !== 1000) return fail('UNSUPPORTED_TEXT', 'Unknown source service PC class')
          const start = 1000 + facts.npcSocialClass * 50
          return mes(
            `${facts.pcDumb ? 'gd_cls_dumb' : 'gd_cls'}_pc2${facts.npcGender === 1 ? 'm' : 'f'}`,
            start,
            start + 49,
            facts,
            random,
          )
        }
        case 'pc-generic':
          if (
            ![1, 100, 600, 800, 1100, 1200].includes(request.start) ||
            request.end !== (request.start === 1 ? 99 : request.start + 99)
          )
            return fail('UNSUPPORTED_TEXT', 'Unknown source service PC range')
          return pcGeneric(request.start, request.end, facts, random)
        case 'pc-skill':
          if (
            request.start !== 900 ||
            request.end !== 999 ||
            request.skillId !== 10 ||
            !text(request.skillName) ||
            !request.skillName.trim()
          )
            return fail('INVALID_TEXT_FACTS', 'A reviewed Healing skill name is required')
          return formatServiceText(pcGeneric(900, 999, facts, random), 's', request.skillName)
        case 'pc-spell':
          if (
            request.start !== 1000 ||
            request.end !== 1099 ||
            ![60, 61, 62, 64].includes(request.spellId) ||
            !text(request.spellName) ||
            !request.spellName.trim()
          )
            return fail('INVALID_TEXT_FACTS', 'A reviewed healing spell name is required')
          return formatServiceText(pcGeneric(1000, 1099, facts, random), 's', request.spellName)
        default:
          return fail('UNSUPPORTED_TEXT', 'Unknown original service text request')
      }
    },
    npc(row, facts, program, random) {
      validateFacts(facts)
      if (row.kind !== 'npc') return fail('UNSUPPORTED_TEXT', 'Expected an original NPC row')
      if (row.text.kind === 'macro') {
        if (row.text.macro !== 'G') return fail('UNSUPPORTED_TEXT', 'Unsupported NPC macro')
        return greeting(facts as OriginalDialogueGreetingFacts, program, random)
      }
      return result(
        substitute(facts.pcGender === 1 ? row.text.text : row.femaleText, facts),
        speechId(row.speechIdText, row.diagnostic.dialogueId),
        {
          kind: 'dialogue',
          sourceEntry: row.diagnostic.sourceEntry,
          sourceProfile: row.diagnostic.sourceProfile,
          sourceSha256: row.diagnostic.sourceSha256,
          recordId: row.id,
        },
      )
    },
    pc(row, facts, random, options) {
      validateFacts(facts)
      if (row.kind !== 'pc') return fail('UNSUPPORTED_TEXT', 'Expected an original PC row')
      if (row.text.kind === 'literal')
        return result(substitute(row.text.text, facts), -1, {
          kind: 'dialogue',
          sourceEntry: row.diagnostic.sourceEntry,
          sourceProfile: row.diagnostic.sourceProfile,
          sourceSha256: row.diagnostic.sourceSha256,
          recordId: row.id,
        })
      if (row.text.macro === 'E') return generatedPc('close', facts, random)
      if (row.text.macro === 'K') return generatedPc('return', facts, random)
      if (row.text.macro === 'F') return pcGeneric(800, 899, facts, random)
      if (row.text.macro === 'T') return pcGeneric(500, 599, facts, random)
      if (row.text.macro === 'H') return pcGeneric(700, 799, facts, random)
      // Native416C10 ordinary generated replies retain the source target.
      if (row.text.macro === 'W') return pcGeneric(1800, 1899, facts, random)
      if (row.text.macro === 'N') return pcGeneric(100, 199, facts, random)
      if (row.text.macro === 'C') {
        if (!integer(facts.storyState, 0, 0x7fffffff - 1700))
          return fail(
            'INVALID_TEXT_FACTS',
            'C requires an explicit reviewed story state and representable native MES row',
          )
        return pcGeneric(1700 + facts.storyState, 1700 + facts.storyState, facts, random)
      }
      if (row.text.macro === 'A') {
        const start = 1000 + facts.npcSocialClass * 50
        return mes(
          `${facts.pcDumb ? 'gd_cls_dumb' : 'gd_cls'}_pc2${facts.npcGender === 1 ? 'm' : 'f'}`,
          start,
          start + 49,
          facts,
          random,
        )
      }
      if (row.text.macro === 'B') {
        if (!options || typeof options.following !== 'boolean')
          return fail('INVALID_TEXT_FACTS', 'Barter text requires the original retained leader relation')
        return pcGeneric(options.following ? 1600 : 300, options.following ? 1699 : 399, facts, random)
      }
      return fail('UNSUPPORTED_TEXT', 'Unsupported PC macro')
    },
    refusal(code, facts, program, random) {
      validateFacts(facts)
      const ranges = [0, 1600, 1700, 1800, 2600, 2700, 2800, 2900]
      if (!integer(code, 1, 7)) return fail('UNSUPPORTED_TEXT', 'Unknown original follower refusal reason')
      return npcGeneric(ranges[code]!, ranges[code]! + 99, facts, program, random)
    },
    followerWarning(code, facts, program, random) {
      validateFacts(facts)
      const ranges = [0, 5200, 5300, 5400]
      if (!integer(code, 1, 3)) return fail('UNSUPPORTED_TEXT', 'Unknown original follower warning reason')
      return npcGeneric(ranges[code]!, ranges[code]! + 99, facts, program, random)
    },
    expertTrainingRefusal(reason, facts, program, random) {
      validateFacts(facts)
      const start =
        reason === 'insufficient-skill'
          ? 6200
          : reason === 'not-apprentice'
            ? 6300
            : fail('UNSUPPORTED_TEXT', 'Unknown expert-training refusal reason')
      return npcGeneric(start, start + 99, facts, program, random)
    },
  }
  return Object.freeze(resolver)
}
