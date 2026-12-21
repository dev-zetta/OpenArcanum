import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  readOriginalSourcePcTurns,
  assertOriginalSourcePcTurnsScheduler,
  type OriginalSourcePcTurnCheckpoint,
} from '../OriginalSourcePcTurnCheckpoint'
import {
  readAuthorityOriginalPcKnockdownAidWork,
} from '../AuthorityOriginalCurrentAid'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readAuthorityOriginalPcStrikeAidWork,
} from '../AuthorityOriginalCurrentAid'
import {
  readAuthorityPcCorpseDeathNotification,
} from '../AuthorityRuntimeReferences'
import {
  readAuthorityResourceOriginalPcDeath,
} from '../AuthorityResources'
import {
  type OriginalPcDeathCheckpoint,
} from '../OriginalPcDeathCheckpoint'
import {
  readOriginalPcUnarmedStandArt,
} from '../OriginalPcMotionContent'
import {
  readAuthorityOriginalPcCombatCommandAidWork,
} from '../AuthorityOriginalCurrentAid'
import {
  readAuthorityOriginalPcCombatExitAidWork,
} from '../AuthorityOriginalCurrentAid'
import {
  readAuthorityBloodRestoreImage,
  snapshotAuthorityBloodBodies,
  type AuthorityBloodBirthRestore,
} from '../AuthorityBloodBirths'
import {
  createOriginalSourceCombatState,
} from '../OriginalSourceActorWords'
import {
  readOriginalSourcePcCombatCheckpoint,
  assertOriginalSourcePcCombatScheduler,
  assertOriginalSourcePcCombatTrigger,
  type OriginalSourcePcCombatCheckpoint,
} from '../OriginalSourcePcCombatCheckpoint'
import {
  readAuthorityOriginalSourcePcStationaryAid,
} from '../AuthorityOriginalCurrentAid'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import {
  readAuthorityRuntimeReferenceCandidateSelectedMember,
} from '../AuthorityRuntimeReferences'
import {
  prepareAuthorityOriginalAttackNativeRestore,
} from '../AuthorityOriginalAttackNative'

import {
  bindAuthorityOriginalNpcAgendaRestore,
} from '../AuthorityOriginalNpcAgenda'
import {
  bindOriginalSocialNpcAgendaRestore,
} from '../OriginalConversationState'
import {
  bindAuthorityOriginalNpcEquipmentOwnershipRestore,
} from '../AuthorityOriginalNpcEquipment'
import {
  bindOriginalSocialNpcEquipmentRestore,
} from '../OriginalConversationState'
import {
  prepareAuthorityOriginalActorAnimationSharedRestore,
} from '../AuthorityOriginalActorAnimation'
import {
  prepareAuthorityOriginalPcAidWorld as preparePcAid,
  snapshotAuthorityOriginalPcAid as snapshotPcAid,
} from '../AuthorityOriginalCurrentAid'
import {
  assertAuthoritySourceActorRestorePresentationEffects,
} from '../AuthorityEyeCandyPool'
import type Entity from '../../../shared/entity/Entity'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import Manager, {
  disposeManagerSpatialAllocation,
  captureManagerPlanningAllocationFromLease,
  type EntitySpatialAllocationStamp,
  captureManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  readOriginalAnimationSchedulerCells,
  readOriginalAnimationSchedulerView,
  type OriginalAnimationSchedulerView,
  type OriginalAnimationSavedCell,
} from '../OriginalAnimationScheduler'
import type {
  OriginalNotificationWrites,
} from '../OriginalNotificationReferences'
import {
  types,
} from 'node:util'
import AuthorityOriginalPcMotion, {
  prepareAuthorityOriginalNativePcMotionRestore,
  type PreparedAuthorityOriginalPcMotion,
  hasAuthorityOriginalPcMotionDraft,
  hasAuthorityOriginalPcStationaryCleanupDraft,
  hasAuthorityOriginalPcStationaryTurnDraft,
  prepareAuthorityOriginalPcMotionWorld as prepareMotion,
  prepareAuthorityOriginalPcMotionRestore as prepareMotionRestore,
  snapshotAuthorityOriginalPcMotion as snapshotMotion,
} from '../AuthorityOriginalPcMotion'
import AuthorityEditorSpellAdmissionWorld from '../AuthorityEditorSpellAdmissionWorld'
import {
  readAuthorityResourceActor,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
  Position,
} from '../AuthorityTypes'
import {
  readAuthorityRuntimeReferenceCandidate,
} from '../AuthorityRuntimeReferences'
import AuthorityOriginalCurrentAid, {
  readAuthorityOriginalPcDeathAidWork,
  readAuthorityOriginalPcStunAidWork,
  readAuthorityOriginalPcFidgetAidWork,
  readAuthorityOriginalSourcePcCombatAidWork,
  peekAuthorityOriginalCurrentAid,
} from '../AuthorityOriginalCurrentAid'
import type Flags from '../../../shared/Flags'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
import {
  snapshotAuthorityOriginalOverlayWords,
  prepareAuthorityOriginalOverlayWordRestore,
} from '../AuthorityEyeCandyPool'
const damageOverlayBind = AuthorityEyeCandyPool.prototype.bindNativeDamage,
  damageOverlayFore = AuthorityEyeCandyPool.prototype.nativeDamageForeWords,
  damageOverlayWrite = AuthorityEyeCandyPool.prototype.nativeDamageWriteFore,
  damageOverlayMetadata = AuthorityEyeCandyPool.prototype.nativeDamageMetadata,
  damageOverlayRestore = AuthorityEyeCandyPool.prototype.assertNativeDamageRestore,
  corpseOverlayBits = AuthorityEyeCandyPool.prototype.nativeActorOverlayBits
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestorePhase,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'
import {
  assertAuthorityOriginalCastingSourceBackend as pairCasting,
  prepareAuthorityOriginalCastingRestore as prepareCasting,
} from '../AuthorityOriginalSpellCasting'
import type {
  OriginalOverlayCurrentWordSnapshot,
} from '../OriginalOverlayCurrentWordSnapshot'
import {
  readOriginalNpcMovementSnapshot,
  npcMovementRunImage,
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
  actorAnimationSavedClock,
  animationApply,
  animationFreeze,
  animationReferenceHandle,
  animationReferenceResolve,
  animationWeakDelete,
  animationWeakGet,
  animationWeakSet,
  budgetSnapshot,
  check,
  cleanupNpcRotation,
  hasNpcRotation,
  nativeBloodImageKey,
  npcAppend,
  npcBindingGroup,
  npcCaptureSetSize,
  npcOwnerGet,
  npcOwnerSize,
  pairNpcInputs,
  prepareNpcInputRestore,
  prepareNpcItemFlags,
  prepareNpcMotion,
  prepareNpcRestore,
  readOriginalPcMotionWorldCheckpoint,
  sameStandaloneDeathCell,
  snapshotNpcMotion,
  stageNpcRotation,
  type AuthorityOriginalNpcRouteBindings,
  type AuthorityOriginalSpellWorldRestoreContext,
  type BloodCell,
  type BloodRuntimeState,
  type Casting,
  type DeathCell,
  type FidgetCell,
  type NativeAttackRestore,
  type NpcMotionOwner,
  type NpcRun,
  type OriginalPcMotionWorldCheckpoint,
  type Owned,
  type PcActionCell,
  type PreparedAuthorityOriginalNpcMovementWorld,
  type PreparedAuthorityOriginalSpellWorld,
  type PreparedAuthorityOriginalSpellWorldPcMotion,
  type Restore,
  type StandalonePcCheckpoint,
} from './support'
import {
  assertNpcRouteCastingGoalPolicy,
  assertNpcRouteSceneryEffectTargetsExcluded,
  assertNpcRunQueue,
  fidgetCapture,
  npcMovementSnapshot,
  pcCorpseOwner,
  projectileAllocationLease,
  readNpcRouteEditor,
} from '../AuthorityOriginalSpellWorld'

export function _m_bindNpcRouteSourceServer(_self: AuthorityOriginalSpellWorld, server: AuthorityServer): void {
  check(
    !_self._p_npcRouteSourceServer && !_self._p_preparing && !_self._p_restore && !_self._p_transitioning && _self._p_reads === 0,
    'quiescent unbound Source Server policy required',
  )
  const { options: o } = _self._p_scope(),
    rows = _self._p_npcRows()
  check(rows.length > 0, 'actual Source NPC owners required before Source policy binding')
  const intrinsic = (require('../AuthorityServer') as typeof import('../AuthorityServer'))
    .assertAuthorityOriginalNpcRouteSourceServerPolicy
  check(typeof intrinsic === 'function', 'captured Source Server policy intrinsic required')
  for (let i = 0; i < rows.length; i++) {
    const { motion, inputs, actor } = rows[i]!,
      expected = {
        manager: o.manager,
        maps: o.maps,
        map: o.map,
        player: o.player,
        actor,
        motion,
        inputs,
        scripts: o.scripts,
        resources: o.resources,
        references: o.references,
        ownership: o.ownership,
        social: o.social,
        catalog: o.catalog,
      }
    readNpcRouteEditor.call(_self, expected)
    intrinsic(server, _self, expected)
  }
  _self._p_npcRouteSourceServer = server
  _self._p_npcRouteSourceProof = intrinsic
}

export function _m_assertNpcRouteSceneryGoalPolicy(_self: AuthorityOriginalSpellWorld, expected: AuthorityOriginalNpcRouteBindings): void {
  readNpcRouteEditor.call(_self, expected)
  check(
    _self._p_npcRouteSourceServer && _self._p_npcRouteSourceProof,
    'Source Scenery goal writer closure is not yet enrolled',
  )
  const policy = _self._p_npcRouteSourceProof(_self._p_npcRouteSourceServer, _self, expected)
  check(policy.profile === 'fresh-source-finite-scenery-goals-muted-v1', 'unreviewed fresh Source writer universe')
  assertNpcRouteSceneryEffectTargetsExcluded.call(_self, expected)
  assertNpcRouteCastingGoalPolicy.call(_self, expected)
  const run = _self._p_npcRow(expected.actor)?.run
  if (run) assertAuthorityOriginalNpcRunQueueGoalPolicy(run.queue, _self, run.options.actor)
  // No general queue/Scenery constructor or native-save import exists in this
  // versioned Source branch. Reached initial/current Scenery facts are still
  // independently required by Route. This is not a native bootstrap trace.
}

export function _m_presentNpcRunMutedSound(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft,
  soundId: number,
): void {
  assertNpcRunQueue.call(_self, queue, expected, draft, 'live')
  check(
    Number.isInteger(soundId) && soundId >= -0x80000000 && soundId <= 0x7fffffff,
    'native sound lookup result required',
  )
  check(
    _self._p_npcRouteSourceServer && _self._p_npcRouteSourceProof,
    'actual headless Source presentation policy is not bound',
  )
  const policy = _self._p_npcRouteSourceProof(_self._p_npcRouteSourceServer, _self, expected)
  check(policy.soundPresentation === 'server-muted-v1', 'unreviewed native sound presentation policy')
  // Explicit server presentation: no audio renderer is installed. Numeric
  // lookup and its saved RNG already ran; soundId−1 is preserved as native.
}

