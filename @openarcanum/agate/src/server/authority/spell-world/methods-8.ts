import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  withAuthoritySourceDefenderInputs,
  type AuthoritySourceDefenderReadScope,
} from '../AuthoritySourceDefenderInputs'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  admitOriginalNpcAi,
} from '../OriginalNpcAiEligibility'
import {
  readAuthorityResourceSourcePcDamageBonus,
  readAuthorityResourceSourcePcCriticalHitChart,
} from '../AuthorityResources'
import {
  rollOriginalWeaponDamage,
} from '../../combat/OriginalRangedAttack'
import {
  originalAttackCostFromWeaponSpeed,
} from '../../combat/OriginalAttackCost'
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
  notifyOriginalCombatImpact,
  type OriginalImpactNotificationHost,
} from '../../combat/OriginalImpactNotification'
import {
  notifyOriginalNpcImpactTarget,
  rememberOriginalNpcHostileGroup,
  reactOriginalNpcToThreat,
  readOriginalNpcThreatState,
  readOriginalNpcGroupStrength,
  shouldOriginalNpcFlee,
} from '../../combat/OriginalNpcImpactReaction'
import {
  originalNpcHpPercentage,
} from '../OriginalNpcRecovery'
import {
  changeOriginalNpcCombatMode,
} from '../../combat/OriginalNpcCombatMode'
import {
  ensureOriginalNpcReactionActor,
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
  type OriginalDamagePreparation,
} from '../../combat/OriginalDamagePreparation'
import {
  resolveOriginalCriticalHitEffects,
  resolveOriginalCriticalMiss,
  originalConstitutionSavingThrow,
  type OriginalCriticalEffectsHost,
} from '../../combat/OriginalCriticalEffects'
import {
  applyAuthorityNativeNpcPcStrikeDamage,
  type AuthorityNativeNpcDamageApplication,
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
  originalSocialInt,
  originalSocialActor,
  originalSocialArray,
  originalSocialReference,
} from '../../dialogue/OriginalSocialCatalog'
import {
  readOriginalNpcImpactMemoryActor,
  writeOriginalNpcLastAttacker,
  appendOriginalNpcHostility,
} from '../OriginalNpcImpactMemory'
import {
  initializeOriginalCombatContext,
} from '../../combat/OriginalAttackAnimation'
import {
  originalSourceCombatSkillFacts,
  originalNpcCombatSkillChance,
  readOriginalCombatSkillId,
} from '../../combat/OriginalSourceCombatSkill'
import {
  performOriginalCombatSkill,
  type OriginalCombatSkillHost,
} from '../../combat/OriginalCombatSkill'
import {
  processOriginalMeleeAttack,
} from '../../combat/OriginalMeleeAttack'
import {
  originalCritterArmorClass,
  originalNpcArmorClassStat,
} from '../../combat/OriginalArmorClass'
import {
  refreshOriginalPointObjectColor,
  originalObjectBrightness24,
} from '../OriginalObjectColor'
import {
  readOriginalLeaderGroupStrength,
} from '../OriginalPartyGroup'
import {
  captureAuthorityStaticReferenceRouteScope,
  assertAuthorityStaticReferenceRouteScope,
  queryAuthorityStaticReferenceRouteScopeRectangleRows,
  disposeAuthorityStaticReferenceRouteScope,
} from '../AuthorityStaticReferenceQueries'
import {
  readAuthorityResourceSourceEffectCount,
  readAuthorityResourceSourceSpecialFold,
  readAuthorityResourceSourceNpcPerception,
} from '../AuthorityResources'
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
  notifyOriginalNpcWitnessAlarm,
} from '../../combat/OriginalNpcWitnessAlarm'
import {
  originalNpcProtection,
} from '../../combat/OriginalNpcRelations'
import {
  stageOriginalSocialNpcWitnessFlags,
} from '../OriginalConversationState'
import {
  readOriginalNpcWitnessField,
} from '../OriginalNpcWitnessFields'
import {
  originalCritterSightDistance,
  originalCritterHearingDistance,
  originalCritterFacesDirection,
  type OriginalCritterPerceptionHost,
} from '../../combat/OriginalCritterPerception'
import type {
  OriginalCombatContext,
} from '../../combat/OriginalCombatContext'
import {
  withAuthorityOriginalSourceAttackInputs,
  assertAuthorityOriginalSourceAttackInputsClosed,
  type AuthorityOriginalSourceAttackWornSlot,
  type AuthorityOriginalSourceAttackReadScope,
} from '../AuthorityOriginalSourceAttackInputs'
import {
  readOriginalRouteTerrainExterior,
} from '../OriginalItemBirthTerrain'
import {
  originalWeaponDamageRange,
} from '../../combat/OriginalWeaponDamage'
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
  applyAuthoritySourcePcSelfMeleeDamage,
} from '../AuthoritySourcePcScriptDamage'
import {
  originalUnarmedMaterialInjury,
} from '../../combat/OriginalWeaponDamage'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthoritySourceGroundOrder from '../AuthoritySourceGroundOrder'

import {
  readAuthorityOriginalActorAnimationAttackConflict,
  readAuthorityOriginalActorAnimationHeader12Zero,
} from '../AuthorityOriginalActorAnimation'
import {
  readAuthorityEditorDefenderPointLightInputs,
} from '../AuthorityEditorSpellAdmissionWorld'
import {
  readOriginalActorGoalPriority,
  findOriginalActorCompatibleGoal,
} from '../OriginalActorGoalSlots'
import type Entity from '../../../shared/entity/Entity'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import {
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
} from '../../../shared/entity/Manager'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import {
  initializeOriginalActorGoalData,
  patchOriginalAttackGoalTarget,
  patchOriginalAttackGoalSound,
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import {
  readOriginalAttackGoalState,
  readOriginalAttackReleaseScope,
  type OriginalAttackGoalContext,
} from '../OriginalAttackGoalRun'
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
  ActorEntity,
} from '../AuthorityTypes'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import {
  peekAuthorityOriginalCurrentAid,
} from '../AuthorityOriginalCurrentAid'
import {
  readAuthorityOriginalSpellHealModifiers,
  readAuthorityOriginalSourcePcMelee,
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
  animationFreeze,
  animationReferenceHandle,
  animationReferenceResolve,
  check,
  npcCaptureLive,
  type AnimationWork,
  type AuthorityOriginalDefenderRayScene,
  type NpcAttackRegistrationObservation,
  type NpcAttackSubmission,
  type NpcRegistrationCapturePin,
  type PcActionCell,
} from './support'
import {
  attackLightAmbientRead,
  attackNativeOwners,
  attackObjectColorRead,
  attackObjectColorStage,
  attackPerceptionTrace,
  attackPointLightRead,
  impactGroundRevision,
  impactReferenceRow,
  pcAttackRequestGroundRows,
  pcStrikeServices,
  sourcePcUnarmedAttackParameters,
} from '../AuthorityOriginalSpellWorld'

