// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Authentic Arcanum 1.0.7.4 Experience Level Table & Skill Governing Attribute Gates:
 * - Verbatim 51-entry XP thresholds extracted from retail `rules/xp_level.mes` (`ExperienceLevel.json`).
 * - Verbatim governing attribute gates from `Arcanum.exe` `0x4C5F70` (`0x5B6FA4`) and `0x4C64D0` (`0x5B6F04`):
 *   Skill ranks 1..5 require governing Attribute >= [6, 9, 12, 15, 18].
 * - Character Point award curve: 1 CP per level, +1 bonus CP on every 5th level (5, 10, 15, ..., 50).
 */
import { ATTRIBUTE_IDS, type AttributeId, type Attributes } from './NeutralStats'
import { deriveCreatedStats } from './CharacterCreation'
import { CHARACTER_SKILLS, type CharacterSkillId } from './CharacterSkills'

/** Index 0 is unused; index `lv` (1..51) holds the minimum cumulative XP required for level `lv`. */
export const ARCANUM_EXPERIENCE_THRESHOLDS: readonly number[] = Object.freeze([
  0, // 0 (unused)
  0, // Lv 1
  2100, // Lv 2
  4600, // Lv 3
  7700, // Lv 4
  11400, // Lv 5
  15500, // Lv 6
  20300, // Lv 7
  25600, // Lv 8
  31600, // Lv 9
  38300, // Lv 10
  45600, // Lv 11
  53600, // Lv 12
  62400, // Lv 13
  71900, // Lv 14
  82200, // Lv 15
  93300, // Lv 16
  105300, // Lv 17
  118200, // Lv 18
  132000, // Lv 19
  146700, // Lv 20
  162500, // Lv 21
  179300, // Lv 22
  197200, // Lv 23
  216300, // Lv 24
  236500, // Lv 25
  257900, // Lv 26
  280600, // Lv 27
  304600, // Lv 28
  330000, // Lv 29
  356800, // Lv 30
  385100, // Lv 31
  414900, // Lv 32
  446300, // Lv 33
  479500, // Lv 34
  514300, // Lv 35
  551000, // Lv 36
  589500, // Lv 37
  630000, // Lv 38
  672500, // Lv 39
  717100, // Lv 40
  764000, // Lv 41
  813100, // Lv 42
  864600, // Lv 43
  918500, // Lv 44
  975000, // Lv 45
  1034200, // Lv 46
  1096200, // Lv 47
  1161100, // Lv 48
  1229000, // Lv 49
  1300000, // Lv 50
  1380000, // Lv 51 cap sentinel
])

export const MAX_ARCANUM_CHARACTER_LEVEL = 50

export function getArcanumLevelXpThreshold(level: number): number {
  const lv = Math.trunc(level)
  if (lv <= 1) return 0
  if (lv < ARCANUM_EXPERIENCE_THRESHOLDS.length) {
    return ARCANUM_EXPERIENCE_THRESHOLDS[lv]!
  }
  return ARCANUM_EXPERIENCE_THRESHOLDS[ARCANUM_EXPERIENCE_THRESHOLDS.length - 1]! + (lv - 51) * 80000
}

export function computeArcanumLevelForXp(xp: number): number {
  const safeXp = Math.max(0, Math.trunc(xp))
  let lv = 1
  while (lv < MAX_ARCANUM_CHARACTER_LEVEL && safeXp >= getArcanumLevelXpThreshold(lv + 1)) {
    lv++
  }
  return lv
}

/**
 * Minimum governing attribute value required to invest `targetRank` (1..5) in any Arcanum skill.
 * Derived from `Arcanum.exe` `0x4C5F70` (`MAXIMUM_FOR_STAT` at `0x5B6FA4`).
 */
export function getRequiredAttributeForSkillRank(targetRank: number): number {
  const r = Math.max(1, Math.min(5, Math.trunc(targetRank)))
  return 3 + r * 3 // 1->6, 2->9, 3->12, 4->15, 5->18
}

