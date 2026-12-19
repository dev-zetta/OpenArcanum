// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { decodeOriginalObjectId, type OriginalObjectId } from './OriginalObject.cjs'
import type { OriginalReferenceHandle } from './OriginalReferenceConversion.cjs'

/** Explicit modern admission limit, not the native permanent-ID pool size. */
export const ORIGINAL_PERMANENT_ID_CACHE_LIMITS = Object.freeze({ maxEntries: 100000 })
export interface OriginalPermanentIdCacheOptions {
  /** Pure synchronous host check. This cache cannot establish handle validity. */
  readonly isValidHandle: (handle: OriginalReferenceHandle) => boolean
  readonly maxEntries?: number
}
export class OriginalPermanentIdCacheError extends Error {
  constructor(detail: string) {
    super(`Original permanent ID cache: ${detail}`)
    this.name = 'OriginalPermanentIdCacheError'
  }
}
const fail = (detail: string): never => {
  throw new OriginalPermanentIdCacheError(detail)
}
const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object
const byteLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!
const byteOffset = Object.getOwnPropertyDescriptor(typedArray, 'byteOffset')!.get!
const backing = Object.getOwnPropertyDescriptor(typedArray, 'buffer')!.get!
const dword = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
interface Key {
  readonly id: OriginalObjectId
  readonly tag: number
  readonly parts: readonly number[]
}
interface Entry {
  readonly key: Key
  readonly handle: OriginalReferenceHandle
}
function key(input: Uint8Array): Key {
  if (types.isProxy(input) || !(input instanceof Uint8Array)) return fail('nonproxy ObjectID bytes required')
  if (byteLength.call(input) !== 24) return fail('ObjectID requires exactly 24 bytes')
  const bytes = Buffer.from(Buffer.from(backing.call(input) as ArrayBuffer, byteOffset.call(input) as number, 24))
  const id = decodeOriginalObjectId(bytes),
    tag = bytes.readInt16LE()
  let parts: number[] = []
  if (tag === 1) parts = [bytes.readUInt32LE(8)]
  else if (tag === 2)
    parts = [bytes.readUInt32LE(8), bytes.readUInt16LE(12), bytes.readUInt16LE(14), ...bytes.subarray(16, 24)]
  else if (tag === 3)
    parts = [bytes.readUInt32LE(12), bytes.readUInt32LE(8), bytes.readInt32LE(16), bytes.readInt32LE(20)]
  // Native comparison has no payload branch for admitted null/blocked/handle
  // tags. In particular, handle payload is not a permanent-ID comparison key.
  return Object.freeze({ id, tag, parts: Object.freeze(parts) })
}
function compare(a: Key, b: Key): -1 | 0 | 1 {
  if (a.tag !== b.tag) return a.tag < b.tag ? -1 : 1
  for (let index = 0; index < a.parts.length; index++) {
    if (a.parts[index] !== b.parts[index]) return a.parts[index]! < b.parts[index]! ? -1 : 1
  }
  return 0
}
/** Exact admitted 004E6360 key comparison. Padding is never a sort key. */
export function compareOriginalObjectIds(rawA: Uint8Array, rawB: Uint8Array): -1 | 0 | 1 {
  return compare(key(rawA), key(rawB))
}
function discardOrdinaryPromise(value: object): void {
  if (Object.getPrototypeOf(value) !== Promise.prototype) return
  const constructor = Object.getOwnPropertyDescriptor(value, 'constructor')
  if (constructor && (!Object.hasOwn(constructor, 'value') || constructor.value !== Promise)) return
  void Promise.prototype.then.call(value, undefined, () => {})
}
function handle(input: OriginalReferenceHandle): OriginalReferenceHandle {
  if (!input || typeof input !== 'object' || types.isProxy(input)) return fail('plain handle data required')
  if (types.isPromise(input)) {
    discardOrdinaryPromise(input)
    return fail('plain synchronous handle data required')
  }
  if (![Object.prototype, null].includes(Object.getPrototypeOf(input))) return fail('plain handle data required')
  const keys = Reflect.ownKeys(input)
  if (keys.length !== 2 || !keys.includes('low') || !keys.includes('high'))
    return fail('exact low/high handle data required')
  const low = Object.getOwnPropertyDescriptor(input, 'low')!,
    high = Object.getOwnPropertyDescriptor(input, 'high')!
  if (!Object.hasOwn(low, 'value') || !Object.hasOwn(high, 'value')) return fail('handle accessors are unsupported')
  if (!dword(low.value) || !dword(high.value)) return fail('handle words must be unsigned DWORDs')
  return Object.freeze({ low: low.value, high: high.value })
}

