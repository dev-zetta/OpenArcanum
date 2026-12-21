import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readAuthorityOriginalPcCombatExitAidWork,
} from '../AuthorityOriginalCurrentAid'
import type {
  OriginalRetreatPathRequest,
} from '../OriginalRetreatPath'
import type AuthorityProjectileBirths from '../AuthorityProjectileBirths'
import {
  notifyOriginalCombatImpact,
  type OriginalImpactNotificationHost,
} from '../../combat/OriginalImpactNotification'
import {
  prepareOriginalImpactDamage,
  type OriginalDamagePreparationHost,
  type OriginalDamagePreparation,
} from '../../combat/OriginalDamagePreparation'
import {
  type AuthorityNativeNpcDamageApplication,
  type default as AuthorityNativeNpcDamage,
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
import type AuthorityScripts from '../AuthorityScripts'
import {
  readOriginalCombatMode,
} from '../../combat/OriginalCombatMode'
import {
  originalCritterIsDead,
  originalCritterIsSleeping,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  captureOriginalSocialCombatLinks,
  readOriginalSocialCombatLinks,
  readOriginalSocialCombatNpcFlags,
  disposeOriginalSocialPlanningLeader,
  type OriginalSocialPlanningLeader,
} from '../OriginalConversationState'
import type {
  OriginalCombatContext,
} from '../../combat/OriginalCombatContext'
import {
  withAuthorityOriginalSourceAttackActiveInputs,
  type AuthorityOriginalSourceAttackWornSlot,
} from '../AuthorityOriginalSourceAttackInputs'
import {
  originalWeaponRange,
} from '../../combat/OriginalWeaponRange'
import {
  stageAuthorityProjectileArt,
  type AuthorityPendingProjectilePresentation,
} from '../AuthorityObjectLights'
import {
  ORIGINAL_PROJECTILE_SERVER_NUMERICS,
} from '../../combat/OriginalProjectileTrajectory'
import {
  originalItemAdjustedMagicValue,
} from '../../combat/OriginalArmorClass'
import type AuthoritySourcePcScriptDamage from '../AuthoritySourcePcScriptDamage'
import {
  originalCurrentAidAnimation,
} from '../../../shared/entity/OriginalCurrentAid'
import type {
  AuthorityOriginalNpcPlanningReservation,
} from '../AuthorityOriginalNpcPlanningImage'
import type {
  OriginalGreedyPathRequest,
} from '../OriginalGreedyPath'
import type {
  AuthorityOriginalAttackPlanningCapture,
} from '../AuthorityOriginalAttackNative'
import {
  readAuthorityOriginalAttackNativeFramePresentationClaim,
  readAuthorityOriginalAttackNativeCrossingClaim,
} from '../AuthorityOriginalAttackNative'
import {
  readAuthorityOriginalNativeReleaseNotification,
} from '../AuthorityOriginalAttackNative'
import {
  readAuthorityOriginalNativeMeleeOperation,
  resolveAuthorityOriginalNativeMeleeCritical,
  readAuthorityOriginalNativeMeleeField,
} from '../AuthorityOriginalAttackNative'
import {
  applyAuthorityNativeSelfMeleeDamage,
} from '../AuthorityNativeRunningFatigue'
import {
  applyAuthoritySourcePcMeleeDamage,
} from '../AuthoritySourcePcScriptDamage'
import {
  originalUnarmedMaterialInjury,
  originalWeaponMaterialInjury,
} from '../../combat/OriginalWeaponDamage'
import {
  invokeAuthorityNativeMeleeEvent,
  invokeAuthorityNativeMeleeTakingDamage,
} from '../AuthorityScripts'
import {
  readOriginalNpcBodyPose,
} from '../../../shared/render/OriginalNpcBodyPose'
import {
  readBoundOriginalSourceAttackMotionClip,
} from '../OriginalSourceAttackMotionContent'
import {
  readOriginalSourcePose,
} from '../../../shared/render/OriginalSourcePose'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import AuthorityObjectLights, {
  type AuthorityObjectLightPrefixCursor,
} from '../AuthorityObjectLights'
import AuthoritySourceGroundOrder, {
  type PreparedSourceGroundOrder,
} from '../AuthoritySourceGroundOrder'
import AuthoritySpatialJournal from '../AuthoritySpatialJournal'
import {
  preparePartyPlacement,
  readAuthorityPartyPlacementPhysical,
  type PreparedPartyPlacement,
} from '../AuthorityPartyPlacement'
import {
  copyAuthoritySpatialMove,
} from '../AuthoritySpatialOperations'
import type {
  AuthorityOriginalSourceAttackPoseProjection,
} from '../AuthorityOriginalSourceAttackInputs'
import type AuthorityOriginalSourceAttackInputs from '../AuthorityOriginalSourceAttackInputs'
import {
  readAuthorityOriginalAttackCallback,
  assertAuthorityOriginalAttackMutationCallback,
  type AuthorityOriginalAttackCallback,
} from '../AuthorityOriginalAttackPayload'
import AuthorityOriginalAttackNative, {
  bindAuthorityOriginalAttackRequestPlanningGroundRewind,
  readAuthorityOriginalAttackNativePlanningOrigin,
  readAuthorityOriginalAttackNativePlanningWorldServices,
  readAuthorityOriginalAttackNativePlanningWorldImage,
  readAuthorityOriginalAttackNativeActivePlanning,
  readAuthorityOriginalAttackNativeActorState,
  peekAuthorityOriginalAttackNativeActorState,
  readAuthorityOriginalAttackNativeRestorePhysicalPose,
  readAuthorityOriginalAttackNativeCurrentMutation,
  type AuthorityOriginalAttackNativeMutation,
} from '../AuthorityOriginalAttackNative'

import {
  assertAuthorityOriginalEditorBindings as assertEditor,
} from '../AuthorityEditorSpellAdmissionWorld'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import {
  readOriginalAnimationSchedulerView,
} from '../OriginalAnimationScheduler'
import AuthorityEditorSpellAdmissionWorld from '../AuthorityEditorSpellAdmissionWorld'
import type {
  PreparedAuthoritySpatialMoves,
} from '../AuthoritySpatialOperations'
import {
  prepareAuthorityWorldCommit,
} from '../AuthorityWorldCommit'
import {
  readAuthorityResourceSourceNpcResistanceSource,
  readAuthorityResourceSourceNpcConstitution,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
  Position,
  ItemEntity,
} from '../AuthorityTypes'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import {
  readAuthorityOriginalSourcePcCombatAidWork,
  peekAuthorityOriginalCurrentAid,
} from '../AuthorityOriginalCurrentAid'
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
  animationWeakDelete,
  animationWeakGet,
  animationWeakSet,
  budgetBegin,
  budgetCapture,
  budgetReplace,
  check,
  npcAppend,
  npcCaptureLive,
  type AnimationWork,
  type AttackPhysical,
  type DamageCell,
  type FidgetCell,
  type PcAttackPresentation,
} from './support'
import {
  attackNativeOwners,
  attackObjectColorRead,
  attackPerceptionTrace,
  attackPlacementRead,
  attackPositionInvalidate,
  attackPositionSynchronizedLights,
  attackPresentationGroundRead,
  attackPresentationInvalidate,
  attackPresentationLightCursor,
  attackPresentationLightFrame,
  attackPresentationLightOrderedMove,
  attackPresentationLightPrefix,
  attackPresentationPair,
  attackPresentationPoolFinalize,
  attackSearchHandle,
  attackSearchPolicy,
  attackSpatialPrepare,
  impactGroundQuery,
  impactGroundRevision,
  impactReferenceRevision,
  impactReferenceRow,
  nativeMeleeDamageOwners,
} from '../AuthorityOriginalSpellWorld'

