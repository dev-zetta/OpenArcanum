import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readAuthorityResourceOriginalNpcDeath,
} from '../AuthorityResources'
import {
  snapshotAuthorityBloodBodies,
} from '../AuthorityBloodBirths'
import {
  snapshotAuthorityProjectileBodies,
} from '../AuthorityProjectileBirths'
import {
  readAuthorityOriginalAttackPayloadStatus,
} from '../AuthorityOriginalAttackPayload'
import AuthorityOriginalAttackNative, {
  readAuthorityOriginalAttackNativeActorState,
  assertAuthorityOriginalAttackNativeCanDispose,
} from '../AuthorityOriginalAttackNative'

import {
  readOriginalPickupCounter,
} from '../OriginalPickupCounter'
import AuthorityOriginalActorAnimation from '../AuthorityOriginalActorAnimation'
import type Entity from '../../../shared/entity/Entity'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import Manager, {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import AuthorityOriginalNpcPlanningBudget from '../AuthorityOriginalNpcPlanningBudget'
import OriginalAnimationScheduler, {
  beginOriginalAnimationScheduler,
  readOriginalAnimationSchedulerCells,
  snapshotOriginalAnimationScheduler,
  checkpointOriginalAnimationScheduler,
  type OriginalAnimationCellKey,
  type OriginalAnimationLane,
  type OriginalAnimationPhysicalScratch,
} from '../OriginalAnimationScheduler'
import type {
  OriginalNotificationReference,
} from '../OriginalNotificationReferences'
import {
  snapshotAuthorityOriginalNativePcMotion,
} from '../AuthorityOriginalPcMotion'
import type {
  StagedEntityRegistration,
} from '../../../shared/entity/Manager'
import type {
  PreparedAuthoritySpatialMoves,
} from '../AuthoritySpatialOperations'
import {
  readAuthorityResourceActor,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidateMember,
} from '../AuthorityRuntimeReferences'
import type {
  AuthorityReferenceUniverse,
} from '../AuthorityReferenceUniverse'
import {
  prepareAuthorityRuntimeReferenceCapturedUniverse,
  withAuthorityRuntimeReferenceCapturedUniverse,
  assertAuthorityRuntimeReferenceCapturedUniverseJoined,
  assertAuthorityRuntimeReferenceCapturedUniverseBeforeRevision,
  prepareAuthorityRuntimeReferenceCapturesCommit,
  assertAuthorityRuntimeReferenceCapturesCommitJoined,
  type AuthorityRuntimeCaptureBatch,
  type AuthorityRuntimeReferenceCaptureSupplierReview,
} from '../AuthorityRuntimeReferences'
import {
  peekAuthorityOriginalNativePcAid,
} from '../AuthorityOriginalCurrentAid'
import {
  assertAuthorityOriginalSourcePcFateCheckpointable,
} from '../AuthorityOriginalSpellHealModifiers'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
import AuthorityOriginalItemSpellBackend, {
  readAuthorityOriginalPrivateItemEligibility,
  readAuthorityOriginalPrivateItemEligibilities,
  readAuthorityOriginalRegisteredItemEligibility,
  readAuthorityOriginalRegisteredItemEligibilities,
} from '../AuthorityOriginalItemSpellBackend'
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
import AuthorityOriginalSpellCasting, {
  assertAuthorityOriginalCastingSourceBackend as pairCasting,
  assertAuthorityOriginalCastingSourceGoalPolicy as castingGoalPolicy,
  bindAuthorityOriginalCastingAnimationScheduler,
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
  animationAssertDraft,
  animationFreeze,
  animationReferenceHandle,
  animationReferenceRow,
  animationWeakGet,
  animationWeakSet,
  budgetBegin,
  budgetCapture,
  budgetCheckpoint,
  budgetDiscard,
  budgetReleaseCheckpoint,
  budgetReplace,
  budgetRewind,
  budgetSearch,
  budgetSnapshot,
  budgetView,
  check,
  nativeActorImageKey,
  nativeBloodImageKey,
  nativeBodyImageKey,
  nativePcMotionImageKey,
  npcAppend,
  npcCaptureErrorAppend,
  npcCaptureErrors,
  npcCaptureFaultIs,
  npcCaptureLive,
  npcCaptureRevocableSupplierReview,
  npcCaptureSetAdd,
  npcCaptureSetDelete,
  npcCaptureSetHas,
  npcCaptureSetSize,
  npcCaptureWeakDelete,
  npcCaptureWeakGet,
  npcCaptureWeakRefCtor,
  npcCaptureWeakSet,
  npcClear,
  npcOwnerGet,
  npcOwnerSet,
  npcSize,
  type AnimationRegistration,
  type AnimationWork,
  type AuthorityOriginalNpcMovementRow,
  type Casting,
  type NpcCaptureSupplierCell,
  type NpcMotionOwner,
  type NpcRegistrationCapturePin,
  type NpcRegistrationCaptureWork,
  type Operation,
  type PreparedAuthorityOriginalNpcCapturedUniverseWorld,
} from './support'
import {
  assertNpcRunQueue,
  attackNativeMetadata,
  npcCaptureDiscard,
  npcCaptureHandle,
  npcCapturePrepare,
  pcCombatCommandServices,
  pcCombatExit,
  pcStrikeServices,
} from '../AuthorityOriginalSpellWorld'

export function _m__p_nativeAttackRestoreStep(_self: AuthorityOriginalSpellWorld, token: object, operation: Operation | 'rollbackComplete'): void {
  check(
    !_self._p_nativeAttackRestoreTransitioning && !_self._p_nativeAttackRestorePreparing,
    'native attack restore transition is nonreentrant',
  )
  _self._p_nativeAttackRestoreTransitioning = true
  try {
    const w = _self._p_nativeAttackRestore
    if (!w) {
      check(operation === 'discard' && _self._p_retiredNativeAttackRestores.has(token), 'native attack restore expired')
      return
    }
    check(
      w.token === token && w.common && w.attack && _self._p_sourceAttack?.native === w.native,
      'foreign native attack restore',
    )
    const release = (published = false) => {
      if (published) _self._p_disposeNativeRosters(w.beforeRosters)
      else if (w.afterRosters) _self._p_disposeNativeRosters(w.afterRosters)
      if (_self._p_animationRestore?.generation === w.generation) {
        _self._p_animationRestore.budget?.discard()
        _self._p_animationRestore = null
      }
      _self._p_retiredNativeAttackRestores.add(token)
      _self._p_nativeAttackRestore = null
    }
    if (operation === 'preflightApply') {
      check(w.phase === 'prepared', 'native attack restore apply replay')
      _self._p_nativeRosterPrefix(w)
      w.corpseFlags!.preflightApply()
      w.common.preflightApply()
      w.attack.preflightApply()
      return
    }
    if (operation === 'apply') {
      check(w.phase === 'prepared', 'native attack restore apply replay')
      readAuthorityOriginalSourceRestore(w.generation, _self._p_animationOwners(), 'installed')
      _self._p_nativeRosterPrefix(w)
      w.phase = 'applying'
      w.corpseStarted = true
      w.corpseFlags!.apply()
      w.commonStarted = true
      w.common.apply()
      w.attackStarted = true
      w.attack.apply()
      w.afterRosters = _self._p_prepareRestoredNativeRosters(w)
      _self._p_installNativeRosters(w.afterRosters)
      w.rostersApplied = true
      _self._p_verifyRestoredNativeRosters(w)
      _self._p_sourceCombat = w.image.combat
      _self._p_npcImpactMemory = w.afterNpcMemory
      _self._p_npcReactions = w.afterNpcReactions
      _self._p_npcExperience = w.afterNpcExperience
      w.phase = 'applied'
      return
    }
    if (operation === 'preflightRollback') {
      check(
        w.phase !== 'undone' && !w.overlayPublished,
        'native attack restore undo replay or already published overlay',
      )
      _self._p_nativeRosterPrefix(w)
      if (w.rostersApplied) _self._p_verifyRestoredNativeRosters(w)
      if (w.attackStarted) w.attack.preflightRollback()
      if (w.commonStarted) w.common.preflightRollback()
      w.corpseFlags!.preflightRollback()
      return
    }
    if (operation === 'rollback') {
      check(
        w.phase !== 'undone' && !w.overlayPublished,
        'native attack restore undo replay or already published overlay',
      )
      // The payload's pins/keys are rewound while the candidate scheduler and
      // outer References still exist. Unstarted payloads retain their barrier.
      _self._p_nativeRosterPrefix(w)
      w.attack.rollback()
      _self._p_installNativeRosters(w.beforeRosters)
      w.rostersApplied = false
      w.common.rollback()
      w.corpseFlags!.rollback()
      _self._p_sourceCombat = w.beforeCombat
      _self._p_npcImpactMemory = w.beforeNpcMemory
      _self._p_npcReactions = w.beforeNpcReactions
      _self._p_npcExperience = w.beforeNpcExperience
      w.phase = 'undone'
      return
    }
    if (operation === 'rollbackComplete') {
      check(w.phase === 'undone', 'native attack restore outer undo required')
      w.attack.rollbackComplete()
      w.common.rollbackComplete()
      release()
      return
    }
    if (operation === 'publish') {
      check(
        w.phase === 'applied' && w.overlayPublished,
        'publish actual native overlay restoration before native goals',
      )
      _self._p_verifyRestoredNativeRosters(w)
      if (w.projectileOwner) {
        const bodies = snapshotAuthorityProjectileBodies(w.projectileOwner)
        check(
          bodies.identityFloor >= w.image.projectileBodies.identityFloor &&
            nativeBodyImageKey(bodies, false) === nativeBodyImageKey(w.image.projectileBodies, false),
          'publish body restoration before native goals',
        )
      }
      if (w.bloodOwner) {
        const bodies = snapshotAuthorityBloodBodies(w.bloodOwner)
        check(
          w.image.bloodBodies &&
            bodies.identityFloor >= w.image.bloodBodies.identityFloor &&
            nativeBloodImageKey(bodies, false) === nativeBloodImageKey(w.image.bloodBodies, false),
          'publish blood body restoration before native goals',
        )
      }
      const { owned, options: o } = _self._p_scope()
      const pc = peekAuthorityOriginalNativePcAid(owned.aid, _self, w.native),
        savedPc = w.image.pcAid,
        fidget = savedPc.fidget
          ? _self._p_animationRestore!.receipt.cells.find(
              c =>
                c.slot === savedPc.fidget!.slot &&
                c.generation === savedPc.fidget!.generation &&
                c.allocationSerial === savedPc.fidget!.allocationSerial,
            )
          : null
      const stun = savedPc.stun
        ? _self._p_animationRestore!.receipt.cells.find(
            c =>
              c.slot === savedPc.stun!.slot &&
              c.generation === savedPc.stun!.generation &&
              c.allocationSerial === savedPc.stun!.allocationSerial,
          )
        : null
      const strike = savedPc.strike
        ? _self._p_animationRestore!.receipt.cells.find(
            c =>
              c.slot === savedPc.strike!.slot &&
              c.generation === savedPc.strike!.generation &&
              c.allocationSerial === savedPc.strike!.allocationSerial &&
              c.lane === 'attack' &&
              c.subject === o.player.sourcePath,
          )
        : null
      const knockdown = savedPc.knockdown
        ? _self._p_animationRestore!.receipt.cells.find(
            c =>
              c.slot === savedPc.knockdown!.slot &&
              c.generation === savedPc.knockdown!.generation &&
              c.allocationSerial === savedPc.knockdown!.allocationSerial &&
              c.lane === 'knockdown' &&
              c.subject === o.player.sourcePath,
          )
        : null
      if (savedPc.prone)
        check(
          pc.knockdownCell === _self._p_restoredProneKeys.get(w) && pc.prone === savedPc.knockdown && !knockdown,
          'publish actual retired prone origin before native goals',
        )
      else
        check(
          pc.prone === null &&
            pc.knockdownCell === (knockdown?.key ?? null) &&
            (!knockdown || _self._p_pcActions.some(row => row.kind === 'knockdown' && row.common.key === knockdown.key)),
          'publish actual native PC knockdown word restoration before native goals',
        )
      check(
        pc.strikeCell === (strike?.key ?? null),
        'publish actual native PC strike word restoration before native goals',
      )
      check(pc.stunCell === (stun?.key ?? null), 'publish actual native PC stun word restoration before native goals')
      check(
        pc.deathCell === (w.image.pcDeath?.aidBound ? w.deathKey : null),
        'publish actual native PC death word restoration before native goals',
      )
      check(
        pc.word === savedPc.currentAid && pc.revision === savedPc.revision && pc.fidgetCell === (fidget?.key ?? null),
        'publish actual native PC word restoration before native goals',
      )
      check(
        nativePcMotionImageKey(snapshotAuthorityOriginalNativePcMotion(_self._p_pcMotion!, _self, w.native)) ===
          nativePcMotionImageKey(w.image.pcMotion),
        'publish actual native PC motion restoration before native goals',
      )
      check(
        nativeActorImageKey(readAuthorityOriginalAttackNativeActorState(w.native, _self._p_sourceAttack!.actor)) ===
          nativeActorImageKey(w.image.actorWords),
        'publish actual native actor restoration before native goals',
      )
      if (w.image.npcDeath) {
        const saved = w.image.npcDeath,
          actual = readAuthorityResourceOriginalNpcDeath(o.resources, o.target)
        check(
          actual?.result === _self._p_npcDeath?.result &&
            _self._p_actorAnimation?.readPose(o.target)?.currentAid === saved.currentAid,
          'publish actual NPC Resource/body restoration before death goals',
        )
      }
      const damageActors = _self._p_damageCells.map(row => {
        const actor = row.actor.deref()
        check(
          actor && actor === _self._p_damageActor(row.actorId),
          'restored native damage actor expired before publication',
        )
        return {
          actor,
          effectId: row.effectId,
          definitionId: row.state.data.definitionId,
          foreIndex: row.state.data.foreIndex,
          started: (row.state.data.flags & 0x40) !== 0 && row.state.data.foreIndex >= 0,
        }
      })
      animationApply(damageOverlayRestore, owned.pool, [_self, _self._p_damageOverlayGrant, damageActors])
      w.attack.publish()
      w.common.publish()
      w.corpseFlags!.publish?.()
      release(true)
      return
    }
    if (w.phase === 'undone') return
    check(w.phase === 'prepared', 'undo native attack restore before discard')
    w.attack.discard()
    w.common.discard()
    w.corpseFlags!.discard()
    release()
  } finally {
    _self._p_nativeAttackRestoreTransitioning = false
  }
}

export function _m__p_assertAttackCheckpointIdle(_self: AuthorityOriginalSpellWorld): void {
  const o = _self._p_scope().options,
    standaloneDeath =
      !!_self._p_pcCombatServer &&
      !_self._p_sourceAttack &&
      readAuthorityResourceActor(o.resources, o.player).life === 'dead'
  if (standaloneDeath) _self.assertStandalonePcDeathCheckpointable()
  else
    check(
      _self._p_deaths.length === 0 && _self._p_blood.length === 0,
      'death and blood require their defining checkpoint serialization',
    )
  check(_self._p_damageCells.length === 0, 'active native damage animation checkpoint lifecycle is not implemented')
  assertAuthorityOriginalSourcePcFateCheckpointable(_self._p_scope().owned.modifiers)
  check(
    _self._p_pcActions.length === 0 ||
      (!_self._p_sourceAttack && _self._p_pcActions.every(row => row.kind === 'pc-turn' && row.state.process === null)),
    'PC action requires its defining checkpoint owner',
  )
  if (
    !standaloneDeath &&
    !_self._p_sourceAttack &&
    _self._p_pcCombatServer &&
    (_self._p_sourceCombat.pcCritterFlags !== 0 || _self._p_fidgets.length > 0)
  )
    _self._p_sourcePcCombatCheckpoint()
  else check(_self._p_fidgets.length === 0, 'active original fidget goals need their versioned checkpoint payload')
  const row = _self._p_sourceAttack
  if (!row) return
  const s = readAuthorityOriginalAttackPayloadStatus(row.payload)
  check(!s.active && !s.pending, 'active Source Attack is not yet a versioned checkpoint payload')
  check(
    readAuthorityOriginalAttackNativeActorState(row.native, row.actor).revision === 0,
    'changed native Source actor words require their versioned checkpoint recipe',
  )
}

export function _m_readNpcPickupCounter(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft,
): number {
  const { options: o, owned } = _self._p_scope()
  readOriginalPickupCounter(_self._p_pickupCounter.counter)
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  _self._p_runForQueue(queue)
  readAuthorityOriginalNpcRunGoalSlot(queue, _self, draft)
  animationApply(assertNpcRunQueue, _self, [queue, expected, draft, 'live'])
  readAuthorityOriginalNpcRunGoalSlot(queue, _self, draft)
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  check(_self._p_options === o && _self._p_owned === owned, 'Source pickup world changed during Queue review')
  return readOriginalPickupCounter(_self._p_pickupCounter.counter)
}

export function _m_readPrivateInventoryItemUseEligibility(_self: AuthorityOriginalSpellWorld, 
  target: AuthorityEntity,
  spellId: 150 | 189 = 150,
): ReturnType<AuthorityOriginalItemSpellBackend['readUseEligibility']> {
  const { owned } = _self._p_scope(),
    work = _self._p_restore
  if (!work) return readAuthorityOriginalPrivateItemEligibility(owned.backend, target, spellId)
  check(
    work.phase === 'applied' &&
      work.generation &&
      work.applied.has(work.last) &&
      !_self._p_preparing &&
      !_self._p_transitioning,
    'complete applied Source registry required for private inventory projection',
  )
  return _self._p_normalOperation(work, () =>
    readAuthorityOriginalRegisteredItemEligibility(owned.backend, work.generation!, target, spellId),
  )
}

export function _m_readPrivateInventoryItemUseEligibilities(_self: AuthorityOriginalSpellWorld, 
  requests: readonly { target: AuthorityEntity; spellId: 150 | 189 }[],
): ReturnType<AuthorityOriginalItemSpellBackend['readUseEligibilities']> {
  const { owned } = _self._p_scope(),
    work = _self._p_restore
  if (!work) return readAuthorityOriginalPrivateItemEligibilities(owned.backend, requests)
  check(
    work.phase === 'applied' &&
      work.generation &&
      work.applied.has(work.last) &&
      !_self._p_preparing &&
      !_self._p_transitioning,
    'complete applied Source registry required for private inventory projection',
  )
  return _self._p_normalOperation(work, () =>
    readAuthorityOriginalRegisteredItemEligibilities(owned.backend, work.generation!, requests),
  )
}

export function _m_bindSourceCasting(_self: AuthorityOriginalSpellWorld, casting: AuthorityOriginalSpellCasting): void {
  check(
    !_self._p_casting &&
      !_self._p_preparing &&
      !_self._p_restore &&
      !_self._p_transitioning &&
      !_self._p_loadingPcMotion &&
      _self._p_reads === 0,
    'quiescent unbound Source casting policy required',
  )
  const { options: o, owned } = _self._p_scope()
  _self._p_transitioning = true
  try {
    pairCasting(casting, owned.backend)
    castingGoalPolicy(casting, owned.backend)
    check(
      _self._p_options === o && _self._p_owned === owned && !_self._p_casting,
      'source world changed during casting policy binding',
    )
    _self._p_casting = casting
    _self._p_animation = new OriginalAnimationScheduler()
    _self._p_npcPlanningBudget = new AuthorityOriginalNpcPlanningBudget(o.scripts.engine)
    _self._p_castingAnimationGrant = {}
    bindAuthorityOriginalCastingAnimationScheduler(casting, _self, _self._p_castingAnimationGrant)
  } finally {
    _self._p_transitioning = false
  }
}

export function _m_npcMovementRows(_self: AuthorityOriginalSpellWorld): readonly AuthorityOriginalNpcMovementRow[] {
  _self._p_scope()
  const rows = _self._p_npcRows(),
    out: AuthorityOriginalNpcMovementRow[] = []
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!
    npcAppend(
      out,
      animationFreeze({
        actor: row.actor,
        motion: row.motion,
        inputs: row.inputs,
        queue: row.run?.queue ?? null,
        route: row.run?.options.route ?? null,
        options: row.run?.options ?? null,
      }),
    )
  }
  return animationFreeze(out)
}

