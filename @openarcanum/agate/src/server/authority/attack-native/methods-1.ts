import { readAuthorityOriginalNativePortalOperands } from '../AuthorityOriginalSpellWorld'
import { notifyAuthorityOriginalNativeAttack } from '../AuthorityOriginalSpellWorld'
import {
  invokeAuthorityOriginalNativeMeleeEvent,
  applyAuthorityOriginalNativeMeleeDamage,
  renderAuthorityOriginalNativeMeleeHit,
} from '../AuthorityOriginalSpellWorld'
import { rollOriginalWeaponDamage } from '../../combat/OriginalRangedAttack'
import { originalWeaponDamageRange } from '../../combat/OriginalWeaponDamage'
import { readAuthorityResourceSourceNpcDamageBonus } from '../AuthorityResources'
import { originalHitEffects } from '../../combat/OriginalHitEffects'
import { setOriginalUseObjectRange, copyOriginalUseObjectTarget } from '../OriginalUseObject'
import { sourceNpcPortalApproachCount } from '../SourceNpcPortalApproach'
import { queueAuthorityOriginalSourcePortal } from '../AuthorityOriginalSpellWorld'
import { stageAuthorityOriginalNativeRunningFatigue } from '../AuthorityOriginalSpellWorld'
import {
  readAuthorityNpcRecipientCleanupPolicy,
  readAuthorityNpcRecipientCleanupMotionContent,
  resetAuthorityOriginalNativeFleeMode,
  readAuthorityOriginalNativeFleeResetWordClaim,
} from '../AuthorityOriginalSpellWorld'
import {
  isAuthorityOriginalRecipientFleeCleanup,
  readAuthorityOriginalAttackPayloadPlanningRollbackPhase,
} from '../AuthorityOriginalAttackPayload'
import { readAuthorityResourceOriginalNpcFatigueState } from '../AuthorityResources'
import {
  requestOriginalNativeMove,
  prepareOriginalNativeRunTo,
  completeOriginalNativeRunTo,
} from '../OriginalNativeMoveRequest'
import { stepOriginalActorRotation, cleanupOriginalActorRotation } from '../OriginalActorRotation'
import {
  reserveAuthorityOriginalAttackProjectilePresentation,
  stageAuthorityOriginalAttackProjectileArt,
} from '../AuthorityOriginalSpellWorld'
import { refreshOriginalPointObjectColor, originalObjectBrightness24 } from '../OriginalObjectColor'
import { originalWeaponRange } from '../../combat/OriginalWeaponRange'
import { maintainOriginalNpcDefenderEquipment } from '../OriginalNpcDefenderEquipment'
import { readAuthorityOriginalNativeActorEquipmentBindings } from '../AuthorityOriginalSpellWorld'
import { readAuthorityAmmoOwnerIdentity } from '../AuthorityAmmo'
import {
  originalCritterSightDistance,
  originalCritterHearingDistance,
  originalCritterFacesDirection,
  type OriginalCritterPerceptionHost,
} from '../../combat/OriginalCritterPerception'
import { readAuthorityOriginalSourceAttackPerceptionRay } from '../AuthorityOriginalSpellWorld'
import {
  processOriginalRangedReleaseWithImpact,
  type OriginalRangedReleaseHost,
  type OriginalProjectileStart,
} from '../../combat/OriginalRangedAttack'
import {
  assertAuthorityProjectileBirthOwner,
  createAuthorityProjectileBirth,
  stageAuthorityProjectileCombatWord,
  stageAuthorityProjectileWeapon,
  prepareAuthorityProjectileCurrentArt,
  readAuthorityPendingProjectile,
} from '../AuthorityProjectileBirths'
import {
  originalRangedProcessingAllowed,
  originalDefaultRangedSceneryAid,
  startOriginalCombatProjectile,
} from '../../combat/OriginalProjectileLifecycle'
import { originalProjectileTrajectoryDirection } from '../../combat/OriginalProjectileTrajectory'
import { orientOriginalProjectileArt } from '../../combat/OriginalProjectileArt'
import {
  originalItemAdjustedMagicValue,
  originalCritterArmorClass,
  originalNpcArmorClassStat,
} from '../../combat/OriginalArmorClass'
import { originalTalkDistance } from '../../dialogue/OriginalDialogueRange'
import { readAuthorityOriginalPcArmorClass, type OriginalPcArmorClassReading } from '../AuthorityOriginalPcArmorClass'
import { startOriginalAttackWeaponEyeCandy } from '../../combat/OriginalAttackWeaponEffects'
import { readOriginalWeaponEyeCandyEntry, readOriginalWeaponProjectileSpeed } from '../OriginalWeaponEyeCandyContent'
// SPDX-License-Identifier: GPL-3.0-or-later
import { requestOriginalFidget } from '../../combat/OriginalFidget'
import {
  beginOriginalFidgetAnimation,
  updateOriginalFidgetAnimation,
  continueOriginalFidgetAnimation,
} from '../../combat/OriginalFidgetAnimation'
import { continueOriginalActorAfterInterrupt } from '../../combat/OriginalActorPostInterrupt'
import {
  originalCritterCanAct,
  originalCritterIsDead,
  originalCritterIsUnconscious,
  originalCritterHasInvertedVision,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  enterOriginalCombatMode,
  readOriginalCombatMode,
  originalItemCombatWeapon,
  withOriginalCombatShield,
  type OriginalCombatModeHost,
} from '../../combat/OriginalCombatMode'
import { originalAttackFaceTarget, originalAttackFaceFleeTarget } from '../../combat/OriginalAttackFaceTarget'
import {
  originalAttackStopFlee,
  refreshOriginalNpcFleeAi,
  type OriginalNpcFleeRefreshHost,
} from '../../combat/OriginalNpcFleeStop'
import { readOriginalNpcThreatMode } from '../../combat/OriginalNpcImpactReaction'
import { interruptOriginalActorGoalsOfType, decideOriginalActorGoalInterrupt } from '../OriginalActorGoalSlots'
import {
  originalCurrentAidWeapon,
  originalCurrentAidAnimation,
  originalCurrentAidSize,
  originalCurrentAidRotation,
  originalCurrentAidAnimationChange,
  withOriginalCritterAidRotation,
} from '../../../shared/entity/OriginalCurrentAid'
import type { AuthorityOriginalNpcPlanningReservation } from '../AuthorityOriginalNpcPlanningImage'
import {
  assertAuthorityOriginalProjectilePlanningRegistration,
  type AuthorityOriginalProjectileRegistration,
  type AuthorityOriginalAttackPlanningServices,
} from '../AuthorityOriginalSpellWorld'
import { types } from 'node:util'
import { originalAttackFleePath } from '../../combat/OriginalAttackFleePath'
import { originalCurrentWeaponHitPoints, originalMaximumWeaponHitPoints } from '../../combat/OriginalWeaponCondition'
import {
  resolveOriginalCriticalHitEffects,
  resolveOriginalCriticalMiss,
  originalConstitutionSavingThrow,
  type OriginalCriticalEffectsHost,
} from '../../combat/OriginalCriticalEffects'
import {
  readAuthorityOriginalNativeSoundPolicy,
  stageAuthorityOriginalNativePcDodge,
} from '../AuthorityOriginalSpellWorld'
import ScriptEngine, { assertScriptFinalizingDraft } from '../../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft, PreparedScriptParticipant } from '../../../shared/scripting/ScriptApi'
import type { AuthorityEntity, ItemEntity } from '../AuthorityTypes'
import type Entity from '../../../shared/entity/Entity'
import {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
} from '../../../shared/entity/Manager'
import type AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import type { AuthorityOriginalCurrentAidAttackPlanningState } from '../AuthorityOriginalCurrentAid'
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
} from '../AuthorityOriginalSpellWorld'
import AuthorityRuntimeReferences, {
  reserveAuthorityPendingProjectileReference,
  readAuthorityPendingProjectileReference,
  readAuthorityRuntimeReferenceCandidateSelectedMember,
  type PreparedRuntimeReferences,
} from '../AuthorityRuntimeReferences'
import { readAuthorityOriginalSourceAttackRestoreOwners } from '../AuthorityOriginalSpellWorld'
import {
  readAuthorityOriginalSourceMoveAdmission,
  readAuthorityOriginalSourceAttackTargetPcLeader,
} from '../AuthorityOriginalSpellWorld'
import {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'
import type AuthorityOriginalSourceRestoreGeneration from '../AuthorityOriginalSourceRestore'
import { readAuthorityPartyPlacementPhysical, type PreparedPartyPlacement } from '../AuthorityPartyPlacement'
import { readOriginalNativeCombatCheckpoint } from '../OriginalNativeCombatCheckpoint'
import AuthorityResources, {
  readAuthorityResourceActor,
  readAuthorityResourceSourceNpcStrength,
  readAuthorityResourceSourceNpcMotionTerms,
  readAuthorityResourceSourceNpcPerception,
  readAuthorityResourceSourceNpcConstitution,
  readAuthorityResourceSourcePcConstitution,
} from '../AuthorityResources'
import AuthoritySourceGroundOrder, { type PreparedSourceGroundOrder } from '../AuthoritySourceGroundOrder'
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
} from '../AuthorityOriginalSourceAttackInputs'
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
} from '../AuthorityOriginalAttackPayload'
import {
  originalAttackNextTileInterrupt,
  originalAttackSlot400Interrupt,
  type OriginalAttackNextTileHost,
} from '../../combat/OriginalAttackNextTile'
import {
  originalAttackUpdateMove,
  originalAttackCleanupMovement,
  originalAttackReachedCenter,
  originalAttackContinueMovement,
  originalAttackNextCritterFrame,
  type OriginalAttackMoveUpdateHost,
} from '../../combat/OriginalAttackMoveUpdate'
import { originalAttackBeginMove, type OriginalAttackMoveBeginHost } from '../../combat/OriginalAttackMoveBegin'
import { originalAttackSelectMoveAnimation, originalAttackMoveFrameInterval } from '../../combat/OriginalAttackMoveTiming'
import { originalEffectiveCritterSpeed } from '../../../shared/character/OriginalCritterSpeed'
import { foldOriginalResourceEffects } from '../../../shared/character/OriginalCritterResources'
import {
  originalSpellLocationInDirection,
  originalSpellLocationXY,
  originalSpellLocationAt,
  originalSpellRotationBetween,
} from '../OriginalSpellGeometry'
import {
  withAuthorityRawPlanningExecutionIdentities,
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import {
  assertOriginalSourceAttackMotionContentPlanningMetadata,
  readBoundOriginalSourceAttackMotionClip,
  validateBoundOriginalSourceAttackMotionArt,
  type OriginalSourceAttackMotionContent,
} from '../OriginalSourceAttackMotionContent'
import { lookupOriginalActorSound } from '../OriginalActorSound'
import { originalInventoryItemWeight } from '../../trade/OriginalInventoryGrid'
import {
  readOriginalRouteTerrainBlocked,
  readOriginalRouteTerrainSoundType,
  readOriginalRouteTerrainSlippery,
} from '../OriginalItemBirthTerrain'
import {
  originalActorCollisionFlags,
  originalActorCollisionBlocked,
  originalActorCollisionTraversal,
  originalActorCollisionPortalBlocker,
  type OriginalActorCollisionHost,
} from '../OriginalActorCollision'
import { queryOriginalActorScenery, originalActorSceneryArtRotation } from '../OriginalActorScenery'
import { originalAttackCleanup } from '../../combat/OriginalAttackCleanup'
import {
  selectOriginalAttackAid,
  prepareOriginalAttackGoalRequest,
  completeOriginalAttackGoalRequest,
  type OriginalAttackCallbacksHost,
} from '../../combat/OriginalAttackCallbacks'
import { canContinueOriginalAttack } from '../../combat/OriginalAttackContinuation'
import {
  originalAttackAtTargetLocation,
  originalAttackNearTarget,
  originalAttackApproachSound,
  originalAttackUsesRangedWeapon,
} from '../../combat/OriginalAttackApproach'
import { originalAttackNearCollision } from '../../combat/OriginalAttackNearCollision'
import {
  admitOriginalAttackRange,
  beginOriginalAttackAnimation,
  updateOriginalAttackAnimation,
  notifyOriginalAttackEquipment,
  type OriginalAttackBeginHost,
  type OriginalAttackUpdateHost,
} from '../../combat/OriginalAttackAnimation'
import { originalAttackCostFromWeaponSpeed } from '../../combat/OriginalAttackCost'
import {
  originalAttackPlanApproach,
  originalAttackUpdateApproachTarget,
  type OriginalAttackPathData,
} from '../../combat/OriginalAttackPath'
import { originalMoveNearObjectPath, originalMoveTarget } from '../../combat/OriginalMoveNearPath'
import { prepareOriginalActorPath } from '../../combat/OriginalActorPathParameters'
import { originalAttackProbePath, originalAttackLocationPath } from '../../combat/OriginalAttackProbePath'
import { initializeOriginalAttackPath } from '../../combat/OriginalAttackPathInitialization'
import { originalSocialActor, originalSocialInt, assertOriginalSocialCatalog } from '../../dialogue/OriginalSocialCatalog'
import type { AuthorityOriginalAttackPlannerReservation } from '../AuthorityOriginalAttackPlannerInputs'
import {
  originalAttackTargetAlive,
  originalAttackFinish,
  originalAttackContinuation,
  originalAttackIsRanged,
  originalAttackAutoRepeat,
} from '../../combat/OriginalAttackCallbacks'
import { selectOriginalActorAnimation } from '../../combat/OriginalActorAnimationSelection'
import AuthorityAmmo from '../AuthorityAmmo'
import { releaseOriginalAttackFromFrame } from '../../combat/OriginalAttackRelease'
import { resolveOriginalAttack, type OriginalAttackResolutionHost } from '../../combat/OriginalAttackResolution'
import {
  readAuthorityResourceSourceCombatSkillTerms,
  readAuthorityResourceSourceSpecialFold,
} from '../AuthorityResources'
import {
  originalSourceCombatSkillFacts,
  originalNpcCombatSkillChance,
  readOriginalCombatSkillId,
  originalSourceBackstabLevel,
} from '../../combat/OriginalSourceCombatSkill'
import { qualifiesOriginalBackstab } from '../../combat/OriginalAttackBackstab'
import { processOriginalMeleeAttack } from '../../combat/OriginalMeleeAttack'
import { originalImpactSound } from '../../combat/OriginalImpactSound'
import {
  performOriginalCombatSkill,
  type OriginalCombatSkillHost,
  type OriginalCombatSkillContext,
} from '../../combat/OriginalCombatSkill'
import { readAuthorityResourceSourceAptitudeTerms } from '../AuthorityResources'
import { evaluateOriginalSourceAptitude } from '../../combat/OriginalSourceAptitude'
import { readOriginalRouteTerrainAptitudeAdjustment } from '../OriginalItemBirthTerrain'
import {
  originalAttackWeaponSkill,
  originalAttackReleaseSound,
  originalAttackAmmoType,
  originalAttackItemFailureChance,
  originalAttackInterferenceChance,
  type OriginalAttackItemHost,
} from '../../combat/OriginalAttackItem'
import { initializeOriginalCombatContext, type OriginalCombatContextHost } from '../../combat/OriginalAttackAnimation'
import type { OriginalCombatContext, OriginalCombatObjectId } from '../../combat/OriginalCombatContext'
import { readOriginalAttackReleaseScope, readOriginalAttackGoalTable } from '../OriginalAttackGoalRun'
import AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'
import {
  NativeWeakRef,
  apply,
  assertDraft,
  check,
  defineTerm,
  fail,
  freeze,
  groundRevision,
  groundRows,
  i32,
  nativeDeref,
  nativeMeleeOperationClaim,
  nativePlanning,
  nativePlanningActive,
  nativePlanningAssert,
  nativePlanningStateAssert,
  nativeWorldImage,
  nativeWorldServices,
  planningAdd,
  planningArtworkRoutes,
  planningDelete,
  planningGet,
  planningInputCapture,
  planningRemove,
  planningSceneImageFactory,
  planningSceneryRoutes,
  planningSet,
  planningSize,
  referenceHandle,
  referenceResolve,
  word,
  type ActiveMutation,
  type ActorWork,
  type ActorWrite,
  type AuthorityOriginalAttackNativeActorState,
  type AuthorityOriginalAttackNativeCrossingClaim,
  type AuthorityOriginalAttackNativeMutation,
  type AuthorityOriginalAttackPlanningCapture,
  type Invocation,
  type PlanningCapture,
} from '../AuthorityOriginalAttackNative'

export function _m_meleeOperationClaim(_self: AuthorityOriginalAttackNative, 
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
) {
  const active = _self._p_meleeOperation,
    o = _self._p_options,
    cursor = _self._p_planningCursor
  check(
    active &&
      o &&
      cursor &&
      o.world === world &&
      cursor.draft === draft &&
      active.token === token &&
      active.draft === draft &&
      _self._p_active > 0 &&
      _self._p_busy,
    'actual in-progress melee release operation required',
  )
  const read = readAuthorityOriginalAttackCallback(token, _self, world, draft)
  assertAuthorityOriginalAttackMutationCallback(token, _self, world, draft)
  check(
    read.port === 'release' &&
      read.context?.frame.goal === 19 &&
      read.context.state.currentState === 7 &&
      read.context.state.process?.phase === 'callback' &&
      read.actor === o.actor &&
      active.actor === o.actor &&
      read.target === active.originalTarget &&
      cursor.scope.actor() === o.actor &&
      cursor.scope.target() === active.originalTarget &&
      active.context.originalTargetId === active.originalTarget.sourcePath &&
      (active.target === active.originalTarget ||
        (active.criticalMiss && active.target === o.actor && (active.context.flags & 8) !== 0)) &&
      active.context.attackerId === o.actor.sourcePath &&
      active.context.targetId === active.target.sourcePath &&
      (active.operation === 'event' || (active.context.flags & 2) !== 0) &&
      (active.context.flags & 0x200) === 0,
    `melee release operation Source tuple changed: ${active.operation}, flags=${active.context.flags >>> 0}, damageFlags=${active.context.damageFlags >>> 0}, attacker=${active.context.attackerId}, target=${active.context.targetId}, selected=${active.target.sourcePath}`,
  )
  assertAuthorityOriginalSourceAttackNativeMetadata(world, _self)
  assertAuthorityOriginalSourceAttackInputMetadata(o.inputs, world)
  check(
    _self._p_meleeOperation === active && _self._p_planningCursor === cursor && _self._p_options === o,
    'melee release operation lifetime changed',
  )
  return active
}

export function _m_resolveMeleeCritical(_self: AuthorityOriginalAttackNative, 
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  const claim = apply(nativeMeleeOperationClaim, _self, [world, token, draft]) as ReturnType<
      AuthorityOriginalAttackNative['meleeOperationClaim']
    >,
    o = _self._p_options,
    resolver = _self._p_meleeCriticalResolver
  check(
    o &&
      claim.operation === 'damage' &&
      (claim.context.flags & 4) !== 0 &&
      ((claim.criticalMiss && claim.target === o.actor) ||
        (claim.target === o.player && claim.originalTarget === o.player)) &&
      resolver,
    'actual selected melee critical transformation required',
  )
  resolver()
  check(
    apply(nativeMeleeOperationClaim, _self, [world, token, draft]) === claim &&
      _self._p_meleeCriticalResolver === resolver,
    'self-hit critical transformation expired',
  )
}

export function _m_releaseNotificationClaim(_self: AuthorityOriginalAttackNative, 
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
) {
  const active = _self._p_releaseNotification,
    o = _self._p_options,
    cursor = _self._p_planningCursor
  check(
    active &&
      o &&
      cursor &&
      o.world === world &&
      cursor.draft === draft &&
      active.token === token &&
      active.draft === draft &&
      _self._p_active > 0 &&
      _self._p_busy,
    'actual in-progress release notification required',
  )
  const read = readAuthorityOriginalAttackCallback(token, _self, world, draft)
  assertAuthorityOriginalAttackMutationCallback(token, _self, world, draft)
  check(
    read.port === 'release' &&
      read.context?.frame.goal === 19 &&
      read.context.state.currentState === 7 &&
      read.context.state.process?.phase === 'callback' &&
      read.actor === o.actor &&
      active.actor === o.actor &&
      read.target === active.target &&
      cursor.scope.actor() === o.actor &&
      cursor.scope.target() === active.target &&
      active.context.attackerId === o.actor.sourcePath &&
      active.context.targetId === active.target.sourcePath,
    'release notification Source tuple changed',
  )
  assertAuthorityOriginalSourceAttackNativeMetadata(world, _self)
  assertAuthorityOriginalSourceAttackInputMetadata(o.inputs, world)
  check(
    _self._p_releaseNotification === active && _self._p_planningCursor === cursor && _self._p_options === o,
    'release notification lifetime changed',
  )
  return active
}

export function _m_projectileStartRecipient(_self: AuthorityOriginalAttackNative, 
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  request: Readonly<OriginalProjectileStart>,
  draft: ScriptTransactionDraft,
): AuthorityEntity {
  const active = _self._p_projectileStart,
    o = _self._p_options
  const cursor = _self._p_planningCursor
  check(
    active &&
      o &&
      cursor &&
      cursor.draft === draft &&
      o.world === world &&
      active.token === token &&
      active.draft === draft &&
      active.request === request &&
      _self._p_active > 0 &&
      _self._p_busy,
    'actual in-progress projectile startup required',
  )
  const read = readAuthorityOriginalAttackCallback(token, _self, world, draft)
  check(
    read.port === 'release' &&
      read.actor === o.actor &&
      read.target &&
      (read.target === o.player || read.target === cursor.scope.target()) &&
      active.context.targetId === active.target.sourcePath &&
      request.targetId === active.target.sourcePath &&
      request.sourceId === o.actor.sourcePath &&
      request.weaponId === active.context.weaponId,
    'projectile startup recipient changed',
  )
  // This is inside the real Source review. Its operation-time modifier
  // reads are retained until the enclosing transaction closes; recursively
  // entering the quiescent factory composition here is invalid. Join the
  // private identities and live Source ports instead. The enclosing #with
  // still performs its complete opening and independent closing reviews.
  assertAuthorityOriginalSourceAttackNativeMetadata(world, _self)
  assertAuthorityOriginalSourceAttackInputMetadata(o.inputs, world)
  check(
    cursor.scope.actor() === o.actor && cursor.scope.target() === read.target,
    'projectile startup Source tuple changed',
  )
  check(
    _self._p_projectileStart === active &&
      _self._p_options === o &&
      _self._p_planningCursor === cursor &&
      active.context.targetId === active.target.sourcePath,
    'projectile startup lifetime changed',
  )
  return active.target
}

export function _m__p_owners(_self: AuthorityOriginalAttackNative) {
  const o = _self.readBindings(),
    actual = readAuthorityOriginalSourceAttackNativeOwners(o.world, _self)
  for (const key of [
    'manager',
    'map',
    'player',
    'scripts',
    'resources',
    'references',
    'ownership',
    'catalog',
  ] as const)
    check(actual[key] === o[key], 'Source native world binding changed: ' + key)
  check(actual.realtime === true, 'native Source attack requires its actual realtime policy')
  assertAuthorityOriginalSourceAttackInputBindings(o.inputs, o.world)
  return actual
}

export function _m__p_candidate(_self: AuthorityOriginalAttackNative, draft?: ScriptTransactionDraft): AuthorityOriginalAttackNativeActorState {
  const o = _self._p_options,
    state = _self._p_state,
    w = _self._p_pending
  check(o && state, 'Source actor state unavailable')
  if (draft === undefined) return state
  check(
    !_self._p_restore && !_self._p_restoreReservation && !_self._p_restoreTransitioning,
    'Native actor is reserved for restore',
  )
  check(
    !w || (w.draft === draft && (w.phase === 'preparing' || w.phase === 'sealed')),
    'actor state belongs to another pending or installed receipt',
  )
  // The finalizing key is authenticated by the Engine's private host scope,
  // never by reviving a revoked public draft or accepting a phase DTO.
  let active = false
  try {
    apply(assertDraft, o.engine, [draft])
    active = true
  } catch {}
  if (!active) assertScriptFinalizingDraft(o.engine, draft)
  check(_self._p_options === o && _self._p_state === state && _self._p_pending === w, 'Source actor candidate prefix changed')
  return w ? w.after : state
}

export function _m_peekActorState(_self: AuthorityOriginalAttackNative, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeActorState {
  const o = _self._p_options
  check(o && world === o.world && actor === o.actor, 'foreign Native state metadata operands')
  const stamp = _self._p_allocation
  check(stamp, 'Native allocation metadata retired')
  assertManagerSpatialAllocation(o.manager, stamp, actor as unknown as Entity)
  const value = _self._p_candidate(draft)
  check(_self._p_options === o && _self._p_allocation === stamp, 'Native state metadata retired')
  return value
}

export function _m_assertPcPlanningPeer(_self: AuthorityOriginalAttackNative, 
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  state: AuthorityOriginalAttackNativeActorState,
): void {
  const o = _self._p_options,
    stamp = _self._p_allocation
  check(
    o &&
      stamp &&
      world === o.world &&
      parent === o.player &&
      state === _self._p_state &&
      !_self._p_pending &&
      !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning &&
      !_self._p_busy &&
      _self._p_active === 0,
    'quiescent actual PC planning peer required',
  )
  const owners = (
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  ).readAuthorityOriginalSourcePcPlanningOwners(world, parent)
  check(
    owners.peerNative === _self && owners.manager === o.manager && owners.references === o.references,
    'actual controlled PC/Native peer pair required',
  )
  assertManagerSpatialAllocation(o.manager, stamp, o.actor as unknown as Entity)
  check(
    _self._p_options === o && _self._p_allocation === stamp && _self._p_state === state && !_self._p_pending,
    'PC observed Native peer changed',
  )
}

export function _m_currentMutation(_self: AuthorityOriginalAttackNative, 
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeMutation {
  const o = _self._p_options,
    m = _self._p_mutation,
    w = _self._p_pending
  check(
    o &&
      m &&
      w &&
      world === o.world &&
      m.token === token &&
      m.draft === draft &&
      m.work === w &&
      apply(nativeDeref, w.options, []) === o &&
      w.phase === 'preparing' &&
      w.after === m.after &&
      _self._p_state === w.before &&
      _self._p_busy &&
      _self._p_active > 0,
    'actual selected private Native mutation required',
  )
  const stamp = _self._p_allocation
  check(stamp, 'Native mutation allocation retired')
  assertManagerSpatialAllocation(o.manager, stamp, o.actor as unknown as Entity)
  check(_self._p_options === o && _self._p_mutation === m && _self._p_pending === w, 'Native mutation metadata retired')
  return freeze({ field: m.field, before: m.before, after: m.after })
}

export function _m_stageRecipientStatus(_self: AuthorityOriginalAttackNative, world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
  const o = _self._p_options
  check(
    o &&
      o.world === world &&
      !_self._p_busy &&
      _self._p_active === 0 &&
      !_self._p_mutation &&
      !_self._p_recipientMutation &&
      !_self._p_recipientCombatMutation,
    'actual idle paired Native recipient required',
  )
  apply(assertDraft, o.engine, [draft])
  const routes = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  draft.guard(() => {
    const claim = routes.readAuthorityNpcRecipientNativeStatusClaim(world, _self, draft),
      before = _self._p_candidate(draft),
      next = word(claim.after)
    check(
      claim.actor === o.actor &&
        claim.before === before.critterFlags &&
        next !== before.critterFlags &&
        ((next ^ before.critterFlags) & ~0x4010) === 0 &&
        (next & 0x4010) !== 0x4010,
      'exact original recipient flee/surrender word required',
    )
    assertAuthorityOriginalSourceAttackInputMetadata(o.inputs, world)
    assertAuthorityOriginalSourceAttackNativeMetadata(world, _self)
    const w = _self._p_work(draft),
      after = freeze({ ...before, critterFlags: next, revision: w.before.revision + 1 }),
      mutation: AuthorityOriginalAttackNativeMutation = freeze({ field: 'critterFlags', before, after }),
      active = { world, draft, work: w, mutation }
    check(w.after === before && _self._p_options === o, 'Native recipient status prefix changed')
    w.after = after
    _self._p_recipientMutation = active
    try {
      routes.stageAuthorityNpcRecipientNativeStatusPresentation(world, _self, draft)
      const close = routes.readAuthorityNpcRecipientNativeStatusClaim(world, _self, draft)
      check(
        close.actor === claim.actor &&
          close.source === claim.source &&
          close.before === claim.before &&
          close.after === claim.after &&
          _self._p_recipientMutation === active &&
          _self._p_pending === w &&
          w.phase === 'preparing' &&
          w.after === after &&
          _self._p_state === w.before &&
          _self._p_options === o,
        'Native recipient status invocation changed',
      )
    } finally {
      _self._p_recipientMutation = null
    }
  })
}

export function _m_recipientStatusMutation(_self: AuthorityOriginalAttackNative, 
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeMutation {
  const o = _self._p_options,
    active = _self._p_recipientMutation,
    w = _self._p_pending
  check(
    o &&
      o.world === world &&
      active &&
      active.world === world &&
      active.draft === draft &&
      w &&
      active.work === w &&
      w.draft === draft &&
      w.phase === 'preparing' &&
      w.after === active.mutation.after &&
      _self._p_state === w.before &&
      !_self._p_busy &&
      _self._p_active === 0,
    'actual transient Native recipient status mutation required',
  )
  const stamp = _self._p_allocation
  check(stamp, 'Native recipient allocation retired')
  assertManagerSpatialAllocation(o.manager, stamp, o.actor as unknown as Entity)
  return active.mutation
}

export function _m_stageRecipientCombat(_self: AuthorityOriginalAttackNative, world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
  const o = _self._p_options
  check(
    o &&
      o.world === world &&
      !_self._p_busy &&
      _self._p_active === 0 &&
      !_self._p_mutation &&
      !_self._p_recipientMutation &&
      !_self._p_recipientCombatMutation,
    'actual idle Native combat recipient required',
  )
  apply(assertDraft, o.engine, [draft])
  const routes = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  draft.guard(() => {
    const claim = routes.readAuthorityNpcRecipientCombatClaim(world, _self, draft),
      before = _self._p_candidate(draft),
      field = claim.field,
      next = word(claim.after)
    check(
      claim.actor === o.actor &&
        claim.before === before[field] &&
        (field === 'critterFlags' || field === 'critterFlags2' || field === 'currentAid'),
      'exact Native recipient combat word required',
    )
    if (claim.operation === 'exit-bit')
      check(
        field === 'critterFlags' && next === (before.critterFlags & ~0x40000) >>> 0,
        'actual combat-exit bit clear required',
      )
    else if (claim.operation === 'unlock-target')
      check(
        field === 'critterFlags2' && next === (before.critterFlags2 & ~0x200000) >>> 0,
        'actual target-unlock bit clear required',
      )
    else
      check(
        (claim.operation === 'install-aid' && field === 'currentAid') ||
          (claim.operation === 'mode-flags' && field === 'critterFlags'),
        'known recipient combat operation required',
      )
    assertAuthorityOriginalSourceAttackInputMetadata(o.inputs, world)
    assertAuthorityOriginalSourceAttackNativeMetadata(world, _self)
    const w = _self._p_work(draft),
      after = freeze({ ...before, [field]: next, revision: w.before.revision + 1 }),
      mutation: AuthorityOriginalAttackNativeMutation = freeze({ field, before, after }),
      active = { world, draft, work: w, mutation }
    check(w.after === before && _self._p_options === o, 'Native recipient combat prefix changed')
    w.after = after
    _self._p_recipientCombatMutation = active
    try {
      routes.stageAuthorityNpcRecipientCombatPresentation(world, _self, draft)
      const close = routes.readAuthorityNpcRecipientCombatClaim(world, _self, draft)
      check(
        close.actor === claim.actor &&
          close.source === claim.source &&
          close.field === field &&
          close.operation === claim.operation &&
          close.before === claim.before &&
          close.after === claim.after &&
          _self._p_recipientCombatMutation === active &&
          _self._p_pending === w &&
          w.phase === 'preparing' &&
          w.after === after &&
          _self._p_state === w.before &&
          _self._p_options === o,
        'Native recipient combat invocation changed',
      )
    } finally {
      _self._p_recipientCombatMutation = null
    }
  })
}

export function _m_recipientCombatMutation(_self: AuthorityOriginalAttackNative, 
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeMutation {
  const o = _self._p_options,
    active = _self._p_recipientCombatMutation,
    w = _self._p_pending
  check(
    o &&
      o.world === world &&
      active &&
      active.world === world &&
      active.draft === draft &&
      w &&
      active.work === w &&
      w.draft === draft &&
      w.phase === 'preparing' &&
      w.after === active.mutation.after &&
      _self._p_state === w.before &&
      !_self._p_busy &&
      _self._p_active === 0 &&
      !_self._p_recipientMutation,
    'actual transient Native recipient combat mutation required',
  )
  const stamp = _self._p_allocation
  check(stamp, 'Native recipient combat allocation retired')
  assertManagerSpatialAllocation(o.manager, stamp, o.actor as unknown as Entity)
  return active.mutation
}

export function _m_readActorState(_self: AuthorityOriginalAttackNative, actor: AuthorityEntity, draft?: ScriptTransactionDraft): AuthorityOriginalAttackNativeActorState {
  const o = _self._p_options,
    before = _self._p_state,
    pending = _self._p_pending,
    after = pending?.after
  check(o && actor === o.actor && before, 'foreign Source actor word request')
  _self._p_owners()
  const value = _self._p_candidate(draft)
  assertAuthorityOriginalSourceAttackNativeMetadata(o.world, _self)
  check(
    _self._p_options === o && _self._p_state === before && _self._p_pending === pending && pending?.after === after,
    'Native state read changed during Source providers',
  )
  return value
}

export function _m_stageFleeReset(_self: AuthorityOriginalAttackNative, 
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  const o = _self._p_options
  check(
    o &&
      o.world === world &&
      _self._p_busy &&
      _self._p_active > 0 &&
      _self._p_planningCursor?.draft === draft &&
      !_self._p_mutation &&
      !_self._p_recipientMutation &&
      !_self._p_recipientCombatMutation,
    'actual active Native flee-reset callback required',
  )
  _self._p_owners()
  const claim = readAuthorityOriginalNativeFleeResetWordClaim(world, _self, token, draft),
    before = _self._p_candidate(draft)
  check(
    claim.actor === o.actor &&
      claim.before === before.critterFlags &&
      claim.after === (claim.before & 0xffffbfef) >>> 0,
    'actual original mode0 DA mutation required',
  )
  _self._p_stage(token, draft, 'critterFlags', claim.after)
  const close = readAuthorityOriginalNativeFleeResetWordClaim(world, _self, token, draft)
  check(
    close.actor === claim.actor &&
      close.before === claim.before &&
      close.after === claim.after &&
      _self._p_candidate(draft).critterFlags === claim.after,
    'Native flee-reset word changed during staging',
  )
}

export function _m__p_reviewWork(_self: AuthorityOriginalAttackNative, w: ActorWork, phase: ActorWork['phase'], applying = false): void {
  const o = _self._p_options
  check(
    o &&
      _self._p_pending === w &&
      apply(nativeDeref, w.options, []) === o &&
      w.phase === phase &&
      _self._p_state === (phase === 'applied' ? w.after : w.before),
    'Native actor reservation/state/phase changed',
  )
  if (applying) {
    assertAuthorityOriginalSourceAttackInputMetadata(o.inputs, o.world)
    assertAuthorityOriginalSourceAttackNativeMetadata(o.world, _self)
  }
  // Existing owned state can still undo during stop. This private pair has
  // no stopped/public-provider rule and cannot authorize a fresh operation.
  const aid = readAuthorityOriginalSourceAttackCurrentAidOwner(o.world)
  assertAuthorityOriginalAttackPresentationBindings(o.world, _self, aid, o.actor, o.references)
  check(
    _self._p_options === o &&
      _self._p_pending === w &&
      apply(nativeDeref, w.options, []) === o &&
      w.phase === phase &&
      _self._p_state === (phase === 'applied' ? w.after : w.before),
    'Native actor receipt changed during metadata close',
  )
}

export function _m__p_releaseWork(_self: AuthorityOriginalAttackNative, w: ActorWork, published: boolean): void {
  check(
    _self._p_pending === w && (published ? w.phase === 'applied' : w.phase !== 'applied'),
    'undo Native actor state before release',
  )
  check(
    _self._p_options === apply(nativeDeref, w.options, []) && _self._p_state === (published ? w.after : w.before),
    'Native actor release prefix changed',
  )
  w.phase = published ? 'published' : 'discarded'
  w.draft = null
  _self._p_pending = null
}

export function _m__p_work(_self: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft): ActorWork {
  const o = _self._p_options
  check(o, 'Native actor owner retired')
  apply(assertDraft, o.engine, [draft])
  const old = _self._p_pending
  if (old) {
    check(old.draft === draft && old.phase === 'preparing', 'another Native actor candidate is pending')
    return old
  }
  const before = _self._p_state
  check(
    before &&
      Number.isSafeInteger(before.revision) &&
      before.revision >= 0 &&
      before.revision < Number.MAX_SAFE_INTEGER,
    'Native actor revision exhausted',
  )
  const w: ActorWork = {
    draft,
    options: new NativeWeakRef(o),
    before,
    after: before,
    phase: 'preparing',
    guardApplied: false,
  }
  _self._p_pending = w
  try {
    draft.enlist({
      rollbackBarrier: true,
      preflightApply: () => _self._p_reviewWork(w, 'sealed', true),
      apply: () => {
        _self._p_reviewWork(w, 'sealed', true)
        w.guardApplied = true
      },
      rollback() {},
      publish() {},
      discard: () => {
        if (_self._p_pending === w) _self._p_releaseWork(w, false)
      },
    })
  } catch (error) {
    _self._p_pending = null
    throw error
  }
  return w
}

export function _m__p_stage(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
  field: ActorWrite,
  value:
    | number
    | readonly [number, number]
    | Readonly<{ low: number; high: number }>
    | AuthorityOriginalAttackNativeCrossingClaim,
): void {
  const o = _self._p_options
  check(o, 'Native actor owner retired')
  apply(assertDraft, o.engine, [draft])
  draft.guard(() => {
    assertAuthorityOriginalAttackMutationCallback(token, _self, o.world, draft)
    check(_self._p_options === o && _self._p_busy && _self._p_active > 0, 'Native actor write requires this active operation')
    assertAuthorityOriginalSourceAttackInputMetadata(o.inputs, o.world)
    const w = _self._p_work(draft),
      before = w.after
    let after: AuthorityOriginalAttackNativeActorState
    if (field === 'locationPose') {
      const crossing = _self._p_crossingWork
      check(
        crossing &&
          crossing.token === token &&
          crossing.draft === draft &&
          crossing.phase === 'write' &&
          crossing.claim === value &&
          crossing.claim.before === before,
        'atomic LOCATION/OFFSET requires actual crossing producer',
      )
      after = freeze({
        ...before,
        location: crossing.claim.location,
        screenOffset: crossing.claim.screenOffset,
        revision: w.before.revision + 1,
      })
    } else if (field === 'location') {
      check(
        value && typeof value === 'object' && !types.isProxy(value) && !Array.isArray(value),
        'Native packed LOCATION DATA required',
      )
      const low = Object.getOwnPropertyDescriptor(value, 'low'),
        high = Object.getOwnPropertyDescriptor(value, 'high')
      check(
        low && high && Object.hasOwn(low, 'value') && Object.hasOwn(high, 'value'),
        'Native packed LOCATION halves required',
      )
      after = freeze({
        ...before,
        location: freeze({ low: word(low.value), high: word(high.value) }),
        revision: w.before.revision + 1,
      })
    } else if (field === 'screenOffset') {
      check(Array.isArray(value) && !types.isProxy(value) && value.length === 2, 'Native screen offset pair required')
      const x = Object.getOwnPropertyDescriptor(value, '0'),
        y = Object.getOwnPropertyDescriptor(value, '1')
      check(x && y && Object.hasOwn(x, 'value') && Object.hasOwn(y, 'value'), 'Native screen offset DATA required')
      after = freeze({
        ...before,
        screenOffset: freeze([i32(x.value), i32(y.value)]) as readonly [number, number],
        revision: w.before.revision + 1,
      })
    } else {
      check(
        field === 'rawCurrentAid' ||
          field === 'currentAid' ||
          field === 'critterFlags' ||
          field === 'critterFlags2' ||
          field === 'spellFlags',
        'known Native actor field required',
      )
      if (field === 'rawCurrentAid')
        check(
          _self._p_frameWork?.token === token && _self._p_frameWork.draft === draft && _self._p_frameWork.phase === 'advance',
          'direct CURRENT_AID requires actual frame advance',
        )
      after = freeze({
        ...before,
        [field === 'rawCurrentAid' ? 'currentAid' : field]: word(value),
        revision: w.before.revision + 1,
      })
    }
    check(!_self._p_mutation, 'Native private writer is nonreentrant')
    w.after = after
    const mutation: ActiveMutation = freeze({ field, before, after, token, draft, work: w })
    _self._p_mutation = mutation
    try {
      stageAuthorityOriginalAttackMutationPresentation(o.world, _self, token, draft)
      assertAuthorityOriginalAttackMutationCallback(token, _self, o.world, draft)
      check(
        _self._p_options === o &&
          _self._p_pending === w &&
          w.phase === 'preparing' &&
          w.after === after &&
          _self._p_state === w.before &&
          _self._p_mutation === mutation,
        'Native actor write prefix changed during presentation staging',
      )
    } finally {
      if (_self._p_mutation === mutation) _self._p_mutation = null
    }
  })
}

export function _m__p_capturePlanning(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback | AuthorityOriginalAttackRequest,
  draft: ScriptTransactionDraft,
  request = false,
): AuthorityOriginalAttackPlanningCapture {
  const o = _self._p_options,
    state = _self._p_state,
    allocation = _self._p_allocation
  check(o && state && allocation && _self._p_busy && _self._p_active > 0, 'actual active Native callback required')
  const candidate = _self._p_candidate(draft),
    payload = request
      ? captureAuthorityOriginalAttackPayloadRequestPlanningWork(
          token as AuthorityOriginalAttackRequest,
          _self,
          o.world,
          draft,
        )
      : captureAuthorityOriginalAttackPayloadPlanningWork(
          token as AuthorityOriginalAttackCallback,
          _self,
          o.world,
          draft,
        )
  let source: AuthorityOriginalSourceAttackPlanningData | undefined
  try {
    source = captureAuthorityOriginalSourceAttackPlanningData(o.inputs, o.world, draft)
    const cap = freeze({}) as AuthorityOriginalAttackPlanningCapture,
      row: PlanningCapture = {
        origin: request ? 'request' : 'callback',
        owner: new NativeWeakRef(_self),
        options: new NativeWeakRef(o),
        draft: new NativeWeakRef(draft),
        state: new NativeWeakRef(state),
        candidate: new NativeWeakRef(candidate),
        allocation: new NativeWeakRef(allocation),
        inputs: new NativeWeakRef(o.inputs),
        source,
        payload,
        artwork: null,
        parameters: null,
        services: null,
        moveQueries: [],
        images: [],
        sceneImage: null,
        sceneryImage: null,
        collisionImage: null,
        movementImage: null,
        nextTileImage: null,
        movementRaw: null,
        motionContent: null,
      }
    apply(planningSet, nativePlanning, [cap, row])
    apply(planningAdd, _self._p_planningCaps, [cap])
    _self._p_planningCaptured++
    try {
      draft.enlist(AuthorityOriginalAttackNative._p_planningReceipt(new NativeWeakRef(_self), new NativeWeakRef(cap)))
    } catch (error) {
      _self._p_releasePlanning(cap)
      throw error
    }
    return cap
  } catch (error) {
    if (source) releaseAuthorityOriginalSourceAttackPlanningData(o.inputs, source)
    releaseAuthorityOriginalAttackPayloadPlanningWork(payload)
    throw error
  }
}

export function _m__p_planningMetadata(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  rewound: boolean,
): PlanningCapture {
  const row = _self._p_planningRow(cap, draft),
    o = _self._p_options,
    state = apply(nativeDeref, row.state, []) as AuthorityOriginalAttackNativeActorState | undefined
  check(
    o &&
      state &&
      apply(nativeDeref, row.options, []) === o &&
      apply(nativeDeref, row.allocation, []) === _self._p_allocation &&
      apply(nativeDeref, row.inputs, []) === o.inputs,
    'Native planning private tuple retired',
  )
  assertAuthorityOriginalSourceAttackNativeMetadata(o.world, _self)
  assertAuthorityOriginalSourceAttackInputMetadata(o.inputs, o.world)
  assertAuthorityOriginalAttackPayloadPlanningWork(row.payload, _self, o.world, draft, rewound)
  const work = _self._p_pending
  check(
    _self._p_state === state ||
      (!rewound &&
        work &&
        work.draft === draft &&
        work.before === state &&
        work.phase === 'applied' &&
        _self._p_state === work.after),
    'Native planning committed state changed outside its actual Work',
  )
  if (work)
    check(
      work.draft === draft &&
        work.before === state &&
        (rewound
          ? work.phase === 'undone' || work.phase === 'discarded'
          : work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied'),
      'Native planning belongs to another actor candidate',
    )
  const allocation = _self._p_allocation
  check(allocation, 'Native planning allocation retired')
  assertManagerSpatialAllocation(o.manager, allocation, o.actor as unknown as Entity)
  check(_self._p_options === o && _self._p_planningRow(cap, draft) === row, 'Native planning metadata retired during close')
  return row
}

export function _m_assertPlanningData(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  check(phase === 'pre-motion' || phase === 'outer-undo', 'known Native planning comparison phase required')
  const row = _self._p_planningMetadata(cap, draft, phase === 'outer-undo'),
    o = _self._p_options
  check(o, 'Native planning owner retired')
  assertAuthorityOriginalSourceAttackPlanningData(o.inputs, row.source, o.world, draft)
  if (row.movementRaw) assertAuthorityRawPlanningData(row.movementRaw)
  if (row.motionContent) assertOriginalSourceAttackMotionContentPlanningMetadata(row.motionContent, o.world, o.inputs)
  if (row.services) {
    const server = apply(nativeDeref, row.services.server, [])
    check(server, 'actual Native service owner expired')
    row.services.assert(server, row.services.token, _self, cap, draft, phase)
  }
  for (const query of row.moveQueries) query.assert(phase === 'outer-undo')
  for (const image of row.images) {
    if (phase === 'outer-undo') image.rewind()
    else image.assert()
  }
  if (row.parameters) {
    if (phase === 'outer-undo') row.parameters.assertBeforeEngineUndo()
    else row.parameters.assertPreMotion()
  }
  if (row.artwork) {
    const aid = readAuthorityOriginalSourceAttackCurrentAidOwner(o.world),
      routes = planningArtworkRoutes()
    if (phase === 'outer-undo')
      routes.assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo(row.artwork, aid, _self, cap, draft)
    else routes.assertAuthorityOriginalCurrentAidAttackPlanningState(row.artwork, aid, _self, cap, draft, phase)
  }
  check(
    _self._p_planningMetadata(cap, draft, phase === 'outer-undo') === row,
    'Native planning Source close changed its private Work',
  )
}

export function _m_bindRequestPlanningGroundRewind(_self: AuthorityOriginalAttackNative, world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
  const o = _self._p_options
  check(
    o && o.world === world && !_self._p_busy && _self._p_active === 0,
    'actual completed Native request planner required',
  )
  const ground = (
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  ).readAuthorityOriginalRequestPlanningGround(world, _self, draft)
  apply(Set.prototype.forEach, _self._p_planningCaps, [
    (cap: AuthorityOriginalAttackPlanningCapture) => {
      const row = _self._p_planningRow(cap, draft)
      if (row.origin !== 'request') return
      _self._p_planningMetadata(cap, draft, false)
      check(
        row.images.every(image => image === row.sceneImage),
        'request Ground rewind requires its actual retained complete scene image',
      )
      for (const image of row.images) image.bindGroundRewind(ground)
    },
  ])
}

export function _m_bindPcDeathPlanningGroundRewind(_self: AuthorityOriginalAttackNative, world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): void {
  const o = _self._p_options
  check(o && o.world === world && !_self._p_busy && _self._p_active === 0, 'actual completed Native death planner required')
  const ground = (
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  ).readAuthorityOriginalPcDeathPlanningGround(world, _self, draft)
  apply(Set.prototype.forEach, _self._p_planningCaps, [
    (cap: AuthorityOriginalAttackPlanningCapture) => {
      const row = _self._p_planningRow(cap, draft)
      if (row.origin !== 'callback') return
      _self._p_planningMetadata(cap, draft, false)
      check(
        row.images.every(image => image === row.sceneImage),
        'PC death Ground rewind requires its actual complete scene image',
      )
      for (const image of row.images) image.bindGroundRewind(ground)
    },
  ])
}

export function _m_bindProjectileGroundRewind(_self: AuthorityOriginalAttackNative, 
  world: AuthorityOriginalSpellWorld,
  grant: AuthorityOriginalProjectileRegistration,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  ground: PreparedSourceGroundOrder,
  references: PreparedRuntimeReferences,
): void {
  const o = _self._p_options
  check(o && o.world === world, 'actual paired Native projectile owner required')
  assertAuthorityOriginalProjectilePlanningRegistration(world, grant, _self, cap, draft)
  const row = _self._p_planningMetadata(cap, draft, false)
  check(
    row.images.every(image => image === row.sceneImage),
    'projectile registration requires its actual retained scene image',
  )
  apply(nativePlanningAssert, _self, [cap, draft, 'pre-motion'])
  for (const image of row.images) image.bindGroundRewind(ground, references)
}

export function _m__p_planningSource<T>(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  body: (scope: AuthorityOriginalSourceAttackReadScope) => T,
): T {
  const cursor = _self._p_planningCursor,
    o = _self._p_options
  check(
    o && cursor && cursor.cap === cap && cursor.draft === draft && _self._p_busy && _self._p_active > 0,
    'Native planning terms require their original active Source body',
  )
  apply(nativePlanningAssert, _self, [cap, draft, 'pre-motion'])
  return withAuthorityOriginalSourceAttackActiveInputs(o.inputs, o.world, draft, scope => {
    check(scope === cursor.scope, 'Native planning Source body changed')
    const value = body(scope)
    apply(nativePlanningAssert, _self, [cap, draft, 'pre-motion'])
    return value
  })
}

export function _m_planningActorState(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeActorState {
  const cursor = _self._p_planningCursor
  check(
    cursor && cursor.cap === cap && cursor.draft === draft && _self._p_busy && _self._p_active > 0,
    'actual Native planning state body required',
  )
  const row = _self._p_planningMetadata(cap, draft, false),
    candidate = apply(nativeDeref, row.candidate, []) as AuthorityOriginalAttackNativeActorState | undefined
  check(
    candidate && _self._p_candidate(draft) === candidate,
    'Native candidate changed before its planning capture was consumed',
  )
  return candidate
}

export function _m__p_actorTerms(_self: AuthorityOriginalAttackNative, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft) {
  const o = _self._p_options
  check(o, 'Native planning actor owner retired')
  const actor = scope.actor(),
    resources = scope.resources(),
    id = Object.getOwnPropertyDescriptor(actor, 'id'),
    path = Object.getOwnPropertyDescriptor(actor, 'sourcePath')
  check(
    actor === o.actor && id && path && Object.hasOwn(id, 'value') && Object.hasOwn(path, 'value'),
    'actual Native planning actor DATA required',
  )
  const type = scope.intField(actor, 0x14f)
  check(type === 16, 'actual Source NPC planning type required')
  return freeze({
    actorId: id.value as string,
    sourcePath: path.value as string,
    prototypeId: o.actor.base.prototype,
    resourceProfile: resources.profile,
    strength: readAuthorityResourceSourceNpcStrength(o.resources, actor, draft),
    baseFire: scope.intArrayField(actor, 0x1f, 1),
  })
}

export function _m__p_equipmentTerms(_self: AuthorityOriginalAttackNative, scope: AuthorityOriginalSourceAttackReadScope, slot: AuthorityOriginalSourceAttackWornSlot) {
  const item = scope.worn(slot)
  if (item === null) return freeze({ slot, itemId: null, type: null })
  const id = Object.getOwnPropertyDescriptor(item, 'sourcePath')
  check(id && Object.hasOwn(id, 'value'), 'actual Native planning equipment DATA required')
  const type = scope.intField(item, 0x14f),
    base = freeze({ slot, itemId: id.value as string, type: item.base.type })
  if (type !== 7) return base
  check(item.base.type === 'Armor', 'native type7 must be actual Source Armor')
  return freeze({
    ...base,
    magicTechComplexity: scope.intField(item, 0x60),
    fire: scope.intArrayField(item, 0x9a, 1),
    magicFire: scope.intArrayField(item, 0x9b, 1),
  })
}

export function _m__p_equipmentSetTerms(_self: AuthorityOriginalAttackNative, scope: AuthorityOriginalSourceAttackReadScope) {
  const rows: ReturnType<AuthorityOriginalAttackNative['planningEquipmentTerms']>[] = []
  for (let i = 0; i < 9; i++) {
    const row = _self._p_equipmentTerms(scope, (1000 + i) as AuthorityOriginalSourceAttackWornSlot)
    // Preserve the old planner's first unsupported Armor boundary before
    // asking a later slot. Individual field reads stay in their order.
    if (row.type === 'Armor')
      check(
        'magicTechComplexity' in row && i32(row.magicTechComplexity) === 0,
        'Armor complexity requires the complete native aptitude owner',
      )
    defineTerm(rows, i, {
      __proto__: null,
      value: row,
      writable: false,
      enumerable: true,
      configurable: false,
    } as PropertyDescriptor)
  }
  return freeze(rows)
}

export function _m_planningMovementTerms(_self: AuthorityOriginalAttackNative, cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
  const cursor = _self._p_planningCursor,
    o = _self._p_options
  check(
    o && cursor && cursor.cap === cap && cursor.draft === draft && _self._p_busy && _self._p_active > 0,
    'fixed movement terms require the actual Native body',
  )
  apply(nativePlanningAssert, _self, [cap, draft, 'pre-motion'])
  const result = readAuthorityOriginalSourceAttackMovementTerms(o.inputs, o.world, _self, cap, draft)
  apply(nativePlanningAssert, _self, [cap, draft, 'pre-motion'])
  return result
}

export function _m__p_planningArtwork(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalCurrentAidAttackPlanningState {
  check(apply(nativePlanningActive, _self, [draft]) === cap, 'actual current Native artwork body required')
  const row = _self._p_planningMetadata(cap, draft, false)
  if (!row.artwork) {
    const o = _self._p_options
    check(o, 'Native artwork owner retired')
    const aid = readAuthorityOriginalSourceAttackCurrentAidOwner(o.world)
    row.artwork = planningArtworkRoutes().captureAuthorityOriginalCurrentAidAttackPlanningState(aid, _self, cap, draft)
  }
  apply(nativePlanningAssert, _self, [cap, draft, 'pre-motion'])
  return row.artwork
}

export function _m__p_planningParameters(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackPlannerReservation {
  check(apply(nativePlanningActive, _self, [draft]) === cap, 'actual current Native parameter body required')
  const row = _self._p_planningMetadata(cap, draft, false),
    before = row.parameters
  before?.assertPreMotion()
  const next = planningInputCapture()(_self, cap, draft)
  try {
    before?.assertPreMotion()
  } catch (error) {
    next.dispose()
    throw error
  }
  row.parameters = next
  before?.dispose()
  return next
}

export function _m_planningWorldImage(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPlanningReservation {
  check(apply(nativePlanningActive, _self, [draft]) === cap, 'actual Native scene image body required')
  const row = _self._p_planningMetadata(cap, draft, false)
  if (!row.sceneImage) {
    const image = planningSceneImageFactory()(_self, cap, draft)
    row.images.push(image)
    row.sceneImage = image
  }
  // Borrow only the opaque operation receipt. Its search/ray/scenery ports
  // validate before consuming facts, and the mandatory Native receipt still
  // asserts this image at transaction apply/undo. No fact read occurs here.
  return row.sceneImage
}

export function _m__p_planningSceneryImage(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPlanningReservation {
  check(apply(nativePlanningActive, _self, [draft]) === cap, 'actual Native scenery body required')
  const row = _self._p_planningMetadata(cap, draft, false)
  if (!row.sceneryImage) {
    const image = planningSceneryRoutes().captureAuthorityOriginalAttackSceneryPlanningImage(_self, cap, draft)
    row.images.push(image)
    row.sceneryImage = image
  }
  return row.sceneryImage
}

export function _m__p_planningCollisionImage(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPlanningReservation {
  check(apply(nativePlanningActive, _self, [draft]) === cap, 'actual Native collision body required')
  const row = _self._p_planningMetadata(cap, draft, false)
  if (!row.collisionImage) {
    const image = planningSceneryRoutes().captureAuthorityOriginalAttackCollisionPlanningImage(_self, cap, draft)
    row.images.push(image)
    row.collisionImage = image
  }
  return row.collisionImage
}

export function _m__p_planningNextTileImage(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPlanningReservation {
  check(apply(nativePlanningActive, _self, [draft]) === cap, 'actual Native next-tile body required')
  const row = _self._p_planningMetadata(cap, draft, false)
  if (!row.nextTileImage) {
    const image = planningSceneryRoutes().captureAuthorityOriginalAttackNextTilePlanningImage(_self, cap, draft)
    row.images.push(image)
    row.nextTileImage = image
  }
  return row.nextTileImage
}

export function _m__p_planningMovementImage(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPlanningReservation {
  check(apply(nativePlanningActive, _self, [draft]) === cap, 'actual Native movement geometry body required')
  const row = _self._p_planningMetadata(cap, draft, false)
  if (!row.movementImage) {
    const image = planningSceneryRoutes().captureAuthorityOriginalAttackMovementPlanningImage(_self, cap, draft)
    row.images.push(image)
    row.movementImage = image
  }
  return row.movementImage
}

export function _m_planningGroundPhase(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  state: AuthorityOriginalAttackNativeActorState,
): 'pre-motion' | 'outer-undo' {
  let normal: unknown
  try {
    _self._p_planningMetadata(cap, draft, false)
    apply(nativePlanningStateAssert, _self, [cap, state, draft, 'pre-motion'])
    return 'pre-motion'
  } catch (error) {
    normal = error
  }
  try {
    _self._p_planningMetadata(cap, draft, true)
    apply(nativePlanningStateAssert, _self, [cap, state, draft, 'outer-undo'])
    return 'outer-undo'
  } catch (error) {
    throw new AggregateError([normal, error], 'Ground Native capture has neither actual private phase')
  }
}

export function _m__p_releasePlanning(_self: AuthorityOriginalAttackNative, cap: AuthorityOriginalAttackPlanningCapture): void {
  const row =
    cap && typeof cap === 'object' && !types.isProxy(cap)
      ? (apply(planningGet, nativePlanning, [cap]) as PlanningCapture | undefined)
      : undefined
  if (!row) return
  check(apply(nativeDeref, row.owner, []) === _self, 'foreign Native planning capture release')
  apply(planningDelete, nativePlanning, [cap])
  apply(planningRemove, _self._p_planningCaps, [cap])
  _self._p_planningReleased++
  const errors: unknown[] = [],
    inputs = apply(nativeDeref, row.inputs, []) as AuthorityOriginalSourceAttackInputs | undefined
  for (let i = row.moveQueries.length - 1; i >= 0; i--)
    try {
      row.moveQueries[i]!.dispose()
    } catch (error) {
      errors.push(error)
    }
  row.moveQueries.length = 0
  for (let i = row.images.length - 1; i >= 0; i--)
    try {
      row.images[i]!.dispose()
    } catch (error) {
      errors.push(error)
    }
  row.images.length = 0
  row.sceneImage = null
  row.sceneryImage = null
  row.collisionImage = null
  row.movementImage = null
  row.nextTileImage = null
  try {
    if (row.services) {
      const server = apply(nativeDeref, row.services.server, [])
      if (server) row.services.dispose(server, row.services.token)
      row.services = null
    }
  } catch (error) {
    errors.push(error)
  }
  try {
    row.parameters?.dispose()
    row.parameters = null
  } catch (error) {
    errors.push(error)
  }
  try {
    if (row.movementRaw) disposeAuthorityRawPlanningData(row.movementRaw)
    row.movementRaw = null
    row.motionContent = null
  } catch (error) {
    errors.push(error)
  }
  try {
    row.artwork?.dispose()
    row.artwork = null
  } catch (error) {
    errors.push(error)
  }
  try {
    if (inputs) releaseAuthorityOriginalSourceAttackPlanningData(inputs, row.source)
  } catch (error) {
    errors.push(error)
  }
  try {
    releaseAuthorityOriginalAttackPayloadPlanningWork(row.payload)
  } catch (error) {
    errors.push(error)
  }
  if (errors.length) throw new AggregateError(errors, 'Native planning capture retirement failed')
}

export function _m_planningDiagnostics(_self: AuthorityOriginalAttackNative): Readonly<{
  captured: number
  released: number
  open: number
  preflights: number
  rewinds: number
}> {
  return freeze({
    captured: _self._p_planningCaptured,
    released: _self._p_planningReleased,
    open: apply(planningSize, _self._p_planningCaps, []) as number,
    preflights: _self._p_planningPreflights,
    rewinds: _self._p_planningRewinds,
  })
}

export function _m__p_with<T>(_self: AuthorityOriginalAttackNative, 
  invocation: Invocation,
  draft: ScriptTransactionDraft,
  body: (scope: AuthorityOriginalSourceAttackReadScope) => T,
  token?: AuthorityOriginalAttackCallback | AuthorityOriginalAttackRequest,
  retainRequest = false,
  planningRequest = false,
  recipientCleanup = false,
): T {
  const o = _self.readBindings()
  apply(assertDraft, o.engine, [draft])
  _self._p_owners()
  check(
    !retainRequest ||
      ('movement' in invocation &&
        (token === undefined ||
          (planningRequest && (invocation.retreatDistance !== null || invocation.portalPermission !== null)))),
    'only this request may retain its private invocation',
  )
  check(
    !planningRequest ||
      (retainRequest &&
        'retreatDistance' in invocation &&
        (invocation.retreatDistance !== null) !== (invocation.portalPermission !== null)),
    'actual request planning invocation required',
  )
  check(
    !recipientCleanup || (token && 'context' in invocation && !retainRequest && !planningRequest),
    'recipient cleanup requires its actual callback',
  )
  const recipient = recipientCleanup
    ? readAuthorityNpcRecipientCleanupPolicy(o.world, _self, token as AuthorityOriginalAttackCallback, draft)
    : null
  if (recipient) check(recipient.actor === o.actor, 'recipient cleanup Source actor differs')
  check(
    !_self._p_busy && !_self._p_recipientMutation && invocation.actor === o.actor,
    'foreign or nested Source attack operation',
  )
  const beforeState = _self._p_state
  _self._p_active++
  _self._p_busy = true
  try {
    let result: T | undefined,
      failed = false,
      fault: unknown
    try {
      const operation = (scope: AuthorityOriginalSourceAttackReadScope) => {
        let value: T | undefined,
          bodyFailed = false,
          bodyFault: unknown
        let cap: AuthorityOriginalAttackPlanningCapture | undefined
        try {
          check(scope.actor() === o.actor, 'Source actor allocation changed')
          if (recipient)
            check(
              scope.target() === recipient.source,
              'recipient cleanup must borrow its actual primary attacker view',
            )
          //A sibling cancellation consumes the already-open primary view.
          //It owns no planner and must not retain/dispose its parent's DATA.
          if (!recipient && token && (('context' in invocation && invocation.context) || planningRequest)) {
            cap = _self._p_capturePlanning(token, draft, planningRequest)
            check(!_self._p_planningCursor, 'Native planning body is not reentrant')
            _self._p_planningCursor = { cap, scope, draft }
          }
          value = body(scope)
        } catch (error) {
          bodyFailed = true
          bodyFault = error
        } finally {
          _self._p_planningCursor = null
          if (bodyFailed && cap) _self._p_releasePlanning(cap)
        }
        if (!retainRequest) invocation.close()
        try {
          _self._p_owners()
          apply(assertDraft, o.engine, [draft])
        } catch (error) {
          if (bodyFailed)
            throw new AggregateError([bodyFault, error], 'Native operation and closing Source owners failed')
          throw error
        }
        if (bodyFailed) throw bodyFault
        return value as T
      }
      result = recipient
        ? withAuthorityOriginalSourceAttackActiveInputs(o.inputs, o.world, draft, operation)
        : withAuthorityOriginalSourceAttackInputs(o.inputs, draft, operation, invocation.target ?? o.player)
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      check(
        _self._p_options === o && _self._p_state === beforeState,
        'native Source owner was retired or replaced during a provider',
      )
      assertAuthorityOriginalSourceAttackNativeMetadata(o.world, _self)
      apply(assertDraft, o.engine, [draft])
      check(
        _self._p_options === o && _self._p_state === beforeState,
        'native Source owner was retired or replaced during closing providers',
      )
    } catch (error) {
      if (failed)
        throw new AggregateError([fault, error], 'Native operation and independent Source owner close failed')
      throw error
    }
    if (failed) throw fault
    return result as T
  } finally {
    if (!retainRequest) invocation.close()
    _self._p_busy = false
    _self._p_active--
    if (!_self._p_active && _self._p_retiring) {
      const inputs = _self._p_retiring
      _self._p_retiring = null
      inputs.dispose()
    }
  }
}

export function _m__p_field(_self: AuthorityOriginalAttackNative, 
  scope: AuthorityOriginalSourceAttackReadScope,
  entity: AuthorityEntity,
  field: number,
  draft: ScriptTransactionDraft,
): number {
  const o = _self.readBindings(),
    state = _self._p_candidate(draft)
  if (entity === o.actor) {
    if (field === 1) return state.currentAid
    if (field === 3) return state.screenOffset[0]
    if (field === 4) return state.screenOffset[1]
    if (field === 0xda) return state.critterFlags
    if (field === 0xdb) return state.critterFlags2
    if (field === 0x14) return state.spellFlags
    if (field === 0x13) {
      const raw = word(scope.intField(entity, field))
      return ((raw & ~2) | (draft.objectIsOff(entity.sourcePath) ? 2 : 0)) >>> 0
    }
  }
  return scope.intField(entity, field)
}

export function _m__p_activeActor(_self: AuthorityOriginalAttackNative, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft): 0 | 1 {
  const actor = _self.readBindings().actor
  return originalCritterCanAct(actor, {
    guard: body => draft.guard(body),
    objectFlags: entity => {
      check(entity === actor, 'actual native active actor required')
      return _self._p_field(scope, actor, 0x13, draft)
    },
    objectType: entity => _self._p_field(scope, entity, 0x14f, draft),
    critterFlags: entity => _self._p_field(scope, entity, 0xda, draft),
    spellFlags: entity => _self._p_field(scope, entity, 0x14, draft),
    currentHp: entity => scope.resources(entity).hitPoints,
    currentFatigue: entity => scope.resources(entity).fatiguePoints,
  })
}

export function _m__p_weaponSpeed(_self: AuthorityOriginalAttackNative, 
  scope: AuthorityOriginalSourceAttackReadScope,
  weapon: ItemEntity | null,
  draft: ScriptTransactionDraft,
): number {
  if (weapon === null) return 10
  const actor = _self.readBindings().actor,
    field = (id: AuthorityEntity, n: number) => _self._p_field(scope, id, n, draft)
  let speed = i32(field(weapon, 0x78))
  //61590 first calls the actual61520/field60 getter. Nonzero complexity
  // reaches a separate native aptitude getter and is not a guessed zero.
  check(
    i32(field(weapon, 0x60)) === 0,
    'reached weapon magic/tech speed adjustment requires its Source aptitude getter',
  )
  let skill: number
  if (word(field(weapon, 0x14f)) !== 5) skill = 3
  else if (word(field(weapon, 0x70)) & 0x40) skill = 3
  else {
    const complexity = i32(field(weapon, 0x60))
    check(word(field(weapon, 0x14f)) === 5, 'native ammunition getter requires its actual Weapon')
    const ammo = i32(field(weapon, 0x7d))
    if (complexity < 0) {
      const type = i32(field(weapon, 0x79))
      skill = type > 2 && (ammo === 1 || ammo === 2 || ammo === 3) ? 13 : ammo !== 0 ? 2 : 0
    } else skill = ammo !== 0 ? 2 : 0
  }
  check(skill === 0 || skill === 2, 'reached throwing/firearms native training requires its complete Source getter')
  //4C60C0 repeats14F for NPCs, then4072D0 DD/skill. Tier is bits6..7.
  const first = word(field(actor, 0x14f)),
    critter = first === 15 || word(field(actor, 0x14f)) === 16
  if (critter && skill === 2)
    check(
      (word(field(actor, 0xda)) & 0x2000800c) === 0,
      'natural attack training requires its native level/effect threshold owners',
    )
  const tier = critter ? (i32(scope.intArrayField(actor, 0xdd, skill)) >> 6) & 3 : 0
  if (tier > 0) speed = (speed + 5) | 0
  return (i32(field(weapon, 0x77)) + speed) | 0
}

export function _m__p_pathCanOpenDoors(_self: AuthorityOriginalAttackNative, scope: AuthorityOriginalSourceAttackReadScope): 0 | 1 {
  const o = _self.readBindings(),
    packetId = i32(scope.intField(o.actor, 0x11a))
  assertOriginalSocialCatalog(o.catalog)
  const source = originalSocialActor(o.catalog, o.actor.sourcePath),
    packet = o.catalog.aiPackets.rows.find(row => row.id === packetId)
  check(
    originalSocialInt(source, 'NPC_AI_DATA') === packetId && packet && packet.values.length === 17,
    'actual complete Source AI packet required',
  )
  return i32(packet.values[16]) === 0 ? 0 : 1
}

export function _m__p_prepareNativePath(_self: AuthorityOriginalAttackNative, 
  scope: AuthorityOriginalSourceAttackReadScope,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  request: OriginalAttackPathData,
  mode: 0 | 1,
): 0 | 1 {
  const o = _self.readBindings()
  check(
    request.sourceId === o.actor.sourcePath && (mode === 0 || mode === 1),
    'actual native425BF0 source and mode required',
  )
  const result = prepareOriginalActorPath(word(request.flags), mode, {
    guard: body => draft.guard(body),
    actorPresent: () => true,
    objectType: () => _self._p_field(scope, o.actor, 0x14f, draft),
    spellFlags: () => _self._p_field(scope, o.actor, 0x14, draft),
    canOpenDoors: () => _self._p_pathCanOpenDoors(scope),
    isBiped: () => _self._p_pathIsBiped(scope, draft),
    concealed: () => _self._p_pathConcealed(scope, draft),
    effectiveProwling: () => fail('reached425BF0 concealed effective skill6 requires its genuine owner'),
    fireResistance: () => _self._p_planningParameters(capture, draft).reading.fireResistance,
    effectiveStrength: () => _self._p_planningParameters(capture, draft).reading.strength,
    inCombat: () => (word(_self._p_field(scope, o.actor, 0xda, draft)) >>> 18) & 1,
  })
  request.flags = result.flags
  return result.nativeReturn
}

export function _m__p_findNativePath(_self: AuthorityOriginalAttackNative, 
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  request: OriginalAttackPathData,
  capacity: number,
  directionOffset: 0 | 1 = 0,
): number {
  const o = _self.readBindings(),
    row = _self._p_planningMetadata(capture, draft, false)
  check(row.parameters && request.sourceId === o.actor.sourcePath, 'actual prepared Native path parameters required')
  apply(nativeWorldServices, _self, [capture, draft])
  const mover = apply(referenceHandle, o.references, [o.actor])
  check(mover, 'actual Native mover handle required')
  const searched = searchAuthorityOriginalAttackNativePath(
    o.world,
    _self,
    capture,
    {
      actor: mover,
      from: [request.from.low, request.from.high],
      target: [request.target.low, request.target.high],
      flags: word(request.flags),
      maximumSteps: word(request.maximumSteps),
    },
    draft,
  )
  let retained = false
  for (const image of row.images) if (image === searched.image) retained = true
  if (!retained) row.images.push(searched.image)
  const result = searched.result.path
  check(
    result.writtenDirections.length + directionOffset <= capacity,
    'Native solver exceeded its actual output extent',
  )
  for (let index = 0; index < result.writtenDirections.length; index++) {
    const direction = result.writtenDirections[index]!
    check(Number.isInteger(direction) && direction >= 0 && direction <= 7, 'native direction byte required')
    request.directions[index + directionOffset] = direction
  }
  request.partialCount = word(result.partialCount)
  return word(result.count)
}

export function _m__p_rootHeaderCZero(_self: AuthorityOriginalAttackNative, read: Invocation, id: string): boolean {
  const goal = read.commonGoal(id)
  if (!goal) return false
  check(
    goal.rootGoal === 2 ||
      goal.rootGoal === 4 ||
      goal.rootGoal === 5 ||
      goal.rootGoal === 6 ||
      goal.rootGoal === 7 ||
      goal.rootGoal === 8 ||
      goal.rootGoal === 11 ||
      goal.rootGoal === 12 ||
      goal.rootGoal === 38 ||
      goal.rootGoal === 49 ||
      goal.rootGoal === 50 ||
      goal.rootGoal === 18 ||
      goal.rootGoal === 19 ||
      goal.rootGoal === 53 ||
      goal.rootGoal === 61 ||
      goal.rootGoal === 79 ||
      goal.rootGoal === 80,
    'reached foreign native root header query requires its defining payload',
  )
  return readOriginalAttackGoalTable(goal.rootGoal).header[3] === 0
}

export function _m__p_moveBlocker(_self: AuthorityOriginalAttackNative, 
  scope: AuthorityOriginalSourceAttackReadScope,
  read: AuthorityOriginalAttackRequestReading,
  draft: ScriptTransactionDraft,
) {
  const o = _self.readBindings(),
    owners = _self._p_owners()
  if (_self._p_rootHeaderCZero(read, read.actorId))
    return freeze({ nativeReturn: 0, sourceId: read.actorId, blockerId: null })
  const location = scope.location(o.actor),
    before = apply(groundRevision, owners.ground, []) as number,
    rows = apply(groundRows, owners.ground, [
      { mapId: owners.map.id, location: [location.high, location.low] },
      0x18000,
      3,
    ]) as ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>
  let living = 0
  for (const row of rows) {
    const resolved = apply(referenceResolve, o.references, [row.handle])
    check(
      resolved?.entity === o.actor,
      'reached another same-tile native Critter requires its admitted Source death predicate',
    )
    const hp = scope.resources()
    check(
      hp.life === 'conscious' && hp.hitPoints > 0,
      'reached native same-tile death predicate requires its Source state',
    )
    if (!_self._p_rootHeaderCZero(read, read.actorId)) living++
  }
  check(apply(groundRevision, owners.ground, []) === before, 'Source loaded-list prefix changed')
  check(living <= 1, 'reached native multiple-Critter move negotiation requires its complete Source callbacks')
  return freeze({ nativeReturn: 0, sourceId: read.actorId, blockerId: null })
}

export function _m__p_ray(_self: AuthorityOriginalAttackNative, 
  target: AuthorityEntity,
  at: Readonly<{ low: number; high: number }>,
  draft: ScriptTransactionDraft,
): Readonly<{ value: number; objectId: OriginalCombatObjectId }> {
  const o = _self.readBindings()
  const h = apply(referenceHandle, o.references, [target]) as ReturnType<AuthorityRuntimeReferences['handleFor']>,
    targetId = target.sourcePath
  check(h && !targetId.startsWith('native-reference-handle:'), 'actual native target reference and identity required')
  _self._p_planningArtwork(apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture, draft)
  const value = traceAuthorityOriginalSourceAttackNativeRay(o.world, _self, target, at, draft)
  if (value.blocker === null) return freeze({ value: i32(value.cost), objectId: null })
  if (h.low === value.blocker.low && h.high === value.blocker.high)
    return freeze({ value: i32(value.cost), objectId: targetId })
  // A distinct genuine native handle is only an opaque comparison token.
  // No post-ray supplier runs, and this does not resolve or grant an actor.
  return freeze({
    value: i32(value.cost),
    objectId: 'native-reference-handle:' + value.blocker.low + ':' + value.blocker.high,
  })
}

export function _m__p_queryContinuation(_self: AuthorityOriginalAttackNative, 
  scope: AuthorityOriginalSourceAttackReadScope,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  const o = _self.readBindings(),
    sourceId = o.actor.sourcePath,
    targetId = target.sourcePath
  check(target === scope.target(), 'actual selected Source continuation target required')
  const known = new Map<string, AuthorityEntity>([
      [sourceId, o.actor],
      [targetId, target],
    ]),
    entity = (id: OriginalCombatObjectId) => {
      check(id !== null && known.has(id), 'foreign native continuation object')
      return known.get(id)!
    },
    field = (id: OriginalCombatObjectId, key: number) => _self._p_field(scope, entity(id), key, draft),
    location = (id: OriginalCombatObjectId) => scope.location(entity(id)),
    obstruction = (id: OriginalCombatObjectId, at: Readonly<{ low: number; high: number }>) => {
      check(entity(id) === o.actor, 'foreign native continuation ray source')
      return _self._p_ray(target, at, draft)
    }
  return canContinueOriginalAttack(sourceId, targetId, {
    guard: body => draft.guard(body),
    assertionFailed: (_address, _line, expression) => fail('native assertion: ' + expression),
    sourceActive: id => {
      check(entity(id) === o.actor, 'foreign native active actor')
      return _self._p_activeActor(scope, draft)
    },
    intField: field,
    isDead: id => (originalCritterIsDead(scope.resources(entity(id)).hitPoints) ? 1 : 0),
    location,
    obstruction: (id, at) => freeze({ blockerId: obstruction(id, at).objectId }),
    probePath: (source, to, initial, mode) => {
      check(
        source === sourceId &&
          mode === 1 &&
          initial.field00 === 0 &&
          initial.fieldD0 === 0 &&
          initial.fieldD4 === 0 &&
          initial.fieldD8 === 0 &&
          initial.fieldE0 === 0 &&
          initial.fieldE4 === 0,
        'actual4294F0 initialized local probe required',
      )
      const capture = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture
      return originalAttackProbePath({
        guard: body => draft.guard(body),
        sourceId: () => source,
        targetLocation: () => to,
        flags: () => mode,
        location,
        intField: field,
        canOpenDoors: id => {
          check(entity(id) === o.actor, 'foreign local probe actor')
          return _self._p_pathCanOpenDoors(scope)
        },
        isBiped: id => {
          check(entity(id) === o.actor, 'foreign local probe actor')
          return _self._p_pathIsBiped(scope, draft)
        },
        concealed: id => {
          check(entity(id) === o.actor, 'foreign local probe actor')
          return _self._p_pathConcealed(scope, draft)
        },
        effectiveSneak: () => fail('reached426560 concealed skill6 requires its genuine owner'),
        nextLocation: (from, rotation) => _self._p_moveAdjacent(capture, draft, from, rotation),
        pathCollisionFlags: originalActorCollisionFlags,
        terrainUnavailable: at => {
          const services = apply(nativeWorldServices, _self, [capture, draft]) as ReturnType<
            AuthorityOriginalAttackNative['planningWorldServices']
          >
          return readOriginalRouteTerrainBlocked(
            services.terrain,
            _self._p_moveMapId(capture, draft),
            [at.high, at.low],
            0,
          )
        },
        collides: (id, from, rotation, flags) => {
          check(entity(id) === o.actor, 'actual local-probe mover required')
          return _self._p_probeCollision(capture, draft, from, rotation, flags)
        },
        preparePath: (request, mode) => _self._p_prepareNativePath(scope, capture, draft, request, mode),
        findPath: request => _self._p_findNativePath(capture, draft, request, 200, request.directionOffset),
        isPc: id => (field(id, 0x14f) === 15 ? 1 : 0),
        stopAction: () => stopAuthorityOriginalAttackAction(o.world, _self, capture, draft),
        assertionFailed: (_address, _line, expression) => fail('native probe assertion: ' + expression),
      })
    },
  })
}

export function _m__p_probeCollision(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  at: Readonly<{ low: number; high: number }>,
  rotation: number,
  flags: number,
): 0 | 1 {
  check(
    rotation === originalActorSceneryArtRotation(_self._p_candidate(draft).currentAid),
    'actual noncentered Source probe rotation required',
  )
  return _self._p_actorCollision(cap, draft, at, rotation, flags)
}

export function _m__p_actorCollision(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  at: Readonly<{ low: number; high: number }>,
  rotation: number,
  flags: number,
  movement = false,
): 0 | 1 {
  const o = _self.readBindings(),
    state = _self._p_candidate(draft),
    owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, _self),
    image = movement
      ? _self._p_planningMovementImage(cap, draft)
      : (apply(nativeWorldImage, _self, [cap, draft]) as AuthorityOriginalNpcPlanningReservation),
    ports = planningSceneryRoutes(),
    services = apply(nativeWorldServices, _self, [cap, draft]) as ReturnType<
      AuthorityOriginalAttackNative['planningWorldServices']
    >,
    editor = apply(nativeDeref, services.editor, []) as object | undefined,
    mover = apply(referenceHandle, o.references, [o.actor])
  check(
    editor &&
      mover &&
      at.low === state.location.low &&
      at.high === state.location.high &&
      Number.isInteger(rotation) &&
      rotation >= 0 &&
      rotation <= 7,
    'actual Source actor collision operands required',
  )
  const leases = new Map<object, readonly Readonly<{ low: number; high: number }>[]>(),
    fact = (handle: Readonly<{ low: number; high: number }>, facet: 'base' | 'flags' | 'spell' | 'portal') =>
      movement
        ? ports.readAuthorityOriginalAttackCollisionFact(image, editor, owners.ground, draft, handle, facet)
        : ports.readAuthorityOriginalAttackRayFact(image, editor, owners.ground, draft, handle, facet),
    review = () => ports.assertAuthorityOriginalAttackSceneryImage(image, editor, owners.ground, draft, mover, at),
    host: OriginalActorCollisionHost<Readonly<{ low: number; high: number }>, object> = {
      queryLocation: (point, mask) => {
        check(mask === 3 || mask === 0x3801f, 'actual43FD70 loaded query mask required')
        const rows = movement
            ? ports.queryAuthorityOriginalAttackCollisionGround(image, editor, owners.ground, draft, point, mask)
            : ports.queryAuthorityOriginalAttackRayGround(image, editor, owners.ground, draft, point, mask),
          lease = freeze({})
        leases.set(lease, rows)
        return lease
      },
      handles: lease => {
        const rows = leases.get(lease)
        check(rows, 'actual noncentered probe query borrow required')
        return rows
      },
      cleanupQuery: lease => {
        check(leases.delete(lease), 'noncentered probe query borrow already released')
      },
      objectType: handle => fact(handle, 'base').type,
      currentArt: handle => {
        const v = fact(handle, 'base')
        check((v.type === 0 || v.type === 1) && v.currentArt !== null, 'actual probe Wall/Portal word required')
        return v.currentArt
      },
      artRotation: originalActorSceneryArtRotation,
      wallPiece: aid => {
        check(aid >>> 28 === 1, 'actual probe Wall ART required')
        return (aid >>> 14) & 63
      },
      spellFlags: handle => fact(handle, 'spell').spellFlags!,
      portalDamage: aid => {
        check(aid >>> 28 === 3, 'actual probe Portal ART required')
        return aid & 0x200
      },
      portalOpen: handle => fact(handle, 'portal').portalOpen!,
      objectFlags: handle => fact(handle, 'flags').flags,
      isDead: handle => {
        if (movement)
          return ports.readAuthorityOriginalAttackMovementLife(image, editor, owners.ground, draft, handle)
        const v = ports.readAuthorityOriginalAttackRayFact(image, editor, owners.ground, draft, handle, 'life')
        check((v.type === 15 || v.type === 16) && v.dead !== null, 'actual probe Critter life required')
        return v.dead
      },
      locationInDirection: (point, direction) => _self._p_moveAdjacent(cap, draft, point, direction),
      portalBlocks: (who, portal, direction) => {
        check(who.low === mover.low && who.high === mover.high, 'actual Native collision mover required')
        return (
          ports.readAuthorityOriginalAttackPortalPermission(
            image,
            editor,
            owners.ground,
            draft,
            portal,
            direction,
          ) !== 0
        )
      },
      leader: () => fail('43FD70 does not query a leader'),
      restrictionMode: () => fail('43FD70 does not read restriction mode'),
      pcLedRestriction: () => fail('43FD70 does not invoke4BD430'),
      hasGoal: () => fail('43FD70 does not query Scenery goals'),
    }
  review()
  let result:
      | ReturnType<typeof originalActorCollisionBlocked<Readonly<{ low: number; high: number }>, object>>
      | undefined,
    failed = false,
    fault: unknown
  try {
    result = originalActorCollisionBlocked({ mover, location: at, rotation, flags }, host)
    check(leases.size === 0, 'noncentered probe leaked a query borrow')
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    review()
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'Noncentered probe and independent Source close failed')
    throw error
  }
  if (failed) throw fault
  check(result, 'actual noncentered collision result required')
  return result.blocked
}
