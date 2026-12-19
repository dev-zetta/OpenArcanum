// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalSector, type OriginalSector } from './OriginalSector.cjs'
import {
  parseOriginalPrototype,
  ORIGINAL_OBJECT_SCHEMAS,
  type OriginalObjectRecord,
  type OriginalFieldValue,
} from './OriginalObject.cjs'
import {
  parseOriginalMobileCensus,
  planOriginalEntityRegion,
  prepareOriginalEntityRegion,
  originalEntityId,
  originalEntityLocation,
  resolveOriginalEntityFields,
  type OriginalArtResolver,
  type OriginalEntityDocument,
  type OriginalEntityProjection,
  type OriginalEntityRegion,
  type OriginalEntitySource,
  type OriginalMobileCensus,
  type ReviewedUnlistedOriginalItem,
} from './OriginalEntityProjection.cjs'

/** A complete source-record census, not native insertion history, physical
 * ground membership, query permission, ART admission or a birth capability. */
export interface OriginalGroundCensusSource {
  readonly sourceEntry: string
  readonly sha256: string
  readonly byteLength: number
}
export interface OriginalGroundCensusSector extends OriginalGroundCensusSource {
  readonly sector: { readonly x: number; readonly y: number }
  readonly footerCount: number
}
export interface OriginalGroundCensusPrototype extends OriginalGroundCensusSource {
  readonly prototypeId: number
  readonly typeId: number
}
export interface OriginalGroundCensusObject {
  readonly storage: 'static' | 'mobile'
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly source: { readonly offset: number; readonly length: number }
  /** Original axes and global serialized SEC ordinal; null for a MOB. */
  readonly sector: { readonly x: number; readonly y: number } | null
  readonly ordinal: number | null
  readonly typeOrdinal: number | null
  readonly type: string
  readonly typeId: number
  readonly prototypeId: number
  readonly relativePath: string
  readonly nonSpatialInventory: boolean
  readonly projectedDocumentSha256: string
}
export interface OriginalGroundCensus {
  readonly format: 'openarcanum-original-ground-census'
  readonly version: 1
  readonly sourceProfile: 'archive-editor-mob-v1'
  readonly ordering: 'source-record-census-only'
  readonly mapName: string
  readonly sourceMapDirectory: string
  readonly loadedSectorRegion: OriginalEntityRegion
  readonly sectors: readonly OriginalGroundCensusSector[]
  /** COMPLETE map MOB inputs, including unselected records outside the region. */
  readonly mobiles: readonly OriginalGroundCensusSource[]
  /** All dependencies of the SEC records and the complete MOB census. */
  readonly prototypes: readonly OriginalGroundCensusPrototype[]
  readonly reviewedUnlistedItems: readonly ReviewedUnlistedOriginalItem[]
  readonly objects: readonly OriginalGroundCensusObject[]
}
export interface PrepareOriginalGroundCensusOptions {
  readonly mapName: string
  readonly sourceMapDirectory: string
  readonly loadedSectorRegion: OriginalEntityRegion
  readonly sectors: readonly OriginalSector[]
  readonly mobileCensus: OriginalMobileCensus
  readonly expectedMobileEntries: readonly string[]
  readonly prototypes: ReadonlyMap<number, OriginalObjectRecord>
  readonly projectedEntities: readonly OriginalEntityProjection[]
  readonly reviewedUnlistedItems?: readonly ReviewedUnlistedOriginalItem[]
}
export interface OriginalGroundCensusSourceBundle {
  readonly sectorSources: readonly OriginalEntitySource[]
  readonly mobileSources: readonly OriginalEntitySource[]
  /** Independently discovered complete map inventory, not copied from the descriptor. */
  readonly expectedMobileEntries: readonly string[]
  readonly prototypeSources: readonly OriginalEntitySource[]
  readonly resolveArt: OriginalArtResolver
  /** Actual converted entity documents, with exactly the census's paths. */
  readonly projectedDocuments: ReadonlyMap<string, unknown>
}
export interface VerifiedOriginalGroundObject {
  readonly census: OriginalGroundCensusObject
  readonly record: OriginalObjectRecord
  readonly prototype: OriginalObjectRecord
  readonly effectiveFields: Readonly<Record<string, OriginalFieldValue>>
  readonly projectedDocument: OriginalEntityDocument
}
declare const proofBrand: unique symbol
export interface OriginalGroundCensusProof {
  readonly [proofBrand]: true
  readonly identity: string
  readonly census: OriginalGroundCensus
  readonly objects: readonly VerifiedOriginalGroundObject[]
}
export const ORIGINAL_GROUND_CENSUS_LIMITS = Object.freeze({
  maxObjects: 100000,
  maxMobiles: 100000,
  maxPrototypes: 100000,
  maxSectors: 4096,
  maxSourceBytes: 256 * 1024 * 1024,
  maxJsonBytes: 32 * 1024 * 1024,
  maxDocumentBytes: 2 * 1024 * 1024,
})
export class OriginalGroundCensusError extends Error {
  constructor(detail: string) {
    super(`Original ground census: ${detail}`)
    this.name = 'OriginalGroundCensusError'
  }
}
const proofs = new WeakSet<object>(),
  lookups = new WeakMap<object, ReadonlyMap<string, VerifiedOriginalGroundObject>>()
const hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex')
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const fail = (detail: string): never => {
  throw new OriginalGroundCensusError(detail)
}
const int = (value: unknown, min = 0, max = 0xffffffff): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
const digest = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const path = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => part && part.trim() === part && part !== '.' && part !== '..')
const plain = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !types.isProxy(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
function exact(value: unknown, required: readonly string[]): asserts value is Record<string, unknown> {
  if (
    !plain(value) ||
    Reflect.ownKeys(value).length !== required.length ||
    required.some(key => {
      const d = Object.getOwnPropertyDescriptor(value, key)
      return !d || !Object.hasOwn(d, 'value')
    })
  )
    fail('expected exact plain data fields')
}
function array(value: unknown, maximum: number): unknown[] {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length > maximum
  )
    return fail('invalid bounded array')
  if (Reflect.ownKeys(value).length !== value.length + 1) fail('array must contain dense data entries')
  for (let i = 0; i < value.length; i++) {
    const d = Object.getOwnPropertyDescriptor(value, String(i))
    if (!d || !Object.hasOwn(d, 'value')) fail('array must contain dense data entries')
  }
  return value
}
function entries<K, V>(value: ReadonlyMap<K, V>, maximum: number): [K, V][] {
  if (!value || typeof value !== 'object' || types.isProxy(value)) return fail('expected a bounded source Map')
  let count: number
  try {
    count = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!.call(value)
  } catch {
    return fail('expected a bounded source Map')
  }
  if (count > maximum) fail('source Map exceeds bound')
  return [...Map.prototype.entries.call(value)] as [K, V][]
}
function freeze<T>(value: T, seen = new WeakSet<object>()): T {
  if (value && typeof value === 'object' && !seen.has(value)) {
    seen.add(value)
    for (const child of Object.values(value)) freeze(child, seen)
    if (!Object.isFrozen(value)) Object.freeze(value)
  }
  return value
}
/** Stable JSON equality ignores key insertion order, never getters or toJSON.
 * These limits apply per document as well as to descriptor parsing. */
