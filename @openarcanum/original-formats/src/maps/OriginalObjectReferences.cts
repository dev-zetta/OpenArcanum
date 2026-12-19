// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  decodeOriginalObjectId,
  ORIGINAL_OBJECT_LIMITS,
  ORIGINAL_OBJECT_SCHEMAS,
  type OriginalFieldDefinition,
  type OriginalFieldValue,
  type OriginalObjectId,
  type OriginalSparseArray,
} from './OriginalObject.cjs'
import {
  convertOriginalObjectReference,
  type OriginalReferenceHandle,
  type OriginalReferenceConversion,
} from './OriginalReferenceConversion.cjs'

/** Primary0040BAC0/0040A8A0, recovered in an isolated derived program:
 * local-data/research/original-ground-queries-2026-10-17/native-bootstrap-order-primary-attempt7.
 * Native scans normal field IDs0..<0x139, scalar kind0xC first, then array0xD.
 * Transient fields (including runtime TEMP_ID/internal flags) are separate.
 */
export const ORIGINAL_SCALAR_REFERENCE_FIELDS = Object.freeze([
  70, 80, 88, 230, 232, 233, 234, 235, 236, 281, 283, 284, 294,
])
export const ORIGINAL_ARRAY_REFERENCE_FIELDS = Object.freeze([60, 238, 241, 297, 304])
/** Explicit data-admission limits, not recovered native runtime limits. */
export const ORIGINAL_OBJECT_REFERENCE_LIMITS = Object.freeze({
  maxFields: 313,
  maxTotalArrayEntries: 262144,
  maxRetainedBytes: 16 * 1024 * 1024,
})
export interface OriginalObjectReferenceInput {
  readonly typeId: number
  /** Own overrides only: record.fields or a mobile allocation's ownFields.
   * Absent keys inherit. Present null is an explicit null field pointer. */
  readonly ownFields: Readonly<Record<string, OriginalFieldValue>>
  /** Separate transient state; never pretend this was serialized in Obj.h. */
  readonly internalFlags: number
}
export interface OriginalObjectReferenceContext {
  readonly phase: 'scalar' | 'array'
  readonly fieldId: number
  readonly fieldName: string
  readonly slot: number | null
}
/** Synchronous cache-only host contract. This primitive supplies no pool,
 * allocation, positional sector load, host transaction, or live authority.
 * Recursive containing passes reject, instead of simulating native globals. */
export type OriginalObjectReferenceLookup = (
  id: OriginalObjectId,
  context: OriginalObjectReferenceContext,
) => OriginalReferenceHandle | null
export interface OriginalObjectReferenceWrite extends OriginalObjectReferenceContext {
  readonly input: OriginalObjectId
  readonly output: OriginalObjectId
  readonly status: 'resolved' | 'unresolved'
}
export type OriginalObjectReferenceOperation =
  | { readonly operation: 'gate'; readonly enabled: boolean }
  | (OriginalObjectReferenceContext & {
      readonly operation: 'skip-field'
      readonly reason: 'inherited' | 'null-pointer'
    })
  | (OriginalObjectReferenceContext & {
      readonly operation: 'reference'
      readonly input: OriginalObjectId
      readonly output: OriginalObjectId
      readonly status: OriginalReferenceConversion['status']
      readonly written: boolean
    })
  | { readonly operation: 'clear-internal-flag'; readonly before: number; readonly after: number }
