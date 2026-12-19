// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalCombatObjectId, OriginalCombatContext } from './OriginalCombatContext'

export interface OriginalUnarmedMaterialInjuryHost {
  guard<T>(body: () => T): T
  material(target: string): number
  currentHp(attacker: string): number
  /** Owns the native HP-damage setter and optional injury report together. */
  applyInjury(attacker: string, amount: number): void
}
/**4B5580's unarmed branch. Flesh/unknown materials still read current attacker
 * HP before the positive-injury test. Numeric planning grants no setter role. */
export function originalUnarmedMaterialInjury(h: OriginalUnarmedMaterialInjuryHost, c: OriginalCombatContext): number {
  return h.guard(() => {
    if (
      c.attackerId === null ||
      c.targetId === null ||
      (c.flags & 0x10000) === 0 ||
      (c.damageFlags & 0x200000) === 0 ||
      c.skill !== 2
    )
      return 0
    if (c.weaponId !== null) throw Error('Original unarmed material injury requires an actual unarmed context')
    const material = signed(h.material(c.targetId))
    let damage =
      material === 0
        ? 4
        : material === 1
          ? 3
          : material === 2
            ? 2
            : material === 3
              ? 1
              : material === 5 || material === 6 || material === 12
                ? 5
                : 0
    const hp = signed(h.currentHp(c.attackerId))
    if (hp <= damage) damage = (hp - 1) | 0
    if (damage > 0) h.applyInjury(c.attackerId, damage)
    return damage
  })
}

export interface OriginalWeaponMaterialInjuryHost {
  guard<T>(body: () => T): T
  material(target: string): number
  complexity(weapon: string): number
  useAidFragment(weapon: string): number
  /** Owns item HP damage, destruction, combat report and retaliation together. */
  applyInjury(weapon: string, amount: number): void
}
/**4B5580's equipped branch. ITEM_USE_AID_FRAGMENT selects the weapon category;
 * Base material and current body ART are not substitutes for that field. */
export function originalWeaponMaterialInjury(h: OriginalWeaponMaterialInjuryHost, c: OriginalCombatContext): number {
  return h.guard(() => {
    if (
      c.attackerId === null ||
      c.targetId === null ||
      (c.flags & 0x10000) === 0 ||
      (c.damageFlags & 0x200000) === 0 ||
      c.skill !== 2
    )
      return 0
    if (c.weaponId === null) throw Error('Original weapon material injury requires an actual equipped context')
    const material = signed(h.material(c.targetId))
    let damage =
      material === 0
        ? 4
        : material === 1
          ? 3
          : material === 2
            ? 2
            : material === 3
              ? 1
              : material === 5 || material === 12
                ? 5
                : 0
    let complexity = signed(h.complexity(c.weaponId))
    if (complexity < 0) complexity = -complexity | 0
    if (complexity > 100) complexity = 100
    damage = (damage - Math.trunc(Math.imul(complexity, damage) / 100)) | 0
    const aid = signed(h.useAidFragment(c.weaponId)),
      weaponKind = aid >>> 28 === 6 ? (aid >>> 6) & 15 : 0
    if (weaponKind === 4) damage = (damage - 2) | 0
    else if (weaponKind === 5 || weaponKind === 13) damage = (damage - 1) | 0
    if (damage > 0) h.applyInjury(c.weaponId, damage)
    return damage
  })
}

export interface OriginalWeaponDamageRange {
  readonly minimum: number
  readonly maximum: number
}
/** Numeric ports only. The authoritative adapter owns the selected objects,
 * current equipment, derived stats, magic adjustment and transaction. */
export interface OriginalWeaponDamageHost {
  guard<T>(body: () => T): T
  intField(id: string, field: 0x14f | 0x70 | 0x9e): number
  intArrayField(id: string, field: 0x74 | 0x75 | 0x76 | 0x12f, index: number): number
  damageBonus(attacker: OriginalCombatObjectId): number
  meleeDamagePercent(attacker: OriginalCombatObjectId): number
  worn(attacker: OriginalCombatObjectId, slot: 1007): string | null
  hasNaturalAttacks(attacker: OriginalCombatObjectId): number
  naturalAttackDamage(attacker: OriginalCombatObjectId, index: number): number
  /** 4612A0 followed by 461370, with actual item magic/quantity semantics. */
  effectiveItemWeight(item: string): number
  adjustedMagicValue(item: string, attacker: OriginalCombatObjectId, value: number): number
}
function signed(value: number): number {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    throw Error('Original weapon damage requires signed32')
  return value
}
function channelIndex(channel: number): number {
  if (!Number.isInteger(channel) || channel < 0 || channel > 4)
    throw Error('Original weapon damage channel must be0..4')
  return channel
}
const range = (minimum: number, maximum: number): OriginalWeaponDamageRange => Object.freeze({ minimum, maximum })
/** 462330: throwing weapons with flag10 retain stored channels. Other items
 * deal weight-derived physical damage only. Additions wrap BEFORE division. */
