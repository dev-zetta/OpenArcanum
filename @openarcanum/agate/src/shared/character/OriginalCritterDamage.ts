// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { foldOriginalResourceEffects, type OriginalResourceEffect } from './OriginalCritterResources'

/** Detached arithmetic only. Callers must authenticate every actual actor,
 * native read, worn item, source field and effect before supplying these data.
 * No helper invokes a provider or performs 004B4390 hooks, mutable writes,
 * Resting, durability, death, notifications, RNG or multiplayer operations. */
export type OriginalDamageType = 0 | 1 | 2 | 3 | 4
export type OriginalResistanceType = 0 | 1 | 2 | 3 | 4
/** Native damage order: Normal, Poison, Electrical, Fire, Fatigue. */
export type OriginalDamageChannels = readonly [number, number, number, number, number]
/** Five independently reviewed query results in DAMAGE order. The final
 * Normal-resistance query must not borrow the first query's value. */
export type OriginalDamageResistanceReads = readonly [number, number, number, number, number]
/** Resistance IDs queried for Normal, Poison, Electrical, Fire and Fatigue,
 * in that order. Resistance enumeration: Normal, Fire, Electrical, Poison, Magic. */
export const ORIGINAL_DAMAGE_RESISTANCE_ORDER = Object.freeze([0, 3, 2, 1, 0] as const)
export interface OriginalArmorResistanceContribution {
  readonly adjustment: number
  /** Already reviewed/scaled 00461590 result, not a raw item magic value. */
  readonly magicAdjustment: number
}
export interface OriginalEffectiveResistanceInput {
  readonly resistanceType: OriginalResistanceType
  readonly base: number
  /** Actual reviewed contributions in native worn-slot order1000..1008.
   * Missing/nonarmor slots contribute nothing; repeats are not deduplicated. */
  readonly armor: readonly OriginalArmorResistanceContribution[]
  /** Actual effective CN is consumed only for Poison resistance type3. */
  readonly constitution?: number
  readonly effects: readonly OriginalResourceEffect[]
}
export class OriginalCritterDamageError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_CRITTER_DAMAGE'
  constructor(detail: string) {
    super(`Original critter damage: ${detail}`)
    this.name = 'OriginalCritterDamageError'
  }
}
function fail(detail: string): never {
  throw new OriginalCritterDamageError(detail)
}
function word(value: unknown): number {
  if (!Number.isInteger(value) || (value as number) < -0x80000000 || (value as number) > 0x7fffffff)
    fail('signed32 word required')
  return (value as number) | 0
}
function kind(value: unknown): OriginalDamageType {
  const result = word(value)
  if (result < 0 || result > 4) fail('native channel must be0..4')
  return result as OriginalDamageType
}
function data(value: unknown, keys: readonly string[], optional: readonly string[] = []): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    fail('ordinary own-data record required')
  const names = Reflect.ownKeys(value)
  if (
    names.some(key => typeof key !== 'string' || ![...keys, ...optional].includes(key)) ||
    keys.some(key => !Object.hasOwn(value, key))
  )
    fail('unexpected or missing record field')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of names as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) fail('accessor fields are unsupported')
    result[key] = descriptor.value
  }
  return result
}
function list(value: unknown, maximum: number): readonly unknown[] {
  if (types.isProxy(value) || !Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype)
    fail('ordinary dense array required')
  const length: unknown = Object.getOwnPropertyDescriptor(value, 'length')?.value
  if (
    typeof length !== 'number' ||
    !Number.isInteger(length) ||
    length < 0 ||
    length > maximum ||
    Reflect.ownKeys(value).length !== length + 1
  )
    fail('array limit, hole or extra field')
  const result: unknown[] = []
  for (let index = 0; index < length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) fail('array index must be own data')
    result.push(descriptor.value)
  }
  return result
}
function five(value: unknown): [number, number, number, number, number] {
  const rows = list(value, 5)
  if (rows.length !== 5) fail('exactly five native channels required')
  return [word(rows[0]), word(rows[1]), word(rows[2]), word(rows[3]), word(rows[4])]
}
const add = (left: number, right: number): number => (left + right) | 0
/** SCRIPT60 initializes all channels before writing exactly its selected word.
 * Negative and extreme signed words are data, not an injury permission.
 * Malformed channel IDs reject instead of emulating native memory corruption. */
export function originalScriptDamageChannels(amount: number, damageType: OriginalDamageType): OriginalDamageChannels {
  const value = word(amount),
    type = kind(damageType),
    channels: [number, number, number, number, number] = [0, 0, 0, 0, 0]
  channels[type] = value
  return Object.freeze(channels)
}
/** 005B5804. Damage and resistance enumerations deliberately differ. */
export function originalDamageResistanceType(damageType: OriginalDamageType): OriginalResistanceType {
  return ORIGINAL_DAMAGE_RESISTANCE_ORDER[kind(damageType)]
}
/** 004B6860, after its caller has performed EVERY native query in the exported
 * order. Each read is already clamped0..95 by0043D6D0. Fatigue scales that
 * final read by3/4. IMUL wraps before IDIV100; subtraction wraps afterwards.
 * This does not skip reads or implement the native host/ignore-resistance gates. */
export function applyOriginalDamageResistance(
  input: OriginalDamageChannels,
  resistanceReads: OriginalDamageResistanceReads,
): OriginalDamageChannels {
  const channels = five(input),
    reads = five(resistanceReads)
  for (const value of reads) if (value < 0 || value > 95) fail('reviewed effective resistance must be0..95')
  for (let index = 0; index < 5; index++) {
    const resistance = index === 4 ? Math.trunc(Math.imul(reads[index]!, 3) / 4) : reads[index]!
    if (resistance > 0)
      channels[index] = add(channels[index]!, -Math.trunc(Math.imul(channels[index]!, resistance) / 100))
  }
  return Object.freeze(channels)
}
/** Critter branch of0043D6D0: base, then each armor's ordinary and already
 * adjusted magic contribution, Poison CN bonus, all native resistance effects,
 * then clamp0..95. No other racial/actor branch is inferred from these inputs.
 * Existing effect admission/IDIV faults remain OriginalCritterResources errors. */
export function effectiveOriginalDamageResistance(input: OriginalEffectiveResistanceInput): number {
  const row = data(input, ['resistanceType', 'base', 'armor', 'effects'], ['constitution']),
    type = kind(row.resistanceType)
  let value = word(row.base)
  for (const inputArmor of list(row.armor, 9)) {
    const armor = data(inputArmor, ['adjustment', 'magicAdjustment'])
    value = add(value, word(armor.adjustment))
    value = add(value, word(armor.magicAdjustment))
  }
  if (Object.hasOwn(row, 'constitution')) word(row.constitution)
  if (type === 3) {
    if (!Object.hasOwn(row, 'constitution')) fail('Poison resistance requires reviewed effective CN')
    const bonus = Math.imul(add(word(row.constitution), -4), 5)
    if (bonus > 0) value = add(value, bonus)
  }
  value = foldOriginalResourceEffects(value, type, row.effects as readonly OriginalResourceEffect[])
  return Math.max(0, Math.min(95, value))
}
/** 004B54B0 forwards a native worn slot; it neither chooses a random item nor
 * reads one. SCRIPT60 hit_loc0 follows the default torso/body-armor slot1006. */
export function originalFireDamageWornSlot(hitLocation: number): 1000 | 1006 | 1007 | 1008 {
  switch (word(hitLocation)) {
    case 1:
      return 1000
    case 2:
      return 1007
    case 3:
      return 1008
    default:
      return 1006
  }
}
