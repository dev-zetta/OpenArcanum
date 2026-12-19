// SPDX-License-Identifier: GPL-3.0-or-later
import {
  foldOriginalResourceEffects,
  type OriginalResourceEffect,
} from '../../shared/character/OriginalCritterResources'
import { originalSourceNpcDexterity } from './OriginalSourceCombatSkill'

export interface OriginalPcArmorSource {
  readonly profile: 'original-source-pc64-armor-class-v1'
  readonly base: number
  readonly dexterity: number
  readonly effects: readonly OriginalResourceEffect[]
}
export interface OriginalNpcArmorSource {
  readonly profile: 'original-source-npc-armor-class-v1'
  readonly base: number
  readonly rawDexterity: number
  readonly race: number
  readonly effects: readonly OriginalResourceEffect[]
}
export interface OriginalArmorClassHost {
  guard<T>(body: () => T): T
  baseArmorClass(): number
  worn(slot: number): string | null
  objectType(item: string): number
  armorAdjustment(item: string): number
  armorMagicAdjustment(item: string): number
  adjustedMagicValue(item: string, value: number): number
  foldArmorEffects(value: number): number
  effectiveArmorAdjustment(): number
}
const signed = (n: number) => {
  if (!Number.isInteger(n) || n < -0x80000000 || n > 0x7fffffff) throw Error('Original armor class requires signed32')
  return n
}
const add = (a: number, b: number) => (a + b) | 0
/**43D880/465BA0, critter wearer, param3=0. Every actual worn slot is queried,
 * including weapons/non-Armor. Effects10 fold BEFORE the independently folded
 * derived stat10; combining these two folds changes original behavior. */
export function originalCritterArmorClass(host: OriginalArmorClassHost): number {
  return host.guard(() => {
    let armor = signed(host.baseArmorClass())
    for (let slot = 1000; slot <= 1008; slot++) {
      const item = host.worn(slot)
      if (item === null) continue
      if (typeof item !== 'string' || !item || item.length > 2048) throw Error('Original armor item identity required')
      if (signed(host.objectType(item)) !== 7) continue
      const ordinary = signed(host.armorAdjustment(item)),
        magic = signed(host.armorMagicAdjustment(item)),
        adjusted = signed(host.adjustedMagicValue(item, magic))
      armor = add(armor, add(ordinary, adjusted))
    }
    armor = signed(host.foldArmorEffects(armor))
    armor = add(armor, signed(host.effectiveArmorAdjustment()))
    return Math.max(0, Math.min(95, armor))
  })
}
/**4B0740 stat10 -> fresh effective DX -10 ->4EA690 -> native -9..95. */
export function originalArmorClassStat(source: OriginalPcArmorSource): number {
  if (source.profile !== 'original-source-pc64-armor-class-v1') throw Error('Actual PC64 armor source required')
  const dexterity = signed(source.dexterity)
  if (dexterity < 1 || dexterity > 20) throw Error('Current ordinary Human effective Dexterity required')
  return Math.max(-9, Math.min(95, foldOriginalResourceEffects(add(dexterity, -10), 10, source.effects)))
}
/** NPC4B0740 stat10 uses its own effective DX/racial bound, then folds the
 * derived stat10 separately from43D880's base-and-worn stat10 fold. */
export function originalNpcArmorClassStat(source: OriginalNpcArmorSource): number {
  if (source.profile !== 'original-source-npc-armor-class-v1') throw Error('Actual NPC armor source required')
  const dexterity = originalSourceNpcDexterity(source.rawDexterity, source.race, source.effects)
  return Math.max(-9, Math.min(95, foldOriginalResourceEffects(add(dexterity, -10), 10, source.effects)))
}
export interface OriginalItemValueHost {
  complexity(): number
  wearerType(): number
  aptitude(): number
}
/**461590/4614A0. Native re-reads complexity; even a zero magic scalar must
 * perform the reached aptitude query when the item's complexity is nonzero. */
export function originalItemAdjustedMagicValue(host: OriginalItemValueHost, input: number): number {
  const value = signed(input),
    initial = signed(host.complexity())
  if (initial === 0) return value
  const complexity = signed(host.complexity()),
    type = signed(host.wearerType())
  let relative = complexity
  if (type === 15 || type === 16) {
    relative = Math.trunc(add(signed(host.aptitude()), complexity) / 2) | 0
    relative =
      complexity >= 0 ? Math.max(0, Math.min(complexity, relative)) : Math.max(complexity, Math.min(0, relative))
  }
  const divisor = signed(host.complexity()),
    numerator = Math.imul(relative, value)
  if (divisor === 0 || (numerator === -0x80000000 && divisor === -1))
    throw Error('Original item magic native IDIV fault')
  const quotient = Math.trunc(numerator / divisor) | 0
  return initial > 0 ? quotient : add(value, -quotient)
}
