// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { AuthorityEntity } from '../AuthorityTypes'
import type AuthorityOriginalNpcEquipment from '../AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalInventorySpeedGrant } from '../AuthorityOriginalInventorySpeed'
import type {
  AuthorityOriginalNpcEquipmentExpected,
  AuthorityOriginalNpcEquipmentPickupCompletion,
} from '../AuthorityOriginalNpcEquipment'
import { performance } from 'node:perf_hooks'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import ScriptEngine, { type ScriptNativePlanningState } from '../../../shared/scripting/ScriptEngine'
import Prototype from '../../../shared/entity/Prototype'
import Entity from '../../../shared/entity/Entity'
import {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntityPlanningAllocationStamp,
  type EntitySpatialAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  readOwnedRegistryProperty,
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
} from '../../../shared/entity/OwnedRegistryGeneration'
import InventoryOwnership from '../InventoryOwnership'
import AuthoritySourceGroundOrder from '../AuthoritySourceGroundOrder'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningPoint,
  readAuthorityRawPlanningFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import { copyOriginalNotificationReference, type OriginalNotificationReference } from '../OriginalNotificationReferences'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidateKey,
  type AuthorityRuntimeReferenceCandidateRow,
} from '../AuthorityRuntimeReferences'
import type AuthorityOriginalNpcMotion from '../AuthorityOriginalNpcMotion'
import {
  type OriginalNpcMotionRunResult,
  readAuthorityOriginalNpcRunMotionEffect,
  stageAuthorityOriginalNpcRunBegin,
  stageAuthorityOriginalNpcRunUpdate,
  stageAuthorityOriginalNpcRunMoveCleanup,
  stageAuthorityOriginalNpcRunRootCleanup,
  stageAuthorityOriginalNpcRunRotation,
  stageAuthorityOriginalNpcPickupFinish,
  readAuthorityOriginalNpcCurrentAid,
} from '../AuthorityOriginalNpcMotion'
import {
  readAuthorityOriginalNpcMotionInputs,
  readAuthorityOriginalNpcRunInputs,
} from '../AuthorityOriginalNpcMotionInputs'
import { readAuthorityOriginalNpcPlannerInputs } from '../AuthorityOriginalNpcPlannerInputs'
import OriginalConversationState from '../OriginalConversationState'
import {
  assertOriginalSocialCatalog,
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  originalSocialInt,
  type OriginalSocialCatalog,
} from '../../dialogue/OriginalSocialCatalog'
import type AuthorityOriginalNpcRouteWorld from '../AuthorityOriginalNpcRouteWorld'
import type AuthorityOriginalSourceRestoreGeneration from '../AuthorityOriginalSourceRestore'
import {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'
import {
  readAuthorityOriginalSpellCastingEmptyClock,
  captureAuthorityOriginalEmptyRegistrationClock,
  assertAuthorityOriginalEmptyRegistrationClock,
  type AuthorityOriginalEmptyRegistrationClock,
} from '../AuthorityOriginalSpellCasting'
import type AuthorityOriginalSpellCasting from '../AuthorityOriginalSpellCasting'
import type {
  OriginalAnimationCellKey,
  OriginalAnimationCellView,
  OriginalAnimationDispatch,
  OriginalAnimationClock,
  OriginalAnimationSchedulerCheckpoint,
} from '../OriginalAnimationScheduler'
import {
  type AuthorityOriginalNpcRouteWorldOptions,
  reserveAuthorityOriginalNpcRouteRegistration,
  reserveAuthorityOriginalNpcRouteRegistrationPrefix,
  type PreparedAuthorityOriginalNpcRouteRegistration,
  readAuthorityOriginalNpcRoutePickupNear as routePickupNear,
  readAuthorityOriginalNpcRouteCollision as routeCollision,
  readAuthorityOriginalNpcRouteCollisionBlocked as routeBlocked,
  readAuthorityOriginalNpcRouteAdjacent as routeAdjacent,
  readAuthorityOriginalNpcRouteTerrainBlocked as routeTerrain,
  readAuthorityOriginalNpcRouteFirstRestriction as routeRestriction,
  readAuthorityOriginalNpcRouteObjectRestricts as routeRestricts,
  readAuthorityOriginalNpcRouteFirstSpecialRestriction as routeSpecial,
  readAuthorityOriginalNpcRouteDestinationBlocked as routeDestination,
  readAuthorityOriginalNpcRouteSelectedObjectFlags as routeBaseFlags,
  assertAuthorityOriginalNpcRoutePlanningInstall as routePlanningInstall,
  planAuthorityOriginalNpcRouteNativePath as routeNativePath,
  tryAuthorityOriginalNpcRouteAdjacentNativePath as routeAdjacentNativePath,
  readAuthorityOriginalNpcRouteSelectedRunFacts as routeRunFacts,
  readAuthorityOriginalNpcRouteRunSceneryContext as routeSceneryContext,
  readAuthorityOriginalNpcRouteRunNextTileInterrupt as routeNextTileInterrupt,
  lookupAuthorityOriginalNpcRouteFootstep as routeFootstep,
  runAuthorityOriginalNpcRouteCenterEffects as routeCenter,
} from '../AuthorityOriginalNpcRouteWorld'
import {
  assertAuthorityOriginalSourceRegistrationQueuePrefix,
  assertAuthorityOriginalSourceRegistrationQueueWorld,
  assertAuthorityOriginalSourceRegistrationOperation,
  reviewAuthorityOriginalSourceRegistrationCurrentSupplier,
  type AuthorityOriginalSourceRegistrationPrefix,
  type AuthorityOriginalSourceRegistrationOperation,
  assertAuthorityOriginalNpcRunQueueWorld,
  readAuthorityOriginalNpcRunQueueInitialState,
  readAuthorityOriginalNpcRunQueuePolicy,
  readAuthorityOriginalNpcRunRegistrationEnabled,
  readAuthorityOriginalNpcRunCombatMode,
  readAuthorityOriginalNpcPickupCounter,
  appendAuthorityOriginalNpcRunRegistrationCaptures,
  accountAuthorityOriginalNpcRun,
  arbitrateAuthorityOriginalNpcRunPriority,
  presentAuthorityOriginalNpcRunMutedSound,
  readAuthorityOriginalNpcRunCasting,
  readAuthorityOriginalNpcRunActorPriority,
  assertAuthorityOriginalNpcRunSchedulerBinding,
  readAuthorityOriginalNpcRunSchedulerWork,
  readAuthorityOriginalNpcRunSchedulerClock as worldSchedulerClock,
  captureAuthorityOriginalNpcRunSchedulerRegistration,
  assertAuthorityOriginalNpcRunSchedulerRegistration,
  readAuthorityOriginalNpcRunSchedulerSnapshot,
  readAuthorityOriginalNpcRunSchedulerRestore,
} from '../AuthorityOriginalSpellWorld'
import {
  createOriginalQueuedRunState,
  validateOriginalRunScratch,
  validateOriginalQueuedRunState,
  requestOriginalQueuedRun,
  requestOriginalQueuedMoveNear,
  interruptOriginalQueuedRun,
  stepOriginalQueuedRun,
  type OriginalQueuedRunState,
  type OriginalRunContext,
  type OriginalRunNativePoint,
  type OriginalRunPath,
  type OriginalRunScratch,
  type OriginalQueuedRunHost,
} from '../OriginalQueuedRun'
import { findOriginalRunPath, type OriginalRunPlannerHost } from '../OriginalRunPlanner'
import type {
  AuthorityNpcPlanningBudgetReading,
  AuthorityNpcPlanningBudgetCheckpoint,
  OriginalNpcPlanningBudgetImage,
  OriginalNpcPlanningBudgetState,
} from '../AuthorityOriginalNpcPlanningBudget'
import { originalActorCollisionFlags } from '../OriginalActorCollision'
import { originalSpellRotationBetween } from '../OriginalSpellGeometry'
import AuthorityOriginalNpcRunQueue from '../AuthorityOriginalNpcRunQueue'
import {
  EquipmentWeakRef,
  InventoryGrantSet,
  RegistrationPrefixError,
  RegistrationPrefixWeakRef,
  check,
  clock,
  decodeSavedRunState,
  encodeSavedRunState,
  equipmentEnrollment,
  equipmentFreeze,
  handleFor,
  integer,
  inventorySpeedGrant,
  missing,
  optionKeys,
  owners,
  pair,
  pickupActualRegistry,
  pickupArrayMap,
  pickupBaseFlagNames,
  pickupErrorAppend,
  pickupErrors,
  pickupItemFlagNames,
  pickupLive,
  pickupManagerRegistry,
  pickupPinGet,
  pickupPinSet,
  pickupRegistryFreeze,
  pickupSetAdd,
  planningDeref,
  planningSetEach,
  planningSetHas,
  planningSetSize,
  planningWeakGet,
  point,
  proof,
  readOriginalNpcRunSharedSnapshot,
  registrationPrefixAdd,
  registrationPrefixHas,
  registrationPrefixReceipts,
  retainInventorySpeedGrant,
  retired,
  same,
  savedPolicy,
  sharedApply,
  steps,
  sync,
  type AuthorityOriginalNpcPickupTarget,
  type AuthorityOriginalNpcRunMotionCapsule,
  type AuthorityOriginalNpcRunPumpCell,
  type AuthorityOriginalNpcRunQueueOptions,
  type AuthorityOriginalNpcRunQueuePhase,
  type AuthorityOriginalNpcRunQueueStatus,
  type AuthorityOriginalNpcRunSchedulerReading,
  type AuthorityOriginalNpcRunStep,
  type OriginalNpcPickupTargetLineage,
  type OriginalNpcRunSharedSnapshot,
  type PickupTargetPin,
  type PreparedAuthorityOriginalNpcRunQueue,
  type PreparedAuthorityOriginalNpcRunRegistration,
  type PreparedAuthorityOriginalNpcRunRestore,
  type QueueCheckpointRestore,
  type QueueRegistration,
  type QueueRegistrationPrefix,
  type QueueRegistrationTerminal,
  type RetainedPickupTarget,
  type StepBinding,
  type Work,
} from './support'
import {
  capturedRunMotionIntrinsics,
  equipmentReceipt,
  inventoryReceipt,
  pickupAllocationRow,
  pickupGroundRead,
  pickupHandleFor,
  pickupItemView,
  pickupReferenceRevision,
  pickupRequest,
  pickupResolve,
} from '../AuthorityOriginalNpcRunQueue'

export function _m_bindAnimationScheduler(_self: AuthorityOriginalNpcRunQueue, world: AuthorityOriginalNpcRunQueueOptions['world'], grant: object): void {
  const o = _self._p_scope()
  check(
    o.world === world &&
      grant &&
      typeof grant === 'object' &&
      !_self._p_sharedGrant &&
      !_self._p_state &&
      !_self._p_pending &&
      !_self._p_checkpointRestore &&
      !_self._p_registration &&
      !_self._p_busy &&
      !_self._p_callback &&
      _self._p_slotGeneration === 0,
    'fresh actual Queue scheduler binding required',
  )
  assertAuthorityOriginalNpcRunSchedulerBinding(world, _self, o, grant)
  _self._p_sharedGrant = grant
}

export function _m_readSharedExternal(_self: AuthorityOriginalNpcRunQueue, world: AuthorityOriginalNpcRunQueueOptions['world']): boolean {
  const o = _self._p_scope(),
    grant = _self._p_sharedGrant,
    state = _self._p_state
  check(
    o.world === world &&
      grant &&
      state &&
      !_self._p_checkpointRestore &&
      !_self._p_registration &&
      !_self._p_busy &&
      !_self._p_callback &&
      !_self._p_pending,
    'quiescent actual shared Run owner required',
  )
  worldSchedulerClock(world, _self, o, grant)
  check(
    _self._p_scope() === o &&
      _self._p_sharedGrant === grant &&
      _self._p_state === state &&
      !_self._p_checkpointRestore &&
      !_self._p_registration &&
      !_self._p_busy &&
      !_self._p_callback &&
      !_self._p_pending,
    'shared Run observation prefix changed',
  )
  _self._p_reviewPump(state, _self._p_pump, _self._p_slotGeneration)
  const external = state.process?.origin === 'external'
  check(!external || (state.active && _self._p_sharedCell !== null), 'external Run cleanup lost its active allocation')
  return external
}

export function _m_captureMotionCapsule(_self: AuthorityOriginalNpcRunQueue, 
  motion: AuthorityOriginalNpcMotion,
  world: AuthorityOriginalNpcRunQueueOptions['world'],
): AuthorityOriginalNpcRunMotionCapsule {
  const o = _self._p_scope()
  check(
    !_self._p_checkpointRestore &&
      !_self._p_busy &&
      !_self._p_callback &&
      !_self._p_pending &&
      o.motion === motion &&
      o.world === world,
    'Motion capsule belongs to another private owner or active transaction',
  )
  if (_self._p_motionCapsule) return _self._p_motionCapsule
  return (_self._p_motionCapsule = Object.freeze({
    owner: new WeakRef(_self),
  }) as unknown as AuthorityOriginalNpcRunMotionCapsule)
}

export function _m_planningInstall(_self: AuthorityOriginalNpcRunQueue, 
  capsule: AuthorityOriginalNpcRunMotionCapsule,
  step: AuthorityOriginalNpcRunStep,
  motion: AuthorityOriginalNpcMotion,
  draft: ScriptTransactionDraft,
): void {
  _self._p_checkMotionCapsule(capsule, motion, capturedRunMotionIntrinsics)
  const o = _self._p_scope(),
    w = _self._p_pending,
    b = planningWeakGet.call(steps, step) as StepBinding | undefined
  check(
    !_self._p_checkpointRestore &&
      !_self._p_registration &&
      !_self._p_busy &&
      !_self._p_callback &&
      w &&
      w.phase === 'applied' &&
      w.receiptApplied &&
      w.started &&
      w.draft === draft &&
      planningWeakGet.call(_self._p_drafts, draft) === w &&
      _self._p_state === w.after &&
      _self._p_slotGeneration === w.generation &&
      _self._p_pump === w.pump &&
      _self._p_budget === (w.scheduler ? w.beforeBudget : w.budget) &&
      _self._p_partial === w.partial &&
      (w.cleanup
        ? w.cleanupComplete && planningSetSize.call(w.steps) >= 1 && planningSetSize.call(w.steps) <= w.cleanup.depth
        : planningSetSize.call(w.steps) === 1) &&
      planningSetHas.call(w.steps, step) &&
      b &&
      planningDeref.call(b.owner) === _self &&
      b.work === w.token &&
      planningDeref.call(b.draft) === draft &&
      !b.executing &&
      b.step === step &&
      b.cleanupChain === (w.cleanup?.token ?? null),
    'planning install requires the actual applied Queue step',
  )
  if (w.cleanup) {
    // Accepted native install path: only captured platform calls and private
    // DATA. Do not invoke Source/World/provider callbacks in this fence.
    let last: AuthorityOriginalNpcRunStep | undefined
    sharedApply(planningSetEach, w.steps, [
      (token: AuthorityOriginalNpcRunStep) => {
        const prior = sharedApply(planningWeakGet, steps, [token]) as StepBinding | undefined
        check(
          prior &&
            prior.step === token &&
            sharedApply(planningDeref, prior.owner, []) === _self &&
            prior.work === w.token &&
            sharedApply(planningDeref, prior.draft, []) === draft &&
            !prior.executing &&
            prior.cleanupChain === w.cleanup!.token,
          'native install lost an earlier authenticated cleanup step',
        )
        last = token
      },
    ])
    check(last === step, 'native install must use the last actual cleanup leaf')
  }
  w.scheduler?.assertInstalledSearchBudget()
  routePlanningInstall(o.route, draft)
}

export function _m_initialize(_self: AuthorityOriginalNpcRunQueue): void {
  check(
    !_self._p_checkpointRestore && !_self._p_state && !_self._p_pending && !_self._p_busy && _self._p_motionCapsule,
    'queue cold binding requires the one-use private Motion capsule',
  )
  _self._p_busy = true
  try {
    _self._p_world(null, 'initialize')
    const o = _self._p_scope(),
      initial = sync(readAuthorityOriginalNpcRunQueueInitialState(o.world, _self, o))
    check(
      initial.profile ===
        (_self._p_sharedGrant ? 'fresh-source-npc-cold-run-buffer-v3' : 'fresh-source-npc-cold-run-slot-zero-buffer-v2'),
      'genuine cold-buffer proof required',
    )
    const p = initial.path
    check(
      p.flags === 1 &&
        p.capacity === 200 &&
        p.index === 0 &&
        p.count === 0 &&
        p.maximumSteps === 0 &&
        p.maximumLimit === 0 &&
        p.ownerDepth === 0 &&
        p.directions.length === 200 &&
        p.directions.every(value => value === 0) &&
        p.from.low === 0 &&
        p.from.high === 0 &&
        p.target.low === 0 &&
        p.target.high === 0 &&
        initial.extraTarget === null,
      'Source cold-slot initialization differs',
    )
    const state = createOriginalQueuedRunState(
      o.actor.sourcePath,
      p,
      integer(initial.frameIntervalMs),
      initial.extraTarget,
    )
    _self._p_captureAi()
    _self._p_world(null, 'initialize')
    _self._p_state = state
  } finally {
    _self._p_busy = false
  }
}

export function _m_readWorldStatus(_self: AuthorityOriginalNpcRunQueue, world: AuthorityOriginalNpcRunQueueOptions['world']): AuthorityOriginalNpcRunQueueStatus {
  check(_self._p_scope().world === world, 'queue status belongs to another World')
  const s = _self._p_state
  return Object.freeze({
    initialized: s !== null,
    active: s?.active ?? false,
    processing: s?.process !== null && s?.process !== undefined,
    pending: _self._p_pending !== null || _self._p_registration !== null || _self._p_checkpointRestore !== null,
    dueAnimationMs: s?.dueAnimationMs ?? null,
    goals: Object.freeze(s?.frames.map(row => row.goal) ?? []),
  })
}

export function _m_assertGoalPolicy(_self: AuthorityOriginalNpcRunQueue, world: AuthorityOriginalNpcRunQueueOptions['world'], actor: AuthorityEntity): void {
  const o = _self._p_scope()
  check(o.world === world && o.actor === actor, 'goal policy belongs to another Queue/actor')
  const rows = [
    [_self._p_state, _self._p_retainedTarget],
    [_self._p_pending?.before, _self._p_pending?.beforeTarget],
    [_self._p_pending?.after, _self._p_pending?.afterTarget],
    [_self._p_checkpointRestore?.before, _self._p_checkpointRestore?.beforeTarget],
    [_self._p_checkpointRestore?.after, _self._p_checkpointRestore?.afterTarget],
  ] as const
  for (let index = 0; index < rows.length; index++) {
    const state = rows[index]![0],
      target = rows[index]![1]
    if (state) {
      check(state.actorId === actor.sourcePath, 'Queue actor writer changed')
      _self._p_ownedFrames(state, target ?? null)
    }
  }
}

export function _m_readGoalSlot(_self: AuthorityOriginalNpcRunQueue, 
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  draft: ScriptTransactionDraft | null,
): Readonly<{
  slot: number | null
  commonCell?: OriginalAnimationCellView | null
  generation: number
  candidateGeneration: number
  active: boolean
  processing: boolean
  requesting: boolean
}> {
  const o = _self._p_scope()
  check(o.world === world, 'slot identity belongs to another World')
  const work = _self._p_pending
  check(!work || work.draft === draft, 'slot identity belongs to another pending draft')
  const state = work?.after ?? _self._p_state
  check(state, 'slot identity requires cold initialization')
  if (!_self._p_sharedGrant)
    return Object.freeze({
      slot: 0,
      generation: _self._p_slotGeneration,
      candidateGeneration: work?.generation ?? _self._p_slotGeneration,
      active: state.active,
      processing: state.process !== null,
      requesting: !!work && _self._p_busy && work.phase === 'preparing' && work.operation === 'request',
    })
  const cell = work ? work.cell : _self._p_sharedCell
  return Object.freeze({
    slot: cell?.slot ?? null,
    commonCell: cell,
    generation: _self._p_slotGeneration,
    candidateGeneration: work?.generation ?? _self._p_slotGeneration,
    active: state.active,
    processing: state.process !== null,
    requesting: !!work && _self._p_busy && work.phase === 'preparing' && work.operation === 'request',
  })
}

export function _m_readPrioritySlot(_self: AuthorityOriginalNpcRunQueue, 
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  draft: ScriptTransactionDraft,
  phase: AuthorityOriginalNpcRunQueuePhase,
): Readonly<{
  actor: AuthorityEntity
  cell: OriginalAnimationCellView | null
  active: boolean
  flags: number
  depth: number
  rootGoal: number
  currentGoal: number
}> {
  const o = _self._p_scope(),
    work = _self._p_pending
  check(
    o.world === world && _self._p_sharedGrant && work && work.draft === draft,
    'priority requires the actual bound Queue/draft',
  )
  check(work.phase === (phase === 'live' ? 'preparing' : phase), 'priority requires its actual Queue receipt phase')
  check(!_self._p_checkpointRestore && !_self._p_registration, 'Queue registration is outstanding')
  const undone = work.phase === 'undone',
    state = undone ? work.before : work.after
  check(state.actorId === o.actor.sourcePath, 'priority lost its actual Queue subject')
  _self._p_reviewPump(state, undone ? work.beforePump : work.pump, undone ? work.beforeGeneration : work.generation)
  check(
    state.active
      ? (state.flags & 1) !== 0 && state.frames.length > 0
      : state.flags === 0 && state.frames.length === 0,
    'priority payload lifetime differs',
  )
  _self._p_ownedFrames(state, undone ? work.beforeTarget : work.afterTarget)
  const cell = undone ? work.beforeCell : work.cell
  check(!state.active || cell, 'active priority payload lost its common allocation')
  return Object.freeze({
    actor: o.actor,
    cell,
    active: state.active,
    flags: state.flags,
    depth: state.frames.length - 1,
    rootGoal: state.frames[0]?.goal ?? -1,
    currentGoal: state.frames[state.frames.length - 1]?.goal ?? -1,
  })
}

export function _m_readActorPriority(_self: AuthorityOriginalNpcRunQueue, 
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  check(!_self._p_busy, 'native Queue operation is nonreentrant')
  const o = _self._p_live(draft)
  check(
    o.world === world && o.actor === actor && _self._p_sharedGrant,
    'priority requires the actual bound Source actor',
  )
  check(
    readAuthorityOriginalNpcRunQueuePolicy(world, _self, o, draft).profile === 'source-critter-native-run-mode0-v1',
    'priority requires the actual generic Source policy',
  )
  _self._p_busy = true
  try {
    return draft.guard(() => {
      const work = _self._p_work(draft, 'read'),
        result = readAuthorityOriginalNpcRunActorPriority(world, _self, o, draft, 'live')
      _self._p_world(draft, 'live')
      check(_self._p_pending === work && work.phase === 'preparing', 'priority candidate changed during review')
      return result
    })
  } finally {
    _self._p_busy = false
  }
}

export function _m__p_equipmentOwner(_self: AuthorityOriginalNpcRunQueue, 
  owner: AuthorityOriginalNpcEquipment,
  expected: AuthorityOriginalNpcEquipmentExpected,
): AuthorityOriginalNpcEquipmentExpected {
  const o = _self._p_scope(),
    view = equipmentEnrollment(owner, expected)
  check(
    view.root.world === o.world && view.owners.queue === _self && view.owners.options.actor === o.actor,
    'equipment notification requires its actual Source Queue/owner',
  )
  for (const key of optionKeys)
    check(view.owners.options[key] === o[key], 'equipment notification Source supplier changed: ' + key)
  return equipmentFreeze({ root: view.root, actor: view.owners.options.actor, metadata: view.metadata })
}

export function _m_notifyEquipmentChanged(_self: AuthorityOriginalNpcRunQueue, 
  owner: AuthorityOriginalNpcEquipment,
  expected: AuthorityOriginalNpcEquipmentExpected,
  draft: ScriptTransactionDraft,
): void {
  check(!_self._p_busy, 'native Queue operation is nonreentrant')
  const o = _self._p_live(draft)
  _self._p_busy = true
  try {
    const supplied = _self._p_equipmentOwner(owner, expected)
    check(
      _self._p_sharedGrant &&
        readAuthorityOriginalNpcRunQueuePolicy(o.world, _self, o, draft).profile ===
          'source-critter-native-run-mode0-v1',
      'equipment notification requires the genuine generic common Queue',
    )
    draft.guard(() => {
      const old = _self._p_drafts.get(draft)
      check(
        !old || old.operation === 'read' || old.operation === 'equipment-flags',
        'equipment notification cannot mix with a native boundary',
      )
      let work = _self._p_work(draft, 'read')
      // This joins the exact common key/generation/serial and Reference actor,
      // including retained post-free cells and unknown same-subject owners.
      readAuthorityOriginalNpcRunActorPriority(o.world, _self, o, draft, 'live')
      const actualExpected = _self._p_equipmentOwner(owner, supplied)
      // Actual423300/44D2F0/340 excludes marked allocated tails (flags2).
      // Do not substitute a positive priority: a priority0 header is eligible.
      if (!work.after.active || (work.after.flags & 2) !== 0) {
        _self._p_world(draft, 'live')
        return
      }
      check(
        work.cell && (work.after.frames[0]?.goal === 7 || work.after.frames[0]?.goal === 0x37),
        'equipment notification reached an unowned allocated root',
      )
      if (work.operation === 'equipment-flags') {
        const saved = work.equipment,
          actual = saved && sharedApply(planningDeref, saved.owner, [])
        check(
          actual === owner &&
            saved?.expected.root === actualExpected.root &&
            saved.expected.actor === actualExpected.actor &&
            saved.expected.metadata === actualExpected.metadata,
          'equipment notification owner changed within its draft',
        )
      } else {
        const after = equipmentFreeze({ ...work.before, flags: (work.before.flags | 0x80) >>> 0 }),
          equipment = equipmentFreeze({
            owner: new EquipmentWeakRef(owner),
            expected: actualExpected,
            notified: after,
          })
        work = _self._p_work(draft, 'equipment-flags')
        work.equipment = equipment
        work.after = after
      }
      _self._p_world(draft, 'live')
      check(
        _self._p_pending === work && work.phase === 'preparing',
        'equipment Queue candidate changed during Source review',
      )
      _self._p_reviewPump(work.after, work.pump, work.generation)
      readAuthorityOriginalNpcRunActorPriority(o.world, _self, o, draft, 'live')
    })
  } finally {
    _self._p_busy = false
  }
}

export function _m_notifyInventoryChanged(_self: AuthorityOriginalNpcRunQueue, grant: AuthorityOriginalInventorySpeedGrant, draft: ScriptTransactionDraft): boolean {
  check(!_self._p_busy, 'native Queue operation is nonreentrant')
  const selected = _self._p_options
  check(selected, 'inventory notification Queue disposed')
  inventorySpeedGrant(grant, selected.world, selected.actor, draft, true)
  const o = _self._p_live(draft)
  _self._p_busy = true
  try {
    return draft.guard(() => {
      check(
        _self._p_sharedGrant &&
          readAuthorityOriginalNpcRunQueuePolicy(o.world, _self, o, draft).profile ===
            'source-critter-native-run-mode0-v1',
        'inventory notification requires the genuine generic common Queue',
      )
      const old = _self._p_drafts.get(draft)
      check(
        !old || old.operation === 'read' || old.operation === 'inventory-flags',
        'inventory notification cannot mix with another native boundary',
      )
      let work = _self._p_work(draft, 'read')
      readAuthorityOriginalNpcRunActorPriority(o.world, _self, o, draft, 'live')
      inventorySpeedGrant(grant, o.world, o.actor, draft, true)
      if (!work.after.active || (work.after.flags & 2) !== 0) {
        _self._p_world(draft, 'live')
        return false
      }
      check(
        work.cell && (work.after.frames[0]?.goal === 7 || work.after.frames[0]?.goal === 0x37),
        'inventory notification reached an unowned allocated root',
      )
      if (work.operation === 'inventory-flags') {
        const saved = work.inventory
        check(saved, 'inventory notification prefix missing')
        // Native duplicate calls remain distinct Effects calls. Both genuine
        // invocation grants must still belong to this exact actor/draft.
        sharedApply(planningSetEach, saved.grants, [
          (selected: AuthorityOriginalInventorySpeedGrant) => inventorySpeedGrant(selected, o.world, o.actor, draft),
        ])
        retainInventorySpeedGrant(grant, o.world, o.actor, draft, work.token)
        sharedApply(pickupSetAdd, saved.grants, [grant])
      } else {
        const after = equipmentFreeze({ ...work.before, flags: (work.before.flags | 0x80) >>> 0 }),
          grants = new InventoryGrantSet<AuthorityOriginalInventorySpeedGrant>()
        // Attach the hold to the existing enlisted read guard BEFORE a
        // callback-bearing promotion. Failed promotion still releases it.
        retainInventorySpeedGrant(grant, o.world, o.actor, draft, work.token)
        sharedApply(pickupSetAdd, grants, [grant])
        work.inventory = equipmentFreeze({ grants, notified: after })
        work = _self._p_work(draft, 'inventory-flags')
        work.after = after
      }
      _self._p_world(draft, 'live')
      check(
        _self._p_pending === work && work.phase === 'preparing',
        'inventory Queue candidate changed during Source review',
      )
      _self._p_reviewPump(work.after, work.pump, work.generation)
      readAuthorityOriginalNpcRunActorPriority(o.world, _self, o, draft, 'live')
      inventorySpeedGrant(grant, o.world, o.actor, draft, true)
      return true
    })
  } finally {
    _self._p_busy = false
  }
}

export function _m_isInventoryFlags(_self: AuthorityOriginalNpcRunQueue, prepared: PreparedAuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft): boolean {
  _self._p_scope()
  const work = _self._p_pending
  return (
    !!work &&
    work.draft === draft &&
    _self._p_drafts.get(draft) === work &&
    work.phase === 'sealed' &&
    work.operation === 'inventory-flags' &&
    work.inventoryReceipt === prepared
  )
}

export function _m_isEquipmentFlags(_self: AuthorityOriginalNpcRunQueue, prepared: PreparedAuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft): boolean {
  _self._p_scope()
  const work = _self._p_pending
  return (
    !!work &&
    work.draft === draft &&
    _self._p_drafts.get(draft) === work &&
    work.phase === 'sealed' &&
    work.operation === 'equipment-flags' &&
    work.equipmentReceipt === prepared
  )
}

export function _m_isControlRequest(_self: AuthorityOriginalNpcRunQueue, prepared: PreparedAuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft): boolean {
  _self._p_scope()
  const work = _self._p_pending
  return (
    !!work &&
    work.draft === draft &&
    _self._p_drafts.get(draft) === work &&
    work.phase === 'sealed' &&
    (work.operation === 'request' || (work.operation === 'priority-interrupt' && work.pickupRequest)) &&
    work.controlReceipt === prepared
  )
}

export function _m_isPickupRequest(_self: AuthorityOriginalNpcRunQueue, prepared: PreparedAuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft): boolean {
  _self._p_scope()
  const work = _self._p_pending
  return (
    !!work &&
    work.draft === draft &&
    _self._p_drafts.get(draft) === work &&
    work.phase === 'sealed' &&
    work.pickupRequest &&
    (work.operation === 'request' || work.operation === 'priority-interrupt') &&
    work.controlReceipt === prepared
  )
}

export function _m_reserveRegistration(_self: AuthorityOriginalNpcRunQueue, 
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  draft?: ScriptTransactionDraft,
): PreparedAuthorityOriginalNpcRunRegistration {
  const o = _self._p_scope()
  check(
    o.world === world &&
      !_self._p_checkpointRestore &&
      !_self._p_registration &&
      !_self._p_busy &&
      !_self._p_callback &&
      !_self._p_pending &&
      _self._p_state &&
      _self._p_state.process === null,
    'finish actual native process and Work before registration',
  )
  check(!_self._p_retainedTarget, 'retained pickup target requires explicit registration rebind owner')
  _self._p_world(null, 'live')
  _self._p_reviewPump(_self._p_state, _self._p_pump, _self._p_slotGeneration)
  const shared = _self._p_sharedGrant
    ? captureAuthorityOriginalNpcRunSchedulerRegistration(world, _self, o, _self._p_sharedGrant, draft)
    : null
  check(!_self._p_sharedGrant || shared, 'bound Queue requires actual common registration proof')
  const casting = shared ? null : readAuthorityOriginalNpcRunCasting(world, _self, o),
    clock = casting ? captureAuthorityOriginalEmptyRegistrationClock(casting) : null,
    token = Object.freeze({}),
    w: QueueRegistration = {
      token,
      options: o,
      state: _self._p_state,
      pump: _self._p_pump,
      slotGeneration: _self._p_slotGeneration,
      budget: _self._p_budget,
      partial: _self._p_partial,
      registry: o.manager.entities,
      casting,
      clock,
      shared,
      route: null,
      generation: null,
      expected: null,
      phase: 'prepared',
    }
  _self._p_registration = w
  try {
    const { route: _route, ...expected } = o
    w.route = reserveAuthorityOriginalNpcRouteRegistration(o.route, expected)
    return AuthorityOriginalNpcRunQueue._p_registrationReceipt(new WeakRef(_self), token)
  } catch (error) {
    w.route?.discard()
    _self._p_registration = null
    throw error
  }
}

export function _m_reserveRegistrationPrefix(_self: AuthorityOriginalNpcRunQueue, 
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  source: AuthorityOriginalSourceRegistrationPrefix,
): PreparedAuthorityOriginalNpcRunRegistration {
  const o = _self._p_options
  check(o && o.world === world, 'foreign native Queue registration prefix')
  assertAuthorityOriginalSourceRegistrationQueuePrefix(world, source, _self, o)
  check(
    !sharedApply(registrationPrefixHas, _self._p_registrationPrefixSources, [source]),
    'Queue prefix source is one-use',
  )
  check(
    !_self._p_checkpointRestore &&
      !_self._p_registration &&
      !_self._p_busy &&
      !_self._p_callback &&
      !_self._p_pending &&
      _self._p_state &&
      _self._p_state.process === null,
    'finish actual native process and Work before registration',
  )
  const actual = pickupManagerRegistry(o.manager)
  check(pickupActualRegistry(actual), 'native committed Manager registry required')
  const token = pickupRegistryFreeze({}),
    prefix: QueueRegistrationPrefix = {
      source,
      beforeTarget: _self._p_retainedTarget,
      afterTarget: null,
      cell: _self._p_sharedCell,
      registries: null,
      shared: null,
      casting: null,
      clock: null,
      complete: false,
      completing: false,
      binding: false,
    },
    w: QueueRegistration = {
      token,
      options: o,
      state: _self._p_state,
      pump: _self._p_pump,
      slotGeneration: _self._p_slotGeneration,
      budget: _self._p_budget,
      partial: _self._p_partial,
      registry: actual as AuthorityOriginalNpcRunQueueOptions['manager']['entities'],
      casting: null,
      clock: null,
      shared: null,
      route: null,
      generation: null,
      expected: null,
      prefix,
      phase: 'prepared',
    }
  _self._p_registration = w
  sharedApply(registrationPrefixAdd, _self._p_registrationPrefixSources, [source])
  try {
    _self._p_nativeRegistrationPrefix(w)
    const receipt = AuthorityOriginalNpcRunQueue._p_prefixRegistrationReceipt(
      new RegistrationPrefixWeakRef(_self),
      token,
    )
    sharedApply(pickupPinSet, registrationPrefixReceipts, [
      receipt,
      { owner: new RegistrationPrefixWeakRef(_self), token },
    ])
    return receipt
  } catch (error) {
    _self._p_registration = null
    throw error
  }
}

export function _m__p_nativeRegistrationPrefix(_self: AuthorityOriginalNpcRunQueue, w: QueueRegistration): void {
  const p = w.prefix
  check(
    p &&
      _self._p_registration === w &&
      _self._p_options === w.options &&
      !_self._p_checkpointRestore &&
      !_self._p_busy &&
      !_self._p_callback &&
      !_self._p_pending &&
      _self._p_state === w.state &&
      _self._p_pump === w.pump &&
      _self._p_slotGeneration === w.slotGeneration &&
      _self._p_budget === w.budget &&
      _self._p_partial === w.partial &&
      _self._p_sharedCell === p.cell &&
      w.state.process === null &&
      _self._p_retainedTarget === (w.phase === 'applied' || w.phase === 'published' ? p.afterTarget : p.beforeTarget),
    'native retained Queue registration prefix changed',
  )
  const errors: unknown[] = []
  for (let index = 0; index < 2; index++) {
    const target = index === 0 ? p.beforeTarget : p.afterTarget
    if (target)
      try {
        _self._p_targetData(target)
      } catch (error) {
        pickupErrorAppend(errors, error)
      }
  }
  const actual = pickupManagerRegistry(w.options.manager),
    pair = p.registries
  if (!(actual && (pair ? actual === pair.before || actual === pair.candidate : actual === w.registry)))
    pickupErrorAppend(
      errors,
      new RegistrationPrefixError('native Queue registration left its exact registry quarantine'),
    )
  if (errors.length === 1) throw errors[0]
  if (errors.length) throw pickupErrors(errors, 'Queue registration independent native operand closes failed')
}

export function _m__p_terminalRegistrationPrefix(_self: AuthorityOriginalNpcRunQueue, receipt: PreparedAuthorityOriginalNpcRunRegistration): QueueRegistrationTerminal {
  const role = sharedApply(pickupPinGet, registrationPrefixReceipts, [receipt]) as
      | { readonly owner: WeakRef<AuthorityOriginalNpcRunQueue>; readonly token: object }
      | undefined,
    terminal =
      role && pickupLive(role.owner) === _self
        ? (sharedApply(pickupPinGet, _self._p_registrationPrefixRetired, [role.token]) as
            | QueueRegistrationTerminal
            | undefined)
        : undefined,
    o = terminal && pickupLive(terminal.options),
    source = terminal && pickupLive(terminal.source),
    target = terminal?.target ? pickupLive(terminal.target) : null,
    registry = terminal && pickupLive(terminal.registry),
    actual = o && pickupManagerRegistry(o.manager)
  check(
    terminal &&
      o &&
      source &&
      _self._p_options === o &&
      !_self._p_registration &&
      !_self._p_checkpointRestore &&
      !_self._p_busy &&
      !_self._p_callback &&
      !_self._p_pending &&
      _self._p_state === pickupLive(terminal.state) &&
      _self._p_pump === pickupLive(terminal.pump) &&
      _self._p_budget === pickupLive(terminal.budget) &&
      _self._p_slotGeneration === terminal.generation &&
      _self._p_partial === terminal.partial &&
      _self._p_sharedCell === (terminal.cell ? pickupLive(terminal.cell) : null) &&
      _self._p_retainedTarget === target &&
      (!terminal.target || target) &&
      actual &&
      actual === registry,
    'terminal Queue registration prefix changed',
  )
  assertAuthorityOriginalSourceRegistrationQueuePrefix(o.world, source, _self, o)
  if (target) _self._p_targetData(target)
  return terminal
}

export function _m_captureRegistrationOperands(_self: AuthorityOriginalNpcRunQueue, 
  receipt: PreparedAuthorityOriginalNpcRunRegistration,
  raw: AuthorityRawPlanningData,
): void {
  _self.reviewRegistrationPrefix(receipt)
  const w = _self._p_registration,
    p = w?.prefix,
    terminal = !w ? _self._p_terminalRegistrationPrefix(receipt) : null,
    target = p
      ? w!.phase === 'applied' || w!.phase === 'published'
        ? p.afterTarget
        : p.beforeTarget
      : terminal?.target
        ? pickupLive(terminal.target)
        : null
  if (target) {
    const entity = _self._p_targetData(target),
      field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, object, key),
      base = field(entity, 'base'),
      item = field(entity, 'item'),
      entityKeys = ['manager', 'id', 'sourcePath', 'map', 'scriptOff'] as const,
      baseKeys = ['type', 'prototype'] as const,
      itemKeys = ['parent', 'invLocation'] as const
    for (let index = 0; index < entityKeys.length; index++) field(entity, entityKeys[index]!)
    for (let index = 0; index < baseKeys.length; index++) field(base, baseKeys[index]!)
    readAuthorityRawPlanningPoint(raw, field(base, 'location'))
    readAuthorityRawPlanningPoint(raw, field(base, 'offset'))
    readAuthorityRawPlanningFlags(raw, field(base, 'flags'), pickupBaseFlagNames)
    for (let index = 0; index < itemKeys.length; index++) field(item, itemKeys[index]!)
    readAuthorityRawPlanningFlags(raw, field(item, 'flags'), pickupItemFlagNames)
  }
  _self.reviewRegistrationPrefix(receipt)
}

