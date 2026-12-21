import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  admitOriginalNpcAi,
} from '../OriginalNpcAiEligibility'
import {
  readAuthorityResourceSourcePcCriticalHitChart,
} from '../AuthorityResources'
import {
  rollOriginalWeaponDamage,
} from '../../combat/OriginalRangedAttack'
import {
  originalSpellRotationBetween,
} from '../OriginalSpellGeometry'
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
  stageOriginalSocialNativeEquipmentFlags,
} from '../OriginalConversationState'
import {
  readAuthorityAmmoOwnerIdentity,
} from '../AuthorityAmmo'
import {
  validateBoundOriginalSourceAttackMotionArt,
} from '../OriginalSourceAttackMotionContent'
import {
  selectOriginalNpcTargetDecision,
  runOriginalNpcFleeDecision,
} from '../OriginalNpcTargetDecision'
import {
  dispatchOriginalNpcAction,
  runOriginalNpcFleeAction,
} from '../OriginalNpcActionDispatch'
import {
  originalAttackTargetAlive,
  originalAttackContinuation,
  originalAttackIsRanged,
  originalAttackFinish,
  originalAttackAutoRepeat,
  selectOriginalAttackAid,
} from '../../combat/OriginalAttackCallbacks'
import {
  canContinueOriginalAttack,
} from '../../combat/OriginalAttackContinuation'
import {
  tryOriginalNpcRecovery,
} from '../OriginalNpcRecovery'
import {
  findOriginalNpcRecoveryHealingItem,
  tryOriginalNpcRecoveryEmptySpellPool,
  readOriginalNpcRecoveryZeroPoison,
} from '../OriginalNpcRecoveryQueries'
import {
  readOriginalSpellActorState,
} from '../OriginalSpellActorState'
import {
  notifyOriginalCombatImpact,
  type OriginalImpactNotificationHost,
} from '../../combat/OriginalImpactNotification'
import {
  notifyOriginalNpcImpactTarget,
  rememberOriginalNpcHostileGroup,
  originalNpcActorsAreAllied,
  readOriginalNpcThreatState,
  type OriginalNpcHostilityHost,
} from '../../combat/OriginalNpcImpactReaction'
import {
  originalNpcHpPercentage,
} from '../OriginalNpcRecovery'
import {
  changeOriginalNpcCombatMode,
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
} from '../AuthorityScripts'
import {
  prepareOriginalImpactDamage,
} from '../../combat/OriginalDamagePreparation'
import {
  resolveOriginalCriticalHitEffects,
  resolveOriginalCriticalMiss,
  originalConstitutionSavingThrow,
  type OriginalCriticalEffectsHost,
} from '../../combat/OriginalCriticalEffects'
import {
  applyAuthorityNativeNpcSelfMeleeDamage,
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
  enterOriginalCombatMode,
  leaveOriginalCombatMode,
  originalItemCombatWeapon,
  withOriginalCombatShield,
  type OriginalCombatModeHost,
} from '../../combat/OriginalCombatMode'
import {
  requestOriginalFidget,
  ORIGINAL_FIDGET_GOAL_HEADER,
} from '../../combat/OriginalFidget'
import {
  originalCritterIsDead,
  originalCritterIsUnconscious,
  originalCritterIsSleeping,
  originalCritterCanAct,
  originalCritterHasInvertedVision,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  readOriginalSocialCurrentInterlocutor,
  captureOriginalSocialCombatLinks,
  readOriginalSocialCombatLinks,
  readOriginalSocialCombatNpcFlags,
  disposeOriginalSocialPlanningLeader,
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
  admitOriginalAttackRange,
  beginOriginalAttackAnimation,
  updateOriginalAttackAnimation,
  notifyOriginalAttackEquipment,
  initializeOriginalCombatContext,
  type OriginalAttackBeginHost,
  type OriginalAttackUpdateHost,
} from '../../combat/OriginalAttackAnimation'
import {
  originalAttackMoveFrameInterval,
} from '../../combat/OriginalAttackMoveTiming'
import {
  originalEffectiveCritterSpeed,
} from '../../../shared/character/OriginalCritterSpeed'
import {
  originalSourceNpcDexterity,
  originalSourceBackstabLevel,
  originalSourceCombatSkillFacts,
  originalNpcCombatSkillChance,
  readOriginalCombatSkillId,
} from '../../combat/OriginalSourceCombatSkill'
import {
  performOriginalCombatSkill,
  type OriginalCombatSkillHost,
  type OriginalCombatSkillContext,
} from '../../combat/OriginalCombatSkill'
import {
  processOriginalMeleeAttack,
} from '../../combat/OriginalMeleeAttack'
import {
  selectOriginalActorAnimation,
} from '../../combat/OriginalActorAnimationSelection'
import {
  originalCritterArmorClass,
  originalNpcArmorClassStat,
} from '../../combat/OriginalArmorClass'
import {
  refreshOriginalPointObjectColor,
  originalObjectBrightness24,
} from '../OriginalObjectColor'
import {
  readAuthorityResourceSourceEffectCount,
  readAuthorityResourceSourceSpecialFold,
  readAuthorityResourceSourceAptitudeTerms,
  readAuthorityResourceSourceNpcStrength,
  readAuthorityResourceSourceNpcPerception,
} from '../AuthorityResources'
import {
  evaluateOriginalSourceAptitude,
} from '../../combat/OriginalSourceAptitude'
import {
  lookupOriginalActorSound,
} from '../OriginalActorSound'
import {
  releaseOriginalAttackFromFrame,
} from '../../combat/OriginalAttackRelease'
import {
  resolveOriginalAttack,
  type OriginalAttackResolutionHost,
} from '../../combat/OriginalAttackResolution'
import {
  originalAttackReleaseSound,
} from '../../combat/OriginalAttackItem'
import {
  consumeOriginalAmmo,
} from '../../trade/OriginalAmmunition'
import {
  qualifiesOriginalBackstab,
} from '../../combat/OriginalAttackBackstab'
import {
  notifyOriginalNpcWitnessAlarm,
} from '../../combat/OriginalNpcWitnessAlarm'
import type {
  OriginalCombatContext,
} from '../../combat/OriginalCombatContext'
import {
  withAuthorityOriginalSourceAttackInputs,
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
  readOriginalRouteTerrainExterior,
  readOriginalRouteTerrainAptitudeAdjustment,
} from '../OriginalItemBirthTerrain'
import {
  originalWeaponDamageRange,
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
  originalAttackNextCritterFrame,
} from '../../combat/OriginalAttackMoveUpdate'
import {
  originalCurrentAidAnimation,
  originalCurrentAidAnimationChange,
  originalCurrentAidSize,
  withOriginalCritterAidRotation,
} from '../../../shared/entity/OriginalCurrentAid'
import {
  originalAttackFaceTarget,
} from '../../combat/OriginalAttackFaceTarget'
import {
  originalAttackCleanup,
} from '../../combat/OriginalAttackCleanup'
import {
  readOriginalNpcAttackLifecycle,
} from '../OriginalNpcAttackLifecycle'
import {
  stageAuthorityOriginalActorAttackOffset,
} from '../AuthorityOriginalActorAnimation'
import {
  applyAuthoritySourcePcNpcMeleeDamage,
} from '../AuthoritySourcePcScriptDamage'
import {
  readAuthorityOriginalPcArmorClass,
} from '../AuthorityOriginalPcArmorClass'
import {
  readAuthorityResourceSourceNpcDamageBonus,
} from '../AuthorityResources'
import {
  readInventoryOwnershipSourcePcDamageWearFingerprint,
} from '../InventoryOwnership'
import {
  originalUnarmedMaterialInjury,
} from '../../combat/OriginalWeaponDamage'
import {
  readBoundOriginalSourceAttackMotionClip,
} from '../OriginalSourceAttackMotionContent'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthoritySourceGroundOrder from '../AuthoritySourceGroundOrder'
import AuthorityOriginalAttackPayload, {
  readAuthorityOriginalAttackPayloadSlot,
  type AuthorityOriginalAttackCommonGoal,
} from '../AuthorityOriginalAttackPayload'
import AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'

