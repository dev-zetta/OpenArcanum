// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-Validated Arcanum Advanced Combat & Tactical Spell Mechanics.
 *
 * Implements:
 *  - Backstab (Prowling melee blade attacks with rank/training multiplier + auto-crit)
 *  - Critical Hit & Critical Miss outcome tables (Knockdown, Stun, Armor Sunder, Slip/Self-Hit/Weapon Wear)
 *  - Fatigue = 0 Unconsciousness state & recovery threshold
 *  - Tactical & Persistent Spell classification (Wall of Fire/Force/Stone, Entangle, Stun,
 *    Charm/Dominate Will, Invisibility, Haste/Tempus Fugit, Reflective Shield, Resurrect)
 */

export interface BackstabInput {
  readonly prowling: boolean
  readonly isMeleeWeapon: boolean
  readonly isDaggerOrSword: boolean
  readonly backstabRanks: number
  readonly backstabTraining: 'none' | 'apprentice' | 'expert' | 'master'
}

export interface BackstabResult {
  readonly triggered: boolean
  readonly damageMultiplier: number
  readonly guaranteedCrit: boolean
}

export type CritHitEffectKind = 'knockdown' | 'stun' | 'armor-sunder' | 'cripple'
export type CritMissEffectKind = 'slip-prone' | 'self-hit' | 'weapon-wear' | 'fumble'

export interface CritHitOutcome {
  readonly kind: CritHitEffectKind
  readonly label: string
  readonly extraDamageMultiplier: number
  readonly durationMs: number
}

export interface CritMissOutcome {
  readonly kind: CritMissEffectKind
  readonly label: string
  readonly selfDamage: number
  readonly durabilityLoss: number
  readonly loseTurn: boolean
}

export type TacticalSpellKind =
  | 'wall-hazard'
  | 'entangle'
  | 'stun'
  | 'charm'
  | 'invisibility'
  | 'haste'
  | 'reflective-shield'
  | 'resurrect'

