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
  JoinedWeakRef,
  allocationCandidates,
  check,
  discardJoinedPromise,
  joinedAllocationCandidates,
  joinedApply,
  joinedArrayValues,
  joinedCheck,
  joinedCurrentSpreadImage,
  joinedDataLookup,
  joinedFaults,
  joinedFixedIteratorDispatch,
  joinedFreeze,
  joinedIsMap,
  joinedIsPromise,
  joinedIsProxy,
  joinedIterator,
  joinedManagerProxyMatches,
  joinedMapDelete,
  joinedMapEntries,
  joinedMapGet,
  joinedMapSet,
  joinedMapValues,
  joinedRegistryBrand,
  joinedRegistryDispatch,
  joinedSelectedLeaseMetadata,
  joinedSetEach,
  joinedValue,
  joinedWeakAdd,
  joinedWeakDelete,
  joinedWeakSet,
  registrationNativeMapRequests,
  selectedRegistrationLifetime,
  type AuthorityRuntimeReferenceCandidatePhase,
  type AuthorityRuntimeReferenceCandidateRow,
  type AuthorityRuntimeReferenceRegistrationNativeMapRequest,
  type Binding,
  type Candidate,
  type Entry,
  type JoinedCaptureUniverseWork,
  type ReferencePlanningRewind,
  type RegisteredUniverseWork,
  type RegistrationFixedBindingRun,
  type RegistrationFixedInstalledBindingRun,
  type RegistrationFixedRollbackBindingRun,
  type RegistrationFixedSelectedAllocation,
  type RegistrationInstallBindingsRun,
  type Scope,
  type SelectedAllocationSelection,
  type State,
} from './support'
import {
  registrationUniverseAssert,
} from '../AuthorityRuntimeReferences'

export function _m__p_fixedSelectedAllocationSelection(_self: AuthorityRuntimeReferences, 
  token: object,
  phase: AuthorityRuntimeReferenceCandidatePhase,
  actor: AuthorityEntity,
  registration?: StagedEntityRegistration,
): SelectedAllocationSelection | null {
  if (!joinedManagerProxyMatches(joinedIsProxy)) return null
  try {
    const context = _self._p_registrationNativeMapContext,
      frame = _self._p_joinedFrame,
      scope = _self._p_scope,
      state = _self._p_state
    if (
      !context ||
      context.kind !== 'prepared' ||
      !frame ||
      frame !== context.frame ||
      frame.failed() ||
      !scope ||
      !state ||
      _self._p_joinedSupplierDepth !== 0 ||
      _self._p_registrationPreparing ||
      _self._p_joinedPreparing ||
      _self._p_registrationFixedBindingExecuting ||
      _self._p_registrationFixedCurrentBindingExecuting ||
      _self._p_registrationFixedCurrentAllocationExecuting ||
      _self._p_registrationFixedSelectedAllocationExecuting
    )
      return null
    if (
      (phase !== 'before' && phase !== 'installed') ||
      token !== frame.token ||
      registration !== context.registration ||
      !actor ||
      typeof actor !== 'object' ||
      joinedIsProxy(actor) ||
      !joinedFixedIteratorDispatch()
    )
      return null
    _self._p_assertJoinedNativeDispatch()
    if (
      _self._p_registrationWork(context.prepared) !== context.work ||
      joinedApply(joinedMapGet, _self._p_registrationUniverses, [token]) !== context.work
    )
      return null
    joinedApply(registrationUniverseAssert, _self, [context.prepared, context.registration])
    const candidate = joinedApply(joinedMapGet, _self._p_pending, [token]) as Candidate | undefined
    if (
      !candidate ||
      joinedDataLookup(candidate, 'joinedToken') !== undefined ||
      joinedValue(candidate, 'registrationToken') !== token ||
      joinedValue(candidate, 'registration') !== registration ||
      joinedValue(candidate, 'registry') !== context.registry
    )
      return null
    const before = joinedValue(candidate, 'before') as State,
      after = joinedValue(candidate, 'after') as State,
      registry = joinedValue(candidate, 'registry') as ReadonlyMap<string, Entity>,
      universe = joinedValue(candidate, 'universe') as AuthorityReferenceUniverse,
      manager = joinedValue(scope, 'manager') as Manager,
      history = joinedValue(scope, 'sourceHistory'),
      sourceRows = joinedValue(scope, 'sourceRows'),
      applied = joinedValue(candidate, 'applied'),
      published = joinedValue(candidate, 'published'),
      managerRegistry = joinedValue(manager, 'entities'),
      managerPhase = readManagerNativeRegistrationPhase(manager, registration, registry)
    if (
      manager !== context.manager ||
      history ||
      !sourceRows ||
      typeof applied !== 'boolean' ||
      typeof published !== 'boolean'
    )
      return null
    if (phase === 'before') {
      if (
        applied ||
        state !== before ||
        _self._p_epoch !== joinedValue(candidate, 'baselineEpoch') ||
        managerRegistry !== joinedValue(before, 'registry') ||
        managerPhase !== 'prepared'
      )
        return null
    } else if (
      !applied ||
      published ||
      state !== after ||
      _self._p_epoch !== joinedValue(candidate, 'appliedEpoch') ||
      managerRegistry !== registry ||
      (managerPhase !== 'applied' && managerPhase !== 'published')
    )
      return null
    const actors = joinedValue(after, 'actors')
    if (
      !joinedIsMap(actors) ||
      joinedIsProxy(actors) ||
      joinedDataLookup(actors, 'get') !== joinedMapGet ||
      !joinedRegistryBrand(registry) ||
      joinedIsProxy(registry) ||
      !joinedRegistryDispatch(registry)
    )
      return null
    const entry = joinedApply(joinedMapGet, actors, [actor]) as Entry | undefined
    if (!entry || typeof entry !== 'object' || joinedIsProxy(entry)) return null
    const binding = joinedValue(entry, 'binding') as Binding | null
    if (!binding || joinedValue(binding, 'entity') !== actor) return null
    const structure = joinedValue(binding, 'structure') as AuthorityFixedAllocationStructure | null,
      member = joinedValue(binding, 'member') as AuthorityReferenceUniverseMember,
      lease = joinedValue(binding, 'lease') as EntityAllocationLease | null,
      row = joinedValue(entry, 'row'),
      source = joinedValue(row, 'sourceRowKey'),
      lineage = joinedValue(member, 'lineage')
    if (
      !structure ||
      !lease ||
      typeof source !== 'string' ||
      joinedValue(lineage, 'kind') !== 'initial-source' ||
      joinedValue(lineage, 'sourceRowKey') !== source ||
      joinedValue(member, 'entity') !== actor ||
      joinedValue(member, 'key') !== joinedValue(row, 'memberKey')
    )
      return null
    if (
      registryMapGet(registry, joinedValue(binding, 'id')) !== actor ||
      !joinedCurrentSpreadImage(row, joinedValue(entry, 'current'))
    )
      return null
    return isOriginalRuntimeInitialRowsMetadataCallbackFree(sourceRows, manager) &&
      isFixedAllocationStructureIdentityCallbackFree(structure, manager, actor as unknown as Entity) &&
      joinedSelectedLeaseMetadata(manager, actor as unknown as Entity, lease) &&
      isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree(member, universe, manager, registry, frame.review)
      ? { candidate, before, after, state, scope, entry, binding, registry, universe, actor, registration, lease }
      : null
  } catch {
    return null
  }
}

export function _m__p_fixedSelectedAllocationLease(_self: AuthorityRuntimeReferences, binding: Binding): boolean {
  const read = _self._p_registrationFixedSelectedAllocationExecuting,
    lease = binding.lease
  joinedCheck(
    read &&
      read.binding === binding &&
      read.entry &&
      read.candidate &&
      read.candidate.after === read.after &&
      read.entry.binding === binding &&
      read.state === _self._p_state &&
      lease &&
      lease === read.lease,
    'fixed selected lease invocation changed',
  )
  // Same actual semantic method; only its precisely proved wrapper is absent.
  joinedCheck(
    joinedManagerProxyMatches(joinedIsProxy) &&
      joinedSelectedLeaseMetadata(read.context.manager, binding.entity, lease),
    'fixed selected lease provider metadata changed',
  )
  return lease.isCurrent()
}

