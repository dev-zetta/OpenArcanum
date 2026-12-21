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
  JoinedWeakRef,
  LIMIT,
  NULL_HANDLE,
  assertJoinedEnvironment,
  captureDefine,
  captureFreeze,
  captureHasOwn,
  captureIsProxy,
  captureMapDelete,
  captureMapEach,
  captureMapSet,
  captureOwnDescriptor,
  check,
  data,
  discardJoinedPromise,
  fail,
  handle,
  handleKey,
  idBytes,
  joinedAllocationCandidates,
  joinedApply,
  joinedArray,
  joinedCaptureBaseFlagNames,
  joinedCheck,
  joinedDefine,
  joinedDeref,
  joinedFaults,
  joinedFreeze,
  joinedHasOwn,
  joinedIsAsync,
  joinedIsPromise,
  joinedIsProxy,
  joinedManagerRegistryIs,
  joinedMapDelete,
  joinedMapEach,
  joinedMapGet,
  joinedMapManager,
  joinedMapSet,
  joinedMapSize,
  joinedOwn,
  joinedPreparedReferences,
  joinedRegistrationPhase,
  joinedRegistryBrand,
  joinedSameValue,
  joinedSetEach,
  joinedValue,
  joinedWeakAdd,
  joinedWeakDelete,
  joinedWeakGet,
  modernId,
  namespace,
  nonzero,
  planningApply,
  planningMapGet,
  planningMapSize,
  positive,
  rawId,
  sameJoinedSnapshot,
  savedReferenceBytes,
  selectedRegistrationLifetime,
  sint,
  text,
  uint,
  type AuthorityRuntimeCaptureBatch,
  type AuthorityRuntimeCaptureCommitPhase,
  type AuthorityRuntimeCaptureRequest,
  type AuthorityRuntimeCapturedUniversePhase,
  type AuthorityRuntimeCurrentObjectState,
  type AuthorityRuntimeReferenceCacheInsertion,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidatePhase,
  type AuthorityRuntimeReferenceCandidateRow,
  type AuthorityRuntimeReferenceCaptureSupplierReview,
  type AuthorityRuntimeReferenceRow,
  type Binding,
  type Candidate,
  type CandidateCapture,
  type CaptureCommitImage,
  type CaptureCommitWork,
  type CaptureField,
  type CaptureWork,
  type Entry,
  type JoinedCaptureUniverseWork,
  type PreparedRuntimeReferenceCaptures,
  type PreparedRuntimeReferences,
  type ReferencePlanningRewind,
  type RegisteredUniverseWork,
  type Scope,
  type State,
} from './support'
import {
  captureOnlyAssert,
  capturedUniverseAssert,
} from '../AuthorityRuntimeReferences'

export function _m_validateNotification(_self: AuthorityRuntimeReferences, 
  input: OriginalNotificationReference,
  queries: AuthorityStaticReferenceQueries,
  options: { readonly clearingObjects: boolean; readonly force?: boolean },
): OriginalNotificationValidation {
  _self._p_current()
  assertAuthorityStaticReferenceQueries(queries, _self)
  check(
    options &&
      typeof options === 'object' &&
      !types.isProxy(options) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(options)),
    'explicit map-clearing lifecycle required',
  )
  const keys = Reflect.ownKeys(options)
  check(
    keys.length >= 1 && keys.length <= 2 && keys.every(key => key === 'clearingObjects' || key === 'force'),
    'unexpected notification lifecycle options',
  )
  const clearing = Object.getOwnPropertyDescriptor(options, 'clearingObjects'),
    force = Object.getOwnPropertyDescriptor(options, 'force')
  check(
    clearing &&
      Object.hasOwn(clearing, 'value') &&
      typeof clearing.value === 'boolean' &&
      (!force || (Object.hasOwn(force, 'value') && typeof force.value === 'boolean')),
    'explicit own map-clearing lifecycle required',
  )
  return validateOriginalNotificationReference(
    input,
    {
      clearingObjects: () => clearing.value,
      isValidHandle: h => _self.isValidHandle(h),
      flags: h => queries.flags(h),
      currentMap: () => _self._p_map().nativeMapId,
      warmupLocation: (location, mask) => {
        check(mask === 0x3ffff, 'unexpected notification warmup mask')
        const query = queries.queryLocation(location, mask)
        queries.cleanupQuery(query)
      },
      lookup: raw => _self.lookupNative(raw, queries),
    },
    force === undefined ? {} : { force: force.value },
  )
}

export function _m__p_map(_self: AuthorityRuntimeReferences, supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview): {
  readonly mapId: string
  readonly nativeMapId: number
} {
  const scope = _self._p_live()
  if (!supplierReview) check(scope.currentMap, 'native current-map binding is unavailable')
  const result: unknown = supplierReview
    ? callAuthorityReferenceSupplier(supplierReview, scope, 'currentMap', [])
    : scope.currentMap!()
  const row = data(result, ['mapId', 'nativeMapId'])
  check(
    typeof row.mapId === 'string' && scope.maps.has(row.mapId) && uint(row.nativeMapId),
    'verified native current-map word required',
  )
  return { mapId: row.mapId, nativeMapId: row.nativeMapId }
}

export function _m__p_validateCurrentRow(_self: AuthorityRuntimeReferences, row: AuthorityRuntimeReferenceRow, world: string): void {
  check(
    (row.temporaryId === null || sint(row.temporaryId)) && (row.modified === 0 || row.modified === 1),
    'invalid current-ID state',
  )
  const current = Buffer.from(row.currentObjectId, 'hex'),
    source = Buffer.from(row.rawObjectId, 'hex')
  check(current.subarray(2, 8).equals(source.subarray(2, 8)), 'current ID changed source padding')
  if (row.currentIdOrigin === 'source')
    check(
      row.sourceRowKey !== null && row.currentObjectId === row.rawObjectId,
      'source current ID differs from immutable bytes',
    )
  else if (row.currentIdOrigin === CODEC) {
    const expected = Buffer.from(modernId(world, row), 'hex')
    source.copy(expected, 2, 2, 8)
    check(
      row.currentObjectId === expected.toString('hex') &&
        (!row.sourceRowKey || (source.readInt16LE() === 0 && row.modified === 1)),
      'modern current-ID codec differs',
    )
  } else if (row.currentIdOrigin === 'position') {
    check(
      row.sourceRowKey !== null &&
        originalObjectIdStaticDomain(row.typeId) &&
        source.readInt16LE() === 0 &&
        current.readInt16LE() === 3 &&
        row.modified === 1 &&
        row.temporaryId !== null &&
        current.readInt32LE(16) === row.temporaryId,
      'invalid initialized positional ID',
    )
  } else fail('unknown current-ID provenance')
  if (row.sourceRowKey && _self._p_live().sourceHistory) {
    const expected = readOriginalSourceHistoryTemporaryId(
      _self._p_live().sourceHistory!,
      _self._p_live().sourceRows!,
      row.sourceRowKey,
    )
    check(row.temporaryId === expected, 'saved TEMP_ID differs from admitted source history')
  } else
    check(
      row.temporaryId ===
        (row.sourceRowKey
          ? ((joinedApply(joinedMapGet, _self._p_staticTemporaryIds, [row.sourceRowKey]) as number | undefined) ?? null)
          : null),
      'TEMP_ID requires its exact admitted source counter',
    )
}

export function _m__p_restoreInsertions(_self: AuthorityRuntimeReferences, 
  input: unknown,
  entries: ReadonlyMap<string, Entry>,
  pool: OriginalObjectPool,
  world: string,
): readonly AuthorityRuntimeReferenceCacheInsertion[] {
  check(
    Array.isArray(input) &&
      !types.isProxy(input) &&
      Object.getPrototypeOf(input) === Array.prototype &&
      input.length <= LIMIT &&
      Reflect.ownKeys(input).length === input.length + 1,
    'bounded dense cache insertion journal required',
  )
  const result: AuthorityRuntimeReferenceCacheInsertion[] = [],
    targets = new Map([...entries.values()].map(entry => [handleKey(entry.row.handle), entry]))
  for (let index = 0; index < input.length; index++) {
    const own = Object.getOwnPropertyDescriptor(input, String(index))
    check(own && Object.hasOwn(own, 'value'), 'own cache insertion required')
    const d = data(own.value, ['key', 'incarnation', 'rawObjectId', 'handle', 'origin']),
      row = entries.get(text(d.key)),
      h = handle(d.handle),
      raw = rawId(d.rawObjectId)
    check(
      row &&
        positive(d.incarnation) &&
        nonzero(h) &&
        ['modern-initial', 'modern-activation', 'current-id', 'source-commuted', 'positional-recovery'].includes(
          d.origin as string,
        ),
      'unadmitted cache insertion',
    )
    if (d.origin === 'source-commuted')
      check(
        _self._p_certifiedCache(row.row.sourceRowKey, raw) && raw === row.row.rawObjectId,
        'source cache commutation capability is unavailable for this exact row',
      )
    if (d.origin === 'current-id')
      check(
        row.row.sourceRowKey &&
          Buffer.from(row.row.rawObjectId, 'hex').readInt16LE() === 0 &&
          raw === row.current.currentObjectId &&
          row.current.currentIdOrigin !== 'source',
        'unadmitted getter cache insertion',
      )
    if (d.origin === 'positional-recovery')
      check(
        row.row.sourceRowKey &&
          originalObjectIdStaticDomain(row.row.typeId) &&
          row.current.temporaryId !== null &&
          Buffer.from(raw, 'hex').readInt16LE() === 3 &&
          Buffer.from(raw, 'hex').readInt32LE(16) === row.current.temporaryId &&
          d.incarnation === row.row.incarnation,
        'unadmitted positional recovery cache insertion',
      )
    const target = targets.get(handleKey(h))
    check(
      !pool.isValidHandle(h) ||
        !target?.row.active ||
        (target.row.key === row.row.key && target.row.incarnation === d.incarnation),
      'cached alias points at a different live allocation',
    )
    if (d.incarnation === row.row.incarnation) {
      check(
        handleKey(h) === handleKey(row.row.handle),
        'current cache insertion handle differs from its exact allocation',
      )
      check(
        d.origin === 'positional-recovery' || raw === row.current.currentObjectId || raw === row.row.rawObjectId,
        'cache key differs from admitted row ID',
      )
    } else {
      check(!row.row.sourceRowKey && d.incarnation < row.row.incarnation, 'source cache incarnation differs')
      check(
        raw === modernId(world, { ...row.row, incarnation: d.incarnation }),
        'stale modern cache ID differs from codec',
      )
    }
    check(
      ['guid', 'prototype', 'position'].includes(decodeOriginalObjectId(Buffer.from(raw, 'hex')).kind),
      'uncacheable current ID',
    )
    result.push(
      Object.freeze({
        key: row.row.key,
        incarnation: d.incarnation,
        rawObjectId: raw,
        handle: h,
        origin: d.origin as AuthorityRuntimeReferenceCacheInsertion['origin'],
      }),
    )
  }
  return Object.freeze(result)
}

