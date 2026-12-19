// SPDX-License-Identifier: GPL-3.0-or-later
export interface TerrainEntity {
  readonly terrainWading?: boolean
  readonly base: { readonly flags: { has(flag: string): boolean } }
}

/** Mutable terrain state has the same effective Wading bit as native FLAGS,
 * while the imported/prototype flag set remains available for source checks. */
export function effectiveWading(entity: TerrainEntity): boolean {
  const value = entity.terrainWading
  if (value !== undefined && typeof value !== 'boolean') throw new Error('Invalid instance Wading state')
  return value ?? entity.base.flags.has('Wading')
}