export function _m__p_animationOwner(_self: AuthorityOriginalSpellWorld, lane: OriginalAnimationLane, owner: object, grant: object): OriginalAnimationScheduler {
  _self._p_scope()
  check(
    lane !== 'pc-move' &&
      lane !== 'pc-turn' &&
      lane !== 'death' &&
      lane !== 'blood' &&
      lane !== 'heal' &&
      lane !== 'fidget' &&
      lane !== 'damage' &&
      lane !== 'portal' &&
      lane !== 'item-use',
    'this lane requires its own defining World payload',
  )
  if (_self._p_animationFailure) throw _self._p_animationFailure
  const run = lane === 'run' ? _self._p_runForQueue(owner as AuthorityOriginalNpcRunQueue) : null,
    actual =
      lane === 'spell'
        ? _self._p_casting
        : lane === 'turn'
          ? _self._p_actorAnimation
          : lane === 'attack'
            ? _self._p_sourceAttack?.payload
            : run!.queue,
    issued =
      lane === 'spell'
        ? _self._p_castingAnimationGrant
        : lane === 'turn'
          ? _self._p_actorAnimationGrant
          : lane === 'attack'
            ? _self._p_sourceAttack?.grant
            : run!.grant
  check(
    _self._p_animation && actual === owner && issued && grant === issued,
    'genuine private animation owner binding required',
  )
  return _self._p_animation
}

