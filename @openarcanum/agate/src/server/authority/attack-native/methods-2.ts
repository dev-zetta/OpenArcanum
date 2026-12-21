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
  apply,
  assertMoveScript,
  captureMoveScript,
  check,
  fail,
  freeze,
  groundRevision,
  groundRows,
  i32,
  metadataMoveScript,
  nativeDeref,
  nativePlanningActive,
  nativeWorldImage,
  nativeWorldServices,
  planningSceneryRoutes,
  readNativeAmmoAmount,
  referenceHandle,
  referenceResolve,
  releaseMoveScript,
  word,
  type AuthorityOriginalAttackNativeActorState,
  type AuthorityOriginalAttackNativeBindings,
  type AuthorityOriginalAttackNativeCrossingClaim,
  type AuthorityOriginalAttackPlanningCapture,
  type OriginalNativePortalDecision,
} from '../AuthorityOriginalAttackNative'

export function _m__p_nearCollision(_self: AuthorityOriginalAttackNative, 
  scope: AuthorityOriginalSourceAttackReadScope,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  target: AuthorityEntity,
  from: Readonly<{ low: number; high: number }>,
  to: Readonly<{ low: number; high: number }>,
  rotation: number,
  portalUse?: AuthorityOriginalAttackCallbackReading,
): 0 | 1 {
  const o = _self.readBindings(),
    owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, _self),
    image = portalUse
      ? _self._p_planningMovementImage(cap, draft)
      : (apply(nativeWorldImage, _self, [cap, draft]) as AuthorityOriginalNpcPlanningReservation),
    ports = planningSceneryRoutes(),
    services = apply(nativeWorldServices, _self, [cap, draft]) as ReturnType<
      AuthorityOriginalAttackNative['planningWorldServices']
    >,
    editor = apply(nativeDeref, services.editor, []) as object | undefined,
    mover = apply(referenceHandle, o.references, [o.actor]),
    destination = apply(referenceHandle, o.references, [target])
  check(editor && mover && destination, 'actual selected Native collision tuple required')
  if (portalUse) {
    const context = portalUse.context
    check(
      context &&
        target.base.type === 'Portal' &&
        ((portalUse.port === 'portalUse' &&
          context.frame.goal === 12 &&
          context.state.currentState === 5 &&
          context.frame.block?.low === destination.low &&
          context.frame.block.high === destination.high) ||
          (portalUse.port === 'nearTarget' &&
            ((context.frame.goal === 38 && context.state.currentState === 1) ||
              (context.frame.goal === 8 && context.state.currentState === 0)) &&
            context.frame.target.low === destination.low &&
            context.frame.target.high === destination.high)),
      'actual selected Native Portal approach/Use collision required',
    )
  } else check(target === scope.target(), 'actual selected Native near-target tuple required')
  const leases = new Map<object, readonly Readonly<{ low: number; high: number }>[]>(),
    same = (a: Readonly<{ low: number; high: number }>, b: Readonly<{ low: number; high: number }>) =>
      a.low === b.low && a.high === b.high,
    fact = (h: Readonly<{ low: number; high: number }>, facet: 'base' | 'flags' | 'spell' | 'portal' | 'life') =>
      portalUse
        ? {
            ...ports.readAuthorityOriginalAttackCollisionFact(
              image,
              editor,
              owners.ground,
              draft,
              h,
              facet === 'life' ? 'base' : facet,
            ),
            dead:
              facet === 'life'
                ? ports.readAuthorityOriginalAttackMovementLife(image, editor, owners.ground, draft, h)
                : null,
          }
        : ports.readAuthorityOriginalAttackRayFact(image, editor, owners.ground, draft, h, facet),
    review = () =>
      portalUse
        ? ports.assertAuthorityOriginalAttackSceneryImage(image, editor, owners.ground, draft, mover, from)
        : ports.assertAuthorityOriginalAttackRayImage(image, editor, owners.ground, draft, mover, destination)
  review()
  check(
    same(fact(mover, 'base').location, from) &&
      same(fact(destination, 'base').location, to) &&
      rotation === originalSpellRotationBetween(from, to),
    'actual captured near-target LOCATION/direction required',
  )
  let originalFlags: number | undefined, targetFlags: number | undefined
  const host: OriginalActorCollisionHost<Readonly<{ low: number; high: number }>, object> = {
    queryLocation: (at, mask) => {
      check(mask === 3 || mask === 0x3801f, 'actual near-target43FDC0 query mask required')
      const rows = portalUse
          ? ports.queryAuthorityOriginalAttackCollisionGround(image, editor, owners.ground, draft, at, mask)
          : ports.queryAuthorityOriginalAttackRayGround(image, editor, owners.ground, draft, at, mask),
        lease = freeze({})
      leases.set(lease, rows)
      return lease
    },
    handles: lease => {
      const rows = leases.get(lease)
      check(rows, 'actual near-target query borrow required')
      return rows
    },
    cleanupQuery: lease => {
      check(leases.delete(lease), 'near-target query borrow already released')
    },
    objectType: h => fact(h, 'base').type,
    currentArt: h => {
      const v = fact(h, 'base')
      check((v.type === 0 || v.type === 1) && v.currentArt !== null, 'actual near-target Wall/Portal AID required')
      return v.currentArt
    },
    artRotation: originalActorSceneryArtRotation,
    wallPiece: aid => {
      check(aid >>> 28 === 1, 'actual near-target Wall ART required')
      return (aid >>> 14) & 63
    },
    spellFlags: h => fact(h, 'spell').spellFlags!,
    portalDamage: aid => {
      check(aid >>> 28 === 3, 'actual near-target Portal ART required')
      return aid & 0x200
    },
    portalOpen: h => fact(h, 'portal').portalOpen!,
    objectFlags: h => {
      if (!same(h, destination)) return fact(h, 'flags').flags
      check(targetFlags !== undefined, 'near-target flag bracket was not acquired')
      return targetFlags
    },
    isDead: h => {
      const v = fact(h, 'life')
      check((v.type === 15 || v.type === 16) && v.dead !== null, 'actual near-target Critter life required')
      return v.dead
    },
    locationInDirection: (at, direction) => _self._p_moveAdjacent(cap, draft, at, direction),
    portalBlocks: (who, portal, direction) => {
      check(who.low === mover.low && who.high === mover.high, 'actual Native collision mover required')
      return (
        ports.readAuthorityOriginalAttackPortalPermission(image, editor, owners.ground, draft, portal, direction) !==
        0
      )
    },
    leader: () => fail('43FDC0 does not query a leader'),
    restrictionMode: () => fail('43FDC0 does not read restriction mode'),
    pcLedRestriction: () => fail('43FDC0 does not invoke4BD430'),
    hasGoal: () => fail('43FDC0 does not query Scenery goals'),
  }
  let result: 0 | 1 | undefined,
    failed = false,
    fault: unknown
  try {
    result = originalAttackNearCollision({
      guard: body => draft.guard(body),
      collisionFlags: () => {
        let flags = (word(_self._p_field(scope, o.actor, 0x14, draft)) & 0x20000) !== 0 ? 3 : 0
        if (_self._p_pathCanOpenDoors(scope) === 0) flags |= 1
        check(_self._p_pathIsBiped(scope, draft) === 1, 'selected Critter45F570 must be biped')
        return flags
      },
      terrainBlocked: () =>
        readOriginalRouteTerrainBlocked(services.terrain, _self._p_moveMapId(cap, draft), [to.high, to.low], 0),
      targetFlags: () => {
        check(originalFlags === undefined, 'near-target flag bracket replay')
        return (targetFlags = originalFlags = fact(destination, 'flags').flags)
      },
      setTargetNoBlock: () => {
        check(targetFlags !== undefined, 'near-target flag bracket missing')
        targetFlags = (targetFlags | 0x400) >>> 0
      },
      clearTargetNoBlock: () => {
        check(targetFlags !== undefined, 'near-target flag bracket missing')
        targetFlags = (targetFlags & ~0x400) >>> 0
      },
      traverse: flags => {
        const r = originalActorCollisionTraversal({ mover, location: from, rotation, flags }, host)
        return freeze({ status: r.status, hasBlocker: r.blocker !== null, blockerClass: r.blockerClass })
      },
    })
    check(leases.size === 0, 'near-target collision leaked a query borrow')
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    check(targetFlags === originalFlags, 'near-target NoBlock bracket was not restored')
    review()
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'Near-target collision and independent Source close failed')
    throw error
  }
  if (failed) throw fault
  return result!
}

export function _m__p_sourceAptitude(_self: AuthorityOriginalAttackNative, 
  scope: AuthorityOriginalSourceAttackReadScope,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): Readonly<{ value: number; sectorAdjustment: number }> {
  const o = _self.readBindings(),
    cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture
  check(
    actor === o.actor || actor === o.player || actor === scope.target(),
    'actual native aptitude operand required',
  )
  const terms = readAuthorityResourceSourceAptitudeTerms(o.resources, actor, draft)
  let sectorAdjustment: number | undefined
  const value = evaluateOriginalSourceAptitude(terms, () => {
    const at = scope.location(actor),
      services = apply(nativeWorldServices, _self, [cap, draft]) as ReturnType<
        AuthorityOriginalAttackNative['planningWorldServices']
      >
    check(typeof o.map.id === 'string', 'actual Source aptitude map ID required')
    return (sectorAdjustment = readOriginalRouteTerrainAptitudeAdjustment(services.terrain, o.map.id, [
      at.high,
      at.low,
    ]))
  })
  check(sectorAdjustment !== undefined, 'actual loaded Source aptitude sector required')
  return freeze({ value, sectorAdjustment })
}