export function _m__p_captureEntry(_self: AuthorityRuntimeReferences, 
  work: CaptureWork,
  subject: OriginalObjectHandle,
  supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
): Entry & { binding: Binding } {
  _self._p_captureBaseline(work)
  const entry = work.after.handles.get(handleKey(subject))
  check(
    nonzero(subject) && entry?.binding && _self._p_valid(work.after, subject, true, supplierReview),
    'capture prefix requires a current executable allocation',
  )
  check(
    (_self._p_joinedFrame
      ? _self._p_joinedMapValue(work.before.registry, entry.binding.id)
      : work.before.registry.get(entry.binding.id)) === entry.binding.entity,
    'capture allocation registry changed',
  )
  return entry as Entry & { binding: Binding }
}

export function _m__p_captureField(_self: AuthorityRuntimeReferences, 
  work: CaptureWork,
  subject: OriginalObjectHandle,
  field: CaptureField,
  supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
): string {
  _self._p_captureBaseline(work)
  if (field === 'map') {
    const map = _self._p_map(supplierReview)
    return JSON.stringify([map.mapId, map.nativeMapId])
  }
  const actor = _self._p_captureEntry(work, subject, supplierReview).binding.entity
  if (_self._p_joinedFrame) {
    const review = _self._p_joinedFrame.review
    if (field === 'destroyed' || field === 'dynamic') {
      // Source Flags may be a loader-branded structural proxy. Read its
      // native backing word through the existing defining Raw owner; never
      // dispatch an arbitrary Proxy getter or Flags.has method.
      const word = reviewAuthorityReferenceSupplier(review, () => {
        const raw = createAuthorityRawPlanningData()
        try {
          const base = readAuthorityRawPlanningField(raw, actor, 'base'),
            flags = readAuthorityRawPlanningField(raw, base, 'flags'),
            value = readAuthorityRawPlanningFlags(raw, flags, joinedCaptureBaseFlagNames)
          assertAuthorityRawPlanningData(raw)
          return value
        } finally {
          disposeAuthorityRawPlanningData(raw)
        }
      })
      return (word & (field === 'destroyed' ? 1 : 0x2000)) !== 0 ? '1' : '0'
    }
    const p = actor.base.location,
      read = (key: 'x' | 'y') => reviewAuthorityReferenceSupplier(review, () => p[key])
    check(uint(read('x')) && uint(read('y')), 'native captured LOCATION requires DWORDs')
    return JSON.stringify([read('y'), read('x')])
  }
  if (field === 'destroyed') return actor.base.flags.has('Destroyed') ? '1' : '0'
  if (field === 'dynamic') return actor.base.flags.has('Dynamic') ? '1' : '0'
  const p = actor.base.location
  check(uint(p.x) && uint(p.y), 'native captured LOCATION requires DWORDs')
  return JSON.stringify([p.y, p.x])
}

export function _m_prepareCapturesCommit(_self: AuthorityRuntimeReferences, 
  batch: AuthorityRuntimeCaptureBatch,
  supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
): PreparedRuntimeReferenceCaptures {
  const scope = _self._p_scope,
    manager = _self._p_captureScopeManager,
    managerSlot = scope && captureOwnDescriptor(scope, 'manager')
  check(
    scope &&
      manager &&
      !captureIsProxy(manager) &&
      managerSlot &&
      captureHasOwn(managerSlot, 'value') &&
      managerSlot.value === manager,
    'capture-only Scope Manager must retain its original own DATA identity',
  )
  check(
    !_self._p_captureCommitPreparing &&
      !_self._p_captureCommit &&
      !_self._p_joinedPreparing &&
      joinedApply(joinedMapSize, _self._p_joinedUniverses, []) === 0 &&
      !_self._p_objectIdBusy &&
      !_self._p_nativeLookupBusy &&
      planningApply(planningMapSize, _self._p_pending, []) === 0,
    'capture-only commit requires its quiescent allocation owner',
  )
  _self._p_captureCommitPreparing = true
  try {
    const captures = _self._p_captureWork(batch, supplierReview),
      state = captures.before,
      after = captures.after,
      beforeCurrents: CaptureCommitImage['currents'][number][] = [],
      afterCurrents: CaptureCommitImage['currents'][number][] = []
    check(
      state.registry === after.registry &&
        state.universe === after.universe &&
        state.entries.size === after.entries.size &&
        JSON.stringify(state.snapshot) === JSON.stringify(after.snapshot),
      'capture-only prefix changed allocation/activation history',
    )
    planningApply(captureMapEach, state.entries, [
      (entry: Entry, key: string) => {
        const next = planningApply(planningMapGet, after.entries, [key]) as Entry | undefined
        check(
          next && next.row === entry.row && next.binding === entry.binding,
          'capture-only prefix changed an allocation binding',
        )
        if (next.current !== entry.current) {
          captureDefine(beforeCurrents, beforeCurrents.length, {
            __proto__: null,
            value: captureFreeze({ entry, current: entry.current }),
            writable: true,
            enumerable: true,
            configurable: true,
          } as PropertyDescriptor)
          captureDefine(afterCurrents, afterCurrents.length, {
            __proto__: null,
            value: captureFreeze({ entry, current: next.current }),
            writable: true,
            enumerable: true,
            configurable: true,
          } as PropertyDescriptor)
        }
      },
    ])
    const image = (
      value: State,
      currents: CaptureCommitImage['currents'],
      report: CaptureCommitImage['report'],
    ): CaptureCommitImage =>
      captureFreeze({
        currents: captureFreeze(currents),
        cache: value.cache,
        cacheEntries: value.cacheEntries,
        cacheOrdered: value.cacheOrdered,
        cacheInsertions: value.cacheInsertions,
        report,
      })
    const before = image(state, beforeCurrents, _self._p_lastObjectIdReport),
      report = captures.report === undefined ? _self._p_lastObjectIdReport : captures.report
    let sameJournal = state.cacheInsertions.length === after.cacheInsertions.length
    for (let i = 0; sameJournal && i < state.cacheInsertions.length; i++)
      sameJournal = state.cacheInsertions[i] === after.cacheInsertions[i]
    const changed = afterCurrents.length !== 0 || !sameJournal || report !== _self._p_lastObjectIdReport,
      token = captureFreeze({}),
      work: CaptureCommitWork = {
        token,
        batch,
        captures,
        state,
        scope,
        manager,
        baselineEpoch: _self._p_epoch,
        spatialGeneration: _self._p_spatialGeneration,
        changed,
        before,
        after: changed ? image(after, afterCurrents, report) : before,
        phase: 'prepared',
        preflighted: false,
        reviewing: false,
        epoch: _self._p_epoch,
      }
    _self._p_reviewCaptures(captures, supplierReview)
    check(
      !_self._p_captureCommit && planningApply(planningMapSize, _self._p_pending, []) === 0,
      'capture-only preparation acquired another allocation writer',
    )
    const closedManager = captureOwnDescriptor(scope, 'manager')
    check(
      _self._p_scope === scope &&
        _self._p_captureScopeManager === manager &&
        closedManager &&
        captureHasOwn(closedManager, 'value') &&
        closedManager.value === manager,
      'capture-only Scope Manager changed during preparation',
    )
    _self._p_captureCommit = work
    planningApply(captureMapSet, _self._p_captureCommits, [token, work])
    return AuthorityRuntimeReferences._p_captureCommitReceipt(new WeakRef(_self), token)
  } finally {
    _self._p_captureCommitPreparing = false
  }
}

export function _m_assertCapturesCommit(_self: AuthorityRuntimeReferences, 
  token: object,
  batch: AuthorityRuntimeCaptureBatch,
  phase: AuthorityRuntimeCaptureCommitPhase,
): void {
  check(phase === 'before' || phase === 'installed' || phase === 'rollback-complete', 'invalid capture-only phase')
  const work = planningApply(planningMapGet, _self._p_captureCommits, [token]) as CaptureCommitWork | undefined,
    scope = _self._p_scope
  check(
    work &&
      work.batch === batch &&
      scope === work.scope &&
      _self._p_captureScopeManager === work.manager &&
      _self._p_state === work.state &&
      _self._p_spatialGeneration === work.spatialGeneration &&
      _self._p_epoch === work.epoch,
    'foreign, expired or superseded capture-only commit',
  )
  check(
    work.phase === (phase === 'before' ? 'prepared' : phase === 'installed' ? 'applied' : 'rollback-complete') &&
      (phase === 'rollback-complete' ? _self._p_captureCommit === null : _self._p_captureCommit === work),
    'capture-only join phase differs',
  )
  const managerSlot = captureOwnDescriptor(work.scope, 'manager')
  check(
    managerSlot &&
      captureHasOwn(managerSlot, 'value') &&
      managerSlot.value === work.manager &&
      !captureIsProxy(work.manager),
    'capture-only Scope Manager own DATA identity changed',
  )
  check(joinedManagerRegistryIs(work.manager, work.state.registry), 'capture-only registry identity changed')
  const image = phase === 'installed' ? work.after : work.before,
    state = work.state
  check(
    state.cache === image.cache &&
      state.cacheEntries === image.cacheEntries &&
      state.cacheOrdered === image.cacheOrdered &&
      state.cacheInsertions === image.cacheInsertions &&
      _self._p_lastObjectIdReport === image.report,
    'capture-only cache projection changed',
  )
  for (let i = 0; i < image.currents.length; i++) {
    const row = image.currents[i]!
    check(row.entry.current === row.current, 'capture-only current ObjectID projection changed')
  }
}

