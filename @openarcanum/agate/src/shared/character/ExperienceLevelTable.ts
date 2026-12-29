// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Authentic Arcanum 1.0.7.4 Experience Level Table & Skill Governing Attribute Gates,
 * backed by external moddable `data/rules/level_progression.json`.
 */
import { getActiveExtendedRules } from '../editor/ExtendedModdableRulesCatalog'
import { deriveCreatedStats } from './CharacterCreation'
import { CHARACTER_SKILLS, type CharacterSkillId } from './CharacterSkills'
import { ATTRIBUTE_IDS, type AttributeId, type Attributes } from './NeutralStats'

export const ARCANUM_EXPERIENCE_THRESHOLDS: readonly number[] = new Proxy([] as number[], {
  get(_t, prop) {
    const live = getActiveExtendedRules().levelProgression.levelXpThresholds
    const val = Reflect.get(live, prop, live)
    return typeof val === 'function' ? val.bind(live) : val
  },
  has(_t, prop) {
    return Reflect.has(getActiveExtendedRules().levelProgression.levelXpThresholds, prop)
  },
  ownKeys() {
    return Reflect.ownKeys(getActiveExtendedRules().levelProgression.levelXpThresholds)
  },
  getOwnPropertyDescriptor(_t, prop) {
    const live = getActiveExtendedRules().levelProgression.levelXpThresholds
    if (prop === 'length') {
      return { value: live.length, writable: true, enumerable: false, configurable: false }
    }
    const desc = Reflect.getOwnPropertyDescriptor(live, prop)
    if (!desc) return undefined
    return 'value' in desc ? { ...desc, configurable: true, writable: true } : { ...desc, configurable: true }
  },
})

export const MAX_ARCANUM_CHARACTER_LEVEL = 50

export function getArcanumLevelXpThreshold(level: number): number {
  const thresholds = getActiveExtendedRules().levelProgression.levelXpThresholds
  const lv = Math.trunc(level)
  if (lv <= 1) return 0
  if (lv < thresholds.length) {
    return thresholds[lv]!
  }
  return (thresholds[thresholds.length - 1] ?? 1380000) + (lv - (thresholds.length - 1)) * 80000
}

export function computeArcanumLevelForXp(xp: number): number {
  const maxLv = getActiveExtendedRules().levelProgression.maxCharacterLevel
  const safeXp = Math.max(0, Math.trunc(xp))
  let lv = 1
  while (lv < maxLv && safeXp >= getArcanumLevelXpThreshold(lv + 1)) {
    lv++
  }
  return lv
}

/**
 * Minimum governing attribute value required to invest `targetRank` (1..5) in any Arcanum skill.
 */
export function getRequiredAttributeForSkillRank(targetRank: number): number {
  const gates = getActiveExtendedRules().levelProgression.skillRankAttributeGates
  const r = Math.max(1, Math.min(5, Math.trunc(targetRank)))
  return gates[r - 1] ?? 3 + r * 3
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
  purchasedHpPoints?: number
  purchasedFatiguePoints?: number
  bonusMaxHp?: number
  bonusMaxFatigue?: number
  baselineAttributes?: Record<string, number>
  baselineSkills?: Record<string, number>
  skills?: Readonly<Record<string, { readonly ranks: number }>>
}

export function advanceActorExperience(
  actor: ExperienceMutableActor,
  xpDelta: number,
): { readonly levelsGained: number; readonly pointsAwarded: number; readonly newLevel: number } {
  const lp = getActiveExtendedRules().levelProgression
  const add = Math.max(0, Math.trunc(xpDelta))
  if (add <= 0) return { levelsGained: 0, pointsAwarded: 0, newLevel: actor.level }
  const prevLv = Math.max(1, actor.level)
  actor.experiencePoints = Math.max(0, actor.experiencePoints + add)
  let pointsAwarded = 0
  while (actor.level < lp.maxCharacterLevel && actor.experiencePoints >= getArcanumLevelXpThreshold(actor.level + 1)) {
    actor.level += 1
    const cp = actor.level % lp.bonusCpEveryLevels === 0 ? 2 : 1
    actor.unspentPoints += cp
    pointsAwarded += cp
  }
  const levelsGained = actor.level - prevLv
  if (levelsGained > 0) {
    const lvAttrs = {} as Record<AttributeId, number>
    for (const id of ATTRIBUTE_IDS) lvAttrs[id] = actor.attributes[id] ?? 8
    const lvDerived = deriveCreatedStats(lvAttrs as Attributes, actor.level)
    const targetMaxHp =
      lvDerived.maxHealth + 4 * (actor.purchasedHpPoints ?? 0) + (actor.bonusMaxHp ?? 0)
    const targetMaxFt =
      lvDerived.maxFatigue + 4 * (actor.purchasedFatiguePoints ?? 0) + (actor.bonusMaxFatigue ?? 0)
    const hpGain = Math.max(levelsGained * 2, targetMaxHp - actor.maxHitPoints)
    const ftGain = Math.max(levelsGained * 2, targetMaxFt - actor.maxFatigue)
    actor.maxHitPoints = Math.max(actor.maxHitPoints + levelsGained * 2, targetMaxHp)
    actor.maxFatigue = Math.max(actor.maxFatigue + levelsGained * 2, targetMaxFt)
    if (actor.hitPoints > 0) {
      actor.hitPoints = Math.min(actor.maxHitPoints, actor.hitPoints + hpGain)
      if (actor.fatiguePoints > 0) {
        actor.fatiguePoints = Math.min(actor.maxFatigue, actor.fatiguePoints + ftGain)
      }
    }
    actor.baselineAttributes = { ...lvAttrs }
    if (actor.skills) {
      actor.baselineSkills = Object.fromEntries(
        Object.entries(actor.skills).map(([k, v]) => [k, v?.ranks ?? 0]),
      )
    }
  }
  return { levelsGained, pointsAwarded, newLevel: actor.level }
}
