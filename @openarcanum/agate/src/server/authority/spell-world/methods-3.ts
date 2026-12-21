import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import {
  readOriginalPcKnockdownArt,
} from '../OriginalPcMotionContent'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readOriginalPcAttackArt,
} from '../OriginalPcMotionContent'
import {
  readOriginalPcVaultArt,
  readOriginalPcMovementArt,
} from '../OriginalPcMotionContent'
import {
  originalSourceNpcCombatResourceProfile,
} from '../OriginalSourceNpcCombatProfiles'
import {
  createHash,
} from 'node:crypto'
import {
  createOriginalDamageAnimationGoal,
  stepOriginalDamageAnimationGoal,
  ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE,
  type OriginalDamageAnimationContext,
  type OriginalDamageAnimationGoalHost,
} from '../OriginalDamageAnimationGoal'
import {
  assertOriginalAnimEyeCandyContent,
  readOriginalDamageEyeCandyNativeFacts,
  type OriginalAnimEyeCandyContent,
} from '../OriginalAnimEyeCandyContent'
import {
  decodeOriginalEyeCandyArtId,
  setOriginalEyeCandyArtScale,
} from '@openarcanum/original-formats/art/OriginalEyeCandyArt'
import {
  bindOriginalSocialNativeEquipmentWorld,
} from '../OriginalConversationState'
import {
  readOriginalSpellActorState,
} from '../OriginalSpellActorState'
import {
  createOriginalNpcReactionState,
} from '../OriginalNpcReactionState'
import {
  createOriginalNpcExperienceState,
  readOriginalNpcExperienceActor,
} from '../OriginalNpcExperience'
import {
  readOriginalCombatMode,
  enterOriginalCombatMode,
  type OriginalCombatModeHost,
} from '../../combat/OriginalCombatMode'
import {
  ORIGINAL_STUN_RUN_TABLE,
} from '../OriginalStunGoalRun'
import {
  requestOriginalFidget,
  ORIGINAL_FIDGET_GOAL_HEADER,
} from '../../combat/OriginalFidget'
import {
  originalCritterIsDead,
  originalCritterCanAct,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  bindOriginalSocialNpcImpactWorld,
} from '../OriginalConversationState'
import {
  originalSocialActor,
  originalSocialArray,
  originalSocialReference,
} from '../../dialogue/OriginalSocialCatalog'
import {
  createOriginalNpcImpactMemory,
} from '../OriginalNpcImpactMemory'
import {
  bindOriginalSocialNpcWitnessWorld,
} from '../OriginalConversationState'
import {
  withAuthorityOriginalSourceAttackInputs,
} from '../AuthorityOriginalSourceAttackInputs'
import {
  type OriginalDamageAnimFxRequest,
} from '../../combat/OriginalDamageEffects'
import {
  originalCurrentAidAnimation,
} from '../../../shared/entity/OriginalCurrentAid'
import {
  continueOriginalActorAfterInterrupt,
} from '../../combat/OriginalActorPostInterrupt'
import {
  readAuthorityOriginalActorOwnedTurn,
} from '../AuthorityOriginalActorAnimation'
import {
  bindOriginalSourceActorWordWorld,
} from '../OriginalSourceActorWords'
import type {
  AuthorityOriginalAttackPlanningCapture,
} from '../AuthorityOriginalAttackNative'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import type AuthorityOriginalSourceAttackInputs from '../AuthorityOriginalSourceAttackInputs'
import {
  bindAuthorityOriginalCurrentAidAttackNative,
  assertAuthorityOriginalCurrentAidMetadata,
} from '../AuthorityOriginalCurrentAid'
import AuthorityOriginalAttackPayload, {
  readAuthorityOriginalAttackPayloadSlot,
  assertAuthorityOriginalAttackMutationCallback,
  type AuthorityOriginalAttackCallback,
  disposeAuthorityOriginalAttackPayload,
} from '../AuthorityOriginalAttackPayload'
import {
  applyAuthorityNativeRunningFatigue,
  type default as AuthorityNativeRunningFatigue,
} from '../AuthorityNativeRunningFatigue'
import AuthorityOriginalAttackNative, {
  readAuthorityOriginalAttackNativeRunningFatigueClaim,
  readAuthorityOriginalAttackNativeBindings,
  peekAuthorityOriginalAttackNativeActorState,
} from '../AuthorityOriginalAttackNative'

import {
  captureAuthorityAiActivity,
  readAuthorityAiActivity,
} from '../AuthorityAi'
import {
  findOriginalActorCompatibleGoal,
  findOriginalActorHeader8ZeroGoal,
  interruptOriginalActorGoalSlots,
  decideOriginalActorGoalInterrupt,
  type OriginalActorGoalHeader,
  type OriginalActorGoalSlot,
} from '../OriginalActorGoalSlots'
import type Entity from '../../../shared/entity/Entity'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  readOriginalAnimationSchedulerCells,
  type OriginalAnimationCellKey,
  type OriginalAnimationCellView,
  type OriginalAnimationPhysicalScratch,
} from '../OriginalAnimationScheduler'
import type {
  OriginalNotificationWrites,
} from '../OriginalNotificationReferences'
import {
  initializeOriginalActorGoalData,
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import {
  readOriginalAttackGoalTable,
  type OriginalAttackGoalId,
} from '../OriginalAttackGoalRun'
import AuthorityOriginalPcMotion, {
  assertAuthorityOriginalPcCombatStandPose,
} from '../AuthorityOriginalPcMotion'
import AuthorityResources from '../AuthorityResources'
import {
  readAuthorityResourceActor,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import AuthorityOriginalCurrentAid, {
  stageAuthorityOriginalSourcePcCombatAid,
  readAuthorityOriginalSourcePcCombatAidWork,
  peekAuthorityOriginalCurrentAid,
} from '../AuthorityOriginalCurrentAid'
import AuthorityOriginalSpellHealModifiers from '../AuthorityOriginalSpellHealModifiers'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
import {
  ORIGINAL_DEATH_RUN_TABLE,
} from '../OriginalDeathGoalRun'
import AuthorityEyeCandyPool, {
  assertAuthoritySourceSceneryEffectTargetsExcluded,
} from '../AuthorityEyeCandyPool'
const damageOverlayBind = AuthorityEyeCandyPool.prototype.bindNativeDamage,
  damageOverlayFore = AuthorityEyeCandyPool.prototype.nativeDamageForeWords,
  damageOverlayWrite = AuthorityEyeCandyPool.prototype.nativeDamageWriteFore,
  damageOverlayMetadata = AuthorityEyeCandyPool.prototype.nativeDamageMetadata,
  damageOverlayRestore = AuthorityEyeCandyPool.prototype.assertNativeDamageRestore,
  corpseOverlayBits = AuthorityEyeCandyPool.prototype.nativeActorOverlayBits
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
} from '../AuthorityOriginalSourceRestore'
import {
  readAuthorityOriginalCastingSourceGoalSlot,
  assertAuthorityOriginalCastingSourceGoalPolicy as castingGoalPolicy,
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
  animationApply,
  animationAssertDraft,
  animationFreeze,
  animationReferenceHandle,
  animationReferenceResolve,
  animationWeakGet,
  check,
  nativePortalBind,
  npcAppend,
  npcCaptureLive,
  npcOwnerGet,
  type AnimationWork,
  type AuthorityOriginalDamageOverlayClaim,
  type DamageCell,
  type DamageInvocation,
} from './support'
import {
  attackInputPoseRoutes,
  attackNativeMetadata,
  attackNativeOwners,
  attackPresentationHas,
  attackPresentationOwn,
  fidgetCapture,
  nativeOverlayBits,
  sourceAttackTargetInputMetadataRead,
  type AuthorityOriginalAttackPlanningServices,
} from '../AuthorityOriginalSpellWorld'

export function _m_stageSourcePcCombatAid(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  aid: number,
  draft: ScriptTransactionDraft,
): void {
  const { options: o, owned } = _self._p_scope(),
    row = _self._p_sourceAttack,
    w = _self._p_animationWork,
    content = _self._p_pcMotionContent,
    motion = _self._p_pcMotion
  check(
    row &&
      row.native === native &&
      w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      w.adapters.attack &&
      content &&
      motion &&
      !_self._p_pcCombatAidClaim,
    'actual unreserved Source PC animation Work required',
  )
  draft.guard(() => {
    _self.sourceAttackPcCombatArt(native, token, aid, draft)
    // The retained body is already joined to its actual common cell. Do not
    // ask the public pose projection to read between the two native installs.
    if (!_self._p_pcCombatEntryBody(w, aid)) assertAuthorityOriginalPcCombatStandPose(motion)
    const beforeWord = peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft),
      claim = animationFreeze({
        owner: owned.aid,
        native,
        callback: token,
        draft,
        work: w,
        actor: row.actor,
        content,
        beforeWord,
        afterWord: aid,
      })
    _self._p_pcCombatAidClaim = claim
    try {
      check(
        stageAuthorityOriginalSourcePcCombatAid(owned.aid, _self, native, token, draft),
        'destroyed PC has no combat Stand writer',
      )
      const actual = readAuthorityOriginalSourcePcCombatAidWork(owned.aid, _self, native, draft)
      assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
      check(
        actual &&
          actual.afterWord === aid &&
          peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft) === aid &&
          _self._p_animationWork === w &&
          _self._p_sourceAttack === row &&
          _self._p_pcCombatAidClaim === claim &&
          _self.sourceCombatState(draft).pcCritterFlags === 0x40000,
        'PC combat word changed during actual writer',
      )
      check(w.pcAttackPresentation.length < 4096, 'bounded PC combat word tape required')
      const steps = w.pcAttackPresentation.slice()
      npcAppend(
        steps,
        animationFreeze({ beforeWord, afterWord: aid, nativeStepsBefore: w.attackPresentation?.steps.length ?? 0 }),
      )
      w.pcAttackPresentation = animationFreeze(steps)
    } finally {
      if (_self._p_pcCombatAidClaim === claim) _self._p_pcCombatAidClaim = null
    }
  })
}

