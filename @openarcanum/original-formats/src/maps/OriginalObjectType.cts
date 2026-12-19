// SPDX-License-Identifier: GPL-3.0-or-later
/** OBJ_F_TYPE14F identities from original Obj.h. They are independent of ART
 * categories, prototypes and localized display names. Shared by SCR and I/O. */
export const ORIGINAL_OBJECT_TYPE_NAMES = Object.freeze([
  'Wall',
  'Portal',
  'Container',
  'Scenery',
  'Projectile',
  'Weapon',
  'Ammo',
  'Armor',
  'Gold',
  'Food',
  'Scroll',
  'Key',
  'KeyRing',
  'Written',
  'Generic',
  'Pc',
  'Npc',
  'Trap',
] as const)
export type OriginalObjectTypeName = (typeof ORIGINAL_OBJECT_TYPE_NAMES)[number]
export function originalObjectTypeId(name: string): number | null {
  const id = (ORIGINAL_OBJECT_TYPE_NAMES as readonly string[]).indexOf(name)
  return id === -1 ? null : id
}