import {
  stageAuthorityOriginalActorAttackFacing,
  stageAuthorityOriginalActorAttackSelection,
  stageAuthorityOriginalActorAttackBody,
} from '../AuthorityOriginalActorAnimation'
import {
  readAuthorityEditorDefenderPointLightInputs,
  traceAuthorityOriginalDefenderAttackRay,
} from '../AuthorityEditorSpellAdmissionWorld'
import {
  assertOriginalActorRotationWord,
} from '../OriginalActorArtContent'
import {
  isOriginalNpcCombatArtContent,
  readOriginalNpcCombatArtClip,
  validateOriginalNpcCombatArt,
} from '../OriginalNpcCombatArtContent'
import {
  requestOriginalQueuedTurn,
} from '../OriginalQueuedRun'
import {
  readOriginalActorGoalPriority,
  findOriginalActorCompatibleGoal,
  findOriginalActorHeader8ZeroGoal,
  type OriginalActorGoalHeader,
  type OriginalActorGoalSlot,
} from '../OriginalActorGoalSlots'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningField,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import {
  readOriginalAttackGoalTable,
  stepOriginalAttackGoalRun,
  readOriginalAttackReleaseScope,
  type OriginalAttackGoalHost,
  type OriginalAttackGoalContext,
  type OriginalAttackGoalId,
} from '../OriginalAttackGoalRun'
import {
  projectOriginalFlags,
} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import AuthorityEditorSpellAdmissionWorld from '../AuthorityEditorSpellAdmissionWorld'
import {
  readAuthorityResourceSourcePcConstitution,
  readAuthorityResourceActor,
  readAuthorityResourceSourceNpcArmorClass,
  readAuthorityResourceSourceNpcLevel,
  readAuthorityResourceSourceNpcResistanceSource,
  readAuthorityResourceSourceNpcConstitution,
  readAuthorityResourceSourceCombatSkillTerms,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
  ItemEntity,
  ActorEntity,
} from '../AuthorityTypes'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import {
  peekAuthorityOriginalCurrentAid,
} from '../AuthorityOriginalCurrentAid'
import {
  readAuthorityOriginalSourcePcDodge,
  performAuthorityOriginalSourcePcFate,
} from '../AuthorityOriginalSpellHealModifiers'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
const damageOverlayBind = AuthorityEyeCandyPool.prototype.bindNativeDamage,
  damageOverlayFore = AuthorityEyeCandyPool.prototype.nativeDamageForeWords,
  damageOverlayWrite = AuthorityEyeCandyPool.prototype.nativeDamageWriteFore,
  damageOverlayMetadata = AuthorityEyeCandyPool.prototype.nativeDamageMetadata,
  damageOverlayRestore = AuthorityEyeCandyPool.prototype.assertNativeDamageRestore,
  corpseOverlayBits = AuthorityEyeCandyPool.prototype.nativeActorOverlayBits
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
  animationApply,
  animationAssertDraft,
  animationFreeze,
  animationReferenceHandle,
  animationReferenceResolve,
  animationWeakSet,
  check,
  npcCaptureLive,
  type AnimationWork,
  type AuthorityOriginalDefenderRayScene,
  type NativeRecipientCombatWord,
  type NpcAttackCell,
  type NpcAttackExternalCleanup,
} from './support'
import {
  attackLightAmbientRead,
  attackNativeOwners,
  attackObjectColorRead,
  attackObjectColorStage,
  attackPointLightRead,
  attackWorldGoal,
  impactGroundQuery,
  impactGroundRevision,
  impactReferenceRevision,
  impactReferenceRow,
  nativeActorEquipmentRead,
  nativeAiAmmoAmount,
} from '../AuthorityOriginalSpellWorld'

import { stepNpcAttackRelease } from './step-npc-attack-release'

