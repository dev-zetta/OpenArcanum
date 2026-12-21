import { authorityProfile } from '../../../shared/profiler/runtime'
import {
  copyOwnedRegistryGeneration,
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
  registryMapSize,
  type OwnedRegistryGenerationToken,
} from '../../../shared/entity/OwnedRegistryGeneration'
import {
  readAuthorityObjectLightSeedPopulationOperationMetadata as lightPopulationMetadata,
  isAuthorityObjectLightSeedPopulationOperationNative as lightPopulationNative,
  performAuthorityObjectLightSeedPopulationLoop as lightPopulationPerform,
  performAuthorityObjectLightSeedPopulationCurrentOriginalRow as lightPopulationOriginalRow,
  type AuthorityObjectLightSeedPopulationOperation,
  type AuthorityObjectLightSeedPopulationOperationMetadata,
} from '../AuthorityObjectLights'
import {
  prepareAuthorityObjectLightSeedNativeRow as seedPrepareRow,
  readAuthorityObjectLightSeedNativeRowMetadata as seedRowMetadata,
  performAuthorityObjectLightSeedNativeRow as seedPerformRow,
  disposeAuthorityObjectLightSeedNativeRow as seedDisposeRow,
  readAuthorityObjectLightSeedFactsTailMetadata as seedTailMetadata,
  performAuthorityObjectLightSeedFactsTail as seedPerformTail,
  isAuthorityObjectLightSeedSelectedResultMetadataCurrent as seedSelectedData,
  type AuthorityObjectLightSeedNativeRow,
  type AuthorityObjectLightSeedFactsTail,
} from '../AuthorityObjectLightSeeds'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  captureOriginalSourceHistoryPlanningLifetime,
  captureOriginalSourceHistoryPlanningChild,
  assertOriginalSourceHistoryPlanningChildLifetimes,
  assertOriginalSourceHistoryPlanningLifetime,
  disposeOriginalSourceHistoryPlanningLifetime,
  type OriginalSourceHistoryPlanningLifetime,
} from '../OriginalSourceHistory'
import {
  captureOriginalRuntimeInitialRowsPlanningLifetime,
  assertOriginalRuntimeInitialRowsPlanningLifetime,
  disposeOriginalRuntimeInitialRowsPlanningLifetime,
  type OriginalRuntimeInitialRowsPlanningLifetime,
} from '../OriginalRuntimeReferences'

import { createHash, randomBytes } from 'node:crypto'
import { types } from 'node:util'
import type ScriptEngine from '../../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import type AuthorityBloodBirths from '../AuthorityBloodBirths'
import {
  readAuthorityPendingBloodAllocation,
  assertAuthorityBloodReferenceBindings,
  readAuthorityBloodReferenceMember,
} from '../AuthorityBloodBirths'
import type AuthorityProjectileBirths from '../AuthorityProjectileBirths'
import { readAuthorityPendingProjectileAllocation } from '../AuthorityProjectileBirths'
import type AuthorityItemTransactions from '../AuthorityItemTransactions'
import {
  contributeAuthorityAllocationDraft,
  readAuthorityAllocationFinalCandidate,
  readAuthorityItemFinalCandidate,
} from '../AuthorityItemTransactions'
import {
  OriginalObjectPool,
  isOriginalObjectPoolValidHandleCallbackFree,
  type OriginalObjectHandle,
  type OriginalObjectPoolState,
} from '@openarcanum/original-formats/maps/OriginalObjectPool'
import {
  OriginalPermanentIdCache,
  compareOriginalObjectIds,
} from '@openarcanum/original-formats/maps/OriginalPermanentIdCache'
import { decodeOriginalObjectId } from '@openarcanum/original-formats/maps/OriginalObject'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import Entity from '../../../shared/entity/Entity'
import {
  getFixedAllocationStructure,
  assertFixedAllocationStructureIdentity,
  captureFixedAllocationRegistryCheck,
  captureFixedAllocationOwnedRegistryCheck,
  isFixedAllocationStructureIdentityCallbackFree,
  type AuthorityFixedAllocationStructure,
} from '../AuthorityFixedAllocationStructure'
import Manager, {
  matchesManagerNativeRegistrationProxyCheck,
  isManagerEntityAllocationLeaseCallbackFree,
  reviewManagerNativeRegistrationPreflight,
  readManagerNativeRegistrationPhase,
  assertManagerNativeRegistrationEntity,
  captureManagerPlanningAllocation,
  captureManagerPlanningAllocationFromLease,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  captureManagerPlanningSourceDocument,
  assertManagerPlanningSourceDocument,
  disposeManagerPlanningSourceDocument,
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
  type EntityPlanningAllocationStamp,
  type EntityPlanningSourceDocumentStamp,
  type EntityAllocationLease,
  type StagedEntityRegistration,
} from '../../../shared/entity/Manager'
import type { AuthorityEntity, AuthorityMap } from '../AuthorityTypes'
import { sameAuthorityWorld } from '../AuthorityWorldScope'
import {
  bindOriginalRuntimeInitialRowReview,
  readOriginalRuntimeInitialRows,
  readOriginalStaticTemporaryIds,
  type OriginalStaticTemporaryIds,
  isOriginalRuntimeInitialRowsMetadataCallbackFree,
  isOriginalRuntimeInitialRowMetadataCallbackFree,
  reviewOriginalRuntimeInitialRow,
  type OriginalRuntimeInitialRows,
} from '../OriginalRuntimeReferences'
import {
  isAuthorityReferenceUniverseInitialMemberCurrentMetadataCallbackFree,
  isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree,
  reviewAuthorityReferenceUniverseInitialMemberNative,
  reviewAuthorityReferenceSupplier,
  callAuthorityReferenceSupplier,
  type AuthorityReferenceUniverseSupplierReview,
  captureAuthorityReferenceUniversePlanningStamp,
  reobserveAuthorityReferenceUniversePlanningRegistry,
  assertAuthorityReferenceUniversePlanningStamp,
  disposeAuthorityReferenceUniversePlanningStamp,
  type AuthorityReferenceUniversePlanningStamp,
  assertAuthorityReferenceUniversePopulationTail,
  readAuthorityReferenceUniverse,
  readAuthorityReferenceUniverseNative,
  type AuthorityReferenceUniverse,
  type AuthorityReferenceUniverseMember,
} from '../AuthorityReferenceUniverse'
import {
  hasCommittedAuthorityReferenceRoster,
  reviewRetainedAuthorityReferenceRoster,
  type RetainedAuthorityReferenceMember,
} from '../AuthorityReferenceUniverse'
import {
  captureOriginalNotificationWrites,
  type OriginalNotificationWrites,
  captureOriginalNotificationReference,
  recaptureOriginalNotificationReference,
  validateOriginalNotificationReference,
  type OriginalNotificationReference,
  type OriginalNotificationValidation,
} from '../OriginalNotificationReferences'
import { getOriginalCurrentObjectId, originalObjectIdStaticDomain } from '../OriginalCurrentObjectId'
import {
  isOriginalSourceHistoryTemporaryIdMetadataCallbackFree,
  readOriginalSourceHistoryTemporaryId,
  readOriginalSourceHistoryCache,
  type OriginalSourceHistory,
} from '../OriginalSourceHistory'
import { lookupOriginalPermanentId, type OriginalPermanentIdLookupReport } from '../OriginalPermanentIdLookup'
import AuthorityStaticReferenceQueries, {
  assertAuthorityStaticReferenceQueries,
} from '../AuthorityStaticReferenceQueries'
import {
  readAuthoritySourceGroundRoutePrefixMetadata,
  performAuthoritySourceGroundRoutePrefix,
  type AuthoritySourceGroundRoutePrefixOperation,
  type AuthoritySourceGroundRoutePrefixMetadata,
} from '../AuthoritySourceGroundOrder'

import Utils from '../../../shared/misc/Utils'
import GameMap from '../../../shared/map/GameMap'
import {
  callbackFreeMetadataOwn,
  callbackFreeMetadataArray,
  callbackFreeMetadataMap,
  callbackFreeMetadataAccessor,
  callbackFreeMetadataGlobals,
  callbackFreeMetadataWeakMap,
} from '../AuthorityCallbackFreeMetadata'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningMap,
  readAuthorityRawPlanningFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import {
  CODEC,
  HISTORICAL,
  JoinedWeakMap,
  LIMIT,
  PLANNING_ROWS_PER_RECIPE,
  PROFILE,
  SpatialArray,
  SpatialMap,
  SpatialWeakRef,
  allocationHandleDescriptor,
  allocationHandleFreeze,
  allocationHandleFrozen,
  cacheKey,
  cacheKeyFromBytes,
  cacheMemoArrayFrom,
  check,
  data,
  handle,
  handleKey,
  idBytes,
  joinedApply,
  joinedArray,
  joinedArrayValues,
  joinedCheck,
  joinedCurrentObjectPrototype,
  joinedCurrentParserDispatch,
  joinedCurrentPoolValidity,
  joinedDataLookup,
  joinedFaults,
  joinedFixedIteratorDispatch,
  joinedHasOwn,
  joinedIsMap,
  joinedIsProxy,
  joinedIterator,
  joinedKeys,
  joinedLexical,
  joinedManagerProxyMatches,
  joinedManagerRegistryIs,
  joinedMapGet,
  joinedMapManager,
  joinedMapSize,
  joinedOwn,
  joinedProto,
  joinedRegistryDispatch,
  joinedSelectedLeaseMetadata,
  joinedValue,
  joinedWeakGet,
  joinedWeakSet,
  namespace,
  nonzero,
  planningApply,
  planningDeref,
  planningMapGet,
  planningMapSize,
  planningPreparedReferences,
  planningWeakDelete,
  planningWeakGet,
  planningWeakSet,
  positive,
  revisionMethodIs,
  routePrefixEnvironmentCurrent,
  routePrefixHistory,
  routePrefixMember,
  routePrefixMetadata,
  routePrefixOwnedRegistry,
  routePrefixPerform,
  routePrefixSameOwn,
  spatialApply,
  spatialCell,
  spatialDeref,
  spatialFreeze,
  spatialHandleKey,
  spatialMapGet,
  spatialMapSet,
  spatialMapSize,
  spatialSafeInteger,
  spatialWeakDelete,
  spatialWeakGet,
  spatialWeakSet,
  text,
  uint,
  type AllocationRowReader,
  type AuthorityRuntimeReferenceCacheInsertion,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidateRow,
  type AuthorityRuntimeReferenceCaptureSupplierReview,
  type AuthorityRuntimeReferenceExecution,
  type AuthorityRuntimeReferenceLookup,
  type AuthorityRuntimeReferencePlanningPopulation,
  type AuthorityRuntimeReferencePlanningRewind,
  type AuthorityRuntimeReferencePlanningRow,
  type AuthorityRuntimeReferencePopulationReview,
  type AuthorityRuntimeReferenceSpatialMember,
  type AuthorityRuntimeReferenceSpatialRow,
  type AuthorityRuntimeReferenceSpatialSnapshot,
  type AuthorityRuntimeReferenceSpatialView,
  type Binding,
  type CacheCoverageMemo,
  type CacheEntry,
  type CacheIdentity,
  type Candidate,
  type Entry,
  type FixedPopulationChecks,
  type GroundPopulationReview,
  type PlanningPopulation,
  type PopulationExpected,
  type PopulationReview,
  type PreparedRuntimeReferences,
  type ReferencePlanningRewind,
  type RetainedPopulationCheck,
  type RetainedPopulationRoster,
  type RouteNativePrefixSelection,
  type Scope,
  type SpatialView,
  type State,
} from './support'
import {
  planningPopulationAssert,
  populationAllocationRow,
  populationCurrentAllocationReview,
  populationHandleFor,
  populationMapGet,
  populationPoolValid,
} from '../AuthorityRuntimeReferences'