export function _m__p_npcArmorClass(_self: AuthorityOriginalAttackNative, 
  scope: AuthorityOriginalSourceAttackReadScope,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): OriginalPcArmorClassReading {
  const o = _self.readBindings()
  check(target !== o.player && target === scope.target(), 'actual selected NPC armor target required')
  const held = new Map<string, ItemEntity>(),
    worn: { slot: number; id: string; armor: boolean; ordinary?: number; magic?: number; adjusted?: number }[] = []
  let base: number | undefined, foldedBase: number | undefined, derivedAdjustment: number | undefined
  const entity = (id: string) => {
      const item = held.get(id)
      check(item, 'actual first-match NPC worn item required')
      return item
    },
    source = () => scope.npcArmorSource(target),
    field = (id: string, key: number) => _self._p_field(scope, entity(id), key, draft)
  const value = originalCritterArmorClass({
    guard: body => draft.guard(body),
    baseArmorClass: () => (base = source().base),
    worn: slot => {
      const item = scope.targetWorn(slot as AuthorityOriginalSourceAttackWornSlot)
      if (!item) return null
      held.set(item.sourcePath, item)
      worn.push({ slot, id: item.sourcePath, armor: false })
      return item.sourcePath
    },
    objectType: id => {
      const type = field(id, 0x14f)
      worn[worn.length - 1]!.armor = type === 7
      return type
    },
    armorAdjustment: id => (worn[worn.length - 1]!.ordinary = i32(field(id, 0x98))),
    armorMagicAdjustment: id => (worn[worn.length - 1]!.magic = i32(field(id, 0x99))),
    adjustedMagicValue: (id, input) => {
      const adjusted = originalItemAdjustedMagicValue(
        {
          complexity: () => field(id, 0x60),
          wearerType: () => _self._p_field(scope, target, 0x14f, draft),
          aptitude: () => _self._p_sourceAptitude(scope, target, draft).value,
        },
        input,
      )
      worn[worn.length - 1]!.adjusted = adjusted
      return adjusted
    },
    foldArmorEffects: input => (foldedBase = foldOriginalResourceEffects(input, 10, source().effects)),
    effectiveArmorAdjustment: () => (derivedAdjustment = originalNpcArmorClassStat(source())),
  })
  check(
    base !== undefined && foldedBase !== undefined && derivedAdjustment !== undefined,
    'actual NPC armor calculation incomplete',
  )
  return freeze({ value, base, foldedBase, derivedAdjustment, worn: freeze(worn.map(row => freeze({ ...row }))) })
}

export function _m__p_targetPerception(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback,
  scope: AuthorityOriginalSourceAttackReadScope,
  observer: AuthorityEntity,
  subject: AuthorityEntity,
  kind: 'sight' | 'hearing',
  draft: ScriptTransactionDraft,
): number {
  const o = _self.readBindings()
  check(
    observer === scope.target() && observer !== o.player && subject === o.actor,
    'actual selected NPC observer and attacker required',
  )
  const entity = (id: OriginalCombatObjectId) => {
      check(id === observer.sourcePath || id === subject.sourcePath, 'foreign perception actor')
      return id === observer.sourcePath ? observer : subject
    },
    field = (id: OriginalCombatObjectId, key: number) => _self._p_field(scope, entity(id), key, draft),
    missing = (operation: string): never =>
      fail('reached Native perception ' + operation + ' requires its genuine Source owner'),
    trace = (a: OriginalCombatObjectId, b: OriginalCombatObjectId, mode: 'sight' | 'hearing') => {
      check(entity(a) === observer && entity(b) === subject, 'actual reversed perception pair required')
      return readAuthorityOriginalSourceAttackPerceptionRay(o.world, _self, token, observer, subject, mode, draft)
    },
    host: OriginalCritterPerceptionHost = {
      guard: body => draft.guard(body),
      critterFlags: id => field(id, 0xda),
      objectFlags: id => field(id, 0x13),
      spellFlags: id => field(id, 0x14),
      unconscious: id =>
        originalCritterIsUnconscious(entity(id), {
          guard: body => draft.guard(body),
          objectType: who => _self._p_field(scope, who, 0x14f, draft),
          critterFlags: who => _self._p_field(scope, who, 0xda, draft),
          currentFatigue: who => scope.resources(who).fatiguePoints,
        }),
      minimumPerception: () => missing('4B0EE0 invisible-target minimum PE'),
      facesTarget: (a, b) =>
        originalCritterFacesDirection(
          originalSpellRotationBetween(scope.location(entity(a)), scope.location(entity(b))),
          originalCurrentAidRotation(word(field(a, 1))),
        ),
      perception: id => readAuthorityResourceSourceNpcPerception(o.resources, entity(id), draft),
      prowling: id => {
        const type = field(id, 0x14f)
        return (type === 15 || type === 16) && (word(field(id, 0xda)) & 1) !== 0
      },
      prowlingChance: () => missing('4C62E0 Prowling chance'),
      prowlingModifier: () => missing('4C8430 Prowling modifier'),
      distance: (a, b) => {
        const from = scope.location(entity(a)),
          to = scope.location(entity(b)),
          x = BigInt(from.low) - BigInt(to.low),
          y = BigInt(from.high) - BigInt(to.high),
          dx = x < 0n ? -x : x,
          dy = y < 0n ? -y : y
        return dx > dy ? dx : dy
      },
      sightRay: (a, b) => {
        const ray = trace(a, b, 'sight')
        return { cost: ray.cost, blocked: ray.blocker !== null }
      },
      hearingAdjustment: index => {
        check(index === 0, 'only original release hearing adjustment0 is selected')
        return 0
      }, // same immutable5B50C0 cell minus itself
      soundPathCost: (a, b) => trace(a, b, 'hearing').cost,
    }
  return kind === 'sight'
    ? originalCritterSightDistance(observer.sourcePath, subject.sourcePath, host)
    : originalCritterHearingDistance(observer.sourcePath, subject.sourcePath, 0, host)
}