export function _m__p_performFixedSelectedAllocation(_self: AuthorityRuntimeReferences, read: RegistrationFixedSelectedAllocation, native: boolean): unknown {
  const token = read.token,
    actor = read.actor,
    registration = read.registration
  joinedCheck(
    read.context.kind === 'prepared' &&
      token &&
      actor &&
      registration &&
      read.state === _self._p_state &&
      read.scope === _self._p_scope &&
      !read.executed &&
      !read.duplicate,
    'fixed selected allocation requires its actual candidate lookup',
  )
  if (native) {
    const selected = _self._p_fixedSelectedAllocationSelection(token, read.phase, actor, registration)
    joinedCheck(
      selected &&
        selected.candidate === read.candidate &&
        selected.before === read.before &&
        selected.after === read.after &&
        selected.state === read.state &&
        selected.scope === read.scope &&
        selected.entry === read.entry &&
        selected.binding === read.binding &&
        selected.registry === read.registry &&
        selected.universe === read.universe &&
        selected.lease === read.lease,
      'fixed selected allocation callback-free admission changed',
    )
  }
  read.executed = true
  if (native) _self._p_registrationFixedSelectedAllocationExecuting = read
  try {
    read.value = _self._p_candidateSelectedMemberBody(token, read.phase, actor, registration)
  } catch (error) {
    read.context.frame.latch(error)
    throw error
  } finally {
    _self._p_registrationFixedSelectedAllocationExecuting = null
  }
  return undefined
}

export function _m__p_reviewFixedSelectedAllocation(_self: AuthorityRuntimeReferences, 
  token: object,
  phase: AuthorityRuntimeReferenceCandidatePhase,
  selected: SelectedAllocationSelection,
): AuthorityRuntimeReferenceCandidateRow | null {
  const context = _self._p_registrationNativeMapContext!
  joinedCheck(
    context.kind === 'prepared' && !_self._p_registrationFixedSelectedAllocation,
    'fixed selected allocation is nonreentrant',
  )
  const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce = joinedFreeze({}),
    read: RegistrationFixedSelectedAllocation = {
      kind: 'fixed-selected-allocation',
      request,
      nonce,
      context,
      token,
      phase,
      ...selected,
      executed: false,
      duplicate: false,
      value: undefined,
    }
  _self._p_registrationFixedSelectedAllocation = read
  try {
    joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(_self), nonce }])
    let failed = false,
      fault: unknown
    try {
      const fallback = AuthorityRuntimeReferences._p_fixedSelectedAllocationFallback(
          new JoinedWeakRef(_self),
          request,
          nonce,
        ),
        result = joinedApply(context.review, undefined, [fallback, request]),
        promised = joinedIsPromise(result),
        actualPromise = joinedIsPromise(read.value)
      if (promised) discardJoinedPromise(result)
      if (actualPromise) discardJoinedPromise(read.value as object)
      if (context.frame.failed()) throw context.frame.fault()
      joinedCheck(read.executed && !read.duplicate, 'fixed selected allocation must execute exactly once')
      if (promised || actualPromise) joinedCheck(false, 'joined supplier requires a synchronous result')
    } catch (error) {
      failed = true
      fault = error
      context.frame.latch(error)
    }
    try {
      joinedApply(registrationUniverseAssert, _self, [context.prepared, context.registration])
      joinedCheck(
        read.state === _self._p_state &&
          read.candidate === joinedApply(joinedMapGet, _self._p_pending, [token]) &&
          read.candidate?.before === read.before &&
          read.candidate?.after === read.after,
        'fixed selected allocation changed its actual candidate',
      )
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    try {
      _self._p_assertJoinedNativeDispatch()
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    if (failed) throw fault
    return read.value as AuthorityRuntimeReferenceCandidateRow | null
  } finally {
    read.token = null
    read.candidate = null
    read.before = null
    read.after = null
    read.state = null
    read.scope = null
    read.entry = null
    read.binding = null
    read.registry = null
    read.universe = null
    read.actor = null
    read.registration = null
    read.lease = null
    read.value = undefined
    _self._p_registrationFixedSelectedAllocationExecuting = null
    _self._p_registrationFixedSelectedAllocation = null
    joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
  }
}

export function _m__p_candidateSelectedState(_self: AuthorityRuntimeReferences, 
  token: object,
  phase: AuthorityRuntimeReferenceCandidatePhase,
  registration?: StagedEntityRegistration,
): Candidate {
  const retained = joinedApply(joinedMapGet, _self._p_pending, [token]) as Candidate | undefined
  if (retained?.joinedToken || retained?.registrationToken) _self._p_joinedReview(retained)
  const scope = _self._p_live(),
    c = retained?.joinedToken || retained?.registrationToken ? retained : _self._p_pending.get(token)
  check(c && (phase === 'before' || phase === 'installed'), 'expired allocation candidate or invalid phase')
  _self._p_joinedReview(c)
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
  check(c.registration === registration, 'selected candidate registration differs')
  if (registration) {
    if (c.registrationToken) {
      const actual = readManagerNativeRegistrationPhase(scope.manager, registration, c.registry)
      check(
        phase === 'before' ? actual === 'prepared' : actual === 'applied' || actual === 'published',
        'selected native registration phase differs',
      )
    } else selectedRegistrationLifetime.call(scope.manager, registration, c.registry, phase)
  }
  return c
}

export function _m__p_candidateSelectedMember(_self: AuthorityRuntimeReferences, 
  token: object,
  phase: AuthorityRuntimeReferenceCandidatePhase,
  actor: AuthorityEntity,
  registration?: StagedEntityRegistration,
): AuthorityRuntimeReferenceCandidateRow | null {
  joinedCheck(!_self._p_registrationFixedSelectedAllocationExecuting, 'fixed selected allocation is nonreentrant')
  const selected = _self._p_registrationFixedSelectedAllocation
    ? null
    : _self._p_fixedSelectedAllocationSelection(token, phase, actor, registration)
  return selected
    ? _self._p_reviewFixedSelectedAllocation(token, phase, selected)
    : _self._p_candidateSelectedMemberBody(token, phase, actor, registration)
}

export function _m__p_candidateSelectedMemberBody(_self: AuthorityRuntimeReferences, 
  token: object,
  phase: AuthorityRuntimeReferenceCandidatePhase,
  actor: AuthorityEntity,
  registration?: StagedEntityRegistration,
): AuthorityRuntimeReferenceCandidateRow | null {
  const c = _self._p_candidateSelectedState(token, phase, registration),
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
      _self._p_registrationFixedSelectedAllocationExecuting
        ? _self._p_fixedSelectedAllocationLease(binding)
        : _self._p_joinedFrame
          ? callAuthorityReferenceSupplier<boolean>(_self._p_joinedFrame.review, binding.lease, 'isCurrent', [])
          : binding.lease.isCurrent(),
      'candidate allocation lease expired',
    )
  else {
    check(phase === 'before' && registration, 'candidate allocation lacks registered lifetime')
    c.registrationToken
      ? assertManagerNativeRegistrationEntity(_self._p_live().manager, registration, c.registry, binding.entity)
      : _self._p_live().manager.assertStagedEntityRegistration(binding.entity, registration)
  }
  check(
    _self._p_candidateSelectedState(token, phase, registration) === c,
    'selected candidate changed during its allocation review',
  )
  return Object.freeze({
    row: Object.freeze({ ...entry.row, ...entry.current }),
    actor: binding.entity as unknown as AuthorityEntity,
  })
}

export function _m__p_candidateKey(_self: AuthorityRuntimeReferences, 
  token: object,
  phase: AuthorityRuntimeReferenceCandidatePhase,
  key: string,
): AuthorityRuntimeReferenceCandidateRow | null {
  const c = _self._p_candidateState(token, phase),
    entry = c.after.entries.get(key)
  if (!entry) return null
  if (entry.binding) {
    const member = _self._p_candidateMember(token, phase, entry.binding.entity as unknown as AuthorityEntity)
    check(member?.row.key === key, 'candidate indexed allocation identity differs')
    return member
  }
  return Object.freeze({ row: Object.freeze({ ...entry.row, ...entry.current }), actor: null })
}

