// SPDX-License-Identifier: GPL-3.0-or-later

/** Original Critter ART identifiers are packed integers, not the engine's
 * powers-of-two Enum values. All 32 bits have a defined selector: the former
 * converter's `u1` bit is the high bit of the three-bit body selector.
 *
 * Mask evidence: supplemental TIG art.c:1739-1762,1849-1874; original
 * Arcanum.exe 0x503C00 / 0x503EA0. Filename/normalization evidence:
 * supplemental game/name.c:641-701,817-845,849-924 and supplied Art.h.
 * Art body type is deliberately separate from gameplay Critter.stats.race.
 */
export const CRITTER_ART_DIRECTIONS = [
  'North',
  'NorthEast',
  'East',
  'SouthEast',
  'South',
  'SouthWest',
  'West',
  'NorthWest',
] as const
const BODY_CODES = ['hm', 'df', 'gh', 'hg', 'ef'] as const
const BODY_NAMES = ['Human', 'Dwarf', 'Gnome', 'HalfOgre', 'Elf'] as const
const GENDER_CODES = ['f', 'm', 'x'] as const
const GENDER_NAMES = ['Female', 'Male', 'Both'] as const
const ARMOR_CODES = ['uw', 'v1', 'la', 'cm', 'pm', 'rb', 'pc', 'bn', 'cd'] as const
const ARMOR_NAMES = [
  'Underwear',
  'Villager',
  'Leather',
  'ChainMail',
  'PlateMail',
  'Robe',
  'PlateClassic',
  'Barbarian',
  'CityDweller',
] as const
const WEAPON_CODES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'x', 'y', 'n', 'z'] as const
// These are the existing renderer/resource vocabulary. Original no_weapon=0
// is named Unarmed here; original unarmed=1 is named Default. No numeric engine
// enum is used to make that projection.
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

export type CritterArtIdErrorCode =
  | 'CRITTER_ART_ID_INVALID'
  | 'CRITTER_ART_ID_UNSUPPORTED'
  | 'CRITTER_MISSING_ART_INVALID'
  | 'CRITTER_MISSING_ART_UNSUPPORTED'
export class CritterArtIdError extends Error {
  readonly code: CritterArtIdErrorCode
  readonly context: { rawId?: number; selector?: string; value?: number }
  constructor(
    code: CritterArtIdErrorCode,
    detail: string,
    context: { rawId?: number; selector?: string; value?: number } = {},
  ) {
    super(
      `${context.rawId === undefined ? 'Critter ART' : `Critter ART 0x${context.rawId.toString(16).padStart(8, '0')}`}: ${detail}`,
    )
    this.name = 'CritterArtIdError'
    this.code = code
    this.context = { ...context }
  }
}
export interface CritterArtFields {
  type: 2
  /** Art body selector (Human,Dwarf,Gnome/Halfling,HalfOgre,Elf), not character race. */
  body: number
  gender: number
  armor: number
  shield: number
  weapon: number
  animation: number
  palette: number
  rotation: number
  frame: number
}
export interface CritterResolvedFields {
  body: number
  gender: number
  armor: number
  shield: number
  weapon: number
  animation: number
}
export interface CritterArtVisual extends Record<string, unknown> {
  type: 'Critter'
  /** Opt-in to canonical source gender rather than the legacy male fallback. */
  artIdentityVersion: 1
  race: (typeof BODY_NAMES)[number]
  gender: (typeof GENDER_NAMES)[number]
  armor: (typeof ARMOR_NAMES)[number] | 'NoArmor'
  shield: 'None' | 'Shield'
  weapon: (typeof WEAPON_NAMES)[number]
  animation: (typeof ANIMATION_NAMES)[number]
  stage: (typeof CRITTER_ART_DIRECTIONS)[number]
  frame: number
  variant: number
}
export interface DecodedCritterArtId {
  rawId: number
  /** Exact requested selectors, before file identity normalization. */
  fields: CritterArtFields
  /** Canonical packed identity after name_normalize_aid; filename-only
   * Both/NoArmor/two-handed shield aliases are reflected in visual instead. */
  resolvedFields: CritterResolvedFields
  /** Case-insensitive original archive name. Availability must be checked by
   * the caller; no archive or filesystem is accessed by this decoder. */
  sourceEntry: string
  resourcePath: string
  /** Renderer vocabulary and source-file identity; palette/frame/rotation
   * remain the original requested presentation selection. No legacy resource
   * spelling or bogus u1 flag is synthesized. */
  visual: CritterArtVisual
  normalization: {
    changes: string[]
    /** The retail mask table is never embedded in redistributable code. */
    missingArt: 'not-applied' | 'provided-mask'
    /** Lookup occurs after body/plate normalization, before animation changes. */
    missingArtIndex: number
  }
}
export interface DecodeCritterArtIdOptions {
  /** The mask for normalization.missingArtIndex in this source archive's
   * art/missing.dat. Omission explicitly skips data-dependent fallback and
   * returns a structural candidate, not a claim that this animation exists. */
  missingArtMask?: number
}

