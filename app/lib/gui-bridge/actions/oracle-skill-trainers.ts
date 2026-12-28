// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-validated Arcanum 1.0.7.4 NPC Skill Training Catalog & Eligibility (Manual pp. 46–48):
 * - Apprentice (Tier 1): requires >= 1 invested rank (internal >= 4), costs 100 gold.
 *   Taught by town guards, shopkeepers, bartenders, healers, and smiths.
 * - Expert (Tier 2): requires Apprentice + >= 3 invested ranks (internal >= 12), costs 500 gold.
 *   Taught by regional specialists (Doc Roberts, Hervor, Blackroot/Tarant/Ashbury experts).
 * - Master (Tier 3): requires Expert + 5 invested ranks (internal 20) + Mastery Quest.
 */
export type CharacterSkillId =
  | 'bow'
  | 'dodge'
  | 'melee'
  | 'throwing'
  | 'backstab'
  | 'pick-pocket'
  | 'prowling'
  | 'spot-trap'
  | 'gambling'
  | 'haggle'
  | 'heal'
  | 'persuasion'
  | 'repair'
  | 'firearms'
  | 'pick-locks'
  | 'disarm-traps'

export type SkillTierLabel = 'none' | 'apprentice' | 'expert' | 'master'

export interface NpcTrainerOffer {
  readonly skillId: CharacterSkillId
  readonly maxTier: 'apprentice' | 'expert' | 'master'
  readonly feeForTier: (tier: 'apprentice' | 'expert' | 'master') => number
}

import { getActiveExtendedRules, matchNpcTrainerRule } from '@openarcanum/agate/moddable-rules'

export function standardTrainingFee(tier: 'apprentice' | 'expert' | 'master'): number {
  const tiers = getActiveExtendedRules().trainingTiers
  const found = tiers.find(t => t.name === tier)
  if (found) return found.goldCost
  if (tier === 'apprentice') return 100
  if (tier === 'expert') return 500
  return 0
}

export function requiredRanksForTrainingTier(tier: 'apprentice' | 'expert' | 'master'): number {
  const tiers = getActiveExtendedRules().trainingTiers
  const found = tiers.find(t => t.name === tier)
  if (found) return found.minSkillPoints
  if (tier === 'apprentice') return 1
  if (tier === 'expert') return 3
  return 5
}

export function nextTrainingTier(current: SkillTierLabel): 'apprentice' | 'expert' | 'master' | null {
  if (current === 'none') return 'apprentice'
  if (current === 'apprentice') return 'expert'
  if (current === 'expert') return 'master'
  return null
}

/**
 * Resolves which skills and maximum training tier an NPC can teach from
 * external moddable `data/rules/skill_training_and_schemes.json` + `db-overrides/trainers/<id>.json`.
 */
export function resolveNpcTrainerCatalog(npcName: string): {
  readonly skills: readonly CharacterSkillId[]
  readonly maxTier: 'apprentice' | 'expert' | 'master'
} {
  const rule = matchNpcTrainerRule(npcName)
  return {
    skills: rule.skills as readonly CharacterSkillId[],
    maxTier: rule.maxTier,
  }
}

const TIER_ORDER: Record<SkillTierLabel, number> = {
  none: 0,
  apprentice: 1,
  expert: 2,
  master: 3,
}

/**
 * Picks the best skill in the player's build that this NPC can currently upgrade.
 */
export function selectBestTrainableSkill(input: {
  readonly npcName: string
  readonly requestedSkill?: string
  readonly heroGold: number
  readonly skills: Readonly<Record<string, { readonly ranks: number; readonly training: SkillTierLabel }>>
}): {
  readonly eligible: boolean
  readonly skillId: CharacterSkillId | null
  readonly targetTier: 'apprentice' | 'expert' | 'master' | null
  readonly fee: number
  readonly reason?: string
} {
  const catalog = resolveNpcTrainerCatalog(input.npcName)
  const maxOrder = TIER_ORDER[catalog.maxTier]
  const reqNorm = input.requestedSkill ? (input.requestedSkill.replace(/_/g, '-') as CharacterSkillId) : null

  const candidates = reqNorm ? catalog.skills.filter(s => s === reqNorm) : catalog.skills
  if (candidates.length === 0) {
    return {
      eligible: false,
      skillId: null,
      targetTier: null,
      fee: 0,
      reason: `${input.npcName} does not teach ${input.requestedSkill ?? 'that skill'}.`,
    }
  }

  let bestInsufficientGold: {
    skillId: CharacterSkillId
    tier: 'apprentice' | 'expert' | 'master'
    fee: number
  } | null = null
  let bestNeedsRanks: { skillId: CharacterSkillId; tier: 'apprentice' | 'expert' | 'master'; needed: number } | null =
    null

  for (const skillId of candidates) {
    const st = input.skills[skillId] ??
      input.skills[skillId.replace(/-/g, '_')] ?? { ranks: 0, training: 'none' as const }
    const next = nextTrainingTier(st.training)
    if (!next) continue
    if (TIER_ORDER[next] > maxOrder) continue
    const neededRanks = requiredRanksForTrainingTier(next)
    if (st.ranks < neededRanks) {
      if (!bestNeedsRanks && st.ranks > 0) {
        bestNeedsRanks = { skillId, tier: next, needed: neededRanks }
      }
      continue
    }
    const fee = standardTrainingFee(next)
    if (input.heroGold < fee) {
      if (!bestInsufficientGold) bestInsufficientGold = { skillId, tier: next, fee }
      continue
    }
    return { eligible: true, skillId, targetTier: next, fee }
  }

  if (bestInsufficientGold) {
    return {
      eligible: false,
      skillId: bestInsufficientGold.skillId,
      targetTier: bestInsufficientGold.tier,
      fee: bestInsufficientGold.fee,
      reason: `Need ${bestInsufficientGold.fee} gold for ${bestInsufficientGold.tier} ${bestInsufficientGold.skillId} training (have ${input.heroGold}g).`,
    }
  }
  if (bestNeedsRanks) {
    return {
      eligible: false,
      skillId: bestNeedsRanks.skillId,
      targetTier: bestNeedsRanks.tier,
      fee: standardTrainingFee(bestNeedsRanks.tier),
      reason: `Invest at least ${bestNeedsRanks.needed} rank(s) in ${bestNeedsRanks.skillId} before ${bestNeedsRanks.tier} training.`,
    }
  }
  return {
    eligible: false,
    skillId: null,
    targetTier: null,
    fee: 0,
    reason: `Invest at least 1 rank in a skill taught by ${input.npcName} (${catalog.skills.slice(0, 4).join(', ')}) to train.`,
  }
}
