// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

/** Native425BF0 inputs only. These scalars do not grant an actor, path search,
 * current draft or motion writer; the defining host authenticates those. */
export interface OriginalActorPathParametersHost {
  guard<T>(body: () => T): T
  actorPresent(): boolean
  objectType(): number
  spellFlags(): number
  canOpenDoors(): number
  isBiped(): number
  concealed(): number
  effectiveProwling(): number
  fireResistance(): number
  effectiveStrength(): number
  inCombat(): number
}
type Port = Exclude<keyof OriginalActorPathParametersHost, 'guard'>
function fail(detail: string): never {
  throw Object.assign(new Error('Original actor path parameters: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_ACTOR_PATH_PARAMETERS',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function own(value: unknown, key: PropertyKey): unknown {
  check(value && typeof value === 'object' && !types.isProxy(value), 'own DATA host required')
  const row = Object.getOwnPropertyDescriptor(value, key)
  check(row && Object.hasOwn(row, 'value'), 'own DATA port required: ' + String(key))
  return row.value
}
function signed(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'signed DWORD required',
  )
  return value
}
function word(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0xffffffff,
    'native DWORD required',
  )
  return value >>> 0
}
function rejectPromise(value: unknown): void {
  if (!types.isPromise(value)) return
  // Consume a genuine ordinary rejected Promise without invoking an arbitrary
  // then/catch getter. Async ports are still faults, never delayed effects.
  if (!types.isProxy(value) && Object.getPrototypeOf(value) === Promise.prototype) {
    const constructor = Object.getOwnPropertyDescriptor(value, 'constructor')
    if (constructor === undefined || (Object.hasOwn(constructor, 'value') && constructor.value === Promise))
      Reflect.apply(Promise.prototype.then, value, [undefined, () => {}])
  }
  fail('synchronous port result required')
}

/** Exact flag assembly and lazy read order. In particular, native PCs bypass
 * the NPC AI-packet door lookup in45F550->4AEB10. Concealment alone does not set
 * bit200, and Strength is reached only when fire resistance is below45.
 * A refused immobilized path retains the caller's original flags. */
export function prepareOriginalActorPath(
  flags: number,
  mode: number,
  host: OriginalActorPathParametersHost,
): Readonly<{ nativeReturn: 0 | 1; flags: number }> {
  word(flags)
  signed(mode)
  const guard = own(host, 'guard')
  check(
    typeof guard === 'function' && !types.isProxy(guard) && !types.isAsyncFunction(guard),
    'synchronous guard required',
  )
  let entered = false,
    open = false,
    finished = false,
    failed = false,
    fault: unknown,
    result: Readonly<{ nativeReturn: 0 | 1; flags: number }> | undefined
  const poison = (error: unknown): never => {
      if (!failed) {
        failed = true
        fault = error
      }
      throw fault
    },
    call = (name: Port): unknown => {
      if (failed) throw fault
      try {
        check(open, 'path parameter port escaped its invocation')
        const method = own(host, name)
        check(
          typeof method === 'function' && !types.isProxy(method) && !types.isAsyncFunction(method),
          'synchronous port required: ' + name,
        )
        const value = Reflect.apply(method, host, [])
        rejectPromise(value)
        return value
      } catch (error) {
        return poison(error)
      }
    }
  const returned = Reflect.apply(guard, host, [
    () => {
      if (failed) throw fault
      try {
        check(!entered, 'path parameter guard replay refused')
        entered = true
        open = true
        const present = call('actorPresent')
        check(typeof present === 'boolean', 'boolean actor presence required')
        check(present, 'nonnull path moving object required')
        let nativeReturn: 0 | 1 = 1,
          next = word(flags)
        if (signed(call('objectType')) === 15 || signed(call('objectType')) === 16) {
          if (word(call('spellFlags')) & 0x1000000) nativeReturn = 0
          else {
            if (signed(call('canOpenDoors')) === 0) next |= 2
            if (signed(call('isBiped')) === 0) next |= 4
            if (signed(call('concealed')) !== 0 && signed(call('effectiveProwling')) < 1) next |= 0x200
            if (signed(call('fireResistance')) < 45 && signed(call('effectiveStrength')) !== 0) next |= 0x400
            if (mode !== 0 && signed(call('inCombat')) === 0) next |= 0x10
          }
        }
        finished = true
        return (result = Object.freeze({ nativeReturn, flags: next >>> 0 }))
      } catch (error) {
        return poison(error)
      } finally {
        open = false
      }
    },
  ])
  if (failed) throw fault
  rejectPromise(returned)
  check(entered && finished && result && returned === result, 'completed synchronous path parameter guard required')
  return result
}
