// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-validated Arcanum 1.0.7.4 Social & Economy mechanics:
 * - Initial NPC Reaction: Beauty modifier ((BE - 8) * 4), Formal Wear (+20 for
 *   Smoking Jacket / Elegant Dress), and Good/Evil alignment clash.
 * - Haggle & Merchant Pricing: combines Haggle ranks, Apprentice/Expert/Master
 *   training perks, and live Merchant Reaction (0..100).
 * - Persuasion & Max Followers: floor(CH / 4) (min 1) + Expert Persuasion (+1),
 *   Master Persuasion prevents alignment-clash follower desertion.
 * - Gambling: Apprentice/Expert/Master payout & item-wager perks.
 */

export type SocialTrainingTier = 'none' | 'apprentice' | 'expert' | 'master'

export type ReactionBand =
  | 'Hate'
  | 'Suspicious'
  | 'Cold'
  | 'Neutral'
  | 'Courteous'
  | 'Friendly'
  | 'Love'

export function resolveOracleReactionBand(reaction: number): ReactionBand {
  const r = Math.max(0, Math.min(100, Math.round(reaction)))
  if (r < 20) return 'Hate'
  if (r < 35) return 'Suspicious'
  if (r < 50) return 'Cold'
  if (r < 65) return 'Neutral'
  if (r < 80) return 'Courteous'
  if (r < 95) return 'Friendly'
  return 'Love'
}

export interface OracleReactionInput {
  readonly baseReaction?: number
  readonly beauty: number
  readonly wearingFormalAttire: boolean
  readonly pcAlignment: number
  readonly npcAlignment: number
  readonly pcRace?: string
  readonly npcRace?: string
  readonly reputationDelta?: number
  readonly forceGoodReaction?: boolean
}

/**
 * Authentic Arcanum 1.0.7.4 racial reaction modifiers:
 * Half-Orc (-10), Half-Ogre (-5), Gnome (+5), Elf vs Dwarf rivalry (-10).
 */
export function computeOracleRacialReactionModifier(pcRace?: string, npcRace?: string): number {
  const pc = (pcRace ?? '').toLowerCase().trim()
  const npc = (npcRace ?? '').toLowerCase().trim()
  let delta = 0
  if (pc === 'half-orc' || pc === 'halforc') delta -= 10
  else if (pc === 'half-ogre' || pc === 'halfogre') delta -= 5
  else if (pc === 'gnome') delta += 5
  if ((pc === 'elf' && npc === 'dwarf') || (pc === 'dwarf' && npc === 'elf')) {
    delta -= 10
  }
  return delta
}

/**
 * Computes authentic Arcanum NPC Reaction score (1..100) from Beauty, formal attire,
 * Good/Evil alignment affinity, racial modifiers, reputation deltas, and Force Good Reaction Fate Point.
 */
export function computeOracleNpcReaction(input: OracleReactionInput): {
  readonly reaction: number
  readonly band: ReactionBand
  readonly beautyModifier: number
  readonly formalAttireBonus: number
  readonly alignmentDelta: number
  readonly racialDelta: number
  readonly reputationDelta: number
  readonly fateBoostApplied: boolean
} {
  const base = input.baseReaction ?? 50
  const beautyModifier = Math.round((input.beauty - 8) * 4)
  const formalAttireBonus = input.wearingFormalAttire ? 20 : 0
  let alignmentDelta = 0
  if (Math.abs(input.npcAlignment) >= 15 && Math.abs(input.pcAlignment) >= 15) {
    const sameSign = Math.sign(input.npcAlignment) === Math.sign(input.pcAlignment)
    alignmentDelta = sameSign ? 10 : -15
  }
  const racialDelta = computeOracleRacialReactionModifier(input.pcRace, input.npcRace)
  const reputationDelta = Number.isFinite(input.reputationDelta) ? Math.round(input.reputationDelta!) : 0
  const fateBoostApplied = input.forceGoodReaction === true
  let raw = base + beautyModifier + formalAttireBonus + alignmentDelta + racialDelta + reputationDelta
  if (fateBoostApplied) {
    raw = Math.max(85, raw + 35)
  }
  const reaction = Math.max(1, Math.min(100, raw))
  return {
    reaction,
    band: resolveOracleReactionBand(reaction),
    beautyModifier,
    formalAttireBonus,
    alignmentDelta,
    racialDelta,
    reputationDelta,
    fateBoostApplied,
  }
}

export interface OracleHagglePricingInput {
  readonly haggleRanks: number
  readonly haggleTraining: SocialTrainingTier
  readonly merchantReaction: number
}

export interface OracleHagglePricingResult {
  readonly buyMultiplier: number
  readonly sellMultiplier: number
  readonly merchantAcceptsAnyItem: boolean
  readonly refusesService: boolean
}

/**
 * Computes authentic Arcanum buy/sell price multipliers from Haggle ranks,
 * training tier (Apprentice/Expert/Master), and live merchant Reaction.
 */
export function computeOracleHagglePricing(input: OracleHagglePricingInput): OracleHagglePricingResult {
  const ranks = Math.max(0, Math.min(5, Math.round(input.haggleRanks)))
  const reaction = Math.max(0, Math.min(100, Math.round(input.merchantReaction)))
  const trainingBonus =
    input.haggleTraining === 'master'
      ? 0.15
      : input.haggleTraining === 'expert'
        ? 0.1
        : input.haggleTraining === 'apprentice'
          ? 0.05
          : 0
  // Reaction 50 is neutral (0); 100 gives +15% better prices; 0 gives -15% worse prices
  const reactionShift = ((reaction - 50) / 50) * 0.15

  const rawBuy = 1.25 - ranks * 0.07 - trainingBonus - reactionShift
  const rawSell = 0.4 + ranks * 0.07 + trainingBonus + reactionShift

  const buyMultiplier = Math.round(Math.max(0.65, Math.min(1.5, rawBuy)) * 100) / 100
  const sellMultiplier = Math.round(Math.max(0.2, Math.min(0.95, rawSell)) * 100) / 100
  const merchantAcceptsAnyItem = input.haggleTraining === 'master'
  const refusesService = !merchantAcceptsAnyItem && reaction < 20

  return {
    buyMultiplier,
    sellMultiplier,
    merchantAcceptsAnyItem,
    refusesService,
  }
}

export function computeOracleMaxFollowers(charisma: number, persuasionTraining: SocialTrainingTier): {
  readonly maxFollowers: number
  readonly ignoresAlignmentClash: boolean
} {
  const baseCap = Math.max(1, Math.floor(Math.max(1, charisma) / 4))
  const expertBonus = persuasionTraining === 'expert' || persuasionTraining === 'master' ? 1 : 0
  return {
    maxFollowers: baseCap + expertBonus,
    ignoresAlignmentClash: persuasionTraining === 'master',
  }
}

export function computeOracleGamblingBonus(
  wagerGold: number,
  gamblingTraining: SocialTrainingTier,
): {
  readonly payoutMultiplier: number
  readonly bonusRollReduction: number
  readonly eligibleForItemPrize: boolean
} {
  const payoutMultiplier =
    gamblingTraining === 'master' ? 1.5 : gamblingTraining === 'expert' ? 1.25 : 1.0
  const bonusRollReduction =
    gamblingTraining === 'master' ? 15 : gamblingTraining === 'expert' ? 10 : gamblingTraining === 'apprentice' ? 6 : 0
  const eligibleForItemPrize =
    gamblingTraining === 'master' || gamblingTraining === 'expert' || wagerGold >= 100
  return {
    payoutMultiplier,
    bonusRollReduction,
    eligibleForItemPrize,
  }
}
