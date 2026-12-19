// SPDX-License-Identifier: GPL-3.0-or-later

export interface AptitudeInputs {
  readonly learnedSpellsCount: number
  readonly learnedTechDegreesCount: number
  readonly techSkillPoints: number
  readonly racialAptitudeDelta: number
  readonly backgroundAptitudeDelta: number
  readonly bonusAptitudeDelta?: number
}

/**
 * Computes Arcanum's unified Magick/Technology aptitude score in [-100, +100].
 * Positive = Magickal (+100 max); Negative = Technological (-100 max).
 */
export function computeAptitude(inputs: AptitudeInputs): number {
  const magickPoints = Math.max(0, inputs.learnedSpellsCount) * 5
  const techPoints = Math.max(0, inputs.learnedTechDegreesCount) * 7 + Math.max(0, inputs.techSkillPoints) * 3
  const raw =
    magickPoints -
    techPoints +
    inputs.racialAptitudeDelta +
    inputs.backgroundAptitudeDelta +
    (inputs.bonusAptitudeDelta ?? 0)
  return Math.max(-100, Math.min(100, Math.trunc(raw)))
}

export interface AptitudeInterferenceProfile {
  readonly aptitude: number
  readonly alignment: 'magick' | 'neutral' | 'technology'
  /** 0..100 percentage of a magickal item's variable bonus unlocked by the wielder. */
  readonly magickItemPowerPercent: number
  /** 0..85 additional spell failure chance when a technological character casts spells. */
  readonly spellCriticalFailurePercent: number
  /** 0..85 malfunction/backfire chance when a magickal character uses tech devices/firearms. */
  readonly techMalfunctionPercent: number
  /** 0.05..1.0 scaling factor for technological healing potions/salves on this actor. */
  readonly techHealingMultiplier: number
  /** 0.05..1.0 scaling factor for magickal healing spells targeting this actor. */
  readonly magickHealingMultiplier: number
}

export function evaluateAptitudeInterference(aptitude: number): AptitudeInterferenceProfile {
  const clamped = Math.max(-100, Math.min(100, Math.trunc(aptitude)))
  const alignment = clamped >= 10 ? 'magick' : clamped <= -10 ? 'technology' : 'neutral'
  const magickItemPowerPercent = clamped <= 0 ? 0 : Math.min(100, clamped)
  const spellCriticalFailurePercent = clamped < -10 ? Math.min(85, Math.floor((-clamped - 10) * 0.9)) : 0
  const techMalfunctionPercent = clamped > 10 ? Math.min(85, Math.floor((clamped - 10) * 0.9)) : 0
  const techHealingMultiplier = clamped > 0 ? Math.max(0.05, Number((1 - clamped / 105).toFixed(3))) : 1
  const magickHealingMultiplier = clamped < 0 ? Math.max(0.05, Number((1 + clamped / 105).toFixed(3))) : 1
  return Object.freeze({
    aptitude: clamped,
    alignment,
    magickItemPowerPercent,
    spellCriticalFailurePercent,
    techMalfunctionPercent,
    techHealingMultiplier,
    magickHealingMultiplier,
  })
}

export function spellResistanceFromTargetAptitude(targetAptitude: number): number {
  const clamped = Math.max(-100, Math.min(100, Math.trunc(targetAptitude)))
  return clamped < 0 ? Math.min(95, Math.abs(clamped)) : 0
}