export function originalThrownDamageRange(
  host: OriginalWeaponDamageHost,
  item: string,
  channel: number,
): OriginalWeaponDamageRange {
  return host.guard(() => {
    channelIndex(channel)
    if (signed(host.intField(item, 0x14f)) === 5 && (signed(host.intField(item, 0x70)) & 0x10) !== 0) {
      const minimum = signed(host.intArrayField(item, 0x74, channel)),
        maximum = signed(host.intArrayField(item, 0x75, channel))
      return range(minimum, maximum)
    }
    if (channel !== 0) return range(0, 0)
    const weight = signed(host.effectiveItemWeight(item))
    return range(Math.trunc(((weight + 99) | 0) / 100) | 0, Math.trunc(((weight + 49) | 0) / 50) | 0)
  })
}
/** 465F70: five damage ranges, before6680's ordered RNG calls. Preserve the
 * original pre-bonus cap, signed wrapping, early return and reached providers.
 * A negative overflowed cap stays negative after the native two-step clamp. */
export function originalWeaponDamageRange(
  host: OriginalWeaponDamageHost,
  weapon: OriginalCombatObjectId,
  attacker: OriginalCombatObjectId,
  channel: number,
  skill: number,
  scaleMask: number,
): OriginalWeaponDamageRange {
  return host.guard(() => {
    channelIndex(channel)
    signed(skill)
    signed(scaleMask)
    let bonus = 0,
      percent = 100,
      unarmedBonus = 0,
      minimum: number,
      maximum: number
    if (skill === 2) {
      bonus = signed(host.damageBonus(attacker))
      percent = signed(host.meleeDamagePercent(attacker))
      if (weapon === null) {
        const gloves = host.worn(attacker, 1007)
        if (gloves !== null) unarmedBonus = signed(host.intField(gloves, 0x9e))
      }
    }
    if (weapon === null) {
      if (signed(host.hasNaturalAttacks(attacker)) === 0) {
        if (channel !== 0 && channel !== 4) return range(0, 0)
        minimum = Math.max(1, (unarmedBonus - 25) | 0)
        maximum = (unarmedBonus + 5) | 0
      } else {
        minimum = signed(host.naturalAttackDamage(attacker, channel * 2))
        maximum = signed(host.naturalAttackDamage(attacker, channel * 2 + 1))
      }
    } else if (skill === 3) {
      const thrown = originalThrownDamageRange(host, weapon, channel)
      minimum = thrown.minimum
      maximum = thrown.maximum
    } else {
      minimum = signed(host.intArrayField(weapon, 0x74, channel))
      maximum = signed(host.intArrayField(weapon, 0x75, channel))
    }
    if (skill === 2 && percent !== 100)
      maximum = (Math.trunc(((Math.imul((maximum - minimum) | 0, percent) + 50) | 0) / 100) + minimum) | 0
    const cap = Math.imul(maximum, skill === 2 && weapon === null ? 2 : 3)
    if ((channel === 0 || channel === 4) && skill === 2) {
      const low = (minimum + bonus) | 0,
        high = (maximum + bonus) | 0
      minimum = minimum < 1 || low > 0 ? low : 1
      maximum = maximum < 1 || high > 0 ? high : 1
    }
    if (weapon !== null && scaleMask === 0 && signed(host.intField(weapon, 0x14f)) === 5) {
      const magic = signed(host.intArrayField(weapon, 0x76, channel)),
        adjustment = signed(host.adjustedMagicValue(weapon, attacker, magic))
      minimum = (minimum + adjustment) | 0
      maximum = (maximum + adjustment) | 0
    }
    if (minimum < 0) minimum = 0
    if (minimum > cap) minimum = cap
    if (maximum < 0) maximum = 0
    if (maximum > cap) maximum = cap
    return range(minimum, maximum)
  })
}
