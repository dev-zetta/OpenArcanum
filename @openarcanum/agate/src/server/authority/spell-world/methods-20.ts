import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  stepOriginalProjectileGoalRun,
  interruptOriginalProjectileGoalRun,
  type OriginalProjectileGoalState,
  type OriginalProjectileGoalContext,
  type OriginalProjectileGoalHost,
} from '../OriginalProjectileGoalRun'
import {
  originalProjectileAtGoal,
  orientOriginalProjectileTowardTarget,
  prepareOriginalProjectilePath,
  beginOriginalProjectileMove,
  updateOriginalProjectileMove,
  type OriginalProjectileMoveHost,
} from '../../combat/OriginalProjectileMove'
import {
  originalSpellStraightPath,
  originalSpellLocationXY,
  originalSpellLocationAt,
  originalSpellLocationInDirection,
  originalSpellRotationBetween,
  type OriginalSpellGeometryContext,
} from '../OriginalSpellGeometry'
import {
  originalSpellProjectileTraversal,
  type OriginalSpellAdmissionHost,
} from '../OriginalSpellAdmission'
import {
  runOriginalNpcImmediateAi,
  type OriginalNpcImmediateAiHost,
  type OriginalNpcAgendaContext,
  type OriginalNpcAgendaHandle,
} from '../OriginalNpcAgenda'
import {
  maintainOriginalNpcDefenderEquipment,
  type OriginalNpcDefenderEquipmentObservation,
} from '../OriginalNpcDefenderEquipment'
import {
  selectOriginalNpcTargetDecision,
  originalNpcTargetEligible,
  originalNpcTargetVisible,
  chooseOriginalNpcTargetAction,
} from '../OriginalNpcTargetDecision'
import {
  dispatchOriginalNpcAction,
  runOriginalNpcFightingAction,
  tryOriginalNpcTacticalThrow,
  originalNpcRawBasicSkill,
} from '../OriginalNpcActionDispatch'
import {
  prepareOriginalAttackGoalRequest,
  completeOriginalAttackGoalRequest,
  type OriginalAttackRequestPreparation,
} from '../../combat/OriginalAttackCallbacks'
import {
  tryOriginalNpcRecovery,
} from '../OriginalNpcRecovery'
import {
  findOriginalNpcRecoveryHealingItem,
  tryOriginalNpcRecoveryEmptySpellPool,
  readOriginalNpcRecoveryZeroPoison,
  readOriginalNpcRecoveryWornItem,
} from '../OriginalNpcRecoveryQueries'
import {
  readOriginalSpellActorState,
} from '../OriginalSpellActorState'
import {
  orientOriginalProjectileArt,
} from '../../combat/OriginalProjectileArt'
import {
  readAuthorityProjectileMotionPose,
  stageAuthorityProjectileMotionArt,
  stageAuthorityProjectileMotionPose,
  readAuthorityProjectileMotionCombat,
  stageAuthorityProjectileMotionCombat,
  stageAuthorityProjectileDestroyed,
  assertAuthorityProjectileDestructionProfile,
} from '../AuthorityProjectileBirths'
import {
  destroyOriginalProjectile,
} from '../../combat/OriginalProjectileDestruction'
import {
  notifyOriginalCombatImpact,
  type OriginalImpactNotificationHost,
} from '../../combat/OriginalImpactNotification'
import {
  notifyOriginalNpcImpactTarget,
  rememberOriginalNpcHostileGroup,
  originalNpcActorsAreAllied,
  reactOriginalNpcToThreat,
  readOriginalNpcThreatState,
  readOriginalNpcGroupStrength,
  shouldOriginalNpcFlee,
  type OriginalNpcImpactReactionHost,
  type OriginalNpcHostilityHost,
  type OriginalNpcThreatReactionHost,
} from '../../combat/OriginalNpcImpactReaction'
import {
  originalNpcHpPercentage,
} from '../OriginalNpcRecovery'
import {
  changeOriginalNpcCombatMode,
  type OriginalNpcCombatModeHost,
} from '../../combat/OriginalNpcCombatMode'
import {
  readOriginalNpcReactionActor,
  updateOriginalNpcReactionActor,
} from '../OriginalNpcReactionState'
import {
  updateOriginalNpcExperiencePool,
  planOriginalNpcExperienceCredit,
} from '../OriginalNpcExperience'
import {
  invokeAuthorityNpcCombatEvent,
  invokeAuthorityNpcTakingDamage,
} from '../AuthorityScripts'
import {
  prepareOriginalImpactDamage,
  type OriginalDamagePreparationHost,
} from '../../combat/OriginalDamagePreparation'
import {
  resolveOriginalCriticalHitEffects,
  originalConstitutionSavingThrow,
} from '../../combat/OriginalCriticalEffects'
import {
  applyAuthorityNativeNpcProjectileDamage,
} from '../AuthorityNativeNpcDamage'
import {
  originalDamageResistance,
} from '../../combat/OriginalDamageResistance'
import {
  ORIGINAL_DAMAGE_RESISTANCE_ORDER,
} from '../../../shared/character/OriginalCritterDamage'
import {
  foldOriginalResourceEffects,
} from '../../../shared/character/OriginalCritterResources'
import {
  runOriginalTakingDamageHook,
} from '../OriginalTakingDamage'
import {
  readOriginalCombatMode,
} from '../../combat/OriginalCombatMode'
import {
  originalCritterIsDead,
  originalCritterIsUnconscious,
  originalCritterIsSleeping,
  originalCritterCanAct,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  readOriginalSocialCurrentInterlocutor,
  captureOriginalSocialCombatLinks,
  readOriginalSocialCombatLinks,
  readOriginalSocialCombatNpcFlags,
  disposeOriginalSocialPlanningLeader,
  stageOriginalSocialNpcImpactFlags,
  type OriginalSocialPlanningLeader,
} from '../OriginalConversationState'
import {
  assertOriginalSocialCatalog,
} from '../../dialogue/OriginalSocialCatalog'
import {
  readOriginalNpcImpactMemoryActor,
  writeOriginalNpcLastAttacker,
  appendOriginalNpcHostility,
  type OriginalNpcImpactMemory,
} from '../OriginalNpcImpactMemory'
import {
  retireOriginalCombatProjectile,
  type OriginalProjectileRetirementHost,
} from '../../combat/OriginalProjectileLifecycle'
import {
  initializeOriginalCombatContext,
  type OriginalCombatContextHost,
} from '../../combat/OriginalAttackAnimation'
import {
  readAuthorityResourceSourceSpecialFold,
} from '../AuthorityResources'
import {
  lookupOriginalActorSound,
} from '../OriginalActorSound'
import {
  notifyOriginalNpcWitnessAlarm,
} from '../../combat/OriginalNpcWitnessAlarm'
import type {
  OriginalCombatContext,
} from '../../combat/OriginalCombatContext'
import {
  captureAuthorityItemSpatialState,
} from '../AuthorityItemSpatialOperations'
import {
  withAuthorityOriginalSourceAttackInputs,
  assertAuthorityOriginalSourceAttackInputsClosed,
  type AuthorityOriginalSourceAttackWornSlot,
  type AuthorityOriginalSourceAttackReadScope,
} from '../AuthorityOriginalSourceAttackInputs'
import {
  originalWeaponRange,
} from '../../combat/OriginalWeaponRange'
import {
  originalAttackWeaponSkill,
} from '../../combat/OriginalAttackItem'
import {
  processOriginalProjectileStep,
  type OriginalRangedAttackHost,
} from '../../combat/OriginalRangedAttack'
import {
  ORIGINAL_PROJECTILE_SERVER_NUMERICS,
  originalProjectileTrajectoryDirection,
} from '../../combat/OriginalProjectileTrajectory'
import {
  originalWeaponDamageRange,
  type OriginalWeaponDamageHost,
} from '../../combat/OriginalWeaponDamage'
import {
  originalItemAdjustedMagicValue,
} from '../../combat/OriginalArmorClass'
import {
  originalImpactSound,
} from '../../combat/OriginalImpactSound'
import {
  originalHitEffects,
} from '../../combat/OriginalHitEffects'
import {
  originalDamageEffects,
} from '../../combat/OriginalDamageEffects'
import {
  startOriginalAttackWeaponEyeCandy,
} from '../../combat/OriginalAttackWeaponEffects'
import {
  originalActorSceneryArtRotation,
} from '../OriginalActorScenery'
import {
  readOriginalWeaponEyeCandyEntry,
} from '../OriginalWeaponEyeCandyContent'
import {
  applyAuthoritySourcePcProjectileDamage,
} from '../AuthoritySourcePcScriptDamage'
import {
  originalCurrentAidAnimation,
} from '../../../shared/entity/OriginalCurrentAid'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import AuthoritySourceGroundOrder from '../AuthoritySourceGroundOrder'

