// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { ORIGINAL_OBJECT_SCHEMAS, parseOriginalPrototype, type OriginalObjectRecord } from './OriginalObject.cjs'
import { originalMobileAggregateBasename, type OriginalMobileAggregate } from './OriginalMobileAggregate.cjs'
import { parseOriginalSector, type OriginalSector } from './OriginalSector.cjs'
import {
  areOriginalNativePrototypeTypesCompatible,
  originalAggregateMobileCensus,
  originalEntityId,
  originalEntityLocation,
  parseOriginalAggregateMobileCensus,
  planOriginalEntityRegion,
  prepareOriginalEntityRegionFromCensus,
  resolveOriginalNativeEntityFields,
  type OriginalArtResolver,
  type OriginalEntityProjection,
  type OriginalEntityRegion,
  type OriginalEntitySource,
  type ReviewedUnlistedOriginalItem,
} from './OriginalEntityProjection.cjs'
import {
  ORIGINAL_GROUND_CENSUS_LIMITS,
  type OriginalGroundCensusObject,
  type OriginalGroundCensusPrototype,
  type OriginalGroundCensusSector,
  type OriginalGroundCensusSource,
  type VerifiedOriginalGroundObject,
} from './OriginalGroundCensus.cjs'

export interface OriginalNativeGroundRecord {
  readonly ordinal: number
  readonly sourceSha256: string
  readonly source: { readonly offset: number; readonly length: number }
  readonly guid: string
  readonly typeId: number
  readonly prototypeId: number
}
/** The source stream is distinct from the later Find-list and loaded tile lists. */
export interface OriginalNativeGroundCensus {
  readonly format: 'openarcanum-original-ground-census'
  readonly version: 2
  readonly sourceProfile: 'native-mobile-aggregate-v1'
  readonly ordering: 'source-record-census-only'
  readonly mapName: string
  readonly sourceMapDirectory: string
  readonly loadedSectorRegion: OriginalEntityRegion
  readonly sectors: readonly OriginalGroundCensusSector[]
  readonly mobileAggregate: OriginalGroundCensusSource & {
    readonly header: OriginalMobileAggregate['header']
    readonly recordCount: number
  }
  /** Every serialized instance, including unselected, held and excluded objects. */
  readonly mobileRecords: readonly OriginalNativeGroundRecord[]
  readonly prototypes: readonly OriginalGroundCensusPrototype[]
  readonly reviewedUnlistedItems: readonly ReviewedUnlistedOriginalItem[]
  readonly objects: readonly OriginalGroundCensusObject[]
}
export interface PrepareOriginalNativeGroundCensusOptions {
  readonly mapName: string
  readonly sourceMapDirectory: string
  readonly loadedSectorRegion: OriginalEntityRegion
  readonly sectors: readonly OriginalSector[]
  readonly mobileAggregate: OriginalMobileAggregate
  readonly prototypes: ReadonlyMap<number, OriginalObjectRecord>
  readonly projectedEntities: readonly OriginalEntityProjection[]
  readonly reviewedUnlistedItems?: readonly ReviewedUnlistedOriginalItem[]
}
export interface OriginalNativeGroundCensusSourceBundle {
  readonly sectorSources: readonly OriginalEntitySource[]
  readonly aggregateSource: OriginalEntitySource
  readonly prototypeSources: readonly OriginalEntitySource[]
  readonly resolveArt: OriginalArtResolver
  readonly projectedDocuments: ReadonlyMap<string, unknown>
}
declare const proofBrand: unique symbol
export interface OriginalNativeGroundCensusProof {
  readonly [proofBrand]: true
  readonly identity: string
  readonly census: OriginalNativeGroundCensus
  readonly objects: readonly VerifiedOriginalGroundObject[]
  /** Immutable source facts, including dormant instances. These are not live entities. */
  readonly mobileAggregate: OriginalMobileAggregate
  readonly prototypeRecords: readonly OriginalObjectRecord[]
}
export class OriginalNativeGroundCensusError extends Error {
  constructor(detail: string) {
    super(`Original native ground census: ${detail}`)
    this.name = 'OriginalNativeGroundCensusError'
  }
}
const limits = ORIGINAL_GROUND_CENSUS_LIMITS
const proofs = new WeakSet<object>(),
  lookups = new WeakMap<object, ReadonlyMap<string, VerifiedOriginalGroundObject>>()
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
function fail(detail: string): never {
  throw new OriginalNativeGroundCensusError(detail)
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const integer = (value: unknown, minimum = 0, maximum = 0xffffffff): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum && value <= maximum
const digest = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const safePath = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => part && part.trim() === part && part !== '.' && part !== '..')
const guid = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/.test(value) &&
  value !== '00000000-0000-0000-0000-000000000000'
