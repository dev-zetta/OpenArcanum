// SPDX-License-Identifier: GPL-3.0-or-later
import { ATTRIBUTE_IDS, type AttributeId, type Attributes } from './NeutralStats'

/** The first twelve entries use the basic array; the last four use the tech array. */
export const CHARACTER_SKILL_IDS = Object.freeze([
  'bow',
  'dodge',
  'melee',
  'throwing',
  'backstab',
  'pick-pocket',
  'prowling',
  'spot-trap',
  'gambling',
  'haggle',
  'heal',
  'persuasion',
  'repair',
  'firearms',
  'pick-locks',
  'disarm-traps',
] as const)
export type CharacterSkillId = (typeof CHARACTER_SKILL_IDS)[number]
export type CharacterSkillGroup = 'basic' | 'tech'
export interface CharacterSkillsState {
  readonly points: readonly number[]
  /** Raw STAT_TECH_POINTS, before racial/effect adjustments. */
  readonly technologyPoints: number
}
export interface CharacterSkillsRules {
  readonly format: 'openarcanum-character-skills'
  readonly version: 1
  readonly profile: 'original-skill-points-v1'
  readonly actorId: '16086.json'
  readonly baseline: CharacterSkillsState
}
export interface CharacterSkillView {
  readonly id: CharacterSkillId
  readonly label: string
  readonly group: CharacterSkillGroup
  /** Unified native index; tech field index is index minus twelve. */
  readonly index: number
  readonly points: number
  readonly value: number
  readonly keyStat: AttributeId
  readonly keyStatValue: number
  readonly maximum: 20
  readonly pointCost: 1
  readonly canIncrease: boolean
  readonly reason?: string
}
/** Display-only projection of the campaign owner's packed basic-skill tiers. */
export type CharacterBasicTrainingTier = 0 | 1 | 2 | 3
export interface CharacterBasicTrainingView {
  readonly profile: 'original-basic-training-v1'
  readonly tiers: readonly CharacterBasicTrainingTier[]
}
export interface CharacterSkillsView {
  readonly profile: 'original-skill-points-v1'
  readonly technologyPoints: number
  readonly rows: readonly CharacterSkillView[]
  readonly basicTraining?: CharacterBasicTrainingView
}
export interface CharacterSkillsViewOptions {
  readonly unspentPoints: number
  readonly creationRequired: boolean
  /** Known effect deltas, including the creation profile's picklock/armtrap aliases. */
  readonly modifiers?: Readonly<Record<string, number>>
}
export interface ReadCharacterSkillsViewOptions {
  readonly attributes: Attributes
  readonly unspentPoints: number
  readonly creationRequired?: boolean
  readonly modifiers?: Readonly<Record<string, number>>
}

interface SkillDefinition {
  readonly id: CharacterSkillId
  readonly label: string
  readonly group: CharacterSkillGroup
  readonly index: number
  readonly keyStat: AttributeId
}

// Original executable 4C64D0/4C6B10 and PE words 5B6F04..5B6F44.
// These are semantic constants, not a copy of the intervening opaque table.
const LABELS = [
  'Bow',
  'Dodge',
  'Melee',
  'Throwing',
  'Backstab',
  'Pick Pocket',
  'Prowling',
  'Spot Trap',
  'Gambling',
  'Haggle',
  'Heal',
  'Persuasion',
  'Repair',
  'Firearms',
  'Pick Locks',
  'Disarm Traps',
] as const
const KEY_STATS: readonly AttributeId[] = [
  'dexterity',
  'dexterity',
  'dexterity',
  'dexterity',
  'dexterity',
  'dexterity',
  'perception',
  'perception',
  'intelligence',
  'willpower',
  'intelligence',
  'charisma',
  'intelligence',
  'perception',
  'dexterity',
  'perception',
]
export const CHARACTER_SKILLS: readonly SkillDefinition[] = Object.freeze(
  CHARACTER_SKILL_IDS.map((id, index) =>
    Object.freeze({
      id,
      label: LABELS[index]!,
      group: index < 12 ? ('basic' as const) : ('tech' as const),
      index,
      keyStat: KEY_STATS[index]!,
    }),
  ),
)

