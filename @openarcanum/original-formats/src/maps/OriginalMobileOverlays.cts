// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import {
  OriginalObjectReader,
  decodeOriginalObjectId,
  readOriginalObject,
  type OriginalObject,
  type OriginalObjectId,
  type OriginalSourceSpan,
} from './OriginalObject.cjs'

/** Bounded reader admission, not recovered native allocation limits. */
export const ORIGINAL_MOBILE_OVERLAY_LIMITS = Object.freeze({
  maxBytes: 64 * 1024 * 1024,
  maxRecords: 100000,
  maxSourceEntryLength: 1024,
})

export interface OriginalDynamicMobile extends OriginalObject {
  /** Serialized order, without inferring native Find-list or ground order. */
  readonly ordinal: number
}

/** Headerless full mobile records from mobile.mdy; no application authority. */
export interface OriginalDynamicMobiles {
  readonly format: 'openarcanum-original-dynamic-mobiles'
  readonly version: 1
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly source: OriginalSourceSpan
  readonly objects: readonly OriginalDynamicMobile[]
}

export interface OriginalMobileDeletion {
  readonly ordinal: number
  readonly sourceSha256: string
  readonly source: OriginalSourceSpan
  /** All decoder-supported representations, including unused union bytes. */
  readonly id: OriginalObjectId
}

/** Ordered ID stream from mobile.des; target resolution belongs to callers. */
export interface OriginalMobileDeletions {
  readonly format: 'openarcanum-original-mobile-deletions'
  readonly version: 1
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly source: OriginalSourceSpan
  readonly records: readonly OriginalMobileDeletion[]
}

export class OriginalMobileOverlayError extends Error {
  constructor(
    readonly sourceEntry: string,
    readonly offset: number,
    message: string,
  ) {
    super(`Original mobile overlay ${sourceEntry}@${offset}: ${message}`)
    this.name = 'OriginalMobileOverlayError'
  }
}

const span = (offset: number, length: number): OriginalSourceSpan => Object.freeze({ offset, length })
const sha256 = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex')
const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object
const byteLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!
const byteOffset = Object.getOwnPropertyDescriptor(typedArray, 'byteOffset')!.get!
const buffer = Object.getOwnPropertyDescriptor(typedArray, 'buffer')!.get!

/** Read intrinsic slots, so an owned subclass cannot bypass bounds with getters. */
function copyInput(input: Uint8Array, sourceEntry: string): Buffer {
  if (
    typeof sourceEntry !== 'string' ||
    sourceEntry.length < 1 ||
    sourceEntry.length > ORIGINAL_MOBILE_OVERLAY_LIMITS.maxSourceEntryLength ||
    sourceEntry.includes('\0')
  ) {
    throw new OriginalMobileOverlayError('<source-entry>', 0, 'Expected a nonempty bounded source entry without NUL')
  }
  if (types.isProxy(input) || !(input instanceof Uint8Array)) {
    throw new OriginalMobileOverlayError(sourceEntry, 0, 'Expected nonproxy overlay bytes')
  }
  const length = byteLength.call(input) as number
  if (length > ORIGINAL_MOBILE_OVERLAY_LIMITS.maxBytes) {
    throw new OriginalMobileOverlayError(sourceEntry, 0, 'Overlay exceeds byte limit')
  }
  const offset = byteOffset.call(input) as number
  const backing = buffer.call(input) as ArrayBuffer
  return Buffer.from(Buffer.from(backing, offset, length))
}

/**
 * Native 00411450 repeatedly calls full-object reader 00406600 at byte zero;
 * unlike the base mobile aggregate, mobile.mdy has no opaque 16-byte header.
 * Require EOF at a complete record boundary. This parser does not merge save
 * overlays, resolve IDs, select a VFS winner or establish loaded membership.
 */
export function parseOriginalDynamicMobiles(input: Uint8Array, sourceEntry = '<memory>'): OriginalDynamicMobiles {
  const bytes = copyInput(input, sourceEntry)
  const reader = new OriginalObjectReader(bytes, sourceEntry)
  const objects: OriginalDynamicMobile[] = []
  while (reader.offset < reader.end) {
    if (objects.length >= ORIGINAL_MOBILE_OVERLAY_LIMITS.maxRecords) {
      throw new OriginalMobileOverlayError(sourceEntry, reader.offset, 'Dynamic mobiles exceed record limit')
    }
    // The shared decoder owns field/identity validation and immutable values.
    const record = readOriginalObject(reader, 'mobile')
    objects.push(Object.freeze({ ...record, ordinal: objects.length }))
  }
  return Object.freeze({
    format: 'openarcanum-original-dynamic-mobiles',
    version: 1,
    sourceEntry,
    sourceSha256: sha256(bytes),
    source: span(0, bytes.length),
    objects: Object.freeze(objects),
  })
}

/**
 * Native 00410D10's mobile.des loop reads successive 24-byte ObjectIDs and
 * ignores unresolved IDs. Preserve every supported representation, duplicate
 * and padding byte; this reader performs no target lookup or deletion.
 * A partial final ID rejects here: deliberately stronger corruption admission
 * than that native loop, which has no final feof check after its short read.
 */
export function parseOriginalMobileDeletions(input: Uint8Array, sourceEntry = '<memory>'): OriginalMobileDeletions {
  const bytes = copyInput(input, sourceEntry)
  if (bytes.length % 24 !== 0) {
    throw new OriginalMobileOverlayError(
      sourceEntry,
      bytes.length - (bytes.length % 24),
      'Truncated 24-byte deletion ObjectID',
    )
  }
  if (bytes.length / 24 > ORIGINAL_MOBILE_OVERLAY_LIMITS.maxRecords) {
    throw new OriginalMobileOverlayError(
      sourceEntry,
      ORIGINAL_MOBILE_OVERLAY_LIMITS.maxRecords * 24,
      'Mobile deletions exceed record limit',
    )
  }
  const reader = new OriginalObjectReader(bytes, sourceEntry)
  const records: OriginalMobileDeletion[] = []
  while (reader.offset < reader.end) {
    const offset = reader.offset,
      raw = reader.take(24)
    let id: OriginalObjectId
    try {
      id = decodeOriginalObjectId(raw)
    } catch (error) {
      throw new OriginalMobileOverlayError(
        sourceEntry,
        offset,
        error instanceof Error ? error.message : 'Invalid deletion ObjectID',
      )
    }
    records.push(Object.freeze({ ordinal: records.length, sourceSha256: sha256(raw), source: span(offset, 24), id }))
  }
  return Object.freeze({
    format: 'openarcanum-original-mobile-deletions',
    version: 1,
    sourceEntry,
    sourceSha256: sha256(bytes),
    source: span(0, bytes.length),
    records: Object.freeze(records),
  })
}
