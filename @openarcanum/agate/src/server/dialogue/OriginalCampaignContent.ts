// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import OriginalCalendar, { type OriginalCalendarContent } from '../authority/OriginalCalendar'
import {
  readOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  originalSocialArray,
  originalSocialInt,
  originalSocialIntCell,
  type OriginalSocialWorldEntry,
} from './OriginalSocialCatalog'

export interface OriginalCampaignDefinition {
  readonly contentIdentity: string
  readonly statePolicy: 'world-module-shared-v1'
  readonly difficulty: 0 | 1 | 2
  readonly storyState: number
  readonly players: readonly { readonly id: string; readonly alignment: number; readonly skills: readonly number[] }[]
  readonly quests: readonly { readonly id: number; readonly experience: number; readonly alignmentAdjustment: number }[]
  readonly rumorIds: readonly number[]
  readonly areas: readonly { readonly id: number; readonly flags: number }[]
}
interface SourceFile {
  readonly path: string
  readonly sha256: string
}
interface SourceMes extends SourceFile {
  readonly sourceEntry: string
}
export interface OriginalCampaignDocument {
  readonly format: 'openarcanum-original-campaign'
  readonly version: 1
  readonly profile: 'source-arcanum-neutral-pc-campaign-v1'
  readonly statePolicy: 'world-module-shared-v1'
  readonly difficulty: 0 | 1 | 2
  readonly calendarIdentity: string
  readonly socialModule: SourceFile
  readonly sources: {
    readonly quests: SourceMes
    readonly questExperience: SourceMes
    readonly areas: SourceMes
    readonly story: SourceMes
    /** Native gender order: m2m, m2f, f2f, f2m, then the low-Intelligence logbook. */
    readonly rumors: readonly SourceMes[]
  }
}
export interface OriginalCampaignReader {
  readBytes(path: string): Promise<Uint8Array | undefined>
  /** Capture decoded JSON in the authority's existing content fingerprint. */
  readJson(path: string): Promise<unknown>
  readonly world: readonly OriginalSocialWorldEntry[]
  readonly calendar: OriginalCalendarContent
  readonly difficulty: 0 | 1 | 2
}
const rumorEntries = [
  'mes/game_rd_npc_m2m.mes',
  'mes/game_rd_npc_m2f.mes',
  'mes/game_rd_npc_f2f.mes',
  'mes/game_rd_npc_f2m.mes',
  'mes/game_rd_npc_m2m_dumb.mes',
] as const
const capturedDefinitions = new WeakSet<OriginalCampaignDefinition>()
const capturedExperienceRewards = new WeakMap<OriginalCampaignDefinition, Readonly<Record<number, number>>>()
const capturedFateBaselines = new WeakMap<OriginalCampaignDefinition, ReturnType<typeof originalSocialIntCell>>()
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
const sha = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const path = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.trim() === value &&
  !!value &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => !!part && part !== '.' && part !== '..')
