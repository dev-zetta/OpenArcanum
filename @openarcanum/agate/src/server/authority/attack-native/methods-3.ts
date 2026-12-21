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
  consumeNativeAmmo,
  fail,
  freeze,
  i32,
  nativeDeref,
  nativePlanningActive,
  nativeWorldServices,
  planningDelete,
  planningGet,
  planningSet,
  readNativeAmmoAmount,
  word,
  type AuthorityOriginalAttackNativeBindings,
  type AuthorityOriginalAttackPlanningCapture,
  type OriginalConstitutionSaveReading,
} from '../AuthorityOriginalAttackNative'

export function _m__p_moveUpdate(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback,
  read: AuthorityOriginalAttackCallbackReading,
  scope: AuthorityOriginalSourceAttackReadScope,
  draft: ScriptTransactionDraft,
  o: AuthorityOriginalAttackNativeBindings,
): number {
  check(
    read.context &&
      (read.context.frame.goal === 5 || read.context.frame.goal === 80 || read.context.frame.goal === 61),
    'actual Native movement-update frame required',
  )
  const context = read.context,
    cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
    missing = (name: string): never =>
      fail('reached move-update ' + name + ' requires its complete genuine operation owner'),
    critterWord = (aid: number) => {
      const value = word(aid)
      check(value >>> 28 === 2, 'actual Source motion requires Critter ART')
      return value
    },
    animation = (aid: number) => (critterWord(aid) >>> 6) & 31,
    setAnimation = (aid: number, value: number) => {
      check(Number.isInteger(value) && value >= 0 && value <= 31, 'actual native animation required')
      return ((critterWord(aid) & ~(31 << 6)) | (value << 6)) >>> 0
    },
    pathByte = (index: number) => {
      const p = read.readScratch().path
      check(
        Number.isInteger(index) && index >= 0 && index < p.directions.length,
        'actual movement-update path byte required',
      )
      const n = p.directions[index]!
      check(Number.isInteger(n) && n >= 0 && n <= 255, 'actual unsigned path storage required')
      return (n << 24) >> 24
    },
    queries = new Map<object, readonly object[]>(),
    random = (minimum: number, maximum: number) => {
      check(draft.randomProfile() === 'original-lcg15-v1', 'actual native LCG required')
      return draft.random(minimum, maximum)
    },
    terrain = () => {
      const services = apply(nativeWorldServices, _self, [cap, draft]) as ReturnType<
        AuthorityOriginalAttackNative['planningWorldServices']
      >
      return services.terrain
    },
    h: OriginalAttackMoveUpdateHost<object, object> = {
      guard: body => draft.guard(body),
      actorPresent: () => context.frame.self.low !== 0 || context.frame.self.high !== 0,
      assertionFailed: (_line, expression) => fail('native movement-update assertion: ' + expression),
      abortMissingFloatingGoal: () => missing('floating goal44 assertion termination'),
      isPc: () => (_self._p_field(scope, o.actor, 0x14f, draft) === 15 ? 1 : 0),
      slotFlags: () => read.slotFlags(),
      setSlotFlags: flags => read.setSlotFlags(flags),
      location: () => scope.location(o.actor),
      currentAid: () => _self._p_field(scope, o.actor, 1, draft),
      animation,
      pathByte,
      pathIndex: () => read.readScratch().path.index,
      pathCount: () => read.readScratch().path.count,
      setPathIndex: index => {
        const scratch = read.readScratch()
        read.stageScratch({ ...scratch, path: { ...scratch.path, index } })
      },
      pathFlags: () => read.readScratch().path.flags,
      setPathFlags: flags => {
        const scratch = read.readScratch()
        read.stageScratch({ ...scratch, path: { ...scratch.path, flags } })
      },
      pathFrom: () => read.readScratch().path.from,
      legacyNetworkFlags: () => _self._p_owners().legacyNetworkFlags,
      distance: () => missing('4B96F0 legacy desync distance'),
      logDesyncDistance: () => missing('legacy distance diagnostic'),
      logDesyncPath: () => missing('legacy path diagnostic'),
      pathLocationAt: () => missing('437C50 desync location'),
      logDesyncInterrupt: () => missing('legacy interruption diagnostic'),
      concealed: () => _self._p_pathConcealed(scope, draft),
      setAnimation,
      setFrame: (aid, value) => {
        check(value === 0, 'native frame zero required')
        return (critterWord(aid) & ~(31 << 14)) >>> 0
      },
      setDirection: (aid, direction) => {
        check(Number.isInteger(direction) && direction >= 0 && direction <= 7, 'native rotation required')
        return ((critterWord(aid) & ~(7 << 11)) | (direction << 11)) >>> 0
      },
      setCurrentAid: aid => {
        if ((word(_self._p_field(scope, o.actor, 0x13, draft)) & 1) === 0) _self._p_stage(token, draft, 'currentAid', aid)
      },
      teleport: () => missing('4EDF20 legacy desync relocation'),
      interrupt: () => missing('44E2C0 movement interruption'),
      selectMove: (aid, run) =>
        originalAttackSelectMoveAnimation(
          {
            guard: body => draft.guard(body),
            concealed: () => _self._p_pathConcealed(scope, draft),
            concealmentTier: skill => {
              const type = _self._p_field(scope, o.actor, 0x14f, draft)
              return type === 15 || _self._p_field(scope, o.actor, 0x14f, draft) === 16
                ? (i32(scope.intArrayField(o.actor, 0xdd, skill)) >> 6) & 3
                : 0
            },
            stackDepth: () => context.depth,
            currentFatigue: () => scope.resources().fatiguePoints,
            setAnimation,
            clearRunRequest: () => read.setSlotFlags((read.slotFlags() & ~0x40) >>> 0),
          },
          aid,
          run,
        ).aid,
      actorSpellFlags: () => _self._p_field(scope, o.actor, 0x14, draft),
      floatingGoalHeight: () => missing('44E5F0 Floating goal44'),
      setVerticalOffset: value => {
        check(
          value === 0 && (_self._p_candidate(draft).spellFlags & 2) === 0,
          'Floating vertical presentation requires its separate client/goal owner',
        )
      },
      advanceArtFrame: () => _self._p_advanceMotionFrame(token, scope, cap, draft, o),
      offsetX: () => _self._p_field(scope, o.actor, 3, draft),
      offsetY: () => _self._p_field(scope, o.actor, 4, draft),
      invisible: () => {
        const type = _self._p_field(scope, o.actor, 0x14f, draft)
        return type === 15 || _self._p_field(scope, o.actor, 0x14f, draft) === 16
          ? (word(_self._p_field(scope, o.actor, 0xda, draft)) & 0x2000800c) !== 0
            ? 1
            : 0
          : 0
      },
      clipFramesPerSecond: aid => _self._p_moveClip(cap, draft, aid).rawFps,
      artFrame: aid => (critterWord(aid) >>> 14) & 31,
      footstepSound: kind =>
        lookupOriginalActorSound(
          {
            guard: body => draft.guard(body),
            objectType: id => {
              check(id === read.actorId, 'actual moving Source sound actor required')
              return _self._p_field(scope, o.actor, 0x14f, draft)
            },
            currentPc: () => _self._p_localPc(draft),
            objectFlags: () => missing('sound flags without an actual local-PC allocation'),
            currentAid: id => {
              check(id === read.actorId, 'actual Source sound current word required')
              return word(_self._p_field(scope, o.actor, 1, draft))
            },
            location: id => {
              check(id === read.actorId, 'actual Source sound LOCATION required')
              return scope.location(o.actor)
            },
            terrainSoundType: at =>
              readOriginalRouteTerrainSoundType(terrain(), _self._p_moveMapId(cap, draft), [at.high, at.low]),
            random,
          },
          read.actorId,
          kind,
        ),
      playFootstep: (sound, mode) => {
        check(
          Number.isInteger(sound) && sound >= -0x80000000 && sound <= 0x7fffffff && mode === 1,
          'actual movement sound operands required',
        )
        check(
          readAuthorityOriginalNativeSoundPolicy(o.world, _self, draft) === 'server-muted-v1',
          'Native footstep playback requires its actual presentation owner',
        )
      },
      reachedCenter: originalAttackReachedCenter,
      extraTarget: () => read.readScratch().extraTarget,
      setExtraTarget: extraTarget => read.stageScratch({ ...read.readScratch(), extraTarget }),
      adjacent: (at, direction) => _self._p_moveAdjacent(cap, draft, at, direction),
      queryLocation: (at, mask) => {
        check(mask === 0x20000, 'actual movement Trap mask required')
        const rows = _self._p_moveTrapQuery(cap, draft, at),
          query = freeze({})
        queries.set(query, rows)
        return query
      },
      handles: query => {
        const rows = queries.get(query)
        check(rows, 'actual open movement Trap query required')
        return rows
      },
      cleanupQuery: query => {
        check(queries.delete(query), 'actual open movement Trap query cleanup required')
      },
      invokeTrapUse: () => missing('41980 Trap Use1'),
      actorCritterFlags2: () => _self._p_field(scope, o.actor, 0xdb, draft),
      slipperyTerrain: at =>
        readOriginalRouteTerrainSlippery(terrain(), _self._p_moveMapId(cap, draft), [at.high, at.low]),
      effectiveDexterity: () => readAuthorityResourceSourceNpcMotionTerms(o.resources, o.actor, draft).dexterity,
      random,
      previousAid: () => {
        check(context.frame.previousWord !== undefined, 'actual native frame50 original word required')
        return word(context.frame.previousWord)
      },
      resetScreenOffset: (x, y) => {
        check(
          x === 0 && y === 0 && (_self._p_candidate(draft).spellFlags & 2) === 0,
          'Floating reset requires its actual vertical owner',
        )
        if ((word(_self._p_field(scope, o.actor, 0x13, draft)) & 1) === 0)
          _self._p_stage(token, draft, 'screenOffset', [0, 0])
      },
      fall: () => missing('435A90 fall action'),
      stackDepth: () => context.depth,
      currentFatigue: () => scope.resources().fatiguePoints,
      requestEffort: effort => {
        check(effort === 1 || effort === 2, 'actual native effort required')
        check(
          readAuthorityOriginalAttackActionMode(o.world, _self, cap, draft) === 0,
          'active movement effort accounting unsupported',
        )
        return 1
      },
      normalizeLocation: (at, offset) => _self._p_normalizeMove(cap, draft, at, offset),
      setLocation: (at, offset) => _self._p_setMovementLocation(token, scope, cap, draft, o, at, offset),
      replicateMove: () => missing('5295F0 legacy movement replication'),
      cameraCoordinates: () => missing('4B8940 PC camera coordinates'),
      cameraHorizontalLimit: () => missing('00596038 camera bound'),
      cameraVerticalLimit: () => missing('00596030 camera bound'),
      panCamera: () => missing('4B8CE0 PC camera'),
      stopMotion: () => _self._p_continueMovement(token, read, scope, draft, o),
      clipLookupFailed: () => missing('ART lookup-failure logging'),
      setPauseTime: frameIntervalMs => read.stageScratch({ ...read.readScratch(), frameIntervalMs }),
      pauseTime: () => read.readScratch().frameIntervalMs,
      actorType: () => _self._p_field(scope, o.actor, 0x14f, draft),
      frameInterval: () =>
        originalAttackMoveFrameInterval({
          guard: body => draft.guard(body),
          clipFramesPerSecond: aid => _self._p_moveClip(cap, draft, aid).rawFps,
          artType: aid => word(aid) >>> 28,
          actorSpellFlags: () => _self._p_field(scope, o.actor, 0x14, draft),
          bodyType: aid => (critterWord(aid) >>> 24) & 7,
          animation,
          creatureType: aid => critterWord(aid) & 15,
          effectiveSpeed: () => _self._p_moveSpeed(scope, draft),
          currentAid: () => _self._p_field(scope, o.actor, 1, draft),
        }),
      setFrameInterval: frameIntervalMs => read.stageScratch({ ...read.readScratch(), frameIntervalMs }),
    }
  try {
    return originalAttackUpdateMove(h)
  } finally {
    check(queries.size === 0, 'movement Trap query leaked its borrow')
  }
}