export function _m__p_build(_self: AuthorityRuntimeReferences, 
  before: State | null,
  registry: ReadonlyMap<string, Entity>,
  universe: AuthorityReferenceUniverse,
  members: readonly AuthorityReferenceUniverseMember[],
  world: string,
  registration?: StagedEntityRegistration,
): State {
  const scope = _self._p_live(),
    births = _self._p_birthBuildScope(before, registration),
    consumedBirths = new Set<string>(),
    pool = before
      ? OriginalObjectPool.fromSnapshot(births?.pool.snapshot() ?? before.snapshot.pool, { maxSlots: LIMIT })
      : new OriginalObjectPool({ initialGeneration: 1, maxSlots: LIMIT }),
    entries = new Map<string, Entry>(),
    next = { value: births?.nextIncarnation ?? before?.snapshot.nextIncarnation ?? 1 }
  for (const row of scope.sourceRows
    ? _self._p_joinedFrame
      ? reviewAuthorityReferenceSupplier(_self._p_joinedFrame.review, () =>
          readOriginalRuntimeInitialRows(scope.sourceRows!, scope.manager),
        )
      : readOriginalRuntimeInitialRows(scope.sourceRows, scope.manager)
    : []) {
    const key = `source:${row.key}`,
      previous = before?.entries.get(key)
    if (previous) entries.set(key, previous)
    else {
      const h = _self._p_allocate(pool)
      const current = _self._p_initialCurrent(row.rawObjectId, row.key)
      entries.set(key, {
        row: Object.freeze({
          ...current,
          key,
          memberKey: null,
          originKind: 'source-metadata',
          originKey: row.key,
          sourceRowKey: row.key,
          mapId: row.mapId,
          type: row.type,
          typeId: row.typeId,
          prototypeId: row.prototypeId,
          active: true,
          incarnation: next.value++,
          handle: h,
          rawObjectId: row.rawObjectId,
        }),
        binding: null,
        current,
      })
    }
  }
  for (const member of members) {
    const key = member.lineage.sourceRowKey ? `source:${member.lineage.sourceRowKey}` : `modern:${member.key}`,
      previous = before?.entries.get(key) ?? entries.get(key)
    const reserved = births?.rows.get(member.entity.sourcePath)
    if (reserved) {
      const row = reserved.row
      check(
        !previous &&
          reserved.entity.deref() === member.entity &&
          member.active &&
          member.lineage.kind === row.originKind &&
          row.originKind === reserved.kind + '-birth' &&
          key === row.key &&
          member.key === row.memberKey &&
          member.lineage.key === row.originKey,
        'final birth lineage differs from the actual pending reservation',
      )
      entries.set(key, {
        row,
        binding: _self._p_binding(member, registry, registration),
        current: Object.freeze({
          currentObjectId: row.currentObjectId,
          currentIdOrigin: row.currentIdOrigin,
          temporaryId: row.temporaryId,
          modified: row.modified,
        }),
      })
      consumedBirths.add(reserved.id)
      continue
    }
    // A freshly minted source slot becomes executable without reallocating
    // the slot; its initial exact allocation reviewer supplies the grant.
    if (!before && member.lineage.sourceRowKey && previous) {
      const binding = _self._p_binding(member, registry, registration)
      entries.set(key, {
        row: Object.freeze({
          ...previous.row,
          memberKey: member.key,
          originKind: member.lineage.kind,
          originKey: member.lineage.key,
        }),
        binding,
        current: previous.current,
      })
    } else entries.set(key, _self._p_rowBinding(member, pool, world, next, previous, registration, registry))
  }
  check(
    !births || consumedBirths.size === births.rows.size,
    'final Reference universe omitted a pending birth allocation',
  )
  if (before)
    for (const [key, entry] of before.entries)
      if (!entries.has(key)) {
        check(
          !entry.row.active && entry.row.sourceRowKey === null && HISTORICAL.includes(entry.row.originKind),
          'active/source allocation was omitted',
        )
        entries.set(key, { row: entry.row, binding: null, current: entry.current })
      }
  const sourceMembers = new Set(
    members.map(member => member.lineage.sourceRowKey).filter(value => value !== undefined),
  )
  for (const row of scope.sourceRows ? readOriginalRuntimeInitialRows(scope.sourceRows, scope.manager) : [])
    if (row.sourcePath !== null) check(sourceMembers.has(row.key), 'selected source allocation missing from roster')
  const insertions = before ? [...before.cacheInsertions] : []
  for (const entry of entries.values())
    if (
      entry.row.active &&
      (!before || before.entries.get(entry.row.key)?.row.incarnation !== entry.row.incarnation)
    ) {
      const oid = decodeOriginalObjectId(Buffer.from(entry.current.currentObjectId, 'hex'))
      if (oid.kind === 'guid' || oid.kind === 'prototype' || oid.kind === 'position')
        insertions.push(
          Object.freeze({
            key: entry.row.key,
            incarnation: entry.row.incarnation,
            rawObjectId: entry.current.currentObjectId,
            handle: entry.row.handle,
            origin: before
              ? 'modern-activation'
              : _self._p_certifiedCache(entry.row.sourceRowKey, entry.current.currentObjectId)
                ? 'source-commuted'
                : 'modern-initial',
          }),
        )
    }
  return _self._p_stateValue(pool, entries, registry, universe, world, next.value, insertions)
}

export function _m__p_certifiedCache(_self: AuthorityRuntimeReferences, sourceRowKey: string | null, rawObjectId: string): boolean {
  const scope = _self._p_live(),
    row = sourceRowKey === null ? undefined : scope.sourceCache.get(sourceRowKey)
  // Certification belongs to immutable source origin, not the actor's later
  // physical map. A move does not rewrite its current ID or cached aliases.
  return (
    !!row &&
    row.rawObjectId === rawObjectId &&
    scope.sourceRows !== undefined &&
    reviewOriginalRuntimeInitialRow(scope.sourceRows, sourceRowKey!).mapId === row.mapId
  )
}

export function _m__p_stateValue(_self: AuthorityRuntimeReferences, 
  pool: OriginalObjectPool,
  entries: ReadonlyMap<string, Entry>,
  registry: ReadonlyMap<string, Entity>,
  universe: AuthorityReferenceUniverse,
  world: string,
  nextIncarnation: number,
  cacheInsertions: readonly AuthorityRuntimeReferenceCacheInsertion[],
): State {
  check(entries.size <= LIMIT && positive(nextIncarnation), 'registry bound exceeded')
  const poolState = pool.snapshot()
  check(
    poolState.headers.every(header => header >>> 8 < poolState.nextGeneration),
    'modern reference generation domain exhausted',
  )
  entries = new Map([...entries].map(([key, entry]) => [key, { ...entry }]))
  const handles = new Map<string, Entry>(),
    actors = new Map<Entity, Entry>(),
    cache = new OriginalPermanentIdCache({ isValidHandle: h => _self._p_valid(state, h, true) })
  let activeActorCount = 0
  for (const entry of entries.values()) {
    const handle = entry.row.handle
    check(pool.isValidHandle(handle), 'row handle missing or duplicated')
    const key = handleKey(handle)
    check(!handles.has(key), 'row handle missing or duplicated')
    handles.set(key, entry)
    if (!types.isProxy(handle) && allocationHandleFrozen(handle)) _self._p_installedHandleKeys.set(handle, key)
    if (entry.binding) {
      check(!actors.has(entry.binding.entity), 'duplicate execution allocation')
      actors.set(entry.binding.entity, entry)
      if (entry.row.active) activeActorCount++
    }
  }
  const state: State = {
    pool,
    entries,
    handles,
    actors,
    activeActorCount,
    cache,
    cacheEntries: new Map(),
    cacheOrdered: null,
    cacheInsertions: Object.freeze([...cacheInsertions]),
    registry,
    universe,
    snapshot: Object.freeze({
      format: 'openarcanum-authority-runtime-references',
      version: 2,
      profile: PROFILE,
      codec: CODEC,
      identity: _self.identity,
      namespace: world,
      nextIncarnation,
      pool: poolState,
    }),
  }
  check(cacheInsertions.length <= LIMIT, 'cache insertion journal bound exceeded')
  const keys = new Map<string, AuthorityRuntimeReferenceCacheInsertion>(),
    applied: AuthorityRuntimeReferenceCacheInsertion[] = []
  for (const insertion of cacheInsertions) {
    const fingerprint = cacheKey(insertion.rawObjectId),
      equal = keys.get(fingerprint)
    if (equal && handleKey(equal.handle) !== handleKey(insertion.handle)) {
      const a = entries.get(equal.key),
        b = entries.get(insertion.key),
        oid = decodeOriginalObjectId(Buffer.from(insertion.rawObjectId, 'hex'))
      if (oid.kind === 'prototype' && a?.row.sourceRowKey && b?.row.sourceRowKey) {
        const source = _self._p_live().sourceRows!,
          x = reviewOriginalRuntimeInitialRow(source, a.row.sourceRowKey),
          y = reviewOriginalRuntimeInitialRow(source, b.row.sourceRowKey)
        check(
          x.kind === 'prototype' &&
            y.kind === 'prototype' &&
            x.prototypeId === y.prototypeId &&
            x.sourceSha256 === y.sourceSha256,
          'conflicting global prototype cache identity',
        )
        continue
      }
      check(equal.key === insertion.key, 'ambiguous global permanent ID')
    }
    _self._p_cacheSet(state, insertion.rawObjectId, insertion.handle)
    applied.push(insertion)
    keys.set(fingerprint, insertion)
  }
  state.cacheInsertions = Object.freeze(applied)
  _self._p_assertCacheCoverage(state)
  check(
    poolState.liveCount === entries.size && pool.walk().length === entries.size,
    'pool does not exactly cover registry rows',
  )
  if (!_self._p_joinedFrame && readOwnedRegistryGenerationMetadata(registry)) {
    state.cacheEntries = copyOwnedRegistryGeneration(state.cacheEntries)
  }
  return state
}

export function _m__p_samePrototype(_self: AuthorityRuntimeReferences, a: Entry, b: Entry): boolean {
  if (a.binding || b.binding || !a.row.sourceRowKey || !b.row.sourceRowKey) return false
  const source = _self._p_live().sourceRows!,
    x = reviewOriginalRuntimeInitialRow(source, a.row.sourceRowKey),
    y = reviewOriginalRuntimeInitialRow(source, b.row.sourceRowKey)
  return (
    x.kind === 'prototype' &&
    y.kind === 'prototype' &&
    x.prototypeId === y.prototypeId &&
    x.sourceSha256 === y.sourceSha256
  )
}

export function _m__p_assertCacheCoverage(_self: AuthorityRuntimeReferences, state: State, reuseIdentities = false, profileReuse = false): void {
  let memo: CacheCoverageMemo | undefined
  if (reuseIdentities) {
    memo = joinedApply(joinedWeakGet, _self._p_cacheCoverageMemos, [state]) as CacheCoverageMemo | undefined
    if (!memo) {
      // Native array construction defines every indexed slot as own DATA.
      // Occupancy within one State is bounded by its allocation table.
      const length = joinedApply(joinedMapSize, state.entries, []) as number
      const rows = joinedApply(cacheMemoArrayFrom, joinedLexical.Array, [
        { __proto__: null, length },
        () => undefined,
      ]) as (CacheIdentity | undefined)[]
      memo = { rows, busy: false }
      joinedApply(joinedWeakSet, _self._p_cacheCoverageMemos, [state, memo])
    }
    // A cache provider may invoke another review. It gets its own live
    // traversal and cannot edit the outer review's ordered scratch rows.
    if (memo.busy) memo = undefined
    else memo.busy = true
  }
  try {
    _self._p_reviewCacheCoverage(state, reuseIdentities, memo?.rows, profileReuse)
  } finally {
    if (memo) memo.busy = false
  }
}

