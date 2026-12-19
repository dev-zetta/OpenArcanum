// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { crc32, inflateSync } from 'node:zlib'
import {
  ORIGINAL_OBJECT_LIMITS,
  parseOriginalMobile,
  parseOriginalPrototype,
  type OriginalObjectRecord,
  type OriginalSourceSpan,
} from '@openarcanum/original-formats/maps/OriginalObject'
import {
  parseOriginalSector,
  type OriginalSector,
  type OriginalSectorLight,
  type OriginalSectorMetadata,
} from '@openarcanum/original-formats/maps/OriginalSector'
import { parseOriginalMobileAggregate } from '@openarcanum/original-formats/maps/OriginalMobileAggregate'
import {
  captureOriginalObjectOverlayEnvelope,
  resolveOriginalObjectOverlayWords,
  type OriginalObjectOverlayEnvelope,
  type OriginalObjectOverlayWords,
} from '@openarcanum/original-formats/maps/OriginalObjectOverlays'
import {
  areOriginalNativePrototypeTypesCompatible,
  originalEntityId,
  originalEntityLocation,
  resolveOriginalNativeEntityFields,
  type OriginalStaticContext,
} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import {
  assertOriginalGroundSources,
  type OriginalGroundSources,
  type OriginalGroundPrototypeDocumentWitness,
} from './OriginalGroundSources'
import { parseArt, type ArtFrame, type DecodedArt } from '@openarcanum/original-formats/art/BinaryArt'
import {
  resolveOriginalVisualArt,
  applyOriginalVisualArtPresentation,
} from '@openarcanum/original-formats/art/OriginalVisualArt'
import { parseOriginalTileNames } from '@openarcanum/original-formats/maps/OriginalGroundArt'
import type { OriginalObjectLightFields, OriginalObjectLightSlot } from '../../shared/render/OriginalObjectLightState'
import Entity from '../../shared/entity/Entity'
import Manager from '../../shared/entity/Manager'
import Prototype from '../../shared/entity/Prototype'
import { entitySourceDocumentIdentity } from '../../shared/entity/EntitySourceDocument'

export type { OriginalObjectLightFields, OriginalObjectLightSlot }
export type OriginalObjectLightSlots = readonly OriginalObjectLightFields[]

export const ORIGINAL_OBJECT_LIGHT_FIELD_NAMES = Object.freeze([
  'LIGHT_FLAGS',
  'LIGHT_AID',
  'LIGHT_COLOR',
  'OVERLAY_LIGHT_FLAGS',
  'OVERLAY_LIGHT_AID',
  'OVERLAY_LIGHT_COLOR',
] as const)
type FieldName = (typeof ORIGINAL_OBJECT_LIGHT_FIELD_NAMES)[number]
export interface OriginalObjectLightArray {
  readonly kind: 'sparse-array'
  readonly elementSize: 4
  readonly serializedBitsetId: number
  readonly mask: readonly number[]
  readonly entries: readonly Readonly<{ slot: number; bytes: string; value: string }>[]
}
export type OriginalObjectLightField =
  | Readonly<{ present: false }>
  | Readonly<{
      present: true
      source: Readonly<OriginalSourceSpan & { presence?: 0 | 1 }>
      value: number | OriginalObjectLightArray | null
    }>
export interface OriginalObjectLightSource {
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly source: OriginalSourceSpan
}
/** Raw, immutable six-field envelope. It is not an ECS binding, a light node,
 * a native handle, or permission to execute/render an emitter. */
export interface OriginalObjectLightEnvelope {
  readonly profile: 'native-object-light-fields-v1'
  readonly version: 1
  readonly identity: string
  readonly type: string
  readonly typeId: number
  readonly prototypeId: number
  readonly record: OriginalObjectLightSource
  readonly prototype: OriginalObjectLightSource
  readonly fields: Readonly<
    Record<FieldName, Readonly<{ own: OriginalObjectLightField; prototype: OriginalObjectLightField }>>
  >
}
export class OriginalObjectLightContentError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_OBJECT_LIGHT_CONTENT'
  constructor(detail: string) {
    super(`Original object lights: ${detail}`)
    this.name = 'OriginalObjectLightContentError'
  }
}
const envelopes = new WeakSet<object>()
const missing: OriginalObjectLightField = Object.freeze({ present: false })
const fail = (detail: string): never => {
  throw new OriginalObjectLightContentError(detail)
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function data(value: unknown, key: string): unknown {
  check(value && typeof value === 'object' && !types.isProxy(value), 'nonproxy source data required')
  const descriptor = Object.getOwnPropertyDescriptor(value, key)
  check(descriptor && Object.hasOwn(descriptor, 'value'), `own source data required: ${key}`)
  return descriptor.value
}
const uint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
function span(value: unknown, presence = false): Readonly<OriginalSourceSpan & { presence?: 0 | 1 }> {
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
  const marker = presence ? Object.getOwnPropertyDescriptor(value, 'presence') : undefined
  check(
    !marker || (Object.hasOwn(marker, 'value') && (marker.value === 0 || marker.value === 1)),
    'invalid source presence marker',
  )
  return Object.freeze({
    offset: Number(offset),
    length: Number(length),
    ...(marker ? { presence: marker.value as 0 | 1 } : {}),
  })
}
function source(record: OriginalObjectRecord): OriginalObjectLightSource {
  const sourceEntry = data(record, 'sourceEntry'),
    sourceSha256 = data(record, 'sourceSha256')
  check(
    typeof sourceEntry === 'string' &&
      sourceEntry.length > 0 &&
      sourceEntry.length <= 1024 &&
      !sourceEntry.includes('\0') &&
      typeof sourceSha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(sourceSha256),
    'bounded source identity required',
  )
  return Object.freeze({ sourceEntry, sourceSha256, source: span(data(record, 'source')) })
}
function arrayData(value: unknown, maximum: number): readonly unknown[] {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      Array.isArray(value) &&
      Object.getPrototypeOf(value) === Array.prototype,
    'plain source array required',
  )
  const length = data(value, 'length')
  check(
    Number.isSafeInteger(length) &&
      Number(length) >= 0 &&
      Number(length) <= maximum &&
      Reflect.ownKeys(value).length === Number(length) + 1,
    'bounded dense source array required',
  )
  return Array.from({ length: Number(length) }, (_, index) => data(value, String(index)))
}
function sparse(value: unknown): OriginalObjectLightArray {
  check(
    data(value, 'kind') === 'sparse-array' && data(value, 'elementSize') === 4,
    'four-byte sparse light field required',
  )
  const serializedBitsetId = data(value, 'serializedBitsetId')
  check(uint(serializedBitsetId), 'unsigned serialized bitset identity required')
  const mask = arrayData(data(value, 'mask'), ORIGINAL_OBJECT_LIMITS.maxBitsetWords).map(word => {
    check(uint(word), 'unsigned sparse mask word required')
    return word
  })
  const entries = arrayData(data(value, 'entries'), ORIGINAL_OBJECT_LIMITS.maxArrayCount).map(row => {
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
      'sparse light bytes/value/slot differ',
    )
    return Object.freeze({ slot: Number(slot), bytes, value: bytes })
  })
  let next = 0
  for (let word = 0; word < mask.length; word++)
    for (let bit = 0; bit < 32; bit++)
      if ((mask[word]! >>> bit) & 1) {
        check(entries[next++]?.slot === word * 32 + bit, 'sparse light rows differ from ordered mask slots')
      }
  check(next === entries.length, 'sparse light entry count differs from mask')
  return Object.freeze({
    kind: 'sparse-array',
    elementSize: 4,
    serializedBitsetId,
    mask: Object.freeze(mask),
    entries: Object.freeze(entries),
  })
}
function field(record: OriginalObjectRecord, name: FieldName): OriginalObjectLightField {
  const fields = data(record, 'fields')
  check(fields && typeof fields === 'object' && !types.isProxy(fields), 'nonproxy source fields required')
  const own = Object.getOwnPropertyDescriptor(fields, name)
  if (!own) return missing
  check(Object.hasOwn(own, 'value'), 'source field accessors are unsupported')
  let value: number | OriginalObjectLightArray | null
  if (name.startsWith('OVERLAY_')) value = own.value === null ? null : sparse(own.value)
  else {
    check(
      typeof own.value === 'number' &&
        Number.isInteger(own.value) &&
        own.value >= -0x80000000 &&
        own.value <= 0x7fffffff,
      'signed serialized light DWORD required',
    )
    value = own.value
  }
  return Object.freeze({ present: true, source: span(data(data(record, 'fieldSpans'), name), true), value })
}
export function assertOriginalObjectLightEnvelope(value: unknown): asserts value is OriginalObjectLightEnvelope {
  check(
    value && typeof value === 'object' && !types.isProxy(value) && envelopes.has(value),
    'unminted light field envelope',
  )
}
/** The record and PRO are independently parsed bytes supplied by the caller.
 * Only the six light fields are detached; no resolved object/world graph is
 * retained. Source-based admission/Manager leases belong to the later catalog. */
