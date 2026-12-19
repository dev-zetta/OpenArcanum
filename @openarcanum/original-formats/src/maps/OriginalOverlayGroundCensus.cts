// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { ORIGINAL_OBJECT_SCHEMAS, parseOriginalPrototype, type OriginalObjectRecord } from './OriginalObject.cjs'
import { originalMobileAggregateBasename } from './OriginalMobileAggregate.cjs'
import {
  assertOriginalMobileState,
  prepareOriginalMobileState,
  ORIGINAL_MOBILE_STATE_LIMITS,
  type OriginalMobileState,
  type OriginalMobileStateEvent,
  type OriginalMobileAllocation,
} from './OriginalMobileState.cjs'
import { parseOriginalSector, type OriginalSector } from './OriginalSector.cjs'
import {
  areOriginalNativePrototypeTypesCompatible,
  originalMobileStateCensus,
  originalEntityId,
  originalEntityLocation,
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
  type OriginalGroundCensusSource,
  type OriginalGroundCensusSector,
  type OriginalGroundCensusPrototype,
  type OriginalGroundCensusObject,
  type VerifiedOriginalGroundObject,
} from './OriginalGroundCensus.cjs'

export interface OriginalOverlayStageSource extends OriginalGroundCensusSource {
  readonly recordCount: number
}
export interface OriginalOverlayAllocation {
  readonly index: number
  readonly epoch: number
  readonly guid: string
  readonly type: string
  readonly typeId: number
  readonly prototypeId: number
  readonly creation: {
    readonly stage: 'aggregate' | 'dynamic'
    readonly ordinal: number
    readonly sourceEntry: string
    readonly sourceSha256: string
    readonly source: { readonly offset: number; readonly length: number }
  }
  readonly differences: readonly {
    readonly ordinal: number
    readonly sourceEntry: string
    readonly sourceSha256: string
    readonly source: { readonly offset: number; readonly length: number }
  }[]
  readonly terminalEventIndex: number | null
  readonly ownFieldsSha256: string
  readonly effectiveFieldsSha256: string
  readonly fieldOriginsSha256: string
}
export interface OriginalOverlayGroundObject extends OriginalGroundCensusObject {
  readonly allocationIndex: number | null
  readonly epoch: number | null
}
/** Effective supplied overlay state, never a native loaded-order/VFS grant. */
export interface OriginalOverlayGroundCensus {
  readonly format: 'openarcanum-original-ground-census'
  readonly version: 3
  readonly sourceProfile: 'native-mobile-overlays-v1'
  readonly ordering: 'source-overlay-state-only'
  readonly mapName: string
  readonly sourceMapDirectory: string
  readonly loadedSectorRegion: OriginalEntityRegion
  readonly sectors: readonly OriginalGroundCensusSector[]
  readonly mobileState: {
    readonly identity: string
    readonly aggregate: OriginalOverlayStageSource & { readonly header: OriginalMobileState['aggregate']['header'] }
    readonly mobileDifferences: OriginalOverlayStageSource | null
    readonly mobileDeletions: OriginalOverlayStageSource | null
    readonly dynamicMobiles: OriginalOverlayStageSource | null
    /** Caller declarations of this profile's scope, not discovered absence. */
    readonly mapPatch: { readonly status: 'absent' }
    readonly staticDifferences: { readonly status: 'absent' }
    readonly allocations: readonly OriginalOverlayAllocation[]
    readonly events: readonly OriginalMobileStateEvent[]
  }
  readonly prototypes: readonly OriginalGroundCensusPrototype[]
  readonly reviewedUnlistedItems: readonly ReviewedUnlistedOriginalItem[]
  readonly objects: readonly OriginalOverlayGroundObject[]
}
export interface PrepareOriginalOverlayGroundCensusOptions {
  readonly mapName: string
  readonly sourceMapDirectory: string
  readonly loadedSectorRegion: OriginalEntityRegion
  readonly sectors: readonly OriginalSector[]
  readonly mobileState: OriginalMobileState
  readonly prototypes: ReadonlyMap<number, OriginalObjectRecord>
  readonly projectedEntities: readonly OriginalEntityProjection[]
  readonly reviewedUnlistedItems?: readonly ReviewedUnlistedOriginalItem[]
  readonly staticDifferences: { readonly status: 'absent' }
}
export interface OriginalOverlayGroundCensusSourceBundle {
  readonly sectorSources: readonly OriginalEntitySource[]
  readonly aggregateSource: OriginalEntitySource
  readonly mobileDifferences: OriginalEntitySource | null
  readonly mobileDeletions: OriginalEntitySource | null
  readonly dynamicMobiles: OriginalEntitySource | null
  readonly prototypeSources: readonly OriginalEntitySource[]
  readonly resolveArt: OriginalArtResolver
  readonly projectedDocuments: ReadonlyMap<string, unknown>
}
export interface VerifiedOriginalOverlayGroundObject extends VerifiedOriginalGroundObject {
  readonly census: OriginalOverlayGroundObject
  readonly allocation: OriginalMobileAllocation | null
}
declare const proofBrand: unique symbol
export interface OriginalOverlayGroundCensusProof {
  readonly [proofBrand]: true
  readonly identity: string
  readonly census: OriginalOverlayGroundCensus
  readonly objects: readonly VerifiedOriginalOverlayGroundObject[]
  readonly mobileState: OriginalMobileState
  readonly prototypeRecords: readonly OriginalObjectRecord[]
}
export class OriginalOverlayGroundCensusError extends Error {
  constructor(detail: string) {
    super(`Original overlay ground census: ${detail}`)
    this.name = 'OriginalOverlayGroundCensusError'
  }
}
const limits = ORIGINAL_GROUND_CENSUS_LIMITS,
  stateLimits = ORIGINAL_MOBILE_STATE_LIMITS
