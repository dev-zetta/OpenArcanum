// SPDX-License-Identifier: GPL-3.0-or-later

/** Original Monster ART identifiers use a five-bit species selector and a
 * three-bit armor selector. The species is an artwork identity, independent
 * of gameplay race. Supplied Art.h fixes the ordinal vocabulary; supplemental
 * TIG art.c:1768-1793,1877-1882,1946-1947 fixes the masks, corroborated by the
 * original executable's constructor at 0x503CD0. Filename and fallback rules
 * follow supplemental game/name.c:743-775,817-845,972-999.
 *
 * Retail monster.mes codes are private input, never a compiled source table.
 * This decoder accesses neither an archive nor the filesystem. Its source
 * entry is a candidate until the caller verifies it in the same archive.
 */
export const MONSTER_ART_DIRECTIONS = [
  'North',
  'NorthEast',
  'East',
  'SouthEast',
  'South',
  'SouthWest',
  'West',
  'NorthWest',
] as const
/** Renderer vocabulary, matching the legacy converter's MonsterTableNames
 * and the engine's MonsterSpecie order. These are not source filename codes. */
const SPECIES_NAMES = [
  'Wolf',
  'Spider',
  'Orc',
  'EarthElemental',
  'LesserDemon',
  'LesserSkeleton',
  'LesserZombie',
  'LesserMummy',
  'GreaterDemon',
  'Bunny',
  'MechanicalSpider',
  'Automaton',
  'LizardMan',
  'PhantomKnight',
  'WereRat',
  'SnakeMan',
  'Ape',
  'Bear',
  'Chicken',
  'Cougar',
  'Sheep',
  'Tiger',
  'Pig',
  'Cow',
  'WillOWisp',
  'MutantPig',
  'FireElemental',
  'WaterElemental',
  'AirElemental',
  'DeathKnight',
  'SpiderQueen',
  'Werewolf',
] as const
const ARMOR_CODES = ['uw', 'v1', 'la', 'cm', 'pm', 'rb', 'pc', 'bn'] as const
const ARMOR_NAMES = [
  'Underwear',
  'Villager',
  'Leather',
  'ChainMail',
  'PlateMail',
  'Robe',
  'PlateClassic',
  'Barbarian',
] as const
const WEAPON_CODES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'x', 'y', 'n', 'z'] as const
// Original no_weapon=0 is called Unarmed by existing resources; original
// unarmed=1 is called Default. No powers-of-two engine enum is decoded here.
const WEAPON_NAMES = [
  'Unarmed',
  'Default',
  'Dagger',
  'Sword',
  'Axe',
  'Mace',
  'Pistol',
  'Longsword',
  'Bow',
  'Unknown1',
  'TechGun',
  'Unknown2',
  'Unknown3',
  'Staff',
  'Unknown4',
] as const
const ANIMATION_NAMES = [
  'Stand',
  'Walk',
  'KickLow',
  'StealthWalk',
  'Disassemble',
  'ConcealFidget',
  'Run',
  'FallDown',
  'GetUp',
  'KneelDown',
  'KneelMagicHands',
  'FallOverFromKneel',
  'Pickpocket',
  'Vault',
  'Throw',
  'Unknown4',
  'Unknown5',
  'Decapitation',
  'BlownOut',
  'SeveredLeg',
  'Attack',
  'AttackLow',
  'Unknown6',
  'Stunned',
  'Explode',
  'Special',
] as const
const RESERVED_ANIMATIONS = new Set([2, 4, 15, 16, 22])
const RESERVED_WEAPONS = new Set([9, 11, 12, 14])
const MISSING_ART_MASK = 0x7ffff
const MISSING_CHECK_ANIMATIONS = [1, 6, 23, 0, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 17, 18, 19, 24, 3] as const
const MISSING_CHECK_WEAPONS = [1, 1, 1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 13, 1, 1, 1, 1, 0] as const
const MISSING_REPLACEMENT_ANIMATIONS = [1, 1, 0, 0, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 7, 7, 7, 7, 1] as const
const NAME_TABLE_MAX_BYTES = 64 * 1024
const SOURCE_CODE = /^[A-Za-z][A-Za-z0-9_]{0,31}$/

export type MonsterArtIdErrorCode =
  | 'MONSTER_ART_ID_INVALID'
  | 'MONSTER_ART_ID_UNSUPPORTED'
  | 'MONSTER_ART_NAMES_INVALID'
  | 'MONSTER_MISSING_ART_INVALID'
  | 'MONSTER_MISSING_ART_UNSUPPORTED'
