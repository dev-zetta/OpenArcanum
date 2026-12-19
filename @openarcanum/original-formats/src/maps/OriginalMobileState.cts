// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import {
  decodeOriginalObjectId,
  encodeOriginalObject,
  parseOriginalPrototype,
  OriginalObjectReader,
  ORIGINAL_OBJECT_SCHEMAS,
  type OriginalObjectRecord,
  type OriginalFieldValue,
  type OriginalSourceSpan,
} from './OriginalObject.cjs'
import { parseOriginalMobileAggregate, type OriginalMobileAggregate } from './OriginalMobileAggregate.cjs'
import {
  readOriginalObjectDifference,
  type OriginalMobileDifference,
  type OriginalMobileDifferences,
  type OriginalObjectDifference,
} from './OriginalObjectDifference.cjs'
import {
  parseOriginalDynamicMobiles,
  parseOriginalMobileDeletions,
  type OriginalDynamicMobiles,
  type OriginalMobileDeletions,
} from './OriginalMobileOverlays.cjs'
import { resolveOriginalNativeEntityFields, type OriginalEntitySource } from './OriginalEntityProjection.cjs'

/** Source-layer admission bounds, not recovered native allocation limits. */
export const ORIGINAL_MOBILE_STATE_LIMITS = Object.freeze({
  maxStageBytes: 64 * 1024 * 1024,
  maxTotalBytes: 256 * 1024 * 1024,
  maxAllocations: 100000,
  maxEvents: 400000,
  maxPrototypes: 10000,
  maxCapturedValues: 4000000,
})
export interface OriginalMobileStateOptions {
  readonly aggregateSource: OriginalEntitySource
  /** Each optional supplier must be explicitly present or declared absent. */
  readonly mobileDifferences: OriginalEntitySource | null
  readonly mobileDeletions: OriginalEntitySource | null
  readonly mapPatch:
    | { readonly status: 'absent' }
    | { readonly status: 'present'; readonly source: OriginalEntitySource }
  readonly dynamicMobiles: OriginalEntitySource | null
  readonly prototypes: ReadonlyMap<number, OriginalObjectRecord>
}
export interface OriginalMobileFieldOrigin {
  readonly stage: 'prototype' | 'aggregate' | 'difference' | 'dynamic'
  readonly sourceEntry: string
  /** Hash of the original full record or difference frame supplying the value. */
  readonly sourceSha256: string
  readonly source: OriginalSourceSpan & { readonly presence?: 0 | 1 }
  /** Requested TYPE's name may differ from this physical prototype slot name. */
  readonly field: string
  readonly ordinal: number | null
}
export interface OriginalMobileStateEvent {
  readonly index: number
  readonly operation: 'allocate' | 'difference' | 'extinct' | 'delete' | 'delete-missing'
  readonly stage: 'aggregate' | 'difference' | 'deletion' | 'dynamic'
  readonly ordinal: number
  readonly guid: string
  readonly allocationIndex: number | null
  readonly epoch: number | null
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly source: OriginalSourceSpan
}
export interface OriginalMobileAllocation {
  /** Creation chronology, independent of each supplier's serialized ordinal. */
  readonly index: number
  /** Per logical GUID, starting at zero; reallocation never revives old fields. */
  readonly epoch: number
  readonly guid: string
  readonly type: string
  readonly typeId: number
  readonly prototype: number
  /** Original immutable full record, never relabelled as effective bytes. */
  readonly record: OriginalObjectRecord
  readonly origin: { readonly stage: 'aggregate' | 'dynamic'; readonly ordinal: number; readonly sourceEntry: string }
  readonly ownFields: Readonly<Record<string, OriginalFieldValue>>
  readonly effectiveFields: Readonly<Record<string, OriginalFieldValue>>
  readonly fieldOrigins: Readonly<Record<string, OriginalMobileFieldOrigin>>
  readonly differences: readonly OriginalMobileDifference[]
  /** Last serialized masks replace earlier masks; effective overrides accumulate. */
  readonly latestDifferenceMasks: OriginalObjectDifference['sections'] | null
  readonly terminal: OriginalMobileStateEvent | null
}
export interface OriginalMobileState {
  readonly format: 'openarcanum-original-mobile-state'
  readonly version: 1
  readonly identity: string
  readonly aggregate: OriginalMobileAggregate
  readonly prototypes: readonly OriginalObjectRecord[]
  readonly stages: {
    readonly mobileDifferences: OriginalMobileDifferences | null
    readonly mobileDeletions: OriginalMobileDeletions | null
    /** A caller's scope declaration, never evidence of VFS absence. */
    readonly mapPatch: { readonly status: 'absent' }
    readonly dynamicMobiles: OriginalDynamicMobiles | null
  }
  readonly allocations: readonly OriginalMobileAllocation[]
  /** Active allocations in creation chronology, not native Find/loaded order. */
  readonly active: readonly OriginalMobileAllocation[]
  readonly events: readonly OriginalMobileStateEvent[]
}