const plain = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !types.isProxy(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
function exact(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  check(
    plain(value) &&
      Reflect.ownKeys(value).length === keys.length &&
      keys.every(key => {
        const descriptor = Object.getOwnPropertyDescriptor(value, key)
        return descriptor && Object.hasOwn(descriptor, 'value')
      }),
    'exact plain data fields required',
  )
}
function array(value: unknown, maximum: number): unknown[] {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      Array.isArray(value) &&
      Object.getPrototypeOf(value) === Array.prototype &&
      value.length <= maximum,
    'bounded plain array required',
  )
  check(Reflect.ownKeys(value).length === value.length + 1, 'dense data array required')
  for (let index = 0; index < value.length; index++)
    check(
      Object.hasOwn(Object.getOwnPropertyDescriptor(value, String(index)) ?? {}, 'value'),
      'dense data array required',
    )
  return value
}
function entries<K, V>(value: ReadonlyMap<K, V>, maximum: number): [K, V][] {
  check(value && typeof value === 'object' && !types.isProxy(value), 'bounded source Map required')
  let count: unknown
  try {
    count = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!.call(value)
  } catch {
    return fail('bounded source Map required')
  }
  check(integer(count, 0, maximum), 'source Map exceeds bound')
  return [...Map.prototype.entries.call(value)] as [K, V][]
}
function freeze<T>(value: T, seen = new WeakSet<object>()): T {
  if (value && typeof value === 'object' && !seen.has(value)) {
    seen.add(value)
    for (const child of Object.values(value)) freeze(child, seen)
    Object.freeze(value)
  }
  return value
}
function canonical(value: unknown, maximum: number = limits.maxJsonBytes): string {
  let nodes = 0
  const visit = (node: unknown, depth: number): unknown => {
    check(++nodes <= 1000000 && depth <= 64, 'JSON structure exceeds bound')
    if (node === null || typeof node === 'boolean') return node
    if (typeof node === 'number') {
      check(Number.isFinite(node), 'finite JSON numbers required')
      return node
    }
    if (typeof node === 'string') {
      check(node.length <= maximum, 'JSON string exceeds bound')
      return node
    }
    check(!node || typeof node !== 'object' || !types.isProxy(node), 'JSON proxies are unsupported')
    if (Array.isArray(node)) return array(node, 1000000).map(child => visit(child, depth + 1))
    check(plain(node), 'plain JSON data required')
    const keys = Reflect.ownKeys(node)
    check(keys.length <= 100000 && keys.every(key => typeof key === 'string'), 'bounded string JSON keys required')
    const result: Record<string, unknown> = Object.create(null)
    for (const key of (keys as string[]).sort(compare)) {
      const descriptor = Object.getOwnPropertyDescriptor(node, key)
      check(descriptor && Object.hasOwn(descriptor, 'value'), 'JSON accessors are unsupported')
      result[key] = visit(descriptor.value, depth + 1)
    }
    return result
  }
  const result = JSON.stringify(visit(value, 0))
  check(Buffer.byteLength(result) <= maximum, 'JSON document exceeds byte bound')
  return result
}
const documentHash = (value: unknown) => hash(canonical(value, limits.maxDocumentBytes))
function source(value: unknown): OriginalGroundCensusSource {
  exact(value, ['sourceEntry', 'sha256', 'byteLength'])
  check(
    safePath(value.sourceEntry) && digest(value.sha256) && integer(value.byteLength, 1, limits.maxSourceBytes),
    'invalid source reference',
  )
  return { sourceEntry: value.sourceEntry, sha256: value.sha256, byteLength: value.byteLength }
}
function coordinates(value: unknown): { x: number; y: number } {
  exact(value, ['x', 'y'])
  check(integer(value.x, 0, 0x3ffffff) && integer(value.y, 0, 0x3ffffff), 'invalid original sector coordinates')
  return { x: value.x, y: value.y }
}
function span(value: unknown): { offset: number; length: number } {
  exact(value, ['offset', 'length'])
  check(integer(value.offset) && integer(value.length, 1), 'invalid source span')
  return { offset: value.offset, length: value.length }
}
function unique(values: readonly (string | number)[], detail: string): void {
  check(new Set(values).size === values.length, detail)
}