export function _m_sourceAttackPoseProjection(_self: AuthorityOriginalSpellWorld, 
  inputs: AuthorityOriginalSourceAttackInputs,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalSourceAttackPoseProjection {
  const { options: o, owned } = _self._p_scope(),
    row = _self._p_sourceAttack
  check(row && row.inputs === inputs && row.actor === actor, 'actual paired Source pose role required')
  animationApply(attackPresentationPair, _self, [row.native, owned.aid, actor, o.references])
  const installed = peekAuthorityOriginalAttackNativeActorState(row.native, _self, actor),
    candidate =
      draft === undefined ? installed : peekAuthorityOriginalAttackNativeActorState(row.native, _self, actor, draft),
    w = _self._p_animationWork,
    p = w?.attackPhysical
  const restoredPhysical = readAuthorityOriginalAttackNativeRestorePhysicalPose(row.native, _self, actor)
  check(!restoredPhysical || !p, 'Native callback placement overlaps restore placement')
  let physical = restoredPhysical ?? installed
  if (p) {
    check(
      !p.retired && w && (installed === p.before || installed === p.after),
      'actual Native physical state prefix required',
    )
    const producer = animationApply(attackPlacementRead, undefined, [p.placement]) as ReturnType<
        typeof readAuthorityPartyPlacementPhysical
      >,
      selected = producer.rows[0]
    check(
      producer.rows.length === 1 &&
        selected &&
        selected.entity === actor &&
        selected.source === o.map &&
        selected.destination === o.map &&
        selected.origin[0] === p.before.location.high &&
        selected.origin[1] === p.before.location.low &&
        selected.position[0] === p.after.location.high &&
        selected.position[1] === p.after.location.low,
      'Source pose lost its exact actual placement producer',
    )
    physical = producer.phase === 'applied' ? p.after : p.before
  }
  check(
    _self._p_options === o && _self._p_owned === owned && _self._p_sourceAttack === row && _self._p_animationWork === w,
    'Native physical pose owner expired',
  )
  animationApply(attackPresentationPair, _self, [row.native, owned.aid, actor, o.references])
  return animationFreeze({
    location: candidate.location,
    physicalLocation: physical.location,
    physicalIdentity: physical,
  })
}

export function _m_peekSourceAttackPose(_self: AuthorityOriginalSpellWorld, 
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): ReturnType<typeof peekAuthorityOriginalAttackNativeActorState> | null {
  const { options: o, owned } = _self._p_scope(),
    row = _self._p_sourceAttack
  if (!row || row.actor !== actor) return null
  animationApply(attackPresentationPair, _self, [row.native, owned.aid, actor, o.references])
  const value = peekAuthorityOriginalAttackNativeActorState(row.native, _self, actor, draft)
  check(
    _self._p_options === o && _self._p_owned === owned && _self._p_sourceAttack === row,
    'Native presentation owner expired',
  )
  animationApply(attackPresentationPair, _self, [row.native, owned.aid, actor, o.references])
  return value
}

export function _m_stageAttackPresentation(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
  expected?: 'word' | 'offset' | 'location',
): void {
  const { options: o, owned } = _self._p_scope(),
    row = _self._p_sourceAttack
  check(row && row.native === native, 'actual Native presentation owner required')
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  draft.guard(() => {
    const w = _self._p_animationWork
    check(
      w && w.draft.deref() === draft && w.phase === 'preparing' && w.adapters.attack,
      'actual selected Attack Work required',
    )
    check(!w.attackStaging, 'Native presentation staging is nonreentrant')
    w.attackStaging = true
    try {
      const mutation = readAuthorityOriginalAttackNativeCurrentMutation(native, _self, token, draft),
        kind = mutation.field
      if (expected)
        check(
          expected === 'word'
            ? kind === 'currentAid'
            : expected === 'offset'
              ? kind === 'screenOffset'
              : kind === 'location',
          'presentation wrapper differs from actual Native writer',
        )
      const priorIntent = w.attackPresentation,
        prior = priorIntent?.steps,
        previous =
          prior?.[prior.length - 1]?.after ?? peekAuthorityOriginalAttackNativeActorState(native, _self, row.actor)
      check(
        previous === mutation.before &&
          peekAuthorityOriginalAttackNativeActorState(native, _self, row.actor, draft) === mutation.after,
        'Native transition does not continue the actual same-Work tape',
      )
      if (kind === 'currentAid') animationApply(attackPresentationInvalidate, o.overlayLights, [row.actor, draft])
      const poses = [...(priorIntent?.poses ?? [])]
      if (kind === 'screenOffset' || kind === 'location' || kind === 'locationPose')
        npcAppend(
          poses,
          animationFreeze({
            step: mutation,
            prefix: animationApply(attackPresentationLightCursor, o.overlayLights, [
              row.actor,
              draft,
            ]) as AuthorityObjectLightPrefixCursor,
          }),
        )
      assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
      const close = readAuthorityOriginalAttackNativeCurrentMutation(native, _self, token, draft)
      check(
        close.field === kind &&
          close.before === mutation.before &&
          close.after === mutation.after &&
          _self._p_options === o &&
          _self._p_owned === owned &&
          _self._p_sourceAttack === row &&
          _self._p_animationWork === w,
        'Native transition changed during staging',
      )
      const steps: AuthorityOriginalAttackNativeMutation[] = []
      if (prior) for (let i = 0; i < prior.length; i++) npcAppend(steps, prior[i]!)
      check(steps.length < 4096, 'bounded Native actor transition tape required')
      npcAppend(steps, animationFreeze(mutation))
      w.attackPresentation = animationFreeze({ steps: animationFreeze(steps), poses: animationFreeze(poses) })
    } finally {
      w.attackStaging = false
    }
  })
}

export function _m_stageAttackFrameInvalidation(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  const { options: o, owned } = _self._p_scope(),
    row = _self._p_sourceAttack,
    w = _self._p_animationWork
  check(
    row && row.native === native && w && w.draft.deref() === draft && w.phase === 'preparing' && w.adapters.attack,
    'actual Native frame World work required',
  )
  const state = readAuthorityOriginalAttackNativeFramePresentationClaim(native, _self, token, draft),
    steps = w.attackPresentation?.steps
  check(
    steps &&
      steps.length > 0 &&
      steps[steps.length - 1]!.after === state &&
      steps.some(s => s.field === 'rawCurrentAid'),
    'actual direct frame-write tape required',
  )
  animationApply(attackPresentationPair, _self, [native, owned.aid, row.actor, o.references])
  // Same canonical147 and single ordered light candidate as Source setters.
  // This reached frame has its own private Native claim; no overlay grant is
  // borrowed, and no direct immediate render-state write can escape rollback.
  animationApply(attackPresentationInvalidate, o.overlayLights, [row.actor, draft])
  check(
    readAuthorityOriginalAttackNativeFramePresentationClaim(native, _self, token, draft) === state &&
      _self._p_animationWork === w &&
      _self._p_sourceAttack === row,
    'Native frame invalidation changed during staging',
  )
}

export function _m_stageAttackCrossingRefresh(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
  phase: 'check' | 'refresh',
): void {
  const { options: o, owned } = _self._p_scope(),
    row = _self._p_sourceAttack,
    w = _self._p_animationWork
  check(
    row && row.native === native && w && w.draft.deref() === draft && w.phase === 'preparing' && w.adapters.attack,
    'actual Native crossing World work required',
  )
  const claim = readAuthorityOriginalAttackNativeCrossingClaim(native, _self, token, draft, phase),
    server = npcCaptureLive(row.server)
  check(server && npcCaptureLive(claim.services.server) === server, 'crossing needs its actual World Server')
  animationApply(attackPresentationPair, _self, [native, owned.aid, row.actor, o.references])
  // 40DA20 tests the actual numeric family, not local-PC identity. This
  // Native movement lane is NPC-only, so neither jump nor the PC-only
  // 4F2330 sector notification is reached, including a sector boundary.
  withAuthorityOriginalSourceAttackActiveInputs(row.inputs, _self, draft, scope =>
    check(
      scope.actor() === row.actor && scope.intField(row.actor, 0x14f) === 16,
      'actual Source NPC position-refresh family required',
    ),
  )
  if (phase === 'check')
    row.planning.crossing(server, claim.services.token, native, claim.capture, draft, phase, token)
  else {
    const steps = w.attackPresentation?.steps,
      last = steps?.[steps.length - 1],
      state = peekAuthorityOriginalAttackNativeActorState(native, _self, row.actor, draft)
    check(
      last &&
        last.field === 'locationPose' &&
        last.before === claim.before &&
        last.after === state &&
        state.location === claim.location &&
        state.screenOffset === claim.screenOffset,
      'position refresh requires exact atomic LOCATION/OFFSET tape',
    )
    row.planning.crossing(server, claim.services.token, native, claim.capture, draft, phase, token)
    if (
      claim.before.location.low >>> 6 !== claim.location.low >>> 6 ||
      claim.before.location.high >>> 6 !== claim.location.high >>> 6
    ) {
      // Tile Use precedes mode2's light call. The actual current prefix must
      // satisfy 4D9590's bit31 early return; a missing writer cannot be
      // hidden by post-frame light relocation or by empty retail slots.
      animationApply(attackPositionSynchronizedLights, o.overlayLights, [row.actor, draft])
    }
    // The admitted Source branch has no intervening terrain/header write.
    // Thus444270's entry147 & F9FFFFFF joins the frame's earlier147 mask in
    // one canonical participant; client pixel invalidation is per-client.
    animationApply(attackPositionInvalidate, o.overlayLights, [row.actor, draft])
  }
  check(
    readAuthorityOriginalAttackNativeCrossingClaim(native, _self, token, draft, phase) === claim &&
      _self._p_sourceAttack === row &&
      _self._p_animationWork === w,
    'Native crossing changed during position refresh',
  )
}

export function _m_sourceAttackPublicPose(_self: AuthorityOriginalSpellWorld) {
  const { options: o, owned } = _self._p_scope(),
    row = _self._p_sourceAttack
  if (!row) return null
  const { core } = _self._p_animationCommitted(),
    state = readAuthorityOriginalAttackNativeActorState(row.native, row.actor)
  animationApply(attackPresentationPair, _self, [row.native, owned.aid, row.actor, o.references])
  check(state.currentAid >>> 28 === 2, 'Native public pose requires actual Critter ART')
  const animation = (state.currentAid >>> 6) & 31,
    view = readOriginalAnimationSchedulerView(core),
    cell = view.cells.find(c => c.lane === 'attack' && c.subject === row.actor.sourcePath)
  if ((animation !== 0 && animation !== 1 && animation !== 6) || (state.currentAid & 15) !== 0) {
    const server = npcCaptureLive(row.server)
    check(server, 'actual Source Server expired')
    const content = row.readMotionContent(server, _self, row.actor)
    check(content, 'Native attack body requires its sealed motion content')
    const clip = readBoundOriginalSourceAttackMotionClip(content, _self, row.inputs, state.currentAid)
    const body = readOriginalNpcBodyPose({
      version: 1,
      profile:
        content.profile === 'source17092-attack-motion-art-v1'
          ? 'source-npc17092-attack-body-v1'
          : 'source-npc17208-attack-body-v1',
      contentIdentity: content.identity,
      currentAid: state.currentAid,
      screenOffset: state.screenOffset,
      frameCount: clip.framesPerRotation,
      actionFrame: clip.actionFrame,
      sourceFps: clip.rawFps,
    })
    check(
      _self._p_sourceAttack === row &&
        _self._p_options === o &&
        peekAuthorityOriginalAttackNativeActorState(row.native, _self, row.actor) === state,
      'Native attack body changed during review',
    )
    return animationFreeze({
      actor: row.actor,
      location: animationFreeze([state.location.high, state.location.low]) as readonly [number, number],
      sourcePose: null,
      sourceBody: body,
    })
  }
  const interval = cell ? view.physicalScratch[cell.slot]?.frameIntervalMs : undefined
  if (animation !== 0)
    check(
      interval !== undefined && Number.isInteger(interval) && interval >= 30 && interval <= 800,
      'Native public motion lost actual common timing',
    )
  const pose = readOriginalSourcePose({
    screenOffset: state.screenOffset,
    direction: (state.currentAid >>> 11) & 7,
    animation:
      animation === 0
        ? null
        : {
            mode: animation === 6 ? 'run' : 'walk',
            frame: (state.currentAid >>> 14) & 31,
            frameDurationMs: interval,
            elapsedFrameMs: 0,
          },
  })
  check(
    pose &&
      _self._p_sourceAttack === row &&
      _self._p_options === o &&
      peekAuthorityOriginalAttackNativeActorState(row.native, _self, row.actor) === state,
    'Native public pose changed during review',
  )
  return animationFreeze({
    actor: row.actor,
    location: animationFreeze([state.location.high, state.location.low]) as readonly [number, number],
    sourcePose: pose,
    sourceBody: undefined,
  })
}

export function _m_hasAttackPresentation(_self: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): boolean {
  _self._p_scope()
  const w = _self._p_animationWork
  return !!(
    w &&
    w.draft.deref() === draft &&
    w.phase === 'preparing' &&
    (w.pcCorpse ||
      w.npcCorpse ||
      w.attackPresentation ||
      w.pcStrikePresentation.length ||
      w.pcAttackPresentation.length ||
      w.pcFidgetPresentation.length ||
      w.pcCombatCommandPresentation.length ||
      w.pcCombatExitPresentation.length ||
      w.pcDeathPresentation.length ||
      w.pcStunPresentation.length ||
      w.pcKnockdownPresentation.length ||
      w.projectileMotions.some(m => m.presentationChanged) ||
      w.bloodMotions.some(m => m.changed))
  )
}

export function _m__p_prepareAttackPresentation(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  draft: ScriptTransactionDraft,
): PreparedAuthoritySpatialMoves | undefined {
  const intent = w.attackPresentation,
    exit = !!(intent && w.pcCombatExitPresentation.length),
    pcIntent: readonly (PcAttackPresentation & { cleanup?: boolean })[] = exit
      ? [
          ...w.pcCombatExitPresentation,
          ...w.pcFidgetPresentation.map(step => {
            check(step.cleanup && step.nativeStepsBefore !== undefined, 'actual ordered exit idle cleanup required')
            return { ...step, nativeStepsBefore: step.nativeStepsBefore }
          }),
        ]
      : w.pcAttackPresentation
  if (!intent && !pcIntent.length) return undefined
  const nativeSteps = intent?.steps ?? []
  const { options: o, owned } = _self._p_scope(),
    row = _self._p_sourceAttack
  check(
    row && (nativeSteps.length > 0 || pcIntent.length > 0) && !w.attackPhysical,
    'actual Native/PC transition tape required',
  )
  const actual = animationApply(attackNativeOwners, _self, [row.native]) as ReturnType<
      AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
    >,
    after = peekAuthorityOriginalAttackNativeActorState(row.native, _self, row.actor, draft),
    before = peekAuthorityOriginalAttackNativeActorState(row.native, _self, row.actor),
    handle = animationApply(animationReferenceHandle, o.references, [row.actor])
  check(
    handle && animationApply(animationReferenceResolve, o.references, [handle])?.entity === row.actor,
    'actual Source Attack frame Reference required',
  )
  const participants: PreparedAuthoritySpatialMoves[] = [],
    operations: Parameters<AuthoritySpatialJournal['prepare']>[0][number][] = [],
    from = animationFreeze([before.location.high, before.location.low]) as Position,
    to = animationFreeze([after.location.high, after.location.low]) as Position
  let placement: PreparedPartyPlacement | undefined, p: AttackPhysical | undefined
  try {
    let word = false,
      offset = false,
      location = false
    for (let i = 0; i < nativeSteps.length; i++) {
      const step = nativeSteps[i]!
      word = word || step.field === 'currentAid'
      offset = offset || step.field === 'screenOffset'
      location = location || step.field === 'location' || step.field === 'locationPose'
    }
    check(
      nativeSteps.length
        ? nativeSteps[0]!.before === before && nativeSteps[nativeSteps.length - 1]!.after === after
        : before === after,
      'Native transition tape must span exact before/after State identities',
    )
    if (location) {
      placement = preparePartyPlacement([
        { entity: row.actor, destination: o.map, position: to, sourceOffset: before.screenOffset },
      ])
      p = { placement, before, after, retired: false }
      w.attackPhysical = p
      const selected = p
      npcAppend(
        participants,
        animationFreeze({
          preflightApply: () => {
            check(w.attackPhysical === selected && !selected.retired, 'Native physical receipt retired')
            placement!.preflightApply()
          },
          apply: () => {
            check(
              _self._p_sourceAttack === row &&
                _self._p_animationWork === w &&
                w.phase === 'applied' &&
                w.attackPhysical === selected &&
                peekAuthorityOriginalAttackNativeActorState(row.native, _self, row.actor) === after,
              'actual installed Native/common prefix required before physical placement',
            )
            placement!.apply()
          },
          preflightRollback: () => {
            const physical = animationApply(attackPlacementRead, undefined, [placement!]) as ReturnType<
              typeof readAuthorityPartyPlacementPhysical
            >
            if (physical.phase !== 'failed') placement!.preflightRollback()
          },
          rollback: () => {
            const physical = animationApply(attackPlacementRead, undefined, [placement!]) as ReturnType<
              typeof readAuthorityPartyPlacementPhysical
            >
            if (physical.phase !== 'failed') placement!.rollback()
          },
          publish() {},
          discard() {
            /* producer remains through outer Native/Payload cleanup */
          },
        }),
      )
    }
    const current = animationApply(attackPresentationGroundRead, actual.ground, [handle])
    check(
      current.pose.mapId === o.map.id &&
        current.pose.location[0] === from[0] &&
        current.pose.location[1] === from[1] &&
        current.facts.currentArtId === before.currentAid &&
        current.facts.screenOffset[0] === before.screenOffset[0] &&
        current.facts.screenOffset[1] === before.screenOffset[1],
      'Source Attack frame before ordering is not installed',
    )
    const lightOperations: Parameters<AuthorityObjectLights['prepareSourceFrame']>[0]['operations'][number][] = [],
      lightMoves: Parameters<AuthorityObjectLights['prepareMoves']>[0][number][] = []
    let pcCursor = 0,
      pcFacts: typeof current.facts | undefined,
      pcCurrent: ReturnType<typeof actual.ground.read> | undefined
    const pcWork = pcIntent.length
      ? exit
        ? readAuthorityOriginalPcCombatExitAidWork(owned.aid, _self, draft)
        : readAuthorityOriginalSourcePcCombatAidWork(owned.aid, _self, row.native, draft)
      : undefined
    if (pcIntent.length) {
      const pcHandle = animationApply(animationReferenceHandle, o.references, [o.player])
      check(
        pcHandle &&
          animationApply(animationReferenceResolve, o.references, [pcHandle])?.entity === o.player &&
          pcWork,
        'actual PC word Work and Reference required',
      )
      pcCurrent = animationApply(attackPresentationGroundRead, actual.ground, [pcHandle])
      pcFacts = pcCurrent!.facts
      check(
        pcCurrent!.pose.mapId === o.map.id &&
          pcFacts.currentArtId === pcWork.beforeWord &&
          pcIntent[0]!.beforeWord === pcWork.beforeWord &&
          pcIntent[pcIntent.length - 1]!.afterWord === pcWork.afterWord &&
          peekAuthorityOriginalCurrentAid(owned.aid, o.player) === pcWork.beforeWord,
        `PC combat Ground/current-word before prefix differs: map=${pcCurrent!.pose.mapId}/${o.map.id} ground=${pcFacts.currentArtId} word=${peekAuthorityOriginalCurrentAid(owned.aid, o.player)} expected=${pcWork.beforeWord} first=${pcIntent[0]!.beforeWord} last=${pcIntent[pcIntent.length - 1]!.afterWord}/${pcWork.afterWord}`,
      )
    }
    const appendPc = (nativeIndex: number) => {
      while (pcCursor < pcIntent.length && pcIntent[pcCursor]!.nativeStepsBefore === nativeIndex) {
        const pc = pcIntent[pcCursor]!,
          prior = pcCurrent!
        check(pcFacts && pc.beforeWord === pcFacts.currentArtId, 'PC combat word tape discontinuity')
        const fromState = animationFreeze({
            map: o.map,
            location: prior.pose.location,
            offset: pcFacts.screenOffset,
            parent: null,
            facts: pcFacts,
          }),
          facts = animationFreeze({ ...pcFacts, currentArtId: pc.afterWord })
        npcAppend(
          operations,
          animationFreeze({
            kind: 'facts' as const,
            actor: o.player,
            from: fromState,
            to: animationFreeze({ ...fromState, facts }),
          }),
        )
        pcFacts = facts
        pcCursor++
        if (pc.cleanup) {
          check(
            pcFacts.screenOffset[0] === 0 && pcFacts.screenOffset[1] === 0,
            'actual centered PC exit cleanup required',
          )
          npcAppend(
            lightOperations,
            animationFreeze({ kind: 'offset' as const, actor: o.player, offset: animationFreeze([0, 0] as const) }),
          )
        }
      }
    }
    let state = before,
      acceptedFacts = current.facts
    for (let index = 0; index < nativeSteps.length; index++) {
      appendPc(index)
      const step = nativeSteps[index]!,
        next = step.after
      check(step.before === state, 'Native transition tape State identity discontinuity')
      const point = animationFreeze([next.location.high, next.location.low]) as Position,
        priorPoint = animationFreeze([state.location.high, state.location.low]) as Position
      if (step.field === 'currentAid' || step.field === 'rawCurrentAid') {
        const fromState = animationFreeze({
            map: o.map,
            location: priorPoint,
            offset: state.screenOffset,
            parent: null,
            facts: acceptedFacts,
          }),
          facts = animationFreeze({ ...acceptedFacts, currentArtId: next.currentAid })
        npcAppend(
          operations,
          animationFreeze({
            kind: 'facts' as const,
            actor: row.actor,
            from: fromState,
            to: animationFreeze({ ...fromState, facts }),
          }),
        )
        acceptedFacts = facts
      } else if (step.field === 'screenOffset' || step.field === 'location' || step.field === 'locationPose') {
        const prefix = intent?.poses?.find(p => p.step === step)?.prefix
        check(prefix, 'Native pose lost its actual staged light prefix position')
        npcAppend(
          operations,
          animationFreeze({
            kind: 'move' as const,
            movement: copyAuthoritySpatialMove({
              actor: row.actor,
              from: { map: o.map, location: priorPoint, offset: state.screenOffset },
              to: { map: o.map, location: point, offset: next.screenOffset },
              reason: step.field === 'screenOffset' ? 'original-frame' : 'original-center',
            }),
          }),
        )
        acceptedFacts = animationFreeze({ ...acceptedFacts, screenOffset: next.screenOffset })
        if (step.field === 'location' || step.field === 'locationPose')
          npcAppend(
            lightOperations,
            animationFreeze({
              kind: 'move' as const,
              actor: row.actor,
              mapId: o.map.id!,
              location: point,
              offset: next.screenOffset,
              prefix,
            }),
          )
        else
          npcAppend(
            lightOperations,
            animationFreeze({ kind: 'offset' as const, actor: row.actor, offset: next.screenOffset, prefix }),
          )
        npcAppend(
          lightMoves,
          animationFreeze({
            actor: row.actor,
            mapId: o.map.id!,
            location: point,
            offset: next.screenOffset,
            offsetOnly: step.field === 'screenOffset',
          }),
        )
      }
      state = next
    }
    appendPc(nativeSteps.length)
    check(pcCursor === pcIntent.length, 'PC word tape lost native operation order')
    // Scalar DA/DB/Spell entries remain in the genuine tape even when they
    // have no Ground or Light side effect. Every equal word/pose setter is
    // still an explicit operation; no final-pose coalescing occurs here.
    if (operations.length) {
      const ground = animationApply(attackSpatialPrepare, actual.spatial, [operations]) as PreparedSourceGroundOrder
      npcAppend(participants, ground)
      check(!_self._p_requestPlanningGround, 'Native request planning Ground finalization is nonreentrant')
      const claim = { work: w, native: row.native, draft, ground }
      _self._p_requestPlanningGround = claim
      try {
        bindAuthorityOriginalAttackRequestPlanningGroundRewind(row.native, _self, draft)
      } finally {
        if (_self._p_requestPlanningGround === claim) _self._p_requestPlanningGround = null
      }
    }
    if (word || animationApply(attackPresentationLightPrefix, o.overlayLights, [draft])) {
      npcAppend(
        participants,
        animationApply(attackPresentationLightFrame, o.overlayLights, [
          { references: o.references, registry: o.manager.entities, draft, operations: lightOperations },
        ]),
      )
    } else if (offset || location) {
      check(
        !animationApply(attackPresentationLightPrefix, o.overlayLights, [draft]),
        'pose-only frame cannot absorb another word/light prefix',
      )
      npcAppend(participants, animationApply(attackPresentationLightOrderedMove, o.overlayLights, [lightMoves]))
    }
    const pool = animationApply(attackPresentationPoolFinalize, owned.pool, [draft])
    if (pool) npcAppend(participants, pool)
    check(
      peekAuthorityOriginalAttackNativeActorState(row.native, _self, row.actor, draft) === after &&
        _self._p_sourceAttack === row &&
        _self._p_animationWork === w,
      'Source Attack frame changed during preparation',
    )
    animationApply(attackPresentationPair, _self, [row.native, owned.aid, row.actor, o.references])
    return participants.length ? prepareAuthorityWorldCommit(participants) : undefined
  } catch (error) {
    const errors: unknown[] = [error]
    for (let i = participants.length - 1; i >= 0; i--)
      try {
        participants[i]!.discard()
      } catch (e) {
        npcAppend(errors, e)
      }
    if (p) p.retired = true
    w.attackPhysical = null
    if (errors.length > 1) throw new AggregateError(errors, 'Source Attack frame preparation cleanup failed')
    throw error
  }
}

export function _m_sourceAttackWeaponEyeCandyContent(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
) {
  _self._p_scope()
  const row = _self._p_sourceAttack,
    w = _self._p_animationWork
  check(
    row && row.native === native && w && w.draft.deref() === draft && w.phase === 'preparing' && w.adapters.attack,
    'actual selected Native weapon-effect Work required',
  )
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  const reading = readAuthorityOriginalAttackCallback(token, native, _self, draft)
  check(
    (reading.port === 'beginAttack' ||
      (reading.port === 'release' &&
        reading.context?.frame.goal === 19 &&
        reading.context.state.currentState === 7)) &&
      reading.actor === row.actor &&
      reading.target,
    'actual Source attack weapon-table reader required',
  )
  withAuthorityOriginalSourceAttackActiveInputs(row.inputs, _self, draft, scope =>
    check(scope.target() === reading.target, 'actual selected weapon-effect target required'),
  )
  const server = npcCaptureLive(row.server)
  check(server, 'actual Native weapon-effect Server expired')
  const content = row.readWeaponContent(server, _self, row.actor)
  check(
    content && _self._p_sourceAttack === row && _self._p_animationWork === w,
    'actual weapon-effect content unavailable or retired',
  )
  return content
}

export function _m_sourceAttackMotionContent(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
) {
  const row = _self._p_sourceAttack,
    w = _self._p_animationWork
  check(
    row &&
      row.native === native &&
      w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      w.adapters.attack &&
      readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
    'actual selected Native motion-content body required',
  )
  const server = npcCaptureLive(row.server)
  check(server, 'actual Native content Server expired')
  const content = row.readMotionContent(server, _self, row.actor)
  check(
    content && _self._p_sourceAttack === row && _self._p_animationWork === w,
    'actual Native motion content retired during lookup',
  )
  return content
}

export function _m_sourceAttackActionMode(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): 0 {
  const row = _self._p_sourceAttack,
    w = _self._p_animationWork
  check(
    row &&
      row.native === native &&
      w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      w.adapters.attack &&
      readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
    'actual selected Native accounting body required',
  )
  check(
    _self._p_attackActionAccounting.profile === 'fresh-source-native-attack-action-accounting-v1' &&
      _self._p_attackActionAccounting.active === false,
    'active original action accounting is unsupported',
  )
  return 0
}

export function _m_sourceAttackProcessingMode(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): 0 {
  const row = _self._p_sourceAttack,
    w = _self._p_animationWork
  check(
    row &&
      row.native === native &&
      w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      w.adapters.attack &&
      readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
    'actual selected Native processing-mode body required',
  )
  check(
    _self._p_attackProcessingGate.profile === 'fresh-headless-native-processing-gate-v1' &&
      _self._p_attackProcessingGate.value === 0,
    'unreviewed original processing mode',
  )
  return _self._p_attackProcessingGate.value
}

export function _m__p_projectilePresentationLights(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  owner: AuthorityProjectileBirths,
  draft: ScriptTransactionDraft,
) {
  const row = _self._p_sourceAttack,
    w = _self._p_animationWork
  check(
    row &&
      row.native === native &&
      w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      w.adapters.attack &&
      readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
    'actual selected Native projectile presentation body required',
  )
  const services = readAuthorityOriginalAttackNativePlanningWorldServices(native, capture, draft)
  check(
    services.projectiles && npcCaptureLive(services.projectiles) === owner,
    'actual captured Server projectile owner required',
  )
  const { options: o } = _self._p_scope()
  check(o.overlayLights, 'actual Source shared light/render owner required')
  return o.overlayLights
}

export function _m_stageAttackProjectileArt(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  presentation: AuthorityPendingProjectilePresentation,
  owner: AuthorityProjectileBirths,
  id: string,
  aid: number,
  draft: ScriptTransactionDraft,
) {
  const lights = _self._p_projectilePresentationLights(native, capture, owner, draft)
  return draft.guard(() => stageAuthorityProjectileArt(lights, presentation, owner, id, aid, draft))
}

export function _m_sourceAttackRangedEnvironment(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
) {
  const row = _self._p_sourceAttack,
    w = _self._p_animationWork
  check(
    row &&
      row.native === native &&
      w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      w.adapters.attack &&
      readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
    'actual selected Native ranged body required',
  )
  check(
    _self._p_attackRangedEnvironment.profile === 'authoritative-server-no-legacy-peer-runtime-v1' &&
      _self._p_attackRangedEnvironment.multiplayerFlags === 0 &&
      _self._p_attackRangedEnvironment.activeThreads === 0,
    'unreviewed original ranged environment',
  )
  check(
    _self._p_attackRangedEnvironment.trajectory === ORIGINAL_PROJECTILE_SERVER_NUMERICS,
    'unreviewed authoritative projectile numeric profile',
  )
  return _self._p_attackRangedEnvironment
}

export function _m_searchSourceAttackNativePath(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  request: OriginalGreedyPathRequest | OriginalRetreatPathRequest,
  draft: ScriptTransactionDraft,
) {
  const row = _self._p_sourceAttack,
    w = _self._p_animationWork,
    budget = _self._p_npcPlanningBudget
  check(
    row &&
      row.native === native &&
      w &&
      budget &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      w.adapters.attack &&
      !_self._p_animationRestore,
    'actual common Native search Work required',
  )
  const existing = animationApply(animationWeakGet, _self._p_attackSearchImages, [capture]) as
    | {
        readonly work: WeakRef<AnimationWork>
        readonly native: WeakRef<AuthorityOriginalAttackNative>
        readonly image: AuthorityOriginalNpcPlanningReservation
      }
    | undefined
  if (existing)
    check(
      existing.work.deref() === w && existing.native.deref() === native,
      'Native retry belongs to another actual common Work',
    )
  const image = existing?.image ?? readAuthorityOriginalAttackNativePlanningWorldImage(native, capture, draft)
  if (!existing)
    animationApply(animationWeakSet, _self._p_attackSearchImages, [
      capture,
      { work: new WeakRef(w), native: new WeakRef(native), image },
    ])
  try {
    const origin = readAuthorityOriginalAttackNativePlanningOrigin(native, capture, draft),
      selected = w.plan.peekDue()
    if (origin === 'callback')
      check(
        selected?.lane === 'attack' && selected.subject === row.actorId,
        'actual selected Native event required for search',
      )
    else check(origin === 'request' && selected === null, 'actual unselected Native request required for search')
    const handle = animationApply(attackSearchHandle, _self._p_options!.references, [row.actor])
    check(
      handle && request.actor.low === handle.low && request.actor.high === handle.high,
      'actual Native route mover required',
    )
    w.budgetWork = budgetBegin.call(budget, draft)
    const reading = budgetCapture.call(budget, draft),
      result = image.search(request, reading.value, attackSearchPolicy)
    check(
      _self._p_animationWork === w && w.phase === 'preparing' && _self._p_sourceAttack === row,
      'Native search common Work changed',
    )
    budgetReplace.call(budget, draft, reading, result.budget)
    return animationFreeze({ image, result })
  } catch (error) {
    animationApply(animationWeakDelete, _self._p_attackSearchImages, [capture])
    throw error
  } // Native's mandatory guard owns image disposal on every outcome.
}

export function _m_sourceAttackNativeObjectColor(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
) {
  const owners = animationApply(attackNativeOwners, _self, [native]) as ReturnType<
    AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
  >
  readAuthorityOriginalAttackNativeActivePlanning(native, draft)
  if (target !== owners.player) {
    const pair = _self._p_sourceAttack!
    withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, scope =>
      check(
        scope.target() === target && scope.intField(target, 0x14f) === 16,
        'actual selected Source NPC color allocation required',
      ),
    )
  }
  return animationApply(attackObjectColorRead, owners.lights, [target, draft]) as ReturnType<
    AuthorityObjectLights['readObjectColor']
  >
}

