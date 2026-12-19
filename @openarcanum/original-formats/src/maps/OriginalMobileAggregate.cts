// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import {
  OriginalObjectReader,
  readOriginalObject,
  type OriginalObject,
  type OriginalSourceSpan,
} from './OriginalObject.cjs'

/** Reader admission limits, not recovered native allocation limits. */
export const ORIGINAL_MOBILE_AGGREGATE_LIMITS = Object.freeze({
  maxBytes: 64 * 1024 * 1024,
  maxRecords: 100000,
  maxMapNameBytes: 255,
})

export interface OriginalMobileAggregateObject extends OriginalObject {
  /** Zero-based serialized stream order, before native Find-list prepending. */
  readonly ordinal: number
}

export interface OriginalMobileAggregate {
  readonly format: 'openarcanum-original-mobile-aggregate'
  readonly version: 1
  readonly sourceEntry: string
  /** Hash of the complete supplied aggregate, including its opaque header. */
  readonly sourceSha256: string
  readonly source: OriginalSourceSpan
  /** Retained bytes only; this reader assigns no magic, GUID or validity meaning. */
  readonly header: { readonly bytes: string; readonly source: OriginalSourceSpan }
  readonly objects: readonly OriginalMobileAggregateObject[]
}

export class OriginalMobileAggregateError extends Error {
  constructor(
    readonly sourceEntry: string,
    readonly offset: number,
    message: string,
  ) {
    super(`Original mobile aggregate ${sourceEntry}@${offset}: ${message}`)
    this.name = 'OriginalMobileAggregateError'
  }
}

const span = (offset: number, length: number): OriginalSourceSpan => Object.freeze({ offset, length })
/** The shared record decoder freezes containers; also seal its sparse entry rows. */
function immutable<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) immutable(child)
    Object.freeze(value)
  }
  return value
}

/**
 * Native 00411830 transforms the map-name suffix passed by 00410D10. It adds
 * 13 to ASCII letters, wraps by first-last+1 (-24), then reverses the suffix.
 * This deliberately is not ROT13. Printable ASCII basenames are this API's
 * bounded admission domain; path roots and VFS precedence belong to callers.
 * Private proof: original-ground-queries-2026-10-17/primary-attempt2/00411830.
 */
export function originalMobileAggregateBasename(name: string): string {
  if (
    typeof name !== 'string' ||
    name.length < 1 ||
    name.length > ORIGINAL_MOBILE_AGGREGATE_LIMITS.maxMapNameBytes ||
    !/^[\x20-\x7e]+$/.test(name) ||
    /[\\/]/.test(name) ||
    name === '.' ||
    name === '..'
  ) {
    throw new OriginalMobileAggregateError('<map-name>', 0, 'Expected a bounded printable ASCII map basename')
  }
  const transformed: string[] = []
  for (let index = name.length - 1; index >= 0; index--) {
    const value = name.charCodeAt(index)
    const last = value >= 0x41 && value <= 0x5a ? 0x5a : value >= 0x61 && value <= 0x7a ? 0x7a : null
    if (last === null) transformed.push(name[index]!)
    else {
      const shifted = value + 13
      transformed.push(String.fromCharCode(shifted > last ? shifted - 24 : shifted))
    }
  }
  return transformed.join('')
}

/**
 * Read an existing aggregate's opaque 16-byte header followed by sequential
 * MOB records. Native 00410D10 reads the header before repeated 00406600 calls.
 * EOF is successful only at a record boundary: decoder errors are propagated,
 * never converted to an accepted partial census. This does not generate an
 * aggregate, apply native save overlays or establish an installed VFS winner.
 */
export function parseOriginalMobileAggregate(input: Uint8Array, sourceEntry = '<memory>'): OriginalMobileAggregate {
  if (
    typeof sourceEntry !== 'string' ||
    sourceEntry.length < 1 ||
    sourceEntry.length > 1024 ||
    sourceEntry.includes('\0')
  ) {
    throw new OriginalMobileAggregateError('<source-entry>', 0, 'Expected a nonempty bounded source entry without NUL')
  }
  if (types.isProxy(input) || !(input instanceof Uint8Array)) {
    throw new OriginalMobileAggregateError(sourceEntry, 0, 'Expected nonproxy aggregate bytes')
  }
  if (input.byteLength > ORIGINAL_MOBILE_AGGREGATE_LIMITS.maxBytes) {
    throw new OriginalMobileAggregateError(sourceEntry, 0, 'Aggregate exceeds byte limit')
  }
  if (input.byteLength < 16)
    throw new OriginalMobileAggregateError(sourceEntry, 0, 'Truncated 16-byte aggregate header')
  const bytes = Buffer.from(input)
  const reader = new OriginalObjectReader(bytes, sourceEntry, 16)
  const objects: OriginalMobileAggregateObject[] = []
  while (reader.offset < reader.end) {
    if (objects.length >= ORIGINAL_MOBILE_AGGREGATE_LIMITS.maxRecords) {
      throw new OriginalMobileAggregateError(sourceEntry, reader.offset, 'Aggregate exceeds record limit')
    }
    const record = readOriginalObject(reader, 'mobile')
    objects.push(immutable({ ...record, ordinal: objects.length }))
  }
  return Object.freeze({
    format: 'openarcanum-original-mobile-aggregate',
    version: 1,
    sourceEntry,
    sourceSha256: createHash('sha256').update(bytes).digest('hex'),
    source: span(0, bytes.length),
    header: Object.freeze({ bytes: bytes.subarray(0, 16).toString('hex'), source: span(0, 16) }),
    objects: Object.freeze(objects),
  })
}