export function _m__p_candidateRowCheck(_self: AuthorityRuntimeReferences, c: Candidate, scope: Scope, entry: Entry, phase: AuthorityRuntimeReferenceCandidatePhase): void {
  if (entry.binding) {
    const binding = entry.binding
    _self._p_checkBinding(binding, phase === 'installed')
    if (binding.lease)
      check(
        (_self._p_registrationFixedInstalledBindingExecuting
          ? _self._p_fixedInstalledBindingLease(binding)
          : _self._p_registrationFixedBindingExecuting
            ? binding.lease.isCurrent()
            : _self._p_joinedFrame
              ? callAuthorityReferenceSupplier<boolean>(_self._p_joinedFrame.review, binding.lease, 'isCurrent', [])
              : binding.lease.isCurrent()) &&
          (_self._p_joinedFrame ? _self._p_joinedMapValue(c.registry, binding.id) : c.registry.get(binding.id)) ===
            binding.entity,
        'candidate allocation lease expired',
      )
    else {
      check(phase === 'before' && c.registration, 'candidate allocation lacks registered lifetime')
      c.registrationToken
        ? assertManagerNativeRegistrationEntity(scope.manager, c.registration, c.registry, binding.entity)
        : scope.manager.assertStagedEntityRegistration(binding.entity, c.registration)
    }
  }
}

