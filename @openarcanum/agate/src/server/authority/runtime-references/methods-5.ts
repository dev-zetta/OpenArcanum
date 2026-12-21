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
  JoinedWeakRef,
  LIMIT,
  MODERN,
  PROFILE,
  SpatialWeakMap,
  allocationCandidates,
  check,
  data,
  discardJoinedPromise,
  handle,
  joinedApply,
  joinedCheck,
  joinedDataLookup,
  joinedDefine,
  joinedFaults,
  joinedFreeze,
  joinedIsMap,
  joinedIsPromise,
  joinedIsProxy,
  joinedManagerProxyMatches,
  joinedMapGet,
  joinedMapSize,
  joinedSameValue,
  joinedValue,
  joinedWeakDelete,
  joinedWeakGet,
  joinedWeakSet,
  modernId,
  namespace,
  nativeType,
  nonzero,
  positive,
  rawId,
  readAuthorityRuntimeReferenceCandidateSelectedMember,
  registrationNativeMapRequests,
  text,
  uint,
  type AuthorityRuntimeCurrentObjectState,
  type AuthorityRuntimeReferenceBoundLightSeedOperation,
  type AuthorityRuntimeReferenceCandidateRow,
  type AuthorityRuntimeReferenceRegistrationNativeMapRequest,
  type AuthorityRuntimeReferenceRow,
  type Candidate,
  type Entry,
  type PreparedRuntimeReferences,
  type RegistrationLightSeedPopulationRead,
  type Scope,
} from './support'
import {
  assertBoundLightSeedRow,
  planningPopulationDispose,
  registrationUniverseAssert,
} from '../AuthorityRuntimeReferences'

