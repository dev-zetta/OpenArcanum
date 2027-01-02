// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-validated Arcanum 1.0.7.4 Thievery mechanics:
 * - Pick Locks (docs/re/ORIGINAL_LOCKPICKING.md): Master halves positive DC,
 *   Expert/Master bypasses darkness penalty, Auto Skeleton Key (-15 DC) vs
 *   Crude Lockpicks (+10 DC), CatchingThief witness detection.
 * - Pick Pocket: Prowling/nighttime stealth bonuses, Master equipped-item theft,
 *   caught reaction penalty (-30) & witness hostility escalation.
 * - Prowling: Apprentice no lighting penalty, Expert full walk speed,
 *   Master stealth persistence (unless PE >= 20 or attack).
 * - Disarm Traps: Expert never triggers traps on failed disarm, Master can
 *   disarm magickal traps.
 */

export type SkillTrainingTier = 'none' | 'apprentice' | 'expert' | 'master'

export interface OracleLockpickContextInput {
  readonly rawDifficulty: number
  readonly training: SkillTrainingTier
  readonly hasAutoSkeletonKey: boolean
  readonly hasCrudeLockpicksOnly: boolean
  readonly isDarkOrNight: boolean
  readonly prowling: boolean
  readonly nearestWitnessDistance: number | null
}

export interface OracleLockpickContextResult {
  readonly effectiveDifficulty: number
  readonly lightingPenaltyApplied: number
  readonly masterHalvedDc: boolean
  readonly witnessDetected: boolean
  readonly witnessReactionPenalty: number
}

/**
 * Evaluates authentic Arcanum skill14 Lockpicking modifiers (docs/re/ORIGINAL_LOCKPICKING.md §2 & §6).
 */
export function evaluateOracleLockpickContext(input: OracleLockpickContextInput): OracleLockpickContextResult {
  let dc = Math.round(input.rawDifficulty)
  let masterHalvedDc = false

  // Master training halves positive lock DC; negative DC is retained verbatim.
  if (input.training === 'master' && dc > 0) {
    dc = Math.floor(dc / 2)
    masterHalvedDc = true
  }

  // Expert/Master bypass lighting penalty; Untrained/Apprentice suffer +15 DC in darkness.
  const lightingPenaltyApplied =
    input.isDarkOrNight && input.training !== 'expert' && input.training !== 'master' ? 15 : 0
  dc += lightingPenaltyApplied

  // Tool modifiers: Auto Skeleton Key (-15 DC), standard Lockpicks (0), Crude Lockpicks (+10 DC).
  if (input.hasAutoSkeletonKey) {
    dc -= 15
  } else if (input.hasCrudeLockpicksOnly) {
    dc += 10
  }

  const effectiveDifficulty = Math.max(5, dc)

  // CatchingThief witness check: nearby non-follower NPC within 12 tiles notices tampering unless prowling.
  const witnessDetected =
    !input.prowling && input.nearestWitnessDistance !== null && input.nearestWitnessDistance <= 12
  const witnessReactionPenalty = witnessDetected ? -20 : 0

  return {
    effectiveDifficulty,
    lightingPenaltyApplied,
    masterHalvedDc,
    witnessDetected,
    witnessReactionPenalty,
  }
}

export interface OraclePickpocketContextInput {
  readonly baseTargetPerception: number
  readonly training: SkillTrainingTier
  readonly prowling: boolean
  readonly isDarkOrNight: boolean
  readonly priorCaughtCount: number
  readonly currentReaction: number
}

export interface OraclePickpocketContextResult {
  readonly effectiveTargetPerception: number
  readonly canStealEquipped: boolean
  readonly reactionDeltaIfCaught: number
  readonly escalatesToHostileIfCaught: boolean
}

/**
 * Evaluates authentic Arcanum Pickpocket stealth/training adjustments and hostility escalation.
 */
export function evaluateOraclePickpocketContext(input: OraclePickpocketContextInput): OraclePickpocketContextResult {
  let effPe = Math.max(1, Math.round(input.baseTargetPerception))
  if (input.prowling) effPe -= 3
  if (input.isDarkOrNight) effPe -= 2
  if (input.training === 'apprentice') effPe -= 1
  else if (input.training === 'expert') effPe -= 2
  else if (input.training === 'master') effPe -= 3

  const reactionDeltaIfCaught = -30
  const postReaction = Math.max(1, input.currentReaction + reactionDeltaIfCaught)
  const escalatesToHostileIfCaught = postReaction <= 25 || input.priorCaughtCount >= 1

  return {
    effectiveTargetPerception: Math.max(1, effPe),
    canStealEquipped: input.training === 'master',
    reactionDeltaIfCaught,
    escalatesToHostileIfCaught,
  }
}

export interface OracleProwlMovementResult {
  readonly allowedWhileRunning: boolean
  readonly lightingPenalty: number
  readonly speedMultiplier: number
  readonly spriteAlpha: number
}

/**
 * Evaluates authentic Arcanum Prowling training perks (Apprentice/Expert/Master, 0x42EDC0):
 * - Apprentice removes the +15 lit-area penalty.
 * - Expert/Master restores full Walk gait speed (`1.0x`).
 * - Master allows Running while remaining concealed (`allowedWhileRunning: true`).
 */
export function evaluateOracleProwlMovement(
  training: SkillTrainingTier,
  isLitArea: boolean,
): OracleProwlMovementResult {
  const lightingPenalty = isLitArea && training === 'none' ? 15 : 0
  const speedMultiplier = training === 'expert' || training === 'master' ? 1.0 : 0.65
  return {
    allowedWhileRunning: training === 'master',
    lightingPenalty,
    speedMultiplier,
    spriteAlpha: 0.52,
  }
}

export interface OracleDisarmTrapInput {
  readonly training: SkillTrainingTier
  readonly isMagickalTrap: boolean
  readonly serverDisarmed: boolean
  readonly serverTriggered: boolean
}

export interface OracleDisarmTrapResult {
  readonly disarmed: boolean
  readonly triggered: boolean
  readonly blockedByMagickalTrap: boolean
  readonly preventedDetonationByExpert: boolean
}

/**
 * Evaluates authentic Arcanum Disarm Traps training rules:
 * - Magickal traps require Master Disarm Traps (or Dispel Magick).
 * - Expert/Master Disarm Traps never detonate a trap on a failed attempt.
 */
export function evaluateOracleDisarmTrapOutcome(input: OracleDisarmTrapInput): OracleDisarmTrapResult {
  if (input.isMagickalTrap && input.training !== 'master') {
    return {
      disarmed: false,
      triggered: false,
      blockedByMagickalTrap: true,
      preventedDetonationByExpert: false,
    }
  }
  if (input.serverDisarmed) {
    return {
      disarmed: true,
      triggered: false,
      blockedByMagickalTrap: false,
      preventedDetonationByExpert: false,
    }
  }
  const hasExpertProtection = input.training === 'expert' || input.training === 'master'
  if (input.serverTriggered && hasExpertProtection) {
    return {
      disarmed: false,
      triggered: false,
      blockedByMagickalTrap: false,
      preventedDetonationByExpert: true,
    }
  }
  return {
    disarmed: false,
    triggered: input.serverTriggered,
    blockedByMagickalTrap: false,
    preventedDetonationByExpert: false,
  }
}