export function _m_completeRegistrationPrefix(_self: AuthorityOriginalNpcRunQueue, 
  receipt: PreparedAuthorityOriginalNpcRunRegistration,
  operation: AuthorityOriginalSourceRegistrationOperation,
): void {
  const w = _self._p_registrationReceiptPrefix(receipt),
    p = w.prefix!,
    o = w.options
  assertAuthorityOriginalSourceRegistrationOperation(o.world, p.source, operation)
  _self._p_nativeRegistrationPrefix(w)
  check(
    w.phase === 'prepared' && !p.complete && !p.completing && !p.binding && !w.generation && !w.route,
    'Queue registration semantic completion is one-use',
  )
  p.completing = true
  try {
    if (_self._p_ai) _self._p_registrationSupplier(w, () => _self._p_reviewAi())
    _self._p_registrationSupplier(w, () =>
      assertAuthorityOriginalSourceRegistrationQueueWorld(o.world, p.source, _self, o),
    )
    if (_self._p_ai) _self._p_registrationSupplier(w, () => _self._p_reviewAi())
    _self._p_registrationSupplier(w, () => _self._p_reviewPump(w.state, w.pump, w.slotGeneration))
    p.shared = _self._p_sharedGrant
      ? _self._p_registrationSupplier(w, () =>
          captureAuthorityOriginalNpcRunSchedulerRegistration(o.world, _self, o, _self._p_sharedGrant!),
        )
      : null
    check(!_self._p_sharedGrant || p.shared, 'bound Queue requires actual common registration proof')
    p.casting = p.shared
      ? null
      : _self._p_registrationSupplier(w, () => readAuthorityOriginalNpcRunCasting(o.world, _self, o))
    p.clock = p.casting
      ? _self._p_registrationSupplier(w, () => captureAuthorityOriginalEmptyRegistrationClock(p.casting!))
      : null
    const { route: _route, ...expected } = o
    w.route = _self._p_registrationSupplier(w, () =>
      reserveAuthorityOriginalNpcRouteRegistrationPrefix(o.route, expected, p.source, operation),
    )
    _self._p_nativeRegistrationPrefix(w)
    p.complete = true
  } finally {
    p.completing = false
  }
}