export function _m__p_captureCommitOperation(_self: AuthorityRuntimeReferences, 
  token: object,
  operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
): void {
  const work = planningApply(planningMapGet, _self._p_captureCommits, [token]) as CaptureCommitWork | undefined
  if (operation === 'discard' && !work) return
  check(work && !work.reviewing, 'capture-only receipt expired or is reentrant')
  if (operation === 'discard') {
    check(work.phase !== 'applied', 'applied capture-only writes require rollback or publication')
    if (_self._p_captureCommit === work) _self._p_captureCommit = null
    planningApply(captureMapDelete, _self._p_captureCommits, [token])
    return
  }
  const phase = work.phase === 'applied' ? 'installed' : work.phase === 'prepared' ? 'before' : 'rollback-complete'
  planningApply(captureOnlyAssert, _self, [token, work.batch, phase])
  if (operation === 'preflightApply') {
    check(work.phase === 'prepared', 'capture-only apply is one use')
    work.preflighted = false
    work.reviewing = true
    try {
      _self._p_members(work.state.universe, work.state.registry, supplierReview)
      _self._p_reviewCaptures(work.captures, supplierReview)
    } finally {
      work.reviewing = false
    }
    planningApply(captureOnlyAssert, _self, [token, work.batch, 'before'])
    work.preflighted = true
    return
  }
  if (operation === 'preflightRollback') return
  const install = (image: CaptureCommitImage) => {
    if (!work.changed) return
    for (let i = 0; i < image.currents.length; i++) {
      const row = image.currents[i]!
      row.entry.current = row.current
    }
    const state = work.state
    state.cache = image.cache
    state.cacheEntries = image.cacheEntries
    state.cacheOrdered = image.cacheOrdered
    state.cacheInsertions = image.cacheInsertions
    _self._p_lastObjectIdReport = image.report
    _self._p_epoch++
    work.epoch = _self._p_epoch
  }
  if (operation === 'apply') {
    check(work.phase === 'prepared' && work.preflighted, 'capture-only apply requires prior preflight')
    install(work.after)
    work.phase = 'applied'
    return
  }
  if (operation === 'rollback') {
    check(work.phase !== 'rollback-complete', 'capture-only rollback is one use')
    if (work.phase === 'applied') install(work.before)
    work.phase = 'rollback-complete'
    _self._p_captureCommit = null
    return
  }
  check(operation === 'publish' && work.phase === 'applied', 'capture-only publication requires installed writes')
  _self._p_captureCommit = null
  planningApply(captureMapDelete, _self._p_captureCommits, [token])
}

export function _m_prepareCaptures(_self: AuthorityRuntimeReferences, 
  requests: readonly AuthorityRuntimeCaptureRequest[],
  prior?: AuthorityRuntimeCaptureBatch,
  supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
): AuthorityRuntimeCaptureBatch {
  check(
    !_self._p_captureCommit &&
      !_self._p_captureCommitPreparing &&
      !_self._p_joinedPreparing &&
      joinedApply(joinedMapSize, _self._p_joinedUniverses, []) === 0,
    'capture-only commit reserves the native reference prefix',
  )
  check(!_self._p_objectIdBusy && !_self._p_nativeLookupBusy, 'capture prefix is nonreentrant')
  const before = _self._p_current(),
    previous = prior === undefined ? undefined : _self._p_captureWork(prior, supplierReview)
  check(
    Array.isArray(requests) &&
      !types.isProxy(requests) &&
      Object.getPrototypeOf(requests) === Array.prototype &&
      requests.length <= 4096 &&
      Reflect.ownKeys(requests).length === requests.length + 1,
    'bounded dense capture requests required',
  )
  check((previous?.references.length ?? 0) + requests.length <= 4096, 'capture prefix request bound exceeded')
  const copied = Array.from({ length: requests.length }, (_, index) => {
    const property = Object.getOwnPropertyDescriptor(requests, String(index))
    check(property && Object.hasOwn(property, 'value'), 'capture request must be own data')
    const row = data(property.value, ['handle', 'previousSaved'])
    return { handle: handle(row.handle), saved: savedReferenceBytes(row.previousSaved) }
  })
  const source = previous?.after ?? before,
    after = _self._p_stateValue(
      OriginalObjectPool.fromSnapshot(source.snapshot.pool, { maxSlots: LIMIT }),
      source.entries,
      source.registry,
      source.universe,
      source.snapshot.namespace,
      source.snapshot.nextIncarnation,
      source.cacheInsertions,
    ),
    work: CaptureWork = {
      before,
      after,
      baselineEpoch: _self._p_epoch,
      facts: previous ? [...previous.facts] : [],
      references: [],
      beforeReport: previous ? previous.beforeReport : _self._p_lastObjectIdReport,
      report: previous?.report,
    }
  const result: OriginalNotificationReference[] = [...(previous?.references ?? [])]
  for (const request of copied)
    result.push(
      captureOriginalNotificationReference(request.handle, request.saved as Uint8Array, {
        flags: h => (_self._p_recordCaptureField(work, h, 'destroyed', supplierReview) === '1' ? 1 : 0),
        objectId: h => _self._p_readCurrentObjectId(h, undefined, undefined, work, supplierReview),
        isStatic: h => {
          const entry = _self._p_captureEntry(work, h, supplierReview)
          return (
            originalObjectIdStaticDomain(entry.row.typeId) &&
            _self._p_recordCaptureField(work, h, 'dynamic', supplierReview) === '0'
          )
        },
        location: h => {
          const words = JSON.parse(_self._p_recordCaptureField(work, h, 'location', supplierReview)) as [number, number]
          return { low: words[0], high: words[1] }
        },
        currentMap: () => {
          const words = JSON.parse(_self._p_recordCaptureField(work, NULL_HANDLE, 'map', supplierReview)) as [
            string,
            number,
          ]
          return words[1]
        },
      }),
    )
  // Failed preparation never publishes any completed prefix. The old token
  // remains usable when an appended request fails.
  const complete: CaptureWork = { ...work, references: Object.freeze(result) }
  const cap: AuthorityRuntimeCaptureBatch = Object.freeze({
    profile: 'prepared-reference-captures-v1',
    references: complete.references,
  })
  _self._p_reviewCaptures(complete, supplierReview)
  _self._p_captureBatches.set(cap, complete)
  return cap
}

export function _m__p_readCurrentObjectId(_self: AuthorityRuntimeReferences, 
  input: OriginalObjectHandle,
  reverseMiss?: Uint8Array,
  token?: object,
  work?: CaptureWork,
  supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
): Uint8Array {
  if (work) _self._p_captureBaseline(work)
  else _self._p_currentMutation(token)
  const miss = reverseMiss === undefined ? null : idBytes(reverseMiss),
    h = handle(input)
  _self._p_current()
  check(!_self._p_objectIdBusy && !_self._p_nativeLookupBusy, 'current-ID host is nonreentrant')
  _self._p_objectIdBusy = true
  const state = () => (work ? work.after : _self._p_current()),
    execution = (subject: OriginalObjectHandle) => {
      if (work) {
        const entry = _self._p_captureEntry(work, subject, supplierReview)
        return { entity: entry.binding.entity, typeId: entry.row.typeId }
      }
      _self._p_currentMutation(token)
      const row = _self._p_resolve(subject)
      check(row, 'metadata-only, inactive or stale subject cannot read a current ID')
      return row
    },
    current = (subject: OriginalObjectHandle) => {
      execution(subject)
      return state().handles.get(handleKey(subject))!
    },
    change = (subject: OriginalObjectHandle, value: Partial<AuthorityRuntimeCurrentObjectState>) => {
      if (work) {
        const entry = current(subject)
        entry.current = Object.freeze({ ...entry.current, ...value })
      } else _self._p_changeCurrent(subject, value, token)
    }
  try {
    return getOriginalCurrentObjectId(h, {
      isValidHandle: subject => _self._p_valid(state(), subject, true, supplierReview),
      reverseLookup: subject => {
        const value = state(),
          entries = (value.cacheOrdered ??= Object.freeze(
            [...value.cacheEntries.values()].sort((a, b) =>
              compareOriginalObjectIds(Buffer.from(a.rawObjectId, 'hex'), Buffer.from(b.rawObjectId, 'hex')),
            ),
          ))
        const found = entries.find(entry => handleKey(entry.handle) === handleKey(subject))
        if (found) return Buffer.from(found.rawObjectId, 'hex')
        check(miss, 'reverse cache miss requires explicit previously unwritten bytes')
        const raw = Buffer.from(miss)
        raw.writeInt16LE(0)
        return raw
      },
      lockObjectId: subject => Buffer.from(current(subject).current.currentObjectId, 'hex'),
      unlock: subject => {
        execution(subject)
      },
      writeObjectId: (subject, raw) => {
        const entry = current(subject),
          tag = Buffer.from(raw).readInt16LE()
        change(subject, {
          currentObjectId: Buffer.from(raw).toString('hex'),
          currentIdOrigin: tag === 3 ? 'position' : CODEC,
        })
        check(entry.binding, 'exact current allocation required')
      },
      editor: () => false,
      initializeGuid: previous => {
        const entry = current(h),
          raw = Buffer.from(modernId(state().snapshot.namespace, entry.row), 'hex')
        Buffer.from(previous).copy(raw, 2, 2, 8)
        return raw
      },
      cacheInsert: (raw, subject) => {
        const candidate = work ? undefined : _self._p_currentMutation(token),
          value = state(),
          entry = current(subject)
        check(value.cacheInsertions.length < LIMIT, 'cache insertion journal bound exceeded')
        const insertion = Object.freeze({
          key: entry.row.key,
          incarnation: entry.row.incarnation,
          rawObjectId: Buffer.from(raw).toString('hex'),
          handle: entry.row.handle,
          origin: 'current-id' as const,
        })
        _self._p_cacheSet(value, insertion.rawObjectId, subject)
        value.cacheInsertions = Object.freeze([...value.cacheInsertions, insertion])
        if (!work) _self._p_finishCurrentMutation(candidate, token)
      },
      writeModified: (subject, value) => change(subject, { modified: value }),
      isValidObjectId: raw => {
        const kind = Buffer.from(raw).readInt16LE()
        return kind >= 0 && kind < 4
      },
      typeId: subject => execution(subject).typeId,
      flags: subject =>
        work
          ? _self._p_recordCaptureField(work, subject, 'dynamic', supplierReview) === '1'
            ? 0x2000
            : 0
          : execution(subject).entity.base.flags.has('Dynamic')
            ? 0x2000
            : 0,
      location: subject => {
        if (work) {
          const words = JSON.parse(_self._p_recordCaptureField(work, subject, 'location', supplierReview)) as [
            number,
            number,
          ]
          return { low: words[0], high: words[1] }
        }
        const p = execution(subject).entity.base.location
        check(uint(p.x) && uint(p.y), 'native current LOCATION requires DWORDs')
        return { low: p.y, high: p.x }
      },
      temporaryId: subject => {
        const value = current(subject).current.temporaryId
        check(value !== null, 'native lazy ObjectID initialization requires admitted TEMP_ID history')
        return value
      },
      currentMap: () =>
        work
          ? (JSON.parse(_self._p_recordCaptureField(work, NULL_HANDLE, 'map', supplierReview)) as [string, number])[1]
          : _self._p_map().nativeMapId,
      report: (reason, subject, raw) => {
        const entry = current(subject),
          report = Object.freeze({ reason, key: entry.row.key, rawObjectId: Buffer.from(raw).toString('hex') })
        if (work) work.report = report
        else _self._p_lastObjectIdReport = report
      },
    })
  } finally {
    _self._p_objectIdBusy = false
  }
}