export function _m_nativePcAidRestoreReading(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalCurrentAid,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: AuthorityOriginalSourceRestorePhase,
) {
  const { options: o, owned } = _self._p_scope(),
    w = _self._p_nativeAttackRestore,
    pair = _self._p_sourceAttack
  check(
    owned.aid === owner && w && pair && w.native === pair.native && w.generation === generation,
    'actual native PC/current AID restore pairing required',
  )
  readAuthorityOriginalSourceRestore(generation, _self._p_animationOwners(), phase)
  const saved = w.image.pcAid,
    content = _self._p_pcMotionContent,
    r = _self._p_animationRestore
  check(content && r?.generation === generation, 'actual native PC restore content/common reservation required')
  let fidgetKey: OriginalAnimationCellKey | null = null
  if (saved.fidget) {
    const row = saved.fidget,
      cell = r.receipt.cells.find(
        c =>
          c.slot === row.slot &&
          c.generation === row.generation &&
          c.allocationSerial === row.allocationSerial &&
          c.lane === 'fidget' &&
          c.subject === o.player.sourcePath,
      )
    check(cell, 'actual restored PC fidget allocation missing')
    fidgetKey = cell.key
  }
  let stunKey: OriginalAnimationCellKey | null = null
  if (saved.stun) {
    const row = saved.stun,
      cell = r.receipt.cells.find(
        c =>
          c.slot === row.slot &&
          c.generation === row.generation &&
          c.allocationSerial === row.allocationSerial &&
          c.lane === 'stun' &&
          c.subject === o.player.sourcePath,
      )
    check(cell, 'actual restored PC stun allocation missing')
    stunKey = cell.key
  }
  let strikeKey: OriginalAnimationCellKey | null = null
  if (saved.strike) {
    const row = saved.strike,
      cell = r.receipt.cells.find(
        c =>
          c.slot === row.slot &&
          c.generation === row.generation &&
          c.allocationSerial === row.allocationSerial &&
          c.lane === 'attack' &&
          c.subject === o.player.sourcePath,
      )
    check(
      cell &&
        w.image.pcAttacks.some(
          attack =>
            attack.cell.slot === cell.slot &&
            attack.cell.generation === cell.generation &&
            attack.cell.allocationSerial === cell.allocationSerial,
        ),
      'actual restored PC strike allocation missing',
    )
    strikeKey = cell.key
  }
  let knockdownKey: object | null = null
  if (saved.prone) {
    check(saved.knockdown, 'prone origin required')
    let key = _self._p_restoredProneKeys.get(w)
    if (!key) {
      key = animationFreeze({})
      _self._p_restoredProneKeys.set(w, key)
    }
    knockdownKey = key
  } else if (saved.knockdown) {
    const row = saved.knockdown,
      cell = r.receipt.cells.find(
        c =>
          c.slot === row.slot &&
          c.generation === row.generation &&
          c.allocationSerial === row.allocationSerial &&
          c.lane === 'knockdown' &&
          c.subject === o.player.sourcePath,
      )
    check(
      cell &&
        w.image.pcAttacks.some(
          goal =>
            goal.cell.lane === 'knockdown' &&
            goal.cell.slot === cell.slot &&
            goal.cell.generation === cell.generation &&
            goal.cell.allocationSerial === cell.allocationSerial,
        ),
      'actual restored PC knockdown allocation missing',
    )
    knockdownKey = cell.key
  }
  const deathKey = w.image.pcDeath?.aidBound ? w.deathKey : null
  const motion = _self.nativePcMotionRestoreReading(_self._p_pcMotion!, generation, phase).motion
  const actionMotion =
    motion && ((motion.word >>> 6) & 31) === 13
      ? animationFreeze({ owner: _self._p_pcMotion!, cell: motion.cell.key })
      : null
  if (motion) {
    if (actionMotion) readOriginalPcVaultArt(content, saved.currentAid)
    else readOriginalPcMovementArt(content, saved.currentAid)
  } else if (knockdownKey) {
    readOriginalPcKnockdownArt(content, saved.currentAid)
  } else if (deathKey) readOriginalPcDeathArt(content, saved.currentAid)
  else if (stunKey) readOriginalPcStunArt(content, saved.currentAid)
  else if (strikeKey && originalCurrentAidAnimation(saved.currentAid) !== 0)
    readOriginalPcAttackArt(content, saved.currentAid)
  else if (saved.currentAid & 1) readOriginalPcCombatStandArt(content, saved.currentAid)
  return animationFreeze({
    actor: o.player,
    content,
    word: saved.currentAid,
    revision: saved.revision,
    fidgetKey,
    stunKey,
    deathKey,
    strikeKey,
    knockdownKey,
    prone: saved.prone ? saved.knockdown : null,
    actionMotion,
  })
}

export function _m_nativePcFateRestoreReading(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalSpellHealModifiers,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: AuthorityOriginalSourceRestorePhase,
) {
  const { options: o, owned } = _self._p_scope(),
    w = _self._p_nativeAttackRestore,
    pair = _self._p_sourceAttack
  check(
    owned.modifiers === owner && w && pair && w.native === pair.native && w.generation === generation,
    'actual native PC/Fate restore pairing required',
  )
  readAuthorityOriginalSourceRestore(generation, _self._p_animationOwners(), phase)
  return animationFreeze({ actor: o.player, flags: w.image.pcFateFlags })
}

export function _m_nativePcMotionRestoreReading(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalPcMotion,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: AuthorityOriginalSourceRestorePhase,
) {
  const { options: o } = _self._p_scope(),
    w = _self._p_nativeAttackRestore,
    pair = _self._p_sourceAttack
  check(
    owner === _self._p_pcMotion && w && pair && w.native === pair.native && w.generation === generation,
    'actual native PC motion restore pairing required',
  )
  readAuthorityOriginalSourceRestore(generation, _self._p_animationOwners(), phase)
  check(
    w.image.pcMotion.contentIdentity === _self._p_pcMotionContent?.identity && w.image.pcMotion.mapId === o.map.id,
    'native PC motion restore content/map differs',
  )
  const image = w.image.pcMotion
  let motion: import('../AuthorityOriginalPcMotion').OriginalPcMotionSnapshot['nativeMotion'] | null = null
  if (image.profile === 'selected-source-pc16086-native-checkpoint-v1') {
    const r = _self._p_animationRestore,
      saved = image.cell
    check(r?.generation === generation, 'active PC motion requires its actual common restore reservation')
    const cell = r.receipt.cells.find(
      cell =>
        cell.slot === saved.slot &&
        cell.generation === saved.generation &&
        cell.allocationSerial === saved.allocationSerial &&
        cell.lane === saved.lane &&
        cell.subject === o.player.sourcePath,
    )
    check(
      cell &&
        w.image.pcAttacks.some(
          row =>
            row.cell.slot === cell.slot &&
            row.cell.generation === cell.generation &&
            row.cell.allocationSerial === cell.allocationSerial,
        ),
      'active PC motion lost its actual restored common payload',
    )
    motion = animationFreeze({
      profile: 'original-pc-action-motion-v1',
      cell,
      word: image.word,
      frameIntervalMs: image.frameIntervalMs,
      frameStartGameMs: image.frameStartGameMs,
    })
  }
  return animationFreeze({ image, motion, word: w.image.pcAid.currentAid, target: o.target, death: w.image.pcDeath })
}