export function _m__p_npcRotationMode0(_self: AuthorityOriginalSpellWorld, selected?: AuthorityEntity): AuthorityOriginalNpcMotion {
  const { options: o } = _self._p_scope(),
    row = selected ? _self._p_npcRow(selected) : _self._p_npcSole(),
    motion = row?.motion,
    inputs = row?.inputs,
    actor = row?.actor
  check(
    o.realtime === true &&
      motion &&
      inputs &&
      actor &&
      !types.isProxy(o.admission) &&
      Object.getPrototypeOf(o.admission) === AuthorityEditorSpellAdmissionWorld.prototype,
    'rotation requires the genuine realtime Editor NPC world',
  )
  assertAuthorityOriginalNpcMotionBindings(motion, {
    manager: o.manager,
    map: o.map,
    player: o.player,
    actor,
    scripts: o.scripts,
    resources: o.resources,
    references: o.references,
    inputs,
  })
  pairNpcInputs.call(inputs, o.manager, o.map, o.player, actor, o.scripts, o.resources)
  return motion
}

export function _m_stageNpcRotationStep(_self: AuthorityOriginalSpellWorld, requested: number, draft: ScriptTransactionDraft): OriginalNpcMotionRotationResult {
  check(!_self._p_npcSole()?.run, 'bound NPC Queue owns its rotation callbacks')
  check(
    !_self._p_preparing && !_self._p_restore && !_self._p_transitioning && !_self._p_loadingPcMotion && _self._p_reads === 0,
    'another source world transaction is outstanding',
  )
  const motion = _self._p_npcRotationMode0()
  _self._p_transitioning = true
  try {
    return stageNpcRotation.call(motion, requested, draft)
  } finally {
    _self._p_transitioning = false
  }
}

export function _m_stageNpcRotationCleanup(_self: AuthorityOriginalSpellWorld, requested: number, draft: ScriptTransactionDraft): OriginalNpcMotionRotationResult {
  check(!_self._p_npcSole()?.run, 'bound NPC Queue owns its rotation callbacks')
  check(
    !_self._p_preparing && !_self._p_restore && !_self._p_transitioning && !_self._p_loadingPcMotion && _self._p_reads === 0,
    'another source world transaction is outstanding',
  )
  const motion = _self._p_npcRotationMode0()
  _self._p_transitioning = true
  try {
    return cleanupNpcRotation.call(motion, requested, draft)
  } finally {
    _self._p_transitioning = false
  }
}

export function _m_prepareItemFlagsFinalizedWorld(_self: AuthorityOriginalSpellWorld, 
  context: Omit<AuthorityOriginalNpcMotionItemFlagsContext, 'references'>,
): PreparedAuthorityOriginalNpcMotionItemFlags | undefined {
  check(
    !_self._p_preparing &&
      !_self._p_restore &&
      !_self._p_transitioning &&
      !_self._p_loadingPcMotion &&
      !_self._p_actorItemFlags &&
      _self._p_reads === 0,
    'another source world transaction is outstanding',
  )
  const { options: o, owned } = _self._p_scope(),
    inputs = new Set<AuthorityOriginalNpcMotionInputs>()
  const movementRows = _self._p_npcRows()
  for (let i = 0; i < movementRows.length; i++) inputs.add(movementRows[i]!.inputs)
  for (const row of _self._p_actorRotationEnrollments.values()) if (row.kind === 'motion') inputs.add(row.inputs)
  if (inputs.size === 0) return undefined
  _self._p_transitioning = true
  const children: PreparedAuthorityOriginalNpcMotionItemFlags[] = [],
    retained = new Set<AuthorityOriginalNpcMotionInputs>()
  try {
    owned.backend.validate()
    // SAME sealed Ownership/Item candidate and genuine reference prefix for
    // every distinct retained Input owner; never recapture changed Flags.
    for (const input of inputs) {
      const child = prepareNpcItemFlags.call(input, { ...context, references: o.references })
      if (child) {
        children.push(child)
        retained.add(input)
      }
    }
    if (children.length === 0) return undefined
    const binding = {
      draft: new WeakRef(context.draft),
      inputs: retained,
      phase: 'prepared' as 'prepared' | 'applied' | 'undone' | 'published',
    }
    _self._p_actorItemFlags = binding
    const weak = new WeakRef(_self),
      release = () => {
        const owner = weak.deref()
        if (owner && owner._p_actorItemFlags === binding) owner._p_actorItemFlags = null
      }
    let phase: 'prepared' | 'applied' | 'undone' | 'published' = 'prepared',
      started = 0,
      tail = 0
    const attempt = (
        method: 'preflightRollback' | 'rollback' | 'publish' | 'discard',
        indices: readonly number[],
      ) => {
        const failures: unknown[] = []
        for (const index of indices)
          try {
            children[index]![method]()
          } catch (error) {
            failures.push(error)
          }
        if (failures.length) throw new AggregateError(failures, 'Actor Input item Flags ' + method + ' failed')
      },
      reverse = (count: number) => Array.from({ length: count }, (_, index) => count - index - 1)
    return Object.freeze({
      rollbackBarrier: true,
      preflightApply() {
        check(phase === 'prepared', 'item Flags binding replay')
        for (const child of children) child.preflightApply()
      },
      apply() {
        check(phase === 'prepared', 'item Flags binding apply replay')
        for (const child of children) {
          started++
          child.apply()
        }
        phase = 'applied'
        binding.phase = 'applied'
      },
      preflightRollback() {
        check(phase === 'prepared' || phase === 'applied', 'item Flags undo replay')
        attempt('preflightRollback', reverse(started))
      },
      rollback() {
        check(phase === 'prepared' || phase === 'applied', 'item Flags rollback replay')
        try {
          attempt('rollback', reverse(started))
        } finally {
          phase = 'undone'
          binding.phase = 'undone'
        }
      },
      // The actual Server common-frame outer tail calls this only AFTER the
      // physical item/Ownership/References undo. Retain every child until it.
      rollbackComplete() {
        check(phase === 'undone', 'item Flags outer rewind required')
        while (tail < children.length) {
          if (tail < started) children[tail]!.rollbackComplete()
          else children[tail]!.discard()
          tail++
        }
        phase = 'published'
        binding.phase = 'published'
        release()
      },
      publish() {
        check(phase === 'applied', 'item Flags publication before apply')
        try {
          attempt('publish', reverse(children.length))
        } finally {
          phase = 'published'
          binding.phase = 'published'
          release()
        }
      },
      discard() {
        if (phase === 'undone') return
        attempt('discard', reverse(children.length))
        release()
      },
    })
  } catch (error) {
    const failures: unknown[] = [error]
    for (let i = children.length - 1; i >= 0; i--)
      try {
        children[i]!.discard()
      } catch (cleanup) {
        failures.push(cleanup)
      }
    if (failures.length > 1) throw new AggregateError(failures, 'Actor Input item Flags preparation cleanup failed')
    throw error
  } finally {
    _self._p_transitioning = false
  }
}

export function _m_npcMovementCheckpointSnapshot(_self: AuthorityOriginalSpellWorld): OriginalNpcMovementSnapshot | null {
  return _self._p_read(() => {
    const rows = _self._p_npcRows()
    if (_self._p_npcMovementMode !== 'cohort' || rows.length === 0) return null
    check(_self._p_npcPlanningBudget && !_self._p_npcSnapshotBudget, 'actual single planning budget snapshot required')
    const budget = budgetSnapshot.call(_self._p_npcPlanningBudget),
      actors: OriginalNpcMovementSnapshot['actors'][number][] = [],
      root = _self._p_npcMotions
    _self._p_npcSnapshotBudget = budget
    try {
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i]!,
          motion = row.run
            ? snapshotAuthorityOriginalNpcQueuedMotion(row.motion)
            : snapshotNpcMotion.call(row.motion),
          image = row.run ? snapshotAuthorityOriginalNpcRunShared(row.run.queue) : null
        const run = image ? (({ budget: _, ...value }) => value)(image) : null
        npcAppend(actors, animationFreeze({ sourcePath: row.actor.sourcePath, motion, run }))
      }
      actors.sort((a, b) => (a.sourcePath < b.sourcePath ? -1 : a.sourcePath > b.sourcePath ? 1 : 0))
      check(_self._p_npcMotions === root, 'movement roster changed during checkpoint')
      const externalOrder: string[] = []
      for (let i = 0; i < _self._p_npcExternalOrder.length; i++)
        npcAppend(externalOrder, _self._p_runForQueue(_self._p_npcExternalOrder[i]!).options.actor.sourcePath)
      return readOriginalNpcMovementSnapshot({
        version: 1,
        profile: 'source-npc-movement-registry-v1',
        budget,
        actors,
        externalOrder,
      })
    } finally {
      _self._p_npcSnapshotBudget = null
    }
  })
}

export function _m_prepareNpcMotionFinalizedWorld(_self: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): PreparedAuthorityOriginalNpcMotion | undefined {
  check(
    !_self._p_preparing && !_self._p_restore && !_self._p_transitioning && !_self._p_loadingPcMotion,
    'another source world transaction is outstanding',
  )
  _self._p_scope()
  const row = _self._p_npcSole()
  if (!row) return undefined
  check(!row.run, 'bound NPC Queue requires the Queue/Route/Motion finalizer')
  check(
    !hasAuthorityOriginalNpcNativeRunDraftOperations(row.motion, draft),
    'native NPC run work requires the genuine Queue/Route/Motion finalizer',
  )
  _self._p_transitioning = true
  try {
    const rotation = hasNpcRotation.call(row.motion, draft),
      prepared = prepareNpcMotion.call(row.motion, draft)
    if (!rotation || !prepared) return prepared
    _self._p_npcRotationMode0(row.actor)
    return AuthorityOriginalSpellWorld._p_npcRotationReceipt(new WeakRef(_self), prepared)
  } finally {
    _self._p_transitioning = false
  }
}