export function captureOriginalObjectLightEnvelope(
  record: OriginalObjectRecord,
  prototype: OriginalObjectRecord,
): OriginalObjectLightEnvelope {
  const typeId = data(record, 'typeId'),
    prototypeTypeId = data(prototype, 'typeId')
  check(
    uint(typeId) &&
      uint(prototypeTypeId) &&
      data(prototype, 'storage') === 'prototype' &&
      data(record, 'prototype') === data(prototype, 'prototype') &&
      areOriginalNativePrototypeTypesCompatible(typeId, prototypeTypeId),
    'native record/prototype identity or layout differs',
  )
  const recordSource = source(record),
    prototypeSource = source(prototype),
    type = data(record, 'type'),
    prototypeId = data(record, 'prototype')
  check(
    typeof type === 'string' && type.length > 0 && uint(typeId) && uint(prototypeId) && prototypeId > 0,
    'native source type/prototype required',
  )
  const fields = Object.freeze(
    Object.fromEntries(
      ORIGINAL_OBJECT_LIGHT_FIELD_NAMES.map(name => [
        name,
        Object.freeze({ own: field(record, name), prototype: field(prototype, name) }),
      ]),
    ) as Record<FieldName, Readonly<{ own: OriginalObjectLightField; prototype: OriginalObjectLightField }>>,
  )
  check(
    ORIGINAL_OBJECT_LIGHT_FIELD_NAMES.every(name => fields[name].prototype.present),
    'complete prototype lacks a light field',
  )
  const metadata = {
    profile: 'native-object-light-fields-v1' as const,
    version: 1 as const,
    type,
    typeId,
    prototypeId,
    record: recordSource,
    prototype: prototypeSource,
    fields,
  }
  const identity = createHash('sha256').update(JSON.stringify(metadata)).digest('hex')
  const envelope = Object.freeze({ ...metadata, identity })
  envelopes.add(envelope)
  return envelope
}
/** Native0040D350 selects by the whole FIELD-presence bit. The extra index
 * pushed by00408BB0 is not read. Selected null arrays and absent sparse slots
 * return a zero DWORD through004E4180/004E76C0, including overlay LIGHT_AID.
 * A literal zero AID is never replaced with the inactive FFFFFFFF sentinel. */
export function resolveOriginalObjectLightSlots(envelope: OriginalObjectLightEnvelope): OriginalObjectLightSlots {
  assertOriginalObjectLightEnvelope(envelope)
  const values = new Map<FieldName, number | OriginalObjectLightArray | null>()
  for (const name of ORIGINAL_OBJECT_LIGHT_FIELD_NAMES) {
    const pair = envelope.fields[name],
      entry = pair.own.present ? pair.own : pair.prototype
    check(entry.present, `complete prototype lacks light field: ${name}`)
    values.set(name, entry.value)
  }
  const scalar = (name: FieldName): number => {
    const value = values.get(name)
    check(typeof value === 'number', 'expected scalar light field')
    return value >>> 0
  }
  const overlay = (name: FieldName, slot: number): number => {
    const value = values.get(name)
    check(value === null || typeof value === 'object', 'expected overlay light array')
    const entry = value?.entries.find(row => row.slot === slot)
    return entry ? Buffer.from(entry.bytes, 'hex').readUInt32LE() : 0
  }
  const slots: OriginalObjectLightFields[] = [
    Object.freeze({ slot: -1, aid: scalar('LIGHT_AID'), flags: scalar('LIGHT_FLAGS'), color: scalar('LIGHT_COLOR') }),
  ]
  for (const slot of [0, 1, 2, 3] as const)
    slots.push(
      Object.freeze({
        slot,
        aid: overlay('OVERLAY_LIGHT_AID', slot),
        flags: overlay('OVERLAY_LIGHT_FLAGS', slot),
        color: overlay('OVERLAY_LIGHT_COLOR', slot),
      }),
    )
  return Object.freeze(slots)
}

export interface OriginalObjectLightFile {
  readonly path: string
  readonly sha256: string
}
export interface OriginalObjectLightSourceFile extends OriginalObjectLightFile {
  readonly sourceEntry: string
}
export type OriginalObjectLightSupplier =
  | Readonly<{ kind: 'mobile'; file: OriginalObjectLightSourceFile }>
  | Readonly<{ kind: 'static' | 'aggregate'; file: OriginalObjectLightSourceFile; ordinal: number }>
  | Readonly<{ kind: 'prototype'; prototypeId: number }>
export interface OriginalObjectLightDocument {
  readonly format: 'openarcanum-original-object-lights'
  readonly version: 1
  readonly profile: 'native-object-light-fields-v1'
  readonly prototypes: readonly Readonly<{
    source: OriginalObjectLightSourceFile
    converted: OriginalObjectLightFile
  }>[]
  readonly sectors: readonly Readonly<{ mapId: string; source: OriginalObjectLightSourceFile }>[]
  readonly owners: readonly Readonly<{
    mapId: string
    sourcePath: string
    kind: 'source' | 'controlled-prototype' | 'template'
    source: OriginalObjectLightSupplier
    converted: OriginalObjectLightFile
  }>[]
  readonly art: OriginalObjectLightArtDocument | null
}
export interface OriginalObjectLightArtDocument {
  readonly lightNames: OriginalObjectLightSourceFile
  readonly records: readonly OriginalObjectLightArtRecord[]
  /** AID0 is a real Tile identity, distinct from the FFFFFFFF absence marker. */
  readonly literalZero?: OriginalObjectLightArtRecord & Readonly<{ tileNames: OriginalObjectLightSourceFile }>
}
export interface OriginalObjectLightArtRecord {
  readonly source: OriginalObjectLightSourceFile
  readonly resourcePath: string
  readonly meta: OriginalObjectLightFile
  readonly stages: readonly Readonly<{
    rotation: number
    stage: OriginalObjectLightFile
    texture: OriginalObjectLightFile
  }>[]
}
export interface OriginalObjectLightArt {
  /** Native502E50 palette sample. A color-key match is null, including a
   * nonzero palette index duplicating that RGB. Storage is never exposed. */
  pixel(x: number, y: number): number | null
  readonly aid: number
  readonly fps: number
  readonly numFrames: number
  /** Per-frame native motion offsets, not a difference between frame origins. */
  readonly frameOffset: readonly [number, number]
  readonly hotspot: readonly [number, number]
  readonly width: number
  readonly height: number
  readonly frame: number
  readonly rotation: number
  readonly palette: 0
  readonly resourcePath: string
  readonly stagePath: string
  readonly metaSha256: string
  readonly stageSha256: string
  readonly texturePath: string
  readonly textureSha256: string
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly visual: Readonly<Record<string, unknown>>
}
/** A binding seed only. The authority must independently bind an exact live
 * Manager allocation and active birth epoch. This catalog never makes a source
 * record, template, raw ObjectID or current ART descriptor into an entity. */