export interface MonsterArtIdErrorContext {
  rawId?: number
  selector?: string
  value?: number
  offset?: number
  record?: number
}
export class MonsterArtIdError extends Error {
  readonly code: MonsterArtIdErrorCode
  readonly context: MonsterArtIdErrorContext
  constructor(code: MonsterArtIdErrorCode, detail: string, context: MonsterArtIdErrorContext = {}) {
    super(
      `${context.rawId === undefined ? 'Monster ART' : `Monster ART 0x${context.rawId.toString(16).padStart(8, '0')}`}: ${detail}`,
    )
    this.name = 'MonsterArtIdError'
    this.code = code
    this.context = { ...context }
  }
}
export interface MonsterArtFields {
  type: 12
  /** Original artwork species ordinal 0..31; not a gameplay race enum. */
  species: number
  armor: number
  shield: number
  weapon: number
  animation: number
  palette: number
  rotation: number
  frame: number
}
export interface MonsterResolvedFields {
  species: number
  armor: number
  shield: number
  weapon: number
  animation: number
}
export interface MonsterArtVisual extends Record<string, unknown> {
  type: 'Monster'
  artIdentityVersion: 1
  name: (typeof SPECIES_NAMES)[number]
  armor: (typeof ARMOR_NAMES)[number] | 'NoArmor'
  shield: 'None' | 'Shield'
  weapon: (typeof WEAPON_NAMES)[number]
  animation: (typeof ANIMATION_NAMES)[number]
  stage: (typeof MONSTER_ART_DIRECTIONS)[number]
  frame: number
  variant: number
}
export interface DecodedMonsterArtId {
  rawId: number
  /** Exact requested selectors, before source identity normalization. */
  fields: MonsterArtFields
  /** Canonical packed identity; filename-only NoArmor/two-handed shield
   * aliases are represented separately by visual and sourceEntry. */
  resolvedFields: MonsterResolvedFields
  /** Preserves monster.mes source-code case; archive matching is insensitive. */
  sourceEntry: string
  resourcePath: string
  visual: MonsterArtVisual
  normalization: {
    changes: string[]
    missingArt: 'not-applied' | 'provided-mask'
    /** Monster missing-art masks are indexed directly by species. */
    missingArtIndex: number
  }
}
export interface DecodeMonsterArtIdOptions {
  /** Exactly 32 source filename codes from this archive's monster.mes. */
  sourceNames: readonly string[]
  /** Omission explicitly skips the archive-dependent fallback. */
  missingArtMask?: number
}

function validateSourceNames(input: unknown, context: MonsterArtIdErrorContext = {}): readonly string[] {
  if (!Array.isArray(input) || input.length !== 32) {
    throw new MonsterArtIdError(
      'MONSTER_ART_NAMES_INVALID',
      'Source names must contain exactly 32 species codes',
      context,
    )
  }
  for (let species = 0; species < 32; species++) {
    const value: unknown = input[species]
    if (typeof value !== 'string' || !SOURCE_CODE.test(value)) {
      throw new MonsterArtIdError(
        'MONSTER_ART_NAMES_INVALID',
        'Species source code must be a bounded ASCII filename token',
        { ...context, selector: 'species', value: species },
      )
    }
  }
  return input as readonly string[]
}

/** Strict, bounded parser for the complete 32-entry Monster name table.
 * Accepts original // line comments, CRLF, whitespace and an optional UTF-8
 * BOM. Records are {decimal ordinal}{filename token}; unknown text, duplicate
 * or missing ordinals and path-like tokens fail instead of being discarded.
 * Returned codes retain source case, independent of the renderer vocabulary.
 * Different ordinals may intentionally alias the same source artwork. */
