// SPDX-License-Identifier: GPL-3.0-or-later
/** Literal42E9B0. Ports own the actual Native body, actor, artwork, effort,
 * location and transaction. This control flow grants none of those rights. */
import { types } from 'node:util'

export interface OriginalMoveBeginPoint {
  readonly low: number
  readonly high: number
}
export interface OriginalAttackMoveBeginHost {
  guard<T>(body: () => T): T
  slotFlags(): number
  setSlotFlags(value: number): void
  actorPresent(): boolean
  assertionFailed(line: 0x2a2e, expression: 'obj != OBJ_HANDLE_NULL'): void
  actorSpellFlags(): number
  actorType(): number
  actorCritterFlags(): number
  currentAid(): number
  animation(aid: number): number
  concealed(): number
  setAnimation(aid: number, animation: 0): number
  storePreviousAid(aid: number): void //current frame+50, not frame90
  selectMove(aid: number, run: boolean): Readonly<{ aid: number; effort: 1 | 2 }>
  requestEffort(effort: 1 | 2): number //4B7790
  interrupt(priority: 6): void
  actionMode(): number //4B8040
  /** Signed native byte at path+index. In the turn tail index-1 may be -1;
   * that address is the high byte of the preceding path.flags DWORD. */
  pathByte(index: number): number
  pathFlags(): number
  pathIndex(): number
  pathCount(): number
  setPathIndex(index: number): void
  setPathFlags(flags: number): void
  setDirection(aid: number, direction: number): number
  setFrame(aid: number, frame: 0): number
  setCurrentAid(aid: number): void
  location(): OriginalMoveBeginPoint
  adjacent(at: OriginalMoveBeginPoint, direction: number): OriginalMoveBeginPoint | null
  setExtraTarget(at: OriginalMoveBeginPoint | null): void
  artRotation(aid: number): number
  nextTileInterrupt(at: OriginalMoveBeginPoint, next: OriginalMoveBeginPoint, direction: number): number
  clipFramesPerSecond(aid: number): number | null //5030B0; null is lookup failure
  clipLookupFailed(aid: number): void
  setPauseTime(milliseconds: number): void //slot+CFC
  pauseTime(): number //fresh slot+CFC, including42EE90 overwrite
  frameInterval(): number //42EE90 computes CF8[1], the same slot+CFC
  setFrameInterval(milliseconds: number): void //same slot+CFC; CF8[0] is preserved
  remainingActionPoints(): number //4B7774, turn branch only
  stopMotion(): number //430FC0
  shouldStopAtLocation(at: OriginalMoveBeginPoint): number //427110
  setLocation(at: OriginalMoveBeginPoint): void //43E770(...,0,0)
  setFrameTarget(at: OriginalMoveBeginPoint): void //current frame+30/+34
  setGoalLocation(at: OriginalMoveBeginPoint): void //slot+68/+6C
}
const descriptor = Object.getOwnPropertyDescriptor,
  own = Object.hasOwn,
  apply = Reflect.apply,
  isProxy = types.isProxy,
  isPromise = types.isPromise,
  prototype = Object.getPrototypeOf,
  NativePromise = Promise,
  promisePrototype = Promise.prototype,
  promiseThen = Promise.prototype.then,
  speciesGetter = descriptor(Promise, Symbol.species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original move begin: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_MOVE_BEGIN' })
}
function sync(value: unknown): void {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return
  if (!isProxy(value) && isPromise(value) && prototype(value) === promisePrototype) {
    const c = descriptor(value, 'constructor'),
      base = descriptor(promisePrototype, 'constructor'),
      s = descriptor(NativePromise, Symbol.species)
    if (
      (!c || (own(c, 'value') && c.value === NativePromise)) &&
      base &&
      own(base, 'value') &&
      base.value === NativePromise &&
      s &&
      own(s, 'get') &&
      s.get === speciesGetter
    )
      void apply(promiseThen, value, [undefined, () => {}])
  }
  fail('service must finish synchronously with its declared result')
}
function signed(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 result required')
  return value
}
function bits(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('DWORD result required')
  return value >>> 0
}
function data(value: unknown, key: string): unknown {
  if (isPromise(value)) sync(value)
  if (!value || typeof value !== 'object' || isProxy(value)) fail('own DATA record required')
  const d = descriptor(value, key)
  if (!d || !own(d, 'value')) fail('own DATA field required: ' + key)
  return d.value
}
function point(value: unknown): OriginalMoveBeginPoint {
  return Object.freeze({ low: bits(data(value, 'low')), high: bits(data(value, 'high')) })
}
function call(
  host: OriginalAttackMoveBeginHost,
  key: keyof OriginalAttackMoveBeginHost,
  args: readonly unknown[] = [],
): unknown {
  const fn = data(host, key)
  if (typeof fn !== 'function') fail('own DATA service required: ' + key)
  return apply(fn, host, args)
}
function write(
  host: OriginalAttackMoveBeginHost,
  key: keyof OriginalAttackMoveBeginHost,
  args: readonly unknown[],
): void {
  const result = call(host, key, args)
  sync(result)
  if (result !== undefined) fail('write must return no result: ' + key)
}
function byte(host: OriginalAttackMoveBeginHost, index: number): number {
  const n = signed(call(host, 'pathByte', [index]))
  if (n < -128 || n > 127) fail('signed path byte required')
  return n
}

