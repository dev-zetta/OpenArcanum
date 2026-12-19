// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
export interface OriginalNativeMoveLocation {
  readonly low: number
  readonly high: number
}
/** Literal offline4341C0 control. Opaque goal records grant no runtime owner. */
export interface OriginalNativeMoveRequestHost {
  guard<T>(body: () => T): T
  admit(actorId: string): number
  compatibleGoal(actorId: string): object | null
  goalLocation(goal: object): OriginalNativeMoveLocation
  retarget(goal: object, location: OriginalNativeMoveLocation): void
  prepareGoal(actorId: string, goal: 7): object | null
  setGoalLocation(goal: object, location: OriginalNativeMoveLocation): void
  setGoalValue(goal: object, value: number): void
  addGoal(goal: object): number
}
function fail(message: string): never {
  throw Object.assign(new Error('Original native move request: ' + message), {
    code: 'UNSUPPORTED_ORIGINAL_NATIVE_MOVE_REQUEST',
  })
}
function scalar(value: unknown): void {
  if (value !== null && (typeof value === 'object' || typeof value === 'function'))
    fail('synchronous scalar result required')
}
function status(value: unknown): number {
  scalar(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 result required')
  return value
}
function effect(value: unknown): void {
  scalar(value)
  if (value !== undefined) fail('void setter required')
}
function record(value: unknown): object | null {
  if (value === null) return null
  if (!value || typeof value !== 'object' || types.isProxy(value) || types.isPromise(value))
    fail('synchronous opaque goal required')
  return value
}
function point(input: OriginalNativeMoveLocation): OriginalNativeMoveLocation {
  if (!input || typeof input !== 'object' || types.isProxy(input) || Reflect.ownKeys(input).length !== 2)
    fail('own LOCATION DATA required')
  const low = Object.getOwnPropertyDescriptor(input, 'low'),
    high = Object.getOwnPropertyDescriptor(input, 'high')
  if (
    !low ||
    !high ||
    !Object.hasOwn(low, 'value') ||
    !Object.hasOwn(high, 'value') ||
    ![low.value, high.value].every(v => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffffff)
  )
    fail('LOCATION DWORDs required')
  return Object.freeze({ low: low.value, high: high.value })
}
export function requestOriginalNativeMove(
  actorId: string | null,
  location: OriginalNativeMoveLocation,
  value: number,
  host: OriginalNativeMoveRequestHost,
): 0 | 1 {
  return host.guard(() => {
    if (actorId === null) return 0
    if (typeof actorId !== 'string' || !actorId || actorId.length > 2048) fail('actor identity required')
    if (status(host.admit(actorId)) === 0) return 0
    const target = point(location),
      existing = record(host.compatibleGoal(actorId))
    if (existing) {
      const old = point(host.goalLocation(existing))
      if (old.low !== target.low || old.high !== target.high) effect(host.retarget(existing, target))
      return 1
    }
    const goal = record(host.prepareGoal(actorId, 7))
    if (goal === null) return 0
    effect(host.setGoalLocation(goal, target))
    effect(host.setGoalValue(goal, status(value)))
    return status(host.addGoal(goal)) !== 0 ? 1 : 0
  })
}
export interface OriginalNativeRunToRequestHost
  extends Omit<OriginalNativeMoveRequestHost, 'prepareGoal' | 'setGoalValue'> {
  prepareGoal(actorId: string, goal: 4): object | null
  enableExistingRunning(goal: object): void
}
export interface OriginalNativeRunToPreparation {
  readonly kind: 'run-interrupt'
  readonly actorId: string
  readonly goal: object
}
const runPreparations = new WeakSet<object>(),
  completedRuns = new WeakSet<object>()
/**433C80 offline prefix. It unconditionally sets40 on a compatible slot,
 * before comparing destinations. A fresh goal4 retains its initialized40h
 * operand; its42B940 callback decides running after registration. */
export function prepareOriginalNativeRunTo(
  actorId: string | null,
  location: OriginalNativeMoveLocation,
  host: OriginalNativeRunToRequestHost,
): 0 | 1 | OriginalNativeRunToPreparation {
  return host.guard(() => {
    if (actorId === null) return 0
    if (typeof actorId !== 'string' || !actorId || actorId.length > 2048) fail('actor identity required')
    if (status(host.admit(actorId)) === 0) return 0
    const target = point(location),
      existing = record(host.compatibleGoal(actorId))
    if (existing) {
      effect(host.enableExistingRunning(existing))
      const old = point(host.goalLocation(existing))
      if (old.low !== target.low || old.high !== target.high) effect(host.retarget(existing, target))
      return 1
    }
    const goal = record(host.prepareGoal(actorId, 4))
    if (goal === null) return 0
    effect(host.setGoalLocation(goal, target))
    const result = Object.freeze({ kind: 'run-interrupt' as const, actorId, goal })
    runPreparations.add(result)
    return result
  })
}
/**424070(actor,3,0,0) runs outside the Source read body because it may
 * synchronously invoke cleanup. The authentic payload owns the goal record;
 * this pure continuation grants no actor or allocator capability. */
export function completeOriginalNativeRunTo(
  prepared: OriginalNativeRunToPreparation,
  interrupted: number,
  add: (goal: object) => number,
): 0 | 1 {
  if (!runPreparations.has(prepared) || completedRuns.has(prepared)) fail('actual unused run-to preparation required')
  completedRuns.add(prepared)
  if (status(interrupted) === 0) return 0
  return status(add(prepared.goal)) !== 0 ? 1 : 0
}
