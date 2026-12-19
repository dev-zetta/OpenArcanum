// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  foldOriginalResourceEffects,
  type OriginalResourceEffect,
} from '../../shared/character/OriginalCritterResources'

export type OriginalCombatSkillId = 0 | 1 | 2 | 3
export type OriginalSourceCombatSkillId = OriginalCombatSkillId | 4
/** Immutable Source recipe, never an actor/stat/transaction capability. */
export interface OriginalSourceCombatSkillTerms {
  readonly profile: 'original-source-npc-combat-skill-v1'
  readonly skill: OriginalSourceCombatSkillId
  readonly packed: number
  readonly rawDexterity: number
  readonly rawIntelligence: number
  readonly rawLevel: number
  readonly race: number
  readonly statEffects: readonly OriginalResourceEffect[]
  readonly skillEffects: readonly OriginalResourceEffect[]
}
const MAXIMUM_FOR_STAT = Object.freeze([3, 3, 3, 3, 3, 7, 7, 7, 11, 11, 11, 15, 15, 15, 19, 19, 19, 20, 20, 20])
// Literal DWORDs at5B6F48 and5B6F58. Forced melee uses these, not packed training.
const FORCED_SKILL = Object.freeze([1, 9, 18]),
  FORCED_LEVEL = Object.freeze([10, 20, 30])
const word = (n: unknown): number => {
  if (typeof n !== 'number' || !Number.isInteger(n) || n < -0x80000000 || n > 0x7fffffff)
    throw Error('Original Source combat skill requires signed32')
  return n
}
export function readOriginalCombatSkillId(n: unknown): OriginalCombatSkillId {
  if (n !== 0 && n !== 1 && n !== 2 && n !== 3) throw Error('Original combat skill0..3 required')
  return n
}
/** Ordinary/background0/poison0 Source4B0490 DX. 4B0FD0 reads the raw race
 * for its bound, independently of effects on the derived armor stat10. */
export function originalSourceNpcDexterity(
  raw: number,
  race: number,
  effects: readonly OriginalResourceEffect[],
): number {
  word(race)
  if (race < 0 || race > 10) throw Error('Native race required')
  const maximum = race === 2 || race === 3 || race === 8 ? 21 : race === 5 ? 22 : 20
  return Math.max(1, Math.min(maximum, foldOriginalResourceEffects(word(raw), 1, effects)))
}
/**4C5EB0 Backstab4: real low6 investment, ordered basic-skill effects,
 * native0..20 clamp and the effective-DX skill cap. It grants no roll API. */