export function _m__p_installBindingRow(_self: AuthorityRuntimeReferences, scope: Scope, entries: Map<string, Entry>, strictMaps: boolean, key: string, entry: Entry): void {
  const b = entry.binding
  if (!b) {
    entries.set(key, entry)
    return
  }
  _self._p_checkBinding(b, true)
  check(
    (_self._p_joinedFrame ? _self._p_joinedMapValue(scope.manager.entities, b.id) : scope.manager.entities.get(b.id)) ===
      b.entity &&
      b.entity.map &&
      (_self._p_joinedFrame ? _self._p_joinedMapValue(scope.maps, b.entity.map.id!) : scope.maps.get(b.entity.map.id!)) ===
        b.entity.map,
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

export function _m__p_installBindingsRunScope(_self: AuthorityRuntimeReferences, 
  c: Candidate,
  scope: Scope,
  state: State,
  entries: Map<string, Entry>,
  strictMaps: boolean,
  iterator?: Iterator<[string, Entry]>,
  next?: Function,
): boolean {
  if (!joinedManagerProxyMatches(joinedIsProxy)) return false
  try {
    const context = _self._p_registrationNativeMapContext,
      frame = _self._p_joinedFrame
    if (
      !context ||
      context.kind !== 'prepared' ||
      !context.nativeMapProtocol ||
      context.frame !== frame ||
      frame.failed() ||
      _self._p_joinedSupplierDepth !== 0 ||
      _self._p_registrationPreparing ||
      _self._p_joinedPreparing ||
      _self._p_registrationInstallBindingsExecuting
    )
      return false
    if (
      context.work.phase !== 'prepared' ||
      !context.work.operating ||
      !c.preflighted ||
      c.applied ||
      c.published ||
      c.registrationToken !== context.work.token ||
      c.registration !== context.registration ||
      c.registry !== context.registry ||
      c.after !== state ||
      c.after.registry !== context.registry ||
      c.universe !== state.universe ||
      strictMaps !== c.strictMaps ||
      _self._p_state !== c.before ||
      _self._p_epoch !== c.baselineEpoch ||
      _self._p_scope !== scope
    )
      return false
    if (
      joinedApply(joinedMapGet, _self._p_pending, [context.work.token]) !== c ||
      !joinedFixedIteratorDispatch(iterator, next)
    )
      return false
    _self._p_assertJoinedNativeDispatch()
    joinedApply(registrationUniverseAssert, _self, [context.prepared, context.registration])
    const manager = joinedValue(scope, 'manager') as Manager,
      sourceRows = joinedValue(scope, 'sourceRows')
    if (
      manager !== context.manager ||
      joinedValue(scope, 'sourceHistory') ||
      !sourceRows ||
      !isOriginalRuntimeInitialRowsMetadataCallbackFree(sourceRows, manager) ||
      joinedValue(manager, 'entities') !== c.registry ||
      readManagerNativeRegistrationPhase(manager, context.registration, c.registry) !== 'applied'
    )
      return false
    if (
      !joinedRegistryBrand(c.registry) ||
      joinedIsProxy(c.registry) ||
      !joinedRegistryDispatch(c.registry) ||
      !joinedIsMap(state.entries) ||
      joinedIsProxy(state.entries) ||
      joinedDataLookup(state.entries, joinedIterator) !== joinedMapEntries ||
      !joinedIsMap(state.actors) ||
      joinedIsProxy(state.actors) ||
      joinedDataLookup(state.actors, 'get') !== joinedMapGet
    )
      return false
    if (!joinedIsMap(entries) || joinedIsProxy(entries) || joinedDataLookup(entries, 'set') !== joinedMapSet)
      return false
    const mapRows = joinedValue(scope, 'mapRows'),
      rows = callbackFreeMetadataArray(mapRows)
    if (rows === null) return false
    for (let i = 0; i < rows; i++) {
      const pair = joinedValue(mapRows, '' + i)
      if (!pair || typeof pair !== 'object' || joinedDataLookup(pair, joinedIterator) !== joinedArrayValues)
        return false
    }
    return true
  } catch {
    return false
  }
}

export function _m__p_installBindingsRunRow(_self: AuthorityRuntimeReferences, c: Candidate, scope: Scope, state: State, pair: [string, Entry]): boolean {
  if (!joinedManagerProxyMatches(joinedIsProxy)) return false
  try {
    if (callbackFreeMetadataArray(pair) !== 2 || joinedDataLookup(pair, joinedIterator) !== joinedArrayValues)
      return false
    const key = joinedValue(pair, '0'),
      entry = joinedValue(pair, '1') as Entry,
      binding = joinedValue(entry, 'binding') as Binding | null
    if (typeof key !== 'string' || !binding || joinedApply(joinedMapGet, state.entries, [key]) !== entry) return false
    const manager = joinedValue(scope, 'manager') as Manager,
      entity = joinedValue(binding, 'entity') as Entity,
      structure = joinedValue(binding, 'structure') as AuthorityFixedAllocationStructure | null,
      member = joinedValue(binding, 'member') as AuthorityReferenceUniverseMember,
      lease = joinedValue(binding, 'lease') as EntityAllocationLease | null,
      row = joinedValue(entry, 'row'),
      source = joinedValue(row, 'sourceRowKey'),
      lineage = joinedValue(member, 'lineage'),
      id = joinedValue(binding, 'id'),
      map = joinedValue(entity, 'map'),
      mapId = map && joinedValue(map, 'id')
    if (
      !structure ||
      !lease ||
      typeof id !== 'string' ||
      typeof mapId !== 'string' ||
      joinedValue(row, 'key') !== key ||
      typeof source !== 'string' ||
      joinedValue(lineage, 'kind') !== 'initial-source' ||
      joinedValue(lineage, 'sourceRowKey') !== source ||
      joinedValue(member, 'entity') !== entity ||
      joinedValue(member, 'key') !== joinedValue(row, 'memberKey')
    )
      return false
    if (
      registryMapGet(c.registry, id) !== entity ||
      joinedApply(joinedMapGet, state.actors, [entity]) !== entry ||
      joinedApply(joinedMapGet, scope.maps, [mapId]) !== map ||
      !joinedCurrentSpreadImage(row, row)
    )
      return false
    // entry.current is copied by identity, never inspected as a projection.
    joinedValue(entry, 'current')
    return (
      isFixedAllocationStructureIdentityCallbackFree(structure, manager, entity) &&
      isManagerEntityAllocationLeaseCallbackFree(manager, entity, lease) &&
      isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree(
        member,
        c.universe,
        manager,
        c.registry,
        _self._p_joinedFrame!.review,
      )
    )
  } catch {
    return false
  }
}

export function _m__p_performInstallBindingsRun(_self: AuthorityRuntimeReferences, read: RegistrationInstallBindingsRun, native: boolean): unknown {
  joinedCheck(
    read.context.kind === 'prepared' &&
      read.candidate &&
      read.scope &&
      read.state &&
      read.after &&
      read.registry &&
      read.universe &&
      read.entries &&
      read.iterator &&
      read.next &&
      read.pair &&
      !read.executed &&
      !read.duplicate,
    'install bindings run requires its actual candidate cursor',
  )
  if (native)
    joinedCheck(
      _self._p_installBindingsRunScope(
        read.candidate,
        read.scope,
        read.after,
        read.entries,
        read.strictMaps,
        read.iterator,
        read.next,
      ) && _self._p_installBindingsRunRow(read.candidate, read.scope, read.after, read.pair),
      'install bindings callback-free admission changed',
    )
  read.executed = true
  if (native) _self._p_registrationInstallBindingsExecuting = read
  try {
    do {
      if (native) {
        read.entry = joinedValue(read.pair, '1') as Entry
        read.binding = joinedValue(read.entry, 'binding') as Binding
      }
      _self._p_installBindingPair(read.scope, read.entries, read.strictMaps, read.pair)
      const step = joinedApply(read.next, read.iterator, []) as IteratorResult<[string, Entry]>
      if (step.done) {
        read.done = true
        read.pair = null
        break
      }
      read.pair = step.value
    } while (native && _self._p_installBindingsRunRow(read.candidate, read.scope, read.after, read.pair))
  } catch (error) {
    read.context.frame.latch(error)
    throw error
  } finally {
    _self._p_registrationInstallBindingsExecuting = null
  }
  read.value = undefined
  return undefined
}

export function _m__p_reviewInstallBindingsRun(_self: AuthorityRuntimeReferences, 
  c: Candidate,
  scope: Scope,
  state: State,
  entries: Map<string, Entry>,
  strictMaps: boolean,
  pair: [string, Entry],
  iterator: Iterator<[string, Entry]>,
  next: Function,
): { pair: [string, Entry] | null; done: boolean } {
  const context = _self._p_registrationNativeMapContext!
  joinedCheck(
    context.kind === 'prepared' && !_self._p_registrationInstallBindingsRun,
    'install bindings run is nonreentrant',
  )
  const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce = joinedFreeze({}),
    read: RegistrationInstallBindingsRun = {
      kind: 'fixed-install-bindings-run',
      request,
      nonce,
      context,
      candidate: c,
      scope,
      state: c.before,
      after: state,
      registry: c.registry,
      universe: c.universe,
      entries,
      strictMaps,
      pair,
      entry: null,
      binding: null,
      iterator,
      next,
      done: false,
      executed: false,
      duplicate: false,
      value: undefined,
    }
  _self._p_registrationInstallBindingsRun = read
  try {
    joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(_self), nonce }])
    let failed = false,
      fault: unknown
    try {
      const fallback = AuthorityRuntimeReferences._p_installBindingsRunFallback(
          new JoinedWeakRef(_self),
          request,
          nonce,
        ),
        result = joinedApply(context.review, undefined, [fallback, request])
      if (context.frame.failed()) throw context.frame.fault()
      joinedCheck(read.executed && !read.duplicate, 'install bindings run must execute exactly once')
      if (joinedIsPromise(result)) {
        discardJoinedPromise(result)
        joinedCheck(false, 'joined supplier requires a synchronous result')
      }
    } catch (error) {
      failed = true
      fault = error
      context.frame.latch(error)
    }
    try {
      joinedApply(registrationUniverseAssert, _self, [context.prepared, context.registration])
      joinedCheck(
        _self._p_scope === scope &&
          _self._p_state === c.before &&
          _self._p_epoch === c.baselineEpoch &&
          !c.applied &&
          !c.published &&
          c.after === state &&
          joinedValue(context.manager, 'entities') === c.registry,
        'install bindings prepared candidate prefix changed',
      )
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    try {
      _self._p_assertJoinedNativeDispatch()
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    if (failed) throw fault
    return { pair: read.pair, done: read.done }
  } finally {
    read.candidate = null
    read.scope = null
    read.state = null
    read.after = null
    read.registry = null
    read.universe = null
    read.entries = null
    read.pair = null
    read.entry = null
    read.binding = null
    read.iterator = null
    read.next = null
    read.value = undefined
    _self._p_registrationInstallBindingsExecuting = null
    _self._p_registrationInstallBindingsRun = null
    joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
  }
}

export function _m__p_reviewInstallBindings(_self: AuthorityRuntimeReferences, 
  c: Candidate,
  scope: Scope,
  state: State,
  entries: Map<string, Entry>,
  strictMaps: boolean,
): boolean {
  if (!_self._p_installBindingsRunScope(c, scope, state, entries, strictMaps)) return false
  // These are the original Map GetIterator and captured next. Each actual
  // pair still executes the original Array destructuring in the row helper.
  const iterator = state.entries[Symbol.iterator](),
    next = iterator.next
  let step = joinedApply(next, iterator, []) as IteratorResult<[string, Entry]>
  while (!step.done) {
    try {
      if (
        _self._p_installBindingsRunScope(c, scope, state, entries, strictMaps, iterator, next) &&
        _self._p_installBindingsRunRow(c, scope, state, step.value)
      ) {
        const result = _self._p_reviewInstallBindingsRun(
          c,
          scope,
          state,
          entries,
          strictMaps,
          step.value,
          iterator,
          next,
        )
        if (result.done) break
        step = { done: false, value: result.pair! }
      } else {
        _self._p_installBindingPair(scope, entries, strictMaps, step.value)
        step = joinedApply(next, iterator, []) as IteratorResult<[string, Entry]>
      }
    } catch (error) {
      try {
        const close = iterator.return
        if (close !== undefined && close !== null) joinedApply(close, iterator, [])
      } catch {}
      throw error
    }
  }
  return true
}

export function _m__p_installedBindingRunScope(_self: AuthorityRuntimeReferences, c: Candidate, scope: Scope, iterator?: Iterator<Entry>, next?: Function): boolean {
  if (!joinedManagerProxyMatches(joinedIsProxy)) return false
  try {
    const context = _self._p_registrationNativeMapContext,
      frame = _self._p_joinedFrame
    if (
      !context ||
      context.kind !== 'prepared' ||
      !context.nativeMapProtocol ||
      context.frame !== frame ||
      frame.failed() ||
      _self._p_joinedSupplierDepth !== 0 ||
      _self._p_registrationPreparing ||
      _self._p_joinedPreparing ||
      _self._p_registrationFixedInstalledBindingExecuting
    )
      return false
    if (
      context.work.phase !== 'applied' ||
      !c.applied ||
      c.published ||
      c.registrationToken !== context.work.token ||
      c.registration !== context.registration ||
      c.registry !== context.registry ||
      c.after.registry !== context.registry ||
      _self._p_state !== c.after ||
      _self._p_epoch !== c.appliedEpoch ||
      _self._p_scope !== scope
    )
      return false
    if (
      joinedApply(joinedMapGet, _self._p_pending, [context.work.token]) !== c ||
      !joinedFixedIteratorDispatch(iterator, next)
    )
      return false
    _self._p_assertJoinedNativeDispatch()
    joinedApply(registrationUniverseAssert, _self, [context.prepared, context.registration])
    const manager = joinedValue(scope, 'manager') as Manager,
      sourceRows = joinedValue(scope, 'sourceRows')
    if (
      manager !== context.manager ||
      joinedValue(scope, 'sourceHistory') ||
      joinedValue(manager, 'entities') !== c.registry ||
      !joinedRegistryBrand(c.registry) ||
      joinedIsProxy(c.registry) ||
      !joinedRegistryDispatch(c.registry) ||
      !joinedIsMap(c.after.entries) ||
      joinedIsProxy(c.after.entries) ||
      joinedDataLookup(c.after.entries, 'values') !== joinedMapValues ||
      !joinedIsMap(c.after.actors) ||
      joinedIsProxy(c.after.actors) ||
      joinedDataLookup(c.after.actors, 'get') !== joinedMapGet ||
      c.after.universe !== c.universe
    )
      return false
    if (sourceRows && !isOriginalRuntimeInitialRowsMetadataCallbackFree(sourceRows, manager)) return false
    const mapRows = joinedValue(scope, 'mapRows'),
      rows = callbackFreeMetadataArray(mapRows)
    if (rows === null) return false
    for (let i = 0; i < rows; i++) {
      const pair = joinedValue(mapRows, '' + i)
      if (!pair || typeof pair !== 'object' || joinedDataLookup(pair, joinedIterator) !== joinedArrayValues)
        return false
    }
    return true
  } catch {
    return false
  }
}

export function _m__p_installedBindingRunRow(_self: AuthorityRuntimeReferences, c: Candidate, scope: Scope, entry: Entry): boolean {
  if (!joinedManagerProxyMatches(joinedIsProxy)) return false
  try {
    const binding = joinedValue(entry, 'binding') as Binding | null
    if (!binding) return false
    const manager = joinedValue(scope, 'manager') as Manager,
      entity = joinedValue(binding, 'entity') as Entity,
      structure = joinedValue(binding, 'structure') as AuthorityFixedAllocationStructure | null,
      member = joinedValue(binding, 'member') as AuthorityReferenceUniverseMember,
      lease = joinedValue(binding, 'lease') as EntityAllocationLease | null,
      row = joinedValue(entry, 'row'),
      source = joinedValue(row, 'sourceRowKey'),
      lineage = joinedValue(member, 'lineage'),
      id = joinedValue(binding, 'id')
    if (
      !structure ||
      !lease ||
      typeof id !== 'string' ||
      typeof source !== 'string' ||
      joinedValue(lineage, 'kind') !== 'initial-source' ||
      joinedValue(lineage, 'sourceRowKey') !== source ||
      joinedValue(member, 'entity') !== entity ||
      joinedValue(member, 'key') !== joinedValue(row, 'memberKey')
    )
      return false
    if (registryMapGet(c.registry, id) !== entity || joinedApply(joinedMapGet, c.after.actors, [entity]) !== entry)
      return false
    return (
      isFixedAllocationStructureIdentityCallbackFree(structure, manager, entity) &&
      isManagerEntityAllocationLeaseCallbackFree(manager, entity, lease) &&
      isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree(
        member,
        c.universe,
        manager,
        c.registry,
        _self._p_joinedFrame!.review,
      )
    )
  } catch {
    return false
  }
}

export function _m__p_fixedInstalledBindingLease(_self: AuthorityRuntimeReferences, binding: Binding): boolean {
  const read = _self._p_registrationFixedInstalledBindingExecuting,
    lease = binding.lease
  joinedCheck(
    read &&
      read.candidate &&
      read.state === _self._p_state &&
      read.state === read.candidate.after &&
      read.binding === binding &&
      read.entry?.binding === binding &&
      lease,
    'fixed installed native lease invocation changed',
  )
  joinedCheck(
    joinedManagerProxyMatches(joinedIsProxy) &&
      isManagerEntityAllocationLeaseCallbackFree(read.context.manager, binding.entity, lease),
    'fixed installed native lease provider changed',
  )
  return lease.isCurrent()
}

export function _m__p_performFixedInstalledBindingRun(_self: AuthorityRuntimeReferences, read: RegistrationFixedInstalledBindingRun, native: boolean): unknown {
  joinedCheck(
    read.context.kind === 'prepared' &&
      read.candidate &&
      read.scope &&
      read.iterator &&
      read.next &&
      read.entry &&
      !read.executed &&
      !read.duplicate,
    'fixed installed binding run requires its actual installed cursor',
  )
  if (native)
    joinedCheck(
      _self._p_installedBindingRunScope(read.candidate, read.scope, read.iterator, read.next) &&
        _self._p_installedBindingRunRow(read.candidate, read.scope, read.entry),
      'fixed installed binding callback-free admission changed',
    )
  read.executed = true
  if (native) _self._p_registrationFixedInstalledBindingExecuting = read
  try {
    do {
      if (native) read.binding = joinedValue(read.entry, 'binding') as Binding
      _self._p_candidateRowCheck(read.candidate, read.scope, read.entry, 'installed')
      const step = joinedApply(read.next, read.iterator, []) as IteratorResult<Entry>
      if (step.done) {
        read.done = true
        read.entry = null
        break
      }
      read.entry = step.value
    } while (native && _self._p_installedBindingRunRow(read.candidate, read.scope, read.entry))
  } catch (error) {
    read.context.frame.latch(error)
    throw error
  } finally {
    _self._p_registrationFixedInstalledBindingExecuting = null
  }
  read.value = undefined
  return undefined
}

export function _m__p_reviewFixedInstalledBindingRun(_self: AuthorityRuntimeReferences, 
  c: Candidate,
  scope: Scope,
  entry: Entry,
  iterator: Iterator<Entry>,
  next: Function,
): { entry: Entry | null; done: boolean } {
  const context = _self._p_registrationNativeMapContext!
  joinedCheck(
    context.kind === 'prepared' && !_self._p_registrationFixedInstalledBindingRun,
    'fixed installed binding run is nonreentrant',
  )
  const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce = joinedFreeze({}),
    read: RegistrationFixedInstalledBindingRun = {
      kind: 'fixed-installed-binding-run',
      request,
      nonce,
      context,
      candidate: c,
      scope,
      state: c.after,
      binding: null,
      entry,
      iterator,
      next,
      done: false,
      executed: false,
      duplicate: false,
      value: undefined,
    }
  _self._p_registrationFixedInstalledBindingRun = read
  try {
    joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(_self), nonce }])
    let failed = false,
      fault: unknown
    try {
      const fallback = AuthorityRuntimeReferences._p_installedBindingRunFallback(
          new JoinedWeakRef(_self),
          request,
          nonce,
        ),
        result = joinedApply(context.review, undefined, [fallback, request])
      if (context.frame.failed()) throw context.frame.fault()
      joinedCheck(read.executed && !read.duplicate, 'fixed installed binding run must execute exactly once')
      if (joinedIsPromise(result)) {
        discardJoinedPromise(result)
        joinedCheck(false, 'joined supplier requires a synchronous result')
      }
    } catch (error) {
      failed = true
      fault = error
      context.frame.latch(error)
    }
    try {
      joinedApply(registrationUniverseAssert, _self, [context.prepared, context.registration])
      joinedCheck(
        _self._p_scope === scope &&
          _self._p_state === c.after &&
          _self._p_epoch === c.appliedEpoch &&
          c.applied &&
          !c.published &&
          joinedValue(context.manager, 'entities') === c.registry,
        'fixed installed binding installed prefix changed',
      )
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    try {
      _self._p_assertJoinedNativeDispatch()
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    if (failed) throw fault
    return { entry: read.entry, done: read.done }
  } finally {
    read.candidate = null
    read.scope = null
    read.state = null
    read.binding = null
    read.entry = null
    read.iterator = null
    read.next = null
    read.value = undefined
    _self._p_registrationFixedInstalledBindingExecuting = null
    _self._p_registrationFixedInstalledBindingRun = null
    joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
  }
}

