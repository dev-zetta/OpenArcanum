// SPDX-License-Identifier: GPL-3.0-or-later
/** Original433440 control flow, shared by the independent PC and NPC goal
 * owners. This boundary grants no Source actor, allocation or pose authority.
 * prepareTurn performs44D4E0 and fills goal53's direction before the second
 *423300 query; registerTurn owns44D520, including its event acknowledgement. */
export interface OriginalTurnRequestHost<Goal extends object> {
  guard<T>(body: () => T): T
  rotation(actorId: string): number
  admitTurn(actorId: string): number
  combatMode(): number
  isActiveActor(actorId: string): boolean
  hasHeader8ZeroGoal(actorId: string, capture: 0 | 1): number
  prepareTurn(actorId: string, direction: number): Goal | null
  registerTurn(actorId: string, goal: Goal): 0 | 1
}
export type OriginalTurnRequestStatus =
  | 'null-actor'
  | 'at-target'
  | 'admission-blocked'
  | 'other-combat-actor'
  | 'existing-header8-zero-goal'
  | 'priority-refused'
  | 'registration-refused'
  | 'registered'
export interface OriginalTurnRequestResult {
  readonly status: OriginalTurnRequestStatus
  readonly nativeReturn: 0 | 1
}
function fail(message: string): never {
  throw Object.assign(new Error('Original turn request: ' + message), { code: 'UNSUPPORTED_ORIGINAL_TURN_REQUEST' })
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value as object, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('providers must finish synchronously')
  }
  return value
}
function integer(value: number): number {
  sync(value)
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail('signed32 result required')
  return value
}
function direction(value: number): number {
  integer(value)
  if (value < 0 || value > 7) fail('rotation0..7 required')
  return value
}
/** Only a null actor and failed44D520 return0. In particular a refused
 *44D4E0 constructor returns1, while its reached registration failure returns0.
 * The second main-goal result is observed, never used as another permission. */
export function requestOriginalTurn<Goal extends object>(
  actorId: string | null,
  requested: number,
  host: OriginalTurnRequestHost<Goal>,
): OriginalTurnRequestResult {
  let open = true,
    entered = false,
    completed = false,
    failed = false,
    fault: unknown,
    answer: OriginalTurnRequestResult | undefined,
    value: OriginalTurnRequestResult | undefined
  const result = (status: OriginalTurnRequestStatus, nativeReturn: 0 | 1): OriginalTurnRequestResult =>
    Object.freeze({ status, nativeReturn })
  try {
    value = sync(
      host.guard(() => {
        if (!open) fail('guard invocation expired')
        if (failed) throw fault
        try {
          if (entered) fail('guard replay')
          entered = true
          const execute = (): OriginalTurnRequestResult => {
            if (actorId === null) return result('null-actor', 0)
            if (
              typeof actorId !== 'string' ||
              !actorId.length ||
              actorId.length > 2048 ||
              /[\x00-\x1f\x7f]/.test(actorId)
            )
              fail('non-NULL actor identity required')
            const target = direction(requested)
            if (direction(sync(host.rotation(actorId))) === target) return result('at-target', 1)
            if (integer(sync(host.admitTurn(actorId))) === 0) return result('admission-blocked', 1)
            if (integer(sync(host.combatMode())) !== 0) {
              const active = sync(host.isActiveActor(actorId))
              if (typeof active !== 'boolean') fail('actual active-actor identity required')
              if (!active) return result('other-combat-actor', 1)
            }
            if (integer(sync(host.hasHeader8ZeroGoal(actorId, 0))) !== 0) return result('existing-header8-zero-goal', 1)
            const goal = sync(host.prepareTurn(actorId, target))
            if (goal === null) return result('priority-refused', 1)
            if (!goal || typeof goal !== 'object') fail('initialized goal object required')
            integer(sync(host.hasHeader8ZeroGoal(actorId, 1)))
            const registered = sync(host.registerTurn(actorId, goal))
            if (registered !== 0 && registered !== 1) fail('registration result0 or1 required')
            return result(registered ? 'registered' : 'registration-refused', registered)
          }
          answer = execute()
          completed = true
          return answer
        } catch (error) {
          if (!failed) {
            failed = true
            fault = error
          }
          throw fault
        }
      }),
    )
  } finally {
    open = false
  }
  if (failed) throw fault
  if (!entered || !completed || value !== answer) fail('completed synchronous guard required')
  return value!
}