export interface OriginalObjectLightOwner {
  readonly mapId: string
  readonly sourcePath: string
  readonly kind: 'source' | 'controlled-prototype' | 'template'
  readonly type: string
  readonly typeId: number
  readonly prototypeId: number
  readonly rawObjectId: string
  readonly baseFlags: number
  readonly currentAid: number
  /** Native actor percentage, retained from the same verified raw/PRO fields. */
  readonly blitScale: number
  readonly location: readonly [number, number] | null
  readonly offset: readonly [number, number]
  readonly sourceOrdinal: number | null
  readonly envelope: OriginalObjectLightEnvelope
  readonly slots: OriginalObjectLightSlots
  /** Immutable raw/PRO initial evidence; never a mutable current-word ledger.
   * A controlled-prototype owner proves its PRO, not a PC instance MOB. */
  readonly overlays: Readonly<{ envelope: OriginalObjectOverlayEnvelope; words: OriginalObjectOverlayWords }>
  /** Hash-pinned converted aliases are a separate modern binding witness.
   * Legacy selectors do not acquire an invented native rawId here. */
  readonly converted: Readonly<{
    path: string
    sha256: string
    currentArt: Readonly<Record<string, unknown>> | null
    prototype: OriginalObjectLightFile | null
  }>
  readonly join: 'verified-ground-source' | 'declared-raw-owner-json'
}
const convertedOwnerSources = new WeakMap<
  OriginalObjectLightOwner,
  Readonly<{ document: string; prototype: string | null }>
>()
const managerSourceDocumentIdentity = Manager.prototype.sourceDocumentIdentity
/** A hash-pinned source/converted join is not itself an ECS grant. This checks
 * the actual loader-time JSON inputs of the canonical Manager allocation and
 * PRO, before loader defaults or mutable gameplay state could change them. */