const integer = (value: unknown, low: number, high: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= low && value <= high
const file = (value: unknown): value is SourceFile =>
  exact(value, ['path', 'sha256']) && path(value.path) && sha(value.sha256)
const mes = (value: unknown, entry: string): value is SourceMes =>
  exact(value, ['sourceEntry', 'path', 'sha256']) &&
  value.sourceEntry === entry &&
  path(value.path) &&
  sha(value.sha256)
function invalid(detail: string): never {
  throw Object.assign(new Error(`Original campaign content: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_CAMPAIGN' })
}
function check(condition: unknown, detail: string): asserts condition {
  if (!condition) invalid(detail)
}
const freeze = <T>(value: T): T => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}

/** Strict bounded intake, rather than extracting apparent rows from malformed
 * text. Braces in line comments are not MES records. Payloads stay private. */
function rows(bytes: Uint8Array, name: string): ReadonlyMap<number, string> {
  const text = Buffer.from(bytes).toString('latin1'),
    fields: string[] = []
  for (let at = 0; at < text.length; ) {
    if (/\s/.test(text[at]!)) {
      at++
      continue
    }
    if (text.slice(at, at + 2) === '//') {
      const end = text.indexOf('\n', at + 2)
      at = end < 0 ? text.length : end + 1
      continue
    }
    check(text[at] === '{', `malformed ${name} MES`)
    const end = text.indexOf('}', at + 1)
    check(end >= 0 && !text.slice(at + 1, end).includes('{'), `malformed ${name} MES field`)
    fields.push(text.slice(at + 1, end))
    check(fields.length <= 131072, `oversized ${name} MES`)
    at = end + 1
  }
  check(fields.length % 2 === 0, `unpaired ${name} MES field`)
  const result = new Map<number, string>()
  for (let index = 0; index < fields.length; index += 2) {
    const key = fields[index]!
    check(
      /^\s*\d+\s*$/.test(key) && integer(Number(key), 0, 0x7fffffff) && !result.has(Number(key)),
      `duplicate/invalid ${name} row`,
    )
    result.set(Number(key), fields[index + 1]!)
  }
  check(result.size > 0, `empty ${name} MES`)
  return result
}
function signed(value: string, name: string): number {
  check(/^[+-]?\d+$/.test(value) && integer(Number(value), -0x80000000, 0x7fffffff), `invalid ${name} integer`)
  return Number(value)
}
/** Original0045F110 applies difficulty before the effect9 XP helper. The
 * admitted source PC has the reviewed empty effect64 operation set. Native
 * multiplayer XP sharing is not asserted by this single-recipient policy. */
function experience(amount: number, difficulty: 0 | 1 | 2): number {
  const adjusted =
    difficulty === 0 ? amount + Math.trunc(amount / 2) : difficulty === 2 ? amount - Math.trunc(amount / 4) : amount
  check(integer(adjusted, 0, 0x7fffffff), 'unsupported overflowing quest experience')
  return adjusted
}

/** Complete source xp_quest rows, with the same reviewed single-PC difficulty
 * adjustment as quest awards. A missing row remains native zero; callers bind
 * this immutable table once, never accept an operand as a literal XP amount. */
export function originalCampaignExperienceRewards(
  definition: OriginalCampaignDefinition,
): Readonly<Record<number, number>> {
  const rewards = capturedExperienceRewards.get(definition)
  check(capturedDefinitions.has(definition) && rewards, 'uncaptured original experience source')
  return Object.freeze(
    Object.fromEntries(Object.entries(rewards).map(([id, amount]) => [id, experience(amount, definition.difficulty)])),
  )
}

/** Damage credit is computed by the native NPC pool owner, not a quest row.
 * Keep its difficulty adjustment bound to this captured module definition. */
export function originalCampaignCombatExperience(definition: OriginalCampaignDefinition, credit: number): number {
  check(
    capturedDefinitions.has(definition) && integer(credit, 1, 0x7fffffff),
    'captured campaign and positive native combat credit required',
  )
  return experience(credit, definition.difficulty)
}

/** Native stat20 is a source cell, not PC_FLAGS_FATE or an authored default.
 * The PC/effect64 profile has no operation changing this raw Fate bank. */
export function originalCampaignFateBaseline(definition: OriginalCampaignDefinition): number {
  const baseline = capturedFateBaselines.get(definition)
  check(
    capturedDefinitions.has(definition) && baseline?.kind === 'value' && integer(baseline.value, 0, 100),
    'uncaptured or unsupported source Fate bank',
  )
  return baseline.value
}

/** Original004C5FA0/004C5E50/004C5EB0/004C5F70 and tables005B6F04/005B6FA4.
 * This is the reviewed ordinary Human PC/effect64 branch. The host supplies
 * current authoritative effective primary stats and separately guards its
 * live lifecycle/effect profile; this helper never invents a source skill cell
 * or treats training bits as invested points. */
export function originalCampaignBasicSkill(
  definition: OriginalCampaignDefinition,
  playerId: string,
  skillId: number,
  packedWord: number,
  effectivePrimaryStats: readonly number[],
): number {
  check(
    capturedDefinitions.has(definition) && definition.players.some(player => player.id === playerId),
    'uncaptured neutral PC skill profile',
  )
  check(
    integer(skillId, 0, 11) &&
      integer(packedWord, 0, 0xffffffff) &&
      Array.isArray(effectivePrimaryStats) &&
      effectivePrimaryStats.length === 8 &&
      effectivePrimaryStats.every(stat => integer(stat, 1, 20)),
    'unreviewed neutral PC skill arguments',
  )
  const governingStats = [1, 1, 1, 1, 1, 1, 5, 5, 4, 6, 4, 7] as const
  const maximums = [3, 3, 3, 3, 3, 7, 7, 7, 11, 11, 11, 15, 15, 15, 19, 19, 19, 20, 20, 20] as const
  return Math.min(
    Math.min(20, (packedWord & 0x3f) * 4),
    maximums[effectivePrimaryStats[governingStats[skillId]!]! - 1]!,
  )
}

/** Explicit fresh-module campaign intake. Personal quests/rumors are empty
 * because their source allocations are null; native global quests instead
 * reset to2. No campaign text, implicit grants or fallback source files enter
 * the normalized definition. */
export async function loadOriginalCampaignContent(
  value: unknown,
  reader: OriginalCampaignReader,
): Promise<OriginalCampaignDefinition | null> {
  if (value === null || value === undefined) return null
  check(
    exact(value, [
      'format',
      'version',
      'profile',
      'statePolicy',
      'difficulty',
      'calendarIdentity',
      'socialModule',
      'sources',
    ]) &&
      value.format === 'openarcanum-original-campaign' &&
      value.version === 1 &&
      value.profile === 'source-arcanum-neutral-pc-campaign-v1' &&
      value.statePolicy === 'world-module-shared-v1' &&
      integer(value.difficulty, 0, 2) &&
      sha(value.calendarIdentity) &&
      file(value.socialModule) &&
      exact(value.sources, ['quests', 'questExperience', 'areas', 'story', 'rumors']) &&
      mes(value.sources.quests, 'rules/gamequest.mes') &&
      mes(value.sources.questExperience, 'rules/xp_quest.mes') &&
      mes(value.sources.areas, 'mes/gamearea.mes') &&
      mes(value.sources.story, 'mes/storystate.mes') &&
      Array.isArray(value.sources.rumors) &&
      value.sources.rumors.length === rumorEntries.length &&
      value.sources.rumors.every((source, index) => mes(source, rumorEntries[index]!)),
    'invalid explicit module declaration',
  )
  const descriptor = structuredClone(value) as unknown as OriginalCampaignDocument
  const world = structuredClone(reader.world),
    difficulty = reader.difficulty,
    calendarContent = reader.calendar
  check(descriptor.difficulty === difficulty, 'difficulty differs from authoritative module')
  // The service constructor checks the loader's unforgeable captured-content
  // brand. A JSON object with a matching-looking hash is not a calendar proof.
  let calendar: OriginalCalendar
  try {
    calendar = new OriginalCalendar(calendarContent)
  } catch {
    return invalid('uncaptured original calendar')
  }
  const origin = calendar.snapshot()
  calendar.dispose()
  check(
    calendarContent.identity === descriptor.calendarIdentity &&
      origin.clockGameMs === 0 &&
      calendarContent.startYear === 1885 &&
      calendarContent.startHour === 15,
    'calendar identity differs',
  )
  const readBytes = reader.readBytes.bind(reader),
    readJson = reader.readJson.bind(reader)
  const captured = new Map<string, { readonly sha256: string; readonly bytes: Buffer }>()
  const checkedBytes = async (source: SourceFile, maximum = 4 * 1024 * 1024): Promise<Buffer> => {
    const previous = captured.get(source.path)
    if (previous) {
      check(previous.sha256 === source.sha256, 'conflicting source path hashes')
      return previous.bytes
    }
    const input = await readBytes(source.path)
    check(
      input instanceof Uint8Array && input.length > 0 && input.length <= maximum,
      `missing/bounded source ${source.path}`,
    )
    const bytes = Buffer.from(input)
    check(hash(bytes) === source.sha256, `changed source ${source.path}`)
    captured.set(source.path, { sha256: source.sha256, bytes })
    return bytes
  }
  const checkedJson = async (source: SourceFile, maximum?: number): Promise<unknown> => {
    const bytes = await checkedBytes(source, maximum),
      capturedJson = await readJson(source.path)
    let parsed: unknown
    try {
      parsed = JSON.parse(bytes.toString('utf8'))
    } catch {
      return invalid(`source is not JSON: ${source.path}`)
    }
    check(JSON.stringify(capturedJson) === JSON.stringify(parsed), `JSON capture differs: ${source.path}`)
    return parsed
  }
  const social = await checkedJson(descriptor.socialModule)
  check(
    exact(social, ['format', 'version', 'catalog', 'sha256']) &&
      social.format === 'openarcanum-original-social-module' &&
      social.version === 1 &&
      path(social.catalog) &&
      sha(social.sha256),
    'invalid social module',
  )
  const catalogSource = { path: social.catalog, sha256: social.sha256 },
    catalogBytes = await checkedBytes(catalogSource, 32 * 1024 * 1024)
  const catalog = readOriginalSocialCatalog(catalogBytes, social, world)
  await checkedJson(catalogSource, 32 * 1024 * 1024)
  const players = catalog.actors
    .filter(actor => actor.type === 'Pc')
    .map(actor => {
      const reviewed = deriveReviewedOriginalOrdinaryStats(catalog, actor.sourcePath)
      check(
        actor.role === 'controlled-prototype' &&
          actor.prototype === 16086 &&
          reviewed.profile === 'source-human-pc64' &&
          originalSocialInt(actor, 'PC_BACKGROUND') === 0 &&
          originalSocialInt(actor, 'PC_FLAGS') === 0 &&
          actor.fields.SCRIPTS_IDX === null &&
          originalSocialArray(actor, 'PC_QUEST_IDX', 16) === null &&
          originalSocialArray(actor, 'PC_RUMOR_IDX', 8) === null,
        'unreviewed fresh personal campaign or XP effect profile',
      )
      const packed = originalSocialArray(actor, 'CRITTER_BASIC_SKILL_IDX')
      check(
        packed !== null && packed.entries.length === 12 && packed.entries.every((entry, index) => entry.slot === index),
        'basic skills are not twelve explicit source cells',
      )
      const alignment = originalSocialIntCell(actor, 'CRITTER_STAT_BASE_IDX', 19)
      check(
        alignment.kind === 'value' && integer(alignment.value, -1000, 1000) && alignment.value === reviewed.stats[19],
        'unreviewed alignment source/effects',
      )
      // The controlled source prototype remains16086.json in provenance. Its
      // authoritative session actor has canonical runtime ID0, as in the other
      // source social/progression services; these identities are not aliases for
      // arbitrary NPC source instances.
      return {
        id: '0',
        alignment: alignment.value,
        skills: packed.entries.map(entry => Buffer.from(entry.bytes, 'hex').readUInt32LE()),
      }
    })
  check(
    players.length === 1 && catalog.actors.find(actor => actor.type === 'Pc')!.sourcePath === '16086.json',
    'unreviewed local original PC universe',
  )
  const questRows = rows(await checkedBytes(descriptor.sources.quests), 'quest'),
    xpRows = rows(await checkedBytes(descriptor.sources.questExperience), 'quest experience')
  const xp = new Map<number, number>()
  for (const [id, text] of xpRows) {
    const amount = signed(text.trim(), 'quest experience')
    check(id > 0 && amount >= 0, 'unreviewed quest experience row')
    xp.set(id, amount)
  }
  const overrides = new Map<number, { tier: number; alignment: number }>()
  for (const [id, text] of questRows) {
    const words = text.trim().split(/\s+/)
    check(words.length === 23, 'incomplete quest definition')
    const values = words.map(word => signed(word, 'quest definition'))
    check(values[0]! >= 0, 'negative quest experience tier')
    if (id >= 1000 && id <= 1999) overrides.set(id, { tier: values[0]!, alignment: values[1]! })
  }
  //004C45C0 calloc +004C4670 initialize all1000 definitions to tier1/align0;
  //004C4860 overrides only present IDs1000..1999. Missing XP MES entries yield0.
  const quests = Array.from({ length: 1000 }, (_, index) => {
    const id = index + 1000,
      source = overrides.get(id) ?? { tier: 1, alignment: 0 }
    return { id, experience: experience(xp.get(source.tier) ?? 0, difficulty), alignmentAdjustment: source.alignment }
  })
  const storyRows = rows(await checkedBytes(descriptor.sources.story), 'story')
  check(storyRows.has(0), 'missing initial story definition')
  const areaRows = rows(await checkedBytes(descriptor.sources.areas), 'area')
  check(areaRows.size <= 65536, 'oversized area universe')
  const areas = [...areaRows].map(([id, text], ordinal) => {
    // The native loader stores areas in MES enumeration order; this reviewed
    // profile requires dense IDs so public area IDs cannot alias another row.
    check(
      id === ordinal && /^\s*[+-]?\d+\s*,\s*[+-]?\d+\s*,\s*[+-]?\d+\s*,\s*[+-]?\d+\s*\//.test(text),
      'unreviewed area identity/definition',
    )
    return { id, flags: 0 }
  })
  const rumorRows: ReadonlyMap<number, string>[] = []
  for (const source of descriptor.sources.rumors) rumorRows.push(rows(await checkedBytes(source), 'rumor'))
  const rumorIds = [...rumorRows[0]!.keys()]
    .filter(key => key % 20 === 0)
    .map(key => key / 20)
    .sort((a, b) => a - b)
  check(rumorIds.length > 0 && rumorIds.every(id => integer(id, 1000, 2999)), 'unreviewed rumor logbook identities')
  const known = new Set(rumorIds),
    dumbIds = [...rumorRows[4]!.keys()]
      .filter(key => key % 20 === 0)
      .map(key => key / 20)
      .sort((a, b) => a - b)
  check(JSON.stringify(dumbIds) === JSON.stringify(rumorIds), 'rumor logbook definitions disagree')
  for (const table of rumorRows)
    for (const key of table.keys()) check(known.has(Math.floor(key / 20)), 'rumor response has no logbook definition')
  //004447D0 resets story0;004CA9B0/004CA950 explicitly clear every area byte.
  // No title or other original text is copied into this runtime state contract.
  // Async ECS loading may register identical source objects in a different
  // order. The catalog validates the complete world as an identity set; hash
  // that same set canonically rather than making a save depend on IO order.
  const canonicalWorld = [...world]
    .sort((a, b) => (a.sourcePath < b.sourcePath ? -1 : a.sourcePath > b.sourcePath ? 1 : 0))
    .map(row => [row.sourcePath, row.mapId, row.type, row.prototype, row.role])
  const definition: OriginalCampaignDefinition = freeze({
    contentIdentity: hash(
      JSON.stringify([
        descriptor,
        calendarContent.identity,
        catalog.sourceProfile,
        canonicalWorld,
        [...captured].map(([name, source]) => [name, source.sha256]),
      ]),
    ),
    statePolicy: descriptor.statePolicy,
    difficulty,
    storyState: 0,
    players,
    quests,
    rumorIds,
    areas,
  })
  capturedExperienceRewards.set(definition, Object.freeze(Object.fromEntries(xp)))
  capturedFateBaselines.set(
    definition,
    originalSocialIntCell(catalog.actors.find(actor => actor.type === 'Pc')!, 'CRITTER_STAT_BASE_IDX', 20),
  )
  capturedDefinitions.add(definition)
  return definition
}