export function _m_prepareRestore(_self: AuthorityRuntimeReferences, 
  input: unknown,
  registry: ReadonlyMap<string, Entity>,
  universe: AuthorityReferenceUniverse,
  registration?: StagedEntityRegistration,
): PreparedRuntimeReferences {
  check(_self._p_birthPending.size === 0, 'pending projectile or blood References reserve restore')
  check(
    !_self._p_captureCommit &&
      !_self._p_captureCommitPreparing &&
      !_self._p_joinedPreparing &&
      joinedApply(joinedMapSize, _self._p_joinedUniverses, []) === 0,
    'capture-only commit reserves restore',
  )
  check(!_self._p_objectIdBusy && !_self._p_nativeLookupBusy, 'current-ID host is nonreentrant')
  const before = _self._p_current(),
    scope = _self._p_live()
  if (registration) scope.manager.assertStagedRegistration(registration)
  const d = data(input, [
    'format',
    'version',
    'profile',
    'codec',
    'identity',
    'namespace',
    'nextIncarnation',
    'pool',
    'rows',
    'cacheInsertions',
  ])
  check(
    d.format === 'openarcanum-authority-runtime-references' &&
      d.version === 2 &&
      d.profile === PROFILE &&
      d.codec === CODEC &&
      d.identity === _self.identity,
    'checkpoint identity differs',
  )
  const world = namespace(d.namespace)
  check(positive(d.nextIncarnation), 'invalid incarnation counter')
  check(
    Array.isArray(d.rows) &&
      !types.isProxy(d.rows) &&
      Object.getPrototypeOf(d.rows) === Array.prototype &&
      d.rows.length <= LIMIT &&
      Reflect.ownKeys(d.rows).length === d.rows.length + 1,
    'bounded dense checkpoint rows required',
  )
  let pool = OriginalObjectPool.fromSnapshot(d.pool as OriginalObjectPoolState, { maxSlots: LIMIT })
  const p = pool.snapshot()
  check(
    !nonzero(p.requestedHandle) &&
      new Set(p.freeIndices).size === p.freeIndices.length &&
      p.freeIndices.every(index => p.headers[index] === 0x50),
    'unsafe native requested/free-prefix state is outside modern registry admission',
  )
  const members = _self._p_members(universe, registry),
    byKey = new Map(
      members.map(member => [
        member.lineage.sourceRowKey ? `source:${member.lineage.sourceRowKey}` : `modern:${member.key}`,
        member,
      ]),
    ),
    entries = new Map<string, Entry>()
  for (let index = 0; index < d.rows.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(d.rows, String(index))
    check(descriptor && Object.hasOwn(descriptor, 'value'), 'own checkpoint row data required')
    const r = data(descriptor.value, [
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
      'handle',
      'rawObjectId',
      'currentObjectId',
      'currentIdOrigin',
      'temporaryId',
      'modified',
    ])
    const row: AuthorityRuntimeReferenceRow = Object.freeze({
      key: text(r.key),
      memberKey: r.memberKey === null ? null : text(r.memberKey),
      originKind: text(r.originKind),
      originKey: text(r.originKey),
      sourceRowKey: r.sourceRowKey === null ? null : text(r.sourceRowKey),
      mapId: text(r.mapId),
      type: text(r.type),
      typeId: r.typeId as number,
      prototypeId: r.prototypeId as number,
      active: r.active as boolean,
      incarnation: r.incarnation as number,
      handle: handle(r.handle),
      rawObjectId: rawId(r.rawObjectId),
      currentObjectId: rawId(r.currentObjectId),
      currentIdOrigin: r.currentIdOrigin as AuthorityRuntimeCurrentObjectState['currentIdOrigin'],
      temporaryId: r.temporaryId as number | null,
      modified: r.modified as 0 | 1,
    })
    check(
      !entries.has(row.key) &&
        scope.maps.has(row.mapId) &&
        typeof row.active === 'boolean' &&
        positive(row.incarnation) &&
        row.incarnation < d.nextIncarnation &&
        Number.isInteger(row.typeId) &&
        nativeType(row.type) === row.typeId &&
        uint(row.prototypeId) &&
        row.prototypeId > 0,
      'invalid checkpoint row identity',
    )
    _self._p_validateCurrentRow(row, world)
    const member = byKey.get(row.key)
    if (row.sourceRowKey) {
      check(scope.sourceRows && row.key === `source:${row.sourceRowKey}`, 'unreviewed source checkpoint row')
      const original = reviewOriginalRuntimeInitialRow(scope.sourceRows, row.sourceRowKey)
      check(
        row.rawObjectId === original.rawObjectId &&
          row.typeId === original.typeId &&
          row.prototypeId === original.prototypeId &&
          row.active,
        'source bytes/identity changed',
      )
      check(
        original.sourcePath === null
          ? member === undefined &&
              row.memberKey === null &&
              row.originKind === 'source-metadata' &&
              row.originKey === original.key &&
              row.mapId === original.mapId
          : !!member,
        'missing or forged selected/source metadata allocation',
      )
    } else
      check(
        MODERN.includes(row.originKind) &&
          row.key === `modern:${row.memberKey}` &&
          row.rawObjectId === modernId(world, row),
        'modern codec or lineage changed',
      )
    if (member) {
      check(
        row.memberKey === member.key &&
          row.originKind === member.lineage.kind &&
          row.originKey === member.lineage.key &&
          row.active === member.active,
        'saved activation/lineage differs from genuine roster',
      )
      const b = _self._p_binding(member, registry, registration)
      check(b.base.type === row.type && b.base.prototype === row.prototypeId, 'saved type/prototype changed')
      entries.set(row.key, { row, binding: b, current: _self._p_savedCurrent(row) })
      byKey.delete(row.key)
    } else {
      check(
        row.sourceRowKey !== null || (!row.active && HISTORICAL.includes(row.originKind)),
        'missing active execution row',
      )
      entries.set(row.key, { row, binding: null, current: _self._p_savedCurrent(row) })
    }
  }
  const historical = [...before.entries.values()].filter(
    entry => !entries.has(entry.row.key) && !byKey.has(entry.row.key),
  )
  for (const entry of historical)
    check(
      !entry.row.active && entry.row.sourceRowKey === null && HISTORICAL.includes(entry.row.originKind),
      'restore omitted an active/source allocation',
    )
  const appending = byKey.size > 0 || historical.length > 0,
    forbidden = appending ? new Set(before.handles.keys()) : undefined,
    next = { value: appending ? Math.max(d.nextIncarnation, before.snapshot.nextIncarnation) : d.nextIncarnation }
  if (appending) {
    // Saved rows/headers remain exact. Only omitted genuine future epochs
    // allocate above the current timeline, so repeated rewinds do not replay
    // a future handle or its modern permanent ID.
    pool = OriginalObjectPool.fromSnapshot(
      { ...p, nextGeneration: Math.max(p.nextGeneration, before.snapshot.pool.nextGeneration) },
      { maxSlots: LIMIT },
    )
  }
  for (const member of byKey.values()) {
    check(
      !member.active && HISTORICAL.includes(member.lineage.kind),
      'checkpoint omitted an active/source roster member',
    )
    const entry = _self._p_rowBinding(member, pool, world, next, undefined, registration, registry, forbidden)
    entries.set(entry.row.key, entry)
  }
  for (const entry of historical) {
    const base = { ...entry.row, incarnation: next.value++, handle: _self._p_allocate(pool, forbidden) }
    check(Number.isSafeInteger(next.value), 'registry incarnation bound exhausted')
    const rawObjectId = modernId(world, base),
      current = _self._p_initialCurrent(rawObjectId, null)
    entries.set(base.key, { row: Object.freeze({ ...base, rawObjectId, ...current }), binding: null, current })
  }
  for (const source of scope.sourceRows ? readOriginalRuntimeInitialRows(scope.sourceRows, scope.manager) : [])
    check(entries.has(`source:${source.key}`), 'checkpoint omitted source metadata')
  registration?.preflight()
  check(!registration || registration.entityRegistry === registry, 'foreign restore registration')
  return _self._p_prepare(
    before,
    _self._p_stateValue(
      pool,
      entries,
      registry,
      universe,
      world,
      next.value,
      _self._p_restoreInsertions(d.cacheInsertions, entries, pool, world),
    ),
    universe,
    registry,
    registration,
    true,
  )
}

