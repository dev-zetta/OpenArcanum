// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { decodeOriginalObjectId } from '@openarcanum/original-formats/maps/OriginalObject'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'

export interface OriginalNotificationReference {
  readonly currentHandle: OriginalObjectHandle
  readonly saved: {
    /** All 24 ObjectID bytes, including the unused union bytes and padding. */
    readonly rawObjectId: string
    readonly location: OriginalObjectHandle
    readonly mapId: number
    /** The last four bytes of the native 40-byte reference slot are not read
     * or written by the retained capture/recovery functions. Preserve them. */
    readonly reservedTail: string
  }
}
export interface OriginalNotificationCaptureHost {
  flags(handle: OriginalObjectHandle): number
  objectId(handle: OriginalObjectHandle): Uint8Array
  isStatic(handle: OriginalObjectHandle): boolean
  location(handle: OriginalObjectHandle): OriginalObjectHandle
  currentMap(): number
}
export interface OriginalNotificationValidationHost {
  clearingObjects(): boolean
  isValidHandle(handle: OriginalObjectHandle): boolean
  flags(handle: OriginalObjectHandle): number
  currentMap(): number
  /** Host must execute both 004407C0(location,0x3FFFF) and the corresponding
   * 004410E0 query cleanup before lookup. A cache-only substitute is incomplete. */
  warmupLocation(location: OriginalObjectHandle, mask: number): void
  lookup(rawObjectId: Uint8Array): OriginalObjectHandle | null
}
export interface OriginalNotificationValidation {
  readonly valid: boolean
  readonly reference: OriginalNotificationReference
  readonly reason: 'accepted' | 'saved-null' | 'zero-handle-skipped' | 'map-clearing' | 'recovery-failed' | 'destroyed'
}
export class OriginalNotificationReferenceError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_NOTIFICATION_REFERENCE'
  constructor(detail: string) {
    super(`Original notification reference: ${detail}`)
    this.name = 'OriginalNotificationReferenceError'
  }
}
const fail = (detail: string): never => {
  throw new OriginalNotificationReferenceError(detail)
}
const uint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
const zero = (value: OriginalObjectHandle): boolean => value.low === 0 && value.high === 0
const NULL_HANDLE: OriginalObjectHandle = Object.freeze({ low: 0, high: 0 })
function ownData(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    return fail('plain own data required')
  const actual = Reflect.ownKeys(value)
  if (actual.length !== keys.length || actual.some(key => typeof key !== 'string' || !keys.includes(key)))
    return fail('unexpected or missing fields')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)!
    if (!Object.hasOwn(descriptor, 'value')) return fail('accessor fields are unsupported')
    result[key] = descriptor.value
  }
  return result
}
function handle(value: unknown): OriginalObjectHandle {
  const row = ownData(value, ['low', 'high'])
  if (!uint(row.low) || !uint(row.high)) return fail('handle/location words must be unsigned DWORDs')
  return Object.freeze({ low: row.low, high: row.high })
}
const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object
const byteLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!
const byteOffset = Object.getOwnPropertyDescriptor(typedArray, 'byteOffset')!.get!
const backing = Object.getOwnPropertyDescriptor(typedArray, 'buffer')!.get!
function bytes(value: unknown, length: number): Buffer {
  if (!value || types.isProxy(value) || !(value instanceof Uint8Array) || byteLength.call(value) !== length)
    return fail(`exactly ${length} detached input bytes required`)
  const buffer = backing.call(value) as ArrayBuffer
  if (types.isSharedArrayBuffer(buffer)) return fail('shared byte storage is unsupported')
  return Buffer.from(Buffer.from(buffer, byteOffset.call(value) as number, length))
}
function objectId(raw: unknown): string {
  if (typeof raw !== 'string' || !/^[a-f0-9]{48}$/.test(raw)) return fail('exact lower-case ObjectID bytes required')
  decodeOriginalObjectId(Buffer.from(raw, 'hex'))
  return raw
}
/** Detached data only. Neither a decoded ObjectID nor a native handle is an ECS
 * allocation capability; the world facade must supply that separate proof. */