export function _m__p_animationDraft(_self: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): AnimationWork {
  const { options: o } = _self._p_scope()
  check(
    _self._p_animation && !_self._p_animationRestore && !_self._p_nativeAttackRestorePreparing,
    'common animation owner is unavailable or restoring',
  )
  if (_self._p_animationFailure) throw _self._p_animationFailure
  animationAssertDraft.call(o.scripts.engine, draft)
  const old = _self._p_animationWork
  if (old) {
    check(old.draft.deref() === draft && old.phase === 'preparing', 'another animation draft is outstanding')
    return old
  }
  if (npcSize(_self._p_npcMotions)) _self._p_npcEnrollmentClosed = true
  const plan = beginOriginalAnimationScheduler(_self._p_animation),
    work: AnimationWork = {
      bloodBefore: _self._p_blood,
      bloodAfter: _self._p_blood,
      newBlood: [],
      bloodStatesBefore: _self._p_bloodStates,
      bloodStatesAfter: _self._p_bloodStates,
      bloodMotions: [],
      activeBloodMotion: null,
      bloodFreed: new Set(),
      draft: new WeakRef(draft),
      plan,
      beforeRevision: _self._p_animationRevision,
      portalsBefore: _self._p_portalRecords,
      portalsAfter: _self._p_portalRecords,
      damageBefore: _self._p_damageCells,
      damageAfter: _self._p_damageCells,
      newDamage: [],
      damageFreed: new Set(),
      projectileFreed: new Set(),
      projectileMotions: [],
      activeProjectileMotion: null,
      projectileStatesBefore: _self._p_projectileStates,
      projectileStatesAfter: _self._p_projectileStates,
      projectileDelayBefore: _self._p_projectileDefaultDelay,
      projectileDelayAfter: _self._p_projectileDefaultDelay,
      projectileSubmissions: [],
      npcAttackSubmissions: [],
      npcAttacksBefore: _self._p_npcAttackCells,
      npcAttacksAfter: _self._p_npcAttackCells,
      npcKnockdownBefore: _self._p_npcKnockdown,
      npcKnockdownAfter: _self._p_npcKnockdown,
      newNpcKnockdowns: [],
      npcDeathBefore: _self._p_npcDeath,
      npcDeathAfter: _self._p_npcDeath,
      newNpcDeaths: [],
      npcCorpse: null,
      deathsBefore: _self._p_deaths,
      deathsAfter: _self._p_deaths,
      newDeaths: [],
      deathBloodOrigin: null,
      stunsBefore: _self._p_stuns,
      stunsAfter: _self._p_stuns,
      newStuns: [],
      fidgetsBefore: _self._p_fidgets,
      fidgetsAfter: _self._p_fidgets,
      newFidgets: [],
      pcActionsBefore: _self._p_pcActions,
      pcActionsAfter: _self._p_pcActions,
      newPcActions: [],
      newPcActionPins: [],
      pcActionCaptures: null,
      portalCaptures: null,
      portalCaptureCells: [],
      combatBefore: _self._p_sourceCombat,
      combatAfter: _self._p_sourceCombat,
      npcMemoryBefore: _self._p_npcImpactMemory,
      npcMemoryAfter: _self._p_npcImpactMemory,
      npcReactionBefore: _self._p_npcReactions,
      npcReactionAfter: _self._p_npcReactions,
      npcExperienceBefore: _self._p_npcExperience,
      npcExperienceAfter: _self._p_npcExperience,
      before: plan.view(),
      beforeCells: plan.cells(),
      adapters: { spell: null, turn: null, attack: null, run: new NpcOwnerMap() },
      dirtyRuns: [],
      attackStaging: false,
      pcCorpse: null,
      pcDeathPresentation: animationFreeze([]),
      pcStunPresentation: animationFreeze([]),
      pcKnockdownPresentation: animationFreeze([]),
      pcStrikePresentation: animationFreeze([]),
      pcStrikeServices: null,
      pcCombatCommand: null,
      pcCombatCommandServices: null,
      pcStationaryServices: null,
      pcCombatCommandPresentation: animationFreeze([]),
      pcCombatExit: null,
      pcCombatExitPresentation: animationFreeze([]),
      pcFidgetPresentation: animationFreeze([]),
      pcAttackPresentation: animationFreeze([]),
      attackPresentation: null,
      attackPhysical: null,
      externalBefore: _self._p_npcExternalOrder,
      externalAfter: _self._p_npcExternalOrder,
      accepted: false,
      phase: 'preparing',
      receipt: null,
      appliedRevision: null,
      undoneRevision: null,
      budgetWork: null,
      budget: null,
    }
  _self._p_animationWork = work
  const weak = new WeakRef(_self)
  const abandon = () => {
    const self = weak.deref()
    if (self && self._p_animationWork === work && work.phase === 'preparing') {
      plan.discard()
      if (work.budgetWork) budgetDiscard.call(self._p_npcPlanningBudget!, work.budgetWork)
      work.phase = 'discarded'
      if (self._p_projectileRegistration?.work === work) self._p_projectileRegistration = null
      work.projectileSubmissions.length = 0
      self._p_releaseNpcAttackSubmissions(work)
      self._p_releaseDamageAllocations(work, false)
      self._p_releaseNewFidgets(work, false)
      self._p_releaseNewBlood(work, false)
      self._p_releasePcStuns(work, false)
      self._p_releaseNpcDeaths(work, false)
      self._p_releaseNpcKnockdowns(work, false)
      self._p_releaseDeaths(work, false)
      self._p_releasePcActions(work, false)
      work.adapters.spell = null
      work.adapters.turn = null
      work.adapters.attack = null
      work.attackPresentation = null
      work.pcDeathPresentation = animationFreeze([])
      work.pcStunPresentation = animationFreeze([])
      work.pcFidgetPresentation = animationFreeze([])
      work.pcAttackPresentation = animationFreeze([])
      npcClear(work.adapters.run)
      self._p_animationWork = null
    }
  }
  try {
    draft.enlist({
      rollbackBarrier: true,
      apply() {
        check(work.phase !== 'preparing', 'common animation draft was not finalized')
      },
      rollback: abandon,
      discard: abandon,
    })
  } catch (error) {
    abandon()
    throw error
  }
  return work
}

