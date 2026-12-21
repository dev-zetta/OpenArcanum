import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readAuthorityPcCorpseOperation,
  type PcCorpseOperation,
} from '../AuthorityOriginalPcCorpse'
import type AuthorityOriginalPcCorpse from '../AuthorityOriginalPcCorpse'
import {
  readAuthorityNpcCorpseOperation,
  type NpcCorpseOperation,
} from '../AuthorityOriginalNpcCorpse'
import {
  readAuthorityNpcDestructionOperation,
  type NpcDestructionOperation,
  type NpcDestructionActor,
} from '../AuthorityOriginalNpcDestruction'
import type AuthorityOriginalNpcDestruction from '../AuthorityOriginalNpcDestruction'
import type AuthorityOriginalNpcCorpse from '../AuthorityOriginalNpcCorpse'
import {
  readAuthorityResourceOriginalNpcDeath,
  readAuthorityResourceOriginalPcDeath,
} from '../AuthorityResources'
import {
  assertAuthoritySourceDeathSpellCleanupExcluded,
} from '../AuthorityOriginalSpellCasting'
import {
  removeOriginalCritter,
  resumeOriginalWaitingFollower,
  removeOriginalFollower,
} from '../../combat/OriginalCritterRemoval'
import {
  captureAuthorityResourceCollisionLife,
  reviewAuthorityResourceCollisionLife,
  discardAuthorityResourceCollisionLife,
} from '../AuthorityResources'
import {
  ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE,
} from '../OriginalDamageAnimationGoal'
import {
  type OriginalNativeCombatCheckpoint,
} from '../OriginalNativeCombatCheckpoint'
import type AuthorityScripts from '../AuthorityScripts'
import {
  readOriginalSocialCurrentInterlocutor,
  captureOriginalSocialCombatLinks,
  readOriginalSocialCombatLinks,
  readOriginalSocialCombatNpcFlags,
  disposeOriginalSocialPlanningLeader,
} from '../OriginalConversationState'
import {
  withAuthorityOriginalSourceAttackActiveInputs,
} from '../AuthorityOriginalSourceAttackInputs'
import {
  readOriginalRouteTerrainExterior,
} from '../OriginalItemBirthTerrain'
import {
  continueOriginalActorAfterInterrupt,
} from '../../combat/OriginalActorPostInterrupt'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthoritySourceGroundOrder from '../AuthoritySourceGroundOrder'
import AuthorityOriginalAttackPayload, {
  readAuthorityOriginalAttackPayloadSlot,
  readAuthorityOriginalAttackCallback,
  assertAuthorityOriginalAttackMutationCallback,
  type AuthorityOriginalAttackCallback,
  type AuthorityOriginalAttackSchedulerWork,
  type AuthorityOriginalAttackCommonGoal,
} from '../AuthorityOriginalAttackPayload'
import AuthorityOriginalAttackNative, {
  readAuthorityOriginalAttackNativePlanningWorldServices,
  readAuthorityOriginalAttackNativePlanningWorldImage,
  readAuthorityOriginalAttackNativeActivePlanning,
} from '../AuthorityOriginalAttackNative'

import {
  readAuthorityEditorSourcePointLightInputs,
  assertAuthorityOriginalEditorBindings as assertEditor,
  traceAuthorityOriginalSourceAttackRay,
} from '../AuthorityEditorSpellAdmissionWorld'
import {
  assertAuthoritySourceActorNoActiveEffects,
} from '../AuthorityEyeCandyPool'
import {
  decideOriginalActorGoalInterrupt,
} from '../OriginalActorGoalSlots'
import type Entity from '../../../shared/entity/Entity'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import {
  type EntityPlanningAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningField,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import ScriptEngine, {
  assertScriptFinalizingDraft,
} from '../../../shared/scripting/ScriptEngine'
import {
  readOriginalAnimationSchedulerCells,
  readOriginalAnimationSchedulerView,
  type OriginalAnimationCellKey,
  type OriginalAnimationCellView,
  type OriginalAnimationPhysicalScratch,
} from '../OriginalAnimationScheduler'
import type {
  OriginalNotificationWrites,
} from '../OriginalNotificationReferences'
import {
  initializeOriginalPortalGoalFromFrame,
  createOriginalAttackRequestFrame,
} from '../OriginalActorGoalData'
import DoorInteractions, {
  type OriginalPortalSourceMetadata,
} from '../DoorInteractions'
import {
  readOriginalPortalArtInfo,
} from '../OriginalPortalArtContent'
import {
  beginOriginalPortalOpening,
  updateOriginalPortalOpening,
  cleanupOriginalPortalOpening,
  beginOriginalPortalClosing,
  updateOriginalPortalClosing,
  cleanupOriginalPortalClosing,
  shouldOriginalPortalAutoClose,
  canOriginalPortalAutoClose,
  toggleOriginalPortalFrames,
  type OriginalPortalAnimationHost,
} from '../OriginalPortalAnimation'
import {
  createOriginalAttackGoalRun,
  readOriginalAttackGoalTable,
  stepOriginalAttackGoalRun,
  type OriginalAttackGoalFrame,
  type OriginalAttackGoalHost,
  type OriginalAttackGoalContext,
  type OriginalAttackGoalId,
} from '../OriginalAttackGoalRun'
import {
  types,
} from 'node:util'
import AuthorityEditorSpellAdmissionWorld from '../AuthorityEditorSpellAdmissionWorld'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import {
  type AuthorityRuntimeCaptureBatch,
} from '../AuthorityRuntimeReferences'
import AuthorityOriginalCurrentAid, {
  readAuthorityOriginalCurrentAid,
} from '../AuthorityOriginalCurrentAid'
import {
  performAuthorityOriginalSourcePcFate,
} from '../AuthorityOriginalSpellHealModifiers'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
import type {
  OriginalFateChoice,
} from '../../combat/OriginalFate'
const damageOverlayBind = AuthorityEyeCandyPool.prototype.bindNativeDamage,
  damageOverlayFore = AuthorityEyeCandyPool.prototype.nativeDamageForeWords,
  damageOverlayWrite = AuthorityEyeCandyPool.prototype.nativeDamageWriteFore,
  damageOverlayMetadata = AuthorityEyeCandyPool.prototype.nativeDamageMetadata,
  damageOverlayRestore = AuthorityEyeCandyPool.prototype.assertNativeDamageRestore,
  corpseOverlayBits = AuthorityEyeCandyPool.prototype.nativeActorOverlayBits
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
} from '../AuthorityOriginalSourceRestore'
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
  animationWeakSet,
  check,
  fail,
  nativePortalSource,
  normalBaseFlagNames,
  npcAppend,
  npcCaptureLive,
  pcUseDiscardCaptures,
  pcUsePrepareCaptures,
  type AnimationWork,
  type AttackWorldWorkStamp,
  type AuthorityOriginalAttackWorldWorkStamp,
  type AuthorityOriginalPortalFrameReading,
  type NativePortalCell,
  type NativePortalRecord,
  type PcActionCell,
} from './support'
import {
  attackNativeMetadata,
  attackNativeOwners,
  attackObjectColorStage,
  attackPointLightRead,
  attackWorldPlanningAssert,
  fidgetDestroyed,
  impactGroundQuery,
  impactGroundRevision,
  impactReferenceRow,
  nativePortalScriptAssert,
  nativePortalScriptCapture,
  nativePortalScriptRelease,
  npcCorpseOwner,
  pcCorpseOwner,
} from '../AuthorityOriginalSpellWorld'

export function _m__p_releasePcActions(_self: AuthorityOriginalSpellWorld, w: AnimationWork, published: boolean): void {
  const failures: unknown[] = [],
    kept = new Set(published ? w.pcActionsAfter.flatMap(row => row.pins.map(pin => pin.stamp)) : []),
    released = new Set<EntityPlanningAllocationStamp>(),
    release = (pin: PcActionCell['pins'][number]) => {
      if (kept.has(pin.stamp) || released.has(pin.stamp)) return
      released.add(pin.stamp)
      try {
        _self._p_disposeActorPlanningAllocation(pin)
      } catch (error) {
        npcAppend(failures, error)
      }
    }
  for (const row of w.newPcActions) for (const pin of row.pins) release(pin)
  for (const pin of w.newPcActionPins) release(pin)
  w.newPcActionPins.length = 0
  w.newPcActions.length = 0
  if (w.pcActionCaptures) {
    try {
      animationApply(pcUseDiscardCaptures, _self._p_options!.references, [w.pcActionCaptures])
    } catch (error) {
      npcAppend(failures, error)
    }
    w.pcActionCaptures = null
  }
  if (w.portalCaptures) {
    try {
      animationApply(pcUseDiscardCaptures, _self._p_options!.references, [w.portalCaptures])
    } catch (error) {
      npcAppend(failures, error)
    }
    w.portalCaptures = null
  }
  w.portalCaptureCells.length = 0
  if (published) for (const row of w.pcActionsBefore) for (const pin of row.pins) release(pin)
  if (failures.length) throw new AggregateError(failures, 'PC item-use lifetime release failed')
}

export function _m_pcItemUseStatus(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft?: ScriptTransactionDraft) {
  const { options: o } = _self._p_scope()
  check(parent === o.player, 'actual PC item-use observer required')
  if (draft) animationApply(animationAssertDraft, o.scripts.engine, [draft])
  const w = _self._p_animationWork
  check(
    !w || (draft && w.draft.deref() === draft && w.phase === 'preparing'),
    'pending PC item-use observation requires its actual draft',
  )
  const rows = (w ? w.pcActionsAfter : _self._p_pcActions).filter(row => row.kind === 'item-use'),
    cells = w ? w.plan.cells() : readOriginalAnimationSchedulerCells(_self._p_animation!)
  return animationFreeze(
    rows.map(row => {
      _self._p_assertPcAction(row, cells)
      return animationFreeze({
        slot: row.common.slot,
        generation: row.common.generation,
        allocationSerial: row.common.allocationSerial,
        actorId: row.common.subject,
        flags: row.state.flags,
        dueNative: row.state.dueNative,
        frameIntervalMs: row.state.frameIntervalMs,
        data: row.data,
        notifications: row.notifications,
        state: row.state,
        path: (w
          ? w.plan.readScratch(row.common.key)
          : readOriginalAnimationSchedulerView(_self._p_animation!).physicalScratch[row.common.slot]!
        ).path,
        executable: true as const,
        persisted: row.state.process === null || row.state.process.origin === 'event',
      })
    }),
  )
}