const proofs = new WeakSet<object>(),
  lookups = new WeakMap<object, ReadonlyMap<string, VerifiedOriginalOverlayGroundObject>>()
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const fail = (message: string): never => {
  throw new OriginalOverlayGroundCensusError(message)
}
function check(value: unknown, message: string): asserts value {
  if (!value) fail(message)
}
const integer = (value: unknown, min = 0, max = 0xffffffff): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
const digest = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const safePath = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => !!part && part.trim() === part && part !== '.' && part !== '..')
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
        const d = Object.getOwnPropertyDescriptor(value, key)
        return d && Object.hasOwn(d, 'value')
      }),
    'exact plain data fields required',
  )
}
function array(value: unknown, maximum: number): unknown[] {
  check(
    !types.isProxy(value) &&
      Array.isArray(value) &&
      Object.getPrototypeOf(value) === Array.prototype &&
      value.length <= maximum,
    'bounded plain array required',
  )
  check(Reflect.ownKeys(value).length === value.length + 1, 'dense array required')
  for (let i = 0; i < value.length; i++)
    check(
      Object.hasOwn(Object.getOwnPropertyDescriptor(value, String(i)) ?? {}, 'value'),
      'dense data entries required',
    )
  return value
}
function entries<K, V>(value: ReadonlyMap<K, V>, maximum: number): [K, V][] {
  check(value && typeof value === 'object' && !types.isProxy(value), 'source Map required')
  let count: unknown
  try {
    count = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!.call(value)
  } catch {
    return fail('source Map required')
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
function canonical(value: unknown, maximum = limits.maxJsonBytes): string {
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
    check(!types.isProxy(node), 'JSON proxies are unsupported')
    if (Array.isArray(node)) return array(node, 1000000).map(child => visit(child, depth + 1))
    check(plain(node), 'plain JSON data required')
    const keys = Reflect.ownKeys(node)
    check(keys.length <= 100000 && keys.every(key => typeof key === 'string'), 'bounded string JSON keys required')
    const result: Record<string, unknown> = Object.create(null)
    for (const key of (keys as string[]).sort(compare)) {
      const d = Object.getOwnPropertyDescriptor(node, key)
      check(d && Object.hasOwn(d, 'value'), 'JSON accessors are unsupported')
      result[key] = visit(d.value, depth + 1)
    }
    return result
  }
  const result = JSON.stringify(visit(value, 0))
  check(Buffer.byteLength(result) <= maximum, 'JSON byte bound exceeded')
  return result
}
const documentHash = (document: unknown) => hash(canonical(document, limits.maxDocumentBytes))
function source(value: unknown, minimum = 1): OriginalGroundCensusSource {
  exact(value, ['sourceEntry', 'sha256', 'byteLength'])
  check(
    safePath(value.sourceEntry) && digest(value.sha256) && integer(value.byteLength, minimum, limits.maxSourceBytes),
    'invalid source reference',
  )
  return { sourceEntry: value.sourceEntry, sha256: value.sha256, byteLength: value.byteLength }
}
function sourceSpan(value: unknown): { offset: number; length: number } {
  exact(value, ['offset', 'length'])
  check(integer(value.offset) && integer(value.length, 1), 'invalid source span')
  return { offset: value.offset, length: value.length }
}
function coordinates(value: unknown): { x: number; y: number } {
  exact(value, ['x', 'y'])
  check(integer(value.x, 0, 0x3ffffff) && integer(value.y, 0, 0x3ffffff), 'invalid sector coordinates')
  return { x: value.x, y: value.y }
}
function absent(value: unknown): { status: 'absent' } {
  exact(value, ['status'])
  check(value.status === 'absent', 'unsupported patch/difference scope')
  return { status: 'absent' }
}
function unique(values: readonly (number | string)[], why: string): void {
  check(new Set(values).size === values.length, why)
}
function stageSource(value: unknown): OriginalOverlayStageSource | null {
  if (value === null) return null
  exact(value, ['sourceEntry', 'sha256', 'byteLength', 'recordCount'])
  const ref = source({ sourceEntry: value.sourceEntry, sha256: value.sha256, byteLength: value.byteLength }, 0)
  check(
    ref.byteLength <= stateLimits.maxStageBytes &&
      integer(value.recordCount, 0, stateLimits.maxAllocations) &&
      (value.recordCount === 0) === (ref.byteLength === 0),
    'invalid overlay stage census',
  )
  return { ...ref, recordCount: value.recordCount }
}

/** Bounded structural metadata only; byte reprojection is required for proof. */
export function readOriginalOverlayGroundCensus(input: unknown): OriginalOverlayGroundCensus {
  check(!types.isProxy(input), 'descriptor proxies are unsupported')
  if (typeof input === 'string' || input instanceof Uint8Array) {
    const length = typeof input === 'string' ? Buffer.byteLength(input) : (byteLength.call(input) as number)
    check(length <= limits.maxJsonBytes, 'descriptor byte bound exceeded')
    try {
      input = JSON.parse(
        typeof input === 'string'
          ? input
          : new TextDecoder('utf-8', { fatal: true }).decode(
              Buffer.from(Buffer.from(backing.call(input) as ArrayBuffer, byteOffset.call(input) as number, length)),
            ),
      )
    } catch {
      return fail('invalid descriptor JSON')
    }
  }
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
    'mobileState',
    'prototypes',
    'reviewedUnlistedItems',
    'objects',
  ])
  check(
    input.format === 'openarcanum-original-ground-census' &&
      input.version === 3 &&
      input.sourceProfile === 'native-mobile-overlays-v1' &&
      input.ordering === 'source-overlay-state-only',
    'invalid overlay descriptor identity',
  )
  check(safePath(input.mapName) && !input.mapName.includes('/') && input.mapName.length <= 255, 'invalid map name')
  const mapName = input.mapName
  check(
    typeof input.sourceMapDirectory === 'string' &&
      input.sourceMapDirectory.endsWith(`/maps/${mapName}/`) &&
      safePath(input.sourceMapDirectory.slice(0, -1)),
    'invalid source map directory',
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
    'invalid loaded region',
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
      'invalid SEC census',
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
  exact(input.mobileState, [
    'identity',
    'aggregate',
    'mobileDifferences',
    'mobileDeletions',
    'dynamicMobiles',
    'mapPatch',
    'staticDifferences',
    'allocations',
    'events',
  ])
  const mobile = input.mobileState
  check(digest(mobile.identity), 'invalid mobile state identity')
  exact(mobile.aggregate, ['sourceEntry', 'sha256', 'byteLength', 'recordCount', 'header'])
  const ref = source({
    sourceEntry: mobile.aggregate.sourceEntry,
    sha256: mobile.aggregate.sha256,
    byteLength: mobile.aggregate.byteLength,
  })
  check(
    ref.sourceEntry.endsWith(`/maps/${originalMobileAggregateBasename(mapName)}`) &&
      integer(ref.byteLength, 16, stateLimits.maxStageBytes) &&
      integer(mobile.aggregate.recordCount, 0, stateLimits.maxAllocations),
    'invalid aggregate identity',
  )
  exact(mobile.aggregate.header, ['bytes', 'source'])
  const header = mobile.aggregate.header,
    headerSpan = sourceSpan(header.source)
  check(
    typeof header.bytes === 'string' &&
      /^[a-f0-9]{32}$/.test(header.bytes) &&
      headerSpan.offset === 0 &&
      headerSpan.length === 16,
    'invalid opaque header',
  )
  const aggregate = {
    ...ref,
    recordCount: mobile.aggregate.recordCount,
    header: { bytes: header.bytes, source: headerSpan },
  }
  const mobileDifferences = stageSource(mobile.mobileDifferences),
    mobileDeletions = stageSource(mobile.mobileDeletions),
    dynamicMobiles = stageSource(mobile.dynamicMobiles)
  if (mobileDeletions)
    check(mobileDeletions.byteLength === mobileDeletions.recordCount * 24, 'deletion stream size differs')
  const mapPatch = absent(mobile.mapPatch),
    staticDifferences = absent(mobile.staticDifferences)
  unique(
    [...sectors, aggregate, mobileDifferences, mobileDeletions, dynamicMobiles]
      .filter(row => row !== null)
      .map(row => row.sourceEntry),
    'aliased source stages',
  )
  const prototypes = array(input.prototypes, stateLimits.maxPrototypes).map(value => {
    exact(value, ['sourceEntry', 'sha256', 'byteLength', 'prototypeId', 'typeId'])
    const sourceRef = source({ sourceEntry: value.sourceEntry, sha256: value.sha256, byteLength: value.byteLength })
    check(
      /\.pro$/i.test(sourceRef.sourceEntry) && integer(value.prototypeId, 1) && integer(value.typeId, 0, 17),
      'invalid prototype reference',
    )
    return { ...sourceRef, prototypeId: value.prototypeId, typeId: value.typeId }
  })
  unique(
    prototypes.map(row => row.sourceEntry),
    'duplicate prototype source',
  )
  unique(
    prototypes.map(row => row.prototypeId),
    'duplicate prototype identity',
  )
  unique(
    [...sectors, aggregate, mobileDifferences, mobileDeletions, dynamicMobiles, ...prototypes]
      .filter(row => row !== null)
      .map(row => row.sourceEntry),
    'aliased source supplier roles',
  )
  const protoById = new Map(prototypes.map(row => [row.prototypeId, row])),
    compatible = (typeId: number, prototypeId: number) => {
      const prototype = protoById.get(prototypeId)
      return prototype && areOriginalNativePrototypeTypesCompatible(typeId, prototype.typeId)
    }
  const epochs = new Map<string, number>(),
    creationCursors = { aggregate: 16, dynamic: 0 },
    creationOrdinals = { aggregate: 0, dynamic: 0 }
  const differences = new Map<number, OriginalOverlayAllocation['differences'][number]>()
  const differenceOwners = new Map<number, number>()
  const allocations = array(mobile.allocations, stateLimits.maxAllocations).map<OriginalOverlayAllocation>(
    (value, index) => {
      exact(value, [
        'index',
        'epoch',
        'guid',
        'type',
        'typeId',
        'prototypeId',
        'creation',
        'differences',
        'terminalEventIndex',
        'ownFieldsSha256',
        'effectiveFieldsSha256',
        'fieldOriginsSha256',
      ])
      check(
        value.index === index &&
          guid(value.guid) &&
          value.epoch === (epochs.get(value.guid) ?? -1) + 1 &&
          integer(value.typeId, 0, 17) &&
          value.type === ORIGINAL_OBJECT_SCHEMAS[value.typeId]?.name &&
          integer(value.prototypeId, 1) &&
          compatible(value.typeId, value.prototypeId) &&
          digest(value.ownFieldsSha256) &&
          digest(value.effectiveFieldsSha256) &&
          digest(value.fieldOriginsSha256),
        'invalid allocation identity or hashes',
      )
      epochs.set(value.guid, value.epoch as number)
      exact(value.creation, ['stage', 'ordinal', 'sourceEntry', 'sourceSha256', 'source'])
      const creation = value.creation
      check(creation.stage === 'aggregate' || creation.stage === 'dynamic', 'invalid creation stage')
      const stage = creation.stage,
        supplier = stage === 'aggregate' ? aggregate : dynamicMobiles,
        span = sourceSpan(creation.source)
      check(
        supplier &&
          creation.ordinal === creationOrdinals[stage]++ &&
          creation.sourceEntry === supplier.sourceEntry &&
          digest(creation.sourceSha256) &&
          span.offset === creationCursors[stage] &&
          span.length <= 4 * 1024 * 1024 &&
          span.offset + span.length <= supplier.byteLength,
        'invalid creation source chronology',
      )
      creationCursors[stage] += span.length
      const rows = array(value.differences, 100000).map(row => {
        exact(row, ['ordinal', 'sourceEntry', 'sourceSha256', 'source'])
        const span = sourceSpan(row.source)
        check(
          mobileDifferences &&
            integer(row.ordinal, 0, mobileDifferences.recordCount - 1) &&
            !differences.has(row.ordinal) &&
            row.sourceEntry === mobileDifferences.sourceEntry &&
            digest(row.sourceSha256) &&
            span.offset + span.length <= mobileDifferences.byteLength,
          'invalid difference lineage',
        )
        const result = {
          ordinal: row.ordinal,
          sourceEntry: row.sourceEntry,
          sourceSha256: row.sourceSha256,
          source: span,
        }
        differences.set(row.ordinal, result)
        differenceOwners.set(row.ordinal, index)
        return result
      })
      check(
        value.terminalEventIndex === null || integer(value.terminalEventIndex, 0, stateLimits.maxEvents - 1),
        'invalid terminal event reference',
      )
      return {
        index,
        epoch: value.epoch as number,
        guid: value.guid,
        type: value.type as string,
        typeId: value.typeId,
        prototypeId: value.prototypeId,
        creation: {
          stage,
          ordinal: creation.ordinal as number,
          sourceEntry: creation.sourceEntry as string,
          sourceSha256: creation.sourceSha256 as string,
          source: span,
        },
        differences: rows,
        terminalEventIndex: value.terminalEventIndex,
        ownFieldsSha256: value.ownFieldsSha256,
        effectiveFieldsSha256: value.effectiveFieldsSha256,
        fieldOriginsSha256: value.fieldOriginsSha256,
      }
    },
  )
  check(
    creationOrdinals.aggregate === aggregate.recordCount &&
      creationCursors.aggregate === aggregate.byteLength &&
      creationOrdinals.dynamic === (dynamicMobiles?.recordCount ?? 0) &&
      creationCursors.dynamic === (dynamicMobiles?.byteLength ?? 0),
    'incomplete creation inventories',
  )
  check(differences.size === (mobileDifferences?.recordCount ?? 0), 'incomplete difference inventory')
  let diffCursor = 0
  for (let i = 0; i < differences.size; i++) {
    const row = differences.get(i)
    check(row && row.source.offset === diffCursor, 'noncontiguous difference inventory')
    diffCursor += row.source.length
  }
  check(diffCursor === (mobileDifferences?.byteLength ?? 0), 'difference source length differs')
  const events = array(mobile.events, stateLimits.maxEvents).map<OriginalMobileStateEvent>((value, index) => {
    exact(value, [
      'index',
      'operation',
      'stage',
      'ordinal',
      'guid',
      'allocationIndex',
      'epoch',
      'sourceEntry',
      'sourceSha256',
      'source',
    ])
    check(
      value.index === index &&
        ['allocate', 'difference', 'extinct', 'delete', 'delete-missing'].includes(value.operation as string) &&
        ['aggregate', 'difference', 'deletion', 'dynamic'].includes(value.stage as string) &&
        integer(value.ordinal) &&
        guid(value.guid) &&
        safePath(value.sourceEntry) &&
        digest(value.sourceSha256),
      'invalid event trace',
    )
    const span = sourceSpan(value.source),
      allocation = integer(value.allocationIndex, 0, allocations.length - 1) ? allocations[value.allocationIndex] : null
    check(
      allocation
        ? value.guid === allocation.guid && value.epoch === allocation.epoch
        : value.allocationIndex === null && value.epoch === null && value.operation === 'delete-missing',
      'event allocation identity differs',
    )
    const supplier =
      value.stage === 'aggregate'
        ? aggregate
        : value.stage === 'difference'
          ? mobileDifferences
          : value.stage === 'deletion'
            ? mobileDeletions
            : dynamicMobiles
    check(
      supplier &&
        value.sourceEntry === supplier.sourceEntry &&
        value.ordinal < supplier.recordCount &&
        span.offset + span.length <= supplier.byteLength,
      'event source differs',
    )
    return {
      index,
      operation: value.operation as OriginalMobileStateEvent['operation'],
      stage: value.stage as OriginalMobileStateEvent['stage'],
      ordinal: value.ordinal,
      guid: value.guid,
      allocationIndex: value.allocationIndex as number | null,
      epoch: value.epoch as number | null,
      sourceEntry: value.sourceEntry,
      sourceSha256: value.sourceSha256,
      source: span,
    }
  })
  const terminals = new Set<number>(),
    active = new Map<string, number>()
  const stageRanks = { aggregate: 0, difference: 1, deletion: 2, dynamic: 3 }
  let rank = 0,
    allocated = 0,
    patched = 0,
    deleted = 0
  for (const event of events) {
    check(stageRanks[event.stage] >= rank, 'event stages are out of order')
    rank = stageRanks[event.stage]
    const allocation = event.allocationIndex === null ? null : allocations[event.allocationIndex]!
    if (event.operation === 'allocate') {
      check(
        allocation &&
          allocation.index === allocated++ &&
          event.stage === allocation.creation.stage &&
          event.ordinal === allocation.creation.ordinal &&
          !active.has(event.guid) &&
          event.sourceSha256 === allocation.creation.sourceSha256 &&
          canonical(event.source) === canonical(allocation.creation.source),
        'allocation event differs',
      )
      active.set(event.guid, allocation.index)
    } else if (event.operation === 'difference') {
      const row = differences.get(event.ordinal)
      check(
        allocation &&
          active.get(event.guid) === allocation.index &&
          event.stage === 'difference' &&
          event.ordinal === patched++ &&
          row &&
          event.sourceSha256 === row.sourceSha256 &&
          canonical(event.source) === canonical(row.source) &&
          differenceOwners.get(event.ordinal) === allocation.index,
        'difference event differs',
      )
    } else if (event.operation === 'delete-missing') {
      check(
        event.stage === 'deletion' &&
          event.ordinal === deleted++ &&
          !active.has(event.guid) &&
          event.source.offset === event.ordinal * 24 &&
          event.source.length === 24,
        'missing deletion event differs',
      )
    } else {
      check(
        allocation &&
          active.get(event.guid) === allocation.index &&
          allocation.terminalEventIndex === event.index &&
          !terminals.has(allocation.index) &&
          (event.operation === 'extinct'
            ? event.stage === 'difference' && event.ordinal === patched - 1
            : event.stage === 'deletion' &&
              event.ordinal === deleted++ &&
              event.source.offset === event.ordinal * 24 &&
              event.source.length === 24),
        'terminal event differs',
      )
      terminals.add(allocation.index)
      active.delete(event.guid)
    }
  }
  check(
    allocated === allocations.length &&
      patched === differences.size &&
      deleted === (mobileDeletions?.recordCount ?? 0) &&
      allocations.every(row => (row.terminalEventIndex !== null) === terminals.has(row.index)),
    'incomplete event trace',
  )
  const reviewedUnlistedItems = array(input.reviewedUnlistedItems, 4096).map(value => {
    exact(value, ['itemId', 'ownerId', 'sourceSha256'])
    check(guid(value.itemId) && guid(value.ownerId) && digest(value.sourceSha256), 'invalid reviewed unlisted source')
    return { itemId: value.itemId, ownerId: value.ownerId, sourceSha256: value.sourceSha256 }
  })
  unique(
    reviewedUnlistedItems.map(row => row.itemId),
    'duplicate reviewed item',
  )
  const sectorByEntry = new Map(sectors.map(row => [row.sourceEntry, row])),
    staticOrdinals = new Map(sectors.map(row => [row.sourceEntry, new Set<number>()])),
    selected = new Set<number>()
  const objects = array(input.objects, limits.maxObjects).map<OriginalOverlayGroundObject>(value => {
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
      'allocationIndex',
      'epoch',
    ])
    const span = sourceSpan(value.source),
      sector = value.sector === null ? null : coordinates(value.sector)
    check(
      (value.storage === 'static' || value.storage === 'mobile') &&
        safePath(value.sourceEntry) &&
        digest(value.sourceSha256) &&
        integer(value.typeId, 0, 17) &&
        value.type === ORIGINAL_OBJECT_SCHEMAS[value.typeId]?.name &&
        integer(value.prototypeId, 1) &&
        compatible(value.typeId, value.prototypeId) &&
        safePath(value.relativePath) &&
        value.relativePath.startsWith(`${mapName}/Sector/`) &&
        value.relativePath.endsWith('.json') &&
        typeof value.nonSpatialInventory === 'boolean' &&
        digest(value.projectedDocumentSha256),
      'invalid projected overlay object',
    )
    if (value.storage === 'static') {
      const supplier = sectorByEntry.get(value.sourceEntry),
        ordinals = staticOrdinals.get(value.sourceEntry)
      check(
        supplier &&
          ordinals &&
          sector &&
          integer(value.ordinal, 0, supplier.footerCount - 1) &&
          !ordinals.has(value.ordinal) &&
          integer(value.typeOrdinal, 0, 65535) &&
          value.allocationIndex === null &&
          value.epoch === null &&
          !value.nonSpatialInventory &&
          span.offset + span.length <= supplier.byteLength &&
          sector.x === supplier.sector.x &&
          sector.y === supplier.sector.y,
        'invalid static object census',
      )
      ordinals.add(value.ordinal)
    } else {
      check(
        sector === null &&
          value.typeOrdinal === null &&
          integer(value.allocationIndex, 0, allocations.length - 1) &&
          !selected.has(value.allocationIndex),
        'invalid mobile allocation selection',
      )
      const allocation = allocations[value.allocationIndex]!
      check(
        active.get(allocation.guid) === allocation.index &&
          value.epoch === allocation.epoch &&
          value.ordinal === allocation.creation.ordinal &&
          value.sourceEntry === allocation.creation.sourceEntry &&
          value.sourceSha256 === allocation.creation.sourceSha256 &&
          canonical(span) === canonical(allocation.creation.source) &&
          value.typeId === allocation.typeId &&
          value.prototypeId === allocation.prototypeId,
        'projected mobile differs from active creation record',
      )
      selected.add(allocation.index)
    }
    return {
      storage: value.storage,
      sourceEntry: value.sourceEntry,
      sourceSha256: value.sourceSha256,
      source: span,
      sector,
      ordinal: value.ordinal as number,
      typeOrdinal: value.typeOrdinal as number | null,
      type: value.type as string,
      typeId: value.typeId,
      prototypeId: value.prototypeId,
      relativePath: value.relativePath,
      nonSpatialInventory: value.nonSpatialInventory,
      projectedDocumentSha256: value.projectedDocumentSha256,
      allocationIndex: value.allocationIndex as number | null,
      epoch: value.epoch as number | null,
    }
  })
  unique(
    objects.map(row => row.relativePath),
    'duplicate projected path',
  )
  for (const sector of sectors)
    check(staticOrdinals.get(sector.sourceEntry)!.size === sector.footerCount, 'omitted SEC object')
  return freeze({
    format: 'openarcanum-original-ground-census',
    version: 3,
    sourceProfile: 'native-mobile-overlays-v1',
    ordering: 'source-overlay-state-only',
    mapName,
    sourceMapDirectory: directory,
    loadedSectorRegion,
    sectors,
    mobileState: {
      identity: mobile.identity,
      aggregate,
      mobileDifferences,
      mobileDeletions,
      dynamicMobiles,
      mapPatch,
      staticDifferences,
      allocations,
      events,
    },
    prototypes,
    reviewedUnlistedItems,
    objects,
  })
}

