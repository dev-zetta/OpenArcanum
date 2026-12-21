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
  fail,
  freeze,
  i32,
  nativeDeref,
  nativePlanningActive,
  nativeWorldServices,
  planningSize,
  referenceHandle,
  referenceResolve,
  word,
  type ActorRestore,
  type AuthorityOriginalAttackNativeActorState,
  type AuthorityOriginalAttackNativeBindings,
  type AuthorityOriginalAttackPlanningCapture,
  type NativeRestoreOperation,
} from '../AuthorityOriginalAttackNative'

export function _m__p_beginAttack(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback,
  read: AuthorityOriginalAttackCallbackReading,
  scope: AuthorityOriginalSourceAttackReadScope,
  draft: ScriptTransactionDraft,
  o: AuthorityOriginalAttackNativeBindings,
): number {
  check(
    read.port === 'beginAttack' &&
      read.context?.frame.goal === 19 &&
      readOriginalAttackGoalTable(19).rows[read.context.state.currentState]?.callback === 0x432700 &&
      read.target &&
      read.target === scope.target() &&
      read.targetId === read.target.sourcePath,
    'actual selected432700 actor/target invocation required',
  )
  const context = read.context,
    cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
    known = new Map<string, AuthorityEntity>([
      [read.actorId, o.actor],
      [read.targetId, read.target],
    ]),
    entity = (id: OriginalCombatObjectId) => {
      check(id !== null && known.has(id), 'foreign native begin-attack operand')
      return known.get(id)!
    },
    actor = (id: OriginalCombatObjectId) => {
      check(entity(id) === o.actor, 'actual Source begin-attack actor required')
    },
    critterAid = (aid: number) => {
      const value = word(aid)
      check(value >>> 28 === 2, 'begin-attack art requires its actual Critter supplier')
      return value
    },
    equipped = (id: OriginalCombatObjectId, slot: number) => {
      actor(id)
      check(Number.isInteger(slot) && slot >= 1000 && slot <= 1008, 'actual begin-attack worn slot required')
      const item = scope.worn(slot as AuthorityOriginalSourceAttackWornSlot)
      if (item) known.set(item.sourcePath, item)
      return item?.sourcePath ?? null
    },
    random = (minimum: number, maximum: number) => {
      check(draft.randomProfile() === 'original-lcg15-v1', 'actual saved native RNG required')
      return draft.random(minimum, maximum)
    },
    stageTrigger = (id: OriginalCombatObjectId) => {
      let low = 0,
        high = 0
      if (id !== null) {
        actor(id)
        const handle = apply(referenceHandle, o.references, [o.actor]) as ReturnType<
          AuthorityRuntimeReferences['handleFor']
        >
        check(handle, 'actual Source item-trigger Reference required')
        low = handle.low
        high = handle.high
      }
      stageAuthorityOriginalSourceCombatState(o.world, _self, token, 'itemTriggerSourceLow', low, draft)
      stageAuthorityOriginalSourceCombatState(o.world, _self, token, 'itemTriggerSourceHigh', high, draft)
    },
    unavailable = (name: string): never =>
      fail('reached Source beginAttack ' + name + ' requires its genuine operation owner'),
    host: OriginalAttackBeginHost = {
      guard: body => draft.guard(body),
      sourceId: () => read.actorId,
      frameTargetId: () => read.targetId,
      animationArgument: () => {
        check(context.frame.animationAid !== undefined, 'actual original current-frame48 attack AID required')
        return word(context.frame.animationAid)
      },
      intField: (id, field) => _self._p_field(scope, entity(id), field, draft),
      attackCost: (id, target) => {
        actor(id)
        check(entity(target) === read.target, 'actual selected begin-attack target required')
        const speed = _self._p_weaponSpeed(scope, scope.worn(1004), draft)
        return originalAttackCostFromWeaponSpeed(speed)
      },
      debitActionPoints: (id, cost) => {
        actor(id)
        check(Number.isInteger(cost), 'actual native attack cost required')
        check(
          readAuthorityOriginalAttackActionMode(o.world, _self, cap, draft) === 0,
          'active native turn action accounting unsupported',
        )
        return 1
      },
      resetGoalState: () => unavailable('44E2C0 goal reset'),
      installAid: (id, aid) => {
        actor(id)
        if ((word(_self._p_field(scope, o.actor, 0x13, draft)) & 1) === 0) _self._p_stage(token, draft, 'currentAid', aid)
      },
      setArtFrame: (aid, frame) => {
        check(Number.isInteger(frame) && frame >= 0 && frame <= 31, 'native attack frame required')
        return ((critterAid(aid) & ~(31 << 14)) | (frame << 14)) >>> 0
      },
      artInfo: aid => {
        const clip = _self._p_moveClip(cap, draft, aid)
        return { status: 0, fps: clip.rawFps, frameCount: clip.framesPerRotation, actionFrame: clip.actionFrame }
      },
      frameIntervalMs: () => read.readScratch().frameIntervalMs,
      setFrameIntervalMs: frameIntervalMs => read.stageScratch({ ...read.readScratch(), frameIntervalMs }),
      adjustTiming: (id, mode) => {
        actor(id)
        check(mode === 0, 'actual432700 timing mode required')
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
      equippedWeapon: equipped,
      weaponSpeed: (id, source) => {
        actor(source)
        return _self._p_weaponSpeed(scope, id === null ? null : (entity(id) as ItemEntity), draft)
      },
      has40D9F0: id => {
        actor(id)
        check(
          readAuthorityOriginalSourceCombatState(o.world, draft).nativeLocalPc === null,
          'actual headless native local-PC policy required',
        )
        return 0
      },
      stage43D280: () => unavailable('43D280 spatial NoBlock clear'),
      slotFlags: () => read.slotFlags(),
      setSlotFlags: value => read.setSlotFlags(value),
      random,
      voice: (id, kind) => {
        actor(id)
        check(kind === 4, 'actual attack voice selector required')
        return lookupOriginalActorSound(
          {
            guard: body => draft.guard(body),
            objectType: who => _self._p_field(scope, entity(who), 0x14f, draft),
            currentPc: () => _self._p_localPc(draft),
            objectFlags: () => unavailable('sound flags without an actual local-PC allocation'),
            soundEffect: who => {
              actor(who)
              return _self._p_field(scope, o.actor, 0x21, draft)
            },
          },
          id!,
          kind,
        )
      },
      playVoice: (sound, enabled, id) => {
        actor(id)
        check(enabled === 1 && Number.isInteger(sound), 'actual native voice playback operands required')
        check(
          readAuthorityOriginalNativeSoundPolicy(o.world, _self, draft) === 'server-muted-v1',
          'native attack voice playback requires its actual presentation owner',
        )
        return -1
      },
      notify4CBD40: (source, target) => {
        actor(source)
        check(entity(target) === read.target, 'actual selected item-trigger target required')
        notifyOriginalAttackEquipment(source, target, {
          guard: body => draft.guard(body),
          objectType: id => _self._p_field(scope, entity(id), 0x14f, draft),
          setTriggerSource: stageTrigger,
          equippedItem: equipped,
          notifyItem: (item, id, to, mask) => {
            actor(id)
            check(
              entity(to) === read.target && mask === 0x400000,
              'actual selected equipped item attack trigger required',
            )
            const selected = entity(item)
            check(
              selected !== o.actor && selected !== o.player && selected !== read.target,
              'actual held item required',
            )
            check(_self._p_owners().legacyNetworkFlags === 0, 'actual original-offline item-trigger branch required')
            //4CB830 returns immediately at the first10000. Other spells need
            // their complete selected spell-definition/chance/execution owner.
            if (_self._p_field(scope, selected, 100, draft) !== 10000) unavailable('4CB830 equipped-item spell trigger')
            stageTrigger(null)
          },
        })
      },
      stage4377C0: (first, id, to, component) => {
        actor(id)
        check(
          first === null && entity(to) === o.actor && component === 0,
          'actual432700 null-context weapon effect required',
        )
        return startOriginalAttackWeaponEyeCandy(id, to, component, {
          guard: body => draft.guard(body),
          objectType: who => _self._p_field(scope, entity(who), 0x14f, draft),
          equippedWeapon: equipped,
          currentAid: who => {
            actor(who)
            return _self._p_field(scope, o.actor, 1, draft)
          },
          basicPrototype: who => {
            const facts = scope.weapon(entity(who) as ItemEntity)
            check(facts, 'actual Source Weapon prototype required')
            return facts.prototypeId - 20
          },
          artRotation: aid => (critterAid(aid) >>> 11) & 7,
          assertion: () => unavailable('native weapon-effect assertion'),
          effect: (target, index, rotation, which) => {
            check(
              entity(target) === o.actor &&
                which === 0 &&
                Number.isInteger(rotation) &&
                rotation >= 0 &&
                rotation <= 7,
              'actual weapon-effect target/rotation required',
            )
            if (word(_self._p_field(scope, o.actor, 0x13, draft)) & 1) return 0
            check(
              readAuthorityOriginalSourceCombatState(o.world, draft).nativeEffectFilterEnabled === 0,
              'active legacy weapon-effect target filter unsupported',
            )
            const content = readAuthorityOriginalAttackWeaponEyeCandyContent(o.world, _self, token, draft),
              weapon = scope.worn(1004)
            check(weapon, 'actual Source weapon required for effect definition')
            const facts = scope.weapon(weapon)
            check(facts, 'actual Source Weapon prototype required')
            const basic = facts.prototypeId - 20,
              definition = readOriginalWeaponEyeCandyEntry(content, basic, which)
            check(definition.id === index, 'native weapon-effect index differs from actual captured prototype')
            if (definition.text === null || definition.text === '') return 0
            return unavailable('populated4377C0 weapon eye candy')
          },
        })
      },
      reportArtFailure: () => unavailable('ART failure diagnostic'),
      assertion: () => unavailable('native assertion'),
      debugBreak: () => unavailable('native debug break'),
    }
  return beginOriginalAttackAnimation(host)
}

export function _m__p_selectAttack(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback,
  read: AuthorityOriginalAttackCallbackReading,
  scope: AuthorityOriginalSourceAttackReadScope,
  draft: ScriptTransactionDraft,
): number {
  const o = _self.readBindings()
  check(
    read.context?.frame.goal === 19 &&
      read.target &&
      read.target === scope.target() &&
      read.targetId === read.target.sourcePath,
    'actual selected goal19 Source target attack selection required',
  )
  const known = new Map<string, AuthorityEntity>([
      [read.actorId, o.actor],
      [read.targetId, read.target],
    ]),
    entity = (id: OriginalCombatObjectId) => {
      check(id !== null && known.has(id), 'actual Source combat operand required')
      return known.get(id)!
    },
    field = (id: OriginalCombatObjectId, key: Parameters<typeof scope.intField>[1]) =>
      _self._p_field(scope, entity(id), key, draft),
    missing =
      (name: string) =>
      (..._args: unknown[]): never =>
        fail('reached Source combat ' + name + ' requires its complete native operation owner'),
    state = () => readAuthorityOriginalSourceCombatState(o.world, draft),
    stage = (key: Parameters<typeof stageAuthorityOriginalSourceCombatState>[3], value: number) =>
      stageAuthorityOriginalSourceCombatState(o.world, _self, token, key, value, draft),
    critterAid = (aid: number) => {
      check([2, 12, 13].includes(word(aid) >>> 28), 'actual critter-family combat ART required')
      return word(aid)
    },
    activate = (id: OriginalCombatObjectId) => {
      const before = activeCombatActor
      activeCombatActor = entity(id)
      try {
        return enterOriginalCombatMode(id, combat)
      } finally {
        activeCombatActor = before
      }
    },
    capture = () => apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture
  let activeCombatActor: AuthorityEntity | undefined
  const combat: OriginalCombatModeHost = {
    guard: body => draft.guard(body),
    intField: field,
    setIntField: (id, key, value) => {
      check(key === 0xda, 'actual combat-mode flag write required')
      const who = entity(id)
      if (who === o.actor) _self._p_stage(token, draft, 'critterFlags', value)
      else {
        check(who === o.player, 'actual target PC combat flag required')
        stage('pcCritterFlags', value)
      }
      check(
        readAuthorityOriginalSourceActorWords(o.world, o.resources, who, draft).critterFlags === word(value),
        'canonical Source combat word must match its actual writer',
      )
    },
    isLocalPc: id => {
      entity(id)
      check(
        state().profile === 'authoritative-headless-native-audio-disabled-v1' && state().nativeLocalPc === null,
        'actual headless local-PC policy required',
      )
      return 0
    },
    isDead: id => (id === null ? 1 : originalCritterIsDead(scope.resources(entity(id)).hitPoints) ? 1 : 0),
    canAct: id =>
      originalCritterCanAct(entity(id), {
        guard: body => draft.guard(body),
        objectFlags: who => {
          check(who !== null, 'actual combat action actor required')
          return _self._p_field(scope, who, 0x13, draft)
        },
        objectType: who => _self._p_field(scope, who, 0x14f, draft),
        critterFlags: who => _self._p_field(scope, who, 0xda, draft),
        spellFlags: who => _self._p_field(scope, who, 0x14, draft),
        currentHp: who => scope.resources(who).hitPoints,
        currentFatigue: who => scope.resources(who).fatiguePoints,
      }),
    hasLegacyAuthority: () => {
      check(_self._p_owners().legacyNetworkFlags === 0, 'actual offline4A2BA0 authority branch required')
      return 1
    },
    legacyNetworkFlags: () => _self._p_owners().legacyNetworkFlags,
    nativeObjectIdentity: missing('native object identity'),
    replicateCombatToggle: missing('legacy toggle packet'),
    turnBasedMode: () => {
      check(_self._p_owners().realtime === true, 'actual realtime combat mode required')
      return 0
    },
    artAnimation: aid => originalCurrentAidAnimation(word(aid)),
    setArtAnimation: missing('leave-mode art animation'),
    setArtWeapon: (aid, weapon) => {
      const source = critterAid(aid)
      check(
        Number.isInteger(weapon) && weapon >= 0 && weapon <= 14,
        'combat weapon value needs full native diagnostics',
      )
      return ((source & 0xfffffff0) | weapon) >>> 0
    },
    setArtShield: withOriginalCombatShield,
    beforeLocalTurnStart: missing('local turn start'),
    localTurnStart: missing('local turn start'),
    notifyLocalTurnStart: missing('local turn callback'),
    localTurnActorEnabled: missing('local turn actor'),
    stageLocalTurnActor: missing('local turn actor'),
    unlockAiTarget: missing('AI target unlock'),
    notifyLocalTurnEnd: missing('local turn end'),
    finishLocalTurnEnd: missing('local turn end'),
    stopCombatMusic: missing('combat music stop'),
    stage43D0E0: missing('invisible combat effect'),
    combatMusicActive: () => state().musicActive,
    musicChannelActive: channel => state().musicChannels[channel],
    musicChannelPosition: missing('active native audio channel position'),
    setMusicResume: (channel, position) => stage(channel === 0 ? 'musicResume0' : 'musicResume1', position),
    selectMusicList: list => {
      check(list === 25 && state().audioInitialized === 0, 'headless41BAC0 initialization guard required')
    },
    setCombatMusicActive: active => stage('musicActive', active),
    random: (minimum, maximum) => {
      check(draft.randomProfile() === 'original-lcg15-v1', 'actual original combat music RNG required')
      return draft.random(minimum, maximum)
    },
    startCombatTrack: (track, zero) => {
      check(
        track >= 1 && track <= 6 && zero === 0 && state().musicDisabled === 1,
        'headless41C3D0 disabled-music guard required',
      )
      return 0xffffffff
    },
    setCombatTrackHandle: handle => stage('trackHandle', handle),
    startCombatLoop: zero => {
      check(zero === 0 && state().musicDisabled === 1, 'headless41C450 disabled-music guard required')
      return 0xffffffff
    },
    setCombatLoopHandle: handle => stage('loopHandle', handle),
    equippedItem: (id, slot) => {
      const actor = entity(id)
      check(actor === o.actor || actor === o.player, 'actual selected equipment critter required')
      const item = actor === o.actor ? scope.worn(slot) : scope.targetWorn(slot)
      if (item) known.set(item.sourcePath, item)
      return item?.sourcePath ?? null
    },
    itemAidWeapon: originalItemCombatWeapon,
    reportInvalidItemArt: missing('invalid item art diagnostic'),
    artInfo: aid => {
      check(activeCombatActor === o.actor || activeCombatActor === o.player, 'actual combat-mode ART actor required')
      const clip =
        activeCombatActor === o.player
          ? readAuthorityOriginalSourcePcCombatArt(o.world, _self, token, word(aid), draft)
          : _self._p_moveClip(capture(), draft, word(aid))
      return { status: 0, frameCount: clip.framesPerRotation }
    },
    artFrame: aid => (critterAid(aid) >>> 14) & 31,
    setArtFrame: (aid, frame) => {
      check(frame === 0, 'native zero combat frame required')
      return (critterAid(aid) & ~0x7c000) >>> 0
    },
    installAid: (id, aid) => {
      const actor = entity(id)
      if (actor === o.actor) _self._p_stage(token, draft, 'currentAid', aid)
      else {
        check(actor === o.player, 'actual selected combat PC required')
        stageAuthorityOriginalSourcePcCombatWord(o.world, _self, token, word(aid), draft)
      }
    },
    notifyLocalCombatMode: missing('local combat UI'),
    refreshLocalCombat: missing('local combat UI'),
    startFidget: id =>
      requestOriginalFidget(id, {
        guard: body => draft.guard(body),
        legacyNetworkFlags: () => _self._p_owners().legacyNetworkFlags,
        objectType: who => field(who, 0x14f),
        assertionFailed: missing('fidget assertion'),
        canStart: (who, cost) => {
          const actor = entity(who)
          check((actor === o.actor || actor === o.player) && cost === 0, 'actual fidget critter/cost required')
          if ((actor === o.actor ? _self._p_activeActor(scope, draft) : combat.canAct(who)) === 0) return 0
          check(
            readAuthorityOriginalAttackActionMode(o.world, _self, capture(), draft) === 0,
            'active fidget action accounting unsupported',
          )
          return 1
        },
        isFidgeting: who => {
          const actor = entity(who)
          check(actor === o.actor || actor === o.player, 'actual fidget query critter required')
          return read.isFidgeting(who!)
        },
        hasMainGoal: who => {
          const actor = entity(who)
          check(actor === o.actor || actor === o.player, 'actual main-goal query critter required')
          return read.hasMainGoal(who!)
        },
        currentAid: who => field(who, 1),
        artAnimation: aid => originalCurrentAidAnimation(word(aid)),
        prepareGoal: (who, goal) => {
          const actor = entity(who)
          check(actor === o.actor || actor === o.player, 'actual initialized fidget actor required')
          return read.prepareFidgetGoal(who!, goal)
        },
        addGoal: goal => read.addFidgetGoal(goal),
      }),
    isFidgeting: missing('4234F0 fidget query'),
    stopFidget: missing('424070 fidget stop'),
    notifyCombatEffect: missing('456E60 combat effect'),
    reportCombatArtFailure: missing('combat art diagnostic'),
  }
  return selectOriginalAttackAid({
    guard: body => draft.guard(body),
    sourceId: () => read.actorId,
    targetId: () => read.targetId,
    assertionFailed: missing('selection assertion'),
    activateCombat: activate,
    isPc: id => (id !== null && field(id, 0x14f) === 15 ? 1 : 0),
    pcLeader: id => {
      check(entity(id) === read.target, 'actual selected NPC leader operand required')
      const leader = readAuthorityOriginalSourceAttackTargetPcLeader(o.world, _self, read.target, draft)
      if (leader !== null) return missing('NPC target PC-leader execution')()
      return null
    },
    isDead: combat.isDead,
    intField: field,
    artAnimation: combat.artAnimation,
    equippedWeapon: (id, slot) => combat.equippedItem(id, slot),
    artSize: aid => originalCurrentAidSize(word(aid)),
    combatMode: id => readOriginalCombatMode(id, combat),
    setArtFrame: combat.setArtFrame,
    setArtAnimation: (aid, animation) => {
      const change = originalCurrentAidAnimationChange(word(aid), animation)
      check(!change.rangeExceeded, 'reached native animation range diagnostic requires its actual owner')
      return change.aid
    },
    artExists: aid =>
      validateBoundOriginalSourceAttackMotionArt(
        readAuthorityOriginalAttackMotionContent(o.world, _self, capture(), draft),
        o.world,
        o.inputs,
        word(aid),
      ),
    installAid: combat.installAid,
    writeFrameAnimationAid: aid => {
      check(read.context, 'actual current attack frame required')
      read.context.frame.animationAid = word(aid)
    },
    debugMissingArtHeader: missing('missing art diagnostic'),
    artType: missing('502700 art type'),
    debugMissingArtNumber: missing('missing art number'),
    artNumber: missing('502710 art number'),
    debugMissingArtSpecies: missing('missing art species'),
    artSpecies: missing('503F20 art species'),
    artWeapon: missing('5040D0 art weapon'),
  })
}

export function _m_execute(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback,
  name: AuthorityOriginalAttackPort,
  draft: ScriptTransactionDraft,
): number | void {
  check(
    !_self._p_restore && !_self._p_restoreReservation && !_self._p_restoreTransitioning,
    'Native actor is reserved for restore',
  )
  const o = _self.readBindings(),
    read = readAuthorityOriginalAttackCallback(token, _self, o.world, draft),
    recipient = isAuthorityOriginalRecipientFleeCleanup(token, _self, o.world, draft)
  return draft.guard(() =>
    withAuthorityRawPlanningExecutionIdentities(() =>
      _self._p_with(
        read,
        draft,
        scope => {
          check(read.port === name, 'native callback name differs from actual selected VM operation')
          if (name === 'selectAttack') return _self._p_selectAttack(token, read, scope, draft)
          if (name === 'nextTileInterrupt') return _self._p_nextTile(read, scope, draft, o)
          if (name === 'moveUpdate') return _self._p_moveUpdate(token, read, scope, draft, o)
          if (name === 'moveBegin') return _self._p_moveBegin(token, read, scope, draft, o)
          if (name === 'portalUse') return _self._p_portalUse(token, read, scope, draft)
          if (name === 'portalCanClose')
            return (
              require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
            ).canAuthorityOriginalSourcePortalClose(o.world, _self, token, draft)
          if (name === 'setUseRange' || name === 'copyUseTarget') {
            assertAuthorityOriginalAttackMutationCallback(token, _self, o.world, draft)
            const c = read.context
            check(
              c?.frame.goal === 38 && c.state.currentState === (name === 'setUseRange' ? 0 : 4),
              'actual selected UseObject operand callback required',
            )
            const target = apply(referenceResolve, o.references, [c.frame.target])?.entity
            check(target?.base.type === 'Portal', 'actual retained UseObject Portal Reference required')
            if (name === 'copyUseTarget') return copyOriginalUseObjectTarget(c.frame, c.frame.target)
            const operands = readAuthorityOriginalNativePortalOperands(o.world, _self, token, draft)
            operands.review()
            const result = setOriginalUseObjectRange(c.frame, {
              guard: body => draft.guard(body),
              source: () => c.frame.self,
              target: () => c.frame.target,
              objectType: () => operands.type,
              assertionFailed: (_line, expression) => fail('native UseObject assertion: ' + expression),
            })
            operands.review()
            return result
          }
          if (name === 'queuePortalAnimation') return queueAuthorityOriginalSourcePortal(o.world, _self, token, draft)
          if (
            name === 'blockerInteractable' ||
            name === 'portalValid' ||
            name === 'portalPermissionProbe' ||
            name === 'portalActorPermission' ||
            name === 'portalPermissionFeedback' ||
            name === 'portalPostUsePermission'
          )
            return _self._p_portalDecision(read, scope, draft, name)
          if (name === 'legacyNetworkFlags') {
            const flags = _self._p_owners().legacyNetworkFlags
            check(flags === 0, 'actual original-offline delay policy required')
            return flags
          }
          if (name === 'randomDelayMs') {
            check(
              _self._p_owners().legacyNetworkFlags === 0 && draft.randomProfile() === 'original-lcg15-v1',
              'actual original-offline saved RNG required',
            )
            return draft.random(0, 300)
          }
          if (name === 'enableRunning') {
            check(
              read.context &&
                (read.context.frame.goal === 4 || read.context.frame.goal === 25) &&
                read.context.state.currentState === 0,
              'actual42B940 goal4/25 row required',
            )
            const category = i32(scope.encumbrance())
            check(category >= 0 && category <= 6, 'actual Native carrying category required')
            if (category > 3) return 0
            read.setSlotFlags((read.slotFlags() | 0x40) >>> 0)
            return 1
          }
          if (name === 'planRunningLocation') {
            check(
              read.context?.frame.goal === 4 && read.context.state.currentState === 5,
              'actual426040 goal4 row required',
            )
            check(
              _self._p_owners().legacyNetworkFlags === 0 && _self._p_field(scope, o.actor, 0x14f, draft) === 16,
              'actual offline Native NPC path producer required',
            )
            const context = read.context,
              cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
              to = context.frame.targetTile,
              scratch = structuredClone(read.readScratch()),
              path = scratch.path
            path.ownerDepth = context.depth
            read.stageScratch(scratch)
            check(to, 'actual initialized run-to LOCATION required')
            if ((to.low === 0 && to.high === 0) || (to.low & to.high) === -1) return 0
            const actor = (id: OriginalCombatObjectId) =>
                check(id === read.actorId, 'actual Native run-path actor required'),
              result = originalAttackLocationPath(
                {
                  guard: body => draft.guard(body),
                  sourceId: () => read.actorId,
                  targetLocation: () => to,
                  flags: () => (read.slotFlags() & 0x400 ? 0x78 : 0),
                  location: id => {
                    actor(id)
                    return scope.location(o.actor)
                  },
                  intField: (id, key) => {
                    actor(id)
                    return _self._p_field(scope, o.actor, key, draft)
                  },
                  canOpenDoors: id => {
                    actor(id)
                    return _self._p_pathCanOpenDoors(scope)
                  },
                  isBiped: id => {
                    actor(id)
                    return _self._p_pathIsBiped(scope, draft)
                  },
                  concealed: id => {
                    actor(id)
                    return _self._p_pathConcealed(scope, draft)
                  },
                  effectiveSneak: () => fail('reached426560 run-path concealed skill6 requires its genuine owner'),
                  nextLocation: (from, direction) => _self._p_moveAdjacent(cap, draft, from, direction),
                  pathCollisionFlags: originalActorCollisionFlags,
                  terrainUnavailable: at => {
                    const services = apply(nativeWorldServices, _self, [cap, draft]) as ReturnType<
                      AuthorityOriginalAttackNative['planningWorldServices']
                    >
                    return readOriginalRouteTerrainBlocked(
                      services.terrain,
                      _self._p_moveMapId(cap, draft),
                      [at.high, at.low],
                      0,
                    )
                  },
                  collides: (id, from, direction, flags) => {
                    actor(id)
                    return _self._p_probeCollision(cap, draft, from, direction, flags)
                  },
                  preparePath: (request, mode) => {
                    check(request.directions === path.directions, 'same actual common run-path buffer required')
                    return _self._p_prepareNativePath(scope, cap, draft, request, mode)
                  },
                  findPath: request => {
                    check(request.directions === path.directions, 'same actual common run-path output required')
                    return _self._p_findNativePath(cap, draft, request, path.capacity, request.directionOffset)
                  },
                  isPc: id => {
                    actor(id)
                    return 0
                  },
                  stopAction: id => {
                    actor(id)
                    stopAuthorityOriginalAttackAction(o.world, _self, cap, draft)
                  },
                  assertionFailed: (_address, _line, expression) => fail('native run-path assertion: ' + expression),
                },
                path,
              )
            read.stageScratch(scratch)
            return result
          }
          if (name === 'planFlee') {
            check(
              read.context?.frame.goal === 52 &&
                read.context.state.currentState === 4 &&
                read.target &&
                read.target === scope.target() &&
                read.targetId === read.target.sourcePath,
              'actual426A80 recipient flee operands required',
            )
            check(_self._p_owners().legacyNetworkFlags === 0, 'actual offline recipient flee path required')
            const context = read.context,
              target = read.target,
              cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
              scratch = structuredClone(read.readScratch()),
              path = scratch.path,
              entity = (id: OriginalCombatObjectId) => {
                check(id === read.actorId || id === read.targetId, 'actual flee actor/target required')
                return id === read.actorId ? o.actor : target
              }
            const result = originalAttackFleePath(
              {
                guard: body => draft.guard(body),
                sourceId: () => read.actorId,
                targetId: () => read.targetId,
                legacyNetworkFlags: () => _self._p_owners().legacyNetworkFlags,
                clientPath: () => fail('native flee client-path owner required'),
                range: () => context.frame.rangeData,
                depth: () => context.depth,
                slotFlags: () => read.slotFlags(),
                intField: (id, key) => _self._p_field(scope, entity(id), key, draft),
                location: id => scope.location(entity(id)),
                direction: originalSpellRotationBetween,
                nextLocation: (from, direction) => _self._p_moveAdjacent(cap, draft, from, direction),
                setFrameTarget: at => {
                  context.frame.targetTile = freeze({ ...at })
                },
                preparePath: (request, mode) => {
                  check(request.directions === path.directions, 'actual common flee bank required')
                  return _self._p_prepareNativePath(scope, cap, draft, request, mode)
                },
                findPath: request => {
                  check(request.directions === path.directions, 'actual common flee output required')
                  return _self._p_findNativePath(cap, draft, request, path.capacity, request.directionOffset)
                },
                artRotation: originalActorSceneryArtRotation,
                withRotation: withOriginalCritterAidRotation,
                installAid: (id, aid) => {
                  check(entity(id) === o.actor, 'actual noncentered flee ART actor required')
                  if ((word(_self._p_field(scope, o.actor, 0x13, draft)) & 1) === 0)
                    _self._p_stage(token, draft, 'currentAid', aid)
                },
                isPc: id => (_self._p_field(scope, entity(id), 0x14f, draft) === 15 ? 1 : 0),
                stopAction: id => {
                  check(entity(id) === o.actor, 'actual flee-stop actor required')
                  stopAuthorityOriginalAttackAction(o.world, _self, cap, draft)
                },
                refreshAi: () => {
                  read.stageScratch(scratch)
                  refreshOriginalNpcFleeAi(_self._p_fleeRefreshHost(token, read, scope, draft, o), read.actorId)
                },
              },
              path,
            )
            read.stageScratch(scratch)
            return result
          }
          if (name === 'beginAttack') return _self._p_beginAttack(token, read, scope, draft, o)
          if (name === 'updateAttack') return _self._p_updateAttack(token, read, scope, draft, o)
          if (name === 'release') return _self._p_releaseAttack(token, read, scope, draft, o)
          if (name === 'stopFleeAction') {
            check(
              read.context?.frame.goal === 52 && read.context.state.currentState === 6,
              'actual4293D0 flee stop callback required',
            )
            return originalAttackStopFlee({
              ..._self._p_fleeRefreshHost(token, read, scope, draft, o),
              sourceId: () => read.actorId,
              assertionFailed: (_line, expression) => fail('native flee-stop assertion: ' + expression),
            })
          }
          if (name === 'faceTarget' || name === 'faceFleeTarget') {
            const flee = name === 'faceFleeTarget'
            check(
              read.context &&
                read.context.frame.goal === (flee ? 52 : 19) &&
                readOriginalAttackGoalTable(read.context.frame.goal).rows[read.context.state.currentState]
                  ?.callback === (flee ? 0x42c240 : 0x42c0f0) &&
                read.target &&
                read.target === scope.target() &&
                read.targetId === read.target.sourcePath,
              'actual selected faceTarget operands required',
            )
            const context = read.context,
              target = read.target,
              capture = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
              row = _self._p_planningMetadata(capture, draft, false),
              known = (id: OriginalCombatObjectId) => {
                check(id === read.actorId || id === read.targetId, 'foreign faceTarget operand')
                return id === read.actorId ? o.actor : target
              }
            return (flee ? originalAttackFaceFleeTarget : originalAttackFaceTarget)({
              guard: body => draft.guard(body),
              sourceId: () => read.actorId,
              targetId: () => read.targetId,
              assertionFailed: (_line, expression) => fail('native faceTarget assertion: ' + expression),
              intField: (id, field) => _self._p_field(scope, known(id), field, draft),
              location: id => scope.location(known(id)),
              direction: originalSpellRotationBetween,
              withRotation: withOriginalCritterAidRotation,
              artExists: aid => {
                if (!row.motionContent)
                  row.motionContent = readAuthorityOriginalAttackMotionContent(o.world, _self, capture, draft)
                return validateBoundOriginalSourceAttackMotionArt(row.motionContent, o.world, o.inputs, aid)
              },
              installAid: (id, aid) => {
                check(known(id) === o.actor, 'actual faceTarget actor required')
                if ((word(_self._p_field(scope, o.actor, 0x13, draft)) & 1) === 0)
                  _self._p_stage(token, draft, 'currentAid', aid)
              },
              storeFrameAid: aid => {
                context.frame.animationAid = word(aid)
              },
            })
          }
          if (name === 'planLocation') {
            check(
              read.context?.frame.goal === 7 && read.context.state.currentState === 4,
              'actual427730 goal7 row required',
            )
            const context = read.context,
              cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
              to = context.frame.targetTile,
              scratch = structuredClone(read.readScratch()),
              path = scratch.path,
              from = scope.location(o.actor)
            check(to, 'actual initialized movement LOCATION required')
            path.ownerDepth = context.depth
            read.stageScratch(scratch)
            if ((to.low === 0 && to.high === 0) || (to.low === 0xffffffff && to.high === 0xffffffff)) return 0
            const maximum = initializeOriginalAttackPath(path, from, to)
            read.stageScratch(scratch)
            for (const initial of (read.slotFlags() & 0x4000) !== 0 ? [1] : [0, 1]) {
              const request: OriginalAttackPathData = {
                sourceId: read.actorId,
                from,
                target: to,
                maximumSteps: maximum,
                directions: path.directions,
                flags: initial,
              }
              const ready = _self._p_prepareNativePath(scope, cap, draft, request, 1),
                count = ready ? _self._p_findNativePath(cap, draft, request, path.capacity) : 0
              path.count = count
              path.from = request.from
              path.target = request.target
              read.stageScratch(scratch)
              if (count !== 0) {
                path.index = 0
                path.flags = (path.flags & ~3) >>> 0
                read.stageScratch(scratch)
                return 1
              }
            }
            stopAuthorityOriginalAttackAction(o.world, _self, cap, draft)
            return 0
          }
          if (name === 'selectPathTurn') {
            check(
              read.context &&
                ((read.context.frame.goal === 7 && read.context.state.currentState === 5) ||
                  (read.context.frame.goal === 4 && read.context.state.currentState === 6)),
              'actual42C610 movement row required',
            )
            const direction = read.readScratch().path.directions[0]
            check(
              Number.isInteger(direction) && direction! >= 0 && direction! <= 7,
              'actual first native path direction required',
            )
            read.context.frame.turnDirection = direction!
            return 1
          }
          if (name === 'turnUpdate' || name === 'cleanupTurn') {
            check(
              read.context?.frame.goal === 53 && read.context.frame.turnDirection !== undefined,
              'actual Native turn frame78 required',
            )
            const context = read.context,
              cap = recipient
                ? null
                : (apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture),
              actor = (id: string) => check(id === read.actorId, 'actual turn actor required')
            const h = {
              guard: <T>(body: () => T) => draft.guard(body),
              spellFlags: (id: string) => {
                actor(id)
                return word(_self._p_field(scope, o.actor, 0x14, draft))
              },
              objectType: (id: string) => {
                actor(id)
                return _self._p_field(scope, o.actor, 0x14f, draft)
              },
              critterFlags: (id: string) => {
                actor(id)
                return word(_self._p_field(scope, o.actor, 0xda, draft))
              },
              currentAid: (id: string) => {
                actor(id)
                return word(_self._p_field(scope, o.actor, 1, draft))
              },
              combatMode: () => readAuthorityOriginalAttackActionMode(o.world, _self, cap!, draft),
              isActiveActor: () => {
                return fail('active turn actor requires its actual action-accounting owner')
              },
              rotationMode: (id: string) => {
                actor(id)
                check(
                  readAuthorityOriginalAttackActionMode(o.world, _self, cap!, draft) === 0,
                  'active4B8040 mode requires its actual owner',
                )
                return 0
              },
              withRotation: withOriginalCritterAidRotation,
              validateArt: (aid: number) =>
                validateBoundOriginalSourceAttackMotionArt(
                  recipient
                    ? readAuthorityNpcRecipientCleanupMotionContent(o.world, _self, token, draft)
                    : readAuthorityOriginalAttackMotionContent(o.world, _self, cap!, draft),
                  o.world,
                  o.inputs,
                  aid,
                ),
              setCurrentAid: (id: string, aid: number) => {
                actor(id)
                _self._p_stage(token, draft, 'currentAid', aid)
              },
              storeGoalAid: (aid: number) => {
                context.frame.animationAid = word(aid)
              },
            }
            return (name === 'cleanupTurn' ? cleanupOriginalActorRotation : stepOriginalActorRotation)(
              h,
              read.actorId,
              context.frame.turnDirection!,
            ).nativeReturn
          }
          if (name === 'updateLocationPath') {
            check(read.context?.frame.goal === 5, 'actual425430 location movement frame required')
            const scratch = structuredClone(read.readScratch())
            if ((scratch.path.flags & 12) === 0) return 0
            check(
              readAuthorityOriginalAttackActionMode(
                o.world,
                _self,
                apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
                draft,
              ) === 0,
              'active movement accounting unsupported',
            )
            scratch.path.flags = ((scratch.path.flags & ~4) | 1) >>> 0
            let flags = read.slotFlags() & ~0x30
            if (scratch.path.flags & 8) flags |= 2
            read.setSlotFlags(flags >>> 0)
            read.stageScratch(scratch)
            return 1
          }
          if (name === 'atTargetLocation') {
            check(
              read.context &&
                ((read.context.frame.goal === 6 && read.context.state.currentState === 0) ||
                  (read.context.frame.goal === 7 && read.context.state.currentState === 0) ||
                  (read.context.frame.goal === 4 && read.context.state.currentState === 1)),
              'actual native6 target LOCATION comparison row required',
            )
            const target = read.context.frame.targetTile
            check(target, 'original recovered selector5 LOCATION was not initialized')
            return originalAttackAtTargetLocation({
              guard: body => draft.guard(body),
              targetLocation: () => target,
              sourceId: () => read.actorId,
              location: id => {
                check(id === read.actorId, 'foreign native LOCATION actor')
                return scope.location(o.actor)
              },
              assertionFailed: (_address, _line, expression) => fail('native LOCATION assertion: ' + expression),
            })
          }
          if (name === 'pathPause')
            return readAuthorityOriginalAttackActionMode(
              o.world,
              _self,
              apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
              draft,
            ) === 0
              ? 1
              : 0
          if (name === 'usesRangedWeapon') {
            check(read.context?.frame.goal === 79, 'actual Goal79 weapon-range selector required')
            let selected: ItemEntity | null = null
            return originalAttackUsesRangedWeapon({
              guard: body => draft.guard(body),
              sourceId: () => read.actorId,
              selectWeapon: id => {
                check(id === read.actorId, 'foreign native approach weapon actor')
                selected = scope.worn(1004)
                return selected?.sourcePath ?? null
              },
              weaponRange: (id, sourceId) => {
                check(
                  sourceId === read.actorId && selected && id === selected.sourcePath,
                  'actual selected native approach weapon required',
                )
                return _self._p_weaponRange(scope, selected, draft)
              },
              assertionFailed: (_address, _line, expression) =>
                fail('native approach weapon assertion: ' + expression),
            })
          }
          if (name === 'rangedTail') {
            check(
              read.context?.frame.goal === 19 &&
                readOriginalAttackGoalTable(19).rows[read.context.state.currentState]?.callback === 0x42a930,
              'actual selected42A930 tail required',
            )
            let weapon: ItemEntity | null = null
            const actor = (id: OriginalCombatObjectId) =>
              check(id === read.actorId, 'actual ranged-tail source required')
            return originalAttackIsRanged({
              guard: body => draft.guard(body),
              sourceId: () => read.actorId,
              assertionFailed: () => fail('native ranged-tail assertion'),
              intField: (id, key) => {
                actor(id)
                return _self._p_field(scope, o.actor, key, draft)
              },
              selectedCombatWeapon: id => {
                actor(id)
                weapon = scope.worn(1004)
                return weapon?.sourcePath ?? null
              },
              weaponRange: (id, source) => {
                actor(source)
                check(id === (weapon?.sourcePath ?? null), 'actual ranged-tail selected weapon required')
                return weapon ? _self._p_weaponRange(scope, weapon, draft) : 1
              },
            })
          }
          if (name === 'standing') {
            const c = read.context
            check(
              c?.frame.goal === 19 &&
                readOriginalAttackGoalTable(19).rows[c.state.currentState]?.callback === 0x42bd40,
              'actual selected42BD40 standing callback required',
            )
            const argument = readOriginalAttackGoalTable(19).rows[c.state.currentState]!.argument,
              cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
              actor = (id: string) => check(id === read.actorId, 'actual standing actor required'),
              missing = (operation: string): never =>
                fail('Source attack standing ' + operation + ' requires its complete native operation owner')
            check(argument === 0, 'actual standing table animation0 required')
            return selectOriginalActorAnimation({
              guard: body => draft.guard(body),
              sourceId: () => read.actorId,
              animationArgument: () => argument,
              currentAid: id => {
                actor(id)
                return _self._p_field(scope, o.actor, 1, draft)
              },
              setArtAnimation: (aid, animation) => {
                check(animation === argument, 'actual standing animation argument required')
                const changed = originalCurrentAidAnimationChange(word(aid), animation)
                check(!changed.rangeExceeded, 'standing animation exceeds original ART range')
                return changed.aid
              },
              setArtFrame: (aid, frame) => {
                check(frame === 0, 'actual standing frame0 required')
                return (word(aid) & 0xfff83fff) >>> 0
              },
              artExists: aid =>
                validateBoundOriginalSourceAttackMotionArt(
                  readAuthorityOriginalAttackMotionContent(o.world, _self, cap, draft),
                  o.world,
                  o.inputs,
                  aid,
                ),
              installAid: (id, aid) => {
                actor(id)
                if ((word(_self._p_field(scope, o.actor, 0x13, draft)) & 1) === 0)
                  _self._p_stage(token, draft, 'currentAid', aid)
              },
              writeFrameAnimationAid: aid => {
                c.frame.animationAid = word(aid)
              },
              artInfo: aid => {
                const clip = _self._p_moveClip(cap, draft, aid)
                return { status: 0, fps: clip.rawFps }
              },
              setFrameIntervalMs: frameIntervalMs => read.stageScratch({ ...read.readScratch(), frameIntervalMs }),
              reportArtFailure: () => missing('ART metadata diagnostic'),
              assertionFailed: () => missing('assertion'),
              debugBreak: () => missing('debug break'),
            })
          }
          if (name === 'repeatAttack') {
            const c = read.context,
              target = read.target
            check(
              c?.frame.goal === 19 &&
                target &&
                target === scope.target() &&
                readOriginalAttackGoalTable(19).rows[c.state.currentState]?.callback === 0x429760,
              'actual selected429760 repeat callback required',
            )
            const entity = (id: OriginalCombatObjectId) => {
                check(id === read.actorId || id === read.targetId, 'actual repeat actor/target required')
                return id === read.actorId ? o.actor : target
              },
              field = (id: OriginalCombatObjectId, key: number) => _self._p_field(scope, entity(id), key, draft),
              missing = (operation: string): never =>
                fail('Source attack repeat ' + operation + ' requires its complete native operation owner')
            return originalAttackAutoRepeat({
              guard: body => draft.guard(body),
              sourceId: () => read.actorId,
              targetId: () => read.targetId,
              assertionFailed: () => missing('assertion'),
              combatMode: id => readOriginalCombatMode(id, { guard: body => draft.guard(body), intField: field }),
              isPc: id => (field(id, 0x14f) === 15 ? 1 : 0),
              autoAttack: () => missing('controlled PC input policy'),
              intField: field,
              isDead: id => (originalCritterIsDead(scope.resources(entity(id)).hitPoints) ? 1 : 0),
              isBusted: () => missing('busted target'),
              slotFlags: () => read.slotFlags(),
              turnBased: () => {
                check(
                  _self._p_owners().realtime === true && !_self._p_owners().actionAccountingActive,
                  'actual realtime repeat accounting required',
                )
                return 0
              },
              setPathWordCE0: () => missing('PC repeat path reset'),
              setSlotFlags: () => missing('PC repeat flags'),
            })
          }
          if (name === 'rawInterruptMode') {
            check(_self._p_owners().realtime === true, 'actual source idle interrupt policy required')
            return 0
          }
          if (name === 'budgetInterrupt') {
            assertAuthorityOriginalAttackMutationCallback(token, _self, o.world, draft)
            const c = read.context,
              p = c?.state.process
            check(
              c && p?.origin === 'budget' && p.phase === 'callback' && p.callbacks === 101,
              'actual423560 callback-budget transition required',
            )
            const cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture
            //423560:4B7C90, clear5A5978,44E2C0(actual slot,6). The kernel's
            //private budget origin represents that cleared current index; its
            //following phases own cancellation, reverse cleanup and physical free.
            //The queue reservation remains real until those phases retire it.
            stopAuthorityOriginalAttackAction(o.world, _self, cap, draft)
            return
          }
          if (name === 'afterInterrupt') {
            continueOriginalActorAfterInterrupt({
              guard: body => draft.guard(body),
              sourceId: () => read.actorId,
              objectType: id => {
                check(id === read.actorId, 'actual Native post-interrupt actor required')
                return _self._p_field(scope, o.actor, 0x14f, draft)
              },
              localTurnActorEnabled: () => Number(_self._p_owners().localTurnActorEnabled),
              combatMode: id => {
                check(id === read.actorId, 'actual Native post-interrupt combat subject required')
                return readOriginalCombatMode(id, {
                  guard: body => draft.guard(body),
                  intField: (_id, key) => _self._p_field(scope, o.actor, key, draft),
                })
              },
              critterFlags2: id => {
                check(id === read.actorId, 'actual Native post-interrupt DB subject required')
                return _self._p_field(scope, o.actor, 0xdb, draft)
              },
              startFidget: id => {
                check(id === read.actorId, 'actual Native idle continuation actor required')
                read.deferNativeFidget()
              },
            })
            return
          }
          if (
            name === 'beginFidget' ||
            name === 'updateFidget' ||
            name === 'continueFidget' ||
            name === 'debitFidget'
          )
            return _self._p_fidget(token, read, scope, draft, o, name)
          if (name === 'debitMotion') {
            const c = read.context
            check(
              c &&
                c.state.process?.phase === 'callback' &&
                readOriginalAttackGoalTable(c.frame.goal).rows[c.state.currentState]?.callback === 0x433270 &&
                (c.frame.self.low !== 0 || c.frame.self.high !== 0),
              'actual selected433270 mover required',
            )
            // The table argument1 is ignored:433270 calls40D9F0 on its slot
            // operand, discards that comparison, then4B7CD0(self,4).
            check(
              _self._p_localPc(draft) === null &&
                _self._p_owners().localTurnActorEnabled === false &&
                !_self._p_owners().actionAccountingActive,
              'active Native motion debit4 requires its defining owner',
            )
            return 1
          }
          if (name === 'cleanupMotion') {
            check(
              read.context &&
                (read.context.frame.goal === 5 || read.context.frame.goal === 61 || read.context.frame.goal === 80) &&
                readOriginalAttackGoalTable(read.context.frame.goal).rows[14]!.callback === 0x430f20,
              'actual movement cleanup frame required',
            )
            const context = read.context,
              capture = recipient
                ? null
                : (apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture)
            return originalAttackCleanupMovement({
              guard: body => draft.guard(body),
              actorPresent: () => context.frame.self.low !== 0 || context.frame.self.high !== 0,
              assertionFailed: (_line, expression) => fail('native movement cleanup assertion: ' + expression),
              reportAnimationStatistics: () =>
                fail('native movement cleanup statistics requires its genuine diagnostic owner'),
              slotFlags: () => read.slotFlags(),
              processingMode: () =>
                recipient
                  ? readAuthorityNpcRecipientCleanupPolicy(o.world, _self, token, draft).processingMode
                  : readAuthorityOriginalAttackProcessingMode(o.world, _self, capture!, draft),
              currentAid: () => _self._p_field(scope, o.actor, 1, draft),
              pathOwnerDepth: () => read.readScratch().path.ownerDepth,
              stackDepth: () => context.state.frames.length - 1,
              pathFlags: () => read.readScratch().path.flags,
              setPathFlags: flags => {
                const scratch = read.readScratch()
                read.stageScratch({ ...scratch, path: { ...scratch.path, flags } })
              },
            })
          }
          if (name === 'cleanupRoot') {
            check(
              read.context && readOriginalAttackGoalTable(read.context.frame.goal).rows[14]!.callback === 0x42b090,
              'actual original root cleanup row required',
            )
            const capture = recipient
                ? null
                : (apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture),
              actor = o.actor,
              sameActor = (id: OriginalCombatObjectId) => {
                check(id === read.actorId, 'foreign Native cleanup actor')
                return actor
              }
            return originalAttackCleanup({
              guard: body => draft.guard(body),
              processingMode: () =>
                recipient
                  ? readAuthorityNpcRecipientCleanupPolicy(o.world, _self, token, draft).processingMode
                  : readAuthorityOriginalAttackProcessingMode(o.world, _self, capture!, draft),
              legacyNetworkFlags: () => _self._p_owners().legacyNetworkFlags,
              sourceId: () => read.actorId,
              slotFlags: () => read.slotFlags(),
              intField: (id, field) => _self._p_field(scope, sameActor(id), field, draft),
              concealed: id => {
                const entity = sameActor(id),
                  type = _self._p_field(scope, entity, 0x14f, draft)
                return type === 15 || type === 16 ? _self._p_field(scope, entity, 0xda, draft) & 1 : 0
              },
              setCurrentAid: (id, aid) => {
                const entity = sameActor(id)
                if ((word(_self._p_field(scope, entity, 0x13, draft)) & 1) === 0)
                  _self._p_stage(token, draft, 'currentAid', aid)
              },
              setScreenOffset: (id, x, y) => {
                const entity = sameActor(id)
                check(x === 0 && y === 0, 'actual cleanup zero offset required')
                if ((word(_self._p_field(scope, entity, 0x13, draft)) & 1) === 0)
                  _self._p_stage(token, draft, 'screenOffset', [x, y])
              },
              sendLegacyUpdate: () => fail('legacy network cleanup requires its native packet owner'),
              assertionFailed: (_address, _line, expression) => fail('native cleanup assertion: ' + expression),
            })
          }
          if (name === 'finish')
            return originalAttackFinish({
              guard: body => draft.guard(body),
              sourceId: () => read.actorId,
              assertionFailed: (_address, _line, expression) => fail('native assertion: ' + expression),
            })
          if (name === 'targetValid') {
            check(
              read.context?.frame.goal === 18 && read.target && read.targetId,
              'actual parent18 target callback required',
            )
            const target = read.target
            check(
              target === scope.target() && read.targetId === target.sourcePath,
              'native target getter requires its current admitted Source role',
            )
            const nativeType = () => scope.intField(target, 0x14f),
              dead = () => (originalCritterIsDead(scope.resources(target).hitPoints) ? 1 : 0)
            return originalAttackTargetAlive({
              guard: body => draft.guard(body),
              sourceId: () => read.targetId,
              intField: () => nativeType(),
              isDead: dead,
            })
          }
          if (name === 'needsGetUp') {
            if (word(_self._p_field(scope, o.actor, 0x13, draft)) & 3) return 0
            const type = word(_self._p_field(scope, o.actor, 0x14f, draft))
            return (type === 15 || type === 16) && _self._p_animation(scope, draft) === 7 ? 1 : 0
          }
          if (name === 'concealed') {
            const type = word(_self._p_field(scope, o.actor, 0x14f, draft))
            if ((type !== 15 && type !== 16) || _self._p_animation(scope, draft) !== 5) return 0
            return word(_self._p_field(scope, o.actor, 0x14f, draft)) === 15 ? 0 : 1
          }
          if (name === 'planNearObject' || name === 'updateMoveTarget') {
            const context = read.context,
              o = _self.readBindings()
            check(
              context &&
                (name === 'planNearObject'
                  ? context.frame.goal === 8 && context.state.currentState === 4
                  : context.frame.goal === 61 && context.state.currentState === 4),
              'actual selected MoveNear path callback required',
            )
            const handle = context.frame.target,
              target = apply(referenceResolve, o.references, [handle])?.entity
            check(
              target?.base.type === 'Portal',
              'Native MoveNear currently requires its actual retained Portal target',
            )
            const cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
              operands = readAuthorityOriginalNativePortalOperands(o.world, _self, token, draft),
              location = (id: OriginalCombatObjectId) => {
                check(
                  id === read.actorId || id === target.sourcePath,
                  'actual MoveNear Source actor/Portal LOCATION required',
                )
                return id === read.actorId ? scope.location(o.actor) : operands.location
              },
              scratch = structuredClone(read.readScratch()),
              path = scratch.path,
              guard = <T>(body: () => T): T =>
                draft.guard(() => {
                  operands.review()
                  const result = body()
                  operands.review()
                  return result
                })
            let result: 0 | 1
            if (name === 'planNearObject')
              result = originalMoveNearObjectPath({
                guard,
                sourceId: () => read.actorId,
                targetId: () => target.sourcePath,
                assertionFailed: (_address, _line, expression) => fail('native MoveNear assertion: ' + expression),
                legacyNetworkFlags: () => {
                  check(_self._p_owners().legacyNetworkFlags === 0, 'actual offline MoveNear policy required')
                  return 0
                },
                clientPath: () => fail('client-owned paths are unavailable on this authoritative server'),
                path: () => path,
                stackDepth: () => context.depth,
                targetFlags: () => operands.flags,
                frameRange: () => i32(context.frame.rangeData),
                targetType: () => operands.type,
                setTargetOff: () => fail('MoveNear temporary Off requires its separate non-Portal target owner'),
                clearTargetOff: () => fail('MoveNear temporary Off requires its separate non-Portal target owner'),
                location,
                initializePath: (actual, a, b, source) => {
                  check(actual === path && source === read.actorId, 'actual MoveNear common path bank required')
                  const maximum = initializeOriginalAttackPath(path, a, b)
                  read.stageScratch(scratch)
                  return maximum
                },
                setFrameTarget: to => {
                  context.frame.targetTile = freeze({ low: word(to.low), high: word(to.high) })
                },
                frameTarget: () => context.frame.targetTile,
                slotFlags: () => read.slotFlags(),
                preparePath: (request, mode) => {
                  check(mode === 1 && request.directions === path.directions, 'actual MoveNear mode1 buffer required')
                  return _self._p_prepareNativePath(scope, cap, draft, request, mode)
                },
                findPath: request => {
                  check(request.directions === path.directions, 'actual MoveNear common path output required')
                  if ((request.flags & 1) === 0) return _self._p_findNativePath(cap, draft, request, path.capacity)
                  // This server NPC Portal task omits the destination object, not
                  // the surrounding Wall edges. Search the actual complete route
                  // first; trim only a batch that reaches the retained Portal.
                  const complete = { ...request, flags: (request.flags & ~1) >>> 0 },
                    count = _self._p_findNativePath(cap, draft, complete, path.capacity)
                  request.partialCount = complete.partialCount
                  return sourceNpcPortalApproachCount(request.from, request.target, count, request.directions)
                },
                isPc: id => {
                  check(id === read.actorId, 'actual MoveNear source type required')
                  return _self._p_field(scope, o.actor, 0x14f, draft) === 15 ? 1 : 0
                },
                stopAction: () => stopAuthorityOriginalAttackAction(o.world, _self, cap, draft),
                replicatePath: () => fail('offline MoveNear cannot replicate through an unbound network service'),
              })
            else
              result = originalMoveTarget({
                guard,
                targetId: () => target.sourcePath,
                location,
                frameTarget: () => context.frame.targetTile,
                path: () => path,
                cleanupMotion: () => _self._p_continueMovement(token, read, scope, draft, o),
                stackDepth: () => context.state.frames.length - 1,
                frameField90: () => context.frame.word,
                setFrameField90: (index, value) => {
                  check(
                    Number.isInteger(index) && index >= 0 && index < context.state.frames.length - 1,
                    'actual MoveNear parent frame90 required',
                  )
                  context.state.frames[index]!.word = word(value)
                },
                slotFlags: () => read.slotFlags(),
                setSlotFlags: value => read.setSlotFlags(value),
                legacyNetworkFlags: () => {
                  check(_self._p_owners().legacyNetworkFlags === 0, 'actual offline moving-target policy required')
                  return 0
                },
              })
            read.stageScratch(scratch)
            return result
          }
          if (name === 'planApproach') {
            check(
              read.context?.frame.goal === 79 &&
                read.target &&
                read.target === scope.target() &&
                read.targetId === read.target.sourcePath,
              'actual selected Goal79 Source target planning operands required',
            )
            const capture = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
              image = _self._p_planningArtwork(capture, draft),
              context = read.context,
              target = read.target,
              scratch = structuredClone(read.readScratch()),
              path = scratch.path,
              known = (id: OriginalCombatObjectId) => {
                check(id === read.actorId || id === read.targetId, 'actual approach actor/target required')
                return id === read.actorId ? o.actor : target
              }
            const result = originalAttackPlanApproach({
              guard: body => draft.guard(body),
              sourceId: () => read.actorId,
              targetId: () => read.targetId,
              assertionFailed: (_address, _line, expression) => fail('native approach assertion: ' + expression),
              legacyNetworkFlags: () => {
                check(_self._p_owners().legacyNetworkFlags === 0, 'actual original-offline path policy required')
                return 0
              },
              clientPath: () => fail('client-owned original paths are unavailable on this authoritative server'),
              path: () => path,
              stackDepth: () => context.depth,
              targetFlags: id => _self._p_field(scope, known(id), 0x13, draft),
              frameRange: () => i32(context.frame.rangeData),
              location: id => scope.location(known(id)),
              initializePath: (path, from, to, source) => {
                check(path === scratch.path && source === read.actorId, 'same actual common path bank required')
                const maximum = initializeOriginalAttackPath(path, from, to)
                read.stageScratch(scratch)
                return maximum
              },
              setFrameTarget: to => {
                context.frame.targetTile = freeze({ low: word(to.low), high: word(to.high) })
              },
              slotFlags: () => read.slotFlags(),
              preparePath: (request, mode) => {
                check(
                  mode === 0 && request.directions === path.directions,
                  'actual common native425BF0 mode0 buffer required',
                )
                return _self._p_prepareNativePath(scope, capture, draft, request, mode)
              },
              findPath: request => {
                check(request.directions === path.directions, 'actual common Native path output required')
                return _self._p_findNativePath(capture, draft, request, path.capacity)
              },
              isPc: id => (_self._p_field(scope, known(id), 0x14f, draft) === 15 ? 1 : 0),
              stopAction: () => stopAuthorityOriginalAttackAction(o.world, _self, capture, draft),
              replicatePath: () => fail('offline Source path cannot replicate through an unbound network service'),
              frameTarget: () => context.frame.targetTile,
            })
            read.stageScratch(scratch)
            return result
          }
          if (name === 'updateApproachTarget') {
            check(
              read.context?.frame.goal === 80 &&
                read.target &&
                read.target === scope.target() &&
                read.targetId === read.target.sourcePath,
              'actual Goal80 Source target maintenance required',
            )
            const context = read.context,
              target = read.target,
              scratch = structuredClone(read.readScratch())
            let selected: ItemEntity | null = null
            const result = originalAttackUpdateApproachTarget({
              guard: body => draft.guard(body),
              sourceId: () => read.actorId,
              targetId: () => read.targetId,
              path: () => scratch.path,
              frameTarget: () => context.frame.targetTile,
              location: id => {
                check(id === read.actorId || id === read.targetId, 'foreign native maintenance LOCATION')
                return scope.location(id === read.actorId ? o.actor : target)
              },
              continuation: (source, destination) => {
                check(
                  source === read.actorId && destination === read.targetId,
                  'actual maintenance continuation pair required',
                )
                return _self._p_queryContinuation(scope, target, draft)
              },
              ray: (source, at) => {
                check(source === read.actorId, 'actual maintenance ray source required')
                const ray = _self._p_ray(target, at, draft)
                return freeze({ difficulty: ray.value, blockerId: ray.objectId })
              },
              selectWeapon: source => {
                check(source === read.actorId, 'actual maintenance weapon actor required')
                selected = scope.worn(1004)
                return selected?.sourcePath ?? null
              },
              weaponRange: (weapon, source) => {
                check(
                  source === read.actorId && selected && weapon === selected.sourcePath,
                  'actual maintenance selected weapon required',
                )
                return _self._p_weaponRange(scope, selected, draft)
              },
              stackDepth: () => context.state.frames.length - 1,
              setFrameRange: (index, value) => {
                check(
                  Number.isInteger(index) && index >= 0 && index < context.state.frames.length - 1,
                  'actual ancestor frame range required',
                )
                context.state.frames[index]!.rangeData = i32(value)
              },
              cleanupMotion: () => _self._p_continueMovement(token, read, scope, draft, o),
              frameField90: () => context.frame.word,
              setFrameField90: (index, value) => {
                check(
                  Number.isInteger(index) && index >= 0 && index < context.state.frames.length - 1,
                  'actual parent frame90 required',
                )
                context.state.frames[index]!.word = word(value)
              },
              slotFlags: () => read.slotFlags(),
              setSlotFlags: value => read.setSlotFlags(value),
              legacyNetworkFlags: () => {
                check(_self._p_owners().legacyNetworkFlags === 0, 'actual original-offline maintenance policy required')
                return 0
              },
            })
            read.stageScratch(scratch)
            return result
          }
          if (name === 'classifyBlocker') return _self._p_classifyBlocker(read, scope, draft, o)
          if (name === 'sceneryContext') return _self._p_sceneryContext(read, scope, draft, o)
          if (name === 'approachSound') {
            check(read.context?.frame.goal === 79, 'actual selected Goal79 sound callback required')
            const context = read.context
            return originalAttackApproachSound({
              guard: body => draft.guard(body),
              sourceId: () => read.actorId,
              assertionFailed: (_address, _line, expression) =>
                fail('native approach sound assertion: ' + expression),
              soundId: () => i32(context.frame.soundId),
              playSound: (id, repeat, source) => {
                check(
                  id === context.frame.soundId && repeat === 1 && source === read.actorId,
                  'actual current-frame Source sound operands required',
                )
                // Original41B930 tests audio before LOCATION/volume/playback.
                // This is the actual Server's immutable muted policy, not a Run
                // owner, guessed sound handle or caller-supplied audio verdict.
                check(
                  readAuthorityOriginalNativeSoundPolicy(o.world, _self, draft) === 'server-muted-v1',
                  'reached native audio playback requires its actual operation owner',
                )
                return -1
              },
              stackDepth: () => context.state.frames.length - 1,
              setFrameSound: (index, id) => {
                check(
                  Number.isInteger(index) && index >= 0 && index < context.state.frames.length && id === -1,
                  'actual active frame sound write required',
                )
                context.state.frames[index]!.soundId = id
              },
            })
          }
          if (name === 'nearTarget' && (read.context?.frame.goal === 38 || read.context?.frame.goal === 8)) {
            const context = read.context,
              handle = context.frame.target,
              target = apply(referenceResolve, o.references, [handle])?.entity
            check(
              ((context.frame.goal === 38 && context.state.currentState === 1) ||
                (context.frame.goal === 8 && context.state.currentState === 0)) &&
                target?.base.type === 'Portal',
              'actual selected UseObject/MoveNear near-target Portal required',
            )
            const cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
              operands = readAuthorityOriginalNativePortalOperands(o.world, _self, token, draft),
              from = scope.location(o.actor),
              to = operands.location
            operands.review()
            const result = originalAttackNearTarget({
              guard: body => draft.guard(body),
              sourceId: () => read.actorId,
              targetId: () => target.sourcePath,
              rangeData: () => i32(context.frame.rangeData),
              location: id => {
                check(id === read.actorId || id === target.sourcePath, 'foreign UseObject LOCATION')
                return id === read.actorId ? from : to
              },
              distance: (a, b) => {
                const dx = BigInt(a.low) - BigInt(b.low),
                  dy = BigInt(a.high) - BigInt(b.high),
                  x = dx < 0n ? -dx : dx,
                  y = dy < 0n ? -dy : dy
                return x > y ? x : y
              },
              rotation: (a, b, id) => {
                check(id === target.sourcePath, 'actual UseObject direction target required')
                return originalSpellRotationBetween(a, b)
              },
              collision: (id, a, b, direction) => {
                check(id === read.actorId, 'actual UseObject mover required')
                return _self._p_nearCollision(scope, cap, draft, target, a, b, direction, read)
              },
              assertionFailed: (_address, _line, expression) =>
                fail('native UseObject approach assertion: ' + expression),
            })
            operands.review()
            return result
          }
          if (name === 'nearTarget') {
            check(
              read.context &&
                read.target &&
                read.target === scope.target() &&
                read.targetId === read.target.sourcePath,
              'actual selected Source approach operand required',
            )
            const target = read.target,
              context = read.context
            return originalAttackNearTarget({
              guard: body => draft.guard(body),
              sourceId: () => read.actorId,
              targetId: () => read.targetId,
              rangeData: () => i32(context.frame.rangeData),
              location: id => {
                check(id === read.actorId || id === read.targetId, 'foreign native approach LOCATION')
                return scope.location(id === read.actorId ? o.actor : target)
              },
              distance: (from, to) => {
                const x = BigInt(from.low) - BigInt(to.low),
                  y = BigInt(from.high) - BigInt(to.high),
                  ax = x < 0n ? -x : x,
                  ay = y < 0n ? -y : y
                return ax > ay ? ax : ay
              },
              //4B8D50 consumes only the two packed LOCATIONs; the recovered
              // caller's extra target words are not offset/actor parameters.
              rotation: (from, to, id) => {
                check(id === read.targetId, 'actual selected direction target required')
                return originalSpellRotationBetween(from, to)
              },
              collision: (id, from, to, rotation) => {
                check(id === read.actorId, 'actual selected near-target mover required')
                return _self._p_nearCollision(
                  scope,
                  apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
                  draft,
                  target,
                  from,
                  to,
                  rotation,
                )
              },
              assertionFailed: (_address, _line, expression) => fail('native approach assertion: ' + expression),
            })
          }
          if (name === 'continuation' || name === 'inAttackRange') {
            check(
              read.context &&
                read.target &&
                read.target === scope.target() &&
                read.targetId === read.target.sourcePath,
              'actual selected Source continuation/range operand required',
            )
            const target = read.target,
              known = new Map<string, AuthorityEntity>([
                [read.actorId, o.actor],
                [read.targetId, target],
              ])
            const entity = (id: OriginalCombatObjectId) => {
                check(id !== null && known.has(id), 'foreign native continuation/range object')
                return known.get(id)!
              },
              field = (id: OriginalCombatObjectId, key: number) => _self._p_field(scope, entity(id), key, draft),
              location = (id: OriginalCombatObjectId) => scope.location(entity(id)),
              obstruction = (id: OriginalCombatObjectId, at: Readonly<{ low: number; high: number }>) => {
                check(entity(id) === o.actor, 'foreign native ray source')
                return _self._p_ray(target, at, draft)
              }
            if (name === 'continuation')
              return originalAttackContinuation({
                guard: body => draft.guard(body),
                sourceId: () => read.actorId,
                targetId: () => read.targetId,
                queryContinuation: (sourceId, targetId) => (
                  check(
                    sourceId === read.actorId && targetId === read.targetId,
                    'actual root continuation pair required',
                  ),
                  _self._p_queryContinuation(scope, target, draft)
                ),
                turnBased: () => {
                  check(_self._p_owners().realtime === true, 'actual realtime continuation policy required')
                  return 0
                },
                endTurn: () => fail('reached native end-turn requires its Source combat owner'),
              })
            return admitOriginalAttackRange(read.actorId, read.targetId, {
              guard: body => draft.guard(body),
              intField: field,
              location,
              selectWeapon: id => {
                check(entity(id) === o.actor, 'foreign native selected weapon actor')
                const item = scope.worn(1004)
                if (item) known.set(item.sourcePath, item)
                return item?.sourcePath ?? null
              },
              weaponRange: (id, sourceId) => {
                check(entity(sourceId) === o.actor, 'foreign native range actor')
                return _self._p_weaponRange(scope, entity(id) as ItemEntity, draft)
              },
              distance: (a, b) => {
                const x = BigInt(a.low) - BigInt(b.low),
                  y = BigInt(a.high) - BigInt(b.high),
                  ax = x < 0n ? -x : x,
                  ay = y < 0n ? -y : y
                return ax > ay ? ax : ay
              },
              obstruction,
              assertion: (_address, _line, role) => fail('native range assertion: ' + role),
              debugBreak: () => fail('native range debug break'),
            })
          }
          fail('reached Source attack callback ' + name + ' requires its complete native operation owner')
        },
        token,
        false,
        false,
        recipient,
      ),
    ),
  )
}

export function _m_prepareRestoreBinding(_self: AuthorityOriginalAttackNative, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  image: unknown,
  placement: PreparedPartyPlacement,
  motionContent: OriginalSourceAttackMotionContent,
): PreparedAuthorityOriginalSourceBinding {
  check(
    !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning &&
      !_self._p_pending &&
      !_self._p_busy &&
      _self._p_active === 0 &&
      !_self._p_frameWork &&
      !_self._p_crossingWork &&
      !_self._p_planningCursor &&
      apply(planningSize, _self._p_planningCaps, []) === 0,
    'quiescent Native actor required for restore',
  )
  const token = freeze({})
  _self._p_restoreReservation = token
  try {
    const o = _self._p_options,
      before = _self._p_state,
      stamp = _self._p_allocation
    check(o && before && stamp, 'Native restore owner retired')
    const enginePhase = Object.getOwnPropertyDescriptor(o.engine, 'phase'),
      engineDisposed = Object.getOwnPropertyDescriptor(o.engine, 'disposed')
    check(
      enginePhase &&
        Object.hasOwn(enginePhase, 'value') &&
        enginePhase.value === 'idle' &&
        engineDisposed &&
        Object.hasOwn(engineDisposed, 'value') &&
        engineDisposed.value === false,
      'Native restoration requires the actual idle engine',
    )
    assertAuthorityOriginalSourceAttackNativeMetadata(o.world, _self)
    const expected = readAuthorityOriginalSourceAttackRestoreOwners(o.world, _self),
      r = readAuthorityOriginalSourceRestore(generation, expected, 'before')
    check(
      r.mode === 'restore' &&
        r.references === o.references &&
        r.beforeRegistry === o.manager.entities &&
        r.beforeResourceEpoch !== r.resourceEpoch,
      'Native restore requires the actual new Resource generation',
    )
    assertManagerSpatialAllocation(o.manager, stamp, o.actor as unknown as Entity)
    // Authenticate private World/Input/Native roles before Source suppliers.
    const actual = readAuthorityOriginalSourceAttackNativeOwners(o.world, _self)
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
      check(actual[key] === o[key], 'Native restore Source tuple changed')
    assertAuthorityOriginalSourceAttackInputBindings(o.inputs, o.world)
    const saved = readOriginalNativeCombatCheckpoint(image)
    check(
      saved.sourceActorId === o.actor.sourcePath && saved.playerId === o.player.sourcePath,
      'Native restore actor identities differ',
    )
    const selected = readAuthorityRuntimeReferenceCandidateSelectedMember(
        r.allocations,
        o.references,
        o.manager,
        r.registry,
        o.actor,
        'before',
        r.registration,
      ),
      savedReference = saved.references.find(row => row.id === saved.sourceActorId),
      beforeHandle = apply(referenceHandle, o.references, [o.actor]) as Readonly<{ low: number; high: number }> | null
    check(
      selected?.actor === o.actor &&
        selected.row.active &&
        savedReference &&
        beforeHandle &&
        selected.row.handle.low === savedReference.handle.low &&
        selected.row.handle.high === savedReference.handle.high,
      'Native restore requires its active genuine saved Reference',
    )
    // Resolve the word against actual sealed ART bytes, never saved ECS data.
    readBoundOriginalSourceAttackMotionClip(motionContent, o.world, o.inputs, saved.actorWords.currentAid)
    const work: ActorRestore = {
      token,
      generation,
      expected,
      options: o,
      placement,
      motionContent,
      before,
      after: saved.actorWords,
      beforeRegistry: r.beforeRegistry,
      registry: r.registry,
      beforeHandle: freeze({ ...beforeHandle }),
      afterHandle: freeze({ ...selected.row.handle }),
      beforeEpoch: r.beforeResourceEpoch,
      afterEpoch: r.resourceEpoch,
      phase: 'prepared',
    }
    check(_self._p_restorePlacement(work) === 'prepared', 'Native restore requires prepared physical placement')
    assertAuthorityOriginalSourceAttackNativeMetadata(o.world, _self)
    check(
      _self._p_restoreReservation === token &&
        !_self._p_restore &&
        !_self._p_pending &&
        _self._p_options === o &&
        _self._p_state === before &&
        _self._p_allocation === stamp,
      'Native actor changed during restore preparation',
    )
    _self._p_restore = work
  } finally {
    if (_self._p_restoreReservation === token) _self._p_restoreReservation = null
  }
  const owner = new NativeWeakRef(_self),
    step = (operation: NativeRestoreOperation) => {
      const value = apply(nativeDeref, owner, []) as AuthorityOriginalAttackNative | undefined
      check(value, 'Native restore owner expired')
      value._p_restoreStep(token, operation)
    }
  return freeze({
    preflightApply: () => step('preflightApply'),
    apply: () => step('apply'),
    preflightRollback: () => step('preflightRollback'),
    rollback: () => step('rollback'),
    rollbackComplete: () => step('rollbackComplete'),
    publish: () => step('publish'),
    discard: () => step('discard'),
  })
}

export function _m__p_restorePlacement(_self: AuthorityOriginalAttackNative, work: ActorRestore): ReturnType<typeof readAuthorityPartyPlacementPhysical>['phase'] {
  const value = readAuthorityPartyPlacementPhysical(work.placement),
    o = work.options
  let selected: (typeof value.rows)[number] | undefined
  for (const row of value.rows)
    if (row.entity === o.actor) {
      check(!selected, 'duplicate Native physical restore row')
      selected = row
    }
  check(
    selected &&
      selected.source === o.map &&
      selected.destination === o.map &&
      selected.origin[0] === work.before.location.high &&
      selected.origin[1] === work.before.location.low &&
      selected.position[0] === work.after.location.high &&
      selected.position[1] === work.after.location.low,
    'Native restore lost its actual physical placement',
  )
  return value.phase
}

export function _m_restorePhysicalPose(_self: AuthorityOriginalAttackNative, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): AuthorityOriginalAttackNativeActorState | null {
  const o = _self._p_options
  check(o && o.world === world && o.actor === actor, 'foreign Native restore pose operands')
  const work = _self._p_restore
  if (!work) return null
  check(
    work.options === o && _self._p_state === (work.phase === 'applied' ? work.after : work.before),
    'Native restore pose prefix changed',
  )
  const phase = _self._p_restorePlacement(work)
  check(phase !== 'failed', 'Native restore physical placement failed')
  return phase === 'applied' ? work.after : work.before
}