// 4C5F70 reads this twenty-word table at 5B6FA4, after clamping the stat to1..20.
const MAXIMUM_FOR_STAT = Object.freeze([3, 3, 3, 3, 3, 7, 7, 7, 11, 11, 11, 15, 15, 15, 19, 19, 19, 20, 20, 20])
export const MAX_TECHNOLOGY_POINTS = 210
const CREATION_REQUIRED = 'Create a character before spending points in the world.'
const INSUFFICIENT_POINTS = 'Not enough Character Points.'
const SKILL_MAXIMUM = 'Skill is at its maximum.'
const STAT_LIMIT = 'Governing attribute is too low for another skill point.'
const failure = (message: string, code = 'INVALID_CHARACTER_SKILLS'): never => {
  throw Object.assign(new Error(message), { code })
}
const integer = (value: unknown, minimum: number, maximum: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum && value <= maximum

/** JSON-shaped own data only; getters must not become skill state or wire fields. */
function record(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value)))
    return false
  return Reflect.ownKeys(value).every(
    key =>
      typeof key === 'string' &&
      Object.getOwnPropertyDescriptor(value, key)?.enumerable === true &&
      Object.hasOwn(Object.getOwnPropertyDescriptor(value, key)!, 'value'),
  )
}
function exact(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return record(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
}
function points(value: unknown): readonly number[] {
  if (
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length !== 16 ||
    Reflect.ownKeys(value).length !== 17 ||
    CHARACTER_SKILLS.some(({ index }) => {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
      return (
        !descriptor || !Object.hasOwn(descriptor, 'value') || !descriptor.enumerable || !integer(descriptor.value, 0, 5)
      )
    })
  )
    return failure('Expected sixteen invested skill ranks from zero to five')
  return Object.freeze(Array.from(value)) as readonly number[]
}
/** Training tiers are display facts, separate from invested ranks and skill actions. */
export function readCharacterBasicTrainingView(value: unknown): CharacterBasicTrainingView {
  if (
    !exact(value, ['profile', 'tiers']) ||
    value.profile !== 'original-basic-training-v1' ||
    !Array.isArray(value.tiers) ||
    Object.getPrototypeOf(value.tiers) !== Array.prototype ||
    value.tiers.length !== 12 ||
    Reflect.ownKeys(value.tiers).length !== 13
  ) {
    return failure('Invalid basic skill training view')
  }
  const tiers: CharacterBasicTrainingTier[] = []
  for (let index = 0; index < 12; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value.tiers, String(index))
    if (
      !descriptor ||
      !Object.hasOwn(descriptor, 'value') ||
      !descriptor.enumerable ||
      !integer(descriptor.value, 0, 3)
    ) {
      return failure('Invalid basic skill training tier')
    }
    tiers.push(descriptor.value as CharacterBasicTrainingTier)
  }
  return Object.freeze({ profile: 'original-basic-training-v1', tiers: Object.freeze(tiers) })
}
function copyAttributes(value: unknown): Attributes {
  if (!exact(value, ATTRIBUTE_IDS) || ATTRIBUTE_IDS.some(id => !integer(value[id], 1, 26))) {
    return failure('Invalid effective attributes for skill advancement')
  }
  return Object.fromEntries(ATTRIBUTE_IDS.map(id => [id, value[id]])) as Attributes
}
export function isCharacterSkillId(value: unknown): value is CharacterSkillId {
  return typeof value === 'string' && CHARACTER_SKILL_IDS.some(id => id === value)
}
function definition(id: unknown): SkillDefinition {
  if (!isCharacterSkillId(id)) return failure('Choose a supported skill', 'INVALID_COMMAND')
  return CHARACTER_SKILLS[CHARACTER_SKILL_IDS.indexOf(id)]!
}
export function readCharacterSkillsState(value: unknown): CharacterSkillsState {
  if (!exact(value, ['points', 'technologyPoints']) || !integer(value.technologyPoints, 0, MAX_TECHNOLOGY_POINTS)) {
    return failure('Invalid invested skill state')
  }
  return Object.freeze({ points: points(value.points), technologyPoints: value.technologyPoints })
}
export function parseCharacterSkillsRules(value: unknown): CharacterSkillsRules | null {
  if (value === null || value === undefined) return null
  if (
    !exact(value, ['format', 'version', 'profile', 'actorId', 'baseline']) ||
    value.format !== 'openarcanum-character-skills' ||
    value.version !== 1 ||
    value.profile !== 'original-skill-points-v1' ||
    value.actorId !== '16086.json'
  ) {
    return failure('Invalid character skill rules')
  }
  return Object.freeze({
    format: 'openarcanum-character-skills',
    version: 1,
    profile: 'original-skill-points-v1',
    actorId: '16086.json',
    baseline: readCharacterSkillsState(value.baseline),
  })
}
export function initializeCharacterSkills(rules: CharacterSkillsRules): CharacterSkillsState {
  const parsed = parseCharacterSkillsRules(rules)
  if (!parsed) return failure('An explicit skill profile is required')
  return readCharacterSkillsState(parsed.baseline)
}
function statMaximum(attribute: number): number {
  return MAXIMUM_FOR_STAT[Math.min(20, Math.max(1, attribute)) - 1]!
}
function modifiers(
  value: Readonly<Record<string, number>> | undefined,
): Readonly<Partial<Record<CharacterSkillId, number>>> {
  if (value === undefined) return Object.freeze({})
  if (!record(value)) return failure('Invalid skill effect modifiers')
  const result: Partial<Record<CharacterSkillId, number>> = {}
  for (const [key, adjustment] of Object.entries(value)) {
    const id = key === 'picklock' ? 'pick-locks' : key === 'armtrap' ? 'disarm-traps' : key
    if (!isCharacterSkillId(id) || Object.hasOwn(result, id) || !integer(adjustment, -20, 20)) {
      return failure('Invalid or ambiguous skill effect modifier')
    }
    result[id] = adjustment
  }
  return Object.freeze(result)
}
function effective(
  state: CharacterSkillsState,
  row: SkillDefinition,
  attributes: Attributes,
  adjustments: Readonly<Partial<Record<CharacterSkillId, number>>>,
): number {
  // 4C5EB0/4C65E0: base4*points, then the admitted additive creation effect,
  // clamp0..20, and finally the effective governing-stat ceiling.
  return Math.min(
    statMaximum(attributes[row.keyStat]),
    Math.max(0, Math.min(20, 4 * state.points[row.index]! + (adjustments[row.id] ?? 0))),
  )
}
/** Only the admitted additive racial deltas are modeled here. This does not
 * invoke every original effect, monstrous-NPC override or active skill action. */