export function _m_request(_self: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackRequest, draft: ScriptTransactionDraft): number {
  check(
    !_self._p_restore && !_self._p_restoreReservation && !_self._p_restoreTransitioning,
    'Native actor is reserved for restore',
  )
  const o = _self.readBindings(),
    read = readAuthorityOriginalAttackRequest(token, _self, o.world, draft)
  try {
    return draft.guard(() => {
      if (read.portalPermission !== null)
        return _self._p_with(
          read,
          draft,
          () => {
            check(
              read.target === null &&
                !read.flee &&
                !read.idle &&
                read.movement === null &&
                read.retreatDistance === null &&
                read.equipmentKind === null,
              'actual standalone Portal query required',
            )
            const portal = read.portalPermission!.portal,
              handle = apply(referenceHandle, o.references, [portal])
            check(
              handle && apply(referenceResolve, o.references, [handle])?.entity === portal,
              'Portal query requires its actual current Reference',
            )
            const cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
              image = _self._p_planningMovementImage(cap, draft),
              owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, _self),
              services = apply(nativeWorldServices, _self, [cap, draft]) as ReturnType<
                AuthorityOriginalAttackNative['planningWorldServices']
              >,
              editor = apply(nativeDeref, services.editor, [])
            check(editor, 'actual Native Portal Editor required')
            const code = planningSceneryRoutes().readAuthorityOriginalAttackPortalPermission(
              image,
              editor,
              owners.ground,
              draft,
              handle,
              read.portalPermission!.rotation,
            )
            read.completePortalPermission(code)
            return code
          },
          token,
          true,
          true,
        )
      if (read.useObject !== null)
        return _self._p_with(read, draft, scope => {
          check(
            read.target === null &&
              !read.flee &&
              !read.idle &&
              read.movement === null &&
              read.retreatDistance === null &&
              read.equipmentKind === null,
            'actual standalone UseObject request required',
          )
          const target = read.useObject!,
            handle = apply(referenceHandle, o.references, [target])
          check(
            handle && apply(referenceResolve, o.references, [handle])?.entity === target,
            'UseObject requires its actual Portal Reference',
          )
          check(target.base.type === 'Portal' && target.map === o.map, 'UseObject requires an actual same-map Portal')
          if (_self._p_activeActor(scope, draft) === 0) return 0
          const policy = _self._p_owners()
          check(
            policy.realtime === true &&
              !policy.actionAccountingActive &&
              !policy.localTurnActorEnabled &&
              policy.legacyNetworkFlags === 0,
            'active or legacy UseObject requires its defining owner',
          )
          check(
            readOriginalCombatMode(read.actorId, {
              guard: body => draft.guard(body),
              intField: (id, key) => {
                check(id === read.actorId, 'actual Portal interaction actor required')
                return _self._p_field(scope, o.actor, key, draft)
              },
            }) === 0,
            'combat Portal interaction requires its original constructor policy',
          )
          if ((word(_self._p_field(scope, o.actor, 0x14, draft)) & 0x20000) !== 0) return 0
          return readAuthorityOriginalSourceMoveAdmission(o.world, _self, draft)
        })
      if (read.flee)
        return _self._p_with(read, draft, scope => {
          check(
            read.target &&
              read.movement === null &&
              !read.idle &&
              read.retreatDistance === null &&
              read.equipmentKind === null,
            'actual standalone434980 request required',
          )
          if (_self._p_activeActor(scope, draft) === 0) return 0
          const policy = _self._p_owners()
          check(
            policy.realtime === true &&
              !policy.actionAccountingActive &&
              !policy.localTurnActorEnabled &&
              policy.legacyNetworkFlags === 0,
            'active or legacy flee admission requires its defining action owner',
          )
          return 1
        })
      if (read.equipmentKind !== null)
        return _self._p_with(read, draft, scope => {
          const bindings = readAuthorityOriginalNativeActorEquipmentBindings(o.world, _self, draft),
            current = () => {
              const fresh = readAuthorityOriginalNativeActorEquipmentBindings(o.world, _self, draft)
              for (const key of [
                'sources',
                'manager',
                'map',
                'actor',
                'player',
                'scripts',
                'ownership',
                'resources',
                'metadata',
                'ammunition',
                'motionContent',
              ] as const)
                check(fresh[key] === bindings[key], 'Native equipment owner changed')
              check(
                scope.actor() === o.actor && bindings.actor === o.actor,
                'actual Native equipment Source actor required',
              )
            }
          current()
          readAuthorityAmmoOwnerIdentity(bindings.ammunition, o.ownership)
          const result = maintainOriginalNpcDefenderEquipment(
            { ...bindings, references: o.references },
            draft,
            read.equipmentKind!,
            read.target,
            {
              assertCurrent: current,
              read: scope,
              unsupported: operation =>
                fail('reached Native equipment ' + operation + ' requires its genuine operation owner'),
              ammoQuantity: type => {
                current()
                return apply(readNativeAmmoAmount, bindings.ammunition, [o.actor.sourcePath, type, draft]) as number
              },
              artValidity: aid => {
                current()
                return validateBoundOriginalSourceAttackMotionArt(bindings.motionContent, o.world, o.inputs, aid)
              },
            },
          )
          read.completeEquipment(result)
          return 1
        })
      if (read.retreatDistance !== null)
        return _self._p_with(
          read,
          draft,
          scope => {
            check(
              read.target && scope.target() === read.target && scope.actor() === o.actor,
              'actual retreat query actor/target required',
            )
            const cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
              actor = apply(referenceHandle, o.references, [o.actor])
            check(actor, 'actual retreat mover Reference required')
            const from = scope.location(o.actor),
              target = scope.location(read.target),
              request = freeze({
                actor: freeze({ ...actor }),
                from: freeze([from.low, from.high] as const),
                target: freeze([target.low, target.high] as const),
                flags: 0x800,
                maximumSteps: 100,
                retreatDistance: read.retreatDistance!,
              }),
              searched = searchAuthorityOriginalAttackNativePath(o.world, _self, cap, request, draft),
              result = searched.result.path
            check(result.target && result.flags !== undefined, 'actual rewritten retreat packet required')
            read.completeRetreatPlanning({ ...result, target: result.target, flags: result.flags })
            return result.count === 0 ? 0 : 1
          },
          token,
          true,
          true,
        )
      const known = new Map<string, AuthorityEntity>([[read.actorId, o.actor]])
      if (read.target && read.targetId) known.set(read.targetId, read.target)
      const entity = (id: OriginalCombatObjectId) => {
          check(id !== null && known.has(id), 'native request object is outside the actual Source invocation')
          return known.get(id)!
        },
        unavailable = (): never => fail('reached native request operation has no Source binding'),
        host = (scope: AuthorityOriginalSourceAttackReadScope) =>
          ({
            guard: <T>(body: () => T) => draft.guard(body),
            equippedWeapon: (id: OriginalCombatObjectId, slot: 1004) => {
              check(entity(id) === o.actor, 'foreign native wield actor')
              const item = scope.worn(slot)
              if (item) known.set(item.sourcePath, item)
              return item?.sourcePath ?? null
            },
            intField: (id: OriginalCombatObjectId, field: number) => _self._p_field(scope, entity(id), field, draft),
            attackCost: (id: OriginalCombatObjectId) => {
              check(entity(id) === o.actor, 'foreign native attack cost actor')
              const weapon = scope.worn(1004),
                speed = _self._p_weaponSpeed(scope, weapon, draft)
              return originalAttackCostFromWeaponSpeed(speed)
            },
            canStart: (id: OriginalCombatObjectId, _cost: number) => {
              check(entity(id) === o.actor, 'foreign native AP actor')
              if (_self._p_activeActor(scope, draft) === 0) return 0
              check(_self._p_owners().realtime === true, 'actual realtime AP bypass required')
              return 1
            },
            prepareGoal: (id: OriginalCombatObjectId, goal: 18) => read.prepareGoal(entity(id).sourcePath, goal),
            setGoalTarget: (goal: object, id: OriginalCombatObjectId) => read.setGoalTarget(goal, id),
            setGoalSound: (goal: object, sound: number) => read.setGoalSound(goal, sound),
            goalConflicts: (id: OriginalCombatObjectId, goal: object) =>
              read.goalConflicts(entity(id).sourcePath, goal),
            moveBlocker: (id: OriginalCombatObjectId) => {
              check(entity(id) === o.actor, 'foreign native blocker actor')
              return _self._p_moveBlocker(scope, read, draft)
            },
            canInterrupt: () => fail('request interruption must run between Source read scopes'),
            addGoal: (goal: object) => {
              if (read.addGoal(goal) === 0) return 0
              check(o.actor !== o.player, 'reached local-PC460280 requires its native Source UI owner')
              check(_self._p_owners().realtime === true, 'actual realtime registration route required')
              return read.completeGoalAdd(goal)
            },
            clearActorGoal: (id: OriginalCombatObjectId) => read.clearActorGoal(entity(id).sourcePath),
            multiplayerFlags: () => {
              check(_self._p_owners().legacyNetworkFlags === 0, 'actual original-offline rule policy required')
              return 0
            },
            fatigueCurrent: (id: OriginalCombatObjectId) => {
              check(entity(id) === o.actor, 'foreign native fatigue actor')
              return i32(scope.resources().fatiguePoints)
            },
            enableLastGoalRunning: () => {
              const goal = read.lastGoal()
              check(goal, 'native last-added slot unavailable')
              const category = i32(scope.encumbrance())
              check(category >= 0 && category <= 6, 'native carrying category required')
              if (category < 4) read.setLastGoalFlags((goal.flags | 0x40) >>> 0)
            },
            assertionFailed: (_address: unknown, _line: unknown, expression: string) =>
              fail('native assertion: ' + expression),
            checkRemove: unavailable,
            remove: unavailable,
            throwGoal: unavailable,
            location: unavailable,
            pleaseMove: unavailable,
            alwaysRun: unavailable,
          }) as unknown as OriginalAttackCallbacksHost
      const preparation = _self._p_with(
        read,
        draft,
        scope => {
          if (read.idle)
            return requestOriginalFidget(read.actorId, {
              guard: body => draft.guard(body),
              legacyNetworkFlags: () => _self._p_owners().legacyNetworkFlags,
              objectType: id => {
                check(id === read.actorId, 'actual Native idle request actor required')
                return _self._p_field(scope, o.actor, 0x14f, draft)
              },
              assertionFailed: () => fail('native fidget type assertion'),
              canStart: (id, cost) => {
                check(id === read.actorId && cost === 0, 'actual zero-cost Native fidget admission required')
                if (_self._p_activeActor(scope, draft) === 0) return 0
                check(
                  _self._p_owners().localTurnActorEnabled === false && !_self._p_owners().actionAccountingActive,
                  'active Native fidget accounting requires its defining owner',
                )
                return 1
              },
              isFidgeting: id => {
                check(id === read.actorId, 'actual idle query subject required')
                return read.isFidgeting(id)
              },
              hasMainGoal: id => {
                check(id === read.actorId, 'actual main query subject required')
                return read.hasMainGoal(id)
              },
              currentAid: id => {
                check(id === read.actorId, 'actual idle current ART subject required')
                return _self._p_field(scope, o.actor, 1, draft)
              },
              artAnimation: aid => originalCurrentAidAnimation(word(aid)),
              prepareGoal: (id, goal) => {
                check(id === read.actorId, 'actual Native initialized idle subject required')
                return read.prepareFidgetGoal(id, goal)
              },
              addGoal: goal => read.addFidgetGoal(goal),
            })
          if (read.movement?.goalType === 4)
            return prepareOriginalNativeRunTo(read.actorId, read.movement.location, {
              guard: body => draft.guard(body),
              admit: id => {
                check(id === read.actorId, 'actual run-to actor required')
                if (_self._p_activeActor(scope, draft) === 0) return 0
                return readAuthorityOriginalSourceMoveAdmission(o.world, _self, draft)
              },
              compatibleGoal: id => {
                check(id === read.actorId, 'actual run-to query actor required')
                return read.compatibleMovement()
              },
              goalLocation: goal => read.movementLocation(goal),
              retarget: (goal, at) => read.retargetMovement(goal, at),
              enableExistingRunning: goal => read.enableExistingRunning(goal),
              prepareGoal: (id, goal) => read.prepareGoal(id, goal),
              setGoalLocation: (goal, at) => read.setMovementLocation(goal, at),
              addGoal: goal => (read.addGoal(goal) === 0 ? 0 : read.completeGoalAdd(goal)),
            })
          if (read.movement)
            return requestOriginalNativeMove(read.actorId, read.movement.location, read.movement.value, {
              guard: body => draft.guard(body),
              admit: id => {
                check(id === read.actorId, 'actual movement actor required')
                if (_self._p_activeActor(scope, draft) === 0) return 0
                return readAuthorityOriginalSourceMoveAdmission(o.world, _self, draft)
              },
              compatibleGoal: id => {
                check(id === read.actorId, 'actual movement query actor required')
                return read.compatibleMovement()
              },
              goalLocation: goal => read.movementLocation(goal),
              retarget: (goal, at) => read.retargetMovement(goal, at),
              prepareGoal: (id, goal) => read.prepareGoal(id, goal),
              setGoalLocation: (goal, at) => read.setMovementLocation(goal, at),
              setGoalValue: (goal, value) => read.setMovementValue(goal, value),
              addGoal: goal => (read.addGoal(goal) === 0 ? 0 : read.completeGoalAdd(goal)),
            })
          return prepareOriginalAttackGoalRequest(host(scope), read.actorId, read.targetId, read.soundId)
        },
        undefined,
        true,
      )
      if (typeof preparation === 'number') return preparation
      if (preparation.kind === 'run-interrupt') {
        check(preparation.actorId === read.actorId, 'actual prepared run-to actor required')
        const interrupted = read.canInterrupt(read.actorId, 3, 0, 0)
        return _self._p_with(
          read,
          draft,
          () =>
            completeOriginalNativeRunTo(preparation, interrupted, goal =>
              read.addGoal(goal) === 0 ? 0 : read.completeGoalAdd(goal),
            ),
          undefined,
          true,
        )
      }
      if (preparation.kind === 'completed') return preparation.value
      check(preparation.attacker === read.actorId, 'actual prepared attack request actor required')
      //424070 may synchronously run cleanup callbacks. No Source input cursor
      // or Native read body survives across that operation.
      const interrupted = read.canInterrupt(read.actorId, 3, 0, 0)
      return _self._p_with(
        read,
        draft,
        scope => completeOriginalAttackGoalRequest(host(scope), preparation, interrupted),
        undefined,
        true,
      )
    })
  } finally {
    read.close()
  }
}