/** Structural data only. Full source reprojection is required to mint a proof. */
export function readOriginalNativeGroundCensus(input: unknown): OriginalNativeGroundCensus {
  check(!input || typeof input !== 'object' || !types.isProxy(input), 'descriptor proxies are unsupported')
  if (typeof input === 'string' || input instanceof Uint8Array) {
    check(Buffer.byteLength(input) <= limits.maxJsonBytes, 'descriptor exceeds byte bound')
    try {
      input = JSON.parse(typeof input === 'string' ? input : new TextDecoder('utf-8', { fatal: true }).decode(input))
    } catch {
      return fail('invalid descriptor JSON')
    }
  }
  // Detach before inspecting values; canonicalization never runs getters/toJSON.
  input = JSON.parse(canonical(input))
  exact(input, [
    'format',
    'version',
    'sourceProfile',
    'ordering',
    'mapName',
    'sourceMapDirectory',
    'loadedSectorRegion',
    'sectors',
    'mobileAggregate',
    'mobileRecords',
    'prototypes',
    'reviewedUnlistedItems',
    'objects',
  ])
  check(
    input.format === 'openarcanum-original-ground-census' &&
      input.version === 2 &&
      input.sourceProfile === 'native-mobile-aggregate-v1' &&
      input.ordering === 'source-record-census-only',
    'invalid native descriptor identity',
  )
  check(
    typeof input.mapName === 'string' &&
      input.mapName.length <= 255 &&
      safePath(input.mapName) &&
      !input.mapName.includes('/'),
    'invalid original map name',
  )
  const mapName = input.mapName
  check(
    typeof input.sourceMapDirectory === 'string' &&
      input.sourceMapDirectory.endsWith(`/maps/${mapName}/`) &&
      safePath(input.sourceMapDirectory.slice(0, -1)),
    'invalid original map directory',
  )
  const directory = input.sourceMapDirectory
  exact(input.loadedSectorRegion, ['x', 'y', 'width', 'height'])
  const region = input.loadedSectorRegion
  check(
    integer(region.x, 0, 0x3ffffff) &&
      integer(region.y, 0, 0x3ffffff) &&
      integer(region.width, 1, 4096) &&
      integer(region.height, 1, 4096) &&
      region.x + region.width <= 0x4000000 &&
      region.y + region.height <= 0x4000000 &&
      region.width * region.height <= limits.maxSectors,
    'invalid loaded sector rectangle',
  )
  const loadedSectorRegion = { x: region.x, y: region.y, width: region.width, height: region.height }
  const sectors = array(input.sectors, limits.maxSectors).map(value => {
    exact(value, ['sourceEntry', 'sha256', 'byteLength', 'sector', 'footerCount'])
    const ref = source({ sourceEntry: value.sourceEntry, sha256: value.sha256, byteLength: value.byteLength }),
      sector = coordinates(value.sector)
    check(
      ref.sourceEntry.startsWith(directory) &&
        !ref.sourceEntry.slice(directory.length).includes('/') &&
        /\.sec$/i.test(ref.sourceEntry) &&
        integer(value.footerCount, 0, 65536) &&
        sector.y >= loadedSectorRegion.x &&
        sector.x >= loadedSectorRegion.y &&
        sector.y < loadedSectorRegion.x + loadedSectorRegion.width &&
        sector.x < loadedSectorRegion.y + loadedSectorRegion.height,
      'invalid complete SEC census',
    )
    return { ...ref, sector, footerCount: value.footerCount }
  })
  check(sectors.length === region.width * region.height, 'incomplete SEC rectangle')
  unique(
    sectors.map(row => row.sourceEntry),
    'duplicate SEC source',
  )
  unique(
    sectors.map(row => `${row.sector.x},${row.sector.y}`),
    'duplicate SEC coordinates',
  )
  exact(input.mobileAggregate, ['sourceEntry', 'sha256', 'byteLength', 'header', 'recordCount'])
  const aggregateRef = source({
    sourceEntry: input.mobileAggregate.sourceEntry,
    sha256: input.mobileAggregate.sha256,
    byteLength: input.mobileAggregate.byteLength,
  })
  check(
    aggregateRef.sourceEntry.endsWith(`/maps/${originalMobileAggregateBasename(mapName)}`) &&
      integer(aggregateRef.byteLength, 16, 64 * 1024 * 1024) &&
      integer(input.mobileAggregate.recordCount, 0, limits.maxMobiles),
    'invalid aggregate source identity or size',
  )
  exact(input.mobileAggregate.header, ['bytes', 'source'])
  const header = input.mobileAggregate.header,
    headerSpan = span(header.source)
  check(
    typeof header.bytes === 'string' &&
      /^[a-f0-9]{32}$/.test(header.bytes) &&
      headerSpan.offset === 0 &&
      headerSpan.length === 16,
    'invalid opaque aggregate header',
  )
  const mobileAggregate = {
    ...aggregateRef,
    header: { bytes: header.bytes, source: headerSpan },
    recordCount: input.mobileAggregate.recordCount,
  }
  let cursor = 16
  const mobileRecords = array(input.mobileRecords, limits.maxMobiles).map((value, ordinal) => {
    exact(value, ['ordinal', 'sourceSha256', 'source', 'guid', 'typeId', 'prototypeId'])
    const sourceSpan = span(value.source)
    check(
      value.ordinal === ordinal &&
        digest(value.sourceSha256) &&
        guid(value.guid) &&
        integer(value.typeId, 0, 17) &&
        integer(value.prototypeId, 1) &&
        sourceSpan.offset === cursor &&
        cursor + sourceSpan.length <= aggregateRef.byteLength,
      'invalid contiguous native record inventory',
    )
    cursor += sourceSpan.length
    return {
      ordinal,
      sourceSha256: value.sourceSha256,
      source: sourceSpan,
      guid: value.guid,
      typeId: value.typeId,
      prototypeId: value.prototypeId,
    }
  })
  check(
    mobileRecords.length === mobileAggregate.recordCount && cursor === aggregateRef.byteLength,
    'incomplete aggregate record inventory',
  )
  unique(
    mobileRecords.map(row => row.guid),
    'duplicate native mobile GUID',
  )
  const prototypes = array(input.prototypes, limits.maxPrototypes).map(value => {
    exact(value, ['sourceEntry', 'sha256', 'byteLength', 'prototypeId', 'typeId'])
    const ref = source({ sourceEntry: value.sourceEntry, sha256: value.sha256, byteLength: value.byteLength })
    check(
      /\.pro$/i.test(ref.sourceEntry) && integer(value.prototypeId, 1) && integer(value.typeId, 0, 17),
      'invalid prototype reference',
    )
    return { ...ref, prototypeId: value.prototypeId, typeId: value.typeId }
  })
  unique(
    prototypes.map(row => row.sourceEntry),
    'duplicate PRO source',
  )
  unique(
    prototypes.map(row => row.prototypeId),
    'duplicate prototype identity',
  )
  const prototypeById = new Map(prototypes.map(row => [row.prototypeId, row]))
  const compatiblePrototype = (typeId: number, prototypeId: number) => {
    const prototype = prototypeById.get(prototypeId)
    return !!prototype && areOriginalNativePrototypeTypesCompatible(typeId, prototype.typeId)
  }
  for (const row of mobileRecords)
    check(
      compatiblePrototype(row.typeId, row.prototypeId),
      'native record prototype dependency is absent or incompatible',
    )
  const reviewedUnlistedItems = array(input.reviewedUnlistedItems, 4096).map(value => {
    exact(value, ['itemId', 'ownerId', 'sourceSha256'])
    check(guid(value.itemId) && guid(value.ownerId) && digest(value.sourceSha256), 'invalid reviewed unlisted source')
    return { itemId: value.itemId, ownerId: value.ownerId, sourceSha256: value.sourceSha256 }
  })
  unique(
    reviewedUnlistedItems.map(row => row.itemId),
    'duplicate reviewed unlisted item',
  )
  const sectorByEntry = new Map(sectors.map(row => [row.sourceEntry, row])),
    staticOrdinals = new Map(sectors.map(row => [row.sourceEntry, new Set<number>()])),
    nativeOrdinals = new Set<number>()
  const objects = array(input.objects, limits.maxObjects).map<OriginalGroundCensusObject>(value => {
    exact(value, [
      'storage',
      'sourceEntry',
      'sourceSha256',
      'source',
      'sector',
      'ordinal',
      'typeOrdinal',
      'type',
      'typeId',
      'prototypeId',
      'relativePath',
      'nonSpatialInventory',
      'projectedDocumentSha256',
    ])
    const sourceSpan = span(value.source)
    check(
      (value.storage === 'static' || value.storage === 'mobile') &&
        safePath(value.sourceEntry) &&
        digest(value.sourceSha256) &&
        integer(value.typeId, 0, 17) &&
        value.type === ORIGINAL_OBJECT_SCHEMAS[value.typeId]?.name &&
        integer(value.prototypeId, 1) &&
        compatiblePrototype(value.typeId, value.prototypeId) &&
        safePath(value.relativePath) &&
        value.relativePath.startsWith(`${mapName}/Sector/`) &&
        value.relativePath.endsWith('.json') &&
        typeof value.nonSpatialInventory === 'boolean' &&
        digest(value.projectedDocumentSha256),
      'invalid projected native object',
    )
    const sector = value.sector === null ? null : coordinates(value.sector)
    if (value.storage === 'static') {
      const ref = sectorByEntry.get(value.sourceEntry),
        ordinals = staticOrdinals.get(value.sourceEntry)
      check(
        ref &&
          ordinals &&
          sector &&
          integer(value.ordinal, 0, ref.footerCount - 1) &&
          !ordinals.has(value.ordinal) &&
          integer(value.typeOrdinal, 0, 65535) &&
          !value.nonSpatialInventory &&
          sourceSpan.offset + sourceSpan.length <= ref.byteLength &&
          sector.x === ref.sector.x &&
          sector.y === ref.sector.y,
        'invalid complete SEC object ordinal',
      )
      ordinals.add(value.ordinal)
    } else {
      check(
        sector === null &&
          value.typeOrdinal === null &&
          integer(value.ordinal, 0, mobileRecords.length - 1) &&
          !nativeOrdinals.has(value.ordinal),
        'invalid native object ordinal',
      )
      const record = mobileRecords[value.ordinal]
      check(
        value.sourceEntry === mobileAggregate.sourceEntry &&
          value.sourceSha256 === record?.sourceSha256 &&
          sourceSpan.offset === record.source.offset &&
          sourceSpan.length === record.source.length &&
          value.typeId === record.typeId &&
          value.prototypeId === record.prototypeId,
        'projected native object differs from stream record',
      )
      nativeOrdinals.add(value.ordinal)
    }
    return {
      storage: value.storage,
      sourceEntry: value.sourceEntry,
      sourceSha256: value.sourceSha256,
      source: sourceSpan,
      sector,
      ordinal: value.ordinal as number,
      typeOrdinal: value.typeOrdinal as number | null,
      type: value.type as string,
      typeId: value.typeId,
      prototypeId: value.prototypeId,
      relativePath: value.relativePath,
      nonSpatialInventory: value.nonSpatialInventory,
      projectedDocumentSha256: value.projectedDocumentSha256,
    }
  })
  unique(
    objects.map(row => row.relativePath),
    'duplicate projected path',
  )
  for (const ref of sectors)
    check(staticOrdinals.get(ref.sourceEntry)!.size === ref.footerCount, 'SEC object census omits an ordinal')
  return freeze({
    format: 'openarcanum-original-ground-census',
    version: 2,
    sourceProfile: 'native-mobile-aggregate-v1',
    ordering: 'source-record-census-only',
    mapName,
    sourceMapDirectory: directory,
    loadedSectorRegion,
    sectors,
    mobileAggregate,
    mobileRecords,
    prototypes,
    reviewedUnlistedItems,
    objects,
  })
}