export function _m__p_reviewCacheCoverage(_self: AuthorityRuntimeReferences, 
  state: State,
  reuseIdentities: boolean,
  rows: (CacheIdentity | undefined)[] | undefined,
  profileReuse: boolean,
): void {
  // The handle index is built from these same private rows and is never
  // edited. An exact issued handle needs no second index lookup. Aliases
  // and replaced readers still go through the live target lookup.
  const canUseExactHandle = () =>
    revisionMethodIs(state.handles, 'get', joinedMapGet) &&
    revisionMethodIs(state.pool, 'isValidHandle', populationPoolValid) &&
    (readOwnedRegistryGenerationMetadata(state.cacheEntries) !== null ||
      revisionMethodIs(state.cacheEntries, 'get', joinedMapGet))
  let direct = reuseIdentities && canUseExactHandle()
  const cacheAtStart = state.cacheEntries,
    stamp = direct ? readOwnedRegistryGenerationMetadata(cacheAtStart)?.stamp : undefined
  let index = 0,
    reused = 0
  for (const entry of state.entries.values())
    if (entry.row.active) {
      const raw = entry.current.currentObjectId,
        ordinal = index++
      let identity = rows && ordinal < rows.length ? rows[ordinal] : undefined
      if (identity?.entry !== entry || identity.raw !== raw) {
        const bytes = Buffer.from(raw, 'hex'),
          { kind } = decodeOriginalObjectId(bytes)
        identity = {
          entry,
          raw,
          key: kind === 'guid' || kind === 'position' || kind === 'prototype' ? cacheKeyFromBytes(bytes) : null,
          prototype: kind === 'prototype',
          exactCache: undefined,
          exactHandle: undefined,
        }
        if (rows && ordinal < rows.length) rows[ordinal] = identity
      }
      if (identity.key === null) continue
      const expected = entry.row.handle
      // Only reuse the exact immutable mapping. A live pool slot can still
      // expire. Current-ID writes and generation replacement are reobserved.
      if (
        direct &&
        stamp &&
        identity.exactCache === stamp &&
        identity.exactHandle === expected &&
        state.cacheEntries === cacheAtStart
      ) {
        check(state.pool.isValidHandle(expected), 'active current ID is missing its exact cache mapping')
        reused++
        continue
      }
      const liveCache = state.cacheEntries,
        cacheEntry = liveCache.get(identity.key),
        cached = cacheEntry?.handle
      if (direct && cacheEntry?.immutableHandleKey !== undefined && cached === expected) {
        check(state.pool.isValidHandle(cached), 'active current ID is missing its exact cache mapping')
        if (
          stamp &&
          liveCache === cacheAtStart &&
          !joinedIsProxy(cacheEntry) &&
          allocationHandleFrozen(cacheEntry) &&
          callbackFreeMetadataOwn(cacheEntry, 'handle')?.value === expected &&
          callbackFreeMetadataOwn(cacheEntry, 'immutableHandleKey')
        ) {
          identity.exactCache = stamp
          identity.exactHandle = expected
        }
        continue
      }
      const target = cacheEntry && state.handles.get(cacheEntry.immutableHandleKey ?? handleKey(cacheEntry.handle))
      check(
        cached &&
          target &&
          target.row.active &&
          state.pool.isValidHandle(cached) &&
          ((cached.low === expected.low && cached.high === expected.high) ||
            (identity.prototype && _self._p_samePrototype(entry, target))),
        'active current ID is missing its exact cache mapping',
      )
      if (direct) direct = canUseExactHandle()
    }
  if (rows && rows.length > index) rows.length = index
  if (profileReuse) authorityProfile.counter('references', 'Reused exact current ID mappings', reused, 'count')
}

export function _m__p_cacheSet(_self: AuthorityRuntimeReferences, state: State, rawObjectId: string, h: OriginalObjectHandle): void {
  const fingerprint = cacheKey(rawObjectId),
    before = state.cacheEntries.get(fingerprint)
  state.cache.set(Buffer.from(rawObjectId, 'hex'), h)
  // Only own, frozen words can keep their key across population audits.
  let immutableHandleKey: string | undefined
  if (!types.isProxy(h) && allocationHandleFrozen(h)) {
    const low = allocationHandleDescriptor(h, 'low'),
      high = allocationHandleDescriptor(h, 'high')
    if (
      low &&
      high &&
      joinedHasOwn(low, 'value') &&
      joinedHasOwn(high, 'value') &&
      uint(low.value) &&
      uint(high.value)
    ) {
      immutableHandleKey = `${low.value}:${high.value}`
    }
  }
  const entry = Object.freeze({ rawObjectId: before?.rawObjectId ?? rawObjectId, handle: h, immutableHandleKey })
  const cache = state.cacheEntries
  if (readOwnedRegistryGenerationMetadata(cache)) {
    state.cacheEntries = copyOwnedRegistryGeneration(cache, [fingerprint, entry])
  } else {
    ;(cache as Map<string, CacheEntry>).set(fingerprint, entry)
  }
  state.cacheOrdered = null
}

export function _m__p_installBindings(_self: AuthorityRuntimeReferences, state: State, strictMaps = false, candidate?: Candidate): State {
  const scope = _self._p_live(),
    entries = new Map<string, Entry>()
  if (!candidate || !_self._p_reviewInstallBindings(candidate, scope, state, entries, strictMaps))
    for (const [key, entry] of state.entries) {
      const b = entry.binding
      if (!b) {
        entries.set(key, entry)
        continue
      }
      _self._p_checkBinding(b, true)
      check(
        (_self._p_joinedFrame
          ? _self._p_joinedMapValue(scope.manager.entities, b.id)
          : scope.manager.entities.get(b.id)) === b.entity &&
          b.entity.map &&
          (_self._p_joinedFrame
            ? _self._p_joinedMapValue(scope.maps, b.entity.map.id!)
            : scope.maps.get(b.entity.map.id!)) === b.entity.map,
        'final execution map or registration missing',
      )
      check(!strictMaps || entry.row.mapId === b.entity.map.id, 'restored physical map differs from saved registry')
      b.lease ??= _self._p_joinedFrame
        ? callAuthorityReferenceSupplier<EntityAllocationLease>(
            _self._p_joinedFrame.review,
            scope.manager,
            'captureEntityAllocation',
            [b.entity],
          )
        : scope.manager.captureEntityAllocation(b.entity)
      entries.set(key, {
        row: Object.freeze({ ...entry.row, mapId: b.entity.map.id! }),
        binding: b,
        current: entry.current,
      })
    }
  return _self._p_stateValue(
    state.pool,
    entries,
    state.registry,
    state.universe,
    state.snapshot.namespace,
    state.snapshot.nextIncarnation,
    state.cacheInsertions,
  )
}

export function _m__p_valid(_self: AuthorityRuntimeReferences, 
  state: State,
  value: OriginalObjectHandle,
  review: boolean,
  supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
): boolean {
  if (!nonzero(value)) return true
  const entry = state.handles.get(handleKey(value))
  if (!entry || !entry.row.active || !state.pool.isValidHandle(value)) return false
  if (entry.binding) {
    if (supplierReview) _self._p_checkBinding(entry.binding, review, supplierReview)
    else {
      try {
        _self._p_checkBinding(entry.binding, review)
      } catch {
        return false
      }
    }
  }
  return true
}

export function _m__p_routePrefixSelection(_self: AuthorityRuntimeReferences, 
  operation: AuthoritySourceGroundRoutePrefixOperation,
  metadata: AuthoritySourceGroundRoutePrefixMetadata,
): RouteNativePrefixSelection | null {
  try {
    if (
      !routePrefixEnvironmentCurrent() ||
      !joinedCurrentParserDispatch() ||
      !joinedFixedIteratorDispatch() ||
      !joinedManagerProxyMatches(joinedIsProxy)
    )
      return null
    const scope = _self._p_scope,
      state = _self._p_state
    if (
      !scope ||
      !state ||
      _self._p_joinedFrame ||
      _self._p_joinedPreparing ||
      _self._p_registrationPreparing ||
      _self._p_joinedSupplierDepth !== 0 ||
      joinedApply(joinedMapSize, _self._p_joinedUniverses, []) !== 0 ||
      joinedApply(joinedMapSize, _self._p_registrationUniverses, []) !== 0
    )
      return null
    const manager = joinedValue(scope, 'manager') as Manager,
      registry = joinedValue(state, 'registry') as ReadonlyMap<string, Entity>,
      actor = joinedValue(metadata, 'actor') as Entity,
      input = joinedValue(metadata, 'handle') as OriginalObjectHandle,
      lease = joinedValue(metadata, 'lease') as EntityAllocationLease
    if (
      joinedValue(metadata, 'references') !== _self ||
      joinedValue(metadata, 'manager') !== manager ||
      manager !== _self._p_captureScopeManager ||
      !joinedManagerRegistryIs(manager, registry) ||
      !joinedRegistryDispatch(registry) ||
      joinedDataLookup(_self, 'allocationRow') !== populationAllocationRow
    )
      return null
    // Scope can escape as an old currentMap receiver; every slot must remain own DATA.
    const sourceCache = joinedValue(scope, 'sourceCache'),
      currentMap = joinedValue(scope, 'currentMap')
    const engine = joinedValue(manager, 'gameEngine'),
      options = joinedValue(engine, 'options'),
      systems = joinedValue(manager, 'systems'),
      maps = joinedValue(scope, 'maps'),
      mapRows = joinedValue(scope, 'mapRows')
    if (
      joinedValue(options, 'headless') !== true ||
      !callbackFreeMetadataMap(systems, false) ||
      !callbackFreeMetadataMap(maps, true)
    )
      return null
    const count = callbackFreeMetadataArray(mapRows)
    if (count === null) return null
    for (let index = 0; index < count; index++) {
      const pair = joinedValue(mapRows, '' + index)
      if (
        !pair ||
        typeof pair !== 'object' ||
        callbackFreeMetadataArray(pair) !== 2 ||
        joinedDataLookup(pair, joinedIterator) !== joinedArrayValues
      )
        return null
      const map = joinedValue(pair, '1')
      if (!map || typeof map !== 'object' || joinedIsProxy(map)) return null
      const direct = joinedOwn(map, 'entityManager')
      if (direct) {
        if (!joinedHasOwn(direct, 'value')) return null
      } else if (
        !callbackFreeMetadataAccessor(map, 'entityManager', joinedMapManager) ||
        !callbackFreeMetadataOwn(joinedValue(map, 'world'), 'entityManager')
      )
        return null
      if (!callbackFreeMetadataOwn(map, 'id')) return null
    }
    const sourceRows = joinedValue(scope, 'sourceRows') as OriginalRuntimeInitialRows | undefined,
      history = joinedValue(scope, 'sourceHistory') as OriginalSourceHistory | undefined
    if (!sourceRows || !isOriginalRuntimeInitialRowsMetadataCallbackFree(sourceRows, manager)) return null
    if (history) {
      const rows = joinedValue(sourceRows, 'rows')
      if (!joinedArray(rows) || joinedIsProxy(rows)) return null
      const length = joinedValue(rows, 'length')
      if (typeof length !== 'number' || !Number.isSafeInteger(length) || length <= 0) return null
      const first = joinedValue(rows, '0'),
        key = joinedValue(first, 'key')
      if (!routePrefixHistory(history, sourceRows, manager, key)) return null
    }
    if (!input || typeof input !== 'object' || joinedIsProxy(input)) return null
    const prototype = joinedProto(input),
      keys = joinedKeys(input),
      low = joinedValue(input, 'low'),
      high = joinedValue(input, 'high')
    if (
      (prototype !== joinedCurrentObjectPrototype && prototype !== null) ||
      keys.length !== 2 ||
      !uint(low) ||
      !uint(high) ||
      (low === 0 && high === 0)
    )
      return null
    const handles = joinedValue(state, 'handles'),
      actors = joinedValue(state, 'actors')
    if (
      !joinedIsMap(handles) ||
      joinedIsProxy(handles) ||
      joinedDataLookup(handles, 'get') !== joinedMapGet ||
      !joinedIsMap(actors) ||
      joinedIsProxy(actors) ||
      joinedDataLookup(actors, 'get') !== joinedMapGet
    )
      return null
    const entry = joinedApply(joinedMapGet, handles, [low + ':' + high]) as Entry | undefined
    if (!entry || typeof entry !== 'object' || joinedIsProxy(entry)) return null
    const binding = joinedValue(entry, 'binding') as Binding | null
    if (!binding || joinedValue(binding, 'entity') !== actor || joinedApply(joinedMapGet, actors, [actor]) !== entry)
      return null
    const row = joinedValue(entry, 'row'),
      current = joinedValue(entry, 'current')
    if (!row || typeof row !== 'object' || joinedIsProxy(row)) return null
    // These are the actual public projection fields consumed by Ground's
    // old gap check. Presence must not depend on a constructor freeze hook.
    const required = ['key', 'incarnation', 'typeId', 'prototypeId', 'active'] as const
    for (let index = 0; index < required.length; index++) {
      const field = joinedOwn(row, required[index]!)
      if (!field || !joinedHasOwn(field, 'value') || field.enumerable !== true) return null
    }
    const structure = joinedValue(binding, 'structure') as AuthorityFixedAllocationStructure | null,
      member = joinedValue(binding, 'member') as AuthorityReferenceUniverseMember,
      universe = joinedValue(state, 'universe') as AuthorityReferenceUniverse,
      rowHandle = joinedValue(row, 'handle')
    if (
      !structure ||
      joinedValue(rowHandle, 'low') !== low ||
      joinedValue(rowHandle, 'high') !== high ||
      !isFixedAllocationStructureIdentityCallbackFree(structure, manager, actor) ||
      !routePrefixMember(member, universe, manager, registry) ||
      !joinedSelectedLeaseMetadata(manager, actor, lease)
    )
      return null
    const pool = joinedValue(state, 'pool') as OriginalObjectPool,
      method = joinedDataLookup(pool, 'isValidHandle')
    if (!joinedCurrentPoolValidity(pool, method, input) || !_self._p_currentAllocationProjectionData(entry, binding))
      return null
    return {
      operation,
      metadata,
      scope,
      state,
      entry,
      binding,
      registry,
      row,
      current,
      member,
      pool,
      low,
      high,
      manager,
      maps,
      mapRows,
      sourceRows,
      history,
      sourceCache,
      currentMap,
      handles,
      actors,
      rowHandle,
      epoch: _self._p_epoch,
      spatialGeneration: _self._p_spatialGeneration,
    }
  } catch {
    return null
  }
}