export function _m_bindSourceAttack(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, server: AuthorityServer): void {
  const b = readAuthorityOriginalAttackNativeBindings(native),
    { options: o, owned } = _self._p_scope()
  check(
    !_self._p_sourceAttack &&
      _self._p_animation &&
      _self._p_casting &&
      !_self._p_animationWork &&
      !_self._p_animationRestore &&
      !_self._p_preparing &&
      !_self._p_restore &&
      !_self._p_transitioning &&
      !_self._p_loadingPcMotion &&
      _self._p_reads === 0,
    'quiescent existing common Source World required',
  )
  check(
    b.world === _self && b.engine === o.scripts.engine && o.realtime === true,
    'genuine realtime native Source owner required',
  )
  const keys = ['manager', 'map', 'player', 'scripts', 'resources', 'references', 'ownership', 'catalog'] as const
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!
    check(b[key] === o[key], 'native Source owner tuple differs: ' + key)
  }
  check(
    b.actor !== o.player &&
      b.actor.map === o.map &&
      o.manager.entities.get(b.actor.id) === (b.actor as unknown as Entity) &&
      !_self._p_npcRow(b.actor) &&
      !_self._p_actorRotationEnrollments.has(b.actor.sourcePath),
    'Source Attack actor has another retained motion/current-word owner',
  )
  const registry = o.manager.entities,
    stamp = captureManagerPlanningAllocation(o.manager, b.actor as unknown as Entity, registry)
  try {
    const module = require('../AuthorityServer') as typeof import('../AuthorityServer'),
      read = module.readAuthorityOriginalSourceAttackFactoryOwners,
      assertServerMetadata = module.assertAuthorityOriginalSourceAttackFactoryMetadata
    assertServerMetadata(server, _self, b.actor)
    const r = read(server, _self, b.actor)
    check(
      r.world === _self &&
        r.manager === o.manager &&
        r.maps === o.maps &&
        r.map === o.map &&
        r.player === o.player &&
        r.scripts === o.scripts &&
        r.resources === o.resources &&
        r.references === o.references &&
        r.casting === _self._p_casting &&
        r.pool === owned.pool &&
        r.admission === o.admission,
      'actual Source Server factory pairing required',
    )
    const activity = captureAuthorityAiActivity(r.ai, b.actor)
    check(
      readAuthorityAiActivity(activity, r.ai).managed === false,
      'Source Attack actor already has an actual AI writer',
    )
    const actorPath = attackPresentationOwn(b.actor, 'sourcePath')
    check(
      actorPath && attackPresentationHas(actorPath, 'value') && typeof actorPath.value === 'string',
      'actual Source actor path DATA required',
    )
    const payload = new AuthorityOriginalAttackPayload(_self),
      row = animationFreeze({
        native,
        payload,
        actor: b.actor,
        actorId: actorPath.value,
        inputs: b.inputs,
        grant: animationFreeze({}),
        server: new WeakRef(server),
        readServer: read,
        readTerrain: module.readAuthorityOriginalSourceAttackInitialTerrain,
        readMotionContent: module.readAuthorityOriginalSourceAttackInitialMotionContent,
        readWeaponContent: module.readAuthorityOriginalSourceWeaponEyeCandyContent,
        readDamageContent: module.readAuthorityOriginalSourceDamageEyeCandyContent,
        readDamageCoordinator: module.readAuthoritySourcePcCombatDamageCoordinator,
        readSoundPolicy: module.readAuthorityOriginalSourceAttackSoundPolicy,
        readProjectileBirths: module.readAuthorityOriginalSourceProjectileBirthOwner,
        assertServerMetadata,
        planning: animationFreeze({
          crossing: module.captureAuthorityServerAttackCrossingRefresh,
          capture: module.captureAuthorityServerAttackPlanningServices,
          read: module.readAuthorityServerAttackPlanningServices,
          assert: module.assertAuthorityServerAttackPlanningServices,
          scenery: module.assertAuthorityServerAttackPlanningSceneryGoalPolicy,
          dispose: module.disposeAuthorityServerAttackPlanningServices,
        }),
      })
    check(
      _self._p_options === o && _self._p_owned === owned && !_self._p_sourceAttack,
      'Source World changed during attack pairing',
    )
    assertManagerPlanningAllocation(o.manager, stamp, b.actor as unknown as Entity, registry)
    _self._p_sourceAttack = row
    _self._p_attackBinding = true
    _self._p_portalDoors = r.doors
    _self._p_portalArt = module.readAuthorityOriginalSourcePortalArtContent(server, _self, b.actor)
    animationApply(nativePortalBind, r.doors, [_self])
    let poseBound = false
    const experienceBefore = _self._p_npcExperience,
      experienceInitialBefore = _self._p_npcExperienceInitial
    try {
      animationApply(attackInputPoseRoutes().bind, undefined, [b.inputs, native, _self])
      poseBound = true
      bindAuthorityOriginalCurrentAidAttackNative(owned.aid, native, _self, b.actor, o.references)
      bindOriginalSourceActorWordWorld(_self, o.resources, native)
      bindOriginalSocialNpcImpactWorld(o.social, _self)
      bindOriginalSocialNativeEquipmentWorld(o.social, _self)
      const declarations = [module.readAuthorityOriginalSourceAttackInitialMetadata(server, _self, b.actor)],
        target = module.findAuthorityOriginalSourceAttackTargetMetadata(server, _self, b.actor, o.target)
      if (target && o.target !== b.actor) declarations.push(target)
      const memory = declarations.map(metadata => {
        const record = metadata.actorSource,
          source = originalSocialActor(o.catalog, record.sourcePath)
        check(
          record.typeId === 16 &&
            source.type === 'Npc' &&
            source.source.sourceSha256 === record.mobile.sha256 &&
            source.prototypeSource.sourceSha256 === record.prototype.sha256,
          'NPC memory requires the actual captured Source records',
        )
        for (const name of ['NPC_WHO_HIT_ME_LAST', 'NPC_SHIT_LIST_IDX'])
          check(
            Object.hasOwn(record.fields, name) &&
              JSON.stringify(source.fields[name]) === JSON.stringify(record.fields[name]),
            'NPC memory Source field differs: ' + name,
          )
        const hostility = originalSocialArray(source, 'NPC_SHIT_LIST_IDX', 24)
        check(
          !hostility ||
            (hostility.entries.length <= 4096 && hostility.entries.every((entry, index) => entry.slot === index)),
          'sparse initial NPC hostility requires its original indexed-array owner',
        )
        return {
          id: record.sourcePath,
          lastAttackerId: originalSocialReference(source, 'NPC_WHO_HIT_ME_LAST'),
          hostileIds:
            hostility?.entries.map(entry => originalSocialReference(source, 'NPC_SHIT_LIST_IDX', entry.slot)) ?? [],
        }
      })
      _self._p_npcImpactMemory = createOriginalNpcImpactMemory(memory)
      _self._p_npcImpactMemoryInitial = _self._p_npcImpactMemory
      _self._p_npcReactions = createOriginalNpcReactionState(
        target && o.target !== b.actor
          ? [
              {
                id: o.target.sourcePath,
                critterFlags: target.actorSource.fields.CRITTER_FLAGS as number,
                combatFocusId: originalSocialReference(
                  originalSocialActor(o.catalog, o.target.sourcePath),
                  'NPC_COMBAT_FOCUS',
                ),
                fleeingFromId: originalSocialReference(
                  originalSocialActor(o.catalog, o.target.sourcePath),
                  'CRITTER_FLEEING_FROM',
                ),
              },
            ]
          : [],
      )
      _self._p_npcReactionsInitial = _self._p_npcReactions
      bindOriginalSocialNpcWitnessWorld(o.social, _self)
      if (_self._p_npcExperienceEnrolled) {
        if (target && o.target !== b.actor)
          check(
            readOriginalNpcExperienceActor(_self._p_npcExperience, o.target.sourcePath).experiencePool ===
              target.actorSource.fields.NPC_EXPERIENCE_POOL,
            'Native target Source experience enrollment differs',
          )
      } else {
        _self._p_npcExperience = createOriginalNpcExperienceState(
          target && o.target !== b.actor
            ? [{ id: o.target.sourcePath, experiencePool: target.actorSource.fields.NPC_EXPERIENCE_POOL as number }]
            : [],
        )
        _self._p_npcExperienceInitial = _self._p_npcExperience
      }
      const content = row.readDamageContent(server, _self, b.actor)
      if (content) {
        _self._p_damageContent = content
        animationApply(damageOverlayBind, owned.pool, [_self, _self._p_damageOverlayGrant, content])
      }
    } catch (error) {
      const errors: unknown[] = [error]
      if (poseBound)
        try {
          animationApply(attackInputPoseRoutes().retire, undefined, [b.inputs, native, _self])
        } catch (fault) {
          npcAppend(errors, fault)
        }
      try {
        disposeAuthorityOriginalAttackPayload(payload)
      } catch (fault) {
        npcAppend(errors, fault)
      }
      _self._p_sourceAttack = null
      _self._p_npcImpactMemory = createOriginalNpcImpactMemory()
      _self._p_npcImpactMemoryInitial = _self._p_npcImpactMemory
      _self._p_npcReactions = createOriginalNpcReactionState()
      _self._p_npcReactionsInitial = _self._p_npcReactions
      _self._p_npcExperience = experienceBefore
      _self._p_npcExperienceInitial = experienceInitialBefore
      if (errors.length > 1) throw new AggregateError(errors, 'Source Attack pairing cleanup failed')
      throw error
    } finally {
      _self._p_attackBinding = false
    }
  } finally {
    disposeManagerPlanningAllocation(o.manager, stamp)
  }
}

export function _m_attackPayloadOwners(_self: AuthorityOriginalSpellWorld, payload: AuthorityOriginalAttackPayload): Readonly<
  Omit<ReturnType<typeof readAuthorityOriginalAttackNativeBindings>, 'engine'> & {
    native: AuthorityOriginalAttackNative
  }
> {
  const { options: o } = _self._p_scope(),
    row = _self._p_sourceAttack
  check(row && row.payload === payload, 'foreign Attack payload')
  return animationFreeze({
    world: _self,
    native: row.native,
    inputs: row.inputs,
    actor: row.actor,
    manager: o.manager,
    map: o.map,
    player: o.player,
    scripts: o.scripts,
    resources: o.resources,
    references: o.references,
    ownership: o.ownership,
    catalog: o.catalog,
  })
}

export function _m_assertSourceAttackNativeMetadata(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative): void {
  const { options: o, owned } = _self._p_scope(),
    row = _self._p_sourceAttack
  check(row && row.native === native, 'actual paired Source Attack Native metadata required')
  const server = npcCaptureLive(row.server)
  check(server, 'actual Source Attack Server metadata expired')
  row.assertServerMetadata(server, _self, row.actor)
  check(
    _self._p_options === o && _self._p_owned === owned && _self._p_sourceAttack === row,
    'Source Attack World metadata expired',
  )
}

export function _m_sourceAttackRestoreOwners(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative): AuthorityOriginalSourceRestoreOwners {
  const { options: o } = _self._p_scope(),
    row = _self._p_sourceAttack
  check(
    row &&
      row.native === native &&
      !_self._p_animationWork &&
      !_self._p_animationDraining &&
      !_self._p_attackBinding &&
      !_self._p_nativeAttackRestorePreparing,
    'quiescent actual Native restore pair required',
  )
  animationApply(attackNativeMetadata, _self, [native])
  return animationFreeze({
    manager: o.manager,
    map: o.map,
    player: o.player,
    target: o.target,
    resources: o.resources,
    scripts: o.scripts,
  })
}

export function _m_nativeDamageActorEnrollment(_self: AuthorityOriginalSpellWorld, pool: AuthorityEyeCandyPool, grant: object, content: OriginalAnimEyeCandyContent) {
  _self._p_assertDamageOverlayBinding(pool, grant, content)
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair && _self._p_attackBinding && !_self._p_animationWork && !_self._p_nativeAttackRestore && !_self._p_restore,
    'Native FX enrollment belongs to initial pairing',
  )
  animationApply(attackNativeMetadata, _self, [pair.native])
  const owner = o.lightContent.owner(pair.actor.sourcePath)
  check(
    owner && owner.type === 'Npc' && owner.kind === 'source' && owner.prototypeId === pair.actor.base.prototype,
    'Native FX actor requires its own immutable source',
  )
  return animationFreeze({
    actor: pair.actor,
    currentAid: owned.aid,
    resources: o.resources,
    scripts: o.scripts,
    lights: o.overlayLights,
    maps: o.maps,
    resourceProfile: originalSourceNpcCombatResourceProfile(owner.prototypeId),
  })
}

export function _m_sourceAttackOwnedOverlayBits(_self: AuthorityOriginalSpellWorld, 
  inputs: AuthorityOriginalSourceAttackInputs,
  actor: AuthorityEntity,
): number | undefined {
  _self._p_scope()
  const pair = _self._p_sourceAttack
  if (!pair) return undefined
  check(pair.inputs === inputs && pair.actor === actor, 'actual primary Source overlay flag consumer required')
  if (_self._p_attackBinding || !_self._p_damageContent) return undefined
  return animationApply(nativeOverlayBits, _self._p_scope().owned.pool, [
    _self,
    _self._p_damageOverlayGrant,
    actor,
  ]) as number
}

export function _m_assertDamageOverlayActor(_self: AuthorityOriginalSpellWorld, 
  pool: AuthorityEyeCandyPool,
  grant: object,
  actor: AuthorityEntity,
  effectId: string,
  definitionId: number,
  foreIndex: number,
  prefix: 'before' | 'current' | 'restore',
): void {
  const content = _self._p_damageContent
  check(content, 'actual native damage actor content required')
  _self._p_assertDamageOverlayBinding(pool, grant, content)
  const { options: o } = _self._p_scope()
  check(
    actor === o.player || actor === o.target || actor === _self._p_sourceAttack?.actor,
    'native damage actor is outside its real World',
  )
  if (prefix === 'restore') {
    const work = _self._p_nativeAttackRestore,
      row = work?.image.damage.find(row => row.effectId === effectId),
      reference = row && work!.references.find(ref => ref.id === row.state.actorId)
    check(
      work &&
        row &&
        reference?.actor === actor &&
        row.state.data.definitionId === definitionId &&
        row.state.data.foreIndex === foreIndex,
      'native damage restore play has no genuine actor payload',
    )
    return
  }
  check(prefix === 'before' || prefix === 'current', 'native damage ownership prefix required')
  const work = _self._p_animationWork,
    rows = work ? (prefix === 'before' ? work.damageBefore : work.damageAfter) : _self._p_damageCells,
    row = rows.find(row => row.effectId === effectId)
  check(
    row &&
      row.actor.deref() === actor &&
      row.state.data.definitionId === definitionId &&
      row.state.data.foreIndex === foreIndex,
    'native damage play has no genuine actor payload',
  )
  _self._p_assertDamageCell(
    row,
    work
      ? prefix === 'before'
        ? work.beforeCells
        : work.phase === 'preparing'
          ? work.plan.cells()
          : work.receipt!.cells
      : readOriginalAnimationSchedulerCells(_self._p_animation!),
  )
}

