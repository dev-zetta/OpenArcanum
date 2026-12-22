// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Authentic Arcanum Weapon Class Combat Profiles.
 *
 * Defines per-weapon-class AP cost, real-time swing cadence, damage range,
 * fatigue damage, effective range, ammo type, VFX projectile style, and AoE radius.
 */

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
  const label = (weaponLabel ?? '').trim()
  const lower = label.toLowerCase()
  const idLower = (weaponId ?? '').toLowerCase()

  if (!label || lower === 'fists' || lower === 'unarmed') {
    return {
      weaponClass: 'unarmed',
      rangedKind: null,
      ammoKind: null,
      apCost: 3,
      swingIntervalMs: 560,
      minDamage: 2,
      maxDamage: 5,
      fatigueDamage: 5,
      maxRangeTiles: 1.8,
      aoeRadiusTiles: 0,
      projectileStyle: null,
      impactBurstKind: 'melee',
      backstabMultiplier: 1.5,
    }
  }

  // Kryggird's Falchion (endgame Void artifact)
  if (idLower.includes('6b6f22e4') || /kryggird|falchion/i.test(lower)) {
    return {
      weaponClass: 'heavy-melee',
      rangedKind: null,
      ammoKind: null,
      apCost: 4,
      swingIntervalMs: 740,
      minDamage: 24,
      maxDamage: 34,
      fatigueDamage: 6,
      maxRangeTiles: 2.0,
      aoeRadiusTiles: 0,
      projectileStyle: null,
      impactBurstKind: 'arcane',
      backstabMultiplier: 2.0,
    }
  }

  // Thrown explosives (Grenade, Molotov, Dynamite, Explosive Decoy)
  if (/grenade|molotov|dynamite|concussion|stun\s*grenade|incendiary/i.test(lower)) {
    return {
      weaponClass: 'explosive',
      rangedKind: 'thrown',
      ammoKind: 'self',
      apCost: 4,
      swingIntervalMs: 920,
      minDamage: 14,
      maxDamage: 24,
      fatigueDamage: 8,
      maxRangeTiles: 10,
      aoeRadiusTiles: 3.2,
      projectileStyle: 'fire',
      impactBurstKind: 'fire',
      backstabMultiplier: 1.0,
    }
  }

  // Non-explosive thrown weapons (Boomerang, Chakram, Throwing Dagger/Star)
  if (/boomerang|chakram|throwing|shuriken|aerial decapitator/i.test(lower)) {
    return {
      weaponClass: 'thrown',
      rangedKind: 'thrown',
      ammoKind: null,
      apCost: 3,
      swingIntervalMs: 680,
      minDamage: 7,
      maxDamage: 14,
      fatigueDamage: 2,
      maxRangeTiles: 11,
      aoeRadiusTiles: 0,
      projectileStyle: 'thrown',
      impactBurstKind: 'ranged',
      backstabMultiplier: 1.4,
    }
  }

  // Tech energy / flame guns
  if (/tesla|pyrotechnic|flamethrower|acid\s*gun|bronwyck|tranquilizer|arcane\s*gun/i.test(lower)) {
    const isFlame = /flame|pyrotechnic/i.test(lower)
    return {
      weaponClass: 'tech-gun',
      rangedKind: 'firearm',
      ammoKind: isFlame ? 'fuel' : 'charge',
      apCost: 5,
      swingIntervalMs: 900,
      minDamage: 14,
      maxDamage: 24,
      fatigueDamage: 4,
      maxRangeTiles: 15,
      aoeRadiusTiles: isFlame ? 2.5 : 0,
      projectileStyle: isFlame ? 'fire' : 'arcane',
      impactBurstKind: isFlame ? 'fire' : 'arcane',
      backstabMultiplier: 1.25,
    }
  }

  // Rifles, Shotguns, Hand Cannons, Repeaters
  if (/rifle|musket|shotgun|blunderbuss|hand\s*cannon|repeater|looking-glass|mechanized|elephant\s*gun|warbringer/i.test(lower)) {
    return {
      weaponClass: 'rifle',
      rangedKind: 'firearm',
      ammoKind: 'bullet',
      apCost: 5,
      swingIntervalMs: 960,
      minDamage: 12,
      maxDamage: 20,
      fatigueDamage: 3,
      maxRangeTiles: 16,
      aoeRadiusTiles: 0,
      projectileStyle: 'firearm',
      impactBurstKind: 'ranged',
      backstabMultiplier: 1.3,
    }
  }

  // Pistols, Revolvers, Flintlocks
  if (/pistol|revolver|flintlock|derringer|clarington|gun/i.test(lower)) {
    return {
      weaponClass: 'pistol',
      rangedKind: 'firearm',
      ammoKind: 'bullet',
      apCost: 4,
      swingIntervalMs: 760,
      minDamage: 8,
      maxDamage: 15,
      fatigueDamage: 2,
      maxRangeTiles: 13,
      aoeRadiusTiles: 0,
      projectileStyle: 'firearm',
      impactBurstKind: 'ranged',
      backstabMultiplier: 1.35,
    }
  }

  // Bows
  if (/\bbow\b|longbow|shortbow|compound/i.test(lower)) {
    return {
      weaponClass: 'bow',
      rangedKind: 'bow',
      ammoKind: 'arrow',
      apCost: 4,
      swingIntervalMs: 780,
      minDamage: 7,
      maxDamage: 14,
      fatigueDamage: 1,
      maxRangeTiles: 15,
      aoeRadiusTiles: 0,
      projectileStyle: 'bow',
      impactBurstKind: 'ranged',
      backstabMultiplier: 1.6,
    }
  }

  // Daggers & Knives (fast, low AP, high backstab)
  if (/dagger|knife|dirk|stiletto|shiv|scalpel/i.test(lower)) {
    return {
      weaponClass: 'dagger',
      rangedKind: null,
      ammoKind: null,
      apCost: 3,
      swingIntervalMs: 580,
      minDamage: 5,
      maxDamage: 10,
      fatigueDamage: 1,
      maxRangeTiles: 1.8,
      aoeRadiusTiles: 0,
      projectileStyle: null,
      impactBurstKind: 'melee',
      backstabMultiplier: 2.5,
    }
  }

  // Heavy two-handed melee (Greatsword, Claymore, Battle Axe, Halberd)
  if (/greatsword|claymore|bastard|two-handed|battle\s*axe|great\s*axe|halberd|axe/i.test(lower)) {
    return {
      weaponClass: 'heavy-melee',
      rangedKind: null,
      ammoKind: null,
      apCost: 5,
      swingIntervalMs: 960,
      minDamage: 10,
      maxDamage: 18,
      fatigueDamage: 4,
      maxRangeTiles: 2.0,
      aoeRadiusTiles: 0,
      projectileStyle: null,
      impactBurstKind: 'melee',
      backstabMultiplier: 1.5,
    }
  }

  // Blunt weapons (Mace, Hammer, Staff, Club, Crowbar) — high fatigue damage
  if (/mace|hammer|staff|club|flail|morningstar|maul|crowbar|wrench|cane/i.test(lower)) {
    return {
      weaponClass: 'blunt',
      rangedKind: null,
      ammoKind: null,
      apCost: 4,
      swingIntervalMs: 820,
      minDamage: 6,
      maxDamage: 13,
      fatigueDamage: 8,
      maxRangeTiles: 1.9,
      aoeRadiusTiles: 0,
      projectileStyle: null,
      impactBurstKind: 'melee',
      backstabMultiplier: 1.4,
    }
  }

  // Default 1H Sword / Rapier / Katana / Sabre
  return {
    weaponClass: 'sword',
    rangedKind: null,
    ammoKind: null,
    apCost: 4,
    swingIntervalMs: 740,
    minDamage: 7,
    maxDamage: 14,
    fatigueDamage: 2,
    maxRangeTiles: 1.9,
    aoeRadiusTiles: 0,
    projectileStyle: null,
    impactBurstKind: 'melee',
    backstabMultiplier: 2.0,
  }
}

export function rollWeaponProfileDamage(profile: WeaponCombatProfile): number {
  const span = Math.max(0, profile.maxDamage - profile.minDamage)
  return profile.minDamage + Math.floor(Math.random() * (span + 1))
}
