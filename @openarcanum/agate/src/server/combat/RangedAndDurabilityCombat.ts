// SPDX-License-Identifier: GPL-3.0-or-later
import type { CharacterBasicTrainingTier } from '../../shared/character/CharacterSkills'

export type RangedWeaponKind = 'bow' | 'firearm' | 'thrown'

export interface RangedWeaponSpec {
  readonly itemId: string
  readonly kind: RangedWeaponKind
  readonly maxRangeTiles: number
  readonly ammoPerShot: number
  readonly ammoType: 'arrows' | 'bullets' | 'fuel' | 'charges' | 'none'
  readonly minDamage: number
  readonly maxDamage: number
  readonly apCost: number
}

export interface RangedAttackModifiers {
  readonly baseHitChance: number
  readonly distanceTiles: number
  readonly lightLevel: number // 0 (dark) .. 100 (bright)
  readonly targetInCover: boolean
  readonly trainingTier: CharacterBasicTrainingTier
  readonly ammoAvailable: number
  readonly weaponBroken: boolean
}

export interface RangedAttackEvaluation {
  readonly allowed: boolean
  readonly code?: 'WEAPON_BROKEN' | 'OUT_OF_RANGE' | 'OUT_OF_AMMO'
  readonly effectiveHitChance: number
  readonly projectilesFired: number
  readonly ammoConsumed: number
  readonly weaponReturnsToHand: boolean
}

export function evaluateRangedAttack(weapon: RangedWeaponSpec, mod: RangedAttackModifiers): RangedAttackEvaluation {
  if (mod.weaponBroken) {
    return Object.freeze({
      allowed: false,
      code: 'WEAPON_BROKEN',
      effectiveHitChance: 0,
      projectilesFired: 0,
      ammoConsumed: 0,
      weaponReturnsToHand: false,
    })
  }
  const effectiveMaxRange =
    weapon.kind === 'thrown' && mod.trainingTier >= 1 ? weapon.maxRangeTiles + 4 : weapon.maxRangeTiles
  if (mod.distanceTiles > effectiveMaxRange) {
    return Object.freeze({
      allowed: false,
      code: 'OUT_OF_RANGE',
      effectiveHitChance: 0,
      projectilesFired: 0,
      ammoConsumed: 0,
      weaponReturnsToHand: false,
    })
  }
  const projectilesFired = weapon.kind === 'bow' && mod.trainingTier >= 2 ? 2 : 1
  const ammoConsumed = weapon.ammoType === 'none' ? 0 : weapon.ammoPerShot * projectilesFired
  if (ammoConsumed > mod.ammoAvailable) {
    return Object.freeze({
      allowed: false,
      code: 'OUT_OF_AMMO',
      effectiveHitChance: 0,
      projectilesFired: 0,
      ammoConsumed: 0,
      weaponReturnsToHand: false,
    })
  }

  let rangePenalty = Math.max(0, Math.floor((mod.distanceTiles - 2) * 2))
  if (
    (weapon.kind === 'bow' && mod.trainingTier >= 3) ||
    (weapon.kind === 'firearm' && mod.trainingTier >= 3) ||
    (weapon.kind === 'thrown' && mod.trainingTier >= 2)
  ) {
    rangePenalty = 0
  } else if (weapon.kind === 'firearm' && mod.trainingTier >= 1) {
    rangePenalty = Math.floor(rangePenalty / 2)
  }

  let lightPenalty = Math.max(0, Math.floor((100 - mod.lightLevel) / 4))
  let coverPenalty = mod.targetInCover ? 15 : 0
  if (weapon.kind === 'firearm' && mod.trainingTier >= 2) {
    lightPenalty = Math.floor(lightPenalty / 2)
    coverPenalty = Math.floor(coverPenalty / 2)
  }

  const effectiveHitChance = Math.max(5, Math.min(95, mod.baseHitChance - rangePenalty - lightPenalty - coverPenalty))
  const weaponReturnsToHand = weapon.kind === 'thrown' && mod.trainingTier >= 3
  return Object.freeze({
    allowed: true,
    effectiveHitChance,
    projectilesFired,
    ammoConsumed,
    weaponReturnsToHand,
  })
}

export interface ItemDurabilityState {
  readonly itemId: string
  readonly condition: number
  readonly maxCondition: number
  readonly broken: boolean
}

export function applyItemWear(state: ItemDurabilityState, wearPoints: number): ItemDurabilityState {
  const nextCondition = Math.max(0, state.condition - Math.max(0, Math.trunc(wearPoints)))
  return Object.freeze({
    itemId: state.itemId,
    condition: nextCondition,
    maxCondition: state.maxCondition,
    broken: nextCondition <= 0,
  })
}

/**
 * Authoritative Repair skill execution (F12). Higher Repair training mitigates
 * permanent max-condition degradation; Master Repair incurs zero max loss.
 */
export function repairItemDurability(
  state: ItemDurabilityState,
  repairSkillRank: number, // 0..20
  repairTrainingTier: CharacterBasicTrainingTier,
): ItemDurabilityState {
  const missing = state.maxCondition - state.condition
  if (missing <= 0) return state
  const penaltyRate =
    repairTrainingTier >= 3
      ? 0
      : repairTrainingTier === 2
        ? 0.05
        : repairTrainingTier === 1
          ? 0.12
          : Math.max(0.15, 0.35 - repairSkillRank * 0.01)
  const maxLoss = Math.floor(missing * penaltyRate)
  const nextMax = Math.max(1, state.maxCondition - maxLoss)
  return Object.freeze({
    itemId: state.itemId,
    condition: nextMax,
    maxCondition: nextMax,
    broken: false,
  })
}