export function _m__p_sceneryContext(_self: AuthorityOriginalAttackNative, 
  read: AuthorityOriginalAttackCallbackReading,
  scope: AuthorityOriginalSourceAttackReadScope,
  draft: ScriptTransactionDraft,
  o: AuthorityOriginalAttackNativeBindings,
): number {
  check(
    read.context &&
      (read.context.frame.goal === 5 || read.context.frame.goal === 80 || read.context.frame.goal === 61),
    'actual native movement frame required',
  )
  const context = read.context,
    aid = word(_self._p_field(scope, o.actor, 1, draft)),
    at = scope.location(o.actor),
    path = read.readScratch().path
  let direction: number
  if ((word(path.flags) & 1) === 0) {
    check(
      Number.isInteger(path.index) && path.index >= 0 && path.index < path.directions.length,
      'actual path byte index required',
    )
    const byte = path.directions[path.index]!
    check(Number.isInteger(byte) && byte >= 0 && byte <= 255, 'actual path byte required')
    direction = (byte << 24) >> 24
  } else direction = originalActorSceneryArtRotation(aid)
  const cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
    image = _self._p_planningSceneryImage(cap, draft),
    services = apply(nativeWorldServices, _self, [cap, draft]) as ReturnType<
      AuthorityOriginalAttackNative['planningWorldServices']
    >,
    editor = apply(nativeDeref, services.editor, []) as object | undefined,
    owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, _self),
    ports = planningSceneryRoutes()
  check(editor, 'actual Native scenery Editor expired')
  const review = () =>
    ports.assertAuthorityOriginalAttackSceneryImage(image, editor, owners.ground, draft, context.frame.self, at)
  review()
  let result:
      | ReturnType<typeof queryOriginalActorScenery<{ readonly low: number; readonly high: number }>>
      | undefined,
    failed = false,
    fault: unknown
  try {
    result = queryOriginalActorScenery<Readonly<{ low: number; high: number }>>(at, direction, {
      withObjects: (point, mask, body) =>
        body(ports.queryAuthorityOriginalAttackSceneryGround(image, editor, owners.ground, draft, point, mask)),
      currentArt: handle => {
        const fact = ports.readAuthorityOriginalAttackSceneryFact(image, editor, owners.ground, draft, handle)
        check(fact.type === 0 && fact.currentArt !== null, 'actual Source Wall AID required')
        return fact.currentArt
      },
      validatePortal: handle => {
        check(
          ports.readAuthorityOriginalAttackSceneryFact(image, editor, owners.ground, draft, handle).type === 1,
          'actual Source Portal required',
        )
      },
      locationInDirection: (point, dir) =>
        ports.stepAuthorityOriginalAttackSceneryLocation(image, editor, owners.ground, draft, point, dir),
    })
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    review()
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'Native scenery and independent Source close failed')
    throw error
  }
  if (failed) throw fault
  check(result, 'actual Native scenery result required')
  if (result.matched) context.frame.block = result.target
  return result.matched
}

export function _m__p_classifyBlocker(_self: AuthorityOriginalAttackNative, 
  read: AuthorityOriginalAttackCallbackReading,
  scope: AuthorityOriginalSourceAttackReadScope,
  draft: ScriptTransactionDraft,
  o: AuthorityOriginalAttackNativeBindings,
): number {
  check(
    read.context &&
      (read.context.frame.goal === 5 || read.context.frame.goal === 80 || read.context.frame.goal === 61),
    'actual Native blocker movement frame required',
  )
  const context = read.context,
    aid = word(_self._p_field(scope, o.actor, 1, draft)),
    at = scope.location(o.actor),
    path = read.readScratch().path
  let direction: number
  if ((word(path.flags) & 1) === 0) {
    check(
      Number.isInteger(path.index) && path.index >= 0 && path.index < path.directions.length,
      'actual blocker path byte index required',
    )
    const byte = path.directions[path.index]!
    check(Number.isInteger(byte) && byte >= 0 && byte <= 255, 'actual blocker path byte required')
    direction = (byte << 24) >> 24
  } else direction = originalActorSceneryArtRotation(aid)
  const cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
    image = _self._p_planningCollisionImage(cap, draft),
    services = apply(nativeWorldServices, _self, [cap, draft]) as ReturnType<
      AuthorityOriginalAttackNative['planningWorldServices']
    >,
    editor = apply(nativeDeref, services.editor, []) as object | undefined,
    owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, _self),
    ports = planningSceneryRoutes()
  check(editor, 'actual Native collision Editor expired')
  const leases = new Map<object, readonly Readonly<{ low: number; high: number }>[]>(),
    fact = (h: Readonly<{ low: number; high: number }>, facet: 'base' | 'flags' | 'spell' | 'portal') =>
      ports.readAuthorityOriginalAttackCollisionFact(image, editor, owners.ground, draft, h, facet),
    review = () =>
      ports.assertAuthorityOriginalAttackSceneryImage(image, editor, owners.ground, draft, context.frame.self, at),
    host: OriginalActorCollisionHost<Readonly<{ low: number; high: number }>, object> = {
      queryLocation: (point, mask) => {
        check(mask === 3 || mask === 0x3801f, 'actual440700 query mask required')
        const rows = ports.queryAuthorityOriginalAttackCollisionGround(
            image,
            editor,
            owners.ground,
            draft,
            point,
            mask,
          ),
          lease = freeze({})
        leases.set(lease, rows)
        return lease
      },
      handles: lease => {
        const rows = leases.get(lease)
        check(rows, 'expired Native collision query borrow')
        return rows
      },
      cleanupQuery: lease => {
        check(leases.delete(lease), 'Native collision query borrow already released')
      },
      objectType: h => fact(h, 'base').type,
      currentArt: h => {
        const f = fact(h, 'base')
        check((f.type === 0 || f.type === 1) && f.currentArt !== null, 'actual collision Wall/Portal AID required')
        return f.currentArt
      },
      artRotation: originalActorSceneryArtRotation,
      wallPiece: aid => {
        check(aid >>> 28 === 1, 'actual collision Wall ART required')
        return (aid >>> 14) & 63
      },
      spellFlags: h => fact(h, 'spell').spellFlags!,
      portalDamage: aid => {
        check(aid >>> 28 === 3, 'actual collision Portal ART required')
        return aid & 0x200
      },
      portalOpen: h => fact(h, 'portal').portalOpen!,
      objectFlags: h => fact(h, 'flags').flags,
      locationInDirection: (point, dir) =>
        ports.stepAuthorityOriginalAttackSceneryLocation(image, editor, owners.ground, draft, point, dir),
      isDead: () => fail('native440700 flags5 unexpectedly reached death'),
      portalBlocks: () => fail('native440700 flags5 unexpectedly reached Portal permission'),
      leader: () => fail('native440700 does not query a leader'),
      restrictionMode: () => fail('native440700 does not query restriction mode'),
      pcLedRestriction: () => fail('native440700 does not query PC-led restriction'),
      hasGoal: () => fail('native440700 does not query Scenery goals'),
    }
  review()
  let result:
      | ReturnType<typeof originalActorCollisionPortalBlocker<Readonly<{ low: number; high: number }>, object>>
      | undefined,
    failed = false,
    fault: unknown
  try {
    result = originalActorCollisionPortalBlocker(
      { mover: context.frame.self, location: at, rotation: direction, flags: 0 },
      host,
    )
    check(leases.size === 0, 'Native collision query borrow leaked')
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    review()
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'Native collision and independent Source close failed')
    throw error
  }
  if (failed) throw fault
  check(result, 'actual Native blocker result required')
  if (result.matched) {
    check(result.blocker, 'actual Portal blocker required')
    context.frame.block = result.blocker
  }
  return result.matched
}