function canonical(value: unknown, maximum = ORIGINAL_GROUND_CENSUS_LIMITS.maxJsonBytes): string {
  let nodes = 0
  const visit = (node: unknown, depth: number): unknown => {
    if (++nodes > 1000000 || depth > 64) return fail('JSON structure exceeds bound')
    if (node === null || typeof node === 'boolean') return node
    if (typeof node === 'number') {
      if (!Number.isFinite(node)) fail('nonfinite JSON number')
      return node
    }
    if (typeof node === 'string') {
      if (node.length > maximum) fail('JSON string exceeds bound')
      return node
    }
    if (node && typeof node === 'object' && types.isProxy(node)) return fail('JSON data cannot contain proxies')
    if (Array.isArray(node)) return array(node, 1000000).map(child => visit(child, depth + 1))
    if (!plain(node)) return fail('expected plain JSON data')
    const keys = Reflect.ownKeys(node)
    if (keys.length > 100000 || keys.some(key => typeof key !== 'string')) return fail('invalid JSON object keys')
    const result: Record<string, unknown> = Object.create(null)
    for (const key of (keys as string[]).sort(compare)) {
      const d = Object.getOwnPropertyDescriptor(node, key)
      if (!d || !Object.hasOwn(d, 'value')) fail('JSON data cannot contain accessors')
      result[key] = visit(d!.value, depth + 1)
    }
    return result
  }
  const text = JSON.stringify(visit(value, 0))
  if (Buffer.byteLength(text) > maximum) fail('JSON document exceeds byte bound')
  return text
}
const documentHash = (value: unknown) => hash(canonical(value, ORIGINAL_GROUND_CENSUS_LIMITS.maxDocumentBytes))
function region(value: unknown): OriginalEntityRegion {
  exact(value, ['x', 'y', 'width', 'height'])
  if (
    !int(value.x, 0, 0x3ffffff) ||
    !int(value.y, 0, 0x3ffffff) ||
    !int(value.width, 1, 4096) ||
    !int(value.height, 1, 4096) ||
    value.x + value.width > 0x4000000 ||
    value.y + value.height > 0x4000000 ||
    value.width * value.height > 4096
  )
    fail('invalid loaded sector region')
  return { x: value.x as number, y: value.y as number, width: value.width as number, height: value.height as number }
}
function source(value: unknown): OriginalGroundCensusSource {
  exact(value, ['sourceEntry', 'sha256', 'byteLength'])
  if (
    !path(value.sourceEntry) ||
    !digest(value.sha256) ||
    !int(value.byteLength, 1, ORIGINAL_GROUND_CENSUS_LIMITS.maxSourceBytes)
  )
    fail('invalid source reference')
  return {
    sourceEntry: value.sourceEntry as string,
    sha256: value.sha256 as string,
    byteLength: value.byteLength as number,
  }
}
function coordinates(value: unknown): { x: number; y: number } {
  exact(value, ['x', 'y'])
  if (!int(value.x, 0, 0x3ffffff) || !int(value.y, 0, 0x3ffffff)) fail('invalid original sector coordinates')
  return { x: value.x as number, y: value.y as number }
}
function unique(values: readonly string[], detail: string): void {
  if (new Set(values).size !== values.length) fail(detail)
}
function sourceEntry(entry: string, directory: string, suffix: '.sec' | '.mob'): boolean {
  return (
    entry.startsWith(directory) && !entry.slice(directory.length).includes('/') && entry.toLowerCase().endsWith(suffix)
  )
}