export interface OriginalObjectReferenceRestoration {
  readonly format: 'openarcanum-original-object-reference-restoration'
  readonly version: 1
  readonly typeId: number
  /** A detached derived view, never an OriginalObject or a replacement for its
   * immutable original byte hash, source span, masks or provenance. */
  readonly ownFields: Readonly<Record<string, OriginalFieldValue>>
  readonly internalFlagsBefore: number
  readonly internalFlagsAfter: number
  readonly writes: readonly OriginalObjectReferenceWrite[]
  readonly operations: readonly OriginalObjectReferenceOperation[]
}
export class OriginalObjectReferencesError extends Error {
  constructor(detail: string) {
    super(`Original object references: ${detail}`)
    this.name = 'OriginalObjectReferencesError'
  }
}
const fail = (detail: string): never => {
  throw new OriginalObjectReferencesError(detail)
}
const dword = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffffff
const signed = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff
function plain(value: unknown, maximum = 16): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    return fail('plain nonproxy data required')
  const keys = Reflect.ownKeys(value)
  if (keys.length > maximum || keys.some(key => typeof key !== 'string'))
    return fail('bounded string data keys required')
  for (const key of keys)
    if (!Object.hasOwn(Object.getOwnPropertyDescriptor(value, key)!, 'value')) return fail('accessors are unsupported')
  return value as Record<string, unknown>
}
function exact(value: unknown, keys: readonly string[]): Record<string, unknown> {
  const result = plain(value, keys.length),
    own = Reflect.ownKeys(result)
  if (own.length !== keys.length || keys.some(key => !Object.hasOwn(result, key)))
    return fail('data fields differ from declared shape')
  return result
}
function array(value: unknown, maximum: number): unknown[] {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype
  )
    return fail('plain nonproxy array required')
  const length = Object.getOwnPropertyDescriptor(value, 'length')
  if (
    !length ||
    !Object.hasOwn(length, 'value') ||
    !Number.isInteger(length.value) ||
    length.value < 0 ||
    length.value > maximum
  )
    return fail('array length limit exceeded')
  if (Reflect.ownKeys(value).length !== length.value + 1)
    return fail('sparse JavaScript arrays and extra array properties are unsupported')
  const result: unknown[] = []
  for (let i = 0; i < length.value; i++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(i))
    if (!descriptor || !Object.hasOwn(descriptor, 'value'))
      return fail('array accessors or absent entries are unsupported')
    result.push(descriptor.value)
  }
  return result
}
function objectId(value: unknown): OriginalObjectId {
  const input = plain(value, 7),
    raw = input.raw
  if (typeof raw !== 'string' || !/^[0-9a-f]{48}$/.test(raw)) return fail('ObjectID requires all24 raw bytes')
  const decoded = decodeOriginalObjectId(Buffer.from(raw, 'hex')),
    keys = Object.keys(decoded)
  if (
    Reflect.ownKeys(input).length !== keys.length ||
    keys.some(key => !Object.hasOwn(input, key) || input[key] !== (decoded as unknown as Record<string, unknown>)[key])
  )
    return fail('ObjectID raw bytes and decoded fields differ')
  return decoded
}
interface Budget {
  entries: number
  bytes: number
}
function captureValue(value: unknown, field: OriginalFieldDefinition, budget: Budget): OriginalFieldValue {
  const spend = (bytes: number) => {
    budget.bytes += bytes
    if (budget.bytes > ORIGINAL_OBJECT_REFERENCE_LIMITS.maxRetainedBytes) fail('retained field bytes limit exceeded')
  }
  if (field.storage === 'i') {
    if (!signed(value)) return fail('INT32 field required')
    spend(4)
    return value
  }
  spend(1)
  if (value === null) return null
  if (field.storage === 'h') {
    spend(24)
    return objectId(value)
  }
  if (field.storage === 'q') {
    const v = exact(value, ['kind', 'low', 'high'])
    if (v.kind !== 'int64' || !dword(v.low) || !dword(v.high)) return fail('INT64 words required')
    spend(8)
    return Object.freeze({ kind: 'int64', low: v.low, high: v.high })
  }
  if (field.storage === 's') {
    const v = exact(value, ['kind', 'text', 'bytes'])
    if (
      v.kind !== 'string' ||
      typeof v.text !== 'string' ||
      typeof v.bytes !== 'string' ||
      v.bytes.length > ORIGINAL_OBJECT_LIMITS.maxStringBytes * 2 ||
      !/^(?:[0-9a-f]{2})*$/.test(v.bytes)
    )
      return fail('bounded original string required')
    const bytes = Buffer.from(v.bytes, 'hex')
    if (bytes.includes(0) || new TextDecoder('windows-1252').decode(bytes) !== v.text)
      return fail('string bytes and text differ')
    spend(bytes.length + 5)
    return Object.freeze({ kind: 'string', text: v.text, bytes: v.bytes })
  }
  const v = exact(value, ['kind', 'elementSize', 'serializedBitsetId', 'mask', 'entries'])
  const size = field.storage === 'ah' ? 24 : Number(field.storage.slice(1))
  if (v.kind !== 'sparse-array' || v.elementSize !== size || !dword(v.serializedBitsetId))
    return fail('sparse array dimensions differ from field schema')
  const rawMask = array(v.mask, ORIGINAL_OBJECT_LIMITS.maxBitsetWords),
    rawEntries = array(v.entries, ORIGINAL_OBJECT_LIMITS.maxArrayCount)
  if (rawMask.some(word => !dword(word))) return fail('sparse mask requires unsigned DWORDs')
  budget.entries += rawEntries.length
  if (budget.entries > ORIGINAL_OBJECT_REFERENCE_LIMITS.maxTotalArrayEntries)
    return fail('total sparse entries limit exceeded')
  spend(16 + rawMask.length * 4 + rawEntries.length * size)
  const entries: { readonly slot: number; readonly bytes: string; readonly value: OriginalObjectId | string }[] = []
  for (let word = 0; word < rawMask.length; word++)
    for (let bit = 0; bit < 32; bit++) {
      if (!((rawMask[word] as number) & (1 << bit))) continue
      if (entries.length >= rawEntries.length) return fail('sparse mask and entry count differ')
      const row = exact(rawEntries[entries.length], ['slot', 'bytes', 'value']),
        slot = word * 32 + bit
      if (
        row.slot !== slot ||
        typeof row.bytes !== 'string' ||
        row.bytes.length !== size * 2 ||
        !/^(?:[0-9a-f]{2})*$/.test(row.bytes)
      )
        return fail('sparse slots or retained bytes differ')
      let captured: OriginalObjectId | string
      if (field.storage === 'ah') {
        captured = objectId(row.value)
        if (captured.raw !== row.bytes) return fail('sparse bytes and value differ')
      } else {
        if (typeof row.value !== 'string' || row.value !== row.bytes) return fail('sparse bytes and value differ')
        captured = row.value
      }
      entries.push(Object.freeze({ slot, bytes: row.bytes, value: captured }))
    }
  if (entries.length !== rawEntries.length) return fail('sparse mask and entry count differ')
  return Object.freeze({
    kind: 'sparse-array',
    elementSize: size,
    serializedBitsetId: v.serializedBitsetId,
    mask: Object.freeze(rawMask as number[]),
    entries: Object.freeze(entries),
  })
}
let active: { fault: OriginalObjectReferencesError | null } | null = null