export function _m__p_animationAdapter(_self: AuthorityOriginalSpellWorld, lane: OriginalAnimationLane, owner: object, draft: ScriptTransactionDraft, grant: object) {
  _self._p_animationOwner(lane, owner, grant)
  const work = _self._p_animationDraft(draft),
    v = work.plan.view()
  const current = () => {
    _self._p_animationOwner(lane, owner, grant)
    animationAssertDraft.call(_self._p_scope().options.scripts.engine, draft)
    check(
      _self._p_animationWork === work && work.draft.deref() === draft && work.phase === 'preparing',
      'animation adapter lifetime ended',
    )
    return work.plan
  }
  const cell = (key: OriginalAnimationCellKey) => {
    const row = current().cell(key)
    check(row.lane === lane, 'foreign animation lane')
    return row
  }
  const selected = () => {
    const p = current()
    return p.view().inFlight ? p.peekDue() : null
  }
  return {
    work,
    base: {
      clock: animationFreeze({ clockNative: v.clockNative, pumpRemainder: v.pumpRemainder }),
      cell,
      schedule: (key: OriginalAnimationCellKey, due: number) => {
        cell(key)
        return current().schedule(key, due)
      },
      cancelEvents: (key: OriginalAnimationCellKey) => {
        cell(key)
        return current().cancelEvents(key)
      },
      release: (key: OriginalAnimationCellKey) => {
        cell(key)
        current().release(key)
      },
      selected,
      finishEvent: (key: OriginalAnimationCellKey) => {
        cell(key)
        const event = selected()
        check(event?.key === key && event.lane === lane, 'exact selected animation event required')
        current().finishEvent(key)
      },
    },
    current,
  }
}

export function _m__p_animationSubject(_self: AuthorityOriginalSpellWorld, 
  parent: OriginalNotificationReference,
  generation?: AuthorityOriginalSourceRestoreGeneration,
  phase: AuthorityOriginalSourceRestorePhase = 'before',
): string {
  const { options: o } = _self._p_scope()
  let row: ReturnType<typeof animationReferenceRow>
  if (generation && (phase === 'before' || phase === 'installed')) {
    const reading = readAuthorityOriginalSourceRestore(generation, _self._p_animationOwners(), phase),
      member = readAuthorityRuntimeReferenceCandidateMember(
        reading.allocations,
        o.references,
        o.manager,
        reading.registry,
        o.player,
        phase,
      )
    check(member?.actor === o.player, 'actual restored spell parent allocation required')
    row = member
  } else {
    const handle = animationReferenceHandle.call(o.references, o.player)
    row = handle ? animationReferenceRow.call(o.references, handle) : null
  }
  check(
    row?.row.active &&
      row.actor === o.player &&
      row.row.handle.low === parent.currentHandle.low &&
      row.row.handle.high === parent.currentHandle.high &&
      row.row.currentObjectId === parent.saved.rawObjectId,
    'spell parent must be the genuine current Source PC reference',
  )
  return o.player.sourcePath
}

export function _m_assertCastingAnimationSchedulerBinding(_self: AuthorityOriginalSpellWorld, 
  casting: AuthorityOriginalSpellCasting,
  grant: object,
): AuthorityOriginalSourceRestoreOwners {
  const core = _self._p_animationOwner('spell', casting, grant)
  check(
    !_self._p_animationWork &&
      !_self._p_animationRestore &&
      _self._p_animationRevision === 0 &&
      readOriginalAnimationSchedulerCells(core).length === 0,
    'fresh common Casting binding required',
  )
  return _self._p_animationOwners()
}

export function _m_castingAnimationSchedulerWork(_self: AuthorityOriginalSpellWorld, casting: AuthorityOriginalSpellCasting, draft: ScriptTransactionDraft, grant: object) {
  const a = _self._p_animationAdapter('spell', casting, draft, grant),
    old = a.work.adapters.spell
  if (old) return old as ReturnType<typeof make>
  const make = () =>
    animationFreeze({
      ...a.base,
      allocate: (runId: number, parent: OriginalNotificationReference) => {
        check(Number.isInteger(runId) && runId >= 0 && runId < 512, 'actual bounded spell run required')
        const p = a.current(),
          key = p.allocate('spell', _self._p_animationSubject(parent))
        return key ? p.cell(key) : null
      },
    })
  const adapter = make()
  a.work.adapters.spell = adapter
  return adapter
}

export function _m__p_npcCapturePin(_self: AuthorityOriginalSpellWorld, actor: AuthorityEntity, item = false): NpcRegistrationCapturePin {
  const o = _self._p_scope().options,
    raw = createAuthorityRawPlanningData()
  let allocation: EntityPlanningAllocationStamp | undefined
  try {
    const field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key)
    check(
      field(actor, 'manager') === o.manager && field(actor, 'map') === o.map,
      'capture pin belongs to another Source world',
    )
    field(actor, 'id')
    field(actor, 'sourcePath')
    const base = field(actor, 'base')
    field(base, 'type')
    field(base, 'prototype')
    if (item) {
      const part = field(actor, 'item')
      field(part, 'parent')
      field(part, 'invLocation')
    }
    // No mutable AID/LOCATION/offset or flag value is pinned here: genuine
    // same-draft cleanup and later scoped NoBlock overlays have their owners.
    allocation = captureManagerPlanningAllocation(o.manager, actor as unknown as Entity, o.manager.entities)
    assertAuthorityRawPlanningData(raw)
    return { actor: new WeakRef(actor), allocation, raw }
  } catch (error) {
    if (allocation) disposeManagerPlanningAllocation(o.manager, allocation)
    disposeAuthorityRawPlanningData(raw)
    throw error
  }
}

export function _m__p_npcCaptureNativePins(_self: AuthorityOriginalSpellWorld, work: NpcRegistrationCaptureWork): void {
  const manager = npcCaptureLive(work.manager),
    registry = npcCaptureLive(work.registry)
  check(
    _self._p_options &&
      npcCaptureLive(work.scope) === _self._p_options &&
      animationApply(npcCaptureSetHas, _self._p_npcCapturePending, [work]) &&
      manager &&
      registry,
    'NPC capture scope expired',
  )
  const errors: unknown[] = []
  try {
    assertAuthorityRawPlanningData(work.raw)
  } catch (error) {
    npcCaptureErrorAppend(errors, error)
  }
  for (let index = 0; index < work.pins.length; index++)
    try {
      _self._p_npcCaptureClosePin(work.pins[index]!, manager, registry)
    } catch (error) {
      npcCaptureErrorAppend(errors, error)
    }
  if (errors.length === 1) throw errors[0]
  if (errors.length) throw npcCaptureErrors(errors, 'NPC capture independent native pins failed')
}

export function _m__p_npcCaptureClosePin(_self: AuthorityOriginalSpellWorld, 
  pin: NpcRegistrationCapturePin,
  manager: AuthorityOriginalNpcRunQueueOptions['manager'],
  registry: AuthorityOriginalNpcRunQueueOptions['manager']['entities'],
): void {
  const actor = npcCaptureLive(pin.actor),
    errors: unknown[] = []
  try {
    assertAuthorityRawPlanningData(pin.raw)
  } catch (error) {
    npcCaptureErrorAppend(errors, error)
  }
  try {
    check(actor, 'NPC captured allocation expired')
    assertManagerPlanningAllocation(manager, pin.allocation, actor as unknown as Entity, registry)
  } catch (error) {
    npcCaptureErrorAppend(errors, error)
  }
  if (errors.length === 1) throw errors[0]
  if (errors.length) throw npcCaptureErrors(errors, 'NPC captured independent DATA/allocation closes failed')
}

export function _m__p_npcCaptureSupplierReview(_self: AuthorityOriginalSpellWorld, 
  work: NpcRegistrationCaptureWork,
  extra: readonly NpcRegistrationCapturePin[] = [],
): AuthorityRuntimeReferenceCaptureSupplierReview {
  // Fresh per operation; never retained in a batch/receipt. No Reference or
  // Source API is called recursively from inside an actual member supplier.
  const close = () => {
    const errors: unknown[] = []
    try {
      _self._p_npcCaptureNativePins(work)
    } catch (error) {
      npcCaptureErrorAppend(errors, error)
    }
    const manager = npcCaptureLive(work.manager),
      registry = npcCaptureLive(work.registry)
    for (let index = 0; index < extra.length; index++)
      try {
        check(manager && registry, 'capture allocation scope expired')
        _self._p_npcCaptureClosePin(extra[index]!, manager, registry)
      } catch (error) {
        npcCaptureErrorAppend(errors, error)
      }
    if (errors.length === 1) throw errors[0]
    if (errors.length) throw npcCaptureErrors(errors, 'NPC capture independent supplier closes failed')
  }
  return <T>(supplier: () => T): T => {
    close()
    let value: T | undefined,
      failed = false,
      fault: unknown
    try {
      value = supplier()
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      close()
    } catch (error) {
      if (failed) throw npcCaptureErrors([fault, error], 'NPC capture supplier and independent closes failed')
      throw error
    }
    if (failed) throw fault
    return value as T
  }
}

export function _m__p_npcCaptureNativeJoin(_self: AuthorityOriginalSpellWorld, work: NpcRegistrationCaptureWork, phase: 'before' | 'installed' | 'rollback-complete'): void {
  if (work.joined) {
    const references = npcCaptureLive(work.references)
    check(references && work.batch && !work.prepared, 'actual NPC captured Universe join required')
    assertAuthorityRuntimeReferenceCapturedUniverseJoined(references, work.joined, work.batch, phase)
    _self._p_npcCaptureNativePins(work)
    return
  }
  const references = npcCaptureLive(work.references)
  check(references && work.prepared && work.batch, 'actual NPC capture-only join required')
  assertAuthorityRuntimeReferenceCapturesCommitJoined(references, work.prepared, work.batch, phase)
  _self._p_npcCaptureNativePins(work)
}

