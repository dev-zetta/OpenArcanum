// SPDX-License-Identifier: GPL-3.0-or-later
/** Numeric68180/68190/681A0 state only. An apparent owner/controller shape
 * grants nothing; a genuine SourceWorld must retain its own factory pair.
 * This module has no client, ScriptGame, UI, inventory or Queue endpoint. */
declare const counterBrand: unique symbol
declare const controllerBrand: unique symbol
export interface OriginalPickupCounter {
  readonly [counterBrand]: true
}
export interface OriginalPickupCounterController {
  readonly [controllerBrand]: true
}
export interface OriginalPickupCounterPair {
  readonly counter: OriginalPickupCounter
  readonly controller: OriginalPickupCounterController
}
interface State {
  word: number
  disposed: boolean
}
const NativeWeakMap = WeakMap,
  NativeWeakRef = WeakRef,
  nativeApply = Reflect.apply,
  weakGet = WeakMap.prototype.get,
  weakSet = WeakMap.prototype.set,
  deref = WeakRef.prototype.deref,
  nativeFreeze = Object.freeze,
  nativeInteger = Number.isInteger,
  NativeError = Error,
  define = Object.defineProperty
const counters = new NativeWeakMap<object, State>(),
  controllers = new NativeWeakMap<object, WeakRef<State>>()
function fail(detail: string): never {
  const error = new NativeError('Original pickup counter: ' + detail)
  define(error, 'code', {
    __proto__: null,
    value: 'INVALID_ORIGINAL_PICKUP_COUNTER',
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
  throw error
}
function word(input: number): number {
  if (typeof input !== 'number' || !nativeInteger(input) || input < -0x80000000 || input > 0x7fffffff)
    fail('signed32 word required')
  return input
}
/** Exact INC/DEC DWORD wrapping, interpreted as signed32. No clamping,
 * boolean replacement, token count or safe-integer arithmetic is substituted. */
export function incrementOriginalPickupCounterWord(input: number): number {
  return (word(input) + 1) | 0
}
export function decrementOriginalPickupCounterWord(input: number): number {
  return (word(input) - 1) | 0
}
/**681A0 callers have different comparisons: pickup uses !=0; the native
 * Container-removal follow-up uses >0. These numeric predicates grant no action. */
export function originalPickupCounterPermitsPickup(input: number): boolean {
  return word(input) !== 0
}
export function originalPickupCounterPermitsContainerRemoval(input: number): boolean {
  return word(input) > 0
}
function state(counter: OriginalPickupCounter): State {
  const value =
    counter && typeof counter === 'object'
      ? (nativeApply(weakGet, counters, [counter]) as State | undefined)
      : undefined
  if (!value || value.disposed) fail('foreign or disposed counter')
  return value
}
function controlled(controller: OriginalPickupCounterController): State {
  const reference =
      controller && typeof controller === 'object'
        ? (nativeApply(weakGet, controllers, [controller]) as WeakRef<State> | undefined)
        : undefined,
    value = reference ? (nativeApply(deref, reference, []) as State | undefined) : undefined
  if (!value || value.disposed) fail('foreign, expired or disposed controller')
  return value
}
/** Native460E70 success initializes the subsystem word to1. The real World
 * creates one pair, keeps its controller private and never imports a word
 * from client data or a checkpoint. A new pair is a different lifetime. */
export function createOriginalPickupCounter(): OriginalPickupCounterPair {
  const value: State = { word: 1, disposed: false },
    counter = nativeFreeze({}) as OriginalPickupCounter,
    controller = nativeFreeze({}) as OriginalPickupCounterController
  nativeApply(weakSet, counters, [counter, value])
  nativeApply(weakSet, controllers, [controller, new NativeWeakRef(value)])
  return nativeFreeze({ counter, controller })
}
export function readOriginalPickupCounter(counter: OriginalPickupCounter): number {
  return state(counter).word
}
/** Only the private owning server subsystem/controller calls native writers.
 * Modern per-client container UI never receives or invokes this capability. */
export function incrementOriginalPickupCounter(controller: OriginalPickupCounterController): number {
  const value = controlled(controller)
  value.word = incrementOriginalPickupCounterWord(value.word)
  return value.word
}
export function decrementOriginalPickupCounter(controller: OriginalPickupCounterController): number {
  const value = controlled(controller)
  value.word = decrementOriginalPickupCounterWord(value.word)
  return value.word
}
/** Revocation is idempotent for its actual owner. Old writers cannot affect a
 * replacement World even when they outlive its stopped server. */
export function disposeOriginalPickupCounter(counter: OriginalPickupCounter): void {
  const value =
    counter && typeof counter === 'object'
      ? (nativeApply(weakGet, counters, [counter]) as State | undefined)
      : undefined
  if (!value) fail('foreign counter disposal')
  value.disposed = true
  value.word = 0
}