const states = new WeakSet<object>()
const fail = (message: string): never => {
  throw new Error(`Original mobile state: ${message}`)
}
const hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex')
const own = (value: object, key: string) => Object.hasOwn(value, key)
const span = (offset: number, length: number): OriginalSourceSpan => Object.freeze({ offset, length })
const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object
const byteLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!
const byteOffset = Object.getOwnPropertyDescriptor(typedArray, 'byteOffset')!.get!
const backingBuffer = Object.getOwnPropertyDescriptor(typedArray, 'buffer')!.get!
const nativeSlots = Object.freeze(
  ORIGINAL_OBJECT_SCHEMAS.map(schema => Object.freeze(schema.sections.flatMap(section => section.fields))),
)
function freeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}
function data(value: unknown, key: string): unknown {
  if (!value || typeof value !== 'object' || types.isProxy(value)) return fail('expected nonproxy data object')
  const descriptor = Object.getOwnPropertyDescriptor(value, key)
  if (!descriptor || !own(descriptor, 'value')) return fail(`missing own data property ${key}`)
  return descriptor.value
}
interface CapturedSource {
  readonly sourceEntry: string
  readonly bytes: Buffer
}
function captureSource(value: unknown): CapturedSource {
  const sourceEntry = data(value, 'sourceEntry'),
    input = data(value, 'bytes')
  if (typeof sourceEntry !== 'string' || !sourceEntry.length || sourceEntry.length > 1024 || sourceEntry.includes('\0'))
    return fail('invalid source entry')
  if (types.isProxy(input) || !(input instanceof Uint8Array)) return fail('expected nonproxy source bytes')
  const length = byteLength.call(input) as number
  if (length > ORIGINAL_MOBILE_STATE_LIMITS.maxStageBytes) return fail('stage exceeds byte limit')
  const backing = backingBuffer.call(input) as ArrayBuffer,
    offset = byteOffset.call(input) as number
  return { sourceEntry, bytes: Buffer.from(Buffer.from(backing, offset, length)) }
}
/** Copy only bounded JSON-shaped data, without invoking caller accessors. */
function capturePrototypes(input: unknown): OriginalObjectRecord[] {
  if (!input || typeof input !== 'object' || types.isProxy(input) || !(input instanceof Map))
    return fail('prototypes require a nonproxy Map')
  const count = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!.call(input) as number
  if (count > ORIGINAL_MOBILE_STATE_LIMITS.maxPrototypes) return fail('prototype count limit exceeded')
  let remaining = ORIGINAL_MOBILE_STATE_LIMITS.maxCapturedValues
  const path = new Set<object>()
  const copy = (value: unknown, depth = 0): unknown => {
    if (--remaining < 0 || depth > 32) return fail('prototype data limit exceeded')
    if (
      value === null ||
      typeof value === 'string' ||
      typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value))
    )
      return value
    if (!value || typeof value !== 'object' || types.isProxy(value) || path.has(value))
      return fail('prototype must contain acyclic nonproxy data')
    if (!Array.isArray(value) && ![Object.prototype, null].includes(Object.getPrototypeOf(value)))
      return fail('prototype must contain plain data')
    path.add(value)
    const result: Record<string, unknown> | unknown[] = Array.isArray(value) ? [] : {}
    for (const key of Reflect.ownKeys(value)) {
      if (Array.isArray(value) && key === 'length') continue
      if (typeof key !== 'string' || key === '__proto__') return fail('invalid prototype data key')
      const descriptor = Object.getOwnPropertyDescriptor(value, key)!
      if (!own(descriptor, 'value')) return fail('prototype accessors are unsupported')
      Object.defineProperty(result, key, {
        value: copy(descriptor.value, depth + 1),
        enumerable: true,
        configurable: true,
        writable: true,
      })
    }
    path.delete(value)
    return result
  }
  const records: OriginalObjectRecord[] = []
  for (const [id, value] of Map.prototype.entries.call(input) as IterableIterator<[unknown, unknown]>) {
    const record = copy(value) as OriginalObjectRecord
    if (
      !Number.isSafeInteger(id) ||
      (id as number) <= 0 ||
      record.prototype !== id ||
      record.storage !== 'prototype' ||
      record.format !== 'openarcanum-original-object' ||
      record.version !== 119 ||
      !/^[0-9a-f]{64}$/.test(record.sourceSha256)
    )
      return fail('invalid captured prototype identity')
    if (
      typeof record.sourceEntry !== 'string' ||
      !record.sourceEntry.length ||
      record.sourceEntry.length > 1024 ||
      record.sourceEntry.includes('\0')
    )
      return fail('invalid prototype source entry')
    // Reconstruct from retained primitive bytes, never from a cached raw blob.
    // Only a byte-consistent standalone PRO may claim the supplied source hash.
    // Release this buffer before processing the next prototype.
    const bytes = encodeOriginalObject(record)
    if (record.source.offset !== 0 || record.source.length !== bytes.length || hash(bytes) !== record.sourceSha256)
      return fail('prototype bytes disagree with retained source hash/span')
    const canonical = parseOriginalPrototype(bytes, record.sourceEntry)
    resolveOriginalNativeEntityFields(canonical, canonical)
    records.push(canonical)
  }
  return records.sort((a, b) => a.prototype - b.prototype)
}
export function isOriginalMobileState(value: unknown): value is OriginalMobileState {
  return !!value && typeof value === 'object' && states.has(value)
}
export function assertOriginalMobileState(value: unknown): asserts value is OriginalMobileState {
  if (!isOriginalMobileState(value)) fail('expected a prepared mobile state')
}

