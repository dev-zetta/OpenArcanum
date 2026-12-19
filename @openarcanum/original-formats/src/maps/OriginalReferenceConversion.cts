// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { decodeOriginalObjectId, type OriginalObjectId } from './OriginalObject.cjs'

export interface OriginalReferenceHandle {
  readonly low: number
  readonly high: number
}
/** The host owns lookup and handle validity. This primitive supplies neither
 * a native permanent-ID cache nor a runtime allocation/reference capability. */
export type OriginalReferenceLookup = (id: OriginalObjectId) => OriginalReferenceHandle | null
export interface OriginalReferenceConversion {
  readonly input: OriginalObjectId
  readonly output: OriginalObjectId
  readonly status: 'unchanged-null' | 'resolved' | 'unresolved'
  /** Native conversion writes even if successful bytes were already equal. */
  readonly written: boolean
}
export class OriginalReferenceConversionError extends Error {
  constructor(detail: string) {
    super(`Original reference conversion: ${detail}`)
    this.name = 'OriginalReferenceConversionError'
  }
}
const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object
const byteLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!
const byteOffset = Object.getOwnPropertyDescriptor(typedArray, 'byteOffset')!.get!
const backing = Object.getOwnPropertyDescriptor(typedArray, 'buffer')!.get!
const fail = (detail: string): never => {
  throw new OriginalReferenceConversionError(detail)
}
const dword = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff

/** Observe only ordinary native Promise rejection, without consulting an
 * overridden then/catch or invoking a caller-defined constructor accessor. */
function discardOrdinaryPromise(value: object): void {
  if (Object.getPrototypeOf(value) !== Promise.prototype) return
  const constructor = Object.getOwnPropertyDescriptor(value, 'constructor')
  if (constructor && (!Object.hasOwn(constructor, 'value') || constructor.value !== Promise)) return
  void Promise.prototype.then.call(value, undefined, () => {})
}
function handle(value: unknown): OriginalReferenceHandle | null {
  if (value === null) return null
  if (!value || typeof value !== 'object' || types.isProxy(value))
    return fail('lookup must return plain handle data or null')
  if (types.isPromise(value)) {
    discardOrdinaryPromise(value)
    return fail('lookup must finish synchronously')
  }
  if (![Object.prototype, null].includes(Object.getPrototypeOf(value)))
    return fail('lookup must return plain handle data or null')
  const keys = Reflect.ownKeys(value)
  if (keys.length !== 2 || !keys.includes('low') || !keys.includes('high'))
    return fail('lookup requires exactly low/high handle data')
  const low = Object.getOwnPropertyDescriptor(value, 'low')!,
    high = Object.getOwnPropertyDescriptor(value, 'high')!
  if (!Object.hasOwn(low, 'value') || !Object.hasOwn(high, 'value'))
    return fail('lookup handle accessors are unsupported')
  if (!dword(low.value) || !dword(high.value)) return fail('lookup handle words must be unsigned DWORDs')
  return { low: low.value, high: high.value }
}

/** The byte mutation shared by scalar0040BDB0 and sparse-array0040BFC0.
 * Snapshot all24 bytes before calling the synchronous host. Null skips lookup.
 * Failure changes ONLY the signed16 tag; success changes tag and handle words.
 * Reserved padding and every other union byte survive exactly. Original input
 * and returned decoded IDs are immutable, separate from any live native data.
 */
export function convertOriginalObjectReference(
  input: Uint8Array,
  lookup: OriginalReferenceLookup,
): OriginalReferenceConversion {
  if (types.isProxy(input) || !(input instanceof Uint8Array)) return fail('expected nonproxy ObjectID bytes')
  if (byteLength.call(input) !== 24) return fail('ObjectID requires exactly24 bytes')
  if (types.isProxy(lookup) || typeof lookup !== 'function' || types.isAsyncFunction(lookup))
    return fail('synchronous nonproxy lookup function required')
  const bytes = Buffer.from(Buffer.from(backing.call(input) as ArrayBuffer, byteOffset.call(input) as number, 24))
  const original = decodeOriginalObjectId(bytes)
  if (original.kind === 'null')
    return Object.freeze({ input: original, output: original, status: 'unchanged-null', written: false })
  // Lookup receives only the frozen detached decoded representation. Exceptions
  // deliberately propagate; a lookup fault is not an unresolved reference.
  const resolved = handle(lookup(original))
  if (resolved && (resolved.low !== 0 || resolved.high !== 0)) {
    bytes.writeInt16LE(-2)
    bytes.writeUInt32LE(resolved.low, 8)
    bytes.writeUInt32LE(resolved.high, 12)
    return Object.freeze({ input: original, output: decodeOriginalObjectId(bytes), status: 'resolved', written: true })
  }
  bytes.writeInt16LE(0)
  return Object.freeze({ input: original, output: decodeOriginalObjectId(bytes), status: 'unresolved', written: true })
}