export function _m_damageOverlayRestoreReading(_self: AuthorityOriginalSpellWorld, 
  pool: AuthorityEyeCandyPool,
  grant: object,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: AuthorityOriginalSourceRestorePhase,
) {
  const content = _self._p_damageContent
  check(content, 'actual native damage restore content required')
  _self._p_assertDamageOverlayBinding(pool, grant, content)
  const w = _self._p_nativeAttackRestore,
    pair = _self._p_sourceAttack,
    { options: o } = _self._p_scope()
  check(
    w && pair && w.native === pair.native && w.generation === generation,
    'native overlay restore must join the actual World restore',
  )
  readAuthorityOriginalSourceRestore(generation, _self._p_animationOwners(), phase)
  return animationFreeze(
    w.image.damage.map(row =>
      animationFreeze({
        actor: _self._p_damageActor(row.state.actorId),
        effectId: row.effectId,
        definitionId: row.state.data.definitionId,
        artWord: row.state.data.artWord,
        foreIndex: row.state.data.foreIndex,
        started: (row.state.data.flags & 0x40) !== 0 && row.state.data.foreIndex >= 0,
      }),
    ),
  )
}

export function _m_publishDamageOverlayRestore(_self: AuthorityOriginalSpellWorld, 
  pool: AuthorityEyeCandyPool,
  grant: object,
  generation: AuthorityOriginalSourceRestoreGeneration,
): void {
  const content = _self._p_damageContent
  check(content, 'actual native damage restore content required')
  _self._p_assertDamageOverlayBinding(pool, grant, content)
  const w = _self._p_nativeAttackRestore
  check(
    w &&
      w.generation === generation &&
      w.phase === 'applied' &&
      !w.overlayPublished &&
      !_self._p_nativeAttackRestoreTransitioning,
    'actual applied native overlay restore publication required',
  )
  readAuthorityOriginalSourceRestore(generation, _self._p_animationOwners(), 'publication')
  w.overlayPublished = true
}

export function _m__p_assertDamageOverlayBinding(_self: AuthorityOriginalSpellWorld, pool: AuthorityEyeCandyPool, grant: object, content: OriginalAnimEyeCandyContent): void {
  const { owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair && owned.pool === pool && grant === _self._p_damageOverlayGrant && _self._p_damageContent === content,
    'actual private native damage overlay pairing required',
  )
  assertOriginalAnimEyeCandyContent(content)
  const server = npcCaptureLive(pair.server)
  check(
    server && pair.readDamageContent(server, _self, pair.actor) === content,
    'native damage content lost its real Source Server',
  )
}

export function _m_damageOverlayClaim(_self: AuthorityOriginalSpellWorld, 
  pool: AuthorityEyeCandyPool,
  grant: object,
  draft: ScriptTransactionDraft,
): AuthorityOriginalDamageOverlayClaim {
  const content = _self._p_damageContent
  check(content, 'actual native damage content required')
  _self._p_assertDamageOverlayBinding(pool, grant, content)
  const invocation = _self._p_damageInvocation
  check(
    invocation &&
      invocation.draft === draft &&
      _self._p_animationWork === invocation.work &&
      invocation.work.phase === 'preparing',
    'actual selected native damage invocation required',
  )
  invocation.validate()
  check(_self._p_damageInvocation === invocation, 'native damage invocation changed')
  check(invocation.actor === _self._p_damageActor(invocation.actor.sourcePath), 'native damage invocation actor changed')
  return animationFreeze({
    actor: invocation.actor,
    content,
    effectId: invocation.effectId,
    definitionId: invocation.definitionId,
    operation: invocation.write ? 'write' : invocation.cell ? 'callback' : 'allocation',
    index: invocation.write?.index ?? -1,
    word: invocation.write?.word ?? 0xffffffff,
    begin: invocation.write?.begin ?? false,
  })
}

export function _m__p_assertDamageCell(_self: AuthorityOriginalSpellWorld, cell: DamageCell, cells: readonly OriginalAnimationCellView[]): void {
  const { options: o } = _self._p_scope(),
    actor = npcCaptureLive(cell.actor)
  let actual: OriginalAnimationCellView | undefined
  for (let i = 0; i < cells.length; i++) if (cells[i]!.key === cell.common.key) actual = cells[i]
  check(
    actor &&
      (actor === o.player || actor === o.target || actor === _self._p_sourceAttack?.actor) &&
      cell.actorId === actor.sourcePath &&
      actual &&
      actual.lane === 'damage' &&
      actual.subject === cell.actorId &&
      actual.slot === cell.common.slot &&
      actual.generation === cell.common.generation &&
      actual.allocationSerial === cell.common.allocationSerial,
    'actual native damage cell/actor membership required',
  )
  assertManagerPlanningAllocation(
    o.manager,
    (
      animationApply(animationWeakGet, _self._p_actorPlanningRegistrations, [cell.stamp]) as
        | { stamp: EntityPlanningAllocationStamp }
        | undefined
    )?.stamp ?? cell.stamp,
    actor as unknown as Entity,
    o.manager.entities,
  )
  const target = animationApply(animationReferenceResolve, o.references, [cell.state.data.self])
  check(target?.entity === actor, 'native damage self Reference was retired')
}

export function _m__p_damageContext(_self: AuthorityOriginalSpellWorld, 
  work: AnimationWork,
  cell: DamageCell,
  draft: ScriptTransactionDraft,
  context?: OriginalDamageAnimationContext,
): void {
  const { options: o } = _self._p_scope()
  check(
    _self._p_animationWork === work &&
      work.draft.deref() === draft &&
      work.phase === 'preparing' &&
      !_self._p_animationRestore,
    'actual preparing native damage Work required',
  )
  const retired = _self._p_damageInvocation
  if (retired?.retired) {
    check(
      context === undefined &&
        retired.work === work &&
        retired.draft === draft &&
        retired.cell === cell &&
        retired.actor === o.player &&
        retired.postInterrupt?.process?.phase === 'post-interrupt' &&
        !retired.postInterrupt.active &&
        !retired.postInterrupt.rootPresent &&
        work.damageFreed.has(cell.common.key),
      'actual retired PC damage callback required',
    )
    animationApply(animationAssertDraft, o.scripts.engine, [draft])
    check(
      !work.damageAfter.includes(cell) &&
        !work.plan.cells().some(row => row.key === cell.common.key) &&
        work.plan.view().inFlight === null,
      'PC damage must retire before idle construction',
    )
    const actor = npcCaptureLive(cell.actor)
    check(
      actor === o.player &&
        animationApply(animationReferenceResolve, o.references, [cell.state.data.self])?.entity === actor,
      'retired PC damage Reference changed',
    )
    assertManagerPlanningAllocation(
      o.manager,
      (
        animationApply(animationWeakGet, _self._p_actorPlanningRegistrations, [cell.stamp]) as
          | { stamp: EntityPlanningAllocationStamp }
          | undefined
      )?.stamp ?? cell.stamp,
      actor as unknown as Entity,
      o.manager.entities,
    )
    return
  }
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  _self._p_assertDamageCell(cell, work.plan.cells())
  let retained = false
  for (let i = 0; i < work.damageAfter.length; i++) if (work.damageAfter[i] === cell) retained = true
  check(retained, 'actual retained native damage payload required')
  const event = work.plan.view().inFlight
  check(
    event &&
      event.slot === cell.common.slot &&
      event.generation === cell.common.generation &&
      event.allocationSerial === cell.common.allocationSerial,
    'actual selected native damage event required',
  )
  if (context) {
    check(
      context.data === context.state.data &&
        context.state.actorId === cell.actorId &&
        context.data.definitionId === cell.state.data.definitionId &&
        context.data.artWord === cell.state.data.artWord &&
        context.data.self.low === cell.state.data.self.low &&
        context.data.self.high === cell.state.data.self.high,
      'actual native damage frame required',
    )
    const invocation = _self._p_damageInvocation
    check(
      invocation &&
        invocation.cell === cell &&
        invocation.work === work &&
        (!invocation.context || invocation.context.state === context.state),
      'actual native damage callback state required',
    )
    invocation.context = context
  }
}

export function _m__p_allocateDamageEffect(_self: AuthorityOriginalSpellWorld, 
  work: AnimationWork,
  request: OriginalDamageAnimFxRequest,
  draft: ScriptTransactionDraft,
  review: () => void,
): void {
  review()
  const content = _self._p_damageContent,
    { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair && content && _self._p_damageInvocation === null,
    'native damage requires its declared Source content and exclusive invocation',
  )
  _self._p_assertDamageOverlayBinding(owned.pool, _self._p_damageOverlayGrant, content)
  const definition = content.definition(request.index),
    facts = readOriginalDamageEyeCandyNativeFacts(content, request.index)
  const actor = _self._p_damageActor(request.targetId)
  check(
    definition &&
      facts.nativeFlags === (definition.blend === 'normal' ? 0xa1 : 0xa9) &&
      request.targetId === actor.sourcePath &&
      _self._p_attackProcessingGate.value === 0,
    'actual supported native foreground damage request required',
  )
  if (actor === o.target) animationApply(sourceAttackTargetInputMetadataRead, _self, [pair.inputs, actor])
  // Persisted visual identity follows this World's actual allocation serial.
  // Undo/load restores that serial, so an identical event replays identically
  // without consuming gameplay RNG. The ID grants no actor or pool access.
  const allocationSerial = work.plan.view().nextAllocationSerial,
    effectId = createHash('sha256')
      .update(
        JSON.stringify(['native-damage-v1', content.identity, actor.sourcePath, allocationSerial, request.index]),
      )
      .digest('hex')
      .slice(0, 32),
    invocation: DamageInvocation = { work, draft, actor, effectId, definitionId: request.index, validate: review }
  _self._p_damageInvocation = invocation
  try {
    const words = animationApply(damageOverlayFore, owned.pool, [
      _self,
      _self._p_damageOverlayGrant,
      draft,
    ]) as readonly number[]
    let fore = -1,
      duplicates = 0
    for (let index = 0; index < 7; index++) {
      const word = words[index]!
      if (word === 0xffffffff) {
        fore = index
        break
      }
      if (decodeOriginalEyeCandyArtId(word).number === facts.number && ++duplicates > request.duplicateLimit) return
    }
    if (fore < 0) return
    const aid = peekAuthorityOriginalCurrentAid(owned.aid, actor, draft),
      family = aid >>> 28
    let scale = 4
    if (family === 2) {
      const body = (aid >>> 24) & 7
      scale = body === 1 || body === 2 ? 1 : body === 3 ? 4 : 3
    } else if (family === 12) {
      const body = (aid >>> 23) & 31
      scale = body < 2 ? 1 : 3
    } else check(family === 13, 'native damage autoscale requires a supported actual current actor ART')
    check(
      scale === 1 || scale === 3 || scale === 4,
      'current Source damage rendering requires its actual admitted actor scale',
    )
    const word = setOriginalEyeCandyArtScale(facts.foreWord, scale),
      self = animationApply(animationReferenceHandle, o.references, [actor])
    check(
      self && animationApply(animationReferenceResolve, o.references, [self])?.entity === actor,
      'actual damage target Reference required',
    )
    review()
    const key = work.plan.allocate('damage', actor.sourcePath)
    if (!key) return
    check(
      work.plan.cell(key).allocationSerial === allocationSerial,
      'native damage allocation changed during its defining read',
    )
    let stamp: EntityPlanningAllocationStamp | undefined
    try {
      stamp = captureManagerPlanningAllocation(o.manager, actor as unknown as Entity, o.manager.entities)
      const state = createOriginalDamageAnimationGoal(
          actor.sourcePath,
          self,
          request.index,
          word,
          fore,
          facts.soundId,
          work.plan.view().clockNative,
          work.plan.readScratch(key).frameIntervalMs,
        ),
        notifications: OriginalNotificationWrites[] = []
      for (let i = 0; i < 5; i++)
        npcAppend(
          notifications,
          animationApply(fidgetCapture, o.references, [i === 0 ? self : animationFreeze({ low: 0, high: 0 })]),
        )
      const cell: DamageCell = animationFreeze({
        state,
        common: work.plan.cell(key),
        actor: new WeakRef(actor),
        actorId: actor.sourcePath,
        stamp,
        effectId,
        notifications: animationFreeze(notifications),
      })
      _self._p_assertDamageCell(cell, work.plan.cells())
      work.plan.schedule(key, state.dueNative)
      npcAppend(work.newDamage, cell)
      stamp = undefined
      const after: DamageCell[] = []
      for (let i = 0; i < work.damageAfter.length; i++) npcAppend(after, work.damageAfter[i]!)
      npcAppend(after, cell)
      work.damageAfter = animationFreeze(after)
    } finally {
      if (stamp) disposeManagerPlanningAllocation(o.manager, stamp)
    }
  } finally {
    _self._p_damageInvocation = null
  }
}

