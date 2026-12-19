// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import {
  decodeOriginalObjectId,
  ORIGINAL_OBJECT_LIMITS,
  ORIGINAL_OBJECT_SCHEMAS,
  OriginalObjectError,
  OriginalObjectReader,
  readOriginalFieldValue,
  type OriginalFieldValue,
  type OriginalObjectId,
  type OriginalSourceSpan,
} from './OriginalObject.cjs'

/** Converter admission bounds, not original allocation limits. */
export const ORIGINAL_OBJECT_DIFFERENCE_LIMITS = Object.freeze({ maxBytes: 64 * 1024 * 1024, maxRecords: 100000 })
export interface OriginalObjectDifference {
  readonly format: 'openarcanum-original-object-difference'
  readonly version: 119
  /** Supplied by the already loaded target: the difference has no TYPE header. */
  readonly typeId: number
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly source: OriginalSourceSpan
  readonly serializedId: OriginalObjectId
  readonly sections: readonly {
    readonly name: string
    readonly mask: readonly number[]
    readonly source: OriginalSourceSpan
  }[]
  /** Absent means leave the existing field alone; present null clears it. */
  readonly fields: Readonly<Record<string, OriginalFieldValue>>
  readonly fieldSpans: Readonly<Record<string, OriginalSourceSpan & { readonly presence?: 0 | 1 }>>
}
export interface OriginalMobileDifference {
  readonly ordinal: number
  /** The outer lookup ID is distinct from the ID inside obj_dif_read. */
  readonly targetId: OriginalObjectId
  readonly source: OriginalSourceSpan
  readonly sourceSha256: string
  readonly difference: OriginalObjectDifference
}
export interface OriginalMobileDifferences {
  readonly format: 'openarcanum-original-mobile-differences'
  readonly version: 1
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly source: OriginalSourceSpan
  readonly records: readonly OriginalMobileDifference[]
}
export type OriginalDifferenceTypeResolver = (targetId: OriginalObjectId) => number | undefined
const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const span = (offset: number, length: number): OriginalSourceSpan => Object.freeze({ offset, length })
const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object
const byteLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!
const byteOffset = Object.getOwnPropertyDescriptor(typedArray, 'byteOffset')!.get!
const backingBuffer = Object.getOwnPropertyDescriptor(typedArray, 'buffer')!.get!
function freeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}
function readId(reader: OriginalObjectReader): OriginalObjectId {
  const offset = reader.offset,
    bytes = reader.take(24)
  try {
    return decodeOriginalObjectId(bytes)
  } catch (error) {
    throw new OriginalObjectError(
      reader.sourceEntry,
      offset,
      error instanceof Error ? error.message : 'Invalid difference ObjectID',
    )
  }
}
function readerFor(input: Uint8Array, sourceEntry: string, maximum: number): OriginalObjectReader {
  if (typeof sourceEntry !== 'string' || !sourceEntry.length || sourceEntry.length > 1024 || sourceEntry.includes('\0'))
    throw new Error('Original difference requires a bounded source label without NUL')
  if (types.isProxy(input) || !(input instanceof Uint8Array))
    throw new Error('Original difference requires nonproxy bytes')
  const length = byteLength.call(input) as number
  if (length > maximum) throw new Error('Original difference exceeds byte limit')
  // Detach before a caller-supplied target resolver can run.
  const offset = byteOffset.call(input) as number,
    backing = backingBuffer.call(input) as ArrayBuffer
  return new OriginalObjectReader(Buffer.from(Buffer.from(backing, offset, length)), sourceEntry)
}

/** Decode obj_dif_read's frame, using the existing target's native TYPE.
 * No object is created or mutated and no reference is resolved here. Masks
 * select changed fields, not a replacement object's complete override set. */