export function createNpcAttackSetup(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  row: NpcAttackCell,
  draft: ScriptTransactionDraft,
  external?: NpcAttackExternalCleanup,
) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    actor = row.pins[0]!.actor.deref(),
    target = row.pins[1]!.actor.deref()
  // Only this invocation can retire the selected cell and keep using the
  // actor captured before the original free. No callback/token escapes it.
  const retiredBox = { value: false }
  const live = () => {
    check(
      pair && actor && target && _self._p_animationWork === w && w.draft.deref() === draft && w.phase === 'preparing',
      'actual selected defender execution required',
    )
    if (external) {
      if (external.kind === 'critical') {
        const req = _self._p_npcCriticalRequest
        check(
          req &&
            req.token === external.token &&
            req.work === w &&
            req.draft === draft &&
            req.actor === actor &&
            req.read === external.read &&
            _self._p_pcStrikeDamage?.context === req.context,
          'actual NPC critical external attack cleanup required',
        )
      } else {
        const inv = _self._p_npcDefaultDeath
        check(
          inv &&
            inv.token === external.token &&
            inv.work === w &&
            inv.draft === draft &&
            inv.actor === actor &&
            _self._p_npcDamageApplicationInvocation?.read === external.read,
          'actual NPC death external attack cleanup required',
        )
      }
      external.validate()
    }
    if (retiredBox.value) {
      check(
        !w.npcAttacksAfter.includes(row) &&
          !w.plan.cells().some(cell => cell.key === row.common.key) &&
          (external ||
            (w.plan.view().inFlight === null && readOriginalNpcAttackLifecycle(row.state) === 'post-interrupt')),
        'actual same-invocation defender retirement required',
      )
      _self._p_assertNpcAttackOperands(row)
    } else {
      check(w.npcAttacksAfter.includes(row), 'actual retained defender execution required')
      _self._p_assertNpcAttackCell(row, w.plan.cells())
    }
    animationApply(animationAssertDraft, o.scripts.engine, [draft])
  }
  live()
  const selected = w.plan.view().inFlight
  if (external)
    check(
      (!selected || selected.slot !== row.common.slot) &&
        row.state.process?.origin === 'external' &&
        ['cancel-events', 'reverse-cleanup', 'finish'].includes(row.state.process.phase),
      'actual noncurrent defender death cleanup required',
    )
  else
    check(
      selected &&
        selected.slot === row.common.slot &&
        selected.generation === row.common.generation &&
        selected.allocationSerial === row.common.allocationSerial &&
        (row.state.process?.eventMs ?? row.state.dueNative) === selected.dueNative,
      'actual defender scheduler event required',
    )
  let context: OriginalAttackGoalContext | null = null,
    activeGoalsBox = { value: row.activeGoals }
  const missing =
      (name: string) =>
      (..._args: unknown[]): never => {
        live()
        throw Object.assign(new Error('Original defender attack: ' + name + ' requires its defining Source owner'), {
          code: 'UNSUPPORTED_ORIGINAL_NPC_ATTACK',
          npcAttack: animationFreeze({
            actorId: row.state.actorId,
            slot: row.common.slot,
            generation: row.common.generation,
            allocationSerial: row.common.allocationSerial,
            goal: context?.frame.goal ?? row.state.frames.at(-1)?.goal ?? -1,
            row: context?.state.currentState ?? row.state.currentState,
            operation: name,
          }),
        })
      },
    withRead = (body: (read: AuthorityOriginalSourceAttackReadScope) => number) => {
      live()
      const use = (read: AuthorityOriginalSourceAttackReadScope) => {
          check(
            read.actor() === pair!.actor && read.target() === actor,
            'actual defender callback Source pair required',
          )
          return body(read)
        },
        result = external
          ? use(external.read)
          : withAuthorityOriginalSourceAttackInputs(pair!.inputs, draft, use, actor)
      live()
      return result
    },
    active = (read: AuthorityOriginalSourceAttackReadScope) =>
      originalCritterCanAct(actor!, {
        guard: body => draft.guard(body),
        objectFlags: e => fieldRead(read, e!, 0x13),
        objectType: e => fieldRead(read, e, 0x14f),
        critterFlags: e => fieldRead(read, e, 0xda),
        spellFlags: e => fieldRead(read, e, 0x14),
        currentHp: e => resourcesRead(read, e).hitPoints,
        currentFatigue: e => resourcesRead(read, e).fatiguePoints,
      }),
    validate = (c: OriginalAttackGoalContext) => {
      live()
      const p = c.state.process,
        depth =
          p?.phase === 'forward-cleanup' || p?.phase === 'reverse-cleanup'
            ? p.cleanupIndex
            : c.state.frames.length - 1
      check(
        c.state.actorId === row.state.actorId && c.state.frames[c.depth] === c.frame && c.depth === depth,
        'actual defender interpreter frame required',
      )
      context = c
    }
  // Source Inputs keep their primary NPC identity. A controlled-PC opponent
  // is read through this World's retained PC/Resource/CurrentAid owners.
  const fieldRead = (
      read: AuthorityOriginalSourceAttackReadScope,
      entity: AuthorityEntity,
      key: Parameters<AuthorityOriginalSourceAttackReadScope['intField']>[1],
    ): number => {
      live()
      if (entity !== o.player) return read.intField(entity, key)
      check(target === o.player, 'actual retained controlled-PC opponent required')
      const source = _self.sourceActorWords(o.resources, entity, draft),
        state = readOriginalSpellActorState(o.resources, entity, draft)
      if (key === 1) return peekAuthorityOriginalCurrentAid(_self._p_scope().owned.aid, entity, draft) | 0
      if (key === 0x13) return state.objectFlags | 0
      if (key === 0x14f) return state.type
      if (key === 0x14) return source.spellFlags | 0
      if (key === 0xda) return source.critterFlags | 0
      if (key === 0xdb) return source.critterFlags2 | 0
      if (key === 0xe3) return readAuthorityResourceSourcePcCriticalHitChart(o.resources, entity, draft)
      if (key === 9 || key === 0xfd) {
        const raw = createAuthorityRawPlanningData(),
          part = (value: unknown, name: string) => readAuthorityRawPlanningField(raw, value, name)
        try {
          const flags =
              key === 9 ? part(part(part(entity, 'visual'), 'render'), 'flags') : part(part(entity, 'pc'), 'flags'),
            value = readAuthorityRawPlanningFlags(
              raw,
              flags,
              projectOriginalFlags(key === 9 ? 'BLIT_FLAGS' : 'PC_FLAGS', key === 9 ? 0x003fffff : 0x3f),
            )
          assertAuthorityRawPlanningData(raw)
          return value | 0
        } finally {
          disposeAuthorityRawPlanningData(raw)
        }
      }
      if (key === 0x16 || key === 0x1e || key === 0x21 || key === 0x101) {
        const raw = createAuthorityRawPlanningData()
        try {
          const part = readAuthorityRawPlanningField(raw, entity, key === 0x101 ? 'pc' : 'base'),
            value = readAuthorityRawPlanningField(
              raw,
              part,
              key === 0x16 ? 'nameIndex' : key === 0x1e ? 'material' : key === 0x21 ? 'soundEffect' : 'background',
            )
          assertAuthorityRawPlanningData(raw)
          check(typeof value === 'number' && Number.isInteger(value), 'actual PC opponent integer field required')
          return value
        } finally {
          disposeAuthorityRawPlanningData(raw)
        }
      }
      return missing('controlled PC field ' + key.toString(16))()
    },
    locationRead = (read: AuthorityOriginalSourceAttackReadScope, entity: AuthorityEntity) => {
      live()
      return entity === o.player
        ? readOriginalSpellActorState(o.resources, entity, draft).location
        : read.location(entity)
    },
    resourcesRead = (read: AuthorityOriginalSourceAttackReadScope, entity: AuthorityEntity) => {
      live()
      return entity === o.player ? readAuthorityResourceActor(o.resources, entity, draft) : read.resources(entity)
    },
    arrayRead = (
      read: AuthorityOriginalSourceAttackReadScope,
      entity: AuthorityEntity,
      key: Parameters<AuthorityOriginalSourceAttackReadScope['intArrayField']>[1],
      index: number,
    ) => {
      live()
      if (entity === o.player) return missing('controlled PC array ' + key.toString(16))()
      return read.intArrayField(entity, key, index)
    }
  const traceRay = (
    c: OriginalAttackGoalContext,
    read: AuthorityOriginalSourceAttackReadScope,
    source: string | null,
    at: Readonly<{ low: number; high: number }>,
  ) => {
    validate(c)
    check(
      source === actor!.sourcePath && !_self._p_defenderRay && o.admission instanceof AuthorityEditorSpellAdmissionWorld,
      'actual nonreentrant defender ray owner required',
    )
    check(
      !w.attackPresentation &&
        !w.projectileMotions.some(m => m.changed) &&
        !w.pcAttackPresentation.length &&
        !w.pcFidgetPresentation.length &&
        !w.pcCombatExitPresentation.length,
      'defender ray requires committed physical poses',
    )
    const actual = locationRead(read, target!)
    check(at.low === actual.low && at.high === actual.high, 'defender ray target LOCATION changed')
    for (const entity of [actor!, target!]) {
      const location = locationRead(read, entity)
      check(
        location.high === entity.base.location.x && location.low === entity.base.location.y,
        'defender ray Source and physical LOCATION differ',
      )
    }
    const owners = animationApply(attackNativeOwners, _self, [pair!.native]) as ReturnType<
        AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
      >,
      grant = animationFreeze({}),
      scene: AuthorityOriginalDefenderRayScene = animationFreeze({
        actor: actor!,
        target: target!,
        ground: owners.ground,
        references: o.references,
        mapId: o.map.id!,
        targetLocation: animationFreeze({ ...actual }),
      })
    _self._p_defenderRay = animationFreeze({ grant, draft, scene, validate: () => validate(c) })
    try {
      const result = traceAuthorityOriginalDefenderAttackRay(o.admission, _self, grant, draft),
        blocker = result.blocker
      if (!blocker) return animationFreeze({ value: result.cost, objectId: null })
      const member = animationApply(impactReferenceRow, o.references, [blocker.handle]) as ReturnType<
        AuthorityRuntimeReferences['allocationRow']
      >
      check(member?.row.active && member.row.key === blocker.key, 'defender ray blocker lost its actual Reference')
      return animationFreeze({ value: result.cost, objectId: member.actor?.sourcePath ?? blocker.key })
    } finally {
      _self._p_defenderRay = null
    }
  }
  const selectAttack = (c: OriginalAttackGoalContext): number => {
    const selected = () => {
      validate(c)
      check(
        c.frame.goal === 19 && readOriginalAttackGoalTable(19).rows[c.state.currentState]?.callback === 0x42b9c0,
        'actual defender42B9C0 callback required',
      )
    }
    selected()
    return withRead(read => {
      const owner = _self._p_actorAnimation,
        enrollment = _self._p_actorRotationEnrollments.get(actor!.sourcePath)
      check(
        owner && enrollment?.kind === 'native-impact' && enrollment.actor === actor,
        '42B9C0 requires the genuine defender animation owner',
      )
      if (!isOriginalNpcCombatArtContent(enrollment.content)) return missing('42B9C0 artwork')()
      const content = enrollment.content,
        known = new Map<string, AuthorityEntity>([
          [actor!.sourcePath, actor!],
          [target!.sourcePath, target!],
        ]),
        entity = (id: string | null) => {
          selected()
          check(id !== null && known.has(id), 'actual defender combat operand required')
          return known.get(id)!
        },
        field = (id: string | null, key: Parameters<typeof read.intField>[1]) => fieldRead(read, entity(id), key),
        state = () => {
          selected()
          return _self.sourceCombatState(draft)
        },
        music = (
          key: 'musicActive' | 'musicResume0' | 'musicResume1' | 'trackHandle' | 'loopHandle',
          value: number,
        ) => {
          selected()
          check(
            Number.isInteger(value) && value >= 0 && value <= 0xffffffff && _self._p_sourceCombat === w.combatBefore,
            'actual defender combat music DWORD/prefix required',
          )
          const before = state()
          if (key === 'musicActive') {
            check(value === 1, 'only actual combat music start is supported')
            w.combatAfter = animationFreeze({ ...before, musicActive: 1 })
          } else if (key === 'musicResume0' || key === 'musicResume1') {
            const resume: [number, number] = [...before.musicResume]
            resume[key === 'musicResume0' ? 0 : 1] = value
            w.combatAfter = animationFreeze({ ...before, musicResume: animationFreeze(resume) })
          } else w.combatAfter = animationFreeze({ ...before, [key]: value })
          selected()
        },
        aidWord = (aid: number) => {
          check(
            Number.isInteger(aid) && aid >= 0 && aid <= 0xffffffff && [2, 12, 13].includes(aid >>> 28),
            'actual defender critter-family ART word required',
          )
          return aid
        },
        idle = (id: string | null, kind: 'fidget' | 'main') => {
          check(entity(id) === actor, 'actual defender idle-query actor required')
          const q = _self._p_defenderGoalSlots(w, actor!),
            headers = q.headers.some(row => row.goal === 2) ? q.headers : [...q.headers, ORIGINAL_FIDGET_GOAL_HEADER]
          const found =
            kind === 'fidget'
              ? findOriginalActorCompatibleGoal(q.slots, q.handle, 2, headers)
              : findOriginalActorHeader8ZeroGoal(q.slots, q.handle, headers)
          selected()
          return found ? 1 : 0
        }
      let combatActor: AuthorityEntity | undefined
      const combat: OriginalCombatModeHost = {
        guard: body => draft.guard(body),
        intField: field,
        setIntField: (id, key, value) => {
          check(entity(id) === actor && key === 0xda, 'actual defender combat-mode flag actor required')
          const before = readOriginalNpcReactionActor(w.npcReactionAfter, actor!.sourcePath)
          check(
            value === (before.critterFlags | 0x40000) >>> 0,
            'only the actual defender combat-mode entry bit is writable',
          )
          w.npcReactionAfter = updateOriginalNpcReactionActor(w.npcReactionAfter, actor!.sourcePath, {
            critterFlags: value,
          })
          check(field(id, 0xda) >>> 0 === value, 'defender canonical combat flag differs from its writer')
          selected()
        },
        isLocalPc: id => {
          entity(id)
          check(state().nativeLocalPc === null, 'actual headless local-PC policy required')
          return 0
        },
        isDead: id => (id === null ? 1 : originalCritterIsDead(resourcesRead(read, entity(id)).hitPoints) ? 1 : 0),
        canAct: id => {
          check(entity(id) === actor, 'combat entry for another actor requires its own action owner')
          return active(read)
        },
        hasLegacyAuthority: () => {
          selected()
          check(_self._p_attackRangedEnvironment.multiplayerFlags === 0, 'actual offline defender authority required')
          return 1
        },
        legacyNetworkFlags: () => {
          selected()
          return _self._p_attackRangedEnvironment.multiplayerFlags
        },
        nativeObjectIdentity: missing('defender native identity'),
        replicateCombatToggle: missing('defender legacy combat toggle'),
        turnBasedMode: () => {
          selected()
          check(
            o.realtime === true && !_self._p_attackActionAccounting.active,
            'actual realtime defender combat mode required',
          )
          return 0
        },
        artAnimation: aid => originalCurrentAidAnimation(aidWord(aid)),
        setArtAnimation: missing('defender combat exit animation'),
        setArtWeapon: (aid, weapon) => {
          check(Number.isInteger(weapon) && weapon >= 0 && weapon <= 14, 'native defender weapon selector required')
          return ((aidWord(aid) & ~15) | weapon) >>> 0
        },
        setArtShield: withOriginalCombatShield,
        beforeLocalTurnStart: missing('defender local turn start'),
        localTurnStart: missing('defender local turn start'),
        notifyLocalTurnStart: missing('defender local turn notification'),
        localTurnActorEnabled: missing('defender local actor'),
        stageLocalTurnActor: missing('defender local actor'),
        unlockAiTarget: missing('defender combat exit target'),
        notifyLocalTurnEnd: missing('defender local turn end'),
        finishLocalTurnEnd: missing('defender local turn end'),
        stopCombatMusic: missing('defender combat music stop'),
        stage43D0E0: missing('defender invisible combat effect'),
        combatMusicActive: () => state().musicActive,
        musicChannelActive: channel => state().musicChannels[channel],
        musicChannelPosition: missing('defender active native audio channel'),
        setMusicResume: (channel, position) => music(channel === 0 ? 'musicResume0' : 'musicResume1', position),
        selectMusicList: list => {
          check(list === 25 && state().audioInitialized === 0, 'actual disabled41BAC0 native audio guard required')
        },
        setCombatMusicActive: value => music('musicActive', value),
        random: (min, max) => {
          selected()
          check(draft.randomProfile() === 'original-lcg15-v1', 'actual defender combat music RNG required')
          return draft.random(min, max)
        },
        startCombatTrack: (track, zero) => {
          check(
            track >= 1 && track <= 6 && zero === 0 && state().musicDisabled === 1,
            'actual disabled41C3D0 native music guard required',
          )
          return 0xffffffff
        },
        setCombatTrackHandle: value => music('trackHandle', value),
        startCombatLoop: zero => {
          check(zero === 0 && state().musicDisabled === 1, 'actual disabled41C450 native music guard required')
          return 0xffffffff
        },
        setCombatLoopHandle: value => music('loopHandle', value),
        equippedItem: (id, slot) => {
          check(entity(id) === actor, 'actual defender worn item query required')
          const item = read.targetWorn(slot)
          if (item) known.set(item.sourcePath, item)
          return item?.sourcePath ?? null
        },
        itemAidWeapon: originalItemCombatWeapon,
        reportInvalidItemArt: missing('defender invalid item ART diagnostic'),
        artInfo: aid => {
          check(combatActor === actor, 'actual defender combat-mode ART actor required')
          const clip = readOriginalNpcCombatArtClip(content, aidWord(aid))
          return { status: 0, frameCount: clip.framesPerRotation }
        },
        artFrame: aid => (aidWord(aid) >>> 14) & 31,
        setArtFrame: (aid, frame) => {
          check(frame === 0, 'native defender zero frame required')
          return (aidWord(aid) & ~0x7c000) >>> 0
        },
        installAid: (id, aid) => {
          check(
            entity(id) === actor &&
              !_self._p_defenderSelectionWord &&
              !_self._p_defenderAttackBodyWord &&
              !_self._p_defenderFacing &&
              !_self._p_npcImpactFacing &&
              !_self._p_npcImmediateAiInputs,
            'actual exclusive defender attack-word writer required',
          )
          if ((field(id, 0x13) & 1) !== 0) return
          const grant = animationFreeze({}),
            claim = animationFreeze({
              grant,
              owner,
              actor: actor!,
              word: aidWord(aid),
              draft,
              read,
              work: w,
              validate: selected,
            })
          _self._p_defenderSelectionWord = claim
          try {
            stageAuthorityOriginalActorAttackSelection(owner, _self, grant, draft)
          } finally {
            _self._p_defenderSelectionWord = null
          }
        },
        notifyLocalCombatMode: missing('defender local combat UI'),
        refreshLocalCombat: missing('defender local combat UI'),
        startFidget: id =>
          requestOriginalFidget(id, {
            guard: body => draft.guard(body),
            legacyNetworkFlags: combat.legacyNetworkFlags,
            objectType: who => field(who, 0x14f),
            assertionFailed: missing('defender idle assertion'),
            canStart: (who, cost) => {
              check(
                entity(who) === actor && cost === 0 && !_self._p_attackActionAccounting.active,
                'actual defender idle action gate required',
              )
              return active(read)
            },
            isFidgeting: who => idle(who, 'fidget'),
            hasMainGoal: who => idle(who, 'main'),
            currentAid: who => field(who, 1),
            artAnimation: combat.artAnimation,
            prepareGoal: missing('defender idle goal allocation'),
            addGoal: missing('defender idle goal insertion'),
          }),
        isFidgeting: id => idle(id, 'fidget'),
        stopFidget: missing('defender idle interruption'),
        notifyCombatEffect: missing('defender combat effect'),
        reportCombatArtFailure: missing('defender combat ART diagnostic'),
      }
      const activate = (id: string | null) => {
        const entrant = entity(id)
        if (entrant === o.player) {
          if ((field(id, 0xda) & 0x40000) === 0) return missing('controlled PC combat-mode entry')()
          //4B3F50 still performs its real mode query. An already drawn PC
          // returns without borrowing the NPC's combat flag or ART writer.
          enterOriginalCombatMode(id, combat)
          return
        }
        check(entrant === actor, 'another combat entrant requires its defining writer')
        combatActor = actor!
        try {
          enterOriginalCombatMode(id, combat)
        } finally {
          combatActor = undefined
        }
      }
      return selectOriginalAttackAid({
        guard: body => draft.guard(body),
        sourceId: () => actor!.sourcePath,
        targetId: () => target!.sourcePath,
        assertionFailed: missing('defender selection assertion'),
        activateCombat: activate,
        isPc: id => (field(id, 0x14f) === 15 ? 1 : 0),
        pcLeader: id => {
          check(entity(id) === target, 'actual defender attack target leader required')
          const social = o.social,
            cap = captureOriginalSocialCombatLinks(
              social,
              { map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine },
              draft,
              target === o.player ? o.player.id : target!.sourcePath,
            )
          let open = true
          const close = () => {
            if (open) {
              open = false
              disposeOriginalSocialPlanningLeader(social, cap)
            }
          }
          try {
            const before = readOriginalSocialCombatLinks(social, cap, draft),
              leader = before.pcLeaderId
            draft.enlist({
              preflightApply: () => {
                check(
                  _self._p_sourceAttack === pair &&
                    _self._p_options === o &&
                    _self._p_animationWork === w &&
                    w.draft.deref() === draft &&
                    w.phase === 'sealed' &&
                    open &&
                    JSON.stringify(readOriginalSocialCombatLinks(social, cap, draft)) === JSON.stringify(before),
                  'defender target party links changed',
                )
              },
              apply() {},
              rollback: close,
              publish: close,
              discard: close,
            })
            if (leader === null) return null
            check(
              leader === o.player.id || leader === o.player.sourcePath,
              'defender target PC leader requires its actual owner',
            )
            known.set(o.player.sourcePath, o.player)
            return o.player.sourcePath
          } catch (error) {
            close()
            throw error
          }
        },
        isDead: combat.isDead,
        intField: field,
        artAnimation: combat.artAnimation,
        equippedWeapon: combat.equippedItem,
        artSize: aid => originalCurrentAidSize(aidWord(aid)),
        combatMode: id => readOriginalCombatMode(id, combat),
        setArtFrame: combat.setArtFrame,
        setArtAnimation: (aid, animation) => {
          const changed = originalCurrentAidAnimationChange(aidWord(aid), animation)
          check(!changed.rangeExceeded, 'defender animation requires native range diagnostics')
          return changed.aid
        },
        artExists: aid => validateOriginalNpcCombatArt(content, aidWord(aid)),
        installAid: combat.installAid,
        writeFrameAnimationAid: aid => {
          selected()
          c.frame.animationAid = aidWord(aid)
        },
        debugMissingArtHeader: missing('defender missing ART diagnostic'),
        artType: missing('defender ART type diagnostic'),
        debugMissingArtNumber: missing('defender missing ART number'),
        artNumber: missing('defender ART number diagnostic'),
        debugMissingArtSpecies: missing('defender missing ART species'),
        artSpecies: missing('defender ART species diagnostic'),
        artWeapon: missing('defender ART weapon diagnostic'),
      })
    })
  }
  const attackBody = (c: OriginalAttackGoalContext, phase: 'begin' | 'update' | 'standing'): number => {
    const selected = () => {
      validate(c)
      check(
        c.frame.goal === 19 &&
          readOriginalAttackGoalTable(19).rows[c.state.currentState]?.callback ===
            (phase === 'begin' ? 0x432700 : phase === 'standing' ? 0x42bd40 : 0x432990),
        'actual selected defender attack-body callback required',
      )
    }
    selected()
    return withRead(read => {
      const owner = _self._p_actorAnimation,
        enrollment = _self._p_actorRotationEnrollments.get(actor!.sourcePath)
      check(
        owner && enrollment?.kind === 'native-impact' && enrollment.actor === actor,
        'defender body requires its genuine animation owner',
      )
      if (!isOriginalNpcCombatArtContent(enrollment.content)) return missing('defender attack-body artwork')()
      const content = enrollment.content,
        known = new Map<string, AuthorityEntity>([
          [actor!.sourcePath, actor!],
          [target!.sourcePath, target!],
        ]),
        entity = (id: string | null) => {
          selected()
          check(id !== null && known.has(id), 'actual defender attack-body operand required')
          return known.get(id)!
        },
        sameActor = (id: string | null) => {
          check(entity(id) === actor, 'actual defender attack-body actor required')
        },
        field = (id: string | null, key: Parameters<typeof read.intField>[1]) => fieldRead(read, entity(id), key),
        word = (aid: number) => {
          selected()
          check(
            Number.isInteger(aid) && aid >= -0x80000000 && aid <= 0xffffffff && [2, 12, 13].includes(aid >>> 28),
            'actual defender critter-family body word required',
          )
          return aid >>> 0
        },
        clip = (aid: number) => readOriginalNpcCombatArtClip(content, word(aid)),
        equipped = (id: string | null, slot: number) => {
          sameActor(id)
          check(Number.isInteger(slot) && slot >= 1000 && slot <= 1008, 'actual defender worn slot required')
          const item = read.targetWorn(slot as AuthorityOriginalSourceAttackWornSlot)
          if (item) known.set(item.sourcePath, item)
          return item?.sourcePath ?? null
        },
        weaponSpeed = (id: string | null, source: string | null) => {
          sameActor(source)
          if (id === null) return 10
          entity(id)
          return missing('465CF0 defender equipped weapon speed')()
        },
        setFrame = (aid: number, frame: number) => {
          check(Number.isInteger(frame) && frame >= 0 && frame <= 31, 'native defender frame required')
          return ((word(aid) & ~0x7c000) | (frame << 14)) >>> 0
        },
        install = (id: string | null, aid: number) => {
          sameActor(id)
          check(
            !_self._p_defenderAttackBodyWord &&
              !_self._p_defenderSelectionWord &&
              !_self._p_defenderFacing &&
              !_self._p_npcImpactFacing &&
              !_self._p_npcImmediateAiInputs,
            'actual exclusive defender body writer required',
          )
          if ((field(id, 0x13) & 1) !== 0) return
          const grant = animationFreeze({}),
            claim = animationFreeze({
              grant,
              owner,
              actor: actor!,
              word: word(aid),
              draft,
              read,
              work: w,
              validate: selected,
            })
          _self._p_defenderAttackBodyWord = claim
          try {
            stageAuthorityOriginalActorAttackBody(owner, _self, grant, draft)
          } finally {
            _self._p_defenderAttackBodyWord = null
          }
        },
        localPc = () => {
          selected()
          const state = _self.sourceCombatState(draft)
          check(
            state.profile === 'authoritative-headless-native-audio-disabled-v1' && state.nativeLocalPc === null,
            'actual headless defender local-PC policy required',
          )
          return state.nativeLocalPc
        },
        realtime = () => {
          selected()
          check(
            o.realtime === true && !_self._p_attackActionAccounting.active,
            'actual realtime defender accounting required',
          )
          return 0
        },
        setInterval = (value: number) => {
          selected()
          check(
            Number.isInteger(value) && value >= 0 && value <= 0x7fffffff,
            'native defender frame interval required',
          )
          c.state.frameIntervalMs = value
        },
        adjustTiming = (id: string | null, mode: 0 | 1) => {
          sameActor(id)
          check(mode === (phase === 'begin' ? 0 : 1), 'actual defender body timing mode required')
          // The existing authenticated NPC facts contain DX, native race and
          // the complete ordered stat effects. They confer no motion role.
          const terms = () => {
              selected()
              return readAuthorityResourceSourceNpcArmorClass(o.resources, actor!, draft)
            },
            speed = () =>
              originalEffectiveCritterSpeed({
                guard: body => draft.guard(body),
                objectType: () => field(actor!.sourcePath, 0x14f),
                effectiveDexterity: () => {
                  const source = terms()
                  return originalSourceNpcDexterity(source.rawDexterity, source.race, source.effects)
                },
                queryControlledPcSpellFlag: mask => {
                  check(mask === 0x04000000 && localPc() === null, 'actual defender458A80 query required')
                  return 0
                },
                actorSpellFlags: () => field(actor!.sourcePath, 0x14),
                actorCritterFlags: () => field(actor!.sourcePath, 0xda),
                foldSpeedEffects: value => foldOriginalResourceEffects(value, 11, terms().effects),
                minimumSpeed: () => 1,
                maximumSpeed: () => {
                  terms()
                  return 100
                },
              })
          setInterval(
            originalAttackMoveFrameInterval({
              guard: body => draft.guard(body),
              clipFramesPerSecond: aid => clip(aid).rawFps,
              artType: aid => word(aid) >>> 28,
              actorSpellFlags: () => field(actor!.sourcePath, 0x14),
              bodyType: aid => (word(aid) >>> 24) & 7,
              animation: aid => originalCurrentAidAnimation(word(aid)),
              creatureType: aid => word(aid) & 15,
              effectiveSpeed: speed,
              currentAid: () => field(actor!.sourcePath, 1),
            }),
          )
        },
        common = {
          guard: <T>(body: () => T) => draft.guard(body),
          sourceId: () => actor!.sourcePath,
          frameTargetId: () => target!.sourcePath,
          intField: field,
          artInfo: (aid: number) => {
            const value = clip(aid)
            return {
              status: 0,
              fps: value.rawFps,
              frameCount: value.framesPerRotation,
              actionFrame: value.actionFrame,
            }
          },
          frameIntervalMs: () => {
            selected()
            return c.state.frameIntervalMs
          },
          setFrameIntervalMs: setInterval,
          adjustTiming,
          equippedWeapon: equipped,
          weaponSpeed,
          slotFlags: () => {
            selected()
            return c.state.flags
          },
          setSlotFlags: (value: number) => {
            selected()
            check(Number.isInteger(value) && value >= 0 && value <= 0xffffffff, 'native defender slot flags required')
            c.state.flags = value
          },
          installAid: install,
          setArtFrame: setFrame,
          reportArtFailure: missing('defender body ART failure'),
          assertion: missing('defender body assertion'),
          debugBreak: missing('defender body debug break'),
        }
      if (phase === 'standing') {
        const argument = readOriginalAttackGoalTable(19).rows[c.state.currentState]!.argument
        check(argument === 0, 'actual defender standing row literal required')
        return selectOriginalActorAnimation({
          guard: body => draft.guard(body),
          sourceId: () => actor!.sourcePath,
          animationArgument: () => argument,
          currentAid: id => {
            sameActor(id)
            return field(id, 1)
          },
          setArtAnimation: (aid, animation) => {
            selected()
            check(animation === argument, 'actual standing animation argument required')
            const result = originalCurrentAidAnimationChange(word(aid), animation)
            check(!result.rangeExceeded, 'standing animation requires native range diagnostics')
            return result.aid
          },
          setArtFrame: (aid, frame) => setFrame(aid, frame),
          artExists: aid => validateOriginalNpcCombatArt(content, word(aid)),
          installAid: install,
          writeFrameAnimationAid: aid => {
            selected()
            c.frame.animationAid = word(aid)
          },
          artInfo: aid => {
            const value = clip(aid)
            return { status: 0, fps: value.rawFps }
          },
          setFrameIntervalMs: setInterval,
          reportArtFailure: missing('42BD40 defender ART metadata diagnostic'),
          assertionFailed: missing('42BD40 defender assertion'),
          debugBreak: missing('42BD40 defender debug break'),
        })
      }
      if (phase === 'update') {
        const host: OriginalAttackUpdateHost = {
          ...common,
          artFrame: aid => (word(aid) >>> 14) & 31,
          finishArt: aid => word(aid) >>> 28,
          combatMode: realtime,
          artWeapon: aid => word(aid) & 15,
          weaponAmmoType: missing('defender repeat ammunition type'),
          ammoQuantity: missing('defender repeat ammunition quantity'),
          repeatAdmission: missing('defender repeat admission'),
          setArtRotation: withOriginalCritterAidRotation,
          rotationTo: (source, to) => {
            sameActor(source)
            check(entity(to) === target, 'actual defender repeat target required')
            return originalSpellRotationBetween(locationRead(read, actor!), locationRead(read, target!))
          },
          advanceArtFrame: id => {
            sameActor(id)
            if (field(id, 0x13) & 1) return
            const aid = word(field(id, 1)),
              value = clip(aid),
              next = originalAttackNextCritterFrame(aid, value.framesPerRotation)
            if (next === aid) return
            const delta = value.motions[(next >>> 11) & 7]?.[(next >>> 14) & 31]
            check(delta && delta.length === 2, 'actual defender next-frame motion required')
            if (delta[0] !== 0 || delta[1] !== 0) return missing('43F7F0 defender nonzero frame motion')()
            install(id, next)
          },
        }
        return updateOriginalAttackAnimation(host)
      }
      const host: OriginalAttackBeginHost = {
        ...common,
        animationArgument: () => {
          selected()
          check(c.frame.animationAid !== undefined, 'actual defender frame48 attack AID required')
          return c.frame.animationAid
        },
        attackCost: (id, to) => {
          sameActor(id)
          check(entity(to) === target, 'actual defender attack-cost target required')
          const speed = weaponSpeed(equipped(id, 1004), id)
          return speed < 21 ? Math.max(1, 8 - Math.trunc(speed / 3)) : speed < 25 ? 2 : 1
        },
        debitActionPoints: (id, cost) => {
          sameActor(id)
          check(Number.isInteger(cost) && realtime() === 0, 'actual realtime defender attack debit required')
          return 1
        },
        resetGoalState: missing('44E2C0 defender goal reset'),
        has40D9F0: id => {
          sameActor(id)
          check(localPc() === null, 'actual defender local-PC query required')
          return 0
        },
        stage43D280: missing('43D280 defender NoBlock clear'),
        random: (minimum, maximum) => {
          selected()
          check(
            minimum === 1 && maximum === 4 && draft.randomProfile() === 'original-lcg15-v1',
            'actual defender voice RNG required',
          )
          return draft.random(minimum, maximum)
        },
        voice: (id, kind) => {
          sameActor(id)
          return lookupOriginalActorSound(
            {
              guard: body => draft.guard(body),
              objectType: who => field(who, 0x14f),
              currentPc: localPc,
              objectFlags: missing('defender sound local-PC flags'),
              soundEffect: who => field(who, 0x21),
            },
            id!,
            kind,
          )
        },
        playVoice: (sound, enabled, id) => {
          sameActor(id)
          const server = npcCaptureLive(pair!.server)
          check(
            sound === 0xffffffff &&
              enabled === 1 &&
              server &&
              pair!.readSoundPolicy(server, _self, pair!.actor) === 'server-muted-v1',
            'actual absent and muted defender voice required',
          )
          return -1
        },
        notify4CBD40: (source, to) => {
          sameActor(source)
          check(entity(to) === target, 'actual defender trigger target required')
          notifyOriginalAttackEquipment(source, to, {
            guard: body => draft.guard(body),
            objectType: id => field(id, 0x14f),
            equippedItem: equipped,
            setTriggerSource: id => {
              sameActor(id)
              check(_self._p_sourceCombat === w.combatBefore, 'defender trigger prefix changed')
              const handle = row.pins[0]!.handle
              w.combatAfter = animationFreeze({
                ..._self.sourceCombatState(draft),
                itemTriggerSourceLow: handle.low,
                itemTriggerSourceHigh: handle.high,
              })
            },
            notifyItem: missing('4CB830 defender equipped-item attack trigger'),
          })
        },
        stage4377C0: (first, id, to, component) => {
          sameActor(id)
          check(
            first === null && entity(to) === actor && component === 0,
            'actual defender null-context weapon effect required',
          )
          return startOriginalAttackWeaponEyeCandy(id, to, component, {
            guard: body => draft.guard(body),
            objectType: who => field(who, 0x14f),
            equippedWeapon: equipped,
            currentAid: who => {
              sameActor(who)
              return field(who, 1)
            },
            basicPrototype: missing('defender weapon-effect prototype'),
            artRotation: aid => (word(aid) >>> 11) & 7,
            assertion: missing('defender weapon-effect assertion'),
            effect: missing('defender weapon eye candy'),
          })
        },
      }
      return beginOriginalAttackAnimation(host)
    })
  }
  return { active, activeGoalsBox, actor, arrayRead, attackBody, context, fieldRead, live, locationRead, missing, o, pair, resourcesRead, retiredBox, selectAttack, selected, target, traceRay, validate, withRead }
}
export type NpcAttackSetup = ReturnType<typeof createNpcAttackSetup>

