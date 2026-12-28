// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Authentic Arcanum Weapon Class Combat Profiles backed by external moddable
 * `data/rules/combat_and_consumables.json` + `db-overrides/weapon-profiles/<id>.json`.
 */
import { matchWeaponCombatProfileRecord } from '@openarcanum/agate/moddable-rules'

export type WeaponClassKind =
  | 'unarmed'
  | 'dagger'
  | 'sword'
  | 'heavy-melee'
  | 'blunt'
  | 'bow'
  | 'pistol'
  | 'rifle'
  | 'tech-gun'
  | 'thrown'
  | 'explosive'

export interface WeaponCombatProfile {
  readonly weaponClass: WeaponClassKind
  readonly rangedKind: 'firearm' | 'bow' | 'thrown' | null
  readonly ammoKind: 'bullet' | 'arrow' | 'charge' | 'fuel' | 'self' | null
  readonly apCost: number
  readonly swingIntervalMs: number
  readonly minDamage: number
  readonly maxDamage: number
  readonly fatigueDamage: number
  readonly maxRangeTiles: number
  readonly aoeRadiusTiles: number
  readonly projectileStyle: 'firearm' | 'bow' | 'thrown' | 'arcane' | 'fire' | null
  readonly impactBurstKind: 'melee' | 'ranged' | 'arcane' | 'fire'
  readonly backstabMultiplier: number
}

export function resolveWeaponCombatProfile(
  weaponLabel: string | null | undefined,
  weaponId?: string | null,
): WeaponCombatProfile {
  const rec = matchWeaponCombatProfileRecord(weaponLabel, weaponId)
  return {
    weaponClass: rec.weaponClass,
    rangedKind: rec.rangedKind,
    ammoKind: rec.ammoKind,
    apCost: rec.apCost,
    swingIntervalMs: rec.swingIntervalMs,
    minDamage: rec.minDamage,
    maxDamage: rec.maxDamage,
    fatigueDamage: rec.fatigueDamage,
    maxRangeTiles: rec.maxRangeTiles,
    aoeRadiusTiles: rec.aoeRadiusTiles,
    projectileStyle: rec.projectileStyle,
    impactBurstKind: rec.impactBurstKind,
    backstabMultiplier: rec.backstabMultiplier,
  }
}

export function rollWeaponProfileDamage(profile: WeaponCombatProfile): number {
  const span = Math.max(0, profile.maxDamage - profile.minDamage)
  return profile.minDamage + Math.floor(Math.random() * (span + 1))
}