export function _m__p_captureHost(_self: AuthorityRuntimeReferences, token?: object) {
  const execution = (h: OriginalObjectHandle) => {
    _self._p_currentMutation(token)
    const row = _self._p_resolve(h)
    check(row, 'metadata-only, inactive or stale subject cannot be captured')
    return row
  }
  return {
    flags: (h: OriginalObjectHandle) => (execution(h).entity.base.flags.has('Destroyed') ? 1 : 0),
    objectId: (h: OriginalObjectHandle) => _self._p_readCurrentObjectId(h, undefined, token),
    isStatic: (h: OriginalObjectHandle) => {
      const row = execution(h)
      // Exact0043D990: Container/Projectile/Pc/Npc and items5..14 are
      // always mobile. Other types consult current FLAGS Dynamic0x2000.
      return originalObjectIdStaticDomain(row.typeId) && !row.entity.base.flags.has('Dynamic')
    },
    location: (h: OriginalObjectHandle) => {
      const p = execution(h).entity.base.location
      check(uint(p.x) && uint(p.y), 'native captured LOCATION requires DWORDs')
      return { low: p.y, high: p.x }
    },
    currentMap: () => _self._p_map().nativeMapId,
  }
}

export function _m_peekBloodBirthGoalNotification(_self: AuthorityRuntimeReferences, owner: AuthorityBloodBirths, actor: AuthorityEntity): OriginalNotificationWrites {
  const scope = _self._p_live()
  assertAuthorityBloodReferenceBindings(owner, scope.manager, scope.maps)
  const member = readAuthorityBloodReferenceMember(owner, actor, scope.manager, scope.maps)
  check(member?.active, 'actual retained blood birth required for notification validation')
  member.assertCurrent()
  const state = _self._p_current(),
    entry = state.actors.get(actor as unknown as Entity)
  check(
    entry &&
      entry.binding?.entity === (actor as unknown) &&
      entry.row.originKind === 'blood-birth' &&
      entry.row.typeId === 3 &&
      entry.row.prototypeId === 4048 &&
      _self._p_valid(state, entry.row.handle, true),
    'actual installed blood Reference required',
  )
  check(
    !(member.template.sourceRaw.Base!.flags as string[]).includes('Destroyed'),
    'destroyed blood prototype requires its defining birth profile',
  )
  const map = _self._p_map()
  check(
    map.mapId === member.declaration.mapId && entry.row.mapId === map.mapId,
    'blood birth notification map differs',
  )
  const result = captureOriginalNotificationWrites(entry.row.handle, {
    flags: () => 0,
    objectId: () => Buffer.from(entry.row.rawObjectId, 'hex'),
    isStatic: () => false,
    location: () => fail('dynamic blood birth never reads static LOCATION'),
    currentMap: () => map.nativeMapId,
  })
  member.assertCurrent()
  check(_self._p_current() === state, 'blood notification Reference state changed')
  return result
}

export function _m_peekPcCorpseDeathNotification(_self: AuthorityRuntimeReferences, 
  owner: import('../AuthorityOriginalPcCorpse').default,
  actor: AuthorityEntity,
): OriginalNotificationWrites {
  const binding = (
      require('../AuthorityOriginalPcCorpse') as typeof import('../AuthorityOriginalPcCorpse')
    ).readAuthorityPcCorpseHistory(owner, _self, actor),
    state = _self._p_current(),
    entry = state.actors.get(actor as unknown as Entity)
  check(
    binding.references === _self &&
      entry &&
      entry.binding?.entity === (actor as unknown) &&
      entry.row.originKind === 'controlled' &&
      entry.row.typeId === 15 &&
      entry.row.prototypeId === 16086 &&
      _self._p_valid(state, entry.row.handle, true),
    'actual retained PC Reference required',
  )
  const raw = Buffer.from(entry.current.currentObjectId, 'hex')
  decodeOriginalObjectId(raw)
  check(raw.readInt16LE() !== 0, 'death notification requires its already initialized PC identity')
  const result = captureOriginalNotificationWrites(entry.row.handle, {
    flags: () => 0,
    objectId: () => raw,
    isStatic: () => false,
    location: () => fail('PC death history never reads static LOCATION'),
    currentMap: () => _self._p_map().nativeMapId,
  })
  check(_self._p_current() === state, 'PC death Reference changed')
  return result
}

export function _m_peekNpcCorpseDeathNotification(_self: AuthorityRuntimeReferences, 
  owner: import('../AuthorityOriginalNpcCorpse').default,
  actor: AuthorityEntity,
): OriginalNotificationWrites {
  const binding = (
      require('../AuthorityOriginalNpcCorpse') as typeof import('../AuthorityOriginalNpcCorpse')
    ).readAuthorityNpcCorpseHistory(owner, _self, actor),
    state = _self._p_current(),
    entry = state.actors.get(actor as unknown as Entity)
  check(
    binding.references === _self &&
      binding.actor === actor &&
      entry &&
      entry.binding?.entity === (actor as unknown) &&
      entry.row.originKind === 'initial-source' &&
      entry.row.typeId === 16 &&
      entry.row.prototypeId === actor.base.prototype &&
      entry.row.sourceRowKey !== null &&
      _self._p_valid(state, entry.row.handle, true),
    'actual retained initial NPC Reference required',
  )
  const raw = Buffer.from(entry.current.currentObjectId, 'hex')
  decodeOriginalObjectId(raw)
  check(raw.readInt16LE() !== 0, 'NPC death notification requires its initialized Source identity')
  const result = captureOriginalNotificationWrites(entry.row.handle, {
    flags: () => 0,
    objectId: () => raw,
    isStatic: () => false,
    location: () => fail('NPC death history never reads static LOCATION'),
    currentMap: () => _self._p_map().nativeMapId,
  })
  check(_self._p_current() === state, 'NPC death Reference changed')
  return result
}

export function _m_peekCritterGoalNotification(_self: AuthorityRuntimeReferences, input: OriginalObjectHandle): OriginalNotificationWrites {
  _self._p_current()
  const h = handle(input),
    execution = () => {
      const row = _self._p_resolve(h)
      check(
        row && (row.typeId === 15 || row.typeId === 16),
        'actual live critter Reference required for notification validation',
      )
      return row
    }
  return captureOriginalNotificationWrites(h, {
    flags: () => (execution().entity.base.flags.has('Destroyed') ? 1 : 0),
    objectId: () => {
      execution()
      const entry = _self._p_current().handles.get(handleKey(h))
      check(entry, 'actual critter current ID required')
      const raw = Buffer.from(entry.current.currentObjectId, 'hex')
      decodeOriginalObjectId(raw)
      check(raw.readInt16LE() !== 0, 'critter notification ID must already be initialized')
      return raw
    },
    isStatic: () => {
      execution()
      return false
    },
    location: () => fail('mobile critter notification never reads a static location'),
    currentMap: () => _self._p_map().nativeMapId,
  })
}

export function _m_peekDestroyed(_self: AuthorityRuntimeReferences, input: OriginalObjectHandle): boolean {
  const state = _self._p_current(),
    epoch = _self._p_epoch,
    h = handle(input),
    row = _self._p_resolve(h)
  check(row, 'metadata-only, inactive or stale subject cannot read Destroyed')
  const raw = createAuthorityRawPlanningData()
  try {
    const base = readAuthorityRawPlanningField(raw, row.entity, 'base'),
      flags = readAuthorityRawPlanningField(raw, base, 'flags'),
      bits = readAuthorityRawPlanningFlags(raw, flags, joinedCaptureBaseFlagNames)
    assertAuthorityRawPlanningData(raw)
    check(_self._p_current() === state && _self._p_epoch === epoch, 'Destroyed read changed its Reference allocation')
    return (bits & 1) !== 0
  } finally {
    disposeAuthorityRawPlanningData(raw)
  }
}

export function _m__p_captureCandidate(_self: AuthorityRuntimeReferences, 
  token: object,
  input: OriginalObjectHandle | OriginalNotificationReference,
  previousSaved?: Uint8Array,
): OriginalNotificationReference {
  const candidate = _self._p_candidateState(token, 'installed')
  check(!candidate.joinedToken, 'joined universe cannot append captures after its native prefix was sealed')
  check(!_self._p_objectIdBusy && !_self._p_nativeLookupBusy, 'candidate capture host is nonreentrant')
  const result =
    previousSaved === undefined
      ? recaptureOriginalNotificationReference(input as OriginalNotificationReference, _self._p_captureHost(token))
      : captureOriginalNotificationReference(input as OriginalObjectHandle, previousSaved, _self._p_captureHost(token))
  _self._p_candidateState(token, 'installed')
  return result
}