/** Strict descriptor reader. A self-declared descriptor is never a proof. */
export function readOriginalGroundCensus(input: unknown): OriginalGroundCensus {
  if (input && typeof input === 'object' && types.isProxy(input)) fail('descriptor cannot be a proxy')
  if (typeof input === 'string' || input instanceof Uint8Array) {
    if (Buffer.byteLength(input) > ORIGINAL_GROUND_CENSUS_LIMITS.maxJsonBytes) fail('descriptor exceeds byte bound')
    try {
      input = JSON.parse(typeof input === 'string' ? input : new TextDecoder('utf-8', { fatal: true }).decode(input))
    } catch {
      return fail('invalid descriptor JSON')
    }
  }
  exact(input, [
    'format',
    'version',
    'sourceProfile',
    'ordering',
    'mapName',
    'sourceMapDirectory',
    'loadedSectorRegion',
    'sectors',
    'mobiles',
    'prototypes',
    'reviewedUnlistedItems',
    'objects',
  ])
  if (
    input.format !== 'openarcanum-original-ground-census' ||
    input.version !== 1 ||
    input.sourceProfile !== 'archive-editor-mob-v1' ||
    input.ordering !== 'source-record-census-only' ||
    typeof input.mapName !== 'string' ||
    !input.mapName ||
    input.mapName.length > 255 ||
    /[/\\\x00-\x1f\x7f]/.test(input.mapName) ||
    ['.', '..'].includes(input.mapName) ||
    typeof input.sourceMapDirectory !== 'string' ||
    !input.sourceMapDirectory.endsWith(`/maps/${input.mapName}/`) ||
    !path(input.sourceMapDirectory.slice(0, -1))
  )
    fail('invalid descriptor identity')
  const mapName = input.mapName as string,
    sourceMapDirectory = input.sourceMapDirectory as string,
    loadedSectorRegion = region(input.loadedSectorRegion)
  const sectors = array(input.sectors, 4096).map(value => {
    exact(value, ['sourceEntry', 'sha256', 'byteLength', 'sector', 'footerCount'])
    const ref = source({ sourceEntry: value.sourceEntry, sha256: value.sha256, byteLength: value.byteLength }),
      sector = coordinates(value.sector)
    if (
      !sourceEntry(ref.sourceEntry, sourceMapDirectory, '.sec') ||
      !int(value.footerCount, 0, 65536) ||
      sector.y < loadedSectorRegion.x ||
      sector.x < loadedSectorRegion.y ||
      sector.y >= loadedSectorRegion.x + loadedSectorRegion.width ||
      sector.x >= loadedSectorRegion.y + loadedSectorRegion.height
    )
      fail('invalid SEC census')
    return { ...ref, sector, footerCount: value.footerCount as number }
  })
  if (sectors.length !== loadedSectorRegion.width * loadedSectorRegion.height) fail('incomplete SEC rectangle')
  unique(
    sectors.map(row => row.sourceEntry),
    'duplicate SEC source',
  )
  unique(
    sectors.map(row => `${row.sector.x},${row.sector.y}`),
    'duplicate SEC coordinates',
  )
  const mobiles = array(input.mobiles, 100000).map(source)
  if (mobiles.some(row => !sourceEntry(row.sourceEntry, sourceMapDirectory, '.mob'))) fail('MOB source is outside map')
  unique(
    mobiles.map(row => row.sourceEntry),
    'duplicate MOB source',
  )
  const prototypes = array(input.prototypes, 100000).map(value => {
    exact(value, ['sourceEntry', 'sha256', 'byteLength', 'prototypeId', 'typeId'])
    const ref = source({ sourceEntry: value.sourceEntry, sha256: value.sha256, byteLength: value.byteLength })
    if (!/\.pro$/i.test(ref.sourceEntry) || !int(value.prototypeId, 1) || !int(value.typeId, 0, 17))
      fail('invalid prototype reference')
    return { ...ref, prototypeId: value.prototypeId as number, typeId: value.typeId as number }
  })
  unique(
    prototypes.map(row => row.sourceEntry),
    'duplicate PRO source',
  )
  unique(
    prototypes.map(row => String(row.prototypeId)),
    'duplicate prototype identity',
  )
  const sectorByEntry = new Map(sectors.map(row => [row.sourceEntry, row])),
    mobileByEntry = new Map(mobiles.map(row => [row.sourceEntry, row])),
    prototypeById = new Map(prototypes.map(row => [row.prototypeId, row])),
    staticOrdinals = new Map<string, Set<number>>()
  for (const sector of sectors) staticOrdinals.set(sector.sourceEntry, new Set())
  const reviewedUnlistedItems = array(input.reviewedUnlistedItems, 100000).map(value => {
    exact(value, ['itemId', 'ownerId', 'sourceSha256'])
    if (
      typeof value.itemId !== 'string' ||
      typeof value.ownerId !== 'string' ||
      !/^[0-9A-F-]{36}$/.test(value.itemId) ||
      !/^[0-9A-F-]{36}$/.test(value.ownerId) ||
      !digest(value.sourceSha256)
    )
      fail('invalid unlisted source declaration')
    return {
      itemId: value.itemId as string,
      ownerId: value.ownerId as string,
      sourceSha256: value.sourceSha256 as string,
    }
  })
  unique(
    reviewedUnlistedItems.map(row => row.itemId),
    'duplicate unlisted item',
  )
  const objects = array(input.objects, 100000).map(value => {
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
    exact(value.source, ['offset', 'length'])
    if (
      !['static', 'mobile'].includes(value.storage as string) ||
      !path(value.sourceEntry) ||
      !digest(value.sourceSha256) ||
      !int(value.source.offset) ||
      !int(value.source.length, 1) ||
      !int(value.typeId, 0, 17) ||
      !int(value.prototypeId, 1) ||
      typeof value.type !== 'string' ||
      value.type !== ORIGINAL_OBJECT_SCHEMAS[value.typeId as number]?.name ||
      !path(value.relativePath) ||
      !value.relativePath.startsWith(`${mapName}/Sector/`) ||
      !value.relativePath.endsWith('.json') ||
      typeof value.nonSpatialInventory !== 'boolean' ||
      !digest(value.projectedDocumentSha256)
    )
      fail('invalid projected object row')
    const sector = value.sector === null ? null : coordinates(value.sector)
    if (
      value.storage === 'static'
        ? !sector || !int(value.ordinal, 0, 65535) || !int(value.typeOrdinal, 0, 65535) || value.nonSpatialInventory
        : sector !== null || value.ordinal !== null || value.typeOrdinal !== null
    )
      fail('invalid SEC ordinal or MOB context')
    const ref =
        value.storage === 'static'
          ? sectorByEntry.get(value.sourceEntry as string)
          : mobileByEntry.get(value.sourceEntry as string),
      prototype = prototypeById.get(value.prototypeId as number)
    const sourceOffset = value.source.offset as number,
      sourceLength = value.source.length as number
    if (!ref || sourceOffset + sourceLength > ref.byteLength || !prototype || prototype.typeId !== value.typeId)
      fail('object source/prototype is absent')
    if (value.storage === 'static') {
      const expectedSector = sectorByEntry.get(value.sourceEntry as string)!,
        ordinals = staticOrdinals.get(value.sourceEntry as string)!
      if (
        (value.ordinal as number) >= expectedSector.footerCount ||
        ordinals.has(value.ordinal as number) ||
        sector!.x !== expectedSector.sector.x ||
        sector!.y !== expectedSector.sector.y
      )
        fail('SEC object census omits/repeats an ordinal')
      ordinals.add(value.ordinal as number)
    }
    return {
      storage: value.storage as 'static' | 'mobile',
      sourceEntry: value.sourceEntry as string,
      sourceSha256: value.sourceSha256 as string,
      source: { offset: value.source.offset as number, length: value.source.length as number },
      sector,
      ordinal: value.ordinal as number | null,
      typeOrdinal: value.typeOrdinal as number | null,
      type: value.type as string,
      typeId: value.typeId as number,
      prototypeId: value.prototypeId as number,
      relativePath: value.relativePath as string,
      nonSpatialInventory: value.nonSpatialInventory as boolean,
      projectedDocumentSha256: value.projectedDocumentSha256 as string,
    }
  })
  unique(
    objects.map(row => row.relativePath),
    'duplicate projected path',
  )
  for (const sector of sectors) {
    if (staticOrdinals.get(sector.sourceEntry)!.size !== sector.footerCount)
      fail('SEC object census omits/repeats an ordinal')
  }
  unique(
    objects.filter(row => row.storage === 'mobile').map(row => row.sourceEntry),
    'duplicate projected MOB',
  )
  const result: OriginalGroundCensus = {
    format: 'openarcanum-original-ground-census',
    version: 1,
    sourceProfile: 'archive-editor-mob-v1',
    ordering: 'source-record-census-only',
    mapName,
    sourceMapDirectory,
    loadedSectorRegion,
    sectors,
    mobiles,
    prototypes,
    reviewedUnlistedItems,
    objects,
  }
  canonical(result)
  return freeze(result)
}