function validMask(mask: unknown, code: CritterArtIdErrorCode): number {
  if (typeof mask !== 'number' || !Number.isSafeInteger(mask) || mask < 0 || mask > 0xffffffff) {
    throw new CritterArtIdError(code, 'Missing-art mask must be an unsigned 32-bit integer')
  }
  if (mask > MISSING_ART_MASK) {
    throw new CritterArtIdError(
      code === 'CRITTER_ART_ID_INVALID' ? 'CRITTER_ART_ID_UNSUPPORTED' : 'CRITTER_MISSING_ART_UNSUPPORTED',
      'Unknown missing-art mask bits',
      { value: mask },
    )
  }
  return mask
}

/** Read only the known Critter prefix of missing.dat. The first signed word is
 * a source ART-file-count fingerprint, NOT the number of mask words. Ten
 * Critter uint32 masks follow; monster/unique tables follow with source-specific
 * lengths and are intentionally not interpreted here. This is not a validator
 * for those other families or for fingerprint/source-archive agreement. */
export function parseCritterMissingArtMask(input: Uint8Array, body: number, gender: number): number {
  if (
    !(input instanceof Uint8Array) ||
    input.byteLength < 44 ||
    input.byteLength > 1024 * 1024 ||
    input.byteLength % 4 !== 0
  ) {
    throw new CritterArtIdError(
      'CRITTER_MISSING_ART_INVALID',
      'Missing-art data must contain a bounded, word-aligned ten-mask prefix',
    )
  }
  if (
    !Number.isSafeInteger(body) ||
    body < 0 ||
    body > 4 ||
    !Number.isSafeInteger(gender) ||
    gender < 0 ||
    gender > 1
  ) {
    throw new CritterArtIdError('CRITTER_MISSING_ART_INVALID', 'Missing-art lookup requires body 0..4 and gender 0..1')
  }
  const data = new DataView(input.buffer, input.byteOffset, input.byteLength)
  if (data.getInt32(0, true) < 0)
    throw new CritterArtIdError('CRITTER_MISSING_ART_INVALID', 'Negative source ART-file count')
  // Reject unknown Critter semantics even if the selected entry happens to be
  // understood. Trailing other-family masks are outside this parser's scope.
  for (let index = 0; index < 10; index++) validMask(data.getUint32(4 + index * 4, true), 'CRITTER_MISSING_ART_INVALID')
  return data.getUint32(4 + (gender + 2 * body) * 4, true)
}

/** Decode the bounded, documented Critter selector set without silent clamping.
 * Reserved fields are retained only in the input identity of the error; this
 * API never guesses a filename for a selector whose role remains unverified. */