export function _m_prepareNpcMovementFinalizedWorld(_self: AuthorityOriginalSpellWorld, 
  draft: ScriptTransactionDraft,
): PreparedAuthorityOriginalNpcMovementWorld | undefined {
  check(
    !_self._p_preparing && !_self._p_restore && !_self._p_transitioning && !_self._p_loadingPcMotion && _self._p_reads === 0,
    'another Source transition is outstanding',
  )
  _self._p_scope()
  const root = _self._p_npcMotions,
    all = _self._p_npcRows(),
    work = _self._p_animationWork,
    ordered: NpcMotionOwner[] = [],
    rows: PreparedAuthorityOriginalNpcMovementWorld['rows'][number][] = [],
    seen = new Set<AuthorityEntity>()
  if (work) {
    check(work.draft.deref() === draft && work.phase === 'preparing', 'actual movement draft required')
    for (let i = 0; i < work.dirtyRuns.length; i++) {
      const run = work.dirtyRuns[i]!,
        row = _self._p_npcRow(run.options.actor)
      check(row?.run === run && !seen.has(row.actor), 'movement dirty owner changed')
      seen.add(row.actor)
      npcAppend(ordered, row)
    }
  }
  for (let i = 0; i < all.length; i++) if (!seen.has(all[i]!.actor)) npcAppend(ordered, all[i]!)
  for (let i = 0; i < ordered.length; i++) {
    const row = ordered[i]!,
      run = row.run
    if (run) assertNpcRunQueue.call(_self, run.queue, run.options, draft, 'live')
  }
  _self._p_transitioning = true
  _self._p_npcRunFinalizingDraft = draft
  try {
    for (let i = 0; i < ordered.length; i++) {
      const row = ordered[i]!,
        run = row.run
      let queue: PreparedAuthorityOriginalNpcRunQueue | undefined,
        route: PreparedAuthorityOriginalNpcRouteRead | undefined,
        motion: PreparedAuthorityOriginalNpcMotion | undefined
      try {
        if (run) {
          queue = prepareAuthorityOriginalNpcRunQueueFinalizedWorld(run.queue, draft)
          route = prepareAuthorityOriginalNpcRouteFinalizedWorld(run.options.route, draft)
        }
        const native = hasAuthorityOriginalNpcNativeRunDraftOperations(row.motion, draft),
          rotation = !run && hasNpcRotation.call(row.motion, draft)
        check(!native || queue, 'native motion lacks its actual Queue participant')
        motion = prepareNpcMotion.call(row.motion, draft)
        check(!run || !motion || (native && queue), 'legacy NPC motion cannot mix with its bound native Queue')
        if (!run && motion && rotation)
          motion = AuthorityOriginalSpellWorld._p_npcRotationReceipt(new WeakRef(_self), motion, row.actor)
        if (queue || route || motion)
          npcAppend(
            rows,
            animationFreeze({
              actor: row.actor,
              queueOwner: run?.queue ?? null,
              routeOwner: run?.options.route ?? null,
              motionOwner: row.motion,
              equipmentFlagsOnly:
                !!queue &&
                !route &&
                !motion &&
                !!run &&
                isAuthorityOriginalNpcRunEquipmentFlags(run.queue, queue, draft),
              inventoryFlagsOnly:
                !!queue &&
                !route &&
                !motion &&
                !!run &&
                isAuthorityOriginalNpcRunInventoryFlags(run.queue, queue, draft),
              controlRequestOnly:
                !!queue && !motion && !!run && isAuthorityOriginalNpcRunControlRequest(run.queue, queue, draft),
              pickupRequestOnly: !!queue && !!run && isAuthorityOriginalNpcRunPickupRequest(run.queue, queue, draft),
              pickupEffectOnly:
                !!queue &&
                !route &&
                !motion &&
                !!run &&
                isAuthorityOriginalNpcRunPickupEffect(run.queue, queue, draft),
              queue,
              route,
              motion,
            }),
          )
      } catch (error) {
        for (const child of [motion, route, queue]) child?.discard()
        throw error
      }
    }
    check(_self._p_npcMotions === root, 'movement cohort changed during finalization')
    return rows.length ? animationFreeze({ rows: animationFreeze(rows) }) : undefined
  } catch (error) {
    const failures: unknown[] = [error]
    for (let i = rows.length - 1; i >= 0; i--) {
      const row = rows[i]!
      for (const child of [row.motion, row.route, row.queue])
        try {
          child?.discard()
        } catch (cleanup) {
          failures.push(cleanup)
        }
    }
    if (failures.length > 1) throw new AggregateError(failures, 'NPC cohort preparation cleanup failed')
    throw error
  } finally {
    _self._p_npcRunFinalizingDraft = null
    _self._p_transitioning = false
  }
}

export function _m__p_read<T>(_self: AuthorityOriginalSpellWorld, action: (owned: Owned) => T): T {
  check(!_self._p_preparing && !_self._p_restore && !_self._p_transitioning, 'source restoration reserves world reads')
  const { options, owned } = _self._p_scope()
  _self._p_reads++
  try {
    owned.backend.validate()
    const result = action(owned)
    check(_self._p_options === options && _self._p_owned === owned, 'world changed during read')
    return result
  } finally {
    _self._p_reads--
  }
}

export function _m__p_sourcePcTurns(_self: AuthorityOriginalSpellWorld): readonly OriginalSourcePcTurnCheckpoint[] {
  const { options: o } = _self._p_scope(),
    core = _self._p_animation
  if (!core) {
    check(_self._p_pcActions.length === 0, 'PC turn lost its common owner')
    return animationFreeze([])
  }
  check(!_self._p_sourceAttack || _self._p_pcActions.length === 0, 'Native PC actions retain their defining checkpoint')
  const rows = _self._p_pcActions.map(row => {
      check(
        row.kind === 'pc-turn' &&
          row.state.process === null &&
          row.pins.length === 1 &&
          row.pins[0]!.actor.deref() === o.player,
        'complete standalone PC turn required',
      )
      _self._p_assertPcAction(row, readOriginalAnimationSchedulerCells(core))
      const { slot, generation, allocationSerial, lane, subject } = row.common
      return {
        cell: { slot, generation, allocationSerial, lane, subject },
        state: row.state,
        initialData: row.data,
        notifications: row.notifications,
      }
    }),
    saved = readOriginalSourcePcTurns(rows)
  assertOriginalSourcePcTurnsScheduler(
    saved,
    readOriginalAnimationSchedulerView(core),
    o.player.sourcePath,
    !!_self._p_pcCombatServer,
  )
  return saved
}

export function _m__p_sourcePcCombatCheckpoint(_self: AuthorityOriginalSpellWorld, death?: OriginalPcDeathCheckpoint): OriginalSourcePcCombatCheckpoint {
  const { options: o, owned } = _self._p_scope(),
    core = _self._p_animation
  check(!_self._p_sourceAttack && _self._p_pcCombatServer && core, 'actual standalone PC combat snapshot required')
  const aid = death
      ? { word: death.currentAid, revision: death.aidRevision, fidgetKey: null }
      : readAuthorityOriginalSourcePcStationaryAid(owned.aid, _self),
    cells = readOriginalAnimationSchedulerCells(core),
    view = readOriginalAnimationSchedulerView(core)
  check(
    JSON.stringify({
      ..._self._p_sourceCombat,
      pcCritterFlags: 0,
      itemTriggerSourceLow: 0,
      itemTriggerSourceHigh: 0,
    }) === JSON.stringify(createOriginalSourceCombatState()),
    'standalone combat snapshot cannot drop other Source state',
  )
  const fidgets = _self._p_fidgets.map(f => {
      check(f.actor.deref() === o.player, 'standalone PC checkpoint cannot adopt another idle actor')
      _self._p_assertFidget(f, cells)
      const { slot, generation, allocationSerial, lane, subject } = f.common
      return {
        cell: { slot, generation, allocationSerial, lane, subject },
        state: f.state,
        initialData: f.data,
        notifications: f.notifications,
        initialDueNative: f.dueNative,
      }
    }),
    fidget = aid.fidgetKey ? fidgets.find((_, i) => _self._p_fidgets[i]!.common.key === aid.fidgetKey)?.cell : null
  check(!aid.fidgetKey || fidget, 'PC idle word has no actual common payload')
  const saved = readOriginalSourcePcCombatCheckpoint(
      {
        version: 2,
        flags: _self._p_sourceCombat.pcCritterFlags,
        itemTriggerSource: {
          low: _self._p_sourceCombat.itemTriggerSourceLow,
          high: _self._p_sourceCombat.itemTriggerSourceHigh,
        },
        aid: { word: aid.word, revision: aid.revision, fidget: fidget ?? null },
        fidgets,
      },
      death,
    ),
    self = animationApply(animationReferenceHandle, o.references, [o.player])
  check(
    self && animationApply(animationReferenceResolve, o.references, [self])?.entity === o.player,
    'actual PC checkpoint trigger Reference required',
  )
  assertOriginalSourcePcCombatTrigger(saved, self)
  assertOriginalSourcePcCombatScheduler(saved, view, o.player.sourcePath)
  return saved
}

export function _m_sourcePcStationaryRestore(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalCurrentAid | AuthorityOriginalPcMotion,
  generation: AuthorityOriginalSourceRestoreGeneration,
) {
  const r = _self._p_pcStationaryRestore,
    { options: o, owned } = _self._p_scope(),
    common = _self._p_animationRestore
  check(
    r &&
      r.work.generation === generation &&
      _self._p_preparing === r.work.token &&
      common?.generation === generation &&
      (owner === owned.aid || owner === _self._p_pcMotion) &&
      !_self._p_sourceAttack,
    'actual preparing standalone PC restore required',
  )
  readAuthorityOriginalSourceRestore(generation, _self._p_animationOwners(), 'before')
  _self._p_pcCombatOwners()
  const s = r.image.stance,
    fidget = s.aid.fidget
      ? common.receipt.cells.find(
          c =>
            c.lane === 'fidget' &&
            c.subject === o.player.sourcePath &&
            c.slot === s.aid.fidget!.slot &&
            c.generation === s.aid.fidget!.generation &&
            c.allocationSerial === s.aid.fidget!.allocationSerial,
        )
      : null
  check(!s.aid.fidget || fidget, 'PC restore word lost its actual common allocation')
  const death = r.image.version === 4 ? r.image.death : null
  if (death?.aidBound) {
    const clip = readOriginalPcDeathArt(_self._p_pcMotionContent!, s.aid.word),
      state = death.goal!.state
    if (state.flags & 0x10)
      check(
        clip.rawFps > 0 && state.frameIntervalMs === Math.trunc(1000 / clip.rawFps),
        'standalone death timing differs from its actual ART',
      )
  } else (s.flags ? readOriginalPcCombatStandArt : readOriginalPcUnarmedStandArt)(_self._p_pcMotionContent!, s.aid.word)
  return animationFreeze({
    actor: o.player,
    content: _self._p_pcMotionContent!,
    word: s.aid.word,
    revision: s.aid.revision,
    fidgetKey: fidget?.key ?? null,
    motion: r.image.motion,
    death,
    deathKey: r.deathKey,
  })
}