/** Prepare metadata from complete parsed sources. This does NOT mint the
 * byte-backed proof: verifyOriginalGroundCensusSourceBundle reparses bytes. */
export function prepareOriginalGroundCensus(options: PrepareOriginalGroundCensusOptions): OriginalGroundCensus {
  const expected = array(options.expectedMobileEntries, 100000) as string[],
    mobiles = array(options.mobileCensus.records, 100000) as unknown as OriginalObjectRecord[]
  if (
    expected.some(entry => !path(entry)) ||
    !options.mobileCensus.report.complete ||
    options.mobileCensus.report.inputCount !== mobiles.length ||
    options.mobileCensus.report.parsedCount !== mobiles.length ||
    options.mobileCensus.report.failures.length
  )
    fail('incomplete parsed MOB census')
  unique(expected, 'duplicate independently expected MOB entry')
  const expectedSet = new Set(expected)
  if (expected.length !== mobiles.length || mobiles.some(row => !expectedSet.has(row.sourceEntry)))
    fail('complete map MOB inventory differs')
  const sectors = array(options.sectors, 4096) as unknown as OriginalSector[],
    prototypeMap = new Map(entries(options.prototypes, 100000)),
    projected = array(options.projectedEntities, 100000) as unknown as OriginalEntityProjection[]
  const plan = planOriginalEntityRegion({
    mapName: options.mapName,
    loadedSectorRegion: options.loadedSectorRegion,
    census: options.mobileCensus,
    prototypes: prototypeMap,
    includeNonSpatialInventory: true,
    reviewedUnlistedItems: options.reviewedUnlistedItems,
  })
  const byPath = new Map(projected.map(row => [row.relativePath, row])),
    objectRows: OriginalGroundCensusObject[] = [],
    usedPrototypes = new Set<number>(),
    nonSpatial = new Set(plan.nonSpatialEntities)
  if (byPath.size !== projected.length) fail('duplicate projected path')
  const add = (
    record: OriginalObjectRecord,
    context: { sector: { x: number; y: number }; ordinal: number; typeOrdinal: number } | null,
    nonSpatialInventory: boolean,
  ) => {
    const prototype = prototypeMap.get(record.prototype)
    if (!prototype) fail('missing source prototype')
    const location = originalEntityLocation(resolveOriginalEntityFields(record, prototype!), context ?? undefined),
      id = originalEntityId(record, options.mapName, context ?? undefined)
    if (!location) return fail('projected object lacks source LOCATION')
    const relativePath = `${options.mapName}/Sector/${Math.floor(location[0] / 64)}/${Math.floor(location[1] / 64)}/${record.type}/${id}.json`,
      row = byPath.get(relativePath)
    if (
      !row ||
      row.id !== id ||
      row.document.Base?.type !== record.type ||
      row.document.Base?.prototype !== record.prototype
    )
      fail('projected object identity differs')
    const provenance = row!.provenance
    if (
      provenance.storage !== record.storage ||
      provenance.sourceEntry !== record.sourceEntry ||
      provenance.sourceSha256 !== record.sourceSha256 ||
      canonical(provenance.source) !== canonical(record.source)
    )
      fail('projected source provenance differs')
    byPath.delete(relativePath)
    usedPrototypes.add(record.prototype)
    objectRows.push({
      storage: context ? 'static' : 'mobile',
      sourceEntry: record.sourceEntry,
      sourceSha256: record.sourceSha256,
      source: { ...record.source },
      sector: context ? { ...context.sector } : null,
      ordinal: context?.ordinal ?? null,
      typeOrdinal: context?.typeOrdinal ?? null,
      type: record.type,
      typeId: record.typeId,
      prototypeId: record.prototype,
      relativePath,
      nonSpatialInventory,
      projectedDocumentSha256: documentHash(row!.document),
    })
  }
  for (const sector of sectors) {
    if (sector.objects.length !== sector.footerCount) fail('parsed SEC footer differs')
    sector.objects.forEach((record, ordinal) => {
      if (record.storage !== 'static' || record.ordinal !== ordinal || record.sourceEntry !== sector.sourceEntry)
        fail('parsed SEC ordinal differs')
      add(record, { sector: sector.sector, ordinal, typeOrdinal: record.typeOrdinal }, false)
    })
  }
  for (const row of plan.selected) add(row.record, null, nonSpatial.has(row.relativePath!))
  if (byPath.size) fail('projected objects exceed complete selected source census')
  for (const row of mobiles) usedPrototypes.add(row.prototype)
  // The complete MOB audit above validates every supplied exception, including
  // those outside this region. Runtime exceptions may name only loaded objects.
  const selectedIds = new Set(plan.selected.map(row => row.id))
  const selectedUnlisted = plan.reviewedUnlistedItems.filter(
    row => selectedIds.has(row.itemId) && selectedIds.has(row.ownerId),
  )
  return readOriginalGroundCensus({
    format: 'openarcanum-original-ground-census',
    version: 1,
    sourceProfile: 'archive-editor-mob-v1',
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
    mobiles: mobiles
      .map(row => ({ sourceEntry: row.sourceEntry, sha256: row.sourceSha256, byteLength: row.source.length }))
      .sort((a, b) => compare(a.sourceEntry, b.sourceEntry)),
    prototypes: [...usedPrototypes]
      .map(id => {
        const row = prototypeMap.get(id)!
        return {
          sourceEntry: row.sourceEntry,
          sha256: row.sourceSha256,
          byteLength: row.source.length,
          prototypeId: id,
          typeId: row.typeId,
        }
      })
      .sort((a, b) => compare(a.sourceEntry, b.sourceEntry)),
    reviewedUnlistedItems: structuredClone(selectedUnlisted),
    objects: objectRows.sort(
      (a, b) =>
        compare(a.storage, b.storage) || compare(a.sourceEntry, b.sourceEntry) || (a.ordinal ?? 0) - (b.ordinal ?? 0),
    ),
  })
}