export function _m__p_clearSelectedFlee(_self: AuthorityOriginalAttackNative, read: AuthorityOriginalAttackCallbackReading, draft: ScriptTransactionDraft): 0 | 1 {
  const context = read.context,
    event = read.event
  check(
    context &&
      context.frame.goal === 52 &&
      context.state.frames[0]?.goal === 25 &&
      context.state.process?.origin === 'event' &&
      context.state.process.phase === 'callback' &&
      ((read.port === 'stopFleeAction' && context.state.currentState === 6) ||
        (read.port === 'planFlee' &&
          context.state.currentState === 4 &&
          (read.readScratch().path.flags & 0x20) !== 0)) &&
      event?.continuation &&
      event.key === read.cell.key &&
      event.lane === 'attack' &&
      event.subject === read.actorId &&
      read.cell.subject === read.actorId,
    'actual selected stop or positive partial flee callback required',
  )
  const slots = () => {
    const found = read.commonGoal(read.actorId)
    check(
      found &&
        found.cell.key === read.cell.key &&
        found.cell.slot === read.cell.slot &&
        found.cell.generation === read.cell.generation &&
        found.cell.allocationSerial === read.cell.allocationSerial &&
        found.flags === read.slotFlags() &&
        found.depth === context.depth &&
        found.rootGoal === 25 &&
        found.currentGoal === 52,
      'actual current flee allocation and mutable frame required',
    )
    return [
      {
        slot: found.cell.slot,
        idSlot: found.cell.slot,
        flags: found.flags,
        goalDepth: found.depth,
        actor: context.state.frames[0]!.self,
        rootGoal: found.rootGoal,
        currentGoal: found.currentGoal,
      },
    ]
  }
  return interruptOriginalActorGoalsOfType(context.frame.self, 25, -1, [], {
    guard: body => draft.guard(body),
    slots,
    interrupt: (requested, priority) => {
      const current = slots()[0]!
      check(
        priority === 6 &&
          requested.slot === current.slot &&
          requested.flags === current.flags &&
          requested.goalDepth === current.goalDepth &&
          requested.rootGoal === current.rootGoal &&
          requested.currentGoal === current.currentGoal,
        'actual matching flee interruption row required',
      )
      const h = readOriginalAttackGoalTable(52).header,
        decision = decideOriginalActorGoalInterrupt(current, priority, 0, read.cell.slot, [
          { goal: 52, priority: h[1]!, header8: h[2]!, aliases: [h[5]!, h[6]!, h[7]!] },
        ])
      check(
        decision.action === 'mark-current' && decision.nativeReturn === 1,
        'selected flee interruption must mark its own executing slot',
      )
      read.setSlotFlags(decision.flags)
      return decision.nativeReturn
    },
  })
}

export function _m__p_fleeRefreshHost(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback,
  read: AuthorityOriginalAttackCallbackReading,
  scope: AuthorityOriginalSourceAttackReadScope,
  draft: ScriptTransactionDraft,
  o: AuthorityOriginalAttackNativeBindings,
): OriginalNpcFleeRefreshHost {
  const actor = (id: string | null) => check(id === read.actorId, 'actual Native flee refresh actor required')
  return {
    guard: body => draft.guard(body),
    intField: (id, field) => {
      actor(id)
      return _self._p_field(scope, o.actor, field, draft)
    },
    reactionMode: id => {
      actor(id)
      return readOriginalNpcThreatMode(
        {
          guard: body => draft.guard(body),
          intField: (who, field) => {
            actor(who)
            return _self._p_field(scope, o.actor, field, draft)
          },
        },
        id,
      )
    },
    resetReactionMode: id => {
      actor(id)
      resetAuthorityOriginalNativeFleeMode(o.world, _self, token, draft)
    },
    clearGoalType: (id, goal, replacement) => {
      actor(id)
      check(goal === 25 && replacement === -1, 'actual4AF170 clear-goal tuple required')
      return _self._p_clearSelectedFlee(read, draft)
    },
    setCritterFlags: (id, value) => {
      actor(id)
      check(
        word(value) === (word(_self._p_field(scope, o.actor, 0xda, draft)) | 0x8000000) >>> 0,
        'actual4AF1D0 AI-refresh flag required',
      )
      _self._p_stage(token, draft, 'critterFlags', value)
    },
  }
}

