// SPDX-License-Identifier: GPL-3.0-or-later
/** Original435BD0 constructor control flow. Numeric queries grant no actor,
 * physical animation slot, initialized frame or insertion permission. */
import { types } from 'node:util'
import type { OriginalCombatObjectId } from './OriginalCombatContext'
import type { OriginalActorGoalHeader } from '../authority/OriginalActorGoalSlots'

//5B03D0[2] ->5A5DD0: [5,1,0,0,0,-1,-1,-1]. Query metadata only;
//5A1908 in435BD0 is the output AnimID triple, NOT the goal header.
export const ORIGINAL_FIDGET_GOAL_HEADER: OriginalActorGoalHeader = Object.freeze({
  goal: 2,
  priority: 1,
  header8: 0,
  aliases: Object.freeze([-1, -1, -1] as const),
})
export interface OriginalFidgetHost {
  guard<T>(body: () => T): T
  legacyNetworkFlags(): number
  objectType(actor: OriginalCombatObjectId): number
  assertionFailed(file: '00435BD0', line: 0x4015, expression: 'obj_type_is_critter(objType)'): unknown
  canStart(actor: OriginalCombatObjectId, cost: 0): number //4348E0
  isFidgeting(actor: OriginalCombatObjectId): number //4234F0 ->44E830(goal2)
  hasMainGoal(actor: OriginalCombatObjectId): number //423300 ROOT header+8
  currentAid(actor: OriginalCombatObjectId): number
  artAnimation(aid: number): number
  prepareGoal(actor: OriginalCombatObjectId, goal: 2): object | null //44D4E0
  addGoal(goal: object): number //44D520 with actual AnimID output owner
}
const get = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn,
  isProxy = types.isProxy,
  isPromise = types.isPromise,
  NativePromise = Promise,
  promisePrototype = Promise.prototype,
  then = Promise.prototype.then,
  apply = Reflect.apply,
  getPrototype = Object.getPrototypeOf,
  species = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original fidget request: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_FIDGET' })
}
function scalar(value: unknown): void {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return
  // Promise.then performs constructor/species lookups. Consume only the
  // ordinary, descriptor-proven intrinsic cohort; never dispatch a supplier
  // merely to reject an asynchronous native port.
  if (!isProxy(value) && isPromise(value) && getPrototype(value) === promisePrototype) {
    const constructor = get(value, 'constructor'),
      base = get(promisePrototype, 'constructor'),
      selected = get(NativePromise, species)
    if (
      (!constructor || (hasOwn(constructor, 'value') && constructor.value === NativePromise)) &&
      base &&
      hasOwn(base, 'value') &&
      base.value === NativePromise &&
      selected &&
      hasOwn(selected, 'get') &&
      selected.get === speciesGetter
    )
      void apply(then, value, [undefined, () => {}])
  }
  fail('native port must finish synchronously with a scalar result')
}
function integer(value: unknown, minimum: number, maximum: number): number {
  scalar(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < minimum || value > maximum)
    fail('native32 scalar required')
  return value
}
const word = (v: unknown) => integer(v, -0x80000000, 0xffffffff) >>> 0,
  signed = (v: unknown) => integer(v, -0x80000000, 0x7fffffff)
/** False is a normal original return; earlier staged effects belong to the
 * surrounding authoritative transaction, including a suppressed idle request. */
export function requestOriginalFidget(actor: OriginalCombatObjectId, host: OriginalFidgetHost): 0 | 1 {
  return host.guard(() => {
    if (word(host.legacyNetworkFlags()) & 1) return 1
    scalar(actor)
    if (actor === null) return 0
    if (typeof actor !== 'string' || !actor || actor.length > 2048 || /[\x00-\x1f\x7f]/.test(actor))
      fail('actual object identity required')
    const type = signed(host.objectType(actor))
    if (type !== 15 && type !== 16) {
      scalar(host.assertionFailed('00435BD0', 0x4015, 'obj_type_is_critter(objType)'))
      return 0
    }
    if (
      signed(host.canStart(actor, 0)) === 0 ||
      signed(host.isFidgeting(actor)) !== 0 ||
      signed(host.hasMainGoal(actor)) !== 0
    )
      return 0
    if (signed(host.artAnimation(word(host.currentAid(actor)))) !== 0) return 0
    const goal = host.prepareGoal(actor, 2)
    if (goal === null) return 0
    if (typeof goal !== 'object' || types.isProxy(goal) || types.isPromise(goal))
      fail('actual synchronously initialized goal required')
    return signed(host.addGoal(goal)) !== 0 ? 1 : 0
  })
}