/** Candidate metadata from parsed sources; verification below reparses bytes. */
export function prepareOriginalNativeGroundCensus(
  options: PrepareOriginalNativeGroundCensusOptions,
): OriginalNativeGroundCensus {
  const aggregate = options.mobileAggregate,
    sectors = array(options.sectors, limits.maxSectors) as unknown as OriginalSector[],
    prototypeMap = new Map(entries(options.prototypes, limits.maxPrototypes)),
    projected = array(options.projectedEntities, limits.maxObjects) as unknown as OriginalEntityProjection[]
  check(
    aggregate.source.offset === 0 &&
      aggregate.source.length >= 16 &&
      aggregate.header.source.offset === 0 &&
      aggregate.header.source.length === 16,
    'complete aggregate source required',
  )
  const plan = planOriginalEntityRegion({
    mapName: options.mapName,
    loadedSectorRegion: options.loadedSectorRegion,
    census: originalAggregateMobileCensus(aggregate),
    prototypes: prototypeMap,
    includeNonSpatialInventory: true,
    reviewedUnlistedItems: options.reviewedUnlistedItems,
  })
  const byPath = new Map(projected.map(row => [row.relativePath, row])),
    rows: OriginalGroundCensusObject[] = [],
    used = new Set<number>(),
    nonSpatial = new Set(plan.nonSpatialEntities)
  check(byPath.size === projected.length, 'duplicate projected path')
  const add = (
    record: OriginalObjectRecord,
    context: { sector: { x: number; y: number }; ordinal: number; typeOrdinal: number } | null,
    ordinal: number,
    nonSpatialInventory: boolean,
  ) => {
    const prototype = prototypeMap.get(record.prototype)
    check(prototype, 'missing source prototype')
    const location = originalEntityLocation(resolveOriginalNativeEntityFields(record, prototype), context ?? undefined),
      id = originalEntityId(record, options.mapName, context ?? undefined)
    check(location, 'projected object lacks source LOCATION')
    const relativePath = `${options.mapName}/Sector/${Math.floor(location[0] / 64)}/${Math.floor(location[1] / 64)}/${record.type}/${id}.json`,
      projected = byPath.get(relativePath)
    check(
      projected &&
        projected.id === id &&
        projected.document.Base?.type === record.type &&
        projected.document.Base?.prototype === record.prototype,
      'projected native identity differs',
    )
    check(
      projected.provenance.storage === record.storage &&
        projected.provenance.sourceEntry === record.sourceEntry &&
        projected.provenance.sourceSha256 === record.sourceSha256 &&
        canonical(projected.provenance.source) === canonical(record.source),
      'projected source provenance differs',
    )
    byPath.delete(relativePath)
    used.add(record.prototype)
    rows.push({
      storage: context ? 'static' : 'mobile',
      sourceEntry: record.sourceEntry,
      sourceSha256: record.sourceSha256,
      source: { ...record.source },
      sector: context ? { ...context.sector } : null,
      ordinal,
      typeOrdinal: context?.typeOrdinal ?? null,
      type: record.type,
      typeId: record.typeId,
      prototypeId: record.prototype,
      relativePath,
      nonSpatialInventory,
      projectedDocumentSha256: documentHash(projected.document),
    })
  }
  for (const sector of sectors) {
    check(sector.objects.length === sector.footerCount, 'parsed SEC footer differs')
    sector.objects.forEach((record, ordinal) => {
      check(
        record.storage === 'static' && record.sourceEntry === sector.sourceEntry && record.ordinal === ordinal,
        'parsed SEC ordinal differs',
      )
      add(record, { sector: sector.sector, ordinal, typeOrdinal: record.typeOrdinal }, ordinal, false)
    })
  }
  const ordinals = new Map(aggregate.objects.map(record => [record, record.ordinal]))
  for (const row of plan.selected) {
    const ordinal = ordinals.get(row.record as OriginalMobileAggregate['objects'][number])
    check(ordinal !== undefined, 'selected object is absent from original aggregate')
    add(row.record, null, ordinal, nonSpatial.has(row.relativePath!))
  }
  check(byPath.size === 0, 'projected objects exceed complete selected source census')
  for (const row of aggregate.objects) used.add(row.prototype)
  return readOriginalNativeGroundCensus({
    format: 'openarcanum-original-ground-census',
    version: 2,
    sourceProfile: 'native-mobile-aggregate-v1',
    ordering: 'source-record-census-only',
    mapName: options.mapName,
    sourceMapDirectory: options.sourceMapDirectory,
    loadedSectorRegion: { ...options.loadedSectorRegion },
    sectors: sectors
      .map(row => ({
        sourceEntry: row.sourceEntry,
        sha256: row.sourceSha256,
        byteLength: row.source.length,
        sector: { ...row.sector },
        footerCount: row.footerCount,
      }))
      .sort((a, b) => compare(a.sourceEntry, b.sourceEntry)),
    mobileAggregate: {
      sourceEntry: aggregate.sourceEntry,
      sha256: aggregate.sourceSha256,
      byteLength: aggregate.source.length,
      header: aggregate.header,
      recordCount: aggregate.objects.length,
    },
    mobileRecords: aggregate.objects.map(row => ({
      ordinal: row.ordinal,
      sourceSha256: row.sourceSha256,
      source: row.source,
      guid: row.serializedId.kind === 'guid' ? row.serializedId.id : null,
      typeId: row.typeId,
      prototypeId: row.prototype,
    })),
    prototypes: [...used]
      .map(id => {
        const row = prototypeMap.get(id)
        check(row, 'missing complete aggregate prototype')
        return {
          sourceEntry: row.sourceEntry,
          sha256: row.sourceSha256,
          byteLength: row.source.length,
          prototypeId: id,
          typeId: row.typeId,
        }
      })
      .sort((a, b) => compare(a.sourceEntry, b.sourceEntry)),
    reviewedUnlistedItems: plan.reviewedUnlistedItems,
    objects: rows.sort(
      (a, b) => compare(a.storage, b.storage) || compare(a.sourceEntry, b.sourceEntry) || a.ordinal! - b.ordinal!,
    ),
  })
}