/** Apply only explicitly supplied source bytes in the native stage order.
 * This is not a VFS selector, object registration, Find/loaded initializer or
 * runtime source proof. Effective views retain separate original byte records.
 */
export function prepareOriginalMobileState(options: OriginalMobileStateOptions): OriginalMobileState {
  const aggregateSource = captureSource(data(options, 'aggregateSource'))
  const captureOptional = (key: string) => {
    const value = data(options, key)
    return value === null ? null : captureSource(value)
  }
  const mdSource = captureOptional('mobileDifferences'),
    desSource = captureOptional('mobileDeletions'),
    dynamicSource = captureOptional('dynamicMobiles')
  const patch = data(options, 'mapPatch'),
    patchStatus = data(patch, 'status')
  if (patchStatus !== 'absent')
    return fail('map.patch is present or unsupported; ordered text patch application is not implemented')
  if (Reflect.ownKeys(patch as object).length !== 1)
    return fail('absent map.patch declaration cannot contain a source or other data')
  const totalBytes = [aggregateSource, mdSource, desSource, dynamicSource].reduce(
    (sum, source) => sum + (source?.bytes.length ?? 0),
    0,
  )
  if (totalBytes > ORIGINAL_MOBILE_STATE_LIMITS.maxTotalBytes) return fail('sources exceed total byte limit')
  const prototypes = capturePrototypes(data(options, 'prototypes')),
    byPrototype = new Map(prototypes.map(record => [record.prototype, record]))
  // Source bundles reopen one logical file per label. Distinct suppliers must
  // not alias that lookup key, including explicitly present empty streams.
  const sourceEntries = new Set<string>()
  for (const source of [aggregateSource, mdSource, desSource, dynamicSource, ...prototypes]) {
    if (!source) continue
    if (sourceEntries.has(source.sourceEntry)) return fail(`duplicate source entry ${source.sourceEntry}`)
    sourceEntries.add(source.sourceEntry)
  }
  // World-local immutable provenance defaults. Most mobile properties inherit:
  // retain one origin object per PRO/type/field rather than one per allocation.
  // The cache dies with preparation; only the shared immutable values survive.
  const inheritedOrigins = new Map<
    OriginalObjectRecord,
    Map<number, Readonly<Record<string, OriginalMobileFieldOrigin>>>
  >()
  const prototypeOrigins = (
    prototype: OriginalObjectRecord,
    typeId: number,
  ): Readonly<Record<string, OriginalMobileFieldOrigin>> => {
    let types = inheritedOrigins.get(prototype)
    if (!types) {
      types = new Map()
      inheritedOrigins.set(prototype, types)
    }
    const previous = types.get(typeId)
    if (previous) return previous
    const origins: Record<string, OriginalMobileFieldOrigin> = {},
      requested = nativeSlots[typeId]!,
      defaults = nativeSlots[prototype.typeId]!
    for (const [index, field] of requested.entries()) {
      const name = defaults[index]!.name,
        source = prototype.fieldSpans[name]
      if (!source) return fail(`missing field provenance ${name}`)
      origins[field.name] = Object.freeze({
        stage: 'prototype',
        sourceEntry: prototype.sourceEntry,
        sourceSha256: prototype.sourceSha256,
        source,
        field: name,
        ordinal: null,
      })
    }
    const result = Object.freeze(origins)
    types.set(typeId, result)
    return result
  }
  const aggregate = parseOriginalMobileAggregate(aggregateSource.bytes, aggregateSource.sourceEntry)
  type MutableAllocation = {
    -readonly [K in keyof OriginalMobileAllocation]: K extends 'differences'
      ? OriginalMobileDifference[]
      : OriginalMobileAllocation[K]
  }
  const allocations: MutableAllocation[] = [],
    active = new Map<string, MutableAllocation>(),
    epochs = new Map<string, number>(),
    events: OriginalMobileStateEvent[] = []
  const event = (
    operation: OriginalMobileStateEvent['operation'],
    stage: OriginalMobileStateEvent['stage'],
    ordinal: number,
    guid: string,
    allocation: MutableAllocation | undefined,
    sourceEntry: string,
    sourceSha256: string,
    source: OriginalSourceSpan,
  ) => {
    if (events.length >= ORIGINAL_MOBILE_STATE_LIMITS.maxEvents) return fail('event limit exceeded')
    const result = Object.freeze({
      index: events.length,
      operation,
      stage,
      ordinal,
      guid,
      allocationIndex: allocation?.index ?? null,
      epoch: allocation?.epoch ?? null,
      sourceEntry,
      sourceSha256,
      source,
    })
    events.push(result)
    return result
  }
  const allocate = (record: OriginalObjectRecord, stage: 'aggregate' | 'dynamic', ordinal: number) => {
    if (allocations.length >= ORIGINAL_MOBILE_STATE_LIMITS.maxAllocations) return fail('allocation limit exceeded')
    if (record.serializedId.kind !== 'guid') return fail('full mobile record requires a GUID')
    const guid = record.serializedId.id
    if (active.has(guid)) return fail(`active GUID collision ${guid}`)
    const prototype = byPrototype.get(record.prototype)
    if (!prototype) return fail(`missing parsed prototype ${record.prototype}`)
    // Validate native physical-slot compatibility before consulting the cache.
    const effectiveFields = resolveOriginalNativeEntityFields(record, prototype),
      defaults = prototypeOrigins(prototype, record.typeId)
    let fieldOrigins = defaults
    if (Object.keys(record.fields).length) {
      const origins = { ...defaults }
      for (const name of Object.keys(record.fields)) {
        const source = record.fieldSpans[name]
        if (!source) return fail(`missing field provenance ${name}`)
        origins[name] = {
          stage,
          sourceEntry: record.sourceEntry,
          sourceSha256: record.sourceSha256,
          source,
          field: name,
          ordinal,
        }
      }
      fieldOrigins = origins
    }
    const epoch = (epochs.get(guid) ?? -1) + 1
    epochs.set(guid, epoch)
    const allocation: MutableAllocation = {
      index: allocations.length,
      epoch,
      guid,
      type: record.type,
      typeId: record.typeId,
      prototype: record.prototype,
      record,
      origin: { stage, ordinal, sourceEntry: record.sourceEntry },
      ownFields: { ...record.fields },
      effectiveFields,
      fieldOrigins,
      differences: [],
      latestDifferenceMasks: null,
      terminal: null,
    }
    allocations.push(allocation)
    active.set(guid, allocation)
    event('allocate', stage, ordinal, guid, allocation, record.sourceEntry, record.sourceSha256, record.source)
  }
  aggregate.objects.forEach(record => allocate(record, 'aggregate', record.ordinal))

  let mobileDifferences: OriginalMobileDifferences | null = null
  if (mdSource) {
    const reader = new OriginalObjectReader(mdSource.bytes, mdSource.sourceEntry),
      records: OriginalMobileDifference[] = []
    while (reader.offset < reader.end) {
      if (records.length >= 100000) return reader.fail('Mobile differences exceed record limit')
      const offset = reader.offset,
        targetId = decodeOriginalObjectId(reader.take(24))
      if (targetId.kind !== 'guid') return reader.fail('Mobile difference target requires a GUID')
      const allocation = active.get(targetId.id)
      if (!allocation) return reader.fail(`Mobile difference target is absent: ${targetId.id}`)
      const difference = readOriginalObjectDifference(reader, allocation.typeId)
      if (difference.serializedId.kind !== 'guid' || difference.serializedId.id !== targetId.id)
        return reader.fail('Difference inner GUID does not match its current target')
      const row: OriginalMobileDifference = Object.freeze({
        ordinal: records.length,
        targetId,
        source: span(offset, reader.offset - offset),
        sourceSha256: hash(reader.bytes.subarray(offset, reader.offset)),
        difference,
      })
      records.push(row)
      allocation.ownFields = { ...allocation.ownFields, ...difference.fields }
      allocation.effectiveFields = { ...allocation.effectiveFields, ...difference.fields }
      const origins = { ...allocation.fieldOrigins }
      for (const name of Object.keys(difference.fields))
        origins[name] = {
          stage: 'difference',
          sourceEntry: difference.sourceEntry,
          sourceSha256: difference.sourceSha256,
          source: difference.fieldSpans[name]!,
          field: name,
          ordinal: row.ordinal,
        }
      // This array is private until the complete state is frozen. Appending
      // preserves exact stream lineage without copying all earlier rows for
      // every repeated update of the same allocation.
      allocation.fieldOrigins = origins
      allocation.differences.push(row)
      allocation.latestDifferenceMasks = difference.sections
      event(
        'difference',
        'difference',
        row.ordinal,
        allocation.guid,
        allocation,
        mdSource.sourceEntry,
        row.sourceSha256,
        row.source,
      )
      const flags = allocation.effectiveFields.FLAGS
      if (typeof flags !== 'number' || !Number.isInteger(flags)) return reader.fail('Resolved FLAGS is not an integer')
      if (flags & 0x800000) {
        allocation.terminal = event(
          'extinct',
          'difference',
          row.ordinal,
          allocation.guid,
          allocation,
          mdSource.sourceEntry,
          row.sourceSha256,
          row.source,
        )
        active.delete(allocation.guid)
      }
    }
    mobileDifferences = Object.freeze({
      format: 'openarcanum-original-mobile-differences',
      version: 1,
      sourceEntry: mdSource.sourceEntry,
      sourceSha256: hash(mdSource.bytes),
      source: span(0, mdSource.bytes.length),
      records: Object.freeze(records),
    })
  }
  const mobileDeletions = desSource ? parseOriginalMobileDeletions(desSource.bytes, desSource.sourceEntry) : null
  if (mobileDeletions)
    for (const row of mobileDeletions.records) {
      if (row.id.kind !== 'guid')
        return fail(
          `mobile.des ${mobileDeletions.sourceEntry}@${row.source.offset}: unsupported ${row.id.kind} target; complete native resolver universe is unavailable`,
        )
      const allocation = active.get(row.id.id)
      const terminal = event(
        allocation ? 'delete' : 'delete-missing',
        'deletion',
        row.ordinal,
        row.id.id,
        allocation,
        mobileDeletions.sourceEntry,
        row.sourceSha256,
        row.source,
      )
      if (allocation) {
        allocation.terminal = terminal
        active.delete(row.id.id)
      }
    }
  // map.patch's explicit absent declaration is checked above. Never skip bytes.
  const dynamicMobiles = dynamicSource
    ? parseOriginalDynamicMobiles(dynamicSource.bytes, dynamicSource.sourceEntry)
    : null
  dynamicMobiles?.objects.forEach(record => allocate(record, 'dynamic', record.ordinal))
  const stages = { mobileDifferences, mobileDeletions, mapPatch: { status: 'absent' as const }, dynamicMobiles }
  const identity = hash(
    JSON.stringify({
      format: 'openarcanum-original-mobile-state',
      version: 1,
      aggregate: [aggregate.sourceEntry, aggregate.sourceSha256],
      mobileDifferences: mobileDifferences && [mobileDifferences.sourceEntry, mobileDifferences.sourceSha256],
      mobileDeletions: mobileDeletions && [mobileDeletions.sourceEntry, mobileDeletions.sourceSha256],
      mapPatch: 'declared-absent',
      dynamicMobiles: dynamicMobiles && [dynamicMobiles.sourceEntry, dynamicMobiles.sourceSha256],
      prototypes: prototypes.map(record => [record.prototype, record.typeId, record.sourceEntry, record.sourceSha256]),
    }),
  )
  const result: OriginalMobileState = freeze({
    format: 'openarcanum-original-mobile-state',
    version: 1,
    identity,
    aggregate,
    prototypes,
    stages,
    allocations,
    active: allocations.filter(allocation => allocation.terminal === null),
    events,
  })
  states.add(result)
  return result
}
