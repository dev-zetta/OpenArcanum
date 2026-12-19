// SPDX-License-Identifier: GPL-3.0-or-later
import {
  callbackFreeMetadataOwn,
  callbackFreeMetadataWeakMap,
  callbackFreeMetadataWeakRef,
  callbackFreeMetadataMap,
  callbackFreeMetadataUnavailable,
} from './AuthorityCallbackFreeMetadata'
import {
  isOriginalRuntimeInitialRowsMetadataCallbackFree,
  isOriginalRuntimeInitialRowCurrentMetadataCallbackFree,
} from './OriginalRuntimeReferences'
import { isOriginalGroundSourcesMetadataCallbackFree } from './OriginalGroundSources'
import {
  captureOriginalRuntimeInitialRowsPlanningLifetime,
  assertOriginalRuntimeInitialRowsPlanningLifetime,
  disposeOriginalRuntimeInitialRowsPlanningLifetime,
  type OriginalRuntimeInitialRowsPlanningLifetime,
} from './OriginalRuntimeReferences'
import {
  captureOriginalGroundSourcesPlanningLifetime,
  assertOriginalGroundSourcesPlanningLifetime,
  disposeOriginalGroundSourcesPlanningLifetime,
  type OriginalGroundSourcesPlanningLifetime,
} from './OriginalGroundSources'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningMap,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import {
  ORIGINAL_OBJECT_SCHEMAS,
  type OriginalFieldValue,
  type OriginalObjectId,
  type OriginalObjectRecord,
} from '@openarcanum/original-formats/maps/OriginalObject'
import {
  ORIGINAL_SCALAR_REFERENCE_FIELDS,
  ORIGINAL_ARRAY_REFERENCE_FIELDS,
} from '@openarcanum/original-formats/maps/OriginalObjectReferences'
import type { OriginalMobileAllocation } from '@openarcanum/original-formats/maps/OriginalMobileState'
import type { VerifiedOriginalGroundObject } from '@openarcanum/original-formats/maps/OriginalGroundCensus'
import Manager from '../../shared/entity/Manager'
import type { AuthorityEntity } from './AuthorityTypes'
import {
  assertOriginalGroundSources,
  assertOriginalGroundSourcesInitialManager,
  type OriginalGroundSources,
} from './OriginalGroundSources'
import {
  readOriginalRuntimeInitialRows,
  reviewOriginalRuntimeInitialRow,
  type OriginalRuntimeInitialRows,
  type OriginalRuntimeInitialRow,
} from './OriginalRuntimeReferences'
import { matchesOriginalSourceEntity } from './OriginalSourceEntity'
import { insertOriginalGroundObject, type OriginalGroundOrderObject } from './OriginalGroundObjectOrder'
import { originalObjectIdStaticDomain } from './OriginalCurrentObjectId'
import type { RawEntityDocument } from '../../shared/entity/EntityData'