export function effectiveCharacterSkill(
  state: CharacterSkillsState,
  id: CharacterSkillId,
  attributes: Attributes,
  adjustments?: Readonly<Record<string, number>>,
): number {
  return effective(readCharacterSkillsState(state), definition(id), copyAttributes(attributes), modifiers(adjustments))
}
/** Setter-equivalent rank admission. The owner progression host debits CP only
 * after this succeeds, and keeps its one ordered attribute/award/skill history. */
export function increaseCharacterSkill(
  state: CharacterSkillsState,
  id: unknown,
  attributes: Attributes,
): CharacterSkillsState {
  const before = readCharacterSkillsState(state),
    row = definition(id),
    stats = copyAttributes(attributes)
  if (before.points[row.index]! >= 5) return failure(SKILL_MAXIMUM, 'SKILL_AT_MAX')
  const next = before.points[row.index]! + 1
  // 4C6000/4C66E0 compare the requested BASE, without subtracting effects.
  if (4 * next > statMaximum(stats[row.keyStat])) return failure(STAT_LIMIT, 'SKILL_STAT_LIMIT')
  const nextPoints = [...before.points]
  nextPoints[row.index] = next
  return Object.freeze({
    points: Object.freeze(nextPoints),
    technologyPoints:
      row.group === 'tech' ? Math.min(MAX_TECHNOLOGY_POINTS, before.technologyPoints + 1) : before.technologyPoints,
  })
}
function viewOptions(value: CharacterSkillsViewOptions): CharacterSkillsViewOptions {
  if (
    !record(value) ||
    !exact(value, ['unspentPoints', 'creationRequired', ...(Object.hasOwn(value, 'modifiers') ? ['modifiers'] : [])]) ||
    !integer(value.unspentPoints, 0, 56) ||
    typeof value.creationRequired !== 'boolean'
  )
    return failure('Invalid skill view context')
  return value
}
export function characterSkillsView(
  state: CharacterSkillsState,
  attributes: Attributes,
  options: CharacterSkillsViewOptions,
): CharacterSkillsView {
  const current = readCharacterSkillsState(state),
    stats = copyAttributes(attributes),
    context = viewOptions(options),
    effects = modifiers(context.modifiers)
  const rows = CHARACTER_SKILLS.map(row => {
    const invested = current.points[row.index]!,
      reason = context.creationRequired
        ? CREATION_REQUIRED
        : context.unspentPoints < 1
          ? INSUFFICIENT_POINTS
          : invested >= 5
            ? SKILL_MAXIMUM
            : 4 * (invested + 1) > statMaximum(stats[row.keyStat])
              ? STAT_LIMIT
              : undefined
    return Object.freeze({
      ...row,
      points: invested,
      value: effective(current, row, stats, effects),
      keyStatValue: stats[row.keyStat],
      maximum: 20 as const,
      pointCost: 1 as const,
      canIncrease: reason === undefined,
      ...(reason ? { reason } : {}),
    })
  })
  return Object.freeze({
    profile: 'original-skill-points-v1',
    technologyPoints: current.technologyPoints,
    rows: Object.freeze(rows),
  })
}
/** Strict browser-safe wire reader. Private baseline/history cannot be inferred
 * from the view; rank/effect/cap/display facts are independently recomputed. */