function stateMetadata(
  state: OriginalMobileState,
  staticDifferences: { status: 'absent' },
): OriginalOverlayGroundCensus['mobileState'] {
  const stage = (
    row: NonNullable<
      | OriginalMobileState['stages']['mobileDifferences']
      | OriginalMobileState['stages']['mobileDeletions']
      | OriginalMobileState['stages']['dynamicMobiles']
    >,
  ): OriginalOverlayStageSource => ({
    sourceEntry: row.sourceEntry,
    sha256: row.sourceSha256,
    byteLength: row.source.length,
    recordCount: 'objects' in row ? row.objects.length : row.records.length,
  })
  const aggregate = state.aggregate
  return {
    identity: state.identity,
    aggregate: {
      sourceEntry: aggregate.sourceEntry,
      sha256: aggregate.sourceSha256,
      byteLength: aggregate.source.length,
      header: aggregate.header,
      recordCount: aggregate.objects.length,
    },
    mobileDifferences: state.stages.mobileDifferences && stage(state.stages.mobileDifferences),
    mobileDeletions: state.stages.mobileDeletions && stage(state.stages.mobileDeletions),
    dynamicMobiles: state.stages.dynamicMobiles && stage(state.stages.dynamicMobiles),
    mapPatch: state.stages.mapPatch,
    staticDifferences,
    allocations: state.allocations.map(row => ({
      index: row.index,
      epoch: row.epoch,
      guid: row.guid,
      type: row.type,
      typeId: row.typeId,
      prototypeId: row.prototype,
      creation: { ...row.origin, sourceSha256: row.record.sourceSha256, source: row.record.source },
      differences: row.differences.map(diff => ({
        ordinal: diff.ordinal,
        sourceEntry: diff.difference.sourceEntry,
        sourceSha256: diff.sourceSha256,
        source: diff.source,
      })),
      terminalEventIndex: row.terminal?.index ?? null,
      ownFieldsSha256: hash(canonical(row.ownFields)),
      effectiveFieldsSha256: hash(canonical(row.effectiveFields)),
      fieldOriginsSha256: hash(canonical(row.fieldOrigins)),
    })),
    events: state.events,
  }
}