export function copyOriginalNotificationReference(input: unknown): OriginalNotificationReference {
  const row = ownData(input, ['currentHandle', 'saved']),
    saved = ownData(row.saved, ['rawObjectId', 'location', 'mapId', 'reservedTail'])
  if (!uint(saved.mapId) || typeof saved.reservedTail !== 'string' || !/^[a-f0-9]{8}$/.test(saved.reservedTail))
    return fail('invalid saved map or reserved bytes')
  return Object.freeze({
    currentHandle: handle(row.currentHandle),
    saved: Object.freeze({
      rawObjectId: objectId(saved.rawObjectId),
      location: handle(saved.location),
      mapId: saved.mapId,
      reservedTail: saved.reservedTail,
    }),
  })
}
function hostFunctions(value: unknown, keys: readonly string[]): Record<string, (...args: unknown[]) => unknown> {
  const row = ownData(value, keys),
    result: Record<string, (...args: unknown[]) => unknown> = Object.create(null)
  for (const key of keys) {
    const fn = row[key]
    if (typeof fn !== 'function' || types.isProxy(fn) || types.isAsyncFunction(fn) || types.isGeneratorFunction(fn))
      return fail(`synchronous ${key} host function required`)
    result[key] = (...args: unknown[]) => {
      const returned: unknown = Reflect.apply(fn, value, args)
      if (returned && typeof returned === 'object' && types.isPromise(returned)) {
        // Avoid an unhandled rejection from an ordinary mistakenly async host.
        // Do not consult a user-defined then/catch or constructor accessor.
        if (Object.getPrototypeOf(returned) === Promise.prototype && !Object.hasOwn(returned, 'constructor'))
          void Promise.prototype.then.call(returned, undefined, () => {})
        return fail(`${key} must complete synchronously`)
      }
      return returned
    }
  }
  return result
}
function word(value: unknown): number {
  return uint(value) ? value : fail('host must return an unsigned DWORD')
}
function bool(value: unknown): boolean {
  return typeof value === 'boolean' ? value : fail('host must return a boolean')
}

/** Exact written fields of 00443EB0. Caller supplies the previous 40-byte slot
 * because native null/Destroyed capture leaves most ObjectID bytes untouched.
 * This pure routine does not create a native object or establish map authority. */
export function captureOriginalNotificationReference(
  currentHandle: OriginalObjectHandle,
  previousSaved: Uint8Array,
  host: OriginalNotificationCaptureHost,
): OriginalNotificationReference {
  const current = handle(currentHandle),
    saved = bytes(previousSaved, 40)
  const fn = hostFunctions(host, ['flags', 'objectId', 'isStatic', 'location', 'currentMap'])
  if (zero(current)) {
    saved.writeInt16LE(0)
    saved.writeUInt32LE(0, 24)
    saved.writeUInt32LE(0, 28)
    saved.writeUInt32LE(0, 32)
  } else if ((word(fn.flags!(current)) & 1) !== 0) {
    saved.writeInt16LE(0)
    saved.writeUInt32LE(0xbeefbeef, 8)
    saved.writeUInt32LE(0, 24)
    saved.writeUInt32LE(0, 28)
    saved.writeUInt32LE(0, 32)
  } else {
    const id = bytes(fn.objectId!(current), 24)
    decodeOriginalObjectId(id)
    id.copy(saved, 0)
    const location = bool(fn.isStatic!(current)) ? handle(fn.location!(current)) : NULL_HANDLE
    saved.writeUInt32LE(location.low, 24)
    saved.writeUInt32LE(location.high, 28)
    saved.writeUInt32LE(word(fn.currentMap!()), 32)
  }
  return copyOriginalNotificationReference({
    currentHandle: current,
    saved: {
      rawObjectId: saved.subarray(0, 24).toString('hex'),
      location: { low: saved.readUInt32LE(24), high: saved.readUInt32LE(28) },
      mapId: saved.readUInt32LE(32),
      reservedTail: saved.subarray(36).toString('hex'),
    },
  })
}

/** Sparse writes of443EB0 when the previous native stack bytes are unknown.
 * Only written bytes are represented; omitted bytes are NOT zero. This DATA
 * provides no object, allocation, recovery or registration authority. */