type Point = readonly [number, number]
export interface OriginalSourceHistoryObject extends OriginalGroundOrderObject {
  /** Exact folded source SPELL_FLAGS. Source-only allocations have no live
   * Spell component; this is provenance, not an execution capability. */
  readonly spellFlags: number
  /** Exact branded initial-row key, never an Entity ID or native handle. */
  readonly key: string
  readonly mapId: string
  readonly sourcePath: string | null
  readonly kind: 'mobile' | 'static'
  readonly prototypeId: number
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly source: Readonly<{ offset: number; length: number }>
  readonly location: Point
  readonly allocationIndex: number | null
  readonly sourceEpoch: number | null
  readonly rawObjectId: string
  readonly temporaryId: number | null
}
export interface OriginalSourceCacheOperation {
  readonly operation: 'insert' | 'remove'
  /** Allocation identity survives a delete/reallocate of the same GUID. */
  readonly allocationKey: string
  readonly rowKey: string | null
  readonly rawObjectId: string
  readonly stage: 'aggregate' | 'difference' | 'deletion' | 'dynamic' | 'sector-base'
  readonly ordinal: number
  readonly allocationIndex: number | null
  readonly sourceEpoch: number | null
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly source: Readonly<{ offset: number; length: number }>
}
export interface OriginalSourceHistorySector {
  readonly mapId: string
  readonly sourceEntry: string
  readonly sourceSha256: string
  /** Runtime sector axes. Original SEC coordinates are retained separately. */
  readonly sector: Point
  readonly originalSector: Readonly<{ x: number; y: number }>
  readonly readMode: 'ordinary-base-no-rebase'
  readonly footerCount: number
  /** Exact F1350 source read subsequence, including TEMP_ID assignment. */
  readonly staticRows: readonly string[]
  /** F1CD0 visits Find head first; only its eligible insertion subsequence. */
  readonly foldedRows: readonly string[]
  readonly findRows: readonly string[]
  readonly loaded: readonly Readonly<{ location: Point; rows: readonly string[] }>[]
  readonly cacheInsertions: readonly OriginalSourceCacheOperation[]
}
export interface OriginalSourceHistoryMap {
  readonly mapId: string
  readonly sourceVersion: 2 | 3
  readonly sourceIdentity: string
  readonly mobileOperations: readonly OriginalSourceCacheOperation[]
  /** Source read ordering within each sector, not a global acquire schedule. */
  readonly sectors: readonly OriginalSourceHistorySector[]
  readonly find: readonly Readonly<{ sector: Point; rows: readonly string[] }>[]
}
export interface OriginalSourceHistoryCache {
  readonly profile: 'distinct-source-instance-keys-v1'
  /** The admitted boundary is after source read/fold and before any observer
   * or queued callback. It is not a claim about elapsed retail startup. */
  readonly noBootstrapObserver: true
  readonly nativeAllocationOrder: false
  readonly prototypeChronology: false
  readonly maps: readonly Readonly<{
    mapId: string
    mobile: readonly OriginalSourceCacheOperation[]
    sectors: readonly Readonly<{
      sourceEntry: string
      sector: Point
      insertions: readonly OriginalSourceCacheOperation[]
    }>[]
  }>[]
}
export interface OriginalSourceHistory {
  readonly profile: 'original-source-link-history-v1'
  readonly version: 1
  readonly identity: string
  readonly objects: readonly OriginalSourceHistoryObject[]
  readonly maps: readonly OriginalSourceHistoryMap[]
  readonly summary: Readonly<{
    maps: number
    activeMobiles: number
    retiredMobileAllocations: number
    staticRecords: number
    selectedBindings: number
    sourceOnlyTargets: number
    loadedLinks: number
    findLinks: number
    ownGuidReferences: number
    distinctInstanceKeys: number
    globalAcquireChronology: false
    nativeAllocationOrder: false
    fullNativeBootstrap: false
  }>
  dispose(): void
}
interface Binding {
  readonly sources: WeakRef<OriginalGroundSources>
  readonly initialRows: WeakRef<OriginalRuntimeInitialRows>
  readonly manager: WeakRef<Manager>
  readonly byKey: Map<string, OriginalSourceHistoryObject>
  readonly cache: OriginalSourceHistoryCache
}
interface Facts {
  readonly type: number
  readonly baseFlags: number
  readonly spellFlags: number
  readonly screenOffset: Point
  readonly currentArtId: number
  readonly sceneryFlags?: number
  readonly location: Point
}
interface Mobile {
  readonly key: string
  readonly index: number
  readonly epoch: number
  readonly record: OriginalObjectRecord
  readonly prototype: OriginalObjectRecord
  readonly allocation: OriginalMobileAllocation | null
  facts: Facts
  active: boolean
}
const bindings = new WeakMap<object, Binding>()
const PROFILE = 'original-source-link-history-v1' as const
const LIMIT = 100000
const REFERENCE_FIELDS = Object.freeze(
  ORIGINAL_OBJECT_SCHEMAS.map(schema =>
    Object.freeze(
      schema.sections
        .flatMap(section => section.fields)
        .filter(
          field =>
            (ORIGINAL_SCALAR_REFERENCE_FIELDS as readonly number[]).includes(field.id) ||
            (ORIGINAL_ARRAY_REFERENCE_FIELDS as readonly number[]).includes(field.id),
        ),
    ),
  ),
)
const fail = (detail: string): never => {
  throw Object.assign(new Error(`Original source history: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_SOURCE_HISTORY' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const point = (x: number, y: number): Point => Object.freeze([x, y])
const sectorAt = (location: Point): Point => point(Math.floor(location[0] / 64), Math.floor(location[1] / 64))
const keyAt = (location: Point) => JSON.stringify(location)
const same = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1]
const signature = (
  mapId: string,
  record: { sourceEntry: string; sourceSha256: string; source: { offset: number; length: number } },
  index: number | null,
  epoch: number | null,
) =>
  JSON.stringify([
    mapId,
    record.sourceEntry,
    record.source.offset,
    record.source.length,
    record.sourceSha256,
    index,
    epoch,
  ])
function signed(value: OriginalFieldValue | undefined, name: string): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    `source ${name} must be signed32`,
  )
  return value
}
function word(value: OriginalFieldValue | undefined, name: string): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0xffffffff,
    `source ${name} must be a DWORD`,
  )
  return value >>> 0
}
function location(value: OriginalFieldValue | undefined): Point {
  check(value && typeof value === 'object' && value.kind === 'int64', 'source LOCATION must retain both words')
  return point(value.high, value.low)
}
function initialFacts(record: OriginalObjectRecord, prototype: OriginalObjectRecord): Facts {
  // Ordering fields are in the common Base physical slots for all18 types.
  // Do not clone each prototype's complete effective-field graph.
  const field = (name: string) => (Object.hasOwn(record.fields, name) ? record.fields[name] : prototype.fields[name])
  return Object.freeze({
    type: record.typeId,
    baseFlags: word(field('FLAGS'), 'FLAGS'),
    spellFlags: word(field('SPELL_FLAGS'), 'SPELL_FLAGS'),
    location: location(field('LOCATION')),
    screenOffset: point(signed(field('OFFSET_X'), 'OFFSET_X'), signed(field('OFFSET_Y'), 'OFFSET_Y')),
    currentArtId: word(field('CURRENT_AID'), 'CURRENT_AID'),
    ...(record.typeId === 3 ? { sceneryFlags: word(field('SCENERY_FLAGS'), 'SCENERY_FLAGS') } : {}),
  })
}
function changedFacts(before: Facts, fields: Readonly<Record<string, OriginalFieldValue>>): Facts {
  return Object.freeze({
    ...before,
    ...(Object.hasOwn(fields, 'FLAGS') ? { baseFlags: word(fields.FLAGS, 'FLAGS') } : {}),
    ...(Object.hasOwn(fields, 'SPELL_FLAGS') ? { spellFlags: word(fields.SPELL_FLAGS, 'SPELL_FLAGS') } : {}),
    ...(Object.hasOwn(fields, 'LOCATION') ? { location: location(fields.LOCATION) } : {}),
    ...(Object.hasOwn(fields, 'CURRENT_AID') ? { currentArtId: word(fields.CURRENT_AID, 'CURRENT_AID') } : {}),
    screenOffset: point(
      Object.hasOwn(fields, 'OFFSET_X') ? signed(fields.OFFSET_X, 'OFFSET_X') : before.screenOffset[0],
      Object.hasOwn(fields, 'OFFSET_Y') ? signed(fields.OFFSET_Y, 'OFFSET_Y') : before.screenOffset[1],
    ),
    ...(before.type === 3 && Object.hasOwn(fields, 'SCENERY_FLAGS')
      ? { sceneryFlags: word(fields.SCENERY_FLAGS, 'SCENERY_FLAGS') }
      : {}),
  })
}
const isStatic = (facts: Facts) => originalObjectIdStaticDomain(facts.type) && (facts.baseFlags & 0x2000) === 0
function sourceOrdinal(object: VerifiedOriginalGroundObject): number {
  const ordinal = object.census.ordinal
  check(
    typeof ordinal === 'number' && Number.isInteger(ordinal) && ordinal >= 0 && ordinal < LIMIT,
    'static source requires an explicit bounded serialized ordinal',
  )
  return ordinal
}
function sourceReferences(
  typeId: number,
  own: Readonly<Record<string, OriginalFieldValue>>,
  visit: (id: OriginalObjectId) => void,
): void {
  for (const field of REFERENCE_FIELDS[typeId]!) {
    if (!Object.hasOwn(own, field.name)) continue
    const value = own[field.name]
    if (value === null) continue
    if (field.storage === 'h') {
      check(value && typeof value === 'object' && 'raw' in value, 'owned scalar reference differs from schema')
      visit(value as OriginalObjectId)
    } else {
      check(
        value && typeof value === 'object' && value.kind === 'sparse-array',
        'owned array reference differs from schema',
      )
      for (const entry of value.entries) {
        check(typeof entry.value !== 'string', 'owned reference array contains raw scalar')
        visit(entry.value)
      }
    }
  }
}
function live(value: OriginalSourceHistory, initialRows?: OriginalRuntimeInitialRows, manager?: Manager): Binding {
  const binding = value && typeof value === 'object' ? bindings.get(value) : undefined
  const rows = binding?.initialRows.deref(),
    owner = binding?.manager.deref(),
    sources = binding?.sources.deref()
  check(
    binding && rows && owner && sources && (!initialRows || rows === initialRows) && (!manager || manager === owner),
    'unminted, foreign or disposed history',
  )
  assertOriginalGroundSources(sources)
  readOriginalRuntimeInitialRows(rows, owner)
  return binding
}
export function readOriginalSourceHistory(
  value: OriginalSourceHistory,
  initialRows: OriginalRuntimeInitialRows,
  manager: Manager,
): readonly OriginalSourceHistoryMap[] {
  live(value, initialRows, manager)
  return value.maps
}
export function readOriginalSourceHistoryCache(
  value: OriginalSourceHistory,
  initialRows: OriginalRuntimeInitialRows,
  manager: Manager,
): OriginalSourceHistoryCache {
  return live(value, initialRows, manager).cache
}
/** Only the completed ordinary F1350 base stream is currently admitted. A DIF
 * stream consumes even Extinct ordinals, but no source-DIF supplier is present
 * in these profiles, so it is never silently treated as the base stream. */
export function readOriginalSourceHistoryTemporaryId(
  value: OriginalSourceHistory,
  initialRows: OriginalRuntimeInitialRows,
  rowKey: string,
  actor?: AuthorityEntity,
): number | null {
  const binding = live(value, initialRows),
    row = reviewOriginalRuntimeInitialRow(initialRows, rowKey, actor)
  const history = binding.byKey.get(row.key)
  return history?.kind === 'static' ? history.temporaryId : null
}
/** A folded immutable source scalar, reviewed through the actual source-row
 * capability. It must not replace a current executable actor's Spell flags. */
export function readOriginalSourceHistorySpellFlags(
  value: OriginalSourceHistory,
  initialRows: OriginalRuntimeInitialRows,
  manager: Manager,
  rowKey: string,
): number {
  const binding = live(value, initialRows, manager),
    initial = reviewOriginalRuntimeInitialRow(initialRows, rowKey),
    row = binding.byKey.get(initial.key)
  check(row, 'source SPELL_FLAGS row is unavailable')
  return row.spellFlags
}
function capability(metadata: Omit<OriginalSourceHistory, 'profile' | 'version' | 'dispose'>): OriginalSourceHistory {
  const cap: OriginalSourceHistory = Object.freeze({
    ...metadata,
    profile: PROFILE,
    version: 1,
    dispose() {
      const binding = bindings.get(cap)
      if (!binding) return
      binding.byKey.clear()
      bindings.delete(cap)
    },
  })
  return cap
}

/** Optional native-history admission over an already branded source proof.
 * Legitimate source worlds outside this certificate's closed paths retain
 * their existing modern services without being granted native history.
 * Forged source objects still throw; no validation exception is swallowed.
 * The current v3 proof admits absent static DIF/map.patch by construction. */
export function supportsOriginalSourceHistory(sources: OriginalGroundSources): boolean {
  assertOriginalGroundSources(sources)
  const activeKeys = new Set<string>(),
    historicalMaps = new Map<string, string>()
  for (const { mapId, proof } of sources.maps) {
    if (!('prototypeRecords' in proof && ('mobileAggregate' in proof || 'mobileState' in proof))) return false
    const history =
        'mobileState' in proof
          ? proof.mobileState.allocations.map(row => ({
              record: row.record,
              ownFields: row.ownFields,
              active: row.terminal === null,
            }))
          : proof.mobileAggregate.objects.map(record => ({ record, ownFields: record.fields, active: true })),
      active = history.filter(row => row.active),
      mobileKeys = new Set<string>()
    for (const { record } of history) {
      if (record.serializedId.kind !== 'guid') return false
      const key = record.serializedId.id,
        before = historicalMaps.get(key)
      if (before !== undefined && before !== mapId) return false
      historicalMaps.set(key, mapId)
    }
    for (const { record } of active) {
      if (record.serializedId.kind !== 'guid' || activeKeys.has(record.serializedId.id)) return false
      activeKeys.add(record.serializedId.id)
      mobileKeys.add(record.serializedId.id)
    }
    let supported = true
    for (const row of active)
      sourceReferences(row.record.typeId, row.ownFields, id => {
        if (id.kind !== 'null' && (id.kind !== 'guid' || !mobileKeys.has(id.id))) supported = false
      })
    if (!supported) return false
    const sectors = new Map(proof.census.sectors.map(row => [row.sourceEntry, row.sector]))
    for (const object of proof.objects)
      if (object.record.storage === 'static') {
        const facts = initialFacts(object.record, object.prototype),
          sector = sectors.get(object.record.sourceEntry)
        if (
          !isStatic(facts) ||
          (facts.baseFlags & 0x1000) !== 0 ||
          !sector ||
          !same(sectorAt(facts.location), point(sector.y, sector.x))
        )
          return false
        sourceReferences(object.record.typeId, object.record.fields, id => {
          if (id.kind !== 'null') supported = false
        })
        const id = object.record.serializedId
        if (!supported || (id.kind !== 'null' && id.kind !== 'guid')) return false
        if (id.kind === 'guid') {
          if (activeKeys.has(id.id) || (historicalMaps.has(id.id) && historicalMaps.get(id.id) !== mapId)) return false
          activeKeys.add(id.id)
          historicalMaps.set(id.id, mapId)
        }
      }
  }
  return true
}

/** Replay supplied native source phases from an empty instance/Find boundary,
 * then each ordinary base SEC's exact read and fold subsequence. No user list
 * of insertion IDs, census sort, native handle, or final-pose sort is trusted.
 *
 * Admission proves sector-local commutation: every SEC object is non-Dynamic
 * static, not Inventory, has no reached own lookup, and remains in its source
 * sector. Thus its Find writes cannot change another sector's fold subsequence.
 * Mobile GUID own lookups already target the completed active mobile set.
 * Distinct GUID keys make the final sorted E4FD0 instance-cache mapping commute
 * across SEC partitions. No callback/queue observer runs at this modeled
 * source boundary. Actual acquire scheduling, animation/event effects, PRO
 * load order, native slot numbers and complete bootstrap are not asserted.
 */
export function captureOriginalSourceHistory(
  sources: OriginalGroundSources,
  initialRows: OriginalRuntimeInitialRows,
  manager: Manager,
): OriginalSourceHistory {
  assertOriginalGroundSources(sources)
  check(
    manager instanceof Manager && manager.gameEngine.options.headless === true && manager.systems.size === 0,
    'real headless Manager required',
  )
  assertOriginalGroundSourcesInitialManager(sources, manager)
  const initial = readOriginalRuntimeInitialRows(initialRows, manager),
    bySignature = new Map(initial.map(row => [signature(row.mapId, row, row.allocationIndex, row.sourceEpoch), row])),
    objects: OriginalSourceHistoryObject[] = [],
    maps: OriginalSourceHistoryMap[] = [],
    entitiesByPath = new Map([...manager.entities.values()].map(entity => [entity.sourcePath, entity])),
    semanticGuids = new Set<string>(),
    guidMaps = new Map<string, string>()
  let activeMobiles = 0,
    retired = 0,
    staticRecords = 0,
    ownGuidReferences = 0,
    loadedLinks = 0,
    findLinks = 0
  for (const sourceMap of sources.maps) {
    const proof = sourceMap.proof,
      mapId = sourceMap.mapId
    check(
      'prototypeRecords' in proof && ('mobileAggregate' in proof || 'mobileState' in proof),
      'editor-file profile has no admitted complete native read chronology',
    )
    const prototypes = new Map(proof.prototypeRecords.map(row => [row.prototype, row])),
      find = new Map<string, Mobile[]>(),
      mobiles = new Map<number, Mobile>(),
      active = new Map<string, Mobile>(),
      mobileOperations: OriginalSourceCacheOperation[] = [],
      rowFor = (record: OriginalObjectRecord, index: number | null, epoch: number | null) =>
        bySignature.get(signature(mapId, record, index, epoch))
    const projections = new Map(proof.objects.map(row => [row.census.relativePath, row])),
      staticSources = new Map<string, VerifiedOriginalGroundObject[]>()
    for (const object of proof.objects)
      if (object.record.storage === 'static') {
        const rows = staticSources.get(object.record.sourceEntry) ?? []
        rows.push(object)
        staticSources.set(object.record.sourceEntry, rows)
      }
    const unlink = (mobile: Mobile) => {
      const key = keyAt(sectorAt(mobile.facts.location)),
        rows = find.get(key)
      check(rows && rows.includes(mobile), 'source Find detach lacks its earlier attach')
      const next = rows.filter(row => row !== mobile)
      if (next.length) find.set(key, next)
      else find.delete(key)
    }
    const attach = (mobile: Mobile) => {
      const key = keyAt(sectorAt(mobile.facts.location))
      find.set(key, [mobile, ...(find.get(key) ?? [])])
    }
    const cache = (
      mobile: Mobile,
      operation: 'insert' | 'remove',
      stage: OriginalSourceCacheOperation['stage'],
      ordinal: number,
      source: { sourceEntry: string; sourceSha256: string; source: { offset: number; length: number } },
    ) => {
      const row = rowFor(mobile.record, mobile.index, mobile.epoch)
      mobileOperations.push(
        Object.freeze({
          operation,
          allocationKey: mobile.key,
          rowKey: row?.key ?? null,
          rawObjectId: mobile.record.serializedId.raw,
          stage,
          ordinal,
          allocationIndex: mobile.index,
          sourceEpoch: mobile.epoch,
          sourceEntry: source.sourceEntry,
          sourceSha256: source.sourceSha256,
          source: Object.freeze({ ...source.source }),
        }),
      )
    }
    const allocate = (
      record: OriginalObjectRecord,
      index: number,
      epoch: number,
      allocation: OriginalMobileAllocation | null,
    ) => {
      check(
        record.serializedId.kind === 'guid' && !active.has(record.serializedId.id),
        'native mobile read requires a distinct current GUID',
      )
      check(
        !guidMaps.has(record.serializedId.id) || guidMaps.get(record.serializedId.id) === mapId,
        'source cache histories overlap a semantic GUID across maps',
      )
      guidMaps.set(record.serializedId.id, mapId)
      const prototype = prototypes.get(record.prototype)
      check(prototype, 'mobile prototype source is absent')
      const mobile: Mobile = {
        key: signature(mapId, record, index, epoch),
        index,
        epoch,
        record,
        prototype,
        allocation,
        facts: initialFacts(record, prototype),
        active: true,
      }
      mobiles.set(index, mobile)
      active.set(record.serializedId.id, mobile)
      attach(mobile)
      cache(mobile, 'insert', allocation?.origin.stage ?? 'aggregate', allocation?.origin.ordinal ?? index, record)
    }
    if ('mobileState' in proof) {
      const state = proof.mobileState
      for (const event of state.events) {
        if (event.operation === 'allocate') {
          const allocation = state.allocations[event.allocationIndex!]
          check(allocation, 'allocation event target absent')
          allocate(allocation.record, allocation.index, allocation.epoch, allocation)
        } else if (event.operation === 'difference') {
          const mobile = mobiles.get(event.allocationIndex!)
          check(mobile?.active, 'difference requires a current allocation')
          const difference = state.stages.mobileDifferences?.records[event.ordinal]
          check(difference, 'difference event frame absent')
          const next = changedFacts(mobile.facts, difference.difference.fields),
            moved = !same(sectorAt(next.location), sectorAt(mobile.facts.location))
          if (moved) unlink(mobile)
          mobile.facts = next
          if (moved) attach(mobile)
        } else if (event.operation !== 'delete-missing') {
          const mobile = mobiles.get(event.allocationIndex!)
          check(
            mobile?.active && mobile.record.serializedId.kind === 'guid',
            'retirement requires a current allocation',
          )
          unlink(mobile)
          mobile.active = false
          active.delete(mobile.record.serializedId.id)
          cache(mobile, 'remove', event.stage, event.ordinal, event)
          retired++
        }
      }
    } else proof.mobileAggregate.objects.forEach(record => allocate(record, record.ordinal, 0, null))
    const retain = (
      record: OriginalObjectRecord,
      facts: Facts,
      initialRow: OriginalRuntimeInitialRow,
      kind: 'mobile' | 'static',
      temporaryId: number | null,
    ) => {
      check(
        initialRow.kind === kind &&
          initialRow.rawObjectId === record.serializedId.raw &&
          initialRow.typeId === record.typeId &&
          initialRow.prototypeId === record.prototype,
        'branded initial row differs from exact source allocation',
      )
      if (initialRow.sourcePath !== null) {
        const entity = entitiesByPath.get(initialRow.sourcePath) as unknown as AuthorityEntity | undefined
        check(entity, 'selected source allocation is missing')
        reviewOriginalRuntimeInitialRow(initialRows, initialRow.key, entity)
        const projected = projections.get(initialRow.sourcePath)
        check(
          projected && matchesOriginalSourceEntity(entity, projected.projectedDocument as unknown as RawEntityDocument),
          'selected initial projection changed before history capture',
        )
      }
      const result: OriginalSourceHistoryObject = Object.freeze({
        ...facts,
        id: initialRow.key,
        key: initialRow.key,
        mapId,
        sourcePath: initialRow.sourcePath,
        kind,
        prototypeId: record.prototype,
        sourceEntry: record.sourceEntry,
        sourceSha256: record.sourceSha256,
        source: Object.freeze({ ...record.source }),
        allocationIndex: initialRow.allocationIndex,
        sourceEpoch: initialRow.sourceEpoch,
        rawObjectId: record.serializedId.raw,
        temporaryId,
      })
      objects.push(result)
      return result
    }
    const activeRows = new Map<Mobile, OriginalSourceHistoryObject>()
    for (const mobile of mobiles.values())
      if (mobile.active) {
        const row = rowFor(mobile.record, mobile.index, mobile.epoch)
        check(row && mobile.record.serializedId.kind === 'guid', 'active mobile initial row missing')
        check(!semanticGuids.has(mobile.record.serializedId.id), 'duplicate active source GUID')
        semanticGuids.add(mobile.record.serializedId.id)
        sourceReferences(mobile.record.typeId, mobile.allocation?.ownFields ?? mobile.record.fields, id => {
          if (id.kind === 'null') return
          check(
            id.kind === 'guid' && active.has(id.id),
            'mobile postpass requires an already-active mobile GUID; no sector/cache fallback admitted',
          )
          ownGuidReferences++
        })
        activeRows.set(mobile, retain(mobile.record, mobile.facts, row, 'mobile', null))
        activeMobiles++
      }
    const sectors: OriginalSourceHistorySector[] = []
    for (const supplier of proof.census.sectors) {
      const cell = point(supplier.sector.y, supplier.sector.x),
        cellKey = keyAt(cell),
        statics = (staticSources.get(supplier.sourceEntry) ?? []).sort((a, b) => sourceOrdinal(a) - sourceOrdinal(b))
      check(
        statics.length === supplier.footerCount && statics.every((row, ordinal) => sourceOrdinal(row) === ordinal),
        'complete SEC source ordinals are required',
      )
      const staticRows: string[] = [],
        cacheInsertions: OriginalSourceCacheOperation[] = [],
        loaded = new Map<string, OriginalSourceHistoryObject[]>(),
        staticFind: OriginalSourceHistoryObject[] = []
      const insert = (row: OriginalSourceHistoryObject) => {
        const key = keyAt(row.location)
        loaded.set(key, insertOriginalGroundObject(loaded.get(key) ?? [], row))
        loadedLinks++
      }
      for (const object of statics) {
        const record = object.record,
          facts = initialFacts(record, object.prototype),
          initialRow = rowFor(record, null, null),
          ordinal = sourceOrdinal(object)
        check(
          initialRow && isStatic(facts) && !(facts.baseFlags & 0x1000),
          'SEC read/fold commutation requires non-Dynamic static, non-Inventory records',
        )
        check(
          same(sectorAt(facts.location), cell),
          'SEC raw LOCATION leaves its original supplier sector; rebase/acquire chronology is required',
        )
        sourceReferences(record.typeId, record.fields, id =>
          check(id.kind === 'null', 'SEC own reference may induce cross-sector load before TEMP_ID assignment'),
        )
        check(
          record.serializedId.kind === 'null' || record.serializedId.kind === 'guid',
          'SEC permanent ID kind requires additional cache/load proof',
        )
        if (record.serializedId.kind === 'guid') {
          check(!semanticGuids.has(record.serializedId.id), 'source cache keys do not commute: duplicate semantic GUID')
          semanticGuids.add(record.serializedId.id)
          check(
            !guidMaps.has(record.serializedId.id) || guidMaps.get(record.serializedId.id) === mapId,
            'source cache histories overlap a semantic GUID across maps',
          )
          guidMaps.set(record.serializedId.id, mapId)
        }
        const row = retain(record, facts, initialRow, 'static', ordinal)
        staticRows.push(row.key)
        staticFind.unshift(row)
        insert(row)
        staticRecords++
        if (record.serializedId.kind === 'guid')
          cacheInsertions.push(
            Object.freeze({
              operation: 'insert',
              allocationKey: signature(mapId, record, null, null),
              rowKey: row.key,
              rawObjectId: record.serializedId.raw,
              stage: 'sector-base',
              ordinal,
              allocationIndex: null,
              sourceEpoch: null,
              sourceEntry: record.sourceEntry,
              sourceSha256: record.sourceSha256,
              source: Object.freeze({ ...record.source }),
            }),
          )
      }
      const mobileFind = find.get(cellKey) ?? [],
        foldedRows: string[] = []
      for (const mobile of mobileFind)
        if (!(mobile.facts.baseFlags & 0x1000) && !isStatic(mobile.facts)) {
          const row = activeRows.get(mobile)
          check(row && row.sourcePath !== null, 'loaded mobile has no selected exact ECS alias')
          insert(row)
          foldedRows.push(row.key)
        }
      const findRows = [...staticFind.map(row => row.key), ...mobileFind.map(row => activeRows.get(row)!.key)]
      sectors.push(
        Object.freeze({
          mapId,
          sourceEntry: supplier.sourceEntry,
          sourceSha256: supplier.sha256,
          sector: cell,
          originalSector: Object.freeze({ ...supplier.sector }),
          readMode: 'ordinary-base-no-rebase',
          footerCount: supplier.footerCount,
          staticRows: Object.freeze(staticRows),
          foldedRows: Object.freeze(foldedRows),
          findRows: Object.freeze(findRows),
          loaded: Object.freeze(
            [...loaded.values()].map(rows =>
              Object.freeze({ location: rows[0]!.location, rows: Object.freeze(rows.map(row => row.key)) }),
            ),
          ),
          cacheInsertions: Object.freeze(cacheInsertions),
        }),
      )
    }
    // Canonical output ordering is metadata only. No global sector read or
    // scheduling sequence is derived from this ordering.
    const allFind = new Map([...find].map(([cell, rows]) => [cell, rows.map(row => activeRows.get(row)!.key)]))
    for (const row of sectors) allFind.set(keyAt(row.sector), [...row.findRows])
    const finalFind = [...allFind].map(([cell, rows]) =>
      Object.freeze({ sector: Object.freeze(JSON.parse(cell)) as Point, rows: Object.freeze(rows) }),
    )
    findLinks += finalFind.reduce((total, row) => total + row.rows.length, 0)
    maps.push(
      Object.freeze({
        mapId,
        sourceVersion: proof.census.version as 2 | 3,
        sourceIdentity: proof.identity,
        mobileOperations: Object.freeze(mobileOperations),
        sectors: Object.freeze(sectors),
        find: Object.freeze(finalFind),
      }),
    )
  }
  const retainedKeys = new Set(objects.map(row => row.key)),
    instanceRows = initial.filter(row => row.kind !== 'prototype')
  check(
    objects.length <= LIMIT && retainedKeys.size === objects.length,
    'source history row limit or identity collision',
  )
  check(
    instanceRows.length === retainedKeys.size && instanceRows.every(row => retainedKeys.has(row.key)),
    'history must cover every nonprototype initial source row exactly',
  )
  const cache: OriginalSourceHistoryCache = Object.freeze({
    profile: 'distinct-source-instance-keys-v1',
    noBootstrapObserver: true,
    nativeAllocationOrder: false,
    prototypeChronology: false,
    maps: Object.freeze(
      maps.map(map =>
        Object.freeze({
          mapId: map.mapId,
          mobile: map.mobileOperations,
          sectors: Object.freeze(
            map.sectors.map(sector =>
              Object.freeze({
                sourceEntry: sector.sourceEntry,
                sector: sector.sector,
                insertions: sector.cacheInsertions,
              }),
            ),
          ),
        }),
      ),
    ),
  })
  const summary = Object.freeze({
    maps: maps.length,
    activeMobiles,
    retiredMobileAllocations: retired,
    staticRecords,
    selectedBindings: objects.filter(row => row.sourcePath !== null).length,
    sourceOnlyTargets: objects.filter(row => row.sourcePath === null).length,
    loadedLinks,
    findLinks,
    ownGuidReferences,
    distinctInstanceKeys: semanticGuids.size,
    globalAcquireChronology: false as const,
    nativeAllocationOrder: false as const,
    fullNativeBootstrap: false as const,
  })
  // Hash bounded scalar rows one at a time. The live source proof can be large;
  // never stringify a duplicate whole source/world graph to establish identity.
  const digest = createHash('sha256').update(
    JSON.stringify([
      PROFILE,
      sources.identity,
      initialRows.identity,
      summary,
      cache.profile,
      cache.noBootstrapObserver,
    ]),
  )
  for (const row of objects) digest.update(JSON.stringify(row))
  for (const map of maps) {
    digest.update(JSON.stringify([map.mapId, map.sourceVersion, map.sourceIdentity]))
    for (const operation of map.mobileOperations) digest.update(JSON.stringify(operation))
    for (const sector of map.sectors) {
      digest.update(
        JSON.stringify([
          sector.sourceEntry,
          sector.sourceSha256,
          sector.sector,
          sector.originalSector,
          sector.readMode,
          sector.footerCount,
          sector.staticRows,
          sector.foldedRows,
          sector.findRows,
        ]),
      )
      for (const tile of sector.loaded) digest.update(JSON.stringify(tile))
      for (const operation of sector.cacheInsertions) digest.update(JSON.stringify(operation))
    }
    for (const row of map.find) digest.update(JSON.stringify(row))
  }
  const cap = capability({
    identity: digest.digest('hex'),
    objects: Object.freeze(objects),
    maps: Object.freeze(maps),
    summary,
  })
  bindings.set(cap, {
    sources: new WeakRef(sources),
    initialRows: new WeakRef(initialRows),
    manager: new WeakRef(manager),
    byKey: new Map(objects.map(row => [row.key, row])),
    cache,
  })
  return cap
}

export interface OriginalSourceHistoryPlanningLifetime {
  readonly profile: 'original-source-history-planning-lifetime-v1'
  readonly version: 1
}
interface HistoryPlanningLifetime {
  readonly value: WeakRef<OriginalSourceHistory>
  readonly binding: WeakRef<Binding>
  readonly rows: WeakRef<OriginalRuntimeInitialRows>
  readonly manager: WeakRef<Manager>
  readonly source: WeakRef<OriginalGroundSources>
  readonly initial: OriginalRuntimeInitialRowsPlanningLifetime
  readonly sources: OriginalGroundSourcesPlanningLifetime
  readonly raw: AuthorityRawPlanningData
  readonly parent: WeakRef<OriginalSourceHistoryPlanningLifetime> | null
  readonly ownsRaw: boolean
  joinedChild: WeakRef<OriginalSourceHistoryPlanningLifetime> | null
  joinState: 'available' | 'capturing' | 'joined' | 'failed'
}
const historyPlanningApply = Reflect.apply,
  historyPlanningFreeze = Object.freeze,
  historyPlanningRef = WeakRef
const historyPlanning = new WeakMap<object, HistoryPlanningLifetime>(),
  historyPlanningGet = WeakMap.prototype.get,
  historyPlanningSet = WeakMap.prototype.set,
  historyPlanningDelete = WeakMap.prototype.delete,
  historyPlanningDeref = WeakRef.prototype.deref
export function captureOriginalSourceHistoryPlanningLifetime(
  value: OriginalSourceHistory,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
): OriginalSourceHistoryPlanningLifetime {
  const binding =
      value && typeof value === 'object'
        ? (historyPlanningGet.call(bindings, value) as Binding | undefined)
        : undefined,
    source = binding ? historyPlanningDeref.call(binding.sources) : undefined
  check(
    binding &&
      source &&
      historyPlanningDeref.call(binding.initialRows) === rows &&
      historyPlanningDeref.call(binding.manager) === manager,
    'planning Source history is foreign or revoked',
  )
  const initial = captureOriginalRuntimeInitialRowsPlanningLifetime(rows, manager),
    raw = createAuthorityRawPlanningData()
  let sources: OriginalGroundSourcesPlanningLifetime | undefined
  try {
    sources = captureOriginalGroundSourcesPlanningLifetime(source, manager)
    readAuthorityRawPlanningMap(raw, binding.byKey)
    const cap: OriginalSourceHistoryPlanningLifetime = Object.freeze({
      profile: 'original-source-history-planning-lifetime-v1',
      version: 1,
    })
    historyPlanningSet.call(historyPlanning, cap, {
      value: new WeakRef(value),
      binding: new WeakRef(binding),
      rows: new WeakRef(rows),
      manager: new WeakRef(manager),
      source: new WeakRef(source),
      initial,
      sources,
      raw,
      parent: null,
      ownsRaw: true,
      joinedChild: null,
      joinState: 'available',
    })
    return cap
  } catch (error) {
    disposeOriginalRuntimeInitialRowsPlanningLifetime(initial)
    if (sources) disposeOriginalGroundSourcesPlanningLifetime(sources)
    disposeAuthorityRawPlanningData(raw)
    throw error
  }
}
/** Private record/lifetime identity only. Does not review the byKey Map. */
function planningHistoryRecord(
  stamp: OriginalSourceHistoryPlanningLifetime,
  value: OriginalSourceHistory,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
): HistoryPlanningLifetime {
  const saved =
      stamp && typeof stamp === 'object'
        ? (historyPlanningApply(historyPlanningGet, historyPlanning, [stamp]) as HistoryPlanningLifetime | undefined)
        : undefined,
    binding =
      value && typeof value === 'object'
        ? (historyPlanningApply(historyPlanningGet, bindings, [value]) as Binding | undefined)
        : undefined,
    source = binding ? historyPlanningApply(historyPlanningDeref, binding.sources, []) : undefined
  check(
    saved &&
      binding &&
      source &&
      historyPlanningApply(historyPlanningDeref, saved.value, []) === value &&
      historyPlanningApply(historyPlanningDeref, saved.binding, []) === binding &&
      historyPlanningApply(historyPlanningDeref, saved.rows, []) === rows &&
      historyPlanningApply(historyPlanningDeref, saved.manager, []) === manager &&
      historyPlanningApply(historyPlanningDeref, saved.source, []) === source &&
      historyPlanningApply(historyPlanningDeref, binding.initialRows, []) === rows &&
      historyPlanningApply(historyPlanningDeref, binding.manager, []) === manager,
    'planning Source history lifetime changed',
  )
  check(
    saved.joinState !== 'failed' && saved.ownsRaw === (saved.parent === null),
    'planning Source history join failed or changed',
  )
  if (saved.parent !== null) {
    const parent = historyPlanningApply(historyPlanningDeref, saved.parent, []) as
        | OriginalSourceHistoryPlanningLifetime
        | undefined,
      owner = parent
        ? (historyPlanningApply(historyPlanningGet, historyPlanning, [parent]) as HistoryPlanningLifetime | undefined)
        : undefined
    check(
      owner &&
        owner.parent === null &&
        owner.ownsRaw &&
        owner.joinState === 'joined' &&
        owner.raw === saved.raw &&
        owner.joinedChild !== null &&
        historyPlanningApply(historyPlanningDeref, owner.joinedChild, []) === stamp &&
        historyPlanningApply(historyPlanningDeref, owner.value, []) === value &&
        historyPlanningApply(historyPlanningDeref, owner.binding, []) === binding &&
        historyPlanningApply(historyPlanningDeref, owner.rows, []) === rows &&
        historyPlanningApply(historyPlanningDeref, owner.manager, []) === manager &&
        historyPlanningApply(historyPlanningDeref, owner.source, []) === source,
      'planning Source history parent expired or changed',
    )
  }
  return saved
}
function planningHistoryChildren(
  stamp: OriginalSourceHistoryPlanningLifetime,
  value: OriginalSourceHistory,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
): HistoryPlanningLifetime {
  const saved = planningHistoryRecord(stamp, value, rows, manager),
    source = historyPlanningApply(historyPlanningDeref, saved.source, []) as OriginalGroundSources
  assertOriginalRuntimeInitialRowsPlanningLifetime(saved.initial, rows, manager)
  assertOriginalGroundSourcesPlanningLifetime(saved.sources, source, manager)
  return saved
}
/** Standalone assertions ALWAYS review the complete owned/shared Map history. */
export function assertOriginalSourceHistoryPlanningLifetime(
  stamp: OriginalSourceHistoryPlanningLifetime,
  value: OriginalSourceHistory,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
): void {
  const saved = planningHistoryChildren(stamp, value, rows, manager)
  assertAuthorityRawPlanningData(saved.raw)
}
/** One-use joined capture only. Fresh child lifetimes precede the real T2 Map
 * observation at the original capture site. No Map or detached parent escapes. */
export function captureOriginalSourceHistoryPlanningChild(
  parent: OriginalSourceHistoryPlanningLifetime,
  value: OriginalSourceHistory,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
): OriginalSourceHistoryPlanningLifetime {
  const saved = planningHistoryRecord(parent, value, rows, manager)
  check(
    saved.parent === null && saved.ownsRaw && saved.joinState === 'available',
    'planning Source history already joined',
  )
  saved.joinState = 'capturing'
  let initial: OriginalRuntimeInitialRowsPlanningLifetime | undefined,
    sources: OriginalGroundSourcesPlanningLifetime | undefined,
    minted: OriginalSourceHistoryPlanningLifetime | undefined
  try {
    initial = captureOriginalRuntimeInitialRowsPlanningLifetime(rows, manager)
    const source = historyPlanningApply(historyPlanningDeref, saved.source, []) as OriginalGroundSources
    sources = captureOriginalGroundSourcesPlanningLifetime(source, manager)
    check(
      planningHistoryRecord(parent, value, rows, manager) === saved && saved.joinState === 'capturing',
      'planning Source history changed during child capture',
    )
    const binding = historyPlanningApply(historyPlanningDeref, saved.binding, []) as Binding
    readAuthorityRawPlanningMap(saved.raw, binding.byKey)
    const cap: OriginalSourceHistoryPlanningLifetime = historyPlanningFreeze({
      profile: 'original-source-history-planning-lifetime-v1',
      version: 1,
    })
    historyPlanningApply(historyPlanningSet, historyPlanning, [
      cap,
      {
        value: new historyPlanningRef(value),
        binding: new historyPlanningRef(binding),
        rows: new historyPlanningRef(rows),
        manager: new historyPlanningRef(manager),
        source: new historyPlanningRef(source),
        initial,
        sources,
        raw: saved.raw,
        parent: new historyPlanningRef(parent),
        ownsRaw: false,
        joinedChild: null,
        joinState: 'available',
      },
    ])
    minted = cap
    saved.joinedChild = new historyPlanningRef(cap)
    saved.joinState = 'joined'
    return cap
  } catch (error) {
    saved.joinState = 'failed'
    if (minted) historyPlanningApply(historyPlanningDelete, historyPlanning, [minted])
    if (initial) disposeOriginalRuntimeInitialRowsPlanningLifetime(initial)
    if (sources) disposeOriginalGroundSourcesPlanningLifetime(sources)
    throw error
  }
}
/** Explicitly child ownership/lifetimes ONLY. Grants no Map/history verdict and
 * cannot change the behavior of any full assertion or issue a capability. */
export function assertOriginalSourceHistoryPlanningChildLifetimes(
  parent: OriginalSourceHistoryPlanningLifetime,
  child: OriginalSourceHistoryPlanningLifetime,
  value: OriginalSourceHistory,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
): void {
  const saved = planningHistoryRecord(child, value, rows, manager)
  check(
    saved.parent !== null && historyPlanningApply(historyPlanningDeref, saved.parent, []) === parent,
    'planning Source history child belongs to another parent',
  )
  planningHistoryChildren(child, value, rows, manager)
}
export function disposeOriginalSourceHistoryPlanningLifetime(stamp: OriginalSourceHistoryPlanningLifetime): void {
  const saved =
    stamp && typeof stamp === 'object'
      ? (historyPlanningApply(historyPlanningGet, historyPlanning, [stamp]) as HistoryPlanningLifetime | undefined)
      : undefined
  if (!saved) return
  // Revoke before callback-capable cleanup; retain the record for retry if a
  // child disposer throws. Disposing a child never revokes its owned parent.
  saved.joinState = 'failed'
  disposeOriginalRuntimeInitialRowsPlanningLifetime(saved.initial)
  disposeOriginalGroundSourcesPlanningLifetime(saved.sources)
  if (saved.ownsRaw) disposeAuthorityRawPlanningData(saved.raw)
  historyPlanningApply(historyPlanningDelete, historyPlanning, [stamp])
}

/** Current successful-call topology only. Every real History/rows/Source
 * validation remains in the original readOriginalSourceHistory invocation. */
export function isOriginalSourceHistoryMetadataCallbackFree(
  value: unknown,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
): boolean {
  const binding = callbackFreeMetadataWeakMap(bindings, value)
  if (binding === callbackFreeMetadataUnavailable) return false
  const initial = callbackFreeMetadataOwn(binding, 'initialRows'),
    owner = callbackFreeMetadataOwn(binding, 'manager'),
    source = callbackFreeMetadataOwn(binding, 'sources')
  if (!initial || !owner || !source || !callbackFreeMetadataOwn(value, 'maps')) return false
  const sourceValue = callbackFreeMetadataWeakRef(source.value)
  return (
    callbackFreeMetadataWeakRef(initial.value) === rows &&
    callbackFreeMetadataWeakRef(owner.value) === manager &&
    isOriginalGroundSourcesMetadataCallbackFree(sourceValue) &&
    isOriginalRuntimeInitialRowsMetadataCallbackFree(rows, manager)
  )
}

const historyCurrentApply = Reflect.apply,
  historyCurrentGet = Map.prototype.get,
  historyCurrentProxy = types.isProxy
/** Ordinary TemporaryId plus Cache topology only. No lifetime/result approval;
 * both original validators execute in their original order after admission. */
export function isOriginalSourceHistoryTemporaryIdMetadataCallbackFree(
  value: unknown,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
  key: unknown,
): boolean {
  try {
    if (
      !isOriginalSourceHistoryMetadataCallbackFree(value, rows, manager) ||
      !isOriginalRuntimeInitialRowCurrentMetadataCallbackFree(rows, key, manager)
    )
      return false
    const binding = callbackFreeMetadataWeakMap(bindings, value)
    if (binding === callbackFreeMetadataUnavailable) return false
    const byKey = callbackFreeMetadataOwn(binding, 'byKey'),
      cache = callbackFreeMetadataOwn(binding, 'cache')
    if (!byKey || !cache || !callbackFreeMetadataMap(byKey.value, true)) return false
    const history = historyCurrentApply(historyCurrentGet, byKey.value, [key]) as unknown
    // Prototype rows have no history entry. The original optional chain returns
    // null immediately, without reading a property or invoking a callback.
    if (history === null || history === undefined) return true
    if (!history || typeof history !== 'object' || historyCurrentProxy(history)) return false
    const kind = callbackFreeMetadataOwn(history, 'kind')
    return !!kind && (kind.value !== 'static' || !!callbackFreeMetadataOwn(history, 'temporaryId'))
  } catch {
    return false
  }
}
