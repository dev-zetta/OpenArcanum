// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { AuthorityEntity } from './AuthorityTypes'
import type AuthorityOriginalNpcEquipment from './AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalInventorySpeedGrant } from './AuthorityOriginalInventorySpeed'
import type {
  AuthorityOriginalNpcEquipmentExpected,
  AuthorityOriginalNpcEquipmentPickupCompletion,
} from './AuthorityOriginalNpcEquipment'
import { performance } from 'node:perf_hooks'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import ScriptEngine, { type ScriptNativePlanningState } from '../../shared/scripting/ScriptEngine'
import Prototype from '../../shared/entity/Prototype'
import Entity from '../../shared/entity/Entity'
import {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntityPlanningAllocationStamp,
  type EntitySpatialAllocationStamp,
} from '../../shared/entity/Manager'
import {
  readOwnedRegistryProperty,
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
} from '../../shared/entity/OwnedRegistryGeneration'
import InventoryOwnership from './InventoryOwnership'
import AuthoritySourceGroundOrder from './AuthoritySourceGroundOrder'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningPoint,
  readAuthorityRawPlanningFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import { copyOriginalNotificationReference, type OriginalNotificationReference } from './OriginalNotificationReferences'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidateKey,
  type AuthorityRuntimeReferenceCandidateRow,
} from './AuthorityRuntimeReferences'
import type AuthorityOriginalNpcMotion from './AuthorityOriginalNpcMotion'
import {
  type OriginalNpcMotionRunResult,
  readAuthorityOriginalNpcRunMotionEffect,
  stageAuthorityOriginalNpcRunBegin,
  stageAuthorityOriginalNpcRunUpdate,
  stageAuthorityOriginalNpcRunMoveCleanup,
  stageAuthorityOriginalNpcRunRootCleanup,
  stageAuthorityOriginalNpcRunRotation,
  stageAuthorityOriginalNpcPickupFinish,
  readAuthorityOriginalNpcCurrentAid,
} from './AuthorityOriginalNpcMotion'
import {
  readAuthorityOriginalNpcMotionInputs,
  readAuthorityOriginalNpcRunInputs,
} from './AuthorityOriginalNpcMotionInputs'
import { readAuthorityOriginalNpcPlannerInputs } from './AuthorityOriginalNpcPlannerInputs'
import OriginalConversationState from './OriginalConversationState'
import {
  assertOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  originalSocialInt,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import type AuthorityOriginalNpcRouteWorld from './AuthorityOriginalNpcRouteWorld'
import type AuthorityOriginalSourceRestoreGeneration from './AuthorityOriginalSourceRestore'
import {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
  type PreparedAuthorityOriginalSourceBinding,
} from './AuthorityOriginalSourceRestore'
import {
  readAuthorityOriginalSpellCastingEmptyClock,
  captureAuthorityOriginalEmptyRegistrationClock,
  assertAuthorityOriginalEmptyRegistrationClock,
  type AuthorityOriginalEmptyRegistrationClock,
} from './AuthorityOriginalSpellCasting'
import type AuthorityOriginalSpellCasting from './AuthorityOriginalSpellCasting'
import type {
  OriginalAnimationCellKey,
  OriginalAnimationCellView,
  OriginalAnimationDispatch,
  OriginalAnimationClock,
  OriginalAnimationSchedulerCheckpoint,
} from './OriginalAnimationScheduler'
import {
  type AuthorityOriginalNpcRouteWorldOptions,
  reserveAuthorityOriginalNpcRouteRegistration,
  reserveAuthorityOriginalNpcRouteRegistrationPrefix,
  type PreparedAuthorityOriginalNpcRouteRegistration,
  readAuthorityOriginalNpcRoutePickupNear as routePickupNear,
  readAuthorityOriginalNpcRouteCollision as routeCollision,
  readAuthorityOriginalNpcRouteCollisionBlocked as routeBlocked,
  readAuthorityOriginalNpcRouteAdjacent as routeAdjacent,
  readAuthorityOriginalNpcRouteTerrainBlocked as routeTerrain,
  readAuthorityOriginalNpcRouteFirstRestriction as routeRestriction,
  readAuthorityOriginalNpcRouteObjectRestricts as routeRestricts,
  readAuthorityOriginalNpcRouteFirstSpecialRestriction as routeSpecial,
  readAuthorityOriginalNpcRouteDestinationBlocked as routeDestination,
  readAuthorityOriginalNpcRouteSelectedObjectFlags as routeBaseFlags,
  assertAuthorityOriginalNpcRoutePlanningInstall as routePlanningInstall,
  planAuthorityOriginalNpcRouteNativePath as routeNativePath,
  tryAuthorityOriginalNpcRouteAdjacentNativePath as routeAdjacentNativePath,
  readAuthorityOriginalNpcRouteSelectedRunFacts as routeRunFacts,
  readAuthorityOriginalNpcRouteRunSceneryContext as routeSceneryContext,
  readAuthorityOriginalNpcRouteRunNextTileInterrupt as routeNextTileInterrupt,
  lookupAuthorityOriginalNpcRouteFootstep as routeFootstep,
  runAuthorityOriginalNpcRouteCenterEffects as routeCenter,
} from './AuthorityOriginalNpcRouteWorld'
import {
  assertAuthorityOriginalSourceRegistrationQueuePrefix,
  assertAuthorityOriginalSourceRegistrationQueueWorld,
  assertAuthorityOriginalSourceRegistrationOperation,
  reviewAuthorityOriginalSourceRegistrationCurrentSupplier,
  type AuthorityOriginalSourceRegistrationPrefix,
  type AuthorityOriginalSourceRegistrationOperation,
  assertAuthorityOriginalNpcRunQueueWorld,
  readAuthorityOriginalNpcRunQueueInitialState,
  readAuthorityOriginalNpcRunQueuePolicy,
  readAuthorityOriginalNpcRunRegistrationEnabled,
  readAuthorityOriginalNpcRunCombatMode,
  readAuthorityOriginalNpcPickupCounter,
  appendAuthorityOriginalNpcRunRegistrationCaptures,
  accountAuthorityOriginalNpcRun,
  arbitrateAuthorityOriginalNpcRunPriority,
  presentAuthorityOriginalNpcRunMutedSound,
  readAuthorityOriginalNpcRunCasting,
  readAuthorityOriginalNpcRunActorPriority,
  assertAuthorityOriginalNpcRunSchedulerBinding,
  readAuthorityOriginalNpcRunSchedulerWork,
  readAuthorityOriginalNpcRunSchedulerClock as worldSchedulerClock,
  captureAuthorityOriginalNpcRunSchedulerRegistration,
  assertAuthorityOriginalNpcRunSchedulerRegistration,
  readAuthorityOriginalNpcRunSchedulerSnapshot,
  readAuthorityOriginalNpcRunSchedulerRestore,
} from './AuthorityOriginalSpellWorld'
import {
  createOriginalQueuedRunState,
  validateOriginalRunScratch,
  validateOriginalQueuedRunState,
  requestOriginalQueuedRun,
  requestOriginalQueuedMoveNear,
  interruptOriginalQueuedRun,
  stepOriginalQueuedRun,
  type OriginalQueuedRunState,
  type OriginalRunContext,
  type OriginalRunNativePoint,
  type OriginalRunPath,
  type OriginalRunScratch,
  type OriginalQueuedRunHost,
} from './OriginalQueuedRun'
import { findOriginalRunPath, type OriginalRunPlannerHost } from './OriginalRunPlanner'
import type {
  AuthorityNpcPlanningBudgetReading,
  AuthorityNpcPlanningBudgetCheckpoint,
  OriginalNpcPlanningBudgetImage,
  OriginalNpcPlanningBudgetState,
} from './AuthorityOriginalNpcPlanningBudget'
import { originalActorCollisionFlags } from './OriginalActorCollision'
import { originalSpellRotationBetween } from './OriginalSpellGeometry'
import {
  ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE,
  RegistrationPrefixWeakMap,
  RegistrationPrefixWeakSet,
  assertDraft,
  check,
  clock,
  coldPumpCell,
  fail,
  frozen,
  handleFor,
  integer,
  optionKeys,
  owners,
  pair,
  pickupArrayMap,
  pickupEffects,
  pickupLive,
  pickupPinGet,
  pickupRegistryFreeze,
  pickupRouteReads,
  planningOwnerHas,
  proof,
  registrationPrefixReceipts,
  resolve,
  retired,
  same,
  savedPickupTarget,
  sharedApply,
  steps,
  sync,
  type AuthorityOriginalNpcPickupCaptureInputs,
  type AuthorityOriginalNpcPickupEffect,
  type AuthorityOriginalNpcPickupEffectFinalized,
  type AuthorityOriginalNpcPickupEffectOperand,
  type AuthorityOriginalNpcPickupRouteOperand,
  type AuthorityOriginalNpcPickupRouteRead,
  type AuthorityOriginalNpcPickupTarget,
  type AuthorityOriginalNpcPickupTargetView,
  type AuthorityOriginalNpcRunMotionCapsule,
  type AuthorityOriginalNpcRunMotionIntrinsics,
  type AuthorityOriginalNpcRunOpcode,
  type AuthorityOriginalNpcRunPumpCell,
  type AuthorityOriginalNpcRunQueueOptions,
  type AuthorityOriginalNpcRunQueuePhase,
  type AuthorityOriginalNpcRunQueueStatus,
  type AuthorityOriginalNpcRunSchedulerReading,
  type AuthorityOriginalNpcRunStep,
  type AuthorityOriginalNpcRunStepView,
  type OriginalNpcPickupSavedTarget,
  type OriginalNpcRunSharedSnapshot,
  type PickupEffectBinding,
  type PickupRouteReadBinding,
  type PickupTargetPin,
  type PreparedAuthorityOriginalNpcRunQueue,
  type PreparedAuthorityOriginalNpcRunRegistration,
  type PreparedAuthorityOriginalNpcRunRestore,
  type QueueCheckpointRestore,
  type QueueRegistration,
  type QueueRegistrationTerminal,
  type RetainedPickupTarget,
  type SearchBudget,
  type SourceAi,
  type StepBinding,
  type Work,
} from './npc-run-queue/support'
import {
  _m_bindAnimationScheduler as _bindAnimationSchedulerImpl,
  _m_readSharedExternal as _readSharedExternalImpl,
  _m_captureMotionCapsule as _captureMotionCapsuleImpl,
  _m_planningInstall as _planningInstallImpl,
  _m_initialize as _initializeImpl,
  _m_readWorldStatus as _readWorldStatusImpl,
  _m_assertGoalPolicy as _assertGoalPolicyImpl,
  _m_readGoalSlot as _readGoalSlotImpl,
  _m_readPrioritySlot as _readPrioritySlotImpl,
  _m_readActorPriority as _readActorPriorityImpl,
  _m__p_equipmentOwner as __p_equipmentOwnerImpl,
  _m_notifyEquipmentChanged as _notifyEquipmentChangedImpl,
  _m_notifyInventoryChanged as _notifyInventoryChangedImpl,
  _m_isInventoryFlags as _isInventoryFlagsImpl,
  _m_isEquipmentFlags as _isEquipmentFlagsImpl,
  _m_isControlRequest as _isControlRequestImpl,
  _m_isPickupRequest as _isPickupRequestImpl,
  _m_reserveRegistration as _reserveRegistrationImpl,
  _m_reserveRegistrationPrefix as _reserveRegistrationPrefixImpl,
  _m__p_nativeRegistrationPrefix as __p_nativeRegistrationPrefixImpl,
  _m__p_terminalRegistrationPrefix as __p_terminalRegistrationPrefixImpl,
  _m_captureRegistrationOperands as _captureRegistrationOperandsImpl,
  _m_completeRegistrationPrefix as _completeRegistrationPrefixImpl,
  _m__p_disposeRegistrationTarget as __p_disposeRegistrationTargetImpl,
  _m__p_sameRegistrationNotices as __p_sameRegistrationNoticesImpl,
  _m__p_mintRegistrationTarget as __p_mintRegistrationTargetImpl,
  _m__p_assertRegistrationTarget as __p_assertRegistrationTargetImpl,
  _m__p_bindRegistrationPrefix as __p_bindRegistrationPrefixImpl,
  _m__p_registrationSemanticReview as __p_registrationSemanticReviewImpl,
  _m__p_registrationPrefixStep as __p_registrationPrefixStepImpl,
  _m__p_registrationPrefix as __p_registrationPrefixImpl,
  _m__p_bindRegistration as __p_bindRegistrationImpl,
  _m__p_registrationStep as __p_registrationStepImpl,
  _m__p_checkpointReading as __p_checkpointReadingImpl,
  _m__p_restorePrefix as __p_restorePrefixImpl,
  _m__p_bindPickupRestoreRegistries as __p_bindPickupRestoreRegistriesImpl,
  _m__p_pickupRestoreRegistryTail as __p_pickupRestoreRegistryTailImpl,
  _m__p_restoreReading as __p_restoreReadingImpl,
  _m_snapshotShared as _snapshotSharedImpl,
  _m_checkpointState as _checkpointStateImpl,
  _m_prepareSharedRestore as _prepareSharedRestoreImpl,
  _m_restoreState as _restoreStateImpl,
  _m__p_checkpointStep as __p_checkpointStepImpl,
  _m__p_preparePickupTarget as __p_preparePickupTargetImpl,
  _m__p_closePickupTarget as __p_closePickupTargetImpl,
} from './npc-run-queue/methods-1'
import {
  _m__p_observePickupTarget as __p_observePickupTargetImpl,
  _m__p_reviewPickupTargetData as __p_reviewPickupTargetDataImpl,
  _m__p_reviewPickupTarget as __p_reviewPickupTargetImpl,
  _m_readPickupTargetForCapture as _readPickupTargetForCaptureImpl,
  _m_readPickupRegistrationCaptureInputs as _readPickupRegistrationCaptureInputsImpl,
  _m_capturePickupRegistrationObjects as _capturePickupRegistrationObjectsImpl,
  _m__p_capturePickupRegistration as __p_capturePickupRegistrationImpl,
  _m__p_targetData as __p_targetDataImpl,
  _m__p_observeRetainedTarget as __p_observeRetainedTargetImpl,
  _m__p_lineage as __p_lineageImpl,
  _m__p_mintRetainedTarget as __p_mintRetainedTargetImpl,
  _m__p_ownedFrames as __p_ownedFramesImpl,
  _m__p_restorePickupTarget as __p_restorePickupTargetImpl,
  _m__p_assertRestoredPickupTargetRow as __p_assertRestoredPickupTargetRowImpl,
  _m__p_assertRestoredPickupTarget as __p_assertRestoredPickupTargetImpl,
  _m_requestPickupShared as _requestPickupSharedImpl,
  _m__p_pickupAllocatedCell as __p_pickupAllocatedCellImpl,
  _m__p_pickupRouteClose as __p_pickupRouteCloseImpl,
  _m__p_pickupRouteObserve as __p_pickupRouteObserveImpl,
  _m__p_pickupRouteBinding as __p_pickupRouteBindingImpl,
  _m_readPickupRouteOperand as _readPickupRouteOperandImpl,
  _m__p_withPickupRoute as __p_withPickupRouteImpl,
  _m__p_planPickupRoute as __p_planPickupRouteImpl,
  _m_bindPickupEquipment as _bindPickupEquipmentImpl,
  _m__p_pickupEffectBinding as __p_pickupEffectBindingImpl,
  _m__p_closePickupEffect as __p_closePickupEffectImpl,
  _m__p_observePickupEffect as __p_observePickupEffectImpl,
  _m_readPickupEffectOperand as _readPickupEffectOperandImpl,
  _m_notifyPickupInsertion as _notifyPickupInsertionImpl,
  _m__p_pickupEffect as __p_pickupEffectImpl,
  _m__p_reviewPickupEffect as __p_reviewPickupEffectImpl,
  _m_readPickupEffect as _readPickupEffectImpl,
  _m__p_pickupHost as __p_pickupHostImpl,
  _m__p_pickupRequestWork as __p_pickupRequestWorkImpl,
  _m__p_work as __p_workImpl,
  _m__p_operation as __p_operationImpl,
  _m__p_request as __p_requestImpl,
  _m_interrupt as _interruptImpl,
  _m__p_interruptUnselected as __p_interruptUnselectedImpl,
  _m__p_step as __p_stepImpl,
  _m_stepShared as _stepSharedImpl,
  _m_stepSharedExternal as _stepSharedExternalImpl,
  _m__p_reviewPump as __p_reviewPumpImpl,
  _m__p_pumpCallback as __p_pumpCallbackImpl,
  _m__p_cancelEvents as __p_cancelEventsImpl,
  _m__p_budgetInterrupt as __p_budgetInterruptImpl,
  _m__p_policy as __p_policyImpl,
  _m__p_captureAi as __p_captureAiImpl,
  _m__p_reviewAi as __p_reviewAiImpl,
  _m__p_pathFlags as __p_pathFlagsImpl,
  _m__p_runCost as __p_runCostImpl,
} from './npc-run-queue/methods-2'
import {
  _m__p_slot400Flags as __p_slot400FlagsImpl,
  _m__p_nextTile as __p_nextTileImpl,
  _m__p_host as __p_hostImpl,
  _m__p_routeLimit as __p_routeLimitImpl,
  _m__p_findRoute as __p_findRouteImpl,
  _m__p_beginSearch as __p_beginSearchImpl,
  _m__p_physical as __p_physicalImpl,
  _m__p_installMotionResult as __p_installMotionResultImpl,
  _m_assertStep as _assertStepImpl,
  _m__p_reviewExecutingStep as __p_reviewExecutingStepImpl,
  _m_readStep as _readStepImpl,
  _m_adjacent as _adjacentImpl,
  _m_effort as _effortImpl,
  _m_effect as _effectImpl,
  _m_prepareFinalizedWorld as _prepareFinalizedWorldImpl,
  _m__p_reviewEquipment as __p_reviewEquipmentImpl,
  _m__p_review as __p_reviewImpl,
  _m__p_phase as __p_phaseImpl,
  _m__p_release as __p_releaseImpl,
  _m_dispose as _disposeImpl,
} from './npc-run-queue/methods-3'
export {
  ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE,
  captureOriginalNpcRunSearchBudget,
  readOriginalNpcRunSharedSnapshot,
  restoreOriginalNpcRunSearchBudget,
  type AuthorityOriginalNpcPickupCaptureInputs,
  type AuthorityOriginalNpcPickupEffect,
  type AuthorityOriginalNpcPickupEffectFinalized,
  type AuthorityOriginalNpcPickupEffectOperand,
  type AuthorityOriginalNpcPickupRouteOperand,
  type AuthorityOriginalNpcPickupRouteRead,
  type AuthorityOriginalNpcPickupTarget,
  type AuthorityOriginalNpcPickupTargetView,
  type AuthorityOriginalNpcRunMotionCapsule,
  type AuthorityOriginalNpcRunMotionIntrinsics,
  type AuthorityOriginalNpcRunOpcode,
  type AuthorityOriginalNpcRunPumpCell,
  type AuthorityOriginalNpcRunQueueInitialState,
  type AuthorityOriginalNpcRunQueueOptions,
  type AuthorityOriginalNpcRunQueuePhase,
  type AuthorityOriginalNpcRunQueuePolicy,
  type AuthorityOriginalNpcRunQueueStatus,
  type AuthorityOriginalNpcRunSchedulerReading,
  type AuthorityOriginalNpcRunSchedulerRegistration,
  type AuthorityOriginalNpcRunSchedulerWork,
  type AuthorityOriginalNpcRunStep,
  type AuthorityOriginalNpcRunStepView,
  type OriginalNpcPickupSavedTarget,
  type OriginalNpcPickupTargetLineage,
  type OriginalNpcRunSavedFrame,
  type OriginalNpcRunSavedState,
  type OriginalNpcRunSharedSnapshot,
  type PreparedAuthorityOriginalNpcRunQueue,
  type PreparedAuthorityOriginalNpcRunRegistration,
  type PreparedAuthorityOriginalNpcRunRestore,
} from './npc-run-queue/support'

export default class AuthorityOriginalNpcRunQueue {
  get profile(): 'selected-source-lukan-native-run-queue-v1' | 'source-critter-native-run-queue-v1' {
    return this._p_ai?.prototype === 17262
      ? 'source-critter-native-run-queue-v1'
      : 'selected-source-lukan-native-run-queue-v1'
  }
  _p_checkpointRestore: QueueCheckpointRestore | null = null
  _p_options: AuthorityOriginalNpcRunQueueOptions | null
  _p_state: OriginalQueuedRunState | null = null
  _p_slotGeneration = 0
  _p_motionCapsule: AuthorityOriginalNpcRunMotionCapsule | null = null
  _p_ai: SourceAi | null = null
  _p_pump: AuthorityOriginalNpcRunPumpCell = coldPumpCell()
  _p_sharedGrant: object | null = null
  _p_sharedCell: OriginalAnimationCellView | null = null
  _p_registration: QueueRegistration | null = null
  _p_registrationPrefixRetired = new RegistrationPrefixWeakMap<object, QueueRegistrationTerminal>()
  _p_registrationPrefixSources = new RegistrationPrefixWeakSet<AuthorityOriginalSourceRegistrationPrefix>()
  /** partial is a dispatcher diagnostic, NOT persisted native slot/path+24. */
  _p_budget: SearchBudget = { window: 0, initialized: false, count: 0, elapsed: 0 }
  _p_partial = 0
  _p_pending: Work | null = null
  _p_pickupTargetPins = new WeakMap<AuthorityOriginalNpcPickupTarget, PickupTargetPin>()
  _p_retainedTarget: RetainedPickupTarget | null = null
  _p_pickupRouteRead: PickupRouteReadBinding | null = null
  _p_pickupEffectRead: PickupEffectBinding | null = null
  _p_pickupEquipment: Readonly<{
    owner: WeakRef<AuthorityOriginalNpcEquipment>
    expected: AuthorityOriginalNpcEquipmentExpected
  }> | null = null
  _p_drafts = new WeakMap<ScriptTransactionDraft, Work>()
  _p_busy = false
  _p_callback: StepBinding | null = null
  constructor(input: AuthorityOriginalNpcRunQueueOptions) {
    check(
      input &&
        typeof input === 'object' &&
        !types.isProxy(input) &&
        [Object.prototype, null].includes(Object.getPrototypeOf(input)) &&
        Reflect.ownKeys(input).length === optionKeys.length,
      'exact actual Source supplier tuple required',
    )
    const copy: Record<string, unknown> = {}
    for (const key of optionKeys) {
      const d = Object.getOwnPropertyDescriptor(input, key)
      check(d && Object.hasOwn(d, 'value'), 'queue supplier tuple must be own DATA')
      copy[key] = d.value
    }
    this._p_options = Object.freeze(copy) as unknown as AuthorityOriginalNpcRunQueueOptions
    owners.add(this)
  }
  bindAnimationScheduler(world: AuthorityOriginalNpcRunQueueOptions['world'], grant: object) {
    return _bindAnimationSchedulerImpl(this, world, grant)
  }
  usesSharedScheduler(world: AuthorityOriginalNpcRunQueueOptions['world']): boolean {
    check(this._p_scope().world === world, 'foreign Queue scheduler owner')
    return this._p_sharedGrant !== null
  }
  readSharedClock(world: AuthorityOriginalNpcRunQueueOptions['world']): OriginalAnimationClock | null {
    const o = this._p_scope()
    check(o.world === world, 'foreign Queue clock owner')
    if (!this._p_sharedGrant) return null
    const value = worldSchedulerClock(world, this, o, this._p_sharedGrant)
    check(value, 'actual bound Core clock required')
    return value
  }
  /** Finite committed-state route observation. No process/cell/grant escapes;
   * the actual World clock proof authenticates the retained bound owner pair. */
  readSharedExternal(world: AuthorityOriginalNpcRunQueueOptions['world']) {
    return _readSharedExternalImpl(this, world)
  }
  _p_scope(): AuthorityOriginalNpcRunQueueOptions {
    check(this._p_options && planningOwnerHas.call(owners, this), 'queue owner expired')
    return this._p_options
  }
  _p_world(draft: ScriptTransactionDraft | null, phase: AuthorityOriginalNpcRunQueuePhase): void {
    const o = this._p_scope()
    if (this._p_ai) this._p_reviewAi()
    sync(assertAuthorityOriginalNpcRunQueueWorld(o.world, this, o, draft, phase))
    check(this._p_options === o, 'Source World changed during queue proof')
    if (this._p_ai) this._p_reviewAi()
  }
  /** Private-World setup plumbing. This token alone grants no Source operation;
   * genuine World must retain the same Queue/Motion/provider/capsule tuple. */
  captureMotionCapsule(motion: AuthorityOriginalNpcMotion, world: AuthorityOriginalNpcRunQueueOptions['world']) {
    return _captureMotionCapsuleImpl(this, motion, world)
  }
  _p_checkMotionCapsule(
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    motion: AuthorityOriginalNpcMotion,
    provider: AuthorityOriginalNpcRunMotionIntrinsics,
  ): void {
    const o = this._p_scope()
    check(
      this._p_motionCapsule === capsule && o.motion === motion && provider === capturedRunMotionIntrinsics,
      'foreign/copied/expired native Motion capsule or provider',
    )
  }
  reviewMotionCapsule(
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    motion: AuthorityOriginalNpcMotion,
    provider: AuthorityOriginalNpcRunMotionIntrinsics,
  ): void {
    this._p_checkMotionCapsule(capsule, motion, provider)
  }
  /** Called only by Motion's genuine installation fence after its last
   * callback. Deliberately performs no callbackful World/Source review. */
  planningInstall(capsule: AuthorityOriginalNpcRunMotionCapsule, step: AuthorityOriginalNpcRunStep, motion: AuthorityOriginalNpcMotion, draft: ScriptTransactionDraft) {
    return _planningInstallImpl(this, capsule, step, motion, draft)
  }
  /** Identity-only to avoid recursion through World's actual policy checker. */
  assertMotionCapsule(
    capsule: AuthorityOriginalNpcRunMotionCapsule,
    motion: AuthorityOriginalNpcMotion,
    world: AuthorityOriginalNpcRunQueueOptions['world'],
    provider: AuthorityOriginalNpcRunMotionIntrinsics,
  ): void {
    this._p_checkMotionCapsule(capsule, motion, provider)
    check(this._p_scope().world === world, 'native Motion capsule belongs to another World')
  }
  initialize() {
    return _initializeImpl(this)
  }
  assertBindings(expected: AuthorityOriginalNpcRunQueueOptions): void {
    const o = this._p_scope()
    for (const key of optionKeys) check(o[key] === expected[key], 'queue supplier belongs to another world')
  }
  /** Numeric observation only. It is never a serialized/restore capability. */
  inspect(): Readonly<{ state: OriginalQueuedRunState; partialCount: number; pending: boolean }> {
    check(
      !this._p_checkpointRestore && !this._p_registration && !this._p_busy && !this._p_pending,
      'queue ordinary observation while a transaction is outstanding',
    )
    this._p_world(null, 'live')
    check(this._p_state, 'queue was not initialized')
    return frozen({ state: structuredClone(this._p_state), partialCount: this._p_partial, pending: this._p_pending !== null })
  }
  /** Numeric diagnostics only; no serialized Source or restore capability. */
  /** Native dispatch metadata only. This never validates Source services or
   * lends a retained target; held16 is intentionally included by pointer. */
  hasRetainedPickupTarget(): boolean {
    check(this._p_options && this._p_state, 'native retained-target dispatch requires a live initialized Queue')
    return this._p_retainedTarget !== null
  }
  readPumpCell(): AuthorityOriginalNpcRunPumpCell {
    check(
      !this._p_checkpointRestore && !this._p_registration && !this._p_busy && !this._p_pending,
      'Queue pump observation while a transaction is outstanding',
    )
    this._p_world(null, 'live')
    check(this._p_state, 'Queue was not initialized')
    this._p_reviewPump(this._p_state, this._p_pump, this._p_slotGeneration)
    return this._p_pump
  }
  /** Pure identity/numeric observation for World's PRIVATE pairing/barrier.
   * It must not call back into World and cannot approve a Source operation. */
  readWorldStatus(world: AuthorityOriginalNpcRunQueueOptions['world']) {
    return _readWorldStatusImpl(this, world)
  }
  /** Identity-only finite writer proof. No World or draft callback. */
  assertGoalPolicy(world: AuthorityOriginalNpcRunQueueOptions['world'], actor: AuthorityEntity) {
    return _assertGoalPolicyImpl(this, world, actor)
  }
  /** Actual committed and same-draft candidate slot identity. */
  readGoalSlot(world: AuthorityOriginalNpcRunQueueOptions['world'], draft: ScriptTransactionDraft | null) {
    return _readGoalSlotImpl(this, world, draft)
  }
  /** Defining-owner numeric metadata only. World joins this exact private
   * payload to the actual common allocation before deriving native idSlot. */
  readPrioritySlot(world: AuthorityOriginalNpcRunQueueOptions['world'], draft: ScriptTransactionDraft, phase: AuthorityOriginalNpcRunQueuePhase) {
    return _readPrioritySlotImpl(this, world, draft, phase)
  }
  /** A read reserves this Queue's ordinary prefix, but does not begin Core or
   * budget work. The first real operation promotes the same enlisted guard. */
  readActorPriority(world: AuthorityOriginalNpcRunQueueOptions['world'], actor: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readActorPriorityImpl(this, world, actor, draft)
  }
  _p_equipmentOwner(owner: AuthorityOriginalNpcEquipment, expected: AuthorityOriginalNpcEquipmentExpected) {
    return __p_equipmentOwnerImpl(this, owner, expected)
  }
  /** Native436FA0 -> 436F30: only the actual allocated actor slot receives
   * bit80. No scheduler, search budget, scratch, event or Motion operation. */
  notifyEquipmentChanged(owner: AuthorityOriginalNpcEquipment, expected: AuthorityOriginalNpcEquipmentExpected, draft: ScriptTransactionDraft) {
    return _notifyEquipmentChangedImpl(this, owner, expected, draft)
  }
  /**436FA0/436F30 with a distinct defining Effects grant. Only the real
   * selected common Run slot changes; timing is consumed later by4305D0. */
  notifyInventoryChanged(grant: AuthorityOriginalInventorySpeedGrant, draft: ScriptTransactionDraft) {
    return _notifyInventoryChangedImpl(this, grant, draft)
  }
  isInventoryFlags(prepared: PreparedAuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft) {
    return _isInventoryFlagsImpl(this, prepared, draft)
  }
  /** Metadata-only exact receipt identity; no caller tags or DTO capability. */
  isEquipmentFlags(prepared: PreparedAuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft) {
    return _isEquipmentFlagsImpl(this, prepared, draft)
  }
  /** Exact sealed request receipt. World independently proves no Route/Motion row. */
  isControlRequest(prepared: PreparedAuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft) {
    return _isControlRequestImpl(this, prepared, draft)
  }
  /** Exact native4356C0 entry, including ordinary refusal. This classifier
   * retains its genuine cleanup Motion; it grants no plain control-only or
   * mixed ItemCandidate admission. World/Server must compose those owners. */
  isPickupRequest(prepared: PreparedAuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft) {
    return _isPickupRequestImpl(this, prepared, draft)
  }
  _p_live(draft: ScriptTransactionDraft): AuthorityOriginalNpcRunQueueOptions {
    check(!this._p_checkpointRestore && !this._p_registration, 'Queue registration is outstanding')
    const o = this._p_scope()
    assertDraft.call(o.scripts.engine, draft)
    this._p_world(draft, 'live')
    check(this._p_state, 'queue was not initialized')
    return o
  }
  /** Reserve before World creates the actual generation. No source state is
   * copied or adopted; retained Queue/event pointers must stay identical. */
  reserveRegistration(world: AuthorityOriginalNpcRunQueueOptions['world'], draft?: ScriptTransactionDraft) {
    return _reserveRegistrationImpl(this, world, draft)
  }
  static _p_registrationReceipt(
    owner: WeakRef<AuthorityOriginalNpcRunQueue>,
    token: object,
  ): PreparedAuthorityOriginalNpcRunRegistration {
    let terminal = false
    const call = (
      operation:
        | 'preflightApply'
        | 'apply'
        | 'preflightRollback'
        | 'rollback'
        | 'rollbackComplete'
        | 'publish'
        | 'discard'
        | 'finishPublication',
    ) => {
      if (terminal) {
        check(operation === 'discard', 'Queue registration receipt is terminal')
        return
      }
      const value = owner.deref()
      check(value, 'Queue registration owner expired')
      value._p_registrationStep(token, operation)
      if (
        operation === 'rollbackComplete' ||
        operation === 'finishPublication' ||
        (operation === 'discard' && !value._p_registration)
      )
        terminal = true
    }
    return Object.freeze({
      bindGeneration: (g: AuthorityOriginalSourceRestoreGeneration, t: AuthorityEntity) => {
        const value = owner.deref()
        check(value && !terminal, 'Queue registration expired')
        value._p_bindRegistration(token, g, t)
      },
      preflightApply: () => call('preflightApply'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      rollbackComplete: () => call('rollbackComplete'),
      publish: () => call('publish'),
      discard: () => call('discard'),
      finishPublication: () => call('finishPublication'),
    })
  }
  /** Native bootstrap only. The genuine World prefix owns the registration;
   * semantic World/scheduler/Route suppliers are deferred to its fresh scope. */
  reserveRegistrationPrefix(world: AuthorityOriginalNpcRunQueueOptions['world'], source: AuthorityOriginalSourceRegistrationPrefix) {
    return _reserveRegistrationPrefixImpl(this, world, source)
  }
  static _p_prefixRegistrationReceipt(
    owner: WeakRef<AuthorityOriginalNpcRunQueue>,
    token: object,
  ): PreparedAuthorityOriginalNpcRunRegistration {
    let terminal = false
    const call = (
      operation:
        | 'preflightApply'
        | 'apply'
        | 'preflightRollback'
        | 'rollback'
        | 'rollbackComplete'
        | 'publish'
        | 'discard'
        | 'finishPublication',
    ) => {
      if (terminal) {
        check(operation === 'discard', 'Queue registration receipt is terminal')
        return
      }
      const value = pickupLive(owner)
      check(value, 'Queue registration prefix owner expired')
      value._p_registrationPrefixStep(token, operation)
      if (
        operation === 'rollbackComplete' ||
        operation === 'finishPublication' ||
        (operation === 'discard' && !value._p_registration)
      )
        terminal = true
    }
    return pickupRegistryFreeze({
      bindGeneration: (generation: AuthorityOriginalSourceRestoreGeneration, target: AuthorityEntity) => {
        const value = pickupLive(owner)
        check(value && !terminal, 'Queue registration prefix owner expired')
        const work = value._p_registration
        check(work?.prefix && work.token === token, 'Queue registration prefix generation expired')
        value._p_bindRegistrationPrefix(work, generation, target)
      },
      preflightApply: () => call('preflightApply'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      rollbackComplete: () => call('rollbackComplete'),
      publish: () => call('publish'),
      discard: () => call('discard'),
      finishPublication: () => call('finishPublication'),
    })
  }
  _p_registrationReceiptPrefix(receipt: PreparedAuthorityOriginalNpcRunRegistration): QueueRegistration {
    const role = sharedApply(pickupPinGet, registrationPrefixReceipts, [receipt]) as
        | { readonly owner: WeakRef<AuthorityOriginalNpcRunQueue>; readonly token: object }
        | undefined,
      w = this._p_registration
    check(
      role && pickupLive(role.owner) === this && w?.prefix && w.token === role.token,
      'foreign or expired actual Queue registration prefix receipt',
    )
    return w
  }
  _p_nativeRegistrationPrefix(w: QueueRegistration) {
    return __p_nativeRegistrationPrefixImpl(this, w)
  }
  _p_terminalRegistrationPrefix(receipt: PreparedAuthorityOriginalNpcRunRegistration) {
    return __p_terminalRegistrationPrefixImpl(this, receipt)
  }
  reviewRegistrationPrefix(receipt: PreparedAuthorityOriginalNpcRunRegistration): void {
    if (!this._p_registration) {
      this._p_terminalRegistrationPrefix(receipt)
      return
    }
    const w = this._p_registrationReceiptPrefix(receipt)
    assertAuthorityOriginalSourceRegistrationQueuePrefix(w.options.world, w.prefix!.source, this, w.options)
    this._p_nativeRegistrationPrefix(w)
  }
  captureRegistrationOperands(receipt: PreparedAuthorityOriginalNpcRunRegistration, raw: AuthorityRawPlanningData) {
    return _captureRegistrationOperandsImpl(this, receipt, raw)
  }
  _p_registrationSupplier<T>(w: QueueRegistration, body: () => T): T {
    check(w.prefix, 'actual early Queue prefix required')
    return reviewAuthorityOriginalSourceRegistrationCurrentSupplier(w.options.world, w.prefix.source, body)
  }
  completeRegistrationPrefix(receipt: PreparedAuthorityOriginalNpcRunRegistration, operation: AuthorityOriginalSourceRegistrationOperation) {
    return _completeRegistrationPrefixImpl(this, receipt, operation)
  }
  _p_disposeRegistrationTarget(target: RetainedPickupTarget | null) {
    return __p_disposeRegistrationTargetImpl(this, target)
  }
  _p_sameRegistrationNotices(a: RetainedPickupTarget, b: RetainedPickupTarget) {
    return __p_sameRegistrationNoticesImpl(this, a, b)
  }
  _p_mintRegistrationTarget(w: QueueRegistration, source: ReturnType<typeof readAuthorityOriginalSourceRestore>) {
    return __p_mintRegistrationTargetImpl(this, w, source)
  }
  _p_assertRegistrationTarget(w: QueueRegistration, source: ReturnType<typeof readAuthorityOriginalSourceRestore>, phase: AuthorityOriginalSourceRestorePhase) {
    return __p_assertRegistrationTargetImpl(this, w, source, phase)
  }
  _p_bindRegistrationPrefix(w: QueueRegistration, generation: AuthorityOriginalSourceRestoreGeneration, target: AuthorityEntity) {
    return __p_bindRegistrationPrefixImpl(this, w, generation, target)
  }
  _p_registrationSemanticReview(w: QueueRegistration, r: ReturnType<typeof readAuthorityOriginalSourceRestore>, phase: AuthorityOriginalSourceRestorePhase) {
    return __p_registrationSemanticReviewImpl(this, w, r, phase)
  }
  _p_registrationPrefixStep(token: object, operation:
      | 'preflightApply'
      | 'apply'
      | 'preflightRollback'
      | 'rollback'
      | 'rollbackComplete'
      | 'publish'
      | 'discard'
      | 'finishPublication') {
    return __p_registrationPrefixStepImpl(this, token, operation)
  }
  _p_registrationPrefix(token: object) {
    return __p_registrationPrefixImpl(this, token)
  }
  _p_bindRegistration(token: object, generation: AuthorityOriginalSourceRestoreGeneration, target: AuthorityEntity) {
    return __p_bindRegistrationImpl(this, token, generation, target)
  }
  _p_registrationStep(token: object, operation:
      | 'preflightApply'
      | 'apply'
      | 'preflightRollback'
      | 'rollback'
      | 'rollbackComplete'
      | 'publish'
      | 'discard'
      | 'finishPublication') {
    return __p_registrationStepImpl(this, token, operation)
  }

  _p_checkpointReading(reading: AuthorityOriginalNpcRunSchedulerReading, state: OriginalQueuedRunState, pump: AuthorityOriginalNpcRunPumpCell, generation: number, cell: OriginalAnimationCellView | null) {
    return __p_checkpointReadingImpl(this, reading, state, pump, generation, cell)
  }
  _p_restorePrefix(token: object) {
    return __p_restorePrefixImpl(this, token)
  }
  /** Native DATA-only allowance: the actual generation authenticated this
   * pair. Logical Queue undo precedes outer Manager/References undo, so either
   * exact Map may still be installed while the private reservation exists. */
  _p_bindPickupRestoreRegistries(w: QueueCheckpointRestore, source: ReturnType<typeof readAuthorityOriginalSourceRestore>) {
    return __p_bindPickupRestoreRegistriesImpl(this, w, source)
  }
  _p_pickupRestoreRegistryTail(w: QueueCheckpointRestore, which: 'before' | 'candidate') {
    return __p_pickupRestoreRegistryTailImpl(this, w, which)
  }
  _p_restoreReading(w: QueueCheckpointRestore, phase: AuthorityOriginalSourceRestorePhase) {
    return __p_restoreReadingImpl(this, w, phase)
  }
  snapshotShared() {
    return _snapshotSharedImpl(this)
  }
  checkpointState() {
    return _checkpointStateImpl(this)
  }
  prepareSharedRestore(input: unknown, generation: AuthorityOriginalSourceRestoreGeneration, expected: AuthorityOriginalSourceRestoreOwners) {
    return _prepareSharedRestoreImpl(this, input, generation, expected)
  }
  restoreState(generation: AuthorityOriginalSourceRestoreGeneration, expected: AuthorityOriginalSourceRestoreOwners, phase: AuthorityOriginalSourceRestorePhase) {
    return _restoreStateImpl(this, generation, expected, phase)
  }
  static _p_checkpointReceipt(
    owner: WeakRef<AuthorityOriginalNpcRunQueue>,
    token: object,
  ): PreparedAuthorityOriginalNpcRunRestore {
    let terminal = false
    const perform = (
      op:
        | 'preflightApply'
        | 'apply'
        | 'preflightRollback'
        | 'rollback'
        | 'publish'
        | 'discard'
        | 'rollbackComplete'
        | 'finishPublication',
    ) => {
      if (terminal) {
        check(op === 'discard', 'Queue checkpoint receipt is terminal')
        return
      }
      const self = owner.deref()
      check(self, 'Queue checkpoint owner expired')
      self._p_checkpointStep(token, op)
      if (!self._p_checkpointRestore) terminal = true
    }
    return Object.freeze({
      rollbackBarrier: true,
      preflightApply: () => perform('preflightApply'),
      apply: () => perform('apply'),
      preflightRollback: () => perform('preflightRollback'),
      rollback: () => perform('rollback'),
      publish: () => perform('publish'),
      discard: () => perform('discard'),
      rollbackComplete: () => perform('rollbackComplete'),
      finishPublication: () => perform('finishPublication'),
    })
  }
  _p_checkpointStep(token: object, op:
      | 'preflightApply'
      | 'apply'
      | 'preflightRollback'
      | 'rollback'
      | 'publish'
      | 'discard'
      | 'rollbackComplete'
      | 'finishPublication') {
    return __p_checkpointStepImpl(this, token, op)
  }

  /** Prepare from the ACTUAL current initial Source Item allocation. This
   * does not admit pickup, allocate a goal or initialize a saved raw handle.
   * Held items are legitimate native constructor arguments too; selector20's
   * future held-LOCATION writer is a separate owner, not borrowed here. */
  preparePickupTarget(target: AuthorityEntity, draft: ScriptTransactionDraft): AuthorityOriginalNpcPickupTarget {
    check(!this._p_busy, 'native pickup target preparation is nonreentrant')
    this._p_live(draft)
    check(this._p_sharedGrant && target instanceof Entity && !types.isProxy(target), 'actual Source Item target required')
    this._p_busy = true
    try {
      return draft.guard(() => this._p_preparePickupTarget(this._p_work(draft, 'read'), target))
    } finally {
      this._p_busy = false
    }
  }
  /** Reached by4356C0 only AFTER eligibility, priority3 arbitration and the
   * successful real common allocator. A refused actor/allocation never reads
   * target Reference/Ground/Ownership providers or mints a target capability. */
  _p_preparePickupTarget(work: Work, target: AuthorityEntity) {
    return __p_preparePickupTargetImpl(this, work, target)
  }
  _p_closePickupTarget(raw: AuthorityRawPlanningData, allocation: EntityPlanningAllocationStamp, entity: AuthorityEntity, registry: AuthorityOriginalNpcRunQueueOptions['manager']['entities']) {
    return __p_closePickupTargetImpl(this, raw, allocation, entity, registry)
  }
  _p_observePickupTarget<T>(raw: AuthorityRawPlanningData, allocation: EntityPlanningAllocationStamp, entity: AuthorityEntity, registry: AuthorityOriginalNpcRunQueueOptions['manager']['entities'], body: () => T) {
    return __p_observePickupTargetImpl(this, raw, allocation, entity, registry, body)
  }
  _p_reviewPickupTargetData(work: Work, cap: AuthorityOriginalNpcPickupTarget) {
    return __p_reviewPickupTargetDataImpl(this, work, cap)
  }
  _p_reviewPickupTarget(work: Work, cap: AuthorityOriginalNpcPickupTarget) {
    return __p_reviewPickupTargetImpl(this, work, cap)
  }
  readPickupTargetForCapture(world: AuthorityOriginalNpcRunQueueOptions['world'], cap: AuthorityOriginalNpcPickupTarget, draft: ScriptTransactionDraft) {
    return _readPickupTargetForCaptureImpl(this, world, cap, draft)
  }
  readPickupRegistrationCaptureInputs(world: AuthorityOriginalNpcRunQueueOptions['world'], cap: AuthorityOriginalNpcPickupTarget, draft: ScriptTransactionDraft) {
    return _readPickupRegistrationCaptureInputsImpl(this, world, cap, draft)
  }
  /** The REAL443EB0 sub-operation for upcoming44D730 registration: captures
   * actor, target and three null parameters in World's one cumulative prefix.
   * This returns actual notifications, never a scheduling/registration ack.
   * Future constructor must call it only after successful native allocation. */
  capturePickupRegistrationObjects(cap: AuthorityOriginalNpcPickupTarget, draft: ScriptTransactionDraft) {
    return _capturePickupRegistrationObjectsImpl(this, cap, draft)
  }
  _p_capturePickupRegistration(work: Work, cap: AuthorityOriginalNpcPickupTarget) {
    return __p_capturePickupRegistrationImpl(this, work, cap)
  }
  _p_targetData(target: RetainedPickupTarget) {
    return __p_targetDataImpl(this, target)
  }
  _p_observeRetainedTarget<T>(target: RetainedPickupTarget, body: () => T) {
    return __p_observeRetainedTargetImpl(this, target, body)
  }
  _p_lineage(row: AuthorityRuntimeReferenceCandidateRow, target: RetainedPickupTarget) {
    return __p_lineageImpl(this, row, target)
  }
  _p_reviewRetainedTarget(target: RetainedPickupTarget): AuthorityEntity {
    const o = this._p_scope(),
      entity = this._p_targetData(target),
      row = this._p_observeRetainedTarget(target, () => sharedApply(pickupAllocationRow, o.references, [target.handle])),
      resolved = this._p_observeRetainedTarget(target, () => sharedApply(pickupResolve, o.references, [target.handle]))
    check(row && resolved?.entity === entity, 'retained pickup live handle expired')
    this._p_lineage(row, target)
    return entity
  }
  _p_mintRetainedTarget(view: AuthorityOriginalNpcPickupTargetView, notifications: readonly OriginalNotificationReference[], restore?: QueueCheckpointRestore) {
    return __p_mintRetainedTargetImpl(this, view, notifications, restore)
  }
  _p_disposeRetainedTarget(target: RetainedPickupTarget | null): void {
    if (target) {
      disposeManagerSpatialAllocation(this._p_scope().manager, target.allocation)
      disposeAuthorityRawPlanningData(target.raw)
    }
  }
  _p_ownedFrames(state: OriginalQueuedRunState, target: RetainedPickupTarget | null) {
    return __p_ownedFramesImpl(this, state, target)
  }
  _p_savedRetainedTarget(target: RetainedPickupTarget): OriginalNpcPickupSavedTarget {
    this._p_reviewRetainedTarget(target)
    return savedPickupTarget({
      profile: ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE,
      lineage: target.lineage,
      slots: sharedApply(pickupArrayMap, target.notifications, [
        (row: OriginalNotificationReference) => row.saved,
      ]) as OriginalNotificationReference['saved'][],
    })
  }
  _p_restorePickupTarget(w: QueueCheckpointRestore, saved: OriginalNpcPickupSavedTarget, phase: 'before') {
    return __p_restorePickupTargetImpl(this, w, saved, phase)
  }
  _p_assertRestoredPickupTargetRow(w: QueueCheckpointRestore, saved: OriginalNpcPickupSavedTarget, target: RetainedPickupTarget, source: ReturnType<typeof readAuthorityOriginalSourceRestore>, phase: 'before' | 'installed' | 'publication') {
    return __p_assertRestoredPickupTargetRowImpl(this, w, saved, target, source, phase)
  }
  _p_assertRestoredPickupTarget(w: QueueCheckpointRestore, saved: OriginalNpcPickupSavedTarget, phase: 'before' | 'installed' | 'publication') {
    return __p_assertRestoredPickupTargetImpl(this, w, saved, phase)
  }
  /** Actual4356C0/44D3B0/44D730 constructor in the existing common owner.
   * No Host admission is enabled by exporting this trusted World endpoint. */
  requestPickupShared(target: AuthorityEntity | null, draft: ScriptTransactionDraft) {
    return _requestPickupSharedImpl(this, target, draft)
  }
  /** Read the real private allocation AFTER GoalAdd. No callback/provider
   * occurs here; the earlier pre-allocation null proof is intentionally not
   * reused across the actual allocator's mutation of this same Work. */
  _p_pickupAllocatedCell(work: Work) {
    return __p_pickupAllocatedCellImpl(this, work)
  }
  _p_pickupRouteClose(binding: PickupRouteReadBinding) {
    return __p_pickupRouteCloseImpl(this, binding)
  }
  _p_pickupRouteObserve<T>(binding: PickupRouteReadBinding, body: () => T) {
    return __p_pickupRouteObserveImpl(this, binding, body)
  }
  _p_pickupRouteBinding(permit: AuthorityOriginalNpcPickupRouteRead, route: AuthorityOriginalNpcRouteWorld, draft: ScriptTransactionDraft) {
    return __p_pickupRouteBindingImpl(this, permit, route, draft)
  }
  readPickupRouteOperand(permit: AuthorityOriginalNpcPickupRouteRead, route: AuthorityOriginalNpcRouteWorld, draft: ScriptTransactionDraft) {
    return _readPickupRouteOperandImpl(this, permit, route, draft)
  }
  readPickupRouteCollisionFlags(
    permit: AuthorityOriginalNpcPickupRouteRead,
    route: AuthorityOriginalNpcRouteWorld,
    draft: ScriptTransactionDraft,
  ): number {
    const { binding, work } = this._p_pickupRouteBinding(permit, route, draft)
    check(binding.purpose === 'near', 'collision flags require actual425130 callback')
    return this._p_pickupRouteObserve(binding, () => this._p_slot400Flags(work))
  }
  reviewPickupRouteSupplier<T>(
    permit: AuthorityOriginalNpcPickupRouteRead,
    route: AuthorityOriginalNpcRouteWorld,
    draft: ScriptTransactionDraft,
    body: () => T,
  ): T {
    const { binding } = this._p_pickupRouteBinding(permit, route, draft)
    return this._p_pickupRouteObserve(binding, body)
  }
  _p_withPickupRoute<T>(work: Work, c: OriginalRunContext, target: RetainedPickupTarget, purpose: 'near' | 'plan', body: (permit: AuthorityOriginalNpcPickupRouteRead) => T) {
    return __p_withPickupRouteImpl(this, work, c, target, purpose, body)
  }
  _p_planPickupRoute(work: Work, c: OriginalRunContext, permit: AuthorityOriginalNpcPickupRouteRead) {
    return __p_planPickupRouteImpl(this, work, c, permit)
  }
  /** Once-only genuine Server startup enrollment, after existing Equipment
   * roles have joined. A caller's callback or similar tuple grants nothing. */
  bindPickupEquipment(owner: AuthorityOriginalNpcEquipment, expected: AuthorityOriginalNpcEquipmentExpected) {
    return _bindPickupEquipmentImpl(this, owner, expected)
  }
  _p_pickupEffectBinding(permit: AuthorityOriginalNpcPickupEffect, owner: AuthorityOriginalNpcEquipment, draft: ScriptTransactionDraft) {
    return __p_pickupEffectBindingImpl(this, permit, owner, draft)
  }
  _p_closePickupEffect(b: PickupEffectBinding) {
    return __p_closePickupEffectImpl(this, b)
  }
  _p_observePickupEffect<T>(b: PickupEffectBinding, body: () => T) {
    return __p_observePickupEffectImpl(this, b, body)
  }
  readPickupEffectOperand(owner: AuthorityOriginalNpcEquipment, permit: AuthorityOriginalNpcPickupEffect, draft: ScriptTransactionDraft) {
    return _readPickupEffectOperandImpl(this, owner, permit, draft)
  }
  reviewPickupEffectSupplier<T>(
    owner: AuthorityOriginalNpcEquipment,
    permit: AuthorityOriginalNpcPickupEffect,
    draft: ScriptTransactionDraft,
    body: () => T,
  ): T {
    const b = this._p_pickupEffectBinding(permit, owner, draft)
    check(typeof body === 'function', 'synchronous pickup effect supplier required')
    return this._p_observePickupEffect(b, body)
  }
  /** Only the real Equipment owner can mint this completion token, while its
   * private insertion proof is still inserted and CheckWield has been read. */
  notifyPickupInsertion(owner: AuthorityOriginalNpcEquipment, expected: AuthorityOriginalNpcEquipmentExpected, permit: AuthorityOriginalNpcPickupEffect, completion: AuthorityOriginalNpcEquipmentPickupCompletion, draft: ScriptTransactionDraft) {
    return _notifyPickupInsertionImpl(this, owner, expected, permit, completion, draft)
  }
  _p_pickupEffect(work: Work, c: OriginalRunContext, target: RetainedPickupTarget) {
    return __p_pickupEffectImpl(this, work, c, target)
  }
  _p_reviewPickupEffect(work: Work) {
    return __p_reviewPickupEffectImpl(this, work)
  }
  isPickupEffect(prepared: PreparedAuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft): boolean {
    const w = this._p_pending
    return (
      !!w &&
      w.draft === draft &&
      w.phase === 'sealed' &&
      w.operation === 'step' &&
      w.pickupEffect !== null &&
      w.pickupEffectReceipt === prepared
    )
  }
  readPickupEffect(prepared: PreparedAuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft) {
    return _readPickupEffectImpl(this, prepared, draft)
  }
  _p_pickupHost(work: Work) {
    return __p_pickupHostImpl(this, work)
  }

  /** Continue ONLY the actual4356C0 entry after this draft's genuine
   * maintenance notification or earlier movement request. The existing Work,
   * common scheduler, cell, counters and effects remain its authority. Public
   * interrupt/step entries retain the ordinary one-boundary rule. */
  _p_pickupRequestWork(draft: ScriptTransactionDraft) {
    return __p_pickupRequestWorkImpl(this, draft)
  }

  _p_work(draft: ScriptTransactionDraft, operation: Work['operation']) {
    return __p_workImpl(this, draft, operation)
  }
  _p_operation<T>(draft: ScriptTransactionDraft, operation: Exclude<Work['operation'], 'read' | 'equipment-flags' | 'inventory-flags'>, action: (work: Work) => T, pickupRequest = false) {
    return __p_operationImpl(this, draft, operation, action, pickupRequest)
  }
  _p_stageScratch(work: Work): void {
    if (work.scheduler && work.cell)
      work.scheduler.stageScratch(work.cell.key, {
        path: work.after.path,
        extraTarget: work.after.extraTarget,
        frameIntervalMs: work.after.frameIntervalMs,
      })
  }
  _p_request(work: Work, target: OriginalRunNativePoint, opaque7: number, animationMs: number, kind: 'run' | 'move-near' = 'run') {
    return __p_requestImpl(this, work, target, opaque7, animationMs, kind)
  }
  request(
    target: OriginalRunNativePoint,
    opaque7: number,
    animationMs: number,
    draft: ScriptTransactionDraft,
  ): boolean {
    check(!this._p_sharedGrant, 'bound Queue requires genuine shared request')
    return this._p_operation(draft, 'request', work => this._p_request(work, target, opaque7, animationMs))
  }
  requestShared(target: OriginalRunNativePoint, opaque7: number, draft: ScriptTransactionDraft): boolean {
    check(this._p_sharedGrant, 'Queue common scheduler not bound')
    return this._p_operation(draft, 'request', work => {
      check(work.scheduler, 'shared Run draft absent')
      return this._p_request(work, target, opaque7, work.scheduler.clock.clockNative)
    })
  }
  /**4341C0 on the genuine current Source actor. Native goal7 does not enable
   * running; compatible7/55 retargets retain root/opaque/history and deadline. */
  requestMoveNearShared(target: OriginalRunNativePoint, opaque7: 1 | 3, draft: ScriptTransactionDraft): boolean {
    check(this._p_sharedGrant, 'goal7 requires the genuine common Queue owner')
    check(opaque7 === 1 || opaque7 === 3, 'actual recurring standpoint/waypoint operand required')
    return this._p_operation(draft, 'request', work => {
      check(work.scheduler, 'shared goal7 draft absent')
      return this._p_request(work, target, opaque7, work.scheduler.clock.clockNative, 'move-near')
    })
  }
  interrupt(animationMs: number, draft: ScriptTransactionDraft) {
    return _interruptImpl(this, animationMs, draft)
  }
  /** Exact unselected44E2C0 prerequisite for the existing five-goal Source
   * payload. Every admitted native current header is priority2/header8=0
   * (accepted retail5/6/7/53/55); priority0/1 ordinarily refuses without marking.
   * Actual Core must be between pumps, as it is before recurring HB. This is
   * deliberately NOT the selected-slot mark2/multiple-payload constructor.
   * All cancellation/cleanup/free effects remain in this one genuine draft. */
  interruptUnselectedShared(priority: number, draft: ScriptTransactionDraft): 0 | 1 {
    check(this._p_sharedGrant, 'synchronous interruption requires actual common Queue ownership')
    integer(priority, 0, 6)
    return this._p_operation(draft, 'priority-interrupt', work => this._p_interruptUnselected(work, priority))
  }
  _p_interruptUnselected(work: Work, priority: number) {
    return __p_interruptUnselectedImpl(this, work, priority)
  }

  _p_step(work: Work, animationMs: number, scheduleBase: 'current' | 'previous-event') {
    return __p_stepImpl(this, work, animationMs, scheduleBase)
  }
  step(
    animationMs: number,
    scheduleBase: 'current' | 'previous-event',
    draft: ScriptTransactionDraft,
  ): Readonly<{ status: 'inactive' | 'not-due' | 'continued' | 'scheduled' | 'ended'; operation: string | null }> {
    check(!this._p_sharedGrant, 'bound Queue requires actual shared selection')
    return this._p_operation(draft, 'step', work => this._p_step(work, animationMs, scheduleBase))
  }
  stepShared(draft: ScriptTransactionDraft) {
    return _stepSharedImpl(this, draft)
  }
  /** External44E2C0 cleanup owns no popped event. Drive one retained process
   * boundary while its MAIN event remains available for exact cancellation. */
  stepSharedExternal(draft: ScriptTransactionDraft) {
    return _stepSharedExternalImpl(this, draft)
  }
  _p_count(before: number): number {
    return integer(before + 1, 1, Number.MAX_SAFE_INTEGER)
  }
  _p_reviewPump(state: OriginalQueuedRunState, pump: AuthorityOriginalNpcRunPumpCell, generation: number) {
    return __p_reviewPumpImpl(this, state, pump, generation)
  }
  _p_pumpCallback(work: Work, phase: 'cancel-events' | 'finish') {
    return __p_pumpCallbackImpl(this, work, phase)
  }
  _p_cancelEvents(work: Work, id: string) {
    return __p_cancelEventsImpl(this, work, id)
  }
  _p_freeSlot(work: Work, id: string): void {
    check(id === this._p_scope().actor.sourcePath, 'foreign Queue free')
    this._p_pumpCallback(work, 'finish')
    const p = work.pump
    check(
      p.queuedType2 === 0 && p.cancellationGeneration === work.generation,
      'Queue free requires its actual same-generation cancellation acknowledgement',
    )
    work.pump = Object.freeze({ ...p, activeCount: 0, freed: this._p_count(p.freed) })
    work.afterTarget = null
  }
  _p_budgetInterrupt(work: Work, c: OriginalRunContext) {
    return __p_budgetInterruptImpl(this, work, c)
  }
  _p_policy(work: Work) {
    return __p_policyImpl(this, work)
  }
  _p_captureAi() {
    return __p_captureAiImpl(this)
  }
  _p_reviewAi() {
    return __p_reviewAiImpl(this)
  }
  /** Exact425BF0 for the current Source profile. Actual native AI packet last
   * DWORD replaces45F550->4AEB10->4AAA60; never the derived AiPackets boolean.
   * Reached unsupported type12/concealment is refused, not made humanoid/zero. */
  _p_pathFlags(work: Work, initial: 0 | 1, second: 1) {
    return __p_pathFlagsImpl(this, work, initial, second)
  }
  _p_input(work: Work) {
    const o = this._p_scope()
    this._p_live(work.draft)
    const result = readAuthorityOriginalNpcRunInputs(o.inputs, o.actor, work.draft)
    check(this._p_ai && result.bodyType === this._p_ai.body, 'paired NPC Input body family changed')
    return result
  }
  // Only native carrying/speed consumers may use this complete Ownership query.
  // Keep it fresh at the reached host leaf; the flag/life reader grants none of
  // its reciprocal inventory, weight or encumbrance permission.
  _p_movementInput(work: Work) {
    const o = this._p_scope()
    this._p_live(work.draft)
    const result = readAuthorityOriginalNpcMotionInputs(o.inputs, o.actor, work.draft)
    check(this._p_ai && result.bodyType === this._p_ai.body, 'paired NPC Input body family changed')
    return result
  }
  _p_emptyFlags(work: Work): Readonly<{ spellFlags: 0; critterFlags: 0; critterFlags2: 0 }> {
    const r = this._p_input(work)
    check(
      r.profile === 'selected-source-npc17106-17262-run-inputs-v1',
      'reviewed ordinary empty Spell/Critter flag proof required',
    )
    // Captured Input #flagSnapshot freshly requires both controlled Spell and
    // merged DA/DB Critter Sets EMPTY and reserves their passive exact recipes.
    // These zeros derive from that concrete invariant, not Base.flags or DTO shape.
    return Object.freeze({ spellFlags: 0, critterFlags: 0, critterFlags2: 0 })
  }
  _p_aid(work: Work): number {
    const o = this._p_scope(),
      value = readAuthorityOriginalNpcCurrentAid(o.motion, o.actor, work.draft)
    check(value !== null, 'actual selected NPC current AID required')
    return integer(value)
  }
  _p_account(work: Work, operation: 'admit' | 'debit' | 'stop', cost: number): 1 {
    this._p_policy(work)
    const o = this._p_scope(),
      result = accountAuthorityOriginalNpcRun(o.world, this, o, work.draft, operation, cost)
    this._p_live(work.draft)
    check(result === 1, 'owned inactive action-accounting policy refused')
    return result
  }
  /**430FC0: only the actual Source Input's positive fatigue + empty DA proof
   * eliminates gait downgrade and running-fatigue writes. Accounting remains
   * an independent World policy, checked after those native branches. */
  _p_runCost(work: Work, context: OriginalRunContext) {
    return __p_runCostImpl(this, work, context)
  }
  _p_direction(work: Work, c: OriginalRunContext): number {
    //427110/427640 read CURRENT_AID even when the path-byte branch wins.
    const aid = this._p_aid(work)
    return (c.state.path.flags & 1) !== 0
      ? (aid >>> 11) & 7
      : integer(c.state.path.directions[c.state.path.index], 0, 7)
  }
  /**4257E0's sole written output: actual native collision bits0/1.
   * Its fourth supplied argument is unused;425760's terrain local stays0. */
  _p_slot400Flags(work: Work) {
    return __p_slot400FlagsImpl(this, work)
  }
  _p_nextTile(work: Work, c: OriginalRunContext) {
    return __p_nextTileImpl(this, work, c)
  }
  _p_host(work: Work, requestKind: 'run' | 'move-near' = 'run') {
    return __p_hostImpl(this, work, requestKind)
  }
  _p_routeLimit(c: OriginalRunContext, from: OriginalRunNativePoint, target: OriginalRunNativePoint) {
    return __p_routeLimitImpl(this, c, from, target)
  }
  _p_scriptId(handle: OriginalObjectHandle): string {
    const o = this._p_scope(),
      row = resolve.call(o.references, handle)
    check(row && row.entity.map === o.map, 'blocker allocation expired')
    return row.entity.sourcePath ?? row.entity.id
  }
  _p_findRoute(work: Work, from: OriginalRunNativePoint, target: OriginalRunNativePoint, flags: number, maximumSteps: number) {
    return __p_findRouteImpl(this, work, from, target, flags, maximumSteps)
  }
  _p_beginSearch(work: Work) {
    return __p_beginSearchImpl(this, work)
  }
  _p_physical(work: Work, context: OriginalRunContext, opcode: AuthorityOriginalNpcRunOpcode) {
    return __p_physicalImpl(this, work, context, opcode)
  }
  _p_installMotionResult(c: OriginalRunContext, r: OriginalNpcMotionRunResult) {
    return __p_installMotionResultImpl(this, c, r)
  }
  assertStep(b: StepBinding, motion: AuthorityOriginalNpcMotion, draft: ScriptTransactionDraft, phase: 'live' | 'sealed' | 'applied' | 'published' | 'discarded') {
    return _assertStepImpl(this, b, motion, draft, phase)
  }
  _p_reviewExecutingStep(b: StepBinding, motion: AuthorityOriginalNpcMotion, draft: ScriptTransactionDraft) {
    return __p_reviewExecutingStepImpl(this, b, motion, draft)
  }
  readStep(b: StepBinding, motion: AuthorityOriginalNpcMotion, draft: ScriptTransactionDraft) {
    return _readStepImpl(this, b, motion, draft)
  }
  adjacent(b: StepBinding, motion: AuthorityOriginalNpcMotion, draft: ScriptTransactionDraft, at: OriginalRunNativePoint, direction: number) {
    return _adjacentImpl(this, b, motion, draft, at, direction)
  }
  effort(b: StepBinding, motion: AuthorityOriginalNpcMotion, draft: ScriptTransactionDraft, cost: number, kind: 'begin' | 'center' | 'crossing') {
    return _effortImpl(this, b, motion, draft, cost, kind)
  }
  effect(step: AuthorityOriginalNpcRunStep, b: StepBinding, motion: AuthorityOriginalNpcMotion, draft: ScriptTransactionDraft, kind: 'center' | 'footstep' | 'slip', at?: OriginalRunNativePoint) {
    return _effectImpl(this, step, b, motion, draft, kind, at)
  }
  prepareFinalizedWorld(draft: ScriptTransactionDraft) {
    return _prepareFinalizedWorldImpl(this, draft)
  }
  _p_reviewEquipment(work: Work) {
    return __p_reviewEquipmentImpl(this, work)
  }
  _p_review(work: Work, phase: AuthorityOriginalNpcRunQueuePhase) {
    return __p_reviewImpl(this, work, phase)
  }
  static _p_receipt(
    owner: WeakRef<AuthorityOriginalNpcRunQueue>,
    token: object,
    common: boolean,
  ): PreparedAuthorityOriginalNpcRunQueue {
    let terminal = false
    const step = (
      op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard' | 'rollbackComplete',
    ) => {
      if (terminal || retired.has(token)) {
        check(op === 'discard', 'Queue receipt is terminal')
        return
      }
      const value = owner.deref()
      check(value, 'Queue receipt owner expired')
      value._p_phase(token, common, op)
      // An undone common discard intentionally preserves outer quarantine.
      // Only actual release (or this guard's completed publication) is terminal.
      if (retired.has(token) || (!common && op === 'publish')) terminal = true
    }
    return Object.freeze({
      rollbackBarrier: true,
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      publish: () => step('publish'),
      discard: () => step('discard'),
      rollbackComplete: () => step('rollbackComplete'),
    })
  }
  _p_phase(token: object, common: boolean, op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard' | 'rollbackComplete') {
    return __p_phaseImpl(this, token, common, op)
  }
  _p_release(work: Work) {
    return __p_releaseImpl(this, work)
  }
  dispose() {
    return _disposeImpl(this)
  }
}

export const sharedBind = AuthorityOriginalNpcRunQueue.prototype.bindAnimationScheduler,
  sharedMode = AuthorityOriginalNpcRunQueue.prototype.usesSharedScheduler,
  sharedRequest = AuthorityOriginalNpcRunQueue.prototype.requestShared,
  sharedMoveNear = AuthorityOriginalNpcRunQueue.prototype.requestMoveNearShared,
  sharedStep = AuthorityOriginalNpcRunQueue.prototype.stepShared,
  sharedClock = AuthorityOriginalNpcRunQueue.prototype.readSharedClock,
  sharedExternal = AuthorityOriginalNpcRunQueue.prototype.readSharedExternal,
  sharedExternalStep = AuthorityOriginalNpcRunQueue.prototype.stepSharedExternal
export function bindAuthorityOriginalNpcRunAnimationScheduler(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  grant: object,
): void {
  sharedApply(sharedBind, owner, [world, grant])
}
export function readAuthorityOriginalNpcRunSharedBinding(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
): boolean {
  return sharedApply(sharedMode, owner, [world])
}
export function readAuthorityOriginalNpcRunSharedClock(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
): OriginalAnimationClock | null {
  return sharedApply(sharedClock, owner, [world])
}
export function requestAuthorityOriginalNpcRunShared(
  owner: AuthorityOriginalNpcRunQueue,
  target: OriginalRunNativePoint,
  opaque7: number,
  draft: ScriptTransactionDraft,
): boolean {
  return sharedApply(sharedRequest, owner, [target, opaque7, draft])
}
export function requestAuthorityOriginalNpcMoveNearShared(
  owner: AuthorityOriginalNpcRunQueue,
  target: OriginalRunNativePoint,
  opaque7: 1 | 3,
  draft: ScriptTransactionDraft,
): boolean {
  return sharedApply(sharedMoveNear, owner, [target, opaque7, draft])
}
export function stepAuthorityOriginalNpcRunSharedEvent(
  owner: AuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalNpcRunQueue['stepShared']> {
  return sharedApply(sharedStep, owner, [draft])
}
export function readAuthorityOriginalNpcRunSharedExternal(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
): boolean {
  return sharedApply(sharedExternal, owner, [world])
}
export function stepAuthorityOriginalNpcRunSharedExternal(
  owner: AuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalNpcRunQueue['stepSharedExternal']> {
  return sharedApply(sharedExternalStep, owner, [draft])
}

export const queuePumpCell = AuthorityOriginalNpcRunQueue.prototype.readPumpCell,
  queueStatus = AuthorityOriginalNpcRunQueue.prototype.readWorldStatus,
  stepRead = AuthorityOriginalNpcRunQueue.prototype.readStep,
  stepAssert = AuthorityOriginalNpcRunQueue.prototype.assertStep,
  stepAdjacent = AuthorityOriginalNpcRunQueue.prototype.adjacent,
  stepEffort = AuthorityOriginalNpcRunQueue.prototype.effort,
  stepEffect = AuthorityOriginalNpcRunQueue.prototype.effect

export function readAuthorityOriginalNpcRunStep(
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  opcode: AuthorityOriginalNpcRunOpcode,
): AuthorityOriginalNpcRunStepView {
  const p = proof(step, motion, draft, opcode)
  return stepRead.call(p.owner, p.binding, motion, draft)
}
export function assertAuthorityOriginalNpcRunStep(
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  opcode: AuthorityOriginalNpcRunOpcode,
  phase: 'live' | 'sealed' | 'applied' | 'published' | 'discarded',
): void {
  const b = steps.get(step),
    owner = b?.owner.deref()
  check(b && owner && b.opcode === opcode, 'unreviewed/expired physical step')
  stepAssert.call(owner, b, motion, draft, phase)
}
export function readAuthorityOriginalNpcRunAdjacent(
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  location: OriginalRunNativePoint,
  direction: number,
): OriginalRunNativePoint | null {
  const b = steps.get(step)
  check(b, 'unreviewed physical step')
  const p = proof(step, motion, draft, b.opcode)
  return stepAdjacent.call(p.owner, p.binding, motion, draft, location, direction)
}
export function reviewAuthorityOriginalNpcRunEffort(
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  cost: number,
  kind: 'begin' | 'center' | 'crossing',
): 1 {
  const b = steps.get(step)
  check(b, 'unreviewed physical step')
  const p = proof(step, motion, draft, b.opcode)
  return stepEffort.call(p.owner, p.binding, motion, draft, cost, kind)
}
export function reviewAuthorityOriginalNpcRunCenter(
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  location: OriginalRunNativePoint,
): Readonly<{ trapped: boolean; slipped: boolean }> {
  const p = proof(step, motion, draft, '004305D0')
  return stepEffect.call(p.owner, step, p.binding, motion, draft, 'center', location) as Readonly<{
    trapped: boolean
    slipped: boolean
  }>
}
export function stageAuthorityOriginalNpcRunFootstep(
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): void {
  const p = proof(step, motion, draft, '004305D0')
  stepEffect.call(p.owner, step, p.binding, motion, draft, 'footstep')
}
export function stageAuthorityOriginalNpcRunSlip(
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): void {
  const p = proof(step, motion, draft, '004305D0')
  stepEffect.call(p.owner, step, p.binding, motion, draft, 'slip')
}

export function readAuthorityOriginalNpcRunPumpCell(
  owner: AuthorityOriginalNpcRunQueue,
): AuthorityOriginalNpcRunPumpCell {
  return queuePumpCell.call(owner)
}

export function readAuthorityOriginalNpcRunQueueStatus(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
): AuthorityOriginalNpcRunQueueStatus {
  return queueStatus.call(owner, world)
}

// Provider-owned post-class capsule bridge. Motion imports these TYPES only;
// World obtains this exact frozen bundle after module evaluation. No global
// provider registry, supplied callbacks or mint-from-DTO path exists.
export const queueCapsuleCapture = AuthorityOriginalNpcRunQueue.prototype.captureMotionCapsule,
  queueCapsuleReview = AuthorityOriginalNpcRunQueue.prototype.reviewMotionCapsule,
  queueCapsuleAssert = AuthorityOriginalNpcRunQueue.prototype.assertMotionCapsule,
  capsuleDeref = WeakRef.prototype.deref,
  queuePlanningInstall = AuthorityOriginalNpcRunQueue.prototype.planningInstall,
  capsuleFrozen = Object.isFrozen,
  capsuleKeys = Reflect.ownKeys,
  capsuleDescriptor = Object.getOwnPropertyDescriptor,
  capsuleHasOwn = Object.hasOwn,
  capsuleProxy = types.isProxy
export function motionCapsuleOwner(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  motion: AuthorityOriginalNpcMotion,
): AuthorityOriginalNpcRunQueue {
  check(
    capsule &&
      typeof capsule === 'object' &&
      !capsuleProxy(capsule) &&
      capsuleFrozen(capsule) &&
      capsuleKeys(capsule).length === 1,
    'genuine opaque Motion capsule required',
  )
  const d = capsuleDescriptor(capsule, 'owner')
  check(d && capsuleHasOwn(d, 'value') && !capsuleProxy(d.value), 'Motion capsule requires own weak owner')
  let owner: AuthorityOriginalNpcRunQueue | undefined
  try {
    owner = capsuleDeref.call(d.value) as AuthorityOriginalNpcRunQueue | undefined
  } catch {
    fail('Motion capsule owner is not a genuine WeakRef')
  }
  check(owner, 'Motion capsule owner expired')
  queueCapsuleReview.call(owner, capsule, motion, capturedRunMotionIntrinsics)
  return owner
}
export function motionCapsuleStep(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
): void {
  const owner = motionCapsuleOwner(capsule, motion)
  check(steps.get(step)?.owner.deref() === owner, 'physical step belongs to another retained Queue capsule')
}
export function readStepWithCapsule(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  opcode: AuthorityOriginalNpcRunOpcode,
): AuthorityOriginalNpcRunStepView {
  motionCapsuleStep(capsule, step, motion)
  return readAuthorityOriginalNpcRunStep(step, motion, draft, opcode)
}
export function assertStepWithCapsule(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  opcode: AuthorityOriginalNpcRunOpcode,
  phase: 'live' | 'sealed' | 'applied' | 'published' | 'discarded',
): void {
  motionCapsuleStep(capsule, step, motion)
  assertAuthorityOriginalNpcRunStep(step, motion, draft, opcode, phase)
}
export function adjacentWithCapsule(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  location: OriginalRunNativePoint,
  direction: number,
): OriginalRunNativePoint | null {
  motionCapsuleStep(capsule, step, motion)
  return readAuthorityOriginalNpcRunAdjacent(step, motion, draft, location, direction)
}
export function effortWithCapsule(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  cost: number,
  kind: 'begin' | 'center' | 'crossing',
): 1 {
  motionCapsuleStep(capsule, step, motion)
  return reviewAuthorityOriginalNpcRunEffort(step, motion, draft, cost, kind)
}
export function centerWithCapsule(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
  location: OriginalRunNativePoint,
): Readonly<{ trapped: boolean; slipped: boolean }> {
  motionCapsuleStep(capsule, step, motion)
  return reviewAuthorityOriginalNpcRunCenter(step, motion, draft, location)
}
export function footstepWithCapsule(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): void {
  motionCapsuleStep(capsule, step, motion)
  stageAuthorityOriginalNpcRunFootstep(step, motion, draft)
}
export function slipWithCapsule(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): void {
  motionCapsuleStep(capsule, step, motion)
  stageAuthorityOriginalNpcRunSlip(step, motion, draft)
}
export function planningInstallWithCapsule(
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): void {
  queuePlanningInstall.call(motionCapsuleOwner(capsule, motion), capsule, step, motion, draft)
}
export const capturedRunMotionIntrinsics: AuthorityOriginalNpcRunMotionIntrinsics = Object.freeze({
  readStep: readStepWithCapsule,
  assertStep: assertStepWithCapsule,
  adjacent: adjacentWithCapsule,
  effort: effortWithCapsule,
  center: centerWithCapsule,
  footstep: footstepWithCapsule,
  slip: slipWithCapsule,
  planningInstall: planningInstallWithCapsule,
})
export function readAuthorityOriginalNpcRunMotionIntrinsics(): AuthorityOriginalNpcRunMotionIntrinsics {
  return capturedRunMotionIntrinsics
}
export function captureAuthorityOriginalNpcRunMotionCapsule(
  owner: AuthorityOriginalNpcRunQueue,
  motion: AuthorityOriginalNpcMotion,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
): AuthorityOriginalNpcRunMotionCapsule {
  return queueCapsuleCapture.call(owner, motion, world)
}
export function assertAuthorityOriginalNpcRunMotionCapsule(
  owner: AuthorityOriginalNpcRunQueue,
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  motion: AuthorityOriginalNpcMotion,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  provider: AuthorityOriginalNpcRunMotionIntrinsics,
): void {
  queueCapsuleAssert.call(owner, capsule, motion, world, provider)
}

// Remaining World calls use invocation-only captured exports as well.
export const initializeRunQueue = AuthorityOriginalNpcRunQueue.prototype.initialize,
  assertRunQueueBindings = AuthorityOriginalNpcRunQueue.prototype.assertBindings,
  disposeRunQueue = AuthorityOriginalNpcRunQueue.prototype.dispose,
  prepareRunQueueWorld = AuthorityOriginalNpcRunQueue.prototype.prepareFinalizedWorld,
  requestRunQueue = AuthorityOriginalNpcRunQueue.prototype.request,
  stepRunQueue = AuthorityOriginalNpcRunQueue.prototype.step,
  interruptRunQueue = AuthorityOriginalNpcRunQueue.prototype.interrupt,
  interruptUnselectedRunQueue = AuthorityOriginalNpcRunQueue.prototype.interruptUnselectedShared,
  inspectRunQueue = AuthorityOriginalNpcRunQueue.prototype.inspect
export function interruptAuthorityOriginalNpcRunUnselectedShared(
  owner: AuthorityOriginalNpcRunQueue,
  priority: number,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return interruptUnselectedRunQueue.call(owner, priority, draft)
}
export function initializeAuthorityOriginalNpcRunQueue(owner: AuthorityOriginalNpcRunQueue): void {
  initializeRunQueue.call(owner)
}
export function assertAuthorityOriginalNpcRunQueueBindings(
  owner: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
): void {
  assertRunQueueBindings.call(owner, expected)
}
export function disposeAuthorityOriginalNpcRunQueue(owner: AuthorityOriginalNpcRunQueue): void {
  disposeRunQueue.call(owner)
}
export function prepareAuthorityOriginalNpcRunQueueFinalizedWorld(
  owner: AuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): PreparedAuthorityOriginalNpcRunQueue | undefined {
  return prepareRunQueueWorld.call(owner, draft)
}
export function requestAuthorityOriginalNpcRunQueue(
  owner: AuthorityOriginalNpcRunQueue,
  target: OriginalRunNativePoint,
  opaque7: number,
  animationMs: number,
  draft: ScriptTransactionDraft,
): boolean {
  return requestRunQueue.call(owner, target, opaque7, animationMs, draft)
}
export function stepAuthorityOriginalNpcRunQueue(
  owner: AuthorityOriginalNpcRunQueue,
  animationMs: number,
  scheduleBase: 'current' | 'previous-event',
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalNpcRunQueue['step']> {
  return stepRunQueue.call(owner, animationMs, scheduleBase, draft)
}
export function interruptAuthorityOriginalNpcRunQueue(
  owner: AuthorityOriginalNpcRunQueue,
  animationMs: number,
  draft: ScriptTransactionDraft,
): void {
  interruptRunQueue.call(owner, animationMs, draft)
}
export function inspectAuthorityOriginalNpcRunQueue(
  owner: AuthorityOriginalNpcRunQueue,
): ReturnType<AuthorityOriginalNpcRunQueue['inspect']> {
  return inspectRunQueue.call(owner)
}
export const queueHasRetainedPickupTarget = AuthorityOriginalNpcRunQueue.prototype.hasRetainedPickupTarget
export function hasAuthorityOriginalNpcRunRetainedPickupTarget(owner: AuthorityOriginalNpcRunQueue): boolean {
  return sharedApply(queueHasRetainedPickupTarget, owner, [])
}

export const queueGoalPolicy = AuthorityOriginalNpcRunQueue.prototype.assertGoalPolicy,
  queueGoalSlot = AuthorityOriginalNpcRunQueue.prototype.readGoalSlot
export function assertAuthorityOriginalNpcRunQueueGoalPolicy(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  actor: AuthorityEntity,
): void {
  queueGoalPolicy.call(owner, world, actor)
}
export function readAuthorityOriginalNpcRunGoalSlot(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  draft: ScriptTransactionDraft | null,
): ReturnType<AuthorityOriginalNpcRunQueue['readGoalSlot']> {
  return queueGoalSlot.call(owner, world, draft)
}

export const reserveQueueRegistrationPrefix = AuthorityOriginalNpcRunQueue.prototype.reserveRegistrationPrefix,
  completeQueueRegistrationPrefix = AuthorityOriginalNpcRunQueue.prototype.completeRegistrationPrefix,
  reviewQueueRegistrationPrefix = AuthorityOriginalNpcRunQueue.prototype.reviewRegistrationPrefix,
  captureQueueRegistrationOperands = AuthorityOriginalNpcRunQueue.prototype.captureRegistrationOperands
export function reserveAuthorityOriginalNpcRunRegistrationPrefix(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  prefix: AuthorityOriginalSourceRegistrationPrefix,
): PreparedAuthorityOriginalNpcRunRegistration {
  return sharedApply(reserveQueueRegistrationPrefix, owner, [world, prefix])
}
export function completeAuthorityOriginalNpcRunRegistrationPrefix(
  owner: AuthorityOriginalNpcRunQueue,
  receipt: PreparedAuthorityOriginalNpcRunRegistration,
  operation: AuthorityOriginalSourceRegistrationOperation,
): void {
  sharedApply(completeQueueRegistrationPrefix, owner, [receipt, operation])
}
export function reviewAuthorityOriginalNpcRunRegistrationPrefix(
  owner: AuthorityOriginalNpcRunQueue,
  receipt: PreparedAuthorityOriginalNpcRunRegistration,
): void {
  sharedApply(reviewQueueRegistrationPrefix, owner, [receipt])
}
export function captureAuthorityOriginalNpcRunRegistrationOperands(
  owner: AuthorityOriginalNpcRunQueue,
  receipt: PreparedAuthorityOriginalNpcRunRegistration,
  raw: AuthorityRawPlanningData,
): void {
  sharedApply(captureQueueRegistrationOperands, owner, [receipt, raw])
}
export const reserveQueueRegistration = AuthorityOriginalNpcRunQueue.prototype.reserveRegistration
export function reserveAuthorityOriginalNpcRunRegistration(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  draft?: ScriptTransactionDraft,
): PreparedAuthorityOriginalNpcRunRegistration {
  return reserveQueueRegistration.call(owner, world, draft)
}

export const runCheckpointSnapshot = AuthorityOriginalNpcRunQueue.prototype.snapshotShared,
  runCheckpointRestore = AuthorityOriginalNpcRunQueue.prototype.prepareSharedRestore,
  runCheckpointState = AuthorityOriginalNpcRunQueue.prototype.checkpointState,
  runRestoreState = AuthorityOriginalNpcRunQueue.prototype.restoreState
export function snapshotAuthorityOriginalNpcRunShared(
  owner: AuthorityOriginalNpcRunQueue,
): OriginalNpcRunSharedSnapshot {
  return sharedApply(runCheckpointSnapshot, owner, [])
}
export function prepareAuthorityOriginalNpcRunSharedRestore(
  owner: AuthorityOriginalNpcRunQueue,
  input: unknown,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
): PreparedAuthorityOriginalNpcRunRestore {
  return sharedApply(runCheckpointRestore, owner, [input, generation, expected])
}
export function readAuthorityOriginalNpcRunCheckpointState(
  owner: AuthorityOriginalNpcRunQueue,
): Readonly<{ state: OriginalQueuedRunState; clock: OriginalAnimationClock }> {
  return sharedApply(runCheckpointState, owner, [])
}
export function readAuthorityOriginalNpcRunRestoreState(
  owner: AuthorityOriginalNpcRunQueue,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
  phase: AuthorityOriginalSourceRestorePhase,
): Readonly<{ state: OriginalQueuedRunState; clock: OriginalAnimationClock }> {
  return sharedApply(runRestoreState, owner, [generation, expected, phase])
}

export const queuePrioritySlot = AuthorityOriginalNpcRunQueue.prototype.readPrioritySlot,
  queueActorPriority = AuthorityOriginalNpcRunQueue.prototype.readActorPriority
export function readAuthorityOriginalNpcRunPrioritySlot(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  draft: ScriptTransactionDraft,
  phase: AuthorityOriginalNpcRunQueuePhase,
): ReturnType<AuthorityOriginalNpcRunQueue['readPrioritySlot']> {
  return sharedApply(queuePrioritySlot, owner, [world, draft, phase])
}
export function readAuthorityOriginalNpcRunQueueActorPriority(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sharedApply(queueActorPriority, owner, [world, actor, draft])
}

export const controlRequest = AuthorityOriginalNpcRunQueue.prototype.isControlRequest
export function isAuthorityOriginalNpcRunControlRequest(
  queue: AuthorityOriginalNpcRunQueue,
  prepared: PreparedAuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): boolean {
  return sharedApply(controlRequest, queue, [prepared, draft])
}
export const pickupRequest = AuthorityOriginalNpcRunQueue.prototype.isPickupRequest
/** Exact sealed constructor entry only; no caller boolean or cleanup DTO. */
export function isAuthorityOriginalNpcRunPickupRequest(
  queue: AuthorityOriginalNpcRunQueue,
  prepared: PreparedAuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): boolean {
  return sharedApply(pickupRequest, queue, [prepared, draft])
}
export const inventoryChanged = AuthorityOriginalNpcRunQueue.prototype.notifyInventoryChanged,
  inventoryReceipt = AuthorityOriginalNpcRunQueue.prototype.isInventoryFlags
export function notifyAuthorityOriginalNpcRunInventoryChanged(
  owner: AuthorityOriginalNpcRunQueue,
  grant: AuthorityOriginalInventorySpeedGrant,
  draft: ScriptTransactionDraft,
): boolean {
  return sharedApply(inventoryChanged, owner, [grant, draft])
}
export function isAuthorityOriginalNpcRunInventoryFlags(
  owner: AuthorityOriginalNpcRunQueue,
  prepared: PreparedAuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): boolean {
  return sharedApply(inventoryReceipt, owner, [prepared, draft])
}
export const equipmentChanged = AuthorityOriginalNpcRunQueue.prototype.notifyEquipmentChanged,
  equipmentReceipt = AuthorityOriginalNpcRunQueue.prototype.isEquipmentFlags
export function notifyAuthorityOriginalNpcRunEquipmentChanged(
  owner: AuthorityOriginalNpcRunQueue,
  ...args: Parameters<AuthorityOriginalNpcRunQueue['notifyEquipmentChanged']>
): void {
  sharedApply(equipmentChanged, owner, args)
}
export function isAuthorityOriginalNpcRunEquipmentFlags(
  owner: AuthorityOriginalNpcRunQueue,
  prepared: PreparedAuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): boolean {
  return sharedApply(equipmentReceipt, owner, [prepared, draft])
}

export const pickupHandleFor = AuthorityRuntimeReferences.prototype.handleFor,
  pickupResolve = AuthorityRuntimeReferences.prototype.resolve,
  pickupAllocationRow = AuthorityRuntimeReferences.prototype.allocationRow,
  pickupReferenceRevision = AuthorityRuntimeReferences.prototype.allocationRevision,
  pickupGroundRead = AuthoritySourceGroundOrder.prototype.read,
  pickupItemView = InventoryOwnership.prototype.itemView,
  pickupPrepareTarget = AuthorityOriginalNpcRunQueue.prototype.preparePickupTarget,
  pickupReadTarget = AuthorityOriginalNpcRunQueue.prototype.readPickupTargetForCapture,
  pickupCaptureInputs = AuthorityOriginalNpcRunQueue.prototype.readPickupRegistrationCaptureInputs,
  pickupCaptureObjects = AuthorityOriginalNpcRunQueue.prototype.capturePickupRegistrationObjects
export function prepareAuthorityOriginalNpcPickupTarget(
  owner: AuthorityOriginalNpcRunQueue,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupTarget {
  return sharedApply(pickupPrepareTarget, owner, [target, draft])
}
export function readAuthorityOriginalNpcPickupTargetForCapture(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  cap: AuthorityOriginalNpcPickupTarget,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupTargetView {
  return sharedApply(pickupReadTarget, owner, [world, cap, draft])
}
export function readAuthorityOriginalNpcPickupRegistrationCaptureInputs(
  owner: AuthorityOriginalNpcRunQueue,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  cap: AuthorityOriginalNpcPickupTarget,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupCaptureInputs {
  return sharedApply(pickupCaptureInputs, owner, [world, cap, draft])
}
export function captureAuthorityOriginalNpcPickupRegistrationObjects(
  owner: AuthorityOriginalNpcRunQueue,
  cap: AuthorityOriginalNpcPickupTarget,
  draft: ScriptTransactionDraft,
): readonly OriginalNotificationReference[] {
  return sharedApply(pickupCaptureObjects, owner, [cap, draft])
}

export const pickupRequestShared = AuthorityOriginalNpcRunQueue.prototype.requestPickupShared
/** Real4356C0 entry into the existing common Run owner. Source agenda still
 * does not call this until geometry/effect/final ART/content identity compose. */
export function requestAuthorityOriginalNpcPickupShared(
  queue: AuthorityOriginalNpcRunQueue,
  target: AuthorityEntity | null,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return sharedApply(pickupRequestShared, queue, [target, draft])
}

export const queuePickupRouteRead = AuthorityOriginalNpcRunQueue.prototype.readPickupRouteOperand,
  queuePickupRouteFlags = AuthorityOriginalNpcRunQueue.prototype.readPickupRouteCollisionFlags,
  queuePickupRouteReview = AuthorityOriginalNpcRunQueue.prototype.reviewPickupRouteSupplier
export function pickupRouteOwner(permit: AuthorityOriginalNpcPickupRouteRead): AuthorityOriginalNpcRunQueue {
  const binding = sharedApply(pickupPinGet, pickupRouteReads, [permit]) as PickupRouteReadBinding | undefined,
    owner = binding ? pickupLive(binding.owner) : undefined
  check(owner && binding?.executing, 'foreign, copied or revoked pickup Route permit')
  return owner
}
export function readAuthorityOriginalNpcPickupRouteOperand(
  route: AuthorityOriginalNpcRouteWorld,
  permit: AuthorityOriginalNpcPickupRouteRead,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupRouteOperand {
  return sharedApply(queuePickupRouteRead, pickupRouteOwner(permit), [permit, route, draft])
}
export function readAuthorityOriginalNpcPickupRouteCollisionFlags(
  route: AuthorityOriginalNpcRouteWorld,
  permit: AuthorityOriginalNpcPickupRouteRead,
  draft: ScriptTransactionDraft,
): number {
  return sharedApply(queuePickupRouteFlags, pickupRouteOwner(permit), [permit, route, draft])
}
export function reviewAuthorityOriginalNpcPickupRouteSupplier<T>(
  route: AuthorityOriginalNpcRouteWorld,
  permit: AuthorityOriginalNpcPickupRouteRead,
  draft: ScriptTransactionDraft,
  body: () => T,
): T {
  return sharedApply(queuePickupRouteReview, pickupRouteOwner(permit), [permit, route, draft, body])
}

export const pickupBindEquipment = AuthorityOriginalNpcRunQueue.prototype.bindPickupEquipment,
  pickupReadEffect = AuthorityOriginalNpcRunQueue.prototype.readPickupEffectOperand,
  pickupEffectSupplier = AuthorityOriginalNpcRunQueue.prototype.reviewPickupEffectSupplier,
  pickupNotifyInsertion = AuthorityOriginalNpcRunQueue.prototype.notifyPickupInsertion,
  pickupEffectIsSealed = AuthorityOriginalNpcRunQueue.prototype.isPickupEffect,
  pickupEffectReadSealed = AuthorityOriginalNpcRunQueue.prototype.readPickupEffect
export function pickupEffectOwner(
  expected: AuthorityOriginalNpcRunQueue,
  permit: AuthorityOriginalNpcPickupEffect,
): AuthorityOriginalNpcRunQueue {
  const binding = sharedApply(pickupPinGet, pickupEffects, [permit]) as PickupEffectBinding | undefined,
    owner = binding && pickupLive(binding.owner)
  check(owner && owner === expected && binding?.executing, 'foreign, copied or revoked pickup effect permit')
  return owner
}
export function bindAuthorityOriginalNpcPickupEquipment(
  owner: AuthorityOriginalNpcRunQueue,
  equipment: AuthorityOriginalNpcEquipment,
  expected: AuthorityOriginalNpcEquipmentExpected,
): void {
  sharedApply(pickupBindEquipment, owner, [equipment, expected])
}
export function readAuthorityOriginalNpcPickupEffectOperand(
  owner: AuthorityOriginalNpcRunQueue,
  equipment: AuthorityOriginalNpcEquipment,
  permit: AuthorityOriginalNpcPickupEffect,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupEffectOperand {
  return sharedApply(pickupReadEffect, pickupEffectOwner(owner, permit), [equipment, permit, draft])
}
export function reviewAuthorityOriginalNpcPickupEffectSupplier<T>(
  owner: AuthorityOriginalNpcRunQueue,
  equipment: AuthorityOriginalNpcEquipment,
  permit: AuthorityOriginalNpcPickupEffect,
  draft: ScriptTransactionDraft,
  body: () => T,
): T {
  return sharedApply(pickupEffectSupplier, pickupEffectOwner(owner, permit), [equipment, permit, draft, body])
}
export function notifyAuthorityOriginalNpcPickupInsertionCompleted(
  owner: AuthorityOriginalNpcRunQueue,
  equipment: AuthorityOriginalNpcEquipment,
  expected: AuthorityOriginalNpcEquipmentExpected,
  permit: AuthorityOriginalNpcPickupEffect,
  completion: AuthorityOriginalNpcEquipmentPickupCompletion,
  draft: ScriptTransactionDraft,
): void {
  sharedApply(pickupNotifyInsertion, pickupEffectOwner(owner, permit), [equipment, expected, permit, completion, draft])
}
export function isAuthorityOriginalNpcRunPickupEffect(
  owner: AuthorityOriginalNpcRunQueue,
  prepared: PreparedAuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): boolean {
  return sharedApply(pickupEffectIsSealed, owner, [prepared, draft])
}
export function readAuthorityOriginalNpcRunPickupEffect(
  owner: AuthorityOriginalNpcRunQueue,
  prepared: PreparedAuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupEffectFinalized {
  return sharedApply(pickupEffectReadSealed, owner, [prepared, draft])
}