export function _m__p_disposeRegistrationTarget(_self: AuthorityOriginalNpcRunQueue, target: RetainedPickupTarget | null): void {
  if (!target) return
  const errors: unknown[] = [],
    o = _self._p_options
  check(o, 'Queue target owner expired')
  try {
    disposeManagerSpatialAllocation(o.manager, target.allocation)
  } catch (error) {
    pickupErrorAppend(errors, error)
  }
  try {
    disposeAuthorityRawPlanningData(target.raw)
  } catch (error) {
    pickupErrorAppend(errors, error)
  }
  if (errors.length === 1) throw errors[0]
  if (errors.length) throw pickupErrors(errors, 'Queue registration target resource disposal failed')
}

export function _m__p_sameRegistrationNotices(_self: AuthorityOriginalNpcRunQueue, a: RetainedPickupTarget, b: RetainedPickupTarget): void {
  check(
    a.notifications.length === 5 && b.notifications.length === 5,
    'registration needs its original five saved fields',
  )
  for (let i = 0; i < 5; i++) {
    const x = a.notifications[i]!,
      y = b.notifications[i]!,
      p = x.saved,
      q = y.saved
    check(
      x.currentHandle.low === y.currentHandle.low &&
        x.currentHandle.high === y.currentHandle.high &&
        p.rawObjectId === q.rawObjectId &&
        p.location.low === q.location.low &&
        p.location.high === q.location.high &&
        p.mapId === q.mapId &&
        p.reservedTail === q.reservedTail,
      'registration changed a native saved40-byte notification',
    )
  }
}