export function _m_sourceAttackPerceptionRay(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  observer: AuthorityEntity,
  subject: AuthorityEntity,
  kind: 'sight' | 'hearing',
  draft: ScriptTransactionDraft,
) {
  const owners = animationApply(attackNativeOwners, _self, [native]) as ReturnType<
      AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
    >,
    pair = _self._p_sourceAttack!
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  const reading = readAuthorityOriginalAttackCallback(token, native, _self, draft),
    capture = readAuthorityOriginalAttackNativeActivePlanning(native, draft)
  check(
    reading.port === 'release' &&
      reading.target === observer &&
      reading.actor === subject &&
      subject === pair.actor &&
      (kind === 'sight' || kind === 'hearing'),
    'actual release perception observer/subject required',
  )
  const pose = () =>
    withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, scope => {
      check(scope.target() === observer && scope.actor() === subject, 'actual active perception Source pair required')
      const at = scope.location(subject),
        current = peekAuthorityOriginalAttackNativeActorState(native, _self, subject, draft),
        offset = subject.base.offset
      check(
        offset &&
          at.low === subject.base.location.y &&
          at.high === subject.base.location.x &&
          current.screenOffset[0] === offset.x &&
          current.screenOffset[1] === offset.y,
        'perception requires its committed physical Native pose prefix',
      )
    })
  pose()
  check(
    owners.admission instanceof AuthorityEditorSpellAdmissionWorld,
    'actual Source perception geometry owner required',
  )
  assertEditor(owners.admission, owners.manager, owners.map, owners.player, owners.scripts, owners.resources)
  const services = readAuthorityOriginalAttackNativePlanningWorldServices(native, capture, draft),
    result = attackPerceptionTrace(
      owners.admission,
      { parent: observer, target: subject, kind, terrain: services.terrain },
      draft,
    )
  pose()
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  check(
    _self._p_sourceAttack === pair && readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
    'perception Native operation lifetime changed',
  )
  return result
}

