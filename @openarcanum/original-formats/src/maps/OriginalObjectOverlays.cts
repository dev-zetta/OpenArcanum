// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import {
  ORIGINAL_OBJECT_LIMITS,
  ORIGINAL_OBJECT_SCHEMAS,
  decodeOriginalObjectId,
  type OriginalObjectRecord,
  type OriginalSourceSpan,
  type OriginalSparseArray,
} from './OriginalObject.cjs'
import { areOriginalNativePrototypeTypesCompatible } from './OriginalEntityProjection.cjs'

export const ORIGINAL_OBJECT_OVERLAY_FIELDS = Object.freeze(['OVERLAY_FORE', 'OVERLAY_BACK', 'UNDERLAY'] as const)
type Field = (typeof ORIGINAL_OBJECT_OVERLAY_FIELDS)[number]
export type OriginalObjectOverlayField =
  | Readonly<{ present: false }>
  | Readonly<{
      present: true
      source: Readonly<OriginalSourceSpan & { presence: 0 | 1 }>
      value: OriginalSparseArray | null
    }>
export interface OriginalObjectOverlaySource {
  readonly storage: OriginalObjectRecord['storage']
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly source: OriginalSourceSpan
}
/** Detached source evidence only. Branding is not a live object allocation,
 * mutable storage, renderer admission or permission to cancel an effect. */