export function getGoverningAttributeForSkill(skillId: CharacterSkillId | string): AttributeId {
  const normalized = skillId.replace(/_/g, '-')
  const def = CHARACTER_SKILLS.find(s => s.id === normalized)
  return def?.keyStat ?? 'dexterity'
}

export function evaluateSkillRankPrerequisite(
  skillId: CharacterSkillId | string,
  targetRank: number,
  attributes: Readonly<Partial<Record<AttributeId, number>>>,
): {
  readonly allowed: boolean
  readonly governingAttribute: AttributeId
  readonly currentStat: number
  readonly requiredStat: number
  readonly reason?: string
} {
  const governingAttribute = getGoverningAttributeForSkill(skillId)
  const currentStat = attributes[governingAttribute] ?? 8
  const requiredStat = getRequiredAttributeForSkillRank(targetRank)
  if (currentStat >= requiredStat) {
    return { allowed: true, governingAttribute, currentStat, requiredStat }
  }
  const attrLabel = governingAttribute.charAt(0).toUpperCase() + governingAttribute.slice(1)
  return {
    allowed: false,
    governingAttribute,
    currentStat,
    requiredStat,
    reason: `Requires ${attrLabel} ${requiredStat} for rank ${targetRank} (current: ${currentStat})`,
  }
}

export interface ExperienceMutableActor {
  level: number
  experiencePoints: number
  unspentPoints: number
  hitPoints: number
  maxHitPoints: number
  fatiguePoints: number
  maxFatigue: number
  attributes: Partial<Record<AttributeId, number>>
}

/**
 * Awards `xpDelta` XP using the canonical `ExperienceLevel.json` table, granting
 * 1 CP per level (+2 CP on multiples of 5) and updating derived max HP / Fatigue.
 */
export function advanceActorExperience(
  actor: ExperienceMutableActor,
  xpDelta: number,
): { readonly levelsGained: number; readonly pointsAwarded: number; readonly newLevel: number } {
  const add = Math.max(0, Math.trunc(xpDelta))
  if (add <= 0) return { levelsGained: 0, pointsAwarded: 0, newLevel: actor.level }
  const prevLv = Math.max(1, actor.level)
  actor.experiencePoints = Math.max(0, actor.experiencePoints + add)
  let pointsAwarded = 0
  while (
    actor.level < MAX_ARCANUM_CHARACTER_LEVEL &&
    actor.experiencePoints >= getArcanumLevelXpThreshold(actor.level + 1)
  ) {
    actor.level += 1
    const cp = actor.level % 5 === 0 ? 2 : 1
    actor.unspentPoints += cp
    pointsAwarded += cp
  }
  const levelsGained = actor.level - prevLv
  if (levelsGained > 0) {
    const lvAttrs = {} as Record<AttributeId, number>
    for (const id of ATTRIBUTE_IDS) lvAttrs[id] = actor.attributes[id] ?? 8
    const lvDerived = deriveCreatedStats(lvAttrs as Attributes, actor.level)
    const hpGain = Math.max(levelsGained * 2, lvDerived.maxHealth - actor.maxHitPoints)
    const ftGain = Math.max(levelsGained * 2, lvDerived.maxFatigue - actor.maxFatigue)
    actor.maxHitPoints = Math.max(actor.maxHitPoints + levelsGained * 2, lvDerived.maxHealth)
    actor.maxFatigue = Math.max(actor.maxFatigue + levelsGained * 2, lvDerived.maxFatigue)
    if (actor.hitPoints > 0) {
      actor.hitPoints = Math.min(actor.maxHitPoints, actor.hitPoints + hpGain)
      if (actor.fatiguePoints > 0) {
        actor.fatiguePoints = Math.min(actor.maxFatigue, actor.fatiguePoints + ftGain)
      }
    }
  }
  return { levelsGained, pointsAwarded, newLevel: actor.level }
}