export function assertOriginalObjectLightOwnerSource(
  owner: OriginalObjectLightOwner,
  actor: Entity,
  manager: Manager,
): void {
  const source = convertedOwnerSources.get(owner)
  check(
    source &&
      manager instanceof Manager &&
      actor instanceof Entity &&
      actor.manager === manager &&
      manager.entities.get(actor.id) === actor &&
      actor.base.prototype === owner.prototypeId &&
      actor.base.type === owner.type,
    'genuine converted owner allocation required',
  )
  const prototype = manager.prototypes.get(String(owner.prototypeId))
  check(
    prototype instanceof Prototype && prototype.manager === manager && prototype.base.prototype === owner.prototypeId,
    'canonical converted source PRO required',
  )
  if (owner.kind === 'controlled-prototype') {
    check(
      source.prototype && managerSourceDocumentIdentity.call(manager, prototype) === source.prototype,
      'controlled PRO loader source differs from pinned converted JSON',
    )
  } else {
    check(
      owner.kind === 'source' &&
        actor.sourcePath === owner.sourcePath &&
        source.prototype &&
        managerSourceDocumentIdentity.call(manager, actor) === source.document &&
        managerSourceDocumentIdentity.call(manager, prototype) === source.prototype,
      'owner/PRO loader source differs from pinned converted JSON',
    )
  }
}
export interface OriginalObjectLightSector {
  readonly mapId: string
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly runtimeSector: readonly [number, number]
  readonly lights: readonly OriginalSectorLight[]
  readonly metadata: OriginalSectorMetadata | null
}
export interface OriginalObjectLightContent {
  readonly profile: 'native-object-light-fields-v1'
  readonly version: 1
  readonly identity: string
  readonly owners: readonly OriginalObjectLightOwner[]
  readonly sectors: readonly OriginalObjectLightSector[]
  readonly summary: Readonly<{
    owners: number
    sourceOwners: number
    controlledPrototypes: number
    templates: number
    sectors: number
    staticLights: number
  }>
  owner(sourcePath: string): OriginalObjectLightOwner | null
  /** Sentinel FFFFFFFF has no material. Literal0 is not that sentinel: it is
   * retained in fields and faults here until its Tile ART is explicitly supplied. */
  art(aid: number): OriginalObjectLightArt
}
export const ORIGINAL_OBJECT_LIGHT_CONTENT_LIMITS = Object.freeze({
  maxOwners: 100000,
  maxPrototypes: 10000,
  maxSectors: 4096,
  maxSourceBytes: 256 * 1024 * 1024,
  maxFileBytes: 64 * 1024 * 1024,
  maxJsonBytes: 2 * 1024 * 1024,
  maxCurrentArtNodes: 4096,
})
const contents = new WeakSet<object>()
const materialCatalogs = new WeakMap<object, LightArtCatalog | null>()
interface LightArtSource {
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly resourcePath: string
  readonly fps: number
  readonly numFrames: number
  readonly flags: number
  readonly storedRotations: 1 | 8
  readonly palettes: readonly number[]
  readonly frames: ReadonlyMap<string, Readonly<Omit<OriginalObjectLightArt, 'aid' | 'visual'>>>
}
interface LightArtCatalog {
  readonly identity: string
  readonly names: ReadonlyMap<number, string>
  readonly records: ReadonlyMap<string, LightArtSource>
  readonly literalZero: LightArtSource | null
}
const hash = (bytes: string | Uint8Array): string => createHash('sha256').update(bytes).digest('hex')
const safePath = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  value.trim() === value &&
  !/[\\:\x00-\x1f\x7f?#%]/.test(value) &&
  value.split('/').every(part => !!part && part !== '.' && part !== '..')
function exact(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain declaration required',
  )
  check(
    Reflect.ownKeys(value).length === keys.length &&
      keys.every(key => {
        const row = Object.getOwnPropertyDescriptor(value, key)
        return row && Object.hasOwn(row, 'value')
      }),
    'exact declaration fields required',
  )
}
function file(value: unknown, withEntry: true): OriginalObjectLightSourceFile
function file(value: unknown, withEntry?: false): OriginalObjectLightFile
function file(value: unknown, withEntry = false): OriginalObjectLightFile | OriginalObjectLightSourceFile {
  exact(value, withEntry ? ['path', 'sha256', 'sourceEntry'] : ['path', 'sha256'])
  check(
    safePath(value.path) &&
      typeof value.sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(value.sha256) &&
      (!withEntry || safePath(value.sourceEntry)),
    'invalid source file reference',
  )
  return Object.freeze({
    path: value.path,
    sha256: value.sha256,
    ...(withEntry ? { sourceEntry: value.sourceEntry as string } : {}),
  })
}
function sourceBytes(value: unknown, maximum: number): Buffer {
  check(
    value && typeof value === 'object' && !types.isProxy(value) && value instanceof Uint8Array,
    'nonproxy source bytes required',
  )
  const intrinsic = Object.getPrototypeOf(Uint8Array.prototype)
  const buffer = Object.getOwnPropertyDescriptor(intrinsic, 'buffer')!.get!.call(value) as ArrayBufferLike
  const offset = Object.getOwnPropertyDescriptor(intrinsic, 'byteOffset')!.get!.call(value) as number
  const length = Object.getOwnPropertyDescriptor(intrinsic, 'byteLength')!.get!.call(value) as number
  check(buffer instanceof ArrayBuffer && length <= maximum, 'bounded nonshared source bytes required')
  return Buffer.from(new Uint8Array(buffer, offset, length))
}
function scalarDocument(value: unknown, budget = { nodes: 0 }, depth = 0): unknown {
  check(
    ++budget.nodes <= ORIGINAL_OBJECT_LIGHT_CONTENT_LIMITS.maxCurrentArtNodes && depth <= 16,
    'bounded converted ART aliases required',
  )
  if (
    value === null ||
    (typeof value === 'string' && value.length <= 4096) ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  )
    return value
  check(value && typeof value === 'object' && !types.isProxy(value), 'converted ART must be plain JSON data')
  if (Array.isArray(value))
    return Object.freeze(arrayData(value, 1024).map(row => scalarDocument(row, budget, depth + 1)))
  check([Object.prototype, null].includes(Object.getPrototypeOf(value)), 'converted ART must be a plain object')
  const result: Record<string, unknown> = {}
  for (const key of Reflect.ownKeys(value)) {
    check(typeof key === 'string' && key !== '__proto__' && key.length <= 1024, 'bounded converted ART key required')
    result[key] = scalarDocument(data(value, key), budget, depth + 1)
  }
  return Object.freeze(result)
}
function object(value: unknown, detail: string): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    detail,
  )
}
function effectiveWord(record: OriginalObjectRecord, prototype: OriginalObjectRecord, name: string): number {
  const fields = Object.hasOwn(record.fields, name) ? record.fields : prototype.fields,
    value = fields[name]
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    `missing source DWORD ${name}`,
  )
  return value >>> 0
}
function makeOwner(
  mapId: string,
  sourcePath: string,
  kind: OriginalObjectLightOwner['kind'],
  record: OriginalObjectRecord,
  prototype: OriginalObjectRecord,
  converted: OriginalObjectLightFile,
  document: unknown,
  context?: OriginalStaticContext,
  join: OriginalObjectLightOwner['join'] = 'declared-raw-owner-json',
  convertedPrototype?: { ref: OriginalObjectLightFile; document: unknown },
  sourceOrdinal: number | null = null,
  capturedPrototype?: OriginalGroundPrototypeDocumentWitness,
): OriginalObjectLightOwner {
  check(
    !capturedPrototype ||
      (!convertedPrototype &&
        capturedPrototype.prototypeId === prototype.prototype &&
        capturedPrototype.typeId === prototype.typeId),
    'captured converted PRO differs from the canonical native prototype',
  )
  object(document, 'converted owner document required')
  const base = data(document, 'Base')
  object(base, 'converted owner Base required')
  let prototypeBase: Record<string, unknown> | undefined
  if (convertedPrototype) {
    object(convertedPrototype.document, 'converted PRO document required')
    const rawBase = data(convertedPrototype.document, 'Base')
    object(rawBase, 'converted PRO Base required')
    prototypeBase = rawBase
    check(data(rawBase, 'type') === prototype.type, 'converted PRO type differs from raw supplier')
  }
  const ownType = Object.getOwnPropertyDescriptor(base, 'type')
  check(
    (ownType
      ? Object.hasOwn(ownType, 'value') && ownType.value === record.type
      : prototypeBase?.type === record.type) && data(base, 'prototype') === record.prototype,
    'converted owner type/prototype differs from raw source',
  )
  const envelope = captureOriginalObjectLightEnvelope(record, prototype),
    overlayEnvelope = captureOriginalObjectOverlayEnvelope(record, prototype)
  // Resolve one temporary record at a time. Only small retained facts and the
  // six-field envelope survive; no second full effective-field graph is kept.
  const fields = resolveOriginalNativeEntityFields(record, prototype)
  const location = kind === 'source' ? originalEntityLocation(fields, context) : null
  if (location) {
    const actual = arrayData(data(base, 'location'), 2)
    check(
      actual.length === 2 && actual[0] === location[0] && actual[1] === location[1],
      'converted owner LOCATION differs from raw source',
    )
  }
  const guid = Object.getOwnPropertyDescriptor(base, 'guid')
  if (guid)
    check(
      Object.hasOwn(guid, 'value') && record.serializedId.kind === 'guid' && guid.value === record.serializedId.id,
      'converted owner GUID differs from raw source',
    )
  if (record.serializedId.kind === 'guid') {
    check(sourcePath.endsWith('/' + record.serializedId.id + '.json'), 'source path differs from raw GUID')
  } else if (kind === 'source') {
    check(
      context &&
        record.serializedId.kind === 'null' &&
        sourcePath.endsWith('/' + originalEntityId(record, mapId, context) + '.json'),
      'null-ID static requires exact derived SEC/ordinal path; legacy pairing needs a historical join witness',
    )
  }
  const visual = Object.getOwnPropertyDescriptor(document, 'Visual')?.value
  const inheritedVisual = convertedPrototype
    ? Object.getOwnPropertyDescriptor(convertedPrototype.document, 'Visual')?.value
    : undefined
  const currentOf = (visual: unknown): unknown => {
    if (visual === undefined) return undefined
    object(visual, 'converted Visual must be JSON data')
    const classes = Object.getOwnPropertyDescriptor(visual, 'classes')?.value
    if (classes === undefined) return undefined
    object(classes, 'converted Visual.classes must be JSON data')
    return Object.getOwnPropertyDescriptor(classes, 'current')?.value
  }
  let currentArt: Readonly<Record<string, unknown>> | null = null
  const ownCurrent = currentOf(visual),
    current = ownCurrent === undefined ? currentOf(inheritedVisual) : ownCurrent
  if (current !== undefined) {
    object(current, 'converted current ART must be an object')
    currentArt = scalarDocument(current) as Readonly<Record<string, unknown>>
  }
  const blitScale = fields.BLIT_SCALE
  check(
    typeof blitScale === 'number' && Number.isInteger(blitScale) && blitScale >= -0x80000000 && blitScale <= 0x7fffffff,
    'native BLIT_SCALE scalar required',
  )
  const renderOf = (value: unknown): unknown =>
      value && typeof value === 'object' ? Object.getOwnPropertyDescriptor(value, 'render')?.value : undefined,
    ownRender = renderOf(visual),
    inheritedRender = renderOf(inheritedVisual),
    ownScale =
      ownRender && typeof ownRender === 'object' ? Object.getOwnPropertyDescriptor(ownRender, 'scale') : undefined,
    inheritedScale =
      inheritedRender && typeof inheritedRender === 'object'
        ? Object.getOwnPropertyDescriptor(inheritedRender, 'scale')
        : undefined,
    convertedScale = ownScale ?? inheritedScale
  if (convertedScale)
    check(
      Object.hasOwn(convertedScale, 'value') && convertedScale.value === blitScale,
      'converted BLIT_SCALE differs from native source',
    )
  const currentAid = effectiveWord(record, prototype, 'CURRENT_AID')
  if (currentArt && Object.hasOwn(currentArt, 'rawId'))
    check(currentArt.rawId === currentAid, 'converted current ART rawId differs from source')
  const x = effectiveWord(record, prototype, 'OFFSET_X'),
    y = effectiveWord(record, prototype, 'OFFSET_Y')
  const owner: OriginalObjectLightOwner = Object.freeze({
    mapId,
    sourcePath,
    kind,
    type: record.type,
    typeId: record.typeId,
    prototypeId: record.prototype,
    rawObjectId: record.serializedId.raw,
    baseFlags: effectiveWord(record, prototype, 'FLAGS'),
    currentAid,
    blitScale,
    location: location ? (Object.freeze([location[0], location[1]]) as readonly [number, number]) : null,
    offset: Object.freeze([x | 0, y | 0]) as readonly [number, number],
    sourceOrdinal: context?.ordinal ?? sourceOrdinal,
    envelope,
    slots: resolveOriginalObjectLightSlots(envelope),
    overlays: Object.freeze({ envelope: overlayEnvelope, words: resolveOriginalObjectOverlayWords(overlayEnvelope) }),
    converted: Object.freeze({
      ...converted,
      currentArt,
      prototype: convertedPrototype?.ref ?? capturedPrototype?.converted ?? null,
    }),
    join,
  })
  convertedOwnerSources.set(
    owner,
    Object.freeze({
      document: entitySourceDocumentIdentity(document),
      // Compact source witnesses join loader identity only. Full declared PRO
      // documents remain the sole inherited ART provider above.
      prototype: convertedPrototype
        ? entitySourceDocumentIdentity(convertedPrototype.document)
        : (capturedPrototype?.sourceDocumentIdentity ?? null),
    }),
  )
  return owner
}
function makeSector(mapId: string, sector: OriginalSector): OriginalObjectLightSector {
  // Decoder containers are frozen, but detach these compact source-only DTOs
  // rather than retaining their complete SEC object/ground tables.
  const lights = Object.freeze(
    sector.lights.map(row =>
      Object.freeze({
        ...row,
        objectHandle: Object.freeze({ ...row.objectHandle }),
        location: Object.freeze({ ...row.location }),
        offset: Object.freeze({ ...row.offset }),
        color: Object.freeze({ ...row.color }),
        source: Object.freeze({ ...row.source }),
      }),
    ),
  )
  const metadata = sector.metadata
    ? Object.freeze({ ...sector.metadata, sounds: Object.freeze({ ...sector.metadata.sounds }) })
    : null
  return Object.freeze({
    mapId,
    sourceEntry: sector.sourceEntry,
    sourceSha256: sector.sourceSha256,
    runtimeSector: Object.freeze([sector.sector.y, sector.sector.x]) as readonly [number, number],
    lights,
    metadata,
  })
}
function content(
  identityParts: unknown,
  owners: readonly OriginalObjectLightOwner[],
  sectors: readonly OriginalObjectLightSector[],
  arts: LightArtCatalog | null = null,
): OriginalObjectLightContent {
  check(new Set(owners.map(row => row.sourcePath)).size === owners.length, 'duplicate owner sourcePath')
  const byPath = new Map(owners.map(row => [row.sourcePath, row]))
  const result: OriginalObjectLightContent = Object.freeze({
    profile: 'native-object-light-fields-v1',
    version: 1,
    identity: hash(
      JSON.stringify(['native-object-light-fields-v1', 1, identityParts, owners, sectors, arts?.identity ?? null]),
    ),
    owners: Object.freeze([...owners]),
    sectors: Object.freeze([...sectors]),
    summary: Object.freeze({
      owners: owners.length,
      sourceOwners: owners.filter(row => row.kind === 'source').length,
      controlledPrototypes: owners.filter(row => row.kind === 'controlled-prototype').length,
      templates: owners.filter(row => row.kind === 'template').length,
      sectors: sectors.length,
      staticLights: sectors.reduce((sum, sector) => sum + sector.lights.length, 0),
    }),
    owner(sourcePath: string) {
      check(safePath(sourcePath), 'bounded owner sourcePath required')
      return byPath.get(sourcePath) ?? null
    },
    art(aid: number) {
      check(uint(aid) && aid !== 0xffffffff, 'live unsigned light AID required')
      if (aid === 0) {
        const source = arts?.literalZero
        check(source, 'literal zero Tile ART material is unresolved')
        const metadata = source.frames.get('0:0')
        check(metadata, 'literal zero Tile frame is undeclared')
        return Object.freeze({
          ...metadata,
          aid,
          visual: Object.freeze({
            type: 'Tile',
            artIdentityVersion: 1,
            resourcePath: source.resourcePath,
            rawId: 0,
            frame: 0,
            stage: 'North',
            rotation: 0,
            palette: 0,
            variant: 0,
            flipped: false,
            originalFlags: 0,
          }),
        })
      }
      check(arts && aid >>> 28 === 9, 'light ART material is unresolved for AID ' + aid)
      const resolved = resolveOriginalVisualArt(aid, { mes: new Map([['art/light/light.mes', arts.names]]) })
      const source = arts.records.get(resolved.sourceEntry.toLowerCase())
      check(source, 'undeclared light ART source ' + resolved.sourceEntry)
      const presented = applyOriginalVisualArtPresentation(resolved, {
        sourceFlags: source.flags,
        storedRotations: source.storedRotations,
        framesPerRotation: source.numFrames,
        paletteSlots: source.palettes,
        sourceSha256: source.sourceSha256,
      })
      const frame = presented.visual.frame as number,
        rotation = presented.visual.rotation as number
      const metadata = source.frames.get(rotation + ':' + frame)
      check(metadata, 'undeclared light ART frame')
      return Object.freeze({ ...metadata, aid, visual: presented.visual })
    },
  })
  contents.add(result)
  materialCatalogs.set(result, arts)
  return result
}
export function assertOriginalObjectLightContent(value: unknown): asserts value is OriginalObjectLightContent {
  check(
    value && typeof value === 'object' && !types.isProxy(value) && contents.has(value),
    'unminted object light content',
  )
}