export function _m__p_releaseNpcExtendedCaptures(_self: AuthorityOriginalSpellWorld, work: NpcRegistrationCaptureWork): void {
  const references = npcCaptureLive(work.references),
    manager = npcCaptureLive(work.manager),
    errors: unknown[] = [],
    joined = work.joined,
    prepared = work.prepared,
    batch = work.batch
  work.joined = undefined
  work.prepared = undefined
  work.batch = undefined
  try {
    joined?.discard()
  } catch (error) {
    npcCaptureErrorAppend(errors, error)
  }
  try {
    prepared?.discard()
  } catch (error) {
    npcCaptureErrorAppend(errors, error)
  }
  if (batch && references)
    try {
      animationApply(npcCaptureDiscard, references, [batch])
    } catch (error) {
      npcCaptureErrorAppend(errors, error)
    }
  for (let index = 0; index < work.pins.length; index++) {
    const pin = work.pins[index]!
    if (manager)
      try {
        disposeManagerPlanningAllocation(manager, pin.allocation)
      } catch (error) {
        npcCaptureErrorAppend(errors, error)
      }
    try {
      disposeAuthorityRawPlanningData(pin.raw)
    } catch (error) {
      npcCaptureErrorAppend(errors, error)
    }
  }
  work.pins.length = 0
  try {
    disposeAuthorityRawPlanningData(work.raw)
  } catch (error) {
    npcCaptureErrorAppend(errors, error)
  }
  work.phase = 'closed'
  animationApply(npcCaptureSetDelete, _self._p_npcCapturePending, [work])
  const draft = npcCaptureLive(work.draft)
  if (draft) animationApply(npcCaptureWeakDelete, _self._p_npcCaptureDrafts, [draft])
  if (errors.length === 1) throw errors[0]
  if (errors.length) throw npcCaptureErrors(errors, 'NPC capture independent resource release failed')
}

export function _m__p_releaseNpcCaptures(_self: AuthorityOriginalSpellWorld, work: NpcRegistrationCaptureWork): void {
  check(work.phase !== 'applied', 'undo or publish actual NPC capture writes before release')
  if (work.extended) {
    _self._p_releaseNpcExtendedCaptures(work)
    return
  }
  const references = npcCaptureLive(work.references),
    manager = npcCaptureLive(work.manager)
  work.prepared?.discard()
  work.prepared = undefined
  if (work.batch && references) animationApply(npcCaptureDiscard, references, [work.batch])
  work.batch = undefined
  for (let index = 0; index < work.pins.length; index++) {
    const pin = work.pins[index]!
    if (manager) disposeManagerPlanningAllocation(manager, pin.allocation)
    disposeAuthorityRawPlanningData(pin.raw)
  }
  work.pins.length = 0
  disposeAuthorityRawPlanningData(work.raw)
  work.phase = 'closed'
  animationApply(npcCaptureSetDelete, _self._p_npcCapturePending, [work])
  const draft = npcCaptureLive(work.draft)
  if (draft) animationApply(npcCaptureWeakDelete, _self._p_npcCaptureDrafts, [draft])
}

export function _m__p_npcCaptureWork(_self: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): NpcRegistrationCaptureWork {
  const o = _self._p_scope().options
  animationAssertDraft.call(o.scripts.engine, draft)
  const old = animationApply(npcCaptureWeakGet, _self._p_npcCaptureDrafts, [draft]) as
    | NpcRegistrationCaptureWork
    | undefined
  if (old) {
    check(old.phase === 'preparing', 'NPC capture prefix was already sealed')
    return old
  }
  check(
    (animationApply(npcCaptureSetSize, _self._p_npcCapturePending, []) as number) === 0 &&
      !_self._p_preparing &&
      !_self._p_restore &&
      !_self._p_transitioning,
    'one actual NPC capture draft required',
  )
  const raw = createAuthorityRawPlanningData()
  try {
    for (const key of ['manager', 'map', 'scripts', 'references'] as const) readAuthorityRawPlanningField(raw, o, key)
  } catch (error) {
    disposeAuthorityRawPlanningData(raw)
    throw error
  }
  const work: NpcRegistrationCaptureWork = {
      draft: new WeakRef(draft),
      scope: new WeakRef(o),
      manager: new WeakRef(o.manager),
      registry: new WeakRef(o.manager.entities),
      references: new WeakRef(o.references),
      pins: [],
      raw,
      batch: undefined,
      prepared: undefined,
      joined: undefined,
      phase: 'preparing',
      guardApplied: false,
      guardPublished: false,
      started: false,
      extended: false,
    },
    owner = new WeakRef(_self)
  animationApply(npcCaptureWeakSet, _self._p_npcCaptureDrafts, [draft, work])
  animationApply(npcCaptureSetAdd, _self._p_npcCapturePending, [work])
  const invoke = (
    operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  ) => {
    const value = npcCaptureLive(owner)
    check(value, 'NPC capture owner expired')
    if (work.phase === 'closed') {
      check(operation === 'discard', 'NPC capture guard is terminal')
      return
    }
    if (operation === 'preflightApply' || operation === 'apply') {
      check(work.phase === 'sealed', 'NPC capture finalizer omitted')
      value._p_npcCaptureNativeJoin(work, 'before')
      if (operation === 'apply') work.guardApplied = true
      return
    }
    if (operation === 'preflightRollback') {
      if (work.phase === 'applied') value._p_npcCaptureNativeJoin(work, 'installed')
      else if (work.phase === 'undone') value._p_npcCaptureNativeJoin(work, 'rollback-complete')
      else value._p_npcCaptureNativePins(work)
      return
    }
    if (operation === 'publish') {
      check(work.phase === 'applied', 'NPC capture publication before actual derived apply')
      value._p_npcCaptureNativeJoin(work, 'installed')
      work.guardPublished = true
      return
    }
    check(work.phase !== 'applied', 'rollback the actual NPC capture participant first')
    if (work.extended && operation === 'discard') {
      // Private Engine discard is after the final Host/physical undo. Prove
      // semantic ownership separately; Raw close failures are preparation
      // evidence, not a reason to skip independent release-only teardown.
      value._p_npcCaptureOwnerJoin(work, work.phase === 'undone' ? 'rollback-complete' : 'before')
      const errors: unknown[] = []
      try {
        value._p_npcCaptureNativePins(work)
      } catch (error) {
        npcCaptureErrorAppend(errors, error)
      }
      try {
        value._p_releaseNpcCaptures(work)
      } catch (error) {
        npcCaptureErrorAppend(errors, error)
      }
      if (errors.length === 1) throw errors[0]
      if (errors.length) throw npcCaptureErrors(errors, 'NPC capture native close and independent release failed')
      return
    }
    if (work.phase === 'undone') value._p_npcCaptureNativeJoin(work, 'rollback-complete')
    else if (work.joined) value._p_npcCaptureNativeJoin(work, 'before')
    else value._p_npcCaptureNativePins(work)
    // Joined Input/light/Source tails can still read during the final Host's
    // discard, after physical Item undo. Engine reaches THIS private guard's
    // discard only afterward; an exposed child discard cannot prove that
    // physical lifetime boundary. Capture-only keeps its existing release.
    if (work.joined && operation === 'rollback') return
    value._p_releaseNpcCaptures(work)
  }
  try {
    draft.enlist({
      rollbackBarrier: true,
      preflightApply: () => invoke('preflightApply'),
      apply: () => invoke('apply'),
      preflightRollback: () => invoke('preflightRollback'),
      rollback: () => invoke('rollback'),
      publish: () => invoke('publish'),
      discard: () => invoke('discard'),
    })
  } catch (error) {
    _self._p_releaseNpcCaptures(work)
    throw error
  }
  return work
}

export function _m_appendNpcRunRegistrationCaptures(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  target: AuthorityOriginalNpcPickupTarget,
  draft: ScriptTransactionDraft,
): readonly OriginalNotificationReference[] {
  check(!_self._p_npcCaptureReading, 'NPC registration capture is nonreentrant')
  _self._p_npcCaptureReading = true
  try {
    assertNpcRunQueue.call(_self, queue, expected, draft, 'live')
    const run = _self._p_runForQueue(queue),
      o = _self._p_scope().options
    check(
      _self._p_npcMovementMode === 'cohort' && run.policy.profile === 'source-critter-native-run-mode0-v1',
      'NPC capture requires actual generic Source owner',
    )
    return draft.guard(() => {
      const view = readAuthorityOriginalNpcPickupRegistrationCaptureInputs(queue, _self, target, draft),
        work = _self._p_npcCaptureWork(draft),
        pins: NpcRegistrationCapturePin[] = [],
        previous = work.batch
      check(
        view.scratchProfile === ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE && view.previousSaved.length === 5,
        'actual owned registration scratch profile required',
      )
      let next: AuthorityRuntimeCaptureBatch | undefined,
        failed = false,
        fault: unknown
      try {
        npcCaptureErrorAppend(pins, _self._p_npcCapturePin(run.options.actor))
        npcCaptureErrorAppend(pins, _self._p_npcCapturePin(view.entity, true))
        const actorHandle = animationApply(npcCaptureHandle, o.references, [run.options.actor])
        _self._p_npcCaptureNativePins(work)
        for (let pinIndex = 0; pinIndex < pins.length; pinIndex++)
          _self._p_npcCaptureClosePin(pins[pinIndex]!, o.manager, o.manager.entities)
        check(actorHandle, 'actual captured NPC handle required')
        const handles = [actorHandle, view.handle, { low: 0, high: 0 }, { low: 0, high: 0 }, { low: 0, high: 0 }],
          requests: { handle: { low: number; high: number }; previousSaved: Uint8Array }[] = []
        for (let index = 0; index < 5; index++)
          npcCaptureErrorAppend(requests, { handle: handles[index]!, previousSaved: view.previousSaved[index]! })
        next = animationApply(npcCapturePrepare, o.references, [
          requests,
          previous,
          _self._p_npcCaptureSupplierReview(work, pins),
        ])
      } catch (error) {
        failed = true
        fault = error
      }
      const closing: unknown[] = []
      try {
        readAuthorityOriginalNpcPickupTargetForCapture(queue, _self, target, draft)
      } catch (error) {
        npcCaptureErrorAppend(closing, error)
      }
      try {
        _self._p_npcCaptureNativePins(work)
      } catch (error) {
        npcCaptureErrorAppend(closing, error)
      }
      for (let pinIndex = 0; pinIndex < pins.length; pinIndex++) {
        const pin = pins[pinIndex]!
        try {
          _self._p_npcCaptureClosePin(pin, o.manager, o.manager.entities)
        } catch (error) {
          npcCaptureErrorAppend(closing, error)
        }
      }
      if (failed || closing.length) {
        if (next) animationApply(npcCaptureDiscard, o.references, [next])
        for (let pinIndex = 0; pinIndex < pins.length; pinIndex++) {
          const pin = pins[pinIndex]!
          disposeManagerPlanningAllocation(o.manager, pin.allocation)
          disposeAuthorityRawPlanningData(pin.raw)
        }
        const faults: unknown[] = []
        if (failed) npcCaptureErrorAppend(faults, fault)
        for (let index = 0; index < closing.length; index++) npcCaptureErrorAppend(faults, closing[index])
        if (faults.length === 1) throw faults[0]
        throw npcCaptureErrors(faults, 'NPC reference capture and independent target closes failed')
      }
      check(next, 'actual NPC capture batch missing')
      work.batch = next
      for (let index = 0; index < pins.length; index++) npcCaptureErrorAppend(work.pins, pins[index])
      if (previous) animationApply(npcCaptureDiscard, o.references, [previous])
      const n = next.references.length
      return Object.freeze([
        next.references[n - 5]!,
        next.references[n - 4]!,
        next.references[n - 3]!,
        next.references[n - 2]!,
        next.references[n - 1]!,
      ])
    })
  } finally {
    _self._p_npcCaptureReading = false
  }
}