export function parseMonsterArtNames(input: Uint8Array | string): readonly string[] {
  let text: string
  if (typeof input === 'string') {
    if (input.length > NAME_TABLE_MAX_BYTES || new TextEncoder().encode(input).byteLength > NAME_TABLE_MAX_BYTES) {
      throw new MonsterArtIdError('MONSTER_ART_NAMES_INVALID', 'Name table exceeds the bounded byte limit')
    }
    text = input
  } else if (input instanceof Uint8Array && input.byteLength <= NAME_TABLE_MAX_BYTES) {
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(input)
    } catch {
      throw new MonsterArtIdError('MONSTER_ART_NAMES_INVALID', 'Name table must contain valid UTF-8 text')
    }
  } else {
    throw new MonsterArtIdError('MONSTER_ART_NAMES_INVALID', 'Name table requires bounded UTF-8 bytes or text')
  }
  let offset = text.charCodeAt(0) === 0xfeff ? 1 : 0
  let record = 0
  const names: string[] = new Array(32)
  const seen = new Set<number>()
  const fail = (detail: string): never => {
    throw new MonsterArtIdError('MONSTER_ART_NAMES_INVALID', detail, { offset, record })
  }
  const skip = () => {
    while (offset < text.length) {
      if (/[ \t\r\n]/.test(text[offset])) {
        offset++
        continue
      }
      if (text.startsWith('//', offset)) {
        offset += 2
        while (offset < text.length && text[offset] !== '\r' && text[offset] !== '\n') offset++
        continue
      }
      break
    }
  }
  const token = (maximum: number): string => {
    skip()
    if (text[offset] !== '{') fail('Expected a braced record token; unexpected name-table text')
    const start = ++offset
    while (offset < text.length && text[offset] !== '}') {
      if (text[offset] === '{' || offset - start > maximum) fail('Malformed or oversized name-table token')
      offset++
    }
    if (offset === text.length) fail('Unterminated name-table token')
    const value = text.slice(start, offset++).trim()
    if (value.length > maximum) fail('Oversized name-table token')
    return value
  }
  skip()
  while (offset < text.length) {
    if (record >= 32) fail('Name table contains more than 32 records')
    const idToken = token(10)
    if (!/^\d{1,10}$/.test(idToken)) fail('Species ordinal must be decimal 0..31')
    const species = Number(idToken)
    if (species > 31) fail('Species ordinal must be decimal 0..31')
    if (seen.has(species)) fail(`Duplicate species ordinal ${species}`)
    const code = token(32)
    if (!SOURCE_CODE.test(code)) fail('Species source code must be a bounded ASCII filename token')
    seen.add(species)
    names[species] = code
    record++
    skip()
  }
  if (seen.size !== 32) fail('Name table must define every species ordinal 0..31 exactly once')
  validateSourceNames(names)
  return Object.freeze(names)
}

function validMask(mask: unknown, code: MonsterArtIdErrorCode, context: MonsterArtIdErrorContext = {}): number {
  if (typeof mask !== 'number' || !Number.isSafeInteger(mask) || mask < 0 || mask > 0xffffffff) {
    throw new MonsterArtIdError(code, 'Missing-art mask must be an unsigned 32-bit integer', context)
  }
  if (mask > MISSING_ART_MASK) {
    throw new MonsterArtIdError(
      code === 'MONSTER_ART_ID_INVALID' ? 'MONSTER_ART_ID_UNSUPPORTED' : 'MONSTER_MISSING_ART_UNSUPPORTED',
      'Unknown missing-art mask bits',
      { ...context, value: mask },
    )
  }
  return mask
}

/** Read the known Critter+Monster prefix of missing.dat: signed ART-file-count
 * fingerprint, ten Critter masks, then 32 Monster masks. This count is not a
 * table length. All 42 known masks are checked; the unique-NPC tail remains
 * uninterpreted. Fingerprint/source-archive agreement belongs to the caller. */
export function parseMonsterMissingArtMask(input: Uint8Array, species: number): number {
  if (
    !(input instanceof Uint8Array) ||
    input.byteLength < 172 ||
    input.byteLength > 1024 * 1024 ||
    input.byteLength % 4 !== 0
  ) {
    throw new MonsterArtIdError(
      'MONSTER_MISSING_ART_INVALID',
      'Missing-art data must contain a bounded, word-aligned Critter and 32-Monster-mask prefix',
    )
  }
  if (!Number.isSafeInteger(species) || species < 0 || species > 31) {
    throw new MonsterArtIdError('MONSTER_MISSING_ART_INVALID', 'Missing-art lookup requires species 0..31', {
      selector: 'species',
      value: species,
    })
  }
  const data = new DataView(input.buffer, input.byteOffset, input.byteLength)
  if (data.getInt32(0, true) < 0)
    throw new MonsterArtIdError('MONSTER_MISSING_ART_INVALID', 'Negative source ART-file count')
  for (let index = 0; index < 42; index++)
    validMask(data.getUint32(4 + index * 4, true), 'MONSTER_MISSING_ART_INVALID', {
      selector: 'maskIndex',
      value: index,
    })
  return data.getUint32(44 + species * 4, true)
}

/** Decode the documented Monster selector set without clamping. Reserved
 * weapon/animation slots are rejected until their behavior is verified. Unlike
 * Critter identities, plate armor never remaps a Monster's species. */