export interface TacticalSpellEffect {
  readonly kind: TacticalSpellKind
  readonly durationMs: number
  readonly dotDamagePerTick: number
  readonly radiusTiles: number
  readonly label: string
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

/**
 * Evaluates Arcanum's Backstab mechanic when attacking with a melee blade while Prowling.
 * Apprentice+ allows swords/axes as well as daggers; Master grants 3.0x damage & auto-crit.
 */
export function computeOracleBackstab(input: BackstabInput): BackstabResult {
  if (!input.prowling || !input.isMeleeWeapon) {
    return { triggered: false, damageMultiplier: 1, guaranteedCrit: false }
  }
  const tier =
    input.backstabTraining === 'master'
      ? 3
      : input.backstabTraining === 'expert'
        ? 2
        : input.backstabTraining === 'apprentice'
          ? 1
          : 0
  if (!input.isDaggerOrSword && tier < 1) {
    return { triggered: false, damageMultiplier: 1, guaranteedCrit: false }
  }
  const ranks = clamp(Math.trunc(input.backstabRanks), 0, 20)
  const mult = Number(clamp(1.5 + ranks * 0.25 + tier * 0.25, 1.5, 3.0).toFixed(2))
  return {
    triggered: true,
    damageMultiplier: mult,
    guaranteedCrit: ranks >= 2 || tier >= 1,
  }
}

/** Rolls an authentic Arcanum Critical Hit secondary effect from a 0..99 roll. */
export function rollOracleCritHitEffect(roll0to99?: number): CritHitOutcome {
  const r = roll0to99 !== undefined ? clamp(Math.trunc(roll0to99), 0, 99) : Math.floor(Math.random() * 100)
  if (r < 25) {
    return { kind: 'knockdown', label: 'KNOCKED DOWN!', extraDamageMultiplier: 1.0, durationMs: 3200 }
  }
  if (r < 50) {
    return { kind: 'stun', label: 'STUNNED!', extraDamageMultiplier: 1.0, durationMs: 2600 }
  }
  if (r < 75) {
    return { kind: 'armor-sunder', label: 'ARMOR SUNDERED!', extraDamageMultiplier: 1.35, durationMs: 0 }
  }
  return { kind: 'cripple', label: 'CRIPPLING CRIT!', extraDamageMultiplier: 1.2, durationMs: 2000 }
}

/** Rolls an authentic Arcanum Critical Miss outcome from a 0..99 roll. */
export function rollOracleCritMissEffect(roll0to99?: number): CritMissOutcome {
  const r = roll0to99 !== undefined ? clamp(Math.trunc(roll0to99), 0, 99) : Math.floor(Math.random() * 100)
  if (r < 30) {
    return { kind: 'slip-prone', label: 'SLIPPED PRONE!', selfDamage: 1, durabilityLoss: 0, loseTurn: true }
  }
  if (r < 60) {
    return { kind: 'self-hit', label: 'HIT SELF!', selfDamage: 3, durabilityLoss: 2, loseTurn: false }
  }
  if (r < 85) {
    return { kind: 'weapon-wear', label: 'WEAPON DAMAGED!', selfDamage: 0, durabilityLoss: 12, loseTurn: false }
  }
  return { kind: 'fumble', label: 'FUMBLED!', selfDamage: 0, durabilityLoss: 4, loseTurn: true }
}

/** Evaluates Arcanum Fatigue = 0 Unconsciousness (knocked out until Fatigue > 5). */
export function evaluateFatigueUnconsciousness(fatigue: number, wasUnconscious: boolean): boolean {
  if (fatigue <= 0) return true
  if (wasUnconscious) return fatigue < 5
  return false
}

/** Classifies Arcanum's tactical & persistent-world spells into concrete runtime behaviors. */
export function classifyTacticalSpellEffect(spellName: string): TacticalSpellEffect | null {
  const l = spellName.toLowerCase()
  if (/wall of fire|wall of force|wall of stone|hellgate|earthquake|fireflash/i.test(l)) {
    const isWall = /wall of/i.test(l)
    return {
      kind: 'wall-hazard',
      durationMs: isWall ? 9000 : 4500,
      dotDamagePerTick: /wall of fire|hellgate/i.test(l) ? 5 : 3,
      radiusTiles: isWall ? 2.5 : 3.0,
      label: isWall ? spellName : `${spellName} Burning Ground`,
    }
  }
  if (/entangle|web|root|hold/i.test(l)) {
    return { kind: 'entangle', durationMs: 6000, dotDamagePerTick: 0, radiusTiles: 2.0, label: 'ENTANGLED!' }
  }
  if (/\bstun\b|jolt|mind marvel|bolt of lightning/i.test(l) && /\bstun\b/i.test(l)) {
    return { kind: 'stun', durationMs: 4500, dotDamagePerTick: 0, radiusTiles: 1.5, label: 'STUNNED!' }
  }
  if (/charm|dominate will|mind control/i.test(l)) {
    return { kind: 'charm', durationMs: 20000, dotDamagePerTick: 0, radiusTiles: 1.5, label: 'CHARMED!' }
  }
  if (/invisib/i.test(l)) {
    return { kind: 'invisibility', durationMs: 25000, dotDamagePerTick: 0, radiusTiles: 0, label: 'INVISIBLE!' }
  }
  if (/haste|tempus fugit/i.test(l)) {
    return { kind: 'haste', durationMs: 20000, dotDamagePerTick: 0, radiusTiles: 0, label: 'HASTED!' }
  }
  if (/reflective shield|reflection/i.test(l)) {
    return { kind: 'reflective-shield', durationMs: 20000, dotDamagePerTick: 0, radiusTiles: 0, label: 'REFLECTIVE SHIELD!' }
  }
  if (/resurrect/i.test(l)) {
    return { kind: 'resurrect', durationMs: 0, dotDamagePerTick: 0, radiusTiles: 2.5, label: 'RESURRECTED!' }
  }
  return null
}

export interface OracleCritMissOutcome {
  readonly kind: 'weapon-damage' | 'self-hit' | 'fatigue-strain' | 'crippled-arm' | 'scar'
  readonly weaponConditionLoss: number
  readonly selfHpDamage: number
  readonly selfFatigueDamage: number
  readonly injuryKind: 'crippled-arm' | 'scar' | null
  readonly label: string
}

/**
 * Original Arcanum 1.0.7.4 Critical Miss table (Manual p. 88):
 * Critical misses can damage weapon condition, strain fatigue, inflict self-damage,
 * or cause a persistent Injury (`crippled-arm` / `scar`) requiring Major Healing or a Doctor.
 */
export function rollOracleCritMissOutcome(roll0to99: number): OracleCritMissOutcome {
  const r = Math.max(0, Math.min(99, Math.trunc(roll0to99)))
  if (r < 35) {
    return {
      kind: 'weapon-damage',
      weaponConditionLoss: 12,
      selfHpDamage: 0,
      selfFatigueDamage: 3,
      injuryKind: null,
      label: 'CRIT MISS — WEAPON DAMAGED!',
    }
  }
  if (r < 65) {
    return {
      kind: 'fatigue-strain',
      weaponConditionLoss: 4,
      selfHpDamage: 0,
      selfFatigueDamage: 6,
      injuryKind: null,
      label: 'CRIT MISS — STRAINED (-6 FT)!',
    }
  }
  if (r < 85) {
    return {
      kind: 'self-hit',
      weaponConditionLoss: 6,
      selfHpDamage: 4,
      selfFatigueDamage: 4,
      injuryKind: null,
      label: 'CRIT MISS — SELF-HIT (-4 HP)!',
    }
  }
  if (r < 95) {
    return {
      kind: 'crippled-arm',
      weaponConditionLoss: 8,
      selfHpDamage: 3,
      selfFatigueDamage: 5,
      injuryKind: 'crippled-arm',
      label: 'CRIT MISS — CRIPPLED ARM!',
    }
  }
  return {
    kind: 'scar',
    weaponConditionLoss: 8,
    selfHpDamage: 5,
    selfFatigueDamage: 5,
    injuryKind: 'scar',
    label: 'CRIT MISS — SCARRED!',
  }
}