export function _m__p_reviewInstalledBindings(_self: AuthorityRuntimeReferences, c: Candidate, scope: Scope): boolean {
  if (!_self._p_installedBindingRunScope(c, scope)) return false
  // The original values() and captured next execute in the original order.
  // Unsupported metadata takes the byte-exact old for-of below instead.
  const iterator = c.after.entries.values(),
    next = iterator.next
  let step = joinedApply(next, iterator, []) as IteratorResult<Entry>
  while (!step.done) {
    try {
      if (
        _self._p_installedBindingRunScope(c, scope, iterator, next) &&
        _self._p_installedBindingRunRow(c, scope, step.value)
      ) {
        const result = _self._p_reviewFixedInstalledBindingRun(c, scope, step.value, iterator, next)
        if (result.done) break
        step = { done: false, value: result.entry! }
      } else {
        _self._p_candidateRowCheck(c, scope, step.value, 'installed')
        step = joinedApply(next, iterator, []) as IteratorResult<Entry>
      }
    } catch (error) {
      try {
        const close = iterator.return
        if (close !== undefined && close !== null) joinedApply(close, iterator, [])
      } catch {}
      throw error
    }
  }
  return true
}

export function _m__p_rollbackBindingRunScope(_self: AuthorityRuntimeReferences, c: Candidate, scope: Scope, iterator?: Iterator<Entry>, next?: Function): boolean {
  if (!joinedManagerProxyMatches(joinedIsProxy)) return false
  try {
    const context = _self._p_registrationNativeMapContext,
      frame = _self._p_joinedFrame
    if (
      !context ||
      context.kind !== 'prepared' ||
      !context.nativeMapProtocol ||
      context.frame !== frame ||
      frame.failed() ||
      _self._p_joinedSupplierDepth !== 0 ||
      _self._p_registrationPreparing ||
      _self._p_joinedPreparing ||
      _self._p_registrationFixedRollbackBindingExecuting
    )
      return false
    if (
      context.work.phase !== 'applied' ||
      !c.applied ||
      c.published ||
      c.registrationToken !== context.work.token ||
      c.registration !== context.registration ||
      c.registry !== context.registry ||
      c.after.registry !== context.registry ||
      _self._p_state !== c.after ||
      _self._p_epoch !== c.appliedEpoch ||
      _self._p_scope !== scope
    )
      return false
    if (
      joinedApply(joinedMapGet, _self._p_pending, [context.work.token]) !== c ||
      !joinedFixedIteratorDispatch(iterator, next)
    )
      return false
    _self._p_assertJoinedNativeDispatch()
    joinedApply(registrationUniverseAssert, _self, [context.prepared, context.registration])
    const manager = joinedValue(scope, 'manager') as Manager,
      sourceRows = joinedValue(scope, 'sourceRows')
    if (
      manager !== context.manager ||
      joinedValue(scope, 'sourceHistory') ||
      joinedValue(manager, 'entities') !== c.registry ||
      !joinedIsMap(c.after.entries) ||
      joinedIsProxy(c.after.entries) ||
      joinedDataLookup(c.after.entries, 'values') !== joinedMapValues
    )
      return false
    if (sourceRows && !isOriginalRuntimeInitialRowsMetadataCallbackFree(sourceRows, manager)) return false
    const mapRows = joinedValue(scope, 'mapRows'),
      rows = callbackFreeMetadataArray(mapRows)
    if (rows === null) return false
    for (let i = 0; i < rows; i++) {
      const pair = joinedValue(mapRows, '' + i)
      if (!pair || typeof pair !== 'object' || joinedDataLookup(pair, joinedIterator) !== joinedArrayValues)
        return false
    }
    return true
  } catch {
    return false
  }
}