export function _m_prepareNpcRunCaptureFinalizedWorld(_self: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): PreparedAuthoritySpatialMoves | undefined {
  const work = animationApply(npcCaptureWeakGet, _self._p_npcCaptureDrafts, [draft]) as
    | NpcRegistrationCaptureWork
    | undefined
  if (!work) return undefined
  check(work.phase === 'preparing' && work.batch, 'actual unsealed NPC capture prefix required')
  const references = npcCaptureLive(work.references)
  check(references, 'NPC capture Reference owner expired')
  // World supplies a fresh defining-owner fence through actual preparation.
  const prepared = prepareAuthorityRuntimeReferenceCapturesCommit(
    references,
    work.batch,
    _self._p_npcCaptureSupplierReview(work),
  )
  try {
    assertAuthorityRuntimeReferenceCapturesCommitJoined(references, prepared, work.batch, 'before')
    _self._p_npcCaptureNativePins(work)
  } catch (error) {
    try {
      prepared.discard()
    } catch (cleanup) {
      throw npcCaptureErrors([error, cleanup], 'NPC capture preparation and receipt cleanup failed')
    }
    throw error
  }
  work.prepared = prepared
  work.phase = 'sealed'
  const owner = new WeakRef(_self)
  const live = () => {
    const value = npcCaptureLive(owner)
    check(value && work.phase !== 'closed', 'NPC capture participant expired')
    return value
  }
  return Object.freeze({
    rollbackBarrier: true,
    preflightApply: () => {
      const value = live()
      check(work.phase === 'sealed', 'NPC capture apply replay')
      prepared.preflightApply(value._p_npcCaptureSupplierReview(work))
      value._p_npcCaptureNativeJoin(work, 'before')
    },
    apply: () => {
      const value = live()
      check(work.phase === 'sealed' && work.guardApplied, 'NPC capture requires its actual enlisted guard')
      work.started = true
      prepared.apply()
      work.phase = 'applied'
      value._p_npcCaptureNativeJoin(work, 'installed')
    },
    preflightRollback: () => {
      const value = live()
      prepared.preflightRollback()
      if (work.phase === 'applied') value._p_npcCaptureNativeJoin(work, 'installed')
      else value._p_npcCaptureNativePins(work)
    },
    rollback: () => {
      const value = live()
      check(work.phase === 'sealed' || work.phase === 'applied', 'NPC capture undo replay')
      if (work.phase === 'applied') value._p_npcCaptureNativeJoin(work, 'installed')
      prepared.rollback()
      work.phase = 'undone'
      value._p_npcCaptureNativeJoin(work, 'rollback-complete')
    },
    publish: () => {
      const value = live()
      check(
        work.phase === 'applied' && work.guardPublished,
        'NPC capture publication before actual enlisted publication',
      )
      value._p_npcCaptureNativeJoin(work, 'installed')
      prepared.publish()
      work.phase = 'published'
      value._p_releaseNpcCaptures(work)
    },
    discard: () => {
      if (work.phase === 'closed') return
      live()
      check(
        work.phase !== 'applied',
        'undo NPC capture before discard',
      ) /* actual enlisted tail owns release and Reference receipt disposal */
    },
  })
}

export function _m_withNpcRunCaptureSuppliers<T>(_self: AuthorityOriginalSpellWorld, 
  draft: ScriptTransactionDraft,
  body: (review: AuthorityRuntimeReferenceCaptureSupplierReview | undefined) => T,
): T {
  check(_self._p_options && typeof body === 'function', 'live NPC capture supplier body required')
  const work = animationApply(npcCaptureWeakGet, _self._p_npcCaptureDrafts, [draft]) as
    | NpcRegistrationCaptureWork
    | undefined
  if (!work) return body(undefined)
  check(
    work.phase === 'preparing' && work.batch && !work.prepared && !work.joined,
    'actual preparing NPC capture prefix required',
  )
  work.extended = true
  _self._p_npcCaptureNativePins(work)
  const cell: NpcCaptureSupplierCell = {
      review: _self._p_npcCaptureSupplierReview(work),
      failed: false,
      fault: undefined,
    },
    review = npcCaptureRevocableSupplierReview(cell)
  let value: T | undefined,
    failed = false,
    fault: unknown,
    reviewFailed = false,
    reviewFault: unknown
  try {
    value = body(review)
  } catch (error) {
    failed = true
    fault = error
  } finally {
    reviewFailed = cell.failed
    reviewFault = cell.fault
    cell.review = undefined
    cell.failed = false
    cell.fault = undefined
  }
  const errors: unknown[] = []
  if (reviewFailed) npcCaptureErrorAppend(errors, reviewFault)
  if (failed && (!reviewFailed || !npcCaptureFaultIs(fault, reviewFault))) npcCaptureErrorAppend(errors, fault)
  try {
    check(
      work.phase === 'preparing' && work.batch && !work.prepared && !work.joined,
      'NPC capture supplier body changed its preparation phase',
    )
  } catch (error) {
    npcCaptureErrorAppend(errors, error)
  }
  try {
    _self._p_npcCaptureNativePins(work)
  } catch (error) {
    npcCaptureErrorAppend(errors, error)
  }
  if (errors.length === 1) throw errors[0]
  if (errors.length) throw npcCaptureErrors(errors, 'NPC capture suppliers and independent final native close failed')
  return value as T
}

