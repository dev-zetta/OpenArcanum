// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

/** Native Portal frame operations. These ports do not grant Source, scheduler,
 * renderer or draft authority. The defining owner supplies each real writer. */
export interface OriginalPortalFrameHost {
  guard<T>(body: () => T): T
  objectType(): number
  currentAid(): number
  artInfo(aid: number): { readonly status: number; readonly frameCount?: number; readonly fps?: number }
  /** Original43D0E0/43D280, including their bounds/notification effects. */
  setObjectFlags(mask: 0x420 | 0x430): void
  clearObjectFlags(mask: 0x420 | 0x430): void
  /** Original43EB30; source Visual/prototype data is never the destination. */
  installAid(aid: number): void
}
export interface OriginalPortalAnimationHost extends OriginalPortalFrameHost {
  portalPresent(): boolean
  assertionFailed(line: number, expression: string): void
  warning(kind: 'null-portal' | 'art-info', aid?: number): void
  slotFlags(): number
  setSlotFlags(flags: number): void
  setFrameIntervalMs(ms: number): void
  playSound(action: 0 | 1): void
  processingMode(): number
  portalFlags(): number
  combatMode(): number
  /** The defining query owner retains and closes the original18000 borrow.
   * It must preserve loaded order and normal Off/Destroyed exclusion. */
  withCreatures<T>(body: (creatures: readonly object[]) => T): T
  isDead(creature: object): number
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original Portal animation: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_PORTAL_ANIMATION',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function uint(value: unknown): number {
  check(typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff, 'uint32 required')
  return value
}
function signed(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'int32 required',
  )
  return value
}
function data(value: unknown, key: PropertyKey): unknown {
  check(value && typeof value === 'object' && !types.isProxy(value), 'ordinary DATA result required')
  const d = Object.getOwnPropertyDescriptor(value, key)
  check(d && Object.hasOwn(d, 'value'), 'own DATA result required: ' + String(key))
  return d.value
}
function call(h: OriginalPortalFrameHost, name: PropertyKey, args: unknown[] = []): unknown {
  check(h && typeof h === 'object' && !types.isProxy(h), 'ordinary named host required')
  const f = data(h, name)
  check(
    typeof f === 'function' && !types.isProxy(f) && !types.isAsyncFunction(f),
    'synchronous named port required: ' + String(name),
  )
  const value = Reflect.apply(f, h, args)
  check(!types.isPromise(value), 'synchronous port result required')
  if (value && (typeof value === 'object' || typeof value === 'function'))
    check(typeof Reflect.get(value, 'then') !== 'function', 'thenable port result refused')
  return value
}
function nothing(h: OriginalPortalFrameHost, name: PropertyKey, args: unknown[] = []): void {
  check(call(h, name, args) === undefined, 'void port result required: ' + String(name))
}
function guarded<T>(h: OriginalPortalFrameHost, body: () => T): T {
  let entered = false
  const result = call(h, 'guard', [
    () => {
      check(!entered, 'guard replay refused')
      entered = true
      return body()
    },
  ])
  check(entered, 'guard did not run')
  return result as T
}
function aid(h: OriginalPortalFrameHost): number {
  const value = uint(call(h, 'currentAid'))
  check(value >>> 28 === 3, 'Portal-family ART required')
  return value
}
function frame(aid: number): number {
  return (aid >>> 14) & 31
}
function withFrame(aid: number, value: number): number {
  return ((aid & ~0x7c000) | (value << 14)) >>> 0
}
/**4F0950/4F0A90: windows use0/1; doors at even rotation0/6 use4..6,
 * and doors at2/4 use1..3. The odd requested rotation remains in the AID. */
