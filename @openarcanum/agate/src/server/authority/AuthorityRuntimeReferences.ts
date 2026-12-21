import { authorityProfile } from '../../shared/profiler/runtime'
import {
  copyOwnedRegistryGeneration,
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
  registryMapSize,
  type OwnedRegistryGenerationToken,
} from '../../shared/entity/OwnedRegistryGeneration'
import {
  readAuthorityObjectLightSeedPopulationOperationMetadata as lightPopulationMetadata,
  isAuthorityObjectLightSeedPopulationOperationNative as lightPopulationNative,
  performAuthorityObjectLightSeedPopulationLoop as lightPopulationPerform,
  performAuthorityObjectLightSeedPopulationCurrentOriginalRow as lightPopulationOriginalRow,
  type AuthorityObjectLightSeedPopulationOperation,
  type AuthorityObjectLightSeedPopulationOperationMetadata,
} from './AuthorityObjectLights'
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
} from './AuthorityObjectLightSeeds'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  captureOriginalSourceHistoryPlanningLifetime,
  captureOriginalSourceHistoryPlanningChild,
  assertOriginalSourceHistoryPlanningChildLifetimes,
  assertOriginalSourceHistoryPlanningLifetime,
  disposeOriginalSourceHistoryPlanningLifetime,
  type OriginalSourceHistoryPlanningLifetime,
} from './OriginalSourceHistory'
import {
  captureOriginalRuntimeInitialRowsPlanningLifetime,
  assertOriginalRuntimeInitialRowsPlanningLifetime,
  disposeOriginalRuntimeInitialRowsPlanningLifetime,
  type OriginalRuntimeInitialRowsPlanningLifetime,
} from './OriginalRuntimeReferences'

import { createHash, randomBytes } from 'node:crypto'
import { types } from 'node:util'
import type ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type AuthorityBloodBirths from './AuthorityBloodBirths'
import {
  readAuthorityPendingBloodAllocation,
  assertAuthorityBloodReferenceBindings,
  readAuthorityBloodReferenceMember,
} from './AuthorityBloodBirths'
import type AuthorityProjectileBirths from './AuthorityProjectileBirths'
import { readAuthorityPendingProjectileAllocation } from './AuthorityProjectileBirths'
import type AuthorityItemTransactions from './AuthorityItemTransactions'
import {
  contributeAuthorityAllocationDraft,
  readAuthorityAllocationFinalCandidate,
  readAuthorityItemFinalCandidate,
} from './AuthorityItemTransactions'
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
import Entity from '../../shared/entity/Entity'
import {
  getFixedAllocationStructure,
  assertFixedAllocationStructureIdentity,
  captureFixedAllocationRegistryCheck,
  captureFixedAllocationOwnedRegistryCheck,
  isFixedAllocationStructureIdentityCallbackFree,
  type AuthorityFixedAllocationStructure,
} from './AuthorityFixedAllocationStructure'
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
} from '../../shared/entity/Manager'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import { sameAuthorityWorld } from './AuthorityWorldScope'
import {
  bindOriginalRuntimeInitialRowReview,
  readOriginalRuntimeInitialRows,
  readOriginalStaticTemporaryIds,
  type OriginalStaticTemporaryIds,
  isOriginalRuntimeInitialRowsMetadataCallbackFree,
  isOriginalRuntimeInitialRowMetadataCallbackFree,
  reviewOriginalRuntimeInitialRow,
  type OriginalRuntimeInitialRows,
} from './OriginalRuntimeReferences'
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
} from './AuthorityReferenceUniverse'
import {
  hasCommittedAuthorityReferenceRoster,
  reviewRetainedAuthorityReferenceRoster,
  type RetainedAuthorityReferenceMember,
} from './AuthorityReferenceUniverse'
import {
  captureOriginalNotificationWrites,
  type OriginalNotificationWrites,
  captureOriginalNotificationReference,
  recaptureOriginalNotificationReference,
  validateOriginalNotificationReference,
  type OriginalNotificationReference,
  type OriginalNotificationValidation,
} from './OriginalNotificationReferences'
import { getOriginalCurrentObjectId, originalObjectIdStaticDomain } from './OriginalCurrentObjectId'
import {
  isOriginalSourceHistoryTemporaryIdMetadataCallbackFree,
  readOriginalSourceHistoryTemporaryId,
  readOriginalSourceHistoryCache,
  type OriginalSourceHistory,
} from './OriginalSourceHistory'
import { lookupOriginalPermanentId, type OriginalPermanentIdLookupReport } from './OriginalPermanentIdLookup'
import AuthorityStaticReferenceQueries, {
  assertAuthorityStaticReferenceQueries,
} from './AuthorityStaticReferenceQueries'
import {
  readAuthoritySourceGroundRoutePrefixMetadata,
  performAuthoritySourceGroundRoutePrefix,
  type AuthoritySourceGroundRoutePrefixOperation,
  type AuthoritySourceGroundRoutePrefixMetadata,
} from './AuthoritySourceGroundOrder'

import Utils from '../../shared/misc/Utils'
import GameMap from '../../shared/map/GameMap'
import {
  callbackFreeMetadataOwn,
  callbackFreeMetadataArray,
  callbackFreeMetadataMap,
  callbackFreeMetadataAccessor,
  callbackFreeMetadataGlobals,
  callbackFreeMetadataWeakMap,
} from './AuthorityCallbackFreeMetadata'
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
} from './AuthorityRawPlanningData'
import {
  CODEC,
  JoinedMap,
  JoinedWeakMap,
  JoinedWeakRef,
  LIMIT,
  PROFILE,
  SpatialWeakMap,
  allocationCandidates,
  captureFreeze,
  captureOnlyJoins,
  captureWeakSet,
  check,
  discardJoinedPromise,
  handle,
  handleKey,
  joinedAllocationCandidates,
  joinedAllocationKinds,
  joinedApply,
  joinedArrayIteratorNext,
  joinedArrayIteratorPrototype,
  joinedArrayValues,
  joinedCheck,
  joinedCurrentParserDispatch,
  joinedDeref,
  joinedFaults,
  joinedFixedIteratorDispatch,
  joinedFreeze,
  joinedIsAsync,
  joinedIsPromise,
  joinedIsProxy,
  joinedIterator,
  joinedIteratorIdentity,
  joinedMapManager,
  joinedMapSize,
  joinedOwn,
  joinedPreparedReferences,
  joinedProto,
  joinedWeakAdd,
  joinedWeakGet,
  joinedWeakSet,
  namespace,
  planningApply,
  planningDeref,
  planningPreparedReferences,
  planningWeakDelete,
  planningWeakGet,
  planningWeakSet,
  preparedCaptureJoins,
  registrationNativeMapRequests,
  revisionMethodIs,
  routePrefixEnvironmentCurrent,
  routePrefixPerform,
  spatialApply,
  text,
  type AllocationRowReader,
  type AuthorityPendingBloodReference,
  type AuthorityPendingProjectileReference,
  type AuthorityRuntimeCaptureBatch,
  type AuthorityRuntimeCaptureCommitPhase,
  type AuthorityRuntimeCaptureRequest,
  type AuthorityRuntimeCapturedUniversePhase,
  type AuthorityRuntimeCurrentObjectState,
  type AuthorityRuntimeReferenceBoundLightSeedOperation,
  type AuthorityRuntimeReferenceCacheInsertion,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidatePhase,
  type AuthorityRuntimeReferenceCandidateRow,
  type AuthorityRuntimeReferenceCaptureSupplierReview,
  type AuthorityRuntimeReferenceExecution,
  type AuthorityRuntimeReferencePlanningPopulation,
  type AuthorityRuntimeReferencePlanningRewind,
  type AuthorityRuntimeReferencePlanningRows,
  type AuthorityRuntimeReferencePopulationReview,
  type AuthorityRuntimeReferenceRegistrationNativeMapInvocation,
  type AuthorityRuntimeReferenceRegistrationNativeMapRequest,
  type AuthorityRuntimeReferenceRow,
  type AuthorityRuntimeReferenceSnapshot,
  type AuthorityRuntimeReferenceSpatialMember,
  type AuthorityRuntimeReferenceSpatialSnapshot,
  type AuthorityRuntimeReferenceSpatialView,
  type Binding,
  type CacheCoverageMemo,
  type CacheIdentity,
  type Candidate,
  type CandidateCapture,
  type CaptureCommitWork,
  type CaptureField,
  type CaptureWork,
  type CurrentAllocationSelection,
  type CurrentRevisionSelection,
  type Entry,
  type FixedPopulationChecks,
  type GroundPopulationReview,
  type JoinedCaptureSupplierFrame,
  type JoinedCaptureUniverseWork,
  type PendingBirthAllocation,
  type PendingBirthKind,
  type PendingBirthReference,
  type PendingBirthReferenceRow,
  type PendingBirthReferenceScope,
  type PlanningPopulation,
  type PopulationReview,
  type PreparedRuntimeReferenceCaptures,
  type PreparedRuntimeReferences,
  type ReferencePlanningRewind,
  type RegisteredUniverseWork,
  type RegistrationFixedBindingRun,
  type RegistrationFixedCurrentAllocation,
  type RegistrationFixedCurrentBinding,
  type RegistrationFixedCurrentRevision,
  type RegistrationFixedInstalledBindingRun,
  type RegistrationFixedRollbackBindingRun,
  type RegistrationFixedSelectedAllocation,
  type RegistrationFixedUniverseRead,
  type RegistrationInstallBindingsRun,
  type RegistrationLightSeedPopulationRead,
  type RegistrationNativeMapContext,
  type RegistrationNativeMapRead,
  type RouteNativePrefixSelection,
  type Scope,
  type SelectedAllocationSelection,
  type SpatialView,
  type State,
} from './runtime-references/support'
import {
  _m__p_assertBirthScope as __p_assertBirthScopeImpl,
  _m_reserveProjectileReference as _reserveProjectileReferenceImpl,
  _m_reserveBloodReference as _reserveBloodReferenceImpl,
  _m__p_reserveBirthReference as __p_reserveBirthReferenceImpl,
  _m__p_pendingBirth as __p_pendingBirthImpl,
  _m__p_assertPendingBirthOwner as __p_assertPendingBirthOwnerImpl,
  _m__p_capturePendingBirthGoalNotification as __p_capturePendingBirthGoalNotificationImpl,
  _m__p_birthBuildScope as __p_birthBuildScopeImpl,
  _m__p_live as __p_liveImpl,
  _m__p_members as __p_membersImpl,
  _m__p_membersBody as __p_membersBodyImpl,
  _m__p_joinedMapValue as __p_joinedMapValueImpl,
  _m__p_registrationNativeMapInvocation as __p_registrationNativeMapInvocationImpl,
  _m_readRegistrationNativeMapInvocation as _readRegistrationNativeMapInvocationImpl,
  _m_performRegistrationNativeMapInvocation as _performRegistrationNativeMapInvocationImpl,
  _m__p_joinedBindingData as __p_joinedBindingDataImpl,
  _m__p_binding as __p_bindingImpl,
  _m__p_bindingBody as __p_bindingBodyImpl,
  _m__p_checkBinding as __p_checkBindingImpl,
  _m__p_checkBindingBody as __p_checkBindingBodyImpl,
  _m__p_fixedCurrentBindingEligible as __p_fixedCurrentBindingEligibleImpl,
  _m__p_currentAllocationProjectionData as __p_currentAllocationProjectionDataImpl,
  _m__p_fixedCurrentRevisionSelection as __p_fixedCurrentRevisionSelectionImpl,
  _m__p_performFixedCurrentRevision as __p_performFixedCurrentRevisionImpl,
  _m__p_reviewFixedCurrentRevision as __p_reviewFixedCurrentRevisionImpl,
  _m__p_fixedCurrentAllocationSelection as __p_fixedCurrentAllocationSelectionImpl,
  _m__p_performFixedCurrentAllocation as __p_performFixedCurrentAllocationImpl,
  _m__p_reviewFixedCurrentAllocation as __p_reviewFixedCurrentAllocationImpl,
  _m__p_performFixedCurrentBinding as __p_performFixedCurrentBindingImpl,
  _m__p_reviewFixedCurrentBinding as __p_reviewFixedCurrentBindingImpl,
  _m__p_performFixedUniverseRead as __p_performFixedUniverseReadImpl,
  _m__p_reviewFixedUniverse as __p_reviewFixedUniverseImpl,
  _m__p_allocate as __p_allocateImpl,
  _m__p_rowBinding as __p_rowBindingImpl,
  _m__p_initialCurrent as __p_initialCurrentImpl,
} from './runtime-references/methods-1'
import {
  _m__p_build as __p_buildImpl,
  _m__p_certifiedCache as __p_certifiedCacheImpl,
  _m__p_stateValue as __p_stateValueImpl,
  _m__p_samePrototype as __p_samePrototypeImpl,
  _m__p_assertCacheCoverage as __p_assertCacheCoverageImpl,
  _m__p_reviewCacheCoverage as __p_reviewCacheCoverageImpl,
  _m__p_cacheSet as __p_cacheSetImpl,
  _m__p_installBindings as __p_installBindingsImpl,
  _m__p_valid as __p_validImpl,
  _m__p_routePrefixSelection as __p_routePrefixSelectionImpl,
  _m__p_routePrefixCurrent as __p_routePrefixCurrentImpl,
  _m__p_routePrefixInteriorCurrent as __p_routePrefixInteriorCurrentImpl,
  _m_reviewRoutePrefixOperation as _reviewRoutePrefixOperationImpl,
  _m__p_allocationRowBody as __p_allocationRowBodyImpl,
  _m__p_reviewCurrentPopulation as __p_reviewCurrentPopulationImpl,
  _m_reviewRetainedGroundPopulation as _reviewRetainedGroundPopulationImpl,
  _m__p_markPlanningRewind as __p_markPlanningRewindImpl,
  _m_preparePlanningRewind as _preparePlanningRewindImpl,
  _m_assertPlanningRewindCandidate as _assertPlanningRewindCandidateImpl,
  _m_rebasePlanningAfterRewind as _rebasePlanningAfterRewindImpl,
  _m_assertPlanningRewindJoin as _assertPlanningRewindJoinImpl,
  _m__p_planningLive as __p_planningLiveImpl,
  _m__p_spatialParent as __p_spatialParentImpl,
  _m_captureSpatialView as _captureSpatialViewImpl,
  _m__p_spatialView as __p_spatialViewImpl,
  _m_readSpatialMember as _readSpatialMemberImpl,
  _m_disposeSpatialView as _disposeSpatialViewImpl,
  _m_capturePlanningPopulation as _capturePlanningPopulationImpl,
  _m__p_planningGroundHistory as __p_planningGroundHistoryImpl,
  _m_assertPlanningPopulation as _assertPlanningPopulationImpl,
  _m__p_assertPlanningPopulationData as __p_assertPlanningPopulationDataImpl,
  _m_disposePlanningPopulation as _disposePlanningPopulationImpl,
  _m_createPopulationReview as _createPopulationReviewImpl,
  _m_capturePopulationFixedAllocationCheck as _capturePopulationFixedAllocationCheckImpl,
  _m__p_assertPopulationReview as __p_assertPopulationReviewImpl,
  _m__p_readbackPopulationBinding as __p_readbackPopulationBindingImpl,
  _m__p_resolve as __p_resolveImpl,
  _m_lookupCurrent as _lookupCurrentImpl,
  _m_lookupNative as _lookupNativeImpl,
} from './runtime-references/methods-2'
import {
  _m_validateNotification as _validateNotificationImpl,
  _m__p_map as __p_mapImpl,
  _m__p_validateCurrentRow as __p_validateCurrentRowImpl,
  _m__p_restoreInsertions as __p_restoreInsertionsImpl,
  _m__p_captureEntry as __p_captureEntryImpl,
  _m__p_captureField as __p_captureFieldImpl,
  _m_prepareCapturesCommit as _prepareCapturesCommitImpl,
  _m_assertCapturesCommit as _assertCapturesCommitImpl,
  _m__p_captureCommitOperation as __p_captureCommitOperationImpl,
  _m_prepareCaptures as _prepareCapturesImpl,
  _m__p_readCurrentObjectId as __p_readCurrentObjectIdImpl,
  _m__p_captureHost as __p_captureHostImpl,
  _m_peekBloodBirthGoalNotification as _peekBloodBirthGoalNotificationImpl,
  _m_peekPcCorpseDeathNotification as _peekPcCorpseDeathNotificationImpl,
  _m_peekNpcCorpseDeathNotification as _peekNpcCorpseDeathNotificationImpl,
  _m_peekCritterGoalNotification as _peekCritterGoalNotificationImpl,
  _m_peekDestroyed as _peekDestroyedImpl,
  _m__p_captureCandidate as __p_captureCandidateImpl,
  _m_prepareCapturedUniverse as _prepareCapturedUniverseImpl,
  _m__p_assertJoinedNativeDispatch as __p_assertJoinedNativeDispatchImpl,
  _m_withCapturedUniverse as _withCapturedUniverseImpl,
  _m_assertCapturedUniverse as _assertCapturedUniverseImpl,
  _m_assertCapturedUniverseBeforeRevision as _assertCapturedUniverseBeforeRevisionImpl,
  _m_matchesCapturedGroundBeforeRevision as _matchesCapturedGroundBeforeRevisionImpl,
  _m__p_joinedReview as __p_joinedReviewImpl,
  _m__p_assertJoinedUnchanged as __p_assertJoinedUnchangedImpl,
  _m_prepareRegistrationUniverse as _prepareRegistrationUniverseImpl,
  _m__p_registrationWork as __p_registrationWorkImpl,
  _m__p_assertRegistrationUniverseState as __p_assertRegistrationUniverseStateImpl,
  _m_withRegistrationUniverse as _withRegistrationUniverseImpl,
  _m_assertRegistrationCandidateScope as _assertRegistrationCandidateScopeImpl,
  _m_reviewRegistrationCurrentSupplier as _reviewRegistrationCurrentSupplierImpl,
  _m__p_registrationOperation as __p_registrationOperationImpl,
  _m_prepareUniverse as _prepareUniverseImpl,
  _m__p_prepare as __p_prepareImpl,
  _m__p_joinedCandidateRead as __p_joinedCandidateReadImpl,
  _m__p_candidateState as __p_candidateStateImpl,
  _m__p_candidateMember as __p_candidateMemberImpl,
} from './runtime-references/methods-3'
import {
  _m__p_fixedSelectedAllocationSelection as __p_fixedSelectedAllocationSelectionImpl,
  _m__p_fixedSelectedAllocationLease as __p_fixedSelectedAllocationLeaseImpl,
  _m__p_performFixedSelectedAllocation as __p_performFixedSelectedAllocationImpl,
  _m__p_reviewFixedSelectedAllocation as __p_reviewFixedSelectedAllocationImpl,
  _m__p_candidateSelectedState as __p_candidateSelectedStateImpl,
  _m__p_candidateSelectedMember as __p_candidateSelectedMemberImpl,
  _m__p_candidateSelectedMemberBody as __p_candidateSelectedMemberBodyImpl,
  _m__p_candidateKey as __p_candidateKeyImpl,
  _m__p_candidateRowCheck as __p_candidateRowCheckImpl,
  _m__p_installBindingRow as __p_installBindingRowImpl,
  _m__p_installBindingsRunScope as __p_installBindingsRunScopeImpl,
  _m__p_installBindingsRunRow as __p_installBindingsRunRowImpl,
  _m__p_performInstallBindingsRun as __p_performInstallBindingsRunImpl,
  _m__p_reviewInstallBindingsRun as __p_reviewInstallBindingsRunImpl,
  _m__p_reviewInstallBindings as __p_reviewInstallBindingsImpl,
  _m__p_installedBindingRunScope as __p_installedBindingRunScopeImpl,
  _m__p_installedBindingRunRow as __p_installedBindingRunRowImpl,
  _m__p_fixedInstalledBindingLease as __p_fixedInstalledBindingLeaseImpl,
  _m__p_performFixedInstalledBindingRun as __p_performFixedInstalledBindingRunImpl,
  _m__p_reviewFixedInstalledBindingRun as __p_reviewFixedInstalledBindingRunImpl,
  _m__p_reviewInstalledBindings as __p_reviewInstalledBindingsImpl,
  _m__p_rollbackBindingRunScope as __p_rollbackBindingRunScopeImpl,
  _m__p_rollbackBindingRunRow as __p_rollbackBindingRunRowImpl,
  _m__p_performFixedRollbackBindingRun as __p_performFixedRollbackBindingRunImpl,
  _m__p_reviewFixedRollbackBindingRun as __p_reviewFixedRollbackBindingRunImpl,
  _m__p_reviewRollbackBindings as __p_reviewRollbackBindingsImpl,
  _m__p_fixedBindingRunScope as __p_fixedBindingRunScopeImpl,
  _m__p_fixedBindingRunRow as __p_fixedBindingRunRowImpl,
  _m__p_performFixedBindingRun as __p_performFixedBindingRunImpl,
  _m__p_reviewFixedBindingRun as __p_reviewFixedBindingRunImpl,
  _m__p_candidateRows as __p_candidateRowsImpl,
  _m__p_releaseSuperseded as __p_releaseSupersededImpl,
  _m__p_operation as __p_operationImpl,
  _m__p_operationBody as __p_operationBodyImpl,
} from './runtime-references/methods-4'
import {
  _m_prepareRestore as _prepareRestoreImpl,
  _m_dispose as _disposeImpl,
  _m__p_lightSeedPopulationScope as __p_lightSeedPopulationScopeImpl,
  _m__p_lightSeedNoOtherPermissions as __p_lightSeedNoOtherPermissionsImpl,
  _m__p_lightSeedClearPermissions as __p_lightSeedClearPermissionsImpl,
  _m__p_lightSeedPost as __p_lightSeedPostImpl,
  _m_readLightSeedPopulation as _readLightSeedPopulationImpl,
  _m__p_performLightSeedOrdinaryBody as __p_performLightSeedOrdinaryBodyImpl,
  _m__p_performLightSeedPopulation as __p_performLightSeedPopulationImpl,
  _m__p_boundLightSeed as __p_boundLightSeedImpl,
  _m_assertBoundLightSeedRow as _assertBoundLightSeedRowImpl,
  _m_reviewBoundLightSeedPopulationRow as _reviewBoundLightSeedPopulationRowImpl,
  _m__p_readBoundLightSeedRevision as __p_readBoundLightSeedRevisionImpl,
  _m_readBoundLightSeedSelectedRow as _readBoundLightSeedSelectedRowImpl,
  _m_assertBoundLightSeedFactsTail as _assertBoundLightSeedFactsTailImpl,
  _m_reviewBoundLightSeedFactsTail as _reviewBoundLightSeedFactsTailImpl,
} from './runtime-references/methods-5'
export {
  assertAuthorityRuntimeReferenceCandidate,
  assertAuthorityRuntimeReferenceCapturesCommitJoined,
  assertAuthorityRuntimeReferenceCapturesJoined,
  readAuthorityRuntimeReferenceCandidate,
  readAuthorityRuntimeReferenceCandidateKey,
  readAuthorityRuntimeReferenceCandidateMember,
  readAuthorityRuntimeReferenceCandidateSelectedMember,
  type AuthorityPendingBloodReference,
  type AuthorityPendingProjectileReference,
  type AuthorityRuntimeCaptureBatch,
  type AuthorityRuntimeCaptureCommitPhase,
  type AuthorityRuntimeCaptureRequest,
  type AuthorityRuntimeCapturedUniversePhase,
  type AuthorityRuntimeCurrentObjectState,
  type AuthorityRuntimeReferenceBoundLightSeedOperation,
  type AuthorityRuntimeReferenceCacheInsertion,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidatePhase,
  type AuthorityRuntimeReferenceCandidateRow,
  type AuthorityRuntimeReferenceCaptureSupplierReview,
  type AuthorityRuntimeReferenceExecution,
  type AuthorityRuntimeReferenceLookup,
  type AuthorityRuntimeReferencePlanningPopulation,
  type AuthorityRuntimeReferencePlanningRewind,
  type AuthorityRuntimeReferencePlanningRow,
  type AuthorityRuntimeReferencePlanningRows,
  type AuthorityRuntimeReferencePopulationReview,
  type AuthorityRuntimeReferenceRegistrationNativeMapInvocation,
  type AuthorityRuntimeReferenceRegistrationNativeMapRequest,
  type AuthorityRuntimeReferenceRow,
  type AuthorityRuntimeReferenceSnapshot,
  type AuthorityRuntimeReferenceSpatialMember,
  type AuthorityRuntimeReferenceSpatialRow,
  type AuthorityRuntimeReferenceSpatialSnapshot,
  type AuthorityRuntimeReferenceSpatialView,
  type PreparedRuntimeReferenceCaptures,
  type PreparedRuntimeReferences,
} from './runtime-references/support'

