// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
type Id = string | null
export interface OriginalNpcFleeRefreshHost {
  guard<T>(body: () => T): T
  intField(actor: string, field: 0x14f | 0xda): number
  /**4AAB00 with no focus output, including its separate DA reads. */
  reactionMode(actor: string): number
  resetReactionMode(actor: string): void //4AABE0(actor,0,NULL,quiet0)
  clearGoalType(actor: string, type: 25, replacement: -1): number //44E4D0
  setCritterFlags(actor: string, value: number): void
}
export interface OriginalAttackStopFleeHost extends OriginalNpcFleeRefreshHost {
  sourceId(): Id
  assertionFailed(line: 0x1a07, expression: 'critObj != OBJ_HANDLE_NULL'): void
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original flee stop: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_FLEE_STOP' })
}
function scalar(v: unknown): void {
  if (v === null || (typeof v !== 'object' && typeof v !== 'function')) return
  if (
    !types.isProxy(v) &&
    types.isPromise(v) &&
    Object.getPrototypeOf(v) === Promise.prototype &&
    !Object.hasOwn(v, 'constructor')
  )
    void Promise.prototype.then.call(v, undefined, () => {})
  fail('synchronous scalar result required')
}
function integer(v: unknown, min = -0x80000000, max = 0x7fffffff): number {
  scalar(v)
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) fail('native32 result required')
  return v
}
function identity(v: unknown): Id {
  scalar(v)
  if (v !== null && (typeof v !== 'string' || !v || v.length > 2048 || /[\x00-\x1f\x7f]/.test(v)))
    fail('stable actor identity required')
  return v as Id
}
function call(h: OriginalNpcFleeRefreshHost, key: string, args: readonly unknown[] = []): unknown {
  if (!h || typeof h !== 'object' || types.isProxy(h)) fail('own native ports required')
  const d = Object.getOwnPropertyDescriptor(h, key)
  if (
    !d ||
    !Object.hasOwn(d, 'value') ||
    typeof d.value !== 'function' ||
    types.isProxy(d.value) ||
    types.isAsyncFunction(d.value)
  )
    fail('synchronous own native port required: ' + key)
  return Reflect.apply(d.value, h, args)
}
function effect(h: OriginalNpcFleeRefreshHost, key: string, args: readonly unknown[]): void {
  const v = call(h, key, args)
  scalar(v)
  if (v !== undefined) fail('void native effect required: ' + key)
}
function guarded<T>(h: OriginalNpcFleeRefreshHost, body: () => T): T {
  let open = true,
    entered = false,
    finished = false,
    failed = false,
    fault: unknown,
    result: unknown,
    returned: unknown
  try {
    result = call(h, 'guard', [
      () => {
        if (!open || entered) {
          try {
            fail('guard expired or replayed')
          } catch (error) {
            failed = true
            fault = error
            throw error
          }
        }
        entered = true
        try {
          returned = body()
          finished = true
          return returned
        } catch (error) {
          failed = true
          fault = error
          throw error
        }
      },
    ])
  } finally {
    open = false
  }
  if (failed) throw fault
  if (!entered || !finished || result !== returned) fail('completed synchronous guard required')
  scalar(result)
  return result as T
}
/**4AF170 then4AF1D0. The normal44E4D0 result is ignored. DA is reread AFTER
 * reset and interruption, so those real effects cannot be overwritten. */
function refresh(h: OriginalNpcFleeRefreshHost, actor: string): void {
  if (integer(call(h, 'intField', [actor, 0x14f])) === 16) {
    if (integer(call(h, 'reactionMode', [actor])) === 2) effect(h, 'resetReactionMode', [actor])
    integer(call(h, 'clearGoalType', [actor, 25, -1]))
  }
  const flags = integer(call(h, 'intField', [actor, 0xda]), -0x80000000, 0xffffffff) >>> 0
  effect(h, 'setCritterFlags', [actor, (flags | 0x8000000) >>> 0])
}
export function refreshOriginalNpcFleeAi(h: OriginalNpcFleeRefreshHost, actor: string): void {
  const who = identity(actor)
  if (who === null) fail('nonnull refresh actor required')
  const result = guarded(h, () => refresh(h, who))
  if (result !== undefined) fail('void refresh result required')
}
/**4293D0. Only the defining selected callback can supply mutation ports. */
export function originalAttackStopFlee(h: OriginalAttackStopFleeHost): 0 | 1 {
  const result = guarded(h, () => {
    const actor = identity(call(h, 'sourceId'))
    if (actor === null) {
      effect(h, 'assertionFailed', [0x1a07, 'critObj != OBJ_HANDLE_NULL'])
      return 0
    }
    refresh(h, actor)
    return 1
  })
  if (result !== 0 && result !== 1) fail('native callback result required')
  return result
}