export function _m_dispose(_self: AuthorityRuntimeReferences): void {
  check(_self._p_birthPending.size === 0, 'finish the actual projectile or blood Reference draft before disposal')
  if (!_self._p_scope) return
  check(
    !_self._p_objectIdBusy &&
      !_self._p_nativeLookupBusy &&
      !_self._p_captureCommitPreparing &&
      !_self._p_captureCommit?.reviewing &&
      !_self._p_joinedPreparing &&
      !_self._p_registrationPreparing &&
      !_self._p_joinedFrame &&
      joinedApply(joinedMapSize, _self._p_registrationUniverses, []) === 0 &&
      joinedApply(joinedMapSize, _self._p_joinedUniverses, []) === 0,
    'reference operation is in progress',
  )
  _self._p_spatialGeneration++
  _self._p_spatialViews = new SpatialWeakMap()
  for (const cap of _self._p_planningOpen) planningPopulationDispose.call(_self, cap)
  const universes = new Set<AuthorityReferenceUniverse>()
  if (_self._p_state) universes.add(_self._p_state.universe)
  for (const candidate of _self._p_pending.values()) {
    universes.add(candidate.before.universe)
    universes.add(candidate.universe)
    allocationCandidates.delete(candidate.allocations)
  }
  if (_self._p_joinedScopeRaw) {
    disposeAuthorityRawPlanningData(_self._p_joinedScopeRaw)
    _self._p_joinedScopeRaw = null
  }
  _self._p_pending.clear()
  _self._p_retired = new WeakSet()
  _self._p_captureBatches = new WeakMap()
  _self._p_captureCommit = null
  _self._p_captureScopeManager = null
  _self._p_captureCommits.clear()
  _self._p_populationReviews = new WeakMap()
  _self._p_allocationRowProjections = new WeakMap()
  _self._p_state = null
  _self._p_scope = null
  _self._p_lastObjectIdReport = null
  _self._p_lastLookupReport = null
  _self._p_epoch++
  for (const universe of universes) universe.dispose()
}