export function _m_prepareCapturedUniverse(_self: AuthorityRuntimeReferences, 
  registry: ReadonlyMap<string, Entity>,
  universe: AuthorityReferenceUniverse,
  registration: StagedEntityRegistration,
  batch: AuthorityRuntimeCaptureBatch,
  review: AuthorityRuntimeReferenceCaptureSupplierReview,
): PreparedRuntimeReferences {
  joinedCheck(
    !_self._p_joinedPreparing &&
      !_self._p_joinedFrame &&
      joinedApply(joinedMapSize, _self._p_joinedUniverses, []) === 0 &&
      !_self._p_captureCommit &&
      !_self._p_captureCommitPreparing &&
      joinedApply(joinedMapSize, _self._p_pending, []) === 0 &&
      !_self._p_objectIdBusy &&
      !_self._p_nativeLookupBusy,
    'joined capture universe requires its quiescent Reference owner',
  )
  const scope = _self._p_scope,
    manager = _self._p_captureScopeManager,
    managerSlot = scope && joinedOwn(scope, 'manager')
  joinedCheck(
    scope &&
      manager &&
      managerSlot &&
      joinedHasOwn(managerSlot, 'value') &&
      managerSlot.value === manager &&
      !joinedIsProxy(manager) &&
      joinedRegistryBrand(registry) &&
      !joinedIsProxy(registry),
    'joined actual native Scope/Manager registry required',
  )
  joinedCheck(joinedManagerRegistryIs(manager, registry), 'joined capture universe may not adopt a registry')
  joinedCheck(registration && !joinedIsProxy(registration), 'joined actual unchanged registration required')
  const entities = joinedValue(registration, 'entities')
  joinedCheck(
    joinedArray(entities) && !joinedIsProxy(entities) && joinedValue(entities, 'length') === 0,
    'joined capture universe permits zero actual allocations only',
  )
  _self._p_assertJoinedNativeDispatch()
  _self._p_joinedPreparing = true
  const nonce = joinedFreeze({}),
    frame = AuthorityRuntimeReferences._p_joinedSupplierFrame(new JoinedWeakRef(_self), nonce, review)
  _self._p_joinedFrame = frame
  let prepared: PreparedRuntimeReferences | undefined
  try {
    reviewAuthorityReferenceSupplier(frame.review, () =>
      joinedApply(selectedRegistrationLifetime, manager, [registration, registry, 'before']),
    )
    const captures = _self._p_captureWork(batch, frame.review),
      before = _self._p_current()
    joinedCheck(
      captures.before === before && _self._p_lastObjectIdReport === captures.beforeReport,
      'joined capture prefix is not the actual current universe/diagnostic boundary',
    )
    const members = _self._p_members(universe, registry, frame.review),
      after = _self._p_build(captures.after, registry, universe, members, before.snapshot.namespace, registration)
    _self._p_assertJoinedUnchanged(before, after, captures)
    _self._p_reviewCaptures(captures, frame.review)
    assertJoinedEnvironment()
    joinedCheck(
      _self._p_scope === scope &&
        _self._p_captureScopeManager === manager &&
        joinedApply(joinedMapSize, _self._p_pending, []) === 0 &&
        joinedValue(manager, 'entities') === registry,
      'joined preparation changed its native owner or registry',
    )
    prepared = _self._p_prepare(before, after, universe, registry, registration, false, captures, batch, true)
    const binding = joinedApply(joinedWeakGet, joinedPreparedReferences, [prepared]) as
      | { owner: WeakRef<AuthorityRuntimeReferences>; token: object }
      | undefined
    joinedCheck(
      binding && joinedApply(joinedDeref, binding.owner, []) === _self,
      'actual joined Reference receipt required',
    )
    const work: JoinedCaptureUniverseWork = {
      token: binding.token,
      batch,
      scope: new JoinedWeakRef(scope),
      manager: new JoinedWeakRef(manager),
      registry: new JoinedWeakRef(registry),
      before: new JoinedWeakRef(before),
      after: new JoinedWeakRef(after),
      beforeReport: _self._p_lastObjectIdReport,
      afterReport: captures.report === undefined ? _self._p_lastObjectIdReport : captures.report,
      phase: 'prepared',
      epoch: _self._p_epoch,
      spatialGeneration: _self._p_spatialGeneration,
      operating: false,
    }
    joinedApply(joinedMapSet, _self._p_joinedUniverses, [binding.token, work])
    return prepared
  } catch (error) {
    if (prepared)
      try {
        prepared.discard()
      } catch (cleanup) {
        throw joinedFaults(error, cleanup)
      }
    throw error
  } finally {
    frame.close()
    _self._p_joinedFrame = null
    _self._p_joinedPreparing = false
  }
}

export function _m__p_assertJoinedNativeDispatch(_self: AuthorityRuntimeReferences): void {
  assertJoinedEnvironment()
  joinedCheck(_self._p_joinedScopeRaw, 'joined native Scope metadata expired')
  assertAuthorityRawPlanningData(_self._p_joinedScopeRaw)
  if (_self._p_joinedBindingRaw) assertAuthorityRawPlanningData(_self._p_joinedBindingRaw)
  const scope = _self._p_scope,
    manager = _self._p_captureScopeManager
  joinedCheck(scope && manager, 'joined native Scope expired')
  const engine = callbackFreeMetadataOwn(manager, 'gameEngine'),
    systems = callbackFreeMetadataOwn(manager, 'systems'),
    options = engine && callbackFreeMetadataOwn(engine.value, 'options'),
    headless = options && callbackFreeMetadataOwn(options.value, 'headless')
  joinedCheck(
    engine &&
      systems &&
      options &&
      headless?.value === true &&
      callbackFreeMetadataMap(systems.value, false) &&
      callbackFreeMetadataMap(scope.maps, true),
    'joined headless Map receiver path must be callback-free',
  )
  const count = callbackFreeMetadataArray(scope.mapRows)
  joinedCheck(count !== null && count <= 64, 'joined native mapRows every/DATA path changed')
  for (let i = 0; i < count; i++) {
    const pair = callbackFreeMetadataOwn(scope.mapRows, '' + i)?.value
    joinedCheck(callbackFreeMetadataArray(pair) === 2, 'joined native map pair changed')
    const id = callbackFreeMetadataOwn(pair, '0')?.value,
      map = callbackFreeMetadataOwn(pair, '1')?.value,
      mapId = callbackFreeMetadataOwn(map, 'id'),
      direct = callbackFreeMetadataOwn(map, 'entityManager')
    joinedCheck(mapId && mapId.value === id, 'joined map ID DATA path changed')
    if (direct) joinedCheck(direct.value === manager, 'joined map manager DATA changed')
    else {
      joinedCheck(
        callbackFreeMetadataAccessor(map, 'entityManager', joinedMapManager),
        'joined map manager getter changed',
      )
      const world = callbackFreeMetadataOwn(map, 'world'),
        actual = world && callbackFreeMetadataOwn(world.value, 'entityManager')
      joinedCheck(actual && actual.value === manager, 'joined map manager transitive DATA changed')
    }
  }
  for (const [object, key, expected] of [
    [_self._p_pending, 'get', joinedMapGet],
    [_self._p_pending, 'set', joinedMapSet],
    [_self._p_pending, 'delete', joinedMapDelete],
    [_self._p_pending, Symbol.iterator, Map.prototype[Symbol.iterator]],
    [_self._p_retired, 'has', WeakSet.prototype.has],
    [_self._p_retired, 'add', WeakSet.prototype.add],
  ] as const) {
    const own = joinedOwn(object, key)
    joinedCheck(
      !own || (joinedHasOwn(own, 'value') && own.value === expected),
      'joined private native dispatch changed',
    )
  }
}

export function _m_withCapturedUniverse<T>(_self: AuthorityRuntimeReferences, 
  prepared: PreparedRuntimeReferences,
  batch: AuthorityRuntimeCaptureBatch,
  review: AuthorityRuntimeReferenceCaptureSupplierReview,
  body: () => T,
): T {
  const binding =
      prepared && typeof prepared === 'object'
        ? (joinedApply(joinedWeakGet, joinedPreparedReferences, [prepared]) as
            | { owner: WeakRef<AuthorityRuntimeReferences>; token: object }
            | undefined)
        : undefined,
    work =
      binding && joinedApply(joinedDeref, binding.owner, []) === _self
        ? (joinedApply(joinedMapGet, _self._p_joinedUniverses, [binding.token]) as JoinedCaptureUniverseWork | undefined)
        : undefined
  joinedCheck(
    work && work.batch === batch && !_self._p_joinedPreparing && !_self._p_joinedFrame && _self._p_joinedSupplierDepth === 0,
    'foreign, expired or reentrant joined universe scope',
  )
  joinedCheck(
    typeof body === 'function' && !joinedIsProxy(body) && !joinedIsAsync(body),
    'synchronous joined metadata operation required',
  )
  const phase = () =>
    work.phase === 'prepared'
      ? 'before'
      : work.phase === 'applied'
        ? 'installed'
        : work.phase === 'published'
          ? 'published'
          : 'rollback-complete'
  joinedApply(capturedUniverseAssert, _self, [prepared, batch, phase()])
  _self._p_assertJoinedNativeDispatch()
  const frame = AuthorityRuntimeReferences._p_joinedSupplierFrame(new JoinedWeakRef(_self), work.token, review)
  _self._p_joinedFrame = frame
  let value: T | undefined,
    bodyFailed = false,
    bodyFault: unknown,
    firstFailed = false,
    firstFault: unknown
  const errors: unknown[] = [],
    append = (error: unknown) =>
      joinedDefine(errors, errors.length, { __proto__: null, value: error, enumerable: true } as PropertyDescriptor)
  try {
    value = body()
    if (joinedIsPromise(value)) {
      discardJoinedPromise(value)
      joinedCheck(false, 'joined metadata operation must finish synchronously')
    }
  } catch (error) {
    bodyFailed = true
    bodyFault = error
  }
  firstFailed = frame.failed()
  firstFault = frame.fault()
  if (firstFailed) append(firstFault)
  if (bodyFailed && (!firstFailed || !joinedSameValue(firstFault, bodyFault))) append(bodyFault)
  try {
    joinedApply(capturedUniverseAssert, _self, [prepared, batch, phase()])
  } catch (error) {
    append(error)
  }
  try {
    _self._p_assertJoinedNativeDispatch()
  } catch (error) {
    let repeated = false
    for (let i = 0; i < errors.length; i++) if (joinedSameValue(errors[i], error)) repeated = true
    if (!repeated) append(error)
  }
  frame.close()
  _self._p_joinedFrame = null
  if (errors.length === 1) throw errors[0]
  if (errors.length) {
    let result = errors[0]
    for (let i = 1; i < errors.length; i++) result = joinedFaults(result, errors[i])
    throw result
  }
  return value as T
}

export function _m_assertCapturedUniverse(_self: AuthorityRuntimeReferences, 
  prepared: PreparedRuntimeReferences,
  batch: AuthorityRuntimeCaptureBatch,
  phase: AuthorityRuntimeCapturedUniversePhase,
): void {
  try {
    const binding =
        prepared && typeof prepared === 'object'
          ? (joinedApply(joinedWeakGet, joinedPreparedReferences, [prepared]) as
              | { owner: WeakRef<AuthorityRuntimeReferences>; token: object }
              | undefined)
          : undefined,
      work =
        binding && joinedApply(joinedDeref, binding.owner, []) === _self
          ? (joinedApply(joinedMapGet, _self._p_joinedUniverses, [binding.token]) as
              | JoinedCaptureUniverseWork
              | undefined)
          : undefined
    joinedCheck(
      work &&
        work.batch === batch &&
        (phase === 'before' || phase === 'installed' || phase === 'rollback-complete' || phase === 'published') &&
        work.phase ===
          (phase === 'before'
            ? 'prepared'
            : phase === 'installed'
              ? 'applied'
              : phase === 'published'
                ? 'published'
                : 'rollback-complete'),
      'foreign, expired or wrong-phase joined capture universe',
    )
    const scope = joinedApply(joinedDeref, work.scope, []) as Scope | undefined,
      manager = joinedApply(joinedDeref, work.manager, []) as Manager | undefined,
      registry = joinedApply(joinedDeref, work.registry, []) as ReadonlyMap<string, Entity> | undefined,
      state = joinedApply(
        joinedDeref,
        phase === 'installed' || phase === 'published' ? work.after : work.before,
        [],
      ) as State | undefined
    joinedCheck(
      scope &&
        manager &&
        registry &&
        state &&
        _self._p_scope === scope &&
        _self._p_captureScopeManager === manager &&
        _self._p_state === state &&
        _self._p_epoch === work.epoch &&
        _self._p_spatialGeneration === work.spatialGeneration,
      'joined native Reference prefix changed',
    )
    const actual = joinedOwn(manager, 'entities'),
      slot = joinedOwn(scope, 'manager')
    joinedCheck(
      slot &&
        joinedHasOwn(slot, 'value') &&
        slot.value === manager &&
        joinedManagerRegistryIs(manager, registry) &&
        state.registry === registry,
      'joined native registry identity changed',
    )
    joinedCheck(
      _self._p_lastObjectIdReport ===
        (phase === 'installed' || phase === 'published' ? work.afterReport : work.beforeReport),
      'joined ObjectID diagnostic prefix changed',
    )
  } catch (error) {
    _self._p_joinedFrame?.latch(error)
    throw error
  }
}