export interface OriginalObjectOverlayEnvelope {
  readonly version: 1
  readonly profile: 'native-object-overlay-fields-v1'
  readonly identity: string
  readonly type: string
  readonly typeId: number
  readonly prototypeId: number
  readonly record: OriginalObjectOverlaySource
  readonly prototype: OriginalObjectOverlaySource
  readonly fields: Readonly<
    Record<Field, Readonly<{ own: OriginalObjectOverlayField; prototype: OriginalObjectOverlayField }>>
  >
}
export interface OriginalObjectOverlayWords {
  readonly fore: readonly number[]
  readonly back: readonly number[]
  readonly underlay: readonly number[]
}
export class OriginalObjectOverlaysError extends Error {
  constructor(detail: string) {
    super(`Original object overlay fields: ${detail}`)
    this.name = 'OriginalObjectOverlaysError'
  }
}
const envelopes = new WeakSet<object>()
const missing: OriginalObjectOverlayField = Object.freeze({ present: false })
const fail = (detail: string): never => {
  throw new OriginalObjectOverlaysError(detail)
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const uint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
function plain(value: unknown): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain nonproxy source data required',
  )
  return value as Record<string, unknown>
}
function data(value: unknown, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(plain(value), key)
  check(descriptor && Object.hasOwn(descriptor, 'value'), `own source data required: ${key}`)
  return descriptor.value
}
function array(value: unknown, maximum: number): readonly unknown[] {
  check(
    Array.isArray(value) && !types.isProxy(value) && Object.getPrototypeOf(value) === Array.prototype,
    'plain source array required',
  )
  const length = Object.getOwnPropertyDescriptor(value, 'length')!.value
  check(
    Number.isSafeInteger(length) && length >= 0 && length <= maximum && Reflect.ownKeys(value).length === length + 1,
    'bounded dense source array required',
  )
  return Array.from({ length }, (_, index) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
    check(descriptor && Object.hasOwn(descriptor, 'value'), 'source array accessors are unsupported')
    return descriptor.value
  })
}
function span(value: unknown): OriginalSourceSpan {
  const offset = data(value, 'offset'),
    length = data(value, 'length')
  check(
    Number.isSafeInteger(offset) &&
      Number(offset) >= 0 &&
      Number.isSafeInteger(length) &&
      Number(length) >= 0 &&
      Number(offset) + Number(length) <= Number.MAX_SAFE_INTEGER,
    'bounded source span required',
  )
  return Object.freeze({ offset: Number(offset), length: Number(length) })
}
function source(record: OriginalObjectRecord): OriginalObjectOverlaySource {
  const storage = data(record, 'storage'),
    sourceEntry = data(record, 'sourceEntry'),
    sourceSha256 = data(record, 'sourceSha256'),
    range = span(data(record, 'source'))
  check(
    typeof storage === 'string' &&
      ['prototype', 'mobile', 'static'].includes(storage) &&
      typeof sourceEntry === 'string' &&
      sourceEntry.length > 0 &&
      sourceEntry.length <= 1024 &&
      !sourceEntry.includes('\0') &&
      typeof sourceSha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(sourceSha256) &&
      range.length <= ORIGINAL_OBJECT_LIMITS.maxRecordBytes,
    'bounded native source identity required',
  )
  return Object.freeze({
    storage: storage as OriginalObjectRecord['storage'],
    sourceEntry,
    sourceSha256,
    source: range,
  })
}
function header(record: OriginalObjectRecord): { typeId: number; type: string; prototype: number } {
  check(
    data(record, 'format') === 'openarcanum-original-object' && data(record, 'version') === 119,
    'native v119 object required',
  )
  const typeId = data(record, 'typeId'),
    type = data(record, 'type'),
    prototype = data(record, 'prototype'),
    storage = data(record, 'storage')
  check(
    uint(typeId) && ORIGINAL_OBJECT_SCHEMAS[typeId]?.name === type && uint(prototype) && prototype > 0,
    'native type/prototype identity required',
  )
  const id = (key: string) => {
    const value = data(record, key),
      raw = data(value, 'raw')
    check(typeof raw === 'string' && /^[a-f0-9]{48}$/.test(raw), 'native ObjectID bytes required')
    const decoded = decodeOriginalObjectId(Buffer.from(raw, 'hex'))
    check(
      decoded.kind === data(value, 'kind') && (decoded.kind !== 'prototype' || decoded.id === data(value, 'id')),
      'native ObjectID identity differs',
    )
    return decoded
  }
  const parent = id('prototypeId'),
    own = id('serializedId')
  check(
    storage === 'prototype'
      ? parent.kind === 'blocked' && own.kind === 'prototype' && own.id === prototype
      : parent.kind === 'prototype' &&
          parent.id === prototype &&
          (storage === 'mobile'
            ? own.kind === 'guid'
            : storage === 'static' && ['null', 'guid', 'position'].includes(own.kind)),
    'native header prototype binding differs',
  )
  return { typeId, type: type as string, prototype }
}
function sparse(value: unknown): OriginalSparseArray {
  check(
    data(value, 'kind') === 'sparse-array' && data(value, 'elementSize') === 4,
    'four-byte sparse overlay field required',
  )
  const serializedBitsetId = data(value, 'serializedBitsetId')
  check(uint(serializedBitsetId), 'unsigned sparse identity required')
  const mask = array(data(value, 'mask'), ORIGINAL_OBJECT_LIMITS.maxBitsetWords).map(word => {
    check(uint(word), 'unsigned sparse mask word required')
    return word
  })
  const entries = array(data(value, 'entries'), ORIGINAL_OBJECT_LIMITS.maxArrayCount).map(row => {
    const slot = data(row, 'slot'),
      bytes = data(row, 'bytes'),
      decoded = data(row, 'value')
    check(
      Number.isSafeInteger(slot) &&
        Number(slot) >= 0 &&
        Number(slot) < mask.length * 32 &&
        typeof bytes === 'string' &&
        /^[a-f0-9]{8}$/.test(bytes) &&
        decoded === bytes,
      'sparse overlay bytes/value/slot differ',
    )
    return Object.freeze({ slot: Number(slot), bytes, value: bytes })
  })
  let next = 0
  for (let word = 0; word < mask.length; word++)
    for (let bit = 0; bit < 32; bit++)
      if ((mask[word]! >>> bit) & 1)
        check(entries[next++]?.slot === word * 32 + bit, 'sparse overlay mask order differs')
  check(next === entries.length, 'sparse overlay mask count differs')
  // Native field storage can retain more entries than the renderer's7/7/4
  // scan. Keep every parsed entry/mask word in evidence and identity.
  return Object.freeze({
    kind: 'sparse-array',
    elementSize: 4,
    serializedBitsetId,
    mask: Object.freeze(mask),
    entries: Object.freeze(entries),
  })
}
function field(
  record: OriginalObjectRecord,
  name: Field,
  recordSource: OriginalObjectOverlaySource,
): OriginalObjectOverlayField {
  const fields = plain(data(record, 'fields')),
    descriptor = Object.getOwnPropertyDescriptor(fields, name)
  if (!descriptor) return missing
  check(Object.hasOwn(descriptor, 'value'), 'source field accessors are unsupported')
  const value = descriptor.value === null ? null : sparse(descriptor.value),
    rawSpan = data(data(record, 'fieldSpans'), name),
    range = span(rawSpan),
    presence = data(rawSpan, 'presence')
  const length = value === null ? 1 : 17 + value.entries.length * 4 + value.mask.length * 4
  check(
    presence === (value === null ? 0 : 1) &&
      range.length === length &&
      range.offset >= recordSource.source.offset &&
      range.offset + range.length <= recordSource.source.offset + recordSource.source.length,
    'overlay field span/presence differs from native v119 storage',
  )
  return Object.freeze({ present: true, source: Object.freeze({ ...range, presence: presence as 0 | 1 }), value })
}
export function assertOriginalObjectOverlayEnvelope(value: unknown): asserts value is OriginalObjectOverlayEnvelope {
  check(
    value && typeof value === 'object' && !types.isProxy(value) && envelopes.has(value),
    'unminted overlay source envelope',
  )
}
/** Inputs are parsed raw records; source byte verification remains the caller's
 * responsibility. The existing native physical-layout predicate is reused.
 * Only these three source fields are detached; no source or runtime write. */