export default class AuthorityRuntimeReferences {
  readonly identity: string
  _p_scope: Scope | null
  // Immutable source-only SEC counters. No native cache/Find history follows
  // from this narrower certificate; current IDs remain lazily initialized.
  readonly _p_staticTemporaryIds = new Map<string, number>()
  _p_state: State | null = null
  _p_epoch = 0
  _p_spatialGeneration = 0
  _p_spatialViews = new SpatialWeakMap<object, SpatialView>()
  _p_pending = new Map<object, Candidate>()
  _p_birthScopes = new WeakMap<ScriptTransactionDraft, PendingBirthReferenceScope>()
  _p_birthPending = new Set<PendingBirthReferenceScope>()
  _p_birthTokens = new WeakMap<
    PendingBirthReference,
    { scope: WeakRef<PendingBirthReferenceScope>; row: WeakRef<PendingBirthReferenceRow> }
  >()
  // Issued provisional identities never alias after cancellation/retry. These
  // are private lifetime serials, not gameplay RNG or a committed pool write.
  _p_birthGenerationFloor = 1
  _p_birthIncarnationFloor = 1
  _p_retired = new WeakSet<object>()
  _p_poolNext = new WeakMap<OriginalObjectPool, number>()
  _p_allocationTokens = new WeakMap<State, object>()
  readonly _p_installedHandleKeys = new WeakMap<OriginalObjectHandle, string>()
  readonly _p_cacheCoverageMemos = new JoinedWeakMap<State, CacheCoverageMemo>()
  _p_routeNativePrefix: RouteNativePrefixSelection | null = null
  _p_allocationRowProjections = new WeakMap<
    Entry,
    {
      readonly row: AuthorityRuntimeReferenceRow
      readonly current: AuthorityRuntimeCurrentObjectState
      readonly value: AuthorityRuntimeReferenceCandidateRow
    }
  >()
  _p_populationReviews = new WeakMap<AuthorityRuntimeReferencePopulationReview, PopulationReview>()
  readonly _p_populationFixedChecks = new JoinedWeakMap<State, FixedPopulationChecks>()
  _p_planningRewinds = new WeakMap<object, ReferencePlanningRewind>()
  _p_planningPopulations = new WeakMap<object, PlanningPopulation>()
  _p_planningOpen = new Set<AuthorityRuntimeReferencePlanningPopulation>()
  _p_populationBusy = false
  _p_objectIdBusy = false
  _p_nativeLookupBusy = false
  _p_lastObjectIdReport: Readonly<{ reason: string; key: string; rawObjectId: string }> | null = null
  _p_lastLookupReport: Readonly<{ reason: OriginalPermanentIdLookupReport; rawObjectId: string }> | null = null
  _p_captureBatches = new WeakMap<object, CaptureWork>()
  _p_captureCommit: CaptureCommitWork | null = null
  _p_captureScopeManager: Manager | null = null
  _p_captureCommitPreparing = false
  _p_captureCommits = new Map<object, CaptureCommitWork>()
  _p_joinedUniverses = new JoinedMap<object, JoinedCaptureUniverseWork>()
  // Allocating registration is a distinct role. It never carries a CAP batch
  // and cannot grant the unchanged-allocation Route/Ground exemptions.
  _p_registrationUniverses = new JoinedMap<object, RegisteredUniverseWork>()
  _p_registrationPreparing = false
  _p_joinedPreparing = false
  _p_joinedFrame: JoinedCaptureSupplierFrame | null = null
  _p_joinedSupplierDepth = 0
  _p_registrationNativeMapContext: RegistrationNativeMapContext | null = null
  _p_registrationNativeMapRead: RegistrationNativeMapRead | null = null
  _p_registrationInstallBindingsRun: RegistrationInstallBindingsRun | null = null
  _p_registrationInstallBindingsExecuting: RegistrationInstallBindingsRun | null = null
  _p_registrationFixedInstalledBindingRun: RegistrationFixedInstalledBindingRun | null = null
  _p_registrationFixedInstalledBindingExecuting: RegistrationFixedInstalledBindingRun | null = null
  _p_registrationFixedRollbackBindingRun: RegistrationFixedRollbackBindingRun | null = null
  _p_registrationFixedRollbackBindingExecuting: RegistrationFixedRollbackBindingRun | null = null
  _p_registrationFixedBindingRun: RegistrationFixedBindingRun | null = null
  _p_registrationFixedBindingExecuting: RegistrationFixedBindingRun | null = null
  _p_registrationFixedUniverseRead: RegistrationFixedUniverseRead | null = null
  _p_registrationFixedCurrentBinding: RegistrationFixedCurrentBinding | null = null
  _p_registrationFixedCurrentBindingExecuting: RegistrationFixedCurrentBinding | null = null
  _p_registrationFixedCurrentAllocation: RegistrationFixedCurrentAllocation | null = null
  _p_registrationFixedCurrentAllocationExecuting: RegistrationFixedCurrentAllocation | null = null
  _p_registrationFixedSelectedAllocation: RegistrationFixedSelectedAllocation | null = null
  _p_registrationFixedSelectedAllocationExecuting: RegistrationFixedSelectedAllocation | null = null
  _p_registrationFixedCurrentRevision: RegistrationFixedCurrentRevision | null = null
  _p_registrationFixedCurrentRevisionExecuting: RegistrationFixedCurrentRevision | null = null
  _p_joinedScopeRaw: AuthorityRawPlanningData | null = null
  _p_joinedBindingRaw: AuthorityRawPlanningData | null = null
  constructor(options: {
    manager: Manager
    maps: ReadonlyMap<string, AuthorityMap>
    universe: AuthorityReferenceUniverse
    initialRows?: OriginalRuntimeInitialRows
    sourceHistory?: OriginalSourceHistory
    staticTemporaryIds?: OriginalStaticTemporaryIds
    contentIdentity?: string
    namespace?: string
    currentMap?: () => { readonly mapId: string; readonly nativeMapId: number }
  }) {
    check(
      options.manager instanceof Manager &&
        options.manager.gameEngine.options.headless === true &&
        options.manager.systems.size === 0,
      'real headless Manager required',
    )
    const mapRows = [...options.maps]
    check(
      mapRows.length > 0 &&
        mapRows.length <= 64 &&
        new Set(mapRows.map(row => row[1])).size === mapRows.length &&
        mapRows.every(
          ([id, map]) =>
            id === map.id &&
            map.entityManager === (options.manager as unknown) &&
            sameAuthorityWorld(mapRows[0]![1], map),
        ),
      'canonical world maps required',
    )
    check(
      options.currentMap === undefined ||
        (typeof options.currentMap === 'function' &&
          !types.isProxy(options.currentMap) &&
          !types.isAsyncFunction(options.currentMap)),
      'synchronous current-map capability required',
    )
    const sourceCache = new Map<string, Readonly<{ mapId: string; rawObjectId: string }>>()
    if (options.staticTemporaryIds) {
      check(
        options.initialRows && !options.sourceHistory,
        'static TEMP_ID certificate requires exact initial rows and a single history policy',
      )
      for (const row of readOriginalStaticTemporaryIds(
        options.staticTemporaryIds,
        options.initialRows,
        options.manager,
      ))
        this._p_staticTemporaryIds.set(row.key, row.temporaryId)
    }
    this._p_scope = {
      manager: options.manager,
      maps: options.maps,
      mapRows,
      sourceRows: options.initialRows,
      sourceHistory: options.sourceHistory,
      sourceCache,
      currentMap: options.currentMap,
    }
    // Retain the genuine initial identity before currentMap can observe its
    // method receiver. The escaped Scope is never its own authority for this.
    this._p_captureScopeManager = this._p_scope.manager
    const joinedScopeRaw = createAuthorityRawPlanningData()
    try {
      for (const key of ['manager', 'maps', 'mapRows', 'sourceRows', 'sourceHistory', 'sourceCache', 'currentMap'])
        readAuthorityRawPlanningOwn(joinedScopeRaw, this._p_scope, key)
      const joinedRows = readAuthorityRawPlanningArray(joinedScopeRaw, this._p_scope.mapRows)
      check(joinedRows.length <= 64, 'bounded joined map topology required')
      for (let i = 0; i < joinedRows.length; i++) readAuthorityRawPlanningArray(joinedScopeRaw, joinedRows[i])
      this._p_joinedScopeRaw = joinedScopeRaw
    } catch {
      disposeAuthorityRawPlanningData(joinedScopeRaw)
    } // legacy admission is unchanged; the new joined mode remains unavailable
    if (options.sourceHistory) {
      check(options.initialRows, 'source history requires admitted initial rows')
      const certificate = readOriginalSourceHistoryCache(options.sourceHistory, options.initialRows, options.manager)
      for (const map of certificate.maps)
        for (const operation of [...map.mobile, ...map.sectors.flatMap(sector => sector.insertions)]) {
          if (operation.operation !== 'insert' || operation.rowKey === null) continue
          const row = reviewOriginalRuntimeInitialRow(options.initialRows, operation.rowKey)
          check(
            row.mapId === map.mapId &&
              row.kind !== 'prototype' &&
              row.rawObjectId === operation.rawObjectId &&
              decodeOriginalObjectId(Buffer.from(operation.rawObjectId, 'hex')).kind === 'guid',
            'source cache certificate differs from exact initial row',
          )
          const previous = sourceCache.get(row.key)
          check(
            !previous || (previous.mapId === map.mapId && previous.rawObjectId === operation.rawObjectId),
            'conflicting source cache certificate',
          )
          sourceCache.set(row.key, Object.freeze({ mapId: map.mapId, rawObjectId: operation.rawObjectId }))
        }
    }
    const rows = this._p_members(options.universe, options.manager.entities),
      world = namespace(options.namespace ?? randomBytes(16).toString('hex'))
    const identityParts: unknown[] = [
      PROFILE,
      CODEC,
      text(options.contentIdentity ?? options.universe.identity),
      options.initialRows?.identity ?? null,
      options.sourceHistory?.identity ?? null,
      mapRows.map(row => row[0]),
    ]
    if (options.staticTemporaryIds) identityParts.push(options.staticTemporaryIds.identity)
    this.identity = createHash('sha256').update(JSON.stringify(identityParts)).digest('hex')
    const built = this._p_build(null, options.manager.entities, options.universe, rows, world)
    this._p_state = this._p_installBindings(built)
  }
  _p_assertBirthScope(work: PendingBirthReferenceScope) {
    return __p_assertBirthScopeImpl(this, work)
  }
  _p_discardBirthScope(work: PendingBirthReferenceScope): void {
    if (work.phase === 'discarded' || work.phase === 'published') return
    check(work.phase !== 'applied', 'undo birth Reference metadata before discard')
    work.phase = 'discarded'
    this._p_birthPending.delete(work)
    const draft = work.draft.deref()
    if (draft) this._p_birthScopes.delete(draft)
    work.rows.clear()
  }
  reserveProjectileReference(owner: AuthorityProjectileBirths, id: string, draft: ScriptTransactionDraft) {
    return _reserveProjectileReferenceImpl(this, owner, id, draft)
  }
  reserveBloodReference(owner: AuthorityBloodBirths, id: string, draft: ScriptTransactionDraft) {
    return _reserveBloodReferenceImpl(this, owner, id, draft)
  }
  /** One actual pool fork and monotonic reservation domain for every birth
   * kind in this draft. The two defining owner routes above stay separate. */
  _p_reserveBirthReference(kind: PendingBirthKind, owner: AuthorityProjectileBirths | AuthorityBloodBirths, id: string, draft: ScriptTransactionDraft, proof: PendingBirthAllocation) {
    return __p_reserveBirthReferenceImpl(this, kind, owner, id, draft, proof)
  }
  _p_pendingBirth(kind: PendingBirthKind, token: PendingBirthReference, draft: ScriptTransactionDraft) {
    return __p_pendingBirthImpl(this, kind, token, draft)
  }
  readPendingProjectileReference(token: AuthorityPendingProjectileReference, draft: ScriptTransactionDraft) {
    return this._p_readPendingBirth('projectile', token, draft)
  }
  readPendingBloodReference(token: AuthorityPendingBloodReference, draft: ScriptTransactionDraft) {
    return this._p_readPendingBirth('blood', token, draft)
  }
  _p_readPendingBirth(kind: PendingBirthKind, token: PendingBirthReference, draft: ScriptTransactionDraft) {
    const { row } = this._p_pendingBirth(kind, token, draft)
    return Object.freeze({
      row: row.row,
      registered: false as const,
      executable: false as const,
      pendingPoolLifetimeVerified: true as const,
    })
  }
  assertPendingProjectileReferenceOwner(
    token: AuthorityPendingProjectileReference,
    draft: ScriptTransactionDraft,
    owner: AuthorityProjectileBirths,
    id: string,
  ): void {
    this._p_assertPendingBirthOwner('projectile', token, draft, owner, id)
  }
  assertPendingBloodReferenceOwner(
    token: AuthorityPendingBloodReference,
    draft: ScriptTransactionDraft,
    owner: AuthorityBloodBirths,
    id: string,
  ): void {
    this._p_assertPendingBirthOwner('blood', token, draft, owner, id)
  }
  _p_assertPendingBirthOwner(kind: PendingBirthKind, token: PendingBirthReference, draft: ScriptTransactionDraft, owner: AuthorityProjectileBirths | AuthorityBloodBirths, id: string) {
    return __p_assertPendingBirthOwnerImpl(this, kind, token, draft, owner, id)
  }
  capturePendingProjectileGoalNotification(
    token: AuthorityPendingProjectileReference,
    draft: ScriptTransactionDraft,
  ): OriginalNotificationWrites {
    return this._p_capturePendingBirthGoalNotification('projectile', token, draft)
  }
  capturePendingBloodGoalNotification(
    token: AuthorityPendingBloodReference,
    draft: ScriptTransactionDraft,
  ): OriginalNotificationWrites {
    return this._p_capturePendingBirthGoalNotification('blood', token, draft)
  }
  _p_capturePendingBirthGoalNotification(kind: PendingBirthKind, token: PendingBirthReference, draft: ScriptTransactionDraft) {
    return __p_capturePendingBirthGoalNotificationImpl(this, kind, token, draft)
  }
  _p_birthBuildScope(before: State | null, registration?: StagedEntityRegistration) {
    return __p_birthBuildScopeImpl(this, before, registration)
  }
  _p_live() {
    return __p_liveImpl(this)
  }
  _p_members(universe: AuthorityReferenceUniverse, registry: ReadonlyMap<string, Entity>, supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview) {
    return __p_membersImpl(this, universe, registry, supplierReview)
  }
  _p_membersBody(universe: AuthorityReferenceUniverse, registry: ReadonlyMap<string, Entity>, scope: Scope, supplierReview: AuthorityRuntimeReferenceCaptureSupplierReview | undefined, native: boolean) {
    return __p_membersBodyImpl(this, universe, registry, scope, supplierReview, native)
  }
  _p_joinedMapValue<K, V>(map: ReadonlyMap<K, V>, key: K) {
    return __p_joinedMapValueImpl(this, map, key)
  }
  _p_registrationNativeMapInvocation(request: AuthorityRuntimeReferenceRegistrationNativeMapRequest, nonce: object) {
    return __p_registrationNativeMapInvocationImpl(this, request, nonce)
  }
  readRegistrationNativeMapInvocation(request: AuthorityRuntimeReferenceRegistrationNativeMapRequest, nonce: object) {
    return _readRegistrationNativeMapInvocationImpl(this, request, nonce)
  }
  performRegistrationNativeMapInvocation(request: AuthorityRuntimeReferenceRegistrationNativeMapRequest, nonce: object) {
    return _performRegistrationNativeMapInvocationImpl(this, request, nonce)
  }
  _p_joinedBindingData(member: AuthorityReferenceUniverseMember) {
    return __p_joinedBindingDataImpl(this, member)
  }
  _p_binding(member: AuthorityReferenceUniverseMember, registry: ReadonlyMap<string, Entity>, registration?: StagedEntityRegistration) {
    return __p_bindingImpl(this, member, registry, registration)
  }
  _p_bindingBody(member: AuthorityReferenceUniverseMember, registry: ReadonlyMap<string, Entity>, registration?: StagedEntityRegistration) {
    return __p_bindingBodyImpl(this, member, registry, registration)
  }
  _p_checkBinding(binding: Binding, review: boolean, supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview, retainedRegistry?: ReadonlyMap<string, Entity>) {
    return __p_checkBindingImpl(this, binding, review, supplierReview, retainedRegistry)
  }
  _p_checkBindingBody(binding: Binding, review: boolean, supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview, retainedRegistry?: ReadonlyMap<string, Entity>) {
    return __p_checkBindingBodyImpl(this, binding, review, supplierReview, retainedRegistry)
  }
  /** Selected CURRENT binding only. Pool/handle and row-projection operations
   * remain outside this kernel and retain their ordinary defining owners. */
  _p_fixedCurrentBindingEligible(binding: Binding, requireProtocol = true) {
    return __p_fixedCurrentBindingEligibleImpl(this, binding, requireProtocol)
  }
  /** Projection dispatch only. All source values are reread fresh; this
   * neither caches a world verdict nor returns the private projection table. */
  _p_currentAllocationProjectionData(entry: Entry, binding: Binding) {
    return __p_currentAllocationProjectionDataImpl(this, entry, binding)
  }
  _p_fixedCurrentRevisionSelection() {
    return __p_fixedCurrentRevisionSelectionImpl(this)
  }
  _p_performFixedCurrentRevision(read: RegistrationFixedCurrentRevision, native: boolean) {
    return __p_performFixedCurrentRevisionImpl(this, read, native)
  }
  static _p_fixedCurrentRevisionFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired fixed current revision fallback owner')
      const actual = self._p_registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-current-revision', 'fixed current revision fallback request changed')
      return self._p_performFixedCurrentRevision(actual, false)
    }
  }
  _p_reviewFixedCurrentRevision(selected: CurrentRevisionSelection) {
    return __p_reviewFixedCurrentRevisionImpl(this, selected)
  }
  _p_fixedCurrentAllocationSelection(input: OriginalObjectHandle) {
    return __p_fixedCurrentAllocationSelectionImpl(this, input)
  }
  _p_performFixedCurrentAllocation(read: RegistrationFixedCurrentAllocation, native: boolean) {
    return __p_performFixedCurrentAllocationImpl(this, read, native)
  }
  static _p_fixedCurrentAllocationFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired fixed current allocation fallback owner')
      const actual = self._p_registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-current-allocation', 'fixed current allocation fallback request changed')
      return self._p_performFixedCurrentAllocation(actual, false)
    }
  }
  _p_reviewFixedCurrentAllocation(input: OriginalObjectHandle, selected: CurrentAllocationSelection) {
    return __p_reviewFixedCurrentAllocationImpl(this, input, selected)
  }
  _p_performFixedCurrentBinding(read: RegistrationFixedCurrentBinding, native: boolean) {
    return __p_performFixedCurrentBindingImpl(this, read, native)
  }
  static _p_fixedCurrentBindingFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired fixed current binding fallback owner')
      const actual = self._p_registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-current-binding', 'fixed current binding fallback request changed')
      return self._p_performFixedCurrentBinding(actual, false)
    }
  }
  _p_reviewFixedCurrentBinding(binding: Binding) {
    return __p_reviewFixedCurrentBindingImpl(this, binding)
  }
  /** A named complete roster read. Unknown row providers and every Map read
   * retain their original independently fenced paths inside this operation. */
  _p_performFixedUniverseRead(read: RegistrationFixedUniverseRead, native: boolean) {
    return __p_performFixedUniverseReadImpl(this, read, native)
  }
  static _p_fixedUniverseFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired fixed Universe fallback owner')
      const actual = self._p_registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-universe-read', 'fixed Universe fallback request changed')
      return self._p_performFixedUniverseRead(actual, false)
    }
  }
  _p_reviewFixedUniverse(universe: AuthorityReferenceUniverse, registry: ReadonlyMap<string, Entity>, scope: Scope) {
    return __p_reviewFixedUniverseImpl(this, universe, registry, scope)
  }
  _p_allocate(pool: OriginalObjectPool, forbidden?: ReadonlySet<string>) {
    return __p_allocateImpl(this, pool, forbidden)
  }
  _p_rowBinding(member: AuthorityReferenceUniverseMember, pool: OriginalObjectPool, world: string, next: { value: number }, before?: Entry, registration?: StagedEntityRegistration, registry = this._p_live().manager.entities as ReadonlyMap<string, Entity>, forbidden?: ReadonlySet<string>) {
    return __p_rowBindingImpl(this, member, pool, world, next, before, registration, registry, forbidden)
  }
  _p_initialCurrent(rawObjectId: string, sourceRowKey: string | null, actor?: AuthorityEntity) {
    return __p_initialCurrentImpl(this, rawObjectId, sourceRowKey, actor)
  }
  _p_build(before: State | null, registry: ReadonlyMap<string, Entity>, universe: AuthorityReferenceUniverse, members: readonly AuthorityReferenceUniverseMember[], world: string, registration?: StagedEntityRegistration) {
    return __p_buildImpl(this, before, registry, universe, members, world, registration)
  }
  _p_certifiedCache(sourceRowKey: string | null, rawObjectId: string) {
    return __p_certifiedCacheImpl(this, sourceRowKey, rawObjectId)
  }
  _p_stateValue(pool: OriginalObjectPool, entries: ReadonlyMap<string, Entry>, registry: ReadonlyMap<string, Entity>, universe: AuthorityReferenceUniverse, world: string, nextIncarnation: number, cacheInsertions: readonly AuthorityRuntimeReferenceCacheInsertion[]) {
    return __p_stateValueImpl(this, pool, entries, registry, universe, world, nextIncarnation, cacheInsertions)
  }
  _p_samePrototype(a: Entry, b: Entry) {
    return __p_samePrototypeImpl(this, a, b)
  }
  _p_assertCacheCoverage(state: State, reuseIdentities = false, profileReuse = false) {
    return __p_assertCacheCoverageImpl(this, state, reuseIdentities, profileReuse)
  }
  _p_reviewCacheCoverage(state: State, reuseIdentities: boolean, rows: (CacheIdentity | undefined)[] | undefined, profileReuse: boolean) {
    return __p_reviewCacheCoverageImpl(this, state, reuseIdentities, rows, profileReuse)
  }
  _p_cacheSet(state: State, rawObjectId: string, h: OriginalObjectHandle) {
    return __p_cacheSetImpl(this, state, rawObjectId, h)
  }
  _p_installBindings(state: State, strictMaps = false, candidate?: Candidate) {
    return __p_installBindingsImpl(this, state, strictMaps, candidate)
  }
  _p_valid(state: State, value: OriginalObjectHandle, review: boolean, supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview) {
    return __p_validImpl(this, state, value, review, supplierReview)
  }
  _p_current(): State {
    const scope = this._p_live(),
      state = this._p_state
    check(state && scope.manager.entities === state.registry, 'current registry was superseded')
    return state
  }
  /** Changes on allocation installation and undo, even when the table is restored. */
  get allocationEpoch(): number {
    return this._p_epoch
  }

  /** Opaque allocation-table revision. Current-ID getter writes do not replace
   * the allocation table; callers cannot inspect or mutate private state. */
  allocationRevision(): object {
    if (this._p_lightSeedPopulationRead?.rowEnabled) return this._p_readBoundLightSeedRevision()
    joinedCheck(!this._p_registrationFixedCurrentRevisionExecuting, 'fixed current revision is nonreentrant')
    const selected = this._p_registrationFixedCurrentRevision ? null : this._p_fixedCurrentRevisionSelection()
    return selected ? this._p_reviewFixedCurrentRevision(selected) : this._p_allocationRevisionBody()
  }
  /** Only the existing ordinary allocationRevision call may share its
   * immediately preceding passive Ground close. The call still executes all
   * original liveness/Source checks; this is neither a revision nor a verdict
   * cache. Active registration/light supplier paths and unknown dispatch keep
   * their original full provider boundary. */
  static canShareAllocationRevisionClose(input: unknown): boolean {
    if (!input || typeof input !== 'object' || joinedIsProxy(input) || !((input instanceof AuthorityRuntimeReferences))) return false
    const self = input,
      scope = self._p_scope,
      state = self._p_state
    if (
      !scope ||
      !state ||
      self._p_captureScopeManager === null ||
      self._p_joinedFrame ||
      self._p_joinedPreparing ||
      self._p_registrationPreparing ||
      self._p_registrationNativeMapContext ||
      self._p_registrationNativeMapRead ||
      self._p_registrationFixedCurrentRevision ||
      self._p_registrationFixedCurrentRevisionExecuting ||
      self._p_lightSeedPopulationRead ||
      joinedApply(joinedMapSize, self._p_joinedUniverses, []) !== 0 ||
      joinedApply(joinedMapSize, self._p_registrationUniverses, []) !== 0 ||
      !revisionMethodIs(self, 'allocationRevision', ordinaryAllocationRevision) ||
      !callbackFreeMetadataGlobals()
    )
      return false
    // The existing token must already exist, so the original read never enters
    // its lazy Object.freeze/WeakMap.set branch in this shared success path.
    const token = callbackFreeMetadataWeakMap(self._p_allocationTokens, state)
    if (!token || typeof token !== 'object') return false
    const manager = callbackFreeMetadataOwn(scope, 'manager'),
      maps = callbackFreeMetadataOwn(scope, 'maps'),
      rows = callbackFreeMetadataOwn(scope, 'mapRows'),
      source = callbackFreeMetadataOwn(scope, 'sourceRows'),
      history = callbackFreeMetadataOwn(scope, 'sourceHistory')
    if (
      !manager ||
      manager.value !== self._p_captureScopeManager ||
      !maps ||
      !rows ||
      !source ||
      !history ||
      history.value ||
      !callbackFreeMetadataMap(maps.value, true)
    )
      return false
    const engine = callbackFreeMetadataOwn(manager.value, 'gameEngine'),
      systems = callbackFreeMetadataOwn(manager.value, 'systems'),
      options = engine && callbackFreeMetadataOwn(engine.value, 'options')
    if (
      !engine ||
      !systems ||
      !options ||
      !callbackFreeMetadataOwn(options.value, 'headless') ||
      !callbackFreeMetadataMap(systems.value, false)
    )
      return false
    const registry =
      readOwnedRegistryProperty(manager.value, 'entities') ?? callbackFreeMetadataOwn(manager.value, 'entities')?.value
    if (!registry || callbackFreeMetadataOwn(state, 'registry')?.value !== registry) return false
    if (source.value && !isOriginalRuntimeInitialRowsMetadataCallbackFree(source.value, manager.value as Manager))
      return false
    // #live uses native every plus pair destructuring. Keep both dispatches
    // exact; inspecting DATA arrays alone would not prove their iterators.
    if (
      !revisionMethodIs(joinedArrayIteratorPrototype, 'next', joinedArrayIteratorNext) ||
      !revisionMethodIs(joinedArrayIteratorPrototype, joinedIterator, joinedIteratorIdentity) ||
      !revisionMethodIs(joinedArrayIteratorPrototype, 'return', undefined)
    )
      return false
    const count = callbackFreeMetadataArray(rows.value)
    if (count === null) return false
    for (let i = 0; i < count; i++) {
      const pair = callbackFreeMetadataOwn(rows.value, '' + i)?.value
      if (callbackFreeMetadataArray(pair) !== 2 || !revisionMethodIs(pair, joinedIterator, joinedArrayValues))
        return false
      const map = callbackFreeMetadataOwn(pair, '1')?.value
      if (!callbackFreeMetadataOwn(pair, '0') || !callbackFreeMetadataOwn(map, 'id')) return false
      const direct = callbackFreeMetadataOwn(map, 'entityManager')
      if (direct) {
        if (direct.value !== manager.value) return false
      } else {
        if (!callbackFreeMetadataAccessor(map, 'entityManager', joinedMapManager)) return false
        const world = callbackFreeMetadataOwn(map, 'world')
        if (!world || callbackFreeMetadataOwn(world.value, 'entityManager')?.value !== manager.value) return false
      }
    }
    return true
  }
  /** Identity-only read of an ALREADY minted allocation-table token. This
   * performs no #current/#live/Source/History supplier and mints no token.
   * Callers retain full allocationRevision validation after every provider;
   * only their closed synchronous body may compare this passive metadata. */
  static isAllocationTableMetadataCurrent(input: unknown, expected: unknown): boolean {
    if (
      !input ||
      typeof input !== 'object' ||
      joinedIsProxy(input) ||
      !((input instanceof AuthorityRuntimeReferences)) ||
      !expected ||
      typeof expected !== 'object' ||
      joinedIsProxy(expected)
    )
      return false
    const self = input,
      scope = self._p_scope,
      state = self._p_state,
      manager = self._p_captureScopeManager
    if (
      !scope ||
      !state ||
      !manager ||
      joinedIsProxy(manager) ||
      callbackFreeMetadataOwn(scope, 'manager')?.value !== manager
    )
      return false
    const token = joinedApply(joinedWeakGet, self._p_allocationTokens, [state])
    if (!token || token !== expected) return false
    const registry =
      readOwnedRegistryProperty(manager, 'entities') ?? callbackFreeMetadataOwn(manager, 'entities')?.value
    return !!registry && callbackFreeMetadataOwn(state, 'registry')?.value === registry
  }
  _p_allocationRevisionBody(): object {
    const state = this._p_current()
    let token = this._p_allocationTokens.get(state)
    if (!token) {
      token = Object.freeze({})
      this._p_allocationTokens.set(state, token)
    }
    return token
  }
  /** Lifetime-reviewed allocation metadata, including inert future history.
   * Only resolve() grants active execution; this reader never initializes IDs. */
  allocationRow(input: OriginalObjectHandle): AuthorityRuntimeReferenceCandidateRow | null {
    return this._p_allocationRow(input)
  }
  static isOrdinaryGroundAllocationReader(owner: AuthorityRuntimeReferences, reader: unknown): boolean {
    if (
      !((owner instanceof AuthorityRuntimeReferences)) ||
      !owner._p_scope ||
      reader !== populationAllocationRow ||
      owner._p_joinedFrame ||
      owner._p_joinedPreparing ||
      owner._p_registrationPreparing ||
      owner._p_routeNativePrefix
    )
      return false
    const pool = owner._p_state?.pool
    return (
      !!pool &&
      !(joinedIsProxy(pool) || joinedOwn(pool, 'isValidHandle')) &&
      joinedProto(pool) === OriginalObjectPool.prototype &&
      joinedOwn(OriginalObjectPool.prototype, 'isValidHandle')?.value === populationPoolValid
    )
  }
  /** Same metadata review by the actual retained entity identity. An inactive
   * future allocation remains inspectable without becoming executable. */
  allocationFor(entity: AuthorityEntity): AuthorityRuntimeReferenceCandidateRow | null {
    const state = this._p_current(),
      entry = state.actors.get(entity as unknown as Entity)
    return entry ? this._p_allocationRow(entry.row.handle) : null
  }

  static isOrdinaryRoutePrefixOwner(value: unknown): boolean {
    return value !== null && (typeof value === 'object' || typeof value === 'function') && (value instanceof AuthorityRuntimeReferences)
  }

  /** One ordinary CURRENT route prefix only. This is distinct from prepared
   * registration operations; the actual original readers execute unchanged. */
  _p_routePrefixSelection(operation: AuthoritySourceGroundRoutePrefixOperation, metadata: AuthoritySourceGroundRoutePrefixMetadata) {
    return __p_routePrefixSelectionImpl(this, operation, metadata)
  }

  _p_routePrefixCurrent(selected: RouteNativePrefixSelection) {
    return __p_routePrefixCurrentImpl(this, selected)
  }
  /** Only the already-admitted synchronous body can reach this guard. The
   * original validators are read-only apart from the private projection memo.
   * No environment/topology verdict is reused across an ordinary boundary. */
  _p_routePrefixInteriorCurrent(selected: RouteNativePrefixSelection) {
    return __p_routePrefixInteriorCurrentImpl(this, selected)
  }
  assertBoundRoutePrefixOperation(operation: AuthoritySourceGroundRoutePrefixOperation): void {
    const selected = this._p_routeNativePrefix
    joinedCheck(selected && selected.operation === operation, 'ordinary Route prefix is foreign, expired or superseded')
    joinedCheck(this._p_routePrefixInteriorCurrent(selected), 'ordinary Route prefix admission changed')
  }
  revokeBoundRoutePrefixOperation(operation: AuthoritySourceGroundRoutePrefixOperation): void {
    if (this._p_routeNativePrefix?.operation === operation) this._p_routeNativePrefix = null
  }
  reviewRoutePrefixOperation(operation: AuthoritySourceGroundRoutePrefixOperation) {
    return _reviewRoutePrefixOperationImpl(this, operation)
  }

  _p_allocationRow(input: OriginalObjectHandle): AuthorityRuntimeReferenceCandidateRow | null {
    joinedCheck(
      !this._p_registrationFixedCurrentAllocationExecuting && !this._p_registrationFixedSelectedAllocationExecuting,
      'fixed current allocation is nonreentrant',
    )
    // A generic fallback may perform old nested reads; only a fresh top-level
    // operation schedules this exact owner request. No protocol warmup needed.
    const selected = this._p_registrationFixedCurrentAllocation ? null : this._p_fixedCurrentAllocationSelection(input)
    return selected ? this._p_reviewFixedCurrentAllocation(input, selected) : this._p_allocationRowBody(input)
  }
  _p_allocationRowBody(input: OriginalObjectHandle, ground?: GroundPopulationReview) {
    return __p_allocationRowBodyImpl(this, input, ground)
  }
  _p_reviewCurrentPopulation(work?: PopulationReview) {
    return __p_reviewCurrentPopulationImpl(this, work)
  }
  /** Complete fresh membership, lineage and current-cache review, without a
   * detached snapshot projection. No approval is retained between calls. */
  assertCurrentAllocationPopulation(): void {
    this._p_reviewCurrentPopulation()
  }

  /** A retained Ground scan can supply all live member reviews
   * for this invocation. Registry and cache checks remain independent. */
  reviewRetainedGroundPopulation(audit: (read: AllocationRowReader) => void) {
    return _reviewRetainedGroundPopulationImpl(this, audit)
  }

  _p_markPlanningRewind(candidate: Candidate, phase: ReferencePlanningRewind['phase']) {
    return __p_markPlanningRewindImpl(this, candidate, phase)
  }
  preparePlanningRewind(old: AuthorityRuntimeReferencePlanningPopulation, prepared: PreparedRuntimeReferences) {
    return _preparePlanningRewindImpl(this, old, prepared)
  }
  assertPlanningRewindCandidate(receipt: AuthorityRuntimeReferencePlanningRewind, old: AuthorityRuntimeReferencePlanningPopulation, allocations?: AuthorityRuntimeReferenceCandidate) {
    return _assertPlanningRewindCandidateImpl(this, receipt, old, allocations)
  }
  rebasePlanningAfterRewind(receipt: AuthorityRuntimeReferencePlanningRewind) {
    return _rebasePlanningAfterRewindImpl(this, receipt)
  }
  assertPlanningRewindJoin(receipt: AuthorityRuntimeReferencePlanningRewind, old: AuthorityRuntimeReferencePlanningPopulation, next: AuthorityRuntimeReferencePlanningPopulation, allocations?: AuthorityRuntimeReferenceCandidate) {
    return _assertPlanningRewindJoinImpl(this, receipt, old, next, allocations)
  }
  disposePlanningRewind(receipt: AuthorityRuntimeReferencePlanningRewind): void {
    const binding =
      receipt && typeof receipt === 'object'
        ? (planningWeakGet.call(this._p_planningRewinds, receipt) as ReferencePlanningRewind | undefined)
        : undefined
    if (!binding) return
    binding.phase = 'disposed'
    planningWeakDelete.call(this._p_planningRewinds, receipt)
  }

  _p_planningLive(capture = false) {
    return __p_planningLiveImpl(this, capture)
  }
  _p_spatialParent(population: AuthorityRuntimeReferencePlanningPopulation) {
    return __p_spatialParentImpl(this, population)
  }
  captureSpatialView(manager: Manager, maps: ReadonlyMap<string, AuthorityMap>, population: AuthorityRuntimeReferencePlanningPopulation) {
    return _captureSpatialViewImpl(this, manager, maps, population)
  }
  _p_spatialView(view: AuthorityRuntimeReferenceSpatialView, manager: Manager, maps: ReadonlyMap<string, AuthorityMap>, expectedPopulation?: AuthorityRuntimeReferencePlanningPopulation) {
    return __p_spatialViewImpl(this, view, manager, maps, expectedPopulation)
  }
  assertSpatialView(
    view: AuthorityRuntimeReferenceSpatialView,
    manager: Manager,
    maps: ReadonlyMap<string, AuthorityMap>,
    expectedPopulation?: AuthorityRuntimeReferencePlanningPopulation,
  ): void {
    this._p_spatialView(view, manager, maps, expectedPopulation)
  }
  readSpatialSnapshot(
    view: AuthorityRuntimeReferenceSpatialView,
    manager: Manager,
    maps: ReadonlyMap<string, AuthorityMap>,
  ): AuthorityRuntimeReferenceSpatialSnapshot {
    return this._p_spatialView(view, manager, maps).value
  }
  readSpatialMember(view: AuthorityRuntimeReferenceSpatialView, manager: Manager, maps: ReadonlyMap<string, AuthorityMap>, handle: OriginalObjectHandle) {
    return _readSpatialMemberImpl(this, view, manager, maps, handle)
  }
  disposeSpatialView(view: AuthorityRuntimeReferenceSpatialView) {
    return _disposeSpatialViewImpl(this, view)
  }

  capturePlanningPopulation() {
    return _capturePlanningPopulationImpl(this)
  }
  _p_planningGroundHistory(population: AuthorityRuntimeReferencePlanningPopulation, history: OriginalSourceHistory, rows: OriginalRuntimeInitialRows, manager: Manager, capture: boolean) {
    return __p_planningGroundHistoryImpl(this, population, history, rows, manager, capture)
  }
  /** New named one-use Source join. Generic Ground captures stay independent. */
  capturePlanningGroundHistory(
    population: AuthorityRuntimeReferencePlanningPopulation,
    history: OriginalSourceHistory,
    rows: OriginalRuntimeInitialRows,
    manager: Manager,
  ): OriginalSourceHistoryPlanningLifetime {
    const parent = this._p_planningGroundHistory(population, history, rows, manager, true)
    return captureOriginalSourceHistoryPlanningChild(parent, history, rows, manager)
  }
  /** Partial child-lifetime tail only; never a population/Map approval. */
  assertPlanningGroundHistoryChildren(
    population: AuthorityRuntimeReferencePlanningPopulation,
    child: OriginalSourceHistoryPlanningLifetime,
    history: OriginalSourceHistory,
    rows: OriginalRuntimeInitialRows,
    manager: Manager,
  ): void {
    const parent = this._p_planningGroundHistory(population, history, rows, manager, false)
    assertOriginalSourceHistoryPlanningChildLifetimes(parent, child, history, rows, manager)
  }
  assertPlanningPopulation(cap: AuthorityRuntimeReferencePlanningPopulation, capture = false) {
    return _assertPlanningPopulationImpl(this, cap, capture)
  }
  _p_assertPlanningPopulationData(binding: PlanningPopulation, scope: Scope, state: State) {
    return __p_assertPlanningPopulationDataImpl(this, binding, scope, state)
  }
  /** Ground capture needs one fresh FULL review with the stricter pending
   * gate. No public dispatch can mutate facts between that review and value. */
  readPlanningPopulationForGroundCapture(
    cap: AuthorityRuntimeReferencePlanningPopulation,
  ): AuthorityRuntimeReferencePlanningRows {
    planningApply(planningPopulationAssert, this, [cap, true])
    return (planningApply(planningWeakGet, this._p_planningPopulations, [cap]) as PlanningPopulation).value
  }
  readPlanningPopulation(cap: AuthorityRuntimeReferencePlanningPopulation): AuthorityRuntimeReferencePlanningRows {
    planningPopulationAssert.call(this, cap)
    return (planningWeakGet.call(this._p_planningPopulations, cap) as PlanningPopulation).value
  }
  disposePlanningPopulation(cap: AuthorityRuntimeReferencePlanningPopulation) {
    return _disposePlanningPopulationImpl(this, cap)
  }

  assertCurrentPopulation(): void {
    this._p_reviewCurrentPopulation()
  }
  /** Mint only a weak complete active-executable roster recipe. Input accessors
   * and partial/light-only subsets are not accepted. */
  createPopulationReview(expected: readonly { readonly actor: AuthorityEntity; readonly key: string; readonly incarnation: number }[]) {
    return _createPopulationReviewImpl(this, expected)
  }
  assertPopulationReview(recipe: AuthorityRuntimeReferencePopulationReview): void {
    const profileSpan = authorityProfile.begin('references', 'Population review')
    try {
      const work = recipe && typeof recipe === 'object' ? this._p_populationReviews.get(recipe) : undefined
      check(work, 'unminted or foreign population review')
      this._p_assertPopulationReview(work)
    } finally {
      authorityProfile.end(profileSpan)
    }
  }
  capturePopulationFixedAllocationCheck(recipe: AuthorityRuntimeReferencePopulationReview, actor: Entity, structure: AuthorityFixedAllocationStructure) {
    return _capturePopulationFixedAllocationCheckImpl(this, recipe, actor, structure)
  }
  _p_assertPopulationReview(work: PopulationReview) {
    return __p_assertPopulationReviewImpl(this, work)
  }
  _p_readbackPopulationBinding(binding: Binding, scope: Scope) {
    return __p_readbackPopulationBindingImpl(this, binding, scope)
  }
  snapshot(): AuthorityRuntimeReferenceSnapshot {
    const state = this._p_reviewCurrentPopulation()
    return Object.freeze({
      ...state.snapshot,
      rows: Object.freeze([...state.entries.values()].map(entry => Object.freeze({ ...entry.row, ...entry.current }))),
      cacheInsertions: state.cacheInsertions,
    })
  }
  isValidHandle(input: OriginalObjectHandle): boolean {
    const state = this._p_current()
    return this._p_valid(state, handle(input), true)
  }
  handleFor(entity: AuthorityEntity): OriginalObjectHandle | null {
    const state = this._p_current(),
      entry = state.actors.get(entity as unknown as Entity)
    return entry && this._p_valid(state, entry.row.handle, true) ? entry.row.handle : null
  }
  resolve(input: OriginalObjectHandle): AuthorityRuntimeReferenceExecution | null {
    return this._p_resolve(input)
  }
  _p_resolve(input: OriginalObjectHandle) {
    return __p_resolveImpl(this, input)
  }
  lookupCurrent(input: Uint8Array, mapId?: string) {
    return _lookupCurrentImpl(this, input, mapId)
  }
  /** Native004E50E0 global-cache/recovery semantics. Unlike lookupCurrent,
   * a valid cached handle is not constrained to the active map. A returned
   * metadata handle still requires resolve() before any ECS execution. */
  lookupNative(input: Uint8Array, queries: AuthorityStaticReferenceQueries) {
    return _lookupNativeImpl(this, input, queries)
  }
  /** Saved-reference recovery performs its warmup query and cleanup before
   * permanent-ID lookup, which may acquire a second distinct query. */
  validateNotification(input: OriginalNotificationReference, queries: AuthorityStaticReferenceQueries, options: { readonly clearingObjects: boolean; readonly force?: boolean }) {
    return _validateNotificationImpl(this, input, queries, options)
  }
  currentNativeMap(): { readonly mapId: string; readonly nativeMapId: number } {
    return Object.freeze(this._p_map())
  }
  lookupDiagnostics(): Readonly<{
    lastReport: Readonly<{ reason: OriginalPermanentIdLookupReport; rawObjectId: string }> | null
  }> {
    this._p_live()
    return Object.freeze({ lastReport: this._p_lastLookupReport })
  }
  _p_map(supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview) {
    return __p_mapImpl(this, supplierReview)
  }
  _p_savedCurrent(row: AuthorityRuntimeReferenceRow): AuthorityRuntimeCurrentObjectState {
    return Object.freeze({
      currentObjectId: row.currentObjectId,
      currentIdOrigin: row.currentIdOrigin,
      temporaryId: row.temporaryId,
      modified: row.modified,
    })
  }
  _p_validateCurrentRow(row: AuthorityRuntimeReferenceRow, world: string) {
    return __p_validateCurrentRowImpl(this, row, world)
  }
  _p_restoreInsertions(input: unknown, entries: ReadonlyMap<string, Entry>, pool: OriginalObjectPool, world: string) {
    return __p_restoreInsertionsImpl(this, input, entries, pool, world)
  }
  objectState(input: OriginalObjectHandle): AuthorityRuntimeCurrentObjectState {
    const state = this._p_current(),
      h = handle(input),
      entry = state.handles.get(handleKey(h))
    check(entry && this._p_valid(state, h, true), 'inactive or stale current-ID allocation')
    return entry.current
  }
  _p_captureBaseline(work: CaptureWork): void {
    const state = this._p_current()
    check(state === work.before && this._p_epoch === work.baselineEpoch, 'capture prefix was superseded')
  }
  _p_captureEntry(work: CaptureWork, subject: OriginalObjectHandle, supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview) {
    return __p_captureEntryImpl(this, work, subject, supplierReview)
  }
  _p_captureField(work: CaptureWork, subject: OriginalObjectHandle, field: CaptureField, supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview) {
    return __p_captureFieldImpl(this, work, subject, field, supplierReview)
  }
  _p_recordCaptureField(
    work: CaptureWork,
    subject: OriginalObjectHandle,
    field: CaptureField,
    supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): string {
    check(work.facts.length < LIMIT, 'capture read journal exhausted')
    const value = this._p_captureField(work, subject, field, supplierReview)
    work.facts.push(Object.freeze({ handle: subject, field, value }))
    return value
  }
  _p_reviewCaptures(work: CaptureWork, supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview): void {
    this._p_captureBaseline(work)
    for (const fact of work.facts)
      check(
        this._p_captureField(work, fact.handle, fact.field, supplierReview) === fact.value,
        'capture input changed before commit',
      )
  }
  _p_captureWork(
    value: AuthorityRuntimeCaptureBatch,
    supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): CaptureWork {
    const work = value && typeof value === 'object' ? this._p_captureBatches.get(value) : undefined
    check(work, 'foreign, copied or discarded capture prefix')
    this._p_reviewCaptures(work, supplierReview)
    return work
  }
  assertCaptures(
    value: AuthorityRuntimeCaptureBatch,
    supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): void {
    this._p_captureWork(value, supplierReview)
  }
  discardCaptures(value: AuthorityRuntimeCaptureBatch): void {
    if (value && typeof value === 'object') this._p_captureBatches.delete(value)
  }
  /** Commit native lazy-ID/cache writes without replacing the allocation table.
   * Constructor frames already own real pending Queue/Motion work; no new
   * registration or Source generation may be invented around those owners. */
  prepareCapturesCommit(batch: AuthorityRuntimeCaptureBatch, supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview) {
    return _prepareCapturesCommitImpl(this, batch, supplierReview)
  }
  /** This lexical scope retains only a weak owner and scalar token. In
   * particular it cannot retain the preparation's detached State/row arrays. */
  static _p_captureCommitReceipt(
    owner: WeakRef<AuthorityRuntimeReferences>,
    token: object,
  ): PreparedRuntimeReferenceCaptures {
    const call = (
        operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
        supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
      ) => {
        const value = planningApply(planningDeref, owner, []) as AuthorityRuntimeReferences | undefined
        if (!value) {
          check(operation === 'discard', 'capture-only owner expired')
          return
        }
        value._p_captureCommitOperation(token, operation, supplierReview)
      },
      prepared: PreparedRuntimeReferenceCaptures = captureFreeze({
        preflightApply: (review?: AuthorityRuntimeReferenceCaptureSupplierReview) => call('preflightApply', review),
        apply: () => call('apply'),
        preflightRollback: () => call('preflightRollback'),
        rollback: () => call('rollback'),
        publish: () => call('publish'),
        discard: () => call('discard'),
      })
    planningApply(captureWeakSet, captureOnlyJoins, [prepared, { owner, token }])
    return prepared
  }
  /** Only captured platform calls and private DATA in the accepted join. */
  assertCapturesCommit(token: object, batch: AuthorityRuntimeCaptureBatch, phase: AuthorityRuntimeCaptureCommitPhase) {
    return _assertCapturesCommitImpl(this, token, batch, phase)
  }
  _p_captureCommitOperation(token: object, operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard', supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview) {
    return __p_captureCommitOperationImpl(this, token, operation, supplierReview)
  }
  /** Execute443EB0/current-ID reads against a detached registry overlay. All
   * lazy IDs, dirty bytes, cache writes and diagnostics commit only with the
   * final prepared universe. Earlier results remain available to the caller
   * while staging item destruction; capture is never deferred until Destroyed. */
  prepareCaptures(requests: readonly AuthorityRuntimeCaptureRequest[], prior?: AuthorityRuntimeCaptureBatch, supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview) {
    return _prepareCapturesImpl(this, requests, prior, supplierReview)
  }
  _p_currentMutation(token?: object): Candidate | undefined {
    check(
      !this._p_captureCommit &&
        !this._p_captureCommitPreparing &&
        !this._p_joinedPreparing &&
        joinedApply(joinedMapSize, this._p_joinedUniverses, []) === 0,
      'capture-only commit reserves current-ID mutation',
    )
    return token === undefined ? undefined : this._p_candidateState(token, 'installed')
  }
  _p_finishCurrentMutation(candidate: Candidate | undefined, token?: object): void {
    this._p_epoch++
    if (candidate) candidate.appliedEpoch = this._p_epoch
    this._p_releaseSuperseded(token)
  }
  _p_changeCurrent(h: OriginalObjectHandle, change: Partial<AuthorityRuntimeCurrentObjectState>, token?: object): void {
    const candidate = this._p_currentMutation(token)
    const state = this._p_current(),
      entry = state.handles.get(handleKey(h))
    check(entry?.binding && this._p_valid(state, h, true), 'inactive or stale current-ID allocation')
    entry.current = Object.freeze({ ...entry.current, ...change })
    this._p_finishCurrentMutation(candidate, token)
  }
  /** Mutable00407EF0 overlay. Source records never change. Generated GUIDs use
   * the named modern codec; no native GUID-generation algorithm is claimed. */
  // Native reverse-cache miss returns an uninitialized local union after
  // writing TAG0. Requiring caller bytes avoids inventing its22 unknown bytes.
  currentObjectId(input: OriginalObjectHandle, reverseMiss?: Uint8Array): Uint8Array {
    return this._p_readCurrentObjectId(input, reverseMiss)
  }
  _p_readCurrentObjectId(input: OriginalObjectHandle, reverseMiss?: Uint8Array, token?: object, work?: CaptureWork, supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview) {
    return __p_readCurrentObjectIdImpl(this, input, reverseMiss, token, work, supplierReview)
  }
  objectIdDiagnostics(): Readonly<{
    lastReport: Readonly<{ reason: string; key: string; rawObjectId: string }> | null
  }> {
    this._p_live()
    return Object.freeze({ lastReport: this._p_lastObjectIdReport })
  }
  _p_captureHost(token?: object) {
    return __p_captureHostImpl(this, token)
  }
  /** Fresh goal registration has unknown native stack bytes, not a zero image. */
  captureGoalNotification(input: OriginalObjectHandle): OriginalNotificationWrites {
    this._p_current()
    return captureOriginalNotificationWrites(handle(input), this._p_captureHost())
  }
  /** Validate stored goal0 registration against its immutable birth identity.
   * Recapturing current Destroyed flags would instead write the destroyed-slot
   * sentinel and corrupt the original notification. This route writes no IDs,
   * cache entries or Source state, and grants no callback dispatch authority. */
  peekBloodBirthGoalNotification(owner: AuthorityBloodBirths, actor: AuthorityEntity) {
    return _peekBloodBirthGoalNotificationImpl(this, owner, actor)
  }
  peekPcCorpseDeathNotification(owner: import('./AuthorityOriginalPcCorpse').default, actor: AuthorityEntity) {
    return _peekPcCorpseDeathNotificationImpl(this, owner, actor)
  }
  peekNpcCorpseDeathNotification(owner: import('./AuthorityOriginalNpcCorpse').default, actor: AuthorityEntity) {
    return _peekNpcCorpseDeathNotificationImpl(this, owner, actor)
  }
  /** Validate an existing critter goal against its already initialized ID.
   * This is a pure projection, not a second443EB0/current-ID getter call.
   * In particular it may run while another lane reserves a capture commit. */
  peekCritterGoalNotification(input: OriginalObjectHandle) {
    return _peekCritterGoalNotificationImpl(this, input)
  }
  /** Passive FLAGS projection for prepared object reviews. Reading Destroyed
   * neither initializes an ObjectID nor mutates the reverse cache, and remains
   * valid while a genuine capture-only receipt reserves those metadata writes. */
  peekDestroyed(input: OriginalObjectHandle) {
    return _peekDestroyedImpl(this, input)
  }
  isDestroyed(input: OriginalObjectHandle): boolean {
    this._p_current()
    return (this._p_captureHost().flags(handle(input)) & 1) !== 0
  }
  capture(input: OriginalObjectHandle, previousSaved: Uint8Array): OriginalNotificationReference {
    this._p_current()
    return captureOriginalNotificationReference(handle(input), previousSaved, this._p_captureHost())
  }
  recapture(input: OriginalNotificationReference): OriginalNotificationReference {
    this._p_current()
    return recaptureOriginalNotificationReference(input, this._p_captureHost())
  }
  _p_captureCandidate(token: object, input: OriginalObjectHandle | OriginalNotificationReference, previousSaved?: Uint8Array) {
    return __p_captureCandidateImpl(this, token, input, previousSaved)
  }
  /** Genuine unchanged-allocation ItemCandidate + native capture owner. The
   * full build/provider path still runs; only one actual Reference candidate
   * owns both the universe and cumulative ObjectID/cache prefix. */
  prepareCapturedUniverse(registry: ReadonlyMap<string, Entity>, universe: AuthorityReferenceUniverse, registration: StagedEntityRegistration, batch: AuthorityRuntimeCaptureBatch, review: AuthorityRuntimeReferenceCaptureSupplierReview) {
    return _prepareCapturedUniverseImpl(this, registry, universe, registration, batch, review)
  }
  _p_assertJoinedNativeDispatch() {
    return __p_assertJoinedNativeDispatchImpl(this)
  }
  static _p_joinedSupplierFrame(
    owner: WeakRef<AuthorityRuntimeReferences>,
    token: object,
    input: AuthorityRuntimeReferenceCaptureSupplierReview,
  ): JoinedCaptureSupplierFrame {
    joinedCheck(
      typeof input === 'function' && !joinedIsProxy(input) && !joinedIsAsync(input),
      'fresh synchronous joined supplier review required',
    )
    let observer: AuthorityRuntimeReferenceCaptureSupplierReview | undefined = input,
      active = true,
      failed = false,
      fault: unknown
    const latch = (error: unknown) => {
      if (!failed) {
        failed = true
        fault = error
      }
    }
    const review: AuthorityRuntimeReferenceCaptureSupplierReview = <T>(body: () => T): T => {
      try {
        const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
        joinedCheck(
          active && observer && self && self._p_joinedFrame?.token === token,
          'joined supplier scope is expired',
        )
        if (failed) throw fault
        self._p_assertJoinedNativeDispatch()
        let result: T | undefined,
          bodyFailed = false,
          bodyFault: unknown
        try {
          result = reviewAuthorityReferenceSupplier(observer, () => {
            self._p_joinedSupplierDepth++
            try {
              return body()
            } finally {
              self._p_joinedSupplierDepth--
            }
          })
        } catch (error) {
          bodyFailed = true
          bodyFault = error
        }
        try {
          self._p_assertJoinedNativeDispatch()
        } catch (error) {
          if (bodyFailed) throw joinedFaults(bodyFault, error)
          throw error
        }
        if (bodyFailed) throw bodyFault
        if (joinedIsPromise(result)) {
          discardJoinedPromise(result)
          joinedCheck(false, 'joined supplier requires a synchronous result')
        }
        return result as T
      } catch (error) {
        latch(error)
        throw error
      }
    }
    // Owned tails need sticky exact-once faults and observer Promise rejection.
    // The legacy review contract stays unchanged for its existing callers.
    const reviewSuspended = (body: () => void): void => {
      let actualBody: (() => void) | undefined = body,
        invocationActive = true,
        called = false
      try {
        const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
        joinedCheck(
          active && observer && self && self._p_joinedFrame?.token === token,
          'suspended supplier scope is expired',
        )
        if (failed) throw fault
        self._p_assertJoinedNativeDispatch()
        let bodyFailed = false,
          bodyFault: unknown
        try {
          const observed = observer(() => {
            try {
              if (failed) throw fault
              joinedCheck(
                invocationActive && !called && actualBody,
                'suspended supplier must execute exactly once synchronously',
              )
              const current = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
              joinedCheck(
                active && current && current._p_joinedFrame?.token === token,
                'suspended supplier scope is expired',
              )
              called = true
              current._p_assertJoinedNativeDispatch()
              current._p_joinedSupplierDepth++
              try {
                actualBody()
              } finally {
                current._p_joinedSupplierDepth--
              }
            } catch (error) {
              latch(error)
              throw fault
            }
          })
          if (joinedIsPromise(observed)) {
            discardJoinedPromise(observed)
            joinedCheck(false, 'suspended supplier returned a Promise')
          }
          if (failed) throw fault
          joinedCheck(called, 'suspended supplier must execute exactly once synchronously')
        } catch (error) {
          bodyFailed = true
          bodyFault = error
          latch(error)
        }
        try {
          self._p_assertJoinedNativeDispatch()
        } catch (error) {
          if (bodyFailed) throw joinedFaults(bodyFault, error)
          throw error
        }
        if (bodyFailed) throw bodyFault
        if (failed) throw fault
      } catch (error) {
        latch(error)
        throw error
      } finally {
        invocationActive = false
        actualBody = undefined
      }
    }
    return joinedFreeze({
      token,
      review,
      reviewSuspended,
      failed: () => failed,
      fault: () => fault,
      latch,
      close() {
        active = false
        observer = undefined
        fault = undefined
      },
    })
  }
  withCapturedUniverse<T>(prepared: PreparedRuntimeReferences, batch: AuthorityRuntimeCaptureBatch, review: AuthorityRuntimeReferenceCaptureSupplierReview, body: () => T) {
    return _withCapturedUniverseImpl(this, prepared, batch, review, body)
  }
  assertCapturedUniverse(prepared: PreparedRuntimeReferences, batch: AuthorityRuntimeCaptureBatch, phase: AuthorityRuntimeCapturedUniversePhase) {
    return _assertCapturedUniverseImpl(this, prepared, batch, phase)
  }
  /** A Route revision may cross ONLY this active unchanged-allocation join.
   * Public revision tokens retain their original State identity semantics. */
  assertCapturedUniverseBeforeRevision(prepared: PreparedRuntimeReferences, batch: AuthorityRuntimeCaptureBatch, expected: object) {
    return _assertCapturedUniverseBeforeRevisionImpl(this, prepared, batch, expected)
  }
  /** A genuine sealed Ground journal can read its before links only during
   * the installed phase of the exact unchanged-allocation joined candidate. */
  matchesCapturedGroundBeforeRevision(allocations: AuthorityRuntimeReferenceCandidate, manager: Manager, registry: ReadonlyMap<string, Entity>, expected: object, observed: object) {
    return _matchesCapturedGroundBeforeRevisionImpl(this, allocations, manager, registry, expected, observed)
  }
  _p_joinedReview(candidate: Candidate) {
    return __p_joinedReviewImpl(this, candidate)
  }
  _p_assertJoinedUnchanged(before: State, after: State, captures: CaptureWork) {
    return __p_assertJoinedUnchangedImpl(this, before, after, captures)
  }
  /** Prepare the ordinary allocating table under a fresh native registration
   * supplier scope. This does not grant unchanged-allocation CAP authority. */
  prepareRegistrationUniverse(registry: ReadonlyMap<string, Entity>, universe: AuthorityReferenceUniverse, registration: StagedEntityRegistration, review: AuthorityRuntimeReferenceCaptureSupplierReview) {
    return _prepareRegistrationUniverseImpl(this, registry, universe, registration, review)
  }
  _p_registrationWork(prepared: PreparedRuntimeReferences) {
    return __p_registrationWorkImpl(this, prepared)
  }
  _p_assertRegistrationUniverseState(prepared: PreparedRuntimeReferences, registration: StagedEntityRegistration) {
    return __p_assertRegistrationUniverseStateImpl(this, prepared, registration)
  }
  assertRegistrationUniverse(prepared: PreparedRuntimeReferences, registration: StagedEntityRegistration): void {
    this._p_assertRegistrationUniverseState(prepared, registration)
    try {
      this._p_assertJoinedNativeDispatch()
    } catch (error) {
      this._p_joinedFrame?.latch(error)
      throw error
    }
  }
  withRegistrationUniverse<T>(prepared: PreparedRuntimeReferences, review: AuthorityRuntimeReferenceCaptureSupplierReview, body: () => T) {
    return _withRegistrationUniverseImpl(this, prepared, review, body)
  }
  /** Pure admission for the genuine normal-registration spatial reader.
   * Candidate DATA or a caller-supplied reviewer cannot open this domain. */
  assertRegistrationCandidateScope(allocations: AuthorityRuntimeReferenceCandidate, manager: Manager, registry: ReadonlyMap<string, Entity>, registration: StagedEntityRegistration) {
    return _assertRegistrationCandidateScopeImpl(this, allocations, manager, registry, registration)
  }
  /** Use only within the current actual allocating operation. Forward this
   * separately into defining owners; it never opens or retains a new scope. */
  reviewRegistrationCurrentSupplier<T>(prepared: PreparedRuntimeReferences, body: () => T) {
    return _reviewRegistrationCurrentSupplierImpl(this, prepared, body)
  }
  _p_registrationOperation(work: RegisteredUniverseWork, operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'discard' | 'publish') {
    return __p_registrationOperationImpl(this, work, operation)
  }

  prepareUniverse(registry: ReadonlyMap<string, Entity>, universe: AuthorityReferenceUniverse, registration?: StagedEntityRegistration, captures?: AuthorityRuntimeCaptureBatch) {
    return _prepareUniverseImpl(this, registry, universe, registration, captures)
  }
  _p_prepare(before: State, after: State, universe: AuthorityReferenceUniverse, registry: ReadonlyMap<string, Entity>, registration?: StagedEntityRegistration, strictMaps = false, captures?: CaptureWork, captureBatch?: AuthorityRuntimeCaptureBatch, joined = false, registered = false) {
    return __p_prepareImpl(this, before, after, universe, registry, registration, strictMaps, captures, captureBatch, joined, registered)
  }
  static _p_allocationCandidate(
    owner: WeakRef<AuthorityRuntimeReferences>,
    token: object,
    manager: Manager,
    registry: ReadonlyMap<string, Entity>,
    joined = false,
  ): AuthorityRuntimeReferenceCandidate {
    const shape: AuthorityRuntimeReferenceCandidate = { profile: 'prepared-reference-allocations-v1', version: 1 },
      cap = joined ? joinedFreeze(shape) : Object.freeze(shape)
    const binding: CandidateCapture = {
      owner,
      manager: joined ? new JoinedWeakRef(manager) : new WeakRef(manager),
      registry: joined ? new JoinedWeakRef(registry) : new WeakRef(registry),
      review(phase, materialize) {
        const service = owner.deref()
        check(service, 'expired allocation candidate owner')
        return joined
          ? service._p_joinedCandidateRead(token, () => service._p_candidateRows(token, phase, materialize))
          : service._p_candidateRows(token, phase, materialize)
      },
      member(actor, phase) {
        const service = owner.deref()
        check(service, 'expired allocation candidate owner')
        return joined
          ? service._p_joinedCandidateRead(token, () => service._p_candidateMember(token, phase, actor))
          : service._p_candidateMember(token, phase, actor)
      },
      selectedMember(actor, phase, registration) {
        const service = owner.deref()
        check(service, 'expired allocation candidate owner')
        return joined
          ? service._p_joinedCandidateRead(token, () =>
              service._p_candidateSelectedMember(token, phase, actor, registration),
            )
          : service._p_candidateSelectedMember(token, phase, actor, registration)
      },
      key(key, phase) {
        const service = owner.deref()
        check(service, 'expired allocation candidate owner')
        return joined
          ? service._p_joinedCandidateRead(token, () => service._p_candidateKey(token, phase, key))
          : service._p_candidateKey(token, phase, key)
      },
    }
    if (joined) {
      joinedApply(joinedWeakSet, joinedAllocationCandidates, [cap, binding])
      joinedApply(joinedWeakAdd, joinedAllocationKinds, [cap])
    } else allocationCandidates.set(cap, binding)
    return cap
  }
  _p_joinedCandidateRead<T>(token: object, body: () => T) {
    return __p_joinedCandidateReadImpl(this, token, body)
  }
  _p_candidateState(token: object, phase: AuthorityRuntimeReferenceCandidatePhase) {
    return __p_candidateStateImpl(this, token, phase)
  }
  _p_candidateMember(token: object, phase: AuthorityRuntimeReferenceCandidatePhase, actor: AuthorityEntity) {
    return __p_candidateMemberImpl(this, token, phase, actor)
  }
  /** Named selected candidate only. Current State and candidate before/after
   * remain distinct roles throughout physical registration. */
  _p_fixedSelectedAllocationSelection(token: object, phase: AuthorityRuntimeReferenceCandidatePhase, actor: AuthorityEntity, registration?: StagedEntityRegistration) {
    return __p_fixedSelectedAllocationSelectionImpl(this, token, phase, actor, registration)
  }
  _p_fixedSelectedAllocationLease(binding: Binding) {
    return __p_fixedSelectedAllocationLeaseImpl(this, binding)
  }
  _p_performFixedSelectedAllocation(read: RegistrationFixedSelectedAllocation, native: boolean) {
    return __p_performFixedSelectedAllocationImpl(this, read, native)
  }
  static _p_fixedSelectedAllocationFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired fixed selected allocation fallback owner')
      const actual = self._p_registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-selected-allocation', 'fixed selected allocation fallback request changed')
      return self._p_performFixedSelectedAllocation(actual, false)
    }
  }
  _p_reviewFixedSelectedAllocation(token: object, phase: AuthorityRuntimeReferenceCandidatePhase, selected: SelectedAllocationSelection) {
    return __p_reviewFixedSelectedAllocationImpl(this, token, phase, selected)
  }
  _p_candidateSelectedState(token: object, phase: AuthorityRuntimeReferenceCandidatePhase, registration?: StagedEntityRegistration) {
    return __p_candidateSelectedStateImpl(this, token, phase, registration)
  }
  _p_candidateSelectedMember(token: object, phase: AuthorityRuntimeReferenceCandidatePhase, actor: AuthorityEntity, registration?: StagedEntityRegistration) {
    return __p_candidateSelectedMemberImpl(this, token, phase, actor, registration)
  }
  _p_candidateSelectedMemberBody(token: object, phase: AuthorityRuntimeReferenceCandidatePhase, actor: AuthorityEntity, registration?: StagedEntityRegistration) {
    return __p_candidateSelectedMemberBodyImpl(this, token, phase, actor, registration)
  }
  _p_candidateKey(token: object, phase: AuthorityRuntimeReferenceCandidatePhase, key: string) {
    return __p_candidateKeyImpl(this, token, phase, key)
  }
  _p_candidateRowCheck(c: Candidate, scope: Scope, entry: Entry, phase: AuthorityRuntimeReferenceCandidatePhase) {
    return __p_candidateRowCheckImpl(this, c, scope, entry, phase)
  }
  /** Installed candidate reads retain the original true binding/member/lease
   * order; only contiguous native initial Source rows share a boundary. */
  /** Full original installation row, including output construction. Only
   * this owned row operation may use the prepared-before/candidate-map split. */
  _p_installBindingRow(scope: Scope, entries: Map<string, Entry>, strictMaps: boolean, key: string, entry: Entry) {
    return __p_installBindingRowImpl(this, scope, entries, strictMaps, key, entry)
  }
  _p_installBindingPair(scope: Scope, entries: Map<string, Entry>, strictMaps: boolean, pair: [string, Entry]): void {
    const [key, entry] = pair
    this._p_installBindingRow(scope, entries, strictMaps, key, entry)
  }
  _p_installBindingsRunScope(c: Candidate, scope: Scope, state: State, entries: Map<string, Entry>, strictMaps: boolean, iterator?: Iterator<[string, Entry]>, next?: Function) {
    return __p_installBindingsRunScopeImpl(this, c, scope, state, entries, strictMaps, iterator, next)
  }
  _p_installBindingsRunRow(c: Candidate, scope: Scope, state: State, pair: [string, Entry]) {
    return __p_installBindingsRunRowImpl(this, c, scope, state, pair)
  }
  _p_performInstallBindingsRun(read: RegistrationInstallBindingsRun, native: boolean) {
    return __p_performInstallBindingsRunImpl(this, read, native)
  }
  static _p_installBindingsRunFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired install bindings fallback owner')
      const actual = self._p_registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-install-bindings-run', 'install bindings fallback request changed')
      return self._p_performInstallBindingsRun(actual, false)
    }
  }
  _p_reviewInstallBindingsRun(c: Candidate, scope: Scope, state: State, entries: Map<string, Entry>, strictMaps: boolean, pair: [string, Entry], iterator: Iterator<[string, Entry]>, next: Function) {
    return __p_reviewInstallBindingsRunImpl(this, c, scope, state, entries, strictMaps, pair, iterator, next)
  }
  _p_reviewInstallBindings(c: Candidate, scope: Scope, state: State, entries: Map<string, Entry>, strictMaps: boolean) {
    return __p_reviewInstallBindingsImpl(this, c, scope, state, entries, strictMaps)
  }
  _p_installedBindingRunScope(c: Candidate, scope: Scope, iterator?: Iterator<Entry>, next?: Function) {
    return __p_installedBindingRunScopeImpl(this, c, scope, iterator, next)
  }
  _p_installedBindingRunRow(c: Candidate, scope: Scope, entry: Entry) {
    return __p_installedBindingRunRowImpl(this, c, scope, entry)
  }
  _p_fixedInstalledBindingLease(binding: Binding) {
    return __p_fixedInstalledBindingLeaseImpl(this, binding)
  }
  _p_performFixedInstalledBindingRun(read: RegistrationFixedInstalledBindingRun, native: boolean) {
    return __p_performFixedInstalledBindingRunImpl(this, read, native)
  }
  static _p_installedBindingRunFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired installed binding fallback owner')
      const actual = self._p_registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-installed-binding-run', 'installed binding fallback request changed')
      return self._p_performFixedInstalledBindingRun(actual, false)
    }
  }
  _p_reviewFixedInstalledBindingRun(c: Candidate, scope: Scope, entry: Entry, iterator: Iterator<Entry>, next: Function) {
    return __p_reviewFixedInstalledBindingRunImpl(this, c, scope, entry, iterator, next)
  }
  _p_reviewInstalledBindings(c: Candidate, scope: Scope) {
    return __p_reviewInstalledBindingsImpl(this, c, scope)
  }
  _p_rollbackBindingRunScope(c: Candidate, scope: Scope, iterator?: Iterator<Entry>, next?: Function) {
    return __p_rollbackBindingRunScopeImpl(this, c, scope, iterator, next)
  }
  _p_rollbackBindingRunRow(scope: Scope, entry: Entry) {
    return __p_rollbackBindingRunRowImpl(this, scope, entry)
  }
  _p_rollbackBindingEntry(entry: Entry): void {
    if (entry.binding) this._p_checkBinding(entry.binding, false)
  }
  _p_performFixedRollbackBindingRun(read: RegistrationFixedRollbackBindingRun, native: boolean) {
    return __p_performFixedRollbackBindingRunImpl(this, read, native)
  }
  static _p_rollbackBindingRunFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired rollback binding fallback owner')
      const actual = self._p_registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-rollback-binding-run', 'rollback binding fallback request changed')
      return self._p_performFixedRollbackBindingRun(actual, false)
    }
  }
  _p_reviewFixedRollbackBindingRun(c: Candidate, scope: Scope, entry: Entry, iterator: Iterator<Entry>, next: Function) {
    return __p_reviewFixedRollbackBindingRunImpl(this, c, scope, entry, iterator, next)
  }
  _p_reviewRollbackBindings(c: Candidate, scope: Scope) {
    return __p_reviewRollbackBindingsImpl(this, c, scope)
  }
  _p_fixedBindingRunScope(c: Candidate, scope: Scope, iterator?: Iterator<Entry>, next?: Function) {
    return __p_fixedBindingRunScopeImpl(this, c, scope, iterator, next)
  }
  _p_fixedBindingRunRow(c: Candidate, scope: Scope, entry: Entry) {
    return __p_fixedBindingRunRowImpl(this, c, scope, entry)
  }
  _p_fixedBindingRunEligible(
    c: Candidate,
    scope: Scope,
    entry: Entry,
    iterator?: Iterator<Entry>,
    next?: Function,
  ): boolean {
    return this._p_fixedBindingRunScope(c, scope, iterator, next) && this._p_fixedBindingRunRow(c, scope, entry)
  }
  _p_performFixedBindingRun(read: RegistrationFixedBindingRun, native: boolean) {
    return __p_performFixedBindingRunImpl(this, read, native)
  }
  static _p_fixedBindingRunFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'expired fixed binding fallback owner')
      const actual = self._p_registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'fixed-binding-run', 'fixed binding fallback request changed')
      return self._p_performFixedBindingRun(actual, false)
    }
  }
  _p_reviewFixedBindingRun(c: Candidate, scope: Scope, entry: Entry, iterator: Iterator<Entry>, next: Function) {
    return __p_reviewFixedBindingRunImpl(this, c, scope, entry, iterator, next)
  }
  _p_candidateRows(token: object, phase: AuthorityRuntimeReferenceCandidatePhase, materialize: boolean) {
    return __p_candidateRowsImpl(this, token, phase, materialize)
  }
  static _p_prepared(
    owner: WeakRef<AuthorityRuntimeReferences>,
    token: object,
    allocations: AuthorityRuntimeReferenceCandidate,
    joined = false,
  ): PreparedRuntimeReferences {
    const call = (operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'discard' | 'publish') => {
      const service = owner.deref()
      check(service, 'expired prepared registry')
      service._p_operation(token, operation)
    }
    const capture = (input: OriginalObjectHandle | OriginalNotificationReference, previousSaved?: Uint8Array) => {
      const service = owner.deref()
      check(service, 'expired prepared registry')
      return service._p_captureCandidate(token, input, previousSaved)
    }
    const value = {
      allocations,
      preflight: () => call('preflight'),
      preflightApply: () => call('preflight'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      discard: () => call('discard'),
      publish: () => call('publish'),
      capture: (input: OriginalObjectHandle, previousSaved: Uint8Array) => capture(input, previousSaved),
      recapture: (input: OriginalNotificationReference) => capture(input),
    }
    const prepared = joined ? joinedFreeze(value) : Object.freeze(value)
    if (joined) {
      joinedApply(joinedWeakSet, joinedPreparedReferences, [prepared, { owner, token }])
      joinedApply(joinedWeakSet, planningPreparedReferences, [
        prepared,
        { owner: new JoinedWeakRef(joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences), token },
      ])
    } else planningWeakSet.call(planningPreparedReferences, prepared, { owner, token })
    const join = (batch: AuthorityRuntimeCaptureBatch) => {
      const service = owner.deref()
      check(service, 'expired prepared capture owner')
      const c = service._p_pending.get(token)
      check(c && c.captures && c.captureBatch === batch, 'foreign or expired prepared capture join')
      service._p_candidateState(token, c.applied ? 'installed' : 'before')
    }
    if (joined) joinedApply(joinedWeakSet, preparedCaptureJoins, [prepared, join])
    else preparedCaptureJoins.set(prepared, join)
    return prepared
  }
  _p_releaseSuperseded(keep?: object) {
    return __p_releaseSupersededImpl(this, keep)
  }
  _p_operation(token: object, operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'discard' | 'publish') {
    return __p_operationImpl(this, token, operation)
  }
  _p_operationBody(token: object, operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'discard' | 'publish') {
    return __p_operationBodyImpl(this, token, operation)
  }
  prepareRestore(input: unknown, registry: ReadonlyMap<string, Entity>, universe: AuthorityReferenceUniverse, registration?: StagedEntityRegistration) {
    return _prepareRestoreImpl(this, input, registry, universe, registration)
  }
  dispose() {
    return _disposeImpl(this)
  }

  _p_lightSeedPopulationRead: RegistrationLightSeedPopulationRead | null = null
  _p_lightSeedPopulationScope(read: RegistrationLightSeedPopulationRead) {
    return __p_lightSeedPopulationScopeImpl(this, read)
  }
  _p_lightSeedNoOtherPermissions() {
    return __p_lightSeedNoOtherPermissionsImpl(this)
  }
  _p_lightSeedClearPermissions(read: RegistrationLightSeedPopulationRead) {
    return __p_lightSeedClearPermissionsImpl(this, read)
  }
  _p_lightSeedPost(read: RegistrationLightSeedPopulationRead, failed: boolean, fault: unknown) {
    return __p_lightSeedPostImpl(this, read, failed, fault)
  }
  readLightSeedPopulation(operation: AuthorityObjectLightSeedPopulationOperation) {
    return _readLightSeedPopulationImpl(this, operation)
  }
  static _p_lightSeedLoopFallback(
    owner: WeakRef<AuthorityRuntimeReferences>,
    request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce: object,
  ): () => unknown {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'light seed fallback owner expired')
      const actual = self._p_registrationNativeMapInvocation(request, nonce)
      joinedCheck(actual.kind === 'light-seed-population-run', 'light seed fallback request changed')
      return self._p_performLightSeedPopulation(actual, false)
    }
  }
  static _p_lightSeedOrdinaryBody(
    owner: WeakRef<AuthorityRuntimeReferences>,
    operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
    nonce: object,
  ): () => void {
    return () => {
      const self = joinedApply(joinedDeref, owner, []) as AuthorityRuntimeReferences | undefined
      joinedCheck(self, 'ordinary light seed owner expired')
      self._p_performLightSeedOrdinaryBody(operation, nonce)
    }
  }
  _p_performLightSeedOrdinaryBody(operation: AuthorityRuntimeReferenceBoundLightSeedOperation, nonce: object) {
    return __p_performLightSeedOrdinaryBodyImpl(this, operation, nonce)
  }
  _p_performLightSeedPopulation(read: RegistrationLightSeedPopulationRead, native: boolean) {
    return __p_performLightSeedPopulationImpl(this, read, native)
  }
  _p_boundLightSeed(operation: AuthorityRuntimeReferenceBoundLightSeedOperation, row?: AuthorityObjectLightSeedNativeRow) {
    return __p_boundLightSeedImpl(this, operation, row)
  }
  assertBoundLightSeedRow(operation: AuthorityRuntimeReferenceBoundLightSeedOperation, row: AuthorityObjectLightSeedNativeRow) {
    return _assertBoundLightSeedRowImpl(this, operation, row)
  }
  reviewBoundLightSeedPopulationRow(operation: AuthorityRuntimeReferenceBoundLightSeedOperation) {
    return _reviewBoundLightSeedPopulationRowImpl(this, operation)
  }
  _p_readBoundLightSeedRevision() {
    return __p_readBoundLightSeedRevisionImpl(this)
  }
  readBoundLightSeedSelectedRow(operation: AuthorityRuntimeReferenceBoundLightSeedOperation, row: AuthorityObjectLightSeedNativeRow) {
    return _readBoundLightSeedSelectedRowImpl(this, operation, row)
  }
  assertBoundLightSeedFactsTail(operation: AuthorityRuntimeReferenceBoundLightSeedOperation, row: AuthorityObjectLightSeedNativeRow, tail: AuthorityObjectLightSeedFactsTail) {
    return _assertBoundLightSeedFactsTailImpl(this, operation, row, tail)
  }
  reviewBoundLightSeedFactsTail(operation: AuthorityRuntimeReferenceBoundLightSeedOperation, row: AuthorityObjectLightSeedNativeRow, tail: AuthorityObjectLightSeedFactsTail) {
    return _reviewBoundLightSeedFactsTailImpl(this, operation, row, tail)
  }
  latchBoundLightSeedFault(operation: AuthorityRuntimeReferenceBoundLightSeedOperation, fault: unknown): void {
    const read = this._p_lightSeedPopulationRead
    if (read?.operation === operation) read.context.frame.latch(fault)
  }
}
export interface OriginalLightSeedReferenceMethods {
  readonly handleFor: AuthorityRuntimeReferences['handleFor']
  readonly allocationRow: AuthorityRuntimeReferences['allocationRow']
  readonly allocationRevision: AuthorityRuntimeReferences['allocationRevision']
  readonly mapManagerGetter: Function
  readonly createPopulationReview: AuthorityRuntimeReferences['createPopulationReview']
  readonly assertPopulationReview: AuthorityRuntimeReferences['assertPopulationReview']
  readonly capturePopulationFixedAllocationCheck: AuthorityRuntimeReferences['capturePopulationFixedAllocationCheck']
}
export const originalLightSeedReferenceMethods: OriginalLightSeedReferenceMethods = joinedFreeze({
  handleFor: AuthorityRuntimeReferences.prototype.handleFor,
  allocationRow: AuthorityRuntimeReferences.prototype.allocationRow,
  allocationRevision: AuthorityRuntimeReferences.prototype.allocationRevision,
  mapManagerGetter: joinedMapManager!,
  createPopulationReview: AuthorityRuntimeReferences.prototype.createPopulationReview,
  assertPopulationReview: AuthorityRuntimeReferences.prototype.assertPopulationReview,
  capturePopulationFixedAllocationCheck: AuthorityRuntimeReferences.prototype.capturePopulationFixedAllocationCheck,
})
export function readOriginalLightSeedReferenceMethods(): OriginalLightSeedReferenceMethods {
  return originalLightSeedReferenceMethods
}
export const lightPopulationRead = AuthorityRuntimeReferences.prototype.readLightSeedPopulation,
  lightBoundRow = AuthorityRuntimeReferences.prototype.reviewBoundLightSeedPopulationRow,
  lightAssertRow = AuthorityRuntimeReferences.prototype.assertBoundLightSeedRow,
  lightSelected = AuthorityRuntimeReferences.prototype.readBoundLightSeedSelectedRow,
  lightFactsTail = AuthorityRuntimeReferences.prototype.reviewBoundLightSeedFactsTail,
  lightAssertFactsTail = AuthorityRuntimeReferences.prototype.assertBoundLightSeedFactsTail,
  lightProtocolLatch = AuthorityRuntimeReferences.prototype.latchBoundLightSeedFault