export function _m_sourceAttackNativeUseFate(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  target: AuthorityEntity,
  choice: 2 | 3,
  draft: ScriptTransactionDraft,
) {
  const owners = animationApply(attackNativeOwners, _self, [native]) as ReturnType<
    AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
  >
  check(
    target === owners.player && (choice === 2 || choice === 3),
    'actual Source Native PC Fate allocation and combat choice required',
  )
  readAuthorityOriginalAttackNativeActivePlanning(native, draft)
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  const callback = readAuthorityOriginalAttackCallback(token, native, _self, draft)
  check(callback.port === 'release' && callback.target === target, 'actual Source release Fate callback required')
  const { options: o, owned } = _self._p_scope(),
    reading = performAuthorityOriginalSourcePcFate(owned.modifiers, target, choice, 'use', draft)
  animationApply(attackNativeOwners, _self, [native])
  readAuthorityOriginalAttackNativeActivePlanning(native, draft)
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  check(_self._p_options === o && _self._p_owned === owned, 'Source Native Fate owner retired during operation')
  return reading
}

export function _m_sourcePcFateCommand(_self: AuthorityOriginalSpellWorld, 
  parent: AuthorityEntity,
  choice: OriginalFateChoice,
  operation: 'select' | 'cancel',
  draft: ScriptTransactionDraft,
) {
  const { options: o, owned } = _self._p_scope()
  check(
    parent === o.player && !_self._p_animationWork && (operation === 'select' || operation === 'cancel'),
    'quiescent actual Source PC Fate command required',
  )
  return performAuthorityOriginalSourcePcFate(owned.modifiers, parent, choice, operation, draft)
}

export function _m_stageAttackNativeObjectColor(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
  before: Readonly<{ word: number; color: number | null }>,
  after: Readonly<{ word: number; color: number | null }>,
): void {
  const owners = animationApply(attackNativeOwners, _self, [native]) as ReturnType<
    AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
  >
  readAuthorityOriginalAttackNativeActivePlanning(native, draft)
  if (target !== owners.player) {
    const pair = _self._p_sourceAttack!
    withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, scope =>
      check(
        scope.target() === target && scope.intField(target, 0x14f) === 16,
        'actual selected Source NPC color writer required',
      ),
    )
  }
  animationApply(attackObjectColorStage, owners.lights, [target, draft, before, after])
}

export function _m_sourceAttackNativePointLight(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  targetLocation: Readonly<{ low: number; high: number }>,
  draft: ScriptTransactionDraft,
) {
  const owners = animationApply(attackNativeOwners, _self, [native]) as ReturnType<
      AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
    >,
    row = _self._p_sourceAttack
  check(row && row.native === native, 'actual Source Native point-light pair required')
  if (target !== owners.player)
    withAuthorityOriginalSourceAttackActiveInputs(row.inputs, _self, draft, scope =>
      check(
        scope.target() === target && scope.intField(target, 0x14f) === 16,
        'actual selected Source NPC point-light pair required',
      ),
    )
  const admission = owners.admission
  check(admission instanceof AuthorityEditorSpellAdmissionWorld, 'actual Source point-light geometry owner required')
  assertEditor(admission, owners.manager, owners.map, owners.player, owners.scripts, owners.resources)
  const capture = readAuthorityOriginalAttackNativeActivePlanning(native, draft),
    image = readAuthorityOriginalAttackNativePlanningWorldImage(native, capture, draft),
    services = readAuthorityOriginalAttackNativePlanningWorldServices(native, capture, draft),
    input = readAuthorityEditorSourcePointLightInputs(
      admission,
      { parent: row.actor, target, targetLocation, ground: owners.ground, image },
      draft,
    ),
    exterior = readOriginalRouteTerrainExterior(services.terrain, owners.map.id!, [input.at.high, input.at.low])
  return animationApply(attackPointLightRead, owners.lights, [
    owners.map.id!,
    input.at,
    input.offset,
    input.geometry,
    exterior,
    draft,
  ]) as ReturnType<AuthorityObjectLights['readPointLight']>
}

export function _m_sourceAttackNativeRay(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  targetLocation: Readonly<{ low: number; high: number }>,
  draft: ScriptTransactionDraft,
) {
  const owners = animationApply(attackNativeOwners, _self, [native]) as ReturnType<
      AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
    >,
    row = _self._p_sourceAttack
  check(row && row.native === native, 'actual paired Native ray owner required')
  withAuthorityOriginalSourceAttackActiveInputs(row.inputs, _self, draft, scope =>
    check(scope.target() === target, 'actual selected Native ray target required'),
  )
  const admission = owners.admission
  check(admission instanceof AuthorityEditorSpellAdmissionWorld, 'actual Source ray geometry owner required')
  assertEditor(admission, owners.manager, owners.map, owners.player, owners.scripts, owners.resources)
  const capture = readAuthorityOriginalAttackNativeActivePlanning(native, draft),
    image = readAuthorityOriginalAttackNativePlanningWorldImage(native, capture, draft)
  return traceAuthorityOriginalSourceAttackRay(
    admission,
    { parent: row.actor, target, targetLocation, ground: owners.ground, image },
    draft,
  )
}

export function _m_assertAttackPayloadCurrent(_self: AuthorityOriginalSpellWorld, 
  payload: AuthorityOriginalAttackPayload,
  draft: ScriptTransactionDraft,
  phase: string,
): void {
  const row = _self._p_attackRow(payload),
    w = _self._p_animationWork,
    { options: o } = _self._p_scope()
  check(w && w.draft.deref() === draft && !_self._p_animationRestore, 'actual same common Attack Work required')
  if (phase === 'preparing')
    check(w.phase === 'preparing' && _self._p_animationRevision === w.beforeRevision, 'common preparing prefix changed')
  else if (phase === 'sealed')
    check(w.phase === 'sealed' && _self._p_animationRevision === w.beforeRevision, 'common sealed prefix changed')
  else if (phase === 'applied')
    check(
      (w.phase === 'sealed' && _self._p_animationRevision === w.beforeRevision) ||
        ((w.phase === 'applied' || w.phase === 'published') && _self._p_animationRevision === w.appliedRevision),
      'common applied prefix changed',
    )
  else check(false, 'unsupported Attack receipt phase')
  check(
    row.actor.map === o.map &&
      o.manager.entities.get(row.actor.id) === (row.actor as unknown as Entity) &&
      !_self._p_npcRow(row.actor) &&
      !_self._p_actorRotationEnrollments.has(row.actor.sourcePath),
    'actual Source Attack actor writer changed',
  )
}