export function captureOriginalObjectOverlayEnvelope(
  record: OriginalObjectRecord,
  prototype: OriginalObjectRecord,
): OriginalObjectOverlayEnvelope {
  const own = header(record),
    canonical = header(prototype),
    recordSource = source(record),
    prototypeSource = source(prototype)
  check(
    prototypeSource.storage === 'prototype' &&
      own.prototype === canonical.prototype &&
      areOriginalNativePrototypeTypesCompatible(own.typeId, canonical.typeId),
    'native record/prototype identity or physical layout differs',
  )
  const fields = Object.freeze(
    Object.fromEntries(
      ORIGINAL_OBJECT_OVERLAY_FIELDS.map(name => [
        name,
        Object.freeze({ own: field(record, name, recordSource), prototype: field(prototype, name, prototypeSource) }),
      ]),
    ) as Record<Field, Readonly<{ own: OriginalObjectOverlayField; prototype: OriginalObjectOverlayField }>>,
  )
  check(
    ORIGINAL_OBJECT_OVERLAY_FIELDS.every(name => fields[name].prototype.present),
    'complete prototype lacks an overlay field',
  )
  const metadata = {
    version: 1 as const,
    profile: 'native-object-overlay-fields-v1' as const,
    type: own.type,
    typeId: own.typeId,
    prototypeId: own.prototype,
    record: recordSource,
    prototype: prototypeSource,
    fields,
  }
  const identity = createHash('sha256').update(JSON.stringify(metadata)).digest('hex'),
    envelope = Object.freeze({ ...metadata, identity })
  envelopes.add(envelope)
  return envelope
}
/**0040D350 selects the whole own field or PRO field, never individual slots.
 *00408BB0/004E4180/004E76C0 return0 for selected null/missing elements.
 *43ECF0 scans7/7/4 words and only FFFFFFFF denotes an empty overlay. */
export function resolveOriginalObjectOverlayWords(envelope: OriginalObjectOverlayEnvelope): OriginalObjectOverlayWords {
  assertOriginalObjectOverlayEnvelope(envelope)
  const words = (name: Field, count: number): readonly number[] => {
    const pair = envelope.fields[name],
      selected = pair.own.present ? pair.own : pair.prototype
    check(selected.present, 'complete prototype lacks overlay field')
    return Object.freeze(
      Array.from({ length: count }, (_, slot) => {
        const entry = selected.value?.entries.find(row => row.slot === slot)
        return entry ? Buffer.from(entry.bytes, 'hex').readUInt32LE() : 0
      }),
    )
  }
  return Object.freeze({
    fore: words('OVERLAY_FORE', 7),
    back: words('OVERLAY_BACK', 7),
    underlay: words('UNDERLAY', 4),
  })
}