export function lightSeedProtocolFault(
  refs: AuthorityRuntimeReferences,
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  fault: unknown,
): never {
  try {
    joinedApply(lightProtocolLatch, refs, [operation, fault])
  } catch {}
  throw fault
}
export function latchBoundLightSeedFault(
  refs: AuthorityRuntimeReferences,
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  fault: unknown,
): void {
  joinedApply(lightProtocolLatch, refs, [operation, fault])
}
export function reviewAuthorityRuntimeReferenceLightSeedPopulation(
  refs: AuthorityRuntimeReferences,
  operation: AuthorityObjectLightSeedPopulationOperation,
): void {
  try {
    joinedApply(lightPopulationRead, refs, [operation])
  } catch (error) {
    lightSeedProtocolFault(refs, operation, error)
  }
}
export function reviewBoundLightSeedPopulationRow(
  refs: AuthorityRuntimeReferences,
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
): void {
  try {
    joinedApply(lightBoundRow, refs, [operation])
  } catch (error) {
    lightSeedProtocolFault(refs, operation, error)
  }
}
export function assertBoundLightSeedRow(
  refs: AuthorityRuntimeReferences,
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  row: AuthorityObjectLightSeedNativeRow,
): void {
  try {
    joinedApply(lightAssertRow, refs, [operation, row])
  } catch (error) {
    lightSeedProtocolFault(refs, operation, error)
  }
}
export function readBoundLightSeedSelectedRow(
  refs: AuthorityRuntimeReferences,
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  row: AuthorityObjectLightSeedNativeRow,
): AuthorityRuntimeReferenceCandidateRow | null {
  try {
    return joinedApply(lightSelected, refs, [operation, row]) as AuthorityRuntimeReferenceCandidateRow | null
  } catch (error) {
    return lightSeedProtocolFault(refs, operation, error)
  }
}
export function reviewBoundLightSeedFactsTail(
  refs: AuthorityRuntimeReferences,
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  row: AuthorityObjectLightSeedNativeRow,
  tail: AuthorityObjectLightSeedFactsTail,
): void {
  try {
    joinedApply(lightFactsTail, refs, [operation, row, tail])
  } catch (error) {
    lightSeedProtocolFault(refs, operation, error)
  }
}
export function assertBoundLightSeedFactsTail(
  refs: AuthorityRuntimeReferences,
  operation: AuthorityRuntimeReferenceBoundLightSeedOperation,
  row: AuthorityObjectLightSeedNativeRow,
  tail: AuthorityObjectLightSeedFactsTail,
): void {
  try {
    joinedApply(lightAssertFactsTail, refs, [operation, row, tail])
  } catch (error) {
    lightSeedProtocolFault(refs, operation, error)
  }
}