export function _m__p_moveBegin(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback,
  read: AuthorityOriginalAttackCallbackReading,
  scope: AuthorityOriginalSourceAttackReadScope,
  draft: ScriptTransactionDraft,
  o: AuthorityOriginalAttackNativeBindings,
): number {
  check(
    read.context &&
      (read.context.frame.goal === 5 || read.context.frame.goal === 80 || read.context.frame.goal === 61),
    'actual Native movement-start frame required',
  )
  const context = read.context,
    cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
    critterWord = (aid: number) => {
      const value = word(aid)
      check(value >>> 28 === 2, 'actual Source motion requires its sealed Critter ART family')
      return value
    },
    animation = (aid: number) => (critterWord(aid) >>> 6) & 31,
    setAnimation = (aid: number, value: number) => {
      check(Number.isInteger(value) && value >= 0 && value <= 31, 'native animation index required')
      return ((critterWord(aid) & ~(31 << 6)) | (value << 6)) >>> 0
    },
    unsupported = (name: string): never =>
      fail('reached movement-start ' + name + ' requires its genuine native owner'),
    host: OriginalAttackMoveBeginHost = {
      guard: body => draft.guard(body),
      slotFlags: () => read.slotFlags(),
      setSlotFlags: value => read.setSlotFlags(value),
      actorPresent: () => context.frame.self.low !== 0 || context.frame.self.high !== 0,
      assertionFailed: (_line, expression) => fail('native movement-start assertion: ' + expression),
      actorSpellFlags: () => _self._p_field(scope, o.actor, 0x14, draft),
      actorType: () => _self._p_field(scope, o.actor, 0x14f, draft),
      actorCritterFlags: () => _self._p_field(scope, o.actor, 0xda, draft),
      currentAid: () => _self._p_field(scope, o.actor, 1, draft),
      animation,
      concealed: () => _self._p_pathConcealed(scope, draft),
      setAnimation,
      storePreviousAid: aid => {
        context.frame.previousWord = word(aid)
      },
      selectMove: (aid, run) =>
        originalAttackSelectMoveAnimation(
          {
            guard: body => draft.guard(body),
            concealed: () => _self._p_pathConcealed(scope, draft),
            concealmentTier: skill => {
              const type = _self._p_field(scope, o.actor, 0x14f, draft)
              return type === 15 || _self._p_field(scope, o.actor, 0x14f, draft) === 16
                ? (i32(scope.intArrayField(o.actor, 0xdd, skill)) >> 6) & 3
                : 0
            },
            stackDepth: () => context.depth,
            currentFatigue: () => scope.resources().fatiguePoints,
            setAnimation,
            clearRunRequest: () => read.setSlotFlags((read.slotFlags() & ~0x40) >>> 0),
          },
          aid,
          run,
        ),
      requestEffort: effort => {
        check(effort === 1 || effort === 2, 'actual selected movement effort required')
        check(
          readAuthorityOriginalAttackActionMode(o.world, _self, cap, draft) === 0,
          'active movement effort accounting unsupported',
        )
        return 1
      },
      interrupt: () => unsupported('effort interruption'),
      actionMode: () => {
        check(
          readAuthorityOriginalAttackActionMode(o.world, _self, cap, draft) === 0,
          'active movement action mode unsupported',
        )
        return 0
      },
      pathByte: index => {
        const p = read.readScratch().path
        check(
          Number.isInteger(index) && index >= 0 && index < p.directions.length,
          'actual movement path byte required',
        )
        const v = p.directions[index]!
        check(Number.isInteger(v) && v >= 0 && v <= 255, 'actual unsigned path storage required')
        return (v << 24) >> 24
      },
      pathFlags: () => read.readScratch().path.flags,
      pathIndex: () => read.readScratch().path.index,
      pathCount: () => read.readScratch().path.count,
      setPathIndex: index => {
        const scratch = read.readScratch()
        read.stageScratch({ ...scratch, path: { ...scratch.path, index } })
      },
      setPathFlags: flags => {
        const scratch = read.readScratch()
        read.stageScratch({ ...scratch, path: { ...scratch.path, flags } })
      },
      setDirection: (aid, direction) => {
        check(Number.isInteger(direction) && direction >= 0 && direction <= 7, 'native move direction required')
        return ((critterWord(aid) & ~(7 << 11)) | (direction << 11)) >>> 0
      },
      setFrame: (aid, frame) => {
        check(frame === 0, 'native move frame zero required')
        return (critterWord(aid) & ~(31 << 14)) >>> 0
      },
      setCurrentAid: aid => {
        //425760 follows this write in42E9B0. Retain its real pre-write
        //Server/scene identity now, as frame advancement does. A changed
        //art word cannot mint a replacement planning identity later.
        if (read.slotFlags() & 0x400) {
          apply(nativeWorldServices, _self, [cap, draft])
          _self._p_planningMovementImage(cap, draft)
        }
        _self._p_stage(token, draft, 'currentAid', aid)
      },
      location: () => scope.location(o.actor),
      adjacent: (at, direction) => _self._p_moveAdjacent(cap, draft, at, direction),
      setExtraTarget: extraTarget => read.stageScratch({ ...read.readScratch(), extraTarget }),
      artRotation: originalActorSceneryArtRotation,
      nextTileInterrupt: (at, next, direction) => _self._p_slot400Interrupt(scope, cap, draft, at, next, direction),
      clipFramesPerSecond: aid => _self._p_moveClip(cap, draft, aid).rawFps,
      clipLookupFailed: () => unsupported('ART lookup-failure logging'),
      setPauseTime: frameIntervalMs => read.stageScratch({ ...read.readScratch(), frameIntervalMs }),
      pauseTime: () => read.readScratch().frameIntervalMs,
      frameInterval: () =>
        originalAttackMoveFrameInterval({
          guard: body => draft.guard(body),
          clipFramesPerSecond: aid => _self._p_moveClip(cap, draft, aid).rawFps,
          artType: aid => word(aid) >>> 28,
          actorSpellFlags: () => _self._p_field(scope, o.actor, 0x14, draft),
          bodyType: aid => (critterWord(aid) >>> 24) & 7,
          animation,
          creatureType: aid => critterWord(aid) & 15,
          effectiveSpeed: () => _self._p_moveSpeed(scope, draft),
          currentAid: () => _self._p_field(scope, o.actor, 1, draft),
        }),
      setFrameInterval: frameIntervalMs => read.stageScratch({ ...read.readScratch(), frameIntervalMs }),
      remainingActionPoints: () => unsupported('turn action points'),
      stopMotion: () => unsupported('turn430FC0'),
      shouldStopAtLocation: () => unsupported('turn427110'),
      setLocation: () => unsupported('turn43E770'),
      setFrameTarget: () => unsupported('turn frame LOCATION'),
      setGoalLocation: () => unsupported('turn slot LOCATION'),
    }
  return originalAttackBeginMove(host)
}