export function _m__p_prepareSourcePcTurnBinding(_self: AuthorityOriginalSpellWorld, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  rows: readonly OriginalSourcePcTurnCheckpoint[],
  restoring: boolean,
  withCombatIdle = false,
  withDeath = false,
): PreparedAuthorityOriginalSourceBinding {
  const { options: o } = _self._p_scope(),
    before = _self._p_pcActions,
    expected = _self._p_animationOwners(),
    source = readAuthorityOriginalSourceRestore(generation, expected, 'before')
  check(
    !_self._p_sourceAttack &&
      _self._p_pcMotion &&
      _self._p_animation &&
      (!restoring || _self._p_animationRestore?.generation === generation),
    'actual standalone PC turn generation required',
  )
  const view = restoring ? _self._p_animationRestore!.receipt.view : readOriginalAnimationSchedulerView(_self._p_animation),
    cells = restoring ? _self._p_animationRestore!.receipt.cells : readOriginalAnimationSchedulerCells(_self._p_animation)
  assertOriginalSourcePcTurnsScheduler(rows, view, o.player.sourcePath, withCombatIdle, withDeath)
  const beforeCells = restoring
    ? _self._p_animationRestore!.beforeCells
    : readOriginalAnimationSchedulerCells(_self._p_animation)
  for (const row of before) _self._p_assertPcAction(row, beforeCells)
  const candidates = readAuthorityRuntimeReferenceCandidate(
      source.allocations,
      o.references,
      o.manager,
      source.registry,
    ),
    member = candidates.find(row => row.actor === o.player)
  check(member?.row.active, 'actual restored PC Reference candidate required')
  for (const row of rows)
    check(
      member.row.handle.low === row.initialData.self.low && member.row.handle.high === row.initialData.self.high,
      'saved turn differs from actual PC Reference candidate',
    )
  const lease = animationApply(projectileAllocationLease, o.manager, [o.player]) as ReturnType<
    Manager['captureEntityAllocation']
  >
  let after: readonly PcActionCell[] | null = null,
    phase: 'prepared' | 'applied' | 'undone' | 'published' | 'closed' = 'prepared'
  const fresh: EntityPlanningAllocationStamp[] = [],
    releaseFresh = () => {
      for (const stamp of fresh) disposeManagerPlanningAllocation(o.manager, stamp)
      fresh.length = 0
    },
    prefix = (where: AuthorityOriginalSourceRestorePhase) => {
      check(_self._p_scope().options === o && !_self._p_sourceAttack, 'PC turn Source owner changed')
      const current = readAuthorityOriginalSourceRestore(generation, expected, where)
      check(current.references === o.references, 'PC turn Reference service changed')
      check(
        _self._p_pcActions === (phase === 'applied' || phase === 'published' ? after : before),
        'PC turn roster prefix changed',
      )
    },
    releaseBefore = () => {
      for (const row of before) for (const pin of row.pins) _self._p_disposeActorPlanningAllocation(pin)
    }
  return animationFreeze({
    preflightApply: () => {
      check(phase === 'prepared', 'PC turn restore apply replay')
      prefix('before')
    },
    apply: () => {
      check(phase === 'prepared', 'PC turn restore apply replay')
      prefix('installed')
      try {
        const restored = rows.map(saved => {
          const cell = cells.find(
            c =>
              c.slot === saved.cell.slot &&
              c.generation === saved.cell.generation &&
              c.allocationSerial === saved.cell.allocationSerial &&
              c.lane === 'pc-turn' &&
              c.subject === o.player.sourcePath,
          )
          check(
            cell &&
              animationApply(animationReferenceResolve, o.references, [saved.initialData.self])?.entity === o.player,
            'installed PC turn allocation missing',
          )
          const notifications: OriginalNotificationWrites[] = []
          for (let i = 2; i <= 10; i += 2)
            npcAppend(
              notifications,
              animationApply(fidgetCapture, o.references, [
                animationFreeze({
                  low: saved.initialData.knownWords[i]!,
                  high: saved.initialData.knownWords[i + 1]!,
                }),
              ]),
            )
          check(
            JSON.stringify(notifications) === JSON.stringify(saved.notifications),
            'PC turn notifications differ from actual restored References',
          )
          const stamp = captureManagerPlanningAllocationFromLease(
            o.manager,
            o.player as unknown as Entity,
            o.manager.entities,
            lease,
          )
          npcAppend(fresh, stamp)
          return animationFreeze({
            kind: 'pc-turn' as const,
            common: cell,
            data: saved.initialData,
            state: saved.state,
            notifications: saved.notifications,
            pins: animationFreeze([
              animationFreeze({ actor: new WeakRef(o.player), handle: saved.initialData.self, stamp }),
            ]),
          })
        })
        for (const row of restored) _self._p_assertPcAction(row, cells)
        after = animationFreeze(restored)
        _self._p_pcActions = after
        phase = 'applied'
      } catch (error) {
        releaseFresh()
        throw error
      }
    },
    preflightRollback: () => {
      check(phase === 'prepared' || phase === 'applied', 'PC turn restore undo replay')
      if (phase === 'applied') prefix('installed')
    },
    rollback: () => {
      check(phase === 'prepared' || phase === 'applied', 'PC turn restore undo replay')
      if (phase === 'applied') {
        prefix('installed')
        _self._p_pcActions = before
      }
      releaseFresh()
      phase = 'undone'
    },
    rollbackComplete: () => {
      check(phase === 'undone', 'PC turn outer undo required')
      prefix('rollback-complete')
      phase = 'closed'
    },
    publish: () => {
      check(phase === 'applied', 'PC turn publication before installation')
      prefix('publication')
      releaseBefore()
      fresh.length = 0
      phase = 'published'
    },
    // The common composer discards children before the outer Reference/registry
    // rewind. Keep UNDONE reserved for the parent's real rollbackComplete.
    discard: () => {
      if (phase === 'closed' || phase === 'published' || phase === 'undone') return
      check(phase !== 'applied', 'undo PC turns before release')
      releaseFresh()
      phase = 'closed'
    },
  })
}

export function _m__p_prepareSourcePcActionRegistration(_self: AuthorityOriginalSpellWorld, 
  generation: AuthorityOriginalSourceRestoreGeneration,
): PreparedAuthorityOriginalSourceBinding {
  const { options: o } = _self._p_scope(),
    expected = _self._p_animationOwners(),
    source = readAuthorityOriginalSourceRestore(generation, expected, 'before'),
    before = _self._p_pcActions,
    deaths = _self._p_deaths,
    core = _self._p_animation,
    epoch = _self._p_animationEpoch,
    revision = _self._p_animationRevision
  check(
    !_self._p_sourceAttack &&
      _self._p_pcCombatServer &&
      core &&
      source.mode === 'registration' &&
      (before.length > 0 || deaths.length > 0) &&
      before.every(
        row =>
          (row.kind === 'pc-move' || row.kind === 'knockdown' || row.kind === 'attack') && row.state.process === null,
      ) &&
      _self._p_fidgets.length === 0,
    'actual standalone action registration required',
  )
  const animationWork =
      _self._p_restore?.corpseLifecycle || _self._p_animationWork?.deathBloodOrigin
        ? _self._p_bloodRegistrationWork(generation)
        : null,
    cells = animationWork?.beforeCells ?? readOriginalAnimationSchedulerCells(core)
  const operands = [
    ...before.flatMap(row => {
      _self._p_assertPcAction(row, cells)
      return row.pins
    }),
    ...deaths.map(row => {
      _self._p_assertPcDeath(row, cells)
      return { actor: row.actor, handle: row.data.self, stamp: row.stamp }
    }),
  ]
  const rows = operands.map(pin => {
    const actor = pin.actor.deref()
    check(actor, 'retained PC action operand expired')
    const member = readAuthorityRuntimeReferenceCandidateSelectedMember(
      source.allocations,
      o.references,
      o.manager,
      source.registry,
      actor,
      'before',
      source.registration,
    )
    check(
      member?.row.active &&
        member.actor === actor &&
        member.row.handle.low === pin.handle.low &&
        member.row.handle.high === pin.handle.high,
      'PC action operand differs from actual registration candidate',
    )
    return {
      pin,
      actor,
      lease: animationApply(projectileAllocationLease, o.manager, [actor]) as ReturnType<
        Manager['captureEntityAllocation']
      >,
      before: animationApply(animationWeakGet, _self._p_actorPlanningRegistrations, [pin.stamp]) as
        | { stamp: EntityPlanningAllocationStamp; registry: ReadonlyMap<string, Entity> }
        | undefined,
      after: undefined as { stamp: EntityPlanningAllocationStamp; registry: ReadonlyMap<string, Entity> } | undefined,
    }
  })
  let phase: 'prepared' | 'applied' | 'undone' | 'published' | 'closed' = 'prepared'
  const prefix = (where: AuthorityOriginalSourceRestorePhase) => {
      const after = animationWork?.phase === 'applied' || animationWork?.phase === 'published'
      check(
        _self._p_scope().options === o &&
          !_self._p_sourceAttack &&
          _self._p_pcActions === before &&
          _self._p_deaths === (after ? animationWork.deathsAfter : deaths) &&
          _self._p_animation === core &&
          _self._p_animationEpoch === epoch &&
          (_self._p_animationRevision === revision ||
            (animationWork &&
              [animationWork.appliedRevision, animationWork.undoneRevision].includes(_self._p_animationRevision))),
        'PC action registration prefix changed',
      )
      const now = readAuthorityOriginalSourceRestore(generation, expected, where)
      check(
        now.registry === source.registry && now.beforeRegistry === source.beforeRegistry,
        'PC action registration generation changed',
      )
      return now
    },
    actors = () => {
      for (const row of before) _self._p_assertPcAction(row, cells)
      for (const row of deaths) _self._p_assertPcDeath(row, cells)
    },
    rewind = () => {
      for (const row of rows) {
        if (row.before)
          animationApply(animationWeakSet, _self._p_actorPlanningRegistrations, [row.pin.stamp, row.before])
        else animationApply(animationWeakDelete, _self._p_actorPlanningRegistrations, [row.pin.stamp])
        if (row.after) disposeManagerPlanningAllocation(o.manager, row.after.stamp)
        row.after = undefined
      }
    }
  return animationFreeze({
    preflightApply: () => {
      check(phase === 'prepared', 'PC action registration apply replay')
      prefix('before')
      actors()
    },
    apply: () => {
      check(phase === 'prepared', 'PC action registration apply replay')
      const now = prefix('installed')
      try {
        for (const row of rows)
          row.after = {
            registry: now.registry,
            stamp: captureManagerPlanningAllocationFromLease(
              o.manager,
              row.actor as unknown as Entity,
              now.registry,
              row.lease,
            ),
          }
        for (const row of rows)
          animationApply(animationWeakSet, _self._p_actorPlanningRegistrations, [row.pin.stamp, row.after!])
        actors()
        phase = 'applied'
      } catch (error) {
        rewind()
        throw error
      }
    },
    preflightRollback: () => {
      check(phase === 'prepared' || phase === 'applied', 'PC action registration undo replay')
      if (phase === 'applied') {
        prefix('installed')
        actors()
      }
    },
    rollback: () => {
      check(phase === 'prepared' || phase === 'applied', 'PC action registration undo replay')
      if (phase === 'applied') {
        prefix('installed')
        actors()
        rewind()
      }
      phase = 'undone'
    },
    rollbackComplete: () => {
      check(phase === 'undone', 'PC action outer registry rewind required')
      prefix('rollback-complete')
      actors()
      phase = 'closed'
    },
    publish: () => {
      check(phase === 'applied', 'PC action registration publication before apply')
      prefix('publication')
      actors()
      for (const row of rows) disposeManagerPlanningAllocation(o.manager, row.before?.stamp ?? row.pin.stamp)
      phase = 'published'
    },
    discard: () => {
      if (phase === 'closed' || phase === 'published' || phase === 'undone') return
      check(phase === 'prepared', 'undo PC action registry before release')
      phase = 'closed'
    },
  })
}

