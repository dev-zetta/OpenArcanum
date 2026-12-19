// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalActorGoalHandle } from './OriginalActorGoalSlots'
type Handle = OriginalActorGoalHandle
export interface OriginalItemSkillInvocation<Captured> {
  readonly user: Captured
  readonly target: Captured
  readonly item: Captured
  readonly skill: number
  readonly adjustment: number
  readonly flags: number
  /**4C7090 explicitly zeros LOCATION+60/+64. Unwritten context padding
   * is not part of this projection and must never be invented as zero. */
  readonly targetLocation: Readonly<{ low: 0; high: 0 }>
}
/**428E10 numeric ordering only. Captured object records and this invocation
 * grant no Source access, skill roll, inventory ownership or lock writer. */
export interface OriginalItemUseCallbackHost<Captured> {
  guard<T>(body: () => T): T
  source(): Handle
  target(): Handle
  /** Current frame+20/+24, read again after the first three440E0 calls. */
  item(): Handle
  skill(): number
  adjustment(): number
  frameFlags(): number
  objectFlags(object: Handle): number
  itemOwner(item: Handle): Readonly<{ found: number; owner: Handle }>
  captureObject(object: Handle): Captured
  invokeSkill(request: Readonly<OriginalItemSkillInvocation<Captured>>): number
  assertionFailed(line: 0x1935 | 0x1938, expression: string): void
}
const apply = Reflect.apply,
  own = Object.getOwnPropertyDescriptor,
  has = Object.hasOwn,
  freeze = Object.freeze
function fail(detail: string): never {
  throw Object.assign(new Error('Original item-use callback: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_ITEM_USE_CALLBACK',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function data(input: unknown, key: PropertyKey): unknown {
  check(input && typeof input === 'object' && !types.isProxy(input), 'own DATA required')
  const d = own(input, key)
  check(d && has(d, 'value'), 'own DATA field required: ' + String(key))
  return d.value
}
function signed(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'signed32 result required',
  )
  return value
}
function word(value: unknown): number {
  check(typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff, 'DWORD required')
  return value
}
function handle(input: unknown): Handle {
  check(
    input && typeof input === 'object' && !types.isProxy(input) && Reflect.ownKeys(input).length === 2,
    'native handle required',
  )
  return freeze({ low: word(data(input, 'low')), high: word(data(input, 'high')) })
}
function empty(value: Handle): boolean {
  return value.low === 0 && value.high === 0
}
function sentinel(value: Handle): boolean {
  return value.low === 0xffffffff && value.high === 0xffffffff
}
export function performOriginalItemUse<Captured>(host: OriginalItemUseCallbackHost<Captured>): 0 | 1 {
  const guard = data(host, 'guard')
  check(
    typeof guard === 'function' && !types.isProxy(guard) && !types.isAsyncFunction(guard),
    'synchronous guard required',
  )
  let entered = false,
    open = false,
    complete = false,
    failed = false,
    fault: unknown,
    value: 0 | 1 = 0
  const poison = (error: unknown): never => {
      if (!failed) {
        failed = true
        fault = error
      }
      throw fault
    },
    call = (name: Exclude<keyof OriginalItemUseCallbackHost<Captured>, 'guard'>, args: unknown[] = []): unknown => {
      if (failed) throw fault
      try {
        check(open, 'item-use callback escaped its invocation')
        const method = data(host, name)
        check(
          typeof method === 'function' && !types.isProxy(method) && !types.isAsyncFunction(method),
          'synchronous port required: ' + name,
        )
        const result = apply(method, host, args)
        check(!types.isPromise(result), 'synchronous port result required')
        return result
      } catch (error) {
        return poison(error)
      }
    },
    effect = (line: 0x1935 | 0x1938, expression: string) =>
      check(call('assertionFailed', [line, expression]) === undefined, 'void assertion required')
  const result = apply(guard, host, [
    () => {
      if (failed) throw fault
      try {
        check(!entered, 'item-use guard replay refused')
        entered = true
        open = true
        const actor = handle(call('source'))
        let target = handle(call('target'))
        const item = handle(call('item'))
        if (empty(actor)) effect(0x1935, 'sourceObj != OBJ_HANDLE_NULL')
        if (empty(target)) {
          target = item
          if (empty(target)) effect(0x1938, 'targetObj != OBJ_HANDLE_NULL')
        }
        const skill = signed(call('skill')),
          adjustment = signed(call('adjustment'))
        if (empty(actor) || empty(target) || (word(call('objectFlags', [target])) & 3) !== 0) {
          complete = true
          return (value = 0)
        }
        if (!empty(item)) {
          if ((word(call('objectFlags', [item])) & 3) !== 0) {
            complete = true
            return (value = 0)
          }
          const parent = call('itemOwner', [item]),
            found = signed(data(parent, 'found'))
          if (found === 0) {
            complete = true
            return (value = 0)
          }
          const owner = handle(data(parent, 'owner'))
          if (owner.low !== actor.low || owner.high !== actor.high) {
            complete = true
            return (value = 0)
          }
        }
        const normalized = sentinel(target) ? freeze({ low: 0, high: 0 }) : target,
          user = call('captureObject', [actor]) as Captured,
          to = call('captureObject', [normalized]) as Captured
        let tool = call('captureObject', [item]) as Captured
        const currentItem = handle(call('item'))
        if (!sentinel(currentItem)) tool = call('captureObject', [currentItem]) as Captured
        const frameFlags = word(call('frameFlags')),
          flags = ((frameFlags & 1) !== 0 ? 2 : 0) | ((frameFlags & 0x2000) !== 0 ? 0x1000 : 0)
        // The native skill return is ignored. A normal failed roll still has
        // its RNG/presentation/lock consequences and is not an exception.
        signed(
          call('invokeSkill', [
            freeze({
              user,
              target: to,
              item: tool,
              skill,
              adjustment,
              flags,
              targetLocation: freeze({ low: 0 as const, high: 0 as const }),
            }),
          ]),
        )
        complete = true
        return (value = 1)
      } catch (error) {
        return poison(error)
      } finally {
        open = false
      }
    },
  ])
  if (failed) throw fault
  check(entered && complete && result === value, 'completed synchronous item-use callback required')
  return value
}