export function originalAttackBeginMove(host: OriginalAttackMoveBeginHost): 0 | 1 {
  const result = call(host, 'guard', [
    () => {
      const flags = bits(call(host, 'slotFlags'))
      if (flags & 0x100) return 0
      if (flags & 0x20) {
        write(host, 'setSlotFlags', [(flags | 0x10) >>> 0])
        return 1
      }
      const present = call(host, 'actorPresent')
      sync(present)
      if (typeof present !== 'boolean') fail('actor presence result required')
      if (!present) {
        write(host, 'assertionFailed', [0x2a2e, 'obj != OBJ_HANDLE_NULL'])
        return 0
      }
      const spell = bits(call(host, 'actorSpellFlags'))
      if (spell & 0x10000) return 0
      const type = signed(call(host, 'actorType'))
      if ((type === 15 || type === 16) && (bits(call(host, 'actorCritterFlags')) & 0x60) !== 0) return 0
      let aid = bits(call(host, 'currentAid'))
      const oldAnimation = signed(call(host, 'animation', [aid]))
      write(host, 'storePreviousAid', [aid])
      if (signed(call(host, 'animation', [aid])) === 5 && signed(call(host, 'concealed')) !== 0)
        write(host, 'storePreviousAid', [bits(call(host, 'setAnimation', [aid, 0]))])
      const selected = call(host, 'selectMove', [aid, (bits(call(host, 'slotFlags')) & 0x40) !== 0])
      aid = bits(data(selected, 'aid'))
      const effort = data(selected, 'effort')
      sync(effort)
      if (effort !== 1 && effort !== 2) fail('selected native effort required')
      if (signed(call(host, 'requestEffort', [effort])) === 0) {
        write(host, 'interrupt', [6])
        return 0
      }
      if (signed(call(host, 'actionMode')) === 0) {
        const first = byte(host, 0)
        aid = bits(call(host, 'setDirection', [aid, first]))
        if (oldAnimation !== signed(call(host, 'animation', [aid]))) aid = bits(call(host, 'setFrame', [aid, 0]))
        write(host, 'setCurrentAid', [aid])
        const at = point(call(host, 'location')),
          adjacent = call(host, 'adjacent', [at, byte(host, 0)])
        if (adjacent === null) return 0
        const next = point(adjacent)
        write(host, 'setExtraTarget', [(byte(host, 0) & 1) === 0 ? next : null])
        if ((bits(call(host, 'slotFlags')) & 0x400) !== 0) {
          const direction =
            (bits(call(host, 'pathFlags')) & 1) === 0
              ? byte(host, signed(call(host, 'pathIndex')))
              : signed(call(host, 'artRotation', [aid]))
          if (signed(call(host, 'nextTileInterrupt', [at, next, direction])) !== 0) return 0
        }
        const fps = call(host, 'clipFramesPerSecond', [aid])
        sync(fps)
        let pause: number
        if (fps === null) {
          write(host, 'clipLookupFailed', [aid])
          pause = 100
        } else {
          const raw = bits(fps)
          if (raw === 0) fail('native integer division by zero from actual animation FPS')
          pause = Math.trunc(1000 / raw)
        }
        write(host, 'setPauseTime', [pause])
        write(host, 'setFrameInterval', [bits(call(host, 'frameInterval'))])
        if (spell & 0x80000) write(host, 'setPauseTime', [(bits(call(host, 'pauseTime')) << 1) >>> 0])
        write(host, 'setPathIndex', [0])
        write(host, 'setPathFlags', [(bits(call(host, 'pathFlags')) & ~3) >>> 0])
        write(host, 'setSlotFlags', [(bits(call(host, 'slotFlags')) | 0x30) >>> 0])
        return 1
      }
      let at = point(call(host, 'location')),
        iterations = 0
      while (
        signed(call(host, 'remainingActionPoints')) > 0 &&
        signed(call(host, 'stopMotion')) !== 0 &&
        signed(call(host, 'shouldStopAtLocation', [at])) === 0
      ) {
        if (++iterations > 200) fail('turn movement exceeds native path capacity')
        const index = signed(call(host, 'pathIndex')),
          direction = byte(host, index)
        write(host, 'setPathIndex', [index + 1])
        // Native ignores the success bit here, but still consumes the out
        // LOCATION. A missing output is unsupported, never a guessed position.
        at = point(call(host, 'adjacent', [at, direction]))
        if (signed(call(host, 'pathIndex')) >= signed(call(host, 'pathCount'))) break
      }
      write(host, 'setLocation', [at])
      write(host, 'setFrameTarget', [at])
      write(host, 'setGoalLocation', [at])
      aid = bits(call(host, 'currentAid'))
      aid = bits(call(host, 'setDirection', [aid, byte(host, signed(call(host, 'pathIndex')) - 1)]))
      write(host, 'setCurrentAid', [aid])
      return 0
    },
  ])
  if (result !== 0 && result !== 1) {
    sync(result)
    fail('guard must return the callback result')
  }
  return result
}