export function _m__p_lightSeedPopulationScope(_self: AuthorityRuntimeReferences, 
  read: RegistrationLightSeedPopulationRead,
): AuthorityObjectLightSeedPopulationOperationMetadata {
  const context = _self._p_registrationNativeMapContext,
    frame = _self._p_joinedFrame,
    scope = _self._p_scope,
    c = read.candidate
  joinedCheck(
    read.operation &&
      read.scope &&
      read.state &&
      c &&
      context === read.context &&
      context.kind === 'prepared' &&
      frame === context.frame &&
      scope === read.scope &&
      _self._p_state === read.state &&
      _self._p_epoch === read.epoch &&
      _self._p_spatialGeneration === read.spatialGeneration,
    'light seed population Reference scope changed',
  )
  joinedCheck(
    _self._p_joinedSupplierDepth === 0 &&
      !_self._p_registrationPreparing &&
      !_self._p_joinedPreparing &&
      joinedManagerProxyMatches(joinedIsProxy),
    'light seed population is outside its native registration frame',
  )
  const info = lightPopulationMetadata(read.operation)
  joinedCheck(
    info.active &&
      info.references === _self &&
      info.manager === context.manager &&
      info.registry === context.registry &&
      info.registration === context.registration &&
      info.allocations === c.allocations &&
      info.phase === read.phase,
    'light seed population owner tuple changed',
  )
  joinedCheck(
    joinedApply(joinedMapGet, _self._p_pending, [context.work.token]) === c &&
      c.registrationToken === context.work.token &&
      c.registration === context.registration &&
      c.registry === context.registry &&
      !c.published,
    'light seed population lost its actual candidate',
  )
  joinedCheck(joinedValue(scope, 'manager') === context.manager, 'light seed population Scope manager changed')
  if (read.phase === 'before')
    joinedCheck(
      !c.applied &&
        context.work.phase === 'prepared' &&
        _self._p_state === c.before &&
        _self._p_epoch === c.baselineEpoch &&
        joinedValue(context.manager, 'entities') === context.beforeRegistry,
      'light seed before phase changed',
    )
  else
    joinedCheck(
      c.applied &&
        context.work.phase === 'applied' &&
        _self._p_state === c.after &&
        _self._p_epoch === c.appliedEpoch &&
        joinedValue(context.manager, 'entities') === context.registry,
      'light seed installed phase changed',
    )
  return info
}

export function _m__p_lightSeedNoOtherPermissions(_self: AuthorityRuntimeReferences): void {
  joinedCheck(
    !_self._p_registrationInstallBindingsExecuting &&
      !_self._p_registrationFixedInstalledBindingExecuting &&
      !_self._p_registrationFixedRollbackBindingExecuting &&
      !_self._p_registrationFixedBindingExecuting &&
      !_self._p_registrationFixedCurrentBindingExecuting &&
      !_self._p_registrationFixedCurrentAllocationExecuting &&
      !_self._p_registrationFixedSelectedAllocationExecuting &&
      !_self._p_registrationFixedCurrentRevisionExecuting,
    'light seed operation cannot inherit another native permission',
  )
}

export function _m__p_lightSeedClearPermissions(_self: AuthorityRuntimeReferences, read: RegistrationLightSeedPopulationRead): void {
  read.rowEnabled = false
  read.revision = null
  _self._p_registrationInstallBindingsExecuting = null
  _self._p_registrationFixedInstalledBindingExecuting = null
  _self._p_registrationFixedRollbackBindingExecuting = null
  _self._p_registrationFixedBindingExecuting = null
  _self._p_registrationFixedCurrentBindingExecuting = null
  _self._p_registrationFixedCurrentAllocationExecuting = null
  _self._p_registrationFixedSelectedAllocationExecuting = null
  _self._p_registrationFixedCurrentRevisionExecuting = null
}

export function _m__p_lightSeedPost(_self: AuthorityRuntimeReferences, read: RegistrationLightSeedPopulationRead, failed: boolean, fault: unknown): void {
  const errors: unknown[] = [],
    append = (error: unknown) => {
      for (let i = 0; i < errors.length; i++) if (joinedSameValue(errors[i], error)) return
      joinedDefine(errors, errors.length, { __proto__: null, value: error, enumerable: true } as PropertyDescriptor)
    }
  if (read.context.frame.failed()) append(read.context.frame.fault())
  if (failed) append(fault)
  // Owner metadata remains independently readable after a failed row.
  try {
    _self._p_lightSeedPopulationScope(read)
  } catch (error) {
    append(error)
  }
  try {
    _self._p_assertJoinedNativeDispatch()
  } catch (error) {
    append(error)
  }
  try {
    joinedApply(registrationUniverseAssert, _self, [read.context.prepared, read.context.registration])
  } catch (error) {
    append(error)
  }
  if (errors.length) {
    let error = errors[0]
    for (let i = 1; i < errors.length; i++) error = joinedFaults(error, errors[i])
    read.context.frame.latch(error)
    throw error
  }
}

