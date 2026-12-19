// SPDX-License-Identifier: GPL-3.0-or-later
/** Pure selected4B0490/4B0740/4B0EE0 Speed11 control flow. Required ports
 * own the real current actor/controlled PC, fresh effective DX, ordered effect
 * fold and native table bounds. No Source, equipment, movement, word-writing
 * or stat authority is granted by these scalar operations. */
import { types } from 'node:util'

export interface OriginalCritterSpeedHost {
  guard<T>(body: () => T): T
  objectType(): number //406CA0(actor,14F), repeated lazily for NPC
  effectiveDexterity(): number //actual4B0490(actor,1), fresh at EACH call
  queryControlledPcSpellFlag(mask: 0x04000000): number //458A80; actual40DA50 PC or NULL
  actorSpellFlags(): number //406CA0(actor,14), ONLY when preceding query is nonzero
  actorCritterFlags(): number //406CA0(actor,DA), reached after global spell branch
  foldSpeedEffects(value: number): number //4EA690(actor,11,value), preserves ordered recipe
  minimumSpeed(): number //4B0FC0(actor,11), actual PE table
  maximumSpeed(): number //4B0FD0(actor,11), including native getter's own prerequisites
}
const descriptor = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn,
  apply = Reflect.apply,
  isInteger = Number.isInteger,
  isProxy = types.isProxy,
  isPromise = types.isPromise,
  prototype = Object.getPrototypeOf,
  NativePromise = Promise,
  promisePrototype = Promise.prototype,
  promiseThen = Promise.prototype.then,
  species = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original critter speed: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_CRITTER_SPEED' })
}
function synchronous(value: unknown): void {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return
  // Promise.then itself can call constructor/species suppliers. Reuse the
  // descriptor-proven ordinary cohort solely for rejection consumption.
  if (!isProxy(value) && isPromise(value) && prototype(value) === promisePrototype) {
    const own = descriptor(value, 'constructor'),
      base = descriptor(promisePrototype, 'constructor'),
      selected = descriptor(NativePromise, species)
    if (
      (!own || (hasOwn(own, 'value') && own.value === NativePromise)) &&
      base &&
      hasOwn(base, 'value') &&
      base.value === NativePromise &&
      selected &&
      hasOwn(selected, 'get') &&
      selected.get === speciesGetter
    )
      void apply(promiseThen, value, [undefined, () => {}])
  }
  fail('native port must finish synchronously with a scalar result')
}
function integer(value: unknown): number {
  synchronous(value)
  if (typeof value !== 'number' || !isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 native result required')
  return value | 0
}
function word(value: unknown): number {
  synchronous(value)
  if (typeof value !== 'number' || !isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native DWORD result required')
  return value >>> 0
}
function port(
  host: OriginalCritterSpeedHost,
  key: keyof OriginalCritterSpeedHost,
  args: readonly unknown[] = [],
): unknown {
  if (!host || typeof host !== 'object' || isProxy(host)) fail('actual synchronous host record required')
  const row = descriptor(host, key)
  if (!row || !hasOwn(row, 'value') || typeof row.value !== 'function') fail('reached own DATA port required: ' + key)
  return apply(row.value, host, args)
}
function critter(host: OriginalCritterSpeedHost): boolean {
  return integer(port(host, 'objectType')) === 15 || integer(port(host, 'objectType')) === 16
}
/** 4B0EE0(actor,1) validates type again, then calls actual effectiveDX afresh. */
function dexterityBonus(host: OriginalCritterSpeedHost): boolean {
  return critter(host) && integer(port(host, 'effectiveDexterity')) > 19
}
/** 4B0740(actor,11): derived base ignores raw CRITTER_STAT_BASE_IDX[11]. */
function derived(host: OriginalCritterSpeedHost): number {
  if (!critter(host)) return 0
  let value = integer(port(host, 'effectiveDexterity'))
  if (dexterityBonus(host)) value = (value + 5) | 0
  return value
}
export function originalEffectiveCritterSpeed(host: OriginalCritterSpeedHost): number {
  return integer(
    port(host, 'guard', [
      () => {
        // 4B0490 type/ID prefix. Fixed stat11 is already a valid signed ID.
        if (!critter(host)) return 0
        let value = derived(host)
        if (integer(port(host, 'queryControlledPcSpellFlag', [0x04000000])) !== 0) {
          const flags = word(port(host, 'actorSpellFlags'))
          value = (value + ((flags & 0x04000000) === 0 ? -10 : 10)) | 0
        }
        if ((word(port(host, 'actorCritterFlags')) & 0x400) !== 0) value = (value - 5) | 0
        value = integer(port(host, 'foldSpeedEffects', [value]))
        // Native calls BOTH bounds before making the branch; max is not lazy.
        const minimum = integer(port(host, 'minimumSpeed')),
          maximum = integer(port(host, 'maximumSpeed'))
        if (minimum <= value) {
          if (maximum < value) value = maximum
          return value
        }
        return minimum
      },
    ]),
  )
}