export function _m_assertCapturedUniverseBeforeRevision(_self: AuthorityRuntimeReferences, 
  prepared: PreparedRuntimeReferences,
  batch: AuthorityRuntimeCaptureBatch,
  expected: object,
): void {
  try {
    const binding =
        prepared && typeof prepared === 'object'
          ? (joinedApply(joinedWeakGet, joinedPreparedReferences, [prepared]) as
              | { owner: WeakRef<AuthorityRuntimeReferences>; token: object }
              | undefined)
          : undefined,
      work =
        binding && joinedApply(joinedDeref, binding.owner, []) === _self
          ? (joinedApply(joinedMapGet, _self._p_joinedUniverses, [binding.token]) as
              | JoinedCaptureUniverseWork
              | undefined)
          : undefined,
      frame = _self._p_joinedFrame
    joinedCheck(
      work &&
        work.batch === batch &&
        frame?.token === work.token &&
        _self._p_joinedSupplierDepth === 0 &&
        !_self._p_joinedPreparing,
      'Route revision requires its active actual joined Reference scope',
    )
    if (frame.failed()) throw frame.fault()
    joinedCheck(
      work.phase === 'prepared' || work.phase === 'applied' || work.phase === 'rollback-complete',
      'Route revision requires a live joined plan phase',
    )
    const phase = work.phase === 'prepared' ? 'before' : work.phase === 'applied' ? 'installed' : 'rollback-complete'
    joinedApply(capturedUniverseAssert, _self, [prepared, batch, phase])
    _self._p_assertJoinedNativeDispatch()
    const before = joinedApply(joinedDeref, work.before, []) as State | undefined,
      token = before && joinedApply(joinedWeakGet, _self._p_allocationTokens, [before])
    joinedCheck(
      token && typeof token === 'object' && token === expected,
      'Route revision is not the exact joined before-State token',
    )
  } catch (error) {
    _self._p_joinedFrame?.latch(error)
    throw error
  }
}

export function _m_matchesCapturedGroundBeforeRevision(_self: AuthorityRuntimeReferences, 
  allocations: AuthorityRuntimeReferenceCandidate,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  expected: object,
  observed: object,
): boolean {
  const frame = _self._p_joinedFrame
  if (!frame || _self._p_joinedPreparing || _self._p_joinedSupplierDepth !== 0) return false
  const work = joinedApply(joinedMapGet, _self._p_joinedUniverses, [frame.token]) as
      | JoinedCaptureUniverseWork
      | undefined,
    candidate = joinedApply(joinedMapGet, _self._p_pending, [frame.token]) as Candidate | undefined,
    binding = joinedApply(joinedWeakGet, joinedAllocationCandidates, [allocations]) as CandidateCapture | undefined
  if (
    !work ||
    work.phase !== 'applied' ||
    !candidate ||
    candidate.joinedToken !== work.token ||
    candidate.allocations !== allocations ||
    !binding ||
    joinedApply(joinedDeref, binding.owner, []) !== _self ||
    joinedApply(joinedDeref, binding.manager, []) !== manager ||
    joinedApply(joinedDeref, binding.registry, []) !== registry
  )
    return false
  try {
    if (frame.failed()) throw frame.fault()
    _self._p_assertJoinedNativeDispatch()
    const scope = joinedApply(joinedDeref, work.scope, []) as Scope | undefined,
      before = joinedApply(joinedDeref, work.before, []) as State | undefined,
      after = joinedApply(joinedDeref, work.after, []) as State | undefined,
      actual = joinedOwn(manager, 'entities'),
      slot = scope && joinedOwn(scope, 'manager'),
      oldToken = before && joinedApply(joinedWeakGet, _self._p_allocationTokens, [before]),
      currentToken = after && joinedApply(joinedWeakGet, _self._p_allocationTokens, [after])
    joinedCheck(
      scope &&
        before &&
        after &&
        _self._p_scope === scope &&
        _self._p_captureScopeManager === manager &&
        joinedApply(joinedDeref, work.manager, []) === manager &&
        joinedApply(joinedDeref, work.registry, []) === registry &&
        _self._p_state === after &&
        _self._p_epoch === work.epoch &&
        _self._p_spatialGeneration === work.spatialGeneration &&
        candidate.applied &&
        !candidate.published &&
        candidate.after === after &&
        candidate.before === before,
      'Ground journal joined Reference phase changed',
    )
    joinedCheck(
      joinedManagerRegistryIs(manager, registry) &&
        slot &&
        joinedHasOwn(slot, 'value') &&
        slot.value === manager &&
        before.registry === registry &&
        after.registry === registry &&
        _self._p_lastObjectIdReport === work.afterReport,
      'Ground journal joined native registry changed',
    )
    joinedCheck(
      oldToken &&
        typeof oldToken === 'object' &&
        oldToken === expected &&
        currentToken &&
        typeof currentToken === 'object' &&
        currentToken === observed,
      'Ground journal requires exact before and observed current revision tokens',
    )
    return true
  } catch (error) {
    frame.latch(error)
    throw error
  }
}

export function _m__p_joinedReview(_self: AuthorityRuntimeReferences, candidate: Candidate): AuthorityRuntimeReferenceCaptureSupplierReview | undefined {
  const frame = _self._p_joinedFrame,
    found = candidate.registrationToken
      ? (joinedApply(joinedMapGet, _self._p_registrationUniverses, [candidate.registrationToken]) as
          | RegisteredUniverseWork
          | undefined)
      : (joinedApply(joinedMapGet, _self._p_joinedUniverses, [candidate.joinedToken]) as
          | JoinedCaptureUniverseWork
          | undefined)
  if (!candidate.joinedToken && !candidate.registrationToken) return _self._p_joinedFrame?.review
  joinedCheck(
    found && frame?.token === found.token && _self._p_joinedSupplierDepth === 0,
    'joined candidate reader requires its fresh actual supplier scope',
  )
  const selected = _self._p_registrationFixedSelectedAllocationExecuting
  if (selected)
    joinedCheck(
      candidate === selected.candidate &&
        selected.context.kind === 'prepared' &&
        found === selected.context.work &&
        frame === selected.context.frame &&
        _self._p_state === selected.state &&
        candidate.before === selected.before &&
        candidate.after === selected.after &&
        candidate.universe === selected.universe &&
        candidate.registry === selected.registry,
      'fixed selected candidate reader changed its exact owned context',
    )
  else _self._p_assertJoinedNativeDispatch()
  return frame.review
}

export function _m__p_assertJoinedUnchanged(_self: AuthorityRuntimeReferences, before: State, after: State, captures: CaptureWork): void {
  joinedCheck(
    before.registry === after.registry &&
      sameJoinedSnapshot(before.snapshot, after.snapshot) &&
      joinedApply(joinedMapSize, before.entries, []) === joinedApply(joinedMapSize, after.entries, []),
    'joined universe changed allocation/activation history',
  )
  joinedApply(joinedMapEach, before.entries, [
    (entry: Entry, key: string) => {
      const next = joinedApply(joinedMapGet, after.entries, [key]) as Entry | undefined,
        source = joinedApply(joinedMapGet, captures.after.entries, [key]) as Entry | undefined
      joinedCheck(
        next && source && next.current === source.current && !!next.binding === !!entry.binding,
        'joined current-ID prefix or binding membership changed',
      )
      for (const name of [
        'key',
        'memberKey',
        'originKind',
        'originKey',
        'sourceRowKey',
        'mapId',
        'type',
        'typeId',
        'prototypeId',
        'active',
        'incarnation',
        'rawObjectId',
      ] as const)
        joinedCheck(next.row[name] === entry.row[name], 'joined allocation row changed')
      joinedCheck(
        next.row.handle.low === entry.row.handle.low && next.row.handle.high === entry.row.handle.high,
        'joined native handle changed',
      )
      if (entry.binding) {
        const a = entry.binding,
          b = next.binding!
        for (const name of [
          'entity',
          'base',
          'basePrototype',
          'prototype',
          'type',
          'prototypeId',
          'components',
          'id',
          'sourcePath',
          'structure',
        ] as const)
          joinedCheck(a[name] === b[name], 'joined allocation binding identity changed')
        joinedCheck(
          a.tokens.length === b.tokens.length && a.parts.length === b.parts.length,
          'joined component count changed',
        )
        for (let i = 0; i < a.tokens.length; i++)
          joinedCheck(a.tokens[i] === b.tokens[i], 'joined component token changed')
        for (let i = 0; i < a.parts.length; i++) {
          const x = a.parts[i]!,
            y = b.parts[i]!
          joinedCheck(
            x.name === y.name && x.value === y.value && x.prototype === y.prototype,
            'joined component part changed',
          )
        }
      }
    },
  ])
}

