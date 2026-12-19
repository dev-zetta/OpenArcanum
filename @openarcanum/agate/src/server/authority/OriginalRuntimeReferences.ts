// SPDX-License-Identifier: GPL-3.0-or-later
import {
  callbackFreeMetadataOwn,
  callbackFreeMetadataWeakMap,
  callbackFreeMetadataWeakRef,
  callbackFreeMetadataAccessor,
  callbackFreeMetadataUnavailable,
} from './AuthorityCallbackFreeMetadata'
import {
  captureOriginalGroundSourcesPlanningLifetime,
  assertOriginalGroundSourcesPlanningLifetime,
  disposeOriginalGroundSourcesPlanningLifetime,
  type OriginalGroundSourcesPlanningLifetime,
} from './OriginalGroundSources'
import {
  captureOriginalGroundReferencesPlanningLifetime,
  assertOriginalGroundReferencesPlanningLifetime,
  disposeOriginalGroundReferencesPlanningLifetime,
  type OriginalGroundReferencesPlanningLifetime,
} from './OriginalGroundReferences'
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { readOwnedRegistryGenerationMetadata, registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
import { OriginalObjectPool, type OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import { OriginalPermanentIdCache } from '@openarcanum/original-formats/maps/OriginalPermanentIdCache'
import { decodeOriginalObjectId, type OriginalObjectRecord } from '@openarcanum/original-formats/maps/OriginalObject'
import Manager, {
  matchesManagerNativeRegistrationProxyCheck,
  isManagerEntityAllocationLeaseCallbackFree,
  type EntityAllocationLease,
} from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import Prototype, { readPrototypeNativeComponentGetTarget } from '../../shared/entity/Prototype'
import GameMap from '../../shared/map/GameMap'
import type { AuthorityEntity } from './AuthorityTypes'
import { assertOriginalGroundSources, type OriginalGroundSources } from './OriginalGroundSources'
import {
  assertOriginalGroundReferences,
  type OriginalGroundReferences,
  type OriginalGroundReferenceTarget,
} from './OriginalGroundReferences'

/** Modern, map-local initial registration, not a recovered native startup seed
 * or the complete native prototype universe. No Find or event grant follows. */
const PROFILE = 'scoped-runtime-references-v1' as const
const INITIAL_GENERATION = 1,
  MAX_SLOTS = 100000,
  MAX_ENTITIES = 200000
export interface OriginalRuntimeReferenceTarget {
  readonly key: string
  readonly mapId: string
  readonly kind: 'prototype' | 'mobile' | 'static'
  readonly origin: 'required-source-prototype' | 'aggregate' | 'dynamic' | 'partial-editor-mobile' | 'selected-static'
  readonly type: string
  readonly typeId: number
  readonly prototypeId: number
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly source: Readonly<{ offset: number; length: number }>
  readonly sourcePath: string | null
  readonly selected: boolean
  readonly baselineTarget: OriginalGroundReferenceTarget | null
}
export interface OriginalRuntimeReferenceLookup {
  readonly handle: OriginalObjectHandle
  readonly target: OriginalRuntimeReferenceTarget
}
export interface OriginalRuntimeReferenceMap {
  readonly mapId: string
  readonly sourceVersion: 1 | 2 | 3
  readonly completeMobileUniverse: boolean
  readonly requiredPrototypes: number
  readonly activeMobiles: number
  readonly selectedStatics: number
  readonly selectedBindings: number
  readonly sourceOnlyTargets: number
  readonly retiredSourceAllocations: number
  readonly virtualAllocations: number
  readonly prototypeUniverse: 'source-required-only'
}
export interface OriginalRuntimeReferences {
  readonly profile: typeof PROFILE
  readonly version: 1
  readonly identity: string
  readonly summary: Readonly<{
    maps: number
    initialGeneration: 1
    requiredPrototypes: number
    activeMobiles: number
    selectedStatics: number
    selectedBindings: number
    sourceOnlyTargets: number
    retiredSourceAllocations: number
    virtualAllocations: number
    completeMobileUniverse: boolean
    completePrototypeUniverse: false
    fullNativeBootstrap: false
  }>
  readonly maps: readonly OriginalRuntimeReferenceMap[]
  /** Inert source metadata. Retired allocations have no live virtual slot. */
  readonly retiredTargets: readonly OriginalGroundReferenceTarget[]
  /** Cache-only lookup. Never treats a raw handle as authority or performs a
   * positional/sector fallback. Source-only targets never acquire an ECS row. */
  lookup(mapId: string, rawObjectId: Uint8Array): OriginalRuntimeReferenceLookup | null
  /** Allocation lifetime only: legitimate current parent/pose changes are not
   * compared with immutable initial source fields here. */
  isBound(entity: AuthorityEntity): boolean
  /** Initial projected-field admission only, not mutable current ownership. */
  assertProjected(entity: AuthorityEntity): void
  assertBindings(sources: OriginalGroundSources, manager: Manager, entities: readonly AuthorityEntity[]): void
  dispose(): void
}
/** Compact original identities only. Rows do not mint execution, cache,
 * loaded-object or mutable-reference authority. */
export interface OriginalRuntimeInitialRow {
  readonly key: string
  readonly mapId: string
  readonly kind: OriginalRuntimeReferenceTarget['kind']
  readonly type: string
  readonly typeId: number
  readonly prototypeId: number
  readonly rawObjectId: string
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly source: Readonly<{ offset: number; length: number }>
  readonly allocationIndex: number | null
  readonly sourceEpoch: number | null
  readonly sourcePath: string | null
}
export interface OriginalRuntimeInitialRows {
  readonly profile: 'original-runtime-initial-rows-v1'
  readonly version: 1
  readonly identity: string
  readonly rows: readonly OriginalRuntimeInitialRow[]
}
interface Entry extends OriginalRuntimeReferenceLookup {
  readonly rawObjectId: string
  readonly entity: AuthorityEntity | null
  readonly allocation: EntityAllocationLease | null
}
interface Scope {
  readonly pool: OriginalObjectPool
  readonly cache: OriginalPermanentIdCache
  readonly entries: Map<string, Entry>
}
interface Binding {
  readonly sources: OriginalGroundSources
  readonly baseline: OriginalGroundReferences
  readonly manager: Manager
  readonly entities: Set<AuthorityEntity>
  readonly selected: Map<AuthorityEntity, { readonly scope: Scope; readonly entry: Entry }>
  readonly scopes: Map<string, Scope>
}
const captures = new WeakMap<object, Binding>()
interface InitialRowSelection {
  readonly row: OriginalRuntimeInitialRow
  readonly entity: WeakRef<AuthorityEntity>
  readonly allocation: EntityAllocationLease
}
interface InitialRowsBinding {
  readonly initial: OriginalRuntimeReferences
  readonly manager: WeakRef<Manager>
  readonly rows: ReadonlyMap<string, OriginalRuntimeInitialRow>
  readonly selected: ReadonlyMap<string, InitialRowSelection>
}
const initialRowsCaptures = new WeakMap<object, InitialRowsBinding>()
const fail = (message: string): never => {
  throw new Error(`Original runtime references: ${message}`)
}
function check(value: unknown, message: string): asserts value {
  if (!value) fail(message)
}
const handleKey = (handle: OriginalObjectHandle): string => `${handle.low}:${handle.high}`
const nonzero = (handle: OriginalObjectHandle): boolean => handle.low !== 0 || handle.high !== 0
function live(cap: OriginalRuntimeReferences): Binding {
  const binding = captures.get(cap)
  check(binding, 'disposed initial registry')
  return binding
}
export function readOriginalRuntimeInitialRows(
  value: OriginalRuntimeInitialRows,
  manager: Manager,
  sources?: OriginalGroundSources,
): readonly OriginalRuntimeInitialRow[] {
  const binding = value && typeof value === 'object' ? initialRowsCaptures.get(value) : undefined
  const world = binding && captures.get(binding.initial)
  check(
    binding && world && binding.manager.deref() === manager && world.manager === manager,
    'unminted, foreign or disposed initial rows',
  )
  check(sources === undefined || world.sources === sources, 'initial rows belong to a different ground source')
  return value.rows
}
/** The SEC read counter is independent of mobile/Find/cache chronology. This
 * narrowly admits TEMP_ID from every record of a verified complete base SEC,
 * including editor sources whose observed placement is a modern policy. */
export interface OriginalStaticTemporaryIds {
  readonly profile: 'original-static-temporary-ids-v1'
  readonly identity: string
}
interface StaticTemporaryIdsBinding {
  readonly rows: WeakRef<OriginalRuntimeInitialRows>
  readonly manager: WeakRef<Manager>
  readonly entries: readonly Readonly<{ key: string; temporaryId: number }>[]
}
const staticTemporaryIds = new WeakMap<object, StaticTemporaryIdsBinding>()
export function captureOriginalStaticTemporaryIds(
  value: OriginalRuntimeInitialRows,
  manager: Manager,
): OriginalStaticTemporaryIds {
  const rows = readOriginalRuntimeInitialRows(value, manager),
    binding = initialRowsCaptures.get(value)!,
    sources = live(binding.initial).sources
  assertOriginalGroundSources(sources)
  const signature = (
      mapId: string,
      row: { sourceEntry: string; sourceSha256: string; source: { offset: number; length: number } },
    ) => JSON.stringify([mapId, row.sourceEntry, row.sourceSha256, row.source.offset, row.source.length]),
    bySource = new Map(rows.filter(row => row.kind === 'static').map(row => [signature(row.mapId, row), row])),
    entries: { key: string; temporaryId: number }[] = []
  for (const { mapId, proof } of sources.maps)
    for (const sector of proof.census.sectors) {
      const objects = proof.objects
        .filter(row => row.record.storage === 'static' && row.record.sourceEntry === sector.sourceEntry)
        .sort((a, b) => a.census.ordinal! - b.census.ordinal!)
      check(objects.length === sector.footerCount, 'static TEMP_ID requires every base SEC record')
      for (let ordinal = 0; ordinal < objects.length; ordinal++) {
        const object = objects[ordinal]!,
          row = bySource.get(signature(mapId, object.record))
        check(
          object.census.ordinal === ordinal &&
            ordinal < MAX_ENTITIES &&
            row &&
            row.rawObjectId === object.record.serializedId.raw,
          'static TEMP_ID requires exact dense SEC ordinals and source identity',
        )
        entries.push(Object.freeze({ key: row.key, temporaryId: ordinal }))
      }
    }
  check(
    entries.length === bySource.size && new Set(entries.map(row => row.key)).size === entries.length,
    'static TEMP_ID census is incomplete or duplicated',
  )
  const owner = Object.freeze({
    profile: 'original-static-temporary-ids-v1' as const,
    identity: createHash('sha256')
      .update(JSON.stringify([sources.identity, value.identity, entries]))
      .digest('hex'),
  })
  staticTemporaryIds.set(owner, {
    rows: new WeakRef(value),
    manager: new WeakRef(manager),
    entries: Object.freeze(entries),
  })
  return owner
}
export function readOriginalStaticTemporaryIds(
  owner: OriginalStaticTemporaryIds,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
): readonly Readonly<{ key: string; temporaryId: number }>[] {
  const binding =
    owner && typeof owner === 'object' && !types.isProxy(owner) ? staticTemporaryIds.get(owner) : undefined
  check(
    binding && binding.rows.deref() === rows && binding.manager.deref() === manager,
    'foreign or unminted static TEMP_ID source',
  )
  readOriginalRuntimeInitialRows(rows, manager)
  return binding.entries
}
/** Selected rows retain weak exact-allocation witnesses. Legitimate movement,
 * parent changes and flag writes never re-run immutable source projection. */
export function reviewOriginalRuntimeInitialRow(
  value: OriginalRuntimeInitialRows,
  key: string,
  entity?: AuthorityEntity,
): OriginalRuntimeInitialRow {
  const binding = value && typeof value === 'object' ? initialRowsCaptures.get(value) : undefined
  const manager = binding?.manager.deref()
  check(binding && manager, 'unminted or expired initial rows')
  return reviewInitialRow(binding, manager, key, entity)
}

function reviewInitialRow(
  binding: InitialRowsBinding,
  manager: Manager,
  key: string,
  entity?: AuthorityEntity,
): OriginalRuntimeInitialRow {
  check(captures.get(binding.initial)?.manager === manager, 'unminted, foreign or disposed initial rows')
  if (entity !== undefined) {
    const selected = binding.selected.get(key)
    if (!selected)
      return fail(
        binding.rows.has(key)
          ? 'initial source row does not approve this execution allocation'
          : 'unknown initial source row',
      )
    const { row } = selected
    check(
      selected.entity.deref() === entity &&
        selected.allocation.isCurrent() &&
        entity.sourcePath === row.sourcePath &&
        entity.base.type === row.type &&
        entity.base.prototype === row.prototypeId &&
        entity.map.entityManager === (manager as unknown),
      'initial source row does not approve this execution allocation',
    )
    return row
  }
  const row = binding.rows.get(key)
  check(row, 'unknown initial source row')
  return row
}

/** For one synchronous roster pass with an exact Source and live Manager.
 * Bind the owner once. Each read still checks the original runtime lifetime,
 * selects the current row and invokes its original lease. */
export function bindOriginalRuntimeInitialRowReview(value: OriginalRuntimeInitialRows, manager: Manager) {
  const binding = initialRowsCaptures.get(value)
  check(binding && binding.manager.deref() === manager, 'unminted or foreign initial rows')
  return (key: string, entity: AuthorityEntity): void => {
    reviewInitialRow(binding, manager, key, entity)
  }
}

export function captureOriginalRuntimeInitialRows(initial: OriginalRuntimeReferences): OriginalRuntimeInitialRows {
  const binding = live(initial),
    rows: OriginalRuntimeInitialRow[] = [],
    selected = new Map<string, InitialRowSelection>()
  for (const scope of binding.scopes.values())
    for (const entry of scope.entries.values()) {
      check(valid(scope, entry), 'initial allocation expired before row capture')
      const target = entry.target,
        row = Object.freeze({
          key: target.key,
          mapId: target.mapId,
          kind: target.kind,
          type: target.type,
          typeId: target.typeId,
          prototypeId: target.prototypeId,
          rawObjectId: entry.rawObjectId,
          sourceEntry: target.sourceEntry,
          sourceSha256: target.sourceSha256,
          source: target.source,
          allocationIndex: target.baselineTarget?.allocationIndex ?? null,
          sourceEpoch: target.baselineTarget?.epoch ?? null,
          sourcePath: target.sourcePath,
        })
      rows.push(row)
      if (entry.entity && entry.allocation)
        selected.set(row.key, { row, entity: new WeakRef(entry.entity), allocation: entry.allocation })
    }
  const cap: OriginalRuntimeInitialRows = Object.freeze({
    profile: 'original-runtime-initial-rows-v1',
    version: 1,
    identity: createHash('sha256')
      .update('original-runtime-initial-rows-v1')
      .update(initial.identity)
      .update(JSON.stringify(rows))
      .digest('hex'),
    rows: Object.freeze(rows),
  })
  initialRowsCaptures.set(cap, {
    initial,
    manager: new WeakRef(binding.manager),
    rows: new Map(rows.map(row => [row.key, row])),
    selected,
  })
  return cap
}
function valid(scope: Scope, entry: Entry): boolean {
  return (
    nonzero(entry.handle) &&
    scope.pool.isValidHandle(entry.handle) &&
    scope.entries.get(handleKey(entry.handle)) === entry &&
    (entry.allocation === null || entry.allocation.isCurrent())
  )
}
export function assertOriginalRuntimeReferences(
  value: unknown,
  sources: OriginalGroundSources,
  baseline: OriginalGroundReferences,
  manager: Manager,
): asserts value is OriginalRuntimeReferences {
  check(value && typeof value === 'object' && !types.isProxy(value), 'unminted initial registry')
  const binding = captures.get(value)
  check(
    binding && binding.sources === sources && binding.baseline === baseline && binding.manager === manager,
    'foreign or unminted initial registry',
  )
}
function lookup(
  cap: OriginalRuntimeReferences,
  mapId: string,
  rawObjectId: Uint8Array,
): OriginalRuntimeReferenceLookup | null {
  const binding = live(cap)
  check(typeof mapId === 'string' && mapId.length > 0 && mapId.length <= 1024, 'bounded map identity required')
  const scope = binding.scopes.get(mapId)
  check(scope, 'map outside admitted initial scope')
  // The shared cache snapshots intrinsic bytes and rejects proxies and invalid
  // ObjectID encodings. Only proved GUID/prototype keys were inserted.
  const handle = scope.cache.lookupCached(rawObjectId)
  if (!handle || !nonzero(handle)) return null
  const entry = scope.entries.get(handleKey(handle))
  check(entry && valid(scope, entry), 'cached allocation lost its initial registration')
  return Object.freeze({ handle: entry.handle, target: entry.target })
}
function isBound(cap: OriginalRuntimeReferences, entity: AuthorityEntity): boolean {
  const binding = captures.get(cap),
    selected = binding?.selected.get(entity)
  if (!selected) return false
  try {
    return selected.entry.entity === entity && valid(selected.scope, selected.entry)
  } catch {
    return false
  }
}
function assertProjected(cap: OriginalRuntimeReferences, entity: AuthorityEntity): void {
  const binding = live(cap)
  check(isBound(cap, entity), 'selected allocation is no longer registered')
  binding.baseline.assertProjected(entity)
  // The baseline owns sparse slots, own/inherited absence and physical alias
  // checks. Compare only the corresponding small immutable reference edges.
  const selected = binding.selected.get(entity)!,
    mapId = selected.entry.target.mapId
  const fields = binding.baseline.fields(entity.sourcePath)
  for (const field of fields) {
    if (![88, 60, 238, 232, 233, 234, 235, 236, 294].includes(field.id)) continue
    for (const entry of field.entries) {
      const resolved = lookup(cap, mapId, Buffer.from(entry.rawId.raw, 'hex')),
        target = entry.target
      if (target === null || 'outsideAdmittedScope' in target)
        check(resolved === null, 'null/outside baseline reference acquired an allocation')
      else
        check(
          resolved?.target.baselineTarget?.key === target.key,
          'runtime parent/list/cache target differs from initial baseline',
        )
    }
  }
}
/** Factory is module-level so a retained disposed capability closes over only
 * frozen metadata and itself, never a Manager, source proof or ECS graph. */
function capability(
  metadata: Pick<OriginalRuntimeReferences, 'identity' | 'summary' | 'maps' | 'retiredTargets'>,
): OriginalRuntimeReferences {
  const cap: OriginalRuntimeReferences = Object.freeze({
    ...metadata,
    profile: PROFILE,
    version: 1,
    lookup(mapId: string, rawObjectId: Uint8Array) {
      return lookup(cap, mapId, rawObjectId)
    },
    isBound(entity: AuthorityEntity) {
      return isBound(cap, entity)
    },
    assertProjected(entity: AuthorityEntity) {
      assertProjected(cap, entity)
    },
    assertBindings(sources: OriginalGroundSources, manager: Manager, entities: readonly AuthorityEntity[]) {
      const binding = live(cap)
      check(binding.sources === sources && binding.manager === manager, 'foreign initial registry binding')
      binding.baseline.assertBindings(sources, manager, entities)
      check(
        entities.length === binding.entities.size && entities.every(entity => binding.entities.has(entity)),
        'initial entity universe changed',
      )
      check(
        [...binding.selected.values()].every(row => valid(row.scope, row.entry)),
        'selected allocation expired',
      )
    },
    dispose() {
      const binding = captures.get(cap)
      if (!binding) return
      captures.delete(cap)
      binding.selected.clear()
      binding.entities.clear()
      for (const scope of binding.scopes.values()) {
        try {
          scope.cache.clear()
          for (const entry of scope.entries.values()) scope.pool.release(entry.handle)
        } finally {
          scope.entries.clear()
        }
      }
      binding.scopes.clear()
    },
  })
  return cap
}

/** Initial source-scoped registration only. It does not replay native startup,
 * convert live mutable fields, clear Teleported, grant Find/query membership or
 * schedule events. The explicit modern generation seed is identity-bound.
 * Per-map pools keep concurrently loaded modern maps from masquerading as one
 * native active-map pool. Immutable original records and baseline stay intact. */
export function captureOriginalRuntimeReferences(
  sources: OriginalGroundSources,
  baseline: OriginalGroundReferences,
  manager: Manager,
  entities: readonly AuthorityEntity[],
): OriginalRuntimeReferences {
  assertOriginalGroundSources(sources)
  assertOriginalGroundReferences(baseline, sources, manager)
  check(
    manager instanceof Manager &&
      manager.gameEngine.options.headless === true &&
      manager.systems.size === 0 &&
      !types.isProxy(entities) &&
      Array.isArray(entities) &&
      entities.length <= MAX_ENTITIES,
    'authoritative Manager and bounded entity universe required',
  )
  baseline.assertBindings(sources, manager, entities)
  const byPath = new Map(entities.map(entity => [entity.sourcePath, entity])),
    selected = new Map<AuthorityEntity, { scope: Scope; entry: Entry }>(),
    scopes = new Map<string, Scope>()
  const maps: OriginalRuntimeReferenceMap[] = [],
    retiredTargets = baseline.targets.filter(target => !target.active)
  const digest = createHash('sha256').update(
    JSON.stringify([
      PROFILE,
      1,
      'modern-explicit-seed',
      INITIAL_GENERATION,
      'source-required-prototypes-only',
      baseline.identity,
      sources.identity,
    ]),
  )
  try {
    for (const sourceMap of sources.maps) {
      const proof = sourceMap.proof,
        entries = new Map<string, Entry>(),
        pool = new OriginalObjectPool({ initialGeneration: INITIAL_GENERATION, maxSlots: MAX_SLOTS })
      const cache = new OriginalPermanentIdCache({
        isValidHandle: handle => {
          if (!nonzero(handle) || !pool.isValidHandle(handle)) return false
          const entry = entries.get(handleKey(handle))
          return !!entry && (entry.allocation === null || entry.allocation.isCurrent())
        },
      })
      const scope: Scope = { pool, cache, entries }
      check(!scopes.has(sourceMap.mapId), 'duplicate admitted map')
      scopes.set(sourceMap.mapId, scope)
      const initial = baseline.targets.filter(target => target.mapId === sourceMap.mapId),
        byPathTarget = new Map(
          initial.filter(target => target.sourcePath !== null).map(target => [target.sourcePath!, target]),
        ),
        byIndex = new Map(
          initial.filter(target => target.allocationIndex !== null).map(target => [target.allocationIndex!, target]),
        )
      const keySet = new Set<string>(),
        cacheKeys = new Set<string>()
      let requiredPrototypes = 0,
        activeMobiles = 0,
        selectedStatics = 0,
        selectedBindings = 0,
        sourceOnlyTargets = 0
      digest.update(JSON.stringify([sourceMap.mapId, proof.identity, proof.census.version, proof.census.version !== 1]))
      const add = (
        record: OriginalObjectRecord,
        kind: OriginalRuntimeReferenceTarget['kind'],
        origin: OriginalRuntimeReferenceTarget['origin'],
        target: OriginalGroundReferenceTarget | null,
      ) => {
        check(entries.size < MAX_SLOTS, 'per-map virtual allocation admission limit exceeded')
        if (kind !== 'prototype') {
          check(
            target?.active &&
              target.mapId === sourceMap.mapId &&
              target.sourceEntry === record.sourceEntry &&
              target.sourceSha256 === record.sourceSha256 &&
              target.type === record.type &&
              target.prototypeId === record.prototype,
            'active source allocation differs from baseline target',
          )
        }
        const key = JSON.stringify([
          sourceMap.mapId,
          proof.identity,
          kind,
          record.sourceEntry,
          record.source.offset,
          record.source.length,
          record.sourceSha256,
          target?.allocationIndex ?? null,
          target?.epoch ?? null,
        ])
        check(!keySet.has(key), 'duplicate source allocation')
        keySet.add(key)
        const entity = target?.sourcePath ? (byPath.get(target.sourcePath) ?? null) : null
        if (target?.sourcePath) {
          check(entity && !selected.has(entity), 'missing/duplicate selected allocation')
          baseline.assertProjected(entity)
        }
        const allocation = entity ? manager.captureEntityAllocation(entity as unknown as Entity) : null
        const handle = pool.allocate()
        check(handle && nonzero(handle) && pool.isValidHandle(handle), 'virtual allocation failed')
        const metadata: OriginalRuntimeReferenceTarget = Object.freeze({
          key,
          mapId: sourceMap.mapId,
          kind,
          origin,
          type: record.type,
          typeId: record.typeId,
          prototypeId: record.prototype,
          sourceEntry: record.sourceEntry,
          sourceSha256: record.sourceSha256,
          source: Object.freeze({ ...record.source }),
          sourcePath: target?.sourcePath ?? null,
          selected: entity !== null,
          baselineTarget: target,
        })
        const entry: Entry = { handle, target: metadata, rawObjectId: record.serializedId.raw, entity, allocation }
        entries.set(handleKey(handle), entry)
        if (entity) {
          selected.set(entity, { scope, entry })
          selectedBindings++
        } else if (kind !== 'prototype') sourceOnlyTargets++
        const oid = record.serializedId
        if (oid.kind === 'guid' || oid.kind === 'prototype') {
          const cacheKey = `${oid.kind}:${oid.id}`
          check(!cacheKeys.has(cacheKey), 'ambiguous source permanent ID')
          cacheKeys.add(cacheKey)
          // Source bytes are immutable; shared decoding also checks the exact
          // canonical GUID/prototype value before entering the real cache.
          const raw = Buffer.from(oid.raw, 'hex'),
            decoded = decodeOriginalObjectId(raw)
          check(
            decoded.kind === oid.kind && 'id' in decoded && decoded.id === oid.id,
            'source ObjectID differs from retained bytes',
          )
          cache.set(raw, handle)
        }
        digest.update(JSON.stringify([metadata, handle, pool.slotOf(handle)]))
      }
      if ('prototypeRecords' in proof) {
        for (const prototype of proof.prototypeRecords) {
          add(prototype, 'prototype', 'required-source-prototype', null)
          requiredPrototypes++
        }
      } else {
        // v1 proves selected records only, not a complete mobile/prototype set.
        const seen = new Set<number>()
        for (const object of proof.objects)
          if (!seen.has(object.prototype.prototype)) {
            seen.add(object.prototype.prototype)
            add(object.prototype, 'prototype', 'required-source-prototype', null)
            requiredPrototypes++
          }
      }
      if ('mobileState' in proof) {
        for (const row of proof.mobileState.allocations)
          if (row.terminal === null) {
            add(row.record, 'mobile', row.origin.stage, byIndex.get(row.index) ?? null)
            activeMobiles++
          }
      } else if ('mobileAggregate' in proof) {
        for (const row of proof.mobileAggregate.objects) {
          add(row, 'mobile', 'aggregate', byIndex.get(row.ordinal) ?? null)
          activeMobiles++
        }
      } else {
        for (const object of proof.objects)
          if (object.record.storage === 'mobile') {
            add(object.record, 'mobile', 'partial-editor-mobile', byPathTarget.get(object.census.relativePath) ?? null)
            activeMobiles++
          }
      }
      for (const object of proof.objects)
        if (object.record.storage === 'static') {
          add(object.record, 'static', 'selected-static', byPathTarget.get(object.census.relativePath) ?? null)
          selectedStatics++
        }
      maps.push(
        Object.freeze({
          mapId: sourceMap.mapId,
          sourceVersion: proof.census.version,
          completeMobileUniverse: proof.census.version !== 1,
          requiredPrototypes,
          activeMobiles,
          selectedStatics,
          selectedBindings,
          sourceOnlyTargets,
          retiredSourceAllocations: initial.filter(target => !target.active).length,
          virtualAllocations: entries.size,
          prototypeUniverse: 'source-required-only',
        }),
      )
    }
    check(selected.size === baseline.summary.selectedBindings, 'initial selected census differs from baseline')
    const sum = (
      field:
        | 'requiredPrototypes'
        | 'activeMobiles'
        | 'selectedStatics'
        | 'selectedBindings'
        | 'sourceOnlyTargets'
        | 'retiredSourceAllocations'
        | 'virtualAllocations',
    ) => maps.reduce((n, map) => n + map[field], 0)
    const summary = Object.freeze({
      maps: maps.length,
      initialGeneration: INITIAL_GENERATION as 1,
      requiredPrototypes: sum('requiredPrototypes'),
      activeMobiles: sum('activeMobiles'),
      selectedStatics: sum('selectedStatics'),
      selectedBindings: sum('selectedBindings'),
      sourceOnlyTargets: sum('sourceOnlyTargets'),
      retiredSourceAllocations: sum('retiredSourceAllocations'),
      virtualAllocations: sum('virtualAllocations'),
      completeMobileUniverse: maps.every(map => map.completeMobileUniverse),
      completePrototypeUniverse: false as const,
      fullNativeBootstrap: false as const,
    })
    const cap = capability({
      identity: digest.digest('hex'),
      summary,
      maps: Object.freeze(maps),
      retiredTargets: Object.freeze(retiredTargets),
    })
    captures.set(cap, { sources, baseline, manager, entities: new Set(entities), selected, scopes })
    try {
      for (const entity of selected.keys()) cap.assertProjected(entity)
    } catch (error) {
      cap.dispose()
      throw error
    }
    return cap
  } catch (error) {
    selected.clear()
    for (const scope of scopes.values()) {
      scope.cache.clear()
      scope.entries.clear()
    }
    scopes.clear()
    throw error
  }
}

export interface OriginalRuntimeInitialRowsPlanningLifetime {
  readonly profile: 'original-runtime-initial-rows-planning-lifetime-v1'
  readonly version: 1
}
interface InitialRowsPlanningLifetime {
  readonly value: WeakRef<OriginalRuntimeInitialRows>
  readonly binding: WeakRef<InitialRowsBinding>
  readonly initial: WeakRef<OriginalRuntimeReferences>
  readonly initialBinding: WeakRef<Binding>
  readonly manager: WeakRef<Manager>
  readonly sources: OriginalGroundSourcesPlanningLifetime
  readonly baseline: OriginalGroundReferencesPlanningLifetime
}
const initialPlanning = new WeakMap<object, InitialRowsPlanningLifetime>(),
  initialPlanningGet = WeakMap.prototype.get,
  initialPlanningSet = WeakMap.prototype.set,
  initialPlanningDelete = WeakMap.prototype.delete,
  initialPlanningDeref = WeakRef.prototype.deref
const initialPlanningApply = Reflect.apply
export function captureOriginalRuntimeInitialRowsPlanningLifetime(
  value: OriginalRuntimeInitialRows,
  manager: Manager,
): OriginalRuntimeInitialRowsPlanningLifetime {
  const binding =
      value && typeof value === 'object'
        ? (initialPlanningGet.call(initialRowsCaptures, value) as InitialRowsBinding | undefined)
        : undefined,
    parent = binding ? (initialPlanningGet.call(captures, binding.initial) as Binding | undefined) : undefined
  check(
    binding && parent && initialPlanningDeref.call(binding.manager) === manager && parent.manager === manager,
    'planning initial Source rows are foreign or revoked',
  )
  const sources = captureOriginalGroundSourcesPlanningLifetime(parent.sources, manager)
  try {
    const baseline = captureOriginalGroundReferencesPlanningLifetime(parent.baseline, parent.sources, manager),
      cap: OriginalRuntimeInitialRowsPlanningLifetime = Object.freeze({
        profile: 'original-runtime-initial-rows-planning-lifetime-v1',
        version: 1,
      })
    initialPlanningSet.call(initialPlanning, cap, {
      value: new WeakRef(value),
      binding: new WeakRef(binding),
      initial: new WeakRef(binding.initial),
      initialBinding: new WeakRef(parent),
      manager: new WeakRef(manager),
      sources,
      baseline,
    })
    return cap
  } catch (error) {
    disposeOriginalGroundSourcesPlanningLifetime(sources)
    throw error
  }
}
export function assertOriginalRuntimeInitialRowsPlanningLifetime(
  stamp: OriginalRuntimeInitialRowsPlanningLifetime,
  value: OriginalRuntimeInitialRows,
  manager: Manager,
): void {
  const saved =
      stamp && typeof stamp === 'object'
        ? (initialPlanningApply(initialPlanningGet, initialPlanning, [stamp]) as
            | InitialRowsPlanningLifetime
            | undefined)
        : undefined,
    binding =
      value && typeof value === 'object'
        ? (initialPlanningApply(initialPlanningGet, initialRowsCaptures, [value]) as InitialRowsBinding | undefined)
        : undefined,
    parent = binding
      ? (initialPlanningApply(initialPlanningGet, captures, [binding.initial]) as Binding | undefined)
      : undefined
  check(
    saved &&
      binding &&
      parent &&
      initialPlanningApply(initialPlanningDeref, saved.value, []) === value &&
      initialPlanningApply(initialPlanningDeref, saved.binding, []) === binding &&
      initialPlanningApply(initialPlanningDeref, saved.initial, []) === binding.initial &&
      initialPlanningApply(initialPlanningDeref, saved.initialBinding, []) === parent &&
      initialPlanningApply(initialPlanningDeref, saved.manager, []) === manager &&
      initialPlanningApply(initialPlanningDeref, binding.manager, []) === manager &&
      parent.manager === manager,
    'planning initial Source rows or registry revoked or changed',
  )
  assertOriginalGroundSourcesPlanningLifetime(saved.sources, parent.sources, manager)
  assertOriginalGroundReferencesPlanningLifetime(saved.baseline, parent.baseline, parent.sources, manager)
}
export function disposeOriginalRuntimeInitialRowsPlanningLifetime(
  stamp: OriginalRuntimeInitialRowsPlanningLifetime,
): void {
  const saved =
    stamp && typeof stamp === 'object'
      ? (initialPlanningGet.call(initialPlanning, stamp) as InitialRowsPlanningLifetime | undefined)
      : undefined
  if (!saved) return
  disposeOriginalGroundSourcesPlanningLifetime(saved.sources)
  disposeOriginalGroundReferencesPlanningLifetime(saved.baseline)
  initialPlanningDelete.call(initialPlanning, stamp)
}

/** No lifetime grant: inspect current private lookup shapes without executing
 * them. The caller must still run readOriginalRuntimeInitialRows itself. */
export function isOriginalRuntimeInitialRowsMetadataCallbackFree(value: unknown, manager: Manager): boolean {
  const binding = callbackFreeMetadataWeakMap(initialRowsCaptures, value)
  if (binding === callbackFreeMetadataUnavailable) return false
  const initial = callbackFreeMetadataOwn(binding, 'initial'),
    owner = callbackFreeMetadataOwn(binding, 'manager')
  if (
    !initial ||
    !owner ||
    callbackFreeMetadataWeakRef(owner.value) !== manager ||
    !callbackFreeMetadataOwn(value, 'rows')
  )
    return false
  const parent = callbackFreeMetadataWeakMap(captures, initial.value)
  return parent !== callbackFreeMetadataUnavailable && callbackFreeMetadataOwn(parent, 'manager')?.value === manager
}

// Inspection only: the original selected-row validator must still execute
// under its caller's current Source/Reference/World boundary. No lifetime,
// lineage, allocation or successful-world-review approval is stored here.
const initialRowOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  initialRowOwnedRegistryGet = registryMapGet
const initialRowMetadataOwn = callbackFreeMetadataOwn,
  initialRowMetadataWeakMap = callbackFreeMetadataWeakMap,
  initialRowMetadataWeakRef = callbackFreeMetadataWeakRef,
  initialRowMetadataAccessor = callbackFreeMetadataAccessor,
  initialRowMetadataLease = isManagerEntityAllocationLeaseCallbackFree,
  initialRowMetadataProxy = types.isProxy,
  initialRowMetadataIsMap = types.isMap,
  initialRowMetadataApply = Reflect.apply,
  initialRowMetadataGet = Map.prototype.get,
  initialRowMetadataDescriptor = Object.getOwnPropertyDescriptor,
  initialRowMetadataPrototype = Object.getPrototypeOf,
  initialRowMetadataHasOwn = Object.hasOwn,
  initialRowMetadataGlobal = globalThis,
  initialRowMetadataReflect = Reflect,
  initialRowMetadataReflectGet = Reflect.get,
  initialRowMetadataComponentTarget = Prototype.componentStructureTarget,
  initialRowMetadataMapManager = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!.get!
function initialRowMetadataMember(
  input: unknown,
  key: PropertyKey,
): PropertyDescriptor | undefined | typeof callbackFreeMetadataUnavailable {
  for (let depth = 0; depth < 32; depth++) {
    if (!input || (typeof input !== 'object' && typeof input !== 'function') || initialRowMetadataProxy(input))
      return callbackFreeMetadataUnavailable
    const descriptor = initialRowMetadataDescriptor(input, key)
    if (descriptor) return descriptor
    input = initialRowMetadataPrototype(input)
    if (input === null) return undefined
  }
  return callbackFreeMetadataUnavailable
}
function initialRowMetadataMapRead(input: unknown, key: unknown): unknown {
  if (initialRowOwnedRegistryMetadata(input))
    return initialRowOwnedRegistryGet(input as ReadonlyMap<unknown, unknown>, key)
  if (!input || typeof input !== 'object' || initialRowMetadataProxy(input) || !initialRowMetadataIsMap(input))
    return callbackFreeMetadataUnavailable
  const descriptor = initialRowMetadataMember(input, 'get')
  if (
    descriptor === callbackFreeMetadataUnavailable ||
    !descriptor ||
    !initialRowMetadataHasOwn(descriptor, 'value') ||
    descriptor.value !== initialRowMetadataGet
  )
    return callbackFreeMetadataUnavailable
  return initialRowMetadataApply(initialRowMetadataGet, input, [key])
}
function initialRowMetadataNativeReflectGet(): boolean {
  if (
    initialRowMetadataOwn(initialRowMetadataGlobal, 'Reflect')?.value !== initialRowMetadataReflect ||
    initialRowMetadataOwn(initialRowMetadataReflect, 'get')?.value !== initialRowMetadataReflectGet
  )
    return false
  // A lexical global shadow is resolved only after DATA admission of the
  // corresponding global-object path, which therefore invokes no getter.
  try {
    return Reflect === initialRowMetadataReflect
  } catch {
    return false
  }
}
function initialRowMetadataBaseField(base: unknown, key: 'type' | 'prototype'): unknown {
  if (!base || typeof base !== 'object') return callbackFreeMetadataUnavailable
  let target: unknown = base
  if (initialRowMetadataProxy(base)) {
    if (!initialRowMetadataNativeReflectGet()) return callbackFreeMetadataUnavailable
    target = initialRowMetadataApply(initialRowMetadataComponentTarget, Prototype, [base])
  }
  const descriptor = initialRowMetadataOwn(target, key)
  // The genuine engine Proxy returns its own nonundefined target value before
  // consulting any inherited component. Unknown Proxies never have a target.
  return descriptor && descriptor.value !== undefined ? descriptor.value : callbackFreeMetadataUnavailable
}
function initialRowMetadataManager(map: unknown): unknown {
  const direct = initialRowMetadataOwn(map, 'entityManager')
  if (direct) return direct.value
  if (!initialRowMetadataAccessor(map, 'entityManager', initialRowMetadataMapManager))
    return callbackFreeMetadataUnavailable
  const world = initialRowMetadataOwn(map, 'world')
  return world ? initialRowMetadataOwn(world.value, 'entityManager')?.value : callbackFreeMetadataUnavailable
}
/** Fresh callback topology for the exact selected Source row and its actual
 * selected allocation lease. This neither calls nor replaces the validator. */
export function isOriginalRuntimeInitialRowMetadataCallbackFree(
  value: unknown,
  key: unknown,
  entity: AuthorityEntity,
  manager: Manager,
): boolean {
  try {
    if (typeof key !== 'string' || !isOriginalRuntimeInitialRowsMetadataCallbackFree(value, manager)) return false
    const binding = initialRowMetadataWeakMap(initialRowsCaptures, value)
    if (binding === callbackFreeMetadataUnavailable) return false
    const rows = initialRowMetadataOwn(binding, 'rows'),
      selectedMap = initialRowMetadataOwn(binding, 'selected')
    if (!rows || !selectedMap) return false
    const row = initialRowMetadataMapRead(rows.value, key),
      selected = initialRowMetadataMapRead(selectedMap.value, key)
    if (row === callbackFreeMetadataUnavailable || selected === callbackFreeMetadataUnavailable) return false
    const selectedEntity = initialRowMetadataOwn(selected, 'entity'),
      allocation = initialRowMetadataOwn(selected, 'allocation')
    if (
      !selectedEntity ||
      !allocation ||
      initialRowMetadataWeakRef(selectedEntity.value) !== entity ||
      !initialRowMetadataLease(manager, entity as unknown as Entity, allocation.value as EntityAllocationLease)
    )
      return false
    const sourcePath = initialRowMetadataOwn(entity, 'sourcePath'),
      base = initialRowMetadataOwn(entity, 'base'),
      map = initialRowMetadataOwn(entity, 'map'),
      rowPath = initialRowMetadataOwn(row, 'sourcePath'),
      rowType = initialRowMetadataOwn(row, 'type'),
      rowPrototype = initialRowMetadataOwn(row, 'prototypeId')
    return (
      !!sourcePath &&
      !!base &&
      !!map &&
      !!rowPath &&
      !!rowType &&
      !!rowPrototype &&
      sourcePath.value === rowPath.value &&
      initialRowMetadataBaseField(base.value, 'type') === rowType.value &&
      initialRowMetadataBaseField(base.value, 'prototype') === rowPrototype.value &&
      initialRowMetadataManager(map.value) === manager
    )
  } catch {
    return false
  }
}

/** Exact ordinary selected-row read topology. This inspection never invokes
 * the inspected row, lease or Proxy; the original validator must still run. */
const currentInitialNativeGetTarget = readPrototypeNativeComponentGetTarget,
  currentInitialProxyCheck = matchesManagerNativeRegistrationProxyCheck
export function isOriginalRuntimeInitialRowCurrentMetadataCallbackFree(
  value: unknown,
  key: unknown,
  manager: Manager,
  entity?: AuthorityEntity,
): boolean {
  try {
    if (typeof key !== 'string' || !isOriginalRuntimeInitialRowsMetadataCallbackFree(value, manager)) return false
    const binding = initialRowMetadataWeakMap(initialRowsCaptures, value)
    if (binding === callbackFreeMetadataUnavailable) return false
    const rows = initialRowMetadataOwn(binding, 'rows'),
      row = rows && initialRowMetadataMapRead(rows.value, key)
    if (!rows || !row || row === callbackFreeMetadataUnavailable || initialRowMetadataOwn(row, 'key')?.value !== key)
      return false
    if (entity === undefined) return true
    // The actual selected validator calls its lease's original defining-owner
    // body. Refuse a custom cached classifier before querying that metadata.
    if (!currentInitialProxyCheck(initialRowMetadataProxy)) return false
    const base = initialRowMetadataOwn(entity, 'base')?.value
    if (!base || typeof base !== 'object') return false
    if (initialRowMetadataProxy(base)) {
      const target = currentInitialNativeGetTarget(base)
      if (!target) return false
      const type = initialRowMetadataOwn(target, 'type'),
        prototype = initialRowMetadataOwn(target, 'prototype')
      if (!type || type.value === undefined || !prototype || prototype.value === undefined) return false
    }
    return isOriginalRuntimeInitialRowMetadataCallbackFree(value, key, entity, manager)
  } catch {
    return false
  }
}
