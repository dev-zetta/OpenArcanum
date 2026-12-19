// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatObjectId as Id } from './OriginalCombatContext'
/**45F9D0. All stat/perception/equipment suppliers belong to the caller's
 * actual invocation; these scalar ports confer no actor or mutation role. */
export interface OriginalAttackBackstabHost {
  guard<T>(body: () => T): T
  backstabLevel(source: Id): number
  targetDetectsSource(target: Id, source: Id): number
  selectWeapon(source: Id): Id
  itemAid(weapon: string): number
  artWeapon(aid: number): number
  backstabTraining(source: Id): number
}
const own = Object.getOwnPropertyDescriptor,
  apply = Reflect.apply,
  prototype = Object.getPrototypeOf,
  nativePromise = Promise,
  promisePrototype = Promise.prototype,
  then = Promise.prototype.then,
  species = Symbol.species,
  speciesGetter = own(Promise, Symbol.species)!.get
function fail(message: string): never {
  throw Object.assign(new Error('Original Backstab gate: ' + message), { code: 'UNSUPPORTED_ORIGINAL_BACKSTAB_GATE' })
}
function port(host: OriginalAttackBackstabHost, key: keyof OriginalAttackBackstabHost, args: unknown[] = []): unknown {
  if (!host || typeof host !== 'object' || types.isProxy(host)) fail('own synchronous native ports required')
  const d = own(host, key)
  if (
    !d ||
    !Object.hasOwn(d, 'value') ||
    typeof d.value !== 'function' ||
    types.isProxy(d.value) ||
    types.isAsyncFunction(d.value)
  )
    fail('own synchronous native port required: ' + key)
  const value = apply(d.value, host, args)
  if (value !== null && (typeof value === 'object' || typeof value === 'function')) {
    if (!types.isProxy(value) && types.isPromise(value) && prototype(value) === promisePrototype) {
      const c = own(value, 'constructor'),
        b = own(promisePrototype, 'constructor'),
        s = own(nativePromise, species)
      if (
        (!c || (Object.hasOwn(c, 'value') && c.value === nativePromise)) &&
        b &&
        Object.hasOwn(b, 'value') &&
        b.value === nativePromise &&
        s?.get === speciesGetter
      )
        void apply(then, value, [undefined, () => {}])
    }
    fail('native scalar result required: ' + key)
  }
  return value
}
function integer(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 result required')
  return value
}
function identity(value: unknown): Id {
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    fail('native object identity required')
  return value as Id
}
export function qualifiesOriginalBackstab(host: OriginalAttackBackstabHost, source: Id, target: Id): 0 | 1 {
  identity(source)
  identity(target)
  let invoked = false,
    complete = false
  const result = port(host, 'guard', [
    () => {
      if (invoked) fail('native guard replay')
      invoked = true
      const run = (): 0 | 1 => {
        if (integer(port(host, 'backstabLevel', [source])) === 0) return 0
        if (integer(port(host, 'targetDetectsSource', [target, source])) !== 0) return 0
        const weapon = identity(port(host, 'selectWeapon', [source]))
        if (weapon === null) return 0
        const aid = port(host, 'itemAid', [weapon])
        if (typeof aid !== 'number' || !Number.isInteger(aid) || aid < -0x80000000 || aid > 0xffffffff)
          fail('native ART word required')
        const kind = integer(port(host, 'artWeapon', [aid]))
        if (kind === 2) return 1
        const training = integer(port(host, 'backstabTraining', [source]))
        return training > 1 && (kind === 3 || kind === 4 || kind === 7) ? 1 : 0
      }
      const value = run()
      complete = true
      return value
    },
  ])
  if (!invoked || !complete || (result !== 0 && result !== 1)) fail('actual native guard result required')
  return result
}