export function _m__p_mintRegistrationTarget(_self: AuthorityOriginalNpcRunQueue, 
  w: QueueRegistration,
  source: ReturnType<typeof readAuthorityOriginalSourceRestore>,
): RetainedPickupTarget | null {
  const p = w.prefix!,
    old = p.beforeTarget
  if (!old) return null
  check(
    _self._p_registration === w &&
      p.binding &&
      p.registries &&
      source.mode === 'registration' &&
      source.registry === p.registries.candidate &&
      !p.afterTarget,
    'only actual unpublished registration target may be rebound',
  )
  const entity = _self._p_targetData(old),
    raw = createAuthorityRawPlanningData()
  let allocation: EntitySpatialAllocationStamp | null = null
  try {
    allocation = captureManagerSpatialAllocation(w.options.manager, entity as unknown as Entity)
    const field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, object, key)
    check(
      field(entity, 'manager') === w.options.manager &&
        field(entity, 'map') === w.options.map &&
        field(entity, 'sourcePath') === old.lineage.sourcePath,
      'registration target identity changed',
    )
    field(entity, 'id')
    const base = field(entity, 'base')
    field(base, 'type')
    field(base, 'prototype')
    field(entity, 'item')
    const target: RetainedPickupTarget = pickupRegistryFreeze({
      entity: new RegistrationPrefixWeakRef(entity),
      handle: pickupRegistryFreeze({ ...old.handle }),
      lineage: old.lineage,
      raw,
      allocation,
      registry: new RegistrationPrefixWeakRef(source.registry),
      notifications: pickupRegistryFreeze(
        sharedApply(pickupArrayMap, old.notifications, [
          (row: OriginalNotificationReference) => copyOriginalNotificationReference(row),
        ]) as OriginalNotificationReference[],
      ),
    })
    p.afterTarget = target
    _self._p_targetData(target)
    _self._p_sameRegistrationNotices(old, target)
    check(
      target !== old && target.raw !== old.raw && target.allocation !== old.allocation,
      'registration target must own distinct identity resources',
    )
    return target
  } catch (error) {
    p.afterTarget = null
    const errors: unknown[] = []
    pickupErrorAppend(errors, error)
    if (allocation)
      try {
        disposeManagerSpatialAllocation(w.options.manager, allocation)
      } catch (fault) {
        pickupErrorAppend(errors, fault)
      }
    try {
      disposeAuthorityRawPlanningData(raw)
    } catch (fault) {
      pickupErrorAppend(errors, fault)
    }
    if (errors.length === 1) throw errors[0]
    throw pickupErrors(errors, 'registration target mint and independent cleanup failed')
  }
}