export function _m_captureAttackWorldWork(_self: AuthorityOriginalSpellWorld, 
  payload: AuthorityOriginalAttackPayload,
  scheduler: AuthorityOriginalAttackSchedulerWork,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackWorldWorkStamp {
  const pair = _self._p_attackRow(payload),
    w = _self._p_animationWork,
    core = _self._p_animation,
    { options: o } = _self._p_scope()
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  check(
    w &&
      core &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      w.adapters.attack === scheduler &&
      !_self._p_animationRestore &&
      _self._p_animationRevision === w.beforeRevision,
    'actual common Attack Work capture required',
  )
  const cap = animationFreeze({}) as AuthorityOriginalAttackWorldWorkStamp
  animationApply(animationWeakSet, _self._p_attackWorldWorkStamps, [
    cap,
    {
      work: new WeakRef(w),
      core: new WeakRef(core),
      pair: new WeakRef(pair),
      payload: new WeakRef(payload),
      scheduler: new WeakRef(scheduler),
      draft: new WeakRef(draft),
      epoch: _self._p_animationEpoch,
    } satisfies AttackWorldWorkStamp,
  ])
  return cap
}

export function _m_assertAttackWorldWork(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalAttackWorldWorkStamp,
  payload: AuthorityOriginalAttackPayload,
  scheduler: AuthorityOriginalAttackSchedulerWork,
  draft: ScriptTransactionDraft,
  rewound: boolean,
): void {
  const r =
    cap && typeof cap === 'object'
      ? (animationApply(animationWeakGet, _self._p_attackWorldWorkStamps, [cap]) as AttackWorldWorkStamp | undefined)
      : undefined
  const pair = _self._p_attackRow(payload),
    w = r?.work.deref()
  check(
    r &&
      w &&
      r.pair.deref() === pair &&
      r.payload.deref() === payload &&
      r.scheduler.deref() === scheduler &&
      r.draft.deref() === draft &&
      r.core.deref() === _self._p_animation &&
      r.epoch === _self._p_animationEpoch &&
      !_self._p_animationRestore,
    'foreign, expired or replaced common Attack Work',
  )
  if (rewound) {
    check(
      (_self._p_animationWork === w || _self._p_animationWork === null) &&
        (w.phase === 'undone' || w.phase === 'discarded') &&
        _self._p_animationRevision === (w.undoneRevision ?? w.beforeRevision),
      'common Attack Work is not actually rewound',
    )
  } else {
    check(_self._p_animationWork === w && w.adapters.attack === scheduler, 'common Attack Work or adapter changed')
    check(
      ((w.phase === 'preparing' || w.phase === 'sealed') && _self._p_animationRevision === w.beforeRevision) ||
        ((w.phase === 'applied' || w.phase === 'published') && _self._p_animationRevision === w.appliedRevision),
      'common Attack Work private phase changed',
    )
  }
  animationApply(attackNativeMetadata, _self, [pair.native])
  check(
    _self._p_sourceAttack === pair && r.core.deref() === _self._p_animation && r.epoch === _self._p_animationEpoch,
    'common Attack Work metadata retired during close',
  )
}

export function _m_assertAttackWorldWorkUninstalled(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalAttackWorldWorkStamp,
  payload: AuthorityOriginalAttackPayload,
  scheduler: AuthorityOriginalAttackSchedulerWork,
  draft: ScriptTransactionDraft,
): void {
  animationApply(attackWorldPlanningAssert, _self, [cap, payload, scheduler, draft, false])
  const stamp = animationApply(animationWeakGet, _self._p_attackWorldWorkStamps, [cap]) as AttackWorldWorkStamp,
    w = stamp.work.deref()
  check(
    w &&
      _self._p_animationWork === w &&
      w.phase === 'sealed' &&
      w.receipt &&
      _self._p_animationRevision === w.beforeRevision &&
      _self._p_npcExternalOrder === w.externalBefore &&
      _self._p_sourceCombat === w.combatBefore &&
      _self._p_npcImpactMemory === w.npcMemoryBefore &&
      _self._p_npcReactions === w.npcReactionBefore &&
      _self._p_npcExperience === w.npcExperienceBefore &&
      _self._p_deaths === w.deathsBefore &&
      _self._p_stuns === w.stunsBefore &&
      _self._p_fidgets === w.fidgetsBefore &&
      _self._p_pcActions === w.pcActionsBefore &&
      _self._p_npcKnockdown === w.npcKnockdownBefore &&
      _self._p_npcAttackCells === w.npcAttacksBefore &&
      _self._p_portalRecords === w.portalsBefore &&
      _self._p_damageCells === w.damageBefore &&
      _self._p_blood === w.bloodBefore &&
      _self._p_bloodStates === w.bloodStatesBefore &&
      _self._p_projectileStates === w.projectileStatesBefore &&
      _self._p_projectileDefaultDelay === w.projectileDelayBefore,
    'actual uninstalled common World prefix required',
  )
  w.receipt.preflightApply()
  w.budget?.preflightApply()
}

export function _m_attackSchedulerWork(_self: AuthorityOriginalSpellWorld, 
  payload: AuthorityOriginalAttackPayload,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackSchedulerWork {
  const row = _self._p_attackRow(payload),
    a = _self._p_animationAdapter('attack', payload, draft, row.grant)
  if (a.work.adapters.attack) return a.work.adapters.attack as AuthorityOriginalAttackSchedulerWork
  const adapter = animationFreeze({
    ...a.base,
    readScratch: (key: OriginalAnimationCellKey) => {
      a.base.cell(key)
      return a.current().readScratch(key)
    },
    stageScratch: (key: OriginalAnimationCellKey, value: OriginalAnimationPhysicalScratch) => {
      a.base.cell(key)
      a.current().stageScratch(key, value)
    },
    allocate: (id: string, goal: OriginalAttackGoalId) => {
      check(id === row.actor.sourcePath, 'actual Source Attack actor required')
      const p = a.current(),
        priority = readOriginalAttackGoalTable(goal).header[1]!,
        cells = p.cells()
      for (const cell of cells)
        if (cell.subject === id) {
          const effect = a.work.damageAfter.find(effect => effect.common.key === cell.key)
          check(cell.lane === 'damage' && effect, 'same-subject main goal must be interrupted before registration')
          _self._p_assertDamageCell(effect, cells)
          const handle = animationApply(animationReferenceHandle, _self._p_scope().options.references, [row.actor])
          check(handle, 'actual primary actor Reference required')
          const h = ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE.header,
            decision = decideOriginalActorGoalInterrupt(
              {
                slot: cell.slot,
                idSlot: cell.slot,
                flags: effect.state.flags,
                goalDepth: effect.state.rootPresent ? 0 : -1,
                actor: handle,
                rootGoal: effect.state.rootPresent ? 45 : -1,
                currentGoal: effect.state.rootPresent ? 45 : -1,
              },
              priority,
              0,
              p.view().inFlight?.slot ?? -1,
              [{ goal: 45, priority: h[1]!, header8: h[2]!, aliases: [h[5]!, h[6]!, h[7]!] }],
            )
          check(
            decision.action === 'keep-header8',
            'existing primary damage requires its defining interruption before this request',
          )
        }
      const key = p.allocate('attack', id)
      return key ? p.cell(key) : null
    },
  })
  a.work.adapters.attack = adapter
  return adapter
}

export function _m_attackCommonGoal(_self: AuthorityOriginalSpellWorld, 
  payload: AuthorityOriginalAttackPayload,
  id: string,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackCommonGoal | null {
  const row = _self._p_attackRow(payload),
    { options: o } = _self._p_scope()
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  const w = _self._p_animationWork
  check(w && w.draft.deref() === draft && w.phase === 'preparing', 'actual common request Work required')
  let found: OriginalAnimationCellView | null = null
  const cells = w.plan.cells()
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i]!
    if (cell.subject === id) {
      if (cell.lane === 'damage' && id === row.actor.sourcePath) continue
      //44D2F0/44D340 scan physical slots. Doors may own several independent
      //70/71/72 cells; all admitted roots have header+8 zero for423300.
      check(
        !found || (found.lane === 'portal' && cell.lane === 'portal'),
        'native actor has multiple physical common goals',
      )
      if (!found || cell.slot < found.slot) found = cell
    }
  }
  if (!found) return null
  if (found.lane === 'projectile') {
    const p = w.projectileSubmissions.find(p => p.common.key === found!.key)
    check(p, 'actual projectile submission absent')
    _self._p_assertProjectileSubmission(w, p, draft)
    return animationFreeze({ cell: found, flags: 1, depth: 0, rootGoal: 36, currentGoal: 36 })
  }
  if (found.lane === 'death') {
    const pc = w.deathsAfter.find(row => row.key === found!.key),
      npc = w.npcDeathAfter?.goal,
      f = pc ?? (npc?.key === found.key ? npc : null)
    check(f, 'actual death common payload absent')
    if (pc) _self._p_assertPcDeath(f, cells)
    else _self._p_assertNpcDeath(f, cells)
    return animationFreeze({
      cell: found,
      flags: f.state.flags,
      depth: f.state.active ? 0 : -1,
      rootGoal: 31,
      currentGoal: 31,
    })
  }
  if (found.lane === 'stun') {
    const f = w.stunsAfter.find(row => row.common.key === found!.key)
    check(f, 'actual PC stun common payload absent')
    _self._p_assertPcStun(f, cells)
    return animationFreeze({
      cell: found,
      flags: f.state.flags,
      depth: f.state.active ? 0 : -1,
      rootGoal: 57,
      currentGoal: 57,
    })
  }
  if (found.lane === 'fidget') {
    const f = _self._p_findFidget(w.fidgetsAfter, found.key)
    check(f, 'actual fidget payload absent')
    _self._p_assertFidget(f, w.plan.cells())
    return animationFreeze({ cell: found, flags: f.state.flags, depth: 0, rootGoal: 2, currentGoal: 2 })
  }
  if (found.lane === 'knockdown' && id === o.player.sourcePath) {
    const action = w.pcActionsAfter.find(action => action.common.key === found!.key)
    check(
      action &&
        action.kind === 'knockdown' &&
        action.state.frames.length === 1 &&
        action.state.frames[0]!.goal === 63,
      'actual recovering PC common payload required',
    )
    _self._p_assertPcAction(action, cells)
    return animationFreeze({ cell: found, flags: action.state.flags, depth: 0, rootGoal: 63, currentGoal: 63 })
  }
  if (found.lane === 'portal') {
    const p = w.portalsAfter.find(p => p.cells.some(c => c.common.key === found!.key)),
      c = p?.cells.find(c => c.common.key === found!.key)
    check(p && c, 'actual Portal payload absent')
    _self._p_reviewPortal(p)
    return animationFreeze({
      cell: found,
      flags: c.state.flags,
      depth: c.state.frames.length - 1,
      rootGoal: c.state.frames[0]!.goal,
      currentGoal: c.state.frames[c.state.frames.length - 1]!.goal,
    })
  }
  check(
    id === row.actor.sourcePath && found.lane === 'attack',
    'reached another native actor goal requires its defining payload',
  )
  const slot = readAuthorityOriginalAttackPayloadSlot(payload, draft)
  check(
    slot &&
      slot.cell.key === found.key &&
      slot.cell.slot === found.slot &&
      slot.cell.generation === found.generation &&
      slot.cell.allocationSerial === found.allocationSerial,
    'actual Attack payload/common allocation differs',
  )
  return slot
}

export function _m_portalFrame(_self: AuthorityOriginalSpellWorld, doors: DoorInteractions, entity: AuthorityEntity): AuthorityOriginalPortalFrameReading | null {
  _self._p_assertPortalDoorOwner(doors)
  const p = _self._p_portalRecords.find(p => p.source.entity === entity)
  return p
    ? animationFreeze({
        currentAid: p.currentAid,
        setFlags: p.setFlags,
        clearFlags: p.clearFlags,
        renderClearMask: p.renderClearMask,
        revision: p.revision,
        animating: p.cells.length !== 0,
      })
    : null
}

export function _m_portalFrameProjections(_self: AuthorityOriginalSpellWorld, 
  doors: DoorInteractions,
  draft: ScriptTransactionDraft,
): readonly Readonly<{ entity: AuthorityEntity; currentAid: number }>[] {
  _self._p_assertPortalDoorOwner(doors)
  const { options: o } = _self._p_scope()
  assertScriptFinalizingDraft(o.scripts.engine, draft)
  const w = _self._p_animationWork
  check(w && w.draft.deref() === draft && w.phase === 'preparing', 'actual finalizing Portal work required')
  return animationFreeze(
    w.portalsAfter
      .filter(
        p =>
          !w.portalsBefore.some(
            before => before.source.entity === p.source.entity && before.currentAid === p.currentAid,
          ),
      )
      .map(p => {
        _self._p_reviewPortal(p)
        return animationFreeze({ entity: p.source.entity, currentAid: p.currentAid })
      }),
  )
}

export function _m__p_reviewPortal(_self: AuthorityOriginalSpellWorld, p: NativePortalRecord): void {
  const doors = _self._p_portalDoors,
    { options: o } = _self._p_scope()
  check(doors && p.lease.isCurrent(), 'actual retained Portal allocation required')
  const current = animationApply(nativePortalSource, doors, [
    p.source.id,
    p.source.map,
  ]) as OriginalPortalSourceMetadata | null
  check(
    current &&
      current.entity === p.source.entity &&
      current.rawId === p.source.rawId &&
      current.map === o.map &&
      current.finalFrameSupported,
    'retained Portal source changed',
  )
  check(
    (p.currentAid & ~0x7c000) === (current.rawId & ~0x7c000) &&
      (p.setFlags & ~0x430) === 0 &&
      (p.clearFlags & ~0x430) === 0 &&
      (p.setFlags & p.clearFlags) === 0,
    'canonical Portal word/flags left their source domain',
  )
}

export function _m_readScriptPortalAid(_self: AuthorityOriginalSpellWorld, scripts: AuthorityScripts, id: string, draft: ScriptTransactionDraft): number {
  const { options: o } = _self._p_scope()
  check(
    scripts === o.scripts &&
      _self._p_sourceAttack &&
      _self._p_portalDoors &&
      !_self._p_nativeAttackRestore &&
      !_self._p_nativeAttackRestorePreparing,
    'actual Script/Portal current-word owner required',
  )
  animationAssertDraft.call(scripts.engine, draft)
  const source = animationApply(nativePortalSource, _self._p_portalDoors, [
    id,
    o.map,
  ]) as OriginalPortalSourceMetadata | null
  check(source && source.map === o.map, 'current Portal word requires its actual same-map Door')
  const w = _self._p_animationWork
  if (w) check(w.phase === 'preparing' && w.draft.deref() === draft, 'current Portal word belongs to another draft')
  const record = (w?.portalsAfter ?? _self._p_portalRecords).find(p => p.source.entity === source.entity)
  if (record) _self._p_reviewPortal(record)
  return record?.currentAid ?? source.rawId
}

export function _m_toggleScriptPortalFrames(_self: AuthorityOriginalSpellWorld, scripts: AuthorityScripts, id: string, draft: ScriptTransactionDraft): void {
  draft.guard(() => {
    const { options: o } = _self._p_scope(),
      pair = _self._p_sourceAttack,
      doors = _self._p_portalDoors,
      art = _self._p_portalArt
    check(
      scripts === o.scripts &&
        pair &&
        doors &&
        art &&
        !_self._p_nativeAttackRestore &&
        !_self._p_nativeAttackRestorePreparing &&
        _self._p_attackRangedEnvironment.multiplayerFlags === 0,
      'actual local Script/Portal world required',
    )
    animationAssertDraft.call(scripts.engine, draft)
    const source = animationApply(nativePortalSource, doors, [id, o.map]) as OriginalPortalSourceMetadata | null,
      portal = source?.entity
    check(
      source &&
        portal &&
        source.id === id &&
        source.map === o.map &&
        source.finalFrameSupported &&
        portal.base.type === 'Portal',
      'script toggle requires a source-backed same-map Door',
    )
    const handle = animationApply(animationReferenceHandle, o.references, [portal])
    check(
      handle &&
        animationApply(animationReferenceResolve, o.references, [handle])?.entity === portal &&
        !animationApply(fidgetDestroyed, o.references, [handle]),
      'script toggle requires a live Portal Reference',
    )
    const w = _self._p_animationDraft(draft),
      before = w.portalsAfter.find(p => p.source.entity === portal)
    let after: NativePortalRecord =
      before ??
      animationFreeze({
        source,
        lease: o.manager.captureEntityAllocation(portal as unknown as Entity),
        currentAid: source.rawId,
        setFlags: 0,
        clearFlags: 0,
        renderClearMask: 0,
        revision: 0,
        cells: animationFreeze([]),
      })
    const live = () => {
        animationAssertDraft.call(scripts.engine, draft)
        check(
          _self._p_sourceAttack === pair &&
            _self._p_portalDoors === doors &&
            _self._p_portalArt === art &&
            _self._p_animationWork === w &&
            w.phase === 'preparing' &&
            w.draft.deref() === draft,
          'script Portal draft expired',
        )
        _self._p_reviewPortal(after)
        check(
          animationApply(animationReferenceResolve, o.references, [handle])?.entity === portal &&
            !animationApply(fidgetDestroyed, o.references, [handle]),
          'script Portal Reference changed',
        )
      },
      update = (values: Partial<NativePortalRecord>) => {
        live()
        check(after.revision < Number.MAX_SAFE_INTEGER, 'Portal revision exhausted')
        after = animationFreeze({ ...after, ...values, revision: after.revision + 1 })
      }
    live()
    toggleOriginalPortalFrames({
      guard: body => draft.guard(body),
      objectType: () => 1,
      currentAid: () => {
        live()
        return after.currentAid
      },
      artInfo: aid => {
        live()
        return readOriginalPortalArtInfo(art, aid)
      },
      setObjectFlags: mask =>
        update({ setFlags: (after.setFlags | mask) >>> 0, clearFlags: (after.clearFlags & ~mask) >>> 0 }),
      clearObjectFlags: mask =>
        update({ setFlags: (after.setFlags & ~mask) >>> 0, clearFlags: (after.clearFlags | mask) >>> 0 }),
      installAid: aid => {
        live()
        readOriginalPortalArtInfo(art, aid)
        update({ currentAid: aid, renderClearMask: after.renderClearMask | 0x08000000 })
      },
    })
    live()
    if (after !== before)
      w.portalsAfter = animationFreeze([...w.portalsAfter.filter(p => p.source.entity !== portal), after])
  })
}

export function _m__p_portalImages(_self: AuthorityOriginalSpellWorld, 
  records: readonly NativePortalRecord[],
  cells: readonly OriginalAnimationCellView[],
): OriginalNativeCombatCheckpoint['portals'] {
  return animationFreeze(
    records.map(p => {
      _self._p_reviewPortal(p)
      return animationFreeze({
        id: p.source.id,
        originalAid: p.source.rawId,
        currentAid: p.currentAid,
        setFlags: p.setFlags,
        clearFlags: p.clearFlags,
        renderClearMask: p.renderClearMask,
        revision: p.revision,
        cells: animationFreeze(
          p.cells.map(payload => {
            const c = payload.common
            check(
              cells.some(
                actual => actual.key === c.key && actual.lane === 'portal' && actual.subject === p.source.id,
              ),
              'Portal payload lost its actual common cell',
            )
            return animationFreeze({
              cell: animationFreeze({
                slot: c.slot,
                generation: c.generation,
                allocationSerial: c.allocationSerial,
                lane: c.lane,
                subject: c.subject,
              }),
              state: payload.state,
              initialData: payload.data,
              notifications: payload.notifications,
              activeGoals: payload.activeGoals,
            })
          }),
        ),
      })
    }),
  )
}

export function _m_queueSourcePortal(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const pair = _self._p_sourceAttack,
    { options: o } = _self._p_scope()
  check(pair?.native === native, 'actual paired Native Portal caller required')
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  const read = readAuthorityOriginalAttackCallback(token, native, _self, draft),
    c = read.context,
    w = _self._p_animationWork
  check(
    read.port === 'queuePortalAnimation' &&
      c &&
      (c.frame.goal === 12 || c.frame.goal === 50) &&
      readOriginalAttackGoalTable(c.frame.goal).rows[c.state.currentState]?.callback === 0x4246e0,
    'actual selected4246E0 required',
  )
  check(
    w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      _self._p_portalDoors &&
      _self._p_portalArt &&
      !_self._p_attackActionAccounting.active &&
      _self._p_attackRangedEnvironment.multiplayerFlags === 0,
    'actual realtime Portal queue owner/content required',
  )
  return _self._p_queuePortalFromFrame(w, c.frame, draft)
}

export function _m__p_queuePortalFromFrame(_self: AuthorityOriginalSpellWorld, w: AnimationWork, frame: OriginalAttackGoalFrame, draft: ScriptTransactionDraft): 0 | 1 {
  const { options: o } = _self._p_scope()
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  check(
    _self._p_animationWork === w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      _self._p_portalDoors &&
      _self._p_portalArt &&
      !_self._p_attackActionAccounting.active &&
      _self._p_attackRangedEnvironment.multiplayerFlags === 0 &&
      (frame.goal === 12 || frame.goal === 50),
    'actual selected realtime Portal constructor required',
  )
  const handle = frame.block,
    portal = handle && animationApply(animationReferenceResolve, o.references, [handle])?.entity
  check(handle && portal?.base.type === 'Portal', 'actual selected Portal Reference required')
  if (animationApply(fidgetDestroyed, o.references, [handle])) return 0
  const source = animationApply(nativePortalSource, _self._p_portalDoors, [
    portal.sourcePath,
    portal.map,
  ]) as OriginalPortalSourceMetadata | null
  check(source && source.entity === portal && source.finalFrameSupported, 'actual source-backed Door required')
  const before = w.portalsAfter.find(p => p.source.entity === portal),
    currentAid = before?.currentAid ?? source.rawId
  if (before) _self._p_reviewPortal(before)
  readOriginalPortalArtInfo(_self._p_portalArt, currentAid)
  const goal = frame.goal === 12 ? 70 : 71,
    data = initializeOriginalPortalGoalFromFrame(handle, goal, frame, currentAid)
  check(data.knownWords[28] === 0, 'Portal per-frame native flags require their actual writer')
  const key = w.plan.allocate('portal', source.id)
  if (!key) return 0
  //443EB0 lazily initializes current IDs and the native lookup cache. Keep
  // those writes in the same transaction as the real Door/common ctor.
  // Appending reuses the preceding detached prefix, never a second writer.
  check(w.pcActionCaptures === null, 'Portal ctor cannot replace the PC insertion capture prefix')
  const handles = Array.from({ length: 5 }, (_, i) =>
      animationFreeze({ low: data.knownWords[2 + i * 2]!, high: data.knownWords[3 + i * 2]! }),
    ),
    destroyed = handles.map(h => (h.low !== 0 || h.high !== 0) && animationApply(fidgetDestroyed, o.references, [h])),
    previous = w.portalCaptures,
    captures = animationApply(pcUsePrepareCaptures, o.references, [
      handles.map(handle => ({ handle, previousSaved: new Uint8Array(40) })),
      previous ?? undefined,
    ]) as AuthorityRuntimeCaptureBatch
  w.portalCaptures = captures
  if (previous) animationApply(pcUseDiscardCaptures, o.references, [previous])
  // Match the native written-byte mask. Zeroed staging scratch does not
  // establish provenance for untouched NULL/Destroyed ObjectID padding.
  const notifications: OriginalNotificationWrites[] = captures.references.slice(-5).map((reference, i) => {
    const raw = Buffer.alloc(36),
      saved = reference.saved,
      knownBytes: Record<number, number> = Object.create(null)
    Buffer.from(saved.rawObjectId, 'hex').copy(raw)
    raw.writeUInt32LE(saved.location.low, 24)
    raw.writeUInt32LE(saved.location.high, 28)
    raw.writeUInt32LE(saved.mapId, 32)
    const h = handles[i]!,
      all = (h.low !== 0 || h.high !== 0) && !destroyed[i]
    for (let at = 0; at < 36; at++)
      if (all || at < 2 || at >= 24 || (destroyed[i] && at >= 8 && at < 12)) knownBytes[at] = raw[at]!
    return animationFreeze({ currentHandle: reference.currentHandle, knownBytes: animationFreeze(knownBytes) })
  })
  const state = createOriginalAttackGoalRun(
      source.id,
      createOriginalAttackRequestFrame(data),
      w.plan.view().clockNative,
      w.plan.readScratch(key).frameIntervalMs,
    ),
    payload: NativePortalCell = animationFreeze({
      data,
      notifications: animationFreeze(notifications),
      common: w.plan.cell(key),
      state,
      activeGoals: 1,
    }),
    record: NativePortalRecord = animationFreeze({
      source: before?.source ?? source,
      lease: before?.lease ?? o.manager.captureEntityAllocation(portal as unknown as Entity),
      currentAid,
      setFlags: before?.setFlags ?? 0,
      clearFlags: before?.clearFlags ?? 0,
      renderClearMask: before?.renderClearMask ?? 0,
      revision: before?.revision ?? 0,
      cells: animationFreeze([...(before?.cells ?? []), payload]),
    })
  _self._p_reviewPortal(record)
  w.plan.schedule(key, state.dueNative)
  w.portalsAfter = animationFreeze([...w.portalsAfter.filter(p => p.source.entity !== portal), record])
  npcAppend(w.portalCaptureCells, payload)
  return 1
}

export function _m_sourcePortalOperands(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
) {
  const pair = _self._p_sourceAttack,
    { options: o } = _self._p_scope()
  check(pair?.native === native && _self._p_portalDoors, 'actual paired Native Door owner required')
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  const read = readAuthorityOriginalAttackCallback(token, native, _self, draft),
    c = read.context
  check(
    c &&
      ((read.port === 'setUseRange' && c.frame.goal === 38 && c.state.currentState === 0) ||
        (read.port === 'nearTarget' &&
          ((c.frame.goal === 38 && c.state.currentState === 1) ||
            (c.frame.goal === 8 && c.state.currentState === 0))) ||
        (read.port === 'planNearObject' && c.frame.goal === 8 && c.state.currentState === 4) ||
        (read.port === 'updateMoveTarget' && c.frame.goal === 61 && c.state.currentState === 4)),
    'actual selected Use/MoveNear scalar callback required',
  )
  const handle = c.frame.target,
    portal = animationApply(animationReferenceResolve, o.references, [handle])?.entity
  check(portal?.base.type === 'Portal', 'actual retained Door Reference required')
  const doors = _self._p_portalDoors,
    source = animationApply(nativePortalSource, doors, [
      portal.sourcePath,
      portal.map,
    ]) as OriginalPortalSourceMetadata | null
  check(source?.entity === portal && source.map === o.map, 'actual same-map Source Door required')
  const lease = o.manager.captureEntityAllocation(portal as unknown as Entity),
    raw = createAuthorityRawPlanningData()
  let released = false,
    script: ReturnType<ScriptEngine['captureNativePlanningState']> | null = null
  const dispose = () => {
    if (!released) {
      released = true
      if (script) animationApply(nativePortalScriptRelease, o.scripts.engine, [script.proof])
      disposeAuthorityRawPlanningData(raw)
    }
  }
  try {
    script = animationApply(nativePortalScriptCapture, o.scripts.engine, [draft])
    check(
      script && !script.values.pendingTravel && !script.values.pendingRegistration,
      'Door operands cannot mix travel or registration',
    )
    const base = readAuthorityRawPlanningField(raw, portal, 'base'),
      baseFlags = readAuthorityRawPlanningFlags(
        raw,
        readAuthorityRawPlanningField(raw, base, 'flags'),
        normalBaseFlagNames,
      )
    readAuthorityRawPlanningField(raw, portal, 'scriptOff')
    const w = _self._p_animationWork
    check(w && w.draft.deref() === draft && w.phase === 'preparing', 'actual scalar Door World Work required')
    const canonical = w.portalsAfter.find(p => p.source.entity === portal),
      flags =
        (((baseFlags | (canonical?.setFlags ?? 0)) & ~(canonical?.clearFlags ?? 0)) |
          (draft.objectIsOff(portal.sourcePath) ? 2 : 0)) >>>
        0,
      physicalReview = () => {
        check(
          !released &&
            lease.isCurrent() &&
            animationApply(animationReferenceResolve, o.references, [handle])?.entity === portal,
          'Door operand allocation/Reference changed',
        )
        assertAuthorityRawPlanningData(raw)
        animationApply(nativePortalScriptAssert, o.scripts.engine, [script!.proof, draft])
        const current = animationApply(nativePortalSource, doors, [
          source.id,
          source.map,
        ]) as OriginalPortalSourceMetadata | null
        check(
          current?.entity === portal &&
            current.rawId === source.rawId &&
            current.location[0] === source.location[0] &&
            current.location[1] === source.location[1],
          'Door operand Source changed',
        )
      },
      review = () => {
        assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
        physicalReview()
      }
    physicalReview()
    draft.enlist({ preflightApply: physicalReview, apply() {}, rollback() {}, publish: dispose, discard: dispose })
    return animationFreeze({
      type: 1 as const,
      flags,
      location: animationFreeze({ low: source.location[1], high: source.location[0] }),
      review,
    })
  } catch (error) {
    dispose()
    throw error
  }
}

export function _m_sourcePortalCanClose(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const pair = _self._p_sourceAttack,
    { options: o } = _self._p_scope()
  check(pair?.native === native && _self._p_portalDoors, 'actual paired Native Door owner required')
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  const read = readAuthorityOriginalAttackCallback(token, native, _self, draft),
    c = read.context
  check(
    read.port === 'portalCanClose' && c?.frame.goal === 50 && c.state.currentState === 2,
    'actual selected428620 required',
  )
  const handle = c.frame.block
  if (!handle || (handle.low === 0 && handle.high === 0)) return 0
  const portal = animationApply(animationReferenceResolve, o.references, [handle])?.entity
  check(portal?.base.type === 'Portal', 'actual Door Reference required')
  const source = animationApply(nativePortalSource, _self._p_portalDoors, [
    portal.sourcePath,
    portal.map,
  ]) as OriginalPortalSourceMetadata | null
  check(source?.entity === portal, 'actual source-backed Door required')
  check(portal.portal, 'actual Portal component required')
  const result =
    portal.base.flags.has('Destroyed') ||
    portal.base.flags.has('Off') ||
    draft.objectIsOff(portal.sourcePath) ||
    portal.portal.flags.has('MagicallyHeld')
      ? 0
      : 1
  const after = animationApply(nativePortalSource, _self._p_portalDoors, [
    portal.sourcePath,
    portal.map,
  ]) as OriginalPortalSourceMetadata | null
  check(after?.entity === portal && after.rawId === source.rawId, 'Door source changed during close decision')
  const doors = _self._p_portalDoors,
    lease = o.manager.captureEntityAllocation(portal as unknown as Entity),
    review = () => {
      check(lease.isCurrent(), 'Door allocation changed after close decision')
      const current = animationApply(nativePortalSource, doors, [
        source.id,
        source.map,
      ]) as OriginalPortalSourceMetadata | null
      check(current?.entity === portal && current.rawId === source.rawId, 'Door source changed after close decision')
    }
  draft.enlist({ preflightApply: review, apply() {}, rollback() {} })
  return result
}

export function _m__p_stepPortal(_self: AuthorityOriginalSpellWorld, w: AnimationWork, p: NativePortalRecord, payload: NativePortalCell, draft: ScriptTransactionDraft) {
  const { options: o } = _self._p_scope(),
    common = payload.common,
    state = payload.state,
    art = _self._p_portalArt,
    doors = _self._p_portalDoors
  check(
    common && state && art && doors && _self._p_animationWork === w && w.draft.deref() === draft,
    'actual selected Portal continuation required',
  )
  const selected = w.plan.peekDue()
  check(
    selected?.continuation &&
      selected.key === common.key &&
      selected.lane === 'portal' &&
      selected.subject === p.source.id,
    'actual selected Portal event required',
  )
  check(w.portalsAfter.includes(p) && p.cells.includes(payload), 'actual current Portal record and cell required')
  let after = p,
    activeGoals = payload.activeGoals,
    closed = false
  const live = () => {
      check(!closed && _self._p_animationWork === w && w.phase === 'preparing', 'Portal callback lifetime expired')
      _self._p_reviewPortal(after)
    },
    update = (values: Partial<NativePortalRecord>) => {
      live()
      after = animationFreeze({ ...after, ...values, revision: after.revision + 1 })
    },
    flags = () => {
      let value = 0
      for (const name of p.source.entity.portal.flags) {
        const index = [
          'Locked',
          'Jammed',
          'MagicallyHeld',
          'NeverLocked',
          'AlwaysLocked',
          'LockedDay',
          'LockedNight',
          'Busted',
          'Sticky',
        ].indexOf(name)
        check(index >= 0, 'original Portal flags required')
        value |= 1 << index
      }
      return value
    },
    missing =
      (name: string) =>
      (..._args: unknown[]): never =>
        fail('Portal continuation unexpectedly reached ' + name),
    frameHost = (c: OriginalAttackGoalContext): OriginalPortalAnimationHost => ({
      guard: body => draft.guard(body),
      objectType: () => 1,
      currentAid: () => after.currentAid,
      artInfo: aid => {
        live()
        return readOriginalPortalArtInfo(art, aid)
      },
      setObjectFlags: mask =>
        update({ setFlags: (after.setFlags | mask) >>> 0, clearFlags: (after.clearFlags & ~mask) >>> 0 }),
      clearObjectFlags: mask =>
        update({ setFlags: (after.setFlags & ~mask) >>> 0, clearFlags: (after.clearFlags | mask) >>> 0 }),
      installAid: aid => {
        live()
        if (animationApply(fidgetDestroyed, o.references, [payload.data.self])) return
        readOriginalPortalArtInfo(art, aid)
        update({ currentAid: aid, renderClearMask: after.renderClearMask | 0x08000000 })
      },
      portalPresent: () => {
        live()
        return true
      },
      assertionFailed: missing('original assertion'),
      warning: missing('original warning'),
      slotFlags: () => c.state.flags,
      setSlotFlags: value => {
        c.state.flags = value
      },
      setFrameIntervalMs: ms => {
        c.state.frameIntervalMs = ms
      },
      playSound: action => {
        const pair = _self._p_sourceAttack,
          server = pair && npcCaptureLive(pair.server)
        check(
          pair &&
            server &&
            (action === 0 || action === 1) &&
            pair.readSoundPolicy(server, _self, pair.actor) === 'server-muted-v1',
          'actual server-muted Portal presentation required',
        )
      },
      processingMode: () => _self._p_attackProcessingGate.value,
      portalFlags: flags,
      combatMode: () => Number(_self._p_attackActionAccounting.active),
      withCreatures: body => {
        live()
        const pair = _self._p_sourceAttack,
          server = pair && npcCaptureLive(pair.server)
        check(pair && server, 'actual Portal Ground owner required')
        const services = pair.readServer(server, _self, pair.actor),
          ground = services.ground,
          revision = animationApply(impactGroundRevision, ground, []),
          rows = animationApply(impactGroundQuery, ground, [
            { mapId: p.source.map.id!, location: p.source.location },
            0x18000,
            3,
          ]) as ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>,
          actors: AuthorityEntity[] = []
        for (const row of rows) {
          const member = animationApply(impactReferenceRow, o.references, [row.handle])
          check(
            row.executable && member?.actor && member.row.active && member.row.key === row.key,
            'actual Portal occupancy Reference required',
          )
          actors.push(member.actor)
        }
        const result = body(actors)
        check(animationApply(impactGroundRevision, ground, []) === revision, 'Portal occupancy Ground changed')
        draft.enlist({
          preflightApply: () => {
            check(animationApply(impactGroundRevision, ground, []) === revision, 'Portal occupancy superseded')
          },
          apply() {},
          rollback() {},
        })
        return result
      },
      isDead: creature => {
        live()
        const life = captureAuthorityResourceCollisionLife(o.resources, draft, creature as AuthorityEntity)
        try {
          reviewAuthorityResourceCollisionLife(life.proof, o.resources, draft)
          return Number(life.dead)
        } finally {
          discardAuthorityResourceCollisionLife(life.proof, o.resources)
        }
      },
    }),
    host: OriginalAttackGoalHost = {
      targetValid: missing('targetValid'),
      continuation: missing('continuation'),
      needsGetUp: missing('needsGetUp'),
      concealed: missing('concealed'),
      inAttackRange: missing('inAttackRange'),
      nearTarget: missing('nearTarget'),
      atTargetLocation: missing('atTargetLocation'),
      pathPause: missing('pathPause'),
      readPathFlags: missing('readPathFlags'),
      planLocation: missing('planLocation'),
      selectPathTurn: missing('selectPathTurn'),
      turnUpdate: missing('turnUpdate'),
      cleanupTurn: missing('cleanupTurn'),
      updateLocationPath: missing('updateLocationPath'),
      planApproach: missing('planApproach'),
      approachSound: missing('approachSound'),
      usesRangedWeapon: missing('usesRangedWeapon'),
      updateApproachTarget: missing('updateApproachTarget'),
      updateMoveTarget: missing('updateMoveTarget'),
      nextTileInterrupt: missing('nextTileInterrupt'),
      moveUpdate: missing('moveUpdate'),
      sceneryContext: missing('sceneryContext'),
      classifyBlocker: missing('classifyBlocker'),
      blockerInteractable: missing('blockerInteractable'),
      moveBegin: missing('moveBegin'),
      debitMotion: missing('debitMotion'),
      interactionAllowed: missing('interactionAllowed'),
      cleanupMotion: missing('cleanupMotion'),
      legacyNetworkFlags: missing('legacyNetworkFlags'),
      randomDelayMs: missing('randomDelayMs'),
      updateAttack: missing('updateAttack'),
      faceTarget: missing('faceTarget'),
      selectAttack: missing('selectAttack'),
      beginAttack: missing('beginAttack'),
      release: missing('release'),
      rangedTail: missing('rangedTail'),
      standing: missing('standing'),
      finish: missing('finish'),
      repeatAttack: missing('repeatAttack'),
      cleanupRoot: missing('cleanupRoot'),
      guard: <T>(body: () => T) => draft.guard(body),
      validateActor: (id: string) => {
        check(id === p.source.id, 'actual Portal actor required')
        live()
      },
      validate: (_c: OriginalAttackGoalContext) => live(),
      recover: (c: OriginalAttackGoalContext) => {
        live()
        check(
          animationApply(animationReferenceResolve, o.references, [c.frame.self])?.entity === p.source.entity,
          'Portal self Reference changed',
        )
        for (const h of [c.frame.target, c.frame.block, c.frame.scratch, c.frame.parent])
          if (h && (h.low || h.high))
            check(animationApply(animationReferenceResolve, o.references, [h]), 'Portal operand Reference changed')
        return 1
      },
      beginPortalOpening: (c: OriginalAttackGoalContext) => beginOriginalPortalOpening(frameHost(c)),
      updatePortalOpening: (c: OriginalAttackGoalContext) => updateOriginalPortalOpening(frameHost(c)),
      cleanupPortalOpening: (c: OriginalAttackGoalContext) => cleanupOriginalPortalOpening(frameHost(c)),
      beginPortalClosing: (c: OriginalAttackGoalContext) => beginOriginalPortalClosing(frameHost(c)),
      updatePortalClosing: (c: OriginalAttackGoalContext) => updateOriginalPortalClosing(frameHost(c)),
      cleanupPortalClosing: (c: OriginalAttackGoalContext) => cleanupOriginalPortalClosing(frameHost(c)),
      shouldPortalAutoClose: (c: OriginalAttackGoalContext) => shouldOriginalPortalAutoClose(frameHost(c)),
      canPortalAutoClose: (c: OriginalAttackGoalContext) => canOriginalPortalAutoClose(frameHost(c)),
      resetPathOnPop: (_c: OriginalAttackGoalContext, control: number) => {
        const scratch = w.plan.readScratch(common.key),
          path = { ...scratch.path }
        if ((control & 0x01000000) === 0) path.maximumSteps = 0
        if (control & 0x02000000) path.flags = 1
        w.plan.stagePortalScratch(common.key, { ...scratch, path })
      },
      resetPathOnTerminate: () => {
        const scratch = w.plan.readScratch(common.key)
        w.plan.stagePortalScratch(common.key, {
          ...scratch,
          path: { ...scratch.path, ownerDepth: -1, flags: scratch.path.flags | 1 },
        })
      },
      goalAdded: () => {
        activeGoals++
      },
      goalRemoved: () => {
        check(activeGoals > 0, 'Portal goal contribution underflow')
        activeGoals--
      },
      rawInterruptMode: () => _self._p_attackProcessingGate.value,
      cancelAnimationEvents: () => {
        w.plan.cancelEvents(common.key)
      },
      freeSlot: () => {
        check(activeGoals === 0, 'Portal goal contribution was not retired')
      },
      afterInterrupt: () =>
        continueOriginalActorAfterInterrupt({
          guard: body => draft.guard(body),
          sourceId: () => p.source.id,
          objectType: () => 1,
          localTurnActorEnabled: missing('Critter local turn'),
          combatMode: missing('Critter combat mode'),
          critterFlags2: missing('Critter flags'),
          startFidget: missing('Critter idle'),
        }),
      budgetInterrupt: missing('budget interrupt'),
    }
  // The numeric Portal tables never call attack/movement ports. Keeping
  // missing ports absent makes an unexpected table route fail explicitly.
  const process = state.process,
    result = stepOriginalAttackGoalRun(
      state,
      process?.animationMs ?? w.plan.view().clockNative,
      process?.scheduleBase ?? 'current',
      host,
    )
  const scratch = w.plan.readScratch(common.key)
  if (scratch.frameIntervalMs !== result.state.frameIntervalMs)
    w.plan.stagePortalScratch(common.key, { ...scratch, frameIntervalMs: result.state.frameIntervalMs })
  if (result.status === 'scheduled') {
    w.plan.schedule(common.key, result.state.dueNative)
    w.plan.finishEvent(common.key)
  } else if (result.status === 'ended') {
    w.plan.finishEvent(common.key)
    w.plan.release(common.key)
  }
  const cells: NativePortalCell[] = []
  for (const cell of after.cells)
    if (cell !== payload) npcAppend(cells, cell)
    else if (result.status !== 'ended')
      npcAppend(cells, animationFreeze({ ...cell, state: result.state, activeGoals }))
  after = animationFreeze({ ...after, cells: animationFreeze(cells) })
  _self._p_reviewPortal(after)
  w.portalsAfter = animationFreeze(w.portalsAfter.map(row => (row === p ? after : row)))
  closed = true
  return animationFreeze({ status: result.status, operation: result.operation })
}

export function _m_pcCorpseCleanup(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalPcCorpse,
  operation: PcCorpseOperation,
  draft: ScriptTransactionDraft,
): number | void {
  const services = readAuthorityPcCorpseOperation(owner, _self, draft, operation),
    { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    (pair?.native ?? null) === services.native &&
      o.player === services.player &&
      o.resources === services.resources &&
      o.scripts === services.scripts &&
      o.references === services.references,
    'actual PC corpse Source tuple required',
  )
  check(
    _self._p_attackRangedEnvironment.multiplayerFlags === 0 &&
      _self._p_attackProcessingGate.value === 0 &&
      o.realtime === true &&
      !_self._p_attackActionAccounting.active &&
      !_self._p_impactPcPolicy.localTurnActorEnabled,
    'actual offline realtime corpse profile required',
  )
  const state = readAuthorityResourceOriginalPcDeath(o.resources, o.player, draft)
  check(state.outcome === 'completed', 'actual completed PC death required')
  if (operation === 'admission') {
    readAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
    owned.pool.reservePcCorpseClock(owner, _self, draft)
    return
  }
  if (operation === 'remove')
    return removeOriginalCritter(
      {
        guard: fn => draft.guard(fn),
        objectType: id => {
          check(id === o.player.sourcePath && o.player.base.type === 'Pc', 'actual PC removal TYPE required')
          return 15
        },
        removeNetworkPlayer: id => {
          check(
            id === o.player.sourcePath && _self._p_attackRangedEnvironment.multiplayerFlags === 0,
            'PC removal requires its offline4BA1E0 owner',
          )
          return 1
        },
        resumeWaitingFollower: () => {
          throw Error('PC removal cannot resume an NPC follower')
        },
        removeFollower: () => {
          throw Error('PC removal cannot detach an NPC follower')
        },
      },
      o.player.sourcePath,
    )
  if (operation === 'ai') {
    check(o.player.base.type === 'Pc' && pair?.actor !== o.player, 'PC cannot own native NPC type10 events')
    return
  }
  if (operation === 'animations') {
    const w = _self._p_animationDraft(draft)
    check(
      w.plan.cells(o.player.sourcePath).length === 0 &&
        w.deathsAfter.every(f => f.actorId === o.player.sourcePath && !f.state.active && !f.state.process),
      'corpse cancellation requires completed original PC animation slots',
    )
    return 1
  }
  if (operation === 'spells') {
    check(
      _self._p_casting && (_self.sourceActorWords(o.resources, o.player, draft).spellFlags & 0x4000) === 0,
      'actual unsummoned corpse spell owner required',
    )
    assertAuthoritySourceDeathSpellCleanupExcluded(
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
      o.player,
      draft,
    )
    assertAuthoritySourceActorNoActiveEffects(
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
      o.player,
    )
    return
  }
  if (operation === 'notice') {
    const callback = Object.getOwnPropertyDescriptor(o, 'objectDestroyed')
    if (!callback) return
    check(
      Object.hasOwn(callback, 'value') &&
        typeof callback.value === 'function' &&
        !types.isProxy(callback.value) &&
        !types.isAsyncFunction(callback.value),
      'synchronous game-module destruction callback required',
    )
    const pose = draft.stationaryObjectPose(o.player.id),
      value = animationApply(callback.value, undefined, [
        o.player.sourcePath,
        { location: pose.location, offset: [o.player.base.offset?.x ?? 0, o.player.base.offset?.y ?? 0] },
        draft,
      ])
    if (types.isPromise(value)) void Promise.prototype.then.call(value, undefined, () => {})
    check(value === undefined, 'void game-module destruction callback required')
    return
  }
  check(false, 'presentation cleanup has its separate light owner')
}

export function _m_assertPcCorpseAidRegistration(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalPcCorpse,
  aid: AuthorityOriginalCurrentAid,
  generation: AuthorityOriginalSourceRestoreGeneration,
  draft: ScriptTransactionDraft,
): void {
  const { options: o, owned } = _self._p_scope()
  check(
    owned.aid === aid && owner === _self.pcCorpseOwner() && owner.frame(draft),
    'actual corpse AID registration required',
  )
  const r = readAuthorityOriginalSourceRestore(
    generation,
    {
      manager: o.manager,
      map: o.map,
      player: o.player,
      target: o.target,
      resources: o.resources,
      scripts: o.scripts,
    },
    'before',
  )
  check(
    r.mode === 'registration' && r.beforeResourceEpoch === r.resourceEpoch,
    'same-epoch corpse AID registration required',
  )
}

export function _m_bindNpcDestruction(_self: AuthorityOriginalSpellWorld, 
  server: import('../AuthorityServer').AuthorityServer,
  owner: AuthorityOriginalNpcDestruction,
  actors: readonly NpcDestructionActor[],
): void {
  check(!_self._p_npcDestructionOwner, 'NPC lifetime World is already bound')
  _self.assertNpcDestructionRoster(server, actors)
  const actual = (
    require('../AuthorityServer') as typeof import('../AuthorityServer')
  ).readAuthorityNpcDestructionServices(server, owner)
  check(actual.world === _self && actual.actors === actors, 'actual NPC lifetime World association required')
  _self._p_npcDestructionOwner = new WeakRef(owner)
  const input = require('../AuthorityOriginalNpcMotionInputs') as typeof import('../AuthorityOriginalNpcMotionInputs')
  for (const row of actors)
    if (row.kind === 'motion') input.bindAuthorityNpcDestructionInputs(row.inputs, owner, _self, row.actor)
}

export function _m_npcDestructionRoster(_self: AuthorityOriginalSpellWorld, server: import('../AuthorityServer').AuthorityServer): readonly NpcDestructionActor[] {
  const { options: o } = _self._p_scope()
  check(
    ((_self._p_actorAnimationServer?.deref() === server && _self._p_actorAnimationServerRead) ||
      (_self._p_sourceAttack && npcCaptureLive(_self._p_sourceAttack.server) === server)) &&
      _self._p_actorAnimation &&
      o.realtime === true,
    'actual Source Actor or Native factory required',
  )
  const actors: NpcDestructionActor[] = []
  for (const row of _self._p_actorRotationEnrollments.values()) {
    check(
      row.actor !== o.player &&
        row.actor.map === o.map &&
        row.actor.base.type === 'Npc' &&
        o.manager.entities.get(row.actor.id) === (row.actor as unknown as Entity),
      'actual Source NPC enrollment required',
    )
    if (row.kind === 'follower' || row.kind === 'source-defender') continue // A word provider grants no destruction/lifetime role.
    if (row.kind === 'motion')
      actors.push(Object.freeze({ kind: row.kind, actor: row.actor, inputs: row.inputs, content: row.content }))
    else {
      const pair = _self._p_sourceAttack
      check(
        pair && pair.inputs === row.inputs && row.actor === o.target,
        'actual Native NPC lifetime enrollment required',
      )
      actors.push(
        Object.freeze({
          kind: row.kind,
          actor: row.actor,
          inputs: row.inputs,
          content: row.content,
          metadata: row.metadata,
          native: pair.native,
        }),
      )
    }
  }
  check(actors.length <= 128, 'bounded Source NPC lifetime roster required')
  return Object.freeze(actors)
}

export function _m_assertNpcDestructionRoster(_self: AuthorityOriginalSpellWorld, 
  server: import('../AuthorityServer').AuthorityServer,
  actors: readonly NpcDestructionActor[],
): void {
  const actual = _self.npcDestructionRoster(server)
  check(actual.length === actors.length, 'Source NPC lifetime roster changed')
  for (let i = 0; i < actual.length; i++) {
    const a = actual[i]!,
      b = actors[i]!
    check(
      a.kind === b.kind &&
        a.actor === b.actor &&
        a.inputs === b.inputs &&
        a.content === b.content &&
        (a.kind !== 'native-impact' ||
          (b.kind === 'native-impact' && a.metadata === b.metadata && a.native === b.native)),
      'Source NPC lifetime membership changed',
    )
  }
}

export function _m_npcDestructionCleanup(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalNpcDestruction,
  operation: NpcDestructionOperation,
  draft: ScriptTransactionDraft,
  pc?: string,
): number | string | null | void {
  const s = readAuthorityNpcDestructionOperation(owner, _self, draft, operation),
    { options: o, owned } = _self._p_scope(),
    actor = s.actor
  check(
    s.manager === o.manager &&
      s.map === o.map &&
      s.player === o.player &&
      s.scripts === o.scripts &&
      s.resources === o.resources &&
      s.references === o.references &&
      s.pool === owned.pool &&
      s.lights === o.overlayLights,
    'actual direct NPC destruction World tuple required',
  )
  check(
    _self._p_attackRangedEnvironment.multiplayerFlags === 0 &&
      _self._p_attackProcessingGate.value === 0 &&
      o.realtime === true &&
      !_self._p_attackActionAccounting.active &&
      !_self._p_impactPcPolicy.localTurnActorEnabled,
    'actual offline realtime direct destruction policy required',
  )
  const same = (id: string) => check(id === actor.sourcePath, 'actual direct destruction NPC required'),
    missing =
      (name: string) =>
      (..._args: unknown[]): never => {
        throw Object.assign(new Error('Original NPC destruction: ' + name + ' requires its defining owner'), {
          code: 'UNSUPPORTED_ORIGINAL_NPC_DESTRUCTION',
        })
      }
  if (operation === 'admission') {
    readAuthorityOriginalCurrentAid(owned.aid, actor, draft)
    owned.pool.reserveNpcDestructionClock(owner, _self, draft)
    return
  }
  if (operation === 'seal-party') {
    _self._p_npcDestructionPartySeals.get(draft)?.get(actor.sourcePath)?.()
    return
  }
  if (operation === 'remove') {
    const social = o.social,
      bindings = { map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine }
    let seals = _self._p_npcDestructionPartySeals.get(draft)
    if (!seals) {
      seals = new Map()
      _self._p_npcDestructionPartySeals.set(draft, seals)
    }
    check(!seals.has(actor.sourcePath), 'one actual NPC removal view required')
    let cap = captureOriginalSocialCombatLinks(social, bindings, draft, actor.sourcePath),
      open = true,
      sealed = false
    const close = () => {
        if (open) {
          open = false
          disposeOriginalSocialPlanningLeader(social, cap)
          seals!.delete(actor.sourcePath)
          if (seals!.size === 0) _self._p_npcDestructionPartySeals.delete(draft)
        }
      },
      read = () => {
        check(open, 'direct NPC party view expired')
        return readOriginalSocialCombatLinks(social, cap, draft)
      }
    try {
      const before = read()
      seals.set(actor.sourcePath, () => {
        check(open && !sealed, 'actual unsealed NPC party view required')
        const next = captureOriginalSocialCombatLinks(social, bindings, draft, actor.sourcePath)
        try {
          check(
            JSON.stringify(readOriginalSocialCombatLinks(social, next, draft)) === JSON.stringify(before),
            'NPC party links changed',
          )
          disposeOriginalSocialPlanningLeader(social, cap)
          cap = next
          sealed = true
        } catch (error) {
          disposeOriginalSocialPlanningLeader(social, next)
          throw error
        }
      })
      draft.enlist({
        preflightApply: () => {
          check(sealed, 'seal direct NPC removal view before finalization')
          check(JSON.stringify(read()) === JSON.stringify(before), 'NPC party links changed')
        },
        apply() {},
        rollback: close,
        publish: close,
        discard: close,
      })
      return removeOriginalCritter(
        {
          guard: fn => draft.guard(fn),
          objectType: id => {
            same(id)
            return 16
          },
          removeNetworkPlayer: missing('PC network removal'),
          resumeWaitingFollower: (id, mode) => {
            same(id)
            resumeOriginalWaitingFollower(
              {
                guard: fn => draft.guard(fn),
                objectType: () => 16,
                multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
                leader: () => read().leaderId,
                npcFlags: () => readOriginalSocialCombatNpcFlags(social, cap, draft).npcFlags,
                recruitmentReason: missing('waiting follower recruitment'),
                setNpcFlags: missing('waiting follower flags'),
                setLeader: missing('waiting follower leader'),
                cancelWaitingEvents: missing('waiting follower event17 cancellation'),
                recruitFollower: missing('waiting follower rejoin'),
              },
              id,
              mode,
            )
          },
          removeFollower: id => {
            same(id)
            removeOriginalFollower(
              {
                guard: fn => draft.guard(fn),
                leader: () => read().leaderId,
                beforeFollowerRemoval: missing('follower removal459EA0'),
                followerCount: missing('follower count'),
                followerAt: missing('follower index'),
                setFollower: missing('follower array write'),
                removeFollowerEntry: missing('follower array removal'),
                setLeader: missing('follower leader'),
                interruptAnimation: missing('follower animation interrupt'),
                refreshAnimation: missing('follower animation refresh'),
                npcFlags: missing('follower flags'),
                setNpcFlags: missing('follower flags write'),
                finishPartyChange: missing('follower party notice'),
                isConcealed: missing('follower concealment'),
                setConcealed: missing('follower unconceal'),
              },
              id,
            )
          },
        },
        actor.sourcePath,
      )
    } catch (error) {
      close()
      throw error
    }
  }
  if (operation === 'ai') {
    const server =
      _self._p_actorAnimationServer?.deref() ?? (_self._p_sourceAttack ? npcCaptureLive(_self._p_sourceAttack.server) : null)
    check(server, 'actual Source Actor/Native Server required')
    ;(require('../AuthorityServer') as typeof import('../AuthorityServer')).assertAuthorityNpcDestructionAiEventsAbsent(
      server,
      _self,
      owner,
      draft,
    )
    return
  }
  if (operation === 'reaction-pc') return readOriginalSocialCurrentInterlocutor(o.social, actor.sourcePath, draft)
  if (operation === 'reaction-notice') {
    check(
      pc !== undefined && pc === readOriginalSocialCurrentInterlocutor(o.social, actor.sourcePath, draft),
      'actual NPC reaction slot0 required',
    )
    const callback = Object.getOwnPropertyDescriptor(o, 'reactionPcDestroyed')
    if (!callback) return
    check(
      Object.hasOwn(callback, 'value') &&
        typeof callback.value === 'function' &&
        !types.isProxy(callback.value) &&
        !types.isAsyncFunction(callback.value),
      'synchronous reaction-PC destruction callback required',
    )
    const value = animationApply(callback.value, undefined, [pc, 0, draft])
    if (types.isPromise(value)) void Promise.prototype.then.call(value, undefined, () => {})
    check(value === undefined, 'void reaction-PC callback required')
    return
  }
  if (operation === 'animations') return _self.cancelActorAnimations(actor.sourcePath, draft)
  if (operation === 'spells') {
    check(_self._p_casting && _self._p_actorAnimation, 'actual NPC casting and Actor owners required')
    const facts = _self.reviewActorAnimationActor(_self._p_actorAnimation, actor.sourcePath, draft)
    check(facts.facts.spellFlags === 0, 'direct NPC spell cleanup requires its actual unsummoned Source')
    assertAuthoritySourceDeathSpellCleanupExcluded(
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
      actor,
      draft,
    )
    assertAuthoritySourceActorNoActiveEffects(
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
      actor,
    )
    return
  }
  if (operation === 'notice') {
    const callback = Object.getOwnPropertyDescriptor(o, 'objectDestroyed')
    if (!callback) return
    check(
      Object.hasOwn(callback, 'value') &&
        typeof callback.value === 'function' &&
        !types.isProxy(callback.value) &&
        !types.isAsyncFunction(callback.value),
      'synchronous game-module destruction callback required',
    )
    const pose = draft.stationaryObjectPose(actor.sourcePath),
      value = animationApply(callback.value, undefined, [
        actor.sourcePath,
        { location: pose.location, offset: [actor.base.offset?.x ?? 0, actor.base.offset?.y ?? 0] },
        draft,
      ])
    if (types.isPromise(value)) void Promise.prototype.then.call(value, undefined, () => {})
    check(value === undefined, 'void destruction notice required')
    return
  }
  if (operation === 'presentation') {
    s.lights.stageNpcDestruction(owner, _self, draft)
    return
  }
  check(false, 'unknown direct NPC destruction operation')
}

export function _m_npcCorpseCleanup(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalNpcCorpse,
  operation: NpcCorpseOperation,
  draft: ScriptTransactionDraft,
  pc?: string,
): number | string | null | void {
  const s = readAuthorityNpcCorpseOperation(owner, _self, draft, operation),
    { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    actor = s.actor,
    death = _self._p_npcDeath
  check(
    pair &&
      pair.native === s.native &&
      o.target === actor &&
      o.resources === s.resources &&
      o.scripts === s.scripts &&
      o.references === s.references,
    'actual NPC corpse Source tuple required',
  )
  check(
    _self._p_attackRangedEnvironment.multiplayerFlags === 0 &&
      _self._p_attackProcessingGate.value === 0 &&
      o.realtime === true &&
      !_self._p_attackActionAccounting.active &&
      !_self._p_impactPcPolicy.localTurnActorEnabled,
    'actual offline realtime NPC corpse profile required',
  )
  const resource = readAuthorityResourceOriginalNpcDeath(o.resources, actor, draft)
  check(
    death &&
      resource?.result === death.result &&
      death.result.outcome === 'completed' &&
      death.corpseApplied &&
      death.goal &&
      !death.goal.state.active &&
      !death.goal.state.process,
    'actual completed NPC corpse death required',
  )
  const same = (id: string) => check(id === actor.sourcePath, 'actual NPC corpse operand required'),
    missing =
      (name: string) =>
      (..._args: unknown[]): never => {
        throw Object.assign(new Error('Original NPC corpse: ' + name + ' requires its defining owner'), {
          code: 'UNSUPPORTED_ORIGINAL_NPC_CORPSE',
        })
      }
  if (operation === 'admission') {
    readAuthorityOriginalCurrentAid(owned.aid, actor, draft)
    owned.pool.reserveNpcCorpseClock(owner, _self, draft)
    return
  }
  if (operation === 'seal-party') {
    _self._p_npcCorpsePartySeals.get(draft)?.()
    return
  }
  if (operation === 'remove') {
    const social = o.social,
      bindings = { map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine }
    check(!_self._p_npcCorpsePartySeals.has(draft), 'one actual NPC corpse party read required')
    let cap = captureOriginalSocialCombatLinks(social, bindings, draft, actor.sourcePath),
      open = true,
      sealed = false
    const close = () => {
        if (open) {
          open = false
          disposeOriginalSocialPlanningLeader(social, cap)
          _self._p_npcCorpsePartySeals.delete(draft)
        }
      },
      read = () => {
        check(open, 'NPC corpse party view expired')
        return readOriginalSocialCombatLinks(social, cap, draft)
      }
    try {
      const before = read()
      // The later, ordered reaction-PC lookup legitimately enrolls Social
      // and flags. Recapture after that work instead of retaining an obsolete
      // candidate prefix or weakening the existing Social capsule checks.
      _self._p_npcCorpsePartySeals.set(draft, () => {
        check(open && !sealed, 'actual unsealed NPC corpse party read required')
        const next = captureOriginalSocialCombatLinks(social, bindings, draft, actor.sourcePath)
        try {
          check(
            JSON.stringify(readOriginalSocialCombatLinks(social, next, draft)) === JSON.stringify(before),
            'NPC corpse party links changed',
          )
          disposeOriginalSocialPlanningLeader(social, cap)
          cap = next
          sealed = true
        } catch (error) {
          disposeOriginalSocialPlanningLeader(social, next)
          throw error
        }
      })
      draft.enlist({
        preflightApply: () => {
          check(sealed, 'seal NPC corpse party reads before finalization')
          check(JSON.stringify(read()) === JSON.stringify(before), 'NPC corpse party links changed')
        },
        apply() {},
        rollback: close,
        publish: close,
        discard: close,
      })
      return removeOriginalCritter(
        {
          guard: fn => draft.guard(fn),
          objectType: id => {
            same(id)
            check(actor.base.type === 'Npc', 'actual NPC corpse TYPE required')
            return 16
          },
          removeNetworkPlayer: missing('unreached PC network removal'),
          resumeWaitingFollower: (id, mode) => {
            same(id)
            resumeOriginalWaitingFollower(
              {
                guard: fn => draft.guard(fn),
                objectType: () => 16,
                multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
                leader: () => read().leaderId,
                npcFlags: () => readOriginalSocialCombatNpcFlags(social, cap, draft).npcFlags,
                recruitmentReason: missing('waiting follower recruitment'),
                setNpcFlags: missing('waiting follower flag write'),
                setLeader: missing('waiting follower leader write'),
                cancelWaitingEvents: missing('waiting follower event17 cancellation'),
                recruitFollower: missing('waiting follower rejoin'),
              },
              id,
              mode,
            )
          },
          removeFollower: id => {
            same(id)
            removeOriginalFollower(
              {
                guard: fn => draft.guard(fn),
                leader: () => read().leaderId,
                beforeFollowerRemoval: missing('follower removal459EA0'),
                followerCount: missing('follower count'),
                followerAt: missing('follower index'),
                setFollower: missing('follower array write'),
                removeFollowerEntry: missing('follower array removal'),
                setLeader: missing('follower leader write'),
                interruptAnimation: missing('follower animation interrupt'),
                refreshAnimation: missing('follower animation refresh'),
                npcFlags: missing('follower flags'),
                setNpcFlags: missing('follower flag write'),
                finishPartyChange: missing('follower party notification'),
                isConcealed: missing('follower concealment'),
                setConcealed: missing('follower unconceal'),
              },
              id,
            )
          },
        },
        actor.sourcePath,
      )
    } catch (error) {
      close()
      throw error
    }
  }
  if (operation === 'ai') {
    const server = npcCaptureLive(pair.server)
    check(server, 'actual NPC corpse Server required')
    ;(require('../AuthorityServer') as typeof import('../AuthorityServer')).assertAuthorityNpcCorpseAiEventsAbsent(
      server,
      _self,
      owner,
      draft,
    )
    return
  }
  if (operation === 'reaction-pc') return readOriginalSocialCurrentInterlocutor(o.social, actor.sourcePath, draft)
  if (operation === 'reaction-notice') {
    check(
      pc !== undefined && pc === readOriginalSocialCurrentInterlocutor(o.social, actor.sourcePath, draft),
      'actual NPC reaction slot0 required',
    )
    const callback = Object.getOwnPropertyDescriptor(o, 'reactionPcDestroyed')
    if (!callback) return
    check(
      Object.hasOwn(callback, 'value') &&
        typeof callback.value === 'function' &&
        !types.isProxy(callback.value) &&
        !types.isAsyncFunction(callback.value),
      'synchronous reaction-PC destruction callback required',
    )
    const value = animationApply(callback.value, undefined, [pc, 0, draft])
    if (types.isPromise(value)) void Promise.prototype.then.call(value, undefined, () => {})
    check(value === undefined, 'void reaction-PC destruction callback required')
    return
  }
  if (operation === 'animations') {
    const w = _self._p_animationDraft(draft)
    check(
      w.plan.cells(actor.sourcePath).length === 0 &&
        w.npcDeathAfter?.goal === death.goal &&
        !death.goal.state.active &&
        !death.goal.state.process,
      'NPC corpse cancellation requires completed original animation slots',
    )
    return 1
  }
  if (operation === 'spells') {
    check(
      _self._p_casting && (_self.sourceActorWords(o.resources, actor, draft).spellFlags & 0x4000) === 0,
      'actual unsummoned NPC corpse spell owner required',
    )
    assertAuthoritySourceDeathSpellCleanupExcluded(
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
      actor,
      draft,
    )
    assertAuthoritySourceActorNoActiveEffects(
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
      actor,
    )
    return
  }
  if (operation === 'notice') {
    const callback = Object.getOwnPropertyDescriptor(o, 'objectDestroyed')
    if (!callback) return
    check(
      Object.hasOwn(callback, 'value') &&
        typeof callback.value === 'function' &&
        !types.isProxy(callback.value) &&
        !types.isAsyncFunction(callback.value),
      'synchronous game-module destruction callback required',
    )
    const pose = draft.stationaryObjectPose(actor.sourcePath),
      value = animationApply(callback.value, undefined, [
        actor.sourcePath,
        { location: pose.location, offset: [actor.base.offset?.x ?? 0, actor.base.offset?.y ?? 0] },
        draft,
      ])
    if (types.isPromise(value)) void Promise.prototype.then.call(value, undefined, () => {})
    check(value === undefined, 'void game-module destruction callback required')
    return
  }
  check(false, 'NPC presentation cleanup has its separate light owner')
}

export function _m_assertNpcCorpseAidRegistration(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalNpcCorpse,
  aid: AuthorityOriginalCurrentAid,
  generation: AuthorityOriginalSourceRestoreGeneration,
  draft: ScriptTransactionDraft,
): void {
  const { options: o, owned } = _self._p_scope()
  check(
    owned.aid === aid && owner === _self.npcCorpseOwner() && owner.frame(draft),
    'actual NPC corpse AID registration required',
  )
  const r = readAuthorityOriginalSourceRestore(
    generation,
    {
      manager: o.manager,
      map: o.map,
      player: o.player,
      target: o.target,
      resources: o.resources,
      scripts: o.scripts,
    },
    'before',
  )
  check(
    r.mode === 'registration' && r.beforeResourceEpoch === r.resourceEpoch,
    'same-epoch NPC corpse AID registration required',
  )
}