/** World-local sorted permanent-ID mapping. Implements lookup and key-equivalent
 * insertion/update only. clear() is a modern lifecycle operation: it does not
 * claim a native erase operation, object deallocation or sector-query fallback.
 */
export class OriginalPermanentIdCache {
  #entries: Entry[] = []
  readonly #isValid: OriginalPermanentIdCacheOptions['isValidHandle']
  readonly #maximum: number
  #validating = false
  #reentrant = false

  constructor(options: OriginalPermanentIdCacheOptions) {
    if (
      !options ||
      typeof options !== 'object' ||
      types.isProxy(options) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(options))
    )
      throw new OriginalPermanentIdCacheError('plain cache options required')
    const keys = Reflect.ownKeys(options),
      validator = Object.getOwnPropertyDescriptor(options, 'isValidHandle'),
      maximum = Object.getOwnPropertyDescriptor(options, 'maxEntries')
    if (
      !keys.every(key => key === 'isValidHandle' || key === 'maxEntries') ||
      !validator ||
      !Object.hasOwn(validator, 'value') ||
      (maximum && !Object.hasOwn(maximum, 'value'))
    )
      throw new OriginalPermanentIdCacheError('own cache option data required')
    const callback = validator.value,
      bound: unknown = maximum ? maximum.value : ORIGINAL_PERMANENT_ID_CACHE_LIMITS.maxEntries
    if (types.isProxy(callback) || typeof callback !== 'function' || types.isAsyncFunction(callback))
      throw new OriginalPermanentIdCacheError('synchronous nonproxy handle validator required')
    if (
      !Number.isSafeInteger(bound) ||
      (bound as number) < 1 ||
      (bound as number) > ORIGINAL_PERMANENT_ID_CACHE_LIMITS.maxEntries
    )
      throw new OriginalPermanentIdCacheError('invalid cache entry admission bound')
    this.#isValid = callback
    this.#maximum = bound as number
  }
  get size(): number {
    return this.#entries.length
  }
  #available(): void {
    if (this.#validating) {
      this.#reentrant = true
      fail('reentrant cache access during handle validation')
    }
  }
  #position(wanted: Key): { index: number; found: boolean } {
    let low = 0,
      high = this.#entries.length
    while (low < high) {
      const middle = (low + high) >>> 1
      if (compare(this.#entries[middle]!.key, wanted) < 0) low = middle + 1
      else high = middle
    }
    return { index: low, found: low < this.#entries.length && compare(this.#entries[low]!.key, wanted) === 0 }
  }
  set(rawId: Uint8Array, input: OriginalReferenceHandle): void {
    this.#available()
    const captured = key(rawId),
      value = handle(input),
      position = this.#position(captured)
    if (position.found) {
      // Native update replaces the handle, retaining the original cached key.
      this.#entries[position.index] = Object.freeze({ key: this.#entries[position.index]!.key, handle: value })
    } else {
      if (this.#entries.length >= this.#maximum) return fail('cache entry admission bound exceeded')
      this.#entries.splice(position.index, 0, Object.freeze({ key: captured, handle: value }))
    }
  }
  lookupCached(rawId: Uint8Array): OriginalReferenceHandle | null {
    this.#available()
    const position = this.#position(key(rawId))
    if (!position.found) return null
    const value = this.#entries[position.index]!.handle
    if (value.low === 0 && value.high === 0) return null
    this.#validating = true
    this.#reentrant = false
    try {
      const valid: unknown = this.#isValid(value)
      if (valid && typeof valid === 'object' && !types.isProxy(valid) && types.isPromise(valid)) {
        discardOrdinaryPromise(valid)
        return fail('handle validator must finish synchronously')
      }
      if (typeof valid !== 'boolean') return fail('handle validator must return a boolean')
      if (this.#reentrant) return fail('reentrant cache access during handle validation')
      return valid ? value : null
    } finally {
      this.#validating = false
      this.#reentrant = false
    }
  }
  clear(): void {
    this.#available()
    this.#entries = []
  }
}