export function _m__p_assertRegistrationTarget(_self: AuthorityOriginalNpcRunQueue, 
  w: QueueRegistration,
  source: ReturnType<typeof readAuthorityOriginalSourceRestore>,
  phase: AuthorityOriginalSourceRestorePhase,
): void {
  const p = w.prefix!,
    old = p.beforeTarget,
    target = phase === 'rollback-complete' ? old : p.afterTarget,
    o = w.options
  if (!old) {
    check(!target && !p.afterTarget, 'registration invented a retained target')
    return
  }
  check(target, 'registration target rebind is incomplete')
  _self._p_sameRegistrationNotices(old, target)
  const row =
    phase === 'before' || phase === 'installed'
      ? _self._p_registrationSupplier(w, () =>
          readAuthorityRuntimeReferenceCandidateKey(
            source.allocations,
            o.references,
            o.manager,
            source.registry,
            old.lineage.key,
            phase,
          ),
        )
      : _self._p_registrationSupplier(w, () => sharedApply(pickupAllocationRow, o.references, [target.handle]))
  check(row, 'actual registration target row expired')
  _self._p_lineage(row, target)
  check(
    row.row.currentObjectId === old.notifications[1]!.saved.rawObjectId,
    'registration changed target current24-byte ObjectID',
  )
  const handle = _self._p_registrationSupplier(w, () => sharedApply(handleFor, o.references, [o.actor])),
    live = handle
      ? _self._p_registrationSupplier(w, () => sharedApply(pickupAllocationRow, o.references, [handle]))
      : null,
    actor =
      phase === 'before' || phase === 'installed'
        ? live
          ? _self._p_registrationSupplier(w, () =>
              readAuthorityRuntimeReferenceCandidateKey(
                source.allocations,
                o.references,
                o.manager,
                source.registry,
                live.row.key,
                phase,
              ),
            )
          : null
        : live,
    notice = old.notifications[0]!
  check(
    actor?.actor === o.actor &&
      actor.row.active &&
      actor.row.handle.low === notice.currentHandle.low &&
      actor.row.handle.high === notice.currentHandle.high &&
      actor.row.currentObjectId === notice.saved.rawObjectId,
    'registration changed original Queue actor/handle/current24-byte ObjectID',
  )
  _self._p_nativeRegistrationPrefix(w)
}

export function _m__p_bindRegistrationPrefix(_self: AuthorityOriginalNpcRunQueue, 
  w: QueueRegistration,
  generation: AuthorityOriginalSourceRestoreGeneration,
  target: AuthorityEntity,
): void {
  const p = w.prefix!,
    o = w.options
  _self._p_nativeRegistrationPrefix(w)
  check(
    w.phase === 'prepared' && p.complete && !p.completing && !p.binding && !w.generation && !w.expected,
    'completed Queue prefix binds its generation once',
  )
  const expected = {
      manager: o.manager,
      map: o.map,
      player: o.player,
      target,
      resources: o.resources,
      scripts: o.scripts,
    },
    r = _self._p_registrationSupplier(w, () => readAuthorityOriginalSourceRestore(generation, expected, 'before'))
  check(
    r.mode === 'registration' &&
      r.references === o.references &&
      r.beforeRegistry === w.registry &&
      r.registry !== w.registry &&
      r.beforeResourceEpoch === r.resourceEpoch,
    'Queue needs its actual allocating Source registration generation',
  )
  const actual = pickupManagerRegistry(o.manager)
  check(
    actual &&
      actual === r.beforeRegistry &&
      (!p.beforeTarget || pickupLive(p.beforeTarget.registry) === r.beforeRegistry),
    'registration must bind on its exact original Manager registry',
  )
  p.registries = pickupRegistryFreeze({ before: r.beforeRegistry, candidate: r.registry })
  w.generation = generation
  w.expected = expected
  p.binding = true
  try {
    _self._p_mintRegistrationTarget(w, r)
    _self._p_assertRegistrationTarget(w, r, 'before')
    _self._p_registrationSemanticReview(w, r, 'before')
  } catch (error) {
    const doomed = p.afterTarget
    p.afterTarget = null
    try {
      _self._p_disposeRegistrationTarget(doomed)
    } catch (fault) {
      throw pickupErrors([error, fault], 'registration target binding and cleanup failed')
    }
    throw error
  } finally {
    p.binding = false
  }
}

export function _m__p_registrationSemanticReview(_self: AuthorityOriginalNpcRunQueue, 
  w: QueueRegistration,
  r: ReturnType<typeof readAuthorityOriginalSourceRestore>,
  phase: AuthorityOriginalSourceRestorePhase,
): void {
  const p = w.prefix!,
    o = w.options
  check(
    w.generation &&
      w.expected &&
      p.complete &&
      r.mode === 'registration' &&
      r.beforeRegistry === w.registry &&
      r.references === o.references &&
      r.beforeResourceEpoch === r.resourceEpoch &&
      p.registries?.before === r.beforeRegistry &&
      p.registries.candidate === r.registry,
    'actual Queue registration generation changed',
  )
  if (p.shared) {
    check(_self._p_sharedGrant, 'shared Queue grant expired')
    _self._p_registrationSupplier(w, () =>
      assertAuthorityOriginalNpcRunSchedulerRegistration(
        o.world,
        _self,
        o,
        p.shared!,
        w.generation!,
        w.expected!,
        phase,
        _self._p_sharedGrant!,
      ),
    )
  } else {
    check(p.casting && p.clock, 'legacy Queue registration clock absent')
    _self._p_registrationSupplier(w, () =>
      assertAuthorityOriginalEmptyRegistrationClock(p.casting!, p.clock!, w.generation!, w.expected!, phase),
    )
  }
  _self._p_nativeRegistrationPrefix(w)
}