function lightArtDeclaration(value: unknown): OriginalObjectLightArtDocument {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain ART declaration required',
  )
  exact(
    value,
    Object.hasOwn(value, 'literalZero') ? ['lightNames', 'records', 'literalZero'] : ['lightNames', 'records'],
  )
  const lightNames = file(value.lightNames, true)
  check(
    /(?:^|\/)art\/light\/light\.mes$/i.test(lightNames.sourceEntry),
    'light names require source art/light/light.mes',
  )
  const record = (row: unknown, zero: boolean): OriginalObjectLightArtRecord => {
    exact(
      row,
      zero ? ['source', 'resourcePath', 'meta', 'stages', 'tileNames'] : ['source', 'resourcePath', 'meta', 'stages'],
    )
    const source = file(row.source, true)
    check(
      (zero ? /(?:^|\/)art\/tile\/[^/]+\.art$/i : /(?:^|\/)art\/light\/[^/]+\.art$/i).test(source.sourceEntry) &&
        safePath(row.resourcePath),
      'invalid light ART source/resource',
    )
    const stages = arrayData(row.stages, 8).map(item => {
      exact(item, ['rotation', 'stage', 'texture'])
      check(uint(item.rotation) && item.rotation < 8, 'physical ART rotation required')
      return Object.freeze({ rotation: item.rotation, stage: file(item.stage), texture: file(item.texture) })
    })
    check(
      stages.length > 0 && new Set(stages.map(row => row.rotation)).size === stages.length,
      'nonempty unique ART rotations required',
    )
    return Object.freeze({
      source,
      resourcePath: row.resourcePath,
      meta: file(row.meta),
      stages: Object.freeze(stages),
    })
  }
  const records = arrayData(value.records, 4096).map(row => record(row, false))
  check(
    new Set(records.map(row => canonicalLightEntry(row.source.sourceEntry).toLowerCase())).size === records.length,
    'duplicate canonical light ART source',
  )
  let literalZero: OriginalObjectLightArtDocument['literalZero']
  if (Object.hasOwn(value, 'literalZero')) {
    const row = record(value.literalZero, true),
      tileNames = file(data(value.literalZero, 'tileNames'), true)
    check(
      /(?:^|\/)art\/tile\/tilename\.mes$/i.test(tileNames.sourceEntry),
      'literal zero names require source art/tile/tilename.mes',
    )
    literalZero = Object.freeze({ ...row, tileNames })
  }
  return Object.freeze({ lightNames, records: Object.freeze(records), ...(literalZero ? { literalZero } : {}) })
}
function canonicalLightEntry(sourceEntry: string): string {
  const match = sourceEntry.match(/(?:^|\/)(art\/light\/[^/]+\.art)$/i)
  check(match, 'invalid source Light ART entry')
  return match[1]!
}
function lightNames(bytes: Buffer): ReadonlyMap<number, string> {
  const result = new Map<number, string>(),
    text = bytes.toString('latin1')
  // Original MES comments/text outside entries do not establish new keys.
  for (const row of text.matchAll(/\{\s*(\d+)\s*\}\s*\{([^}]*)\}/g)) {
    const id = Number(row[1]),
      name = row[2]!
    check(
      uint(id) && id <= 0x1ff && !result.has(id) && /^[A-Za-z0-9 _-]+$/.test(name) && name.trim() === name,
      'invalid or duplicate light MES key/name',
    )
    result.set(id, name)
  }
  check(result.size > 0, 'empty light names MES')
  return result
}
function parseJson(bytes: Buffer, label: string): unknown {
  try {
    return JSON.parse(bytes.toString('utf8'))
  } catch {
    return fail('invalid JSON ' + label)
  }
}
interface MaskPixels {
  readonly width: number
  readonly height: number
  readonly rows: Buffer
}
/** The imported mask contract is the existing deterministic indexed PNG8
 * projection: index0 transparent, original palette RGB, filter0 scanlines.
 * Validate pixels against ART rather than trusting an atlas manifest alone. */
