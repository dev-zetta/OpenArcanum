// SPDX-License-Identifier: GPL-3.0-or-later
/** Native4A9F10, in native order. World/Source/AI services own all actors,
 * perception and effects. This driver grants no read or mutation permission. */
import { types } from 'node:util'
import type { OriginalCombatObjectId as Id } from './OriginalCombatContext'
export interface OriginalNpcWitnessAlarmHost {
  guard<T>(body: () => T): T
  npcFlags(witness: Id): number
  leader(witness: Id): Id
  isSleeping(witness: Id): boolean
  wake(witness: Id): void
  protection(witness: Id, subject: Id): number
  query4AF260(witness: Id, subject: Id): number
  query4AF470(witness: Id, subject: Id, loudness: 0 | 1 | 2): number
  reactToThreat(witness: Id, source: Id): void
  socialClass(witness: Id): number
  critterFlags(witness: Id): number
  currentState(witness: Id): number
  notifyFromObject(witness: Id, mode: 2, source: Id, quiet: 0): void
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC witness alarm: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_WITNESS_ALARM',
  })
}
const own = Object.getOwnPropertyDescriptor,
  apply = Reflect.apply,
  prototype = Object.getPrototypeOf,
  nativePromise = Promise,
  promisePrototype = Promise.prototype,
  then = Promise.prototype.then,
  species = Symbol.species,
  speciesGetter = own(Promise, Symbol.species)!.get
function call(h: OriginalNpcWitnessAlarmHost, key: keyof OriginalNpcWitnessAlarmHost, args: unknown[] = []): unknown {
  if (!h || typeof h !== 'object' || types.isProxy(h)) fail('own synchronous ports required')
  const d = own(h, key)
  if (
    !d ||
    !Object.hasOwn(d, 'value') ||
    typeof d.value !== 'function' ||
    types.isProxy(d.value) ||
    types.isAsyncFunction(d.value)
  )
    fail('own synchronous port required: ' + key)
  const value = apply(d.value, h, args)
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
    fail('native scalar required: ' + key)
  }
  return value
}
function int(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native word required')
  return value
}
function id(value: unknown): Id {
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    fail('native object identity required')
  return value as Id
}
function predicate(value: unknown): boolean {
  if (typeof value !== 'boolean') fail('native predicate required')
  return value
}
function write(h: OriginalNpcWitnessAlarmHost, key: keyof OriginalNpcWitnessAlarmHost, args: unknown[]): void {
  if (call(h, key, args) !== undefined) fail('void mutation required: ' + key)
}
export function notifyOriginalNpcWitnessAlarm(
  h: OriginalNpcWitnessAlarmHost,
  witness: Id,
  source: Id,
  target: Id,
  loudness: 0 | 1 | 2,
): void {
  witness = id(witness)
  source = id(source)
  target = id(target)
  if (witness === null || source === null || target === null || (loudness !== 0 && loudness !== 1 && loudness !== 2))
    fail('actual NPC alarm operands required')
  let invoked = false,
    complete = false
  const result = call(h, 'guard', [
    () => {
      if (invoked) fail('native guard replay')
      invoked = true
      const run = () => {
        const flags = int(call(h, 'npcFlags', [witness])),
          leader = (flags & 8) === 0 ? id(call(h, 'leader', [witness])) : null
        if (witness === target || witness === source || leader === source || leader === target) return
        if (predicate(call(h, 'isSleeping', [witness]))) write(h, 'wake', [witness])
        // Both native costs must be nonzero for the subject to remain unperceived.
        const unperceived = (subject: Id) =>
          int(call(h, 'query4AF260', [witness, subject])) !== 0 &&
          int(call(h, 'query4AF470', [witness, subject, loudness])) !== 0
        if (int(call(h, 'protection', [witness, target])) !== 0) {
          if (!unperceived(target)) write(h, 'reactToThreat', [witness, source])
          return
        }
        if (int(call(h, 'protection', [witness, source])) !== 0) {
          if (!unperceived(source)) write(h, 'reactToThreat', [witness, target])
          return
        }
        if (int(call(h, 'socialClass', [witness])) === 5) return
        if ((int(call(h, 'critterFlags', [witness])) & 0x08000000) !== 0) return
        if (int(call(h, 'currentState', [witness])) !== 0) return
        if (!unperceived(target)) write(h, 'notifyFromObject', [witness, 2, source, 0])
      }
      run()
      complete = true
    },
  ])
  if (!invoked || !complete || result !== undefined) fail('actual synchronous native guard required')
}