export function _m__p_prepareSourcePcCombatBinding(_self: AuthorityOriginalSpellWorld, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  saved: OriginalSourcePcCombatCheckpoint,
  restoring: boolean,
): PreparedAuthorityOriginalSourceBinding {
  const { options: o } = _self._p_scope(),
    before = _self._p_fidgets,
    beforeCombat = _self._p_sourceCombat,
    expected = _self._p_animationOwners(),
    source = readAuthorityOriginalSourceRestore(generation, expected, 'before')
  check(
    !_self._p_sourceAttack &&
      _self._p_pcMotion &&
      _self._p_animation &&
      (!restoring || _self._p_animationRestore?.generation === generation),
    'actual standalone PC combat generation required',
  )
  const view = restoring ? _self._p_animationRestore!.receipt.view : readOriginalAnimationSchedulerView(_self._p_animation),
    cells = restoring ? _self._p_animationRestore!.receipt.cells : readOriginalAnimationSchedulerCells(_self._p_animation),
    beforeCells = restoring ? _self._p_animationRestore!.beforeCells : cells
  assertOriginalSourcePcCombatScheduler(saved, view, o.player.sourcePath)
  for (const row of before) {
    check(row.actor.deref() === o.player, 'PC combat cannot rebind another idle actor')
    _self._p_assertFidget(row, beforeCells)
  }
  const candidates = readAuthorityRuntimeReferenceCandidate(
      source.allocations,
      o.references,
      o.manager,
      source.registry,
    ),
    member = candidates.find(row => row.actor === o.player)
  check(member?.row.active, 'actual restored PC Reference candidate required')
  assertOriginalSourcePcCombatTrigger(saved, member.row.handle)
  for (const row of saved.fidgets)
    check(
      member.row.handle.low === row.initialData.self.low && member.row.handle.high === row.initialData.self.high,
      'saved idle differs from actual PC Reference candidate',
    )
  const lease = animationApply(projectileAllocationLease, o.manager, [o.player]) as ReturnType<
      Manager['captureEntityAllocation']
    >,
    afterCombat = animationFreeze({
      ...beforeCombat,
      pcCritterFlags: saved.flags,
      itemTriggerSourceLow: saved.itemTriggerSource.low,
      itemTriggerSourceHigh: saved.itemTriggerSource.high,
    })
  let after: readonly FidgetCell[] | null = null,
    phase: 'prepared' | 'applied' | 'undone' | 'published' | 'closed' = 'prepared'
  const fresh: EntityPlanningAllocationStamp[] = [],
    releaseFresh = () => {
      for (const stamp of fresh) disposeManagerPlanningAllocation(o.manager, stamp)
      fresh.length = 0
    },
    prefix = (where: AuthorityOriginalSourceRestorePhase) => {
      check(_self._p_scope().options === o && !_self._p_sourceAttack, 'PC combat Source owner changed')
      _self._p_pcCombatOwners()
      readAuthorityOriginalSourceRestore(generation, expected, where)
      check(
        _self._p_fidgets === (phase === 'applied' || phase === 'published' ? after : before) &&
          _self._p_sourceCombat === (phase === 'applied' || phase === 'published' ? afterCombat : beforeCombat),
        'PC combat restore prefix changed',
      )
    }
  return animationFreeze({
    preflightApply: () => {
      check(phase === 'prepared', 'PC combat restore apply replay')
      prefix('before')
    },
    apply: () => {
      check(phase === 'prepared', 'PC combat restore apply replay')
      prefix('installed')
      try {
        const restored = saved.fidgets.map(f => {
          const cell = cells.find(
            c =>
              c.lane === 'fidget' &&
              c.subject === o.player.sourcePath &&
              c.slot === f.cell.slot &&
              c.generation === f.cell.generation &&
              c.allocationSerial === f.cell.allocationSerial,
          )
          check(
            cell &&
              animationApply(animationReferenceResolve, o.references, [f.initialData.self])?.entity === o.player,
            'installed PC idle allocation missing',
          )
          const notifications: OriginalNotificationWrites[] = []
          for (let i = 2; i <= 10; i += 2)
            npcAppend(
              notifications,
              animationApply(fidgetCapture, o.references, [
                animationFreeze({ low: f.initialData.knownWords[i]!, high: f.initialData.knownWords[i + 1]! }),
              ]),
            )
          check(
            JSON.stringify(notifications) === JSON.stringify(f.notifications),
            'PC idle notifications differ from actual restored References',
          )
          const stamp = captureManagerPlanningAllocationFromLease(
            o.manager,
            o.player as unknown as Entity,
            o.manager.entities,
            lease,
          )
          npcAppend(fresh, stamp)
          return animationFreeze({
            common: cell,
            data: f.initialData,
            state: f.state,
            notifications: f.notifications,
            actor: new WeakRef(o.player),
            actorId: o.player.sourcePath,
            stamp,
            dueNative: f.initialDueNative,
          })
        })
        for (const f of restored) _self._p_assertFidget(f, cells)
        after = animationFreeze(restored)
        _self._p_fidgets = after
        _self._p_sourceCombat = afterCombat
        phase = 'applied'
      } catch (error) {
        releaseFresh()
        throw error
      }
    },
    preflightRollback: () => {
      check(phase === 'prepared' || phase === 'applied', 'PC combat restore undo replay')
      if (phase === 'applied') prefix('installed')
    },
    rollback: () => {
      check(phase === 'prepared' || phase === 'applied', 'PC combat restore undo replay')
      if (phase === 'applied') {
        prefix('installed')
        _self._p_fidgets = before
        _self._p_sourceCombat = beforeCombat
      }
      releaseFresh()
      phase = 'undone'
    },
    rollbackComplete: () => {
      check(phase === 'undone', 'PC combat outer undo required')
      prefix('rollback-complete')
      phase = 'closed'
    },
    publish: () => {
      check(phase === 'applied', 'PC combat publication before installation')
      prefix('publication')
      for (const f of before) _self._p_disposeActorPlanningAllocation(f)
      fresh.length = 0
      phase = 'published'
    },
    discard: () => {
      if (phase === 'closed' || phase === 'published' || phase === 'undone') return
      check(phase !== 'applied', 'undo PC combat before release')
      releaseFresh()
      phase = 'closed'
    },
  })
}

export function _m__p_prepareSourcePcStationaryBinding(_self: AuthorityOriginalSpellWorld, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  turns: readonly OriginalSourcePcTurnCheckpoint[],
  restoring: boolean,
  stance?: OriginalSourcePcCombatCheckpoint,
  withDeath = false,
): PreparedAuthorityOriginalSourceBinding {
  const turn = _self._p_prepareSourcePcTurnBinding(generation, turns, restoring, !!stance, withDeath)
  try {
    return stance ? npcBindingGroup([turn, _self._p_prepareSourcePcCombatBinding(generation, stance, restoring)])! : turn
  } catch (error) {
    turn.discard()
    throw error
  }
}

export function _m__p_assertStandaloneDeathScheduler(_self: AuthorityOriginalSpellWorld, 
  image: Extract<StandalonePcCheckpoint, { version: 4 }>,
  view: OriginalAnimationSchedulerView,
): readonly OriginalAnimationSavedCell[] {
  const goal = image.death.goal,
    rows = goal ? [goal, ...image.blood] : image.blood,
    actual = view.cells.filter(row => row.lane === 'death' || row.lane === 'blood'),
    cells: OriginalAnimationSavedCell[] = []
  check(
    view.phase === 'idle' && view.inFlight === null && view.pending.length === 0,
    'standalone death checkpoint requires a quiescent common scheduler',
  )
  for (const { state, cell } of rows) {
    check(state.process === null, 'standalone death checkpoint cannot split a callback')
    if (!cell) continue
    check(
      state.active &&
        actual.some(row => sameStandaloneDeathCell(row, cell)) &&
        !cells.some(row => row.slot === cell.slot),
      'invalid standalone death or blood goal allocation',
    )
    const event = view.main.filter(
      e => e.slot === cell.slot && e.generation === cell.generation && e.allocationSerial === cell.allocationSerial,
    )
    check(
      event.length === 1 &&
        event[0]!.dueNative === state.dueNative &&
        view.physicalScratch[cell.slot]!.frameIntervalMs === state.frameIntervalMs,
      'standalone death or blood deadline differs',
    )
    cells.push(cell)
  }
  check(cells.length === actual.length, 'standalone death or blood allocation has no saved payload')
  return cells
}

export function _m_assertStandalonePcDeathCheckpointable(_self: AuthorityOriginalSpellWorld): void {
  const o = _self._p_scope().options
  _self._p_pcCombatOwners()
  check(
    !_self._p_sourceAttack &&
      _self._p_pcMotion &&
      _self._p_animation &&
      !_self._p_animationWork &&
      !_self._p_animationRestore &&
      !_self._p_pcActions.length &&
      !_self._p_fidgets.length,
    'finish the standalone strike before saving or loading',
  )
  const result = readAuthorityResourceOriginalPcDeath(o.resources, o.player)
  const cells = readOriginalAnimationSchedulerCells(_self._p_animation)
  if (result.outcome === 'completed') {
    const death = _self._p_deaths[0]
    check(
      _self._p_deaths.length === 1 && death && !death.state.process,
      'standalone death checkpoint requires a completed callback boundary',
    )
    _self._p_assertPcDeath(death, cells)
  } else check(_self._p_deaths.length === 0, 'vetoed death cannot retain a standalone death goal')
  snapshotMotion(_self._p_pcMotion)
}

