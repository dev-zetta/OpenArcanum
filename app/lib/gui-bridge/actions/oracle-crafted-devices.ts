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

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

export function classifyCraftedDevice(itemLabel: string | null | undefined): CraftedDeviceSpec | null {
  if (!itemLabel) return null
  const l = itemLabel.toLowerCase().trim()

  // --- Explosives Discipline ---
  if (/molotov/i.test(l)) {
    return {
      kind: 'thrown-grenade',
      canonicalName: 'Molotov Cocktail',
      channel: 'fire',
      baseHpDamage: 18,
      baseFatigueDamage: 4,
      aoeRadiusTiles: 2.8,
      stunDurationMs: 0,
      groundFireDurationMs: 4000,
      armorDurabilitySunder: 0,
      demolishesDoors: false,
      trapImmobilizeMs: 0,
    }
  }
  if (/flash\s*grenade/i.test(l)) {
    return {
      kind: 'thrown-grenade',
      canonicalName: 'Flash Grenade',
      channel: 'fire',
      baseHpDamage: 4,
      baseFatigueDamage: 12,
      aoeRadiusTiles: 3.5,
      stunDurationMs: 3200,
      groundFireDurationMs: 0,
      armorDurabilitySunder: 0,
      demolishesDoors: false,
      trapImmobilizeMs: 0,
    }
  }
  if (/smoke\s*grenade/i.test(l)) {
    return {
      kind: 'thrown-grenade',
      canonicalName: 'Smoke Grenade',
      channel: 'normal',
      baseHpDamage: 0,
      baseFatigueDamage: 8,
      aoeRadiusTiles: 3.5,
      stunDurationMs: 2500,
      groundFireDurationMs: 0,
      armorDurabilitySunder: 0,
      demolishesDoors: false,
      trapImmobilizeMs: 0,
    }
  }
  if (/stun\s*grenade|concussion\s*grenade/i.test(l)) {
    return {
      kind: 'thrown-grenade',
      canonicalName: 'Stun Grenade',
      channel: 'normal',
      baseHpDamage: 6,
      baseFatigueDamage: 28,
      aoeRadiusTiles: 3.2,
      stunDurationMs: 5000,
      groundFireDurationMs: 0,
      armorDurabilitySunder: 0,
      demolishesDoors: false,
      trapImmobilizeMs: 0,
    }
  }
  if (/explosive\s*grenade|mustard\s*gas\s*grenade/i.test(l)) {
    const isGas = /mustard/i.test(l)
    return {
      kind: 'thrown-grenade',
      canonicalName: isGas ? 'Mustard Gas Grenade' : 'Explosive Grenade',
      channel: isGas ? 'poison' : 'fire',
      baseHpDamage: isGas ? 24 : 34,
      baseFatigueDamage: isGas ? 18 : 10,
      aoeRadiusTiles: 3.5,
      stunDurationMs: 1800,
      groundFireDurationMs: isGas ? 5000 : 0,
      armorDurabilitySunder: 0,
      demolishesDoors: !isGas,
      trapImmobilizeMs: 0,
    }
  }
  if (/fire\s*obstruction/i.test(l)) {
    return {
      kind: 'thrown-grenade',
      canonicalName: 'Fire Obstruction',
      channel: 'fire',
      baseHpDamage: 22,
      baseFatigueDamage: 6,
      aoeRadiusTiles: 3.0,
      stunDurationMs: 0,
      groundFireDurationMs: 9000,
      armorDurabilitySunder: 0,
      demolishesDoors: false,
      trapImmobilizeMs: 0,
    }
  }
  if (/\bdynamite\b|plastique/i.test(l)) {
    return {
      kind: 'thrown-grenade',
      canonicalName: 'Dynamite',
      channel: 'fire',
      baseHpDamage: 52,
      baseFatigueDamage: 14,
      aoeRadiusTiles: 3.8,
      stunDurationMs: 2500,
      groundFireDurationMs: 0,
      armorDurabilitySunder: 15,
      demolishesDoors: true,
      trapImmobilizeMs: 0,
    }
  }

  // --- Chemistry Offensive Vials ---
  if (/corrosive\s*acid/i.test(l)) {
    return {
      kind: 'thrown-grenade',
      canonicalName: 'Corrosive Acid',
      channel: 'poison',
      baseHpDamage: 20,
      baseFatigueDamage: 4,
      aoeRadiusTiles: 1.8,
      stunDurationMs: 0,
      groundFireDurationMs: 0,
      armorDurabilitySunder: 25,
      demolishesDoors: false,
      trapImmobilizeMs: 0,
    }
  }
  if (/paralyzer|anaesthisizer|hallucinite|strong\s*poison/i.test(l)) {
    const isParalyzer = /paralyzer/i.test(l)
    const isSleep = /anaesthisizer/i.test(l)
    return {
      kind: 'thrown-grenade',
      canonicalName: isParalyzer
        ? 'Paralyzer'
        : isSleep
          ? 'Anaesthisizer'
          : /hallucinite/i.test(l)
            ? 'Hallucinite'
            : 'Strong Poison',
      channel: 'poison',
      baseHpDamage: /strong\s*poison/i.test(l) ? 26 : 6,
      baseFatigueDamage: isSleep ? 45 : 18,
      aoeRadiusTiles: 1.5,
      stunDurationMs: isParalyzer ? 7000 : isSleep ? 5500 : 3500,
      groundFireDurationMs: 0,
      armorDurabilitySunder: 0,
      demolishesDoors: false,
      trapImmobilizeMs: 0,
    }
  }

  // --- Mechanical Floor Traps ---
  if (/spike\s*trap/i.test(l)) {
    return {
      kind: 'mechanical-trap',
      canonicalName: 'Spike Trap',
      channel: 'normal',
      baseHpDamage: 30,
      baseFatigueDamage: 6,
      aoeRadiusTiles: 1.6,
      stunDurationMs: 1200,
      groundFireDurationMs: 0,
      armorDurabilitySunder: 0,
      demolishesDoors: false,
      trapImmobilizeMs: 1500,
    }
  }
  if (/bear\s*trap/i.test(l)) {
    return {
      kind: 'mechanical-trap',
      canonicalName: 'Bear Trap',
      channel: 'normal',
      baseHpDamage: 22,
      baseFatigueDamage: 10,
      aoeRadiusTiles: 1.6,
      stunDurationMs: 0,
      groundFireDurationMs: 0,
      armorDurabilitySunder: 0,
      demolishesDoors: false,
      trapImmobilizeMs: 5500,
    }
  }

  // --- Field Tools ---
  if (/trap\s*springer/i.test(l)) {
    return {
      kind: 'field-tool',
      canonicalName: 'Trap Springer',
      channel: 'normal',
      baseHpDamage: 0,
      baseFatigueDamage: 0,
      aoeRadiusTiles: 6,
      stunDurationMs: 0,
      groundFireDurationMs: 0,
      armorDurabilitySunder: 0,
      demolishesDoors: false,
      trapImmobilizeMs: 0,
      toolEffect: 'trap-springer',
    }
  }
  if (/auto\s*skeleton\s*key/i.test(l)) {
    return {
      kind: 'field-tool',
      canonicalName: 'Auto Skeleton Key',
      channel: 'normal',
      baseHpDamage: 0,
      baseFatigueDamage: 0,
      aoeRadiusTiles: 3,
      stunDurationMs: 0,
      groundFireDurationMs: 0,
      armorDurabilitySunder: 0,
      demolishesDoors: false,
      trapImmobilizeMs: 0,
      toolEffect: 'skeleton-key',
    }
  }
  if (/flow\s*spektrometer/i.test(l)) {
    return {
      kind: 'field-tool',
      canonicalName: 'Flow Spektrometer',
      channel: 'electrical',
      baseHpDamage: 0,
      baseFatigueDamage: 0,
      aoeRadiusTiles: 14,
      stunDurationMs: 0,
      groundFireDurationMs: 0,
      armorDurabilitySunder: 0,
      demolishesDoors: false,
      trapImmobilizeMs: 0,
      toolEffect: 'flow-spektrometer',
    }
  }
  if (/clockwork\s*decoy/i.test(l)) {
    return {
      kind: 'field-tool',
      canonicalName: 'Clockwork Decoy',
      channel: 'normal',
      baseHpDamage: 0,
      baseFatigueDamage: 0,
      aoeRadiusTiles: 8,
      stunDurationMs: 4000,
      groundFireDurationMs: 0,
      armorDurabilitySunder: 0,
      demolishesDoors: false,
      trapImmobilizeMs: 0,
      toolEffect: 'clockwork-decoy',
    }
  }
  if (/animal\s*scent/i.test(l)) {
    return {
      kind: 'field-tool',
      canonicalName: 'Animal Scent',
      channel: 'normal',
      baseHpDamage: 0,
      baseFatigueDamage: 0,
      aoeRadiusTiles: 16,
      stunDurationMs: 0,
      groundFireDurationMs: 0,
      armorDurabilitySunder: 0,
      demolishesDoors: false,
      trapImmobilizeMs: 0,
      toolEffect: 'animal-scent',
    }
  }

  return null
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
  const magickInterference = options.throwerAptitude > 20 ? Math.min(40, Math.floor((options.throwerAptitude - 20) * 0.5)) : 0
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