export function _m__p_portalDecision(_self: AuthorityOriginalAttackNative, 
  read: AuthorityOriginalAttackCallbackReading,
  scope: AuthorityOriginalSourceAttackReadScope,
  draft: ScriptTransactionDraft,
  name:
    | 'blockerInteractable'
    | 'portalValid'
    | 'portalPermissionProbe'
    | 'portalActorPermission'
    | 'portalPermissionFeedback'
    | 'portalPostUsePermission',
): 0 | 1 {
  const context = read.context,
    o = _self.readBindings(),
    callbacks = {
      blockerInteractable: 0x4284f0,
      portalValid: 0x4284a0,
      portalPermissionProbe: 0x428750,
      portalActorPermission: 0x428690,
      portalPermissionFeedback: 0x4287e0,
      portalPostUsePermission: 0x428550,
    }
  check(
    context &&
      readOriginalAttackGoalTable(context.frame.goal).rows[context.state.currentState]?.callback === callbacks[name],
    'actual selected Portal decision row required',
  )
  const row = readOriginalAttackGoalTable(context.frame.goal).rows[context.state.currentState]!,
    handle = row.params[0] === 1 ? context.frame.target : context.frame.block
  if (!handle || (handle.low === 0 && handle.high === 0)) {
    check(
      name === 'portalValid' || name === 'blockerInteractable',
      'native Portal assertion: doorObj != OBJ_HANDLE_NULL',
    )
    return 0
  }
  if (name === 'portalActorPermission' && _self._p_pathCanOpenDoors(scope) === 0) return 0
  const cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
    image = _self._p_planningMovementImage(cap, draft),
    ports = planningSceneryRoutes(),
    services = apply(nativeWorldServices, _self, [cap, draft]) as ReturnType<
      AuthorityOriginalAttackNative['planningWorldServices']
    >,
    editor = apply(nativeDeref, services.editor, []) as object | undefined,
    owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, _self),
    at = scope.location(o.actor)
  check(editor, 'actual Native Portal Editor required')
  const review = () =>
      ports.assertAuthorityOriginalAttackSceneryImage(image, editor, owners.ground, draft, context.frame.self, at),
    fact = (facet: 'base' | 'flags' | 'portal') =>
      ports.readAuthorityOriginalAttackCollisionFact(image, editor, owners.ground, draft, handle, facet)
  review()
  let result: 0 | 1 = 0,
    permissionCode: number | null = null,
    failed = false,
    fault: unknown
  try {
    const flags = name === 'portalActorPermission' ? 0 : fact('flags').flags
    if (name === 'portalValid') result = (flags & 3) === 0 && fact('base').type === 1 ? 1 : 0
    else if (name === 'blockerInteractable') {
      if ((flags & 3) === 0 && !fact('portal').portalOpen) {
        const portal = apply(referenceResolve, o.references, [handle])?.entity
        check(portal, 'actual Portal Reference allocation required')
        result = read.commonGoal(portal.sourcePath) === null ? 1 : 0
      }
    } else if (name === 'portalActorPermission' || (flags & 3) === 0) {
      const direction = originalSpellRotationBetween(at, fact('base').location),
        code = ports.readAuthorityOriginalAttackPortalPermission(
          image,
          editor,
          owners.ground,
          draft,
          handle,
          direction,
        )
      permissionCode = code
      if (name === 'portalPermissionFeedback')
        result = 0 // Native4287E0 ignores the permission result.
      else if (name === 'portalPermissionProbe') result = code !== 0 ? 1 : 0
      else {
        result = code === 0 ? 1 : 0
        if (name === 'portalPostUsePermission' && code !== 0)
          check(
            services.soundPresentation === 'server-muted-v1',
            'actual native locked-feedback presentation policy required',
          )
      }
    }
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    review()
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'Native Portal decision and independent Source close failed')
    throw error
  }
  if (failed) throw fault
  const portal = apply(referenceResolve, o.references, [handle])?.entity,
    clockNative = context.state.process?.animationMs
  check(portal && clockNative !== undefined, 'actual Portal decision allocation and event clock required')
  _self._p_stagePortalDecision(
    draft,
    freeze({
      actorId: read.actorId,
      portalId: portal.sourcePath,
      handle: freeze({ ...handle }),
      clockNative,
      goal: context.frame.goal,
      row: context.state.currentState + 1,
      callback: callbacks[name],
      result,
      permissionCode,
    }),
  )
  return result
}

export function _m__p_stagePortalDecision(_self: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft, row: OriginalNativePortalDecision): void {
  const expected = _self._p_options
  check(expected, 'live Native decision owner required')
  let applied = false,
    closed = false
  const before = () => check(!closed && _self._p_options === expected, 'Portal decision diagnostic lifetime changed')
  draft.enlist({
    preflightApply: before,
    apply: () => {
      before()
      applied = true
    },
    rollback: () => {
      applied = false
      closed = true
    },
    publish: () => {
      before()
      check(applied, 'committed Portal decision required')
      _self._p_portalDecisions = freeze([..._self._p_portalDecisions.slice(-63), row])
      applied = false
      closed = true
    },
    discard: () => {
      check(!applied, 'rollback diagnostic before disposal')
      closed = true
    },
  })
}

export function _m_assertPortalUsePlanning(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  portal: AuthorityEntity,
): void {
  const work = _self._p_portalUseWork,
    o = _self.readBindings()
  check(
    work &&
      work.cap === cap &&
      work.draft === draft &&
      work.portal === portal &&
      apply(nativePlanningActive, _self, [draft]) === cap,
    'actual selected Native Portal Use scope required',
  )
  const read = readAuthorityOriginalAttackCallback(work.token, _self, o.world, draft),
    context = read.context,
    resolved = context?.frame.block && apply(referenceResolve, o.references, [context.frame.block])?.entity
  check(
    read.port === 'portalUse' &&
      context?.frame.goal === 12 &&
      context.state.currentState === 5 &&
      resolved === portal &&
      readOriginalAttackGoalTable(12).rows[5]?.callback === 0x428a10,
    'Native Portal Use selection changed',
  )
}

export function _m__p_portalUse(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback,
  read: AuthorityOriginalAttackCallbackReading,
  scope: AuthorityOriginalSourceAttackReadScope,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const context = read.context,
    o = _self.readBindings()
  check(
    read.port === 'portalUse' &&
      context?.frame.goal === 12 &&
      context.state.currentState === 5 &&
      !_self._p_portalUseWork,
    'actual selected428A10 required',
  )
  const handle = context.frame.block,
    portal = handle && apply(referenceResolve, o.references, [handle])?.entity,
    cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture
  check(handle && portal?.base.type === 'Portal', 'actual selected Portal Reference required')
  //4B7CD0(actor,2) returns1 without a debit in the original realtime mode.
  check(
    readAuthorityOriginalAttackActionMode(o.world, _self, cap, draft) === 0,
    'active Portal Use action accounting unsupported',
  )
  _self._p_field(scope, o.actor, 0x14, draft) // Native reads actor Spell flags before geometry.
  const image = _self._p_planningMovementImage(cap, draft),
    ports = planningSceneryRoutes(),
    services = apply(nativeWorldServices, _self, [cap, draft]) as ReturnType<
      AuthorityOriginalAttackNative['planningWorldServices']
    >,
    editor = apply(nativeDeref, services.editor, []) as object | undefined,
    owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, _self),
    at = scope.location(o.actor)
  check(editor, 'actual Native Portal Use Editor required')
  const review = () =>
    ports.assertAuthorityOriginalAttackSceneryImage(image, editor, owners.ground, draft, context.frame.self, at)
  review()
  let result: 0 | 1 = 0,
    failed = false,
    fault: unknown
  try {
    const target = ports.readAuthorityOriginalAttackCollisionFact(image, editor, owners.ground, draft, handle, 'base')
    check(target.type === 1, 'actual Use target must remain Portal')
    const direction = originalSpellRotationBetween(at, target.location)
    if (_self._p_nearCollision(scope, cap, draft, portal, at, target.location, direction, read) === 0) {
      _self._p_portalUseWork = { token, cap, draft, portal }
      try {
        result =
          ports.readAuthorityOriginalAttackPortalUse(image, editor, owners.ground, draft, handle, direction) !== 0
            ? 1
            : 0
      } finally {
        _self._p_portalUseWork = null
      }
    }
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    review()
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'Native Portal Use and independent Source close failed')
    throw error
  }
  if (failed) throw fault
  const clockNative = context.state.process?.animationMs
  check(clockNative !== undefined, 'actual Portal Use event clock required')
  _self._p_stagePortalDecision(
    draft,
    freeze({
      actorId: read.actorId,
      portalId: portal.sourcePath,
      handle: freeze({ ...handle }),
      clockNative,
      goal: 12,
      row: 6,
      callback: 0x428a10,
      result,
      permissionCode: null,
    }),
  )
  return result
}

