// SPDX-License-Identifier: GPL-3.0-or-later
/** Internal semantic projection of native CombatContext (0x68 bytes), never a
 * public wire record or an ownership/Source permission. Location halves retain
 * their native uint32 bit patterns. No opaque offset acquires a guessed name. */
export interface OriginalCombatLocation { readonly low:number; readonly high:number }
export type OriginalCombatObjectId=string|null
export type OriginalCombatDamage=[number,number,number,number,number]
export interface OriginalCombatContext {
  flags:number                         // 00h
  attackerId:OriginalCombatObjectId     // 08h
  weaponId:OriginalCombatObjectId       // 10h
  skill:number                         // 18h
  targetId:OriginalCombatObjectId       // 20h
  originalTargetId:OriginalCombatObjectId // 28h
  field30Id:OriginalCombatObjectId      // 30h
  /** Undefined means the selected native constructor did not write this field. */
  targetLocation:OriginalCombatLocation|undefined // 38h
  hitLocation:number                   // 40h
  damage:OriginalCombatDamage           // 44h..54h: normal, poison, electrical, fire, fatigue
  damageFlags:number                   // 58h
  totalDamage:number                   // 5Ch
  difficulty:number|undefined          // 60h; not initialized by native2210
  /** Retained uninterpreted offsets, if an actual producer has them. No kernel
   * reads, defaults, serializes or uses them as authority. */
  readonly uninterpreted?:Readonly<{'04'?:unknown;'1C'?:unknown;'64'?:unknown}>
}
export const ORIGINAL_COMBAT_PACKET_BYTES=0x68