export function _m__p_prepareStandalonePcDeathBinding(_self: AuthorityOriginalSpellWorld, 
  work: Restore,
  generation: AuthorityOriginalSourceRestoreGeneration,
  image: StandalonePcCheckpoint,
  deathKey: object | null,
  bloodRestore?: AuthorityBloodBirthRestore,
): PreparedAuthorityOriginalSourceBinding {
  const { options: o } = _self._p_scope(),
    before = _self._p_deaths,
    beforeBlood = _self._p_blood,
    beforeStates = _self._p_bloodStates,
    expected = _self._p_animationOwners(),
    source = readAuthorityOriginalSourceRestore(generation, expected, 'before'),
    common = _self._p_animationRestore,
    death = image.version === 4 ? image.death : null,
    savedBlood = image.version === 4 ? image.blood : [],
    savedBodies = image.version === 4 ? image.bloodBodies : null,
    bloodOwner = bloodRestore ? _self._p_bloodServices().owner : null
  check(
    common?.generation === generation &&
      (!death || (death.actorId === o.player.sourcePath && death.playerId === o.player.id)),
    'standalone death must join its actual player and common scheduler',
  )
  check(
    (!beforeBlood.length && !savedBodies) || (bloodOwner && bloodRestore),
    'death blood requires its actual body restore',
  )
  const verifyBlood = (registry: ReadonlyMap<string, Entity>) => {
    if (!bloodOwner || !bloodRestore) return
    const body = readAuthorityBloodRestoreImage(bloodOwner, bloodRestore, o.manager, registry)
    check(
      savedBodies ? nativeBloodImageKey(body) === nativeBloodImageKey(savedBodies) : body.bodies.length === 0,
      'standalone blood body and payload image differ',
    )
  }
  verifyBlood(source.registry)
  for (const row of beforeBlood) _self._p_assertBloodCell(row, common.beforeCells)
  for (const row of before) _self._p_assertPcDeath(row, common.beforeCells)
  const commonFor = (cell: OriginalAnimationSavedCell) => {
    const allocation = common.receipt.cells.find(row => sameStandaloneDeathCell(row, cell))
    check(allocation, 'standalone death or blood allocation is absent')
    return allocation
  }
  const actorFor = (id: string, handle: Readonly<{ low: number; high: number }>) => {
    const actual = animationApply(animationReferenceResolve, o.references, [handle])?.entity
    check(
      actual &&
        actual.sourcePath === id &&
        actual.map === o.map &&
        o.manager.entities.get(actual.id) === (actual as unknown as Entity),
      'standalone death or blood Reference differs',
    )
    return actual
  }
  const owned = () => _self._p_preparing === work.token || _self._p_restore === work
  const flags = _self._p_prepareCorpseFlags(generation, o.player, death?.corpseApplied ?? false, owned)
  const spatial: EntitySpatialAllocationStamp[] = [],
    afterStates = new NpcOwnerMap<BloodCell, BloodRuntimeState>()
  let applied = false,
    after: readonly DeathCell[] = [],
    afterBlood: readonly BloodCell[] = [],
    stamp: EntityPlanningAllocationStamp | undefined
  const checkRoster = () =>
    check(
      owned() &&
        _self._p_deaths === (applied ? after : before) &&
        _self._p_blood === (applied ? afterBlood : beforeBlood) &&
        _self._p_bloodStates === (applied ? afterStates : beforeStates),
      'standalone death restore roster changed',
    )
  const releaseAfter = () => {
    if (stamp) {
      disposeManagerPlanningAllocation(o.manager, stamp)
      stamp = undefined
    }
    for (const id of spatial) disposeManagerSpatialAllocation(o.manager, id)
    spatial.length = 0
  }
  return animationFreeze({
    preflightApply: () => {
      checkRoster()
      flags.preflightApply()
    },
    apply: () => {
      checkRoster()
      readAuthorityOriginalSourceRestore(generation, expected, 'installed')
      try {
        verifyBlood(o.manager.entities)
        if (death?.goal) {
          const g = death.goal,
            actor = actorFor(death.actorId, g.initialData.self),
            allocation = g.cell ? commonFor(g.cell) : null
          check(
            actor === o.player && deathKey && (!allocation || allocation.key === deathKey),
            'standalone death ART and common key differ',
          )
          const notifications: OriginalNotificationWrites[] = []
          for (let i = 2; i <= 10; i += 2)
            npcAppend(
              notifications,
              i === 2 && actor.base.flags.has('Destroyed')
                ? readAuthorityPcCorpseDeathNotification(o.references, _self.pcCorpseOwner()!, actor)
                : animationApply(fidgetCapture, o.references, [
                    animationFreeze({ low: g.initialData.knownWords[i]!, high: g.initialData.knownWords[i + 1]! }),
                  ]),
            )
          check(
            JSON.stringify(notifications) === JSON.stringify(g.notifications),
            'standalone death notifications differ from its restored References',
          )
          stamp = captureManagerPlanningAllocation(o.manager, actor as unknown as Entity, o.manager.entities)
          after = animationFreeze([
            animationFreeze({
              state: g.state,
              key: deathKey,
              common: allocation,
              actor: new WeakRef(actor),
              actorId: death.actorId,
              stamp,
              data: g.initialData,
              notifications: g.notifications,
              dueNative: g.initialDueNative,
            }),
          ])
        }
        afterBlood = animationFreeze(
          savedBlood.map(saved => {
            check(bloodOwner, 'actual standalone blood owner required')
            const row = _self._p_restoreBloodCell(
              bloodOwner,
              actorFor(saved.state.actorId, saved.initialData.self),
              saved,
              saved.cell ? commonFor(saved.cell) : null,
              spatial,
            )
            afterStates.set(row, animationFreeze({ goal: saved.state, decays: saved.decays }))
            return row
          }),
        )
        flags.apply()
      } catch (error) {
        releaseAfter()
        throw error
      }
      _self._p_deaths = after
      _self._p_blood = afterBlood
      _self._p_bloodStates = afterStates
      applied = true
    },
    preflightRollback: () => {
      checkRoster()
      flags.preflightRollback()
    },
    rollback: () => {
      checkRoster()
      flags.rollback()
      _self._p_deaths = before
      _self._p_blood = beforeBlood
      _self._p_bloodStates = beforeStates
      applied = false
      releaseAfter()
    },
    rollbackComplete: checkRoster,
    publish: () => {
      checkRoster()
      flags.publish?.()
      for (const row of before) _self._p_disposeActorPlanningAllocation(row)
      for (const row of beforeBlood) disposeManagerSpatialAllocation(o.manager, row.stamp)
    },
    discard: () => flags.discard(),
  })
}

export function _m__p_pcCheckpointSnapshot(_self: AuthorityOriginalSpellWorld, owned: Owned): OriginalPcMotionWorldCheckpoint | null {
  if (!_self._p_scope().options.pcMotion) return null
  check(
    _self._p_pcMotion && _self._p_pcMotionInputs && !_self._p_loadingPcMotion,
    'runtime motion content must be fully loaded before checkpoint',
  )
  if (!_self._p_sourceAttack && _self._p_pcCombatServer) {
    const { options: o } = _self._p_scope()
    if (readAuthorityResourceActor(o.resources, o.player).life === 'dead') {
      const death = _self.sourcePcDeathCheckpoint(null),
        cells = readOriginalAnimationSchedulerCells(_self._p_animation!),
        bloodBodies = _self._p_bloodServer ? snapshotAuthorityBloodBodies(_self._p_bloodServices().owner) : null,
        blood = _self._p_blood.map(row => {
          _self._p_assertBloodCell(row, cells)
          const { goal: state, decays } = _self._p_bloodRuntime(row),
            c = state.active ? row.common : null
          const cell = c
            ? {
                slot: c.slot,
                generation: c.generation,
                allocationSerial: c.allocationSerial,
                lane: c.lane,
                subject: c.subject,
              }
            : null
          return {
            cell,
            state,
            decays,
            initialState: row.initialState,
            initialData: row.data,
            notifications: row.notifications,
          }
        })
      const image = readOriginalPcMotionWorldCheckpoint({
        version: 4,
        turns: [],
        stance: _self._p_sourcePcCombatCheckpoint(death),
        motion: snapshotMotion(_self._p_pcMotion),
        death,
        blood,
        bloodBodies,
      })
      check(image.version === 4, 'standalone death checkpoint profile required')
      _self._p_assertStandaloneDeathScheduler(image, readOriginalAnimationSchedulerView(_self._p_animation!))
      return image
    }
    return animationFreeze({
      version: 3,
      turns: _self._p_sourcePcTurns(),
      stance: _self._p_sourcePcCombatCheckpoint(),
      motion: snapshotMotion(_self._p_pcMotion),
    })
  }
  const currentAid = snapshotPcAid(owned.aid),
    motion = snapshotMotion(_self._p_pcMotion)
  check(
    peekAuthorityOriginalCurrentAid(owned.aid, _self._p_scope().options.player) === currentAid.currentAid,
    'PC motion checkpoint word changed during read',
  )
  const turns = _self._p_sourcePcTurns()
  return Object.freeze({ version: turns.length ? 2 : 1, ...(turns.length ? { turns } : {}), motion, currentAid })
}

export function _m_snapshot(_self: AuthorityOriginalSpellWorld): OriginalOverlayCurrentWordSnapshot {
  return _self._p_read(owned => {
    _self._p_pcCheckpointSnapshot(owned)
    const rows = _self._p_npcRows()
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!
      if (row.run) snapshotAuthorityOriginalNpcQueuedMotion(row.motion)
      else snapshotNpcMotion.call(row.motion)
    }
    return snapshotAuthorityOriginalOverlayWords(owned.pool)
  })
}

export function _m_preparePcMotionFinalizedWorld(_self: AuthorityOriginalSpellWorld, 
  draft: ScriptTransactionDraft,
): PreparedAuthorityOriginalSpellWorldPcMotion | undefined {
  check(
    !_self._p_preparing && !_self._p_restore && !_self._p_transitioning && !_self._p_loadingPcMotion,
    'another source world transaction is outstanding',
  )
  const { owned } = _self._p_scope(),
    owner = _self._p_pcMotion
  if (!owner) return undefined
  const attack = _self._p_animationWork,
    pair = _self._p_sourceAttack
  if (
    attack &&
    attack.draft.deref() === draft &&
    attack.phase === 'preparing' &&
    (attack.pcStrikePresentation.length ||
      attack.pcCombatCommandPresentation.length ||
      attack.pcAttackPresentation.length ||
      attack.pcFidgetPresentation.length ||
      attack.pcCombatExitPresentation.length ||
      attack.pcStunPresentation.length ||
      attack.pcKnockdownPresentation.length ||
      attack.pcDeathPresentation.length)
  ) {
    check(
      attack.pcStrikePresentation.length
        ? readAuthorityOriginalPcStrikeAidWork(owned.aid, _self, draft)
        : attack.pcCombatCommandPresentation.length
          ? readAuthorityOriginalPcCombatCommandAidWork(owned.aid, _self, draft)
          : attack.pcCombatExitPresentation.length
            ? readAuthorityOriginalPcCombatExitAidWork(owned.aid, _self, draft)
            : attack.pcDeathPresentation.length
              ? readAuthorityOriginalPcDeathAidWork(owned.aid, _self, draft)
              : attack.pcKnockdownPresentation.length
                ? readAuthorityOriginalPcKnockdownAidWork(owned.aid, _self, draft)
                : attack.pcStunPresentation.length
                  ? readAuthorityOriginalPcStunAidWork(owned.aid, _self, draft)
                  : attack.pcFidgetPresentation.length
                    ? readAuthorityOriginalPcFidgetAidWork(owned.aid, _self, draft)
                    : pair && readAuthorityOriginalSourcePcCombatAidWork(owned.aid, _self, pair.native, draft),
      'Source PC word has lost its genuine common Work',
    )
    check(
      hasAuthorityOriginalPcMotionDraft(owner, draft) === attack.pcStrikePresentation.some(step => step.facing),
      'Source combat word can share only its own strike-facing motion draft',
    )
    return undefined // The common animation frame owns the strike's Aid and facing receipts.
  }
  _self._p_transitioning = true
  let motion: PreparedAuthorityOriginalPcMotion | undefined
  try {
    const stationaryTurn = hasAuthorityOriginalPcStationaryTurnDraft(owner, _self, draft),
      stationaryCleanup = hasAuthorityOriginalPcStationaryCleanupDraft(owner, _self, draft)
    motion = prepareMotion(owner, draft)
    const currentAid = preparePcAid(owned.aid, draft)
    return motion || currentAid ? Object.freeze({ motion, currentAid, stationaryTurn, stationaryCleanup }) : undefined
  } catch (error) {
    motion?.discard()
    throw error
  } finally {
    _self._p_transitioning = false
  }
}

export function _m__p_npcRunRestoreBinding(_self: AuthorityOriginalSpellWorld, 
  route: PreparedAuthorityOriginalNpcRouteRegistration,
  queue: PreparedAuthorityOriginalSourceBinding & { finishPublication?(): void },
): PreparedAuthorityOriginalSourceBinding & { finishPublication(): void } {
  const children = [route, queue] as const
  let phase: 'prepared' | 'applied' | 'undone' | 'published' | 'complete' = 'prepared',
    started = 0,
    tail = 0
  return animationFreeze({
    preflightApply() {
      check(phase === 'prepared' && started === 0, 'Run restore binding replay')
      for (const child of children) child.preflightApply()
    },
    apply() {
      check(phase === 'prepared', 'Run restore binding apply replay')
      for (const child of children) {
        started++
        child.apply()
      }
      phase = 'applied'
    },
    preflightRollback() {
      check(phase === 'prepared' || phase === 'applied', 'Run restore binding undo replay')
      for (let i = started - 1; i >= 0; i--) children[i]!.preflightRollback()
    },
    rollback() {
      check(phase === 'prepared' || phase === 'applied', 'Run restore binding rewind replay')
      for (let i = started - 1; i >= 0; i--) children[i]!.rollback()
      phase = 'undone'
    },
    rollbackComplete() {
      check(phase === 'undone', 'Run restore binding needs outer physical rewind')
      while (tail < children.length) {
        if (tail < started) children[tail]!.rollbackComplete()
        else children[tail]!.discard()
        tail++
      }
      phase = 'complete'
    },
    publish() {
      check(phase === 'applied', 'Run restore binding publication before apply')
      for (let i = children.length - 1; i >= 0; i--) children[i]!.publish()
      phase = 'published'
    },
    finishPublication() {
      check(phase === 'published', 'Run restore binding publication is incomplete')
      queue.finishPublication?.()
      route.finishPublication()
      phase = 'complete'
    },
    discard() {
      if (phase === 'undone' || phase === 'published' || phase === 'complete') return
      check(phase === 'prepared' && started === 0, 'rewind Run restore binding before release')
      queue.discard()
      route.discard()
      phase = 'complete'
    },
  })
}