export function _m__p_releaseAttack(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback,
  read: AuthorityOriginalAttackCallbackReading,
  scope: AuthorityOriginalSourceAttackReadScope,
  draft: ScriptTransactionDraft,
  o: AuthorityOriginalAttackNativeBindings,
): number {
  check(
    read.port === 'release' &&
      read.context?.frame.goal === 19 &&
      read.context.state.currentState === 7 &&
      read.context.state.process?.phase === 'callback' &&
      read.target &&
      read.target === scope.target() &&
      read.targetId === read.target.sourcePath,
    'actual selected42A630 actor/target release required',
  )
  readOriginalAttackReleaseScope(read.context)
  const selectedTarget = read.target,
    cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
    known = new Map<string, AuthorityEntity>([
      [read.actorId, o.actor],
      [read.targetId, selectedTarget],
    ]),
    entity = (id: OriginalCombatObjectId) => {
      check(id !== null && known.has(id), 'actual selected release operand required')
      return known.get(id)!
    },
    samePair = (source: OriginalCombatObjectId, target: OriginalCombatObjectId) =>
      check(source === read.actorId && target === read.targetId, 'actual Source release pair required'),
    field = (id: OriginalCombatObjectId, key: number) => _self._p_field(scope, entity(id), key, draft),
    services = () =>
      apply(nativeWorldServices, _self, [cap, draft]) as ReturnType<
        AuthorityOriginalAttackNative['planningWorldServices']
      >,
    item: OriginalAttackItemHost = { guard: body => draft.guard(body), intField: field },
    releaseReading = () =>
      context
        ? freeze({
            context: freeze({ ...context, damage: freeze([...context.damage]) }),
            ammoConsumed,
            soundId,
            notificationReadings: freeze([...notificationReadings]),
            aptitudeReadings: freeze([...aptitudeReadings]),
            skillReadings: freeze([...skillReadings]),
            armorClassReadings: freeze([...armorClassReadings]),
            perceptionReadings: freeze([...perceptionReadings]),
            rangedModifierReadings: freeze([...rangedModifierReadings]),
            skillRandomReadings: freeze([...skillRandomReadings]),
            specialEffectReadings: freeze([...specialEffectReadings]),
            constitutionSaves: freeze([...constitutionSaveReadings]),
            skillResultReadings: freeze([...skillResultReadings]),
            fateReadings: freeze([...fateReadings]),
            rangedReleaseReadings: freeze([...rangedReleaseReadings]),
            projectileReadings: freeze([...projectileReadings]),
            pendingProjectileReadings: freeze([...pendingProjectileReadings]),
            projectileGoalReadings: freeze([...projectileGoalReadings]),
            projectileOperandReadings: freeze([...projectileOperandReadings]),
            projectileWeaponReadings: freeze([...projectileWeaponReadings]),
            projectileSubmissionReadings: freeze([...projectileSubmissionReadings]),
            weaponEffectReadings: freeze([...weaponEffectReadings]),
            projectileTrajectoryReadings: freeze([...projectileTrajectoryReadings]),
            projectileArtReadings: freeze([...projectileArtReadings]),
            projectileArtPreparationReadings: freeze([...projectileArtPreparationReadings]),
            projectilePresentationReadings: freeze([...projectilePresentationReadings]),
          })
        : null,
    missing = (name: string): never => {
      throw Object.assign(
        new Error('Original Source attack release: ' + name + ' requires its genuine operation owner'),
        { code: 'UNSUPPORTED_ORIGINAL_SOURCE_ATTACK', nativeAttackRelease: releaseReading() },
      )
    }
  const notificationReadings: ReturnType<typeof notifyAuthorityOriginalNativeAttack>[] = []
  const aptitudeReadings: Readonly<{ id: string; value: number; sectorAdjustment: number }>[] = [],
    aptitude = (id: string) => {
      const reading = _self._p_sourceAptitude(scope, entity(id), draft)
      aptitudeReadings.push(freeze({ id, ...reading }))
      return reading.value
    }
  const armorClassReadings: Readonly<{ id: string; reading: OriginalPcArmorClassReading }>[] = []
  const perceptionReadings: Readonly<{
    observer: OriginalCombatObjectId
    subject: OriginalCombatObjectId
    kind: 'sight' | 'hearing'
    value: number
  }>[] = []
  const perceive = (observer: OriginalCombatObjectId, subject: OriginalCombatObjectId, kind: 'sight' | 'hearing') => {
    const value = _self._p_targetPerception(token, scope, entity(observer), entity(subject), kind, draft)
    perceptionReadings.push(freeze({ observer, subject, kind, value }))
    return value
  }
  const rangedModifierReadings: Readonly<{
    kind: 'distance' | 'range' | 'perception' | 'ray' | 'pointLight' | 'objectColor' | 'brightness' | 'invertedVision'
    value: number
    blocker?: string | null
    word?: number
    id?: OriginalCombatObjectId
  }>[] = []
  const fateReadings: Readonly<{ id: string; reading: ReturnType<typeof useAuthorityOriginalSourceAttackFate> }>[] =
    []
  const rangedReleaseReadings: Readonly<{
    operation: string
    value?: number
    id?: OriginalCombatObjectId
    location?: Readonly<{ low: number; high: number }>
  }>[] = []
  const projectileReadings: ReturnType<typeof readAuthorityPendingProjectile>[] = [],
    createdProjectiles = new Set<string>(),
    createdProjectilePresentations = new Map<
      string,
      ReturnType<typeof reserveAuthorityOriginalAttackProjectilePresentation>
    >(),
    createdProjectileReferences = new Map<string, ReturnType<typeof reserveAuthorityPendingProjectileReference>>(),
    pendingProjectileReadings: Readonly<{ reference: ReturnType<typeof readAuthorityPendingProjectileReference> }>[] =
      [],
    projectileGoalReadings: Readonly<{
      id: string
      data: ReturnType<AuthorityOriginalAttackCallbackReading['readProjectileGoal']>
    }>[] = []
  const weaponEffectReadings: Readonly<{
    component: 1
    contextFlags: number
    sourceId: string
    targetId: string
    weaponId: string
    basicPrototype: number
    index: number
    rotation: number
    empty: true
    nativeReturn: 0
  }>[] = []
  const projectileSubmissionReadings: ReturnType<
    AuthorityOriginalAttackCallbackReading['readProjectileGoalSubmission']
  >[] = []
  const projectileOperandReadings: Readonly<{
      id: string
      data: ReturnType<AuthorityOriginalAttackCallbackReading['readProjectileGoal']>
    }>[] = [],
    projectileWeaponReadings: Readonly<{ basicPrototype: number; key: number; value: number | null }>[] = []
  const projectileTrajectoryReadings: Readonly<{
    from: Readonly<{ low: number; high: number }>
    to: Readonly<{ low: number; high: number }>
    direction: number
    precision: 53
    profile: string
  }>[] = []
  const projectileArtReadings: Readonly<{
    beforeAid: number
    direction: number
    aid: number
    numberRangeExceeded: boolean
  }>[] = []
  const projectilePresentationReadings: ReturnType<typeof stageAuthorityOriginalAttackProjectileArt>[] = []
  const projectileArtPreparationReadings: NonNullable<ReturnType<typeof prepareAuthorityProjectileCurrentArt>>[] = []
  const skillResultReadings: Readonly<{ id: string; skill: number; nativeReturn: number; flags: number }>[] = []
  const specialEffectReadings: Readonly<{
    id: string
    reading: ReturnType<typeof readAuthorityResourceSourceSpecialFold>
  }>[] = []
  const constitutionSaveReadings: OriginalConstitutionSaveReading[] = []
  const skillRandomReadings: Readonly<{ low: number; high: number; value: number }>[] = []
  const skillReadings: Readonly<{
      kind: 'chance' | 'training'
      id: string
      skill: number
      packed: number
      level: number
      training: number
      chance: number
    }>[] = [],
    skillFacts = (id: string, skill: number) => {
      if (entity(id) === o.player) {
        check(skill === 1, 'only current Source PC Dodge is admitted')
        return readAuthorityOriginalSourceAttackPcDodge(o.world, _self, o.player, draft)
      }
      const who = entity(id)
      check(who === o.actor || who === read.target, 'actual selected NPC combat skill owner required')
      const selected = readOriginalCombatSkillId(skill),
        terms = readAuthorityResourceSourceCombatSkillTerms(o.resources, who, selected, draft)
      check(
        i32(scope.intArrayField(who, 0xdd, selected)) === terms.packed,
        'current Source combat skill catalog/metadata differs',
      )
      const facts = originalSourceCombatSkillFacts(
        terms,
        selected === 2 && (word(field(id, 0xda)) & 0x2000800c) !== 0,
      )
      return freeze({ ...facts, chance: originalNpcCombatSkillChance(facts) })
    },
    recordSkill = (kind: 'chance' | 'training', id: string, skill: number) => {
      const facts = skillFacts(id, skill),
        chance = facts.chance
      skillReadings.push(
        freeze({ kind, id, skill, packed: facts.packed, level: facts.level, training: facts.training, chance }),
      )
      return kind === 'chance' ? chance : facts.training
    },
    unavailable = (name: string): never => missing('4C8430 ' + name),
    skillHost: OriginalCombatSkillHost = {
      guard: body => draft.guard(body),
      processingMode: () => readAuthorityOriginalAttackProcessingMode(o.world, _self, cap, draft),
      chance: value => recordSkill('chance', value.userId, value.skill),
      training: (id, skill) => recordSkill('training', id, skill),
      objectType: id => field(id, 0x14f),
      intField: field,
      location: id => scope.location(entity(id)),
      effectiveStat: (id, stat) => {
        check(entity(id) === o.actor, 'actual NPC combat skill stat owner required')
        if (stat === 0) return readAuthorityResourceSourceNpcStrength(o.resources, o.actor, draft)
        if (stat === 5) {
          const value = readAuthorityResourceSourceNpcPerception(o.resources, o.actor, draft)
          rangedModifierReadings.push(freeze({ kind: 'perception', value }))
          return value
        }
        return unavailable('effective stat' + stat)
      },
      skillLevel: () => unavailable('backstab level'),
      adjustMagicValue: (itemId, actorId, value) => {
        entity(itemId)
        check(entity(actorId) === o.actor, 'actual item skill aptitude actor required')
        return originalItemAdjustedMagicValue(
          {
            complexity: () => field(itemId, 0x60),
            wearerType: () => field(actorId, 0x14f),
            aptitude: () => aptitude(actorId!),
          },
          value,
        )
      },
      weaponMinimumStrength: (itemId, actorId) => {
        check(entity(actorId) === o.actor && field(itemId, 0x14f) === 5, 'actual weapon strength operands required')
        const magic = field(itemId, 0x7c)
        check(field(itemId, 0x60) === 0, 'nonzero weapon strength aptitude requires461590 owner')
        const value = (magic + field(itemId, 0x7b)) | 0,
          flags = word(field(itemId, 0x70))
        if (flags & 8) return value
        const shield = scope.worn(1005)
        return flags & 4 ? (shield ? (value + 4) | 0 : value) : shield ? value : (value - 2) | 0
      },
      unconscious: id =>
        originalCritterIsUnconscious(entity(id), {
          guard: body => draft.guard(body),
          objectType: who => field(who.sourcePath, 0x14f),
          critterFlags: who => field(who.sourcePath, 0xda),
          currentFatigue: who => scope.resources(who).fatiguePoints,
        }),
      detectTarget: (observer, subject) => perceive(observer, subject, 'sight'),
      perceiveTarget: (observer, subject) => perceive(observer, subject, 'hearing'),
      hitLocationPenalty: () => unavailable('4B5F30 aimed hit location'),
      armorClass: id => {
        const target = entity(id)
        check(target === read.target, 'actual selected armor target required')
        const reading =
          target === o.player
            ? readAuthorityOriginalPcArmorClass(
                {
                  manager: o.manager,
                  map: o.map,
                  player: o.player,
                  engine: o.engine,
                  resources: o.resources,
                  ownership: o.ownership,
                },
                draft,
                () => aptitude(id),
              )
            : _self._p_npcArmorClass(scope, target, draft)
        armorClassReadings.push(freeze({ id, reading }))
        return reading.value
      },
      tileDistance: (from, to) => {
        const value = originalTalkDistance([from.low, from.high], [to.low, to.high])
        rangedModifierReadings.push(freeze({ kind: 'distance', value }))
        return value
      },
      weaponRange: (id, actorId, throwing) => {
        check(entity(actorId) === o.actor, 'actual range wielder required')
        if (throwing) return unavailable('4622A0 effective item weight')
        const value = _self._p_weaponRange(scope, entity(id) as ItemEntity, draft)
        rangedModifierReadings.push(freeze({ kind: 'range', value }))
        return value
      },
      ray: (id, at) => {
        check(
          entity(id) === o.actor &&
            context?.targetId === read.targetId &&
            at.low === context.targetLocation?.low &&
            at.high === context.targetLocation?.high,
          'actual combat skill ray operands required',
        )
        const value = _self._p_ray(selectedTarget, at, draft)
        rangedModifierReadings.push(freeze({ kind: 'ray', value: value.value, blocker: value.objectId }))
        return freeze({ blocker: value.objectId, penalty: value.value })
      },
      light: (id, at) => {
        check(
          entity(id) === read.target &&
            at !== undefined &&
            context?.targetId === read.targetId &&
            at.low === context.targetLocation?.low &&
            at.high === context.targetLocation?.high,
          'actual selected object-light target required',
        )
        const before = readAuthorityOriginalSourceNativeObjectColor(o.world, _self, read.target, draft),
          after =
            before.word & 0x02000000
              ? { ...before, refreshed: false }
              : refreshOriginalPointObjectColor({
                  renderWord: () => before.word,
                  color: () => before.color,
                  blitFlags: () => field(id, 9) >>> 0,
                  objectFlags: () => field(id, 0x13) >>> 0,
                  objectType: () => field(id, 0x14f),
                  writeAlpha: () => unavailable('442520 alpha13F state owner'),
                  fadeMask: () => unavailable('442520 fade-mask owner'),
                  pointColor: () => {
                    const reading = readAuthorityOriginalSourceAttackNativePointLight(
                      o.world,
                      _self,
                      selectedTarget,
                      at,
                      draft,
                    )
                    check(reading, 'native selected point query failed without color')
                    rangedModifierReadings.push(freeze({ kind: 'pointLight', value: reading.rgb }))
                    return {
                      rgb: reading.rgb,
                      outdoor: readAuthorityOriginalSourceNativeLightAmbient(o.world, _self, draft).outdoor,
                    }
                  },
                  // Explicit headless policy: no renderer debug force-single-color switch.
                  forceSingleColor: () => false,
                })
        if (before.word !== after.word || before.color !== after.color)
          stageAuthorityOriginalSourceNativeObjectColor(o.world, _self, read.target, draft, before, after)
        rangedModifierReadings.push(freeze({ kind: 'objectColor', value: after.color ?? -1, word: after.word }))
        check(after.color !== null, 'valid object color cache lacks its admitted145 value')
        const brightness = originalObjectBrightness24(after.color)
        rangedModifierReadings.push(freeze({ kind: 'brightness', value: brightness, word: after.word }))
        return brightness
      },
      invertedVision: id => {
        const value = originalCritterHasInvertedVision(id, {
          guard: body => draft.guard(body),
          objectType: who => field(who, 0x14f),
          pcBackground: who => field(who, 0x101),
          critterFlags2: who => field(who, 0xdb),
        })
        rangedModifierReadings.push(freeze({ kind: 'invertedVision', id, value: value ? 1 : 0 }))
        return value
      },
      currentItemHitPoints: id =>
        originalCurrentWeaponHitPoints({ guard: body => draft.guard(body), intField: field }, id),
      maximumItemHitPoints: id =>
        originalMaximumWeaponHitPoints({ guard: body => draft.guard(body), intField: field }, id),
      foldSpecial: (id, special, value) => {
        const reading = readAuthorityResourceSourceSpecialFold(o.resources, entity(id), special, value, draft)
        specialEffectReadings.push(freeze({ id, reading }))
        return reading.value
      },
      roll: (low, high) => {
        check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved combat skill RNG required')
        const value = draft.random(low, high)
        skillRandomReadings.push(freeze({ low, high, value }))
        return value
      },
    },
    invokeSkill = (value: Readonly<OriginalCombatSkillContext>) => {
      const result = performOriginalCombatSkill(skillHost, value)
      skillResultReadings.push(freeze({ id: value.userId, skill: value.skill, ...result }))
      return result
    }
  const projectileOwner = () => {
      const owner = services().projectiles?.deref()
      if (!owner) return missing('ranged release projectile birth5028 content')
      assertAuthorityProjectileBirthOwner(owner, o.manager, o.engine, o.ownership)
      return owner
    },
    projectile = (id: string) => {
      check(createdProjectiles.has(id), 'actual projectile created by this release required')
      return projectileOwner()
    },
    rangedRead = (operation: string, value: number, id?: OriginalCombatObjectId) => {
      rangedReleaseReadings.push(freeze({ operation, value, ...(id === undefined ? {} : { id }) }))
      return value
    },
    ranged: OriginalRangedReleaseHost = {
      guard: body => draft.guard(body),
      random: (low, high) => {
        check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved ranged-release RNG required')
        return draft.random(low, high)
      },
      objectType: id => {
        const type = rangedRead('objectType', field(id, 0x14f), id)
        return type === 5
          ? 'Weapon'
          : type === 15
            ? 'Pc'
            : type === 16
              ? 'Npc'
              : missing('ranged release object type' + type)
      },
      currentAid: id => rangedRead('currentAid', field(id, 1) >>> 0, id),
      aidRotation: aid => rangedRead('aidRotation', originalActorSceneryArtRotation(aid)),
      location: id => {
        const at = scope.location(entity(id))
        rangedReleaseReadings.push(freeze({ operation: 'location', id, location: freeze({ ...at }) }))
        return at
      },
      weaponMissileAid: id => rangedRead('weaponMissileAid', field(id, 0x7f) >>> 0, id),
      weaponFlags: id => rangedRead('weaponFlags', field(id, 0x70) >>> 0, id),
      makeSceneryAid: () => rangedRead('makeSceneryAid', originalDefaultRangedSceneryAid()),
      skillLevel: (id, skill) => {
        check(id !== null, 'actual ranged skill source required')
        return rangedRead('skillLevel', skillFacts(id, skill).level, id)
      },
      trainingLevel: (id, skill) => {
        check(id !== null, 'actual ranged training source required')
        return rangedRead('trainingLevel', recordSkill('training', id, skill), id)
      },
      distance: () => missing('ranged release signed64 scatter distance'),
      locationInRange: () => missing('ranged release scatter location'),
      processingAllowed: () => {
        const environment = readAuthorityOriginalAttackRangedEnvironment(o.world, _self, cap, draft),
          allowed = originalRangedProcessingAllowed(environment.multiplayerFlags, environment.activeThreads)
        rangedRead('processingAllowed', allowed ? 1 : 0)
        return allowed
      },
      multiplayerFlags: () =>
        rangedRead(
          'multiplayerFlags',
          readAuthorityOriginalAttackRangedEnvironment(o.world, _self, cap, draft).multiplayerFlags,
        ),
      createProjectile: (basicPrototype, at) => {
        check(basicPrototype === 5028, 'actual24F0 basic projectile prototype required')
        rangedReleaseReadings.push(
          freeze({ operation: 'createProjectile', value: basicPrototype, location: freeze({ ...at }) }),
        )
        check(o.actor.map.id, 'actual projectile Source map ID required')
        const id = createAuthorityProjectileBirth(
          projectileOwner(),
          basicPrototype,
          o.actor.map.id,
          [at.high, at.low],
          draft,
        )
        createdProjectileReferences.set(
          id,
          reserveAuthorityPendingProjectileReference(o.references, projectileOwner(), id, draft),
        )
        createdProjectiles.add(id)
        createdProjectilePresentations.set(
          id,
          reserveAuthorityOriginalAttackProjectilePresentation(o.world, _self, cap, projectileOwner(), id, draft),
        )
        return id
      },
      setProjectileDamageFlags: (id, value) =>
        stageAuthorityProjectileCombatWord(projectile(id), id, 'flagsCombatDamage', value, draft),
      setProjectileHitLocation: (id, value) =>
        stageAuthorityProjectileCombatWord(projectile(id), id, 'hitLoc', value, draft),
      setProjectileWeapon: (id, weaponId) =>
        stageAuthorityProjectileWeapon(
          projectile(id),
          id,
          weaponId === null ? null : (entity(weaponId) as ItemEntity),
          draft,
        ),
      setBlitFlags: () => missing('projectile blit flags'),
      critterFlags2: id => field(id, 0xdb),
      setCritterFlags2: (id, value) => {
        check(entity(id) === o.actor, 'actual returning weapon actor required')
        _self._p_stage(token, draft, 'critterFlags2', value)
      },
      setProjectileFlags: (id, value) =>
        stageAuthorityProjectileCombatWord(projectile(id), id, 'flagsCombat', value, draft),
      startProjectile: request => {
        check(
          request.sourceId === read.actorId &&
            request.targetId === context?.targetId &&
            request.weaponId === context?.weaponId,
          'actual selected projectile startup operands required',
        )
        const target =
          request.targetId === read.targetId
            ? read.target
            : request.targetId === read.actorId && criticalMissResolved
              ? o.actor
              : null
        check(
          context && target && context.originalTargetId === read.targetId,
          'projectile recipient requires the actual original target or resolved critical-miss attacker',
        )
        check(_self._p_projectileStart === null, 'projectile startup cannot reenter')
        const owner = projectile(request.projectileId)
        projectileReadings.push(readAuthorityPendingProjectile(owner, request.projectileId, draft))
        const reference = createdProjectileReferences.get(request.projectileId)
        check(reference, 'actual constructor-issued projectile Reference required')
        const reading = readAuthorityPendingProjectileReference(o.references, reference, draft)
        pendingProjectileReadings.push(freeze({ reference: reading }))
        services()
        //24F0 ignores435870's status. Keep this void mutation boundary;
        //returning its scalar would violate the release host contract.
        const startup = { token, draft, request, context, target }
        _self._p_projectileStart = startup
        try {
          startOriginalCombatProjectile(
            {
              guard: body => draft.guard(body),
              interrupt: (id, p, s, f) => {
                check(id === request.projectileId, 'actual projectile interruption subject required')
                return read.interruptProjectile(id, reference, cap, p, s, f)
              },
              initializeGoal: (id, goal) => {
                check(id === request.projectileId, 'actual projectile constructor subject required')
                const frame = read.prepareProjectileGoal(id, reference, cap, goal)
                if (frame) projectileGoalReadings.push(freeze({ id, data: read.readProjectileGoal(frame) }))
                return frame
              },
              location: id => scope.location(entity(id)),
              trajectoryDirection: (from, to) => {
                const numeric = readAuthorityOriginalAttackRangedEnvironment(o.world, _self, cap, draft).trajectory,
                  direction = originalProjectileTrajectoryDirection(from, to, numeric.projection, numeric.precision)
                projectileTrajectoryReadings.push(
                  freeze({
                    from: freeze({ ...from }),
                    to: freeze({ ...to }),
                    direction,
                    precision: numeric.precision,
                    profile: numeric.profile,
                  }),
                )
                services()
                return direction
              },
              orientMissileAid: (beforeAid, direction) => {
                services()
                const oriented = orientOriginalProjectileArt(beforeAid, direction)
                projectileArtReadings.push(freeze({ beforeAid, direction, ...oriented }))
                services()
                return oriented.aid
              },
              setCurrentAid: (id, aid) => {
                check(id === request.projectileId, 'actual pending projectile CurrentAid subject required')
                services()
                const presentation = createdProjectilePresentations.get(id)
                check(presentation, 'actual constructor-issued projectile presentation required')
                const reading = stageAuthorityOriginalAttackProjectileArt(
                  o.world,
                  _self,
                  cap,
                  presentation,
                  projectile(id),
                  id,
                  aid,
                  draft,
                )
                projectilePresentationReadings.push(reading)
                if (reading.preparation) projectileArtPreparationReadings.push(reading.preparation)
                services()
              },
              currentAid: id => field(id, 1) >>> 0,
              aidRotation: originalActorSceneryArtRotation,
              writeGoalOperands: (frame, operands) => {
                check(operands === request, 'actual startup operands required')
                read.writeProjectileGoalOperands(frame, operands)
                projectileOperandReadings.push(
                  freeze({ id: request.projectileId, data: read.readProjectileGoal(frame) }),
                )
              },
              objectType: id => field(id, 0x14f),
              weaponBasicPrototype: id => {
                check(id === request.weaponId, 'actual startup weapon required')
                const weapon = entity(id) as ItemEntity,
                  facts = scope.weapon(weapon)
                check(facts && facts.prototypeId === weapon.base.prototype, 'actual Source weapon prototype required')
                return facts.prototypeId - 20
              },
              weaponProjectileValue: key => {
                services()
                const weapon = entity(request.weaponId) as ItemEntity,
                  facts = scope.weapon(weapon)
                check(facts, 'actual startup weapon facts required')
                const basicPrototype = facts.prototypeId - 20
                check(
                  key === ((Math.imul(basicPrototype, 5) - 0x75bf) | 0),
                  'actual startup weapon component key required',
                )
                const content = readAuthorityOriginalAttackWeaponEyeCandyContent(o.world, _self, token, draft),
                  value = readOriginalWeaponProjectileSpeed(content, key)
                projectileWeaponReadings.push(freeze({ basicPrototype, key, value }))
                services()
                return value
              },
              setGoalWeaponValue: (frame, value) => {
                read.setProjectileGoalWeaponValue(frame, value)
                projectileOperandReadings.push(
                  freeze({ id: request.projectileId, data: read.readProjectileGoal(frame) }),
                )
              },
              submitGoal: (frame, output) => {
                check(output === 0x5a1908, 'actual projectile AnimID output required')
                const result = read.submitProjectileGoal(frame)
                if (result === 1) projectileSubmissionReadings.push(read.readProjectileGoalSubmission(frame))
                return result
              },
            },
            request,
          )
        } finally {
          _self._p_projectileStart = null
        }
      },
    }
  let context: OriginalCombatContext | undefined,
    ammoConsumed: boolean | undefined,
    soundId: number | undefined,
    resolvedReturn: number | undefined,
    criticalMissResolved = false
  const critical: OriginalCriticalEffectsHost = {
    guard: body => draft.guard(body),
    multiplayerFlags: () => readAuthorityOriginalAttackRangedEnvironment(o.world, _self, cap, draft).multiplayerFlags,
    intField: field,
    location: id => scope.location(entity(id)),
    adjustedMagicValue: (weapon, actor, value) => {
      entity(weapon)
      check(entity(actor) === o.actor, 'actual critical-effect aptitude wielder required')
      return originalItemAdjustedMagicValue(
        {
          complexity: () => field(weapon, 0x60),
          wearerType: () => field(actor, 0x14f),
          aptitude: () => aptitude(actor!),
        },
        value,
      )
    },
    foldSpecial: (id, special, value) => {
      check(id !== null, 'actual critical-effect stat source required')
      const reading = readAuthorityResourceSourceSpecialFold(o.resources, entity(id), special, value, draft)
      specialEffectReadings.push(freeze({ id, reading }))
      return reading.value
    },
    random: (low, high) => {
      check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved critical-effect RNG required')
      return draft.random(low, high)
    },
    //465CA0 reads the visual-effect field7D, NOT a prototype number.
    weaponVisualEffectId: id => (id === null ? 10000 : field(id, 0x14f) === 5 ? field(id, 0x7d) : 10000),
    worn: (id, slot) => {
      const who = entity(id)
      check(
        who === o.actor || (who === selectedTarget && who === o.player),
        'actual critical recipient equipment owner required',
      )
      const selected = who === o.actor ? scope.worn(slot) : scope.targetWorn(slot)
      if (selected) known.set(selected.sourcePath, selected)
      return selected?.sourcePath ?? null
    },
    savingThrow: (id, stat, modifier) => {
      const who = entity(id),
        pc = who === o.player && who === selectedTarget
      check(stat === 2 && (who === o.actor || pc), 'actual selected Source Constitution save required')
      let current = 0,
        maximum = 0,
        minimum = 0,
        roll = 0
      const saved = originalConstitutionSavingThrow(
        {
          guard: body => draft.guard(body),
          currentConstitution: () =>
            (current = pc
              ? readAuthorityResourceSourcePcConstitution(o.resources, who, 'current', draft)
              : readAuthorityResourceSourceNpcConstitution(o.resources, o.actor, draft)),
          maximumConstitution: () => {
            if (pc) return (maximum = readAuthorityResourceSourcePcConstitution(o.resources, who, 'maximum', draft))
            const race = scope.intArrayField(o.actor, 0xdc, 27)
            return (maximum = race === 1 || race === 6 ? 21 : race === 10 ? 22 : 20)
          },
          minimumConstitution: () =>
            (minimum = pc ? readAuthorityResourceSourcePcConstitution(o.resources, who, 'minimum', draft) : 1),
          random: (low, high) => {
            check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved Constitution RNG required')
            return (roll = draft.random(low, high))
          },
        },
        modifier,
      )
      // Diagnostic scalars only: no repeated stat/RNG queries and no entity
      // references. Publication follows the successful gameplay transaction.
      constitutionSaveReadings.push(freeze({ id: who.sourcePath, current, maximum, minimum, roll, modifier, saved }))
      return saved
    },
    effectCount: () => missing('critical effect50 count owner'),
  }
  const initializer: OriginalCombatContextHost = {
    guard: body => draft.guard(body),
    intField: field,
    selectWeapon: id => {
      check(entity(id) === o.actor, 'actual Source release weapon owner required')
      const weapon = scope.worn(1004)
      if (weapon) known.set(weapon.sourcePath, weapon)
      return weapon?.sourcePath ?? null
    },
    weaponSkill: id => originalAttackWeaponSkill(item, id),
    weaponRange: (id, source) => {
      check(entity(source) === o.actor, 'actual release weapon-range source required')
      return id === null ? 1 : _self._p_weaponRange(scope, entity(id) as ItemEntity, draft)
    },
    location: id => scope.location(entity(id)),
    query45F9D0: (from, to) => {
      samePair(from, to)
      return qualifiesOriginalBackstab(
        {
          guard: body => draft.guard(body),
          backstabLevel: id => {
            check(entity(id) === o.actor, 'actual Source release Backstab actor required')
            const terms = readAuthorityResourceSourceCombatSkillTerms(o.resources, o.actor, 4, draft)
            check(
              terms.packed === scope.intArrayField(o.actor, 0xdd, 4),
              'actual Source release Backstab packed word required',
            )
            return originalSourceBackstabLevel(terms)
          },
          targetDetectsSource: () => missing('45EFF0 release Backstab detection'),
          selectWeapon: () => missing('release Backstab weapon owner'),
          itemAid: () => missing('release Backstab item ART'),
          artWeapon: () => missing('5044F0 release Backstab weapon kind'),
          backstabTraining: () => missing('4C60C0 release Backstab training'),
        },
        from,
        to,
      )
    },
    query4AF260: () => missing('4AF260 sneak attack query'),
    query4AF470: () => missing('4AF470 sneak attack query'),
  }
  const melee = (value: OriginalCombatContext) => {
    check(value === context, 'actual selected melee release context required')
    processOriginalMeleeAttack(
      {
        guard: body => draft.guard(body),
        objectType: id => field(id, 0x14f),
        itemSound: (weapon, source, target, event) => {
          check(
            entity(source) === o.actor &&
              target === value.targetId &&
              (entity(target) === selectedTarget || (criticalMissResolved && entity(target) === o.actor)) &&
              weapon === value.weaponId,
            'actual melee release weapon and recipient required',
          )
          return (soundId = originalImpactSound(
            {
              guard: body => draft.guard(body),
              intField: field,
              worn: (id, slot) => {
                check(id === target && slot === 1006, 'actual melee sound target armor required')
                const armor = entity(id) === o.actor ? scope.worn(slot) : scope.targetWorn(slot)
                if (armor) known.set(armor.sourcePath, armor)
                return armor?.sourcePath ?? null
              },
              effectiveItemWeight: (id, attacker) => {
                check(
                  id === value.weaponId && entity(attacker) === o.actor && field(id, 0x14f) === 5,
                  'actual melee impact weapon weight required',
                )
                const base = field(id, 0x59),
                  raw = field(id, 0x5a),
                  adjusted = originalItemAdjustedMagicValue(
                    {
                      complexity: () => field(id, 0x60),
                      wearerType: () => field(attacker, 0x14f),
                      aptitude: () => aptitude(attacker!),
                    },
                    raw,
                  )
                return originalInventoryItemWeight({
                  type: 'Weapon',
                  baseWeight: base,
                  effectiveMagicWeightAdjustment: adjusted,
                  ammoQuantity: null,
                })
              },
              lookupSound: () => {
                check(
                  readAuthorityOriginalNativeSoundPolicy(o.world, _self, draft) === 'server-muted-v1',
                  'actual melee muted sound lookup required',
                )
                return 16
              },
              random: (low, high) => {
                check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved melee sound RNG required')
                return draft.random(low, high)
              },
            },
            weapon,
            source,
            target,
            event,
          ))
        },
        playSound: (id, volume, source) => {
          check(
            id === soundId &&
              volume === 1 &&
              (entity(source) === o.actor || ((value.flags & 6) === 6 && source === value.targetId)) &&
              readAuthorityOriginalNativeSoundPolicy(o.world, _self, draft) === 'server-muted-v1',
            'actual muted melee release audio required',
          )
          return -1
        },
        runNpcAi: () => missing('4A84F0 melee target NPC AI'),
        objectEvent: (triggererId, attacheeId, extraId, slot, argument) => {
          check(context && !_self._p_meleeOperation, 'nonreentrant melee event required')
          _self._p_meleeOperation = freeze({
            token,
            draft,
            context,
            actor: o.actor,
            target: entity(context.targetId),
            originalTarget: selectedTarget,
            criticalMiss: criticalMissResolved,
            operation: 'event',
            event: freeze({ triggererId, attacheeId, extraId, slot, argument }),
          })
          try {
            invokeAuthorityOriginalNativeMeleeEvent(o.world, _self, token, draft)
          } finally {
            _self._p_meleeOperation = null
          }
        },
        prepareCritical: packet => {
          check(packet === value, 'actual melee damage-roll context required')
          rollOriginalWeaponDamage(
            {
              guard: body => draft.guard(body),
              objectType: id => {
                const kind = field(id, 0x14f)
                return kind === 15
                  ? 'Pc'
                  : kind === 16
                    ? 'Npc'
                    : kind === 5
                      ? 'Weapon'
                      : missing('melee damage object type')
              },
              critterFlags: id => field(id, 0xda),
              critterFlags2: id => field(id, 0xdb),
              spellFlags: id => field(id, 0x14),
              skillLevel: (id, skill) => {
                check(entity(id) === o.actor && skill === 4, 'actual melee Backstab damage skill required')
                return originalSourceBackstabLevel(
                  readAuthorityResourceSourceCombatSkillTerms(o.resources, o.actor, 4, draft),
                )
              },
              random: (low, high) => {
                check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved melee damage RNG required')
                return draft.random(low, high)
              },
              weaponDamage: (weapon, attacker, channel, skill, scaleMask) => {
                check(
                  attacker === read.actorId && weapon === value.weaponId,
                  'actual melee damage weapon/source required',
                )
                return originalWeaponDamageRange(
                  {
                    guard: body => draft.guard(body),
                    intField: field,
                    intArrayField: (id, key, index) => scope.intArrayField(entity(id), key, index),
                    damageBonus: id => {
                      check(entity(id) === o.actor, 'actual melee Strength bonus actor required')
                      return readAuthorityResourceSourceNpcDamageBonus(o.resources, o.actor, draft)
                    },
                    meleeDamagePercent: id => {
                      check(entity(id) === o.actor, 'actual4C6510 melee actor required')
                      return 100
                    },
                    worn: (id, slot) => {
                      check(entity(id) === o.actor, 'actual unarmed gloves actor required')
                      const item = scope.worn(slot)
                      if (item) known.set(item.sourcePath, item)
                      return item?.sourcePath ?? null
                    },
                    hasNaturalAttacks: id => {
                      const who = entity(id),
                        type = field(id, 0x14f)
                      return (type === 15 || type === 16) && (field(who.sourcePath, 0xda) & 0x2000800c) !== 0 ? 1 : 0
                    },
                    naturalAttackDamage: (id, index) => scope.intArrayField(entity(id), 0x12f, index),
                    effectiveItemWeight: () => missing('melee thrown-item weight'),
                    adjustedMagicValue: (id, from, amount) => {
                      check(entity(from) === o.actor, 'actual melee item aptitude actor required')
                      return originalItemAdjustedMagicValue(
                        {
                          complexity: () => field(id, 0x60),
                          wearerType: () => field(from, 0x14f),
                          aptitude: () => aptitude(from!),
                        },
                        amount,
                      )
                    },
                  },
                  weapon,
                  attacker,
                  channel,
                  skill,
                  scaleMask,
                )
              },
            },
            packet,
          )
        },
        applyDamage: packet => {
          check(packet === value && !_self._p_meleeOperation, 'actual nonreentrant melee damage context required')
          _self._p_meleeOperation = freeze({
            token,
            draft,
            context: packet,
            actor: o.actor,
            target: entity(packet.targetId),
            originalTarget: selectedTarget,
            criticalMiss: criticalMissResolved,
            operation: 'damage',
          })
          _self._p_meleeCriticalResolver = () => resolveOriginalCriticalHitEffects(critical, packet)
          try {
            applyAuthorityOriginalNativeMeleeDamage(o.world, _self, token, draft)
          } finally {
            _self._p_meleeCriticalResolver = null
            _self._p_meleeOperation = null
          }
        },
        actorSound: (id, selector) => {
          check(id === value.targetId && selector === 0, 'actual melee critical recipient sound required')
          return (soundId = lookupOriginalActorSound(
            {
              guard: body => draft.guard(body),
              objectType: who => field(who, 0x14f),
              currentPc: () => _self._p_localPc(draft),
              objectFlags: who => field(who, 0x13),
              soundEffect: who => field(who, 0x21),
            },
            id,
            selector,
          ))
        },
        spellFlags: id => field(id, 0x14),
        initializeContext: () => missing('melee fire-retaliation context'),
      },
      value,
    )
  }
  const resolver: OriginalAttackResolutionHost = {
    guard: body => draft.guard(body),
    objectType: id => {
      const value = field(id, 0x14f)
      return value === 15
        ? 'Pc'
        : value === 16
          ? 'Npc'
          : value === 5
            ? 'Weapon'
            : missing('resolution object type' + value)
    },
    random: (low, high) => {
      check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved original release RNG required')
      return draft.random(low, high)
    },
    consumeAmmo: (weapon, source, count, destroyAll) => {
      check(
        entity(source) === o.actor && count === 1 && destroyAll === false,
        'actual4B65D0 release operands required',
      )
      const owner = services().ammunition.deref()
      check(owner, 'actual Server ammunition owner expired')
      const selected = weapon === null ? null : entity(weapon)
      ammoConsumed = apply(consumeNativeAmmo, owner, [
        selected?.id ?? null,
        o.actor.id,
        count,
        destroyAll,
        draft,
      ]) as boolean
      return ammoConsumed
    },
    itemSound: (weapon, source, target, event) => {
      samePair(source, target)
      soundId = originalAttackReleaseSound(item, weapon, event)
      return soundId
    },
    playSound: (id, volume, source) => {
      check(
        id === soundId &&
          volume === 1 &&
          entity(source) === o.actor &&
          readAuthorityOriginalNativeSoundPolicy(o.world, _self, draft) === 'server-muted-v1',
        'actual muted Source release audio required',
      )
      return -1
    },
    weaponMissileAid: id => field(id, 0x7f),
    weaponLoudness: id =>
      id === null ? 1 : field(id, 0x14f) === 5 ? (field(id, 0x70) & 1 ? 2 : field(id, 0x70) & 2 ? 0 : 1) : 1,
    itemAptitudeCriticalFailureChance: (weapon, source) => {
      entity(source)
      return originalAttackItemFailureChance(item, weapon, source!, aptitude)
    },
    rangedBlocker: (source, at) => {
      check(
        entity(source) === o.actor &&
          context &&
          at.low === context.targetLocation?.low &&
          at.high === context.targetLocation?.high,
        'actual release ray target required',
      )
      const ray = _self._p_ray(selectedTarget, at, draft)
      return ray.objectId
    },
    itemTargetInterferenceChance: (weapon, source, target) => {
      check(source !== null && target !== null, 'actual interference critters required')
      return originalAttackInterferenceChance(item, weapon, source, target, aptitude)
    },
    itemMagicTechComplexity: id => field(id, 0x60),
    sceneryLinkedObject: () => missing('scenery linkage'),
    redirectSceneryTarget: () => missing('scenery redirection'),
    handleInsufficientAmmo: () => missing('PC insufficient ammunition'),
    handleNpcInsufficientAmmo: () => missing('NPC insufficient ammunition'),
    notifyAttackLoudness: (source, target, loudness, redirected) => {
      samePair(source, target)
      check(
        context && !_self._p_releaseNotification && !redirected && (loudness === 0 || loudness === 1 || loudness === 2),
        'actual nonreentrant release notification operands required',
      )
      const claim = freeze({ token, draft, context, actor: o.actor, target: selectedTarget, loudness })
      _self._p_releaseNotification = claim
      try {
        notificationReadings.push(notifyAuthorityOriginalNativeAttack(o.world, _self, token, draft))
      } finally {
        _self._p_releaseNotification = null
      }
    },
    invokeAttackSkill: value => {
      samePair(value.userId, value.targetId)
      return invokeSkill({ ...value, userId: read.actorId, skill: readOriginalCombatSkillId(value.skill) })
    },
    invokeDodge: id => {
      entity(id)
      return invokeSkill({
        userId: id,
        targetId: null,
        weaponId: null,
        targetLocation: { low: 0, high: 0 },
        skill: 1,
        hitLocation: undefined,
        flags: 0,
        difficulty: 0,
      })
    },
    showDodge: id => {
      check(context && id === context.targetId, 'actual Native Dodge recipient required')
      if (entity(id) === o.player) stageAuthorityOriginalNativePcDodge(o.world, _self, token, draft)
    },
    trainingLevel: (id, skill) => {
      check(id !== null && id === context?.targetId && skill === 1, 'actual Native Dodge training recipient required')
      return recordSkill('training', id, skill)
    },
    useFate: (id, choice) => {
      check(entity(id) === o.player, 'actual Source PC Fate user required')
      const reading = useAuthorityOriginalSourceAttackFate(o.world, _self, token, o.player, choice, draft)
      fateReadings.push(freeze({ id, reading }))
      return reading.nativeReturn
    },
    processCriticalMiss: value => {
      check(value === context, 'actual critical-miss release context required')
      resolveOriginalCriticalMiss(critical, value)
      criticalMissResolved = true
    },
    processMelee: melee,
    processRanged: value => {
      check(value === context, 'actual ranged release context required')
      processOriginalRangedReleaseWithImpact(ranged, value, () => missing('ranged impact'))
    },
    notifyAttackEffects: (value, source, target, component) => {
      check(
        value === context && source === read.actorId && target === read.actorId && component === 1,
        'actual release context and4377C0 source/target/component required',
      )
      let selected: ItemEntity | null = null,
        basicPrototype: number | null = null
      return startOriginalAttackWeaponEyeCandy(
        source,
        target,
        component,
        {
          guard: body => draft.guard(body),
          objectType: id => field(id, 0x14f),
          equippedWeapon: (id, slot) => {
            check(entity(id) === o.actor && slot === 1004, 'actual weapon-effect equipped owner required')
            const weapon = scope.worn(slot)
            if (weapon) known.set(weapon.sourcePath, weapon)
            return weapon?.sourcePath ?? null
          },
          currentAid: id => {
            check(entity(id) === o.actor, 'actual release effect AID owner required')
            return field(id, 1) >>> 0
          },
          basicPrototype: id => {
            const weapon = entity(id) as ItemEntity,
              facts = scope.weapon(weapon)
            check(facts && facts.prototypeId === weapon.base.prototype, 'actual release effect weapon required')
            selected = weapon
            return (basicPrototype = facts.prototypeId - 20)
          },
          artRotation: originalActorSceneryArtRotation,
          assertion: () => missing('release weapon-effect assertion'),
          effect: (to, index, rotation, which) => {
            check(
              entity(to) === o.actor && which === 1 && selected && basicPrototype !== null,
              'actual release effect request required',
            )
            if (field(to, 0x13) & 1) return 0
            check(
              readAuthorityOriginalSourceCombatState(o.world, draft).nativeEffectFilterEnabled === 0,
              'active legacy release effect target filter unsupported',
            )
            const content = readAuthorityOriginalAttackWeaponEyeCandyContent(o.world, _self, token, draft),
              definition = readOriginalWeaponEyeCandyEntry(content, basicPrototype, which)
            check(definition.id === index, 'release effect index differs from captured weapon prototype')
            if (definition.text !== null && definition.text !== '')
              return missing('populated4377C0 release weapon eye candy')
            weaponEffectReadings.push(
              freeze({
                component: 1,
                contextFlags: context!.flags,
                sourceId: read.actorId,
                targetId: read.actorId,
                weaponId: selected.sourcePath,
                basicPrototype,
                index,
                rotation,
                empty: true,
                nativeReturn: 0,
              }),
            )
            return 0
          },
        },
        value,
      )
    },
    processTaunts: value => {
      const notification = notificationReadings.at(-1)
      check(
        value === context &&
          notification?.policy === 'authoritative-client-commanded-pc-combat-v1' &&
          notification.combatTaunts === false,
        'actual headless release taunt policy required',
      )
    },
    hitFx: value => {
      check(value === context, 'actual selected hit-effects context required')
      if (value.flags & 2) {
        check(!_self._p_meleeOperation, 'nonreentrant melee hit presentation required')
        _self._p_meleeOperation = freeze({
          token,
          draft,
          context: value,
          actor: o.actor,
          target: entity(value.targetId),
          originalTarget: selectedTarget,
          criticalMiss: criticalMissResolved,
          operation: 'effects',
        })
        try {
          return renderAuthorityOriginalNativeMeleeHit(o.world, _self, token, draft)
        } finally {
          _self._p_meleeOperation = null
        }
      }
      return originalHitEffects(
        {
          guard: body => draft.guard(body),
          objectType: id => field(id, 0x14f),
          weaponEffect: () => missing('hit weapon effect'),
          zeroDamageEffect: () => missing('zero-damage spell effect'),
          damageEffect: () => missing('damage animation effect'),
        },
        value,
      )
    },
  }
  const result = releaseOriginalAttackFromFrame({
    guard: body => draft.guard(body),
    sourceId: () => read.actorId,
    targetId: () => read.targetId,
    frameHitLocation: () => read.context!.frame.hitLocation,
    targetFlags: id => {
      check(entity(id) === read.target, 'actual release target flags required')
      return field(id, 0x13)
    },
    initializeContext: (source, target) => {
      samePair(source, target)
      check(!context, 'one actual release context required')
      return (context = initializeOriginalCombatContext(
        { targetLocation: undefined, difficulty: undefined },
        source,
        target,
        initializer,
      ))
    },
    resolveContext: value => {
      check(value === context, 'actual release context identity required')
      return (resolvedReturn = resolveOriginalAttack(resolver, value))
    },
    assertion: () => missing('release assertion'),
    debugBreak: () => missing('release debug break'),
  })
  const reading = releaseReading()
  if (reading) {
    check(
      !apply(planningGet, _self._p_releaseReadings, [draft]),
      'one completed Native release reading per actual draft required',
    )
    const value = freeze({ ...reading, callbackReturn: result, resolvedReturn }),
      owner = new NativeWeakRef(_self)
    apply(planningSet, _self._p_releaseReadings, [draft, value])
    const clear = () => {
      const self = apply(nativeDeref, owner, []) as AuthorityOriginalAttackNative | undefined
      if (self && apply(planningGet, self._p_releaseReadings, [draft]) === value)
        apply(planningDelete, self._p_releaseReadings, [draft])
    }
    const diagnostic = freeze({
      flags: context!.flags,
      skill: context!.skill,
      damage: freeze([...context!.damage]),
      totalDamage: context!.totalDamage,
      skills: freeze([...skillReadings]),
      rolls: freeze([...skillRandomReadings]),
      armor: freeze(armorClassReadings.map(({ id, reading }) => freeze({ id, value: reading.value }))),
      lighting: freeze(rangedModifierReadings.map(({ kind, value }) => freeze({ kind, value }))),
      constitutionSaves: freeze([...constitutionSaveReadings]),
    })
    try {
      draft.enlist({
        apply() {},
        rollback: clear,
        discard: clear,
        publish: () => {
          check(_self._p_options === o, 'Native diagnostic owner retired before publication')
          _self._p_lastReleaseDiagnostic = diagnostic
          clear()
        },
      })
    } catch (error) {
      clear()
      throw error
    }
  }
  return result
}

