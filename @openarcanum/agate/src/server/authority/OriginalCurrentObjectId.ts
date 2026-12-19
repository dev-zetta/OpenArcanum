// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'

/** Native LOCATION: original x in low, original y in high. */
export interface OriginalCurrentObjectIdLocation {
  readonly low: number
  readonly high: number
}
export type OriginalCurrentObjectIdReport = 'resident-positional-id' | 'invalid-object-id'
export interface OriginalPositionalObjectIdHost {
  typeId(subject: OriginalObjectHandle): number
  flags(subject: OriginalObjectHandle): number
  location(subject: OriginalObjectHandle): OriginalCurrentObjectIdLocation
  /** Exact live native TEMP_ID field0x148, not a modern allocation slot. */
  temporaryId(subject: OriginalObjectHandle): number
  /** Exact active native map DWORD, not an inferred source map alias. */
  currentMap(): number
  report(reason: OriginalCurrentObjectIdReport, subject: OriginalObjectHandle, rawObjectId: Uint8Array): void
}
export interface OriginalCurrentObjectIdHost extends OriginalPositionalObjectIdHost {
  isValidHandle(subject: OriginalObjectHandle): boolean
  /** 004E5280 reverse permanent-cache branch. It also supplies the native
   * miss result bytes; the getter does not validate or canonicalize them. */
  reverseLookup(subject: OriginalObjectHandle): Uint8Array
  /** These delegates acquire/release the live record. The returned bytes are
   * copied; writeObjectId must update a separate mutable current-ID overlay,
   * never the immutable serialized source record. */
  lockObjectId(subject: OriginalObjectHandle): Uint8Array
  unlock(subject: OriginalObjectHandle): void
  writeObjectId(subject: OriginalObjectHandle, rawObjectId: Uint8Array): void
  editor(): boolean
  /** Delegated004E62A0 GUID supplier. Return TAG2 with the six previous padding
   * bytes unchanged. This kernel claims no native GUID-generation algorithm. */
  initializeGuid(previousObjectId: Uint8Array): Uint8Array
  cacheInsert(rawObjectId: Uint8Array, subject: OriginalObjectHandle): void
  writeModified(subject: OriginalObjectHandle, value: 1): void
  /** Delegated004E6340 validity, deliberately distinct from the serialized
   * ObjectID parser. Invalid raw tags reach the report/clear path. */
  isValidObjectId(rawObjectId: Uint8Array): boolean
}
export class OriginalCurrentObjectIdError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_CURRENT_OBJECT_ID'
  constructor(detail: string) {
    super(`Original current ObjectID: ${detail}`)
    this.name = 'OriginalCurrentObjectIdError'
  }
}
const fail = (detail: string): never => {
  throw new OriginalCurrentObjectIdError(detail)
}
const uint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
const sint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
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
const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object
const arrayKind = Object.getOwnPropertyDescriptor(typedArray, Symbol.toStringTag)!.get!
const arrayLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!
const arrayOffset = Object.getOwnPropertyDescriptor(typedArray, 'byteOffset')!.get!
const arrayBuffer = Object.getOwnPropertyDescriptor(typedArray, 'buffer')!.get!
function bytes(value: unknown): Buffer {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    !ArrayBuffer.isView(value) ||
    arrayKind.call(value) !== 'Uint8Array' ||
    arrayLength.call(value) !== 24
  )
    return fail('exactly24 ObjectID bytes required')
  const buffer = arrayBuffer.call(value) as ArrayBuffer
  if (types.isSharedArrayBuffer(buffer)) return fail('shared ObjectID bytes are unsupported')
  return Buffer.from(Buffer.from(buffer, arrayOffset.call(value) as number, 24))
}
const POSITION_METHODS = Object.freeze(['typeId', 'flags', 'location', 'temporaryId', 'currentMap', 'report'] as const)
const METHODS = Object.freeze([
  ...POSITION_METHODS,
  'isValidHandle',
  'reverseLookup',
  'lockObjectId',
  'unlock',
  'writeObjectId',
  'editor',
  'initializeGuid',
  'cacheInsert',
  'writeModified',
  'isValidObjectId',
] as const)
const executing = new WeakSet<object>()
type Method = (typeof METHODS)[number]
type Functions = Partial<Record<Method, (...args: unknown[]) => unknown>>
function functions(host: OriginalPositionalObjectIdHost, methods: readonly Method[]): Functions {
  if (
    !host ||
    typeof host !== 'object' ||
    types.isProxy(host) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(host))
  )
    return fail('explicit complete host required')
  const result: Functions = Object.create(null)
  for (const name of methods) {
    const descriptor = Object.getOwnPropertyDescriptor(host, name),
      fn: unknown = descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined
    if (typeof fn !== 'function' || types.isProxy(fn) || types.isAsyncFunction(fn) || types.isGeneratorFunction(fn))
      return fail(`synchronous ${name} host required`)
    result[name] = (...args) => {
      const value: unknown = Reflect.apply(fn, host, args)
      if (value && (typeof value === 'object' || typeof value === 'function')) {
        if (types.isPromise(value)) {
          if (Object.getPrototypeOf(value) === Promise.prototype && !Object.hasOwn(value, 'constructor'))
            void Promise.prototype.then.call(value, undefined, () => {})
          return fail(`${name} must finish synchronously`)
        }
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
const call = (fn: Functions, name: Method, ...args: unknown[]): unknown => fn[name]!(...args)
function effect(fn: Functions, name: Method, ...args: unknown[]): void {
  if (call(fn, name, ...args) !== undefined) fail(`${name} must return no value`)
}
function boolean(value: unknown): boolean {
  return typeof value === 'boolean' ? value : fail('host must return a boolean')
}
function word(value: unknown): number {
  return uint(value) ? value : fail('host must return an unsigned DWORD')
}
function typeId(fn: Functions, subject: OriginalObjectHandle): number {
  const value = word(call(fn, 'typeId', subject))
  return value < 18 ? value : fail('host type is outside the eighteen native families')
}
/** 0043D940. This is intentionally separate from0043D990's FLAGS read. */
export function originalObjectIdStaticDomain(value: number): boolean {
  if (!uint(value) || value >= 18) return fail('type is outside the eighteen native families')
  return value !== 2 && value !== 4 && value !== 15 && value !== 16 && (value < 5 || value > 14)
}
function isStatic(fn: Functions, subject: OriginalObjectHandle): boolean {
  return originalObjectIdStaticDomain(typeId(fn, subject)) && (word(call(fn, 'flags', subject)) & 0x2000) === 0
}
function position(previous: Buffer, subject: OriginalObjectHandle, fn: Functions): Buffer {
  const result = Buffer.from(previous)
  if (!isStatic(fn, subject)) {
    effect(fn, 'report', 'resident-positional-id', subject, Buffer.from(result))
    result.writeInt16LE(0)
    return result
  }
  const location = words(call(fn, 'location', subject))
  result.writeUInt32LE(location.low, 8)
  result.writeUInt32LE(location.high, 12)
  const temporaryId = call(fn, 'temporaryId', subject)
  if (!sint(temporaryId)) return fail('host TEMP_ID must be signed32')
  result.writeInt32LE(temporaryId, 16)
  result.writeUInt32LE(word(call(fn, 'currentMap')), 20)
  result.writeInt16LE(3)
  return result
}

/** Exact final written bytes and read order of004E62D0, with synchronous host
 * delegates. Failure reports and clears ONLY the two-byte tag. Both branches
 * preserve the six padding bytes; input bytes are never mutated. No source
 * ordinal is automatically admitted as a live TEMP_ID or current native map.
 * This detached projection publishes no intermediate writes. If a read throws,
 * it does not reproduce the native constructor's partially written live union. */
export function createOriginalPositionalObjectId(
  previousObjectId: Uint8Array,
  input: OriginalObjectHandle,
  host: OriginalPositionalObjectIdHost,
): Uint8Array {
  const previous = bytes(previousObjectId),
    subject = words(input),
    fn = functions(host, POSITION_METHODS)
  if (executing.has(host)) return fail('host execution is nonreentrant')
  executing.add(host)
  try {
    return position(previous, subject, fn)
  } finally {
    executing.delete(host)
  }
}

/** 00407EF0's mutable getter, scoped to a trusted nonreentrant synchronous
 * host. A null current ID is initialized, cached and marked modified before
 * unlocking. Existing IDs are not cached again. Validation occurs AFTER the
 * unlock; an invalid result clears only its returned tag, never the live ID.
 * The invalid-handle reverse-cache branch bypasses locking AND validation.
 *
 * Host effects commit in native order within this nonreentrant host profile.
 * The constructor is evaluated off-record before writeObjectId publishes its
 * final bytes; intermediate native union writes and fault parity are unclaimed.
 * On a delegate exception a successfully
 * acquired lock is released as modern safety; prior writes/cache effects are
 * not rolled back. This pure kernel grants no ECS, TEMP_ID, Find or cache-host
 * authority, and has no implicit current-world binding.
 */
export function getOriginalCurrentObjectId(input: OriginalObjectHandle, host: OriginalCurrentObjectIdHost): Uint8Array {
  const subject = words(input),
    fn = functions(host, METHODS)
  if (executing.has(host)) return fail('host execution is nonreentrant')
  executing.add(host)
  try {
    if (!boolean(call(fn, 'isValidHandle', subject))) return bytes(call(fn, 'reverseLookup', subject))
    const locked = call(fn, 'lockObjectId', subject)
    let result: Buffer
    try {
      let current = bytes(locked)
      if (current.readInt16LE() === 0) {
        if (!boolean(call(fn, 'editor')) && originalObjectIdStaticDomain(typeId(fn, subject)) && isStatic(fn, subject))
          current = position(current, subject, fn)
        else {
          const generated = bytes(call(fn, 'initializeGuid', Buffer.from(current)))
          if (generated.readInt16LE() !== 2 || !generated.subarray(2, 8).equals(current.subarray(2, 8)))
            return fail('GUID delegate must preserve padding and set TAG2')
          current = generated
        }
        effect(fn, 'writeObjectId', subject, Buffer.from(current))
        effect(fn, 'cacheInsert', Buffer.from(current), subject)
        effect(fn, 'writeModified', subject, 1)
      }
      result = Buffer.from(current)
    } finally {
      effect(fn, 'unlock', subject)
    }
    if (!boolean(call(fn, 'isValidObjectId', Buffer.from(result)))) {
      effect(fn, 'report', 'invalid-object-id', subject, Buffer.from(result))
      result.writeInt16LE(0)
    }
    return result
  } finally {
    executing.delete(host)
  }
}