export function _m__p_joinNpcRunMotionCheckpoint(_self: AuthorityOriginalSpellWorld, 
  run: NpcRun,
  image: OriginalNpcMotionQueuedCheckpoint,
  generation: AuthorityOriginalSourceRestoreGeneration,
): void {
  check(_self._p_runForQueue(run.queue) === run, 'queued Motion restore needs its actual Run owner')
  const { state } = readAuthorityOriginalNpcRunRestoreState(run.queue, generation, _self._p_animationOwners(), 'before'),
    process = state.process,
    frame = state.frames[state.frames.length - 1]
  check(
    state.actorId === image.sourcePath &&
      image.sourcePath === run.options.actor.sourcePath &&
      image.mapId === run.options.map.id,
    'Run and Motion checkpoint actor/map differ',
  )
  // These two committed control boundaries have just completed the verified
  // native begin/update callback. Other pop/cleanup/tail phases intentionally
  // retain their own physical state and must not inherit these comparisons.
  if (process?.phase === 'control' && process.control === 0x10000000 && frame?.goal === 5) {
    const base = process.scheduleBase === 'current' ? process.animationMs : process.eventMs
    if (state.currentState === 8 && process.delay === 0) {
      check(
        image.native && image.locomotion.mode !== null && image.locomotion.dueGameMs === base + 8,
        'native movement begin checkpoint deadline differs',
      )
    } else if (state.currentState === 2 && process.delay === 0xfffffffe) {
      check(
        image.native &&
          image.locomotion.mode !== null &&
          image.locomotion.awaitingCenter === ((state.path.flags & 2) !== 0) &&
          image.locomotion.dueGameMs === base + state.frameIntervalMs * 8,
        'native movement update checkpoint deadline/center differs',
      )
    }
  }
}