/** Candidate metadata; a genuine state is mandatory, but this is not a proof. */
export function prepareOriginalOverlayGroundCensus(
  options: PrepareOriginalOverlayGroundCensusOptions,
): OriginalOverlayGroundCensus {
  assertOriginalMobileState(options.mobileState)
  const state = options.mobileState,
    staticDifferences = absent(options.staticDifferences)
  const prototypes = new Map(state.prototypes.map(row => [row.prototype, row])),
    supplied = entries(options.prototypes, stateLimits.maxPrototypes)
  check(
    supplied.length === prototypes.size &&
      supplied.every(([id, row]) => prototypes.has(id) && canonical(row) === canonical(prototypes.get(id))),
    'prototype Map differs from captured state',
  )
  const sectors = array(options.sectors, limits.maxSectors) as unknown as OriginalSector[],
    projected = array(options.projectedEntities, limits.maxObjects) as unknown as OriginalEntityProjection[]
  const plan = planOriginalEntityRegion({
    mapName: options.mapName,
    loadedSectorRegion: options.loadedSectorRegion,
    census: originalMobileStateCensus(state),
    prototypes,
    includeNonSpatialInventory: true,
    reviewedUnlistedItems: options.reviewedUnlistedItems,
  })
  const byPath = new Map(projected.map(row => [row.relativePath, row])),
    rows: OriginalOverlayGroundObject[] = [],
    activeByRecord = new Map(state.active.map(row => [row.record, row])),
    nonSpatial = new Set(plan.nonSpatialEntities)
  check(byPath.size === projected.length, 'duplicate projected path')
  const add = (
    record: OriginalObjectRecord,
    context: { sector: { x: number; y: number }; ordinal: number; typeOrdinal: number } | null,
    allocation: OriginalMobileAllocation | null,
  ) => {
    const prototype = prototypes.get(record.prototype)
    check(prototype, 'missing captured static/mobile prototype')
    const fields = allocation ? allocation.effectiveFields : resolveOriginalNativeEntityFields(record, prototype)
    const location = originalEntityLocation(fields, context ?? undefined),
      id = originalEntityId(record, options.mapName, context ?? undefined)
    check(location, 'selected object lacks source LOCATION')
    const relativePath = `${options.mapName}/Sector/${Math.floor(location[0] / 64)}/${Math.floor(location[1] / 64)}/${record.type}/${id}.json`,
      projected = byPath.get(relativePath)
    check(
      projected &&
        projected.id === id &&
        projected.document.Base?.type === record.type &&
        projected.document.Base?.prototype === record.prototype,
      'projected effective identity differs',
    )
    check(
      projected.provenance.storage === record.storage &&
        projected.provenance.sourceEntry === record.sourceEntry &&
        projected.provenance.sourceSha256 === record.sourceSha256 &&
        canonical(projected.provenance.source) === canonical(record.source),
      'creation provenance differs',
    )
    if (allocation) {
      const lineage = projected.provenance.mobileState
      check(
        plain(lineage) &&
          lineage.identity === state.identity &&
          lineage.allocationIndex === allocation.index &&
          lineage.epoch === allocation.epoch,
        'effective projection lineage differs',
      )
    }
    byPath.delete(relativePath)
    rows.push({
      storage: context ? 'static' : 'mobile',
      sourceEntry: record.sourceEntry,
      sourceSha256: record.sourceSha256,
      source: record.source,
      sector: context ? { ...context.sector } : null,
      ordinal: context?.ordinal ?? allocation!.origin.ordinal,
      typeOrdinal: context?.typeOrdinal ?? null,
      type: record.type,
      typeId: record.typeId,
      prototypeId: record.prototype,
      relativePath,
      nonSpatialInventory: nonSpatial.has(relativePath),
      projectedDocumentSha256: documentHash(projected.document),
      allocationIndex: allocation?.index ?? null,
      epoch: allocation?.epoch ?? null,
    })
  }
  for (const sector of sectors) {
    check(sector.objects.length === sector.footerCount, 'SEC footer differs')
    sector.objects.forEach((record, ordinal) => {
      check(
        record.storage === 'static' && record.sourceEntry === sector.sourceEntry && record.ordinal === ordinal,
        'SEC source ordinal differs',
      )
      add(record, { sector: sector.sector, ordinal, typeOrdinal: record.typeOrdinal }, null)
    })
  }
  for (const mobile of plan.selected) {
    const allocation = activeByRecord.get(mobile.record)
    check(allocation, 'selected record lacks active allocation')
    add(mobile.record, null, allocation)
  }
  check(byPath.size === 0, 'projected objects exceed selected source closure')
  return readOriginalOverlayGroundCensus({
    format: 'openarcanum-original-ground-census',
    version: 3,
    sourceProfile: 'native-mobile-overlays-v1',
    ordering: 'source-overlay-state-only',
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
    mobileState: stateMetadata(state, staticDifferences),
    prototypes: state.prototypes
      .map(row => ({
        sourceEntry: row.sourceEntry,
        sha256: row.sourceSha256,
        byteLength: row.source.length,
        prototypeId: row.prototype,
        typeId: row.typeId,
      }))
      .sort((a, b) => compare(a.sourceEntry, b.sourceEntry)),
    reviewedUnlistedItems: plan.reviewedUnlistedItems,
    objects: rows.sort(
      (a, b) =>
        compare(a.storage, b.storage) || compare(a.sourceEntry, b.sourceEntry) || a.source.offset - b.source.offset,
    ),
  })
}