export const populationHandleFor = AuthorityRuntimeReferences.prototype.handleFor,
  populationAllocationRow = AuthorityRuntimeReferences.prototype.allocationRow,
  populationCurrentAllocationReview = AuthorityRuntimeReferences.prototype.assertCurrentAllocationPopulation,
  populationPoolValid = OriginalObjectPool.prototype.isValidHandle,
  populationMapGet = Map.prototype.get

export const planningPopulationCapture = AuthorityRuntimeReferences.prototype.capturePlanningPopulation,
  planningPopulationRead = AuthorityRuntimeReferences.prototype.readPlanningPopulation,
  planningPopulationAssert = AuthorityRuntimeReferences.prototype.assertPlanningPopulation,
  planningPopulationDispose = AuthorityRuntimeReferences.prototype.disposePlanningPopulation
export function captureAuthorityRuntimeReferencePlanningPopulation(
  owner: AuthorityRuntimeReferences,
): AuthorityRuntimeReferencePlanningPopulation {
  return planningPopulationCapture.call(owner)
}
export function readAuthorityRuntimeReferencePlanningPopulation(
  owner: AuthorityRuntimeReferences,
  cap: AuthorityRuntimeReferencePlanningPopulation,
): AuthorityRuntimeReferencePlanningRows {
  return planningPopulationRead.call(owner, cap)
}
export function assertAuthorityRuntimeReferencePlanningPopulation(
  owner: AuthorityRuntimeReferences,
  cap: AuthorityRuntimeReferencePlanningPopulation,
  capture = false,
): void {
  planningApply(planningPopulationAssert, owner, [cap, capture])
}
export function disposeAuthorityRuntimeReferencePlanningPopulation(
  owner: AuthorityRuntimeReferences,
  cap: AuthorityRuntimeReferencePlanningPopulation,
): void {
  planningPopulationDispose.call(owner, cap)
}