export function decodeMonsterArtId(rawId: number, options: DecodeMonsterArtIdOptions): DecodedMonsterArtId {
  if (!Number.isSafeInteger(rawId) || rawId < 0 || rawId > 0xffffffff) {
    throw new MonsterArtIdError('MONSTER_ART_ID_INVALID', 'Identifier must be an unsigned 32-bit integer')
  }
  const reject = (selector: string, value: number): never => {
    throw new MonsterArtIdError('MONSTER_ART_ID_UNSUPPORTED', `Unsupported ${selector} selector ${value}`, {
      rawId,
      selector,
      value,
    })
  }
  const type = rawId >>> 28
  if (type !== 12) reject('type', type)
  const fields: MonsterArtFields = {
    type: 12,
    species: (rawId >>> 23) & 31,
    armor: (rawId >>> 20) & 7,
    shield: (rawId >>> 19) & 1,
    weapon: rawId & 15,
    animation: (rawId >>> 6) & 31,
    palette: (rawId >>> 4) & 3,
    rotation: (rawId >>> 11) & 7,
    frame: (rawId >>> 14) & 31,
  }
  if (fields.weapon >= WEAPON_NAMES.length || RESERVED_WEAPONS.has(fields.weapon)) reject('weapon', fields.weapon)
  if (fields.animation >= ANIMATION_NAMES.length || RESERVED_ANIMATIONS.has(fields.animation))
    reject('animation', fields.animation)
  if (!options || typeof options !== 'object' || Array.isArray(options))
    throw new MonsterArtIdError('MONSTER_ART_ID_INVALID', 'Invalid decoder options', { rawId })
  const sourceNames = validateSourceNames(options.sourceNames, { rawId })
  const missingArtMask =
    options.missingArtMask === undefined
      ? undefined
      : validMask(options.missingArtMask, 'MONSTER_ART_ID_INVALID', { rawId })
  let { species, armor, shield, weapon, animation } = fields
  const changes: string[] = []
  if (missingArtMask !== undefined) {
    const beforeAnimation = animation,
      beforeWeapon = weapon
    // Order matters: a replacement can match a later case. Only AttackLow
    // requires its case's weapon; other checks deliberately ignore that field.
    for (let index = 0; index < 19; index++) {
      if (
        (missingArtMask & (1 << index)) !== 0 &&
        animation === MISSING_CHECK_ANIMATIONS[index] &&
        (animation !== 21 || weapon === MISSING_CHECK_WEAPONS[index])
      ) {
        animation = MISSING_REPLACEMENT_ANIMATIONS[index]
        if (animation === 1) {
          if ((missingArtMask & 1) !== 0) weapon = 0
        } else if (animation === 0 && weapon === 0 && (missingArtMask & 8) !== 0) weapon = 1
      }
    }
    if (animation !== beforeAnimation) changes.push('missing-art-animation-fallback')
    if (weapon !== beforeWeapon) changes.push('missing-art-weapon-fallback')
  }
  if (animation === 24) {
    armor = 0
    shield = 0
    weapon = 0
    changes.push('explode-clears-armor-shield-weapon')
  } else if (animation === 23) {
    weapon = 1
    shield = 0
    changes.push('stunned-uses-default-weapon-no-shield')
  } else if (weapon === 1 && (animation === 3 || animation === 5)) {
    weapon = 0
    changes.push('concealed-default-weapon-uses-no-weapon')
  } else if (animation >= 6 && animation <= 19) {
    weapon = 0
    shield = 0
    changes.push('action-clears-weapon-and-shield')
  } else if (animation === 1) {
    if (shield !== 0) changes.push('walk-clears-shield')
    shield = 0
  }
  const resolvedFields = { species, armor, shield, weapon, animation }
  let filenameArmor: string = ARMOR_CODES[armor],
    filenameWeapon = weapon
  if (animation === 24) {
    filenameArmor = 'xx'
    changes.push('explode-filename-no-armor')
  }
  if (weapon === 7 && shield === 1) {
    filenameWeapon = 3
    changes.push('two-handed-shield-filename-sword')
  }
  const code = sourceNames[species]
  const filename =
    code + filenameArmor + (shield ? 's' : 'x') + WEAPON_CODES[filenameWeapon] + String.fromCharCode(97 + animation)
  const visual: MonsterArtVisual = {
    type: 'Monster',
    artIdentityVersion: 1,
    name: SPECIES_NAMES[species],
    armor: filenameArmor === 'xx' ? 'NoArmor' : ARMOR_NAMES[armor],
    shield: shield ? 'Shield' : 'None',
    weapon: WEAPON_NAMES[filenameWeapon],
    animation: ANIMATION_NAMES[animation],
    stage: MONSTER_ART_DIRECTIONS[fields.rotation],
    frame: fields.frame,
    variant: fields.palette,
  }
  return {
    rawId,
    fields,
    resolvedFields,
    sourceEntry: `art/monster/${code}/${filename}.ART`,
    resourcePath: ['Monster', visual.name, visual.armor, visual.shield, visual.weapon, visual.animation].join('/'),
    visual,
    normalization: {
      changes,
      missingArt: missingArtMask === undefined ? 'not-applied' : 'provided-mask',
      missingArtIndex: species,
    },
  }
}
