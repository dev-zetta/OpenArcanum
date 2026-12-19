// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'

/** Native LOCATION words: original x in low and original y in high. */
export interface OriginalPermanentIdLookupLocation {
  readonly low: number
  readonly high: number
}
export type OriginalPermanentIdLookupReport = 'unexpected-sector-count' | 'missing-reinserted-cache-entry'
/** Query is supplied and owned by the host. This kernel neither acquires a
 * sector from an ECS census nor grants execution authority to a raw handle. */
export interface OriginalPermanentIdLookupHost<Query extends object> {
  /** Raw permanent-cache lookup only; do not filter by current map or validate
   * here. Native004E50E0 performs its first validity check separately. */
  cacheLookup(rawObjectId: Uint8Array): OriginalObjectHandle | null
  isValidHandle(subject: OriginalObjectHandle): boolean
  editor(): boolean
  currentMap(): number
  queryLocation(location: OriginalPermanentIdLookupLocation, mask: 0x2000b): Query
  acquiredSectorCount(query: Query): number
  handles(query: Query): readonly OriginalObjectHandle[]
  /** The live signed field0x148, never an inferred allocation/roster ordinal. */
  readTemporaryId(subject: OriginalObjectHandle): number
  cacheInsert(rawObjectId: Uint8Array, subject: OriginalObjectHandle): void
  cleanupQuery(query: Query): void
  report(reason: OriginalPermanentIdLookupReport, rawObjectId: Uint8Array): void
}
export const ORIGINAL_PERMANENT_ID_LOOKUP_LIMITS = Object.freeze({ maxQueryHandles: 100000 })
export class OriginalPermanentIdLookupError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_PERMANENT_ID_LOOKUP'
  constructor(detail: string) {
    super(`Original permanent ID lookup: ${detail}`)
    this.name = 'OriginalPermanentIdLookupError'
  }
}
const fail = (detail: string): never => {
  throw new OriginalPermanentIdLookupError(detail)
}
const uint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
const sint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
function handle(value: unknown): OriginalObjectHandle {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== 2
  )
    return fail('two own unsigned handle words required')
  const low = Object.getOwnPropertyDescriptor(value, 'low'),
    high = Object.getOwnPropertyDescriptor(value, 'high')
  if (
    !low ||
    !high ||
    !Object.hasOwn(low, 'value') ||
    !Object.hasOwn(high, 'value') ||
    !uint(low.value) ||
    !uint(high.value)
  ) {
    return fail('two own unsigned handle words required')
  }
  return Object.freeze({ low: low.value, high: high.value })
}
function nullableHandle(value: unknown): OriginalObjectHandle | null {
  return value === null ? null : handle(value)
}
const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object
const arrayKind = Object.getOwnPropertyDescriptor(typedArray, Symbol.toStringTag)!.get!
const arrayLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!
const arrayOffset = Object.getOwnPropertyDescriptor(typedArray, 'byteOffset')!.get!
const arrayBuffer = Object.getOwnPropertyDescriptor(typedArray, 'buffer')!.get!
function objectId(value: unknown): Buffer {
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
  // Do not decode/canonicalize the TAG or padding. Even an unknown TAG can be
  // a valid first-cache hit; only the positional fallback tests TAG3.
  return Buffer.from(Buffer.from(buffer, arrayOffset.call(value) as number, 24))
}
const METHODS = Object.freeze([
  'cacheLookup',
  'isValidHandle',
  'editor',
  'currentMap',
  'queryLocation',
  'acquiredSectorCount',
  'handles',
  'readTemporaryId',
  'cacheInsert',
  'cleanupQuery',
  'report',
] as const)
type Method = (typeof METHODS)[number]
type Functions = Record<Method, (...args: unknown[]) => unknown>
const executing = new WeakSet<object>()
function functions(host: object): Functions {
  if (!host || types.isProxy(host) || ![Object.prototype, null].includes(Object.getPrototypeOf(host)))
    return fail('explicit complete host required')
  const result = Object.create(null) as Functions
  for (const name of METHODS) {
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
function handles(value: unknown): readonly OriginalObjectHandle[] {
  if (!Array.isArray(value) || types.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype)
    return fail('bounded dense query handle array required')
  const length: unknown = Object.getOwnPropertyDescriptor(value, 'length')?.value
  if (
    typeof length !== 'number' ||
    !Number.isInteger(length) ||
    length < 0 ||
    length > ORIGINAL_PERMANENT_ID_LOOKUP_LIMITS.maxQueryHandles ||
    Reflect.ownKeys(value).length !== length + 1
  )
    return fail('bounded dense query handle array required')
  const result: OriginalObjectHandle[] = []
  for (let index = 0; index < length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) return fail('query handle entries must be own data')
    result.push(handle(descriptor.value))
  }
  return Object.freeze(result)
}
function effect(fn: Functions, name: Method, ...args: unknown[]): void {
  if (fn[name](...args) !== undefined) fail(`${name} must return no value`)
}
/** Exact ordinary004E50E0 control flow, from the retained primary C+ASM in
 * original-ground-queries-2026-10-17/primary-attempt2. Global cache hits precede
 * editor/map gates; TAG3 fallback queries current loaded membership, matches
 * the first TEMP_ID, inserts before cleanup, then relooks up without another
 * validity check. Raw24 and padding are preserved throughout.
 *
 * Host delegates must finish synchronously and may not reenter this host. On a
 * modern JavaScript fault after query acquisition, cleanup is attempted once;
 * a cleanup fault is aggregated with the original error. This explicit safety
 * policy does not claim native exception/partial-allocation parity. Query
 * snapshots and their bounds are modern admission, not native list capacity.
 */
export function lookupOriginalPermanentId<Query extends object>(
  input: Uint8Array,
  host: OriginalPermanentIdLookupHost<Query>,
): OriginalObjectHandle | null {
  const raw = objectId(input),
    fn = functions(host)
  if (executing.has(host)) return fail('lookup host is nonreentrant')
  executing.add(host)
  let query: object | null = null,
    acquired = false
  const cleanup = () => {
    if (!acquired) return
    acquired = false
    effect(fn, 'cleanupQuery', query)
  }
  try {
    const cached = nullableHandle(fn.cacheLookup(Buffer.from(raw)))
    if (cached !== null) {
      const valid = fn.isValidHandle(cached)
      if (typeof valid !== 'boolean') return fail('handle validity must be a boolean')
      if (valid) return cached
    }
    if (raw.readInt16LE() !== 3) return null
    const editor = fn.editor()
    if (typeof editor !== 'boolean') return fail('editor gate must be a boolean')
    if (editor) return null
    const map = fn.currentMap()
    if (!uint(map)) return fail('current map must be an unsigned DWORD')
    if (map !== raw.readUInt32LE(20)) return null
    const value = fn.queryLocation(Object.freeze({ low: raw.readUInt32LE(8), high: raw.readUInt32LE(12) }), 0x2000b)
    if (!value || typeof value !== 'object') return fail('host query object required')
    query = value
    acquired = true
    const count = fn.acquiredSectorCount(query)
    if (!sint(count)) return fail('acquired sector count must be signed32')
    if (count !== 1) {
      effect(fn, 'report', 'unexpected-sector-count', Buffer.from(raw))
      cleanup()
      return null
    }
    const temporaryId = raw.readInt32LE(16)
    for (const subject of handles(fn.handles(query))) {
      const current = fn.readTemporaryId(subject)
      if (!sint(current)) return fail('TEMP_ID must be signed32')
      if (current === temporaryId) {
        effect(fn, 'cacheInsert', Buffer.from(raw), subject)
        cleanup()
        const result = nullableHandle(fn.cacheLookup(Buffer.from(raw)))
        if (result === null) effect(fn, 'report', 'missing-reinserted-cache-entry', Buffer.from(raw))
        return result
      }
    }
    cleanup()
    return null
  } catch (error) {
    if (acquired) {
      try {
        cleanup()
      } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], 'Original permanent ID lookup and query cleanup failed', {
          cause: error,
        })
      }
    }
    throw error
  } finally {
    executing.delete(host)
  }
}
