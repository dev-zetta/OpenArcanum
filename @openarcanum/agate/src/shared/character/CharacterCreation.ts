// SPDX-License-Identifier: GPL-3.0-or-later
import { ATTRIBUTE_IDS, type Attributes, type DerivedNeutralStats } from './NeutralStats'

export interface CreationBuild {
  name: string
  race: number
  gender: 0 | 1
  portraitId: string
  backgroundId: 0
  allocation: Attributes
}
export interface CharacterIdentity {
  id: '0'
  name: string
  race: number
  gender: 0 | 1
  portraitId: string
  backgroundId: 0
  age: number
}
export interface CreationAppearance {
  body: string
  artGender: 'Male' | 'Female'
  artIdentityVersion: 1
}
export interface CreationPortrait {
  id: string
  label: string
  path: string
}
export interface CreationTraits {
  magicTechAptitude: number
  normalResistance: number
  poisonResistance: number
  criticalHitChance: number
  badReactionAdjustment: number
  skills: Readonly<Record<string, number>>
}
export interface CreationChoice {
  race: number
  gender: 0 | 1
  label: string
  attributes: Attributes
  maximums: Attributes
  age: number
  appearance: CreationAppearance
  portraits: CreationPortrait[]
}
export type CreationView =
  | { kind: 'creation'; supported: false }
  | {
      kind: 'creation'
      supported: true
      required: boolean
      choices: CreationChoice[]
      identity: CharacterIdentity | null
    }