import {
  readAuthorityOriginalActorAnimationPriority,
  readAuthorityOriginalActorAnimationAttackConflict,
  readAuthorityOriginalActorAnimationHeader12Zero,
} from '../AuthorityOriginalActorAnimation'
import {
  readAuthorityOriginalNpcRouteEditorSpellFlags as projectileEditorSpellFlags,
  readAuthorityOriginalNpcRouteEditorPortalState as projectileEditorPortalState,
  assertAuthorityOriginalEditorBindings as assertEditor,
} from '../AuthorityEditorSpellAdmissionWorld'
import {
  requestOriginalQueuedTurn,
  type OriginalQueuedTurnRequestResult,
} from '../OriginalQueuedRun'
import {
  findOriginalActorGoalSlot,
  findOriginalActorHeader8ZeroGoal,
} from '../OriginalActorGoalSlots'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import {
  initializeOriginalActorGoalData,
  patchOriginalAttackGoalTarget,
  patchOriginalAttackGoalSound,
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import {
  readOriginalAttackGoalState,
} from '../OriginalAttackGoalRun'
import {
  types,
} from 'node:util'
import AuthorityEditorSpellAdmissionWorld from '../AuthorityEditorSpellAdmissionWorld'
import {
  readAuthorityResourceActor,
  readAuthorityResourceCollisionHitPoints,
  readAuthorityResourceSourceNpcLevel,
  readAuthorityResourceSourceNpcResistanceSource,
  readAuthorityResourceSourceNpcConstitution,
  readAuthorityResourceSourceCombatSkillTerms,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
  ItemEntity,
} from '../AuthorityTypes'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
import {
  assertAuthoritySourceActorEffectTargetsExcluded,
} from '../AuthorityEyeCandyPool'
const damageOverlayBind = AuthorityEyeCandyPool.prototype.bindNativeDamage,
  damageOverlayFore = AuthorityEyeCandyPool.prototype.nativeDamageForeWords,
  damageOverlayWrite = AuthorityEyeCandyPool.prototype.nativeDamageWriteFore,
  damageOverlayMetadata = AuthorityEyeCandyPool.prototype.nativeDamageMetadata,
  damageOverlayRestore = AuthorityEyeCandyPool.prototype.assertNativeDamageRestore,
  corpseOverlayBits = AuthorityEyeCandyPool.prototype.nativeActorOverlayBits
import {
  assertAuthoritySourceCastingActorGoalsExcluded,
} from '../AuthorityOriginalSpellCasting'
import {
  readOriginalNpcMovementSnapshot,
  type OriginalNpcMovementSnapshot,
} from '../OriginalNpcMovementCheckpoint'
export { readOriginalNpcMovementSnapshot, type OriginalNpcMovementSnapshot } from '../OriginalNpcMovementCheckpoint'
import type { captureContentIdentity } from '../ContentIdentity'
import AuthorityOriginalPcMotionInputs, {
  readAuthorityOriginalPcMotionInputs,
  prepareAuthorityOriginalPcInputRegistration as prepareInputRegistration,
  prepareAuthorityOriginalPcInputRestore as prepareInputRestore,
} from '../AuthorityOriginalPcMotionInputs'
import AuthorityOriginalNpcMotion, {
  assertAuthorityOriginalNpcMotionBindings,
  readOriginalNpcMotionIdleCheckpoint,
  type OriginalNpcMotionIdleCheckpoint,
  type PreparedAuthorityOriginalNpcMotion,
  type OriginalNpcMotionRotationResult,
  readOriginalNpcMotionQueuedCheckpoint,
  snapshotAuthorityOriginalNpcQueuedMotion,
  prepareAuthorityOriginalNpcQueuedMotionRestore,
  type OriginalNpcMotionQueuedCheckpoint,
} from '../AuthorityOriginalNpcMotion'
import AuthorityOriginalNpcMotionInputs, {
  type AuthorityOriginalNpcMotionItemFlagsContext,
  type PreparedAuthorityOriginalNpcMotionItemFlags,
} from '../AuthorityOriginalNpcMotionInputs'
import {
  captureOriginalPcMotionContentReader,
  loadOriginalPcMotionContent,
  assertOriginalPcMotionContentBindings,
  readOriginalPcCombatStandArt,
  readOriginalPcCombatStandDelta,
  readOriginalPcStunArt,
  readOriginalPcStunDelta,
  readOriginalPcDeathArt,
  readOriginalPcDeathDelta,
  type OriginalPcMotionContent,
  type OriginalPcMotionContentReader,
} from '../OriginalPcMotionContent'
import type { AuthorityOriginalInventorySpeedGrant } from '../AuthorityOriginalInventorySpeed'
import AuthorityOriginalNpcRunQueue, {
  assertAuthorityOriginalNpcRunQueueBindings,
  initializeAuthorityOriginalNpcRunQueue,
  hasAuthorityOriginalNpcRunRetainedPickupTarget,
  reserveAuthorityOriginalNpcRunRegistrationPrefix,
  completeAuthorityOriginalNpcRunRegistrationPrefix,
  reviewAuthorityOriginalNpcRunRegistrationPrefix,
  captureAuthorityOriginalNpcRunRegistrationOperands,
  reserveAuthorityOriginalNpcRunRegistration,
  type PreparedAuthorityOriginalNpcRunRegistration,
  disposeAuthorityOriginalNpcRunQueue,
  prepareAuthorityOriginalNpcRunQueueFinalizedWorld,
  readAuthorityOriginalNpcRunQueueStatus,
  assertAuthorityOriginalNpcRunQueueGoalPolicy,
  readAuthorityOriginalNpcRunGoalSlot,
  readAuthorityOriginalNpcRunMotionIntrinsics,
  captureAuthorityOriginalNpcRunMotionCapsule,
  assertAuthorityOriginalNpcRunMotionCapsule,
  type AuthorityOriginalNpcRunQueueOptions,
  type AuthorityOriginalNpcRunQueuePhase,
  type AuthorityOriginalNpcRunQueueInitialState,
  type AuthorityOriginalNpcRunQueuePolicy,
  type AuthorityOriginalNpcRunMotionCapsule,
  type AuthorityOriginalNpcRunMotionIntrinsics,
  notifyAuthorityOriginalNpcRunInventoryChanged,
  isAuthorityOriginalNpcRunInventoryFlags,
  isAuthorityOriginalNpcRunEquipmentFlags,
  isAuthorityOriginalNpcRunControlRequest,
  isAuthorityOriginalNpcRunPickupRequest,
  isAuthorityOriginalNpcRunPickupEffect,
  type PreparedAuthorityOriginalNpcRunQueue,
  type AuthorityOriginalNpcRunSchedulerRegistration,
  bindAuthorityOriginalNpcRunAnimationScheduler,
  stepAuthorityOriginalNpcRunSharedEvent,
  readAuthorityOriginalNpcRunSharedExternal,
  stepAuthorityOriginalNpcRunSharedExternal,
  requestAuthorityOriginalNpcMoveNearShared,
  requestAuthorityOriginalNpcPickupShared,
  interruptAuthorityOriginalNpcRunUnselectedShared,
  readAuthorityOriginalNpcPickupTargetForCapture,
  readAuthorityOriginalNpcPickupRegistrationCaptureInputs,
  ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE,
  type AuthorityOriginalNpcPickupTarget,
  readAuthorityOriginalNpcRunPrioritySlot,
  readAuthorityOriginalNpcRunQueueActorPriority,
} from '../AuthorityOriginalNpcRunQueue'
import {
  snapshotAuthorityOriginalNpcRunShared,
  prepareAuthorityOriginalNpcRunSharedRestore,
  readAuthorityOriginalNpcRunRestoreState,
  readOriginalNpcRunSharedSnapshot,
  type OriginalNpcRunSharedSnapshot,
} from '../AuthorityOriginalNpcRunQueue'
import {
  assertAuthorityOriginalNpcMotionRunQueueBindings,
  bindAuthorityOriginalNpcMotionRunQueue,
  hasAuthorityOriginalNpcNativeRunDraftOperations,
  assertAuthorityOriginalNpcMotionCanDispose,
} from '../AuthorityOriginalNpcMotion'
import { assertAuthorityOriginalNpcPlannerCanDispose } from '../AuthorityOriginalNpcPlannerInputs'
import type AuthorityOriginalNpcRouteWorld from '../AuthorityOriginalNpcRouteWorld'
import {
  assertAuthorityOriginalNpcRouteCanDispose,
  assertAuthorityOriginalNpcRouteBindings,
  prepareAuthorityOriginalNpcRouteFinalizedWorld,
  reserveAuthorityOriginalNpcRouteRegistration,
  type PreparedAuthorityOriginalNpcRouteRegistration,
  type PreparedAuthorityOriginalNpcRouteRead,
} from '../AuthorityOriginalNpcRouteWorld'
import AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import {
  NpcOwnerMap,
  animationApply,
  animationFreeze,
  animationReferenceHandle,
  animationReferenceResolve,
  check,
  npcAppend,
  npcCaptureLive,
  npcChanged,
  npcClear,
  npcOwnerDelete,
  npcOwnerEach,
  npcOwnerGet,
  npcOwnerSet,
  npcOwnerSize,
  type AnimationWork,
  type AuthorityOriginalProjectileMotion,
  type CommittedProjectile,
  type NpcAttackRegistrationObservation,
  type NpcAttackSubmission,
  type OriginalNpcWitnessTrace,
  type ProjectileMotion,
} from './support'
import {
  attackPositionInvalidate,
  attackPresentationGroundRead,
  attackPresentationInvalidate,
  impactGroundQuery,
  impactGroundRevision,
  impactReferenceRevision,
  impactReferenceRow,
  projectileLightDestruction,
  readAuthorityOriginalSourceAttackTargetPcLeader,
} from '../AuthorityOriginalSpellWorld'

import { stepProjectileCrossing } from './step-projectile-crossing'

export function createProjectileSetup(
  _self: AuthorityOriginalSpellWorld,
  w: AnimationWork,
  p: CommittedProjectile,
  draft: ScriptTransactionDraft,
  externalDestroy = false,
  refs: { motion?: (c: OriginalProjectileGoalContext) => OriginalProjectileMoveHost; host?: OriginalProjectileGoalHost } = {},
) {
  _self._p_activeProjectile(p)
  const scope = _self._p_projectileContext(w, p, draft),
    flight = w.plan.view().inFlight
  check(
    externalDestroy
      ? !flight ||
          (flight.slot === p.common.slot &&
            flight.generation === p.common.generation &&
            flight.allocationSerial === p.common.allocationSerial)
      : flight &&
          flight.slot === p.common.slot &&
          flight.generation === p.common.generation &&
          flight.allocationSerial === p.common.allocationSerial,
    'actual projectile event or quiescent external destruction required',
  )
  check(!w.activeProjectileMotion, 'projectile callback reentry refused')
  // Repeated native operations in ONE draft must continue the same Birth
  // tape. Starting another grant would read the old committed pose and lose
  // an earlier movement when external destruction follows it.
  const previous = w.projectileMotions.find(row => row.projectile === p),
    moveWork: ProjectileMotion = previous ?? {
      grant: animationFreeze({}) as AuthorityOriginalProjectileMotion,
      projectile: p,
      changed: false,
      presentationChanged: false,
      destroyed: false,
    }
  if (!previous) npcAppend(w.projectileMotions, moveWork)
  check(!moveWork.presentation, 'projectile presentation is already sealed')
  const grant = moveWork.grant
  w.activeProjectileMotion = moveWork
  const pose = () => readAuthorityProjectileMotionPose(scope.owner, _self, grant, draft)
  const combat = () => readAuthorityProjectileMotionCombat(scope.owner, _self, grant, draft)
  const baseWord = () =>
    captureAuthorityItemSpatialState(scope.actor, {
      map: scope.options.map,
      location: pose().location,
      offset: pose().offset,
      parent: null,
      inventory: pose().flags.includes('Inventory'),
      destroyed: pose().flags.includes('Destroyed'),
      off: pose().flags.includes('Off'),
      baseFlags: pose().flags,
    }).facts.baseFlags
  const currentKernelBox: { value: OriginalProjectileGoalContext | null } = { value: null },
    processingDepthBox = { value: 0 }
  const impactDiagnostic = (operation: string, c?: OriginalProjectileGoalContext) => {
    const impact = moveWork.impact
    return {
      id: p.common.subject,
      operation,
      state: c?.state ?? _self._p_projectileState(p, w),
      scratch: w.projectileFreed.has(p)
        ? w.plan.view().physicalScratch[p.common.slot]
        : w.plan.readScratch(p.common.key),
      ...(impact
        ? {
            impact: {
              flags: impact.context.flags,
              damageFlags: impact.context.damageFlags,
              totalDamage: impact.context.totalDamage,
              channels: [...impact.context.damage],
              ...(impact.damage ? { resources: impact.damage } : {}),
              ...(impact.effectRequest ? { effectRequest: impact.effectRequest } : {}),
            },
          }
        : {}),
    }
  }
  const unsupported = (operation: string, c?: OriginalProjectileGoalContext): never => {
    throw Object.assign(
      new Error('Original projectile flight: ' + operation + ' requires its defining Source owner'),
      { code: 'UNSUPPORTED_ORIGINAL_PROJECTILE_FLIGHT', projectileFlight: impactDiagnostic(operation, c) },
    )
  }
  const selected = (c: OriginalProjectileGoalContext, index: number) => {
    _self._p_projectileContext(w, p, draft, c)
    const low = c.state.data.knownWords[index],
      high = c.state.data.knownWords[index + 1]
    check(low !== undefined && high !== undefined, 'written projectile frame handle required')
    if (low === 0 && high === 0) return null
    const entity = animationApply(animationReferenceResolve, scope.options.references, [
      animationFreeze({ low, high }),
    ])?.entity as AuthorityEntity | undefined
    check(
      entity &&
        (entity === scope.actor ||
          entity === scope.options.player ||
          entity === scope.pair.actor ||
          entity === scope.options.target),
      'projectile handle has no admitted live Source actor',
    )
    return entity
  }
  const recover = (c: OriginalProjectileGoalContext) => {
    _self._p_projectileContext(w, p, draft, c)
    for (let i = 0; i < 5; i++) {
      const low = c.state.data.knownWords[2 + i * 2],
        high = c.state.data.knownWords[3 + i * 2],
        saved = p.notifications[i]
      check(
        low !== undefined &&
          high !== undefined &&
          saved &&
          saved.currentHandle.low === low &&
          saved.currentHandle.high === high,
        'actual saved projectile notification changed',
      )
      const entity = selected(c, 2 + i * 2)
      const initialLow = p.data.knownWords[2 + i * 2],
        initialHigh = p.data.knownWords[3 + i * 2]
      check(low === initialLow && high === initialHigh, 'projectile continuation changed its retained operand')
      check(
        i === 0
          ? entity === scope.actor
          : i === 2
            ? entity === null
            : i === 4
              ? entity === scope.pair.actor
              : entity === scope.options.player || entity === scope.pair.actor || entity === scope.options.target,
        'actual projectile notification role changed',
      )
    }
    return 1
  }
  const activeContext = (): OriginalProjectileGoalContext =>
    currentKernelBox.value ?? { state: _self._p_projectileState(p, w), data: _self._p_projectileState(p, w).data }
  const recipient = () => {
    const target = selected(activeContext(), 4)
    check(
      target && (target === scope.options.player || target === scope.pair.actor || target === scope.options.target),
      'actual retained projectile recipient required',
    )
    return target
  }
  // Reuse the actual recipient identity returned by the opening context,
  // rather than introduce extra full Source reviews for each field read.
  // Existing operation/context and Reference checks still run in full.
  // The attacker already owns its partition; a critical self-hit must not
  // enroll it as the separately declared defending NPC.
  const inputRecipient = () => (scope.recipient === scope.pair.actor ? scope.options.player : scope.recipient)
  const weaponEntity = () => {
    const id = combat().weaponId
    if (id === null) return null
    const item = scope.options.ownership.itemView(id, draft)?.entity
    check(
      item && scope.options.manager.entities.get(item.id) === (item as unknown),
      'actual retained projectile weapon required',
    )
    return item
  }
  const itemSkill = (id: string | null) =>
    withAuthorityOriginalSourceAttackInputs(scope.pair.inputs, draft, s =>
      originalAttackWeaponSkill(
        {
          guard: body => draft.guard(body),
          intField: (selected, key) => {
            const item = weaponEntity()
            check(item && selected === item.sourcePath, 'actual projectile skill weapon required')
            return s.intField(item, key)
          },
        },
        id,
      ),
    )
  const notifyImpact = (sourceId: string | null, targetId: string | null, loudness: number, flags: 0 | 1): void => {
    _self._p_projectileContext(w, p, draft)
    const impactTarget = recipient()
    check(
      sourceId === scope.pair.actor.sourcePath &&
        targetId === impactTarget.sourcePath &&
        (loudness === 0 || loudness === 1 || loudness === 2),
      'actual retained Source impact notification required',
    )
    withAuthorityOriginalSourceAttackInputs(
      scope.pair.inputs,
      draft,
      read => {
        let facingResult: Readonly<{
          actorId: string
          requested: number
          status: OriginalQueuedTurnRequestResult['status']
          nativeReturn: number
          registered: boolean
          scheduled: boolean
        }> | null = null
        const threatTrace: {
          state: Readonly<{ mode: number; focus: string | null }> | null
          selectedMode: 1 | 2 | null
          packet: readonly number[] | null
          health: { id: string; current: number; maximum: number; rating: number }[]
          groups: { id: string; strength: number; level: number }[]
        } = { state: null, selectedMode: null, packet: null, health: [], groups: [] }
        const o = scope.options,
          social = o.social,
          links = new Map<
            AuthorityEntity,
            { cap: OriginalSocialPlanningLeader; open: boolean; retired: boolean; close: () => void }
          >(),
          known = new Map<string, AuthorityEntity>([
            [sourceId!, scope.pair.actor],
            [targetId!, impactTarget],
          ]),
          witnessRows = new Map<string, ReturnType<AuthorityRuntimeReferences['allocationRow']>>(),
          witnessTrace: OriginalNpcWitnessTrace = {
            nativeStatusChanges: [],
            threats: [],
            perception: [],
            witnessFields: [],
            protection: [],
          },
          entity = (id: string | null) => {
            _self._p_projectileContext(w, p, draft)
            check(
              id !== null && known.has(id),
              'impact notification requires its actual combatant or enumerated witness',
            )
            return known.get(id)!
          },
          link = (actor: AuthorityEntity) => {
            let row = links.get(actor)
            if (!row) {
              const cap = captureOriginalSocialCombatLinks(
                social,
                { map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine },
                draft,
                actor === o.player ? o.player.id : actor.sourcePath,
              )
              const retained = {
                cap,
                open: true,
                retired: false,
                close: () => {
                  if (retained.open) {
                    retained.open = false
                    disposeOriginalSocialPlanningLeader(social, cap)
                  }
                },
              }
              row = retained
              try {
                draft.enlist({
                  preflightApply: () => {
                    if (retained.retired) return
                    check(retained.open, 'impact follower view expired')
                    readOriginalSocialCombatLinks(social, cap, draft)
                  },
                  apply() {},
                  rollback: retained.close,
                  publish: retained.close,
                  discard: retained.close,
                })
                links.set(actor, row)
              } catch (error) {
                retained.close()
                throw error
              }
            }
            return row.cap
          },
          ids = (id: string | null) => readOriginalSocialCombatLinks(social, link(entity(id)), draft),
          withSocialChange = (write: () => void) => {
            _self._p_projectileContext(w, p, draft)
            check(
              w.activeProjectileMotion === moveWork && w.phase === 'preparing',
              'actual NPC impact Social transition required',
            )
            const previous: { actor: AuthorityEntity; links: ReturnType<typeof readOriginalSocialCombatLinks> }[] = []
            for (const [member, row] of links) {
              npcAppend(previous, { actor: member, links: readOriginalSocialCombatLinks(social, row.cap, draft) })
              row.retired = true
              row.close()
            }
            links.clear()
            write()
            for (const old of previous) {
              const fresh = readOriginalSocialCombatLinks(social, link(old.actor), draft)
              check(
                JSON.stringify(fresh) === JSON.stringify(old.links),
                'NPC flag write changed captured party links',
              )
            }
          },
          stageFlags = (
            id: string | null,
            value: number,
            operation: 'clear-override' | 'combat-mode' = 'clear-override',
          ) => {
            const actor = entity(id),
              before = readOriginalSocialCombatNpcFlags(social, link(actor), draft).npcFlags
            check(
              actor === impactTarget &&
                actor === o.target &&
                read.intField(actor, 0x14f) === 16 &&
                Number.isInteger(value) &&
                (operation === 'clear-override'
                  ? value === (before & 0xfffff7ff) >>> 0
                  : _self._p_npcModeInvocation?.work === w &&
                    _self._p_npcModeInvocation.actor === actor &&
                    [
                      (before | 0x40000041) >>> 0,
                      (before & 0xefffffff) >>> 0,
                      (before & 0xfffffffe) >>> 0,
                      ((before & 0xfffffffe) | 0x1000000) >>> 0,
                    ].includes(value)),
              'actual ordered NPC flag operand required',
            )
            check(!_self._p_npcImpactFlagClaim, 'NPC flag invocation is nonreentrant')
            const claim = { social, actor, draft, before, after: value, operation }
            _self._p_npcImpactFlagClaim = claim
            try {
              const write = () => stageOriginalSocialNpcImpactFlags(social, _self, actor, draft)
              if (value !== before) (moveWork.withSocialChange ?? withSocialChange)(write)
              else write()
            } finally {
              if (_self._p_npcImpactFlagClaim === claim) _self._p_npcImpactFlagClaim = null
            }
          },
          field = (id: string | null, key: number) => read.intField(entity(id), key),
          missing = (operation: string): never => {
            try {
              return unsupported('4A9650 ' + operation, activeContext())
            } catch (error) {
              if (error instanceof Error) {
                if (facingResult)
                  Object.defineProperty(error, 'npcImpactFacing', { value: facingResult, enumerable: true })
                Object.defineProperty(error, 'npcImpactMemory', { value: w.npcMemoryAfter, enumerable: true })
                Object.defineProperty(error, 'npcReactions', { value: w.npcReactionAfter, enumerable: true })
                Object.defineProperty(error, 'npcImpactWitnesses', {
                  value: animationFreeze(witnessTrace),
                  enumerable: true,
                })
                Object.defineProperty(error, 'npcThreatReaction', {
                  value: animationFreeze({
                    ...threatTrace,
                    health: animationFreeze([...threatTrace.health]),
                    groups: animationFreeze([...threatTrace.groups]),
                  }),
                  enumerable: true,
                })
              }
              throw error
            }
          },
          memoryActor = (id: string | null) => {
            _self._p_projectileContext(w, p, draft)
            const actor = entity(id)
            check(
              id === actor.sourcePath && read.intField(actor, 0x14f) === 16,
              'actual Source NPC memory owner required',
            )
            return readOriginalNpcImpactMemoryActor(w.npcMemoryAfter, actor.sourcePath)
          },
          changeMemory = (next: OriginalNpcImpactMemory) => {
            _self._p_projectileContext(w, p, draft)
            check(_self._p_npcImpactMemory === w.npcMemoryBefore, 'NPC impact memory prefix changed')
            w.npcMemoryAfter = next
          },
          pcGoals = () => {
            _self._p_projectileContext(w, p, draft)
            return _self._p_pcGoalSlots(w, draft)
          },
          policy = () => {
            check(
              _self._p_impactPcPolicy.profile === 'authoritative-client-commanded-pc-combat-v1' && o.realtime === true,
              'actual headless PC combat policy required',
            )
            return _self._p_impactPcPolicy
          }
        const witnessServices = _self._p_nativeWitnessServices(w, draft, {
          source: scope.pair.actor,
          target: impactTarget,
          read,
          validate: () => {
            _self._p_projectileContext(w, p, draft)
            check(w.activeProjectileMotion === moveWork, 'actual active projectile witness owner required')
          },
          rows: witnessRows,
          entity,
          field,
          location: who => read.location(who),
          resources: who => read.resources(who),
          links: id => {
            const row = ids(id),
              canonical = (value: string | null) => (value === o.player.id ? o.player.sourcePath : value)
            return {
              ...row,
              leaderId: canonical(row.leaderId),
              pcLeaderId: canonical(row.pcLeaderId),
              followerIds: row.followerIds.map(value => canonical(value)!),
            }
          },
          npcFlags: id => readOriginalSocialCombatNpcFlags(social, link(entity(id)), draft).npcFlags,
          critterFlags2: id => readOriginalSocialCombatNpcFlags(social, link(entity(id)), draft).critterFlags2,
          withSocialChange: write => (moveWork.withSocialChange ?? withSocialChange)(write),
          unavailable: name => () => missing(name),
          trace: witnessTrace,
        })
        const host: OriginalImpactNotificationHost = {
          guard: body => draft.guard(body),
          intField: field,
          setNpcFlags: stageFlags,
          isDead: id => originalCritterIsDead(read.resources(entity(id)).hitPoints),
          isSleeping: id =>
            originalCritterIsSleeping(entity(id), {
              guard: body => draft.guard(body),
              objectType: a => read.intField(a, 0x14f),
              critterFlags: a => read.intField(a, 0xda),
            }),
          wake: () => missing('4AD0B0 unconscious actor wake'),
          multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
          leader: id => {
            const a = entity(id)
            if (read.intField(a, 0x14f) !== 16) return null
            const leader = ids(id).leaderId
            return leader === o.player.id ? o.player.sourcePath : leader
          },
          pcLeader: id => {
            const a = entity(id)
            if (read.intField(a, 0x14f) !== 16) return null
            const leader = ids(id).pcLeaderId
            return leader === o.player.id ? o.player.sourcePath : leader
          },
          isResting: id => (field(id, 0xda) & 1) !== 0,
          stopPartyResting: () => missing('45EE30 resting-party writer'),
          followers: id => ids(id).followerIds,
          notifyFollower: () => missing('4A9C00 follower relationship writer'),
          notifyNpcFromObject: () => missing('4AABE0 noncritter attacker'),
          notifyNpcTarget: (target, source, sourceType, quiet) => {
            check(sourceType === 15 || sourceType === 16, 'actual critter attacker type required')
            const canAct = (id: string | null) =>
                originalCritterCanAct(entity(id), {
                  guard: body => draft.guard(body),
                  objectFlags: a => read.intField(a!, 0x13),
                  objectType: a => read.intField(a, 0x14f),
                  critterFlags: a => read.intField(a, 0xda),
                  spellFlags: a => read.intField(a, 0x14),
                  currentHp: a => read.resources(a).hitPoints,
                  currentFatigue: a => read.resources(a).fatiguePoints,
                }) !== 0,
              tail: OriginalNpcImpactReactionHost = {
                guard: body => draft.guard(body),
                direction: (a, b) => originalSpellRotationBetween(read.location(entity(a)), read.location(entity(b))),
                requestFacing: (id, requested) => {
                  const actor = entity(id)
                  check(actor === impactTarget && actor === o.target, 'actual NPC impact facing target required')
                  const enrollment = _self._p_actorRotationEnrollments.get(actor.sourcePath)
                  if (enrollment) {
                    const owner = _self._p_actorAnimation
                    check(
                      enrollment.kind === 'native-impact' &&
                        enrollment.actor === actor &&
                        owner &&
                        !_self._p_npcImpactFacing,
                      'actual nonreentrant Native defender turn enrollment required',
                    )
                    _self._p_projectileContext(w, p, draft)
                    const facing = { owner, actor, draft, read, work: w, projectile: p }
                    _self._p_npcImpactFacing = facing
                    try {
                      const result = owner.requestTurn(id, requested, draft)
                      facingResult = animationFreeze({
                        actorId: actor.sourcePath,
                        requested,
                        status: result.status,
                        nativeReturn: result.nativeReturn,
                        registered: result.registered,
                        scheduled: result.scheduled,
                      })
                      return result.nativeReturn
                    } finally {
                      _self._p_npcImpactFacing = null
                    }
                  }
                  return requestOriginalQueuedTurn(id, requested, w.plan.view().clockNative, {
                    guard: body => draft.guard(body),
                    rotation: () => (read.intField(actor, 1) >>> 11) & 7,
                    admitTurn: () => Number(canAct(id)),
                    combatMode: () => {
                      _self._p_projectileContext(w, p, draft)
                      check(
                        _self._p_attackActionAccounting.active === false,
                        'actual realtime native action gate required',
                      )
                      return 0
                    },
                    isActiveActor: () => missing('4B6D80 active NPC turn actor'),
                    hasHeader8ZeroGoal: () => {
                      _self._p_projectileContext(w, p, draft)
                      const cells = w.plan.cells()
                      for (let i = 0; i < cells.length; i++)
                        if (cells[i]!.subject === actor.sourcePath) missing('423300 NPC facing common-goal payload')
                      return 0
                    },
                    interruptPriority: () => missing('44D4E0 NPC facing goal53 allocation/priority owner'),
                    acquireTurnSlot: () => missing('44CCB0 NPC facing goal53 slot owner'),
                    goalAdded: () => missing('44D520 NPC facing registration'),
                    scheduleTurn: () => missing('45B800 NPC facing event'),
                  }).nativeReturn
                },
                leader: host.leader,
                areAllies: (first, second) =>
                  originalNpcActorsAreAllied(
                    {
                      guard: body => draft.guard(body),
                      objectType: id => field(id, 0x14f),
                      leader: host.leader,
                      pcLeader: host.pcLeader,
                      faction: id => (field(id, 0x14f) === 16 ? field(id, 0x124) : 0),
                      pcHasFaction: () => missing('4C21E0 PC faction membership'),
                    },
                    first,
                    second,
                  ),
                setLastAttacker: (id, source) => {
                  memoryActor(id)
                  const attacker = entity(source)
                  read.intField(attacker, 0x14f)
                  changeMemory(writeOriginalNpcLastAttacker(w.npcMemoryAfter, id!, attacker.sourcePath))
                },
                rememberHostileGroup: (observer, subject) => {
                  const hostility: OriginalNpcHostilityHost = {
                    guard: body => draft.guard(body),
                    objectType: id => field(id, 0x14f),
                    pcLeader: host.pcLeader,
                    groupMembers: anchor => {
                      check(field(anchor, 0x14f) === 16, '4413E0 PC group requires its defining ordered party owner')
                      return animationFreeze([entity(anchor).sourcePath])
                    },
                    hostileEntries: id => memoryActor(id).hostileIds,
                    appendHostile: (id, index, other) => {
                      memoryActor(id)
                      const member = entity(other)
                      read.intField(member, 0x14f)
                      changeMemory(appendOriginalNpcHostility(w.npcMemoryAfter, id!, index, member.sourcePath))
                    },
                    refreshTurnBasedActor: id => {
                      memoryActor(id)
                      check(
                        _self._p_attackActionAccounting.active === false,
                        '4B80E0 turn-based refresh requires its defining combat owner',
                      )
                    },
                  }
                  rememberOriginalNpcHostileGroup(hostility, observer, subject)
                },
                reactionPacket: () => missing('4AAA60 NPC impact reaction packet'),
                reaction: () => missing('4C0CE0 NPC impact reaction'),
                adjustReaction: () => missing('4C0DE0 NPC impact reaction writer'),
                leaderInjuryResponse: () => missing('4AD950 NPC leader injury'),
                hasFollowers: () => missing('45DFC0 NPC follower response'),
                random: () => missing('NPC impact RNG'),
                canAct,
                speechCallbackEnabled: () => missing('5F8488 NPC impact speech callback'),
                speakLeaderInjury: () => missing('413DF0 NPC leader injury speech'),
                speakJilted: () => missing('413A90 NPC jilt speech'),
                npcFlags: id => readOriginalSocialCombatNpcFlags(social, link(entity(id)), draft).npcFlags,
                setNpcFlags: () => missing('NPC jilt flag writer'),
                reactToThreat: (id, incoming) => {
                  const health = (who: string | null) => {
                      const actor = entity(who),
                        r = read.resources(actor),
                        rating = originalNpcHpPercentage(r.hitPoints, r.maxHitPoints)
                      npcAppend(
                        threatTrace.health,
                        animationFreeze({
                          id: actor.sourcePath,
                          current: r.hitPoints,
                          maximum: r.maxHitPoints,
                          rating,
                        }),
                      )
                      return rating
                    },
                    group = (who: string | null) => {
                      const result = readOriginalNpcGroupStrength(
                        {
                          guard: body => draft.guard(body),
                          objectType: actor => field(actor, 0x14f),
                          leader: host.leader,
                          effectiveLevel: actor =>
                            readAuthorityResourceSourceNpcLevel(o.resources, entity(actor), draft),
                          leaderGroup: () => missing('4AE0A0 ordered leader-group statistics'),
                        },
                        who,
                      )
                      npcAppend(threatTrace.groups, animationFreeze({ id: entity(who).sourcePath, ...result }))
                      return result
                    }
                  const reaction: OriginalNpcThreatReactionHost = {
                    guard: body => draft.guard(body),
                    isDead: who => originalCritterIsDead(read.resources(entity(who)).hitPoints),
                    currentState: who => {
                      const state = readOriginalNpcThreatState(
                        {
                          guard: body => draft.guard(body),
                          intField: field,
                          objectField: (actor, key) => {
                            // Read the same draft's Native-owned focus. Initial
                            // values retain the actual Source reference; combat
                            // transitions stage their stable object IDs here.
                            const member = entity(actor)
                            field(actor, 0x14f)
                            const state = readOriginalNpcReactionActor(w.npcReactionAfter, member.sourcePath),
                              focus = key === 0xe6 ? state.fleeingFromId : state.combatFocusId
                            if (focus !== null) entity(focus)
                            _self._p_projectileContext(w, p, draft)
                            return focus
                          },
                        },
                        who,
                      )
                      threatTrace.state = state
                      return state
                    },
                    preferredTarget: () => missing('4AB0B0 current-focus target selection'),
                    focusOutOfRange: () => missing('4AB030 current-focus pursuit'),
                    canAct,
                    speakSurrenderResponse: () => missing('413EA0 surrender speech'),
                    requestSurrenderResponse: () => missing('434980 surrender goal25'),
                    selectThreatResponse: (actor, other) => {
                      const flee = shouldOriginalNpcFlee(
                        {
                          guard: body => draft.guard(body),
                          critterFlags: who => field(who, 0xda),
                          spellFlags: who => field(who, 0x14),
                          packet: who => {
                            const index = field(who, 0x11a),
                              row = o.catalog.aiPackets.rows.find(row => row.id === index)
                            check(
                              row &&
                                row.values.length === 17 &&
                                row.values.every(
                                  value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
                                ),
                              'actual original17-word AI packet required',
                            )
                            threatTrace.packet = row.values
                            return animationFreeze({
                              ownHealthThreshold: row.values[0]!,
                              groupStrengthDifference: row.values[1]!,
                              groupLevelDifference: row.values[2]!,
                              targetHealthThreshold: row.values[3]!,
                            })
                          },
                          healthRating: health,
                          groupStrength: group,
                        },
                        actor,
                        other,
                      )
                      threatTrace.selectedMode = flee ? 2 : 1
                      const actual = entity(actor),
                        triggerer = entity(other)
                      check(
                        actual === o.target && !_self._p_npcModeInvocation,
                        'actual nonreentrant defender combat transition required',
                      )
                      const invocation = {
                        work: w,
                        projectile: p,
                        actor: actual,
                        source: triggerer,
                        draft,
                        slot: null as 13 | 14 | null,
                      }
                      _self._p_npcModeInvocation = invocation
                      const review = () => {
                        check(
                          _self._p_npcModeInvocation === invocation && _self._p_npcReactions === w.npcReactionBefore,
                          'NPC reaction invocation changed',
                        )
                        _self._p_projectileContext(w, p, draft)
                        return readOriginalNpcReactionActor(w.npcReactionAfter, actual.sourcePath)
                      }
                      const modeHost: OriginalNpcCombatModeHost = {
                        guard: body => draft.guard(body),
                        multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
                        intField: field,
                        setIntField: (who, key, value) => {
                          check(entity(who) === actual, 'actual reaction flag target required')
                          const before = review()
                          if (key === 0x118) stageFlags(who, value, 'combat-mode')
                          else {
                            check(
                              ((before.critterFlags ^ value) & ~0x4010) === 0 && (value & 0x4010) !== 0x4010,
                              'original flee/surrender flag write required',
                            )
                            w.npcReactionAfter = updateOriginalNpcReactionActor(
                              w.npcReactionAfter,
                              actual.sourcePath,
                              { critterFlags: value },
                            )
                          }
                          review()
                        },
                        setObjectField: (who, key, value) => {
                          check(
                            entity(who) === actual && value === triggerer.sourcePath,
                            'actual reaction focus pair required',
                          )
                          review()
                          w.npcReactionAfter = updateOriginalNpcReactionActor(
                            w.npcReactionAfter,
                            actual.sourcePath,
                            key === 0xe6 ? { fleeingFromId: value } : { combatFocusId: value },
                          )
                          review()
                        },
                        leader: host.leader,
                        leaderHasTrait: () => missing('4B0EE0 leader trait7'),
                        combatAiEnabled: () => {
                          review()
                          check(
                            o.realtime === true && _self._p_sourceAttack?.native === scope.pair.native,
                            'actual enabled authoritative Native combat profile required',
                          )
                          return true
                        },
                        speechCallbackEnabled: () => false,
                        canAct,
                        surrenderSpeech: () => missing('413EA0 surrender callback'),
                        stopCombat: () => missing('4B3F20 combat exit'),
                        combatScript: (who, from, event) => {
                          check(
                            entity(who) === actual && entity(from) === triggerer && invocation.slot === null,
                            'actual ordered combat script required',
                          )
                          review()
                          invocation.slot = event
                          try {
                            invokeAuthorityNpcCombatEvent(o.scripts, _self, draft)
                          } finally {
                            invocation.slot = null
                          }
                          review()
                        },
                        actorSound: () => missing('4F0ED0 combat sound output'),
                        reaction: () => missing('4C0CE0 PC reaction'),
                        hostilityThreshold: () => missing('4AAA60 PC hostility threshold'),
                        adjustReaction: () => missing('4C0DE0 PC reaction writer'),
                      }
                      try {
                        changeOriginalNpcCombatMode(modeHost, actor, threatTrace.selectedMode, other, false)
                      } finally {
                        _self._p_npcModeInvocation = null
                      }
                    },
                    addTurnBasedActor: who => {
                      memoryActor(who)
                      check(
                        _self._p_attackActionAccounting.active === false,
                        '4B7E00 turn-based actor insertion requires its defining combat owner',
                      )
                    },
                  }
                  reactOriginalNpcToThreat(reaction, id, incoming)
                },
              }
            notifyOriginalNpcImpactTarget(tail, target, source, sourceType, quiet)
          },
          notifyPcCallback: id => {
            check(
              entity(id) === o.player && policy().damageCallback === null,
              'actual absent headless PC damage callback required',
            )
          },
          isCombatMode: id => readOriginalCombatMode(id, { guard: body => draft.guard(body), intField: field }) !== 0,
          enterCombat: id => {
            check(entity(id) === o.player, 'actual impacted PC combat entrant required')
            _self._p_unconsciousPcImpactCombatEntry(w, draft, () => {
              _self._p_projectileContext(w, p, draft)
            })
          },
          localTurnActorEnabled: () => policy().localTurnActorEnabled,
          stageLocalTurnActor: () => missing('4B6E70 local turn actor'),
          hasHeader8ZeroGoal: id => {
            check(entity(id) === o.player, 'actual PC animation query required')
            const q = pcGoals()
            return findOriginalActorHeader8ZeroGoal(q.slots, q.handle, q.headers) !== null
          },
          isFirstGoalRootIdle: id => {
            check(entity(id) === o.player, 'actual PC idle root query required')
            const q = pcGoals(),
              first = findOriginalActorGoalSlot(q.slots, q.handle)
            check(first, 'actual first PC goal required')
            return (
              first.goalDepth === 0 &&
              first.rootGoal < 3 &&
              originalCurrentAidAnimation(read.intField(o.player, 1) >>> 0) === 0
            )
          },
          autoAttack: id => {
            check(entity(id) === o.player, 'actual PC input policy required')
            return policy().autoAttack
          },
          hasGoal19: () => missing('44E830 PC auto-attack goal'),
          startAutoAttack: () => missing('434AE0 autonomous PC attack'),
          distance: (first, second) => {
            const a = read.location(entity(first)),
              b = read.location(entity(second))
            return Math.max(Math.abs(a.low - b.low), Math.abs(a.high - b.high))
          },
          nearbyNpcs: (center, radius) => {
            const actor = entity(center),
              at = read.location(actor),
              before = animationApply(impactGroundRevision, scope.services.ground, []) as number,
              refs = animationApply(impactReferenceRevision, o.references, []) as object,
              result: string[] = []
            //440B40 visits raw LOCATION high-axis rows, then low-axis columns,
            // then each native loaded-tile chain. Preserve duplicate witnesses.
            for (let high = at.high - radius; high <= at.high + radius; high++)
              for (let low = at.low - radius; low <= at.low + radius; low++) {
                const rows = animationApply(impactGroundQuery, scope.services.ground, [
                  { mapId: o.map.id!, location: [high, low] },
                  0x10000,
                  3,
                ]) as ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>
                for (let i = 0; i < rows.length; i++) {
                  const row = rows[i]!,
                    member = animationApply(impactReferenceRow, o.references, [row.handle]) as ReturnType<
                      AuthorityRuntimeReferences['allocationRow']
                    >
                  check(
                    member && member.actor && member.row.active && member.row.key === row.key,
                    'impact alarm Source allocation changed',
                  )
                  check(member.actor.base.type === 'Npc', 'actual enumerated NPC type required')
                  const id = member.actor.sourcePath,
                    previous = known.get(id)
                  check(!previous || previous === member.actor, 'impact witness Source identity alias changed')
                  known.set(id, member.actor)
                  witnessRows.set(id, member)
                  npcAppend(result, id)
                }
              }
            const current = () => {
              check(
                animationApply(impactGroundRevision, scope.services.ground, []) === before &&
                  animationApply(impactReferenceRevision, o.references, []) === refs,
                'impact alarm query generation changed',
              )
            }
            current()
            draft.enlist({ preflightApply: current, apply() {}, rollback() {} })
            return animationFreeze(result)
          },
          notifyNearbyNpc: (id, attacker, target, volume) => {
            notifyOriginalNpcWitnessAlarm(
              {
                guard: body => draft.guard(body),
                npcFlags: who => readOriginalSocialCombatNpcFlags(social, link(entity(who)), draft).npcFlags,
                leader: who => {
                  witnessServices.field(who, 0x14f)
                  const leader = ids(who).leaderId
                  return leader === o.player.id ? o.player.sourcePath : leader
                },
                isSleeping: who =>
                  originalCritterIsSleeping(entity(who), {
                    guard: body => draft.guard(body),
                    objectType: actor => witnessServices.field(actor.sourcePath, 0x14f),
                    critterFlags: actor => witnessServices.field(actor.sourcePath, 0xda),
                  }),
                wake: () => missing('4A9F10 witness wake'),
                protection: witnessServices.protection,
                query4AF260: (who, subject) => witnessServices.perception(who, subject, 'sight', volume),
                query4AF470: (who, subject, loudness) =>
                  witnessServices.perception(who, subject, 'hearing', loudness),
                reactToThreat: (who, from) => witnessServices.threat(who, from),
                socialClass: who => witnessServices.field(who, 0x128),
                critterFlags: who => witnessServices.field(who, 0xda),
                currentState: witnessServices.currentState,
                notifyFromObject: witnessServices.notifyFromObject,
              },
              id,
              attacker,
              target,
              volume,
            )
          },
        }
        _self._p_projectileContext(w, p, draft)
        const priorFlagWrite = moveWork.withSocialChange
        moveWork.withSocialChange = write =>
          priorFlagWrite ? priorFlagWrite(() => withSocialChange(write)) : withSocialChange(write)
        notifyOriginalCombatImpact(host, sourceId, targetId, loudness, flags)
      },
      inputRecipient(),
    )
  }
  const retire = (
    attacker: string | null,
    originalTarget: string | null,
    impact: OriginalCombatContext | null,
    allowReturn: boolean,
  ) => {
    const lifecycle: OriginalProjectileRetirementHost = {
      guard: body => draft.guard(body),
      multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
      projectileFlags: id => {
        check(id === p.common.subject, 'actual retiring projectile required')
        return combat().flags
      },
      projectileWeapon: id => {
        check(id === p.common.subject, 'actual retiring projectile required')
        return combat().weaponId
      },
      location: id => refs.motion!(activeContext()).location(id),
      setProjectileFlags: (id, value) => {
        check(id === p.common.subject, 'actual returning projectile required')
        stageAuthorityProjectileMotionCombat(scope.owner, _self, grant, draft, 'flagsCombat', value)
        moveWork.changed = true
      },
      destroyProjectile: id => {
        check(id === p.common.subject, 'actual destroyed projectile required')
        destroy()
      },
      weaponLoudness: id => {
        const item = weaponEntity()
        if (id === null) return 1
        check(item && item.sourcePath === id, 'actual impact loudness weapon required')
        return withAuthorityOriginalSourceAttackInputs(scope.pair.inputs, draft, s => {
          if (s.intField(item, 0x14f) !== 5) return 1
          const flags = s.intField(item, 0x70)
          return flags & 1 ? 2 : flags & 2 ? 0 : 1
        })
      },
      notifyImpact,
      moveDroppedWeapon: () => unsupported('4EDF20 thrown weapon drop'),
      clearObjectFlags: () => unsupported('4EFEE0 returned weapon flags'),
      critterFlags2: () => unsupported('returning weapon critter flags'),
      setCritterFlags2: () => unsupported('returning weapon critter write'),
      redirectReturn: () => unsupported('435A00 projectile return'),
      notifyReturnedWeapon: () => unsupported('4A9AD0 returned weapon notification'),
    }
    retireOriginalCombatProjectile(lifecycle, p.common.subject, attacker, originalTarget, impact, allowReturn)
  }
  const step = (input: OriginalProjectileGoalState) => {
    let result = stepOriginalProjectileGoalRun(input, w.plan.view().clockNative, 'current', refs.host!)
    if (result.state.process?.phase === 'post-interrupt' && !result.state.active)
      result = stepOriginalProjectileGoalRun(result.state, w.plan.view().clockNative, 'current', refs.host!)
    w.projectileStatesAfter = npcChanged(w.projectileStatesAfter, p, result.state)
    return result
  }
  const destroy = () =>
    destroyOriginalProjectile({
      guard: body => draft.guard(body),
      editorMode: () => {
        _self._p_projectileContext(w, p, draft)
        check(_self._p_attackProcessingGate.value === 0, 'actual headless destruction profile required')
        return false
      },
      objectFlags: baseWord,
      objectType: () => {
        _self._p_projectileContext(w, p, draft)
        return scope.ground.facts.type
      },
      destroyHook: () => {
        assertAuthorityProjectileDestructionProfile(scope.owner, _self, grant, draft)
        const binding = draft.attachmentBinding(p.common.subject + '#2')
        return (
          !binding ||
          draft.invoke({
            scriptId: binding.scriptId,
            attachmentId: binding.id,
            attachmentPoint: 2,
            triggererId: p.common.subject,
            attacheeId: p.common.subject,
            extraId: null,
            playerId: scope.options.player.id,
          })
        )
      },
      processingAllowed: () => {
        check(
          _self._p_attackRangedEnvironment.profile === 'authoritative-server-no-legacy-peer-runtime-v1' &&
            _self._p_attackRangedEnvironment.multiplayerFlags === 0,
          'actual no-legacy-peer destruction world required',
        )
        return true
      },
      multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
      notifyRemoteDestruction: () => unsupported('4ED9E0 legacy-peer object destruction'),
      enterProcessing: () => {
        processingDepthBox.value++
      },
      redrawBeforeDestruction: () => {
        _self._p_projectileContext(
          w,
          p,
          draft,
        ) /* Pixel rectangles belong to clients; no native viewport is allocated on this server. */
      },
      cancelAnimations: () => {
        //D2F0/D340 exclude slots already marked2. A nested43CCA0 reached
        //through42CAC0 therefore does not recursively interrupt the same root.
        if (currentKernelBox.value) {
          if ((currentKernelBox.value.state.flags & 2) === 0)
            currentKernelBox.value.state.flags = (currentKernelBox.value.state.flags | 0x8002) >>> 0
          return 1
        }
        let state = interruptOriginalProjectileGoalRun(
          _self._p_projectileState(p, w),
          w.plan.view().clockNative,
          w.plan.view().inFlight !== null,
        )
        for (let i = 0; i < 8 && state.process; i++) {
          w.projectileStatesAfter = npcChanged(w.projectileStatesAfter, p, state)
          state = step(state).state
        }
        check(!state.active && !state.process, 'projectile external interruption did not finish')
        return 1
      },
      stopSpells: () => {
        assertAuthorityProjectileDestructionProfile(scope.owner, _self, grant, draft)
        const { options: o, owned } = _self._p_scope()
        check(_self._p_casting, 'actual projectile casting owner required')
        assertAuthoritySourceCastingActorGoalsExcluded(
          _self._p_casting,
          owned.backend,
          {
            manager: o.manager,
            map: o.map,
            player: o.player,
            scripts: o.scripts,
            references: o.references,
            resources: o.resources,
          },
          scope.actor,
        )
        assertAuthoritySourceActorEffectTargetsExcluded(
          owned.pool,
          o.map,
          {
            profile: 'selected-source-salve-current-words-v1',
            maps: o.maps,
            currentAid: owned.aid,
            resources: o.resources,
            scripts: o.scripts,
            lights: o.overlayLights,
          },
          scope.actor,
        )
      },
      notifyDestroyed: () => {
        const d = Object.getOwnPropertyDescriptor(scope.options, 'objectDestroyed')
        if (!d) return
        check(
          Object.hasOwn(d, 'value') &&
            typeof d.value === 'function' &&
            !types.isProxy(d.value) &&
            !types.isAsyncFunction(d.value),
          'synchronous own game-module destruction callback required',
        )
        const value = animationApply(d.value, undefined, [p.common.subject, pose(), draft])
        _self._p_projectileContext(w, p, draft)
        return value
      },
      releasePresentation: () => {
        animationApply(projectileLightDestruction, scope.options.overlayLights, [
          _self,
          grant,
          scope.owner,
          scope.actor,
          draft,
        ])
        moveWork.changed = true
        moveWork.presentationChanged = true
      },
      setObjectFlags: flags => {
        check(flags === (baseWord() | 1) >>> 0, 'exact original Destroyed write required')
        stageAuthorityProjectileDestroyed(scope.owner, _self, grant, draft)
        moveWork.changed = true
        moveWork.presentationChanged = true
        moveWork.destroyed = true
      },
      leaveProcessing: () => {
        check(processingDepthBox.value > 0, 'projectile processing counter underflow')
        processingDepthBox.value--
      },
    })
  return { baseWord, combat, currentKernelBox, destroy, grant, impactDiagnostic, inputRecipient, itemSkill, moveWork, pose, previous, processingDepthBox, recipient, recover, retire, scope, selected, step, unsupported, weaponEntity }
}
export type ProjectileSetup = ReturnType<typeof createProjectileSetup>

export function createProjectileMotionLocals(
  _self: AuthorityOriginalSpellWorld,
  w: AnimationWork,
  p: CommittedProjectile,
  draft: ScriptTransactionDraft,
  setup: ProjectileSetup,
  c: OriginalProjectileGoalContext,
) {
  const { pose, scope, selected } = setup
  const current = () => _self._p_projectileContext(w, p, draft, c),
    words = () => c.state.data.knownWords,
    at = (index: number) => {
      const low = words()[index],
        high = words()[index + 1]
      check(low !== undefined && high !== undefined, 'written projectile LOCATION required')
      return animationFreeze({ low, high })
    },
    patch = (values: Record<number, number>) => {
      c.state.data = animationFreeze({ ...c.state.data, knownWords: animationFreeze({ ...words(), ...values }) })
    },
    geometry: OriginalSpellGeometryContext = animationFreeze({
      mode: 'isometric',
      origin: animationFreeze({ x: 0n, y: 0n }),
      limits: animationFreeze({
        x: BigInt(scope.options.map.height) * 64n,
        y: BigInt(scope.options.map.width) * 64n,
      }),
      zoom: 40,
    }),
    entity = (id: string | null) => {
      current()
      const candidates = [scope.actor, selected(c, 4), selected(c, 8), selected(c, 10)],
        found = candidates.find(e => e?.sourcePath === id)
      check(found, 'actual retained projectile object identity required')
      return found
    },
    location = (id: string | null) => {
      const e = entity(id)
      if (e === scope.actor) {
        const current = pose()
        return animationFreeze({ low: current.location[1], high: current.location[0] })
      }
      const h = animationApply(animationReferenceHandle, scope.options.references, [e])
      check(h, 'actual projectile operand Reference required')
      const row = animationApply(attackPresentationGroundRead, scope.services.ground, [h])
      check(row.executable && row.pose.mapId === scope.options.map.id, 'actual projectile operand Ground required')
      return animationFreeze({ low: row.pose.location[1], high: row.pose.location[0] })
    },
    source = (id: string) => check(entity(id) === scope.actor, 'actual projectile operation subject required')
  return { at, current, entity, geometry, location, patch, source, words }
}
export type ProjectileMotionLocals = ReturnType<typeof createProjectileMotionLocals>

export function _m__p_stepProjectile(_self: AuthorityOriginalSpellWorld, w: AnimationWork, p: CommittedProjectile, draft: ScriptTransactionDraft, externalDestroy = false) {
  _self._p_activeProjectile(p)
  const refs: { motion?: (c: OriginalProjectileGoalContext) => OriginalProjectileMoveHost; host?: OriginalProjectileGoalHost } = {}
  const setup = createProjectileSetup(_self, w, p, draft, externalDestroy, refs)
  const { baseWord, combat, currentKernelBox, destroy, grant, moveWork, pose, processingDepthBox, recover, retire, scope, selected, step, unsupported } = setup
  const motion = (c: OriginalProjectileGoalContext): OriginalProjectileMoveHost => {
    const ml = createProjectileMotionLocals(_self, w, p, draft, setup, c)
    const { at, current, geometry, location, patch, source, words } = ml
    return {
      guard: body => draft.guard(body),
      sourceId: () => p.common.subject,
      targetId: () => selected(c, 4)?.sourcePath ?? null,
      parentId: () => selected(c, 10)?.sourcePath ?? null,
      originalTargetId: () => selected(c, 8)?.sourcePath ?? null,
      goalLocation: () => at(12),
      setGoalLocation: v => patch({ 12: v.low, 13: v.high }),
      startLocation: () => at(14),
      setStartLocation: v => patch({ 14: v.low, 15: v.high }),
      setGoalAux88: v => patch({ 34: v }),
      weaponValue: () => {
        const v = words()[38]
        check(v !== undefined, 'actual weapon projectile speed word required')
        return v | 0
      },
      location,
      offset: id => {
        source(id)
        const row = pose()
        return animationFreeze({ x: row.offset[0], y: row.offset[1] })
      },
      currentAid: id => {
        source(id)
        return pose().art.aid
      },
      artInfo: aid => {
        const art = pose().art
        check(aid === art.aid, 'actual projectile ART header required')
        return animationFreeze({ status: 0, fps: art.fps })
      },
      reportArtFailure: () => unsupported('ART failure diagnostic', c),
      slotFlags: () => c.state.flags,
      setSlotFlags: v => {
        c.state.flags = v
      },
      setFrameIntervalMs: v => {
        const before = w.plan.readScratch(p.common.key)
        w.plan.stageProjectileScratch(p.common.key, { ...before, frameIntervalMs: v })
        c.state.frameIntervalMs = v
      },
      path: () => w.plan.readScratch(p.common.key).path,
      setPath: path => {
        const before = w.plan.readScratch(p.common.key)
        w.plan.stageProjectileScratch(p.common.key, { ...before, path })
      },
      makePath: (from, to, prior) => {
        const built = originalSpellStraightPath(from, to, geometry)
        check(built.length > 0, 'straight-path partial-write failure requires its complete Source byte owner')
        const bytes = [...prior]
        for (let i = 0; i < built.length; i++) bytes[i] = built[i]!
        return animationFreeze({ bytes: animationFreeze(bytes), count: built.length })
      },
      trajectoryDirection: (from, to) =>
        originalProjectileTrajectoryDirection(
          from,
          to,
          ORIGINAL_PROJECTILE_SERVER_NUMERICS.projection,
          ORIGINAL_PROJECTILE_SERVER_NUMERICS.precision,
        ),
      orientAid: (aid, direction) => orientOriginalProjectileArt(aid, direction).aid,
      setDefaultDelayMs: v => {
        check(v === 35, 'actual42F6A0 default delay required')
        w.projectileDelayAfter = v
      },
      nextArtFrame: aid => {
        const art = pose().art
        check(
          aid === art.aid && aid >>> 28 === 4 && art.framesPerRotation > 0 && art.framesPerRotation <= 32,
          'actual Scenery frame metadata required',
        )
        const next = ((aid >>> 14) & 31) + 1
        return ((aid & 0xfff83fff) | ((next >= art.framesPerRotation ? 0 : next) << 14)) >>> 0
      },
      installAid: (id, aid) => {
        source(id)
        stageAuthorityProjectileMotionArt(scope.owner, _self, grant, draft, aid)
        animationApply(attackPresentationInvalidate, scope.options.overlayLights, [scope.actor, draft])
        moveWork.changed = true
        moveWork.presentationChanged = true
      },
      locationXY: at => originalSpellLocationXY(at, geometry),
      locationAt: point => originalSpellLocationAt(point, geometry),
      locationInDirection: (at, d) => originalSpellLocationInDirection(at, d, geometry),
      distance: (a, b) => {
        const dx = Math.abs(a.low - b.low),
          dy = Math.abs(a.high - b.high)
        return BigInt(Math.max(dx, dy))
      },
      crossing: request => stepProjectileCrossing(_self, w, p, draft, c, setup, ml, request),
      baseFlags: id => {
        source(id)
        return baseWord()
      },
      move: (id, at, offset) => {
        source(id)
        check(
          (current().ground.facts.baseFlags & 0x200008) === 0,
          'projectile movement hooks require their defining owners',
        )
        stageAuthorityProjectileMotionPose(scope.owner, _self, grant, draft, [at.high, at.low], [offset.x, offset.y])
        animationApply(attackPositionInvalidate, scope.options.overlayLights, [scope.actor, draft])
        moveWork.changed = true
        moveWork.presentationChanged = true
      },
    }
  }
  const host: OriginalProjectileGoalHost = {
    guard: body => draft.guard(body),
    validateActor: id => {
      check(id === p.common.subject, 'actual projectile actor required')
      _self._p_projectileContext(w, p, draft)
    },
    validate: c => {
      _self._p_projectileContext(w, p, draft, c)
      currentKernelBox.value = c
    },
    recover,
    atGoalLocation: c => originalProjectileAtGoal(motion(c)),
    orientTowardTarget: c => orientOriginalProjectileTowardTarget(motion(c)),
    pathReady: () => Number((w.plan.readScratch(p.common.key).path.flags & 1) === 0),
    preparePath: c => prepareOriginalProjectilePath(motion(c)),
    beginMove: c => beginOriginalProjectileMove(motion(c)),
    updateMove: c => updateOriginalProjectileMove(motion(c)),
    cleanupRoot: c => {
      if (!combat().destroyed) retire(selected(c, 10)?.sourcePath ?? null, null, null, false)
      return 1
    },
    resetPathOnPop: c => {
      _self._p_projectileContext(w, p, draft, c)
      const scratch = w.plan.readScratch(p.common.key)
      w.plan.stageProjectileScratch(
        p.common.key,
        animationFreeze({ ...scratch, path: animationFreeze({ ...scratch.path, maximumSteps: 0 }) }),
      )
    },
    goalRemoved: c => {
      _self._p_projectileContext(w, p, draft, c)
      check(
        c.state.rootPresent,
        'actual goal36 root removal required',
      ) /* Active-goal contribution is derived from this retained root, which the kernel now pops. */
    },
    defaultDelayMs: () => {
      check(w.projectileDelayAfter !== null, 'actual written projectile default delay required')
      return w.projectileDelayAfter
    },
    rawInterruptMode: () => _self._p_attackProcessingGate.value,
    cancelAnimationEvents: () => {
      w.plan.cancelEvents(p.common.key)
    },
    freeSlot: () => {
      if (w.plan.view().inFlight) w.plan.finishEvent(p.common.key)
      w.plan.release(p.common.key)
      w.projectileFreed.add(p)
    },
    afterInterrupt: () => {
      check(scope.ground.facts.type === 4, '4B4320 projectile type guard required')
    },
    budgetInterrupt: c => unsupported('callback-budget interruption', c),
  }
  refs.motion = motion
  refs.host = host
  try {
    if (externalDestroy) {
      destroy()
      check(processingDepthBox.value === 0, 'projectile processing scope leaked')
      return { status: 'ended' as const, state: _self._p_projectileState(p, w), operation: 'external-destruction' }
    }
    const result = step(_self._p_projectileState(p, w))
    check(
      result.status === 'continued' || result.status === 'scheduled' || result.status === 'ended',
      'actual projectile event result required',
    )
    if (result.status === 'scheduled') {
      w.plan.schedule(p.common.key, result.state.dueNative)
      w.plan.finishEvent(p.common.key)
    }
    check(processingDepthBox.value === 0, 'projectile processing scope leaked')
    return result
  } finally {
    w.activeProjectileMotion = null
  }
}