export function _m__p_rollbackBindingRunRow(_self: AuthorityRuntimeReferences, scope: Scope, entry: Entry): boolean {
  if (!joinedManagerProxyMatches(joinedIsProxy)) return false
  try {
    const binding = joinedValue(entry, 'binding') as Binding | null
    if (!binding) return false
    const structure = joinedValue(binding, 'structure') as AuthorityFixedAllocationStructure | null,
      entity = joinedValue(binding, 'entity') as Entity,
      manager = joinedValue(scope, 'manager') as Manager
    // The original false checker does not call a lease for fixed bindings.
    // No ordinary lease or member/assertCurrent callback is approved here.
    return !!structure && isFixedAllocationStructureIdentityCallbackFree(structure, manager, entity)
  } catch {
    return false
  }
}

export function _m__p_performFixedRollbackBindingRun(_self: AuthorityRuntimeReferences, read: RegistrationFixedRollbackBindingRun, native: boolean): unknown {
  joinedCheck(
    read.context.kind === 'prepared' &&
      read.candidate &&
      read.scope &&
      read.iterator &&
      read.next &&
      read.entry &&
      !read.executed &&
      !read.duplicate,
    'fixed rollback binding run requires its actual installed cursor',
  )
  if (native)
    joinedCheck(
      _self._p_rollbackBindingRunScope(read.candidate, read.scope, read.iterator, read.next) &&
        _self._p_rollbackBindingRunRow(read.scope, read.entry),
      'fixed rollback binding callback-free admission changed',
    )
  read.executed = true
  if (native) _self._p_registrationFixedRollbackBindingExecuting = read
  try {
    do {
      _self._p_rollbackBindingEntry(read.entry)
      const step = joinedApply(read.next, read.iterator, []) as IteratorResult<Entry>
      if (step.done) {
        read.done = true
        read.entry = null
        break
      }
      read.entry = step.value
    } while (native && _self._p_rollbackBindingRunRow(read.scope, read.entry))
  } catch (error) {
    read.context.frame.latch(error)
    throw error
  } finally {
    _self._p_registrationFixedRollbackBindingExecuting = null
  }
  read.value = undefined
  return undefined
}

export function _m__p_reviewFixedRollbackBindingRun(_self: AuthorityRuntimeReferences, 
  c: Candidate,
  scope: Scope,
  entry: Entry,
  iterator: Iterator<Entry>,
  next: Function,
): { entry: Entry | null; done: boolean } {
  const context = _self._p_registrationNativeMapContext!
  joinedCheck(
    context.kind === 'prepared' && !_self._p_registrationFixedRollbackBindingRun,
    'fixed rollback binding run is nonreentrant',
  )
  const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce = joinedFreeze({}),
    read: RegistrationFixedRollbackBindingRun = {
      kind: 'fixed-rollback-binding-run',
      request,
      nonce,
      context,
      candidate: c,
      scope,
      entry,
      iterator,
      next,
      done: false,
      executed: false,
      duplicate: false,
      value: undefined,
    }
  _self._p_registrationFixedRollbackBindingRun = read
  try {
    joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(_self), nonce }])
    let failed = false,
      fault: unknown
    try {
      const fallback = AuthorityRuntimeReferences._p_rollbackBindingRunFallback(
          new JoinedWeakRef(_self),
          request,
          nonce,
        ),
        result = joinedApply(context.review, undefined, [fallback, request])
      if (context.frame.failed()) throw context.frame.fault()
      joinedCheck(read.executed && !read.duplicate, 'fixed rollback binding run must execute exactly once')
      if (joinedIsPromise(result)) {
        discardJoinedPromise(result)
        joinedCheck(false, 'joined supplier requires a synchronous result')
      }
    } catch (error) {
      failed = true
      fault = error
      context.frame.latch(error)
    }
    try {
      joinedApply(registrationUniverseAssert, _self, [context.prepared, context.registration])
      joinedCheck(
        _self._p_scope === scope &&
          _self._p_state === c.after &&
          _self._p_epoch === c.appliedEpoch &&
          c.applied &&
          !c.published &&
          joinedValue(context.manager, 'entities') === c.registry,
        'fixed rollback binding installed prefix changed',
      )
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    try {
      _self._p_assertJoinedNativeDispatch()
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    if (failed) throw fault
    return { entry: read.entry, done: read.done }
  } finally {
    read.candidate = null
    read.scope = null
    read.entry = null
    read.iterator = null
    read.next = null
    read.value = undefined
    _self._p_registrationFixedRollbackBindingExecuting = null
    _self._p_registrationFixedRollbackBindingRun = null
    joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
  }
}

export function _m__p_reviewRollbackBindings(_self: AuthorityRuntimeReferences, c: Candidate, scope: Scope): boolean {
  if (!_self._p_rollbackBindingRunScope(c, scope)) return false
  // The original values() and captured next execute in the original order.
  // Unsupported metadata takes the byte-exact old for-of below instead.
  const iterator = c.after.entries.values(),
    next = iterator.next
  let step = joinedApply(next, iterator, []) as IteratorResult<Entry>
  while (!step.done) {
    try {
      if (_self._p_rollbackBindingRunScope(c, scope, iterator, next) && _self._p_rollbackBindingRunRow(scope, step.value)) {
        const result = _self._p_reviewFixedRollbackBindingRun(c, scope, step.value, iterator, next)
        if (result.done) break
        step = { done: false, value: result.entry! }
      } else {
        _self._p_rollbackBindingEntry(step.value)
        step = joinedApply(next, iterator, []) as IteratorResult<Entry>
      }
    } catch (error) {
      try {
        const close = iterator.return
        if (close !== undefined && close !== null) joinedApply(close, iterator, [])
      } catch {}
      throw error
    }
  }
  return true
}

export function _m__p_fixedBindingRunScope(_self: AuthorityRuntimeReferences, c: Candidate, scope: Scope, iterator?: Iterator<Entry>, next?: Function): boolean {
  if (!joinedManagerProxyMatches(joinedIsProxy)) return false
  const context = _self._p_registrationNativeMapContext
  try {
    if (
      !context ||
      context.kind !== 'prepared' ||
      !context.nativeMapProtocol ||
      context.frame !== _self._p_joinedFrame ||
      context.frame.failed() ||
      _self._p_joinedSupplierDepth !== 0 ||
      _self._p_registrationPreparing ||
      _self._p_joinedPreparing ||
      _self._p_registrationFixedBindingExecuting
    )
      return false
    if (
      context.work.phase !== 'prepared' ||
      c.applied ||
      c.published ||
      c.registrationToken !== context.work.token ||
      c.registration !== context.registration ||
      c.registry !== context.registry ||
      c.before.registry !== context.beforeRegistry ||
      _self._p_scope !== scope
    )
      return false
    if (!joinedFixedIteratorDispatch(iterator, next)) return false
    _self._p_assertJoinedNativeDispatch()
    const manager = joinedValue(scope, 'manager') as Manager,
      sourceRows = joinedValue(scope, 'sourceRows'),
      history = joinedValue(scope, 'sourceHistory')
    if (
      manager !== context.manager ||
      history ||
      joinedValue(context.manager, 'entities') !== context.beforeRegistry ||
      !joinedRegistryBrand(c.registry) ||
      joinedIsProxy(c.registry) ||
      !joinedRegistryDispatch(c.registry) ||
      !joinedIsMap(c.after.entries) ||
      joinedIsProxy(c.after.entries) ||
      joinedDataLookup(c.after.entries, 'values') !== joinedMapValues
    )
      return false
    if (sourceRows && !isOriginalRuntimeInitialRowsMetadataCallbackFree(sourceRows, manager)) return false
    const mapRows = joinedValue(scope, 'mapRows'),
      rows = callbackFreeMetadataArray(mapRows)
    if (rows === null) return false
    for (let i = 0; i < rows; i++) {
      const pair = joinedValue(mapRows, '' + i)
      if (!pair || typeof pair !== 'object' || joinedDataLookup(pair, joinedIterator) !== joinedArrayValues)
        return false
    }
    return true
  } catch {
    return false
  }
}