export interface CreationPreview {
  kind: 'creation-preview'
  build: CreationBuild
  attributes: Attributes
  maximums: Attributes
  unspentPoints: number
  derived: DerivedNeutralStats
  age: number
  traits: CreationTraits
}
export interface CreationRules {
  format: 'openarcanum-character-creation'
  version: 1
  actorId: '16086.json'
  portraits: readonly (CreationPortrait & { race: number; gender: 0 | 1 })[]
  appearances: readonly (CreationAppearance & { race: number; gender: 0 | 1 })[]
}
interface RaceRule {
  id: number
  label: string
  female: boolean
  age: number
  modifiers: Partial<Attributes>
  caps: Partial<Attributes>
  skills?: Record<string, number>
  magicPoints?: number
  techPoints?: number
  normalResistance?: number
  poisonResistance?: number
  criticalHitChance?: number
  badReactionAdjustment?: number
}
// Original race effects 64..71, gender effect 330 and executable stat caps
// 0x4B0FD0 / creation table 0x5C5170. Raw bases and effects are separate:
// a female human's raw Strength cap is 20, hence effective maximum 19.
const races: readonly RaceRule[] = [
  { id: 0, label: 'Human', female: true, age: 20, modifiers: {}, caps: {} },
  {
    id: 1,
    label: 'Dwarf',
    female: false,
    age: 100,
    modifiers: { strength: 1, constitution: 1, charisma: -1, dexterity: -1 },
    caps: { strength: 21, constitution: 21 },
    skills: { repair: 2, firearms: 2, picklock: 2, armtrap: 2 },
    techPoints: 3,
  },
  {
    id: 2,
    label: 'Elf',
    female: true,
    age: 200,
    modifiers: { willpower: 1, dexterity: 1, beauty: 1, constitution: -2, strength: -1 },
    caps: { dexterity: 21, beauty: 21, willpower: 21 },
    skills: { repair: -2, firearms: -2, picklock: -2, armtrap: -2 },
    magicPoints: 3,
  },
  {
    id: 3,
    label: 'Half-Elf',
    female: true,
    age: 35,
    modifiers: { dexterity: 1, beauty: 1, constitution: -1 },
    caps: { dexterity: 21, beauty: 21 },
    skills: { repair: -1, firearms: -1, picklock: -1, armtrap: -1 },
    magicPoints: 1,
  },
  {
    id: 4,
    label: 'Gnome',
    female: false,
    age: 90,
    modifiers: { willpower: 2, constitution: -2 },
    caps: { willpower: 22 },
    skills: { haggle: 2 },
    badReactionAdjustment: 10,
  },
  {
    id: 5,
    label: 'Halfling',
    female: false,
    age: 50,
    modifiers: { dexterity: 2, strength: -3 },
    caps: { dexterity: 22 },
    skills: { prowling: 2, dodge: 1 },
    criticalHitChance: 5,
  },
  {
    id: 6,
    label: 'Half-Orc',
    female: true,
    age: 15,
    modifiers: { strength: 1, constitution: 1, beauty: -2, charisma: -2 },
    caps: { strength: 21, constitution: 21 },
    skills: { melee: 2, dodge: 2 },
    poisonResistance: 10,
  },
  {
    id: 7,
    label: 'Half-Ogre',
    female: false,
    age: 20,
    modifiers: { strength: 4, beauty: -1, intelligence: -4 },
    caps: { strength: 24 },
    skills: { prowling: -2 },
    normalResistance: 10,
  },
]
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
const integer = (value: unknown, minimum: number, maximum: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum && value <= maximum
const text = (value: unknown, limit: number): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= limit &&
  value === value.trim() &&
  !/[\x00-\x1f\x7f]/.test(value)
const segment = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(value)
const fail = (message: string): never => {
  throw Object.assign(new Error(message), { code: 'INVALID_CREATION' })
}
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const attributes = (value: (id: keyof Attributes) => number): Attributes =>
  Object.fromEntries(ATTRIBUTE_IDS.map(id => [id, value(id)])) as Attributes
export const emptyAllocation = (): Attributes => attributes(() => 0)
export function validEffectiveAttributes(value: unknown): value is Attributes {
  return exact(value, ATTRIBUTE_IDS) && ATTRIBUTE_IDS.every(id => integer(value[id], 1, 26))
}
export function copyEffectiveAttributes(value: unknown): Attributes {
  if (!validEffectiveAttributes(value)) return fail('Invalid effective attributes')
  return attributes(id => value[id])
}
function rule(race: number, gender: number): RaceRule {
  const found = races.find(row => row.id === race)
  if (!found || (gender !== 0 && gender !== 1) || (gender === 0 && !found.female))
    return fail('Choose an available original race and gender')
  return found
}
const modifier = (row: RaceRule, gender: number, id: keyof Attributes) =>
  (row.modifiers[id] || 0) + (gender === 0 ? (id === 'strength' ? -1 : id === 'constitution' ? 1 : 0) : 0)
export function rawCreationCaps(race: number, gender: number): Attributes {
  const row = rule(race, gender)
  return attributes(id => row.caps[id] || 20)
}
export function effectiveCreationAttributes(race: number, gender: number, raw: Attributes): Attributes {
  const row = rule(race, gender)
  if (!validEffectiveAttributes(raw) || ATTRIBUTE_IDS.some(id => raw[id] > (row.caps[id] || 20)))
    return fail('Invalid raw attributes')
  return attributes(id => clamp(raw[id] + modifier(row, gender, id), 1, row.caps[id] || 20))
}
export function creationMaximums(race: number, gender: number): Attributes {
  const row = rule(race, gender)
  return attributes(id => Math.min(row.caps[id] || 20, (row.caps[id] || 20) + modifier(row, gender, id)))
}
export function creationTraits(race: number, gender: number, effective?: Attributes): CreationTraits {
  const row = rule(race, gender)
  const constitution =
    effective?.constitution ??
    effectiveCreationAttributes(
      race,
      gender,
      attributes(() => 8),
    ).constitution
  return {
    magicTechAptitude: Math.trunc(((row.magicPoints || 0) * 50 - (row.techPoints || 0) * 55) / 10) || 0,
    normalResistance: row.normalResistance || 0,
    poisonResistance: clamp(Math.max(0, 5 * (constitution - 4)) + (row.poisonResistance || 0), 0, 95),
    criticalHitChance: row.criticalHitChance || 0,
    badReactionAdjustment: row.badReactionAdjustment || 0,
    skills: Object.freeze({ ...row.skills }),
  }
}
/** Keep raw racial stat22/23 effects separate. Subtracting the rounded preview
 * aptitude from purchased technology loses the original division order. */
export function creationMagicTechPoints(
  race: number,
  gender: number,
): Readonly<{ magicPoints: number; technologyPoints: number }> {
  const row = rule(race, gender)
  return Object.freeze({ magicPoints: row.magicPoints ?? 0, technologyPoints: row.techPoints ?? 0 })
}
/** Original primary-derived formulas on effective racial/gender attributes.
 * This does not claim spell, technology, training or reaction systems. */
export function deriveCreatedStats(value: Attributes, level: number): DerivedNeutralStats {
  if (!validEffectiveAttributes(value) || !integer(level, 1, 50)) return fail('Invalid created character stats')
  const { strength: st, dexterity: dx, constitution: cn, beauty: be, willpower: wp, charisma: ch } = value
  const reaction = [-65, -52, -42, -33, -25, -18, -12, -7, -3, 0, 3, 7, 12, 18, 25, 33, 42, 52, 65]
  const damage = st < 10 ? Math.trunc((st - 10) / 2) || 0 : st - 10
  return {
    maxHealth: wp + 2 * (st + level) + 4,
    maxFatigue: wp + 2 * (cn + level) + 4,
    carryWeight: clamp(500 * st, 300, 10000),
    damageBonus: clamp(damage * (st >= 20 ? 2 : 1), -50, 50),
    armorClassAdjustment: clamp(dx - 10, -9, 95),
    speed: clamp(dx + (dx >= 20 ? 5 : 0), 1, 100),
    healRate: clamp(Math.trunc((cn + 1) / 3), 1, 6),
    poisonRecovery: clamp(cn, 1, 20),
    reactionModifier: clamp(be >= 20 ? 10 * be - 100 : reaction[be - 1]!, -65, 200),
    maxFollowers: clamp(Math.trunc(ch / 4), 1, 7),
  }
}
export function parseCreationRules(raw: unknown): CreationRules | null {
  if (raw === null || raw === undefined) return null
  if (
    !exact(raw, ['format', 'version', 'actorId', 'portraits', 'appearances']) ||
    raw.format !== 'openarcanum-character-creation' ||
    raw.version !== 1 ||
    raw.actorId !== '16086.json' ||
    !Array.isArray(raw.portraits) ||
    raw.portraits.length < 12 ||
    raw.portraits.length > 512 ||
    !Array.isArray(raw.appearances) ||
    raw.appearances.length !== 12
  )
    return fail('Invalid character creation catalog')
  const portraits: CreationRules['portraits'][number][] = [],
    appearances: CreationRules['appearances'][number][] = []
  const ids = new Set<string>(),
    combos = new Set<string>()
  for (const entry of raw.portraits) {
    if (
      !exact(entry, ['id', 'label', 'race', 'gender', 'path']) ||
      !segment(entry.id) ||
      ids.has(entry.id) ||
      !text(entry.label, 80) ||
      !integer(entry.race, 0, 7) ||
      !integer(entry.gender, 0, 1) ||
      typeof entry.path !== 'string' ||
      !/^Portraits\/[A-Za-z][A-Za-z0-9_-]{0,100}\.(?:png|bmp)$/.test(entry.path)
    )
      return fail('Invalid creation portrait')
    rule(entry.race, entry.gender)
    ids.add(entry.id)
    portraits.push(
      Object.freeze({
        id: entry.id,
        label: entry.label,
        race: entry.race,
        gender: entry.gender as 0 | 1,
        path: entry.path,
      }),
    )
  }
  for (const entry of raw.appearances) {
    if (
      !exact(entry, ['race', 'gender', 'body', 'artGender', 'artIdentityVersion']) ||
      !integer(entry.race, 0, 7) ||
      !integer(entry.gender, 0, 1) ||
      !segment(entry.body) ||
      !['Male', 'Female'].includes(entry.artGender as string) ||
      entry.artIdentityVersion !== 1 ||
      combos.has(`${entry.race}:${entry.gender}`)
    )
      return fail('Invalid creation appearance')
    rule(entry.race, entry.gender)
    combos.add(`${entry.race}:${entry.gender}`)
    if (!portraits.some(row => row.race === entry.race && row.gender === entry.gender))
      return fail('Every creation choice requires a portrait')
    appearances.push(
      Object.freeze({
        race: entry.race,
        gender: entry.gender as 0 | 1,
        body: entry.body,
        artGender: entry.artGender as 'Male' | 'Female',
        artIdentityVersion: 1,
      }),
    )
  }
  return Object.freeze({
    format: 'openarcanum-character-creation',
    version: 1,
    actorId: '16086.json',
    portraits: Object.freeze(portraits),
    appearances: Object.freeze(appearances),
  })
}
export function creationChoices(rules: CreationRules): CreationChoice[] {
  return rules.appearances.map(row => ({
    race: row.race,
    gender: row.gender,
    label: `${rule(row.race, row.gender).label} ${row.gender === 1 ? 'male' : 'female'}`,
    attributes: effectiveCreationAttributes(
      row.race,
      row.gender,
      attributes(() => 8),
    ),
    maximums: creationMaximums(row.race, row.gender),
    age: rule(row.race, row.gender).age,
    appearance: { body: row.body, artGender: row.artGender, artIdentityVersion: 1 },
    portraits: rules.portraits
      .filter(portrait => portrait.race === row.race && portrait.gender === row.gender)
      .map(({ id, label, path }) => ({ id, label, path })),
  }))
}
export function previewCreation(rules: CreationRules, value: unknown): CreationPreview {
  if (
    !exact(value, ['name', 'race', 'gender', 'portraitId', 'backgroundId', 'allocation']) ||
    !text(value.name, 40) ||
    !integer(value.race, 0, 7) ||
    !integer(value.gender, 0, 1) ||
    typeof value.portraitId !== 'string' ||
    value.backgroundId !== 0 ||
    !exact(value.allocation, ATTRIBUTE_IDS) ||
    !ATTRIBUTE_IDS.every(id => integer((value.allocation as Record<string, unknown>)[id], 0, 5))
  )
    return fail('Choose a name, available portrait and a valid five-point attribute allocation')
  const row = rule(value.race, value.gender),
    allocation = attributes(id => (value.allocation as Attributes)[id])
  const spent = ATTRIBUTE_IDS.reduce((sum, id) => sum + allocation[id], 0)
  if (spent > 5) return fail('Only five starting Character Points are available')
  if (
    !rules.portraits.some(
      portrait => portrait.id === value.portraitId && portrait.race === value.race && portrait.gender === value.gender,
    ) ||
    !rules.appearances.some(appearance => appearance.race === value.race && appearance.gender === value.gender)
  )
    return fail('That portrait is unavailable for the selected race and gender')
  const raw = attributes(id => 8 + allocation[id]),
    effective = effectiveCreationAttributes(value.race, value.gender, raw)
  const build: CreationBuild = {
    name: value.name,
    race: value.race,
    gender: value.gender as 0 | 1,
    portraitId: value.portraitId,
    backgroundId: 0,
    allocation: Object.freeze(allocation),
  }
  return {
    kind: 'creation-preview',
    build: Object.freeze(build),
    attributes: effective,
    maximums: creationMaximums(value.race, value.gender),
    unspentPoints: 5 - spent,
    derived: deriveCreatedStats(effective, 1),
    age: row.age,
    traits: creationTraits(value.race, value.gender, effective),
  }
}
/** Stable lower-case race keys used by beta actor records, indexed by the
 * original race ordinal (0 Human .. 7 Half-Ogre). */
export const CREATION_RACE_KEYS = Object.freeze([
  'human',
  'dwarf',
  'elf',
  'half_elf',
  'gnome',
  'halfling',
  'half_orc',
  'half_ogre',
] as const)
export type CreationRaceKey = (typeof CREATION_RACE_KEYS)[number]
/** Original custom-creation race -> art body table, Arcanum.exe 0x5C5170
 * (read by mainmenu_ui 0x545550): Human 0, Dwarf 1, Elf 4, Half-Elf 4,
 * Gnome 2, Halfling 2, Half-Orc 0, Half-Ogre 3. */
export const ORIGINAL_CREATION_BODY_TABLE = Object.freeze([0, 1, 4, 4, 2, 2, 0, 3] as const)
/** Critter ART body selector names (bits 24..26), see CritterArtId. */
export const ORIGINAL_ART_BODY_NAMES = Object.freeze(['Human', 'Dwarf', 'Gnome', 'HalfOgre', 'Elf'] as const)
export function creationRaceIndex(value: unknown): number | null {
  if (typeof value === 'number') return integer(value, 0, 7) ? value : null
  if (typeof value !== 'string') return null
  const key = value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
  const index = CREATION_RACE_KEYS.indexOf(key as CreationRaceKey)
  return index >= 0 ? index : null
}
export function creationRaceLabel(race: number): string {
  return rule(race, 1).label
}
export function creationRaceAge(race: number): number {
  return rule(race, 1).age
}
export function creationGenderAllowed(race: number, gender: number): boolean {
  const found = races.find(row => row.id === race)
  return !!found && (gender === 1 || (gender === 0 && found.female))
}
/** Effective level-one attributes of an unallocated original character:
 * neutral raw 8 plus the original racial effects and the female modifier. */
export function originalStartingAttributes(race: number, gender: number): Attributes {
  return effectiveCreationAttributes(
    race,
    gender,
    attributes(() => 8),
  )
}
/** Body art for a race/gender after the original executable's own artwork
 * normalization (TIG name_normalize_aid: Elf female uses the Human female
 * body; the Half-Elf table entry is the Elf body). */
export function originalCreationAppearance(race: number, gender: number): CreationAppearance {
  rule(race, gender)
  const table = ORIGINAL_CREATION_BODY_TABLE[race]!
  const body = table === 4 && gender === 0 ? 0 : table
  return { body: ORIGINAL_ART_BODY_NAMES[body]!, artGender: gender === 1 ? 'Male' : 'Female', artIdentityVersion: 1 }
}
export function creationIdentity(rules: CreationRules, build: CreationBuild): CharacterIdentity {
  const preview = previewCreation(rules, build)
  return {
    id: '0',
    name: preview.build.name,
    race: preview.build.race,
    gender: preview.build.gender,
    portraitId: preview.build.portraitId,
    backgroundId: 0,
    age: preview.age,
  }
}