export const referenceRewindPrepare = AuthorityRuntimeReferences.prototype.preparePlanningRewind,
  referenceRewindCandidate = AuthorityRuntimeReferences.prototype.assertPlanningRewindCandidate,
  referenceRewindRebase = AuthorityRuntimeReferences.prototype.rebasePlanningAfterRewind,
  referenceRewindJoin = AuthorityRuntimeReferences.prototype.assertPlanningRewindJoin,
  referenceRewindDispose = AuthorityRuntimeReferences.prototype.disposePlanningRewind
export function prepareAuthorityRuntimeReferencePlanningRewind(
  owner: AuthorityRuntimeReferences,
  old: AuthorityRuntimeReferencePlanningPopulation,
  prepared: PreparedRuntimeReferences,
): AuthorityRuntimeReferencePlanningRewind {
  return referenceRewindPrepare.call(owner, old, prepared)
}
export function assertAuthorityRuntimeReferencePlanningRewindCandidate(
  owner: AuthorityRuntimeReferences,
  receipt: AuthorityRuntimeReferencePlanningRewind,
  old: AuthorityRuntimeReferencePlanningPopulation,
  allocations?: AuthorityRuntimeReferenceCandidate,
): void {
  referenceRewindCandidate.call(owner, receipt, old, allocations)
}
export function rebaseAuthorityRuntimeReferencePlanningAfterRewind(
  owner: AuthorityRuntimeReferences,
  receipt: AuthorityRuntimeReferencePlanningRewind,
): AuthorityRuntimeReferencePlanningPopulation {
  return referenceRewindRebase.call(owner, receipt)
}
export function assertAuthorityRuntimeReferencePlanningRewindJoin(
  owner: AuthorityRuntimeReferences,
  receipt: AuthorityRuntimeReferencePlanningRewind,
  old: AuthorityRuntimeReferencePlanningPopulation,
  next: AuthorityRuntimeReferencePlanningPopulation,
  allocations?: AuthorityRuntimeReferenceCandidate,
): void {
  referenceRewindJoin.call(owner, receipt, old, next, allocations)
}
export function disposeAuthorityRuntimeReferencePlanningRewind(
  owner: AuthorityRuntimeReferences,
  receipt: AuthorityRuntimeReferencePlanningRewind,
): void {
  referenceRewindDispose.call(owner, receipt)
}