export function _m_prepareNpcRunCapturedUniverseFinalizedWorld(_self: AuthorityOriginalSpellWorld, 
  draft: ScriptTransactionDraft,
  registry: ReadonlyMap<string, Entity>,
  universe: AuthorityReferenceUniverse,
  registration: StagedEntityRegistration,
): PreparedAuthorityOriginalNpcCapturedUniverseWorld | undefined {
  const work = animationApply(npcCaptureWeakGet, _self._p_npcCaptureDrafts, [draft]) as
    | NpcRegistrationCaptureWork
    | undefined
  if (!work) return undefined
  check(
    work.phase === 'preparing' && work.batch && !work.prepared && !work.joined,
    'actual unsealed NPC capture prefix required',
  )
  work.extended = true
  const references = npcCaptureLive(work.references)
  check(
    references && registry === npcCaptureLive(work.registry),
    'captured Universe requires its original exact current Manager registry',
  )
  _self._p_npcCaptureNativePins(work)
  const joined = prepareAuthorityRuntimeReferenceCapturedUniverse(
    references,
    registry,
    universe,
    registration,
    work.batch,
    _self._p_npcCaptureSupplierReview(work),
  )
  try {
    assertAuthorityRuntimeReferenceCapturedUniverseJoined(references, joined, work.batch, 'before')
    _self._p_npcCaptureNativePins(work)
  } catch (error) {
    try {
      joined.discard()
    } catch (cleanup) {
      throw npcCaptureErrors([error, cleanup], 'NPC captured Universe preparation and cleanup failed')
    }
    throw error
  }
  work.joined = joined
  work.phase = 'sealed'
  const owner = new npcCaptureWeakRefCtor(_self)
  const live = () => {
      const value = npcCaptureLive(owner)
      check(value && work.phase !== 'closed', 'NPC captured Universe participant expired')
      return value
    },
    scoped = <T>(body: () => T): T => live()._p_withNpcCapturedUniverse(work, body)
  const participant: PreparedAuthoritySpatialMoves = animationFreeze({
    rollbackBarrier: true,
    preflightApply: () => {
      const value = live()
      check(work.phase === 'sealed', 'NPC captured Universe apply replay')
      scoped(() => joined.preflightApply())
      value._p_npcCaptureNativeJoin(work, 'before')
    },
    apply: () => {
      const value = live()
      check(work.phase === 'sealed' && work.guardApplied, 'NPC captured Universe requires its actual enlisted guard')
      work.started = true
      scoped(() => joined.apply())
      work.phase = 'applied'
      value._p_npcCaptureNativeJoin(work, 'installed')
    },
    preflightRollback: () => {
      const value = live()
      scoped(() => joined.preflightRollback())
      if (work.phase === 'applied') value._p_npcCaptureNativeJoin(work, 'installed')
      else value._p_npcCaptureNativePins(work)
    },
    rollback: () => {
      const value = live()
      check(work.phase === 'sealed' || work.phase === 'applied', 'NPC captured Universe undo replay')
      if (work.phase === 'applied') value._p_npcCaptureNativeJoin(work, 'installed')
      let failed = false,
        fault: unknown
      try {
        scoped(() => joined.rollback())
      } catch (error) {
        failed = true
        fault = error
      }
      // A disposer can fault AFTER native undo has completed. Only the
      // actual defining-owner tombstone permits the corresponding phase.
      try {
        const actual = npcCaptureLive(work.references)
        check(actual && work.batch, 'actual undone NPC capture owner expired')
        assertAuthorityRuntimeReferenceCapturedUniverseJoined(actual, joined, work.batch, 'rollback-complete')
      } catch (error) {
        if (failed)
          throw npcCaptureErrors(
            [fault, error],
            'NPC captured Universe undo and native completion attestation failed',
          )
        throw error
      }
      work.phase = 'undone'
      const errors: unknown[] = []
      if (failed) npcCaptureErrorAppend(errors, fault)
      try {
        value._p_npcCaptureNativePins(work)
      } catch (error) {
        npcCaptureErrorAppend(errors, error)
      }
      if (errors.length === 1) throw errors[0]
      if (errors.length)
        throw npcCaptureErrors(errors, 'NPC captured Universe undo and independent native close failed')
    },
    publish: () => {
      const value = live()
      check(
        work.phase === 'applied' && work.guardPublished,
        'NPC captured Universe publication before actual enlisted publication',
      )
      value._p_npcCaptureNativeJoin(work, 'installed')
      let failed = false,
        fault: unknown
      try {
        scoped(() => joined.publish())
      } catch (error) {
        failed = true
        fault = error
      }
      // The defining owner records terminal publication even when a final
      // Source observer faults. Never infer that fact from a caught error:
      // require its callback-free native published-phase attestation first.
      try {
        const actual = npcCaptureLive(work.references)
        check(actual && work.batch, 'actual published NPC capture owner expired')
        assertAuthorityRuntimeReferenceCapturedUniverseJoined(actual, joined, work.batch, 'published')
      } catch (error) {
        if (failed)
          throw npcCaptureErrors(
            [fault, error],
            'NPC captured Universe publication and native terminal attestation failed',
          )
        throw error
      }
      work.phase = 'published'
      const errors: unknown[] = []
      if (failed) npcCaptureErrorAppend(errors, fault)
      try {
        value._p_releaseNpcCaptures(work)
      } catch (error) {
        npcCaptureErrorAppend(errors, error)
      }
      if (errors.length === 1) throw errors[0]
      if (errors.length)
        throw npcCaptureErrors(errors, 'NPC captured Universe terminal publication and independent release failed')
    },
    discard: () => {
      if (work.phase === 'closed') return
      live()
      check(
        work.phase !== 'applied',
        'undo NPC captured Universe before discard',
      ) /* actual enlisted tail owns release, tombstone review and receipt disposal */
    },
  })
  return animationFreeze({ references: joined, participant })
}

export function _m__p_withNpcCapturedUniverse<T>(_self: AuthorityOriginalSpellWorld, work: NpcRegistrationCaptureWork, body: () => T): T {
  const references = npcCaptureLive(work.references)
  check(
    _self._p_options &&
      npcCaptureLive(work.scope) === _self._p_options &&
      animationApply(npcCaptureSetHas, _self._p_npcCapturePending, [work]) &&
      references &&
      work.batch &&
      work.joined &&
      !work.prepared &&
      (work.phase === 'sealed' || work.phase === 'applied' || work.phase === 'undone') &&
      typeof body === 'function',
    'actual live NPC captured Universe scope required',
  )
  // Scope entry grants no synthetic phase. The defining Reference owner
  // supplies exact native phase/receipt checks and fences EACH reached Source
  // supplier with a fresh review. No callback is retained after this call.
  return withAuthorityRuntimeReferenceCapturedUniverse(
    references,
    work.joined,
    work.batch,
    _self._p_npcCaptureSupplierReview(work),
    body,
  )
}

export function _m_matchesNpcRunCapturedRouteRevision(_self: AuthorityOriginalSpellWorld, 
  route: AuthorityOriginalNpcRouteWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  references: AuthorityRuntimeReferences,
  expected: object,
): boolean {
  const work = animationApply(npcCaptureWeakGet, _self._p_npcCaptureDrafts, [draft]) as
      | NpcRegistrationCaptureWork
      | undefined,
    row = animationApply(npcOwnerGet, _self._p_npcMotions, [actor]) as NpcMotionOwner | undefined,
    run = row?.run
  if (
    !work ||
    !_self._p_options ||
    npcCaptureLive(work.scope) !== _self._p_options ||
    npcCaptureLive(work.draft) !== draft ||
    npcCaptureLive(work.references) !== references ||
    !animationApply(npcCaptureSetHas, _self._p_npcCapturePending, [work]) ||
    !work.joined ||
    !work.batch ||
    work.prepared ||
    (work.phase !== 'sealed' && work.phase !== 'applied' && work.phase !== 'undone') ||
    !run ||
    run.options.route !== route ||
    run.options.actor !== actor ||
    run.options.world !== _self ||
    run.options.references !== references
  )
    return false
  assertAuthorityRuntimeReferenceCapturedUniverseBeforeRevision(references, work.joined, work.batch, expected)
  return true
}

export function _m_assertNpcRunSchedulerBinding(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  grant: object,
): void {
  const core = _self._p_animationRunOwner(queue, expected, grant)
  const run = _self._p_runForQueue(queue),
    cells = readOriginalAnimationSchedulerCells(core)
  check(
    run.phase === 'initializing' && !_self._p_animationWork && !_self._p_animationRestore,
    'fresh actual common Run binding required',
  )
  for (let i = 0; i < cells.length; i++)
    check(
      cells[i]!.lane !== 'run' || cells[i]!.subject !== run.options.actor.sourcePath,
      'Run actor already owns a common allocation',
    )
}