export function _m_prepareRegistrationUniverse(_self: AuthorityRuntimeReferences, 
  registry: ReadonlyMap<string, Entity>,
  universe: AuthorityReferenceUniverse,
  registration: StagedEntityRegistration,
  review: AuthorityRuntimeReferenceCaptureSupplierReview,
): PreparedRuntimeReferences {
  joinedCheck(
    !_self._p_registrationPreparing &&
      !_self._p_joinedPreparing &&
      !_self._p_joinedFrame &&
      joinedApply(joinedMapSize, _self._p_registrationUniverses, []) === 0 &&
      joinedApply(joinedMapSize, _self._p_joinedUniverses, []) === 0 &&
      !_self._p_captureCommit &&
      !_self._p_captureCommitPreparing &&
      joinedApply(joinedMapSize, _self._p_pending, []) === 0 &&
      !_self._p_objectIdBusy &&
      !_self._p_nativeLookupBusy,
    'registration universe requires its quiescent Reference owner',
  )
  _self._p_assertJoinedNativeDispatch()
  const scope = _self._p_scope!,
    manager = _self._p_captureScopeManager!,
    before = _self._p_state!,
    beforeRegistry = joinedValue(manager, 'entities') as ReadonlyMap<string, Entity>
  joinedCheck(
    before && before.registry === beforeRegistry && registry !== beforeRegistry,
    'allocating registration requires its actual new registry',
  )
  joinedCheck(
    readManagerNativeRegistrationPhase(manager, registration, registry) === 'prepared',
    'allocating registration is not prepared',
  )
  joinedCheck(
    !_self._p_registrationNativeMapContext && !_self._p_registrationNativeMapRead,
    'native Map registration preparation is nonreentrant',
  )
  _self._p_registrationPreparing = true
  const frame = AuthorityRuntimeReferences._p_joinedSupplierFrame(new JoinedWeakRef(_self), joinedFreeze({}), review)
  _self._p_joinedFrame = frame
  _self._p_registrationNativeMapContext = {
    nativeMapProtocol: false,
    kind: 'preparing',
    nonce: frame.token,
    frame,
    review,
    manager,
    registration,
    registry,
    beforeRegistry,
    before,
    epoch: _self._p_epoch,
    spatialGeneration: _self._p_spatialGeneration,
  }
  let prepared: PreparedRuntimeReferences | undefined
  try {
    const members = _self._p_members(universe, registry, frame.review),
      after = _self._p_build(before, registry, universe, members, before.snapshot.namespace, registration)
    joinedCheck(
      readManagerNativeRegistrationPhase(manager, registration, registry) === 'prepared' &&
        _self._p_state === before &&
        joinedValue(manager, 'entities') === beforeRegistry,
      'registration preparation changed its native owner',
    )
    prepared = _self._p_prepare(
      before,
      after,
      universe,
      registry,
      registration,
      false,
      undefined,
      undefined,
      false,
      true,
    )
    const binding = joinedApply(joinedWeakGet, joinedPreparedReferences, [prepared]) as
      | { owner: WeakRef<AuthorityRuntimeReferences>; token: object }
      | undefined
    joinedCheck(
      binding && joinedApply(joinedDeref, binding.owner, []) === _self,
      'actual allocating Reference receipt required',
    )
    const work: RegisteredUniverseWork = {
      token: binding.token,
      registration: new JoinedWeakRef(registration),
      scope: new JoinedWeakRef(scope),
      manager: new JoinedWeakRef(manager),
      beforeRegistry: new JoinedWeakRef(beforeRegistry),
      registry: new JoinedWeakRef(registry),
      before: new JoinedWeakRef(before),
      after: new JoinedWeakRef(after),
      phase: 'prepared',
      epoch: _self._p_epoch,
      spatialGeneration: _self._p_spatialGeneration,
      operating: false,
    }
    joinedApply(joinedMapSet, _self._p_registrationUniverses, [binding.token, work])
    if (frame.failed()) throw frame.fault()
    return prepared
  } catch (error) {
    // All pre-install cleanup is independent of the failed observer. The
    // actual registration owner still must unwind its physical allocation.
    if (prepared) {
      const binding = joinedApply(joinedWeakGet, joinedPreparedReferences, [prepared]) as
        | { token: object }
        | undefined
      if (binding) {
        const c = joinedApply(joinedMapGet, _self._p_pending, [binding.token]) as Candidate | undefined
        joinedApply(joinedMapDelete, _self._p_pending, [binding.token])
        joinedApply(joinedMapDelete, _self._p_registrationUniverses, [binding.token])
        if (c) joinedApply(joinedWeakDelete, joinedAllocationCandidates, [c.allocations])
      }
    }
    throw error
  } finally {
    _self._p_registrationNativeMapContext = null
    frame.close()
    _self._p_joinedFrame = null
    _self._p_registrationPreparing = false
  }
}

export function _m__p_registrationWork(_self: AuthorityRuntimeReferences, prepared: PreparedRuntimeReferences): RegisteredUniverseWork {
  const binding =
      prepared && typeof prepared === 'object'
        ? (joinedApply(joinedWeakGet, joinedPreparedReferences, [prepared]) as
            | { owner: WeakRef<AuthorityRuntimeReferences>; token: object }
            | undefined)
        : undefined,
    work =
      binding && joinedApply(joinedDeref, binding.owner, []) === _self
        ? (joinedApply(joinedMapGet, _self._p_registrationUniverses, [binding.token]) as
            | RegisteredUniverseWork
            | undefined)
        : undefined
  joinedCheck(work, 'foreign or expired allocating Reference universe')
  return work
}

export function _m__p_assertRegistrationUniverseState(_self: AuthorityRuntimeReferences, prepared: PreparedRuntimeReferences, registration: StagedEntityRegistration): void {
  try {
    const work = _self._p_registrationWork(prepared),
      scope = joinedApply(joinedDeref, work.scope, []) as Scope | undefined,
      manager = joinedApply(joinedDeref, work.manager, []) as Manager | undefined,
      registry = joinedApply(joinedDeref, work.registry, []) as ReadonlyMap<string, Entity> | undefined,
      beforeRegistry = joinedApply(joinedDeref, work.beforeRegistry, []) as ReadonlyMap<string, Entity> | undefined,
      state = joinedApply(
        joinedDeref,
        work.phase === 'applied' || work.phase === 'published' ? work.after : work.before,
        [],
      ) as State | undefined
    joinedCheck(
      scope &&
        manager &&
        registry &&
        beforeRegistry &&
        state &&
        joinedApply(joinedDeref, work.registration, []) === registration &&
        _self._p_scope === scope &&
        _self._p_captureScopeManager === manager &&
        _self._p_state === state &&
        _self._p_epoch === work.epoch &&
        _self._p_spatialGeneration === work.spatialGeneration,
      'allocating Reference native phase changed',
    )
    const phase = joinedRegistrationPhase(manager, registration, registry)
    joinedCheck(
      work.phase === 'prepared'
        ? phase === 'prepared' || phase === 'applied'
        : work.phase === 'applied'
          ? phase === 'applied' || phase === 'published'
          : work.phase === 'rollback-complete'
            ? phase === 'applied' || phase === 'finished'
            : phase === 'published',
      'Reference and physical registration phases differ',
    )
    joinedCheck(
      state.registry === (work.phase === 'applied' || work.phase === 'published' ? registry : beforeRegistry),
      'allocating Reference state registry changed',
    )
  } catch (error) {
    _self._p_joinedFrame?.latch(error)
    throw error
  }
}

export function _m_withRegistrationUniverse<T>(_self: AuthorityRuntimeReferences, 
  prepared: PreparedRuntimeReferences,
  review: AuthorityRuntimeReferenceCaptureSupplierReview,
  body: () => T,
): T {
  const work = _self._p_registrationWork(prepared),
    registration = joinedApply(joinedDeref, work.registration, []) as StagedEntityRegistration | undefined
  joinedCheck(
    registration &&
      !_self._p_registrationPreparing &&
      !_self._p_joinedPreparing &&
      !_self._p_joinedFrame &&
      _self._p_joinedSupplierDepth === 0,
    'foreign or reentrant allocating Reference operation',
  )
  joinedCheck(
    typeof body === 'function' && !joinedIsProxy(body) && !joinedIsAsync(body),
    'synchronous registration metadata operation required',
  )
  _self.assertRegistrationUniverse(prepared, registration)
  joinedCheck(
    !_self._p_registrationNativeMapContext && !_self._p_registrationNativeMapRead,
    'native Map registration operation is nonreentrant',
  )
  const frame = AuthorityRuntimeReferences._p_joinedSupplierFrame(new JoinedWeakRef(_self), work.token, review)
  _self._p_joinedFrame = frame
  const manager = joinedApply(joinedDeref, work.manager, []) as Manager,
    registry = joinedApply(joinedDeref, work.registry, []) as ReadonlyMap<string, Entity>,
    beforeRegistry = joinedApply(joinedDeref, work.beforeRegistry, []) as ReadonlyMap<string, Entity>
  _self._p_registrationNativeMapContext = {
    nativeMapProtocol: false,
    kind: 'prepared',
    frame,
    review,
    manager,
    registration,
    registry,
    beforeRegistry,
    prepared,
    work,
  }
  let value: T | undefined,
    bodyFailed = false,
    bodyFault: unknown
  const errors: unknown[] = [],
    append = (error: unknown) => {
      for (let i = 0; i < errors.length; i++) if (joinedSameValue(errors[i], error)) return
      joinedDefine(errors, errors.length, { __proto__: null, value: error, enumerable: true } as PropertyDescriptor)
    }
  try {
    value = body()
    if (joinedIsPromise(value)) {
      discardJoinedPromise(value)
      joinedCheck(false, 'registration operation must finish synchronously')
    }
  } catch (error) {
    bodyFailed = true
    bodyFault = error
  }
  if (frame.failed()) append(frame.fault())
  if (bodyFailed) append(bodyFault)
  try {
    _self.assertRegistrationUniverse(prepared, registration)
  } catch (error) {
    append(error)
  }
  _self._p_registrationNativeMapContext = null
  frame.close()
  _self._p_joinedFrame = null
  if (errors.length === 1) throw errors[0]
  if (errors.length) {
    let result = errors[0]
    for (let i = 1; i < errors.length; i++) result = joinedFaults(result, errors[i])
    throw result
  }
  return value as T
}