function maskPixels(bytes: Buffer, decoded: DecodedArt): MaskPixels {
  check(
    bytes.length >= 57 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    'indexed mask PNG required',
  )
  let at = 8,
    width = 0,
    height = 0,
    ended = false,
    paletteSeen = false,
    alphaSeen = false
  const compressed: Buffer[] = [],
    palette = decoded.palettes.find(row => row.slot === 0)
  check(palette, 'light mask requires source palette0')
  while (at < bytes.length) {
    check(at + 12 <= bytes.length && !ended, 'invalid mask PNG chunk boundary')
    const length = bytes.readUInt32BE(at),
      end = at + 12 + length,
      name = bytes.toString('ascii', at + 4, at + 8)
    check(
      end <= bytes.length && crc32(bytes.subarray(at + 4, end - 4)) === bytes.readUInt32BE(end - 4),
      'mask PNG chunk checksum differs',
    )
    const data = bytes.subarray(at + 8, end - 4)
    if (name === 'IHDR') {
      check(
        at === 8 &&
          length === 13 &&
          data[8] === 8 &&
          data[9] === 3 &&
          data[10] === 0 &&
          data[11] === 0 &&
          data[12] === 0,
        'unmodified PNG8 header required',
      )
      width = data.readUInt32BE()
      height = data.readUInt32BE(4)
      check(
        width > 0 && height > 0 && width <= 4096 && height <= 4096 && width * height <= 16 * 1024 * 1024,
        'bounded light mask canvas required',
      )
    } else if (name === 'PLTE') {
      check(width && !paletteSeen && length === 768, 'one complete light palette required')
      for (let index = 0; index < 256; index++) {
        const word = palette.words[index]!
        check(
          data[index * 3] === ((word >>> 16) & 255) &&
            data[index * 3 + 1] === ((word >>> 8) & 255) &&
            data[index * 3 + 2] === (word & 255),
          'light palette differs from source ART',
        )
      }
      paletteSeen = true
    } else if (name === 'tRNS') {
      check(
        !alphaSeen && length === 256 && data[0] === 0 && data.subarray(1).every(byte => byte === 255),
        'index0-only light transparency required',
      )
      alphaSeen = true
    } else if (name === 'IDAT') {
      check(width && paletteSeen && alphaSeen, 'mask data precedes metadata')
      compressed.push(data)
    } else if (name === 'IEND') {
      check(length === 0, 'invalid mask PNG end')
      ended = true
    } else fail('unreviewed light mask PNG chunk ' + name)
    at = end
  }
  check(ended && compressed.length > 0, 'incomplete light mask PNG')
  const rows = inflateSync(Buffer.concat(compressed), { maxOutputLength: (width + 1) * height })
  check(rows.length === (width + 1) * height, 'light mask decoded size differs')
  for (let y = 0; y < height; y++) check(rows[y * (width + 1)] === 0, 'filter0 light mask rows required')
  return { width, height, rows }
}
function validateStage(
  document: unknown,
  pixels: MaskPixels,
  frames: readonly ArtFrame[],
  resourcePath: string,
  direction: string,
): void {
  exact(document, ['frames', 'meta'])
  object(document.frames, 'atlas frames required')
  exact(document.meta, ['image', 'size', 'scale'])
  exact(document.meta.size, ['w', 'h'])
  check(
    document.meta.image === 'Sprite.png' &&
      document.meta.scale === '1' &&
      document.meta.size.w === pixels.width &&
      document.meta.size.h === pixels.height,
    'atlas size/image differs',
  )
  check(Reflect.ownKeys(document.frames).length === frames.length, 'complete light frame atlas required')
  for (const frame of frames) {
    const key = resourcePath + '/0/' + direction + '/' + frame.frame,
      row = data(document.frames, key)
    exact(row, ['frame', 'center', 'delta', 'sourceSize', 'trimmed', 'rotated'])
    exact(row.frame, ['x', 'y', 'w', 'h'])
    exact(row.center, ['x', 'y'])
    exact(row.delta, ['x', 'y'])
    exact(row.sourceSize, ['w', 'h'])
    const rectangle = row.frame
    check(
      uint(rectangle.x) &&
        uint(rectangle.y) &&
        rectangle.w === frame.width &&
        rectangle.h === frame.height &&
        rectangle.x + frame.width <= pixels.width &&
        rectangle.y + frame.height <= pixels.height &&
        row.center.x === frame.hotspot.x &&
        row.center.y === frame.hotspot.y &&
        row.delta.x === frame.motion.x &&
        row.delta.y === frame.motion.y &&
        row.sourceSize.w === frame.width &&
        row.sourceSize.h === frame.height &&
        row.trimmed === false &&
        row.rotated === false,
      'light frame geometry differs from source ART',
    )
    for (let y = 0; y < frame.height; y++) {
      const offset = (rectangle.y + y) * (pixels.width + 1) + 1 + rectangle.x
      check(
        pixels.rows
          .subarray(offset, offset + frame.width)
          .equals(frame.indices.subarray(y * frame.width, (y + 1) * frame.width)),
        'light mask pixels differ from source ART',
      )
    }
  }
}
async function loadLightArt(
  declaration: OriginalObjectLightArtDocument,
  read: (ref: OriginalObjectLightFile, maximum?: number) => Promise<Buffer>,
): Promise<LightArtCatalog> {
  const names = lightNames(await read(declaration.lightNames, 4 * 1024 * 1024)),
    records = new Map<string, LightArtSource>()
  const directions = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
  let literalZero: LightArtSource | null = null
  let zeroEntry: string | null = null
  if (declaration.literalZero) {
    const tiles = parseOriginalTileNames(
      await read(declaration.literalZero.tileNames, 4 * 1024 * 1024),
      declaration.literalZero.tileNames.sourceEntry,
    )
    const first = tiles.indoorNonFlippable[0]
    check(first, 'literal zero Tile MES group300 index0 is unavailable')
    // All zero selectors choose the same indoor/nonflippable base and
    // transition.004EAE90 therefore selects that prefix+bse+point0+randoma.
    const stem = first.prefix + 'bse0a'
    zeroEntry = 'art/tile/' + stem + '.art'
    check(
      declaration.literalZero.source.sourceEntry.toLowerCase().endsWith('/' + zeroEntry.toLowerCase()) ||
        declaration.literalZero.source.sourceEntry.toLowerCase() === zeroEntry.toLowerCase(),
      'literal zero Tile source differs from source MES',
    )
    check(
      declaration.literalZero.resourcePath === 'Original/tile/' + stem,
      'literal zero Tile resource differs from source MES',
    )
  }
  for (const row of [...declaration.records, ...(declaration.literalZero ? [declaration.literalZero] : [])]) {
    const zero = row === declaration.literalZero
    const decoded = parseArt(await read(row.source), row.source.sourceEntry, { trailingData: 'preserve' })
    if (zero) {
      const palette = decoded.palettes.find(row => row.slot === 0)
      check(palette, 'literal zero Tile requires source palette0')
      // The native consumer compares the resolved palette color to its color
      // key, whereas this atlas has index0-only transparency. Admit only exact
      // equivalence; do not render an opaque alias of the transparent color.
      const key = palette.words[0]! & 0xffffff
      check(
        decoded.frames.every(frame =>
          frame.indices.every(index => index === 0 || (palette.words[index]! & 0xffffff) !== key),
        ),
        'literal zero Tile repeats its transparent palette color at a used nonzero index',
      )
    }
    check(
      row.stages.length === decoded.storedRotations && row.stages.every((stage, index) => stage.rotation === index),
      'all physical light ART rotations must be declared in order',
    )
    const meta = parseJson(await read(row.meta, 2 * 1024 * 1024), row.meta.path)
    object(meta, 'light atlas metadata required')
    check(
      meta.frameRate === decoded.header.fps &&
        meta.frameCount === decoded.header.framesPerRotation &&
        meta.stageCount === decoded.storedRotations &&
        meta.sourceFlags === decoded.header.flags &&
        meta.imageExtension === 'png' &&
        meta.triggerFrame === decoded.header.actionFrame &&
        meta.animated === Boolean(decoded.header.flags & 2) &&
        Array.isArray(meta.paletteSlots) &&
        meta.paletteSlots.length === decoded.palettes.length &&
        meta.paletteSlots.every((slot, index) => slot === decoded.palettes[index]!.slot),
      'light atlas playback metadata differs from source ART',
    )
    const frames = new Map<string, Readonly<Omit<OriginalObjectLightArt, 'aid' | 'visual'>>>()
    for (const stage of row.stages) {
      const prefix = 'Gfx/2D/' + row.resourcePath + '/0/' + directions[stage.rotation]
      check(
        row.meta.path === 'Gfx/2D/' + row.resourcePath + '/Meta.json' &&
          stage.stage.path === prefix + '/Stage.json' &&
          stage.texture.path === prefix + '/Sprite.png',
        'light atlas path differs from source identity',
      )
      const sourceFrames = decoded.frames.filter(frame => frame.rotation === stage.rotation)
      validateStage(
        parseJson(await read(stage.stage, 2 * 1024 * 1024), stage.stage.path),
        maskPixels(await read(stage.texture), decoded),
        sourceFrames,
        row.resourcePath,
        directions[stage.rotation]!,
      )
      const palette = decoded.palettes.find(row => row.slot === 0)!
      const colors = Uint32Array.from(palette.words, word => word & 0xffffff),
        key = colors[0]!
      for (const frame of sourceFrames) {
        const indices = Uint8Array.from(frame.indices),
          width = frame.width,
          height = frame.height
        const pixel = (x: number, y: number): number | null => {
          check(
            Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < width && y < height,
            'native light pixel is outside the actual frame',
          )
          const color = colors[indices[y * width + x]!]!
          return color === key ? null : color
        }
        frames.set(
          stage.rotation + ':' + frame.frame,
          Object.freeze({
            pixel,
            fps: decoded.header.fps,
            numFrames: decoded.header.framesPerRotation,
            frameOffset: Object.freeze([frame.motion.x, frame.motion.y]) as readonly [number, number],
            hotspot: Object.freeze([frame.hotspot.x, frame.hotspot.y]) as readonly [number, number],
            width: frame.width,
            height: frame.height,
            frame: frame.frame,
            rotation: frame.rotation,
            palette: 0,
            resourcePath: row.resourcePath,
            stagePath: stage.stage.path,
            metaSha256: row.meta.sha256,
            stageSha256: stage.stage.sha256,
            texturePath: stage.texture.path,
            textureSha256: stage.texture.sha256,
            sourceEntry: row.source.sourceEntry,
            sourceSha256: row.source.sha256,
          }),
        )
      }
    }
    // Resolve at least one actual name-table AID to this exact supplier and
    // resource. An arbitrary ART/atlas pair cannot impersonate another mask.
    const canonicalEntry = zero ? zeroEntry! : canonicalLightEntry(row.source.sourceEntry)
    if (!zero) {
      let reachable = false
      for (const id of names.keys())
        for (let side = 0; side < 5; side++) {
          const aid = (0x90000000 | (id << 19) | (side === 0 ? 0 : 1 | ((side - 1) << 7))) >>> 0
          const resolved = resolveOriginalVisualArt(aid, { mes: new Map([['art/light/light.mes', names]]) })
          if (resolved.sourceEntry.toLowerCase() === canonicalEntry.toLowerCase()) {
            check(resolved.resourcePath === row.resourcePath, 'light resource path differs from source MES')
            reachable = true
          }
        }
      check(reachable, 'light ART supplier is not named by source MES')
    }
    const loaded = Object.freeze({
      sourceEntry: row.source.sourceEntry,
      sourceSha256: row.source.sha256,
      resourcePath: row.resourcePath,
      fps: decoded.header.fps,
      numFrames: decoded.header.framesPerRotation,
      flags: decoded.header.flags,
      storedRotations: decoded.storedRotations,
      palettes: Object.freeze(decoded.palettes.map(palette => palette.slot)),
      frames,
    })
    if (zero) literalZero = loaded
    else records.set(canonicalEntry.toLowerCase(), loaded)
  }
  return { identity: hash(JSON.stringify(declaration)), names, records, literalZero }
}