export function _m__p_fixedBindingRunRow(_self: AuthorityRuntimeReferences, c: Candidate, scope: Scope, entry: Entry): boolean {
  if (!joinedManagerProxyMatches(joinedIsProxy)) return false
  try {
    const binding = joinedValue(entry, 'binding') as Binding | null
    if (!binding) return false
    const manager = joinedValue(scope, 'manager') as Manager,
      entity = joinedValue(binding, 'entity') as Entity,
      lease = joinedValue(binding, 'lease') as EntityAllocationLease | null,
      structure = joinedValue(binding, 'structure') as AuthorityFixedAllocationStructure | null,
      id = joinedValue(binding, 'id')
    return (
      !!lease &&
      !!structure &&
      typeof id === 'string' &&
      registryMapGet(c.registry, id) === entity &&
      isManagerEntityAllocationLeaseCallbackFree(manager, entity, lease) &&
      isFixedAllocationStructureIdentityCallbackFree(structure, manager, entity)
    )
  } catch {
    return false
  }
}

export function _m__p_performFixedBindingRun(_self: AuthorityRuntimeReferences, read: RegistrationFixedBindingRun, native: boolean): unknown {
  joinedCheck(
    read.context.kind === 'prepared' &&
      read.context.work.phase === 'prepared' &&
      read.candidate &&
      read.scope &&
      read.iterator &&
      read.next &&
      read.entry &&
      !read.executed &&
      !read.duplicate,
    'fixed binding run requires its actual prepared-before cursor',
  )
  // Direct perform never falls through to an unknown provider. The thunk
  // below is the distinct original-path fallback and consumes just one row.
  if (native)
    joinedCheck(
      _self._p_fixedBindingRunEligible(read.candidate, read.scope, read.entry, read.iterator, read.next),
      'fixed binding run callback-free admission changed',
    )
  read.executed = true
  if (native) _self._p_registrationFixedBindingExecuting = read
  try {
    do {
      _self._p_candidateRowCheck(read.candidate, read.scope, read.entry, 'before')
      const step = joinedApply(read.next, read.iterator, []) as IteratorResult<Entry>
      if (step.done) {
        read.done = true
        read.entry = null
        break
      }
      read.entry = step.value
      // With no caller code between rows, only the next consumed row needs
      // fresh DATA, fixed-identity and genuine ordinary-lease inspection.
    } while (native && _self._p_fixedBindingRunRow(read.candidate, read.scope, read.entry))
  } finally {
    _self._p_registrationFixedBindingExecuting = null
  }
  read.value = undefined
  return undefined
}

export function _m__p_reviewFixedBindingRun(_self: AuthorityRuntimeReferences, 
  c: Candidate,
  scope: Scope,
  entry: Entry,
  iterator: Iterator<Entry>,
  next: Function,
): { entry: Entry | null; done: boolean } {
  const context = _self._p_registrationNativeMapContext!
  joinedCheck(context.kind === 'prepared' && !_self._p_registrationFixedBindingRun, 'fixed binding run is nonreentrant')
  const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce = joinedFreeze({}),
    read: RegistrationFixedBindingRun = {
      kind: 'fixed-binding-run',
      request,
      nonce,
      context,
      candidate: c,
      scope,
      entry,
      iterator,
      next,
      done: false,
      executed: false,
      duplicate: false,
      value: undefined,
    }
  _self._p_registrationFixedBindingRun = read
  try {
    joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(_self), nonce }])
    let failed = false,
      fault: unknown
    try {
      const fallback = AuthorityRuntimeReferences._p_fixedBindingRunFallback(new JoinedWeakRef(_self), request, nonce),
        result = joinedApply(context.review, undefined, [fallback, request])
      if (context.frame.failed()) throw context.frame.fault()
      joinedCheck(read.executed && !read.duplicate, 'native fixed binding run must execute exactly once')
      if (joinedIsPromise(result)) {
        discardJoinedPromise(result)
        joinedCheck(false, 'joined supplier requires a synchronous result')
      }
    } catch (error) {
      failed = true
      fault = error
      context.frame.latch(error)
    }
    try {
      _self._p_assertJoinedNativeDispatch()
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    if (failed) throw fault
    return { entry: read.entry, done: read.done }
  } finally {
    read.candidate = null
    read.scope = null
    read.entry = null
    read.iterator = null
    read.next = null
    read.value = undefined
    _self._p_registrationFixedBindingExecuting = null
    _self._p_registrationFixedBindingRun = null
    joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
  }
}

export function _m__p_candidateRows(_self: AuthorityRuntimeReferences, 
  token: object,
  phase: AuthorityRuntimeReferenceCandidatePhase,
  materialize: boolean,
): readonly AuthorityRuntimeReferenceCandidateRow[] {
  const c = _self._p_candidateState(token, phase),
    scope = _self._p_live()
  _self._p_members(c.universe, c.registry)
  const context = _self._p_registrationNativeMapContext
  if (phase === 'installed' && _self._p_reviewInstalledBindings(c, scope)) {
  } else if (
    phase === 'before' &&
    context?.kind === 'prepared' &&
    context.nativeMapProtocol &&
    joinedFixedIteratorDispatch() &&
    joinedIsMap(c.after.entries) &&
    !joinedIsProxy(c.after.entries) &&
    joinedDataLookup(c.after.entries, 'values') === joinedMapValues
  ) {
    // GetIterator captures next once, exactly as the original for-of. Native
    // lookahead is consumed only after the preceding row's original checks.
    const iterator = c.after.entries.values(),
      next = iterator.next
    let step = joinedApply(next, iterator, []) as IteratorResult<Entry>
    while (!step.done) {
      try {
        if (_self._p_fixedBindingRunEligible(c, scope, step.value, iterator, next)) {
          const result = _self._p_reviewFixedBindingRun(c, scope, step.value, iterator, next)
          if (result.done) break
          step = { done: false, value: result.entry! }
        } else {
          _self._p_candidateRowCheck(c, scope, step.value, phase)
          step = joinedApply(next, iterator, []) as IteratorResult<Entry>
        }
      } catch (error) {
        // IteratorClose still executes its current return provider. As for
        // for-of with a thrown completion, that original fault wins.
        try {
          const close = iterator.return
          if (close !== undefined && close !== null) joinedApply(close, iterator, [])
        } catch {}
        throw error
      }
    }
  } else for (const entry of c.after.entries.values()) _self._p_candidateRowCheck(c, scope, entry, phase)
  return materialize
    ? Object.freeze(
        [...c.after.entries.values()].map(entry =>
          Object.freeze({
            row: Object.freeze({ ...entry.row, ...entry.current }),
            actor: entry.binding ? (entry.binding.entity as unknown as AuthorityEntity) : null,
          }),
        ),
      )
    : Object.freeze([])
}

export function _m__p_releaseSuperseded(_self: AuthorityRuntimeReferences, keep?: object): void {
  const expired = new Set<AuthorityReferenceUniverse>()
  for (const [token, candidate] of _self._p_pending)
    if (
      token !== keep &&
      (candidate.applied
        ? candidate.after !== _self._p_state || candidate.appliedEpoch !== _self._p_epoch
        : candidate.before !== _self._p_state || candidate.baselineEpoch !== _self._p_epoch)
    ) {
      _self._p_pending.delete(token)
      _self._p_retired.add(token)
      allocationCandidates.delete(candidate.allocations)
      expired.add(candidate.before.universe)
      expired.add(candidate.universe)
    }
  const retained = new Set<AuthorityReferenceUniverse>()
  if (_self._p_state) retained.add(_self._p_state.universe)
  for (const candidate of _self._p_pending.values()) {
    retained.add(candidate.before.universe)
    retained.add(candidate.universe)
  }
  for (const universe of expired) if (!retained.has(universe)) universe.dispose()
}