export function _m__p_nextTile(_self: AuthorityOriginalAttackNative, 
  read: AuthorityOriginalAttackCallbackReading,
  scope: AuthorityOriginalSourceAttackReadScope,
  draft: ScriptTransactionDraft,
  o: AuthorityOriginalAttackNativeBindings,
): number {
  check(
    read.context &&
      (read.context.frame.goal === 5 || read.context.frame.goal === 80 || read.context.frame.goal === 61),
    'actual Native next-tile frame required',
  )
  const context = read.context,
    cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
    ports = planningSceneryRoutes(),
    owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, _self),
    leases = new Map<object, readonly Readonly<{ low: number; high: number }>[]>()
  let at: Readonly<{ low: number; high: number }> | undefined,
    review: (() => void) | undefined,
    editor: object | undefined,
    image: AuthorityOriginalNpcPlanningReservation | undefined
  const geometry = () => {
      check(at, 'actual4270B0 LOCATION read must precede queries')
      if (!image) {
        image =
          read.slotFlags() & 0x400 ? _self._p_planningMovementImage(cap, draft) : _self._p_planningNextTileImage(cap, draft)
        const services = apply(nativeWorldServices, _self, [cap, draft]) as ReturnType<
          AuthorityOriginalAttackNative['planningWorldServices']
        >
        editor = apply(nativeDeref, services.editor, []) as object | undefined
        check(editor, 'actual next-tile Editor expired')
        const captured = image,
          owner = editor,
          location = at
        review = () =>
          ports.assertAuthorityOriginalAttackSceneryImage(
            captured,
            owner,
            owners.ground,
            draft,
            context.frame.self,
            location,
          )
        review()
      }
      return image
    },
    host: OriginalAttackNextTileHost<Readonly<{ low: number; high: number }>, object> = {
      guard: body => draft.guard(body),
      actorPresent: () => context.frame.self.low !== 0 || context.frame.self.high !== 0,
      assertionFailed: (_line, expression) => fail('native next-tile assertion: ' + expression),
      location: () => {
        at = scope.location(o.actor)
        return at
      },
      currentAid: () => _self._p_field(scope, o.actor, 1, draft),
      pathFlags: () => read.readScratch().path.flags,
      pathIndex: () => read.readScratch().path.index,
      pathCount: () => read.readScratch().path.count,
      pathByte: index => {
        const p = read.readScratch().path
        check(
          Number.isInteger(index) && index >= 0 && index < p.directions.length,
          'actual next-tile path byte required',
        )
        const value = p.directions[index]!
        check(
          Number.isInteger(value) && value >= 0 && value <= 255,
          'actual next-tile unsigned path storage required',
        )
        return (value << 24) >> 24
      },
      artRotation: originalActorSceneryArtRotation,
      adjacent: (point, direction) => _self._p_moveAdjacent(cap, draft, point, direction),
      queryLocation: (point, mask) => {
        const captured = geometry()
        check(editor, 'actual next-tile Editor required')
        const rows = ports.queryAuthorityOriginalAttackNextTileGround(
            captured,
            editor,
            owners.ground,
            draft,
            point,
            mask,
          ),
          lease = freeze({})
        leases.set(lease, rows)
        return lease
      },
      handles: lease => {
        const rows = leases.get(lease)
        check(rows, 'expired next-tile query borrow')
        return rows
      },
      cleanupQuery: lease => {
        check(leases.delete(lease), 'next-tile query borrow already released')
      },
      isDead: handle => {
        check(at && editor, 'actual queried near-end Source required')
        const life = apply(nativeWorldImage, _self, [cap, draft]) as AuthorityOriginalNpcPlanningReservation
        ports.assertAuthorityOriginalAttackSceneryImage(life, editor, owners.ground, draft, context.frame.self, at)
        const fact = ports.readAuthorityOriginalAttackRayFact(life, editor, owners.ground, draft, handle, 'life')
        check((fact.type === 15 || fact.type === 16) && fact.dead !== null, 'actual near-end Source life unavailable')
        ports.assertAuthorityOriginalAttackSceneryImage(life, editor, owners.ground, draft, context.frame.self, at)
        return fact.dead ? 1 : 0
      },
      setBlocker: handle => {
        context.frame.block = handle
      },
      slotFlags: () => read.slotFlags(),
      slot400Interrupt: (from, next, direction) => _self._p_slot400Interrupt(scope, cap, draft, from, next, direction),
      objectRestricts: () => fail('reached427110 Trap4BBFE0 requires its complete native restriction owner'),
      trapEligible: () => fail('reached427110 Trap4BBE40 requires its complete native eligibility owner'),
    }
  let result: number | undefined,
    failed = false,
    fault: unknown
  try {
    result = originalAttackNextTileInterrupt(host)
    check(leases.size === 0, 'Native next-tile query borrow leaked')
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    review?.()
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'Native next-tile and independent Source close failed')
    throw error
  }
  if (failed) throw fault
  check(result === 0 || result === 1, 'actual next-tile result required')
  return result
}

export function _m__p_slot400Interrupt(_self: AuthorityOriginalAttackNative, 
  scope: AuthorityOriginalSourceAttackReadScope,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  at: Readonly<{ low: number; high: number }>,
  next: Readonly<{ low: number; high: number }>,
  direction: number,
): 0 | 1 {
  const o = _self.readBindings()
  return originalAttackSlot400Interrupt(
    {
      guard: body => draft.guard(body),
      actorSpellFlags: () => _self._p_field(scope, o.actor, 0x14, draft),
      canOpenDoors: () => _self._p_pathCanOpenDoors(scope),
      isBiped: () => _self._p_pathIsBiped(scope, draft),
      terrainBlocked: (point, flags) => {
        check(flags === 0, '425760 terrain local must remain zero')
        const services = apply(nativeWorldServices, _self, [cap, draft]) as ReturnType<
          AuthorityOriginalAttackNative['planningWorldServices']
        >
        return readOriginalRouteTerrainBlocked(
          services.terrain,
          _self._p_moveMapId(cap, draft),
          [point.high, point.low],
          flags,
        )
      },
      collides: (point, rotation, flags) => _self._p_actorCollision(cap, draft, point, rotation, flags, true),
    },
    at,
    next,
    direction,
  )
}

export function _m__p_moveSpeed(_self: AuthorityOriginalAttackNative, scope: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft): number {
  const o = _self.readBindings(),
    terms = () => readAuthorityResourceSourceNpcMotionTerms(o.resources, o.actor, draft)
  return originalEffectiveCritterSpeed({
    guard: body => draft.guard(body),
    objectType: () => _self._p_field(scope, o.actor, 0x14f, draft),
    effectiveDexterity: () => terms().dexterity,
    queryControlledPcSpellFlag: mask => {
      check(mask === 0x04000000 && _self._p_localPc(draft) === null, 'actual headless458A80 query required')
      return 0
    },
    actorSpellFlags: () => _self._p_field(scope, o.actor, 0x14, draft),
    actorCritterFlags: () => _self._p_field(scope, o.actor, 0xda, draft),
    foldSpeedEffects: value => foldOriginalResourceEffects(value, 11, terms().speedEffects),
    minimumSpeed: () => terms().minimumSpeed,
    maximumSpeed: () => terms().maximumSpeed,
  })
}

