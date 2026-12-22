// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-validated Arcanum 1.0.7.4 Survival & Pagan God Blessings rules:
 * - Repair Skill: permanent max-durability wear shrinks by training tier
 *   (Untrained -8, Apprentice -4, Expert -2, Master 0 loss + full 100/100 restore).
 * - Medical Heal Skill: Bandages grant +50% HP, Expert mends injuries scarlessly,
 *   Master restores full HP + purges poison + erases all scars.
 * - Ancient Pagan Gods 3-Circle Offering Chain (Lesser -> Greater -> All-Father Velorien).
 */

export type SurvivalTrainingTier = 'none' | 'apprentice' | 'expert' | 'master'

export interface OracleRepairOutcome {
  readonly nextCondition: number
  readonly nextMaxCondition: number
  readonly permanentWearLoss: number
  readonly canRepairMagickal: boolean
}

export function evaluateOracleRepairOutcome(options: {
  readonly currentCondition: number
  readonly currentMaxCondition: number
  readonly repairRanks: number
  readonly training: SurvivalTrainingTier
  readonly fateCritical?: boolean
}): OracleRepairOutcome {
  const curMax = Math.max(10, Math.min(100, Math.round(options.currentMaxCondition)))
  const curCond = Math.max(0, Math.min(curMax, Math.round(options.currentCondition)))
  if (options.training === 'master' || options.fateCritical) {
    return {
      nextCondition: 100,
      nextMaxCondition: 100,
      permanentWearLoss: 0,
      canRepairMagickal: true,
    }
  }
  const wearLoss =
    options.training === 'expert' ? 2 : options.training === 'apprentice' ? 4 : 8
  const nextMax = Math.max(15, curMax - wearLoss)
  const repairGain = Math.max(15, 20 + Math.max(1, options.repairRanks) * 16)
  const nextCondition = Math.min(nextMax, curCond + repairGain)
  return {
    nextCondition,
    nextMaxCondition: nextMax,
    permanentWearLoss: curMax - nextMax,
    canRepairMagickal: options.training === 'expert',
  }
}

export interface OracleMedicalHealOutcome {
  readonly healedHp: number
  readonly curesInjuriesScarlessly: boolean
  readonly erasesExistingScars: boolean
  readonly curesAllPoison: boolean
}

export function evaluateOracleMedicalHeal(options: {
  readonly healRanks: number
  readonly training: SurvivalTrainingTier
  readonly hasBandages: boolean
  readonly missingHp: number
}): OracleMedicalHealOutcome {
  if (options.training === 'master') {
    return {
      healedHp: Math.max(25, Math.round(options.missingHp)),
      curesInjuriesScarlessly: true,
      erasesExistingScars: true,
      curesAllPoison: true,
    }
  }
  const baseHeal = Math.max(6, 5 + Math.max(0, options.healRanks) * 6)
  const trainingBonus = options.training === 'expert' ? 12 : options.training === 'apprentice' ? 6 : 0
  const bandageMult = options.hasBandages ? 1.5 : 1.0
  const healedHp = Math.max(1, Math.round((baseHeal + trainingBonus) * bandageMult))
  return {
    healedHp,
    curesInjuriesScarlessly: options.training === 'expert',
    erasesExistingScars: options.training === 'expert',
    curesAllPoison: options.training === 'expert' || options.healRanks >= 2,
  }
}

export type PaganGodCircle = 1 | 2 | 3

export interface PaganAltarEvaluation {
  readonly allowed: boolean
  readonly circle: PaganGodCircle
  readonly grantsVelorienUltimate: boolean
  readonly reason?: string
}

const CIRCLE_2_PREREQS: Readonly<Record<string, readonly string[]>> = {
  moorindal: ['terel', 'makaal', 'alberich', 'geshtianna'],
  kaitan: ['halcyon', 'torg', 'bolo', 'kerlin'],
  halcyon: ['terel', 'makaal', 'alberich', 'geshtianna'],
}

/**
 * Validates the authentic Arcanum 3-circle Pagan God offering chain:
 * Circle 1 (Lesser) -> Circle 2 (Greater) -> Circle 3 (Velorien's Blessing).
 */
export function evaluateOraclePaganAltarChain(
  altarKey: string,
  completedAltarKeys: ReadonlySet<string>,
): PaganAltarEvaluation {
  const key = altarKey.trim().toLowerCase()
  if (key === 'velorien') {
    const hasGreater =
      completedAltarKeys.has('moorindal') ||
      completedAltarKeys.has('kaitan') ||
      completedAltarKeys.has('halcyon')
    if (!hasGreater || completedAltarKeys.size < 4) {
      return {
        allowed: false,
        circle: 3,
        grantsVelorienUltimate: false,
        reason: 'Velorien requires completing Lesser and Greater Pagan God offerings first.',
      }
    }
    return { allowed: true, circle: 3, grantsVelorienUltimate: true }
  }
  const prereqs = CIRCLE_2_PREREQS[key]
  if (prereqs) {
    const completedAnyLesser = prereqs.some(p => completedAltarKeys.has(p))
    if (!completedAnyLesser) {
      return {
        allowed: false,
        circle: 2,
        grantsVelorienUltimate: false,
        reason: `Complete a Lesser Circle altar (${prereqs.join(', ')}) before offering to ${key}.`,
      }
    }
    return { allowed: true, circle: 2, grantsVelorienUltimate: false }
  }
  return { allowed: true, circle: 1, grantsVelorienUltimate: false }
}