export function _m__p_primaryGoalSlots(_self: AuthorityOriginalSpellWorld, work: AnimationWork, actor: AuthorityEntity, draft: ScriptTransactionDraft) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair &&
      actor === pair.actor &&
      _self._p_animationWork === work &&
      work.phase === 'preparing' &&
      work.draft.deref() === draft,
    'actual primary goal query required',
  )
  const handle = animationApply(animationReferenceHandle, o.references, [actor])
  check(
    handle && animationApply(animationReferenceResolve, o.references, [handle])?.entity === actor,
    'primary goal Reference changed',
  )
  const slots: OriginalActorGoalSlot[] = [],
    headers: OriginalActorGoalHeader[] = []
  for (const cell of work.plan.cells(actor.sourcePath)) {
    let flags: number, depth: number, root: number, current: number, h: readonly number[]
    if (cell.lane === 'attack') {
      const row = readAuthorityOriginalAttackPayloadSlot(pair.payload, draft)
      check(row && row.cell.key === cell.key, 'actual primary Attack cell required')
      flags = row.flags
      depth = row.depth
      root = row.rootGoal
      current = row.currentGoal
      h = readOriginalAttackGoalTable(root as OriginalAttackGoalId).header
    } else {
      check(cell.lane === 'damage', 'primary goal query reached an unsupported lane')
      const row = work.damageAfter.find(row => row.common.key === cell.key)
      check(row, 'actual primary damage payload required')
      _self._p_assertDamageCell(row, work.plan.cells())
      const state =
        _self._p_damageInvocation?.cell === row && _self._p_damageInvocation.postInterrupt
          ? _self._p_damageInvocation.postInterrupt
          : row.state
      flags = state.flags
      depth = state.rootPresent ? 0 : -1
      root = state.rootPresent ? 45 : -1
      current = root
      h = ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE.header
    }
    if (root >= 0) headers.push({ goal: root, priority: h[1]!, header8: h[2]!, aliases: [h[5]!, h[6]!, h[7]!] })
    slots.push({
      slot: cell.slot,
      idSlot: cell.slot,
      flags,
      goalDepth: depth,
      actor: handle,
      rootGoal: root,
      currentGoal: current,
    })
  }
  return { handle, slots, headers }
}

export function _m__p_afterPrimaryDamageInterrupt(_self: AuthorityOriginalSpellWorld, 
  work: AnimationWork,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  validate: () => void,
): void {
  validate()
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair &&
      actor === pair.actor &&
      _self._p_damageInvocation?.actor === actor &&
      _self._p_damageInvocation.cell &&
      _self._p_damageInvocation.postInterrupt?.process?.phase === 'post-interrupt' &&
      !_self._p_damageInvocation.postInterrupt.active &&
      !_self._p_damageInvocation.postInterrupt.rootPresent &&
      work.damageFreed.has(_self._p_damageInvocation.cell.common.key),
    'actual primary damage post-interrupt callback required',
  )
  withAuthorityOriginalSourceAttackInputs(pair.inputs, draft, read => {
    const words = () => {
        validate()
        return peekAuthorityOriginalAttackNativeActorState(pair.native, _self, actor, draft)
      },
      field = (id: string | null, key: number) => {
        check(id === actor.sourcePath, 'actual primary post-damage field subject required')
        const state = words()
        return key === 0xda
          ? state.critterFlags
          : key === 0xdb
            ? state.critterFlags2
            : key === 0x14
              ? state.spellFlags
              : key === 1
                ? state.currentAid
                : read.intField(actor, key)
      },
      unsupported = (name: string): never => {
        throw Object.assign(new Error('Original primary damage tail: ' + name + ' requires its defining owner'), {
          code: 'UNSUPPORTED_ORIGINAL_PRIMARY_DAMAGE_TAIL',
        })
      },
      query = (kind: 'fidget' | 'main') => {
        validate()
        const q = _self._p_primaryGoalSlots(work, actor, draft),
          headers = q.headers.some(row => row.goal === 2) ? q.headers : [...q.headers, ORIGINAL_FIDGET_GOAL_HEADER]
        return (
          kind === 'fidget'
            ? findOriginalActorCompatibleGoal(q.slots, q.handle, 2, headers)
            : findOriginalActorHeader8ZeroGoal(q.slots, q.handle, headers)
        )
          ? 1
          : 0
      }
    continueOriginalActorAfterInterrupt({
      guard: body => draft.guard(body),
      sourceId: () => actor.sourcePath,
      objectType: id => field(id, 0x14f),
      localTurnActorEnabled: () => Number(_self._p_impactPcPolicy.localTurnActorEnabled),
      combatMode: id => readOriginalCombatMode(id, { guard: body => draft.guard(body), intField: field }),
      critterFlags2: id => field(id, 0xdb),
      startFidget: id => {
        check(id === actor.sourcePath, 'actual primary idle actor required')
        requestOriginalFidget(id, {
          guard: body => draft.guard(body),
          legacyNetworkFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
          objectType: who => field(who, 0x14f),
          assertionFailed: () => unsupported('fidget type assertion'),
          canStart: (_who, cost) => {
            check(cost === 0, 'actual zero-cost primary idle gate required')
            return originalCritterCanAct(actor, {
              guard: body => draft.guard(body),
              objectFlags: who => field(who!.sourcePath, 0x13),
              objectType: who => field(who.sourcePath, 0x14f),
              critterFlags: who => field(who.sourcePath, 0xda),
              spellFlags: who => field(who.sourcePath, 0x14),
              currentHp: who => read.resources(who).hitPoints,
              currentFatigue: who => read.resources(who).fatiguePoints,
            })
          },
          isFidgeting: () => query('fidget'),
          hasMainGoal: () => query('main'),
          currentAid: who => field(who, 1),
          artAnimation: originalCurrentAidAnimation,
          prepareGoal: () => unsupported('primary post-damage idle construction'),
          addGoal: () => unsupported('primary post-damage idle registration'),
        })
      },
    })
    validate()
  })
}

export function _m__p_pcDamageGoalSlots(_self: AuthorityOriginalSpellWorld, w: AnimationWork, draft: ScriptTransactionDraft) {
  const { options: o } = _self._p_scope(),
    inv = _self._p_damageInvocation
  check(
    inv?.actor === o.player && inv.cell && inv.work === w && inv.draft === draft,
    'actual PC damage idle query required',
  )
  inv.validate()
  const result = _self._p_pcGoalSlots(
    w,
    draft,
    inv.postInterrupt ? { cell: inv.cell, state: inv.postInterrupt } : undefined,
  )
  inv.validate()
  return result
}

