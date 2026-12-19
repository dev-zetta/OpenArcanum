// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

/** Native Lock21 uses the same payload for both transitions. The callback
 * cannot distinguish a one-hour unlock from a one-day jam. */
export const ORIGINAL_RELOCK_DELAY_MS = 3600000
export const ORIGINAL_UNJAM_DELAY_MS = 86400000

/**502700/502B50: extraction only, never ART availability or a writer grant. */
export function originalObjectArtFrame(aid: number): number {
  const word = dword(aid),
    family = word >>> 28
  if (family === 0 || family === 1 || family === 6) return 0
  if (family === 5 || family === 8) return (word >>> 8) & 255
  if (family === 11) return (word >>> 1) & 1023
  if (family === 9 || family === 14) return (word >>> 12) & 127
  return (word >>> 14) & 31
}

/** Ports belong to the defining world/transaction owner. Numeric flags and
 * object types alone grant no Source, allocation, artwork or timer authority. */
export interface OriginalObjectLockHost {
  guard<T>(body: () => T): T
  /**441CF0, including the native0xBCF exclusion before the type check. */
  isLockable(): boolean
  objectType(): number
  readFlags(type: number): number
  writeFlags(type: number, flags: number): void
  hour(): number
  enqueueLockEvent(delayGameMs: number): void
}
export interface OriginalObjectLockEventHost extends OriginalObjectLockHost {
  portalIsOpen(): boolean
  togglePortal(): void
  currentArtFrame(): number
  decrementCurrentAid(): void
}
function fail(detail: string): never {
  throw Object.assign(new Error(`Original object locks: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_OBJECT_LOCKS' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function sync(value: unknown): unknown {
  if (types.isPromise(value)) {
    void Promise.resolve(value).catch(() => {})
    fail('synchronous port result required')
  }
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('synchronous port result required')
  }
  return value
}
function call(host: OriginalObjectLockHost, name: PropertyKey, args: unknown[] = []): unknown {
  check(host && typeof host === 'object' && !types.isProxy(host), 'ordinary named host required')
  const field = Object.getOwnPropertyDescriptor(host, name)
  check(
    field &&
      Object.hasOwn(field, 'value') &&
      typeof field.value === 'function' &&
      !types.isProxy(field.value) &&
      !types.isAsyncFunction(field.value),
    `synchronous named port required: ${String(name)}`,
  )
  return sync(Reflect.apply(field.value, host, args))
}
function nothing(host: OriginalObjectLockHost, name: PropertyKey, args: unknown[] = []): void {
  check(call(host, name, args) === undefined, `void port result required: ${String(name)}`)
}
function guarded<T>(host: OriginalObjectLockHost, body: () => T): T {
  let entered = false,
    finished = false,
    value: T
  const result = call(host, 'guard', [
    () => {
      check(!entered, 'guard replay refused')
      entered = true
      value = body()
      finished = true
      return value
    },
  ])
  check(finished && Object.is(result, value!), 'guard must preserve its completed result')
  return value!
}
function bool(value: unknown): boolean {
  check(typeof value === 'boolean', 'boolean port result required')
  return value
}
function signed(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'int32 required',
  )
  return value
}
function dword(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0xffffffff,
    'native DWORD required',
  )
  return value >>> 0
}
function type(host: OriginalObjectLockHost): number {
  const value = signed(call(host, 'objectType'))
  check(value >= -1 && value <= 17, 'native object type required')
  return value
}

/**441D40 after its lockable/type/field selection. The clock is still read
 * for an ordinary unlocked object. Busted/NeverLocked return before it. */
export function originalObjectLockedFlags(flags: number, hour: () => number): 0 | 1 {
  const value = dword(flags)
  if (value & 0x80 || value & 8) return 0
  check(
    typeof hour === 'function' && !types.isProxy(hour) && !types.isAsyncFunction(hour),
    'synchronous clock required',
  )
  const currentHour = signed(sync(hour()))
  check(currentHour >= 0 && currentHour <= 23, 'hour must be from0 through23')
  const day = currentHour >= 7 && currentHour <= 21
  if ((value & 0x20 && !day) || (value & 0x40 && day)) return 0
  return value & 1 ? 1 : 0
}
function locked(host: OriginalObjectLockHost): 0 | 1 {
  if (!bool(call(host, 'isLockable'))) return 0
  return originalObjectLockedFlags(dword(call(host, 'readFlags', [type(host)])), () => call(host, 'hour') as number)
}
export function originalObjectLocked(host: OriginalObjectLockHost): 0 | 1 {
  return guarded(host, () => locked(host))
}

/**441DD0: only0 schedules, only1 sets. Other signed arguments clear the bit
 * without scheduling. The final lock query is reached even though void. */
function setLocked(host: OriginalObjectLockHost, value: number): void {
  if (!bool(call(host, 'isLockable'))) return
  const objectType = type(host),
    before = dword(call(host, 'readFlags', [objectType]))
  if (before & 1 && value === 0) nothing(host, 'enqueueLockEvent', [ORIGINAL_RELOCK_DELAY_MS])
  const after = ((before & ~1) | (value === 1 ? 1 : 0)) >>> 0
  nothing(host, 'writeFlags', [objectType, after])
  locked(host)
}
export function setOriginalObjectLocked(host: OriginalObjectLockHost, value: number): void {
  guarded(host, () => {
    setLocked(host, signed(value))
  })
}
/**441F10: all nonzero signed arguments jam; only a clear->set transition
 * creates a timer. Clearing or setting an existing jam never cancels timers. */
function setJammed(host: OriginalObjectLockHost, value: number): 0 | 1 {
  if (!bool(call(host, 'isLockable'))) return 0
  const objectType = type(host),
    before = dword(call(host, 'readFlags', [objectType]))
  if (!(before & 2) && value !== 0) nothing(host, 'enqueueLockEvent', [ORIGINAL_UNJAM_DELAY_MS])
  nothing(host, 'writeFlags', [objectType, ((before & ~2) | (value !== 0 ? 2 : 0)) >>> 0])
  return 1
}
export function setOriginalObjectJammed(host: OriginalObjectLockHost, value: number): 0 | 1 {
  return guarded(host, () => setJammed(host, signed(value)))
}

/**441E90: lock, clear jam, then close. The Portal branch toggles only if
 * currently open; the other branch decrements CURRENT_AID only at frame1.
 * No Use/Unlock hook, permission, occupancy or timer-origin test is reached. */
export function processOriginalObjectLockEvent(host: OriginalObjectLockEventHost): 1 {
  return guarded(host, () => {
    setLocked(host, 1)
    setJammed(host, 0)
    if (type(host) === 1) {
      if (bool(call(host, 'portalIsOpen'))) nothing(host, 'togglePortal')
    } else {
      const frame = signed(call(host, 'currentArtFrame'))
      check(frame >= 0, 'nonnegative current ART frame required')
      if (frame === 1) nothing(host, 'decrementCurrentAid')
    }
    return 1
  })
}