export function _m__p_registrationPrefixStep(_self: AuthorityOriginalNpcRunQueue, 
  token: object,
  operation:
    | 'preflightApply'
    | 'apply'
    | 'preflightRollback'
    | 'rollback'
    | 'rollbackComplete'
    | 'publish'
    | 'discard'
    | 'finishPublication',
): void {
  const w = _self._p_registration,
    p = w?.prefix,
    retired = sharedApply(pickupPinGet, _self._p_registrationPrefixRetired, [token]) as
      | QueueRegistrationTerminal
      | undefined
  if (!p) {
    check(
      retired &&
        (operation === 'discard' ||
          (operation === 'finishPublication' && retired.phase === 'published') ||
          (operation === 'rollbackComplete' && retired.phase === 'undone')),
      'Queue registration prefix is expired',
    )
    return
  }
  check(w && w.token === token, 'foreign Queue registration prefix')
  const finish = (phase: 'published' | 'undone' | 'discarded', doomed: RetainedPickupTarget | null) => {
    const errors: unknown[] = []
    try {
      _self._p_disposeRegistrationTarget(doomed)
    } catch (error) {
      pickupErrorAppend(errors, error)
    }
    const selected = phase === 'published' ? p.afterTarget : p.beforeTarget,
      registry = phase === 'published' ? p.registries?.candidate : w.registry
    check(registry, 'terminal registration registry absent')
    const terminal: QueueRegistrationTerminal = {
      phase,
      source: new RegistrationPrefixWeakRef(p.source),
      options: new RegistrationPrefixWeakRef(w.options),
      state: new RegistrationPrefixWeakRef(w.state),
      pump: new RegistrationPrefixWeakRef(w.pump),
      budget: new RegistrationPrefixWeakRef(w.budget),
      generation: w.slotGeneration,
      partial: w.partial,
      cell: p.cell ? new RegistrationPrefixWeakRef(p.cell) : null,
      target: selected ? new RegistrationPrefixWeakRef(selected) : null,
      registry: new RegistrationPrefixWeakRef(registry),
    }
    sharedApply(pickupPinSet, _self._p_registrationPrefixRetired, [token, terminal])
    p.afterTarget = phase === 'undone' || phase === 'discarded' ? null : p.afterTarget
    p.registries = null
    _self._p_registration = null
    if (errors.length === 1) throw errors[0]
    if (errors.length) throw pickupErrors(errors, 'Queue registration terminal disposal failed')
  }
  if (operation === 'discard') {
    check(w.phase !== 'applied', 'finish Queue registration before discard')
    if (w.phase === 'published' || w.phase === 'undone') return
    const errors: unknown[] = []
    try {
      w.route?.discard()
    } catch (error) {
      pickupErrorAppend(errors, error)
    }
    try {
      finish('discarded', p.afterTarget)
    } catch (error) {
      pickupErrorAppend(errors, error)
    }
    if (errors.length === 1) throw errors[0]
    if (errors.length) throw pickupErrors(errors, 'Queue registration preparation release failed')
    return
  }
  _self._p_nativeRegistrationPrefix(w)
  check(p.complete && w.generation && w.expected && w.route, 'Queue registration prefix is not complete')
  const review = (phase: AuthorityOriginalSourceRestorePhase) => {
    const r = _self._p_registrationSupplier(w, () =>
      readAuthorityOriginalSourceRestore(w.generation!, w.expected!, phase),
    )
    _self._p_registrationSemanticReview(w, r, phase)
    _self._p_assertRegistrationTarget(w, r, phase)
  }
  if (operation === 'preflightApply') {
    check(w.phase === 'prepared', 'Queue registration apply replay')
    review('before')
    _self._p_registrationSupplier(w, () => w.route!.preflightApply())
    return
  }
  if (operation === 'apply') {
    check(w.phase === 'prepared', 'Queue registration apply replay')
    review('installed')
    _self._p_registrationSupplier(w, () => w.route!.apply())
    _self._p_retainedTarget = p.afterTarget
    w.phase = 'applied'
    _self._p_nativeRegistrationPrefix(w)
    return
  }
  if (operation === 'preflightRollback') {
    check(w.phase === 'prepared' || w.phase === 'applied', 'Queue registration is not reversible')
    _self._p_registrationSupplier(w, () => w.route!.preflightRollback())
    return
  }
  if (operation === 'rollback') {
    check(w.phase === 'prepared' || w.phase === 'applied', 'Queue registration undo replay')
    _self._p_registrationSupplier(w, () => w.route!.rollback())
    _self._p_retainedTarget = p.beforeTarget
    w.phase = 'undone'
    _self._p_nativeRegistrationPrefix(w)
    return
  }
  if (operation === 'publish') {
    check(w.phase === 'applied', 'Queue registration was not applied')
    review('publication')
    _self._p_registrationSupplier(w, () => w.route!.publish())
    w.phase = 'published'
    return
  }
  if (operation === 'finishPublication') {
    check(w.phase === 'published', 'finish actual Queue registration publication')
    review('publication')
    _self._p_registrationSupplier(w, () => w.route!.finishPublication())
    finish('published', p.beforeTarget)
    return
  }
  check(w.phase === 'undone', 'Queue registration requires completed outer undo')
  review('rollback-complete')
  _self._p_registrationSupplier(w, () => w.route!.rollbackComplete())
  finish('undone', p.afterTarget)
}

export function _m__p_registrationPrefix(_self: AuthorityOriginalNpcRunQueue, token: object): QueueRegistration {
  const w = _self._p_registration
  check(
    w &&
      w.token === token &&
      _self._p_scope() === w.options &&
      !_self._p_busy &&
      !_self._p_callback &&
      !_self._p_pending &&
      _self._p_state === w.state &&
      _self._p_pump === w.pump &&
      _self._p_slotGeneration === w.slotGeneration &&
      _self._p_budget === w.budget &&
      _self._p_partial === w.partial &&
      w.state.process === null,
    'retained Queue registration prefix changed',
  )
  _self._p_reviewPump(w.state, w.pump, w.slotGeneration)
  _self._p_reviewAi()
  return w
}

export function _m__p_bindRegistration(_self: AuthorityOriginalNpcRunQueue, 
  token: object,
  generation: AuthorityOriginalSourceRestoreGeneration,
  target: AuthorityEntity,
): void {
  const w = _self._p_registrationPrefix(token),
    o = w.options
  check(w.phase === 'prepared' && !w.generation && !w.expected, 'Queue registration generation is one-use')
  const expected = {
      manager: o.manager,
      map: o.map,
      player: o.player,
      target,
      resources: o.resources,
      scripts: o.scripts,
    },
    r = readAuthorityOriginalSourceRestore(generation, expected, 'before')
  check(
    r.mode === 'registration' &&
      r.references === o.references &&
      r.beforeRegistry === w.registry &&
      r.beforeResourceEpoch === r.resourceEpoch,
    'Queue requires its actual same-epoch Source registration',
  )
  if (w.shared) {
    check(_self._p_sharedGrant, 'shared Queue grant expired')
    assertAuthorityOriginalNpcRunSchedulerRegistration(
      o.world,
      _self,
      o,
      w.shared,
      generation,
      expected,
      'before',
      _self._p_sharedGrant,
    )
  } else {
    check(w.casting && w.clock, 'legacy Queue clock proof absent')
    assertAuthorityOriginalEmptyRegistrationClock(w.casting, w.clock, generation, expected, 'before')
  }
  w.generation = generation
  w.expected = expected
}

export function _m__p_registrationStep(_self: AuthorityOriginalNpcRunQueue, 
  token: object,
  operation:
    | 'preflightApply'
    | 'apply'
    | 'preflightRollback'
    | 'rollback'
    | 'rollbackComplete'
    | 'publish'
    | 'discard'
    | 'finishPublication',
): void {
  const w = _self._p_registrationPrefix(token),
    route = w.route
  check(route, 'Queue Route reservation is missing')
  const review = (phase: AuthorityOriginalSourceRestorePhase) => {
    check(w.generation && w.expected, 'Queue registration generation missing')
    const r = readAuthorityOriginalSourceRestore(w.generation, w.expected, phase)
    check(
      r.mode === 'registration' &&
        r.beforeRegistry === w.registry &&
        r.references === w.options.references &&
        r.beforeResourceEpoch === r.resourceEpoch,
      'Queue registration generation changed',
    )
    if (w.shared) {
      check(_self._p_sharedGrant, 'shared Queue grant expired')
      assertAuthorityOriginalNpcRunSchedulerRegistration(
        w.options.world,
        _self,
        w.options,
        w.shared,
        w.generation,
        w.expected,
        phase,
        _self._p_sharedGrant,
      )
    } else {
      check(w.casting && w.clock, 'legacy Queue clock proof absent')
      assertAuthorityOriginalEmptyRegistrationClock(w.casting, w.clock, w.generation, w.expected, phase)
    }
  }
  if (operation === 'preflightApply') {
    check(w.phase === 'prepared', 'Queue registration apply replay')
    review('before')
    route.preflightApply()
    return
  }
  if (operation === 'apply') {
    check(w.phase === 'prepared', 'Queue registration apply replay')
    review('installed')
    route.apply()
    w.phase = 'applied'
    return
  }
  if (operation === 'preflightRollback') {
    check(w.phase === 'prepared' || w.phase === 'applied', 'Queue registration is not reversible')
    route.preflightRollback()
    return
  }
  if (operation === 'rollback') {
    check(w.phase === 'prepared' || w.phase === 'applied', 'Queue registration undo replay')
    route.rollback()
    w.phase = 'undone'
    return
  }
  if (operation === 'publish') {
    check(w.phase === 'applied', 'Queue registration was not applied')
    review('publication')
    route.publish()
    w.phase = 'published'
    return
  }
  if (operation === 'finishPublication') {
    check(w.phase === 'published', 'finish actual Queue registration publication')
    review('publication')
    if (!w.shared) {
      check(w.casting, 'legacy Casting owner absent')
      readAuthorityOriginalSpellCastingEmptyClock(w.casting)
    }
    review('publication')
    route.finishPublication()
    _self._p_registration = null
    return
  }
  if (operation === 'rollbackComplete') {
    check(w.phase === 'undone', 'Queue registration requires completed outer undo')
    review('rollback-complete')
    route.rollbackComplete()
    _self._p_registration = null
    return
  }
  if (w.phase === 'published') return // the generation's final discard owns release
  check(w.phase !== 'applied', 'finish Queue registration before discard')
  route.discard()
  if (w.phase === 'prepared') _self._p_registration = null
}

export function _m__p_checkpointReading(_self: AuthorityOriginalNpcRunQueue, 
  reading: AuthorityOriginalNpcRunSchedulerReading,
  state: OriginalQueuedRunState,
  pump: AuthorityOriginalNpcRunPumpCell,
  generation: number,
  cell: OriginalAnimationCellView | null,
): void {
  const o = _self._p_scope(),
    s = reading.snapshot
  savedPolicy(reading.policy)
  _self._p_reviewAi()
  _self._p_reviewPump(state, pump, generation)
  check(
    s &&
      s.version === 1 &&
      s.profile === 'original-animation-scheduler-v1' &&
      (s.phase === 'idle' || s.phase === 'pumping'),
    'actual common Run checkpoint required',
  )
  check(reading.cells.length === s.cells.length, 'common Run key/image census differs')
  let runs = 0
  for (let i = 0; i < reading.cells.length; i++) {
    const actual = reading.cells[i]!
    let found = false
    for (let n = 0; n < s.cells.length; n++) {
      const row = s.cells[n]!
      if (row.slot === actual.slot) {
        check(
          row.generation === actual.generation &&
            row.allocationSerial === actual.allocationSerial &&
            row.lane === actual.lane &&
            row.subject === actual.subject,
          'common Run key/image identity differs',
        )
        found = true
      }
    }
    check(found, 'common Run key outside saved image')
    if (actual.lane === 'run' && actual.subject === o.actor.sourcePath) {
      runs++
      check(
        cell &&
          actual.key === cell.key &&
          actual.slot === cell.slot &&
          actual.generation === cell.generation &&
          actual.allocationSerial === cell.allocationSerial,
        'actual shared Run cell differs',
      )
    }
  }
  check(
    state.actorId === o.actor.sourcePath &&
      runs === Number(cell !== null) &&
      Boolean(cell) === (state.active || state.process !== null),
    'shared Run allocation/subject census differs',
  )
  const ownInFlight =
    cell !== null &&
    s.inFlight !== null &&
    s.inFlight.slot === cell.slot &&
    s.inFlight.generation === cell.generation &&
    s.inFlight.allocationSerial === cell.allocationSerial
  check(
    pump.scheduled <= s.scheduled &&
      pump.consumed <= s.consumed + Number(ownInFlight) &&
      pump.cancelled <= s.cancelled,
    'Run event history exceeds common ledger',
  )
  if (!cell) return
  // Queue generations count this actor's lifetimes; Core generations count
  // reuse of each physical slot. Neither orders or bounds the other.
  const scratch = s.physicalScratch[cell.slot]
  check(scratch, 'shared Run physical bank missing')
  const a = state.path,
    b = scratch.path
  for (const name of ['flags', 'index', 'count', 'ownerDepth', 'maximumSteps', 'maximumLimit', 'capacity'] as const)
    check(a[name] === b[name], 'shared Run path bank scalar differs')
  check(
    same(a.from, b.from) &&
      same(a.target, b.target) &&
      a.directions.length === 200 &&
      b.directions.length === 200 &&
      state.frameIntervalMs === scratch.frameIntervalMs &&
      (state.extraTarget === null
        ? scratch.extraTarget === null
        : scratch.extraTarget !== null && same(state.extraTarget, scratch.extraTarget)),
    'shared Run path bank point/interval differs',
  )
  for (let i = 0; i < 200; i++) check(a.directions[i] === b.directions[i], 'shared Run retained path byte differs')
  const matches = (e: Readonly<{ slot: number; generation: number; allocationSerial: number }>) =>
    e.slot === cell.slot && e.generation === cell.generation && e.allocationSerial === cell.allocationSerial
  let queued = 0
  for (let i = 0; i < s.main.length; i++) {
    const e = s.main[i]!
    if (matches(e)) {
      check(e.dueNative === state.dueAnimationMs, 'shared Run MAIN deadline differs')
      queued++
    }
  }
  for (let i = 0; i < s.pending.length; i++) {
    const e = s.pending[i]!
    if (matches(e)) {
      check(e.dueNative === state.dueAnimationMs, 'shared Run PENDING deadline differs')
      queued++
    }
  }
  const current = s.inFlight !== null && matches(s.inFlight),
    p = state.process
  check(queued === pump.queuedType2, 'shared Run queued event conservation differs')
  if (p) {
    check(
      p.animationMs <= s.clockNative && p.scheduleBase === 'current',
      'saved Run process must retain actual Source current-event-base policy',
    )
    if (p.origin === 'external') {
      check(
        !current && p.callbacks === 0 && state.active && p.eventMs === state.dueAnimationMs,
        'external cleanup must retain its unselected active allocation',
      )
    } else {
      check(
        s.phase === 'pumping' &&
          current &&
          p.animationMs === s.clockNative &&
          p.eventMs <= p.animationMs &&
          p.eventMs === s.inFlight!.dueNative &&
          queued === 0,
        'Run process lost exact common in-flight event',
      )
      check(
        p.origin === 'budget' ? p.callbacks === 101 && pump.budgetInterrupts > 0 : p.callbacks <= 100,
        'Run callback budget origin differs',
      )
    }
  } else check(!current && state.active && queued === 1, 'scheduled Run must own exactly one unpopped common event')
}