export function _m_npcRunSchedulerWork(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft,
  grant: object,
) {
  _self._p_animationRunOwner(queue, expected, grant)
  const row = _self._p_npcRow(expected.actor)!,
    root = _self._p_npcMotions,
    run = _self._p_runForQueue(queue),
    a = _self._p_animationAdapter('run', queue, draft, grant),
    old = animationApply(npcOwnerGet, a.work.adapters.run, [queue])
  if (old) return old as ReturnType<typeof make>
  const budget = _self._p_npcPlanningBudget
  check(budget, 'actual world planning budget required')
  a.work.budgetWork = budgetBegin.call(budget, draft)
  const actual = (key: OriginalAnimationCellKey) => {
    const p = a.current(),
      c = p.cell(key)
    check(
      c.lane === 'run' &&
        c.subject === run.options.actor.sourcePath &&
        _self._p_npcMotions === root &&
        _self._p_npcRow(expected.actor) === row,
      'actual bound Run allocation required',
    )
    return p
  }
  const make = () =>
    animationFreeze({
      ...a.base,
      assertAgendaInterruptBoundary: () => {
        const p = a.current(),
          view = p.view()
        check(
          _self._p_npcMovementMode === 'cohort' &&
            run.phase === 'ready' &&
            run.policy.profile === 'source-critter-native-run-mode0-v1' &&
            _self._p_npcMotions === root &&
            _self._p_npcRow(expected.actor) === row &&
            view.phase === 'idle' &&
            view.inFlight === null &&
            a.work.externalAfter.length === 0,
          'actual recurring-HB Core boundary must be between pumps with no selected or external cleanup',
        )
        const cells = p.cells(run.options.actor.sourcePath)
        const slot = readAuthorityOriginalNpcRunPrioritySlot(queue, _self, draft, 'live')
        check(
          slot.actor === run.options.actor &&
            cells.length === (slot.cell ? 1 : 0) &&
            slot.active === (slot.cell !== null),
          'agenda interruption reached an unknown same-actor goal writer',
        )
        if (slot.cell) {
          const cell = cells[0]!,
            owned = slot.cell
          check(
            cell.key === owned.key &&
              cell.slot === owned.slot &&
              cell.generation === owned.generation &&
              cell.allocationSerial === owned.allocationSerial &&
              cell.lane === 'run' &&
              cell.subject === run.options.actor.sourcePath,
            'agenda interruption private payload/common cell differs',
          )
        }
      },
      cell: (key: OriginalAnimationCellKey) => actual(key).cell(key),
      schedule: (key: OriginalAnimationCellKey, due: number) => actual(key).schedule(key, due),
      cancelEvents: (key: OriginalAnimationCellKey) => actual(key).cancelEvents(key),
      release: (key: OriginalAnimationCellKey) => actual(key).release(key),
      finishEvent: (key: OriginalAnimationCellKey) => {
        const p = actual(key),
          selected = p.peekDue()
        check(
          selected?.continuation &&
            selected.key === key &&
            selected.lane === 'run' &&
            selected.subject === run.options.actor.sourcePath,
          'exact selected Run event required',
        )
        p.finishEvent(key)
      },
      captureSearchBudget: () => {
        a.current()
        return budgetCapture.call(budget, draft)
      },
      replaceSearchBudget: (
        reading: Parameters<typeof budgetReplace>[1],
        value: Parameters<typeof budgetReplace>[2],
      ) => {
        a.current()
        budgetReplace.call(budget, draft, reading, value)
      },
      beginSearchBudget: () => {
        a.current()
        return budgetSearch.call(budget, draft)
      },
      checkpointSearchBudget: () => {
        a.current()
        return budgetCheckpoint.call(budget, draft)
      },
      releaseSearchBudgetCheckpoint: (checkpoint: Parameters<typeof budgetReleaseCheckpoint>[0]) => {
        check(_self._p_animationWork === a.work && a.work.phase === 'preparing', 'planning budget operation expired')
        budgetReleaseCheckpoint.call(budget, checkpoint)
      },
      assertInstalledSearchBudget: () => {
        check(
          _self._p_animationWork === a.work && a.work.phase === 'applied' && a.work.budgetWork && a.work.budget,
          'actual applied world planning budget required',
        )
        check(
          budgetView.call(budget, a.work.budgetWork) === a.work.budget.after,
          'applied world planning budget prefix changed',
        )
      },
      // A failed route may already have poisoned its ScriptDraft. This is a
      // private candidate rewind, never a new Source/provider observation.
      rewindSearchBudget: (checkpoint: Parameters<typeof budgetRewind>[0]) => {
        check(_self._p_animationWork === a.work && a.work.phase === 'preparing', 'planning budget operation expired')
        budgetRewind.call(budget, checkpoint)
      },
      reserveExternalCleanup: () => {
        a.current()
        const rows: AuthorityOriginalNpcRunQueue[] = []
        for (let i = 0; i < a.work.externalAfter.length; i++) {
          check(a.work.externalAfter[i] !== queue, 'duplicate retained external cleanup')
          npcAppend(rows, a.work.externalAfter[i]!)
        }
        npcAppend(rows, queue)
        a.work.externalAfter = animationFreeze(rows)
      },
      releaseExternalCleanup: () => {
        a.current()
        check(a.work.externalAfter[0] === queue, 'external cleanup must finish the actual retained head')
        const rows: AuthorityOriginalNpcRunQueue[] = []
        for (let i = 1; i < a.work.externalAfter.length; i++) npcAppend(rows, a.work.externalAfter[i]!)
        a.work.externalAfter = animationFreeze(rows)
      },
      readScratch: (key: OriginalAnimationCellKey) => actual(key).readScratch(key),
      stageScratch: (key: OriginalAnimationCellKey, value: OriginalAnimationPhysicalScratch) =>
        actual(key).stageScratch(key, value),
      allocate: (id: string) => {
        check(
          id === run.options.actor.sourcePath && _self._p_npcMotions === root && _self._p_npcRow(expected.actor) === row,
          'actual Run actor required',
        )
        const p = a.current(),
          key = p.allocate('run', id)
        return key ? p.cell(key) : null
      },
    })
  const adapter = make()
  animationApply(npcOwnerSet, a.work.adapters.run, [queue, adapter])
  npcAppend(a.work.dirtyRuns, run)
  return adapter
}

export function _m_npcRunSchedulerSnapshot(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  grant: object,
) {
  _self._p_animationRunOwner(queue, expected, grant)
  check(
    !_self._p_preparing && !_self._p_restore && !_self._p_transitioning && !_self._p_loadingPcMotion && _self._p_reads <= 1,
    'committed Run checkpoint requires its quiescent Source world',
  )
  const { core, cells } = _self._p_animationCommitted()
  return animationFreeze({
    snapshot: checkpointOriginalAnimationScheduler(core),
    cells,
    policy: _self._p_runForQueue(queue).policy,
    budget: _self._p_npcSnapshotBudget ?? budgetSnapshot.call(_self._p_npcPlanningBudget!),
  })
}

export function _m_npcRunSchedulerRestore(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  generation: AuthorityOriginalSourceRestoreGeneration,
  owners: AuthorityOriginalSourceRestoreOwners,
  phase: AuthorityOriginalSourceRestorePhase,
  grant: object,
) {
  _self._p_animationRunOwner(queue, expected, grant)
  const reading = _self._p_animationRestoreReading(generation, owners, phase),
    budget = _self._p_animationRestore!.budget
  check(budget, 'restored world planning budget required')
  return animationFreeze({
    ...reading,
    policy: _self._p_runForQueue(queue).policy,
    budget: phase === 'rollback-complete' ? budget.beforeImage : budget.image,
  })
}

export function _m_captureNpcRunSchedulerRegistration(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  grant: object,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalNpcRunSchedulerRegistration {
  _self._p_animationRunOwner(queue, expected, grant)
  const token = {} as AuthorityOriginalNpcRunSchedulerRegistration
  animationApply(animationWeakSet, _self._p_animationRegistrationProofs, [
    token,
    _self._p_captureAnimationRegistration(draft),
  ])
  return token
}

export function _m_assertNpcRunSchedulerRegistration(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  proof: object,
  generation: AuthorityOriginalSourceRestoreGeneration,
  owners: AuthorityOriginalSourceRestoreOwners,
  phase: AuthorityOriginalSourceRestorePhase,
  grant: object,
): void {
  _self._p_animationRunOwner(queue, expected, grant)
  const p = animationApply(animationWeakGet, _self._p_animationRegistrationProofs, [proof]) as
      | AnimationRegistration
      | undefined,
    r = animationApply(animationWeakGet, _self._p_animationRegistrations, [generation]) as
      | AnimationRegistration
      | undefined
  check(
    p && r && p.work === r.work && p.epoch === r.epoch && p.revision === r.revision,
    'foreign Run animation registration proof',
  )
  const actual = _self._p_animationRegistrationReading(generation, owners, phase, p.draft?.deref()),
    before =
      phase === 'rollback-complete' && p.work
        ? { snapshot: p.work.before, cells: p.work.beforeCells }
        : { snapshot: p.view, cells: p.cells }
  check(
    JSON.stringify(actual.snapshot) === JSON.stringify(before.snapshot) &&
      actual.cells.length === before.cells.length &&
      actual.cells.every((c, i) => c.key === before.cells[i]!.key),
    'actual registered Run clock/events/allocations changed',
  )
}

export function _m_actorAnimationSchedulerWork(_self: AuthorityOriginalSpellWorld, owner: AuthorityOriginalActorAnimation, draft: ScriptTransactionDraft, grant: object) {
  const a = _self._p_animationAdapter('turn', owner, draft, grant),
    old = a.work.adapters.turn
  if (old) return old as ReturnType<typeof make>
  const make = () =>
    animationFreeze({
      ...a.base,
      allocate: (id: string) => {
        check(_self._p_actorRotationEnrollments.has(id), 'actual enrolled turn actor required')
        const p = a.current(),
          key = p.allocate('turn', id)
        return key ? p.cell(key) : null
      },
    })
  const adapter = make()
  a.work.adapters.turn = adapter
  return adapter
}

export function _m_castingAnimationSnapshot(_self: AuthorityOriginalSpellWorld, 
  casting: AuthorityOriginalSpellCasting,
  grant: object,
  native?: AuthorityOriginalAttackNative,
) {
  _self._p_animationOwner('spell', casting, grant)
  if (native) {
    check(
      _self._p_sourceAttack?.native === native &&
        !_self._p_nativeAttackRestore &&
        !_self._p_preparing &&
        !_self._p_restore &&
        !_self._p_transitioning,
      'native Casting snapshot requires the actual unreserved paired Native',
    )
    assertAuthorityOriginalAttackNativeCanDispose(native)
    animationApply(attackNativeMetadata, _self, [native])
  } else {
    _self._p_assertAttackCheckpointIdle()
    check(
      (_self._p_pcCombatServer || _self._p_sourceCombat.pcCritterFlags === 0) && _self._p_sourceCombat.musicActive === 0,
      'Source combat state checkpoint lifecycle is not implemented',
    )
  }
  const { core, cells } = _self._p_animationCommitted(),
    snapshot =
      native || npcSize(_self._p_npcRuns)
        ? checkpointOriginalAnimationScheduler(core)
        : snapshotOriginalAnimationScheduler(core)
  return animationFreeze({
    snapshot,
    cells,
    subject: (parent: OriginalNotificationReference) => {
      _self._p_animationOwner('spell', casting, grant)
      return _self._p_animationSubject(parent)
    },
  })
}

export function _m_stageAnimationClock(_self: AuthorityOriginalSpellWorld, elapsed: number, paused: boolean, draft: ScriptTransactionDraft): void {
  check(paused === false, 'paused Source worlds do not dispatch animation events')
  const w = _self._p_animationDraft(draft)
  check(
    !w.accepted &&
      w.adapters.spell === null &&
      w.adapters.turn === null &&
      w.adapters.attack === null &&
      w.deathsAfter === w.deathsBefore &&
      w.stunsAfter === w.stunsBefore &&
      w.fidgetsAfter === w.fidgetsBefore &&
      w.pcActionsAfter === w.pcActionsBefore &&
      w.npcAttacksAfter === w.npcAttacksBefore &&
      npcSize(w.adapters.run) === 0,
    'accept the animation clock before scheduled scripts and lane work',
  )
  w.plan.advanceClock(elapsed, paused)
  w.plan.beginPump()
  w.accepted = true
}