/** Whole-file, hash-pinned local suppliers. Pairing a legacy converted JSON
 * with an explicit raw SEC ordinal is a declared join, not a claim that all
 * historical conversion fields or native ART selectors were reproduced.
 * The exact current converted ART aliases are retained for live host guards. */
export async function loadOriginalObjectLightContent(
  value: unknown,
  reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
): Promise<OriginalObjectLightContent | null> {
  if (value === null || value === undefined) return null
  exact(value, ['format', 'version', 'profile', 'prototypes', 'sectors', 'owners', 'art'])
  check(
    value.format === 'openarcanum-original-object-lights' &&
      value.version === 1 &&
      value.profile === 'native-object-light-fields-v1',
    'invalid catalog identity',
  )
  const prototypes = arrayData(value.prototypes, ORIGINAL_OBJECT_LIGHT_CONTENT_LIMITS.maxPrototypes).map(row => {
    exact(row, ['source', 'converted'])
    return Object.freeze({ source: file(row.source, true), converted: file(row.converted) })
  })
  const artDeclaration = value.art === null ? null : lightArtDeclaration(value.art)
  const sectorDeclarations = arrayData(value.sectors, ORIGINAL_OBJECT_LIGHT_CONTENT_LIMITS.maxSectors).map(row => {
    exact(row, ['mapId', 'source'])
    check(safePath(row.mapId) && !row.mapId.includes('/'), 'invalid sector map identity')
    return Object.freeze({ mapId: row.mapId, source: file(row.source, true) })
  })
  check(
    new Set(sectorDeclarations.map(row => row.mapId + ':' + row.source.sourceEntry.toLowerCase())).size ===
      sectorDeclarations.length,
    'duplicate sector declaration',
  )
  const owners = arrayData(value.owners, ORIGINAL_OBJECT_LIGHT_CONTENT_LIMITS.maxOwners).map(row => {
    exact(row, ['mapId', 'sourcePath', 'kind', 'source', 'converted'])
    check(
      safePath(row.mapId) &&
        !row.mapId.includes('/') &&
        safePath(row.sourcePath) &&
        (row.kind === 'source' || row.kind === 'controlled-prototype' || row.kind === 'template'),
      'invalid owner declaration',
    )
    const input = row.source
    object(input, 'source supplier declaration required')
    let source: OriginalObjectLightSupplier
    if (input.kind === 'prototype') {
      exact(input, ['kind', 'prototypeId'])
      check(
        uint(input.prototypeId) && input.prototypeId > 0 && row.kind !== 'source',
        'prototype source role/ID differs',
      )
      source = Object.freeze({ kind: 'prototype', prototypeId: input.prototypeId })
    } else {
      check(
        row.kind === 'source' && (input.kind === 'mobile' || input.kind === 'static' || input.kind === 'aggregate'),
        'invalid source kind',
      )
      exact(input, input.kind === 'mobile' ? ['kind', 'file'] : ['kind', 'file', 'ordinal'])
      const ref = file(input.file, true)
      if (input.kind === 'mobile') source = Object.freeze({ kind: 'mobile', file: ref })
      else {
        check(
          typeof input.ordinal === 'number' &&
            Number.isSafeInteger(input.ordinal) &&
            input.ordinal >= 0 &&
            input.ordinal < ORIGINAL_OBJECT_LIGHT_CONTENT_LIMITS.maxOwners,
          'bounded source ordinal required',
        )
        source = Object.freeze({ kind: input.kind, file: ref, ordinal: input.ordinal })
      }
    }
    return Object.freeze({
      mapId: row.mapId,
      sourcePath: row.sourcePath,
      kind: row.kind,
      source,
      converted: file(row.converted),
    })
  })
  check(
    owners.length > 0 && prototypes.length > 0 && new Set(owners.map(row => row.sourcePath)).size === owners.length,
    'nonempty unique catalog required',
  )
  const reads = new Map<string, { sha256: string; sourceEntry?: string }>()
  let totalBytes = 0
  const read = async (
    ref: OriginalObjectLightFile,
    maximum = ORIGINAL_OBJECT_LIGHT_CONTENT_LIMITS.maxFileBytes,
  ): Promise<Buffer> => {
    const raw = sourceBytes(await reader.readBytes(ref.path), maximum)
    totalBytes += raw.length
    check(totalBytes <= ORIGINAL_OBJECT_LIGHT_CONTENT_LIMITS.maxSourceBytes, 'catalog source byte budget exceeded')
    check(hash(raw) === ref.sha256, 'source hash differs ' + ref.path)
    const old = reads.get(ref.path),
      entry = 'sourceEntry' in ref ? String(ref.sourceEntry) : undefined
    check(!old || (old.sha256 === ref.sha256 && old.sourceEntry === entry), 'conflicting source supplier alias')
    reads.set(ref.path, { sha256: ref.sha256, sourceEntry: entry })
    return raw
  }
  const parsedPrototypes = new Map<
    number,
    { record: OriginalObjectRecord; ref: OriginalObjectLightFile; document: unknown }
  >()
  for (const ref of prototypes) {
    const record = parseOriginalPrototype(await read(ref.source), ref.source.sourceEntry)
    check(!parsedPrototypes.has(record.prototype), 'duplicate prototype identity')
    parsedPrototypes.set(record.prototype, {
      record,
      ref: ref.converted,
      document: parseJson(
        await read(ref.converted, ORIGINAL_OBJECT_LIGHT_CONTENT_LIMITS.maxJsonBytes),
        ref.converted.path,
      ),
    })
  }
  const result: OriginalObjectLightOwner[] = [],
    sectors: OriginalObjectLightSector[] = [],
    seenSectors = new Set<string>()
  const groups = new Map<string, typeof owners>()
  for (const owner of owners) {
    const key =
      owner.source.kind === 'prototype'
        ? 'PRO:' + owner.source.prototypeId
        : owner.source.kind + ':' + owner.source.file.path
    const rows = groups.get(key) ?? []
    rows.push(owner)
    groups.set(key, rows)
  }
  for (const rows of groups.values()) {
    const first = rows[0]!,
      supplier = first.source
    let records: readonly OriginalObjectRecord[], sector: OriginalSector | undefined
    if (supplier.kind === 'prototype') {
      const prototype = parsedPrototypes.get(supplier.prototypeId)
      check(prototype, 'undeclared prototype owner')
      records = [prototype.record]
    } else {
      const raw = await read(supplier.file)
      if (supplier.kind === 'mobile') records = [parseOriginalMobile(raw, supplier.file.sourceEntry)]
      else if (supplier.kind === 'aggregate')
        records = parseOriginalMobileAggregate(raw, supplier.file.sourceEntry).objects
      else {
        sector = parseOriginalSector(raw, supplier.file.sourceEntry)
        records = sector.objects
        check(sectors.length < ORIGINAL_OBJECT_LIGHT_CONTENT_LIMITS.maxSectors, 'sector count exceeds catalog bound')
        for (const mapId of new Set(rows.map(row => row.mapId))) {
          const declared = sectorDeclarations.find(row => row.mapId === mapId && row.source.path === supplier.file.path)
          check(
            declared &&
              declared.source.sourceEntry === supplier.file.sourceEntry &&
              declared.source.sha256 === supplier.file.sha256,
            'static owner SEC is not declared for this map',
          )
          sectors.push(makeSector(mapId, sector))
          seenSectors.add(mapId + ':' + supplier.file.path)
        }
      }
    }
    const seen = new Set<string>()
    for (const row of rows) {
      const source = row.source
      check(
        source.kind === supplier.kind &&
          (source.kind === 'prototype' ||
            (supplier.kind !== 'prototype' &&
              source.file.sha256 === supplier.file.sha256 &&
              source.file.sourceEntry === supplier.file.sourceEntry)),
        'conflicting grouped supplier',
      )
      const ordinal = source.kind === 'static' || source.kind === 'aggregate' ? source.ordinal : 0
      check(
        source.kind === 'prototype' || !seen.has(row.mapId + ':' + ordinal),
        'source allocation declared twice for a map',
      )
      seen.add(row.mapId + ':' + ordinal)
      const record = records[ordinal]
      check(record, 'source ordinal is outside complete supplier')
      const prototype = parsedPrototypes.get(record.prototype)
      check(prototype, 'owner prototype supplier is absent')
      let document: unknown
      try {
        document = JSON.parse(
          (await read(row.converted, ORIGINAL_OBJECT_LIGHT_CONTENT_LIMITS.maxJsonBytes)).toString('utf8'),
        )
      } catch (error) {
        if (error instanceof OriginalObjectLightContentError) throw error
        return fail('invalid converted owner JSON')
      }
      result.push(
        makeOwner(
          row.mapId,
          row.sourcePath,
          row.kind,
          record,
          prototype.record,
          row.converted,
          document,
          sector ? { sector: sector.sector, ordinal } : undefined,
          'declared-raw-owner-json',
          prototype,
          source.kind === 'aggregate' ? ordinal : null,
        ),
      )
    }
  }
  for (const row of sectorDeclarations)
    if (!seenSectors.has(row.mapId + ':' + row.source.path)) {
      sectors.push(makeSector(row.mapId, parseOriginalSector(await read(row.source), row.source.sourceEntry)))
    }
  parsedPrototypes.clear()
  check(sectors.length <= ORIGINAL_OBJECT_LIGHT_CONTENT_LIMITS.maxSectors, 'sector count exceeds catalog bound')
  check(
    new Set(sectors.map(row => row.mapId + ':' + row.runtimeSector.join(','))).size === sectors.length,
    'two SEC suppliers declare the same runtime sector',
  )
  const arts = artDeclaration ? await loadLightArt(artDeclaration, read) : null
  // Preserve declared order independently of supplier grouping.
  const byPath = new Map(result.map(row => [row.sourcePath, row]))
  const sectorByEntry = new Map(sectors.map(row => [row.mapId + ':' + row.sourceEntry, row]))
  return content(
    { descriptor: { prototypes, sectors: sectorDeclarations, owners } },
    owners.map(row => byPath.get(row.sourcePath)!),
    sectorDeclarations.map(row => sectorByEntry.get(row.mapId + ':' + row.source.sourceEntry)!),
    arts,
  )
}