export function _m__p_releasePcStrike(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  row: PcActionCell,
  c: OriginalAttackGoalContext,
  draft: ScriptTransactionDraft,
): number {
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    inv = _self._p_pcStrikeInvocation,
    pc = o.player,
    target = o.target
  _self._p_assertPcStrikeExecution(pc, draft)
  const selected = row.pins
    .find(pin => pin.handle.low === c.frame.target.low && pin.handle.high === c.frame.target.high)
    ?.actor.deref()
  if (!pair && selected && _self._p_actorRotationEnrollments.get(selected.sourcePath)?.kind === 'source-defender') {
    check(
      inv?.context === c && inv.cell === row && inv.work === w,
      'actual selected independent strike callback required',
    )
    const result = _self._p_releaseIndependentNpcMelee(selected, draft)
    if (readAuthorityResourceActor(o.resources, pc, draft).life === 'dead') c.state.flags = (c.state.flags | 2) >>> 0
    return result
  }
  if (!pair || selected !== target)
    throw Object.assign(
      new Error('Original PC release: selected defender damage/reaction services require their defining owners'),
      {
        code: 'UNSUPPORTED_SOURCE_PC_RELEASE',
        operation: 'selected defender damage/reaction services',
        actorId: pc.sourcePath,
        targetId: selected?.sourcePath,
        goal: c.frame.goal,
        row: c.state.currentState,
      },
    )
  let marked: null | {
    state: OriginalAttackGoalContext['state']
    frame: OriginalAttackGoalContext['frame']
    token: object
    requesting: boolean
    cell: PcActionCell | null
  } = null
  const live = () => {
      check(
        pair &&
          inv &&
          _self._p_pcStrikeInvocation === inv &&
          inv.context === c &&
          inv.cell === row &&
          inv.work === w &&
          inv.draft === draft &&
          c.frame.goal === 19 &&
          c.state.currentState === 7,
        'actual PC42A630 release required',
      )
      _self.assertPcStrikeServices(pc, draft)
      if ((c.state.flags & 3) === 1) readOriginalAttackReleaseScope(c)
      else
        check(
          (c.state.flags & 3) === 3 &&
            c.state.process?.phase === 'callback' &&
            c.frame === c.state.frames[c.depth] &&
            marked &&
            marked.state === c.state &&
            marked.frame === c.frame &&
            marked.token === inv.token &&
            ((marked.requesting && _self._p_pcSelfMeleeDamage?.releaseToken === inv.token) ||
              (marked.cell && w.pcActionsAfter.includes(marked.cell))),
          'actual private marked-release continuation required',
        )
    },
    missing = (operation: string): never => {
      live()
      throw Object.assign(new Error('Original PC release: ' + operation + ' requires its defining owner'), {
        code: 'UNSUPPORTED_SOURCE_PC_RELEASE',
        operation,
        actorId: pc.sourcePath,
        targetId: target.sourcePath,
      })
    }
  live()
  // The retained Input owns immutable NPC metadata and the target's current
  // view. It grants no PC mutation, actor substitution or Native invocation.
  let metadataRead: AuthorityOriginalSourceAttackReadScope | undefined
  const withMetadata = <T>(query: (read: AuthorityOriginalSourceAttackReadScope) => T): T => {
    live()
    if (metadataRead) return query(metadataRead)
    return withAuthorityOriginalSourceAttackInputs(
      pair!.inputs,
      draft,
      read => {
        check(
          read.actor() === pair!.actor && read.target() === target && target !== pc,
          'actual NPC metadata read tuple required',
        )
        metadataRead = read
        try {
          return query(read)
        } finally {
          metadataRead = undefined
        }
      },
      target,
    )
  }
  // Pure defender reads no longer borrow the NPC attacker's input scope.
  // Physical callbacks above retain their existing genuine Native claims.
  const defenderServer = pair!.server.deref()
  check(defenderServer, 'actual defender Server retired')
  const defenderRead = <T>(
    query: (
      read: Pick<
        AuthoritySourceDefenderReadScope,
        'intField' | 'intArrayField' | 'location' | 'targetWorn' | 'controlledPcFlags'
      >,
    ) => T,
  ): T => {
    live()
    if (metadataRead) return query(metadataRead)
    return withAuthoritySourceDefenderInputs(_self, defenderServer, target, draft, query)
  }
  const read: Pick<
    AuthoritySourceDefenderReadScope,
    'intField' | 'intArrayField' | 'location' | 'targetWorn' | 'controlledPcFlags'
  > = {
    intField: (who, key) => defenderRead(r => r.intField(who, key)),
    intArrayField: (who, key, index) => defenderRead(r => r.intArrayField(who, key, index)),
    location: who => defenderRead(r => r.location(who)),
    targetWorn: slot => defenderRead(r => r.targetWorn(slot)),
    controlledPcFlags: () => defenderRead(r => r.controlledPcFlags()),
  }
  {
    const witnessPins = new Map<AuthorityEntity, { pin: NpcRegistrationCapturePin; open: boolean }>(),
      witnessPin = (who: AuthorityEntity) => {
        let held = witnessPins.get(who)
        if (held) return held.pin
        const pin = _self._p_npcCapturePin(who),
          row = { pin, open: true },
          close = () => {
            if (row.open) {
              row.open = false
              disposeManagerPlanningAllocation(o.manager, pin.allocation)
              disposeAuthorityRawPlanningData(pin.raw)
            }
          }
        const review = () => {
          check(row.open && _self._p_animationWork === w, 'PC witness read expired')
          assertManagerPlanningAllocation(o.manager, pin.allocation, who as unknown as Entity, o.manager.entities)
          assertAuthorityRawPlanningData(pin.raw)
        }
        try {
          draft.enlist({ preflightApply: review, apply() {}, rollback: close, publish: close, discard: close })
          witnessPins.set(who, row)
          return pin
        } catch (error) {
          close()
          throw error
        }
      }
    const raw = createAuthorityRawPlanningData(),
      known = new Map<string, AuthorityEntity>([
        [pc.sourcePath, pc],
        [target.sourcePath, target],
      ]),
      actor = (id: string | null) => {
        live()
        check(id !== null && known.has(id), 'actual PC release operand required')
        return known.get(id)!
      },
      inputs = () => _self.sourcePcUnarmedAttackParameters(pc, draft),
      field = (id: string | null, key: number): number => {
        const who = actor(id)
        if (who !== pc && who !== target) {
          const pin = witnessPin(who)
          return readOriginalNpcWitnessField(pin.raw, who, key)
        }
        if (who !== pc) {
          if (key === 0xda) return _self.sourceActorWords(o.resources, who, draft).critterFlags | 0
          if (key === 0xdb) return _self.sourceActorWords(o.resources, who, draft).critterFlags2 | 0
          return read.intField(who, key)
        }
        const words = _self.sourceActorWords(o.resources, pc, draft),
          state = readOriginalSpellActorState(o.resources, pc, draft)
        if (key === 1) return peekAuthorityOriginalCurrentAid(owned.aid, pc, draft) | 0
        if (key === 0x13) return state.objectFlags | 0
        if (key === 0x14f) return 15
        if (key === 0x14) return words.spellFlags | 0
        if (key === 0xda) return words.critterFlags | 0
        if (key === 0xdb) return words.critterFlags2 | 0
        const part = (name: string) => readAuthorityRawPlanningField(raw, pc, name)
        if (key === 0x101) return readAuthorityRawPlanningField(raw, part('pc'), 'background') as number
        if (key === 0x21) return readAuthorityRawPlanningField(raw, part('base'), 'soundEffect') as number
        if (key === 0x1e) return readAuthorityRawPlanningField(raw, part('base'), 'material') as number
        if (key === 0xe3) return readAuthorityResourceSourcePcCriticalHitChart(o.resources, pc, draft)
        if (key === 0xfd) return read.controlledPcFlags()
        if (key === 0x16) return readAuthorityRawPlanningField(raw, part('base'), 'nameIndex') as number
        return missing('PC field ' + key.toString(16))
      },
      at = (id: string | null) => readOriginalSpellActorState(o.resources, actor(id), draft).location,
      life = (id: string | null) => readAuthorityResourceActor(o.resources, actor(id), draft),
      worn = (id: string | null, slot: number) => {
        if (actor(id) === pc) {
          inputs()
          return null
        }
        check(actor(id) === target && slot >= 1000 && slot <= 1008, 'actual target worn slot required')
        const item = read.targetWorn(slot as AuthorityOriginalSourceAttackWornSlot)
        if (item) known.set(item.sourcePath, item)
        return item
      },
      random = (minimum: number, maximum: number) => {
        live()
        check(draft.randomProfile() === 'original-lcg15-v1', 'actual PC release RNG required')
        return draft.random(minimum, maximum)
      },
      muted = () => {
        live()
        check(
          _self.sourceCombatState(draft).nativeLocalPc === null &&
            _self.sourceCombatState(draft).audioInitialized === 0,
          'actual headless PC release audio required',
        )
      },
      sound = (event: 2 | 3 | 4 | 5 | 6) =>
        event === 2 || event === 3
          ? originalAttackReleaseSound({ guard: fn => draft.guard(fn), intField: field }, null, event)
          : originalImpactSound(
              {
                guard: fn => draft.guard(fn),
                intField: field,
                worn: (id, slot) => worn(id, slot)?.sourcePath ?? null,
                effectiveItemWeight: () => missing('equipped impact weight'),
                lookupSound: () => {
                  muted()
                  return 16
                },
                random,
              },
              null,
              pc.sourcePath,
              recipient(packet!).sourcePath,
              event,
            ),
      canAct = (id: string | null) => {
        const who = actor(id),
          r = life(id)
        return (
          originalCritterCanAct(who, {
            guard: fn => draft.guard(fn),
            objectFlags: () => field(id, 0x13),
            objectType: () => field(id, 0x14f),
            critterFlags: () => field(id, 0xda),
            spellFlags: () => field(id, 0x14),
            currentHp: () => r.hitPoints,
            currentFatigue: () => r.fatiguePoints,
          }) !== 0
        )
      },
      social = o.social,
      caps = new Map<
        string,
        { cap: OriginalSocialPlanningLeader; open: boolean; before: ReturnType<typeof readOriginalSocialCombatLinks> }
      >(),
      canonical = (id: string | null) => (id === pc.id ? pc.sourcePath : id),
      link = (id: string | null) => {
        const who = actor(id),
          key = who === pc ? pc.id : who.sourcePath
        let held = caps.get(key)
        if (!held) {
          const cap = captureOriginalSocialCombatLinks(
              social,
              { map: o.map, player: pc, catalog: o.catalog, engine: o.scripts.engine },
              draft,
              key,
            ),
            before = readOriginalSocialCombatLinks(social, cap, draft),
            row = { cap, open: true, before }
          held = row
          const close = () => {
            if (row.open) {
              row.open = false
              disposeOriginalSocialPlanningLeader(social, row.cap)
            }
          }
          try {
            draft.enlist({
              preflightApply: () => {
                check(row.open && _self._p_animationWork === w && _self._p_options === o, 'PC release party view expired')
                check(
                  JSON.stringify(readOriginalSocialCombatLinks(social, row.cap, draft)) === JSON.stringify(before),
                  'PC release party links changed',
                )
              },
              apply() {},
              rollback: close,
              publish: close,
              discard: close,
            })
            caps.set(key, row)
          } catch (error) {
            close()
            throw error
          }
        }
        return held
      },
      links = (id: string | null) => {
        const row = link(id),
          value = readOriginalSocialCombatLinks(social, row.cap, draft)
        return {
          leaderId: canonical(value.leaderId),
          pcLeaderId: canonical(value.pcLeaderId),
          followerIds: value.followerIds.map(id => canonical(id)!),
        }
      },
      npcFlags = (id: string | null) => readOriginalSocialCombatNpcFlags(social, link(id).cap, draft).npcFlags,
      changeSocial = (body: () => void) => {
        const rows = [...caps.values()]
        for (const r of rows) {
          check(r.open, 'PC release Social prefix expired')
          r.open = false
          disposeOriginalSocialPlanningLeader(social, r.cap)
        }
        body()
        for (const [key, r] of caps) {
          r.cap = captureOriginalSocialCombatLinks(
            social,
            { map: o.map, player: pc, catalog: o.catalog, engine: o.scripts.engine },
            draft,
            key,
          )
          r.open = true
          check(
            JSON.stringify(readOriginalSocialCombatLinks(social, r.cap, draft)) === JSON.stringify(r.before),
            'PC release transition changed party links',
          )
        }
      },
      stageFlags = (id: string | null, value: number, operation?: 'clear-override') => {
        check(actor(id) === target && !_self._p_npcWitnessMode, 'actual PC release NPC flag target required')
        const before = npcFlags(id),
          mode = {
            work: w,
            draft,
            actor: target,
            source: pc,
            validate: live,
            slot: null,
            flag: { before, after: value >>> 0, operation },
            nativeStatus: null,
          }
        _self._p_npcWitnessMode = mode
        try {
          changeSocial(() => stageOriginalSocialNpcWitnessFlags(social, _self, target, draft))
        } finally {
          _self._p_npcWitnessMode = null
        }
      },
      memory = () => readOriginalNpcImpactMemoryActor(w.npcMemoryAfter, target.sourcePath),
      packetAi = () => {
        const index = read.intField(target, 0x11a),
          row = o.catalog.aiPackets.rows.find(row => row.id === index)
        check(row && row.values.length === 17, 'actual PC target AI packet required')
        return row.values
      },
      reaction = () => (memory().hostileIds.includes(pc.sourcePath) ? 0 : missing('nonhostile reaction')),
      seed = () => {
        const source = originalSocialActor(o.catalog, target.sourcePath)
        return {
          id: target.sourcePath,
          critterFlags: originalSocialInt(source, 'CRITTER_FLAGS') >>> 0,
          combatFocusId: originalSocialReference(source, 'NPC_COMBAT_FOCUS'),
          fleeingFromId: originalSocialReference(source, 'CRITTER_FLEEING_FROM'),
        }
      },
      current = () => w.npcReactionAfter.actors.find(r => r.id === target.sourcePath) ?? seed(),
      groupHost = {
        guard: <T>(fn: () => T) => draft.guard(fn),
        objectType: (id: string) => field(id, 0x14f),
        pcGroup: (id: string) => {
          check(
            actor(id) === pc && _self._p_attackRangedEnvironment.multiplayerFlags === 0,
            'actual offline PC release party required',
          )
          return animationFreeze([pc.sourcePath])
        },
        directFollowers: (id: string) => links(id).followerIds,
        effectiveLevel: (id: string) => {
          if (actor(id) === pc) {
            const state = o.progression.stateForDraft(draft)
            check(state && !state.creation, 'actual PC release progression level required')
            return state.level
          }
          return readAuthorityResourceSourceNpcLevel(o.resources, actor(id), draft)
        },
      },
      group = (id: string | null) =>
        readOriginalNpcGroupStrength(
          {
            guard: groupHost.guard,
            objectType: who => field(who, 0x14f),
            leader: who => links(who).leaderId,
            effectiveLevel: who => {
              check(who !== null, 'actual release group member required')
              return groupHost.effectiveLevel(who)
            },
            leaderGroup: who => {
              check(who !== null, 'actual release group leader required')
              return readOriginalLeaderGroupStrength(groupHost, who)
            },
          },
          id,
        ),
      transition = (who: string | null, requested: 0 | 1 | 2 | 3, from: string | null, captureSound = false) => {
        check(actor(who) === target && actor(from) === pc, 'actual PC release NPC mode pair required')
        const mode = {
          work: w,
          draft,
          actor: target,
          source: pc,
          validate: live,
          slot: null as 13 | 14 | null,
          flag: null as { before: number; after: number } | null,
          nativeStatus: null,
        }
        check(!_self._p_npcWitnessMode, 'PC threat transition is nonreentrant')
        _self._p_npcWitnessMode = mode
        try {
          return changeOriginalNpcCombatMode(
            {
              guard: fn => draft.guard(fn),
              multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
              intField: (id, k) => (k === 0x118 ? npcFlags(id) : field(id, k)),
              setIntField: (id, key, value) => {
                check(actor(id) === target, 'actual PC threat mode target required')
                if (key === 0xda) {
                  w.npcReactionAfter = ensureOriginalNpcReactionActor(w.npcReactionAfter, seed())
                  w.npcReactionAfter = updateOriginalNpcReactionActor(w.npcReactionAfter, target.sourcePath, {
                    critterFlags: value,
                  })
                } else {
                  const before = npcFlags(id)
                  mode.flag = { before, after: value >>> 0 }
                  try {
                    changeSocial(() => stageOriginalSocialNpcWitnessFlags(social, _self, target, draft))
                  } finally {
                    mode.flag = null
                  }
                }
              },
              setObjectField: (id, key, value) => {
                check(actor(id) === target && value === pc.sourcePath, 'actual PC threat focus required')
                w.npcReactionAfter = ensureOriginalNpcReactionActor(w.npcReactionAfter, seed())
                w.npcReactionAfter = updateOriginalNpcReactionActor(
                  w.npcReactionAfter,
                  target.sourcePath,
                  key === 0xe6 ? { fleeingFromId: value } : { combatFocusId: value },
                )
              },
              leader: id => links(id).leaderId,
              leaderHasTrait: () => missing('leader trait7'),
              combatAiEnabled: () => {
                live()
                return true
              },
              speechCallbackEnabled: () => false,
              canAct,
              surrenderSpeech: () => missing('surrender speech'),
              stopCombat: () => missing('NPC combat exit'),
              combatScript: (id, from, event) => {
                check(
                  actor(id) === target && actor(from) === pc && mode.slot === null,
                  'actual PC threat combat script required',
                )
                mode.slot = event
                try {
                  invokeAuthorityNpcCombatEvent(o.scripts, _self, draft)
                } finally {
                  mode.slot = null
                }
              },
              actorSound: () => missing('NPC combat sound'),
              reaction,
              hostilityThreshold: () => packetAi()[10]!,
              adjustReaction: () => missing('NPC reaction writer'),
            },
            who,
            requested,
            from,
            captureSound,
          )
        } finally {
          _self._p_npcWitnessMode = null
        }
      },
      threat = (id: string | null, source: string | null) => {
        check(actor(id) === target && actor(source) === pc, 'actual PC target threat pair required')
        reactOriginalNpcToThreat(
          {
            guard: fn => draft.guard(fn),
            isDead: who => originalCritterIsDead(life(who).hitPoints),
            currentState: who =>
              readOriginalNpcThreatState(
                {
                  guard: fn => draft.guard(fn),
                  intField: (id, k) => (k === 0x118 ? npcFlags(id) : field(id, k)),
                  objectField: (_id, k) => (k === 0xe6 ? current().fleeingFromId : current().combatFocusId),
                },
                who,
              ),
            preferredTarget: (_id, prior, incoming) =>
              prior === incoming ? incoming : missing('existing target comparison'),
            focusOutOfRange: () => missing('existing focus pursuit'),
            canAct,
            speakSurrenderResponse: () => missing('surrender speech'),
            requestSurrenderResponse: () => missing('surrender goal25'),
            selectThreatResponse: (who, from) => {
              const flee = shouldOriginalNpcFlee(
                {
                  guard: fn => draft.guard(fn),
                  critterFlags: a => field(a, 0xda),
                  spellFlags: a => field(a, 0x14),
                  packet: () => ({
                    ownHealthThreshold: packetAi()[0]!,
                    groupStrengthDifference: packetAi()[1]!,
                    groupLevelDifference: packetAi()[2]!,
                    targetHealthThreshold: packetAi()[3]!,
                  }),
                  healthRating: a => {
                    const r = life(a)
                    return originalNpcHpPercentage(r.hitPoints, r.maxHitPoints)
                  },
                  groupStrength: group,
                },
                who,
                from,
              )
              transition(who, flee ? 2 : 1, from)
            },
            addTurnBasedActor: () => {
              live()
              check(
                o.realtime === true && !_self._p_attackActionAccounting.active,
                'actual realtime PC threat gate required',
              )
            },
          },
          id,
          source,
        )
      },
      notification = (from: string | null, to: string | null, loudness: number, redirected: boolean) => {
        check(
          actor(from) === pc && actor(to) === target && loudness === 1 && !redirected,
          'actual unarmed PC loudness required',
        )
        const h: OriginalImpactNotificationHost = {
          guard: fn => draft.guard(fn),
          intField: (id, key) => (key === 0x118 ? npcFlags(id) : field(id, key)),
          isDead: id => originalCritterIsDead(life(id).hitPoints),
          isSleeping: id =>
            originalCritterIsSleeping(actor(id), {
              guard: fn => draft.guard(fn),
              objectType: () => field(id, 0x14f),
              critterFlags: () => field(id, 0xda),
            }),
          wake: () => missing('target wake'),
          multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
          leader: id => links(id).leaderId,
          pcLeader: id => links(id).pcLeaderId,
          isResting: id => (field(id, 0xda) & 1) !== 0,
          stopPartyResting: () => missing('party rest'),
          followers: id => links(id).followerIds,
          notifyFollower: () => missing('follower response'),
          notifyNpcFromObject: () => missing('noncritter notification'),
          setNpcFlags: (id, value) => stageFlags(id, value, 'clear-override'),
          notifyNpcTarget: (to, from, type, quiet) => {
            check(type === 15 && quiet === 0, 'actual PC recipient response required')
            notifyOriginalNpcImpactTarget(
              {
                guard: fn => draft.guard(fn),
                direction: (a, b) => originalSpellRotationBetween(at(a), at(b)),
                requestFacing: (id, direction) =>
                  withMetadata(actualRead => {
                    check(
                      actor(id) === target && _self._p_actorAnimation && !_self._p_pcStrikeRecipientFacing,
                      'actual PC strike recipient facing required',
                    )
                    const owner = _self._p_actorAnimation,
                      claim = { owner, actor: target, draft, work: w, read: actualRead, validate: live }
                    _self._p_pcStrikeRecipientFacing = claim
                    try {
                      return owner.requestTurn(id, direction, draft).nativeReturn
                    } finally {
                      _self._p_pcStrikeRecipientFacing = null
                    }
                  }),
                leader: h.leader,
                areAllies: () => missing('allied recipient'),
                setLastAttacker: (id, from) => {
                  check(actor(id) === target && actor(from) === pc, 'actual PC last attacker required')
                  memory()
                  w.npcMemoryAfter = writeOriginalNpcLastAttacker(w.npcMemoryAfter, id!, from!)
                },
                rememberHostileGroup: (id, from) => {
                  check(actor(id) === target && actor(from) === pc, 'actual PC hostility pair required')
                  rememberOriginalNpcHostileGroup(
                    {
                      guard: fn => draft.guard(fn),
                      objectType: a => field(a, 0x14f),
                      pcLeader: h.pcLeader,
                      groupMembers: a => {
                        check(
                          actor(a) === pc && links(a).followerIds.length === 0,
                          'actual lone PC party group required',
                        )
                        return [pc.sourcePath]
                      },
                      hostileEntries: () => memory().hostileIds,
                      appendHostile: (id, index, subject) => {
                        check(actor(id) === target && actor(subject) === pc, 'actual PC hostility member required')
                        w.npcMemoryAfter = appendOriginalNpcHostility(w.npcMemoryAfter, id!, index, subject!)
                      },
                      refreshTurnBasedActor: () => {
                        live()
                        check(!_self._p_attackActionAccounting.active, 'actual realtime hostility required')
                      },
                    },
                    id,
                    from,
                  )
                },
                reactionPacket: () => ({
                  leaderHitReactionDelta: packetAi()[9]!,
                  hostilityReactionThreshold: packetAi()[10]!,
                }),
                reaction,
                adjustReaction: () => missing('impact reaction writer'),
                leaderInjuryResponse: () => missing('leader injury response'),
                hasFollowers: id => links(id).followerIds.length > 0,
                random,
                canAct,
                speechCallbackEnabled: () => false,
                speakLeaderInjury: () => missing('leader injury speech'),
                speakJilted: () => missing('jilt speech'),
                npcFlags,
                setNpcFlags: (id, value) => stageFlags(id, value),
                reactToThreat: threat,
              },
              to,
              from,
              type,
              quiet,
            )
          },
          notifyPcCallback: () => missing('PC recipient callback'),
          isCombatMode: () => missing('PC recipient mode'),
          enterCombat: () => missing('PC recipient combat entry'),
          localTurnActorEnabled: () => missing('local actor'),
          stageLocalTurnActor: () => missing('local actor'),
          hasHeader8ZeroGoal: () => missing('PC recipient goal'),
          isFirstGoalRootIdle: () => missing('PC recipient idle'),
          autoAttack: () => false,
          hasGoal19: () => false,
          startAutoAttack: () => missing('PC autoattack'),
          distance: (a, b) => {
            const x = at(a),
              y = at(b)
            return Math.max(Math.abs(x.low - y.low), Math.abs(x.high - y.high))
          },
          nearbyNpcs: (center, radius) => {
            const services = w.pcStrikeServices
            check(services?.queries, 'actual PC release spatial query required')
            const queries = services.queries,
              scope = captureAuthorityStaticReferenceRouteScope(queries),
              point = at(center),
              ids: string[] = []
            let retained = false
            try {
              for (const row of queryAuthorityStaticReferenceRouteScopeRectangleRows(
                queries,
                scope,
                { high: point.high - radius, low: point.low - radius },
                { high: point.high + radius, low: point.low + radius },
                0x10000,
              )) {
                const member = animationApply(impactReferenceRow, o.references, [row.handle]) as ReturnType<
                  AuthorityRuntimeReferences['allocationRow']
                >
                check(
                  member?.actor && member.row.active && member.row.key === row.key,
                  'actual PC alarm Reference required',
                )
                known.set(member.actor.sourcePath, member.actor)
                ids.push(member.actor.sourcePath)
              }
              draft.enlist({
                preflightApply: () => assertAuthorityStaticReferenceRouteScope(queries, scope),
                apply() {},
                rollback() {},
                publish: () => disposeAuthorityStaticReferenceRouteScope(queries, scope),
                discard: () => disposeAuthorityStaticReferenceRouteScope(queries, scope),
              })
              retained = true
              return animationFreeze(ids)
            } finally {
              if (!retained) disposeAuthorityStaticReferenceRouteScope(queries, scope)
            }
          },
          notifyNearbyNpc: (id, from, to, volume) =>
            notifyOriginalNpcWitnessAlarm(
              {
                guard: fn => draft.guard(fn),
                npcFlags,
                leader: id => links(id).leaderId,
                isSleeping: id =>
                  originalCritterIsSleeping(actor(id), {
                    guard: fn => draft.guard(fn),
                    objectType: a => field(a.sourcePath, 0x14f),
                    critterFlags: a => field(a.sourcePath, 0xda),
                  }),
                wake: () => missing('witness wake'),
                protection: (a, b) =>
                  originalNpcProtection(
                    {
                      guard: fn => draft.guard(fn),
                      intField: field,
                      leader: id => links(id).leaderId,
                      pcLeader: id => links(id).pcLeaderId,
                      reputationFaction: (id, _faction) => {
                        check(actor(id) === pc, 'actual PC faction reader required')
                        links(id)
                        const source = originalSocialActor(o.catalog, pc.sourcePath)
                        check(
                          originalSocialArray(source, 'PC_REPUTATION_IDX') === null &&
                            originalSocialArray(source, 'PC_REPUTATION_TS_IDX', 8) === null,
                          'populated PC faction reputation requires its lookup owner',
                        )
                        return 0
                      },
                    },
                    a,
                    b,
                  ),
                query4AF260: () => missing('witness sight'),
                query4AF470: () => missing('witness hearing'),
                reactToThreat: () => missing('witness threat'),
                socialClass: id => field(id, 0x128),
                critterFlags: id => field(id, 0xda),
                currentState: () => missing('witness AI state'),
                notifyFromObject: () => missing('witness object reaction'),
              },
              id,
              from,
              to,
              volume,
            ),
        }
        notifyOriginalCombatImpact(h, from, to, 1, 0)
      }
    const perceive = (from: string, to: string, kind: 'sight' | 'hearing'): number => {
      const observer = actor(from),
        subject = actor(to)
      check(
        observer === target &&
          subject === pc &&
          w.pcStrikeServices &&
          o.admission instanceof AuthorityEditorSpellAdmissionWorld,
        'actual PC strike perception pair required',
      )
      const pe = () => readAuthorityResourceSourceNpcPerception(o.resources, observer, draft),
        ray = (mode: 'sight' | 'hearing') =>
          attackPerceptionTrace(
            o.admission as AuthorityEditorSpellAdmissionWorld,
            { parent: observer, target: subject, kind: mode, terrain: w.pcStrikeServices!.terrain },
            draft,
          ),
        host: OriginalCritterPerceptionHost = {
          guard: fn => draft.guard(fn),
          critterFlags: id => field(id, 0xda),
          spellFlags: id => field(id, 0x14),
          objectFlags: id => field(id, 0x13),
          unconscious: id =>
            originalCritterIsUnconscious(actor(id), {
              guard: fn => draft.guard(fn),
              objectType: () => field(id, 0x14f),
              critterFlags: () => field(id, 0xda),
              currentFatigue: () => life(id).fatiguePoints,
            }),
          minimumPerception: () => (pe() > 19 ? 1 : 0),
          perception: pe,
          facesTarget: (id, to) =>
            originalCritterFacesDirection(originalSpellRotationBetween(at(id), at(to)), (field(id, 1) >>> 11) & 7),
          prowling: id => (field(id, 0xda) & 1) !== 0,
          prowlingChance: () => missing('Prowling chance'),
          prowlingModifier: () => missing('Prowling modifier'),
          distance: (a, b) => {
            const x = at(a),
              y = at(b)
            return BigInt(Math.max(Math.abs(x.low - y.low), Math.abs(x.high - y.high)))
          },
          sightRay: () => {
            const r = ray('sight')
            return { cost: r.cost, blocked: r.blocker !== null }
          },
          soundPathCost: () => ray('hearing').cost,
          hearingAdjustment: index => {
            check(index === 0, 'actual PC perception quiet query required')
            return 0
          },
        }
      return kind === 'sight'
        ? originalCritterSightDistance(from, to, host)
        : originalCritterHearingDistance(from, to, 0, host)
    }
    let packet: OriginalCombatContext | undefined,
      criticalMissResolved = false,
      selfApplied: boolean | undefined,
      preparedDamage: OriginalDamagePreparation | undefined,
      applied: AuthorityNativeNpcDamageApplication | undefined,
      aiReading:
        | Readonly<{
            completed: boolean
            stages: readonly string[]
            counterattack?: NpcAttackRegistrationObservation
          }>
        | undefined
    const skillFacts = (id: string, skill: number) => {
        if (actor(id) === pc) {
          check(skill === 2, 'actual PC Melee2 required')
          return readAuthorityOriginalSourcePcMelee(owned.modifiers, pc, draft)
        }
        const facts = originalSourceCombatSkillFacts(
          readAuthorityResourceSourceCombatSkillTerms(
            o.resources,
            actor(id),
            readOriginalCombatSkillId(skill),
            draft,
          ),
          false,
        )
        return { ...facts, chance: originalNpcCombatSkillChance(facts) }
      },
      light = (id: string | null, point: Readonly<{ low: number; high: number }> | undefined) => {
        check(actor(id) === target && point, 'actual PC skill light target required')
        const lights = o.overlayLights,
          before = animationApply(attackObjectColorRead, lights, [target, draft]) as ReturnType<
            AuthorityObjectLights['readObjectColor']
          >,
          services = w.pcStrikeServices
        check(services, 'actual PC light services required')
        const after =
          before.word & 0x02000000
            ? before
            : refreshOriginalPointObjectColor({
                renderWord: () => before.word,
                color: () => before.color,
                blitFlags: () => field(id, 9) >>> 0,
                objectFlags: () => field(id, 0x13) >>> 0,
                objectType: () => 16,
                writeAlpha: () => missing('alpha writer'),
                fadeMask: () => missing('fade mask'),
                forceSingleColor: () => false,
                pointColor: () => {
                  check(
                    !_self._p_defenderRay && o.admission instanceof AuthorityEditorSpellAdmissionWorld,
                    'actual PC point light geometry required',
                  )
                  const grant = animationFreeze({}),
                    scene: AuthorityOriginalDefenderRayScene = animationFreeze({
                      actor: pc,
                      target,
                      ground: services.ground,
                      references: o.references,
                      mapId: o.map.id!,
                      targetLocation: animationFreeze({ ...point }),
                    })
                  _self._p_defenderRay = animationFreeze({ grant, draft, scene, validate: live })
                  try {
                    const input = readAuthorityEditorDefenderPointLightInputs(o.admission, _self, grant, draft),
                      sample = animationApply(attackPointLightRead, lights, [
                        o.map.id!,
                        input.at,
                        input.offset,
                        input.geometry,
                        readOriginalRouteTerrainExterior(services.terrain, o.map.id!, [input.at.high, input.at.low]),
                        draft,
                      ]) as ReturnType<AuthorityObjectLights['readPointLight']>
                    check(sample, 'actual PC light sample required')
                    return {
                      rgb: sample.rgb,
                      outdoor: (
                        animationApply(attackLightAmbientRead, lights, []) as ReturnType<
                          AuthorityObjectLights['readAmbient']
                        >
                      ).outdoor,
                    }
                  } finally {
                    _self._p_defenderRay = null
                  }
                },
              })
        if (before.word !== after.word || before.color !== after.color)
          animationApply(attackObjectColorStage, lights, [target, draft, before, after])
        check(after.color !== null, 'actual PC skill color required')
        return originalObjectBrightness24(after.color)
      },
      skillHost: OriginalCombatSkillHost = {
        guard: fn => draft.guard(fn),
        processingMode: () => _self._p_attackProcessingGate.value,
        chance: input => skillFacts(input.userId, input.skill).chance,
        training: (id, skill) => skillFacts(id, skill).training,
        objectType: id => field(id, 0x14f),
        intField: field,
        location: at,
        effectiveStat: () => missing('skill effective stat'),
        skillLevel: () => missing('Backstab level'),
        adjustMagicValue: () => missing('equipped magic'),
        weaponMinimumStrength: () => missing('equipped strength'),
        unconscious: id =>
          originalCritterIsUnconscious(actor(id), {
            guard: fn => draft.guard(fn),
            objectType: () => field(id, 0x14f),
            critterFlags: () => field(id, 0xda),
            currentFatigue: () => life(id).fatiguePoints,
          }),
        detectTarget: (from, to) => perceive(from, to, 'sight'),
        perceiveTarget: (from, to) => perceive(from, to, 'hearing'),
        hitLocationPenalty: () => missing('aimed hit location'),
        armorClass: id => {
          const terms = readAuthorityResourceSourceNpcArmorClass(o.resources, actor(id), draft)
          return originalCritterArmorClass({
            guard: fn => draft.guard(fn),
            baseArmorClass: () => terms.base,
            worn: slot => worn(id, slot)?.sourcePath ?? null,
            objectType: a => field(a, 0x14f),
            armorAdjustment: a => field(a, 0x98),
            armorMagicAdjustment: a => field(a, 0x99),
            adjustedMagicValue: () => missing('armor magic'),
            foldArmorEffects: v => foldOriginalResourceEffects(v, 10, terms.effects),
            effectiveArmorAdjustment: () => originalNpcArmorClassStat(terms),
          })
        },
        tileDistance: () => missing('ranged skill'),
        weaponRange: () => missing('ranged range'),
        ray: () => missing('ranged ray'),
        light,
        invertedVision: id =>
          originalCritterHasInvertedVision(id, {
            guard: fn => draft.guard(fn),
            objectType: a => field(a, 0x14f),
            pcBackground: a => field(a, 0x101),
            critterFlags2: a => field(a, 0xdb),
          }),
        currentItemHitPoints: () => missing('equipped HP'),
        maximumItemHitPoints: () => missing('equipped HP'),
        foldSpecial: (id, special, value) =>
          readAuthorityResourceSourceSpecialFold(o.resources, actor(id), special, value, draft).value,
        roll: random,
      },
      recipient = (value: OriginalCombatContext) => {
        live()
        check(
          value === packet && value.attackerId === pc.sourcePath && value.originalTargetId === target.sourcePath,
          'actual initialized PC release context required',
        )
        const who = actor(value.targetId)
        check(
          who === target || (criticalMissResolved && who === pc && (value.flags & 10) === 10),
          'actual original or player critical-miss self recipient required',
        )
        return who
      },
      critical: OriginalCriticalEffectsHost = {
        guard: fn => draft.guard(fn),
        multiplayerFlags: () => {
          live()
          return _self._p_attackRangedEnvironment.multiplayerFlags
        },
        intField: field,
        adjustedMagicValue: () => missing('equipped PC critical adjustment'),
        foldSpecial: (id, special, input) => {
          check(actor(id) === pc, 'actual PC critical stat owner required')
          return readAuthorityResourceSourceSpecialFold(o.resources, pc, special, input, draft).value
        },
        location: at,
        random,
        weaponVisualEffectId: id => {
          check(id === null, 'actual unarmed PC critical weapon required')
          inputs()
          return 10000
        },
        worn: (id, slot) => worn(id, slot)?.sourcePath ?? null,
        savingThrow: (id, stat, modifier) => {
          const who = actor(id)
          check((who === pc || who === target) && stat === 2, 'actual PC release Constitution recipient required')
          return originalConstitutionSavingThrow(
            {
              guard: fn => draft.guard(fn),
              currentConstitution: () =>
                who === pc
                  ? readAuthorityResourceSourcePcConstitution(o.resources, pc, 'current', draft)
                  : readAuthorityResourceSourceNpcConstitution(o.resources, target, draft),
              maximumConstitution: () => {
                if (who === pc) return readAuthorityResourceSourcePcConstitution(o.resources, pc, 'maximum', draft)
                const race = read.intArrayField(target, 0xdc, 27)
                return race === 1 || race === 6 ? 21 : race === 10 ? 22 : 20
              },
              minimumConstitution: () =>
                who === pc ? readAuthorityResourceSourcePcConstitution(o.resources, pc, 'minimum', draft) : 1,
              random,
            },
            modifier,
          )
        },
        effectCount: (id, effect) => {
          check(actor(id) === pc && effect === 50, 'actual player self-hit effect50 query required')
          return readAuthorityResourceSourceEffectCount(o.resources, pc, effect, draft)
        },
      },
      status = (id: string, value: OriginalCombatContext) => {
        check(actor(id) === recipient(value), 'actual PC hit status recipient required')
        check((field(id, 0x14) & 0x1400400) === 0, 'PC hit active status spell owner required')
      },
      damage = (value: OriginalCombatContext) => {
        check(
          value === packet && !_self._p_pcStrikeDamage && !_self._p_pcSelfMeleeDamage,
          'actual once-only PC damage context required',
        )
        if (recipient(value) === pc) {
          check(
            criticalMissResolved && selfApplied === undefined,
            'actual once-only player critical-miss damage required',
          )
          const server = npcCaptureLive(pair!.server)
          check(server, 'actual player self-hit Server required')
          const selfLive = () => {
            live()
            const words = _self.sourceActorWords(o.resources, pc, draft)
            check(
              words.spellFlags === 0 && words.critterFlags2 === 0 && (words.critterFlags & ~0x40000) === 0,
              'player self-hit active spell/status requires its original damage owner',
            )
          }
          selfLive()
          const coordinator = pair!.readDamageCoordinator(server, _self, pair!.actor),
            token = animationFreeze({}),
            claim = {
              token,
              releaseToken: inv!.token,
              draft,
              work: w,
              row,
              context: value,
              coordinator,
              claimed: false,
              validate: live,
              weaponFlags: () => {
                inputs()
                return 0
              },
              criticalEffects: () => resolveOriginalCriticalHitEffects(critical, value),
              difficulty: () => inputs().melee.difficulty,
              knockdown: () => {
                selfLive()
                check(!marked, 'one self-hit knockdown request per release required')
                _self._p_requestPcSelfKnockdown(
                  w,
                  row,
                  c,
                  draft,
                  live,
                  flags => {
                    check(
                      !marked && (c.state.flags & 3) === 1 && flags === (c.state.flags | 2) >>> 0,
                      'actual first current-slot mark required',
                    )
                    readOriginalAttackReleaseScope(c)
                    marked = { state: c.state, frame: c.frame, token: inv!.token, requesting: true, cell: null }
                    c.state.flags = flags
                  },
                  cell => {
                    check(marked && marked.requesting, 'actual marked constructor completion required')
                    marked.cell = cell
                    marked.requesting = false
                  },
                )
              },
            }
          _self._p_pcSelfMeleeDamage = { ...claim, validate: selfLive }
          const held = _self._p_pcSelfMeleeDamage
          try {
            selfApplied = applyAuthoritySourcePcSelfMeleeDamage(coordinator, _self, token, draft)
            selfLive()
            check(held.claimed, 'player self-hit damage invocation was not consumed')
          } finally {
            _self._p_pcSelfMeleeDamage = null
          }
          if (selfApplied) {
            //4CBAD0/4CBB30 inspect attacker and recipient wear separately.
            // Here both are the actual PC, whose complete inventory proves
            // no worn item spells.4B5580 still uses the real body material.
            for (let pass = 0; pass < 2; pass++)
              for (let slot = 1000; slot <= 1008; slot++)
                check(worn(pc.sourcePath, slot) === null, 'player self-hit worn spell requires its owner')
            originalUnarmedMaterialInjury(
              {
                guard: fn => draft.guard(fn),
                material: id => field(id, 0x1e),
                currentHp: id => life(id).hitPoints,
                applyInjury: () => missing('player self-hit unarmed material injury'),
              },
              value,
            )
          }
          return
        }
        preparedDamage = prepareOriginalImpactDamage(
          {
            guard: fn => draft.guard(fn),
            processingAllowed: () => {
              live()
              return true
            },
            forwardDamage: () => missing('legacy damage forwarding'),
            multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
            intField: field,
            takingDamage: () =>
              runOriginalTakingDamageHook(
                o.scripts.engine,
                draft,
                () => event(pc.sourcePath, target.sourcePath, null, 23) !== 0,
              ),
            criticalEffects: context => {
              live()
              check(context === value && recipient(context) === target, 'actual outgoing PC critical impact required')
              resolveOriginalCriticalHitEffects(critical, context)
              live()
            },
            resolveResistance: value => {
              for (let i = 0; i < 5; i++) {
                const kind = ORIGINAL_DAMAGE_RESISTANCE_ORDER[i]!,
                  terms = readAuthorityResourceSourceNpcResistanceSource(o.resources, target, kind, draft),
                  resistance = originalDamageResistance(
                    {
                      guard: fn => draft.guard(fn),
                      intField: field,
                      intArrayField: (_id, key, index) => {
                        check(key === 0x1f && index === kind, 'actual NPC resistance cell required')
                        return terms.base
                      },
                      worn: (id, slot) => worn(id, slot)?.sourcePath ?? null,
                      armorMagicAllowed: () => missing('armor magic gate'),
                      adjustedMagicValue: () => missing('armor magic adjustment'),
                      constitution: () => readAuthorityResourceSourceNpcConstitution(o.resources, target, draft),
                      foldResistance: (_id, index, input) => foldOriginalResourceEffects(input, index, terms.effects),
                    },
                    target.sourcePath,
                    kind,
                  )
                if (resistance > 0)
                  value.damage[i] = (value.damage[i]! - Math.trunc(Math.imul(value.damage[i]!, resistance) / 100)) | 0
              }
            },
            attackerIsPc: id => actor(id) === pc,
            difficulty: () => inputs().melee.difficulty,
            currentHp: id => life(id).hitPoints,
          },
          value,
        )
        if (preparedDamage.status === 'ignored') return
        check(
          (preparedDamage.effectFlags & ~0xf8) === 0,
          'PC damage special effects require their owners; flags=0x' + preparedDamage.effectFlags.toString(16),
        )
        const server = npcCaptureLive(pair!.server)
        check(server, 'actual PC damage Server required')
        const coordinator = (
            require('../AuthorityServer') as typeof import('../AuthorityServer')
          ).readAuthorityNativeNpcDamageCoordinator(server, _self, target),
          prepared = preparedDamage
        let settersFinished = false,
          physicalFinished = false
        _self._p_pcStrikeDamage = {
          draft,
          context: value,
          prepared,
          coordinator,
          critterFlags: field(target.sourcePath, 0xda),
          validate: live,
          readPcLeader: () => links(target.sourcePath).pcLeaderId,
          beforeSetters: () => {
            live()
            check(!physicalFinished, 'once-only original PC impact physical effects required')
            physicalFinished = true
            if ((prepared.effectFlags & 0x40) !== 0) {
              const flags = withMetadata(actualRead =>
                _self._p_requestNpcPcStrikeStun(w, row, c, draft, value, live, actualRead),
              )
              if (flags !== undefined)
                w.npcReactionAfter = updateOriginalNpcReactionActor(w.npcReactionAfter, target.sourcePath, {
                  critterFlags: flags,
                })
            }
            if ((prepared.effectFlags & 0x80) !== 0)
              withMetadata(actualRead =>
                _self._p_requestNpcPcStrikeKnockdown(w, row, c, draft, value, live, actualRead, (id, slot) =>
                  worn(id, slot),
                ),
              )
          },
          afterSetters: application => {
            check(!settersFinished, 'actual once-only PC damage setters required')
            settersFinished = true
            const awardExperience = () => {
              const pool = read.intField(target, 0x11e)
              if (value.field30Id === null || (prepared.initialSpellFlags & 0x10000) !== 0 || pool <= 0) return
              check(value.field30Id === pc.sourcePath, 'PC impact experience requires its actual recipient')
              const credit = planOriginalNpcExperienceCredit(
                pool,
                prepared.totalDamage,
                application.after.maxHitPoints,
                read.intField(target, 0x11d),
              )
              w.npcExperienceAfter = updateOriginalNpcExperiencePool(
                w.npcExperienceAfter,
                target.sourcePath,
                credit.after,
              )
              if (credit.credit === 0 || originalCritterIsDead(life(pc.sourcePath).hitPoints)) return
              if (credit.credit < 0) missing('negative combat experience and level loss')
              const difficulty = inputs().melee.difficulty,
                amount =
                  difficulty === 0
                    ? credit.credit + Math.trunc(credit.credit / 2)
                    : difficulty === 2
                      ? credit.credit - Math.trunc(credit.credit / 4)
                      : credit.credit
              check(
                Number.isInteger(amount) && amount > 0 && amount <= 0x7fffffff,
                'PC combat experience exceeds the admitted signed award range',
              )
              const fold = readAuthorityResourceSourceSpecialFold(o.resources, pc, 9, amount, draft)
              if (fold.value !== amount) missing('active experience Special9 effect history')
              check(!_self._p_pcStrikeExperience, 'PC combat experience is nonreentrant')
              const token = animationFreeze({}),
                claim = { draft, token, credit: credit.credit, amount, consumed: false, validate: live }
              _self._p_pcStrikeExperience = claim
              try {
                o.progression.stageOriginalCombatExperience(_self, token, draft)
                check(claim.consumed, 'PC combat experience invocation was not consumed')
              } finally {
                _self._p_pcStrikeExperience = null
              }
            }
            awardExperience()
            if (!originalCritterIsDead(life(target.sourcePath).hitPoints)) recipientAi(target.sourcePath)
          },
        }
        try {
          applied = applyAuthorityNativeNpcPcStrikeDamage(coordinator, _self, value, prepared, draft)
        } finally {
          _self._p_pcStrikeDamage = null
        }
      },
      event = (
        triggererId: string | null,
        attacheeId: string | null,
        extraId: string | null,
        slot: number,
      ): number => {
        live()
        check(attacheeId !== null, 'actual PC melee attachee required')
        const who = actor(attacheeId),
          id = who === pc ? pc.id : who.sourcePath,
          key = id + '#' + slot,
          attached = draft.attachmentBinding(key)
        return attached
          ? Number(
              draft.invoke({
                scriptId: attached.scriptId,
                attachmentId: key,
                attachmentPoint: slot,
                triggererId: triggererId === pc.sourcePath ? pc.id : triggererId,
                attacheeId: id,
                extraId,
                playerId: pc.id,
              }),
            )
          : 1
      },
      recipientAi = (id: string | null) => {
        check(actor(id) === target && !_self._p_pcStrikeAi, 'actual nonreentrant PC miss recipient AI required')
        const stages: string[] = [],
          mark = (stage: string) => {
            live()
            stages.push(stage)
          },
          handle = (id: string | null): OriginalNpcAgendaHandle | null => {
            if (id === null) return null
            const who = actor(id),
              h = animationApply(animationReferenceHandle, o.references, [who])
            check(
              h && animationApply(animationReferenceResolve, o.references, [h])?.entity === who,
              'actual PC miss AI Reference required',
            )
            return animationFreeze({ low: h.low, high: h.high })
          },
          member = (h: OriginalNpcAgendaHandle | null): AuthorityEntity | null => {
            live()
            if (h === null) return null
            const who = animationApply(animationReferenceResolve, o.references, [h])?.entity as
              | AuthorityEntity
              | undefined
            check(who === target || who === pc, 'actual PC miss AI operand required')
            return who
          },
          subject = (h: OriginalNpcAgendaHandle | null) => {
            check(member(h) === target, 'actual PC miss AI subject required')
            return target
          },
          queryBindings = () => {
            live()
            const server = npcCaptureLive(pair!.server)
            check(server, 'PC miss AI Server expired')
            const b = (
              require('../AuthorityServer') as typeof import('../AuthorityServer')
            ).readAuthorityNativeNpcDamageOwners(server, _self, target)
            check(
              b.actor === target && b.world === _self && b.resources === o.resources && b.scripts === o.scripts,
              'actual PC miss AI query owners required',
            )
            check(pc.critter && pc.base.type === 'Pc', 'actual PC recovery query character required')
            return {
              sources: b.sources,
              manager: o.manager,
              map: o.map,
              actor: target,
              player: pc as ActorEntity,
              scripts: o.scripts.engine,
              ownership: o.ownership,
              resources: o.resources,
              metadata: b.metadata,
            }
          },
          sleeping = () =>
            originalCritterIsSleeping(target, {
              guard: fn => draft.guard(fn),
              objectType: () => 16,
              critterFlags: () => field(target.sourcePath, 0xda),
            }),
          health = () => life(target.sourcePath),
          same = (who: AuthorityEntity) => {
            live()
            check(who === target, 'actual PC miss eligibility subject required')
          },
          self = handle(target.sourcePath)!,
          invocation = {
            work: w,
            draft,
            actor: target,
            source: null as AuthorityEntity | null,
            slot: null as 15 | 16 | null,
            validate: live,
            equipment: null as ReturnType<typeof maintainOriginalNpcDefenderEquipment> | null,
            tactical: false,
            flag: null as {
              before: number
              after: number
              operation: 'equipment-all' | 'equipment-weapon' | 'tactical-throw'
            } | null,
          }
        let capturedFlags: number | undefined
        const flagsWrite = (value: number) => {
          live()
          check(
            _self._p_pcStrikeAi === invocation &&
              capturedFlags !== undefined &&
              ((value ^ capturedFlags) & ~0x7a0) === 0 &&
              (value & 0x7a0 & ~capturedFlags) === 0,
            'actual native PC miss injury flag clear required',
          )
          w.npcReactionAfter = ensureOriginalNpcReactionActor(w.npcReactionAfter, seed())
          w.npcReactionAfter = updateOriginalNpcReactionActor(w.npcReactionAfter, target.sourcePath, {
            critterFlags: value,
          })
        }
        let counterattack: NpcAttackRegistrationObservation | undefined
        const requestCounterattack = (
          who: OriginalNpcAgendaHandle,
          to: OriginalNpcAgendaHandle | null,
          sound: number,
        ): number => {
          subject(who)
          check(
            member(to) === pc && _self._p_actorAnimation,
            'actual PC-impact counterattack victim and animation owner required',
          )
          const owner = _self._p_actorAnimation,
            self = handle(target.sourcePath)!,
            victim = handle(pc.sourcePath)!
          const selected = () => {
              live()
              check(
                _self._p_pcStrikeAi === invocation &&
                  invocation.source === pc &&
                  invocation.slot === null &&
                  !invocation.tactical,
                'actual synchronous PC-impact attack request required',
              )
            },
            same = (id: string | null) => {
              selected()
              check(id === target.sourcePath, 'actual counterattack subject required')
            },
            withTurnFacts = <T>(body: () => T): T =>
              withMetadata(actualRead => {
                selected()
                check(!_self._p_pcStrikeRecipientFacing, 'PC counterattack turn lease is nonreentrant')
                const claim = { owner, actor: target, draft, work: w, read: actualRead, validate: selected }
                _self._p_pcStrikeRecipientFacing = claim
                try {
                  return body()
                } finally {
                  _self._p_pcStrikeRecipientFacing = null
                }
              })
          let data: OriginalInitializedActorGoalData | null = null,
            record: object | null = null,
            targetWritten = false,
            cost: number | undefined
          const actual = (value: object) => {
              selected()
              check(value === record && data && targetWritten, 'actual prepared counterattack record required')
              check(
                animationApply(animationReferenceResolve, o.references, [data.self])?.entity === target &&
                  animationApply(animationReferenceResolve, o.references, [
                    { low: data.knownWords[4]!, high: data.knownWords[5]! },
                  ])?.entity === pc,
                'counterattack constructor References changed',
              )
              return data
            },
            weapon = () => {
              selected()
              return readOriginalNpcRecoveryWornItem(queryBindings(), draft, 1004)
            },
            preparation = prepareOriginalAttackGoalRequest(
              {
                guard: fn => draft.guard(fn),
                equippedWeapon: (id, slot) => {
                  same(id)
                  check(slot === 1004, 'actual counterattack weapon slot required')
                  return weapon()?.sourcePath ?? null
                },
                intField: (id, key) => {
                  same(id)
                  return field(id, key)
                },
                checkRemove: () => missing('PC counterattack throwing removal gate'),
                remove: () => missing('PC counterattack throwing removal'),
                throwGoal: () => missing('PC counterattack throwing goal'),
                location: id => at(id),
                assertionFailed: () => missing('PC counterattack assertion'),
                attackCost: (id, other) => {
                  same(id)
                  check(other === pc.sourcePath, 'actual counterattack action-cost victim required')
                  if (weapon() !== null) return missing('PC counterattack weapon speed')
                  return (cost = originalAttackCostFromWeaponSpeed(10))
                },
                canStart: (id, value) => {
                  same(id)
                  check(
                    value === cost && o.realtime === true && !_self._p_attackActionAccounting.active,
                    'actual realtime counterattack cost admission required',
                  )
                  return Number(canAct(id))
                },
                prepareGoal: (id, goal) => {
                  same(id)
                  check(goal === 18 && !data && !record, 'actual single counterattack constructor required')
                  data = initializeOriginalActorGoalData(self, goal)
                  record = animationFreeze({})
                  return record
                },
                setGoalTarget: (value, id) => {
                  selected()
                  check(
                    value === record && data && !targetWritten && id === pc.sourcePath,
                    'actual counterattack constructor target required',
                  )
                  data = patchOriginalAttackGoalTarget(data, victim)
                  targetWritten = true
                  actual(value)
                },
                goalConflicts: (id, value) => {
                  same(id)
                  const row = actual(value)
                  return Number(
                    _self._p_defenderAttackConflict(w, target, row) ??
                      withTurnFacts(() =>
                        readAuthorityOriginalActorAnimationAttackConflict(owner, target.sourcePath, row, draft),
                      ),
                  )
                },
                moveBlocker: id => {
                  same(id)
                  const bypass =
                    _self._p_defenderHeader12Zero(w, target) ??
                    withTurnFacts(() =>
                      readAuthorityOriginalActorAnimationHeader12Zero(owner, target.sourcePath, draft),
                    )
                  if (!bypass) {
                    const services = animationApply(attackNativeOwners, _self, [pair!.native]) as ReturnType<
                        AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
                      >,
                      revision = animationApply(impactGroundRevision, services.ground, []) as number,
                      point = at(target.sourcePath),
                      rows = animationApply(pcAttackRequestGroundRows, services.ground, [
                        { mapId: o.map.id, location: [point.high, point.low] },
                        0x18000,
                        3,
                      ]) as ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>
                    let living = 0
                    for (const row of rows) {
                      const entity = animationApply(animationReferenceResolve, o.references, [row.handle])?.entity
                      if (entity !== target) return missing('PC counterattack same-tile critter negotiation')
                      if (!originalCritterIsDead(life(target.sourcePath).hitPoints)) living++
                    }
                    check(
                      living <= 1 && animationApply(impactGroundRevision, services.ground, []) === revision,
                      'counterattack blocker prefix changed',
                    )
                  }
                  return animationFreeze({ nativeReturn: 0, sourceId: target.sourcePath, blockerId: null })
                },
                pleaseMove: () => missing('PC counterattack blocker movement'),
                clearActorGoal: () => missing('PC counterattack failed-request cleanup'),
              },
              target.sourcePath,
              pc.sourcePath,
              sound,
            )
          selected()
          mark('counterattack:prepared')
          if (preparation.kind === 'completed') return preparation.value
          actual(preparation.goal)
          assertAuthorityOriginalSourceAttackInputsClosed(pair!.inputs, _self, pair!.native, draft)
          // Scan actual root headers. Independent effects retain their own
          // payload/event while each interrupted primary uses its real owner.
          const interrupted = withMetadata(read => _self._p_interruptPcImpactGoals(w, target, draft, read, selected))
          selected()
          assertAuthorityOriginalSourceAttackInputsClosed(pair!.inputs, _self, pair!.native, draft)
          let submitted: NpcAttackSubmission | null = null
          const result = withMetadata(actualRead =>
            completeOriginalAttackGoalRequest(
              {
                guard: fn => draft.guard(fn),
                intField: (id, key) => {
                  same(id)
                  return actualRead.intField(target, key)
                },
                setGoalSound: (value, selectedSound) => {
                  data = patchOriginalAttackGoalSound(actual(value), selectedSound)
                },
                addGoal: value => {
                  const initialized = actual(value)
                  check(!submitted, 'one actual counterattack submission required')
                  submitted = _self._p_stagePcImpactNpcAttackSubmission(w, draft, target, pc, initialized, actualRead)
                  return submitted ? 1 : 0
                },
                multiplayerFlags: () => {
                  selected()
                  check(
                    _self._p_attackRangedEnvironment.multiplayerFlags === 0,
                    'actual offline counterattack policy required',
                  )
                  return 0
                },
                fatigueCurrent: id => {
                  same(id)
                  return actualRead.resources(target).fatiguePoints
                },
                enableLastGoalRunning: () => {
                  selected()
                  check(
                    submitted && w.npcAttackSubmissions.at(-1) === submitted,
                    'actual last counterattack AnimID required',
                  )
                  _self._p_assertNpcAttackSubmission(w, submitted, draft)
                  if (actualRead.encumbrance(target) < 4)
                    submitted.state = readOriginalAttackGoalState({
                      ...submitted.state,
                      flags: (submitted.state.flags | 0x40) >>> 0,
                    })
                },
                alwaysRun: () => missing('PC counterattack PC run preference'),
                clearActorGoal: () => missing('PC counterattack failed-registration cleanup'),
              },
              preparation,
              interrupted,
            ),
          )
          selected()
          assertAuthorityOriginalSourceAttackInputsClosed(pair!.inputs, _self, pair!.native, draft)
          if (submitted) {
            const joined = submitted as NpcAttackSubmission
            _self._p_joinNpcAttackSubmission(w, joined, draft)
            const frame = joined.state.frames[0]!
            counterattack = animationFreeze({
              actorId: target.sourcePath,
              targetId: pc.sourcePath,
              slot: joined.common.slot,
              generation: joined.common.generation,
              allocationSerial: joined.common.allocationSerial,
              currentState: 0,
              flags: joined.state.flags,
              clockNative: joined.clockNative,
              dueNative: joined.dueNative,
              eventId: joined.eventId,
              queue: joined.queue,
              activeGoalContribution: 1,
              notifications: joined.notifications,
              self: frame.self,
              target: frame.target,
              frameWord: frame.word,
              staged: true,
              executable: joined.joined,
              persisted: false,
            })
            mark('counterattack:registered')
          }
          return result
        }
        const ai: OriginalNpcImmediateAiHost = {
          guard: fn => draft.guard(fn),
          assertCurrent: live,
          defaultAiEnabled: () => {
            mark('processing')
            check(
              _self._p_attackProcessingGate.profile === 'fresh-headless-native-processing-gate-v1' &&
                o.realtime === true,
              'actual PC miss AI processing policy required',
            )
            const flags = _self._p_attackRangedEnvironment.multiplayerFlags
            return _self._p_attackProcessingGate.value === 0 && ((flags & 1) === 0 || (flags & 2) !== 0)
          },
          context: () => {
            mark('context')
            const state = readOriginalNpcThreatState(
              {
                guard: fn => draft.guard(fn),
                intField: (id, key) => (key === 0x118 ? npcFlags(id) : field(id, key)),
                objectField: (_id, key) => (key === 0xe6 ? current().fleeingFromId : current().combatFocusId),
              },
              target.sourcePath,
            )
            invocation.source = state.focus === null ? null : actor(state.focus)
            check(invocation.source === null || invocation.source === pc, 'actual PC miss AI focus required')
            return {
              actor: self,
              target: handle(state.focus),
              state: state.mode as 0 | 1 | 2 | 3,
              action: 0,
              spell: 10000,
              category: -1,
              item: null,
              leader: handle(links(target.sourcePath).leaderId),
              targetMode: -1,
            }
          },
          preEquipment: state => {
            mark('eligibility')
            subject(state.actor)
            return admitOriginalNpcAi<AuthorityEntity>(
              {
                guard: fn => draft.guard(fn),
                dead: who => {
                  same(who)
                  return originalCritterIsDead(health().hitPoints)
                },
                sleeping: who => {
                  same(who)
                  return sleeping()
                },
                objectFlags: who => {
                  if (who === null) {
                    check(
                      _self.sourceCombatState(draft).nativeLocalPc === null,
                      'actual NULL local-PC field read required',
                    )
                    return 0
                  }
                  return field(who.sourcePath, 0x13)
                },
                localPc: () => {
                  live()
                  const id = _self.sourceCombatState(draft).nativeLocalPc
                  return id === null ? null : actor(canonical(id))
                },
                spellFlags: who => {
                  same(who)
                  return field(who.sourcePath, 0x14)
                },
                critterFlags: who => {
                  same(who)
                  return (capturedFlags = field(who.sourcePath, 0xda) >>> 0)
                },
                interlocutor: who => {
                  same(who)
                  let id: string | null = null
                  changeSocial(() => {
                    id = readOriginalSocialCurrentInterlocutor(social, who.sourcePath, draft)
                  })
                  return id === null ? null : actor(canonical(id))
                },
                dialogueCallbackEnabled: () => {
                  live()
                  return false
                },
                closeDialogue: () => missing('PC miss AI dialogue callback'),
                combatMode: who => {
                  same(who)
                  return (field(who.sourcePath, 0xda) & 0x40000) !== 0
                },
                turnBased: () => {
                  live()
                  check(
                    !_self._p_attackActionAccounting.active && o.realtime === true,
                    'actual realtime PC miss AI required',
                  )
                  return false
                },
                combatScript: (who, from, slot) => {
                  same(who)
                  check(
                    from === invocation.source && invocation.slot === null,
                    'actual PC miss AI combat hook operands required',
                  )
                  invocation.slot = slot
                  try {
                    changeSocial(() => invokeAuthorityNpcCombatEvent(o.scripts, _self, draft))
                  } finally {
                    invocation.slot = null
                  }
                },
                activeActor: () => missing('PC miss AI active turn actor'),
                goalPriority: who => {
                  same(who)
                  const q = _self._p_defenderGoalSlots(w, who),
                    priority = readOriginalActorGoalPriority(q.slots, q.handle, q.headers)
                  stages.push('priority:' + priority)
                  return priority
                },
                random,
                setCritterFlags: (who, flags) => {
                  same(who)
                  flagsWrite(flags)
                },
                hasStunGoal: who => {
                  same(who)
                  const q = _self._p_defenderGoalSlots(w, who)
                  return findOriginalActorCompatibleGoal(q.slots, q.handle, 57, q.headers) !== null
                },
                unconscious: who => {
                  same(who)
                  return originalCritterIsUnconscious(who, {
                    guard: fn => draft.guard(fn),
                    objectType: () => 16,
                    critterFlags: () => field(who.sourcePath, 0xda),
                    currentFatigue: () => health().fatiguePoints,
                  })
                },
                npcFlags: who => {
                  same(who)
                  return npcFlags(who.sourcePath)
                },
              },
              target,
              member(state.target),
              state.state,
            )
          },
          readNpcFlags: () => npcFlags(target.sourcePath) >>> 0,
          maintain: (kind, focus) => {
            mark('equipment:' + kind)
            check(invocation.equipment === null, 'PC miss equipment sweep replay')
            invocation.equipment = maintainOriginalNpcDefenderEquipment(
              { ...queryBindings(), references: o.references },
              draft,
              kind,
              member(focus),
              {
                assertCurrent: live,
                read: {
                  intField: (who, key) =>
                    who === pc || (who === target && (key === 0xda || key === 0xdb))
                      ? field(who.sourcePath, key)
                      : read.intField(who, key),
                  intArrayField: (who, key, index) => {
                    check(who !== pc, 'equipment PC array read requires its defining current stat owner')
                    return read.intArrayField(who, key, index)
                  },
                  location: who => (who === pc ? at(pc.sourcePath) : read.location(who)),
                },
                unsupported: missing,
              },
            )
          },
          writeNpcFlags: (before, after) => {
            check(
              invocation.equipment && before === npcFlags(target.sourcePath) >>> 0,
              'actual PC miss equipment completion and fresh flag prefix required',
            )
            invocation.flag = {
              before,
              after,
              operation: invocation.equipment.kind === 'all' ? 'equipment-all' : 'equipment-weapon',
            }
            try {
              changeSocial(() => stageOriginalSocialNpcWitnessFlags(social, _self, target, draft))
            } finally {
              invocation.flag = null
            }
          },
          postEquipment: () => {
            mark('post-equipment')
            if (npcFlags(target.sourcePath) & 0x1000000) missing('PC miss AI leader spell-pool cleanup')
            return true
          },
          recovery: state => {
            mark('recovery')
            return tryOriginalNpcRecovery(
              {
                guard: fn => draft.guard(fn),
                sleeping: who => {
                  subject(who)
                  return sleeping()
                },
                controlled: who => {
                  subject(who)
                  return (field(target.sourcePath, 0xda) & 0x40000) !== 0
                },
                healingChance: who => {
                  subject(who)
                  return packetAi()[14]!
                },
                random,
                critterFlags: who => field(subject(who).sourcePath, 0xda),
                dead: who => originalCritterIsDead(life(subject(who).sourcePath).hitPoints),
                currentHp: who => life(subject(who).sourcePath).hitPoints,
                maximumHp: who => life(subject(who).sourcePath).maxHitPoints,
                fatiguePercentage: who => {
                  subject(who)
                  const h = health()
                  return originalNpcHpPercentage(h.fatiguePoints, h.maxFatigue)
                },
                poisonLevel: who => {
                  subject(who)
                  return readOriginalNpcRecoveryZeroPoison(queryBindings(), draft)
                },
                healingItem: who => {
                  subject(who)
                  const item = findOriginalNpcRecoveryHealingItem(queryBindings(), draft)
                  return item === null ? null : missing('PC miss AI healing-item action')
                },
                healingItemStatus: (_who, _target, item) =>
                  item === null ? 1 : missing('PC miss AI healing-item status'),
                trySpell: (_state, who, category) => {
                  subject(who)
                  return tryOriginalNpcRecoveryEmptySpellPool(queryBindings(), draft, category)
                },
                pcLeader: who => {
                  subject(who)
                  return handle(links(target.sourcePath).pcLeaderId)
                },
                withFollowers: (who, body) => {
                  subject(who)
                  check(
                    links(target.sourcePath).followerIds.length === 0,
                    'PC miss recovery followers require actual owners',
                  )
                  return body([])
                },
              },
              state,
            )
          },
          consumables: () => {
            mark('consumables')
            if (sleeping() || (field(target.sourcePath, 0xda) & 0x80) !== 0) return false
            if (npcFlags(target.sourcePath) & 0xe000000) missing('PC miss AI consumable action')
            return false
          },
          targets: state => {
            mark('targets:' + state.state)
            selectOriginalNpcTargetDecision(
              {
                guard: fn => draft.guard(fn),
                sleeping: who => {
                  subject(who)
                  return sleeping()
                },
                nearbyTarget: () => missing('PC miss AI nearby-target search'),
                combatFocus: who => {
                  subject(who)
                  return handle(current().combatFocusId)
                },
                eligible: (who, to) => {
                  subject(who)
                  return originalNpcTargetEligible(
                    {
                      guard: fn => draft.guard(fn),
                      intField: (who, key) => field(who.sourcePath, key),
                      leader: who => {
                        const id = links(who.sourcePath).leaderId
                        return id === null ? null : actor(id)
                      },
                      dead: who => originalCritterIsDead(life(who.sourcePath).hitPoints),
                      unconscious: who =>
                        originalCritterIsUnconscious(who, {
                          guard: fn => draft.guard(fn),
                          objectType: () => field(who.sourcePath, 0x14f),
                          critterFlags: () => field(who.sourcePath, 0xda),
                          currentFatigue: () => life(who.sourcePath).fatiguePoints,
                        }),
                      nearbyTarget: () => missing('PC miss AI unconscious target alternatives'),
                      visible: (from, to) =>
                        originalNpcTargetVisible(
                          {
                            intField: (who, key) => field(who.sourcePath, key),
                            targetException: () => missing('PC miss AI target exception'),
                            combatModeActive: who => (field(who.sourcePath, 0xda) & 0x40000) !== 0,
                          },
                          from,
                          to,
                        ),
                      intelligence: who => {
                        same(who)
                        const terms = readAuthorityResourceSourceCombatSkillTerms(o.resources, who, 0, draft)
                        return Math.max(
                          1,
                          Math.min(20, foldOriginalResourceEffects(terms.rawIntelligence, 4, terms.statEffects)),
                        )
                      },
                      destroyedNoncritter: () => missing('PC miss AI noncritter target'),
                      distance: (a, b) => {
                        const x = at(a.sourcePath),
                          y = at(b.sourcePath)
                        return BigInt(Math.max(Math.abs(x.low - y.low), Math.abs(x.high - y.high)))
                      },
                      sneaking: who => (field(who.sourcePath, 0xda) & 1) !== 0,
                      prowlingTraining: () => missing('PC miss AI Prowling training'),
                      perceptionBlocked: () => missing('PC miss AI concealed-target perception'),
                    },
                    target,
                    member(to),
                  )
                },
                invalidFocusCleanup: () => missing('PC miss AI invalid focus cleanup'),
                lastAttacker: who => {
                  subject(who)
                  return handle(memory().lastAttackerId)
                },
                hostileTarget: () => missing('PC miss AI hostile target search'),
                chooseAction: value => {
                  check(value === state, 'actual PC miss AI action context required')
                  chooseOriginalNpcTargetAction(
                    {
                      guard: fn => draft.guard(fn),
                      intField: (who, key) => field(subject(who).sourcePath, key),
                      spellsEnabled: () => {
                        live()
                        check(
                          _self._p_npcSpellChoiceGate.profile === 'headless-npc-spell-choice-enabled-v1',
                          'actual PC miss AI spell-choice policy required',
                        )
                        return _self._p_npcSpellChoiceGate.enabled
                      },
                      healthPercentage: who => {
                        const p = life(subject(who).sourcePath)
                        return originalNpcHpPercentage(p.hitPoints, p.maxHitPoints)
                      },
                      targetWorthSpells: () => missing('PC miss AI party spell target'),
                      packet: who => {
                        subject(who)
                        return packetAi()
                      },
                      random,
                      followerCount: who => links(subject(who).sourcePath).followerIds.length,
                      trySpell: (value, category) => {
                        check(value === state, 'actual PC miss AI spell context required')
                        return tryOriginalNpcRecoveryEmptySpellPool(queryBindings(), draft, category)
                      },
                    },
                    value,
                  )
                },
                changeMode: (who, mode, to) => {
                  subject(who)
                  const result = transition(target.sourcePath, mode, member(to)?.sourcePath ?? null, true)
                  check(
                    Number.isInteger(result.mode) && result.mode >= 0 && result.mode <= 3,
                    'actual PC miss AI mode result required',
                  )
                  return { mode: result.mode as OriginalNpcAgendaContext['state'], soundId: result.soundId }
                },
                fleeing: () => missing('PC miss AI flee decision'),
                healthPercentage: who => {
                  const p = life(subject(who).sourcePath)
                  return originalNpcHpPercentage(p.hitPoints, p.maxHitPoints)
                },
                random,
              },
              state,
            )
          },
          dispatch: state => {
            mark('dispatch:' + state.state)
            dispatchOriginalNpcAction(
              {
                guard: fn => draft.guard(fn),
                turnBased: () => {
                  live()
                  check(!_self._p_attackActionAccounting.active, 'actual realtime PC miss dispatch required')
                  return false
                },
                activeActor: () => missing('PC miss AI active-turn dispatch'),
                npcFlags: who => npcFlags(subject(who).sourcePath),
                retreat: () => missing('PC miss AI retreat action'),
                spell: () => missing('PC miss AI spell action'),
                actionTwo: () => missing('PC miss AI action2'),
                item: () => missing('PC miss AI item action'),
                idle: () => missing('PC miss AI idle action'),
                fighting: value =>
                  runOriginalNpcFightingAction(
                    {
                      guard: fn => draft.guard(fn),
                      packet: who => {
                        subject(who)
                        return packetAi()
                      },
                      npcFlags: who => npcFlags(subject(who).sourcePath),
                      setNpcFlags: () => missing('PC miss AI retreat flag'),
                      distance: (who, to) => {
                        const a = at(subject(who).sourcePath),
                          b = at(member(to)!.sourcePath)
                        return BigInt(Math.max(Math.abs(a.low - b.low), Math.abs(a.high - b.high)))
                      },
                      random,
                      retreat: () => missing('PC miss AI tactical retreat'),
                      tacticalThrow: (value, distance) => {
                        check(!invocation.tactical, 'PC miss tactical throw is nonreentrant')
                        invocation.tactical = true
                        try {
                          return tryOriginalNpcTacticalThrow(
                            {
                              guard: fn => draft.guard(fn),
                              npcFlags: who => npcFlags(subject(who).sourcePath),
                              setNpcFlags: (who, after) => {
                                subject(who)
                                check(
                                  invocation.tactical && invocation.flag === null,
                                  'actual PC miss tactical flag invocation required',
                                )
                                invocation.flag = {
                                  before: npcFlags(target.sourcePath) >>> 0,
                                  after,
                                  operation: 'tactical-throw',
                                }
                                try {
                                  changeSocial(() => stageOriginalSocialNpcWitnessFlags(social, _self, target, draft))
                                } finally {
                                  invocation.flag = null
                                }
                              },
                              throwingInvestment: who => {
                                subject(who)
                                return originalNpcRawBasicSkill(
                                  {
                                    objectType: () => 16,
                                    skillWord: (_who, index) => read.intArrayField(target, 0xdd, index),
                                  },
                                  target,
                                  3,
                                )
                              },
                              findThrowItem: () => missing('PC miss AI grenade inventory'),
                              throwRadius: () => missing('PC miss AI grenade radius'),
                              targetLocation: () => missing('PC miss AI throw target'),
                              pathBlocker: () => missing('PC miss AI throw path'),
                              withNearbyActors: () => missing('PC miss AI throw vicinity'),
                              dead: () => missing('PC miss AI throw target life'),
                              blocksThrow: () => missing('PC miss AI throw relationship'),
                              throwAt: () => missing('PC miss AI throw action'),
                            },
                            value,
                            distance,
                          )
                        } finally {
                          invocation.tactical = false
                        }
                      },
                      requestAttack: requestCounterattack,
                    },
                    value,
                  ),
                fleeing: () => missing('PC miss AI flee action'),
                surrendered: () => missing('PC miss AI surrendered action'),
              },
              state,
            )
          },
        }
        _self._p_pcStrikeAi = invocation
        try {
          runOriginalNpcImmediateAi(ai)
          aiReading = animationFreeze({
            completed: true,
            stages: animationFreeze([...stages]),
            ...(counterattack ? { counterattack } : {}),
          })
        } finally {
          _self._p_pcStrikeAi = null
        }
      },
      resolver: OriginalAttackResolutionHost = {
        guard: fn => draft.guard(fn),
        objectType: id => (field(id, 0x14f) === 15 ? 'Pc' : 'Npc'),
        random,
        sceneryLinkedObject: () => missing('scenery link'),
        redirectSceneryTarget: () => missing('scenery redirect'),
        consumeAmmo: (weapon, id, count, all) => {
          check(weapon === null && actor(id) === pc && count === 1 && !all, 'actual unarmed PC ammo request required')
          inputs()
          return true
        },
        itemSound: (_weapon, _from, _to, kind) => sound(kind),
        playSound: () => {
          muted()
          return -1
        },
        handleInsufficientAmmo: () => missing('ammo refusal'),
        handleNpcInsufficientAmmo: () => missing('NPC ammo refusal'),
        weaponMissileAid: () => missing('ranged missile'),
        weaponLoudness: () => 1,
        notifyAttackLoudness: notification,
        itemAptitudeCriticalFailureChance: () => missing('equipped failure'),
        rangedBlocker: () => missing('ranged blocker'),
        itemTargetInterferenceChance: () => missing('equipped interference'),
        itemMagicTechComplexity: () => missing('equipped complexity'),
        invokeAttackSkill: input =>
          performOriginalCombatSkill(skillHost, {
            ...input,
            userId: input.userId!,
            skill: readOriginalCombatSkillId(input.skill),
          }),
        invokeDodge: id =>
          performOriginalCombatSkill(skillHost, {
            userId: id,
            targetId: null,
            weaponId: null,
            targetLocation: { low: 0, high: 0 },
            skill: 1,
            hitLocation: undefined,
            flags: 0,
            difficulty: 0,
          }),
        showDodge: id => {
          check(actor(id) === target, 'actual PC strike Dodge recipient required')
          defenderServer.stagePcStrikeDodge(_self, target, draft)
        },
        trainingLevel: (id, skill) => skillFacts(id, skill).training,
        useFate: (id, kind) => {
          check(actor(id) === pc && kind === 2, 'actual attacking PC Fate2 required')
          return performAuthorityOriginalSourcePcFate(owned.modifiers, pc, kind, 'use', draft).nativeReturn
        },
        processCriticalMiss: value => {
          live()
          check(value === packet && !criticalMissResolved, 'actual once-only player critical miss required')
          resolveOriginalCriticalMiss(critical, value)
          criticalMissResolved = true
        },
        processMelee: value =>
          processOriginalMeleeAttack(
            {
              guard: fn => draft.guard(fn),
              itemSound: (_weapon, _from, _to, event) => sound(event),
              playSound: () => {
                muted()
                return -1
              },
              objectType: id => field(id, 0x14f),
              runNpcAi: recipientAi,
              objectEvent: (from, to, extra, slot, arg) => {
                check(arg === 0, 'actual melee event scalar required')
                event(from, to, extra, slot)
              },
              prepareCritical: value =>
                rollOriginalWeaponDamage(
                  {
                    guard: fn => draft.guard(fn),
                    objectType: id => (field(id, 0x14f) === 15 ? 'Pc' : 'Npc'),
                    critterFlags: id => field(id, 0xda),
                    critterFlags2: id => field(id, 0xdb),
                    spellFlags: id => field(id, 0x14),
                    skillLevel: () => missing('Backstab damage'),
                    random,
                    weaponDamage: (weapon, id, channel, skill, mask) => {
                      check(actor(id) === pc && weapon === null, 'actual PC unarmed damage range required')
                      return originalWeaponDamageRange(
                        {
                          guard: fn => draft.guard(fn),
                          intField: field,
                          intArrayField: () => missing('equipped damage array'),
                          damageBonus: () => readAuthorityResourceSourcePcDamageBonus(o.resources, pc, draft),
                          meleeDamagePercent: () => 100,
                          worn: () => {
                            inputs()
                            return null
                          },
                          hasNaturalAttacks: () => Number((field(pc.sourcePath, 0xda) & 0x2000800c) !== 0),
                          naturalAttackDamage: () => missing('natural attack damage'),
                          effectiveItemWeight: () => missing('thrown damage'),
                          adjustedMagicValue: () => missing('equipped damage magic'),
                        },
                        weapon,
                        id,
                        channel,
                        skill,
                        mask,
                      )
                    },
                  },
                  value,
                ),
              applyDamage: damage,
              actorSound: (id, kind) =>
                lookupOriginalActorSound(
                  {
                    guard: fn => draft.guard(fn),
                    objectType: a => field(a, 0x14f),
                    currentPc: () => null,
                    objectFlags: a => field(a, 0x13),
                    soundEffect: a => field(a, 0x21),
                  },
                  id,
                  kind,
                ),
              spellFlags: id => field(id, 0x14),
              initializeContext: () => missing('fire retaliation'),
            },
            value,
          ),
        processRanged: () => missing('ranged release'),
        notifyAttackEffects: (value, from, to, phase) => {
          check(
            value === packet && actor(from) === pc && actor(to) === pc && phase === 1,
            'actual PC attack effect operands required',
          )
          startOriginalAttackWeaponEyeCandy(
            from,
            to,
            phase,
            {
              guard: fn => draft.guard(fn),
              objectType: id => field(id, 0x14f),
              equippedWeapon: () => {
                inputs()
                return null
              },
              basicPrototype: () => missing('weapon effect prototype'),
              currentAid: id => field(id, 1),
              artRotation: aid => (aid >>> 11) & 7,
              effect: () => missing('weapon effect'),
              assertion: () => missing('weapon effect assertion'),
            },
            value,
          )
        },
        processTaunts: () => {
          live()
          check(!_self._p_impactPcPolicy.combatTaunts, 'actual headless taunt policy required')
        },
        hitFx: value =>
          originalHitEffects(
            {
              guard: fn => draft.guard(fn),
              objectType: id => field(id, 0x14f),
              weaponEffect: () => 0,
              zeroDamageEffect: status,
              damageEffect: (id, kind, _unused, context) =>
                originalDamageEffects(
                  {
                    guard: fn => draft.guard(fn),
                    processingMode: () => _self._p_attackProcessingGate.value,
                    intField: (id, k) => field(id, k),
                    controlledPc: () => pc.sourcePath,
                    violenceFilter: () => _self._p_impactPcPolicy.violenceFilter,
                    allocate: request => _self._p_allocateDamageEffect(w, request, draft, live),
                    statusEffects: status,
                  },
                  id,
                  kind,
                  context,
                ),
            },
            value,
          ),
      }
    try {
      const result = releaseOriginalAttackFromFrame({
        guard: fn => draft.guard(fn),
        sourceId: () => pc.sourcePath,
        targetId: () => target.sourcePath,
        frameHitLocation: () => c.frame.hitLocation,
        targetFlags: id => field(id, 0x13),
        assertion: () => missing('release assertion'),
        debugBreak: () => missing('release debug break'),
        initializeContext: (from, to) => {
          check(actor(from) === pc && actor(to) === target && !packet, 'actual new PC combat context required')
          return (packet = initializeOriginalCombatContext(
            { targetLocation: undefined, difficulty: undefined },
            from,
            to,
            {
              guard: fn => draft.guard(fn),
              intField: field,
              selectWeapon: () => {
                inputs()
                return null
              },
              weaponSkill: () => 2,
              weaponRange: () => 1,
              location: at,
              query45F9D0: () => {
                readAuthorityOriginalSpellHealModifiers(owned.modifiers, pc, target, draft)
                return 0
              },
              query4AF260: () => missing('Backstab sight'),
              query4AF470: () => missing('Backstab hearing'),
            },
          ))
        },
        resolveContext: value => {
          check(value === packet, 'actual PC release context required')
          return resolveOriginalAttack(resolver, value)
        },
      })
      assertAuthorityRawPlanningData(raw)
      _self._p_pcStrikeReleaseReadings.set(
        draft,
        animationFreeze({
          result,
          context: packet ? animationFreeze({ ...packet, damage: animationFreeze([...packet.damage]) }) : null,
          prepared: preparedDamage,
          application: applied,
          ai: aiReading,
          ...(selfApplied === undefined ? {} : { selfApplied }),
        }),
      )
      return result
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  }
}