export function _m_readLightSeedPopulation(_self: AuthorityRuntimeReferences, operation: AuthorityObjectLightSeedPopulationOperation): void {
  const context = _self._p_registrationNativeMapContext,
    scope = _self._p_scope,
    state = _self._p_state
  if (context?.frame.failed()) throw context.frame.fault()
  // Startup/restore/custom providers retain the original loop. Nothing in
  // this route grants a row permission or changes an ordinary reader result.
  if (!context || context.kind !== 'prepared' || !scope || !state || _self._p_joinedSupplierDepth !== 0) {
    lightPopulationPerform(operation, false)
    return
  }
  joinedCheck(!_self._p_lightSeedPopulationRead, 'light seed population is nonreentrant')
  _self._p_lightSeedNoOtherPermissions()
  const c = joinedApply(joinedMapGet, _self._p_pending, [context.work.token]) as Candidate | undefined,
    info = lightPopulationMetadata(operation)
  if (
    !c ||
    !lightPopulationNative(operation) ||
    info.references !== _self ||
    info.manager !== context.manager ||
    info.registry !== context.registry ||
    info.allocations !== c.allocations ||
    info.registration !== context.registration
  ) {
    lightPopulationPerform(operation, false)
    return
  }
  const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce = joinedFreeze({}),
    read: RegistrationLightSeedPopulationRead = {
      kind: 'light-seed-population-run',
      request,
      nonce,
      context,
      operation,
      candidate: c,
      scope,
      state,
      epoch: _self._p_epoch,
      spatialGeneration: _self._p_spatialGeneration,
      phase: info.phase,
      row: null,
      rowEnabled: false,
      revision: null,
      tail: null,
      tailBodyExecuting: false,
      ordinaryNonce: null,
      ordinaryKind: null,
      ordinaryCalled: false,
      native: false,
      executed: false,
      duplicate: false,
      value: undefined,
    }
  _self._p_lightSeedPopulationRead = read
  try {
    joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(_self), nonce }])
    let failed = false,
      fault: unknown
    try {
      const fallback = AuthorityRuntimeReferences._p_lightSeedLoopFallback(new JoinedWeakRef(_self), request, nonce),
        result = joinedApply(context.review, undefined, [fallback, request])
      if (context.frame.failed()) throw context.frame.fault()
      joinedCheck(read.executed && !read.duplicate, 'light seed population must execute exactly once')
      if (joinedIsPromise(result)) {
        discardJoinedPromise(result)
        joinedCheck(false, 'light seed population returned a Promise')
      }
    } catch (error) {
      failed = true
      fault = error
      context.frame.latch(error)
    }
    _self._p_lightSeedPost(read, failed, fault)
  } finally {
    _self._p_lightSeedClearPermissions(read)
    read.operation = null
    read.candidate = null
    read.scope = null
    read.state = null
    read.row = null
    read.tail = null
    read.value = undefined
    _self._p_lightSeedPopulationRead = null
    joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
  }
}

export function _m__p_performLightSeedOrdinaryBody(_self: AuthorityRuntimeReferences, operation: AuthorityRuntimeReferenceBoundLightSeedOperation, nonce: object): void {
  const read = _self._p_lightSeedPopulationRead
  try {
    if (read?.operation === operation && read.context.frame.failed()) throw read.context.frame.fault()
    joinedCheck(
      read &&
        read.operation === operation &&
        read.native &&
        read.executed &&
        read.ordinaryNonce === nonce &&
        !read.ordinaryCalled &&
        _self._p_joinedFrame === read.context.frame &&
        (read.ordinaryKind === 'row' ? _self._p_joinedSupplierDepth === 0 : _self._p_joinedSupplierDepth > 0) &&
        !read.rowEnabled &&
        !read.revision,
      'ordinary light seed body is absent or consumed',
    )
    _self._p_lightSeedNoOtherPermissions()
    read.ordinaryCalled = true
    if (read.ordinaryKind === 'row') {
      joinedCheck(!read.row && !read.tail, 'ordinary light seed row inherited native operands')
      _self._p_lightSeedPost(read, false, undefined)
      lightPopulationOriginalRow(operation)
      return
    }
    joinedCheck(
      read.ordinaryKind === 'tail' && read.row && read.tail,
      'ordinary light seed tail lost its actual operands',
    )
    read.tailBodyExecuting = true
    try {
      seedPerformTail(read.tail)
    } finally {
      read.tailBodyExecuting = false
    }
  } catch (error) {
    if (read?.operation === operation && read.ordinaryNonce === nonce) read.context.frame.latch(error)
    throw error
  }
}