export function readCharacterSkillsView(value: unknown, options: ReadCharacterSkillsViewOptions): CharacterSkillsView {
  if (
    !record(options) ||
    !exact(options, [
      'attributes',
      'unspentPoints',
      ...(Object.hasOwn(options, 'creationRequired') ? ['creationRequired'] : []),
      ...(Object.hasOwn(options, 'modifiers') ? ['modifiers'] : []),
    ]) ||
    (Object.hasOwn(options, 'creationRequired') && typeof options.creationRequired !== 'boolean') ||
    !record(value) ||
    !exact(value, [
      'profile',
      'technologyPoints',
      'rows',
      ...(Object.hasOwn(value, 'basicTraining') ? ['basicTraining'] : []),
    ]) ||
    value.profile !== 'original-skill-points-v1' ||
    !Array.isArray(value.rows) ||
    Object.getPrototypeOf(value.rows) !== Array.prototype ||
    value.rows.length !== 16 ||
    Reflect.ownKeys(value.rows).length !== 17 ||
    CHARACTER_SKILLS.some(({ index }) => {
      const descriptor = Object.getOwnPropertyDescriptor(value.rows, String(index))
      return !descriptor || !Object.hasOwn(descriptor, 'value') || !descriptor.enumerable
    })
  ) {
    return failure('Invalid character skills view')
  }
  const invested: number[] = []
  for (let index = 0; index < 16; index++) {
    const row = value.rows[index]
    if (
      !record(row) ||
      !exact(row, [
        'id',
        'label',
        'group',
        'index',
        'points',
        'value',
        'keyStat',
        'keyStatValue',
        'maximum',
        'pointCost',
        'canIncrease',
        ...(Object.hasOwn(row, 'reason') ? ['reason'] : []),
      ]) ||
      !integer(row.points, 0, 5)
    ) {
      return failure('Invalid character skill row')
    }
    invested.push(row.points)
  }
  const expected = characterSkillsView(
    readCharacterSkillsState({ points: invested, technologyPoints: value.technologyPoints }),
    options.attributes,
    {
      unspentPoints: options.unspentPoints,
      creationRequired: options.creationRequired ?? false,
      ...(Object.hasOwn(options, 'modifiers') ? { modifiers: options.modifiers } : {}),
    },
  )
  for (let index = 0; index < 16; index++) {
    const actual = value.rows[index] as Record<string, unknown>,
      row = expected.rows[index]!
    if (
      Reflect.ownKeys(actual).length !== Reflect.ownKeys(row).length ||
      Object.entries(row).some(([key, field]) => actual[key] !== field)
    ) {
      return failure('Character skill facts differ from the admitted rank and attributes')
    }
  }
  return Object.hasOwn(value, 'basicTraining')
    ? Object.freeze({ ...expected, basicTraining: readCharacterBasicTrainingView(value.basicTraining) })
    : expected
}
