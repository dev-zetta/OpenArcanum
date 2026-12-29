// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-validated Arcanum 1.0.7.4 Equipment Size, Minimum Strength (MS),
 * and Tech/Ranged Ammo rules (Manual pp. 55–58, 81–82, 174):
 * - Body size restrictions: Small (Halfling/Gnome/Dwarf), Medium (Human/Elf/Half-Elf/Half-Orc),
 *   Large (Half-Ogre). Armor/clothing marked for a different body size cannot be worn.
 * - Minimum Strength (MS): wielding a weapon above the hero's ST incurs -5% to-hit per point below MS.
 * - Ammo consumption: Bullets (firearms), Arrows (bows), Charges (electric/tesla), Fuel (flame/pyro).
 */

export type ActorBodySize = 'small' | 'medium' | 'large'

export function resolveActorBodySize(race: string | null | undefined): ActorBodySize {
  const r = (race ?? 'human').toLowerCase().trim()
  if (r === 'halfling' || r === 'gnome' || r === 'dwarf') return 'small'
  if (r === 'half-ogre' || r === 'halfogre' || r === 'ogre') return 'large'
  return 'medium'
}

export function inferArmorItemSize(label: string): ActorBodySize | null {
  const l = label.toLowerCase()
  if (/\bsmall\b|\bhalfling\b|\bgnome\b|\bdwarven\b/.test(l)) return 'small'
  if (/\blarge\b|\bogre\b|\bgiant\b/.test(l)) return 'large'
  if (/\bmedium\b/.test(l)) return 'medium'
  return null
}

export function evaluateArmorSizeCompatibility(
  race: string | null | undefined,
  itemLabel: string,
  explicitItemSize?: ActorBodySize | null,
): { readonly compatible: boolean; readonly actorSize: ActorBodySize; readonly itemSize: ActorBodySize | null; readonly reason?: string } {
  const actorSize = resolveActorBodySize(race)
  const itemSize = explicitItemSize !== undefined ? explicitItemSize : inferArmorItemSize(itemLabel)
  if (!itemSize || itemSize === actorSize) {
    return { compatible: true, actorSize, itemSize }
  }
  return {
    compatible: false,
    actorSize,
    itemSize,
    reason: `${itemLabel} (${itemSize}) does not fit a ${actorSize} character!`,
  }
}

export function inferWeaponMinStrength(label: string): number {
  const l = label.toLowerCase()
  if (/elephant gun|mechanized gun|great sword|claymore|warhammer|battle axe|halberd|ogre/.test(l)) return 12
  if (/broadsword|bastard sword|tesla gun|flamethrower|longbow|compound bow|arcane sword|pyrotechnic/.test(l)) return 10
  if (/sword|axe|mace|rifle|shotgun|repeater|revolver|bow|hammer/.test(l)) return 8
  return 5
}

export function evaluateWeaponMinStrength(
  strength: number,
  itemLabel: string,
  explicitMinStrength?: number | null,
): { readonly meetsRequirement: boolean; readonly minStrength: number; readonly deficit: number; readonly toHitPenaltyPct: number } {
  const minStrength =
    typeof explicitMinStrength === 'number' && Number.isFinite(explicitMinStrength) && explicitMinStrength > 0
      ? Math.round(explicitMinStrength)
      : inferWeaponMinStrength(itemLabel)
  const st = Number.isFinite(strength) ? Math.max(1, Math.trunc(strength)) : 8
  const deficit = Math.max(0, minStrength - st)
  return {
    meetsRequirement: deficit === 0,
    minStrength,
    deficit,
    toHitPenaltyPct: deficit * 5,
  }
}

export function matchesAmmoInventoryLabel(
  ammoKind: 'bullet' | 'arrow' | 'charge' | 'fuel',
  label: string,
): boolean {
  const l = label.toLowerCase().trim()
  if (
    /\b(?:ring|sword|axe|staff|rod|gun|rifle|pistol|revolver|bow|armor|plate|chain|shield|helmet|gauntlet|boot|chapeau|jacket|schematic|manual)\b/.test(
      l,
    )
  ) {
    return false
  }
  if (ammoKind === 'bullet') return /\bbullets?\b/.test(l)
  if (ammoKind === 'arrow') return /\barrows?\b/.test(l)
  if (ammoKind === 'charge') return /\bcharges?\b|\bbatter(?:y|ies)\b|\bpower\s*cells?\b|\bcells?\b/.test(l)
  return /\bfuel\b|\bgasoline\b|\bnapalm\b/.test(l)
}

/**
 * Original Arcanum 1.0.7.4 Two-Handed Weapon paperdoll rule:
 * Bows, rifles/heavy firearms, staves/rods, and heavy two-handed melee weapons
 * require both hands and cannot be equipped simultaneously with a Shield.
 */
export function isTwoHandedWeapon(label: string | null | undefined): boolean {
  if (!label) return false
  const l = label.toLowerCase().trim()
  if (/\bbow\b|longbow|shortbow|compound\s*bow/.test(l)) return true
  if (
    /rifle|musket|shotgun|blunderbuss|hand\s*cannon|repeater|looking[\s-]*glass|mechanized\s*gun|elephant\s*gun|tesla\s*gun|pyrotechnic\s*gun|flamethrower|acid\s*gun|tranquilizer\s*gun|bronwyck|warbringer/.test(
      l,
    )
  ) {
    return true
  }
  if (/\bstaff\b|quarterstaff|tesla\s*rod/.test(l)) return true
  if (
    /great\s*sword|greatsword|claymore|two[\s-]*handed|battle\s*axe|great\s*axe|halberd|warhammer|great\s*hammer|\bmaul\b|scythe|pitchfork/.test(
      l,
    )
  ) {
    return true
  }
  return false
}

export function resolveTwoHandedShieldConflict(options: {
  readonly equippingSlot: string
  readonly equippingLabel: string
  readonly currentWeaponLabel?: string | null
  readonly hasShieldEquipped: boolean
  readonly explicitEquippingTwoHanded?: boolean | null
  readonly explicitCurrentWeaponTwoHanded?: boolean | null
}): {
  readonly unequipShield: boolean
  readonly unequipWeapon: boolean
  readonly reason?: string
} {
  const equippingIs2H =
    typeof options.explicitEquippingTwoHanded === 'boolean'
      ? options.explicitEquippingTwoHanded
      : isTwoHandedWeapon(options.equippingLabel)
  const currentIs2H =
    typeof options.explicitCurrentWeaponTwoHanded === 'boolean'
      ? options.explicitCurrentWeaponTwoHanded
      : isTwoHandedWeapon(options.currentWeaponLabel)
  if (options.equippingSlot === 'weapon' && equippingIs2H && options.hasShieldEquipped) {
    return {
      unequipShield: true,
      unequipWeapon: false,
      reason: `${options.equippingLabel} requires two hands — unequipped shield.`,
    }
  }
  if (options.equippingSlot === 'shield' && currentIs2H) {
    return {
      unequipShield: false,
      unequipWeapon: true,
      reason: `Equipping ${options.equippingLabel} unequipped two-handed weapon ${options.currentWeaponLabel}.`,
    }
  }
  return { unequipShield: false, unequipWeapon: false }
}
