// SPDX-License-Identifier: GPL-3.0-or-later
import type { CharacterBasicTrainingTier } from '../../shared/character/CharacterSkills'

export type CalledShotZone = 'torso' | 'head' | 'arm' | 'leg'

export const CALLED_SHOT_HIT_PENALTY: Readonly<Record<CalledShotZone, number>> = Object.freeze({
  torso: 0,
  head: 30,
  arm: 20,
  leg: 20,
})

export function calledShotHitPenalty(zone: CalledShotZone, meleeMaster: boolean): number {
  if (zone === 'torso' || meleeMaster) return 0
  return CALLED_SHOT_HIT_PENALTY[zone]
}

export interface CriticalOutcome {
  readonly kind: 'critical-success' | 'critical-failure'
  readonly damageMultiplier: number
  readonly effect:
    | 'none'
    | 'stun'
    | 'knockdown'
    | 'disarm'
    | 'scar'
    | 'crippled-arm'
    | 'crippled-leg'
    | 'head-trauma'
    | 'self-hit'
    | 'weapon-break'
    | 'drop-weapon'
  readonly wearPenalty: number
}

/** Deterministic critical resolution using a caller-supplied 0..99 roll. */
export function resolveCriticalSuccess(zone: CalledShotZone, roll0to99: number): CriticalOutcome {
  if (zone === 'head') {
    if (roll0to99 >= 70)
      return Object.freeze({ kind: 'critical-success', damageMultiplier: 2.5, effect: 'head-trauma', wearPenalty: 0 })
    return Object.freeze({ kind: 'critical-success', damageMultiplier: 2, effect: 'stun', wearPenalty: 0 })
  }
  if (zone === 'arm') {
    if (roll0to99 >= 60)
      return Object.freeze({ kind: 'critical-success', damageMultiplier: 1.5, effect: 'disarm', wearPenalty: 0 })
    return Object.freeze({ kind: 'critical-success', damageMultiplier: 1.5, effect: 'crippled-arm', wearPenalty: 0 })
  }
  if (zone === 'leg') {
    if (roll0to99 >= 50)
      return Object.freeze({ kind: 'critical-success', damageMultiplier: 1.5, effect: 'knockdown', wearPenalty: 0 })
    return Object.freeze({ kind: 'critical-success', damageMultiplier: 1.5, effect: 'crippled-leg', wearPenalty: 0 })
  }
  if (roll0to99 >= 80)
    return Object.freeze({ kind: 'critical-success', damageMultiplier: 2, effect: 'scar', wearPenalty: 0 })
  return Object.freeze({ kind: 'critical-success', damageMultiplier: 2, effect: 'none', wearPenalty: 0 })
}

export function resolveCriticalFailure(roll0to99: number, meleeOrDodgeExpert: boolean): CriticalOutcome {
  if (meleeOrDodgeExpert) {
    return Object.freeze({ kind: 'critical-failure', damageMultiplier: 0, effect: 'none', wearPenalty: 0 })
  }
  if (roll0to99 >= 85)
    return Object.freeze({ kind: 'critical-failure', damageMultiplier: 0, effect: 'weapon-break', wearPenalty: 25 })
  if (roll0to99 >= 60)
    return Object.freeze({ kind: 'critical-failure', damageMultiplier: 0, effect: 'drop-weapon', wearPenalty: 5 })
  if (roll0to99 >= 30)
    return Object.freeze({ kind: 'critical-failure', damageMultiplier: 0.5, effect: 'self-hit', wearPenalty: 2 })
  return Object.freeze({ kind: 'critical-failure', damageMultiplier: 0, effect: 'none', wearPenalty: 1 })
}

export interface ActorVitalsState {
  readonly actorId: string
  readonly hp: number
  readonly maxHp: number
  readonly fatigue: number
  readonly maxFatigue: number
  readonly poisonLevel: number
  readonly alive: boolean
  readonly conscious: boolean
}

export function tickPoison(vitals: ActorVitalsState): ActorVitalsState {
  if (!vitals.alive || vitals.poisonLevel <= 0) return vitals
  const damage = Math.max(1, Math.ceil(vitals.poisonLevel / 10))
  const nextHp = Math.max(0, vitals.hp - damage)
  const nextPoison = Math.max(0, vitals.poisonLevel - damage)
  const alive = nextHp > 0
  return Object.freeze({
    ...vitals,
    hp: nextHp,
    poisonLevel: alive ? nextPoison : 0,
    alive,
    conscious: alive && vitals.conscious,
  })
}

export function applyMedicalHeal(
  target: ActorVitalsState,
  healSkillRank: number,
  healTrainingTier: CharacterBasicTrainingTier,
  techAptitudeFactor = 1,
): { readonly vitals: ActorVitalsState; readonly healedHp: number; readonly curesScars: boolean } {
  if (!target.alive) {
    throw Object.assign(new Error('Medical supplies cannot heal a dead actor; resurrection is required'), {
      code: 'TARGET_DEAD',
    })
  }
  const baseHeal = Math.max(4, Math.floor((10 + healSkillRank * 2 + healTrainingTier * 8) * techAptitudeFactor))
  const nextHp = healTrainingTier >= 3 ? target.maxHp : Math.min(target.maxHp, target.hp + baseHeal)
  return Object.freeze({
    vitals: Object.freeze({ ...target, hp: nextHp }),
    healedHp: nextHp - target.hp,
    curesScars: healTrainingTier >= 2,
  })
}

/**
 * Authoritative resurrection (F23 & F47 multiplayer death rules). Reconnecting
 * never resurrects or heals a dead actor; only an explicit resurrection source
 * restores life with bounded starting HP/fatigue.
 */
export function resurrectActor(
  target: ActorVitalsState,
  source: 'spell:resurrect' | 'scroll:resurrect' | 'tech:reanimator' | 'host:respawn',
): ActorVitalsState {
  if (target.alive) {
    throw Object.assign(new Error('Target actor is already alive'), { code: 'ALREADY_ALIVE' })
  }
  const ratio =
    source === 'spell:resurrect' || source === 'scroll:resurrect' ? 0.5 : source === 'tech:reanimator' ? 0.4 : 0.25
  return Object.freeze({
    ...target,
    hp: Math.max(1, Math.floor(target.maxHp * ratio)),
    fatigue: Math.max(1, Math.floor(target.maxFatigue * ratio)),
    poisonLevel: 0,
    alive: true,
    conscious: true,
  })
}
