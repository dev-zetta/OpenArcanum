// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalResistanceType } from '../../shared/character/OriginalCritterDamage'

/**43D6D0's operation order. The caller supplies genuine current object,
 * equipment, stat and effect readers; these ports confer no Source or damage
 * permission. Magic restriction is the native fourth argument, not a cache. */
export interface OriginalDamageResistanceHost {
  guard<T>(body: () => T): T
  intField(id: string, field: 0x14f | 0x60 | 0xda): number
  intArrayField(id: string, field: 0x1f | 0x9a | 0x9b, index: OriginalResistanceType): number
  worn(id: string, slot: number): string | null
  /**464370, reached only for restricted magic and positive complexity. */
  armorMagicAllowed(id: string): number
  /**461590, after the actual magic array cell is read. */
  adjustedMagicValue(itemId: string, wearerId: string, value: number): number
  constitution(id: string): number
  /**4EA9C0 includes the original ordered causes/operations. */
  foldResistance(id: string, type: OriginalResistanceType, value: number): number
}
const descriptor = Object.getOwnPropertyDescriptor,
  has = Object.hasOwn,
  apply = Reflect.apply,
  promisePrototype = Promise.prototype,
  promiseThen = Promise.prototype.then,
  NativePromise = Promise,
  species = Symbol.species,
  speciesGetter = descriptor(Promise, species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original damage resistance: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_DAMAGE_RESISTANCE',
  })
}
function call(host: OriginalDamageResistanceHost, name: keyof OriginalDamageResistanceHost, args: unknown[]): unknown {
  if (!host || typeof host !== 'object' || types.isProxy(host)) fail('ordinary synchronous host required')
  const d = descriptor(host, name)
  if (
    !d ||
    !has(d, 'value') ||
    typeof d.value !== 'function' ||
    types.isProxy(d.value) ||
    types.isAsyncFunction(d.value)
  )
    fail('synchronous port required: ' + name)
  const value = apply(d.value, host, args)
  if (types.isPromise(value)) {
    if (!types.isProxy(value) && Object.getPrototypeOf(value) === promisePrototype) {
      const c = descriptor(value, 'constructor'),
        b = descriptor(promisePrototype, 'constructor'),
        s = descriptor(NativePromise, species)
      if (
        (!c || (has(c, 'value') && c.value === NativePromise)) &&
        b &&
        has(b, 'value') &&
        b.value === NativePromise &&
        s?.get === speciesGetter
      )
        apply(promiseThen, value, [undefined, () => {}])
    }
    fail('synchronous result required: ' + name)
  }
  return value
}
function signed(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 result required')
  return value
}
function word(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native DWORD required')
  return value >>> 0
}
function identity(value: unknown, nullable = false): string | null {
  if (nullable && value === null) return null
  if (typeof value !== 'string' || !value.length || value.length > 4096 || /[\x00-\x1f\x7f]/.test(value))
    fail('actual object identity required')
  return value
}

/** Full native getter, including noncritter clamp, all nine first-match worn
 * queries, optional magic gating, poison CN and the ignored45F730 NPC query.
 * Every addition/multiply wraps before comparison just as native signed32. */
export function originalDamageResistance(
  host: OriginalDamageResistanceHost,
  targetId: string,
  type: OriginalResistanceType,
  restrictMagic = 0,
): number {
  let invoked = false,
    complete = false,
    accepted: number | undefined
  const result = call(host, 'guard', [
    () => {
      if (invoked) fail('guard replay')
      invoked = true
      const actor = identity(targetId)!,
        kind = signed(type),
        restriction = signed(restrictMagic)
      if (kind < 0 || kind > 4) fail('native resistance type0..4 required')
      const resistanceType = kind as OriginalResistanceType
      let value = signed(call(host, 'intArrayField', [actor, 0x1f, resistanceType]))
      const actorType = word(call(host, 'intField', [actor, 0x14f]))
      if (actorType === 15 || actorType === 16) {
        for (let slot = 1000; slot <= 1008; slot++) {
          const item = identity(call(host, 'worn', [actor, slot]), true)
          if (item === null || word(call(host, 'intField', [item, 0x14f])) !== 7) continue
          value = (value + signed(call(host, 'intArrayField', [item, 0x9a, resistanceType]))) | 0
          if (
            restriction === 0 ||
            signed(call(host, 'intField', [item, 0x60])) < 1 ||
            signed(call(host, 'armorMagicAllowed', [item])) !== 0
          ) {
            const raw = signed(call(host, 'intArrayField', [item, 0x9b, resistanceType]))
            value = (value + signed(call(host, 'adjustedMagicValue', [item, actor, raw]))) | 0
          }
        }
        if (resistanceType === 3) {
          const bonus = Math.imul((signed(call(host, 'constitution', [actor])) - 4) | 0, 5)
          if (bonus > 0) value = (value + bonus) | 0
        }
        value = signed(call(host, 'foldResistance', [actor, resistanceType, value]))
        if (actorType === 16) {
          //43D6D0 ignores45F730's result. Preserve its two short-circuited type
          // reads and reached DA read; do not turn it into a resistance bonus.
          if (
            word(call(host, 'intField', [actor, 0x14f])) === 15 ||
            word(call(host, 'intField', [actor, 0x14f])) === 16
          )
            word(call(host, 'intField', [actor, 0xda]))
        }
      }
      accepted = Math.max(0, Math.min(95, value))
      complete = true
      return accepted
    },
  ])
  if (!invoked || !complete || result !== accepted) fail('actual synchronous guard result required')
  return accepted!
}