/** Reuse the already minted, byte-verified GroundSources proof. Only selected
 * projected owners are minted here; complete source-only mobile allocation is
 * not a permission to create a light owner. Controlled PC/templates require
 * their separate explicit source supplier declaration. */
export function captureOriginalObjectLightContent(
  sources: OriginalGroundSources,
  additional: OriginalObjectLightContent | null = null,
): OriginalObjectLightContent {
  assertOriginalGroundSources(sources)
  if (additional) assertOriginalObjectLightContent(additional)
  const owners: OriginalObjectLightOwner[] = []
  for (const map of sources.maps)
    for (const object of map.proof.objects) {
      const context =
        object.census.sector && object.census.ordinal !== null
          ? { sector: object.census.sector, ordinal: object.census.ordinal }
          : undefined
      const witness = sources.prototypeDocument(map.mapId, object.prototype.prototype)
      check(
        witness &&
          witness.prototypeId === object.prototype.prototype &&
          witness.typeId === object.prototype.typeId &&
          witness.converted.path === `Prototypes/${object.prototype.type}/${object.prototype.prototype}.json`,
        'canonical converted PRO witness is unavailable',
      )
      owners.push(
        makeOwner(
          map.mapId,
          object.census.relativePath,
          'source',
          object.record,
          object.prototype,
          { path: object.census.relativePath, sha256: object.census.projectedDocumentSha256 },
          object.projectedDocument,
          context,
          'verified-ground-source',
          undefined,
          object.census.ordinal,
          witness,
        ),
      )
    }
  if (additional) owners.push(...additional.owners)
  return content(
    { groundSourceIdentity: sources.identity, additionalIdentity: additional?.identity ?? null },
    owners,
    additional?.sectors ?? [],
    additional ? materialCatalogs.get(additional)! : null,
  )
}