export function _m_sourceAttackNativeSoundPolicy(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): 'server-muted-v1' {
  animationApply(attackNativeOwners, _self, [native])
  const capture = readAuthorityOriginalAttackNativeActivePlanning(native, draft),
    pair = _self._p_sourceAttack!,
    server = npcCaptureLive(pair.server)
  check(server, 'actual Source sound Server required')
  const policy = pair.readSoundPolicy(server, _self, pair.actor)
  animationApply(attackNativeOwners, _self, [native])
  check(
    readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture && _self._p_sourceAttack === pair,
    'Source sound operation owner changed',
  )
  return policy
}

export function _m_stageNativePcDodge(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(pair && pair.native === native, 'actual Native attack required for Dodge feedback')
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  const release = readAuthorityOriginalAttackCallback(token, native, _self, draft)
  check(
    release.port === 'release' && release.actor === pair.actor && release.target === o.player,
    'actual Native strike against the controlled PC required',
  )
  const server = npcCaptureLive(pair.server)
  check(server, 'actual Native Dodge Server required')
  server.stagePcDodgeAgainstNpc(_self, pair.actor, draft)
}

export function _m_notifyNativeAttack(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
) {
  const owners = animationApply(attackNativeOwners, _self, [native]) as ReturnType<
      AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
    >,
    pair = _self._p_sourceAttack!,
    claim = readAuthorityOriginalNativeReleaseNotification(native, _self, token, draft),
    w = _self._p_animationWork
  check(
    w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      w.adapters.attack &&
      claim.actor === pair.actor &&
      claim.target === owners.player,
    'actual selected Native-to-PC notification required',
  )
  const o = _self._p_scope().options,
    capture = readAuthorityOriginalAttackNativeActivePlanning(native, draft),
    ground = owners.ground,
    current = () => {
      check(
        _self._p_sourceAttack === pair &&
          _self._p_animationWork === w &&
          w.phase === 'preparing' &&
          w.draft.deref() === draft &&
          readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture &&
          readAuthorityOriginalNativeReleaseNotification(native, _self, token, draft) === claim,
        'Native release notification expired',
      )
    },
    missing = (operation: string): never => {
      throw Object.assign(
        new Error('Original Native attack notification: ' + operation + ' requires its genuine operation owner'),
        { code: 'UNSUPPORTED_ORIGINAL_SOURCE_ATTACK_NOTIFICATION' },
      )
    }
  return withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, read => {
    check(
      read.actor() === claim.actor && read.target() === claim.target,
      'actual notification Source input pair required',
    )
    const links = new Map<AuthorityEntity, { cap: OriginalSocialPlanningLeader; open: boolean; close: () => void }>(),
      entity = (id: string | null) => {
        current()
        check(
          id === claim.actor.sourcePath || id === claim.target.sourcePath,
          'notification requires another Source actor owner',
        )
        return id === claim.actor.sourcePath ? claim.actor : claim.target
      },
      link = (actor: AuthorityEntity) => {
        let row = links.get(actor)
        if (!row) {
          const cap = captureOriginalSocialCombatLinks(
              o.social,
              { map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine },
              draft,
              actor === o.player ? o.player.id : actor.sourcePath,
            ),
            retained = {
              cap,
              open: true,
              close: () => {
                if (retained.open) {
                  retained.open = false
                  disposeOriginalSocialPlanningLeader(o.social, cap)
                }
              },
            }
          row = retained
          try {
            draft.enlist({
              preflightApply: () => {
                check(retained.open, 'Native notification follower view expired')
                readOriginalSocialCombatLinks(o.social, cap, draft)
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
      ids = (id: string | null) => readOriginalSocialCombatLinks(o.social, link(entity(id)), draft),
      field = (id: string | null, key: number) => read.intField(entity(id), key),
      pcGoal = () => {
        current()
        const cells = w.plan.cells()
        let selected: FidgetCell | undefined
        for (let i = 0; i < cells.length; i++) {
          const cell = cells[i]!
          if (cell.subject !== o.player.sourcePath && cell.subject !== o.player.id) continue
          if (cell.lane === 'damage') {
            let damage: DamageCell | undefined
            for (let j = 0; j < w.damageAfter.length; j++)
              if (w.damageAfter[j]!.common.key === cell.key) damage = w.damageAfter[j]
            check(damage, 'actual PC damage root missing')
            _self._p_assertDamageCell(damage, cells)
            continue
          }
          check(cell.lane === 'fidget', 'PC notification query needs its other common-goal payload')
          const f = _self._p_findFidget(w.fidgetsAfter, cell.key)
          check(f && f.actor.deref() === o.player, 'actual PC notification fidget payload required')
          _self._p_assertFidget(f, cells)
          if ((f.state.flags & 2) === 0) {
            selected = f
            break
          }
        }
        return selected
      },
      policy = () => {
        current()
        check(
          _self._p_impactPcPolicy.profile === 'authoritative-client-commanded-pc-combat-v1' && o.realtime === true,
          'actual headless PC combat policy required',
        )
        return _self._p_impactPcPolicy
      },
      alarms: { center: string; radius: number; witnesses: readonly string[] }[] = [],
      beforeCombat = readOriginalCombatMode(o.player.sourcePath, {
        guard: body => draft.guard(body),
        intField: field,
      })
    const host: OriginalImpactNotificationHost = {
      guard: body => draft.guard(body),
      intField: field,
      setNpcFlags: () => missing('NPC target flags'),
      isDead: id => originalCritterIsDead(read.resources(entity(id)).hitPoints),
      isSleeping: id =>
        originalCritterIsSleeping(entity(id), {
          guard: body => draft.guard(body),
          objectType: actor => read.intField(actor, 0x14f),
          critterFlags: actor => read.intField(actor, 0xda),
        }),
      wake: () => missing('4AD0B0 sleeping actor wake'),
      multiplayerFlags: () => {
        current()
        return _self._p_attackRangedEnvironment.multiplayerFlags
      },
      leader: id => {
        const actor = entity(id)
        if (read.intField(actor, 0x14f) !== 16) return null
        const leader = ids(id).leaderId
        return leader === o.player.id ? o.player.sourcePath : leader
      },
      pcLeader: id => {
        const actor = entity(id)
        if (read.intField(actor, 0x14f) !== 16) return null
        const leader = ids(id).pcLeaderId
        return leader === o.player.id ? o.player.sourcePath : leader
      },
      isResting: id => (field(id, 0xda) & 1) !== 0,
      stopPartyResting: () => missing('45EE30 resting-party writer'),
      followers: id => ids(id).followerIds,
      notifyFollower: () => missing('4A9C00 follower relationship writer'),
      notifyNpcFromObject: () => missing('4AABE0 noncritter attacker'),
      notifyNpcTarget: () => missing('NPC target reaction'),
      notifyPcCallback: id => {
        check(
          entity(id) === o.player && policy().damageCallback === null,
          'actual absent headless PC damage callback required',
        )
      },
      isCombatMode: id => readOriginalCombatMode(id, { guard: body => draft.guard(body), intField: field }) !== 0,
      enterCombat: () => missing('4B3F50 first PC combat entry'),
      localTurnActorEnabled: () => policy().localTurnActorEnabled,
      stageLocalTurnActor: () => missing('4B6E70 local turn actor'),
      hasHeader8ZeroGoal: id => {
        check(entity(id) === o.player, 'actual PC animation query required')
        return pcGoal() !== undefined
      },
      isFirstGoalRootIdle: id => {
        check(entity(id) === o.player, 'actual PC idle root query required')
        const f = pcGoal()
        check(f && f.state.data.goalType === 2, 'actual PC root goal2 required')
        return originalCurrentAidAnimation(read.intField(o.player, 1) >>> 0) === 0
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
          groundRevision = animationApply(impactGroundRevision, ground, []) as number,
          referenceRevision = animationApply(impactReferenceRevision, o.references, []) as object,
          result: string[] = []
        for (let high = at.high - radius; high <= at.high + radius; high++)
          for (let low = at.low - radius; low <= at.low + radius; low++) {
            const rows = animationApply(impactGroundQuery, ground, [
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
                member?.actor &&
                  member.row.active &&
                  member.row.key === row.key &&
                  row.executable &&
                  member.actor.base.type === 'Npc',
                'notification alarm Source allocation changed',
              )
              if (member.actor !== claim.actor) missing('4A9F10 additional NPC witness Source/AI owner')
              npcAppend(result, member.actor.sourcePath)
            }
          }
        const retained = () => {
          check(
            animationApply(impactGroundRevision, ground, []) === groundRevision &&
              animationApply(impactReferenceRevision, o.references, []) === referenceRevision,
            'notification alarm query generation changed',
          )
        }
        retained()
        draft.enlist({ preflightApply: retained, apply() {}, rollback() {} })
        const witnesses = animationFreeze(result)
        npcAppend(alarms, animationFreeze({ center: actor.sourcePath, radius, witnesses }))
        return witnesses
      },
      notifyNearbyNpc: (witness, source, target) => {
        const actor = entity(witness),
          npcFlags = readOriginalSocialCombatNpcFlags(o.social, link(actor), draft).npcFlags,
          leader = (npcFlags & 8) !== 0 ? null : host.leader(witness)
        if (witness === target || witness === source || leader === source || leader === target) return
        missing('4A9F10 NPC witness relationship/AI writer')
      },
    }
    current()
    notifyOriginalCombatImpact(host, claim.actor.sourcePath, claim.target.sourcePath, claim.loudness, 0)
    current()
    return animationFreeze({
      sourceId: claim.actor.sourcePath,
      targetId: claim.target.sourcePath,
      loudness: claim.loudness,
      beforeCombat,
      afterCombat: readOriginalCombatMode(o.player.sourcePath, { guard: body => draft.guard(body), intField: field }),
      alarms: animationFreeze(alarms),
      policy: policy().profile,
      combatTaunts: policy().combatTaunts,
    })
  })
}

export function _m__p_nativeMeleeSource(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
  operation: 'event' | 'damage' | 'effects',
) {
  animationApply(attackNativeOwners, _self, [native])
  const claim = readAuthorityOriginalNativeMeleeOperation(native, _self, token, draft),
    pair = _self._p_sourceAttack!,
    w = _self._p_animationWork,
    { options: o } = _self._p_scope()
  check(
    claim.operation === operation &&
      claim.actor === pair.actor &&
      (claim.target === o.player || (claim.criticalMiss && claim.target === pair.actor)) &&
      claim.originalTarget === o.player &&
      w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      w.adapters.attack,
    'actual selected Native melee recipient required',
  )
  const current = () => {
    check(
      _self._p_sourceAttack === pair &&
        _self._p_animationWork === w &&
        w.phase === 'preparing' &&
        w.draft.deref() === draft &&
        readAuthorityOriginalNativeMeleeOperation(native, _self, token, draft) === claim,
      'Native melee operation expired',
    )
  }
  current()
  return { claim, pair, w, o, current }
}

export function _m_invokeNativeMeleeEvent(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  const s = _self._p_nativeMeleeSource(native, token, draft, 'event'),
    event = s.claim.event
  check(event && event.argument === 0 && !_self._p_nativeMeleeScript, 'actual ordered melee event required')
  const hit = (s.claim.context.flags & 2) !== 0,
    critical = (s.claim.context.flags & 4) !== 0
  if (event.slot === 26)
    check(
      hit &&
        event.triggererId === s.claim.target.sourcePath &&
        event.attacheeId === s.pair.actor.sourcePath &&
        event.extraId === null,
      'actual Attacked26 operands required',
    )
  else
    withAuthorityOriginalSourceAttackActiveInputs(s.pair.inputs, _self, draft, read => {
      const weapon = read.worn(1004)
      check(
        weapon &&
          s.claim.context.weaponId === weapon.sourcePath &&
          event.triggererId === s.pair.actor.sourcePath &&
          event.attacheeId === weapon.sourcePath &&
          event.extraId === s.claim.target.sourcePath &&
          (event.slot === (hit ? 7 : 8) || (critical && event.slot === (hit ? 34 : 35))),
        'actual equipped Hit7 Miss8 CriticalHit34 CriticalMiss35 operands required',
      )
      s.current()
    })
  const invocation = { native, token, draft, claim: s.claim }
  _self._p_nativeMeleeScript = invocation
  try {
    invokeAuthorityNativeMeleeEvent(s.o.scripts, _self, draft)
    s.current()
  } finally {
    _self._p_nativeMeleeScript = null
  }
}

export function _m_nativeMeleeScriptClaim(_self: AuthorityOriginalSpellWorld, scripts: AuthorityScripts, draft: ScriptTransactionDraft) {
  _self._p_scope()
  const active = _self._p_nativeMeleeScript
  check(active && active.draft === draft, 'actual Native melee Script invocation required')
  const s = _self._p_nativeMeleeSource(active.native, active.token, draft, active.takingDamage ? 'damage' : 'event')
  check(s.o.scripts === scripts && s.claim === active.claim, 'actual melee Script owner required')
  if (active.takingDamage) {
    check(s.claim.criticalMiss && s.claim.target === s.pair.actor, 'actual Native self-hit TakingDamage23 required')
    return animationFreeze({
      actor: s.pair.actor,
      triggerer: s.pair.actor,
      extra: null,
      player: s.o.player,
      slot: 23 as const,
    })
  }
  check(s.claim.event, 'actual melee event required')
  const event = s.claim.event
  if (event.slot === 26)
    return animationFreeze({
      actor: s.pair.actor,
      triggerer: s.claim.target,
      extra: null,
      player: s.o.player,
      slot: 26 as const,
    })
  return withAuthorityOriginalSourceAttackActiveInputs(s.pair.inputs, _self, draft, read => {
    const weapon = read.worn(1004)
    check(
      weapon &&
        weapon.sourcePath === event.attacheeId &&
        (event.slot === 7 || event.slot === 8 || event.slot === 34 || event.slot === 35),
      'actual current equipped melee Script allocation required',
    )
    s.current()
    return animationFreeze({
      actor: weapon,
      triggerer: s.pair.actor,
      extra: s.claim.target,
      player: s.o.player,
      slot: event.slot,
    })
  })
}

export function _m_applyNativeMeleeDamage(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  const s = _self._p_nativeMeleeSource(native, token, draft, 'damage'),
    server = npcCaptureLive(s.pair.server)
  check(server && !_self._p_nativeMeleeDamage, 'actual nonreentrant melee damage Server required')
  if (s.claim.target === s.pair.actor) {
    _self._p_applyNativeSelfMelee(native, token, draft)
    return
  }
  const coordinator = s.pair.readDamageCoordinator(server, _self, s.pair.actor),
    invocation = { native, token, draft, claim: s.claim, coordinator }
  _self._p_nativeMeleeDamage = invocation
  try {
    const applied = applyAuthoritySourcePcMeleeDamage(coordinator, _self, native, token, draft)
    s.current()
    if (!applied) return
    _self._p_nativeMeleeItemTails(native, token, draft)
  } finally {
    _self._p_nativeMeleeDamage = null
  }
}

export function _m__p_nativeMeleeItemTails(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  const s = _self._p_nativeMeleeSource(native, token, draft, 'damage')
  withAuthorityOriginalSourceAttackActiveInputs(s.pair.inputs, _self, draft, read => {
    check(read.actor() === s.pair.actor && read.target() === s.o.player, 'actual melee hit-tail Source pair required')
    const emptyItemSpells = (item: ItemEntity) =>
      check(read.intField(item, 100) === 10000, 'melee equipped item spell requires its current spell owner')
    if ((s.claim.context.flags & 0x40000) !== 0) {
      const weapon = read.worn(1004)
      if (weapon)
        originalWeaponRange({
          objectType: () => read.intField(weapon, 0x14f),
          field: key => read.intField(weapon, key),
          complexity: () => read.intField(weapon, 0x60),
          wearerType: () => read.intField(s.pair.actor, 0x14f),
          aptitude: () => {
            throw Object.assign(new Error('4CBAD0 melee range aptitude requires its effective stat owner'), {
              code: 'UNSUPPORTED_ORIGINAL_NATIVE_MELEE_RANGE',
            })
          },
        })
    }
    //4CBAD0 followed by4CBE70, preserving each ordered equipment lookup.
    for (let slot = 1000; slot <= 1008; slot++) {
      const item =
        s.claim.target === s.pair.actor
          ? read.worn(slot as AuthorityOriginalSourceAttackWornSlot)
          : read.targetWorn(slot as AuthorityOriginalSourceAttackWornSlot)
      if (item) emptyItemSpells(item)
    }
    for (let slot = 1000; slot <= 1008; slot++) {
      const item = read.worn(slot as AuthorityOriginalSourceAttackWornSlot)
      if (item) {
        emptyItemSpells(item)
        emptyItemSpells(item)
        if ((s.claim.context.flags & 0x40000) !== 0 && item.sourcePath === s.claim.context.weaponId)
          emptyItemSpells(item)
      }
    }
    const weapon = read.worn(1004)
    check((weapon?.sourcePath ?? null) === s.claim.context.weaponId, 'melee tail equipment changed')
    const material = (id: string) => {
      s.current()
      check(id === s.claim.target.sourcePath, 'actual melee material target required')
      return read.intField(s.claim.target, 0x1e)
    }
    if (weapon)
      originalWeaponMaterialInjury(
        {
          guard: body => draft.guard(body),
          material,
          complexity: id => {
            s.current()
            check(id === weapon.sourcePath, 'actual melee material weapon required')
            return read.intField(weapon, 0x60)
          },
          useAidFragment: id => {
            s.current()
            check(id === weapon.sourcePath, 'actual melee material weapon ART required')
            return read.intField(weapon, 0x5f)
          },
          applyInjury: () => {
            throw Object.assign(
              new Error(
                '4B5580 positive weapon material injury requires its HP-damage, destruction and report owners',
              ),
              { code: 'UNSUPPORTED_ORIGINAL_WEAPON_MATERIAL_INJURY' },
            )
          },
        },
        s.claim.context,
      )
    else
      originalUnarmedMaterialInjury(
        {
          guard: body => draft.guard(body),
          material,
          currentHp: id => {
            s.current()
            check(id === s.pair.actor.sourcePath, 'actual unarmed injury source required')
            return read.resources(s.pair.actor).hitPoints
          },
          applyInjury: () => {
            throw Object.assign(
              new Error('4B5580 positive unarmed material injury requires its HP-damage and report owners'),
              { code: 'UNSUPPORTED_ORIGINAL_UNARMED_MATERIAL_INJURY' },
            )
          },
        },
        s.claim.context,
      )
  })
  s.current()
}

export function _m_npcSelfMeleeDamageClaim(_self: AuthorityOriginalSpellWorld, 
  coordinator: AuthorityNativeNpcDamage,
  context: OriginalCombatContext,
  prepared: Extract<OriginalDamagePreparation, { status: 'prepared' }>,
  draft: ScriptTransactionDraft,
) {
  const { options: o } = _self._p_scope(),
    claim = _self._p_npcSelfMeleeDamage,
    w = _self._p_animationWork,
    pair = _self._p_sourceAttack
  check(
    claim &&
      pair &&
      w &&
      claim.coordinator === coordinator &&
      claim.context === context &&
      claim.prepared === prepared &&
      claim.draft === draft &&
      claim.work === w &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft &&
      !claim.claimed,
    'actual unclaimed secondary self-hit damage required',
  )
  claim.validate()
  _self._p_assertNpcAttackCell(claim.row, w.plan.cells())
  check(
    claim.row.pins[0]?.actor.deref() === o.target &&
      claim.row.pins[1]?.actor.deref() === o.player &&
      context.attackerId === o.target.sourcePath &&
      context.targetId === o.target.sourcePath &&
      context.originalTargetId === o.player.sourcePath &&
      (context.flags & 10) === 10,
    'actual self-hit recipient and original victim required',
  )
  return withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, read => {
    check(
      read === claim.read && read.actor() === pair.actor && read.target() === o.target,
      'actual self-hit Source tuple required',
    )
    claim.validate()
    claim.claimed = true
    const current = () => {
      check(
        _self._p_npcSelfMeleeDamage === claim && _self._p_animationWork === w && w.phase === 'preparing' && claim.claimed,
        'self-hit damage invocation ended',
      )
      claim.validate()
    }
    return animationFreeze({
      actor: o.target,
      attacker: o.target,
      resources: o.resources,
      critterFlags: claim.critterFlags,
      readPcLeader: () => {
        current()
        return claim.readPcLeader()
      },
      afterSetters: (value: AuthorityNativeNpcDamageApplication) => {
        current()
        claim.afterSetters(value)
      },
    })
  })
}

export function _m_pcSelfMeleeDamageOwners(_self: AuthorityOriginalSpellWorld, coordinator: AuthoritySourcePcScriptDamage, token: object, draft: ScriptTransactionDraft) {
  const { options: o } = _self._p_scope(),
    claim = _self._p_pcSelfMeleeDamage,
    w = _self._p_animationWork,
    inv = _self._p_pcStrikeInvocation
  check(
    claim &&
      w &&
      inv &&
      claim.coordinator === coordinator &&
      claim.token === token &&
      claim.draft === draft &&
      claim.work === w &&
      claim.row === inv.cell &&
      claim.releaseToken === inv.token &&
      inv.work === w &&
      inv.draft === draft &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft &&
      !claim.claimed,
    'actual unclaimed player self-hit damage invocation required',
  )
  claim.validate()
  const context = claim.context
  check(
    context.attackerId === o.player.sourcePath &&
      context.targetId === o.player.sourcePath &&
      context.originalTargetId === o.target.sourcePath &&
      context.field30Id === o.player.sourcePath &&
      context.weaponId === null &&
      (context.flags & 10) === 10,
    'actual player self-hit and retained original victim required',
  )
  claim.claimed = true
  const current = () => {
    check(
      _self._p_pcSelfMeleeDamage === claim &&
        _self._p_animationWork === w &&
        _self._p_pcStrikeInvocation === inv &&
        w.phase === 'preparing' &&
        claim.claimed,
      'player self-hit damage invocation ended',
    )
    claim.validate()
  }
  return animationFreeze({
    manager: o.manager,
    map: o.map,
    player: o.player,
    scripts: o.scripts,
    resources: o.resources,
    ownership: o.ownership,
    attacker: o.player,
    weapon: null,
    context,
    weaponFlags: () => {
      current()
      return claim.weaponFlags()
    },
    criticalEffects: () => {
      current()
      claim.criticalEffects()
    },
    difficulty: () => {
      current()
      return claim.difficulty()
    },
    knockdown: () => {
      current()
      claim.knockdown()
      current()
    },
  })
}

export function _m_npcPcMeleeDamageOwners(_self: AuthorityOriginalSpellWorld, coordinator: AuthoritySourcePcScriptDamage, token: object, draft: ScriptTransactionDraft) {
  const { options: o } = _self._p_scope(),
    claim = _self._p_npcPcMeleeDamage,
    pair = _self._p_sourceAttack,
    w = _self._p_animationWork
  check(
    claim &&
      pair &&
      claim.coordinator === coordinator &&
      claim.token === token &&
      claim.draft === draft &&
      claim.work === w &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft,
    'actual selected NPC-to-PC melee damage invocation required',
  )
  claim.validate()
  _self._p_assertNpcAttackCell(claim.row, w.plan.cells())
  check(
    claim.row.pins[0]?.actor.deref() === o.target && claim.row.pins[1]?.actor.deref() === o.player,
    'actual retained counterattack damage pair required',
  )
  return withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, read => {
    check(
      read === claim.read && read.actor() === pair.actor && read.target() === o.target,
      'actual counterattack metadata Source tuple required',
    )
    const weapon = read.targetWorn(1004),
      context = claim.context
    check(
      context.attackerId === o.target.sourcePath &&
        context.targetId === o.player.sourcePath &&
        context.weaponId === (weapon?.sourcePath ?? null),
      'actual initialized NPC-to-PC damage context required',
    )
    claim.validate()
    const current = () => {
      check(
        _self._p_npcPcMeleeDamage === claim && _self._p_animationWork === w && w.phase === 'preparing',
        'secondary damage effect invocation expired',
      )
      claim.validate()
    }
    return animationFreeze({
      manager: o.manager,
      map: o.map,
      player: o.player,
      scripts: o.scripts,
      resources: o.resources,
      ownership: o.ownership,
      inputs: pair.inputs,
      metadataActor: pair.actor,
      attacker: o.target,
      weapon,
      context,
      criticalEffects: () => {
        current()
        claim.criticalEffects()
        current()
      },
      knockdown: () => {
        current()
        _self._p_requestPcIncomingKnockdown(
          o.target,
          context,
          draft,
          current,
          slot => {
            current()
            return read.targetWorn(slot)
          },
          item => {
            current()
            return read.intField(item, 100)
          },
        )
        current()
      },
    })
  })
}

export function _m_nativeMeleeDamageOwners(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  coordinator: import('../AuthoritySourcePcScriptDamage').default,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
) {
  _self._p_scope()
  const active = _self._p_nativeMeleeDamage
  check(
    active &&
      active.native === native &&
      active.coordinator === coordinator &&
      active.token === token &&
      active.draft === draft,
    'actual melee damage application owner required',
  )
  const s = _self._p_nativeMeleeSource(native, token, draft, 'damage')
  check(s.claim === active.claim, 'actual melee damage claim changed')
  return withAuthorityOriginalSourceAttackActiveInputs(s.pair.inputs, _self, draft, read => {
    const weapon = read.worn(1004)
    check(
      s.claim.context.weaponId === (weapon?.sourcePath ?? null) &&
        read.intField(s.pair.actor, 0x14f) === 16 &&
        read.intField(s.o.player, 0x14f) === 15,
      'actual Source melee weapon/attacker/PC required',
    )
    s.current()
    return animationFreeze({
      manager: s.o.manager,
      map: s.o.map,
      player: s.o.player,
      scripts: s.o.scripts,
      resources: s.o.resources,
      ownership: s.o.ownership,
      inputs: s.pair.inputs,
      attacker: s.pair.actor,
      weapon,
      context: s.claim.context,
    })
  })
}

export function _m_applyPcIncomingMeleeKnockdown(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  coordinator: AuthoritySourcePcScriptDamage,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  const actual = animationApply(nativeMeleeDamageOwners, _self, [native, coordinator, token, draft]) as ReturnType<
      AuthorityOriginalSpellWorld['nativeMeleeDamageOwners']
    >,
    pair = _self._p_sourceAttack
  check(
    pair && actual.attacker === pair.actor && actual.player === _self._p_scope().options.player,
    'actual primary NPC incoming knockdown required',
  )
  const current = () => {
    const next = animationApply(nativeMeleeDamageOwners, _self, [native, coordinator, token, draft]) as typeof actual
    check(
      next.context === actual.context && next.attacker === actual.attacker,
      'incoming native damage claim changed',
    )
  }
  _self._p_requestPcIncomingKnockdown(
    actual.attacker,
    actual.context,
    draft,
    current,
    slot =>
      withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, read => {
        current()
        check(
          read.actor() === actual.attacker && read.target() === actual.player,
          'actual incoming equipment Source pair required',
        )
        return read.worn(slot)
      }),
    item =>
      withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, read => {
        current()
        return read.intField(item, 100)
      }),
  )
}

export function _m__p_applyNativeSelfMelee(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  const s = _self._p_nativeMeleeSource(native, token, draft, 'damage'),
    actor = s.pair.actor,
    packet = s.claim.context,
    server = npcCaptureLive(s.pair.server)
  check(
    server && s.claim.criticalMiss && s.claim.target === actor && !_self._p_nativeSelfMeleeDamage,
    'actual exclusive Native critical-miss self-hit required',
  )
  let applied = false
  withAuthorityOriginalSourceAttackActiveInputs(s.pair.inputs, _self, draft, read => {
    const weapon = read.worn(1004),
      known = new Map<string, AuthorityEntity>([[actor.sourcePath, actor]])
    if (weapon) known.set(weapon.sourcePath, weapon)
    check((weapon?.sourcePath ?? null) === packet.weaponId, 'actual self-hit weapon required')
    const entity = (id: string | null) => {
        check(id !== null && known.has(id), 'actual self-hit operand required')
        return known.get(id)!
      },
      field = (id: string | null, key: number) => {
        s.current()
        return readAuthorityOriginalNativeMeleeField(native, _self, token, draft, entity(id), key)
      },
      missing = (name: string): never => {
        throw Object.assign(new Error('Original Native self-hit: ' + name), {
          code: 'UNSUPPORTED_ORIGINAL_NATIVE_SELF_HIT',
          selfHit: {
            flags: packet.flags,
            damageFlags: packet.damageFlags,
            hitLocation: packet.hitLocation,
            damage: [...packet.damage],
          },
        })
      }
    const host: OriginalDamagePreparationHost = {
      guard: body => draft.guard(body),
      processingAllowed: () => {
        s.current()
        check(_self._p_attackRangedEnvironment.multiplayerFlags === 0, 'actual self-hit authority environment required')
        return true
      },
      forwardDamage: () => missing('legacy forwarding requires its network owner'),
      multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
      intField: field,
      takingDamage: () =>
        runOriginalTakingDamageHook(s.o.scripts.engine, draft, () => {
          check(!_self._p_nativeMeleeScript, 'nonreentrant self-hit TakingDamage23 required')
          _self._p_nativeMeleeScript = { native, token, draft, claim: s.claim, takingDamage: true }
          try {
            return invokeAuthorityNativeMeleeTakingDamage(s.o.scripts, _self, draft)
          } finally {
            _self._p_nativeMeleeScript = null
          }
        }),
      criticalEffects: value => {
        check(value === packet, 'actual self-hit critical context required')
        resolveAuthorityOriginalNativeMeleeCritical(native, _self, token, draft)
      },
      resolveResistance: value => {
        check(value === packet, 'actual self-hit resistance context required')
        if (
          (packet.damageFlags & 0x1000000) !== 0 ||
          (weapon && field(weapon.sourcePath, 0x14f) === 5 && (field(weapon.sourcePath, 0x70) & 0x80) !== 0)
        )
          return
        for (let i = 0; i < 5; i++) {
          const kind = ORIGINAL_DAMAGE_RESISTANCE_ORDER[i]!,
            terms = () => readAuthorityResourceSourceNpcResistanceSource(s.o.resources, actor, kind, draft),
            resistance = originalDamageResistance(
              {
                guard: body => draft.guard(body),
                intField: field,
                intArrayField: (id, key, index) =>
                  id === actor.sourcePath
                    ? (check(key === 0x1f && index === kind, 'actual self-hit resistance cell required'),
                      terms().base)
                    : read.intArrayField(entity(id), key, index),
                worn: (id, slot) => {
                  check(id === actor.sourcePath, 'actual self-hit armor wearer required')
                  const item = read.worn(slot as AuthorityOriginalSourceAttackWornSlot)
                  if (item) known.set(item.sourcePath, item)
                  return item?.sourcePath ?? null
                },
                armorMagicAllowed: () => missing('restricted armor magic needs its current spell owner'),
                adjustedMagicValue: (id, wearer, value) => {
                  check(wearer === actor.sourcePath, 'actual self-hit magic wearer required')
                  return originalItemAdjustedMagicValue(
                    {
                      complexity: () => field(id, 0x60),
                      wearerType: () => field(wearer, 0x14f),
                      aptitude: () => missing('armor aptitude needs its effective stat owner'),
                    },
                    value,
                  )
                },
                constitution: () => readAuthorityResourceSourceNpcConstitution(s.o.resources, actor, draft),
                foldResistance: (id, index, value) => {
                  check(id === actor.sourcePath && index === kind, 'actual self-hit effect fold required')
                  return foldOriginalResourceEffects(value, index, terms().effects)
                },
              },
              actor.sourcePath,
              kind,
            )
          if (resistance > 0)
            packet.damage[i] = (packet.damage[i]! - Math.trunc(Math.imul(packet.damage[i]!, resistance) / 100)) | 0
        }
      },
      attackerIsPc: id => field(id, 0x14f) === 15,
      difficulty: () => missing('PC difficulty requires its actual policy'),
      currentHp: id => {
        check(id === actor.sourcePath, 'actual self-hit HP reader required')
        return read.resources(actor).hitPoints
      },
    }
    const prepared = prepareOriginalImpactDamage(host, packet)
    s.current()
    if (prepared.status !== 'prepared') return
    if ((prepared.effectFlags & ~0x38) !== 0)
      missing(
        'critical status/equipment effects require their defining operation owners; effectFlags=' +
          prepared.effectFlags,
      )
    check((packet.flags & 0x80000) === 0, 'self-hit early effect requires its actual effect owner')
    const owner = (
        require('../AuthorityServer') as typeof import('../AuthorityServer')
      ).readAuthorityNativeRunningFatigueCoordinator(server, _self, actor),
      critterFlags = field(actor.sourcePath, 0xda)
    _self._p_nativeSelfMeleeDamage = { native, token, draft, claim: s.claim, owner, prepared, critterFlags }
    try {
      applyAuthorityNativeSelfMeleeDamage(owner, _self, native, token, draft)
      s.current()
    } finally {
      _self._p_nativeSelfMeleeDamage = null
    }
    applied = true
  })
  if (applied) {
    _self._p_runNativeSelfMeleeAi(native, token, draft)
    _self._p_nativeMeleeItemTails(native, token, draft)
  }
}