export function _m__p_stepNpcAttack(
  _self: AuthorityOriginalSpellWorld,
  w: AnimationWork,
  row: NpcAttackCell,
  draft: ScriptTransactionDraft,
  external?: NpcAttackExternalCleanup,
) {
  const setup = createNpcAttackSetup(_self, w, row, draft, external)
  const { active, activeGoalsBox, actor, attackBody, fieldRead, live, locationRead, missing, o, resourcesRead, retiredBox, selectAttack, selected, target, traceRay, validate, withRead } = setup
  const release = (c: OriginalAttackGoalContext): number => stepNpcAttackRelease(_self, w, row, draft, setup, c)
  const host: OriginalAttackGoalHost = {
    guard: body => draft.guard(body),
    validateActor: id => {
      live()
      check(id === row.state.actorId, 'actual defender execution actor required')
    },
    validate,
    recover: c => {
      validate(c)
      check(
        c.frame.self.low === row.pins[0]!.handle.low &&
          c.frame.self.high === row.pins[0]!.handle.high &&
          c.frame.target.low === row.pins[1]!.handle.low &&
          c.frame.target.high === row.pins[1]!.handle.high,
        'defender callback operand changed',
      )
      return 1
    },
    targetValid: c => {
      validate(c)
      return withRead(read =>
        originalAttackTargetAlive({
          guard: body => draft.guard(body),
          sourceId: () => target!.sourcePath,
          intField: (_id, key) => fieldRead(read, target!, key),
          isDead: () => (originalCritterIsDead(resourcesRead(read, target!).hitPoints) ? 1 : 0),
        }),
      )
    },
    continuation: c => {
      validate(c)
      return withRead(read =>
        originalAttackContinuation({
          guard: body => draft.guard(body),
          sourceId: () => actor!.sourcePath,
          targetId: () => target!.sourcePath,
          queryContinuation: (from, to) =>
            canContinueOriginalAttack(from, to, {
              guard: body => draft.guard(body),
              assertionFailed: missing('4294F0 assertion'),
              sourceActive: id => {
                check(id === actor!.sourcePath, 'actual defender active actor required')
                return active(read)
              },
              intField: (id, key) => {
                check(
                  id === actor!.sourcePath || id === target!.sourcePath,
                  'actual defender continuation object required',
                )
                return fieldRead(read, id === actor!.sourcePath ? actor! : target!, key)
              },
              isDead: id => {
                check(id === target!.sourcePath, 'actual defender continuation target required')
                return originalCritterIsDead(resourcesRead(read, target!).hitPoints) ? 1 : 0
              },
              location: id => {
                check(id === target!.sourcePath, 'actual defender continuation LOCATION required')
                return locationRead(read, target!)
              },
              obstruction: (source, at) => animationFreeze({ blockerId: traceRay(c, read, source, at).objectId }),
              probePath: missing('426500 defender continuation path'),
            }),
          turnBased: () => {
            check(
              o.realtime === true && _self._p_attackActionAccounting.active === false,
              'actual realtime defender execution policy required',
            )
            return 0
          },
          endTurn: missing('defender end turn'),
        }),
      )
    },
    needsGetUp: c => {
      validate(c)
      return withRead(read => {
        if (fieldRead(read, actor!, 0x13) & 3) return 0
        return fieldRead(read, actor!, 0x14f) === 16 &&
          originalCurrentAidAnimation(fieldRead(read, actor!, 1) >>> 0) === 7
          ? 1
          : 0
      })
    },
    concealed: c => {
      validate(c)
      return withRead(read =>
        fieldRead(read, actor!, 0x14f) === 16 && originalCurrentAidAnimation(fieldRead(read, actor!, 1) >>> 0) === 5
          ? 1
          : 0,
      )
    },
    inAttackRange: c => {
      validate(c)
      return withRead(read => {
        let selected: ItemEntity | null = null
        const entity = (id: string | null) => {
          check(id === actor!.sourcePath || id === target!.sourcePath, 'actual defender range operand required')
          return id === actor!.sourcePath ? actor! : target!
        }
        return admitOriginalAttackRange(actor!.sourcePath, target!.sourcePath, {
          guard: body => draft.guard(body),
          intField: (id, key) => fieldRead(read, entity(id), key),
          location: id => locationRead(read, entity(id)),
          selectWeapon: id => {
            check(entity(id) === actor, 'actual defender range wielder required')
            selected = read.targetWorn(1004)
            return selected?.sourcePath ?? null
          },
          weaponRange: (id, source) => {
            check(
              source === actor!.sourcePath && selected && id === selected.sourcePath,
              'actual defender selected weapon required',
            )
            const item = selected
            return originalWeaponRange({
              objectType: () => fieldRead(read, item, 0x14f),
              field: key => fieldRead(read, item, key),
              complexity: () => fieldRead(read, item, 0x60),
              wearerType: () => fieldRead(read, actor!, 0x14f),
              aptitude: missing('461590 defender weapon range aptitude'),
            })
          },
          distance: (from, to) => {
            const x = BigInt(from.low) - BigInt(to.low),
              y = BigInt(from.high) - BigInt(to.high),
              ax = x < 0n ? -x : x,
              ay = y < 0n ? -y : y
            return ax > ay ? ax : ay
          },
          obstruction: (source, at) => traceRay(c, read, source, at),
          assertion: missing('429960 defender assertion'),
          debugBreak: missing('429960 defender debug break'),
        })
      })
    },
    nearTarget: missing('425130 proximity'),
    atTargetLocation: missing('424D90 target LOCATION'),
    pathPause: missing('4246D0 path pause'),
    readPathFlags: () => {
      live()
      return w.plan.readScratch(row.common.key).path.flags
    },
    planLocation: missing('42CA90 planning'),
    selectPathTurn: missing('42C610 turn selection'),
    turnUpdate: missing('42C570 turn'),
    cleanupTurn: missing('42C650 turn cleanup'),
    updateLocationPath: missing('432D90 path'),
    planApproach: missing('4280D0 approach'),
    approachSound: missing('4296D0 approach sound'),
    usesRangedWeapon: missing('429AD0 weapon'),
    updateApproachTarget: missing('425590 approach target'),
    updateMoveTarget: missing('4254C0 movement target'),
    nextTileInterrupt: missing('4270B0 next tile'),
    moveUpdate: missing('4305D0 movement'),
    sceneryContext: missing('427640 scenery'),
    classifyBlocker: missing('4272E0 blocker'),
    blockerInteractable: missing('4284F0 interaction'),
    moveBegin: missing('42E9B0 begin movement'),
    debitMotion: missing('433270 motion debit'),
    interactionAllowed: missing('4288A0 interaction'),
    cleanupMotion: missing('430F20 movement cleanup'),
    legacyNetworkFlags: () => {
      live()
      return _self._p_attackRangedEnvironment.multiplayerFlags
    },
    randomDelayMs: (id, min, max) => {
      live()
      check(
        id === actor!.sourcePath && min === 0 && max === 300 && draft.randomProfile() === 'original-lcg15-v1',
        'actual defender delay RNG required',
      )
      return draft.random(min, max)
    },
    updateAttack: c => attackBody(c, 'update'),
    faceTarget: c => {
      validate(c)
      check(
        c.frame.goal === 19 && readOriginalAttackGoalTable(19).rows[c.state.currentState]?.callback === 0x42c0f0,
        'actual defender faceTarget callback required',
      )
      return withRead(read => {
        const owner = _self._p_actorAnimation,
          enrollment = _self._p_actorRotationEnrollments.get(actor!.sourcePath)
        check(
          owner &&
            enrollment?.kind === 'native-impact' &&
            enrollment.actor === actor &&
            !_self._p_defenderFacing &&
            !_self._p_npcImpactFacing &&
            !_self._p_npcImmediateAiInputs,
          'actual exclusive defender facing owner required',
        )
        const entity = (id: string | null) => {
          check(id === actor!.sourcePath || id === target!.sourcePath, 'actual defender facing operand required')
          return id === actor!.sourcePath ? actor! : target!
        }
        return originalAttackFaceTarget({
          guard: body => draft.guard(body),
          sourceId: () => actor!.sourcePath,
          targetId: () => target!.sourcePath,
          assertionFailed: missing('42C0F0 defender assertion'),
          intField: (id, key) => fieldRead(read, entity(id), key),
          location: id => locationRead(read, entity(id)),
          direction: originalSpellRotationBetween,
          withRotation: withOriginalCritterAidRotation,
          artExists: aid => {
            assertOriginalActorRotationWord(enrollment.content, aid)
            return 0
          },
          installAid: (id, aid) => {
            check(entity(id) === actor, 'actual defender facing writer required')
            if ((fieldRead(read, actor!, 0x13) & 1) !== 0) return
            const grant = animationFreeze({}),
              claim = animationFreeze({
                grant,
                owner,
                actor: actor!,
                word: aid,
                draft,
                read,
                work: w,
                validate: () => validate(c),
              })
            _self._p_defenderFacing = claim
            try {
              stageAuthorityOriginalActorAttackFacing(owner, _self, grant, draft)
            } finally {
              _self._p_defenderFacing = null
            }
          },
          storeFrameAid: aid => {
            validate(c)
            c.frame.animationAid = aid
          },
        })
      })
    },
    selectAttack,
    beginAttack: c => attackBody(c, 'begin'),
    release,
    rangedTail: c => {
      validate(c)
      check(
        c.frame.goal === 19 && readOriginalAttackGoalTable(19).rows[c.state.currentState]?.callback === 0x42a930,
        'actual defender ranged-tail callback required',
      )
      return withRead(read => {
        let weapon: ItemEntity | null = null
        const source = (id: string | null) => {
          validate(c)
          check(id === actor!.sourcePath, 'actual defender ranged-tail source required')
        }
        return originalAttackIsRanged({
          guard: body => draft.guard(body),
          sourceId: () => actor!.sourcePath,
          assertionFailed: missing('defender ranged-tail assertion'),
          intField: (id, key) => {
            source(id)
            return fieldRead(read, actor!, key)
          },
          selectedCombatWeapon: id => {
            source(id)
            weapon = read.targetWorn(1004)
            return weapon?.sourcePath ?? null
          },
          weaponRange: (id, from) => {
            source(from)
            check(id === (weapon?.sourcePath ?? null), 'actual defender ranged-tail selected weapon required')
            return originalWeaponRange({
              objectType: () => (weapon ? fieldRead(read, weapon, 0x14f) : 0),
              field: key => {
                check(weapon, 'actual ranged-tail item field required')
                return fieldRead(read, weapon, key)
              },
              complexity: () => {
                check(weapon, 'actual ranged-tail item complexity required')
                return fieldRead(read, weapon, 0x60)
              },
              wearerType: () => fieldRead(read, actor!, 0x14f),
              aptitude: missing('465E30 defender ranged-tail aptitude'),
            })
          },
        })
      })
    },
    standing: c => attackBody(c, 'standing'),
    finish: c => {
      validate(c)
      check(
        c.frame.goal === 19 && readOriginalAttackGoalTable(19).rows[c.state.currentState]?.callback === 0x432d50,
        'actual defender finish callback required',
      )
      return originalAttackFinish({
        guard: body => draft.guard(body),
        sourceId: () => actor!.sourcePath,
        assertionFailed: missing('defender finish assertion'),
      })
    },
    repeatAttack: c => {
      validate(c)
      check(
        c.frame.goal === 19 && readOriginalAttackGoalTable(19).rows[c.state.currentState]?.callback === 0x429760,
        'actual defender repeat callback required',
      )
      return withRead(read => {
        const entity = (id: string | null) => {
            validate(c)
            check(id === actor!.sourcePath || id === target!.sourcePath, 'actual defender repeat operand required')
            return id === actor!.sourcePath ? actor! : target!
          },
          field = (id: string | null, key: Parameters<typeof read.intField>[1]) => fieldRead(read, entity(id), key)
        return originalAttackAutoRepeat({
          guard: body => draft.guard(body),
          sourceId: () => actor!.sourcePath,
          targetId: () => target!.sourcePath,
          assertionFailed: missing('defender repeat assertion'),
          combatMode: id => readOriginalCombatMode(id, { guard: body => draft.guard(body), intField: field }),
          isPc: id => (id !== null && field(id, 0x14f) === 15 ? 1 : 0),
          autoAttack: missing('defender PC auto-attack policy'),
          intField: field,
          isDead: id => (originalCritterIsDead(resourcesRead(read, entity(id)).hitPoints) ? 1 : 0),
          isBusted: missing('defender repeat busted target'),
          slotFlags: () => c.state.flags,
          turnBased: () => {
            validate(c)
            check(
              o.realtime === true && !_self._p_attackActionAccounting.active,
              'actual realtime defender repeat accounting required',
            )
            return 0
          },
          setPathWordCE0: missing('defender PC repeat path reset'),
          setSlotFlags: missing('defender PC repeat flags'),
        })
      })
    },
    cleanupRoot: c => {
      const selected = () => {
        validate(c)
        check(
          readOriginalAttackGoalTable(c.frame.goal).rows[14]!.callback === 0x42b090 &&
            ['pop-cleanup', 'second-pop-cleanup', 'forward-cleanup', 'reverse-cleanup'].includes(
              c.state.process?.phase ?? '',
            ),
          'actual defender root cleanup table row14 required',
        )
      }
      selected()
      return withRead(read => {
        const owner = _self._p_actorAnimation,
          enrollment = _self._p_actorRotationEnrollments.get(actor!.sourcePath)
        check(
          owner && enrollment?.kind === 'native-impact' && enrollment.actor === actor,
          'defender cleanup requires its genuine animation owner',
        )
        const source = (id: string | null) => {
            selected()
            check(id === actor!.sourcePath, 'actual defender cleanup actor required')
          },
          field = (id: string | null, key: Parameters<typeof read.intField>[1]) => {
            source(id)
            return fieldRead(read, actor!, key)
          },
          write = (id: string | null, word: number, screenOffset?: readonly [number, number]) => {
            source(id)
            if ((field(id, 0x13) & 1) !== 0) return
            check(
              !_self._p_defenderAttackBodyWord &&
                !_self._p_defenderSelectionWord &&
                !_self._p_defenderFacing &&
                !_self._p_npcImpactFacing &&
                !_self._p_npcImmediateAiInputs,
              'actual exclusive defender cleanup writer required',
            )
            const grant = animationFreeze({}),
              claim = animationFreeze({
                grant,
                owner,
                actor: actor!,
                word: word >>> 0,
                ...(screenOffset ? { screenOffset } : {}),
                draft,
                read,
                work: w,
                validate: selected,
              })
            _self._p_defenderAttackBodyWord = claim
            try {
              if (screenOffset) stageAuthorityOriginalActorAttackOffset(owner, _self, grant, draft)
              else stageAuthorityOriginalActorAttackBody(owner, _self, grant, draft)
            } finally {
              _self._p_defenderAttackBodyWord = null
            }
          }
        return originalAttackCleanup({
          guard: body => draft.guard(body),
          processingMode: () => {
            selected()
            check(
              _self._p_attackProcessingGate.profile === 'fresh-headless-native-processing-gate-v1',
              'actual defender cleanup processing gate required',
            )
            return _self._p_attackProcessingGate.value
          },
          legacyNetworkFlags: () => {
            selected()
            return _self._p_attackRangedEnvironment.multiplayerFlags
          },
          sourceId: () => actor!.sourcePath,
          slotFlags: () => {
            selected()
            return c.state.flags
          },
          intField: field,
          concealed: id => {
            const type = field(id, 0x14f)
            return type === 15 || type === 16 ? field(id, 0xda) & 1 : 0
          },
          setCurrentAid: (id, word) => write(id, word),
          setScreenOffset: (id, x, y) => {
            source(id)
            check(x === 0 && y === 0, 'actual defender cleanup zero offset required')
            if ((field(id, 0x13) & 1) !== 0) return
            // The temporary005DE6E4 lift belongs to Floating movement. This
            // stationary defender owns no such movement; never erase its lift.
            check((field(id, 0x14) & 2) === 0, 'Floating cleanup requires its actual vertical owner')
            check(
              (field(id, 0x13) & 0x200008) === 0,
              'defender offset hooks require their defining light/special owners',
            )
            write(id, field(id, 1), animationFreeze([x, y]) as readonly [number, number])
          },
          sendLegacyUpdate: missing('defender cleanup legacy packet'),
          assertionFailed: missing('defender cleanup assertion'),
        })
      })
    },
    resetPathOnPop: (c, control) => {
      validate(c)
      const scratch = w.plan.readScratch(row.common.key),
        path = { ...scratch.path }
      if ((control & 0x01000000) === 0) path.maximumSteps = 0
      if (control & 0x02000000) path.flags = 1
      w.plan.stageScratch(row.common.key, animationFreeze({ ...scratch, path: animationFreeze(path) }))
    },
    resetPathOnTerminate: c => {
      validate(c)
      const scratch = w.plan.readScratch(row.common.key)
      w.plan.stageScratch(
        row.common.key,
        animationFreeze({
          ...scratch,
          path: animationFreeze({ ...scratch.path, ownerDepth: -1, flags: (scratch.path.flags | 1) >>> 0 }),
        }),
      )
    },
    goalAdded: c => {
      validate(c)
      check(
        readOriginalAttackGoalTable(c.frame.goal).header[4] === 0,
        'defender added goal requires its native flag owner',
      )
      activeGoalsBox.value += _self._p_npcAttackContribution(row.data, c.state, c.frame.goal)
    },
    goalRemoved: c => {
      validate(c)
      const contribution = _self._p_npcAttackContribution(row.data, c.state, c.frame.goal)
      check(activeGoalsBox.value >= contribution, 'defender active-goal contribution underflow')
      activeGoalsBox.value -= contribution
    },
    rawInterruptMode: id => {
      live()
      check(
        id === actor!.sourcePath && o.realtime === true && !_self._p_animationRestore,
        'actual realtime defender cleanup mode required',
      )
      return 0
    },
    cancelAnimationEvents: id => {
      live()
      check(
        id === actor!.sourcePath && row.state.process?.phase === 'cancel-events',
        'actual defender cancellation event required',
      )
      w.plan.cancelEvents(row.common.key)
    },
    freeSlot: id => {
      live()
      check(
        id === actor!.sourcePath && row.state.process?.phase === 'finish',
        'actual defender logical retirement required',
      )
      if (row.state.flags & 1)
        for (const frame of row.state.frames) {
          const contribution = _self._p_npcAttackContribution(row.data, row.state, frame.goal)
          check(activeGoalsBox.value >= contribution, 'defender surviving-frame contribution underflow')
          activeGoalsBox.value -= contribution
        }
      check(activeGoalsBox.value === 0, 'defender surviving-frame contributions were not fully retiredBox.value')
    },
    afterInterrupt: id => {
      live()
      check(
        id === actor!.sourcePath && readOriginalNpcAttackLifecycle(row.state) === 'post-interrupt',
        'actual defender post-interrupt continuation required',
      )
      check(
        !retiredBox.value && activeGoalsBox.value === 0,
        'defender must retire exactly once after all goal contributions are removed',
      )
      //44CF20 precedes4B4320. Retire in this same transaction before any
      //constructor query or first-free allocation. Keep the captured actor
      //leases alive through publication/undo, independently of slot reuse.
      w.plan.finishEvent(row.common.key)
      w.plan.release(row.common.key)
      w.npcAttacksAfter = animationFreeze(w.npcAttacksAfter.filter(cell => cell !== row))
      retiredBox.value = true
      live()
      withRead(read => {
        _self._p_afterNpcAnimationInterrupt(w, actor!, read, draft, live, missing)
        return 0
      })
    },
    budgetInterrupt: missing('defender callback budget'),
  }
  const process = row.state.process,
    result = stepOriginalAttackGoalRun(
      row.state,
      process?.animationMs ?? w.plan.view().clockNative,
      process?.scheduleBase ?? 'current',
      host,
    )
  if (!retiredBox.value) {
    const scratch = w.plan.readScratch(row.common.key)
    if (scratch.frameIntervalMs !== result.state.frameIntervalMs)
      w.plan.stageScratch(
        row.common.key,
        animationFreeze({ ...scratch, frameIntervalMs: result.state.frameIntervalMs }),
      )
  }
  if (result.status === 'ended') {
    check(
      !result.state.active && result.state.process === null && activeGoalsBox.value === 0,
      'defender completion requires its finished post-interrupt effects',
    )
    if (external) {
      check(!retiredBox.value, 'external defender cleanup retiredBox.value twice')
      w.plan.release(row.common.key)
      w.npcAttacksAfter = animationFreeze(w.npcAttacksAfter.filter(cell => cell !== row))
      retiredBox.value = true
    } else check(retiredBox.value, 'defender completion requires its physical retirement before post-interrupt')
    live()
  } else {
    const next: NpcAttackCell = animationFreeze({ ...row, state: result.state, activeGoalsBox })
    _self._p_assertNpcAttackCell(next, w.plan.cells())
    w.npcAttacksAfter = animationFreeze(w.npcAttacksAfter.map(cell => (cell === row ? next : cell)))
    if (result.status === 'scheduled') {
      w.plan.schedule(row.common.key, result.state.dueNative)
      w.plan.finishEvent(row.common.key)
    }
  }
  return result
}