export function _m__p_fidget(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback,
  read: AuthorityOriginalAttackCallbackReading,
  scope: AuthorityOriginalSourceAttackReadScope,
  draft: ScriptTransactionDraft,
  o: AuthorityOriginalAttackNativeBindings,
  name: 'beginFidget' | 'updateFidget' | 'continueFidget' | 'debitFidget',
): number {
  const context = read.context,
    rows = { beginFidget: 2, updateFidget: 1, continueFidget: 4, debitFidget: 3 }
  check(
    context?.frame.goal === 2 &&
      context.state.currentState === rows[name] &&
      context.state.process?.phase === 'callback' &&
      read.target === null,
    'actual selected Native goal2 callback required',
  )
  const cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
    actor = (id: OriginalCombatObjectId) => check(id === read.actorId, 'actual Native fidget operand required'),
    field = (id: OriginalCombatObjectId, key: number) => {
      actor(id)
      return _self._p_field(scope, o.actor, key, draft)
    },
    missing = () => fail('reached Native fidget assertion or unavailable ART/audio backend'),
    anchor = () => {
      check(
        scope.target() === o.player && _self._p_field(scope, o.player, 0x14f, draft) === 15,
        'actual World-controlled PC anchor required',
      )
      return o.player.sourcePath
    },
    distance = (id: OriginalCombatObjectId, target: OriginalCombatObjectId) => {
      actor(id)
      check(target === o.player.sourcePath, 'actual controlled PC distance operand required')
      const a = scope.location(o.actor),
        b = scope.location(o.player)
      return BigInt(Math.max(Math.abs(a.low - b.low), Math.abs(a.high - b.high)))
    },
    common = {
      guard: <T>(body: () => T) => draft.guard(body),
      sourceId: () => read.actorId,
      intField: field,
      slotFlags: () => read.slotFlags(),
      setSlotFlags: (value: number) => read.setSlotFlags(value),
      assertion: missing,
      debugBreak: missing,
      reportNullGoal: missing,
    }
  if (name === 'beginFidget')
    return beginOriginalFidgetAnimation({
      ...common,
      animationArgument: () => {
        check(context.frame.animationAid !== undefined, 'actual initialized goal2 frame48 required')
        return context.frame.animationAid | 0
      },
      partyAnchor: anchor,
      distance,
      setArtFrame: (aid, frame) => {
        check(frame === 0, 'actual fidget frame-zero argument required')
        return (word(aid) & ~0x7c000) >>> 0
      },
      critterAnimation: aid => originalCurrentAidAnimation(word(aid)),
      installAid: (id, aid) => {
        actor(id)
        if ((word(field(id, 0x13)) & 1) === 0) _self._p_stage(token, draft, 'currentAid', aid)
      },
      artInfo: aid => {
        const clip = _self._p_moveClip(cap, draft, aid)
        return { status: 0, fps: clip.rawFps }
      },
      setFrameIntervalMs: frameIntervalMs => read.stageScratch({ ...read.readScratch(), frameIntervalMs }),
      reportArtFailure: missing,
    })
  if (name === 'updateFidget')
    return updateOriginalFidgetAnimation({
      ...common,
      artInfo: aid => {
        const clip = _self._p_moveClip(cap, draft, aid)
        return { status: 0, frameCount: clip.framesPerRotation, actionFrame: clip.actionFrame }
      },
      artFrame: aid => (word(aid) >>> 14) & 31,
      advanceArtFrame: id => {
        actor(id)
        _self._p_advanceMotionFrame(token, scope, cap, draft, o)
      },
      artType: aid => word(aid) >>> 28,
      voice: (id, kind) =>
        lookupOriginalActorSound(
          {
            guard: body => draft.guard(body),
            objectType: who => field(who, 0x14f),
            currentPc: () => _self._p_localPc(draft),
            objectFlags: who => field(who, 0x13),
            soundEffect: who => field(who, 0x21),
          },
          id,
          kind,
        ),
      playVoice: (sound, enabled, id) => {
        actor(id)
        check(
          enabled === 1 && sound === -1 && _self._p_localPc(draft) === null,
          'positive Native fidget voice requires its presentation owner',
        )
        return -1
      },
    })
  if (name === 'continueFidget')
    return continueOriginalFidgetAnimation({
      guard: body => draft.guard(body),
      sourceId: () => read.actorId,
      inCombatMode: id => {
        actor(id)
        return readOriginalCombatMode(id, { guard: body => draft.guard(body), intField: field })
      },
      intField: field,
      partyAnchor: anchor,
      distance,
      assertion: missing,
      debugBreak: missing,
    })
  //433270 still charges literal4 after its ignored controlled-PC comparison.
  //4B7CD0 returns before AP reads under this actual disabled World policy.
  check(
    _self._p_localPc(draft) === null &&
      _self._p_owners().localTurnActorEnabled === false &&
      !_self._p_owners().actionAccountingActive,
    'active Native fidget debit4 requires its defining owner',
  )
  return 1
}

export function _m__p_moveGeometry(_self: AuthorityOriginalAttackNative, cap: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
  const o = _self.readBindings(),
    row = _self._p_planningMetadata(cap, draft, false)
  if (!row.movementRaw) row.movementRaw = createAuthorityRawPlanningData()
  const width = readAuthorityRawPlanningOwn(row.movementRaw, o.map, 'width'),
    height = readAuthorityRawPlanningOwn(row.movementRaw, o.map, 'height')
  check(
    typeof width === 'number' &&
      typeof height === 'number' &&
      Number.isSafeInteger(width) &&
      Number.isSafeInteger(height) &&
      width > 0 &&
      height > 0 &&
      width <= 0x1ffffff &&
      height <= 0x1ffffff,
    'actual Native move map dimensions required',
  )
  assertAuthorityRawPlanningData(row.movementRaw)
  return {
    mode: 'isometric' as const,
    origin: { x: 0n, y: 0n },
    limits: { x: BigInt(height) * 64n, y: BigInt(width) * 64n },
    zoom: 1,
  }
}

export function _m__p_normalizeMove(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  at: Readonly<{ low: number; high: number }>,
  offset: Readonly<{ x: number; y: number }>,
) {
  const geometry = _self._p_moveGeometry(cap, draft),
    screen = originalSpellLocationXY(at, geometry),
    x = BigInt.asIntN(64, screen.x + BigInt((i32(offset.x) + 40) | 0)),
    y = BigInt.asIntN(64, screen.y + BigInt((i32(offset.y) + 20) | 0)),
    location = originalSpellLocationAt({ x, y }, geometry)
  if (location === null || (location.low === at.low && location.high === at.high))
    return freeze({ changed: 0 as const, location: at, offset })
  const next = originalSpellLocationXY(location, geometry)
  return freeze({
    changed: 1 as const,
    location,
    offset: freeze({
      x: Number(BigInt.asIntN(32, x - next.x - 40n)),
      y: Number(BigInt.asIntN(32, y - next.y - 20n)),
    }),
  })
}

export function _m__p_advanceMotionFrame(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback,
  scope: AuthorityOriginalSourceAttackReadScope,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  o: AuthorityOriginalAttackNativeBindings,
): void {
  check(!_self._p_frameWork, 'Native frame advancement is nonreentrant')
  if (word(_self._p_field(scope, o.actor, 0x13, draft)) & 1) return
  const frame = { token, draft, cap, phase: 'advance' as 'advance' | 'invalidate' }
  _self._p_frameWork = frame
  try {
    const aid = word(_self._p_field(scope, o.actor, 1, draft)),
      clip = _self._p_moveClip(cap, draft, aid),
      next = originalAttackNextCritterFrame(aid, clip.framesPerRotation)
    if (next === aid) return
    // A later43E770 may need retained Server terrain/tile services. Capture
    // their actual pre-write actor identity now; post-write Source reads may
    // review that capsule but cannot mint a new planning identity.
    apply(nativeWorldServices, _self, [cap, draft])
    _self._p_stage(token, draft, 'rawCurrentAid', next)
    const direction = (next >>> 11) & 7,
      index = (next >>> 14) & 31,
      delta = clip.motions[direction]?.[index]
    check(delta && delta.length === 2, 'actual byte-backed next-frame motion required')
    const dx = i32(delta[0]),
      dy = i32(delta[1])
    if (dx || dy) {
      const x = i32(_self._p_field(scope, o.actor, 3, draft)),
        y = i32(_self._p_field(scope, o.actor, 4, draft))
      _self._p_stage(token, draft, 'screenOffset', [(x + dx) | 0, (y + dy) | 0])
    }
    frame.phase = 'invalidate'
    stageAuthorityOriginalAttackFrameInvalidation(o.world, _self, token, draft)
  } finally {
    if (_self._p_frameWork === frame) _self._p_frameWork = null
  }
}

