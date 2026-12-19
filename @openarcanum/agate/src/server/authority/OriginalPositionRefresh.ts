// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'

export type OriginalPositionRefreshMode = 0 | 1 | 2
/** Native LOCATION words, original x in low and original y in high. A runtime
 * coordinate adapter transposes once; the coordinator never resamples pose. */
export interface OriginalPositionRefreshLocation {
  readonly low: number
  readonly high: number
}
export interface OriginalPositionRefreshHost {
  /** Exact live allocation/activation review, including after earlier callbacks. */
  assertCurrent(subject: OriginalObjectHandle): void
  readFlags(subject: OriginalObjectHandle): number
  readRenderFlags(subject: OriginalObjectHandle): number
  readLocation(subject: OriginalObjectHandle): OriginalPositionRefreshLocation
  readTypeId(subject: OriginalObjectHandle): number
  /** Native005E2F2C: only the mode0 render write is suppressed. */
  mode0RenderWriteSuppressed(): boolean
  /** Native005E2F58, read after the terrain substage. */
  editor(): boolean
  sinkable(location: OriginalPositionRefreshLocation): boolean
  /** These are the full set/clear leaves, including their invalidation effects. */
  setWading(subject: OriginalObjectHandle): void
  clearWading(subject: OriginalObjectHandle): void
  writeFlags(subject: OriginalObjectHandle, flags: number): void
  isLocalPc(subject: OriginalObjectHandle): boolean
  townmap(subject: OriginalObjectHandle, location: OriginalPositionRefreshLocation): void
  roof(subject: OriginalObjectHandle, location: OriginalPositionRefreshLocation): void
  wall(subject: OriginalObjectHandle, location: OriginalPositionRefreshLocation): void
  camera(subject: OriginalObjectHandle, location: OriginalPositionRefreshLocation): void
  jump(subject: OriginalObjectHandle, location: OriginalPositionRefreshLocation): void
  tileUse(subject: OriginalObjectHandle, location: OriginalPositionRefreshLocation): void
  selected(): OriginalObjectHandle
  localPc(): OriginalObjectHandle
  /** 004604F0 receives local-PC first, captured selected object second. */
  selectedRefresh(localPc: OriginalObjectHandle, selected: OriginalObjectHandle): void
  /** Complete004F2330 notification, including its independently committed
   * services. The host computes the sector from this captured LOCATION. */
  sectorNotification(subject: OriginalObjectHandle, location: OriginalPositionRefreshLocation): void
  synchronizeLights(subject: OriginalObjectHandle): void
  writeRenderFlags(subject: OriginalObjectHandle, flags: number): void
  /** 0043DFD0(...,7) followed by the update callback, in that order. */
  invalidate(subject: OriginalObjectHandle, kind: 7): void
}
export interface OriginalPositionRefreshResult {
  readonly mode: OriginalPositionRefreshMode
  readonly entryFlags: number
  readonly entryRenderFlags: number
  readonly finalRenderFlags: number
  readonly capturedLocation: OriginalPositionRefreshLocation | null
}
export class OriginalPositionRefreshError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_POSITION_REFRESH'
  constructor(message: string) {
    super(`Original position refresh: ${message}`)
    this.name = 'OriginalPositionRefreshError'
  }
}
const fail = (message: string): never => {
  throw new OriginalPositionRefreshError(message)
}
const uint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
const nonzero = (value: OriginalObjectHandle) => value.low !== 0 || value.high !== 0
const same = (a: OriginalObjectHandle, b: OriginalObjectHandle) => a.low === b.low && a.high === b.high
function words(value: unknown): OriginalObjectHandle {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== 2
  )
    return fail('two own unsigned words required')
  const low = Object.getOwnPropertyDescriptor(value, 'low'),
    high = Object.getOwnPropertyDescriptor(value, 'high')
  if (
    !low ||
    !high ||
    !Object.hasOwn(low, 'value') ||
    !Object.hasOwn(high, 'value') ||
    !uint(low.value) ||
    !uint(high.value)
  )
    return fail('two own unsigned words required')
  return Object.freeze({ low: low.value, high: high.value })
}
const METHODS: readonly (keyof OriginalPositionRefreshHost)[] = Object.freeze([
  'assertCurrent',
  'readFlags',
  'readRenderFlags',
  'readLocation',
  'readTypeId',
  'mode0RenderWriteSuppressed',
  'editor',
  'sinkable',
  'setWading',
  'clearWading',
  'writeFlags',
  'isLocalPc',
  'townmap',
  'roof',
  'wall',
  'camera',
  'jump',
  'tileUse',
  'selected',
  'localPc',
  'selectedRefresh',
  'sectorNotification',
  'synchronizeLights',
  'writeRenderFlags',
  'invalidate',
])
function functions(
  host: OriginalPositionRefreshHost,
): Record<keyof OriginalPositionRefreshHost, (...args: unknown[]) => unknown> {
  if (
    !host ||
    typeof host !== 'object' ||
    types.isProxy(host) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(host))
  )
    return fail('explicit complete host required')
  const result = Object.create(null) as Record<keyof OriginalPositionRefreshHost, (...args: unknown[]) => unknown>
  for (const name of METHODS) {
    const descriptor = Object.getOwnPropertyDescriptor(host, name),
      fn: unknown = descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined
    if (typeof fn !== 'function' || types.isProxy(fn) || types.isAsyncFunction(fn) || types.isGeneratorFunction(fn))
      return fail(`synchronous ${name} host is required`)
    result[name] = (...args) => {
      const value: unknown = Reflect.apply(fn, host, args)
      if (value && (typeof value === 'object' || typeof value === 'function')) {
        if (types.isPromise(value)) {
          if (Object.getPrototypeOf(value) === Promise.prototype && !Object.hasOwn(value, 'constructor'))
            void Promise.prototype.then.call(value, undefined, () => {})
          return fail(`${name} must finish synchronously`)
        }
        // Do not invoke an arbitrary getter or then method while checking the
        // trusted host contract. Ordinary returned DTOs may have data fields.
        if (types.isProxy(value)) return fail(`${name} returned a proxy`)
        let current: object | null = value
        while (current) {
          if (Object.getOwnPropertyDescriptor(current, 'then')) return fail(`${name} returned an asynchronous result`)
          current = Object.getPrototypeOf(current)
        }
      }
      return value
    }
  }
  return result
}
function boolean(value: unknown): boolean {
  return typeof value === 'boolean' ? value : fail('host must return a boolean')
}
function word(value: unknown): number {
  return uint(value) ? value : fail('host must return an unsigned DWORD')
}
function typeId(value: unknown): number {
  const id = word(value)
  return id < 18 ? id : fail('host type is outside the eighteen native families')
}

