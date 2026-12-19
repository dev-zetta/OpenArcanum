// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

/** Native425840's synchronous, invocation-local target NoBlock bracket.
 * This kernel grants no actor, flag, Ground, render or mutation authority. */
export interface OriginalAttackNearCollisionHost {
  guard<T>(body: () => T): T
  collisionFlags(): number //4257E0, initially0; only bits0/1 can be added
  terrainBlocked(): number //4D7110(target LOCATION, literal initialized0)
  targetFlags(): number //406CA0(target, OBJ_F_FLAGS13)
  setTargetNoBlock(): void //43D0E0(target,400)
  clearTargetNoBlock(): void //43D280(target,400)
  traverse(flags: number): Readonly<{ status: number; hasBlocker: boolean; blockerClass: number | null }> //43FDC0
}
const descriptor = Object.getOwnPropertyDescriptor,
  own = Object.hasOwn,
  prototype = Object.getPrototypeOf,
  isProxy = types.isProxy,
  isPromise = types.isPromise,
  apply = Reflect.apply,
  promisePrototype = Promise.prototype,
  promiseThen = Promise.prototype.then,
  NativePromise = Promise,
  species = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original attack near collision: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_ATTACK_NEAR_COLLISION',
  })
}
function scalar(value: unknown): void {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return
  if (!isProxy(value) && isPromise(value) && prototype(value) === promisePrototype) {
    const c = descriptor(value, 'constructor'),
      b = descriptor(promisePrototype, 'constructor'),
      s = descriptor(NativePromise, species)
    if (
      (!c || (own(c, 'value') && c.value === NativePromise)) &&
      b &&
      own(b, 'value') &&
      b.value === NativePromise &&
      s &&
      own(s, 'get') &&
      s.get === speciesGetter
    )
      apply(promiseThen, value, [undefined, () => {}])
  }
  fail('native port must complete synchronously with a scalar result')
}
function word(value: unknown): number {
  scalar(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native DWORD required')
  return value >>> 0
}
function signed(value: unknown): number {
  scalar(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 native operand required')
  return value
}
function data(value: unknown, key: string): unknown {
  if (!value || typeof value !== 'object' || isProxy(value) || isPromise(value))
    fail('native own-DATA traversal required')
  const d = descriptor(value, key)
  if (!d || !own(d, 'value')) fail('native traversal accessor refused')
  return d.value
}
function noResult(value: unknown): void {
  scalar(value)
  if (value !== undefined) fail('native flag port must return no result')
}
/** Literal425840: terrain precedes target flags, only an initially clear400
 * is set/cleared, and only native blocker class0 makes the traversal fail.
 * A class out-slot not written by43FE00 stays explicitly indeterminate.
 * Engine faults additionally restore the local bracket and poison the draft. */
export function originalAttackNearCollision(host: OriginalAttackNearCollisionHost): 0 | 1 {
  return host.guard(() => {
    const flags = word(host.collisionFlags())
    if (flags > 3) fail('4257E0 collision flags0..3 required')
    if (signed(host.terrainBlocked()) !== 0) return 1
    const changed = (word(host.targetFlags()) & 0x400) === 0
    let result: 0 | 1 | undefined,
      failed = false,
      fault: unknown
    try {
      if (changed) noResult(host.setTargetNoBlock())
      const traversal = host.traverse(flags),
        status = signed(data(traversal, 'status'))
      let selected = status !== 0
      if (!selected) {
        const present = data(traversal, 'hasBlocker')
        if (typeof present !== 'boolean') fail('native blocker presence required')
        selected = present
      }
      result = 0
      if (selected) {
        const kind = data(traversal, 'blockerClass')
        if (kind === null) fail('425840 reached indeterminate blocker class')
        if (signed(kind) === 0) result = 1
      }
    } catch (error) {
      failed = true
      fault = error
    }
    if (changed)
      try {
        noResult(host.clearTargetNoBlock())
      } catch (error) {
        if (failed) throw new AggregateError([fault, error], 'Near collision and target flag restoration failed')
        throw error
      }
    if (failed) throw fault
    return result!
  })
}