export const planningGroundHistoryCapture = AuthorityRuntimeReferences.prototype.capturePlanningGroundHistory,
  planningGroundHistoryChildren = AuthorityRuntimeReferences.prototype.assertPlanningGroundHistoryChildren
export function captureAuthorityRuntimeReferencePlanningGroundHistory(
  owner: AuthorityRuntimeReferences,
  population: AuthorityRuntimeReferencePlanningPopulation,
  history: OriginalSourceHistory,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
): OriginalSourceHistoryPlanningLifetime {
  return planningApply(planningGroundHistoryCapture, owner, [population, history, rows, manager])
}
export function assertAuthorityRuntimeReferencePlanningGroundHistoryChildren(
  owner: AuthorityRuntimeReferences,
  population: AuthorityRuntimeReferencePlanningPopulation,
  child: OriginalSourceHistoryPlanningLifetime,
  history: OriginalSourceHistory,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
): void {
  planningApply(planningGroundHistoryChildren, owner, [population, child, history, rows, manager])
}

export const planningGroundCaptureRead = AuthorityRuntimeReferences.prototype.readPlanningPopulationForGroundCapture
export function readAuthorityRuntimeReferencePlanningPopulationForGroundCapture(
  owner: AuthorityRuntimeReferences,
  cap: AuthorityRuntimeReferencePlanningPopulation,
): AuthorityRuntimeReferencePlanningRows {
  return planningApply(planningGroundCaptureRead, owner, [cap])
}

