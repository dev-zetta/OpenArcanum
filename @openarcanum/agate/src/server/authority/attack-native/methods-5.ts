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
  check,
  freeze,
  nativeCanDispose,
  planningSize,
  referenceResolve,
  type ActorWork,
  type NativeRestoreOperation,
} from '../AuthorityOriginalAttackNative'

export function _m__p_restoreStep(_self: AuthorityOriginalAttackNative, token: object, operation: NativeRestoreOperation): void {
  check(!_self._p_restoreTransitioning && !_self._p_restoreReservation, 'Native restore transition is nonreentrant')
  _self._p_restoreTransitioning = true
  try {
    const w = _self._p_restore
    if (!w) {
      check(operation === 'discard' && _self._p_retiredRestores.has(token), 'Native restore expired')
      return
    }
    check(w.token === token && _self._p_options === w.options, 'foreign Native restore')
    const review = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete') => {
        const o = w.options,
          r = readAuthorityOriginalSourceRestore(w.generation, w.expected, phase),
          after = phase === 'installed' || phase === 'publication',
          physical = _self._p_restorePlacement(w)
        check(
          r.mode === 'restore' &&
            r.references === o.references &&
            r.beforeRegistry === w.beforeRegistry &&
            r.registry === w.registry &&
            r.beforeResourceEpoch === w.beforeEpoch &&
            r.resourceEpoch === w.afterEpoch,
          'Native restore generation changed',
        )
        check(
          after ? physical === 'applied' : phase === 'before' ? physical === 'prepared' : physical === 'rolled-back',
          'Native restore physical phase differs',
        )
        if (phase === 'before' || phase === 'installed') {
          const row = readAuthorityRuntimeReferenceCandidateSelectedMember(
            r.allocations,
            o.references,
            o.manager,
            r.registry,
            o.actor,
            phase,
            r.registration,
          )
          check(
            row?.actor === o.actor &&
              row.row.active &&
              row.row.handle.low === w.afterHandle.low &&
              row.row.handle.high === w.afterHandle.high,
            'Native restore candidate Reference changed',
          )
        } else {
          const handle = after ? w.afterHandle : w.beforeHandle,
            row = apply(referenceResolve, o.references, [handle]) as ReturnType<AuthorityRuntimeReferences['resolve']>
          check(row?.entity === o.actor, 'Native restore installed Reference changed')
        }
        const stamp = _self._p_allocation
        check(stamp, 'Native restore allocation retired')
        assertManagerSpatialAllocation(o.manager, stamp, o.actor as unknown as Entity)
        if (operation === 'preflightApply' || operation === 'apply' || operation === 'publish')
          assertOriginalSourceAttackMotionContentPlanningMetadata(w.motionContent, o.world, o.inputs)
        assertAuthorityOriginalSourceAttackNativeMetadata(o.world, _self)
        check(
          _self._p_restore === w &&
            _self._p_options === o &&
            _self._p_state === (w.phase === 'applied' ? w.after : w.before) &&
            !_self._p_pending &&
            !_self._p_busy &&
            _self._p_active === 0 &&
            apply(planningSize, _self._p_planningCaps, []) === 0,
          'Native restore private prefix changed',
        )
      },
      release = () => {
        _self._p_retiredRestores.add(token)
        _self._p_restore = null
      }
    if (operation === 'preflightApply') {
      check(w.phase === 'prepared', 'Native restore apply replay')
      review('before')
      return
    }
    if (operation === 'apply') {
      check(w.phase === 'prepared', 'Native restore apply replay')
      review('installed')
      _self._p_state = w.after
      w.phase = 'applied'
      return
    }
    if (operation === 'preflightRollback') {
      check(w.phase !== 'undone', 'Native restore undo replay')
      if (w.phase === 'applied') review('installed')
      return
    }
    if (operation === 'rollback') {
      check(w.phase !== 'undone', 'Native restore undo replay')
      if (w.phase === 'applied') review('installed')
      _self._p_state = w.before
      w.phase = 'undone'
      return
    }
    if (operation === 'rollbackComplete') {
      check(w.phase === 'undone', 'Native restore outer undo required')
      review('rollback-complete')
      release()
      return
    }
    if (operation === 'publish') {
      check(w.phase === 'applied', 'Native restore publication before apply')
      review('publication')
      release()
      return
    }
    if (w.phase === 'undone') return // Keep reservation until the physical outer undo completes.
    check(w.phase === 'prepared', 'undo Native restore before discard')
    // No logical Native words were installed. The outer host may already
    // have installed physical placement/Resources before a derived failure;
    // release this unused reservation without reading those changing owners.
    check(
      _self._p_state === w.before &&
        !_self._p_pending &&
        !_self._p_busy &&
        _self._p_active === 0 &&
        apply(planningSize, _self._p_planningCaps, []) === 0,
      'prepared Native restore prefix changed',
    )
    release()
  } finally {
    _self._p_restoreTransitioning = false
  }
}

export function _m_prepareFinalizedWorld(_self: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft): PreparedScriptParticipant | undefined {
  check(
    !_self._p_restore && !_self._p_restoreReservation && !_self._p_restoreTransitioning,
    'Native actor is reserved for restore',
  )
  const o = _self._p_options
  check(o, 'Native actor owner retired')
  assertScriptFinalizingDraft(o.engine, draft)
  const w = _self._p_pending
  if (!w) return undefined
  check(
    w.draft === draft && !_self._p_busy && _self._p_active === 0,
    'finish the actual Native operation before finalizing actor state',
  )
  _self._p_reviewWork(w, 'preparing', true)
  check(w.after !== w.before && w.after.revision === w.before.revision + 1, 'real Native actor write required')
  w.phase = 'sealed'
  return AuthorityOriginalAttackNative._p_prepared(new NativeWeakRef(_self), new NativeWeakRef(w))
}

export function _m__p_actorReceipt(_self: AuthorityOriginalAttackNative, 
  w: ActorWork,
  name: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
): void {
  if (name === 'discard') {
    if (_self._p_pending === w) _self._p_releaseWork(w, false)
    return
  }
  if (name === 'publish') {
    check(_self._p_pending === w && w.phase === 'applied', 'Native actor publication replay')
    _self._p_releaseWork(w, true)
    return
  }
  if (name === 'preflightApply' || name === 'apply') {
    _self._p_reviewWork(w, 'sealed', true)
    if (name === 'apply') {
      check(w.guardApplied, 'actual enlisted Native actor guard required')
      _self._p_state = w.after
      w.phase = 'applied'
    }
    return
  }
  check(w.phase === 'sealed' || w.phase === 'applied', 'Native actor undo replay')
  _self._p_reviewWork(w, w.phase)
  if (name === 'rollback') {
    _self._p_state = w.before
    w.phase = 'undone'
  }
}

export function _m_dispose(_self: AuthorityOriginalAttackNative): void {
  if (!_self._p_options) return
  apply(nativeCanDispose, _self, [])
  const inputs = _self._p_options.inputs,
    manager = _self._p_options.manager,
    stamp = _self._p_allocation
  _self._p_options = null
  _self._p_state = null
  _self._p_allocation = null
  _self._p_portalDecisions = freeze([])
  if (stamp) disposeManagerSpatialAllocation(manager, stamp)
  if (_self._p_active) _self._p_retiring = inputs
  else inputs.dispose()
}
