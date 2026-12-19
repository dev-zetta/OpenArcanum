// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import type { OriginalSourceSpan } from './OriginalObject.cjs'

/** Metadata reader admission bound, not a claim about every native archive. */
export const ORIGINAL_DAT_FOOTER_LIMITS = Object.freeze({ maxArchiveBytes: 0x7fffffff, maxSourceEntryLength: 1024 })
export interface OriginalDatFooter {
  readonly format: 'openarcanum-original-dat-footer'
  readonly version: 1
  readonly sourceEntry: string
  readonly archiveByteLength: number
  /** Supplied tail only; no whole-archive hash is manufactured here. */
  readonly tailSha256: string
  readonly source: OriginalSourceSpan
  readonly variant: 'DAT' | 'DAT1'
  readonly marker: { readonly value: number; readonly rawHex: string; readonly source: OriginalSourceSpan }
  readonly guid: { readonly rawHex: string; readonly source: OriginalSourceSpan | null; readonly implicit: boolean }
  readonly nameTableByteLength: number
  readonly directoryOffsetFromEnd: number
  readonly directoryTableOffset: number
}
const span = (offset: number, length: number): OriginalSourceSpan => Object.freeze({ offset, length })
const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object
const byteLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!
const byteOffset = Object.getOwnPropertyDescriptor(typedArray, 'byteOffset')!.get!
const backingBuffer = Object.getOwnPropertyDescriptor(typedArray, 'buffer')!.get!
function copy(input: Uint8Array): Buffer {
  if (types.isProxy(input) || !(input instanceof Uint8Array))
    throw new Error('Original DAT footer requires nonproxy bytes')
  const length = byteLength.call(input) as number
  if (length !== 12 && length !== 16 && length !== 24)
    throw new Error('Original DAT footer requires a 12/24-byte tail or a 16-byte GUID/header')
  return Buffer.from(Buffer.from(backingBuffer.call(input) as ArrayBuffer, byteOffset.call(input) as number, length))
}
/** Native 0053BC50 reads the tag at EOF-12. DAT1's 16-byte GUID begins
 * at EOF-24: its last DWORD is that same tag, not another GUID prefix.
 * The caller supplies only the exact file tail, with an independent size.
 * This does not validate directory entries, mounted precedence or payloads. */
export function parseOriginalDatFooter(
  input: Uint8Array,
  archiveByteLength: number,
  sourceEntry = '<memory>',
): OriginalDatFooter {
  if (
    typeof sourceEntry !== 'string' ||
    !sourceEntry.length ||
    sourceEntry.length > ORIGINAL_DAT_FOOTER_LIMITS.maxSourceEntryLength ||
    sourceEntry.includes('\0')
  )
    throw new Error('Original DAT footer requires a bounded source label')
  const bytes = copy(input)
  if (
    ![12, 24].includes(bytes.length) ||
    !Number.isSafeInteger(archiveByteLength) ||
    archiveByteLength < bytes.length ||
    archiveByteLength > ORIGINAL_DAT_FOOTER_LIMITS.maxArchiveBytes
  )
    throw new Error('Original DAT footer requires an exact bounded archive tail/size')
  const at = bytes.length - 12,
    marker = bytes.readUInt32LE(at)
  if (marker !== 0x44415420 && marker !== 0x44415431) throw new Error('Unsupported original DAT footer marker')
  const variant = marker === 0x44415431 ? 'DAT1' : 'DAT',
    nativeTailBytes = variant === 'DAT1' ? 24 : 12
  if (bytes.length < nativeTailBytes) throw new Error('Truncated original DAT1 GUID tail')
  const nameTableByteLength = bytes.readUInt32LE(at + 4),
    directoryOffsetFromEnd = bytes.readUInt32LE(at + 8)
  const directoryTableOffset = archiveByteLength - 4 - directoryOffsetFromEnd
  if (
    directoryTableOffset < 0 ||
    directoryTableOffset + 8 > archiveByteLength - nativeTailBytes ||
    nameTableByteLength > archiveByteLength
  )
    throw new Error('Original DAT directory metadata is outside the archive data region')
  const source = span(archiveByteLength - bytes.length, bytes.length)
  return Object.freeze({
    format: 'openarcanum-original-dat-footer',
    version: 1,
    sourceEntry,
    archiveByteLength,
    tailSha256: createHash('sha256').update(bytes).digest('hex'),
    source,
    variant,
    marker: Object.freeze({
      value: marker,
      rawHex: bytes.subarray(at, at + 4).toString('hex'),
      source: span(archiveByteLength - 12, 4),
    }),
    guid: Object.freeze({
      rawHex: variant === 'DAT1' ? bytes.subarray(bytes.length - 24, bytes.length - 8).toString('hex') : '0'.repeat(32),
      source: variant === 'DAT1' ? span(archiveByteLength - 24, 16) : null,
      implicit: variant === 'DAT',
    }),
    nameTableByteLength,
    directoryOffsetFromEnd,
    directoryTableOffset,
  })
}
/** Exact source-byte retain predicate at 004102F0. The module must separately
 * be loaded and its GUID supplier admitted. Equal zero GUIDs regenerate. */
export function originalMobileAggregateRetention(header: Uint8Array, moduleGuid: Uint8Array): boolean {
  const a = copy(header),
    b = copy(moduleGuid)
  if (a.length !== 16 || b.length !== 16) throw new Error('Original aggregate retention requires two 16-byte values')
  return b.some(value => value !== 0) && a.equals(b)
}