export function readOriginalObjectDifference(reader: OriginalObjectReader, typeId: number): OriginalObjectDifference {
  const start = reader.offset
  if (!Number.isInteger(typeId) || typeId < 0 || typeId >= ORIGINAL_OBJECT_SCHEMAS.length)
    return reader.fail('Difference requires a supported target TYPE')
  const definition = ORIGINAL_OBJECT_SCHEMAS[typeId]!
  if (reader.u32() !== 119) return reader.fail('Unsupported object difference version')
  if (reader.u32() !== 0x12344321) return reader.fail('Object difference start marker mismatch')
  const serializedId = readId(reader)
  const sections = definition.sections.map(section => {
    const offset = reader.offset,
      mask = Object.freeze(Array.from({ length: Math.ceil(section.fields.length / 32) }, () => reader.u32()))
    const used = section.fields.length % 32
    if (used && mask.at(-1)! >>> used) return reader.fail('Unknown object difference bits')
    return Object.freeze({ name: section.name, mask, source: span(offset, reader.offset - offset) })
  })
  const fields: Record<string, OriginalFieldValue> = {},
    fieldSpans: Record<string, OriginalSourceSpan & { presence?: 0 | 1 }> = {}
  for (const [index, section] of definition.sections.entries())
    for (const [bit, field] of section.fields.entries()) {
      if (!(sections[index]!.mask[bit >>> 5]! & (1 << (bit & 31)))) continue
      const offset = reader.offset,
        result = readOriginalFieldValue(reader, field.storage)
      fields[field.name] = result.value
      fieldSpans[field.name] = Object.freeze({
        offset,
        length: reader.offset - offset,
        ...(result.presence === undefined ? {} : { presence: result.presence }),
      })
      if (reader.offset - start > ORIGINAL_OBJECT_LIMITS.maxRecordBytes)
        return reader.fail('Object difference exceeds record byte limit')
    }
  if (reader.u32() !== 0x23455432) return reader.fail('Object difference end marker mismatch')
  if (reader.offset - start > ORIGINAL_OBJECT_LIMITS.maxRecordBytes)
    return reader.fail('Object difference exceeds record byte limit')
  return freeze({
    format: 'openarcanum-original-object-difference',
    version: 119,
    typeId,
    sourceEntry: reader.sourceEntry,
    sourceSha256: sha256(reader.bytes.subarray(start, reader.offset)),
    source: span(start, reader.offset - start),
    serializedId,
    sections,
    fields,
    fieldSpans,
  })
}

export function parseOriginalObjectDifference(
  input: Uint8Array,
  typeId: number,
  sourceEntry = '<memory>',
): OriginalObjectDifference {
  const reader = readerFor(input, sourceEntry, ORIGINAL_OBJECT_LIMITS.maxRecordBytes)
  const result = readOriginalObjectDifference(reader, typeId)
  if (reader.offset !== reader.end) return reader.fail('Trailing bytes after object difference')
  return result
}

/** Native mobile.md: outer ObjectID lookup followed by a TYPE-dependent
 * difference frame, repeated to EOF. Unknown targets must reject: the stream
 * carries no TYPE or size with which to skip their payload safely. This only
 * decodes bytes; identity compatibility, Extinct deletion, Find relocation,
 * reference postprocessing and installed supplier precedence belong to intake. */
export function parseOriginalMobileDifferences(
  input: Uint8Array,
  resolveType: OriginalDifferenceTypeResolver,
  sourceEntry = '<memory>',
): OriginalMobileDifferences {
  const reader = readerFor(input, sourceEntry, ORIGINAL_OBJECT_DIFFERENCE_LIMITS.maxBytes)
  if (types.isProxy(resolveType) || typeof resolveType !== 'function')
    throw new Error('Original mobile differences require a target TYPE resolver')
  const records: OriginalMobileDifference[] = []
  while (reader.offset < reader.end) {
    if (records.length >= ORIGINAL_OBJECT_DIFFERENCE_LIMITS.maxRecords)
      return reader.fail('Mobile differences exceed record limit')
    const offset = reader.offset,
      targetId = readId(reader),
      typeId = resolveType(targetId)
    if (typeId === undefined) return reader.fail('Mobile difference target is absent')
    const difference = readOriginalObjectDifference(reader, typeId)
    records.push(
      Object.freeze({
        ordinal: records.length,
        targetId,
        source: span(offset, reader.offset - offset),
        sourceSha256: sha256(reader.bytes.subarray(offset, reader.offset)),
        difference,
      }),
    )
  }
  return Object.freeze({
    format: 'openarcanum-original-mobile-differences',
    version: 1,
    sourceEntry,
    sourceSha256: sha256(reader.bytes),
    source: span(0, reader.end),
    records: Object.freeze(records),
  })
}