export function _m__p_performLightSeedPopulation(_self: AuthorityRuntimeReferences, read: RegistrationLightSeedPopulationRead, native: boolean): void {
  joinedCheck(read.operation && !read.executed && !read.duplicate, 'light seed population is already consumed')
  _self._p_lightSeedPopulationScope(read)
  _self._p_lightSeedNoOtherPermissions()
  if (native)
    joinedCheck(lightPopulationNative(read.operation), 'light seed population iterator/owner admission changed')
  read.executed = true
  read.native = native
  try {
    lightPopulationPerform(read.operation, native)
  } catch (error) {
    read.context.frame.latch(error)
    throw error
  } finally {
    read.native = false
    _self._p_lightSeedClearPermissions(read)
  }
}

export function _m__p_boundLightSeed(_self: AuthorityRuntimeReferences, 
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  row?: AuthorityObjectLightSeedNativeRow,
): { read: RegistrationLightSeedPopulationRead; info: AuthorityObjectLightSeedPopulationOperationMetadata } {
  const read = _self._p_lightSeedPopulationRead
  joinedCheck(
    read && read.operation === operation && read.executed && read.native && (!row || read.row === row),
    'light seed row is foreign or expired',
  )
  if (read.context.frame.failed()) throw read.context.frame.fault()
  const info = _self._p_lightSeedPopulationScope(read)
  joinedCheck(
    info.looping && info.currentRow && info.seed && info.input,
    'light seed row has no actual private population cursor',
  )
  return { read, info }
}

export function _m_assertBoundLightSeedRow(_self: AuthorityRuntimeReferences, 
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  row: AuthorityObjectLightSeedNativeRow,
): void {
  const { read, info } = _self._p_boundLightSeed(operation, row),
    source = seedRowMetadata(row)
  joinedCheck(
    source.seed === info.seed &&
      source.input === info.input &&
      source.actor === info.input!.actor &&
      source.manager === info.manager &&
      source.references === _self &&
      source.registry === info.registry &&
      source.allocations === info.allocations &&
      source.registration === info.registration &&
      source.phase === info.phase &&
      !source.failed,
    'light seed Source row belongs to another private population',
  )
  const state = read.state!,
    entry = joinedApply(joinedMapGet, read.candidate!.after.actors, [source.actor]) as Entry | undefined
  joinedCheck(
    entry &&
      joinedValue(entry.row, 'key') === source.key &&
      joinedValue(entry.row, 'incarnation') === source.incarnation,
    'light seed Source key/incarnation changed',
  )
  joinedCheck(
    joinedIsMap(source.maps) && !joinedIsProxy(source.maps) && joinedDataLookup(source.maps, 'get') === joinedMapGet,
    'light seed maps require native DATA dispatch',
  )
  const mapRows = joinedValue(read.scope!, 'mapRows'),
    count = callbackFreeMetadataArray(mapRows)
  joinedCheck(
    count !== null && joinedApply(joinedMapSize, source.maps, []) === count,
    'light seed map count differs from Reference world',
  )
  for (let i = 0; i < count; i++) {
    const pair = joinedValue(mapRows, '' + i),
      id = joinedValue(pair, '0'),
      map = joinedValue(pair, '1')
    joinedCheck(joinedApply(joinedMapGet, source.maps, [id]) === map, 'light seed maps differ from Reference world')
  }
  joinedCheck(state === _self._p_state, 'light seed current state changed')
}