export function _m__p_unconsciousPcImpactCombatEntry(_self: AuthorityOriginalSpellWorld, w: AnimationWork, draft: ScriptTransactionDraft, validate: () => void): void {
  const { options: o } = _self._p_scope(),
    before = w.combatAfter
  const live = () => {
      check(
        _self._p_animationWork === w && w.phase === 'preparing' && w.draft.deref() === draft,
        'actual incoming combat entry transaction required',
      )
      validate()
      check(
        (
          require('../AuthorityResources') as typeof import('../AuthorityResources')
        ).hasAuthorityResourceOriginalPcUnconscious(o.resources, o.player, draft) &&
          readAuthorityResourceActor(o.resources, o.player, draft).life === 'unconscious',
        '4B3F50 incoming combat entry requires the actual unconscious PC',
      )
    },
    same = (id: string | null) => {
      live()
      check(id === o.player.sourcePath, 'actual impacted PC required')
    },
    missing =
      (name: string) =>
      (..._args: unknown[]): never => {
        live()
        throw Object.assign(new Error('Original PC impact combat entry: ' + name + ' requires its defining owner'), {
          code: 'UNSUPPORTED_ORIGINAL_PC_COMBAT_ENTRY',
        })
      },
    field = (id: string | null, key: Parameters<OriginalCombatModeHost['intField']>[1]): number => {
      same(id)
      const source = readOriginalSpellActorState(o.resources, o.player, draft),
        words = _self.sourceActorWords(o.resources, o.player, draft)
      if (key === 0x14f) return source.type
      if (key === 0xda) return words.critterFlags
      if (key === 0xdb) return words.critterFlags2
      if (key === 0x14) return words.spellFlags
      return missing('field ' + key)()
    },
    host: OriginalCombatModeHost = {
      guard: body => draft.guard(body),
      intField: field,
      isLocalPc: id => {
        same(id)
        check(_self.sourceCombatState(draft).nativeLocalPc === null, 'actual headless PC identity required')
        return 0
      },
      isDead: id => {
        same(id)
        return Number(originalCritterIsDead(readAuthorityResourceActor(o.resources, o.player, draft).hitPoints))
      },
      canAct: id => {
        same(id)
        const value = originalCritterCanAct(o.player, {
          guard: body => draft.guard(body),
          objectFlags: () => readOriginalSpellActorState(o.resources, o.player, draft).objectFlags,
          objectType: () => field(id, 0x14f),
          critterFlags: () => field(id, 0xda),
          spellFlags: () => field(id, 0x14),
          currentHp: () => readAuthorityResourceActor(o.resources, o.player, draft).hitPoints,
          currentFatigue: () => readAuthorityResourceActor(o.resources, o.player, draft).fatiguePoints,
        })
        check(value === 0, 'actual unconscious CanAct false return required')
        return value
      },
      setIntField: missing('combat flag write'),
      hasLegacyAuthority: missing('legacy authority'),
      legacyNetworkFlags: missing('legacy flags'),
      nativeObjectIdentity: missing('legacy identity'),
      replicateCombatToggle: missing('legacy packet'),
      turnBasedMode: missing('turn mode'),
      artAnimation: missing('ART animation'),
      setArtAnimation: missing('ART animation write'),
      setArtWeapon: missing('ART weapon'),
      setArtShield: missing('ART shield'),
      beforeLocalTurnStart: missing('local turn'),
      localTurnStart: missing('local turn'),
      notifyLocalTurnStart: missing('local turn'),
      localTurnActorEnabled: missing('local turn'),
      stageLocalTurnActor: missing('local turn'),
      unlockAiTarget: missing('AI target'),
      notifyLocalTurnEnd: missing('local turn'),
      finishLocalTurnEnd: missing('local turn'),
      stopCombatMusic: missing('combat music'),
      stage43D0E0: missing('invisibility'),
      artInfo: missing('ART metadata'),
      artFrame: missing('ART frame'),
      setArtFrame: missing('ART frame write'),
      installAid: missing('CurrentAid'),
      notifyLocalCombatMode: missing('UI combat mode'),
      refreshLocalCombat: missing('UI refresh'),
      startFidget: missing('idle constructor'),
      isFidgeting: missing('idle query'),
      stopFidget: missing('idle cleanup'),
      notifyCombatEffect: missing('worn combat effect'),
      reportCombatArtFailure: missing('ART failure'),
      equippedItem: missing('worn item'),
      itemAidWeapon: missing('item ART'),
      reportInvalidItemArt: missing('invalid item ART'),
      combatMusicActive: missing('combat music'),
      musicChannelActive: missing('combat music'),
      musicChannelPosition: missing('combat music'),
      setMusicResume: missing('combat music'),
      selectMusicList: missing('combat music'),
      setCombatMusicActive: missing('combat music'),
      random: missing('music RNG'),
      startCombatTrack: missing('combat music'),
      setCombatTrackHandle: missing('combat music'),
      startCombatLoop: missing('combat music'),
      setCombatLoopHandle: missing('combat music'),
    }
  live()
  enterOriginalCombatMode(o.player.sourcePath, host)
  live()
  check(w.combatAfter === before, 'unconscious combat entry changed combat state')
}

