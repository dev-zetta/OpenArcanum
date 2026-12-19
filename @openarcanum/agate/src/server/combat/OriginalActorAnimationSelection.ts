// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatObjectId } from './OriginalCombatContext'
export interface OriginalActorAnimationSelectionHost {
  guard<T>(body: () => T): T
  sourceId(): OriginalCombatObjectId
  animationArgument(): number
  currentAid(id: string): number
  setArtAnimation(aid: number, animation: number): number
  setArtFrame(aid: number, frame: 0): number
  artExists(aid: number): number
  installAid(id: string, aid: number): void
  writeFrameAnimationAid(aid: number): void
  artInfo(aid: number): Readonly<{ status: number; fps: number }>
  setFrameIntervalMs(milliseconds: number): void
  reportArtFailure(aid: number): void
  assertionFailed(line: 0x21e4 | 0x21e5): void
  debugBreak(): void
}
function fail(message: string): never {
  throw Object.assign(new Error('Original actor animation selection: ' + message), {
    code: 'UNSUPPORTED_ORIGINAL_ACTOR_ANIMATION_SELECTION',
  })
}
function integer(value: unknown, min = -0x80000000, max = 0x7fffffff): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max)
    fail('native integer required')
  return value
}
function call(
  h: OriginalActorAnimationSelectionHost,
  key: keyof OriginalActorAnimationSelectionHost,
  args: unknown[] = [],
): any {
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
  if (types.isPromise(value)) {
    void value.catch(() => {})
    fail('synchronous native result required: ' + key)
  }
  return value
}
/**42BD40: existence precedes install/frame48, then5030B0 timing. No combat
 * activation, turn accounting, damage, goal insertion or Source role is minted. */
export function selectOriginalActorAnimation(h: OriginalActorAnimationSelectionHost): 0 | 1 {
  let open = true,
    entered = false,
    finished = false,
    failed = false,
    fault: unknown,
    value: 0 | 1 = 0,
    result: unknown
  const effect = (key: keyof OriginalActorAnimationSelectionHost, args: unknown[] = []) => {
    if (call(h, key, args) !== undefined) fail('void native effect required: ' + key)
  }
  try {
    result = call(h, 'guard', [
      () => {
        if (!open || entered) fail('expired guard or replay')
        entered = true
        try {
          const id = call(h, 'sourceId') as unknown
          if (id !== null && (typeof id !== 'string' || !id || id.length > 2048 || /[\x00-\x1f\x7f]/.test(id)))
            fail('stable source identity required')
          if (id === null) {
            effect('assertionFailed', [0x21e4])
            effect('debugBreak')
          }
          const animation = integer(call(h, 'animationArgument'))
          if (animation === -1) {
            effect('assertionFailed', [0x21e5])
            effect('debugBreak')
          }
          if (id !== null) {
            const before = integer(call(h, 'currentAid', [id]), -0x80000000, 0xffffffff) >>> 0,
              animated = integer(call(h, 'setArtAnimation', [before, animation]), -0x80000000, 0xffffffff) >>> 0,
              aid = integer(call(h, 'setArtFrame', [animated, 0]), -0x80000000, 0xffffffff) >>> 0
            if (integer(call(h, 'artExists', [aid])) === 0) {
              effect('installAid', [id, aid])
              effect('writeFrameAnimationAid', [aid])
              const info = call(h, 'artInfo', [aid]) as unknown
              if (!info || typeof info !== 'object' || types.isProxy(info)) fail('own ART result DATA required')
              const read = (key: 'status' | 'fps') => {
                const d = Object.getOwnPropertyDescriptor(info, key)
                if (!d || !Object.hasOwn(d, 'value')) fail('own ART field required')
                return d.value
              }
              if (integer(read('status')) === 0) {
                const fps = integer(read('fps'), 0, 0xffffffff)
                if (fps === 0) fail('native division by zero')
                effect('setFrameIntervalMs', [Math.trunc(1000 / fps)])
              } else {
                effect('reportArtFailure', [aid])
                effect('setFrameIntervalMs', [100])
              }
              value = 1
            }
          }
          finished = true
          return value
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
  if (!entered || !finished || result !== value) fail('completed synchronous guard required')
  return value
}