export function _m_reviewBoundLightSeedPopulationRow(_self: AuthorityRuntimeReferences, operation: AuthorityRuntimeReferenceBoundLightSeedOperation): void {
  const { read, info } = _self._p_boundLightSeed(operation)
  _self._p_lightSeedNoOtherPermissions()
  joinedCheck(!read.row && !read.rowEnabled && !read.tail, 'light seed rows cannot overlap')
  const row = seedPrepareRow(info.seed!, info.input!)
  if (!row) {
    let failed = false,
      fault: unknown
    _self._p_lightSeedClearPermissions(read)
    const nonce = joinedFreeze({})
    read.ordinaryNonce = nonce
    read.ordinaryKind = 'row'
    read.ordinaryCalled = false
    // The original selected-candidate reader requires a top-level entry.
    // Keep that depth and independently validate before observer/body/after.
    try {
      _self._p_lightSeedPost(read, false, undefined)
      const result = joinedApply(read.context.review, undefined, [
        AuthorityRuntimeReferences._p_lightSeedOrdinaryBody(new JoinedWeakRef(_self), operation, nonce),
      ])
      if (joinedIsPromise(result)) {
        discardJoinedPromise(result)
        joinedCheck(false, 'ordinary light seed row returned a Promise')
      }
      joinedCheck(read.ordinaryCalled, 'ordinary light seed row was omitted')
    } catch (error) {
      failed = true
      fault = error
      read.context.frame.latch(error)
    } finally {
      read.ordinaryNonce = null
      read.ordinaryKind = null
    }
    _self._p_lightSeedPost(read, failed, fault)
    return
  }
  read.row = row
  try {
    _self.assertBoundLightSeedRow(operation, row)
    const selection = _self._p_fixedCurrentRevisionSelection()
    joinedCheck(selection, 'light seed revision dispatch is unsupported')
    read.revision = {
      ...selection,
      kind: 'fixed-current-revision',
      context: read.context,
      request: joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
      nonce: joinedFreeze({}),
      executed: false,
      duplicate: false,
      value: undefined,
    }
    read.rowEnabled = true
    seedPerformRow(row, operation)
    const source = seedRowMetadata(row)
    joinedCheck(source.performed && !source.active && !source.failed, 'light seed original reader did not finish')
  } catch (error) {
    read.context.frame.latch(error)
    throw error
  } finally {
    _self._p_lightSeedClearPermissions(read)
    read.row = null
    seedDisposeRow(row)
  }
}

export function _m__p_readBoundLightSeedRevision(_self: AuthorityRuntimeReferences): object {
  const read = _self._p_lightSeedPopulationRead
  joinedCheck(
    read && read.operation && read.row && read.rowEnabled && read.revision,
    'light seed revision has no bound row',
  )
  _self.assertBoundLightSeedRow(read.operation, read.row)
  const source = seedRowMetadata(read.row),
    view = read.revision
  joinedCheck(
    source.active &&
      source.performed &&
      source.enabled &&
      view.state === _self._p_state &&
      view.scope === _self._p_scope &&
      view.registry === joinedValue(read.context.manager, 'entities') &&
      view.tokens === _self._p_allocationTokens &&
      joinedDataLookup(view.tokens, 'get') === joinedWeakGet &&
      joinedDataLookup(view.tokens, 'set') === joinedWeakSet,
    'light seed original revision inputs changed',
  )
  _self._p_lightSeedNoOtherPermissions()
  _self._p_registrationFixedCurrentRevisionExecuting = view
  try {
    return _self._p_allocationRevisionBody()
  } catch (error) {
    read.context.frame.latch(error)
    throw error
  } finally {
    _self._p_registrationFixedCurrentRevisionExecuting = null
  }
}