export function _m_prepareRestore(_self: AuthorityOriginalSpellWorld, 
  image: unknown,
  context: AuthorityOriginalSpellWorldRestoreContext,
): PreparedAuthorityOriginalSpellWorld {
  check(
    !_self._p_nativeAttackRestore && !_self._p_nativeAttackRestorePreparing,
    'native attack restoration reserves the World',
  )
  check(
    (animationApply(npcCaptureSetSize, _self._p_npcCapturePending, []) as number) === 0,
    'actual NPC capture prefix reserves Source restore',
  )
  check(
    !_self._p_preparing && !_self._p_restore && !_self._p_transitioning && !_self._p_loadingPcMotion && _self._p_reads === 0,
    'another source world transaction is outstanding',
  )
  const roster = _self._p_npcRows(),
    root = _self._p_npcMotions,
    routes: { row: NpcMotionOwner; receipt: PreparedAuthorityOriginalNpcRouteRegistration | null }[] = [],
    npcRuns: (PreparedAuthorityOriginalSourceBinding & { finishPublication?(): void })[] = [],
    npcMotions: PreparedAuthorityOriginalSourceBinding[] = [],
    npcInputs: PreparedAuthorityOriginalSourceBinding[] = []
  try {
    for (let i = 0; i < roster.length; i++) {
      const row = roster[i]!
      if (row.run) {
        const { route, ...options } = row.run.options
        npcAppend(routes, { row, receipt: reserveAuthorityOriginalNpcRouteRegistration(route, options) })
      }
    }
  } catch (error) {
    for (let i = routes.length - 1; i >= 0; i--) routes[i]!.receipt?.discard()
    throw error
  }
  const token = Object.freeze({})
  _self._p_preparing = token
  const work: Restore = {
    token,
    generation: null,
    animation: null,
    binding: null,
    inputs: null,
    motion: null,
    npcInputs: null,
    npcMotion: null,
    npcRun: null,
    actorAnimation: null,
    words: null,
    runs: null,
    casting: null,
    phase: 'prepared',
    tail: 0,
    started: new Set(),
    applied: new Set(),
    last: 'casting',
  }
  try {
    const { options: o, owned } = _self._p_scope()
    let pc: OriginalPcMotionWorldCheckpoint | undefined
    const native = context.nativeCombat,
      rewindPcDeath =
        !native && _self._p_pcCombatServer !== null && readAuthorityResourceActor(o.resources, o.player).life === 'dead'
    work.npcExperience = _self._p_prepareNpcExperienceRestore(context.npcExperienceSnapshot, work)
    if (native) {
      check(
        _self._p_sourceAttack?.native === native.native && o.pcMotion && _self._p_pcMotion && _self._p_pcMotionInputs,
        'native checkpoint requires the actual paired Native and PC owners',
      )
      check(
        context.pcMotionSnapshot == null && context.animationSnapshot == null,
        'native checkpoint owns its PC and common scheduler images',
      )
    } else
      check(
        ![..._self._p_actorRotationEnrollments.values()].some(row => row.kind === 'native-impact'),
        'Native defender restore requires its actual Native generation',
      )
    owned.backend.validate()
    if (o.pcMotion && !native) {
      if (rewindPcDeath) _self.assertStandalonePcDeathCheckpointable()
      else _self._p_pcCheckpointSnapshot(owned)
      pc = readOriginalPcMotionWorldCheckpoint(context.pcMotionSnapshot)
      check(!rewindPcDeath || 'stance' in pc, 'standalone death requires its coordinated checkpoint profile')
      check(
        context.pcLocation &&
          context.pcLocation.length === 2 &&
          context.pcLocation.every(value => Number.isSafeInteger(value) && value >= 0 && value <= 0x7fffffff) &&
          pc.motion.mapId === (context.pcMap ?? o.map).id &&
          pc.motion.location[0] === context.pcLocation[0] &&
          pc.motion.location[1] === context.pcLocation[1],
        'PC checkpoint differs from restored location',
      )
    } else
      check(
        context.pcMotionSnapshot === undefined || context.pcMotionSnapshot === null,
        'default source world refuses a PC motion checkpoint',
      )
    const saved: {
        row: NpcMotionOwner
        motion: OriginalNpcMotionIdleCheckpoint | OriginalNpcMotionQueuedCheckpoint
        location: Position
        run: OriginalNpcRunSharedSnapshot | null
      }[] = [],
      externalAfter: AuthorityOriginalNpcRunQueue[] = []
    let budgetImage: unknown = undefined
    if (_self._p_npcMovementMode === 'cohort') {
      check(
        context.npcMotionSnapshot == null && context.npcRunSnapshot == null && context.npcLocation === undefined,
        'cohort restore refuses singular movement aliases',
      )
      const group = readOriginalNpcMovementSnapshot(context.npcMovementSnapshot),
        locations = context.npcLocations
      check(
        group.actors.length === roster.length &&
          locations instanceof NpcOwnerMap &&
          !types.isProxy(locations) &&
          animationApply(npcOwnerSize, locations, []) === roster.length,
        'complete actual movement locations/roster required',
      )
      budgetImage = group.budget
      for (let i = 0; i < group.actors.length; i++) {
        const value = group.actors[i]!
        let row: NpcMotionOwner | undefined
        for (let j = 0; j < roster.length; j++) if (roster[j]!.actor.sourcePath === value.sourcePath) row = roster[j]
        check(row && Boolean(row.run) === Boolean(value.run), 'saved movement actor or Queue enrollment differs')
        const location = animationApply(npcOwnerGet, locations, [row.actor]) as Position | undefined
        check(
          location &&
            location.length === 2 &&
            location.every(v => Number.isSafeInteger(v) && v >= 0 && v <= 0x7fffffff) &&
            value.motion.mapId === o.map.id &&
            value.motion.location[0] === location[0] &&
            value.motion.location[1] === location[1],
          'movement checkpoint differs from its actual restored actor location',
        )
        if (!row.run) snapshotNpcMotion.call(row.motion)
        npcAppend(saved, {
          row,
          motion: value.motion,
          location,
          run: value.run ? npcMovementRunImage(value.run, group.budget) : null,
        })
      }
      for (let i = 0; i < group.externalOrder.length; i++) {
        const run = _self._p_runForSubject(group.externalOrder[i]!)
        check(run, 'saved external order has no actual Queue owner')
        npcAppend(externalAfter, run.queue)
      }
    } else {
      check(
        context.npcMovementSnapshot == null && context.npcLocations === undefined,
        'legacy world refuses a cohort checkpoint',
      )
      const row = _self._p_npcSole()
      if (row) {
        if (!row.run) snapshotNpcMotion.call(row.motion)
        const motion = row.run
            ? readOriginalNpcMotionQueuedCheckpoint(context.npcMotionSnapshot)
            : readOriginalNpcMotionIdleCheckpoint(context.npcMotionSnapshot),
          location = context.npcLocation
        check(
          location &&
            location.length === 2 &&
            location.every(v => Number.isSafeInteger(v) && v >= 0 && v <= 0x7fffffff) &&
            motion.mapId === o.map.id &&
            motion.location[0] === location[0] &&
            motion.location[1] === location[1],
          'NPC checkpoint differs from restored source actor location',
        )
        const run = row.run ? readOriginalNpcRunSharedSnapshot(context.npcRunSnapshot) : null
        if (!row.run) check(context.npcRunSnapshot == null, 'unbound world refuses NPC Run image')
        npcAppend(saved, { row, motion, location, run })
        budgetImage = run?.budget
        if (run?.state.process?.origin === 'external') npcAppend(externalAfter, row.run!.queue)
      } else
        check(
          context.npcMotionSnapshot == null && context.npcRunSnapshot == null,
          'unbound world refuses NPC movement checkpoint',
        )
    }
    check(
      _self._p_npcMotions === root && (!_self._p_casting || _self._p_casting === context.casting),
      'restore cannot replace movement/Casting owners',
    )
    pairCasting(context.casting, owned.backend)
    work.generation = new AuthorityOriginalSourceRestoreGeneration({
      manager: o.manager,
      map: o.map,
      player: o.player,
      target: o.target,
      resources: o.resources,
      preparedResources: context.resources,
      references: o.references,
      allocations: context.references.allocations,
      registry: context.registry,
      registration: context.registration,
      scripts: o.scripts,
      ...(context.pcMap ? { pcMap: context.pcMap } : {}),
    })
    if (context.equipmentFlags) {
      const e = context.equipmentFlags
      check(
        !_self._p_npcEquipmentRestore &&
          e.root.world === _self &&
          e.root.manager === o.manager &&
          e.root.map === o.map &&
          e.root.player === o.player &&
          e.root.scripts === o.scripts &&
          e.root.resources === o.resources &&
          e.root.ownership === o.ownership &&
          e.root.references === o.references,
        'equipment restore has a foreign Source world',
      )
      _self._p_npcEquipmentRestore = Object.freeze({ work, ...e, generation: work.generation })
      bindAuthorityOriginalNpcEquipmentOwnershipRestore(
        e.owner,
        e.token,
        _self,
        work.generation,
        e.transaction,
        e.proof,
      )
      bindOriginalSocialNpcEquipmentRestore(o.social, e.proof, {
        owner: e.owner,
        root: e.root,
        token: e.token,
        transaction: e.transaction,
        generation: work.generation,
      })
    }
    if (context.agendaFlags) {
      const e = context.agendaFlags
      check(
        !_self._p_npcAgendaRestore &&
          context.equipmentFlags &&
          e.proof === context.equipmentFlags.proof &&
          e.root === context.equipmentFlags.root &&
          e.root.world === _self,
        'agenda restore requires the same actual Source flag proof',
      )
      _self._p_npcAgendaRestore = Object.freeze({ work, ...e, generation: work.generation })
      bindAuthorityOriginalNpcAgendaRestore(e.owner, e.token, work.generation, e.transaction, e.proof)
      bindOriginalSocialNpcAgendaRestore(o.social, e.proof, {
        owner: e.owner,
        root: e.root,
        token: e.token,
        transaction: e.transaction,
        generation: work.generation,
      })
    }
    if (native) {
      work.nativeCombat = _self._p_prepareNativeCombatRestore(
        native.native,
        work.generation,
        native.image,
        native.budget,
        native.projectiles,
        native.blood,
        work,
      )
      const actual = _self._p_nativeAttackRestore as NativeAttackRestore | null
      check(actual && actual.generation === work.generation, 'parent lost its actual native reservation')
      // The saved effect can be authenticated only after its Native damage
      // payload and actual candidate References have joined this generation.
      // Checking it in Server's early DATA validation has no such owner yet.
      for (const row of _self._p_actorRotationEnrollments.values()) {
        check(row.kind === 'native-impact', 'Native defender restore has another rotation owner')
        assertAuthoritySourceActorRestorePresentationEffects(owned.pool, image, row.actor)
      }
      const motion = actual.image.pcMotion
      check(
        context.pcLocation &&
          context.pcLocation.length === 2 &&
          context.pcLocation.every(value => Number.isSafeInteger(value) && value >= 0 && value <= 0x7fffffff) &&
          motion.mapId === o.map.id &&
          motion.location[0] === context.pcLocation[0] &&
          motion.location[1] === context.pcLocation[1],
        'native PC checkpoint differs from restored location',
      )
      work.nativeActor = prepareAuthorityOriginalAttackNativeRestore(
        native.native,
        work.generation,
        actual.image,
        native.placement,
        native.motionContent,
      )
    } else if (_self._p_animation) {
      const stationary = pc && 'stance' in pc ? pc : undefined,
        death = stationary?.version === 4 ? stationary : undefined
      work.animation = _self._p_prepareAnimationRestore(
        context.animationSnapshot,
        work.generation,
        budgetImage,
        animationFreeze(externalAfter),
        pc?.turns,
        stationary?.stance.fidgets,
        death,
      )
      if (pc) {
        work.pcTurns = _self._p_prepareSourcePcStationaryBinding(
          work.generation,
          pc.turns ?? [],
          true,
          stationary?.stance,
          !!death,
        )
        if (stationary) {
          const goal = death?.death.goal,
            cell = goal?.cell
          const deathKey = cell
            ? (_self._p_animationRestore!.receipt.cells.find(row => sameStandaloneDeathCell(row, cell))?.key ?? null)
            : goal
              ? animationFreeze({})
              : null
          check(!goal || deathKey, 'standalone death goal requires its actual restore key')
          _self._p_pcStationaryRestore = { work, image: stationary, deathKey }
          if (death || rewindPcDeath)
            work.pcTurns = npcBindingGroup([
              work.pcTurns,
              _self._p_prepareStandalonePcDeathBinding(
                work,
                work.generation,
                stationary,
                deathKey,
                context.standaloneBloodRestore,
              ),
            ])!
        }
      }
    } else check(context.animationSnapshot == null, 'unbound world refuses common animation image')
    for (let i = 0; i < saved.length; i++) {
      const value = saved[i]!
      if (value.row.run) {
        const queue = prepareAuthorityOriginalNpcRunSharedRestore(
          value.row.run.queue,
          value.run,
          work.generation,
          _self._p_animationOwners(),
        )
        let reservation: (typeof routes)[number] | undefined
        for (let j = 0; j < routes.length; j++) if (routes[j]!.row === value.row) reservation = routes[j]
        check(reservation?.receipt, 'actual Route reservation missing')
        npcAppend(npcRuns, _self._p_npcRunRestoreBinding(reservation.receipt, queue))
        reservation.receipt = null
      }
    }
    work.npcRun = npcBindingGroup(npcRuns)
    const goals = _self._p_animationRestore
      ? {
          clockNative: _self._p_animationRestore.after.clockNative,
          pumpRemainder: _self._p_animationRestore.after.pumpRemainder,
        }
      : actorAnimationSavedClock(context.castingSnapshot)
    if (_self._p_actorAnimation)
      work.actorAnimation = _self._p_animation
        ? prepareAuthorityOriginalActorAnimationSharedRestore(
            _self._p_actorAnimation,
            context.actorAnimationSnapshot,
            work.generation,
            _self._p_animationOwners(),
          )
        : _self._p_actorAnimation.prepareRestore(
            context.actorAnimationSnapshot,
            work.generation,
            _self._p_animationOwners(),
            goals,
          )
    work.casting = prepareCasting(context.casting, context.castingSnapshot, context.runs, work.generation)
    work.actorAnimation = _self._p_prepareActorAnimationBinding(
      work.generation,
      o.target,
      context.actorAnimationSnapshot,
      goals,
      context.ownershipFlags,
      'restore',
      work.actorAnimation ?? undefined,
    )
    work.words = prepareAuthorityOriginalOverlayWordRestore(
      owned.pool,
      image,
      work.generation,
      context.restoredEpoch,
      context.pcCorpse ? { ...context.pcCorpse, world: _self } : undefined,
      context.npcCorpse ? { ...context.npcCorpse, world: _self } : undefined,
      context.npcDestruction ? { ...context.npcDestruction, world: _self } : undefined,
    )
    if (pc) {
      work.motion = prepareMotionRestore(
        _self._p_pcMotion!,
        work.generation,
        o.target,
        pc.motion,
        'currentAid' in pc ? pc.currentAid : undefined,
        undefined,
        'stance' in pc ? _self : undefined,
      )
      work.inputs = prepareInputRestore(_self._p_pcMotionInputs!, work.generation, o.target)
    } else if (native) {
      work.motion = prepareAuthorityOriginalNativePcMotionRestore(_self._p_pcMotion!, _self, work.generation)
      work.inputs = prepareInputRestore(_self._p_pcMotionInputs!, work.generation, o.target)
    }
    // All logical Queue candidates exist before the shared Input reservations.
    const inputOwners = new Set<AuthorityOriginalNpcMotionInputs>()
    for (let i = 0; i < saved.length; i++) {
      const value = saved[i]!,
        row = value.row
      if (value.motion.profile === 'selected-source-npc17106-queued-motion-checkpoint-v1') {
        check(row.run, 'queued Motion requires its actual Queue')
        _self._p_joinNpcRunMotionCheckpoint(row.run, value.motion, work.generation)
        npcAppend(
          npcMotions,
          prepareAuthorityOriginalNpcQueuedMotionRestore(
            row.motion,
            work.generation,
            o.target,
            value.motion,
            value.location,
          ),
        )
      } else npcAppend(npcMotions, prepareNpcRestore.call(row.motion, work.generation, o.target, value.motion))
    }
    work.npcMotion = npcBindingGroup(npcMotions)
    for (let i = 0; i < saved.length; i++) {
      const inputs = saved[i]!.row.inputs
      if (!inputOwners.has(inputs)) {
        inputOwners.add(inputs)
        npcAppend(
          npcInputs,
          prepareNpcInputRestore.call(
            inputs,
            work.generation,
            o.target,
            context.ownershipFlags,
            context.equipmentFlags,
            context.agendaFlags,
          ),
        )
      }
    }
    work.npcInputs = npcBindingGroup(npcInputs)
    work.binding = owned.backend.prepareRestoreBinding(
      work.generation,
      pc && 'currentAid' in pc ? pc.currentAid : undefined,
      undefined,
      native ? _self : undefined,
      undefined,
      undefined,
      pc && 'stance' in pc ? _self : undefined,
    )
    check(
      _self._p_preparing === token &&
        !_self._p_restore &&
        _self._p_options === o &&
        _self._p_owned === owned &&
        _self._p_npcMotions === root,
      'source world changed during preparation',
    )
    work.runs = context.runs
    _self._p_restore = work
    return pc || native || saved.length || work.actorAnimation
      ? _self._p_receipt(
          work,
          ['binding', 'words', 'runs', 'casting'],
          [
            'generation',
            ...(work.npcExperience ? (['npcExperience'] as const) : []),
            ...(work.animation ? (['animation'] as const) : []),
            ...(pc || native ? (['inputs', 'motion'] as const) : []),
            ...(native ? (['nativeCombat', 'nativeActor'] as const) : []),
            ...(work.pcTurns ? (['pcTurns'] as const) : []),
            ...(saved.length ? (['npcInputs', 'npcMotion'] as const) : []),
            ...(work.npcRun ? (['npcRun'] as const) : []),
            ...(work.actorAnimation ? (['actorAnimation'] as const) : []),
          ],
        )
      : _self._p_receipt(work, [
          'generation',
          ...(work.npcExperience ? (['npcExperience'] as const) : []),
          ...(work.animation ? (['animation'] as const) : []),
          'binding',
          'words',
          'runs',
          'casting',
        ])
  } catch (error) {
    const failures: unknown[] = [error]
    const cleanup: ({ discard(): void } | null | undefined)[] = [
      work.npcExperience,
      work.binding,
      work.actorAnimation,
      work.npcRun,
      work.npcInputs,
      work.npcMotion,
      work.motion,
      work.inputs,
      work.words,
      work.casting,
      work.pcTurns,
      work.nativeActor,
      work.nativeCombat,
      work.animation,
      work.generation,
    ]
    if (!work.npcRun) for (let i = npcRuns.length - 1; i >= 0; i--) npcAppend(cleanup, npcRuns[i]!)
    if (!work.npcMotion) for (let i = npcMotions.length - 1; i >= 0; i--) npcAppend(cleanup, npcMotions[i]!)
    if (!work.npcInputs) for (let i = npcInputs.length - 1; i >= 0; i--) npcAppend(cleanup, npcInputs[i]!)
    for (let i = routes.length - 1; i >= 0; i--) npcAppend(cleanup, routes[i]!.receipt)
    for (let i = 0; i < cleanup.length; i++)
      try {
        cleanup[i]?.discard()
      } catch (failure) {
        failures.push(failure)
      }
    _self._p_release(work)
    if (failures.length > 1) throw new AggregateError(failures, 'Source movement restore preparation cleanup failed')
    throw error
  } finally {
    if (_self._p_pcStationaryRestore?.work === work) _self._p_pcStationaryRestore = null
    if (_self._p_preparing === token) _self._p_preparing = null
  }
}