export function _m__p_pcGoalSlots(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork | null,
  draft: ScriptTransactionDraft,
  damage?: Readonly<{ cell: DamageCell; state: DamageCell['state'] }>,
) {
  const { options: o } = _self._p_scope()
  check(
    w
      ? _self._p_animationWork === w && w.phase === 'preparing' && w.draft.deref() === draft
      : !_self._p_animationWork && !_self._p_animationRestore,
    'actual committed or preparing PC goal query required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  const handle = animationApply(animationReferenceHandle, o.references, [o.player])
  check(
    handle && animationApply(animationReferenceResolve, o.references, [handle])?.entity === o.player,
    'PC damage idle Reference changed',
  )
  const slots: OriginalActorGoalSlot[] = [],
    headers = new Map<number, OriginalActorGoalHeader>(),
    cells = w ? w.plan.cells() : readOriginalAnimationSchedulerCells(_self._p_animation!)
  for (const cell of cells.filter(cell => cell.subject === o.player.sourcePath)) {
    let flags: number, depth: number, root: number, current: number, h: readonly number[]
    const action = (w ? w.pcActionsAfter : _self._p_pcActions).find(row => row.common.key === cell.key)
    if (action) {
      _self._p_assertPcAction(action, cells)
      flags = action.state.flags
      depth = action.state.frames.length - 1
      root = action.state.frames[0]?.goal ?? -1
      current = action.state.frames.at(-1)?.goal ?? -1
      h = root < 0 ? [] : readOriginalAttackGoalTable(root as OriginalAttackGoalId).header
      for (const frame of action.state.frames) {
        const header = readOriginalAttackGoalTable(frame.goal).header
        headers.set(
          frame.goal,
          animationFreeze({
            goal: frame.goal,
            priority: header[1]!,
            header8: header[2]!,
            aliases: animationFreeze([header[5]!, header[6]!, header[7]!] as const),
          }),
        )
      }
    } else if (cell.lane === 'fidget') {
      const row = _self._p_findFidget(w ? w.fidgetsAfter : _self._p_fidgets, cell.key)
      check(row && row.actor.deref() === o.player, 'actual PC idle payload required')
      _self._p_assertFidget(row, cells)
      flags = row.state.flags
      depth = row.state.active ? 0 : -1
      root = depth < 0 ? -1 : 2
      current = root
      h = []
      headers.set(2, ORIGINAL_FIDGET_GOAL_HEADER)
    } else if (cell.lane === 'damage') {
      const row = (w ? w.damageAfter : _self._p_damageCells).find(row => row.common.key === cell.key)
      check(row && row.actor.deref() === o.player, 'actual PC foreground payload required')
      _self._p_assertDamageCell(row, cells)
      const state = damage?.cell === row ? damage.state : row.state
      flags = state.flags
      depth = state.rootPresent ? 0 : -1
      root = depth < 0 ? -1 : 45
      current = root
      h = ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE.header
    } else if (cell.lane === 'stun') {
      const row = (w ? w.stunsAfter : _self._p_stuns).find(row => row.common.key === cell.key)
      check(row, 'actual PC stun payload required')
      _self._p_assertPcStun(row, cells)
      flags = row.state.flags
      depth = row.state.active ? 0 : -1
      root = depth < 0 ? -1 : 57
      current = root
      h = ORIGINAL_STUN_RUN_TABLE.header
    } else if (cell.lane === 'death') {
      const row = (w ? w.deathsAfter : _self._p_deaths).find(row => row.common?.key === cell.key)
      check(row, 'actual PC death payload required')
      _self._p_assertPcDeath(row, cells)
      flags = row.state.flags
      depth = row.state.active ? 0 : -1
      root = depth < 0 ? -1 : 31
      current = root
      h = ORIGINAL_DEATH_RUN_TABLE.header
    } else if (cell.lane === 'spell') {
      check(_self._p_casting, 'actual PC spell payload owner required')
      const row = readAuthorityOriginalCastingSourceGoalSlot(
        _self._p_casting,
        _self,
        _self._p_scope().owned.backend,
        cell,
        draft,
      )
      slots.push(row.slot)
      headers.set(row.header.goal, row.header)
      continue
    } else {
      check(
        cell.lane === 'turn' && _self._p_actorAnimation,
        'PC damage idle query needs its defining ' + cell.lane + ' payload',
      )
      const row = readAuthorityOriginalActorOwnedTurn(_self._p_actorAnimation, _self, cell.key, draft)
      check(
        row.slot === cell.slot && row.actor.low === handle.low && row.actor.high === handle.high,
        'PC turn/common tuple differs',
      )
      slots.push(row)
      h = readOriginalAttackGoalTable(53).header
      headers.set(
        53,
        animationFreeze({
          goal: 53,
          priority: h[1]!,
          header8: h[2]!,
          aliases: animationFreeze([h[5]!, h[6]!, h[7]!] as const),
        }),
      )
      continue
    }
    if (root >= 0 && h.length)
      headers.set(
        root,
        animationFreeze({
          goal: root,
          priority: h[1]!,
          header8: h[2]!,
          aliases: animationFreeze([h[5]!, h[6]!, h[7]!] as const),
        }),
      )
    slots.push(
      animationFreeze({
        slot: cell.slot,
        idSlot: cell.slot,
        flags,
        goalDepth: depth,
        actor: handle,
        rootGoal: root,
        currentGoal: current,
      }),
    )
  }
  if (!headers.has(2)) headers.set(2, ORIGINAL_FIDGET_GOAL_HEADER)
  return { handle, slots, headers: [...headers.values()] }
}

export function _m__p_afterPcDamageInterrupt(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  cell: DamageCell,
  draft: ScriptTransactionDraft,
  validate: () => void,
): void {
  validate()
  const { options: o, owned } = _self._p_scope(),
    inv = _self._p_damageInvocation
  check(
    inv?.cell === cell &&
      inv.actor === o.player &&
      inv.postInterrupt?.process?.phase === 'post-interrupt' &&
      !inv.postInterrupt.active &&
      !inv.postInterrupt.rootPresent &&
      w.damageFreed.has(cell.common.key),
    'actual PC damage post-interrupt callback required',
  )
  const same = (id: string | null) => {
      validate()
      check(id === o.player.sourcePath, 'actual PC post-damage actor required')
    },
    words = () => {
      validate()
      return _self.sourceActorWords(o.resources, o.player, draft)
    },
    query = (kind: 'fidget' | 'main') => {
      const q = _self._p_pcDamageGoalSlots(w, draft)
      return Number(
        !!(kind === 'fidget'
          ? findOriginalActorCompatibleGoal(q.slots, q.handle, 2, q.headers)
          : findOriginalActorHeader8ZeroGoal(q.slots, q.handle, q.headers)),
      )
    }
  let data: OriginalInitializedActorGoalData | null = null
  continueOriginalActorAfterInterrupt({
    guard: body => draft.guard(body),
    sourceId: () => o.player.sourcePath,
    objectType: id => {
      same(id)
      return 15
    },
    localTurnActorEnabled: () => {
      validate()
      return Number(_self._p_impactPcPolicy.localTurnActorEnabled)
    },
    combatMode: id => {
      same(id)
      return Number((words().critterFlags & 0x40000) !== 0)
    },
    critterFlags2: id => {
      same(id)
      return words().critterFlags2
    },
    startFidget: id => {
      same(id)
      requestOriginalFidget(id, {
        guard: body => draft.guard(body),
        legacyNetworkFlags: () => {
          validate()
          return _self._p_attackRangedEnvironment.multiplayerFlags
        },
        objectType: who => {
          same(who)
          return 15
        },
        assertionFailed: () => {
          throw new Error('PC post-damage idle requires a critter')
        },
        canStart: (_who, cost) => {
          same(_who)
          check(cost === 0, 'actual zero-cost PC post-damage idle gate required')
          const state = readOriginalSpellActorState(o.resources, o.player, draft),
            r = readAuthorityResourceActor(o.resources, o.player, draft)
          return originalCritterCanAct(o.player, {
            guard: body => draft.guard(body),
            objectFlags: () => state.objectFlags,
            objectType: () => 15,
            critterFlags: () => words().critterFlags,
            spellFlags: () => state.spellFlags,
            currentHp: () => r.hitPoints,
            currentFatigue: () => r.fatiguePoints,
          })
        },
        isFidgeting: () => query('fidget'),
        hasMainGoal: () => query('main'),
        currentAid: who => {
          same(who)
          return peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
        },
        artAnimation: originalCurrentAidAnimation,
        prepareGoal: (who, goal) => {
          same(who)
          check(goal === 2 && !data, 'actual once-only PC post-damage idle initializer required')
          //44C430 has freed this damage slot before4B4320 may construct idle.
          // Keep the exact retired invocation until the synchronous tail ends.
          w.plan.finishEvent(cell.common.key)
          w.plan.release(cell.common.key)
          w.damageAfter = animationFreeze(w.damageAfter.filter(row => row !== cell))
          inv.retired = true
          validate()
          const q = _self._p_pcDamageGoalSlots(w, draft),
            accepted = interruptOriginalActorGoalSlots(
              q.handle,
              ORIGINAL_FIDGET_GOAL_HEADER.priority,
              ORIGINAL_FIDGET_GOAL_HEADER.header8,
              1,
              {
                guard: body => draft.guard(body),
                slots: () => _self._p_pcDamageGoalSlots(w, draft).slots,
                interrupt: (slot, priority) => {
                  validate()
                  const actual = _self._p_pcDamageGoalSlots(w, draft),
                    current = actual.slots.find(row => row.slot === slot.slot)
                  check(
                    current && current.flags === slot.flags && current.rootGoal === slot.rootGoal,
                    'PC post-damage arbitration changed',
                  )
                  const decision = decideOriginalActorGoalInterrupt(current, priority, 0, -1, actual.headers)
                  check(
                    decision.action === 'keep-header8',
                    'PC post-damage constructor reached an unowned primary cleanup',
                  )
                  return decision.nativeReturn
                },
              },
            )
          if (!accepted) return null
          return (data = initializeOriginalActorGoalData(q.handle, goal))
        },
        addGoal: value => {
          validate()
          check(data && value === data, 'actual initialized PC post-damage idle DATA required')
          return _self._p_registerFidget(w, o.player, data, draft)
        },
      })
    },
  })
  validate()
}

export function _m__p_stepDamageEffect(_self: AuthorityOriginalSpellWorld, work: AnimationWork, cell: DamageCell, draft: ScriptTransactionDraft) {
  _self._p_damageContext(work, cell, draft)
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(pair && _self._p_damageInvocation === null, 'native damage callbacks are nonreentrant')
  const actor = cell.actor.deref()
  check(actor, 'native damage actor expired')
  const validate = () => _self._p_damageContext(work, cell, draft),
    invocation: DamageInvocation = {
      work,
      draft,
      actor,
      cell,
      effectId: cell.effectId,
      definitionId: cell.state.data.definitionId,
      validate,
    }
  _self._p_damageInvocation = invocation
  const scratch = (path?: Partial<OriginalAnimationPhysicalScratch['path']>, interval?: number) => {
    validate()
    const old = work.plan.readScratch(cell.common.key)
    work.plan.stageDamageScratch(
      cell.common.key,
      animationFreeze({
        ...old,
        ...(interval === undefined ? {} : { frameIntervalMs: interval }),
        path: animationFreeze({ ...old.path, ...path }),
      }),
    )
  }
  const current = (context: OriginalDamageAnimationContext) => {
    _self._p_damageContext(work, cell, draft, context)
    return animationApply(damageOverlayFore, owned.pool, [_self, _self._p_damageOverlayGrant, draft]) as readonly number[]
  }
  const host: OriginalDamageAnimationGoalHost = {
    guard: body => draft.guard(body),
    validateActor: id => {
      check(id === cell.actorId, 'actual native damage actor required')
      validate()
    },
    validate: context => _self._p_damageContext(work, cell, draft, context),
    recover: (context, row) => {
      _self._p_damageContext(work, cell, draft, context)
      check(
        row.params[0] === 0 && row.params[1] === -1 && (row.argument === -1 || row.argument === 1),
        'supported native damage self/unused operands required',
      )
      return 1
    },
    firstEmptyFore: context => current(context).indexOf(0xffffffff),
    foreWord: (context, index) => {
      check(index === context.data.foreIndex, 'actual retained native foreground index required')
      return current(context)[index]!
    },
    setForeWord: (context, index, word) => {
      _self._p_damageContext(work, cell, draft, context)
      check(index === context.data.foreIndex && !invocation.write, 'actual native foreground callback required')
      const phase = context.state.process!.phase,
        begin = context.state.currentState === 2 && phase === 'callback' && word !== 0xffffffff
      check(
        begin ||
          (context.state.currentState === 1 && phase === 'callback') ||
          (word === 0xffffffff &&
            ((context.state.currentState === 3 && phase === 'callback') ||
              ['pop-cleanup', 'forward-cleanup', 'reverse-cleanup'].includes(phase))),
        'native damage word writer outside its defining callback',
      )
      invocation.write = animationFreeze({ index, word, begin })
      try {
        animationApply(damageOverlayWrite, owned.pool, [_self, _self._p_damageOverlayGrant, index, word, draft])
      } finally {
        invocation.write = undefined
      }
    },
    artMetadata: (context, word) => {
      _self._p_damageContext(work, cell, draft, context)
      return animationApply(damageOverlayMetadata, owned.pool, [_self, _self._p_damageOverlayGrant, word, draft])
    },
    setFrameInterval: (context, ms) => {
      _self._p_damageContext(work, cell, draft, context)
      check(context.state.currentState === 2 && context.state.process?.phase === 'callback', 'native begin owns CFC')
      scratch(undefined, ms)
    },
    startSound: (context, _sound, once) => {
      _self._p_damageContext(work, cell, draft, context)
      const server = npcCaptureLive(pair.server)
      check(
        server && once === 1 && pair.readSoundPolicy(server, _self, pair.actor) === 'server-muted-v1',
        'actual muted native damage audio policy required',
      )
      return -1
    },
    stopSound: () => {
      throw new Error('Native looping damage sound requires its defining audio owner')
    },
    gameLoading: context => {
      _self._p_damageContext(work, cell, draft, context)
      check(
        o.realtime === true && !_self._p_preparing && !_self._p_restore && !_self._p_transitioning,
        'actual running headless Source policy required',
      )
      return 0
    },
    resetPathOnPop: context => {
      _self._p_damageContext(work, cell, draft, context)
      scratch({ maximumSteps: 0 })
    },
    terminatePath: context => {
      _self._p_damageContext(work, cell, draft, context)
      const before = work.plan.readScratch(cell.common.key)
      scratch({ ownerDepth: -1, flags: before.path.flags | 1 })
    },
    goalRemoved: context => {
      _self._p_damageContext(work, cell, draft, context)
      check(context.state.rootPresent, 'native root removal must precede pop')
    },
    rawInterruptMode: () => {
      validate()
      check(o.realtime === true && !_self._p_animationRestore, 'actual realtime native cleanup mode required')
      return 0
    },
    cancelAnimationEvents: () => {
      validate()
      work.plan.cancelEvents(cell.common.key)
    },
    freeSlot: () => {
      validate()
      check(!work.damageFreed.has(cell.common.key), 'native damage cell already freed')
      work.damageFreed.add(cell.common.key)
    },
    afterInterrupt: () => {
      if (actor === pair.actor) {
        _self._p_afterPrimaryDamageInterrupt(work, actor, draft, validate)
        return
      }
      if (actor !== o.player) {
        validate()
        withAuthorityOriginalSourceAttackInputs(
          pair.inputs,
          draft,
          read => {
            _self._p_afterNpcAnimationInterrupt(work, actor, read, draft, validate, name => () => {
              validate()
              throw new Error('Original defender damage tail: ' + name + ' requires its defining owner')
            })
          },
          actor,
        )
        validate()
        return
      }
      _self._p_afterPcDamageInterrupt(work, cell, draft, validate)
    },
    budgetInterrupt: () => {
      throw new Error('Native damage callback-budget interruption requires its defining owner')
    },
  }
  try {
    let result = stepOriginalDamageAnimationGoal(cell.state, work.plan.view().clockNative, 'current', host)
    if (result.state.process?.phase === 'post-interrupt' && !result.state.active) {
      invocation.postInterrupt = result.state
      try {
        result = stepOriginalDamageAnimationGoal(result.state, work.plan.view().clockNative, 'current', host)
      } finally {
        invocation.postInterrupt = undefined
      }
    }
    const after: DamageCell[] = []
    if (result.status === 'scheduled') {
      work.plan.schedule(cell.common.key, result.state.dueNative)
      work.plan.finishEvent(cell.common.key)
    } else if (result.status === 'ended') {
      check(work.damageFreed.has(cell.common.key), 'native damage end requires its actual free callback')
      if (!invocation.retired) {
        work.plan.finishEvent(cell.common.key)
        work.plan.release(cell.common.key)
      }
    }
    for (let i = 0; i < work.damageAfter.length; i++) {
      const row = work.damageAfter[i]!
      if (row !== cell) npcAppend(after, row)
      else if (result.status !== 'ended') npcAppend(after, animationFreeze({ ...row, state: result.state }))
    }
    work.damageAfter = animationFreeze(after)
    return result
  } finally {
    _self._p_damageInvocation = null
  }
}

export function _m__p_releaseDamageAllocations(_self: AuthorityOriginalSpellWorld, work: AnimationWork, published: boolean): void {
  const rows: DamageCell[] = [],
    released: object[] = []
  if (published) for (let i = 0; i < work.damageBefore.length; i++) npcAppend(rows, work.damageBefore[i]!)
  for (let i = 0; i < work.newDamage.length; i++) npcAppend(rows, work.newDamage[i]!)
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!
    let keep = false,
      done = false
    if (published)
      for (let j = 0; j < work.damageAfter.length; j++) if (work.damageAfter[j]!.stamp === row.stamp) keep = true
    for (let j = 0; j < released.length; j++) if (released[j] === row.stamp) done = true
    if (!keep && !done) {
      _self._p_disposeActorPlanningAllocation(row)
      npcAppend(released, row.stamp)
    }
  }
  work.newDamage.length = 0
}