export function _m__p_updateAttack(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback,
  read: AuthorityOriginalAttackCallbackReading,
  scope: AuthorityOriginalSourceAttackReadScope,
  draft: ScriptTransactionDraft,
  o: AuthorityOriginalAttackNativeBindings,
): number {
  check(
    read.port === 'updateAttack' &&
      read.context?.frame.goal === 19 &&
      readOriginalAttackGoalTable(19).rows[read.context.state.currentState]?.callback === 0x432990 &&
      read.target &&
      read.target === scope.target() &&
      read.targetId === read.target.sourcePath,
    'actual selected432990 actor/target callback required',
  )
  const cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
    known = new Map<string, AuthorityEntity>([
      [read.actorId, o.actor],
      [read.targetId, read.target],
    ]),
    entity = (id: OriginalCombatObjectId) => {
      check(id !== null && known.has(id), 'actual attack-update operand required')
      return known.get(id)!
    },
    actor = (id: OriginalCombatObjectId) => check(entity(id) === o.actor, 'actual attack-update actor required'),
    critterAid = (aid: number) => {
      check([2, 12, 13].includes(word(aid) >>> 28), 'actual critter-family update ART required')
      return word(aid)
    },
    unavailable = (name: string): never =>
      fail('reached Source updateAttack ' + name + ' requires its genuine operation owner'),
    host: OriginalAttackUpdateHost = {
      guard: body => draft.guard(body),
      sourceId: () => read.actorId,
      frameTargetId: () => read.targetId,
      intField: (id, field) => _self._p_field(scope, entity(id), field, draft),
      artInfo: aid => {
        const clip = _self._p_moveClip(cap, draft, aid)
        return { status: 0, fps: clip.rawFps, frameCount: clip.framesPerRotation, actionFrame: clip.actionFrame }
      },
      slotFlags: () => read.slotFlags(),
      setSlotFlags: value => read.setSlotFlags(value),
      artFrame: aid => (critterAid(aid) >>> 14) & 31,
      //502700 is a query. It does not reset or reinstall the final ART.
      finishArt: aid => word(aid) >>> 28,
      combatMode: () => readAuthorityOriginalAttackActionMode(o.world, _self, cap, draft),
      artWeapon: aid => originalCurrentAidWeapon(word(aid)),
      equippedWeapon: (id, slot) => {
        actor(id)
        check(slot === 1004, 'actual attack-update weapon slot required')
        const item = scope.worn(slot)
        if (item) known.set(item.sourcePath, item)
        return item?.sourcePath ?? null
      },
      weaponAmmoType: id =>
        originalAttackAmmoType(
          {
            guard: body => draft.guard(body),
            intField: (operand, key) => _self._p_field(scope, entity(operand), key, draft),
          },
          id,
        ),
      ammoQuantity: (id, type) => {
        actor(id)
        const services = apply(nativeWorldServices, _self, [cap, draft]) as ReturnType<
            AuthorityOriginalAttackNative['planningWorldServices']
          >,
          owner = apply(nativeDeref, services.ammunition, []) as AuthorityAmmo | undefined
        check(owner, 'actual repeat ammunition owner expired')
        return apply(readNativeAmmoAmount, owner, [o.actor.id, type, draft]) as number
      },
      repeatAdmission: (source, target) => {
        actor(source)
        return _self._p_queryContinuation(scope, entity(target), draft)
      },
      setArtFrame: (aid, frame) => {
        check(Number.isInteger(frame) && frame >= 0 && frame <= 31, 'native update frame required')
        return ((critterAid(aid) & ~0x7c000) | (frame << 14)) >>> 0
      },
      setArtRotation: withOriginalCritterAidRotation,
      rotationTo: (source, target) => {
        actor(source)
        check(entity(target) === read.target, 'actual update repeat target required')
        const a = scope.location(o.actor),
          b = scope.location(read.target)
        return originalSpellRotationBetween(a, b)
      },
      installAid: (id, aid) => {
        actor(id)
        if ((word(_self._p_field(scope, o.actor, 0x13, draft)) & 1) === 0) _self._p_stage(token, draft, 'currentAid', aid)
      },
      advanceArtFrame: id => {
        actor(id)
        _self._p_advanceMotionFrame(token, scope, cap, draft, o)
      },
      frameIntervalMs: () => read.readScratch().frameIntervalMs,
      setFrameIntervalMs: frameIntervalMs => read.stageScratch({ ...read.readScratch(), frameIntervalMs }),
      adjustTiming: (id, mode) => {
        actor(id)
        check(mode === 1, 'actual432990 dirty-timing mode required')
        const frameIntervalMs = originalAttackMoveFrameInterval({
          guard: body => draft.guard(body),
          clipFramesPerSecond: aid => _self._p_moveClip(cap, draft, aid).rawFps,
          artType: aid => word(aid) >>> 28,
          actorSpellFlags: () => _self._p_field(scope, o.actor, 0x14, draft),
          bodyType: aid => (critterAid(aid) >>> 24) & 7,
          animation: aid => (critterAid(aid) >>> 6) & 31,
          creatureType: aid => critterAid(aid) & 15,
          effectiveSpeed: () => _self._p_moveSpeed(scope, draft),
          currentAid: () => _self._p_field(scope, o.actor, 1, draft),
        })
        read.stageScratch({ ...read.readScratch(), frameIntervalMs })
      },
      weaponSpeed: (id, source) => {
        actor(source)
        return _self._p_weaponSpeed(scope, id === null ? null : (entity(id) as ItemEntity), draft)
      },
      reportArtFailure: () => unavailable('ART failure diagnostic'),
      assertion: () => unavailable('native assertion'),
      debugBreak: () => unavailable('native debug break'),
    }
  return updateOriginalAttackAnimation(host)
}