export function _m__p_operation(_self: AuthorityRuntimeReferences, 
  token: object,
  operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'discard' | 'publish',
): void {
  const registration = joinedApply(joinedMapGet, _self._p_registrationUniverses, [token]) as
    | RegisteredUniverseWork
    | undefined
  if (registration) {
    _self._p_registrationOperation(registration, operation)
    return
  }
  const work = joinedApply(joinedMapGet, _self._p_joinedUniverses, [token]) as JoinedCaptureUniverseWork | undefined
  if (!work) {
    _self._p_operationBody(token, operation)
    return
  }
  if (operation === 'discard') {
    joinedCheck(
      !work.operating && _self._p_joinedSupplierDepth === 0 && !_self._p_joinedFrame,
      'joined discard requires its independent native cleanup boundary',
    )
    joinedCheck(work.phase !== 'applied', 'undo or publish joined Reference writes before discard')
    const c = joinedApply(joinedMapGet, _self._p_pending, [token]) as Candidate | undefined
    if (c) {
      if (c.planningRewinds)
        joinedApply(joinedSetEach, c.planningRewinds, [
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
      joinedApply(joinedWeakDelete, joinedAllocationCandidates, [c.allocations])
    }
    joinedApply(joinedMapDelete, _self._p_joinedUniverses, [token])
    if (c && !c.applied && c.universe !== c.before.universe) {
      const dispose = joinedValue(c.universe, 'dispose')
      joinedCheck(typeof dispose === 'function', 'genuine joined universe disposer required')
      joinedApply(dispose, c.universe, [])
    }
    return
  }
  const frame = _self._p_joinedFrame
  if (frame?.token === token && frame.failed()) throw frame.fault()
  try {
    _self._p_assertJoinedNativeDispatch()
    joinedCheck(!work.operating && _self._p_joinedSupplierDepth === 0, 'joined Reference phase is nonreentrant')
    joinedCheck(_self._p_joinedFrame?.token === token, 'joined Reference phase requires its fresh actual supplier scope')
    const candidate = joinedApply(joinedMapGet, _self._p_pending, [token]) as Candidate | undefined
    joinedCheck(candidate && candidate.joinedToken === token, 'joined Reference candidate was retired')
    if (operation === 'preflight') candidate.preflighted = false
    work.operating = true
    try {
      _self._p_operationBody(token, operation)
    } catch (error) {
      _self._p_joinedFrame?.latch(error)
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
  } catch (error) {
    if (frame?.token === token) frame.latch(error)
    throw error
  }
}

export function _m__p_operationBody(_self: AuthorityRuntimeReferences, 
  token: object,
  operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'discard' | 'publish',
): void {
  if (operation === 'discard' && (!_self._p_scope || _self._p_retired.has(token))) return
  const scope = _self._p_live(),
    c = _self._p_joinedFrame
      ? (joinedApply(joinedMapGet, _self._p_pending, [token]) as Candidate | undefined)
      : _self._p_pending.get(token)
  check(c, 'expired prepared registry')
  if (operation === 'discard') {
    _self._p_markPlanningRewind(c, 'discarded')
    _self._p_pending.delete(token)
    _self._p_retired.add(token)
    c.joinedToken || c.registrationToken
      ? joinedApply(joinedWeakDelete, joinedAllocationCandidates, [c.allocations])
      : allocationCandidates.delete(c.allocations)
    if (!c.applied && c.universe !== c.before.universe) c.universe.dispose()
    return
  }
  if (operation === 'preflight') {
    check(
      !c.applied && _self._p_state === c.before && _self._p_epoch === c.baselineEpoch,
      'prepared registry was superseded',
    )
    _self._p_members(c.before.universe, c.before.registry)
    _self._p_members(c.universe, c.registry)
    c.registration &&
      (c.registrationToken
        ? reviewManagerNativeRegistrationPreflight(
            scope.manager,
            c.registration,
            c.registry,
            _self._p_joinedFrame!.review,
          )
        : _self._p_joinedFrame
          ? callAuthorityReferenceSupplier<void>(_self._p_joinedFrame.review, c.registration, 'preflight', [])
          : c.registration.preflight())
    for (const entry of c.before.entries.values()) if (entry.binding) _self._p_checkBinding(entry.binding, false)
    if (c.captures) _self._p_reviewCaptures(c.captures)
    c.preflighted = true
    return
  }
  if (operation === 'apply') {
    check(
      c.preflighted &&
        !c.applied &&
        _self._p_state === c.before &&
        _self._p_epoch === c.baselineEpoch &&
        scope.manager.entities === c.registry,
      'registry apply requires prior preflight and final registration',
    )
    // Old lineage callbacks may expire when preceding birth metadata applies.
    // Their exact allocations must still be current; review only NEW scope.
    for (const entry of c.before.entries.values()) if (entry.binding) _self._p_checkBinding(entry.binding, false)
    _self._p_members(c.universe, c.registry)
    c.registration &&
      (c.registrationToken
        ? reviewManagerNativeRegistrationPreflight(
            scope.manager,
            c.registration,
            c.registry,
            _self._p_joinedFrame!.review,
          )
        : _self._p_joinedFrame
          ? callAuthorityReferenceSupplier<void>(_self._p_joinedFrame.review, c.registration, 'preflight', [])
          : c.registration.preflight())
    c.after = _self._p_installBindings(c.after, c.strictMaps, c)
    _self._p_state = c.after
    _self._p_spatialGeneration++
    if (c.captures?.report !== undefined) _self._p_lastObjectIdReport = c.captures.report
    _self._p_epoch++
    c.applied = true
    c.appliedEpoch = _self._p_epoch
    _self._p_markPlanningRewind(c, 'applied')
    _self._p_releaseSuperseded(token)
    return
  }
  if (operation === 'publish') {
    check(
      c.applied && !c.published && _self._p_state === c.after && _self._p_epoch === c.appliedEpoch,
      'registry publication was superseded',
    )
    c.published = true
    _self._p_markPlanningRewind(c, 'published')
    try {
      if (_self._p_joinedFrame)
        callAuthorityReferenceSupplier<void>(_self._p_joinedFrame.review, c.universe, 'publish', [
          _self._p_joinedFrame.review,
        ])
      else c.universe.publish()
    } finally {
      // ScriptEngine publishes without subsequently discarding. A retained
      // participant must keep only its scalar token, even if publication
      // reports a terminal failure. The installed universe remains owned.
      _self._p_pending.delete(token)
      _self._p_retired.add(token)
      c.joinedToken || c.registrationToken
        ? joinedApply(joinedWeakDelete, joinedAllocationCandidates, [c.allocations])
        : allocationCandidates.delete(c.allocations)
      if (c.before.universe !== c.universe) c.before.universe.dispose()
    }
    return
  }
  check(!c.published, 'published registry cannot roll back')
  if (!c.applied) {
    if (operation === 'rollback') {
      _self._p_markPlanningRewind(c, 'rolled-back')
      _self._p_pending.delete(token)
      _self._p_retired.add(token)
      c.joinedToken || c.registrationToken
        ? joinedApply(joinedWeakDelete, joinedAllocationCandidates, [c.allocations])
        : allocationCandidates.delete(c.allocations)
    }
    return
  }
  check(
    _self._p_state === c.after && _self._p_epoch === c.appliedEpoch && scope.manager.entities === c.registry,
    'registry rollback was superseded',
  )
  if (!_self._p_reviewRollbackBindings(c, scope))
    for (const entry of c.after.entries.values()) if (entry.binding) _self._p_checkBinding(entry.binding, false)
  if (operation === 'rollback') {
    _self._p_state = c.before
    _self._p_spatialGeneration++
    if (c.captures?.report !== undefined) _self._p_lastObjectIdReport = c.captures.beforeReport
    _self._p_epoch++
    _self._p_markPlanningRewind(c, 'rolled-back')
    _self._p_pending.delete(token)
    _self._p_retired.add(token)
    c.joinedToken || c.registrationToken
      ? joinedApply(joinedWeakDelete, joinedAllocationCandidates, [c.allocations])
      : allocationCandidates.delete(c.allocations)
    if (c.universe !== c.before.universe) c.universe.dispose()
  }
}