export function _m_readBoundLightSeedSelectedRow(_self: AuthorityRuntimeReferences, 
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  row: AuthorityObjectLightSeedNativeRow,
): AuthorityRuntimeReferenceCandidateRow | null {
  const read = _self._p_lightSeedPopulationRead
  joinedCheck(read, 'light seed selected row is absent')
  _self._p_lightSeedClearPermissions(read)
  _self.assertBoundLightSeedRow(operation, row)
  const source = seedRowMetadata(row)
  joinedCheck(
    source.active && !source.enabled && source.performed,
    'light seed Source permission was not suspended before selected read',
  )
  let failed = false,
    fault: unknown,
    result: AuthorityRuntimeReferenceCandidateRow | null = null
  try {
    result = readAuthorityRuntimeReferenceCandidateSelectedMember(
      source.allocations,
      _self,
      source.manager,
      source.registry,
      source.actor,
      source.phase,
      source.registration,
    )
  } catch (error) {
    failed = true
    fault = error
    read.context.frame.latch(error)
  }
  _self._p_lightSeedPost(read, failed, fault)
  joinedCheck(seedSelectedData(row, result), 'light seed selected output has unsupported metadata')
  _self.assertBoundLightSeedRow(operation, row)
  const selection = _self._p_fixedCurrentRevisionSelection()
  joinedCheck(selection, 'light seed revision continuation changed')
  read.revision = {
    ...selection,
    kind: 'fixed-current-revision',
    context: read.context,
    request: joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: joinedFreeze({}),
    executed: false,
    duplicate: false,
    value: undefined,
  }
  read.rowEnabled = true
  return result
}

export function _m_assertBoundLightSeedFactsTail(_self: AuthorityRuntimeReferences, 
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  row: AuthorityObjectLightSeedNativeRow,
  tail: AuthorityObjectLightSeedFactsTail,
): void {
  const read = _self._p_lightSeedPopulationRead
  if (read?.context.frame.failed()) throw read.context.frame.fault()
  joinedCheck(
    read &&
      read.operation === operation &&
      read.row === row &&
      read.tail === tail &&
      read.tailBodyExecuting &&
      _self._p_joinedSupplierDepth > 0 &&
      !read.rowEnabled &&
      !read.revision,
    'light seed facts tail is outside its ordinary body',
  )
  _self._p_lightSeedNoOtherPermissions()
  const meta = seedTailMetadata(tail)
  joinedCheck(
    meta.active && meta.row === row && meta.operation === operation,
    'light seed facts tail belongs to another row',
  )
}

export function _m_reviewBoundLightSeedFactsTail(_self: AuthorityRuntimeReferences, 
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  row: AuthorityObjectLightSeedNativeRow,
  tail: AuthorityObjectLightSeedFactsTail,
): void {
  const read = _self._p_lightSeedPopulationRead
  joinedCheck(read, 'light seed facts tail is absent')
  _self._p_lightSeedClearPermissions(read)
  _self.assertBoundLightSeedRow(operation, row)
  const source = seedRowMetadata(row),
    meta = seedTailMetadata(tail)
  joinedCheck(
    source.active &&
      source.performed &&
      !source.enabled &&
      meta.active &&
      !meta.called &&
      meta.row === row &&
      meta.operation === operation &&
      !read.tail,
    'light seed facts tail suspension changed',
  )
  read.tail = tail
  let failed = false,
    fault: unknown
  const nonce = joinedFreeze({})
  read.ordinaryNonce = nonce
  read.ordinaryKind = 'tail'
  read.ordinaryCalled = false
  try {
    try {
      const result = read.context.frame.reviewSuspended(
        AuthorityRuntimeReferences._p_lightSeedOrdinaryBody(new JoinedWeakRef(_self), operation, nonce),
      )
      if (joinedIsPromise(result)) {
        discardJoinedPromise(result)
        joinedCheck(false, 'light seed facts tail returned a Promise')
      }
      joinedCheck(read.ordinaryCalled && seedTailMetadata(tail).called, 'light seed facts tail was omitted')
    } catch (error) {
      failed = true
      fault = error
      read.context.frame.latch(error)
    } finally {
      read.ordinaryNonce = null
      read.ordinaryKind = null
    }
    _self._p_lightSeedPost(read, failed, fault)
    _self.assertBoundLightSeedRow(operation, row)
    const selection = _self._p_fixedCurrentRevisionSelection()
    joinedCheck(selection, 'light seed revision after tail changed')
    read.revision = {
      ...selection,
      kind: 'fixed-current-revision',
      context: read.context,
      request: joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
      nonce: joinedFreeze({}),
      executed: false,
      duplicate: false,
      value: undefined,
    }
    read.rowEnabled = true
  } finally {
    read.tailBodyExecuting = false
    read.tail = null
  }
}