export function _m_framePresentationClaim(_self: AuthorityOriginalAttackNative, 
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackNativeActorState {
  const f = _self._p_frameWork,
    o = _self._p_options
  check(
    f &&
      o &&
      f.token === token &&
      f.draft === draft &&
      f.phase === 'invalidate' &&
      world === o.world &&
      _self._p_busy &&
      _self._p_active > 0,
    'actual private Native frame invalidation required',
  )
  assertAuthorityOriginalAttackMutationCallback(token, _self, world, draft)
  check(apply(nativePlanningActive, _self, [draft]) === f.cap, 'Native frame capture changed')
  return _self._p_candidate(draft)
}

export function _m_crossingClaim(_self: AuthorityOriginalAttackNative, 
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
  phase: 'check' | 'refresh',
): AuthorityOriginalAttackNativeCrossingClaim {
  const o = _self._p_options,
    c = _self._p_crossingWork
  check(
    o &&
      o.world === world &&
      _self._p_busy &&
      _self._p_active > 0 &&
      c &&
      c.token === token &&
      c.draft === draft &&
      c.phase === phase,
    'actual active Native crossing phase required',
  )
  assertAuthorityOriginalAttackMutationCallback(token, _self, world, draft)
  check(
    apply(nativePlanningActive, _self, [draft]) === c.claim.capture &&
      _self._p_planningMetadata(c.claim.capture, draft, false).services === c.claim.services,
    'actual crossing planning service capsule required',
  )
  return c.claim
}

export function _m__p_setMovementLocation(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback,
  scope: AuthorityOriginalSourceAttackReadScope,
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  o: AuthorityOriginalAttackNativeBindings,
  at: Readonly<{ low: number; high: number }>,
  offset: Readonly<{ x: number; y: number }>,
): void {
  const flags = word(_self._p_field(scope, o.actor, 0x13, draft))
  if (flags & 1) return
  const before = _self._p_candidate(draft),
    location = freeze({ low: word(at.low), high: word(at.high) }),
    screenOffset = freeze([i32(offset.x), i32(offset.y)]) as readonly [number, number]
  if (location.low === before.location.low && location.high === before.location.high) {
    _self._p_stage(token, draft, 'screenOffset', screenOffset)
    return
  }
  // Text/floater relocation needs its actual client presentation event. Do
  // not silently drop it or manufacture an original Win32 viewport here.
  check((flags & 0x200008) === 0, '43E770 text/floater notification requires its presentation owner')
  check(!_self._p_crossingWork, 'Native crossing is nonreentrant')
  apply(nativeWorldServices, _self, [cap, draft])
  const services = _self._p_planningMetadata(cap, draft, false).services
  check(services, 'actual Native crossing services required')
  const claim = freeze({ capture: cap, services, before, location, screenOffset, actorFlags: flags }),
    crossing = { token, draft, claim, phase: 'check' as 'check' | 'write' | 'refresh' }
  _self._p_crossingWork = crossing
  try {
    stageAuthorityOriginalAttackCrossingRefresh(o.world, _self, token, draft, 'check')
    crossing.phase = 'write'
    _self._p_stage(token, draft, 'locationPose', claim)
    crossing.phase = 'refresh'
    stageAuthorityOriginalAttackCrossingRefresh(o.world, _self, token, draft, 'refresh')
  } finally {
    if (_self._p_crossingWork === crossing) _self._p_crossingWork = null
  }
}

export function _m__p_moveTrapQuery(_self: AuthorityOriginalAttackNative, 
  cap: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  at: Readonly<{ low: number; high: number }>,
) {
  check(apply(nativePlanningActive, _self, [draft]) === cap, 'actual Native movement query body required')
  const o = _self.readBindings(),
    row = _self._p_planningMetadata(cap, draft, false),
    state = _self._p_candidate(draft),
    owners = readAuthorityOriginalSourceAttackNativeOwners(o.world, _self),
    services = apply(nativeWorldServices, _self, [cap, draft]) as ReturnType<
      AuthorityOriginalAttackNative['planningWorldServices']
    >
  check(
    at.low === state.location.low && at.high === state.location.high && services.queryExclusionMask === 3,
    'actual current movement LOCATION and normal exclusion required',
  )
  const tile = freeze({
      mapId: _self._p_moveMapId(cap, draft),
      location: freeze([at.high, at.low]) as readonly [number, number],
    }),
    script = apply(captureMoveScript, o.engine, [draft]) as ReturnType<ScriptEngine['captureNativePlanningState']>
  let disposed = false
  const dispose = () => {
    if (!disposed) {
      disposed = true
      apply(releaseMoveScript, o.engine, [script.proof])
    }
  }
  try {
    check(
      !script.values.pendingTravel && !script.values.pendingRegistration,
      'movement Trap query cannot mix travel or registration',
    )
    const epoch = apply(groundRevision, owners.ground, []) as number,
      read = () =>
        apply(groundRows, owners.ground, [tile, 0x20000, 0]) as ReturnType<
          AuthoritySourceGroundOrder['queryLoadedRows']
        >,
      before = read(),
      off = new Map(script.values.off)
    for (const item of before) {
      const reference = apply(referenceResolve, o.references, [item.handle]),
        entity = reference?.entity
      if (entity) {
        const value = off.get(entity.sourcePath)
        check(
          value === undefined || value === ((item.facts.baseFlags & 2) !== 0),
          'candidate Trap Off requires installed Ground state',
        )
      }
    }
    const assert = (rewound: boolean) => {
      check(!disposed, 'movement Trap query disposed')
      const current = readAuthorityOriginalSourceAttackNativeOwners(o.world, _self)
      check(current.ground === owners.ground && current.map === owners.map, 'movement Trap query owner changed')
      if (rewound) apply(metadataMoveScript, o.engine, [script.proof, draft])
      else {
        apply(assertMoveScript, o.engine, [script.proof, draft])
        check(apply(groundRevision, owners.ground, []) === epoch, 'movement Trap query Ground prefix changed')
      }
      const after = read()
      check(after.length === before.length, 'movement Trap query membership changed')
      for (let i = 0; i < before.length; i++) {
        const a = before[i]!,
          b = after[i]!
        check(
          a.key === b.key &&
            a.incarnation === b.incarnation &&
            a.handle.low === b.handle.low &&
            a.handle.high === b.handle.high &&
            a.facts.baseFlags === b.facts.baseFlags,
          'movement Trap query ordered facts changed',
        )
      }
    }
    assert(false)
    row.moveQueries.push({ assert, dispose })
    return freeze(before.filter(item => (item.facts.baseFlags & 3) === 0).map(item => item.handle))
  } catch (error) {
    dispose()
    throw error
  }
}

export function _m_runningFatigueClaim(_self: AuthorityOriginalAttackNative, 
  world: AuthorityOriginalSpellWorld,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
) {
  const o = _self._p_options,
    m = _self._p_runningFatigueWrite
  check(
    o && m && world === o.world && m.token === token && m.draft === draft && _self._p_busy && _self._p_active > 0,
    'actual Native running-fatigue producer required',
  )
  assertAuthorityOriginalAttackMutationCallback(token, _self, world, draft)
  const read = readAuthorityOriginalAttackCallback(token, _self, world, draft),
    c = read.context
  check(
    c &&
      c.state.process?.phase === 'callback' &&
      ((read.port === 'moveUpdate' &&
        (c.frame.goal === 5 || c.frame.goal === 61 || c.frame.goal === 80) &&
        c.state.currentState === 2) ||
        (read.port === 'updateMoveTarget' && c.frame.goal === 61 && c.state.currentState === 4) ||
        (read.port === 'updateApproachTarget' && c.frame.goal === 80 && c.state.currentState === 4)) &&
      c.depth > 0 &&
      c.frame.word === 0 &&
      (read.slotFlags() & 0x40) !== 0,
    'actual430FC0 counter-reset callback required',
  )
  check(_self._p_options === o && _self._p_runningFatigueWrite === m, 'running-fatigue producer expired')
  return m.claim
}

export function _m__p_setRunningFatigue(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
  value: number,
  before: number,
): number {
  const o = _self.readBindings()
  check(
    !_self._p_runningFatigueWrite && i32(value) === ((i32(before) + 1) | 0),
    'actual native running increment required',
  )
  const m = freeze({ token, draft, claim: freeze({ actor: o.actor, beforeDamage: before, requestedDamage: value }) })
  _self._p_runningFatigueWrite = m
  try {
    return stageAuthorityOriginalNativeRunningFatigue(o.world, _self, token, draft)
  } finally {
    if (_self._p_runningFatigueWrite === m) _self._p_runningFatigueWrite = null
  }
}

export function _m__p_continueMovement(_self: AuthorityOriginalAttackNative, 
  token: AuthorityOriginalAttackCallback,
  read: AuthorityOriginalAttackCallbackReading,
  scope: AuthorityOriginalSourceAttackReadScope,
  draft: ScriptTransactionDraft,
  o: AuthorityOriginalAttackNativeBindings,
): 0 | 1 {
  const context = read.context
  check(
    context &&
      context.state.process?.phase === 'callback' &&
      ((read.port === 'moveUpdate' &&
        (context.frame.goal === 5 || context.frame.goal === 61 || context.frame.goal === 80) &&
        context.state.currentState === 2) ||
        (read.port === 'updateMoveTarget' && context.frame.goal === 61 && context.state.currentState === 4) ||
        (read.port === 'updateApproachTarget' && context.frame.goal === 80 && context.state.currentState === 4)),
    'actual selected430FC0 caller required',
  )
  const cap = apply(nativePlanningActive, _self, [draft]) as AuthorityOriginalAttackPlanningCapture,
    fatigue = { before: undefined as number | undefined }
  return originalAttackContinueMovement({
    guard: body => draft.guard(body),
    actorPresent: () => context.frame.self.low !== 0 || context.frame.self.high !== 0,
    assertionFailed: (_line, expression) => fail('native crossing-cost assertion: ' + expression),
    stackDepth: () => context.depth,
    slotFlags: () => read.slotFlags(),
    setSlotFlags: flags => read.setSlotFlags(flags),
    currentFatigue: () => scope.resources().fatiguePoints,
    currentAid: () => _self._p_field(scope, o.actor, 1, draft),
    setWalkAnimation: (aid, animation) => {
      const value = word(aid)
      check(value >>> 28 === 2 && animation === 1, 'actual Critter walk animation required')
      return ((value & ~(31 << 6)) | (1 << 6)) >>> 0
    },
    setCurrentAid: aid => _self._p_stage(token, draft, 'currentAid', aid),
    usesRunningFatigue: () => {
      const type = _self._p_field(scope, o.actor, 0x14f, draft)
      return type === 15 || type === 16 ? (word(_self._p_field(scope, o.actor, 0xda, draft)) >>> 18) & 1 : 0
    },
    counter: () => i32(context.frame.word | 0),
    setCounter: value => {
      context.frame.word = word(value)
    },
    critterFlags: () => _self._p_field(scope, o.actor, 0xda, draft),
    critterFlags2: () => _self._p_field(scope, o.actor, 0xdb, draft),
    fatigueDamage: () => {
      check(_self._p_field(scope, o.actor, 0x14f, draft) === 16, 'actual Native NPC45D550 actor required')
      return (fatigue.before = readAuthorityResourceOriginalNpcFatigueState(
        o.resources,
        o.actor,
        draft,
      ).fatigueDamage)
    },
    setFatigueDamage: value => {
      check(fatigue.before !== undefined, 'actual observed Native fatigue damage required')
      return _self._p_setRunningFatigue(token, draft, value, fatigue.before)
    },
    spendEffort: cost => {
      check(cost === 1 || cost === 2, 'actual crossing effort required')
      check(
        readAuthorityOriginalAttackActionMode(o.world, _self, cap, draft) === 0,
        'active crossing4B7CD0 accounting unsupported',
      )
      return 1
    },
    setVerticalOffset: value => {
      check(
        value === 0 && (_self._p_candidate(draft).spellFlags & 2) === 0,
        'Floating vertical presentation requires its separate client/goal owner',
      )
    },
    interrupt: () => fail('reached44E2C0 crossing-cost interruption requires its genuine owner'),
  })
}
