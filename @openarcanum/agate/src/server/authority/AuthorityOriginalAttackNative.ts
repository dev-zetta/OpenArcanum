import { readAuthorityOriginalNativePortalOperands } from './AuthorityOriginalSpellWorld'
import { notifyAuthorityOriginalNativeAttack } from './AuthorityOriginalSpellWorld'
import {
  invokeAuthorityOriginalNativeMeleeEvent,
  applyAuthorityOriginalNativeMeleeDamage,
  renderAuthorityOriginalNativeMeleeHit,
} from './AuthorityOriginalSpellWorld'
import { rollOriginalWeaponDamage } from '../combat/OriginalRangedAttack'
import { originalWeaponDamageRange } from '../combat/OriginalWeaponDamage'
import { readAuthorityResourceSourceNpcDamageBonus } from './AuthorityResources'
import { originalHitEffects } from '../combat/OriginalHitEffects'
import { setOriginalUseObjectRange, copyOriginalUseObjectTarget } from './OriginalUseObject'
import { sourceNpcPortalApproachCount } from './SourceNpcPortalApproach'
import { queueAuthorityOriginalSourcePortal } from './AuthorityOriginalSpellWorld'
import { stageAuthorityOriginalNativeRunningFatigue } from './AuthorityOriginalSpellWorld'
import {
  readAuthorityNpcRecipientCleanupPolicy,
  readAuthorityNpcRecipientCleanupMotionContent,
  resetAuthorityOriginalNativeFleeMode,
  readAuthorityOriginalNativeFleeResetWordClaim,
} from './AuthorityOriginalSpellWorld'
import {
  isAuthorityOriginalRecipientFleeCleanup,
  readAuthorityOriginalAttackPayloadPlanningRollbackPhase,
} from './AuthorityOriginalAttackPayload'
import { readAuthorityResourceOriginalNpcFatigueState } from './AuthorityResources'
import {
  requestOriginalNativeMove,
  prepareOriginalNativeRunTo,
  completeOriginalNativeRunTo,
} from './OriginalNativeMoveRequest'
import { stepOriginalActorRotation, cleanupOriginalActorRotation } from './OriginalActorRotation'
import {
  reserveAuthorityOriginalAttackProjectilePresentation,
  stageAuthorityOriginalAttackProjectileArt,
} from './AuthorityOriginalSpellWorld'
import { refreshOriginalPointObjectColor, originalObjectBrightness24 } from './OriginalObjectColor'
import { originalWeaponRange } from '../combat/OriginalWeaponRange'
import { maintainOriginalNpcDefenderEquipment } from './OriginalNpcDefenderEquipment'
import { readAuthorityOriginalNativeActorEquipmentBindings } from './AuthorityOriginalSpellWorld'
import { readAuthorityAmmoOwnerIdentity } from './AuthorityAmmo'
import {
  originalCritterSightDistance,
  originalCritterHearingDistance,
  originalCritterFacesDirection,
  type OriginalCritterPerceptionHost,
} from '../combat/OriginalCritterPerception'
import { readAuthorityOriginalSourceAttackPerceptionRay } from './AuthorityOriginalSpellWorld'
import {
  processOriginalRangedReleaseWithImpact,
  type OriginalRangedReleaseHost,
  type OriginalProjectileStart,
} from '../combat/OriginalRangedAttack'
import {
  assertAuthorityProjectileBirthOwner,
  createAuthorityProjectileBirth,
  stageAuthorityProjectileCombatWord,
  stageAuthorityProjectileWeapon,
  prepareAuthorityProjectileCurrentArt,
  readAuthorityPendingProjectile,
} from './AuthorityProjectileBirths'
import {
  originalRangedProcessingAllowed,
  originalDefaultRangedSceneryAid,
  startOriginalCombatProjectile,
} from '../combat/OriginalProjectileLifecycle'
import { originalProjectileTrajectoryDirection } from '../combat/OriginalProjectileTrajectory'
import { orientOriginalProjectileArt } from '../combat/OriginalProjectileArt'
import {
  originalItemAdjustedMagicValue,
  originalCritterArmorClass,
  originalNpcArmorClassStat,
} from '../combat/OriginalArmorClass'
import { originalTalkDistance } from '../dialogue/OriginalDialogueRange'
import { readAuthorityOriginalPcArmorClass, type OriginalPcArmorClassReading } from './AuthorityOriginalPcArmorClass'
import { startOriginalAttackWeaponEyeCandy } from '../combat/OriginalAttackWeaponEffects'
import { readOriginalWeaponEyeCandyEntry, readOriginalWeaponProjectileSpeed } from './OriginalWeaponEyeCandyContent'
// SPDX-License-Identifier: GPL-3.0-or-later
import { requestOriginalFidget } from '../combat/OriginalFidget'
import {
  beginOriginalFidgetAnimation,
  updateOriginalFidgetAnimation,
  continueOriginalFidgetAnimation,
} from '../combat/OriginalFidgetAnimation'
import { continueOriginalActorAfterInterrupt } from '../combat/OriginalActorPostInterrupt'
import {
  originalCritterCanAct,
  originalCritterIsDead,
  originalCritterIsUnconscious,
  originalCritterHasInvertedVision,
} from '../../shared/scripting/OriginalCritterConditions'
import {
  enterOriginalCombatMode,
  readOriginalCombatMode,
  originalItemCombatWeapon,
  withOriginalCombatShield,
  type OriginalCombatModeHost,
} from '../combat/OriginalCombatMode'
import { originalAttackFaceTarget, originalAttackFaceFleeTarget } from '../combat/OriginalAttackFaceTarget'
import {
  originalAttackStopFlee,
  refreshOriginalNpcFleeAi,
  type OriginalNpcFleeRefreshHost,
} from '../combat/OriginalNpcFleeStop'
import { readOriginalNpcThreatMode } from '../combat/OriginalNpcImpactReaction'
import { interruptOriginalActorGoalsOfType, decideOriginalActorGoalInterrupt } from './OriginalActorGoalSlots'
import {
  originalCurrentAidWeapon,
  originalCurrentAidAnimation,
  originalCurrentAidSize,
  originalCurrentAidRotation,
  originalCurrentAidAnimationChange,
  withOriginalCritterAidRotation,
} from '../../shared/entity/OriginalCurrentAid'
import type { AuthorityOriginalNpcPlanningReservation } from './AuthorityOriginalNpcPlanningImage'
import {
  assertAuthorityOriginalProjectilePlanningRegistration,
  type AuthorityOriginalProjectileRegistration,
  type AuthorityOriginalAttackPlanningServices,
} from './AuthorityOriginalSpellWorld'
import { types } from 'node:util'
import { originalAttackFleePath } from '../combat/OriginalAttackFleePath'
import { originalCurrentWeaponHitPoints, originalMaximumWeaponHitPoints } from '../combat/OriginalWeaponCondition'
import {
  resolveOriginalCriticalHitEffects,
  resolveOriginalCriticalMiss,
  originalConstitutionSavingThrow,
  type OriginalCriticalEffectsHost,
} from '../combat/OriginalCriticalEffects'
import {
  readAuthorityOriginalNativeSoundPolicy,
  stageAuthorityOriginalNativePcDodge,
} from './AuthorityOriginalSpellWorld'
import ScriptEngine, { assertScriptFinalizingDraft } from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft, PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import type { AuthorityEntity, ItemEntity } from './AuthorityTypes'
import type Entity from '../../shared/entity/Entity'
import {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
} from '../../shared/entity/Manager'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type { AuthorityOriginalCurrentAidAttackPlanningState } from './AuthorityOriginalCurrentAid'
import {
  readAuthorityOriginalAttackRangedEnvironment,
  useAuthorityOriginalSourceAttackFate,
  readAuthorityOriginalSourceAttackPcDodge,
  readAuthorityOriginalSourceNativeObjectColor,
  stageAuthorityOriginalSourceNativeObjectColor,
  readAuthorityOriginalSourceNativeLightAmbient,
  readAuthorityOriginalSourceAttackNativePointLight,
  readAuthorityOriginalAttackWeaponEyeCandyContent,
  stageAuthorityOriginalSourcePcCombatWord,
  readAuthorityOriginalSourcePcCombatArt,
  readAuthorityOriginalSourceActorWords,
  readAuthorityOriginalSourceCombatState,
  stageAuthorityOriginalSourceCombatState,
  readAuthorityOriginalAttackProcessingMode,
  readAuthorityOriginalAttackActionMode,
  readAuthorityOriginalAttackMotionContent,
  stopAuthorityOriginalAttackAction,
  searchAuthorityOriginalAttackNativePath,
  captureAuthorityOriginalAttackPlanningServices,
  readAuthorityOriginalSourceAttackInputOwners,
  readAuthorityOriginalSourceAttackNativeOwners,
  assertAuthorityOriginalSourceAttackNativeMetadata,
  traceAuthorityOriginalSourceAttackNativeRay,
  readAuthorityOriginalSourceAttackCurrentAidOwner,
  assertAuthorityOriginalAttackPresentationBindings,
  stageAuthorityOriginalAttackWordPresentation,
  stageAuthorityOriginalAttackOffsetPresentation,
  stageAuthorityOriginalAttackLocationPresentation,
  stageAuthorityOriginalAttackMutationPresentation,
  stageAuthorityOriginalAttackFrameInvalidation,
  stageAuthorityOriginalAttackCrossingRefresh,
} from './AuthorityOriginalSpellWorld'
import AuthorityRuntimeReferences, {
  reserveAuthorityPendingProjectileReference,
  readAuthorityPendingProjectileReference,
  readAuthorityRuntimeReferenceCandidateSelectedMember,
  type PreparedRuntimeReferences,
} from './AuthorityRuntimeReferences'
import { readAuthorityOriginalSourceAttackRestoreOwners } from './AuthorityOriginalSpellWorld'
import {
  readAuthorityOriginalSourceMoveAdmission,
  readAuthorityOriginalSourceAttackTargetPcLeader,
} from './AuthorityOriginalSpellWorld'
import {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type PreparedAuthorityOriginalSourceBinding,
} from './AuthorityOriginalSourceRestore'
import type AuthorityOriginalSourceRestoreGeneration from './AuthorityOriginalSourceRestore'
import { readAuthorityPartyPlacementPhysical, type PreparedPartyPlacement } from './AuthorityPartyPlacement'
import { readOriginalNativeCombatCheckpoint } from './OriginalNativeCombatCheckpoint'
import AuthorityResources, {
  readAuthorityResourceActor,
  readAuthorityResourceSourceNpcStrength,
  readAuthorityResourceSourceNpcMotionTerms,
  readAuthorityResourceSourceNpcPerception,
  readAuthorityResourceSourceNpcConstitution,
  readAuthorityResourceSourcePcConstitution,
} from './AuthorityResources'
import AuthoritySourceGroundOrder, { type PreparedSourceGroundOrder } from './AuthoritySourceGroundOrder'
import AuthorityOriginalSourceAttackInputs, {
  assertAuthorityOriginalSourceAttackInputBindings,
  assertAuthorityOriginalSourceAttackInputMetadata,
  withAuthorityOriginalSourceAttackInputs,
  withAuthorityOriginalSourceAttackActiveInputs,
  readAuthorityOriginalSourceAttackMovementTerms,
  captureAuthorityOriginalSourceAttackPlanningData,
  assertAuthorityOriginalSourceAttackPlanningData,
  releaseAuthorityOriginalSourceAttackPlanningData,
  type AuthorityOriginalSourceAttackPlanningData,
  type AuthorityOriginalSourceAttackWornSlot,
  type AuthorityOriginalSourceAttackReadScope,
} from './AuthorityOriginalSourceAttackInputs'
import {
  readAuthorityOriginalAttackRequest,
  captureAuthorityOriginalAttackPayloadRequestPlanningWork,
  readAuthorityOriginalAttackCallback,
  assertAuthorityOriginalAttackMutationCallback,
  captureAuthorityOriginalAttackPayloadPlanningWork,
  assertAuthorityOriginalAttackPayloadPlanningWork,
  releaseAuthorityOriginalAttackPayloadPlanningWork,
  type AuthorityOriginalAttackPayloadPlanningWork,
  type AuthorityOriginalAttackRequest,
  type AuthorityOriginalAttackCallback,
  type AuthorityOriginalAttackPort,
  type AuthorityOriginalAttackRequestReading,
  type AuthorityOriginalAttackCallbackReading,
} from './AuthorityOriginalAttackPayload'
import {
  originalAttackNextTileInterrupt,
  originalAttackSlot400Interrupt,
  type OriginalAttackNextTileHost,
} from '../combat/OriginalAttackNextTile'
import {
  originalAttackUpdateMove,
  originalAttackCleanupMovement,
  originalAttackReachedCenter,
  originalAttackContinueMovement,
  originalAttackNextCritterFrame,
  type OriginalAttackMoveUpdateHost,
} from '../combat/OriginalAttackMoveUpdate'
import { originalAttackBeginMove, type OriginalAttackMoveBeginHost } from '../combat/OriginalAttackMoveBegin'
import { originalAttackSelectMoveAnimation, originalAttackMoveFrameInterval } from '../combat/OriginalAttackMoveTiming'
import { originalEffectiveCritterSpeed } from '../../shared/character/OriginalCritterSpeed'
import { foldOriginalResourceEffects } from '../../shared/character/OriginalCritterResources'
import {
  originalSpellLocationInDirection,
  originalSpellLocationXY,
  originalSpellLocationAt,
  originalSpellRotationBetween,
} from './OriginalSpellGeometry'
import {
  withAuthorityRawPlanningExecutionIdentities,
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import {
  assertOriginalSourceAttackMotionContentPlanningMetadata,
  readBoundOriginalSourceAttackMotionClip,
  validateBoundOriginalSourceAttackMotionArt,
  type OriginalSourceAttackMotionContent,
} from './OriginalSourceAttackMotionContent'
import { lookupOriginalActorSound } from './OriginalActorSound'
import { originalInventoryItemWeight } from '../trade/OriginalInventoryGrid'
import {
  readOriginalRouteTerrainBlocked,
  readOriginalRouteTerrainSoundType,
  readOriginalRouteTerrainSlippery,
} from './OriginalItemBirthTerrain'
import {
  originalActorCollisionFlags,
  originalActorCollisionBlocked,
  originalActorCollisionTraversal,
  originalActorCollisionPortalBlocker,
  type OriginalActorCollisionHost,
} from './OriginalActorCollision'
import { queryOriginalActorScenery, originalActorSceneryArtRotation } from './OriginalActorScenery'
import { originalAttackCleanup } from '../combat/OriginalAttackCleanup'
import {
  selectOriginalAttackAid,
  prepareOriginalAttackGoalRequest,
  completeOriginalAttackGoalRequest,
  type OriginalAttackCallbacksHost,
} from '../combat/OriginalAttackCallbacks'
import { canContinueOriginalAttack } from '../combat/OriginalAttackContinuation'
import {
  originalAttackAtTargetLocation,
  originalAttackNearTarget,
  originalAttackApproachSound,
  originalAttackUsesRangedWeapon,
} from '../combat/OriginalAttackApproach'
import { originalAttackNearCollision } from '../combat/OriginalAttackNearCollision'
import {
  admitOriginalAttackRange,
  beginOriginalAttackAnimation,
  updateOriginalAttackAnimation,
  notifyOriginalAttackEquipment,
  type OriginalAttackBeginHost,
  type OriginalAttackUpdateHost,
} from '../combat/OriginalAttackAnimation'
import { originalAttackCostFromWeaponSpeed } from '../combat/OriginalAttackCost'
import {
  originalAttackPlanApproach,
  originalAttackUpdateApproachTarget,
  type OriginalAttackPathData,
} from '../combat/OriginalAttackPath'
import { originalMoveNearObjectPath, originalMoveTarget } from '../combat/OriginalMoveNearPath'
import { prepareOriginalActorPath } from '../combat/OriginalActorPathParameters'
import { originalAttackProbePath, originalAttackLocationPath } from '../combat/OriginalAttackProbePath'
import { initializeOriginalAttackPath } from '../combat/OriginalAttackPathInitialization'
import { originalSocialActor, originalSocialInt, assertOriginalSocialCatalog } from '../dialogue/OriginalSocialCatalog'
import type { AuthorityOriginalAttackPlannerReservation } from './AuthorityOriginalAttackPlannerInputs'
import {
  originalAttackTargetAlive,
  originalAttackFinish,
  originalAttackContinuation,
  originalAttackIsRanged,
  originalAttackAutoRepeat,
} from '../combat/OriginalAttackCallbacks'
import { selectOriginalActorAnimation } from '../combat/OriginalActorAnimationSelection'
import AuthorityAmmo from './AuthorityAmmo'
import { releaseOriginalAttackFromFrame } from '../combat/OriginalAttackRelease'
import { resolveOriginalAttack, type OriginalAttackResolutionHost } from '../combat/OriginalAttackResolution'
import {
  readAuthorityResourceSourceCombatSkillTerms,
  readAuthorityResourceSourceSpecialFold,
} from './AuthorityResources'
import {
  originalSourceCombatSkillFacts,
  originalNpcCombatSkillChance,
  readOriginalCombatSkillId,
  originalSourceBackstabLevel,
} from '../combat/OriginalSourceCombatSkill'
import { qualifiesOriginalBackstab } from '../combat/OriginalAttackBackstab'
import { processOriginalMeleeAttack } from '../combat/OriginalMeleeAttack'
import { originalImpactSound } from '../combat/OriginalImpactSound'
import {
  performOriginalCombatSkill,
  type OriginalCombatSkillHost,
  type OriginalCombatSkillContext,
} from '../combat/OriginalCombatSkill'
import { readAuthorityResourceSourceAptitudeTerms } from './AuthorityResources'
import { evaluateOriginalSourceAptitude } from '../combat/OriginalSourceAptitude'
import { readOriginalRouteTerrainAptitudeAdjustment } from './OriginalItemBirthTerrain'
import {
  originalAttackWeaponSkill,
  originalAttackReleaseSound,
  originalAttackAmmoType,
  originalAttackItemFailureChance,
  originalAttackInterferenceChance,
  type OriginalAttackItemHost,
} from '../combat/OriginalAttackItem'
import { initializeOriginalCombatContext, type OriginalCombatContextHost } from '../combat/OriginalAttackAnimation'
import type { OriginalCombatContext, OriginalCombatObjectId } from '../combat/OriginalCombatContext'
import { readOriginalAttackReleaseScope, readOriginalAttackGoalTable } from './OriginalAttackGoalRun'
import {
  _m_meleeOperationClaim as _meleeOperationClaimImpl,
  _m_resolveMeleeCritical as _resolveMeleeCriticalImpl,
  _m_releaseNotificationClaim as _releaseNotificationClaimImpl,
  _m_projectileStartRecipient as _projectileStartRecipientImpl,
  _m__p_owners as __p_ownersImpl,
  _m__p_candidate as __p_candidateImpl,
  _m_peekActorState as _peekActorStateImpl,
  _m_assertPcPlanningPeer as _assertPcPlanningPeerImpl,
  _m_currentMutation as _currentMutationImpl,
  _m_stageRecipientStatus as _stageRecipientStatusImpl,
  _m_recipientStatusMutation as _recipientStatusMutationImpl,
  _m_stageRecipientCombat as _stageRecipientCombatImpl,
  _m_recipientCombatMutation as _recipientCombatMutationImpl,
  _m_readActorState as _readActorStateImpl,
  _m_stageFleeReset as _stageFleeResetImpl,
  _m__p_reviewWork as __p_reviewWorkImpl,
  _m__p_releaseWork as __p_releaseWorkImpl,
  _m__p_work as __p_workImpl,
  _m__p_stage as __p_stageImpl,
  _m__p_capturePlanning as __p_capturePlanningImpl,
  _m__p_planningMetadata as __p_planningMetadataImpl,
  _m_assertPlanningData as _assertPlanningDataImpl,
  _m_bindRequestPlanningGroundRewind as _bindRequestPlanningGroundRewindImpl,
  _m_bindPcDeathPlanningGroundRewind as _bindPcDeathPlanningGroundRewindImpl,
  _m_bindProjectileGroundRewind as _bindProjectileGroundRewindImpl,
  _m__p_planningSource as __p_planningSourceImpl,
  _m_planningActorState as _planningActorStateImpl,
  _m__p_actorTerms as __p_actorTermsImpl,
  _m__p_equipmentTerms as __p_equipmentTermsImpl,
  _m__p_equipmentSetTerms as __p_equipmentSetTermsImpl,
  _m_planningMovementTerms as _planningMovementTermsImpl,
  _m__p_planningArtwork as __p_planningArtworkImpl,
  _m__p_planningParameters as __p_planningParametersImpl,
  _m_planningWorldImage as _planningWorldImageImpl,
  _m__p_planningSceneryImage as __p_planningSceneryImageImpl,
  _m__p_planningCollisionImage as __p_planningCollisionImageImpl,
  _m__p_planningNextTileImage as __p_planningNextTileImageImpl,
  _m__p_planningMovementImage as __p_planningMovementImageImpl,
  _m_planningGroundPhase as _planningGroundPhaseImpl,
  _m__p_releasePlanning as __p_releasePlanningImpl,
  _m_planningDiagnostics as _planningDiagnosticsImpl,
  _m__p_with as __p_withImpl,
  _m__p_field as __p_fieldImpl,
  _m__p_activeActor as __p_activeActorImpl,
  _m__p_weaponSpeed as __p_weaponSpeedImpl,
  _m__p_pathCanOpenDoors as __p_pathCanOpenDoorsImpl,
  _m__p_prepareNativePath as __p_prepareNativePathImpl,
  _m__p_findNativePath as __p_findNativePathImpl,
  _m__p_rootHeaderCZero as __p_rootHeaderCZeroImpl,
  _m__p_moveBlocker as __p_moveBlockerImpl,
  _m__p_ray as __p_rayImpl,
  _m__p_queryContinuation as __p_queryContinuationImpl,
  _m__p_probeCollision as __p_probeCollisionImpl,
  _m__p_actorCollision as __p_actorCollisionImpl,
} from './attack-native/methods-1'
import {
  _m__p_nearCollision as __p_nearCollisionImpl,
  _m__p_sourceAptitude as __p_sourceAptitudeImpl,
  _m__p_npcArmorClass as __p_npcArmorClassImpl,
  _m__p_targetPerception as __p_targetPerceptionImpl,
  _m_request as _requestImpl,
  _m__p_sceneryContext as __p_sceneryContextImpl,
  _m__p_classifyBlocker as __p_classifyBlockerImpl,
  _m__p_portalDecision as __p_portalDecisionImpl,
  _m__p_stagePortalDecision as __p_stagePortalDecisionImpl,
  _m_assertPortalUsePlanning as _assertPortalUsePlanningImpl,
  _m__p_portalUse as __p_portalUseImpl,
  _m__p_nextTile as __p_nextTileImpl,
  _m__p_slot400Interrupt as __p_slot400InterruptImpl,
  _m__p_moveSpeed as __p_moveSpeedImpl,
  _m__p_fidget as __p_fidgetImpl,
  _m__p_moveGeometry as __p_moveGeometryImpl,
  _m__p_normalizeMove as __p_normalizeMoveImpl,
  _m__p_advanceMotionFrame as __p_advanceMotionFrameImpl,
  _m_framePresentationClaim as _framePresentationClaimImpl,
  _m_crossingClaim as _crossingClaimImpl,
  _m__p_setMovementLocation as __p_setMovementLocationImpl,
  _m__p_moveTrapQuery as __p_moveTrapQueryImpl,
  _m_runningFatigueClaim as _runningFatigueClaimImpl,
  _m__p_setRunningFatigue as __p_setRunningFatigueImpl,
  _m__p_continueMovement as __p_continueMovementImpl,
} from './attack-native/methods-2'
import {
  _m__p_moveUpdate as __p_moveUpdateImpl,
  _m__p_clearSelectedFlee as __p_clearSelectedFleeImpl,
  _m__p_fleeRefreshHost as __p_fleeRefreshHostImpl,
  _m__p_moveBegin as __p_moveBeginImpl,
  _m__p_releaseAttack as __p_releaseAttackImpl,
  _m__p_updateAttack as __p_updateAttackImpl,
} from './attack-native/methods-3'
import {
  _m__p_beginAttack as __p_beginAttackImpl,
  _m__p_selectAttack as __p_selectAttackImpl,
  _m_execute as _executeImpl,
  _m_prepareRestoreBinding as _prepareRestoreBindingImpl,
  _m__p_restorePlacement as __p_restorePlacementImpl,
  _m_restorePhysicalPose as _restorePhysicalPoseImpl,
} from './attack-native/methods-4'
import {
  _m__p_restoreStep as __p_restoreStepImpl,
  _m_prepareFinalizedWorld as _prepareFinalizedWorldImpl,
  _m__p_actorReceipt as __p_actorReceiptImpl,
  _m_dispose as _disposeImpl,
} from './attack-native/methods-5'

export const readNativeAmmoAmount = AuthorityAmmo.prototype.amount,
  consumeNativeAmmo = AuthorityAmmo.prototype.consume
export type WorldOwners = ReturnType<typeof readAuthorityOriginalSourceAttackInputOwners>
export interface OriginalConstitutionSaveReading {
  readonly id: string
  readonly current: number
  readonly maximum: number
  readonly minimum: number
  readonly roll: number
  readonly modifier: number
  readonly saved: boolean
}
export interface AuthorityOriginalAttackNativeBindings extends WorldOwners {
  readonly world: AuthorityOriginalSpellWorld
  readonly inputs: AuthorityOriginalSourceAttackInputs
  readonly actor: AuthorityEntity
  readonly engine: ScriptEngine
}
export interface AuthorityOriginalAttackNativeActorState {
  readonly currentAid: number
  readonly critterFlags: number
  readonly critterFlags2: number
  readonly spellFlags: number
  readonly screenOffset: readonly [number, number]
  readonly location: Readonly<{ low: number; high: number }>
  readonly revision: number
}
export interface ActorWork {
  draft: ScriptTransactionDraft | null
  readonly options: WeakRef<AuthorityOriginalAttackNativeBindings>
  readonly before: AuthorityOriginalAttackNativeActorState
  after: AuthorityOriginalAttackNativeActorState
  phase: 'preparing' | 'sealed' | 'applied' | 'undone' | 'published' | 'discarded'
  guardApplied: boolean
}
export interface ActorRestore {
  readonly token: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly expected: AuthorityOriginalSourceRestoreOwners
  readonly options: AuthorityOriginalAttackNativeBindings
  readonly placement: PreparedPartyPlacement
  readonly motionContent: OriginalSourceAttackMotionContent
  readonly before: AuthorityOriginalAttackNativeActorState
  readonly after: AuthorityOriginalAttackNativeActorState
  readonly beforeRegistry: ReadonlyMap<string, Entity>
  readonly registry: ReadonlyMap<string, Entity>
  readonly beforeHandle: Readonly<{ low: number; high: number }>
  readonly afterHandle: Readonly<{ low: number; high: number }>
  readonly beforeEpoch: string
  readonly afterEpoch: string
  phase: 'prepared' | 'applied' | 'undone'
}
export type AuthorityOriginalAttackActorWrite =
  | 'rawCurrentAid'
  | 'currentAid'
  | 'critterFlags'
  | 'critterFlags2'
  | 'spellFlags'
  | 'screenOffset'
  | 'location'
  | 'locationPose'
export type ActorWrite = AuthorityOriginalAttackActorWrite
export interface AuthorityOriginalAttackNativeMutation {
  readonly field: ActorWrite
  readonly before: AuthorityOriginalAttackNativeActorState
  readonly after: AuthorityOriginalAttackNativeActorState
}
export interface ActiveMutation extends AuthorityOriginalAttackNativeMutation {
  readonly token: AuthorityOriginalAttackCallback
  readonly draft: ScriptTransactionDraft
  readonly work: ActorWork
}
declare const nativePlanningCaptureBrand: unique symbol
/** Read-only actual callback/Work/Source capture. A route and complete world
 * planning image are independent requirements; this grants no actor setter. */
export interface AuthorityOriginalAttackPlanningCapture {
  readonly [nativePlanningCaptureBrand]: true
}
export interface AuthorityOriginalAttackNativeCrossingClaim {
  readonly capture: AuthorityOriginalAttackPlanningCapture
  readonly services: AuthorityOriginalAttackPlanningServices
  readonly before: AuthorityOriginalAttackNativeActorState
  readonly location: Readonly<{ low: number; high: number }>
  readonly screenOffset: readonly [number, number]
  readonly actorFlags: number
}
export interface PlanningCapture {
  readonly origin: 'callback' | 'request'
  readonly owner: WeakRef<AuthorityOriginalAttackNative>
  readonly options: WeakRef<AuthorityOriginalAttackNativeBindings>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly state: WeakRef<AuthorityOriginalAttackNativeActorState>
  readonly candidate: WeakRef<AuthorityOriginalAttackNativeActorState>
  readonly allocation: WeakRef<EntitySpatialAllocationStamp>
  readonly inputs: WeakRef<AuthorityOriginalSourceAttackInputs>
  readonly source: AuthorityOriginalSourceAttackPlanningData
  readonly payload: AuthorityOriginalAttackPayloadPlanningWork
  artwork: AuthorityOriginalCurrentAidAttackPlanningState | null
  services: AuthorityOriginalAttackPlanningServices | null
  moveQueries: { assert(rewound: boolean): void; dispose(): void }[]
  images: AuthorityOriginalNpcPlanningReservation[]
  sceneImage: AuthorityOriginalNpcPlanningReservation | null
  sceneryImage: AuthorityOriginalNpcPlanningReservation | null
  collisionImage: AuthorityOriginalNpcPlanningReservation | null
  movementImage: AuthorityOriginalNpcPlanningReservation | null
  nextTileImage: AuthorityOriginalNpcPlanningReservation | null
  parameters: AuthorityOriginalAttackPlannerReservation | null
  movementRaw: AuthorityRawPlanningData | null
  motionContent: OriginalSourceAttackMotionContent | null
}
export interface PlanningCursor {
  readonly cap: AuthorityOriginalAttackPlanningCapture
  readonly scope: AuthorityOriginalSourceAttackReadScope
  readonly draft: ScriptTransactionDraft
}
export const nativePlanning = new WeakMap<AuthorityOriginalAttackPlanningCapture, PlanningCapture>(),
  planningGet = WeakMap.prototype.get,
  planningSet = WeakMap.prototype.set,
  planningDelete = WeakMap.prototype.delete,
  NativeSet = Set,
  planningAdd = Set.prototype.add,
  planningRemove = Set.prototype.delete,
  planningEach = Set.prototype.forEach,
  planningSize = Object.getOwnPropertyDescriptor(Set.prototype, 'size')!.get!
export type Invocation = AuthorityOriginalAttackRequestReading | AuthorityOriginalAttackCallbackReading
export const NativeWeakRef = WeakRef,
  nativeDeref = WeakRef.prototype.deref,
  apply = Reflect.apply,
  freeze = Object.freeze,
  defineTerm = Object.defineProperty,
  assertDraft = ScriptEngine.prototype.assertDraft,
  referenceResolve = AuthorityRuntimeReferences.prototype.resolve,
  referenceHandle = AuthorityRuntimeReferences.prototype.handleFor,
  groundRows = AuthoritySourceGroundOrder.prototype.queryLoadedRows,
  groundRevision = AuthoritySourceGroundOrder.prototype.queryRevision,
  captureMoveScript = ScriptEngine.prototype.captureNativePlanningState,
  assertMoveScript = ScriptEngine.prototype.assertNativePlanningState,
  metadataMoveScript = ScriptEngine.prototype.assertNativePlanningReservationMetadata,
  releaseMoveScript = ScriptEngine.prototype.releaseNativePlanningState
export function fail(operation: string): never {
  throw Object.assign(new Error('Original Source attack: ' + operation), { code: 'UNSUPPORTED_ORIGINAL_SOURCE_ATTACK' })
}
export function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
export function i32(n: unknown): number {
  check(
    typeof n === 'number' && Number.isInteger(n) && n >= -0x80000000 && n <= 0x7fffffff,
    'signed32 native operand required',
  )
  return n
}
export function word(n: unknown): number {
  check(
    typeof n === 'number' && Number.isInteger(n) && n >= -0x80000000 && n <= 0xffffffff,
    'native DWORD operand required',
  )
  return n >>> 0
}

export interface OriginalNativePortalDecision {
  readonly actorId: string
  readonly portalId: string
  readonly handle: Readonly<{ low: number; high: number }>
  readonly clockNative: number
  readonly goal: number
  readonly row: number
  readonly callback: number
  readonly result: 0 | 1
  readonly permissionCode: number | null
}
/** Genuine Source operation owner, paired by the actual World with one shared
 * payload. The immutable loader fields remain provenance. Current actor words
 * belong here; Source input DTOs and numeric goal scopes cannot write them.
 * Unsupported reached native operations fault the real ScriptDraft. */
export default class AuthorityOriginalAttackNative {
  _p_options: AuthorityOriginalAttackNativeBindings | null
  _p_state: AuthorityOriginalAttackNativeActorState | null
  _p_pending: ActorWork | null = null
  _p_restore: ActorRestore | null = null
  _p_restoreReservation: object | null = null
  _p_restoreTransitioning = false
  readonly _p_retiredRestores = new WeakSet<object>()
  _p_runningFatigueWrite: {
    readonly token: AuthorityOriginalAttackCallback
    readonly draft: ScriptTransactionDraft
    readonly claim: Readonly<{ actor: AuthorityEntity; beforeDamage: number; requestedDamage: number }>
  } | null = null
  _p_mutation: ActiveMutation | null = null
  _p_recipientMutation: {
    world: AuthorityOriginalSpellWorld
    draft: ScriptTransactionDraft
    work: ActorWork
    mutation: AuthorityOriginalAttackNativeMutation
  } | null = null
  _p_recipientCombatMutation: {
    world: AuthorityOriginalSpellWorld
    draft: ScriptTransactionDraft
    work: ActorWork
    mutation: AuthorityOriginalAttackNativeMutation
  } | null = null
  _p_allocation: EntitySpatialAllocationStamp | null = null
  readonly _p_planningCaps = new NativeSet<AuthorityOriginalAttackPlanningCapture>()
  readonly _p_releaseReadings = new WeakMap<ScriptTransactionDraft, object>()
  _p_lastReleaseDiagnostic: Readonly<{
    flags: number
    skill: number
    damage: readonly number[]
    totalDamage: number
    skills: readonly Readonly<{
      kind: 'chance' | 'training'
      id: string
      skill: number
      packed: number
      level: number
      training: number
      chance: number
    }>[]
    rolls: readonly Readonly<{ low: number; high: number; value: number }>[]
    armor: readonly Readonly<{ id: string; value: number }>[]
    lighting: readonly Readonly<{ kind: string; value: number }>[]
    constitutionSaves: readonly OriginalConstitutionSaveReading[]
  }> | null = null
  _p_meleeCriticalResolver: (() => void) | null = null
  _p_projectileStart: {
    readonly token: AuthorityOriginalAttackCallback
    readonly draft: ScriptTransactionDraft
    readonly request: Readonly<OriginalProjectileStart>
    readonly context: OriginalCombatContext
    readonly target: AuthorityEntity
  } | null = null
  _p_releaseNotification: Readonly<{
    token: AuthorityOriginalAttackCallback
    draft: ScriptTransactionDraft
    context: OriginalCombatContext
    actor: AuthorityEntity
    target: AuthorityEntity
    loudness: 0 | 1 | 2
  }> | null = null
  _p_meleeOperation: Readonly<{
    token: AuthorityOriginalAttackCallback
    draft: ScriptTransactionDraft
    context: OriginalCombatContext
    actor: AuthorityEntity
    target: AuthorityEntity
    originalTarget: AuthorityEntity
    criticalMiss: boolean
    operation: 'event' | 'damage' | 'effects'
    event?: Readonly<{
      triggererId: OriginalCombatObjectId
      attacheeId: OriginalCombatObjectId
      extraId: OriginalCombatObjectId
      slot: number
      argument: number
    }>
  }> | null = null
  _p_planningCursor: PlanningCursor | null = null
  _p_planningCaptured = 0
  _p_planningReleased = 0
  _p_planningPreflights = 0
  _p_planningRewinds = 0
  _p_active = 0
  _p_busy = false
  _p_frameWork: {
    readonly token: AuthorityOriginalAttackCallback
    readonly draft: ScriptTransactionDraft
    readonly cap: AuthorityOriginalAttackPlanningCapture
    phase: 'advance' | 'invalidate'
  } | null = null
  _p_crossingWork: {
    readonly token: AuthorityOriginalAttackCallback
    readonly draft: ScriptTransactionDraft
    readonly claim: AuthorityOriginalAttackNativeCrossingClaim
    phase: 'check' | 'write' | 'refresh'
  } | null = null
  _p_retiring: AuthorityOriginalSourceAttackInputs | null = null
  _p_portalDecisions: readonly OriginalNativePortalDecision[] = freeze([])
  _p_portalUseWork: {
    readonly token: AuthorityOriginalAttackCallback
    readonly cap: AuthorityOriginalAttackPlanningCapture
    readonly draft: ScriptTransactionDraft
    readonly portal: AuthorityEntity
  } | null = null
  constructor(world: AuthorityOriginalSpellWorld, inputs: AuthorityOriginalSourceAttackInputs) {
    const o = readAuthorityOriginalSourceAttackInputOwners(world)
    assertAuthorityOriginalSourceAttackInputBindings(inputs, world)
    const initial = withAuthorityOriginalSourceAttackInputs(inputs, undefined, s => ({
      actor: s.actor(),
      location: s.location(s.actor()),
      currentAid: word(s.intField(s.actor(), 1)),
      critterFlags: word(s.intField(s.actor(), 0xda)),
      critterFlags2: word(s.intField(s.actor(), 0xdb)),
      spellFlags: word(s.intField(s.actor(), 0x14)),
      screenOffset: freeze([i32(s.intField(s.actor(), 3)), i32(s.intField(s.actor(), 4))]) as readonly [number, number],
    }))
    check(initial.actor !== o.player, 'Source NPC operation owner requires its actual non-controlled actor')
    this._p_options = freeze({ ...o, world, inputs, actor: initial.actor, engine: o.scripts.engine })
    this._p_state = freeze({
      currentAid: initial.currentAid,
      critterFlags: initial.critterFlags,
      critterFlags2: initial.critterFlags2,
      spellFlags: initial.spellFlags,
      screenOffset: initial.screenOffset,
      location: freeze({ low: word(initial.location.low), high: word(initial.location.high) }),
      revision: 0,
    })
    this._p_allocation = captureManagerSpatialAllocation(o.manager, initial.actor as unknown as Entity)
  }
  readBindings(): AuthorityOriginalAttackNativeBindings {
    check(this._p_options, 'retired native Source operation owner')
    return this._p_options
  }
  lastReleaseDiagnostic(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) {
    const o = this._p_options
    check(
      o && o.world === world && o.actor === actor && !this._p_busy && this._p_active === 0,
      'actual quiescent Native attack diagnostic owner required',
    )
    assertAuthorityOriginalSourceAttackNativeMetadata(world, this)
    return this._p_lastReleaseDiagnostic
  }
  meleeOperationClaim(world: AuthorityOriginalSpellWorld, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) {
    return _meleeOperationClaimImpl(this, world, token, draft)
  }
  resolveMeleeCritical(world: AuthorityOriginalSpellWorld, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) {
    return _resolveMeleeCriticalImpl(this, world, token, draft)
  }
  meleeField(
    world: AuthorityOriginalSpellWorld,
    token: AuthorityOriginalAttackCallback,
    draft: ScriptTransactionDraft,
    actor: AuthorityEntity,
    field: number,
  ): number {
    apply(nativeMeleeOperationClaim, this, [world, token, draft])
    return this._p_field(this._p_planningCursor!.scope, actor, field, draft)
  }
  /** Only the notification currently called by this selected release grants
   * access to the World notification route. A context-shaped packet does not. */
  releaseNotificationClaim(world: AuthorityOriginalSpellWorld, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) {
    return _releaseNotificationClaimImpl(this, world, token, draft)
  }
  /** A startup DATA packet is not target authority. Only the exact packet
   * currently emitted by this release can select the retained PC or the
   * attacker retargeted by the completed critical-miss resolver. */
  projectileStartRecipient(world: AuthorityOriginalSpellWorld, token: AuthorityOriginalAttackCallback, request: Readonly<OriginalProjectileStart>, draft: ScriptTransactionDraft) {
    return _projectileStartRecipientImpl(this, world, token, request, draft)
  }
  _p_owners() {
    return __p_ownersImpl(this)
  }
  _p_candidate(draft?: ScriptTransactionDraft) {
    return __p_candidateImpl(this, draft)
  }
  /** Callback-free immutable state identity. No draft returns the installed
   * committed view even while a receipt exists, for actual Ground/Light undo. */
  peekActorState(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return _peekActorStateImpl(this, world, actor, draft)
  }
  /** Immutable peer observation for the controlled PC's planner. This is a
   * passive allocation/state conjunct, not a Native callback or Input grant.
   * The enclosing CurrentAid reservation owns the genuine Engine execution. */
  assertPcPlanningPeer(world: AuthorityOriginalSpellWorld, parent: AuthorityEntity, state: AuthorityOriginalAttackNativeActorState) {
    return _assertPcPlanningPeerImpl(this, world, parent, state)
  }
  /** Detached completed callback inspection, valid only in its genuine draft.
   * No actor write, Source admission or execution capability is granted. */
  releaseReading(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): object | null {
    const o = this._p_options
    check(o && o.world === world && !this._p_busy && this._p_active === 0, 'actual completed Native release owner required')
    apply(assertDraft, o.engine, [draft])
    assertAuthorityOriginalSourceAttackNativeMetadata(world, this)
    return (apply(planningGet, this._p_releaseReadings, [draft]) as object | undefined) ?? null
  }
  finalizedReleaseReading(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): object {
    const o = this._p_options
    check(o && o.world === world && !this._p_busy && this._p_active === 0, 'actual completed Native release required')
    assertScriptFinalizingDraft(o.engine, draft)
    assertAuthorityOriginalSourceAttackNativeMetadata(world, this)
    const value = apply(planningGet, this._p_releaseReadings, [draft]) as object | undefined
    check(value, 'actual completed firing callback reading required')
    return value
  }
  currentMutation(world: AuthorityOriginalSpellWorld, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) {
    return _currentMutationImpl(this, world, token, draft)
  }
  /**4AABE0 reached by the other NPC's genuine release callback. The World
   * supplies its active exact before/after claim; callers supply no word. */
  stageRecipientStatus(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return _stageRecipientStatusImpl(this, world, draft)
  }
  recipientStatusMutation(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return _recipientStatusMutationImpl(this, world, draft)
  }
  /** The other actor's real melee release owns this combat-mode operation.
   * There is no Native VM callback and callers cannot supply a field or word. */
  stageRecipientCombat(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return _stageRecipientCombatImpl(this, world, draft)
  }
  recipientCombatMutation(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return _recipientCombatMutationImpl(this, world, draft)
  }
  readActorState(actor: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return _readActorStateImpl(this, actor, draft)
  }
  /** Only the real4AF170 mode0 role can stage this selected callback's word.
   * No incoming flag value or substitute recipient invocation is accepted. */
  stageFleeReset(world: AuthorityOriginalSpellWorld, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) {
    return _stageFleeResetImpl(this, world, token, draft)
  }
  _p_reviewWork(w: ActorWork, phase: ActorWork['phase'], applying = false) {
    return __p_reviewWorkImpl(this, w, phase, applying)
  }
  _p_releaseWork(w: ActorWork, published: boolean) {
    return __p_releaseWorkImpl(this, w, published)
  }
  _p_work(draft: ScriptTransactionDraft) {
    return __p_workImpl(this, draft)
  }
  /** Only actual native callback implementations may call this private writer.
   * There is no exported field/patch setter and readonly callbacks do not write. */
  _p_stage(token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft, field: ActorWrite, value:
      | number
      | readonly [number, number]
      | Readonly<{ low: number; high: number }>
      | AuthorityOriginalAttackNativeCrossingClaim) {
    return __p_stageImpl(this, token, draft, field, value)
  }
  _p_capturePlanning(token: AuthorityOriginalAttackCallback | AuthorityOriginalAttackRequest, draft: ScriptTransactionDraft, request = false) {
    return __p_capturePlanningImpl(this, token, draft, request)
  }
  _p_planningRow(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft): PlanningCapture {
    const row =
      cap && typeof cap === 'object' && !types.isProxy(cap)
        ? (apply(planningGet, nativePlanning, [cap]) as PlanningCapture | undefined)
        : undefined
    check(
      row && apply(nativeDeref, row.owner, []) === this && apply(nativeDeref, row.draft, []) === draft,
      'foreign or retired Native planning capture',
    )
    return row
  }
  _p_planningMetadata(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, rewound: boolean) {
    return __p_planningMetadataImpl(this, cap, draft, rewound)
  }
  assertPlanningData(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, phase: 'pre-motion' | 'outer-undo') {
    return _assertPlanningDataImpl(this, cap, draft, phase)
  }
  activePlanning(draft: ScriptTransactionDraft): AuthorityOriginalAttackPlanningCapture {
    const cursor = this._p_planningCursor
    check(
      cursor && cursor.draft === draft && this._p_busy && this._p_active > 0,
      'actual current Native planning body required',
    )
    this._p_planningRow(cursor.cap, draft)
    return cursor.cap
  }
  planningOrigin(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft): 'callback' | 'request' {
    check(apply(nativePlanningActive, this, [draft]) === cap, 'actual active Native planning origin required')
    return this._p_planningMetadata(cap, draft, false).origin
  }
  /** Retain the actual subsequent request's Ground transaction for outer undo.
   * World supplies its private finalization claim; callers supply no receipt. */
  bindRequestPlanningGroundRewind(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return _bindRequestPlanningGroundRewindImpl(this, world, draft)
  }
  /** A completed45DA20 callback can change the PC's Ground word even when
   * the attacking NPC has no physical setter in that boundary. The actual
   * World supplies this exact joined Ground receipt, never replacement data. */
  bindPcDeathPlanningGroundRewind(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return _bindPcDeathPlanningGroundRewindImpl(this, world, draft)
  }
  bindProjectileGroundRewind(world: AuthorityOriginalSpellWorld, grant: AuthorityOriginalProjectileRegistration, cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, ground: PreparedSourceGroundOrder, references: PreparedRuntimeReferences) {
    return _bindProjectileGroundRewindImpl(this, world, grant, cap, draft, ground, references)
  }
  _p_planningSource<T>(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, body: (scope: AuthorityOriginalSourceAttackReadScope) => T) {
    return __p_planningSourceImpl(this, cap, draft, body)
  }
  /** Actual immutable candidate at this callback's capture point. Reading it
   * requires the original body; retained verification uses private identities. */
  planningActorState(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    return _planningActorStateImpl(this, cap, draft)
  }
  assertPlanningActorState(
    cap: AuthorityOriginalAttackPlanningCapture,
    state: AuthorityOriginalAttackNativeActorState,
    draft: ScriptTransactionDraft,
    phase: 'pre-motion' | 'outer-undo',
  ): void {
    check(phase === 'pre-motion' || phase === 'outer-undo', 'known Native candidate comparison phase required')
    const row = this._p_planningMetadata(cap, draft, phase === 'outer-undo')
    check(apply(nativeDeref, row.candidate, []) === state, 'foreign Native planning candidate identity')
  }
  _p_actorTerms(scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft) {
    return __p_actorTermsImpl(this, scope, draft)
  }
  planningActorTerms(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    return this._p_planningSource(cap, draft, scope => this._p_actorTerms(scope, draft))
  }
  _p_equipmentTerms(scope: AuthorityOriginalSourceAttackReadScope, slot: AuthorityOriginalSourceAttackWornSlot) {
    return __p_equipmentTermsImpl(this, scope, slot)
  }
  planningEquipmentTerms(
    cap: AuthorityOriginalAttackPlanningCapture,
    slot: AuthorityOriginalSourceAttackWornSlot,
    draft: ScriptTransactionDraft,
  ) {
    return this._p_planningSource(cap, draft, scope => this._p_equipmentTerms(scope, slot))
  }
  /** One fixed read-only operation, in native slot order. Source scope keeps
   * every first-match holder/field proof; full Native/world checks surround
   * the operation and remain enlisted through commit/undo. No caller callback
   * or cached world verdict is accepted. */
  _p_equipmentSetTerms(scope: AuthorityOriginalSourceAttackReadScope) {
    return __p_equipmentSetTermsImpl(this, scope)
  }
  planningEquipmentSetTerms(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    return this._p_planningSource(cap, draft, scope => this._p_equipmentSetTerms(scope))
  }
  /** Fixed actor-then-equipment read set. All scoped Source observations stay
   * enlisted; one pair of complete Native/world fences surrounds this leaf. */
  planningMovementTerms(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    return _planningMovementTermsImpl(this, cap, draft)
  }
  _p_planningArtwork(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    return __p_planningArtworkImpl(this, cap, draft)
  }
  _p_planningParameters(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    return __p_planningParametersImpl(this, cap, draft)
  }
  /** Only the actual active Native body can acquire this read-only role set.
   * The mandatory guard retains it through commit/undo and releases it. */
  planningWorldServices(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    check(apply(nativePlanningActive, this, [draft]) === cap, 'actual Native planning body required')
    const row = this._p_planningMetadata(cap, draft, false),
      o = this._p_options
    check(o, 'Native owner expired')
    if (!row.services) row.services = captureAuthorityOriginalAttackPlanningServices(o.world, this, cap, draft)
    const server = apply(nativeDeref, row.services.server, [])
    check(server, 'actual Native planning Server expired')
    return row.services.read(server, row.services.token, this, cap, draft)
  }
  /** One actual Native body's read-only scene image supplies both ray
   * membership and later path search. Its full fences remain enlisted. */
  planningWorldImage(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    return _planningWorldImageImpl(this, cap, draft)
  }
  _p_planningSceneryImage(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    return __p_planningSceneryImageImpl(this, cap, draft)
  }
  _p_planningCollisionImage(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    return __p_planningCollisionImageImpl(this, cap, draft)
  }
  _p_planningNextTileImage(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    return __p_planningNextTileImageImpl(this, cap, draft)
  }
  _p_planningMovementImage(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    return __p_planningMovementImageImpl(this, cap, draft)
  }
  /** Ground's passive structural proof accepts only an actually current or
   * actually rewound private Work. This reports metadata phase, not a full
   * Script-state verdict or any operation permission. */
  planningGroundPhase(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, state: AuthorityOriginalAttackNativeActorState) {
    return _planningGroundPhaseImpl(this, cap, draft, state)
  }
  assertPlanningWorldServices(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    phase: 'pre-motion' | 'outer-undo',
  ): void {
    const row = this._p_planningMetadata(cap, draft, phase === 'outer-undo')
    check(row.services, 'actual retained Native planning services required')
    const server = apply(nativeDeref, row.services.server, [])
    check(server, 'actual Native planning Server expired')
    row.services.assert(server, row.services.token, this, cap, draft, phase)
  }
  assertPlanningSceneryGoalPolicy(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    phase: 'pre-motion' | 'outer-undo',
  ): void {
    const row = this._p_planningMetadata(cap, draft, phase === 'outer-undo')
    check(row.services, 'actual retained Native Scenery service required')
    const server = apply(nativeDeref, row.services.server, [])
    check(server, 'actual Native Scenery Server expired')
    row.services.scenery(server, row.services.token, this, cap, draft, phase)
  }
  _p_releasePlanning(cap: AuthorityOriginalAttackPlanningCapture) {
    return __p_releasePlanningImpl(this, cap)
  }
  planningDiagnostics() {
    return _planningDiagnosticsImpl(this)
  }
  static _p_planningReceipt(
    owner: WeakRef<AuthorityOriginalAttackNative>,
    cap: WeakRef<AuthorityOriginalAttackPlanningCapture>,
  ) {
    const step = (name: 'preflightApply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      const self = apply(nativeDeref, owner, []) as AuthorityOriginalAttackNative | undefined,
        key = apply(nativeDeref, cap, []) as AuthorityOriginalAttackPlanningCapture | undefined
      if (!self || !key) {
        check(name === 'discard' || name === 'publish', 'Native planning receipt expired')
        return
      }
      const row = apply(planningGet, nativePlanning, [key]) as PlanningCapture | undefined
      if (!row) {
        check(name === 'discard' || name === 'publish', 'Native planning capture already retired')
        return
      }
      if (name === 'discard' || name === 'publish') {
        self._p_releasePlanning(key)
        return
      }
      const draft = apply(nativeDeref, row.draft, []) as ScriptTransactionDraft | undefined
      check(draft, 'Native planning receipt draft expired')
      if (name === 'preflightRollback') {
        self._p_planningMetadata(key, draft, false)
        return
      }
      let phase: 'pre-motion' | 'outer-undo' = 'pre-motion'
      if (name === 'rollback') {
        const o = self._p_options
        check(o, 'Native planning owner retired')
        // A ray always has Payload and Common Work, even without an actor write.
        if (readAuthorityOriginalAttackPayloadPlanningRollbackPhase(row.payload, self, o.world, draft) === 'rewound')
          phase = 'outer-undo'
        else {
          const work = self._p_pending
          if (work)
            check(
              work.phase === 'sealed' &&
                self._p_state === work.before &&
                apply(nativeDeref, work.options, []) === o &&
                work.draft === draft,
              'actual uninstalled Native prefix required',
            )
        }
      }
      apply(nativePlanningAssert, self, [key, draft, phase])
      if (name === 'preflightApply') self._p_planningPreflights++
      else self._p_planningRewinds++
    }
    return freeze({
      rollbackBarrier: true,
      preflightApply: () => step('preflightApply'),
      apply() {},
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
  }
  _p_with<T>(invocation: Invocation, draft: ScriptTransactionDraft, body: (scope: AuthorityOriginalSourceAttackReadScope) => T, token?: AuthorityOriginalAttackCallback | AuthorityOriginalAttackRequest, retainRequest = false, planningRequest = false, recipientCleanup = false) {
    return __p_withImpl(this, invocation, draft, body, token, retainRequest, planningRequest, recipientCleanup)
  }
  _p_field(scope: AuthorityOriginalSourceAttackReadScope, entity: AuthorityEntity, field: number, draft: ScriptTransactionDraft) {
    return __p_fieldImpl(this, scope, entity, field, draft)
  }
  _p_activeActor(scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft) {
    return __p_activeActorImpl(this, scope, draft)
  }
  _p_weaponSpeed(scope: AuthorityOriginalSourceAttackReadScope, weapon: ItemEntity | null, draft: ScriptTransactionDraft) {
    return __p_weaponSpeedImpl(this, scope, weapon, draft)
  }
  _p_pathCanOpenDoors(scope: AuthorityOriginalSourceAttackReadScope) {
    return __p_pathCanOpenDoorsImpl(this, scope)
  }
  _p_pathIsBiped(scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft): 1 {
    const o = this.readBindings(),
      aid = word(this._p_field(scope, o.actor, 1, draft))
    check(aid >>> 28 === 2, 'reached45F570 non-Critter subtype requires its genuine owner')
    return 1
  }
  _p_pathConcealed(scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft): number {
    const o = this.readBindings(),
      type = this._p_field(scope, o.actor, 0x14f, draft)
    return type === 15 || type === 16 ? word(this._p_field(scope, o.actor, 0xda, draft)) & 1 : 0
  }
  _p_prepareNativePath(scope: AuthorityOriginalSourceAttackReadScope, capture: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, request: OriginalAttackPathData, mode: 0 | 1) {
    return __p_prepareNativePathImpl(this, scope, capture, draft, request, mode)
  }
  _p_findNativePath(capture: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, request: OriginalAttackPathData, capacity: number, directionOffset: 0 | 1 = 0) {
    return __p_findNativePathImpl(this, capture, draft, request, capacity, directionOffset)
  }
  _p_rootHeaderCZero(read: Invocation, id: string) {
    return __p_rootHeaderCZeroImpl(this, read, id)
  }
  _p_moveBlocker(scope: AuthorityOriginalSourceAttackReadScope, read: AuthorityOriginalAttackRequestReading, draft: ScriptTransactionDraft) {
    return __p_moveBlockerImpl(this, scope, read, draft)
  }
  _p_ray(target: AuthorityEntity, at: Readonly<{ low: number; high: number }>, draft: ScriptTransactionDraft) {
    return __p_rayImpl(this, target, at, draft)
  }
  /** Actual4294F0 shared by root admission and unchanged-target maintenance.
   * Its temporary probe stays separate from the real common path bank. */
  _p_queryContinuation(scope: AuthorityOriginalSourceAttackReadScope, target: AuthorityEntity, draft: ScriptTransactionDraft) {
    return __p_queryContinuationImpl(this, scope, target, draft)
  }
  /**426560's one-step43FD70 preamble uses the same retained complete
   * Native image as the preceding ray and following private path search.
   * It does not borrow Portal-only440700 flags5 or an ordinary Run owner. */
  _p_probeCollision(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, at: Readonly<{ low: number; high: number }>, rotation: number, flags: number) {
    return __p_probeCollisionImpl(this, cap, draft, at, rotation, flags)
  }
  /**43FD70 at the actual actor LOCATION, shared by426560 and425760. The
   * direction remains the caller's native operand, including path-byte mode. */
  _p_actorCollision(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, at: Readonly<{ low: number; high: number }>, rotation: number, flags: number, movement = false) {
    return __p_actorCollisionImpl(this, cap, draft, at, rotation, flags, movement)
  }
  /**425840 uses the same genuine Native image as the parent distance/route.
   * For mask400,43D0E0/43D280 change only the target flag bit; their147 mask
   * is0, with no Ground, Off, Light or collision-list write. Keep this bracket
   * invocation-local: no script or yield observes it and no flag is published.
   * Server presentation has no original Win32 invalidation rectangles. */
  _p_nearCollision(scope: AuthorityOriginalSourceAttackReadScope, cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, target: AuthorityEntity, from: Readonly<{ low: number; high: number }>, to: Readonly<{ low: number; high: number }>, rotation: number, portalUse?: AuthorityOriginalAttackCallbackReading) {
    return __p_nearCollisionImpl(this, scope, cap, draft, target, from, to, rotation, portalUse)
  }
  _p_sourceAptitude(scope: AuthorityOriginalSourceAttackReadScope, actor: AuthorityEntity, draft: ScriptTransactionDraft) {
    return __p_sourceAptitudeImpl(this, scope, actor, draft)
  }
  _p_weaponRange(scope: AuthorityOriginalSourceAttackReadScope, item: ItemEntity, draft: ScriptTransactionDraft): number {
    const o = this.readBindings()
    return originalWeaponRange({
      objectType: () => this._p_field(scope, item, 0x14f, draft),
      field: key => this._p_field(scope, item, key, draft),
      complexity: () => this._p_field(scope, item, 0x60, draft),
      wearerType: () => this._p_field(scope, o.actor, 0x14f, draft),
      aptitude: () => this._p_sourceAptitude(scope, o.actor, draft).value,
    })
  }
  _p_npcArmorClass(scope: AuthorityOriginalSourceAttackReadScope, target: AuthorityEntity, draft: ScriptTransactionDraft) {
    return __p_npcArmorClassImpl(this, scope, target, draft)
  }
  _p_targetPerception(token: AuthorityOriginalAttackCallback, scope: AuthorityOriginalSourceAttackReadScope, observer: AuthorityEntity, subject: AuthorityEntity, kind: 'sight' | 'hearing', draft: ScriptTransactionDraft) {
    return __p_targetPerceptionImpl(this, token, scope, observer, subject, kind, draft)
  }
  _p_animation(scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft): number {
    const aid = word(this._p_field(scope, this.readBindings().actor, 1, draft))
    check(aid >>> 28 === 2, 'reached non-Critter native animation getter requires its defining codec')
    return (aid >>> 6) & 31
  }
  request(token: AuthorityOriginalAttackRequest, draft: ScriptTransactionDraft) {
    return _requestImpl(this, token, draft)
  }
  _p_sceneryContext(read: AuthorityOriginalAttackCallbackReading, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft, o: AuthorityOriginalAttackNativeBindings) {
    return __p_sceneryContextImpl(this, read, scope, draft, o)
  }
  _p_classifyBlocker(read: AuthorityOriginalAttackCallbackReading, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft, o: AuthorityOriginalAttackNativeBindings) {
    return __p_classifyBlockerImpl(this, read, scope, draft, o)
  }
  /** Real selected4272E0/OPEN11/AttemptOpen12 operands. The Portal is the
   * retained frame's block selector3, never the paired combat Source target. */
  _p_portalDecision(read: AuthorityOriginalAttackCallbackReading, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft, name:
      | 'blockerInteractable'
      | 'portalValid'
      | 'portalPermissionProbe'
      | 'portalActorPermission'
      | 'portalPermissionFeedback'
      | 'portalPostUsePermission') {
    return __p_portalDecisionImpl(this, read, scope, draft, name)
  }
  /** Session diagnostics contain scalar committed observations only. Never
   * inspect an active Source transaction or publish a rolled-back decision. */
  _p_stagePortalDecision(draft: ScriptTransactionDraft, row: OriginalNativePortalDecision) {
    return __p_stagePortalDecisionImpl(this, draft, row)
  }
  /** The Use capability exists only during the actual selected428A10 call.
   * Immutable path searches and independent permission reads cannot mint it. */
  assertPortalUsePlanning(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, portal: AuthorityEntity) {
    return _assertPortalUsePlanningImpl(this, cap, draft, portal)
  }
  _p_portalUse(token: AuthorityOriginalAttackCallback, read: AuthorityOriginalAttackCallbackReading, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft) {
    return __p_portalUseImpl(this, token, read, scope, draft)
  }
  portalDecisionHistory(world: AuthorityOriginalSpellWorld): readonly OriginalNativePortalDecision[] {
    const o = this._p_options
    check(o && o.world === world && !this._p_active && !this._p_busy, 'quiescent genuine Native Portal history required')
    readAuthorityOriginalSourceAttackNativeOwners(world, this)
    return this._p_portalDecisions
  }
  _p_nextTile(read: AuthorityOriginalAttackCallbackReading, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft, o: AuthorityOriginalAttackNativeBindings) {
    return __p_nextTileImpl(this, read, scope, draft, o)
  }
  _p_slot400Interrupt(scope: AuthorityOriginalSourceAttackReadScope, cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, at: Readonly<{ low: number; high: number }>, next: Readonly<{ low: number; high: number }>, direction: number) {
    return __p_slot400InterruptImpl(this, scope, cap, draft, at, next, direction)
  }
  /**40DA50/40D9F0 use the same legacy local-PC handle. The authoritative
   * headless World explicitly owns NULL, independently of its attack target. */
  _p_localPc(draft: ScriptTransactionDraft): null {
    const state = readAuthorityOriginalSourceCombatState(this.readBindings().world, draft)
    check(
      state.profile === 'authoritative-headless-native-audio-disabled-v1' && state.nativeLocalPc === null,
      'actual headless native local-PC owner required',
    )
    return state.nativeLocalPc
  }
  _p_moveSpeed(scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft) {
    return __p_moveSpeedImpl(this, scope, draft)
  }
  _p_fidget(token: AuthorityOriginalAttackCallback, read: AuthorityOriginalAttackCallbackReading, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft, o: AuthorityOriginalAttackNativeBindings, name: 'beginFidget' | 'updateFidget' | 'continueFidget' | 'debitFidget') {
    return __p_fidgetImpl(this, token, read, scope, draft, o, name)
  }
  _p_moveClip(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, aid: number) {
    const o = this.readBindings(),
      row = this._p_planningMetadata(cap, draft, false)
    if (!row.motionContent) row.motionContent = readAuthorityOriginalAttackMotionContent(o.world, this, cap, draft)
    return readBoundOriginalSourceAttackMotionClip(row.motionContent, o.world, o.inputs, aid)
  }
  _p_moveGeometry(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    return __p_moveGeometryImpl(this, cap, draft)
  }
  _p_moveAdjacent(
    cap: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    at: Readonly<{ low: number; high: number }>,
    direction: number,
  ) {
    return originalSpellLocationInDirection(at, direction, this._p_moveGeometry(cap, draft))
  }
  _p_normalizeMove(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, at: Readonly<{ low: number; high: number }>, offset: Readonly<{ x: number; y: number }>) {
    return __p_normalizeMoveImpl(this, cap, draft, at, offset)
  }
  /** The MMORPG server owns motion and canonical147 invalidation. Pixel bounds,
   * viewport clipping and redraw belong to each client's renderer. Actual pose
   * publication below is the frame invalidation, not an invented Win32 rect. */
  _p_advanceMotionFrame(token: AuthorityOriginalAttackCallback, scope: AuthorityOriginalSourceAttackReadScope, cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, o: AuthorityOriginalAttackNativeBindings) {
    return __p_advanceMotionFrameImpl(this, token, scope, cap, draft, o)
  }
  framePresentationClaim(world: AuthorityOriginalSpellWorld, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) {
    return _framePresentationClaimImpl(this, world, token, draft)
  }
  crossingClaim(world: AuthorityOriginalSpellWorld, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft, phase: 'check' | 'refresh') {
    return _crossingClaimImpl(this, world, token, draft, phase)
  }
  crossingPlanningClaim(
    capture: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
    phase: 'check' | 'refresh' = 'check',
  ): AuthorityOriginalAttackNativeCrossingClaim {
    const c = this._p_crossingWork,
      o = this._p_options
    check(c && o && c.claim.capture === capture, 'actual current Native crossing capture required')
    return this.crossingClaim(o.world, c.token, draft, phase)
  }
  _p_setMovementLocation(token: AuthorityOriginalAttackCallback, scope: AuthorityOriginalSourceAttackReadScope, cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, o: AuthorityOriginalAttackNativeBindings, at: Readonly<{ low: number; high: number }>, offset: Readonly<{ x: number; y: number }>) {
    return __p_setMovementLocationImpl(this, token, scope, cap, draft, o, at, offset)
  }
  _p_moveMapId(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft): string {
    const o = this.readBindings(),
      row = this._p_planningMetadata(cap, draft, false)
    if (!row.movementRaw) row.movementRaw = createAuthorityRawPlanningData()
    const id = readAuthorityRawPlanningOwn(row.movementRaw, o.map, 'id')
    check(typeof id === 'string' && id.length > 0, 'actual Native movement map identity required')
    assertAuthorityRawPlanningData(row.movementRaw)
    return id
  }
  /** Current-tile4407C0 read, not a NextTile/path-search capability. This
   * reads the maintained loaded bucket, retains actual ordered handles and
   * rechecks its read set through the Native transaction, including undo.
   * No Ground write, execution object or caller-supplied query is granted. */
  _p_moveTrapQuery(cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, at: Readonly<{ low: number; high: number }>) {
    return __p_moveTrapQueryImpl(this, cap, draft, at)
  }
  runningFatigueClaim(world: AuthorityOriginalSpellWorld, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) {
    return _runningFatigueClaimImpl(this, world, token, draft)
  }
  _p_setRunningFatigue(token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft, value: number, before: number) {
    return __p_setRunningFatigueImpl(this, token, draft, value, before)
  }
  /**430FC0 at its actual selected call sites. No fabricated moveUpdate
   * callback is used by4254C0/425590; fatigue claims retain that real caller. */
  _p_continueMovement(token: AuthorityOriginalAttackCallback, read: AuthorityOriginalAttackCallbackReading, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft, o: AuthorityOriginalAttackNativeBindings) {
    return __p_continueMovementImpl(this, token, read, scope, draft, o)
  }
  _p_moveUpdate(token: AuthorityOriginalAttackCallback, read: AuthorityOriginalAttackCallbackReading, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft, o: AuthorityOriginalAttackNativeBindings) {
    return __p_moveUpdateImpl(this, token, read, scope, draft, o)
  }
  /**44E4D0 at the genuine selected goal52 callback. World's existing query
   * proves this Native profile has one same-subject allocation; unknown or
   * multiple owners still fault. A current slot is MARKED, never synchronously
   * freed underneath its executing callback.423D10 owns the following cleanup. */
  _p_clearSelectedFlee(read: AuthorityOriginalAttackCallbackReading, draft: ScriptTransactionDraft) {
    return __p_clearSelectedFleeImpl(this, read, draft)
  }
  _p_fleeRefreshHost(token: AuthorityOriginalAttackCallback, read: AuthorityOriginalAttackCallbackReading, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft, o: AuthorityOriginalAttackNativeBindings) {
    return __p_fleeRefreshHostImpl(this, token, read, scope, draft, o)
  }
  _p_moveBegin(token: AuthorityOriginalAttackCallback, read: AuthorityOriginalAttackCallbackReading, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft, o: AuthorityOriginalAttackNativeBindings) {
    return __p_moveBeginImpl(this, token, read, scope, draft, o)
  }
  _p_releaseAttack(token: AuthorityOriginalAttackCallback, read: AuthorityOriginalAttackCallbackReading, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft, o: AuthorityOriginalAttackNativeBindings) {
    return __p_releaseAttackImpl(this, token, read, scope, draft, o)
  }
  _p_updateAttack(token: AuthorityOriginalAttackCallback, read: AuthorityOriginalAttackCallbackReading, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft, o: AuthorityOriginalAttackNativeBindings) {
    return __p_updateAttackImpl(this, token, read, scope, draft, o)
  }
  _p_beginAttack(token: AuthorityOriginalAttackCallback, read: AuthorityOriginalAttackCallbackReading, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft, o: AuthorityOriginalAttackNativeBindings) {
    return __p_beginAttackImpl(this, token, read, scope, draft, o)
  }
  _p_selectAttack(token: AuthorityOriginalAttackCallback, read: AuthorityOriginalAttackCallbackReading, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft) {
    return __p_selectAttackImpl(this, token, read, scope, draft)
  }
  execute(token: AuthorityOriginalAttackCallback, name: AuthorityOriginalAttackPort, draft: ScriptTransactionDraft) {
    return _executeImpl(this, token, name, draft)
  }
  /** Component of a Source restore, not a public save loader. Physical
   * placement, References and Resources are supplied by their genuine outer
   * participants; saved words never grant a Source writer or allocation. */
  prepareRestoreBinding(generation: AuthorityOriginalSourceRestoreGeneration, image: unknown, placement: PreparedPartyPlacement, motionContent: OriginalSourceAttackMotionContent) {
    return _prepareRestoreBindingImpl(this, generation, image, placement, motionContent)
  }
  _p_restorePlacement(work: ActorRestore) {
    return __p_restorePlacementImpl(this, work)
  }
  /** Metadata-only physical prefix for Source readers during outer apply/undo.
   * Logical actor words and actual placement deliberately have separate phases. */
  restorePhysicalPose(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) {
    return _restorePhysicalPoseImpl(this, world, actor)
  }
  _p_restoreStep(token: object, operation: NativeRestoreOperation) {
    return __p_restoreStepImpl(this, token, operation)
  }
  prepareFinalizedWorld(draft: ScriptTransactionDraft) {
    return _prepareFinalizedWorldImpl(this, draft)
  }
  _p_actorReceipt(w: ActorWork, name: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') {
    return __p_actorReceiptImpl(this, w, name)
  }
  static _p_prepared(owner: WeakRef<AuthorityOriginalAttackNative>, work: WeakRef<ActorWork>): PreparedScriptParticipant {
    let retired = false
    const call = (name: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      if (retired) {
        check(name === 'discard', 'Native actor receipt was already retired')
        return
      }
      const self = apply(nativeDeref, owner, []) as AuthorityOriginalAttackNative | undefined,
        w = apply(nativeDeref, work, []) as ActorWork | undefined
      if (name === 'discard' && (!self || !w)) {
        retired = true
        return
      }
      check(self && w, 'Native actor receipt owner or work expired')
      self._p_actorReceipt(w, name)
      if (name === 'publish' || name === 'discard') retired = true
    }
    return freeze({
      rollbackBarrier: true,
      preflightApply: () => call('preflightApply'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      publish: () => call('publish'),
      discard: () => call('discard'),
    })
  }
  assertCanDispose(): void {
    check(
      !this._p_restore &&
        !this._p_restoreReservation &&
        !this._p_restoreTransitioning &&
        this._p_active >= 0 &&
        !this._p_pending &&
        (this._p_active > 0 || apply(planningSize, this._p_planningCaps, []) === 0),
      'finish or discard the reversible Native actor/read receipts before disposal',
    )
  }
  dispose() {
    return _disposeImpl(this)
  }
}
export type NativeRestoreOperation =
  'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'rollbackComplete' | 'publish' | 'discard'
export const nativeBindings = AuthorityOriginalAttackNative.prototype.readBindings,
  nativeState = AuthorityOriginalAttackNative.prototype.readActorState,
  nativePeek = AuthorityOriginalAttackNative.prototype.peekActorState,
  nativeRequest = AuthorityOriginalAttackNative.prototype.request,
  nativeExecute = AuthorityOriginalAttackNative.prototype.execute,
  nativeFinalize = AuthorityOriginalAttackNative.prototype.prepareFinalizedWorld,
  nativeCanDispose = AuthorityOriginalAttackNative.prototype.assertCanDispose,
  nativeDispose = AuthorityOriginalAttackNative.prototype.dispose
export const nativeRestore = AuthorityOriginalAttackNative.prototype.prepareRestoreBinding,
  nativeRestorePose = AuthorityOriginalAttackNative.prototype.restorePhysicalPose
export function prepareAuthorityOriginalAttackNativeRestore(
  owner: AuthorityOriginalAttackNative,
  ...args: Parameters<AuthorityOriginalAttackNative['prepareRestoreBinding']>
): PreparedAuthorityOriginalSourceBinding {
  return apply(nativeRestore, owner, args)
}
export function readAuthorityOriginalAttackNativeRestorePhysicalPose(
  owner: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): AuthorityOriginalAttackNativeActorState | null {
  return apply(nativeRestorePose, owner, [world, actor])
}
export function readAuthorityOriginalAttackNativeBindings(
  owner: AuthorityOriginalAttackNative,
): AuthorityOriginalAttackNativeBindings {
  return apply(nativeBindings, owner, [])
}
export const nativePortalHistory = AuthorityOriginalAttackNative.prototype.portalDecisionHistory
export function readAuthorityOriginalNativePortalDecisions(
  owner: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
): readonly OriginalNativePortalDecision[] {
  return apply(nativePortalHistory, owner, [world])
}
export function readAuthorityOriginalAttackNativeActorState(
  owner: AuthorityOriginalAttackNative,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeActorState {
  return apply(nativeState, owner, [actor, draft])
}
export function requestAuthorityOriginalAttackNative(
  owner: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackRequest,
  draft: ScriptTransactionDraft,
): number {
  return apply(nativeRequest, owner, [token, draft])
}
export function executeAuthorityOriginalAttackNative(
  owner: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  name: AuthorityOriginalAttackPort,
  draft: ScriptTransactionDraft,
): number | void {
  return apply(nativeExecute, owner, [token, name, draft])
}
export function prepareAuthorityOriginalAttackNativeFinalizedWorld(
  owner: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): PreparedScriptParticipant | undefined {
  return apply(nativeFinalize, owner, [draft])
}
export function assertAuthorityOriginalAttackNativeCanDispose(owner: AuthorityOriginalAttackNative): void {
  apply(nativeCanDispose, owner, [])
}
export function disposeAuthorityOriginalAttackNative(owner: AuthorityOriginalAttackNative): void {
  apply(nativeDispose, owner, [])
}

export function peekAuthorityOriginalAttackNativeActorState(
  owner: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeActorState {
  return apply(nativePeek, owner, [world, actor, draft])
}

export const nativeMutation = AuthorityOriginalAttackNative.prototype.currentMutation
/** Only the actual in-progress private writer owns this immutable transition.
 * It expires before the writer returns; returned DATA is never a setter grant. */
export function readAuthorityOriginalAttackNativeCurrentMutation(
  owner: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeMutation {
  return apply(nativeMutation, owner, [world, token, draft])
}

export const nativeRecipientStatus = AuthorityOriginalAttackNative.prototype.stageRecipientStatus,
  nativeRecipientStatusMutation = AuthorityOriginalAttackNative.prototype.recipientStatusMutation
export function stageAuthorityOriginalNpcRecipientStatus(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  apply(nativeRecipientStatus, native, [world, draft])
}
export function readAuthorityOriginalNpcRecipientStatusMutation(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeMutation {
  return apply(nativeRecipientStatusMutation, native, [world, draft])
}

export type PlanningArtworkRoutes = Pick<
  typeof import('./AuthorityOriginalCurrentAid'),
  | 'captureAuthorityOriginalCurrentAidAttackPlanningState'
  | 'assertAuthorityOriginalCurrentAidAttackPlanningState'
  | 'assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo'
>
export let artworkRoutes: Readonly<PlanningArtworkRoutes> | undefined
export function planningArtworkRoutes(): Readonly<PlanningArtworkRoutes> {
  if (!artworkRoutes) {
    const m = require('./AuthorityOriginalCurrentAid') as typeof import('./AuthorityOriginalCurrentAid')
    artworkRoutes = freeze({
      captureAuthorityOriginalCurrentAidAttackPlanningState: m.captureAuthorityOriginalCurrentAidAttackPlanningState,
      assertAuthorityOriginalCurrentAidAttackPlanningState: m.assertAuthorityOriginalCurrentAidAttackPlanningState,
      assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo:
        m.assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo,
    })
  }
  return artworkRoutes
}
export const nativePlanningState = AuthorityOriginalAttackNative.prototype.planningActorState,
  nativePlanningStateAssert = AuthorityOriginalAttackNative.prototype.assertPlanningActorState
export function readAuthorityOriginalAttackNativePlanningActorState(
  owner: AuthorityOriginalAttackNative,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeActorState {
  return apply(nativePlanningState, owner, [cap, draft])
}
export function assertAuthorityOriginalAttackNativePlanningActorState(
  owner: AuthorityOriginalAttackNative,
  cap: AuthorityOriginalAttackPlanningCapture,
  state: AuthorityOriginalAttackNativeActorState,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  apply(nativePlanningStateAssert, owner, [cap, state, draft, phase])
}
export const nativePlanningActive = AuthorityOriginalAttackNative.prototype.activePlanning,
  nativePlanningAssert = AuthorityOriginalAttackNative.prototype.assertPlanningData,
  nativePlanningActor = AuthorityOriginalAttackNative.prototype.planningActorTerms,
  nativePlanningEquipment = AuthorityOriginalAttackNative.prototype.planningEquipmentTerms,
  nativePlanningDiagnostics = AuthorityOriginalAttackNative.prototype.planningDiagnostics
export function readAuthorityOriginalAttackNativeActivePlanning(
  owner: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackPlanningCapture {
  return apply(nativePlanningActive, owner, [draft])
}
export function assertAuthorityOriginalAttackNativePlanningData(
  owner: AuthorityOriginalAttackNative,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  apply(nativePlanningAssert, owner, [cap, draft, phase])
}
export function readAuthorityOriginalAttackNativePlanningActorTerms(
  owner: AuthorityOriginalAttackNative,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackNative['planningActorTerms']> {
  return apply(nativePlanningActor, owner, [cap, draft])
}
export const nativePlanningMovementTerms = AuthorityOriginalAttackNative.prototype.planningMovementTerms
export function readAuthorityOriginalAttackNativePlanningMovementTerms(
  owner: AuthorityOriginalAttackNative,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackNative['planningMovementTerms']> {
  return apply(nativePlanningMovementTerms, owner, [cap, draft])
}
export const nativePlanningEquipmentSet = AuthorityOriginalAttackNative.prototype.planningEquipmentSetTerms
export function readAuthorityOriginalAttackNativePlanningEquipmentSetTerms(
  owner: AuthorityOriginalAttackNative,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackNative['planningEquipmentSetTerms']> {
  return apply(nativePlanningEquipmentSet, owner, [cap, draft])
}
export function readAuthorityOriginalAttackNativePlanningEquipmentTerms(
  owner: AuthorityOriginalAttackNative,
  cap: AuthorityOriginalAttackPlanningCapture,
  slot: AuthorityOriginalSourceAttackWornSlot,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackNative['planningEquipmentTerms']> {
  return apply(nativePlanningEquipment, owner, [cap, slot, draft])
}
export function readAuthorityOriginalAttackNativePlanningDiagnostics(
  owner: AuthorityOriginalAttackNative,
): ReturnType<AuthorityOriginalAttackNative['planningDiagnostics']> {
  return apply(nativePlanningDiagnostics, owner, [])
}

export let plannerCapture:
  | typeof import('./AuthorityOriginalAttackPlannerInputs')['captureAuthorityOriginalAttackPlannerInputs']
  | undefined
export function planningInputCapture(): NonNullable<typeof plannerCapture> {
  plannerCapture ??= (
    require('./AuthorityOriginalAttackPlannerInputs') as typeof import('./AuthorityOriginalAttackPlannerInputs')
  ).captureAuthorityOriginalAttackPlannerInputs
  return plannerCapture
}

export const nativeWorldServices = AuthorityOriginalAttackNative.prototype.planningWorldServices
export function readAuthorityOriginalAttackNativePlanningWorldServices(
  owner: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackNative['planningWorldServices']> {
  return apply(nativeWorldServices, owner, [capture, draft])
}

export const nativeAssertWorldServices = AuthorityOriginalAttackNative.prototype.assertPlanningWorldServices
export function assertAuthorityOriginalAttackNativePlanningWorldServices(
  owner: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  apply(nativeAssertWorldServices, owner, [capture, draft, phase])
}

export const nativeGroundPhase = AuthorityOriginalAttackNative.prototype.planningGroundPhase
export function readAuthorityOriginalAttackNativePlanningGroundPhase(
  owner: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  state: AuthorityOriginalAttackNativeActorState,
): 'pre-motion' | 'outer-undo' {
  return apply(nativeGroundPhase, owner, [capture, draft, state])
}

export const nativeSceneryPolicy = AuthorityOriginalAttackNative.prototype.assertPlanningSceneryGoalPolicy
export function assertAuthorityOriginalAttackNativePlanningSceneryGoalPolicy(
  owner: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  apply(nativeSceneryPolicy, owner, [capture, draft, phase])
}

export let nativeSceneImageFactory:
  | typeof import('./AuthorityOriginalNpcPlanningImage').captureAuthorityOriginalAttackPlanningImage
  | undefined
export function planningSceneImageFactory(): NonNullable<typeof nativeSceneImageFactory> {
  nativeSceneImageFactory ??= (
    require('./AuthorityOriginalNpcPlanningImage') as typeof import('./AuthorityOriginalNpcPlanningImage')
  ).captureAuthorityOriginalAttackPlanningImage
  return nativeSceneImageFactory
}
export const nativeWorldImage = AuthorityOriginalAttackNative.prototype.planningWorldImage
export function readAuthorityOriginalAttackNativePlanningWorldImage(
  owner: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPlanningReservation {
  return apply(nativeWorldImage, owner, [capture, draft])
}

export type NativeSceneryRoutes = Pick<
  typeof import('./AuthorityOriginalNpcPlanningImage'),
  | 'assertAuthorityOriginalAttackRayImage'
  | 'queryAuthorityOriginalAttackRayGround'
  | 'captureAuthorityOriginalAttackNextTilePlanningImage'
  | 'queryAuthorityOriginalAttackNextTileGround'
  | 'readAuthorityOriginalAttackRayFact'
  | 'assertAuthorityOriginalAttackSceneryImage'
  | 'queryAuthorityOriginalAttackSceneryGround'
  | 'readAuthorityOriginalAttackSceneryFact'
  | 'stepAuthorityOriginalAttackSceneryLocation'
  | 'captureAuthorityOriginalAttackSceneryPlanningImage'
  | 'captureAuthorityOriginalAttackMovementPlanningImage'
  | 'captureAuthorityOriginalAttackCollisionPlanningImage'
  | 'queryAuthorityOriginalAttackCollisionGround'
  | 'readAuthorityOriginalAttackCollisionFact'
  | 'readAuthorityOriginalAttackMovementLife'
  | 'readAuthorityOriginalAttackPortalPermission'
  | 'readAuthorityOriginalAttackPortalUse'
>
export let nativeSceneryRoutes: Readonly<NativeSceneryRoutes> | undefined
export function planningSceneryRoutes(): Readonly<NativeSceneryRoutes> {
  if (!nativeSceneryRoutes) {
    const m = require('./AuthorityOriginalNpcPlanningImage') as typeof import('./AuthorityOriginalNpcPlanningImage')
    nativeSceneryRoutes = freeze({
      assertAuthorityOriginalAttackRayImage: m.assertAuthorityOriginalAttackRayImage,
      queryAuthorityOriginalAttackRayGround: m.queryAuthorityOriginalAttackRayGround,
      captureAuthorityOriginalAttackNextTilePlanningImage: m.captureAuthorityOriginalAttackNextTilePlanningImage,
      queryAuthorityOriginalAttackNextTileGround: m.queryAuthorityOriginalAttackNextTileGround,
      readAuthorityOriginalAttackRayFact: m.readAuthorityOriginalAttackRayFact,
      captureAuthorityOriginalAttackMovementPlanningImage: m.captureAuthorityOriginalAttackMovementPlanningImage,
      captureAuthorityOriginalAttackCollisionPlanningImage: m.captureAuthorityOriginalAttackCollisionPlanningImage,
      queryAuthorityOriginalAttackCollisionGround: m.queryAuthorityOriginalAttackCollisionGround,
      readAuthorityOriginalAttackCollisionFact: m.readAuthorityOriginalAttackCollisionFact,
      readAuthorityOriginalAttackMovementLife: m.readAuthorityOriginalAttackMovementLife,
      readAuthorityOriginalAttackPortalPermission: m.readAuthorityOriginalAttackPortalPermission,
      readAuthorityOriginalAttackPortalUse: m.readAuthorityOriginalAttackPortalUse,
      captureAuthorityOriginalAttackSceneryPlanningImage: m.captureAuthorityOriginalAttackSceneryPlanningImage,
      assertAuthorityOriginalAttackSceneryImage: m.assertAuthorityOriginalAttackSceneryImage,
      queryAuthorityOriginalAttackSceneryGround: m.queryAuthorityOriginalAttackSceneryGround,
      readAuthorityOriginalAttackSceneryFact: m.readAuthorityOriginalAttackSceneryFact,
      stepAuthorityOriginalAttackSceneryLocation: m.stepAuthorityOriginalAttackSceneryLocation,
    })
  }
  return nativeSceneryRoutes
}

export const nativeFramePresentationClaim = AuthorityOriginalAttackNative.prototype.framePresentationClaim
export function readAuthorityOriginalAttackNativeFramePresentationClaim(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeActorState {
  return apply(nativeFramePresentationClaim, native, [world, token, draft])
}

export const nativeCrossingClaim = AuthorityOriginalAttackNative.prototype.crossingClaim,
  nativeCrossingPlanningClaim = AuthorityOriginalAttackNative.prototype.crossingPlanningClaim
export function readAuthorityOriginalAttackNativeCrossingClaim(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
  phase: 'check' | 'refresh',
): AuthorityOriginalAttackNativeCrossingClaim {
  return apply(nativeCrossingClaim, native, [world, token, draft, phase])
}
export function readAuthorityOriginalAttackNativeCrossingPlanningClaim(
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'check' | 'refresh' = 'check',
): AuthorityOriginalAttackNativeCrossingClaim {
  return apply(nativeCrossingPlanningClaim, native, [capture, draft, phase])
}

export const nativeReleaseReading = AuthorityOriginalAttackNative.prototype.releaseReading
export function readAuthorityOriginalAttackNativeReleaseReading(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): object | null {
  return apply(nativeReleaseReading, native, [world, draft])
}

export const nativeFinalizedReleaseReading = AuthorityOriginalAttackNative.prototype.finalizedReleaseReading
export function readAuthorityOriginalAttackNativeFinalizedRelease(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): object {
  return apply(nativeFinalizedReleaseReading, native, [world, draft])
}

export const nativeProjectileGroundRewind = AuthorityOriginalAttackNative.prototype.bindProjectileGroundRewind
export function bindAuthorityOriginalAttackNativeProjectileGroundRewind(
  native: AuthorityOriginalAttackNative,
  ...args: Parameters<AuthorityOriginalAttackNative['bindProjectileGroundRewind']>
): void {
  apply(nativeProjectileGroundRewind, native, args)
}

export const nativeProjectileStartRecipient = AuthorityOriginalAttackNative.prototype.projectileStartRecipient
export function readAuthorityOriginalAttackNativeProjectileRecipient(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  request: Readonly<OriginalProjectileStart>,
  draft: ScriptTransactionDraft,
): AuthorityEntity {
  return apply(nativeProjectileStartRecipient, native, [world, token, request, draft])
}

export const nativeRunningFatigueClaim = AuthorityOriginalAttackNative.prototype.runningFatigueClaim
export function readAuthorityOriginalAttackNativeRunningFatigueClaim(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackNative['runningFatigueClaim']> {
  return apply(nativeRunningFatigueClaim, native, [world, token, draft])
}
export const nativeReleaseNotificationClaim = AuthorityOriginalAttackNative.prototype.releaseNotificationClaim
export function readAuthorityOriginalNativeReleaseNotification(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackNative['releaseNotificationClaim']> {
  return apply(nativeReleaseNotificationClaim, native, [world, token, draft])
}
export const nativeMeleeOperationClaim = AuthorityOriginalAttackNative.prototype.meleeOperationClaim
export function readAuthorityOriginalNativeMeleeOperation(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackNative['meleeOperationClaim']> {
  return apply(nativeMeleeOperationClaim, native, [world, token, draft])
}
export const nativeMeleeCritical = AuthorityOriginalAttackNative.prototype.resolveMeleeCritical,
  nativeMeleeField = AuthorityOriginalAttackNative.prototype.meleeField
export function resolveAuthorityOriginalNativeMeleeCritical(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  return apply(nativeMeleeCritical, native, [world, token, draft])
}
export function readAuthorityOriginalNativeMeleeField(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
  actor: AuthorityEntity,
  field: number,
): number {
  return apply(nativeMeleeField, native, [world, token, draft, actor, field])
}
export const nativeReleaseDiagnostic = AuthorityOriginalAttackNative.prototype.lastReleaseDiagnostic
export function readAuthorityOriginalNativeAttackDiagnostic(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): ReturnType<AuthorityOriginalAttackNative['lastReleaseDiagnostic']> {
  return apply(nativeReleaseDiagnostic, native, [world, actor])
}

export const nativePlanningOrigin = AuthorityOriginalAttackNative.prototype.planningOrigin
export function readAuthorityOriginalAttackNativePlanningOrigin(
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): 'callback' | 'request' {
  return apply(nativePlanningOrigin, native, [capture, draft])
}

export const nativeRequestGroundRewind = AuthorityOriginalAttackNative.prototype.bindRequestPlanningGroundRewind
export const nativePcDeathGroundRewind = AuthorityOriginalAttackNative.prototype.bindPcDeathPlanningGroundRewind
export function bindAuthorityOriginalPcDeathPlanningGroundRewind(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  apply(nativePcDeathGroundRewind, native, [world, draft])
}
export function bindAuthorityOriginalAttackRequestPlanningGroundRewind(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  apply(nativeRequestGroundRewind, native, [world, draft])
}

export const nativeRecipientCombatStage = AuthorityOriginalAttackNative.prototype.stageRecipientCombat,
  nativeRecipientCombatRead = AuthorityOriginalAttackNative.prototype.recipientCombatMutation
export function stageAuthorityOriginalNpcRecipientCombat(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  apply(nativeRecipientCombatStage, native, [world, draft])
}
export function readAuthorityOriginalNpcRecipientCombatMutation(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeMutation {
  return apply(nativeRecipientCombatRead, native, [world, draft])
}

export const nativeFleeResetStage = AuthorityOriginalAttackNative.prototype.stageFleeReset
export function stageAuthorityOriginalNativeFleeReset(
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  apply(nativeFleeResetStage, native, [world, token, draft])
}

export const nativePortalUsePlanning = AuthorityOriginalAttackNative.prototype.assertPortalUsePlanning
export function assertAuthorityOriginalAttackPortalUsePlanning(
  owner: AuthorityOriginalAttackNative,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  portal: AuthorityEntity,
): void {
  apply(nativePortalUsePlanning, owner, [cap, draft, portal])
}

export const nativePcPlanningPeerAssert = AuthorityOriginalAttackNative.prototype.assertPcPlanningPeer
export function assertAuthorityOriginalPcPlanningPeer(
  owner: AuthorityOriginalAttackNative,
  ...args: Parameters<AuthorityOriginalAttackNative['assertPcPlanningPeer']>
): void {
  apply(nativePcPlanningPeerAssert, owner, args)
}