/** Exact ordinary00444270 control flow for admitted modes0/1/2. Every reached
 * delegate is mandatory and synchronous. The host owns its proven services;
 * this coordinator grants no native query, rendering, or bootstrap authority.
 *
 * Effects commit as each callback returns. A later exception propagates and
 * does not invent rollback/final cleanup absent from the native body. In
 * particular final render147 is the MASKED ENTRY WORD, never the latest word.
 */
export function executeOriginalPositionRefresh(
  input: OriginalObjectHandle,
  mode: OriginalPositionRefreshMode,
  host: OriginalPositionRefreshHost,
): OriginalPositionRefreshResult {
  if (mode !== 0 && mode !== 1 && mode !== 2) return fail('mode must be0,1,or2')
  const subject = words(input),
    fn = functions(host)
  if (!nonzero(subject)) return fail('a nonnull execution subject is required')
  const assert = () => {
    if (fn.assertCurrent(subject) !== undefined) fail('allocation review must return no value')
  }
  const call = (name: keyof OriginalPositionRefreshHost, ...args: unknown[]) => {
    assert()
    return fn[name](...args)
  }
  const effect = (name: keyof OriginalPositionRefreshHost, ...args: unknown[]) => {
    if (call(name, ...args) !== undefined) fail(`${name} must return no value`)
  }
  const entryFlags = word(call('readFlags', subject)),
    entryRenderFlags = word(call('readRenderFlags', subject)),
    finalRenderFlags = (entryRenderFlags & 0xf9ffffff) >>> 0
  let capturedLocation: OriginalPositionRefreshLocation | null = null
  const finish = (write: boolean) => {
    if (write) effect('writeRenderFlags', subject, finalRenderFlags)
    effect('invalidate', subject, 7)
    return Object.freeze({ mode, entryFlags, entryRenderFlags, finalRenderFlags, capturedLocation })
  }
  if (mode === 0) return finish(!boolean(call('mode0RenderWriteSuppressed')))
  capturedLocation = words(call('readLocation', subject))
  if (!(entryFlags & 0x04000000)) {
    const wet = boolean(call('sinkable', capturedLocation))
    if (wet && !(entryFlags & 0x00020000)) effect('setWading', subject)
    else if (!wet && entryFlags & 0x00020000) effect('clearWading', subject)
  }
  if (boolean(call('editor'))) {
    effect('writeRenderFlags', subject, finalRenderFlags)
    effect('writeFlags', subject, entryFlags)
    return finish(false)
  }
  if (typeId(call('readTypeId', subject)) === 15) {
    if (boolean(call('isLocalPc', subject))) {
      for (const stage of ['townmap', 'roof', 'wall', 'camera'] as const) effect(stage, subject, capturedLocation)
    }
    effect('jump', subject, capturedLocation)
  }
  const currentType = typeId(call('readTypeId', subject))
  if (currentType === 15 || currentType === 16) effect('tileUse', subject, capturedLocation)
  const selected = words(call('selected'))
  if (nonzero(selected) && (same(selected, subject) || boolean(call('isLocalPc', subject)))) {
    const pc = words(call('localPc'))
    effect('selectedRefresh', pc, selected)
  }
  if (mode !== 1) {
    if (typeId(call('readTypeId', subject)) === 15 && boolean(call('isLocalPc', subject)))
      effect('sectorNotification', subject, capturedLocation)
    effect('synchronizeLights', subject)
  }
  return finish(true)
}