function bytes(
  sources: readonly OriginalEntitySource[],
  refs: readonly OriginalGroundCensusSource[],
  total: { value: number },
): OriginalEntitySource[] {
  const rows = array(sources, 100000) as unknown as OriginalEntitySource[],
    byEntry = new Map(refs.map(ref => [ref.sourceEntry, ref]))
  if (rows.length !== refs.length) fail('source bundle count differs')
  return rows.map(row => {
    exact(row, ['sourceEntry', 'bytes'])
    const ref = byEntry.get(row.sourceEntry as string),
      input = row.bytes
    if (
      !ref ||
      !(input instanceof Uint8Array) ||
      input.byteLength !== ref.byteLength ||
      (total.value += input.byteLength) > ORIGINAL_GROUND_CENSUS_LIMITS.maxSourceBytes
    )
      fail('source bundle identity/size differs')
    const copy = Buffer.from(input as Uint8Array)
    if (hash(copy) !== ref!.sha256) fail('source byte hash differs')
    byEntry.delete(ref!.sourceEntry)
    return { sourceEntry: ref!.sourceEntry, bytes: copy }
  })
}
/** Reparse every declared source and regenerate complete expected documents.
 * The supplied independent map inventory and actual candidate documents are
 * mandatory. A descriptor/hash alone cannot mint this private source proof. */