export function _m__p_routePrefixCurrent(_self: AuthorityRuntimeReferences, selected: RouteNativePrefixSelection): boolean {
  if (
    selected.scope !== _self._p_scope ||
    selected.state !== _self._p_state ||
    selected.epoch !== _self._p_epoch ||
    selected.spatialGeneration !== _self._p_spatialGeneration
  )
    return false
  const fresh = _self._p_routePrefixSelection(selected.operation, selected.metadata)
  return (
    !!fresh &&
    fresh.metadata === selected.metadata &&
    fresh.scope === selected.scope &&
    fresh.state === selected.state &&
    fresh.entry === selected.entry &&
    fresh.binding === selected.binding &&
    fresh.registry === selected.registry &&
    fresh.handles === selected.handles &&
    fresh.actors === selected.actors &&
    fresh.rowHandle === selected.rowHandle &&
    fresh.row === selected.row &&
    fresh.current === selected.current &&
    fresh.member === selected.member &&
    fresh.pool === selected.pool &&
    fresh.low === selected.low &&
    fresh.high === selected.high &&
    fresh.manager === selected.manager &&
    fresh.maps === selected.maps &&
    fresh.mapRows === selected.mapRows &&
    fresh.sourceRows === selected.sourceRows &&
    fresh.history === selected.history &&
    fresh.sourceCache === selected.sourceCache &&
    fresh.currentMap === selected.currentMap &&
    fresh.epoch === selected.epoch &&
    fresh.spatialGeneration === selected.spatialGeneration
  )
}

export function _m__p_routePrefixInteriorCurrent(_self: AuthorityRuntimeReferences, selected: RouteNativePrefixSelection): boolean {
  if (
    _self._p_routeNativePrefix !== selected ||
    selected.scope !== _self._p_scope ||
    selected.state !== _self._p_state ||
    selected.epoch !== _self._p_epoch ||
    selected.spatialGeneration !== _self._p_spatialGeneration ||
    _self._p_joinedFrame ||
    _self._p_joinedPreparing ||
    _self._p_registrationPreparing ||
    _self._p_joinedSupplierDepth !== 0
  )
    return false
  try {
    if (
      !routePrefixSameOwn(selected.scope, 'manager', selected.manager) ||
      !routePrefixSameOwn(selected.scope, 'maps', selected.maps) ||
      !routePrefixSameOwn(selected.scope, 'mapRows', selected.mapRows) ||
      !routePrefixSameOwn(selected.scope, 'sourceRows', selected.sourceRows) ||
      !routePrefixSameOwn(selected.scope, 'sourceHistory', selected.history) ||
      !routePrefixSameOwn(selected.scope, 'sourceCache', selected.sourceCache) ||
      !routePrefixSameOwn(selected.scope, 'currentMap', selected.currentMap) ||
      !routePrefixSameOwn(selected.state, 'registry', selected.registry) ||
      !routePrefixSameOwn(selected.state, 'pool', selected.pool) ||
      !routePrefixSameOwn(selected.state, 'handles', selected.handles) ||
      !routePrefixSameOwn(selected.state, 'actors', selected.actors) ||
      !routePrefixSameOwn(selected.entry, 'binding', selected.binding) ||
      !routePrefixSameOwn(selected.entry, 'row', selected.row) ||
      !routePrefixSameOwn(selected.entry, 'current', selected.current) ||
      !routePrefixSameOwn(selected.binding, 'entity', selected.metadata.actor) ||
      !routePrefixSameOwn(selected.binding, 'member', selected.member) ||
      !routePrefixSameOwn(selected.row, 'handle', selected.rowHandle) ||
      !routePrefixSameOwn(selected.rowHandle, 'low', selected.low) ||
      !routePrefixSameOwn(selected.rowHandle, 'high', selected.high) ||
      !routePrefixSameOwn(selected.metadata.handle, 'low', selected.low) ||
      !routePrefixSameOwn(selected.metadata.handle, 'high', selected.high) ||
      joinedApply(joinedMapGet, selected.handles, [selected.low + ':' + selected.high]) !== selected.entry ||
      joinedApply(joinedMapGet, selected.actors, [selected.metadata.actor]) !== selected.entry
    )
      return false
    const registry = joinedOwn(selected.manager, 'entities')
    return registry && joinedHasOwn(registry, 'value')
      ? registry.value === selected.registry
      : routePrefixOwnedRegistry(selected.manager, 'entities') === selected.registry
  } catch {
    return false
  }
}

