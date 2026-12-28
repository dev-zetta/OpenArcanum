// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-validated Arcanum 1.0.7.4 Crafted Technological Devices:
 * - Explosives & Chemistry Thrown Grenades / Vials:
 *   Molotov Cocktail, Flash Grenade, Smoke Grenade, Stun Grenade, Explosive Grenade,
 *   Fire Obstruction, Dynamite, Corrosive Acid, Strong Poison, Hallucinite,
 *   Paralyzer, Anaesthisizer.
 * - Mechanical Floor Traps:
 *   Spike Trap (30 piercing dmg), Bear Trap (22 dmg + 5s root/immobilize).
 * - Mechanical / Electric / Chemistry Field Tools:
 *   Trap Springer (remotely triggers/disarms nearby traps),
 *   Auto Skeleton Key (+15% Pick Locks / opens non-magickal locks),
 *   Flow Spektrometer (detects magickal traps & arcane auras),
 *   Clockwork Decoy (draws nearby enemy aggro),
 *   Animal Scent (pacifies natural beasts for 45s).
 */

export type CraftedDeviceCategory = 'thrown-grenade' | 'mechanical-trap' | 'field-tool'
export type CraftedDeviceDamageChannel = 'normal' | 'fire' | 'electrical' | 'poison'

export interface CraftedDeviceSpec {
  readonly kind: CraftedDeviceCategory
  readonly canonicalName: string
  readonly channel: CraftedDeviceDamageChannel
  readonly baseHpDamage: number
  readonly baseFatigueDamage: number
  readonly aoeRadiusTiles: number
  readonly stunDurationMs: number
  readonly groundFireDurationMs: number
  readonly armorDurabilitySunder: number
  readonly demolishesDoors: boolean
  readonly trapImmobilizeMs: number
  readonly toolEffect?: 'trap-springer' | 'skeleton-key' | 'flow-spektrometer' | 'clockwork-decoy' | 'animal-scent'
}

import { matchCraftedDeviceRecord } from '@openarcanum/agate/moddable-rules'

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

export function classifyCraftedDevice(itemLabel: string | null | undefined): CraftedDeviceSpec | null {
  const rec = matchCraftedDeviceRecord(itemLabel)
  if (!rec) return null
  return {
    kind: rec.kind,
    canonicalName: rec.canonicalName,
    channel: rec.channel,
    baseHpDamage: rec.baseHpDamage,
    baseFatigueDamage: rec.baseFatigueDamage,
    aoeRadiusTiles: rec.aoeRadiusTiles,
    stunDurationMs: rec.stunDurationMs,
    groundFireDurationMs: rec.groundFireDurationMs,
    armorDurabilitySunder: rec.armorDurabilitySunder,
    demolishesDoors: rec.demolishesDoors,
    trapImmobilizeMs: rec.trapImmobilizeMs,
    ...(rec.toolEffect ? { toolEffect: rec.toolEffect } : {}),
  }
}

export function evaluateThrownDeviceAttack(
  spec: CraftedDeviceSpec,
  options: {
    readonly distanceTiles: number
    readonly strength: number
    readonly dexterity: number
    readonly throwingRanks: number
    readonly throwingTraining: 'none' | 'apprentice' | 'expert' | 'master'
    readonly throwerAptitude: number
    readonly targetResistancePct?: number
    readonly roll0to99?: number
  },
): {
  readonly inRange: boolean
  readonly maxRangeTiles: number
  readonly hitChancePct: number
  readonly hit: boolean
  readonly criticalFailure: boolean
  readonly finalHpDamage: number
  readonly finalFatigueDamage: number
} {
  const st = clamp(Math.trunc(options.strength || 8), 1, 25)
  const dx = clamp(Math.trunc(options.dexterity || 8), 1, 25)
  const ranks = clamp(Math.trunc(options.throwingRanks || 0), 0, 5)
  const baseRange = 6 + st * 0.75 + ranks * 1.5
  const rangeMult = options.throwingTraining === 'expert' || options.throwingTraining === 'master' ? 1.5 : 1.0
  const maxRangeTiles = Math.max(6, Math.round(baseRange * rangeMult))
  const dist = Math.max(1, Math.round(options.distanceTiles))
  if (dist > maxRangeTiles) {
    return {
      inRange: false,
      maxRangeTiles,
      hitChancePct: 0,
      hit: false,
      criticalFailure: false,
      finalHpDamage: 0,
      finalFatigueDamage: 0,
    }
  }
  const rangePenalty = options.throwingTraining === 'master' ? 0 : Math.max(0, (dist - 5) * 4)
  const hitChancePct = clamp(45 + ranks * 10 + (dx - 8) * 2 - rangePenalty, 15, 95)
  const magickInterference =
    options.throwerAptitude > 20 ? Math.min(40, Math.floor((options.throwerAptitude - 20) * 0.5)) : 0
  const roll =
    typeof options.roll0to99 === 'number' && Number.isFinite(options.roll0to99)
      ? clamp(Math.trunc(options.roll0to99), 0, 99)
      : Math.floor(Math.random() * 100)

  if (roll >= 100 - Math.max(3, magickInterference)) {
    return {
      inRange: true,
      maxRangeTiles,
      hitChancePct,
      hit: false,
      criticalFailure: true,
      finalHpDamage: 0,
      finalFatigueDamage: 0,
    }
  }

  // Grenades still detonate near target for 50% graze splash even on an imprecise throw!
  const directHit = roll < hitChancePct
  const techBonus = options.throwerAptitude < 0 ? 1 + Math.abs(options.throwerAptitude) / 200 : 1
  const grazeScale = directHit ? 1.0 : 0.5
  const rawHp = Math.round(spec.baseHpDamage * techBonus * grazeScale)
  const rawFt = Math.round(spec.baseFatigueDamage * techBonus * grazeScale)
  const res = clamp(Math.trunc(options.targetResistancePct ?? 0), -100, 95)
  const finalHpDamage = rawHp > 0 ? Math.max(1, rawHp - Math.trunc((rawHp * res) / 100)) : 0
  const finalFatigueDamage = rawFt > 0 ? Math.max(1, rawFt - Math.trunc((rawFt * Math.trunc((res * 3) / 4)) / 100)) : 0

  return {
    inRange: true,
    maxRangeTiles,
    hitChancePct,
    hit: directHit,
    criticalFailure: false,
    finalHpDamage,
    finalFatigueDamage,
  }
}