/** Immutable source-layer counterpart of00406520. Snapshot and validate every
 * supplied own field before callbacks. Only schema-valid own h/ah fields are
 * visited; inherited fields never resolve. Null pointers skip; null ObjectIDs
 * are observed but never written. Scalar field IDs ascend before all arrays,
 * whose active logical slots ascend without compaction.
 *
 * A successful gated pass clears internal bit0x1 even if no references resolve.
 * Exceptions return no restoration; host callback side effects are NOT rolled
 * back. The explicit nonreentrant/cache-only contract avoids claiming native
 * pool or global sparse-enumerator reentrancy. Source records remain unchanged.
 */
export function restoreOriginalObjectReferences(
  input: OriginalObjectReferenceInput,
  lookup: OriginalObjectReferenceLookup,
): OriginalObjectReferenceRestoration {
  if (active) {
    const error = new OriginalObjectReferencesError('reentrant containing pass is unsupported')
    active.fault ??= error
    throw error
  }
  if (typeof lookup !== 'function' || types.isProxy(lookup) || types.isAsyncFunction(lookup))
    return fail('synchronous nonproxy cache lookup required')
  const attempt: { fault: OriginalObjectReferencesError | null } = { fault: null }
  active = attempt
  try {
    const options = exact(input, ['typeId', 'ownFields', 'internalFlags'])
    if (
      !Number.isInteger(options.typeId) ||
      (options.typeId as number) < 0 ||
      (options.typeId as number) >= ORIGINAL_OBJECT_SCHEMAS.length
    )
      return fail('supported object type required')
    if (!dword(options.internalFlags) && !signed(options.internalFlags))
      return fail('signed or unsigned internal DWORD required')
    const before = options.internalFlags >>> 0,
      schema = ORIGINAL_OBJECT_SCHEMAS[options.typeId as number]!
    const definitions = schema.sections.flatMap(section => section.fields).sort((a, b) => a.id - b.id)
    const supplied = plain(options.ownFields, ORIGINAL_OBJECT_REFERENCE_LIMITS.maxFields),
      known = new Set(definitions.map(field => field.name))
    if (Reflect.ownKeys(supplied).some(key => !known.has(key as string)))
      return fail('own field is invalid for object type')
    const fields: Record<string, OriginalFieldValue> = {},
      budget: Budget = { bytes: 0, entries: 0 }
    for (const field of definitions)
      if (Object.hasOwn(supplied, field.name)) fields[field.name] = captureValue(supplied[field.name], field, budget)
    const enabled = !!(before & 1),
      operations: OriginalObjectReferenceOperation[] = [Object.freeze({ operation: 'gate', enabled })],
      writes: OriginalObjectReferenceWrite[] = []
    if (enabled)
      for (const phase of ['scalar', 'array'] as const)
        for (const field of definitions) {
          if (field.storage !== (phase === 'scalar' ? 'h' : 'ah')) continue
          const context = Object.freeze({ phase, fieldId: field.id, fieldName: field.name, slot: null })
          if (!Object.hasOwn(fields, field.name) || fields[field.name] === null) {
            operations.push(
              Object.freeze({
                ...context,
                operation: 'skip-field',
                reason: Object.hasOwn(fields, field.name) ? 'null-pointer' : 'inherited',
              }),
            )
            continue
          }
          const convert = (id: OriginalObjectId, at: OriginalObjectReferenceContext) => {
            const conversion = convertOriginalObjectReference(Buffer.from(id.raw, 'hex'), original => {
              const value = lookup(original, at)
              if (attempt.fault) throw attempt.fault
              return value
            })
            if (attempt.fault) throw attempt.fault
            operations.push(Object.freeze({ ...at, operation: 'reference', ...conversion }))
            if (conversion.written)
              writes.push(
                Object.freeze({
                  ...at,
                  input: conversion.input,
                  output: conversion.output,
                  status: conversion.status as 'resolved' | 'unresolved',
                }),
              )
            return conversion.output
          }
          if (phase === 'scalar') fields[field.name] = convert(fields[field.name] as OriginalObjectId, context)
          else {
            const original = fields[field.name] as OriginalSparseArray
            const entries = original.entries.map(row => {
              const output = convert(row.value as OriginalObjectId, Object.freeze({ ...context, slot: row.slot }))
              return Object.freeze({ slot: row.slot, bytes: output.raw, value: output })
            })
            fields[field.name] = Object.freeze({ ...original, entries: Object.freeze(entries) })
          }
        }
    const after = enabled ? (before & 0xfffffffe) >>> 0 : before
    if (enabled) operations.push(Object.freeze({ operation: 'clear-internal-flag', before, after }))
    return Object.freeze({
      format: 'openarcanum-original-object-reference-restoration',
      version: 1,
      typeId: schema.typeId,
      ownFields: Object.freeze(fields),
      internalFlagsBefore: before,
      internalFlagsAfter: after,
      writes: Object.freeze(writes),
      operations: Object.freeze(operations),
    })
  } finally {
    active = null
  }
}