export interface OriginalNotificationWrites {
  readonly currentHandle: OriginalObjectHandle
  readonly knownBytes: Readonly<Record<number, number | undefined>>
}
export function captureOriginalNotificationWrites(
  input: OriginalObjectHandle,
  host: OriginalNotificationCaptureHost,
): OriginalNotificationWrites {
  const current = handle(input),
    fn = hostFunctions(host, ['flags', 'objectId', 'isStatic', 'location', 'currentMap']),
    known: Record<number, number> = Object.create(null)
  const write = (at: number, size: number, value: number) => {
    for (let i = 0; i < size; i++) known[at + i] = (value >>> (i * 8)) & 255
  }
  const reset = () => {
    write(24, 4, 0)
    write(28, 4, 0)
    write(32, 4, 0)
  }
  if (zero(current)) {
    write(0, 2, 0)
    reset()
  } else if ((word(fn.flags!(current)) & 1) !== 0) {
    write(0, 2, 0)
    write(8, 4, 0xbeefbeef)
    reset()
  } else {
    const raw = bytes(fn.objectId!(current), 24)
    decodeOriginalObjectId(raw)
    for (let i = 0; i < 24; i++) known[i] = raw[i]!
    const point = bool(fn.isStatic!(current)) ? handle(fn.location!(current)) : NULL_HANDLE
    write(24, 4, point.low)
    write(28, 4, point.high)
    write(32, 4, word(fn.currentMap!()))
  }
  return Object.freeze({ currentHandle: current, knownBytes: Object.freeze(known) })
}

/** 0045BB40 recaptures a promoted pending node, preserving the previous slot's
 * unwritten bytes. Its preceding 0045B7A0 admission checks only current handle
 * validity; it does not perform dispatch recovery or filter Destroyed/Off. */
export function recaptureOriginalNotificationReference(
  input: OriginalNotificationReference,
  host: OriginalNotificationCaptureHost,
): OriginalNotificationReference {
  const reference = copyOriginalNotificationReference(input),
    saved = Buffer.alloc(40)
  Buffer.from(reference.saved.rawObjectId, 'hex').copy(saved)
  saved.writeUInt32LE(reference.saved.location.low, 24)
  saved.writeUInt32LE(reference.saved.location.high, 28)
  saved.writeUInt32LE(reference.saved.mapId, 32)
  Buffer.from(reference.saved.reservedTail, 'hex').copy(saved, 36)
  return captureOriginalNotificationReference(reference.currentHandle, saved, host)
}

/** One object-parameter slot of 0045B620, with 00443F80 recovery. Normal dispatch
 * uses force=false. A zero current handle with a nonnull saved ID deliberately
 * skips recovery and succeeds; the type32 handler then has no object to refresh.
 * Off is not Destroyed and never suppresses validation. Recovery uses the live
 * handle's current pose later; saved LOCATION is only a lookup/warmup hint. */
export function validateOriginalNotificationReference(
  input: OriginalNotificationReference,
  host: OriginalNotificationValidationHost,
  options: { readonly force?: boolean } = {},
): OriginalNotificationValidation {
  const reference = copyOriginalNotificationReference(input)
  if (
    !options ||
    typeof options !== 'object' ||
    types.isProxy(options) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(options))
  )
    return fail('invalid validation options')
  const keys = Reflect.ownKeys(options)
  if (keys.some(key => key !== 'force')) return fail('invalid validation options')
  const descriptor = Object.getOwnPropertyDescriptor(options, 'force')
  if (descriptor && (!Object.hasOwn(descriptor, 'value') || typeof descriptor.value !== 'boolean'))
    return fail('force must be own boolean data')
  const force = descriptor?.value === true
  const fn = hostFunctions(host, [
    'clearingObjects',
    'isValidHandle',
    'flags',
    'currentMap',
    'warmupLocation',
    'lookup',
  ])
  let current = reference.currentHandle
  const result = (valid: boolean, reason: OriginalNotificationValidation['reason']) =>
    Object.freeze({
      valid,
      reason,
      reference: copyOriginalNotificationReference({ currentHandle: current, saved: reference.saved }),
    })
  if (Buffer.from(reference.saved.rawObjectId, 'hex').readInt16LE() === 0) {
    current = NULL_HANDLE
    return result(true, 'saved-null')
  }
  if (zero(current) && !force) return result(true, 'zero-handle-skipped')
  if (bool(fn.clearingObjects!())) return result(false, 'map-clearing')
  if (zero(current) || !bool(fn.isValidHandle!(current))) {
    const location = reference.saved.location
    if (!zero(location)) {
      if (word(fn.currentMap!()) !== reference.saved.mapId) {
        current = NULL_HANDLE
        return result(false, 'recovery-failed')
      }
      if (fn.warmupLocation!(location, 0x3ffff) !== undefined)
        return fail('warmup must complete without a return value')
    }
    const recovered = fn.lookup!(Buffer.from(reference.saved.rawObjectId, 'hex'))
    current = recovered === null ? NULL_HANDLE : handle(recovered)
    if (zero(current)) return result(false, 'recovery-failed')
  }
  if ((word(fn.flags!(current)) & 1) !== 0) return result(false, 'destroyed')
  return result(true, 'accepted')
}