function step(h: OriginalPortalFrameHost, opening: boolean): 0 | 1 {
  if (signed(call(h, 'objectType')) !== 1) return 0
  const before = aid(h),
    info = call(h, 'artInfo', [before])
  if (signed(data(info, 'status')) !== 0 || uint(data(info, 'frameCount')) === 1) return 0
  const previous = frame(before),
    door = (before & 0x400) !== 0,
    rotation = (before >>> 11) & 7 & ~1
  if (!opening && previous === 0) return 0
  let next: number, flags: 0x420 | 0x430 | undefined
  if (!door) {
    if (opening ? previous === 1 : previous === 0) return 0
    next = opening ? 1 : 0
    flags = 0x420
  } else if (rotation === 0 || rotation === 6) {
    if (opening) {
      if (previous < 4 || previous > 6) {
        next = 4
        flags = 0x430
      } else {
        if (previous === 6) return 0
        next = previous + 1
      }
    } else if (previous < 4 || previous > 6) next = 6
    else {
      next = previous - 1
      if (next === 3) {
        next = 0
        flags = 0x430
      }
    }
  } else if (opening) {
    if (previous < 1 || previous > 3) {
      next = 1
      flags = 0x430
    } else {
      if (previous === 3) return 0
      next = previous + 1
    }
  } else if (previous < 1 || previous > 3) next = 3
  else {
    next = previous - 1
    if (next === 0) flags = 0x430
  }
  if (flags !== undefined) nothing(h, opening ? 'setObjectFlags' : 'clearObjectFlags', [flags])
  nothing(h, 'installAid', [withFrame(before, next)])
  return 1
}
export function stepOriginalPortalOpening(h: OriginalPortalFrameHost): 0 | 1 {
  return guarded(h, () => step(h, true))
}
export function stepOriginalPortalClosing(h: OriginalPortalFrameHost): 0 | 1 {
  return guarded(h, () => step(h, false))
}
/**4F08C0 is deliberately any nonzero frame, including a closing frame. */
export function originalPortalIsOpen(h: OriginalPortalFrameHost): 0 | 1 {
  return guarded(h, () => (frame(aid(h)) !== 0 ? 1 : 0))
}
/**4F08F0 completes a toggle synchronously; cleanup may call it twice. */
function toggle(h: OriginalPortalFrameHost): void {
  const opening = frame(aid(h)) === 0
  for (let count = 0; count < 32; count++) if (step(h, opening) === 0) return
  fail('Portal toggle exceeded its finite frame range')
}
export function toggleOriginalPortalFrames(h: OriginalPortalFrameHost): void {
  return guarded(h, () => toggle(h))
}
function present(h: OriginalPortalAnimationHost, line: number, warning = false): boolean {
  const value = call(h, 'portalPresent')
  check(typeof value === 'boolean', 'boolean Portal presence required')
  if (value) return true
  nothing(h, 'assertionFailed', [line, 'doorObj != OBJ_HANDLE_NULL'])
  if (warning) nothing(h, 'warning', ['null-portal'])
  return false
}
function begin(h: OriginalPortalAnimationHost, opening: boolean): 0 | 1 {
  if (!present(h, opening ? 0x2547 : 0x2583, true)) return 0
  const before = aid(h)
  if (!step(h, opening)) return 0
  // The original deliberately asks again, using the pre-step AID.
  const info = call(h, 'artInfo', [before])
  let interval: number
  if (signed(data(info, 'status')) === 0) {
    const fps = uint(data(info, 'fps'))
    check(fps !== 0, 'zero ART fps would divide by zero')
    interval = Math.floor(1000 / fps)
  } else {
    nothing(h, 'warning', ['art-info', before])
    interval = 100
  }
  nothing(h, 'setFrameIntervalMs', [interval])
  nothing(h, 'setSlotFlags', [(uint(call(h, 'slotFlags')) & ~0xc) >>> 0])
  nothing(h, 'playSound', [opening ? 0 : 1])
  nothing(h, 'setSlotFlags', [(uint(call(h, 'slotFlags')) | 0x10) >>> 0])
  return 1
}
export function beginOriginalPortalOpening(h: OriginalPortalAnimationHost): 0 | 1 {
  return guarded(h, () => begin(h, true))
}
export function beginOriginalPortalClosing(h: OriginalPortalAnimationHost): 0 | 1 {
  return guarded(h, () => begin(h, false))
}
export function updateOriginalPortalOpening(h: OriginalPortalAnimationHost): 0 | 1 {
  return guarded(h, () => (present(h, 0x256c, true) ? step(h, true) : 0))
}
export function updateOriginalPortalClosing(h: OriginalPortalAnimationHost): 0 | 1 {
  return guarded(h, () => (present(h, 0x25a8, true) ? step(h, false) : 0))
}
function cleanup(h: OriginalPortalAnimationHost, opening: boolean): 0 | 1 {
  const exists = present(h, opening ? 0x209f : 0x20c2)
  if (
    (uint(call(h, 'slotFlags')) & 0x8000) !== 0 ||
    signed(call(h, 'processingMode')) !== 0 ||
    !exists ||
    signed(call(h, 'objectType')) !== 1
  )
    return 0
  const open = frame(aid(h)) !== 0
  if (opening ? !open : open) {
    if ((uint(call(h, 'portalFlags')) & 4) !== 0) return 0
    toggle(h)
    if (opening) toggle(h)
  }
  return 1
}
export function cleanupOriginalPortalOpening(h: OriginalPortalAnimationHost): 0 | 1 {
  return guarded(h, () => cleanup(h, true))
}
export function cleanupOriginalPortalClosing(h: OriginalPortalAnimationHost): 0 | 1 {
  return guarded(h, () => cleanup(h, false))
}
export function shouldOriginalPortalAutoClose(h: OriginalPortalAnimationHost): 0 | 1 {
  return guarded(h, () => (present(h, 0x20e2) && (uint(call(h, 'portalFlags')) & 0x100) === 0 ? 1 : 0))
}
export function canOriginalPortalAutoClose(h: OriginalPortalAnimationHost): 0 | 1 {
  return guarded(h, () => {
    if (!present(h, 0x20f6) || signed(call(h, 'combatMode')) !== 0) return 0
    let entered = false
    const result = call(h, 'withCreatures', [
      (creatures: readonly object[]) => {
        check(!entered, 'creature query replay refused')
        entered = true
        check(
          Array.isArray(creatures) && !types.isProxy(creatures) && creatures.length <= 100000,
          'bounded creature query required',
        )
        for (const creature of creatures) if (signed(call(h, 'isDead', [creature])) === 0) return 0
        return 1
      },
    ])
    check(entered && (result === 0 || result === 1), 'completed synchronous creature query required')
    return result
  })
}
