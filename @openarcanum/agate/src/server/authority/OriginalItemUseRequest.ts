// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  patchOriginalItemUseGoalOperands,
  readOriginalInitializedActorGoalData,
  type OriginalInitializedActorGoalData,
} from './OriginalActorGoalData'
import type { OriginalActorGoalHandle } from './OriginalActorGoalSlots'

/**4352C0 request ordering only. Numeric DATA and a successful return grant
 * no actor, item ownership, Source role, animation slot or skill mutation. */
export interface OriginalItemUseRequestHost {
  guard<T>(body: () => T): T
  canStart(actor: OriginalActorGoalHandle, cost: 4): number
  /**44D4E0 includes its real interruption. The defining owner must retain
   * that prepared constructor; ordinary initialized DATA is not admission. */
  prepareGoal(actor: OriginalActorGoalHandle, goal: 40): OriginalInitializedActorGoalData | null
  addGoal(data: OriginalInitializedActorGoalData): number
  /**436ED0 consumes the actual last AnimID, never a caller-supplied slot. */
  markLastGoal(): void
  objectType(actor: OriginalActorGoalHandle): number
  multiplayerFlags(): number
  currentFatigue(actor: OriginalActorGoalHandle): number
  alwaysRun(actor: OriginalActorGoalHandle): number
  enableLastGoalRunning(): void
}
const apply = Reflect.apply,
  own = Object.getOwnPropertyDescriptor,
  has = Object.hasOwn,
  freeze = Object.freeze
function fail(detail: string): never {
  throw Object.assign(new Error('Original item-use request: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_ITEM_USE_REQUEST',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function data(input: unknown, key: PropertyKey): unknown {
  check(
    input && (typeof input === 'object' || typeof input === 'function') && !types.isProxy(input),
    'own DATA required',
  )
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
function handle(input: OriginalActorGoalHandle): OriginalActorGoalHandle {
  check(
    input && typeof input === 'object' && !types.isProxy(input) && Reflect.ownKeys(input).length === 2,
    'native handle DATA required',
  )
  return freeze({ low: word(data(input, 'low')), high: word(data(input, 'high')) })
}
type Port = Exclude<keyof OriginalItemUseRequestHost, 'guard'>
/** Keep a caught provider fault terminal, and revoke every supplied guard
 * callback after this synchronous invocation. No mutable verdict is cached. */
export function requestOriginalItemUse(
  actor: OriginalActorGoalHandle,
  item: OriginalActorGoalHandle,
  target: OriginalActorGoalHandle,
  skill: number,
  adjustment: number,
  host: OriginalItemUseRequestHost,
): 0 | 1 {
  const guard = data(host, 'guard')
  check(
    typeof guard === 'function' && !types.isProxy(guard) && !types.isAsyncFunction(guard),
    'synchronous guard required',
  )
  let entered = false,
    open = false,
    completed = false,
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
    call = (name: Port, args: unknown[] = []) => {
      if (failed) throw fault
      try {
        check(open, 'item-use request port escaped its invocation')
        const method = data(host, name)
        check(
          typeof method === 'function' && !types.isProxy(method) && !types.isAsyncFunction(method),
          'synchronous port required: ' + name,
        )
        return apply(method, host, args)
      } catch (error) {
        return poison(error)
      }
    },
    effect = (name: Port, args: unknown[] = []) =>
      check(call(name, args) === undefined, 'void request effect required: ' + name)
  const result = apply(guard, host, [
    () => {
      if (failed) throw fault
      try {
        check(!entered, 'item-use guard replay refused')
        entered = true
        open = true
        const who = handle(actor),
          tool = handle(item),
          to = handle(target),
          kind = signed(skill),
          bonus = signed(adjustment)
        if (to.low === 0 && to.high === 0) {
          completed = true
          return (value = 0)
        }
        if (signed(call('canStart', [who, 4])) === 0) {
          completed = true
          return (value = 0)
        }
        const initial = call('prepareGoal', [who, 40]) as OriginalInitializedActorGoalData | null
        if (initial === null) {
          completed = true
          return (value = 0)
        }
        const selected = readOriginalInitializedActorGoalData(initial)
        check(
          selected.goalType === 40 && selected.self.low === who.low && selected.self.high === who.high,
          'constructor returned a foreign request',
        )
        const request = patchOriginalItemUseGoalOperands(selected, tool, to, kind, bonus)
        if (signed(call('addGoal', [request])) === 0) {
          completed = true
          return (value = 0)
        }
        effect('markLastGoal')
        if (signed(call('objectType', [who])) === 16) {
          if ((word(call('multiplayerFlags')) & 1) === 0 && signed(call('currentFatigue', [who])) > 8)
            effect('enableLastGoalRunning')
        } else if (signed(call('alwaysRun', [who])) !== 0) effect('enableLastGoalRunning')
        completed = true
        return (value = 1)
      } catch (error) {
        return poison(error)
      } finally {
        open = false
      }
    },
  ])
  if (failed) throw fault
  check(entered && completed && result === value, 'completed synchronous item-use guard required')
  return value
}