export function _m__p_restorePrefix(_self: AuthorityOriginalNpcRunQueue, token: object): QueueCheckpointRestore {
  const w = _self._p_checkpointRestore
  check(
    w && w.token === token && !_self._p_pending && !_self._p_registration && !_self._p_callback && !_self._p_busy,
    'actual Queue restore is nonreentrant',
  )
  const after = w.phase === 'applied' || w.phase === 'published'
  check(
    _self._p_state === (after ? w.after : w.before) &&
      _self._p_pump === (after ? w.afterPump : w.beforePump) &&
      _self._p_slotGeneration === (after ? w.afterGeneration : w.beforeGeneration) &&
      _self._p_budget === (after ? w.afterBudget : w.beforeBudget) &&
      _self._p_partial === (after ? w.afterPartial : w.beforePartial) &&
      _self._p_sharedCell === (after ? w.afterCell : w.beforeCell) &&
      _self._p_retainedTarget === (after ? w.afterTarget : w.beforeTarget),
    'Queue restore private prefix changed',
  )
  _self._p_reviewAi()
  return w
}

export function _m__p_bindPickupRestoreRegistries(_self: AuthorityOriginalNpcRunQueue, 
  w: QueueCheckpointRestore,
  source: ReturnType<typeof readAuthorityOriginalSourceRestore>,
): void {
  const o = _self._p_scope(),
    before = source.beforeRegistry,
    candidate = source.registry
  check(
    _self._p_checkpointRestore === w &&
      source.mode === 'restore' &&
      source.references === o.references &&
      pickupActualRegistry(before) &&
      pickupActualRegistry(candidate),
    'genuine Source restore registry pair required',
  )
  if (w.registries) {
    check(
      w.registries.before === before && w.registries.candidate === candidate,
      'Source restore registry pair changed',
    )
    return
  }
  const actual = pickupManagerRegistry(o.manager)
  check(
    w.phase === 'preparing' &&
      actual &&
      actual === before &&
      (!w.beforeTarget || pickupLive(w.beforeTarget.registry) === before),
    'restore must begin on the exact committed target registry',
  )
  w.registries = pickupRegistryFreeze({ before, candidate })
}

export function _m__p_pickupRestoreRegistryTail(_self: AuthorityOriginalNpcRunQueue, w: QueueCheckpointRestore, which: 'before' | 'candidate'): void {
  const pair = w.registries,
    actual = pickupManagerRegistry(_self._p_scope().manager),
    target = which === 'before' ? w.beforeTarget : w.afterTarget
  check(
    _self._p_checkpointRestore === w &&
      pair &&
      actual &&
      actual === pair[which] &&
      (!target || pickupLive(target.registry) === pair[which]),
    'complete outer Source restore before retiring target registry quarantine',
  )
  if (target) _self._p_targetData(target)
}

export function _m__p_restoreReading(_self: AuthorityOriginalNpcRunQueue, 
  w: QueueCheckpointRestore,
  phase: AuthorityOriginalSourceRestorePhase,
): AuthorityOriginalNpcRunSchedulerReading {
  const o = _self._p_scope()
  check(_self._p_sharedGrant, 'shared Run restore grant expired')
  const source = readAuthorityOriginalSourceRestore(w.generation, w.expected, phase)
  check(source.mode === 'restore' && source.references === o.references, 'actual same-owner Source restore required')
  _self._p_bindPickupRestoreRegistries(w, source)
  return readAuthorityOriginalNpcRunSchedulerRestore(
    o.world,
    _self,
    o,
    w.generation,
    w.expected,
    phase,
    _self._p_sharedGrant,
  )
}

export function _m_snapshotShared(_self: AuthorityOriginalNpcRunQueue): OriginalNpcRunSharedSnapshot {
  check(
    _self._p_sharedGrant &&
      !_self._p_checkpointRestore &&
      !_self._p_registration &&
      !_self._p_pending &&
      !_self._p_busy &&
      !_self._p_callback &&
      _self._p_state,
    'shared Run checkpoint requires quiescent committed Queue',
  )
  _self._p_busy = true
  try {
    const o = _self._p_scope(),
      state = _self._p_state,
      cell = _self._p_sharedCell,
      reading = readAuthorityOriginalNpcRunSchedulerSnapshot(o.world, _self, o, _self._p_sharedGrant)
    _self._p_checkpointReading(reading, state, _self._p_pump, _self._p_slotGeneration, cell)
    const target = _self._p_retainedTarget,
      pickupTarget = target ? _self._p_savedRetainedTarget(target) : undefined
    const image = readOriginalNpcRunSharedSnapshot({
      version: target ? 2 : 1,
      profile: target ? 'source-npc-run-shared-pickup-checkpoint-v1' : 'source-npc-run-shared-checkpoint-v1',
      ...(pickupTarget ? { pickupTarget } : {}),
      actorId: o.actor.sourcePath,
      policy: reading.policy,
      state: encodeSavedRunState(state),
      localGeneration: _self._p_slotGeneration,
      pump: _self._p_pump,
      budget: reading.budget,
      partial: _self._p_partial,
      cell: cell ? { slot: cell.slot, generation: cell.generation, allocationSerial: cell.allocationSerial } : null,
    })
    check(_self._p_state === state && _self._p_sharedCell === cell, 'Queue changed while capturing checkpoint')
    return image
  } finally {
    _self._p_busy = false
  }
}

export function _m_checkpointState(_self: AuthorityOriginalNpcRunQueue): Readonly<{ state: OriginalQueuedRunState; clock: OriginalAnimationClock }> {
  const image = _self.snapshotShared(),
    o = _self._p_scope()
  check(_self._p_sharedGrant, 'shared Run grant expired')
  const reading = readAuthorityOriginalNpcRunSchedulerSnapshot(o.world, _self, o, _self._p_sharedGrant)
  return Object.freeze({
    state: decodeSavedRunState(image.state, _self._p_retainedTarget?.handle ?? null),
    clock: Object.freeze({
      clockNative: reading.snapshot.clockNative,
      pumpRemainder: reading.snapshot.pumpRemainder,
    }),
  })
}

export function _m_prepareSharedRestore(_self: AuthorityOriginalNpcRunQueue, 
  input: unknown,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
): PreparedAuthorityOriginalNpcRunRestore {
  check(
    _self._p_sharedGrant &&
      !_self._p_checkpointRestore &&
      !_self._p_registration &&
      !_self._p_pending &&
      !_self._p_busy &&
      !_self._p_callback &&
      _self._p_state,
    'finish Queue work before shared Run restore',
  )
  const token = Object.freeze({}),
    w: QueueCheckpointRestore = {
      token,
      generation,
      expected,
      before: _self._p_state,
      beforeTarget: _self._p_retainedTarget,
      afterTarget: null,
      beforePump: _self._p_pump,
      beforeGeneration: _self._p_slotGeneration,
      beforeBudget: _self._p_budget,
      beforePartial: _self._p_partial,
      beforeCell: _self._p_sharedCell,
      after: null,
      afterPump: null,
      afterGeneration: 0,
      afterBudget: null,
      afterPartial: 0,
      afterCell: null,
      image: null,
      registries: null,
      phase: 'preparing',
    }
  _self._p_checkpointRestore = w
  try {
    const reading = _self._p_restoreReading(w, 'before'),
      image = readOriginalNpcRunSharedSnapshot(input),
      target = image.pickupTarget ? _self._p_restorePickupTarget(w, image.pickupTarget, 'before') : null,
      after = decodeSavedRunState(image.state, target?.handle ?? null)
    w.afterTarget = target
    check(image.actorId === _self._p_scope().actor.sourcePath, 'saved Run actor is not this retained Source allocation')
    let cell: OriginalAnimationCellView | null = null
    if (image.cell)
      for (let i = 0; i < reading.cells.length; i++) {
        const row = reading.cells[i]!
        if (row.slot === image.cell.slot) {
          check(
            row.generation === image.cell.generation &&
              row.allocationSerial === image.cell.allocationSerial &&
              row.lane === 'run' &&
              row.subject === image.actorId,
            'saved Run requires exact genuine restored common key',
          )
          cell = row
        }
      }
    check((cell !== null) === (image.cell !== null), 'saved Run common key absent')
    savedPolicy(reading.policy)
    for (const key of [
      'version',
      'profile',
      'mode',
      'executionFlags',
      'rawCleanupMode',
      'rawInterruptMode',
      'actionAccounting',
      'defaultDelayMs',
      'npcSearchCountLimit',
      'npcSearchElapsedLimit',
    ] as const)
      check(image.policy[key] === reading.policy[key], 'saved Run policy changed')
    _self._p_checkpointReading(reading, after, image.pump, image.localGeneration, cell)
    check(
      image.budget.ageMs === reading.budget.ageMs &&
        image.budget.count === reading.budget.count &&
        image.budget.elapsed === reading.budget.elapsed,
      'saved Queue budget differs from its world-owned restore',
    )
    w.after = after
    w.afterPump = image.pump
    w.afterGeneration = image.localGeneration
    w.afterBudget = w.beforeBudget
    w.afterPartial = image.partial
    w.afterCell = cell
    w.image = image
    w.phase = 'prepared'
    return AuthorityOriginalNpcRunQueue._p_checkpointReceipt(new WeakRef(_self), token)
  } catch (error) {
    if (w.afterTarget && w.afterTarget !== w.beforeTarget) _self._p_disposeRetainedTarget(w.afterTarget)
    _self._p_checkpointRestore = null
    throw error
  }
}