export const referenceSpatialCapture = AuthorityRuntimeReferences.prototype.captureSpatialView,
  referenceSpatialAssert = AuthorityRuntimeReferences.prototype.assertSpatialView,
  referenceSpatialSnapshot = AuthorityRuntimeReferences.prototype.readSpatialSnapshot,
  referenceSpatialMember = AuthorityRuntimeReferences.prototype.readSpatialMember,
  referenceSpatialDispose = AuthorityRuntimeReferences.prototype.disposeSpatialView
export function captureAuthorityRuntimeReferenceSpatialView(
  owner: AuthorityRuntimeReferences,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
  population: AuthorityRuntimeReferencePlanningPopulation,
): AuthorityRuntimeReferenceSpatialView {
  return spatialApply(referenceSpatialCapture, owner, [manager, maps, population])
}
export function assertAuthorityRuntimeReferenceSpatialView(
  owner: AuthorityRuntimeReferences,
  view: AuthorityRuntimeReferenceSpatialView,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
  expectedPopulation?: AuthorityRuntimeReferencePlanningPopulation,
): void {
  spatialApply(referenceSpatialAssert, owner, [view, manager, maps, expectedPopulation])
}
export function readAuthorityRuntimeReferenceSpatialSnapshot(
  owner: AuthorityRuntimeReferences,
  view: AuthorityRuntimeReferenceSpatialView,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
): AuthorityRuntimeReferenceSpatialSnapshot {
  return spatialApply(referenceSpatialSnapshot, owner, [view, manager, maps])
}
export function readAuthorityRuntimeReferenceSpatialMember(
  owner: AuthorityRuntimeReferences,
  view: AuthorityRuntimeReferenceSpatialView,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
  handle: OriginalObjectHandle,
): AuthorityRuntimeReferenceSpatialMember | null {
  return spatialApply(referenceSpatialMember, owner, [view, manager, maps, handle])
}
export function disposeAuthorityRuntimeReferenceSpatialView(
  owner: AuthorityRuntimeReferences,
  view: AuthorityRuntimeReferenceSpatialView,
): void {
  spatialApply(referenceSpatialDispose, owner, [view])
}