export function decodeCritterArtId(rawId: number, options: DecodeCritterArtIdOptions = {}): DecodedCritterArtId {
  if (!Number.isSafeInteger(rawId) || rawId < 0 || rawId > 0xffffffff) {
    throw new CritterArtIdError('CRITTER_ART_ID_INVALID', 'Identifier must be an unsigned 32-bit integer')
  }
  const reject = (selector: string, value: number): never => {
    throw new CritterArtIdError('CRITTER_ART_ID_UNSUPPORTED', `Unsupported ${selector} selector ${value}`, {
      rawId,
      selector,
      value,
    })
  }
  const type = rawId >>> 28
  if (type !== 2) reject('type', type)
  const fields: CritterArtFields = {
    type: 2,
    body: (rawId >>> 24) & 7,
    gender: (rawId >>> 27) & 1,
    armor: (rawId >>> 20) & 15,
    shield: (rawId >>> 19) & 1,
    weapon: rawId & 15,
    animation: (rawId >>> 6) & 31,
    palette: (rawId >>> 4) & 3,
    rotation: (rawId >>> 11) & 7,
    frame: (rawId >>> 14) & 31,
  }
  if (fields.body >= BODY_NAMES.length) reject('body', fields.body)
  if (fields.armor >= ARMOR_NAMES.length) reject('armor', fields.armor)
  if (fields.weapon >= WEAPON_NAMES.length || RESERVED_WEAPONS.has(fields.weapon)) reject('weapon', fields.weapon)
  if (fields.animation >= ANIMATION_NAMES.length || RESERVED_ANIMATIONS.has(fields.animation))
    reject('animation', fields.animation)
  if (!options || typeof options !== 'object' || Array.isArray(options))
    throw new CritterArtIdError('CRITTER_ART_ID_INVALID', 'Invalid decoder options', { rawId })
  const missingArtMask =
    options.missingArtMask === undefined ? undefined : validMask(options.missingArtMask, 'CRITTER_ART_ID_INVALID')
  let { body, gender, armor, shield, weapon, animation } = fields
  const changes: string[] = []
  if (body === 4 && gender === 0) {
    body = 0
    changes.push('elf-female-uses-human-body')
  }
  if (armor === 4 || armor === 6) {
    if (gender !== 1) {
      gender = 1
      changes.push('plate-uses-male-body')
    }
    if (body === 4) {
      body = 0
      changes.push('plate-elf-uses-human-body')
    } else if (body === 2) {
      body = 1
      changes.push('plate-halfling-uses-dwarf-body')
    }
  }
  const missingArtIndex = gender + 2 * body
  if (missingArtMask !== undefined) {
    const beforeAnimation = animation,
      beforeWeapon = weapon
    // Order matters: a replacement can match a later case. Apart from AttackLow
    // the original check deliberately ignores its associated weapon selector.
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
    // Original executable 0x41D660 sets gender=1. The supplemental name.c
    // currently differs here; filename gender is independently Both below.
    armor = 0
    shield = 0
    weapon = 0
    gender = 1
    changes.push('explode-clears-armor-shield-weapon-uses-male-body')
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
  const resolvedFields = { body, gender, armor, shield, weapon, animation }
  let filenameGender = gender,
    filenameArmor: string = ARMOR_CODES[armor],
    filenameWeapon = weapon
  if (armor === 4 || armor === 6) {
    filenameGender = 2
    changes.push('plate-filename-gender-both')
  }
  if (animation === 24) {
    filenameGender = 2
    filenameArmor = 'xx'
    changes.push('explode-filename-no-armor-both')
  }
  if (weapon === 7 && shield === 1) {
    filenameWeapon = 3
    changes.push('two-handed-shield-filename-sword')
  }
  const bodyGender = BODY_CODES[body] + GENDER_CODES[filenameGender]
  const filename =
    bodyGender +
    filenameArmor +
    (shield ? 's' : 'x') +
    WEAPON_CODES[filenameWeapon] +
    String.fromCharCode(97 + animation)
  const visual: CritterArtVisual = {
    type: 'Critter',
    artIdentityVersion: 1,
    race: BODY_NAMES[body],
    gender: GENDER_NAMES[filenameGender],
    armor: filenameArmor === 'xx' ? 'NoArmor' : ARMOR_NAMES[armor],
    shield: shield ? 'Shield' : 'None',
    weapon: WEAPON_NAMES[filenameWeapon],
    animation: ANIMATION_NAMES[animation],
    stage: CRITTER_ART_DIRECTIONS[fields.rotation],
    frame: fields.frame,
    variant: fields.palette,
  }
  const resourcePath = [
    'Critter',
    visual.race,
    visual.gender,
    visual.armor,
    visual.shield,
    visual.weapon,
    visual.animation,
  ].join('/')
  return {
    rawId,
    fields,
    resolvedFields,
    sourceEntry: `art/critter/${bodyGender}/${filename}.ART`,
    resourcePath,
    visual,
    normalization: {
      changes,
      missingArt: missingArtMask === undefined ? 'not-applied' : 'provided-mask',
      missingArtIndex,
    },
  }
}