export function _m_restoreState(_self: AuthorityOriginalNpcRunQueue, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
  phase: AuthorityOriginalSourceRestorePhase,
): Readonly<{ state: OriginalQueuedRunState; clock: OriginalAnimationClock }> {
  const w = _self._p_checkpointRestore
  check(w && w.generation === generation, 'actual prepared Queue restore required')
  for (const key of ['manager', 'map', 'player', 'target', 'resources', 'scripts'] as const)
    check(w.expected[key] === expected[key], 'Queue restore belongs to another Source tuple')
  _self._p_restorePrefix(w.token)
  check(w.phase !== 'preparing', 'Queue restore decoding unfinished')
  const reading = _self._p_restoreReading(w, phase),
    before = phase === 'rollback-complete',
    state = before ? w.before : w.after!,
    pump = before ? w.beforePump : w.afterPump!,
    local = before ? w.beforeGeneration : w.afterGeneration,
    cell = before ? w.beforeCell : w.afterCell
  if (before) check(w.phase === 'undone', 'Queue outer rewind not complete')
  _self._p_checkpointReading(reading, state, pump, local, cell)
  return Object.freeze({
    state,
    clock: Object.freeze({
      clockNative: reading.snapshot.clockNative,
      pumpRemainder: reading.snapshot.pumpRemainder,
    }),
  })
}

export function _m__p_checkpointStep(_self: AuthorityOriginalNpcRunQueue, 
  token: object,
  op:
    | 'preflightApply'
    | 'apply'
    | 'preflightRollback'
    | 'rollback'
    | 'publish'
    | 'discard'
    | 'rollbackComplete'
    | 'finishPublication',
): void {
  const w = _self._p_restorePrefix(token)
  check(w.after && w.afterPump && w.afterBudget && w.image, 'Queue restore is not prepared')
  if (
    w.image.pickupTarget &&
    (op === 'preflightApply' || op === 'apply' || op === 'publish' || op === 'finishPublication')
  )
    _self._p_assertRestoredPickupTarget(
      w,
      w.image.pickupTarget,
      op === 'preflightApply' ? 'before' : op === 'apply' ? 'installed' : 'publication',
    )
  if (op === 'preflightApply' || op === 'apply') {
    check(w.phase === 'prepared', 'Queue checkpoint apply replay')
    const reading = _self._p_restoreReading(w, op === 'apply' ? 'installed' : 'before')
    _self._p_checkpointReading(reading, w.after, w.afterPump, w.afterGeneration, w.afterCell)
    if (op === 'apply') {
      _self._p_state = w.after
      _self._p_pump = w.afterPump
      _self._p_slotGeneration = w.afterGeneration
      _self._p_budget = w.afterBudget
      _self._p_partial = w.afterPartial
      _self._p_sharedCell = w.afterCell
      _self._p_retainedTarget = w.afterTarget
      w.phase = 'applied'
    }
    return
  }
  if (op === 'preflightRollback') {
    check(w.phase === 'prepared' || w.phase === 'applied', 'Queue checkpoint undo replay')
    return
  }
  // Logical rewind runs under genuine private receipt quarantine. Earlier
  // Source/Resource/Manager records have not necessarily been rewound yet.
  if (op === 'rollback') {
    check(w.phase === 'prepared' || w.phase === 'applied', 'Queue checkpoint rollback replay')
    _self._p_state = w.before
    _self._p_pump = w.beforePump
    _self._p_slotGeneration = w.beforeGeneration
    _self._p_budget = w.beforeBudget
    _self._p_partial = w.beforePartial
    _self._p_sharedCell = w.beforeCell
    _self._p_retainedTarget = w.beforeTarget
    w.phase = 'undone'
    return
  }
  if (op === 'publish') {
    check(w.phase === 'applied', 'Queue checkpoint publication before apply')
    _self._p_checkpointReading(
      _self._p_restoreReading(w, 'publication'),
      w.after,
      w.afterPump,
      w.afterGeneration,
      w.afterCell,
    )
    w.phase = 'published'
    return
  }
  if (op === 'finishPublication') {
    check(w.phase === 'published', 'Queue checkpoint requires actual Source publication')
    _self._p_checkpointReading(
      _self._p_restoreReading(w, 'publication'),
      w.after,
      w.afterPump,
      w.afterGeneration,
      w.afterCell,
    )
    _self._p_pickupRestoreRegistryTail(w, 'candidate')
    if (w.beforeTarget && w.beforeTarget !== w.afterTarget) _self._p_disposeRetainedTarget(w.beforeTarget)
    _self._p_checkpointRestore = null
    return
  }
  if (op === 'rollbackComplete') {
    check(w.phase === 'undone', 'Queue checkpoint requires actual outer rewind')
    _self._p_checkpointReading(
      _self._p_restoreReading(w, 'rollback-complete'),
      w.before,
      w.beforePump,
      w.beforeGeneration,
      w.beforeCell,
    )
    _self._p_pickupRestoreRegistryTail(w, 'before')
    if (w.afterTarget && w.afterTarget !== w.beforeTarget) _self._p_disposeRetainedTarget(w.afterTarget)
    _self._p_checkpointRestore = null
    return
  }
  check(w.phase === 'prepared' || w.phase === 'published', 'complete Queue checkpoint apply/undo before release')
  if (w.phase === 'prepared') {
    _self._p_pickupRestoreRegistryTail(w, 'before')
    if (w.afterTarget && w.afterTarget !== w.beforeTarget) _self._p_disposeRetainedTarget(w.afterTarget)
    _self._p_checkpointRestore = null
  }
}

export function _m__p_preparePickupTarget(_self: AuthorityOriginalNpcRunQueue, work: Work, target: AuthorityEntity): AuthorityOriginalNpcPickupTarget {
  const o = _self._p_scope(),
    draft = work.draft
  check(
    _self._p_busy &&
      _self._p_pending === work &&
      work.phase === 'preparing' &&
      _self._p_sharedGrant &&
      target instanceof Entity &&
      !types.isProxy(target),
    'actual preparing Source Item target required',
  )
  const raw = createAuthorityRawPlanningData()
  let stamp: EntityPlanningAllocationStamp | undefined,
    retained = false
  try {
    const field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, object, key)
    check(
      field(target, 'manager') === o.manager && field(target, 'map') === o.map,
      'target belongs to another Source world',
    )
    const id = field(target, 'id'),
      sourcePath = field(target, 'sourcePath'),
      part = field(target, 'item'),
      base = field(target, 'base')
    field(base, 'type')
    field(base, 'prototype')
    field(part, 'parent')
    field(part, 'invLocation')
    check(
      typeof id === 'string' && typeof sourcePath === 'string' && sourcePath.length > 0,
      'current Item target identity required',
    )
    stamp = captureManagerPlanningAllocation(o.manager, target, o.manager.entities)
    const observed = <T>(body: () => T): T => _self._p_observePickupTarget(raw, stamp!, target, o.manager.entities, body)
    const handle = observed(() => sharedApply(pickupHandleFor, o.references, [target])),
      member = handle ? observed(() => sharedApply(pickupAllocationRow, o.references, [handle])) : null,
      execution = handle ? observed(() => sharedApply(pickupResolve, o.references, [handle])) : null
    check(
      handle &&
        member?.actor === target &&
        execution?.entity === target &&
        member.row.active &&
        member.row.sourceRowKey !== null &&
        member.row.mapId === o.map.id &&
        member.row.typeId >= 5 &&
        member.row.typeId <= 14,
      'target requires actual initial Source Item Reference lineage',
    )
    const row = member.row,
      ground = observed(() => sharedApply(pickupGroundRead, o.ground, [handle])),
      view = observed(() => sharedApply(pickupItemView, o.ownership, [sourcePath, draft]))
    check(
      ground.executable &&
        ground.key === row.key &&
        ground.sourceRowKey === row.sourceRowKey &&
        ground.incarnation === row.incarnation &&
        ground.handle.low === handle.low &&
        ground.handle.high === handle.high &&
        ground.pose.mapId === o.map.id &&
        ground.facts.type === row.typeId,
      'target differs from genuine current Ground/Reference allocation',
    )
    check(
      view?.entity === target && !view.destroyed && view.map === o.map,
      'target lacks actual current Ownership allocation',
    )
    const lineage: OriginalNpcPickupTargetLineage = Object.freeze({
        sourcePath,
        key: row.key,
        sourceRowKey: row.sourceRowKey!,
        memberKey: row.memberKey,
        originKind: row.originKind,
        originKey: row.originKey,
        rawObjectId: row.rawObjectId,
        mapId: row.mapId,
        typeId: row.typeId,
        prototypeId: row.prototypeId,
        incarnation: row.incarnation,
      }),
      cap = Object.freeze({}) as AuthorityOriginalNpcPickupTarget,
      pin: PickupTargetPin = {
        work: work.token,
        draft: new WeakRef(draft),
        actor: new WeakRef(target),
        handle: Object.freeze({ low: handle.low, high: handle.high }),
        lineage,
        registry: o.manager.entities,
        allocation: stamp,
        raw,
        referenceRevision: observed(() => sharedApply(pickupReferenceRevision, o.references, [])),
        capturing: false,
      }
    sharedApply(pickupPinSet, _self._p_pickupTargetPins, [cap, pin])
    sharedApply(pickupSetAdd, work.pickupTargets, [cap])
    retained = true
    _self._p_reviewPickupTarget(work, cap)
    _self._p_world(draft, 'live')
    return cap
  } finally {
    if (!retained) {
      if (stamp) disposeManagerPlanningAllocation(o.manager, stamp)
      disposeAuthorityRawPlanningData(raw)
    }
  }
}

export function _m__p_closePickupTarget(_self: AuthorityOriginalNpcRunQueue, 
  raw: AuthorityRawPlanningData,
  allocation: EntityPlanningAllocationStamp,
  entity: AuthorityEntity,
  registry: AuthorityOriginalNpcRunQueueOptions['manager']['entities'],
): void {
  const errors: unknown[] = []
  try {
    assertAuthorityRawPlanningData(raw)
  } catch (error) {
    pickupErrorAppend(errors, error)
  }
  try {
    assertManagerPlanningAllocation(_self._p_scope().manager, allocation, entity as unknown as Entity, registry)
  } catch (error) {
    pickupErrorAppend(errors, error)
  }
  if (errors.length === 1) throw errors[0]
  if (errors.length) throw pickupErrors(errors, 'pickup target independent DATA and allocation closes failed')
}