export function originalSourceBackstabLevel(input: OriginalSourceCombatSkillTerms): number {
  if (
    !input ||
    typeof input !== 'object' ||
    types.isProxy(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input))
  )
    throw Error('Ordinary Source Backstab terms required')
  const keys = [
    'profile',
    'skill',
    'packed',
    'rawDexterity',
    'rawIntelligence',
    'rawLevel',
    'race',
    'statEffects',
    'skillEffects',
  ]
  if (
    Reflect.ownKeys(input).length !== keys.length ||
    keys.some(k => !Object.hasOwn(Object.getOwnPropertyDescriptor(input, k) ?? {}, 'value')) ||
    input.profile !== 'original-source-npc-combat-skill-v1' ||
    input.skill !== 4
  )
    throw Error('Actual Source Backstab4 recipe required')
  const dexterity = originalSourceNpcDexterity(input.rawDexterity, input.race, input.statEffects),
    base = Math.imul(word(input.packed) & 0x3f, 4),
    folded = Math.max(0, Math.min(20, foldOriginalResourceEffects(base, 4, input.skillEffects)))
  return Math.min(folded, MAXIMUM_FOR_STAT[Math.min(20, dexterity) - 1]!)
}
export function originalSourceCombatSkillFacts(
  input: OriginalSourceCombatSkillTerms,
  forcedMelee: boolean,
): Readonly<{
  skill: OriginalCombatSkillId
  packed: number
  level: number
  training: number
  intelligenceBonus: boolean
}> {
  if (
    !input ||
    typeof input !== 'object' ||
    types.isProxy(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input))
  )
    throw Error('Ordinary Source combat skill terms required')
  const keys = [
    'profile',
    'skill',
    'packed',
    'rawDexterity',
    'rawIntelligence',
    'rawLevel',
    'race',
    'statEffects',
    'skillEffects',
  ]
  if (
    Reflect.ownKeys(input).length !== keys.length ||
    keys.some(k => !Object.hasOwn(Object.getOwnPropertyDescriptor(input, k) ?? {}, 'value'))
  )
    throw Error('Source combat skill DATA required')
  if (input.profile !== 'original-source-npc-combat-skill-v1' || typeof forcedMelee !== 'boolean')
    throw Error('Actual NPC combat skill recipe required')
  const skill = readOriginalCombatSkillId(input.skill),
    packed = word(input.packed),
    race = word(input.race)
  if (race < 0 || race > 10) throw Error('Native race required')
  // Ordinary/background0/poison0 Source is established by the defining owner.
  // Native4B0FD0 DX: Elf/HalfElf21, Halfling22; IN is always capped20.
  const dexterity = originalSourceNpcDexterity(input.rawDexterity, race, input.statEffects),
    base = skill === 2 && forcedMelee ? 20 : Math.imul(packed & 0x3f, 4),
    folded = Math.max(0, Math.min(20, foldOriginalResourceEffects(base, skill, input.skillEffects))),
    level = Math.min(folded, MAXIMUM_FOR_STAT[Math.min(20, dexterity) - 1]!),
    intelligence = Math.max(
      1,
      Math.min(20, foldOriginalResourceEffects(word(input.rawIntelligence), 4, input.statEffects)),
    )
  let training = (packed >> 6) & 3
  if (skill === 2 && forcedMelee) {
    const characterLevel = Math.max(
      0,
      Math.min(51, foldOriginalResourceEffects(word(input.rawLevel), 17, input.statEffects)),
    )
    training = 0
    while (training < 3 && level >= FORCED_SKILL[training]! && characterLevel >= FORCED_LEVEL[training]!) training++
  }
  return Object.freeze({ skill, packed, level, training, intelligenceBonus: intelligence > 19 })
}
/**4C62E0 combat subset. Only the actual current local PC gets difficulty
 * scaling. The authenticated caller supplies null for every other actor. */
export function originalCombatSkillChance(
  facts: ReturnType<typeof originalSourceCombatSkillFacts>,
  localPlayerDifficulty: 0 | 1 | 2 | null,
): number {
  if (
    localPlayerDifficulty !== null &&
    localPlayerDifficulty !== 0 &&
    localPlayerDifficulty !== 1 &&
    localPlayerDifficulty !== 2
  )
    throw Error('Explicit local-PC difficulty required')
  const skill = readOriginalCombatSkillId(facts.skill),
    level = word(facts.level)
  if (level < 0 || level > 20 || typeof facts.intelligenceBonus !== 'boolean')
    throw Error('Native combat skill level required')
  const base =
      skill === 1 ? Math.imul(level, 2) : skill === 3 ? (Math.imul(level, 7) + 25) | 0 : (Math.imul(level, 5) + 25) | 0,
    ordinary = (base + (facts.intelligenceBonus ? 10 : 0)) | 0,
    chance =
      localPlayerDifficulty === 0
        ? (ordinary + Math.trunc(ordinary / 2)) | 0
        : localPlayerDifficulty === 2
          ? (ordinary - Math.trunc(ordinary / 4)) | 0
          : ordinary
  return skill === 1 ? Math.min(95, Math.max(0, chance)) : Math.max(0, chance)
}
export function originalNpcCombatSkillChance(facts: ReturnType<typeof originalSourceCombatSkillFacts>): number {
  return originalCombatSkillChance(facts, null)
}