function sourceBytes(input: unknown, ref: OriginalGroundCensusSource, total: { value: number }): OriginalEntitySource {
  exact(input, ['sourceEntry', 'bytes'])
  check(
    input.sourceEntry === ref.sourceEntry &&
      !types.isProxy(input.bytes) &&
      input.bytes instanceof Uint8Array &&
      input.bytes.byteLength === ref.byteLength,
    'source bundle identity/size differs',
  )
  total.value += input.bytes.byteLength
  check(total.value <= limits.maxSourceBytes, 'source closure exceeds byte bound')
  const bytes = Buffer.from(input.bytes)
  check(hash(bytes) === ref.sha256, 'source byte hash differs')
  return { sourceEntry: ref.sourceEntry, bytes }
}
function sourceList(
  input: readonly OriginalEntitySource[],
  refs: readonly OriginalGroundCensusSource[],
  total: { value: number },
): OriginalEntitySource[] {
  const rows = array(input, 100000),
    byEntry = new Map(refs.map(ref => [ref.sourceEntry, ref]))
  check(rows.length === refs.length, 'source bundle count differs')
  return rows.map(row => {
    exact(row, ['sourceEntry', 'bytes'])
    const ref = byEntry.get(row.sourceEntry as string)
    check(ref, 'missing or duplicate source supplier')
    byEntry.delete(ref.sourceEntry)
    return sourceBytes(row, ref, total)
  })
}
/** Reparse the whole aggregate directly; no editor-file identity is substituted. */
export function verifyOriginalNativeGroundCensusSourceBundle(
  input: unknown,
  bundle: OriginalNativeGroundCensusSourceBundle,
): OriginalNativeGroundCensusProof {
  exact(bundle, ['sectorSources', 'aggregateSource', 'prototypeSources', 'resolveArt', 'projectedDocuments'])
  const census = readOriginalNativeGroundCensus(input),
    total = { value: 0 },
    sectorSources = sourceList(bundle.sectorSources, census.sectors, total),
    aggregateSource = sourceBytes(bundle.aggregateSource, census.mobileAggregate, total),
    prototypeSources = sourceList(bundle.prototypeSources, census.prototypes, total)
  check(typeof bundle.resolveArt === 'function', 'synchronous ART resolver required')
  const actual = new Map(
    entries(bundle.projectedDocuments, limits.maxObjects).map(([path, document]) => [
      path,
      canonical(document, limits.maxDocumentBytes),
    ]),
  )
  check(actual.size === census.objects.length, 'actual projected document census differs')
  const sectors = sectorSources.map(row => freeze(parseOriginalSector(row.bytes, row.sourceEntry))),
    { aggregate, census: mobileCensus } = parseOriginalAggregateMobileCensus(aggregateSource),
    prototypes = new Map<number, OriginalObjectRecord>()
  for (const source of prototypeSources) {
    const prototype = freeze(parseOriginalPrototype(source.bytes, source.sourceEntry))
    check(!prototypes.has(prototype.prototype), 'duplicate parsed prototype identity')
    prototypes.set(prototype.prototype, prototype)
  }
  const projected = prepareOriginalEntityRegionFromCensus({
    mapName: census.mapName,
    loadedSectorRegion: census.loadedSectorRegion,
    census: mobileCensus,
    prototypes,
    statics: sectors.flatMap(sector =>
      sector.objects.map(record => ({ record, context: { sector: sector.sector, ordinal: record.ordinal } })),
    ),
    resolveArt: (raw, field, record) => {
      const resolved = bundle.resolveArt(raw, field, freeze(record))
      if (resolved && typeof resolved === 'object' && types.isPromise(resolved)) {
        void Promise.resolve(resolved).catch(() => {})
        return fail('ART resolver must finish synchronously')
      }
      check(plain(resolved), 'plain synchronous ART projection required')
      const then = Object.getOwnPropertyDescriptor(resolved, 'then')
      if (then && Object.hasOwn(then, 'value') && typeof then.value === 'function') {
        void Promise.resolve(resolved).catch(() => {})
        return fail('ART resolver must finish synchronously')
      }
      return JSON.parse(canonical(resolved, limits.maxDocumentBytes)) as Readonly<Record<string, unknown>>
    },
    includeNonSpatialInventory: true,
    reviewedUnlistedItems: census.reviewedUnlistedItems,
  })
  const expected = prepareOriginalNativeGroundCensus({
    mapName: census.mapName,
    sourceMapDirectory: census.sourceMapDirectory,
    loadedSectorRegion: census.loadedSectorRegion,
    sectors,
    mobileAggregate: aggregate,
    prototypes,
    projectedEntities: projected.entities,
    reviewedUnlistedItems: census.reviewedUnlistedItems,
  })
  check(canonical(census) === canonical(expected), 'descriptor differs from complete native source projection')
  const records = new Map<string, OriginalObjectRecord>(),
    key = (record: { sourceEntry: string; source: { offset: number; length: number } }) =>
      JSON.stringify([record.sourceEntry, record.source.offset, record.source.length])
  for (const sector of sectors) for (const record of sector.objects) records.set(key(record), record)
  for (const record of aggregate.objects) records.set(key(record), record)
  const byPath = new Map(census.objects.map(row => [row.relativePath, row])),
    verified: VerifiedOriginalGroundObject[] = []
  for (const projectedRow of projected.entities) {
    const row = byPath.get(projectedRow.relativePath),
      record = row && records.get(key(row)),
      prototype = row && prototypes.get(row.prototypeId)
    check(
      row &&
        record &&
        prototype &&
        actual.get(row.relativePath) === canonical(projectedRow.document, limits.maxDocumentBytes),
      'actual converted document differs from native source',
    )
    verified.push({
      census: row,
      record,
      prototype,
      effectiveFields: resolveOriginalNativeEntityFields(record, prototype),
      projectedDocument: projectedRow.document,
    })
  }
  // Every retained node is already owned here: readOriginalNativeGroundCensus
  // rebuilds metadata, sourceBytes snapshots callers' buffers before parsing,
  // and the parsers retain scalar/hex facts rather than source-buffer views.
  // Effective fields and regenerated documents are private projection output;
  // the only caller-provided projection (ART) was canonicalized and JSON-parsed
  // above. Callback-visible source records are deeply frozen before exposure.
  // Freeze this graph in place, retaining its shared source/prototype identity.
  // A second monolithic clone would duplicate the entire aggregate and all
  // effective fields in a serializer buffer while the loaded world is live.
  const proof = freeze({
    identity: hash(canonical(census)),
    census,
    objects: verified,
    mobileAggregate: aggregate,
    prototypeRecords: [...prototypes.values()].sort((a, b) => a.prototype - b.prototype),
  }) as unknown as OriginalNativeGroundCensusProof
  proofs.add(proof)
  lookups.set(proof, new Map(proof.objects.map(row => [row.census.relativePath, row])))
  return proof
}
export function assertOriginalNativeGroundCensusProof(
  value: unknown,
): asserts value is OriginalNativeGroundCensusProof {
  check(value && typeof value === 'object' && proofs.has(value), 'unminted native source proof')
}
export function originalNativeGroundCensusObject(
  proof: OriginalNativeGroundCensusProof,
  path: string,
): VerifiedOriginalGroundObject | null {
  assertOriginalNativeGroundCensusProof(proof)
  return lookups.get(proof)!.get(path) ?? null
}
export function matchesOriginalNativeGroundCensusDocument(
  proof: OriginalNativeGroundCensusProof,
  path: string,
  document: unknown,
): boolean {
  const object = originalNativeGroundCensusObject(proof, path)
  if (!object) return false
  try {
    return documentHash(document) === object.census.projectedDocumentSha256
  } catch {
    return false
  }
}
