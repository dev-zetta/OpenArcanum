// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatObjectId } from './OriginalCombatContext'
export interface OriginalActorPostInterruptHost {
  guard<T>(body: () => T): T
  sourceId(): OriginalCombatObjectId
  objectType(id: string): number
  localTurnActorEnabled(): number //DAT005FC22C, not the processing gate
  combatMode(id: string): number //4B3D50
  critterFlags2(id: string): number //DB
  startFidget(id: string): void //435BD0, original return value is ignored
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original actor post interrupt: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_ACTOR_POST_INTERRUPT',
  })
}
function integer(value: unknown, min = -0x80000000, max = 0x7fffffff): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max)
    fail('native32 scalar required')
  return value
}
function call(h: OriginalActorPostInterruptHost, key: keyof OriginalActorPostInterruptHost, args: unknown[] = []): any {
  if (!h || typeof h !== 'object' || types.isProxy(h)) fail('ordinary native ports required')
  const d = Object.getOwnPropertyDescriptor(h, key)
  if (
    !d ||
    !Object.hasOwn(d, 'value') ||
    typeof d.value !== 'function' ||
    types.isProxy(d.value) ||
    types.isAsyncFunction(d.value)
  )
    fail('synchronous own port required: ' + key)
  const value = Reflect.apply(d.value, h, args)
  if (types.isPromise(value)) fail('synchronous native result required: ' + key)
  return value
}
/**4B4320. Preserve the second type read, global/combat short circuit and lazy
 * DB read. Only the host can initialize/register a real idle goal. */
export function continueOriginalActorAfterInterrupt(h: OriginalActorPostInterruptHost): void {
  let open = true,
    entered = false,
    finished = false,
    failed = false,
    fault: unknown,
    result: unknown
  try {
    result = call(h, 'guard', [
      () => {
        if (!open || entered) fail('expired guard or replay')
        entered = true
        try {
          const id = call(h, 'sourceId') as unknown
          if (id !== null && (typeof id !== 'string' || !id || id.length > 2048 || /[\x00-\x1f\x7f]/.test(id)))
            fail('stable source identity required')
          if (
            id !== null &&
            (integer(call(h, 'objectType', [id])) === 15 || integer(call(h, 'objectType', [id])) === 16)
          ) {
            if (
              (integer(call(h, 'localTurnActorEnabled')) !== 0 || integer(call(h, 'combatMode', [id])) === 0) &&
              (integer(call(h, 'critterFlags2', [id]), -0x80000000, 0xffffffff) & 2) === 0
            ) {
              finished = true
              return
            }
            if (call(h, 'startFidget', [id]) !== undefined) fail('void native fidget effect required')
          }
          finished = true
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
  if (!entered || !finished || result !== undefined) fail('completed synchronous guard required')
}