export function _m_assertRegistrationCandidateScope(_self: AuthorityRuntimeReferences, 
  allocations: AuthorityRuntimeReferenceCandidate,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  registration: StagedEntityRegistration,
): void {
  const frame = _self._p_joinedFrame
  try {
    _self._p_assertJoinedNativeDispatch()
    let work: RegisteredUniverseWork | undefined, candidate: Candidate | undefined
    joinedApply(joinedMapEach, _self._p_registrationUniverses, [
      (row: RegisteredUniverseWork) => {
        const c = joinedApply(joinedMapGet, _self._p_pending, [row.token]) as Candidate | undefined
        if (c?.allocations === allocations) {
          work = row
          candidate = c
        }
      },
    ])
    joinedCheck(
      work &&
        candidate &&
        frame?.token === work.token &&
        _self._p_joinedSupplierDepth === 0 &&
        !_self._p_registrationPreparing &&
        !_self._p_joinedPreparing &&
        !work.operating,
      'spatial reader requires the active actual allocating Reference candidate',
    )
    if (frame.failed()) throw frame.fault()
    joinedCheck(
      work.phase === 'prepared' &&
        candidate.registrationToken === work.token &&
        candidate.registration === registration &&
        candidate.registry === registry &&
        !candidate.applied &&
        _self._p_state === candidate.before &&
        _self._p_epoch === candidate.baselineEpoch &&
        _self._p_epoch === work.epoch &&
        _self._p_spatialGeneration === work.spatialGeneration,
      'spatial Reference candidate is not its exact prepared native phase',
    )
    joinedCheck(
      joinedApply(joinedDeref, work.manager, []) === manager &&
        _self._p_captureScopeManager === manager &&
        joinedApply(joinedDeref, work.registry, []) === registry &&
        joinedApply(joinedDeref, work.registration, []) === registration,
      'spatial Reference candidate belongs to another native tuple',
    )
    joinedCheck(
      readManagerNativeRegistrationPhase(manager, registration, registry) === 'prepared',
      'spatial Reference candidate requires its actual prepared Manager registration',
    )
  } catch (error) {
    frame?.latch(error)
    throw error
  }
}

export function _m_reviewRegistrationCurrentSupplier<T>(_self: AuthorityRuntimeReferences, prepared: PreparedRuntimeReferences, body: () => T): T {
  const work = _self._p_registrationWork(prepared),
    frame = _self._p_joinedFrame
  joinedCheck(
    frame?.token === work.token && !_self._p_registrationPreparing && !_self._p_joinedPreparing,
    'registration supplier has no active actual Reference operation',
  )
  joinedCheck(
    typeof body === 'function' && !joinedIsProxy(body) && !joinedIsAsync(body),
    'fresh synchronous registration supplier required',
  )
  if (frame.failed()) throw frame.fault()
  return frame.review(body)
}

export function _m__p_registrationOperation(_self: AuthorityRuntimeReferences, 
  work: RegisteredUniverseWork,
  operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'discard' | 'publish',
): void {
  const token = work.token,
    candidate = joinedApply(joinedMapGet, _self._p_pending, [token]) as Candidate | undefined
  if (operation === 'discard') {
    joinedCheck(
      !work.operating && !_self._p_joinedFrame && _self._p_joinedSupplierDepth === 0 && work.phase !== 'applied',
      'allocating Reference discard requires its independent completed boundary',
    )
    if (candidate) {
      if (candidate.planningRewinds)
        joinedApply(joinedSetEach, candidate.planningRewinds, [
          (row: ReferencePlanningRewind) => {
            if (
              row.phase !== 'rebased' &&
              row.phase !== 'disposed' &&
              row.phase !== 'rolled-back' &&
              row.phase !== 'published'
            )
              row.phase = 'discarded'
          },
        ])
      joinedApply(joinedMapDelete, _self._p_pending, [token])
      joinedApply(joinedWeakAdd, _self._p_retired, [token])
      joinedApply(joinedWeakDelete, joinedAllocationCandidates, [candidate.allocations])
    }
    joinedApply(joinedMapDelete, _self._p_registrationUniverses, [token])
    if (candidate && !candidate.applied && candidate.universe !== candidate.before.universe) {
      const dispose = joinedValue(candidate.universe, 'dispose')
      joinedCheck(typeof dispose === 'function', 'native registration universe disposer required')
      joinedApply(dispose, candidate.universe, [])
    }
    return
  }
  const frame = _self._p_joinedFrame
  joinedCheck(
    frame?.token === token && !work.operating && _self._p_joinedSupplierDepth === 0,
    'allocating Reference phase requires its fresh actual supplier scope',
  )
  if (frame.failed()) throw frame.fault()
  joinedCheck(candidate && candidate.registrationToken === token, 'allocating Reference candidate was retired')
  work.operating = true
  if (operation === 'preflight') candidate.preflighted = false
  try {
    _self._p_operationBody(token, operation)
  } catch (error) {
    frame.latch(error)
    throw error
  } finally {
    work.operating = false
    if (operation === 'apply' && candidate.applied) {
      work.after = new JoinedWeakRef(candidate.after)
      work.phase = 'applied'
    } else if (operation === 'rollback' && !joinedApply(joinedMapGet, _self._p_pending, [token]))
      work.phase = 'rollback-complete'
    else if (operation === 'publish' && candidate.published) work.phase = 'published'
    work.epoch = _self._p_epoch
    work.spatialGeneration = _self._p_spatialGeneration
  }
}

export function _m_prepareUniverse(_self: AuthorityRuntimeReferences, 
  registry: ReadonlyMap<string, Entity>,
  universe: AuthorityReferenceUniverse,
  registration?: StagedEntityRegistration,
  captures?: AuthorityRuntimeCaptureBatch,
): PreparedRuntimeReferences {
  check(
    !_self._p_captureCommit &&
      !_self._p_captureCommitPreparing &&
      !_self._p_joinedPreparing &&
      !_self._p_registrationPreparing &&
      joinedApply(joinedMapSize, _self._p_registrationUniverses, []) === 0 &&
      joinedApply(joinedMapSize, _self._p_joinedUniverses, []) === 0,
    'capture-only commit reserves the allocation table',
  )
  check(!_self._p_objectIdBusy && !_self._p_nativeLookupBusy, 'current-ID host is nonreentrant')
  const before = _self._p_current(),
    scope = _self._p_live()
  if (registration) scope.manager.assertStagedRegistration(registration)
  const members = _self._p_members(universe, registry)
  check(!registration || registration.entityRegistry === registry, 'foreign staged registry')
  const work = captures === undefined ? undefined : _self._p_captureWork(captures)
  return _self._p_prepare(
    before,
    _self._p_build(work?.after ?? before, registry, universe, members, before.snapshot.namespace, registration),
    universe,
    registry,
    registration,
    false,
    work,
    captures,
  )
}

export function _m__p_prepare(_self: AuthorityRuntimeReferences, 
  before: State,
  after: State,
  universe: AuthorityReferenceUniverse,
  registry: ReadonlyMap<string, Entity>,
  registration?: StagedEntityRegistration,
  strictMaps = false,
  captures?: CaptureWork,
  captureBatch?: AuthorityRuntimeCaptureBatch,
  joined = false,
  registered = false,
): PreparedRuntimeReferences {
  const native = joined || registered,
    token = native ? joinedFreeze({}) : {},
    owner = native ? new JoinedWeakRef(_self) : new WeakRef(_self),
    scope = _self._p_live(),
    allocations = AuthorityRuntimeReferences._p_allocationCandidate(owner, token, scope.manager, registry, native)
  const candidate: Candidate = {
    before,
    after,
    baselineEpoch: _self._p_epoch,
    registration,
    universe,
    registry,
    strictMaps,
    allocations,
    captures,
    captureBatch,
    ...(joined ? { joinedToken: token } : registered ? { registrationToken: token } : {}),
    applied: false,
    appliedEpoch: -1,
    preflighted: false,
    published: false,
  }
  if (native) joinedApply(joinedMapSet, _self._p_pending, [token, candidate])
  else _self._p_pending.set(token, candidate)
  return AuthorityRuntimeReferences._p_prepared(owner, token, allocations, native)
}

export function _m__p_joinedCandidateRead<T>(_self: AuthorityRuntimeReferences, token: object, body: () => T): T {
  const frame = _self._p_joinedFrame
  if (frame?.token === token) {
    if (frame.failed()) throw frame.fault()
    try {
      return body()
    } catch (error) {
      frame.latch(error)
      throw error
    }
  }
  return body()
}

export function _m__p_candidateState(_self: AuthorityRuntimeReferences, token: object, phase: AuthorityRuntimeReferenceCandidatePhase): Candidate {
  const retained = joinedApply(joinedMapGet, _self._p_pending, [token]) as Candidate | undefined
  if (retained?.joinedToken || retained?.registrationToken) _self._p_joinedReview(retained)
  const scope = _self._p_live(),
    c = retained?.joinedToken || retained?.registrationToken ? retained : _self._p_pending.get(token)
  check(c && (phase === 'before' || phase === 'installed'), 'expired allocation candidate or invalid phase')
  if (phase === 'before')
    check(
      !c.applied &&
        _self._p_state === c.before &&
        _self._p_epoch === c.baselineEpoch &&
        scope.manager.entities === c.before.registry,
      'allocation candidate was superseded',
    )
  else
    check(
      c.applied &&
        !c.published &&
        _self._p_state === c.after &&
        _self._p_epoch === c.appliedEpoch &&
        scope.manager.entities === c.registry,
      'allocation candidate is not installed',
    )
  _self._p_joinedReview(c)
  if (c.registration) {
    if (c.registrationToken)
      reviewManagerNativeRegistrationPreflight(scope.manager, c.registration, c.registry, _self._p_joinedFrame!.review)
    else if (_self._p_joinedFrame)
      callAuthorityReferenceSupplier<void>(_self._p_joinedFrame.review, scope.manager, 'assertStagedRegistration', [
        c.registration,
      ])
    else scope.manager.assertStagedRegistration(c.registration)
  }
  return c
}

export function _m__p_candidateMember(_self: AuthorityRuntimeReferences, 
  token: object,
  phase: AuthorityRuntimeReferenceCandidatePhase,
  actor: AuthorityEntity,
): AuthorityRuntimeReferenceCandidateRow | null {
  const c = _self._p_candidateState(token, phase),
    entry = c.after.actors.get(actor as unknown as Entity)
  if (!entry?.binding) return null
  const binding = entry.binding
  _self._p_checkBinding(binding, phase === 'installed')
  check(
    binding.entity === (actor as unknown) &&
      (_self._p_joinedFrame ? _self._p_joinedMapValue(c.registry, binding.id) : c.registry.get(binding.id)) ===
        binding.entity,
    'candidate allocation identity differs',
  )
  if (binding.lease)
    check(
      _self._p_joinedFrame
        ? callAuthorityReferenceSupplier<boolean>(_self._p_joinedFrame.review, binding.lease, 'isCurrent', [])
        : binding.lease.isCurrent(),
      'candidate allocation lease expired',
    )
  else {
    check(phase === 'before' && c.registration, 'candidate allocation lacks registered lifetime')
    c.registrationToken
      ? assertManagerNativeRegistrationEntity(_self._p_live().manager, c.registration, c.registry, binding.entity)
      : _self._p_live().manager.assertStagedEntityRegistration(binding.entity, c.registration)
  }
  return Object.freeze({
    row: Object.freeze({ ...entry.row, ...entry.current }),
    actor: binding.entity as unknown as AuthorityEntity,
  })
}