export function _m_reviewRoutePrefixOperation(_self: AuthorityRuntimeReferences, operation: AuthoritySourceGroundRoutePrefixOperation): void {
  const metadata = routePrefixMetadata(operation),
    selected = !_self._p_routeNativePrefix && metadata ? _self._p_routePrefixSelection(operation, metadata) : null
  if (!selected) {
    routePrefixPerform(operation, false)
    return
  }
  _self._p_routeNativePrefix = selected
  let failed = false,
    fault: unknown
  try {
    try {
      routePrefixPerform(operation, true)
    } catch (error) {
      failed = true
      fault = error
    }
    // Revoke even when the performer itself refuses before its own cleanup.
    // Ground also revokes before every ordinary passive-pose closing recipe.
    if (_self._p_routeNativePrefix === selected) _self._p_routeNativePrefix = null
    // Both permissions are off. Ground's canonical DATA and Ref's full
    // fresh admission are independent exits, including after a body fault.
    try {
      joinedCheck(
        routePrefixMetadata(operation) === selected.metadata,
        'ordinary Route prefix Ground metadata changed',
      )
    } catch (error) {
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    try {
      joinedCheck(_self._p_routePrefixCurrent(selected), 'ordinary Route prefix changed its current owner')
    } catch (error) {
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    if (failed) throw fault
  } finally {
    if (_self._p_routeNativePrefix === selected) _self._p_routeNativePrefix = null
  }
}

export function _m__p_allocationRowBody(_self: AuthorityRuntimeReferences, 
  input: OriginalObjectHandle,
  ground?: GroundPopulationReview,
): AuthorityRuntimeReferenceCandidateRow | null {
  const state = _self._p_current()
  if (ground)
    check(state === ground.state && _self._p_epoch === ground.epoch, 'Ground allocation population was superseded')
  // Only handles from an admitted reference table can reuse their words.
  // The current table, pool generation and binding are still reviewed below.
  const installedKey =
    !_self._p_joinedFrame && !_self._p_routeNativePrefix ? _self._p_installedHandleKeys.get(input) : undefined
  const installed = installedKey === undefined ? undefined : state.handles.get(installedKey)
  const useInstalled =
    installed !== undefined &&
    installed.row.handle === input &&
    allocationHandleDescriptor(Object, 'freeze')?.value === allocationHandleFreeze
  const h = useInstalled ? input : handle(input),
    entry = useInstalled ? installed : state.handles.get(handleKey(h))
  if (!nonzero(h) || !entry || !state.pool.isValidHandle(h)) return null
  if (entry.binding) {
    _self._p_checkBinding(entry.binding, true, undefined, ground?.state.registry)
    if (ground) {
      check(state.actors.get(entry.binding.entity) === entry, 'Ground row differs from the installed actor table')
      ground.reviewed.add(entry)
    }
  }
  // Memoize immutable projection only, AFTER every live allocation review.
  // Current-ID writes replace current; universe changes replace Entry.
  const previous = _self._p_allocationRowProjections.get(entry)
  if (previous?.row === entry.row && previous.current === entry.current) return previous.value
  const value = Object.freeze({
    row: Object.freeze({ ...entry.row, ...entry.current }),
    actor: entry.binding ? (entry.binding.entity as unknown as AuthorityEntity) : null,
  })
  _self._p_allocationRowProjections.set(entry, { row: entry.row, current: entry.current, value })
  return value
}

export function _m__p_reviewCurrentPopulation(_self: AuthorityRuntimeReferences, work?: PopulationReview): State {
  const state = _self._p_current(),
    scope = _self._p_scope!
  const rosterSpan = work ? authorityProfile.begin('references', 'Review Universe roster') : undefined
  let retained: RetainedPopulationRoster | undefined
  try {
    if (
      work &&
      !_self._p_joinedFrame &&
      !_self._p_registrationNativeMapContext &&
      readOwnedRegistryProperty(scope.manager, 'entities') === state.registry
    ) {
      if (
        work.roster &&
        reviewRetainedAuthorityReferenceRoster(
          state.universe,
          scope.manager,
          state.registry,
          scope.maps,
          scope.sourceRows,
          work.roster.members,
        )
      ) {
        retained = work.roster
      } else {
        const members = _self._p_members(state.universe, state.registry)
        if (
          !work.roster &&
          hasCommittedAuthorityReferenceRoster(
            state.universe,
            scope.manager,
            state.registry,
            scope.maps,
            scope.sourceRows,
          )
        ) {
          const roster: RetainedAuthorityReferenceMember[] = [],
            late: RetainedPopulationCheck[] = []
          let fixedIds = 0
          for (const member of members) {
            const entity = new WeakRef(member.entity),
              { sourceRowKey } = member.lineage
            roster.push(
              Object.freeze({
                entity,
                key: member.key,
                active: member.active,
                kind: member.lineage.kind,
                lineageKey: member.lineage.key,
                sourceRowKey,
              }),
            )
            // The admitted fixed structure locks the ID slot. The owned
            // registry's exact generation locks its membership. Source lease
            // and map checks are still live, even for these fixed allocations.
            const checkId = !state.actors.get(member.entity)?.binding?.structure
            if (!checkId) fixedIds++
            if (checkId || sourceRowKey !== undefined) late.push(Object.freeze({ entity, checkId, sourceRowKey }))
          }
          work.roster = Object.freeze({ members: Object.freeze(roster), late: Object.freeze(late), fixedIds })
        }
      }
    } else _self._p_members(state.universe, state.registry)
  } finally {
    authorityProfile.end(rosterSpan)
  }
  if (retained) {
    authorityProfile.counter('references', 'Skipped late registry lookups', retained.fixedIds, 'count')
    authorityProfile.counter(
      'references',
      'Skipped late roster rows',
      retained.members.length - retained.late.length,
      'count',
    )
    const { manager, sourceRows } = scope
    let reviewSource: ReturnType<typeof bindOriginalRuntimeInitialRowReview> | undefined
    let reusedSourceOwners = 0
    const tailSpan = authorityProfile.begin('references', 'Review retained roster changes')
    try {
      // Preserve the review order. Later suppliers can change an earlier
      // mutable ID, map relationship or Source allocation after its read.
      const rows = retained.late
      for (let index = 0; index < rows.length; index++) {
        const row = rows[index]!,
          entity = row.entity.deref()
        check(
          entity && (!row.checkId || state.registry.get(entity.id) === entity),
          'retained roster membership changed',
        )
        if (row.sourceRowKey !== undefined) {
          check(sourceRows, 'retained initial Source rows expired')
          if (row.checkId) {
            reviewOriginalRuntimeInitialRow(sourceRows, row.sourceRowKey, entity as unknown as AuthorityEntity)
          } else {
            reviewSource ??= bindOriginalRuntimeInitialRowReview(sourceRows, manager)
            reviewSource(row.sourceRowKey, entity as unknown as AuthorityEntity)
            reusedSourceOwners++
          }
        }
      }
    } finally {
      authorityProfile.end(tailSpan)
    }
    authorityProfile.counter(
      'references',
      'Reused late Source owner bindings',
      Math.max(0, reusedSourceOwners - 1),
      'count',
    )
  }
  const cacheSpan = work ? authorityProfile.begin('references', 'Review current ID cache') : undefined
  try {
    _self._p_assertCacheCoverage(state, !_self._p_joinedFrame, !!work)
  } finally {
    authorityProfile.end(cacheSpan)
  }
  return state
}

export function _m_reviewRetainedGroundPopulation(_self: AuthorityRuntimeReferences, audit: (read: AllocationRowReader) => void): boolean {
  const scope = _self._p_scope,
    state = _self._p_state
  if (!scope || !state || _self._p_populationBusy || _self._p_registrationNativeMapContext) return false
  const { manager, maps, sourceRows } = scope,
    registry = state.registry
  try {
    if (
      readOwnedRegistryProperty(manager, 'entities') !== registry ||
      !AuthorityRuntimeReferences.isOrdinaryGroundAllocationReader(_self, joinedDataLookup(_self, 'allocationRow')) ||
      joinedDataLookup(_self, 'assertCurrentAllocationPopulation') !== populationCurrentAllocationReview ||
      !hasCommittedAuthorityReferenceRoster(state.universe, manager, registry, maps, sourceRows)
    )
      return false
  } catch {
    return false
  }

  const review: GroundPopulationReview = { state, epoch: _self._p_epoch, reviewed: new Set() }
  check(state.actors.size === registry.size, 'Ground allocation population differs from the sealed roster')
  let read: AllocationRowReader | null = handle => {
    check(
      _self.allocationRow === populationAllocationRow &&
        !_self._p_joinedFrame &&
        !_self._p_registrationNativeMapContext &&
        !_self._p_routeNativePrefix,
      'Ground allocation reader changed during population review',
    )
    return _self._p_allocationRowBody(handle, review)
  }
  _self._p_populationBusy = true
  try {
    check(_self._p_current() === state, 'Ground allocation population was superseded')
    assertAuthorityReferenceUniversePopulationTail(state.universe, manager, registry)
    _self._p_assertCacheCoverage(state, true)
    audit(handle => {
      check(read, 'Ground allocation review is closed')
      return read(handle)
    })
    check(review.reviewed.size === state.actors.size, 'Ground audit did not review the complete actor population')
    _self._p_live()
    assertAuthorityReferenceUniversePopulationTail(state.universe, manager, registry)
    check(
      _self._p_scope === scope &&
        _self._p_state === state &&
        _self._p_epoch === review.epoch &&
        scope.manager === manager &&
        scope.maps === maps &&
        scope.sourceRows === sourceRows &&
        readOwnedRegistryProperty(manager, 'entities') === registry,
      'Ground allocation population was superseded',
    )
    return true
  } finally {
    read = null
    _self._p_populationBusy = false
  }
}

export function _m__p_markPlanningRewind(_self: AuthorityRuntimeReferences, candidate: Candidate, phase: ReferencePlanningRewind['phase']): void {
  const rows = candidate.planningRewinds
  if (!rows) return
  for (const row of rows) {
    if (
      row.phase === 'rebased' ||
      row.phase === 'disposed' ||
      row.phase === 'rolled-back' ||
      row.phase === 'published'
    )
      continue
    row.phase = phase
    if (phase === 'applied') row.appliedEpoch = _self._p_epoch
    if (phase === 'rolled-back') row.rollbackEpoch = _self._p_epoch
  }
}

export function _m_preparePlanningRewind(_self: AuthorityRuntimeReferences, 
  old: AuthorityRuntimeReferencePlanningPopulation,
  prepared: PreparedRuntimeReferences,
): AuthorityRuntimeReferencePlanningRewind {
  planningPopulationAssert.call(_self, old)
  const join =
      prepared && typeof prepared === 'object'
        ? (planningWeakGet.call(planningPreparedReferences, prepared) as
            | { owner: WeakRef<AuthorityRuntimeReferences>; token: object }
            | undefined)
        : undefined,
    candidate =
      join && planningDeref.call(join.owner) === _self
        ? (planningMapGet.call(_self._p_pending, join.token) as Candidate | undefined)
        : undefined,
    image = planningWeakGet.call(_self._p_planningPopulations, old) as PlanningPopulation | undefined
  check(
    candidate &&
      image &&
      !candidate.applied &&
      !candidate.published &&
      candidate.before === planningDeref.call(image.state) &&
      candidate.baselineEpoch === image.epoch &&
      _self._p_state === candidate.before &&
      _self._p_epoch === candidate.baselineEpoch,
    'planning rewind requires exact genuine prepared reference prefix',
  )
  const cap: AuthorityRuntimeReferencePlanningRewind = Object.freeze({
      profile: 'authority-runtime-reference-planning-rewind-v1',
      version: 1,
    }),
    binding: ReferencePlanningRewind = {
      old,
      before: new WeakRef(candidate.before),
      beforeEpoch: candidate.baselineEpoch,
      allocations: candidate.allocations,
      phase: 'prepared',
      appliedEpoch: -1,
      rollbackEpoch: -1,
    }
  candidate.planningRewinds ??= new Set()
  candidate.planningRewinds.add(binding)
  planningWeakSet.call(_self._p_planningRewinds, cap, binding)
  return cap
}

export function _m_assertPlanningRewindCandidate(_self: AuthorityRuntimeReferences, 
  receipt: AuthorityRuntimeReferencePlanningRewind,
  old: AuthorityRuntimeReferencePlanningPopulation,
  allocations?: AuthorityRuntimeReferenceCandidate,
): void {
  const binding =
    receipt && typeof receipt === 'object'
      ? (planningWeakGet.call(_self._p_planningRewinds, receipt) as ReferencePlanningRewind | undefined)
      : undefined
  check(
    binding &&
      binding.phase === 'prepared' &&
      binding.old === old &&
      (!allocations || binding.allocations === allocations) &&
      planningDeref.call(binding.before) === _self._p_state &&
      binding.beforeEpoch === _self._p_epoch,
    'planning reference rewind candidate is foreign or no longer prepared',
  )
  planningPopulationAssert.call(_self, old)
}

export function _m_rebasePlanningAfterRewind(_self: AuthorityRuntimeReferences, 
  receipt: AuthorityRuntimeReferencePlanningRewind,
): AuthorityRuntimeReferencePlanningPopulation {
  const binding =
      receipt && typeof receipt === 'object'
        ? (planningWeakGet.call(_self._p_planningRewinds, receipt) as ReferencePlanningRewind | undefined)
        : undefined,
    { scope, state } = _self._p_planningLive(true),
    image = binding
      ? (planningWeakGet.call(_self._p_planningPopulations, binding.old) as PlanningPopulation | undefined)
      : undefined
  check(
    binding &&
      image &&
      binding.phase === 'rolled-back' &&
      binding.rollbackEpoch === _self._p_epoch &&
      planningDeref.call(binding.before) === state &&
      planningDeref.call(image.state) === state &&
      planningDeref.call(image.scope) === scope &&
      image.epoch === binding.beforeEpoch,
    'planning reference rebase requires its actual completed rollback epoch',
  )
  // All original DATA/source/allocation dependencies must have returned.
  // Only the exact monotonic owner epoch is renewed by this genuine receipt.
  _self._p_assertPlanningPopulationData(image, scope, state)
  const next: AuthorityRuntimeReferencePlanningPopulation = Object.freeze({
    profile: 'authority-runtime-reference-planning-population-v1',
    version: 1,
  })
  planningWeakSet.call(_self._p_planningPopulations, next, {
    ...image,
    spatialLive: true,
    spatialGeneration: _self._p_spatialGeneration,
    epoch: _self._p_epoch,
  })
  image.spatialLive = false
  planningWeakDelete.call(_self._p_planningPopulations, binding.old)
  _self._p_planningOpen.delete(binding.old)
  _self._p_planningOpen.add(next)
  binding.next = next
  binding.phase = 'rebased'
  return next
}

export function _m_assertPlanningRewindJoin(_self: AuthorityRuntimeReferences, 
  receipt: AuthorityRuntimeReferencePlanningRewind,
  old: AuthorityRuntimeReferencePlanningPopulation,
  next: AuthorityRuntimeReferencePlanningPopulation,
  allocations?: AuthorityRuntimeReferenceCandidate,
): void {
  const binding =
    receipt && typeof receipt === 'object'
      ? (planningWeakGet.call(_self._p_planningRewinds, receipt) as ReferencePlanningRewind | undefined)
      : undefined
  check(
    binding &&
      binding.phase === 'rebased' &&
      binding.old === old &&
      binding.next === next &&
      (!allocations || binding.allocations === allocations) &&
      binding.rollbackEpoch === _self._p_epoch &&
      planningDeref.call(binding.before) === _self._p_state,
    'planning reference rewind join is foreign or superseded',
  )
  planningPopulationAssert.call(_self, next)
}

export function _m__p_planningLive(_self: AuthorityRuntimeReferences, capture = false): { scope: Scope; state: State } {
  const scope = _self._p_scope,
    state = _self._p_state
  check(
    scope &&
      state &&
      (!capture || planningApply(planningMapSize, _self._p_pending, []) === 0) &&
      !_self._p_populationBusy &&
      !_self._p_objectIdBusy &&
      !_self._p_nativeLookupBusy,
    'planning population requires quiescent current references',
  )
  return { scope, state }
}

export function _m__p_spatialParent(_self: AuthorityRuntimeReferences, population: AuthorityRuntimeReferencePlanningPopulation): {
  scope: Scope
  state: State
  parent: PlanningPopulation
} {
  const scope = _self._p_scope,
    state = _self._p_state,
    parent =
      population && typeof population === 'object'
        ? (spatialApply(spatialWeakGet, _self._p_planningPopulations, [population]) as PlanningPopulation | undefined)
        : undefined
  check(
    scope &&
      state &&
      parent &&
      parent.spatialLive &&
      spatialApply(spatialDeref, parent.scope, []) === scope &&
      spatialApply(spatialDeref, parent.state, []) === state &&
      spatialApply(spatialDeref, parent.manager, []) === scope.manager &&
      spatialApply(spatialDeref, parent.registry, []) === state.registry &&
      parent.spatialGeneration === _self._p_spatialGeneration,
    'spatial view parent population is foreign, disposed or superseded',
  )
  return { scope, state, parent }
}

export function _m_captureSpatialView(_self: AuthorityRuntimeReferences, 
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
  population: AuthorityRuntimeReferencePlanningPopulation,
): AuthorityRuntimeReferenceSpatialView {
  const { scope, state, parent } = _self._p_spatialParent(population)
  check(
    scope.manager === manager &&
      scope.maps === maps &&
      spatialApply(spatialMapSize, _self._p_pending, []) === 0 &&
      !_self._p_populationBusy &&
      !_self._p_objectIdBusy &&
      !_self._p_nativeLookupBusy &&
      spatialSafeInteger(_self._p_spatialGeneration),
    'spatial view requires its exact quiescent manager/maps tuple',
  )
  const count = parent.value.rows.length,
    members = new SpatialArray<AuthorityRuntimeReferenceSpatialMember>(count),
    allocations = new SpatialArray<EntitySpatialAllocationStamp | null>(count),
    byHandle = new SpatialMap<string, number>()
  let complete = 0
  try {
    for (let i = 0; i < count; i++) {
      const seed = parent.value.rows[i]!,
        row = seed.row,
        actor = seed.actorIndex === null ? null : parent.value.actors[seed.actorIndex]!
      check(actor === null || spatialApply(spatialDeref, actor, []), 'spatial seed allocation expired')
      const allocation =
        actor === null
          ? null
          : captureManagerSpatialAllocation(manager, spatialApply(spatialDeref, actor, []) as Entity)
      spatialCell(allocations, i, allocation)
      complete = i + 1
      const projection: AuthorityRuntimeReferenceSpatialRow = spatialFreeze({
        key: row.key,
        memberKey: row.memberKey,
        originKind: row.originKind,
        originKey: row.originKey,
        sourceRowKey: row.sourceRowKey,
        mapId: row.mapId,
        type: row.type,
        typeId: row.typeId,
        prototypeId: row.prototypeId,
        active: row.active,
        incarnation: row.incarnation,
        handle: spatialFreeze({ low: row.handle.low, high: row.handle.high }),
        rawObjectId: row.rawObjectId,
      })
      spatialCell(members, i, spatialFreeze({ row: projection, actor }))
      spatialApply(spatialMapSet, byHandle, [`${row.handle.low}:${row.handle.high}`, i])
    }
    let allocationRevision = spatialApply(spatialWeakGet, _self._p_allocationTokens, [state]) as object | undefined
    if (!allocationRevision) {
      allocationRevision = {}
      spatialApply(spatialWeakSet, _self._p_allocationTokens, [state, allocationRevision])
    }
    const value: AuthorityRuntimeReferenceSpatialSnapshot = spatialFreeze({
        generation: _self._p_spatialGeneration,
        allocationRevision,
        rows: spatialFreeze(members),
      }),
      cap: AuthorityRuntimeReferenceSpatialView = spatialFreeze({
        profile: 'authority-runtime-reference-spatial-view-v1',
        version: 1,
      })
    spatialApply(spatialWeakSet, _self._p_spatialViews, [
      cap,
      {
        scope: new SpatialWeakRef(scope),
        state: new SpatialWeakRef(state),
        parent: population,
        parentRecord: parent,
        generation: _self._p_spatialGeneration,
        value,
        byHandle,
        allocations: spatialFreeze(allocations),
      } satisfies SpatialView,
    ])
    return cap
  } catch (error) {
    for (let i = 0; i < complete; i++) {
      const stamp = allocations[i]
      if (stamp) disposeManagerSpatialAllocation(manager, stamp)
    }
    throw error
  }
}

export function _m__p_spatialView(_self: AuthorityRuntimeReferences, 
  view: AuthorityRuntimeReferenceSpatialView,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
  expectedPopulation?: AuthorityRuntimeReferencePlanningPopulation,
): SpatialView {
  const saved =
    view && typeof view === 'object'
      ? (spatialApply(spatialWeakGet, _self._p_spatialViews, [view]) as SpatialView | undefined)
      : undefined
  check(saved, 'spatial view is foreign or disposed')
  const { scope, state, parent } = _self._p_spatialParent(saved.parent)
  check(
    scope.manager === manager &&
      scope.maps === maps &&
      (expectedPopulation === undefined || expectedPopulation === saved.parent) &&
      parent === saved.parentRecord &&
      spatialApply(spatialDeref, saved.scope, []) === scope &&
      spatialApply(spatialDeref, saved.state, []) === state &&
      saved.generation === _self._p_spatialGeneration,
    'spatial view allocation generation or owner tuple changed',
  )
  return saved
}

export function _m_readSpatialMember(_self: AuthorityRuntimeReferences, 
  view: AuthorityRuntimeReferenceSpatialView,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
  handle: OriginalObjectHandle,
): AuthorityRuntimeReferenceSpatialMember | null {
  const saved = _self._p_spatialView(view, manager, maps),
    index = spatialApply(spatialMapGet, saved.byHandle, [spatialHandleKey(handle)]) as number | undefined
  if (index === undefined) return null
  const member = saved.value.rows[index]!,
    stamp = saved.allocations[index]
  if (member.actor !== null) {
    const actor = spatialApply(spatialDeref, member.actor, []) as Entity | undefined
    check(actor && stamp, 'spatial member allocation expired')
    assertManagerSpatialAllocation(manager, stamp, actor)
  }
  return member
}

export function _m_disposeSpatialView(_self: AuthorityRuntimeReferences, view: AuthorityRuntimeReferenceSpatialView): void {
  const saved =
    view && typeof view === 'object'
      ? (spatialApply(spatialWeakGet, _self._p_spatialViews, [view]) as SpatialView | undefined)
      : undefined
  if (!saved) return
  spatialApply(spatialWeakDelete, _self._p_spatialViews, [view])
  const scope = spatialApply(spatialDeref, saved.scope, []) as Scope | undefined
  if (scope)
    for (let i = 0; i < saved.allocations.length; i++) {
      const stamp = saved.allocations[i]
      if (stamp) disposeManagerSpatialAllocation(scope.manager, stamp)
    }
}

export function _m_capturePlanningPopulation(_self: AuthorityRuntimeReferences): AuthorityRuntimeReferencePlanningPopulation {
  const { scope, state } = _self._p_planningLive(true),
    raw = createAuthorityRawPlanningData(),
    universe = captureAuthorityReferenceUniversePlanningStamp(state.universe, scope.manager, state.registry),
    allocations: { actor: WeakRef<Entity>; stamp: EntityPlanningAllocationStamp }[] = [],
    documents: { actor: WeakRef<Entity>; stamp: EntityPlanningSourceDocumentStamp }[] = [],
    actors: WeakRef<AuthorityEntity>[] = [],
    rows: AuthorityRuntimeReferencePlanningRow[] = [],
    rowRecipes: AuthorityRawPlanningData[] = []
  let minted: AuthorityRuntimeReferencePlanningPopulation | undefined,
    initialRows: OriginalRuntimeInitialRowsPlanningLifetime | undefined,
    history: OriginalSourceHistoryPlanningLifetime | undefined
  try {
    if (scope.sourceRows)
      initialRows = captureOriginalRuntimeInitialRowsPlanningLifetime(scope.sourceRows, scope.manager)
    if (scope.sourceHistory) {
      check(scope.sourceRows, 'planning reference Source history requires initial rows')
      history = captureOriginalSourceHistoryPlanningLifetime(scope.sourceHistory, scope.sourceRows, scope.manager)
    }
    check(
      readAuthorityRawPlanningOwn(raw, scope.manager, 'entities') === state.registry,
      'planning registry identity changed',
    )
    const registryCount = reobserveAuthorityReferenceUniversePlanningRegistry(
        universe,
        state.universe,
        scope.manager,
        state.registry,
      ),
      entries = readAuthorityRawPlanningMap(raw, state.entries),
      handles = readAuthorityRawPlanningMap(raw, state.handles),
      actorEntries = readAuthorityRawPlanningMap(raw, state.actors),
      maps = readAuthorityRawPlanningMap(raw, scope.maps),
      prototypeMap = readAuthorityRawPlanningOwn(raw, scope.manager, 'prototypes')
    readAuthorityRawPlanningRecord(raw, state)
    readAuthorityRawPlanningRecord(raw, scope)
    readAuthorityRawPlanningMap(raw, state.cacheEntries)
    const insertions = readAuthorityRawPlanningArray(raw, state.cacheInsertions)
    for (let i = 0; i < insertions.length; i++) {
      const row = insertions[i] as AuthorityRuntimeReferenceCacheInsertion
      readAuthorityRawPlanningRecord(raw, row)
      readAuthorityRawPlanningRecord(raw, row.handle)
    }
    if (state.cacheOrdered) {
      const ordered = readAuthorityRawPlanningArray(raw, state.cacheOrdered)
      for (let i = 0; i < ordered.length; i++) {
        const row = ordered[i] as { handle: OriginalObjectHandle }
        readAuthorityRawPlanningRecord(raw, row)
        readAuthorityRawPlanningRecord(raw, row.handle)
      }
    }
    check(
      entries.length <= LIMIT && handles.length === entries.length && maps.length === scope.mapRows.length,
      'planning private roster shape changed',
    )
    const byPrototype = new Map<unknown, unknown>()
    const prototypes = readAuthorityRawPlanningMap(raw, prototypeMap)
    for (let i = 0; i < prototypes.length; i++) byPrototype.set(prototypes[i]![0], prototypes[i]![1])
    readAuthorityRawPlanningOwn(raw, Entity, 'componentToName')
    readAuthorityRawPlanningField(raw, Utils, 'camelCase')
    const seenDocuments = new Set<Entity>()
    const document = (actor: Entity) => {
      if (seenDocuments.has(actor)) return
      seenDocuments.add(actor)
      documents.push({ actor: new WeakRef(actor), stamp: captureManagerPlanningSourceDocument(scope.manager, actor) })
    }
    // Each ordered row is still captured exactly once; the root recipe
    // retains complete State/Map/registry membership independently.
    for (let i = 0; i < entries.length; i++) {
      if (i % PLANNING_ROWS_PER_RECIPE === 0) rowRecipes.push(createAuthorityRawPlanningData())
      const entryRaw = rowRecipes[rowRecipes.length - 1]!
      const [key, unknownEntry] = entries[i]!,
        entry = unknownEntry as Entry,
        row = entry.row
      readAuthorityRawPlanningRecord(entryRaw, entry)
      readAuthorityRawPlanningRecord(entryRaw, row)
      readAuthorityRawPlanningRecord(entryRaw, entry.current)
      readAuthorityRawPlanningRecord(entryRaw, row.handle)
      check(
        typeof key === 'string' &&
          key === row.key &&
          planningMapGet.call(state.handles, handleKey(row.handle)) === entry,
        'planning handles differ from entries',
      )
      let actorIndex: number | null = null
      if (entry.binding) {
        const binding = entry.binding,
          actor = binding.entity
        readAuthorityRawPlanningRecord(entryRaw, binding)
        check(
          readAuthorityRawPlanningOwn(entryRaw, actor, 'id') === binding.id &&
            readAuthorityRawPlanningOwn(entryRaw, actor, 'sourcePath') === binding.sourcePath &&
            readAuthorityRawPlanningOwn(entryRaw, actor, 'manager') === scope.manager &&
            readAuthorityRawPlanningOwn(entryRaw, actor, 'base') === binding.base &&
            readAuthorityRawPlanningOwn(entryRaw, actor, 'components') === binding.components,
          'planning allocation aliases changed',
        )
        check(
          readAuthorityRawPlanningField(entryRaw, binding.base, 'type') === binding.type &&
            readAuthorityRawPlanningField(entryRaw, binding.base, 'prototype') === binding.prototypeId &&
            readAuthorityRawPlanningField(entryRaw, binding.base, '_prototype') === binding.basePrototype &&
            byPrototype.get(String(binding.prototypeId)) === binding.prototype,
          'planning canonical prototype changed',
        )
        readAuthorityRawPlanningArray(entryRaw, binding.tokens)
        readAuthorityRawPlanningArray(entryRaw, binding.parts)
        const tokens = readAuthorityRawPlanningArray(entryRaw, binding.components)
        check(tokens.length === binding.tokens.length, 'planning component order changed')
        for (let j = 0; j < tokens.length; j++) {
          check(tokens[j] === binding.tokens[j], 'planning component token changed')
          readAuthorityRawPlanningOwn(entryRaw, tokens[j], 'componentName')
          readAuthorityRawPlanningOwn(entryRaw, tokens[j], 'name')
        }
        for (let j = 0; j < binding.parts.length; j++) {
          const part = binding.parts[j]!
          readAuthorityRawPlanningRecord(entryRaw, part)
          check(
            readAuthorityRawPlanningOwn(entryRaw, actor, part.name) === part.value,
            'planning component alias changed',
          )
          if (part.value && typeof part.value === 'object')
            check(
              readAuthorityRawPlanningField(entryRaw, part.value, '_prototype') === part.prototype,
              'planning component prototype changed',
            )
        }
        check(planningMapGet.call(state.actors, actor) === entry, 'planning actor table changed')
        allocations.push({
          actor: new WeakRef(actor),
          stamp: captureManagerPlanningAllocation(scope.manager, actor, state.registry),
        })
        document(actor)
        document(binding.prototype as Entity)
        actorIndex = actors.length
        actors.push(new WeakRef(actor as unknown as AuthorityEntity))
      }
      rows.push(
        Object.freeze({
          row: Object.freeze({
            ...row,
            ...entry.current,
            handle: Object.freeze({ low: row.handle.low, high: row.handle.high }),
          }),
          actorIndex,
        }),
      )
    }
    check(
      registryCount === actors.length && actorEntries.length === actors.length,
      'planning complete inactive/active allocation coverage changed',
    )
    const cap: AuthorityRuntimeReferencePlanningPopulation = Object.freeze({
        profile: 'authority-runtime-reference-planning-population-v1',
        version: 1,
      }),
      binding: PlanningPopulation = {
        spatialLive: false,
        spatialGeneration: _self._p_spatialGeneration,
        scope: new WeakRef(scope),
        state: new WeakRef(state),
        manager: new WeakRef(scope.manager),
        registry: new WeakRef(state.registry),
        epoch: _self._p_epoch,
        history,
        initialRows,
        universe,
        raw,
        rowRecipes: Object.freeze(rowRecipes),
        value: Object.freeze({ rows: Object.freeze(rows), actors: Object.freeze(actors) }),
        allocations: Object.freeze(allocations),
        documents: Object.freeze(documents),
      }
    planningWeakSet.call(_self._p_planningPopulations, cap, binding)
    _self._p_planningOpen.add(cap)
    minted = cap
    planningPopulationAssert.call(_self, cap)
    binding.spatialLive = true
    return cap
  } catch (error) {
    if (minted) {
      planningWeakDelete.call(_self._p_planningPopulations, minted)
      _self._p_planningOpen.delete(minted)
    }
    if (history) disposeOriginalSourceHistoryPlanningLifetime(history)
    if (initialRows) disposeOriginalRuntimeInitialRowsPlanningLifetime(initialRows)
    disposeAuthorityReferenceUniversePlanningStamp(universe)
    disposeAuthorityRawPlanningData(raw)
    for (let i = 0; i < rowRecipes.length; i++) disposeAuthorityRawPlanningData(rowRecipes[i]!)
    for (let i = 0; i < allocations.length; i++)
      disposeManagerPlanningAllocation(scope.manager, allocations[i]!.stamp)
    for (let i = 0; i < documents.length; i++)
      disposeManagerPlanningSourceDocument(scope.manager, documents[i]!.stamp)
    throw error
  }
}

export function _m__p_planningGroundHistory(_self: AuthorityRuntimeReferences, 
  population: AuthorityRuntimeReferencePlanningPopulation,
  history: OriginalSourceHistory,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
  capture: boolean,
): OriginalSourceHistoryPlanningLifetime {
  const binding =
      population && typeof population === 'object'
        ? (planningApply(planningWeakGet, _self._p_planningPopulations, [population]) as PlanningPopulation | undefined)
        : undefined,
    { scope, state } = _self._p_planningLive(capture)
  check(
    binding &&
      planningApply(planningDeref, binding.scope, []) === scope &&
      planningApply(planningDeref, binding.state, []) === state &&
      binding.epoch === _self._p_epoch &&
      planningApply(planningDeref, binding.registry, []) === state.registry,
    'foreign, expired or changed planning population',
  )
  check(
    scope.manager === manager && scope.sourceHistory === history && scope.sourceRows === rows && binding.history,
    'planning Ground history belongs to another population',
  )
  return binding.history
}

export function _m_assertPlanningPopulation(_self: AuthorityRuntimeReferences, cap: AuthorityRuntimeReferencePlanningPopulation, capture = false): void {
  const binding =
      cap && typeof cap === 'object'
        ? (planningApply(planningWeakGet, _self._p_planningPopulations, [cap]) as PlanningPopulation | undefined)
        : undefined,
    { scope, state } = _self._p_planningLive(capture)
  check(
    binding &&
      planningApply(planningDeref, binding.scope, []) === scope &&
      planningApply(planningDeref, binding.state, []) === state &&
      binding.epoch === _self._p_epoch &&
      planningApply(planningDeref, binding.registry, []) === state.registry,
    'foreign, expired or changed planning population',
  )
  _self._p_assertPlanningPopulationData(binding, scope, state)
}

export function _m__p_assertPlanningPopulationData(_self: AuthorityRuntimeReferences, binding: PlanningPopulation, scope: Scope, state: State): void {
  assertAuthorityReferenceUniversePlanningStamp(binding.universe, state.universe, scope.manager, state.registry)
  assertAuthorityRawPlanningData(binding.raw)
  for (let i = 0; i < binding.rowRecipes.length; i++) assertAuthorityRawPlanningData(binding.rowRecipes[i]!)
  if (scope.sourceHistory) {
    check(binding.history && scope.sourceRows, 'planning reference Source history lifetime missing')
    assertOriginalSourceHistoryPlanningLifetime(binding.history, scope.sourceHistory, scope.sourceRows, scope.manager)
  } else check(!binding.history, 'planning reference Source history changed')
  if (scope.sourceRows) {
    check(binding.initialRows, 'planning reference Source lifetime is missing')
    assertOriginalRuntimeInitialRowsPlanningLifetime(binding.initialRows, scope.sourceRows, scope.manager)
  } else check(!binding.initialRows, 'planning reference Source lifetime changed')
  for (let i = 0; i < binding.allocations.length; i++) {
    const row = binding.allocations[i]!,
      actor = planningApply(planningDeref, row.actor, [])
    check(actor, 'planning allocation expired')
    assertManagerPlanningAllocation(scope.manager, row.stamp, actor, state.registry)
  }
  for (let i = 0; i < binding.documents.length; i++) {
    const row = binding.documents[i]!,
      actor = planningApply(planningDeref, row.actor, [])
    check(actor, 'planning source document expired')
    assertManagerPlanningSourceDocument(scope.manager, row.stamp, actor)
  }
}

export function _m_disposePlanningPopulation(_self: AuthorityRuntimeReferences, cap: AuthorityRuntimeReferencePlanningPopulation): void {
  const binding =
    cap && typeof cap === 'object'
      ? (planningWeakGet.call(_self._p_planningPopulations, cap) as PlanningPopulation | undefined)
      : undefined
  if (!binding) return
  binding.spatialLive = false
  if (binding.history) disposeOriginalSourceHistoryPlanningLifetime(binding.history)
  if (binding.initialRows) disposeOriginalRuntimeInitialRowsPlanningLifetime(binding.initialRows)
  disposeAuthorityReferenceUniversePlanningStamp(binding.universe)
  disposeAuthorityRawPlanningData(binding.raw)
  for (let i = 0; i < binding.rowRecipes.length; i++) disposeAuthorityRawPlanningData(binding.rowRecipes[i]!)
  const manager = planningDeref.call(binding.manager)
  if (manager) {
    for (let i = 0; i < binding.allocations.length; i++)
      disposeManagerPlanningAllocation(manager, binding.allocations[i]!.stamp)
    for (let i = 0; i < binding.documents.length; i++)
      disposeManagerPlanningSourceDocument(manager, binding.documents[i]!.stamp)
  }
  planningWeakDelete.call(_self._p_planningPopulations, cap)
  _self._p_planningOpen.delete(cap)
}

export function _m_createPopulationReview(_self: AuthorityRuntimeReferences, 
  expected: readonly { readonly actor: AuthorityEntity; readonly key: string; readonly incarnation: number }[],
): AuthorityRuntimeReferencePopulationReview {
  check(!_self._p_populationBusy, 'population review is nonreentrant')
  check(
    Array.isArray(expected) &&
      !types.isProxy(expected) &&
      Object.getPrototypeOf(expected) === Array.prototype &&
      expected.length <= LIMIT &&
      Reflect.ownKeys(expected).length === expected.length + 1,
    'bounded dense population data required',
  )
  const state = _self._p_current(),
    manager = _self._p_scope!.manager,
    actors = new Set<Entity>(),
    keys = new Set<string>(),
    rows: PopulationExpected[] = []
  let fixedChecks: FixedPopulationChecks | undefined
  if (
    !_self._p_joinedFrame &&
    !_self._p_registrationNativeMapContext &&
    manager === _self._p_captureScopeManager &&
    readOwnedRegistryProperty(manager, 'entities') === state.registry
  ) {
    fixedChecks = joinedApply(joinedWeakGet, _self._p_populationFixedChecks, [state]) as
      | FixedPopulationChecks
      | undefined
    if (!fixedChecks) {
      fixedChecks = new JoinedWeakMap()
      joinedApply(joinedWeakSet, _self._p_populationFixedChecks, [state, fixedChecks])
    }
  }
  for (let index = 0; index < expected.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(expected, String(index))
    check(descriptor && Object.hasOwn(descriptor, 'value'), 'population own row data required')
    const value = data(descriptor.value, ['actor', 'key', 'incarnation']),
      actor = value.actor as Entity
    check(
      actor instanceof Entity &&
        !types.isProxy(actor) &&
        typeof value.key === 'string' &&
        positive(value.incarnation) &&
        !actors.has(actor) &&
        !keys.has(value.key),
      'invalid or duplicate population expectation',
    )
    const entry = state.actors.get(actor)
    check(
      entry?.binding &&
        entry.row.active &&
        entry.row.key === value.key &&
        entry.row.incarnation === value.incarnation,
      'population expectation differs from current allocation',
    )
    const row = entry.row,
      handle = row.handle,
      structure = entry.binding.structure
    if (fixedChecks && structure && !joinedApply(joinedWeakGet, fixedChecks, [structure])) {
      const review = captureFixedAllocationOwnedRegistryCheck(structure, manager, actor, state.registry)
      if (review) joinedApply(joinedWeakSet, fixedChecks, [structure, review])
    }
    // Exact frozen DATA keeps these immutable facts across reads. The actor,
    // both indexes, pool header and physical allocation still need live joins.
    const immutableRow =
      fixedChecks &&
      structure &&
      !joinedIsProxy(row) &&
      allocationHandleFrozen(row) &&
      callbackFreeMetadataOwn(row, 'active') &&
      callbackFreeMetadataOwn(row, 'key') &&
      callbackFreeMetadataOwn(row, 'incarnation') &&
      callbackFreeMetadataOwn(row, 'handle') &&
      !joinedIsProxy(handle) &&
      allocationHandleFrozen(handle) &&
      callbackFreeMetadataOwn(handle, 'low') &&
      callbackFreeMetadataOwn(handle, 'high')
        ? row
        : undefined
    actors.add(actor)
    keys.add(value.key)
    rows.push(
      Object.freeze({
        actor: new WeakRef(actor),
        key: value.key,
        incarnation: value.incarnation,
        low: handle.low,
        high: handle.high,
        handleKey: handleKey(handle),
        immutableRow,
      }),
    )
  }
  check(rows.length === state.activeActorCount, 'complete active executable population required')
  const work: PopulationReview = {
    state: new WeakRef(state),
    registry: new WeakRef(state.registry),
    expected: Object.freeze(rows),
  }
  _self._p_assertPopulationReview(work)
  const recipe: AuthorityRuntimeReferencePopulationReview = Object.freeze({
    profile: 'authority-runtime-reference-population-review-v1',
    version: 1,
  })
  _self._p_populationReviews.set(recipe, work)
  return recipe
}

export function _m_capturePopulationFixedAllocationCheck(_self: AuthorityRuntimeReferences, 
  recipe: AuthorityRuntimeReferencePopulationReview,
  actor: Entity,
  structure: AuthorityFixedAllocationStructure,
): (() => boolean) | null {
  const work = joinedApply(joinedWeakGet, _self._p_populationReviews, [recipe]) as PopulationReview | undefined,
    state = _self._p_state,
    scope = _self._p_scope
  if (!work || !scope || !state || work.state.deref() !== state || work.registry.deref() !== state.registry)
    return null
  const entry = state.actors.get(actor)
  if (!entry?.row.active || entry.binding?.structure !== structure) return null
  return captureFixedAllocationRegistryCheck(structure, scope.manager, actor, state.registry)
}

export function _m__p_assertPopulationReview(_self: AuthorityRuntimeReferences, work: PopulationReview): void {
  check(!_self._p_populationBusy, 'population review is nonreentrant')
  _self._p_populationBusy = true
  try {
    const scope = _self._p_live(),
      state = work.state.deref(),
      registry = work.registry.deref(),
      epoch = _self._p_epoch
    check(
      state &&
        registry &&
        _self._p_state === state &&
        state.registry === registry &&
        scope.manager.entities === registry,
      'population review is stale',
    )
    check(
      _self._p_reviewCurrentPopulation(work) === state && _self._p_scope === scope && _self._p_epoch === epoch,
      'population changed during complete review',
    )
    // Activation changes install a new State. Current-ID writes retain the
    // actor index and activation bits, so the live per-owner joins below
    // already cover every active allocation in this exact State.
    check(state.activeActorCount === work.expected.length, 'complete active executable population changed')
    const bindingSpan = authorityProfile.begin('references', 'Review active allocation joins')
    const fixedChecks =
      _self._p_joinedFrame || _self._p_registrationNativeMapContext
        ? undefined
        : (joinedApply(joinedWeakGet, _self._p_populationFixedChecks, [state]) as FixedPopulationChecks | undefined)
    let reusedRows = 0,
      ownedChecks = 0
    try {
      let liveChecked = false
      const verifiedMaps = new Set<object>()
      for (let expectedIndex = 0; expectedIndex < work.expected.length; expectedIndex++) {
        const expected = work.expected[expectedIndex]!
        const actor = expected.actor.deref(),
          entry = actor && state.actors.get(actor),
          binding = entry?.binding,
          row = entry?.row,
          h = row?.handle
        const sameRow = fixedChecks !== undefined && row !== undefined && row === expected.immutableRow
        check(
          actor &&
            binding &&
            h &&
            (sameRow ||
              (row.active &&
                row.key === expected.key &&
                row.incarnation === expected.incarnation &&
                h.low === expected.low &&
                h.high === expected.high)) &&
            state.entries.get(expected.key) === entry &&
            state.handles.get(expected.handleKey) === entry &&
            populationPoolValid.call(state.pool, h),
          'population allocation join changed',
        )
        if (sameRow) reusedRows++
        const kind = binding.member.lineage.kind
        const initial = kind === 'initial-source' || kind === 'controlled' || kind === 'initial-modern'
        if (initial && binding.structure && !_self._p_joinedFrame) {
          if (!liveChecked) {
            _self._p_live()
            liveChecked = true
          }
          const map = actor.map
          if (map && verifiedMaps.has(map)) {
            const fixedCheck =
              fixedChecks && binding.entity === actor && scope.manager === _self._p_captureScopeManager
                ? (joinedApply(joinedWeakGet, fixedChecks, [binding.structure]) as (() => boolean) | undefined)
                : undefined
            if (fixedCheck?.()) ownedChecks++
            else assertFixedAllocationStructureIdentity(binding.structure, scope.manager, actor)
            continue
          }
          const mapId = map && !types.isProxy(map) ? allocationHandleDescriptor(map, 'id') : undefined
          if (mapId && joinedHasOwn(mapId, 'value') && typeof mapId.value === 'string') {
            // The protected actor's map slot and the map ID are own data.
            // Validate lifetime once after the canonical map lookup. Other
            // rows retain the earlier review and the readback after suppliers.
            check(populationMapGet.call(scope.maps, mapId.value) === map, 'population current map changed')
            verifiedMaps.add(map)
            const fixedCheck =
              fixedChecks && binding.entity === actor && scope.manager === _self._p_captureScopeManager
                ? (joinedApply(joinedWeakGet, fixedChecks, [binding.structure]) as (() => boolean) | undefined)
                : undefined
            if (fixedCheck?.()) ownedChecks++
            else assertFixedAllocationStructureIdentity(binding.structure, scope.manager, actor)
            continue
          }
        }
        liveChecked = false
        verifiedMaps.clear()
        _self._p_checkBinding(binding, false)
        if (!initial) {
          // Preserve both genuine lineage/host reviews, including a host which
          // disposes after its first stale-active return. No own shadow grants.
          const found = populationHandleFor.call(_self, actor as unknown as AuthorityEntity),
            allocation = found && populationAllocationRow.call(_self, found)
          check(
            found &&
              found.low === h.low &&
              found.high === h.high &&
              allocation?.actor === (actor as unknown as AuthorityEntity) &&
              allocation.row.key === expected.key &&
              allocation.row.incarnation === expected.incarnation &&
              allocation.row.active,
            'dynamic population allocation expired',
          )
        }
        // Immediate semantic readback catches a binding/lineage callback which
        // changed this allocation after its earlier comparison. It uses only
        // the fixed identities already captured by Binding, with no graph,
        // descriptor witness array or cross-call approval.
        _self._p_readbackPopulationBinding(binding, scope)
      }
    } finally {
      authorityProfile.end(bindingSpan)
    }
    authorityProfile.counter('references', 'Reused immutable active row facts', reusedRows, 'count')
    authorityProfile.counter('references', 'State-owned active allocation checks', ownedChecks, 'count')
    // These lifetime/Map checks follow every lineage/lease callback. They do
    // not repeat all member reviews or reuse an earlier successful result.
    _self._p_live()
    assertAuthorityReferenceUniversePopulationTail(state.universe, scope.manager, registry)
    check(
      _self._p_scope === scope &&
        _self._p_state === state &&
        _self._p_epoch === epoch &&
        joinedManagerRegistryIs(scope.manager, registry),
      'population review was superseded',
    )
  } finally {
    _self._p_populationBusy = false
  }
}

export function _m__p_readbackPopulationBinding(_self: AuthorityRuntimeReferences, binding: Binding, scope: Scope): void {
  if (binding.structure) {
    const actor = binding.entity
    check(
      actor.map && populationMapGet.call(scope.maps, actor.map.id!) === actor.map,
      'population current map changed',
    )
    assertFixedAllocationStructureIdentity(binding.structure, scope.manager, binding.entity)
    return
  }
  const actor = binding.entity,
    base = binding.base,
    components = binding.components
  check(
    actor.manager === scope.manager &&
      actor.id === binding.id &&
      actor.sourcePath === binding.sourcePath &&
      actor.base === base &&
      actor.components === components,
    'population entity data changed',
  )
  check(
    base.type === binding.type &&
      base.prototype === binding.prototypeId &&
      Reflect.get(base, '_prototype') === binding.basePrototype,
    'population base data changed',
  )
  check(
    components.length === binding.tokens.length &&
      components.every((token, index) => token === binding.tokens[index]),
    'population component list changed',
  )
  for (const part of binding.parts) {
    const value: unknown = Reflect.get(actor, part.name)
    check(value === part.value, 'population named component changed')
    check(
      !value || typeof value !== 'object' || Reflect.get(value, '_prototype') === part.prototype,
      'population component alias changed',
    )
  }
  check(actor.map && populationMapGet.call(scope.maps, actor.map.id!) === actor.map, 'population current map changed')
  check(
    populationMapGet.call(scope.manager.prototypes, String(binding.prototypeId)) === binding.prototype,
    'population canonical prototype changed',
  )
}

export function _m__p_resolve(_self: AuthorityRuntimeReferences, input: OriginalObjectHandle): AuthorityRuntimeReferenceExecution | null {
  const state = _self._p_current(),
    h = handle(input),
    entry = state.handles.get(handleKey(h))
  if (!nonzero(h) || !entry?.binding || !_self._p_valid(state, h, true)) return null
  return Object.freeze({
    handle: entry.row.handle,
    key: entry.row.key,
    executable: true,
    entity: entry.binding.entity as unknown as AuthorityEntity,
    incarnation: entry.row.incarnation,
    mapId: entry.binding.entity.map.id!,
    typeId: entry.row.typeId,
    prototypeId: entry.row.prototypeId,
  })
}

export function _m_lookupCurrent(_self: AuthorityRuntimeReferences, input: Uint8Array, mapId?: string): AuthorityRuntimeReferenceLookup | null {
  const state = _self._p_current(),
    map = mapId ?? _self._p_map().mapId
  check(_self._p_live().maps.has(text(map)), 'lookup map is outside this world')
  const raw = idBytes(input)
  decodeOriginalObjectId(raw)
  const h = state.cache.lookupCached(raw)
  if (!h) return null
  const entry = state.handles.get(handleKey(h))
  if (!entry || !_self._p_valid(state, h, true) || (entry.binding && entry.binding.entity.map.id !== map)) return null
  return Object.freeze({ handle: entry.row.handle, key: entry.row.key, executable: entry.binding !== null })
}

export function _m_lookupNative(_self: AuthorityRuntimeReferences, input: Uint8Array, queries: AuthorityStaticReferenceQueries): OriginalObjectHandle | null {
  check(
    !_self._p_captureCommit &&
      !_self._p_captureCommitPreparing &&
      !_self._p_joinedPreparing &&
      joinedApply(joinedMapSize, _self._p_joinedUniverses, []) === 0,
    'capture-only commit reserves native lookup/cache mutation',
  )
  assertAuthorityStaticReferenceQueries(queries, _self)
  _self._p_current()
  check(!_self._p_nativeLookupBusy && !_self._p_objectIdBusy, 'native reference lookup is nonreentrant')
  _self._p_nativeLookupBusy = true
  try {
    return lookupOriginalPermanentId(input, {
      cacheLookup: raw =>
        _self._p_current().cacheEntries.get(cacheKey(Buffer.from(raw).toString('hex')))?.handle ?? null,
      isValidHandle: h => _self.isValidHandle(h),
      editor: () => false,
      currentMap: () => _self._p_map().nativeMapId,
      queryLocation: (location, mask) => queries.queryLocation(location, mask),
      acquiredSectorCount: query => queries.acquiredSectorCount(query),
      handles: query => queries.handles(query),
      readTemporaryId: h => queries.readTemporaryId(h),
      cleanupQuery: query => queries.cleanupQuery(query),
      cacheInsert: (raw, h) => {
        const state = _self._p_current(),
          entry = state.handles.get(handleKey(h)),
          bytes = Buffer.from(raw)
        check(
          entry &&
            _self._p_valid(state, h, true) &&
            entry.row.sourceRowKey &&
            originalObjectIdStaticDomain(entry.row.typeId) &&
            entry.current.temporaryId !== null &&
            bytes.readInt16LE() === 3 &&
            bytes.readInt32LE(16) === entry.current.temporaryId,
          'positional recovery requires the exact live source TEMP_ID',
        )
        check(state.cacheInsertions.length < LIMIT, 'cache insertion journal bound exceeded')
        const insertion = Object.freeze({
          key: entry.row.key,
          incarnation: entry.row.incarnation,
          rawObjectId: bytes.toString('hex'),
          handle: entry.row.handle,
          origin: 'positional-recovery' as const,
        })
        // Native cache writes are an immediate prefix, not rolled back by
        // notification cancellation or a later refresh failure.
        const previous = state.cacheEntries.get(cacheKey(insertion.rawObjectId)),
          target = previous && state.handles.get(handleKey(previous.handle))
        check(
          !target || target.row.key === entry.row.key || !_self._p_valid(state, target.row.handle, true),
          'positional alias would overwrite another live allocation',
        )
        _self._p_cacheSet(state, insertion.rawObjectId, h)
        state.cacheInsertions = Object.freeze([...state.cacheInsertions, insertion])
        _self._p_epoch++
        _self._p_releaseSuperseded()
      },
      report: (reason, raw) => {
        _self._p_lastLookupReport = Object.freeze({ reason, rawObjectId: Buffer.from(raw).toString('hex') })
      },
    })
  } finally {
    _self._p_nativeLookupBusy = false
  }
}