const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object
const byteLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!,
  byteOffset = Object.getOwnPropertyDescriptor(typedArray, 'byteOffset')!.get!,
  backing = Object.getOwnPropertyDescriptor(typedArray, 'buffer')!.get!
function sourceBytes(input: unknown, ref: OriginalGroundCensusSource, total: { value: number }): OriginalEntitySource {
  exact(input, ['sourceEntry', 'bytes'])
  check(
    input.sourceEntry === ref.sourceEntry && !types.isProxy(input.bytes) && input.bytes instanceof Uint8Array,
    'source bundle identity differs',
  )
  const length = byteLength.call(input.bytes) as number
  check(length === ref.byteLength, 'source size differs')
  total.value += length
  check(total.value <= limits.maxSourceBytes, 'source closure exceeds bound')
  const bytes = Buffer.from(
    Buffer.from(backing.call(input.bytes) as ArrayBuffer, byteOffset.call(input.bytes) as number, length),
  )
  check(hash(bytes) === ref.sha256, 'source hash differs')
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
    check(ref, 'missing or repeated source')
    byEntry.delete(ref.sourceEntry)
    return sourceBytes(row, ref, total)
  })
}
/** Reparse all suppliers and rebuild state; never trust merged/reencoded MOBs. */
export function verifyOriginalOverlayGroundCensusSourceBundle(
  input: unknown,
  bundle: OriginalOverlayGroundCensusSourceBundle,
): OriginalOverlayGroundCensusProof {
  exact(bundle, [
    'sectorSources',
    'aggregateSource',
    'mobileDifferences',
    'mobileDeletions',
    'dynamicMobiles',
    'prototypeSources',
    'resolveArt',
    'projectedDocuments',
  ])
  const census = readOriginalOverlayGroundCensus(input),
    total = { value: 0 },
    sectorSources = sourceList(bundle.sectorSources, census.sectors, total),
    aggregateSource = sourceBytes(bundle.aggregateSource, census.mobileState.aggregate, total),
    prototypeSources = sourceList(bundle.prototypeSources, census.prototypes, total)
  const optional = (source: OriginalEntitySource | null, ref: OriginalOverlayStageSource | null) => {
    if (ref === null) {
      check(source === null, 'undeclared overlay supplier')
      return null
    }
    check(source !== null, 'missing present overlay supplier')
    return sourceBytes(source, ref, total)
  }
  const mobileDifferences = optional(bundle.mobileDifferences, census.mobileState.mobileDifferences),
    mobileDeletions = optional(bundle.mobileDeletions, census.mobileState.mobileDeletions),
    dynamicMobiles = optional(bundle.dynamicMobiles, census.mobileState.dynamicMobiles)
  check(
    !types.isProxy(bundle.resolveArt) && typeof bundle.resolveArt === 'function',
    'synchronous ART resolver required',
  )
  const resolveArt = bundle.resolveArt
  const actualRows = entries(bundle.projectedDocuments, limits.maxObjects),
    actual = new Map(
      actualRows.map(([path, doc]) => {
        check(safePath(path), 'invalid projected path')
        return [path, canonical(doc, limits.maxDocumentBytes)] as const
      }),
    )
  check(actual.size === census.objects.length, 'projected document census differs')
  const sectors = sectorSources.map(row => freeze(parseOriginalSector(row.bytes, row.sourceEntry))),
    parsedPrototypes = new Map<number, OriginalObjectRecord>()
  for (const row of prototypeSources) {
    const prototype = parseOriginalPrototype(row.bytes, row.sourceEntry)
    check(!parsedPrototypes.has(prototype.prototype), 'duplicate parsed prototype identity')
    parsedPrototypes.set(prototype.prototype, prototype)
  }
  const state = prepareOriginalMobileState({
    aggregateSource,
    mobileDifferences,
    mobileDeletions,
    dynamicMobiles,
    mapPatch: { status: 'absent' },
    prototypes: parsedPrototypes,
  })
  const prototypes = new Map(state.prototypes.map(row => [row.prototype, row]))
  const projected = prepareOriginalEntityRegionFromCensus({
    mapName: census.mapName,
    loadedSectorRegion: census.loadedSectorRegion,
    census: originalMobileStateCensus(state),
    prototypes,
    statics: sectors.flatMap(sector =>
      sector.objects.map(record => ({ record, context: { sector: sector.sector, ordinal: record.ordinal } })),
    ),
    includeNonSpatialInventory: true,
    reviewedUnlistedItems: census.reviewedUnlistedItems,
    resolveArt: (raw, field, record) => {
      const resolved = resolveArt(raw, field, freeze(record))
      if (resolved && typeof resolved === 'object' && types.isPromise(resolved)) {
        void Promise.resolve(resolved).catch(() => {})
        return fail('ART resolver must finish synchronously')
      }
      check(plain(resolved), 'plain synchronous ART output required')
      const then = Object.getOwnPropertyDescriptor(resolved, 'then')
      if (then && Object.hasOwn(then, 'value') && typeof then.value === 'function') {
        void Promise.resolve(resolved).catch(() => {})
        return fail('ART resolver must finish synchronously')
      }
      return JSON.parse(canonical(resolved, limits.maxDocumentBytes)) as Readonly<Record<string, unknown>>
    },
  })
  const expected = prepareOriginalOverlayGroundCensus({
    mapName: census.mapName,
    sourceMapDirectory: census.sourceMapDirectory,
    loadedSectorRegion: census.loadedSectorRegion,
    sectors,
    mobileState: state,
    prototypes,
    projectedEntities: projected.entities,
    reviewedUnlistedItems: census.reviewedUnlistedItems,
    staticDifferences: { status: 'absent' },
  })
  check(canonical(census) === canonical(expected), 'descriptor differs from complete overlay source projection')
  const actualByPath = new Map(census.objects.map(row => [row.relativePath, row])),
    staticRecords = new Map<string, OriginalObjectRecord>()
  const key = (row: { sourceEntry: string; source: { offset: number; length: number } }) =>
    JSON.stringify([row.sourceEntry, row.source.offset, row.source.length])
  for (const sector of sectors) for (const record of sector.objects) staticRecords.set(key(record), record)
  const verified: VerifiedOriginalOverlayGroundObject[] = projected.entities.map(projected => {
    const row = actualByPath.get(projected.relativePath),
      allocation =
        row?.allocationIndex === null || row?.allocationIndex === undefined
          ? null
          : state.allocations[row.allocationIndex]
    const record = allocation?.record ?? (row && staticRecords.get(key(row))),
      prototype = row && prototypes.get(row.prototypeId)
    check(
      row &&
        record &&
        prototype &&
        actual.get(row.relativePath) === canonical(projected.document, limits.maxDocumentBytes),
      'actual converted document differs from overlay source',
    )
    return {
      census: row,
      record,
      prototype,
      allocation,
      effectiveFields: allocation?.effectiveFields ?? resolveOriginalNativeEntityFields(record, prototype),
      projectedDocument: projected.document,
    }
  })
  const proof = freeze({
    identity: hash(canonical(census)),
    census,
    objects: verified,
    mobileState: state,
    prototypeRecords: state.prototypes,
  }) as unknown as OriginalOverlayGroundCensusProof
  proofs.add(proof)
  lookups.set(proof, new Map(proof.objects.map(row => [row.census.relativePath, row])))
  return proof
}
export function assertOriginalOverlayGroundCensusProof(
  value: unknown,
): asserts value is OriginalOverlayGroundCensusProof {
  check(value && typeof value === 'object' && proofs.has(value), 'unminted overlay source proof')
}
export function originalOverlayGroundCensusObject(
  proof: OriginalOverlayGroundCensusProof,
  path: string,
): VerifiedOriginalOverlayGroundObject | null {
  assertOriginalOverlayGroundCensusProof(proof)
  return lookups.get(proof)!.get(path) ?? null
}
export function matchesOriginalOverlayGroundCensusDocument(
  proof: OriginalOverlayGroundCensusProof,
  path: string,
  document: unknown,
): boolean {
  const row = originalOverlayGroundCensusObject(proof, path)
  if (!row) return false
  try {
    return documentHash(document) === row.census.projectedDocumentSha256
  } catch {
    return false
  }
}