export const captureOnlyPrepare = AuthorityRuntimeReferences.prototype.prepareCapturesCommit,
  captureOnlyAssert = AuthorityRuntimeReferences.prototype.assertCapturesCommit
export function prepareAuthorityRuntimeReferenceCapturesCommit(
  owner: AuthorityRuntimeReferences,
  batch: AuthorityRuntimeCaptureBatch,
  supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
): PreparedRuntimeReferenceCaptures {
  return planningApply(captureOnlyPrepare, owner, supplierReview ? [batch, supplierReview] : [batch])
}

export const capturedGroundBeforeRevision = AuthorityRuntimeReferences.prototype.matchesCapturedGroundBeforeRevision
export const capturedUniverseBeforeRevision = AuthorityRuntimeReferences.prototype.assertCapturedUniverseBeforeRevision
export const capturedUniversePrepare = AuthorityRuntimeReferences.prototype.prepareCapturedUniverse,
  capturedUniverseWith = AuthorityRuntimeReferences.prototype.withCapturedUniverse,
  capturedUniverseAssert = AuthorityRuntimeReferences.prototype.assertCapturedUniverse
export function prepareAuthorityRuntimeReferenceCapturedUniverse(
  owner: AuthorityRuntimeReferences,
  registry: ReadonlyMap<string, Entity>,
  universe: AuthorityReferenceUniverse,
  registration: StagedEntityRegistration,
  batch: AuthorityRuntimeCaptureBatch,
  review: AuthorityRuntimeReferenceCaptureSupplierReview,
): PreparedRuntimeReferences {
  return joinedApply(capturedUniversePrepare, owner, [registry, universe, registration, batch, review])
}
export function withAuthorityRuntimeReferenceCapturedUniverse<T>(
  owner: AuthorityRuntimeReferences,
  prepared: PreparedRuntimeReferences,
  batch: AuthorityRuntimeCaptureBatch,
  review: AuthorityRuntimeReferenceCaptureSupplierReview,
  body: () => T,
): T {
  return joinedApply(capturedUniverseWith, owner, [prepared, batch, review, body])
}
export function assertAuthorityRuntimeReferenceCapturedUniverseJoined(
  owner: AuthorityRuntimeReferences,
  prepared: PreparedRuntimeReferences,
  batch: AuthorityRuntimeCaptureBatch,
  phase: AuthorityRuntimeCapturedUniversePhase,
): void {
  joinedApply(capturedUniverseAssert, owner, [prepared, batch, phase])
}
export function assertAuthorityRuntimeReferenceCapturedUniverseBeforeRevision(
  owner: AuthorityRuntimeReferences,
  prepared: PreparedRuntimeReferences,
  batch: AuthorityRuntimeCaptureBatch,
  expected: object,
): void {
  joinedApply(capturedUniverseBeforeRevision, owner, [prepared, batch, expected])
}

export function matchesAuthorityRuntimeReferenceCapturedGroundBeforeRevision(
  owner: AuthorityRuntimeReferences,
  allocations: AuthorityRuntimeReferenceCandidate,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  expected: object,
  observed: object,
): boolean {
  return joinedApply(capturedGroundBeforeRevision, owner, [allocations, manager, registry, expected, observed])
}

export const registrationUniversePrepare = AuthorityRuntimeReferences.prototype.prepareRegistrationUniverse,
  registrationUniverseWith = AuthorityRuntimeReferences.prototype.withRegistrationUniverse,
  registrationUniverseAssert = AuthorityRuntimeReferences.prototype.assertRegistrationUniverse
export function prepareAuthorityRuntimeReferenceRegistrationUniverse(
  owner: AuthorityRuntimeReferences,
  registry: ReadonlyMap<string, Entity>,
  universe: AuthorityReferenceUniverse,
  registration: StagedEntityRegistration,
  review: AuthorityRuntimeReferenceCaptureSupplierReview,
): PreparedRuntimeReferences {
  return joinedApply(registrationUniversePrepare, owner, [registry, universe, registration, review])
}
export function withAuthorityRuntimeReferenceRegistrationUniverse<T>(
  owner: AuthorityRuntimeReferences,
  prepared: PreparedRuntimeReferences,
  review: AuthorityRuntimeReferenceCaptureSupplierReview,
  body: () => T,
): T {
  return joinedApply(registrationUniverseWith, owner, [prepared, review, body])
}
export function assertAuthorityRuntimeReferenceRegistrationUniverse(
  owner: AuthorityRuntimeReferences,
  prepared: PreparedRuntimeReferences,
  registration: StagedEntityRegistration,
): void {
  joinedApply(registrationUniverseAssert, owner, [prepared, registration])
}

export const registrationUniverseCurrentSupplier = AuthorityRuntimeReferences.prototype.reviewRegistrationCurrentSupplier
export function reviewAuthorityRuntimeReferenceRegistrationCurrentSupplier<T>(
  owner: AuthorityRuntimeReferences,
  prepared: PreparedRuntimeReferences,
  body: () => T,
): T {
  return joinedApply(registrationUniverseCurrentSupplier, owner, [prepared, body])
}

export const projectileReferenceReserve = AuthorityRuntimeReferences.prototype.reserveProjectileReference,
  projectileReferenceRead = AuthorityRuntimeReferences.prototype.readPendingProjectileReference,
  projectileReferenceAssertOwner = AuthorityRuntimeReferences.prototype.assertPendingProjectileReferenceOwner,
  projectileReferenceCapture = AuthorityRuntimeReferences.prototype.capturePendingProjectileGoalNotification
export function reserveAuthorityPendingProjectileReference(
  owner: AuthorityRuntimeReferences,
  ...args: Parameters<AuthorityRuntimeReferences['reserveProjectileReference']>
): AuthorityPendingProjectileReference {
  return joinedApply(projectileReferenceReserve, owner, args)
}
export function readAuthorityPendingProjectileReference(
  owner: AuthorityRuntimeReferences,
  ...args: Parameters<AuthorityRuntimeReferences['readPendingProjectileReference']>
): ReturnType<AuthorityRuntimeReferences['readPendingProjectileReference']> {
  return joinedApply(projectileReferenceRead, owner, args)
}
export function assertAuthorityPendingProjectileReferenceOwner(
  owner: AuthorityRuntimeReferences,
  ...args: Parameters<AuthorityRuntimeReferences['assertPendingProjectileReferenceOwner']>
): void {
  joinedApply(projectileReferenceAssertOwner, owner, args)
}
export function captureAuthorityPendingProjectileGoalNotification(
  owner: AuthorityRuntimeReferences,
  ...args: Parameters<AuthorityRuntimeReferences['capturePendingProjectileGoalNotification']>
): OriginalNotificationWrites {
  return joinedApply(projectileReferenceCapture, owner, args)
}

export const registrationNativeMapRead = AuthorityRuntimeReferences.prototype.readRegistrationNativeMapInvocation,
  registrationNativeMapPerform = AuthorityRuntimeReferences.prototype.performRegistrationNativeMapInvocation
export function registrationNativeMapRequestOwner(request: AuthorityRuntimeReferenceRegistrationNativeMapRequest): {
  owner: AuthorityRuntimeReferences
  nonce: object
} {
  const binding =
      request && typeof request === 'object'
        ? (joinedApply(joinedWeakGet, registrationNativeMapRequests, [request]) as
            | { owner: WeakRef<AuthorityRuntimeReferences>; nonce: object }
            | undefined)
        : undefined,
    owner = binding
      ? (joinedApply(joinedDeref, binding.owner, []) as AuthorityRuntimeReferences | undefined)
      : undefined
  joinedCheck(binding && owner, 'unminted or expired native registration Map request')
  return { owner, nonce: binding.nonce }
}
export function readAuthorityRuntimeReferenceRegistrationNativeMapInvocation(
  request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
): AuthorityRuntimeReferenceRegistrationNativeMapInvocation {
  const binding = registrationNativeMapRequestOwner(request)
  return joinedApply(registrationNativeMapRead, binding.owner, [request, binding.nonce])
}
export function performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(
  request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
): unknown {
  const binding = registrationNativeMapRequestOwner(request)
  return joinedApply(registrationNativeMapPerform, binding.owner, [request, binding.nonce])
}

export const registrationCandidateScopeAssert = AuthorityRuntimeReferences.prototype.assertRegistrationCandidateScope
export function assertAuthorityRuntimeReferenceRegistrationCandidateScope(
  owner: AuthorityRuntimeReferences,
  allocations: AuthorityRuntimeReferenceCandidate,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  registration: StagedEntityRegistration,
): void {
  joinedApply(registrationCandidateScopeAssert, owner, [allocations, manager, registry, registration])
}

export const routePrefixOwner = AuthorityRuntimeReferences.isOrdinaryRoutePrefixOwner,
  routePrefixReview = AuthorityRuntimeReferences.prototype.reviewRoutePrefixOperation,
  routePrefixAssert = AuthorityRuntimeReferences.prototype.assertBoundRoutePrefixOperation,
  routePrefixRevoke = AuthorityRuntimeReferences.prototype.revokeBoundRoutePrefixOperation
export const groundPopulationReview = AuthorityRuntimeReferences.prototype.reviewRetainedGroundPopulation
export function reviewRetainedAuthorityGroundPopulation(
  owner: AuthorityRuntimeReferences,
  audit: (read: AllocationRowReader) => void,
): boolean {
  return joinedApply(groundPopulationReview, owner, [audit])
}
export function reviewAuthorityRuntimeReferenceRoutePrefix(
  owner: AuthorityRuntimeReferences,
  operation: AuthoritySourceGroundRoutePrefixOperation,
): void {
  // An unknown DATA receiver keeps the exact original public allocation read.
  // The private brand test has no Proxy trap or public method dispatch.
  if (!joinedApply(routePrefixOwner, undefined, [owner])) {
    routePrefixPerform(operation, false)
    return
  }
  joinedApply(routePrefixReview, owner, [operation])
}
export function assertBoundAuthorityRuntimeReferenceRoutePrefix(
  owner: AuthorityRuntimeReferences,
  operation: AuthoritySourceGroundRoutePrefixOperation,
): void {
  joinedApply(routePrefixAssert, owner, [operation])
}

/** Admission metadata only; executes no caller/provider and grants no scope. */
export function isAuthorityRuntimeReferenceRoutePrefixEnvironmentCurrent(): boolean {
  try {
    return routePrefixEnvironmentCurrent() && joinedCurrentParserDispatch() && joinedFixedIteratorDispatch()
  } catch {
    return false
  }
}

export function revokeBoundAuthorityRuntimeReferenceRoutePrefix(
  owner: AuthorityRuntimeReferences,
  operation: AuthoritySourceGroundRoutePrefixOperation,
): void {
  joinedApply(routePrefixRevoke, owner, [operation])
}

// Capture the defining implementation, rather than a mutable public wrapper.
export const ordinaryAllocationRevision = AuthorityRuntimeReferences.prototype.allocationRevision,
  allocationRevisionTopology = AuthorityRuntimeReferences.canShareAllocationRevisionClose
export function canShareAuthorityRuntimeReferenceAllocationRevisionClose(owner: unknown): boolean {
  return allocationRevisionTopology(owner)
}

// Captured defining implementation. The boolean grants no Source, registry
// membership, allocation lifetime, draft, operation or mutation permission.
export const allocationTableMetadataCurrent = AuthorityRuntimeReferences.isAllocationTableMetadataCurrent
export function isAuthorityRuntimeReferenceAllocationTableMetadataCurrent(owner: unknown, expected: unknown): boolean {
  return joinedApply(allocationTableMetadataCurrent, undefined, [owner, expected]) as boolean
}

export const bloodReferenceReserve = AuthorityRuntimeReferences.prototype.reserveBloodReference,
  bloodReferenceRead = AuthorityRuntimeReferences.prototype.readPendingBloodReference,
  bloodReferenceAssertOwner = AuthorityRuntimeReferences.prototype.assertPendingBloodReferenceOwner,
  bloodReferenceCapture = AuthorityRuntimeReferences.prototype.capturePendingBloodGoalNotification
export function reserveAuthorityPendingBloodReference(
  owner: AuthorityRuntimeReferences,
  ...args: Parameters<AuthorityRuntimeReferences['reserveBloodReference']>
): AuthorityPendingBloodReference {
  return joinedApply(bloodReferenceReserve, owner, args)
}
export function readAuthorityPendingBloodReference(
  owner: AuthorityRuntimeReferences,
  ...args: Parameters<AuthorityRuntimeReferences['readPendingBloodReference']>
): ReturnType<AuthorityRuntimeReferences['readPendingBloodReference']> {
  return joinedApply(bloodReferenceRead, owner, args)
}
export function assertAuthorityPendingBloodReferenceOwner(
  owner: AuthorityRuntimeReferences,
  ...args: Parameters<AuthorityRuntimeReferences['assertPendingBloodReferenceOwner']>
): void {
  joinedApply(bloodReferenceAssertOwner, owner, args)
}
export function captureAuthorityPendingBloodGoalNotification(
  owner: AuthorityRuntimeReferences,
  ...args: Parameters<AuthorityRuntimeReferences['capturePendingBloodGoalNotification']>
): OriginalNotificationWrites {
  return joinedApply(bloodReferenceCapture, owner, args)
}

export const bloodBirthNotification = AuthorityRuntimeReferences.prototype.peekBloodBirthGoalNotification
export function readAuthorityBloodBirthNotification(
  references: AuthorityRuntimeReferences,
  owner: AuthorityBloodBirths,
  actor: AuthorityEntity,
): OriginalNotificationWrites {
  return joinedApply(bloodBirthNotification, references, [owner, actor])
}

export const pcCorpseDeathNotification = AuthorityRuntimeReferences.prototype.peekPcCorpseDeathNotification
export function readAuthorityPcCorpseDeathNotification(
  references: AuthorityRuntimeReferences,
  owner: import('./AuthorityOriginalPcCorpse').default,
  actor: AuthorityEntity,
): OriginalNotificationWrites {
  return joinedApply(pcCorpseDeathNotification, references, [owner, actor])
}

export const npcCorpseDeathNotification = AuthorityRuntimeReferences.prototype.peekNpcCorpseDeathNotification
export function readAuthorityNpcCorpseDeathNotification(
  references: AuthorityRuntimeReferences,
  owner: import('./AuthorityOriginalNpcCorpse').default,
  actor: AuthorityEntity,
): OriginalNotificationWrites {
  return joinedApply(npcCorpseDeathNotification, references, [owner, actor])
}