export function verifyOriginalGroundCensusSourceBundle(
  input: unknown,
  bundle: OriginalGroundCensusSourceBundle,
): OriginalGroundCensusProof {
  exact(bundle, [
    'sectorSources',
    'mobileSources',
    'expectedMobileEntries',
    'prototypeSources',
    'resolveArt',
    'projectedDocuments',
  ])
  const census = readOriginalGroundCensus(input),
    total = { value: 0 },
    sectorSources = bytes(bundle.sectorSources, census.sectors, total),
    mobileSources = bytes(bundle.mobileSources, census.mobiles, total),
    prototypeSources = bytes(bundle.prototypeSources, census.prototypes, total),
    expectedMobileEntries = [...array(bundle.expectedMobileEntries, 100000)] as string[]
  if (typeof bundle.resolveArt !== 'function') fail('source ART projection resolver is required')
  const actual = new Map(
    entries(bundle.projectedDocuments, 100000).map(([entry, document]) => [
      entry,
      canonical(document, ORIGINAL_GROUND_CENSUS_LIMITS.maxDocumentBytes),
    ]),
  )
  if (actual.size !== census.objects.length) fail('actual projected document census differs')
  const sectors = sectorSources.map(row => freeze(parseOriginalSector(row.bytes, row.sourceEntry))),
    mobileCensus = freeze(parseOriginalMobileCensus(mobileSources, expectedMobileEntries)),
    prototypes = new Map<number, OriginalObjectRecord>()
  for (const row of prototypeSources) {
    const prototype = freeze(parseOriginalPrototype(row.bytes, row.sourceEntry))
    if (prototypes.has(prototype.prototype)) fail('duplicate parsed prototype identity')
    prototypes.set(prototype.prototype, prototype)
  }
  const projected = prepareOriginalEntityRegion({
    mapName: census.mapName,
    loadedSectorRegion: census.loadedSectorRegion,
    mobileSources,
    expectedMobileEntries,
    prototypes,
    statics: sectors.flatMap(sector =>
      sector.objects.map(record => ({ record, context: { sector: sector.sector, ordinal: record.ordinal } })),
    ),
    resolveArt: (rawId, field, record) => {
      const resolved = bundle.resolveArt(rawId, field, freeze(record))
      if (resolved && typeof resolved === 'object' && types.isPromise(resolved)) {
        void Promise.resolve(resolved).catch(() => {})
        return fail('ART projection resolver must finish synchronously')
      }
      if (!plain(resolved)) return fail('ART projection resolver must return plain JSON data')
      const then = Object.getOwnPropertyDescriptor(resolved, 'then')
      if (then && Object.hasOwn(then, 'value') && typeof then.value === 'function') {
        void Promise.resolve(resolved).catch(() => {})
        return fail('ART projection resolver must finish synchronously')
      }
      return JSON.parse(canonical(resolved, ORIGINAL_GROUND_CENSUS_LIMITS.maxDocumentBytes)) as Readonly<
        Record<string, unknown>
      >
    },
    includeNonSpatialInventory: true,
    reviewedUnlistedItems: census.reviewedUnlistedItems,
  })
  const expected = prepareOriginalGroundCensus({
    mapName: census.mapName,
    sourceMapDirectory: census.sourceMapDirectory,
    loadedSectorRegion: census.loadedSectorRegion,
    sectors,
    mobileCensus,
    expectedMobileEntries,
    prototypes,
    projectedEntities: projected.entities,
    reviewedUnlistedItems: census.reviewedUnlistedItems,
  })
  if (canonical(census) !== canonical(expected)) fail('descriptor differs from complete parsed source projection')
  const records = new Map<string, OriginalObjectRecord>()
  for (const sector of sectors)
    for (const record of sector.objects) records.set(`${record.sourceEntry}#${record.ordinal}`, record)
  for (const record of mobileCensus.records) records.set(record.sourceEntry, record)
  const byPath = new Map(census.objects.map(row => [row.relativePath, row])),
    verified: VerifiedOriginalGroundObject[] = []
  for (const projectedRow of projected.entities) {
    const row = byPath.get(projectedRow.relativePath)!,
      record = records.get(row.storage === 'static' ? `${row.sourceEntry}#${row.ordinal}` : row.sourceEntry)!,
      prototype = prototypes.get(row.prototypeId)!
    if (
      !actual.has(row.relativePath) ||
      actual.get(row.relativePath) !== canonical(projectedRow.document, ORIGINAL_GROUND_CENSUS_LIMITS.maxDocumentBytes)
    )
      fail('actual converted document differs from source')
    verified.push({
      census: row,
      record,
      prototype,
      effectiveFields: resolveOriginalEntityFields(record, prototype),
      projectedDocument: structuredClone(projectedRow.document),
    })
  }
  // Parsed bytes, input Maps, caller descriptors and resolver DTOs are never
  // retained as mutable authority. No native sequence is inferred here.
  const objects = freeze(structuredClone(verified)),
    proof = freeze({ identity: hash(canonical(census)), census, objects }) as unknown as OriginalGroundCensusProof
  proofs.add(proof)
  lookups.set(proof, new Map(objects.map(row => [row.census.relativePath, row])))
  return proof
}
export function assertOriginalGroundCensusProof(value: unknown): asserts value is OriginalGroundCensusProof {
  if (!value || typeof value !== 'object' || !proofs.has(value)) fail('unminted source proof')
}
export function originalGroundCensusObject(
  proof: OriginalGroundCensusProof,
  relativePath: string,
): VerifiedOriginalGroundObject | null {
  assertOriginalGroundCensusProof(proof)
  return lookups.get(proof)!.get(relativePath) ?? null
}
export function matchesOriginalGroundCensusDocument(
  proof: OriginalGroundCensusProof,
  relativePath: string,
  document: unknown,
): boolean {
  const row = originalGroundCensusObject(proof, relativePath)
  if (!row) return false
  try {
    return documentHash(document) === row.census.projectedDocumentSha256
  } catch {
    return false
  }
}