export function _m_sourceDamageStatus(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, draft?: ScriptTransactionDraft) {
  const pair = _self._p_sourceAttack
  check(pair && pair.native === native, 'actual paired native damage observer required')
  const active = _self._p_animationWork,
    work = draft ? active : null
  if (draft) {
    animationApply(animationAssertDraft, _self._p_scope().options.scripts.engine, [draft])
    check(
      work && work.draft.deref() === draft && work.phase === 'preparing',
      'pending damage observation requires its actual draft',
    )
  } else
    check(
      !active || active.phase === 'applied' || active.phase === 'published',
      'pending damage observation requires its actual draft',
    )
  const rows = work ? work.damageAfter : _self._p_damageCells,
    cells = work
      ? work.plan.cells()
      : active
        ? active.receipt!.cells
        : readOriginalAnimationSchedulerCells(_self._p_animation!)
  const result: object[] = []
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!
    _self._p_assertDamageCell(row, cells)
    npcAppend(
      result,
      animationFreeze({
        actorId: row.actorId,
        slot: row.common.slot,
        generation: row.common.generation,
        allocationSerial: row.common.allocationSerial,
        state: row.state,
        effectId: row.effectId,
        notifications: row.notifications,
      }),
    )
  }
  return animationFreeze(result)
}

export function _m_sourceAttackPlanningOwners(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative) {
  const { options: o, owned } = _self._p_scope(),
    row = _self._p_sourceAttack
  check(
    row && row.native === native && !_self._p_npcRow(row.actor) && !_self._p_actorRotationEnrollments.has(row.actorId),
    'actual exclusive Native planning pair required',
  )
  return animationFreeze({
    actor: row.actor,
    inputs: row.inputs,
    pcMotion: _self._p_pcMotion,
    pcInputs: _self._p_pcMotionInputs,
    currentAid: owned.aid,
    currentAidContent: o.lightContent,
    editor: o.admission,
    social: o.social,
    ownership: o.ownership,
    catalog: o.catalog,
    otherNpcMotions: _self._p_npcRows().length,
  })
}

export function _m_sourcePcStunArt(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, aid: number) {
  animationApply(attackNativeOwners, _self, [native])
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    content = _self._p_pcMotionContent
  check(content, 'original PC stun content was not loaded')
  assertOriginalPcMotionContentBindings(content, {
    manager: o.manager,
    map: o.map,
    player: o.player,
    currentAid: owned.aid,
  })
  const art = readOriginalPcStunArt(content, aid),
    motion = readOriginalPcStunDelta(content, aid)
  check(
    _self._p_options === o && _self._p_owned === owned && _self._p_sourceAttack === pair && _self._p_pcMotionContent === content,
    'PC stun content owner changed',
  )
  return animationFreeze({ contentIdentity: content.identity, art, motion })
}

export function _m_sourcePcDeathArt(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, aid: number) {
  animationApply(attackNativeOwners, _self, [native])
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    content = _self._p_pcMotionContent
  check(content, 'original PC death content was not loaded')
  assertOriginalPcMotionContentBindings(content, {
    manager: o.manager,
    map: o.map,
    player: o.player,
    currentAid: owned.aid,
  })
  const art = readOriginalPcDeathArt(content, aid),
    motion = readOriginalPcDeathDelta(content, aid)
  check(
    _self._p_options === o && _self._p_owned === owned && _self._p_sourceAttack === pair && _self._p_pcMotionContent === content,
    'PC death content owner changed',
  )
  return animationFreeze({ contentIdentity: content.identity, art, motion })
}

export function _m_sourcePcPlanningOwners(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity) {
  const { options: o, owned } = _self._p_scope()
  check(parent === o.player, 'actual Source PC planning actor required')
  const row = _self._p_sourceAttack,
    pcMotion = _self._p_pcMotion,
    pcInputs = _self._p_pcMotionInputs
  check(_self._p_attackRangedEnvironment.multiplayerFlags === 0, 'PC planning requires actual headless restriction mode')
  check(pcMotion && pcInputs && o.social && _self._p_npcRows().length === 0, 'loaded PC planning owners required')
  if (!row) _self._p_pcCombatOwners()
  const server = row?.server ?? _self._p_pcCombatServer
  check(server, 'actual installed PC planning Server required')
  return animationFreeze({
    manager: o.manager,
    maps: o.maps,
    map: o.map,
    player: o.player,
    scripts: o.scripts,
    resources: o.resources,
    references: o.references,
    ownership: o.ownership,
    catalog: o.catalog,
    pcMotion,
    pcInputs,
    currentAid: owned.aid,
    currentAidContent: o.lightContent,
    editor: o.admission,
    social: o.social,
    server,
    peerNative: row?.native ?? null,
    otherNpcMotions: 0 as const,
    restrictionMode: _self._p_attackRangedEnvironment.multiplayerFlags,
  })
}

export function _m_captureSourceAttackPlanningServices(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackPlanningServices {
  const row = _self._p_sourceAttack
  check(row && row.native === native, 'actual Native service bridge pair required')
  const server = npcCaptureLive(row.server)
  check(server, 'actual Native planning Server expired')
  const token = row.planning.capture(server, native, capture, draft)
  return animationFreeze({
    server: new WeakRef(server),
    token,
    read: row.planning.read,
    assert: row.planning.assert,
    scenery: row.planning.scenery,
    dispose: row.planning.dispose,
  })
}

export function _m_assertSourceAttackSceneryGoalPolicy(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative): void {
  const { options: o, owned } = _self._p_scope(),
    row = _self._p_sourceAttack,
    casting = _self._p_casting
  check(
    row && row.native === native && casting && _self._p_npcRows().length === 0,
    'actual exclusive Source Native Scenery policy required',
  )
  _self._p_nativeRotationRoster(native)
  assertAuthoritySourceSceneryEffectTargetsExcluded(owned.pool, o.map, {
    profile: 'selected-source-salve-current-words-v1',
    maps: o.maps,
    currentAid: owned.aid,
    resources: o.resources,
    scripts: o.scripts,
    lights: o.overlayLights,
  })
  castingGoalPolicy(casting, owned.backend)
  check(
    _self._p_options === o && _self._p_owned === owned && _self._p_sourceAttack === row && _self._p_casting === casting,
    'Native Scenery World policy retired during review',
  )
}

export function _m_stageNativeRunningFatigue(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): number {
  _self._p_scope()
  const pair = _self._p_sourceAttack
  check(
    pair && pair.native === native && !_self._p_runningFatigueInvocation,
    'actual exclusive Native fatigue caller required',
  )
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  const claim = readAuthorityOriginalAttackNativeRunningFatigueClaim(native, _self, token, draft),
    server = npcCaptureLive(pair.server)
  check(server && claim.actor === pair.actor, 'actual Native running-fatigue actor required')
  const owner = (
      require('../AuthorityServer') as typeof import('../AuthorityServer')
    ).readAuthorityNativeRunningFatigueCoordinator(server, _self, pair.actor),
    invocation = animationFreeze({ native, owner, token, draft, claim })
  _self._p_runningFatigueInvocation = invocation
  try {
    return applyAuthorityNativeRunningFatigue(owner, _self, native, token, draft)
  } finally {
    if (_self._p_runningFatigueInvocation === invocation) _self._p_runningFatigueInvocation = null
  }
}

export function _m_nativeRunningFatigueClaim(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  owner: AuthorityNativeRunningFatigue,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
) {
  _self._p_scope()
  const pair = _self._p_sourceAttack,
    m = _self._p_runningFatigueInvocation
  check(
    pair &&
      pair.native === native &&
      m &&
      m.native === native &&
      m.owner === owner &&
      m.token === token &&
      m.draft === draft,
    'actual initialized Native fatigue application required',
  )
  check(
    readAuthorityOriginalAttackNativeRunningFatigueClaim(native, _self, token, draft) === m.claim &&
      m.claim.actor === pair.actor,
    'actual Native fatigue producer changed',
  )
  return m.claim
}

export function _m_sourceAttackNativeOwners(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative) {
  const { options: o, owned } = _self._p_scope(),
    row = _self._p_sourceAttack
  check(row && row.native === native, 'foreign native Source operation owner')
  const server = npcCaptureLive(row.server)
  check(server, 'actual Source Server expired')
  const r = row.readServer(server, _self, row.actor)
  check(
    r.world === _self &&
      r.manager === o.manager &&
      r.maps === o.maps &&
      r.map === o.map &&
      r.player === o.player &&
      r.scripts === o.scripts &&
      r.resources === o.resources &&
      r.references === o.references &&
      r.casting === _self._p_casting &&
      r.pool === owned.pool &&
      r.admission === o.admission,
    'Source Server factory roles changed',
  )
  const activity = captureAuthorityAiActivity(r.ai, row.actor)
  check(readAuthorityAiActivity(activity, r.ai).managed === false, 'Source Attack actor acquired an actual AI writer')
  check(
    o.realtime === true &&
      _self._p_options === o &&
      _self._p_owned === owned &&
      _self._p_sourceAttack === row &&
      !_self._p_npcRow(row.actor) &&
      !_self._p_actorRotationEnrollments.has(row.actor.sourcePath),
    'Source Attack writer or lifetime changed',
  )
  return animationFreeze({
    manager: o.manager,
    maps: o.maps,
    map: o.map,
    player: o.player,
    scripts: o.scripts,
    resources: o.resources,
    references: o.references,
    ownership: o.ownership,
    catalog: o.catalog,
    ground: r.ground,
    spatial: r.spatial,
    currentAid: owned.aid,
    lights: o.overlayLights,
    casting: r.casting,
    admission: r.admission,
    doors: r.doors,
    ai: r.ai,
    realtime: true as const,
    legacyNetworkFlags: 0 as const,
    localTurnActorEnabled: _self._p_impactPcPolicy.localTurnActorEnabled,
    actionAccountingActive: _self._p_attackActionAccounting.active,
  })
}

export function _m_assertAttackPresentationBindings(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  aid: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
  references: AuthorityRuntimeReferences,
): void {
  const { options: o, owned } = _self._p_scope(),
    row = _self._p_sourceAttack
  check(
    row &&
      row.native === native &&
      row.actor === actor &&
      owned.aid === aid &&
      o.references === references &&
      !_self._p_npcRow(actor) &&
      animationApply(npcOwnerGet, _self._p_actorRotationEnrollments, [row.actorId]) === undefined,
    'foreign or conflicting Native presentation owner',
  )
  assertAuthorityOriginalCurrentAidMetadata(aid, o.resources)
}

export function _m_assertSourceAttackInputPoseBinding(_self: AuthorityOriginalSpellWorld, 
  inputs: AuthorityOriginalSourceAttackInputs,
  native: AuthorityOriginalAttackNative,
  actor: AuthorityEntity,
): void {
  _self._p_scope()
  const row = _self._p_sourceAttack
  check(
    _self._p_attackBinding &&
      row &&
      row.inputs === inputs &&
      row.native === native &&
      row.actor === actor &&
      !_self._p_animationWork,
    'actual construction-only Source pose pair required',
  )
}
